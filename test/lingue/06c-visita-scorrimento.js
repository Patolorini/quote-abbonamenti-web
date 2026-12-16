// Prove indipendenti sullo scorrimento dei testi (Task 6b, parte web). Non usano SCORRI_SEL ne' nessun elemento dell'implementazione: leggono i nodi di testo visibili.
// Uso: NODE_PATH=$(npm root -g) node test/lingue/06c-visita-scorrimento.js
//      Ogni visita dura ~1,5 minuti: per restare sotto i 5 minuti a prova si puo' scegliere (env PARTE, separate da virgola):
//      A390, A320 (italiano), B320, B360, B320r (tedesco +30%; "r" = Riduci movimento). Esempio: PARTE=A390,A320 node test/lingue/06c-visita-scorrimento.js. Senza PARTE: tutte (circa 8 minuti).
//
//  (A) italiano: sull'INTERA visita (test/lingue/visita.js, 38 passi) a 390x844 e a 320x568 non compare mai una classe `scorri` ne' un `.sc-in`
//      (un osservatore sul DOM li cattura nel momento in cui nascono: non basta guardare alla fine);
//  (B) tedesco finto allungato del 30% su TUTTE le chiavi di lingue/fonte-it.json, sull'intera visita, a 320x568 e 360x640 e anche con "Riduci movimento":
//      ogni nodo di testo visibile deve essere tutto dentro lo schermo e dentro ogni antenato che taglia (overflow non visibile),
//      salvo che un antenato `.scorri` lo faccia scorrere (animato, o a mano con "Riduci movimento") e lo raggiunga per intero; i testi che vanno a capo restano dentro per costruzione.
//      Le ECCEZIONI sono esplicite (elenco qui sotto, ognuna col suo perche').
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const L = require("../funzionali/lib.js");
const { visita } = require("./visita.js");
const ROOT = L.ROOT;

/** Eccezioni esplicite: [espressione sulla descrizione del testo, perche']. Nessuna: tutto il testo deve entrare o scorrere. */
const ECCEZIONI = [];

const FONTE = JSON.parse(fs.readFileSync(path.join(ROOT, "lingue", "fonte-it.json"), "utf8"));
const lettere = /\p{L}{3,}/gu;
/** +30% di lettere in ogni parola di almeno 3 lettere (le riprende dalla parola stessa): "Abbonamenti" -> "Abbonamentiabbonam". I segnaposto {0} e i tag restano. */
const allunga = (t) => t.replace(lettere, (w) => { const n = Math.ceil(w.length * 0.3); let x = ""; for (let i = 0; i < n; i++) x += w[i % w.length].toLowerCase(); return w + x; });
const DE = Object.fromEntries((Array.isArray(FONTE) ? FONTE : Object.keys(FONTE)).map((k) => [k, allunga(k)]));

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".svg": "image/svg+xml" };
const serviDe = () => new Promise((res) => {
  const srv = http.createServer((req, rsp) => {
    const u = decodeURIComponent(req.url.split("?")[0]); const f = path.join(ROOT, u === "/" ? "index.html" : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("nf"); return; }
    rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
    if (path.basename(f) === "index.html") {
      let h = fs.readFileSync(f, "utf8");
      const nuovo = "/*I18N-START*/\nconst I18N = " + JSON.stringify({ en: {}, fr: {}, es: {}, de: DE }) + ";\n/*I18N-END*/";
      if (!/\/\*I18N-START\*\/[\s\S]*?\/\*I18N-END\*\//.test(h)) throw new Error("blocco I18N non trovato");
      h = h.replace(/\/\*I18N-START\*\/[\s\S]*?\/\*I18N-END\*\//, () => nuovo);
      rsp.end(h);
    } else fs.createReadStream(f).pipe(rsp);
  }).listen(0, "127.0.0.1", () => res({ srv, url: `http://localhost:${srv.address().port}/` }));
});

/** Nella pagina: osservatore che registra ogni comparsa di .scorri/.sc-in. */
const OSSERVA = () => {
  window.__scorri = [];
  const guarda = () => { const e = document.querySelector(".scorri, .sc-in"); if (e && window.__scorri.length < 5) window.__scorri.push(e.tagName + "." + e.className + " :: " + e.textContent.trim().slice(0, 40)); };
  new MutationObserver(guarda).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  setInterval(guarda, 100);
};
/** Nella pagina: scansione indipendente dei nodi di testo visibili (ogni 100 ms); window.__viol = { descrizione: tipo }. */
const SCANSIONE = () => {
  window.__viol = {}; window.__scansioni = 0;
  const desc = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).join(".") : "");
  let prima = {}; // una segnalazione conta solo se c'e' in due scansioni consecutive (100 ms): fra una modifica del DOM e il fotogramma che la sistema c'e' un attimo di testo non ancora fatto scorrere
  const scansiona = () => {
    window.__scansioni++; const adesso = {};
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode; if (!n.textContent.trim()) continue;
      const pe = n.parentElement; if (!pe || pe.closest("svg, #deco, .tiles, video, script, style, option, [hidden], #toast.hidden") || !pe.getClientRects().length) continue;
      const cs0 = getComputedStyle(pe); if (cs0.visibility === "hidden" || cs0.display === "none") continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (q.width < 1) continue;
      const nome = desc(pe) + " :: " + n.textContent.trim().slice(0, 40);
      let l = q.left, r = q.right, motivo = "";
      for (let a = pe; a && a !== document.documentElement && !motivo; a = a.parentElement) {
        const cs = getComputedStyle(a); if (cs.overflowX === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (a.classList.contains("scorri")) {
          const sc = a.querySelector(":scope > .sc-in"), anim = sc && /^scorri/.test(getComputedStyle(sc).animationName) && sc.getAnimations().length > 0, mano = cs.overflowX === "auto" || cs.overflowX === "scroll";
          const dx = parseFloat(a.style.getPropertyValue("--dx")) || 0, pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), libero = a.clientWidth - pad;
          if (!sc || !(anim || mano)) motivo = "scorri senza animazione ne' scorrimento a mano";
          else if (sc.getBoundingClientRect().width - libero > dx + 1.5) motivo = "scorri: --dx troppo corto, la fine non si raggiunge";
          else if (a.scrollWidth <= a.clientWidth) motivo = "scorri senza testo piu' largo della casella";
        } else if (l < ar.left - 1 || r > ar.right + 1) motivo = `tagliato da ${desc(a)} (${Math.round(Math.max(ar.left - l, r - ar.right))} px)`;
        l = Math.max(l, ar.left); r = Math.min(r, ar.right);
      }
      if (!motivo && (q.right > innerWidth + 1 && !pe.closest(".scorri") || q.left < -1 && !pe.closest(".scorri"))) motivo = `fuori dallo schermo (${Math.round(q.right)} px)`;
      if (motivo) { const k = nome + " -> " + motivo; adesso[k] = 1; if (prima[k]) window.__viol[k] = 1; }
    }
    prima = adesso;
  };
  setInterval(scansiona, 100);
};

(async () => {
  const { srv, url } = await L.serve(); const deSrv = await serviDe(); const b = await L.launch();
  const ORA = new Date("2026-06-15T10:00:00+02:00");
  const apri = async (urlBase, { w, h, lang, reduce = false }) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], reducedMotion: reduce ? "reduce" : "no-preference" });
    const page = await ctx.newPage(); const errori = [];
    page.on("pageerror", (e) => errori.push("pageerror: " + e.message));
    await page.addInitScript(() => { window.__chiavi = new Set(); });
    await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem("__lingua")) { localStorage.setItem(k, v); sessionStorage.setItem("__lingua", "1"); } } catch (e) {} }, ["qa.data.v1", JSON.stringify({ v: 1, settings: { lang } })]);
    await page.addInitScript(OSSERVA); await page.addInitScript(SCANSIONE);
    await page.clock.install({ time: ORA });
    await page.goto(urlBase);
    return { ctx, page, errori };
  };

  // =================================================================== (A) italiano: nessuna casella che scorre in tutta la visita
  const PARTE = process.env.PARTE ? process.env.PARTE.split(",").map((x) => x.trim()) : null, vuole = (x) => !PARTE || PARTE.includes(x);
  for (const [w, h] of [[390, 844], [320, 568]]) {
    if (!vuole("A" + w)) continue;
    const { ctx, page, errori } = await apri(url, { w, h, lang: "it" });
    await visita(page);
    const trovati = await page.evaluate(() => window.__scorri), n = await page.evaluate(() => window.__scansioni);
    L.eq(`italiano ${w}x${h}: in tutta la visita (${page.__visita.fatti.length} passi) nessun .scorri e nessun .sc-in`, trovati, []);
    L.check(`italiano ${w}x${h}: la visita e' stata completa (nessun passo saltato) e osservata (${n} scansioni)`, page.__visita.saltati.length === 0 && n > 50, page.__visita.saltati);
    L.check(`italiano ${w}x${h}: nessun errore di pagina`, errori.length === 0, errori);
    await ctx.close();
  }

  // =================================================================== (B) tedesco allungato del 30% su tutte le chiavi
  L.check(`tedesco finto: ${Object.keys(DE).length} chiavi di fonte-it.json allungate (+30% per parola)`, Object.keys(DE).length > 400 && allunga("Abbonamenti") !== "Abbonamenti");
  const tutte = new Map();
  for (const [w, h, reduce] of [[320, 568, false], [360, 640, false], [320, 568, true]]) {
    if (!vuole("B" + w + (reduce ? "r" : ""))) continue;
    const { ctx, page, errori } = await apri(deSrv.url, { w, h, lang: "de", reduce });
    await visita(page);
    const viol = await page.evaluate(() => Object.keys(window.__viol)), n = await page.evaluate(() => window.__scansioni), scorrono = await page.evaluate(() => document.querySelectorAll(".scorri").length);
    const eccez = viol.filter((v) => ECCEZIONI.some(([re]) => re.test(v))), vere = viol.filter((v) => !eccez.includes(v));
    console.log(`  (${w}x${h}${reduce ? " Riduci movimento" : ""}: ${n} scansioni, ${viol.length} segnalazioni, ${eccez.length} nelle eccezioni)`);
    L.eq(`tedesco +30% ${w}x${h}${reduce ? " con Riduci movimento" : ""}: nessun testo tagliato, fuori schermo o non raggiungibile`, vere, []);
    L.check(`tedesco +30% ${w}x${h}${reduce ? " con Riduci movimento" : ""}: la visita e' stata completa e osservata`, page.__visita.saltati.length === 0 && n > 50, page.__visita.saltati);
    L.check(`tedesco +30% ${w}x${h}${reduce ? " con Riduci movimento" : ""}: nessun errore di pagina`, errori.length === 0, errori);
    for (const v of eccez) tutte.set(v, 1);
    await ctx.close();
  }
  if (tutte.size) console.log("  eccezioni usate:\n   " + [...tutte.keys()].join("\n   "));

  await b.close(); srv.close(); deSrv.srv.close();
  L.summary("06c visita: scorrimento");
})().catch((e) => { console.error(e); process.exit(1); });
