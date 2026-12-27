// I piccoli fastidi 4.0.5, aspetto, testi, date e codice (agenti/19-advisor-miglioramenti.md lotto 2, righe 25-29; passi in agenti/16-check-uso.md e 18-check-codice.md).
// Uso: node test/funzionali/24-fastidi-aspetto.js [numero del blocco…]  (senza numeri: tutti). "A" e "B" = i due appunti della revisione dei moduli.
// SHOTS=cartella salva le schermate del blocco 27 (da guardare).
const L = require("./lib.js");
const fs = require("fs"), path = require("path");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const ISO = (y, m, d) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const SUB = (o) => L.sub({ startDay: o.start ? ISO(...o.start) : undefined, createdAt: o.start ? D(...o.start, 12) : D(2026, 0, 1), ...o });
const SHOTS = process.env.SHOTS || "";
const shot = async (p, nome) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, nome + ".png") }); } };
const solo = process.argv.slice(2);
const blocchi = [];
const blocco = (n, nome, fn) => blocchi.push({ n: String(n), nome, fn });

const sheetOpen = (p) => p.locator("#sheet").isVisible();
const toastText = (p) => p.evaluate(() => (document.getElementById("toast").hidden ? "" : document.getElementById("toast").textContent));
const editSub = async (p, name) => { await L.tab(p, "Abbonamenti"); await p.click(`#view .row.tap:has-text("${name}")`); };
const newSub = async (p) => { await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"], #view .empty .btn:not(.ghost)'); };
const chiudi = async (p) => { await p.evaluate(() => { if (!document.getElementById("sheet").hidden) closeSheet(); }); };
const lingua = (p, code) => p.evaluate((c) => { setLang(c); }, code);
const pad = async (p, scope, code) => { for (const c of code) await p.click(`${scope} button[aria-label="${c}"]`); await p.waitForTimeout(700); };
const pinStore = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("qa.pin.v1") || "null"));

// ---------------------------------------------------------------- 25. Puntualità dal peggiore
blocco(25, "Puntualità: prima chi è peggio", async (b, url) => {
  // mesi: ottobre, novembre, dicembre 2026 (oggi 15 dicembre); scadenza il 1° del mese
  const paid = (m, giorni, amount = 5) => ({ on: D(2026, m, 1 + giorni, 12), amount });
  const uno = (id, name, start = [2026, 9, 1]) => SUB({ id, name: "Sub " + id, total: 10, members: [{ name, share: 5 }], start });
  const seed = L.base({
    subs: [uno("a", "Anna"), uno("c", "Carlo"), uno("d", "Dario"), uno("e", "Elia"), uno("f", "Franca"), uno("g", "Nuovo", [2026, 11, 28])],
    payments: {
      "2026-10": { "c|carlo": paid(9, 20), "d|dario": paid(9, 0), "e|elia": paid(9, 10), "f|franca": paid(9, 0) },
      "2026-11": { "c|carlo": paid(10, 20), "d|dario": paid(10, 0), "e|elia": paid(10, 10), "f|franca": paid(10, 0) },
      "2026-12": { "e|elia": paid(11, 10), "f|franca": paid(11, 0) },
    },
  });
  const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed });
  await L.tab(p, "Statistiche"); await p.click("#elencoBtn-puntualita");
  const nomi = await p.evaluate(() => [...document.querySelector("#elencoBtn-puntualita").parentNode.querySelectorAll(".row .grow > div:first-child")].map((e) => e.textContent));
  // Anna 3 scaduti; Carlo 1 scaduto e 20 g di media; Dario 1 scaduto e puntuale; Elia in pari, 10 g; Franca in pari, puntuale; Nuovo: ancora nessun dato
  L.eq("25: scaduti non pagati, poi ritardo medio, senza dati in fondo", nomi, ["Anna", "Carlo", "Dario", "Elia", "Franca", "Nuovo"]);
  L.eq("25: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 26. la data del messaggio per esteso
blocco(26, "Messaggio: data per esteso", async (b, url) => {
  const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base({ subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Luca", share: 10 }], start: [2026, 11, 1] })] }) });
  await L.tab(p, "Questo mese");
  await p.click('button[aria-label="Copia il messaggio per Luca"]'); await p.waitForTimeout(200);
  const msg = await p.evaluate(() => navigator.clipboard.readText());
  L.check("26: il messaggio copiato dice 'entro il 1° dicembre.'", /\nEra da pagare entro il 1° dicembre\.\n/.test(msg), msg);
  const riga = (code, giorno) => p.evaluate(([c, g]) => { setLang(c); const t = messageFor({ name: "Luca" }, [{ sub: { name: "X" }, share: 1, late: 3, due: new Date(2026, 11, g, 9) }], 2026, 11).split("\n")[3]; setLang("it"); return t; }, [code, giorno]);
  const attese = {
    it: { 1: "Era da pagare entro il 1° dicembre.", 5: "Era da pagare entro il 5 dicembre.", 8: "Era da pagare entro l'8 dicembre.", 11: "Era da pagare entro l'11 dicembre.", 18: "Era da pagare entro il 18 dicembre." },
    en: { 1: "It was due by 1 December.", 8: "It was due by 8 December." },
    de: { 1: "War bis zum 1. Dezember fällig.", 8: "War bis zum 8. Dezember fällig." },
    fr: { 1: "Il fallait payer au plus tard le 1er décembre.", 8: "Il fallait payer au plus tard le 8 décembre.", 11: "Il fallait payer au plus tard le 11 décembre." },
    es: { 1: "Había que pagar a más tardar el 1 de diciembre.", 8: "Había que pagar a más tardar el 8 de diciembre." },
  };
  for (const [code, casi] of Object.entries(attese)) for (const [g, testo] of Object.entries(casi)) L.eq(`26 ${code} giorno ${g}`, await riga(code, +g), testo);
  L.eq("26: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 27. ritocchi
blocco("27a", "Piè delle Impostazioni web", async (b, url) => {
  const p = await L.open(b, url, { seed: L.base() });
  await L.tab(p, "Impostazioni");
  const foot = await p.locator("#view .secfoot").last().innerText();
  L.eq("27a: piè senza 'schermo …'", foot, "Remabo · versione web 4.0.5 · funziona anche senza internet");
  for (const code of ["en", "de", "fr", "es"]) {
    await lingua(p, code);
    const t = await p.locator("#view .secfoot").last().innerText();
    L.check(`27a ${code}: piè tradotto, con la versione, senza misure dello schermo`, /4\.0\.5/.test(t) && !/\d+\/\d+\/\d+/.test(t) && !/versione web/.test(t), t);
  }
  L.eq("27a: nessun errore in pagina", p.errors, []);
});

blocco("27b", "CSV: i nomi come sono scritti", async (b, url) => {
  const paid = { on: D(2026, 10, 3), amount: 5 };
  const seed = L.base({
    subs: [
      SUB({ id: "a", name: "Netflix", members: [{ name: "Maria Antonietta Bernasconi-Vanzetti", share: 5 }, { name: "McDonald", share: 5 }], history: [
        { from: "0000-01", total: 20, members: [{ name: "mcdonald", share: 5 }, { name: "DeLuca", share: 5 }] },
        { from: "2026-11", total: 20, members: [{ name: "Maria Antonietta Bernasconi-Vanzetti", share: 5 }, { name: "McDonald", share: 5 }] }] }),
      SUB({ id: "b", name: "Spotify", members: [{ name: "DELUCA Marco", share: 5 }] }),
    ],
    payments: { "2026-10": { "a|mcdonald": paid, "a|deluca": paid }, "2026-11": { "a|maria antonietta bernasconi-vanzetti": paid, "a|mcdonald": paid, "b|deluca marco": paid, "a|deluca marco": paid, "a|sconosciuto": paid } },
  });
  const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed });
  await L.tab(p, "Impostazioni");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#view .row:has-text("Esporta pagamenti per Excel")')]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  const nomi = csv.split("\r\n").slice(1).map((r) => r.split(";")[1].replace(/"/g, ""));
  // ottobre: McDonald (come è scritto oggi), DeLuca (tolto: resta nello storico); novembre: …, chi sta solo in un altro abbonamento, chi non c'è più da nessuna parte (chiave con la maiuscola)
  L.eq("27b: nomi come sono scritti", nomi, ["McDonald", "DeLuca", "Maria Antonietta Bernasconi-Vanzetti", "McDonald", "DELUCA Marco", "DELUCA Marco", "Sconosciuto"]);
  L.eq("27b: nessun errore in pagina", p.errors, []);
});

/** Il testo `v` (o il segnaposto) sta tutto nel campo senza essere tagliato? Si mette come valore, si misura e si rimette com'era. */
const intero = (p, sel, v) => p.evaluate(([sel, v]) => {
  const i = document.querySelector(sel), prima = i.value; i.value = v === null ? i.placeholder : v;
  const r = { sw: i.scrollWidth, cw: i.clientWidth, sh: i.scrollHeight, ch: i.clientHeight, destra: i.getBoundingClientRect().right, W: innerWidth };
  i.value = prima;
  r.ok = r.sw <= r.cw + 1 && r.sh <= r.ch + 1 && r.destra <= r.W;
  return r;
}, [sel, v]);

blocco("27c", "'Dove ricevere i soldi' a 320 px", async (b, url) => {
  const p = await L.open(b, url, { viewport: { width: 320, height: 640 }, seed: L.base() });
  await L.tab(p, "Impostazioni");
  for (const code of ["it", "en", "de", "fr", "es"]) {
    await lingua(p, code); await p.waitForTimeout(50);
    const s = await intero(p, "#set-twint", null); L.check(`27c ${code}: il suggerimento non è tagliato a 320 px`, s.ok, s);
    const iban = await intero(p, "#set-twint", "CH93 0076 2011 6238 5295 7"); L.check(`27c ${code}: un IBAN si legge per intero`, iban.ok, iban);
  }
  await lingua(p, "it"); await p.locator("#set-twint").scrollIntoViewIfNeeded(); await shot(p, "27c-320-vuoto");
  L.check("27c: il campo ha lo stesso carattere degli altri", await p.evaluate(() => getComputedStyle(document.getElementById("set-twint")).fontFamily === getComputedStyle(document.getElementById("set-sign")).fontFamily));
  // si scrive come prima: una riga, al massimo 120 caratteri, Invio conferma
  await p.click("#set-twint"); await p.keyboard.type("079 123 45 67"); await p.keyboard.press("Enter"); await p.waitForTimeout(100);
  L.eq("27c: Invio salva e non va a capo", [(await L.S(p)).settings.twint, await p.inputValue("#set-twint")], ["079 123 45 67", "079 123 45 67"]);
  await p.fill("#set-twint", "riga uno\nriga due  "); await p.dispatchEvent("#set-twint", "change");
  L.eq("27c: un a capo incollato diventa uno spazio", [(await L.S(p)).settings.twint, await p.inputValue("#set-twint")], ["riga uno riga due", "riga uno riga due"]);
  await p.fill("#set-twint", "CH93 0076 2011 6238 5295 7"); await p.dispatchEvent("#set-twint", "change"); await shot(p, "27c-320-iban");
  L.check("27c: la pagina non scorre in orizzontale", await p.evaluate(() => { const v = document.getElementById("view"); return v.scrollWidth <= v.clientWidth; }));
  L.eq("27c: nessun errore in pagina", p.errors, []);
});

blocco("27d", "Il nome del mese quando non è quello in corso", async (b, url) => {
  const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base({ subs: [SUB({ id: "n", name: "Netflix", members: [{ name: "Luca", share: 10 }], start: [2026, 11, 1] })] }) });
  await p.click('button[aria-label="Mese precedente"]');
  L.eq("27d: novembre", await p.locator("#view .secfoot").innerText(), "In novembre nessuno deve pagare niente.");
  for (const [code, testo] of [["en", "Nobody has to pay anything in November."], ["de", "Im November muss niemand etwas zahlen."], ["fr", "En novembre, personne ne doit rien payer."], ["es", "En noviembre nadie debe pagar nada."]]) {
    await lingua(p, code); L.eq(`27d ${code}`, await p.locator("#view .secfoot").innerText(), testo);
  }
  const q = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base({ subs: [SUB({ id: "n", name: "Da solo", members: [], start: [2026, 11, 1] })] }) });
  L.eq("27d: il mese in corso resta 'Questo mese'", await q.locator("#view .secfoot").innerText(), "Questo mese nessuno deve pagare niente.");
  L.eq("27d: nessun errore in pagina", [...p.errors, ...q.errors], []);
});

/** Contrasto misurato in pagina fra i colori calcolati di barra, barre "Mancante"/"Incassato" e bordo del tema scelto e lo sfondo del riquadro. */
const RGB = `const rgb = (s) => { const f = String(s).match(/(rgba?|color)\\(([^)]*)\\)/); if (!f) return null; let [r, g, b, a = 1] = f[2].match(/[\\d.]+/g).map(Number); if (f[1] === "color") { r *= 255; g *= 255; b *= 255; } return a === 0 ? null : [r, g, b]; };
const lumi = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const rapporto = (a, b) => { const x = lumi(a), y = lumi(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };`;
const misura = (p, che) => p.evaluate(`(() => { ${RGB}
  const fondo = (e) => rgb(getComputedStyle(e.closest(".group")).backgroundColor);
  const che = ${JSON.stringify(che)};
  if (che === "barra") { const e = document.querySelector("#view .bar"), cs = getComputedStyle(e), bordo = cs.boxShadow !== "none" ? rgb(cs.boxShadow) : null;
    return { c: rapporto(bordo || rgb(cs.backgroundColor), fondo(e)), pieno: rapporto(rgb(getComputedStyle(e.querySelector("i")).backgroundColor), fondo(e)), bordo: cs.boxShadow }; }
  if (che === "tema") { const e = document.querySelector("#view .theme.sel"), cs = getComputedStyle(e); return { c: rapporto(rgb(cs.boxShadow), fondo(e)), bordo: cs.boxShadow }; }
  const rect = [...document.querySelectorAll("#view .chart rect")];
  const colore = (e) => { const cs = getComputedStyle(e); return (cs.stroke !== "none" && rgb(cs.stroke)) || rgb(cs.fill); };
  const manca = rect.filter((e) => /--track\\)/.test(e.getAttribute("fill"))), preso = rect.filter((e) => /--accent/.test(e.getAttribute("fill")) && +e.getAttribute("height") > 0);
  const g = rect[0].closest(".group"), chiavi = [...g.querySelectorAll(".key i")];
  return { n: [manca.length, preso.length], manca: Math.min(...manca.map((e) => rapporto(colore(e), fondo(e)))), preso: Math.min(...preso.map((e) => rapporto(rgb(getComputedStyle(e).fill), fondo(e)))),
    distinti: getComputedStyle(manca[0]).fill !== getComputedStyle(preso[0]).fill,
    legenda: chiavi.map((e) => { const cs = getComputedStyle(e); return rapporto((cs.boxShadow !== "none" && rgb(cs.boxShadow)) || rgb(cs.backgroundColor), fondo(e)); }) };
})()`);
const paid = (m) => ({ on: D(2026, m, 3), amount: 10 });
const colori = (accent, mode, back = "tinta") => { const s = L.base({ subs: [SUB({ id: "n", name: "Netflix", total: 30, members: [{ name: "Luca", share: 10 }, { name: "Marco", share: 10 }], start: [2026, 6, 1] })],
  payments: { "2026-10": { "n|luca": paid(9), "n|marco": paid(9) }, "2026-11": { "n|luca": paid(10) }, "2026-12": { "n|luca": paid(11) } } }); Object.assign(s.settings, { accent, mode, back }); return s; };

blocco("27e", "Colore su misura molto chiaro", async (b, url) => {
  for (const accent of ["#FFEB3B", "#FFFFFF", "#B9F6CA", "#FFF59D"]) for (const mode of ["chiaro", "scuro"]) for (const back of accent === "#FFEB3B" ? ["tinta", "neutro", "caldo"] : ["tinta"]) {
    const nome = `27e ${accent} ${mode}${back !== "tinta" ? " " + back : ""}`;
    const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: colori(accent, mode, back) });
    let m = await misura(p, "barra"); L.check(`${nome}: barra di avanzamento ≥ 3:1`, m.c >= 3, m);
    if (accent === "#FFEB3B" && back === "tinta") await shot(p, `27e-${mode}-mese`);
    await L.tab(p, "Statistiche"); m = await misura(p, "grafico");
    L.check(`${nome}: barre "Mancante" ≥ 3:1`, m.n[0] > 0 && m.manca >= 3, m);
    L.check(`${nome}: barre "Incassato" ≥ 3:1 e diverse da "Mancante"`, m.n[1] > 0 && m.preso >= 3 && m.distinti, m);
    L.check(`${nome}: la legenda si vede`, m.legenda.length === 2 && m.legenda.every((x) => x >= 3), m.legenda);
    if (accent === "#FFEB3B" && back === "tinta") { await p.locator("#view .chart").scrollIntoViewIfNeeded(); await shot(p, `27e-${mode}-statistiche`); }
    await L.tab(p, "Impostazioni"); m = await misura(p, "tema"); L.check(`${nome}: bordo del tema scelto ≥ 3:1`, m.c >= 3, m);
    if (accent === "#FFEB3B" && back === "tinta") await shot(p, `27e-${mode}-impostazioni`);
    L.eq(`${nome}: nessun errore`, p.errors, []);
    await p.ctx.close();
  }
  // con un colore normale non cambia niente: niente contorni, barre nel colore scelto
  for (const mode of ["chiaro", "scuro"]) {
    const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: colori("#0F8A7A", mode) });
    const m = await misura(p, "barra");
    L.check(`27e predefinito ${mode}: la barra non ha contorno`, m.bordo === "none" || /rgba\(0, 0, 0, 0\)/.test(m.bordo), m.bordo);
    await L.tab(p, "Statistiche");
    L.check(`27e predefinito ${mode}: "Incassato" nel colore principale e "Mancante" senza contorno`, await p.evaluate(() => {
      const r = [...document.querySelectorAll("#view .chart rect")], acc = document.createElement("i"); acc.style.color = "var(--accent)"; document.body.append(acc);
      const a = getComputedStyle(acc).color; acc.remove();
      return r.filter((e) => /--accent/.test(e.getAttribute("fill"))).every((e) => getComputedStyle(e).fill === a) && r.every((e) => { const s = getComputedStyle(e).stroke; return s === "none" || /rgba\(0, 0, 0, 0\)/.test(s); });
    }));
    if (mode === "chiaro") await shot(p, "27e-predefinito-statistiche");
    await p.ctx.close();
  }
});

blocco("27f", "Temi decorati: tasti con fondo pieno", async (b, url) => {
  for (const theme of ["mare", "sakura", "stelle", "aurora", "autunno", "neve"]) for (const mode of ["chiaro", "scuro"]) {
    const s = colori("#0F8A7A", mode); s.settings.theme = theme;
    const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: s });
    await p.click('button[aria-label="Mese precedente"]'); // compare anche "Oggi"
    const fondi = await p.evaluate(() => [...document.querySelectorAll("#top .iconbtn")].map((e) => getComputedStyle(e).backgroundColor));
    const pieno = (c) => /^rgb\(/.test(c) || /^color\(srgb [\d. ]+\)$/.test(c);
    L.check(`27f ${theme} ${mode}: ‹ Oggi › con fondo pieno`, fondi.length === 3 && fondi.every(pieno), fondi);
    if (theme === "mare" || (theme === "stelle" && mode === "chiaro")) await shot(p, `27f-${theme}-${mode}`);
    await p.ctx.close();
  }
});

blocco("27g", "'Hintergrund' non si spezza a 320 px", async (b, url) => {
  const p = await L.open(b, url, { viewport: { width: 320, height: 640 }, seed: L.base() });
  await L.tab(p, "Impostazioni");
  for (const [code, parola] of [["de", "Hintergrund"], ["en", "Background"], ["fr", "Arrière-plan"], ["es", "Fondo"], ["it", "Sfondo"]]) {
    await lingua(p, code); await p.waitForTimeout(100);
    const r = await p.evaluate((parola) => {
      const e = [...document.querySelectorAll("#view .row > .grow")].find((x) => x.textContent === parola);
      if (!e) return { trovato: false };
      const range = document.createRange(); range.selectNodeContents(e);
      const righe = new Set([...range.getClientRects()].map((c) => Math.round(c.top))).size;
      const seg = e.parentNode.querySelector(".seg").getBoundingClientRect(), v = document.getElementById("view");
      return { trovato: true, righe, sw: e.scrollWidth, cw: e.clientWidth, segDestra: seg.right, W: innerWidth, scorre: v.scrollWidth > v.clientWidth,
        tasti: [...e.parentNode.querySelectorAll(".seg button")].map((x) => Math.round(x.getBoundingClientRect().width)) };
    }, parola);
    L.check(`27g ${code}: '${parola}' su una riga, intera, e i pulsanti restano nello schermo`, r.trovato && r.righe === 1 && r.sw <= r.cw + 1 && r.segDestra <= r.W && !r.scorre, r);
    if (code === "de") { await p.evaluate(() => [...document.querySelectorAll("#view .row > .grow")].find((x) => x.textContent === "Hintergrund").scrollIntoView({ block: "center" })); await shot(p, "27g-320-de"); }
  }
  L.eq("27g: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 28. date a mezzogiorno
const oraGiorno = (p, iso) => p.evaluate((iso) => { const d = new Date(iso); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, d.getHours(), d.getMinutes()]; }, iso);
const scegliData = async (p, sel, v) => { await p.fill(sel, v); await p.dispatchEvent(sel, "change"); };
const creaDate = async (p) => {
  await newSub(p); await p.fill("#fName", "In prova"); await p.fill("#fCost", "10"); await p.click("#swTrial");
  await scegliData(p, "#trialEnd", "2027-07-22"); await p.click("#shSave");
  await L.tab(p, "Promemoria"); await p.click('button[aria-label="Nuovo promemoria"]');
  await p.click('#shBody .days button:text-is("22")'); await p.click('#shBody button:text-is("In una data")'); await scegliData(p, "#endDate", "2027-07-22"); await p.click("#shSave");
  const s = await L.S(p);
  return { trial: s.subs[0].trialEnd, end: s.reminders[0].endDate, data: s };
};
const leggiDate = async (p) => {
  await editSub(p, "In prova"); const trial = await p.inputValue("#trialEnd"); await chiudi(p);
  await L.tab(p, "Promemoria"); await p.click("#view .row .grow.tap"); const end = await p.inputValue("#endDate"); await chiudi(p);
  const calc = await p.evaluate(() => [fmtLong(new Date(S.subs[0].trialEnd)), fmtLong(sequence(S.reminders[0]).slice(-1)[0]), fmtLong(firstCharge(S.subs[0]))]);
  return { trial, end, calc };
};

blocco(28, "Fine prova e fine promemoria a mezzogiorno", async (b, url) => {
  const fusi = ["Europe/Zurich", "America/New_York"];
  for (const [qui, li] of [fusi, [...fusi].reverse()]) {
    const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base(), ctxOpts: { timezoneId: qui } });
    // date proposte dall'app (senza sceglierle)
    await newSub(p); await p.fill("#fName", "Proposta"); await p.fill("#fCost", "10"); await p.click("#swTrial"); await p.click("#shSave");
    await L.tab(p, "Promemoria"); await p.click('button[aria-label="Nuovo promemoria"]'); await p.click('#shBody button:text-is("In una data")'); await p.click("#shSave");
    let s = await L.S(p);
    L.eq(`28 ${qui}: prova proposta (30 giorni) a mezzogiorno`, (await oraGiorno(p, s.subs[0].trialEnd)).slice(1), [12, 0]);
    L.eq(`28 ${qui}: fine promemoria proposta (un anno) a mezzogiorno`, (await oraGiorno(p, s.reminders[0].endDate)).slice(1), [12, 0]);
    await p.ctx.close();
    const q = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base(), ctxOpts: { timezoneId: qui } });
    const c = await creaDate(q);
    L.eq(`28 ${qui}: fine prova scelta salvata a mezzogiorno`, await oraGiorno(q, c.trial), ["2027-07-22", 12, 0]);
    L.eq(`28 ${qui}: fine promemoria scelta salvata a mezzogiorno`, await oraGiorno(q, c.end), ["2027-07-22", 12, 0]);
    const r = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: c.data, ctxOpts: { timezoneId: li } });
    const d = await leggiDate(r);
    L.eq(`28 salvata a ${qui}, letta a ${li}: stesso giorno`, [d.trial, d.end, d.calc], ["2027-07-22", "2027-07-22", ["22 luglio", "22 luglio", "23 luglio"]]);
    await q.ctx.close(); await r.ctx.close();
  }
  // dati di prima (mezzanotte locale): restano lo stesso giorno e non vengono riscritti
  for (const [fuso, iso] of [["Europe/Zurich", "2027-07-21T22:00:00.000Z"], ["America/New_York", "2027-07-22T04:00:00.000Z"]]) {
    const seed = L.base({ subs: [SUB({ id: "t", name: "In prova", trialEnd: iso, start: [2026, 11, 1] })], reminders: [{ id: "r", day: 22, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 11, endMode: "data", endCount: 12, endDate: iso, start: D(2026, 11, 1), label: "Fine", all: true, subs: [], on: true }] });
    const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed, ctxOpts: { timezoneId: fuso } });
    const d = await leggiDate(p);
    L.eq(`28 vecchi dati ${fuso}: stesso giorno di prima`, [d.trial, d.end, d.calc], ["2027-07-22", "2027-07-22", ["22 luglio", "22 luglio", "23 luglio"]]);
    await editSub(p, "In prova"); await p.fill("#fCost", "25"); await p.click("#shSave");
    await L.tab(p, "Promemoria"); await p.click("#view .row .grow.tap"); await p.fill('#shBody input[aria-label="Titolo"]', "Altro"); await p.click("#shSave");
    const s = await L.S(p);
    L.eq(`28 vecchi dati ${fuso}: salvando altro le date restano com'erano`, [s.subs[0].trialEnd, s.reminders[0].endDate], [iso, iso]);
    await p.ctx.close();
  }
  // i dati di esempio
  const p = await L.open(b, url, { time: "2026-12-15T10:00:00", seed: L.base() });
  await p.evaluate(() => loadSample());
  L.eq("28: dati di esempio, fine prova a mezzogiorno", (await oraGiorno(p, (await L.S(p)).subs.find((x) => x.trialEnd).trialEnd)).slice(1), [12, 0]);
  L.eq("28: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- B. la stessa data scelta di nuovo non è una modifica
blocco("B", "Stessa data di fine prova: nessuna modifica", async (b, url) => {
  // salvata a mezzanotte (prima della 4.0.5): scegliere di nuovo lo stesso giorno la porta a mezzogiorno, ma non è una modifica
  const seed = L.base({ subs: [SUB({ id: "t", name: "In prova", members: [], trialEnd: D(2027, 0, 21, 0), start: [2026, 11, 20] })] });
  const p = await L.open(b, url, { time: "2026-12-25T10:00:00", seed });
  await editSub(p, "In prova");
  await scegliData(p, "#trialEnd", "2027-02-10"); await scegliData(p, "#trialEnd", "2027-01-21");
  await p.click("#shCancel"); await p.waitForTimeout(100);
  L.eq("B: stesso giorno di prima: 'Annulla' chiude subito, senza avviso", [await sheetOpen(p), await toastText(p)], [false, ""]);
  await chiudi(p); await editSub(p, "In prova"); await scegliData(p, "#trialEnd", "2027-02-10");
  await p.click("#shCancel"); await p.waitForTimeout(100);
  L.eq("B: un altro giorno: 'Annulla' avvisa", [await sheetOpen(p), /modifiche non salvate/.test(await toastText(p))], [true, true]);
  L.eq("B: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- 29. un solo contatore dei tentativi
blocco(29, "'Conferma' del codice: stesso contatore del blocco", async (b, url) => {
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.withOldPin("2580", { subs: [L.sub({ members: [{ name: "Marco", share: 10 }] })] }), enter: false });
  await p.waitForSelector("#lock:not([hidden])"); await pad(p, "#lockPin", "2580"); await p.waitForSelector("#lock", { state: "hidden" });
  const conferma = async () => { await chiudi(p); await L.tab(p, "Impostazioni"); await p.click('#view .row:has-text("Cambia codice")'); };
  const msg = () => p.locator("#shBody .psub").innerText();
  await conferma(); L.eq("29: foglio 'Conferma'", await p.innerText("#shTitle"), "Conferma");
  for (let i = 0; i < 3; i++) await pad(p, "#shBody", "1357");
  L.eq("29: 3 errori in 'Conferma': contati", [(await pinStore(p)).f, await msg()], [3, "Codice sbagliato"]);
  await conferma(); await pad(p, "#shBody", "1357");
  L.eq("29: chiudere il foglio non azzera il conteggio", (await pinStore(p)).f, 4);
  await pad(p, "#shBody", "1357");
  L.check("29: 5° errore: attesa di 30 secondi", /aspetta 30 secondi/.test(await msg()) && (await pinStore(p)).w > 0, await msg());
  await pad(p, "#shBody", "2580");
  L.eq("29: durante l'attesa anche il codice giusto è rifiutato", [/Troppi tentativi/.test(await msg()), await p.innerText("#shTitle")], [true, "Conferma"]);
  await conferma(); await pad(p, "#shBody", "2580");
  L.check("29: riaprendo il foglio l'attesa resta", /Troppi tentativi/.test(await msg()) && (await p.innerText("#shTitle")) === "Conferma", await msg());
  await chiudi(p); await p.evaluate(() => showLock()); await pad(p, "#lockPin", "2580");
  L.check("29: l'attesa vale anche per la schermata di blocco", /Troppi tentativi/.test(await p.innerText("#lockErr")) && (await p.locator("#lock").isVisible()), await p.innerText("#lockErr"));
  await p.clock.fastForward(31000); await pad(p, "#lockPin", "1357");
  L.eq("29: dopo l'attesa l'errore sul blocco è il 6°", (await pinStore(p)).f, 6);
  await pad(p, "#lockPin", "2580"); await p.waitForSelector("#lock", { state: "hidden" });
  L.eq("29: il codice giusto azzera", [(await pinStore(p)).f, (await pinStore(p)).w], [0, 0]);
  // errori sul blocco e in "Conferma" si sommano
  await p.evaluate(() => showLock()); for (let i = 0; i < 3; i++) await pad(p, "#lockPin", "1357");
  await pad(p, "#lockPin", "2580"); await p.waitForSelector("#lock", { state: "hidden" });
  L.eq("29: riuscito sul blocco: di nuovo zero", (await pinStore(p)).f, 0);
  await p.evaluate(() => showLock()); for (let i = 0; i < 3; i++) await pad(p, "#lockPin", "1357");
  await p.reload(); await p.waitForSelector("#lock:not([hidden])");
  await p.evaluate(() => { document.getElementById("lock").hidden = true; setInert(false); }); // solo per la prova: il blocco tolto senza codice, il conteggio resta
  await conferma(); for (let i = 0; i < 2; i++) await pad(p, "#shBody", "1357");
  L.check("29: 3 errori sul blocco + 2 in 'Conferma' = attesa", (await pinStore(p)).f === 5 && /aspetta 30 secondi/.test(await msg()), [await pinStore(p), await msg()]);
  await p.clock.fastForward(31000); await pad(p, "#shBody", "2580");
  L.eq("29: finita l'attesa il codice giusto conferma e azzera", [await p.innerText("#shTitle"), (await pinStore(p)).f], ["Codice d'accesso", 0]);
  L.eq("29: nessun errore in pagina", p.errors, []);
});

// ---------------------------------------------------------------- A. Indietro con il blocco sullo schermo
blocco("A", "Indietro di Android con il blocco sopra un modulo", async (b, url) => {
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.withOldPin("2580", { subs: [L.sub({ members: [{ name: "Marco", share: 10 }] })] }), enter: false });
  const sblocca = async () => { await pad(p, "#lockPin", "2580"); await p.waitForSelector("#lock", { state: "hidden" }); };
  const indietro = () => p.evaluate(() => window.onBack());
  await p.waitForSelector("#lock:not([hidden])");
  L.eq("A: blocco all'avvio, niente di aperto: Indietro lascia uscire", await indietro(), false);
  await sblocca();
  await editSub(p, "Netflix"); await p.fill("#fName", "Modificato");
  await p.evaluate(() => { document.getElementById("toast").hidden = true; showLock(); });
  const primo = await indietro(); await p.waitForTimeout(500); const secondo = await indietro(); await p.waitForTimeout(100);
  L.eq("A: con un modulo sotto il blocco Indietro non fa niente (non esce, non avvisa)", [primo, secondo, await sheetOpen(p), await toastText(p)], [true, true, true, ""]);
  await sblocca();
  L.eq("A: dopo lo sblocco il modulo è com'era", [await sheetOpen(p), await p.inputValue("#fName")], [true, "Modificato"]);
  L.eq("A: e Indietro avvisa come prima", [await indietro(), await sheetOpen(p), /modifiche non salvate/.test(await toastText(p))], [true, true, true]);
  await chiudi(p); await L.tab(p, "Statistiche"); await p.evaluate(() => showLock());
  L.eq("A: con il blocco sopra un'altra scheda non la cambia e lascia uscire", [await indietro(), await p.evaluate(() => tab)], [false, "statistiche"]);
  await sblocca(); await p.evaluate(() => { showTutorial(true); showLock(); });
  L.eq("A: con il blocco sopra il video non lo chiude", [await indietro(), await p.locator("#tut video").count()], [true, 1]);
  L.eq("A: nessun errore in pagina", p.errors.filter((e) => !/tutorial/.test(e)), []);
  // la schermata d'entrata senza codice usa lo stesso riquadro ma non è un blocco: Indietro fa come sempre
  const q = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base(), enter: false });
  L.eq("A: schermata d'entrata senza codice: Indietro fa come sempre", await q.evaluate(() => { tab = "statistiche"; render(); return [!document.getElementById("lock").hidden, window.onBack(), tab]; }), [true, true, "mese"]);
});

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  for (const { n, nome, fn } of blocchi) {
    if (solo.length && !solo.includes(n) && !solo.includes(n.replace(/[a-z]$/, ""))) continue;
    console.log(`\n--- ${n}. ${nome}`);
    try { await fn(b, url); } catch (e) { L.check(`${n}: il blocco arriva in fondo`, false, String(e.message).split("\n")[0]); }
    for (const c of b.contexts()) await c.close().catch(() => {});
  }
  await b.close(); srv.close(); L.summary("fastidi aspetto, testi, date e codice");
})();
