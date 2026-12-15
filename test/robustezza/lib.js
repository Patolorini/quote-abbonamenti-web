// Funzioni comuni per le prove di robustezza (nessuna modifica all'app).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765';
const REPO = path.resolve(__dirname, '..', '..');
const AXE = process.env.AXE_PATH || '/tmp/claude-0/s/221174246898/scratchpad/node_modules/axe-core/axe.min.js';
const KEY = 'qa.data.v1';
let nFail = 0, nPass = 0;
const out = (s) => console.log(s);
const pass = (n, d) => { nPass++; out(`PASS ${n}${d ? ' - ' + d : ''}`); };
const fail = (n, d) => { nFail++; out(`FAIL ${n}${d ? ' - ' + d : ''}`); };
const check = (n, ok, d) => (ok ? pass(n, ok === true ? d : d) : fail(n, d));
const info = (n, d) => out(`INFO ${n}${d ? ' - ' + d : ''}`);
const summary = () => { out(`TOTALE ${nPass} PASS, ${nFail} FAIL`); };

/** Apre una pagina con dati nel localStorage prima dell'avvio. opts: {seed, ctx, now (ms), skipIntro} */
async function openApp(browser, opts = {}) {
  const ctx = await browser.newContext({ locale: 'it-CH', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...(opts.ctx || {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => {
    window.__rej = [];
    window.addEventListener('unhandledrejection', (e) => window.__rej.push(String(e.reason && e.reason.message || e.reason)));
  });
  if (opts.now) {
    await page.addInitScript((target) => {
      const OD = Date, off = target - OD.now();
      class D extends OD { constructor(...a) { if (a.length === 0) super(OD.now() + off); else super(...a); } static now() { return OD.now() + off; } }
      window.Date = D;
    }, opts.now);
  }
  if (opts.seed !== undefined) {
    await page.addInitScript(([k, v]) => { try { if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; if (v !== null) localStorage.setItem(k, v); } } catch (e) {} }, [KEY, opts.seed === null ? null : (typeof opts.seed === 'string' ? opts.seed : JSON.stringify(opts.seed))]);
  }
  const t0 = Date.now();
  await page.goto(opts.url || BASE + '/index.html', { waitUntil: 'load' });
  if (!opts.noWait) await waitReady(page);
  return { ctx, page, errors, loadMs: Date.now() - t0 };
}
async function waitReady(page, timeout = 20000) {
  await page.waitForFunction(() => { const l = document.getElementById('lock'); return l && l.hidden; }, null, { timeout });
  await page.waitForTimeout(150);
}
async function goTab(page, i) { await page.locator('#tabbar button').nth(i).click(); await page.waitForTimeout(120); }
async function problems(page, errors) {
  const rej = await page.evaluate(() => window.__rej || []).catch(() => []);
  return [...errors, ...rej.map((r) => 'unhandledrejection: ' + r)];
}
async function launch() { return chromium.launch(); }
async function addAxe(page) { if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE }); }

module.exports = { BASE, REPO, KEY, AXE, pass, fail, check, info, summary, openApp, waitReady, goTab, problems, launch, addAxe, fs, path, get nFail() { return nFail; } };
