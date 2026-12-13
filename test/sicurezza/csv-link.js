// CSV (formule) e link di promemoria (wa.me / sms:).
const fs = require("fs");
const { check, info, open, baseData, subTemplate, main } = require("./lib");

const FORMULAS = ["=1+1", "+1+1", "-1+1", "@SUM(1)", "\t=1+1", "\r=1+1", "=HYPERLINK(\"http://evil\",\"x\")", "=cmd|' /C calc'!A0", "+cmd|' /C calc'!A0", "@cmd", "-2+3+cmd|' /C calc'!A0"];
const mkKey = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`; };

main(async (browser, base) => {
  // ---------- CSV
  const mk = mkKey();
  const subs = FORMULAS.map((f, i) => subTemplate({ id: "s" + i, name: f, members: [{ name: "P" + i, share: 3 }] }));
  const payments = { [mk]: {} };
  FORMULAS.forEach((f, i) => { payments[mk][`s${i}|p${i}`] = { on: new Date().toISOString(), amount: 3 }; });
  // anche il NOME DELLA PERSONA come formula (la chiave del pagamento)
  FORMULAS.forEach((f, i) => { payments[mk][`s${i}|${f.toLowerCase()}`] = { on: new Date().toISOString(), amount: 3 }; });
  const { ctx, page, errors } = await open(browser, base, { data: baseData({ subs, payments }) });
  await page.waitForTimeout(3300);
  await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
  const [dl] = await Promise.all([page.waitForEvent("download"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Excel \(CSV\)/.test(r.textContent)).click())]);
  const csv = fs.readFileSync(await dl.path(), "utf8").replace(/^﻿/, "");
  // parse minimale (campi con virgolette, separatore ;)
  const rows = []; { let cur = [], f = "", q = false, st = false;
    for (let i = 0; i < csv.length; i++) { const c = csv[i];
      if (q) { if (c === '"' && csv[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
      else if (c === '"') q = true; else if (c === ";") { cur.push(f); f = ""; } else if (c === "\r" && csv[i + 1] === "\n") { cur.push(f); rows.push(cur); cur = []; f = ""; i++; } else f += c; }
    cur.push(f); rows.push(cur); }
  const dangerous = [];
  for (const r of rows.slice(1)) for (const c of r) if (/^[=+\-@\t\r]/.test(c) && !/^[+-]?\d+(\.\d+)?$/.test(c)) dangerous.push(JSON.stringify(c));
  check("CSV: nessuna cella testuale inizia con = + - @ TAB CR (nomi abbonamento e persona come formule)", !dangerous.length, dangerous.slice(0, 4).join(" "));
  check("CSV: nome file e intestazione corretti", /^Mese;Persona;Abbonamento;Importo CHF;Pagato il/.test(csv) && /QuoteAbbonamenti-pagamenti-/.test(dl.suggestedFilename()), dl.suggestedFilename());
  // spazi iniziali / virgolette / Unicode
  const odd = [" =1+1", " =1+1", "​=1+1", "＝1+1", "'=1+1", "|calc"];
  const d2 = baseData({ subs: odd.map((f, i) => subTemplate({ id: "t" + i, name: f })), payments: { [mk]: Object.fromEntries(odd.map((f, i) => [`t${i}|x`, { on: new Date().toISOString(), amount: 1 }])) } });
  const c2 = await page.evaluate((d) => { S = Object.assign(DEFAULT(), d); sanitize(S); return paymentsCSV(); }, d2);
  const leaks = odd.filter((f, i) => c2.includes(`;"${f}";`));
  info("CSV: celle con spazio/NBSP/zero-width davanti a '='", leaks.length ? `restano senza apostrofo: ${leaks.map((x) => JSON.stringify(x)).join(", ")} (Excel/LibreOffice non le trattano come formula: nessun rischio noto)` : "tutte neutralizzate");
  await ctx.close();

  // ---------- Link WhatsApp / SMS
  const phones = ["+41 79 123 45 67", "079 123 45 67", "0041791234567", "+41 (0)79 123 45 67", "javascript:alert(1)", "https://evil.com/x", "//evil.com", "+41791234567@evil.com", "+41791234567/../../evil", "79 123 45 67 \n%0a&text=PWNED", "٠٧٩١٢٣٤٥٦٧", "+41791234567&text=pwn#", "+41791234567?text=pwn", "00000000000000000000000000", "1234567", "<img src=x onerror=alert(1)>"];
  const names = ["Marco", "Zoe & Co", "Max?text=PWN", "A#b%20c", "<b>x</b>", "新", "‮test", "Line1\nLine2", "x'y\"z"];
  const mockA = () => { window.__calls = []; let store = null; window.Android = { loadData: () => store, saveData: (j) => { store = j; }, openUrl: (u) => window.__calls.push(["openUrl", u]), copy: (t) => window.__calls.push(["copy", t]), saveFile: () => {}, scheduleAll: (j) => window.__calls.push(["sched", j]), takePending: () => "[]", setPrivacy() {}, isNightMode: () => false, setBars() {}, vibrate() {}, hasLock: () => true, authenticate() {}, notificationsAllowed: () => true, requestNotifications() {}, openFile() {} }; };
  const out = [];
  for (const ph of phones) for (const nm of [names[0], ...names.slice(1, 4)]) {
    const d = baseData({ subs: [subTemplate({ id: "w", name: "Netflix", members: [{ name: nm, share: 10 }] })], contacts: { [nm.trim().toLowerCase()]: ph } });
    const { ctx, page } = await open(browser, base, { data: d, ctxOpts: {}, mockAndroid: mockA });
    // Android mock: dati dall'archivio iniziale (loadData restituisce null -> usa localStorage)
    await page.waitForTimeout(250);
    const calls = await page.evaluate(async () => { window.__calls.length = 0; tab = "mese"; render(); const bs = [...document.querySelectorAll("#view .act")].filter((b) => /WhatsApp|SMS/.test(b.textContent)); bs.forEach((b) => b.click()); return window.__calls.filter((c) => c[0] === "openUrl").map((c) => c[1]); });
    for (const u of calls) out.push([ph, nm, u]);
    await ctx.close();
  }
  const bad = out.filter(([ph, nm, u]) => !(/^https:\/\/wa\.me\/\d{8,40}\?text=[^&#\s]*$/.test(u) || /^https:\/\/wa\.me\/\?text=[^&#\s]*$/.test(u) || /^sms:(\+\d{8,40})?\?body=[^&#\s]*$/.test(u)));
  check(`link WhatsApp/SMS: ${out.length} URL generati con numeri/nomi ostili hanno sempre forma wa.me/<cifre>?text=... o sms:+<cifre>?body=...`, out.length > 20 && !bad.length, bad.slice(0, 3).map((b) => JSON.stringify(b)).join(" ; ") || `${out.length} url`);
  const hosts = new Set(out.filter(([, , u]) => u.startsWith("http")).map(([, , u]) => new URL(u).host));
  check("link WhatsApp: l'unico host possibile e' wa.me (nessun open redirect)", [...hosts].every((h) => h === "wa.me"), [...hosts].join(","));
  const inj = out.filter(([, , u]) => /[?&](?!text=|body=)\w+=/.test(u.split("?").slice(1).join("?")) || (u.match(/\?/g) || []).length > 1);
  check("link: nessun parametro aggiuntivo iniettabile da nome/numero", !inj.length, inj.slice(0, 2).map((x) => x[2]).join(" ; "));
  // il testo contiene il nome in chiaro (e' voluto) ma codificato
  const sample = out.find(([ph, nm]) => nm === "Max?text=PWN");
  if (sample) info("esempio: nome 'Max?text=PWN'", sample[2].slice(0, 160));
  info("numero trovato nei contatti viene passato come sole cifre", `esempi: ${out.filter(([ph]) => ph === "+41 (0)79 123 45 67").slice(0, 1).map((x) => x[2].slice(0, 60)).join("")}`);

  // ---------- reminder / notifiche passate ad Android: sono dati, non codice
  {
    const d = baseData({ subs: [subTemplate({ name: "<img src=x onerror=1>\" ' \\u2028 </script>", members: [{ name: "</script>", share: 3 }], renewalAlert: true, billingDay: 3 })], reminders: [{ id: "r", day: 3, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 1, endMode: "mai", endCount: 12, endDate: null, start: new Date(2020, 0, 1).toISOString(), label: "L</script> x", all: true, subs: [], on: true }] });
    const { ctx, page } = await open(browser, base, { data: d, mockAndroid: mockA });
    const sched = await page.evaluate(() => { scheduleNotifications(); const c = window.__calls.filter((x) => x[0] === "sched").pop(); return c ? c[1] : null; });
    let ok = false; try { const a = JSON.parse(sched); ok = Array.isArray(a) && a.length > 0 && a.every((n) => typeof n.at === "number" && typeof n.title === "string" && typeof n.body === "string"); } catch (e) {}
    check("notifiche: scheduleAll riceve JSON valido con at numerico e title/body stringhe (anche con testo ostile)", ok, sched ? sched.slice(0, 100) : "nessuna chiamata");
    await ctx.close();
  }
});
