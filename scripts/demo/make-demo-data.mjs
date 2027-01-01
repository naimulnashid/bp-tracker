#!/usr/bin/env node
/**
 * npm run demo:data: writes each demo patient's readings as a backup file, for the Android app.
 *
 * The dashboard's demo needs no files. The phone app does: install the offline APK on an emulator
 * and import one of these in Settings. They land in demo-data/, which git ignores.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoWorld } from './demo-data.ts';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'demo-data');
fs.mkdirSync(out, { recursive: true });
const world = demoWorld();
for (const user of world.users) {
  const measurements = world.readings
    .filter((m) => m.user_id === user.id)
    .reverse()
    .map((m) => ({
      id: m.id,
      datetime: m.datetime,
      systolic: m.systolic,
      diastolic: m.diastolic,
      pulse: m.pulse,
      armUsed: m.arm_used,
      medicineDose: m.medicine_dose,
      medicineName: m.medicine_name,
      symptoms: m.symptoms,
      notes: m.notes,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    }));
  if (measurements.length === 0) continue;
  const file = `bp-tracker-demo-${user.email.split('@')[0].replaceAll('.', '-')}.json`;
  const backup = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appVersion: 'demo',
    measurements,
  };
  fs.writeFileSync(path.join(out, file), JSON.stringify(backup, null, 2));
  console.log(`demo-data/${file}: ${measurements.length} readings`);
}
