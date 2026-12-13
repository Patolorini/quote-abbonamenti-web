// Backup malevolo: prototype pollution, tipi sbagliati, valori estremi, date non valide, CSS, file enormi, annidamento profondo.
const { check, info, teorico, open, baseData, subTemplate, main } = require("./lib");

function rich() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), mk = `${y}-${String(m + 1).padStart(2, "0")}`, iso = (d) => new Date(y, m + d, 5).toISOString();
  const d = baseData({
    subs: [subTemplate({ id: "s1", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], history: [{ from: mk, total: 25, members: [{ name: "Marco", share: 12 }] }], trialEnd: iso(10), renewalAlert: true, billingDay: 5, notice: 7, alertDays: 3 }),
           subTemplate({ id: "s2", name: "Office", cat: "software", total: 99, cycle: 12, renewal: 3, billingDay: 15, split: "una", members: [{ name: "Luca", share: 20 }] })],
    reminders: [{ id: "r1", day: 3, h: 9, m: 0, we: "dopo", rep: "mese", onceY: y, onceM: m, endMode: "data", endCount: 12, endDate: iso(90), start: iso(-60), label: "Quote", all: false, subs: ["s1"], on: true },
                { id: "r2", day: 0, h: 10, m: 30, we: "no", rep: "una", onceY: y, onceM: m, endMode: "dopo", endCount: 5, endDate: null, start: iso(0), label: "", all: true, subs: [], on: true }],
    contacts: { marco: "+41 79 123 45 67", giulia: "079 111 22 33" },
    payments: { [mk]: { "s1|marco": { on: iso(1), amount: 10 } } },
  });
  d.settings.twint = "079 000 00 00"; d.settings.sign = "Io"; d.settings.lastBackup = iso(-1); d.exportedAt = iso(0);
  return d;
}
const SNIFF = `(() => { const out = { errs: [] }; const T = ["mese","abbonamenti","statistiche","promemoria","impostazioni"];
  for (let i = 0; i < 5; i++) { try { tab = T[i]; render(); } catch (e) { out.errs.push("render " + T[i] + ": " + e.message); } }
  try { buildSchedule(); } catch (e) { out.errs.push("buildSchedule: " + e.message); }
  try { paymentsCSV(); } catch (e) { out.errs.push("csv: " + e.message); }
  try { tab = "abbonamenti"; render(); for (const s of S.subs) { editSub(s); closeSheet(); } editSub(null); closeSheet(); } catch (e) { out.errs.push("editSub: " + e.message); }
  try { tab = "promemoria"; render(); for (const r of S.reminders) { editReminder(r); closeSheet(); } editReminder(null); closeSheet(); } catch (e) { out.errs.push("editReminder: " + e.message); }
  try { tab = "mese"; for (let k = 0; k < 14; k++) { view.m = (view.m + 1) % 12; render(); } } catch (e) { out.errs.push("mesi: " + e.message); }
  out.polluted = ({}).polluted !== undefined || Object.prototype.hasOwnProperty.call(Object.prototype, "polluted") || ({}).isAdmin !== undefined || [].polluted !== undefined;
  out.vars = ["--accent","--bg","--cell","--fg"].map((k) => document.documentElement.style.getPropertyValue(k));
  return out; })()`;

const mutants = [null, 0, -1, 1e21, "x", "", [], {}, true, "2020-13-45", "1e999"];
function paths(o, pre = [], depth = 0, acc = []) {
  if (depth > 3 || !o || typeof o !== "object") return acc;
  for (const k of Object.keys(o)) { const p = [...pre, k]; acc.push(p); paths(o[k], p, depth + 1, acc); }
  return acc;
}
const setPath = (o, p, v) => { let c = o; for (let i = 0; i < p.length - 1; i++) c = c[p[i]]; c[p[p.length - 1]] = v; };

main(async (browser, base) => {
  const { ctx, page, errors } = await open(browser, base, { data: rich() });
  await page.waitForTimeout(300);
  // riferimento: dati validi non devono dare errori
  let ref = await page.evaluate(SNIFF);
  check("dati validi: nessun errore in nessuna schermata (riferimento)", !ref.errs.length, ref.errs.join("; "));

  // 1) fuzz campo per campo (caricando con load() come all'avvio)
  const base0 = rich(), all = paths(base0).filter((p) => p[0] !== "v");
  const bad = [];
  let n = 0;
  for (const p of all) for (const mv of mutants) {
    const d = JSON.parse(JSON.stringify(base0));
    let v = mv; if (mv === "1e999") v = "__INF__";
    setPath(d, p, v);
    let raw = JSON.stringify(d).replace('"__INF__"', "1e999");
    n++;
    const r = await page.evaluate(([raw]) => { localStorage.setItem("qa.data.v1", raw); try { S = load(); } catch (e) { return { errs: ["load: " + e.message] }; } return 0; }, [raw]);
    const res = r || (await page.evaluate(SNIFF));
    if (res.errs.length || res.polluted) bad.push(`${p.join(".")}=${JSON.stringify(mv)} -> ${res.errs.join("|") || "polluted"}`);
  }
  check(`fuzz di ${n} combinazioni campo/valore anomalo: nessuna eccezione nelle schermate`, !bad.length, bad.length + " casi; es: " + bad.slice(0, 6).join(" ;; "));
  if (bad.length) info("casi che rompono l'app (tutti)", "\n    " + bad.slice(0, 40).join("\n    "));
  await ctx.close();

  // 2) prototype pollution da backup importato (percorso reale: file -> anteprima -> Sostituisci)
  const pollutions = {
    "radice __proto__": '{"v":1,"subs":[],"__proto__":{"polluted":1,"isAdmin":true}}',
    "radice constructor.prototype": '{"v":1,"subs":[],"constructor":{"prototype":{"polluted":1}}}',
    "settings __proto__": '{"v":1,"subs":[],"settings":{"__proto__":{"polluted":1},"theme":"predefinito"}}',
    "payments mese __proto__": '{"v":1,"subs":[],"payments":{"2026-01":{"__proto__":{"polluted":1},"a|b":{"on":"2026-01-01T00:00:00Z","amount":1}}}}',
    "payments __proto__": '{"v":1,"subs":[],"payments":{"__proto__":{"polluted":1}}}',
    "contacts __proto__": '{"v":1,"subs":[],"contacts":{"__proto__":{"polluted":1},"constructor":"1"}}',
    "sub __proto__": '{"v":1,"subs":[{"id":"a","name":"A","__proto__":{"polluted":1},"members":[{"name":"M","share":1,"__proto__":{"polluted":1}}],"total":3}]}',
    "sub cat constructor": '{"v":1,"subs":[{"id":"a","name":"A","cat":"constructor","members":[{"name":"M","share":1}],"total":3}]}',
    "reminder __proto__": '{"v":1,"subs":[],"reminders":[{"__proto__":{"polluted":1},"day":1,"h":1,"m":1,"subs":[]}]}',
  };
  for (const [name, raw] of Object.entries(pollutions)) {
    const { ctx, page, errors } = await open(browser, base, { data: baseData() });
    await page.waitForTimeout(3300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Importa backup/.test(r.textContent)).click())]);
    await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(raw) });
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getElementById("shSave").click());
    await page.waitForTimeout(250);
    const res = await page.evaluate(SNIFF);
    // dopo ricarica
    await page.reload(); await page.waitForTimeout(300);
    const res2 = await page.evaluate(SNIFF);
    const proto = await page.evaluate(() => ({ s: Object.getPrototypeOf(S) === Object.prototype, st: Object.getPrototypeOf(S.settings) === Object.prototype, c: Object.getPrototypeOf(S.contacts) === Object.prototype, p: Object.getPrototypeOf(S.payments) === Object.prototype }));
    check(`prototype pollution: ${name}`, !res.polluted && !res2.polluted && Object.values(proto).every(Boolean) && !res.errs.length && !res2.errs.length && !errors.length, JSON.stringify({ pol: res.polluted || res2.polluted, proto, e: [...res.errs, ...res2.errs, ...errors].slice(0, 3) }));
    await ctx.close();
  }

  // 3) CSS: tema/accent/back/mode nel backup non arrivano alle variabili CSS
  {
    const d = rich(); Object.assign(d.settings, { accent: "#fff;background:url(//evil/x)", theme: "constructor", back: "__proto__", mode: "scuro;x:y" });
    const { ctx, page } = await open(browser, base, { data: d });
    await page.waitForTimeout(300);
    const css = await page.evaluate(() => { const r = document.documentElement.style; return { a: r.getPropertyValue("--accent"), bg: r.getPropertyValue("--bg"), st: S.settings }; });
    check("CSS: accent/tema/sfondo manomessi nel backup non finiscono nelle variabili CSS", /^#[0-9a-f]{6}$/i.test(css.a) && /^#[0-9a-f]{6}$/i.test(css.bg) && css.st.theme === "predefinito" && css.st.back === "tinta", JSON.stringify(css));
    await ctx.close();
  }

  // 4) valori estremi (1e999 = Infinity per JSON.parse; 1e9 = importo enorme ma finito)
  for (const [nome, tot, sh] of [["Infinity (1e999)", "1e999", "1e999"], ["1e9 (un miliardo)", "1000000000", "1000000000"], ["negativi", "-50", "-5"]]) {
    const raw = JSON.stringify(baseData()).replace('"total":20', `"total":${tot}`).replace('"share":10', `"share":${sh}`);
    const { ctx, page, errors } = await open(browser, base, { rawData: raw });
    await page.waitForTimeout(300);
    const res = await page.evaluate(() => { const o = { t: {} }; for (const t of ["mese", "abbonamenti", "statistiche", "promemoria", "impostazioni"]) { const t0 = performance.now(); try { tab = t; render(); o.t[t] = Math.round(performance.now() - t0) + "ms ok"; o[t] = document.getElementById("view").innerText; } catch (e) { o.t[t] = Math.round(performance.now() - t0) + "ms " + e.message; o.err = true; } } return o; });
    const txt = [res.mese, res.abbonamenti, res.statistiche].join("\n");
    check(`importi ${nome}: tutte le schermate si disegnano senza eccezioni e in tempo ragionevole`, !res.err, JSON.stringify(res.t));
    if (nome.startsWith("negativi")) info("importi negativi accettati dall'import (quote < 0)", /-/.test(txt) ? "compaiono importi negativi nell'interfaccia" : "nessun effetto visibile");
    await ctx.close();
  }
  {
    // stessa cosa digitando un numero enorme nel campo "Costo" (errore di battitura): la scheda Statistiche si rompe?
    const { ctx, page, errors } = await open(browser, base, { data: baseData({ subs: [] }) });
    await page.waitForTimeout(3300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[1].click());
    await page.click('button[aria-label="Nuovo abbonamento"]');
    await page.fill("#fName", "Prova"); await page.fill('input[aria-label="Costo"]', "9999999999"); await page.fill('input[aria-label="Nome persona"]', "Ugo"); await page.fill('input[aria-label="Quota"]', "9999999999");
    await page.waitForTimeout(100); await page.click("#shSave"); await page.waitForTimeout(200);
    const r = await page.evaluate(() => { const t0 = performance.now(); try { tab = "statistiche"; render(); return "ok " + Math.round(performance.now() - t0) + "ms"; } catch (e) { return e.message + " dopo " + Math.round(performance.now() - t0) + "ms"; } });
    check("importo gigante digitato a mano (9999999999): la scheda Statistiche funziona", /^ok/.test(r), r);
    await ctx.close();
  }

  // 5) annidamento profondo e file enormi
  {
    const depth = 200000;
    const deep = "[".repeat(depth) + "]".repeat(depth);
    const { ctx, page, errors } = await open(browser, base, { data: baseData() });
    await page.waitForTimeout(3300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Importa backup/.test(r.textContent)).click())]);
    await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(`{"v":1,"subs":[{"name":${deep},"members":[]}]}`) });
    await page.waitForTimeout(500);
    let sheetOpen = await page.evaluate(() => !document.getElementById("sheet").hidden);
    if (sheetOpen) { await page.evaluate(() => document.getElementById("shSave").click()); await page.waitForTimeout(500); }
    const st = await page.evaluate(() => { try { return { n: S.subs.length, name: typeof S.subs[0]?.name, stored: JSON.parse(localStorage.getItem("qa.data.v1")).subs.length }; } catch (e) { return { err: e.message }; } });
    check("annidamento profondo (200000 livelli) in un campo testo: l'app resta coerente", !errors.length && (!sheetOpen || st.name === "string"), JSON.stringify({ sheetOpen, st, err: errors.slice(0, 2) }));
    await ctx.close();
  }
  {
    // 4 MB di JSON valido con 20.000 abbonamenti: quanto si blocca l'app?
    const subs = Array.from({ length: 20000 }, (_, i) => subTemplate({ id: "x" + i, name: "Abbonamento " + i, members: [{ name: "P" + (i % 50), share: 1 }] }));
    const big = JSON.stringify(baseData({ subs }));
    const { ctx, page } = await open(browser, base, { data: baseData() });
    await page.waitForTimeout(3300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Importa backup/.test(r.textContent)).click())]);
    await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(big) });
    await page.waitForTimeout(300);
    const t0 = Date.now();
    await Promise.race([page.evaluate(() => document.getElementById("shSave").click()), page.waitForTimeout(60000)]);
    const dt = await page.evaluate(() => 1).then(() => Date.now() - t0).catch(() => -1);
    const stored = await page.evaluate(() => { const r = localStorage.getItem("qa.data.v1"); return r ? r.length : 0; });
    info(`import di un backup di ${(big.length / 1e6).toFixed(1)} MB (20.000 abbonamenti)`, `l'interfaccia resta occupata ${dt} ms; dati in localStorage dopo import: ${stored} caratteri`);
    check("backup molto grande: l'app non si blocca oltre 10 s", dt >= 0 && dt < 10000, dt + " ms");
    const warn = await page.evaluate(() => { const w = document.getElementById("saveWarn"), t = document.getElementById("toast"); return { banner: !w.hidden ? w.textContent : "", toast: t.hidden ? "" : t.textContent }; });
    check("backup grande oltre la quota localStorage: l'app dice chiaramente che NON e' stato salvato (avviso fisso + messaggio)", stored > 0.9 * big.length ? true : !!warn.banner && /NON salvato/.test(warn.toast), JSON.stringify(warn).slice(0, 200) + `; localStorage ${stored} caratteri`);
    await page.reload(); await page.waitForTimeout(500);
    const after = await page.evaluate(() => S.subs.length);
    info("dopo il riavvio i dati sono quelli precedenti (l'import non e' stato salvato, e l'app lo aveva detto)", `${after} abbonamenti`);
    await ctx.close();
  }
});
