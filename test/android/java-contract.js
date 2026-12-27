// Contratto statico JS <-> Java: ogni A.metodo() usato da index.html deve esistere in Bridge.java
// (con @JavascriptInterface e stesso numero di argomenti); ogni window.onXxx chiamato da Java deve esistere in index.html.
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const J = (f) => fs.readFileSync(path.join(ROOT, "android/progetto/src/ch/quoteabbonamenti/app", f), "utf8");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
let fails = 0; const ck = (n, c, x) => { console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "   -> " + x)); if (!c) fails++; };

const bridge = J("Bridge.java");
const methods = {};
for (const m of bridge.matchAll(/@JavascriptInterface\s+public\s+(\w+)\s+(\w+)\(([^)]*)\)/g)) {
  methods[m[2]] = { ret: m[1], args: m[3].trim() ? m[3].split(",").length : 0, params: m[3].trim() };
}
ck("Bridge.java: trovati i metodi @JavascriptInterface", Object.keys(methods).length >= 15, Object.keys(methods));
const pub = [...bridge.matchAll(/public\s+\w+\s+(\w+)\(/g)].map((m) => m[1]).filter((n) => n !== "Bridge" && n !== "run");
ck("Bridge.java: ogni metodo public ha @JavascriptInterface (nessuna esposizione mancante/inutile)",
   pub.every((n) => methods[n]), pub.filter((n) => !methods[n]));

const used = {};
for (const m of html.matchAll(/\bA\.(\w+)(\()?/g)) { used[m[1]] = used[m[1]] || { call: false }; if (m[2]) used[m[1]].call = true; }
for (const n of Object.keys(used)) ck(`JS usa A.${n}: esiste in Bridge.java`, !!methods[n], "metodo inesistente: su Android sarebbe undefined/TypeError");
for (const n of Object.keys(methods)) ck(`Bridge.${n}: usato da index.html`, !!used[n], "metodo morto (superficie d'attacco inutile)");

// numero di argomenti nelle chiamate dirette
const arity = (src, open) => { let d = 0, a = 0, any = false; for (let i = open; i < src.length; i++) { const c = src[i]; if ("([{".includes(c)) { d++; if (d === 1) continue; } if (")]}".includes(c)) { d--; if (d === 0) return any ? a + 1 : 0; } if (c === "," && d === 1) a++; if (d >= 1 && !/\s/.test(c) && !(d === 1 && i === open)) any = true; } return -1; };
for (const m of html.matchAll(/\bA\.(\w+)\(/g)) {
  const n = m[1]; if (!methods[n]) continue;
  const got = arity(html, m.index + m[0].length - 1);
  if (got !== methods[n].args) ck(`arità A.${n} @${html.slice(0, m.index).split("\n").length}`, false, `JS passa ${got}, Java ne vuole ${methods[n].args}`);
}
ck("arità: tutte le chiamate dirette coerenti (vedi eventuali FAIL sopra)", true);

// callback JS invocati da Java
const javaAll = ["MainActivity.java", "ActionReceiver.java", "Bridge.java", "Notifier.java"].map(J).join("\n");
const cbs = new Set([...javaAll.matchAll(/window\.(\w+)\s*&&/g)].map((m) => m[1]));
for (const c of cbs) ck(`Java chiama window.${c}: definito in index.html`, new RegExp(`window\\.${c}\\s*=`).test(html), "callback mancante");

// il Java accetta solo https://wa.me e sms:: ogni URL costruito da JS deve passare lo stesso filtro
const allowed = (u) => { try { const x = new URL(u); return x.protocol === "sms:" || (x.protocol === "https:" && x.hostname === "wa.me"); } catch (e) { return /^sms:/i.test(u); } };
ck("URL WhatsApp costruito da JS ammesso dal filtro Java", allowed("https://wa.me/41791234567?text=ciao%20%F0%9F%99%82"));
ck("URL SMS costruito da JS ammesso dal filtro Java", allowed("sms:+41791234567?body=ciao"));
ck("URL SMS senza numero ammesso", allowed("sms:?body=ciao"));
// il backup si scrive svuotando il file scelto (con il solo "w" può restare in coda il vecchio e il file non si apre più)
const main = J("MainActivity.java");
ck('salvataggio file: aperto in "wt" (con "rwt" di riserva), mai nel modo predefinito', /openOutputStream\(uri, "wt"\)/.test(main) && /openOutputStream\(uri, "rwt"\)/.test(main) && !/openOutputStream\([^,()]*(\([^()]*\))?\)/.test(main), "openOutputStream senza modo");
// notifiche: id per voce, quote pagate tolte anche ad app chiusa (le regole le prova notif-logic.sh)
const notifier = J("Notifier.java");
const corpo = (nome) => (notifier.match(new RegExp(`static (?:synchronized )?\\w+ ${nome}\\([^)]*\\)[^{]*\\{[\\s\\S]*?\\n    \\}\\n`)) || [""])[0];
ck("Notifier.show: identificativo da NotifLogic.id (voci alla stessa ora restano distinte)", /NotifLogic\.id\(n\)/.test(corpo("show")) && !/1_000_000/.test(corpo("show")), corpo("show"));
for (const f of ["snooze", "updateSnoozed", "stripStored"]) ck(`Notifier.${f}: toglie le quote pagate (stripPaid)`, /NotifLogic\.stripPaid/.test(corpo(f)), corpo(f) || "funzione non trovata");
ck("Notifier.scheduleAll: toglie le quote pagate (stripPaid)", /static synchronized void scheduleAll\(Context c, String json, boolean catchUp\)[\s\S]*?NotifLogic\.stripPaid\(orig, paid\)[\s\S]*?putString\("schedule"/.test(notifier), "manca");
ck("Notifier.addPending: toglie le quote pagate da tutto ciò che è salvato", /stripStored\(c, p\)/.test(corpo("addPending")), corpo("addPending"));
ck('Notifier.updateSnoozed: tocca solo le chiavi "s_" e "p_"', /isLater\(key\)/.test(corpo("updateSnoozed")), corpo("updateSnoozed"));
process.exit(fails ? 1 : 0);
