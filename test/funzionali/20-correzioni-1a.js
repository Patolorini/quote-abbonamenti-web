// Correzioni 4.0.1, lotto 1A (agenti/19-advisor-miglioramenti.md, righe 1-10): dati persi, soldi o persone sbagliati.
// Uso: node test/funzionali/20-correzioni-1a.js [numero del blocco…]  (senza numeri: tutti)
const L = require("./lib.js"); const fs = require("fs");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const ISO = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const SUB = (o) => L.sub({ startDay: o.start ? ISO(...o.start) : undefined, createdAt: o.start ? D(...o.start, 12) : D(2026, 0, 1), ...o });
const REM = (o) => ({ id: "r", day: 1, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 0, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true, ...o });
const PAID = (a, y = 2026, m = 0) => ({ on: D(y, m, 3), amount: a });
const OGGI = "2026-12-25T10:00:00";
const solo = process.argv.slice(2);
const blocchi = [];
const blocco = (n, nome, fn) => blocchi.push({ n, nome, fn });

const data = (st) => ({ subs: st.subs, payments: st.payments, reminders: st.reminders, contacts: st.contacts });
const undoBtn = (p) => p.locator('#toast button:has-text("Annulla")');
const toastText = (p) => p.evaluate(() => (document.getElementById("toast").hidden ? "" : document.getElementById("toast").textContent));
const sheetOpen = (p) => p.locator("#sheet").isVisible();
const editSub = async (p, name) => { await L.tab(p, "Abbonamenti"); await p.click(`#view .row.tap:has-text("${name}")`); };
const names = (p) => p.locator('#shBody input[aria-label="Nome persona"]');
const quotas = (p) => p.locator('#shBody input[aria-label="Quota"]');

const ricco = () => L.base({
  subs: [SUB({ id: "n", name: "Netflix", total: 20.9, members: [{ name: "Marco", share: 10.45 }], start: [2026, 9, 1] }),
    SUB({ id: "s", name: "Spotify", cat: "musica", total: 22.95, members: [{ name: "Giulia", share: 5.75 }], start: [2026, 9, 1] })],
  payments: { "2026-10": { "n|marco": PAID(10.45, 2026, 9), "s|giulia": PAID(5.75, 2026, 9) } },
  reminders: [REM({ subs: ["n"], all: false })], contacts: { marco: "079 123 45 67" },
  settings: { ...L.base().settings, theme: "sakura", twint: "079 000 11 22" },
});

// ---------------------------------------------------------------- 1. doppio tocco e "Annulla"
blocco(1, "Cancella tutto, esempi, importa, elimina: Annulla", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: ricco() });
  const prima = await L.S(p);
  await L.tab(p, "Impostazioni");
  await p.dblclick("text=Cancella tutti i dati");
  L.eq("1: doppio tocco su 'Cancella tutti i dati': i dati restano", (await L.S(p)).subs.length, 2);
  await p.waitForTimeout(1100);
  await p.click("text=Tocca di nuovo per cancellare tutto");
  L.eq("1: secondo tocco dopo 1 s: cancellato", (await L.S(p)).subs.length, 0);
  L.check("1: dopo la cancellazione c'è il pulsante Annulla", (await undoBtn(p).count()) === 1 && (await undoBtn(p).isVisible()), await toastText(p));
  if (!(await undoBtn(p).count())) return;
  const box = await undoBtn(p).boundingBox();
  L.check("1: il pulsante Annulla è alto almeno 40 px e largo almeno 40 px", box.height >= 40 && box.width >= 40, box);
  await p.waitForTimeout(3000);
  L.check("1: Annulla è ancora lì dopo 3 s", await undoBtn(p).isVisible());
  await undoBtn(p).click();
  let st = await L.S(p);
  L.eq("1: Annulla rimette abbonamenti, pagamenti, promemoria e numeri", data(st), data(prima));
  L.eq("1: Annulla non tocca le impostazioni", [st.settings.theme, st.settings.twint, st.settings.lockMode], ["sakura", "079 000 11 22", "nessuno"]);
  L.check("1: dopo Annulla il pulsante sparisce", (await undoBtn(p).count()) === 0);

  // scaduti gli 8 secondi non si torna indietro
  await L.tab(p, "Impostazioni");
  await p.click("text=Cancella tutti i dati"); await p.waitForTimeout(1100); await p.click("text=Tocca di nuovo per cancellare tutto");
  await p.clock.runFor(8200);
  L.check("1: dopo 8 s Annulla non c'è più", (await undoBtn(p).count()) === 0 || !(await undoBtn(p).isVisible()));
  await p.reload(); await L.enter(p);
  L.eq("1: chiusa e riaperta l'app: dati cancellati per intero (la copia era solo in memoria)", [(await L.S(p)).subs.length, Object.keys((await L.S(p)).payments).length], [0, 0]);

  // il blocco dell'app toglie "Annulla" e non cambia nulla
  await L.seedAndReload(p, ricco());
  await L.tab(p, "Impostazioni");
  await p.click("text=Cancella tutti i dati"); await p.waitForTimeout(1100); await p.click("text=Tocca di nuovo per cancellare tutto");
  await p.evaluate(() => showLock());
  L.check("1: se l'app si blocca, Annulla sparisce", (await undoBtn(p).count()) === 0);

  // dati di esempio
  await L.seedAndReload(p, ricco());
  await L.tab(p, "Impostazioni");
  await p.click("text=Carica dati di esempio"); await p.click("text=Sostituisce i tuoi dati: tocca di nuovo");
  L.eq("1: esempi caricati", (await L.S(p)).subs.length, 5);
  L.check("1: dopo i dati di esempio c'è Annulla", (await undoBtn(p).count()) === 1, await toastText(p));
  if (await undoBtn(p).count()) { await undoBtn(p).click(); L.eq("1: Annulla dopo gli esempi rimette i miei dati", data(await L.S(p)), data(prima)); }

  // importa
  await L.seedAndReload(p, ricco());
  const altro = L.base({ subs: [SUB({ id: "z", name: "Dazn", total: 30, members: [{ name: "Ugo", share: 10 }] })], settings: { ...L.base().settings, theme: "predefinito", twint: "altro" } });
  await L.tab(p, "Impostazioni");
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("text=Importa backup")]);
  await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(altro)) });
  await p.waitForSelector("#sheet:not([hidden])"); await p.click("#shSave");
  L.eq("1: importato", [(await L.S(p)).subs.map((s) => s.name), (await L.S(p)).settings.twint], [["Dazn"], "altro"]);
  L.check("1: dopo l'importazione c'è Annulla", (await undoBtn(p).count()) === 1, await toastText(p));
  if (await undoBtn(p).count()) {
    await undoBtn(p).click(); st = await L.S(p);
    L.eq("1: Annulla dopo l'importazione rimette dati e impostazioni di prima", [data(st), st.settings.theme, st.settings.twint], [data(prima), "sakura", "079 000 11 22"]);
  }

  // elimina abbonamento
  await L.seedAndReload(p, ricco());
  const elimina = async () => { await editSub(p, "Netflix"); await p.click("#shBody >> text=Elimina abbonamento"); await p.click("#shBody >> text=Tocca di nuovo per eliminare"); };
  await elimina();
  L.eq("1: eliminato", (await L.S(p)).subs.map((s) => s.id), ["s"]);
  L.check("1: dopo l'eliminazione c'è Annulla", (await undoBtn(p).count()) === 1, await toastText(p));
  if (await undoBtn(p).count()) { await undoBtn(p).click(); L.eq("1: Annulla dopo l'eliminazione rimette abbonamento, pagamenti e promemoria", data(await L.S(p)), data(prima)); }

  // se nel frattempo i dati cambiano, Annulla non può più cancellare il lavoro nuovo
  await L.seedAndReload(p, ricco());
  await elimina();
  await L.tab(p, "Questo mese"); await p.locator("#view .ck").first().click();
  L.check("1: dopo un nuovo pagamento segnato Annulla sparisce", (await undoBtn(p).count()) === 0);
  // nelle altre lingue il pulsante deve dire "ripristina", non "chiudi" (Cancel/Abbrechen/Cancelar, la traduzione di Annulla nei fogli)
  for (const [lang, parola] of [["en", "Undo"], ["de", "Rückgängig"], ["fr", "Rétablir"], ["es", "Deshacer"]]) {
    await L.seedAndReload(p, ricco());
    const t = await p.evaluate((lang) => { S.settings.lang = lang; applyLang(true); offerUndo("x", beforeErase()); return document.querySelector("#toast button").textContent; }, lang);
    L.eq(`1: pulsante del messaggio in ${lang}`, t, parola);
  }
  L.check("1: nessun errore in console", p.errors.length === 0, p.errors);
});

// ---------------------------------------------------------------- 2. righe a metà
blocco(2, "Persona senza quota o quota senza nome", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base() });
  const nuovo = async () => { await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]'); await p.fill("#fName", "Netflix"); await p.fill('input[aria-label="Costo"]', "20"); };
  await nuovo(); await names(p).first().fill("Sara"); await p.click("#shSave");
  L.eq("2: nome senza quota: non salva", (await L.S(p))?.subs?.length || 0, 0);
  L.check("2: nome senza quota: foglio aperto e avviso che dice chi", (await sheetOpen(p)) && /Sara/.test(await toastText(p)), await toastText(p));
  if (await sheetOpen(p)) await p.click("#shCancel");
  await nuovo(); await quotas(p).first().fill("6.45"); await p.click("#shSave");
  L.eq("2: quota senza nome: non salva", (await L.S(p))?.subs?.length || 0, 0);
  L.check("2: quota senza nome: foglio aperto e avviso che dice quale", (await sheetOpen(p)) && /6\.45/.test(await toastText(p)), await toastText(p));
  if (await sheetOpen(p)) await p.click("#shCancel");
  await nuovo(); await names(p).first().fill("Sara"); await quotas(p).first().fill("5");
  await p.click("#shBody >> text=+ Aggiungi persona"); await p.click("#shSave");
  L.eq("2: una riga del tutto vuota si ignora", (await L.S(p)).subs.map((s) => s.members.map((m) => m.name)), [["Sara"]]);
  await editSub(p, "Netflix"); await quotas(p).first().fill(""); await p.click("#shSave");
  L.check("2: in modifica, togliere la quota non fa sparire la persona", (await sheetOpen(p)) && (await L.S(p)).subs[0].members.length === 1, (await L.S(p)).subs[0].members);
});

// ---------------------------------------------------------------- 3. mesi arretrati = mesi distinti
blocco(3, "Mesi arretrati: mesi distinti, importo dei soli mesi passati", async (b, url) => {
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: [2026, 10, 1] }),
    SUB({ id: "s", name: "Spotify", total: 20, members: [{ name: "Marco", share: 5 }], start: [2026, 10, 1] })] });
  const p = await L.open(b, url, { time: OGGI, seed });
  const t = await L.txt(p);
  L.check("3: un mese solo, due abbonamenti: '1 mese arretrato · CHF 15.00'", /1 mese arretrato · CHF 15\.00/.test(t), t);
  L.check("3: tendina: '1 mese passato non pagato' CHF 15.00", /1 mese passato non pagato\s*CHF 15\.00/.test(t), t);
  L.check("3: 'Segna tutto pagato' resta il totale (CHF 30.00)", /Segna tutto pagato · CHF 30\.00/.test(t), t);
});

// ---------------------------------------------------------------- 4. arretrato solo se scaduto
blocco(4, "Arretrato solo ciò che è già scaduto", async (b, url) => {
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: [2026, 4, 1] })], reminders: [REM({ day: 28 })] });
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed });
  await p.click('button[aria-label="Mese successivo"]');
  const t = await L.txt(p);
  L.check("4: a luglio (dal 15 giugno) solo maggio è arretrato", /1 mese arretrato · CHF 10\.00/.test(t), t);
  const msg = await p.evaluate(() => { const pe = peopleFor(2026, 6)[0]; return messageFor(pe, pe.items, 2026, 6, (arrearsBefore(2026, 6).get(pe.key) || { items: [] }).items); });
  L.check("4: il messaggio di luglio non chiede giugno (non ancora scaduto)", /maggio/.test(msg) && !/giugno/i.test(msg), msg);
  await p.click("#view >> text=Segna tutto pagato");
  L.eq("4: 'Segna tutto pagato' non segna giugno", Object.keys((await L.S(p)).payments).sort(), ["2026-05", "2026-07"]);
});

// ---------------------------------------------------------------- 5. prova gratuita
const disney = (o = {}) => SUB({ id: "d", name: "Disney+", total: 12.9, members: [{ name: "Luca", share: 6.45 }], start: [2026, 11, 25], billingDay: 25, trialEnd: D(2027, 0, 24, 0), ...o });
const vaiMese = (p, y, m) => p.evaluate(([y, m]) => { tab = "mese"; view.y = y; view.m = m; settledSnap.key = ""; render(); }, [y, m]);
const at = async (p, iso) => { await p.clock.setSystemTime(new Date(iso)); await p.evaluate(() => { settledSnap.key = ""; render(); }); };
const owedIn = (p, y, m) => p.evaluate(([y, m]) => peopleFor(y, m).flatMap((x) => x.items.map((i) => [i.sub.id, x.key, i.share, !!i.paid])), [y, m]);

blocco(5, "Prova gratuita: nessuno deve niente fino al primo addebito", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base({ subs: [disney()], reminders: [REM({ day: 3 })] }) });
  let t = await L.txt(p);
  L.check("5: dicembre, in prova: nessuno deve pagare", /nessuno deve pagare/.test(t) && !/CHF 6\.45/.test(t), t);
  L.eq("5: nemmeno guardando gennaio mentre la prova è in corso", await owedIn(p, 2027, 0), []);
  await L.tab(p, "Abbonamenti"); t = await L.txt(p);
  L.check("5: elenco: badge 'prova fino 24 gen' e 'La tua parte' a zero", /prova fino 24 gen/.test(t) && /La tua parte ≈ CHF 0\.00/.test(t), t);
  await L.tab(p, "Statistiche");
  L.check("5: statistiche: la tua parte CHF 0.00, niente da incassare", /CHF 0\.00 al mese/.test((await L.txt(p)).replace(/\n/g, " ")) && !/CHF 6\.45 al mese/.test(await L.txt(p)), await L.txt(p));
  const sched = await p.evaluate(() => buildSchedule().map((x) => ({ d: new Date(x.at).toISOString().slice(0, 10), t: x.title + " " + x.body, a: (x.actions || []).flatMap((y) => y.items.map((i) => i.m)) })));
  const gen = sched.filter((x) => x.d >= "2027-01-01" && x.d <= "2027-01-24");
  L.check("5: notifiche durante la prova: nessuna chiede soldi", gen.every((x) => !x.a.length && !/6\.45|Luca/.test(x.t)), gen);
  L.check("5: il promemoria di febbraio (prova finita) chiede la quota", sched.some((x) => x.d.startsWith("2027-02") && x.a.includes("2027-02")), sched);

  await at(p, "2027-01-25T10:00:00"); await vaiMese(p, 2027, 0); t = await L.txt(p);
  L.check("5: 25 gennaio: si chiede la quota di gennaio, non in ritardo", /Da incassare a gennaio[\s\S]*CHF 6\.45/i.test(t) && !/in ritardo/.test(t) && !/arretrat/.test(t), t);
  await at(p, "2027-01-26T10:00:00"); t = await L.txt(p);
  L.check("5: 26 gennaio: in ritardo di 1 giorno (scadenza = primo addebito)", /in ritardo di 1 giorno/.test(t), t);
  await at(p, "2027-02-10T10:00:00"); await vaiMese(p, 2027, 1); t = await L.txt(p);
  L.check("5: a febbraio l'unico arretrato è gennaio: dicembre mai", /1 mese arretrato · CHF 6\.45/.test(t), t);

  // fine prova a fine mese: il mese intero è gratis
  await at(p, "2027-03-05T10:00:00");
  await L.seedAndReload(p, L.base({ subs: [disney({ trialEnd: D(2027, 0, 31, 0) })] }));
  L.eq("5: prova fino al 31 gennaio: gennaio gratis", await owedIn(p, 2027, 0), []);
  L.eq("5: prova fino al 31 gennaio: febbraio si paga", await owedIn(p, 2027, 1), [["d", "luca", 6.45, false]]);

  // pagamenti già segnati durante la prova: restano
  await L.seedAndReload(p, L.base({ subs: [disney()], payments: { "2026-12": { "d|luca": PAID(6.45, 2026, 11) } } }));
  L.eq("5: un pagamento già segnato nel mese di prova resta visibile come pagato", await owedIn(p, 2026, 11), [["d", "luca", 6.45, true]]);

  // annuale "tutto al rinnovo": rinnovo nel mese d'inizio, prova che finisce il mese dopo
  const annuale = SUB({ id: "a", name: "Office", total: 99, cycle: 12, renewal: 1, split: "unica", members: [{ name: "Anna", share: 60 }], start: [2027, 0, 10], billingDay: 10, trialEnd: D(2027, 1, 9, 0) });
  await L.seedAndReload(p, L.base({ subs: [annuale] }));
  L.eq("5: annuale: il mese del rinnovo caduto in prova non si paga", await owedIn(p, 2027, 0), []);
  L.eq("5: annuale: la quota intera si paga nel mese del primo addebito", await owedIn(p, 2027, 1), [["a", "anna", 60, false]]);
  await at(p, "2028-03-05T10:00:00");
  L.eq("5: annuale: poi al rinnovo normale (gennaio)", await owedIn(p, 2028, 0), [["a", "anna", 60, false]]);
  L.eq("5: annuale: febbraio dell'anno dopo niente", await owedIn(p, 2028, 1), []);
  await L.seedAndReload(p, L.base({ subs: [annuale], payments: { "2027-01": { "a|anna": PAID(60, 2027, 0) } } }));
  L.eq("5: annuale già pagato nel mese del rinnovo: non si chiede due volte", [await owedIn(p, 2027, 0), await owedIn(p, 2027, 1)], [[["a", "anna", 60, true]], []]);

  // annuale a rate: si parte dal mese del primo addebito
  const rate = SUB({ id: "a", name: "Office", total: 99, cycle: 12, renewal: 2, split: "rate", members: [{ name: "Anna", share: 60 }], start: [2027, 0, 10], trialEnd: D(2027, 1, 9, 0) });
  await at(p, "2027-03-05T10:00:00"); await L.seedAndReload(p, L.base({ subs: [rate] }));
  L.eq("5: a rate: gennaio niente, febbraio la prima rata", [await owedIn(p, 2027, 0), await owedIn(p, 2027, 1)], [[], [["a", "anna", 5, false]]]);

  // nuovo abbonamento annuale in prova: il mese del rinnovo proposto è quello del primo addebito
  await at(p, "2026-12-25T10:00:00"); await L.seedAndReload(p, L.base());
  await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Office"); await p.click('#shBody .seg button:text-is("Anno")'); await p.fill('input[aria-label="Costo"]', "99");
  await p.check("#swTrial");
  L.eq("5: nuovo annuale in prova fino al 24 gennaio: mese del rinnovo = gennaio", await p.inputValue('#shBody select[aria-label="Mese del rinnovo"]'), "1");
  await p.fill("#trialEnd", "2027-02-28"); await p.dispatchEvent("#trialEnd", "change");
  L.eq("5: cambiando la fine prova (28 febbraio) il rinnovo va a marzo", await p.inputValue('#shBody select[aria-label="Mese del rinnovo"]'), "3");
  await p.click("#shCancel");
  L.check("5: nessun errore in console", p.errors.length === 0, p.errors);
});

// ---------------------------------------------------------------- 6. rinomina
const gulia = (extra = {}) => L.base({
  subs: [SUB({ id: "n", name: "Netflix", total: 20.9, members: [{ name: "Gulia", share: 10.45 }, { name: "Anna", share: 5 }], start: [2026, 9, 1] })],
  payments: { "2026-10": { "n|gulia": PAID(10.45, 2026, 9), "n|anna": PAID(5, 2026, 9) } }, contacts: { gulia: "079 111 22 33" }, ...extra,
});
const rinomina = async (p, i, nome) => { await editSub(p, "Netflix"); await names(p).nth(i).fill(nome); await p.click("#shSave"); };
const scelta = (p, testo) => p.locator(`#shBody button:text-is("${testo}")`);

blocco(6, "Rinomina: stessa persona o nuova?", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: gulia() });
  await rinomina(p, 0, "Giulia");
  L.check("6: con storico: l'app chiede 'Stessa persona?'", (await sheetOpen(p)) && (await scelta(p, "La stessa persona").count()) === 1 && (await scelta(p, "Una persona nuova").count()) === 1, await p.innerText("#shBody").catch(() => ""));
  if (await scelta(p, "La stessa persona").count()) {
    const h = [(await scelta(p, "La stessa persona").boundingBox()).height, (await scelta(p, "Una persona nuova").boundingBox()).height];
    L.check("6: i due pulsanti sono alti almeno 40 px", h.every((x) => x >= 40), h);
    L.eq("6: finché non si sceglie non si salva niente", (await L.S(p)).subs[0].members.map((m) => m.name), ["Gulia", "Anna"]);
    await p.click("#pannelloIndietro");
    L.eq("6: 'Indietro' torna al modulo con il nome scritto", await names(p).first().inputValue(), "Giulia");
    await p.click("#shSave"); await p.waitForTimeout(400);
    await scelta(p, "La stessa persona").click();
  }
  let st = await L.S(p);
  L.eq("6: stessa persona: foglio chiuso e nome salvato", [await sheetOpen(p), st.subs[0].members.map((m) => m.name)], [false, ["Giulia", "Anna"]]);
  L.eq("6: stessa persona: i pagamenti passano al nome nuovo", Object.keys(st.payments["2026-10"]).sort(), ["n|anna", "n|giulia"]);
  L.eq("6: stessa persona: il numero passa al nome nuovo", st.contacts, { giulia: "079 111 22 33" });
  L.check("6: stessa persona: anche lo storico dei prezzi usa il nome nuovo", !JSON.stringify(st.subs[0].history).includes("Gulia"), st.subs[0].history);
  await L.tab(p, "Questo mese"); let t = await L.txt(p);
  L.check("6: in Questo mese c'è una sola Giulia, con novembre arretrato", !/Gulia/.test(t) && (t.match(/Giulia/g) || []).length === 1 && /Giulia\s*1 mese arretrato · CHF 10\.45/.test(t), t);

  // il numero resta anche al vecchio nome se un altro abbonamento lo usa
  const due = gulia(); due.subs.push(SUB({ id: "s", name: "Spotify", total: 20, members: [{ name: "Gulia", share: 5 }], start: [2026, 11, 1] }));
  await L.seedAndReload(p, due); await rinomina(p, 0, "Giulia"); await p.waitForTimeout(400);
  if (await scelta(p, "La stessa persona").count()) await scelta(p, "La stessa persona").click();
  st = await L.S(p);
  L.eq("6: nome ancora usato altrove: il numero vale per entrambi", st.contacts, { gulia: "079 111 22 33", giulia: "079 111 22 33" });

  // con versioni di prezzo precedenti
  const storico = gulia(); storico.subs[0].history = [{ from: "0000-01", total: 17.9, members: [{ name: "Gulia", share: 8.95 }, { name: "Anna", share: 5 }] }, { from: "2026-12", total: 20.9, members: [{ name: "Gulia", share: 10.45 }, { name: "Anna", share: 5 }] }];
  await L.seedAndReload(p, storico); await rinomina(p, 0, "Giulia"); await p.waitForTimeout(400);
  if (await scelta(p, "La stessa persona").count()) await scelta(p, "La stessa persona").click();
  st = await L.S(p);
  L.eq("6: stessa persona: rinominata in tutte le versioni di prezzo, importi invariati", st.subs[0].history.map((h) => [h.from, h.members[0].name, h.members[0].share]), [["0000-01", "Giulia", 8.95], ["2026-12", "Giulia", 10.45]]);

  // persona nuova: come prima
  await L.seedAndReload(p, gulia()); await rinomina(p, 0, "Giulia"); await p.waitForTimeout(400);
  if (await scelta(p, "Una persona nuova").count()) await scelta(p, "Una persona nuova").click();
  st = await L.S(p);
  L.check("6: persona nuova: i mesi pagati restano al vecchio nome", !!st.payments["2026-10"]["n|gulia"] && !st.payments["2026-10"]["n|giulia"], st.payments);
  L.eq("6: persona nuova: il numero resta al vecchio nome, la nuova non lo eredita", st.contacts, { gulia: "079 111 22 33" });
  await L.tab(p, "Questo mese"); t = await L.txt(p);
  L.check("6: persona nuova: Gulia tiene l'arretrato di novembre", /Gulia\s*1 mese arretrato/.test(t) && /Giulia/.test(t), t);

  // nome già presente
  await L.seedAndReload(p, gulia()); await editSub(p, "Netflix");
  await p.locator('#shBody button[aria-label="Rimuovi persona"]').nth(1).click(); await names(p).first().fill("anna"); await p.click("#shSave");
  L.check("6: nome già presente nello stesso abbonamento: rifiutato", (await sheetOpen(p)) && /c'è già/.test(await toastText(p)) && (await scelta(p, "La stessa persona").count()) === 0, await toastText(p));
  L.eq("6: nome rifiutato: niente è cambiato", (await L.S(p)).subs[0].members.map((m) => m.name), ["Gulia", "Anna"]);
  await p.click("#shCancel");
  const ex = gulia(); ex.payments["2026-10"]["n|piero"] = PAID(3, 2026, 9);
  await L.seedAndReload(p, ex); await rinomina(p, 0, "Piero");
  L.check("6: nome di una persona che in questo abbonamento aveva già pagato: rifiutato", (await sheetOpen(p)) && /c'è già/.test(await toastText(p)), await toastText(p));
  await p.click("#shCancel");

  // senza storico non si chiede niente
  await L.seedAndReload(p, L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Gulia", share: 10 }], start: [2026, 11, 25] })], contacts: { gulia: "079 111 22 33" } }));
  await rinomina(p, 0, "Giulia");
  st = await L.S(p);
  L.eq("6: senza mesi pagati né arretrati: salva subito, come prima", [await sheetOpen(p), st.subs[0].members[0].name], [false, "Giulia"]);
  L.eq("6: correzione di un refuso senza storico: il numero segue il nome", st.contacts.giulia, "079 111 22 33");

  // il nome nuovo è già di un'altra persona: si dice prima di salvare
  const M = "+41791111111", N = "+41792222222";
  const coppia = (o = {}) => L.base({
    subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: o.start || [2026, 9, 1] }),
      SUB({ id: "s", name: "Spotify", total: 20, members: [{ name: "Luca", share: 5 }], start: [2026, 11, 1] })],
    contacts: o.contacts || { marco: M, luca: N },
  });
  const corpo = () => p.innerText("#shBody").catch(() => "");
  const titolo = () => p.innerText("#shTitle");
  const tocca = async (testo) => { await p.waitForTimeout(400); if (await scelta(p, testo).count()) await scelta(p, testo).click(); await p.waitForTimeout(400); };

  // stessa persona
  await L.seedAndReload(p, coppia()); await rinomina(p, 0, "Luca"); await p.waitForTimeout(400);
  L.check("6u: la domanda non promette il numero di Marco quando Luca ha il suo", !/numero passano/.test(await corpo()) && /arretrati passano a Luca/.test(await corpo()), await corpo());
  await tocca("La stessa persona");
  t = await corpo();
  L.check("6u: stessa persona: avviso che Luca c'è già in Spotify, con il suo numero", (await sheetOpen(p)) && /Luca c'è già in Spotify: diventano una persona sola\./.test(t) && t.includes(`Si usa il numero di Luca: ${N}.`) && t.includes(`Il numero di Marco (${M}) resta salvato`) && /Mesi pagati e arretrati di Marco in questo abbonamento passano a Luca\./.test(t), t);
  L.eq("6u: con l'avviso aperto non è ancora salvato niente", [(await L.S(p)).subs[0].members[0].name, (await L.S(p)).contacts], ["Marco", { marco: M, luca: N }]);
  const alti = await p.evaluate(() => [...document.querySelectorAll("#shBody button")].map((b) => b.getBoundingClientRect().height));
  L.check("6u: tutti i pulsanti dell'avviso sono alti almeno 40 px", alti.length >= 3 && alti.every((h) => h >= 40), alti);
  if (await scelta(p, "Cambia nome").count()) {
    await tocca("Cambia nome");
    L.eq("6u: 'Cambia nome' torna al modulo senza salvare", [await sheetOpen(p), await names(p).first().inputValue(), (await L.S(p)).subs[0].members[0].name], [true, "Luca", "Marco"]);
    await p.click("#shSave"); await p.waitForTimeout(400);
    L.check("6u: dopo essere tornati indietro la domanda si rifà", (await scelta(p, "La stessa persona").count()) === 1, await corpo());
    await tocca("La stessa persona");
    await p.click("#pannelloIndietro"); await p.waitForTimeout(400); await p.click("#shSave"); await p.waitForTimeout(400);
    L.check("6u: anche dopo '‹ Indietro' la domanda si rifà", (await scelta(p, "La stessa persona").count()) === 1, await corpo());
    await tocca("La stessa persona");
  }
  await tocca("Continua");
  st = await L.S(p);
  L.eq("6u: confermato: salvato, nessun numero cancellato", [await sheetOpen(p), st.subs[0].members[0].name, st.contacts], [false, "Luca", { marco: M, luca: N }]);

  // persona nuova: entra comunque nel Luca che c'è già
  await L.seedAndReload(p, coppia()); await rinomina(p, 0, "Luca"); await tocca("Una persona nuova");
  t = await corpo();
  L.check("6u: persona nuova: stesso avviso, e dice che i mesi passati restano a Marco", /Luca c'è già in Spotify/.test(t) && /I mesi passati restano a Marco\./.test(t) && t.includes(`Si usa il numero di Luca: ${N}.`), t);
  await tocca("Continua");
  st = await L.S(p);
  L.eq("6u: persona nuova confermata: numeri invariati", [await sheetOpen(p), st.contacts], [false, { marco: M, luca: N }]);
  L.check("6u: persona nuova: l'arretrato resta a Marco", await p.evaluate(() => arrearsBefore(2026, 11).has("marco") && !arrearsBefore(2026, 11).has("luca")));

  // senza storico: nessuna domanda, ma l'avviso sì
  await L.seedAndReload(p, coppia({ start: [2026, 11, 25] })); await rinomina(p, 0, "Luca"); await p.waitForTimeout(400);
  t = await corpo();
  L.check("6u: senza storico: avviso comunque, senza domanda", (await sheetOpen(p)) && (await titolo()) === "Nome già usato" && /Luca c'è già in Spotify/.test(t) && !/mesi passati/i.test(t), t);
  await tocca("Continua");
  L.eq("6u: senza storico confermato: numeri invariati", (await L.S(p)).contacts, { marco: M, luca: N });

  // l'altro Luca non ha un numero: il testo dice quello che succede davvero
  await L.seedAndReload(p, coppia({ contacts: { marco: M } })); await rinomina(p, 0, "Luca"); await tocca("La stessa persona");
  L.check("6u: Luca senza numero, stessa persona: 'Luca prende il numero di Marco'", (await corpo()).includes(`Luca prende il numero di Marco: ${M}.`), await corpo());
  await tocca("Continua");
  L.eq("6u: il numero è passato a Luca", (await L.S(p)).contacts, { luca: M });
  await L.seedAndReload(p, coppia({ contacts: { marco: M } })); await rinomina(p, 0, "Luca"); await tocca("Una persona nuova");
  L.check("6u: Luca senza numero, persona nuova: 'Luca resta senza numero'", /Luca resta senza numero\./.test(await corpo()), await corpo());
  await tocca("Continua");
  L.eq("6u: persona nuova: il numero di Marco non passa", (await L.S(p)).contacts, { marco: M });
  await L.seedAndReload(p, coppia({ start: [2026, 11, 25], contacts: { marco: M } })); await rinomina(p, 0, "Luca"); await p.waitForTimeout(400);
  L.check("6u: Luca senza numero, senza storico: avviso che prende il numero di Marco", (await corpo()).includes(`Luca prende il numero di Marco: ${M}.`), await corpo());

  // solo un numero salvato con quel nome (nessun altro abbonamento)
  const orfano = coppia(); orfano.subs.pop();
  await L.seedAndReload(p, orfano); await rinomina(p, 0, "Luca"); await tocca("La stessa persona");
  L.check("6u: numero già salvato con quel nome: avviso", /C'è già un numero salvato per Luca\./.test(await corpo()) && !/Spotify/.test(await corpo()), await corpo());
  await tocca("Continua");
  L.eq("6u: numeri diversi: restano tutti e due", (await L.S(p)).contacts, { marco: M, luca: N });

  // senza storico, nome di una riga appena tolta dallo stesso abbonamento: qui il numero non si copia, e il testo deve dirlo
  const tolta = coppia({ start: [2026, 11, 25], contacts: { marco: M } }); tolta.subs.pop(); tolta.subs[0].members.push({ name: "Luca", share: 5 });
  await L.seedAndReload(p, tolta); await editSub(p, "Netflix");
  await p.locator('#shBody button[aria-label="Rimuovi persona"]').nth(1).click(); await names(p).first().fill("Luca"); await p.click("#shSave"); await p.waitForTimeout(400);
  L.check("6u: nome di una riga tolta qui: 'Luca resta senza numero'", /Luca c'è già in Netflix/.test(await corpo()) && /Luca resta senza numero\./.test(await corpo()), await corpo());
  await tocca("Continua");
  L.eq("6u: e infatti il numero di Marco non passa", (await L.S(p)).contacts, { marco: M });

  // senza storico ma il vecchio nome è anche in un altro abbonamento: è un'altra persona, il numero resta suo
  const altrove = coppia({ start: [2026, 11, 25], contacts: { marco: M } });
  altrove.subs[1].members = [{ name: "Marco", share: 5 }]; altrove.subs.push(SUB({ id: "d", name: "Disney+", total: 12, members: [{ name: "Luca", share: 6 }], start: [2026, 11, 1] }));
  await L.seedAndReload(p, altrove); await rinomina(p, 0, "Sara"); await p.waitForTimeout(400);
  L.eq("6u: senza storico, vecchio nome usato altrove: il nome nuovo non prende il numero", [await sheetOpen(p), (await L.S(p)).subs[0].members[0].name, (await L.S(p)).contacts], [false, "Sara", { marco: M }]);
  await L.seedAndReload(p, altrove); await rinomina(p, 0, "Luca"); await p.waitForTimeout(400);
  L.check("6u: idem verso un nome già usato: l'avviso dice 'Luca resta senza numero'", /Luca resta senza numero\./.test(await corpo()) && !/prende il numero/.test(await corpo()), await corpo());
  await tocca("Continua");
  L.eq("6u: e il numero resta solo a Marco", (await L.S(p)).contacts, { marco: M });

  // stesso numero scritto in due modi e nessun altro abbonamento: niente da dire
  const stesso = coppia({ contacts: { marco: "079 111 11 11", luca: M } }); stesso.subs.pop();
  await L.seedAndReload(p, stesso); await rinomina(p, 0, "Luca"); await tocca("La stessa persona");
  L.eq("6u: stesso numero: salva senza avvisi", [await sheetOpen(p), (await L.S(p)).contacts], [false, { luca: M }]);
  L.check("6: nessun errore in console", p.errors.length === 0, p.errors);
});

// ---------------------------------------------------------------- 7. abbonamento futuro
blocco(7, "Abbonamento che deve ancora iniziare", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: [2026, 0, 1] }),
    SUB({ id: "f", name: "Dazn", total: 30, members: [{ name: "Ugo", share: 10 }], start: [2027, 2, 1] }),
    SUB({ id: "g", name: "Sky", total: 9, members: [], start: [2027, 2, 8] })] }) });
  await L.tab(p, "Abbonamenti"); let t = await L.txt(p);
  L.check("7: 'La tua parte' conta solo gli abbonamenti iniziati", /La tua parte ≈ CHF 10\.00 al mese/.test(t), t);
  L.check("7: nell'elenco 'dal 1 marzo 2027'", /dal 1 marzo 2027/.test(t), t);
  L.check("7: con il giorno 8 si scrive \"dall'8 marzo\"", /dall'8 marzo 2027/.test(t), t);
  await L.tab(p, "Statistiche"); t = (await L.txt(p)).replace(/\n/g, " ");
  L.check("7: statistiche: la tua parte CHF 10.00 al mese e 120.00 all'anno", /CHF 10\.00 al mese/.test(t) && /CHF 120\.00 all'anno/.test(t) && /risparmi CHF 120\.00/.test(t), t);
});

// ---------------------------------------------------------------- 8. ultimo backup
blocco(8, "'Ultimo backup' solo a file salvato", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: ricco() });
  const condividi = (esito) => p.evaluate((esito) => { navigator.canShare = () => true; navigator.share = () => (esito ? Promise.resolve() : Promise.reject(new DOMException("annullato", "AbortError"))); }, esito);
  await condividi(false); await L.tab(p, "Impostazioni"); await p.click("text=Esporta backup"); await p.waitForTimeout(200);
  L.eq("8: web, condivisione annullata: nessuna data di backup", (await L.S(p)).settings.lastBackup, undefined);
  await condividi(true); await p.click("text=Esporta backup"); await p.waitForTimeout(200);
  L.check("8: web, file salvato: data scritta", !!(await L.S(p)).settings.lastBackup);
  L.check("8: web, file salvato: 'Ultimo backup' si vede subito", /Ultimo backup: .*25 dicembre 2026/.test(await L.txt(p)), await L.txt(p));

  // Android: la data arriva con la risposta del salvataggio
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block" });
  const a = await ctx.newPage();
  await a.addInitScript((d) => { window.__files = []; window.Android = { loadData: () => d, saveData: () => {}, saveFile: (n) => window.__files.push(n), scheduleAll: () => {}, takePending: () => "[]" }; }, JSON.stringify(ricco()));
  await a.goto(url); await L.enter(a); await L.tab(a, "Impostazioni");
  const last = () => a.evaluate(() => S.settings.lastBackup || null);
  await a.click("text=Esporta backup"); await a.waitForTimeout(100);
  L.eq("8: Android, selettore ancora aperto: nessuna data", await last(), null);
  await a.evaluate(() => window.onFileSaved(false));
  L.eq("8: Android, salvataggio annullato: nessuna data", await last(), null);
  await a.click("text=Esporta pagamenti per Excel (CSV)"); await a.evaluate(() => window.onFileSaved(true));
  L.eq("8: Android, salvare il CSV non conta come backup", await last(), null);
  await a.click("text=Esporta backup"); await a.evaluate(() => window.onFileSaved(true));
  L.check("8: Android, file salvato: data scritta e mostrata subito", !!(await last()) && /Ultimo backup:/.test(await L.txt(a)), await L.txt(a));
  await ctx.close();
});

// ---------------------------------------------------------------- 9. data scritta a tastiera
blocco(9, "'Dal giorno' scritto a tastiera", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base() });
  await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Netflix"); await p.fill('input[aria-label="Costo"]', "20"); await names(p).first().fill("Marco"); await quotas(p).first().fill("10");
  await p.focus("#fStart");
  // il campo data di Chromium di prova va per mese, giorno, anno; una cifra alla volta
  for (const c of "09") await p.keyboard.type(c);
  L.eq("9: dopo il primo pezzo il fuoco resta nel campo", await p.evaluate(() => document.activeElement.id), "fStart");
  for (const c of "152026") await p.keyboard.type(c);
  L.eq("9: scrivendo mese e anno il fuoco resta e la data è giusta", [await p.evaluate(() => document.activeElement.id), await p.inputValue("#fStart")], ["fStart", "2026-09-15"]);
  L.check("9: le righe sotto seguono la data scritta", /I 3 mesi passati sono già stati pagati/.test(await p.innerText("#shBody")) && /L'addebito è il 15 di ogni mese/.test(await p.innerText("#shBody")), await p.innerText("#shBody"));
  // anno assurdo
  await p.fill("#fStart", "1902-06-15"); await p.dispatchEvent("#fStart", "change");
  L.check("9: 1902 non cambia le righe sotto", /I 3 mesi passati/.test(await p.innerText("#shBody")), await p.innerText("#shBody"));
  await p.click("#shSave");
  L.check("9: con l'anno 1902 non si salva e si dice perché", (await sheetOpen(p)) && ((await L.S(p))?.subs?.length || 0) === 0 && /2000/.test(await toastText(p)), await toastText(p));
  await p.fill("#fStart", "2032-01-01"); await p.dispatchEvent("#fStart", "change"); await p.click("#shSave");
  L.check("9: oltre cinque anni da oggi non si salva", ((await L.S(p))?.subs?.length || 0) === 0 && (await sheetOpen(p)));
  L.eq("9: limiti anche sul selettore di data", [await p.getAttribute("#fStart", "min"), await p.getAttribute("#fStart", "max")], ["2000-01-01", "2031-12-31"]);
  await p.fill("#fStart", "2026-10-01"); await p.dispatchEvent("#fStart", "change"); await p.click("#shSave");
  L.eq("9: con una data buona si salva", (await L.S(p)).subs.map((s) => s.startDay), ["2026-10-01"]);
  // fine prova
  await p.click('button[aria-label="Nuovo abbonamento"]'); await p.check("#swTrial"); await p.focus("#trialEnd");
  for (const c of "02152027") await p.keyboard.type(c);
  L.eq("9: fine prova scritta a tastiera", [await p.evaluate(() => document.activeElement.id), await p.inputValue("#trialEnd")], ["trialEnd", "2027-02-15"]);
  L.check("9: il riassunto segue la fine prova", /15 febbraio 2027/.test(await p.innerText("#shBody")));
  await p.click("#shCancel");
  // fine del promemoria
  await L.tab(p, "Promemoria"); await p.click('button[aria-label="Nuovo promemoria"]'); await p.click('#shBody .seg button:text-is("In una data")'); await p.focus("#endDate");
  for (const c of "08152027") await p.keyboard.type(c);
  L.eq("9: fine del promemoria scritta a tastiera", [await p.evaluate(() => document.activeElement.id), await p.inputValue("#endDate")], ["endDate", "2027-08-15"]);
  L.check("9: nessun errore in console", p.errors.length === 0, p.errors);
});

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  for (const x of blocchi) {
    if (solo.length && !solo.includes(String(x.n))) continue;
    console.log(`-- ${x.n}. ${x.nome}`);
    try { await x.fn(b, url); } catch (e) { L.check(`${x.n}: la prova è arrivata in fondo`, false, e.message.split("\n")[0]); }
  }
  await b.close(); srv.close(); L.summary("20 correzioni 1A");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
