// Prepara assets/www dell'APK di prova: index.html senza avviare l'app (servono solo le sue funzioni, leggiRicevuta compresa),
// poi il lettore e la schermata di prova (la stessa della pagina prova/ del sito). Uso: node pagina.js <cartella assets/www>. L'index.html del repository non viene toccato.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../.."), out = process.argv[2];
if (!out) throw new Error("manca la cartella di destinazione");
let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
function cambia(cosa, con) {
  const pezzi = html.split(cosa);
  if (pezzi.length !== 2) throw new Error(`index.html è cambiato: «${cosa}» trovato ${pezzi.length - 1} volte, ne serve 1`);
  html = pezzi.join(con);
}
// l'app non usa il ponte Android (niente blocco, notifiche o dati)…
cambia("const A = safeBridge(window.Android || null);", "const A = null; // prova");
// …e non si avvia
const da = html.indexOf("// ---------- avvio ----------"), a = html.lastIndexOf("</script>");
if (da < 0 || a < da) throw new Error("index.html è cambiato: non trovo la parte di avvio");
html = html.slice(0, da) + html.slice(a);
cambia("</body>", '<script src="ocr/lettore.js"></script>\n<script src="schermata.js"></script>\n</body>');
fs.mkdirSync(path.join(out, "ocr"), { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), html);
fs.copyFileSync(path.join(ROOT, "prova/schermata.js"), path.join(out, "schermata.js"));
for (const f of ["lettore.js", "motore-foto.js", "motore-pdf.js", "LICENZE.md"]) fs.copyFileSync(path.join(ROOT, "ocr", f), path.join(out, "ocr", f));
