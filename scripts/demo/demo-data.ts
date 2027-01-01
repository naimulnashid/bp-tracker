/**
 * The demo's invented family. Nobody's real readings are in here.
 *
 * Pure and seeded: the same day always gives the same readings, and the last one is never later
 * than `now`, so no page looks out of date. Between them the patients show everything the app can
 * say (demo-data.test.ts holds them to it): every blood pressure and pulse band, symptom, dose and
 * arm, a rough patch, days nobody measured, a very long name, a patient who stopped recording, one
 * with only a few readings, and invitations to accept.
 *
 * Only types may be imported here: Node runs this file as it is.
 */
import type { ArmUsed, MedicineDose, Symptom } from '@bp-tracker/schema';

export interface DemoUser {
  id: string;
  email: string;
  name: string;
}

export interface DemoReading {
  id: string;
  user_id: string;
  datetime: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  arm_used: ArmUsed;
  medicine_dose: MedicineDose;
  medicine_name: string;
  symptoms: Symptom[];
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: null;
}

export interface DemoGrant {
  id: string;
  patient_id: string;
  caregiver_email: string;
  caregiver_user_id: string | null;
  status: 'pending' | 'accepted';
  created_at: string;
  accepted_at: string | null;
}

/** Works on this PC only: the demo answers the sign-in itself. */
export const DEMO_PASSWORD = 'demo-password';

const user = (n: number, name: string, email: string): DemoUser => ({
  id: `d3d0d3d0-0000-4000-8000-${String(n).padStart(12, '0')}`,
  email: `${email}@example.com`,
  name,
});

export const CAREGIVER = user(1, 'Nadia Rahman', 'nadia');
/** Somebody who has just signed up: no patients and no invitations. */
export const NEWCOMER = user(2, 'Tanvir Hasan', 'tanvir');
export const AMINA = user(11, 'Amina Rahman', 'amina');
export const KARIM = user(12, 'Abdul Karim', 'karim');
export const MAHMUDA = user(
  13,
  'Syeda Mahmuda Khatun Chowdhury of Rahimuddin House',
  'mahmuda.khatun.chowdhury',
);
export const KAMAL = user(14, 'Kamal Uddin', 'kamal');
/** Never gave a name, so the app falls back to the address. */
export const UNNAMED = user(15, '', 'rokeya.begum');

export const USERS = [CAREGIVER, NEWCOMER, AMINA, KARIM, MAHMUDA, KAMAL, UNNAMED];

const DAY = 86_400_000;
const DHAKA = 6 * 3_600_000;

interface Draft {
  systolic: number;
  diastolic: number;
  pulse: number;
  arm: ArmUsed;
  dose: MedicineDose;
  medicine: string;
  symptoms: Symptom[];
  note: string;
}

interface Plan {
  user: DemoUser;
  seed: number;
  /** Days ago of the first and the last day with readings. */
  from: number;
  to: number;
  /** Chance that a day has no reading at all, and that it has an evening one. */
  skip: number;
  evening: number;
  /** Days ago with no readings, as [oldest, newest]. */
  away?: [number, number];
  /** The level the readings move around on a day, before the day's own ups and downs. */
  base: (daysAgo: number) => { systolic: number; diastolic: number; pulse: number };
  /** Chance that a dose was missed. */
  miss: (daysAgo: number) => number;
  medicine: (daysAgo: number) => string;
  notes: string[];
  /** Readings that were something to remember, by days ago (the morning one). */
  events?: Record<number, Partial<Draft>>;
}

/** A small seeded generator (mulberry32). */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const wave = (daysAgo: number, days: number, size: number) =>
  Math.sin((daysAgo / days) * 2 * Math.PI) * size;
const between = (daysAgo: number, oldest: number, newest: number) =>
  daysAgo <= oldest && daysAgo >= newest;

const PLANS: Plan[] = [
  {
    // Two years after a stroke: high at first, better with a second tablet, a rough patch when
    // tablets were missed, then good weeks with one crisis and one low morning.
    user: AMINA,
    seed: 11,
    from: 730,
    to: 0,
    skip: 0.05,
    evening: 0.72,
    away: [212, 206],
    base: (d) => {
      const s = 129 + (d / 730) * 30 + wave(d, 365, 3) + (between(d, 112, 92) ? 15 : 0);
      return { systolic: s, diastolic: 81 + (s - 129) * 0.5, pulse: 73 + wave(d, 90, 3) };
    },
    miss: (d) => (between(d, 112, 92) ? 0.5 : 0.06),
    medicine: (d) => (d > 420 ? 'Amlodipine 5 mg' : 'Amlodipine 5 mg, Losartan 50 mg'),
    notes: [
      'After a short walk',
      'Slept well',
      'Before breakfast',
      'Guests at home, a busy day',
      'Rested for ten minutes first',
      'Salty dinner last night',
      'সকালে নাস্তার আগে',
      '- 5 mmHg after resting, second try',
      'Physiotherapy day, "much better" on the stairs',
    ],
    events: {
      3: { pulse: 112, symptoms: ['chest_discomfort'], note: 'Climbed the stairs just before' },
      5: {
        systolic: 184,
        diastolic: 112,
        pulse: 92,
        dose: 'none',
        symptoms: ['headache', 'blurred_vision'],
        note: 'Forgot both tablets yesterday. Called Dr. Farhana, who said to take them now, rest, and measure again after an hour. Came down to 158 by noon and the headache went away.',
      },
      9: { systolic: 87, diastolic: 56, symptoms: ['dizziness'], note: 'Got up too quickly' },
      24: { pulse: 47, symptoms: ['weakness', 'fatigue'], note: 'Very tired this morning' },
      100: { systolic: 186, diastolic: 114, dose: 'none', symptoms: ['headache'], note: '' },
    },
  },
  {
    // On the low side with a slow pulse; joined five months ago and measures every other day.
    user: KARIM,
    seed: 12,
    from: 154,
    to: 0,
    skip: 0.46,
    evening: 0.2,
    base: (d) => ({
      systolic: 108 + wave(d, 60, 7),
      diastolic: 69 + wave(d, 60, 4),
      pulse: 57 + wave(d, 45, 4),
    }),
    miss: () => 0.2,
    medicine: () => 'Bisoprolol 2.5 mg',
    notes: ['After tea', 'Walked to the market', 'Felt fine', 'Before prayers'],
    events: {
      2: { systolic: 86, diastolic: 55, symptoms: ['dizziness', 'weakness'], note: 'Hot day' },
      16: { systolic: 89, diastolic: 58, symptoms: ['dizziness'], note: '' },
    },
  },
  {
    // Steady and well controlled, mornings only, and nothing for the last three weeks.
    user: MAHMUDA,
    seed: 13,
    from: 400,
    to: 22,
    skip: 0.18,
    evening: 0,
    base: (d) => ({ systolic: 122 + wave(d, 120, 4), diastolic: 77, pulse: 70 }),
    miss: () => 0.03,
    medicine: () => 'Telmisartan 40 mg',
    notes: ['Before breakfast', 'After gardening'],
  },
  {
    // The caregiver's own few readings: too few for most charts.
    user: CAREGIVER,
    seed: 1,
    from: 20,
    to: 1,
    skip: 0.6,
    evening: 0,
    base: () => ({ systolic: 114, diastolic: 73, pulse: 66 }),
    miss: () => 1,
    medicine: () => '',
    notes: ['Trying the cuff'],
  },
  {
    // Seen once his invitation is accepted: high, and not coming down.
    user: KAMAL,
    seed: 14,
    from: 75,
    to: 0,
    skip: 0.12,
    evening: 0.5,
    base: (d) => ({ systolic: 158 + wave(d, 30, 8), diastolic: 97 + wave(d, 30, 4), pulse: 84 }),
    miss: () => 0.3,
    medicine: () => 'Losartan 50 mg',
    notes: ['Had coffee', 'Stressful day at the shop', 'After dinner'],
  },
  {
    user: UNNAMED,
    seed: 15,
    from: 12,
    to: 0,
    skip: 0.2,
    evening: 0.3,
    base: () => ({ systolic: 133, diastolic: 84, pulse: 76 }),
    miss: () => 0.1,
    medicine: () => 'Amlodipine 5 mg',
    notes: [],
  },
];

function readingsOf(plan: Plan, now: Date): DemoReading[] {
  const today = Math.floor((now.getTime() + DHAKA) / DAY);
  const out: DemoReading[] = [];
  for (let d = plan.from; d >= plan.to; d -= 1) {
    // Seeded by the days ago, so the story keeps its shape on whatever day the demo runs.
    const r = random(plan.seed * 100_003 + d);
    const event = plan.events?.[d];
    const skipped = r() < plan.skip;
    const evening = r() < plan.evening;
    if (!event && (skipped || (plan.away && between(d, ...plan.away)))) continue;
    for (const part of evening ? [0, 1] : [0]) {
      const base = plan.base(d);
      const missed = r() < plan.miss(d);
      const swing = r() + r() - 1;
      const draft: Draft = {
        systolic: base.systolic + (part ? -3 : 2) + swing * 13 + (missed ? 7 : 0),
        diastolic: base.diastolic + (part ? -2 : 1) + (swing * 0.6 + r() - 0.5) * 8,
        pulse: base.pulse + (part ? 3 : 0) + (r() - 0.5) * 12,
        arm: r() < 0.7 ? 'left' : 'right',
        dose: missed ? 'none' : r() < 0.08 ? 'half' : 'full',
        medicine: plan.medicine(d),
        symptoms: ['none'],
        note: '',
      };
      if (draft.systolic > 150 && r() < 0.3) draft.symptoms = [r() < 0.5 ? 'headache' : 'fatigue'];
      else if (r() < 0.015) draft.symptoms = ['other'];
      if (r() < 0.14) draft.note = plan.notes[Math.floor(r() * plan.notes.length)] ?? '';
      if (event && part === 0) Object.assign(draft, event);

      const minutes = part ? 20 * 60 + 15 + r() * 75 : 7 * 60 + 20 + r() * 80;
      const at = new Date((today - d) * DAY - DHAKA + Math.round(minutes) * 60_000);
      if (at > now) continue;
      const iso = at.toISOString();
      out.push({
        id: `d3d0${String(plan.seed).padStart(4, '0')}-0000-4000-8000-${String(d * 2 + part).padStart(12, '0')}`,
        user_id: plan.user.id,
        datetime: iso,
        systolic: Math.round(draft.systolic),
        diastolic: Math.round(draft.diastolic),
        pulse: Math.round(draft.pulse),
        arm_used: draft.arm,
        medicine_dose: draft.dose,
        medicine_name: draft.dose === 'none' ? '' : draft.medicine,
        symptoms: draft.symptoms,
        notes: draft.note,
        created_at: iso,
        updated_at: iso,
        deleted_at: null,
      });
    }
  }
  return out;
}

export interface DemoWorld {
  users: DemoUser[];
  readings: DemoReading[];
  grants: DemoGrant[];
}

export function demoWorld(now: Date = new Date()): DemoWorld {
  const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  const grant = (n: number, patient: DemoUser, days: number, accepted: boolean): DemoGrant => ({
    id: `d3d0d3d0-0001-4000-8000-${String(n).padStart(12, '0')}`,
    patient_id: patient.id,
    caregiver_email: CAREGIVER.email,
    caregiver_user_id: accepted ? CAREGIVER.id : null,
    status: accepted ? 'accepted' : 'pending',
    created_at: ago(days),
    accepted_at: accepted ? ago(days - 1) : null,
  });
  return {
    users: USERS,
    readings: PLANS.flatMap((plan) => readingsOf(plan, now)),
    grants: [
      grant(1, AMINA, 729, true),
      grant(2, KARIM, 150, true),
      grant(3, MAHMUDA, 398, true),
      grant(4, KAMAL, 2, false),
      grant(5, UNNAMED, 0.2, false),
    ],
  };
}
