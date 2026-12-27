// Libreria comune per le prove funzionali (Node + Playwright).
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".svg": "image/svg+xml" };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const u = decodeURIComponent(req.url.split("?")[0]); let f = path.join(ROOT, u === "/" ? "index.html" : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("nf"); return; }
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res({ srv, url: `http://localhost:${srv.address().port}/` }));
  });
}

let pass = 0, fail = 0; const failures = [];
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; failures.push(name); console.log("FAIL  " + name + (extra !== undefined ? "   -> " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : "")); }
}
function eq(name, a, b) { check(name, JSON.stringify(a) === JSON.stringify(b), `atteso ${JSON.stringify(b)}, ottenuto ${JSON.stringify(a)}`); }
function summary(area) { console.log(`\n== ${area}: ${pass} PASS, ${fail} FAIL ==`); process.exitCode = fail ? 1 : 0; }

/** Apre una pagina con data fissata (clock che prosegue), fuso Europe/Zurich, errori console raccolti. */
async function open(browser, url, o = {}) {
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", colorScheme: o.colorScheme || "light", serviceWorkers: o.sw ? "allow" : "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], storageState: o.storageState, ...(o.ctxOpts || {}) });
  const page = await ctx.newPage();
  ctx.on("page", (pg) => { if (pg !== page) { ctx.__popups = (ctx.__popups || []); ctx.__popups.push(pg.url()); pg.close().catch(() => {}); } });
  page.ctx = ctx;
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") page.errors.push("console: " + m.text()); });
  page.on("requestfailed", (r) => { if (!/tutorial(-\w\w)?\.mp4/.test(r.url())) page.errors.push("reqfailed: " + r.url()); });
  if (o.time) await page.clock.install({ time: new Date(o.time) });
  if (o.seed) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); } }, ["qa.data.v1", JSON.stringify(o.seed)]);
  if (o.pin) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem("__seededp")) { localStorage.setItem(k, v); sessionStorage.setItem("__seededp", "1"); } }, ["qa.pin.v1", JSON.stringify(o.pin)]);
  await page.goto(url);
  if (o.enter !== false) await enter(page);
  return page;
}
/** Passa la schermata d'entrata e chiude il tutorial se compare. */
async function enter(page) {
  await page.waitForSelector("#lock:not([hidden])", { timeout: 4000 }).catch(() => {});
  const lockVisible = await page.locator("#lock").isVisible();
  if (lockVisible && !(await page.locator("#lockPin").isVisible())) await page.click("#unlockBtn").catch(() => {});
  await page.waitForSelector("#lock", { state: "hidden", timeout: 6000 }).catch(() => {});
  if (await page.locator("#tut").isVisible().catch(() => false)) await page.click("#tut .tbar button");
}
const S = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("qa.data.v1") || "null"));
const tab = (page, name) => page.click(`#tabbar button:has-text("${name}")`);
const txt = (page, sel = "#view") => page.locator(sel).innerText();
/** Sceglie una voce di un menu a tendina e aspetta che l'app l'abbia applicata: i select applicano la scelta dopo 300 ms (dopoSelect in index.html: su iPhone il menu nativo non resta aperto). */
async function scegli(page, sel, v, o) {
  await page.selectOption(sel, v, o);
  await page.waitForFunction(() => ![...document.querySelectorAll("select")].some((s) => s.__rinvio), null, { timeout: 3000 });
  await page.waitForTimeout(50);
}
/** Chiude il foglio con "Annulla": con modifiche non salvate il primo tocco avvisa soltanto, il secondo (non a ridosso: un doppio tocco non conta) chiude. */
async function annulla(page) { await page.click("#shCancel"); if (await page.locator("#sheet").isVisible()) { await page.waitForTimeout(450); await page.click("#shCancel"); } }
/** Imposta lo stato base e ricarica. */
async function seedAndReload(page, state) { await page.evaluate((s) => localStorage.setItem("qa.data.v1", JSON.stringify(s)), state); await page.reload(); await enter(page); }
const base = (extra = {}) => ({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: "nessuno", pinHash: "", pinSalt: "", webauthnId: "" }, ...extra });
const sub = (o) => ({ id: "s1", name: "Netflix", cat: "video", total: 20, cycle: 1, renewal: 1, split: "rate", members: [], history: [], createdAt: new Date(2026, 0, 1).toISOString(), billingDay: 0, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null, ...o });
/** Stesso algoritmo del vecchio hashPin() (formato prima di p2$), per creare un codice "vecchio" nei dati di prova. */
function legacyHashPin(pin, salt) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57, str = salt + ":" + pin;
  for (let r = 0; r < 2000; r++) {
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    str = (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  return str;
}
/** Dati con codice (formato vecchio) già impostato. */
const withOldPin = (pin, extra = {}) => { const salt = "c2FsdFNhbHQ="; const d = base(extra); Object.assign(d.settings, { lockMode: "pin", lock: true, pinSalt: salt, pinHash: legacyHashPin(pin, salt) }); return d; };
async function launch() { return chromium.launch(); }
module.exports = { annulla, scegli, legacyHashPin, withOldPin, serve, check, eq, summary, open, enter, S, tab, txt, seedAndReload, base, sub, launch, ROOT };
