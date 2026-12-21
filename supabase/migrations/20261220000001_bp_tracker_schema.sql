-- BP Tracker dedicated schema migration (Phase 1).
-- Creates isolated `bp_tracker` schema with profiles, caregiver_grants, and
-- measurements tables, strict CHECK constraints, server-assigned sync cursor
-- timestamps, partial/composite indexes, and single-policy-per-action RLS.

create schema if not exists bp_tracker;

revoke all on schema bp_tracker from public, anon;
grant usage on schema bp_tracker to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Trigger helpers (SECURITY INVOKER, empty search_path)
-- ---------------------------------------------------------------------------
create or replace function bp_tracker.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function bp_tracker.stamp_server_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.server_updated_at := now();
  return new;
end;
$$;

revoke all on function bp_tracker.touch_updated_at() from public, anon;
revoke all on function bp_tracker.stamp_server_updated_at() from public, anon;
grant execute on function bp_tracker.touch_updated_at() to authenticated, service_role;
grant execute on function bp_tracker.stamp_server_updated_at() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Caregiver grants (created before profiles/measurements so RLS can reference it)
-- ---------------------------------------------------------------------------
create table if not exists bp_tracker.caregiver_grants (
  id                uuid primary key default gen_random_uuid(),
  patient_id        uuid not null references auth.users (id) on delete cascade,
  caregiver_email   text not null
                      check (
                        caregiver_email = lower(trim(caregiver_email))
                        and char_length(caregiver_email) between 3 and 254
                      ),
  caregiver_user_id uuid references auth.users (id) on delete set null,
  status            text not null default 'pending'
                      check (status in ('pending', 'accepted', 'revoked')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  accepted_at       timestamptz,
  unique (patient_id, caregiver_email),
  check (caregiver_user_id is null or caregiver_user_id <> patient_id)
);

create index if not exists caregiver_grants_patient_idx
  on bp_tracker.caregiver_grants (patient_id);

create index if not exists caregiver_grants_caregiver_accepted_idx
  on bp_tracker.caregiver_grants (caregiver_user_id, patient_id)
  where status = 'accepted';

create index if not exists caregiver_grants_email_pending_idx
  on bp_tracker.caregiver_grants (caregiver_email)
  where status = 'pending';

drop trigger if exists caregiver_grants_touch_updated_at on bp_tracker.caregiver_grants;
create trigger caregiver_grants_touch_updated_at
  before update on bp_tracker.caregiver_grants
  for each row execute function bp_tracker.touch_updated_at();

alter table bp_tracker.caregiver_grants enable row level security;

drop policy if exists "caregiver_grants_select" on bp_tracker.caregiver_grants;
create policy "caregiver_grants_select"
  on bp_tracker.caregiver_grants
  for select
  to authenticated
  using (
    (select auth.uid()) = patient_id
    or caregiver_user_id = (select auth.uid())
    or (
      status = 'pending'
      and caregiver_email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    )
  );

drop policy if exists "caregiver_grants_insert" on bp_tracker.caregiver_grants;
create policy "caregiver_grants_insert"
  on bp_tracker.caregiver_grants
  for insert
  to authenticated
  with check ((select auth.uid()) = patient_id);

drop policy if exists "caregiver_grants_update" on bp_tracker.caregiver_grants;
create policy "caregiver_grants_update"
  on bp_tracker.caregiver_grants
  for update
  to authenticated
  using (
    (select auth.uid()) = patient_id
    or (
      status = 'pending'
      and caregiver_email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    )
  )
  with check (
    (select auth.uid()) = patient_id
    or (
      status = 'accepted'
      and caregiver_user_id = (select auth.uid())
      and caregiver_email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    )
  );

drop policy if exists "caregiver_grants_delete" on bp_tracker.caregiver_grants;
create policy "caregiver_grants_delete"
  on bp_tracker.caregiver_grants
  for delete
  to authenticated
  using ((select auth.uid()) = patient_id);

-- ---------------------------------------------------------------------------
-- 2. User profiles (avoids admin.auth.admin.listUsers on shared Supabase project)
-- ---------------------------------------------------------------------------
create table if not exists bp_tracker.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  email        text not null
                 check (email = lower(trim(email)) and char_length(email) between 3 and 254),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists profiles_touch_updated_at on bp_tracker.profiles;
create trigger profiles_touch_updated_at
  before update on bp_tracker.profiles
  for each row execute function bp_tracker.touch_updated_at();

alter table bp_tracker.profiles enable row level security;

drop policy if exists "profiles_select" on bp_tracker.profiles;
create policy "profiles_select"
  on bp_tracker.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or exists (
      select 1
      from bp_tracker.caregiver_grants g
      where g.patient_id = profiles.id
        and (
          (g.status = 'accepted' and g.caregiver_user_id = (select auth.uid()))
          or (
            g.status = 'pending'
            and g.caregiver_email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
          )
        )
    )
  );

drop policy if exists "profiles_insert" on bp_tracker.profiles;
create policy "profiles_insert"
  on bp_tracker.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update" on bp_tracker.profiles;
create policy "profiles_update"
  on bp_tracker.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- 3. Blood pressure measurements
-- ---------------------------------------------------------------------------
create table if not exists bp_tracker.measurements (
  id                uuid primary key,
  user_id           uuid not null references auth.users (id) on delete cascade,
  datetime          timestamptz not null,
  systolic          integer not null check (systolic between 40 and 300),
  diastolic         integer not null check (diastolic between 20 and 200),
  pulse             integer not null check (pulse between 20 and 250),
  arm_used          text not null check (arm_used in ('left', 'right')),
  medicine_dose     text not null default 'none'
                      check (medicine_dose in ('full', 'half', 'none')),
  medicine_name     text not null default '' check (char_length(medicine_name) <= 100),
  symptoms          jsonb not null default '["none"]'::jsonb
                      check (jsonb_typeof(symptoms) = 'array'),
  notes             text not null default '' check (char_length(notes) <= 1000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at        timestamptz
);

create index if not exists measurements_user_datetime_active_idx
  on bp_tracker.measurements (user_id, datetime desc, id desc)
  where deleted_at is null;

create index if not exists measurements_user_sync_cursor_idx
  on bp_tracker.measurements (user_id, server_updated_at asc, id asc);

drop trigger if exists measurements_stamp_server_updated_at on bp_tracker.measurements;
create trigger measurements_stamp_server_updated_at
  before insert or update on bp_tracker.measurements
  for each row execute function bp_tracker.stamp_server_updated_at();

alter table bp_tracker.measurements enable row level security;

drop policy if exists "measurements_select" on bp_tracker.measurements;
create policy "measurements_select"
  on bp_tracker.measurements
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1
      from bp_tracker.caregiver_grants g
      where g.patient_id = measurements.user_id
        and g.caregiver_user_id = (select auth.uid())
        and g.status = 'accepted'
    )
  );

drop policy if exists "measurements_insert" on bp_tracker.measurements;
create policy "measurements_insert"
  on bp_tracker.measurements
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "measurements_update" on bp_tracker.measurements;
create policy "measurements_update"
  on bp_tracker.measurements
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "measurements_delete" on bp_tracker.measurements;
create policy "measurements_delete"
  on bp_tracker.measurements
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Explicit role grants (no anon access to medical records)
-- ---------------------------------------------------------------------------
revoke all on bp_tracker.profiles, bp_tracker.caregiver_grants, bp_tracker.measurements
  from public, anon;

grant select, insert, update, delete
  on bp_tracker.profiles, bp_tracker.caregiver_grants, bp_tracker.measurements
  to authenticated, service_role;
