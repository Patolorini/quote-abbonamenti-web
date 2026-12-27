// Correzioni 4.0.4, lotto 1B (agenti/19-advisor-miglioramenti.md, righe 11-15): testi e importi delle notifiche.
// Uso: node test/funzionali/22-notifiche-1b.js [numero del blocco…]  (senza numeri: tutti)
const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const ISO = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const SUB = (o) => L.sub({ createdAt: D(2026, 0, 1), ...o });
const REM = (o) => ({ id: "r", day: 20, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true, ...o });
const PAID = (a) => ({ on: D(2026, 5, 3), amount: a });
const OGGI = "2026-06-15T10:00:00+02:00";
const solo = process.argv.slice(2);
const blocchi = [];
const blocco = (n, nome, fn) => blocchi.push({ n, nome, fn });

const st = (o = {}) => L.base({ ...o, settings: { ...L.base().settings, fu: 5, ...(o.settings || {}) } });
const apri = (b, url, state) => L.open(b, url, { time: OGGI, seed: state });
/** Le voci di buildSchedule() con la data leggibile (ora di Zurigo). */
const sched = (p) => p.evaluate(() => buildSchedule().map((x) => { const d = new Date(x.at), t = (n) => String(n).padStart(2, "0"); return { ...x, d: `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())} ${t(d.getHours())}:${t(d.getMinutes())}` }; }));
const del = (list, giorno) => list.filter((x) => x.d.startsWith(giorno));
const brevi = (list) => list.map((x) => `${x.d} ${x.title} | ${x.body}`);
const somma = (a) => Math.round(a.items.reduce((t, i) => t + i.a, 0) * 100) / 100;

// ---------------------------------------------------------------- 1. tutto pagato
blocco(1, "tutto pagato: nessuna voce per quel mese", async (b, url) => {
  const stato = st({
    subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }] }), SUB({ id: "solo", name: "Palestra", total: 50 })],
    payments: { "2026-06": { "n|marco": PAID(10) } }, reminders: [REM()],
  });
  const p = await apri(b, url, stato); const s = await sched(p);
  L.eq("1: giugno tutto pagato: né 'Da incassare' né 'Rinnovo abbonamenti' il 20 giugno", brevi(del(s, "2026-06-20")), []);
  L.eq("1: giugno tutto pagato: nessun sollecito il 25 giugno", brevi(del(s, "2026-06-25")), []);
  L.check("1: luglio (non pagato) resta", del(s, "2026-07-20").some((x) => x.title === "Da incassare: CHF 10.00"), brevi(s));
  L.eq("1: notificationText torna null", await p.evaluate(() => notificationText(S.subs, 2026, 5)), null);
  L.eq("1: notificationText torna null anche con gli importi nascosti", await p.evaluate(() => notificationText(S.subs, 2026, 5, true)), null);
  await L.tab(p, "Promemoria"); await p.click('#view .grow.tap:has-text("Il 20 del mese")');
  const foglio = await p.locator("#shBody").innerText(), prev = foglio.slice(foglio.search(/Come arriverà la notifica/i)); // 4.0.5: solo la frase, senza riquadro
  L.check("1: anteprima in app: dice che in questo mese non c'è niente da chiedere", /In questo mese non c'è niente da chiedere\./.test(prev) && !/Marco|Da incassare|Rinnovo abbonamenti/.test(prev) && (await p.locator("#shBody .notif").count()) === 0, prev);
  L.check("1: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();
});

// ---------------------------------------------------------------- 2. pagato in parte
blocco(2, "pagato in parte: titolo, nomi e pulsanti contano solo i non pagati", async (b, url) => {
  const stato = st({
    subs: [SUB({ id: "n", name: "Netflix", total: 30, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 10 }] }),
      SUB({ id: "s", name: "Spotify", total: 20, members: [{ name: "Marco", share: 5 }, { name: "Ugo", share: 4 }] })],
    payments: { "2026-06": { "n|marco": PAID(10), "s|ugo": PAID(4) } }, reminders: [REM()],
  });
  const p = await apri(b, url, stato); const s = await sched(p);
  const x = del(s, "2026-06-20")[0];
  L.eq("2: titolo con la sola somma da incassare", x && x.title, "Da incassare: CHF 15.00");
  L.eq("2: solo chi manca, con i soli abbonamenti non pagati", x && x.body, "Giulia: CHF 10.00 (Netflix)\nMarco: CHF 5.00 (Spotify)\nTocca per segnare chi ha pagato.");
  L.eq("2: i pulsanti coincidono con il testo", x && x.actions.map((a) => [a.title, somma(a)]), [["Giulia ha pagato", 10], ["Marco ha pagato", 5], ["Hanno pagato tutti", 15]]);
  L.check("2: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();
});

// ---------------------------------------------------------------- 3. rinnovo senza quote di altri
blocco(3, "senza quote di altri nel mese del rinnovo: resta 'Rinnovo abbonamenti'", async (b, url) => {
  const p = await apri(b, url, st({ subs: [SUB({ id: "solo", name: "Palestra", total: 50 })], reminders: [REM()] }));
  const x = del(await sched(p), "2026-06-20")[0];
  L.eq("3: titolo, testo e nessun pulsante", x && [x.title, x.body, x.actions], ["Rinnovo abbonamenti", "Palestra", []]);
  await p.ctx.close();
});

// ---------------------------------------------------------------- 4. prezzo e periodo alla data del rinnovo
blocco(4, "prezzo e periodo alla data del rinnovo", async (b, url) => {
  const v = (from, total, cycle, renewal, members = []) => ({ from, total, members, cycle, renewal, split: "rate" });
  const p = await apri(b, url, st({
    subs: [
      SUB({ id: "n", name: "Netflix", total: 30, billingDay: 5, renewalAlert: true, history: [v("0000-01", 20, 1, 1), v("2026-07", 30, 1, 1)] }),
      SUB({ id: "o", name: "Office", total: 200, cycle: 12, renewal: 8, billingDay: 5, renewalAlert: true, notice: 30, history: [v("0000-01", 20, 1, 1), v("2026-07", 200, 12, 8)] }),
      SUB({ id: "t", name: "Disney", total: 18, trialEnd: D(2026, 6, 10, 0), history: [v("0000-01", 12, 1, 1), v("2026-07", 18, 1, 1)] }),
    ],
  }));
  const s = await sched(p), di = (n) => s.filter((x) => x.title.includes(n));
  L.eq("4: da 20 a 30 dal mese prossimo: gli avvisi dopo il cambio dicono 30", di("Netflix si rinnova").map((x) => (x.body.match(/CHF [\d.]+ [^.]+\./) || [""])[0]), ["CHF 30.00 al mese.", "CHF 30.00 al mese."]);
  const of = di("Office si rinnova")[0];
  L.check("4: passaggio ad annuale con preavviso lungo: importo e periodo del rinnovo", !!of && /CHF 200\.00 all'anno/.test(of.body), brevi(di("Office")));
  const tr = di("La prova di Disney")[0];
  L.check("4: prova gratuita: 'Dopo costerà' usa il prezzo del primo addebito", !!tr && /CHF 18\.00 al mese/.test(tr.body), brevi(di("Disney")));
  await p.ctx.close();
});

// ---------------------------------------------------------------- 5. primo addebito dopo la prova
const prova = (o = {}) => SUB({ id: "tr", name: "Disney", total: 12.9, members: [{ name: "Luca", share: 6.45 }], createdAt: D(2026, 5, 1), trialEnd: D(2026, 6, 10, 0), ...o });
blocco(5, "prova che finisce dopo il promemoria del mese: avviso il giorno del primo addebito", async (b, url) => {
  const casi = async (nome, o) => { const p = await apri(b, url, st(o)); const s = await sched(p); L.check(`5: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); return s; };
  const addebito = (s) => del(s, "2026-07-11");
  const conPulsanti = (s) => s.filter((x) => x.d.startsWith("2026-07") && x.actions.some((a) => a.items.some((i) => i.s === "tr")));

  const s = await casi("promemoria il 1°", { subs: [prova()], reminders: [REM({ day: 1, label: "Soldi" })] });
  const x = addebito(s)[0];
  L.eq("5: una sola voce, alle 9:00 del giorno del primo addebito", addebito(s).map((v) => v.d), ["2026-07-11 09:00"]);
  L.eq("5: dice chi deve pagare", x && [x.title, x.body], ["Da incassare: CHF 6.45", "Luca: CHF 6.45 (Disney)\nTocca per segnare chi ha pagato."]);
  L.eq("5: ha il pulsante 'ha pagato' e 'Ricordamelo domani'", x && [x.actions.map((a) => a.title), x.snooze], [["Luca ha pagato"], "Ricordamelo domani"]);
  L.eq("5: ref della voce", x && x.ref, { k: "rem", y: 2026, m: 6, subs: ["tr"], label: "" });
  L.eq("5: alt della voce", x && x.alt, { title: "Quote da incassare", body: "Apri l'app per vedere chi deve pagare." });

  const dopo = await casi("promemoria il 20", { subs: [prova()], reminders: [REM({ day: 20 })] });
  L.eq("5: promemoria del mese dopo il primo addebito: nessun doppione", conPulsanti(dopo).filter((v) => !v.title.startsWith("Ancora")).map((v) => v.d), ["2026-07-20 09:00"]);
  const stesso = await casi("promemoria lo stesso giorno", { subs: [prova()], reminders: [REM({ day: 11 })] });
  L.eq("5: promemoria il giorno del primo addebito: una sola voce", addebito(stesso).length, 1);

  L.eq("5: senza promemoria: nessun avviso", addebito(await casi("senza promemoria", { subs: [prova()] })).length, 0);
  L.eq("5: promemoria in pausa: nessun avviso", addebito(await casi("in pausa", { subs: [prova()], reminders: [REM({ day: 1, on: false })] })).length, 0);
  L.eq("5: promemoria di un altro abbonamento: nessun avviso", addebito(await casi("altro", { subs: [prova(), SUB({ id: "n", name: "Netflix" })], reminders: [REM({ day: 1, all: false, subs: ["n"] })] })).length, 0);
  L.eq("5: promemoria già finito: nessun avviso", addebito(await casi("finito", { subs: [prova()], reminders: [REM({ day: 1, endMode: "dopo", endCount: 3 })] })).length, 0);
  L.eq("5: quota già pagata: nessun avviso", addebito(await casi("pagata", { subs: [prova()], reminders: [REM({ day: 1 })], payments: { "2026-07": { "tr|luca": PAID(6.45) } } })).length, 0);
  L.eq("5: senza quote di altri: nessun avviso", addebito(await casi("solo", { subs: [prova({ members: [] })], reminders: [REM({ day: 1 })] })).length, 0);

  const due = await casi("due prove lo stesso giorno", { subs: [prova(), prova({ id: "tr2", name: "Sky", members: [{ name: "Ada", share: 3 }] })], reminders: [REM({ day: 1 })] });
  L.eq("5: due prove che finiscono lo stesso giorno: una voce sola", addebito(due).map((v) => [v.title, v.ref.subs]), [["Da incassare: CHF 9.45", ["tr", "tr2"]]]);

  const nasc = await casi("nascosti", { subs: [prova()], reminders: [REM({ day: 1 })], settings: { hideNotif: true } });
  L.eq("5: con 'Nascondi importi' il testo è generico", addebito(nasc).map((v) => [v.title, v.body, v.actions.map((a) => a.title)]), [["Quote da incassare", "Apri l'app per vedere chi deve pagare.", ["Segna tutto pagato"]]]);
});

// ---------------------------------------------------------------- 6. ref e alt
blocco(6, "voci con pulsanti: ref e alt", async (b, url) => {
  const stato = st({
    subs: [SUB({ id: "n", name: "Netflix", total: 30, members: [{ name: "Marco", share: 10 }] }), SUB({ id: "s", name: "Spotify", members: [{ name: "Giulia", share: 5 }] })],
    reminders: [REM({ label: "Soldi di Marco", endMode: "dopo", endCount: 7 })],
  });
  const p = await apri(b, url, stato); const s = await sched(p);
  const bott = s.filter((x) => x.actions.length);
  L.check("6: ci sono promemoria e solleciti con pulsanti", bott.length >= 4 && bott.some((x) => x.ref && x.ref.k === "fu"), brevi(bott));
  L.check("6: tutte le voci con pulsanti hanno ref e alt", bott.every((x) => x.ref && x.alt && x.alt.title && x.alt.body), bott.map((x) => [x.d, x.ref, x.alt]));
  L.check("6: alt non contiene nomi, abbonamenti né CHF", bott.every((x) => !/Marco|Giulia|Netflix|Spotify|Soldi|CHF|\d+\.\d\d/.test(JSON.stringify(x.alt || ""))), bott.map((x) => x.alt));
  const rem = del(s, "2026-06-20")[0], fu = del(s, "2026-06-25")[0];
  L.eq("6: ref del promemoria", rem && rem.ref, { k: "rem", y: 2026, m: 5, subs: ["n", "s"], label: "Soldi di Marco" });
  L.eq("6: ref del sollecito", fu && fu.ref, { k: "fu", y: 2026, m: 5, subs: ["n", "s"] });
  L.eq("6: alt del sollecito", fu && fu.alt, { title: "Ancora da incassare", body: "Apri l'app per mandare un sollecito." });
  const ultimo = bott.filter((x) => x.ref && x.ref.k === "rem").find((x) => /ultimo promemoria/.test(x.body));
  L.check("6: ultimo promemoria: la riga resta anche in alt", !!ultimo && /^Apri l'app per vedere chi deve pagare\.\nÈ l'ultimo promemoria/.test(ultimo.alt.body), ultimo && ultimo.alt);
  // alt è lo stesso testo che si vede con "Nascondi importi"
  await p.evaluate(() => { S.settings.hideNotif = true; });
  const n = await sched(p);
  L.eq("6: alt = titolo e testo con 'Nascondi importi'", bott.map((x) => x.alt), n.filter((x) => x.actions.length).map((x) => ({ title: x.title, body: x.body })));
  L.check("6: voci senza pulsanti (nessuna quota) senza ref", n.every((x) => x.actions.length || !x.ref), n);
  await p.ctx.close();
});

// ---------------------------------------------------------------- 7. modulo abbonamento: mesi che la prova nasconde
blocco(7, "modulo: avviso sui mesi non pagati che la prova non chiede più", async (b, url) => {
  const PIU = (n) => `Con la prova, ${n} mesi non pagati non verranno più chiesti.`, UNO = "Con la prova, 1 mese non pagato non verrà più chiesto.";
  const sub = (o = {}) => SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }, { name: "Ugo", share: 4 }], ...o });
  const riga = async (p) => ((await p.locator("#shBody").innerText()).match(/Con la prova, .*/) || [""])[0];
  const modifica = async (p) => { await L.tab(p, "Abbonamenti"); await p.click('#view .row.tap:has-text("Netflix")'); };
  const fine = async (p, v) => { await p.fill("#trialEnd", v); await p.locator("#trialEnd").blur(); await p.waitForTimeout(150); };
  const pagati = (mesi) => Object.fromEntries(mesi.map((m) => [`2026-0${m}`, { "n|marco": PAID(10), "n|ugo": PAID(4) }]));
  const chiudi = async (p, nome) => { L.check(`7: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); };

  let p = await apri(b, url, st({ subs: [sub()] })); await modifica(p);
  L.eq("7: prova spenta: nessuna riga", await riga(p), "");
  await p.click("#swTrial");
  L.eq("7: prova accesa: 6 mesi (gennaio-giugno, contati per mese)", await riga(p), PIU(6));
  L.check("7: la riga sta sotto il campo della data", await p.evaluate(() => { const a = document.getElementById("trialEnd").getBoundingClientRect(); const e = [...document.querySelectorAll("#shBody *")].find((x) => !x.children.length && x.textContent.startsWith("Con la prova,")); return !!e && e.getBoundingClientRect().top >= a.bottom - 1; }));
  await fine(p, ISO(2026, 2, 31));
  L.eq("7: cambiando la data si aggiorna (fino al 31 marzo: 3 mesi)", await riga(p), PIU(3));
  await fine(p, ISO(2026, 0, 31));
  L.eq("7: un mese solo: singolare", await riga(p), UNO);
  await p.click("#swTrial");
  L.eq("7: prova spenta di nuovo: la riga sparisce", await riga(p), "");
  L.eq("7: i calcoli non cambiano senza salvare", await p.evaluate(() => peopleFor(2026, 0).length), 2);
  await chiudi(p, "attivazione");

  p = await apri(b, url, st({ subs: [sub()], payments: pagati([1, 2, 3, 4, 5, 6]) })); await modifica(p); await p.click("#swTrial");
  L.eq("7: tutto pagato: nessuna riga", await riga(p), ""); await chiudi(p, "pagato");

  p = await apri(b, url, st({ subs: [sub({ trialEnd: D(2026, 2, 10, 0) })] })); await modifica(p);
  L.eq("7: prova già salvata e non toccata: nessuna riga", await riga(p), "");
  await fine(p, ISO(2026, 4, 31));
  L.eq("7: prova allungata: contano solo i mesi in più (marzo-maggio)", await riga(p), PIU(3));
  await fine(p, ISO(2026, 0, 31));
  L.eq("7: prova accorciata: nessuna riga", await riga(p), ""); await chiudi(p, "allungata");

  // "tutto al rinnovo": la quota del rinnovo caduto in prova si paga al primo addebito, quindi non è persa
  p = await apri(b, url, st({ subs: [sub({ cycle: 12, renewal: 3, split: "unica", total: 120 })] })); await modifica(p); await p.click("#swTrial");
  L.eq("7: annuale 'tutto al rinnovo': la quota si sposta, nessuna riga", await riga(p), ""); await chiudi(p, "annuale");

  p = await apri(b, url, st({})); await L.tab(p, "Abbonamenti"); await p.click('#top button[aria-label="Nuovo abbonamento"]'); await p.click("#swTrial");
  L.eq("7: abbonamento nuovo: nessuna riga", await riga(p), ""); await chiudi(p, "nuovo");
});

// ---------------------------------------------------------------- 8. sollecito e avviso al primo addebito non partono insieme
blocco(8, "sollecito del mese: senza gli abbonamenti che ricevono l'avviso al primo addebito", async (b, url) => {
  const netflix = SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }] });
  const casi = async (nome, o) => { const p = await apri(b, url, st(o)); const s = await sched(p); L.check(`8: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); return s; };
  const breve = (s, giorno) => del(s, giorno).map((v) => [v.d.slice(11), v.title]);

  const stesso = await casi("stesso minuto", { subs: [prova()], reminders: [REM({ day: 6 })] });
  L.eq("8: sollecito nello stesso minuto dell'avviso: resta solo la prima richiesta", breve(stesso, "2026-07-11"), [["09:00", "Da incassare: CHF 6.45"]]);
  const prima = await casi("ora precedente", { subs: [prova()], reminders: [REM({ day: 6, h: 8 })] });
  L.eq("8: sollecito alle 8:00: non arriva prima della prima richiesta", breve(prima, "2026-07-11"), [["09:00", "Da incassare: CHF 6.45"]]);

  const due = await casi("secondo abbonamento", { subs: [prova(), netflix], reminders: [REM({ day: 6 })] });
  const fu = del(due, "2026-07-11").find((v) => v.ref.k === "fu"), primo = del(due, "2026-07-11").find((v) => v.ref.k === "rem");
  L.eq("8: l'altro abbonamento resta nel sollecito, quello in prova no", fu && [fu.title, fu.body, fu.ref.subs, fu.actions.map((a) => a.title)], ["Ancora da incassare: CHF 10.00", "Marco: CHF 10.00 (Netflix)\nTocca per mandare un sollecito.", ["n"], ["Marco ha pagato"]]);
  L.eq("8: l'avviso al primo addebito riguarda solo quello in prova", primo && [primo.title, primo.ref.subs], ["Da incassare: CHF 6.45", ["tr"]]);

  const sera = await casi("promemoria alle 18:00", { subs: [prova(), netflix], reminders: [REM({ day: 6, h: 18 })] });
  L.eq("8: sollecito più tardi nello stesso giorno: lo stesso debito non si chiede due volte", del(sera, "2026-07-11").map((v) => [v.d.slice(11), v.title, v.ref.subs]),
    [["09:00", "Da incassare: CHF 6.45", ["tr"]], ["18:00", "Ancora da incassare: CHF 10.00", ["n"]]]);

  // app riaperta dopo le 9:00 del giorno del primo addebito: l'avviso è già partito, il sollecito serale non lo ripete
  const riaperta = async (nome, subs) => { const p = await L.open(b, url, { time: "2026-07-11T10:00:00+02:00", seed: st({ subs, reminders: [REM({ day: 6, h: 18 })] }) }); const s = await sched(p); L.check(`8: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); return del(s, "2026-07-11").map((v) => [v.d.slice(11), v.title, v.ref.subs]); };
  L.eq("8: riaperta alle 10:00: nessun sollecito per quell'abbonamento", await riaperta("riaperta", [prova()]), []);
  L.eq("8: riaperta alle 10:00: il sollecito dell'altro abbonamento resta", await riaperta("riaperta con un altro", [prova(), netflix]), [["18:00", "Ancora da incassare: CHF 10.00", ["n"]]]);

  const poi = await casi("giorno dopo", { subs: [prova()], reminders: [REM({ day: 7 })] });
  L.eq("8: un sollecito nei giorni dopo resta", [breve(poi, "2026-07-11"), breve(poi, "2026-07-12")], [[["09:00", "Da incassare: CHF 6.45"]], [["09:00", "Ancora da incassare: CHF 6.45"]]]);
});

// ---------------------------------------------------------------- 9. promemoria che non vale più nel mese del primo addebito
blocco(9, "avviso al primo addebito: solo se il promemoria arriva fino a quel mese", async (b, url) => {
  const casi = async (nome, o, time) => { const p = await L.open(b, url, { time: time || OGGI, seed: st(o) }); const s = await sched(p); L.check(`9: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); return s; };
  const primi = (s) => s.filter((v) => v.ref && v.ref.k === "rem" && v.ref.label === "" && v.ref.subs.includes("tr") && / 09:00$/.test(v.d)).map((v) => v.d.slice(0, 10)).filter((d) => d.endsWith("-11"));
  const UNA = (m, day, o = {}) => REM({ rep: "una", onceY: 2026, onceM: m, day, ...o });
  const FINO = (m, day, o = {}) => REM({ endMode: "data", endDate: D(2026, m, day, 12), day, ...o });
  const settembre = () => [prova({ trialEnd: D(2026, 8, 10, 0) })], agosto = () => [prova({ trialEnd: D(2026, 7, 10, 0) })];

  L.eq("9: mensile finito il 5 luglio: nessun avviso l'11 settembre", primi(await casi("mensile finito", { subs: settembre(), reminders: [FINO(6, 5)] })), []);
  L.eq("9: 'una volta' il 20 giugno: nessun avviso l'11 agosto", primi(await casi("una a giugno", { subs: agosto(), reminders: [UNA(5, 20)] })), []);
  L.eq("9: 'una volta' a dicembre: nessun avviso l'11 luglio", primi(await casi("una a dicembre", { subs: [prova()], reminders: [UNA(11, 1)] })), []);
  L.eq("9: 'una volta' nel mese del primo addebito: avviso", primi(await casi("una a luglio", { subs: [prova()], reminders: [UNA(6, 1)] })), ["2026-07-11"]);
  L.eq("9: 'una volta' del 1° luglio già passata (oggi 3 luglio): l'avviso resta", primi(await casi("una passata", { subs: [prova()], reminders: [UNA(6, 1)] }, "2026-07-03T10:00:00+02:00")), ["2026-07-11"]);
  L.eq("9: mensile con l'ultima volta il 1° luglio, già passata: l'avviso resta", primi(await casi("ultimo passato", { subs: [prova()], reminders: [FINO(6, 1)] }, "2026-07-03T10:00:00+02:00")), ["2026-07-11"]);
  // 1° agosto 2026 è sabato: l'ultimo dei 7 avvisi (quello di agosto) arriva venerdì 31 luglio
  const anticipato = [REM({ day: 1, we: "prima", endMode: "dopo", endCount: 7, start: D(2026, 0, 15) })];
  L.eq("9: l'ultimo promemoria del mese del primo addebito arriva il mese prima (fine settimana): avviso il 10 agosto",
    (await casi("anticipato", { subs: [prova({ trialEnd: D(2026, 7, 9, 0) })], reminders: anticipato })).filter((v) => v.d.startsWith("2026-08-10")).map((v) => [v.d, v.title]), [["2026-08-10 09:00", "Da incassare: CHF 6.45"]]);
  L.eq("9: mensile creato dopo il suo giorno (3 luglio, giorno 1): avviso", primi(await casi("creato dopo", { subs: [prova()], reminders: [REM({ day: 1, start: D(2026, 6, 3) })] }, "2026-07-03T10:00:00+02:00")), ["2026-07-11"]);
});

// ---------------------------------------------------------------- 10. modulo: la riga usa il "Dal giorno" del modulo
blocco(10, "modulo: l'avviso sulla prova segue il 'Dal giorno' scritto nel modulo", async (b, url) => {
  const PIU = (n) => `Con la prova, ${n} mesi non pagati non verranno più chiesti.`;
  const riga = async (p) => ((await p.locator("#shBody").innerText()).match(/Con la prova, .*/) || [""])[0];
  const modifica = async (p) => { await L.tab(p, "Abbonamenti"); await p.click('#view .row.tap:has-text("Netflix")'); await p.click("#swTrial"); };
  const inizio = async (p, v) => { await p.fill("#fStart", v); await p.locator("#fStart").blur(); await p.waitForTimeout(150); };
  const chiudi = async (p, nome) => { L.check(`10: ${nome}: nessun errore JS`, p.errors.length === 0, p.errors); await p.ctx.close(); };

  let p = await apri(b, url, st({ subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }] })], payments: { "2026-06": { "n|marco": PAID(10) } } }));
  await modifica(p);
  L.eq("10: da gennaio, giugno pagato: 5 mesi", await riga(p), PIU(5));
  await inizio(p, ISO(2026, 3, 1));
  L.eq("10: inizio spostato al 1° aprile: 2 mesi", await riga(p), PIU(2));
  await inizio(p, ISO(2026, 5, 1));
  L.eq("10: inizio spostato al 1° giugno: nessuna riga", await riga(p), "");
  await chiudi(p, "inizio più tardi");

  p = await apri(b, url, st({ subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 4, 1) })] }));
  await modifica(p);
  L.eq("10: da maggio: 2 mesi", await riga(p), PIU(2));
  await inizio(p, ISO(2026, 1, 1));
  L.eq("10: inizio prima, mesi nuovi segnati come pagati: restano 2", await riga(p), PIU(2));
  await p.click("#swPastPaid");
  L.eq("10: inizio prima, mesi nuovi da pagare: 5", await riga(p), PIU(5));
  await chiudi(p, "inizio prima");
});

// ---------------------------------------------------------------- 11-13. "Ricordamelo domani" ricalcolato a ogni ripianificazione (Android finto)
const ANDROID = (seed) => {
  window.__calls = []; window.__snoozed = [];
  const st = { d: seed };
  window.Android = { loadData: () => st.d, saveData: (j) => (st.d = j), scheduleAll: (j) => window.__calls.push(["scheduleAll", j]), snoozed: () => JSON.stringify(window.__snoozed), updateSnoozed: (j) => window.__calls.push(["updateSnoozed", j]),
    setPrivacy() {}, vibrate() {}, setBars() {}, notificationsAllowed: () => true, requestNotifications() {}, takePending: () => "[]", isNightMode: () => false, hasLock: () => false, openFile() {} };
};
async function apriAndroid(b, url, state) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block" });
  const p = await ctx.newPage(); p.ctx = ctx; p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.clock.install({ time: new Date(OGGI) });
  await p.addInitScript(ANDROID, JSON.stringify(state));
  await p.goto(url); await L.enter(p);
  return p;
}
/** Mette in attesa le voci del programma di adesso (come le descrive Bridge.snoozed), poi esegue `azione` e restituisce ciò che riceve updateSnoozed. */
async function dopo(p, voci, azione) {
  await p.evaluate((voci) => { window.__snoozed = voci; window.__calls.length = 0; }, voci);
  await azione();
  await p.waitForTimeout(700); // la ripianificazione parte 400 ms dopo il salvataggio
  const c = await p.evaluate(() => window.__calls.filter((x) => x[0] === "updateSnoozed").map((x) => JSON.parse(x[1])));
  return c[c.length - 1];
}
/** Come NotifLogic.describe: chiave, ora, ref e quote dei pulsanti. `giorno` = data della voce (senza: l'ultima). */
const rimandata = (p, key, k, m, senzaRef) => p.evaluate(([key, k, m, senzaRef]) => {
  const x = buildSchedule().find((e) => e.ref && e.ref.k === k && e.ref.m === m);
  const items = x.actions.flatMap((a) => a.items).filter((i, n, all) => all.findIndex((j) => j.s === i.s && j.p === i.p && j.m === i.m) === n);
  return { key, at: x.at, items, ...(senzaRef ? {} : { ref: x.ref }) };
}, [key, k, m, !!senzaRef]);
const DUE = () => st({
  subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }] })],
  reminders: [REM({ label: "Affitto di casa" })],
});
const paga = (p, ...chi) => p.evaluate((chi) => { for (const pk of chi) setPaid(2026, 5, S.subs[0], pk, 10, true); save(); }, chi);
const per = (u, key) => (u || []).find((x) => x.key === key);

blocco(11, "rimandate: dopo un pagamento testo e pulsanti nuovi, poi tolte", async (b, url) => {
  const p = await apriAndroid(b, url, DUE());
  const voci = [await rimandata(p, "s_1", "rem", 5), await rimandata(p, "p_2", "fu", 5)];
  let u = await dopo(p, voci, () => paga(p, "marco"));
  const r = per(u, "s_1"), f = per(u, "p_2");
  L.eq("11: promemoria: titolo proprio, solo Giulia", r && [r.title, r.body], ["Affitto di casa", "Giulia: CHF 5.00 (Netflix)\nTocca per segnare chi ha pagato."]);
  L.eq("11: promemoria: pulsanti", r && r.actions.map((a) => [a.title, somma(a)]), [["Giulia ha pagato", 5]]);
  L.eq("11: sollecito: solo Giulia", f && f.title, "Ancora da incassare: CHF 5.00");
  L.check("11: alt ed etichetta del rinvio presenti; l'ora non si manda", [r, f].every((x) => x && x.alt && x.alt.title && x.snooze === "Ricordamelo domani" && !("at" in x)), u);
  u = await dopo(p, voci, () => paga(p, "giulia"));
  L.eq("11: tutto pagato: remove", u, [{ key: "s_1", remove: true }, { key: "p_2", remove: true }]);
  L.check("11: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();
});

blocco(12, "rimandate: cancella tutto e importa", async (b, url) => {
  let p = await apriAndroid(b, url, DUE());
  let voci = [await rimandata(p, "s_1", "rem", 5)];
  let u = await dopo(p, voci, async () => {
    await L.tab(p, "Impostazioni");
    await p.click('#view .row:has-text("Cancella tutti i dati")'); await p.waitForTimeout(1100);
    await p.click('#view .row:has-text("Tocca di nuovo per cancellare tutto")');
  });
  L.eq("12: 'Cancella tutti i dati': remove", u, [{ key: "s_1", remove: true }]);
  await p.ctx.close();

  p = await apriAndroid(b, url, DUE());
  voci = [await rimandata(p, "s_1", "rem", 5), await rimandata(p, "s_3", "fu", 5, true)];
  const altro = st({ subs: [SUB({ id: "altro", name: "Spotify", members: [{ name: "Ugo", share: 4 }] })], reminders: [REM()] });
  u = await dopo(p, voci, async () => {
    await p.evaluate(() => openBackup());
    await p.evaluate((t) => window.onFileOpened(t), JSON.stringify(altro));
    await p.click("#shSave");
  });
  L.eq("12: 'Importa' un backup con altri abbonamenti: remove", u, [{ key: "s_1", remove: true }, { key: "s_3", remove: true }]);
  L.check("12: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();
});

blocco(13, "rimandate: 'Nascondi importi', voci senza ref, ultimo promemoria", async (b, url) => {
  let p = await apriAndroid(b, url, DUE());
  const voci = [await rimandata(p, "s_1", "rem", 5), await rimandata(p, "p_2", "fu", 5)];
  const u = await dopo(p, voci, async () => { await L.tab(p, "Impostazioni"); await p.click("#swHideNotif"); });
  L.eq("13: importi nascosti: titoli generici", u && u.map((x) => x.title), ["Quote da incassare", "Ancora da incassare"]);
  L.eq("13: importi nascosti: un pulsante senza nomi", u && u.map((x) => x.actions.map((a) => a.title)), [["Segna tutto pagato"], ["Segna tutto pagato"]]);
  const visibile = JSON.stringify((u || []).map((x) => [x.title, x.body, x.snooze, x.alt, (x.actions || []).map((a) => a.title)]));
  L.check("13: importi nascosti: nessun nome, importo o titolo scritto dall'utente", !!u && !/Marco|Giulia|Netflix|CHF|Affitto/.test(visibile), visibile);
  L.check("13: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();

  p = await apriAndroid(b, url, DUE());
  const vecchia = await rimandata(p, "s_9", "rem", 5, true);
  const w = await dopo(p, [vecchia], () => paga(p, "marco"));
  L.eq("13: voce senza ref (versione precedente): ricalcolata come sollecito", w && [w[0].title, w[0].actions.map((a) => a.title)], ["Ancora da incassare: CHF 5.00", ["Giulia ha pagato"]]);
  await p.ctx.close();

  p = await apriAndroid(b, url, st({
    subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }] })],
    reminders: [REM({ endMode: "data", endDate: D(2026, 5, 25) })],
  }));
  const ultima = await rimandata(p, "s_1", "rem", 5);
  L.eq("13: ref dice che era l'ultimo promemoria", ultima.ref.last, true);
  const z = await dopo(p, [ultima], () => p.evaluate(() => save()));
  L.check("13: ricalcolata: la riga 'È l'ultimo promemoria' resta, nel testo e in alt", !!z && [z[0].body, z[0].alt.body].every((t) => /È l'ultimo promemoria/.test(t)), z);
  L.eq("13: rinnovi: ogni voce dice di quale abbonamento è (due testi uguali restano due notifiche)", await p.evaluate(() => { S.subs[0].renewalAlert = true; S.subs[0].billingDay = 5; return [...new Set(buildSchedule().filter((x) => !x.actions.length).map((x) => x.sid))]; }), ["n"]);
  await p.ctx.close();
});

blocco(14, "rimandate: una voce rotta non ferma le altre", async (b, url) => {
  const p = await apriAndroid(b, url, DUE());
  const buona = await rimandata(p, "s_2", "rem", 5);
  const u = await dopo(p, [{ key: "s_1", at: 0, items: [{ s: "n" }] }, buona, { key: "p_3", at: 0, ref: { k: "rem", y: 2026, m: 5 }, items: [] }], () => paga(p, "marco"));
  L.eq("14: le rotte si tolgono, la buona si aggiorna", u && u.map((x) => [x.key, x.remove || x.body]), [["s_1", true], ["s_2", "Giulia: CHF 5.00 (Netflix)\nTocca per segnare chi ha pagato."], ["p_3", true]]);
  L.check("14: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();
});

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  for (const x of blocchi) {
    if (solo.length && !solo.includes(String(x.n))) continue;
    console.log(`\n-- ${x.n}. ${x.nome}`);
    try { await x.fn(b, url); } catch (e) { L.check(`${x.n}: eccezione nel blocco`, false, e.message.split("\n").slice(0, 3).join(" | ")); }
  }
  await b.close(); srv.close(); L.summary("22 notifiche 1B");
})();
