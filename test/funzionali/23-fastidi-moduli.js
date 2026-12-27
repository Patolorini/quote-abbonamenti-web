// I piccoli fastidi 4.0.5, moduli e soldi (agenti/19-advisor-miglioramenti.md lotto 2, righe 16-22 e 24; passi in agenti/16-check-uso.md).
// Uso: node test/funzionali/23-fastidi-moduli.js [numero del blocco…]  (senza numeri: tutti)
const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const ISO = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const SUB = (o) => L.sub({ startDay: o.start ? ISO(...o.start) : undefined, createdAt: o.start ? D(...o.start, 12) : D(2026, 0, 1), ...o });
const REM = (o) => ({ id: "r", day: 1, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 0, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true, ...o });
const PAID = (a, y = 2026, m = 0) => ({ on: D(y, m, 3), amount: a });
const OGGI = "2026-12-25T10:00:00";
const solo = process.argv.slice(2);
const blocchi = [];
const blocco = (n, nome, fn) => blocchi.push({ n, nome, fn });

const toastText = (p) => p.evaluate(() => (document.getElementById("toast").hidden ? "" : document.getElementById("toast").textContent));
const sheetOpen = (p) => p.locator("#sheet").isVisible();
const names = (p) => p.locator('#shBody input[aria-label="Nome persona"]');
const editSub = async (p, name) => { await L.tab(p, "Abbonamenti"); await p.click(`#view .row.tap:has-text("${name}")`); };
const newSub = async (p) => { await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"], #view .empty .btn:not(.ghost)'); };
const newRem = async (p) => { await L.tab(p, "Promemoria"); await p.click('button[aria-label="Nuovo promemoria"]'); };
const editRem = async (p, label) => { await L.tab(p, "Promemoria"); await p.click(`#view .row .grow.tap:has-text("${label}")`); };
/** Chiude il foglio comunque sia (per le prove che non parlano di "Annulla"). */
const chiudi = async (p) => { await p.evaluate(() => { if (!document.getElementById("sheet").hidden) closeSheet(); }); };
/** Il riepilogo "Rinnovo e disdetta" del modulo abbonamento. */
const riepilogo = (p) => p.locator("#shBody .secfoot").filter({ hasText: /Prossimo rinnovo|La prova finisce/ }).first().innerText();

// ---------------------------------------------------------------- 16. termine di disdetta passato
blocco(16, "Termine di disdetta passato", async (b, url) => {
  const annuale = (id, name, notice) => SUB({ id, name, total: 120, cycle: 12, renewal: 1, billingDay: 10, notice, renewalAlert: true, alertDays: 3, start: [2026, 0, 10] });
  const p = await L.open(b, url, { time: OGGI, seed: L.base({ subs: [
    annuale("a", "Passato", 60), annuale("b", "Futuro", 14), annuale("c", "Proprio oggi", 16),
    SUB({ id: "m", name: "Mensile", billingDay: 25, renewalAlert: true, alertDays: 3, start: [2026, 0, 25] }),
    SUB({ id: "t", name: "In prova", billingDay: 1, trialEnd: D(2026, 11, 26, 12), alertDays: 3, start: [2026, 11, 1] }),
  ] }) });
  const apri = async (n) => { await chiudi(p); await editSub(p, n); return riepilogo(p); };

  let t = await apri("Passato");
  L.check("16: il prossimo rinnovo resta il 10 gennaio 2027", /Prossimo rinnovo: \S+ 10 gennaio 2027\./.test(t), t);
  L.check("16: dice che il termine (11 novembre 2026) è passato", /Il termine per disdirlo era \S+ 11 novembre 2026: è passato\./.test(t), t);
  L.check("16: dà il termine del rinnovo successivo ancora disdicibile", /Per il rinnovo di \S+ 10 gennaio 2028: entro \S+ 11 novembre 2027\./.test(t), t);
  L.check("16: 'Ti avviso' con la data futura (8 novembre 2027)", /Ti avviso \S+ 8 novembre 2027\./.test(t), t);
  L.check("16: nessun 'Per disdire: entro' una data passata", !/entro \S+ 11 novembre 2026/.test(t), t);

  t = await apri("Futuro");
  L.check("16: termine non passato: come prima", /Per disdire: entro \S+ 27 dicembre 2026\./.test(t) && !/passato/.test(t), t);
  L.check("16: l'avviso sarebbe il 24 dicembre (passato): niente 'Ti avviso'", !/Ti avviso/.test(t), t);

  t = await apri("Proprio oggi");
  L.check("16: termine oggi: non è passato", /Per disdire: entro \S+ 25 dicembre 2026\./.test(t) && !/passato/.test(t), t);

  t = await apri("Mensile");
  L.check("16: mensile che si rinnova oggi: ieri è passato, si propone gennaio", /era \S+ 24 dicembre 2026: è passato\. Per il rinnovo di \S+ 25 gennaio 2027: entro \S+ 24 gennaio 2027\./.test(t), t);

  t = await apri("In prova");
  L.check("16: prova che finisce domani: niente 'Ti avviso' con una data passata", /La prova finisce/.test(t) && !/Ti avviso/.test(t), t);

  // preavviso più lungo del periodo: si salta più di un rinnovo, finché il termine è ancora da venire
  await chiudi(p);
  await p.evaluate(() => { Object.assign(S.subs.find((s) => s.id === "m"), { notice: 90 }); save(); render(); });
  t = await apri("Mensile");
  L.check("16: mensile con 3 mesi di preavviso: il primo rinnovo ancora disdicibile è il 25 marzo 2027", /Per il rinnovo di \S+ 25 marzo 2027: entro \S+ 25 dicembre 2026\./.test(t), t);
  await chiudi(p);
  L.eq("16: nessun errore in pagina", p.errors, []);

  // la data scritta in "Ti avviso" è quella di una notifica programmata davvero
  const R = (id, o) => SUB({ id, name: id, total: 30, billingDay: 25, renewalAlert: true, alertDays: 3, start: [2026, 0, 25], ...o });
  const q = await L.open(b, url, { time: "2026-12-29T10:00:00", seed: L.base({ subs: [
    R("mese0"), R("mese30", { notice: 30 }), R("mese60", { notice: 60 }), R("mese90", { notice: 90 }), R("avvisoPassato", { notice: 60, alertDays: 30 }),
    R("tre90", { cycle: 3, renewal: 1, billingDay: 10, notice: 90 }), R("tre60", { cycle: 3, renewal: 2, notice: 60 }),
    R("anno90", { cycle: 12, renewal: 1, billingDay: 10, notice: 90 }), R("anno30", { cycle: 12, renewal: 1, billingDay: 10, notice: 30 }),
  ] }) });
  const programmate = (id) => q.evaluate((id) => buildSchedule().filter((x) => x.sid === id).map((x) => ({ at: x.at, giorno: fmtDate(new Date(x.at)), title: x.title, body: x.body })), id);
  for (const id of ["mese0", "mese30", "mese60", "mese90", "tre90", "tre60", "anno90", "anno30"]) {
    await chiudi(q); await editSub(q, id);
    const testo = await riepilogo(q), m = /Ti avviso (.+?)\.(?:$|\s)/.exec(testo), voci = await programmate(id);
    L.check(`16 ${id}: il modulo dice "Ti avviso"`, !!m, testo);
    L.check(`16 ${id}: la data di "Ti avviso" è in buildSchedule()`, !!m && voci.some((v) => v.giorno === m[1]), { testo, voci: voci.map((v) => v.giorno) });
  }
  await chiudi(q);
  L.eq("16: avviso del rinnovo disdicibile già passato: si programma quello del rinnovo dopo (25 aprile, avviso 25 gennaio)", (await programmate("avvisoPassato")).map((v) => v.giorno), ["lunedì 25 gennaio 2027"]);
  L.eq("16: le notifiche che c'erano restano com'erano (mensile senza preavviso: i prossimi due rinnovi)", (await programmate("mese0")).map((v) => v.giorno), ["giovedì 21 gennaio 2027", "domenica 21 febbraio 2027"]);
  L.eq("16: preavviso 30 giorni: solo l'avviso che c'era, nessuno in più", (await programmate("mese30")).map((v) => v.giorno), ["sabato 23 gennaio 2027"]);
  const tutte = await q.evaluate(() => buildSchedule().map((x) => `${x.sid}|${x.at}`));
  L.eq("16: nessun doppione", tutte.length, new Set(tutte).size);
  L.eq("16: nessun errore in pagina (programmazione)", q.errors, []);
});

// ---------------------------------------------------------------- 17. etichetta della data di fine
blocco(17, "Etichetta 'Ultimo avviso entro il'", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base({ subs: [SUB({ id: "n", name: "Netflix" })] }) });
  await newRem(p); await p.click('#shBody button:text-is("In una data")');
  L.eq("17: etichetta del campo data", await p.locator('#shBody label[for="endDate"]').innerText(), "Ultimo avviso entro il");
  L.check("17: la vecchia etichetta non c'è più", !/L'abbonamento scade il/.test(await L.txt(p, "#shBody")));
});

// ---------------------------------------------------------------- 18. promemoria senza avvisi futuri
blocco(18, "Promemoria senza avvisi futuri: non si salva", async (b, url) => {
  const FRASE = "Con questa data non arriva nessun avviso: scegline una più avanti.";
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }] })], reminders: [
    REM({ id: "vivo", label: "Vivo" }),
    REM({ id: "finito", label: "Finito", endMode: "data", endDate: D(2026, 5, 30) }),
    REM({ id: "volte", label: "A volte", endMode: "dopo", endCount: 3 }),
  ] });
  const p = await L.open(b, url, { time: OGGI, seed });
  const fine = async (v) => { await p.click('#shBody button:text-is("In una data")'); await p.fill("#endDate", v); await p.dispatchEvent("#endDate", "change"); };
  const prova = async (nome) => {
    await p.evaluate(() => { document.getElementById("toast").hidden = true; });
    await p.click("#shSave"); await p.waitForTimeout(100);
    L.check(`18: ${nome}: il foglio resta aperto`, await sheetOpen(p));
    L.eq(`18: ${nome}: messaggio`, await toastText(p), FRASE);
  };

  await newRem(p); await fine("2026-10-31"); await prova("nuovo con fine 31.10.2026");
  L.eq("18: nuovo: non salvato", (await L.S(p)).reminders.length, 3);
  await fine("2027-03-01"); await p.click("#shSave");
  L.eq("18: nuovo con fine futura: salvato", [await sheetOpen(p), (await L.S(p)).reminders.length], [false, 4]);

  // solo una volta, in un giorno già passato
  await newRem(p); await p.click('#shBody button:text-is("Solo una volta")');
  await p.evaluate(() => { document.getElementById("toast").hidden = true; });
  await p.click('#shBody .calhead button >> nth=0'); await p.click('#shBody .cal button.d >> nth=0'); await prova("solo una volta, data passata");
  L.eq("18: solo una volta: non salvato", (await L.S(p)).reminders.length, 4);
  await chiudi(p);

  const prima = (await L.S(p)).reminders;
  await editRem(p, "Vivo"); await fine("2026-10-31"); await prova("modificato che aveva ancora avvisi");
  L.eq("18: modificato: dati invariati", (await L.S(p)).reminders, prima);
  await chiudi(p);

  for (const n of ["Finito", "A volte"]) {
    await editRem(p, n);
    await p.fill('#shBody input[aria-label="Titolo"]', n + " 2"); await p.click("#shSave");
    L.eq(`18: già terminato (${n}): si può ancora modificare`, [await sheetOpen(p), (await L.S(p)).reminders.some((r) => r.label === n + " 2")], [false, true]);
  }
  L.eq("18: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 19. "Segna tutto pagato" con Annulla
blocco(19, "Segna tutto pagato: Annulla", async (b, url) => {
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 30, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 10 }], start: [2026, 9, 1] })],
    payments: { "2026-10": { "n|marco": PAID(10, 2026, 9) } } });
  const p = await L.open(b, url, { time: OGGI, seed });
  const undoBtn = p.locator('#toast button:has-text("Annulla")');
  const prima = (await L.S(p)).payments;
  const tutto = () => p.click("#view >> text=Segna tutto pagato >> nth=0"); // la prima persona (Giulia o Marco)

  await tutto();
  const dopo = (await L.S(p)).payments;
  L.check("19: le quote sono segnate", JSON.stringify(dopo) !== JSON.stringify(prima), dopo);
  L.check("19: il messaggio dice chi ha pagato", /ha pagato tutto/.test(await toastText(p)), await toastText(p));
  L.check("19: c'è Annulla", (await undoBtn.count()) === 1, await toastText(p));
  if (!(await undoBtn.count())) return;
  await p.waitForTimeout(3000);
  L.check("19: Annulla è ancora lì dopo 3 s", await undoBtn.isVisible());
  await undoBtn.click();
  L.eq("19: Annulla rimette com'era (resta il pagamento di ottobre)", (await L.S(p)).payments, prima);

  // dopo 8 secondi non c'è più
  await tutto(); await p.clock.runFor(8200);
  L.check("19: dopo 8 s Annulla non c'è più", (await undoBtn.count()) === 0);

  // se nel frattempo è cambiato altro, non si sovrascrive
  await L.seedAndReload(p, seed);
  await tutto();
  await p.locator('#view .ck[aria-checked="false"]').first().click();
  const conAltro = (await L.S(p)).payments;
  if (await undoBtn.count()) await undoBtn.click();
  L.eq("19: dopo un'altra spunta Annulla non sovrascrive", (await L.S(p)).payments, conAltro);
  L.eq("19: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 20. numeri di telefono
blocco(20, "Numeri di telefono", async (b, url) => {
  const NON = "Numero non valido: controlla le cifre e il prefisso (es. +39)";
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }] })] });
  const p = await L.open(b, url, { time: OGGI, seed });
  const casi = await p.evaluate(() => ["79 123 45 67", "74 123 45 67", "751234567", "(0)79 123 45 67", "73 123 45 67", "44 123 45 67", "079 123 45 67", "+41 (0)79 123 45 67", "0041 79 123 45 67", "079/123.45.67", "+39 333 123 4567", "791234567890"].map(intlDigits));
  L.eq("20: cellulari svizzeri senza zero (74-79) e le altre forme", casi, ["41791234567", "41741234567", "41751234567", "41791234567", "", "", "41791234567", "41791234567", "41791234567", "41791234567", "393331234567", "791234567890"]);

  const altri = await p.evaluate(() => ["+41 079 123 45 67", "0041 079 123 45 67", "(+41) 079 123 45 67", "+41 ( 0 ) 79 123 45 67", "41 079 123 45 67", "+39 06 1234 5678", "(+45) 12 34 56 78", "079\u200b 123 45 67", "079 123 45", "079 123 45 6", "079 123 45 678", "+41 79 123 45 6"].map(intlDigits));
  L.eq("20: zero di troppo dopo 41 (solo Svizzera), '(+45)', spazio a larghezza zero; in Svizzera 9 cifre esatte", altri,
    ["41791234567", "41791234567", "41791234567", "41791234567", "41791234567", "390612345678", "4512345678", "41791234567", "", "", "", ""]);

  const salva = (v) => p.evaluate((v) => { S.contacts = { marco: "vecchio" }; savePhone("marco", v, false); return [S.contacts.marco, document.getElementById("toast").textContent]; }, v);
  for (const v of ["abc", "123", "79 123", "333 1234567", "347 1234567", "0151 23456789", "079 123 45 67 ciao", "Marco", "079#123", "+41 79", "tel. 079 123 45 67", "079 123 45", "079 123 45 6", "079 123 45 678", "+41 79 123 45 6", "079, 123 45 67"]) L.eq(`20: "${v}" rifiutato`, await salva(v), ["vecchio", NON]);
  for (const v of ["079 123 45 67", "+41 (0)79 123 45 67", "0041 79 123 45 67", "079/123.45.67", "079-123-45-67", "+41.79.123.45.67", "+1 (555) 123-4567", "+39 333 123 4567", "0039 333 1234567", "044 123 45 67", "79 123 45 67", "(0)79 123 45 67",
    "‪+41 79 123 45 67‬", "079 123 45 67", "079‑123‑45‑67", "079 – 123 45 67",
    "+41 079 123 45 67", "0041 079 123 45 67", "(+41) 079 123 45 67", "+41 ( 0 ) 79 123 45 67", "(+45) 12 34 56 78", "+39 06 1234 5678", "079\u200b123\u200b45\u200b67", "079 123 45 67,", "079 123 45 67.", "+41 79 123 45 67, "])
    L.eq(`20: ${JSON.stringify(v)} accettato`, await salva(v), [v.trim(), "Numero salvato"]);
  L.eq("20: due numeri insieme: il messaggio di prima", await salva("079 123 45 67 078 123 45 67"), ["vecchio", "Numero non valido: scrivi un solo numero"]);

  // dal campo in Questo mese e nelle Impostazioni
  await L.seedAndReload(p, seed);
  const inp = p.locator("#ph-marco");
  await inp.fill("abc"); await inp.dispatchEvent("change");
  L.eq("20: Questo mese: 'abc' non salvato, resta nel campo", [(await L.S(p)).contacts, await p.inputValue("#ph-marco"), await toastText(p)], [{}, "abc", NON]);
  await p.locator("#ph-marco").fill("79 123 45 67"); await p.locator("#ph-marco").dispatchEvent("change");
  L.eq("20: Questo mese: cellulare senza zero salvato come scritto", (await L.S(p)).contacts, { marco: "79 123 45 67" });
  const urls = [];
  await p.exposeFunction("__url", (u) => urls.push(u));
  await p.evaluate(() => { window.openUrl = (u) => window.__url(u); });
  await p.click('#view button.act:has-text("WhatsApp")'); await p.waitForTimeout(100);
  L.check("20: WhatsApp va a +41", urls[0] && urls[0].startsWith("https://wa.me/41791234567?text="), urls);
  await L.tab(p, "Impostazioni"); await p.click("#phonesBtn");
  await p.fill("#phs-marco", "123"); await p.dispatchEvent("#phs-marco", "change");
  L.eq("20: Impostazioni: '123' rifiutato: resta scritto, salvato il numero di prima", [(await L.S(p)).contacts.marco, await p.inputValue("#phs-marco"), await toastText(p)], ["79 123 45 67", "123", NON]);
  await p.fill("#phs-marco", ""); await p.dispatchEvent("#phs-marco", "change");
  L.eq("20: svuotare il campo toglie il numero come prima", (await L.S(p)).contacts, {});

  // il testo rifiutato resta nel campo da correggere: non si salva, non passa ad altri, si butta quando si lascia la schermata
  const due = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 30, members: [{ name: "Luca", share: 10 }, { name: "Marco", share: 10 }] })] });
  const BAD = "347 1234567", DE = "0151 23456789";
  const scrivi = async (sel, v) => { await p.fill(sel, v); await p.dispatchEvent(sel, "change"); };
  const campi = (pre) => p.evaluate((pre) => ["luca", "marco"].map((k) => { const e = document.getElementById(`${pre}-${k}`); return e ? e.value : "(senza campo)"; }), pre);
  const scritto = () => p.evaluate(() => Object.values(localStorage).join("\n") + JSON.stringify(S));
  const backup = () => p.evaluate(async () => { const vero = window.saveFile; let c = ""; window.saveFile = async (n, t, x) => { c = x; return false; }; await exportBackup(); window.saveFile = vero; return c; });

  await L.seedAndReload(p, due);
  await scrivi("#ph-marco", BAD);
  L.eq("20: Questo mese: numero senza prefisso: resta scritto, con il messaggio", [await campi("ph"), await toastText(p)], [["", BAD], NON]);
  L.check("20: …non è salvato né finisce nel backup", !(await scritto()).includes(BAD) && !(await backup()).includes(BAD));
  await p.click('#view [role="checkbox"][aria-label^="Luca"]');
  L.eq("20: …spuntando un altro resta nel campo di Marco, non in quello di Luca", await campi("ph"), ["", BAD]);
  await p.click('#view [role="checkbox"][aria-label^="Luca"]');
  await p.evaluate(() => window.onAppResume(0));
  L.eq("20: …tornando nell'app (per cercare il prefisso) c'è ancora", await campi("ph"), ["", BAD]);
  await scrivi("#ph-luca", DE);
  L.eq("20: due persone, ognuna il suo testo", await campi("ph"), [DE, BAD]);
  await scrivi("#ph-luca", "+49 151 23456789");
  L.eq("20: salvato l'altro numero, il testo di Marco resta", [(await L.S(p)).contacts, await p.inputValue("#ph-marco")], [{ luca: "+49 151 23456789" }, BAD]);
  await p.fill("#ph-marco", "+39 34"); await p.evaluate(() => render());
  L.eq("20: …anche la correzione a metà resta se la pagina si ridisegna", await p.inputValue("#ph-marco"), "+39 34");
  await L.tab(p, "Impostazioni"); await p.click("#phonesBtn");
  L.eq("20: cambiata scheda: in Impostazioni il campo di Marco è vuoto", await p.inputValue("#phs-marco"), "");
  await L.tab(p, "Questo mese");
  L.eq("20: …e tornando in Questo mese il testo rifiutato non c'è più", await p.inputValue("#ph-marco"), "");
  await scrivi("#ph-marco", BAD);
  await p.click('button[aria-label="Mese successivo"]');
  L.eq("20: cambiato mese: campo vuoto", await p.inputValue("#ph-marco"), "");
  await p.click('button[aria-label="Mese precedente"]');
  await scrivi("#ph-marco", "079 123 45 67 078 123 45 67");
  L.eq("20: due numeri insieme: restano scritti da separare", [await p.inputValue("#ph-marco"), await toastText(p)], ["079 123 45 67 078 123 45 67", "Numero non valido: scrivi un solo numero"]);
  await scrivi("#ph-marco", "+39 " + BAD);
  L.eq("20: corretto con il prefisso: salvato", [(await L.S(p)).contacts.marco, await p.locator("#ph-marco").count()], ["+39 " + BAD, 0]);

  // Impostazioni: il numero di prima resta salvato anche se nel campo c'è il testo da correggere
  await L.seedAndReload(p, { ...due, contacts: { marco: "079 123 45 67" } });
  await L.tab(p, "Impostazioni"); await p.click("#phonesBtn");
  await scrivi("#phs-marco", BAD);
  L.eq("20: Impostazioni: il testo rifiutato resta, il numero salvato pure", [await campi("phs"), (await L.S(p)).contacts, await toastText(p)], [["", BAD], { marco: "079 123 45 67" }, NON]);
  L.check("20: …non è salvato né finisce nel backup", !(await scritto()).includes(BAD) && !(await backup()).includes(BAD));
  await p.click("#phonesBtn"); await p.click("#phonesBtn");
  L.eq("20: …chiudendo e riaprendo l'elenco c'è ancora, solo per Marco", await campi("phs"), ["", BAD]);
  await p.click('#view .row.tap:has-text("Cancella tutti i dati"), #view [role="button"]:has-text("Cancella tutti i dati")');
  await p.clock.runFor(1500);
  await p.click('#view [role="button"]:has-text("Tocca di nuovo per cancellare tutto")');
  await p.click("#toast button");
  L.eq("20: dati cancellati e ripristinati: nel campo torna il numero salvato", await p.inputValue("#phs-marco"), "079 123 45 67");
  // Indietro di Android con il cursore ancora nel campo: il testo non compare nella schermata successiva
  await L.seedAndReload(p, due);
  await L.tab(p, "Impostazioni"); await p.click("#phonesBtn");
  await p.fill("#phs-marco", BAD);
  await p.evaluate(() => window.onBack());
  L.eq("20: Indietro dal campo: in Questo mese il campo di Marco è vuoto", await p.inputValue("#ph-marco"), "");

  // un numero già salvato con lo zero di troppo: il link si ripara, il dato resta com'è
  await L.seedAndReload(p, { ...seed, contacts: { marco: "+41 079 123 45 67" } });
  await p.evaluate(() => { window.__urls = []; window.openUrl = (u) => window.__urls.push(u); });
  await p.click('#view button.act:has-text("WhatsApp")'); await p.click('#view button.act:has-text("SMS")');
  const link = await p.evaluate(() => window.__urls);
  L.check("20: numero salvato '+41 079…': WhatsApp e SMS vanno a +41 79", link[0].startsWith("https://wa.me/41791234567?text=") && link[1].startsWith("sms:+41791234567?"), link);
  L.eq("20: …senza riscriverlo", (await L.S(p)).contacts, { marco: "+41 079 123 45 67" });

  // un numero già salvato non viene tolto né riscritto
  await L.seedAndReload(p, { ...seed, contacts: { marco: "abc" } });
  await L.tab(p, "Impostazioni"); await p.click("#phonesBtn");
  L.eq("20: numero già salvato non toccato", [(await L.S(p)).contacts.marco, await p.inputValue("#phs-marco")], ["abc", "abc"]);
  L.eq("20: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 21. modifiche non salvate
const AVVISO = "Hai modifiche non salvate: tocca di nuovo «Annulla» per scartarle";
blocco(21, "Annulla/Indietro/Esc con modifiche non salvate", async (b, url) => {
  const seed = L.base({
    subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: [2026, 9, 1] }),
      SUB({ id: "a", name: "Annuo", total: 120, cycle: 12, renewal: 3, billingDay: 10, split: undefined, members: [{ name: "Luca", share: 40 }], history: [{ from: "0000-01", total: 100, members: [{ name: "Luca", share: 30 }] }, { from: "2026-03", total: 120, members: [{ name: "Luca", share: 40 }], cycle: 12, renewal: 3 }], start: [2026, 0, 10] }),
      SUB({ id: "t", name: "Prova", total: 12, members: [], trialEnd: D(2027, 0, 20, 12), start: [2026, 11, 20] })],
    reminders: [REM({ id: "own", label: "Netflix", all: false, subs: ["n"], day: 5 }), REM({ id: "f", label: "Finito", endMode: "data", endDate: D(2026, 5, 30) }),
      REM({ id: "u", label: "Una volta", rep: "una", onceY: 2027, onceM: 1, day: 3 }), REM({ id: "c", label: "Conta", endMode: "dopo", endCount: 40 })],
  });
  const p = await L.open(b, url, { time: OGGI, seed });
  const annulla = async () => { await p.click("#shCancel"); await p.waitForTimeout(100); };
  const chiusoSubito = async (nome) => { await annulla(); L.eq(`21: ${nome}: chiude subito`, await sheetOpen(p), false); await chiudi(p); await p.evaluate(() => { document.getElementById("toast").hidden = true; }); };
  const chiede = async (nome, via = annulla) => {
    await via(); L.eq(`21: ${nome}: la prima volta resta aperto`, await sheetOpen(p), true);
    L.eq(`21: ${nome}: avviso`, await toastText(p), AVVISO);
    await p.waitForTimeout(500); await via();
    L.eq(`21: ${nome}: la seconda volta chiude`, await sheetOpen(p), false);
    L.eq(`21: ${nome}: l'avviso se ne va con il foglio`, await toastText(p), "");
    await chiudi(p);
  };
  const esc = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(100); };
  const back = async () => { await p.evaluate(() => window.onBack()); await p.waitForTimeout(100); };

  // senza modifiche
  await newSub(p); await chiusoSubito("nuovo abbonamento non toccato");
  for (const n of ["Netflix", "Annuo", "Prova"]) { await editSub(p, n); await chiusoSubito(`modifica ${n} non toccata`); }
  await newRem(p); await chiusoSubito("nuovo promemoria non toccato");
  for (const n of ["Netflix", "Finito", "Una volta", "Conta"]) { await editRem(p, n); await chiusoSubito(`promemoria '${n}' non toccato`); }
  await newSub(p); await p.click("#shBody >> text=+ Aggiungi persona"); await chiusoSubito("solo una riga persona vuota");
  await editSub(p, "Netflix"); await p.fill("#fName", "Altro"); await p.fill("#fName", "Netflix"); await chiusoSubito("modifica rimessa com'era");
  await editRem(p, "Conta"); await p.click('#shBody button:text-is("Solo una volta")'); await p.click('#shBody button:text-is("Ogni mese")'); await p.click("#shBody .calhead button >> nth=1"); await chiusoSubito("promemoria rimesso com'era (e calendario sfogliato)");
  await newSub(p); await back(); L.eq("21: Indietro senza modifiche chiude subito", await sheetOpen(p), false);
  await newSub(p); await esc(); L.eq("21: Esc senza modifiche chiude subito", await sheetOpen(p), false);

  // con modifiche
  const n0 = JSON.stringify(await L.S(p));
  await newSub(p); await p.fill("#fName", "Da buttare"); await chiede("nuovo abbonamento, nome");
  await newSub(p); await p.fill("#fName", "Da buttare"); await chiede("Esc", esc);
  await newSub(p); await p.fill("#fName", "Da buttare"); await chiede("Indietro di Android", back);
  await editSub(p, "Netflix"); await p.fill("#fCost", "25"); await chiede("costo");
  await editSub(p, "Netflix"); await p.locator('#shBody input[aria-label="Quota"]').fill("9"); await chiede("quota");
  await editSub(p, "Netflix"); await p.click('#shBody button[aria-label="Rimuovi persona"]'); await chiede("persona tolta");
  await editSub(p, "Netflix"); await p.click('#shBody .cat[data-c="musica"]'); await chiede("tipo");
  await editSub(p, "Netflix"); await p.click("#swOwnRem"); await chiede("promemoria proprio spento");
  await editSub(p, "Netflix"); await p.fill("#fStart", "2026-09-01"); await p.dispatchEvent("#fStart", "change"); await chiede("data d'inizio");
  await editSub(p, "Annuo"); await p.click("#swAlert"); await chiede("avviso di rinnovo");
  await newRem(p); await p.fill('#shBody input[aria-label="Titolo"]', "Mio"); await chiede("promemoria nuovo, titolo");
  await editRem(p, "Conta"); await p.fill("#remTime", "07:15"); await p.dispatchEvent("#remTime", "change"); await chiede("promemoria, ora");
  await editRem(p, "Conta"); await p.click("#allSw"); await chiede("promemoria, Tutti", esc);
  await editRem(p, "Finito"); await p.click('#shBody button:text-is("Venerdì prima")'); await chiede("promemoria, fine settimana", back);
  L.eq("21: scartare non salva niente", JSON.stringify(await L.S(p)), n0);

  // doppio tocco: non scarta; dopo un'altra modifica avvisa di nuovo
  await newSub(p); await p.fill("#fName", "Doppio"); await p.dblclick("#shCancel"); await p.waitForTimeout(100);
  L.eq("21: un doppio tocco non scarta", await sheetOpen(p), true);
  await p.fill("#fName", "Doppio due"); await p.evaluate(() => { document.getElementById("toast").hidden = true; }); await p.waitForTimeout(500); await annulla();
  L.eq("21: modificato ancora dopo l'avviso: avvisa di nuovo", [await sheetOpen(p), await toastText(p)], [true, AVVISO]);
  await chiudi(p);

  // inserimento rapido: il pannello torna al modulo senza domande; con i dati presi, poi chiede
  await newSub(p); await p.click("#rapidoCat"); await annulla();
  L.eq("21: Annulla nel catalogo torna al modulo senza avviso", [await sheetOpen(p), await p.locator("#fName").count()], [true, 1]);
  await chiusoSubito("modulo dopo il catalogo, non toccato");
  await newSub(p); await p.fill("#fName", "X"); await p.click("#rapidoIncolla"); await p.evaluate(() => { document.getElementById("toast").hidden = true; }); await annulla();
  L.eq("21: Annulla in 'Incolla' torna al modulo senza avviso", [await sheetOpen(p), await toastText(p), await p.inputValue("#fName")], [true, "", "X"]);
  await chiudi(p);
  await newSub(p); await p.click("#rapidoCat"); await p.waitForTimeout(400); await p.click("#catElenco .voce >> nth=0"); await p.waitForTimeout(400); await chiede("dati presi dal catalogo");

  // Salva ed elimina non chiedono niente; l'avviso non resta per il foglio dopo
  await editSub(p, "Netflix"); await p.fill("#fCost", "22"); await p.click("#shSave");
  L.eq("21: Salva chiude come prima", await sheetOpen(p), false);
  await editSub(p, "Netflix"); await chiusoSubito("riaperto dopo Salva");
  L.eq("21: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 22. fuoco sulla persona aggiunta
blocco(22, "+ Aggiungi persona: cursore nel nome", async (b, url) => {
  const p = await L.open(b, url, { time: OGGI, seed: L.base({ subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Marco", share: 10 }] })] }) });
  const fuoco = () => p.evaluate(() => { const a = document.activeElement, tutti = [...document.querySelectorAll('#shBody input[aria-label="Nome persona"]')]; return [a.getAttribute("aria-label"), tutti.indexOf(a), tutti.length, a.value]; });
  await editSub(p, "Netflix"); await p.click("#shBody >> text=+ Aggiungi persona");
  L.eq("22: il cursore è nel nome nuovo", await fuoco(), ["Nome persona", 1, 2, ""]);
  await p.keyboard.type("Sara");
  L.eq("22: si scrive subito il nome", await names(p).nth(1).inputValue(), "Sara");
  await p.locator('#shBody .row.tap:has-text("+ Aggiungi persona")').focus(); await p.keyboard.press("Enter");
  L.eq("22: anche da tastiera", await fuoco(), ["Nome persona", 2, 3, ""]);
});

// ---------------------------------------------------------------- 24. promemoria con tanti abbonamenti
blocco(24, "Promemoria con più di 5 abbonamenti", async (b, url) => {
  const subs = (n) => Array.from({ length: n }, (_, i) => SUB({ id: "s" + i, name: "Abb " + (i + 1) }));
  const seed = (n, rem = []) => L.base({ subs: subs(n), reminders: rem });
  const p = await L.open(b, url, { time: OGGI, seed: seed(8, [REM({ id: "a", label: "Primi", all: false, subs: ["s1"] }), REM({ id: "z", label: "Ultimo", all: false, subs: ["s1", "s7"] })]) });
  const caselle = () => p.locator("#shBody .row[role=checkbox]").count();
  const tendina = () => p.locator("#shBody .elencobtn");
  await newRem(p);
  L.eq("24: 'Tutti' acceso: nessuna riga", [await caselle(), await tendina().count()], [0, 0]);
  await p.click("#allSw");
  L.eq("24: spento: i primi 5 e 'Mostra altri 3'", [await caselle(), await tendina().innerText().then((t) => t.replace(/\s*›\s*/, ""))], [5, "Mostra altri 3"]);
  L.check("24: la riga a tendina è alta almeno 40 px", (await tendina().boundingBox()).height >= 40);
  await tendina().click();
  L.eq("24: aperta: tutte e 8", await caselle(), 8);
  await p.click('#shBody .row[role=checkbox]:has-text("Abb 7")');
  L.eq("24: dopo una spunta resta aperta", [await caselle(), await p.locator('#shBody .row[role=checkbox]:has-text("Abb 7")').getAttribute("aria-checked")], [8, "true"]);
  await chiudi(p);
  await editRem(p, "Primi");
  L.eq("24: scelte fra i primi 5: chiusa in partenza", [await caselle(), await tendina().getAttribute("aria-expanded")], [5, "false"]);
  await chiudi(p);
  await editRem(p, "Ultimo");
  L.eq("24: una scelta è fra quelle nascoste: aperta in partenza", [await caselle(), await tendina().getAttribute("aria-expanded")], [8, "true"]);
  await p.click("#shSave");
  L.eq("24: salvare non cambia le scelte", (await L.S(p)).reminders[1].subs, ["s1", "s7"]);
  await L.seedAndReload(p, seed(5));
  await newRem(p); await p.click("#allSw");
  L.eq("24: con 5 abbonamenti niente tendina", [await caselle(), await tendina().count()], [5, 0]);
  L.eq("24: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- anteprima senza niente da chiedere
blocco(25, "Anteprima quando non c'è niente da chiedere", async (b, url) => {
  const seed = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], start: [2026, 9, 1] })],
    payments: { "2027-01": { "n|marco": PAID(10, 2026, 11) } }, reminders: [REM({ label: "Titolo mio" })] });
  const p = await L.open(b, url, { time: OGGI, seed });
  const FRASE = "In questo mese non c'è niente da chiedere.";
  await editRem(p, "Titolo mio");
  const t = await L.txt(p, "#shBody"), coda = t.slice(t.search(/Come arriverà la notifica/i));
  L.eq("anteprima: nessun riquadro di notifica (né data, ora o titolo)", await p.locator("#shBody .notif").count(), 0);
  L.check("anteprima: solo la frase", coda.includes(FRASE) && !/Titolo mio|Remabo|09:00|Tenendo premuta|Così arriverebbe/.test(coda), coda);
  await p.fill('#shBody input[aria-label="Titolo"]', "Altro titolo");
  L.eq("anteprima: scrivere il titolo non fa comparire il riquadro", await p.locator("#shBody .notif").count(), 0);
  await chiudi(p);
  await L.seedAndReload(p, { ...seed, payments: {} });
  await editRem(p, "Titolo mio");
  L.check("anteprima: con quote da chiedere il riquadro c'è come prima", (await p.locator("#shBody .notif").count()) === 1 && /Titolo mio/.test(await p.locator("#shBody .notif").innerText()));
});

// ---------------------------------------------------------------- 320 px: testi nuovi nelle cinque lingue
blocco(26, "320 px: testi nuovi interi", async (b, url) => {
  for (const lang of ["it", "en", "de", "fr", "es"]) {
    const seed = L.base({ subs: Array.from({ length: 7 }, (_, i) => SUB({ id: "s" + i, name: "Abb " + (i + 1), total: 120, cycle: 12, renewal: 1, billingDay: 10, notice: 60, renewalAlert: true, members: [{ name: "Marco", share: 10 }] })),
      settings: { ...L.base().settings, lang } });
    const p = await L.open(b, url, { time: OGGI, seed, viewport: { width: 320, height: 568 } });
    // nulla esce dal foglio o dal messaggio, e le etichette non sono tagliate
    const fuori = () => p.evaluate(() => [...document.querySelectorAll("#shBody label, #shBody .secfoot, #shBody .elencobtn, #toast:not([hidden]), #toast:not([hidden]) *")]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -0.5 || r.right > innerWidth + 0.5 || (!e.classList.contains("scorri") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible")); })
      .map((e) => e.textContent.slice(0, 60)));
    await p.click("#tabbar button:nth-child(2)"); await p.click("#view .row.tap >> nth=0");
    L.eq(`320 ${lang}: modulo abbonamento (termine passato)`, await fuori(), []);
    await p.fill("#fName", "Cambiato"); await p.click("#shCancel");
    L.eq(`320 ${lang}: avviso modifiche non salvate`, await fuori(), []);
    await chiudi(p);
    await p.click("#tabbar button:nth-child(4)"); await p.click("#top .iconbtn");
    await p.click("#shBody .seg >> nth=1 >> button >> nth=2"); await p.click("#allSw");
    L.eq(`320 ${lang}: promemoria (data di fine, tendina)`, await fuori(), []);
    await chiudi(p);
    await p.click("#tabbar button:nth-child(1)"); await p.click("#view .group:has(.acts) > .row:has(> span.grow.link) >> nth=0");
    L.eq(`320 ${lang}: messaggio con Annulla`, await fuori(), []);
    const box = await p.locator("#toast button").boundingBox();
    L.check(`320 ${lang}: pulsante Annulla almeno 40 px`, box && box.height >= 40 && box.width >= 40, box);
    L.eq(`320 ${lang}: nessun errore`, p.errors, []);
    await p.ctx.close();
  }
});

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  for (const x of blocchi) {
    if (solo.length && !solo.includes(String(x.n))) continue;
    console.log(`\n-- blocco ${x.n}: ${x.nome}`);
    try { await x.fn(b, url); } catch (e) { L.check(`${x.n}: il blocco arriva in fondo`, false, String(e.message).split("\n").slice(0, 3).join(" | ")); }
    await Promise.all(b.contexts().map((c) => c.close()));
  }
  await b.close(); srv.close(); L.summary("23-fastidi-moduli");
})();
