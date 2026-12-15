const L = require("./lib.js"); const U = require("./ui.js"); const fs = require("fs");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- scroll del foglio dopo un cambio (aggiungi persona)
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base(), viewport: { width: 360, height: 640 } });
  await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Scroll"); await p.fill('input[aria-label="Costo"]', "10");
  for (let i = 0; i < 4; i++) await p.click("text=+ Aggiungi persona");
  await p.evaluate(() => { document.getElementById("shBody").scrollTop = 250; });
  const s0 = await p.evaluate(() => document.getElementById("shBody").scrollTop);
  await p.click("text=+ Aggiungi persona", { force: true });
  const s1 = await p.evaluate(() => document.getElementById("shBody").scrollTop);
  L.check("foglio abbonamento: dopo '+ Aggiungi persona' la posizione di scorrimento resta (non salta in cima)", s0 > 100 && s1 > 100, `prima ${s0}, dopo ${s1}`);
  const s2b = await p.evaluate(() => { document.getElementById("shBody").scrollTop = 400; return document.getElementById("shBody").scrollTop; });
  await p.click('#shBody .seg button:text-is("Anno")', { force: true }).catch(() => {});
  await p.click("#shCancel");
  // --- XSS nei nomi
  const x = "<img src=x onerror=window.__x=1>";
  const p2 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "n", name: x, total: 20, members: [{ name: x + "p", share: 10 }], createdAt: D(2026, 5, 1) })], reminders: [{ id: "r", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: x, all: false, subs: ["n"], on: true }], contacts: { [x.toLowerCase()]: "1" }, settings: { ...L.base().settings, sign: x, twint: x } }) });
  for (const t of ["Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni"]) { await L.tab(p2, t); }
  await L.tab(p2, "Promemoria"); await p2.click(".row.tap:has-text('<img')").catch(() => {}); await p2.click("#shCancel").catch(() => {});
  await L.tab(p2, "Questo mese"); await p2.click("#view .settled, #view .sechead").catch(() => {});
  await p2.waitForTimeout(200);
  L.check("nomi con HTML: nessuno script eseguito, nessuna immagine iniettata", (await p2.evaluate(() => window.__x)) === undefined && (await p2.locator("#view img, #shBody img").count()) === 0);
  L.check("nomi con HTML mostrati come testo", /<img src=x/.test(await L.txt(p2, "body")));
  // --- due schede aperte: l'ultima scrittura vince?
  const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" });
  const A = await ctx.newPage(), B = await ctx.newPage();
  await A.addInitScript((s) => { if (!localStorage.getItem("qa.data.v1")) localStorage.setItem("qa.data.v1", s); }, JSON.stringify(L.base()));
  await A.goto(url); await L.enter(A); await B.goto(url); await L.enter(B);
  await A.evaluate(() => { S.subs.push({ id: "a1", name: "Da A", cat: "altro", total: 10, cycle: 1, members: [{ name: "X", share: 5 }], history: [], createdAt: new Date().toISOString() }); save(); });
  await B.evaluate(() => { S.contacts.zed = "079"; save(); });
  const fin = await A.evaluate(() => JSON.parse(localStorage.getItem("qa.data.v1")).subs.length);
  L.check("due schede aperte: la modifica della scheda A non viene cancellata dalla B (storage event)", fin === 1, "subs dopo scrittura di B: " + fin);
  await ctx.close();
  // --- backup vecchio senza tutorialSeen: dopo l'import il tutorial non deve ripartire
  const p3 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  const tmp = require("os").tmpdir() + "/qa-old-" + process.pid + ".json";
  fs.writeFileSync(tmp, JSON.stringify({ v: 1, subs: [L.sub({ members: [{ name: "Marco", share: 10 }] })], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A" } }));
  await L.tab(p3, "Impostazioni"); const [fc] = await Promise.all([p3.waitForEvent("filechooser"), p3.click("text=Importa backup")]); await fc.setFiles(tmp);
  await p3.waitForSelector("#sheet:not([hidden])"); await p3.click("#shSave");
  await p3.reload(); await p3.waitForSelector("#lock:not([hidden])"); await p3.click("#unlockBtn"); await p3.waitForTimeout(1500);
  L.check("backup vecchio (senza tutorialSeen) importato: al riavvio il tutorial non riparte", !(await p3.locator("#tut").isVisible()), "il tutorial riparte dopo l'import");
  L.check("backup vecchio importato: 'mode' scelto valido e nessun errore", ["chiaro", "scuro"].includes(await p3.evaluate(() => S.settings.mode)) && p3.errors.length === 0, p3.errors);
  L.check("nessun errore in console", [p, p2].every((q) => q.errors.length === 0), [p, p2].flatMap((q) => q.errors));
  await b.close(); srv.close(); L.summary("14 extra");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
