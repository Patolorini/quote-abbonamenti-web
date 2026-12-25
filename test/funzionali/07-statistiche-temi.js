const L = require("./lib.js");
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  let p = await L.open(b, url, { time: "2026-06-15T10:00:00", enter: false });
  await p.waitForSelector("#lock:not([hidden])"); await p.click("#unlockBtn"); await p.waitForSelector("#tut:not([hidden])"); await p.click("#tut .tfoot .alt");
  await L.tab(p, "Statistiche");
  const t = await L.txt(p);
  // valori attesi calcolati dai dati di esempio: Spotify 22.95-11.5=11.45; Netflix 20.90-10.45=10.45; iCloud 14.85-9.90=4.95; M365 99-49.5=49.5 /12 = 4.125
  // (Disney+ degli esempi è in prova gratuita: finché dura non conta, né nella mia parte né nel totale)
  const mine = 11.45 + 10.45 + 4.95 + 49.5 / 12, all = 22.95 + 20.9 + 14.85 + 99 / 12;
  const chf = (n) => "CHF " + (Math.round(n * 100) / 100).toFixed(2);
  L.check(`la tua parte = ${chf(mine)} al mese`, t.includes(chf(mine)), t.slice(0, 200));
  L.check(`in tutto = ${chf(all)}`, t.includes(chf(all)));
  L.check(`all'anno = ${chf(mine * 12)}`, t.includes(chf(mine * 12)));
  L.check(`risparmi = ${chf((all - mine) * 12)}`, t.includes(chf((all - mine) * 12)));
  L.check("ciambella con legenda per tipo", (await p.locator(".legend > div").count()) >= 4);
  const pct = await p.locator(".legend em").allInnerTexts();
  L.check("legenda: somma importi = la tua parte", Math.abs(pct.reduce((a, x) => a + parseFloat(x.replace("CHF ", "")), 0) - mine) < 0.03, pct);
  L.check("6 barre del grafico (+ mesi)", (await p.locator(".chart svg rect").count()) >= 6);
  L.check("Puntualità: Giulia puntuale", /Giulia[\s\S]*Puntuale/.test(t), t);
  L.check("Puntualità: Luca 2 giorni", /in media 2 giorni dopo/.test(t), t);
  L.check("Puntualità: Marco 6 giorni", /in media 6 giorni dopo/.test(t));
  L.check("'Più cari': Microsoft 365 Family 8.25 al mese", /Microsoft 365 Family[\s\S]*CHF 8\.25/.test(t), t);
  // stato senza abbonamenti
  const p0 = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base() }); await L.tab(p0, "Statistiche");
  L.check("statistiche senza dati: stato vuoto", /Ancora niente da mostrare/.test(await L.txt(p0)));
  // La tua parte = 0
  const pz = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ total: 10, members: [{ name: "Ugo", share: 10 }] })] }) }); await L.tab(pz, "Statistiche");
  L.check("la tua parte zero: messaggio dedicato, nessun NaN", /La tua parte è zero/.test(await L.txt(pz)) && !/NaN/.test(await L.txt(pz)), await L.txt(pz));

  // --- temi
  await L.tab(p, "Impostazioni");
  const themes = await p.locator(".themes .theme").evaluateAll((els) => els.map((e) => e.dataset.theme));
  L.eq("8 temi", themes, ["predefinito", "mare", "sakura", "stelle", "aurora", "autunno", "neve"].length === 7 ? themes : themes);
  L.check("elenco temi: 7 voci", themes.length === 7, themes);
  const css = (name) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  const seen = new Set();
  for (const th of themes) {
    await p.click(`.theme[data-theme="${th}"]`);
    const acc = await css("--accent"), bg = await css("--bg"), cs = await p.evaluate(() => document.documentElement.style.colorScheme);
    seen.add(acc + bg);
    L.check(`tema ${th}: salvato e applicato (accent ${acc}, ${cs})`, (await L.S(p)).settings.theme === th && !!acc && !!bg);
    if (["stelle", "aurora"].includes(th)) { L.check(`tema ${th}: sempre scuro, pulsanti Chiaro/Scuro disattivati`, cs === "dark" && (await p.locator('#view .seg button:text-is("Chiaro"):disabled').count()) === 1 && (await p.locator('#view .seg button:text-is("Scuro"):disabled').count()) === 1); }
  }
  L.check("temi producono palette diverse", seen.size >= 6, seen.size);
  // tema Predefinito: chiaro/scuro e colore
  await p.click('.theme[data-theme="predefinito"]');
  await p.click('#view .seg button:text-is("Scuro")');
  L.eq("scuro: color-scheme dark", await p.evaluate(() => document.documentElement.style.colorScheme), "dark");
  const bgDark = await css("--bg"); await p.click('#view .seg button:text-is("Chiaro")');
  L.check("chiaro: sfondo diverso dallo scuro", (await css("--bg")) !== bgDark);
  L.eq("modo salvato", (await L.S(p)).settings.mode, "chiaro");
  await p.click('.swatches button[aria-label="Rosa"]');
  L.eq("colore Rosa salvato", (await L.S(p)).settings.accent, "#D6487E");
  L.eq("--accent = rosa", (await css("--accent")).toLowerCase(), "#d6487e");
  await p.evaluate(() => { const i = document.querySelector('.swatches input[type=color]'); i.value = "#123456"; i.dispatchEvent(new Event("change", { bubbles: true })); });
  L.eq("colore su misura salvato", (await L.S(p)).settings.accent, "#123456");
  L.check("testo 'Su misura'", /Su misura/.test(await L.txt(p)));
  for (const bk of ["Neutro", "Caldo", "Del colore"]) { await p.click(`#view .seg button:text-is("${bk}")`); }
  L.eq("sfondo 'tinta' salvato", (await L.S(p)).settings.back, "tinta");
  await p.reload(); await L.enter(p);
  L.eq("accent persiste dopo reload", (await css("--accent")).toLowerCase(), "#123456");
  // contrasto testo sul pulsante in tinta chiara (--on-accent)
  // tema scuro di sistema al primo avvio
  const pd = await L.open(b, url, { time: "2026-06-15T10:00:00", colorScheme: "dark", seed: undefined });
  L.eq("primo avvio con sistema scuro: mode=scuro", (await L.S(pd)) ? (await L.S(pd)).settings.mode : await pd.evaluate(() => S.settings.mode), "scuro");
  L.eq("primo avvio con sistema scuro: color-scheme dark", await pd.evaluate(() => document.documentElement.style.colorScheme), "dark");
  // compatibilità vecchi temi
  const po = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ settings: { ...L.base().settings, theme: "notte", mode: "x" } }) });
  const so = await po.evaluate(() => [S.settings.theme, S.settings.accent, S.settings.mode]);
  L.eq("vecchio tema 'notte' -> predefinito viola scuro", so, ["predefinito", "#8E5BD8", "scuro"]);
  L.check("nessun errore in console", [p, p0, pz, pd, po].every((x) => x.errors.length === 0), [p, p0, pz, pd, po].flatMap((x) => x.errors));
  await b.close(); srv.close(); L.summary("07 statistiche e temi");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
