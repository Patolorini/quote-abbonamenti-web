// Visita completa dell'app: cammina ogni scheda, apre ogni foglio (nuovo abbonamento, modifica, promemoria), le Impostazioni
// (tutte le sezioni), il tutorial, il blocco con codice, backup e CSV, le notifiche e il selettore dei temi.
// Serve a far riempire window.__chiavi (T/Tn la riempiono se esiste) e a controllare, in altre lingue, che tutto si apra.
//
// Uso: la pagina deve avere window.__chiavi = new Set() impostato PRIMA del caricamento (addInitScript) ed essere appena aperta:
//   await page.addInitScript(() => { window.__chiavi = new Set(); }); await page.goto(url); await visita(page);
// visita(page) non restituisce nulla. Un passo che non trova un elemento scrive un avviso su stderr e va avanti (mai un crash);
// l'esito sta in page.__visita = { fatti: [nomi], saltati: [{passo, errori}], copertura: [etichette] }.
// L'elenco PASSI e' una lista di dati: per estenderlo basta aggiungere voci con passo(nome, copertura, async (p, h) => {...}).
// I selettori usano classi, id e posizione (non i testi), cosi' valgono in tutte le lingue.
"use strict";

const PASSI = [];
/** Registra un passo: nome, etichetta di copertura (o null) e la funzione che lo esegue. */
const passo = (nome, copertura, run) => PASSI.push({ nome, copertura, run });

const PIN_OK = "2580";
const BACKUP_VUOTO = JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { lang: "auto" }, exportedAt: "2026-06-01T10:00:00.000Z" });

// ---------------------------------------------------------------- aiuti
/** Aiuti passati a ogni passo: non lanciano mai; registrano l'errore e vanno avanti. */
function aiuti(p, errori, nome) {
  const ko = (cosa, e) => { const msg = `${cosa}: ${String(e && e.message || e).split("\n")[0]}`; errori.push(msg); process.stderr.write(`visita: avviso nel passo "${nome}": ${msg}\n`); return false; };
  const h = {
    ko,
    pausa: (ms = 120) => p.waitForTimeout(ms),
    esiste: async (sel) => (await p.locator(sel).count()) > 0,
    /** Tocco; se qualcosa lo copre (toast, animazione) riprova forzando. */
    async clic(sel, o = {}) {
      const l = p.locator(sel).nth(o.n || 0);
      try { await l.click({ timeout: o.timeout || 2500 }); }
      catch (e) { try { await l.click({ timeout: 1500, force: true }); } catch (e2) { return ko(`clic ${sel}`, e2); } }
      await p.waitForTimeout(o.attesa ?? 120); return true;
    },
    /** Tocco facoltativo: se l'elemento non c'e' (dipende dai dati) si salta senza avviso. */
    async clicSe(sel, o = {}) { if (await h.esiste(sel)) return h.clic(sel, o); return false; },
    async compila(sel, v, o = {}) {
      try { await p.locator(sel).nth(o.n || 0).fill(String(v), { timeout: 2500 }); if (o.cambia) await p.locator(sel).nth(o.n || 0).dispatchEvent("change"); }
      catch (e) { return ko(`compila ${sel}`, e); }
      await p.waitForTimeout(80); return true;
    },
    async scegli(sel, v, o = {}) { try { await p.locator(sel).nth(o.n || 0).selectOption(v, { timeout: 2500 }); } catch (e) { return ko(`scegli ${sel}`, e); } await p.waitForTimeout(80); return true; },
    async spunta(sel, on = true, o = {}) { try { await p.locator(sel).nth(o.n || 0).setChecked(on, { timeout: 2500, force: true }); } catch (e) { return ko(`spunta ${sel}`, e); } await p.waitForTimeout(80); return true; },
    async aspetta(sel, stato = "visible", timeout = 4000) { try { await p.waitForSelector(sel, { state: stato, timeout }); return true; } catch (e) { return ko(`attesa ${sel} (${stato})`, e); } },
    async valuta(fn, arg) { try { return await p.evaluate(fn, arg); } catch (e) { ko("valuta", e); return undefined; } },
    tab: (i) => h.clic(`#tabbar button:nth-child(${i})`, { attesa: 200 }),
    /** Tastierino del codice dentro il contenitore `host`. */
    async codice(host, cifre) { for (const c of cifre) await h.clic(`${host} .pad button:text-is("${c}")`, { attesa: 40 }); await p.waitForTimeout(450); },
    foglioAperto: () => p.locator("#sheet:not([hidden])").count().then((n) => n > 0),
    async chiudiFoglio() { if (await h.foglioAperto()) await h.clic("#shCancel", { attesa: 200 }); },
    /** Chiave aggiunta a mano (testi che non passano da T). */
    async segna(...ks) { await p.evaluate((a) => { if (window.__chiavi) a.forEach((k) => window.__chiavi.add(k)); }, ks); },
  };
  return h;
}
const T_SEG = (i) => `#shBody .seg >> nth=${i}`;

/** Ricarica la pagina conservando window.__chiavi (l'init script la azzererebbe). */
async function ricarica(p) {
  const ks = await p.evaluate(() => [...(window.__chiavi || [])]);
  await p.reload();
  await p.evaluate((a) => { window.__chiavi = window.__chiavi || new Set(); a.forEach((k) => window.__chiavi.add(k)); }, ks);
}

// ---------------------------------------------------------------- 1. avvio, tutorial, schede vuote
passo("preparazione", null, async (p, h) => {
  // le uscite dalla pagina (WhatsApp, SMS) non devono portare via la visita
  p.context().on("page", (pg) => { if (pg !== p) pg.close().catch(() => {}); });
  await h.valuta(() => { window.openUrl = () => {}; });
});
passo("schermata d'entrata", "blocco-intro", async (p, h) => { await h.aspetta("#lock:not([hidden])"); await h.pausa(500); });
passo("entra e tutorial al primo avvio", "tutorial", async (p, h) => {
  await h.clic("#unlockBtn", { attesa: 300 });
  await h.aspetta("#tut:not([hidden])");
  await h.valuta(() => { const v = document.querySelector("#tut video"); if (v) v.dispatchEvent(new Event("ended")); });
  await h.pausa(200);
  await h.clic("#tut .tbar button"); // Salta
  await h.aspetta("#tut", "hidden");
});
passo("scheda Questo mese vuota", "tab:mese", async (p, h) => { await h.tab(1); await h.aspetta("#view .empty"); });
passo("scheda Abbonamenti vuota", "tab:abbonamenti", async (p, h) => { await h.tab(2); await h.aspetta("#view .empty"); });
passo("scheda Statistiche vuota", "tab:statistiche", async (p, h) => { await h.tab(3); await h.aspetta("#view .empty"); });
passo("scheda Promemoria vuota (con avviso web)", "tab:promemoria", async (p, h) => {
  await h.tab(4); await h.aspetta("#view .empty");
  await h.clicSe("#view .hint button"); // chiude l'avviso "sul web le notifiche non arrivano"
  await h.clic("#view .empty .btn"); // crea il promemoria del 1° del mese
  await h.aspetta("#view .group");
});

// ---------------------------------------------------------------- 2. foglio "Nuovo abbonamento"
passo("nuovo abbonamento: apertura, errori, periodicita'", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.tab(2);
  await h.clic("#view .empty .btn:not(.ghost)"); // "Aggiungi abbonamento"
  await h.aspetta("#sheet:not([hidden])");
  await h.compila("#fName", "Zeta Stream");
  await h.clic("#shBody .row > span.grow.link >> nth=1"); // "Dividi in parti uguali" senza costo: avviso
  await h.compila("#shBody input.in.num >> nth=0", "99999999"); // importo massimo: avviso
  await h.compila("#shBody input.in.num >> nth=0", "24.50");
  for (const i of [1, 2, 3, 0]) await h.clic(`${T_SEG(0)} >> button >> nth=${i}`); // Mese, 3 mesi, 6 mesi, Anno, poi Mese
  await h.clic(`${T_SEG(0)} >> button >> nth=3`); // Anno: compare "Rinnovo"
  await h.scegli("#shBody select >> nth=0", "3"); // mese del rinnovo
  await h.clic(`${T_SEG(1)} >> button >> nth=1`); // "Tutto al rinnovo"
  await h.clic(`${T_SEG(1)} >> button >> nth=0`); // "Una rata al mese"
  await h.clic(`${T_SEG(0)} >> button >> nth=0`);
  await h.clic("#shBody .cat >> nth=3"); await h.clic("#shBody .cat >> nth=1");
});
passo("nuovo abbonamento: persone e quote", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.compila("#shBody input.in.left.box >> nth=0", "Anna");
  await h.compila("#shBody input.in.num.box >> nth=0", "30"); // quote oltre il costo: errore
  await h.compila("#shBody input.in.num.box >> nth=0", "5");
  await h.clic("#shBody .row > span.grow.link >> nth=0"); // + Aggiungi persona
  await h.compila("#shBody input.in.left.box >> nth=1", "anna"); // doppione: errore
  await h.compila("#shBody input.in.left.box >> nth=1", "Bruno");
  await h.clic("#shBody .row > span.grow.link >> nth=1"); // dividi in parti uguali
  await h.clic("#shBody .iconbtn >> nth=0"); // rimuove una persona
});
passo("nuovo abbonamento: data, prova gratuita, avvisi, promemoria", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.compila("#fStart", "2026-03-15", { cambia: true }); // mesi passati: compare l'interruttore
  await h.spunta("#swPastPaid", false); await h.spunta("#swPastPaid", true);
  await h.spunta("#swTrial", true); await h.compila("#trialEnd", "2026-07-20", { cambia: true });
  await h.spunta("#swTrial", false);
  await h.spunta("#swAlert", true);
  await h.clic("#shBody .stepper button >> nth=1"); await h.clic("#shBody .stepper button >> nth=0");
  await h.scegli("#shBody select[aria-label] >> nth=-1", "30");
  await h.spunta("#swOwnRem", true); await h.scegli("#remDay", "31"); await h.compila("#remTime", "08:30", { cambia: true });
  await h.aspetta("#shSave:not([disabled])");
  await h.clic("#shSave", { attesa: 300 });
  await h.aspetta("#sheet", "hidden");
});
passo("nuovo abbonamento: annulla", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.clic("#top .iconbtn"); await h.aspetta("#sheet:not([hidden])");
  await h.compila("#fName", "Da annullare");
  await h.clic("#shCancel", { attesa: 250 }); await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 3. dati di esempio (da Impostazioni) e modifica
passo("carica i dati di esempio da Impostazioni", "tab:impostazioni", async (p, h) => {
  await h.tab(5); await h.aspetta("#view .theme");
  await h.clic("#view .row > span.grow.link >> nth=-1"); // "Carica dati di esempio": con dati chiede di toccare di nuovo
  await h.clic("#view .row > span.grow.link >> nth=-1", { attesa: 300 });
  await h.aspetta("#view .row", "attached");
});
passo("modifica abbonamento", "foglio:modifica-abbonamento", async (p, h) => {
  await h.tab(2); await h.aspetta("#view .group .row");
  await h.clic("#view .group .row >> nth=0", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.compila("#shBody input.in.num >> nth=0", "31.80"); // cambia il costo: compare "Da quando vale il cambio"
  await h.scegli("#effBox select", "-1");
  await h.clic(`${T_SEG(0)} >> button >> nth=2`); // periodicita' diversa: cambia anche il rinnovo
  await h.clic(`${T_SEG(0)} >> button >> nth=0`);
  await h.spunta("#swTrial", true); await h.spunta("#swTrial", false);
  await h.spunta("#swAlert", true);
  await h.clic("#shBody .danger", { attesa: 100 }); // "Elimina": primo tocco, chiede conferma (non si conferma)
  await h.clic("#shCancel", { attesa: 250 }); await h.aspetta("#sheet", "hidden");
});
passo("modifica abbonamento: salva ed elimina", "foglio:modifica-abbonamento", async (p, h) => {
  await h.clic("#view .group .row >> nth=1", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.compila("#shBody input.in.num >> nth=0", "12.95");
  await h.clic("#shSave", { attesa: 300 }); await h.aspetta("#sheet", "hidden");
  await h.clic("#view .group .row >> nth=-1", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shBody .danger", { attesa: 100 }); await h.clic("#shBody .danger", { attesa: 300 }); // conferma ed elimina
  await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 4. schede con i dati
passo("Questo mese: persone, ritardi, azioni", "tab:mese", async (p, h) => {
  await h.tab(1); await h.aspetta("#view .group");
  await h.clicSe("#view .pastdrop >> nth=0"); await h.clicSe("#view .pastdrop >> nth=0");
  await h.clicSe("#view .group .row.indent .ck >> nth=0");
  await h.clic("#view .act >> nth=0"); await h.clic("#view .act >> nth=1"); await h.clic("#view .act >> nth=2", { attesa: 300 }); // WhatsApp, SMS, Copia
  await h.compila("#view input[type=tel] >> nth=0", "079 123 45 67 078 123 45 67", { cambia: true }); // due numeri: non valido
  await h.compila("#view input[type=tel] >> nth=0", "+41 79 123 45 67", { cambia: true });
  await h.clic("#view .group .row .ck >> nth=0"); await h.clicSe("#view .group .row .ck.on >> nth=0");
  await h.clicSe("#view .settled >> nth=0"); await h.clicSe("#view .settled.open >> nth=0");
});
passo("Questo mese: mesi passati e futuri", "tab:mese", async (p, h) => {
  await h.clic("#top .iconbtn >> nth=0"); await h.clic("#top .iconbtn >> nth=0"); // ‹ ‹
  await h.clic("#top .iconbtn >> nth=1"); // Oggi
  await h.clic("#top .iconbtn >> nth=-1"); await h.clic("#top .iconbtn >> nth=-1"); // › ›: mese futuro
  await h.clic("#top .iconbtn >> nth=1"); // Oggi
  for (let i = 0; i < 12; i++) await h.clicSe("#view .group:has(.acts) > .row:has(> span.grow.link) >> nth=0", { attesa: 60 }); // "Segna tutto pagato" a tutti: Tutti in pari
  await h.aspetta("#view .summary");
});
passo("scheda Abbonamenti", "tab:abbonamenti", async (p, h) => { await h.tab(2); await h.aspetta("#view .group .row"); });
passo("scheda Statistiche", "tab:statistiche", async (p, h) => { await h.tab(3); await h.aspetta("#view .donut"); await h.valuta(() => { document.getElementById("view").scrollTop = 9999; }); await h.pausa(200); });

// ---------------------------------------------------------------- 5. Promemoria
passo("Promemoria: elenco, calendario, interruttore", "tab:promemoria", async (p, h) => {
  await h.tab(4); await h.aspetta("#view .cal");
  await h.clic("#view .calhead button >> nth=1"); await h.clic("#view .calhead button >> nth=0"); await h.clic("#view .calhead button >> nth=0");
  await h.clic("#view .calhead button >> nth=1");
  await h.spunta("#view input.switch >> nth=0", false); await h.spunta("#view input.switch >> nth=0", true);
});
passo("Promemoria: nuovo, ripetizioni, fine, fine settimana, ora, abbonamenti", "foglio:promemoria", async (p, h) => {
  await h.clic("#top .iconbtn"); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shBody .cal button.d >> nth=4"); await h.clic("#shBody .lastday");
  await h.clic("#shBody .calhead button >> nth=1"); await h.clic("#shBody .calhead button >> nth=0");
  await h.clic(`${T_SEG(0)} >> button >> nth=1`); await h.clic(`${T_SEG(0)} >> button >> nth=0`); // Solo una volta / Ogni mese
  await h.clic(`${T_SEG(1)} >> button >> nth=1`); // Dopo N volte
  await h.clic("#shBody .stepper button >> nth=1"); await h.clic("#shBody .stepper button >> nth=0"); await h.clic("#shBody .chip >> nth=1");
  await h.clic(`${T_SEG(1)} >> button >> nth=2`); await h.compila("#endDate", "2027-02-10", { cambia: true }); // In una data
  await h.clic(`${T_SEG(1)} >> button >> nth=0`);
  for (const i of [1, 2, 0]) await h.clic(`${T_SEG(2)} >> button >> nth=${i}`); // fine settimana
  await h.compila("#remTime", "07:15", { cambia: true }); await h.clic("#shBody .chips .chip >> nth=-1");
  await h.compila("#shBody .group .row input.in.left >> nth=0", "Titolo prova");
  await h.spunta("#allSw", false); await h.clic("#shBody .row[role=checkbox] >> nth=0"); await h.clic("#shBody .row[role=checkbox] >> nth=0");
  await h.clic("#shBody .row[role=checkbox] >> nth=1"); await h.spunta("#allSw", true);
  await h.aspetta("#shSave:not([disabled])");
  await h.clic("#shSave", { attesa: 300 }); await h.aspetta("#sheet", "hidden");
});
passo("Promemoria: modifica ed elimina", "foglio:promemoria", async (p, h) => {
  await h.clic("#view .group >> nth=1 >> .row .grow >> nth=0", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shCancel", { attesa: 250 });
  await h.clic("#view .group >> nth=1 >> .row .grow >> nth=-1", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shBody .danger", { attesa: 100 }); await h.clic("#shBody .danger", { attesa: 300 });
  await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 6. Impostazioni
passo("Impostazioni: temi, colori, sfondo, aspetto", "tema", async (p, h) => {
  await h.tab(5); await h.aspetta("#view .theme");
  const n = await p.locator("#view .theme").count();
  for (let i = 0; i < n; i++) { await h.clic(`#view .theme >> nth=${i}`, { attesa: 180 }); await h.tab(5); }
  await h.clic("#view .theme >> nth=0", { attesa: 200 }); // torna al predefinito
  await h.clic("#view .swatches button >> nth=2"); await h.clic("#view .swatches label");
  await h.valuta(() => { const i = document.querySelector('#view .swatches input[type=color]'); if (i) { i.value = "#123456"; i.dispatchEvent(new Event("change", { bubbles: true })); } });
  await h.clic("#view .swatches button >> nth=0");
  for (let i = 0; i < 3; i++) await h.clic(`#view .group:has(.swatches) .seg button >> nth=${i}`); // sfondo
  await h.clic("#view .group:has(.seg) .seg:not(#lockSeg) >> nth=0"); // la riga Aspetto e' una scelta a due
});
passo("Impostazioni: aspetto chiaro/scuro", "tema", async (p, h) => {
  const segs = p.locator("#view .seg");
  for (let k = 0; k < (await segs.count()); k++) { if (await segs.nth(k).locator("button").count() === 2 && !(await segs.nth(k).evaluate((e) => e.id === "lockSeg"))) { await h.clic(`#view .seg >> nth=${k} >> button >> nth=1`); await h.clic(`#view .seg >> nth=${k} >> button >> nth=0`); break; } }
});
passo("Impostazioni: messaggi, firma, numeri", null, async (p, h) => {
  await h.compila("#set-twint", "079 123 45 67", { cambia: true }); await h.compila("#set-sign", "Ugo", { cambia: true });
  await h.compila("#view input[type=tel] >> nth=0", "079 123 45 67 078 123 45 67", { cambia: true }); await h.compila("#view input[type=tel] >> nth=0", "+41 78 000 00 00", { cambia: true });
});
passo("Impostazioni: codice di accesso (imposta)", "blocco-pin", async (p, h) => {
  await h.tab(5); await h.clic("#lockSeg button >> nth=2", { attesa: 300 }); await h.aspetta("#sheet:not([hidden]) .pad");
  await h.codice("#shBody", "1111"); // troppo facile
  await h.codice("#shBody", PIN_OK); await h.codice("#shBody", "2581"); // i codici non coincidono
  await h.codice("#shBody", PIN_OK); await h.codice("#shBody", PIN_OK);
  await h.aspetta("#sheet", "hidden", 6000);
  await h.tab(5);
  for (const i of [1, 2, 0]) await h.clic(`#view .group:has(#lockSeg) .row:nth-child(2) .seg button >> nth=${i}`); // Richiedi: subito / 1 min / 5 min
});
passo("Impostazioni: cambia codice (conferma)", "blocco-pin", async (p, h) => {
  await h.clic("#view .group:has(#lockSeg) .row >> nth=-1", { attesa: 300 }); // "Cambia codice"
  await h.aspetta("#sheet:not([hidden]) .pad");
  await h.codice("#shBody", "0000"); // sbagliato
  await h.codice("#shBody", PIN_OK);
  await h.aspetta("#sheet:not([hidden]) .pad"); // ora il foglio "scegli un codice"
  await h.clic("#shCancel", { attesa: 250 }); await h.aspetta("#sheet", "hidden");
});
passo("Backup: esporta e CSV", "csv", async (p, h) => {
  await h.tab(5);
  const sc = async (n) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 3000 }).catch(() => null), h.clic(`#view .row > span.grow.link >> nth=${n}`, { attesa: 350 })]); return d; };
  await sc(-5); // Esporta backup
  await h.tab(5); await sc(-3); // CSV
});
passo("Backup: importa", "backup-importa", async (p, h) => {
  await h.tab(5);
  const importa = async (nome, testo, conferma) => {
    const [fc] = await Promise.all([p.waitForEvent("filechooser", { timeout: 3000 }).catch((e) => { h.ko("selettore file", e); return null; }), h.clic("#view .row > span.grow.link >> nth=-4", { attesa: 100 })]);
    if (!fc) return;
    await fc.setFiles({ name: nome, mimeType: "application/json", buffer: Buffer.from(testo) }); await h.pausa(500);
    if (await h.foglioAperto()) { if (conferma) await h.clic("#shSave", { attesa: 400 }); else await h.clic("#shCancel", { attesa: 250 }); }
  };
  await importa("x.json", "non e' json"); // "non e' un backup"
  await importa("x.json", '{"v":2}');
  await importa("backup.json", BACKUP_VUOTO, false); // si apre il foglio e si annulla
  const dati = await h.valuta(() => JSON.stringify({ ...S, settings: withoutLock(S.settings), exportedAt: new Date().toISOString() }));
  await h.tab(5); await importa("backup.json", dati || BACKUP_VUOTO, true); // sostituisce
  await h.tab(5);
});
passo("Impostazioni: tutorial da Aiuto", "tutorial", async (p, h) => {
  await h.tab(5); await h.clic("#view .row > span.grow.link >> nth=-2", { attesa: 300 }); await h.aspetta("#tut:not([hidden])");
  await h.clic("#tut .tfoot .alt"); await h.valuta(() => { const v = document.querySelector("#tut video"); if (v) v.dispatchEvent(new Event("ended")); });
  await h.clic("#tut .tbar button"); await h.aspetta("#tut", "hidden");
});
passo("blocco con codice all'apertura", "blocco-pin", async (p, h) => {
  await ricarica(p); await h.aspetta("#lock:not([hidden]) .pad");
  await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); // 5 errori: attesa
  await h.valuta(() => { pinFails = 0; pinWaitUntil = 0; savePinFails(); });
  await h.codice("#lockPin", "0000"); // un errore normale
  await h.codice("#lockPin", PIN_OK);
  await h.aspetta("#lock", "hidden", 6000);
});
passo("togli il codice", "blocco-pin", async (p, h) => {
  await h.tab(5); await h.clic("#lockSeg button >> nth=0", { attesa: 300 }); await h.aspetta("#sheet:not([hidden]) .pad");
  await h.codice("#shBody", PIN_OK); await h.aspetta("#sheet", "hidden", 6000);
});
passo("Impostazioni: cancella tutti i dati e rimetti l'esempio", null, async (p, h) => {
  await h.tab(5); await h.clic("#view .row > .danger >> nth=0", { attesa: 100 }); await h.clic("#view .row > .danger >> nth=0", { attesa: 300 });
  await h.tab(5); await h.clic("#view .row > span.grow.link >> nth=-1", { attesa: 400 }); // senza dati non chiede conferma
});

// ---------------------------------------------------------------- 7. Android (notifiche, sollecito, blocco biometrico) e iPhone (avviso Home)
const ANDROID = () => {
  const st = { d: window.__seed };
  const sched = [];
  window.__sched = sched; window.__notifOk = false; window.__authOk = false; window.__pending = [];
  window.Android = {
    loadData: () => st.d, saveData: (j) => { st.d = j; return true; }, scheduleAll: (j) => sched.push(j), setPrivacy() {}, vibrate() {}, setBars() {}, isNightMode: () => false,
    notificationsAllowed: () => window.__notifOk, requestNotifications() { window.__notifOk = true; setTimeout(() => window.onNotificationsChanged && window.onNotificationsChanged(), 30); },
    takePending: () => { const l = JSON.stringify(window.__pending); window.__pending = []; return l; }, hasLock: () => true,
    authenticate() { setTimeout(() => window.onAuthResult(window.__authOk), 40); }, openUrl() {}, copy() {}, saveFile() { setTimeout(() => window.onFileSaved && window.onFileSaved(true), 30); }, openFile() {},
  };
};
passo("Android: notifiche, sollecito, blocco biometrico", "notifiche", async (p, h) => {
  const browser = p.context().browser();
  const dati = await h.valuta(() => localStorage.getItem("qa.data.v1"));
  if (!browser || !dati) { h.ko("Android", "senza browser o dati"); return; }
  const seed = JSON.parse(dati); seed.settings = { ...seed.settings, lockMode: "bio", lock: true, tutorialSeen: true, hideNotif: false };
  const lingua = await h.valuta(() => navigator.language);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: lingua || "it-CH", serviceWorkers: "block" });
  const q = await ctx.newPage(); const hq = aiuti(q, [], "Android");
  const errori = []; const ko = (c, e) => { errori.push(c); h.ko("Android " + c, e); };
  try {
    await q.addInitScript(() => { window.__chiavi = new Set(); });
    await q.addInitScript(([s, f]) => { window.__seed = s; (0, eval)("(" + f + ")()"); }, [JSON.stringify(seed), ANDROID.toString()]);
    await q.clock.install({ time: new Date("2026-06-15T10:00:00") }).catch(() => {});
    const url = p.url();
    await q.goto(url);
    // blocco biometrico: primo tentativo non riuscito, poi riuscito
    await q.waitForSelector("#lock:not([hidden])", { timeout: 5000 }).catch((e) => ko("blocco", e));
    await q.waitForTimeout(1500);
    await q.evaluate(() => { window.__authOk = true; }); await q.click("#unlockBtn", { timeout: 3000 }).catch((e) => ko("sblocca", e));
    await q.waitForSelector("#lock", { state: "hidden", timeout: 6000 }).catch((e) => ko("blocco aperto", e));
    // Promemoria: richiesta del permesso
    const tabQ = (i) => q.click(`#tabbar button:nth-child(${i})`, { timeout: 2500 }).catch((e) => ko("scheda " + i, e));
    await tabQ(4); await q.waitForTimeout(250);
    await q.click("#view .row > span.grow.link", { timeout: 2000 }).catch((e) => ko("attiva notifiche", e)); await q.waitForTimeout(400);
    // pagamenti segnati dalla notifica (uno, poi piu' d'uno)
    await q.evaluate(() => { const s = S.subs[0], k = peopleFor(2026, 5)[0]; window.__pending = [{ s: s.id, m: "2026-06", p: k.key, a: 5, at: Date.now() }]; window.onPendingPayments(); });
    await q.waitForTimeout(300);
    await q.evaluate(() => { const l = []; for (const q of peopleFor(2026, 5)) for (const i of q.items) l.push({ s: i.sub.id, m: "2026-06", p: q.key, a: i.share, at: Date.now() }); window.__pending = l.slice(1, 4); window.onPendingPayments(); });
    await q.waitForTimeout(300);
    await q.evaluate(() => { window.onFileSaved(true); window.onFileSaved(false); window.onAppPause(); window.onAppResume(120000); });
    await q.waitForTimeout(400);
    // Impostazioni: sollecito e nascondi importi
    await tabQ(5); await q.waitForTimeout(250);
    const nF = await q.locator("#view .group:has(.seg) .seg").count();
    for (let k = 0; k < nF; k++) { const seg = q.locator("#view .seg").nth(k); const bs = await seg.locator("button").count(); if (bs === 5 && !(await seg.evaluate((e) => e.id === "lockSeg"))) { for (const i of [0, 1, 2, 3, 4]) await q.click(`#view .seg >> nth=${k} >> button >> nth=${i}`, { timeout: 2000 }).catch((e) => ko("sollecito", e)); break; } }
    await q.click("#swHideNotif", { force: true, timeout: 2000 }).catch((e) => ko("nascondi importi", e)); await q.waitForTimeout(300);
    await q.click("#swHideNotif", { force: true, timeout: 2000 }).catch((e) => ko("nascondi importi", e)); await q.waitForTimeout(300);
    // Impostazioni dall'app Android: Face ID/impronta, codice, backup, apertura file
    await q.click("#lockSeg button >> nth=0", { timeout: 2500 }).catch((e) => ko("accesso nessuno", e)); await q.waitForTimeout(300);
    await q.evaluate(() => { window.__authOk = false; });
    await q.click("#lockSeg button >> nth=1", { timeout: 2500 }).catch((e) => ko("accesso bio", e)); await q.waitForTimeout(400);
    await q.evaluate(() => { window.__authOk = true; });
    await q.click("#lockSeg button >> nth=1", { timeout: 2500 }).catch((e) => ko("accesso bio 2", e)); await q.waitForTimeout(400);
    await q.click("#view .row > span.grow.link >> nth=-5", { timeout: 2500 }).catch((e) => ko("backup", e)); await q.waitForTimeout(300); // Esporta
    await q.click("#view .row > span.grow.link >> nth=-4", { timeout: 2500 }).catch((e) => ko("importa", e)); await q.waitForTimeout(300);
    await q.evaluate((t) => window.onFileOpened(t), BACKUP_VUOTO); await q.waitForTimeout(400);
    if (await q.locator("#sheet:not([hidden])").count()) await q.click("#shCancel", { timeout: 2000 }).catch((e) => ko("annulla importa", e));
    await q.waitForTimeout(300);
    // Questo mese e Promemoria con avvisi di rinnovo / prova (testi delle notifiche programmate)
    await tabQ(1); await q.waitForTimeout(250); await tabQ(4); await q.waitForTimeout(250);
    await q.evaluate(() => { scheduleNotifications(); });
    await q.waitForTimeout(500);
    const ks = await q.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
  } finally { await ctx.close().catch(() => {}); }
  if (errori.length) throw new Error(`Android: ${errori.length} elementi non trovati`);
});
passo("iPhone: suggerimento 'aggiungi alla Home'", "ios-home", async (p, h) => {
  const browser = p.context().browser();
  const dati = await h.valuta(() => localStorage.getItem("qa.data.v1"));
  if (!browser || !dati) { h.ko("iPhone", "senza browser o dati"); return; }
  const seed = JSON.parse(dati); seed.settings = { ...seed.settings, tutorialSeen: true, lockMode: "nessuno", lock: false, hideHomeHint: false };
  const lingua = await h.valuta(() => navigator.language);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: lingua || "it-CH", serviceWorkers: "block", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", isMobile: true, hasTouch: true });
  const q = await ctx.newPage(); let ko = null;
  try {
    await q.addInitScript(() => { window.__chiavi = new Set(); });
    await q.addInitScript((s) => { try { if (!sessionStorage.getItem("__s")) { localStorage.setItem("qa.data.v1", s); sessionStorage.setItem("__s", "1"); } } catch (e) {} }, JSON.stringify(seed));
    await q.clock.install({ time: new Date("2026-06-15T10:00:00") }).catch(() => {});
    await q.goto(p.url());
    await q.waitForSelector("#lock", { state: "hidden", timeout: 7000 }).catch((e) => { ko = e; });
    await q.waitForSelector("#view .hint", { timeout: 3000 }).catch((e) => { ko = e; });
    await q.click("#tabbar button:nth-child(5)", { timeout: 2000 }).catch((e) => { ko = e; }); await q.waitForTimeout(300);
    await q.click("#view .hint button", { timeout: 1500 }).catch(() => {});
    const ks = await q.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
  } finally { await ctx.close().catch(() => {}); }
  if (ko) throw ko;
});

// ---------------------------------------------------------------- la visita
async function visita(page) {
  const esito = { fatti: [], saltati: [], copertura: [] };
  page.__visita = esito;
  for (const s of PASSI) {
    const errori = [];
    const h = aiuti(page, errori, s.nome);
    try { await s.run(page, h); } catch (e) { errori.push(String(e && e.message || e).split("\n")[0]); process.stderr.write(`visita: il passo "${s.nome}" si e' interrotto: ${errori[errori.length - 1]}\n`); }
    if (errori.length) esito.saltati.push({ passo: s.nome, errori });
    else { esito.fatti.push(s.nome); if (s.copertura && !esito.copertura.includes(s.copertura)) esito.copertura.push(s.copertura); }
    // un foglio rimasto aperto dopo un errore non deve bloccare i passi seguenti
    try { if (errori.length) { await h.chiudiFoglio(); if (await page.locator("#tut:not([hidden])").count()) await page.click("#tut .tbar button", { timeout: 1000 }).catch(() => {}); } } catch (e) {}
  }
  // tab: copertura delle schede aperte
  for (const t of ["tab:mese", "tab:abbonamenti", "tab:statistiche", "tab:promemoria", "tab:impostazioni"]) if (!esito.copertura.includes(t)) process.stderr.write(`visita: copertura mancante ${t}\n`);
}

module.exports = { visita, PASSI, passo, aiuti };
