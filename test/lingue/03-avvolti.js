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
  b: [], // Questo mese, messageFor, notificationText, greeting, notifiche (3b)
  c: [], // Abbonamenti, editSub, openSheet, categorie (3c)
  d: [], // Promemoria, Statistiche, renderSettings, backup, CSV, aiuto (3d)
};
/** Aree gia' avvolte: le loro regioni non devono avere testi non avvolti. */
const AREE_FATTE = ["a"];
/** Chiavi che la visita deve aver incontrato per ogni area fatta (testi che passano da T/Tn a tempo di esecuzione). */
const CHIAVI_ATTESE = {
  a: ["Sblocca", "Entra", "Come funziona · meno di 2 minuti", "Codice sbagliato", "Questo mese", "Impostazioni", "Messaggio copiato", "Prima scegli un codice di riserva"],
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
