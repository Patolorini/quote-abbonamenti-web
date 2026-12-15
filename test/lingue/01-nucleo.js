// Prove del nucleo delle lingue (T, Tn, pickLang, setLang, impostazione lang). Uso: node test/lingue/01-nucleo.js
// Richiede Playwright: NODE_PATH=$(npm root -g) node test/lingue/01-nucleo.js
const L = require("../funzionali/lib.js");
const FONTE = require("../../lingue/fonte-it.json"); // le chiavi italiane che ogni dizionario deve avere
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);

  // --- pickLang
  const pk = (s, n) => ev(([s, n]) => pickLang(s, n), [s, n]);
  L.eq("LANGS", await ev(() => LANGS), ["it", "en", "de", "fr", "es"]);
  L.eq("pickLang auto de-AT -> de", await pk("auto", "de-AT"), "de");
  L.eq("pickLang auto en-US -> en", await pk("auto", "en-US"), "en");
  L.eq("pickLang auto fr-CA -> fr", await pk("auto", "fr-CA"), "fr");
  L.eq("pickLang auto es-MX -> es", await pk("auto", "es-MX"), "es");
  L.eq("pickLang auto pt-BR -> en", await pk("auto", "pt-BR"), "en");
  L.eq("pickLang auto ja -> en", await pk("auto", "ja"), "en");
  L.eq("pickLang auto '' -> en", await pk("auto", ""), "en");
  L.eq("pickLang auto undefined -> en", await pk("auto", undefined), "en");
  L.eq("pickLang auto it-CH -> it", await pk("auto", "it-CH"), "it");
  L.eq("pickLang auto maiuscole DE-ch -> de", await pk("auto", "DE-ch"), "de");
  L.eq("pickLang esplicito fr vince su de", await pk("fr", "de"), "fr");
  L.eq("pickLang impostazione non valida segue il telefono", await pk("xx", "de"), "de");

  // --- T
  L.eq("T italiano con {0}", await ev(() => { setLang("it"); return T("Ciao {0}", "Ana"); }), "Ciao Ana");
  L.eq("T {0} e {1}", await ev(() => T("{0} e {1}", "a", 2)), "a e 2");
  L.eq("T chiave senza segnaposto", await ev(() => T("Segna tutto pagato")), "Segna tutto pagato");
  L.eq("T chiave assente in de -> italiano", await ev(() => { setLang("de"); return T("Chiave inesistente"); }), "Chiave inesistente");
  L.check("T mai undefined", (await ev(() => T("Altra chiave {0}", 3))) === "Altra chiave 3");
  L.eq("T usa il dizionario", await ev(() => { I18N.de["Prova dizionario {0}"] = "Wörterbuch {0}"; const r = T("Prova dizionario {0}", 7); delete I18N.de["Prova dizionario {0}"]; return r; }), "Wörterbuch 7");
  L.eq("T: la chiave del dizionario di un'altra lingua non vale (en cade sull'italiano)", await ev(() => { I18N.de["Prova dizionario {0}"] = "Wörterbuch {0}"; setLang("en"); const r = T("Prova dizionario {0}", 7); delete I18N.de["Prova dizionario {0}"]; return r; }), "Prova dizionario 7");
  // blocco I18N: marcatori una sola volta, struttura a 4 lingue, ogni lingua con tutte le chiavi della fonte (e nessuna in piu')
  const txt = await ev(() => fetch("/index.html").then((r) => r.text()));
  const a = txt.indexOf("/*I18N-START*/"), z = txt.indexOf("/*I18N-END*/");
  L.check("blocco I18N con marcatori (uno solo, START prima di END)", a > 0 && z > a && txt.indexOf("/*I18N-START*/", a + 1) < 0 && txt.indexOf("/*I18N-END*/", z + 1) < 0);
  L.check("blocco I18N: 'const I18N = {' con en, de, fr, es in questo ordine", /\/\*I18N-START\*\/\nconst I18N = \{\nen:\{\n[\s\S]*\n\},\nde:\{\n[\s\S]*\n\},\nfr:\{\n[\s\S]*\n\},\nes:\{\n[\s\S]*\n\}\n\};\n\/\*I18N-END\*\//.test(txt.slice(a, z + 12)));
  L.eq("I18N: lingue en, de, fr, es (nessuna 'it')", await ev(() => Object.keys(I18N)), ["en", "de", "fr", "es"]);
  L.check("fonte-it.json: " + FONTE.length + " chiavi, senza doppioni", FONTE.length === 473 && new Set(FONTE).size === FONTE.length);
  for (const l of ["en", "de", "fr", "es"]) {
    const r = await ev(([l, fonte]) => { const d = I18N[l], ks = Object.keys(d); return { n: ks.length, mancano: fonte.filter((k) => !Object.prototype.hasOwnProperty.call(d, k)), inPiu: ks.filter((k) => !fonte.includes(k)), nonTesto: ks.filter((k) => typeof d[k] !== "string" || !d[k]) }; }, [l, FONTE]);
    L.eq("I18N." + l + ": " + FONTE.length + " chiavi = fonte-it.json (nessuna mancante, nessuna in piu', tutte testi non vuoti)", [r.n, r.mancano, r.inPiu, r.nonTesto], [FONTE.length, [], [], []]);
  }
  L.eq("window.__chiavi (Set) raccoglie le chiavi", await ev(() => { window.__chiavi = new Set(); setLang("it"); window.__chiavi.clear(); /* setLang ridisegna: i testi del guscio non contano qui */ T("Chiave A"); T("Chiave B {0}", 1); Tn(2, "uno", "{0} due"); const r = [...window.__chiavi]; delete window.__chiavi; return r; }), ["Chiave A", "Chiave B {0}", "uno", "{0} due"]);
  L.check("senza window.__chiavi T non fallisce", await ev(() => { delete window.__chiavi; return T("X") === "X"; }));

  // --- Tn
  // Le prove della regola non usano il testo tradotto vero: il dizionario della lingua e' sostituito (e poi rimesso) con uno di prova, vuoto o con le frasi indicate.
  const tn = (lang, n) => ev(([lang, n]) => { const salvato = I18N[lang]; if (lang !== "it") I18N[lang] = {}; try { setLang(lang); return Tn(n, "{0} persona in ritardo", "{0} persone in ritardo"); } finally { if (lang !== "it") I18N[lang] = salvato; } }, [lang, n]);
  L.eq("Tn it 0", await tn("it", 0), "0 persone in ritardo");
  L.eq("Tn it 1", await tn("it", 1), "1 persona in ritardo");
  L.eq("Tn it 2", await tn("it", 2), "2 persone in ritardo");
  L.eq("Tn it 5", await tn("it", 5), "5 persone in ritardo");
  L.eq("Tn fr 0 (singolare)", await tn("fr", 0), "0 persona in ritardo");
  L.eq("Tn fr 1", await tn("fr", 1), "1 persona in ritardo");
  L.eq("Tn fr 2", await tn("fr", 2), "2 persone in ritardo");
  L.eq("Tn fr 5", await tn("fr", 5), "5 persone in ritardo");
  L.eq("Tn de 0 (plurale)", await tn("de", 0), "0 persone in ritardo");
  L.eq("Tn en 1", await tn("en", 1), "1 persona in ritardo");
  L.eq("Tn es 5", await tn("es", 5), "5 persone in ritardo");
  L.eq("Tn con altri valori dopo i due testi ({1}, {2}...)", await ev(() => { setLang("it"); return [Tn(1, "{0} mese · {1}", "{0} mesi · {1}", "CHF 5.00"), Tn(3, "{0} mese · {1} {2}", "{0} mesi · {1} {2}", "CHF 5.00", "x")]; }), ["1 mese · CHF 5.00", "3 mesi · CHF 5.00 x"]);
  L.eq("Tn passa dal dizionario", await ev(() => { const salvato = I18N.en; I18N.en = { "{0} persona in ritardo": "{0} person late", "{0} persone in ritardo": "{0} people late" }; try { setLang("en"); return [Tn(0, "{0} persona in ritardo", "{0} persone in ritardo"), Tn(1, "{0} persona in ritardo", "{0} persone in ritardo"), Tn(2, "{0} persona in ritardo", "{0} persone in ritardo")]; } finally { I18N.en = salvato; } }), ["0 people late", "1 person late", "2 people late"]);
  L.eq("Tn con i dizionari veri (en/de/fr/es): 0, 1 e 2 sono nella lingua giusta, mai italiano, mai undefined", await ev(() => { const r = {}; for (const l of ["en", "de", "fr", "es"]) { setLang(l); r[l] = [0, 1, 2].map((n) => Tn(n, "{0} persona in ritardo", "{0} persone in ritardo")); } return r; }), { en: ["0 people late", "1 person late", "2 people late"], de: ["0 Personen überfällig", "1 Person überfällig", "2 Personen überfällig"], fr: ["0 personne en retard", "1 personne en retard", "2 personnes en retard"], es: ["0 personas con retraso", "1 persona con retraso", "2 personas con retraso"] });
  // regola francese dello zero: solo se la forma singolare ha {0}
  L.eq("Tn fr 0 con 'one' senza {0} ('1 promemoria') usa la forma plurale tradotta, con n=0 (non '1 rappel')", await ev(() => { const salvato = I18N.fr; I18N.fr = { "1 promemoria": "1 rappel", "{0} promemoria": "{0} rappels" }; try { setLang("fr"); return [0, 1, 2].map((n) => Tn(n, "1 promemoria", "{0} promemoria")); } finally { I18N.fr = salvato; } }), ["0 rappels", "1 rappel", "2 rappels"]);
  L.eq("Tn fr 0 con 'one' senza {0} e dizionario fr vuoto: '0 promemoria' (non '1 promemoria')", await ev(() => { const salvato = I18N.fr; I18N.fr = {}; try { setLang("fr"); return [0, 1, 2].map((n) => Tn(n, "1 promemoria", "{0} promemoria")); } finally { I18N.fr = salvato; } }), ["0 promemoria", "1 promemoria", "2 promemoria"]);
  L.eq("Tn fr 0 con 'one' con {0} ('{0} giorno') usa ancora 'one' (regola invariata)", await ev(() => { const salvato = I18N.fr; I18N.fr = { "{0} giorno": "{0} jour", "{0} giorni": "{0} jours" }; try { setLang("fr"); return [0, 1, 2].map((n) => Tn(n, "{0} giorno", "{0} giorni")); } finally { I18N.fr = salvato; } }), ["0 jour", "1 jour", "2 jours"]);
  L.eq("Tn n=1 usa 'one' in ogni lingua (con e senza {0})", await ev(() => { const salvato = { en: I18N.en, de: I18N.de, fr: I18N.fr, es: I18N.es }, r = []; try { for (const l of ["en", "de", "fr", "es"]) I18N[l] = {}; for (const l of ["it", "en", "de", "fr", "es"]) { setLang(l); r.push(Tn(1, "1 promemoria", "{0} promemoria"), Tn(1, "{0} giorno", "{0} giorni")); } } finally { Object.assign(I18N, salvato); } return r; }), ["1 promemoria", "1 giorno", "1 promemoria", "1 giorno", "1 promemoria", "1 giorno", "1 promemoria", "1 giorno", "1 promemoria", "1 giorno"]);
  L.eq("Tn: 'one' senza {0} e n=0 in it/en/de/es e' sempre il plurale", await ev(() => { const salvato = { en: I18N.en, de: I18N.de, es: I18N.es }, r = []; try { for (const l of ["en", "de", "es"]) I18N[l] = {}; for (const l of ["it", "en", "de", "es"]) { setLang(l); r.push(Tn(0, "1 promemoria", "{0} promemoria")); } } finally { Object.assign(I18N, salvato); } return r; }), ["0 promemoria", "0 promemoria", "0 promemoria", "0 promemoria"]);

  // --- sanitize e impostazione lang
  const sl = (v) => ev((v) => sanitize({ settings: { lang: v } }).settings.lang, v);
  L.eq("sanitize lang 'xx' -> auto", await sl("xx"), "auto");
  L.eq("sanitize lang numero -> auto", await sl(5), "auto");
  L.eq("sanitize lang mancante: resta assente (= auto, dati 3.9 invariati)", await ev(() => "lang" in sanitize({ settings: {} }).settings), false);
  for (const c of ["auto", "it", "en", "de", "fr", "es"]) L.eq("sanitize lang valido " + c, await sl(c), c);
  L.check("lang NON in LOCK_KEYS (viaggia nel backup)", !(await ev(() => LOCK_KEYS.includes("lang"))));
  L.eq("default: lang assente, quindi si comporta come auto", await ev(() => [("lang" in DEFAULT().settings), pickLang(DEFAULT().settings.lang, "de-AT")]), [false, "de"]);

  // --- setLang
  L.eq("setLang('de') imposta <html lang>", await ev(() => { setLang("de"); return document.documentElement.lang; }), "de");
  L.eq("setLang('de') salva S.settings.lang", (await L.S(p)).settings.lang, "de");
  L.eq("setLang('auto') con navigator it-CH -> it", await ev(() => { setLang("auto"); return [S.settings.lang, LANG, document.documentElement.lang]; }), ["auto", "it", "it"]);
  L.eq("setLang('fr') aggiorna LANG", await ev(() => { setLang("fr"); return LANG; }), "fr");
  L.check("setLang chiama render() e scheduleNotifications()", await ev(() => {
    const r0 = window.render, s0 = window.scheduleNotifications; let nr = 0, ns = 0;
    render = function () { nr++; return r0.apply(this, arguments); }; scheduleNotifications = function () { ns++; return s0.apply(this, arguments); };
    setLang("es"); render = r0; scheduleNotifications = s0; return nr >= 1 && ns >= 1; }));
  L.eq("setLang('xx') non valido -> auto", await ev(() => { setLang("xx"); return S.settings.lang; }), "auto");

  // --- avvio: la lingua salvata si legge al caricamento
  await ev(() => setLang("fr")); await p.reload(); await L.enter(p);
  L.eq("dopo il ricaricamento LANG = fr", await ev(() => [LANG, document.documentElement.lang]), ["fr", "fr"]);
  const q = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() });
  const evq = (fn) => q.evaluate(fn).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
  L.eq("avvio con 'auto' e telefono it-CH -> it", await evq(() => [LANG, document.documentElement.lang]), ["it", "it"]);
  L.eq("backup 3.9 senza lang importa senza errori e senza campo nuovo", await evq(() => { const o = sanitize({ settings: {} }); return [("lang" in o.settings), "ok"]; }), [false, "ok"]);
  L.eq("backup con lang valido importa con lang", await evq(() => sanitize({ settings: { lang: "de" } }).settings.lang), "de");
  L.check("nessun errore in console", p.errors.length + q.errors.length === 0, p.errors.concat(q.errors));

  await b.close(); srv.close(); L.summary("lingue / 01 nucleo");
})();
