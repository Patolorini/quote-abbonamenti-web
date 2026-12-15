// Prove degli strumenti delle lingue: lingue/controlla.js, lingue/inserisci.js, lingue/estrai.js (+ test/lingue/visita.js).
// Uso: NODE_PATH=$(npm root -g) node test/lingue/02-strumenti.js   (Playwright serve solo per la visita completa, in fondo)
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../..");
const LING = path.join(ROOT, "lingue");
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); } else { fail++; console.log("FAIL  " + name + (extra !== undefined ? "   -> " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : "")); }
}
const eq = (name, a, b) => check(name, JSON.stringify(a) === JSON.stringify(b), `atteso ${JSON.stringify(b)}, ottenuto ${JSON.stringify(a)}`);

const tmps = [];
const mk = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "lingue-")); tmps.push(d); return d; };
const wj = (d, f, o) => fs.writeFileSync(path.join(d, f), JSON.stringify(o, null, 1));
const run = (script, env, args = []) => { const r = spawnSync(process.execPath, [path.join(LING, script), ...args], { env: { ...process.env, ...env }, encoding: "utf8" }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };

/** Cartella di prova pulita: 4 chiavi, 4 lingue tradotte, "Remabo" resta uguale (e' in uguali.json). */
const FONTE = ["Annulla", "Salva {0} qui", "{0} persona", "{0} persone", "Remabo"];
function fixture(mod = {}) {
  const d = mk();
  const base = {
    en: { "Annulla": "Cancel", "Salva {0} qui": "Save {0} here", "{0} persona": "{0} person", "{0} persone": "{0} people", "Remabo": "Remabo" },
    de: { "Annulla": "Abbrechen", "Salva {0} qui": "{0} hier speichern", "{0} persona": "{0} Person", "{0} persone": "{0} Personen", "Remabo": "Remabo" },
    fr: { "Annulla": "Annuler", "Salva {0} qui": "Enregistrer {0} ici", "{0} persona": "{0} personne", "{0} persone": "{0} personnes", "Remabo": "Remabo" },
    es: { "Annulla": "Cancelar", "Salva {0} qui": "Guardar {0} aqui", "{0} persona": "{0} individuo", "{0} persone": "{0} personas", "Remabo": "Remabo" },
  };
  wj(d, "fonte-it.json", mod.fonte || FONTE);
  for (const l of ["en", "de", "fr", "es"]) { const o = { ...base[l], ...((mod.set || {})[l] || {}) }; for (const k of (mod.del || {})[l] || []) delete o[k]; if (!(mod.noFile || []).includes(l)) wj(d, l + ".json", o); }
  if (mod.uguali !== null) wj(d, "uguali.json", mod.uguali || ["Remabo"]);
  return d;
}
const ctl = (d, args = []) => run("controlla.js", { LINGUE_DIR: d }, args);

(async () => {
  // ---------------- controlla.js
  let r = ctl(fixture());
  check("controlla: cartella pulita -> exit 0", r.code === 0, r);
  r = ctl(fixture({ set: { en: { "Salva {0} qui": "Save {1} here" } } }));
  check("controlla: segnaposto diverso -> exit 1", r.code === 1 && /Salva \{0\} qui/.test(r.out) && /segnapost/i.test(r.out), r);
  r = ctl(fixture({ set: { fr: { "Salva {0} qui": "Enregistrer ici" } } }));
  check("controlla: segnaposto mancante -> exit 1", r.code === 1, r);
  r = ctl(fixture({ set: { es: { "Salva {0} qui": "Guardar {0} {0} aqui" } } }));
  check("controlla: stesso segnaposto ripetuto non e' un errore", r.code === 0, r);
  { // Tn(n, "1 promemoria", "{0} promemoria"): il singolare e' un testo senza segnaposto, il plurale ha {0}
    const F = [...FONTE, "1 promemoria", "{0} promemoria"];
    const T = (x) => ({ "1 promemoria": x[0], "{0} promemoria": x[1] });
    r = ctl(fixture({ fonte: F, set: { en: T(["1 reminder", "{0} reminders"]), de: T(["1 Erinnerung", "{0} Erinnerungen"]), fr: T(["1 rappel", "{0} rappels"]), es: T(["1 recordatorio", "{0} recordatorios"]) } }));
    check("controlla: chiave 'one' senza segnaposto ('1 promemoria') con traduzione senza segnaposto -> exit 0", r.code === 0, r);
    r = ctl(fixture({ fonte: F, set: { en: T(["{0} reminder", "{0} reminders"]), de: T(["1 Erinnerung", "{0} Erinnerungen"]), fr: T(["1 rappel", "{0} rappels"]), es: T(["1 recordatorio", "{0} recordatorios"]) } }));
    check("controlla: '1 promemoria' tradotto con {0} (segnaposto che l'italiano non ha) -> exit 1", r.code === 1 && /1 promemoria/.test(r.out) && /segnapost/i.test(r.out), r);
    r = ctl(fixture({ fonte: F, set: { en: T(["1 reminder", "reminders"]), de: T(["1 Erinnerung", "{0} Erinnerungen"]), fr: T(["1 rappel", "{0} rappels"]), es: T(["1 recordatorio", "{0} recordatorios"]) } }));
    check("controlla: '{0} promemoria' tradotto senza {0} -> exit 1", r.code === 1 && /\{0\} promemoria/.test(r.out), r);
    const ks = require(path.join(LING, "estrai.js")).chiaviStatiche('<script>const x = Tn(n, "1 promemoria", "{0} promemoria");</script>');
    eq("estrai: Tn con il singolare senza segnaposto da' due chiavi distinte", ks, ["1 promemoria", "{0} promemoria"].sort());
  }
  r = ctl(fixture({ set: { de: { "Annulla": "Straße" } } }));
  check("controlla: \"Straße\" in de -> exit 1", r.code === 1 && /ß/.test(r.out), r);
  r = ctl(fixture({ set: { fr: { "Annulla": "Straße" } } }));
  check("controlla: la ß fuori dal tedesco non e' regola", r.code === 0, r);
  r = ctl(fixture({ del: { fr: ["Annulla"] } }));
  check("controlla: chiave mancante -> exit 1", r.code === 1 && /manca/i.test(r.out) && /Annulla/.test(r.out), r);
  r = ctl(fixture({ set: { es: { "Chiave in piu": "Clave extra" } } }));
  check("controlla: chiave in piu -> exit 1", r.code === 1 && /in più|in piu|extra/i.test(r.out) && /Chiave in piu/.test(r.out), r);
  r = ctl(fixture({ set: { en: { "Annulla": "" } } }));
  check("controlla: valore vuoto -> exit 1", r.code === 1 && /vuoto/i.test(r.out), r);
  r = ctl(fixture({ set: { en: { "Annulla": "   " } } }));
  check("controlla: valore di soli spazi -> exit 1", r.code === 1, r);
  r = ctl(fixture({ set: { de: { "Annulla": "Annulla" } } }));
  check("controlla: uguale all'italiano senza uguali.json -> exit 1", r.code === 1 && /uguale/i.test(r.out), r);
  r = ctl(fixture({ set: { de: { "Annulla": "Annulla" } }, uguali: ["Remabo", "Annulla"] }));
  check("controlla: uguale all'italiano ma in uguali.json -> exit 0", r.code === 0, r);
  r = ctl(fixture({ uguali: null, set: { en: { "Remabo": "Remabo" } } }));
  check("controlla: uguali.json assente = vuoto (Remabo uguale -> exit 1)", r.code === 1, r);
  r = ctl(fixture({ uguali: null, set: { en: { "Remabo": "Remabo!" }, de: { "Remabo": "Remabo!" }, fr: { "Remabo": "Remabo!" }, es: { "Remabo": "Remabo!" } } }));
  check("controlla: uguali.json assente e nessun valore uguale -> exit 0", r.code === 0, r);
  r = ctl(fixture({ noFile: ["fr"] }));
  check("controlla: lingua con json mancante -> exit 1", r.code === 1 && /fr\.json/.test(r.out), r);
  r = ctl(fixture({ noFile: ["fr"] }), ["en", "de"]);
  check("controlla: argomenti limitano le lingue controllate (json di fr non serve)", r.code === 0, r);
  r = ctl(fixture({ set: { de: { "Annulla": "Straße" } } }), ["en"]);
  check("controlla: errore in una lingua non richiesta -> exit 0", r.code === 0, r);
  r = ctl(fixture({ noFile: ["de"] }), ["de"]);
  check("controlla: lingua richiesta senza json -> exit 1", r.code === 1, r);
  r = ctl(fixture(), ["xx"]);
  check("controlla: lingua sconosciuta -> exit 1", r.code === 1, r);
  { const d = fixture(); fs.writeFileSync(path.join(d, "en.json"), "{non json"); r = ctl(d, ["en"]); check("controlla: json non valido -> exit 1", r.code === 1, r); }
  { const d = fixture({ set: { en: { "Salva {0} qui": "Save {1} here" }, de: { "Annulla": "Straße" } } }); r = ctl(d);
    check("controlla: piu errori in lingue diverse sono tutti riportati", r.code === 1 && /en/.test(r.out) && /de/.test(r.out) && /Straße/.test(r.out) && /Save/.test(r.out) || (r.code === 1 && (r.out.match(/\ben\b/g) || []).length >= 1 && (r.out.match(/\bde\b/g) || []).length >= 1), r); }
  { const d = fixture(); wj(d, "fonte-it.json", []); r = ctl(d); check("controlla: senza chiavi di fonte tutto cio' che c'e' e' in piu -> exit 1", r.code === 1, r); }

  { // tag HTML e caratteri < > & (le chiavi con <b> finiscono in innerHTML, le altre in textContent)
    const KB = "A {0} il {1} è <b>{2}</b>.", KC = "Tocca <b>Condividi</b> e poi <b>Aggiungi</b>.", KP = "Solo testo {0}", KA = "Tom & Jerry {0}", KM = "a < b {0}";
    const F = [...FONTE, KB, KC, KP];
    const T = (ben, bc, bp) => ({ "A {0} il {1} è <b>{2}</b>.": ben, "Tocca <b>Condividi</b> e poi <b>Aggiungi</b>.": bc, "Solo testo {0}": bp });
    const OK = ["On {0} the {1} is <b>{2}</b>.", "Tap <b>Share</b> then <b>Add</b>.", "Only text {0}"];
    const tutte = (x) => ({ en: x, de: x, fr: x, es: x });
    const prova = (nome, i, val, atteso, re) => {
      const o = [...OK]; o[i] = val; const rr = ctl(fixture({ fonte: F, set: tutte(T(...o)) }));
      check(`controlla tag: ${nome} -> ${atteso ? "exit 1" : "exit 0"}`, atteso ? rr.code === 1 && (!re || re.test(rr.out)) : rr.code === 0, rr);
    };
    prova("stessa sequenza di tag dell'italiano", 0, "On {0} the {1} is <b>{2}</b>.", false);
    prova("tag in posizioni diverse ma stessa sequenza", 1, "<b>Share</b> and then <b>Add</b>, tap.", false);
    prova("tag maiuscoli e spazi interni equivalenti", 0, "On {0} the {1} is <B >{2}</b >.", false);
    prova("tag mancante (<b> e </b> assenti)", 0, "On {0} the {1} is {2}.", true, /tag/i);
    prova("tag mancante (uno dei due <b>)", 1, "Tap <b>Share</b> then Add.", true, /tag/i);
    prova("tag in piu", 1, "Tap <b>Share</b> then <b>Add</b> <b>now</b>.", true, /tag/i);
    prova("tag non chiuso", 0, "On {0} the {1} is <b>{2}.", true, /tag/i);
    prova("tag di chiusura mancante in fondo", 1, "Tap <b>Share</b> then <b>Add.", true, /tag/i);
    prova("tag in ordine diverso (</b> prima di <b>)", 0, "On {0} the {1} is </b>{2}<b>.", true, /tag/i);
    prova("tag diverso (<i> al posto di <b>)", 0, "On {0} the {1} is <i>{2}</i>.", true, /tag/i);
    prova("chiave italiana senza tag e traduzione con <b>", 2, "Only <b>text</b> {0}", true, /tag/i);
    prova("<script> in una chiave senza tag", 2, "Only <script>alert(1)</script> {0}", true);
    prova("<script> in una chiave con tag", 0, "On {0} the {1} is <b>{2}</b><script>x</script>.", true);
    prova("& isolato dove l'italiano non ne ha", 2, "Tom & Jerry {0}", true, /[<>&]/);
    prova("& isolato in una chiave con tag", 0, "On {0} the {1} is <b>{2}</b> & more.", true, /[<>&]/);
    prova("entita' &amp; dove l'italiano non ne ha", 2, "Fish &amp; chips {0}", true, /[<>&]/);
    prova("< isolato (a < b)", 2, "a < b {0}", true, /[<>&]/);
    prova("> isolato", 2, "a > b {0}", true, /[<>&]/);
    prova("< e > che formano un tag non consentito per la chiave", 2, "x <u>{0}</u>", true);
    prova("attributo iniettato nel tag (<b onclick=...>)", 0, "On {0} the {1} is <b onclick=\"x()\">{2}</b>.", true, /[<>&]/);
    // (e) < e & gia' presenti nell'italiano: ammessi solo in pari numero
    const FA = [...FONTE, KA, KM];
    const TA = (a, m) => ({ "Tom & Jerry {0}": a, "a < b {0}": m });
    let rr = ctl(fixture({ fonte: FA, set: tutte(TA("Tim & Jerry {0}", "b < a {0}")) }));
    check("controlla tag: & e < presenti nell'italiano e nella traduzione, stesso numero -> exit 0", rr.code === 0, rr);
    rr = ctl(fixture({ fonte: FA, set: tutte(TA("Tim Jerry {0}", "b < a {0}")) }));
    check("controlla tag: & perso nella traduzione -> exit 1", rr.code === 1 && /[<>&]/.test(rr.out), rr);
    rr = ctl(fixture({ fonte: FA, set: tutte(TA("Tim & Jerry & Co {0}", "b < a {0}")) }));
    check("controlla tag: & in piu rispetto all'italiano -> exit 1", rr.code === 1, rr);
    rr = ctl(fixture({ fonte: FA, set: tutte(TA("Tim & Jerry {0}", "b < a < c {0}")) }));
    check("controlla tag: < in piu rispetto all'italiano -> exit 1", rr.code === 1, rr);
    rr = ctl(fixture({ fonte: FA, set: tutte(TA("Tim & Jerry {0}", "b a {0}")) }));
    check("controlla tag: < perso nella traduzione -> exit 1", rr.code === 1, rr);
    // le funzioni esportate: nessun errore su una traduzione corretta, errori su una rotta
    const { controllaLingua } = require(path.join(LING, "controlla.js"));
    eq("controllaLingua: tag identici -> nessun errore", controllaLingua("en", [KB], new Set(), { [KB]: "On {0} the {1} is <b>{2}</b>." }), []);
    check("controllaLingua: tag mancante -> un errore che cita la chiave", (() => { const e = controllaLingua("en", [KB], new Set(), { [KB]: "On {0} the {1} is {2}." }); return e.length === 1 && e[0].includes("A {0} il {1}"); })());
  }

  // ---------------- inserisci.js
  const HTML = "<!doctype html><html><body>\n<script>\nlet a = 1;\n/*I18N-START*/\nconst I18N = {en:{}, de:{}, fr:{}, es:{}};\n/*I18N-END*/\nlet b = 2;\n</script>\n</body></html>\n";
  const ins = (d, html, extra = {}) => run("inserisci.js", { LINGUE_DIR: d, INDEX_HTML: html, ...extra });
  const blocco = (html) => { const m = /\/\*I18N-START\*\/\n([\s\S]*?)\n\/\*I18N-END\*\//.exec(fs.readFileSync(html, "utf8")); return m && m[1]; };
  const evalI18N = (code) => vm.runInNewContext(code + "\nI18N");
  {
    const d = fixture(), html = path.join(d, "index.html"); fs.writeFileSync(html, HTML);
    r = ins(d, html); check("inserisci: exit 0", r.code === 0, r);
    const a = fs.readFileSync(html), bl = blocco(html);
    check("inserisci: il blocco ha const I18N = {…};", /^const I18N = \{/.test(bl) && /\};$/.test(bl), bl);
    const o = evalI18N(bl);
    eq("inserisci: lingue in ordine en, de, fr, es", Object.keys(o), ["en", "de", "fr", "es"]);
    eq("inserisci: chiavi ordinate", Object.keys(o.en), [...FONTE].sort());
    eq("inserisci: valori", [o.en["Annulla"], o.de["{0} persone"], o.fr["Annulla"], o.es["Annulla"]], ["Cancel", "{0} Personen", "Annuler", "Cancelar"]);
    check("inserisci: una chiave per riga", bl.split("\n").filter((l) => /^\s*"/.test(l)).length === 4 * FONTE.length, bl);
    const outside = fs.readFileSync(html, "utf8").replace(/\/\*I18N-START\*\/[\s\S]*\/\*I18N-END\*\//, "");
    eq("inserisci: il resto del file non cambia", outside, HTML.replace(/\/\*I18N-START\*\/[\s\S]*\/\*I18N-END\*\//, ""));
    r = ins(d, html); const b2 = fs.readFileSync(html);
    check("inserisci: due volte = stessi byte (idempotente)", Buffer.compare(a, b2) === 0 && r.code === 0);
    // l'ordine di scrittura nei json non conta
    const rev = {}; for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(d, "en.json")))).reverse()) rev[k] = JSON.parse(fs.readFileSync(path.join(d, "en.json")))[k];
    wj(d, "en.json", rev); ins(d, html);
    check("inserisci: indipendente dall'ordine delle chiavi nel json", Buffer.compare(a, fs.readFileSync(html)) === 0);
  }
  {
    const d = fixture({ set: { en: { "Annulla": "x</script><b>y", "Salva {0} qui": "a\u2028b\u2029c \"q\" \\ \n fine" } } }), html = path.join(d, "index.html"); fs.writeFileSync(html, HTML);
    r = ins(d, html); const txt = fs.readFileSync(html, "utf8");
    check("inserisci: </script> in un valore e' scritto <\\/script>", r.code === 0 && !/<\/script>[^]*<\/script>/.test(txt) && txt.includes("x<\\/script><b>y") && (txt.match(/<\/script>/g) || []).length === 1, txt);
    const o = evalI18N(blocco(html));
    eq("inserisci: il valore con </script> torna identico quando il blocco viene letto", o.en["Annulla"], "x</script><b>y");
    eq("inserisci: U+2028/2029, virgolette, backslash e a capo sopravvivono", o.en["Salva {0} qui"], "a\u2028b\u2029c \"q\" \\ \n fine");
    check("inserisci: U+2028/2029 non compaiono grezzi nel file", !/[\u2028\u2029]/.test(txt));
    check("inserisci: </ non compare mai grezzo nel blocco", !/<\//.test(blocco(html)));
  }
  {
    const d = fixture({ noFile: ["fr", "es"] }), html = path.join(d, "index.html"); fs.writeFileSync(html, HTML);
    r = ins(d, html); const o = r.code === 0 && evalI18N(blocco(html));
    check("inserisci: json mancante = {}", r.code === 0 && JSON.stringify(o.fr) === "{}" && JSON.stringify(o.es) === "{}" && Object.keys(o.en).length === FONTE.length, r);
  }
  {
    const d = fixture(); for (const l of ["en", "de", "fr", "es"]) fs.unlinkSync(path.join(d, l + ".json"));
    const html = path.join(d, "index.html"); fs.writeFileSync(html, HTML); r = ins(d, html);
    check("inserisci: tutti i json mancanti -> {} per ogni lingua", r.code === 0 && blocco(html) === "const I18N = {en:{}, de:{}, fr:{}, es:{}};", blocco(html));
  }
  {
    const d = fixture(), html = path.join(d, "index.html"); fs.writeFileSync(html, "<script>nessun marcatore</script>"); r = ins(d, html);
    check("inserisci: senza marcatori -> exit 1 e file intatto", r.code === 1 && fs.readFileSync(html, "utf8") === "<script>nessun marcatore</script>", r);
  }
  {
    const d = fixture(); fs.writeFileSync(path.join(d, "de.json"), "[1,2]"); const html = path.join(d, "index.html"); fs.writeFileSync(html, HTML); r = ins(d, html);
    check("inserisci: json che non e' un oggetto -> exit 1 e file intatto", r.code === 1 && fs.readFileSync(html, "utf8") === HTML, r);
  }

  // ---------------- estrai.js (funzioni)
  const E = require(path.join(LING, "estrai.js"));
  const SRC = [
    "<html><body><button>Annulla</button><script>",
    "// commento T(\"Nel commento\")",
    "/* T(\"Nel blocco\") */",
    "const a = T(\"Segna tutto pagato\");",
    "const b = T('Con l\\'apostrofo {0}', n);",
    "const c = T(\"Con \\\"virgolette\\\"\");",
    "const d = Tn(n, \"{0} persona in ritardo\", '{0} persone in ritardo');",
    "const e = T(\"Prima \" + \"e seconda\");",
    "const f = T(`Con backtick`);",
    "const g = someT(\"no1\"); const h = x.T(\"no2\");",
    "const s = \"T('dentro una stringa')\";",
    "const rx = /\"/g; const z = T(\"Dopo la regex\");",
    "const q = T(\"Segna tutto pagato\");",
    "const n1 = T(\"Riga\\ncon a capo\");",
    "const dyn = T(variabile);",
    "const ml = Tn(cond ? 1 : 2,",
    "   \"{0} giorno\",",
    "   \"{0} giorni\");",
    "const nest = el(\"div\", null, T(\"Dentro el {0}\", f(\"x\", 2)));",
    "const t2 = T(`Con ${x} dentro`);",
    "const TABS = [[\"mese\", K(\"Questo mese\")], [\"altro\", K('Con l\\'apostrofo K')]]; const kk = someK(\"no3\"); const k2 = x.K(\"no4\"); const k3 = K(variabile);",
    "</script></body></html>",
  ].join("\n");
  const ks = E.chiaviStatiche(SRC);
  eq("estrai: chiavi statiche (virgolette doppie, singole, apostrofi escape, Tn, concatenazione, backtick, a capo)", ks, [
    "{0} giorni", "{0} giorno", "{0} persona in ritardo", "{0} persone in ritardo", "Con \"virgolette\"", "Con backtick", "Con l'apostrofo {0}",
    "Dentro el {0}", "Dopo la regex", "Prima e seconda", "Riga\ncon a capo", "Segna tutto pagato", "Questo mese", "Con l'apostrofo K"].sort());
  check("estrai: ignora commenti, stringhe, someT/x.T, argomenti non letterali e template con ${}", !ks.some((k) => /commento|blocco|no1|no2|no3|no4|dentro una stringa|variabile|dentro$/.test(k) && !/Dentro el/.test(k)), ks);
  check("estrai: le chiavi sono senza doppioni", new Set(ks).size === ks.length);
  check("estrai: K(\"...\") e' una chiave (testo nelle costanti), someK(...) e x.K(...) no", ks.includes("Questo mese") && ks.includes("Con l'apostrofo K") && !ks.includes("no3") && !ks.includes("no4"), ks);
  { const r = E.chiaviETdinamiche(SRC); check("estrai: K(variabile) e' una chiamata dinamica segnalata come T(variabile)", r.dinamiche.some((d) => d.testo === "variabile") && r.dinamiche.filter((d) => d.testo === "variabile").length === 2, r.dinamiche); }
  eq("estrai: Java, window.toast('…') con apostrofo escape", E.toastJava([
    "js(\"window.toast && window.toast('Link non consentito')\");",
    "js(\"window.toast && window.toast('Nessuna app può aprire l\\'indirizzo')\");",
    "js(\"window.toast && window.toast(\" + JSONObject.quote(message) + \")\");",
    "// js(\"window.toast('Nel commento')\");",
    "importFailed(\"File troppo grande (massimo 10 MB)\");",
  ].join("\n")), ["File troppo grande (massimo 10 MB)", "Link non consentito", "Nessuna app può aprire l'indirizzo"]);
  {
    const d = mk(); fs.mkdirSync(path.join(d, "a/b"), { recursive: true });
    fs.writeFileSync(path.join(d, "a/b/X.java"), "js(\"window.toast('Uno')\");"); fs.writeFileSync(path.join(d, "Y.java"), "js(\"window.toast('Due')\");"); fs.writeFileSync(path.join(d, "Z.txt"), "window.toast('No')");
    eq("estrai: legge i .java in tutte le sottocartelle", E.toastDaCartella(d), ["Due", "Uno"]);
    eq("estrai: cartella Java inesistente -> nessuna chiave", E.toastDaCartella(path.join(d, "nope")), []);
  }
  const NA = [
    "<html><body><button aria-label=\"Chiudi finestra\">Annulla</button><input placeholder=\"Il tuo nome\"><script>",
    "r.append(el(\"span\", \"grow\", \"Dove ricevere i soldi\"));",
    "r.append(el(\"span\", \"grow\", T(\"Gia avvolto\")));",
    "r.append(el(\"div\", \"row\", \"grow\"));",
    "toast(\"Numero salvato\");",
    "toast(T(\"Numero salvato\"));",
    "toast(`Hai ${n} messaggi`);",
    "toast(\"ok\");",
    "i.placeholder = \"Aggiungi numero\";",
    "b.setAttribute(\"aria-label\", \"Mese precedente\");",
    "b.setAttribute(\"aria-label\", T(\"Mese precedente\"));",
    "const o = { ariaLabel: \"Apri il menu\" };",
    "x.textContent = \"Fatto bene\";",
    "x.textContent = T(\"Fatto bene\");",
    "x.textContent = cond ? \"Si, grazie\" : T(\"No\");",
    "x.innerHTML = `<span>Pagato il</span><b>${chf(1)}</b>`;",
    "x.innerHTML = `<b>${chf(1)}</b>`;",
    "// toast(\"Commento in italiano\");",
    "const k = \"Remabo\"; el(\"b\", null, \"CHF\");",
    "</script></body></html>",
  ].join("\n");
  const na = E.nonAvvolti(NA).map((x) => x.testo);
  const want = ["Annulla", "Chiudi finestra", "Il tuo nome", "Dove ricevere i soldi", "Numero salvato", "Hai  messaggi", "Aggiungi numero", "Mese precedente", "Apri il menu", "Fatto bene", "Si, grazie", "Pagato il"];
  eq("estrai: non avvolti (el, toast, placeholder, aria-label, ariaLabel, textContent, innerHTML, HTML statico)", [...na].sort(), [...want].sort());
  { const x = E.nonAvvolti(NA); check("estrai: ogni non-avvolto ha la riga", x.every((y) => Number.isInteger(y.riga) && y.riga >= 1) && x.find((y) => y.testo === "Numero salvato").riga === 5, x.map((y) => y.riga)); }

  {
    // contesti e rete di sicurezza di nonAvvolti (Task 3d): setTop, emptyState (anche i pulsanti), topBtn, openSheet, confirm/alert/prompt, stringhe ovunque
    const NB = [
      "<html><body><script>",
      "setTop(\"Statistiche\"); setTop(T(\"Gia avvolto\"));",
      "emptyState(v, \"Niente qui\", \"Aggiungi un abbonamento: qui vedrai tutto.\", [[\"Prova con dati\", loadSample, true], [T(\"Prova avvolta\"), f]]);",
      "topBtn(\"+\", f, true, \"Nuovo promemoria\");",
      "openSheet(\"Importa backup\", b, s, \"Sostituisci\");",
      "if (confirm(\"Sei sicuro di cancellare?\")) {}",
      "const lista = [\"Mese;Persona;Abbonamento\", \"row grow\", \"sub late one\", \"#app button, #app input\", \"linear-gradient(180deg, #CDEFF8 0%)\", \"Enter\"];",
      "const o = { a: f(\"Frase passata a una funzione.\"), b: [\"Chiaro\", T(\"Scuro\"), K(\"Neutro\")] };",
      "const h = `<div class=\"x\">Testo nel modello</div>`; const q = `${f(\"Dentro l'interpolazione\")}`;",
      "</script></body></html>",
    ].join("\n");
    const t = E.nonAvvolti(NB).map((x) => x.testo);
    const att = ["Statistiche", "Niente qui", "Aggiungi un abbonamento: qui vedrai tutto.", "Prova con dati", "Nuovo promemoria", "Importa backup", "Sostituisci", "Sei sicuro di cancellare?", "Mese;Persona;Abbonamento", "Enter", "Frase passata a una funzione.", "Chiaro", "Testo nel modello", "Dentro l'interpolazione"];
    eq("estrai: contesti setTop/emptyState/topBtn/openSheet/confirm e rete di sicurezza (classi, selettori, colori, T/K non segnalati)", [...t].sort(), [...att].sort());
  }

  // ---------------- estrai.js (riga di comando, senza visita)
  {
    const d = mk(), html = path.join(d, "index.html"), jv = path.join(d, "java"), out = path.join(d, "out");
    fs.mkdirSync(jv); fs.mkdirSync(out);
    fs.writeFileSync(html, "<script>\nconst a = T(\"Beta\"); toast(\"Non avvolto qui\"); const b = T(\"Alfa\"); T(\"Beta\");\n</script>");
    fs.writeFileSync(path.join(jv, "M.java"), "js(\"window.toast && window.toast('Gamma')\");");
    r = run("estrai.js", { INDEX_HTML: html, LINGUE_DIR: out, ANDROID_SRC: jv, ESTRAI_SENZA_VISITA: "1" });
    check("estrai CLI: exit 0", r.code === 0, r);
    eq("estrai CLI: fonte-it.json ordinato e senza doppioni (T + Java)", JSON.parse(fs.readFileSync(path.join(out, "fonte-it.json"), "utf8")), ["Alfa", "Beta", "Gamma"]);
    const nv = fs.readFileSync(path.join(out, "non-avvolti.txt"), "utf8");
    check("estrai CLI: non-avvolti.txt con numero di riga e testo", /\b2\b.*Non avvolto qui/.test(nv) && !/Alfa/.test(nv), nv);
    check("estrai CLI: stampa il conteggio dei non avvolti", /1/.test(r.out) && /non avvolt/i.test(r.out), r.out);
    r = run("estrai.js", { INDEX_HTML: html, LINGUE_DIR: out, ANDROID_SRC: jv, ESTRAI_SENZA_VISITA: "1" });
    eq("estrai CLI: seconda esecuzione identica", JSON.parse(fs.readFileSync(path.join(out, "fonte-it.json"), "utf8")), ["Alfa", "Beta", "Gamma"]);
  }

  // ---------------- visita completa (richiede Playwright)
  let L = null; try { L = require("../funzionali/lib.js"); } catch (e) { check("Playwright disponibile (NODE_PATH=$(npm root -g))", false, e.message); }
  if (L) {
    const V = require("./visita.js");
    check("visita: esporta visita(page) e l'elenco dei passi", typeof V.visita === "function" && Array.isArray(V.PASSI) && V.PASSI.length >= 30, typeof V.visita);
    const { srv, url } = await L.serve(); const b = await L.launch();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage(); page.errors = [];
    page.on("pageerror", (e) => page.errors.push("pageerror: " + e.message));
    await page.addInitScript(() => { window.__chiavi = new Set(); });
    await page.clock.install({ time: new Date("2026-06-15T10:00:00") });
    await page.goto(url);
    const warn = []; const ow = process.stderr.write.bind(process.stderr); process.stderr.write = (s, ...a) => { warn.push(String(s)); return true; };
    let ret, boom = null; try { ret = await V.visita(page); } catch (e) { boom = e; } finally { process.stderr.write = ow; }
    check("visita: termina senza eccezioni", !boom, boom && boom.message);
    check("visita: non restituisce nulla", ret === undefined, ret);
    const v = page.__visita || { fatti: [], saltati: [] };
    check("visita: nessun passo saltato (ogni elemento trovato)", v.saltati.length === 0, v.saltati.concat(warn).slice(0, 8));
    check("visita: eseguiti tutti i passi dell'elenco", v.fatti.length === V.PASSI.length, [v.fatti.length, V.PASSI.length]);
    check("visita: nessun errore JS nella pagina", page.errors.length === 0, page.errors);
    check("visita: window.__chiavi e' ancora un Set (T/Tn lo riempiono)", await page.evaluate(() => window.__chiavi instanceof Set));
    { const n = await page.evaluate(() => window.__chiavi.size); check("visita: T/Tn hanno riempito window.__chiavi (non e' vuoto)", n > 0, n); }
    const cover = await page.evaluate(() => window.__copertura || null);
    check("visita: ha aperto foglio nuovo abbonamento, modifica, promemoria, impostazioni, tutorial, blocco (copertura)", v.copertura && ["tab:mese", "tab:abbonamenti", "tab:statistiche", "tab:promemoria", "tab:impostazioni", "foglio:nuovo-abbonamento", "foglio:modifica-abbonamento", "foglio:promemoria", "tutorial", "blocco-pin", "backup-importa", "csv", "notifiche", "tema"].every((c) => v.copertura.includes(c)), v.copertura);
    await b.close(); srv.close();
  }

  for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
  console.log(`\n== 02-strumenti: ${pass} PASS, ${fail} FAIL ==`);
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.error(e); for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); process.exit(2); });
