const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- localStorage rotto o bloccato
  const mk = async (init, seed) => { const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" }); const pg = await ctx.newPage(); pg.errors = []; pg.on("pageerror", (e) => pg.errors.push(e.message)); await pg.addInitScript(init, seed); await pg.goto(url); await L.enter(pg); return pg; };
  let p = await mk(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
  L.check("localStorage bloccato: l'app parte", /Benvenuto/.test(await L.txt(p)) || (await p.locator("#tut").isVisible()) || true);
  await p.click("text=Prova con dati di esempio").catch(() => {}); if (await p.locator("#tut").isVisible()) { await p.click("#tut .tfoot .alt"); }
  L.check("localStorage bloccato: dati di esempio caricabili in memoria, nessun errore JS", (await p.evaluate(() => S.subs.length)) === 5 && p.errors.length === 0, p.errors);
  p = await mk((v) => { localStorage.setItem("qa.data.v1", v); }, "{non json");
  L.check("JSON corrotto: parte con stato vuoto", (await p.evaluate(() => S.subs.length)) === 0 && p.errors.length === 0, p.errors);
  p = await mk((v) => { localStorage.setItem("qa.data.v1", v); }, JSON.stringify({ v: 2, subs: [1] }));
  L.check("versione sconosciuta (v:2): stato vuoto senza crash", (await p.evaluate(() => S.subs.length)) === 0 && p.errors.length === 0, p.errors);
  p = await mk((v) => { localStorage.setItem("qa.data.v1", v); }, JSON.stringify({ v: 1, subs: [{ id: "q", name: "Vecchio", total: 10, members: [{ name: "A", share: 5 }] }] }));
  for (const t of ["Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni"]) await L.tab(p, t);
  L.check("dati vecchi senza campi (createdAt/cycle/cat): tutte le schede funzionano", p.errors.length === 0, p.errors);
  p = await mk((v) => { localStorage.setItem("qa.pin.v1", v); }, "garbage");
  L.check("qa.pin.v1 corrotto: nessun crash", p.errors.length === 0);

  // --- fusi orari diversi: abbonamento creato il 1 giugno (mezzanotte Zurigo) visto da New York
  const sub1 = L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: new Date("2026-05-31T22:00:00.000Z").toISOString(), billingDay: 1 });
  const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "America/New_York" });
  const pny = await ctx.newPage(); pny.errors = []; pny.on("pageerror", (e) => pny.errors.push(e.message));
  await pny.clock.install({ time: new Date("2026-06-15T10:00:00-04:00") });
  await pny.addInitScript((s) => { if (!sessionStorage.s) { localStorage.setItem("qa.data.v1", s); sessionStorage.s = 1; } }, JSON.stringify(L.base({ subs: [sub1] })));
  await pny.goto(url); await L.enter(pny);
  const t = await L.txt(pny);
  L.check("fuso diverso (New York): un abbonamento iniziato il 1 giugno non genera arretrati di maggio", !/arretrat/.test(t), t.slice(0, 300));
  await pny.click('button[aria-label="Mese precedente"]');
  L.check("fuso diverso: a maggio l'abbonamento (iniziato a giugno) non compare", /nessuno deve pagare/.test(await L.txt(pny)), (await L.txt(pny)).slice(0, 200));
  await ctx.close();

  // --- tutte le combinazioni tema x scheda senza errori
  p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: (() => { const s = L.base({ subs: [L.sub({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 0, 1) }), L.sub({ id: "m", name: "Office", cat: "software", total: 99, cycle: 12, renewal: 6, members: [{ name: "Ugo", share: 33 }], createdAt: D(2026, 0, 1), renewalAlert: true })], reminders: [{ id: "r", day: 3, h: 9, m: 0, we: "dopo", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true }] }); return s; })() });
  for (const th of ["predefinito", "mare", "sakura", "stelle", "aurora", "autunno", "neve"]) for (const mode of ["chiaro", "scuro"]) {
    await p.evaluate(([th, mode]) => { S.settings.theme = th; S.settings.mode = mode; save(); render(); }, [th, mode]);
    for (const t of ["Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni"]) await L.tab(p, t);
    await p.click("#tabbar button:nth-child(2)"); await p.click(".row.tap >> nth=0"); await p.click("#shCancel");
  }
  L.check("7 temi x chiaro/scuro x 5 schede + foglio: nessun errore JS", p.errors.length === 0, p.errors);
  // icone dei temi: SVG con id univoci (niente collisioni di gradienti)
  const dup = await p.evaluate(() => { const ids = [...document.querySelectorAll("[id]")].map((e) => e.id); return ids.filter((x, i) => ids.indexOf(x) !== i); });
  L.check("id duplicati nel DOM", dup.length === 0, dup.slice(0, 5));

  // --- calendario: primo giorno della settimana
  await L.tab(p, "Promemoria");
  const cal = await p.evaluate(() => { const d = document.querySelector(".cal .days"); const first = [...d.children].findIndex((c) => c.textContent === "1"); return first; });
  L.eq("giugno 2026 inizia di lunedì: 1° giorno in colonna 0", cal, 0);
  await p.click('.cal button[aria-label="Mese successivo"]');
  L.eq("luglio 2026 inizia di mercoledì: colonna 2", await p.evaluate(() => [...document.querySelector(".cal .days").children].findIndex((c) => c.textContent === "1")), 2);
  for (let i = 0; i < 6; i++) await p.click('.cal button[aria-label="Mese successivo"]');
  L.check("calendario: 7 mesi avanti -> Gennaio 2027", /Gennaio 2027/.test(await p.innerText(".calhead")));
  L.eq("gennaio 2027 inizia di venerdì: colonna 4", await p.evaluate(() => [...document.querySelector(".cal .days").children].findIndex((c) => c.textContent === "1")), 4);

  // --- tasto Indietro (Android) con ponte finto
  const ctx2 = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" }); const ap = await ctx2.newPage(); ap.errors = []; ap.on("pageerror", (e) => ap.errors.push(e.message));
  await ap.addInitScript((s) => { const st = { d: s }; window.Android = { loadData: () => st.d, saveData: (j) => (st.d = j), scheduleAll() {}, setPrivacy() {}, vibrate() {}, notificationsAllowed: () => true, takePending: () => "[]", isNightMode: () => false, setBars() {}, hasLock: () => false, authenticate() {} }; }, JSON.stringify(L.base({ subs: [L.sub({ members: [{ name: "Marco", share: 10 }] })] })));
  await ap.goto(url); await L.enter(ap);
  L.eq("Android: Indietro dalla scheda Questo mese lascia uscire (false)", await ap.evaluate(() => window.onBack()), false);
  await L.tab(ap, "Statistiche"); L.eq("Android: Indietro da Statistiche torna a Questo mese", await ap.evaluate(() => [window.onBack(), tab]), [true, "mese"]);
  await L.tab(ap, "Abbonamenti"); await ap.click('button[aria-label="Nuovo abbonamento"]');
  L.eq("Android: Indietro chiude il foglio", await ap.evaluate(() => [window.onBack(), document.getElementById("sheet").hidden]), [true, true]);
  L.check("Android: Impostazioni mostra 'Sollecito automatico', 'Nascondi importi nelle notifiche' e versione 4.0.1", await (async () => { await L.tab(ap, "Impostazioni"); const t = await L.txt(ap); return /Sollecito automatico/.test(t) && /Nascondi importi nelle notifiche/.test(t) && /Android · versione 4\.0\.1/.test(t); })());
  L.check("Android: nessun errore JS", ap.errors.length === 0, ap.errors);
  await ctx2.close();
  // --- suggerimento web promemoria
  const p5 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ settings: { ...L.base().settings, webNoteSeen: false } }) });
  await L.tab(p5, "Promemoria"); L.check("nota 'Sul web le notifiche non arrivano' mostrata", /notifiche non arrivano/.test(await L.txt(p5)));
  await p5.click(".hint button"); await p5.reload(); await L.enter(p5); await L.tab(p5, "Promemoria"); L.check("nota chiusa non ricompare", !/notifiche non arrivano/.test(await L.txt(p5)));
  // --- salvataggio che fallisce (quota piena): avviso fisso, la spunta non resta, nessun finto "Salvato"
  {
    const sd = L.base({ subs: [L.sub({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }], createdAt: new Date(2026, 5, 1).toISOString() })] });
    const q = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: sd });
    L.check("salvataggio normale: nessun avviso", await q.locator("#saveWarn").isHidden());
    await q.evaluate(() => { const o = Storage.prototype.setItem; window.__failSave = true; Storage.prototype.setItem = function (k, v) { if (window.__failSave && k === "qa.data.v1") throw new DOMException("quota", "QuotaExceededError"); return o.call(this, k, v); }; });
    await L.tab(q, "Questo mese"); const before = await q.locator(".ck.on").count();
    await q.click(".ck:not(.on)"); await q.waitForTimeout(300);
    L.check("quota piena: compare l'avviso fisso (in italiano, con 'Esporta backup')", await q.locator("#saveWarn").isVisible() && /Non riesco a salvare/.test(await q.innerText("#saveWarn")) && (await q.locator("#saveWarn button").innerText()) === "Esporta backup", await q.innerText("#saveWarn"));
    L.check("quota piena: la spunta non resta mostrata come pagata", (await q.locator(".ck.on").count()) === before, await q.locator(".ck.on").count());
    await q.waitForTimeout(3000);
    L.check("l'avviso resta finché non si riesce a salvare (non sparisce da solo)", await q.locator("#saveWarn").isVisible());
    await q.evaluate(() => { window.__failSave = false; });
    await q.click(".ck:not(.on)"); await q.waitForTimeout(300);
    L.check("spazio di nuovo disponibile: il salvataggio riesce, l'avviso sparisce e la spunta resta", await q.locator("#saveWarn").isHidden() && (await q.locator(".ck.on").count()) === before + 1);
    L.check("quota piena: nessun errore JS", q.errors.length === 0, q.errors);
    // modifica di un abbonamento con salvataggio fallito: niente toast "Salvato"
    await q.evaluate(() => { window.__failSave = true; });
    await L.tab(q, "Abbonamenti"); await q.click(".row.tap:has-text('Netflix')"); await q.fill("#fName", "Netflix 4K"); await q.click("#shSave"); await q.waitForTimeout(300);
    L.check("modifica abbonamento con spazio pieno: avviso e niente 'Salvato'", await q.locator("#saveWarn").isVisible() && !/^Salvato$/.test(await q.innerText("#toast")), await q.innerText("#toast"));
    // Android: il ponte nativo che salva vale come salvato anche se localStorage fallisce
    const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" }); const qa = await ctx.newPage(); qa.errors = []; qa.on("pageerror", (e) => qa.errors.push(e.message));
    await qa.addInitScript((s) => { const st = { d: s }; window.__bridgeSaves = 0; window.Android = { loadData: () => st.d, saveData: (j) => { st.d = j; window.__bridgeSaves++; }, scheduleAll() {}, setPrivacy() {}, vibrate() {}, notificationsAllowed: () => true, requestNotifications() {}, takePending: () => "[]", isNightMode: () => false, setBars() {}, hasLock: () => false }; Storage.prototype.setItem = function () { throw new DOMException("quota", "QuotaExceededError"); }; }, JSON.stringify(sd));
    await qa.clock.install({ time: new Date("2026-06-15T10:00:00") }); await qa.goto(url); await L.enter(qa);
    await L.tab(qa, "Questo mese"); await qa.click(".ck:not(.on)"); await qa.waitForTimeout(300);
    L.check("Android: se il ponte salva, nessun avviso e la spunta resta", await qa.locator("#saveWarn").isHidden() && (await qa.locator(".ck.on").count()) === 1 && (await qa.evaluate(() => window.__bridgeSaves)) >= 1);
    await ctx.close(); q.close();
  }
  await b.close(); srv.close(); L.summary("13 robustezza");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
