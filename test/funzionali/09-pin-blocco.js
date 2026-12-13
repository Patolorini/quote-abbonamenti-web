const L = require("./lib.js");
const pad = async (page, scope, code) => { for (const c of code) await page.click(`${scope} button[aria-label="${c}"]`); await page.waitForTimeout(260); };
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
  L.eq("tentativi azzerati dopo lo sblocco", await pinStore(p), { f: 0, w: 0 });
  L.check("contenuto di nuovo raggiungibile", await p.evaluate(() => !document.getElementById("app").inert));

  // --- cambio codice richiede il codice attuale
  await L.tab(p, "Impostazioni"); await p.click("text=Cambia codice");
  L.eq("'Cambia codice' (appena sbloccato: richiesta conferma saltata o foglio)", await p.locator("#sheet").isVisible(), true);
  const title = await p.innerText("#shTitle");
  if (title === "Conferma") { await pad(p, "#shBody", "9999"); L.check("cambio codice: codice errato respinto", /Codice sbagliato/.test(await p.innerText("#shBody"))); await pad(p, "#shBody", "2580"); }
  await p.waitForFunction(() => document.getElementById("shTitle").textContent === "Codice d'accesso");
  await pad(p, "#shBody", "8642"); await pad(p, "#shBody", "8642"); await p.waitForSelector("#sheet", { state: "hidden" });
  L.check("codice cambiato", /Codice cambiato/.test(await p.innerText("#toast")));
  L.check("vecchio codice non vale più, nuovo sì", await p.evaluate(() => !checkPin("2580") && checkPin("8642")));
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
  await b.close(); srv.close(); L.summary("09 PIN e blocco");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
