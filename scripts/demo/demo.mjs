#!/usr/bin/env node
/**
 * npm run demo: the caregiver dashboard on an invented family, at http://127.0.0.1:7942.
 *
 *   npm run demo                 build, then serve
 *   npm run demo -- --no-build   serve the last demo build
 *
 * One address serves both halves: /auth/v1 and /rest/v1 are answered by fake-supabase.mjs, and
 * everything else is passed to the real app, started beside it on the next port. The real Supabase
 * project is never contacted. Anything changed is gone when the demo stops.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAREGIVER, DEMO_PASSWORD, NEWCOMER } from './demo-data.ts';
import { createFakeSupabase } from './fake-supabase.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const app = path.join(root, 'apps', 'dashboard');
const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const PORT = 7942;
export const DEMO_URL = `http://127.0.0.1:${PORT}`;

// Next does not override a variable the process already has, so these win over a real .env.local.
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_SUPABASE_URL: DEMO_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'demo',
  SUPABASE_SERVICE_ROLE_KEY: '',
};

// The address is built into the pages, so a build that is not the demo's would sign in to the
// real project. The mark holds the build's own id, and any later build makes it wrong.
const mark = path.join(app, '.next', 'demo-build');
const buildId = () => {
  const file = path.join(app, '.next', 'BUILD_ID');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
};

function forward(request, response, port) {
  const passed = http.request(
    {
      host: '127.0.0.1',
      port,
      path: request.url,
      method: request.method,
      headers: request.headers,
    },
    (answer) => {
      response.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(response);
    },
  );
  passed.on('error', () => {
    if (!response.headersSent) response.writeHead(502);
    response.end('The demo app did not answer.');
  });
  request.pipe(passed);
}

/** Starts the demo and resolves once it answers. `stop` ends everything it started. */
export async function startDemo({ build = true, now } = {}) {
  if (build) {
    const built = spawnSync(process.execPath, [next, 'build'], { cwd: app, env, stdio: 'inherit' });
    if (built.status !== 0) throw new Error('the demo build failed');
    fs.writeFileSync(mark, buildId());
  } else if (!buildId() || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== buildId()) {
    throw new Error('the last build is not the demo build. Run it without --no-build.');
  }

  const supabase = createFakeSupabase({ now });
  const server = http.createServer((request, response) => {
    void supabase(request, response).then(
      (answered) => answered || forward(request, response, PORT + 1),
      (error) => {
        console.error(error);
        response.writeHead(500);
        response.end();
      },
    );
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', resolve);
  });

  const child = spawn(
    process.execPath,
    [next, 'start', '-H', '127.0.0.1', '-p', String(PORT + 1)],
    { cwd: app, env, stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const stop = () => {
    child.kill();
    server.closeAllConnections();
    server.close();
  };
  for (let i = 0; i < 100; i += 1) {
    if (child.exitCode !== null) break;
    const up = await fetch(`${DEMO_URL}/login`).then(
      (r) => r.ok,
      () => false,
    );
    if (up) return { stop, ended: new Promise((resolve) => child.once('exit', resolve)) };
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  stop();
  throw new Error('the demo app did not start');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const demo = await startDemo({ build: !process.argv.includes('--no-build') });
    console.log(`
Demo: ${DEMO_URL}/login
  ${CAREGIVER.email} sees four patients and two invitations
  ${NEWCOMER.email} has just signed up and sees none
  password for both: ${DEMO_PASSWORD}
Ctrl+C stops it.`);
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, demo.stop);
    await demo.ended;
    demo.stop();
  } catch (error) {
    console.error(`demo: ${error.message}`);
    process.exit(1);
  }
}
