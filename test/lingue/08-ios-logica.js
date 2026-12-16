// Task 9 e 10c: i testi tradotti dell'iPhone (logica e viste: ios/QuoteAbbonamenti/LingueTesti.swift) sono GENERATI da lingue/ios-logica.js e non possono invecchiare.
// Uso: node test/lingue/08-ios-logica.js   (non serve Playwright: solo Node; non compila Swift: la compilazione e le prove di LingueTests.swift sono della CI iPhone)
//
//  (A) il file nel repository e' identico a quello che lo script genera adesso in una cartella temporanea (cosi' se cambiano lingue/*.json, index.html (CAL), le stringhe
//      di Android o le chiavi usate nel codice Swift, la prova diventa rossa finche' non si rigenera);
//  (B) ogni chiave usata da TUTTI i .swift (T, Tn, Tx web:, PER) sta in en, de, fr, es (in lingue/<l>.json se e' una frase del web, altrimenti in lingue/ios-<l>.json, o nelle stringhe di Android),
//      con testo non vuoto e gli stessi segnaposto dell'italiano; nessuna "ß" nel tedesco; nessun tag HTML; i file ios-<l>.json passano `node lingue/controlla.js --ios` (stesse chiavi in tutte le lingue,
//      nessuna chiave non usata, segnaposto, niente < > &, apostrofi dritti, francese con spazio non separabile);
//  (C) la tabella dei mesi e dei giorni nel file Swift e' uguale a CAL di index.html (e a quella copiata nei valori attesi di LingueTests.swift);
//  (D) dizionari senza chiavi doppie (in Swift una chiave doppia in un dizionario letterale ferma l'app) e con le stesse chiavi in tutte le lingue;
//  (E) lo script segnala una chiave mancante (in fonte-it o in ios-<l>), una chiave senza fonte, una chiave in due fonti, un segnaposto diverso e un tag HTML, con il file e la chiave. Un file toccato a mano e' riconosciuto dal confronto di (A) con quello generato.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../..");
const LING = path.join(ROOT, "lingue"), IOS = path.join(ROOT, "ios", "QuoteAbbonamenti");
const GEN = path.join(LING, "ios-logica.js"), FILE = path.join(IOS, "LingueTesti.swift"), TESTS = path.join(ROOT, "ios", "QuoteAbbonamentiTests", "LingueTests.swift");
const ios = require(GEN), controlla = require(path.join(LING, "controlla.js"));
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
  const iosDizio = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(LING, "ios-" + l + ".json"), "utf8"))]));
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
  check("i .swift usano almeno 150 chiavi (logica e viste)", chiavi.length >= 150, chiavi.length);
  const swiftFiles = ios.fileSwift(IOS).map((f) => path.basename(f));
  check("le chiavi si leggono da tutti i .swift (non da Lingue.swift e LingueTesti.swift)", swiftFiles.length >= 15 && !swiftFiles.includes("Lingue.swift") && !swiftFiles.includes("LingueTesti.swift") && swiftFiles.includes("MonthView.swift") && swiftFiles.includes("Logic.swift"), swiftFiles);
  const attese = ["Ciao {0}! Quote abbonamenti di {1} {2}:", "Ciao {0}! Quote abbonamenti ancora da pagare:", "Mesi passati ancora da pagare:", "Totale: {0}.", "Era da pagare entro {0}.",
    "Puoi mandarmeli qui: {0}. Grazie!", "Puoi mandarmeli quando riesci? Grazie!", "Da incassare: {0}", "Tocca per segnare chi ha pagato.", "Rinnovo abbonamenti", "{0} ha pagato", "Hanno pagato tutti",
    "Segna tutto pagato", "Ricordamelo domani", "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", "al mese", "al trimestre", "al semestre", "all'anno",
    "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorno).", "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni).",
    // viste (Task 10c-1): una per file e una per ogni famiglia (web, solo iPhone, plurali Tn)
    "Mese precedente", "{0} ha pagato tutto", "{0} mese passato non pagato", "{0} mesi passati non pagati", "in ritardo di {0} giorno · {1}", "in ritardo di {0} giorni · {1}",
    "{0} giorno di ritardo", "{0} giorni di ritardo", "{0} di {1}{2}, {3}, da pagare, {4}", "Cade nel fine settimana: arriva {0}.", "Ne resta {0}, poi si ferma da solo.", "Ne restano {0}, poi si ferma da solo.",
    "{0} pagamento", "{0} pagamenti", "in media {0} giorno dopo", "in media {0} giorni dopo", "Tocca due volte per segnare come pagato", "A {0} l'ultimo giorno è il {1} ({2})."];
  // viste (Task 10c-2): frasi intere al posto dei frammenti, tabelle di testi (COST, CatInfo, ThemeDef, ACCENTS, BACKS), nomi con Tn
  attese.push("Il promemoria di questo abbonamento è in pausa: lo riattivi in Promemoria.", "Ogni mese il {0}: è la scadenza per pagare.", "Ogni mese il {0} (nei mesi più corti l'ultimo giorno): è la scadenza per pagare.",
    "Se attivi il blocco dell'app, vengono nascosti.", "Ultimo backup: {0}.", "Ti avviso {0}.", "Tutti i dati attuali verranno sostituiti.", "Backup del {0}: {1}, {2} e {3}.", "1 promemoria", "{0} promemoria",
    "{0} giorno prima", "{0} giorni prima", "L'addebito è il {0} di ogni mese.", "L'addebito è il {0} di ogni rinnovo.", "Il mese scorso è già stato pagato", "I {0} mesi passati sono già stati pagati",
    "Costo mensile", "Costo trimestrale", "Costo semestrale", "Costo annuale", "Questo mese", "Statistiche", "Impostazioni",
    // blocco, tutorial e messaggi del salvataggio (Task 10c-3)
    "{0} secondo", "{0} secondi", "{0} minuto", "{0} minuti", "Troppi tentativi: aspetta {0}.", "Codice sbagliato", "Buongiorno", "Sblocca con {0}", "Scegli un codice di 4 cifre", "Salva", "Annulla", "Come funziona · meno di 2 minuti", "Dati cancellati", "Impossibile salvare i dati. Riprova o esporta un backup.", "Musica", "Internet e telefono", "Predefinito", "Neve", "Alpino", "Grafite", "Del colore", "Caldo");
  for (const k of attese) check(`la logica usa la chiave ${JSON.stringify(k)}`, chiavi.includes(k));
  {
    // le tabelle di testi: PER, COST, CatInfo(name:), ThemeDef(name:), ACCENTS (solo il nome, non il colore #RRGGBB) e BACKS (solo il nome, non l'identificatore)
    const k = ios.chiaviInTesto([
      'let PER: [Int: String] = [1: "al mese", 12: "all\'anno"]', 'let COST: [Int: String] = [1: "Costo mensile", 3: "Costo trimestrale"]',
      '"musica": CatInfo(name: "Musica", color: "#E0457B", keys: ["spotify"]),', '"mare": ThemeDef(name: "Mare", light: ("#0E7C9E", "#E4F3F8"), dark: ("#4FC3E0", "#06141B")),',
      'let ACCENTS: [(String, String)] = [("#0F8A7A", "Alpino"), ("#007AFF", "Blu"),', '                                   ("#D7372F", "Rosso")]',
      'let BACKS: [(String, String)] = [("tinta", "Del colore"), ("neutro", "Neutro")]',
      'let TABS: [(id: String, title: String, icon: String)] = [', '    ("mese", "Questo mese", "calendar"), ("promemoria", "Promemoria", "bell"),', ']'].join("\n") + "\n");
    eq("chiaviInTesto legge i testi di PER, COST, TABS, CatInfo, ThemeDef, ACCENTS e BACKS (e solo quelli)", k.sort(), ["Alpino", "Blu", "Costo mensile", "Costo trimestrale", "Del colore", "Mare", "Musica", "Neutro", "Promemoria", "Questo mese", "Rosso", "al mese", "all'anno"].sort());
  }
  {
    // I4: le stesse tabelle scritte su piu' righe, con commenti, tipi diversi e parentesi nei testi
    const k = ios.chiaviInTesto([
      'let PER: [Int: String] = [', '    1: "al mese",   // ogni mese', '    3: "al trimestre",', ']',
      'let COST: [Int: String] =', '    [1: "Costo mensile", 3: "Costo trimestrale (3 mesi)"]',
      'let ACCENTS: [(String, String)] = [', '    ("#0F8A7A", "Alpino"),', '    ("#D7372F", "Rosso"),', ']',
      'let BACKS: [(String, String)] = [', '    ("tinta", "Del colore"),', '    ("neutro", "Neutro"),', ']',
      'let TABS: [(id: String, title: String, icon: String)] = [', '    (id: "mese", title: "Questo mese", icon: "calendar"),', '    ("promemoria", "Promemoria", "bell"),', ']',
      '"mare": ThemeDef(', '    name: "Mare",', '    light: ("#0E7C9E", "#E4F3F8")),'].join("\n") + "\n");
    for (const x of ["al mese", "al trimestre", "Costo mensile", "Costo trimestrale (3 mesi)", "Alpino", "Rosso", "Del colore", "Neutro", "Questo mese", "Promemoria", "Mare"]) check(`chiaviInTesto (tabelle su piu' righe) legge ${JSON.stringify(x)}`, k.includes(x), k);
    check("chiaviInTesto (tabelle su piu' righe) non legge colori, identificatori, simboli e commenti", !k.some((x) => /^#|^(tinta|neutro|mese|calendar|bell)$|ogni mese/.test(x)), k);
    let errore = "";
    try { ios.chiaviInTesto('let PER: [Int: String] = [1: "al mese",\n'); } catch (e) { errore = String(e.message || e); }
    check("chiaviInTesto: una tabella non chiusa e' un errore (non una tabella vuota)", errore.length > 0, errore);
  }
  {
    // lingue dichiarate dall'app: ripiego inglese (developmentLanguage), 5 lingue in CFBundleLocalizations e un InfoPlist.strings per lingua con il permesso Face ID
    const yml = fs.readFileSync(path.join(ROOT, "ios", "project.yml"), "utf8");
    check("project.yml: developmentLanguage en (ripiego inglese, come i testi dell'app)", /^\s*developmentLanguage:\s*en\s*$/m.test(yml));
    check("project.yml: CFBundleLocalizations con it, en, de, fr, es", /CFBundleLocalizations:\s*\[\s*it,\s*en,\s*de,\s*fr,\s*es\s*\]/.test(yml));
    for (const l of ["it", "en", "de", "fr", "es"]) {
      const f = path.join(IOS, "Localizzazioni", l + ".lproj", "InfoPlist.strings");
      check(`${l}.lproj/InfoPlist.strings ha il testo del permesso Face ID`, fs.existsSync(f) && /^"NSFaceIDUsageDescription"\s*=\s*"[^"]+";$/m.test(fs.readFileSync(f, "utf8")));
    }
  }
  const android = ios.ANDROID;
  const RE_TAG = /<\/?[a-z][a-z0-9]*\s*\/?>/i;
  for (const k of chiavi) {
    const inIos = LANGS.map((l) => Object.prototype.hasOwnProperty.call(iosDizio[l], k));
    check(`chiave ${JSON.stringify(k)}: in fonte-it.json, in ios-<lingua>.json (tutte e 4) o tra le stringhe di Android`, fonteSet.has(k) ? !inIos.some(Boolean) : android[k] ? true : inIos.every(Boolean), { fonte: fonteSet.has(k), ios: inIos });
    for (const l of LANGS) {
      let v;
      if (fonteSet.has(k)) v = dizio[l][k];
      else if (android[k]) v = ios.stringaAndroid(path.join(ROOT, "android", "progetto", "res"), l, android[k]);
      else v = iosDizio[l][k];
      check(`${l}: ${JSON.stringify(k)} tradotta`, typeof v === "string" && v.trim().length > 0, v);
      if (typeof v === "string" && !android[k]) {
        check(`${l}: ${JSON.stringify(k)} stessi segnaposto dell'italiano`, segnaposto(v) === segnaposto(k), [segnaposto(k), segnaposto(v)]);
        check(`${l}: ${JSON.stringify(k)} senza tag HTML (testo semplice)`, !RE_TAG.test(v) && !RE_TAG.test(k), v);
      }
    }
  }
  // i testi solo iPhone: stesse regole di `node lingue/controlla.js --ios`
  {
    const { richieste } = controlla.chiaviIos([...fonteSet], IOS, JSON.parse(fs.readFileSync(path.join(LING, "ios-fonte.json"), "utf8")));
    for (const l of LANGS) {
      const uguali = fs.existsSync(path.join(LING, `ios-uguali-${l}.json`)) ? new Set(JSON.parse(fs.readFileSync(path.join(LING, `ios-uguali-${l}.json`), "utf8"))) : new Set();
      const problemi = controlla.controllaIos(l, richieste, [...fonteSet], uguali, iosDizio[l]);
      check(`ios-${l}.json passa controlla.js --ios (${richieste.length} chiavi richieste)`, problemi.length === 0, problemi.slice(0, 5));
    }
    eq("ios-<l>.json: le stesse chiavi in tutte le lingue", LANGS.map((l) => Object.keys(iosDizio[l]).join("|")).filter((x, i, a) => x === a[0]).length, LANGS.length);
    for (const k of chiavi) if (!fonteSet.has(k) && !android[k]) check(`la chiave solo iPhone ${JSON.stringify(k)} e' tra le richieste di controlla.js --ios`, richieste.includes(k));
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
    const copia = () => { const x = mk(); for (const f of ["fonte-it.json", ...LANGS.map((l) => l + ".json"), ...LANGS.map((l) => "ios-" + l + ".json")]) fs.copyFileSync(path.join(LING, f), path.join(x, f)); return x; };
    const leggi = (x, f) => JSON.parse(fs.readFileSync(path.join(x, f), "utf8")), scrivi = (x, f, o) => fs.writeFileSync(path.join(x, f), JSON.stringify(o));
    const prova = (x) => { const o = path.join(mk(), "x.swift"); const r = run({ LINGUE_DIR: x, OUT: o }); return { ...r, scritto: fs.existsSync(o) }; };
    check("con i file copiati senza modifiche lo script gira (exit 0)", prova(copia()).code === 0);
    const d = copia();
    const de = leggi(d, "de.json"); delete de["Totale: {0}."]; scrivi(d, "de.json", de);
    const o = path.join(mk(), "x.swift");
    const rr = run({ LINGUE_DIR: d, OUT: o });
    check("una chiave mancante in de.json: lo script esce con errore e lo dice", rr.code === 1 && /de\.json/.test(rr.out) && /Totale: \{0\}\./.test(rr.out) && !fs.existsSync(o), rr);
    {
      const x = copia(), fr = leggi(x, "ios-fr.json"); delete fr["{0} giorno di ritardo"]; scrivi(x, "ios-fr.json", fr);
      const r = prova(x);
      check("una chiave solo iPhone mancante in ios-fr.json: errore che nomina il file e la chiave", r.code === 1 && /ios-fr\.json/.test(r.out) && /\{0\} giorno di ritardo/.test(r.out) && !r.scritto, r.out);
    }
    {
      const x = copia(); for (const l of LANGS) { const j = leggi(x, `ios-${l}.json`); delete j["{0} giorno di ritardo"]; scrivi(x, `ios-${l}.json`, j); }
      const r = prova(x);
      check("una chiave in nessuna fonte: errore chiaro (ne' in fonte-it.json ne' in ios-<lingua>.json)", r.code === 1 && /non e' in fonte-it\.json, ne' in ios-<lingua>\.json/.test(r.out) && /giorno di ritardo/.test(r.out) && !r.scritto, r.out);
    }
    {
      const x = copia(), en = leggi(x, "ios-en.json"); en["{0} giorno di ritardo"] = "day late"; scrivi(x, "ios-en.json", en);
      const r = prova(x);
      check("segnaposto diversi dall'italiano: errore chiaro", r.code === 1 && /ios-en\.json/.test(r.out) && /segnaposto/.test(r.out) && !r.scritto, r.out);
    }
    {
      const x = copia(), it = leggi(x, "es.json"); it["Totale: {0}."] = "<b>Total: {0}.</b>"; scrivi(x, "es.json", it);
      const r = prova(x);
      check("tag HTML in una traduzione: errore chiaro", r.code === 1 && /es\.json/.test(r.out) && /tag HTML/.test(r.out) && !r.scritto, r.out);
    }
    {
      const x = copia(), en = leggi(x, "ios-en.json"); en["Totale: {0}."] = "Total: {0}."; scrivi(x, "ios-en.json", en);
      const r = prova(x);
      check("una chiave in fonte-it.json e in ios-en.json insieme: errore chiaro", r.code === 1 && /sia in fonte-it\.json sia in ios-en\.json/.test(r.out) && !r.scritto, r.out);
    }
    {
      const x = copia(), de2 = leggi(x, "ios-de.json"); de2["{0} giorni di ritardo"] = "{0} Tage überfällig ß"; scrivi(x, "ios-de.json", de2);
      const problemi = controlla.controllaIos("de", ["{0} giorni di ritardo"], [], new Set(), { "{0} giorni di ritardo": "{0} Tage überfällig ß" });
      check("controlla --ios: ß nel tedesco, < > &, apostrofo curvo, spazio normale prima di ! ? : ; in francese e chiave non usata sono segnalati",
        problemi.length === 1 && /ß/.test(problemi[0]) && controlla.controllaIos("fr", ["a {0}"], [], new Set(), { "a {0}": "Attention !" , "b": "x"}).length >= 3
        && controlla.controllaIos("en", ["a <{0}"], [], new Set(), { "a <{0}": "a <{0}> & l’uno" }).length >= 4
        && controlla.controllaIos("fr", ["Ciao {0}"], [], new Set(), { "Ciao {0}": "Salut\u00a0! «\u00a0{0}\u00a0»" }).length === 0);
    }
    const a = path.join(mk(), "y.swift"), rr2 = run({ OUT: a });
    check("rigenerato due volte e' identico (deterministico)", rr2.code === 0 && fs.readFileSync(a, "utf8") === nuovo);
  }
  for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
  console.log(`\n== ios-logica: ${pass} PASS, ${fail} FAIL ==`);
  process.exitCode = fail ? 1 : 0;
})();
