// Registra il video "Come funziona" (tutorial.mp4): l'app vera dentro l'iPhone di video/studio.html.
// Uso:  NODE_PATH=$(npm root -g) node video/registra.js [file-uscita.mp4]
// Serve: node con playwright (chromium) e ffmpeg. Data fissata al 19 novembre 2026 per avere sempre le stesse schermate.
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "tutorial.mp4"));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const u = decodeURIComponent(req.url.split("?")[0]); const f = path.join(ROOT, u === "/" ? "index.html" : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("nf"); return; }
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res({ srv, url: `http://localhost:${srv.address().port}/` }));
  });
}

(async () => {
  const { srv, url } = await serve();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "remabo-video-"));
  // lingua italiana anche per il browser: senza, i campi data si vedono all'americana (mese/giorno/anno)
  const browser = await chromium.launch({ args: ["--lang=it-CH"], env: { ...process.env, LANG: "it_CH.UTF-8", LANGUAGE: "it" } });
  const ctx = await browser.newContext({
    viewport: { width: 720, height: 1280 }, recordVideo: { dir: tmp, size: { width: 720, height: 1280 } },
    timezoneId: "Europe/Zurich", locale: "it-CH", colorScheme: "light", serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const errori = []; page.on("pageerror", (e) => errori.push(e.message));
  const tPage = Date.now();
  await page.clock.install({ time: new Date("2026-11-19T10:00:00") });
  // L'app parte già "usata": nessuna schermata di blocco né tutorial.
  await page.addInitScript(() => {
    // come su un telefono vero: lo sblocco con l'impronta è disponibile
    if (window.PublicKeyCredential) PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(true);
    if (!sessionStorage.getItem("__seeded")) {
      localStorage.setItem("qa.data.v1", JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: null, pinHash: "", pinSalt: "", webauthnId: "" } }));
      sessionStorage.setItem("__seeded", "1");
    }
  });
  await page.goto(url + "video/studio.html");
  const app = page.frameLocator("#app");
  const fr = await (await page.waitForSelector("#app")).contentFrame();
  await fr.waitForSelector("#tabbar button");
  await fr.addStyleTag({ content: ".top, .tut .tbar { padding-top: 56px !important } .sheet .bar2 { padding-top: 54px !important } .tabbar { padding: 6px 16px 20px !important }" }); // spazio per Dynamic Island e angoli arrotondati
  await sleep(600);

  // Dati di partenza: Netflix e iCloud divisi con Giulia e Luca; Luca non ha ancora pagato iCloud.
  await fr.evaluate(() => {
    window.openUrl = (u) => { window.__ultimoLink = u; }; // niente WhatsApp vero durante la registrazione
    const start = startFields(new Date(2026, 10, 1));
    const mk = (id, name, cat, total, members, extra) => ({ id, name, cat, total, cycle: 1, renewal: 1, split: "rate", members: members.map(([nm, sh]) => ({ name: nm, share: sh })), history: [], ...start, billingDay: 5, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null, ...extra });
    S.subs = [mk("v-netflix", "Netflix", "video", 18, [["Giulia", 6], ["Luca", 6]], { billingDay: 5 }), mk("v-icloud", "iCloud+ 2 TB", "cloud", 9, [["Giulia", 3], ["Luca", 3]], { billingDay: 12 })];
    S.reminders = [{ id: "v-r1", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 10, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 10, 1, 12).toISOString(), label: "", all: true, subs: [], on: true }];
    S.payments = {}; settledSnap.key = "";
    const [nf, ic] = S.subs;
    setPaid(2026, 10, nf, "giulia", 6, true); setPaid(2026, 10, ic, "giulia", 3, true); setPaid(2026, 10, nf, "luca", 6, true);
    save(); tab = "mese"; render();
  });
  const logo = await fr.evaluate(() => appIcon());

  // ---- strumenti di regia ----
  let tScene0 = 0; const scene = [];
  const scena = (nome) => scene.push([nome, (Date.now() - tScene0) / 1000]);
  // ogni didascalia resta intera sullo schermo almeno max(3.5, lettere/20) secondi: prima di cambiarla o di coprirla si aspetta
  let didascalia = null;
  const leggibile = async () => {
    if (!didascalia) return;
    const { titolo, da, minimo } = didascalia; didascalia = null;
    await sleep(Math.max(0, da + minimo * 1000 - Date.now()));
    console.log(`  didascalia "${titolo}": ${((Date.now() - da) / 1000).toFixed(1)} s (minimo ${minimo.toFixed(1)})`);
  };
  const say = async (label, title, sub) => {
    await leggibile();
    await page.evaluate(([a, b, c]) => setStep(a, b, c), [label, title, sub]);
    didascalia = { titolo: title, da: Date.now() + 500, minimo: Math.max(3.5, (title.length + sub.length) / 20) }; // +0,5 s: la dissolvenza
  };
  const card = async (html) => { await leggibile(); await page.evaluate((h) => showCard(h), html); };
  const hideCard = () => page.evaluate(() => hideCard());
  const reveal = async (loc) => {
    const b = await loc.boundingBox();
    if (b && b.y > 420 && b.y + b.height < 1130) return; // gia' ben visibile dentro lo schermo del telefono
    await loc.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" })); await sleep(800);
  };
  const center = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  async function tap(loc) {
    await reveal(loc);
    const [x, y] = await center(loc);
    await page.evaluate(([a, b]) => fingerTo(a, b), [x, y]); await sleep(650);
    await page.evaluate(() => fingerDown()); await sleep(150);
    await loc.click(); await page.evaluate(() => fingerUp()); await sleep(250);
  }
  async function write(loc, text) { await tap(loc); await loc.pressSequentially(text, { delay: 55 }); await sleep(200); }
  async function ring(loc, bordo) { await reveal(loc); const b = await loc.boundingBox(); await page.evaluate(([x, y, w, h, p]) => ringOn(x, y, w, h, p), [b.x, b.y, b.width, b.height, bordo]); }
  const unring = () => page.evaluate(() => ringOff());
  const tabBtn = (name) => app.locator(`#tabbar button:has-text("${name}")`);

  // ====================== SCENE ======================
  await card(`<div class="logo">${logo}</div><h2>Remabo</h2><p>Gli abbonamenti che dividi<br>con gli amici,<br>sempre sotto controllo.</p>`);
  await sleep(300);
  tScene0 = Date.now(); scena("Titolo");
  await sleep(3000);

  // 1. Il problema
  scena("Il problema");
  await card(`<div class="lead l1">Il problema</div><div class="big l1">Paghi tu Spotify, Netflix, iCloud…</div><div class="big l2">Gli amici ti devono<br>la loro parte.</div><div class="big l3">Ma chi ha già pagato?<br>E quanto manca?</div><div class="big l4" style="color:#F6C343">Remabo tiene il conto<br>al posto tuo.</div>`);
  await sleep(7500);

  // 2. Il mese
  scena("Questo mese");
  await say("Questo mese", "Il mese in un colpo d'occhio", "In alto: quanto devi incassare, quanto è arrivato e quanto manca.");
  await hideCard(); await sleep(1000);
  await ring(app.locator("#view .group.summary")); await sleep(3200); await unring();
  await say("Questo mese", "Chi ti deve dei soldi", "Sotto, ogni amico con i suoi abbonamenti. In rosso, i ritardi.");
  await sleep(500);
  await ring(app.locator("#view .group").nth(1)); await sleep(3000); await unring();

  // 3. Aggiungere un abbonamento, dal catalogo
  scena("Aggiungere dal catalogo");
  await say("Aggiungere", "Aggiungi un abbonamento", "Tocca il +. Il modo più veloce è «Scegli dal catalogo».");
  await tap(tabBtn("Abbonamenti"));
  await tap(app.locator('button[aria-label="Nuovo abbonamento"]'));
  await ring(app.locator("#rapidoCat")); await sleep(1500); await unring();
  await tap(app.locator("#rapidoCat"));
  await say("Catalogo", "Cerca il servizio e toccalo", "Nome, tipo e ogni quanto si paga si compilano da soli.");
  await sleep(900);
  await write(app.locator("#catCerca"), "spot"); await sleep(1200);
  await tap(app.locator('#catElenco button.voce:has-text("Spotify")'));
  await say("Catalogo", "Il prezzo lo scrivi tu", "Il catalogo non ha prezzi: metti quello che paghi.");
  await sleep(800);
  await write(app.locator('input[aria-label="Costo"]'), "22.95"); await sleep(700);
  await say("Aggiungere", "Scegli con chi lo dividi", "Aggiungi le persone, basta il nome. Poi un tocco divide il costo in parti uguali.");
  await tap(app.getByText("+ Aggiungi persona"));
  await write(app.locator('input[placeholder="Nome"]').first(), "Giulia");
  await tap(app.getByText("+ Aggiungi persona"));
  await write(app.locator('input[placeholder="Nome"]').nth(1), "Marco");
  await tap(app.getByText("Dividi in parti uguali (te incluso)"));
  await say("Aggiungere", "La divisione è automatica", "22.95 diviso 3 fa 7.65 a testa, anche per te.");
  await ring(app.getByText(/La tua quota/)); await sleep(2000); await unring();
  await tap(app.locator("#shSave")); await sleep(900);

  // 4. Aggiungere da una ricevuta (testo inventato)
  scena("Incolla una ricevuta");
  await say("Ricevuta", "Oppure incolla una ricevuta", "Hai l'email o l'SMS dell'abbonamento? Copia il testo e incollalo qui.");
  await tap(app.locator('button[aria-label="Nuovo abbonamento"]'));
  await tap(app.locator("#rapidoIncolla")); await sleep(500);
  await tap(app.locator("#incollaTesto"));
  await app.locator("#incollaTesto").fill("Da: Disney+\nGrazie, il tuo abbonamento è attivo.\nTotale: CHF 12.90 al mese\nProssimo addebito: 3 dicembre 2026"); // incollato tutto insieme
  await sleep(2000);
  await tap(app.locator("#incollaLeggi"));
  const letto = await app.locator("#incollaEsito .esito").innerText();
  if (!/Disney\+ · CHF 12\.90 · al mese · addebito il 3$/.test(letto)) throw new Error("ricevuta letta in modo inatteso: " + letto);
  await say("Ricevuta", "Controlla cosa ha trovato", "Nome, prezzo e giorno di addebito. Il testo resta sul tuo telefono.");
  await ring(app.locator("#incollaEsito .group"), 1); await sleep(3800); await unring(); // bordo stretto: non copre i pulsanti sotto
  await tap(app.locator("#incollaUsa"));
  await say("Ricevuta", "Poi tocchi tu «Salva»", "Il modulo è già compilato: controllalo. L'app non salva mai da sola.");
  await sleep(600);
  await ring(app.locator("#shBody .group").first()); await sleep(2400); await unring();
  await ring(app.locator("#shSave")); await sleep(1100); await unring();
  await tap(app.locator("#shSave")); await sleep(1000);

  // 5. Segnare i pagamenti
  scena("Pagamenti");
  await say("Pagamenti", "Quando ti pagano, un tocco", "Tocca il cerchio accanto al nome: il totale da incassare si aggiorna.");
  await tap(tabBtn("Questo mese"));
  await ring(app.locator("#view .group.summary")); await sleep(2000); await unring();
  await tap(app.locator('button.ck[aria-label^="Giulia: Spotify"]')); await sleep(500);
  await ring(app.locator("#view .group.summary")); await sleep(1500); await unring();

  // 6. Chiedere i soldi
  scena("Chiedere i soldi");
  await say("Chiedere i soldi", "Scrivere agli amici è facile", "Per chi non ha pagato: messaggio già pronto per WhatsApp o SMS.");
  await sleep(500);
  await ring(app.locator("#view .acts").first()); await sleep(3200); await unring();
  await say("Chiedere i soldi", "Dove vuoi ricevere i soldi?", "Scrivilo una volta nelle Impostazioni: numero, IBAN o link. Finisce in ogni messaggio.");
  await tap(tabBtn("Impostazioni"));
  await write(app.locator("#set-twint"), "079 123 45 67"); await sleep(1300);
  await tap(tabBtn("Questo mese"));
  await tap(app.locator('button[aria-label="WhatsApp a Luca"]')); await sleep(300);
  const msg = await fr.evaluate(() => decodeURIComponent((window.__ultimoLink || "").split("text=")[1] || ""));
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  await page.evaluate(() => fingerHide());
  await card(`<div class="lead">Messaggio per Luca</div><div class="bubble">${esc(msg)}</div>`);
  await sleep(4700); await hideCard(); await sleep(500);

  // 7. Promemoria
  scena("Promemoria");
  await say("Promemoria", "Non devi ricordarti niente", "Scegli un giorno del mese: Remabo ti avvisa quando c'è da incassare.");
  await tap(tabBtn("Promemoria")); await sleep(3500);

  // 8. Dati e stile
  scena("Solo tuo");
  await say("Solo tuo", "I tuoi dati restano con te", "Nessun account, nessun server. Blocco con volto, impronta o codice.");
  await tap(tabBtn("Impostazioni"));
  await reveal(app.getByText("Accesso", { exact: true }).first()); await sleep(3000);
  scena("Il tuo stile");
  await say("Il tuo stile", "E scegli il tuo stile", "Temi colorati e animati, chiari o scuri.");
  await reveal(app.getByText("Tema", { exact: true }).first()); await sleep(500);
  await tap(app.locator("button:has-text('Sakura')").first()); await sleep(2500);
  await page.evaluate(() => fingerHide());

  // 9. Chiusura
  scena("Chiusura");
  await card(`<div class="logo">${logo}</div><h2>Tutto qui.</h2><p>Rivedi questo video quando vuoi<br>in Impostazioni › Aiuto.</p>`);
  await sleep(3700);
  const tEnd = Date.now();

  if (errori.length) throw new Error("errori nell'app durante la registrazione: " + errori.join(" | "));
  await ctx.close();
  const webm = fs.readdirSync(tmp).filter((f) => f.endsWith(".webm")).map((f) => path.join(tmp, f))[0];
  const ss = ((tScene0 - tPage) / 1000).toFixed(2), dur = ((tEnd - tScene0) / 1000).toFixed(2);
  console.log("durata video (s):", dur);
  for (const [nome, t] of scene) console.log(`  ${t.toFixed(1).padStart(6)} s  ${nome}`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", ss, "-i", webm, "-t", dur, "-vf", "fps=30,scale=720:1280:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", process.env.CRF || "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", OUT], { stdio: "inherit" });
  console.log("scritto", OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + " KB");
  fs.rmSync(tmp, { recursive: true, force: true });
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
