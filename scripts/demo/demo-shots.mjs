#!/usr/bin/env node
/**
 * npm run demo:shots: every page of the demo, dark and light, full height, with the machine checks
 * in scripts/shots.mjs (copied unchanged from Onyx). Headless, so nothing shows on the screen.
 *
 *   npm run demo:shots                 build the demo first
 *   npm run demo:shots -- --no-build   use the last demo build
 *
 * The images go to a folder outside the repo, whose path is printed.
 */
import os from 'node:os';
import path from 'node:path';
import { capture } from '../shots.mjs';
import { CAREGIVER, NEWCOMER } from './demo-data.ts';
import { DEMO_URL, startDemo } from './demo.mjs';
import { sessionFor } from './fake-supabase.mjs';

// One fixed evening, so the same command gives the same pictures, and a year with something in it.
const NOW = new Date('2026-12-20T21:40:00+06:00');
const out = path.join(os.tmpdir(), 'bp-tracker-demo-shots');
// The name supabase-js gives its stored session: the first part of the project's host.
const SESSION_KEY = 'sb-127-auth-token';

const GROUPS = [
  { name: 'signed-out', user: null, paths: ['/', '/login'] },
  {
    name: 'patient',
    user: CAREGIVER,
    paths: [
      '/dashboard/amina-rahman',
      '/dashboard/amina-rahman/analysis',
      '/dashboard/amina-rahman/measurements',
      '/dashboard/amina-rahman/reports',
    ],
  },
  {
    name: 'other-patients',
    user: CAREGIVER,
    paths: [
      '/dashboard/abdul-karim',
      '/dashboard/syeda-mahmuda-khatun-chowdhury-of-rahimuddin-house',
      '/dashboard/nadia-rahman',
    ],
  },
  { name: 'newcomer', user: NEWCOMER, paths: ['/dashboard'] },
];

const prepare =
  (user) =>
  async ({ send, theme }) => {
    const stored = { 'onyx.theme.v1': theme };
    if (!user) {
      // These two pages hold the year of the build, and no readings: they keep the real clock.
      await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('onyx.theme.v1', ${JSON.stringify(theme)})`,
      });
      return;
    }
    stored[SESSION_KEY] = JSON.stringify(sessionFor(user));
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{
        const ahead = Date.now() - ${NOW.getTime()};
        const Real = Date;
        globalThis.Date = class extends Real {
          constructor(...given) {
            super(...(given.length ? given : [Real.now() - ahead]));
          }
          static now() {
            return Real.now() - ahead;
          }
        };
      }
      for (const [k, v] of Object.entries(${JSON.stringify(stored)})) localStorage.setItem(k, v);`,
    });
  };

const demo = await startDemo({ build: !process.argv.includes('--no-build'), now: NOW }).catch(
  (error) => {
    console.error(`demo:shots: ${error.message}`);
    process.exit(1);
  },
);
let failed = false;
try {
  const groups = await Promise.all(
    GROUPS.map((group) =>
      capture({
        urls: group.paths.map((p) => DEMO_URL + p),
        out: path.join(out, group.name),
        width: 1440,
        reload: true,
        prepare: prepare(group.user),
      }),
    ),
  );
  for (const shot of groups.flat()) {
    if (shot.problems.length) failed = true;
    console.log(`${shot.problems.length ? 'FAIL' : 'ok  '} ${shot.name}  ${shot.height}px tall`);
    for (const problem of shot.problems) console.log(`       ${problem}`);
  }
  console.log(`Images: ${out}`);
} finally {
  demo.stop();
}
process.exit(failed ? 1 : 0);
