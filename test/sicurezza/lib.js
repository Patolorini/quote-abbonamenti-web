// Libreria comune per le prove di sicurezza (non modifica mai index.html / sw.js).
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".mp4": "video/mp4" };

function serve(opts = {}) {
  const log = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    log.push({ method: req.method, path: u.pathname, search: u.search });
    if (opts.handler && opts.handler(req, res, u)) return;
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("nf"); }
    res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ url: "http://localhost:" + srv.address().port + "/", log, close: () => srv.close() })));
}

let nPass = 0, nFail = 0;
function check(name, ok, detail) {
  if (ok) { nPass++; console.log("PASS  " + name + (detail ? "  [" + detail + "]" : "")); }
  else { nFail++; console.log("FAIL  " + name + (detail ? "  -> " + detail : "")); }
}
const info = (name, detail) => console.log("INFO  " + name + (detail ? "  -> " + detail : ""));
const teorico = (name, detail) => console.log("TEORICO  " + name + (detail ? "  -> " + detail : ""));

const subTemplate = (o = {}) => ({ id: "s1", name: "Netflix", cat: "video", total: 20, cycle: 1, renewal: 1, split: "rate", members: [{ name: "Marco", share: 10 }], history: [], createdAt: new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1).toISOString(), billingDay: 0, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null, ...o });
const baseData = (o = {}) => ({ v: 1, subs: [subTemplate()], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, lockMode: "nessuno", pinHash: "", pinSalt: "", webauthnId: "" }, ...o });

/** Apre una pagina con localStorage già riempito (seed = oggetto o stringa grezza). */
async function open(browser, base, { data, rawData, pin, ctxOpts, mockAndroid } = {}) {
  const ctx = await browser.newContext({ locale: "it-CH", viewport: { width: 400, height: 800 }, serviceWorkers: "block", ...(ctxOpts || {}) });
  const page = await ctx.newPage();
  const errors = [], dialogs = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  await page.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; }; });
  if (mockAndroid) await page.addInitScript(mockAndroid);
  await page.goto(base + "index.html");
  await page.evaluate(([d, r, p]) => {
    if (r !== undefined) localStorage.setItem("qa.data.v1", r); else if (d) localStorage.setItem("qa.data.v1", JSON.stringify(d));
    if (p !== undefined) localStorage.setItem("qa.pin.v1", p);
  }, [data, rawData, pin]);
  await page.reload();
  await page.waitForTimeout(250);
  return { ctx, page, errors, dialogs };
}
/** Salta la schermata d'entrata (senza blocco) */
async function enter(page) { await page.waitForTimeout(3300); }

/** Stesso algoritmo di hashPin() in index.html, per generare un PIN valido nei dati di prova. */
function hashPin(pin, salt) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57, str = salt + ":" + pin;
  for (let r = 0; r < 2000; r++) {
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    str = (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  return str;
}
const withPin = (pin = "2580", extra = {}) => { const salt = "c2FsdFNhbHQ="; const d = baseData(); Object.assign(d.settings, { lockMode: "pin", lock: true, pinSalt: salt, pinHash: hashPin(pin, salt), ...extra }); return d; };

async function main(fn) {
  const srv = await serve(); const browser = await chromium.launch();
  try { await fn(browser, srv.url, srv); } catch (e) { console.log("FAIL  (errore del test) -> " + (e && e.stack || e)); nFail++; }
  await browser.close(); srv.close();
}
module.exports = { serve, check, info, teorico, open, enter, baseData, subTemplate, withPin, hashPin, main, ROOT };
