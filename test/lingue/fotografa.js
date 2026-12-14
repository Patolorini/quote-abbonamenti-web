// Rifa test/lingue/snapshot-it.json: il testo visibile di ogni schermata dell'app in italiano (visita completa, data fissa).
// Uso: NODE_PATH=$(npm root -g) node test/lingue/fotografa.js
// Lo snapshot va fatto dal codice PRIMA di toccare i testi: serve a provare che avvolgerli in T(...) non cambia l'italiano.
// Si rifa solo quando un testo italiano cambia di proposito (nuova funzione, nuova frase), mai per far passare 03-avvolti.js.
"use strict";
const fs = require("fs"), path = require("path");
const L = require("../funzionali/lib.js");
const { visitaRegistrata } = require("./visita.js");
(async () => {
  const r = await visitaRegistrata(L, { lang: "it", locale: "it-CH" });
  const saltati = r.passi.saltati.length;
  if (saltati || r.errori.length) { console.error("La visita ha avuto problemi, snapshot NON scritto:", JSON.stringify({ saltati: r.passi.saltati, errori: r.errori })); process.exit(1); }
  const f = path.join(__dirname, "snapshot-it.json");
  fs.writeFileSync(f, JSON.stringify(r.registro, null, 1) + "\n");
  console.log(`snapshot-it.json: ${Object.keys(r.registro).length} schermate, ${r.passi.fatti.length} passi`);
})().catch((e) => { console.error(e); process.exit(1); });
