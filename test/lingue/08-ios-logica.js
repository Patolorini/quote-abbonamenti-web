// Task 9: i testi della logica dell'iPhone (ios/QuoteAbbonamenti/LingueTesti.swift) sono GENERATI da lingue/ios-logica.js e non possono invecchiare.
// Uso: node test/lingue/08-ios-logica.js   (non serve Playwright: solo Node; non compila Swift: la compilazione e le prove di LingueTests.swift sono della CI iPhone)
//
//  (A) il file nel repository e' identico a quello che lo script genera adesso in una cartella temporanea (cosi' se cambiano lingue/*.json, index.html (CAL), le stringhe
//      di Android o le chiavi usate nel codice Swift, la prova diventa rossa finche' non si rigenera);
//  (B) ogni chiave usata dalla logica Swift (T, Tn, Tx web:, PER) sta in en, de, fr, es, con testo non vuoto e gli stessi segnaposto dell'italiano; nessuna "ß" nel tedesco;
//  (C) la tabella dei mesi e dei giorni nel file Swift e' uguale a CAL di index.html (e a quella copiata nei valori attesi di LingueTests.swift);
//  (D) dizionari senza chiavi doppie (in Swift una chiave doppia in un dizionario letterale ferma l'app) e con le stesse chiavi in tutte le lingue;
//  (E) lo script segnala una chiave mancante, un segnaposto mancante non e' accettato dalla prova, e un file toccato a mano e' riconosciuto.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../..");
const LING = path.join(ROOT, "lingue"), IOS = path.join(ROOT, "ios", "QuoteAbbonamenti");
const GEN = path.join(LING, "ios-logica.js"), FILE = path.join(IOS, "LingueTesti.swift"), TESTS = path.join(ROOT, "ios", "QuoteAbbonamentiTests", "LingueTests.swift");
const ios = require(GEN);
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); } else { fail++; console.log("FAIL  " + name + (extra !== undefined ? "   -> " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : "")); }
}
const eq = (name, a, b) => check(name, JSON.stringify(a) === JSON.stringify(b), `atteso ${JSON.stringify(b)}, ottenuto ${JSON.stringify(a)}`);
const tmps = [];
const mk = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "ios-logica-")); tmps.push(d); return d; };
const run = (env) => { const r = spawnSync(process.execPath, [GEN], { env: { ...process.env, ...env }, encoding: "utf8" }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
const segnaposto = (s) => [...new Set(String(s).match(/\{\d+\}/g) || [])].sort().join(" ");

(() => {
  const LANGS = ios.LANGS;
  const fonte = JSON.parse(fs.readFileSync(path.join(LING, "fonte-it.json"), "utf8")), fonteSet = new Set(fonte);
  const dizio = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(LING, l + ".json"), "utf8"))]));
  const repo = fs.readFileSync(FILE, "utf8");

  // ---------------------------------------------------------------- (A) il file e' quello generato adesso
  const tmp = mk(), out = path.join(tmp, "LingueTesti.swift");
  const r = run({ OUT: out });
  check("lo script genera il file (exit 0)", r.code === 0 && fs.existsSync(out), r.out);
  const nuovo = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  check("LingueTesti.swift nel repository e' identico a quello generato (rigenerare con: node lingue/ios-logica.js)", nuovo === repo, "diverso: lanciare node lingue/ios-logica.js");
  check("il file ha l'intestazione GENERATO", repo.startsWith("// GENERATO da lingue/ios-logica.js: non modificare a mano."), repo.slice(0, 80));

  // ---------------------------------------------------------------- (B) chiavi, segnaposto, ß
  const chiavi = ios.chiaviLogica(IOS);
  check("la logica Swift usa almeno 30 chiavi", chiavi.length >= 30, chiavi.length);
  const attese = ["Ciao {0}! Quote abbonamenti di {1} {2}:", "Ciao {0}! Quote abbonamenti ancora da pagare:", "Mesi passati ancora da pagare:", "Totale: {0}.", "Era da pagare entro {0}.",
    "Puoi mandarmeli qui: {0}. Grazie!", "Puoi mandarmeli quando riesci? Grazie!", "Da incassare: {0}", "Tocca per segnare chi ha pagato.", "Rinnovo abbonamenti", "{0} ha pagato", "Hanno pagato tutti",
    "Segna tutto pagato", "Ricordamelo domani", "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", "al mese", "al trimestre", "al semestre", "all'anno",
    "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorno).", "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni)."];
  for (const k of attese) check(`la logica usa la chiave ${JSON.stringify(k)}`, chiavi.includes(k));
  const android = ios.ANDROID;
  for (const k of chiavi) {
    check(`chiave ${JSON.stringify(k)}: in fonte-it.json o tra le stringhe di Android`, fonteSet.has(k) || !!android[k]);
    for (const l of LANGS) {
      let v;
      if (fonteSet.has(k)) v = dizio[l][k];
      else if (android[k]) v = ios.stringaAndroid(path.join(ROOT, "android", "progetto", "res"), l, android[k]);
      check(`${l}: ${JSON.stringify(k)} tradotta`, typeof v === "string" && v.trim().length > 0, v);
      if (typeof v === "string" && fonteSet.has(k)) check(`${l}: ${JSON.stringify(k)} stessi segnaposto dell'italiano`, segnaposto(v) === segnaposto(k), [segnaposto(k), segnaposto(v)]);
    }
  }
  // dentro il file generato: ogni dizionario ha le stesse chiavi (lette dal file, non dallo script)
  const blocco = (nome) => { const a = repo.indexOf(`private let ${nome}: [String: String] = [`); const b = repo.indexOf("\n]\n", a); return a < 0 ? "" : repo.slice(a, b); };
  const voci = (b) => b.split("\n").filter((x) => /^    "/.test(x));
  const chiaveDi = (riga) => { const m = /^    ("(?:[^"\\]|\\.)*"): /.exec(riga); return m ? m[1] : null; };
  const perLingua = {};
  for (const l of LANGS) { const righe = voci(blocco("LT_" + l.toUpperCase())); perLingua[l] = righe.map(chiaveDi); }
  for (const l of LANGS) {
    check(`${l}: il file Swift ha ${chiavi.length} voci`, perLingua[l].length === chiavi.length, perLingua[l].length);
    check(`${l}: nessuna chiave doppia nel dizionario Swift (in Swift ferma l'app)`, new Set(perLingua[l]).size === perLingua[l].length);
    eq(`${l}: stesse chiavi di en nel file Swift`, perLingua[l], perLingua.en);
  }
  eq("le chiavi del file Swift sono quelle usate dal codice", perLingua.en.map((x) => JSON.parse(x)), chiavi);
  check("nessuna \"ß\" nel file generato (tedesco svizzero)", !repo.includes("ß"));
  for (const k of chiavi) if (fonteSet.has(k)) check(`de: nessuna "ß" in ${JSON.stringify(k)}`, !dizio.de[k].includes("ß"));
  const deSnooze = ios.stringaAndroid(path.join(ROOT, "android", "progetto", "res"), "de", "notif_action_snooze");
  check("de: nessuna \"ß\" in notif_action_snooze di Android", !deSnooze.includes("ß"), deSnooze);

  // ---------------------------------------------------------------- (C) mesi e giorni = CAL del web
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const CAL = vm.runInNewContext(html.slice(html.indexOf("/*CAL-START*/"), html.indexOf("/*CAL-END*/")) + "\nCAL");
  const calSwift = {};
  for (const m of repo.matchAll(/"(\w\w)": CalLingua\(m: (\[.*?\]), ms: (\[.*?\]),\n\s+wd: (\[.*?\]), wdl: (\[.*?\]),\n\s+dot: ("[^"]*"), sep: ("[^"]*"), di: ("[^"]*")\)/g))
    calSwift[m[1]] = { m: JSON.parse(m[2]), ms: JSON.parse(m[3]), wd: JSON.parse(m[4]), wdl: JSON.parse(m[5]), dot: JSON.parse(m[6]), sep: JSON.parse(m[7]), di: JSON.parse(m[8]) };
  eq("tabella CAL nel file Swift = CAL di index.html (it, en, de, fr, es)", calSwift, Object.fromEntries(["it", "en", "de", "fr", "es"].map((l) => [l, CAL[l]])));
  for (const l of ["it", "en", "de", "fr", "es"]) { check(`${l}: 12 mesi, 12 mesi corti, 7 + 7 giorni`, CAL[l].m.length === 12 && CAL[l].ms.length === 12 && CAL[l].wd.length === 7 && CAL[l].wdl.length === 7); }
  const prove = fs.readFileSync(TESTS, "utf8");
  for (const [nome, campo] of [["mesi", "m"], ["mesiCorti", "ms"], ["giorni", "wd"], ["giorniLunghi", "wdl"]]) {
    const a = prove.indexOf(`private let ${nome}: [AppLang: [String]] = [`), b = prove.indexOf("\n    ]\n", a);
    const atteso = {};
    for (const m of prove.slice(a, b).matchAll(/^\s+\.(\w\w): (\[.*\])/gm)) atteso[m[1]] = JSON.parse(m[2]);
    eq(`LingueTests.swift: valori attesi "${nome}" = CAL (${campo})`, atteso, Object.fromEntries(["it", "en", "de", "fr", "es"].map((l) => [l, CAL[l][campo]])));
  }

  // ---------------------------------------------------------------- (E) lo script e il controllo funzionano davvero
  {
    const d = mk();
    for (const f of ["fonte-it.json", "en.json", "de.json", "fr.json", "es.json"]) fs.copyFileSync(path.join(LING, f), path.join(d, f));
    const de = JSON.parse(fs.readFileSync(path.join(d, "de.json"), "utf8")); delete de["Totale: {0}."]; fs.writeFileSync(path.join(d, "de.json"), JSON.stringify(de));
    const o = path.join(mk(), "x.swift");
    const rr = run({ LINGUE_DIR: d, OUT: o });
    check("una chiave mancante in de.json: lo script esce con errore e lo dice", rr.code === 1 && /de\.json/.test(rr.out) && /Totale: \{0\}\./.test(rr.out) && !fs.existsSync(o), rr);
    const a = path.join(mk(), "y.swift"), rr2 = run({ OUT: a });
    check("rigenerato due volte e' identico (deterministico)", rr2.code === 0 && fs.readFileSync(a, "utf8") === nuovo);
    const toccato = repo.replace('"Total: {0}."', '"Total {0}"');
    check("un file toccato a mano e' riconosciuto (diverso da quello generato)", toccato !== nuovo && repo.includes('"Total: {0}."'));
  }
  for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
  console.log(`\n== ios-logica: ${pass} PASS, ${fail} FAIL ==`);
  process.exitCode = fail ? 1 : 0;
})();
