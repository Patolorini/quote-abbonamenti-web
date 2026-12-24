// La schermata di prova (prova/schermata.js) dentro l'APK "Remabo prova" (android/prova-lettore), costruita com'è nell'APK e aperta da file:// in un telefono piccolo.
// Uso: NODE_PATH=$(npm root -g) node test/ocr/02-prova.js      (SCATTI=/cartella per salvare le immagini)
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const { check, eq, summary } = require("../funzionali/lib.js");

const ROOT = path.resolve(__dirname, "../.."), FOTO = path.join(__dirname, "foto"), SCATTI = process.env.SCATTI;

(async () => {
  const www = fs.mkdtempSync(path.join(os.tmpdir(), "prova-"));
  execFileSync("node", [path.join(ROOT, "android/prova-lettore/pagina.js"), www]);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: "it-CH", viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true });
  // un finto ponte Android, come nell'APK: il conteggio si salva lì; l'app (index.html) non lo deve usare
  await ctx.addInitScript(() => {
    const chiamate = [];
    window.__chiamate = chiamate;
    window.Android = {
      loadData: () => localStorage.getItem("__ponte"),
      saveData: (t) => localStorage.setItem("__ponte", t),
      setBars: () => {},
      authenticate: () => chiamate.push("authenticate"),
      requestNotifications: () => chiamate.push("requestNotifications"),
      scheduleAll: () => chiamate.push("scheduleAll"),
    };
  });
  const page = await ctx.newPage();
  const errori = [], rete = [];
  page.on("pageerror", (e) => errori.push(e.message));
  page.on("request", (r) => { if (/^(https?|wss?):/.test(r.url())) rete.push(r.url()); });
  await page.goto("file://" + www + "/index.html");
  const scatto = async (n) => { if (SCATTI) await page.screenshot({ path: path.join(SCATTI, n + ".png"), fullPage: false }); };
  const conto = () => page.locator("#conto").innerText();
  const quanti = () => page.locator("#quanti").innerText();
  const scegli = async (file) => {
    const [sel] = await Promise.all([page.waitForEvent("filechooser"), page.click("#scegli")]);
    await sel.setFiles(typeof file === "string" ? path.join(FOTO, file) : file);
  };
  const finito = () => page.waitForSelector("#attesa", { state: "hidden", timeout: 90000 });
  const visibile = () => page.locator("#prova main").innerText();

  eq("all'apertura: conteggio vuoto", await conto(), "Importo giusto 0 su 0 · tempo tipico –");
  check("dell'app non si vede niente", await page.evaluate(() => getComputedStyle(document.body).display === "none"));
  eq("nell'APK non c'è il collegamento al sito", await page.locator("#torna").count(), 0);
  eq("il selettore offre foto e PDF", await page.locator("#file").getAttribute("accept"), "image/*,application/pdf,.pdf");
  await scatto("1-inizio");

  // una foto letta bene: tempo, dati trovati, domanda
  await scegli("it-netflix__pulita.jpg");
  await page.waitForSelector("#attesa", { state: "visible" });
  await scatto("2-sto-leggendo");
  await finito();
  let t = await visibile();
  check("risultato: tempo, nome, importo, periodo, giorno", /Letto in \d+,\d secondi/.test(t) && /Nome\s+Netflix/.test(t) && /Importo\s+CHF 18\.90/.test(t) && /Periodo\s+Ogni mese/.test(t) && /Giorno\s+Il 5/.test(t) && /Non manca niente/.test(t), t);
  check("foto: avviso di controllare l'importo", /Letto da una foto: controlla l'importo\./.test(t), t);
  await scatto("3-trovato");
  check("la domanda si vede senza scorrere", await page.getByRole("button", { name: "Sì", exact: true }).evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight && b.getBoundingClientRect().top >= 0));
  await page.click("#vedi");
  check("testo letto visibile a richiesta", /Ricevuta di pagamento/.test(await page.locator("#letto").innerText()));
  check("conta subito: finché non si risponde vale non giusto", /^Importo giusto 0 su 1 /.test(await conto()) && /Se non rispondi conta come non giusto/.test(await visibile()), await conto());
  await page.getByRole("button", { name: "Sì", exact: true }).click();
  check("conteggio dopo un Sì", /^Importo giusto 1 su 1 · tempo tipico \d+,\d s$/.test(await conto()), await conto());
  eq("dopo la risposta la domanda non si ripete", await page.getByRole("button", { name: "Sì", exact: true }).count(), 0);

  // foto senza niente di leggibile
  const bianca = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 600; c.height = 800; const x = c.getContext("2d"); x.fillStyle = "#ccc"; x.fillRect(0, 0, 600, 800); return c.toDataURL("image/jpeg").split(",")[1]; });
  await scegli({ name: "bianca.jpg", mimeType: "image/jpeg", buffer: Buffer.from(bianca, "base64") });
  await finito();
  t = await visibile();
  check("foto illeggibile: avviso di rifarla", /Foto non leggibile: rifalla, più dritta, con più luce e da vicino\./.test(t) && /codice: illeggibile/.test(t), t);
  await scatto("4-illeggibile");
  check("file non letto: conta nel totale, a parte", /^Importo giusto 1 su 2 /.test(await conto()) && (await quanti()) === "File letti: 1 · non letti: 1" && /Conta tra i file non letti/.test(t), [await conto(), await quanti()]);
  eq("file non letto: nessuna domanda", await page.getByRole("button", { name: "Sì", exact: true }).count(), 0);

  // testo letto ma né nome né importo
  const solo = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 900; c.height = 600; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 900, 600); x.fillStyle = "#111"; x.font = "40px sans-serif"; x.fillText("grazie per essere venuti a trovarci", 60, 200); x.fillText("arrivederci alla prossima volta", 60, 300); return c.toDataURL("image/png").split(",")[1]; });
  await scegli({ name: "saluti.png", mimeType: "image/png", buffer: Buffer.from(solo, "base64") });
  await finito();
  t = await visibile();
  check("né nome né importo: avviso e cosa manca", /Foto non leggibile: rifalla/.test(t) && /Manca: nome, importo, periodo, giorno\./.test(t) && /L'importo non c'è/.test(t) && /conta come non giusta/.test(t), t);
  await scatto("5-manca-tutto");
  check("senza importo: conta come non giusta, non si può saltare", /^Importo giusto 1 su 3 /.test(await conto()) && (await page.getByRole("button", { name: /Non contare|^Sì$/ }).count()) === 0, await conto());

  // PDF con testo, risposta No
  await scegli("testo.pdf");
  await finito();
  t = await visibile();
  check("PDF con testo: niente avviso sulle foto", /Importo\s+CHF 18\.90/.test(t) && !/Letto da una foto/.test(t), t);
  await page.getByRole("button", { name: "No", exact: true }).click();
  check("conteggio: 1 su 4", /^Importo giusto 1 su 4 /.test(await conto()), await conto());

  // file che non si apre
  await scegli({ name: "finto.pdf", mimeType: "application/pdf", buffer: Buffer.from("ciao") });
  await finito();
  t = await visibile();
  check("file finto: messaggio chiaro con i dettagli", /non è una foto né un PDF/.test(t) && /codice: formato/.test(t) && /SIMD: sì/.test(t), t);
  check("file rifiutato: tra i non letti", /^Importo giusto 1 su 5 /.test(await conto()) && (await quanti()) === "File letti: 3 · non letti: 2", [await conto(), await quanti()]);

  // Annulla (e Indietro di Android)
  await scegli("fr-ga__poco-storta__r180.jpg");
  await page.click("#annulla");
  await finito();
  check("Annulla: lettura annullata", /Lettura annullata\./.test(await visibile()));
  await scegli("fr-ga__poco-storta__r180.jpg");
  await page.waitForSelector("#attesa", { state: "visible" });
  eq("Indietro mentre legge annulla", await page.evaluate(() => window.onBack()), true);
  await finito();
  eq("Indietro senza lettura lascia uscire", await page.evaluate(() => window.onBack()), false);
  check("annullate: a parte, fuori dal totale", /^Importo giusto 1 su 5 /.test(await conto()) && (await quanti()) === "File letti: 3 · non letti: 2 · annullati (non contati): 2", [await conto(), await quanti()]);

  // il conteggio resta alla riapertura; una lettura interrotta a metà si segnala
  await scegli("fr-ga__poco-storta__r180.jpg");
  await page.waitForFunction(() => /"inCorso"/.test(localStorage.getItem("__ponte")));
  await page.reload();
  check("riapertura: il conteggio resta e la lettura interrotta è tra i non letti", /^Importo giusto 1 su 6 /.test(await conto()) && /non letti: 3/.test(await quanti()), [await conto(), await quanti()]);
  check("riapertura dopo un'interruzione: lo dice", /si è interrotta a metà/.test(await page.locator("#interrotta").innerText()));
  await scatto("6-interrotta");

  // tutti i bersagli grandi
  const piccoli = await page.evaluate(() => [...document.getElementById("prova").shadowRoot.querySelectorAll("button")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent));
  eq("pulsanti alti almeno 44 px", piccoli, []);
  check("niente scorrimento di lato", await page.evaluate(() => { const o = document.getElementById("prova"); return o.scrollWidth <= o.clientWidth; }));

  await page.click("#azzera");
  check("Azzera chiede un secondo tocco", /1 su 6/.test(await conto()) && /di nuovo/.test(await page.locator("#azzera").innerText()));
  await page.click("#azzera");
  eq("azzerato", await conto(), "Importo giusto 0 su 0 · tempo tipico –");

  eq("l'app non tocca il ponte Android (niente blocco, notifiche, promemoria)", await page.evaluate(() => window.__chiamate), []);
  eq("nessuna richiesta di rete", rete, []);
  eq("nessun errore di pagina", errori, []);
  await browser.close();
  fs.rmSync(www, { recursive: true, force: true });
  summary("schermata di prova");
})().catch((e) => { console.error(e); process.exit(1); });
