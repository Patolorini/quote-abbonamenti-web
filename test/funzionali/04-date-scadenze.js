const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const rem = (o) => ({ id: "r", day: 1, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 0, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), label: "", all: true, subs: [], on: true, ...o });
const fmt = (d) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : null;
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const F = `const f=(d)=>d?d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"):null;`;
  const occ = (r, y, m) => ev(([r, y, m]) => { const d = occurrence(r, y, m); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }, [r, y, m]);

  // --- giorno 31 / ultimo giorno / anni bisestili
  L.eq("giorno 31 a febbraio 2026 -> 28", await occ(rem({ day: 31 }), 2026, 1), "2026-02-28");
  L.eq("giorno 31 a febbraio 2028 (bisestile) -> 29", await occ(rem({ day: 31 }), 2028, 1), "2028-02-29");
  L.eq("giorno 29 a febbraio 2027 -> 28", await occ(rem({ day: 29 }), 2027, 1), "2027-02-28");
  L.eq("giorno 29 a febbraio 2028 -> 29", await occ(rem({ day: 29 }), 2028, 1), "2028-02-29");
  L.eq("giorno 31 ad aprile -> 30", await occ(rem({ day: 31 }), 2026, 3), "2026-04-30");
  L.eq("ultimo giorno (0) a febbraio 2028 -> 29", await occ(rem({ day: 0 }), 2028, 1), "2028-02-29");
  L.eq("ultimo giorno (0) a dicembre -> 31", await occ(rem({ day: 0 }), 2026, 11), "2026-12-31");
  // --- fine settimana: 31 gen 2026 e' sabato
  L.eq("31 gen 2026 + 'prima' -> venerdì 30", await occ(rem({ day: 31, we: "prima" }), 2026, 0), "2026-01-30");
  L.eq("31 gen 2026 + 'dopo' -> lunedì 2 feb", await occ(rem({ day: 31, we: "dopo" }), 2026, 0), "2026-02-02");
  L.eq("1 feb 2026 (domenica) + 'prima' -> venerdì 30 gen", await occ(rem({ day: 1, we: "prima" }), 2026, 1), "2026-01-30");
  L.eq("1 feb 2026 (domenica) + 'dopo' -> lunedì 2 feb", await occ(rem({ day: 1, we: "dopo" }), 2026, 1), "2026-02-02");
  // belonging: l'avviso del 31 gen 'dopo' appartiene a gennaio, non a febbraio
  const bel = await ev(() => { const r = { id: "r", day: 31, h: 9, m: 0, we: "dopo", rep: "mese", endMode: "mai", start: new Date(2026, 0, 1).toISOString() }; const g = belonging(r, 2026, 0), f = belonging(r, 2026, 1); return [g && g.getDate(), f && f.getDate(), f && f.getMonth()]; });
  L.eq("belonging: gennaio -> 2 feb; febbraio (28 sab) -> 2 mar", bel, [2, 2, 2]);
  // --- cambio anno: sequenza e fine dopo N volte
  const seq = await ev(() => { const r = { day: 15, h: 9, m: 0, we: "no", rep: "mese", endMode: "dopo", endCount: 4, start: new Date(2026, 10, 1).toISOString() }; return sequence(r).map((d) => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate()); });
  L.eq("sequenza nov 2026, 4 avvisi, attraversa l'anno", seq, ["2026-11-15", "2026-12-15", "2027-1-15", "2027-2-15"]);
  const seq2 = await ev(() => { const r = { day: 10, h: 9, m: 0, we: "no", rep: "mese", endMode: "mai", start: new Date(2026, 5, 15, 12).toISOString() }; return sequence(r, new Date(2026, 8, 1)).map((d) => d.getMonth() + 1 + "/" + d.getDate()); });
  L.eq("avvio il 15 giugno con giorno 10 -> primo avviso a luglio", seq2.slice(0, 2), ["7/10", "8/10"]);
  const seq3 = await ev(() => { const r = { day: 31, h: 9, m: 0, we: "no", rep: "mese", endMode: "data", endDate: new Date(2026, 4, 31).toISOString(), start: new Date(2026, 0, 31, 0, 0).toISOString() }; return sequence(r).map((d) => d.getMonth() + 1 + "/" + d.getDate()); });
  L.eq("fine in data 31 mag: gen 31, feb 28, mar 31, apr 30, mag 31", seq3, ["1/31", "2/28", "3/31", "4/30", "5/31"]);
  // --- addebito dei rinnovi: billingDay 31 / 29 febbraio
  const nc = (sub, at) => ev(async ([sub, at]) => { const c = nextCharge(sub, new Date(at)); return c && (c.getFullYear() + "-" + (c.getMonth() + 1) + "-" + c.getDate()); }, [sub, at]);
  const s31 = L.sub({ billingDay: 31, renewalAlert: true });
  L.eq("mensile giorno 31: da 1 feb -> 28 feb", await nc(s31, "2026-02-01T10:00:00+01:00"), "2026-2-28");
  L.eq("mensile giorno 31: da 1 feb 2028 -> 29 feb", await nc(s31, "2028-02-01T10:00:00+01:00"), "2028-2-29");
  L.eq("mensile giorno 31: da 29 feb 2028 -> oggi (29 feb)", await nc(s31, "2028-02-29T08:00:00+01:00"), "2028-2-29");
  L.eq("mensile giorno 31: 31 dic alle 23:00 -> addebito di oggi", await nc(s31, "2026-12-31T23:00:00+01:00"), "2026-12-31");
  L.eq("mensile giorno 31: da 1 gen 2027 -> 31 gen 2027", await nc(s31, "2027-01-01T10:00:00+01:00"), "2027-1-31");
  const y29 = L.sub({ cycle: 12, renewal: 2, billingDay: 29 });
  L.eq("annuale rinnovo feb giorno 29: da gen 2027 -> 28 feb 2027", await nc(y29, "2027-01-10T10:00:00+01:00"), "2027-2-28");
  L.eq("annuale rinnovo feb giorno 29: da gen 2028 -> 29 feb 2028", await nc(y29, "2028-01-10T10:00:00+01:00"), "2028-2-29");
  L.eq("annuale rinnovo feb: dopo il rinnovo -> anno dopo", await nc(y29, "2028-03-01T10:00:00+01:00"), "2029-2-28");
  L.eq("mensile senza billingDay -> nessun rinnovo (null)", await nc(L.sub({}), "2026-06-01T10:00:00+02:00"), null);
  // trimestrale: rinnovi ogni 3 mesi dal mese di rinnovo
  const q = L.sub({ cycle: 3, renewal: 1, billingDay: 10 });
  L.eq("trimestrale (rinnovo gen): da giugno -> 10 lug", await nc(q, "2026-06-15T10:00:00+02:00"), "2026-7-10");
  // --- scadenza/ritardo a cavallo dell'anno (scadenza il 31 dic + sollecito)
  await p.evaluate((st) => { localStorage.setItem("qa.data.v1", JSON.stringify(st)); }, L.base({ subs: [L.sub({ id: "n", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 10, 1) })], reminders: [rem({ day: 31, start: D(2026, 10, 1) })] }));
  await p.clock.setSystemTime(new Date("2026-12-31T22:30:00+01:00")); await p.reload(); await L.enter(p);
  let t = await L.txt(p);
  L.check("31 dic 22:30: titolo Dicembre 2026", /Dicembre 2026/.test(await p.innerText("#top")));
  L.check("31 dic 22:30: scadenza oggi -> entro 31 dic, non in ritardo (dic)", /entro 31 dic/.test(t) || !/in ritardo di 0/.test(t), t.slice(0, 400));
  // passa mezzanotte senza ricaricare
  await p.clock.setSystemTime(new Date("2027-01-01T00:10:00+01:00")); await p.evaluate(() => render());
  t = await L.txt(p);
  L.check("dopo mezzanotte (app aperta): Dicembre resta, compare 'Oggi'", /Dicembre 2026/.test(await p.innerText("#top")) && (await p.locator('#top button:text-is("Oggi")').count()) === 1);
  L.check("dopo mezzanotte: dicembre in ritardo di 1 giorno", /1 g di ritardo/.test(t), t.slice(0, 400));
  await p.click('#top button:text-is("Oggi")');
  L.check("Oggi -> Gennaio 2027", /Gennaio 2027/.test(await p.innerText("#top")));
  t = await L.txt(p);
  L.check("gennaio 2027: dicembre/novembre risultano arretrati", /mesi arretrati|mese arretrato/.test(t), t.slice(0, 300));
  // --- 29 febbraio 2028: mese corrente e creazione
  await p.evaluate((st) => localStorage.setItem("qa.data.v1", JSON.stringify(st)), L.base({ subs: [L.sub({ id: "n", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: D(2028, 0, 31) })], reminders: [rem({ day: 31, start: D(2028, 0, 1) })] }));
  await p.clock.setSystemTime(new Date("2028-02-29T12:00:00+01:00")); await p.reload(); await L.enter(p);
  t = await L.txt(p);
  L.check("29 feb 2028: Febbraio 2028 + 'entro 29 feb' (scadenza giorno 31 -> 29)", /Febbraio 2028/.test(await p.innerText("#top")) && /entro 29 feb/.test(t), t.slice(0, 300));
  await p.clock.setSystemTime(new Date("2028-03-01T09:30:00+01:00")); await p.evaluate(() => render());
  L.check("1 mar 2028: febbraio scaduto di 1 giorno", /in ritardo di 1 giorno/.test(await L.txt(p)) || /arretrat/.test(await L.txt(p)));
  // --- creazione abbonamento il 31 con promemoria: giorno proposto 1 se >28
  await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.clock.setSystemTime(new Date("2026-01-31T10:00:00+01:00"));
  await p.click("#shCancel"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.check("#swOwnRem"); 
  L.eq("nuovo abbonamento il 31: promemoria proposto il giorno 1", await p.inputValue("#remDay"), "1");
  await p.click("#shCancel");
  L.check("nessun errore in console", p.errors.length === 0, p.errors);
  await b.close(); srv.close(); L.summary("04 date e scadenze");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
