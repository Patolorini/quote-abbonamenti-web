// Prove dell'avvolgimento dei testi in T(...) (Task 3 delle lingue). Uso: NODE_PATH=$(npm root -g) node test/lingue/03-avvolti.js
//
//  (i)   analisi statica (lingue/estrai.js): nessun testo italiano non avvolto dentro le regioni delle aree FATTE (AREE_FATTE);
//  (ii)  la visita completa in italiano, registrata, e' identica a test/lingue/snapshot-it.json (fatto dal codice prima di avvolgere);
//  (iii) window.__chiavi, dopo la visita, non e' vuoto e contiene i testi delle aree fatte;
//  (iv)  con lang "de" e i dizionari vuoti ogni schermata e' identica all'italiano (ripiego sull'italiano).
//
// Le aree si definiscono per REGIONI DI CODICE e non per numeri di riga (le righe scorrono quando si avvolge): ogni regione e'
// { da: /riga d'inizio/, a: /riga che la chiude (esclusa)/ | null (fino a fine file) }. Una regione di cui non si trova il marcatore e' un errore.
// Con le aree a, b, c e d OGNI riga di codice dello <script> sta in una regione (controllo "nessun buco"); lingue/non-avvolti.txt deve essere vuoto
// salvo l'elenco esplicito ECCEZIONI (ognuna con il suo perche').
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const L = require("../funzionali/lib.js");
const E = require(path.join(ROOT, "lingue", "estrai.js"));
const { visitaRegistrata, serveProva } = require("./visita.js");
L.serve = () => serveProva(L); // in queste prove il tedesco ha i mesi e i giorni italiani (le date per lingua: 04-date.js)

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
  // (c) scheda Abbonamenti, openSheet, editSub (nuovo abbonamento / modifica), categorie e tipi
  c: [
    { nome: "CATS (nomi dei tipi: K) e catName()", da: /^const CATS = /, a: /^const icon = / },
    { nome: "COST (etichette del costo: K) e cost()", da: /^const COST = /, a: /^\/\*\* Condizioni di un mese/ },
    { nome: "scheda Abbonamenti, foglio a schermo intero (openSheet, closeSheet) ed editSub", da: /^\/\/ ---------- Abbonamenti ----------/, a: /^\/\/ ---------- Statistiche ----------/ },
  ],
  // (d) tutto il resto dello <script>: utilita' e icone, temi (ACCENTS, BACKS, THEMES: K), dati, promemoria sul calendario (subsLabel, dayText, whenText),
  //     "chi deve pagare", Statistiche, calendario, scheda Promemoria e foglio del promemoria, Impostazioni, backup/CSV/importa, dati di esempio
  d: [
    { nome: "utilita', I18N, T/Tn/K, CAL, months(), wd() (Task 4), icone (fino a CATS)", da: /^<script>/, a: /^const CATS = / },
    { nome: "icone, temi (ACCENTS, BACKS, THEMES: K), dati, sanitize (da icon() a load())", da: /^const icon = /, a: /^function load\(\)/ },
    { nome: "salvataggio (save, saveTimer)", da: /^let saveTimer/, a: /^\/\*\* Avviso fisso/ },
    { nome: "listener 'storage'", da: /^window\.addEventListener\("storage"/, a: /^\/\/ ---------- abbonamenti: prezzi/ },
    { nome: "condizioni di un mese, promemoria sul calendario (subsLabel, dayText, whenText), chi deve pagare", da: /^\/\*\* Condizioni di un mese/, a: /^\/\*\* Esegue una modifica ai pagamenti/ },
    { nome: "setPaid e dintorni (fino a messageFor)", da: /^function setPaid/, a: /^function messageFor\(/ },
    { nome: "Statistiche, calendario, scheda Promemoria, editReminder, Impostazioni, backup, CSV, importa, dati di esempio", da: /^\/\/ ---------- Statistiche ----------/, a: /^\/\* =+/ },
  ],
};
/** Aree gia' avvolte: le loro regioni non devono avere testi non avvolti. */
const AREE_FATTE = ["a", "b", "c", "d"];
/** Le sole stringhe italiane-sembranti che possono restare non avvolte in index.html (dopo la passata d): ognuna con il motivo.
    Se compare un nuovo testo non avvolto, la prova 03 fallisce: avvolgerlo, non aggiungerlo qui (salvo un motivo vero). */
const ECCEZIONI = [
  { testo: "MacIntel", perche: "valore di navigator.platform (confronto di codice, non un testo mostrato)" },
  { testo: "Enter", perche: "nome del tasto (KeyboardEvent.key)" },
  { testo: "Escape", perche: "nome del tasto (KeyboardEvent.key)" },
  { testo: "Tab", perche: "nome del tasto (KeyboardEvent.key)" },
  { testo: "AbortError", perche: "nome dell'errore del browser (err.name)" },
  { testo: "Impronta", perche: "confronto di codice in bioName(): BIO_NAME vale K(\"Impronta\") o un nome proprio (Face ID, Touch ID)" },
  { testo: "Mese;Persona;Abbonamento;Importo CHF;Pagato il", perche: "intestazioni del CSV: restano in italiano per decisione (formato del file invariato)" },
  { testo: "Spotify Family", perche: "loadSample: nome di servizio di esempio (dato dell'utente: non si traduce)" },
  { testo: "Netflix", perche: "loadSample: nome di servizio di esempio (nome proprio, non si traduce)" },
  { testo: "Disney+", perche: "loadSample: nome di servizio di esempio (nome proprio, non si traduce)" },
  { testo: "Microsoft 365 Family", perche: "loadSample: nome di servizio di esempio (nome proprio, non si traduce)" },
  { testo: "Marco", perche: "loadSample: nome di persona di esempio (dato dell'utente: non si traduce)" },
  { testo: "Giulia", perche: "loadSample: nome di persona di esempio (dato dell'utente: non si traduce)" },
  { testo: "Luca", perche: "loadSample: nome di persona di esempio (dato dell'utente: non si traduce)" },
  { testo: "Italiano", perche: "LANG_NAMES: nome della lingua scritto nella propria lingua, nel selettore Lingua (non si traduce, non e' una chiave)" },
  { testo: "English", perche: "LANG_NAMES: nome della lingua scritto nella propria lingua, nel selettore Lingua (non si traduce, non e' una chiave)" },
  { testo: "Deutsch", perche: "LANG_NAMES: nome della lingua scritto nella propria lingua, nel selettore Lingua (non si traduce, non e' una chiave)" },
  { testo: "Français", perche: "LANG_NAMES: nome della lingua scritto nella propria lingua, nel selettore Lingua (non si traduce, non e' una chiave)" },
  { testo: "Español", perche: "LANG_NAMES: nome della lingua scritto nella propria lingua, nel selettore Lingua (non si traduce, non e' una chiave)" },
];
/** Chiavi che la visita deve aver incontrato per ogni area fatta (testi che passano da T/Tn a tempo di esecuzione). */
const CHIAVI_ATTESE = {
  a: ["Sblocca", "Entra", "Come funziona · meno di 3 minuti", "Codice sbagliato", "Questo mese", "Impostazioni", "Messaggio copiato", "Prima scegli un codice di riserva"],
  b: ["Benvenuto!", "Segna tutto pagato", "Incassati {0} su {1}", "Da incassare a {0}", "Ciao {0}! Quote abbonamenti di {1} {2}:", "Totale: {0}.", "Era da pagare entro {0}.", "Puoi mandarmeli quando riesci? Grazie!", "Copia", "WhatsApp a {0}", "In pari", "{0} persona in ritardo"],
  d: ["Lingua", "Automatica", "In uso: {0}", "Statistiche", "La tua parte", "La tua spesa per tipo", "Puntualità", "Nuovo promemoria", "Modifica promemoria", "Ripetizione", "Se cade di sabato o domenica", "Tema", "Colori", "Alpino", "Predefinito", "Del colore", "Accesso", "Backup", "Importa backup", "Esporta backup", "Aiuto", "Cancella tutti i dati", "Dati cancellati", "Backup importato", "Questo file non è un backup di Remabo", "Dati di esempio caricati: puoi modificarli o cancellarli nelle Impostazioni"],
  c: ["Nuovo abbonamento", "Aggiungi abbonamento", "Nessun abbonamento", "Modifica", "Salva", "Tipo", "Musica", "Internet e telefono", "Costo mensile", "Elimina abbonamento", "Tocca di nuovo per eliminare", "La tua quota: {0} {1}.", "Con chi lo dividi", "{0} giorni prima"],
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

  // l'esclusione del catalogo e' mirata: vale solo fra i marcatori, e li' dentro ci sono solo righe di dati (nessun testo dell'interfaccia puo' nascondersi)
  {
    const H = ["<body>", "<script>", "/*CATALOGO-START*/", "const CATALOGO = [{ nome: \"Apple Music\", sin: [] }];", "/*CATALOGO-END*/", "toast(\"Testo dopo il catalogo\");", "</script>"].join("\n");
    L.eq("catalogo: i nomi fra i marcatori non contano, il resto si'", E.nonAvvolti(H).map((x) => x.testo), ["Testo dopo il catalogo"]);
    const a = html.indexOf("/*CATALOGO-START*/"), b = html.indexOf("/*CATALOGO-END*/");
    const righe = html.slice(a, b).split("\n").slice(1).map((r) => r.trim()).filter(Boolean);
    const dati = /^(const CATALOGO = \[|\];|\/\/.*|\{ nome: "[^"]*", cat: "\w+", ciclo: \d+, sin: \[("[^"]*"(, )?)*\](, debole: true)? \},)$/;
    L.check("catalogo: un solo blocco fra i marcatori, fatto solo di voci di dati", a >= 0 && b > a && html.indexOf("/*CATALOGO-START*/", a + 1) < 0 && righe.length > 100 && righe.every((r) => dati.test(r)), righe.filter((r) => !dati.test(r)).slice(0, 5));
    const nomi = new Set(righe.flatMap((r) => [...r.matchAll(/nome: "([^"]*)"/g)].map((m) => m[1])));
    const fonte = JSON.parse(fs.readFileSync(path.join(ROOT, "lingue", "fonte-it.json"), "utf8"));
    L.eq("catalogo: nessun nome di servizio fra le chiavi da tradurre", fonte.filter((k) => nomi.has(k)), []);
  }

  // ---------------------------------------------------------------- (i) analisi statica delle aree fatte
  for (const area of AREE_FATTE) {
    L.check(`area ${area}: ha delle regioni`, AREE[area].length > 0);
    const { dentro: tutti, errori } = nonAvvoltiNelleRegioni(html, AREE[area]), dentro = tutti.filter((x) => !ECCEZIONI.some((e) => e.testo === x.testo));
    L.check(`area ${area}: tutti i marcatori delle regioni esistono`, errori.length === 0, errori);
    L.check(`area ${area}: nessun testo italiano non avvolto nelle sue regioni (lingue/non-avvolti.txt, salvo ECCEZIONI)`, dentro.length === 0, dentro.slice(0, 12).map((x) => `riga ${x.riga} ${x.contesto} ${JSON.stringify(x.testo)}`).concat(dentro.length > 12 ? [`... e altri ${dentro.length - 12}`] : []));
  }
  L.check("le aree fatte sono tutte definite", AREE_FATTE.every((a) => AREE[a]));

  // nessun buco: ogni riga di codice dello <script> sta in una regione di un'area (a, b, c o d)
  {
    const tutte = Object.values(AREE).flatMap((rs) => righeDelleRegioni(html, rs).intervalli);
    const righe = html.split("\n"), mask = E.maschera(html).split("\n");
    const i0 = righe.findIndex((l) => /^<script>/.test(l)), i1 = righe.findIndex((l, k) => k > i0 && /^<\/script>/.test(l));
    const scoperte = [];
    for (let k = i0 + 1; k < i1; k++) if (mask[k].trim() && !tutte.some((r) => k + 1 >= r.da && k + 1 < r.a)) scoperte.push(`riga ${k + 1}: ${righe[k].slice(0, 70)}`);
    L.check("ogni riga di codice dello <script> sta in una regione di un'area (nessun buco fra a, b, c, d)", i0 >= 0 && i1 > i0 && scoperte.length === 0, scoperte.slice(0, 8));
  }
  // lingue/non-avvolti.txt vuoto salvo ECCEZIONI
  {
    const nuovi = E.nonAvvolti(html), noti = new Set(ECCEZIONI.map((e) => e.testo));
    const fuori = nuovi.filter((x) => !noti.has(x.testo));
    L.check("nessun testo italiano non avvolto in tutto index.html, salvo ECCEZIONI (ognuna con il motivo)", fuori.length === 0, fuori.slice(0, 12).map((x) => `riga ${x.riga} ${x.contesto} ${JSON.stringify(x.testo)}`).concat(fuori.length > 12 ? [`... e altri ${fuori.length - 12}`] : []));
    L.check("ECCEZIONI: ognuna ha un motivo ed e' ancora presente nel codice (nessuna voce superata)", ECCEZIONI.every((e) => e.perche && e.perche.length > 8) && ECCEZIONI.every((e) => nuovi.some((x) => x.testo === e.testo)), ECCEZIONI.filter((e) => !nuovi.some((x) => x.testo === e.testo)).map((e) => e.testo));
    const file = fs.readFileSync(path.join(ROOT, "lingue", "non-avvolti.txt"), "utf8").split("\n").filter((r) => r && !r.startsWith("#"));
    const inFile = file.map((r) => { const m = /^riga\s+(\d+)\s+(\S+)\s+(".*")\s*$/.exec(r); return m ? { riga: +m[1], testo: JSON.parse(m[3]) } : { riga: -1, testo: r }; });
    L.check("lingue/non-avvolti.txt: vuoto salvo ECCEZIONI", inFile.every((x) => noti.has(x.testo)), inFile.filter((x) => !noti.has(x.testo)).slice(0, 8));
    L.eq("lingue/non-avvolti.txt e' aggiornato (stesse righe e testi di quelli che estrai.js trova ora)", inFile.map((x) => `${x.riga}|${x.testo}`), nuovi.map((x) => `${x.riga}|${x.testo}`));
  }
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
        "Dati aggiornati da un'altra scheda", "Non riesco a salvare: lo spazio è pieno o l'archivio è bloccato. Le ultime modifiche andranno perse alla chiusura dell'app.", "Esporta backup", "Come funziona · meno di 3 minuti", "Salta", "Chiudi",
        "Aggiungi il primo abbonamento", "Prova con dati di esempio", "Video tutorial di Remabo", "Fatto", "Guarda di nuovo", "Troppi tentativi: aspetta {0}.", "{0} minuto", "{0} minuti", "{0} secondi", "Codice sbagliato", "Scegli un codice di 4 cifre", "Impronta", "Sblocca con {0}",
        "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", "Per averla come un'app: tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>Aggiungi alla schermata Home</b>.", "I dati salvati non erano leggibili e non sono riuscito a tenerne una copia."];
      await ev((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; render(); }, chiavi);
      L.check("de finto: LANG e' de", await ev(() => LANG) === "de");
      L.eq("de finto: barra delle schede (testo)", await ev(() => [...document.querySelectorAll("#tabbar button > span")].map((e) => e.textContent)), ["DE:Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "DE:Impostazioni"]);
      L.eq("de finto: HTML fisso (aria-label delle schede, Annulla, nota, usa il codice, blocco, tutorial)", await ev(() => [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, $("lockNote").textContent, $("usePinBtn").textContent, $("lock").getAttribute("aria-label"), $("tut").getAttribute("aria-label")]),
        ["DE:Schede", "DE:Annulla", "DE:I tuoi dati restano solo su questo telefono.", "DE:Usa il codice", "DE:Sblocco di Remabo", "DE:Come funziona"]);
      L.eq("de finto: toast con testo avvolto e con letterale italiano (toast traduce)", await ev(() => { toast(T("Messaggio copiato")); const a = $("toast").textContent; toast("Dati aggiornati da un'altra scheda"); return [a, $("toast").textContent]; }), ["DE:Messaggio copiato", "DE:Dati aggiornati da un'altra scheda"]);
      L.eq("de finto: toast non traduce un messaggio composto con dati e non ne registra la chiave", await ev(() => { window.__chiavi = new Set(); toast("Luca ha pagato tutto"); const r = [$("toast").textContent, window.__chiavi.size]; delete window.__chiavi; return r; }), ["Luca ha pagato tutto", 0]);
      L.eq("de finto: avviso di salvataggio", await ev(() => { showSaveWarning(true); const r = [$("saveWarn").textContent]; showSaveWarning(false); return r; }), ["DE:Non riesco a salvare: lo spazio è pieno o l'archivio è bloccato. Le ultime modifiche andranno perse alla chiusura dell'app. DE:Esporta backup"]);
      L.eq("de finto: blocco (Entra italiano, attesa con minuti/secondi al plurale, nome Impronta)", await ev(() => { showIntro(); const a = $("unlockBtn").textContent; clearTimeout(introTimer); $("lock").hidden = true; setInert(false); return [a, waitText(61000), waitText(30000), waitText(150000), bioName()]; }), ["Entra", "DE:2 minuti", "DE:30 secondi", "DE:3 minuti", "DE:Impronta"]);
      L.eq("de finto: tutorial del primo avvio", await ev(() => { showTutorial(false); const r = [...document.querySelectorAll("#tut .tbar span, #tut button")].map((e) => e.textContent); r.push($("tut").querySelector("video").getAttribute("aria-label")); tutClose(); return r; }),
        ["DE:Come funziona · meno di 3 minuti", "DE:Salta", "DE:Aggiungi il primo abbonamento", "DE:Prova con dati di esempio", "DE:Video tutorial di Remabo"]);
      L.eq("de finto: tutorial da Aiuto", await ev(() => { showTutorial(true); const r = [...document.querySelectorAll("#tut button")].map((e) => e.textContent); tutClose(); return r; }), ["DE:Chiudi", "DE:Fatto", "DE:Guarda di nuovo"]);
      L.eq("de finto: plurale dei pagamenti segnati dalla notifica", await ev(() => [Tn(1, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica"), Tn(3, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica")]), ["DE:Pagamento segnato dalla notifica", "DE:3 pagamenti segnati dalla notifica"]);
      L.eq("de finto: cambio lingua a tedesco e di nuovo a italiano ridisegna il guscio", await ev(() => { setLang("it"); const a = [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, [...document.querySelectorAll("#tabbar button > span")][0].textContent]; setLang("de"); return [a, [$("tabbar").getAttribute("aria-label"), $("shCancel").textContent, [...document.querySelectorAll("#tabbar button > span")][0].textContent]]; }), [["Schede", "Annulla", "Questo mese"], ["DE:Schede", "DE:Annulla", "DE:Questo mese"]]);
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
      await ev(() => { I18N.de = {}; }); // riferimento italiano: il dizionario tedesco e' vuoto, i testi cadono sull'italiano
      const it = await calcola();
      L.check("area b (it): il messaggio agli amici e' quello di sempre", typeof it.msg === "string" && it.msg.startsWith("Ciao Luca! Quote abbonamenti di giugno 2026:\n• ") && /\nTotale: CHF [\d.]+\.\n/.test(it.msg) && it.msg.endsWith("\nPuoi mandarmeli quando riesci? Grazie!\nAnna"), it.msg);
      L.eq("area b (it): messaggio senza mesi passati, con TWINT, senza firma", [it.msgSenzaMesi.split("\n").slice(0, 1)[0], it.msgTwint.split("\n").slice(-2), it.msgSenzaFirma.split("\n").slice(-1)[0]], ["Ciao Marta! Quote abbonamenti di giugno 2026:", ["Puoi mandarmeli qui: 079 111 22 33. Grazie!", "Anna"], "Puoi mandarmeli quando riesci? Grazie!"]);
      L.check("area b (it): messaggio con mesi passati e data di scadenza", /Mesi passati ancora da pagare:\n• /.test(it.msg) && /\nEra da pagare entro \S+ \d+ \S+\.\n/.test(it.msg), it.msg);
      L.check("area b (it): il titolo e il corpo della notifica", /^Da incassare: CHF [\d.]+$/.test(it.notif.title) && /Tocca per segnare chi ha pagato\.$/.test(it.notif.body), it.notif);
      L.eq("area b (it): notifica nascosta e azioni", [it.notifNascosta, it.azioniNascoste[0]], [{ title: "Quote da incassare", body: "Apri l'app per vedere chi deve pagare." }, "Segna tutto pagato"]);

      const chiavi = ["Ciao {0}! Quote abbonamenti di {1} {2}:", "Ciao {0}! Quote abbonamenti ancora da pagare:", "Mesi passati ancora da pagare:", "Totale: {0}.", "Era da pagare entro {0}.", "Puoi mandarmeli qui: {0}. Grazie!", "Puoi mandarmeli quando riesci? Grazie!",
        "Da incassare: {0}", "Tocca per segnare chi ha pagato.", "Quote da incassare", "Apri l'app per vedere chi deve pagare.", "Segna tutto pagato", "{0} ha pagato", "Hanno pagato tutti", "Ancora da incassare: {0}", "Ancora da incassare", "Tocca per mandare un sollecito.", "Apri l'app per mandare un sollecito.",
        "La prova di {0} finisce {1}", "{0} si rinnova {1}", "Un abbonamento si rinnova {0}", "Costo {0}. Se vuoi disdire, fallo entro {1}.", "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorno).", "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni).", "Per disdire hai tempo fino a {0}. Apri l'app per i dettagli.", "Buongiorno, {0}", "Buon pomeriggio, {0}", "Buonasera, {0}", "Buongiorno", "Buon pomeriggio", "Buonasera",
        "al mese", "Rinnovo abbonamenti", "Apri l'app per i dettagli.", "È l'ultimo promemoria: l'abbonamento sta per scadere."];
      await ev((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; }, chiavi);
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
        await ev((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; tab = "mese"; view.y = 2026; view.m = 5; render(); }, k2);
        const scheda = await ev(() => ({ testo: $("view").innerText, aria: [...document.querySelectorAll("#view [aria-label], #top [aria-label]")].map((e) => e.getAttribute("aria-label")), ph: [...document.querySelectorAll("#view input")].map((e) => e.placeholder) }));
        L.check("area b (de finto): scheda Questo mese: riepilogo con valori sostituiti e plurale delle persone in ritardo", /DE:Da incassare a giugno\nCHF 13\.00\n/.test(scheda.testo) && /DE:Incassati CHF 0\.00 su CHF 13\.00/.test(scheda.testo) && /DE:2 persone in ritardo · DE:CHF 53\.00 dai mesi passati/.test(scheda.testo), scheda.testo.split("\n").slice(0, 5));
        L.check("area b (de finto): scheda Questo mese: intestazioni, azioni e aria-label tradotti con il nome della persona", /DE:Segna tutto pagato/.test(scheda.testo) && scheda.aria.includes("DE:WhatsApp a Luca") && scheda.aria.includes("DE:SMS a Luca") && scheda.aria.includes("DE:Copia il messaggio per Luca") && scheda.aria.includes("DE:Mese precedente") && scheda.aria.includes("DE:Mese successivo") && scheda.aria.some((a) => /^DE:Luca: Netflix pagato$/.test(a)) && scheda.ph.every((x) => x === "DE:Aggiungi numero"), scheda);
        L.check("area b (de finto): scheda Questo mese: stato per persona con Tn e importo (arretrati)", /DE:5 mesi arretrati · CHF 28\.00/.test(scheda.testo) && /DE:5 mesi passati non pagati/.test(scheda.testo) && /DE:Segna tutto pagato · CHF 36\.00/.test(scheda.testo), scheda.testo.split("\n").slice(4, 12));
      }
      L.check("area b (de finto): nessun errore in console", p.errors.length === 0, p.errors);
    } finally { await b.close(); srv.close(); }
  }

  // ---------------------------------------------------------------- (vii) area (c): Abbonamenti, editSub, openSheet, categorie (dizionario finto "DE:" + chiave)
  {
    const { srv, url } = await L.serve(), b = await L.launch();
    try {
      const dati = L.base({ subs: [L.sub({ id: "s1", name: "Netflix", total: 20, cycle: 3, renewal: 6, members: [{ name: "Luca", share: 5 }, { name: "Marta", share: 5 }], renewalAlert: true, billingDay: 28, notice: 30 }),
        L.sub({ id: "s2", name: "Spotify", cat: "musica", total: 12, members: [{ name: "Luca", share: 3 }] }),
        L.sub({ id: "s3", name: "Dropbox", cat: "cloud", total: 9, trialEnd: new Date(2026, 6, 10).toISOString() })] });
      dati.settings.lang = "de";
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00+02:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      const { chiavi } = E.chiaviETdinamiche(html);
      await ev((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; tab = "abbonamenti"; render(); }, chiavi);
      // i testi del foglio: ogni nodo di testo, placeholder, aria-label, titolo, Salva, Annulla
      const foglio = () => ev(() => { const r = [], w = document.createTreeWalker($("sheet"), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t) r.push(t); }
        for (const e of $("sheet").querySelectorAll("[placeholder]")) r.push(e.placeholder); for (const e of $("sheet").querySelectorAll("[aria-label]")) r.push(e.getAttribute("aria-label"));
        return r.concat([$("shTitle").textContent, $("shSave").textContent, $("shCancel").textContent]); });
      // testi che per scelta restano com'e': unita', simboli, numeri, nomi di mesi (Task 4), nomi delle persone e dei servizi (dati)
      const MESI = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
      const restaItaliano = (t) => /^(CHF|✕|\+|−|\d+|0\.00|[\d.]+)$/.test(t) || MESI.includes(t) || ["Luca", "Marta", "Netflix"].includes(t);
      const nonTradotti = (r) => r.filter((t) => !t.startsWith("DE:") && !restaItaliano(t));
      const clic = (testo) => ev((t) => { const e = [...document.querySelectorAll("#shBody button, #shBody .row, #shBody [role=button]")].find((x) => x.textContent.trim() === t); if (!e) return false; e.click(); return true; }, testo);

      // scheda Abbonamenti
      const lista = await ev(() => $("view").innerText);
      L.eq("area c (de finto): scheda Abbonamenti: gruppi per tipo (nome, conteggio, totale al mese) e righe (rinnovo, tua quota, periodo, La tua parte), nomi e importi intatti", lista, "DE:Musica\nDE:1 abbonamento\nCHF 12.00\n›\nSpotify\nDE:tua CHF 9.00 · Luca\nCHF 12.00\nDE:Video\nDE:1 abbonamento\nCHF 6.67\n›\nNetflix\nDE:rinnovo 28 giu · Luca, Marta\nCHF 20.00\nDE:al trimestre\nDE:Cloud\nDE:1 abbonamento\nCHF 9.00\n›\nDropbox\nDE:prova fino 10 lug\nDE:DE:Solo tu · tua CHF 9.00\nCHF 9.00\nDE:La tua parte ≈ CHF 12.33 al mese"); // Dropbox in prova non conta; "Solo tu" e' un valore gia' tradotto dentro la frase "{0} · tua {1}"
      L.eq("area c (de finto): scheda Abbonamenti: titolo, '+' e stato vuoto", await ev(() => { const a = [$("top").innerText.replace(/\n/g, "|"), $("top").querySelector("button").getAttribute("aria-label")]; const sv = S.subs; S.subs = []; render(); a.push($("view").innerText.replace(/\n/g, "|")); S.subs = sv; render(); return a; }),
        ["DE:Abbonamenti|+", "DE:Nuovo abbonamento", "DE:Nessun abbonamento|DE:Aggiungi Spotify, Netflix o qualsiasi abbonamento che dividi.|DE:Aggiungi abbonamento|DE:Prova con dati di esempio"]);
      L.eq("area c (de finto): prova gratuita sulla riga", await ev(() => { const r = [...document.querySelectorAll("#view .row")].find((x) => /Dropbox/.test(x.textContent)); return r.querySelector(".badge").textContent; }), "DE:prova fino 10 lug");

      // nuovo abbonamento: tutti i testi del foglio
      await ev(() => editSub(null));
      const nuovo = await foglio();
      L.check("area c (de finto): nuovo abbonamento: ogni testo del foglio e' tradotto (restano solo unita', simboli, mesi)", nonTradotti(nuovo).length === 0, nonTradotti(nuovo));
      L.eq("area c (de finto): nuovo abbonamento: titolo, Salva (anche il predefinito di openSheet), Annulla, segnaposto e aria-label", [nuovo.at(-3), nuovo.at(-2), nuovo.at(-1), nuovo.includes("DE:Nome (es. Spotify Family)"), nuovo.includes("DE:Nome"), nuovo.includes("DE:Costo"), nuovo.includes("DE:Nome persona"), nuovo.includes("DE:Quota"), nuovo.includes("DE:Rimuovi persona")], ["DE:Nuovo abbonamento", "DE:Salva", "DE:Annulla", true, true, true, true, true, true]);
      L.eq("area c (de finto): nuovo abbonamento: i quattro cicli, costo, tipi e persone", await ev(() => [[...document.querySelectorAll("#shBody .seg button")].map((x) => x.textContent), [...document.querySelectorAll("#shBody .cat > span:last-child")].map((x) => x.textContent), [...document.querySelectorAll("#shBody .sechead")].map((x) => x.textContent), $("mineNote").textContent]),
        [["DE:Mese", "DE:3 mesi", "DE:6 mesi", "DE:Anno"], ["DE:Musica", "DE:Video", "DE:Cloud", "DE:Giochi", "DE:Notizie", "DE:Fitness", "DE:Software", "DE:Internet e telefono", "DE:Altro"], ["DE:Da quando lo dividete", "DE:Tipo", "DE:Con chi lo dividi", "DE:Promemoria", "DE:Rinnovo e disdetta"], "DE:La tua quota: CHF 0.00 DE:al mese."]);
      L.eq("area c: i VALORI (dati) dei tipi, del preavviso e del giorno non si traducono; le chiavi dei tipi restano gli id", await ev(() => [[...document.querySelectorAll("#shBody .cat")].map((x) => x.dataset.c), [...document.querySelectorAll("#shBody select")].find((s) => s.getAttribute("aria-label") === "DE:Preavviso di disdetta") && [...[...document.querySelectorAll("#shBody select")].find((s) => s.getAttribute("aria-label") === "DE:Preavviso di disdetta").options].map((o) => o.value), Object.values(CATS).map((c) => c.name), Object.values(PER), Object.values(COST)]),
        [["musica", "video", "cloud", "giochi", "notizie", "fitness", "software", "internet", "altro"], ["0", "7", "14", "30", "60", "90"], ["Musica", "Video", "Cloud", "Giochi", "Notizie", "Fitness", "Software", "Internet e telefono", "Altro"], ["al mese", "al trimestre", "al semestre", "all'anno"], ["Costo mensile", "Costo trimestrale", "Costo semestrale", "Costo annuale"]]);
      L.eq("area c: guessCat usa le parole chiave, non i nomi tradotti", await ev(() => { const r = ["Netflix", "Spotify Family", "Swisscom", "Palestra", "xyz"].map(guessCat); const k = Object.values(CATS).map((c) => c.keys.length); return [r, k]; }), [["video", "musica", "internet", "fitness", "altro"], [7, 12, 6, 7, 10, 6, 8, 10, 0]]);
      L.eq("area c (de finto): categoria: catName() passa dal dizionario, tipo sconosciuto = Altro", await ev(() => [catName("video"), catName("internet"), catName("boh")]), ["DE:Video", "DE:Internet e telefono", "DE:Altro"]);
      // il nome scritto dall'utente resta, il tipo si indovina e la scelta del tipo passa dall'id
      await ev(() => { const n = $("fName"); n.value = "Spotify Family"; n.dispatchEvent(new Event("input")); });
      L.eq("area c (de finto): nome scritto dall'utente intatto, tipo indovinato (musica), nome del tipo tradotto", await ev(() => [$("fName").value, document.querySelector("#shBody .cat.sel").dataset.c, document.querySelector("#shBody .cat.sel > span:last-child").textContent]), ["Spotify Family", "musica", "DE:Musica"]);
      // ciclo trimestrale, data nel passato, trial, rinnovo, persone
      await clic("DE:3 mesi");
      await ev(() => { const s = $("fStart"); s.value = "2026-03-10"; s.dispatchEvent(new Event("change")); });
      await clic("DE:+ Aggiungi persona");
      const trim = await foglio();
      L.check("area c (de finto): ciclo trimestrale con rate: ogni testo e' tradotto", nonTradotti(trim).length === 0, nonTradotti(trim));
      const tx = await ev(() => [...document.querySelectorAll("#shBody .secfoot, #shBody .sechead, #shBody label, #shBody .row > span")].map((e) => e.textContent));
      L.check("area c (de finto): ciclo trimestrale: costo, mesi passati (plurale), addebito, rinnovo, rata, quota con periodo", ["DE:Costo trimestrale", "DE:I 3 mesi passati sono già stati pagati", "DE:L'addebito è il 10 di ogni rinnovo.", "DE:I mesi passati vengono segnati come pagati: li trovi con ‹ in Questo mese e puoi togliere la spunta a chi non ha pagato.", "DE:Rinnovo", "DE:Mese del rinnovo", "DE:La quota viene divisa in rate mensili, arrotondate ai 5 centesimi; l'ultima rata del periodo corregge la differenza.", "DE:Con chi lo dividi (quota DE:al trimestre)", "DE:La tua quota: CHF 0.00 DE:al trimestre."].every((t) => tx.includes(t)), tx);
      await clic("DE:Tutto al rinnovo");
      L.check("area c (de finto): 'Tutto al rinnovo' con il mese del rinnovo", (await ev(() => [...document.querySelectorAll("#shBody .secfoot")].map((e) => e.textContent))).includes("DE:Nel mese del rinnovo (giugno) ognuno paga la quota intera; negli altri mesi niente."));
      await clic("DE:Una rata al mese");
      // il mese scorso (plurale 1) e la scelta "mesi passati restano da pagare"
      await ev(() => { const s = $("fStart"); s.value = "2026-05-10"; s.dispatchEvent(new Event("change")); });
      L.check("area c (de finto): 'Il mese scorso' (Tn, uno) e mesi passati da pagare", (await ev(() => [...document.querySelectorAll("#shBody label")].map((e) => e.textContent))).includes("DE:Il mese scorso è già stato pagato"));
      await ev(() => { $("swPastPaid").click(); });
      L.check("area c (de finto): mesi passati da pagare", (await ev(() => [...document.querySelectorAll("#shBody .secfoot")].map((e) => e.textContent))).includes("DE:I mesi passati restano da pagare: in Questo mese, con ‹, vedi chi è in ritardo."));
      await ev(() => { $("swPastPaid").click(); $("swTrial").click(); });
      const prova = await foglio();
      L.check("area c (de finto): prova gratuita: ogni testo e' tradotto, plurale '3 giorni prima'", nonTradotti(prova).length === 0 && prova.includes("DE:La prova finisce il") && prova.includes("DE:3 giorni prima") && prova.includes("DE:Avvisami prima della fine") && prova.some((t) => /^DE:La prova finisce \S+ \d+ \S+ 2026\. Ti avviso \S+ \d+ \S+ 2026, così puoi disdire se non ti interessa\.$/.test(t)), nonTradotti(prova));
      await ev(() => { document.querySelector("#shBody .stepper button").click(); document.querySelector("#shBody .stepper button").click(); });
      L.eq("area c (de finto): plurale dei giorni di avviso (uno)", await ev(() => [...document.querySelectorAll("#shBody .row > span.grow")].map((e) => e.textContent).filter((t) => /giorn/.test(t))), ["DE:1 giorno prima"]);
      await ev(() => { $("swTrial").click(); });
      // promemoria proprio e persone
      await ev(() => { $("swOwnRem").click(); });
      const rem = await foglio();
      L.check("area c (de finto): promemoria proprio: ogni testo e' tradotto, 'Il 29 (o l'ultimo giorno)', frase della scadenza", nonTradotti(rem).length === 0 && rem.includes("DE:Il 29 (o l'ultimo giorno)") && rem.includes("DE:Il 5") && rem.includes("DE:Giorno del mese") && rem.includes("DE:Ora") && rem.some((t) => /^DE:Ogni mese il 15: è la scadenza per pagare\. DE:Lo trovi e lo modifichi anche in Promemoria\.$/.test(t)), nonTradotti(rem));
      L.eq("area c: le opzioni del giorno hanno i valori numerici (dati) intatti", await ev(() => { const s = $("remDay"); return [s.options.length, s.options[0].value, s.options[30].value, s.options[28].text, s.options[0].text]; }), [31, "1", "31", "DE:Il 29 (o l'ultimo giorno)", "DE:Il 1"]);
      // nomi e quote: duplicato, quote oltre il costo, dividi in parti uguali senza costo
      const digita = (sel, i, val) => ev(([s, k, v]) => { const e = document.querySelectorAll(s)[k]; e.value = v; e.dispatchEvent(new Event("input")); }, [sel, i, val]);
      await digita("#shBody input[aria-label='DE:Nome persona']", 0, "Anna"); await digita("#shBody input[aria-label='DE:Costo']", 0, "10"); await digita("#shBody input[aria-label='DE:Quota']", 0, "4");
      L.eq("area c (de finto): 'La tua quota' con importo e periodo (persona Anna intatta)", await ev(() => [$("mineNote").textContent, document.querySelector("#shBody input[aria-label='DE:Nome persona']").value]), ["DE:La tua quota: CHF 6.00 DE:al trimestre.", "Anna"]);
      await digita("#shBody input[aria-label='DE:Quota']", 0, "12");
      L.eq("area c (de finto): le quote superano il costo: messaggio e salvataggio bloccato con avviso", await ev(() => [$("mineNote").textContent, $("shSave").disabled, sheetSave(), $("toast").textContent]), ["DE:Le quote superano il costo di CHF 2.00: correggile per poter salvare.", true, false, "DE:Le quote superano il costo: correggile prima di salvare"]);
      await clic("DE:+ Aggiungi persona"); await digita("#shBody input[aria-label='DE:Nome persona']", 0, "Anna"); await digita("#shBody input[aria-label='DE:Nome persona']", 1, "anna"); await digita("#shBody input[aria-label='DE:Quota']", 0, "2"); await digita("#shBody input[aria-label='DE:Quota']", 1, "2");
      L.eq("area c (de finto): nome doppio: messaggio col nome scritto dall'utente", await ev(() => $("mineNote").textContent), "DE:anna compare due volte: usa nomi diversi.");
      await digita("#shBody input[aria-label='DE:Nome persona']", 1, "Bea");
      await ev(() => { document.querySelectorAll("#shBody input[aria-label='DE:Quota']").forEach((e, i) => { e.value = i ? "" : "2"; e.dispatchEvent(new Event("input")); }); });
      const tocca = (testo) => ev((t) => { const r = [...document.querySelectorAll("#shBody .row")].find((x) => x.textContent.trim() === t); r.click(); }, testo);
      await tocca("DE:Dividi in parti uguali (te incluso)");
      L.eq("area c (de finto): 'Dividi in parti uguali' (quote = costo / persone con te)", await ev(() => [...document.querySelectorAll("#shBody input[aria-label='DE:Quota']")].map((e) => e.value)), ["3.35", "3.35", ""]);
      // salva: dati nuovi senza testo tradotto, toast con la data
      const salvato = await ev(() => { const r = sheetSave(); const s = S.subs[S.subs.length - 1]; closeSheet(); return { r, toast: $("toast").textContent, sub: s, json: JSON.stringify(S) }; });
      L.check("area c (de finto): nuovo abbonamento salvato: toast tradotto con la data", salvato.r !== false && /^DE:Abbonamento aggiunto dal \S+ 10 maggio 2026$/.test(salvato.toast), salvato.toast);
      L.check("area c: nessun testo tradotto finisce nei dati (S contiene 'DE:'? no); tipo = id, ciclo numerico, nomi dell'utente", !salvato.json.includes("DE:") && salvato.sub.cat === "musica" && salvato.sub.cycle === 3 && salvato.sub.name === "Spotify Family" && salvato.sub.members.map((m) => m.name).join() === "Anna,Bea" && salvato.sub.split === "rate", salvato.sub);
      L.check("area c (de finto): il promemoria creato dall'abbonamento ha l'etichetta dell'utente, non un testo tradotto", await ev(() => { const r = S.reminders.filter((x) => x.subs.length === 1 && x.subs[0] === S.subs[S.subs.length - 1].id); return r.length === 1 && r[0].label === "Spotify Family"; }));

      // modifica di un abbonamento con cambio di condizioni ("Da quando vale il cambio") e conferma di eliminazione
      await ev(() => editSub(S.subs.find((x) => x.id === "s1")));
      const mod = await foglio();
      L.check("area c (de finto): modifica: ogni testo e' tradotto, titolo 'Modifica', 'Elimina abbonamento', riga di addebito", nonTradotti(mod).length === 0 && mod.at(-3) === "DE:Modifica" && mod.includes("DE:Elimina abbonamento") && mod.includes("DE:Elimina abbonamento Netflix") && mod.some((t) => /^DE:Addebito il 28\. DE:Prossimo rinnovo: \S+ 28 giugno 2026\. Il termine per disdirlo era \S+ 29 maggio 2026: è passato\. Per il rinnovo di \S+ 28 settembre 2026: entro \S+ 29 agosto 2026\. DE:Ti avviso \S+ 26 agosto 2026\.$/.test(t)), nonTradotti(mod));
      await digita("#shBody input[aria-label='DE:Costo']", 0, "30");
      const eff = await ev(() => [[...document.querySelectorAll("#effBox .sechead, #effBox .row > span, #effBox .secfoot")].map((e) => e.textContent), document.querySelector("#effBox select").getAttribute("aria-label"), [...document.querySelector("#effBox select").options].slice(6, 9).map((o) => [o.value, o.text])]);
      L.eq("area c (de finto): 'Da quando vale il cambio': testi, aria-label e opzioni (valori numerici intatti, mesi come valori)", eff, [["DE:Da quando vale il cambio", "DE:Vale da", "DE:Fino a maggio resta CHF 20.00; da giugno 2026 diventa CHF 30.00. I pagamenti già segnati non cambiano."], "DE:Da quando vale il cambio", [["0", "DE:Questo mese"], ["1", "DE:Il prossimo mese"], ["2", "Agosto 2026"]]]);
      await tocca("DE:Elimina abbonamento");
      L.eq("area c (de finto): eliminazione: chiede conferma (testo e aria-label con il nome del servizio)", await ev(() => { const r = document.querySelector("#shBody .danger"); return [r.textContent, r.parentElement.getAttribute("aria-label"), S.subs.some((x) => x.id === "s1")]; }), ["DE:Tocca di nuovo per eliminare", "DE:Tocca di nuovo per eliminare Netflix", true]);
      await tocca("DE:Tocca di nuovo per eliminare");
      L.eq("area c (de finto): eliminazione confermata: avviso e abbonamento tolto", await ev(() => [($("toast").querySelector("span") || $("toast")).textContent, S.subs.some((x) => x.id === "s1"), $("sheet").hidden]), ["DE:Abbonamento eliminato", false, true]);
      // salvare una modifica
      await ev(() => editSub(S.subs.find((x) => x.id === "s2")));
      await digita("#shBody input[aria-label='DE:Nome']", 0, "Spotify Duo");
      const salvato2 = await ev(() => { const r = sheetSave(); const out = { r, toast: $("toast").textContent, json: JSON.stringify(S) }; closeSheet(); return out; });
      L.check("area c (de finto): modifica salvata: avviso 'Salvato' tradotto, nessun testo tradotto nei dati", salvato2.toast === "DE:Salvato" && !salvato2.json.includes("DE:") && salvato2.json.includes("Spotify Duo"), salvato2.toast);
      // openSheet: l'etichetta di salvataggio predefinita e quella data
      L.eq("area c (de finto): openSheet: 'Salva' predefinito tradotto e etichetta data intatta", await ev(() => { openSheet("T1", () => {}, () => {}); const a = [$("shTitle").textContent, $("shSave").textContent]; closeSheet(); openSheet("T2", () => {}, () => {}, "Fatto"); const b = $("shSave").textContent; closeSheet(); return [a, b]; }), [["T1", "DE:Salva"], "Fatto"]);
      L.eq("area c: openSheet con lang it: 'Salva' resta Salva (nessun testo tradotto in data)", await ev(() => { setLang("it"); openSheet("T", () => {}, () => {}); const a = $("shSave").textContent; closeSheet(); setLang("de"); return a; }), "Salva");
      L.check("area c (de finto): nessun errore in console", p.errors.length === 0, p.errors);
    } finally { await b.close(); srv.close(); }
  }

  // ---------------------------------------------------------------- (viii) area (d): Statistiche, Promemoria, Impostazioni, backup, aiuto (dizionario finto "DE:" + chiave)
  {
    const { srv, url } = await L.serve(), b = await L.launch();
    try {
      const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
      const WDC = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"], WDL = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
      const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
      // parole che sono dati o nomi propri e non si traducono (nomi scritti dall'utente, servizi, mesi e giorni: Task 4)
      const DATI = ["Italiano", "English", "Deutsch", "Français", "Español" /* nomi delle lingue nel selettore: ognuno nella propria lingua, non si traducono */, "Netflix", "Spotify", "Dropbox", "Luca", "Marta", "Anna", "Rata auto", "Mio nome", "079 111 22 33", "CHF", "Remabo", "WhatsApp", "SMS", "TWINT", "IBAN", ...MESI, ...MESI.map(cap), ...MESI.map((x) => x.slice(0, 3)), ...MESI.map((x) => cap(x.slice(0, 3))), ...WDC, ...WDC.map(cap), ...WDL, ...WDL.map(cap)].sort((a, c) => c.length - a.length);
      const senzaDati = (t) => { let x = t; for (const d of DATI) x = x.replace(new RegExp(`(?<![A-Za-zÀ-ÿ])${d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-zÀ-ÿ])`, "g"), " "); return x; };
      const nonTradotte = (testi) => testi.filter((t) => !t.includes("DE:") && /[A-Za-zÀ-ÿ]{2,}/.test(senzaDati(t)));
      const dati = L.base({
        subs: [L.sub({ id: "s1", name: "Netflix", cat: "video", total: 20, members: [{ name: "Luca", share: 5 }, { name: "Marta", share: 5 }], renewalAlert: true, billingDay: 28, notice: 1 }),
          L.sub({ id: "s2", name: "Spotify", cat: "musica", total: 12, members: [{ name: "Luca", share: 3 }] }),
          L.sub({ id: "s3", name: "Dropbox", cat: "cloud", total: 9 })],
        reminders: [
          { id: "r1", on: true, all: true, subs: [], rep: "mese", day: 5, h: 9, m: 0, we: "no", label: "", endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), onceY: 2026, onceM: 5 },
          { id: "r2", on: true, all: false, subs: ["s1"], rep: "una", day: 20, h: 18, m: 30, we: "prima", label: "Rata auto", endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), onceY: 2026, onceM: 7 },
          { id: "r3", on: true, all: true, subs: [], rep: "mese", day: 0, h: 8, m: 0, we: "dopo", label: "", endMode: "dopo", endCount: 6, endDate: null, start: new Date(2026, 4, 1).toISOString(), onceY: 2026, onceM: 5 },
          { id: "r4", on: false, all: false, subs: ["s2", "s3"], rep: "mese", day: 31, h: 12, m: 30, we: "no", label: "", endMode: "data", endCount: 12, endDate: new Date(2026, 8, 1).toISOString(), start: new Date(2026, 0, 1).toISOString(), onceY: 2026, onceM: 5 },
          { id: "r5", on: true, all: true, subs: [], rep: "mese", day: 3, h: 9, m: 0, we: "no", label: "", endMode: "data", endCount: 12, endDate: new Date(2026, 2, 1).toISOString(), start: new Date(2026, 0, 1).toISOString(), onceY: 2026, onceM: 5 },
          { id: "r6", on: true, all: false, subs: [], rep: "mese", day: 9, h: 9, m: 0, we: "no", label: "", endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), onceY: 2026, onceM: 5 }],
        contacts: { luca: "079 111 22 33" },
        payments: { "2026-04": { "s1|luca": { on: new Date(2026, 3, 8, 9).toISOString(), amount: 5 }, "s1|marta": { on: new Date(2026, 3, 5, 9).toISOString(), amount: 5 } },
          "2026-05": { "s1|luca": { on: new Date(2026, 4, 6, 9).toISOString(), amount: 5 }, "s2|luca": { on: new Date(2026, 4, 5, 9).toISOString(), amount: 3 } } } });
      Object.assign(dati.settings, { lang: "de", sign: "Anna", twint: "079 111 22 33", lastBackup: new Date(2026, 5, 10, 12).toISOString(), mode: "chiaro", webNoteSeen: false });
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00+02:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      const { chiavi } = E.chiaviETdinamiche(html);
      await ev((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; }, chiavi);
      /** Tutti i testi visibili (nodi di testo, segnaposto, aria-label, title, opzioni) di #top, #view, #tabbar e del foglio aperto. */
      const raccogli = (extra = []) => ev((ex) => { const r = []; const roots = ["#top", "#view", "#tabbar", ...ex]; if (!$("sheet").hidden) roots.push("#sheet");
        for (const s of roots) { const root = document.querySelector(s); if (!root) continue; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t) r.push(t); }
          for (const a of ["placeholder", "aria-label", "title"]) for (const e of root.querySelectorAll(`[${a}]`)) r.push(e.getAttribute(a)); for (const e of root.querySelectorAll("option")) r.push(e.textContent.trim()); }
        return r; }, extra);
      /** Disegna la schermata `prep` (stringa di codice) in italiano e in tedesco finto; senza "DE:" il tedesco deve essere l'italiano, e ogni testo deve passare dal dizionario. */
      const vedi = async (nome, prep, minimo = 3) => {
        const out = {};
        for (const lang of ["it", "de"]) { await ev((l) => setLang(l), lang); const r = await ev(prep); if (typeof r === "string" && r.startsWith("ERRORE")) { L.check(`${nome}: prep senza errori`, false, r); return out; } await p.waitForTimeout(30); out[lang] = await raccogli(); await ev(() => { if (!$("sheet").hidden) closeSheet(); }); }
        L.eq(`${nome}: tolto "DE:" il testo tedesco e' quello italiano (valori e ordine intatti)`, out.de.map((t) => t.replace(/DE:/g, "")), out.it);
        const nt = nonTradotte(out.de); L.check(`${nome}: ogni testo passa dal dizionario (restano solo dati e nomi propri)`, nt.length === 0 && out.de.filter((t) => t.includes("DE:")).length >= minimo, nt.slice(0, 8));
        return out;
      };
      const ha = (out, ...righe) => righe.filter((r) => !out.de.includes(r));

      // Statistiche
      {
        const o = await vedi("Statistiche (web)", "tab = 'statistiche'; render()", 12);
        L.eq("Statistiche: titolo, KPI, titoli delle sezioni, legenda con i nomi dei tipi tradotti (catName), grafico, plurali di 'in media N giorno/giorni dopo' (Tn)", ha(o, "DE:Statistiche", "DE:La tua parte", "DE:al mese", "DE:La tua spesa per tipo", "DE:Video", "DE:Musica", "DE:Cloud", "DE:Incassi degli ultimi 6 mesi (CHF)", "DE:Incassato", "DE:Mancante", "DE:Puntualità", "DE:Più cari (al mese)", "DE:Il ritardo si conta dalla scadenza: il giorno del primo promemoria del mese.", "DE:in media 1 giorno dopo"), []);
        L.check("Statistiche: il KPI mensile e annuale (un testo ciascuno, valori intatti)", o.de.some((t) => /^DE:CHF [\d.]+ all'anno ·$/.test(t)) && o.de.some((t) => /^DE:risparmi CHF [\d.]+$/.test(t)) && o.de.some((t) => /^DE:In tutto ≈ CHF [\d.]+ al mese$/.test(t)), o.de.slice(0, 20));
        L.check("Statistiche: 'N pagamenti · M scaduti non pagati' in un'unica frase e il grafico ha il suo aria-label", o.de.some((t) => /^DE:\d+ pagament[oi](?: · DE:\d+ scadut[oi] non pagat[oi])?$/.test(t)) && o.de.includes("DE:La tua spesa per tipo") && o.de.includes("DE:Incassi degli ultimi 6 mesi"), o.de.filter((t) => /pagament/.test(t)));
        L.eq("Statistiche (it): il testo italiano di sempre (plurale 'giorno'/'giorni' e legenda in italiano)", [o.it.includes("in media 1 giorno dopo"), o.it.includes("Video"), o.it.includes("Più cari (al mese)")], [true, true, true]);
        // senza abbonamenti: stato vuoto
        const v = await ev(() => { const sv = S.subs; S.subs = []; tab = "statistiche"; render(); const r = [...document.querySelectorAll("#view .empty b, #view .empty span, #view .empty button")].map((e) => e.textContent); S.subs = sv; render(); return r; });
        L.eq("Statistiche vuote (de finto): titolo, testo e pulsante", v, ["DE:Ancora niente da mostrare", "DE:Aggiungi un abbonamento: qui vedrai quanto spendi e chi paga puntuale.", "DE:Prova con dati di esempio"]);
      }
      // plurali corretti (giro 3e): Statistiche "N pagamento/i · M scaduto/i non pagato/i" e "Ne resta/restano N"
      {
        const st = await ev(() => { setLang("it"); const sv = [S.subs, S.payments]; const out = [];
          const prova = (pag) => { S.subs = [{ ...sv[0][0], members: [{ name: "Marta", share: 5 }], createdAt: new Date(2026, 4, 1, 12).toISOString(), startDay: "2026-05-01", renewalAlert: false }]; S.payments = pag; tab = "statistiche"; render(); return [...document.querySelectorAll("#view .row .sub")].map((e) => e.textContent).filter((t) => /pagament/.test(t)); };
          out.push(prova({ "2026-05": { "s1|marta": { on: new Date(2026, 4, 6, 9).toISOString(), amount: 5 } } }));
          out.push(prova({ "2026-05": { "s1|marta": { on: new Date(2026, 4, 6, 9).toISOString(), amount: 5 } }, "2026-06": { "s1|marta": { on: new Date(2026, 5, 6, 9).toISOString(), amount: 5 } } }));
          out.push(prova({}));
          S.subs = sv[0]; S.payments = sv[1]; setLang("de"); return out; });
        L.eq("Statistiche (it): 1 pagamento / 1 scaduto non pagato, 2 pagamenti, 0 pagamenti / 1 scaduto (Tn)", st, [["1 pagamento · 1 scaduto non pagato"], ["2 pagamenti"], ["0 pagamenti · 2 scaduti non pagati"]]);
        const nr = await ev(() => { setLang("it"); const sv = S.reminders; const out = [];
          for (const cnt of [3, 4, 2]) { S.reminders = [{ id: "rz", on: true, all: true, subs: [], rep: "mese", day: 5, h: 9, m: 0, we: "no", label: "", endMode: "dopo", endCount: cnt, endDate: null, start: new Date(2026, 4, 1).toISOString(), onceY: 2026, onceM: 5 }]; editReminder(S.reminders[0]); out.push([...document.querySelectorAll("#sheet .secfoot")].map((e) => e.textContent).filter((t) => /Ultimo avviso/.test(t))[0]); closeSheet(); }
          S.reminders = sv; setLang("de"); return out; });
        L.check("Promemoria (it): 'Ne resta 1' / 'Ne restano 2' / il promemoria gia' finito (Tn)", /Ne resta 1, poi si ferma da solo\.$/.test(nr[0]) && /Ne restano 2, poi si ferma da solo\.$/.test(nr[1]) && /Il promemoria è già finito\.$/.test(nr[2]), nr);
      }
      // Promemoria: elenco e calendario
      {
        const o = await vedi("Promemoria: elenco e calendario (web)", "tab = 'promemoria'; remView.y = 2026; remView.m = 5; apertiElenchi.add('promemoria'); render()", 20); // con piu' di 5 promemoria le altre stanno nella tendina: la si apre
        await ev(() => { apertiElenchi.clear(); });
        L.eq("Promemoria (elenco): titolo, '+', avviso web, legenda, righe con la frase del giorno (whenText), stato e aria-label dell'interruttore; i dati dell'utente restano", ha(o,
          "DE:Promemoria", "DE:Nuovo promemoria", "DE:Sul web le notifiche non arrivano: scadenze e ritardi li vedi aprendo l'app.", "DE:Chiudi", "DE:Mese precedente", "DE:Mese successivo", "DE:in arrivo", "DE:in pausa", "DE:passato", "DE:I tuoi promemoria",
          "DE:Il 5 del mese alle 09:00", "DE:L'ultimo giorno del mese alle 08:00", "DE:Il 31 (o l'ultimo giorno) alle 12:30", "DE:Una volta: " + (await ev(() => withYear(new Date(2026, 7, 20)))) + " alle 18:30", "DE:Terminato",
          "DE:Attivo: DE:Il 5 del mese alle 09:00", "DE:Attivo: Rata auto (Netflix)", "DE:Attivo: DE:Il 31 (o l'ultimo giorno) alle 12:30 (Spotify, Dropbox)"), []);
        L.check("Promemoria (elenco): l'etichetta scritta dall'utente resta com'e' e la riga sotto ha la frase tradotta", o.de.includes("Rata auto") && o.de.some((t) => /^DE:Una volta: .* alle 18:30$/.test(t)), o.de.filter((t) => /Rata|Una volta/.test(t)));
        L.check("Promemoria (elenco): 'Terminato il {0}', 'Prossimo: {0}', 'fino a {0}', 'In pausa' e 'Nessun abbonamento' sono frasi uniche unite da un separatore", o.de.some((t) => /^DE:Terminato il /.test(t)) && o.de.some((t) => /^DE:Prossimo: [^·]+ · DE:fino a /.test(t)) && o.de.includes("DE:In pausa · Spotify, Dropbox") && o.de.some((t) => /^DE:Prossimo: [^·]+ · DE:Nessun abbonamento$/.test(t)), o.de.filter((t) => /Terminat|Prossimo|pausa/.test(t)));
        L.check("Promemoria: 'Già passati a {0}' e legenda dei giorni nel calendario (aria-label di ogni stato)", o.de.some((t) => /^DE:Già passati a giugno$/.test(t)) && o.de.some((t) => /DE:promemoria in arrivo|DE:qui arriva l'avviso|DE:promemoria già passato|DE:oggi/.test(t)), o.de.filter((t) => /passati|promemoria/.test(t)).slice(0, 6));
        // senza promemoria: stato vuoto
        const v = await ev(() => { const sv = S.reminders; S.reminders = []; tab = "promemoria"; render(); const r = [...document.querySelectorAll("#view .empty b, #view .empty span, #view .empty button")].map((e) => e.textContent); S.reminders = sv; render(); return r; });
        L.eq("Promemoria vuoti (de finto): titolo, testo e pulsante", v, ["DE:Nessun promemoria", "DE:Scegli tu il giorno: uno solo per tutti gli abbonamenti, oppure uno diverso per ogni rinnovo.", "DE:Promemoria il 1° del mese alle 09:00"]);
        const n = await ev(() => { S.reminders = []; tab = "promemoria"; render(); const b = document.querySelector("#view .empty button"); b.click(); const r = { rem: S.reminders.map((x) => ({ label: x.label, all: x.all })), json: JSON.stringify(S) }; return r; });
        L.check("Promemoria: il promemoria del pulsante di esempio ha etichetta vuota (nessun testo tradotto nei dati)", n.rem.length === 1 && n.rem[0].label === "" && !n.json.includes("DE:"), n);
        await ev((d) => { S.reminders = d; save(); }, dati.reminders);
      }
      // Promemoria: il foglio (nuovo e modifica in tutte le forme)
      {
        const forme = [["nuovo", "editReminder(null)"], ["ogni mese, mai finisce, giorno 5", "editReminder(S.reminders[0])"], ["una volta, etichetta e abbonamenti scelti, se cade nel fine settimana: Venerdi prima", "editReminder(S.reminders[1])"],
          ["ultimo giorno, dopo N volte", "editReminder(S.reminders[2])"], ["in pausa, giorno 31, in una data, Lunedi dopo", "editReminder(S.reminders[3])"], ["gia' finito", "editReminder(S.reminders[4])"], ["nessun abbonamento scelto", "editReminder(S.reminders[5])"]];
        for (const [nome, prep] of forme) await vedi(`Promemoria, foglio (${nome})`, prep, 15);
        // avanti e indietro nei mesi: note del calendario (inizia a, gia' finito, fissato a, ha solo N giorni)
        const note = {};
        for (const [nome, i, passi] of [["fissato a", 1, 3], ["inizia a", 3, -9], ["gia' finito", 4, 3], ["ha solo", 3, 0], ["ultimo giorno", 2, 0], ["giorno normale", 0, 0]]) {
          const o = {}; for (const lang of ["it", "de"]) { await ev((l) => setLang(l), lang);
            o[lang] = await ev(([ix, k]) => { editReminder(S.reminders[ix]); const bt = document.querySelectorAll("#sheet .calhead button"); for (let q = 0; q < Math.abs(k); q++) document.querySelectorAll("#sheet .calhead button")[k < 0 ? 0 : 1].click(); const r = [...document.querySelectorAll("#sheet .calnote")].map((e) => e.textContent); closeSheet(); return r; }, [i, passi]); }
          note[nome] = o;
          L.eq(`Promemoria, nota del calendario (${nome}): senza "DE:" e' l'italiano`, o.de.map((t) => t.replace(/DE:/g, "")), o.it);
          L.check(`Promemoria, nota del calendario (${nome}): una frase sola tradotta`, o.de.length > 0 && o.de.every((t) => t.startsWith("DE:")) , o.de);
        }
        L.check("Promemoria, note: 'fissato a', 'inizia a', 'gia' finito', 'ha solo', 'ultimo giorno' sono le frasi giuste", /^DE:Il promemoria è fissato a /.test(note["fissato a"].de[0]) && /^DE:Il promemoria inizia a /.test(note["inizia a"].de[0]) && /^DE:Il promemoria è già finito: l'ultimo avviso è /.test(note["gia' finito"].de[0]) && /^DE:\S+ ha solo \d+ giorni: l'avviso del 31 arriva /.test(note["ha solo"].de[0]) && /^DE:A \S+ l'ultimo giorno è il /.test(note["ultimo giorno"].de[0]) && /^DE:A \S+ il 5 è /.test(note["giorno normale"].de[0]), Object.fromEntries(Object.entries(note).map(([k, v]) => [k, v.de[0]])));
        // titoli, Salva, Annulla, conferma di eliminazione, toast
        const t = await ev(() => { editReminder(null); const a = [$("shTitle").textContent, $("shSave").textContent, $("shCancel").textContent]; closeSheet(); editReminder(S.reminders[0]); a.push($("shTitle").textContent); closeSheet(); return a; });
        L.eq("Promemoria, foglio: titolo nuovo/modifica, Salva e Annulla", t, ["DE:Nuovo promemoria", "DE:Salva", "DE:Annulla", "DE:Modifica promemoria"]);
        const el_ = await ev(() => { editReminder(S.reminders[0]); const r = document.querySelector("#sheet .danger"); const a = [r.textContent]; r.parentElement.click(); a.push(document.querySelector("#sheet .danger").textContent); document.querySelector("#sheet .danger").parentElement.click(); a.push($("toast").textContent, S.reminders.some((x) => x.id === "r1"), $("sheet").hidden); return a; });
        L.eq("Promemoria: elimina (testo, secondo tocco, toast, il promemoria sparisce)", el_, ["DE:Elimina promemoria", "DE:Tocca di nuovo per eliminare", "DE:Promemoria eliminato", false, true]);
        await ev((d) => { S.reminders = d; save(); }, dati.reminders);
        const sv = await ev(() => { editReminder(null); const r1 = sheetSave(); const a = [$("toast").textContent]; editReminder(S.reminders[S.reminders.length - 1]); const lt = document.querySelector("#sheet input[aria-label='DE:Titolo']"); a.push(!!lt, lt && lt.placeholder); lt.value = "Mio nome"; lt.dispatchEvent(new Event("input")); sheetSave(); a.push($("toast").textContent, S.reminders[S.reminders.length - 1].label, JSON.stringify(S).includes("DE:")); return a; });
        L.eq("Promemoria: salvataggio (toast aggiunto/aggiornato, segnaposto e aria-label del titolo, etichetta scritta dall'utente salvata cosi' com'e', nessun testo tradotto nei dati)", sv, ["DE:Promemoria aggiunto", true, "DE:Facoltativo: se vuoto mostra il totale", "DE:Promemoria aggiornato", "Mio nome", false]);
        await ev((d) => { S.reminders = d; save(); }, dati.reminders);
        // anteprima della notifica e testi delle opzioni
        const an = await ev(() => { editReminder(S.reminders[0]); const r = [...document.querySelectorAll("#sheet .notif .nbTitle, #sheet .notif p, #sheet .secfoot")].map((e) => e.textContent); closeSheet(); return r; });
        L.check("Promemoria: anteprima ('Come arriverà la notifica'): titolo e testo della notifica nella lingua dell'app, nota sul web", an.some((t) => /^DE:Da incassare: CHF/.test(t)) && an.includes("DE:Così arriverebbe nell'app per Android o iPhone; nella versione web non arrivano notifiche."), an);
      }
      // Impostazioni (web)
      {
        const o = await vedi("Impostazioni (web, tema predefinito)", "tab = 'impostazioni'; render()", 40);
        L.eq("Impostazioni: sezioni, temi, colori, sfondo, aspetto, accesso, messaggi, backup, aiuto, dati", ha(o,
          "DE:Impostazioni", "DE:Tema", "DE:Predefinito", "DE:Mare", "DE:Sakura", "DE:Stelle", "DE:Aurora", "DE:Autunno", "DE:Neve", "DE:Icone degli abbonamenti con questo tema", "DE:Colori", "DE:Colore principale", "DE:Alpino", "DE:Blu", "DE:Lago", "DE:Indaco", "DE:Viola", "DE:Rosa", "DE:Rosso", "DE:Tramonto", "DE:Oro", "DE:Bosco", "DE:Grafite", "DE:Scegli un colore",
          "DE:Sfondo", "DE:Del colore", "DE:Neutro", "DE:Caldo", "DE:L'ultimo cerchio colorato apre la tavolozza per un colore tutto tuo.", "DE:Aspetto", "DE:Chiaro", "DE:Scuro", "DE:Scegli tu se usare l'app chiara o scura.", "DE:Accesso", "DE:Nessuno", "DE:Codice",
          "DE:Messaggi", "DE:Dove ricevere i soldi", "DE:Firma", "DE:Es. numero di telefono, IBAN o link di pagamento", "DE:Il tuo nome", "DE:Numeri di telefono", "DE:Lingua", "DE:Automatica", "DE:Quello che scrivi in “Dove ricevere i soldi” finisce nei messaggi di promemoria. I numeri delle persone servono per WhatsApp e SMS.",
          "DE:Backup", "DE:Esporta backup", "DE:Importa backup", "DE:Esporta pagamenti per Excel (CSV)", "DE:Aiuto", "DE:Guarda il video tutorial", "DE:Un video di meno di tre minuti che spiega come usare l'app.", "DE:Dati", "DE:Carica dati di esempio", "DE:Cancella tutti i dati"), []);
        L.check("Impostazioni: nome del colore corrente accanto a 'Colore principale', ultimo backup, versione e dati tecnici in una frase", o.de.filter((t) => t === "DE:Alpino").length >= 2 && o.de.some((t) => /DE:Ultimo backup: \S+ 10 giugno 2026\.$/.test(t)) && o.de.some((t) => /^DE:Remabo · versione web 4\.0\.4 · funziona anche senza internet · schermo \d+\/\d+\/\d+$/.test(t)), o.de.filter((t) => /backup|versione/i.test(t)));
        // la sezione "Numeri di telefono" aperta: placeholder e nome accessibile dei campi
        const o2 = await vedi("Impostazioni (web, numeri di telefono aperti)", "phonesOpen = true; tab = 'impostazioni'; render()", 40);
        L.eq("Impostazioni, numeri aperti: placeholder e nome accessibile del campo", ha(o2, "DE:Numeri di telefono", "DE:Aggiungi numero", "DE:Numero di Luca"), []);
        L.check("Impostazioni: il testo del segnaposto/etichetta dell'utente (firma, TWINT, numero di Luca) resta quello scritto", await ev(() => [$("set-sign").value, $("set-twint").value, document.querySelector("#view input[type=tel]").value]).then((r) => JSON.stringify(r) === JSON.stringify(["Anna", "079 111 22 33", "079 111 22 33"])));
        await ev(() => { phonesOpen = false; render(); });
        // tema con sfondo scuro forzato e tema normale: frase col nome del tema
        for (const [tema, forzato] of [["stelle", true], ["neve", false], ["mare", false]]) {
          const q = await vedi(`Impostazioni (tema ${tema})`, `S.settings.theme = ${JSON.stringify(tema)}; tab = 'impostazioni'; render()`, 30);
          L.check(`Impostazioni (tema ${tema}): nota col nome tradotto del tema${forzato ? " e 'sempre scuro'" : ""}`, q.de.some((t) => new RegExp(`^DE:DE:${cap(tema)}: colori, sfondo animato e icone degli abbonamenti in tema\\. Le animazioni si fermano se nel telefono hai attivato "Riduci movimento"\\.$`).test(t)) && (!forzato || q.de.some((t) => t === `DE:Il tema DE:${cap(tema)} è sempre scuro.`)) && (forzato || q.de.includes("DE:Scegli tu se usare l'app chiara o scura.")), q.de.filter((t) => /tema|Tema/.test(t)));
        }
        await ev(() => { S.settings.theme = "predefinito"; });
        // colore su misura, sfondo e valori (dati) intatti
        const cm = await ev(() => { S.settings.accent = "#123456"; S.settings.back = "tinta"; tab = "impostazioni"; render();
          const r = { sub: [...document.querySelectorAll("#view .row .sub")].map((e) => e.textContent), titoli: [...document.querySelectorAll("#view .swatches button")].map((e) => e.title), aria: [...document.querySelectorAll("#view .swatches button")].map((e) => e.getAttribute("aria-label")), lab: document.querySelector("#view .swatches label").getAttribute("aria-label") };
          const bk = [...document.querySelectorAll("#view .seg button")].find((e) => e.textContent === "DE:Neutro"); bk.click(); r.back = S.settings.back; const bt = [...document.querySelectorAll("#view .theme")].map((e) => e.dataset.theme); r.temi = bt;
          const sw = document.querySelectorAll("#view .swatches button")[1]; sw.click(); r.accent = S.settings.accent; r.json = JSON.stringify(S.settings); return r; });
        L.check("Impostazioni: 'Su misura' per un colore a scelta; i nomi dei colori sono nel titolo e nell'aria-label; i valori (neutro, #007AFF, id dei temi) non cambiano", cm.sub.includes("DE:Su misura") && cm.titoli[0] === "DE:Alpino" && cm.aria[1] === "DE:Blu" && cm.lab === "DE:Scegli un colore" && cm.back === "neutro" && cm.accent === "#007AFF" && cm.temi.join() === "predefinito,mare,sakura,stelle,aurora,autunno,neve" && !cm.json.includes("DE:"), cm);
        await ev(() => { S.settings.accent = "#0F8A7A"; S.settings.back = "tinta"; });
        // accesso: codice, impronta
        await vedi("Impostazioni (accesso con codice)", "S.settings.lockMode = 'pin'; S.settings.pinHash = 'x'; S.settings.lockDelay = 60; tab = 'impostazioni'; render()", 30);
        const ac = await ev(() => { const r = [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent), row = [...document.querySelectorAll("#view .row .link")].map((e) => e.textContent); return { r, row }; });
        L.check("Impostazioni (codice): 'Cambia codice', 'Richiedi', Subito/1 min/5 min e la nota del codice di 4 cifre", ac.row.includes("DE:Cambia codice") && ac.r.includes("DE:All'apertura l'app chiede il codice di 4 cifre. Se lo dimentichi non si può recuperare: tieni un backup."), ac);
        await vedi("Impostazioni (accesso con Face ID/impronta sul web)", "S.settings.lockMode = 'bio'; S.settings.pinHash = 'x'; S.settings.webauthnId = 'abc'; tab = 'impostazioni'; render()", 30);
        const bi = await ev(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /apertura/.test(t)));
        L.check("Impostazioni (impronta sul web): nota in una frase con il nome dell'accesso", bi.length === 1 && /^DE:All'apertura l'app chiede DE:\S+ \(se non va, il codice di riserva\)\. Per cambiare devi prima sbloccare\.$/.test(bi[0]), bi);
        await ev(() => { S.settings.lockMode = null; S.settings.pinHash = ""; S.settings.webauthnId = ""; S.settings.lockDelay = 0; tab = "impostazioni"; render(); });
        const nb = await ev(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /si apre direttamente/.test(t)));
        L.check("Impostazioni (nessun blocco): nota unita da due frasi ('L'app si apre direttamente.' + 'X qui non è disponibile: usa il codice.')", nb.length === 1 && /^DE:L'app si apre direttamente\. DE:DE:\S+ qui non è disponibile: usa il codice\.$/.test(nb[0]), nb);
        // CSV: intestazioni in italiano (decisione), nome del file intatto, contenuto senza testo tradotto
        const csv = await ev(() => { const t = paymentsCSV(); return { h: t.split("\r\n")[0], nome: [...document.querySelectorAll("x")].length, de: t.includes("DE:") }; });
        L.check("CSV: intestazioni sempre in italiano e nessun testo tradotto nel file", csv.h === "﻿Mese;Persona;Abbonamento;Importo CHF;Pagato il" && csv.de === false, csv);
        const fl = await ev(() => { const salvati = []; const orig = window.saveFile; window.saveFile = (n, m, c) => salvati.push(n); try { const a = [...document.querySelectorAll("#view .row .link")]; const esp = a.find((e) => e.textContent === "DE:Esporta pagamenti per Excel (CSV)"); esp.parentElement.click(); } finally { window.saveFile = orig; } return salvati; });
        L.check("CSV: 'Esporta pagamenti per Excel (CSV)' chiama saveFile una volta, con un nome di file italiano fisso (fallisce se saveFile non e' intercettato)", fl.length === 1 && /^Remabo-pagamenti-\d{4}-\d{2}-\d{2}\.csv$/.test(fl[0]), fl);
      }
      // dati cancellati / dati di esempio
      {
        const r = await ev(() => { tab = "impostazioni"; render(); const rows = () => [...document.querySelectorAll("#view .row")]; const carica = rows().find((x) => /Carica dati di esempio/.test(x.textContent)); const a = [carica.textContent]; carica.click(); a.push(rows().find((x) => /Sostituisce/.test(x.textContent)).textContent); return a; });
        L.eq("Impostazioni: 'Carica dati di esempio' chiede conferma (secondo testo)", r, ["DE:Carica dati di esempio", "DE:Sostituisce i tuoi dati: tocca di nuovo"]);
        const s2 = await ev(() => { loadSample(); const a = [($("toast").querySelector("span") || $("toast")).textContent, JSON.stringify(S).includes("DE:"), S.subs.map((x) => x.name).join(",")]; return a; });
        L.eq("loadSample: avviso tradotto, nomi di esempio dei servizi e nessun testo tradotto nei dati", s2, ["DE:Dati di esempio caricati: puoi modificarli o cancellarli nelle Impostazioni", false, "Spotify Family,Netflix,Disney+,iCloud+ 2 TB,Microsoft 365 Family"]);
        const w1 = await ev(() => { tab = "impostazioni"; render(); const c = [...document.querySelectorAll("#view .row")].find((x) => /Cancella tutti i dati/.test(x.textContent)); const a = [c.textContent]; c.click(); return a; });
        await p.waitForTimeout(1100); // il secondo tocco entro 1 s non vale
        const w = w1.concat(await ev(() => { const c2 = [...document.querySelectorAll("#view .row")].find((x) => /Tocca di nuovo per cancellare tutto/.test(x.textContent)); const a = [c2.textContent]; c2.click(); a.push(($("toast").querySelector("span") || $("toast")).textContent, S.subs.length, JSON.stringify(S).includes("DE:")); return a; }));
        L.eq("Impostazioni: 'Cancella tutti i dati' (testo, secondo tocco, avviso) e i dati restano senza testo tradotto", w, ["DE:Cancella tutti i dati", "DE:Tocca di nuovo per cancellare tutto", "DE:Dati cancellati", 0, false]);
        await ev((d) => { S.subs = d.subs; S.reminders = d.reminders; S.payments = d.payments; S.contacts = d.contacts; save(); render(); }, dati);
      }
      L.check("area d, pagina web (de finto): nessun errore in console", p.errors.length === 0, p.errors);

      // Android: sezioni che ci sono solo li' (notifiche, sollecito, importi nascosti, import/export), blocco con impronta, file di backup
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block", permissions: ["clipboard-read", "clipboard-write"] });
      const q = await ctx.newPage(); const erroriQ = []; q.on("pageerror", (e) => erroriQ.push(e.message));
      const dA = JSON.parse(JSON.stringify(dati)); Object.assign(dA.settings, { lock: false, lockMode: null, hideNotif: true });
      await q.addInitScript(([seed]) => { const st = { d: seed }; window.__sched = []; window.__saveOk = true; window.__notifOk = false; window.__files = [];
        window.Android = { loadData: () => st.d, saveData: (j) => { if (!window.__saveOk) throw new Error("pieno"); st.d = j; return true; }, scheduleAll: (j) => window.__sched.push(j), setPrivacy() {}, vibrate() {}, setBars() {}, isNightMode: () => false,
          notificationsAllowed: () => window.__notifOk, requestNotifications() { window.__notifOk = true; }, takePending: () => "[]", hasLock: () => true, authenticate() {}, openUrl() {}, copy() {}, saveFile(n) { window.__files.push(n); }, openFile() {} }; }, [JSON.stringify(dA)]);
      await q.clock.install({ time: new Date("2026-06-15T10:00:00+02:00") });
      await q.goto(url); await q.waitForSelector("#tabbar button");
      const evq = (fn, arg) => q.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      await evq((ks) => { I18N.de = {}; for (const k of ks) I18N.de[k] = "DE:" + k; setLang("de"); }, chiavi);
      const raccogliQ = () => evq(() => { const r = []; const roots = ["#top", "#view", "#tabbar"]; if (!$("sheet").hidden) roots.push("#sheet");
        for (const s of roots) { const root = document.querySelector(s); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t) r.push(t); }
          for (const a of ["placeholder", "aria-label", "title"]) for (const e of root.querySelectorAll(`[${a}]`)) r.push(e.getAttribute(a)); } return r; });
      {
        await evq(() => { tab = "impostazioni"; render(); });
        const a = await raccogliQ();
        const nt = nonTradotte(a);
        L.check("Impostazioni (Android): ogni testo passa dal dizionario", nt.length === 0, nt.slice(0, 8));
        L.eq("Impostazioni (Android): sollecito, importi nascosti, backup, aiuto, versione e il nome dell'accesso 'Impronta'", ["DE:Sollecito automatico", "DE:No", "DE:3 g", "DE:14 g", "DE:Nascondi importi nelle notifiche", "DE:Le notifiche non mostrano nomi né importi (nemmeno sullo schermo bloccato): apri l'app per i dettagli.", "DE:5 giorni dopo il promemoria, se qualcuno non ha ancora pagato, ricevi una notifica con chi manca. Se hanno pagato tutti, non arriva.", "DE:Impronta", "DE:Remabo per Android · versione 4.0.4", "DE:I dati restano solo su questo telefono: esporta ogni tanto un backup (per esempio su Google Drive) per non perderli se cambi telefono. DE:Ultimo backup: " + (await evq(() => fmtDate(new Date(S.settings.lastBackup)))) + "."].filter((x) => !a.includes(x)), []);
        await evq(() => { S.settings.hideNotif = false; S.settings.fu = 0; render(); });
        const b2 = await raccogliQ();
        L.check("Impostazioni (Android): notifiche con nomi e 'Nessun sollecito'", b2.includes("DE:Le notifiche mostrano nomi e importi, anche sullo schermo bloccato. Consigliato spegnerle se altri vedono il tuo telefono.") && b2.includes("DE:Nessun sollecito: ricevi solo il promemoria."), b2.filter((t) => /notific|sollecit/i.test(t)));
        await evq(() => { S.settings.lockMode = "bio"; S.settings.pinHash = "x"; S.settings.lock = true; render(); });
        const b3 = await raccogliQ();
        L.check("Impostazioni (Android, impronta): la nota non cita il telefono in pezzi", b3.includes("DE:All'apertura l'app chiede l'impronta, il volto o il PIN del telefono. Per cambiare devi prima sbloccare."), b3.filter((t) => /apertura/.test(t)));
        await evq(() => { S.settings.lockMode = null; S.settings.pinHash = ""; S.settings.lock = false; render(); });
        // Promemoria su Android: permesso, nota delle notifiche, anteprima
        await evq(() => { tab = "promemoria"; render(); });
        const c1 = await raccogliQ();
        L.check("Promemoria (Android): 'Attiva le notifiche' e la sua spiegazione quando manca il permesso", c1.includes("DE:Attiva le notifiche") && c1.includes("DE:Serve il tuo permesso perché l'app possa avvisarti nei giorni scelti.") && !c1.includes("DE:Sul web le notifiche non arrivano: scadenze e ritardi li vedi aprendo l'app."), c1.filter((t) => /notific/i.test(t)));
        await evq(() => { window.__notifOk = true; render(); });
        const c2 = await raccogliQ();
        L.check("Promemoria (Android): nota sulle notifiche ad app chiusa", c2.includes("DE:Le notifiche arrivano anche ad app chiusa. Tienile premute per segnare chi ha pagato."), c2.filter((t) => /notific/i.test(t)));
        const c3 = await evq(() => { editReminder(S.reminders[0]); const r = [...document.querySelectorAll("#sheet .secfoot")].map((e) => e.textContent); closeSheet(); return r; });
        L.check("Promemoria (Android): anteprima con la nota sui pulsanti della notifica", c3.includes("DE:Tenendo premuta la notifica trovi “… ha pagato”, “Hanno pagato tutti” e “Ricordamelo domani”."), c3);
        // backup: file non valido, backup vecchio, importa e spazio pieno
        const errori = await evq(() => { const r = []; tab = "impostazioni"; render(); openBackup();
          const prova = (t) => { window.__onFile(t); r.push($("toast").textContent); };
          prova("non è json"); prova(JSON.stringify({ v: 2 })); prova("{\"v\":1,\"subs\":[],\"x\":" + "[".repeat(60) + "]".repeat(60) + "}"); return r; });
        L.eq("Importa backup: i tre messaggi di errore (file non valido, formato, troppo annidato)", errori, ["DE:Questo file non è un backup di Remabo", "DE:Questo file non è un backup di Remabo", "DE:Questo file non è un backup di Remabo (troppo annidato)"]);
        const imp = await evq(() => { tab = "impostazioni"; render(); openBackup(); const bk = { v: 1, exportedAt: new Date(2026, 4, 20, 12).toISOString(), subs: [{ id: "x1", name: "Netflix", cat: "video", total: 10, cycle: 1, renewal: 1, split: "rate", members: [], history: [], createdAt: new Date(2026, 0, 1).toISOString() }], payments: { "2026-05": { "x1|luca": { on: new Date(2026, 4, 6).toISOString(), amount: 5 } } }, reminders: [], contacts: {}, settings: {} };
          window.__onFile(JSON.stringify(bk)); const r = { foglio: [...document.querySelectorAll("#sheet .secfoot")].map((e) => e.textContent), titolo: $("shTitle").textContent, salva: $("shSave").textContent, annulla: $("shCancel").textContent }; return r; });
        L.eq("Importa backup: foglio con data, conteggi e testo del pulsante 'Sostituisci'", imp, { foglio: [`DE:Backup del ${await evq(() => fmtDate(new Date(2026, 4, 20, 12)))}: DE:1 abbonamento, DE:1 pagamento e DE:0 promemoria.`, "DE:Tocca “Sostituisci” per sostituire tutti i dati attuali con quelli del backup."], titolo: "DE:Importa backup", salva: "DE:Sostituisci", annulla: "DE:Annulla" });
        const ok = await evq(() => { sheetSave(); const a = [($("toast").querySelector("span") || $("toast")).textContent, S.subs.length, JSON.stringify(S).includes("DE:")]; return a; });
        L.eq("Importa backup: 'Backup importato', i dati nuovi, senza testo tradotto", ok, ["DE:Backup importato", 1, false]);
        const pieno = await evq(() => { const orig = Storage.prototype.setItem; tab = "impostazioni"; render(); openBackup(); window.__onFile(JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: {} })); window.__saveOk = false; Storage.prototype.setItem = () => { throw new Error("pieno"); }; try { sheetSave(); } finally { Storage.prototype.setItem = orig; window.__saveOk = true; } return [($("toast").querySelector("span") || $("toast")).textContent]; });
        L.eq("Importa backup con spazio pieno: avviso 'NON salvato' tradotto", pieno, ["DE:Backup caricato ma NON salvato: spazio pieno. Libera spazio o esporta"]);
        const senzaData = await evq(() => { window.__saveOk = true; tab = "impostazioni"; render(); openBackup(); window.__onFile(JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: {} })); const r = [...document.querySelectorAll("#sheet .secfoot")].map((e) => e.textContent); closeSheet(); return r[0]; });
        L.eq("Importa backup senza data: 'data sconosciuta' tradotta dentro la frase", senzaData, "DE:Backup del DE:data sconosciuta: DE:0 abbonamenti, DE:0 pagamenti e DE:0 promemoria.");
        const dePr = await evq(() => { const r = []; for (const nr of [0, 1, 2]) { tab = "impostazioni"; render(); openBackup(); window.__onFile(JSON.stringify({ v: 1, subs: [], payments: {}, reminders: Array.from({ length: nr }, (_, i) => ({ id: "q" + i })), contacts: {}, settings: {} })); r.push([...document.querySelectorAll("#sheet .secfoot")][0].textContent.replace(/^.* e /, "")); closeSheet(); } return r; });
        L.eq("Importa backup (de finto): 'promemoria' ha due chiavi: 0 e 2 usano '{0} promemoria', 1 usa '1 promemoria'", dePr, ["DE:0 promemoria.", "DE:1 promemoria.", "DE:2 promemoria."]);
        const frPr = await evq(() => { const frSalvato = I18N.fr; I18N.fr = { "1 promemoria": "FR:1 promemoria", "{0} promemoria": "FR:{0} promemoria" }; setLang("fr"); const r = []; for (const nr of [0, 1, 2]) { tab = "impostazioni"; render(); openBackup(); window.__onFile(JSON.stringify({ v: 1, subs: [], payments: {}, reminders: Array.from({ length: nr }, (_, i) => ({ id: "q" + i })), contacts: {}, settings: {} })); r.push([...document.querySelectorAll("#sheet .secfoot")][0].textContent.replace(/^.* e /, "")); closeSheet(); } I18N.fr = frSalvato; setLang("de"); return r; });
        L.eq("Importa backup (fr finto): con 0 promemoria usa '{0} promemoria' (non la forma '1 promemoria', senza {0}), con 1 la forma singolare", frPr, ["FR:0 promemoria.", "FR:1 promemoria.", "FR:2 promemoria."]);
        const conta = await evq(() => { setLang("it"); const r = []; for (const [ns, np, nr] of [[0, 0, 0], [1, 1, 1], [2, 2, 2], [1, 2, 0]]) { tab = "impostazioni"; render(); openBackup();
          const pay = {}; for (let i = 0; i < np; i++) { pay["2026-0" + (i + 1)] = { ["x|p" + i]: { on: new Date(2026, 0, 5).toISOString(), amount: 1 } }; }
          window.__onFile(JSON.stringify({ v: 1, exportedAt: new Date(2026, 4, 20, 12).toISOString(), subs: Array.from({ length: ns }, (_, i) => ({ id: "z" + i, name: "N" + i })), payments: pay, reminders: Array.from({ length: nr }, (_, i) => ({ id: "q" + i })), contacts: {}, settings: {} }));
          r.push([...document.querySelectorAll("#sheet .secfoot")][0].textContent.replace(/^Backup del [^:]+: /, "")); closeSheet(); } setLang("de"); return r; });
        L.eq("Importa backup (it): conteggi con 0, 1, 2 (Tn per abbonamenti e pagamenti: '1 abbonamento', '1 pagamento'; 'promemoria' con due chiavi: '1 promemoria' / '{0} promemoria', italiano identico per ogni n)", conta, ["0 abbonamenti, 0 pagamenti e 0 promemoria.", "1 abbonamento, 1 pagamento e 1 promemoria.", "2 abbonamenti, 2 pagamenti e 2 promemoria.", "1 abbonamento, 2 pagamenti e 0 promemoria."]);
        const exp = await evq(() => { tab = "impostazioni"; render(); const rows = [...document.querySelectorAll("#view .row .link")]; rows.find((e) => e.textContent === "DE:Esporta backup").parentElement.click(); rows.find((e) => e.textContent === "DE:Esporta pagamenti per Excel (CSV)").parentElement.click(); return window.__files; });
        L.check("Esporta backup e CSV: nomi dei file in italiano e fissi", exp.length === 2 && /^Remabo-backup-\d{4}-\d{2}-\d{2}\.json$/.test(exp[0]) && /^Remabo-pagamenti-\d{4}-\d{2}-\d{2}\.csv$/.test(exp[1]), exp);
      }
      L.check("area d, pagina Android (de finto): nessun errore JS", erroriQ.length === 0, erroriQ);
      await ctx.close();

      // plurale del preavviso (1 giorno / 30 giorni) in italiano e con dizionario (Tn) + testi dei rinnovi
      {
        const t = await ev(() => { const s = S.subs[0]; const out = [];
          for (const [n, lang] of [[1, "it"], [30, "it"], [1, "de"], [30, "de"]]) { setLang(lang); s.notice = n; s.renewalAlert = true; const r = buildSchedule().filter((x) => /si rinnova|rinnova/.test(x.title) && /preavviso/.test(x.body)).map((x) => x.body); out.push(r[0]); }
          setLang("de"); return out; });
        L.check("preavviso: '1 giorno' (non '1 giorni') e '30 giorni', in italiano", /\(preavviso di 1 giorno\)\.$/.test(t[0]) && /\(preavviso di 30 giorni\)\.$/.test(t[1]), t.slice(0, 2));
        L.check("preavviso: stessa frase nel dizionario finto (chiave del singolare e del plurale)", /^DE:Costo CHF [\d.]+ DE:al mese\. Per disdire hai tempo fino a .* \(preavviso di 1 giorno\)\.$/.test(t[2]) && /\(preavviso di 30 giorni\)\.$/.test(t[3]), t.slice(2));
      }
    } finally { await b.close(); srv.close(); }
  }

  // ---------------------------------------------------------------- (ix) shellTexts(): scrive solo quando il valore cambia (niente rumore per gli screen reader, il focus resta)
  {
    const { srv, url } = await L.serve(), b = await L.launch();
    try {
      const dati = L.base(); dati.settings.lang = "de";
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00+02:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      const r = await ev(() => {
        const nodi = ["tabbar", "shCancel", "lock", "usePinBtn", "lockNote", "tut"].map((id) => $(id));
        let n = 0; const mo = new MutationObserver((l) => { n += l.length; });
        const opz = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-label"] };
        // tutta la barra delle schede viene ridisegnata da renderTabbar(): qui si osservano solo i testi del guscio scritti da shellTexts()
        const guscio = nodi.filter((e) => e.id !== "tabbar"); const barra = $("tabbar");
        render(); // assestamento
        for (const e of guscio) mo.observe(e, opz); mo.observe(barra, { attributes: true, attributeFilter: ["aria-label"] });
        render(); render();
        const dopoSecondo = mo.takeRecords().length + n; n = 0;
        shellTexts(); const dopoDirette = mo.takeRecords().length + n; n = 0;
        I18N.de["Annulla"] = "DE:Annulla"; I18N.de["Schede"] = "DE:Schede"; setLang("de"); const dopoCambio = mo.takeRecords().length + n; n = 0;
        const testi = [$("shCancel").textContent, $("tabbar").getAttribute("aria-label")];
        mo.disconnect();
        return { dopoSecondo, dopoDirette, dopoCambio, testi };
      });
      L.eq("shellTexts: render() due volte di fila non tocca nessun testo ne' aria-label del guscio (0 mutazioni)", [r.dopoSecondo, r.dopoDirette], [0, 0]);
      L.check("shellTexts: cambiando il testo (lingua) il nodo viene scritto (la prova delle mutazioni funziona) e segue la lingua", r.dopoCambio > 0 && r.testi[0] === "DE:Annulla" && r.testi[1] === "DE:Schede", r);
      L.check("shellTexts: nessun errore in console", p.errors.length === 0, p.errors);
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
