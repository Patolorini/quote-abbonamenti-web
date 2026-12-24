// La pagina di prova del sito (prova/), servita come su GitHub Pages (in una sottocartella, con il service worker dell'app attivo),
// in un telefono. Prima di tutto la sicurezza: stessa origine dell'app vera, i cui dati non devono essere né letti né cambiati.
// Uso: NODE_PATH=$(npm root -g) timeout 280 node test/ocr/03-web.js      (SCATTI=/cartella per salvare le immagini)
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const { check, eq, summary, base, sub, enter } = require("../funzionali/lib.js");
const { genera, OUT } = require("../../strumenti/ocr/prova-ricevuta.js");

const ROOT = path.resolve(__dirname, "../.."), FOTO = path.join(__dirname, "foto"), SCATTI = process.env.SCATTI;
const ATTESI = require("./foto/attesi.json"), CASI = require("../catalogo/casi-ricevute.json");
const SOTTO = "/quote-abbonamenti-web/", CHIAVE = "remabo.prova.web.v1";
const TIPI = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };

/** Come GitHub Pages: sito in una sottocartella, cartella -> index.html. `ritardo` rallenta i motori, `giu` finge la rete assente. */
function pagine() {
  const stato = { ritardo: 0, giu: false, richieste: [] };
  const srv = http.createServer((q, r) => {
    if (stato.giu) return q.socket.destroy();
    stato.richieste.push(q.method + " " + q.url);
    const u = decodeURIComponent(q.url.split("?")[0]);
    let f = path.join(ROOT, u.slice(SOTTO.length));
    if (u.startsWith(SOTTO) && f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    if (!u.startsWith(SOTTO) || !f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end("nf"); }
    setTimeout(() => { r.writeHead(200, { "content-type": TIPI[path.extname(f)] || "application/octet-stream", "cache-control": "max-age=600" }); fs.createReadStream(f).pipe(r); }, /motore-/.test(u) ? stato.ritardo : 0);
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ srv, stato, url: `http://localhost:${srv.address().port}${SOTTO}` })));
}

/** Registra (nel processo della prova, così le ricariche non perdono niente) che cosa la pagina di prova tocca. */
const spia = () => {
  if (!location.pathname.includes("/prova/")) return;
  for (const m of ["getItem", "setItem", "removeItem", "clear", "key"]) {
    const vera = Storage.prototype[m];
    Storage.prototype[m] = function (...a) { window.__uso("chiave", (this === window.localStorage ? "local " : "session ") + String(a[0])); return vera.apply(this, a); };
  }
  const segna = (ogg, nome) => { if (!ogg || !ogg[nome]) return; const vera = ogg[nome].bind(ogg); ogg[nome] = (...a) => { window.__uso("altro", nome); return vera(...a); }; };
  segna(navigator.serviceWorker, "register"); segna(window.Notification, "requestPermission"); segna(indexedDB, "open");
  segna(window.caches, "open"); segna(window.caches, "delete"); segna(navigator.storage, "persist");
};

/** Tutto ciò che resta salvato per l'origine, visto da una pagina qualunque dello stesso sito. */
const istantanea = (p) => p.evaluate(async () => {
  const locale = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); locale[k] = localStorage.getItem(k); }
  const cache = {}; for (const n of await caches.keys()) cache[n] = (await (await caches.open(n)).keys()).map((r) => r.url.replace(/^.*\/quote-abbonamenti-web\//, "")).sort();
  return {
    locale, cache, sessione: sessionStorage.length, cookie: document.cookie,
    database: (await indexedDB.databases()).map((d) => d.name),
    lavoratori: (await navigator.serviceWorker.getRegistrations()).map((r) => [r.scope, (r.active || r.installing || {}).scriptURL]),
  };
});

(async () => {
  eq("prova/ricevuta.js è la copia aggiornata del lettore di index.html", fs.readFileSync(OUT, "utf8"), genera());

  const { srv, stato, url } = await pagine();
  const browser = await chromium.launch();
  const errori = [], fuori = [];
  const telefono = async (opzioni = {}) => {
    const c = await browser.newContext({ locale: "it-CH", timezoneId: "Europe/Zurich", viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, ...opzioni });
    c.on("request", (r) => { if (/^(https?|wss?):/.test(r.url()) && (!r.url().startsWith(url) || r.method() !== "GET" || r.postData())) fuori.push(r.method() + " " + r.url()); });
    return c;
  };
  const nuovaPagina = async (c) => { const p = await c.newPage(); p.on("pageerror", (e) => errori.push(e.message)); return p; };
  const scatto = async (p, n) => { if (SCATTI) await p.screenshot({ path: path.join(SCATTI, n + ".png") }); };
  const conto = (p) => p.locator("#conto").innerText();
  const quanti = (p) => p.locator("#quanti").innerText();
  const testo = (p) => p.locator("#prova main").innerText();
  const scegli = async (p, file) => {
    const [sel] = await Promise.all([p.waitForEvent("filechooser"), p.click("#scegli")]);
    await sel.setFiles(typeof file === "string" ? path.join(FOTO, file) : file);
  };
  const finito = (p) => p.waitForSelector("#attesa", { state: "hidden", timeout: 90000 });

  // ================================================================ 1. l'app vera, con i suoi dati e il suo service worker
  const c = await telefono();
  const usi = { chiave: new Set(), altro: [] };
  await c.exposeFunction("__uso", (tipo, che) => (tipo === "chiave" ? usi.chiave.add(che) : usi.altro.push(che)));
  await c.addInitScript(spia);
  const app = await nuovaPagina(c);
  await app.goto(url);
  const dati = JSON.stringify(base({ subs: [sub({ name: "Netflix di casa", total: 23.9 })] }));
  await app.evaluate((d) => {
    localStorage.setItem("qa.data.v1", d); localStorage.setItem("qa.data.v1.bak", "{rotto");
    localStorage.setItem("qa.pin.v1", '{"f":2,"w":0,"t":1}'); localStorage.setItem("prova.lettore.v1", "vecchia");
  }, dati);
  await app.reload();
  await enter(app);
  await app.evaluate(() => navigator.serviceWorker.ready);
  await app.reload(); // con il service worker ormai attivo la pagina ricaricata è di sicuro sotto il suo controllo
  await enter(app);
  await app.waitForFunction(() => !!navigator.serviceWorker.controller);
  await app.waitForTimeout(500);
  const prima = await istantanea(app);
  check("preparazione: app con dati, service worker e cache attivi", /Netflix di casa/.test(prima.locale["qa.data.v1"]) && prima.lavoratori.length === 1 && Object.keys(prima.cache).length === 1, prima);
  await app.goto("about:blank");

  // ================================================================ 2. la pagina di prova, usata a fondo
  const p = await nuovaPagina(c);
  stato.ritardo = 1500; // la prima volta il motore si scarica: si deve vedere l'avviso
  await p.goto(url + "prova/");
  check("sono sulla pagina di prova, controllata dal service worker dell'app", (await p.title()) === "Remabo prova" && (await p.evaluate(() => !!navigator.serviceWorker.controller)));
  check("lo dice: pagina di prova, i file non escono dal telefono", /pagina di prova/.test(await testo(p)) && /non escono dal telefono/.test(await testo(p)), await testo(p));
  eq("collegamento all'app", await p.locator("#torna").getAttribute("href"), "../");
  eq("conteggio vuoto", await conto(p), "Importo giusto 0 su 0 · tempo tipico –");
  check("all'apertura i motori non si scaricano", !stato.richieste.some((r) => /motore-/.test(r)));
  await scatto(p, "w1-inizio");

  await scegli(p, "it-netflix__pulita.jpg");
  await p.waitForSelector("#primo", { state: "visible", timeout: 5000 }).catch(() => {});
  eq("prima lettura: avviso di scaricamento", await p.locator("#primo").innerText(), "La prima volta scarico il lettore (circa 12 MB).");
  await scatto(p, "w2-scarico");
  await finito(p);
  stato.ritardo = 0;
  let t = await testo(p);
  check("foto letta: nome, importo, periodo, giorno", /Nome\s+Netflix/.test(t) && /Importo\s+CHF 18\.90/.test(t) && /Periodo\s+Ogni mese/.test(t) && /Giorno\s+Il 5/.test(t), t);
  check("i motori vengono da ocr/, con «?prova»", stato.richieste.some((r) => r.endsWith("/ocr/motore-foto.js?prova")) && !stato.richieste.some((r) => /motore-foto\.js$/.test(r)), stato.richieste.filter((r) => /motore/.test(r)));
  check("senza risposta conta come non giusto", /^Importo giusto 0 su 1 /.test(await conto(p)), await conto(p));
  await scatto(p, "w3-trovato");
  await p.getByRole("button", { name: "Sì", exact: true }).click();
  check("dopo il Sì: 1 su 1", /^Importo giusto 1 su 1 /.test(await conto(p)), await conto(p));

  await scegli(p, "testo.pdf");
  await p.waitForSelector("#attesa", { state: "hidden" });
  await p.waitForSelector("text=Letto in");
  check("PDF con testo letto (nessuna risposta: conta come non giusto)", /Importo\s+CHF 18\.90/.test(await testo(p)) && /^Importo giusto 1 su 2 /.test(await conto(p)), await conto(p));
  await scegli(p, "foto.pdf");
  await p.waitForSelector("#attesa", { state: "visible" });
  eq("motore già caricato: niente avviso di scaricamento", await p.locator("#primo").isVisible(), false);
  await finito(p);
  check("PDF di sola immagine letto", /Importo\s+CHF 18\.90/.test(await testo(p)) && /^Importo giusto 1 su 3 /.test(await conto(p)), await testo(p));

  await scegli(p, { name: "finto.pdf", mimeType: "application/pdf", buffer: Buffer.from("ciao") });
  await finito(p);
  t = await testo(p);
  check("file rifiutato: errore con i dettagli", /non è una foto né un PDF/.test(t) && /codice: formato/.test(t) && /browser: Mozilla/.test(t), t);
  check("file rifiutato: nel totale, mostrato a parte", /^Importo giusto 1 su 4 /.test(await conto(p)) && (await quanti(p)) === "File letti: 3 · non letti: 1", [await conto(p), await quanti(p)]);
  await scatto(p, "w4-rifiutato");
  await scegli(p, "fr-ga__poco-storta__r180.jpg");
  await p.click("#annulla");
  await finito(p);
  check("annullata: a parte, fuori dal totale", /^Importo giusto 1 su 4 /.test(await conto(p)) && /annullati \(non contati\): 1/.test(await quanti(p)), await quanti(p));
  await p.reload();
  check("il conteggio resta dopo la ricarica", /^Importo giusto 1 su 4 /.test(await conto(p)), await conto(p));
  await scegli(p, "de-swisscom__pulita.jpg");
  await p.waitForFunction((k) => /"inCorso"/.test(localStorage.getItem(k)), CHIAVE);
  await p.reload();
  check("lettura interrotta da una ricarica: contata tra i non letti", /^Importo giusto 1 su 5 /.test(await conto(p)) && /non letti: 2/.test(await quanti(p)), [await conto(p), await quanti(p)]);

  // il lettore della pagina (copia di quello dell'app) sugli stessi casi condivisi
  const risultati = await p.evaluate((casi) => casi.map((x) => leggiRicevuta(x.testo, new Date(x.oggi))), CASI);
  const norm = (r) => JSON.stringify(Object.keys(r).sort().map((k) => [k, k === "avvisi" ? [...r[k]].sort() : r[k]]));
  eq(`lettore della pagina: tutti i ${CASI.length} casi condivisi`, CASI.filter((x, i) => norm(risultati[i]) !== norm(x.atteso)).map((x) => x.id), []);

  check("pulsanti e collegamento alti almeno 44 px", await p.evaluate(() => [...document.getElementById("prova").shadowRoot.querySelectorAll("button, a")].filter((b) => b.offsetParent).every((b) => b.getBoundingClientRect().height >= 44)));
  check("niente scorrimento di lato", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click("#azzera"); await p.click("#azzera");
  eq("azzerato", await conto(p), "Importo giusto 0 su 0 · tempo tipico –");

  // ================================================================ 3. sicurezza: niente dell'app è stato letto o cambiato
  eq("in tutte le aperture la pagina di prova legge e scrive solo la sua chiave", [...usi.chiave], ["local " + CHIAVE]);
  eq("niente service worker, notifiche, database, cache o memoria persistente richiesti dalla pagina", usi.altro, []);
  const dopo = await istantanea(p);
  const altre = { ...dopo.locale }; delete altre[CHIAVE];
  eq("le chiavi dell'app sono identiche byte per byte e non ce ne sono di nuove", altre, prima.locale);
  eq("unica chiave in più: quella della prova", Object.keys(dopo.locale).filter((k) => !(k in prima.locale)), [CHIAVE]);
  check("nel conteggio solo numeri, niente testo dei file", !/Netflix|CHF|netflix/.test(dopo.locale[CHIAVE]), dopo.locale[CHIAVE]);
  eq("service worker dell'app invariato", dopo.lavoratori, prima.lavoratori);
  eq("database, cookie e sessionStorage come prima", [dopo.database, dopo.cookie], [prima.database, prima.cookie]);
  const nome = Object.keys(prima.cache)[0];
  eq("stessa cache dell'app, con tutti i suoi file", [Object.keys(dopo.cache), prima.cache[nome].filter((f) => !dopo.cache[nome].includes(f))], [[nome], []]);
  eq("in cache il service worker aggiunge solo i piccoli file della pagina, non i motori", dopo.cache[nome].filter((f) => !prima.cache[nome].includes(f)), ["prova/", "prova/ricevuta.js", "prova/schermata.js"]);

  // rete assente dopo una visita: si vede ancora la pagina di prova, non l'app
  stato.giu = true;
  await p.goto(url + "prova/");
  eq("senza rete (dopo una visita) resta la pagina di prova, non l'app", await p.title(), "Remabo prova");
  stato.giu = false;

  await p.goto(url + "prova/");
  await p.click("#torna");
  await p.waitForURL(url);
  await enter(p);
  check("dal collegamento si torna all'app, con i suoi dati", /Netflix di casa/.test(await p.evaluate(() => document.body.innerText + localStorage.getItem("qa.data.v1"))));
  await c.close();

  // ================================================================ 4. se il lettore non si scarica
  const c2 = await telefono({ serviceWorkers: "block" });
  await c2.route(/motore-foto\.js/, (r) => r.abort());
  const p2 = await nuovaPagina(c2);
  await p2.goto(url + "prova/");
  await scegli(p2, "it-netflix__pulita.jpg");
  await finito(p2);
  t = await testo(p2);
  check("motore non scaricato: errore chiaro con i dettagli", /non si è scaricato/.test(t) && /codice: non-scaricato/.test(t) && /motore-foto\.js/.test(t), t);
  await scatto(p2, "w5-non-scaricato");
  await c2.unroute(/motore-foto\.js/);
  await scegli(p2, "it-netflix__pulita.jpg");
  await finito(p2);
  check("tornata la rete, il tentativo dopo riesce", /Importo\s+CHF 18\.90/.test(await testo(p2)), await testo(p2));
  await c2.close();

  // ================================================================ 5. come su iPhone: canvas senza «filter»; createImageBitmap che rifiuta
  const leggiTutte = async (inizio, nomi) => {
    const c3 = await telefono({ serviceWorkers: "block" });
    await c3.addInitScript(inizio);
    const p3 = await nuovaPagina(c3);
    await p3.goto(url + "prova/");
    const out = [];
    for (const f of nomi) out.push(await p3.evaluate(async (d) => {
      const blob = new Blob([Uint8Array.from(atob(d), (x) => x.charCodeAt(0))]);
      try { return leggiRicevuta((await Lettore.leggi(blob)).testo, new Date()); } catch (e) { return { codice: e.codice }; }
    }, fs.readFileSync(path.join(FOTO, f)).toString("base64")));
    const usato = await p3.evaluate(() => window.__filtro || 0);
    await c3.close();
    return { out, usato };
  };
  const senzaFiltro = await leggiTutte(() => {
    window.__filtro = 0;
    for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D])
      Object.defineProperty(C.prototype, "filter", { configurable: true, get: () => undefined, set: () => { window.__filtro++; } });
  }, ATTESI.map((a) => a.file));
  const giusti = ATTESI.filter((a, i) => senzaFiltro.out[i].importo === a.importo).length;
  check(`senza «filter»: importo giusto in almeno 13 foto su 14 (${giusti})`, ATTESI.length === 14 && giusti >= 13, senzaFiltro.out);
  eq("il lettore non usa «filter»", senzaFiltro.usato, 0);
  const viaImg = await leggiTutte(() => { window.createImageBitmap = () => Promise.reject(new Error("non supportato")); }, ["it-netflix__pulita.jpg", "exif6.jpg"]);
  eq("createImageBitmap rifiuta: la foto si legge lo stesso (con <img>)", viaImg.out.map((r) => r.importo), [18.9, 18.9]);

  eq("solo richieste GET al sito: niente esce dal telefono", fuori, []);
  eq("nessun errore di pagina", errori, []);
  await browser.close(); srv.closeAllConnections(); srv.close();
  summary("pagina di prova");
})().catch((e) => { console.error(e); process.exit(1); });
