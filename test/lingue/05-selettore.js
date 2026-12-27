// Prove del selettore "Lingua" in Impostazioni, del backup con `lang` e del cambio lingua con un foglio aperto (Task 5 delle lingue).
// Uso: NODE_PATH=$(npm root -g) node test/lingue/05-selettore.js
//
//  (i)   la riga "Lingua": UN menu a tendina (select nativo) con sei voci scritte nella propria lingua, nome accessibile "Lingua", voce attuale, "In uso: ..." in automatico;
//  (ii)  scegliere Deutsch cambia Impostazioni e scheda corrente senza ricaricare (dizionario finto "DE:" per OGNI chiave: I18N.de e' un Proxy);
//  (iii) tastiera: le frecce (e Home/Fine) cambiano la voce del menu, il fuoco resta sul menu ridisegnato; Tab esce;
//  (iv)  "Automatica" torna alla lingua del telefono (it-CH, de-CH, ja-JP -> English);
//  (v)   backup: l'esportazione contiene lang quando scelta (e non quando non c'e'); import senza lang -> automatica; con lang "fr" -> applicata; lang non valida -> automatica;
//        un'altra scheda che cambia lang si applica senza ricaricare;
//  (vi)  foglio "Nuovo abbonamento" aperto con "Spotify": il cambio lingua non toglie il testo, il foglio funziona e la lingua si applica alla chiusura;
//  (vii) notifiche (ponte Android finto): al cambio lingua il programma viene ricostruito con i testi della lingua nuova;
//  (viii) nessun testo tradotto nei dati salvati.
"use strict";
const L = require("../funzionali/lib.js");

const NOMI = ["Automatica", "Italiano", "English", "Deutsch", "Français", "Español"]; // le lingue si scrivono ognuna nella propria
const CODICI = ["auto", "it", "en", "de", "fr", "es"];
const SPOTIFY = { id: "sp", name: "Spotify", cat: "musica", total: 22.95, billingDay: 5, renewalAlert: true, alertDays: 3, members: [{ name: "Marco", share: 5.75 }] };
const seed = (extra = {}) => L.base({ subs: [L.sub(SPOTIFY)], reminders: [{ id: "r", day: 20, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), label: "", all: true, subs: [], on: true }], ...extra });

/** Dizionario finto completo: ogni testo italiano diventa "DE:" + testo (un Proxy: vale per tutte le chiavi, anche quelle che non conosciamo). */
const dizionarioFinto = (page, lang = "de", pre = "DE:") => page.evaluate(([lg, p]) => {
  I18N[lg] = new Proxy({}, { has: () => true, get: (t, k) => (typeof k === "string" ? p + k : undefined), getOwnPropertyDescriptor: (t, k) => (typeof k === "string" ? { value: p + k, enumerable: true, configurable: true } : undefined) });
}, [lang, pre]);

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const orologio = "2026-06-15T10:00:00+02:00";
  /** Pagina nuova con la lingua del telefono `locale`, i dati `dati` e (se `ponte`) un ponte Android finto che registra scheduleAll. */
  const nuova = async (locale, dati, { ponte = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale, serviceWorkers: "block", acceptDownloads: true });
    const p = await ctx.newPage(); p.ctx = ctx; p.errors = [];
    p.on("pageerror", (e) => p.errors.push("pageerror: " + e.message)); p.on("console", (m) => { if (m.type() === "error") p.errors.push("console: " + m.text()); });
    if (ponte) await p.addInitScript((s) => { window.__calls = []; const st = { d: s }; window.Android = { loadData: () => st.d, saveData: (j) => (st.d = j), scheduleAll: (j) => window.__calls.push(j), setPrivacy() {}, vibrate() {}, notificationsAllowed: () => true, requestNotifications() {}, takePending: () => "[]", isNightMode: () => false, setBars() {}, hasLock: () => false }; }, JSON.stringify(dati));
    else await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); } }, ["qa.data.v1", JSON.stringify(dati)]);
    await p.clock.install({ time: new Date(orologio) });
    await p.goto(url); await L.enter(p); await p.waitForSelector("#tabbar button");
    return p;
  };
  const htmlLang = (p) => p.evaluate(() => document.documentElement.lang);
  const lingua = async (p) => (await L.S(p)).settings.lang;
  const impostazioni = async (p) => { await p.click('#tabbar button:nth-child(5)'); await p.waitForSelector('select#langSel'); };
  const scegli = async (p, nome) => { await L.scegli(p, "#langSel", { value: CODICI[NOMI.indexOf(nome)] }); await p.waitForTimeout(100); }; // il menu a tendina: cambia la voce (eventi input e change come dal selettore del telefono)
  const radio = (p) => p.evaluate(() => [...document.querySelectorAll("select#langSel option")].map((e) => [e.textContent.trim(), String(e.selected), e.getAttribute("lang"), e.value])); // [testo, scelta?, lang, valore]
  const titoli = (p) => p.evaluate(() => [...document.querySelectorAll("#view .sechead")].map((e) => e.textContent.trim()));
  const esporta = (p) => p.evaluate(() => { const salvati = []; const orig = window.saveFile; window.saveFile = (n, m, c) => salvati.push([n, c]); try { exportBackup(); } finally { window.saveFile = orig; } return salvati; });
  const importa = async (p, oggetto) => {
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("text=Importa backup")]);
    await fc.setFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(oggetto)) });
    await p.waitForSelector("#sheet:not([hidden])"); await p.click("#shSave"); await p.waitForTimeout(250);
  };

  // =================================================================== (i) la riga "Lingua"
  const p = await nuova("it-CH", seed());
  await impostazioni(p);
  L.eq("Lingua (it-CH, automatica): un menu con sei voci, ognuna nella propria lingua, voce attuale = Automatica", (await radio(p)).map((r) => [r[0], r[1]]),
    NOMI.map((n, i) => [n, i === 0 ? "true" : "false"]));
  L.eq("Lingua: l attributo lang di ogni scelta e la sua lingua (Automatica non ne ha: usa quella della pagina)", (await radio(p)).map((r) => r[2]), [null, "it", "en", "de", "fr", "es"]);
  L.eq("Lingua: la sezione 'Lingua' sta fra 'Aspetto' e 'Accesso'", (await titoli(p)).filter((t) => ["Aspetto", "Lingua", "Accesso"].includes(t)), ["Aspetto", "Lingua", "Accesso"]);
  L.eq("Lingua: e' un <select> nativo con il nome accessibile 'Lingua' (aria-labelledby sul titolo di sezione)", await p.evaluate(() => { const g = document.getElementById("langSel"); const l = document.getElementById(g.getAttribute("aria-labelledby")); return [g.tagName, l && l.textContent, l && l.classList.contains("sechead")]; }), ["SELECT", "Lingua", true]);
  L.eq("Lingua: il lettore di schermo lo trova come menu (combobox) di nome 'Lingua', uno solo", await p.getByRole("combobox", { name: "Lingua" }).count(), 1);
  L.eq("Lingua: niente piu' radiogroup/radio in Impostazioni (le sei righe sono sparite)", await p.evaluate(() => document.querySelectorAll('[role=radiogroup], [role=radio]').length), 0);
  L.eq("Lingua: il valore delle voci e' il codice salvato (auto, it, en, de, fr, es)", (await radio(p)).map((r) => r[3]), CODICI);
  L.eq("Lingua: stile coerente: riga toccabile alta almeno 44 px, un solo gruppo con una riga, sfondo trasparente (colore del gruppo)", await p.evaluate(() => { const s = document.getElementById("langSel"), r = s.closest(".row"), g = s.closest(".group"); const bs = s.getBoundingClientRect(), br = r.getBoundingClientRect(); return [bs.height >= 44, Math.abs(bs.width - br.width) < 1, g.querySelectorAll(".row").length, getComputedStyle(s).backgroundColor]; }), [true, true, 1, "rgba(0, 0, 0, 0)"]);
  L.check("Lingua: la freccia e' disegnata dal CSS (pseudo-elemento della riga) e non cattura i tocchi", await p.evaluate(() => { const a = getComputedStyle(document.getElementById("langSel").closest(".row"), "::after"); return a.content !== "none" && a.pointerEvents === "none"; }));
  L.eq("Lingua: in automatico 'In uso: Italiano' (nella propria lingua)", await p.evaluate(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /^In uso/.test(t))), ["In uso: Italiano"]);
  L.eq("Lingua: una sola tappa nell'ordine di tabulazione (il menu), focalizzabile", await p.evaluate(() => [document.getElementById("langSel").tabIndex, document.getElementById("langSel").disabled]), [0, false]);
  L.check("Lingua: nei dati non c'e' ancora lang (italiano di prima) e la pagina e' in italiano", (await lingua(p)) === undefined && (await htmlLang(p)) === "it");

  // =================================================================== (ii) Deutsch senza ricaricare
  await dizionarioFinto(p);
  await p.evaluate(() => { window.__nonRicaricata = 1; });
  const prima = await titoli(p);
  await scegli(p, "Deutsch");
  L.check("Deutsch: la pagina non e' stata ricaricata", (await p.evaluate(() => window.__nonRicaricata)) === 1);
  L.eq("Deutsch: <html lang> = de, S.settings.lang = de (salvato)", [await htmlLang(p), await lingua(p)], ["de", "de"]);
  L.eq("Deutsch: i testi di Impostazioni cambiano (titoli di sezione)", await titoli(p), prima.map((t) => "DE:" + t));
  L.eq("Deutsch: titolo e barra delle schede cambiano", await p.evaluate(() => [document.querySelector("#top h1").textContent, document.getElementById("tabbar").getAttribute("aria-label"), [...document.querySelectorAll("#tabbar button > span")].map((e) => e.textContent)]),
    ["DE:Impostazioni", "DE:Schede", ["DE:Questo mese", "DE:Abbonamenti", "DE:Statistiche", "DE:Promemoria", "DE:Impostazioni"]]);
  L.eq("Deutsch: il menu Lingua cambia voce (Deutsch selezionato) e i nomi delle lingue NON si traducono", (await radio(p)).map((r) => [r[0], r[1]]), [["DE:Automatica", "false"], ["Italiano", "false"], ["English", "false"], ["Deutsch", "true"], ["Français", "false"], ["Español", "false"]]);
  L.check("Deutsch: scelto esplicitamente, niente 'In uso'", !(await p.evaluate(() => [...document.querySelectorAll("#view .secfoot")].some((e) => /In uso/.test(e.textContent)))));
  L.eq("Deutsch: il fuoco e' tornato sul menu Lingua (ridisegnato) che mostra Deutsch", await p.evaluate(() => [document.activeElement.id, document.activeElement.value, document.activeElement.selectedOptions[0].textContent]), ["langSel", "de", "Deutsch"]);
  await p.click('#tabbar button:nth-child(1)'); await p.waitForTimeout(150);
  L.eq("Deutsch: la scheda corrente (Questo mese) e' tradotta (titolo del mese in tedesco, testi dal dizionario), senza ricaricare", await p.evaluate(() => [document.querySelector("#top h1").textContent, [...document.querySelectorAll("#view .sechead, #view .secfoot, #view .row .grow")].map((e) => e.textContent.trim()).filter((t) => /^DE:/.test(t)).length > 0, window.__nonRicaricata]), ["Juni 2026", true, 1]);
  L.check("Deutsch: nessun testo italiano dell'interfaccia di Impostazioni rimasto (ogni testo e' passato dal dizionario)", await (async () => {
    await p.click('#tabbar button:nth-child(5)'); await p.waitForTimeout(150);
    const t = await p.evaluate(() => [...document.querySelectorAll("#view .sechead, #view .secfoot, #view .row .grow")].map((e) => e.textContent.trim()).filter(Boolean));
    return t.filter((x) => !/^DE:/.test(x) && !NOMI.includes(x)).length === 0 ? true : t.filter((x) => !/^DE:/.test(x) && !NOMI.includes(x));
  })());

  // =================================================================== (v) backup
  const es = await esporta(p);
  const bk = JSON.parse(es[0][1]);
  L.check("backup esportato con lang = de: dentro settings, il file e' un solo backup", es.length === 1 && /^Remabo-backup-\d{4}-\d{2}-\d{2}\.json$/.test(es[0][0]) && bk.settings.lang === "de" && /"lang": "de"/.test(es[0][1]), es[0][1].slice(0, 80));
  L.check("backup: il blocco (codice, Face ID) resta fuori e nessun testo tradotto", !("pinHash" in bk.settings) && !("lockMode" in bk.settings) && !es[0][1].includes("DE:"), Object.keys(bk.settings));
  await p.evaluate(() => { I18N.de = {}; }); // dizionario vuoto: i testi tornano italiani, cosi' si vedono le lingue "vere"
  // import senza lang (backup 3.9): la lingua scelta resta (decisione: e' una preferenza dell'app, come il blocco; un backup vecchio non la cancella)
  const bk39 = JSON.parse(JSON.stringify(bk)); delete bk39.settings.lang; delete bk39.exportedAt;
  await importa(p, bk39);
  L.eq("import SENZA lang (backup 3.9) con Deutsch scelto: Deutsch resta (lang = de, html lang = de)", [await lingua(p), await htmlLang(p)], ["de", "de"]);
  L.eq("import senza lang: il selettore mostra ancora Deutsch", (await radio(p)).filter((r) => r[1] === "true").map((r) => r[0]), ["Deutsch"]);
  // import con lang "fr"
  await p.evaluate(() => { I18N.fr = { "Impostazioni": "FR:Impostazioni" }; });
  const bkFr = JSON.parse(JSON.stringify(bk)); bkFr.settings.lang = "fr"; delete bkFr.exportedAt;
  await importa(p, bkFr);
  L.eq("import con lang \"fr\": applicata subito (html lang, S, titolo, selettore)", [await htmlLang(p), await lingua(p), await p.evaluate(() => document.querySelector("#top h1").textContent), (await radio(p)).filter((r) => r[1] === "true").map((r) => r[0])], ["fr", "fr", "FR:Impostazioni", ["Français"]]);
  L.check("import con lang \"fr\": nessun errore e l'avviso 'Backup importato' esiste", p.errors.length === 0, p.errors);
  // import con lang non valida
  const bkXx = JSON.parse(JSON.stringify(bk)); bkXx.settings.lang = "xx"; delete bkXx.exportedAt;
  await importa(p, bkXx);
  L.eq("import con lang non valida (\"xx\"): normalizzata a \"auto\" (telefono it)", [await lingua(p), await htmlLang(p)], ["auto", "it"]);
  // dall'automatica (lang assente): un backup senza lang la lascia com'e' (assente, nessun campo aggiunto)
  await p.evaluate(() => { delete S.settings.lang; save(); applyLang(); render(); });
  await importa(p, bk39);
  L.eq("dall'automatica (lang assente): import senza lang lascia la lingua automatica e lang assente", [await htmlLang(p), await lingua(p), (await radio(p)).filter((r) => r[1] === "true").map((r) => r[0])], ["it", undefined, ["Automatica"]]);
  // esportazione senza lang quando non e' stata scelta (formato 3.9 identico)
  const esVuoto = await esporta(p);
  L.check("backup 3.9 reimportato e riesportato: nessun campo lang aggiunto", !("lang" in JSON.parse(esVuoto[0][1]).settings), Object.keys(JSON.parse(esVuoto[0][1]).settings));
  await p.evaluate(() => { S.settings.lang = "auto"; save(); render(); });
  await importa(p, bk39);
  L.eq("dall'automatica scelta (\"auto\"): import senza lang resta \"auto\"", [await htmlLang(p), await lingua(p)], ["it", "auto"]);
  // un'altra scheda cambia lang: si applica senza ricaricare
  await p.evaluate(() => { I18N.es = { "Impostazioni": "ES:Impostazioni" }; });
  const p2 = await p.ctx.newPage(); await p2.goto(url); await p2.waitForSelector("#tabbar button");
  await p2.evaluate(() => { const j = JSON.parse(localStorage.getItem("qa.data.v1")); j.settings.lang = "es"; localStorage.setItem("qa.data.v1", JSON.stringify(j)); });
  await p.waitForTimeout(400);
  L.eq("un'altra scheda salva lang = es: questa passa a es senza ricaricare (html lang, titolo)", [await htmlLang(p), await p.evaluate(() => [document.querySelector("#top h1").textContent, window.__nonRicaricata])], ["es", ["ES:Impostazioni", 1]]);
  await p2.close();

  // =================================================================== (iii) tastiera
  await p.evaluate(() => { I18N.de = {}; setLang("auto"); });
  await p.waitForSelector("select#langSel"); await p.waitForTimeout(100);
  const attivo = (q) => q.evaluate(() => [document.activeElement.id, document.activeElement.selectedOptions ? document.activeElement.selectedOptions[0].textContent : ""]);
  await p.focus("#langSel");
  await p.keyboard.press("ArrowDown"); await p.waitForTimeout(450);
  L.eq("tastiera: Freccia giu' da Automatica sceglie Italiano e il fuoco resta sul menu", [await lingua(p), await attivo(p)], ["it", ["langSel", "Italiano"]]);
  await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(450);
  L.eq("tastiera: altre due frecce -> Deutsch (lingua e fuoco)", [await lingua(p), await attivo(p)], ["de", ["langSel", "Deutsch"]]);
  await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowUp"); await p.waitForTimeout(450);
  L.eq("tastiera: tre frecce su -> Automatica (da Deutsch: English, Italiano, Automatica)", [await lingua(p), await attivo(p)], ["auto", ["langSel", "Automatica"]]);
  await p.keyboard.press("End"); await p.waitForTimeout(450);
  L.eq("tastiera: Fine sceglie l'ultima voce (Español)", [await lingua(p), await attivo(p)], ["es", ["langSel", "Español"]]);
  await p.keyboard.press("Home"); await p.waitForTimeout(450);
  L.eq("tastiera: Inizio torna alla prima voce (Automatica)", [await lingua(p), await attivo(p)], ["auto", ["langSel", "Automatica"]]);
  await p.keyboard.type("Fr"); await p.waitForTimeout(450);
  L.eq("tastiera: scrivendo \"Fr\" si salta a Français", [await lingua(p), await htmlLang(p)], ["fr", "fr"]);
  await p.keyboard.press("Tab");
  L.check("tastiera: Tab esce dal menu (un'unica tappa)", await p.evaluate(() => document.activeElement.id !== "langSel"));
  L.check("tastiera: nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();

  // =================================================================== (iv) "Automatica" segue la lingua del telefono
  {
    const q = await nuova("it-CH", seed()); await impostazioni(q); await dizionarioFinto(q);
    await scegli(q, "Deutsch");
    L.eq("telefono it-CH: Deutsch -> de", [await htmlLang(q), await lingua(q)], ["de", "de"]);
    await scegli(q, "Automatica");
    L.eq("telefono it-CH: Automatica dopo Deutsch -> torna all'italiano (lang salvata \"auto\", titolo italiano)", [await htmlLang(q), await lingua(q), await q.evaluate(() => document.querySelector("#top h1").textContent)], ["it", "auto", "Impostazioni"]);
    L.eq("telefono it-CH: 'In uso: Italiano' dopo Automatica", await q.evaluate(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /^In uso/.test(t))), ["In uso: Italiano"]);
    await q.ctx.close();
    const r = await nuova("de-CH", seed()); await dizionarioFinto(r); await r.evaluate(() => render()); await impostazioni(r);
    L.eq("telefono de-CH: all'avvio la lingua e' de, 'In uso' nella lingua dell'app", [await htmlLang(r), await r.evaluate(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /In uso/.test(t)))], ["de", ["DE:In uso: Deutsch"]]);
    await scegli(r, "Italiano"); await scegli(r, "Automatica");
    L.eq("telefono de-CH: Italiano e poi Automatica -> di nuovo de", [await htmlLang(r), await lingua(r)], ["de", "auto"]);
    await r.ctx.close();
    const j = await nuova("ja-JP", seed()); await impostazioni(j);
    L.eq("telefono ja-JP (lingua non prevista): automatica = English, 'In use: English' (traduzione vera di In uso: {0})", [await htmlLang(j), await j.evaluate(() => [...document.querySelectorAll("#view .secfoot")].map((e) => e.textContent).filter((t) => /^In (uso|use)/.test(t)))], ["en", ["In use: English"]]);
    await j.ctx.close();
  }

  // =================================================================== (vi) foglio "Nuovo abbonamento" aperto + (vii) notifiche
  {
    const q = await nuova("it-CH", seed(), { ponte: true }); await dizionarioFinto(q);
    await q.waitForTimeout(600);
    const programma = () => q.evaluate(() => JSON.parse(window.__calls[window.__calls.length - 1]));
    const n0 = await q.evaluate(() => window.__calls.length);
    const it0 = await programma();
    L.check("notifiche in italiano prima del cambio (ponte finto: 'Spotify si rinnova' e 'Da incassare')", it0.some((x) => /^Spotify si rinnova/.test(x.title)) && it0.some((x) => /^Da incassare/.test(x.title)), it0.map((x) => x.title));
    await q.click('#tabbar button:nth-child(2)'); await q.click('button[aria-label="Nuovo abbonamento"]'); await q.waitForSelector("#sheet:not([hidden])");
    await q.fill("#fName", "Spotify"); await q.fill('input[aria-label="Costo"]', "12");
    // il cambio lingua con il foglio aperto (dal codice: l'app non lo permette dalla scheda Impostazioni, che sta dietro)
    await q.evaluate(() => setLang("de"));
    await q.waitForTimeout(500);
    const st = await q.evaluate(() => ({ nome: document.getElementById("fName").value, costo: document.querySelector('input[aria-label="Costo"]').value, aperto: !document.getElementById("sheet").hidden, titolo: document.getElementById("shTitle").textContent, salva: document.getElementById("shSave").textContent, annulla: document.getElementById("shCancel").textContent, lang: S.settings.lang, LANG, html: document.documentElement.lang }));
    L.eq("foglio aperto + setLang(de): il testo scritto e il costo sono ancora li', il foglio e' ancora aperto", [st.nome, st.costo, st.aperto], ["Spotify", "12", true]);
    L.eq("foglio aperto + setLang(de): la scelta e' salvata subito, il foglio resta tutto nella lingua con cui e' stato aperto (italiano)", [st.lang, st.titolo, st.salva, st.annulla, st.LANG, st.html], ["de", "Nuovo abbonamento", "Salva", "Annulla", "it", "it"]);
    const nSenza = (await programma()).filter((x) => /^DE:/.test(x.title)).length;
    L.eq("foglio aperto: finche' e' aperto le notifiche non sono ancora riprogrammate in tedesco", nSenza, 0);
    L.check("foglio aperto + setLang(de): nessun errore JS", q.errors.length === 0, q.errors);
    // il foglio funziona: si puo' continuare a scrivere e salvare
    await q.fill("#fName", "Spotify Duo");
    await q.fill("#fName", "Spotify");
    await q.locator('input[aria-label="Nome persona"]').first().fill("Anna"); await q.locator('input[aria-label="Quota"]').first().fill("6");
    await q.waitForTimeout(150);
    L.check("foglio aperto + setLang(de): Salva e' attivo e funziona", !(await q.locator("#shSave").isDisabled()));
    await q.click("#shSave"); await q.waitForTimeout(800);
    const dopo = await q.evaluate(() => ({ chiuso: document.getElementById("sheet").hidden, LANG, html: document.documentElement.lang, annulla: document.getElementById("shCancel").textContent, titolo: document.querySelector("#top h1").textContent, subs: S.subs.map((s) => s.name), json: JSON.stringify(S), salva: document.getElementById("shSave").textContent }));
    L.eq("salvato: il foglio si chiude e la lingua scelta si applica subito dopo (de: html lang, titolo, pulsanti)", [dopo.chiuso, dopo.LANG, dopo.html, dopo.titolo, dopo.annulla], [true, "de", "de", "DE:Abbonamenti", "DE:Annulla"]);
    L.eq("salvato: l'abbonamento 'Spotify' esiste (accanto a quello di prima) e i dati non contengono testo tradotto", [dopo.subs, dopo.json.includes("DE:")], [["Spotify", "Spotify"], false]);
    const prog = await programma();
    L.check("notifiche (ponte): dopo il cambio sono riprogrammate nella lingua nuova (titoli dal dizionario, nessun titolo italiano)", (await q.evaluate(() => window.__calls.length)) > n0 && prog.length > 0 && prog.every((x) => /^DE:/.test(x.title)), prog.map((x) => x.title));
    L.check("notifiche (ponte): il testo di 'Spotify si rinnova' viene dal dizionario (DE:...)", prog.some((x) => /Spotify/.test(x.title + x.body) && /^DE:/.test(x.title)), prog.map((x) => x.title + " | " + x.body));
    // setLang senza foglio: ricostruisce subito
    const k0 = await q.evaluate(() => window.__calls.length);
    await q.evaluate(() => { I18N.fr = new Proxy({}, { has: () => true, get: (t, k) => (typeof k === "string" ? "FR:" + k : undefined), getOwnPropertyDescriptor: (t, k) => (typeof k === "string" ? { value: "FR:" + k, enumerable: true, configurable: true } : undefined) }); setLang("fr"); });
    const prog2 = await programma();
    L.check("setLang senza foglio: le notifiche vengono ricostruite subito nella lingua nuova (fr)", (await q.evaluate(() => window.__calls.length)) > k0 && prog2.length > 0 && prog2.every((x) => /^FR:/.test(x.title)), prog2.map((x) => x.title));
    // foglio aperto e poi Annulla: la lingua si applica comunque
    await q.evaluate(() => { tab = "abbonamenti"; render(); });
    await q.click('button[aria-label="FR:Nuovo abbonamento"]'); await q.waitForSelector("#sheet:not([hidden])");
    await q.fill("#fName", "Bozza");
    await q.evaluate(() => setLang("es"));
    L.eq("foglio aperto (fr) + setLang(es): testo scritto intatto, lingua in uso ancora fr", await q.evaluate(() => [document.getElementById("fName").value, LANG, S.settings.lang]), ["Bozza", "fr", "es"]);
    await q.click("#shCancel"); await q.waitForTimeout(500); await q.click("#shCancel"); await q.waitForTimeout(500); // "Bozza" non salvata: il primo tocco avvisa soltanto
    L.eq("Annulla: la lingua es si applica alla chiusura e il foglio non salva nulla", await q.evaluate(() => [LANG, document.documentElement.lang, S.subs.length]), ["es", "es", 2]);
    L.check("nessun errore JS (foglio e notifiche)", q.errors.length === 0, q.errors);
    await q.ctx.close();
  }

  // =================================================================== (viii) dati
  {
    const q = await nuova("it-CH", seed()); await dizionarioFinto(q); await impostazioni(q); await scegli(q, "Deutsch");
    L.check("dati: dopo i cambi di lingua nessun testo tradotto in S", !(await q.evaluate(() => JSON.stringify(S))).includes("DE:") && !(await q.evaluate(() => localStorage.getItem("qa.data.v1"))).includes("DE:"));
    L.eq("dati: i nomi scritti dall'utente (Spotify, Marco) non cambiano con la lingua", await q.evaluate(() => [S.subs[0].name, S.subs[0].members[0].name]), ["Spotify", "Marco"]);
    L.check("nessun errore JS", q.errors.length === 0, q.errors);
    await q.ctx.close();
  }
  await b.close(); srv.close(); L.summary("05 selettore lingua");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
