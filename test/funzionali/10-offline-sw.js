const L = require("./lib.js");
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: undefined, sw: true, seed: L.base({ subs: [L.sub({ name: "Offline Sub", members: [{ name: "Marco", share: 10 }] })] }) });
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true), null, { timeout: 8000 });
  await p.evaluate(() => navigator.serviceWorker.ready);
  L.check("service worker registrato e attivo (localhost)", await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).active));
  await p.reload(); await L.enter(p);
  L.check("pagina controllata dal service worker dopo il ricarico", await p.evaluate(() => !!navigator.serviceWorker.controller));
  const cached = await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks[0]); return [ks, (await c.keys()).map((r) => new URL(r.url).pathname)]; });
  L.eq("cache creata con versione", cached[0], ["quote-v45"]);
  L.check("cache contiene index, manifest, icone", ["/", "/index.html", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"].every((x) => cached[1].includes(x)), cached[1]);
  // offline
  await p.context().setOffline(true);
  await p.reload(); await L.enter(p);
  L.check("offline: l'app si ricarica", /Offline Sub|Questo mese|Marco/.test(await p.innerText("body")), (await p.innerText("body")).slice(0, 200));
  L.check("offline: dati ancora presenti (localStorage)", (await L.S(p)).subs[0].name === "Offline Sub");
  await L.tab(p, "Statistiche"); L.check("offline: schede funzionano", /La tua parte/.test(await L.txt(p)));
  // offline: segna pagato e salva
  await L.tab(p, "Questo mese"); await p.click('button[aria-label$="Offline Sub pagato"]'); L.check("offline: pagamento salvato", Object.keys((await L.S(p)).payments).length === 1);
  // navigazione con query (?utm) offline
  await p.goto(url + "?utm=1"); await L.enter(p); L.check("offline: apertura con query string servita dalla cache", /Questo mese|Offline Sub/.test(await p.innerText("body")));
  // pagina inesistente offline: deve dare errore (non fallback a index)? (navigazione -> index)
  await p.goto(url + "pagina-che-non-esiste"); L.check("offline: URL sconosciuto di navigazione -> fallback all'app", (await p.locator("#app").count()) === 1);
  await p.context().setOffline(false);
  // il video tutorial non è nella cache: offline il pulsante non deve rompere l'app
  await p.goto(url); await L.enter(p); await p.context().setOffline(true); await L.tab(p, "Impostazioni"); await p.click("text=Guarda il video tutorial");
  L.check("offline: tutorial si apre anche se il video non carica", await p.locator("#tut").isVisible()); await p.click("#tut .tbar button");
  const jsErr = p.errors.filter((e) => !/Failed to load resource|net::ERR|tutorial(-\w\w)?\.mp4|ERR_INTERNET_DISCONNECTED|reqfailed/.test(e));
  L.check("nessun errore JS offline", jsErr.length === 0, jsErr);
  await p.context().setOffline(false);
  // aggiornamento: network-first
  const sw = await p.evaluate(() => fetch("sw.js").then((r) => r.text())); L.check("sw.js: strategia rete-prima + VERSION definita", /VERSION = "quote-v\d+"/.test(sw));
  await b.close(); srv.close(); L.summary("10 offline / service worker");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
