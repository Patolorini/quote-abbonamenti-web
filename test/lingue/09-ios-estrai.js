// Task 10a: estrazione dei testi italiani delle schermate iPhone (lingue/ios-estrai.js -> lingue/ios-fonte.json + lingue/ios-non-estratti.txt).
// Uso: node test/lingue/09-ios-estrai.js   (solo Node, niente Playwright, non compila Swift)
//
//  (A) input sintetico: literal, interpolata (segnaposto e tipi), componente personalizzato (String), ramo di ?:, store.show, placeholder, accessibilityLabel,
//      singolare/plurale; commenti, simboli SF, chiavi UserDefaults, colori, URL, "Remabo"/"CHF", Text(verbatim:) e testi gia' passati da T() sono ignorati;
//      una stringa che lo script non sa classificare finisce in ios-non-estratti.txt;
//  (B) verificaComponenti(): un parametro String di un componente non classificato e' segnalato (e la riga di comando esce con errore);
//  (C) i file nel repository (lingue/ios-fonte.json, lingue/ios-non-estratti.txt) sono identici a quelli rigenerati adesso dai sorgenti Swift e da fonte-it.json;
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
  const r = run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: out });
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
  check("ios-non-estratti.txt elenca quello che non sa classificare (xyzabc, con file:riga)", /Demo\.swift:\d+\t[^\t]+\t"xyzabc"/.test(non), non);
  check("ios-non-estratti.txt non elenca le stringhe ignorate o classificate", !/Ciao mondo|pinFails|checkmark/.test(non), non);
  const st = est.statistiche(fonte);
  check("statistiche: chiavi distinte = voci con chiavi diverse e web+soloIphone = chiavi", st.web + st.soloIphone === st.chiavi && st.web >= 4, st);

  // ordine e rigenerazione
  const out2 = path.join(dir, "out2"); run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: out2 });
  check("rigenerato due volte e' identico (deterministico)", fs.readFileSync(path.join(out2, "ios-fonte.json"), "utf8") === fs.readFileSync(path.join(out, "ios-fonte.json"), "utf8") && fs.readFileSync(path.join(out2, "ios-non-estratti.txt"), "utf8") === non);

  // ---------------------------------------------------------------- (B) un componente nuovo non classificato e' segnalato
  fs.appendFileSync(path.join(ios, "Components.swift"), "struct Nuovo: View {\n    let titolo: String\n    var body: some View { Text(titolo) }\n}\n");
  const manca = est.verificaComponenti(ios);
  check("verificaComponenti: Nuovo.titolo (String) non classificato e' segnalato", manca.length === 1 && /Nuovo\.titolo/.test(manca[0]) && !manca.some((m) => /Badge\.kind|SecFoot|SecHead/.test(m)), manca);
  const r3 = run({ IOS_SRC: ios, LINGUE_DIR: ling, OUT: path.join(dir, "out3") });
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
  check("ci sono almeno 300 chiavi distinte", new Set(fonte.map((o) => o.chiave)).size >= 300, new Set(fonte.map((o) => o.chiave)).size);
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
  check("le chiavi di una voce \"string-non-localizzabile\" nei componenti noti sono tutte presenti (SecFoot, SecHead, TopBar)", ["SecFoot", "SecHead", "TopBar"].every((c) => fonte.some((o) => o.contesto === c && o.forma === "string-non-localizzabile")));
})();

for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
console.log(`\n== ios-estrai: ${pass} PASS, ${fail} FAIL ==`);
process.exitCode = fail ? 1 : 0;
