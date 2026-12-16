// Prove: elenchi lunghi a tendina (Puntualita', Piu' cari, I tuoi promemoria): fino a 5 righe come prima, oltre le prime 5 e una riga "Mostra altri N".
// Uso: NODE_PATH=$(npm root -g) node test/funzionali/18-elenchi.js     (axe: AXE_PATH=.../axe.min.js; senza, axe e' saltato e lo dice)
"use strict";
const fs = require("fs");
const L = require("./lib.js");

const PERS = ["Anna", "Bruno", "Carla", "Dario", "Elena", "Franco", "Giulia", "Hugo"];
const GIU = new Date(2026, 0, 1).toISOString();
/** N abbonamenti (totali decrescenti: Abb 1 il piu' caro), ognuno con una persona diversa; N promemoria (4 attivi con giorni crescenti, poi in pausa, poi terminati) */
function elenchi(n, { rem = n } = {}) {
  const subs = Array.from({ length: n }, (_, i) => L.sub({ id: "s" + i, name: "Abb " + (i + 1), cat: ["video", "musica", "cloud", "giochi"][i % 4], total: (n - i) * 10 + 5, createdAt: GIU, billingDay: 20, members: [{ name: PERS[i], share: 3 }] }));
  const reminders = Array.from({ length: rem }, (_, i) => {
    const ended = i >= rem - 1 && rem >= 7, paused = !ended && i >= Math.min(4, rem - 1) && i < Math.min(4, rem - 1) + 2;
    return { id: "r" + i, day: 3 + i * 2, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: ended ? "data" : "mai", endCount: 12, endDate: ended ? new Date(2026, 1, 1).toISOString() : null, start: new Date(2026, 0, 1).toISOString(), label: "Prom " + (i + 1), all: true, subs: [], on: !paused };
  });
  return L.base({ subs, reminders });
}
const AXE = process.env.AXE_PATH || "";

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const apri = (o = {}) => L.open(b, url, { time: "2026-06-15T10:00:00+02:00", viewport: { width: 360, height: 800 }, ...o });
  // le tre sezioni: scheda, chiave, come si trovano le righe del gruppo, come si leggono i nomi
  const SEZ = [
    { nome: "Puntualita'", tab: "Statistiche", key: "puntualita", righe: ".row", nome1: (r) => r.querySelector(".grow > div").textContent },
    { nome: "Piu' cari", tab: "Statistiche", key: "piucari", righe: ".row", nome1: (r) => r.querySelector(".grow span").textContent },
    { nome: "Promemoria", tab: "Promemoria", key: "promemoria", righe: ".row", nome1: (r) => r.querySelector(".grow > div").textContent },
  ];
  const vai = async (p, s) => { await L.tab(p, s.tab); await p.waitForTimeout(250); };
  /** stato dell'elenco della sezione: gruppo che contiene (o conterrebbe) le righe */
  const stato = (p, s) => p.evaluate(([key, nome1src]) => {
    const f = new Function("r", "return (" + nome1src + ")(r)");
    const hb = document.getElementById("elencoBtn-" + key), bx = document.getElementById("elencoBox-" + key);
    let g = hb && hb.closest(".group");
    if (!g) { // senza tendina: il gruppo e' quello che ha le righe dell'elenco (l'ultimo .group della scheda con righe, prima della nota)
      const gs = [...document.querySelectorAll("#view .group")].filter((x) => x.querySelector(":scope > .row")); g = key === "puntualita" ? gs[gs.length - 2] : gs[gs.length - 1];
    }
    const vis = [...g.querySelectorAll(":scope > .row")].map(f), extra = bx ? [...bx.querySelectorAll(":scope > .row")].map(f) : [];
    return { ha: !!hb, tag: hb && hb.tagName, type: hb && hb.type, exp: hb && hb.getAttribute("aria-expanded"), ctl: hb && hb.getAttribute("aria-controls"), boxId: bx && bx.id, hidden: bx && bx.hidden, testo: hb && hb.querySelector(".grow").textContent, chev: hb && hb.querySelector(".chev").getAttribute("aria-hidden"), vis, extra, focus: bx ? bx.querySelectorAll("input, button, select, a[href], [tabindex], [role=button], [role=checkbox]").length : 0, h: hb && hb.getBoundingClientRect().height };
  }, [s.key, s.nome1.toString()]);

  for (const s of SEZ) {
    // ---------------------------------------------------------------- 5 righe: nessuna tendina
    {
      const p = await apri({ seed: elenchi(5) }); await vai(p, s);
      const st = await stato(p, s);
      L.check(`${s.nome} con 5 righe: nessuna tendina, 5 righe visibili come prima`, !st.ha && st.vis.length === 5, st);
      L.check(`nessun errore JS (${s.nome}, 5)`, p.errors.length === 0, p.errors);
      await p.ctx.close();
    }
    // ---------------------------------------------------------------- 6 righe: una riga di piu' nella tendina
    {
      const p = await apri({ seed: elenchi(6) }); await vai(p, s);
      const st = await stato(p, s);
      L.eq(`${s.nome} con 6 righe: 5 visibili e la tendina 'Mostra altri 1' (button, chiusa, aria-controls verso il contenitore nascosto, chevron nascosto al lettore)`,
        [st.vis.length, st.tag, st.type, st.exp, st.ctl === st.boxId && !!st.boxId, st.hidden, st.testo, st.chev], [5, "BUTTON", "button", "false", true, true, "Mostra altri 1", "true"]);
      L.check(`${s.nome}: la riga a tendina e' alta almeno 44 px`, st.h >= 44, st.h);
      await p.ctx.close();
    }
    // ---------------------------------------------------------------- 8 righe: apri, chiudi, tastiera, stato
    {
      const p = await apri({ seed: elenchi(8) }); await vai(p, s);
      const st0 = await stato(p, s);
      L.eq(`${s.nome} con 8 righe: 5 visibili, 'Mostra altri 3', da chiusa nessuna riga nel DOM e niente di focalizzabile nel contenitore`, [st0.vis.length, st0.testo, st0.exp, st0.extra.length, st0.focus], [5, "Mostra altri 3", "false", 0, 0]);
      const primi = st0.vis;
      await p.click("#elencoBtn-" + s.key); await p.waitForTimeout(100);
      const st1 = await stato(p, s);
      L.eq(`${s.nome}: un tocco apre (aria-expanded=true, 'Mostra meno', contenitore visibile) con le altre 3 righe sotto le prime 5, che restano com'erano`, [st1.exp, st1.testo, st1.hidden, st1.extra.length, st1.vis], ["true", "Mostra meno", false, 3, primi]);
      L.check(`${s.nome}: il fuoco resta sul pulsante e il chevron ruota`, await p.evaluate((k) => document.activeElement.id === "elencoBtn-" + k && (getComputedStyle(document.querySelector("#elencoBtn-" + k + " .chev")).transform !== "none" || document.getElementById("elencoBtn-" + k).classList.contains("open")), s.key));
      // ordine: le 8 righe (5 + 3)
      const tutte = [...st1.vis, ...st1.extra];
      if (s.key === "piucari") L.eq("Piu' cari: ordine dal piu' caro (Abb 1 ... Abb 8), le righe aggiunte continuano l'ordine", tutte, ["Abb 1", "Abb 2", "Abb 3", "Abb 4", "Abb 5", "Abb 6", "Abb 7", "Abb 8"]);
      if (s.key === "promemoria") L.eq("Promemoria: ordine attivi, in pausa, terminati (Prom 1-4 attivi, 5-6 in pausa, 7 ancora attivo; 8 terminato)", tutte.map((t) => t.replace(/ .*/, "") + " " + t.split(" ").pop()), ["Prom 1", "Prom 2", "Prom 3", "Prom 4", "Prom 7", "Prom 5", "Prom 6", "Prom 8"]);
      if (s.key === "puntualita") L.eq("Puntualita': le 8 persone sono tutte nell'elenco, una volta sola", [...new Set(tutte)].length + "/" + tutte.length, "8/8");
      // da tastiera
      await p.keyboard.press("Enter"); await p.waitForTimeout(100);
      L.eq(`${s.nome}: da tastiera Invio chiude (aria-expanded=false, nessuna riga extra, 'Mostra altri 3')`, await stato(p, s).then((x) => [x.exp, x.extra.length, x.testo, x.vis.length]), ["false", 0, "Mostra altri 3", 5]);
      await p.keyboard.press("Space"); await p.waitForTimeout(100);
      L.eq(`${s.nome}: da tastiera Spazio apre di nuovo`, await stato(p, s).then((x) => [x.exp, x.extra.length]), ["true", 3]);
      // resta aperta cambiando scheda (stato in memoria per sezione) e si chiude al riavvio
      await L.tab(p, s.tab === "Promemoria" ? "Abbonamenti" : "Promemoria"); await L.tab(p, s.tab); await p.waitForTimeout(250);
      L.eq(`${s.nome}: cambiando scheda e tornando e' ancora aperta`, await stato(p, s).then((x) => [x.exp, x.extra.length]), ["true", 3]);
      // stato non nei dati ne' nel backup
      const ch = await p.evaluate(() => { const j = JSON.stringify(S) + localStorage.getItem("qa.data.v1"); let ex = null; const orig = window.saveFile; window.saveFile = (n, m, c) => { ex = c; }; try { exportBackup(); } finally { window.saveFile = orig; } return { j: /apertiElenchi|elencoBtn|piucari|puntualita/.test(j), ex: /apertiElenchi|elencoBtn|piucari|puntualita/.test(ex || ""), tipo: apertiElenchi instanceof Set, chiavi: [...apertiElenchi], lock: typeof LOCK_KEYS !== "undefined" ? [...LOCK_KEYS].some((k) => /elenc|aperti/i.test(k)) : false }; });
      L.eq(`${s.nome}: l'apertura e' solo un Set in memoria (non in S, non nel salvataggio, non nel backup, non in LOCK_KEYS)`, [ch.j, ch.ex, ch.tipo, ch.chiavi.includes(s.key), ch.lock], [false, false, true, true, false]);
      await p.reload(); await L.enter(p); await vai(p, s);
      L.eq(`${s.nome}: dopo il riavvio e' di nuovo chiusa`, await stato(p, s).then((x) => [x.exp, x.extra.length]), ["false", 0]);
      // Riduci movimento
      L.check(`${s.nome}: senza 'Riduci movimento' il chevron ruota con una transizione`, await p.evaluate((k) => parseFloat(getComputedStyle(document.querySelector("#elencoBtn-" + k + " .chev")).transitionDuration) > 0, s.key));
      await p.emulateMedia({ reducedMotion: "reduce" });
      L.eq(`${s.nome}: con 'Riduci movimento' il chevron non ha transizione`, await p.evaluate((k) => getComputedStyle(document.querySelector("#elencoBtn-" + k + " .chev")).transitionDuration, s.key), "0s");
      L.check(`nessun errore JS (${s.nome}, 8)`, p.errors.length === 0, p.errors);
      await p.ctx.close();
    }
  }

  // =================================================================== sezioni: dettagli propri
  {
    // Promemoria: la riga aperta e' cliccabile e apre il foglio; un interruttore nella riga aperta non chiude l'elenco
    const p = await apri({ seed: elenchi(8) }); await L.tab(p, "Promemoria"); await p.waitForSelector("#elencoBtn-promemoria");
    await p.click("#elencoBtn-promemoria"); await p.waitForTimeout(100);
    await p.click('#elencoBox-promemoria .row:has-text("Prom 8") .grow'); await p.waitForSelector("#sheet:not([hidden])");
    L.eq("promemoria: toccare una riga della tendina apre il foglio del promemoria giusto", await p.evaluate(() => [document.getElementById("shTitle").textContent, [...document.querySelectorAll("#shBody input")].some((i) => i.value === "Prom 8")]), ["Modifica promemoria", true]);
    await p.click("#shCancel"); await p.waitForSelector("#sheet", { state: "hidden" });
    L.check("promemoria: chiuso il foglio l'elenco e' ancora aperto", await p.evaluate(() => document.getElementById("elencoBtn-promemoria").getAttribute("aria-expanded") === "true"));
    const sw = '#elencoBox-promemoria .row:has-text("Prom 6") input.switch'; // in pausa: accendendolo sale fra gli attivi (si riordina) e l'elenco resta aperto
    await p.click(sw); await p.waitForTimeout(200);
    L.eq("promemoria: accendere l'interruttore di una riga della tendina lo salva e l'elenco resta aperto (e si riordina)", await p.evaluate(() => [S.reminders.find((r) => r.id === "r5").on, document.getElementById("elencoBtn-promemoria").getAttribute("aria-expanded"), document.querySelectorAll("#elencoBox-promemoria .row").length]), [true, "true", 3]);
    L.check("nessun errore JS (promemoria)", p.errors.length === 0, p.errors);
    await p.ctx.close();
    // il conteggio considera anche quelli in pausa e terminati: 6 promemoria (di cui 2 in pausa) = 'Mostra altri 1'
    const q = await apri({ seed: elenchi(6) }); await L.tab(q, "Promemoria"); await q.waitForSelector("#elencoBtn-promemoria");
    L.eq("promemoria: 6 promemoria (4 attivi + 2 in pausa) = 5 righe + 'Mostra altri 1' (il conteggio include quelli in pausa)", await q.evaluate(() => [document.querySelectorAll("#view .group:last-of-type > .row").length, document.querySelector("#elencoBtn-promemoria .grow").textContent]), [5, "Mostra altri 1"]);
    await q.ctx.close();
  }
  {
    // Piu' cari con 7 abbonamenti: senza il taglio a 5; la barra resta relativa al massimo assoluto
    const p = await apri({ seed: elenchi(7) }); await L.tab(p, "Statistiche"); await p.waitForSelector("#elencoBtn-piucari");
    L.eq("piu' cari con 7 abbonamenti: 5 righe e 'Mostra altri 2'", await p.evaluate(() => [document.getElementById("elencoBtn-piucari").closest(".group").querySelectorAll(":scope > .row").length, document.querySelector("#elencoBtn-piucari .grow").textContent]), [5, "Mostra altri 2"]);
    await p.click("#elencoBtn-piucari"); await p.waitForTimeout(100);
    const w = await p.evaluate(() => [...document.getElementById("elencoBtn-piucari").closest(".group").querySelectorAll(".hbar")].map((e) => parseFloat(e.style.width)));
    L.check("piu' cari: 7 barre, la prima al 100%, le altre in proporzione al piu' caro (anche nelle righe aperte), mai sotto il 4%", w.length === 7 && w[0] === 100 && w.every((x, i) => i === 0 || x < w[i - 1]) && w[6] > 4 && Math.abs(w[6] - (15 / 75) * 100) < 0.5, w);
    await p.ctx.close();
    // 5 abbonamenti o meno: identico (5 righe, nessuna tendina); 4 abbonamenti: 4 righe
    const q = await apri({ seed: elenchi(4) }); await L.tab(q, "Statistiche"); await q.waitForTimeout(250);
    L.check("piu' cari con 4 abbonamenti: nessuna tendina", await q.evaluate(() => !document.getElementById("elencoBtn-piucari")));
    await q.ctx.close();
  }
  {
    // Puntualita' con 7 persone
    const p = await apri({ seed: elenchi(7) }); await L.tab(p, "Statistiche"); await p.waitForSelector("#elencoBtn-puntualita");
    L.eq("puntualita' con 7 persone: 5 righe e 'Mostra altri 2'; la nota 'Il ritardo si conta...' resta sotto il gruppo", await p.evaluate(() => { const g = document.getElementById("elencoBtn-puntualita").closest(".group"); return [g.querySelectorAll(":scope > .row").length, document.querySelector("#elencoBtn-puntualita .grow").textContent, /^Il ritardo si conta/.test(g.nextElementSibling.textContent)]; }), [5, "Mostra altri 2", true]);
    await p.ctx.close();
  }
  {
    // lingue e 320 px
    const p = await apri({ seed: elenchi(8), viewport: { width: 320, height: 640 } }); await L.tab(p, "Promemoria"); await p.waitForSelector("#elencoBtn-promemoria");
    for (const [lg, chiuso, aperto] of [["de", "Weitere 3 anzeigen", "Weniger anzeigen"], ["en", "Show 3 more", "Show less"], ["fr", "Afficher 3 de plus", "Afficher moins"], ["es", "Mostrar 3 más", "Mostrar menos"]]) {
      await p.evaluate((l) => { S.settings.lang = l; save(); applyLang(true); render(); }, lg); await p.waitForTimeout(250);
      const a = await p.evaluate(() => document.querySelector("#elencoBtn-promemoria .grow").textContent);
      await p.click("#elencoBtn-promemoria"); await p.waitForTimeout(100);
      const b2 = await p.evaluate(() => document.querySelector("#elencoBtn-promemoria .grow").textContent);
      await p.click("#elencoBtn-promemoria"); await p.waitForTimeout(100);
      L.eq(`promemoria (${lg}): '${chiuso}' / '${aperto}'`, [a, b2], [chiuso, aperto]);
    }
    L.eq("promemoria a 320 px: la pagina non scorre in orizzontale", await p.evaluate(() => { const v = document.getElementById("view"); return v.scrollWidth <= v.clientWidth; }), true);
    // etichetta lunga (traduzione finta): scorre
    await p.evaluate(() => { I18N.de = { "Mostra altri {0}": "Zeige noch viele weitere Eintraege dieser langen Liste an: {0}" }; S.settings.lang = "de"; save(); applyLang(true); render(); }); await p.waitForTimeout(500);
    L.check("promemoria: etichetta lunga della tendina scorre dentro la casella, il chevron resta nello schermo", await p.evaluate(() => { const g = document.querySelector("#elencoBtn-promemoria > .grow"), c = document.querySelector("#elencoBtn-promemoria .chev").getBoundingClientRect(); return g.classList.contains("scorri") && c.right <= 320 && c.width > 0; }));
    L.check("nessun errore JS (lingue)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== contrasti e axe
  {
    const A = require("../robustezza/a11y-lib.js");
    const haAxe = AXE && fs.existsSync(AXE);
    if (!haAxe) console.log("SKIP  axe non trovato (imposta AXE_PATH=.../axe.min.js): provo solo il contrasto reale");
    for (const [tema, mode] of [["predefinito", "chiaro"], ["stelle", "scuro"], ["sakura", "chiaro"]]) {
      const d = elenchi(8); d.settings.theme = tema; d.settings.mode = mode;
      const p = await apri({ seed: d, colorScheme: mode === "scuro" ? "dark" : "light", viewport: { width: 390, height: 1900 } });
      for (const [nome, tab, aperto] of [["Statistiche con le tendine chiuse", "Statistiche", false], ["Statistiche con le tendine aperte", "Statistiche", true], ["Promemoria con la tendina chiusa", "Promemoria", false], ["Promemoria con la tendina aperta", "Promemoria", true]]) {
        await L.tab(p, tab); await p.waitForTimeout(250);
        await p.evaluate(([k, ap]) => { apertiElenchi.clear(); if (ap) for (const x of k) apertiElenchi.add(x); render(); }, [tab === "Statistiche" ? ["puntualita", "piucari"] : ["promemoria"], aperto]);
        await p.waitForTimeout(300);
        if (haAxe) { process.env.AXE_PATH = AXE; const ax = await A.runAxe(p); L.check(`axe: ${nome} [${tema}/${mode}]`, ax.violations.length === 0, ax.violations.map((v) => `${v.id}x${v.nodes}: ${v.ex[0] || ""}`).join(" || ")); }
        const c = await A.contrastAudit(p);
        L.check(`contrasto reale: ${nome} [${tema}/${mode}]`, c.bad.length === 0, `${c.bad.length}/${c.total}: ` + c.bad.slice(0, 4).map((x) => `"${x.text}" ${x.ratio}:1<${x.need}`).join(" | "));
      }
      await p.ctx.close();
    }
  }

  await b.close(); srv.close(); L.summary("18 elenchi lunghi a tendina");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
