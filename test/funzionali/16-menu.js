// Prove: niente bande dietro le scritte (temi con sfondo animato) e menu a tendina in Impostazioni (lingua, numeri di telefono).
// Uso: NODE_PATH=$(npm root -g) node test/funzionali/16-menu.js
"use strict";
const L = require("./lib.js");

const SP = L.sub({ id: "sp", name: "Spotify", cat: "musica", total: 22.95, billingDay: 5, members: [{ name: "Marco", share: 5.75 }, { name: "Giulia", share: 5.75 }, { name: "Luca", share: 5.75 }] });
const seed = (extra = {}) => L.base({ subs: [SP], contacts: { marco: "+41 79 123 45 67" }, ...extra });
const TRASPARENTE = "rgba(0, 0, 0, 0)";

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const apri = (o = {}) => L.open(b, url, { seed: seed(), time: "2026-06-15T10:00:00+02:00", viewport: { width: 360, height: 740 }, ...o });
  const impostazioni = async (p) => { await L.tab(p, "Impostazioni"); await p.waitForSelector("#langSel"); };
  const spazi = (p) => p.evaluate(() => ({ btn: !!document.getElementById("phonesBtn"), inputs: document.querySelectorAll('#view input[id^="phs-"]').length }));

  // =================================================================== A. niente bande dietro le scritte
  {
    const p = await apri(); await impostazioni(p);
    const temiDeco = await p.evaluate(() => Object.keys(THEMES).filter((k) => THEMES[k].deco));
    L.check("ci sono temi con sfondo animato da provare (sakura, stelle, ...)", temiDeco.length >= 5 && temiDeco.includes("sakura") && temiDeco.includes("stelle"), temiDeco);
    L.check("nessuna regola CSS dà uno sfondo a .sechead o .secfoot (nemmeno con has-deco)", await p.evaluate(() => {
      const rr = [];
      for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; } for (const r of rules) if (r.selectorText && /\.sech?ead|\.secfoot/.test(r.selectorText) && (r.style.background || r.style.backgroundColor || r.style.backgroundClip)) rr.push(r.cssText); }
      return rr.length === 0 ? true : rr;
    }));
    for (const dark of [false, true]) {
      const brutti = [];
      for (const k of temiDeco) {
        const r = await p.evaluate(([tema, scuro]) => {
          S.settings.theme = tema; S.settings.mode = scuro ? "scuro" : "chiaro"; save(); render();
          const stile = (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.backgroundImage, c.backgroundClip]; };
          const out = { deco: document.documentElement.classList.contains("has-deco"), n: 0, bad: [] };
          for (const e of document.querySelectorAll("#view .sechead, #view .secfoot")) { out.n++; const [bc, bi] = stile(e); if (bc !== "rgba(0, 0, 0, 0)" || bi !== "none") out.bad.push(e.textContent.slice(0, 20) + " " + bc + " " + bi); }
          return out;
        }, [k, dark]);
        if (!r.deco || r.n < 5 || r.bad.length) brutti.push([k, r]);
      }
      L.check(`temi con sfondo animato (${dark ? "scuro" : "chiaro"}, ${temiDeco.length}): titoli di sezione e note sotto i gruppi senza sfondo`, brutti.length === 0, brutti.slice(0, 2));
    }
    // altre schede: stesso risultato (Questo mese ha titoli e note)
    const altre = await p.evaluate(() => { S.settings.theme = "sakura"; S.settings.mode = "chiaro"; save(); tab = "mese"; render(); return [...document.querySelectorAll("#view .sechead, #view .secfoot")].map((e) => getComputedStyle(e).backgroundColor); });
    L.check("Questo mese (sakura): titoli e note senza sfondo", altre.length > 0 && altre.every((c) => c === TRASPARENTE), altre);
    // restano: le card (.group), la barra delle schede e i tasti sono invariati
    const restano = await p.evaluate(() => { tab = "impostazioni"; render(); const g = getComputedStyle(document.querySelector("#view .group")).backgroundColor, t = getComputedStyle(document.getElementById("tabbar")).backgroundColor; return [g, t]; });
    L.check("restano le card e la barra delle schede (semitrasparenti): non erano dietro a scritte sciolte", restano.every((c) => /\/ 0\.9/.test(c) || /, 0\.9/.test(c)), restano);
    L.check("nessun errore JS (temi)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== B. menu Lingua: colori del tema, tema scuro e forzato
  {
    for (const [tema, mode] of [["predefinito", "chiaro"], ["predefinito", "scuro"], ["stelle", "scuro"], ["sakura", "chiaro"]]) {
      const d = seed(); d.settings.theme = tema; d.settings.mode = mode;
      const p = await apri({ seed: d, colorScheme: mode === "scuro" ? "dark" : "light" }); await impostazioni(p);
      const r = await p.evaluate(() => { const s = document.getElementById("langSel"), c = getComputedStyle(s), o = getComputedStyle(s.options[1]); return { cs: c.colorScheme, fg: c.color, bg: c.backgroundColor, oc: o.color, ob: o.backgroundColor, app: getComputedStyle(document.documentElement).getPropertyValue("--fg").trim(), cell: getComputedStyle(document.documentElement).getPropertyValue("--cell").trim(), h: s.getBoundingClientRect().height, ap: c.appearance }; });
      const rgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return hex; const n = parseInt(m[1], 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
      L.check(`menu Lingua (${tema}/${mode}): colore-scheme ${mode === "scuro" ? "dark" : "light"}, testo e voci con i colori del tema, appearance none, alto >= 44 px`,
        r.cs === (mode === "scuro" ? "dark" : "light") && r.fg === rgb(r.app) && r.oc === rgb(r.app) && r.ob === rgb(r.cell) && r.bg === TRASPARENTE && r.ap === "none" && r.h >= 44, r);
      await p.ctx.close();
    }
    // tutta la riga e' toccabile: un tocco sul bordo sinistro della riga apre/gestisce il select (il select copre la riga)
    const p = await apri(); await impostazioni(p);
    const cop = await p.evaluate(() => { const s = document.getElementById("langSel"); s.scrollIntoView({ block: "center" }); const r = s.closest(".row").getBoundingClientRect(); const e = document.elementFromPoint(r.left + 3, r.top + r.height / 2), f = document.elementFromPoint(r.right - 3, r.top + r.height / 2); return [e === s, f === s]; });
    L.eq("menu Lingua: tutta la riga e' il menu (tocco ai due estremi della riga)", cop, [true, true]);
    // 320 px: nessuna voce tagliata (la piu' lunga entra) e nessuno scorrimento orizzontale
    await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(100);
    const w = await p.evaluate(() => { const s = document.getElementById("langSel"); return [s.scrollWidth <= s.clientWidth, document.getElementById("view").scrollWidth <= document.getElementById("view").clientWidth]; });
    L.eq("menu Lingua a 320 px: il testo entra e la pagina non scorre in orizzontale", w, [true, true]);
    L.check("nessun errore JS (menu Lingua)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== C. Numeri di telefono: sezione a tendina
  {
    const p = await apri(); await impostazioni(p);
    const stato = () => p.evaluate(() => { const b = document.getElementById("phonesBtn"), bx = document.getElementById("phonesBox"); return { tag: b.tagName, type: b.type, exp: b.getAttribute("aria-expanded"), ctl: b.getAttribute("aria-controls"), boxId: bx && bx.id, hidden: bx && bx.hidden, testo: b.textContent.replace(/\s+/g, " ").trim(), sum: b.querySelector(".sub").textContent, righe: [...document.querySelectorAll("#phonesBox .row")].map((r) => r.querySelector("label").textContent), inputs: [...document.querySelectorAll('#phonesBox input[type=tel]')].map((i) => [i.id, i.value, i.getAttribute("aria-label")]) }; });
    const s0 = await stato();
    L.eq("telefoni: all'avvio la sezione e' chiusa (button, aria-expanded=false, aria-controls verso il contenitore nascosto)", [s0.tag, s0.type, s0.exp, s0.ctl, s0.boxId, s0.hidden], ["BUTTON", "button", "false", "phonesBox", "phonesBox", true]);
    L.eq("telefoni: il riepilogo dice '1 di 3' (1 numero salvato su 3 persone)", s0.sum, "1 di 3");
    L.check("telefoni: il testo del pulsante e' 'Numeri di telefono' + riepilogo (la freccia e' nascosta al lettore)", /^Numeri di telefono\s*1 di 3/.test(s0.testo) && (await p.evaluate(() => document.querySelector("#phonesBtn .chev").getAttribute("aria-hidden"))) === "true", s0.testo);
    L.eq("telefoni: da chiusa nessun campo del telefono nel DOM e niente di focalizzabile nel contenitore", [(await spazi(p)).inputs, s0.righe.length, await p.evaluate(() => document.getElementById("phonesBox").querySelectorAll("input, button, select, a[href], [tabindex]").length)], [0, 0, 0]);
    L.check("telefoni: 'Dove ricevere i soldi' e 'Firma' restano visibili sopra la riga", await p.evaluate(() => { const t = document.getElementById("set-twint").getBoundingClientRect(), f = document.getElementById("set-sign").getBoundingClientRect(), b = document.getElementById("phonesBtn").getBoundingClientRect(); return t.height > 0 && f.height > 0 && t.top < f.top && f.top < b.top; }));
    L.check("telefoni: la riga e' alta almeno 44 px", await p.evaluate(() => document.getElementById("phonesBtn").getBoundingClientRect().height >= 44));
    L.check("telefoni: da chiusa il Tab non entra nelle righe (dopo la firma il fuoco va al pulsante, poi fuori dal gruppo)", await (async () => {
      await p.focus("#set-sign"); await p.keyboard.press("Tab"); const a = await p.evaluate(() => document.activeElement.id);
      await p.keyboard.press("Tab"); const c = await p.evaluate(() => document.activeElement.id + "|" + document.activeElement.tagName);
      return a === "phonesBtn" && !/^phs-/.test(c) ? true : [a, c];
    })());
    // apre
    await p.click("#phonesBtn"); await p.waitForTimeout(100);
    const s1 = await stato();
    L.eq("telefoni: un tocco apre (aria-expanded=true, contenitore visibile) con una riga per persona in ordine alfabetico", [s1.exp, s1.hidden, s1.righe], ["true", false, ["Giulia", "Luca", "Marco"]]);
    L.eq("telefoni: stesso markup di prima (input tel con aria-label 'Numero di {nome}' e numero salvato)", s1.inputs, [["phs-giulia", "", "Numero di Giulia"], ["phs-luca", "", "Numero di Luca"], ["phs-marco", "+41 79 123 45 67", "Numero di Marco"]]);
    L.check("telefoni: aperta, il fuoco resta sul pulsante e la pagina non e' tornata in cima", await p.evaluate(() => document.activeElement.id === "phonesBtn"));
    L.check("telefoni: il chevron ruota quando e' aperta", await p.evaluate(() => getComputedStyle(document.querySelector("#phonesBtn .chev")).transform !== "none" || document.getElementById("phonesBtn").classList.contains("open")));
    // salva un numero
    await p.fill("#phs-giulia", "079 111 22 33"); await p.press("#phs-giulia", "Tab"); await p.waitForTimeout(200);
    const S1 = await L.S(p), s2 = await stato();
    L.eq("telefoni: il numero scritto si salva come prima (S.contacts)", S1.contacts, { marco: "+41 79 123 45 67", giulia: "079 111 22 33" });
    L.eq("telefoni: dopo il salvataggio la sezione resta aperta e il riepilogo diventa '2 di 3'", [s2.exp, s2.hidden, s2.sum, s2.inputs.find((i) => i[0] === "phs-giulia")[1]], ["true", false, "2 di 3", "079 111 22 33"]);
    // numero non valido
    await p.fill("#phs-luca", "079 123 45 67 078 123 45 67"); await p.press("#phs-luca", "Tab"); await p.waitForTimeout(200);
    L.eq("telefoni: un numero non valido non si salva, resta aperta, il riepilogo non cambia", [(await L.S(p)).contacts.luca, (await stato()).exp, (await stato()).sum], [undefined, "true", "2 di 3"]);
    // togliere un numero
    await p.fill("#phs-marco", ""); await p.press("#phs-marco", "Tab"); await p.waitForTimeout(200);
    L.eq("telefoni: svuotando un campo il numero si toglie e il riepilogo scende a '1 di 3'", [(await L.S(p)).contacts.marco, (await stato()).sum], [undefined, "1 di 3"]);
    // l'apertura resta se la pagina si ridisegna (cambio lingua)
    await p.selectOption("#langSel", { value: "de" }); await p.waitForTimeout(250);
    const sd = await stato();
    L.eq("telefoni: cambiando lingua (la pagina si ridisegna) la sezione resta aperta; il riepilogo e il titolo sono in tedesco", [sd.exp, sd.hidden, sd.sum, sd.testo.replace(/\s*\d+ von \d+›?$/, "")], ["true", false, "1 von 3", "Telefonnummern"]);
    L.eq("telefoni (de): l'aria-label dei campi e' tradotto, il nome della persona resta quello scritto", (await stato()).inputs.map((i) => i[2]), ["Nummer von Giulia", "Nummer von Luca", "Nummer von Marco"]);
    await p.selectOption("#langSel", { value: "auto" }); await p.waitForTimeout(250);
    // tastiera: Invio e Spazio
    await p.focus("#phonesBtn"); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
    const sc = await stato();
    L.eq("telefoni: da tastiera Invio chiude (aria-expanded=false, contenitore nascosto, nessun campo)", [sc.exp, sc.hidden, (await spazi(p)).inputs], ["false", true, 0]);
    await p.keyboard.press("Space"); await p.waitForTimeout(100);
    L.eq("telefoni: da tastiera Spazio apre di nuovo", [(await stato()).exp, (await spazi(p)).inputs], ["true", 3]);
    // stato non salvato ne' esportato
    const chiavi = await p.evaluate(() => { const j = JSON.stringify(S) + localStorage.getItem("qa.data.v1"); let ex = null; const orig = window.saveFile; window.saveFile = (n, m, c) => { ex = c; }; try { exportBackup(); } finally { window.saveFile = orig; } return { j: /phones|aperta|open/i.test(j), ex: /phones|aperta|"open/i.test(ex || ""), tipo: typeof phonesOpen, lock: typeof LOCK_KEYS !== "undefined" ? [...LOCK_KEYS].some((k) => /phone|open/i.test(k)) : false, tw: ex && "twint" in JSON.parse(ex).settings }; });
    L.eq("telefoni: lo stato aperto/chiuso e' solo una variabile in memoria (non in S, non nel salvataggio, non nel backup, non in LOCK_KEYS); 'twint' resta nel backup", chiavi, { j: false, ex: false, tipo: "boolean", lock: false, tw: true });
    // ricarica: chiusa
    await p.reload(); await L.enter(p); await impostazioni(p);
    L.eq("telefoni: dopo il riavvio e' di nuovo chiusa", [(await stato()).exp, (await spazi(p)).inputs], ["false", 0]);
    L.check("nessun errore JS (telefoni)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }
  {
    // nessuna persona nota: nessuna riga; solo un contatto salvato (senza abbonamenti): una persona
    const p = await apri({ seed: L.base() }); await impostazioni(p);
    L.eq("telefoni: senza persone note non c'e' nessuna riga (ne' contenitore)", await p.evaluate(() => [!!document.getElementById("phonesBtn"), !!document.getElementById("phonesBox"), !!document.getElementById("set-twint"), !!document.getElementById("set-sign")]), [false, false, true, true]);
    await p.ctx.close();
    const q = await apri({ seed: L.base({ contacts: { anna: "079 000 00 01" } }) }); await impostazioni(q);
    L.eq("telefoni: con un solo contatto salvato (nessun abbonamento) la riga dice '1 di 1'", await q.evaluate(() => document.querySelector("#phonesBtn .sub").textContent), "1 di 1");
    await q.click("#phonesBtn");
    L.eq("telefoni: il contatto compare con l'iniziale maiuscola", await q.evaluate(() => [...document.querySelectorAll("#phonesBox label")].map((l) => l.textContent)), ["Anna"]);
    // "Riduci movimento": il chevron non si anima
    await q.emulateMedia({ reducedMotion: "reduce" });
    L.eq("telefoni: con 'Riduci movimento' il chevron non ha transizione", await q.evaluate(() => getComputedStyle(document.querySelector("#phonesBtn .chev")).transitionDuration), "0s");
    await q.emulateMedia({ reducedMotion: "no-preference" });
    L.check("telefoni: senza 'Riduci movimento' il chevron ruota con una transizione", await q.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#phonesBtn .chev")).transitionDuration) > 0));
    await q.ctx.close();
    // nome lungo: l'etichetta scorre invece di tagliarsi, il campo resta nello schermo (320 px)
    const r = await apri({ seed: L.base({ subs: [L.sub({ id: "x", name: "Netflix", members: [{ name: "Maximilian-Alexander Von Hohenlohe-Schillingsfürst", share: 5 }] })] }), viewport: { width: 320, height: 640 } }); await impostazioni(r);
    await r.click("#phonesBtn"); await r.waitForTimeout(300);
    L.check("telefoni: nome molto lungo a 320 px: nessuno scorrimento orizzontale e il campo resta nello schermo", await r.evaluate(() => { const i = document.querySelector('#phonesBox input').getBoundingClientRect(), v = document.getElementById("view"); return i.right <= 320 && v.scrollWidth <= v.clientWidth; }));
    await r.ctx.close();
  }
  {
    // etichetta del pulsante troppo lunga (traduzione finta): scorre (.scorri) invece di tagliarsi
    const p = await apri({ viewport: { width: 320, height: 640 } }); await impostazioni(p);
    await p.evaluate(() => { I18N.de = { "Numeri di telefono": "Telefonnummern aller Personen deiner geteilten Abonnements" }; S.settings.lang = "de"; save(); applyLang(true); render(); });
    await p.waitForTimeout(500); await p.evaluate(() => document.getElementById("phonesBtn").scrollIntoView());
    L.check("telefoni: l'etichetta lunga del pulsante scorre dentro la casella (classe scorri) e il riepilogo resta visibile", await p.evaluate(() => { const g = document.querySelector("#phonesBtn > .grow"), s = document.querySelector("#phonesBtn .sub").getBoundingClientRect(); return g.classList.contains("scorri") && s.right <= 320 && s.width > 0; }));
    await p.ctx.close();
  }

  await b.close(); srv.close(); L.summary("16 menu a tendina e niente bande");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
