const L = require("./lib.js"); const U = require("./ui.js");
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- primo avvio
  let p = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p.waitForSelector("#lock:not([hidden])");
  L.check("primo avvio: schermata d'entrata visibile", await p.locator("#lock").isVisible());
  L.check("primo avvio: saluto presente", /Buon/.test(await p.innerText("#lockGreet")));
  L.check("primo avvio: pulsante Entra", (await p.innerText("#unlockBtn")) === "Entra");
  await p.click("#unlockBtn");
  await p.waitForSelector("#tut:not([hidden])", { timeout: 4000 });
  L.check("primo avvio: tutorial mostrato dopo l'entrata", await p.locator("#tut").isVisible());
  L.check("tutorial: video con src tutorial.mp4", (await p.getAttribute("#tut video", "src")) === "tutorial.mp4");
  L.check("tutorial: pulsante Salta", (await p.innerText("#tut .tbar button")) === "Salta");
  await p.click("#tut .tbar button");
  L.check("tutorial chiuso con Salta", !(await p.locator("#tut").isVisible()));
  L.eq("tutorialSeen salvato", (await L.S(p)).settings.tutorialSeen, true);
  L.check("stato vuoto: Benvenuto", /Benvenuto/.test(await L.txt(p)));
  await p.reload(); await L.enter(p);
  L.check("secondo avvio: tutorial non riappare", !(await p.locator("#tut").isVisible()));
  // entrata automatica dopo 2.6 s
  const p2 = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false, seed: L.base() });
  await p2.waitForSelector("#lock:not([hidden])"); await p2.waitForSelector("#lock", { state: "hidden", timeout: 7000 });
  L.check("entrata automatica dopo ~2.6 s", true);
  L.check("nessun errore in console (avvio)", p.errors.length + p2.errors.length === 0, p.errors.concat(p2.errors));

  // --- tutorial -> primo abbonamento
  const p3 = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p3.waitForSelector("#lock:not([hidden])"); await p3.click("#unlockBtn"); await p3.waitForSelector("#tut:not([hidden])");
  await p3.click("#tut .tfoot .next");
  L.check("tutorial 'Aggiungi il primo abbonamento' apre il foglio Nuovo abbonamento", (await p3.innerText("#shTitle")) === "Nuovo abbonamento" && (await p3.locator("#sheet").isVisible()));
  L.check("Salva disabilitato con form vuoto", await p3.locator("#shSave").isDisabled());
  await p3.click("#shCancel");
  // --- dati di esempio
  const p4 = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p4.waitForSelector("#lock:not([hidden])"); await p4.click("#unlockBtn"); await p4.waitForSelector("#tut:not([hidden])");
  await p4.click("#tut .tfoot .alt");
  const st = await L.S(p4);
  L.eq("dati di esempio: 5 abbonamenti", st.subs.length, 5);
  L.check("dati di esempio: pagamenti 5 mesi", Object.keys(st.payments).length >= 5, Object.keys(st.payments));
  const t = await L.txt(p4);
  L.check("dati di esempio: schermata Questo mese con Da incassare", /Da incassare/.test(t) || /in pari/i.test(t), t.slice(0, 200));
  L.check("nessun errore in console (tutorial/sample)", p3.errors.length + p4.errors.length === 0, p3.errors.concat(p4.errors));
  // video tutorial da Impostazioni
  await L.tab(p4, "Impostazioni"); await p4.click("text=Guarda il video tutorial");
  L.check("Impostazioni > video tutorial riapre il tutorial con 'Chiudi'", (await p4.innerText("#tut .tbar button")) === "Chiudi");
  await p4.click("#tut .tbar button");
  // mp4 raggiungibile
  const r = await p4.evaluate(() => fetch("tutorial.mp4", { method: "HEAD" }).then((x) => x.status));
  L.eq("tutorial.mp4 servito (200)", r, 200);
  await b.close(); srv.close(); L.summary("01 primo avvio");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message); process.exit(1); });
