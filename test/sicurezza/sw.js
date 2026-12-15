// Service worker: cosa mette in cache, avvelenamento, versioni vecchie, altre app dello stesso origin.
const { check, info, teorico, serve, main, ROOT } = require("./lib");
const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  let mutate = null;
  const srv = await serve({ handler: (req, res, u) => {
    if (u.pathname === "/boom") { res.writeHead(500, { "content-type": "text/html" }); res.end("<h1>500</h1>"); return true; }
    if (u.pathname === "/redir") { res.writeHead(302, { location: "/index.html" }); res.end(); return true; }
    if (u.pathname === "/index.html" && mutate) { res.writeHead(200, { "content-type": "text/html" }); res.end(mutate); return true; }
    return false;
  } });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: "it-CH", serviceWorkers: "allow" });
  const page = await ctx.newPage();
  // cache "estranee" e vecchie create PRIMA che il service worker venga installato (pagina senza script dell'app)
  await page.goto(srv.url + "icons/icon-192.png");
  await page.evaluate(async () => { await (await caches.open("other-app-v1")).put("/x", new Response("x")); await (await caches.open("quote-v1")).put("/old", new Response("vecchio")); });
  await page.goto(srv.url + "index.html"); await page.waitForTimeout(1200);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  const keys = await page.evaluate(() => caches.keys());
  const ver = (fs.readFileSync(ROOT + "/sw.js", "utf8").match(/VERSION = "([^"]+)"/) || [])[1];
  check("SW: le cache di altre app dello stesso origin non vengono cancellate (fix W11)", keys.includes("other-app-v1"), JSON.stringify(keys));
  check("SW: le cache 'quote-*' vecchie vengono cancellate all'aggiornamento", !keys.includes("quote-v1") && keys.includes(ver), JSON.stringify(keys));
  const list = async () => page.evaluate(async (v) => (await (await caches.open(v)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search), ver);
  const fetchAll = (paths) => page.evaluate(async (ps) => Promise.all(ps.map((p) => fetch(p).then((r) => r.status).catch(() => "err"))), paths);
  const st = await fetchAll(["/index.html?utm=evil", "/index.html?x=" + "A".repeat(500), "/nonexistent.js", "/boom", "/redir", "/manifest.webmanifest", "/agenti/LEGGIMI.md"]);
  await page.waitForTimeout(400);
  const c = await list();
  check("SW: URL con parametri (?utm=..) non finiscono in cache", !c.some((p) => p.includes("?")), c.join(" "));
  check("SW: risposte 404/500 non finiscono in cache (fix W12)", !c.some((p) => /nonexistent|boom/.test(p)), c.join(" "));
  info("SW: elementi in cache dopo l'uso", c.join("  "));
  info("SW: qualunque altro file dello stesso sito (es. /agenti/LEGGIMI.md) richiesto dalla pagina viene messo in cache", c.includes("/agenti/LEGGIMI.md") ? "si', ma l'app non lo richiede mai" : "no");
  // POST e cross-origin non toccati
  const post = await page.evaluate(() => fetch("/index.html", { method: "POST" }).then((r) => r.status).catch(() => "err"));
  info("SW: richieste non-GET passano senza cache", String(post));
  // offline: l'app parte dalla copia salvata
  await ctx.setOffline(true);
  const off = await ctx.newPage(); await off.goto(srv.url + "index.html?q=1").catch(() => {}); await off.waitForTimeout(500);
  const title = await off.title().catch(() => "");
  check("SW: offline l'app si apre dalla copia in cache (anche con ?query)", /Remabo/.test(title), title);
  const miss = await off.evaluate(() => fetch("/nonexistent.js").then((r) => r.status).catch(() => "rete")).catch(() => "err");
  check("SW: offline una risorsa mancante da' errore di rete (non HTML dell'app)", miss === "rete", String(miss));
  await off.close(); await ctx.setOffline(false);
  // avvelenamento: se l'origine serve un index.html manomesso UNA volta, il SW lo ricorda
  mutate = "<!doctype html><title>POISONED</title><h1>fake</h1>";
  await page.evaluate(() => fetch("/index.html").then((r) => r.text()));
  await page.waitForTimeout(300);
  mutate = null; await ctx.setOffline(true);
  const o2 = await ctx.newPage(); await o2.goto(srv.url + "index.html").catch(() => {}); await o2.waitForTimeout(400);
  const t2 = await o2.title().catch(() => "");
  info("SW avvelenamento", /POISONED/.test(t2) ? "network-first: se per UNA richiesta l'origine (o chi sta in mezzo) serve un index.html diverso con risposta 200, quel file resta in cache e viene riproposto offline finche' non si torna online. Richiede il controllo dell'origine/del canale HTTPS: non sfruttabile da un sito terzo" : "non riproposto");
  await o2.close(); await ctx.setOffline(false);
  // scope: il SW non puo' controllare altre cartelle dello stesso host (GitHub Pages: /altro-progetto/)
  const scope = await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.scope));
  check("SW: scope limitato alla cartella dell'app (non l'intero dominio)", scope === srv.url, scope);
  const swSrc = fs.readFileSync(ROOT + "/sw.js", "utf8");
  check("SW: solo richieste GET dello stesso origin gestite; video escluso", /method !== "GET"/.test(swSrc) && /origin !== location\.origin/.test(swSrc) && /mp4/.test(swSrc));
  // localStorage condiviso per origine
  info("Stesso origin = stessa localStorage", "su GitHub Pages l'origin e' https://<utente>.github.io: ogni altra pagina o repo pubblicata dallo stesso account legge/scrive qa.data.v1 e qa.pin.v1 (nessun path-isolation). Vedi rapporto");
  await browser.close(); srv.close();
  const { } = {};
})().catch((e) => { console.log("FAIL  (errore del test) -> " + (e.stack || e)); });
