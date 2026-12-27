// Visita completa dell'app: cammina ogni scheda, apre ogni foglio (nuovo abbonamento, modifica, promemoria), le Impostazioni
// (tutte le sezioni), il tutorial, il blocco con codice, backup e CSV, le notifiche e il selettore dei temi.
// Serve a far riempire window.__chiavi (T/Tn la riempiono se esiste) e a controllare, in altre lingue, che tutto si apra.
//
// Uso: la pagina deve avere window.__chiavi = new Set() impostato PRIMA del caricamento (addInitScript) ed essere appena aperta:
//   await page.addInitScript(() => { window.__chiavi = new Set(); }); await page.goto(url); await visita(page);
// visita(page) non restituisce nulla; visita(page, { registra: true }) restituisce invece { "<passo> · <momento>": "<testo visibile>" }:
// il testo visibile di ogni schermata/foglio/passo (document.body.innerText normalizzato + placeholder, aria-label, title, alt e valori dei
// campi degli elementi visibili, in ordine di DOM) e, separati, i messaggi dei toast emessi in ogni passo ("<passo> · toast").
// Serve a confrontare l'app con uno snapshot (test/lingue/snapshot-it.json) e a provare che in un'altra lingua (dizionario vuoto) il testo non cambi.
// (Il tutto e' deterministico: data fissata dal chiamante, nessun testo dipende dall'ora della prova.)
// Un passo che non trova un elemento scrive un avviso su stderr e va avanti (mai un crash);
// l'esito sta in page.__visita = { fatti: [nomi], saltati: [{passo, errori}], copertura: [etichette] }.
// L'elenco PASSI e' una lista di dati: per estenderlo basta aggiungere voci con passo(nome, copertura, async (p, h) => {...}).
// I selettori usano classi, id e posizione (non i testi), cosi' valgono in tutte le lingue.
"use strict";

const PASSI = [];
/** Registra un passo: nome, etichetta di copertura (o null) e la funzione che lo esegue. */
const passo = (nome, copertura, run, opz = {}) => PASSI.push({ nome, copertura, run, senzaRegistro: !!opz.senzaRegistro });

const PIN_OK = "2580";
/** Ora fissa della visita: le 10:00 a Zurigo (fuso delle prove), con scostamento esplicito cosi' non dipende dal fuso di chi lancia la prova. */
const ORA_FISSA = new Date("2026-06-15T10:00:00+02:00");
const BACKUP_VUOTO = JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { lang: "auto" }, exportedAt: "2026-06-01T10:00:00.000Z" });

// ---------------------------------------------------------------- registrazione del testo visibile
// Il registro (etichetta -> testo) e' un oggetto per visita, passato ai passi con aiuti(..., reg): due visite possono girare insieme nello stesso processo.
function metti(reg, etichetta, testo) { if (!reg) return; let k = etichetta, n = 2; while (k in reg) k = `${etichetta} #${n++}`; reg[k] = testo; }
/** Eseguita nella pagina: testo visibile normalizzato + attributi visibili. Il toast e' escluso (dipende dal tempo): lo registra l'aggancio ai toast. */
const CATTURA = () => {
  const norm = (s) => String(s).replace(/\u00a0/g, " ").split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
  const vis = (e) => { if (!e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== "hidden" && cs.display !== "none"; };
  const t = document.getElementById("toast"), era = t ? t.hidden : true; if (t) t.hidden = true;
  const righe = norm(document.body.innerText); if (t) t.hidden = era;
  const attrs = [];
  for (const e of document.body.querySelectorAll("[placeholder],[aria-label],[title],[alt],input,textarea")) {
    if (!vis(e) || e.id === "toast") continue;
    for (const a of ["placeholder", "aria-label", "title", "alt"]) { const v = e.getAttribute(a); if (v && v.trim()) attrs.push(`@${a}: ${v.replace(/\u00a0/g, " ").trim()}`); }
    if (e.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),textarea") && e.value) attrs.push(`@valore: ${e.value}`);
  }
  return righe.join("\n") + (attrs.length ? "\n--\n" + attrs.join("\n") : "");
};
/** Eseguita nella pagina: ogni toast emesso finisce in window.__toasts (il testo come appare, dopo la traduzione). */
const AGGANCIA_TOAST = (vecchi) => {
  if (!window.toast.__orig) {
    const o = window.toast; const w = function () { const r = o.apply(this, arguments); const t = document.getElementById("toast"); window.__toasts.push(t ? t.textContent : ""); return r; };
    w.__orig = o; window.toast = w;
  }
  window.__toasts = (vecchi || []).slice();
};
async function catturaPagina(p) { try { return await p.evaluate(CATTURA); } catch (e) { return "(pagina non leggibile: " + String(e && e.message || e).split("\n")[0] + ")"; } }
async function agganciaToast(p, vecchi) { try { await p.evaluate(AGGANCIA_TOAST, vecchi || []); } catch (e) {} }
async function raccogliToast(p) { try { return await p.evaluate(() => { const l = window.__toasts || []; window.__toasts = []; return l; }); } catch (e) { return []; } }

// ---------------------------------------------------------------- aiuti
/** Aiuti passati a ogni passo: non lanciano mai; registrano l'errore e vanno avanti. */
function aiuti(p, errori, nome, reg = null) {
  const ko = (cosa, e) => { const msg = `${cosa}: ${String(e && e.message || e).split("\n")[0]}`; errori.push(msg); process.stderr.write(`visita: avviso nel passo "${nome}": ${msg}\n`); return false; };
  const h = {
    ko, reg,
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
    async scegli(sel, v, o = {}) { try { await p.locator(sel).nth(o.n || 0).selectOption(v, { timeout: 2500 }); await p.waitForFunction(() => ![...document.querySelectorAll("select")].some((x) => x.__rinvio), null, { timeout: 3000 }); await p.waitForTimeout(50); /* i select applicano la scelta dopo 300 ms (dopoSelect) */ } catch (e) { return ko(`scegli ${sel}`, e); } await p.waitForTimeout(80); return true; },
    async spunta(sel, on = true, o = {}) { try { await p.locator(sel).nth(o.n || 0).setChecked(on, { timeout: 2500, force: true }); } catch (e) { return ko(`spunta ${sel}`, e); } await p.waitForTimeout(80); return true; },
    async aspetta(sel, stato = "visible", timeout = 4000) { try { await p.waitForSelector(sel, { state: stato, timeout }); return true; } catch (e) { return ko(`attesa ${sel} (${stato})`, e); } },
    async valuta(fn, arg) { try { return await p.evaluate(fn, arg); } catch (e) { ko("valuta", e); return undefined; } },
    tab: (i) => h.clic(`#tabbar button:nth-child(${i})`, { attesa: 200 }),
    /** Tastierino del codice dentro il contenitore `host`. */
    async codice(host, cifre) { for (const c of cifre) await h.clic(`${host} .pad button:text-is("${c}")`, { attesa: 40 }); await p.waitForTimeout(450); },
    foglioAperto: () => p.locator("#sheet:not([hidden])").count().then((n) => n > 0),
    /** "Annulla" fino a chiudere: con modifiche non salvate il primo tocco avvisa soltanto, il secondo (non subito: un doppio tocco non conta) chiude. */
    async annulla() { await h.clic("#shCancel", { attesa: 250 }); if (await h.foglioAperto()) { await p.waitForTimeout(450); await h.clic("#shCancel", { attesa: 250 }); } },
    async chiudiFoglio() { if (await h.foglioAperto()) await h.annulla(); },
    /** Registra il testo visibile della pagina (o di `pagina`) con il nome del momento; senza registrazione non fa nulla. */
    async registra(momento, pagina = p) { if (reg) metti(reg, `${nome} · ${momento}`, await catturaPagina(pagina)); },
    /** Registra un testo qualsiasi (per esempio un toast ancora visibile). */
    nota(momento, testo) { metti(reg, `${nome} · ${momento}`, String(testo)); },
    /** Registra e svuota i toast emessi da `pagina` dopo l'ultima raccolta. */
    async toast(pagina = p, momento = "toast") { if (!reg) return; const l = await raccogliToast(pagina); if (l.length) metti(reg, `${nome} · ${momento}`, l.join("\n")); },
    /** Chiave aggiunta a mano (testi che non passano da T). */
    async segna(...ks) { await p.evaluate((a) => { if (window.__chiavi) a.forEach((k) => window.__chiavi.add(k)); }, ks); },
  };
  return h;
}
const T_SEG = (i) => `#shBody .seg >> nth=${i}`;

/** Ricarica la pagina conservando window.__chiavi (l'init script la azzererebbe). */
async function ricarica(p) {
  const ks = await p.evaluate(() => [...(window.__chiavi || [])]);
  const ts = await raccogliToast(p);
  await p.reload();
  await agganciaToast(p, ts);
  await p.evaluate((a) => { window.__chiavi = window.__chiavi || new Set(); a.forEach((k) => window.__chiavi.add(k)); }, ks);
}

// ---------------------------------------------------------------- 1. avvio, tutorial, schede vuote
passo("preparazione", null, async (p, h) => {
  // le uscite dalla pagina (WhatsApp, SMS) non devono portare via la visita
  p.context().on("page", (pg) => { if (pg !== p) pg.close().catch(() => {}); });
  await h.valuta(() => { window.openUrl = () => {}; });
  await agganciaToast(p);
});
passo("schermata d'entrata", "blocco-intro", async (p, h) => { await h.aspetta("#lock:not([hidden])"); await h.pausa(500); });
passo("entra e tutorial al primo avvio", "tutorial", async (p, h) => {
  await h.clic("#unlockBtn", { attesa: 300 });
  await h.aspetta("#tut:not([hidden])");
  await h.registra("tutorial: primo avvio");
  await h.valuta(() => { const v = document.querySelector("#tut video"); if (v) v.dispatchEvent(new Event("ended")); });
  await h.pausa(200);
  await h.registra("tutorial: dopo il video");
  await h.clic("#tut .tbar button"); // Salta
  await h.aspetta("#tut", "hidden");
});
passo("scheda Questo mese vuota", "tab:mese", async (p, h) => { await h.tab(1); await h.aspetta("#view .empty"); });
passo("scheda Abbonamenti vuota", "tab:abbonamenti", async (p, h) => { await h.tab(2); await h.aspetta("#view .empty"); });
passo("scheda Statistiche vuota", "tab:statistiche", async (p, h) => { await h.tab(3); await h.aspetta("#view .empty"); });
passo("scheda Promemoria vuota (con avviso web)", "tab:promemoria", async (p, h) => {
  await h.tab(4); await h.aspetta("#view .empty");
  await h.registra("vuota con avviso web");
  await h.clicSe("#view .hint button"); // chiude l'avviso "sul web le notifiche non arrivano"
  await h.clic("#view .empty .btn"); // crea il promemoria del 1° del mese
  await h.aspetta("#view .group");
});

// ---------------------------------------------------------------- 2. foglio "Nuovo abbonamento"
passo("nuovo abbonamento: apertura, errori, periodicita'", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.tab(2);
  await h.clic("#view .empty .btn:not(.ghost)"); // "Aggiungi abbonamento"
  await h.aspetta("#sheet:not([hidden])");
  await h.registra("foglio aperto");
  await h.compila("#fName", "Zeta Stream");
  await h.clic("#shBody .row > span.grow.link >> nth=1"); // "Dividi in parti uguali" senza costo: avviso
  await h.registra("dividi senza costo");
  await h.compila("#shBody input.in.num >> nth=0", "99999999"); // importo massimo: avviso
  await h.registra("importo massimo");
  await h.compila("#shBody input.in.num >> nth=0", "24.50");
  for (const i of [1, 2, 3, 0]) await h.clic(`${T_SEG(0)} >> button >> nth=${i}`); // Mese, 3 mesi, 6 mesi, Anno, poi Mese
  await h.clic(`${T_SEG(0)} >> button >> nth=3`); // Anno: compare "Rinnovo"
  await h.registra("anno: rinnovo");
  await h.scegli("#shBody select >> nth=0", "3"); // mese del rinnovo
  await h.clic(`${T_SEG(1)} >> button >> nth=1`); // "Tutto al rinnovo"
  await h.registra("anno: tutto al rinnovo");
  await h.clic(`${T_SEG(1)} >> button >> nth=0`); // "Una rata al mese"
  await h.clic(`${T_SEG(0)} >> button >> nth=0`);
  await h.clic("#shBody .cat >> nth=3"); await h.clic("#shBody .cat >> nth=1");
});
passo("nuovo abbonamento: persone e quote", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.compila("#shBody input.in.left.box >> nth=0", "Anna");
  await h.compila("#shBody input.in.num.box >> nth=0", "30"); // quote oltre il costo: errore
  await h.registra("quote oltre il costo");
  await h.compila("#shBody input.in.num.box >> nth=0", "5");
  await h.clic("#shBody .row > span.grow.link >> nth=0"); // + Aggiungi persona
  await h.compila("#shBody input.in.left.box >> nth=1", "anna"); // doppione: errore
  await h.registra("nome doppio");
  await h.compila("#shBody input.in.left.box >> nth=1", "Bruno");
  await h.registra("due persone");
  await h.clic("#shBody .row > span.grow.link >> nth=1"); // dividi in parti uguali
  await h.clic("#shBody .iconbtn >> nth=0"); // rimuove una persona
});
passo("nuovo abbonamento: data, prova gratuita, avvisi, promemoria", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.compila("#fStart", "2026-03-15", { cambia: true }); // mesi passati: compare l'interruttore
  await h.registra("mesi passati");
  await h.spunta("#swPastPaid", false); await h.registra("mesi passati: da pagare"); await h.spunta("#swPastPaid", true);
  await h.spunta("#swTrial", true); await h.compila("#trialEnd", "2026-07-20", { cambia: true });
  await h.registra("prova gratuita");
  await h.spunta("#swTrial", false);
  await h.spunta("#swAlert", true);
  await h.registra("avviso di rinnovo");
  await h.clic("#shBody .stepper button >> nth=1"); await h.clic("#shBody .stepper button >> nth=0");
  await h.scegli("#shBody select[aria-label] >> nth=-1", "30");
  await h.spunta("#swOwnRem", true); await h.scegli("#remDay", "31"); await h.compila("#remTime", "08:30", { cambia: true });
  await h.registra("promemoria proprio");
  await h.aspetta("#shSave:not([disabled])");
  await h.clic("#shSave", { attesa: 300 });
  await h.aspetta("#sheet", "hidden");
});
passo("nuovo abbonamento: annulla", "foglio:nuovo-abbonamento", async (p, h) => {
  await h.clic("#top .iconbtn"); await h.aspetta("#sheet:not([hidden])");
  await h.compila("#fName", "Da annullare");
  await h.registra("nuovo abbonamento");
  await h.annulla(); await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 3. dati di esempio (da Impostazioni) e modifica
passo("carica i dati di esempio da Impostazioni", "tab:impostazioni", async (p, h) => {
  await h.tab(5); await h.aspetta("#view .theme");
  await h.registra("impostazioni vuote");
  await h.clic("#view .row > span.grow.link >> nth=-1"); // "Carica dati di esempio": con dati chiede di toccare di nuovo
  await h.clic("#view .row > span.grow.link >> nth=-1", { attesa: 300 });
  await h.aspetta("#view .row", "attached");
});
/** La riga di un abbonamento nella scheda Abbonamenti, per nome (le righe sono raggruppate per tipo: la posizione non basta). */
const RIGA_ABB = (nome) => `#view .group .row:has(.ttl:has-text("${nome}"))`;
passo("modifica abbonamento", "foglio:modifica-abbonamento", async (p, h) => {
  await h.tab(2); await h.aspetta("#view .group .row");
  await h.clic(RIGA_ABB("Disney+"), { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.registra("modifica: foglio aperto");
  await h.compila("#shBody input.in.num >> nth=0", "31.80"); // cambia il costo: compare "Da quando vale il cambio"
  await h.registra("modifica: nuovo costo");
  await h.scegli("#effBox select", "-1");
  await h.registra("modifica: valido dal mese scorso");
  await h.clic(`${T_SEG(0)} >> button >> nth=2`); // periodicita' diversa: cambia anche il rinnovo
  await h.registra("modifica: semestre");
  await h.clic(`${T_SEG(0)} >> button >> nth=0`);
  await h.spunta("#swTrial", true); await h.registra("modifica: prova"); await h.spunta("#swTrial", false);
  await h.spunta("#swAlert", true);
  await h.registra("modifica: avviso");
  await h.clic("#shBody .danger", { attesa: 100 }); // "Elimina": primo tocco, chiede conferma (non si conferma)
  await h.registra("modifica: elimina, chiede conferma");
  await h.annulla(); await h.aspetta("#sheet", "hidden");
});
passo("modifica abbonamento: salva ed elimina", "foglio:modifica-abbonamento", async (p, h) => {
  await h.clic(RIGA_ABB("iCloud+ 2 TB"), { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.compila("#shBody input.in.num >> nth=0", "12.95");
  await h.clic("#shSave", { attesa: 300 }); await h.aspetta("#sheet", "hidden");
  await h.clic(RIGA_ABB("Spotify Family"), { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shBody .danger", { attesa: 100 }); await h.clic("#shBody .danger", { attesa: 300 }); // conferma ed elimina
  await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 4. schede con i dati
passo("Questo mese: persone, ritardi, azioni", "tab:mese", async (p, h) => {
  await h.tab(1); await h.aspetta("#view .group");
  await h.registra("elenco");
  await h.clicSe("#view .pastdrop >> nth=0"); await h.registra("mesi passati aperti"); await h.clicSe("#view .pastdrop >> nth=0");
  await h.clicSe("#view .group .row.indent .ck >> nth=0");
  await h.clic("#view .act >> nth=0"); await h.clic("#view .act >> nth=1"); await h.clic("#view .act >> nth=2", { attesa: 300 }); // WhatsApp, SMS, Copia
  await h.compila("#view input[type=tel] >> nth=0", "079 123 45 67 078 123 45 67", { cambia: true }); // due numeri: non valido
  await h.compila("#view input[type=tel] >> nth=0", "+41 79 123 45 67", { cambia: true });
  await h.registra("numero salvato");
  await h.clic("#view .group .row .ck >> nth=0"); await h.clicSe("#view .group .row .ck.on >> nth=0");
  await h.clicSe("#view .settled >> nth=0"); await h.clicSe("#view .settled.open >> nth=0");
});
passo("guscio: salvataggio non riuscito, altra scheda, copia e file", "errori-guscio", async (p, h) => {
  await h.tab(1); await h.aspetta("#view .group");
  // il salvataggio non riesce: la spunta torna com'era, compare l'avviso fisso
  await h.valuta(() => { window.__setItem = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === "qa.data.v1") throw new Error("pieno"); return window.__setItem.apply(this, arguments); }; });
  await h.clic("#view .group .row .ck >> nth=0", { attesa: 250 });
  await h.registra("salvataggio non riuscito");
  await h.valuta(() => { Storage.prototype.setItem = window.__setItem; });
  await h.clic("#view .group .row .ck >> nth=0", { attesa: 250 }); await h.clic("#view .group .row .ck >> nth=0", { attesa: 250 });
  await h.registra("salvataggio di nuovo possibile");
  // un'altra scheda del browser salva: la pagina rilegge i dati (senza e con un foglio aperto)
  const altraScheda = (n) => h.valuta((n) => { const j = JSON.parse(localStorage.getItem("qa.data.v1")); j.__prova = n; localStorage.setItem("qa.data.v1", JSON.stringify(j)); window.dispatchEvent(new StorageEvent("storage", { key: "qa.data.v1" })); }, n);
  await altraScheda(1); await h.pausa(200);
  await h.tab(2); await h.clic(RIGA_ABB("Disney+"), { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await altraScheda(2); await h.pausa(200);
  // copia del messaggio senza permesso e salvataggio del file con la condivisione del telefono
  await h.tab(1); await h.aspetta("#view .group");
  await h.valuta(() => { window.__wt = Clipboard.prototype.writeText; Clipboard.prototype.writeText = () => Promise.reject(new Error("no")); });
  await h.clic("#view .act >> nth=2", { attesa: 300 });
  await h.valuta(() => { Clipboard.prototype.writeText = window.__wt; });
  await h.valuta(() => { Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true }); Object.defineProperty(navigator, "share", { configurable: true, value: () => Promise.resolve() }); });
  await h.tab(5); await h.clic("#view .row > span.grow.link >> nth=-5", { attesa: 400 }); // Esporta backup
  await h.valuta(() => { delete navigator.canShare; delete navigator.share; });
  await h.tab(1);
});
passo("guscio: dati illeggibili all'avvio", "errori-avvio", async (p, h) => {
  const browser = p.context().browser(), lingua = await h.valuta(() => navigator.language);
  if (!browser) { h.ko("avvio", "senza browser"); return; }
  for (const [nome, bloccaBak] of [["con copia di sicurezza", false], ["senza copia di sicurezza", true]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: lingua || "it-CH", serviceWorkers: "block" });
    const q = await ctx.newPage(); const hq = aiuti(q, [], "guscio: dati illeggibili all'avvio", h.reg);
    try {
      await q.addInitScript(([blocca]) => {
        window.__chiavi = new Set();
        try { localStorage.setItem("qa.data.v1", "{non json"); } catch (e) {}
        if (blocca) { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (/\.bak$/.test(k)) throw new Error("pieno"); return o.apply(this, arguments); }; }
      }, [bloccaBak]);
      await q.clock.install({ time: ORA_FISSA }).catch(() => {});
      await q.goto(p.url());
      await q.waitForSelector("#toast:not([hidden])", { timeout: 4000 }).catch((e) => h.ko("avviso all'avvio", e));
      hq.nota(nome + ": avviso", await q.evaluate(() => document.getElementById("toast").textContent));
      await hq.registra(nome + ": schermata d'entrata", q);
      const ks = await q.evaluate(() => [...window.__chiavi]);
      await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
    } finally { await ctx.close().catch(() => {}); }
  }
});
passo("Questo mese: mesi passati e futuri", "tab:mese", async (p, h) => {
  await h.clic("#top .iconbtn >> nth=0"); await h.registra("mese scorso"); await h.clic("#top .iconbtn >> nth=0"); await h.registra("due mesi fa"); // ‹ ‹
  await h.clic("#top .iconbtn >> nth=1"); // Oggi
  await h.clic("#top .iconbtn >> nth=-1"); await h.clic("#top .iconbtn >> nth=-1"); await h.registra("mese futuro"); // › ›: mese futuro
  await h.clic("#top .iconbtn >> nth=1"); // Oggi
  for (let i = 0; i < 12; i++) await h.clicSe("#view .group:has(.acts) > .row:has(> span.grow.link) >> nth=0", { attesa: 60 }); // "Segna tutto pagato" a tutti: Tutti in pari
  await h.aspetta("#view .summary");
});
passo("scheda Abbonamenti", "tab:abbonamenti", async (p, h) => {
  await h.tab(2); await h.aspetta("#view .group .row");
  await h.clic("#view .catbtn >> nth=0", { attesa: 150 }); await h.registra("un tipo chiuso"); await h.clic("#view .catbtn >> nth=0", { attesa: 150 }); // intestazione a tendina: chiude e riapre
});
passo("Questo mese con il menu delle persone", "tab:mese", async (p, h) => {
  // piu' di 4 persone: compare il menu a tendina sotto il riassunto (si prova su dati ritoccati, poi si rimettono quelli di prima)
  await h.valuta(() => { window.__prima = JSON.stringify(S); const m = (...n) => n.map((nm) => ({ name: nm, share: 5 })); S.subs.push({ ...JSON.parse(JSON.stringify(S.subs[0])), id: "vis-extra", name: "Prova gruppo", members: m("Anna", "Piero", "Sara"), total: 40 }); settledSnap.key = ""; save(); });
  await h.tab(1); await h.aspetta("#monthSel");
  await h.registra("menu delle persone: tutti");
  await h.valuta(() => { const s = document.getElementById("monthSel"); s.value = s.options[2].value; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await h.pausa(500); await h.registra("menu delle persone: una persona");
  await h.valuta(() => { S = JSON.parse(window.__prima); monthPerson = null; expandedPaid.clear(); settledSnap.key = ""; save(); render(); });
});
passo("elenchi lunghi a tendina (Statistiche e Promemoria)", "tab:statistiche", async (p, h) => {
  // piu' di 5 righe: compare "Mostra altri N" (si prova su dati ritoccati, poi si rimettono quelli di prima)
  await h.valuta(() => {
    window.__prima = JSON.stringify(S);
    for (let i = 0; i < 4; i++) S.subs.push({ ...JSON.parse(JSON.stringify(S.subs[0])), id: "vis-el" + i, name: "Prova elenco " + (i + 1), total: 10 + i, members: [{ name: "Persona " + "ABCD"[i], share: 2 }] });
    for (let i = 0; i < 6; i++) S.reminders.push({ ...JSON.parse(JSON.stringify(S.reminders[0])), id: "vis-rem" + i, label: "Promemoria prova " + (i + 1), day: 4 + i });
    settledSnap.key = ""; save();
  });
  await h.tab(3); await h.aspetta("#elencoBtn-piucari");
  await h.registra("elenchi: chiusi (Statistiche)");
  await h.clic("#elencoBtn-piucari", { attesa: 120 }); await h.clic("#elencoBtn-puntualita", { attesa: 120 }); await h.registra("elenchi: aperti (Statistiche)");
  await h.tab(4); await h.aspetta("#elencoBtn-promemoria");
  await h.registra("elenchi: chiuso (Promemoria)");
  await h.clic("#elencoBtn-promemoria", { attesa: 120 }); await h.registra("elenchi: aperto (Promemoria)");
  await h.valuta(() => { S = JSON.parse(window.__prima); apertiElenchi.clear(); settledSnap.key = ""; save(); render(); });
});
passo("scheda Statistiche", "tab:statistiche", async (p, h) => { await h.tab(3); await h.aspetta("#view .donut"); await h.valuta(() => { document.getElementById("view").scrollTop = 9999; }); await h.pausa(200); });

// ---------------------------------------------------------------- 5. Promemoria
passo("Promemoria: elenco, calendario, interruttore", "tab:promemoria", async (p, h) => {
  await h.tab(4); await h.aspetta("#view .cal");
  await h.registra("elenco");
  await h.clic("#view .calhead button >> nth=1"); await h.clic("#view .calhead button >> nth=0"); await h.clic("#view .calhead button >> nth=0");
  await h.registra("mese precedente");
  await h.clic("#view .calhead button >> nth=1");
  await h.spunta("#view input.switch >> nth=0", false); await h.registra("promemoria in pausa"); await h.spunta("#view input.switch >> nth=0", true);
});
passo("Promemoria: nuovo, ripetizioni, fine, fine settimana, ora, abbonamenti", "foglio:promemoria", async (p, h) => {
  await h.clic("#top .iconbtn"); await h.aspetta("#sheet:not([hidden])");
  await h.registra("foglio aperto");
  await h.clic("#shBody .cal button.d >> nth=4"); await h.clic("#shBody .lastday");
  await h.registra("ultimo giorno");
  await h.clic("#shBody .calhead button >> nth=1"); await h.clic("#shBody .calhead button >> nth=0");
  await h.clic(`${T_SEG(0)} >> button >> nth=1`); await h.registra("solo una volta"); await h.clic(`${T_SEG(0)} >> button >> nth=0`); // Solo una volta / Ogni mese
  await h.clic(`${T_SEG(1)} >> button >> nth=1`); // Dopo N volte
  await h.registra("dopo N volte");
  await h.clic("#shBody .stepper button >> nth=1"); await h.clic("#shBody .stepper button >> nth=0"); await h.clic("#shBody .chip >> nth=1");
  await h.clic(`${T_SEG(1)} >> button >> nth=2`); await h.compila("#endDate", "2027-02-10", { cambia: true }); // In una data
  await h.registra("fine in una data");
  await h.clic(`${T_SEG(1)} >> button >> nth=0`);
  for (const i of [1, 2, 0]) { await h.clic(`${T_SEG(2)} >> button >> nth=${i}`); await h.registra("fine settimana " + i); } // fine settimana
  await h.compila("#remTime", "07:15", { cambia: true }); await h.clic("#shBody .chips .chip >> nth=-1");
  await h.compila("#shBody .group .row input.in.left >> nth=0", "Titolo prova");
  await h.spunta("#allSw", false); await h.registra("per quali abbonamenti"); await h.clic("#shBody .row[role=checkbox] >> nth=0"); await h.clic("#shBody .row[role=checkbox] >> nth=0");
  await h.registra("nessun abbonamento");
  await h.clic("#shBody .row[role=checkbox] >> nth=1"); await h.spunta("#allSw", true);
  await h.aspetta("#shSave:not([disabled])");
  await h.clic("#shSave", { attesa: 300 }); await h.aspetta("#sheet", "hidden");
});
passo("Promemoria: modifica ed elimina", "foglio:promemoria", async (p, h) => {
  await h.clic("#view .group >> nth=1 >> .row .grow >> nth=0", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.registra("modifica promemoria");
  await h.annulla();
  await h.clic("#view .group >> nth=1 >> .row .grow >> nth=-1", { attesa: 250 }); await h.aspetta("#sheet:not([hidden])");
  await h.clic("#shBody .danger", { attesa: 100 }); await h.clic("#shBody .danger", { attesa: 300 });
  await h.aspetta("#sheet", "hidden");
});

// ---------------------------------------------------------------- 6. Impostazioni
passo("Impostazioni: temi, colori, sfondo, aspetto", "tema", async (p, h) => {
  await h.tab(5); await h.aspetta("#view .theme");
  await h.registra("impostazioni");
  const n = await p.locator("#view .theme").count();
  for (let i = 0; i < n; i++) { await h.clic(`#view .theme >> nth=${i}`, { attesa: 180 }); await h.tab(5); await h.registra("tema " + i); }
  await h.clic("#view .theme >> nth=0", { attesa: 200 }); // torna al predefinito
  await h.clic("#view .swatches button >> nth=2"); await h.registra("colore"); await h.clic("#view .swatches label");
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
  await h.clic("#phonesBtn", { attesa: 150 }); // la sezione "Numeri di telefono" e' chiusa all'avvio
  await h.compila("#set-twint", "079 123 45 67", { cambia: true }); await h.compila("#set-sign", "Ugo", { cambia: true });
  await h.compila("#view input[type=tel] >> nth=0", "079 123 45 67 078 123 45 67", { cambia: true }); await h.compila("#view input[type=tel] >> nth=0", "+41 78 000 00 00", { cambia: true });
});
passo("Impostazioni: codice di accesso (imposta)", "blocco-pin", async (p, h) => {
  await h.tab(5); await h.clic("#lockSeg button >> nth=2", { attesa: 300 }); await h.aspetta("#sheet:not([hidden]) .pad");
  await h.registra("scegli il codice");
  await h.codice("#shBody", "1111"); // troppo facile
  await h.registra("codice troppo facile");
  await h.codice("#shBody", PIN_OK); await h.registra("ripeti il codice"); await h.codice("#shBody", "2581"); // i codici non coincidono
  await h.registra("codici diversi");
  await h.codice("#shBody", PIN_OK); await h.codice("#shBody", PIN_OK);
  await h.aspetta("#sheet", "hidden", 6000);
  await h.tab(5);
  await h.registra("codice attivo");
  for (const i of [1, 2, 0]) await h.clic(`#view .group:has(#lockSeg) .row:nth-child(2) .seg button >> nth=${i}`); // Richiedi: subito / 1 min / 5 min
});
passo("Impostazioni: cambia codice (conferma)", "blocco-pin", async (p, h) => {
  await h.clic("#view .group:has(#lockSeg) .row >> nth=-1", { attesa: 300 }); // "Cambia codice"
  await h.aspetta("#sheet:not([hidden]) .pad");
  await h.registra("conferma: inserisci il codice attuale");
  await h.codice("#shBody", "0000"); // sbagliato
  await h.registra("conferma: codice sbagliato");
  await h.codice("#shBody", PIN_OK);
  await h.aspetta("#sheet:not([hidden]) .pad"); // ora il foglio "scegli un codice"
  await h.registra("cambia codice: scegli il nuovo");
  await h.annulla(); await h.aspetta("#sheet", "hidden");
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
    if (await h.foglioAperto()) { await h.registra("foglio di importazione: " + nome); if (conferma) await h.clic("#shSave", { attesa: 400 }); else await h.clic("#shCancel", { attesa: 250 }); }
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
  await h.registra("tutorial da Aiuto");
  await h.clic("#tut .tfoot .alt"); await h.valuta(() => { const v = document.querySelector("#tut video"); if (v) v.dispatchEvent(new Event("ended")); });
  await h.registra("tutorial da Aiuto: dopo il video");
  await h.clic("#tut .tbar button"); await h.aspetta("#tut", "hidden");
});
passo("blocco con codice all'apertura", "blocco-pin", async (p, h) => {
  await ricarica(p); await h.aspetta("#lock:not([hidden]) .pad");
  await h.registra("blocco con codice");
  await h.codice("#lockPin", "0000"); await h.registra("un errore"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); await h.codice("#lockPin", "0000"); // 5 errori: attesa
  await h.registra("troppi tentativi");
  await h.valuta(() => { pinFails = 0; pinWaitUntil = 0; savePinFails(); });
  await h.codice("#lockPin", "0000"); // un errore normale
  await h.codice("#lockPin", PIN_OK);
  await h.aspetta("#lock", "hidden", 6000);
});
passo("togli il codice", "blocco-pin", async (p, h) => {
  await h.tab(5); await h.clic("#lockSeg button >> nth=0", { attesa: 300 }); await h.aspetta("#sheet:not([hidden]) .pad");
  await h.registra("togli il codice: conferma");
  await h.codice("#shBody", PIN_OK); await h.aspetta("#sheet", "hidden", 6000);
});
passo("Impostazioni: cancella tutti i dati e rimetti l'esempio", null, async (p, h) => {
  await h.tab(5); await h.clic("#view .row > .danger >> nth=0", { attesa: 1100 }); /* il secondo tocco entro 1 s non vale */ await h.registra("cancella: chiede conferma"); await h.clic("#view .row > .danger >> nth=0", { attesa: 300 });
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
  const q = await ctx.newPage(); const hq = aiuti(q, [], "Android", h.reg);
  const errori = []; const ko = (c, e) => { errori.push(c); h.ko("Android " + c, e); };
  try {
    await q.addInitScript(() => { window.__chiavi = new Set(); });
    await q.addInitScript(([s, f]) => { window.__seed = s; (0, eval)("(" + f + ")()"); }, [JSON.stringify(seed), ANDROID.toString()]);
    await q.clock.install({ time: ORA_FISSA }).catch(() => {});
    const url = p.url();
    await q.goto(url);
    await agganciaToast(q);
    // blocco biometrico: primo tentativo non riuscito, poi riuscito
    await q.waitForSelector("#lock:not([hidden])", { timeout: 5000 }).catch((e) => ko("blocco", e));
    await q.waitForTimeout(1500);
    await hq.registra("blocco biometrico: primo tentativo non riuscito");
    await q.evaluate(() => { window.__authOk = true; }); await q.click("#unlockBtn", { timeout: 3000 }).catch((e) => ko("sblocca", e));
    await q.waitForSelector("#lock", { state: "hidden", timeout: 6000 }).catch((e) => ko("blocco aperto", e));
    // Promemoria: richiesta del permesso
    const tabQ = (i) => q.click(`#tabbar button:nth-child(${i})`, { timeout: 2500 }).catch((e) => ko("scheda " + i, e));
    await tabQ(4); await q.waitForTimeout(250);
    await hq.registra("Promemoria: attiva le notifiche");
    await q.click("#view .row > span.grow.link", { timeout: 2000 }).catch((e) => ko("attiva notifiche", e)); await q.waitForTimeout(400);
    await hq.registra("Promemoria: notifiche attive");
    // pagamenti segnati dalla notifica (uno, poi piu' d'uno)
    await q.evaluate(() => { const s = S.subs[0], k = peopleFor(2026, 5)[0]; window.__pending = [{ s: s.id, m: "2026-06", p: k.key, a: 5, at: Date.now() }]; window.onPendingPayments(); });
    await q.waitForTimeout(300); await hq.toast(q, "toast: un pagamento dalla notifica");
    await q.evaluate(() => { const l = []; for (const q of peopleFor(2026, 5)) for (const i of q.items) l.push({ s: i.sub.id, m: "2026-06", p: q.key, a: i.share, at: Date.now() }); window.__pending = l.slice(1, 4); window.onPendingPayments(); });
    await q.waitForTimeout(300); await hq.toast(q, "toast: piu' pagamenti dalla notifica");
    await q.evaluate(() => { window.onFileSaved(true); window.onFileSaved(false); window.onAppPause(); window.onAppResume(120000); });
    await q.waitForTimeout(400); await hq.toast(q, "toast: file salvato e non salvato"); await hq.registra("dopo pausa e ripresa (blocco)");
    // Impostazioni: sollecito e nascondi importi
    await tabQ(5); await q.waitForTimeout(250); await hq.registra("Impostazioni su Android");
    const nF = await q.locator("#view .group:has(.seg) .seg").count();
    for (let k = 0; k < nF; k++) { const seg = q.locator("#view .seg").nth(k); const bs = await seg.locator("button").count(); if (bs === 5 && !(await seg.evaluate((e) => e.id === "lockSeg"))) { for (const i of [0, 1, 2, 3, 4]) await q.click(`#view .seg >> nth=${k} >> button >> nth=${i}`, { timeout: 2000 }).catch((e) => ko("sollecito", e)); break; } }
    await q.click("#swHideNotif", { force: true, timeout: 2000 }).catch((e) => ko("nascondi importi", e)); await q.waitForTimeout(300);
    await q.click("#swHideNotif", { force: true, timeout: 2000 }).catch((e) => ko("nascondi importi", e)); await q.waitForTimeout(300);
    // Impostazioni dall'app Android: Face ID/impronta, codice, backup, apertura file
    await q.click("#lockSeg button >> nth=0", { timeout: 2500 }).catch((e) => ko("accesso nessuno", e)); await q.waitForTimeout(300);
    await q.evaluate(() => { window.__authOk = false; });
    await q.click("#lockSeg button >> nth=1", { timeout: 2500 }).catch((e) => ko("accesso bio", e)); await q.waitForTimeout(400);
    await hq.toast(q, "toast: sblocco non riuscito");
    await q.evaluate(() => { window.__authOk = true; });
    await q.click("#lockSeg button >> nth=1", { timeout: 2500 }).catch((e) => ko("accesso bio 2", e)); await q.waitForTimeout(400);
    await hq.toast(q, "toast: accesso con impronta attivato"); await hq.registra("Impostazioni: accesso con impronta");
    await q.click("#view .row > span.grow.link >> nth=-5", { timeout: 2500 }).catch((e) => ko("backup", e)); await q.waitForTimeout(300); // Esporta
    await q.click("#view .row > span.grow.link >> nth=-4", { timeout: 2500 }).catch((e) => ko("importa", e)); await q.waitForTimeout(300);
    await q.evaluate((t) => window.onFileOpened(t), BACKUP_VUOTO); await q.waitForTimeout(400);
    await hq.registra("importa un backup");
    if (await q.locator("#sheet:not([hidden])").count()) await q.click("#shCancel", { timeout: 2000 }).catch((e) => ko("annulla importa", e));
    await q.waitForTimeout(300);
    // Questo mese e Promemoria con avvisi di rinnovo / prova (testi delle notifiche programmate)
    await tabQ(1); await q.waitForTimeout(250); await tabQ(4); await q.waitForTimeout(250);
    await q.evaluate(() => { scheduleNotifications(); });
    await q.waitForTimeout(500);
    await hq.toast(q, "toast: resto della visita");
    // il testo delle notifiche programmate (titolo, testo, pulsanti): e' codice dell'app, va tenuto uguale in italiano
    await hq.nota("notifiche programmate", await q.evaluate(() => (window.__sched || []).slice(-1).map((j) => { try { return JSON.stringify(JSON.parse(j), null, 1); } catch (e) { return String(j); } }).join("\n")));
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
    await q.clock.install({ time: ORA_FISSA }).catch(() => {});
    await q.goto(p.url());
    await q.waitForSelector("#lock", { state: "hidden", timeout: 7000 }).catch((e) => { ko = e; });
    await q.waitForSelector("#view .hint", { timeout: 3000 }).catch((e) => { ko = e; });
    await aiuti(q, [], "iPhone", h.reg).registra("suggerimento Home");
    await q.click("#tabbar button:nth-child(5)", { timeout: 2000 }).catch((e) => { ko = e; }); await q.waitForTimeout(300);
    await aiuti(q, [], "iPhone", h.reg).registra("Impostazioni su iPhone");
    await q.click("#view .hint button", { timeout: 1500 }).catch(() => {});
    const ks = await q.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
  } finally { await ctx.close().catch(() => {}); }
  if (ko) throw ko;
});

passo("guscio: Face ID sul web (simulato), codice di riserva e blocco", "blocco-bio-web", async (p, h) => {
  const browser = p.context().browser();
  const dati = await h.valuta(() => localStorage.getItem("qa.data.v1"));
  if (!browser || !dati) { h.ko("Face ID web", "senza browser o dati"); return; }
  const seed = JSON.parse(dati); seed.settings = { ...seed.settings, tutorialSeen: true, lockMode: "nessuno", lock: false, pinHash: "", pinSalt: "", webauthnId: "", lockDelay: 0 };
  const lingua = await h.valuta(() => navigator.language);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: lingua || "it-CH", serviceWorkers: "block" });
  const q = await ctx.newPage(); const errori = []; const hq = aiuti(q, errori, "Face ID web", h.reg);
  try {
    await q.addInitScript(() => {
      window.__chiavi = new Set(); window.__credOk = true; window.__getOk = true;
      window.PublicKeyCredential = window.PublicKeyCredential || function () {};
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(true);
      Object.defineProperty(navigator, "credentials", { configurable: true, value: {
        create: () => (window.__credOk ? Promise.resolve({ rawId: new Uint8Array([1, 2, 3, 4]).buffer }) : Promise.reject(new Error("no"))),
        get: () => (window.__getOk ? Promise.resolve({}) : Promise.reject(new Error("no"))) } });
    });
    await q.addInitScript((s) => { try { if (!sessionStorage.getItem("__s")) { localStorage.setItem("qa.data.v1", s); sessionStorage.setItem("__s", "1"); } } catch (e) {} }, JSON.stringify(seed));
    await q.clock.install({ time: ORA_FISSA }).catch(() => {});
    await q.goto(p.url()); await agganciaToast(q);
    await q.waitForSelector("#lock", { state: "hidden", timeout: 7000 }).catch((e) => hq.ko("entrata", e));
    await hq.tab(5); await hq.pausa(400);
    await hq.registra("Impostazioni: Face ID disponibile");
    await hq.clic("#lockSeg button >> nth=1", { attesa: 300 }); // senza codice di riserva: prima si sceglie il codice
    await hq.aspetta("#sheet:not([hidden]) .pad"); await hq.registra("scegli il codice di riserva");
    await hq.codice("#shBody", PIN_OK); await hq.codice("#shBody", PIN_OK);
    await hq.aspetta("#sheet", "hidden", 6000); await hq.toast(q, "toast: codice di riserva");
    await hq.tab(5);
    await hq.clic("#lockSeg button >> nth=1", { attesa: 500 }); await hq.toast(q, "toast: Face ID attivato"); // registra la credenziale
    await hq.registra("Face ID attivo");
    await hq.clic("#lockSeg button >> nth=2", { attesa: 300 }); // verso il codice: chiede di confermare
    await hq.aspetta("#sheet:not([hidden]) .pad"); await hq.registra("conferma con Face ID o codice");
    await hq.clic("#shBody .pad button.ghost >> nth=0", { attesa: 500 }); // Face ID (simulato) riuscito
    await hq.aspetta("#sheet:not([hidden]) .pad"); await hq.registra("nuovo codice");
    await hq.clic("#shCancel", { attesa: 250 }); await hq.aspetta("#sheet", "hidden");
    await hq.tab(5);
    await q.evaluate(() => { window.__credOk = false; });
    await hq.clic("#lockSeg button >> nth=0", { attesa: 300 }); await hq.toast(q, "toast: accesso libero"); // verso nessuno
    await hq.tab(5);
    await hq.clic("#lockSeg button >> nth=1", { attesa: 500 }); await hq.toast(q, "toast: Face ID non attivato"); // la credenziale non si crea
    await q.evaluate(() => { window.__credOk = true; });
    await hq.tab(5);
    await hq.clic("#lockSeg button >> nth=2", { attesa: 300 }); // verso il codice (senza Face ID attivo: si sceglie e basta)
    await hq.aspetta("#sheet:not([hidden]) .pad");
    await hq.codice("#shBody", PIN_OK); await hq.codice("#shBody", PIN_OK);
    await hq.aspetta("#sheet", "hidden", 6000); await hq.toast(q, "toast: codice attivato");
    await q.evaluate(() => { lockVerifiedUntil = 0; });
    await hq.tab(5);
    await hq.clic("#lockSeg button >> nth=1", { attesa: 300 }); // dal codice a Face ID sul web: prima si conferma
    await hq.aspetta("#sheet:not([hidden]) .pad"); await hq.registra("conferma il codice per Face ID");
    await hq.codice("#shBody", PIN_OK); await hq.aspetta("#sheet", "hidden", 6000); await hq.toast(q, "toast: conferma, tocca di nuovo");
    await hq.tab(5);
    await hq.clic("#lockSeg button >> nth=1", { attesa: 500 }); await hq.toast(q, "toast: Face ID attivato");
    await hq.registra("Face ID di nuovo attivo");
    // all'apertura: blocco con Face ID, codice di riserva
    await ricarica(q);
    await hq.aspetta("#lock:not([hidden])"); await hq.pausa(500); await hq.registra("blocco con Face ID");
    await q.evaluate(() => { window.__getOk = false; });
    await hq.clic("#unlockBtn", { attesa: 500 }); await hq.registra("Face ID non riuscito");
    await hq.clic("#usePinBtn", { attesa: 400 }); await hq.aspetta("#lock .pad"); await hq.registra("codice di riserva sul blocco");
    await hq.codice("#lockPin", "0000"); await hq.registra("codice di riserva sbagliato");
    await hq.codice("#lockPin", PIN_OK); await hq.aspetta("#lock", "hidden", 6000);
    await hq.toast(q, "toast: dopo lo sblocco");
    const ks = await q.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
  } finally { await ctx.close().catch(() => {}); }
  if (errori.length) throw new Error(`Face ID web: ${errori.length} elementi non trovati`);
});


// ---------------------------------------------------------------- stati particolari dell'area (d), senza registro (non entrano nello snapshot)
// Promemoria terminati/una volta/per alcuni abbonamenti, note del calendario, statistiche con ritardi e quota zero, cambio codice, errori di importazione.
passo("area d: stati particolari (promemoria, statistiche, codice, importazione)", null, async (p, h) => {
  const browser = p.context().browser();
  if (!browser) { h.ko("area d", "senza browser"); return; }
  const mese = (a, m, g = 1) => new Date(a, m, g).toISOString();
  const rem = (id, o) => ({ id, on: true, all: true, subs: [], rep: "mese", day: 5, h: 9, m: 0, we: "no", label: "", endMode: "mai", endCount: 12, endDate: null, start: mese(2026, 0), onceY: 2026, onceM: 5, ...o });
  const sub = (id, name, o) => ({ id, name, cat: "video", total: 20, cycle: 1, renewal: 1, split: "rate", members: [], history: [], createdAt: new Date(2026, 0, 1, 12).toISOString(), startDay: "2026-01-01", billingDay: 0, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null, ...o });
  const seed = { v: 1, subs: [sub("s1", "Netflix", { members: [{ name: "Luca", share: 5 }, { name: "Marta", share: 5 }] }), sub("s2", "Spotify", { cat: "musica", total: 12, members: [{ name: "Luca", share: 3 }] }), sub("s3", "Dropbox", { cat: "cloud", total: 9 }), sub("s4", "Annuale", { cat: "cloud", total: 9, cycle: 12, renewal: 1 })],
    reminders: [rem("r1", {}), rem("r2", { all: false, subs: ["s1"], rep: "una", onceM: 7, h: 18, m: 30, label: "Rata" }), rem("r3", { day: 0, endMode: "dopo", endCount: 6, start: mese(2026, 4), we: "dopo" }), rem("r4", { on: false, all: false, subs: ["s2", "s3"], day: 31, endMode: "data", endDate: mese(2026, 8), we: "prima" }),
      rem("r5", { endMode: "data", endDate: mese(2026, 2), day: 3 }), rem("r6", { all: false, subs: [] }), rem("r7", { day: 16 }), rem("r8", { all: false, subs: ["s3"] }), rem("r9", { rep: "una", onceM: 2, onceY: 2026 }), rem("r10", { endMode: "data", endDate: mese(2025, 5), start: mese(2026, 0) }), rem("r11", { all: false, subs: ["s4"] })],
    contacts: {}, payments: { "2026-04": { "s1|luca": { on: new Date(2026, 3, 8, 9).toISOString(), amount: 5 } }, "2026-05": { "s1|luca": { on: new Date(2026, 4, 6, 9).toISOString(), amount: 5 } } },
    settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: "nessuno", pinHash: "", pinSalt: "", webauthnId: "" } };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block" });
  const q = await ctx.newPage(); const hq = aiuti(q, [], "area d", null); const errori = [];
  const ko = (c, e) => { errori.push(c); h.ko("area d " + c, e); };
  try {
    await q.addInitScript(() => { window.__chiavi = new Set(); });
    await q.addInitScript(([k, v]) => { if (!sessionStorage.getItem("__s")) { localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); } }, ["qa.data.v1", JSON.stringify(seed)]);
    await q.clock.install({ time: ORA_FISSA }).catch(() => {});
    await q.goto(p.url()); await q.waitForSelector("#tabbar button", { timeout: 5000 }).catch((e) => ko("avvio", e));
    const v = (fn, arg) => q.evaluate(fn, arg).catch((e) => { ko("valuta", e); });
    // elenco Promemoria: terminati, una volta, per alcuni abbonamenti, in pausa
    await v(() => { tab = "promemoria"; render(); });
    // editor di ogni promemoria, con i mesi avanti e indietro (note del calendario) e la chiusura
    for (let i = 0; i < 11; i++) for (const passi of [0, 3, -4]) await v(([ix, k]) => { editReminder(S.reminders[ix]); for (let n = 0; n < Math.abs(k); n++) document.querySelectorAll("#sheet .calhead button")[k < 0 ? 0 : 1].click(); closeSheet(); }, [i, passi]);
    // il foglio nuovo con la fine "in una data" nel passato, "dopo N volte", titolo scritto e cancellato, conferma di eliminazione e salvataggio
    await v(() => { editReminder(S.reminders[9]); closeSheet(); editReminder(S.reminders[3]); const l = document.querySelector("#sheet input.in.left"); l.value = "x"; l.dispatchEvent(new Event("input")); l.value = ""; l.dispatchEvent(new Event("input")); sheetSave(); toast(""); });
    await v(() => { editReminder(S.reminders[0]); const sw = document.querySelectorAll("#sheet .seg")[1]; sw.querySelectorAll("button")[1].click(); sheetSave(); });
    await v(() => { editReminder(S.reminders[0]); const r = document.querySelector("#sheet .danger"); r.parentElement.click(); closeSheet(); });
    await v(() => { editReminder(null); document.querySelectorAll("#sheet .seg")[0].querySelectorAll("button")[1].click(); sheetSave(); });
    // Statistiche con ritardi e scaduti non pagati, poi con la tua parte a zero
    await v(() => { tab = "statistiche"; render(); });
    await v(() => { const sv = S.subs; S.subs = [{ ...sv[0], members: [{ name: "Luca", share: 20 }] }]; render(); S.subs = sv; render(); });
    await v(() => { tab = "impostazioni"; render(); });
    // Impostazioni con tema scuro forzato e con un colore a scelta
    await v(() => { S.settings.theme = "stelle"; render(); S.settings.theme = "predefinito"; S.settings.accent = "#123456"; render(); S.settings.accent = "#0F8A7A"; render(); });
    // cambio del codice: dal codice attuale al nuovo
    await v(() => { tab = "impostazioni"; render(); });
    const ks = await q.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks);
  } finally { await ctx.close().catch(() => {}); }
  // importazione: file troppo annidato, senza data, salvataggio non riuscito (Android simulato); cambio del codice
  const dati = JSON.stringify(seed);
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block" });
  const q2 = await c2.newPage();
  try {
    await q2.addInitScript(() => { window.__chiavi = new Set(); });
    await q2.addInitScript(([s, f]) => { window.__seed = s; (0, eval)("(" + f + ")()"); }, [dati, ANDROID.toString()]);
    await q2.clock.install({ time: ORA_FISSA }).catch(() => {});
    await q2.goto(p.url()); await q2.waitForSelector("#tabbar button", { timeout: 5000 }).catch((e) => ko("avvio android", e));
    const v2 = (fn, arg) => q2.evaluate(fn, arg).catch((e) => { ko("valuta android", e); });
    await v2(() => { tab = "impostazioni"; render(); openBackup(); window.onFileOpened("{\"v\":1,\"subs\":[],\"x\":" + "[".repeat(60) + "]".repeat(60) + "}"); });
    await v2(() => { openBackup(); window.onFileOpened(JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: {} })); window.Android.saveData = () => { throw new Error("pieno"); }; const o = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("pieno"); }; try { sheetSave(); } finally { Storage.prototype.setItem = o; } });
    await v2(() => { setPinFlow(() => toast(T("Codice cambiato"))); });
    await q2.waitForSelector("#sheet:not([hidden]) .pad", { timeout: 3000 }).catch((e) => ko("codice", e));
    for (let n = 0; n < 2; n++) { for (const c of PIN_OK) await q2.click(`#shBody .pad button:text-is("${c}")`, { timeout: 1500 }).catch(() => {}); await q2.waitForTimeout(450); } // (il foglio si chiude da solo alla fine: un tasto non piu' visibile non e' un errore)
    await q2.waitForTimeout(500);
    const ks2 = await q2.evaluate(() => [...window.__chiavi]);
    await p.evaluate((a) => a.forEach((k) => window.__chiavi.add(k)), ks2);
  } finally { await c2.close().catch(() => {}); }
  if (errori.length) throw new Error(`area d: ${errori.length} passaggi non riusciti`);
}, { senzaRegistro: true });

// ---------------------------------------------------------------- la visita
async function visita(page, opzioni = {}) {
  const esito = { fatti: [], saltati: [], copertura: [] };
  page.__visita = esito;
  const reg = opzioni.registra ? {} : null;
  for (const s of PASSI) {
    const errori = [];
    const h = aiuti(page, errori, s.nome, s.senzaRegistro ? null : reg); // senzaRegistro: il passo riempie window.__chiavi ma non entra nello snapshot
    try { await s.run(page, h); } catch (e) { errori.push(String(e && e.message || e).split("\n")[0]); process.stderr.write(`visita: il passo "${s.nome}" si e' interrotto: ${errori[errori.length - 1]}\n`); }
    if (reg && !s.senzaRegistro) { await h.registra("fine"); await h.toast(page); }
    if (errori.length) esito.saltati.push({ passo: s.nome, errori });
    else { esito.fatti.push(s.nome); if (s.copertura && !esito.copertura.includes(s.copertura)) esito.copertura.push(s.copertura); }
    // un foglio rimasto aperto dopo un errore non deve bloccare i passi seguenti
    try { if (errori.length) { await h.chiudiFoglio(); if (await page.locator("#tut:not([hidden])").count()) await page.click("#tut .tbar button", { timeout: 1000 }).catch(() => {}); } } catch (e) {}
  }
  // tab: copertura delle schede aperte
  for (const t of ["tab:mese", "tab:abbonamenti", "tab:statistiche", "tab:promemoria", "tab:impostazioni"]) if (!esito.copertura.includes(t)) process.stderr.write(`visita: copertura mancante ${t}\n`);
  return reg || undefined;
}

// ---------------------------------------------------------------- visita registrata (per le prove 03)
/** Per le prove che confrontano il tedesco di prova con l'italiano (03): in index.html la lingua "de" usa le tabelle dei mesi e dei giorni italiane, cosi' che
    l'unica differenza fra le due schermate resti il testo (le date vere per lingua le prova 04-date.js). */
const dateItalianeInTedesco = (html) => { const da = "const calL = () => CAL[LANG] || CAL.it;"; if (!html.includes(da)) throw new Error("calL non trovato in index.html"); return html.replace(da, 'const calL = () => (LANG === "de" ? CAL.it : CAL[LANG]) || CAL.it;'); };
/** Server come test/funzionali/lib.js serve(), ma con `dizionarioVuoto` il blocco I18N di index.html e' sostituito da dizionari vuoti; con `dateItaliane` il tedesco ha le date italiane. */
function serveIndice(L, dizionarioVuoto, dateItaliane = dizionarioVuoto) {
  const http = require("http"), fs = require("fs"), path = require("path");
  const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".svg": "image/svg+xml" };
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const u = decodeURIComponent(req.url.split("?")[0]); const f = path.join(L.ROOT, u === "/" ? "index.html" : u);
      if (!f.startsWith(L.ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("nf"); return; }
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
      if ((dizionarioVuoto || dateItaliane) && path.basename(f) === "index.html") { let h = fs.readFileSync(f, "utf8"); if (dizionarioVuoto) h = h.replace(/\/\*I18N-START\*\/[\s\S]*?\/\*I18N-END\*\//, "/*I18N-START*/\nconst I18N = {en:{}, de:{}, fr:{}, es:{}};\n/*I18N-END*/"); if (dateItaliane) h = dateItalianeInTedesco(h); rsp.end(h); }
      else fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res({ srv, url: `http://localhost:${srv.address().port}/` }));
  });
}
/**
 * Apre una pagina nuova con la lingua `lang` nelle impostazioni dell'app (S.settings.lang, come fa l'app), il telefono in `locale`,
 * la data fissata, e fa la visita registrando i testi. Restituisce { registro, chiavi, passi, errori }.
 * `L` e' test/funzionali/lib.js (serve Playwright). Con `dizionarioVuoto` i dizionari delle lingue sono vuoti (prova di ripiego sull'italiano).
 */
async function visitaRegistrata(L, { lang = "it", locale = "it-CH", dizionarioVuoto = false } = {}) {
  const { srv, url } = await serveIndice(L, dizionarioVuoto); const b = await L.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale, serviceWorkers: "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage(); const errori = [];
    page.on("pageerror", (e) => errori.push("pageerror: " + e.message));
    await page.addInitScript(() => { window.__chiavi = new Set(); });
    await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem("__lingua")) { localStorage.setItem(k, v); sessionStorage.setItem("__lingua", "1"); } } catch (e) {} }, ["qa.data.v1", JSON.stringify({ v: 1, settings: { lang } })]);
    await page.clock.install({ time: ORA_FISSA });
    await page.goto(url);
    const registro = await visita(page, { registra: true });
    const chiavi = await page.evaluate(() => [...window.__chiavi]);
    return { registro, chiavi, passi: page.__visita, errori };
  } finally { await b.close(); srv.close(); }
}

/** Server di prova per 03: come lib.serve() ma con le date italiane nel tedesco. */
const serveProva = (L) => serveIndice(L, false, true);
module.exports = { serveProva, visita, visitaRegistrata, PASSI, passo, aiuti };
