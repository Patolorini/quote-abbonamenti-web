// Prove: Questo mese con il menu a tendina delle persone (piu' di 4) e Abbonamenti raggruppati per tipo (intestazioni a tendina).
// Uso: NODE_PATH=$(npm root -g) node test/funzionali/17-gruppi.js     (axe: AXE_PATH=.../axe.min.js; senza, la prova axe e' saltata e lo dice)
"use strict";
const fs = require("fs"), path = require("path");
const L = require("./lib.js");

const GIU = new Date(2026, 5, 1).toISOString(); // gli abbonamenti iniziano a giugno: nessun mese arretrato
const M = (...n) => n.map((nm) => ({ name: nm, share: 5 }));
const sub = (o) => L.sub({ createdAt: GIU, billingDay: 20, ...o });
// 6 persone: Anna, Giulia, Luca, Marco, Piero, Sara
const NETFLIX = sub({ id: "nf", name: "Netflix", cat: "video", total: 20, members: M("Marco", "Giulia", "Luca") });
const DISNEY = sub({ id: "di", name: "Disney+", cat: "video", total: 12, members: M("Anna", "Piero") });
const SPOTIFY = sub({ id: "sp", name: "Spotify", cat: "musica", total: 22.95, members: M("Marco", "Sara") });
const ICLOUD = sub({ id: "ic", name: "iCloud+", cat: "cloud", total: 9.9, members: M("Luca") });
const OFFICE = sub({ id: "of", name: "Office", cat: "software", total: 99, cycle: 12, renewal: 6, members: M("Giulia") });
const SEI = () => L.base({ subs: [NETFLIX, DISNEY, SPOTIFY, ICLOUD], contacts: {} });
const QUATTRO = () => L.base({ subs: [sub({ id: "q", name: "Netflix", total: 20, members: M("Anna", "Giulia", "Luca", "Marco") })] });
const CINQUE = () => L.base({ subs: [sub({ id: "q", name: "Netflix", total: 20, members: M("Anna", "Giulia", "Luca", "Marco", "Piero") })] });
const ABB = () => L.base({ subs: [NETFLIX, DISNEY, SPOTIFY, ICLOUD, OFFICE] });

const AXE = process.env.AXE_PATH || "";

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const apri = (o = {}) => L.open(b, url, { seed: SEI(), time: "2026-06-15T10:00:00+02:00", viewport: { width: 360, height: 740 }, ...o });
  const mese = async (p) => { await L.tab(p, "Questo mese"); await p.waitForSelector("#view .summary"); };
  const abb = async (p) => { await L.tab(p, "Abbonamenti"); await p.waitForSelector("#view .catbtn"); };
  const nomi = (p) => p.evaluate(() => [...document.querySelectorAll("#view .sechead .nm")].map((e) => e.textContent));
  const stSel = (p) => p.evaluate(() => { const s = document.getElementById("monthSel"); return s && { tag: s.tagName, cls: s.className, val: s.value, voci: [...s.options].map((o) => [o.value, o.textContent]), aria: s.getAttribute("aria-label"), riga: s.parentElement.className, h: s.getBoundingClientRect().height, fuoco: document.activeElement === s }; });

  // =================================================================== A. Questo mese: menu delle persone
  {
    const p = await apri({ seed: QUATTRO() }); await mese(p);
    L.check("mese con 4 persone: nessun menu delle persone (soglia: piu' di 4), 4 schede come prima", await p.evaluate(() => !document.getElementById("monthSel") && document.querySelectorAll("#view .sechead .nm").length === 4 && document.querySelectorAll("#view select").length === 0));
    L.eq("mese con 4 persone: la costante PERSONE_PER_TENDINA vale 4", await p.evaluate(() => PERSONE_PER_TENDINA), 4);
    L.check("nessun errore JS (4 persone)", p.errors.length === 0, p.errors);
    await p.ctx.close();
    const q = await apri({ seed: CINQUE() }); await mese(q);
    L.eq("mese con 5 persone: il menu compare con 'Tutti (5)' e le 5 persone", (await stSel(q)).voci.map((v) => v[1]), ["Tutti (5)", "Anna", "Giulia", "Luca", "Marco", "Piero"]);
    await q.ctx.close();
    // 3 schede + 2 "In pari" = 5 persone mostrate: il menu c'e' ("Tutti (5)")
    const d = CINQUE(); d.payments = { "2026-06": {} };
    for (const n of ["piero", "marco"]) d.payments["2026-06"][`q|${n}`] = { on: new Date(2026, 5, 3).toISOString(), amount: 4 };
    const r = await apri({ seed: d }); await mese(r);
    const vv = await r.evaluate(() => ({ voci: [...document.getElementById("monthSel").options].length, schede: document.querySelectorAll("#view .sechead .nm").length, inPari: document.querySelectorAll("#view .settled").length }));
    L.eq("mese con 3 persone da pagare e 2 'In pari': il menu conta tutte e 5", vv, { voci: 6, schede: 3, inPari: 2 });
    await r.ctx.close();
  }
  {
    const p = await apri(); await mese(p);
    const s0 = await stSel(p);
    L.eq("mese con 6 persone: menu nativo (select.pick in una riga selrow), nome accessibile 'Mostra la persona', prima voce 'Tutti (6)', poi le persone in ordine alfabetico",
      [s0.tag, s0.cls, s0.riga, s0.aria, s0.voci.map((v) => v[1])], ["SELECT", "pick", "row selrow", "Mostra la persona", ["Tutti (6)", "Anna", "Giulia", "Luca", "Marco", "Piero", "Sara"]]);
    L.eq("mese: valori delle voci = chiavi delle persone ('' = tutti)", s0.voci.map((v) => v[0]), ["", "anna", "giulia", "luca", "marco", "piero", "sara"]);
    L.check("mese: all'inizio 'Tutti', alto almeno 44 px, la riga e' tutta il menu", s0.val === "" && s0.h >= 44);
    L.check("mese: il menu sta sotto la card riassunto e sopra la prima scheda", await p.evaluate(() => { const s = document.querySelector("#view .summary").getBoundingClientRect(), m = document.getElementById("monthSel").getBoundingClientRect(), h = document.querySelector("#view .sechead").getBoundingClientRect(); return s.bottom <= m.top && m.bottom <= h.top; }));
    L.eq("mese: con 'Tutti' le 6 persone hanno la scheda (Anna, Giulia, Luca, Marco, Piero, Sara)", await nomi(p), ["Anna", "Giulia", "Luca", "Marco", "Piero", "Sara"]);
    const riassunto = await p.evaluate(() => document.querySelector("#view .summary").innerText);
    // scegli Luca: solo la sua scheda, il riassunto e' quello del mese intero
    await p.evaluate(() => { document.getElementById("view").scrollTop = 40; });
    await L.scegli(p, "#monthSel", "luca"); await p.waitForTimeout(150);
    const s1 = await stSel(p);
    L.eq("mese: scegliendo Luca resta solo la sua scheda", await nomi(p), ["Luca"]);
    L.check("mese: le righe della scheda sono quelle di Luca (Netflix, iCloud+) e il riassunto non cambia", await p.evaluate(([r]) => { const g = document.querySelector("#view .sechead + .group"); return /Netflix/.test(g.innerText) && /iCloud\+/.test(g.innerText) && !/Disney/.test(g.innerText) && document.querySelector("#view .summary").innerText === r; }, [riassunto]));
    L.check("mese: dopo la scelta il menu mostra Luca e ha il fuoco", s1.val === "luca" && s1.fuoco, s1);
    L.check("mese: la voce 'Tutti (6)' resta 6 anche con una persona sola (e' il numero delle persone del mese)", s1.voci[0][1] === "Tutti (6)");
    // un'azione sulla scheda filtrata non toglie il filtro
    await p.click('#view button.ck >> nth=0'); await p.waitForTimeout(150);
    L.eq("mese: spuntando una quota il filtro resta (ancora solo Luca, menu su Luca)", [await nomi(p), (await stSel(p)).val], [["Luca"], "luca"]);
    await p.click('#view button.ck >> nth=0'); await p.waitForTimeout(100);
    // tutti
    await L.scegli(p, "#monthSel", ""); await p.waitForTimeout(150);
    L.eq("mese: tornando a 'Tutti (6)' ricompaiono le 6 schede", await nomi(p), ["Anna", "Giulia", "Luca", "Marco", "Piero", "Sara"]);
    L.check("nessun errore JS (filtro)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }
  {
    // schermo basso: la pagina scorre, e dopo la scelta lo scorrimento resta (come per la lingua)
    const p = await apri({ viewport: { width: 360, height: 400 } }); await mese(p);
    await p.evaluate(() => { document.getElementById("view").scrollTop = 120; });
    await L.scegli(p, "#monthSel", "luca"); await p.waitForTimeout(200);
    L.eq("mese: scegliendo una persona a pagina scorsa lo scorrimento resta e il fuoco e' sul menu", await p.evaluate(() => [document.getElementById("view").scrollTop, document.activeElement.id]), [120, "monthSel"]);
    await p.ctx.close();
  }
  {
    // una persona "in pari" (Piero ha pagato tutto prima di entrare nella scheda): si apre la sua riga
    const d = SEI(); d.payments = { "2026-06": { "di|piero": { on: new Date(2026, 5, 3).toISOString(), amount: 5 } } };
    const p = await apri({ seed: d }); await mese(p);
    L.eq("mese: Piero e' in pari (riga 'In pari' chiusa), le altre 5 hanno la scheda", [await nomi(p), await p.evaluate(() => [...document.querySelectorAll("#view .settled .nm")].map((e) => e.textContent)), await p.evaluate(() => document.querySelector("#view .settled").getAttribute("aria-expanded"))], [["Anna", "Giulia", "Luca", "Marco", "Sara"], ["Piero"], "false"]);
    await L.scegli(p, "#monthSel", "piero"); await p.waitForTimeout(150);
    const r = await p.evaluate(() => ({ nomi: [...document.querySelectorAll("#view .sechead")].map((e) => e.textContent), exp: document.querySelector("#view .settled").getAttribute("aria-expanded"), righe: [...document.querySelectorAll("#view .settled ~ .row, #view .group .row")].map((e) => e.innerText.replace(/\s+/g, " ")), fuoco: document.activeElement.id }));
    L.eq("mese: scegliendo Piero (in pari) si vede solo 'In pari' con la sua riga aperta e le sue quote, il fuoco e' sul menu", [r.nomi, r.exp, r.righe.some((t) => /Disney\+/.test(t) && /CHF 5\.00/.test(t)), r.fuoco], [["In pari"], "true", true, "monthSel"]);
    // riporta a tutti
    await L.scegli(p, "#monthSel", ""); await p.waitForTimeout(150);
    L.eq("mese: da Piero a 'Tutti' ricompaiono le 5 schede (Piero resta 'In pari')", [(await nomi(p)).length, await p.evaluate(() => document.querySelectorAll("#view .settled").length)], [5, 1]);
    await p.ctx.close();
  }
  {
    // cambiando mese si azzera; la scelta non e' ricordata tornando al mese di prima
    const p = await apri(); await mese(p);
    await L.scegli(p, "#monthSel", "marco"); await p.waitForTimeout(100);
    await p.click('#top button[aria-label="Mese successivo"]'); await p.waitForTimeout(150);
    const lug = await p.evaluate(() => ({ val: document.getElementById("monthSel") && document.getElementById("monthSel").value, schede: document.querySelectorAll("#view .sechead .nm").length, titolo: document.querySelector("#top h1").textContent, mp: monthPerson }));
    L.eq("mese: cambiando mese il menu torna su 'Tutti' e si vedono tutte le persone", lug, { val: "", schede: 6, titolo: "Luglio 2026", mp: null });
    await p.click('#top button[aria-label="Mese precedente"]'); await p.waitForTimeout(150);
    L.eq("mese: tornando al mese di prima non c'e' piu' il filtro", await p.evaluate(() => [document.getElementById("monthSel").value, document.querySelectorAll("#view .sechead .nm").length]), ["", 6]);
    // la persona scelta non esiste piu' (tolta dai dati): il filtro si azzera
    await L.scegli(p, "#monthSel", "sara"); await p.waitForTimeout(100);
    const dopo = await p.evaluate(() => { S.subs = S.subs.filter((s) => s.id !== "sp"); save(); render(); return { val: document.getElementById("monthSel") && document.getElementById("monthSel").value, n: document.querySelectorAll("#view .sechead .nm").length, mp: monthPerson, voci: document.getElementById("monthSel") ? [...document.getElementById("monthSel").options].map((o) => o.textContent) : null }; });
    L.eq("mese: se la persona scelta non c'e' piu' nel mese il filtro si azzera (anche se restano 5 persone e il menu)", dopo, { val: "", n: 5, mp: null, voci: ["Tutti (5)", "Anna", "Giulia", "Luca", "Marco", "Piero"] });
    // sotto le 5 persone il menu sparisce e il filtro con lui
    await L.scegli(p, "#monthSel", "anna"); await p.waitForTimeout(100);
    const sotto = await p.evaluate(() => { S.subs = S.subs.filter((s) => s.id !== "di"); save(); render(); return { menu: !!document.getElementById("monthSel"), n: document.querySelectorAll("#view .sechead .nm").length, mp: monthPerson }; });
    L.eq("mese: scendendo a 3 persone (Giulia, Luca, Marco) il menu sparisce e restano tutte le schede", sotto, { menu: false, n: 3, mp: null });
    await p.ctx.close();
  }
  {
    // solo in memoria: non in S, non nel salvataggio, non nel backup; dopo il riavvio e' vuoto
    const p = await apri(); await mese(p);
    await L.scegli(p, "#monthSel", "giulia"); await p.waitForTimeout(100);
    const ch = await p.evaluate(() => { const j = JSON.stringify(S) + localStorage.getItem("qa.data.v1"); let ex = null; const orig = window.saveFile; window.saveFile = (n, m, c) => { ex = c; }; try { exportBackup(); } finally { window.saveFile = orig; } return { j: /monthPerson|monthSel|"giulia"\s*:\s*null/.test(j), ex: /monthPerson|monthSel|closedCats/.test(ex || ""), tipo: typeof monthPerson, val: monthPerson, lock: typeof LOCK_KEYS !== "undefined" ? [...LOCK_KEYS].some((k) => /month|cat/i.test(k)) : false, chiavi: Object.keys(JSON.parse(ex)).sort() }; });
    L.eq("mese: la persona scelta e' solo una variabile in memoria (non in S, non nel salvataggio, non nel backup, non in LOCK_KEYS)", [ch.j, ch.ex, ch.tipo, ch.val, ch.lock], [false, false, "string", "giulia", false]);
    L.eq("mese: il backup ha le chiavi di sempre", ch.chiavi, ["contacts", "exportedAt", "payments", "reminders", "settings", "subs", "v"]);
    await p.reload(); await L.enter(p); await mese(p);
    L.eq("mese: dopo il riavvio e' di nuovo 'Tutti'", await p.evaluate(() => [document.getElementById("monthSel").value, document.querySelectorAll("#view .sechead .nm").length]), ["", 6]);
    await p.ctx.close();
  }
  {
    // tastiera: frecce sul menu chiuso cambiano la voce (evento change), il fuoco resta sul menu
    const p = await apri(); await mese(p);
    await p.focus("#monthSel"); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(450);
    const k1 = await stSel(p);
    L.check("mese da tastiera: freccia giu' sul menu sceglie la prima persona (Anna) e il fuoco resta sul menu", k1.val === "anna" && k1.fuoco && (await nomi(p)).join() === "Anna", [k1.val, k1.fuoco]);
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(450);
    L.check("mese da tastiera: ancora freccia giu' passa a Giulia", (await stSel(p)).val === "giulia" && (await nomi(p)).join() === "Giulia");
    await p.keyboard.press("Home"); await p.waitForTimeout(450);
    L.check("mese da tastiera: Inizio torna a 'Tutti (6)'", (await stSel(p)).val === "" && (await nomi(p)).length === 6);
    L.check("mese da tastiera: il menu e' il primo controllo della pagina, prima dei pulsanti delle schede", await p.evaluate(() => document.querySelector("#view select, #view button, #view input").id === "monthSel"));
    L.check("nessun errore JS (tastiera)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }
  {
    // lingua: voce, nome accessibile e nomi delle persone (che restano come scritti)
    const p = await apri(); await mese(p);
    await p.evaluate(() => { S.settings.lang = "de"; save(); applyLang(true); render(); }); await p.waitForTimeout(300);
    const de = await stSel(p);
    L.eq("mese (de): 'Alle (6)' e nome accessibile 'Person anzeigen'; le persone restano com'erano", [de.voci.map((v) => v[1]), de.aria], [["Alle (6)", "Anna", "Giulia", "Luca", "Marco", "Piero", "Sara"], "Person anzeigen"]);
    for (const [lg, tutti, ar] of [["en", "All (6)", "Show person"], ["fr", "Tous (6)", "Afficher la personne"], ["es", "Todos (6)", "Mostrar la persona"]]) {
      await p.evaluate((l) => { S.settings.lang = l; save(); applyLang(true); render(); }, lg); await p.waitForTimeout(200);
      const s = await stSel(p);
      L.eq(`mese (${lg}): '${tutti}' e '${ar}'`, [s.voci[0][1], s.aria], [tutti, ar]);
    }
    await p.ctx.close();
    // 320 px: niente scorrimento orizzontale, il testo del menu entra
    const q = await apri({ viewport: { width: 320, height: 640 } }); await mese(q);
    L.eq("mese a 320 px: la pagina non scorre in orizzontale e il testo del menu entra", await q.evaluate(() => { const s = document.getElementById("monthSel"), v = document.getElementById("view"); return [v.scrollWidth <= v.clientWidth, s.scrollWidth <= s.clientWidth]; }), [true, true]);
    await q.ctx.close();
  }

  // =================================================================== B. Abbonamenti: un gruppo per tipo
  {
    const p = await apri({ seed: ABB() }); await abb(p);
    const st = () => p.evaluate(() => [...document.querySelectorAll("#view .catgroup")].map((g) => { const hb = g.querySelector(".catbtn"), bx = g.querySelector(".catbox"); return { id: hb.id, tag: hb.tagName, type: hb.type, exp: hb.getAttribute("aria-expanded"), ctl: hb.getAttribute("aria-controls"), boxId: bx.id, hidden: bx.hidden, nome: hb.querySelector(".ttl").textContent, n: hb.querySelector(".sub").textContent, tot: hb.querySelector(".amt").textContent, righe: [...g.querySelectorAll(".catbox .row .ttl > span:first-child")].map((e) => e.textContent), chev: hb.querySelector(".chev").getAttribute("aria-hidden") }; }));
    const g0 = await st();
    L.eq("abbonamenti: un gruppo per tipo, nell'ordine dei tipi (Musica, Video, Cloud, Software) e solo quelli con abbonamenti",
      g0.map((g) => g.nome), ["Musica", "Video", "Cloud", "Software"]);
    L.eq("abbonamenti: conteggio e totale al mese di ogni gruppo (Software: 99/12 = 8.25)", g0.map((g) => [g.n, g.tot]), [["1 abbonamento", "CHF 22.95"], ["2 abbonamenti", "CHF 32.00"], ["1 abbonamento", "CHF 9.90"], ["1 abbonamento", "CHF 8.25"]]);
    L.eq("abbonamenti: Netflix e Disney+ stanno insieme in Video (ordine alfabetico), Spotify in Musica", g0.map((g) => g.righe), [["Spotify"], ["Disney+", "Netflix"], ["iCloud+"], ["Office"]]);
    L.eq("abbonamenti: intestazione = button, aperta di default (aria-expanded=true), aria-controls verso il contenitore, chevron nascosto al lettore",
      g0.map((g) => [g.tag, g.type, g.exp, g.ctl === g.boxId && !!g.boxId, g.hidden, g.chev]), g0.map(() => ["BUTTON", "button", "true", true, false, "true"]));
    L.check("abbonamenti: niente gruppo per i tipi senza abbonamenti (giochi, notizie, fitness, internet, altro)", g0.length === 4);
    L.check("abbonamenti: Netflix e Disney+ nello stesso .group, Spotify in un altro", await p.evaluate(() => { const g = (n) => [...document.querySelectorAll("#view .row")].find((r) => r.querySelector(".ttl > span").textContent === n).closest(".group"); return g("Netflix") === g("Disney+") && g("Netflix") !== g("Spotify"); }));
    L.check("abbonamenti: il testo del pulsante dice nome, conteggio e totale", await p.evaluate(() => /^Video\s*2 abbonamenti\s*CHF 32\.00/.test(document.getElementById("catBtn-video").textContent.replace(/\s+/g, " ").trim())) || (await p.evaluate(() => document.getElementById("catBtn-video").textContent)));
    L.check("abbonamenti: l'intestazione e' alta almeno 44 px e porta la pastiglia colorata del tipo", await p.evaluate(() => { const h = document.getElementById("catBtn-video"); return h.getBoundingClientRect().height >= 44 && !!h.querySelector(".tile svg"); }));
    L.check("abbonamenti: la nota in fondo dice 'La tua parte ≈ ...' ed e' ancora l'ultima cosa", await p.evaluate(() => { const f = [...document.querySelectorAll("#view .secfoot")].pop(); return /^La tua parte ≈ CHF \d+\.\d\d al mese$/.test(f.textContent) && f === document.getElementById("view").lastElementChild; }));
    const nota0 = await p.evaluate(() => document.querySelector("#view .secfoot").textContent);
    L.check("abbonamenti: le righe hanno lo stesso contenuto di prima (nome, 'tua ... · persone', importo)", await p.evaluate(() => { const r = [...document.querySelectorAll("#view .catbox .row")].find((x) => x.querySelector(".ttl > span").textContent === "Netflix"); return /tua CHF 5\.00 · Marco, Giulia, Luca/.test(r.innerText) && /CHF 20\.00/.test(r.querySelector(".amt").textContent); }));
    L.check("abbonamenti: il separatore fra intestazione e prima riga c'e' e le righe sono toccabili (role=button, tabindex)", await p.evaluate(() => { const r = document.querySelector("#view .catbox .row"); return getComputedStyle(r, "::before").borderTopWidth !== "0px" && (r.getAttribute("role") === "button" || r.tabIndex === 0); }));

    // chiudi Video
    await p.click("#catBtn-video"); await p.waitForTimeout(100);
    const g1 = await st(), v1 = g1[1];
    L.eq("abbonamenti: toccando Video si chiude (aria-expanded=false, contenitore nascosto), gli altri restano aperti", [v1.exp, v1.hidden, g1.filter((g) => g.id !== "catBtn-video").every((g) => g.exp === "true" && !g.hidden)], ["false", true, true]);
    L.eq("abbonamenti: da chiuso nessuna riga nel DOM e niente di focalizzabile nel contenitore", await p.evaluate(() => { const b = document.getElementById("catBox-video"); return [b.querySelectorAll(".row").length, b.querySelectorAll("input, button, select, a[href], [tabindex], [role=button]").length, [...document.querySelectorAll("#view .row .ttl > span")].map((e) => e.textContent).includes("Netflix")]; }), [0, 0, false]);
    L.eq("abbonamenti: il fuoco resta sul pulsante e l'intestazione conserva conteggio e totale", await p.evaluate(() => [document.activeElement.id, document.getElementById("catBtn-video").querySelector(".sub").textContent, document.getElementById("catBtn-video").querySelector(".amt").textContent]), ["catBtn-video", "2 abbonamenti", "CHF 32.00"]);
    L.check("abbonamenti: chiudere un gruppo non cambia la nota 'La tua parte' (e' sul mese intero)", await p.evaluate((n) => document.querySelector("#view .secfoot").textContent === n, nota0));
    await p.waitForTimeout(350);
    L.check("abbonamenti: da chiuso il chevron non e' ruotato, da aperto si'", await p.evaluate(() => { const t = (id) => getComputedStyle(document.querySelector("#" + id + " .chev")).transform; return t("catBtn-video") === "none" && t("catBtn-cloud") !== "none"; }));
    L.check("abbonamenti: da chiuso il Tab dal gruppo Musica passa all'intestazione Video e poi a Cloud (salta le righe chiuse)", await (async () => {
      await p.focus("#catBtn-musica"); await p.keyboard.press("Tab"); // la riga di Spotify (aperta)
      await p.keyboard.press("Tab"); const a = await p.evaluate(() => document.activeElement.id);
      await p.keyboard.press("Tab"); const c = await p.evaluate(() => document.activeElement.id);
      return a === "catBtn-video" && c === "catBtn-cloud" ? true : [a, c];
    })());
    // la scelta resta cambiando scheda
    await L.tab(p, "Statistiche"); await L.tab(p, "Abbonamenti"); await p.waitForSelector("#view .catbtn");
    L.eq("abbonamenti: cambiando scheda e tornando, Video e' ancora chiuso (stato in memoria)", (await st())[1].exp, "false");
    // riapri da tastiera
    await p.focus("#catBtn-video"); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
    const g2 = await st();
    L.eq("abbonamenti: da tastiera Invio riapre Video, con le righe in ordine alfabetico", [g2[1].exp, g2[1].hidden, g2[1].righe], ["true", false, ["Disney+", "Netflix"]]);
    await p.keyboard.press("Space"); await p.waitForTimeout(100);
    L.eq("abbonamenti: da tastiera Spazio chiude", [(await st())[1].exp, (await st())[1].righe], ["false", []]);
    await p.keyboard.press("Space"); await p.waitForTimeout(100);
    // la riga apre ancora il foglio
    await p.click("#catBox-video .row >> nth=1"); await p.waitForSelector("#sheet:not([hidden])");
    L.eq("abbonamenti: toccare una riga apre il foglio dell'abbonamento giusto (Netflix)", await p.evaluate(() => document.querySelector("#shBody input.in").value), "Netflix");
    await p.click("#shCancel"); await p.waitForSelector("#sheet", { state: "hidden" });
    L.check("abbonamenti: chiuso il foglio, i gruppi sono come prima", (await st()).every((g) => g.exp === "true"));
    // cambia un prezzo: totale del gruppo e nota si aggiornano
    await p.evaluate(() => { S.subs.find((s) => s.id === "di").total = 20; save(); render(); });
    L.eq("abbonamenti: cambiando il prezzo di Disney+ il totale di Video diventa CHF 40.00", (await st())[1].tot, "CHF 40.00");
    // stato solo in memoria
    const ch = await p.evaluate(() => { document.getElementById("catBtn-cloud").click(); const j = JSON.stringify(S) + localStorage.getItem("qa.data.v1"); let ex = null; const orig = window.saveFile; window.saveFile = (n, m, c) => { ex = c; }; try { exportBackup(); } finally { window.saveFile = orig; } return { j: /closedCats|catBtn|"cloud"\s*:\s*true/.test(j), ex: /closedCats|catBtn/.test(ex || ""), tipo: typeof closedCats, sets: closedCats instanceof Set && [...closedCats], lock: typeof LOCK_KEYS !== "undefined" ? [...LOCK_KEYS].some((k) => /closed|cat/i.test(k)) : false }; });
    L.eq("abbonamenti: i tipi chiusi sono solo un Set in memoria (non in S, non nel salvataggio, non nel backup, non in LOCK_KEYS)", ch, { j: false, ex: false, tipo: "object", sets: ["cloud"], lock: false });
    await p.reload(); await L.enter(p); await abb(p);
    L.check("abbonamenti: dopo il riavvio sono tutti aperti", (await st()).every((g) => g.exp === "true" && !g.hidden));
    // chevron con "Riduci movimento"
    L.check("abbonamenti: senza 'Riduci movimento' il chevron ruota con una transizione", await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#catBtn-video .chev")).transitionDuration) > 0));
    await p.emulateMedia({ reducedMotion: "reduce" });
    L.eq("abbonamenti: con 'Riduci movimento' il chevron non ha transizione", await p.evaluate(() => getComputedStyle(document.querySelector("#catBtn-video .chev")).transitionDuration), "0s");
    L.check("nessun errore JS (abbonamenti)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }
  {
    // un solo tipo: l'intestazione c'e' lo stesso; tipo sconosciuto -> Altro; nessun abbonamento: stato vuoto invariato
    const p = await apri({ seed: L.base({ subs: [sub({ id: "n", name: "Netflix", total: 20, members: M("Marco") })] }) }); await abb(p);
    L.eq("abbonamenti con un solo tipo: l'intestazione c'e' lo stesso ('Video', '1 abbonamento', 'CHF 20.00')", await p.evaluate(() => [...document.querySelectorAll("#view .catbtn")].map((h) => [h.querySelector(".ttl").textContent, h.querySelector(".sub").textContent, h.querySelector(".amt").textContent])), [["Video", "1 abbonamento", "CHF 20.00"]]);
    const alt = await p.evaluate(() => { S.subs.push({ ...JSON.parse(JSON.stringify(S.subs[0])), id: "z", name: "Zeta", cat: "tipo-inventato" }); save(); render(); return [...document.querySelectorAll("#view .catbtn")].map((h) => [h.id, h.querySelector(".ttl").textContent, h.querySelector(".sub").textContent]); });
    L.eq("abbonamenti: un tipo sconosciuto finisce in 'Altro' (dopo gli altri tipi), senza errori", alt, [["catBtn-video", "Video", "1 abbonamento"], ["catBtn-altro", "Altro", "1 abbonamento"]]);
    await p.evaluate(() => { S.subs = []; save(); render(); });
    L.check("abbonamenti senza abbonamenti: stato vuoto come prima, nessuna intestazione", await p.evaluate(() => document.querySelectorAll("#view .catbtn").length === 0 && /Nessun abbonamento/.test(document.getElementById("view").innerText)));
    L.check("nessun errore JS (un tipo)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }
  {
    // etichetta lunga (traduzione finta, 320 px): scorre invece di tagliarsi; il conteggio e il totale restano visibili
    const p = await apri({ viewport: { width: 320, height: 640 }, seed: L.base({ subs: [sub({ id: "n", name: "Swisscom", cat: "internet", total: 59.9, members: M("Marco") })] }) }); await abb(p);
    await p.evaluate(() => { I18N.de = { "Internet e telefono": "Internet und Telefonanbieter deines gesamten Haushalts samt Mobilfunk" }; S.settings.lang = "de"; save(); applyLang(true); render(); });
    await p.waitForTimeout(500);
    L.check("abbonamenti: nome del tipo molto lungo a 320 px: scorre nella casella, conteggio e totale restano nello schermo, la pagina non scorre di lato", await p.evaluate(() => { const t = document.querySelector("#catBtn-internet .ttl > span"), a = document.querySelector("#catBtn-internet .amt").getBoundingClientRect(), c = document.querySelector("#catBtn-internet .sub").getBoundingClientRect(), v = document.getElementById("view"); return t.classList.contains("scorri") && a.right <= 320 && a.width > 0 && c.width > 0 && v.scrollWidth <= v.clientWidth; }));
    await p.ctx.close();
    // lingue: conteggio al singolare/plurale e nome del tipo tradotti
    const q = await apri({ seed: ABB() }); await abb(q);
    await q.evaluate(() => { S.settings.lang = "fr"; save(); applyLang(true); render(); }); await q.waitForTimeout(200);
    L.eq("abbonamenti (fr): nome del tipo, '1 abonnement' / '2 abonnements'", await q.evaluate(() => [...document.querySelectorAll("#view .catbtn")].slice(0, 2).map((h) => [h.querySelector(".ttl").textContent, h.querySelector(".sub").textContent])), [["Musique", "1 abonnement"], ["Vidéo", "2 abonnements"]]);
    await q.ctx.close();
  }

  // =================================================================== D. il menu nativo non resta aperto (iPhone): scelta rimandata e select sbloccato
  {
    const TOCCO = { isMobile: true, hasTouch: true };
    const conta = (p) => p.evaluate(() => { window.__nr = 0; if (window.__wr) return; window.__wr = true; const r = render; window.render = function () { window.__nr++; return r.apply(this, arguments); }; });
    const cambia = (p, id, v) => p.evaluate(([id, v]) => { const s = document.getElementById(id); s.focus(); s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }, [id, v]);
    const p = await apri({ ctxOpts: TOCCO }); await mese(p);
    L.check("telefono (tocco): la prova gira con (hover: none) o (pointer: coarse)", await p.evaluate(() => matchMedia("(hover: none), (pointer: coarse)").matches));
    await conta(p);
    await cambia(p, "monthSel", "luca");
    const subito = await p.evaluate(() => ({ attivo: document.activeElement.id || document.activeElement.tagName, mp: monthPerson, nr: window.__nr, schede: document.querySelectorAll("#view .sechead .nm").length, pende: !!document.getElementById("monthSel").__rinvio }));
    L.eq("telefono: subito dopo il cambio il select e' sbloccato (blur), la pagina NON e' stata ridisegnata e la scelta e' in attesa", subito, { attivo: "BODY", mp: null, nr: 0, schede: 6, pende: true });
    await p.waitForFunction(() => monthPerson === "luca", null, { timeout: 3000 });
    await p.waitForTimeout(100);
    L.eq("telefono: dopo l'attesa la scelta e' applicata (una sola volta) e il menu nuovo e' su Luca", await p.evaluate(() => [window.__nr, document.getElementById("monthSel").value, document.querySelectorAll("#view .sechead .nm").length, document.getElementById("monthSel") !== null]), [1, "luca", 1, true]);
    // due change ravvicinati: una sola applicazione, vale l'ultimo valore
    await conta(p);
    await cambia(p, "monthSel", "anna"); await cambia(p, "monthSel", "sara");
    await p.waitForFunction(() => monthPerson === "sara", null, { timeout: 3000 }); await p.waitForTimeout(100);
    L.eq("telefono: due change ravvicinati (Anna poi Sara) = una sola applicazione, resta Sara", await p.evaluate(() => [window.__nr, monthPerson, document.getElementById("monthSel").value]), [1, "sara", "sara"]);
    // il select sparisce prima dello scadere: non si fa niente
    await conta(p);
    await p.evaluate(() => { const s = document.getElementById("monthSel"); s.value = "giulia"; s.dispatchEvent(new Event("change", { bubbles: true })); document.getElementById("view").textContent = ""; });
    await p.waitForTimeout(500);
    L.eq("telefono: se il select non e' piu' nel DOM allo scadere la scelta non si applica (nessun ridisegno, nessun errore)", await p.evaluate(() => [window.__nr, monthPerson]), [0, "sara"]);
    // un valore uguale a quello gia' applicato non ridisegna
    await p.evaluate(() => render()); await conta(p);
    await cambia(p, "monthSel", "sara"); await p.waitForTimeout(500);
    L.eq("telefono: stesso valore gia' applicato: nessun ridisegno in piu'", await p.evaluate(() => window.__nr), 0);
    // Lingua: stessa cosa
    await L.tab(p, "Impostazioni"); await p.waitForSelector("#langSel"); await conta(p);
    await cambia(p, "langSel", "de");
    const l1 = await p.evaluate(() => ({ attivo: document.activeElement.id || document.activeElement.tagName, lang: S.settings.lang || "auto", nr: window.__nr }));
    L.eq("telefono, Lingua: subito dopo il cambio il select e' sbloccato e la lingua non e' ancora cambiata", l1, { attivo: "BODY", lang: "auto", nr: 0 });
    await p.waitForFunction(() => S.settings.lang === "de", null, { timeout: 3000 }); await p.waitForTimeout(100);
    L.eq("telefono, Lingua: poi la lingua cambia una sola volta e il menu e' tedesco", await p.evaluate(() => [window.__nr, document.getElementById("langSel").value, document.documentElement.lang]), [1, "de", "de"]);
    await conta(p); await cambia(p, "langSel", "fr"); await cambia(p, "langSel", "es");
    await p.waitForFunction(() => S.settings.lang === "es", null, { timeout: 3000 }); await p.waitForTimeout(100);
    L.eq("telefono, Lingua: due change ravvicinati = una sola applicazione (Espanol)", await p.evaluate(() => [window.__nr, S.settings.lang]), [1, "es"]);
    L.check("nessun errore JS (telefono)", p.errors.length === 0, p.errors);
    await p.ctx.close();
    // computer (mouse e tastiera): il fuoco NON si toglie (le frecce di fila funzionano), la scelta e' comunque rimandata
    const q = await apri(); await mese(q); await conta(q);
    L.check("computer: la prova gira senza (hover: none)", await q.evaluate(() => !matchMedia("(hover: none), (pointer: coarse)").matches));
    await q.focus("#monthSel"); await q.keyboard.press("ArrowDown");
    const k = await q.evaluate(() => ({ attivo: document.activeElement.id, mp: monthPerson, nr: window.__nr }));
    L.eq("computer: dopo la freccia il fuoco resta sul menu e la scelta e' in attesa", k, { attivo: "monthSel", mp: null, nr: 0 });
    await q.keyboard.press("ArrowDown"); await q.waitForFunction(() => monthPerson === "giulia", null, { timeout: 3000 }); await q.waitForTimeout(100);
    L.eq("computer: due frecce di fila (Anna, Giulia) = una sola applicazione, Giulia, fuoco sul menu", await q.evaluate(() => [window.__nr, monthPerson, document.activeElement.id]), [1, "giulia", "monthSel"]);
    await q.ctx.close();
  }

  // =================================================================== C. contrasti e axe sulle schermate nuove
  {
    const A = require("../robustezza/a11y-lib.js");
    const haAxe = AXE && fs.existsSync(AXE);
    if (!haAxe) console.log("SKIP  axe non trovato (imposta AXE_PATH=.../axe.min.js): provo solo il contrasto reale");
    const combo = [["predefinito", "chiaro"], ["predefinito", "scuro"], ["sakura", "chiaro"], ["stelle", "scuro"]];
    for (const [tema, mode] of combo) {
      const d = SEI(); d.settings.theme = tema; d.settings.mode = mode;
      const p = await apri({ seed: d, colorScheme: mode === "scuro" ? "dark" : "light", viewport: { width: 390, height: 1500 } });
      for (const [nome, vai] of [["Questo mese con il menu", async () => { await mese(p); }], ["Questo mese con una persona scelta", async () => { await mese(p); await L.scegli(p, "#monthSel", "marco"); await p.waitForTimeout(200); }],
        ["Abbonamenti per tipo", async () => { await abb(p); }], ["Abbonamenti con un tipo chiuso", async () => { await abb(p); await p.click("#catBtn-video"); await p.waitForTimeout(150); }]]) {
        await vai(); await p.waitForTimeout(250);
        if (haAxe) { process.env.AXE_PATH = AXE; const ax = await A.runAxe(p); L.check(`axe: ${nome} [${tema}/${mode}]`, ax.violations.length === 0, ax.violations.map((v) => `${v.id}x${v.nodes}: ${v.ex[0] || ""}`).join(" || ")); }
        const c = await A.contrastAudit(p);
        L.check(`contrasto reale: ${nome} [${tema}/${mode}]`, c.bad.length === 0, `${c.bad.length}/${c.total}: ` + c.bad.slice(0, 4).map((x) => `"${x.text}" ${x.ratio}:1<${x.need}`).join(" | "));
      }
      await p.ctx.close();
    }
  }

  await b.close(); srv.close(); L.summary("17 gruppi: Questo mese a tendina, Abbonamenti per tipo");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
