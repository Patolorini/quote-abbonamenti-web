const L = require("./lib.js"); const U = require("./ui.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- A) promemoria in pausa riattivato dalla modifica dell'abbonamento
  let p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 5, 1) })], reminders: [{ id: "r", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "Netflix", all: false, subs: ["n"], on: false }] }) });
  await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Netflix')");
  L.check("editor abbonamento: interruttore promemoria mostra lo stato reale (in pausa = spento)", !(await p.isChecked("#swOwnRem")), "il promemoria in pausa appare acceso nel foglio");
  await p.fill("#fName", "Netflix HD"); await p.click("#shSave");
  L.check("salvare l'abbonamento non riattiva un promemoria messo in pausa", (await L.S(p)).reminders[0].on === false, "reminders[0].on è diventato true");
  // --- B) giorno di addebito dei dati esistenti non va cambiato salvando senza modifiche
  const p2 = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p2.waitForSelector("#lock:not([hidden])"); await p2.click("#unlockBtn"); await p2.waitForSelector("#tut:not([hidden])"); await p2.click("#tut .tfoot .alt");
  const before = await p2.evaluate(() => S.subs.map((s) => [s.name, s.billingDay, new Date(s.createdAt).getDate()]));
  L.check("dati di esempio: billingDay coerente col giorno di creazione", before.every(([, bd, cd]) => bd === 0 || bd === cd), before);
  await L.tab(p2, "Abbonamenti"); await p2.click(".row.tap:has-text('Spotify')"); await p2.click("#shSave");
  const after = await p2.evaluate(() => S.subs.find((s) => s.name === "Spotify Family").billingDay);
  L.check("salvare senza modifiche non cambia il giorno di addebito (5)", after === 5, "billingDay " + after);
  // --- C) cambio periodicità: i mesi passati cambiano retroattivamente
  const p3 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "n", name: "Palestra", total: 12, members: [{ name: "Anna", share: 6 }], createdAt: D(2026, 2, 1) })], payments: { "2026-03": { "n|anna": { on: D(2026, 2, 2), amount: 6 } }, "2026-04": { "n|anna": { on: D(2026, 3, 2), amount: 6 } }, "2026-05": { "n|anna": { on: D(2026, 4, 2), amount: 6 } } } }) });
  await L.tab(p3, "Abbonamenti"); await p3.click(".row.tap:has-text('Palestra')");
  await p3.click('#shBody .seg button:text-is("Anno")'); await p3.fill('input[aria-label="Costo"]', "72"); await p3.locator('input[aria-label="Quota"]').first().fill("36");
  await p3.selectOption("#shBody select >> nth=0", "9"); await p3.click('#shBody button:text-is("Tutto al rinnovo")'); await p3.click("#shSave");
  const hist = await p3.evaluate(() => [S.subs[0].cycle, S.subs[0].history.length, peopleFor(2026, 4)[0] && peopleFor(2026, 4)[0].items[0].share, peopleFor(2026, 4).length]);
  L.check("cambio periodicità non riscrive i mesi già pagati (maggio resta 6.00)", hist[3] === 1 && hist[2] === 6, hist);
  // --- D) nuovo abbonamento con inizio nel passato e mesi passati già pagati
  const p4 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  await U.newSub(p4, { name: "Disney", total: "12.90", people: [["Luca", "6.45"]], start: "2026-03-10" });
  L.check("mesi passati: etichetta 'I 3 mesi passati sono già stati pagati'", /I 3 mesi passati sono già stati pagati/.test(await p4.innerText("#shBody")));
  await U.save(p4); let st = await L.S(p4);
  L.eq("mesi segnati pagati (mar, apr, mag)", Object.keys(st.payments).sort(), ["2026-03", "2026-04", "2026-05"]);
  L.eq("createdAt = 10 marzo (ora locale)", await p4.evaluate(() => { const d = new Date(S.subs[0].createdAt); return d.getDate() + "/" + (d.getMonth() + 1); }), "10/3");
  L.eq("billingDay = 10", st.subs[0].billingDay, 10);
  await L.tab(p4, "Questo mese");
  L.check("Questo mese: giugno da pagare, nessun arretrato", !/arretrat/.test(await L.txt(p4)) && /Luca/.test(await L.txt(p4)), await L.txt(p4));
  // senza segnare come pagati
  const p5 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  await U.newSub(p5, { name: "Disney", total: "12.90", people: [["Luca", "6.45"]], start: "2026-04-10", pastPaid: false }); await U.save(p5); await L.tab(p5, "Questo mese");
  L.check("pastPaid=false: nessun pagamento, 2 mesi arretrati", Object.keys((await L.S(p5)).payments).length === 0 && /2 mesi arretrati/.test(await L.txt(p5)), await L.txt(p5));
  // data di inizio nel futuro
  const p6 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  await U.newSub(p6, { name: "Futuro", total: "10", people: [["Zeno", "5"]], start: "2026-09-01" }); await U.save(p6); await L.tab(p6, "Questo mese");
  L.check("inizio a settembre: oggi nessuno deve pagare", /nessuno deve pagare/.test(await L.txt(p6)), await L.txt(p6));
  // --- E) nuovo abbonamento da mese passato visualizzato
  const p7 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "x", name: "Altro", members: [{ name: "Q", share: 1 }], createdAt: D(2026, 0, 1) })] }) });
  await p7.click('button[aria-label="Mese precedente"]'); await p7.click('button[aria-label="Mese precedente"]'); // aprile
  await L.tab(p7, "Abbonamenti"); await p7.click('button[aria-label="Nuovo abbonamento"]');
  L.eq("nuovo abbonamento mentre guardi aprile: data iniziale 1 aprile", await p7.inputValue("#fStart"), "2026-04-01");
  await p7.click("#shCancel");
  // --- F) prova gratuita
  const p8 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  await U.newSub(p8, { name: "Prova", total: "10", people: [["Tom", "5"]] }); await p8.check("#swTrial");
  L.check("prova: data fine = oggi + 30 giorni (15 lug)", (await p8.inputValue("#trialEnd")) === "2026-07-15", await p8.inputValue("#trialEnd"));
  L.check("prova: avviso forzato acceso e disabilitato", (await p8.isChecked("#swAlert")) && (await p8.isDisabled("#swAlert")));
  await U.save(p8); L.check("lista: badge 'prova fino 15 lug'", /prova fino 15 lug/.test(await L.txt(p8)), await L.txt(p8));
  // --- G) NaN / Infinity / stringhe esotiche in importi
  const p9 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  const pa = await p9.evaluate(() => ["1e3", "1,5", "1.5", "1.234,56", "1,234.56", "12'000.5", "0.1", "  7 ", "Infinity", "1e999", "-0", "٣", ".5", "5.", "1 2", "0,005"].map((x) => [x, parseAmount(x)]));
  console.log("INFO  parseAmount:", JSON.stringify(Object.fromEntries(pa)));
  L.check("parseAmount('1e999') non produce Infinity", Number.isFinite(Object.fromEntries(pa)["1e999"]), Object.fromEntries(pa)["1e999"]);
  L.check("importo enorme (1e999) non accettato da Salva", await (async () => { await p9.click('#tabbar button:nth-child(2)'); await p9.click('button[aria-label="Nuovo abbonamento"]'); await p9.fill("#fName", "X"); await p9.fill('input[aria-label="Costo"]', "1e999"); const dis = await p9.locator("#shSave").isDisabled(); await p9.click("#shCancel"); return dis; })());
  L.check("nessun errore in console", [p, p2, p3, p4, p5, p6, p7, p8, p9].every((x) => x.errors.length === 0), [p, p2, p3, p4, p5, p6, p7, p8, p9].flatMap((x) => x.errors));
  await b.close(); srv.close(); L.summary("12 casi limite");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
