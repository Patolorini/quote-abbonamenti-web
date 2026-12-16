// Prove dei testi che non entrano nella casella: scorrono dentro la casella, mai tagliati (Task 6b delle lingue, parte web).
// Uso: NODE_PATH=$(npm root -g) node test/lingue/06b-scorrimento.js
//   (con AXE_PATH=/percorso/axe.min.js la prova controlla anche axe con "Riduci movimento")
//
// I dizionari veri non ci sono ancora (Task 6): si inietta a mano un piccolo dizionario tedesco in I18N.de, con testi volutamente lunghi.
//  (a) 320x568: tab, titolo e pulsante stretto con testo lungo ricevono `scorri`, hanno un'animazione, scrollWidth > clientWidth, altezza uguale all'italiano;
//  (b) con "Riduci movimento": nessuna animazione, overflow-x: auto (scorre a mano), tabindex solo dove serve;
//  (c) il testo letto da textContent/innerText e il nome accessibile e' intero, il DOM mantiene l'ordine;
//  (d) pagina larga (1024): nessuna classe `scorri`, nessun `.sc-in`, struttura del DOM uguale all'italiano;
//  (e) nessuno scorrimento orizzontale della pagina;
//  (f) cambio lingua (setLang("it")) e ridimensionamento: classi e involucri compaiono e spariscono;
//  (g) nomi lunghi scritti dall'utente (persona, abbonamento): scorrono, nessun "…" (text-overflow: ellipsis) rimasto;
//  (h) pausa al tocco / col mouse: regola CSS `.scorri:active` e pausa sotto il mouse;
//  (i) l'italiano a pagina normale non ha mai classi `scorri` ne' involucri.
"use strict";
const L = require("../funzionali/lib.js");

const LUNGA = "Alles als bezahlt markieren";
const DE = {
  "Abbonamenti": "Abonnementsverwaltung", // tab + titolo della scheda
  "6 mesi": LUNGA,                         // pulsante stretto di un controllo a segmenti (foglio Nuovo abbonamento)
  "Anno": "Jahresabonnement",
  "Segna tutto pagato": LUNGA,
};
const NOME_PERSONA = "Maximiliane-Alexandra Müller-Schmidt";
const NOME_ABBO = "Abbonamento premium famiglia allargata XL"; // 40 caratteri
const seedNormale = () => L.base({ subs: [L.sub({ id: "nf", name: "Netflix", cat: "video", total: 20, billingDay: 28, createdAt: new Date(2026, 5, 10).toISOString(), members: [{ name: "Marco", share: 5 }] })] });
const seed = () => L.base({
  subs: [L.sub({ id: "sp", name: NOME_ABBO, cat: "musica", total: 22.95, billingDay: 5, renewalAlert: true, alertDays: 3, members: [{ name: NOME_PERSONA, share: 5.75 }, { name: "Marco", share: 5.75 }] })],
  settings: {}, // la lingua si imposta per pagina
});

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const orologio = "2026-06-15T10:00:00+02:00";
  const nuova = async ({ w = 320, h = 568, lang = "it", reduce = false, dati = seed(), dizionario = true, mobile = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block", reducedMotion: reduce ? "reduce" : "no-preference", ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
    const p = await ctx.newPage(); p.ctx = ctx; p.errors = [];
    p.on("pageerror", (e) => p.errors.push("pageerror: " + e.message)); p.on("console", (m) => { if (m.type() === "error") p.errors.push("console: " + m.text()); });
    dati.settings = { ...dati.settings, lang };
    await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); } }, ["qa.data.v1", JSON.stringify(dati)]);
    await p.clock.install({ time: new Date(orologio) });
    await p.goto(url); await L.enter(p); await p.waitForSelector("#tabbar button");
    if (dizionario) { await p.evaluate((d) => { I18N.de = d; render(); }, DE); }
    await p.waitForTimeout(150);
    return p;
  };
  const tabAbb = (p) => p.click("#tabbar button:nth-child(2)").then(() => p.waitForTimeout(150));
  const mis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const sc = e.querySelector(":scope > .sc-in"); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return { scorri: e.classList.contains("scorri"), involucri: e.querySelectorAll(".sc-in").length, anim: e.getAnimations({ subtree: true }).length, nomeAnim: sc ? getComputedStyle(sc).animationName : null, sw: e.scrollWidth, cw: e.clientWidth, scw: sc ? sc.getBoundingClientRect().width : null,
      h: Math.round(r.height * 10) / 10, ox: cs.overflowX, to: cs.textOverflow, tx: e.textContent, it: e.innerText, dx: e.style.getPropertyValue("--dx"), dur: e.style.getPropertyValue("--dur"), tab: e.getAttribute("tabindex"), pausa: sc ? getComputedStyle(sc).animationPlayState : null }; }, sel);
  const sigla = (p, sel) => p.evaluate((s) => { const clone = document.querySelector(s).cloneNode(true); const w = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT); const ns = []; while (w.nextNode()) ns.push(w.currentNode); ns.forEach((n) => (n.textContent = "")); return clone.outerHTML.replace(/ style="[^"]*"/g, ""); }, sel);
  const tutti = (p) => p.evaluate(() => ({ scorri: document.querySelectorAll(".scorri").length, involucri: document.querySelectorAll(".sc-in").length }));
  const apriFoglio = async (p) => { await p.evaluate(() => editSub()); await p.waitForSelector("#sheet:not([hidden]) .seg"); await p.waitForTimeout(150); };
  const SEG = "#shBody .seg button:nth-child(3)"; // "6 mesi"
  const TAB = "#tabbar button:nth-child(2) > span";
  const H1 = "#top h1";

  // =================================================================== (i) italiano: base di confronto, niente scorrimento
  const it = await nuova({ lang: "it", dati: seedNormale() });
  // invariante: ogni casella ha la classe scorri se e solo se il testo non entra (a 320 anche l'italiano ha qualche riga che prima mostrava i puntini)
  const coerente = (p) => p.evaluate(() => [...document.querySelectorAll(typeof SCORRI_SEL === "string" ? SCORRI_SEL : "x-x")].filter((e) => e.getClientRects().length && !e.classList.contains("sc-in")).filter((e) => { const sc = e.querySelector(":scope > .sc-in"); const lungo = sc ? sc.getBoundingClientRect().width > e.clientWidth + 1 : e.scrollWidth > e.clientWidth + 1; return e.classList.contains("scorri") !== lungo || !!sc !== e.classList.contains("scorri"); }).map((e) => e.className + ":" + e.textContent.slice(0, 30)));
  L.eq("italiano 320: Questo mese, classe scorri se e solo se il testo non entra", await coerente(it), []);
  for (const i of [5, 4, 3, 2, 1]) { await it.click(`#tabbar button:nth-child(${i})`); await it.waitForTimeout(150); L.eq(`italiano 320: scheda ${i}, classe scorri se e solo se il testo non entra`, await coerente(it), []); }
  // a 390x844 (la misura della visita dello snapshot) tutto l'italiano entra: nessuna classe, nessun involucro, in ogni scheda
  const it390 = await nuova({ w: 390, h: 844, lang: "it", dati: seedNormale() });
  for (const i of [1, 2, 3, 4, 5]) { await it390.click(`#tabbar button:nth-child(${i})`); await it390.waitForTimeout(150); L.eq(`italiano 390: scheda ${i}, nessuna classe scorri ne' involucro`, await tutti(it390), { scorri: 0, involucri: 0 }); }
  await it390.ctx.close();
  await tabAbb(it);
  const itTab = await mis(it, TAB), itH1 = await mis(it, H1);
  const itBarra = await it.evaluate(() => document.getElementById("tabbar").getBoundingClientRect().height);
  await apriFoglio(it);
  const itSeg = await mis(it, SEG);
  L.check("italiano 320: il pulsante '6 mesi' non scorre", itSeg && !itSeg.scorri && itSeg.involucri === 0);
  await it.evaluate(() => closeSheet());

  // =================================================================== (a) (c) (e) tedesco, 320x568
  const de = await nuova({ lang: "de", dati: seedNormale() });
  await tabAbb(de);
  const tab = await mis(de, TAB), h1 = await mis(de, H1);
  L.check("de 320 (a): il tab 'Abonnementsverwaltung' riceve la classe scorri e un solo involucro .sc-in", tab.scorri && tab.involucri === 1, tab);
  L.check("de 320 (a): il tab ha un'animazione (getAnimations >= 1) e animation-name = scorri", tab.anim >= 1 && /^scorri/.test(tab.nomeAnim), tab);
  L.check("de 320 (a): il tab ha scrollWidth > clientWidth", tab.sw > tab.cw, tab);
  L.eq("de 320 (a): il tab ha la stessa altezza dell'italiano", tab.h, itTab.h);
  L.eq("de 320 (a): la barra delle schede ha la stessa altezza dell'italiano", await de.evaluate(() => document.getElementById("tabbar").getBoundingClientRect().height), itBarra);
  L.check("de 320 (a): --dx = larghezza del testo meno quella della casella (1 px) e --dur = dx/12 + 1,2 s", Math.abs(parseFloat(tab.dx) - (tab.scw - tab.cw)) <= 1 && Math.abs(parseFloat(tab.dur) - (parseFloat(tab.dx) / 12 + 1.2)) <= 0.02, [tab.dx, tab.dur, tab.scw, tab.cw]);
  L.check("de 320 (a): il titolo della scheda (h1) scorre, animato", h1.scorri && h1.anim >= 1 && h1.sw > h1.cw, h1);
  L.eq("de 320 (a): il titolo ha la stessa altezza dell'italiano", h1.h, itH1.h);
  L.check("de 320 (g): nessun text-overflow: ellipsis su tab e titolo mentre scorrono", tab.to !== "ellipsis" && h1.to !== "ellipsis", [tab.to, h1.to]);
  // (c) il testo intero
  L.eq("de 320 (c): textContent e innerText del tab interi", [tab.tx, tab.it], ["Abonnementsverwaltung", "Abonnementsverwaltung"]);
  L.eq("de 320 (c): textContent del titolo intero", h1.tx, "Abonnementsverwaltung");
  L.eq("de 320 (c): il pulsante del tab ha il nome accessibile intero (getByRole)", await de.getByRole("button", { name: "Abonnementsverwaltung" }).count(), 1);
  L.check("de 320 (c): il testo e' nell'involucro, nello stesso ordine (svg, poi span con il testo)", await de.evaluate(() => { const b = document.querySelector("#tabbar button:nth-child(2)"); return b.children.length === 2 && b.children[0].tagName.toLowerCase() === "svg" && b.children[1].firstElementChild?.className === "sc-in" && b.textContent === "Abonnementsverwaltung"; }));
  // foglio: pulsante stretto con "Alles als bezahlt markieren"
  await apriFoglio(de);
  const seg = await mis(de, SEG);
  L.check("de 320 (a): il pulsante stretto 'Alles als bezahlt markieren' (segmento) riceve scorri e un'animazione", seg.scorri && seg.involucri === 1 && seg.anim >= 1 && /^scorri/.test(seg.nomeAnim), seg);
  L.check("de 320 (a): il segmento ha scrollWidth > clientWidth", seg.sw > seg.cw, seg);
  L.eq("de 320 (a): il segmento ha la stessa altezza dell'italiano", seg.h, itSeg.h);
  L.eq("de 320 (c): textContent/innerText del segmento interi", [seg.tx, seg.it], [LUNGA, LUNGA]);
  L.eq("de 320 (c): nome accessibile del segmento intero", await de.getByRole("button", { name: LUNGA }).count(), 1);
  L.check("de 320 (a): anche 'Jahresabonnement' nel segmento accanto: se non entra scorre, se entra no (sempre intero)", await de.evaluate(() => { const e = document.querySelector("#shBody .seg button:nth-child(4)"); return e.textContent === "Jahresabonnement" && (e.classList.contains("scorri") === (e.querySelector(".sc-in") !== null)); }));
  L.check("de 320 (e): nessuno scorrimento orizzontale della pagina (foglio aperto)", await de.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth && ["view", "shBody", "app"].every((i) => { const e = document.getElementById(i); return !e || e.scrollWidth <= e.clientWidth + 1; })));
  // (h) pausa col mouse (su pagina con mouse) e regola CSS per il tocco
  await de.hover(SEG); await de.waitForTimeout(100);
  L.eq("de 320 (h): sotto il mouse l'animazione e' in pausa", (await mis(de, SEG)).pausa, "paused");
  await de.mouse.move(5, 5); await de.waitForTimeout(100);
  L.eq("de 320 (h): fuori dal mouse riprende (running)", (await mis(de, SEG)).pausa, "running");
  // (h) pausa vera: sotto il mouse e al tocco (:active), con la tastiera (:focus-visible)
  const attivo = await de.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }, SEG);
  await de.mouse.move(attivo[0], attivo[1]); await de.mouse.down(); await de.waitForTimeout(100);
  L.check("de 320 (h): con il mouse premuto (:active) la casella e' :active e l'animazione e' in pausa", await de.evaluate((s) => { const e = document.querySelector(s); return e.matches(":active") && getComputedStyle(e.firstElementChild).animationPlayState === "paused"; }, SEG));
  await de.mouse.up(); await de.mouse.move(5, 5); await de.waitForTimeout(100);
  await de.keyboard.press("Shift"); await de.evaluate((s) => document.querySelector(s).focus(), SEG); await de.waitForTimeout(100);
  L.check("de 320 (h): col fuoco da tastiera (:focus-visible) l'animazione e' in pausa", await de.evaluate((s) => { const e = document.querySelector(s); return e.matches(":focus-visible") && getComputedStyle(e.firstElementChild).animationPlayState === "paused"; }, SEG));
  await de.evaluate(() => document.activeElement.blur()); await de.waitForTimeout(100);
  L.eq("de 320 (h): senza fuoco ne' mouse riprende (running)", (await mis(de, SEG)).pausa, "running");
  {
    const t = await nuova({ lang: "de", dati: seedNormale(), mobile: true });
    L.check("tocco (telefono emulato, senza mouse): (hover: none)", await t.evaluate(() => matchMedia("(hover: none)").matches));
    await t.click("#tabbar button:nth-child(2)", { noWaitAfter: true }); await t.waitForTimeout(200);
    const c = await t.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, H1);
    L.eq("tocco: prima della pressione l'animazione gira (running)", (await mis(t, H1)).pausa, "running");
    // telefono emulato: (hover: none), quindi la regola del mouse (:hover) non c'e': la pausa viene solo da :active (il CDP touchStart non attiva :active in headless, la pressione del puntatore si)
    await t.mouse.move(c[0], c[1]); await t.mouse.down(); await t.waitForTimeout(150);
    L.check("tocco (pressione sul titolo, senza hover): la casella e' :active e l'animazione e' in pausa", await t.evaluate((s) => { const e = document.querySelector(s); return e.matches(":active") && !matchMedia("(hover: hover)").matches && getComputedStyle(e.firstElementChild).animationPlayState === "paused"; }, H1));
    await t.mouse.up(); await t.mouse.move(2, 400); await t.waitForTimeout(150);
    L.eq("tocco: dopo il rilascio riprende (running)", (await mis(t, H1)).pausa, "running");
    await t.ctx.close();
  }
  // (j) velocita' e sosta: indipendenti dalla lunghezza del testo (campionando currentTime dell'animazione, dx = 30, 120, 450 px)
  for (const dx of [30, 120, 450]) {
    const r = await de.evaluate(async (dx) => {
      const box = document.createElement("div"); box.className = "sub one"; box.style.width = "200px"; box.innerHTML = `<span style="display:inline-block;width:${200 + dx}px">x</span>`;
      document.getElementById("view").append(box); scorriSeLungo(box);
      const sc = box.querySelector(".sc-in"), an = sc && sc.getAnimations()[0]; if (!an) { box.remove(); return null; }
      an.pause(); const D = parseFloat(getComputedStyle(box).getPropertyValue("--dur")) , out = [], passo = 0.02;
      for (let t = 0; t < 4 * D; t += passo) { an.currentTime = t * 1000; out.push(-new DOMMatrix(getComputedStyle(sc).transform).m41); }
      const res = { D, dx: parseFloat(box.style.getPropertyValue("--dx")), nome: getComputedStyle(sc).animationName, out, passo }; box.remove(); return res;
    }, dx);
    if (!r) { L.check(`velocita' e sosta, dx ${dx}: la casella ha un'animazione`, false); continue; }
    const { out, passo } = r, X = r.dx, vel = [], soste = [];
    for (let k = 1; k < out.length; k++) if (out[k] > 0.5 && out[k] < X - 0.5 && out[k - 1] > 0.5 && out[k - 1] < X - 0.5) vel.push(Math.abs(out[k] - out[k - 1]) / passo);
    vel.sort((a, b) => a - b);
    for (const estremo of [0, X]) { let k = 0; while (k < out.length) { if (Math.abs(out[k] - estremo) <= 0.5) { let j = k; while (j < out.length && Math.abs(out[j] - estremo) <= 0.5) j++; if (k > 0 && j < out.length) soste.push((j - k) * passo); k = j; } else k++; } }
    L.check(`velocita' e sosta, dx ${dx}: dx = ${dx}, durata del giro = dx/12 + 1,2 s (${r.D} s)`, Math.abs(X - dx) <= 1 && Math.abs(r.D - (dx / 12 + 1.2)) <= 0.02, [X, r.D]);
    L.check(`velocita' e sosta, dx ${dx}: velocita' mediana fra 10 e 14 px/s`, vel.length > 5 && vel[Math.floor(vel.length / 2)] >= 10 && vel[Math.floor(vel.length / 2)] <= 14, vel[Math.floor(vel.length / 2)]);
    L.check(`velocita' e sosta, dx ${dx}: ogni sosta agli estremi dura fra 1 e 1,5 s`, soste.length >= 2 && soste.every((x) => x >= 1 && x <= 1.5), soste);
  }
  // il foglio salva ancora (testo intero, nessun errore)
  await de.evaluate(() => closeSheet()); await de.waitForTimeout(100);

  // =================================================================== (f) cambio lingua e ridimensionamento
  await tabAbb(de);
  L.check("de 320 (f): prima del cambio il tab scorre", (await mis(de, TAB)).scorri);
  await de.evaluate(() => setLang("it")); await de.waitForTimeout(150);
  const dopoIt = await mis(de, TAB);
  L.check("de->it (f): dopo setLang('it') il tab non ha scorri ne' involucro e il testo e' italiano", !dopoIt.scorri && dopoIt.involucri === 0 && dopoIt.tx === "Abbonamenti", dopoIt);
  L.eq("de->it (f): altezza del tab come l'italiano", dopoIt.h, itTab.h);
  await de.evaluate(() => setLang("de")); await de.waitForTimeout(150);
  L.check("it->de (f): dopo setLang('de') il tab scorre di nuovo", (await mis(de, TAB)).scorri);
  await de.setViewportSize({ width: 1024, height: 768 }); await de.waitForTimeout(300);
  const largo = await mis(de, TAB);
  L.check("de (f): ridimensionando a 1024 (ResizeObserver) il tab, se entra, torna senza classe e senza involucro (o ancora scorre se non entra)", largo.scorri === (largo.involucri === 1) && (largo.sw <= largo.cw + 1 || largo.scorri), largo);
  await de.setViewportSize({ width: 320, height: 568 }); await de.waitForTimeout(300);
  L.check("de (f): tornando a 320 il tab scorre di nuovo", (await mis(de, TAB)).scorri);

  // il codice che riscrive il testo di una casella (come fa openSheet con il titolo del foglio) non lascia involucri vecchi: si ricalcola da solo
  await de.evaluate(() => { document.querySelector("#top h1").textContent = "Zahlungserinnerungsverwaltung-Einstellungen"; }); await de.waitForTimeout(200);
  const rs = await mis(de, H1);
  L.check("de 320 (f): se il codice riscrive il testo del titolo (lungo) la casella scorre di nuovo, un solo involucro, testo intero", rs.scorri && rs.involucri === 1 && rs.tx === "Zahlungserinnerungsverwaltung-Einstellungen" && rs.anim >= 1, rs);
  await de.evaluate(() => { document.querySelector("#top h1").textContent = "Abo"; }); await de.waitForTimeout(200);
  const rc = await mis(de, H1);
  L.check("de 320 (f): se poi il testo e' corto la casella torna come l'italiano (nessuna classe, nessun involucro, stile ripulito)", !rc.scorri && rc.involucri === 0 && rc.dx === "" && rc.tx === "Abo", rc);

  // =================================================================== (d) pagina larga: niente da scorrere, DOM uguale all'italiano
  // a 1024 il tab e' piu' largo: stessi testi del 320 ma con il tab "Abonnementsverwaltung" abbreviato per entrare; il resto del dizionario resta identico
  const DE_LARGO = { ...DE, "Abbonamenti": "Abonnemente", "6 mesi": "6 Monate", "Anno": "Jahr" };
  const itL = await nuova({ w: 1024, h: 768, lang: "it", dati: seedNormale() });
  const deL = await nuova({ w: 1024, h: 768, lang: "de", dizionario: false, dati: seedNormale() });
  await deL.evaluate((d) => { I18N.de = d; render(); }, DE_LARGO); await deL.waitForTimeout(150);
  for (const p of [itL, deL]) { await p.click("#tabbar button:nth-child(2)"); await p.waitForTimeout(150); }
  L.eq("de 1024 (d): nessuna classe scorri e nessun .sc-in", await tutti(deL), { scorri: 0, involucri: 0 });
  L.eq("de 1024 (d): il tab e' alto quanto l'italiano e non ha involucro", [(await mis(deL, TAB)).involucri, (await mis(deL, TAB)).h], [0, (await mis(itL, TAB)).h]);
  L.check("de 1024 (d): la struttura del DOM (senza testi) di barra, titolo e vista e' uguale all'italiano", (await sigla(deL, "#tabbar")) === (await sigla(itL, "#tabbar")) && (await sigla(deL, "#top")) === (await sigla(itL, "#top")), null);
  await apriFoglio(deL);
  L.check("de 1024 (d): il pulsante del segmento ('6 Monate') entra: nessuna classe, nessun involucro", await deL.evaluate((s) => { const e = document.querySelector(s); return e.textContent === "6 Monate" && !e.classList.contains("scorri") && !e.querySelector(".sc-in"); }, SEG));
  L.check("de 1024 (e): nessuno scorrimento orizzontale della pagina", await deL.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // =================================================================== (b) "Riduci movimento"
  const rm = await nuova({ lang: "de", reduce: true, dati: seedNormale() });
  L.check("reduced: la preferenza e' attiva", await rm.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
  await tabAbb(rm);
  const rTab = await mis(rm, TAB), rH1 = await mis(rm, H1);
  L.check("reduced (b): il tab ha scorri ma nessuna animazione", rTab.scorri && rTab.anim === 0 && rTab.nomeAnim === "none", rTab);
  L.eq("reduced (b): overflow-x del tab e' auto (si scorre a mano)", rTab.ox, "auto");
  L.check("reduced (b): scrollWidth > clientWidth (c'e' da scorrere) e il testo e' intero", rTab.sw > rTab.cw && rTab.tx === "Abonnementsverwaltung", rTab);
  L.check("reduced (b): il titolo ha overflow-x auto, nessuna animazione, testo intero", rH1.ox === "auto" && rH1.anim === 0 && rH1.tx === "Abonnementsverwaltung", rH1);
  L.eq("reduced (b): altezza del tab uguale all'italiano", rTab.h, itTab.h);
  L.check("reduced (b): text-overflow: clip (mai i puntini)", rTab.to === "clip" && rH1.to === "clip", [rTab.to, rH1.to]);
  L.check("reduced (b): si scorre davvero a mano (scrollLeft cambia)", await rm.evaluate((s) => { const e = document.querySelector(s); e.scrollLeft = 9999; return e.scrollLeft > 0; }, TAB));
  L.check("reduced (b): il titolo e il tab (non sono pulsanti) sono raggiungibili da tastiera: tabindex=0 (axe: scrollable-region-focusable)", rH1.tab === "0" && rTab.tab === "0", [rH1.tab, rTab.tab]);
  await apriFoglio(rm);
  const rSeg = await mis(rm, SEG);
  L.check("reduced (b): il segmento ha overflow-x auto, nessuna animazione, nessun tabindex extra (e' gia' un pulsante)", rSeg.scorri && rSeg.ox === "auto" && rSeg.anim === 0 && rSeg.tab === null, rSeg);
  L.eq("reduced (b): nome accessibile del segmento intero", await rm.getByRole("button", { name: LUNGA }).count(), 1);
  L.check("reduced (e): nessuno scorrimento orizzontale della pagina", await rm.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.AXE_PATH) {
    await rm.addScriptTag({ path: process.env.AXE_PATH });
    const ax = await rm.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: "rule", values: ["scrollable-region-focusable", "nested-interactive", "button-name", "aria-allowed-attr"] } }); return r.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(" | ")); });
    L.eq("reduced (axe, foglio aperto): nessuna violazione (scrollable-region-focusable, nested-interactive, button-name)", ax, []);
    await rm.evaluate(() => closeSheet()); await rm.waitForTimeout(100);
    const ax2 = await rm.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: "rule", values: ["scrollable-region-focusable", "nested-interactive", "button-name", "color-contrast"] } }); return r.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(" | ")); });
    L.eq("reduced (axe, scheda Abbonamenti): nessuna violazione", ax2, []);
    // nomi lunghi scritti dall'utente dentro righe toccabili, con "Riduci movimento": axe in ogni scheda
    const rl = await nuova({ lang: "it", reduce: true });
    await rl.addScriptTag({ path: process.env.AXE_PATH });
    for (const i of [1, 2, 3, 4, 5]) {
      await rl.click(`#tabbar button:nth-child(${i})`); await rl.waitForTimeout(200);
      const n = await rl.evaluate(() => document.querySelectorAll(".scorri").length);
      const v = await rl.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: "rule", values: ["scrollable-region-focusable", "nested-interactive", "button-name", "label", "aria-allowed-attr"] } }); return r.violations.map((x) => x.id + ": " + x.nodes.map((m) => m.target.join(" ")).filter((t) => t !== "#view").join(" | ")).filter((x) => !/: $/.test(x)); }); // #view (la scheda che scorre in verticale a 320x568) e' segnalata anche prima di questo task: non c'entra
      L.eq(`reduced + nomi lunghi (axe, scheda ${i}, ${n} caselle che scorrono): nessuna violazione`, v, []);
    }
    await rl.ctx.close();
  } else console.log("SKIP  axe (AXE_PATH non impostato)");

  // =================================================================== (g) nomi lunghi scritti dall'utente: scorrono, niente puntini
  for (const [nome, lang] of [["italiano", "it"], ["tedesco", "de"]]) {
    const p = await nuova({ lang });
    const trova = async (testo) => p.evaluate((t) => { const sel = typeof SCORRI_SEL === "string" ? SCORRI_SEL : ""; const e = [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().startsWith(t)); if (!e) return null; const cs = getComputedStyle(e); const sc = e.querySelector(":scope > .sc-in"); return { scorri: e.classList.contains("scorri"), anim: e.getAnimations({ subtree: true }).length, to: cs.textOverflow, sw: e.scrollWidth, cw: e.clientWidth, tx: e.textContent.trim(), invol: !!sc }; }, testo);
    // nome dell'abbonamento: scheda Abbonamenti
    await tabAbb(p);
    const abbo = await trova(NOME_ABBO);
    L.check(`${nome} 320 (g): il nome di abbonamento da 40 caratteri scorre (classe, animazione), testo intero`, abbo && abbo.scorri && abbo.anim >= 1 && abbo.tx === NOME_ABBO && abbo.sw > abbo.cw, abbo);
    L.check(`${nome} 320 (g): niente text-overflow: ellipsis sul nome dell'abbonamento`, abbo && abbo.to !== "ellipsis", abbo);
    // nome della persona: scheda Questo mese
    await p.click("#tabbar button:nth-child(1)"); await p.waitForTimeout(200);
    const pers = await trova(NOME_PERSONA);
    L.check(`${nome} 320 (g): il nome della persona 'Maximiliane-Alexandra Müller-Schmidt' scorre (testata della persona), testo intero`, pers && pers.scorri && pers.anim >= 1 && pers.tx === NOME_PERSONA && pers.sw > pers.cw, pers);
    // nessun elemento dell'elenco SCORRI_SEL ha ancora text-overflow: ellipsis calcolato
    const ellissi = await p.evaluate(() => [...document.querySelectorAll(typeof SCORRI_SEL === "string" ? SCORRI_SEL : "x-x")].filter((e) => getComputedStyle(e).textOverflow === "ellipsis").map((e) => e.tagName + "." + e.className));
    L.eq(`${nome} 320 (g): nessun elemento dei candidati ha text-overflow: ellipsis calcolato (Questo mese)`, ellissi, []);
    for (const i of [2, 3, 4, 5]) { await p.click(`#tabbar button:nth-child(${i})`); await p.waitForTimeout(150); const el2 = await p.evaluate(() => [...document.querySelectorAll(typeof SCORRI_SEL === "string" ? SCORRI_SEL : "x-x")].filter((e) => getComputedStyle(e).textOverflow === "ellipsis").map((e) => e.className)); if (el2.length) L.check(`${nome} 320 (g): scheda ${i} senza ellipsis`, false, el2); }
    // le righe Impostazioni -> numeri: l'etichetta con il nome lungo
    L.check(`${nome} 320 (g): nessun errore in pagina`, p.errors.length === 0, p.errors);
    L.check(`${nome} 320 (e): nessuno scorrimento orizzontale della pagina in nessuna scheda`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("app").scrollWidth <= innerWidth));
    await p.ctx.close();
  }
  // la scheda Impostazioni -> numeri di telefono (etichetta .row > label con il nome della persona)
  {
    const p = await nuova({ lang: "it" });
    await p.click("#tabbar button:nth-child(5)"); await p.waitForTimeout(200);
    await p.click("#phonesBtn"); await p.waitForTimeout(300); // "Numeri di telefono": chiusa all'avvio, le righe delle persone si aprono con un tocco
    const lab = await p.evaluate((nome) => { const e = [...document.querySelectorAll(".row > label")].find((x) => x.textContent.trim().startsWith(nome)); if (!e) return null; return { scorri: e.classList.contains("scorri"), to: getComputedStyle(e).textOverflow, anim: e.getAnimations({ subtree: true }).length, tx: e.textContent.trim() }; }, "Maximiliane");
    L.check("italiano 320 (g): l'etichetta del numero con il nome lungo (Impostazioni) scorre, niente puntini", lab && lab.scorri && lab.anim >= 1 && lab.to !== "ellipsis" && lab.tx === NOME_PERSONA, lab);
    await p.ctx.close();
  }

  // =================================================================== errori
  for (const [n, p] of [["it", it], ["de", de], ["reduced", rm], ["largo", deL]]) L.check(`${n}: nessun errore in console`, p.errors.length === 0, p.errors);

  await b.close(); srv.close();
  L.summary("06b scorrimento");
})().catch((e) => { console.error(e); process.exit(1); });
