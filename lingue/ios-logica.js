#!/usr/bin/env node
// Genera ios/QuoteAbbonamenti/LingueTesti.swift: tutti i testi tradotti dell'app iPhone (logica e schermate) nelle lingue en, de, fr, es
// e la tabella dei mesi e dei giorni (la stessa di index.html). Le viste NON usano il catalogo di Xcode: ogni testo visibile passa da T("frase italiana", valori...) / Tn(n, "singolare", "plurale", valori...)
// (ios/QuoteAbbonamenti/Lingue.swift); la chiave e' la frase italiana con {0}, {1}... e in italiano T la restituisce com'e'.
//   node lingue/ios-logica.js            scrive ios/QuoteAbbonamenti/LingueTesti.swift
//   env OUT=<file>                       scrive altrove (la prova test/lingue/08-ios-logica.js lo fa in una cartella temporanea e confronta)
//   env LINGUE_DIR, INDEX_HTML, IOS_SRC, ANDROID_RES   cartelle/file di partenza (per le prove)
// Quali chiavi: i testi italiani passati a T("..."), Tn(n, "...", "...") e Tx("...", web: "...") (la chiave del web) in TUTTI i .swift di ios/QuoteAbbonamenti (tranne Lingue.swift e
// LingueTesti.swift), piu' i testi di PER (al mese, al trimestre...). Le traduzioni di ogni chiave vengono, in questo ordine, da lingue/<lingua>.json (le frasi condivise col web, elencate in
// lingue/fonte-it.json), da lingue/ios-<lingua>.json (le frasi solo dell'iPhone) oppure, per "Ricordamelo domani", dalle stringhe native di Android (notif_action_snooze): cosi' non c'e' nessun testo
// scritto a mano due volte. Se una chiave manca in una lingua, non sta in nessuna fonte, e' in due fonti insieme, ha segnaposto {n} diversi dall'italiano o una traduzione con tag HTML, lo script
// esce con un errore che dice quale (e non scrive il file).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const LANGS = ["en", "de", "fr", "es"];
const ESCLUSI = new Set(["Lingue.swift", "LingueTesti.swift"]);
/** Testi italiani che non sono in fonte-it.json ma nelle stringhe native di Android: chiave -> nome della stringa. */
const ANDROID = { "Ricordamelo domani": "notif_action_snooze" };
const ord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const segnaposto = (s) => [...new Set(String(s).match(/\{\d+\}/g) || [])].sort().join(" ");
const RE_TAG = /<\/?[a-z][a-z0-9]*\s*\/?>/i;

// ------------------------------------------------------------------ lettura di Swift
/** Fine di un letterale Swift che inizia con la virgoletta in src[i] (gestisce \\ e le interpolazioni \( … ) con altre stringhe dentro). Ritorna l'indice dopo la virgoletta finale. */
function fineStringa(src, i) {
  if (src.startsWith('"""', i)) { const e = src.indexOf('"""', i + 3); if (e < 0) throw new Error("letterale Swift su piu' righe non chiuso"); return e + 3; } // SQL e testi su piu' righe: non sono chiavi
  let k = i + 1;
  while (k < src.length) {
    const c = src[k];
    if (c === "\\") {
      if (src[k + 1] === "(") { k = fineInterpolazione(src, k + 2); continue; }
      k += 2; continue;
    }
    if (c === '"') return k + 1;
    if (c === "\n") throw new Error("letterale Swift non chiuso (a capo)");
    k++;
  }
  throw new Error("letterale Swift non chiuso");
}
/** src[i] e' dopo "\(": ritorna l'indice dopo la ")" che chiude l'interpolazione. */
function fineInterpolazione(src, i) {
  let depth = 1, k = i;
  while (k < src.length) {
    const c = src[k];
    if (c === '"') { k = fineStringa(src, k); continue; }
    if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return k + 1; }
    k++;
  }
  throw new Error("interpolazione Swift non chiusa");
}
// Il testo con i commenti (di riga e di blocco) sostituiti da spazi, a capo e stringhe conservati.
function senzaCommenti(src) {
  const out = src.split("");
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"') { i = fineStringa(src, i); continue; }
    if (c === "/" && src[i + 1] === "/") { let j = src.indexOf("\n", i); if (j < 0) j = src.length; for (let k = i; k < j; k++) out[k] = " "; i = j; continue; }
    if (c === "/" && src[i + 1] === "*") { let j = src.indexOf("*/", i + 2); j = j < 0 ? src.length : j + 2; for (let k = i; k < j; k++) if (out[k] !== "\n") out[k] = " "; i = j; continue; }
    i++;
  }
  return out.join("");
}
/** Il valore di un letterale Swift semplice (senza interpolazioni): src[i] e' la virgoletta iniziale. Ritorna { valore, fine }. */
function letterale(src, i) {
  if (src[i] !== '"') throw new Error(`atteso un letterale alla posizione ${i}: ${JSON.stringify(src.slice(i, i + 30))}`);
  const fine = fineStringa(src, i), raw = src.slice(i + 1, fine - 1);
  if (raw.includes("\\(")) throw new Error(`una chiave non puo' avere interpolazioni: ${JSON.stringify(raw)}`);
  const valore = raw.replace(/\\(u\{([0-9a-fA-F]+)\}|[\s\S])/g, (m, g, u) => (u ? String.fromCodePoint(parseInt(u, 16)) : { n: "\n", t: "\t", r: "\r", 0: "\0", '"': '"', "'": "'", "\\": "\\" }[g] ?? (() => { throw new Error(`escape sconosciuto \\${g} in ${JSON.stringify(raw)}`); })()));
  return { valore, fine };
}
const saltaSpazi = (src, i) => { while (i < src.length && /\s/.test(src[i])) i++; return i; };
/** Indice della virgola di primo livello dopo src[i] (salta parentesi e stringhe). */
function virgola(src, i) {
  let depth = 0;
  for (let k = i; k < src.length; k++) {
    const c = src[k];
    if (c === '"') { k = fineStringa(src, k) - 1; continue; }
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") { if (depth === 0) return -1; depth--; }
    else if (c === "," && depth === 0) return k;
  }
  return -1;
}

/** Una tabella `let NOME: tipo = [ … ]` (anche su piu' righe): { piatti: tutti i letterali, tuple: i letterali di ogni tupla "( … )" di primo livello } oppure null se non c'e'. */
function tabella(s, nome) {
  const m = new RegExp(`(?:^|\\n)[ \\t]*(?:private |fileprivate )?let ${nome}[ \\t]*:[^=\\n]*=[ \\t\\n]*\\[`).exec(s);
  if (!m) return null;
  let i = m.index + m[0].length, depth = 1, cur = null; const piatti = [], tuple = [];
  while (i < s.length && depth > 0) {
    const c = s[i];
    if (c === '"') { const l = letterale(s, i); piatti.push(l.valore); if (cur) cur.push(l.valore); i = l.fine; continue; }
    if (c === "[") depth++;
    else if (c === "]") depth--;
    else if (c === "(" && depth === 1 && !cur) cur = [];
    else if (c === ")" && depth === 1 && cur) { tuple.push(cur); cur = null; }
    i++;
  }
  if (depth > 0) throw new Error(`tabella ${nome}: parentesi quadra non chiusa`);
  return { piatti, tuple };
}
/** Le chiavi italiane usate in un testo Swift: T("k"), Tn(n, "uno", "molti"), Tx("it", web: "k"). */
function chiaviInTesto(src) {
  const s = senzaCommenti(src), out = [];
  for (const m of s.matchAll(/(?<![\w.])T\(/g)) {
    const i = saltaSpazi(s, m.index + m[0].length);
    if (s[i] === '"') out.push(letterale(s, i).valore); // T($0, …) con una variabile (per(): sono i testi di PER) non e' un letterale
  }
  for (const m of s.matchAll(/(?<![\w.])Tn\(/g)) {
    const v = virgola(s, m.index + m[0].length); if (v < 0) throw new Error("Tn( senza virgola");
    const a = letterale(s, saltaSpazi(s, v + 1)), c = saltaSpazi(s, a.fine);
    if (s[c] !== ",") throw new Error("Tn( con un solo testo");
    out.push(a.valore, letterale(s, saltaSpazi(s, c + 1)).valore);
  }
  for (const m of s.matchAll(/(?<![\w.])Tx\(/g)) {
    const a = letterale(s, saltaSpazi(s, m.index + m[0].length)), c = saltaSpazi(s, a.fine);
    if (s[c] !== ",") throw new Error("Tx( senza web:");
    const w = saltaSpazi(s, c + 1);
    if (!s.startsWith("web:", w)) throw new Error("Tx( senza web:");
    out.push(letterale(s, saltaSpazi(s, w + 4)).valore);
  }
  // Tabelle di testi, anche su piu' righe: PER ("al mese", …) e COST ("Costo mensile", …) passano da per() / T($0); i titoli di TABS, i nomi di CATS (CatInfo), THEMES (ThemeDef),
  // ACCENTS e BACKS li avvolgono le viste al punto d'uso (T(CATS[c]!.name)): qui si leggono le chiavi
  for (const nome of ["PER", "COST"]) { const t = tabella(s, nome); if (t) out.push(...t.piatti); }
  for (const m of s.matchAll(/\b(?:CatInfo|ThemeDef)\(\s*name:\s*"((?:[^"\\\n]|\\.)*)"/g)) out.push(m[1]);
  for (const nome of ["ACCENTS", "BACKS", "TABS"]) { const t = tabella(s, nome); if (t) for (const tp of t.tuple) if (tp.length >= 2 && tp[1] && !tp[1].startsWith("#")) out.push(tp[1]); }
  return out;
}
/** I file .swift dell'app (ricorsivo, in ordine), senza Lingue.swift e LingueTesti.swift. */
function fileSwift(iosSrc) {
  const out = [];
  (function giro(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => ord(a.name, b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) giro(p); else if (e.name.endsWith(".swift") && !ESCLUSI.has(e.name)) out.push(p);
    }
  })(iosSrc);
  return out;
}
/** Le chiavi dei testi tradotti dell'iPhone, in tutti i .swift (senza doppioni, in ordine). */
function chiaviLogica(iosSrc) {
  const tutte = [];
  for (const f of fileSwift(iosSrc)) tutte.push(...chiaviInTesto(fs.readFileSync(f, "utf8")));
  return [...new Set(tutte)].sort(ord);
}

// ------------------------------------------------------------------ fonti
function leggiCal(indexHtml) {
  const html = fs.readFileSync(indexHtml, "utf8");
  const a = html.indexOf("/*CAL-START*/"), b = html.indexOf("/*CAL-END*/");
  if (a < 0 || b < a) throw new Error("index.html: marcatori CAL-START/CAL-END non trovati");
  return vm.runInNewContext(html.slice(a, b) + "\nCAL");
}
const xmlTesto = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\\(.)/g, (m, c) => (c === "n" ? "\n" : c));
function stringaAndroid(res, lingua, nome) {
  const dir = lingua === "it" ? "values" : "values-" + lingua, file = path.join(res, dir, "strings.xml");
  const xml = fs.readFileSync(file, "utf8"), m = new RegExp(`<string\\s+name="${nome}"[^>]*>([\\s\\S]*?)</string>`).exec(xml);
  if (!m) throw new Error(`${file}: stringa ${nome} non trovata`);
  return xmlTesto(m[1].trim());
}

// ------------------------------------------------------------------ scrittura di Swift
const esInvisibile = (cp) => cp === 0xa0 || cp === 0x1680 || (cp >= 0x2000 && cp <= 0x200f) || (cp >= 0x2028 && cp <= 0x202f) || (cp >= 0x205f && cp <= 0x206f) || cp === 0x3000 || cp === 0xfeff;
function sw(s) {
  let o = '"';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (ch === "\\") o += "\\\\";
    else if (ch === '"') o += '\\"';
    else if (ch === "\n") o += "\\n";
    else if (ch === "\r") o += "\\r";
    else if (ch === "\t") o += "\\t";
    else if (cp < 0x20 || cp === 0x7f || esInvisibile(cp)) o += `\\u{${cp.toString(16).toUpperCase()}}`;
    else o += ch;
  }
  return o + '"';
}
const swArr = (a) => "[" + a.map(sw).join(", ") + "]";

/** Costruisce il testo di LingueTesti.swift. Ritorna { testo, chiavi }. */
function genera(opt = {}) {
  const lingueDir = opt.lingueDir || process.env.LINGUE_DIR || __dirname;
  const indexHtml = opt.indexHtml || process.env.INDEX_HTML || path.join(ROOT, "index.html");
  const iosSrc = opt.iosSrc || process.env.IOS_SRC || path.join(ROOT, "ios", "QuoteAbbonamenti");
  const androidRes = opt.androidRes || process.env.ANDROID_RES || path.join(ROOT, "android", "progetto", "res");
  const fonte = new Set(JSON.parse(fs.readFileSync(path.join(lingueDir, "fonte-it.json"), "utf8")));
  const dizionari = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(lingueDir, l + ".json"), "utf8"))]));
  // le frasi solo dell'iPhone (lingue/ios-<lingua>.json): se il file manca vale come vuoto, e la chiave risulta mancante
  const iosDiz = Object.fromEntries(LANGS.map((l) => { const f = path.join(lingueDir, "ios-" + l + ".json"); return [l, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}]; }));
  const chiavi = chiaviLogica(iosSrc), errori = [];
  const ha = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const err = (m) => { if (!errori.includes(m)) errori.push(m); };
  const valore = (l, k) => {
    const inFonte = fonte.has(k), inIos = ha(iosDiz[l], k);
    if (inFonte && inIos) err(`la chiave ${JSON.stringify(k)} e' sia in fonte-it.json sia in ios-${l}.json: tenerla in un posto solo`);
    let v, dove;
    if (inFonte) { v = dizionari[l][k]; dove = `${l}.json`; }
    else if (inIos) { v = iosDiz[l][k]; dove = `ios-${l}.json`; }
    else if (!ANDROID[k] && LANGS.some((x) => ha(iosDiz[x], k))) { err(`ios-${l}.json: manca la traduzione di ${JSON.stringify(k)} (c'e' nelle altre lingue)`); return k; }
    else if (ANDROID[k]) {
      const it = stringaAndroid(androidRes, "it", ANDROID[k]);
      if (it !== k) err(`Android (it) ${ANDROID[k]} = ${JSON.stringify(it)}, ma il codice Swift usa ${JSON.stringify(k)}`);
      return stringaAndroid(androidRes, l, ANDROID[k]);
    } else {
      err(`la chiave ${JSON.stringify(k)} (usata nel codice Swift) non e' in fonte-it.json, ne' in ios-<lingua>.json, ne' tra le stringhe di Android`);
      return k;
    }
    if (typeof v !== "string" || !v.trim()) { err(`${dove}: manca la traduzione di ${JSON.stringify(k)}`); return k; }
    if (segnaposto(v) !== segnaposto(k)) err(`${dove}: ${JSON.stringify(k)} ha i segnaposto [${segnaposto(k)}], la traduzione ${JSON.stringify(v)} ha [${segnaposto(v)}]`);
    if (RE_TAG.test(k) || RE_TAG.test(v)) err(`${dove}: ${JSON.stringify(k)}: nei testi dell'iPhone non ci sono tag HTML (<b>...): usare una chiave senza tag in ios-${l}.json`);
    return v;
  };
  // in Swift due chiavi canonicamente equivalenti (stesso testo con accenti scritti in modo diverso) sono la stessa chiave: in un dizionario letterale fermerebbero l'app
  const normali = new Map();
  for (const k of chiavi) { const n = k.normalize("NFC"); if (normali.has(n) && normali.get(n) !== k) err(`le chiavi ${JSON.stringify(normali.get(n))} e ${JSON.stringify(k)} sono lo stesso testo scritto in due modi (Unicode): in Swift sarebbero una chiave sola`); normali.set(n, k); }
  const cal = leggiCal(indexHtml);
  let out = "";
  out += "// GENERATO da lingue/ios-logica.js: non modificare a mano.\n";
  out += "// Si rigenera con: node lingue/ios-logica.js   (la prova test/lingue/08-ios-logica.js controlla che questo file sia aggiornato).\n";
  out += "// Fonti: lingue/{en,de,fr,es}.json, lingue/ios-{en,de,fr,es}.json, la tabella CAL di index.html e le stringhe native di Android (notif_action_snooze).\n";
  out += `// ${chiavi.length} chiavi: i testi italiani di T(…), Tn(…), Tx(…, web:) e PER in tutti i .swift di ios/QuoteAbbonamenti (tranne Lingue.swift).\n`;
  out += "import Foundation\n\n";
  out += "/// Mesi e giorni per lingua: la tabella CAL del web.\n";
  out += "let CAL_TABELLE: [String: CalLingua] = [\n";
  for (const l of ["it", ...LANGS]) {
    const c = cal[l]; if (!c) throw new Error("CAL senza la lingua " + l);
    out += `    ${sw(l)}: CalLingua(m: ${swArr(c.m)}, ms: ${swArr(c.ms)},\n        wd: ${swArr(c.wd)}, wdl: ${swArr(c.wdl)},\n        dot: ${sw(c.dot)}, sep: ${sw(c.sep)}, di: ${sw(c.di)}),\n`;
  }
  out += "]\n\n";
  for (const l of LANGS) {
    out += `private let LT_${l.toUpperCase()}: [String: String] = [\n`;
    for (const k of chiavi) out += `    ${sw(k)}: ${sw(valore(l, k))},\n`;
    out += "]\n\n";
  }
  out += "/// Traduzioni della logica: lingua -> (testo italiano -> testo nella lingua). L'italiano non c'e': e' la chiave.\n";
  out += "let LINGUE_TESTI: [String: [String: String]] = [\n" + LANGS.map((l) => `    ${sw(l)}: LT_${l.toUpperCase()},`).join("\n") + "\n]\n";
  if (errori.length) { const e = new Error(errori.join("\n")); e.problemi = errori; throw e; }
  return { testo: out, chiavi };
}

module.exports = { genera, chiaviLogica, chiaviInTesto, fileSwift, leggiCal, stringaAndroid, segnaposto, LANGS, ANDROID };

if (require.main === module) {
  try {
    const dest = process.env.OUT ? path.resolve(process.env.OUT) : path.join(ROOT, "ios", "QuoteAbbonamenti", "LingueTesti.swift");
    const { testo, chiavi } = genera();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, testo);
    console.log(`Scritto ${dest}: ${chiavi.length} chiavi in ${LANGS.length} lingue.`);
  } catch (e) { console.error("ERRORE  " + e.message); process.exit(1); }
}
