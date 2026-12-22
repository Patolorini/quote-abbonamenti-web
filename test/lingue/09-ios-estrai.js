// Task 10a: estrazione dei testi italiani delle schermate iPhone (lingue/ios-estrai.js -> lingue/ios-fonte.json + lingue/ios-non-estratti.txt).
// Uso: node test/lingue/09-ios-estrai.js   (solo Node, niente Playwright, non compila Swift)
//
//  (A) input sintetico: literal, interpolata (segnaposto e tipi), componente personalizzato (String), ramo di ?:, store.show, placeholder, accessibilityLabel,
//      singolare/plurale; i testi gia' avvolti in T/Tn/Tx (le chiavi) non compaiono piu', ma un letterale passato come VALORE a T() si; il CSV resta italiano; commenti, simboli SF, chiavi UserDefaults, colori, URL, "Remabo"/"CHF", Text(verbatim:) e testi gia' passati da T() sono ignorati;
//      una stringa che lo script non sa classificare finisce in ios-non-estratti.txt;
//  (B) verificaComponenti(): un parametro String di un componente non classificato e' segnalato (e la riga di comando esce con errore);
//  (C) i file nel repository (lingue/ios-fonte.json, lingue/ios-non-estratti.txt) sono identici a quelli rigenerati adesso dai sorgenti Swift e da fonte-it.json;
//  (D2) file completi: in MonthView, RemindersView, ReminderEditor, StatsView non resta nessun testo italiano non avvolto in T/Tn (ne' in ios-fonte.json ne' in ios-non-estratti.txt); la chiave di ogni T/Tn
//      di quei file e' tradotta in en, de, fr, es (lo prova 08-ios-logica.js);
//  (D) coerenza del file del repository: forme e contesti previsti, righe che esistono davvero, chiave "web" coerente con fonte-it.json, niente doppioni, ordine stabile.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "../..");
const LING = path.join(ROOT, "lingue"), IOS = path.join(ROOT, "ios", "QuoteAbbonamenti"), GEN = path.join(LING, "ios-estrai.js");
const est = require(GEN);
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); } else { fail++; console.log("FAIL  " + name + (extra !== undefined ? "   -> " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : "")); }
}
const eq = (name, a, b) => check(name, JSON.stringify(a) === JSON.stringify(b), `atteso ${JSON.stringify(b)}, ottenuto ${JSON.stringify(a)}`);
const tmps = [];
const mk = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "ios-estrai-")); tmps.push(d); return d; };
const run = (env) => { const r = spawnSync(process.execPath, [GEN], { env: { ...process.env, ...env }, encoding: "utf8" }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };

// ---------------------------------------------------------------- (A) input sintetico
const COMPONENTI_SWIFT = `import SwiftUI
struct SecFoot: View {
    @Environment(\\.pal) private var pal
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { Text(text) }
}
struct SecHead: View {
    let text: String
    var trailing: String? = nil
    var body: some View { Text(text) }
}
struct Badge: View {
    let text: String
    let kind: String
    var body: some View { Text(text) }
}
`;
const VISTA_SWIFT = `import SwiftUI
struct Demo: View {
    var body: some View {
        // Text("Testo in un commento")
        /* Text("Anche in un blocco") */
        VStack {
            Text("Ciao mondo")
            Text("Hai \\(n) messaggi da \\(name)")
            Text("Costa \\(chf(x))")
            SecFoot("Testo del piede")
            SecHead(text: "Titolo sezione", trailing: "A destra")
            Badge(text: "Pagato", kind: "ok")
            Text(flag ? "Sì" : "No")
            Button("Annulla") { dismiss() }
            TextField("Il tuo nome", text: $nome)
            Image(systemName: "checkmark")
            Image("logo-art")
            Text("Remabo")
            Text(verbatim: "Non tradurre questo")
            Text("✓")
            Text(late == 1 ? "giorno" : "giorni")
        }
        .accessibilityLabel("Mese precedente")
        .accessibilityHint(flag ? "Tocca per segnare" : "Tocca per togliere")
        .onTapGesture { store.show("Salvato") }
    }
    func esempi() {
        UserDefaults.standard.set(1, forKey: "pinFails")
        let c = Color(hex: "#FF9CC2"), u = "https://wa.me/123", s = "SELECT * FROM subs", n = "CHF"
        if kind == "mese" { x = T("Già tradotto da T") }
        let t = Tx("Altro già tradotto", web: "Con web")
        let frase = "Questa è una frase che passa da una variabile"
        registra(["xyzabc"])
        let avvolta = Text(T("Frase avvolta con \\(x)"))
        let conValore = T("Con valore {0}", flag ? "parola" : "altra")
        let plurale = Tn(n, "{0} cosa avvolta", "{0} cose avvolte")
        label(Tx("Altro avvolto", web: "Chiave avvolta del web"))
        let csv = "Mese;Persona;Abbonamento;Importo CHF;Pagato il"
        let marche: Set<String> = flag ? ["on"] : ["past"]
    }
}
`;
(() => {
  const dir = mk(), ios = path.join(dir, "ios"), ling = path.join(dir, "lingue"), out = path.join(dir, "out");
  fs.mkdirSync(ios); fs.mkdirSync(ling);
  fs.writeFileSync(path.join(ios, "Components.swift"), COMPONENTI_SWIFT);
  fs.writeFileSync(path.join(ios, "Demo.swift"), VISTA_SWIFT);
  fs.writeFileSync(path.join(ios, "Lingue.swift"), 'Text("Questo file e\' escluso")\n');
  fs.writeFileSync(path.join(ios, "LingueTesti.swift"), 'Text("Anche questo e\' escluso")\n');
  fs.writeFileSync(path.join(ling, "fonte-it.json"), JSON.stringify(["Ciao mondo", "Annulla", "Titolo sezione", "Hai {0} messaggi da {1}", "Mese precedente"]));
  const r = run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: out, COMPLETI: "" });
  check("lo script gira sull'input sintetico (exit 0)", r.code === 0, r.out);
  const fonte = JSON.parse(fs.readFileSync(path.join(out, "ios-fonte.json"), "utf8"));
  const non = fs.readFileSync(path.join(out, "ios-non-estratti.txt"), "utf8");
  const voce = (chiave, forma, contesto) => fonte.find((o) => o.chiave === chiave && (!forma || o.forma === forma) && (!contesto || o.contesto === contesto));
  const dove = (o) => (o ? o.dove.join(",") : "");

  let o = voce("Ciao mondo");
  check("literal: Text(\"Ciao mondo\") e' forma literal, contesto Text, web=true", o && o.forma === "literal" && o.contesto === "Text" && o.web === true, o);
  check("literal: la riga e' quella del file (Demo.swift:7)", o && dove(o) === "Demo.swift:7", dove(o));
  o = voce("Hai {0} messaggi da {1}");
  check("interpolata: \\(n) e \\(name) diventano {0} e {1}, forma interpolata, web=true", o && o.forma === "interpolata" && o.contesto === "Text" && o.web === true, o);
  eq("interpolata: tipi dei segnaposto (n = intero, name = testo)", o && o.formati, ["%lld", "%@"]);
  o = voce("Costa {0}");
  check("interpolata: chf(x) e' un testo (%@), web=false", o && o.forma === "interpolata" && o.formati[0] === "%@" && o.web === false, o);
  o = voce("Testo del piede");
  check("componente personalizzato: SecFoot(String) -> string-non-localizzabile, contesto SecFoot", o && o.forma === "string-non-localizzabile" && o.contesto === "SecFoot", o);
  o = voce("Titolo sezione");
  check("componente personalizzato: SecHead(text:) -> string-non-localizzabile, contesto SecHead, web=true", o && o.forma === "string-non-localizzabile" && o.contesto === "SecHead" && o.web === true, o);
  check("componente personalizzato: anche trailing: e' un testo visibile", voce("A destra", "string-non-localizzabile", "SecHead"));
  check("componente personalizzato: Badge(text:) si', Badge(kind:) no", voce("Pagato", "string-non-localizzabile", "Badge") && !voce("ok"));
  check("ramo di ?: in Text: string-non-localizzabile (non si traduce da solo)", voce("Sì", "string-non-localizzabile", "Text") && voce("No", "string-non-localizzabile", "Text"));
  o = voce("Annulla");
  check("Button(\"Annulla\"): literal, contesto Button, web=true", o && o.forma === "literal" && o.contesto === "Button" && o.web === true, o);
  o = voce("Il tuo nome");
  check("TextField(\"Il tuo nome\"): literal, contesto placeholder", o && o.forma === "literal" && o.contesto === "placeholder", o);
  o = voce("Mese precedente");
  check(".accessibilityLabel(\"…\"): literal, contesto accessibilityLabel, web=true", o && o.forma === "literal" && o.contesto === "accessibilityLabel" && o.web === true, o);
  check(".accessibilityHint con ?: -> string-non-localizzabile", voce("Tocca per segnare", "string-non-localizzabile", "accessibilityHint") && voce("Tocca per togliere", "string-non-localizzabile", "accessibilityHint"));
  o = voce("Salvato");
  check("store.show(\"Salvato\"): string-non-localizzabile, contesto show", o && o.forma === "string-non-localizzabile" && o.contesto === "show", o);
  o = voce("giorno");
  check("singolare/plurale: late == 1 ? \"giorno\" : \"giorni\" -> campo plurale", o && o.plurale === "giorni" && voce("giorni") && voce("giorni").plurale === "giorno", [o, voce("giorni")]);
  o = voce("Questa è una frase che passa da una variabile");
  check("testo visibile in una variabile: string-non-localizzabile, contesto altro", o && o.forma === "string-non-localizzabile" && o.contesto === "altro", o);

  const tutte = JSON.stringify(fonte);
  for (const [nome, frag] of [["commento di riga", "Testo in un commento"], ["commento di blocco", "Anche in un blocco"], ["simbolo SF", "checkmark"], ["immagine", "logo-art"], ["Remabo", "Remabo"],
    ["Text(verbatim:)", "Non tradurre questo"], ["segno senza lettere", "✓"], ["chiave UserDefaults", "pinFails"], ["colore #hex", "#FF9CC2"], ["URL", "wa.me"], ["SQL", "SELECT"], ["CHF", "CHF"],
    ["etichetta di stato (kind == \"mese\")", "mese"], ["testo gia' passato da T()", "Già tradotto da T"], ["testo gia' passato da Tx()", "Altro già tradotto"], ["file Lingue.swift (escluso)", "escluso"]])
    check(`ignorato: ${nome}`, !tutte.includes(JSON.stringify(frag).slice(1, -1)) || (frag === "mese" && !voce("mese")), frag);
  check("web: \"Con web\" (secondo argomento di Tx) non e' una chiave", !voce("Con web"));
  check("T(\"…\"), Tn(n, \"…\", \"…\"), Tx(\"…\", web: \"…\"): le chiavi sono avvolte, non compaiono (nemmeno la chiave web)",
    !tutte.includes("Frase avvolta") && !tutte.includes("cosa avvolta") && !tutte.includes("cose avvolte") && !tutte.includes("Altro avvolto") && !tutte.includes("Chiave avvolta del web") && !tutte.includes("Con valore"));
  check("T(\"Con valore {0}\", flag ? \"parola\" : \"altra\"): i letterali passati come VALORE non sono chiavi: restano da classificare (non estratti)", /"parola"/.test(non) && /"altra"/.test(non), non);
  check("il testo del CSV (intestazione) resta italiano e non compare", !tutte.includes("Mese;Persona") && !/Mese;Persona/.test(non));
  check("marcature del calendario (on, past) ignorate, non finiscono tra i non estratti", !/"on"|"past"/.test(non), non);
  check("ios-non-estratti.txt elenca quello che non sa classificare (xyzabc, con file:riga)", /Demo\.swift:\d+\t[^\t]+\t"xyzabc"/.test(non), non);
  check("ios-non-estratti.txt non elenca le stringhe ignorate o classificate", !/Ciao mondo|pinFails|checkmark/.test(non), non);
  const res = est.estrai({ iosSrc: ios, fonteIt: JSON.parse(fs.readFileSync(path.join(ling, "fonte-it.json"), "utf8")) });
  check("estrai conta le chiavi avvolte per file (Demo.swift: almeno 5; Components.swift: 0)", res.avvolti["Demo.swift"] >= 5 && res.avvolti["Components.swift"] === 0, res.avvolti);
  check("verificaCompleti: un file con testi non avvolti e' segnalato (con file:riga)", est.verificaCompleti(res, ["Demo.swift"], []).some((x) => /^Demo\.swift:\d+ +"Ciao mondo"/.test(x)));
  check("verificaCompleti: un file senza testi non avvolti non e' segnalato", est.verificaCompleti(res, ["Components.swift"], []).length === 0);
  check("verificaCompleti: le ECCEZIONI motivate sono ammesse", est.verificaCompleti(res, ["Demo.swift"], res.fonte.flatMap((o) => o.dove.filter((d) => d.startsWith("Demo.swift")).map(() => ({ file: "Demo.swift", chiave: o.chiave }))).concat(res.non.map((n) => ({ file: "Demo.swift", chiave: n.testo })))).length === 0);
  const st = est.statistiche(fonte);
  check("statistiche: chiavi distinte = voci con chiavi diverse e web+soloIphone = chiavi", st.web + st.soloIphone === st.chiavi && st.web >= 4, st);

  // ordine e rigenerazione
  const out2 = path.join(dir, "out2"); run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: out2, COMPLETI: "" });
  check("rigenerato due volte e' identico (deterministico)", fs.readFileSync(path.join(out2, "ios-fonte.json"), "utf8") === fs.readFileSync(path.join(out, "ios-fonte.json"), "utf8") && fs.readFileSync(path.join(out2, "ios-non-estratti.txt"), "utf8") === non);

  // ---------------------------------------------------------------- (B) un componente nuovo non classificato e' segnalato
  fs.appendFileSync(path.join(ios, "Components.swift"), "struct Nuovo: View {\n    let titolo: String\n    var body: some View { Text(titolo) }\n}\n");
  const manca = est.verificaComponenti(ios);
  check("verificaComponenti: Nuovo.titolo (String) non classificato e' segnalato", manca.length === 1 && /Nuovo\.titolo/.test(manca[0]) && !manca.some((m) => /Badge\.kind|SecFoot|SecHead/.test(m)), manca);
  const r3 = run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: path.join(dir, "out3"), COMPLETI: "" });
  check("la riga di comando esce con errore e nomina il parametro", r3.code === 1 && /Nuovo\.titolo/.test(r3.out) && !fs.existsSync(path.join(dir, "out3", "ios-fonte.json")), r3);
})();

// ---------------------------------------------------------------- (C) il repository e' quello rigenerato adesso
(() => {
  const repoFonte = fs.readFileSync(path.join(LING, "ios-fonte.json"), "utf8"), repoNon = fs.readFileSync(path.join(LING, "ios-non-estratti.txt"), "utf8");
  const out = path.join(mk(), "o"), r = run({ OUT: out });
  check("lo script gira sui sorgenti reali (exit 0)", r.code === 0, r.out);
  const nuovoFonte = fs.existsSync(path.join(out, "ios-fonte.json")) ? fs.readFileSync(path.join(out, "ios-fonte.json"), "utf8") : "";
  const nuovoNon = fs.existsSync(path.join(out, "ios-non-estratti.txt")) ? fs.readFileSync(path.join(out, "ios-non-estratti.txt"), "utf8") : "";
  check("lingue/ios-fonte.json e' identico a quello rigenerato (rigenerare con: node lingue/ios-estrai.js)", nuovoFonte === repoFonte, "diverso: lanciare node lingue/ios-estrai.js");
  check("lingue/ios-non-estratti.txt e' identico a quello rigenerato", nuovoNon === repoNon, "diverso: lanciare node lingue/ios-estrai.js");
  check("nessun parametro String di componente senza classificazione", est.verificaComponenti(IOS).length === 0, est.verificaComponenti(IOS));

  // ------------------------------------------------------------- (D) coerenza del file nel repository
  const fonte = JSON.parse(repoFonte), web = new Set(JSON.parse(fs.readFileSync(path.join(LING, "fonte-it.json"), "utf8")));
  const FORME = new Set(["literal", "interpolata", "string-non-localizzabile"]);
  check("non resta nessun testo italiano da avvolgere: ios-fonte.json e' vuoto (le tabelle di testi sono avvolte al punto d'uso: verificaTabelle)", fonte.length === 0, fonte.map((o) => o.chiave));
  // (D2) file completi
  const completi = est.FILE_COMPLETI;
  const TUTTI = fs.readdirSync(IOS).filter((f) => f.endsWith(".swift") && f !== "Lingue.swift" && f !== "LingueTesti.swift").sort();
  eq("i file completi sono TUTTI i .swift dell'app (tranne Lingue.swift e LingueTesti.swift)", [...completi].sort(), TUTTI);
  eq("verificaElenco: nessun .swift fuori da FILE_COMPLETI", est.verificaElenco(IOS), []);
  {
    const copia = mk(); for (const f of fs.readdirSync(IOS)) if (f.endsWith(".swift")) fs.copyFileSync(path.join(IOS, f), path.join(copia, f));
    fs.writeFileSync(path.join(copia, "Nuova.swift"), 'Text("Ciao")\n');
    eq("verificaElenco: un file nuovo non elencato viene segnalato", est.verificaElenco(copia), ["Nuova.swift"]);
    const rr = run({ IOS_SRC: copia, OUT: path.join(mk(), "o") });
    check("un file .swift nuovo fa uscire la riga di comando con errore (anche se non ha testi)", rr.code === 1 && /Nuova\.swift/.test(rr.out), rr);
  }
  // file senza testi visibili propri: SQL e dati (Database, Model, Logo, Deco), componenti che ricevono il testo già tradotto (Components), tabelle avvolte al punto d'uso (Theme)
  // Catalogo.swift e Ricevuta.swift: dati (nomi dei servizi, parole chiave) e logica, nessun testo per l'utente
  const SENZA_T = new Set(["Catalogo.swift", "Components.swift", "Database.swift", "Deco.swift", "Logo.swift", "Model.swift", "Ricevuta.swift", "Theme.swift"]);
  eq("il blocco DATI-START/END si salta solo nel catalogo e nel lettore di ricevute", est.FILE_CON_DATI, ["Catalogo.swift", "Ricevuta.swift"]);
  {
    const src = 'Text("Prima")\n// DATI-START\nlet a = ["Voce Uno"]\n// DATI-END\nText("Dopo")\n';
    eq("senzaDati: in Catalogo.swift il blocco sparisce e le righe restano al loro posto", est.senzaDati(src, "Catalogo.swift").split("\n"), ['Text("Prima")', "", "", "", 'Text("Dopo")', ""]);
    check("senzaDati: negli altri file non cambia nulla", est.senzaDati(src, "SubEditor.swift") === src);
  }
  for (const f of completi) {
    const rimasti = fonte.flatMap((o) => o.dove.filter((d) => d.startsWith(f + ":")).map((d) => `${d} ${JSON.stringify(o.chiave)}`));
    check(`${f}: nessun testo italiano non avvolto in ios-fonte.json`, rimasti.length === 0, rimasti);
    check(`${f}: nessuna riga in ios-non-estratti.txt`, !repoNon.split("\n").some((r) => r.startsWith(f + ":")), repoNon.split("\n").filter((r) => r.startsWith(f + ":")));
    const sorgente = fs.readFileSync(path.join(IOS, f), "utf8");
    if (!SENZA_T.has(f)) check(`${f}: usa T/Tn (testi avvolti)`, /(?<![\w.])Tn?\(/.test(sorgente));
  }
  check("nessuna ECCEZIONE dichiarata nei file completi (tutto avvolto)", est.ECCEZIONI.length === 0, est.ECCEZIONI);
  check("la riga di comando sui sorgenti reali esce con 0 (i file completi sono completi)", r.code === 0, r.out);
  {
    // un testo non avvolto in un file completo fa fallire la riga di comando e viene elencato
    const copia = mk(); for (const f of fs.readdirSync(IOS)) if (f.endsWith(".swift")) fs.copyFileSync(path.join(IOS, f), path.join(copia, f));
    fs.writeFileSync(path.join(copia, "StatsView.swift"), fs.readFileSync(path.join(copia, "StatsView.swift"), "utf8").replace('TopBar(T("Statistiche"))', 'TopBar("Statistiche")'));
    const rr = run({ IOS_SRC: copia, OUT: path.join(mk(), "o") });
    check("un testo non avvolto in un file completo (StatsView) fa uscire la riga di comando con errore e lo elenca", rr.code === 1 && /NON avvolti/.test(rr.out) && /StatsView\.swift:\d+ +"Statistiche"/.test(rr.out), rr);
  }
  check("la riga di comando elenca i file completi", /file completi \(nessun testo non avvolto\): App\.swift/.test(r.out), r.out);
  check("ogni voce ha chiave, forma prevista, dove non vuoto, web booleano, contesto", fonte.every((o) => typeof o.chiave === "string" && o.chiave && FORME.has(o.forma) && Array.isArray(o.dove) && o.dove.length && typeof o.web === "boolean" && typeof o.contesto === "string" && o.contesto));
  check("web e' vero esattamente quando la chiave sta in fonte-it.json", fonte.every((o) => o.web === web.has(o.chiave)), fonte.filter((o) => o.web !== web.has(o.chiave)).map((o) => o.chiave));
  const triple = fonte.map((o) => [o.chiave, o.forma, o.contesto].join("|"));
  check("nessun doppione (chiave, forma, contesto)", new Set(triple).size === triple.length);
  check("forma \"interpolata\" solo se la chiave ha segnaposto {n}", fonte.filter((o) => o.forma === "interpolata").every((o) => /\{\d+\}/.test(o.chiave)));
  check("una voce literal non ha segnaposto {n}", fonte.filter((o) => o.forma === "literal").every((o) => !/\{\d+\}/.test(o.chiave)), fonte.filter((o) => o.forma === "literal" && /\{\d+\}/.test(o.chiave)).map((o) => o.chiave));
  const righe = {};
  let righeOk = true, rotta = "";
  for (const o of fonte) for (const d of o.dove) {
    const [f, n] = d.split(":"); righe[f] = righe[f] || fs.readFileSync(path.join(IOS, f), "utf8").split("\n");
    if (!(+n >= 1 && +n <= righe[f].length) || !righe[f][+n - 1].includes('"')) { righeOk = false; rotta = d; }
  }
  check("ogni dove \"File.swift:riga\" punta a una riga che contiene una stringa", righeOk, rotta);
  check("nessuna voce viene da Lingue.swift o LingueTesti.swift", fonte.every((o) => o.dove.every((d) => !/^Lingue(Testi)?\.swift:/.test(d))));
  check("ordine stabile: per chiave, forma, contesto", fonte.every((o, i) => i === 0 || (fonte[i - 1].chiave < o.chiave || (fonte[i - 1].chiave === o.chiave && (fonte[i - 1].forma + "|" + fonte[i - 1].contesto) <= (o.forma + "|" + o.contesto)))));
  {
    // le definizioni delle tabelle di testi non contano come testi non avvolti, tutto il resto sì
    const src = ['let TABS: [(id: String, title: String, icon: String)] = [', '    ("mese", "Questo mese", "calendar"), ("abbonamenti", "Abbonamenti", "creditcard"),', ']', 'let ACCENTS: [(String, String)] = [("#0F8A7A", "Alpino"),', '    ("#D7372F", "Rosso")]',
      'let COST: [Int: String] = [1: "Costo mensile"]', '"musica": CatInfo(name: "Musica", color: "#E0457B", keys: []),', 'Text("Testo vero non avvolto")'].join("\n");
    eq("righeDelleTabelle: TABS (3 righe), ACCENTS (2), COST e CatInfo; non il Text finale", [...est.righeDelleTabelle(src.split("\n"))].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7]);
    const a = est.analizzaFile(src, "X.swift");
    eq("analizzaFile: dalle tabelle non esce nessun testo, dal Text finale sì", a.voci.map((v) => v.chiave), ["Testo vero non avvolto"]);
    const t = mk(); fs.writeFileSync(path.join(t, "V.swift"), 'Text(t.title)\nText(T(t.title))\nlet TABS: [(id: String, title: String, icon: String)] = []\n');
    eq("verificaTabelle: t.title di TABS senza T viene segnalato (riga 1), con T no", est.verificaTabelle(t, ["V.swift"]).map((x) => +x.split(":")[1].split(" ")[0]), [1]);
  }
  {
    // ScorriSeLungo(testo) e' un componente con un testo visibile: un letterale diretto va avvolto in T, con T non resta nulla
    const a = est.analizzaFile('ScorriSeLungo("Segna tutto pagato")\nScorriSeLungo(T("Segna tutto pagato"))\nScorriSeLungo(T("{0} g di ritardo", it.late))\n', "X.swift");
    eq("ScorriSeLungo(\"letterale\") e' un testo non avvolto (contesto ScorriSeLungo); ScorriSeLungo(T(...)) no", a.voci.map((v) => [v.chiave, v.contesto, v.riga]), [["Segna tutto pagato", "ScorriSeLungo", 1]]);
    check("ScorriSeLungo e TestoScorrevole sono classificati in COMPONENTI", !!est.COMPONENTI.ScorriSeLungo && !!est.COMPONENTI.TestoScorrevole);
  }
  eq("le tabelle di testi (PER, COST, CATS, THEMES, ACCENTS, BACKS) sono avvolte in T nei file completi", est.verificaTabelle(IOS), []);
  {
    // verificaTabelle: riconosce le tabelle non avvolte e accetta quelle avvolte
    const t = mk();
    fs.writeFileSync(path.join(t, "V.swift"), [
      'Text(PER[x] ?? "")', 'Text(COST[d.cycle] ?? "Costo")', 'Text(CATS[c]!.name)', 'Text(THEMES[id]!.name)', 'Text(CATS[c.0].map { $0.name } ?? c.0)', "Seg(options: BACKS.map { ($0.0, $0.1) })",
      'Text(COST[d.cycle].map { T($0) } ?? T("Costo"))', 'Text(per(d.cycle, .current))', 'Text(T(CATS[c]!.name))', 'Text(CATS[c.0].map { T($0.name) } ?? c.0)', "Seg(options: BACKS.map { ($0.0, T($0.1)) })", ".accessibilityLabel(T(a.1))", 'let x = PER[1] // PER[1] in un commento',
    ].join("\n") + "\n");
    const v = est.verificaTabelle(t, ["V.swift"]);
    eq("verificaTabelle: segnala le righe non avvolte (1-6 e 13) e nessuna delle avvolte", v.map((x) => +x.split(":")[1].split(" ")[0]), [1, 2, 3, 4, 5, 6, 13]);
  }
  {
    // I4: forme che prima passavano inosservate (String(format:), joined, UserNotifications, """, String(...))
    const chiavi = (src) => est.analizzaFile(src, "X.swift").voci.map((v) => v.chiave);
    eq("String(format: \"Hai %d giorni\", n) e' un testo non avvolto; i formati puri (%.2f, #%02X%02X%02X, %04d-%02d) no",
      chiavi('let a = String(format: "Hai %d giorni rimasti", n)\nlet b = String(format: "%.2f", x)\nlet c = String(format: "#%02X%02X%02X", r, g, b)\nlet d = String(format: "%04d-%02d", y, m)\n'), ["Hai %d giorni rimasti"]);
    eq("joined(separator: \" e \") e' un testo non avvolto; \", \" e \"|\" no",
      chiavi('let a = names.joined(separator: " e ")\nlet b = names.joined(separator: ", ")\nlet c = names.joined(separator: "|")\nlet d = names.joined(separator: T(" e "))\n'), [" e "]);
    eq("UNNotificationAction/Category/MutableNotificationContent: title:/body: letterali sono testi non avvolti, con T no",
      chiavi([
        'let a = UNNotificationAction(identifier: "snooze", title: "Ricordamelo", options: [])',
        'let b = UNNotificationAction(identifier: "snooze2", title: T("Ricordamelo"), options: [])',
        'let c = UNNotificationCategory(identifier: "cat", actions: [], intentIdentifiers: [], hiddenPreviewsBodyPlaceholder: "Nuovo promemoria", options: [])',
        'content.title = "Titolo vero"', 'let m = UNMutableNotificationContent(); m.body = "Corpo vero"',
        'let n = UNNotificationRequest(identifier: "qa-0", content: content, trigger: t)',
      ].join("\n") + "\n").sort(), ["Corpo vero", "Nuovo promemoria", "Ricordamelo", "Titolo vero"]);
    eq("una stringa su piu' righe \"\"\"...\"\"\" che non e' SQL e' un testo non avvolto; quella SQL no",
      chiavi('let a = """\nBenvenuto nella app\ncon due righe\n"""\nlet q = """\nSELECT id FROM abbonamenti WHERE x = 1\n"""\n').map((k) => k.trim()), ["Benvenuto nella app\ncon due righe"]);
    eq("String(\"...\") e String(localized: \"...\") sono testi non avvolti", chiavi('let a = String("Oggi e domani")\nlet b = String(localized: "Domani sera")\nlet c = String(x)\nlet d = String(T("Ieri sera"))\n').sort(), ["Domani sera", "Oggi e domani"]);
    eq("let s = \"oggi\" non e' piu' esentato dalle etichette di altri file (le assegnazioni non creano etichette)",
      est.analizzaFile('if stato == "oggi" { }\nlet s = "oggi"\nlet t = "Oggi presto"\n', "X.swift").nonEstratti.map((x) => x.testo).concat(chiavi('let t = "Oggi presto"\n')), ["oggi", "Oggi presto"]);
    eq("un'etichetta confrontata con == in un altro file esenta le sue occorrenze minuscole", est.analizzaFile('let s = "oggi"\n', "X.swift", est.raccogliEtichette('if stato == "oggi" { }\n')).nonEstratti, []);
    eq("raccogliEtichette: == e chiavi di dizionario creano etichette, let/var e ?? no", [...est.raccogliEtichette('if a == "uno" {}\nlet d = ["due": 1]\nlet x = "tre"\nlet y = z ?? "quattro"\n')].sort(), ["due", "uno"]);
    eq("identificatori con trattino, var x: String = \"no\" e c.v(.we, \"no\") sono ignorati",
      chiavi('let k = "qa-notif-lang"\nlet p = "qa-cat-"\nlet j = "ex-r1"\nvar we: String = "no"\nlet z = c.v(.we, "no")\n'), []);
  }
})();

for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
console.log(`\n== ios-estrai: ${pass} PASS, ${fail} FAIL ==`);
process.exitCode = fail ? 1 : 0;
