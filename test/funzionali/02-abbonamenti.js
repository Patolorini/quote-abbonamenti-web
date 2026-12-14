const L = require("./lib.js"); const U = require("./ui.js");
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });

  // --- nuovo abbonamento mensile con quote personalizzate
  await U.newSub(p, { name: "Spotify Family", total: "22.95", people: [["Marco", "5.75"], ["Giulia", "5.75"]] });
  L.check("categoria indovinata dal nome (Spotify -> Musica)", await p.locator(".cat.sel > span:last-child").innerText() === "Musica");
  L.check("nota 'La tua quota' = 11.45", /La tua quota: CHF 11\.45 al mese/.test(await p.innerText("#mineNote")), await p.innerText("#mineNote"));
  await U.save(p);
  let st = await L.S(p); let s = st.subs[0];
  L.eq("salvato: nome/totale/cicli", [s.name, s.total, s.cycle, s.cat], ["Spotify Family", 22.95, 1, "musica"]);
  L.eq("salvato: membri", s.members.map((m) => [m.name, m.share]), [["Marco", 5.75], ["Giulia", 5.75]]);
  L.check("elenco: riga con 'tua CHF 11.45'", /tua CHF 11\.45/.test(await L.txt(p)), await L.txt(p));
  L.check("elenco: 'La tua parte ≈ CHF 11.45 al mese'", /La tua parte ≈ CHF 11\.45 al mese/.test(await L.txt(p)));

  // --- parti uguali (arrotondamento 0.05, somme che tornano)
  const cases = [[20, 2], [22.95, 3], [100, 6], [13.9, 3], [9.99, 4], [7.5, 5], [1, 3], [99, 2]];
  for (const [tot, n] of cases) {
    await p.click('button[aria-label="Nuovo abbonamento"]');
    await p.fill("#fName", "T"); await p.fill('input[aria-label="Costo"]', String(tot));
    for (let i = 0; i < n; i++) { if (i > 0) await p.click("text=+ Aggiungi persona"); await p.locator('input[aria-label="Nome persona"]').nth(i).fill("P" + i); }
    await p.click("text=Dividi in parti uguali");
    const shares = await p.locator('input[aria-label="Quota"]').evaluateAll((els) => els.map((e) => parseFloat(e.value)));
    const note = await p.innerText("#mineNote"); const mine = parseFloat(note.match(/CHF (-?[\d.]+)/)[1]);
    const sum = shares.reduce((a, x) => a + x, 0) + mine;
    L.check(`parti uguali ${tot}/${n + 1}: somma quote + mia = totale (${shares.join("+")}+${mine})`, Math.abs(sum - tot) < 0.0051, sum);
    L.check(`parti uguali ${tot}/${n + 1}: quote multiple di 0.05`, shares.every((x) => Math.abs(Math.round(x * 20) - x * 20) < 1e-6), shares);
    await p.click("#shCancel");
  }
  // quote > costo: avviso ma Salva?
  await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Eccesso"); await p.fill('input[aria-label="Costo"]', "10");
  await p.locator('input[aria-label="Nome persona"]').first().fill("Zed"); await p.locator('input[aria-label="Quota"]').first().fill("15");
  L.check("quote oltre il costo: avviso mostrato", /superano il costo di CHF 5\.00/.test(await p.innerText("#mineNote")));
  const saveDis = await p.locator("#shSave").isDisabled();
  L.check("quote oltre il costo: Salva bloccato (BUG se false)", saveDis === true, "Salva abilitato nonostante le quote superino il costo");
  await p.click("#shCancel");

  // --- validazioni
  await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Dup"); await p.fill('input[aria-label="Costo"]', "10");
  await p.click("text=+ Aggiungi persona");
  await p.locator('input[aria-label="Nome persona"]').nth(0).fill("Anna"); await p.locator('input[aria-label="Quota"]').nth(0).fill("2");
  await p.locator('input[aria-label="Nome persona"]').nth(1).fill(" anna "); await p.locator('input[aria-label="Quota"]').nth(1).fill("2");
  L.check("nome duplicato (maiuscole/spazi) blocca Salva", await p.locator("#shSave").isDisabled());
  L.check("messaggio 'compare due volte'", /compare due volte/.test(await p.innerText("#mineNote")));
  await p.locator('input[aria-label="Nome persona"]').nth(1).fill("Bea");
  L.check("nome diverso riabilita Salva", !(await p.locator("#shSave").isDisabled()));
  await p.fill('input[aria-label="Costo"]', "0"); L.check("costo 0 blocca Salva", await p.locator("#shSave").isDisabled());
  await p.fill('input[aria-label="Costo"]', "abc"); L.check("costo testo blocca Salva", await p.locator("#shSave").isDisabled());
  await p.fill('input[aria-label="Costo"]', "1'234,50"); await p.waitForTimeout(50);
  L.check("costo 1'234,50 interpretato 1234.50", /CHF 1226\.50|CHF 1230\.50/.test(await p.innerText("#mineNote")), await p.innerText("#mineNote"));
  await p.fill('input[aria-label="Costo"]', "-5"); L.check("costo negativo blocca Salva", await p.locator("#shSave").isDisabled());
  await p.click("#shCancel");

  // --- modifica: cambio prezzo con data di validità
  await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Spotify Family')");
  L.eq("modifica: titolo", await p.innerText("#shTitle"), "Modifica");
  L.eq("modifica: valori precaricati", await p.locator('input[aria-label="Costo"]').inputValue(), "22.95");
  await p.fill('input[aria-label="Costo"]', "25.95");
  L.check("compare 'Da quando vale il cambio'", /Da quando vale il cambio/.test(await p.innerText("#shBody")));
  await p.selectOption("#effBox select", "1"); // prossimo mese
  await U.save(p);
  st = await L.S(p); s = st.subs[0];
  L.eq("storico creato (2 voci)", s.history.map((h) => [h.from, h.total]), [["0000-01", 22.95], ["2026-07", 25.95]]);
  // il mese corrente resta a 22.95, luglio 25.95
  const cur = await p.evaluate(() => [terms(S.subs[0], "2026-06").total, terms(S.subs[0], "2026-07").total, terms(S.subs[0], "2027-01").total]);
  L.eq("terms(giugno/luglio/gennaio)", cur, [22.95, 25.95, 25.95]);

  // --- altri periodi
  await U.newSub(p, { name: "iCloud annuale", total: "99", cycle: 12, renewal: 3, people: [["Luca", "16.5"], ["Marco", "16.5"], ["Ugo", "16.5"]] });
  L.check("annuale: testo 'quota all'anno'", /quota all'anno/.test(await p.innerText("#shBody")));
  await U.save(p);
  await U.newSub(p, { name: "Giornale", total: "120", cycle: 6, renewal: 6, split: "unica", people: [["Anna", "40"], ["Ugo", "40"]] });
  await U.save(p);
  await U.newSub(p, { name: "Palestra trim", total: "90", cycle: 3, renewal: 1, people: [["Anna", "30"]] });
  await U.save(p);
  st = await L.S(p);
  L.eq("tre sottoscrizioni con cicli 12/6/3", st.subs.slice(1).map((x) => [x.cycle, x.split, x.renewal]), [[12, "rate", 3], [6, "unica", 6], [3, "rate", 1]]);
  // somme delle rate su un ciclo completo = quota
  const sums = await p.evaluate(() => {
    const out = {};
    for (const sb of S.subs.slice(1)) {
      const mem = sb.members[0]; let tot = 0; const rates = [];
      for (let m1 = 1; m1 <= 12; m1++) { const x = dueShare(sb, mem.share, m1); tot += x; rates.push(x); }
      out[sb.name] = [Math.round(tot * 100) / 100, mem.share * 12 / sb.cycle, rates.filter(Boolean).length];
    }
    return out;
  });
  L.eq("rate annuali 12 mesi sommano alla quota (16.5)", sums["iCloud annuale"][0], 16.5);
  L.eq("semestrale 'tutto al rinnovo': 12 mesi = 2 rinnovi x 40", sums["Giornale"], [80, 80, 2]);
  L.eq("trimestrale rate 30: 12 mesi = 4 x 30", sums["Palestra trim"][0], 120);
  // rata annuale: tutte le rate e ultima corregge
  const rates = await p.evaluate(() => { const sb = S.subs[1]; const r = []; for (let k = 0; k < 12; k++) r.push(dueShare(sb, 16.5, ((sb.renewal - 1 + k) % 12) + 1)); return r; });
  L.eq("rate: 11 x 1.40 + ultima 1.10", [rates.slice(0, 11).every((x) => x === 1.4), rates[11]], [true, 1.1]);
  // ultima rata mai negativa (stessa regola dell'app iPhone): 1.00 in 12 = 11 x 0.08 + 0.12
  const neg = await p.evaluate(() => { const sb = { cycle: 12, renewal: 1, split: "rate" }; const r = []; for (let m1 = 1; m1 <= 12; m1++) r.push(dueShare(sb, 1, m1)); return r; });
  L.eq("rate: 1.00 in 12 = 11 x 0.08 + 0.12 (ultima non negativa)", [neg.slice(0, 11).every((x) => x === 0.08), neg[11]], [true, 0.12]);
  // Statistiche: spesa mensile
  await L.tab(p, "Statistiche");
  const stat = await L.txt(p);
  const exp = await p.evaluate(() => { let mine = 0, all = 0; const k = keyOf(now()); for (const s of S.subs) { const t = terms(s, k); mine += monthly(s, myShareOf(t)); all += monthly(s, t.total); } return [chf(mine), chf(all)]; });
  L.check("Statistiche: la tua parte e totale coerenti", stat.includes(exp[0]) && stat.includes(exp[1]), exp);

  // --- eliminazione (doppio tocco) con pulizia pagamenti e promemoria
  await p.evaluate(() => { S.payments["2026-06"] = { "x|marco": { on: new Date().toISOString(), amount: 1 } }; S.payments["2026-06"][S.subs[3].id + "|anna"] = { on: new Date().toISOString(), amount: 40 }; S.reminders.push({ id: "r9", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), label: "", all: false, subs: [S.subs[3].id], on: true }); save(); });
  const sid = (await L.S(p)).subs[3].id; const nSubs = (await L.S(p)).subs.length;
  await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Palestra trim')");
  await p.click("text=Elimina abbonamento"); L.check("eliminazione chiede conferma", await p.locator("text=Tocca di nuovo per eliminare").count() > 0 && (await L.S(p)).subs.length === nSubs);
  await p.click("text=Tocca di nuovo per eliminare");
  st = await L.S(p);
  L.eq("abbonamento eliminato", st.subs.length, nSubs - 1);
  L.check("pagamenti dell'abbonamento eliminati", !Object.keys(st.payments["2026-06"] || {}).some((k) => k.startsWith(sid + "|")));
  L.check("promemoria orfano eliminato", !st.reminders.some((r) => r.id === "r9"));
  L.check("nessun errore in console", p.errors.length === 0, p.errors);
  await b.close(); srv.close(); L.summary("02 abbonamenti");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
