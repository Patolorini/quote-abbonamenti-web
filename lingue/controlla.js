#!/usr/bin/env node
// Controlla le traduzioni: node lingue/controlla.js [lingua…]   (senza argomenti: en de fr es)
// Esce con 1 se, in una lingua: manca una chiave di fonte-it.json, c'e' una chiave in piu, un valore e' vuoto,
// i segnaposto {n} differiscono dall'italiano, un valore e' uguale all'italiano senza essere in uguali.json,
// il tedesco contiene "ß" (si scrive sempre "ss"), i tag HTML (<b>…</b>) non sono identici a quelli dell'italiano
// (stessi tag, stesso ordine) o il numero di "<", ">" e "&" fuori dai tag differisce dall'italiano (le frasi con tag
// vanno in innerHTML: un tag rotto o un "<" in piu rovina la pagina o inietta HTML). Esce con 1 anche se il json di una lingua richiesta manca.
// Cartella dei dati: env LINGUE_DIR (predefinita: la cartella di questo script).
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

function main(argv) {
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
module.exports = { controllaLingua, segnaposto };
