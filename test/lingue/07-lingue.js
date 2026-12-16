// Task 7: prove di aspetto e uso in ogni lingua (en, de, fr, es), a 360x640 e 320x568, anche con "Riduci movimento".
// Uso: NODE_PATH=$(npm root -g) node test/lingue/07-lingue.js
//   SHOT_DIR=<cartella>  dove scrivere gli screenshot (default: la cartella scratch della sessione, altrimenti la cartella temporanea); non vanno nel repository.
//   AXE_PATH=<axe.min.js> per la prova con axe.
//   SOLO=A|B|...  solo alcune parti;  LINGUE_A=en,de  (con la parte A) solo alcune lingue: tutta la parte A dura piu' di 5 minuti, a due lingue per volta ~3.
//
//  (A) visita completa (test/lingue/visita.js) in ogni lingua a 320x568 e 360x640 e a 320x568 con "Riduci movimento": ogni nodo di testo visibile e' dentro lo schermo e dentro
//      ogni antenato che taglia, salvo che un antenato `.scorri` lo faccia scorrere (animato, o a mano con "Riduci movimento": overflow-x:auto e raggiungibile), con la regola
//      "visto in due scansioni consecutive" di 06c; nessun errore di pagina; nessun testo `undefined`, `NaN`, `{0}` o vuoto in nessuna schermata ne' toast della visita;
//  (B) giro delle 5 schede e dei fogli (nuovo abbonamento, modifica, promemoria) con dati normali e con dati estremi (persona "Maximiliane-Alexandra Müller-Schmidt", abbonamento di
//      40 caratteri, promemoria di 40 caratteri): stessa scansione + nessun elemento oltre il bordo + ogni casella che taglia il testo (scrollWidth > clientWidth) ha la classe `scorri`
//      + la barra delle schede senza testi tagliati, anche con "Riduci movimento"; salva gli screenshot (reduce, cosi' il testo parte dall'inizio) di 5 schede + foglio nuovo abbonamento;
//  (C) axe senza violazioni gravi in de e fr;   (D) il messaggio per gli amici (WhatsApp, SMS, Copia) esce nella lingua dell'app, non in quella del telefono;
//  (E) plurali con 0, 1, 2, 5 (a video e con Tn per tutte le coppie dell'app) in ogni lingua;
//  (F) un abbonamento creato in italiano e il backup riesportato in un'altra lingua restano identici nei dati, e i nomi scritti dall'utente non si ritraducono;
//  (G) mesi e date nella lingua giusta in ogni lingua (in francese con particolare cura) e nessun `undefined` nei numeri.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const L = require("../funzionali/lib.js");
const { visita } = require("./visita.js");
const ROOT = L.ROOT;

// ----------------------------------------------------------------------------- configurazione
const LINGUE = ["en", "de", "fr", "es"];
const SCHERMI = [[360, 640], [320, 568]];
const ORA = new Date("2026-06-15T10:00:00+02:00");
const SCRATCH = "/tmp/claude-0/s/259128501564/scratchpad";
const SHOT_DIR = process.env.SHOT_DIR || (fs.existsSync(SCRATCH) ? path.join(SCRATCH, "shot-lingue") : path.join(os.tmpdir(), "shot-lingue"));
if (!process.env.AXE_PATH) {
  const cand = [path.join(SCRATCH, "axe/node_modules/axe-core/axe.min.js")];
  try { cand.push(require.resolve("axe-core/axe.min.js")); } catch (e) {}
  const trovato = cand.find((f) => fs.existsSync(f)); if (trovato) process.env.AXE_PATH = trovato;
}
const PARALLELE = +process.env.PARALLELE || 6;
const DIZ = Object.fromEntries(LINGUE.map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, "lingue", l + ".json"), "utf8"))]));
const fill = (t, v) => t.replace(/\{(\d+)\}/g, (m, i) => (+i < v.length ? String(v[+i]) : m));
/** Il testo `it` (chiave italiana) tradotto in `lang` dal file json, con i segnaposto sostituiti: serve a trovare i controlli dell'interfaccia in ogni lingua. */
const TT = (lang, it, ...v) => { if (!DIZ[lang] || typeof DIZ[lang][it] !== "string") throw new Error(`chiave mancante in ${lang}.json: ${it}`); return fill(DIZ[lang][it], v); };
const CATTIVO = /undefined|\bNaN\b|\{\d+\}|\[object Object\]/;

const NOME_LUNGO = "Maximiliane-Alexandra Müller-Schmidt"; // 36 caratteri
const SUB_40 = "Abbonamento famiglia streaming premium X"; // 40 caratteri, con spazi
const SUB_40B = "Abbonamento-Cloud-Famiglia-Premium-Extra"; // 40 caratteri, senza spazi (una parola sola)
const REM_40 = "Promemoria per incassare tutte le quote!"; // 40 caratteri
if (SUB_40.length !== 40 || SUB_40B.length !== 40 || REM_40.length !== 40) throw new Error("le stringhe di prova non sono di 40 caratteri");

/** Pool di compiti asincroni: al massimo `n` insieme, risultati nell'ordine dato. */
async function pool(compiti, n) {
  const ris = new Array(compiti.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, compiti.length) }, async () => { while (i < compiti.length) { const k = i++; try { ris[k] = await compiti[k](); } catch (e) { ris[k] = { errore: String(e && e.stack || e).split("\n").slice(0, 3).join(" | ") }; } } }));
  return ris;
}

// ----------------------------------------------------------------------------- dati di prova
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const impostazioni = (lang, extra = {}) => ({ ...L.base().settings, lang, ...extra });
/** Dati "normali": tre abbonamenti, pagamenti in ritardo (cosi' compaiono "in ritardo" e "mesi passati"), un promemoria. */
function datiNormali(lang) {
  return L.base({
    subs: [
      L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], createdAt: D(2026, 3, 1) }),
      L.sub({ id: "s", name: "Spotify Family", cat: "musica", total: 22.95, members: [{ name: "Marco", share: 5.75 }, { name: "Luca", share: 5.75 }, { name: "Giulia", share: 5.75 }], createdAt: D(2026, 2, 1), trialEnd: D(2026, 6, 10) }),
      L.sub({ id: "i", name: "iCloud+", cat: "cloud", total: 120, cycle: 12, renewal: 9, billingDay: 15, renewalAlert: true, notice: 30, members: [{ name: "Luca", share: 40 }], createdAt: D(2026, 0, 1) }),
    ],
    reminders: [{ id: "r", day: 31, h: 18, m: 30, we: "prima", rep: "mese", onceY: 2026, onceM: 5, endMode: "dopo", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "", all: true, subs: [], on: true }],
    contacts: { luca: "079 123 45 67" }, settings: impostazioni(lang),
  });
}
/** Dati estremi: nome persona di 36 caratteri, abbonamenti di 40 caratteri (con e senza spazi), promemoria di 40 caratteri, firma lunga. */
function datiLunghi(lang) {
  return L.base({
    subs: [
      L.sub({ id: "a", name: SUB_40, total: 1234.5, cycle: 12, renewal: 3, billingDay: 15, renewalAlert: true, notice: 30, members: [{ name: NOME_LUNGO, share: 400.55 }, { name: "Giulia", share: 300 }], createdAt: D(2026, 1, 1) }),
      L.sub({ id: "b", name: SUB_40B, cat: "cloud", total: 22.95, members: [{ name: NOME_LUNGO, share: 5.75 }, { name: "Luca", share: 5.75 }], createdAt: D(2026, 3, 1), trialEnd: D(2026, 6, 10) }),
    ],
    reminders: [{ id: "r", day: 31, h: 18, m: 30, we: "prima", rep: "mese", onceY: 2026, onceM: 5, endMode: "dopo", endCount: 12, endDate: null, start: D(2026, 0, 1), label: REM_40, all: true, subs: [], on: true }],
    contacts: { luca: "079 123 45 67" }, settings: impostazioni(lang, { sign: "Piero con una firma molto lunga che non finisce mai", twint: "079 123 45 67" }),
  });
}

// ----------------------------------------------------------------------------- strumenti nella pagina
/** Scansione indipendente dei nodi di testo visibili ogni 100 ms (la stessa tecnica di 06c): window.__viol = { "[passo] elemento :: testo -> motivo": 1 }; conta solo se c'e' in due scansioni consecutive. */
const SCANSIONE = () => {
  window.__viol = {}; window.__scansioni = 0; window.__passo = "";
  const desc = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).join(".") : "");
  let prima = {};
  const scansiona = () => {
    window.__scansioni++; const adesso = {};
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode; if (!n.textContent.trim()) continue;
      const pe = n.parentElement; if (!pe || pe.closest("svg, #deco, .tiles, video, script, style, option, [hidden], #toast.hidden") || !pe.getClientRects().length) continue;
      const cs0 = getComputedStyle(pe); if (cs0.visibility === "hidden" || cs0.display === "none") continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (q.width < 1) continue;
      const nome = `[${window.__passo}] ` + desc(pe) + " :: " + n.textContent.trim().slice(0, 40);
      let l = q.left, r = q.right, motivo = "";
      for (let a = pe; a && a !== document.documentElement && !motivo; a = a.parentElement) {
        const cs = getComputedStyle(a); if (cs.overflowX === "visible") continue;
        const ar = a.getBoundingClientRect();
        if (a.classList.contains("scorri")) {
          const sc = a.querySelector(":scope > .sc-in"), anim = sc && /^scorri/.test(getComputedStyle(sc).animationName) && sc.getAnimations().length > 0, mano = cs.overflowX === "auto" || cs.overflowX === "scroll";
          const dx = parseFloat(a.style.getPropertyValue("--dx")) || 0, pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), libero = a.clientWidth - pad;
          if (!sc || !(anim || mano)) motivo = "scorri senza animazione ne' scorrimento a mano";
          else if (sc.getBoundingClientRect().width - libero > dx + 1.5) motivo = "scorri: --dx troppo corto, la fine non si raggiunge";
          else if (a.scrollWidth <= a.clientWidth) motivo = "scorri senza testo piu' largo della casella";
        } else if (l < ar.left - 1 || r > ar.right + 1) motivo = `tagliato da ${desc(a)} (${Math.round(Math.max(ar.left - l, r - ar.right))} px)`;
        l = Math.max(l, ar.left); r = Math.min(r, ar.right);
      }
      if (!motivo && (q.right > innerWidth + 1 && !pe.closest(".scorri") || q.left < -1 && !pe.closest(".scorri"))) motivo = `fuori dallo schermo (${Math.round(q.right)} px)`;
      if (motivo) { const k = nome + " -> " + motivo; adesso[k] = 1; if (prima[k]) window.__viol[k] = 1; }
    }
    prima = adesso;
  };
  setInterval(scansiona, 100);
};

/** Controlli geometrici nella pagina in quel momento (brief): niente oltre il bordo dello schermo; ogni casella che taglia un testo piu' largo di lei (scrollWidth > clientWidth)
    e' `.scorri`; la barra delle schede ha ogni etichetta dentro il suo tasto e senza testo tagliato (o `.scorri`). Restituisce { problemi: [...], tabScorrono: [etichette] }. */
const CONTROLLI = () => {
  const problemi = [], W = innerWidth;
  const desc = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).join(".") : "");
  const de = document.documentElement;
  if (de.scrollWidth > W + 1 || document.body.scrollWidth > W + 1) problemi.push(`pagina piu' larga dello schermo (${de.scrollWidth}/${document.body.scrollWidth} > ${W})`);
  const clip = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflowX !== "visible") return true; return false; };
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest("#deco, .tiles, #lock, svg") || e.tagName === "svg") continue;
    const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > W + 1 || r.left < -1) && !clip(e)) problemi.push(`oltre il bordo: ${desc(e)} [${Math.round(r.left)},${Math.round(r.right)}] "${(e.textContent || "").trim().slice(0, 30)}"`);
    if (/^(INPUT|TEXTAREA|SELECT|SCRIPT|STYLE|OPTION)$/.test(e.tagName) || cs.overflowX === "visible" || cs.display === "inline" || !e.clientWidth || !e.textContent.trim()) continue;
    if (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains("scorri")) problemi.push(`testo piu' largo della casella senza .scorri: ${desc(e)} (${e.scrollWidth} > ${e.clientWidth}) "${e.textContent.trim().slice(0, 30)}"`);
  }
  const tabScorrono = [];
  const tb = [...document.querySelectorAll("#tabbar button")];
  if (tb.length !== 5) problemi.push(`barra schede: ${tb.length} tasti invece di 5`);
  tb.forEach((b, i) => {
    const rb = b.getBoundingClientRect();
    if (rb.left < -1 || rb.right > W + 1) problemi.push(`barra schede: il tasto ${i + 1} esce dallo schermo [${Math.round(rb.left)},${Math.round(rb.right)}]`);
    if (i && rb.left < tb[i - 1].getBoundingClientRect().right - 1) problemi.push(`barra schede: i tasti ${i} e ${i + 1} si sovrappongono`);
    for (const sp of b.querySelectorAll(":scope > span")) {
      if (!sp.textContent.trim()) continue;
      const rs = sp.getBoundingClientRect();
      if (rs.left < rb.left - 1 || rs.right > rb.right + 1) problemi.push(`barra schede: l'etichetta "${sp.textContent.trim()}" esce dal suo tasto`);
      if (sp.classList.contains("scorri")) tabScorrono.push(sp.textContent.trim());
      else if (sp.scrollWidth > sp.clientWidth + 1) problemi.push(`barra schede: l'etichetta "${sp.textContent.trim()}" e' tagliata (${sp.scrollWidth} > ${sp.clientWidth}) e non scorre`);
    }
  });
  return { problemi, tabScorrono };
};

// ----------------------------------------------------------------------------- aprire pagine
async function apri(b, url, { w, h, lang, locale = "it-CH", reduce = false, seed = null, chiavi = false }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: "Europe/Zurich", locale, serviceWorkers: "block", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], reducedMotion: reduce ? "reduce" : "no-preference" });
  const page = await ctx.newPage(); const errori = [];
  page.on("pageerror", (e) => errori.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errori.push("console: " + m.text()); });
  ctx.on("page", (pg) => { if (pg !== page) pg.close().catch(() => {}); });
  if (chiavi) await page.addInitScript(() => { window.__chiavi = new Set(); });
  const dati = seed || { v: 1, settings: { lang } };
  await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem("__lingua")) { localStorage.setItem(k, v); sessionStorage.setItem("__lingua", "1"); } } catch (e) {} }, ["qa.data.v1", JSON.stringify(dati)]);
  await page.addInitScript(SCANSIONE);
  await page.clock.install({ time: ORA });
  await page.goto(url);
  return { ctx, page, errori };
}

// ----------------------------------------------------------------------------- (A) visita completa
async function proveVisita(b, url, lang, [w, h], reduce) {
  const { ctx, page, errori } = await apri(b, url, { w, h, lang, reduce, chiavi: true });
  try {
    const registro = await visita(page, { registra: true });
    const viol = await page.evaluate(() => Object.keys(window.__viol)), n = await page.evaluate(() => window.__scansioni);
    const brutti = Object.entries(registro).filter(([, t]) => CATTIVO.test(t)).map(([k, t]) => `${k}: ${(t.match(CATTIVO) || [])[0]} ... ${t.slice(Math.max(0, t.search(CATTIVO) - 30), t.search(CATTIVO) + 30).replace(/\n/g, " / ")}`);
    const vuoti = Object.entries(registro).filter(([, t]) => !String(t).trim()).map(([k]) => k);
    return { lang, w, h, reduce, viol, n, brutti, vuoti, saltati: page.__visita.saltati, fatti: page.__visita.fatti.length, errori, schermate: Object.keys(registro).length };
  } finally { await ctx.close(); }
}

// ----------------------------------------------------------------------------- (B) giro delle schede e dei fogli, con scansione e screenshot
const SCHEDE = ["mese", "abbonamenti", "statistiche", "promemoria", "impostazioni"];
async function giro(b, url, lang, [w, h], reduce, estremi, shot) {
  const seed = (estremi ? datiLunghi : datiNormali)(lang);
  const { ctx, page, errori } = await apri(b, url, { w, h, lang, reduce, seed });
  const problemi = [], tabScorrono = new Set();
  try {
    await L.enter(page);
    const passo = async (nome, foto) => {
      await page.evaluate((n) => { window.__passo = n; }, nome); await page.waitForTimeout(450);
      const r = await page.evaluate(CONTROLLI);
      for (const p of r.problemi) problemi.push(`${nome}: ${p}`);
      r.tabScorrono.forEach((t) => tabScorrono.add(t));
      if (foto) { fs.mkdirSync(SHOT_DIR, { recursive: true }); await page.screenshot({ path: path.join(SHOT_DIR, `${lang}-${w}-${foto}.png`) }); }
    };
    const chiudi = async () => { await page.evaluate(() => { if (!document.getElementById("sheet").hidden) closeSheet(); }); await page.waitForTimeout(200); };
    for (let i = 0; i < 5; i++) { await page.click(`#tabbar button:nth-child(${i + 1})`); await passo(SCHEDE[i], shot ? SCHEDE[i] : null); }
    // scheda Questo mese con gli arretrati aperti
    await page.click("#tabbar button:nth-child(1)"); await page.waitForTimeout(150);
    if (await page.locator(".pastdrop").count()) { await page.locator(".pastdrop").first().click(); await passo("mese-arretrati-aperti"); }
    // foglio Nuovo abbonamento: aperto, poi compilato con nomi estremi (o normali) e portato su "Anno"
    await page.click("#tabbar button:nth-child(2)"); await page.waitForTimeout(150);
    await page.locator("#top .iconbtn").first().click(); await page.waitForSelector("#sheet:not([hidden])");
    await passo("foglio-nuovo-abbonamento", shot ? "nuovo-abbonamento" : null);
    await page.fill("#fName", estremi ? SUB_40 : "Zeta Stream"); await page.fill("#shBody input.in.num >> nth=0", "24.50");
    await page.fill("#shBody input.in.left.box >> nth=0", estremi ? NOME_LUNGO : "Anna"); await page.fill("#shBody input.in.num.box >> nth=0", "5");
    await passo("foglio-nuovo-abbonamento-compilato");
    await page.click("#shBody .seg >> nth=0 >> button >> nth=3"); await passo("foglio-nuovo-abbonamento-annuale");
    await chiudi();
    // foglio Modifica abbonamento (il primo) e Nuovo/Modifica promemoria
    await page.evaluate(() => editSub(S.subs[0])); await page.waitForSelector("#sheet:not([hidden])"); await passo("foglio-modifica-abbonamento"); await chiudi();
    await page.click("#tabbar button:nth-child(4)"); await page.waitForTimeout(150);
    await page.evaluate(() => editReminder(S.reminders[0])); await page.waitForSelector("#sheet:not([hidden])"); await passo("foglio-modifica-promemoria"); await chiudi();
    await page.evaluate(() => editReminder(null)); await page.waitForSelector("#sheet:not([hidden])"); await passo("foglio-nuovo-promemoria"); await chiudi();
    const viol = await page.evaluate(() => Object.keys(window.__viol)), n = await page.evaluate(() => window.__scansioni);
    return { lang, w, h, reduce, estremi, problemi, viol, n, tabScorrono: [...tabScorrono], errori };
  } finally { await ctx.close(); }
}

// ----------------------------------------------------------------------------- (C) axe
async function proveAxe(b, url, lang) {
  const A = require("../robustezza/a11y-lib");
  const { page, errori, ctx } = await apri(b, url, { w: 360, h: 640, lang, seed: datiNormali(lang) });
  const righe = [];
  try {
    await L.enter(page);
    const audit = async (nome) => { await page.waitForTimeout(450); const ax = await A.runAxe(page); const gravi = ax.violations.filter((v) => v.impact === "serious" || v.impact === "critical"); righe.push({ nome, gravi, altre: ax.violations.filter((v) => !gravi.includes(v)) }); };
    for (let i = 0; i < 5; i++) { await page.click(`#tabbar button:nth-child(${i + 1})`); await audit("scheda " + SCHEDE[i]); }
    await page.click("#tabbar button:nth-child(2)");
    await page.locator("#top .iconbtn").first().click(); await page.waitForSelector("#sheet:not([hidden])"); await audit("foglio nuovo abbonamento"); await page.evaluate(() => closeSheet());
    await page.evaluate(() => editSub(S.subs[0])); await audit("foglio modifica abbonamento"); await page.evaluate(() => closeSheet());
    await page.click("#tabbar button:nth-child(4)"); await page.evaluate(() => editReminder(null)); await audit("foglio nuovo promemoria"); await page.evaluate(() => closeSheet());
    await page.click("#tabbar button:nth-child(5)"); await page.evaluate(() => setPinFlow(() => {})); await audit("foglio codice"); await page.evaluate(() => closeSheet());
    return { lang, righe, errori };
  } finally { await ctx.close(); }
}

// ----------------------------------------------------------------------------- (D) messaggio per gli amici
// Testi attesi, letti e controllati uno per uno (sono i valori giusti per Marco: Netflix 10 questo mese + 10 di maggio, scadenza lun 1 giugno 2026, oggi 15 giugno 2026).
const MESSAGGI = {
  en: { base: ["Hi Marco! Subscription shares for June 2026:", "• Netflix: CHF 10.00", "Past months still to pay:", "• Netflix (May): CHF 10.00", "Total: CHF 20.00.", "It was due by Mon 1 Jun.", "Can you send it when you can? Thanks!"], twint: "You can send it to me here: 079 111 22 33. Thanks!" },
  de: { base: ["Hallo Marco! Abo-Anteile für Juni 2026:", "• Netflix: CHF 10.00", "Frühere Monate, die noch offen sind:", "• Netflix (Mai): CHF 10.00", "Total: CHF 20.00.", "War bis Mo 1. Jun fällig.", "Kannst du sie mir schicken, wenn du Zeit hast? Danke!"], twint: "Du kannst sie mir hier schicken: 079 111 22 33. Danke!" },
  fr: { base: ["Salut Marco\u00a0! Parts d'abonnements de juin 2026\u00a0:", "• Netflix: CHF 10.00", "Mois passés encore à payer\u00a0:", "• Netflix (mai): CHF 10.00", "Total\u00a0: CHF 20.00.", "Il fallait payer au plus tard le lun 1 juin.", "Tu peux me les envoyer quand tu peux\u00a0? Merci\u00a0!"], twint: "Tu peux me les envoyer ici\u00a0: 079 111 22 33. Merci\u00a0!" },
  es: { base: ["¡Hola Marco! Partes de suscripciones de junio 2026:", "• Netflix: CHF 10.00", "Meses pasados aún por pagar:", "• Netflix (mayo): CHF 10.00", "Total: CHF 20.00.", "Había que pagar a más tardar el lun 1 jun.", "¿Puedes enviármelos cuando puedas? ¡Gracias!"], twint: "Puedes enviármelos aquí: 079 111 22 33. ¡Gracias!" },
};
const ITALIANO_NEL_MESSAGGIO = /\b(Ciao|Quote abbonamenti|Totale|Grazie|Puoi mandarmeli|Era da pagare|Mesi passati ancora)\b/;
async function proveMessaggio(b, url, lang) {
  const out = [];
  const seed = (twint, sign, settingLang) => L.base({ subs: [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], createdAt: D(2026, 4, 1) })], contacts: { marco: "079 123 45 67" }, settings: impostazioni(settingLang, { twint, sign }) });
  // (1) lingua fissa nell'app, telefono in italiano (it-CH): il messaggio segue l'app
  // (2) lingua "auto" con telefono nella lingua (locale <lang>-CH): il messaggio segue il telefono tramite la lingua dell'app
  const casi = [["lingua dell'app, telefono it-CH, senza TWINT", seed("", "", lang), "it-CH", ""], ["lingua dell'app, telefono it-CH, con TWINT e firma", seed("079 111 22 33", "Piero", lang), "it-CH", "twint"], ["lingua auto, telefono " + lang, seed("", "", "auto"), { en: "en-US", de: "de-CH", fr: "fr-CH", es: "es-ES" }[lang], ""]];
  for (const [nome, dati, locale, tipo] of casi) {
    const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: dati, viewport: { width: 360, height: 640 } }).catch((e) => ({ errore: e }));
    if (p.errore) { out.push({ nome, ko: "apertura: " + p.errore }); continue; }
    try {
      // il contesto di L.open e' it-CH: per "auto" serve il telefono nella lingua giusta; si usa un contesto proprio
      let page = p, ctx2 = null;
      if (locale !== "it-CH") {
        await p.context().close();
        const a = await apri(b, url, { w: 360, h: 640, lang, locale, seed: dati }); ctx2 = a.ctx; page = a.page; await L.enter(page);
      }
      await page.evaluate(() => { window.__urls = []; window.openUrl = (u) => { window.__urls.push(u); }; }); // il punto da cui esce il link (come in visita.js); window.open non basta: l'SMS e' sms:...
      const idx = await page.evaluate(() => [...document.querySelectorAll(".sechead .nm")].map((x) => x.textContent)); const mi = idx.indexOf("Marco");
      await page.evaluate((i) => document.querySelectorAll(".acts")[i].children[0].click(), mi); // WhatsApp
      await page.evaluate((i) => document.querySelectorAll(".acts")[i].children[1].click(), mi); // SMS
      const urls = await page.evaluate(() => window.__urls);
      await page.evaluate((i) => document.querySelectorAll(".acts")[i].children[2].click(), mi); await page.waitForTimeout(200);
      const copiato = await page.evaluate(() => navigator.clipboard.readText()).catch((e) => "(appunti non leggibili: " + e.message + ")");
      const attesoBase = MESSAGGI[lang].base.slice(0, 6).concat(tipo === "twint" ? [MESSAGGI[lang].twint, "Piero"] : [MESSAGGI[lang].base[6]]).join("\n");
      const wa = urls[0] ? decodeURIComponent(urls[0].split("?text=")[1] || "") : "", sms = urls[1] ? decodeURIComponent(urls[1].split("body=")[1] || "") : "";
      out.push({ nome, wa, sms, copiato, atteso: attesoBase, urls });
      await (ctx2 || page.context()).close();
    } catch (e) { out.push({ nome, ko: String(e && e.message || e).split("\n")[0] }); try { await p.context().close(); } catch (e2) {} }
  }
  return { lang, out };
}

// ----------------------------------------------------------------------------- (E) plurali
// Valori giusti per ogni lingua e numero (regole del glossario §3.3: en/de/es 0 al plurale; fr 0 al singolare solo se la chiave singolare contiene {0}).
const PLURALI = {
  "{0} persona in ritardo": {
    en: ["0 people late", "1 person late", "2 people late", "5 people late"], de: ["0 Personen überfällig", "1 Person überfällig", "2 Personen überfällig", "5 Personen überfällig"],
    fr: ["0 personne en retard", "1 personne en retard", "2 personnes en retard", "5 personnes en retard"], es: ["0 personas con retraso", "1 persona con retraso", "2 personas con retraso", "5 personas con retraso"] },
  "1 promemoria": { // singolare senza {0}: lo 0 va al plurale anche in francese
    en: ["0 reminders", "1 reminder", "2 reminders", "5 reminders"], de: ["0 Erinnerungen", "1 Erinnerung", "2 Erinnerungen", "5 Erinnerungen"],
    fr: ["0 rappels", "1 rappel", "2 rappels", "5 rappels"], es: ["0 recordatorios", "1 recordatorio", "2 recordatorios", "5 recordatorios"] },
  "{0} giorno prima": {
    en: ["0 days before", "1 day before", "2 days before", "5 days before"], de: ["0 Tage vorher", "1 Tag vorher", "2 Tage vorher", "5 Tage vorher"],
    fr: ["0 jour avant", "1 jour avant", "2 jours avant", "5 jours avant"], es: ["0 días antes", "1 día antes", "2 días antes", "5 días antes"] },
};
const PLURALI_N = [0, 1, 2, 5];
/** Le coppie [singolare, plurale] di tutte le chiamate Tn(n, "uno", "molti") con testi letterali in index.html. */
function coppieTn() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), re = /\bTn\(\s*[^,"]+,\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")/g, ris = []; let m;
  while ((m = re.exec(html))) ris.push([JSON.parse(m[1]), JSON.parse(m[2])]);
  return ris;
}

// ----------------------------------------------------------------------------- (G) mesi, date e giorni nella lingua giusta
const MESI = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
};
const DATE_ATTESE = { // fmtDate(19 giugno 2026), fmtShort(1 giugno 2026), fmtDM(1 giugno 2026), fmtLong(1 agosto 2026)
  en: ["Friday 19 June 2026", "Mon 1 Jun", "1 Jun", "1 August"], de: ["Freitag, 19. Juni 2026", "Mo 1. Jun", "1. Jun", "1. August"],
  fr: ["vendredi 19 juin 2026", "lun 1 juin", "1 juin", "1 août"], es: ["viernes, 19 de junio de 2026", "lun 1 jun", "1 jun", "1 de agosto"],
};

// ============================================================================= esecuzione
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const t0 = Date.now(); const tempo = (s) => console.log(`  [${((Date.now() - t0) / 1000).toFixed(0)} s] ${s}`);
  const etichetta = (r) => `${r.lang} ${r.w}x${r.h}${r.reduce ? " con Riduci movimento" : ""}`;

  const SOLO = process.env.SOLO || "ABCDEFGH", on = (x) => SOLO.includes(x);
  // -------------------------------------------------------------------------- (A)
  const compA = [];
  const SOLO_A = process.env.LINGUE_A ? process.env.LINGUE_A.split(",") : LINGUE; // per restare sotto i 5 minuti: LINGUE_A=en,de poi LINGUE_A=fr,es (con SOLO=A)
  for (const lang of LINGUE.filter((l) => SOLO_A.includes(l))) for (const [sz, red] of [[SCHERMI[1], false], [SCHERMI[0], false], [SCHERMI[1], true]]) compA.push(() => proveVisita(b, url, lang, sz, red));
  const rA = on("A") ? await pool(compA, PARALLELE) : []; tempo("(A) visite finite");
  for (const r of rA) {
    if (r.errore) { L.check(`visita: la prova non e' partita (${r.errore})`, false); continue; }
    const e = etichetta(r);
    console.log(`  (visita ${e}: ${r.fatti} passi, ${r.schermate} schermate registrate, ${r.n} scansioni, ${r.viol.length} segnalazioni)`);
    L.eq(`visita ${e}: nessun testo tagliato, fuori schermo o non raggiungibile`, r.viol, []);
    L.check(`visita ${e}: completa (nessun passo saltato) e osservata`, r.saltati.length === 0 && r.n > 50, r.saltati);
    L.check(`visita ${e}: nessun errore di pagina`, r.errori.length === 0, r.errori);
    L.eq(`visita ${e}: nessun testo undefined, NaN, {0} o [object] in nessuna schermata ne' toast`, r.brutti, []);
    L.eq(`visita ${e}: nessuna schermata o toast vuoto`, r.vuoti, []);
  }

  // -------------------------------------------------------------------------- (B)
  const compB = [];
  for (const lang of [...LINGUE, "it"]) for (const sz of SCHERMI) {
    if (lang === "it") { compB.push(() => giro(b, url, lang, sz, true, false, true)); continue; } // l'italiano serve solo da riferimento per gli screenshot
    for (const red of [false, true]) for (const estremi of [false, true]) compB.push(() => giro(b, url, lang, sz, red, estremi, red && !estremi));
  }
  const rB = on("B") ? await pool(compB, PARALLELE) : []; tempo("(B) giri finiti");
  const scorrono = {};
  for (const r of rB) {
    if (r.errore) { L.check(`giro: la prova non e' partita (${r.errore})`, false); continue; }
    if (r.lang === "it") { L.eq(`giro it ${r.w}x${r.h} (riferimento per gli screenshot): nessun errore di pagina`, r.errori, []); continue; }
    const e = `${etichetta(r)}, dati ${r.estremi ? "estremi (nome 36, abbonamento 40, promemoria 40)" : "normali"}`;
    L.eq(`giro ${e}: nessun elemento oltre il bordo, ogni testo piu' largo della casella e' .scorri, barra schede senza tagli`, r.problemi, []);
    L.eq(`giro ${e}: scansione indipendente senza testi tagliati o fuori schermo (${r.n} scansioni)`, r.viol, []);
    L.check(`giro ${e}: nessun errore di pagina`, r.errori.length === 0, r.errori);
    if (!r.estremi) (scorrono[`${r.lang} ${r.w}${r.reduce ? " RM" : ""}`] = r.tabScorrono);
  }
  console.log("  etichette della barra schede che scorrono (INFO, per lingua e larghezza):");
  for (const [k, v] of Object.entries(scorrono)) console.log(`    ${k}: ${v.length ? v.join(", ") : "(nessuna)"}`);
  if (on("B")) { const pngs = fs.existsSync(SHOT_DIR) ? fs.readdirSync(SHOT_DIR).filter((f) => f.endsWith(".png")).sort() : [];
  L.check(`screenshot: ${pngs.length} PNG in ${SHOT_DIR} (5 lingue x 2 larghezze x 6 schermate = 60)`, pngs.length >= 60, pngs.length);
  console.log("  screenshot:\n    " + pngs.map((f) => path.join(SHOT_DIR, f)).join("\n    ")); }

  // -------------------------------------------------------------------------- (C)
  // DIFETTI NOTI dell'app (index.html, non delle traduzioni), dichiarati qui e non nascosti: [scheda, regola axe, descrizione]. Esistono uguali anche in italiano (la lingua "it" e' nella prova come riferimento).
  const DIFETTI_NOTI = [["scheda statistiche", "scrollable-region-focusable", "Statistiche: #view scorre in verticale (contenuto piu' alto dello schermo) ma non contiene nessun elemento focalizzabile: da tastiera non si puo' scorrere. Succede anche in it, en, es e a 390x844; 04-a11y non lo vede perche' usa una finestra alta 2300 px."]];
  const rC = !on("C") ? [] : await pool(["de", "fr", "it"].map((l) => () => proveAxe(b, url, l)), 3); tempo("(C) axe finito");
  for (const r of rC) {
    if (r.errore) { L.check(`axe: la prova non e' partita (${r.errore})`, false); continue; }
    for (const x of r.righe) {
      const noti = x.gravi.filter((v) => DIFETTI_NOTI.some(([sc, id]) => sc === x.nome && id === v.id)), nuovi = x.gravi.filter((v) => !noti.includes(v));
      if (r.lang === "it") { L.check(`axe it 360x640 (riferimento) · ${x.nome}: nessuna violazione grave oltre ai difetti noti`, nuovi.length === 0, nuovi.map((v) => `${v.id}[${v.impact}]x${v.nodes}: ${v.ex[0] || ""}`).join(" || ")); }
      else L.check(`axe ${r.lang} 360x640 · ${x.nome}: nessuna violazione grave${noti.length ? " (oltre al difetto noto qui sotto)" : ""}`, nuovi.length === 0, nuovi.map((v) => `${v.id}[${v.impact}]x${v.nodes}: ${v.ex[0] || ""}`).join(" || "));
      for (const v of noti) console.log(`  DIFETTO NOTO axe ${r.lang} 360x640 · ${x.nome}: ${v.id}[${v.impact}]x${v.nodes} (${DIFETTI_NOTI.find(([sc, id]) => sc === x.nome && id === v.id)[2]})`);
      if (x.altre.length) console.log(`  INFO axe ${r.lang} · ${x.nome}: violazioni non gravi: ` + x.altre.map((v) => `${v.id}[${v.impact}]x${v.nodes}`).join(", "));
    }
    for (const [sc, id] of DIFETTI_NOTI) if (!r.righe.some((x) => x.nome === sc && x.gravi.some((v) => v.id === id))) console.log(`  INFO axe ${r.lang}: il difetto noto "${id}" in "${sc}" non compare piu': togliere la voce da DIFETTI_NOTI`);
    L.check(`axe ${r.lang}: nessun errore di pagina`, r.errori.length === 0, r.errori);
  }

  // -------------------------------------------------------------------------- (D)
  const rD = !on("D") ? [] : await pool(LINGUE.map((l) => () => proveMessaggio(b, url, l)), 1); tempo("(D) messaggi finiti");
  for (const r of rD) {
    if (r.errore) { L.check(`messaggio: la prova non e' partita (${r.errore})`, false); continue; }
    for (const o of r.out) {
      const n = `messaggio ${r.lang} (${o.nome})`;
      if (o.ko) { L.check(`${n}: la prova si e' fermata`, false, o.ko); continue; }
      L.eq(`${n}: WhatsApp, testo giusto nella lingua dell'app`, o.wa, o.atteso);
      L.eq(`${n}: SMS, stesso testo`, o.sms, o.atteso);
      L.eq(`${n}: Copia, stesso testo negli appunti`, o.copiato, o.atteso);
      L.check(`${n}: nessuna parola italiana, scadenza e "Totale" tradotti`, !ITALIANO_NEL_MESSAGGIO.test(o.wa) && o.wa.includes(TT(r.lang, "Totale: {0}.", "CHF 20.00")), o.wa);
      L.check(`${n}: link WhatsApp wa.me/41791234567 e SMS sms:+41791234567`, /^https:\/\/wa\.me\/41791234567\?text=/.test(o.urls[0] || "") && /^sms:\+41791234567[?&]body=/.test(o.urls[1] || ""), o.urls.map((u) => u.slice(0, 40)));
    }
  }

  // -------------------------------------------------------------------------- (E)
  const coppie = coppieTn();
  L.check(`plurali: trovate ${coppie.length} coppie Tn(n, uno, molti) letterali in index.html`, coppie.length >= 15, coppie.length);
  for (const lang of on("E") ? LINGUE : []) {
    const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: datiNormali(lang), viewport: { width: 360, height: 640 } });
    try {
      // direttamente con Tn: i tre casi del glossario
      for (const [chiave, perLingua] of Object.entries(PLURALI)) {
        const molti = chiave === "1 promemoria" ? "{0} promemoria" : chiave === "{0} persona in ritardo" ? "{0} persone in ritardo" : "{0} giorni prima";
        const got = await p.evaluate(([one, many, ns]) => ns.map((n) => Tn(n, one, many)), [chiave, molti, PLURALI_N]);
        L.eq(`plurali ${lang} · "${chiave}" con 0, 1, 2, 5`, got, perLingua[lang]);
      }
      // tutte le coppie: nessun segnaposto rimasto, il numero c'e' (se la forma ha {0}), 1 e 2 si leggono diversi (singolare/plurale), 0 segue la regola della lingua
      const strani = [];
      const tutto = await p.evaluate(([cp, ns]) => cp.map(([one, many]) => ns.map((n) => Tn(n, one, many, "X", "Y", "Z"))), [coppie, PLURALI_N]);
      coppie.forEach(([one, many], i) => {
        const [r0, r1, r2, r5] = tutto[i], nome = `"${one}"/"${many}"`;
        for (const [n, t] of [[0, r0], [1, r1], [2, r2], [5, r5]]) if (CATTIVO.test(t) || !t.trim()) strani.push(`${nome} n=${n}: "${t}"`);
        for (const [n, t, form] of [[1, r1, one], [2, r2, many], [5, r5, many]]) if (form.includes("{0}") && !t.includes(String(n))) strani.push(`${nome} n=${n}: manca il numero in "${t}"`);
        if (DIZ[lang][one] !== DIZ[lang][many] && r1 === r2) strani.push(`${nome}: 1 e 2 escono uguali ("${r1}")`);
        if (r2 !== r5.replace("5", "2")) strani.push(`${nome}: 2 e 5 hanno forme diverse ("${r2}" / "${r5}")`);
        const zeroSing = lang === "fr" && one.includes("{0}");
        if (zeroSing ? r0 !== r1.replace("1", "0") : r0 !== r2.replace("2", "0")) strani.push(`${nome}: lo 0 non segue la regola ${lang} ("${r0}")`);
      });
      L.eq(`plurali ${lang}: tutte le ${coppie.length} coppie dell'app con 0, 1, 2, 5 (niente segnaposto, numero presente, regola dello 0)`, strani, []);
      // a video: "N persone in ritardo" nella scheda Questo mese con 1, 2 e 5 persone in ritardo
      for (const n of [1, 2, 5]) {
        const nomi = ["Anna", "Bruno", "Carla", "Dario", "Elena"].slice(0, n);
        const st = L.base({ subs: [L.sub({ id: "n", name: "Netflix", total: 50, members: nomi.map((nm) => ({ name: nm, share: 10 })), createdAt: D(2026, 4, 1) })], settings: impostazioni(lang) });
        await L.seedAndReload(p, st);
        const testo = await p.innerText("#view");
        L.check(`plurali ${lang} a video: "${PLURALI["{0} persona in ritardo"][lang][PLURALI_N.indexOf(n)]}" nella scheda Questo mese`, testo.includes(PLURALI["{0} persona in ritardo"][lang][PLURALI_N.indexOf(n)]), testo.split("\n").filter((x) => /\d/.test(x)).slice(0, 4));
      }
    } finally { await p.context().close(); }
  }

  // -------------------------------------------------------------------------- (F)
  for (const lang of on("F") ? LINGUE : []) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lingue07-"));
    const { ctx, page, errori } = await apri(b, url, { w: 360, h: 640, lang: "it", seed: L.base({ subs: [L.sub({ id: "g", name: "Affitto cantina", cat: "altro", total: 90, members: [{ name: "Giulia", share: 30 }, { name: "Zio Piero", share: 30 }], createdAt: D(2026, 4, 1) })],
      reminders: [{ id: "r", day: 5, h: 9, m: 0, we: "prima", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: D(2026, 0, 1), label: "Chiedere i soldi ai cugini", all: true, subs: [], on: true }], contacts: { giulia: "079 123 45 67" }, settings: impostazioni("it") }) });
    const dati = (s) => JSON.stringify({ subs: s.subs, payments: s.payments, reminders: s.reminders, contacts: s.contacts });
    try {
      await L.enter(page);
      // un abbonamento creato in italiano, dall'interfaccia
      await page.click("#tabbar button:nth-child(2)"); await page.locator("#top .iconbtn").first().click(); await page.waitForSelector("#sheet:not([hidden])");
      await page.fill("#fName", "Cantina condominio"); await page.fill("#shBody input.in.num >> nth=0", "40"); await page.fill("#shBody input.in.left.box >> nth=0", "Zia Rosa"); await page.fill("#shBody input.in.num.box >> nth=0", "10");
      await page.click("#shSave"); await page.waitForSelector("#sheet", { state: "hidden" }); await page.waitForTimeout(200);
      const prima = dati(await L.S(page));
      L.check(`backup ${lang}: l'abbonamento creato in italiano c'e' (2 abbonamenti)`, JSON.parse(prima).subs.length === 2 && JSON.parse(prima).subs.some((s) => s.name === "Cantina condominio"), prima.slice(0, 120));
      // cambio lingua e riesportazione dalle Impostazioni
      await page.evaluate((l) => setLang(l), lang); await page.waitForTimeout(150);
      await page.click("#tabbar button:nth-child(5)"); await page.waitForTimeout(200);
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click(`text="${TT(lang, "Esporta backup")}"`)]);
      const file = path.join(dir, `backup-${lang}.json`); fs.copyFileSync(await dl.path(), file);
      const bk = JSON.parse(fs.readFileSync(file, "utf8"));
      L.eq(`backup ${lang}: i dati riesportati in ${lang} sono identici a quelli creati in italiano`, dati(bk), prima);
      L.check(`backup ${lang}: il backup porta lang="${lang}", nessun errore`, bk.settings && bk.settings.lang === lang && errori.length === 0, { lang: bk.settings && bk.settings.lang, errori });
      // i nomi scritti in italiano non si ritraducono
      await page.click("#tabbar button:nth-child(2)"); await page.waitForTimeout(200); const tAbb = await page.innerText("#view");
      await page.click("#tabbar button:nth-child(4)"); await page.waitForTimeout(200); const tRem = await page.innerText("#view");
      L.check(`backup ${lang}: nomi e etichette in italiano restano com'erano (Affitto cantina, Cantina condominio, "Chiedere i soldi ai cugini")`, tAbb.includes("Affitto cantina") && tAbb.includes("Cantina condominio") && tRem.includes("Chiedere i soldi ai cugini"), { tAbb: tAbb.slice(0, 120), tRem: tRem.slice(0, 120) });
      // reimporto il backup (in lingua) e cancello prima i dati: tornano identici
      await page.evaluate(() => { S.subs = []; S.reminders = []; S.contacts = {}; save(); render(); });
      await page.click("#tabbar button:nth-child(5)"); await page.waitForTimeout(200);
      const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.click(`text="${TT(lang, "Importa backup")}"`)]); await fc.setFiles(file); await page.waitForSelector("#sheet:not([hidden])");
      await page.click("#shSave"); await page.waitForSelector("#sheet", { state: "hidden" }); await page.waitForTimeout(250);
      const dopo = await L.S(page);
      L.eq(`backup ${lang}: dopo averlo reimportato i dati sono identici all'originale`, dati(dopo), prima);
      L.check(`backup ${lang}: nessun errore di pagina`, errori.length === 0, errori);
    } finally { await ctx.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  }

  // -------------------------------------------------------------------------- (G)
  for (const lang of on("G") ? LINGUE : []) {
    const { ctx, page, errori } = await apri(b, url, { w: 360, h: 640, lang, seed: datiNormali(lang) });
    try {
      await L.enter(page);
      L.eq(`date ${lang}: i dodici mesi sono nella lingua giusta`, await page.evaluate(() => months()), MESI[lang]);
      L.eq(`date ${lang}: fmtDate, fmtShort, fmtDM, fmtLong`, await page.evaluate(() => [fmtDate(new Date(2026, 5, 19)), fmtShort(new Date(2026, 5, 1)), fmtDM(new Date(2026, 5, 1)), fmtLong(new Date(2026, 7, 1))]), DATE_ATTESE[lang]);
      // titolo della scheda Questo mese per ognuno dei 12 mesi: il mese nella lingua, mai undefined
      const titoli = await page.evaluate(() => { const o = []; for (let m = 0; m < 12; m++) { view.y = 2026; view.m = m; tab = "mese"; render(); o.push(document.querySelector("#top h1").textContent); } view.m = 5; render(); return o; });
      L.eq(`date ${lang}: titolo di Questo mese in tutti i mesi del 2026`, titoli, MESI[lang].map((m) => m[0].toUpperCase() + m.slice(1) + " 2026"));
      // nessun undefined/NaN nelle 5 schede, nemmeno nelle date e nei numeri nudi
      const brutti = [];
      for (let i = 0; i < 5; i++) { await page.click(`#tabbar button:nth-child(${i + 1})`); await page.waitForTimeout(150); const t = await page.innerText("#view"); if (CATTIVO.test(t)) brutti.push(`${SCHEDE[i]}: ${t.match(CATTIVO)[0]}`); }
      L.eq(`date ${lang}: nessun undefined, NaN o {0} nelle 5 schede (date e numeri nudi compresi)`, brutti, []);
      L.check(`date ${lang}: nessun errore di pagina`, errori.length === 0, errori);
    } finally { await ctx.close(); }
  }

  // -------------------------------------------------------------------------- (H) i controlli vedono davvero i difetti (prova di sensibilita')
  if (on("H")) {
    const { ctx, page } = await apri(b, url, { w: 360, h: 640, lang: "de", seed: datiNormali("de") });
    try {
      await L.enter(page); await page.waitForTimeout(300);
      const pulito = await page.evaluate(CONTROLLI);
      L.eq("sensibilita': sulla pagina intatta i controlli non segnalano nulla", pulito.problemi, []);
      await page.evaluate(() => {
        const a = document.createElement("div"); a.id = "neg1"; a.setAttribute("style", "width:60px;overflow:hidden;white-space:nowrap;position:relative"); a.textContent = "Einstellungen und noch viel mehr Text der nicht passt"; document.getElementById("view").prepend(a);
        const c = document.createElement("div"); c.id = "neg2"; c.setAttribute("style", "position:fixed;top:5px;left:330px;width:200px"); c.textContent = "fuori"; document.body.append(c);
      });
      await page.evaluate(() => { window.__passo = "sensibilita"; }); await page.waitForTimeout(450);
      const r = await page.evaluate(CONTROLLI), v = await page.evaluate(() => Object.keys(window.__viol));
      L.check("sensibilita': una casella che taglia il testo senza .scorri viene segnalata", r.problemi.some((x) => /senza \.scorri/.test(x)), r.problemi);
      L.check("sensibilita': un elemento oltre il bordo dello schermo viene segnalato", r.problemi.some((x) => /oltre il bordo/.test(x)), r.problemi);
      L.check("sensibilita': la scansione dei nodi di testo segnala il testo tagliato", v.some((x) => /Einstellungen und noch viel mehr/.test(x) && /tagliato/.test(x)), v);
    } finally { await ctx.close(); }
  }

  await b.close(); srv.close();
  L.summary("07 lingue: aspetto e uso");
})().catch((e) => { console.error(e); process.exit(1); });
