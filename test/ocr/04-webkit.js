// La pagina di prova (prova/) in un WebKit vero: WebKitGTK guidato con WebDriver. Non è Safari su iPhone, ma è lo stesso motore
// (e come Safari non ha «ctx.filter»). Serve: apt-get install webkit2gtk-driver xvfb. Se mancano la prova è saltata.
// Uso: NODE_PATH=$(npm root -g) timeout 280 node test/ocr/04-webkit.js      (SCATTI=/cartella per salvare le immagini)
"use strict";
const fs = require("fs"), path = require("path"), { spawn, spawnSync } = require("child_process");
const { serve, check, eq, summary } = require("../funzionali/lib.js");

const FOTO = path.join(__dirname, "foto"), SCATTI = process.env.SCATTI, CHIAVE = "remabo.prova.web.v1";
const ATTESI = require("./foto/attesi.json");
const BROWSER = "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser";
const b64 = (f) => fs.readFileSync(path.join(FOTO, f)).toString("base64");
const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Avvia WebKitWebDriver (con uno schermo finto se serve) e apre una sessione. */
async function webkit(porta = 4517) {
  const comando = ["WebKitWebDriver", "--port=" + porta, "--host=127.0.0.1"];
  if (!process.env.DISPLAY) comando.unshift("xvfb-run", "-a");
  const p = spawn(comando[0], comando.slice(1), { stdio: "ignore", detached: true, env: { ...process.env, NO_PROXY: "localhost,127.0.0.1", no_proxy: "localhost,127.0.0.1" } });
  const spegni = () => { try { process.kill(-p.pid); } catch (e) {} }; // solo il gruppo avviato qui
  process.on("exit", spegni);
  const chiama = async (metodo, via, corpo) => {
    const r = await fetch("http://127.0.0.1:" + porta + via, { method: metodo, body: corpo && JSON.stringify(corpo), headers: { "content-type": "application/json" } });
    const j = await r.json(); if (!r.ok) throw new Error(via + " " + JSON.stringify(j.value).slice(0, 600)); return j.value;
  };
  for (let i = 0; i < 100; i++) { try { await chiama("GET", "/status"); break; } catch (e) { await aspetta(100); } }
  const s = await chiama("POST", "/session", { capabilities: { alwaysMatch: { "webkitgtk:browserOptions": { binary: BROWSER, args: ["--automation"] } } } });
  const S = "/session/" + s.sessionId;
  await chiama("POST", S + "/timeouts", { script: 120000 });
  await chiama("POST", S + "/window/rect", { width: 393, height: 852 }).catch(() => {});
  const w = {
    versione: s.capabilities.browserVersion,
    vai: (url) => chiama("POST", S + "/url", { url }),
    ricarica: () => chiama("POST", S + "/refresh", {}),
    js: (script, ...args) => chiama("POST", S + "/execute/sync", { script, args }),
    async asincrono(corpo, ...args) { // `corpo` è il testo di una funzione async
      const r = await chiama("POST", S + "/execute/async", { script: `const a = [...arguments], fine = a.pop(); (${corpo})(...a).then((v) => fine({ v }), (e) => fine({ e: String(e && (e.stack || e.message) || e) }));`, args });
      if (r.e) throw new Error(r.e); return r.v;
    },
    async file(nome) { // sceglie davvero il file nel campo della pagina
      const e = await w.js('return document.getElementById("prova").shadowRoot.getElementById("file")');
      await chiama("POST", S + "/element/" + Object.values(e)[0] + "/value", { text: path.resolve(FOTO, nome) });
    },
    async attendi(condizione, ms = 90000) {
      const t = Date.now();
      while (!(await w.js("return !!(" + condizione + ")"))) { if (Date.now() - t > ms) throw new Error("non succede: " + condizione); await aspetta(100); }
    },
    async scatto(n) { if (SCATTI) fs.writeFileSync(path.join(SCATTI, n + ".png"), Buffer.from(await chiama("GET", S + "/screenshot"), "base64")); },
    async chiudi() { try { await chiama("DELETE", S); } catch (e) {} spegni(); },
  };
  return w;
}

const TESTO = 'document.getElementById("prova").shadowRoot.querySelector("main").innerText';
const PRONTA = 'document.getElementById("prova") && document.getElementById("prova").shadowRoot.getElementById("conto").textContent';
const CONTO = 'return document.getElementById("prova").shadowRoot.getElementById("conto").textContent';
const LETTO = 'document.getElementById("prova").shadowRoot.getElementById("attesa").hidden && document.getElementById("prova").shadowRoot.querySelector("#risultato .scheda")';
const premi = (w, nome) => w.js('[...document.getElementById("prova").shadowRoot.querySelectorAll("button")].find((b) => b.textContent === arguments[0]).click()', nome);
const leggi = (w, dati) => w.asincrono(`async (d) => {
  const blob = new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))]), t = performance.now();
  try { const r = await Lettore.leggi(blob); return { ...leggiRicevuta(r.testo, new Date()), testo: r.testo, origine: r.origine, ms: Math.round(performance.now() - t) }; }
  catch (e) { return { codice: e.codice, dettaglio: e.dettaglio }; } }`, dati);

/** Toglie, nella pagina e nei worker, ciò che iOS 18 non ha ma questo WebKit (più nuovo) sì: il lettore deve cavarsela lo stesso. */
const COME_IOS18 = `(() => {
  const via = (o, n) => { if (o) try { delete o[n]; } catch (e) {} };
  via(Math, "sumPrecise"); via(Promise, "try"); via(RegExp, "escape"); via(self, "Float16Array"); via(self, "Iterator");
  for (const M of [Map, WeakMap]) { via(M.prototype, "getOrInsert"); via(M.prototype, "getOrInsertComputed"); }
  for (const n of ["toHex", "toBase64", "setFromHex", "setFromBase64"]) via(Uint8Array.prototype, n);
  via(Uint8Array, "fromHex"); via(Uint8Array, "fromBase64");
  if (self.ReadableStream) { via(ReadableStream.prototype, Symbol.asyncIterator); via(ReadableStream.prototype, "values"); }
  if (self.OffscreenCanvasRenderingContext2D) via(OffscreenCanvasRenderingContext2D.prototype, "filter");
})();`;

(async () => {
  if (spawnSync("which", ["WebKitWebDriver"]).status !== 0 || !fs.existsSync(BROWSER)) {
    console.log("SALTATA: manca WebKitWebDriver (apt-get install webkit2gtk-driver xvfb)");
    return summary("WebKit");
  }
  const { srv, url } = await serve();
  const w = await webkit();
  try {
    console.log("      WebKitGTK " + w.versione);
    // i dati dell'app vera, sulla stessa origine
    await w.vai(url + "vuota");
    const app = { "qa.data.v1": '{"v":1,"subs":[{"name":"Netflix di casa è"}]}', "qa.data.v1.bak": "{rotto", "qa.pin.v1": '{"f":2}' };
    await w.js("for (const [k, v] of Object.entries(arguments[0])) localStorage.setItem(k, v)", app);
    const tutto = () => w.js("return Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])");

    await w.vai(url + "prova/index.html");
    await w.attendi(PRONTA);
    eq("questo WebKit non ha «ctx.filter» (come Safari)", await w.js('return "filter" in document.createElement("canvas").getContext("2d")'), false);
    await w.scatto("k1-inizio");

    await w.file("it-netflix__pulita.jpg");
    await w.attendi(LETTO);
    let t = await w.js("return " + TESTO);
    check("foto scelta dal campo: nome, importo, periodo, giorno", /Nome\s+Netflix/.test(t) && /Importo\s+CHF 18\.90/.test(t) && /Periodo\s+Ogni mese/.test(t) && /Giorno\s+Il 5/.test(t), t);
    await w.scatto("k2-trovato");
    await premi(w, "Sì");
    check("conteggio dopo il Sì", /^Importo giusto 1 su 1 /.test(await w.js(CONTO)), await w.js(CONTO));
    await w.file("testo.pdf");
    await w.attendi(LETTO + " && " + TESTO + ".includes('18.90')");
    check("PDF con testo scelto dal campo", /Importo\s+CHF 18\.90/.test(await w.js("return " + TESTO)) && /^Importo giusto 1 su 2 /.test(await w.js(CONTO)), await w.js(CONTO));

    // tutte le foto di prova: la pulizia dell'immagine funziona anche qui
    let giusti = 0; const tempi = [], sbagliate = [];
    for (const a of ATTESI) {
      const r = await leggi(w, b64(a.file));
      if (r.importo === a.importo) giusti++; else sbagliate.push([a.file, r.codice || r.testo]);
      tempi.push(r.ms);
    }
    check(`importo giusto in almeno 13 foto su 14 (${giusti})`, giusti >= 13, sbagliate);
    console.log(`      tempo tipico ${tempi.slice().sort((x, y) => x - y)[tempi.length >> 1]} ms, massimo ${Math.max(...tempi)} ms`);
    const exif = await leggi(w, b64("exif6.jpg"));
    eq("foto girata con EXIF", exif.importo, 18.9);
    for (const f of ["foto.pdf", "foto-jpx.pdf"]) { const r = await leggi(w, b64(f)); check("PDF di sola immagine: " + f, r.origine === "pdf-foto" && r.importo === 18.9, r); }
    const grande = await w.asincrono(`async (d) => {
      const img = new Image(); img.src = "data:image/jpeg;base64," + d; await img.decode();
      const c = document.createElement("canvas"); c.width = 6000; c.height = 8000; c.getContext("2d").drawImage(img, 0, 0, 6000, 8000);
      const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8)); c.width = c.height = 0;
      const r = await Lettore.leggi(b); return leggiRicevuta(r.testo, new Date()).importo; }`, b64("it-netflix__pulita.jpg"));
    eq("foto da 48 milioni di punti", grande, 18.9);

    await w.file("attesi.json");
    await w.attendi(TESTO + ".includes('codice: formato')");
    check("file rifiutato: nel totale, a parte", /^Importo giusto 1 su 3 /.test(await w.js(CONTO)), await w.js(CONTO));
    await w.scatto("k3-rifiutato");
    await w.ricarica();
    await w.attendi(PRONTA);
    check("il conteggio resta dopo la ricarica", /^Importo giusto 1 su 3 /.test(await w.js(CONTO)), await w.js(CONTO));

    const salvato = await tutto(), prova = (salvato.find(([k]) => k === CHIAVE) || [])[1];
    eq("i dati dell'app sono identici byte per byte, nessun'altra chiave", salvato.filter(([k]) => k !== CHIAVE), Object.entries(app).sort());
    check("c'è la chiave della prova, con soli numeri", !!prova && !/Netflix|CHF/.test(prova), prova);
    eq("nessun database, nessuna cache, nessun service worker", await w.asincrono("async () => [(await indexedDB.databases()).length, (await caches.keys()).length, navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0]"), [0, 0, 0]);

    // come iOS 18: si tolgono le funzioni più nuove prima che i motori vengano caricati, anche dentro i worker
    await w.js(`${COME_IOS18}
      const Vero = Worker, come = arguments[0];
      window.Worker = function (indirizzo, opzioni) { return new Vero(URL.createObjectURL(new Blob([come + "\\nimportScripts(" + JSON.stringify(String(indirizzo)) + ");"], { type: "application/javascript" })), opzioni); };`, COME_IOS18);
    eq("(la simulazione toglie davvero le funzioni nuove)", await w.js("return [typeof Map.prototype.getOrInsertComputed, typeof Uint8Array.prototype.toHex]"), ["undefined", "undefined"]);
    for (const [f, origine] of [["it-netflix__pulita.jpg", "foto"], ["testo.pdf", "pdf-testo"], ["foto.pdf", "pdf-foto"], ["foto-jpx.pdf", "pdf-foto"]]) {
      const r = await leggi(w, b64(f));
      check("senza le funzioni più nuove di iOS 18: " + f, r.origine === origine && r.importo === 18.9, r);
    }
  } finally { await w.chiudi(); srv.close(); }
  summary("WebKit");
})().catch((e) => { console.error(e); process.exit(1); });
