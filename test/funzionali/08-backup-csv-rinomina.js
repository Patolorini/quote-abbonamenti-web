const L = require("./lib.js"); const fs = require("fs");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const rich = () => L.base({
  subs: [
    L.sub({ id: "n", name: "Netflix", total: 20.9, members: [{ name: "Marco", share: 10.45 }], createdAt: D(2026, 3, 1), history: [{ from: "0000-01", total: 17.9, members: [{ name: "Marco", share: 8.95 }] }, { from: "2026-05", total: 20.9, members: [{ name: "Marco", share: 10.45 }] }] }),
    L.sub({ id: "m", name: "Microsoft 365", cat: "software", total: 99, cycle: 12, renewal: 3, split: "rate", billingDay: 15, renewalAlert: true, notice: 30, members: [{ name: "Giulia", share: 16.5 }, { name: "Ünï Çode", share: 16.5 }], createdAt: D(2026, 0, 1) }),
  ],
  payments: { "2026-05": { "n|marco": { on: D(2026, 4, 3), amount: 10.45 } }, "2026-06": { "n|marco": { on: D(2026, 5, 3), amount: 10.45 }, "m|giulia": { on: D(2026, 5, 4), amount: 1.4 } } },
  reminders: [{ id: "r", day: 5, h: 8, m: 30, we: "dopo", rep: "mese", onceY: 2026, onceM: 5, endMode: "dopo", endCount: 6, endDate: null, start: D(2026, 0, 1), label: "Soldi!", all: false, subs: ["n"], on: true }],
  contacts: { marco: "079 123 45 67", "ünï çode": "+41 78 000 00 00" },
  settings: { ...L.base().settings, twint: "079 000 11 22", sign: "Piero", accent: "#D6487E", theme: "sakura", mode: "scuro", fu: 7, lastBackup: D(2026, 4, 1) },
});
const strip = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.settings.lastBackup; delete c.exportedAt; return c; };
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: rich() });
  const before = strip(await L.S(p));
  await L.tab(p, "Impostazioni");
  // --- esporta
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("text=Esporta backup")]);
  const fname = dl.suggestedFilename(); const path = await dl.path(); const text = fs.readFileSync(path, "utf8"); const exp = JSON.parse(text);
  L.check("nome file Remabo-backup-2026-06-15.json", fname === "Remabo-backup-2026-06-15.json", fname);
  L.check("backup: v=1, exportedAt ISO, chiavi principali", exp.v === 1 && !isNaN(new Date(exp.exportedAt)) && ["subs", "payments", "reminders", "contacts", "settings"].every((k) => k in exp));
  L.check("backup: nessuna chiave del blocco (pinHash/pinSalt/lock/webauthnId)", !["pinHash", "pinSalt", "lock", "lockMode", "lockDelay", "webauthnId"].some((k) => k in exp.settings), Object.keys(exp.settings));
  L.check("backup: caratteri non ASCII preservati (Ünï Çode)", exp.subs[1].members[1].name === "Ünï Çode");
  L.check("lastBackup aggiornato dopo l'esportazione", (await L.S(p)).settings.lastBackup !== rich().settings.lastBackup);
  L.check("Impostazioni mostra 'Ultimo backup'", /Ultimo backup: .*2026/.test(await L.txt(p)));
  // --- cancella tutto (doppio tocco)
  await p.click("text=Cancella tutti i dati"); L.eq("prima pressione: dati ancora presenti", (await L.S(p)).subs.length, 2);
  await p.waitForTimeout(1100); // il secondo tocco entro 1 s non vale
  await p.click("text=Tocca di nuovo per cancellare tutto");
  let st = await L.S(p);
  L.eq("cancellati: subs/pagamenti/promemoria/contatti vuoti", [st.subs.length, Object.keys(st.payments).length, st.reminders.length, Object.keys(st.contacts).length], [0, 0, 0, 0]);
  L.eq("cancellati: impostazioni (tema) mantenute", [st.settings.theme, st.settings.twint], ["sakura", "079 000 11 22"]);
  // --- importa
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("text=Importa backup")]);
  await fc.setFiles(path);
  await p.waitForSelector("#sheet:not([hidden])");
  L.check("anteprima import: '2 abbonamenti, 3 pagamenti e 1 promemoria'", /2 abbonamenti, 3 pagamenti e 1 promemoria/.test(await p.innerText("#shBody")), await p.innerText("#shBody"));
  L.eq("pulsante 'Sostituisci'", await p.innerText("#shSave"), "Sostituisci");
  await p.click("#shSave");
  const after = strip(await L.S(p));
  const diff = []; for (const k of Object.keys(before)) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) diff.push(k);
  L.eq("roundtrip: dati identici (subs, payments, reminders, contacts, settings)", diff, []);
  if (diff.length) console.log(JSON.stringify(before.settings), JSON.stringify(after.settings));
  await L.tab(p, "Questo mese"); L.check("dopo import: schermata Questo mese si disegna", /Giugno 2026/.test(await p.innerText("#top")) && /Marco|Giulia/.test(await L.txt(p)));
  // doppio export -> stesso contenuto (idempotenza)
  await L.tab(p, "Impostazioni");
  const [dl2] = await Promise.all([p.waitForEvent("download"), p.click("text=Esporta backup")]); const e2 = JSON.parse(fs.readFileSync(await dl2.path(), "utf8"));
  delete e2.exportedAt; delete e2.settings.lastBackup; const e1 = { ...exp }; delete e1.exportedAt; delete e1.settings.lastBackup;
  L.check("export -> import -> export: identico", JSON.stringify(e1) === JSON.stringify(e2));

  // --- import non validi
  const tmp = require("os").tmpdir() + "/qa-bk-" + process.pid; fs.mkdirSync(tmp, { recursive: true });
  const bad = { "non-json.json": "ciao", "v2.json": JSON.stringify({ v: 2, subs: [] }), "no-subs.json": JSON.stringify({ v: 1, subs: "x" }), "array.json": "[]", "null.json": "null" };
  for (const [n, c] of Object.entries(bad)) {
    fs.writeFileSync(tmp + "/" + n, c);
    const [f] = await Promise.all([p.waitForEvent("filechooser"), p.click("text=Importa backup")]); await f.setFiles(tmp + "/" + n); await p.waitForTimeout(250);
    L.check(`import ${n}: rifiutato con messaggio, nessun foglio`, /non è un backup/.test(await p.innerText("#toast")) && (await p.locator("#sheet").isHidden()), await p.innerText("#toast"));
  }
  L.eq("dopo import rifiutati: dati intatti", (await L.S(p)).subs.length, 2);
  // backup vecchio/incompleto/ostile
  const hostile = { v: 1, subs: [{ id: "x", name: 5, total: "12.5", cycle: 7, cat: "toString", members: [{ name: null, share: "3" }, 5], history: "boh", createdAt: "ieri" }, "stringa", null], payments: { "2026-06": { "__proto__": { on: "x" }, "x|bob": { on: "no", amount: "7" }, "senzabarra": {} }, "malformato": {} }, reminders: [{ subs: "x", day: 99, h: -4, m: "z", start: "boh" }, 3], contacts: { __proto__: "x", constructor: "y", ok: "079 1", n: 5 }, settings: { __proto__: { polluted: 1 }, accent: "rosso", theme: "constructor", back: 4, fu: 99, lockDelay: 12, twint: 5, pinHash: "evil" } };
  fs.writeFileSync(tmp + "/hostile.json", JSON.stringify(hostile).replace('"__proto__"', '"__proto__"'));
  const [f2] = await Promise.all([p.waitForEvent("filechooser"), p.click("text=Importa backup")]); await f2.setFiles(tmp + "/hostile.json");
  await p.waitForSelector("#sheet:not([hidden])"); await p.click("#shSave"); await p.waitForTimeout(150);
  const hs = await L.S(p); const hs2 = await p.evaluate(() => ({ polluted: ({}).polluted, sub: S.subs[0], theme: S.settings.theme, accent: S.settings.accent, fu: S.settings.fu, ld: S.settings.lockDelay, tw: S.settings.twint, ph: S.settings.pinHash, rem: S.reminders[0], pay: S.payments, ct: S.contacts }));
  L.check("import ostile: nessun prototype pollution", hs2.polluted === undefined);
  L.check("import ostile: campi normalizzati (cycle 1, cat altro, nome '5', total 12.5)", hs2.sub.cycle === 1 && hs2.sub.cat === "altro" && hs2.sub.name === "5" && hs2.sub.total === 12.5, hs2.sub);
  L.check("import ostile: tema/accent/fu/lockDelay validi", hs2.theme === "predefinito" && /^#[0-9a-f]{6}$/i.test(hs2.accent) && hs2.fu === 5 && hs2.ld === 0, [hs2.theme, hs2.accent, hs2.fu, hs2.ld]);
  L.check("import ostile: il pinHash del backup non sovrascrive quello attuale", hs2.ph === "", hs2.ph);
  L.check("import ostile: promemoria con giorno/ora limitati", hs2.rem.day === 31 && hs2.rem.h === 0 && hs2.rem.m === 0, hs2.rem);
  L.check("import ostile: pagamenti validi soltanto (bob con importo 7)", JSON.stringify(Object.keys(hs2.pay["2026-06"] || {})) === '["x|bob"]' && hs2.pay["2026-06"]["x|bob"].amount === 7, hs2.pay);
  await L.tab(p, "Questo mese"); await L.tab(p, "Abbonamenti"); await L.tab(p, "Statistiche"); await L.tab(p, "Promemoria"); await L.tab(p, "Impostazioni");
  L.check("import ostile: tutte le schede si aprono senza errori", p.errors.length === 0, p.errors);

  // --- CSV
  const p2 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: (() => { const r = rich(); r.subs[0].name = "=cmd|' /C calc'!A0"; r.payments["2026-06"]["m|ünï çode"] = { on: D(2026, 5, 9), amount: 2.5 }; r.payments["2026-06"]['m|bob "il;boss"'] = { on: D(2026, 5, 9), amount: 3 }; r.payments["2025-12"] = { "gone|zed": { on: D(2025, 11, 31, 12), amount: 0.05 } }; return r; })() });
  await L.tab(p2, "Impostazioni");
  const [dc] = await Promise.all([p2.waitForEvent("download"), p2.click("text=Esporta pagamenti per Excel (CSV)")]);
  const csv = fs.readFileSync(await dc.path(), "utf8");
  L.eq("CSV: nome file", dc.suggestedFilename(), "Remabo-pagamenti-2026-06-15.csv");
  L.check("CSV: BOM UTF-8 all'inizio", csv.charCodeAt(0) === 0xfeff);
  const lines = csv.slice(1).split("\r\n");
  L.eq("CSV: intestazione", lines[0], "Mese;Persona;Abbonamento;Importo CHF;Pagato il");
  L.eq("CSV: righe = pagamenti + intestazione (6)", lines.length, 7);
  L.check("CSV: ordinato per mese (2025-12 primo)", lines[1].startsWith('"2025-12"'), lines[1]);
  L.check("CSV: abbonamento eliminato -> '(eliminato)'", /"\(eliminato\)"/.test(lines[1]), lines[1]);
  L.check("CSV: importo con 2 decimali e data gg.mm.aaaa", /;0\.05;31\.12\.2025$/.test(lines[1]), lines[1]);
  L.check("CSV: nome che inizia con '=' reso innocuo (apostrofo)", lines.some((l) => l.includes(`"'=cmd|' /C calc'!A0"`)), lines);
  L.check("CSV: virgolette e punto e virgola nel nome gestiti", lines.some((l) => l.includes('"Bob ""il;boss"""')) , lines.filter((l) => /bob/i.test(l)));
  L.check("CSV: accenti OK, nome come è scritto", lines.some((l) => l.includes("Ünï Çode")), lines);
  L.check("CSV: ogni riga ha 5 colonne (con campi tra virgolette)", lines.slice(1).every((l) => (l.match(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/g) || []).length === 4), lines);
  // data in fuso orario: pagamento alle 23:00 locali del 31 dic -> 31.12.2025 (UTC darebbe stesso giorno qui)

  // --- rinomina persona: i pagamenti seguono
  const p3 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Anna", share: 5 }], createdAt: D(2026, 4, 1) })], payments: { "2026-06": { "n|marco": { on: D(2026, 5, 3), amount: 10 }, "n|anna": { on: D(2026, 5, 3), amount: 5 } }, "2026-05": { "n|marco": { on: D(2026, 4, 3), amount: 10 } } }, contacts: { marco: "079 123 45 67" } }) });
  await L.tab(p3, "Abbonamenti"); await p3.click(".row.tap:has-text('Netflix')");
  await p3.locator('input[aria-label="Nome persona"]').first().fill("Marcus");
  L.check("rinomina: appare 'Da quando vale il cambio'", /Da quando vale il cambio/.test(await p3.innerText("#shBody")));
  L.eq("rinomina: con pagamenti già segnati questo mese il cambio parte dal mese prossimo (default)", await p3.inputValue("#effBox select"), "1");
  await L.scegli(p3, "#effBox select", "0");
  await p3.click("#shSave");
  L.check("rinomina: con uno storico chiede se è la stessa persona", /È la stessa persona o una nuova\?/.test(await p3.innerText("#shBody")));
  await p3.waitForTimeout(400); await p3.click('#shBody button:text-is("La stessa persona")'); st = await L.S(p3);
  L.check("rinomina: pagamento di giugno ora su n|marcus (stesso importo/data)", !!st.payments["2026-06"]["n|marcus"] && st.payments["2026-06"]["n|marcus"].amount === 10 && !st.payments["2026-06"]["n|marco"], Object.keys(st.payments["2026-06"]));
  L.check("rinomina: il numero di telefono segue la persona", st.contacts.marcus === "079 123 45 67", st.contacts);
  L.check("rinomina, stessa persona: anche maggio passa a n|marcus", !!st.payments["2026-05"]["n|marcus"] && !st.payments["2026-05"]["n|marco"], Object.keys(st.payments["2026-05"]));
  await L.tab(p3, "Questo mese");
  const mt = await L.txt(p3);
  L.check("Questo mese: Marcus risulta pagato (nessun arretrato attribuito a lui per giugno)", /Marcus/.test(mt) && !/Marco[\s\S]*in ritardo/.test(mt) , mt);
  // rinomina solo maiuscole / spazi
  await L.tab(p3, "Abbonamenti"); await p3.click(".row.tap:has-text('Netflix')");
  await p3.locator('input[aria-label="Nome persona"]').nth(1).fill("ANNA ");
  await p3.click("#shSave"); st = await L.S(p3);
  L.check("rinomina solo maiuscole: pagamento invariato su n|anna", !!st.payments["2026-06"]["n|anna"], Object.keys(st.payments["2026-06"]));
  L.check("nessun errore in console", [p2, p3].every((x) => x.errors.length === 0), [p2, p3].flatMap((x) => x.errors));
  await b.close(); srv.close(); L.summary("08 backup, CSV, rinomina");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
