// Checks in a real browser (Chromium, through Playwright), run on GitHub before each upload:
//   1. tests/index.html: every test, including the IndexedDB ones Node can't run;
//   2. the home page on a slow mobile connection: it must show within the time budget, with no errors.
// Run: npm install --no-save playwright && npx playwright install chromium && node tests/browser.mjs  (no Python needed)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const SITE = fileURLToPath(new URL('..', import.meta.url)), PORT = 8399, BASE = `http://127.0.0.1:${PORT}/`;
const LOAD_BUDGET_MS = 6000; // on the slow connection below
// Roughly a slow 4G phone connection: 1.6 Mbit/s down, 750 kbit/s up, 150 ms round trip.
const SLOW = { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 };

// A small server that compresses files the way GitHub Pages does, so the timing matches what visitors download.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, BASE).pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(SITE, path));
  if (!file.startsWith(normalize(SITE))) { res.writeHead(403); return res.end(); }
  try {
    let body = await readFile(file); const type = TYPES[extname(file)] || 'application/octet-stream', head = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (/gzip/.test(req.headers['accept-encoding'] || '') && /text|json|javascript|svg/.test(type)) { body = gzipSync(body); head['Content-Encoding'] = 'gzip'; }
    res.writeHead(200, head); res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(PORT, '127.0.0.1');
let failed = 0;
const annotate = msg => { if (process.env.GITHUB_ACTIONS) console.log('::error::' + String(msg).replace(/\r?\n/g, '%0A').slice(0, 1500)); };
const fail = msg => { failed++; console.log('FAIL  ' + msg); annotate(msg); };
process.on('uncaughtException', e => { annotate('browser check crashed: ' + (e?.stack || e)); process.exit(1); });
process.on('unhandledRejection', e => { annotate('browser check crashed: ' + (e?.stack || e)); process.exit(1); });
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { annotate('could not load Playwright: ' + (e?.stack || e)); process.exit(1); }
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  const browser = await chromium.launch();

  // 1. The test page.
  {
    const page = await browser.newPage();
    await page.goto(BASE + 'tests/');
    await page.waitForSelector('#summary', { timeout: 60000 });
    const results = await page.evaluate(() => window.testResults);
    for (const r of results) console.log(`${r.skipped ? 'skip' : r.pass ? 'pass' : 'FAIL'}  ${r.name}${r.error ? '\n      ' + r.error.split('\n')[0] : ''}`);
    for (const r of results.filter(r => !r.pass)) fail(`test page: ${r.name}: ${(r.error || '').split('\n')[0]}`);
    await page.close();
  }

  // 2. The home page, as a first visit on a slow connection.
  {
    const context = await browser.newContext(), page = await context.newPage(), errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    // Firebase is only loaded for signed-in visitors; nothing outside this site should load on a first visit.
    page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !/^(data|blob):/.test(u)) errors.push('unexpected request: ' + u); });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', SLOW);
    const t0 = Date.now();
    await page.goto(BASE);
    await page.waitForFunction(() => { const a = document.getElementById('app'); return a && a.children.length && !/^Loading/.test(a.textContent.trim()); }, null, { timeout: 30000 });
    const ms = Date.now() - t0;
    console.log(`${ms <= LOAD_BUDGET_MS ? 'ok  ' : 'OVER'}  home page shows in ${(ms / 1000).toFixed(1)} s on a slow connection (budget ${LOAD_BUDGET_MS / 1000} s)`);
    if (ms > LOAD_BUDGET_MS) fail(`home page took ${ms} ms (budget ${LOAD_BUDGET_MS} ms)`);
    // A few pages, to catch errors from the page modules.
    for (const h of ['#/quiz', '#/games', '#/browse', '#/sets', '#/progress', '#/settings', '#/k/日', '#/kana', '#/grammar', '#/grammar/temo', '#/shadow', '#/read']) {
      await page.evaluate(x => { location.hash = x; }, h);
      await page.waitForTimeout(600);
    }
    if (errors.length) errors.forEach(e => fail(e)); else console.log('ok    no errors on the main pages');
    await context.close();
  }
  {
    const { riverChecks } = await import('./river.browser.mjs');
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await riverChecks(page, BASE);
    errors.forEach(fail);
    await page.close();
  }
  {
    const { cardChecks } = await import('./cards.browser.mjs');
    const page = await browser.newPage({ hasTouch: true, colorScheme: 'dark', viewport: { width: 390, height: 844 } });
    page.on('pageerror', e => fail(String(e)));
    await cardChecks(page, BASE);
    await page.close();
  }
  {
    const { sentenceChecks } = await import('./sentence.browser.mjs');
    const page = await browser.newPage({ hasTouch: true, colorScheme: 'dark', viewport: { width: 390, height: 844 } });
    page.on('pageerror', e => fail(String(e)));
    await sentenceChecks(page, BASE);
    await page.close();
  }
  await browser.close();
} catch (e) { fail(String(e?.stack || e)); }
finally { server.close(); }
console.log(failed ? `\n${failed} problem(s)` : '\nAll browser checks passed');
process.exit(failed ? 1 : 0);
