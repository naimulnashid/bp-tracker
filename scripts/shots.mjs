// Full-page screenshots of any web page in dark and light, with machine
// checks, through headless Edge or Chrome. No dependencies: it speaks the
// DevTools protocol over Node's own WebSocket.
//
//   node scripts/shots.mjs <url> [more urls]  [--width 1280] [--out <dir>] [--themes dark,light]
//                                             [--states "<selector>|click:<selector>|..."] [--theme-cookie <name>] [--keep-viewport]
//   npm run demo:shots            (starts the Onyx demo itself and captures it)
//
// For each URL and theme it loads the page in real time (so chart animations
// finish), then:
//   - fails on a page error, a console error or a failed request
//   - fails when the page scrolls sideways, and names what sticks out
//   - writes one PNG of the whole page, however tall
//   - for each --states entry, points at the first element that matches (or
//     clicks it, with a click: prefix) and writes a PNG of the card around it,
//     so tooltips, hover states and open menus are seen, not assumed
// and prints one line per capture. Exit code 1 if any check failed.
//
// The theme is passed as ?theme=dark|light, which the Onyx demo understands.
// A project copies this file and gives its own demo server the same switch
// (or sets the stored choice with --storage key=value). Images go to a
// scratch folder outside the repo unless --out says otherwise: point it at
// demo data only, never at the real app.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Starts a headless browser on a free debugging port and returns its page connection. */
async function launch(width, height) {
  const exe = process.env.SHOTS_BROWSER ?? BROWSERS.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('No Edge or Chrome found. Set SHOTS_BROWSER to its path.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'onyx-shots-profile-'));
  const child = spawn(exe, [
    '--headless=new', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    // Chrome's own switches for comparing pictures: images drawn with the page, not after it, and every tile drawn whole.
    '--disable-checker-imaging', '--disable-partial-raster', '--disable-skia-runtime-opts', '--force-color-profile=srgb',
    // Edge signs a new profile in with the Windows account and fills in its saved logins: the
    // owner's address stood in a picture of a demo's sign-in page (2027-01-01).
    '--disable-sync',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, '--hide-scrollbars', '--no-first-run', '--disable-extensions', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  const port = await new Promise((resolve, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error(`The browser did not start:\n${err}`)), 15000);
    child.stderr.on('data', (chunk) => {
      err += chunk;
      const m = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(err);
      if (m) { clearTimeout(timer); resolve(Number(m[1])); }
    });
    child.on('exit', () => reject(new Error(`The browser exited early:\n${err}`)));
  });

  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) for (const fn of listeners) fn(msg);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const close = async () => {
    // Asked to close, the browser ends its helpers too; killed, they hold the profile a while longer.
    const gone = new Promise((r) => child.once('exit', r));
    send('Browser.close').catch(() => {});
    await Promise.race([gone, sleep(5000)]);
    // The process this script started, and only that one.
    child.kill();
    try { ws.close(); } catch { /* already closed */ }
    // A profile still held is left in the temp folder: no reason to lose the pictures.
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows clears it */ }
  };
  return { send, on: (fn) => listeners.add(fn), close };
}

// Runs in the page. Returns what a person would call "something sticks out".
const CHECK = `(() => {
  const doc = document.documentElement;
  const wide = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > doc.clientWidth + 1 && getComputedStyle(el).position !== 'fixed') {
      wide.push((el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName.toLowerCase())
        + ' +' + Math.round(r.right - doc.clientWidth) + 'px');
      if (wide.length >= 5) break;
    }
  }
  // An app that scrolls inside a full-window shell (the page itself never
  // scrolls) hides its length in that element. Its overflow is added to the
  // window's height, so growing the viewport to the result shows all of it.
  // Only a scroller at least half the window tall counts: a menu or a list
  // inside a card is not the page.
  let inner = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (el.clientHeight < innerHeight / 2) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy === 'auto' || oy === 'scroll') inner = Math.max(inner, el.scrollHeight - el.clientHeight);
  }
  return JSON.stringify({
    overflowX: doc.scrollWidth - doc.clientWidth,
    height: Math.max(doc.scrollHeight, document.body.scrollHeight, innerHeight + inner),
    wide,
    theme: doc.dataset.theme ?? null,
    truncated: [...document.querySelectorAll('body *')].filter((el) =>
      el.children.length === 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis').length,
  });
})()`;

// Runs in the page: what is still missing from the picture. A chart that has not
// measured its box yet is an empty card, and videos are held at their first frame.
const MISSING = `(async () => {
  for (const v of document.querySelectorAll('video')) { v.autoplay = false; v.controls = false; v.pause(); if (v.currentTime) v.currentTime = 0; }
  // A text cursor blinks.
  document.documentElement.style.caretColor = 'transparent';
  for (const i of document.querySelectorAll('input, textarea')) i.style.caretColor = 'transparent';
  // Lower pictures load only near the window, and the page is measured by its height.
  for (const i of document.images) if (i.loading === 'lazy') i.loading = 'eager';
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const charts = [...document.querySelectorAll('.recharts-responsive-container')].filter((el) => seen(el) && !el.querySelector('svg')).length;
  const images = [...document.images].filter((i) => seen(i) && !i.complete);
  const videos = [...document.querySelectorAll('video')].filter((v) => v.seeking).length;
  await document.fonts.ready;
  await Promise.all([...document.images].filter((i) => i.complete && i.naturalWidth).map((i) => i.decode().catch(() => {})));
  return JSON.stringify({ charts, images: images.length, videos });
})()`;

// Runs in the page: scrolls the element to the middle and returns its centre
// and the box to photograph (the card around it, or the window when the
// element is not in a card or what it opens is drawn outside one).
const LOCATE = (selector, click) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return null;
  el.scrollIntoView({ block: 'center' });
  const b = el.getBoundingClientRect();
  // What a click opens (a menu, a dialog) is drawn outside the card: photograph the window.
  const card = ${click ? 'null' : "el.closest('.card')"};
  const c = card ? card.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const top = Math.max(0, c.top), left = Math.max(0, c.left);
  return JSON.stringify({
    x: b.left + b.width / 2, y: b.top + b.height / 2,
    // The pointer takes window coordinates; a screenshot clip takes page coordinates.
    clip: { x: left + scrollX, y: top + scrollY, width: Math.min(c.width, innerWidth - left), height: Math.min(c.top + c.height, innerHeight) - top },
  });
})()`;

/**
 * Captures each URL in each theme. Returns one result per capture:
 * { name, file, theme, height, problems: string[] }.
 * `prepare({ send, on, theme, url })` runs before each page loads, for a caller that
 * freezes the clock or answers requests itself (health/looks.mjs in Onyx).
 * `reload` loads the page again in a window of its full height, instead of growing
 * the window around charts already drawn, which left some of them blank.
 */
export async function capture({ urls, out, width = 1280, themes = ['dark', 'light'], settle = 2500, storage = {}, states = [], themeCookie = null, keepViewport = false, reload = false, prepare = null }) {
  fs.mkdirSync(out, { recursive: true });
  const browser = await launch(width, 900);
  const results = [];
  try {
    const { send, on } = browser;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Network.enable');
    let errors = [];
    on((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') errors.push(`page error: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`.split('\n')[0]);
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(`console error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`.slice(0, 200));
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(`${msg.params.entry.source} error: ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`.slice(0, 200));
      if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) errors.push(`request failed: ${msg.params.errorText}`);
    });

    for (const url of urls) {
      for (const theme of themes) {
        errors = [];
        const target = new URL(url);
        target.searchParams.set('theme', theme);
        await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        // Reduced motion: growing the window to the whole page restarts a chart's
        // draw-in, and headless frames do not advance it, so animated charts came
        // out empty (Media Vault and Personal Finance, 2026-12-14 and 12-15). Charts
        // that honour the setting, as the rulebook asks, draw at once.
        await send('Emulation.setEmulatedMedia', { features: [
          { name: 'prefers-color-scheme', value: theme },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ] });
        // An app that keeps the theme in a cookie its server reads (so the first paint is right).
        if (themeCookie) await send('Network.setCookie', { name: themeCookie, value: theme, url: target.origin });
        if (Object.keys(storage).length) {
          await send('Page.addScriptToEvaluateOnNewDocument', {
            source: `try{${Object.entries(storage).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)})`).join(';')}}catch(e){}`,
          });
        }
        if (prepare) await prepare({ send, on, theme, url: target });
        const load = async (method, params) => {
          const loaded = new Promise((resolve) => on((msg) => { if (msg.method === 'Page.loadEventFired') resolve(); }));
          await send(method, params);
          await Promise.race([loaded, sleep(20000)]);
          await settled();
        };
        // Settle while forcing frames: a headless page that nothing paints runs no
        // animation frames or resize observers, so a chart kept its first width and
        // a count-up its first frame. A one-pixel capture asks for a frame each time.
        let missing = null;
        const settled = async () => {
          for (let waited = 0; waited < settle; waited += 250) {
            await sleep(250);
            await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1, height: 1, scale: 1 } });
          }
          // On a busy PC the time above is not always enough. Ask again, painting the whole
          // window and saying it was resized, which is what makes a chart measure itself.
          missing = null;
          for (let tries = 0; tries < 20; tries++) {
            const left = JSON.parse((await send('Runtime.evaluate', { expression: MISSING, awaitPromise: true, returnByValue: true })).result.value ?? '{}');
            missing = Object.entries(left).filter(([, n]) => n > 0).map(([what, n]) => `${n} ${what}`).join(', ') || null;
            if (!missing) break;
            await send('Runtime.evaluate', { expression: "dispatchEvent(new Event('resize'))" });
            await send('Page.captureScreenshot', { format: 'png' });
            await sleep(500);
          }
        };
        await load('Page.navigate', { url: target.href });

        const state = JSON.parse((await send('Runtime.evaluate', { expression: CHECK, returnByValue: true })).result.value);
        const problems = [...new Set(errors)];
        if (state.overflowX > 0) problems.push(`scrolls sideways by ${state.overflowX}px (${state.wide.join(', ') || 'no single element found'})`);
        if (state.theme && state.theme !== theme) problems.push(`asked for ${theme}, page is ${state.theme}`);

        // The whole page: grow the viewport to the page, so sticky and fixed parts sit where they belong.
        // keepViewport captures beyond the window instead: an app sized in viewport units
        // (a 100dvh sidebar, a min-h-dvh column) grows with the window and is caught mid-layout.
        let shot;
        if (keepViewport) {
          shot = await send('Page.captureScreenshot', {
            format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: state.height, scale: 1 },
          });
        } else {
          await send('Emulation.setDeviceMetricsOverride', { width, height: state.height, deviceScaleFactor: 1, mobile: false });
          if (reload) await load('Page.reload', {});
          else await sleep(400);
          // Not captureBeyondViewport: it resizes the page at the moment of the picture,
          // and a chart caught redrawing is an empty card. The window is the page here.
          shot = await send('Page.captureScreenshot', { format: 'png' });
        }
        if (missing) problems.push(`never appeared: ${missing}`);
        const name = `${(target.pathname.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home')}${
          [...target.searchParams].filter(([k]) => k !== 'theme').map(([k, v]) => `-${k}-${v}`).join('')}-${theme}`;
        const file = path.join(out, `${name}.png`);
        fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
        // Hover and open states, one small image each, at the normal viewport.
        let stateShots = 0;
        if (states.length) {
          await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
          await sleep(800);
        }
        for (const [i, entry] of states.entries()) {
          const click = entry.startsWith('click:');
          const selector = click ? entry.slice(6) : entry;
          const found = (await send('Runtime.evaluate', { expression: LOCATE(selector, click), returnByValue: true })).result.value;
          if (!found) { problems.push(`state ${i + 1}: nothing matches ${selector}`); continue; }
          const at = JSON.parse(found);
          // Two moves: a pointer that only ever appears in place raises no hover in some charts.
          await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x - 2, y: at.y - 2 });
          await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
          if (click) {
            await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', clickCount: 1 });
            await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', clickCount: 1 });
          }
          await sleep(600);
          await send('Runtime.evaluate', { expression: "document.querySelectorAll('input, textarea').forEach((i) => { i.style.caretColor = 'transparent'; })" });
          // A click is photographed as the window: a clip of it, just after a resize, mixed two moments.
          const part = await send('Page.captureScreenshot', click ? { format: 'png' } : { format: 'png', clip: { ...at.clip, scale: 1 } });
          fs.writeFileSync(path.join(out, `${name}-state-${i + 1}.png`), Buffer.from(part.data, 'base64'));
          stateShots++;
          if (click) {
            await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
          }
          await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
          await sleep(200);
        }
        results.push({ name, file, theme, height: state.height, truncated: state.truncated, stateShots, problems });
      }
    }
  } finally {
    await browser.close();
  }
  return results;
}

function report(results) {
  for (const r of results) {
    console.log(`${r.problems.length ? 'FAIL' : 'ok  '} ${r.name}  ${r.height}px tall, ${r.truncated} truncated label${r.truncated === 1 ? '' : 's'}${r.stateShots ? `, ${r.stateShots} states` : ''}`);
    for (const p of r.problems) console.log(`       ${p}`);
  }
  if (results[0]) console.log(`Images: ${path.dirname(results[0].file)}`);
  return results.some((r) => r.problems.length > 0) ? 1 : 0;
}

// ---------------------------------------------------------------- command line
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? fallback : args.splice(i, 2)[1];
  };
  const width = Number(flag('width', 1280));
  const out = path.resolve(flag('out', path.join(os.tmpdir(), 'onyx-shots')));
  const themes = flag('themes', 'dark,light').split(',');
  const themeCookie = flag('theme-cookie', null);
  const keepViewport = args.includes('--keep-viewport');
  let states = flag('states', '').split('|').filter(Boolean);
  const demo = args.includes('--demo');
  const urls = args.filter((a) => !a.startsWith('--'));

  let server;
  if (demo) {
    // Our own demo server, on its own port so a running `npm run demo` is left alone.
    const port = 7899;
    server = spawn(process.execPath, [fileURLToPath(new URL('./demo.mjs', import.meta.url))], {
      env: { ...process.env, PORT: String(port) }, stdio: 'ignore',
    });
    urls.push(`http://127.0.0.1:${port}/`);
    // What a still picture of the page cannot show: tooltips, hovers, open menus.
    if (states.length === 0) states = [
      '#daily .recharts-area-area', '#top .recharts-bar-rectangle', '#share .recharts-pie-sector',
      '#hours .recharts-bar-rectangle:nth-child(20)', '#stacked .recharts-area-area', '#level .recharts-area-area',
      '#weekday .recharts-bar-rectangle:nth-child(2)', '#timeofday .recharts-bar-rectangle:nth-child(6)', '#month .recharts-bar-rectangle:nth-child(11)', '#hourgrid .heatmap-cell:nth-of-type(200)', '#apps tbody tr:nth-child(2) td', '.score-card',
      'click:#apps tbody tr:nth-child(2) .icon-btn', 'click:.topbar .icon-btn', 'click:#open-dialog',
    ];
    for (let i = 0; i < 40; i++) {
      try { if ((await fetch(urls[0])).ok) break; } catch { /* not up yet */ }
      await sleep(250);
    }
  }
  if (urls.length === 0) {
    console.error('Usage: node scripts/shots.mjs <url> [more urls] [--width 1280] [--out dir] [--themes dark,light] [--states "sel|click:sel"]');
    process.exit(2);
  }
  let code = 1;
  try {
    code = report(await capture({ urls, out, width, themes, states, themeCookie, keepViewport }));
  } finally {
    server?.kill();
  }
  process.exit(code);
}
