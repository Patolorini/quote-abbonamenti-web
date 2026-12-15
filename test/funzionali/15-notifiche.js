const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const seed = L.base({
    subs: [
      L.sub({ id: "sp", name: "Spotify", cat: "musica", total: 22.95, billingDay: 5, renewalAlert: true, alertDays: 3, members: [{ name: "Marco", share: 5.75 }], createdAt: D(2026, 0, 1) }),
      L.sub({ id: "m3", name: "Office", cat: "software", total: 99, cycle: 12, renewal: 3, billingDay: 15, renewalAlert: true, alertDays: 3, notice: 30, members: [{ name: "Ugo", share: 33 }], createdAt: D(2026, 0, 1) }),
      L.sub({ id: "tr", name: "Disney", total: 12.9, members: [{ name: "Luca", share: 6.45 }], createdAt: D(2026, 5, 1), trialEnd: D(2026, 6, 10, 0) }),
    ],
    reminders: [{ id: "r", day: 20, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "dopo", endCount: 7, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true }],
    settings: { ...L.base().settings, fu: 5 },
  });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH" }); const p = await ctx.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.addInitScript((s) => { window.__calls = []; const st = { d: s }; window.Android = { loadData: () => st.d, saveData: (j) => (st.d = j), scheduleAll: (j) => window.__calls.push(j), setPrivacy() {}, vibrate() {}, notificationsAllowed: () => true, requestNotifications() {}, takePending: () => "[]", isNightMode: () => false, setBars() {}, hasLock: () => false }; }, JSON.stringify(seed));
  await p.clock.install({ time: new Date("2026-06-15T10:00:00+02:00") }); await p.goto(url); await L.enter(p); await p.waitForTimeout(600);
  const sch = JSON.parse(await p.evaluate(() => window.__calls[window.__calls.length - 1]));
  const f = (ms) => new Date(ms).toLocaleString("it-CH", { timeZone: "Europe/Zurich", dateStyle: "short", timeStyle: "short" });
  console.log("INFO  schedule:\n" + sch.map((x) => `   ${f(x.at)}  ${x.title}`).join("\n"));
  const has = (re) => sch.find((x) => re.test(x.title));
  L.check("tutte le notifiche sono nel futuro e ordinate", sch.every((x, i) => x.at > Date.now() - 1 && (!i || sch[i - 1].at <= x.at)) || sch.every((x, i) => !i || sch[i - 1].at <= x.at));
  L.check("promemoria del 20 giugno 09:00 'Da incassare'", !!sch.find((x) => /^Da incassare/.test(x.title) && f(x.at).startsWith("20.06.26")), sch.map((x) => f(x.at) + x.title));
  L.check("sollecito 5 giorni dopo (25 giugno) 'Ancora da incassare'", !!sch.find((x) => /^Ancora da incassare/.test(x.title) && f(x.at).startsWith("25.06.26")));
  L.check("rinnovo Spotify: avviso il 1 luglio 09:00 (3 giorni prima del limite 4 luglio)", !!sch.find((x) => /Spotify si rinnova/.test(x.title) && f(x.at).startsWith("01.07.26")), sch.filter((x) => /Spotify/.test(x.title)).map((x) => f(x.at) + x.title));
  const sp = has(/Spotify si rinnova/); L.check("rinnovo Spotify: testo con costo e termine di disdetta", sp && /CHF 22\.95 al mese/.test(sp.body) && /sabato 4 luglio 2026/.test(sp.body), sp && sp.body);
  const of = has(/Office si rinnova/); L.check("rinnovo Office annuale: 15 marzo 2027, preavviso 30 giorni -> disdetta entro 13 feb 2027", of && /sabato 13 febbraio 2027/.test(of.body) && /preavviso di 30 giorni/.test(of.body), of && of.body);
  const tr = has(/La prova di Disney/); L.check("prova Disney: avviso 3 giorni prima del 10 luglio (7 luglio)", tr && f(tr.at).startsWith("07.07.26"), tr && f(tr.at));
  L.check("Disney in prova: nessun avviso di rinnovo normale", !has(/Disney si rinnova/));
  const last = sch.filter((x) => /^Da incassare/.test(x.title)).slice(-1)[0];
  L.check("max 60 notifiche", sch.length <= 60);
  // pausa promemoria: sparisce
  await p.evaluate(() => { S.reminders[0].on = false; save(); }); await p.waitForTimeout(600);
  const sch2 = JSON.parse(await p.evaluate(() => window.__calls[window.__calls.length - 1]));
  L.check("promemoria in pausa: niente 'Da incassare' né solleciti", !sch2.some((x) => /incassare/.test(x.title)), sch2.map((x) => x.title));
  // dopo che tutti hanno pagato: niente sollecito
  await p.evaluate(() => { S.reminders[0].on = true; const r = peopleFor(2026, 5); for (const q of r) for (const i of q.items) setPaid(2026, 5, i.sub, q.key, i.share, true); save(); }); await p.waitForTimeout(600);
  const sch3 = JSON.parse(await p.evaluate(() => window.__calls[window.__calls.length - 1]));
  L.check("giugno tutto pagato: nessun sollecito di giugno", !sch3.some((x) => /^Ancora da incassare/.test(x.title) && f(x.at).startsWith("25.06.26")), sch3.map((x) => f(x.at) + x.title));
  L.check("nessun errore JS", p.errors.length === 0, p.errors);
  // --- "Nascondi importi nelle notifiche": di default attivo se c'è un blocco; senza blocco i testi restano completi
  const schedWith = async (settings, extra = {}) => {
    const sd = { ...seed, settings: { ...seed.settings, ...settings }, ...extra };
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH" }); const q = await c2.newPage(); q.errors = []; q.on("pageerror", (e) => q.errors.push(e.message));
    await q.addInitScript((s) => { window.__calls = []; const st = { d: s }; window.Android = { loadData: () => st.d, saveData: (j) => (st.d = j), scheduleAll: (j) => window.__calls.push(j), setPrivacy() {}, vibrate() {}, notificationsAllowed: () => true, requestNotifications() {}, takePending: () => "[]", isNightMode: () => false, setBars() {}, hasLock: () => true, authenticate() { setTimeout(() => window.onAuthResult(true), 50); } }; }, JSON.stringify(sd));
    await q.clock.install({ time: new Date("2026-06-15T10:00:00+02:00") }); await q.goto(url); await q.waitForTimeout(1500);
    if (settings.lockMode === "bio") { await q.waitForFunction(() => document.getElementById("lock").hidden, null, { timeout: 8000 }).catch(() => {}); }
    await q.waitForTimeout(800);
    const out = JSON.parse(await q.evaluate(() => window.__calls[window.__calls.length - 1])); return { q, c2, out };
  };
  const leaks = (out) => out.filter((x) => /Marco|Ugo|Luca|Giulia|Spotify|Office|Disney|CHF|\d+\.\d\d/.test(JSON.stringify([x.title, x.body, (x.actions || []).map((a) => a.title)])));
  { const r = await schedWith({}); L.check("senza blocco e senza scelta: le notifiche mostrano ancora nomi e importi (nessuna regressione)", r.out.length > 3 && leaks(r.out).length > 3, leaks(r.out).length); await r.c2.close(); }
  { const r = await schedWith({ lockMode: "bio", lock: true }); L.check("con blocco attivo e nessuna scelta: nascondi importi è attivo di default (nessun nome, importo o abbonamento)", r.out.length > 3 && leaks(r.out).length === 0, leaks(r.out).slice(0, 2));
    L.check("notifiche nascoste: restano gli orari e i titoli generici (Quote da incassare, Un abbonamento si rinnova...)", r.out.some((x) => x.title === "Quote da incassare") && r.out.some((x) => /^Un abbonamento si rinnova/.test(x.title)) && r.out.some((x) => x.title === "Ancora da incassare") && r.out.some((x) => /^Una prova gratuita finisce/.test(x.title)), r.out.map((x) => x.title));
    L.check("notifiche nascoste: i pulsanti non portano nomi", r.out.every((x) => (x.actions || []).every((a) => /^Segna tutto pagato$/.test(a.title))), r.out.flatMap((x) => (x.actions || []).map((a) => a.title)));
    await r.q.click('#tabbar button:has-text("Impostazioni")'); const on = await r.q.isChecked("#swHideNotif");
    L.check("impostazioni: l'interruttore 'Nascondi importi nelle notifiche' è acceso", on);
    await r.q.click("#swHideNotif"); await r.q.waitForTimeout(900);
    const o2 = JSON.parse(await r.q.evaluate(() => window.__calls[window.__calls.length - 1]));
    L.check("spegnendo l'interruttore le notifiche tornano complete e la scelta resta salvata", leaks(o2).length > 3 && (await L.S(r.q)).settings.hideNotif === false, (await L.S(r.q)).settings.hideNotif);
    L.check("nascondi importi: nessun errore JS", r.q.errors.length === 0, r.q.errors); await r.c2.close(); }
  { const r = await schedWith({ lockMode: "bio", lock: true, hideNotif: false }); L.check("con blocco ma scelta esplicita 'mostra': nomi e importi restano nelle notifiche", leaks(r.out).length > 3, leaks(r.out).length); await r.c2.close(); }
  { const r = await schedWith({ hideNotif: true }); L.check("senza blocco ma scelta esplicita 'nascondi': nessun nome né importo", r.out.length > 3 && leaks(r.out).length === 0, leaks(r.out).slice(0, 2)); await r.c2.close(); }
  await b.close(); srv.close(); L.summary("15 notifiche");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
