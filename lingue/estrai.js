#!/usr/bin/env node
// Estrae le chiavi italiane: node lingue/estrai.js
//  - scrive lingue/fonte-it.json (array ordinato, senza doppioni) = unione di
//      (a) i letterali di T("…"), Tn(n, "…", "…") e K("…") in index.html (K = testo in una costante, tradotto con T(x) al momento di disegnare),
//      (b) le stringhe di window.toast('…') (e importFailed("…")) in android/progetto/src/**/*.java,
//      (c) window.__chiavi dopo la "visita completa" dell'app (test/lingue/visita.js);
//  - scrive lingue/non-avvolti.txt: i letterali italiani passati a el(…), toast(…), placeholder, aria-label/ariaLabel,
//    title, textContent, innerHTML (e al testo/attributi dell'HTML fisso) senza T(…), con il numero di riga; ne stampa il conteggio.
// Env: INDEX_HTML (predefinito ../index.html), LINGUE_DIR (dove scrivere; predefinito questa cartella),
//      ANDROID_SRC (predefinito android/progetto/src), ESTRAI_SENZA_VISITA=1 (salta la parte (c), non serve Playwright).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const ord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const uniciOrdinati = (a) => [...new Set(a)].sort(ord);

// ------------------------------------------------------------------ lettura del codice
/** Decodifica gli escape di un letterale JS (senza virgolette). */
function decodifica(s) {
  return s.replace(/\\(u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|[\s\S])/g, (m, g, u1, u2, x) => {
    if (u1) return String.fromCodePoint(parseInt(u1, 16));
    if (u2) return String.fromCharCode(parseInt(u2, 16));
    if (x) return String.fromCharCode(parseInt(x, 16));
    if (/^\r?\n$/.test(g)) return "";
    return { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" }[g] ?? g;
  });
}

/** Una copia del testo, della stessa lunghezza, in cui commenti, espressioni regolari e tutto cio' che non e' dentro <script> sono bianchi (a capo conservati). Le stringhe restano. Anche le tabelle dei nomi di mesi e giorni per lingua (fra i marcatori CAL-START e CAL-END), i dizionari (I18N-START/END) e il catalogo dei servizi (CATALOGO-START/END) sono bianchi. */
function maschera(html) {
  const out = html.split("");
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== "\n" && out[k] !== "\r") out[k] = " "; };
  const re = /<script(\s[^>]*)?>/gi; let m, pos = 0;
  while ((m = re.exec(html))) {
    if (/\ssrc\s*=/.test(m[1] || "")) continue;
    const a = m.index + m[0].length, b = html.indexOf("</script", a), fine = b < 0 ? html.length : b;
    blank(pos, a); lessico(html, a, fine, blank); pos = fine; re.lastIndex = fine;
    // tabelle dei nomi di mesi e giorni per lingua (dati, non testi traducibili): fra /*CAL-START*/ e /*CAL-END*/
    const c0 = html.indexOf("/*CAL-START*/", a), c1 = html.indexOf("/*CAL-END*/", a);
    if (c0 >= 0 && c1 > c0 && c1 < fine) blank(c0, c1 + "/*CAL-END*/".length);
    // i dizionari tradotti (dati, non testi da avvolgere): fra /*I18N-START*/ e /*I18N-END*/
    const i0 = html.indexOf("/*I18N-START*/", a), i1 = html.indexOf("/*I18N-END*/", a);
    if (i0 >= 0 && i1 > i0 && i1 < fine) blank(i0, i1 + "/*I18N-END*/".length);
    // il catalogo dei servizi (nomi e sinonimi: dati, non testi da tradurre): solo fra /*CATALOGO-START*/ e /*CATALOGO-END*/
    const s0 = html.indexOf("/*CATALOGO-START*/", a), s1 = html.indexOf("/*CATALOGO-END*/", a);
    if (s0 >= 0 && s1 > s0 && s1 < fine) blank(s0, s1 + "/*CATALOGO-END*/".length);
  }
  blank(pos, html.length);
  return out.join("");
}
/** Percorre il JavaScript src[i0,fine) e cancella (blank) commenti e regex. */
function lessico(src, i0, fine, blank) {
  let i = i0, prev = "", prevWord = "";
  const REGEX_DOPO = "(,=:[!&|?{};+-*%<>~^";
  const stringa = (q) => { i++; while (i < fine && src[i] !== q) i += src[i] === "\\" ? 2 : 1; i++; };
  const modello = () => { i++; while (i < fine) { const c = src[i]; if (c === "\\") { i += 2; continue; } if (c === "`") { i++; return; } if (c === "$" && src[i + 1] === "{") { i += 2; codice(true); i++; continue; } i++; } };
  function codice(inTpl) {
    let depth = 0;
    while (i < fine) {
      const c = src[i];
      if (c === "/" && src[i + 1] === "/") { let j = src.indexOf("\n", i); if (j < 0 || j > fine) j = fine; blank(i, j); i = j; continue; }
      if (c === "/" && src[i + 1] === "*") { let j = src.indexOf("*/", i + 2); j = j < 0 || j > fine ? fine : j + 2; blank(i, j); i = j; continue; }
      if (c === '"' || c === "'") { stringa(c); prev = '"'; prevWord = ""; continue; }
      if (c === "`") { modello(); prev = "`"; prevWord = ""; continue; }
      if (c === "/") {
        if (prev === "" || REGEX_DOPO.includes(prev) || /^(return|typeof|case|in|of|void|delete)$/.test(prevWord)) {
          const a = i; i++; let cls = false;
          while (i < fine && src[i] !== "\n") { if (src[i] === "\\") { i += 2; continue; } if (src[i] === "[") cls = true; else if (src[i] === "]") cls = false; else if (src[i] === "/" && !cls) break; i++; }
          i++; while (i < fine && /[a-z]/i.test(src[i])) i++;
          blank(a, i); prev = "/"; prevWord = ""; prev = ")"; continue;
        }
        prev = "/"; prevWord = ""; i++; continue;
      }
      if (inTpl) { if (c === "{") depth++; else if (c === "}") { if (depth === 0) return; depth--; } }
      if (/\s/.test(c)) { i++; continue; }
      if (/[\w$]/.test(c)) { let j = i; while (j < fine && /[\w$]/.test(src[j])) j++; prevWord = src.slice(i, j); prev = "a"; i = j; continue; }
      prev = c; prevWord = ""; i++;
    }
  }
  codice(false);
}

/** Come maschera(), ma con anche il contenuto di stringhe e modelli bianco (le interpolazioni ${…} restano codice): serve a trovare le chiamate vere. */
function soloCodice(m) {
  const out = m.split(""), n = m.length;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== "\n") out[k] = " "; };
  let i = 0;
  const tpl = () => { i++; let a = i; while (i < n) { const c = m[i]; if (c === "\\") { i += 2; continue; } if (c === "`") { blank(a, i); i++; return; } if (c === "$" && m[i + 1] === "{") { blank(a, i); i += 2; cod(true); i++; a = i; continue; } i++; } blank(a, n); };
  function cod(inTpl) {
    let d = 0;
    while (i < n) {
      const c = m[i];
      if (c === '"' || c === "'") { const a = i + 1; i++; while (i < n && m[i] !== c) i += m[i] === "\\" ? 2 : 1; blank(a, i); i++; continue; }
      if (c === "`") { tpl(); continue; }
      if (inTpl) { if (c === "{") d++; else if (c === "}") { if (d === 0) return; d--; } }
      i++;
    }
  }
  cod(false);
  return out.join("");
}
/** Salta un letterale (stringa o modello) che inizia a s[i]; restituisce l'indice dopo la chiusura. */
function saltaLetterale(s, i) {
  const q = s[i];
  if (q === '"' || q === "'") { i++; while (i < s.length && s[i] !== q) i += s[i] === "\\" ? 2 : 1; return i + 1; }
  i++;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") { i += 2; continue; }
    if (c === "`") return i + 1;
    if (c === "$" && s[i + 1] === "{") { i = saltaBilanciato(s, i + 1); continue; }
    i++;
  }
  return i;
}
/** s[i] e' ( [ o {: restituisce l'indice dopo il simbolo che lo chiude. */
function saltaBilanciato(s, i) {
  let d = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { i = saltaLetterale(s, i); continue; }
    if (c === "(" || c === "[" || c === "{") d++;
    else if (c === ")" || c === "]" || c === "}") { d--; if (d === 0) return i + 1; }
    i++;
  }
  return i;
}
/** Argomenti di una chiamata: s[open] e' "(". Restituisce [{s, e}] (indici assoluti, spazi esclusi). */
function argomenti(s, open) {
  const args = []; let i = open + 1, ini = i, d = 0;
  const chiudi = (e) => { let a = ini, b = e; while (a < b && /\s/.test(s[a])) a++; while (b > a && /\s/.test(s[b - 1])) b--; if (b > a || args.length) args.push({ s: a, e: b }); };
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { i = saltaLetterale(s, i); continue; }
    if (c === "(" || c === "[" || c === "{") d++;
    else if (c === ")" || c === "]" || c === "}") { if (d === 0) { chiudi(i); return args; } d--; }
    else if (c === "," && d === 0) { chiudi(i); ini = i + 1; }
    i++;
  }
  return args;
}
/** Se s[a,b) e' una concatenazione di soli letterali costanti, il testo; altrimenti null. */
function testoStatico(s, a, b) {
  let out = "", i = a;
  while (i < b) {
    while (i < b && /\s/.test(s[i])) i++;
    if (i >= b) break;
    const c = s[i];
    if (c !== '"' && c !== "'" && c !== "`") return null;
    const f = saltaLetterale(s, i); if (f > b) return null;
    const corpo = s.slice(i + 1, f - 1);
    if (c === "`" && corpo.includes("${")) return null;
    out += decodifica(corpo); i = f;
    while (i < b && /\s/.test(s[i])) i++;
    if (i < b) { if (s[i] !== "+") return null; i++; }
    else break;
  }
  return out;
}
const rigaDi = (s, off) => { let n = 1; for (let i = 0; i < off && i < s.length; i++) if (s.charCodeAt(i) === 10) n++; return n; };

// ------------------------------------------------------------------ (a) T(...), Tn(...) e K(...)
/** { chiavi: [...], dinamiche: [{riga, testo}] }: i letterali di T, Tn e K (K = marcatore d'identita' per i testi nelle costanti) nel codice di index.html. */
function chiaviETdinamiche(html) {
  const m = maschera(html), cod = soloCodice(m), chiavi = [], dinamiche = [];
  const re = /(?<![\w$.])(Tn|T|K)\s*\(/g; let x;
  while ((x = re.exec(cod))) {
    const open = x.index + x[0].length - 1;
    if (/function\s*$/.test(m.slice(Math.max(0, x.index - 12), x.index))) continue;
    const args = argomenti(m, open), quali = x[1] === "Tn" ? [1, 2] : [0]; // K("...") = testo in una costante, tradotto con T(x) quando si disegna
    for (const i of quali) {
      if (!args[i]) continue;
      const t = testoStatico(m, args[i].s, args[i].e);
      if (t === null) dinamiche.push({ riga: rigaDi(m, args[i].s), testo: m.slice(args[i].s, args[i].e).replace(/\s+/g, " ").slice(0, 80) });
      else chiavi.push(t);
    }
  }
  return { chiavi: uniciOrdinati(chiavi), dinamiche };
}
const chiaviStatiche = (html) => chiaviETdinamiche(html).chiavi;

// ------------------------------------------------------------------ (b) Java
function togliCommentiJava(src) {
  let out = "", i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1; out += src.slice(i, j + 1); i = j + 1; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { const j = src.indexOf("*/", i + 2); i = j < 0 ? src.length : j + 2; continue; }
    out += c; i++;
  }
  return out;
}
function decodificaJava(s) {
  // dentro il JavaScript passato a evaluateJavascript: \' o \\' (Java) sono un apostrofo, \" una virgoletta
  return s.replace(/\\+(['"])/g, "$1").replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
}
/** Testi italiani dei toast in un sorgente Java: window.toast('…') e importFailed("…"). */
function toastJava(src) {
  const t = togliCommentiJava(src), out = [];
  let m;
  const r1 = /window\.toast\(\s*'((?:\\+'|[^'])*)'\s*\)/g; while ((m = r1.exec(t))) out.push(decodificaJava(m[1]));
  const r2 = /importFailed\(\s*"((?:\\.|[^"\\])*)"\s*\)/g; while ((m = r2.exec(t))) out.push(decodificaJava(m[1]));
  return uniciOrdinati(out);
}
function elencaJava(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) out.push(...elencaJava(p)); else if (e.name.endsWith(".java")) out.push(p); }
  return out.sort();
}
function toastDaCartella(dir) { return uniciOrdinati(elencaJava(dir).flatMap((f) => toastJava(fs.readFileSync(f, "utf8")))); }

// ------------------------------------------------------------------ non avvolti
const MARCHI = new Set(["Remabo", "WhatsApp", "SMS", "CHF", "Face ID", "Touch ID", "Face/Touch ID", "TWINT", "Twint", "iCloud", "Excel", "CSV", "PIN", "Google Drive", "Android", "iPhone"]);
/** Sembra un testo italiano da tradurre: contiene lettere e (uno spazio, una lettera accentata o una parola con la maiuscola iniziale). */
function sembraItaliano(t) {
  t = t.trim();
  if (!/[A-Za-zÀ-ÿ]{2}/.test(t) || MARCHI.has(t) || /^(https?:|sms:|mailto:|tel:|#|\.|\/)/.test(t) || /^[\w.-]+\.(png|svg|mp4|json|csv|js|css)$/.test(t)) return false;
  return /\s/.test(t) || /[àèéìòùÀÈÉÌÒÙ]/.test(t) || /^[A-ZÀ-Ý][a-zà-ÿ]+/.test(t);
}
const senzaInterpolazioni = (corpo) => { let out = "", i = 0; while (i < corpo.length) { if (corpo[i] === "$" && corpo[i + 1] === "{") { i = saltaBilanciato(corpo, i + 1); continue; } out += corpo[i]; i++; } return out; };
/** I letterali di s[a,b) che non sono dentro una chiamata (T(...), f(...)) ne' dentro [..]/{..}: [{off, testo, modello}] */
function letteraliSuperficiali(s, a, b) {
  const out = []; let i = a;
  while (i < b) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { const f = saltaLetterale(s, i); out.push({ off: i, testo: c === "`" ? senzaInterpolazioni(s.slice(i + 1, f - 1)) : decodifica(s.slice(i + 1, f - 1)), modello: c === "`" }); i = f; continue; }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < b && /[\w$]/.test(s[j])) j++; let k = j; while (k < b && /\s/.test(s[k])) k++; i = s[k] === "(" ? saltaBilanciato(s, k) : j; continue; }
    if (c === "[" || c === "{") { i = saltaBilanciato(s, i); continue; }
    i++;
  }
  return out.filter((x) => x.off < b);
}
/** Fine di un'espressione assegnata (fino a ; , o chiusura non aperta, o a capo a livello 0). */
function fineEspressione(s, i) {
  let d = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") { i = saltaLetterale(s, i); continue; }
    if (c === "(" || c === "[" || c === "{") d++;
    else if (c === ")" || c === "]" || c === "}") { if (d === 0) return i; d--; }
    else if (d === 0 && (c === ";" || c === "," || c === "\n")) return i;
    i++;
  }
  return i;
}
/** Testi (con riga) da controllare in un frammento di markup: contenuto dei nodi di testo e valori di placeholder/aria-label/title/alt. */
function testiMarkup(frag) {
  const out = [];
  for (const m of frag.matchAll(/\b(?:placeholder|aria-label|title|alt)\s*=\s*"([^"]*)"|\b(?:placeholder|aria-label|title|alt)\s*=\s*'([^']*)'/g)) out.push({ off: m.index, testo: m[1] ?? m[2] });
  const senzaTag = frag.replace(/<[^>]*>/g, (t) => "\u0001".repeat(t.length));
  for (const m of senzaTag.matchAll(/[^\u0001]+/g)) { const t = frag.slice(m.index, m.index + m[0].length); if (t.trim()) out.push({ off: m.index + t.search(/\S/), testo: t.trim().replace(/&nbsp;/g, " ").replace(/&amp;/g, "&") }); }
  return out;
}
/** Il primo letterale di ogni sotto-array di s[a,b) (i pulsanti di emptyState: [["Testo", fn, ghost], ...]): [{off, testo}]. */
function letteraliTestaDiRiga(s, a, b) {
  const out = []; let i = a;
  while (i < b) {
    const c = s[i];
    if (c === "[") { let j = i + 1; while (j < b && /\s/.test(s[j])) j++; if (s[j] === '"' || s[j] === "'") { const f = saltaLetterale(s, j); out.push({ off: j, testo: decodifica(s.slice(j + 1, f - 1)) }); } i++; continue; }
    if (c === '"' || c === "'" || c === "`") { i = saltaLetterale(s, i); continue; }
    i++;
  }
  return out;
}
/** Una frase che sembra italiano da tradurre (non un nome di classe, un colore, un selettore o un identificatore): piu' severa di sembraItaliano per le stringhe fuori dai contesti noti. */
function sospetta(t) {
  t = t.trim();
  if (!sembraItaliano(t)) return false;
  if (/[#=\[\]]|^[a-z-]+\(|\d%|\bpx\b/.test(t)) return false; // selettori, colori, valori CSS
  if (/\s/.test(t) && !/^[A-ZÀ-Ý]/.test(t) && !/[àèéìòù'’]/.test(t)) return false; // "row grow", "badge mid", "in link": nomi di classe
  return true;
}
/** Intervallo [da, a) del contenuto del primo <script> senza src nel testo. */
function regioneScript(html) { const a = html.search(/<script>/i); if (a < 0) return [0, html.length]; const b = html.indexOf("</script", a); return [a + 8, b < 0 ? html.length : b]; }
/** Tutti i letterali del codice in [da, a) che non sono il testo di una chiamata T(...)/Tn(...)/K(...): [{off, testo, markup}] (i modelli senza le interpolazioni). */
function letteraliOvunque(m, cod, [da, a]) {
  const dentro = []; // intervalli degli argomenti-testo di T/Tn/K: gia' avvolti
  { const re = /(?<![\w$.])(Tn|T|K)\s*\(/g; let x; while ((x = re.exec(cod))) { const open = x.index + x[0].length - 1, args = argomenti(m, open); for (const i of x[1] === "Tn" ? [1, 2] : [0]) if (args[i]) dentro.push([args[i].s, args[i].e]); } }
  const out = []; let i = da;
  const lett = () => {
    const c = m[i];
    if (c === '"' || c === "'") { const f = saltaLetterale(m, i); out.push({ off: i, fine: f, testo: decodifica(m.slice(i + 1, f - 1)) }); i = f; return; }
    if (c === "`") { // modello: la parte fissa e, ricorsivamente, i letterali dentro ${...}
      const ini = i; let j = i + 1, pezzi = "", cur = j;
      while (j < a) { const d = m[j]; if (d === "\\") { j += 2; continue; } if (d === "`") break; if (d === "$" && m[j + 1] === "{") { pezzi += decodifica(m.slice(cur, j)); const f = saltaBilanciato(m, j + 1); const sv = i; i = j + 2; const fine = f - 1; while (i < fine) { if (m[i] === '"' || m[i] === "'" || m[i] === "`") lett(); else i++; } i = sv; j = f; cur = j; continue; } j++; }
      pezzi += decodifica(m.slice(cur, j)); out.push({ off: ini, fine: j + 1, testo: pezzi, modello: true }); i = j + 1; return;
    }
    i++;
  };
  while (i < a) lett();
  return out.filter((l) => !dentro.some(([s0, e0]) => l.off >= s0 && l.off < e0)).map((l) => ({ off: l.off, testo: l.testo, markup: l.modello || /</.test(l.testo) }));
}
/** I letterali italiani non avvolti in T(...): [{riga, contesto, testo}] ordinati per riga. */
function nonAvvolti(html) {
  const m = maschera(html), cod = soloCodice(m), trovati = [];
  const aggiungi = (off, contesto, testo) => { if (sembraItaliano(testo)) trovati.push({ riga: rigaDi(html, off), contesto, testo: testo.trim(), off }); };
  const daEspressione = (a, b, contesto) => { for (const l of letteraliSuperficiali(m, a, b)) aggiungi(l.off, contesto, l.testo); };
  const daMarkupInEspressione = (a, b, contesto) => { for (const l of letteraliSuperficiali(m, a, b)) for (const t of testiMarkup(l.testo)) aggiungi(l.off, contesto, t.testo); };
  let x;
  // el(tag, classe, TESTO)
  const rEl = /(?<![\w$.])el\s*\(/g;
  while ((x = rEl.exec(cod))) { const args = argomenti(m, x.index + x[0].length - 1); if (args[2]) daEspressione(args[2].s, args[2].e, "el"); }
  // toast(MESSAGGIO)
  const rToast = /(?<![\w$])toast\s*\(/g;
  while ((x = rToast.exec(cod))) { const args = argomenti(m, x.index + x[0].length - 1); if (args[0]) daEspressione(args[0].s, args[0].e, "toast"); }
  // setAttribute("aria-label" | "placeholder" | "title", TESTO)
  const rSet = /\.setAttribute\s*\(\s*["'](aria-label|placeholder|title)["']\s*,/g;
  while ((x = rSet.exec(m))) { const open = m.indexOf("(", x.index), args = argomenti(m, open); if (args[1]) daEspressione(args[1].s, args[1].e, x[1]); }
  // .placeholder = / .title = / .textContent = / .ariaLabel =  e  ariaLabel: / placeholder: (oggetti)
  const rAss = /\.(placeholder|title|textContent|ariaLabel|innerHTML|outerHTML)\s*=(?!=)/g;
  while ((x = rAss.exec(cod))) { const a = x.index + x[0].length; (x[1].endsWith("HTML") ? daMarkupInEspressione : daEspressione)(a, fineEspressione(m, a), x[1]); }
  const rOgg = /(?<![\w$.])(ariaLabel|placeholder)\s*:/g;
  while ((x = rOgg.exec(cod))) { const a = x.index + x[0].length; daEspressione(a, fineEspressione(m, a), x[1]); }
  // insertAdjacentHTML(pos, MARKUP)
  const rIns = /\.insertAdjacentHTML\s*\(/g;
  while ((x = rIns.exec(cod))) { const args = argomenti(m, x.index + x[0].length - 1); if (args[1]) daMarkupInEspressione(args[1].s, args[1].e, "insertAdjacentHTML"); }
  // setTop(TITOLO), emptyState(v, TITOLO, TESTO, [[ETICHETTA, fn], ...]), topBtn(testo, fn, grande, ETICHETTA), openSheet(TITOLO, build, onSave, ETICHETTA), confirm/alert/prompt(TESTO)
  const contestoArg = (re, nome, quali) => { let y; while ((y = re.exec(cod))) { const args = argomenti(m, y.index + y[0].length - 1); for (const i of quali) if (args[i]) daEspressione(args[i].s, args[i].e, nome); } };
  contestoArg(/(?<![\w$.])setTop\s*\(/g, "setTop", [0]);
  contestoArg(/(?<![\w$.])emptyState\s*\(/g, "emptyState", [1, 2]);
  contestoArg(/(?<![\w$.])topBtn\s*\(/g, "topBtn", [3]);
  contestoArg(/(?<![\w$.])openSheet\s*\(/g, "openSheet", [0, 3]);
  contestoArg(/(?<![\w$.])(?:window\.)?(?:confirm|alert|prompt)\s*\(/g, "confirm/alert/prompt", [0]);
  { const re = /(?<![\w$.])emptyState\s*\(/g; while ((x = re.exec(cod))) { const args = argomenti(m, x.index + x[0].length - 1); if (args[3]) for (const l of letteraliTestaDiRiga(m, args[3].s, args[3].e)) aggiungi(l.off, "emptyState", l.testo); } }
  // qualsiasi altra stringa del codice che sembra una frase italiana (rete di sicurezza: testi passati a funzioni, in array, in oggetti...)
  for (const l of letteraliOvunque(m, cod, regioneScript(html))) { if (l.markup) { for (const t of testiMarkup(l.testo)) if (sospetta(t.testo)) aggiungi(l.off, "stringa", t.testo); } else if (sospetta(l.testo)) aggiungi(l.off, "stringa", l.testo); }
  // HTML fisso: fuori da <script> e <style>
  const fisso = html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, (t) => t.replace(/[^\n]/g, " ")).replace(/<!--[\s\S]*?-->/g, (t) => t.replace(/[^\n]/g, " "));
  const body = fisso.search(/<body\b/i);
  if (body >= 0) for (const t of testiMarkup(fisso.slice(body))) aggiungi(body + t.off, "html", t.testo);
  trovati.sort((a, b) => a.off - b.off);
  const visti = new Set();
  return trovati.filter((t) => { const k = t.riga + "|" + t.testo; if (visti.has(k)) return false; visti.add(k); return true; }).map(({ riga, contesto, testo }) => ({ riga, contesto, testo }));
}

// ------------------------------------------------------------------ (c) visita completa
async function chiaviDaVisita() {
  let L;
  try { L = require("../test/funzionali/lib.js"); }
  catch (e) {
    try { process.env.NODE_PATH = require("child_process").execSync("npm root -g", { encoding: "utf8" }).trim(); require("module").Module._initPaths(); L = require("../test/funzionali/lib.js"); }
    catch (e2) { throw new Error("Playwright non trovato: esegui con NODE_PATH=$(npm root -g) oppure ESTRAI_SENZA_VISITA=1 per saltare la visita (" + e2.message + ")"); }
  }
  const { visita } = require("../test/lingue/visita.js");
  const { srv, url } = await L.serve(); const b = await L.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage(); const errori = [];
    page.on("pageerror", (e) => errori.push(e.message));
    await page.addInitScript(() => { window.__chiavi = new Set(); });
    await page.clock.install({ time: new Date("2026-06-15T10:00:00") });
    await page.goto(url);
    await visita(page);
    if (errori.length) console.error("ATTENZIONE  errori JS durante la visita: " + errori.join(" | "));
    const v = page.__visita || { fatti: [], saltati: [] };
    console.log(`Visita: ${v.fatti.length} passi eseguiti, ${v.saltati.length} saltati`);
    return await page.evaluate(() => [...window.__chiavi]);
  } finally { await b.close(); srv.close(); }
}

// ------------------------------------------------------------------ riga di comando
async function main() {
  const INDEX = process.env.INDEX_HTML ? path.resolve(process.env.INDEX_HTML) : path.join(ROOT, "index.html");
  const OUT = process.env.LINGUE_DIR ? path.resolve(process.env.LINGUE_DIR) : __dirname;
  const JAVA = process.env.ANDROID_SRC ? path.resolve(process.env.ANDROID_SRC) : path.join(ROOT, "android", "progetto", "src");
  const html = fs.readFileSync(INDEX, "utf8");
  const { chiavi: ct, dinamiche } = chiaviETdinamiche(html);
  const cj = toastDaCartella(JAVA);
  let cv = [];
  if (process.env.ESTRAI_SENZA_VISITA) console.log("Visita completa saltata (ESTRAI_SENZA_VISITA)");
  else cv = await chiaviDaVisita();
  const tutte = uniciOrdinati([...ct, ...cj, ...cv]);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "fonte-it.json"), JSON.stringify(tutte, null, 1) + "\n");
  const na = nonAvvolti(html);
  const righe = na.map((x) => `riga ${String(x.riga).padStart(5)}  ${x.contesto.padEnd(20)} ${JSON.stringify(x.testo)}`);
  fs.writeFileSync(path.join(OUT, "non-avvolti.txt"), `# ${na.length} testi italiani non avvolti in T(...) (riga di ${path.basename(INDEX)}, contesto, testo)\n` + righe.join("\n") + (righe.length ? "\n" : ""));
  console.log(`Chiavi: ${tutte.length} (T/Tn in ${path.basename(INDEX)}: ${ct.length}, toast Java: ${cj.length}, visita: ${cv.length}) -> fonte-it.json`);
  if (dinamiche.length) console.error(`ATTENZIONE  ${dinamiche.length} chiamate T/Tn con testo non letterale (non estraibili in modo statico):\n` + dinamiche.map((d) => `  riga ${d.riga}: ${d.testo}`).join("\n"));
  console.log(`Non avvolti: ${na.length} testi italiani non avvolti in T(...) -> non-avvolti.txt`);
}

if (require.main === module) main().catch((e) => { console.error("ERRORE  " + (e && e.stack || e)); process.exit(1); });
module.exports = { chiaviStatiche, chiaviETdinamiche, toastJava, toastDaCartella, nonAvvolti, maschera, sembraItaliano };
