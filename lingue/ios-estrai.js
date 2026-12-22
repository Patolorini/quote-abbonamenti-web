#!/usr/bin/env node
// Estrae i testi italiani visibili all'utente dalle schermate dell'app iPhone (SwiftUI): node lingue/ios-estrai.js
// Architettura: le viste NON usano il catalogo di Xcode. Ogni testo visibile passa da T("frase italiana", valori...) / Tn(n, "singolare", "plurale", valori...) (ios/QuoteAbbonamenti/Lingue.swift):
// un testo gia' avvolto e' tradotto (lo genera lingue/ios-logica.js) e NON compare piu' qui; qui restano i testi italiani ancora da avvolgere, file dopo file.
//  - scrive lingue/ios-fonte.json: array di oggetti {chiave, forma, dove[], web, contesto[, plurale][, formati][, espressioni]}: i testi ANCORA NON avvolti in T/Tn
//      chiave    la frase italiana con \(espressione) tradotto in {0},{1}... (nell'ordine in cui compaiono: come le chiavi di lingue/fonte-it.json)
//      forma     "literal"                  Text("frase")                       -> letterale diretto: SwiftUI lo cercherebbe in un catalogo che non c'e', quindi resta italiano: va avvolto in T
//                "interpolata"              Text("a \(x) b")                    -> come sopra, con valori: T("a {0} b", x)
//                "string-non-localizzabile" il testo arriva come String (parametro String di un componente, variabile, ritorno di funzione,
//                                           ramo di un'espressione ?:, store.show("..."), testo dentro un'interpolazione): va avvolto in T/Tn
//      web       true se la chiave coincide con una di lingue/fonte-it.json (le traduzioni del web si riusano)
//      contesto  Text|Button|Label|Toggle|Picker|Section|placeholder|navigationTitle|alert|accessibilityLabel|accessibilityHint|help|
//                SecHead|SecFoot|TopBar|LinkText|ActPill|Badge|EmptyState|ToastView|AmountField|SheetBar|Seg|chip|item|ThemeDef|CatInfo|show|
//                altro (testo visibile che passa per una variabile, un ritorno di funzione, una tabella, un'assegnazione)
//      annidata  (solo se true) la stringa sta dentro un'interpolazione di un'altra (`\(n == 1 ? "giorno" : "giorni")`): e' una String, va avvolta
//      simile    (solo se web=false e c'e') la chiave di fonte-it.json quasi uguale (stesso testo, segnaposto o "1 " al posto di "{0} ": le traduzioni del web si adattano)
//      plurale   (solo se c'e') la chiave sorella di una coppia singolare/plurale scritta come `n == 1 ? "1 giorno" : "\(n) giorni"`: diventa una coppia Tn con {0}
//      formati   (solo interpolate) i tipi dei segnaposto in ordine: %lld (intero), %@ (testo), %.2f (decimale), "?" = non deducibile
//      espressioni (solo interpolate) il codice Swift dentro ogni \( ... ), per controllare i formati
//  - scrive lingue/ios-non-estratti.txt: ogni stringa che lo script non sa classificare (ne' testo visibile ne' tecnica sicura), con file:riga e motivo:
//    l'elenco e' onesto, va letto a mano.
// File COMPLETI (FILE_COMPLETI): quelli in cui ogni testo italiano e' gia' avvolto. Se in uno di questi resta un testo non avvolto (in ios-fonte.json o in ios-non-estratti.txt) lo script
// lo elenca ed esce con errore; ogni giro di lavoro sulle viste aggiunge i suoi file a quell'elenco. Le eccezioni (testi che restano senza T) sono nella tabella ECCEZIONI, con il motivo.
// Che cosa si ignora (e si conta nel riepilogo): commenti, stringhe vuote o senza lettere ("·", "✓"), simboli SF e immagini, chiavi UserDefaults, colori #hex, URL,
//   SQL, nomi di file, formati ("%.2f"), identificatori confrontati con == / case, argomenti con etichetta tecnica (keys:, identifier:...), "Remabo", "CHF",
//   marchi (WhatsApp, SMS, Touch ID, Face ID), il testo del file CSV (CSV_ITALIANO: resta italiano), i dati di esempio di Store.swift, le marcature interne del calendario (ETICHETTE_NOTE), i testi che sono GIA' la chiave di T(), Tn(), Tx() (tradotti da lingue/ios-logica.js).
// Quali parametri dei componenti sono testi visibili: tabella COMPONENTI (letta da Components.swift e Lock.swift); verificaComponenti() controlla che ogni
// parametro String dei componenti sia classificato, cosi' un componente nuovo non passa inosservato.
// Env: IOS_SRC (predefinito ios/QuoteAbbonamenti), LINGUE_DIR (dove leggere fonte-it.json; predefinito questa cartella), OUT (dove scrivere; predefinito LINGUE_DIR).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const ord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const ESCLUSI = new Set(["Lingue.swift", "LingueTesti.swift"]);

// ------------------------------------------------------------------ tabelle
/** Funzioni/inizializzatori di SwiftUI il cui primo argomento senza etichetta e' una LocalizedStringKey (un letterale diretto si traduce da solo). */
const SWIFTUI = {
  Text: "Text", Button: "Button", Label: "Label", Toggle: "Toggle", Picker: "Picker", Section: "Section", Menu: "Button", ColorPicker: "Label", DatePicker: "Label", Link: "Button",
  TextField: "placeholder", SecureField: "placeholder",
  navigationTitle: "navigationTitle", alert: "alert", confirmationDialog: "alert",
  accessibilityLabel: "accessibilityLabel", accessibilityHint: "accessibilityHint", accessibilityValue: "accessibilityHint", help: "help", value: "altro",
};
/** Componenti dell'app (Components.swift, Lock.swift...) e funzioni di appoggio: i parametri (etichetta o "_0" = primo senza etichetta) che sono testi visibili.
 *  Sono tutti di tipo String: anche un letterale passato qui NON si traduce da solo. `tupla` = posizione del testo in una tupla dentro l'array. */
const COMPONENTI = {
  SecHead: { text: {}, trailing: {} }, SecFoot: { _0: {}, text: {} }, LinkText: { _0: {}, text: {} }, ActPill: { title: {} }, TopBar: { _0: {}, title: {} },
  EmptyState: { title: {}, text: {}, actions: { tupla: 0 } }, Badge: { text: {} }, ToastView: { text: {} }, AmountField: { placeholder: {} },
  SheetBar: { title: {}, saveTitle: {}, disabledHint: {} }, Seg: { options: { tupla: 1 } }, chip: { _0: {} }, item: { _0: {} },
  ThemeDef: { name: {} }, CatInfo: { name: {} }, ScorriSeLungo: { _0: {}, testo: {} }, TestoScorrevole: { testo: {} }, BottoneRapido: { titolo: {} },
};
/** Parametri String dei componenti che NON sono testi visibili (etichette di stato, nomi di immagini...): verificaComponenti() li richiede espliciti. */
const NON_VISIBILI = { Badge: ["kind"], Tile: ["cat"], Seg: [], PhoneRow: ["name", "phone", "pk"], PhoneField: ["name", "pk"], ThemeIcon: ["id", "accent"] };
/** `store.show("...")`, `self.show(...)`, `show(...)`: avviso in basso (ToastView, String). */
const CHIAMATE_SHOW = new Set(["show"]);
/** Chiamate che avvolgono un testo italiano: la chiave (T: il primo testo; Tn: singolare e plurale; Tx: il primo testo e web:) e' gia' tradotta da lingue/ios-logica.js e non si conta. */
const CHIAMATE_T = new Set(["T", "Tn", "Tx"]);
/** Il testo e' una chiave di T/Tn/Tx (e non un valore passato dopo)? `posizione` conta solo gli argomenti senza etichetta (T(key, lang: l, valori...): key = 0; Tn(n, uno, molti): 1 e 2). */
const eChiaveT = (chiamata, etichetta, posizione) => (chiamata === "T" ? etichetta === null && posizione === 0 : chiamata === "Tn" ? etichetta === null && (posizione === 1 || posizione === 2) : etichetta === "web" || (etichetta === null && posizione === 0));
/** File in cui ogni testo italiano visibile e' gia' avvolto in T/Tn: se in uno resta un testo non avvolto lo script lo segnala ed esce con errore. Dal Task 10c-3 sono TUTTI i .swift dell'app
 *  (tranne Lingue.swift e LingueTesti.swift, che contengono il sistema delle lingue); un file nuovo non elencato qui fa uscire lo script con errore (verificaElenco). */
const FILE_COMPLETI = ["App.swift", "Catalogo.swift", "Components.swift", "Database.swift", "Deco.swift", "Lock.swift", "Logic.swift", "Logo.swift", "Model.swift", "MonthView.swift", "Notifications.swift", "ReminderEditor.swift", "RemindersView.swift", "Ricevuta.swift", "SettingsView.swift", "StatsView.swift", "Store.swift", "SubEditor.swift", "SubsView.swift", "Theme.swift", "Tutorial.swift", "Util.swift"];
/** File con dati che non sono testi da tradurre (nomi dei servizi, sinonimi, espressioni e parole chiave del lettore di ricevute): il blocco fra
 *  "// DATI-START" e "// DATI-END" si salta, solo in questi file (come CATALOGO-START/END per estrai.js del web). */
const FILE_CON_DATI = ["Catalogo.swift", "Ricevuta.swift"];
/** Il testo del file con i blocchi di dati bianchi (stesso numero di righe). */
function senzaDati(src, nomeFile) {
  if (!FILE_CON_DATI.includes(path.basename(nomeFile))) return src;
  let dati = false;
  const out = src.split("\n").map((r) => {
    if (r.trim() === "// DATI-START") dati = true;
    const riga = dati ? "" : r;
    if (r.trim() === "// DATI-END") dati = false;
    return riga;
  });
  if (dati) throw new Error(`${nomeFile}: "// DATI-START" senza "// DATI-END"`);
  return out.join("\n");
}
/** Testi italiani che restano senza T() in un file completo, con il motivo. {file, chiave}: la chiave e' quella di ios-fonte.json / il testo di ios-non-estratti.txt. */
const ECCEZIONI = [];
/** Testi del file CSV esportato (Logic.swift): per decisione il CSV resta italiano in ogni lingua (formato dati per Excel), quindi NON si avvolgono. */
const CSV_ITALIANO = new Set(["Mese;Persona;Abbonamento;Importo CHF;Pagato il", "(eliminato)"]);
/** Marcature interne del calendario dei promemoria (insiemi di stringhe passati a mark: e ritornati da mark): sono identificatori, non testi. */
const ETICHETTE_NOTE = new Set(["on", "paused", "past", "fires", "dot"]);
/** Etichette di argomento che portano dati, non testi. */
const ETICHETTE_TECNICHE = new Set(["forResource", "forInfoDictionaryKey", "forHTTPHeaderField", "keys", "forKey", "identifier", "systemName", "systemImage", "hex", "id", "of", "with", "pattern", "named", "prefix", "key", "icon", "web"]);
/** Etichette di argomento che portano un testo visibile (notifiche, avvisi, String(localized:)): una stringa con lettere passata cosi' va avvolta in T, anche se e' una parola sola. separator: " e " e' una congiunzione. */
const ETICHETTE_VISIBILI = new Set(["title", "body", "subtitle", "message", "prompt", "placeholder", "localizedReason", "localizedFallbackTitle", "localized", "separator", "hint", "label"]);
/** Chiamate i cui argomenti stringa sono dati/identificatori. */
const CHIAMATE_TECNICHE = new Set(["Image", "Color", "exec", "query", "Locale", "hasPrefix", "hasSuffix", "replacingOccurrences", "split", "range", "contains", "firstIndex", "Character", "NSClassFromString", "URL", "Double", "Int", "Data", "UUID", "integer", "set", "double", "removeObject", "value", "appendingPathComponent", "environment", "setValue", "UNNotificationRequest", "args", "sub", "Reminder", "indices", "insert", "v"]);
/** Nomi di prodotto uguali in ogni lingua. */
const MARCHI = new Set(["Remabo", "CHF", "WhatsApp", "SMS", "Touch ID", "Face ID", "chf", "sfr", "fr", "fr.", "eur"]);
const PAROLE_CHIAVE_NON_CHIAMATA = new Set(["if", "while", "for", "guard", "switch", "return", "in", "case", "let", "var", "else", "where", "as", "is", "try", "await", "do", "catch", "throw", "func", "some", "any"]);

// ------------------------------------------------------------------ lettura di Swift
function decodifica(raw) {
  return raw.replace(/\\(u\{([0-9a-fA-F]+)\}|[\s\S])/g, (m, g, u) => (u ? String.fromCodePoint(parseInt(u, 16)) : ({ n: "\n", t: "\t", r: "\r", 0: "\0", '"': '"', "'": "'", "\\": "\\" }[g] ?? g)));
}
/** Legge un letterale che inizia in src[i] (virgoletta). Ritorna { fine, parti: [{t:"txt",v} | {t:"expr",v,off}], multi }. */
function leggiStringa(src, i) {
  if (src.startsWith('"""', i)) { const e = src.indexOf('"""', i + 3); const fine = e < 0 ? src.length : e + 3; return { fine, parti: [{ t: "txt", v: src.slice(i + 3, fine - 3) }], multi: true }; }
  const parti = []; let k = i + 1, ini = k;
  while (k < src.length) {
    const c = src[k];
    if (c === "\\") {
      if (src[k + 1] === "(") {
        if (k > ini) parti.push({ t: "txt", v: decodifica(src.slice(ini, k)) });
        const a = k + 2, b = fineInterp(src, a);
        parti.push({ t: "expr", v: src.slice(a, b - 1), off: a }); k = b; ini = k; continue;
      }
      k += 2; continue;
    }
    if (c === '"') { if (k > ini) parti.push({ t: "txt", v: decodifica(src.slice(ini, k)) }); return { fine: k + 1, parti, multi: false }; }
    if (c === "\n") throw new Error("letterale Swift non chiuso (a capo)");
    k++;
  }
  throw new Error("letterale Swift non chiuso");
}
/** src[i] e' dopo "\(": ritorna l'indice dopo la ")" che chiude. */
function fineInterp(src, i) {
  let depth = 1, k = i;
  while (k < src.length) {
    const c = src[k];
    if (c === '"') { k = leggiStringa(src, k).fine; continue; }
    if (c === "(") depth++; else if (c === ")") { depth--; if (depth === 0) return k + 1; }
    k++;
  }
  throw new Error("interpolazione Swift non chiusa");
}
const PUNTI2 = ["==", "!=", "??", "->", "&&", "||", "<=", ">=", "...", "..<", "+=", "-=", "*=", "/="];
/** Elenco di token {t:"id"|"num"|"str"|"p", v, line, ...}; commenti scartati. Le stringhe hanno parti, nested (stringhe dentro le interpolazioni), raw. */
function tokenizza(src, line0 = 1) {
  const tok = []; let i = 0, line = line0;
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { let d = 1; i += 2; while (i < src.length && d > 0) { if (src[i] === "/" && src[i + 1] === "*") { d++; i += 2; } else if (src[i] === "*" && src[i + 1] === "/") { d--; i += 2; } else { if (src[i] === "\n") line++; i++; } } continue; }
    if (c === "#" && /^#+"/.test(src.slice(i, i + 6))) { // stringa grezza #"..."#: e' un'espressione regolare o un dato, mai testo
      const m = /^(#+)"/.exec(src.slice(i, i + 6)), chiusa = '"' + m[1]; const e = src.indexOf(chiusa, i + m[0].length);
      const fine = e < 0 ? src.length : e + chiusa.length; tok.push({ t: "str", raw: true, parti: [{ t: "txt", v: src.slice(i, fine) }], nested: [], line, v: "" }); for (const ch of src.slice(i, fine)) if (ch === "\n") line++; i = fine; continue;
    }
    if (c === '"') {
      const s = leggiStringa(src, i), nested = [];
      let l = line;
      for (const p of s.parti) if (p.t === "expr") for (const t of tokenizza(p.v, l)) if (t.t === "str") { nested.push(t, ...t.nested); }
      tok.push({ t: "str", parti: s.parti, nested: s.multi ? [] : nested, multi: s.multi, line, v: "" });
      for (const ch of src.slice(i, s.fine)) if (ch === "\n") line++;
      i = s.fine; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i + 1; while (j < src.length && /[\w$]/.test(src[j])) j++; tok.push({ t: "id", v: src.slice(i, j), line }); i = j; continue; }
    if (/[0-9]/.test(c)) { let j = i + 1; while (j < src.length && /[\w.]/.test(src[j]) && !(src[j] === "." && !/[0-9]/.test(src[j + 1] || ""))) j++; tok.push({ t: "num", v: src.slice(i, j), line }); i = j; continue; }
    const due = PUNTI2.find((p) => src.startsWith(p, i)); if (due) { tok.push({ t: "p", v: due, line }); i += due.length; continue; }
    tok.push({ t: "p", v: c, line }); i++;
  }
  return tok;
}

// ------------------------------------------------------------------ chiave e segnaposto
/** Tipo del segnaposto di una espressione Swift interpolata: "%lld" (intero), "%@" (testo), "%.2f", "?" se non si capisce senza il compilatore. */
function tipoEspressione(e) {
  const x = e.trim();
  if (/^(chf|fmt\w+|withYear|cap|two|waitText|dayNum|per|monthsShort|months|wd|wdl)\s*\(/.test(x)) return "%@";
  if (/\b(MONTHS|MONTHS_SHORT|WD|WDL|PER|COST|THEMES)\s*\[/.test(x)) return "%@";
  if (/\?\?\s*""\s*$/.test(x)) return "%@";
  if (/^(bio|dp|name|when|who|first|b|nm)$/.test(x)) return "%@";
  if (/^(billing|lateCount|startDate\.d|\w+\.onceY|from\.y|it\.late|it\.y)\b|^billing > 0 \? billing : startDate\.d$/.test(x)) return "%lld";
  if (/\?\s*"/.test(x) && /:\s*"/.test(x)) return "%@";
  if (/\.name\b|\.name\.|\bname$|^who$|^first$|^when$|^day$|^b$|^nm$|\.joined\(|bioName|\.title\b|\.id$/.test(x)) return "%@";
  if (/\.count\b|^-?\$?[\w.]*(late|Late|left|Days|days|endCount|alertDays|unpaid)$|^-?(s|m|dd|nn|v|d|n|y|fu|billing|remDay|newPast|\$0)$|^[\w.]*\.(n|y|m|d|day|late|avg)$|^MAX_\w+$|^\w+\.d$|^-?\$0$/.test(x)) return "%lld";
  if (/^\(?\s*\w+\s*[-+*]\s*\w+\s*\)?\s*\*\s*\d+$/.test(x)) return "%@";
  if (/^\(?.*\)\s*%\s*\d+/.test(x)) return "?";
  return "?";
}
/** { chiave, formati, espressioni, statica } di un token stringa: \(x) -> {n} nell'ordine in cui compaiono. */
function chiaveDi(tok) {
  let n = 0, chiave = ""; const formati = [], espressioni = [];
  for (const p of tok.parti) {
    if (p.t === "txt") chiave += p.v;
    else { chiave += `{${n++}}`; espressioni.push(p.v.trim()); formati.push(tipoEspressione(p.v)); }
  }
  return { chiave, formati, espressioni };
}

// ------------------------------------------------------------------ struttura: parentesi e argomenti
const APRE = new Set(["(", "[", "{"]), CHIUDE = { ")": "(", "]": "[", "}": "{" };
/** Per ogni token, l'indice della parentesi aperta che lo contiene (-1 fuori) e per ogni apertura l'indice della chiusura. */
function struttura(tok) {
  const aperta = new Array(tok.length).fill(-1), chiusa = new Map(), pila = [];
  for (let i = 0; i < tok.length; i++) {
    const t = tok[i];
    if (t.t === "p" && CHIUDE[t.v] && pila.length) { const o = pila.pop(); chiusa.set(o, i); aperta[i] = pila.length ? pila[pila.length - 1] : -1; continue; }
    aperta[i] = pila.length ? pila[pila.length - 1] : -1;
    if (t.t === "p" && APRE.has(t.v)) pila.push(i);
  }
  return { aperta, chiusa };
}
/** Segmenti (argomenti) della parentesi o: lista di [a,b) separati da virgole di primo livello. */
function segmenti(tok, st, o) {
  const fine = st.chiusa.has(o) ? st.chiusa.get(o) : tok.length, seg = []; let a = o + 1;
  for (let k = o + 1; k < fine; k++) if (st.aperta[k] === o && tok[k].t === "p" && tok[k].v === ",") { seg.push([a, k]); a = k + 1; }
  if (a < fine || seg.length === 0) seg.push([a, fine]);
  return seg;
}
const dentro = (seg, i) => seg.findIndex(([a, b]) => i >= a && i < b);
/** Etichetta e inizio dell'espressione di un segmento: `testo: expr` -> {etichetta:"testo", da}. */
function etichettaDi(tok, a, b) { return a + 1 < b && tok[a].t === "id" && tok[a + 1].t === "p" && tok[a + 1].v === ":" ? { etichetta: tok[a].v, da: a + 2 } : { etichetta: null, da: a }; }

/** Dove sta il token stringa i: { forma: "diretto"|"ternario"|"espressione", chiamata, etichetta, posizione, tupla } risalendo le parentesi senza nome (tuple, array). */
function percorso(tok, st, i) {
  let forma = "diretto", tupla = null, cur = i, o = st.aperta[i], primo = true;
  while (o >= 0) {
    const ap = tok[o].v, segs = segmenti(tok, st, o), s = dentro(segs, cur);
    if (s < 0) break;
    const [a, b] = segs[s], { etichetta, da } = etichettaDi(tok, a, b);
    // il segmento e' solo la stringa (o la sottoespressione tra parentesi) oppure e' un'espressione piu' grande?
    const solo = b - da === 1 || (primo === false && b - da >= 1 && da === cur);
    if (primo) {
      if (b - da !== 1) {
        forma = "espressione";
        // ternario: la stringa e' un ramo (preceduta da ? o :, o seguita da :) in un segmento che ha un ? di primo livello
        const haQ = tok.slice(da, b).some((t, k) => t.t === "p" && t.v === "?" && st.aperta[da + k] === o);
        if (haQ && (tok[i - 1] && tok[i - 1].t === "p" && (tok[i - 1].v === "?" || tok[i - 1].v === ":") || tok[i + 1] && tok[i + 1].t === "p" && tok[i + 1].v === ":")) forma = "ternario";
      }
    } else if (b - da !== 1 && !(da === cur)) forma = forma === "diretto" ? "espressione" : forma;
    const prima = tok[o - 1];
    const chiamata = ap === "(" && prima && prima.t === "id" && !PAROLE_CHIAVE_NON_CHIAMATA.has(prima.v) ? prima.v : null;
    if (chiamata) {
      const posizione = etichetta ? null : segs.slice(0, s).filter(([x, y]) => !etichettaDi(tok, x, y).etichetta).length;
      return { forma, chiamata, etichetta, posizione, tupla, parentesi: ap };
    }
    if (ap === "{") return { forma, chiamata: null, etichetta, posizione: null, tupla, parentesi: ap };
    // parentesi senza nome: tupla (piu' segmenti) o raggruppamento/array
    if (ap === "(" && segs.length > 1 && tupla === null) tupla = s;
    if (b - da !== 1 && ap === "(" && segs.length === 1 && !primo && forma === "diretto") forma = "espressione";
    cur = o; o = st.aperta[o]; primo = false;
    if (o < 0) break;
    // se l'espressione anonima non e' tutto il segmento del livello superiore, e' parte di un'espressione piu' grande
    const sup = segmenti(tok, st, o), si = dentro(sup, cur);
    if (si >= 0) { const [a2, b2] = sup[si]; const { da: d2 } = etichettaDi(tok, a2, b2); const finePar = st.chiusa.get(cur) ?? cur; if (!(d2 === cur && finePar === b2 - 1)) { if (forma === "diretto") forma = "espressione"; } }
  }
  return { forma, chiamata: null, etichetta: null, posizione: null, tupla, parentesi: o >= 0 ? tok[o].v : null };
}
/** Stringa preceduta da `== `, `!= ` o da `case`: e' un'etichetta di stato, non un testo. */
function confrontata(tok, i) {
  const p = tok[i - 1], q = tok[i + 1];
  return !!(p && ((p.t === "p" && (p.v === "==" || p.v === "!=")) || (p.t === "id" && p.v === "case")) || q && q.t === "p" && (q.v === "==" || q.v === "!="));
}

// ------------------------------------------------------------------ classificazione
const HEX = /^#[0-9A-Fa-f]{3,8}$/, URLRE = /^(https?|sms|tel|mailto|whatsapp):/i, SQL = /^\s*(SELECT|INSERT|DELETE|UPDATE|PRAGMA|BEGIN|COMMIT|ROLLBACK|CREATE|DROP|ALTER)\b/;
const FILE = /^[\w\-.\\() {}]*\.(json|csv|sqlite|mp4|png|jpg|pdf)$|^-(wal|shm)$|^[\w-]+\.sqlite/;
const HA_LETTERE = /\p{L}/u;
const soloSegnaposto = (s) => s.replace(/\{\d+\}/g, "");
/** Motivo per cui una stringa non e' un testo da tradurre; null se potrebbe esserlo. */
function motivoTecnico(valore, tok) {
  const v = valore.trim(), nudo = soloSegnaposto(v);
  if (tok.raw) return "stringa grezza (espressione regolare o dato)";
  if (tok.multi) return SQL.test(v) ? "SQL su piu' righe" : null; // un testo su piu' righe che non e' SQL puo' essere italiano: si classifica come gli altri
  if (v === "" ) return "stringa vuota";
  if (!HA_LETTERE.test(nudo)) return "senza lettere (simboli, numeri, segnaposto)";
  if (!HA_LETTERE.test(nudo.replace(/%[-+ 0#]*\d*(?:\.\d+)?(?:l{0,2})[a-zA-Z@]/g, ""))) return "formato (specificatori di String(format:) e simili, senza testo)";
  if (MARCHI.has(v)) return "marchio o nome uguale in ogni lingua";
  if (HEX.test(v)) return "colore #hex";
  if (URLRE.test(v)) return "URL o schema";
  if (SQL.test(v)) return "SQL";
  if (FILE.test(v) || /^Remabo-(backup|pagamenti)-/.test(v)) return "nome di file";
  if (/^%[\d.$@a-zA-Z]+$/.test(v)) return "formato";
  if (/\$/.test(v) && !/\s/.test(v)) return "formato dati (prefisso di hash)";
  if (/^\^|\\d|\[0-9/.test(v)) return "espressione regolare";
  return null;
}
const visibile = (chiave) => { const v = chiave.trim(); return /\s/.test(v) || /^\p{Lu}\p{Ll}{2,}/u.test(v) || /[.!?:…]$/.test(v) || /[àèéìòùÀÈÉÌÒÙ’“”…']/.test(v) || (/\{\d+\}/.test(v) && HA_LETTERE.test(soloSegnaposto(v))); };

/** Variabili che contano cose: `x == 1 ? "giorno" : "giorni"` e' singolare/plurale solo se x e' una di queste (non `cycle == 1`, `o == 1`...). */
const CONTATORI = /^(count|lateCount|late|dd|left|newPast|alertDays|m|n|s|unpaid|days)$/;
/** Due testi hanno una parola in comune (almeno le prime 3 lettere): "giorno"/"giorni", "1 mese passato"/"{0} mesi passati". */
const parolaComune = (a, b) => { const w = (x) => soloSegnaposto(x).toLowerCase().split(/[^\p{L}]+/u).filter((p) => p.length >= 3).map((p) => p.slice(0, 3)); const wb = new Set(w(b)); return w(a).some((p) => wb.has(p)); };
/** Coppie singolare/plurale scritte `x == 1 ? "a" : "b"`: Map token -> token gemello (nella lista di token data). */
function coppieSingPlur(lista) {
  const gem = new Map();
  for (let i = 0; i + 3 < lista.length; i++) {
    if (lista[i].t !== "p" || lista[i].v !== "?" || lista[i + 1].t !== "str" || lista[i + 2].t !== "p" || lista[i + 2].v !== ":" || lista[i + 3].t !== "str") continue;
    if (!(i >= 3 && ["==", "!="].includes(lista[i - 2].v) && lista[i - 1].v === "1" && lista[i - 3].t === "id" && CONTATORI.test(lista[i - 3].v))) continue;
    if (!parolaComune(chiaveDi(lista[i + 1]).chiave, chiaveDi(lista[i + 3]).chiave)) continue;
    gem.set(lista[i + 1], lista[i + 3]); gem.set(lista[i + 3], lista[i + 1]);
  }
  return gem;
}
const tecnicaDiContesto = (pc, lista, i) => (pc.etichetta && ETICHETTE_TECNICHE.has(pc.etichetta)) || (pc.chiamata && CHIAMATE_TECNICHE.has(pc.chiamata) && !(COMPONENTI[pc.chiamata])) || confrontata(lista, i);

/** Etichette di stato (parole minuscole singole) che il codice confronta con == / != / case o usa come chiave di dizionario (`"parola": …`): serve ad escludere le stesse parole altrove. Le semplici assegnazioni (`let x = "oggi"`) NON contano: sono testi finche' non si prova il contrario. */
function raccogliEtichette(src) {
  const tok = tokenizza(src), out = new Set();
  for (let i = 0; i < tok.length; i++) {
    const t = tok[i]; if (t.t !== "str" || t.parti.some((p) => p.t === "expr")) continue;
    const v = t.parti.map((p) => p.v).join(""), p = tok[i - 1], q = tok[i + 1];
    if (!/^[a-z][A-Za-z0-9_.\-]*$/.test(v)) continue;
    if (confrontata(tok, i) || (q && q.t === "p" && q.v === ":" && !(p && p.t === "p" && p.v === "?"))) out.add(v);
  }
  return out;
}

/** Righe (da 1) che definiscono tabelle di testi: `let PER|COST|TABS|ACCENTS|BACKS ... = [` fino alla parentesi che chiude, e le righe con CatInfo(name:) o ThemeDef(name:). */
function righeDelleTabelle(righe) {
  const set = new Set();
  for (let i = 0; i < righe.length; i++) {
    const r = righe[i];
    if (/\b(CatInfo|ThemeDef)\(\s*name:/.test(r)) set.add(i + 1);
    if (!/^\s*(?:private |fileprivate )?let (PER|COST|TABS|ACCENTS|BACKS)\b/.test(r)) continue;
    let prof = 0, inizio = false, k = i;
    for (; k < righe.length; k++) {
      const x = righe[k].replace(/"(?:[^"\\]|\\.)*"/g, '""'); set.add(k + 1);
      for (const c of x.slice(k === i ? Math.max(x.indexOf("="), 0) : 0)) { if (c === "[") { prof++; inizio = true; } else if (c === "]") prof--; }
      if (inizio && prof <= 0) break;
    }
    i = k;
  }
  return set;
}
/**
 * Classifica tutte le stringhe di un file Swift. `etichette` = parole di stato note (raccogliEtichette sull'insieme dei file).
 * Ritorna { voci: [{chiave, forma, contesto, riga, plurale?, formati?, espressioni?, annidata?}], nonEstratti: [{riga, motivo, testo}], ignorate: {motivo: n}, viaT: n }.
 */
function analizzaFile(src, nomeFile = "", etichette = new Set()) {
  const tok = tokenizza(src), st = struttura(tok), voci = [], nonEstratti = [], ignorate = {}, base = path.basename(nomeFile), righe = src.split("\n");
  let viaT = 0;
  let corrente = null;
  const scartate = [];
  const ign = (m, tk = corrente) => { ignorate[m] = (ignorate[m] || 0) + 1; if (tk) scartate.push({ riga: tk.line, motivo: m, testo: chiaveDi(tk).chiave }); };
  const gemelle = coppieSingPlur(tok);
  const righeTabella = righeDelleTabelle(righe);

  function registra(tk, forma, contesto, gem, extra = {}) {
    const { chiave, formati, espressioni } = chiaveDi(tk);
    const v = { chiave, forma, contesto, riga: tk.line, ...extra };
    if (gem && gem.get(tk)) v.plurale = chiaveDi(gem.get(tk)).chiave;
    if (formati.length) { v.formati = formati; v.espressioni = espressioni; }
    voci.push(v);
  }
  /** Le stringhe dentro le interpolazioni di una stringa visibile sono String: non si traducono da sole. */
  function annidate(tk, contesto) {
    for (const p of tk.parti) {
      if (p.t !== "expr") continue;
      const sub = tokenizza(p.v, tk.line), s2 = struttura(sub), gem = coppieSingPlur(sub);
      sub.forEach((x, k) => {
        if (x.t !== "str" || x.raw || x.multi) return;
        const { chiave } = chiaveDi(x);
        if (!HA_LETTERE.test(soloSegnaposto(chiave)) || motivoTecnico(chiave, x) || tecnicaDiContesto(percorso(sub, s2, k), sub, k)) { ign("stringa annidata tecnica o senza testo", x); return; }
        registra(x, "string-non-localizzabile", contesto, gem, { annidata: true });
        annidate(x, contesto);
      });
    }
  }

  for (let i = 0; i < tok.length; i++) {
    const t = tok[i]; if (t.t !== "str") continue;
    corrente = t;
    const { chiave } = chiaveDi(t);
    const pc = percorso(tok, st, i), { chiamata, etichetta, posizione, forma, tupla } = pc;
    // 1) la chiave di T/Tn/Tx: gia' tradotta dal generatore (lingue/ios-logica.js); un letterale passato come valore (dopo la chiave) invece si classifica come gli altri
    if (chiamata && CHIAMATE_T.has(chiamata) && eChiaveT(chiamata, etichetta, posizione)) { viaT++; continue; }
    // 2) tecniche di sicuro
    const mt = motivoTecnico(chiave, t), senzaTesto = !!mt && mt.startsWith("senza lettere");
    if (mt && !senzaTesto) { ign(mt); continue; }
    if (chiamata === "Text" && etichetta === "verbatim") { ign("Text(verbatim:), testo volutamente non tradotto"); continue; }
    if (CSV_ITALIANO.has(chiave)) { ign("testo del file CSV (resta italiano per decisione)"); continue; }
    if (etichetta && ETICHETTE_TECNICHE.has(etichetta)) { ign("argomento tecnico (" + etichetta + ":)"); continue; }
    if (chiamata && CHIAMATE_TECNICHE.has(chiamata) && !COMPONENTI[chiamata] && !SWIFTUI[chiamata]) { ign("argomento di " + chiamata + "()"); continue; }
    if (confrontata(tok, i)) { ign("etichetta di stato (confronto o case)"); continue; }
    if (st.aperta[i] >= 0 && tok[st.aperta[i]].v === "[" && tok[st.aperta[i] - 1] && (tok[st.aperta[i] - 1].t === "id" || [")", "]"].includes(tok[st.aperta[i] - 1].v)) && !chiave.includes(" ")) { ign("chiave di dizionario o indice"); continue; }
    // 2b) niente da tradurre nel testo fisso (es. "\(n) \(n == 1 ? "mese" : "mesi")"), ma le stringhe dentro le interpolazioni si'
    if (senzaTesto) {
      const ctx = chiamata && COMPONENTI[chiamata] ? chiamata : chiamata && CHIAMATE_SHOW.has(chiamata) ? "show" : chiamata && SWIFTUI[chiamata] ? SWIFTUI[chiamata] : "altro";
      ign(mt); annidate(t, ctx); continue;
    }
    // 2c) tabelle di testi (PER, COST, TABS, ACCENTS, BACKS, CatInfo, ThemeDef): le chiavi le legge ios-logica.js e le viste le avvolgono al punto d'uso (lo controlla verificaTabelle)
    if (righeTabella.has(t.line)) { ign("definizione di una tabella di testi (avvolta al punto d'uso, verificaTabelle)"); continue; }
    // 3) componenti e funzioni di appoggio con parametri String
    if (chiamata && COMPONENTI[chiamata]) {
      const chiaveParam = etichetta ?? (posizione === 0 ? "_0" : null), spec = chiaveParam ? COMPONENTI[chiamata][chiaveParam] : null;
      if (spec && (spec.tupla === undefined || spec.tupla === tupla)) { registra(t, "string-non-localizzabile", chiamata, gemelle); annidate(t, chiamata); continue; }
      if (spec) { ign("chiave o simbolo in tupla (" + chiamata + ")"); continue; }
    }
    if (chiamata && CHIAMATE_SHOW.has(chiamata) && etichetta === null && posizione === 0) { registra(t, "string-non-localizzabile", "show", gemelle); annidate(t, "show"); continue; }
    // 4) SwiftUI: primo argomento senza etichetta; un letterale diretto si traduce da solo, un ramo di ?: o una concatenazione no
    if (chiamata && SWIFTUI[chiamata] && etichetta === null && posizione === 0) {
      const ctx = SWIFTUI[chiamata];
      if (forma === "diretto") registra(t, t.parti.some((p) => p.t === "expr") ? "interpolata" : "literal", ctx, gemelle);
      else registra(t, "string-non-localizzabile", ctx, gemelle);
      annidate(t, ctx); continue;
    }
    // 5) dati dell'app (dati di esempio di Store.swift: nomi propri e servizi)
    if (base === "Store.swift" && /\bsub\(\s*"ex-/.test(righe[t.line - 1] || "")) { ign("dati di esempio (nomi propri)"); continue; }
    // 6) testo visibile che passa per una variabile, un ritorno di funzione, una tabella...
    if (visibile(chiave)) { registra(t, "string-non-localizzabile", "altro", gemelle); annidate(t, "altro"); continue; }
    // 6b) argomento con un'etichetta che porta testo visibile (title:, body:, separator:, localized:...): ogni stringa con lettere va avvolta, anche una parola sola
    if (etichetta && ETICHETTE_VISIBILI.has(etichetta)) { registra(t, "string-non-localizzabile", "altro", gemelle); annidate(t, "altro"); continue; }
    // 7) parola singola: etichetta di stato o testo? senza compilatore non si sa
    if (/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+-?$/.test(chiave) || /^[a-z][a-z0-9]*-$/.test(chiave)) { ign("identificatore con trattino (prefisso o id)"); continue; }
    if (/^[a-z][A-Za-z0-9_.\-|:$]*$/.test(chiave)) {
      if (ETICHETTE_NOTE.has(chiave)) { ign("marcatura interna del calendario"); continue; }
      if (etichette.has(chiave)) { ign("etichetta di stato (parola usata altrove in confronti)"); continue; }
      if (/^\s*(?:@\w+\s+)?(?:private |fileprivate |static )*(?:var|let)\s+\w+\s*:\s*String\??\s*=\s*"/.test(righe[t.line - 1] || "")) { ign("valore predefinito di una proprieta' String (stato, non testo)"); continue; }
      if (etichetta) { ign("argomento con etichetta (" + etichetta + ":) che non e' un testo noto"); continue; }
      if (/^[a-z]+(\.[a-z0-9]+)+$/.test(chiave)) { ign("nome di simbolo SF"); continue; }
      nonEstratti.push({ riga: t.line, motivo: "parola singola minuscola fuori da un componente noto (etichetta, simbolo o testo?)", testo: chiave }); continue;
    }
    nonEstratti.push({ riga: t.line, motivo: "forma non riconosciuta fuori da un componente noto", testo: chiave });
  }
  return { voci, nonEstratti, ignorate, viaT, scartate };
}

// ------------------------------------------------------------------ componenti: tutti i parametri String sono classificati?
/** I `struct X: View` con i loro parametri String (let/var senza private e senza valore calcolato) e quelli degli init espliciti. */
function componentiDichiarati(src) {
  const out = [], re = /^(?:private\s+|fileprivate\s+)?struct\s+(\w+)(?:<[^>]*>)?\s*:\s*View\s*\{/gm; let m;
  while ((m = re.exec(src))) {
    const ini = m.index + m[0].length; let d = 1, k = ini;
    while (k < src.length && d > 0) { if (src[k] === "{") d++; else if (src[k] === "}") d--; else if (src[k] === '"') { try { k = leggiStringa(src, k).fine - 1; } catch (e) { /* ignora */ } } k++; }
    const corpo = src.slice(ini, k), params = [];
    for (const r of corpo.matchAll(/^\s{4}(?:let|var)\s+(\w+)\s*:\s*(String\??|\[\([^\]]*\)\])\s*(?:=[^\n]*)?$/gm)) params.push({ nome: r[1], tipo: r[2] });
    out.push({ nome: m[1], params });
  }
  return out;
}
/** Controlla che ogni parametro String di ogni componente sia in COMPONENTI (visibile) o in NON_VISIBILI. Ritorna l'elenco dei non classificati. */
function verificaComponenti(dir) {
  const mancanti = [];
  for (const f of elencaSwift(dir)) {
    for (const c of componentiDichiarati(fs.readFileSync(f, "utf8"))) for (const p of c.params) {
      const vis = COMPONENTI[c.nome] && (COMPONENTI[c.nome][p.nome] || (p.nome === "text" || p.nome === "title") && (COMPONENTI[c.nome]._0 || COMPONENTI[c.nome][p.nome]));
      if (vis || (NON_VISIBILI[c.nome] || []).includes(p.nome)) continue;
      if (!/^(?:String\??|\[\(.*String.*\)\])$/.test(p.tipo)) continue;
      mancanti.push(`${path.basename(f)}: ${c.nome}.${p.nome}: ${p.tipo}`);
    }
  }
  return mancanti;
}

// ------------------------------------------------------------------ insieme
function elencaSwift(dir) {
  const out = [];
  (function giro(d) { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => ord(a.name, b.name))) { const p = path.join(d, e.name); if (e.isDirectory()) giro(p); else if (e.name.endsWith(".swift") && !ESCLUSI.has(e.name)) out.push(p); } })(dir);
  return out;
}
const ordDove = (a, b) => { const [fa, la] = a.split(":"), [fb, lb] = b.split(":"); return ord(fa, fb) || (+la - +lb); };
/** Tutto il lavoro: { fonte (array per ios-fonte.json), nonEstratti (righe di testo), statistiche }. */
function estrai({ iosSrc, fonteIt }) {
  const web = new Set(fonteIt), mappa = new Map(), non = [], ignorate = {}, file = elencaSwift(iosSrc), avvolti = {}; let viaT = 0;
  const leggi = (f) => senzaDati(fs.readFileSync(f, "utf8"), f);
  const etichette = new Set(); for (const f of file) for (const e of raccogliEtichette(leggi(f))) etichette.add(e);
  for (const f of file) {
    const nome = path.basename(f), r = analizzaFile(leggi(f), f, etichette);
    viaT += r.viaT; avvolti[nome] = r.viaT;
    for (const [m, n] of Object.entries(r.ignorate)) ignorate[m] = (ignorate[m] || 0) + n;
    for (const v of r.voci) {
      const k = [v.chiave, v.forma, v.contesto].join("\u0001");
      let o = mappa.get(k);
      if (!o) { o = { chiave: v.chiave, forma: v.forma, dove: [], web: web.has(v.chiave), contesto: v.contesto }; if (v.plurale) o.plurale = v.plurale; if (v.formati) { o.formati = v.formati; o.espressioni = v.espressioni; } if (v.annidata) o.annidata = true; mappa.set(k, o); }
      else if (v.formati) o.formati = o.formati.map((f, j) => (f === v.formati[j] ? f : f === "?" ? v.formati[j] : v.formati[j] === "?" ? f : "?")); // occorrenze con tipi diversi: "?"
      o.dove.push(`${nome}:${v.riga}`);
      if (v.plurale && !o.plurale) o.plurale = v.plurale;
    }
    for (const n of r.nonEstratti) non.push({ dove: `${nome}:${n.riga}`, motivo: n.motivo, testo: n.testo });
  }
  const fonte = [...mappa.values()];
  // chiave quasi uguale a una del web (stesso testo con segnaposto numerati o "1 " al posto di "{0} "): le traduzioni del web si adattano
  const norm = (k) => k.replace(/\{\d+\}/g, "{}").replace(/^1 /, "{} ").trim().toLowerCase(), perNorm = new Map();
  for (const k of [...fonteIt].sort(ord)) if (!perNorm.has(norm(k))) perNorm.set(norm(k), k);
  for (const o of fonte) if (!o.web && perNorm.has(norm(o.chiave)) && perNorm.get(norm(o.chiave)) !== o.chiave) o.simile = perNorm.get(norm(o.chiave));
  for (const o of fonte) { o.dove = [...new Set(o.dove)].sort(ordDove); }
  fonte.sort((a, b) => ord(a.chiave, b.chiave) || ord(a.forma, b.forma) || ord(a.contesto, b.contesto));
  non.sort((a, b) => ordDove(a.dove, b.dove));
  const nonTesto = "// Stringhe italiane trovate da lingue/ios-estrai.js che non sa classificare (ne' testo visibile sicuro ne' tecnica sicura): leggerle a mano.\n// Formato: File.swift:riga<TAB>motivo<TAB>stringa. Rigenerare con: node lingue/ios-estrai.js\n"
    + non.map((n) => `${n.dove}\t${n.motivo}\t${JSON.stringify(n.testo)}`).join("\n") + (non.length ? "\n" : "");
  const testo = "[\n" + fonte.map((o) => "  " + JSON.stringify(o)).join(",\n") + "\n]\n";
  return { fonte, testo, nonTesto, non, ignorate, viaT, avvolti };
}
/** I testi non avvolti rimasti nei file completi (voci di ios-fonte.json e righe di ios-non-estratti.txt, meno le ECCEZIONI): elenco di righe "File.swift:riga  testo", vuoto se tutto e' a posto. */
function verificaCompleti(r, completi = FILE_COMPLETI, eccezioni = ECCEZIONI) {
  const out = [], ok = (f, t) => eccezioni.some((e) => e.file === f && e.chiave === t);
  for (const o of r.fonte) for (const d of o.dove) { const f = d.split(":")[0]; if (completi.includes(f) && !ok(f, o.chiave)) out.push(`${d}  ${JSON.stringify(o.chiave)} (${o.forma}, ${o.contesto})`); }
  for (const n of r.non) { const f = n.dove.split(":")[0]; if (completi.includes(f) && !ok(f, n.testo)) out.push(`${n.dove}  ${JSON.stringify(n.testo)} (non classificato: ${n.motivo})`); }
  return out;
}
/** I .swift dell'app che non sono in FILE_COMPLETI (un file nuovo va controllato: aggiungerlo all'elenco dopo averne avvolto i testi). */
function verificaElenco(iosSrc, completi = FILE_COMPLETI) { return elencaSwift(iosSrc).map((f) => path.basename(f)).filter((f) => !completi.includes(f)); }
/** Le tabelle di testi (PER, COST, nomi di CATS/THEMES, secondo elemento di ACCENTS/BACKS) usate senza traduzione nei file completi: righe "File.swift:riga  testo". Le chiavi delle tabelle le legge ios-logica.js;
 *  qui si controlla che la vista le avvolga al punto d'uso (per(cycle, .current), COST[c].map { T($0) }, T(CATS[c]!.name), T(a.1)). Euristica per riga: non e' un controllo del compilatore. */
function verificaTabelle(iosSrc, completi = FILE_COMPLETI) {
  const out = [];
  for (const f of completi) {
    const p = path.join(iosSrc, f); if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, "utf8");
    src.split("\n").forEach((riga, i) => {
      const r = riga.replace(/\/\/.*$/, ""), segna = (m) => out.push(`${f}:${i + 1}  ${m}: ${riga.trim()}`);
      for (const m of r.matchAll(/\b(PER|COST)\[[^\]]*\]/g)) if (!r.startsWith(".map { T($0", m.index + m[0].length)) segna(`${m[1]} senza T`);
      for (const m of r.matchAll(/\b(CATS|THEMES)\[[^\]]*\][!?]?(\.map \{ \$0\.name|\.name)/g)) { if (!(r.slice(0, m.index).endsWith("T(") || m[2].startsWith(".map"))) segna(`nome di ${m[1]} senza T`); else if (m[2].startsWith(".map") && !r.startsWith(".map { T($0.name) }", m.index + m[0].length - m[2].length)) segna(`nome di ${m[1]} senza T`); }
      if (/\bTABS\b/.test(src) && /(?<!T\()(?<![\w.])t\.title\b/.test(r)) segna("titolo di TABS senza T");
      if (/\b(ACCENTS|BACKS)\b/.test(r)) for (const m of r.matchAll(/(?<!T\()(?<![\w.])(a|\$0)\.1\b/g)) segna("nome di ACCENTS/BACKS senza T");
    });
  }
  return out;
}
/** Numeri per il rapporto, per chiave distinta (una chiave puo' comparire in piu' forme/contesti). */
function statistiche(fonte) {
  const chiavi = new Map();
  for (const o of fonte) { const c = chiavi.get(o.chiave) || { forme: new Set(), web: o.web, simile: o.simile || null, voci: [] }; c.forme.add(o.forma); c.voci.push(o); chiavi.set(o.chiave, c); }
  const r = { voci: fonte.length, chiavi: chiavi.size, occorrenze: fonte.reduce((n, o) => n + o.dove.length, 0), web: 0, soloIphone: 0, soloIphoneSimili: 0, nonLocalizzabili: 0, nonLocalizzabiliWeb: 0, nonLocalizzabiliSoloIphone: 0, soloLiteral: 0, conInterpolazione: 0, formati: {}, plurali: [] };
  for (const [k, c] of chiavi) {
    c.web ? r.web++ : r.soloIphone++;
    if (!c.web && c.simile) r.soloIphoneSimili++;
    const nl = c.forme.has("string-non-localizzabile");
    if (nl) { r.nonLocalizzabili++; c.web ? r.nonLocalizzabiliWeb++ : r.nonLocalizzabiliSoloIphone++; }
    if (!nl && c.forme.has("literal") && !c.forme.has("interpolata")) r.soloLiteral++;
    if (/\{\d+\}/.test(k)) { r.conInterpolazione++; for (const o of c.voci) if (o.formati) for (const f of o.formati) r.formati[f] = (r.formati[f] || 0) + 1; }
    const pl = c.voci.find((o) => o.plurale); if (pl) r.plurali.push([k, pl.plurale]);
  }
  return r;
}

// ------------------------------------------------------------------ riga di comando
function main() {
  const LINGUE = process.env.LINGUE_DIR ? path.resolve(process.env.LINGUE_DIR) : __dirname;
  const IOS = process.env.IOS_SRC ? path.resolve(process.env.IOS_SRC) : path.join(ROOT, "ios", "QuoteAbbonamenti");
  const OUT = process.env.OUT ? path.resolve(process.env.OUT) : LINGUE;
  const fonteIt = JSON.parse(fs.readFileSync(path.join(LINGUE, "fonte-it.json"), "utf8"));
  const mancanti = verificaComponenti(IOS);
  if (mancanti.length) { console.error("Parametri String di componenti non classificati (aggiungerli a COMPONENTI o NON_VISIBILI in lingue/ios-estrai.js):\n  " + mancanti.join("\n  ")); process.exit(1); }
  const r = estrai({ iosSrc: IOS, fonteIt });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "ios-fonte.json"), r.testo);
  fs.writeFileSync(path.join(OUT, "ios-non-estratti.txt"), r.nonTesto);
  const s = statistiche(r.fonte);
  console.log(`ios-fonte.json: ${r.fonte.length} voci, ${s.chiavi} chiavi distinte (${s.web} in fonte-it.json, ${s.soloIphone} solo iPhone); non localizzabili come scritte: ${s.nonLocalizzabili}; con interpolazione: ${s.conInterpolazione}`);
  console.log(`ios-non-estratti.txt: ${r.non.length} stringhe da leggere a mano; ignorate: ${Object.values(r.ignorate).reduce((a, b) => a + b, 0)}; chiavi gia' avvolte in T/Tn/Tx: ${r.viaT}`);
  console.log("avvolti per file: " + Object.entries(r.avvolti).filter(([, n]) => n).map(([f, n]) => `${f.replace(".swift", "")} ${n}`).join(", "));
  // COMPLETI="" (o un elenco separato da virgole) sostituisce FILE_COMPLETI: serve alle prove con sorgenti finti
  const completi = process.env.COMPLETI !== undefined ? process.env.COMPLETI.split(",").map((x) => x.trim()).filter(Boolean) : FILE_COMPLETI;
  const rimasti = verificaCompleti(r, completi);
  if (rimasti.length) { console.error(`Testi italiani NON avvolti in T/Tn nei file completi (${completi.join(", ")}):\n  ` + rimasti.join("\n  ")); process.exit(1); }
  const nuovi = process.env.COMPLETI !== undefined ? [] : verificaElenco(IOS);
  if (nuovi.length) { console.error(`File .swift non elencati in FILE_COMPLETI (avvolgerne i testi e aggiungerli): ${nuovi.join(", ")}`); process.exit(1); }
  const tab = verificaTabelle(IOS, completi);
  if (tab.length) { console.error("Tabelle di testi (PER, COST, CATS, THEMES, ACCENTS, BACKS) non avvolte in T nei file completi:\n  " + tab.join("\n  ")); process.exit(1); }
  console.log(`file completi (nessun testo non avvolto): ${completi.join(", ")}`);
}
module.exports = { senzaDati, FILE_CON_DATI, estrai, analizzaFile, raccogliEtichette, tokenizza, chiaveDi, tipoEspressione, componentiDichiarati, verificaComponenti, verificaCompleti, verificaTabelle, verificaElenco, righeDelleTabelle, statistiche, elencaSwift, COMPONENTI, NON_VISIBILI, SWIFTUI, FILE_COMPLETI, ECCEZIONI, ETICHETTE_NOTE, eChiaveT };
if (require.main === module) main();
