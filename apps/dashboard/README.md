# BP Tracker — Caregiver Dashboard

Next.js 16 web application serving both the public showcase (`/`) and the
authenticated Caregiver Dashboard (`/dashboard/[patient]`): Overview, Analysis,
Measurements, and printable PDF Reports, plus CSV/JSON export.

Full project docs: [root README](../../README.md).

## Setup

Copy `.env.local.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`
and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `.env.local` is gitignored. Access is
per-patient — a patient invites a caregiver by email from the Android app and
the caregiver accepts in the dashboard.

## Run (from the repo root)

```bash
npm run dashboard   # → http://localhost:3000
```

## Security model

The browser holds only the signed-in user's own Supabase session. Caregiver API
routes (`app/api/caregiver-data`, `app/api/caregiver-invites`) verify the
caller's JWT and query the dedicated `bp_tracker` schema directly under
PostgreSQL Row-Level Security (no `service_role` key at runtime).

## Checks

```bash
npm run lint -w dashboard
npm run typecheck -w dashboard
```
