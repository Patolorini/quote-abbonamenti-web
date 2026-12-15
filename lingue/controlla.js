#!/usr/bin/env node
// Controlla le traduzioni: node lingue/controlla.js [lingua…]   (senza argomenti: en de fr es)
// Esce con 1 se, in una lingua: manca una chiave di fonte-it.json, c'e' una chiave in piu, un valore e' vuoto,
// i segnaposto {n} differiscono dall'italiano, un valore e' uguale all'italiano senza essere in uguali.json,
// il tedesco contiene "ß" (si scrive sempre "ss"), i tag HTML (<b>…</b>) non sono identici a quelli dell'italiano
// (stessi tag, stesso ordine) o il numero di "<", ">" e "&" fuori dai tag differisce dall'italiano (le frasi con tag
// vanno in innerHTML: un tag rotto o un "<" in piu rovina la pagina o inietta HTML). Esce con 1 anche se il json di una lingua richiesta manca.
// Cartella dei dati: env LINGUE_DIR (predefinita: la cartella di questo script).
//
// node lingue/controlla.js --ios [lingua...]   controlla invece i testi SOLO dell'iPhone (lingue/ios-<lingua>.json). Le chiavi richieste sono i testi italiani passati a T/Tn/Tx nei .swift
// che non stanno in fonte-it.json, piu' i testi non ancora avvolti di lingue/ios-fonte.json che non stanno in fonte-it.json (cosi' le traduzioni sono pronte prima di avvolgerli;
// i frammenti con spazi ai bordi, da riscrivere come frasi intere, sono esclusi). Esce con 1 se: manca una chiave richiesta, c'e' una chiave non usata (ne' nel codice ne' in ios-fonte.json) o in fonte-it.json,
// un valore e' vuoto o uguale all'italiano senza essere in ios-uguali-<lingua>.json, i segnaposto {n} differiscono, c'e' un "<", ">" o "&" (le frasi dell'iPhone sono testo semplice), un apostrofo curvo ’,
// "ß" nel tedesco, in francese uno spazio normale (o nessuno spazio) prima di ! ? : ; e dentro « ». Variabili: IOS_SRC (cartella dei .swift).
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.env.LINGUE_DIR ? path.resolve(process.env.LINGUE_DIR) : __dirname;
const TUTTE = ["en", "de", "fr", "es"];

const segnaposto = (s) => [...new Set(String(s).match(/\{\d+\}/g) || [])].sort().join(" ");
const RE_TAG = /<\/?[a-z][a-z0-9]*\s*\/?>/gi;
const tag = (s) => (String(s).match(RE_TAG) || []).map((t) => t.toLowerCase().replace(/\s+/g, ""));
const speciali = (s) => { const r = String(s).replace(RE_TAG, ""); return { "<": r.split("<").length - 1, ">": r.split(">").length - 1, "&": r.split("&").length - 1 }; };
function leggi(file) { return JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")); }

/** Restituisce l'elenco dei problemi (stringhe) per una lingua. */
function controllaLingua(lang, fonte, uguali, dict) {
  const err = [];
  const set = new Set(fonte);
  for (const k of fonte) if (!Object.prototype.hasOwnProperty.call(dict, k)) err.push(`manca la chiave: ${JSON.stringify(k)}`);
  for (const k of Object.keys(dict)) if (!set.has(k)) err.push(`chiave in più (non è in fonte-it.json): ${JSON.stringify(k)}`);
  for (const k of fonte) {
    if (!Object.prototype.hasOwnProperty.call(dict, k)) continue;
    const v = dict[k];
    if (typeof v !== "string") { err.push(`valore non testuale: ${JSON.stringify(k)}`); continue; }
    if (!v.trim()) { err.push(`valore vuoto: ${JSON.stringify(k)}`); continue; }
    if (segnaposto(v) !== segnaposto(k)) err.push(`segnaposto diversi: ${JSON.stringify(k)} ha [${segnaposto(k)}], la traduzione ${JSON.stringify(v)} ha [${segnaposto(v)}]`);
    if (tag(v).join(" ") !== tag(k).join(" ")) err.push(`tag HTML diversi: ${JSON.stringify(k)} ha [${tag(k).join(" ")}], la traduzione ${JSON.stringify(v)} ha [${tag(v).join(" ")}]`);
    const sk = speciali(k), sv = speciali(v);
    for (const c of ["<", ">", "&"]) if (sk[c] !== sv[c]) err.push(`"${c}" fuori dai tag: ${JSON.stringify(k)} ne ha ${sk[c]}, la traduzione ${JSON.stringify(v)} ne ha ${sv[c]}`);
    if (v === k && !uguali.has(k)) err.push(`valore uguale all'italiano e non in uguali.json: ${JSON.stringify(k)}`);
    if (lang === "de" && v.includes("ß")) err.push(`"ß" nel tedesco (si scrive "ss"): ${JSON.stringify(v)}`);
  }
  return err;
}

const NBSP = "\u00a0";
/** Chiavi richieste per i testi solo iPhone: { richieste: [...], frammenti: [...] }. */
function chiaviIos(fonte, iosSrc, iosFonte) {
  const set = new Set(fonte), richieste = new Set(), frammenti = [];
  const ios = require("./ios-logica.js");
  for (const k of ios.chiaviLogica(iosSrc)) if (!set.has(k) && !ios.ANDROID[k]) richieste.add(k);
  for (const o of iosFonte) {
    if (o.web || set.has(o.chiave)) continue;
    if (o.chiave !== o.chiave.trim()) { frammenti.push(o.chiave); continue; }
    richieste.add(o.chiave);
  }
  return { richieste: [...richieste].sort(), frammenti };
}
/** Problemi di una lingua nei testi solo iPhone. `richieste` = chiavi da avere, `fonte` = chiavi del web (non devono stare qui). */
function controllaIos(lang, richieste, fonte, uguali, dict) {
  const err = [], req = new Set(richieste), web = new Set(fonte);
  for (const k of richieste) if (!Object.prototype.hasOwnProperty.call(dict, k)) err.push(`manca la chiave: ${JSON.stringify(k)}`);
  for (const k of Object.keys(dict)) {
    if (web.has(k)) err.push(`chiave già in fonte-it.json (si traduce in ${lang}.json, non qui): ${JSON.stringify(k)}`);
    else if (!req.has(k)) err.push(`chiave non usata (né in T/Tn/Tx né in ios-fonte.json): ${JSON.stringify(k)}`);
  }
  for (const k of richieste) {
    if (!Object.prototype.hasOwnProperty.call(dict, k)) continue;
    const v = dict[k];
    if (typeof v !== "string" || !v.trim()) { err.push(`valore vuoto o non testuale: ${JSON.stringify(k)}`); continue; }
    if (segnaposto(v) !== segnaposto(k)) err.push(`segnaposto diversi: ${JSON.stringify(k)} ha [${segnaposto(k)}], la traduzione ${JSON.stringify(v)} ha [${segnaposto(v)}]`);
    for (const c of ["<", ">", "&"]) if (v.includes(c)) err.push(`"${c}" nella traduzione (testo semplice: niente tag né entità): ${JSON.stringify(v)}`);
    if (v.includes("’")) err.push(`apostrofo curvo ’ (usare ' dritto): ${JSON.stringify(v)}`);
    if (v !== v.trim()) err.push(`spazi ai bordi: ${JSON.stringify(v)}`);
    if (v === k && !uguali.has(k)) err.push(`valore uguale all'italiano e non in ios-uguali-${lang}.json: ${JSON.stringify(k)}`);
    if (lang === "de" && v.includes("ß")) err.push(`"ß" nel tedesco (si scrive "ss"): ${JSON.stringify(v)}`);
    if (lang === "fr") {
      if (/ [!?:;]/.test(v)) err.push(`francese: spazio normale prima di ! ? : ; (serve lo spazio non separabile U+00A0): ${JSON.stringify(v)}`);
      if (/[\p{L})\]…}][!?;]/u.test(v) || /[\p{L})\]…}]:(?=\s|$)/u.test(v)) err.push(`francese: manca lo spazio non separabile U+00A0 prima di ! ? : ;: ${JSON.stringify(v)}`);
      if (/«(?!\u00a0)|(?<!\u00a0)»/u.test(v)) err.push(`francese: dentro « » serve lo spazio non separabile U+00A0: ${JSON.stringify(v)}`);
    }
  }
  return err;
}

function mainIos(langs) {
  const iosSrc = process.env.IOS_SRC ? path.resolve(process.env.IOS_SRC) : path.join(__dirname, "..", "ios", "QuoteAbbonamenti");
  let fonte, iosFonte, problemi = 0;
  try { fonte = leggi("fonte-it.json"); iosFonte = leggi("ios-fonte.json"); } catch (e) { console.error(`ERRORE  ${e.message}`); return 1; }
  const { richieste, frammenti } = chiaviIos(fonte, iosSrc, iosFonte);
  for (const lang of langs) {
    if (!TUTTE.includes(lang)) { console.error(`ERRORE  lingua sconosciuta: ${lang} (ammesse: ${TUTTE.join(", ")})`); problemi++; continue; }
    const file = `ios-${lang}.json`;
    let dict, uguali = new Set();
    try { dict = leggi(file); if (!dict || typeof dict !== "object" || Array.isArray(dict)) throw new Error("non è un oggetto"); } catch (e) { console.error(`ERRORE  ${file}: ${e.message}`); problemi++; continue; }
    if (fs.existsSync(path.join(DIR, `ios-uguali-${lang}.json`))) uguali = new Set(leggi(`ios-uguali-${lang}.json`));
    const err = controllaIos(lang, richieste, fonte, uguali, dict);
    if (err.length) { for (const m of err) console.error(`ERRORE  ios-${lang}: ${m}`); problemi += err.length; }
    else console.log(`OK  ios-${lang}: ${richieste.length} chiavi`);
  }
  if (frammenti.length) console.log(`(${frammenti.length} frammenti con spazi ai bordi in ios-fonte.json, da riscrivere come frasi intere nei file non ancora avvolti: non controllati)`);
  if (problemi) { console.error(`\n${problemi} problemi.`); return 1; }
  console.log("Tutto a posto.");
  return 0;
}

function main(argv) {
  if (argv[0] === "--ios") return mainIos(argv.length > 1 ? argv.slice(1) : TUTTE);
  const langs = argv.length ? argv : TUTTE;
  let fonte, uguali = new Set(), problemi = 0;
  try { fonte = leggi("fonte-it.json"); if (!Array.isArray(fonte)) throw new Error("non è un array"); } catch (e) { console.error(`ERRORE  fonte-it.json: ${e.message}`); return 1; }
  if (fs.existsSync(path.join(DIR, "uguali.json"))) {
    try { const u = leggi("uguali.json"); if (!Array.isArray(u)) throw new Error("non è un array"); uguali = new Set(u); } catch (e) { console.error(`ERRORE  uguali.json: ${e.message}`); return 1; }
  }
  for (const lang of langs) {
    if (!TUTTE.includes(lang)) { console.error(`ERRORE  lingua sconosciuta: ${lang} (ammesse: ${TUTTE.join(", ")})`); problemi++; continue; }
    const file = `${lang}.json`;
    if (!fs.existsSync(path.join(DIR, file))) { console.error(`ERRORE  ${file}: file mancante`); problemi++; continue; }
    let dict;
    try { dict = leggi(file); if (!dict || typeof dict !== "object" || Array.isArray(dict)) throw new Error("non è un oggetto"); } catch (e) { console.error(`ERRORE  ${file}: JSON non valido (${e.message})`); problemi++; continue; }
    const err = controllaLingua(lang, fonte, uguali, dict);
    if (err.length) { for (const m of err) console.error(`ERRORE  ${lang}: ${m}`); problemi += err.length; }
    else console.log(`OK  ${lang}: ${fonte.length} chiavi`);
  }
  if (problemi) { console.error(`\n${problemi} problemi.`); return 1; }
  console.log("Tutto a posto.");
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { controllaLingua, controllaIos, chiaviIos, segnaposto };
