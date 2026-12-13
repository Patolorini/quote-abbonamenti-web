const L = require("./lib.js");
const pad = async (page, scope, code) => { for (const c of code) await page.click(`${scope} button[aria-label="${c}"]`); await page.waitForTimeout(700); };
const pinStore = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("qa.pin.v1") || "null"));
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.base({ subs: [L.sub({ members: [{ name: "Marco", share: 10 }] })] }) });
  await L.tab(p, "Impostazioni");
  L.check("Accesso: 'Nessuno' selezionato di default", (await p.locator('#lockSeg button.sel').innerText()) === "Nessuno");
  L.check("Accesso: 'Impronta' disattivata (browser senza WebAuthn)", await p.locator('#lockSeg button[data-mode="bio"]').isDisabled());
  await p.click('#lockSeg button[data-mode="pin"]');
  L.eq("foglio 'Codice d'accesso'", await p.innerText("#shTitle"), "Codice d'accesso");
  L.check("Salva nascosto nel foglio codice", await p.locator("#shSave").isHidden());
  await pad(p, "#shBody", "1234"); L.check("1234 rifiutato (troppo facile)", /Troppo facile/.test(await p.innerText("#shBody")));
  await pad(p, "#shBody", "7777"); L.check("7777 rifiutato (cifre uguali)", /Troppo facile/.test(await p.innerText("#shBody")));
  await pad(p, "#shBody", "2580"); L.check("2580 accettato: chiede di ripetere", /Ripeti il codice/.test(await p.innerText("#shBody")));
  await pad(p, "#shBody", "2581"); L.check("ripetizione diversa: 'I codici non coincidono'", /non coincidono/.test(await p.innerText("#shBody")) && /Scegli un codice/.test(await p.innerText("#shBody")));
  await pad(p, "#shBody", "2580"); await pad(p, "#shBody", "2580");
  await p.waitForSelector("#sheet", { state: "hidden" });
  let st = await L.S(p);
  L.eq("codice attivato: lockMode=pin", [st.settings.lockMode, st.settings.lock], ["pin", true]);
  L.check("pinHash presente, sale presente, il codice non è in chiaro", st.settings.pinHash.length > 8 && st.settings.pinSalt.length > 4 && !JSON.stringify(st).includes('"2580"') && !st.settings.pinHash.includes("2580"));
  L.check("nuovo codice salvato nel formato p2$ (PBKDF2, almeno 150000 giri, sale casuale)", /^p2\$\d+\$[A-Za-z0-9+/=]{40,}$/.test(st.settings.pinHash) && +st.settings.pinHash.split("$")[1] >= 150000 && st.settings.pinSalt.length >= 20, st.settings.pinHash);
  L.check("toast 'Codice attivato'", /Codice attivato/.test(await p.innerText("#toast")));
  // gli stessi due codici NON producono lo stesso hash (sale)
  const hh = await p.evaluate(() => [hashPin("2580", "a"), hashPin("2580", "b"), hashPin("2580", "a")]);
  L.check("hash con sale: diverso per sali diversi, deterministico", hh[0] !== hh[1] && hh[0] === hh[2]);
  // il backup non contiene il blocco
  const ex = await p.evaluate(() => JSON.stringify({ ...S, settings: withoutLock(S.settings) }));
  L.check("backup senza pinHash", !/pinHash|pinSalt/.test(ex));

  // --- schermata di blocco
  await p.reload();
  await p.waitForSelector("#lock:not([hidden])");
  L.check("riapertura: tastierino codice visibile, nessun pulsante Entra", (await p.locator("#lockPin").isVisible()) && (await p.locator("#unlockBtn").isHidden()));
  L.check("contenuto sotto il blocco non raggiungibile (inert)", await p.evaluate(() => document.getElementById("app").inert === true));
  await pad(p, "#lockPin", "0000"); L.check("codice errato: messaggio", /Codice sbagliato/.test(await p.innerText("#lockErr")));
  L.eq("tentativi persistiti (1)", (await pinStore(p)).f, 1);
  await p.reload(); await p.waitForSelector("#lock:not([hidden])");
  L.eq("tentativi sopravvivono al ricarico", (await pinStore(p)).f, 1);
  for (let i = 0; i < 3; i++) await pad(p, "#lockPin", "1357");
  L.eq("4 errori: ancora 'Codice sbagliato', nessuna attesa", [(await pinStore(p)).f, (await pinStore(p)).w, await p.innerText("#lockErr")], [4, 0, "Codice sbagliato"]);
  await pad(p, "#lockPin", "1357");
  L.check("5° errore: attesa di 30 secondi", /aspetta 30 secondi/.test(await p.innerText("#lockErr")) && (await pinStore(p)).w > 0, await p.innerText("#lockErr"));
  await pad(p, "#lockPin", "2580");
  L.check("durante l'attesa anche il codice giusto è rifiutato", /Troppi tentativi/.test(await p.innerText("#lockErr")) && (await p.locator("#lock").isVisible()));
  await p.reload(); await p.waitForSelector("#lock:not([hidden])"); await pad(p, "#lockPin", "2580");
  L.check("l'attesa sopravvive al ricarico della pagina", /Troppi tentativi/.test(await p.innerText("#lockErr")) && (await p.locator("#lock").isVisible()));
  await p.clock.fastForward(31000); await pad(p, "#lockPin", "1357");
  L.check("dopo 31 s: tentativo valido ma sbagliato -> 'Codice sbagliato' (6° errore)", /Codice sbagliato/.test(await p.innerText("#lockErr")), await p.innerText("#lockErr"));
  for (let i = 0; i < 4; i++) await pad(p, "#lockPin", "1357");
  L.check("10° errore: attesa 1 minuto", /aspetta 1 minuto/.test(await p.innerText("#lockErr")), await p.innerText("#lockErr"));
  await p.clock.fastForward(61000);
  for (let i = 0; i < 5; i++) await pad(p, "#lockPin", "1357");
  L.check("15° errore: attesa 5 minuti", /aspetta 5 minuti/.test(await p.innerText("#lockErr")), await p.innerText("#lockErr"));
  await p.clock.fastForward(301000);
  for (let i = 0; i < 5; i++) await pad(p, "#lockPin", "1357");
  L.check("20° errore: attesa 15 minuti", /aspetta 15 minuti/.test(await p.innerText("#lockErr")), await p.innerText("#lockErr"));
  await p.clock.fastForward(901000);
  for (let i = 0; i < 5; i++) await pad(p, "#lockPin", "1357");
  L.check("25° errore: resta 15 minuti (tetto)", /aspetta 15 minuti/.test(await p.innerText("#lockErr")), await p.innerText("#lockErr"));
  await p.clock.fastForward(901000);
  await pad(p, "#lockPin", "2580");
  await p.waitForSelector("#lock", { state: "hidden", timeout: 4000 });
  L.check("codice giusto dopo l'attesa: sblocca", true);
  { const ps = await pinStore(p); L.eq("tentativi azzerati dopo lo sblocco", [ps.f, ps.w], [0, 0]); }
  L.check("contenuto di nuovo raggiungibile", await p.evaluate(() => !document.getElementById("app").inert));

  // --- cambio codice richiede il codice attuale
  await L.tab(p, "Impostazioni"); await p.click("text=Cambia codice");
  L.eq("'Cambia codice' (appena sbloccato: richiesta conferma saltata o foglio)", await p.locator("#sheet").isVisible(), true);
  const title = await p.innerText("#shTitle");
  if (title === "Conferma") { await pad(p, "#shBody", "9999"); L.check("cambio codice: codice errato respinto", /Codice sbagliato/.test(await p.innerText("#shBody"))); await pad(p, "#shBody", "2580"); }
  await p.waitForFunction(() => document.getElementById("shTitle").textContent === "Codice d'accesso");
  await pad(p, "#shBody", "8642"); await pad(p, "#shBody", "8642"); await p.waitForSelector("#sheet", { state: "hidden" });
  L.check("codice cambiato", /Codice cambiato/.test(await p.innerText("#toast")));
  L.check("vecchio codice non vale più, nuovo sì", await p.evaluate(async () => !(await checkPin("2580")) && (await checkPin("8642"))));
  // --- ritardo del blocco al ritorno nell'app
  await p.click('#view .seg button:text-is("1 min")'); L.eq("lockDelay=60", (await L.S(p)).settings.lockDelay, 60);
  const hide = (v) => p.evaluate((v) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await hide(true); L.check("app in background: copertura privacy attiva", await p.evaluate(() => document.documentElement.classList.contains("privacy")));
  await p.clock.fastForward(30000); await hide(false);
  L.check("ritorno dopo 30 s (< 1 min): niente blocco", await p.locator("#lock").isHidden());
  await hide(true); await p.clock.fastForward(61000); await hide(false);
  L.check("ritorno dopo 61 s: blocco richiesto", await p.locator("#lock").isVisible());
  L.check("copertura privacy rimossa al ritorno", await p.evaluate(() => !document.documentElement.classList.contains("privacy")));
  await pad(p, "#lockPin", "8642"); await p.waitForSelector("#lock", { state: "hidden" });
  // delay 'Subito'
  await p.click('#view .seg button:text-is("Subito")'); await hide(true); await hide(false);
  L.check("'Subito': blocco al ritorno immediato", await p.locator("#lock").isVisible()); await pad(p, "#lockPin", "8642"); await p.waitForSelector("#lock", { state: "hidden" });
  // --- disattivazione: richiede il codice
  await L.tab(p, "Impostazioni"); await p.click('#lockSeg button[data-mode="nessuno"]');
  const t2 = await p.innerText("#shTitle");
  if (t2 === "Conferma") await pad(p, "#shBody", "8642");
  await p.waitForFunction(() => document.getElementById("sheet").hidden);
  st = await L.S(p); L.eq("accesso disattivato", st.settings.lockMode, "nessuno");
  L.check("dopo disattivazione: riapertura mostra 'Entra' automatico", await (async () => { await p.reload(); await p.waitForSelector("#lock:not([hidden])"); return (await p.locator("#unlockBtn").innerText()) === "Entra"; })());
  L.check("nessun errore in console", p.errors.length === 0, p.errors);
  // --- migrazione: un codice nel formato vecchio deve continuare a funzionare e passare a p2$ al primo sblocco riuscito
  {
    const q = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.withOldPin("3071"), enter: false });
    await q.waitForSelector("#lock:not([hidden])");
    const before = (await L.S(q)).settings;
    L.check("vecchio codice: all'inizio ha il formato vecchio (senza p2$)", !before.pinHash.startsWith("p2$"), before.pinHash);
    await pad(q, "#lockPin", "0000"); L.check("vecchio codice: un codice sbagliato è respinto e non migra", /Codice sbagliato/.test(await q.innerText("#lockErr")) && !(await L.S(q)).settings.pinHash.startsWith("p2$"));
    await pad(q, "#lockPin", "3071");
    await q.waitForSelector("#lock", { state: "hidden", timeout: 4000 });
    L.check("vecchio codice: sblocca ancora", true);
    const after = (await L.S(q)).settings;
    L.check("vecchio codice: dopo lo sblocco è salvato come p2$ con un sale nuovo", after.pinHash.startsWith("p2$") && after.pinSalt !== before.pinSalt, after.pinHash.slice(0, 20));
    await q.reload(); await q.waitForSelector("#lock:not([hidden])");
    await pad(q, "#lockPin", "0000"); L.check("codice migrato: uno sbagliato è respinto", /Codice sbagliato/.test(await q.innerText("#lockErr")));
    await pad(q, "#lockPin", "3071"); await q.waitForSelector("#lock", { state: "hidden", timeout: 4000 });
    L.check("codice migrato: sblocca anche dopo il riavvio", true);
    L.check("migrazione: il backup esportato non contiene il codice", await q.evaluate(() => !/pinHash|pinSalt|p2\$/.test(JSON.stringify({ ...S, settings: withoutLock(S.settings) }))));
    L.check("migrazione: nessun errore in console", q.errors.length === 0, q.errors);
  }
  // --- orologio portato indietro: l'attesa riparte, non si salta
  {
    const q = await L.open(b, url, { time: "2026-06-15T10:00:00", seed: L.withOldPin("3071"), enter: false });
    await q.waitForSelector("#lock:not([hidden])");
    for (let i = 0; i < 5; i++) await pad(q, "#lockPin", "0000");
    const s1 = await pinStore(q);
    L.check("5 errori: attesa di 30 s impostata", s1.f === 5 && s1.w > s1.t, s1);
    await q.clock.fastForward(3600 * 1000); // l'ora avanza di 1 h: attesa finita (non rilevabile)
    await pad(q, "#lockPin", "0000"); // un tentativo (sbagliato) a ora avanzata: ricorda l'ora vista
    await q.clock.setSystemTime(new Date("2026-06-15T10:05:00")); // poi l'orologio torna indietro di quasi 1 h
    await pad(q, "#lockPin", "3071");
    const s2 = await pinStore(q);
    L.check("orologio indietro: il codice giusto NON entra durante l'attesa ripartita", await q.locator("#lock").isVisible() && /Troppi tentativi/.test(await q.innerText("#lockErr")), [s2, await q.innerText("#lockErr")]);
    L.check("orologio indietro: la nuova attesa parte da ora (circa 30 s o più)", s2.w >= s1.w && s2.w - Date.parse("2026-06-15T10:05:00+02:00") >= 25000, s2);
    L.check("orologio indietro: nessun errore in console", q.errors.length === 0, q.errors);
  }
  await b.close(); srv.close(); L.summary("09 PIN e blocco");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
