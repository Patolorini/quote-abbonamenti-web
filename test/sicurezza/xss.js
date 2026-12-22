// XSS: payload in ogni campo, da interfaccia, da localStorage e da backup importato; visita di ogni schermata.
const { check, info, open, baseData, subTemplate, main } = require("./lib");
const PAYLOADS = [
  '<img src=x onerror="window.__x=(window.__x||0)+1">',
  '"><svg onload="window.__x=(window.__x||0)+1">',
  "'><script>window.__x=(window.__x||0)+1</script>",
  "</script><script>window.__x=(window.__x||0)+1</script>",
  "javascript:window.__x=(window.__x||0)+1",
  "‮<img src=x onerror=window.__x=(window.__x||0)+1>",
  '<a href="javascript:window.__x=1" id=pwn>x</a><style>*{display:none}</style>',
  '#fff;background:url(javascript:window.__x=1)', "red;}body{display:none}",
];
const fuzzAll = (v, p) => typeof v === "string" ? p : Array.isArray(v) ? v.map((x) => fuzzAll(x, p)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fuzzAll(x, p)])) : v;
function loaded(p) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), mk = `${y}-${String(m + 1).padStart(2, "0")}`;
  const d = baseData({
    subs: [subTemplate({ id: "s1", name: p, members: [{ name: p, share: 5 }, { name: "Giulia " + p, share: 4 }], history: [{ from: mk, total: 25, members: [{ name: p, share: 6 }] }], trialEnd: new Date(y, m, 28).toISOString(), renewalAlert: true, billingDay: 5 }),
            subTemplate({ id: "s2", name: "Altro " + p, cat: "musica", total: 10, cycle: 3, members: [{ name: p, share: 3 }] })],
    reminders: [{ id: "r1", day: 3, h: 9, m: 0, we: "no", rep: "mese", onceY: y, onceM: m, endMode: "mai", endCount: 12, endDate: null, start: new Date(y, m - 2, 1).toISOString(), label: p, all: false, subs: ["s1"], on: true },
                { id: "r2", day: 3, h: 9, m: 0, we: "no", rep: "una", onceY: y, onceM: m, endMode: "mai", endCount: 12, endDate: null, start: new Date(y, m, 1).toISOString(), label: "", all: true, subs: [], on: true }],
    contacts: { [p.toLowerCase().trim()]: p, marco: p },
    payments: { [mk]: { ["s1|" + p.toLowerCase().trim()]: { on: new Date().toISOString(), amount: 5 } } },
  });
  d.settings.twint = p; d.settings.sign = p; d.settings.lastBackup = p;
  return d;
}
async function crawl(page) {
  for (let i = 0; i < 5; i++) {
    await page.evaluate((i) => document.querySelectorAll("#tabbar button")[i].click(), i);
    for (let pass = 0; pass < 2; pass++) {
      const n = await page.evaluate(() => document.querySelectorAll("#view .row.tap, #view .act, #view .settled, #view .theme, #view button:not(.iconbtn)").length);
      for (let k = 0; k < Math.min(n, 40); k++) {
        const skip = await page.evaluate((k) => {
          const e = document.querySelectorAll("#view .row.tap, #view .act, #view .settled, #view .theme, #view button:not(.iconbtn)")[k];
          if (!e) return true;
          if (/Cancella|Carica dati|Esporta|Importa|Codice|Nessuno|Impronta|Face|Dito/i.test(e.textContent)) return true;
          e.click(); return false;
        }, k);
        if (skip) continue;
        await page.waitForTimeout(15);
        await page.evaluate(() => { if (!document.getElementById("sheet").hidden) document.getElementById("shCancel").click(); });
      }
    }
  }
  // fogli di modifica con payload (modifica abbonamento, nuovo promemoria, anteprima notifica)
  await page.evaluate(() => { document.querySelectorAll("#tabbar button")[1].click(); });
  await page.evaluate(() => { const r = document.querySelector("#view .row.tap"); r && r.click(); });
  await page.waitForTimeout(50);
  await page.evaluate(() => { if (!document.getElementById("sheet").hidden) document.getElementById("shCancel").click(); });
  await page.evaluate(() => { document.querySelectorAll("#tabbar button")[3].click(); });
  await page.evaluate(() => { const r = document.querySelector("#view .row.tap, #view .row"); r && r.click(); });
  await page.waitForTimeout(50);
}
async function verdict(page, errors, dialogs) {
  return page.evaluate(() => ({
    x: window.__x || 0,
    inj: [...document.querySelectorAll("img[src='x'], svg[onload], [onerror], [onload], #pwn, script:not([src])")].filter((e) => e !== document.querySelector("script")).length,
    cssbroken: getComputedStyle(document.body).display === "none",
  })).then((r) => ({ ...r, errors, dialogs }));
}
main(async (browser, base) => {
  // 1) localStorage con payload nei campi di testo
  for (const [i, p] of PAYLOADS.entries()) {
    const { ctx, page, errors, dialogs } = await open(browser, base, { data: loaded(p) });
    await page.waitForTimeout(3200); await crawl(page);
    const r = await verdict(page, errors, dialogs);
    if (i === 0) {
      // controllo positivo: il rilevatore funziona e il testo del payload e' davvero visualizzato (come testo)
      await page.evaluate(() => document.querySelectorAll("#tabbar button")[0].click());
      const shown = await page.evaluate(() => document.body.innerText.includes("<img src=x onerror"));
      const ctl = await page.evaluate(() => { document.body.insertAdjacentHTML("beforeend", '<img src=x onerror="window.__x=(window.__x||0)+100">'); return new Promise((ok) => setTimeout(() => ok(window.__x), 200)); });
      check("rilevatore XSS funziona (controllo positivo) e il payload e' mostrato come testo", shown && ctl >= 100, `testoVisibile=${shown} controllo=${ctl}`);
      await page.evaluate(() => { window.__x = 0; document.querySelectorAll("img[onerror]").forEach((e) => e.remove()); });
    }
    check(`XSS campi di testo da localStorage, payload #${i + 1}`, !r.x && !r.inj && !r.dialogs.length && !r.cssbroken, JSON.stringify({ x: r.x, inj: r.inj, dlg: r.dialogs.length, err: r.errors.slice(0, 2) }));
    await ctx.close();
  }
  // 2) ogni stringa dei dati sostituita dal payload (campi tecnici: cat, tema, accent, id, date...)
  for (const [i, p] of PAYLOADS.entries()) {
    const d = fuzzAll(loaded("x"), p); d.v = 1;
    const { ctx, page, errors, dialogs } = await open(browser, base, { data: d });
    await page.waitForTimeout(3200); await crawl(page);
    const r = await verdict(page, errors, dialogs);
    check(`XSS ogni stringa = payload (localStorage), payload #${i + 1}`, !r.x && !r.inj && !r.dialogs.length && !r.cssbroken, JSON.stringify({ x: r.x, inj: r.inj, dlg: r.dialogs.length, err: r.errors.slice(0, 2) }));
    await ctx.close();
  }
  // 3) via file di backup importato dall'interfaccia (stesso percorso dell'utente)
  for (const [i, p] of [PAYLOADS[0], PAYLOADS[4], PAYLOADS[7]].entries()) {
    const d = loaded(p); d.exportedAt = p; d.settings.accent = p; d.settings.theme = p; d.settings.back = p;
    const { ctx, page, errors, dialogs } = await open(browser, base, { data: baseData() });
    await page.waitForTimeout(3200);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Importa backup/.test(r.textContent)).click())]);
    await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(d)) });
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById("shSave").click());
    await page.waitForTimeout(200); await crawl(page);
    const r = await verdict(page, errors, dialogs);
    const acc = await page.evaluate(() => JSON.parse(localStorage.getItem("qa.data.v1")).settings.accent);
    check(`XSS da backup importato (accent/theme/back/exportedAt/testi), payload #${i + 1}`, !r.x && !r.inj && !r.dialogs.length && /^#[0-9a-f]{6}$/i.test(acc), JSON.stringify({ x: r.x, inj: r.inj, accent: acc, err: r.errors.slice(0, 2) }));
    await ctx.close();
  }
  // 4) digitazione reale nei campi (nuovo abbonamento, persona, dove ricevere i soldi, firma, numero, titolo promemoria)
  {
    const p = PAYLOADS[0];
    const { ctx, page, errors, dialogs } = await open(browser, base, { data: baseData({ subs: [] }) });
    await page.waitForTimeout(3200);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[1].click());
    await page.click('button[aria-label="Nuovo abbonamento"]');
    await page.fill("#fName", p);
    await page.fill('input[aria-label="Costo"]', "12.50");
    await page.fill('input[aria-label="Nome persona"]', p);
    await page.fill('input[aria-label="Quota"]', "5");
    await page.waitForTimeout(100);
    await page.click("#shSave");
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    await page.fill("#set-twint", p); await page.fill("#set-sign", p); await page.dispatchEvent("#set-twint", "change"); await page.dispatchEvent("#set-sign", "change");
    await page.click("#phonesBtn"); // la sezione "Numeri di telefono" e' chiusa all'avvio
    await page.evaluate(() => { const i = document.querySelector('input[id^="phs-"]'); if (i) { i.value = '<img src=x onerror="window.__x=9">'; i.dispatchEvent(new Event("change")); } });
    await page.waitForTimeout(100);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[3].click());
    await page.click('button[aria-label="Nuovo promemoria"]');
    await page.fill('input[aria-label="Titolo"]', p); await page.waitForTimeout(100);
    await page.evaluate(() => document.getElementById("shSave").click());
    await page.waitForTimeout(200); await crawl(page);
    const r = await verdict(page, errors, dialogs);
    check("XSS digitando payload nei campi dell'interfaccia (nome abb., persona, dove ricevere i soldi, firma, numero, titolo promemoria)", !r.x && !r.inj && !r.dialogs.length, JSON.stringify({ x: r.x, inj: r.inj, err: r.errors.slice(0, 2) }));
    // saluto in schermata di blocco (usa la firma)
    const g = await page.evaluate(() => document.getElementById("lockGreet").innerHTML);
    check("firma nel saluto del blocco inserita come testo, non HTML", !/<img/i.test(g), g.slice(0, 80));
    await ctx.close();
  }
  // 4b) pannello "Incolla una ricevuta": il testo incollato e' input ostile (stessi payload, poi "Usa questi dati" e Salva)
  {
    const { ctx, page, errors, dialogs } = await open(browser, base, { data: baseData({ subs: [] }) });
    await page.waitForTimeout(3200);
    const apri = async () => {
      await page.evaluate(() => document.querySelectorAll("#tabbar button")[1].click());
      await page.click('button[aria-label="Nuovo abbonamento"]'); await page.click("#rapidoIncolla"); await page.waitForSelector("#incollaTesto");
    };
    const guasti = []; let usati = 0;
    for (const [i, p] of PAYLOADS.entries()) {
      await apri();
      await page.fill("#incollaTesto", `Da: ${p} <a@b.ch>\n${p}\nCHF ${i + 1}.00 al mese`);
      await page.click("#incollaLeggi");
      let r = await verdict(page, errors, dialogs);
      const nodi = await page.evaluate(() => document.querySelectorAll("#incollaEsito *:not(div):not(button), #shBody script, #shBody img, #shBody svg[onload], #shBody style").length);
      if (await page.$("#incollaUsa")) {
        await page.click("#incollaUsa"); usati++;
        if (await page.evaluate(() => !document.getElementById("shSave").disabled)) await page.click("#shSave");
      }
      await page.evaluate(() => { while (!document.getElementById("sheet").hidden) document.getElementById("shCancel").click(); });
      r = await verdict(page, errors, dialogs);
      if (r.x || r.inj || r.dialogs.length || r.cssbroken || nodi) guasti.push({ n: i + 1, x: r.x, inj: r.inj, nodi });
    }
    await crawl(page);
    const r = await verdict(page, errors, dialogs);
    const salvati = await page.evaluate(() => JSON.parse(localStorage.getItem("qa.data.v1")).subs.length);
    check("XSS dal testo incollato (riquadro, modulo, salvataggio, tutte le schermate)", !guasti.length && usati > 0 && salvati > 0 && !r.x && !r.inj && !r.dialogs.length && !r.cssbroken && !r.errors.length, JSON.stringify({ guasti, usati, salvati, err: r.errors.slice(0, 2) }));
    // testi enormi o fatti per far lavorare molto le espressioni regolari: ognuno letto in fretta e senza errori
    const tempi = await page.evaluate(() => {
      const n = 200000, rip = (s) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
      return Object.entries({
        "cifre": rip("1"), "numeri": rip("1 "), "migliaia": rip("1'000"), "importi": rip("CHF 1 "), "date": rip("1.1.26 "), "spazi dopo addebito": "addebito" + rip(" ") + "x",
        "parole di addebito": rip("addebito il "), "<": rip("<"), "script": rip("<script>"), "Da:": "Da: " + rip("<a@"), "righe Da:": rip("Da: \n"), "nome lungo": "Da: " + rip("a."), "totale": rip("totale "), "a capo": rip("\r\n"),
      }).map(([k, t]) => { const t0 = performance.now(); leggiRicevuta(t, new Date()); return [k, Math.round(performance.now() - t0)]; });
    });
    check("testo incollato enorme o patologico (200 000 caratteri): ognuno letto in meno di 2 s", tempi.every(([, ms]) => ms < 2000), JSON.stringify(tempi.sort((a, b) => b[1] - a[1]).slice(0, 4)));
    await ctx.close();
  }
  // 5) percorso Android simulato: titoli/testo notifiche e URL passati al bridge sono solo testo (nessun HTML eseguibile lato Java)
  info("Il testo delle notifiche (title/body) viene passato a Android come stringa JSON; Notification.Builder lo mostra come testo semplice (nessun HTML)");
});
