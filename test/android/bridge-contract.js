// Prova di contratto JS <-> Bridge con un window.Android finto che registra le chiamate.
// Serve: node con il pacchetto "playwright" (chromium). Non tocca il codice dell'app.
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) { pass++; console.log("PASS  " + n); } else { fail++; console.log("FAIL  " + n + (x !== undefined ? "   -> " + (typeof x === "string" ? x : JSON.stringify(x)) : "")); } };

const server = () => new Promise((res) => { const s = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split("?")[0] === "/" ? "index.html" : q.url.split("?")[0]); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => res({ s, url: `http://127.0.0.1:${s.address().port}/` })); });

// Il mock segue le firme di Bridge.java. mode: "ok" | "throw" | "missing" (window.Android assente) | "empty" ({}).
const MOCK = (cfg) => `(() => {
  const cfg = ${JSON.stringify(cfg)};
  if (cfg.mode === "missing") return;
  window.__calls = [];
  const names = ["saveData","setPrivacy","loadData","scheduleAll","snoozed","updateSnoozed","takePending","notificationsAllowed","requestNotifications","hasLock","authenticate","openUrl","copy","saveFile","openFile","isNightMode","setBars","vibrate"];
  const impl = { loadData: () => cfg.data == null ? null : cfg.data, takePending: () => cfg.pending || "[]", snoozed: () => cfg.snoozed || "[]", notificationsAllowed: () => cfg.notif !== false, hasLock: () => cfg.hasLock !== false, isNightMode: () => !!cfg.night };
  if (cfg.mode === "empty") { window.Android = {}; return; }
  const A = {};
  for (const n of names) A[n] = function () { window.__calls.push({ n, a: Array.from(arguments) }); if (cfg.mode === "throw") throw new Error("Java exception was raised during method invocation"); return impl[n] ? impl[n]() : undefined; };
  window.Android = A;
})();`;

const BASE = (extra = {}) => ({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: "nessuno", pinHash: "", pinSalt: "", webauthnId: "" }, ...extra });
const SUB = { id: "s1", name: "Netflix", cat: "video", total: 20, cycle: 1, renewal: 1, split: "rate", members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], history: [], createdAt: new Date(2026, 0, 1).toISOString(), billingDay: 0, renewalAlert: true, alertDays: 3, notice: 0, trialEnd: null };
const REM = { id: "r1", day: 1, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 0, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), label: "", all: true, subs: [], on: true };
const SEED = BASE({ subs: [SUB], reminders: [REM] });

const CTX = [];
async function closeAll(except) { for (const c of CTX.splice(0)) { if (c !== except) await c.close().catch(() => {}); else CTX.push(c); } }
async function open(browser, url, cfg, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich", locale: "it-CH", serviceWorkers: "block" });
  const page = await ctx.newPage(); page.errors = []; page.ctx = ctx; CTX.push(ctx);
  page.on("pageerror", (e) => { page.errors.push(e.message); (page.stacks = page.stacks || []).push((e.stack || "").split("\n").slice(0, 4).join(" | ")); });
  await page.addInitScript(MOCK(cfg));
  if (o.time) await page.clock.install({ time: new Date(o.time) });
  await page.goto(url);
  await page.waitForTimeout(400);
  return page;
}
const calls = (p, n) => p.evaluate((n) => (window.__calls || []).filter((c) => !n || c.n === n), n);

(async () => {
  const { s, url } = await server(); const b = await chromium.launch();
  const T0 = "2026-06-15T10:00:00";

  // 1. avvio normale con dati e blocco spento
  let p = await open(b, url, { mode: "ok", data: JSON.stringify(SEED) }, { time: T0 });
  check("avvio: nessun errore JS", p.errors.length === 0, p.errors);
  check("avvio: loadData chiamato", (await calls(p, "loadData")).length >= 1);
  const bars = await calls(p, "setBars");
  check("avvio: setBars chiamato con (stringa, stringa, bool)", bars.length >= 1 && bars.every((c) => c.a.length === 3 && typeof c.a[2] === "boolean"), bars.slice(0, 2));
  check("setBars: colori nel formato che Color.parseColor accetta (#RRGGBB / #AARRGGBB)", bars.every((c) => /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(c.a[0]) && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(c.a[1])), bars.map((c) => c.a.slice(0, 2)));
  const pr = await calls(p, "setPrivacy");
  check("avvio: setPrivacy(false) con blocco spento", pr.length >= 1 && pr.every((c) => c.a.length === 1 && c.a[0] === false), pr);
  const sch = await calls(p, "scheduleAll");
  check("avvio: scheduleAll chiamato con UNA stringa JSON", sch.length >= 1 && sch.every((c) => c.a.length === 1 && typeof c.a[0] === "string"));
  let list = []; try { list = JSON.parse(sch[sch.length - 1].a[0]); } catch (e) {}
  check("scheduleAll: array non vuoto (promemoria + rinnovo)", Array.isArray(list) && list.length > 0, list);
  check("scheduleAll: ogni voce ha at intero nel futuro (Java: getLong(\"at\"))", list.every((x) => Number.isInteger(x.at) && x.at > new Date(T0).getTime()));
  check("scheduleAll: massimo 64 voci (Java MAX=64)", list.length <= 64);
  check("scheduleAll: ordinato per ora", list.every((x, i) => i === 0 || list[i - 1].at <= x.at));
  check("scheduleAll: title/body stringhe", list.every((x) => typeof x.title === "string" && typeof x.body === "string"));
  const acts = list.flatMap((x) => x.actions || []);
  check("scheduleAll: azioni con title e items[]", acts.length > 0 && acts.every((a) => typeof a.title === "string" && Array.isArray(a.items) && a.items.length > 0), acts.slice(0, 1));
  check("scheduleAll: items con s, m, p, a numerico (letti da addPending/applyPending)", acts.every((a) => a.items.every((i) => typeof i.s === "string" && typeof i.m === "string" && typeof i.p === "string" && typeof i.a === "number")));
  check("scheduleAll: al massimo 2 azioni persona + 'Hanno pagato tutti' (Java usa le prime 2)", list.every((x) => (x.actions || []).length <= 3));
  // pagamento -> vibrate + saveData
  await p.evaluate(() => { window.__calls.length = 0; setPaid(2026, 5, S.subs[0], S.subs[0].members[0].name.toLowerCase(), 10, true); if (window.Android.vibrate) window.Android.vibrate(); save(); });
  const sd = await calls(p, "saveData");
  check("save(): saveData(json) con JSON valido v:1", sd.length >= 1 && (() => { try { return JSON.parse(sd[0].a[0]).v === 1; } catch (e) { return false; } })());
  check("save(): setPrivacy richiamato a ogni salvataggio", (await calls(p, "setPrivacy")).length >= 1);
  await p.waitForTimeout(600);
  check("save(): scheduleAll ripianificato (debounce 400 ms)", (await calls(p, "scheduleAll")).length >= 1);

  // 2. callback chiamati da Java
  for (const cb of ["onAppPause", "onAppResume", "onPendingPayments", "onNotificationsChanged", "onNightModeChanged", "onAuthResult", "onFileSaved"]) {
    const r = await p.evaluate((cb) => { try { window[cb](cb === "onAppResume" ? 1000 : true); return "ok"; } catch (e) { return String(e); } }, cb);
    check(`callback window.${cb}() non lancia`, r === "ok", r);
  }
  check("window.onBack(): restituisce booleano (Java confronta con \"true\")", typeof (await p.evaluate(() => window.onBack())) === "boolean");
  await p.evaluate(() => { tab = "impostazioni"; render(); });
  check("window.onBack() da una scheda diversa: true e torna a 'Questo mese'", (await p.evaluate(() => window.onBack())) === true && (await p.evaluate(() => tab)) === "mese");
  check("window.onBack() dalla scheda principale: false (Java chiude l'app)", (await p.evaluate(() => window.onBack())) === false);
  check("callback: nessun errore JS", p.errors.length === 0, p.errors);

  // 3. pagamenti segnati dalla notifica (takePending)
  const pend = JSON.stringify([{ s: "s1", m: "2026-06", p: "giulia", a: 5, at: Date.now() }, { s: "s1", m: "2026-06", p: "marco", a: 10 }]);
  const mkey = await p.evaluate(() => mkey(2026, 5));
  const pend2 = JSON.stringify([{ s: "s1", m: mkey, p: "giulia", a: 5, at: new Date(T0).getTime() }]);
  const pp = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), pending: pend2 }, { time: T0 });
  const got = await pp.evaluate(() => JSON.stringify(S.payments));
  check("takePending: il pagamento della notifica entra in S.payments", got.includes("giulia"), got);
  check("takePending: poi saveData salva", (await calls(pp, "saveData")).length >= 1);
  const pbad = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), pending: "non json{" }, { time: T0 });
  check("takePending con JSON rotto: l'app parte lo stesso", pbad.errors.length === 0 && (await pbad.locator("#tabbar").isVisible()), pbad.errors);
  const pwrong = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), pending: JSON.stringify([{ s: "x", m: "2026-06" }, { m: 5 }, {}]) }, { time: T0 });
  check("takePending con voci incomplete: nessun errore JS", pwrong.errors.length === 0, pwrong.errors);

  // 3b. "Ricordamelo domani": a ogni ripianificazione snoozed() e, se c'è qualcosa, updateSnoozed(json)
  const items = [{ s: "s1", m: mkey, p: "marco", a: 10 }];
  const ps = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), snoozed: JSON.stringify([{ key: "s_1", at: new Date(T0).getTime() + 86400000, ref: { k: "fu", y: 2026, m: 5, subs: ["s1"] }, items }, { key: "s_2", at: 0, ref: { k: "rem", y: 2026, m: 5, subs: ["sparito"], label: "" }, items }]) }, { time: T0 });
  const us = await calls(ps, "updateSnoozed");
  check("updateSnoozed: chiamato con UNA stringa JSON", us.length >= 1 && us.every((c) => c.a.length === 1 && typeof c.a[0] === "string"), us);
  const ul = us.length ? JSON.parse(us[us.length - 1].a[0]) : [];
  check("updateSnoozed: voce viva con title, body, actions, alt; abbonamento sparito con remove", ul.length === 2 && ul[0].key === "s_1" && typeof ul[0].title === "string" && typeof ul[0].body === "string" && ul[0].actions.length > 0 && !!ul[0].alt && ul[1].remove === true, ul);
  check("snoozed() senza argomenti", (await calls(ps, "snoozed")).every((c) => c.a.length === 0));
  check("senza voci in attesa updateSnoozed non si chiama", (await calls(pp, "updateSnoozed")).length === 0);
  const psb = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), snoozed: "non json{" }, { time: T0 });
  check("snoozed() con JSON rotto: nessun errore e le notifiche si programmano lo stesso", psb.errors.length === 0 && (await calls(psb, "scheduleAll")).length >= 1, psb.errors);

  await closeAll(p.ctx);
  // 4. blocco: hasLock -> authenticate -> onAuthResult
  const pl = await open(b, url, { mode: "ok", data: JSON.stringify(BASE({ subs: [SUB], settings: { ...BASE().settings, lock: true, lockMode: "bio" } })), hasLock: true }, { time: T0 });
  check("blocco bio: setPrivacy(true)", (await calls(pl, "setPrivacy")).some((c) => c.a[0] === true));
  check("blocco bio: schermata d'entrata visibile", await pl.locator("#lock").isVisible());
  await pl.click("#unlockBtn", { timeout: 3000 }).catch(() => {});
  await pl.waitForTimeout(200);
  check("blocco bio: authenticate() chiamato dal pulsante", (await calls(pl, "authenticate")).length >= 1);
  await pl.evaluate(() => window.onAuthResult(false)); await pl.waitForTimeout(200);
  check("onAuthResult(false): resta bloccato", await pl.locator("#lock").isVisible());
  await pl.evaluate(() => { const b = document.getElementById("unlockBtn"); b && b.click(); }); await pl.waitForTimeout(200);
  await pl.evaluate(() => window.onAuthResult(true)); await pl.waitForSelector("#lock", { state: "hidden", timeout: 8000 }).catch(() => {});
  check("onAuthResult(true): sbloccato", !(await pl.locator("#lock").isVisible()));
  await pl.evaluate(() => window.onAppPause());
  check("onAppPause con blocco: classe privacy sul documento", await pl.evaluate(() => document.documentElement.classList.contains("privacy")));
  await pl.evaluate(() => window.onAppResume(10 * 60 * 1000)); await pl.waitForTimeout(300);
  check("onAppResume dopo 10 min: ri-blocca", await pl.locator("#lock").isVisible());
  // senza blocco di sistema sul telefono (hasLock=false)
  const pn = await open(b, url, { mode: "ok", data: JSON.stringify(BASE({ subs: [SUB], settings: { ...BASE().settings, lock: true, lockMode: "bio" } })), hasLock: false }, { time: T0 });
  check("bio ma telefono senza blocco schermo: l'app non resta chiusa fuori", pn.errors.length === 0, pn.errors);

  await closeAll(p.ctx);
  // 5. link, copia, file, notifiche
  const urls = await p.evaluate(() => { openUrl("https://wa.me/41791234567?text=x"); openUrl("sms:+41791234567?body=x"); copyText("ciao"); saveFile("a.csv", "text/csv", "x,y"); return true; });
  check("openUrl/copy/saveFile passano al bridge con gli argomenti giusti", await p.evaluate(() => 1) && (await calls(p, "openUrl")).length >= 2 && (await calls(p, "copy"))[0].a[0] === "ciao" && (await calls(p, "saveFile"))[0].a.length === 3);
  await p.evaluate(() => openBackup());
  check("openBackup: openFile() chiamato senza argomenti", (await calls(p, "openFile")).length >= 1 && (await calls(p, "openFile"))[0].a.length === 0);
  const bk = JSON.stringify({ ...SEED, exportedAt: new Date().toISOString() });
  await p.evaluate((t) => window.onFileOpened(t), bk); await p.waitForTimeout(200);
  check("onFileOpened(backup valido): si apre il foglio 'Importa backup'", /Importa backup/.test(await p.locator("#sheet").innerText()));
  await p.evaluate(() => closeSheet());
  for (const bad of ["", "{", "null", "[]", '{"v":2}', '{"v":1,"subs":5}', '{"__proto__":{"x":1},"v":1,"subs":[]}']) {
    const r = await p.evaluate((t) => { try { window.onFileOpened(t); return "ok"; } catch (e) { return String(e); } }, bad); await p.evaluate(() => closeSheet && closeSheet());
    check(`onFileOpened(${JSON.stringify(bad).slice(0, 30)}) non lancia`, r === "ok", r);
  }
  check("onFileOpened: oggetto Object.prototype non inquinato", await p.evaluate(() => ({}).x === undefined));
  const pnn = await open(b, url, { mode: "ok", data: JSON.stringify(SEED), notif: false }, { time: T0 });
  await pnn.evaluate(() => { tab = "promemoria"; render(); });
  check("notifiche spente: voce 'Attiva le notifiche' nei Promemoria", /Attiva le notifiche/.test(await pnn.locator("#view").innerText()));
  await pnn.locator("text=Attiva le notifiche").dispatchEvent("click");
  check("tocco su 'Attiva le notifiche': requestNotifications()", (await calls(pnn, "requestNotifications")).length === 1);
  check("notificationsAllowed() senza argomenti", (await calls(pnn, "notificationsAllowed")).every((c) => c.a.length === 0));

  // 6. tema scuro dal sistema
  const pd = await open(b, url, { mode: "ok", night: true, data: JSON.stringify(BASE({ settings: { ...BASE().settings, mode: "sistema" } })) }, { time: T0 });
  check("modo 'sistema': isNightMode() decide il tema scuro (setBars lightBackground=false)", (await calls(pd, "setBars")).some((c) => c.a[2] === false));

  await closeAll(p.ctx);
  // 7. bridge che lancia eccezioni
  const pt = await open(b, url, { mode: "throw", data: JSON.stringify(SEED) }, { time: T0 });
  check("bridge che lancia sempre: l'app si avvia lo stesso (nessun errore JS non gestito)", pt.errors.length === 0, pt.errors);
  check("bridge che lancia: barra schede visibile", await pt.locator("#tabbar").isVisible());
  const tabs = ["Abbonamenti", "Statistiche", "Promemoria", "Impostazioni", "Questo mese"];
  for (const t of tabs) await pt.click(`#tabbar button:has-text("${t}")`, { timeout: 1500 }).catch(() => {});
  check("bridge che lancia: si può cambiare scheda", pt.errors.length === 0, pt.errors);
  const ptl = await open(b, url, { mode: "throw", data: JSON.stringify(BASE({ subs: [SUB], settings: { ...BASE().settings, lock: true, lockMode: "bio" } })) }, { time: T0 });
  check("bridge che lancia + blocco bio: nessun errore non gestito all'avvio", ptl.errors.length === 0, ptl.errors);
  const tr = await pt.evaluate(() => { const out = []; for (const f of [() => openUrl("https://wa.me/1"), () => copyText("x"), () => saveFile("a", "text/plain", "x"), () => openBackup()]) { try { f(); out.push("ok"); } catch (e) { out.push("throw"); } } return out; });
  console.log("INFO  con bridge che lancia, openUrl/copyText/saveFile/openBackup: " + tr.join(","));
  check("bridge che lancia: openUrl/copyText/saveFile/openBackup non sollevano eccezioni non gestite (JS non le avvolge in try)", tr.every((x) => x === "ok"), tr);

  console.log("INFO  stack errori con bridge che lancia: " + JSON.stringify([].concat(pt.stacks || [], ptl.stacks || []).slice(0, 4)));
  await closeAll();
  // 8. bridge assente / vuoto
  for (const mode of ["missing", "empty"]) {
    const pm = await open(b, url, { mode, data: null }, { time: T0 });
    check(`bridge ${mode}: nessun errore JS`, pm.errors.length === 0, pm.errors);
    check(`bridge ${mode}: l'app mostra l'interfaccia`, (await pm.locator("body").innerText()).length > 50);
    await closeAll();
  }
  // dati danneggiati dal bridge
  for (const bad of ["{rotto", "null", '{"v":2}', "[]"]) {
    const pb = await open(b, url, { mode: "ok", data: bad }, { time: T0 });
    check(`loadData() = ${bad}: l'app parte con dati vuoti`, pb.errors.length === 0, pb.errors);
    await closeAll();
  }
  await b.close(); s.close();
  console.log(`\n== bridge-contract: ${pass} PASS, ${fail} FAIL ==`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("ERRORE DI PROVA", e); process.exit(2); });
