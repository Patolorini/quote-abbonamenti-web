// Lettore di ricevute da foto o PDF (ocr/lettore.js): su pagina file:// (come nell'APK), senza rete.
// Prima serve generare i motori:  (cd strumenti/ocr && npm ci && node genera.js)
// Uso: NODE_PATH=$(npm root -g) node test/ocr/01-lettore.js
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
process.env.PLAYWRIGHT_DISABLE_FORCED_CHROMIUM_PROXIED_LOOPBACK = "1"; // il server di prova su localhost non passa dal proxy che conta
const { chromium } = require("playwright");
const { serve, check, eq, summary } = require("../funzionali/lib.js");

const ROOT = path.resolve(__dirname, "../.."), FOTO = path.join(__dirname, "foto");
const ATTESI = require("./foto/attesi.json");
const b64 = (nome) => fs.readFileSync(path.join(FOTO, nome)).toString("base64");

/** Legge un file (in base64, o costruito nella pagina da `crea`) e restituisce {testo, origine} o {codice}. */
async function leggi(page, o) {
  return page.evaluate(async (o) => {
    let blob;
    if (o.b64 !== undefined) blob = new Blob([Uint8Array.from(atob(o.b64), (c) => c.charCodeAt(0))]);
    else blob = await new Function("return (" + o.crea + ")()")();
    const ctl = new AbortController(), passi = [];
    if (o.annulla === 0) ctl.abort();
    else if (o.annulla) setTimeout(() => ctl.abort(), o.annulla);
    const t = performance.now();
    try {
      const r = await window.Lettore.leggi(blob, { segnale: ctl.signal, avanzamento: (p) => passi.push(p) });
      const a = window.leggiRicevuta(r.testo, new Date("2026-11-20T10:00:00"));
      return { testo: r.testo, origine: r.origine, letto: a, passi, ms: Math.round(performance.now() - t) };
    } catch (e) {
      return { codice: e.codice || "(senza codice) " + e.message, dettaglio: e.dettaglio, passi, ms: Math.round(performance.now() - t) };
    }
  }, o);
}

/** Un PDF di `n` pagine di testo, fatto con Chromium: "Pagina 1 ... Pagina n". */
async function pdfPagine(browser, n) {
  const c = await browser.newContext(), p = await c.newPage();
  await p.setContent(Array.from({ length: n }, (_, i) => `<div style="${i ? "break-before:page;" : ""}font:16px Arial">Ricevuta di prova<br>Pagina numero ${i + 1} del documento<br>Totale CHF ${i + 1}0.00</div>`).join(""));
  const pdf = await p.pdf({ format: "A4" });
  await c.close();
  return pdf.toString("base64");
}

/** Un PDF con una pagina per ogni pezzo di HTML, fatto con Chromium. */
async function pdfMisto(browser, pagine) {
  const c = await browser.newContext(), p = await c.newPage();
  await p.setContent("<meta charset=utf-8><body style='margin:0'>" + pagine.map((h, i) => `<div style="${i ? "break-before:page;" : ""}height:1080px;overflow:hidden;font:16px Arial">${h}</div>`).join(""));
  const pdf = await p.pdf({ format: "A4" });
  await c.close();
  return pdf.toString("base64");
}

/** PDF protetto da password: basta un dizionario /Encrypt che la password vuota non apre. */
function pdfProtetto() {
  const hex = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";
  const objs = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>",
    `<</Filter/Standard/V 1/R 2/O<${hex}>/U<${hex}>/P -4>>`];
  let s = "%PDF-1.4\n"; const pos = [];
  objs.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("");
  s += `trailer\n<</Size ${objs.length + 1}/Root 1 0 R/Encrypt 4 0 R/ID[<${hex.slice(0, 32)}><${hex.slice(0, 32)}>]>>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(s, "latin1").toString("base64");
}

/** Disegna nella pagina una foto di prova portata a w×h (per foto enormi o strisce). */
const ingrandita = (nome, w, h) => `async () => { const img = new Image(); img.src = "data:image/jpeg;base64,${b64(nome)}"; await img.decode();
  const c = document.createElement("canvas"); c.width = ${w}; c.height = ${h}; const x = c.getContext("2d"); x.fillStyle = "#777"; x.fillRect(0, 0, ${w}, ${h});
  const k = Math.min(${w} / img.width, ${h} / img.height); x.drawImage(img, (${w} - img.width * k) / 2, (${h} - img.height * k) / 2, img.width * k, img.height * k);
  const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8)); c.width = c.height = 0; return b; }`;

(async () => {
  for (const f of ["lettore.js", "motore-foto.js", "motore-pdf.js"])
    if (!fs.existsSync(path.join(ROOT, "ocr", f))) { check(`esiste ocr/${f}`, false, "manca (cd strumenti/ocr && npm ci && node genera.js)"); return summary("lettore"); }

  // Un proxy che conta: qualunque richiesta di rete (anche dai worker) passa di qui e viene rifiutata.
  const rete = [];
  const proxy = http.createServer((q, r) => { rete.push(q.url); r.writeHead(403); r.end(); });
  proxy.on("connect", (q, s) => { rete.push(q.url); s.end("HTTP/1.1 403 Forbidden\r\n\r\n"); });
  await new Promise((ok) => proxy.listen(0, "127.0.0.1", ok));
  // le richieste che il browser fa da sé non riguardano la pagina
  const delBrowser = (u) => /(google|gstatic|googleapis|gvt1)\.com|clients\d\./.test(u);

  const browser = await chromium.launch({ proxy: { server: "http://127.0.0.1:" + proxy.address().port } });
  const errori = [];
  const apri = async (url) => {
    const c = await browser.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const p = await c.newPage();
    p.on("pageerror", (e) => errori.push(e.message));
    p.on("request", (r) => { if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith("http://localhost")) rete.push(r.url()); });
    await p.goto(url);
    return p;
  };
  const spia = await apri("about:blank");
  await spia.evaluate(() => fetch("https://controllo.invalid/x", { mode: "no-cors" }).catch(() => {}));
  check("il controllo della rete vede le richieste", rete.some((u) => u.includes("controllo.invalid")), rete);
  rete.length = 0; await spia.context().close();
  const page = await apri("file://" + ROOT + "/index.html");
  check("il lettore non si carica all'avvio dell'app", await page.evaluate(() => !window.Lettore && !window.Tesseract && !window.pdfjsLib));
  await page.addScriptTag({ url: "file://" + ROOT + "/ocr/lettore.js" });
  check("caricare lettore.js non carica i motori", await page.evaluate(() => !!window.Lettore && !window.Tesseract && !window.pdfjsLib && !document.querySelector('script[src*="motore"]')));

  // ---- foto
  let giusti = 0, nomi = 0; const tempi = [];
  for (const a of ATTESI) {
    const r = await leggi(page, { b64: b64(a.file) });
    const ok = !r.codice && r.letto.importo === a.importo;
    if (ok) giusti++;
    if (!r.codice && r.letto.nome.toLowerCase().includes(a.nome.toLowerCase().slice(0, 5))) nomi++;
    tempi.push(r.ms);
    console.log(`      ${a.file}: ${r.codice || "importo " + r.letto.importo + " (atteso " + a.importo + "), nome «" + r.letto.nome + "»"} ${r.ms} ms`);
    if (/__r\d+/.test(a.file)) check(`foto di traverso o capovolta si legge: ${a.file}`, ok, r.codice || r.testo);
  }
  check(`importo giusto in almeno 12 foto su 14 (${giusti})`, ATTESI.length === 14 && giusti >= 12, giusti);
  check(`nome giusto in almeno 10 foto su 14 (${nomi})`, nomi >= 10, nomi);
  console.log(`      tempo tipico ${tempi.slice().sort((x, y) => x - y)[tempi.length >> 1]} ms, massimo ${Math.max(...tempi)} ms`);
  const prima = await leggi(page, { b64: b64("it-netflix__pulita.jpg") });
  eq("foto: origine", prima.origine, "foto");
  check("foto: avanzamento da 0 a 1, mai indietro", prima.passi.length > 3 && prima.passi.every((p, i) => p >= 0 && p <= 1 && (!i || p >= prima.passi[i - 1])) && prima.passi[prima.passi.length - 1] === 1, prima.passi);
  const exif = await leggi(page, { b64: b64("exif6.jpg") });
  check("foto con orientamento EXIF: si legge", !exif.codice && exif.letto.importo === 18.9, exif.codice || exif.testo);

  // ---- PDF
  const t = await leggi(page, { b64: b64("testo.pdf") });
  eq("PDF con testo: testo esatto", t.testo, "Netflix\nRicevuta di pagamento\nData di addebito: 05.11.2026\nAbonnement général – Zahlungsdatum\nTotale CHF 18.90");
  eq("PDF con testo: origine", t.origine, "pdf-testo");
  for (const f of ["foto.pdf", "foto-jpx.pdf"]) {
    const r = await leggi(page, { b64: b64(f) });
    check(`PDF di sola immagine si legge: ${f}`, !r.codice && r.origine === "pdf-foto" && r.letto.importo === 18.9 && /netflix/i.test(r.testo), r.codice ? r.codice + " " + r.dettaglio : [r.origine, r.testo]);
  }
  const tante = await leggi(page, { b64: await pdfPagine(browser, 5) });
  check("PDF di 5 pagine: si leggono solo le prime 3", !tante.codice && /numero 3 /.test(tante.testo) && !/numero 4 /.test(tante.testo), tante.codice || tante.testo);

  // PDF misti: ogni pagina si decide da sé (scansione da leggere come foto, testo da prendere com'è), nell'ordine delle pagine
  const scansione = `<img style="display:block;width:750px" src="data:image/jpeg;base64,${b64("it-netflix__pulita.jpg")}">`;
  const condizioni = `<p style="padding:40px">Condizioni generali di contratto.<br>La disdetta va comunicata per iscritto entro la scadenza.<br>Spese di sollecito: CHF 5.00</p>`;
  for (const [nome, pagine, ordine] of [
    ["scansione, poi condizioni in testo", [scansione, condizioni], /netflix[\s\S]*Condizioni generali/i],
    ["condizioni in testo, poi scansione", [condizioni, scansione], /Condizioni generali[\s\S]*netflix/i],
    ["scansione con un piccolo timbro di testo, poi condizioni", [scansione + `<p style="margin:8px">Scansionato con CamScanner</p>`, condizioni], /netflix[\s\S]*Condizioni generali/i],
  ]) {
    const r = await leggi(page, { b64: await pdfMisto(browser, pagine) });
    check(`PDF misto (${nome}): letta anche la scansione, pagine in ordine`, !r.codice && r.origine === "pdf-foto" && r.letto.importo === 18.9 && ordine.test(r.testo) && /Spese di sollecito: CHF 5\.00/.test(r.testo), r.codice ? r.codice + " " + r.dettaglio : [r.origine, r.testo]);
  }
  const bianca = await leggi(page, { b64: await pdfMisto(browser, [condizioni, ""]) });
  check("PDF di testo con una pagina bianca in coda: resta pdf-testo", !bianca.codice && bianca.origine === "pdf-testo" && /Condizioni generali/.test(bianca.testo), bianca.codice || [bianca.origine, bianca.testo]);
  const fermato = await leggi(page, { b64: await pdfMisto(browser, [condizioni, scansione, scansione]), annulla: 250 });
  check("PDF misto annullato: annullato e in fretta", fermato.codice === "annullato" && fermato.ms < 1750, [fermato.codice || fermato.origine, fermato.ms]);

  // ---- errori
  const errore = async (nome, o, codice) => { const r = await leggi(page, o); eq(nome, r.codice || r.testo, codice); return r; };
  await errore("file vuoto -> formato", { b64: "" }, "formato");
  await errore("testo rinominato in foto -> formato", { b64: Buffer.from("Netflix CHF 18.90\n".repeat(20)).toString("base64") }, "formato");
  await errore("JPEG rotto -> formato", { b64: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 3, 4, 5]).toString("base64") }, "formato");
  await errore("PDF rotto -> formato", { b64: Buffer.from("%PDF-1.4\nniente di buono").toString("base64") }, "formato");
  await errore("PDF con password -> protetto", { b64: pdfProtetto() }, "protetto");
  await errore("25 MB -> troppo-grande", { crea: `() => new Blob([new Uint8Array(25 * 1024 * 1024)])` }, "troppo-grande");
  await errore("foto bianca -> illeggibile", { crea: `() => { const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const x = c.getContext("2d"); x.fillStyle = "#ddd"; x.fillRect(0, 0, 900, 1200); return new Promise((ok) => c.toBlob(ok, "image/jpeg")); }` }, "illeggibile");
  await errore("segnale già annullato -> annullato", { b64: b64("it-netflix__pulita.jpg"), annulla: 0 }, "annullato");
  for (const [nome, ms] of [["subito", 30], ["mentre legge", 500]]) {
    const r = await errore(`annullato ${nome} -> annullato`, { b64: b64("fr-dazn__poca-luce.jpg"), annulla: ms }, "annullato");
    check(`annullato ${nome}: risponde in fretta`, r.ms < ms + 1500, r.ms);
  }
  // annullare in qualsiasi momento (anche mentre il lavoro sta partendo) non lascia errori nella pagina
  for (let ms = 40; ms <= 400; ms += 40) await leggi(page, { b64: b64("it-netflix__pulita.jpg"), annulla: ms });
  await page.waitForTimeout(500);
  eq("annullamenti a raffica: nessun errore di pagina", errori, []);
  const dopo = await leggi(page, { b64: b64("it-netflix__pulita.jpg") });
  check("dopo Annulla si legge di nuovo", !dopo.codice && dopo.letto.importo === 18.9, dopo.codice || dopo.testo);
  const due = await page.evaluate(async (d) => {
    const blob = () => new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))]);
    const r = await Promise.all([Lettore.leggi(blob()), Lettore.leggi(blob())]);
    return r.map((x) => /18[.,]90/.test(x.testo));
  }, b64("it-netflix__pulita.jpg"));
  eq("due letture insieme: finiscono entrambe", due, [true, true]);

  // ---- foto enormi e strisce
  const enorme = await leggi(page, { crea: ingrandita("it-netflix__pulita.jpg", 6000, 8000) });
  check("foto da 48 MP: ridotta e letta", !enorme.codice && enorme.letto.importo === 18.9, enorme.codice || enorme.testo);
  console.log(`      48 MP in ${enorme.ms} ms`);
  const striscia = await leggi(page, { crea: ingrandita("it-netflix__pulita.jpg", 6000, 1600) });
  check("foto panoramica: non blocca", striscia.ms < 30000, striscia);

  // uno scontrino lungo con le colonne allineate non va scambiato per una foto di traverso
  const colonne = await leggi(page, { crea: `() => { const c = document.createElement("canvas"); c.width = 700; c.height = 2000; const x = c.getContext("2d");
    x.fillStyle = "#f4f1e8"; x.fillRect(0, 0, 700, 2000); x.fillStyle = "#222"; x.font = "26px monospace";
    const righe = ["SUPERSTORE", ...Array.from({ length: 38 }, (_, i) => "Articolo numero " + String(i + 1).padStart(2, " ") + "   CHF " + String(i + 1).padStart(2, " ") + ".20"), "TOTALE                 CHF 779.60"];
    righe.forEach((t, i) => x.fillText(t, 30, 50 + i * 46)); return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8)); }` });
  check("scontrino a colonne: letto dritto e in fretta", !colonne.codice && colonne.letto.importo === 779.6 && colonne.ms < 15000, colonne.codice || [colonne.letto.importo, colonne.ms, colonne.testo.slice(0, 120)]);

  // ---- anche dal sito (https:// e localhost si comportano allo stesso modo)
  const { srv, url } = await serve();
  const web = await apri(url);
  await web.addScriptTag({ url: url + "ocr/lettore.js" });
  const wf = await leggi(web, { b64: b64("it-netflix__pulita.jpg") }), wp = await leggi(web, { b64: b64("testo.pdf") });
  check("dal sito: legge una foto e un PDF", !wf.codice && wf.letto.importo === 18.9 && !wp.codice && wp.origine === "pdf-testo", [wf.codice, wp.codice, wf.dettaglio, wp.dettaglio]);
  srv.close();

  // ---- motore non scaricabile
  const senza = await apri("file://" + ROOT + "/index.html");
  const copia = fs.mkdtempSync(path.join(require("os").tmpdir(), "lettore-"));
  fs.copyFileSync(path.join(ROOT, "ocr", "lettore.js"), path.join(copia, "lettore.js"));
  await senza.addScriptTag({ url: "file://" + copia + "/lettore.js" });
  for (const [nome, f] of [["foto", "it-netflix__pulita.jpg"], ["PDF", "testo.pdf"]]) { const r = await leggi(senza, { b64: b64(f) }); eq(`motore mancante (${nome}) -> non-scaricato`, r.codice, "non-scaricato"); }
  fs.rmSync(copia, { recursive: true, force: true });

  eq("nessuna richiesta di rete", rete.filter((u) => !delBrowser(u)), []);
  eq("nessun errore di pagina", errori, []);
  await browser.close(); proxy.close();
  summary("lettore");
})().catch((e) => { console.error(e); process.exit(1); });
