const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const seed = L.base({ subs: [L.sub({ id: "n", name: "Netflix", total: 20, members: [{ name: "Marco", share: 10 }, { name: "Giulia", share: 5 }], createdAt: D(2026, 5, 1) }), L.sub({ id: "s", name: "Spotify", total: 15, members: [{ name: "Marco", share: 5 }], createdAt: D(2026, 5, 1) })], settings: { ...L.base().settings, twint: "079 111 22 33", sign: "Piero" } });
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed });
  // --- normalizzazione numeri
  const norm = await p.evaluate(() => ["079 123 45 67", "+41 79 123 45 67", "0041 79 123 45 67", "+41 (0) 79 123 45 67", "079-123-45-67", "0791234567", "41791234567", "+39 333 1234567", "0039 333 1234567", "044 123 45 67", "+1 (555) 123-4567", "123", "+41 79", "", "tel. 079 123 45 67", "(0)79 123 45 67", "333 1234567", "  +41791234567  ", "+41.79.123.45.67", "0041791234567", "079 123 45 67 / 078 999 88 77"].map((x) => [x, intlDigits(x)]));
  const exp = { "079 123 45 67": "41791234567", "+41 79 123 45 67": "41791234567", "0041 79 123 45 67": "41791234567", "+41 (0) 79 123 45 67": "41791234567", "079-123-45-67": "41791234567", "0791234567": "41791234567", "41791234567": "41791234567", "+39 333 1234567": "393331234567", "0039 333 1234567": "393331234567", "044 123 45 67": "41441234567", "+1 (555) 123-4567": "15551234567", "123": "", "+41 79": "", "": "", "tel. 079 123 45 67": "41791234567", "  +41791234567  ": "41791234567", "+41.79.123.45.67": "41791234567", "0041791234567": "41791234567" };
  for (const [i, o] of norm) if (i in exp) L.eq(`numero "${i}" -> ${exp[i] || "(vuoto)"}`, o, exp[i]);
  for (const [i, o] of norm) if (["(0)79 123 45 67", "333 1234567", "079 123 45 67 / 078 999 88 77"].includes(i)) console.log(`INFO  numero "${i}" -> "${o}"`);
  const edge = Object.fromEntries(norm);
  L.check("due numeri nello stesso campo non producono un numero unico errato (max 15 cifre E.164)", edge["079 123 45 67 / 078 999 88 77"].length <= 15, edge["079 123 45 67 / 078 999 88 77"]);

  // --- salvataggio numero dalla riga 'Numero'
  const inp = p.locator('input[id="ph-marco"]');
  await inp.fill("079 123 45 67"); await inp.dispatchEvent("change");
  L.eq("numero salvato in contacts (chiave minuscola)", (await L.S(p)).contacts, { marco: "079 123 45 67" });
  L.check("dopo il salvataggio la riga 'Numero' sparisce dalla scheda", (await p.locator('input[id="ph-marco"]').count()) === 0);
  L.check("toast 'Numero salvato'", /Numero salvato/.test(await p.innerText("#toast")));
  // --- messaggio
  const msg = await p.evaluate(() => { const pe = peopleFor(2026, 5).find((x) => x.key === "marco"); return messageFor(pe, pe.items, 2026, 5, []); });
  const lines = msg.split("\n");
  L.eq("messaggio riga 1", lines[0], "Ciao Marco! Quote abbonamenti di giugno 2026:");
  L.check("messaggio contiene le due voci con importi", lines.includes("• Netflix: CHF 10.00") && lines.includes("• Spotify: CHF 5.00"), lines);
  L.check("messaggio: Totale CHF 15.00", lines.includes("Totale: CHF 15.00."));
  L.check("messaggio: scadenza 'Era da pagare entro il 1° giugno'", lines.includes("Era da pagare entro il 1° giugno."), lines);
  L.check("messaggio: con valore 'dove ricevere i soldi' e firma", lines.includes("Puoi mandarmeli qui: 079 111 22 33. Grazie!") && lines[lines.length - 1] === "Piero" && !/twint/i.test(msg), lines.slice(-3));
  const msgEmpty = await p.evaluate(() => { const o = S.settings.twint; S.settings.twint = "   "; const pe = peopleFor(2026, 5).find((x) => x.key === "marco"); const r = messageFor(pe, pe.items, 2026, 5, []); S.settings.twint = o; return r; });
  L.check("messaggio: campo vuoto -> 'quando riesci'", msgEmpty.split("\n").includes("Puoi mandarmeli quando riesci? Grazie!") && !/twint/i.test(msgEmpty), msgEmpty.split("\n").slice(-2));
  // --- link WhatsApp/SMS: ponte Android finto e window.open finto
  await p.evaluate(() => { window.__urls = []; window.open = (u) => { window.__urls.push(u); }; });
  const mk = (btn) => p.evaluate((i) => document.querySelectorAll(".acts .act")[i].click(), btn);
  // la scheda Giulia viene prima (ordine alfabetico), Marco è la seconda
  const idx = await p.evaluate(() => [...document.querySelectorAll(".sechead .nm")].map((x) => x.textContent));
  const mi = idx.indexOf("Marco");
  await p.evaluate((i) => document.querySelectorAll(".acts")[i].children[0].click(), mi);
  const urls = await p.evaluate(() => window.__urls);
  L.check("WhatsApp: https://wa.me/41791234567?text=...", urls[0] && urls[0].startsWith("https://wa.me/41791234567?text="), urls);
  L.check("WhatsApp: testo codificato correttamente", urls[0] && decodeURIComponent(urls[0].split("?text=")[1]) === msg, urls[0]);
  // Copia
  await p.evaluate((i) => document.querySelectorAll(".acts")[i].children[2].click(), mi); await p.waitForTimeout(150);
  L.eq("Copia: messaggio negli appunti", await p.evaluate(() => navigator.clipboard.readText()), msg);
  // senza numero: wa.me/?text= (nessun numero)
  const g = await p.evaluate(() => { const pe = peopleFor(2026, 5).find((x) => x.key === "giulia"); return `https://wa.me/${intlDigits("")}?text=` + encodeURIComponent(messageFor(pe, pe.items, 2026, 5)).slice(0, 5); });
  L.check("senza numero il link è wa.me/?text= (scelta contatto)", g.startsWith("https://wa.me/?text="), g);
  // iPhone: sms:...&body=
  const ctx = await b.newContext({ locale: "it-CH", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" });
  const ip = await ctx.newPage(); await ip.goto(url); L.eq("iPhone: separatore SMS '&body='", await ip.evaluate(() => IS_IOS), true); await ctx.close();

  // --- ponte Android: link passano da A.openUrl
  const ctx2 = await b.newContext({ locale: "it-CH", viewport: { width: 390, height: 844 }, timezoneId: "Europe/Zurich" });
  const ap = await ctx2.newPage(); const aerr = []; ap.on("pageerror", (e) => aerr.push(e.message));
  await ap.addInitScript((s) => {
    const store = { data: JSON.stringify(s) }; window.__calls = [];
    window.Android = { loadData: () => store.data, saveData: (j) => { store.data = j; window.__calls.push(["saveData"]); }, openUrl: (u) => window.__calls.push(["openUrl", u]), copy: (t) => window.__calls.push(["copy", t]), saveFile: (n, m, c) => window.__calls.push(["saveFile", n, m, c]),
      scheduleAll: (j) => window.__calls.push(["scheduleAll", j]), setPrivacy: () => {}, vibrate: () => {}, notificationsAllowed: () => true, requestNotifications: () => {}, takePending: () => "[]", isNightMode: () => false, setBars: () => {}, hasLock: () => false };
  }, seed);
  await ap.clock.install({ time: new Date("2026-06-15T10:00:00") }); await ap.goto(url); await L.enter(ap);
  await ap.evaluate((i) => document.querySelectorAll(".acts")[0].children[0].click());
  await ap.evaluate(() => document.querySelectorAll(".acts")[0].children[1].click());
  await ap.evaluate(() => document.querySelectorAll(".acts")[0].children[2].click());
  const calls = await ap.evaluate(() => window.__calls);
  L.check("Android: WhatsApp passa da A.openUrl", calls.some((c) => c[0] === "openUrl" && c[1].startsWith("https://wa.me/")), calls.map((c) => c[0]));
  L.check("Android: SMS passa da A.openUrl (sms:)", calls.some((c) => c[0] === "openUrl" && c[1].startsWith("sms:") && c[1].includes("?body=")));
  L.check("Android: Copia passa da A.copy", calls.some((c) => c[0] === "copy"));
  // schedule di notifiche con un promemoria
  await ap.evaluate(() => { S.reminders.push({ id: "r", day: 20, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 5, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 0, 1).toISOString(), label: "", all: true, subs: [], on: true }); save(); });
  await ap.waitForTimeout(700);
  const sch = await ap.evaluate(() => JSON.parse(window.__calls.filter((c) => c[0] === "scheduleAll").pop()[1]));
  L.check("Android: scheduleAll con notifiche future ordinate", sch.length >= 3 && sch.every((x, i) => i === 0 || sch[i - 1].at <= x.at) && sch.every((x) => x.at > Date.now() - 1e3 * 60 * 60 * 24 * 365 * 10), sch.length);
  L.check("Android: titolo 'Da incassare: CHF 20.00' per il 20 giugno", sch.some((x) => /Da incassare: CHF 20\.00/.test(x.title)), sch.map((x) => x.title));
  L.check("Android: azioni 'ha pagato' e 'Hanno pagato tutti'", sch[0].actions.length === 3 && /ha pagato/.test(sch[0].actions[0].title) && sch[0].actions[2].title === "Hanno pagato tutti", sch[0].actions);
  // pagamenti arrivati dalla notifica
  await ap.evaluate(() => { window.Android.takePending = () => JSON.stringify([{ s: "n", m: "2026-06", p: "marco", a: 10, at: Date.now() }]); applyPending(); });
  L.check("pagamento dalla notifica segnato", (await ap.evaluate(() => !!S.payments["2026-06"]["n|marco"])));
  L.check("Android: nessun errore JS", aerr.length === 0, aerr);
  await ctx2.close();
  L.check("nessun errore in console (web)", p.errors.length === 0, p.errors);
  await b.close(); srv.close(); L.summary("05 messaggi e numeri");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
