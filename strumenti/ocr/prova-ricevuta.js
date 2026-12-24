// Genera prova/ricevuta.js: il lettore di ricevute di index.html (leggiRicevuta e ciò che le serve, solo funzioni pure), copiato
// così com'è per la pagina di prova. La pagina di prova non carica index.html: nessun codice dell'app che salva o programma qualcosa.
// Uso (dopo ogni modifica al lettore in index.html): node strumenti/ocr/prova-ricevuta.js      Non servono dipendenze.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../.."), OUT = path.join(ROOT, "prova/ricevuta.js");

function genera() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replace(/\r\n/g, "\n");
  /** Il pezzo di index.html che inizia con `da` (una volta sola nel file) e arriva a `fino` (escluso, o compreso con `conFine`). */
  const pezzo = (da, fino, conFine) => {
    if (html.split(da).length !== 2) throw new Error(`index.html è cambiato: «${da}» trovato ${html.split(da).length - 1} volte, ne serve 1`);
    const i = html.indexOf(da), j = html.indexOf(fino, i + da.length);
    if (j < 0) throw new Error(`index.html è cambiato: non trovo «${fino}» dopo «${da}»`);
    return html.slice(i, conFine ? j + fino.length : j);
  };
  return [
    "/* Generato da strumenti/ocr/prova-ricevuta.js: non modificare. È il lettore di ricevute di index.html, per la sola pagina di prova. */",
    "(function () {",
    '"use strict";',
    pezzo("const MAX_AMOUNT = ", "const parseAmount"),
    pezzo("const K = (it) => it;", "\n", true),
    pezzo("const CATS = {", "\n};\n", true),
    pezzo("/*CATALOGO-START*/", "// Icona dell'app nei colori del tema"),
    "window.leggiRicevuta = leggiRicevuta;",
    "})();",
    "",
  ].join("\n");
}

module.exports = { genera, OUT };
if (require.main === module) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, genera());
  console.log("prova/ricevuta.js scritto");
}
