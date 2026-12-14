// Prove dell'avvolgimento dei testi in T(...) (Task 3 delle lingue). Uso: NODE_PATH=$(npm root -g) node test/lingue/03-avvolti.js
//
//  (i)   analisi statica (lingue/estrai.js): nessun testo italiano non avvolto dentro le regioni delle aree FATTE (AREE_FATTE);
//  (ii)  la visita completa in italiano, registrata, e' identica a test/lingue/snapshot-it.json (fatto dal codice prima di avvolgere);
//  (iii) window.__chiavi, dopo la visita, non e' vuoto e contiene i testi delle aree fatte;
//  (iv)  con lang "de" e i dizionari vuoti ogni schermata e' identica all'italiano (ripiego sull'italiano).
//
// Le aree si definiscono per REGIONI DI CODICE e non per numeri di riga (le righe scorrono quando si avvolge): ogni regione e'
// { da: /riga d'inizio/, a: /riga che la chiude (esclusa)/ | null (fino a fine file) }. Una regione di cui non si trova il marcatore e' un errore.
// Chi avvolge una nuova area (b, c, d) ne elenca le regioni qui sotto e la aggiunge a AREE_FATTE.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const L = require("../funzionali/lib.js");
const E = require(path.join(ROOT, "lingue", "estrai.js"));
const { visitaRegistrata } = require("./visita.js");

/** Le regioni di ogni area. Il marcatore `da` e' cercato dall'inizio del file, `a` dopo `da`. */
const AREE = {
  // (a) guscio, blocco/PIN, tutorial, toast, barra delle schede, errori
  a: [
    { nome: "HTML fisso del guscio (schede, foglio, blocco, tutorial, toast)", da: /^<body>/, a: /^<script>/ },
    { nome: "load(): avviso dei dati illeggibili", da: /^function load\(\)/, a: /^let saveTimer/ },
    { nome: "showSaveWarning, toast, syncFromStorage", da: /^\/\*\* Avviso fisso/, a: /^window\.addEventListener\("storage"/ },
    { nome: "payAndSave", da: /^\/\*\* Esegue una modifica ai pagamenti/, a: /^function setPaid/ },
    { nome: "openUrl, copyText, saveFile", da: /^\/\/ ---------- apertura link, copia, file/, a: /^\/\* =+/ },
    { nome: "applyPending", da: /^\/\*\* Pagamenti segnati con i pulsanti della notifica/, a: /^\/\* =+/ },
    { nome: "TABS, renderTabbar, setTop, topBtn, render, homeHint, emptyState", da: /^const TABS = /, a: /^\/\/ ---------- Questo mese ----------/ },
    { nome: "schermata di accesso: PIN, biometria, fogli del blocco (fino a greeting)", da: /^ {3}Schermata di accesso/, a: /^function greeting\(\)/ },
    { nome: "blocco, intro, tutorial, tryUnlock (da 'Tentativi del codice' alle chiamate da Android)", da: /^\/\* Tentativi del codice/, a: /^\/\/ ---------- chiamate da Android/ },
    { nome: "chiamate da Android e avvio", da: /^\/\/ ---------- chiamate da Android/, a: null },
  ],
  // (b) Questo mese, messaggio agli amici, notifiche, saluto
  b: [
    { nome: "PER (periodi: al mese, al trimestre...) e per()", da: /^const PER = /, a: /^const COST = / },
    { nome: "messageFor e notificationText (messaggio agli amici, testo delle notifiche)", da: /^function messageFor\(/, a: /^\/\/ ---------- apertura link, copia, file/ },
    { nome: "notifiche: notifActions, hideNotif, buildSchedule (testi delle notifiche e dei promemoria), scheduleNotifications", da: /^function notifActions\(/, a: /^\/\*\* Pagamenti segnati con i pulsanti della notifica/ },
    { nome: "scheda Questo mese: savePhone, monthItemRow, renderMonth", da: /^\/\/ ---------- Questo mese ----------/, a: /^\/\/ ---------- Abbonamenti ----------/ },
    { nome: "greeting", da: /^function greeting\(\)/, a: /^\/\* Tentativi del codice/ },
  ],
  c: [], // Abbonamenti, editSub, openSheet, categorie (3c)
  d: [], // Promemoria, Statistiche, renderSettings, backup, CSV, aiuto (3d)
};
/** Aree gia' avvolte: le loro regioni non devono avere testi non avvolti. */
const AREE_FATTE = ["a", "b"];
/** Chiavi che la visita deve aver incontrato per ogni area fatta (testi che passano da T/Tn a tempo di esecuzione). */
const CHIAVI_ATTESE = {
  a: ["Sblocca", "Entra", "Come funziona · meno di 2 minuti", "Codice sbagliato", "Questo mese", "Impostazioni", "Messaggio copiato", "Prima scegli un codice di riserva"],
  b: ["Benvenuto!", "Segna tutto pagato", "Incassati {0} su {1}", "Da incassare a {0}", "Ciao {0}! Quote abbonamenti di {1} {2}:", "Totale: {0}.", "Era da pagare entro {0}.", "Puoi mandarmeli quando riesci? Grazie!", "Copia", "WhatsApp a {0}", "In pari", "{0} persona in ritardo"],
};

/** Righe (1-based, [da, a) con a esclusa) delle regioni di un'area nel testo `html`. Restituisce { intervalli, errori }. */
function righeDelleRegioni(html, regioni) {
  const righe = html.split("\n"), intervalli = [], errori = [];
  for (const r of regioni) {
    const i = righe.findIndex((l) => r.da.test(l));
    if (i < 0) { errori.push(`marcatore d'inizio non trovato: ${r.da} (${r.nome})`); continue; }
    let f = righe.length;
    if (r.a) { const j = righe.findIndex((l, k) => k > i && r.a.test(l)); if (j < 0) { errori.push(`marcatore di fine non trovato: ${r.a} (${r.nome})`); continue; } f = j; }
    intervalli.push({ nome: r.nome, da: i + 1, a: f + 1 });
  }
  return { intervalli, errori };
}
/** I non-avvolti (estrai.nonAvvolti) che cadono dentro le regioni. */
function nonAvvoltiNelleRegioni(html, regioni) {
  const { intervalli, errori } = righeDelleRegioni(html, regioni);
  const dentro = E.nonAvvolti(html).filter((x) => intervalli.some((r) => x.riga >= r.da && x.riga < r.a));
  return { dentro, errori, intervalli };
}
/** Prima differenza fra due testi: { riga, atteso, ottenuto } (riga 1-based) o null. */
function primaDifferenza(atteso, ottenuto) {
  const a = atteso.split("\n"), b = ottenuto.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return { riga: i + 1, atteso: a[i], ottenuto: b[i] };
  return null;
}
/** Confronta due registri di schermate: elenco di differenze leggibili (vuoto = identici). */
function confrontaRegistri(atteso, ottenuto) {
  const diff = [];
  for (const k of Object.keys(atteso)) {
    if (!(k in ottenuto)) { diff.push(`manca la schermata "${k}"`); continue; }
    const d = primaDifferenza(atteso[k], ottenuto[k]);
    if (d) diff.push(`schermata "${k}", riga ${d.riga}: atteso ${JSON.stringify(d.atteso)}, ottenuto ${JSON.stringify(d.ottenuto)}`);
  }
  for (const k of Object.keys(ottenuto)) if (!(k in atteso)) diff.push(`schermata in piu': "${k}"`);
  return diff;
}

(async () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  // ---------------------------------------------------------------- (0) le prove stesse (con testi inventati)
  {
    const H = ["<body>", "<b>Testo fisso</b>", "<script>", "function fatta() { toast(\"Dentro l'area\"); el(\"b\", null, T(\"Gia avvolto\")); }", "function altra() { toast(\"Fuori dall'area\"); }", "</script>"].join("\n");
    const regioni = [{ nome: "x", da: /^function fatta/, a: /^function altra/ }];
    const r = nonAvvoltiNelleRegioni(H, regioni);
    L.eq("regioni: trova solo il non avvolto dentro l'area", r.dentro.map((x) => x.testo), ["Dentro l'area"]);
    L.eq("regioni: intervallo [da, a)", r.intervalli.map((x) => [x.da, x.a]), [[4, 5]]);
    L.check("regioni: un marcatore che non esiste e' un errore", nonAvvoltiNelleRegioni(H, [{ nome: "y", da: /^function inesistente/, a: null }]).errori.length === 1);
    L.check("regioni: un marcatore di fine che non esiste e' un errore", nonAvvoltiNelleRegioni(H, [{ nome: "y", da: /^function fatta/, a: /^function inesistente/ }]).errori.length === 1);
    L.eq("regioni: a null = fino a fine file", nonAvvoltiNelleRegioni(H, [{ nome: "z", da: /^function altra/, a: null }]).dentro.map((x) => x.testo), ["Fuori dall'area"]);
    L.eq("confronto: primo rigo diverso", primaDifferenza("a\nb\nc", "a\nB\nc"), { riga: 2, atteso: "b", ottenuto: "B" });
    L.eq("confronto: uguali", primaDifferenza("a\nb", "a\nb"), null);
    L.eq("confronto: nome della schermata e riga", confrontaRegistri({ "uno": "a\nb", "due": "x" }, { "uno": "a\nc", "due": "x" }), ["schermata \"uno\", riga 2: atteso \"b\", ottenuto \"c\""]);
    L.eq("confronto: schermata mancante e in piu'", confrontaRegistri({ "uno": "a" }, { "due": "a" }), ["manca la schermata \"uno\"", "schermata in piu': \"due\""]);
  }

  // ---------------------------------------------------------------- (i) analisi statica delle aree fatte
  for (const area of AREE_FATTE) {
    L.check(`area ${area}: ha delle regioni`, AREE[area].length > 0);
    const { dentro, errori } = nonAvvoltiNelleRegioni(html, AREE[area]);
    L.check(`area ${area}: tutti i marcatori delle regioni esistono`, errori.length === 0, errori);
    L.check(`area ${area}: nessun testo italiano non avvolto nelle sue regioni (lingue/non-avvolti.txt)`, dentro.length === 0, dentro.slice(0, 12).map((x) => `riga ${x.riga} ${x.contesto} ${JSON.stringify(x.testo)}`).concat(dentro.length > 12 ? [`... e altri ${dentro.length - 12}`] : []));
  }
  L.check("le aree fatte sono tutte definite", AREE_FATTE.every((a) => AREE[a]));
  {
    // le regioni di aree diverse non si sovrappongono (un testo apparterrebbe a due aree)
    const tutte = Object.entries(AREE).flatMap(([a, rs]) => righeDelleRegioni(html, rs).intervalli.map((r) => ({ ...r, area: a })));
    const sovrapposte = []; for (let i = 0; i < tutte.length; i++) for (let j = i + 1; j < tutte.length; j++) if (tutte[i].area !== tutte[j].area && tutte[i].da < tutte[j].a && tutte[j].da < tutte[i].a) sovrapposte.push(`${tutte[i].nome} / ${tutte[j].nome}`);
    L.check("le regioni di aree diverse non si sovrappongono", sovrapposte.length === 0, sovrapposte);
  }
  // le chiamate T/Tn con testo non letterale: solo quelle ammesse (testi in costanti K(...), costanti dell'app)
  { const { dinamiche } = E.chiaviETdinamiche(html), ammesso = (t) => /^[\w$]+(\.[\w$]+)*$/.test(t); // T(variabile) / T(x.label): testi presi da costanti K(...) o da dati dell'app
    L.check("T/Tn con testo non letterale: solo variabili o campi (costanti K), mai testi composti", dinamiche.every((d) => ammesso(d.testo)), dinamiche.filter((d) => !ammesso(d.testo))); }

  // ---------------------------------------------------------------- (v) i testi dell'area (a) seguono il dizionario (dizionario finto "DE:" + chiave)
  {
    const { srv, url } = await L.serve(), b = await L.launch();
    try {
      const dati = L.base(); dati.settings.lang = "de";
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00+02:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      const chiavi = ["Schede", "Annulla", "Salva", "Sblocco di Remabo", "Sblocca", "Usa il codice", "I tuoi dati restano solo su questo telefono.", "Come funziona", "Questo mese", "Impostazioni", "Messaggio copiato",
        "Dati aggiornati da un'altra scheda", "Non riesco a salvare: lo spazio è pieno o l'archivio è bloccato. Le ultime modifiche andranno perse alla chiusura dell'app.", "Esporta backup", "Come funziona · meno di 2 minuti", "Salta", "Chiudi",
        "Aggiungi il primo abbonamento", "Prova con dati di esempio", "Video tutorial di Remabo", "Fatto", "Guarda di nuovo", "Troppi tentativi: aspetta {0}.", "{0} minuto", "{0} minuti", "{0} secondi", "Codice sbagliato", "Scegli un codice di 4 cifre", "Impronta", "Sblocca con {0}",
        "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", "Per averla come un'app: tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>Aggiungi alla schermata Home</b>.", "I dati salvati non erano leggibili e non sono riuscito a tenerne una copia."];
      await ev((ks) => { for (const k of ks) I18N.de[k] = "DE:" + k; render(); }, chiavi);
      L.check("de finto: LANG e' de", await ev(() => LANG) === "de");
      L.eq("de finto: barra delle schede (testo)", await ev(() => [...document.querySelectorAll("#tabbar span")].map((e) => e.textContent)), ["DE:Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "DE:Impostazioni"]);
      L.eq("de finto: HTML fisso (aria-label delle schede, Annulla, nota, usa il codice, blocco, tutorial)", await ev(() => [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, $("lockNote").textContent, $("usePinBtn").textContent, $("lock").getAttribute("aria-label"), $("tut").getAttribute("aria-label")]),
        ["DE:Schede", "DE:Annulla", "DE:I tuoi dati restano solo su questo telefono.", "DE:Usa il codice", "DE:Sblocco di Remabo", "DE:Come funziona"]);
      L.eq("de finto: toast con testo avvolto e con letterale italiano (toast traduce)", await ev(() => { toast(T("Messaggio copiato")); const a = $("toast").textContent; toast("Dati aggiornati da un'altra scheda"); return [a, $("toast").textContent]; }), ["DE:Messaggio copiato", "DE:Dati aggiornati da un'altra scheda"]);
      L.eq("de finto: toast non traduce un messaggio composto con dati e non ne registra la chiave", await ev(() => { window.__chiavi = new Set(); toast("Luca ha pagato tutto"); const r = [$("toast").textContent, window.__chiavi.size]; delete window.__chiavi; return r; }), ["Luca ha pagato tutto", 0]);
      L.eq("de finto: avviso di salvataggio", await ev(() => { showSaveWarning(true); const r = [$("saveWarn").textContent]; showSaveWarning(false); return r; }), ["DE:Non riesco a salvare: lo spazio è pieno o l'archivio è bloccato. Le ultime modifiche andranno perse alla chiusura dell'app. DE:Esporta backup"]);
      L.eq("de finto: blocco (Entra italiano, attesa con minuti/secondi al plurale, nome Impronta)", await ev(() => { showIntro(); const a = $("unlockBtn").textContent; clearTimeout(introTimer); $("lock").hidden = true; setInert(false); return [a, waitText(61000), waitText(30000), waitText(150000), bioName()]; }), ["Entra", "DE:2 minuti", "DE:30 secondi", "DE:3 minuti", "DE:Impronta"]);
      L.eq("de finto: tutorial del primo avvio", await ev(() => { showTutorial(false); const r = [...document.querySelectorAll("#tut .tbar span, #tut button")].map((e) => e.textContent); r.push($("tut").querySelector("video").getAttribute("aria-label")); tutClose(); return r; }),
        ["DE:Come funziona · meno di 2 minuti", "DE:Salta", "DE:Aggiungi il primo abbonamento", "DE:Prova con dati di esempio", "DE:Video tutorial di Remabo"]);
      L.eq("de finto: tutorial da Aiuto", await ev(() => { showTutorial(true); const r = [...document.querySelectorAll("#tut button")].map((e) => e.textContent); tutClose(); return r; }), ["DE:Chiudi", "DE:Fatto", "DE:Guarda di nuovo"]);
      L.eq("de finto: plurale dei pagamenti segnati dalla notifica", await ev(() => [Tn(1, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica"), Tn(3, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica")]), ["DE:Pagamento segnato dalla notifica", "DE:3 pagamenti segnati dalla notifica"]);
      L.eq("de finto: cambio lingua a tedesco e di nuovo a italiano ridisegna il guscio", await ev(() => { setLang("it"); const a = [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, [...document.querySelectorAll("#tabbar span")][0].textContent]; setLang("de"); return [a, [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, [...document.querySelectorAll("#tabbar span")][0].textContent]]; }), [["Schede", "Annulla", "Questo mese"], ["DE:Schede", "DE:Annulla", "DE:Questo mese"]]);
      L.check("de finto: nessun errore in console", p.errors.length === 0, p.errors);
    } finally { await b.close(); srv.close(); }
  }

  // ---------------------------------------------------------------- (vi) area (b): messaggio agli amici, notifiche, scheda Questo mese, saluto (dizionario finto "DE:" + chiave)
  {
    const { srv, url } = await L.serve(), b = await L.launch();
    try {
      const dati = L.base({ subs: [L.sub({ id: "s1", name: "Netflix", total: 20, members: [{ name: "Luca", share: 5 }, { name: "Marta", share: 5 }], renewalAlert: true, billingDay: 28, notice: 3 }),
        L.sub({ id: "s2", name: "Spotify", total: 12, members: [{ name: "Luca", share: 3 }], createdAt: new Date(2026, 4, 1).toISOString() })],
        reminders: [{ id: "r1", on: true, all: true, subs: [], rep: "mese", day: 5, h: 9, m: 0, label: "", endMode: "mai" }] });
      dati.settings.lang = "de"; dati.settings.sign = "Anna"; dati.settings.fu = 2;
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00+02:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      // il testo italiano (lingua it) = riferimento; poi il dizionario finto: ogni chiave diventa "DE:" + chiave
      const calcola = () => ev(() => {
        const y = 2026, m = 5, people = peopleFor(y, m), luca = people.find((x) => x.key === "luca"), marta = people.find((x) => x.key === "marta");
        const arr = arrearsBefore(y, m).get("luca"), past = arr ? arr.items : [];
        const subs = S.subs, ren = subs.filter(() => true);
        const st = JSON.parse(JSON.stringify(S.settings));
        const out = {};
        out.msg = messageFor(luca, luca.items.filter((i) => !i.paid), y, m, past);
        out.msgSenzaMesi = messageFor(marta, marta.items.filter((i) => !i.paid), y, m, []);
        out.msgSoloArretrati = messageFor(luca, [], y, m, past);
        S.settings.twint = "079 111 22 33"; out.msgTwint = messageFor(marta, marta.items, y, m, []); S.settings.twint = "";
        S.settings.sign = ""; out.msgSenzaFirma = messageFor(marta, marta.items, y, m, []); S.settings.sign = st.sign;
        out.notif = notificationText(subs, y, m); out.notifNascosta = notificationText(subs, y, m, true);
        out.azioni = notifActions(subs, y, m).map((a) => a.title); out.azioniNascoste = notifActions(subs, y, m, true).map((a) => a.title);
        S.settings.hideNotif = false; const pr = buildSchedule(); S.settings.hideNotif = true; const pn = buildSchedule(); delete S.settings.hideNotif;
        out.prog = pr.map((x) => [x.title, x.body]); out.progNascoste = pn.map((x) => [x.title, x.body]);
        out.saluto = greeting();
        return out;
      });
      const it = await calcola();
      L.check("area b (it): il messaggio agli amici e' quello di sempre", typeof it.msg === "string" && it.msg.startsWith("Ciao Luca! Quote abbonamenti di giugno 2026:\n• ") && /\nTotale: CHF [\d.]+\.\n/.test(it.msg) && it.msg.endsWith("\nPuoi mandarmeli quando riesci? Grazie!\nAnna"), it.msg);
      L.eq("area b (it): messaggio senza mesi passati, con TWINT, senza firma", [it.msgSenzaMesi.split("\n").slice(0, 1)[0], it.msgTwint.split("\n").slice(-2), it.msgSenzaFirma.split("\n").slice(-1)[0]], ["Ciao Marta! Quote abbonamenti di giugno 2026:", ["Puoi mandarmeli qui: 079 111 22 33. Grazie!", "Anna"], "Puoi mandarmeli quando riesci? Grazie!"]);
      L.check("area b (it): messaggio con mesi passati e data di scadenza", /Mesi passati ancora da pagare:\n• /.test(it.msg) && /\nEra da pagare entro \S+ \d+ \S+\.\n/.test(it.msg), it.msg);
      L.check("area b (it): il titolo e il corpo della notifica", /^Da incassare: CHF [\d.]+$/.test(it.notif.title) && /Tocca per segnare chi ha pagato\.$/.test(it.notif.body), it.notif);
      L.eq("area b (it): notifica nascosta e azioni", [it.notifNascosta, it.azioniNascoste[0]], [{ title: "Quote da incassare", body: "Apri l'app per vedere chi deve pagare." }, "Segna tutto pagato"]);

      const chiavi = ["Ciao {0}! Quote abbonamenti di {1} {2}:", "Ciao {0}! Quote abbonamenti ancora da pagare:", "Mesi passati ancora da pagare:", "Totale: {0}.", "Era da pagare entro {0}.", "Puoi mandarmeli qui: {0}. Grazie!", "Puoi mandarmeli quando riesci? Grazie!",
        "Da incassare: {0}", "Tocca per segnare chi ha pagato.", "Quote da incassare", "Apri l'app per vedere chi deve pagare.", "Segna tutto pagato", "{0} ha pagato", "Hanno pagato tutti", "Ancora da incassare: {0}", "Ancora da incassare", "Tocca per mandare un sollecito.", "Apri l'app per mandare un sollecito.",
        "La prova di {0} finisce {1}", "{0} si rinnova {1}", "Un abbonamento si rinnova {0}", "Costo {0}. Se vuoi disdire, fallo entro {1}.", "Costo {0}. Per disdire hai tempo fino a {1} (preavviso di {2} giorni).", "Per disdire hai tempo fino a {0}. Apri l'app per i dettagli.", "Buongiorno, {0}", "Buon pomeriggio, {0}", "Buonasera, {0}", "Buongiorno", "Buon pomeriggio", "Buonasera",
        "al mese", "Rinnovo abbonamenti", "Apri l'app per i dettagli.", "È l'ultimo promemoria: l'abbonamento sta per scadere."];
      await ev((ks) => { for (const k of ks) I18N.de[k] = "DE:" + k; }, chiavi);
      const de = await calcola();
      const nome = (s) => s.replace(/^DE:/, "");
      L.check("area b (de finto): ogni riga con testo del messaggio e' tradotta, i dati (nome, mese, importo, servizio) sono sostituiti", de.msg.split("\n").filter((r) => !r.startsWith("•")).slice(0, 1)[0] === "DE:Ciao Luca! Quote abbonamenti di giugno 2026:"
        && de.msg.includes("\nDE:Mesi passati ancora da pagare:\n") === (it.msg.includes("\nMesi passati ancora da pagare:\n")) && /\nDE:Totale: CHF [\d.]+\.\n/.test(de.msg) && de.msg.endsWith("\nDE:Puoi mandarmeli quando riesci? Grazie!\nAnna") && /^• Netflix: CHF /m.test(de.msg) && !/\{\d\}/.test(de.msg), de.msg);
      L.check("area b (de finto): la riga della scadenza e il messaggio senza mesi passati", /\nDE:Era da pagare entro \S+ \d+ \S+\.\n/.test(de.msg) && de.msgSenzaMesi.startsWith("DE:Ciao Marta! Quote abbonamenti di giugno 2026:\n• Netflix: CHF 5.00\nDE:Totale: CHF 5.00."), de.msgSenzaMesi);
      L.check("area b (de finto): solo arretrati, TWINT e firma", de.msgSoloArretrati.startsWith("DE:Ciao Luca! Quote abbonamenti ancora da pagare:\n") && de.msgTwint.split("\n").slice(-2)[0] === "DE:Puoi mandarmeli qui: 079 111 22 33. Grazie!" && de.msgSenzaFirma.split("\n").slice(-1)[0] === "DE:Puoi mandarmeli quando riesci? Grazie!", [de.msgSoloArretrati, de.msgTwint]);
      L.eq("area b (de finto): ogni riga del messaggio corrisponde a quella italiana (stessi valori)", it.msg.split("\n").map((r) => r.startsWith("•") || r === "Anna" ? r : "DE:" + r), de.msg.split("\n"));
      L.eq("area b (de finto): notifica 'Da incassare' con totale e riga finale", [de.notif.title.replace(/CHF [\d.]+/, "CHF X"), de.notif.body.split("\n").slice(-1)[0], de.notif.body.split("\n")[0] === it.notif.body.split("\n")[0]], ["DE:Da incassare: CHF X", "DE:Tocca per segnare chi ha pagato.", true]);
      L.eq("area b (de finto): notifica nascosta e titoli delle azioni", [de.notifNascosta, de.azioniNascoste, de.azioni.map((a) => a.replace(/^DE:/, "")).map((a) => a.replace(/Luca|Marta/, "N"))], [{ title: "DE:Quote da incassare", body: "DE:Apri l'app per vedere chi deve pagare." }, ["DE:Segna tutto pagato"], ["N ha pagato", "N ha pagato", "Hanno pagato tutti"]]);
      L.check("area b (de finto): le azioni 'X ha pagato' usano il nome della persona e la chiave del dizionario", de.azioni[0] === "DE:{0} ha pagato".replace("{0}", nome(de.azioni[0]).replace(/ ha pagato$/, "")) && /^DE:(Luca|Marta) ha pagato$/.test(de.azioni[0]) && de.azioni[2] === "DE:Hanno pagato tutti", de.azioni);
      L.check("area b (de finto): promemoria programmati (titolo, corpo, rinnovi, solleciti) nella lingua dell'app", de.prog.length > 0 && de.prog.some(([t]) => /^DE:Da incassare: CHF/.test(t)) && de.prog.some(([t]) => /^DE:Ancora da incassare: CHF/.test(t)) && de.prog.some(([t, c]) => /^DE:Netflix si rinnova \S+ 28 giu$/.test(t) && /^DE:Costo CHF [\d.]+ DE:al mese\. Per disdire hai tempo fino a \S+ \d+ \S+ \d{4} \(preavviso di 3 giorni\)\.$/.test(c)) && de.prog.every(([, c]) => !/\{\d\}/.test(c)), de.prog.map((x) => x[0]));
      L.check("area b (de finto): notifiche programmate con importi nascosti: titolo e corpo senza dati e nella lingua dell'app", de.progNascoste.length > 0 && de.progNascoste.every(([t, c]) => /^DE:/.test(t) && /^DE:/.test(c)) && de.progNascoste.every(([t, c]) => !/CHF|Luca|Marta|Netflix|Spotify/.test(t + c.replace(/^DE:Per disdire hai tempo fino a .*/, ""))), de.progNascoste.slice(0, 6));
      L.eq("area b: saluto in italiano e nel dizionario finto, con e senza firma (mattina/pomeriggio/sera)", await ev(() => {
        const R = {}, orig = Date; const su = (ora) => { const D = class extends orig { constructor(...a) { if (a.length) super(...a); else super(2026, 5, 15, ora, 0, 0); } static now() { return new orig(2026, 5, 15, ora, 0, 0).getTime(); } }; window.Date = D; };
        try { for (const ora of [8, 14, 20]) { su(ora); S.settings.sign = ""; R["senza " + ora] = greeting(); S.settings.sign = "Anna"; R["con " + ora] = greeting(); } } finally { window.Date = orig; S.settings.sign = "Anna"; }
        return R;
      }), { "senza 8": "DE:Buongiorno", "con 8": "DE:Buongiorno, Anna", "senza 14": "DE:Buon pomeriggio", "con 14": "DE:Buon pomeriggio, Anna", "senza 20": "DE:Buonasera", "con 20": "DE:Buonasera, Anna" });
      {
        const k2 = ["Da incassare a {0}", "Incassati {0} su {1}", "{0} persona in ritardo", "{0} persone in ritardo", "{0} mesi arretrati · {1}", "{0} mese arretrato · {1}", "Segna tutto pagato", "WhatsApp a {0}", "SMS a {0}", "Copia", "Copia il messaggio per {0}", "Aggiungi numero", "Numero", "Mese precedente", "Mese successivo", "{0}: {1} pagato", "{0}: {1} di {2} pagato",
          "{0} ha pagato tutto", "Segna tutto pagato · {0}", "Segna tutto pagato · {0} per {1}", "{0} mese passato non pagato", "{0} mesi passati non pagati", "in ritardo di {0} giorni · {1}", "{0} dai mesi passati", "In pari", "Tutti in pari", "Incassati {0}", "Oggi"];
        await ev((ks) => { for (const k of ks) I18N.de[k] = "DE:" + k; tab = "mese"; view.y = 2026; view.m = 5; render(); }, k2);
        const scheda = await ev(() => ({ testo: $("view").innerText, aria: [...document.querySelectorAll("#view [aria-label], #top [aria-label]")].map((e) => e.getAttribute("aria-label")), ph: [...document.querySelectorAll("#view input")].map((e) => e.placeholder) }));
        L.check("area b (de finto): scheda Questo mese: riepilogo con valori sostituiti e plurale delle persone in ritardo", /DE:Da incassare a giugno\nCHF 13\.00\n/.test(scheda.testo) && /DE:Incassati CHF 0\.00 su CHF 13\.00/.test(scheda.testo) && /DE:2 persone in ritardo · DE:CHF 53\.00 dai mesi passati/.test(scheda.testo), scheda.testo.split("\n").slice(0, 5));
        L.check("area b (de finto): scheda Questo mese: intestazioni, azioni e aria-label tradotti con il nome della persona", /DE:Segna tutto pagato/.test(scheda.testo) && scheda.aria.includes("DE:WhatsApp a Luca") && scheda.aria.includes("DE:SMS a Luca") && scheda.aria.includes("DE:Copia il messaggio per Luca") && scheda.aria.includes("DE:Mese precedente") && scheda.aria.includes("DE:Mese successivo") && scheda.aria.some((a) => /^DE:Luca: Netflix pagato$/.test(a)) && scheda.ph.every((x) => x === "DE:Aggiungi numero"), scheda);
        L.check("area b (de finto): scheda Questo mese: stato per persona con Tn e importo (arretrati)", /DE:6 mesi arretrati · CHF 36\.00/.test(scheda.testo) && /DE:6 mesi passati non pagati/.test(scheda.testo) && /DE:Segna tutto pagato · CHF 36\.00/.test(scheda.testo), scheda.testo.split("\n").slice(4, 12));
      }
      L.check("area b (de finto): nessun errore in console", p.errors.length === 0, p.errors);
    } finally { await b.close(); srv.close(); }
  }

  // ---------------------------------------------------------------- (ii)-(iv) visite (le due in parallelo)
  if (process.env.AVVOLTI_SENZA_VISITE) { console.log("(visite saltate: AVVOLTI_SENZA_VISITE)"); L.summary("lingue / 03 avvolti (senza visite)"); return; }
  const snapshot = JSON.parse(fs.readFileSync(path.join(__dirname, "snapshot-it.json"), "utf8"));
  const avviso = []; const ow = process.stderr.write.bind(process.stderr); process.stderr.write = (s, ...a) => { avviso.push(String(s)); return true; };
  let it, de;
  try { [it, de] = await Promise.all([visitaRegistrata(L, { lang: "it", locale: "it-CH" }), visitaRegistrata(L, { lang: "de", locale: "de-CH", dizionarioVuoto: true })]); }
  finally { process.stderr.write = ow; }

  for (const [nome, r] of [["it", it], ["de (dizionari vuoti)", de]]) {
    L.check(`visita ${nome}: tutti i passi eseguiti, nessuno saltato`, r.passi.saltati.length === 0 && r.passi.fatti.length > 0, r.passi.saltati.slice(0, 5).concat(avviso.slice(0, 5)));
    L.check(`visita ${nome}: nessun errore JS nella pagina`, r.errori.length === 0, r.errori);
  }

  // (ii) italiano = snapshot
  const dIt = confrontaRegistri(snapshot, it.registro);
  L.check(`italiano: le ${Object.keys(snapshot).length} schermate sono identiche allo snapshot`, dIt.length === 0, dIt.slice(0, 15).concat(dIt.length > 15 ? [`... e altre ${dIt.length - 15} differenze`] : []));

  // (iii) chiavi raccolte
  L.check("window.__chiavi non e' vuoto dopo la visita", it.chiavi.length > 0, it.chiavi.length);
  for (const area of AREE_FATTE) {
    const mancanti = (CHIAVI_ATTESE[area] || []).filter((k) => !it.chiavi.includes(k));
    L.check(`window.__chiavi contiene i testi dell'area ${area}`, mancanti.length === 0 && (CHIAVI_ATTESE[area] || []).length > 0, mancanti);
  }
  L.check("window.__chiavi: nessuna chiave con testo gia' tradotto o dati dell'utente (nomi, importi composti)", !it.chiavi.some((k) => /Zeta Stream|Da annullare|Luca ha pagato|Marco ha pagato|CHF \d/.test(k)), it.chiavi.filter((k) => /Zeta Stream|Da annullare|Luca ha pagato|Marco ha pagato|CHF \d/.test(k)));

  // (iv) tedesco con dizionario vuoto = italiano
  const dDe = confrontaRegistri(snapshot, de.registro);
  L.check(`de con dizionario vuoto: le ${Object.keys(snapshot).length} schermate sono identiche all'italiano`, dDe.length === 0, dDe.slice(0, 15).concat(dDe.length > 15 ? [`... e altre ${dDe.length - 15} differenze`] : []));

  L.summary("lingue / 03 avvolti");
})().catch((e) => { console.error(e); process.exit(2); });
