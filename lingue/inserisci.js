#!/usr/bin/env node
// Riscrive il blocco tra /*I18N-START*/ e /*I18N-END*/ di index.html da en|de|fr|es.json (ordinato, idempotente).
// Uso: node lingue/inserisci.js     Env: LINGUE_DIR (cartella dei json, predefinita: questa), INDEX_HTML (predefinito: ../index.html)
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.env.LINGUE_DIR ? path.resolve(process.env.LINGUE_DIR) : __dirname;
const INDEX = process.env.INDEX_HTML ? path.resolve(process.env.INDEX_HTML) : path.join(__dirname, "..", "index.html");
const LINGUE = ["en", "de", "fr", "es"];
const START = "/*I18N-START*/", END = "/*I18N-END*/";

/** Stringa JS sicura dentro <script>: JSON + "</" -> "<\/" + U+2028/2029 scritti come escape. */
const LS = new RegExp(String.fromCharCode(0x2028), "g"), PS = new RegExp(String.fromCharCode(0x2029), "g");
const lit = (s) => JSON.stringify(s).replace(/<\//g, "<\\/").replace(LS, "\\u2028").replace(PS, "\\u2029");
const ord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function costruisci(dizionari) {
  const parti = LINGUE.map((l) => {
    const d = dizionari[l] || {}, ks = Object.keys(d).sort(ord);
    return ks.length ? `${l}:{\n${ks.map((k) => `${lit(k)}:${lit(d[k])}`).join(",\n")}\n}` : `${l}:{}`;
  });
  // vuoto: una riga sola (come il blocco iniziale); con voci: una riga per ogni "chiave":"valore"
  return LINGUE.every((l) => !Object.keys(dizionari[l] || {}).length) ? `const I18N = {${LINGUE.map((l) => l + ":{}").join(", ")}};` : `const I18N = {\n${parti.join(",\n")}\n};`;
}

function main() {
  const diz = {};
  for (const l of LINGUE) {
    const f = path.join(DIR, l + ".json");
    if (!fs.existsSync(f)) { diz[l] = {}; continue; }
    let o; try { o = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { console.error(`ERRORE  ${l}.json: JSON non valido (${e.message})`); return 1; }
    if (!o || typeof o !== "object" || Array.isArray(o)) { console.error(`ERRORE  ${l}.json: non è un oggetto`); return 1; }
    for (const [k, v] of Object.entries(o)) if (typeof v !== "string") { console.error(`ERRORE  ${l}.json: il valore di ${JSON.stringify(k)} non è un testo`); return 1; }
    diz[l] = o;
  }
  const html = fs.readFileSync(INDEX, "utf8");
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a < 0 || b < a || html.indexOf(START, a + 1) >= 0) { console.error(`ERRORE  ${INDEX}: marcatori ${START} … ${END} assenti o duplicati`); return 1; }
  const nuovo = html.slice(0, a + START.length) + "\n" + costruisci(diz) + "\n" + html.slice(b);
  if (nuovo !== html) fs.writeFileSync(INDEX, nuovo);
  console.log(`Inserite ${LINGUE.map((l) => `${l}:${Object.keys(diz[l]).length}`).join(" ")} in ${path.basename(INDEX)}${nuovo === html ? " (nessun cambiamento)" : ""}`);
  return 0;
}

if (require.main === module) process.exitCode = main();
module.exports = { costruisci, lit };
