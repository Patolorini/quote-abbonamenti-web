const L = require("./lib.js"); const U = require("./ui.js");
const sd2 = (sd) => ({ startDay: sd.startDay, createdAt: sd.createdAt, billingDay: sd.bd });
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- A) promemoria in pausa riattivato dalla modifica dell'abbonamento
  let p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 5, 1) })], reminders: [{ id: "r", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "Netflix", all: false, subs: ["n"], on: false }] }) });
  await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Netflix')");
  L.check("editor abbonamento: interruttore promemoria mostra lo stato reale (in pausa = spento)", !(await p.isChecked("#swOwnRem")), "il promemoria in pausa appare acceso nel foglio");
  await p.fill("#fName", "Netflix HD"); await p.click("#shSave");
  L.check("salvare l'abbonamento non riattiva un promemoria messo in pausa", (await L.S(p)).reminders[0].on === false, "reminders[0].on è diventato true");
  { // promemoria in pausa: riattivarlo dal foglio funziona; toccare l'interruttore due volte lo lascia in pausa
    await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Netflix')");
    await p.check("#swOwnRem"); await p.click("#shSave");
    L.check("promemoria in pausa: acceso dal foglio e salvato torna attivo", (await L.S(p)).reminders[0].on === true);
    await p.click(".row.tap:has-text('Netflix')"); L.check("riaperto: l'interruttore è acceso (stato reale)", await p.isChecked("#swOwnRem"));
    await p.click("#shCancel");
  }
  // --- B) giorno di addebito dei dati esistenti non va cambiato salvando senza modifiche
  const p2 = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p2.waitForSelector("#lock:not([hidden])"); await p2.click("#unlockBtn"); await p2.waitForSelector("#tut:not([hidden])"); await p2.click("#tut .tfoot .alt");
  const before = await p2.evaluate(() => S.subs.map((s) => [s.name, s.billingDay, new Date(s.createdAt).getDate()]));
  L.check("dati di esempio: billingDay coerente col giorno di creazione", before.every(([, bd, cd]) => bd === 0 || bd === cd), before);
  await L.tab(p2, "Abbonamenti"); await p2.click(".row.tap:has-text('Spotify')"); await p2.click("#shSave");
  const after = await p2.evaluate(() => S.subs.find((s) => s.name === "Spotify Family").billingDay);
  L.check("salvare senza modifiche non cambia il giorno di addebito (5)", after === 5, "billingDay " + after);
  { const pb = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "s", name: "Spot", total: 12, billingDay: 5, members: [{ name: "Ugo", share: 4 }], createdAt: D(2026, 0, 1) })] }) });
    await L.tab(pb, "Abbonamenti"); await pb.click(".row.tap:has-text('Spot')"); await pb.fill("#fStart", "2026-02-20"); await pb.dispatchEvent("#fStart", "change"); await pb.click("#shSave");
    L.eq("cambiando la data d'inizio il giorno di addebito si ricalcola (20)", (await L.S(pb)).subs[0].billingDay, 20);
    await pb.click(".row.tap:has-text('Spot')"); await pb.fill("#fStart", "2026-01-01"); await pb.dispatchEvent("#fStart", "change"); await pb.fill("#fStart", "2026-02-20"); await pb.dispatchEvent("#fStart", "change"); await pb.click("#shSave");
    L.eq("rimettendo la stessa data il giorno di addebito resta 20", (await L.S(pb)).subs[0].billingDay, 20); pb.close(); }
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
  // --- E) periodicità versionata (nuovo): lo storico conserva cycle/renewal/split, i dati vecchi senza questi campi funzionano come prima
  {
    const hs = await p3.evaluate(() => S.subs[0].history.map((h) => ({ from: h.from, cycle: h.cycle, renewal: h.renewal, split: h.split, total: h.total })));
    L.check("cambio periodicità: la voce vecchia dello storico ha mensile/rinnovo 1, la nuova annuale/settembre/tutto al rinnovo", hs.length === 2 && hs[0].cycle === 1 && hs[1].cycle === 12 && hs[1].renewal === 9 && hs[1].split === "unica", hs);
    const jun = await p3.evaluate(() => [peopleFor(2026, 2)[0].items[0].share, peopleFor(2026, 3)[0].items[0].share, peopleFor(2026, 4)[0].items[0].share, peopleFor(2026, 5).length, peopleFor(2026, 8)[0].items[0].share]);
    L.check("mesi passati (marzo, aprile, maggio) invariati a 6.00; giugno senza quota; settembre = quota annuale 36.00", jun[0] === 6 && jun[1] === 6 && jun[2] === 6 && jun[3] === 0 && jun[4] === 36, jun);
    const shown = await p3.evaluate(() => { tab = "mese"; view.y = 2026; view.m = 4; render(); return document.getElementById("view").innerText; });
    L.check("maggio: la quota di Anna si vede ancora e i pagamenti segnati restano visibili", /Anna/.test(shown) && /CHF 6\.00/.test(shown), shown.slice(0, 200));
    // dati vecchi: storico senza cycle/renewal/split (come da backup precedente) -> valgono quelli dell'abbonamento, come prima
    const pv = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "o", name: "Office", total: 60, cycle: 12, renewal: 3, split: "unica", members: [{ name: "Ugo", share: 30 }], history: [{ from: "0000-01", total: 48, members: [{ name: "Ugo", share: 24 }] }, { from: "2026-02", total: 60, members: [{ name: "Ugo", share: 30 }] }], createdAt: D(2025, 0, 1) })] }) });
    const old = await pv.evaluate(() => [peopleFor(2025, 2)[0].items[0].share, peopleFor(2025, 3).length, peopleFor(2026, 2)[0].items[0].share, terms(S.subs[0], "2025-05").cycle, terms(S.subs[0], "2026-03").renewal]);
    L.check("storico senza campi versionati: usa periodicità e rinnovo dell'abbonamento (marzo annuale 24 poi 30)", old[0] === 24 && old[1] === 0 && old[2] === 30 && old[3] === 12 && old[4] === 3, old);
    // dopo una modifica di periodicità le voci vecchie ricevono i valori di prima
    await L.tab(pv, "Abbonamenti"); await pv.click(".row.tap:has-text('Office')");
    await pv.click('#shBody .seg button:text-is("Mese")'); await pv.fill('input[aria-label="Costo"]', "5"); await pv.locator('input[aria-label="Quota"]').first().fill("2.5"); await pv.click("#shSave");
    const h2 = await pv.evaluate(() => S.subs[0].history.map((h) => [h.from, h.cycle, h.renewal, h.split]));
    L.check("voci vecchie senza campi ricevono periodicità/rinnovo/rata di prima, quella nuova è mensile", h2.length === 3 && h2[0][1] === 12 && h2[0][2] === 3 && h2[1][1] === 12 && h2[2][1] === 1, h2);
    const oldAfter = await pv.evaluate(() => [peopleFor(2026, 2)[0].items[0].share, peopleFor(2026, 3).length]);
    L.check("dopo la modifica marzo 2026 resta annuale (30.00) e aprile 2026 senza quota", oldAfter[0] === 30 && oldAfter[1] === 0, oldAfter);
    pv.close();
    // importazione: campi versionati non validi vengono ignorati
    const bad = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "o", name: "X", total: 12, cycle: 3, members: [{ name: "Ugo", share: 4 }], history: [{ from: "0000-01", total: 12, cycle: 7, renewal: 99, split: "boh", members: [{ name: "Ugo", share: 4 }] }] })] }) });
    const hb = await bad.evaluate(() => S.subs[0].history[0]);
    L.check("import: cycle/renewal/split non validi nello storico sono scartati", hb.cycle === undefined && hb.renewal === undefined && hb.split === undefined, hb);
  }
  // --- F) importi: tetto 100000, Infinity/NaN respinti (digitando e importando)
  {
    await p9.click('#tabbar button:nth-child(2)'); await p9.click('button[aria-label="Nuovo abbonamento"]'); await p9.fill("#fName", "Y");
    await p9.fill('input[aria-label="Costo"]', "9999999999");
    L.eq("costo digitato 9999999999: il campo scende al massimo (100000)", [await p9.inputValue('input[aria-label="Costo"]'), await p9.evaluate(() => MAX_AMOUNT)], ["100000", 100000]);
    await p9.click("#shCancel");
    const pi = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "h", name: "Enorme", total: 1e21, members: [{ name: "Ugo", share: 1e300 }] })], payments: { "2026-06": { "h|ugo": { on: new Date(2026, 5, 2).toISOString(), amount: 1e22 } } } }) });
    const amts = await pi.evaluate(() => [S.subs[0].total, S.subs[0].members[0].share, S.payments["2026-06"]["h|ugo"].amount]);
    L.check("import/carico: importi enormi ridotti al tetto", amts.every((x) => x === 100000), amts);
    const stats = await pi.evaluate(() => { const t0 = performance.now(); try { tab = "statistiche"; render(); return "ok " + Math.round(performance.now() - t0); } catch (e) { return e.message; } });
    L.check("Statistiche con importi al tetto: si apre subito", /^ok/.test(stats) && parseInt(stats.slice(3)) < 500, stats);
    const ax = await pi.evaluate(() => document.querySelectorAll(".chart svg line").length);
    L.check("asse del grafico: poche righe anche con importi enormi", ax > 0 && ax <= 8, ax);
    pi.close();
  }
  // --- G) fuso orario: abbonamento creato oggi a Zurigo ha startDay (giorno) e createdAt a mezzogiorno; da altri fusi non cambia giorno
  {
    const pz = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
    await U.newSub(pz, { name: "Fuso", total: "12", people: [["Ugo", "4"]], start: "2026-06-01" }); await U.save(pz);
    const sd = await pz.evaluate(() => ({ startDay: S.subs[0].startDay, createdAt: S.subs[0].createdAt, bd: S.subs[0].billingDay }));
    L.check("nuovo abbonamento: startDay = 2026-06-01 e createdAt a mezzogiorno locale", sd.startDay === "2026-06-01" && sd.createdAt === "2026-06-01T10:00:00.000Z" && sd.bd === 1, sd);
    for (const tz of ["America/New_York", "Pacific/Honolulu", "Pacific/Auckland", "Asia/Tokyo"]) {
      const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: tz }); const q = await ctx.newPage(); q.errors = []; q.on("pageerror", (e) => q.errors.push(e.message));
      await q.clock.install({ time: new Date("2026-06-15T12:00:00Z") });
      await q.addInitScript((s) => { if (!sessionStorage.s) { localStorage.setItem("qa.data.v1", s); sessionStorage.s = 1; } }, JSON.stringify(L.base({ subs: [L.sub({ id: "f", name: "Fuso", total: 12, members: [{ name: "Ugo", share: 4 }], ...sd2(sd) })] })));
      await q.goto(url); await L.enter(q);
      const r = await q.evaluate(() => [isoDay(subStart(S.subs[0])), peopleFor(2026, 4).length, peopleFor(2026, 5).length, document.getElementById("view").innerText.includes("arretrat")]);
      L.check(`fuso ${tz}: l'abbonamento parte sempre dal 1 giugno (maggio vuoto, nessun arretrato)`, r[0] === "2026-06-01" && r[1] === 0 && r[2] === 1 && !r[3], r);
      await ctx.close();
    }
    // vecchi dati (solo createdAt = mezzanotte ISO di Zurigo): stesso risultato da altri fusi
    for (const [tz, iso] of [["America/New_York", "2026-05-31T22:00:00.000Z"], ["Asia/Tokyo", "2026-05-31T22:00:00.000Z"], ["Pacific/Honolulu", "2026-05-31T22:00:00.000Z"], ["Europe/Zurich", "2026-05-31T22:00:00.000Z"], ["Europe/Zurich", "2026-01-31T23:00:00.000Z"]]) {
      const ctx = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: tz }); const q = await ctx.newPage(); q.errors = [];
      await q.clock.install({ time: new Date("2026-06-15T12:00:00Z") });
      await q.addInitScript((s) => { if (!sessionStorage.s) { localStorage.setItem("qa.data.v1", s); sessionStorage.s = 1; } }, JSON.stringify(L.base({ subs: [L.sub({ id: "f", name: "Fuso", total: 12, members: [{ name: "Ugo", share: 4 }], createdAt: iso })] })));
      await q.goto(url); await L.enter(q);
      const r = await q.evaluate(() => isoDay(subStart(S.subs[0])));
      L.check(`vecchio createdAt ${iso} visto da ${tz}: giorno d'inizio ${iso.startsWith("2026-05") ? "2026-06-01" : "2026-02-01"}`, r === (iso.startsWith("2026-05") ? "2026-06-01" : "2026-02-01"), r);
      await ctx.close();
    }
    pz.close();
  }
  L.check("nessun errore in console", [p, p2, p3, p4, p5, p6, p7, p8, p9].every((x) => x.errors.length === 0), [p, p2, p3, p4, p5, p6, p7, p8, p9].flatMap((x) => x.errors));
  await b.close(); srv.close(); L.summary("12 casi limite");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
