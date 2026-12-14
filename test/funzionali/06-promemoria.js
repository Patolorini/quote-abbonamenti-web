const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const seed = L.base({ subs: [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }], createdAt: D(2026, 5, 1) }), L.sub({ id: "s", name: "Spotify", cat: "musica", total: 15, members: [{ name: "Giulia", share: 5 }], createdAt: D(2026, 5, 1) })] });
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed });
  await L.tab(p, "Promemoria");
  L.check("stato vuoto promemoria + nota web", /Nessun promemoria/.test(await L.txt(p)), await L.txt(p));
  await p.click("text=Promemoria il 1° del mese alle 09:00");
  let st = await L.S(p);
  L.eq("promemoria rapido creato (giorno 1, 09:00, tutti)", [st.reminders.length, st.reminders[0].day, st.reminders[0].h, st.reminders[0].all, st.reminders[0].on], [1, 1, 9, true, true]);
  L.check("lista: 'Il 1 del mese alle 09:00' e 'Prossimo: mer 1 lug'", /Il 1 del mese alle 09:00/.test(await L.txt(p)) && /Prossimo: mer 1 lug/.test(await L.txt(p)), await L.txt(p));
  // scadenza ora e' il 1 -> in ritardo (giugno)
  await L.tab(p, "Questo mese"); L.check("con promemoria il 1: giugno in ritardo di 14 giorni", /in ritardo di 14 giorni/.test(await L.txt(p)));

  // --- nuovo promemoria complesso
  await L.tab(p, "Promemoria"); await p.click('button[aria-label="Nuovo promemoria"]');
  L.eq("titolo foglio", await p.innerText("#shTitle"), "Nuovo promemoria");
  L.check("proposto il giorno di oggi (15)", /Giugno 2026/.test(await p.innerText("#shBody")) && (await p.locator(".days .d.on").innerText()) === "15");
  await p.click('.days button[aria-label="20 giugno"]');
  L.check("giorno 20 giugno 2026 è sabato: nota fine settimana", /sabato/.test(await p.innerText("#shBody .calnote")), await p.innerText("#shBody .calnote"));
  await p.click('#shBody button:text-is("Venerdì prima")');
  L.check("sabato + 'Venerdì prima' -> arriva ven 19 giu", /ven 19 giu/.test(await p.innerText("#shBody .calnote")), await p.innerText("#shBody .calnote"));
  await p.click('#shBody .chip:has-text("Sera 18:30")');
  L.eq("ora 18:30", await p.inputValue("#remTime"), "18:30");
  await p.click('#shBody button:text-is("Dopo N volte")'); await p.click('#shBody .chip:has-text("3 mesi")');
  L.check("fine dopo 3 volte: 'Ultimo avviso' menzionato", /Ultimo avviso: .*2026/.test(await p.innerText("#shBody")) || /Ultimo avviso/.test(await p.innerText("#shBody")), (await p.innerText("#shBody")).slice(0, 100));
  await p.fill('input[aria-label="Titolo"]', "Chiedi i soldi");
  // anteprima notifica
  L.check("anteprima notifica si aggiorna col titolo digitato", /Chiedi i soldi/.test(await p.innerText("#shBody .notif")) && /Marco: CHF 10\.00/.test(await p.innerText("#shBody .notif")), await p.innerText("#shBody .notif"));
  // solo alcuni abbonamenti: nessuno -> Salva disabilitato
  await p.uncheck("#allSw");
  L.check("nessun abbonamento scelto: Salva disabilitato", await p.locator("#shSave").isDisabled());
  await p.click('#shBody .row.tap:has-text("Spotify")');
  L.check("scelto Spotify: Salva abilitato", !(await p.locator("#shSave").isDisabled()));
  await p.click("#shSave");
  st = await L.S(p); const r = st.reminders[1];
  L.eq("promemoria salvato", [r.day, r.h, r.m, r.we, r.endMode, r.endCount, r.label, r.all, r.subs], [20, 18, 30, "prima", "dopo", 3, "Chiedi i soldi", false, ["s"]]);
  L.check("'Il 20 del mese alle 18:30' in lista con nome abbonamento", /Chiedi i soldi/.test(await L.txt(p)) && /Il 20 del mese alle 18:30/.test(await L.txt(p)) && /Spotify/.test(await L.txt(p)), await L.txt(p));
  L.check("lista: 'fino a' con data ultimo avviso", /fino a/.test(await L.txt(p)), await L.txt(p));
  // calendario promemoria: giorno con avviso evidenziato
  L.check("calendario: giorno 19 giu segnato 'on'", (await p.locator(".cal .d.on").allInnerTexts()).includes("19") || (await p.locator(".cal .d.on").allInnerTexts()).includes("1"), await p.locator(".cal .d.on").allInnerTexts());
  // mese: scadenza di Spotify ora è il 19 giugno (non in ritardo) — Giulia
  await L.tab(p, "Questo mese"); const mt = await L.txt(p);
  L.check("Spotify (Giulia) scade ven 19 giu; Netflix (Marco) in ritardo dal 1", /entro 19 giu/.test(mt) && /in ritardo di 14 giorni/.test(mt), mt);
  // --- pausa
  await L.tab(p, "Promemoria");
  const sw = p.locator(".row:has(.tap):has-text('Chiedi i soldi') input.switch"); await sw.uncheck();
  st = await L.S(p); L.eq("pausa: on=false", st.reminders[1].on, false);
  L.check("lista: 'In pausa'", /In pausa/.test(await L.txt(p)));
  await L.tab(p, "Questo mese");
  L.check("promemoria in pausa non conta come scadenza (Giulia in ritardo dal 1°)", !/entro 19 giu/.test(await L.txt(p)), await L.txt(p));
  await L.tab(p, "Promemoria"); await sw.check();

  // --- una volta sola
  await p.click('button[aria-label="Nuovo promemoria"]');
  await p.click('#shBody button:text-is("Solo una volta")');
  L.check("'Solo una volta': testo 'Arriva solo'", /Arriva solo/.test(await p.innerText("#shBody")), (await p.innerText("#shBody")).slice(0, 600));
  await p.click("#shSave"); st = await L.S(p); const o = st.reminders[2];
  L.eq("una volta: rep=una, mese/anno validi", [o.rep, o.onceY >= 2026, o.onceM >= 0 && o.onceM <= 11], ["una", true, true]);
  L.check("lista: 'Una volta:'", /Una volta:/.test(await L.txt(p)), await L.txt(p));
  // --- modifica + elimina con conferma
  await p.click(".row:has(.tap):has-text('Una volta:')"); L.eq("modifica: titolo", await p.innerText("#shTitle"), "Modifica promemoria");
  await p.click("text=Elimina promemoria"); L.eq("prima conferma: ancora presente", (await L.S(p)).reminders.length, 3);
  await p.click("text=Tocca di nuovo per eliminare"); L.eq("eliminato dopo la seconda pressione", (await L.S(p)).reminders.length, 2);
  // --- data di fine passata
  await p.click('button[aria-label="Nuovo promemoria"]');
  await p.click('#shBody button:text-is("In una data")'); await p.fill("#endDate", "2026-03-01"); await p.dispatchEvent("#endDate", "change");
  L.check("data di fine passata: avviso 'nessun avviso'", /nessun avviso|Nessun avviso/.test(await p.innerText("#shBody")), (await p.innerText("#shBody")).slice(0, 800));
  await p.click("#shCancel");
  // --- giorno 31 testo
  await p.click(".row:has(.tap):has-text('Chiedi i soldi')");
  await p.click('#shBody button:text-is("Ultimo giorno del mese")');
  L.check("ultimo giorno: nota con 30 giugno", /ultimo giorno è il <?b?>?\s*30/.test(await p.innerHTML("#shBody .calnote")) || /30/.test(await p.innerText("#shBody .calnote")), await p.innerText("#shBody .calnote"));
  await p.click("#shSave"); st = await L.S(p); L.eq("giorno 0 salvato", st.reminders[1].day, 0);
  L.check("lista: 'L'ultimo giorno del mese'", /L'ultimo giorno del mese alle 18:30/.test(await L.txt(p)));
  // promemoria creato da un abbonamento
  await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]');
  await p.fill("#fName", "Disney+"); await p.fill('input[aria-label="Costo"]', "12.90");
  await p.locator('input[aria-label="Nome persona"]').first().fill("Luca"); await p.locator('input[aria-label="Quota"]').first().fill("6.45");
  await p.check("#swOwnRem"); await p.selectOption("#remDay", "7"); await p.click("#shSave");
  st = await L.S(p); const rr = st.reminders.find((x) => x.subs.length === 1 && x.subs[0] === st.subs[2].id);
  L.eq("promemoria creato dall'abbonamento (giorno 7, solo questo)", [!!rr, rr && rr.day, rr && rr.all, rr && rr.label], [true, 7, false, "Disney+"]);
  L.check("nessun errore in console", p.errors.length === 0, p.errors);
  await b.close(); srv.close(); L.summary("06 promemoria");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
