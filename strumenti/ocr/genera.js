// Genera i motori del lettore di ricevute da foto o PDF, dalle versioni fissate in package.json:
//   ocr/motore-foto.js  tesseract.js + il suo lavoratore (motore LSTM SIMD, lingue ita/deu/fra/eng)
//   ocr/motore-pdf.js   pdf.js (build "legacy") + il suo lavoratore e i decodificatori JBIG2 / JPEG 2000
//   ocr/LICENZE.md      licenze di tutto ciò che è impacchettato
// Uso: npm ci && node genera.js      Sono script normali (niente moduli, niente fetch): così funzionano anche da file://.
"use strict";
const fs = require("fs"), path = require("path");
const esbuild = require("esbuild");

const QUI = __dirname, LIB = path.join(QUI, "node_modules"), OUT = path.resolve(QUI, "../../ocr");
const LINGUE = ["ita", "deu", "fra", "eng"];
const leggi = (p) => fs.readFileSync(path.join(LIB, p));
const testo = (p) => leggi(p).toString("utf8").replace(/^\/\/# sourceMappingURL=.*$/gm, "");
const versione = (nome) => JSON.parse(leggi(nome + "/package.json")).version;

const fissate = require("./package.json").devDependencies;
for (const [nome, v] of Object.entries(fissate)) {
  if (versione(nome) !== v) throw new Error(`${nome}: installata ${versione(nome)}, fissata ${v}. Esegui "npm ci".`);
}
fs.mkdirSync(OUT, { recursive: true });
const TESTA = "/* Generato da strumenti/ocr/genera.js: non modificare. Licenze in LICENZE.md */\n";
const scrivi = (nome, contenuto) => {
  fs.writeFileSync(path.join(OUT, nome), contenuto);
  console.log(`ocr/${nome}  ${(Buffer.byteLength(contenuto) / 1024 / 1024).toFixed(2)} MB`);
};

// ---------------------------------------------------------------- foto
// Le lingue stanno dentro il lavoratore: una finta fetch gliele serve dalla memoria. Qualunque altro indirizzo è rifiutato.
const lingue = LINGUE.map((c) => `"${c}":"${leggi(`@tesseract.js-data/${c}/4.0.0_best_int/${c}.traineddata.gz`).toString("base64")}"`);
const finta = `self.__L={${lingue.join(",")}};(()=>{const vera=self.fetch.bind(self);self.fetch=async(u,o)=>{const s=String(u&&u.url||u);if(/^(data|blob):/.test(s))return vera(u,o);
const m=s.match(/\\/([a-z]{3})\\.traineddata(\\.gz)?$/);if(!m||!self.__L[m[1]])throw new Error("rete vietata: "+s);const d=atob(self.__L[m[1]]),b=new Uint8Array(d.length);for(let i=0;i<d.length;i++)b[i]=d.charCodeAt(i);return new Response(b)}})();`;
const lavoratore = [testo("tesseract.js-core/tesseract-core-simd-lstm.wasm.js"), finta, testo("tesseract.js/dist/worker.min.js")].join("\n;\n");
scrivi("motore-foto.js", TESTA + testo("tesseract.js/dist/tesseract.min.js") + "\n;window.__lettoreFoto=" + JSON.stringify(lavoratore) + ";\n");

// ---------------------------------------------------------------- PDF
const impacchetta = (contenuto, nomeGlobale) => esbuild.buildSync({
  stdin: { contents: contenuto, resolveDir: QUI, loader: "js" }, bundle: true, write: false, format: "iife", globalName: nomeGlobale,
  platform: "browser", target: ["chrome90", "safari15"], minify: true, legalComments: "inline", logLevel: "error",
}).outputFiles[0].text;
const principale = impacchetta('export * from "pdfjs-dist/legacy/build/pdf.mjs";', "pdfjsLib");
const operaio = impacchetta('import "pdfjs-dist/legacy/build/pdf.worker.mjs";', undefined);
const dati = {};
for (const f of ["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"]) dati[f] = leggi("pdfjs-dist/wasm/" + f).toString("base64");
scrivi("motore-pdf.js", TESTA + principale + "\n;window.pdfjsLib=pdfjsLib;window.__lettorePdf=" + JSON.stringify({ operaio, dati }) + ";\n");

// ---------------------------------------------------------------- licenze
const file = (p) => leggi(p).toString("utf8").trim();
const apache = file("tesseract.js-core/LICENSE");
const PEZZI = [
  ["tesseract.js", "Apache-2.0", null, "https://github.com/naptha/tesseract.js"],
  ["tesseract.js-core", "Apache-2.0", null, "https://github.com/naptha/tesseract.js-core (contiene Tesseract OCR, Apache-2.0, e Leptonica, licenza BSD a 2 clausole, con le librerie di immagini zlib, libpng, libjpeg)"],
  ...LINGUE.map((c) => [`@tesseract.js-data/${c}`, "Apache-2.0", null, "dati di lingua da https://github.com/tesseract-ocr/tessdata_best"]),
  ["pdfjs-dist", "Apache-2.0", null, "https://github.com/mozilla/pdf.js"],
  ["bmp-js", "MIT", "bmp-js/LICENSE", "dentro tesseract.js"],
  ["idb-keyval", "Apache-2.0", null, "dentro tesseract.js"],
  ["is-url", "MIT", "is-url/LICENSE-MIT", "dentro tesseract.js"],
  ["regenerator-runtime", "MIT", "regenerator-runtime/LICENSE", "dentro tesseract.js"],
  ["wasm-feature-detect", "Apache-2.0", null, "dentro tesseract.js"],
  ["zlibjs", "MIT", "zlibjs/LICENSE", "dentro tesseract.js"],
];
let md = "# Licenze del lettore di ricevute (cartella `ocr/`)\n\n" +
  "File generato da `strumenti/ocr/genera.js`. `lettore.js` è di Remabo; `motore-foto.js` e `motore-pdf.js` impacchettano, senza modificarne il codice sorgente, i progetti qui sotto.\n\n" +
  "| Pacchetto | Versione | Licenza | Origine |\n|---|---|---|---|\n" +
  PEZZI.map(([n, l, , o]) => `| ${n} | ${versione(n)} | ${l} | ${o} |`).join("\n") + "\n\n" +
  "Nel lavoratore di tesseract.js ci sono anche `buffer` (Feross Aboukhadijeh, MIT) e `ieee754` (BSD-3-Clause).\n";
md += `
## Leptonica (dentro tesseract.js-core)

\`\`\`
Copyright (C) 2001-2020 Leptonica. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL ANY CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
\`\`\`

This software is based in part on the work of the Independent JPEG Group.
`;
for (const [n, , f] of PEZZI) if (f) md += `\n## ${n}\n\n\`\`\`\n${file(f)}\n\`\`\`\n`;
for (const f of ["LICENSE_OPENJPEG", "LICENSE_PDFJS_OPENJPEG", "LICENSE_JBIG2", "LICENSE_PDFJS_JBIG2", "LICENSE_QCMS", "LICENSE_PDFJS_QCMS"]) {
  md += `\n## pdf.js: ${f}\n\n\`\`\`\n${file("pdfjs-dist/wasm/" + f)}\n\`\`\`\n`;
}
md += `\n## Apache License 2.0\n\nVale per i pacchetti indicati sopra come Apache-2.0.\n\n\`\`\`\n${apache}\n\`\`\`\n`;
scrivi("LICENZE.md", md);
