// Lingue dei testi nativi di Android (Remabo 3.10).
// Controlla: le 5 cartelle res/values*, stessi nomi in tutte le lingue, nessun valore vuoto, stessi segnaposto,
// niente "ß" in tedesco, regole del francese (spazi non separabili), app_name "Remabo" ovunque,
// nessun letterale italiano rimasto nei .java (tranne le chiavi per window.toast, che devono essere in lingue/fonte-it.json),
// e, se ci sono aapt e android.jar, che le risorse compilino con tutte le lingue (ANDROID_HOME o ANDROID_JAR/AAPT).
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.resolve(__dirname, "../..");
const PROG = process.env.LINGUE_ANDROID_DIR ? path.resolve(process.env.LINGUE_ANDROID_DIR) : path.join(ROOT, "android/progetto"); // LINGUE_ANDROID_DIR: una copia (per provare le mutazioni senza toccare il repository)
const RES = path.join(PROG, "res");
const SRC = path.join(PROG, "src/ch/quoteabbonamenti/app");
let fails = 0;
const ck = (n, c, x) => { console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "   -> " + (typeof x === "string" ? x : JSON.stringify(x)))); if (!c) fails++; };

const LANGS = { it: "values", en: "values-en", de: "values-de", fr: "values-fr", es: "values-es" };

// ---------- 1. cartelle e strings.xml
const xmlPath = (l) => path.join(RES, LANGS[l], "strings.xml");
for (const l of Object.keys(LANGS)) ck(`${LANGS[l]}/strings.xml esiste`, fs.existsSync(xmlPath(l)), xmlPath(l));

const unescape = (v) => v.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\n/g, "\n").replace(/\\(['"@?\\])/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const rawApos = (l) => !fs.existsSync(xmlPath(l)) ? [] : [...fs.readFileSync(xmlPath(l), "utf8").matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)].filter((m) => /(?<!\\)['"]/.test(m[2])).map((m) => m[1]);
function parse(l) {
  if (!fs.existsSync(xmlPath(l))) return null;
  const xml = fs.readFileSync(xmlPath(l), "utf8"), out = [];
  for (const m of xml.matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)) out.push([m[1], unescape(m[2])]);
  return out;
}
const T = {};
for (const l of Object.keys(LANGS)) T[l] = parse(l);
const have = Object.keys(LANGS).filter((l) => T[l]);
const itNames = T.it ? T.it.map((e) => e[0]).sort() : [];
ck("values/strings.xml (italiano) ha almeno 6 testi", itNames.length >= 6, itNames);

// ---------- 2. stessi nomi in tutte le lingue, nessun doppione, nessun valore vuoto
for (const l of have) {
  const names = T[l].map((e) => e[0]);
  ck(`${LANGS[l]}: nessun nome doppio`, new Set(names).size === names.length, names.filter((n, i) => names.indexOf(n) !== i));
  const missing = itNames.filter((n) => !names.includes(n)), extra = names.filter((n) => !itNames.includes(n));
  ck(`${LANGS[l]}: stessa lista di nomi dell'italiano`, !missing.length && !extra.length, { mancanti: missing, inPiu: extra });
  ck(`${LANGS[l]}: nessun valore vuoto`, T[l].every((e) => e[1].trim() !== ""), T[l].filter((e) => e[1].trim() === "").map((e) => e[0]));
}

// ---------- 3. segnaposto uguali (%1$s, %d, ...)
const ph = (v) => (v.match(/%(\d+\$)?[-#+ 0,(]*\d*(\.\d+)?[sdfxXc%]/g) || []).sort().join("|");
for (const l of have) {
  if (l === "it") continue;
  const bad = T[l].filter(([n, v]) => { const it = (T.it.find((e) => e[0] === n) || [, ""])[1]; return ph(v) !== ph(it); }).map((e) => e[0]);
  ck(`${LANGS[l]}: stessi segnaposto dell'italiano`, !bad.length, bad);
}

// ---------- 4. regole per lingua
if (T.de) ck("values-de: nessun \"ß\" (tedesco svizzero: ss)", !T.de.some((e) => e[1].includes("ß")), T.de.filter((e) => e[1].includes("ß")).map((e) => e[0]));
if (T.fr) {
  const bad = T.fr.filter(([, v]) => / [!?:;]/.test(v) || /[^\s ][!?:;]/.test(v.replace(/https?:\S+/g, "")) || /«(?! )/.test(v) || /(?<! )»/.test(v)).map((e) => e[0]);
  ck("values-fr: spazio non separabile (U+00A0) prima di ! ? : ; e dentro « »", !bad.length, bad);
}
for (const l of have) ck(`${LANGS[l]}: app_name resta "Remabo"`, (T[l].find((e) => e[0] === "app_name") || [])[1] === "Remabo", T[l].find((e) => e[0] === "app_name"));
for (const l of have) {
  if (l === "it") continue;
  const same = T[l].filter(([n, v]) => n !== "app_name" && (T.it.find((e) => e[0] === n) || [, null])[1] === v).map((e) => e[0]);
  ck(`${LANGS[l]}: nessun testo rimasto uguale all'italiano`, !same.length, same);
}
for (const l of have) ck(`${LANGS[l]}: apostrofi e virgolette dritti scritti con \\ (aapt rifiuta ' e " nudi)`, !rawApos(l).length, rawApos(l));
for (const l of have) ck(`${LANGS[l]}: nessun apostrofo curvo (solo ' dritto, come nel glossario)`, !T[l].some((e) => e[1].includes("’")), T[l].filter((e) => e[1].includes("’")).map((e) => e[0]));

// ---------- 5. il manifest usa @string/app_name e il codice usa le risorse
const manifest = fs.readFileSync(path.join(PROG, "AndroidManifest.xml"), "utf8");
ck('manifest: android:label="@string/app_name"', /android:label="@string\/app_name"/.test(manifest));

const javaFiles = fs.readdirSync(SRC).filter((f) => f.endsWith(".java"));
const strip = (s) => { // toglie commenti (// e /* */) senza toccare i letterali
  let o = "", i = 0;
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c) j += s[j] === "\\" ? 2 : 1; o += s.slice(i, j + 1); i = j + 1; }
    else if (c === "/" && d === "/") { while (i < s.length && s[i] !== "\n") i++; }
    else if (c === "/" && d === "*") { const j = s.indexOf("*/", i + 2); i = j < 0 ? s.length : j + 2; }
    else { o += c; i++; }
  }
  return o;
};
const SRCS = {};
for (const f of javaFiles) SRCS[f] = strip(fs.readFileSync(path.join(SRC, f), "utf8"));
const allJava = Object.values(SRCS).join("\n");
const used = new Set([...allJava.matchAll(/R\.string\.(\w+)/g)].map((m) => m[1]));
ck("Java: ogni R.string.xxx usata esiste in strings.xml", [...used].every((n) => itNames.includes(n)), [...used].filter((n) => !itNames.includes(n)));
ck("Java: ogni testo di strings.xml (tranne app_name) è usato dal codice", itNames.filter((n) => n !== "app_name").every((n) => used.has(n)), itNames.filter((n) => n !== "app_name" && !used.has(n)));

// ---------- 6. nessun letterale italiano nei .java
// Letterali ammessi: nomi tecnici e il marchio. Tutto il resto con parole o lettere accentate è un testo da portare in strings.xml.
const ALLOWED_BRAND = new Set(["Remabo", "Android"]);
const ITA = new Set(("scadenza scade scadute pagare pagato pagata pagati pagamento pagamenti promemoria sblocca sblocco importazione annullata annullato consentito " +
  "impossibile leggere troppo grande ricordamelo domani oggi hai tuoi tuo tua abbonamento abbonamenti notifica notifiche rinnovo disdetta sollecito incassare " +
  "controllare vedere segna apri nessuna nessuno aprire questo questa mese giorno giorni ancora tutti tutto sono anche della dello nella nelle degli").split(" "));
const literals = (src) => [...src.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]);
const looksHuman = (s) => {
  if (ALLOWED_BRAND.has(s)) return false;
  if (/window\.|^file:|^https?:|^sms:|^android\.|^ch\.|^\^|^application\/|^text\/|^\.\w+$|^\[\^/.test(s)) return false; // JS, URL, azioni, regex, mime
  if (/[À-ÿ…’“”«»]/.test(s)) return true;                              // lettere accentate o punteggiatura da testo
  if (/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(s)) return true;               // due o più parole (anche "da pagare")
  if (s.toLowerCase().split(/[^a-zà-ÿ]+/).some((w) => ITA.has(w))) return true; // parola italiana anche tutta minuscola ("scadenza")
  if (/^[A-Z][a-z]{3,}$/.test(s)) return true;                          // una parola con la maiuscola ("Pagato")
  return false;
};
// prova del rilevatore: deve riconoscere i testi italiani di prima
for (const s of ["scadenza", "da pagare", "paga entro domani", "Pagato", "Ricordamelo domani", "Hai pagamenti da controllare", "Promemoria quote", "Sblocca per vedere i tuoi abbonamenti e i pagamenti", "Nessuna app può aprire questo link"])
  ck(`rilevatore: riconosce "${s}" come testo umano`, looksHuman(s));
for (const s of ["Remabo", "quote", "n_", "window.onBack ? window.onBack() : false", "ch.quoteabbonamenti.app.NOTIFY", "UTF-8", "import-backup", "[]", "\\n"])
  ck(`rilevatore: lascia stare "${s}"`, !looksHuman(s));

// messaggi per la pagina: window.toast('Chiave italiana') e importFailed("Chiave italiana")
const toastKeys = [];
for (const f of javaFiles) {
  for (const m of SRCS[f].matchAll(/window\.toast\s*&&\s*window\.toast\('((?:[^'\\]|\\.)*)'\)/g)) toastKeys.push([f, m[1].replace(/\\'/g, "'")]);
  for (const m of SRCS[f].matchAll(/importFailed\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) toastKeys.push([f, m[1]]);
}
const ALLOWED_TOASTS = [
  "Link non consentito", "Nessuna app può aprire questo link", "Importazione annullata", "Impossibile leggere il file",
  "File troppo grande (massimo 10 MB): non è un backup di Remabo",
  "Nessuna app per scegliere un file",
];
ck("messaggi per la pagina: trovati nel codice", toastKeys.length >= 5, toastKeys);
ck("messaggi per la pagina: esattamente l'elenco consentito", JSON.stringify([...new Set(toastKeys.map((k) => k[1]))].sort()) === JSON.stringify([...ALLOWED_TOASTS].sort()), toastKeys.map((k) => k[1]));
const fonte = JSON.parse(fs.readFileSync(path.join(ROOT, "lingue/fonte-it.json"), "utf8"));
const fonteKeys = new Set(Array.isArray(fonte) ? fonte : Object.keys(fonte));
const dict = {};
for (const l of ["en", "de", "fr", "es"]) dict[l] = JSON.parse(fs.readFileSync(path.join(ROOT, `lingue/${l}.json`), "utf8"));
for (const k of ALLOWED_TOASTS) {
  ck(`chiave per toast "${k}": identica a una chiave di lingue/fonte-it.json`, fonteKeys.has(k), "la pagina non saprebbe tradurla");
  const miss = Object.keys(dict).filter((l) => !dict[l][k] || dict[l][k] === k);
  ck(`chiave per toast "${k}": tradotta in en, de, fr, es`, !miss.length, miss);
}
// ogni altro letterale con aspetto di testo per persone è un errore
const toastSet = new Set(ALLOWED_TOASTS);
for (const f of javaFiles) {
  const bad = literals(SRCS[f]).filter((s) => !toastSet.has(s.replace(/\\'/g, "'")) && looksHuman(s));
  ck(`${f}: nessun letterale italiano (testi in strings.xml)`, !bad.length, bad);
}
// i letterali dentro window.toast(...) sono dentro una stringa JS: li controllo a parte (sono già nell'elenco consentito)
// tutti i testi passano da Texts.get(contesto, R.string.xxx): nessun getString diretto (aggirerebbe la scelta della lingua)
const outside = javaFiles.filter((f) => f !== "Texts.java");
const direct = outside.filter((f) => /\bget(String|Text|Quantity\w*)\s*\(\s*R\.|\bgetResources\s*\(\s*\)\s*\.get(String|Text)/.test(SRCS[f]));
ck("Java: nessun getString/getText diretto fuori da Texts.java", !direct.length, direct);
const rUses = outside.reduce((a, f) => a + (SRCS[f].match(/R\.string\.\w+/g) || []).length, 0);
const viaTexts = outside.reduce((a, f) => a + (SRCS[f].match(/Texts\.get\(\s*[\w.]+\s*,\s*R\.string\.\w+\s*\)/g) || []).length, 0);
ck("Java: ogni R.string.xxx è argomento di Texts.get(contesto, R.string.xxx)", rUses > 0 && rUses === viaTexts, { usi: rUses, viaTexts });

// ---------- 6b. scelta della lingua: Texts.java (statica + prova JVM sugli stessi casi di pickLang in index.html)
const textsSrc = fs.existsSync(path.join(SRC, "Texts.java")) ? fs.readFileSync(path.join(SRC, "Texts.java"), "utf8") : "";
const textsCode = strip(textsSrc);
ck("Texts.java: esiste", textsSrc !== "");
ck("Texts.java: le 5 lingue it, en, de, fr, es", ["it", "en", "de", "fr", "es"].every((l) => new RegExp(`equals\\("${l}"\\)`).test(textsCode)));
ck('Texts.java: lingua non prevista -> "en" (return "en")', /return\s+"en"\s*;/.test(textsCode));
ck("Texts.java: per le lingue non previste le risorse vengono lette in inglese (createConfigurationContext + Locale.ENGLISH)", /createConfigurationContext\(/.test(textsCode) && /setLocale\(\s*Locale\.ENGLISH\s*\)/.test(textsCode) && /pick\(\s*phone\s*\)\.equals\(\s*phone\s*\)/.test(textsCode));
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const CASES = ["it", "it-CH", "it-IT", "de", "de-AT", "de-CH", "fr", "fr-CA", "es", "es-MX", "en", "en-US", "en-GB", "pt-BR", "ja", "zh-Hant-TW", "", "und", "DE-at"];
function javaPick() {
  const m = textsSrc.match(/\/\/ PICK-START[^\n]*\n([\s\S]*?)\/\/ PICK-END/);
  ck("Texts.java: blocco PICK-START/PICK-END (la scelta della lingua, senza Android) presente", !!m);
  if (!m) return null;
  let javac = null;
  try { javac = cp.execSync("command -v javac", { encoding: "utf8" }).trim(); } catch (e) { }
  if (!javac) { console.log("SKIP  javac non trovato: prova JVM della scelta lingua saltata"); return null; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lingue-pick-"));
  try {
    const cases = CASES.map((c) => JSON.stringify(c)).join(", ");
    fs.writeFileSync(path.join(tmp, "PickProva.java"), `import java.util.Locale;\npublic class PickProva {\n${m[1]}\n  public static void main(String[] a) { String[] cs = {${cases}}; for (String c : cs) System.out.println(c + "\\t" + pick(c)); System.out.println("null\\t" + pick(null)); }\n}\n`);
    const c = cp.spawnSync(javac, ["-nowarn", "-d", tmp, path.join(tmp, "PickProva.java")], { encoding: "utf8" });
    if (c.status !== 0) { ck("Texts.pick: compila con javac", false, c.stderr); return null; }
    const r = cp.spawnSync("java", ["-cp", tmp, "PickProva"], { encoding: "utf8" });
    if (r.status !== 0) { ck("Texts.pick: gira con java", false, r.stderr); return null; }
    const out = {}; for (const line of r.stdout.split("\n")) { const i = line.indexOf("\t"); if (i >= 0) out[line.slice(0, i)] = line.slice(i + 1).trim(); }
    return out;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
const jp = javaPick();
if (jp) {
  const LANGSEL = (html.match(/const LANGS\s*=\s*(\[[^\]]*\])/) || [])[1], pl = (html.match(/function pickLang\(setting, navLang\) \{[\s\S]*?\n\}/) || [])[0];
  ck("index.html: trovati LANGS e pickLang", !!LANGSEL && !!pl);
  if (LANGSEL && pl) {
    const pickLang = new Function(`const LANGS = ${LANGSEL}; ${pl}; return pickLang;`)();
    const diff = CASES.filter((c) => jp[c] !== pickLang("auto", c)).map((c) => `${JSON.stringify(c)}: Java ${jp[c]} / pagina ${pickLang("auto", c)}`);
    ck("Texts.pick = pickLang('auto', …) di index.html su it-CH, de-AT, fr-CA, es-MX, en-US, pt-BR, ja, vuota…", !diff.length, diff);
    ck("Texts.pick: it-CH -> it, de-AT -> de, fr-CA -> fr, es-MX -> es, en-US -> en", jp["it-CH"] === "it" && jp["de-AT"] === "de" && jp["fr-CA"] === "fr" && jp["es-MX"] === "es" && jp["en-US"] === "en", jp);
    ck("Texts.pick: pt-BR, ja, vuota, und, null -> en", ["pt-BR", "ja", "", "und", "null"].every((c) => jp[c] === "en"), jp);
  }
}

// ---------- 6c. le etichette delle notifiche seguono la lingua dell'app: la pagina manda "snooze", Notifier lo usa
ck('index.html: buildScheduleRaw manda snooze: T("Ricordamelo domani") (promemoria e solleciti)', (html.match(/snooze: T\("Ricordamelo domani"\)/g) || []).length === 2, (html.match(/snooze: T\("Ricordamelo domani"\)/g) || []).length);
ck('lingue/fonte-it.json: chiave "Ricordamelo domani" presente', fonteKeys.has("Ricordamelo domani"));
const notifierSrc = SRCS["Notifier.java"] || "";
ck('Notifier.java: legge "snooze" e se manca, è null o è vuoto ripiega su Texts.get (mai "null")', /isNull\("snooze"\)/.test(notifierSrc) && /optString\("snooze",\s*""\)\.trim\(\)/.test(notifierSrc) && /snoozeLabel\.isEmpty\(\)/.test(notifierSrc) && /notif_action_snooze/.test(notifierSrc));
for (const l of ["en", "de", "fr", "es"]) if (T[l]) {
  const v = (n) => (T[l].find((e) => e[0] === n) || [])[1];
  ck(`${LANGS[l]}: "Ricordamelo domani" e "Pagato" uguali alle traduzioni della pagina (lingue/${l}.json)`, v("notif_action_snooze") === dict[l]["Ricordamelo domani"] && v("notif_action_paid") === dict[l]["Pagato"], { snooze: [v("notif_action_snooze"), dict[l]["Ricordamelo domani"]], paid: [v("notif_action_paid"), dict[l]["Pagato"]] });
}

// ---------- 7. le risorse compilano con tutte le lingue (aapt + android.jar, se ci sono)
function findTool() {
  const home = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  const exe = (p) => p && fs.existsSync(p) ? p : null;
  let aapt = exe(process.env.AAPT), jar = exe(process.env.ANDROID_JAR);
  const pick = (dir, pre) => { try { return fs.readdirSync(dir).filter((x) => x.startsWith(pre)).sort((a, b) => parseInt(b.split(/[-.]/)[1] || 0) - parseInt(a.split(/[-.]/)[1] || 0)); } catch (e) { return []; } };
  if (!aapt && home) { const d = pick(path.join(home, "build-tools"), ""); for (const v of d.sort().reverse()) { aapt = exe(path.join(home, "build-tools", v, "aapt")); if (aapt) break; } }
  if (!aapt) { try { aapt = cp.execSync("command -v aapt", { encoding: "utf8" }).trim() || null; } catch (e) { } }
  if (!jar && home) { for (const p of pick(path.join(home, "platforms"), "android-")) { const j = path.join(home, "platforms", p, "android.jar"); if (parseInt(p.split("-")[1]) >= 31 && fs.existsSync(j)) { jar = j; break; } } }
  return { aapt, jar };
}
const { aapt, jar } = findTool();
if (!aapt || !jar) console.log("SKIP  aapt/android.jar non trovati (imposta ANDROID_HOME o AAPT e ANDROID_JAR): compilazione delle risorse saltata");
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lingue-aapt-"));
  try {
    const apk = path.join(tmp, "res.apk");
    const r = cp.spawnSync(aapt, ["package", "-f", "-M", path.join(PROG, "AndroidManifest.xml"), "-S", RES, "-I", jar, "-F", apk], { encoding: "utf8" });
    ck("aapt: le risorse compilano (manifest + res/ con tutte le lingue)", r.status === 0, (r.stdout || "") + (r.stderr || ""));
    if (r.status === 0) {
      const cfg = cp.spawnSync(aapt, ["dump", "configurations", apk], { encoding: "utf8" }).stdout.split("\n").map((x) => x.trim());
      for (const l of ["en", "de", "fr", "es"]) ck(`aapt: l'APK contiene la lingua ${l}`, cfg.some((x) => x === l || x.startsWith(l + "-")), cfg.filter((x) => /^[a-z]{2}\b/.test(x)));
      const dump = cp.spawnSync(aapt, ["dump", "resources", apk], { encoding: "utf8" }).stdout;
      // per ogni configurazione (default, en, de, fr, es) ci sono tutti i nomi
      const byCfg = {}; let cur = null;
      for (const line of dump.split("\n")) {
        if (/^\s*type /.test(line)) cur = null;
        const c = line.match(/^\s*config ([^:]*):\s*$/); if (c) { cur = c[1].trim(); byCfg[cur] = byCfg[cur] || new Set(); continue; }
        const r = line.match(/^\s*resource 0x[0-9a-f]+ ch\.quoteabbonamenti\.app:string\/(\w+):/);
        if (r && cur) byCfg[cur].add(r[1]);
      }
      for (const cfgName of ["(default)", "en", "de", "fr", "es"]) {
        const got = byCfg[cfgName] || new Set(), miss = itNames.filter((n) => !got.has(n));
        ck(`aapt: configurazione ${cfgName} con tutti i ${itNames.length} testi`, itNames.length > 0 && !miss.length, miss);
      }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

process.exit(fails ? 1 : 0);
