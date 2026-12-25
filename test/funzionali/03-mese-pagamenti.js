const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const mk = (extra, subs) => L.base({ subs: subs || [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], createdAt: D(2026, 5, 1) })], ...extra });
  let p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: mk() });
  let t = await L.txt(p);
  L.check("titolo mese corrente 'Giugno 2026'", /Giugno 2026/.test(await p.innerText("#top")));
  L.check("riepilogo: Da incassare CHF 15.00", /Da incassare a giugno/.test(t) && /CHF 15\.00/.test(t), t.slice(0, 300));
  L.check("senza promemoria: scadenza il 1° -> in ritardo di 14 giorni", /in ritardo di 14 giorni/.test(t), t.slice(0, 400));
  L.check("riepilogo: 2 persone in ritardo", /2 persone in ritardo/.test(t));
  // segna pagato
  await p.click('button[aria-label$="Netflix pagato"] >> nth=0');
  let st = await L.S(p);
  const keys = Object.keys(st.payments["2026-06"] || {});
  L.eq("pagamento salvato con chiave sub|persona", keys, ["n|giulia"]);
  L.eq("importo pagamento (Giulia 5.00)", st.payments["2026-06"]["n|giulia"].amount, 5);
  // togli la spunta: riaprire "In pari" non e' richiesto: Giulia resta nella sezione grazie allo snapshot
  t = await L.txt(p);
  L.check("dopo la spunta Giulia non si sposta subito (snapshot)", /Giulia/.test(t) && !/In pari/.test(t), t);
  await p.click('button[aria-label$="Netflix pagato"] >> nth=0');
  st = await L.S(p); L.check("togliere la spunta rimuove il pagamento", !Object.keys(st.payments["2026-06"] || {}).length);
  // segna tutto pagato
  await p.click("text=Segna tutto pagato >> nth=0");
  st = await L.S(p); L.eq("'Segna tutto pagato' (prima persona)", Object.keys(st.payments["2026-06"]).length, 1);
  await p.click("text=Segna tutto pagato >> nth=0");
  st = await L.S(p); L.eq("tutte e due pagate", Object.keys(st.payments["2026-06"]).sort(), ["n|giulia", "n|marco"]);
  await p.click("#tabbar button:nth-child(2)"); await p.click("#tabbar button:nth-child(1)");
  t = await L.txt(p);
  L.check("tutti in pari: messaggio '✓ Tutti in pari' + Incassati CHF 15.00", /Tutti in pari/.test(t) && /Incassati CHF 15\.00/.test(t), t.slice(0, 200));
  L.check("sezione In pari presente", /In pari/.test(t));
  // il pagamento resta CHF 10 anche se poi cambio prezzo da questo mese
  await L.tab(p, "Abbonamenti"); await p.click(".row.tap:has-text('Netflix')");
  await p.fill('input[aria-label="Costo"]', "30"); await p.locator('input[aria-label="Quota"]').first().fill("15"); await p.locator('input[aria-label="Quota"]').nth(1).fill("7.5");
  await p.click("#shSave"); await L.tab(p, "Questo mese");
  L.check("importo già pagato non cambia dopo la modifica del prezzo", /Incassati CHF 15\.00 su CHF 15\.00/.test(await L.txt(p)) || /Tutti in pari/.test(await L.txt(p)), (await L.txt(p)).slice(0, 200));

  // --- scadenza con promemoria il 20: non in ritardo
  p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: mk({ reminders: [{ id: "r", day: 20, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true }] }) });
  t = await L.txt(p);
  L.check("promemoria il 20: 'entro 20 giu', nessun ritardo", /entro 20 giu/.test(t) && !/in ritardo di/.test(t), t.slice(0, 300));
  // il giorno 21 -> in ritardo di 1 giorno
  await p.clock.setSystemTime(new Date(2026, 5, 21, 10)); await p.evaluate(() => render());
  t = await L.txt(p); L.check("21 giugno: in ritardo di 1 giorno (singolare)", /in ritardo di 1 giorno\b/.test(t), t.slice(0, 300));
  // il 20 alle 8:00 (prima delle 9) è ancora 'oggi': daysBetween su giorni
  await p.clock.setSystemTime(new Date("2026-06-20T23:00:00+02:00")); await p.evaluate(() => render());
  t = await L.txt(p); L.check("20 giugno 23:00: non ancora in ritardo", !/in ritardo di/.test(t), t.slice(0, 300));

  // --- navigazione mesi
  await p.click('button[aria-label="Mese successivo"]');
  L.check("› mostra Luglio 2026", /Luglio 2026/.test(await p.innerText("#top")));
  L.check("mese futuro: nessun 'in ritardo'", !/in ritardo di|persone in ritardo/.test(await L.txt(p)));
  L.check("compare 'Oggi'", await p.locator('#top button:text-is("Oggi")').count() === 1);
  await p.click('#top button:text-is("Oggi")'); L.check("Oggi torna a Giugno", /Giugno 2026/.test(await p.innerText("#top")));
  for (let i = 0; i < 6; i++) await p.click('button[aria-label="Mese precedente"]');
  L.check("6 volte ‹ da giugno -> Dicembre 2025", /Dicembre 2025/.test(await p.innerText("#top")), await p.innerText("#top"));
  L.check("mese prima della creazione: niente da pagare", /nessuno deve pagare/.test(await L.txt(p)), await L.txt(p));
  // anno nuovo avanti
  await p.click('#top button:text-is("Oggi")');
  for (let i = 0; i < 7; i++) await p.click('button[aria-label="Mese successivo"]');
  L.check("7 volte › da giugno -> Gennaio 2027", /Gennaio 2027/.test(await p.innerText("#top")));

  // --- arretrati: sub creato a gennaio, nessun pagamento
  p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: mk({}, [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 0, 1) })]) });
  t = await L.txt(p);
  L.check("arretrati: '5 mesi arretrati · CHF 50.00' (solo i mesi passati, senza giugno)", /5 mesi arretrati · CHF 50\.00/.test(t), t.slice(0, 400));
  L.check("arretrati: riga riepilogo 'dai mesi passati'", /CHF 50\.00 dai mesi passati/.test(t), t.slice(0, 300));
  await p.click(".pastdrop"); L.check("menu a tendina mesi passati si apre", (await p.locator(".row.indent").count()) === 5);
  await p.locator('.row.indent .ck').first().click(); L.check("pagare un mese passato lo toglie dall'elenco", (await p.locator(".row.indent").count()) === 4);
  st = await L.S(p); L.check("pagamento mese passato salvato (2026-01)", !!st.payments["2026-01"]);
  // Messaggio con arretrati
  const msg = await p.evaluate(() => { const pe = peopleFor(2026, 5)[0]; return messageFor(pe, pe.items, 2026, 5, arrearsBefore(2026, 5).get(pe.key).items); });
  L.check("messaggio include mesi passati e totale", /Mesi passati ancora da pagare:/.test(msg) && /Totale: CHF 50\.00/.test(msg), msg);

  // --- abbonamento creato a metà mese
  p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: mk({}, [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 5, 10) })]) });
  t = await L.txt(p);
  L.check("creato il 10 giugno: scadenza = 10 giugno (ritardo 5 g), non il 1°", /in ritardo di 5 giorni/.test(t), t.slice(0, 300));
  L.check("nessun errore in console", p.errors.length === 0, p.errors);
  await b.close(); srv.close(); L.summary("03 mese e pagamenti");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
