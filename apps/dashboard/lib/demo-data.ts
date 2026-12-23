/**
 * 100% invented deterministic sample blood-pressure dataset for the public
 * landing showcase. Returns standard `Measurement[]` sorted newest-first so
 * the showcase runs on the exact same `@bp-tracker/analytics` and Recharts /
 * Onyx components as the signed-in caregiver dashboard.
 */
import type { Measurement } from '@bp-tracker/schema';

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Fixed reference date so SSR and client hydration produce identical invented data. */
export const DEMO_REFERENCE_DATE = new Date('2026-12-20T21:00:00Z');

export function buildDemoMeasurements(): Measurement[] {
  const endUtc = Date.UTC(2026, 11, 20); // Sun 20 Dec 2026
  const out: Measurement[] = [];

  // Cover the full year from 1 Jan 2026 through 20 Dec 2026 (354 days).
  for (let offset = 0; offset < 354; offset += 1) {
    const dayMs = endUtc - offset * 86_400_000;
    const isoDay = new Date(dayMs).toISOString().slice(0, 10);
    const r = seeded(offset + 17);

    // Occasional unrecorded days (~12%), keeping the latest 14 days recorded for a live streak.
    if (offset > 14 && r < 0.12) continue;

    const count = r > 0.45 ? 2 : 1;
    const trend = Math.round((offset / 353) * 14);

    // Emit evening before morning so newest-first order is exact.
    for (let k = count - 1; k >= 0; k -= 1) {
      const n1 = seeded(offset * 7 + k * 31 + 3);
      const n2 = seeded(offset * 13 + k * 19 + 5);
      const medicineDose = n1 > 0.14 ? 'full' : n1 > 0.06 ? 'half' : 'none';
      const medDelta = medicineDose === 'none' ? 11 : medicineDose === 'half' ? 4 : 0;
      const armUsed = k === 0 ? 'left' : 'right';
      const armDelta = armUsed === 'right' ? 3 : 0;

      const wideSpike = offset === 8 || offset === 22 ? 22 : 0;
      const systolic = Math.round(118 + trend + medDelta + armDelta + wideSpike + (n1 - 0.5) * 18);
      const diastolic = Math.round(
        75 + Math.round(trend * 0.45) + Math.round(medDelta * 0.4) + (n2 - 0.5) * 10,
      );
      const pulse = Math.round(68 + (seeded(offset * 11 + k * 23) - 0.45) * 18);
      const time = k === 0 ? '08:15:00' : '20:30:00';
      const datetime = `${isoDay}T${time}`;

      out.push({
        id: `demo-${isoDay}-${k}`,
        datetime,
        systolic,
        diastolic,
        pulse,
        armUsed,
        medicineDose,
        medicineName: medicineDose === 'none' ? '' : 'Amlodipine 5mg',
        symptoms: ['none'],
        notes: '',
        createdAt: datetime,
        updatedAt: datetime,
      });
    }
  }

  return out;
}
