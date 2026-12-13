// Blocco con codice: bypass, tentativi, orologio, privacy cover, fogli aperti, race, hash.
const { check, info, teorico, open, baseData, withPin, hashPin, main } = require("./lib");

const vis = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, hidden);
const unlocking = (page) => page.evaluate(() => { const L = document.getElementById("lock"); return L.hidden || L.classList.contains("success") || L.classList.contains("opening"); });
const lockShown = (page) => page.evaluate(() => { const L = document.getElementById("lock"); return !L.hidden && getComputedStyle(L).display !== "none"; });
async function typePin(page, pin) { for (const d of pin) await page.evaluate((d) => [...document.querySelectorAll("#lockPin .pad button")].find((b) => b.textContent === d).click(), d); await page.waitForTimeout(800); }
const err = (page) => page.evaluate(() => document.getElementById("lockErr").hidden ? "" : document.getElementById("lockErr").textContent);

main(async (browser, base) => {
  // --- 1. all'avvio il blocco c'è e copre/isola l'app
  {
    const { ctx, page } = await open(browser, base, { data: withPin("2580") });
    check("blocco visibile all'avvio", await lockShown(page));
    const s = await page.evaluate(() => ({ inert: document.getElementById("app").inert, aria: document.getElementById("app").getAttribute("aria-hidden"), top: document.elementFromPoint(200, 400).closest("#lock") !== null }));
    check("l'app sotto il blocco è inert/nascosta ai lettori e il punto centrale è coperto dal blocco", s.inert && s.aria === "true" && s.top, JSON.stringify(s));
    // tastiera: Tab ripetuto non porta il focus nell'app
    let escaped = false;
    for (let i = 0; i < 30; i++) { await page.keyboard.press("Tab"); const inLock = await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || !!a.closest("#lock"); }); if (!inLock) escaped = true; }
    check("Tab/Invio non fanno uscire il focus dal blocco", !escaped);
    // tasto Indietro di Android (window.onBack) e Esc non sbloccano
    await page.evaluate(() => { for (let i = 0; i < 5; i++) window.onBack && window.onBack(); }); await page.keyboard.press("Escape"); await page.keyboard.press("Enter");
    check("Indietro/Esc/Invio non sbloccano", await lockShown(page));
    // cliccare sul blocco non lo toglie (listener 'go' esiste solo in modalità senza blocco)
    await page.mouse.click(200, 150); await page.mouse.click(200, 400); await page.waitForTimeout(3000);
    check("clic sul blocco per 3 s non lo toglie (la schermata 'entra da sola' vale solo senza blocco)", await lockShown(page));
    // ricarica
    await page.reload(); await page.waitForTimeout(300);
    check("dopo ricarica il blocco c'è ancora", await lockShown(page));
    // history
    await page.goBack().catch(() => {}); await page.waitForTimeout(200);
    const backUrl = page.url();
    await page.goto(base + "index.html"); await page.waitForTimeout(300);
    check("pulsante Indietro del browser non mostra l'app sbloccata (l'app non usa history: torna alla pagina precedente)", backUrl.startsWith("about:") && await lockShown(page), backUrl);
    // parametri URL / hash
    for (const q of ["?demo=1", "?unlock=1", "#settings", "?lock=0", "?debug"]) { await page.goto(base + "index.html" + q); await page.waitForTimeout(250); if (!(await lockShown(page))) check("URL " + q + " non disattiva il blocco", false); }
    check("parametri URL (?demo, ?unlock, #hash, ?lock=0, ?debug) non disattivano il blocco", await lockShown(page));
    await ctx.close();
  }
  // --- 2. PIN giusto sblocca, sbagliato no; attesa dopo 5 errori
  {
    const { ctx, page } = await open(browser, base, { data: withPin("2580") });
    await typePin(page, "1111");
    check("PIN sbagliato resta bloccato con messaggio", (await lockShown(page)) && /sbagliato/i.test(await err(page)), await err(page));
    for (const p of ["1112", "1113", "1114", "1115"]) await typePin(page, p);
    check("al 5° errore compare l'attesa", /aspetta/.test(await err(page)), await err(page));
    await typePin(page, "2580");
    check("durante l'attesa anche il PIN GIUSTO è rifiutato", (await lockShown(page)) && /aspetta/.test(await err(page)), await err(page));
    const st1 = await page.evaluate(() => localStorage.getItem("qa.pin.v1"));
    await page.reload(); await page.waitForTimeout(300); await typePin(page, "2580");
    check("l'attesa sopravvive alla ricarica della pagina", (await lockShown(page)) && /aspetta/.test(await err(page)), st1);
    // nuova scheda dello stesso browser (stesso localStorage)
    const p2 = await ctx.newPage(); await p2.goto(base + "index.html"); await p2.waitForTimeout(300); await typePin(p2, "2580");
    check("l'attesa vale anche aprendo una seconda scheda", (await lockShown(p2)) && /aspetta/.test(await err(p2)));
    // orologio avanzato di 1 ora: l'attesa sparisce (W8)
    const p3 = await ctx.newPage();
    await p3.addInitScript(() => { const off = 3600e3, R = Date.now; Date.now = () => R() + off; });
    await p3.goto(base + "index.html"); await p3.waitForTimeout(300); await typePin(p3, "2580");
    const bypass = await unlocking(p3);
    check("cambiare l'ora di sistema (+1 h) NON azzera l'attesa dei tentativi", !bypass, bypass ? "con l'orologio avanti di 1 h il PIN giusto e' stato accettato durante l'attesa (serve poter cambiare data/ora del telefono)" : "");
    await ctx.close();
  }
  // --- 2b. con l'orologio avanzato si possono fare molti piu' tentativi?
  {
    const { ctx, page } = await open(browser, base, { data: withPin("2580") });
    await page.evaluate(() => { window.__off = 0; const R = Date.now; Date.now = () => R() + window.__off; });
    let tried = 0;
    for (let round = 0; round < 6; round++) {
      for (let k = 0; k < 5; k++) { await typePin(page, String(1000 + tried).slice(-4)); tried++; }
      await page.evaluate(() => { window.__off += 3600e3; });
    }
    const fails = await page.evaluate(() => JSON.parse(localStorage.getItem("qa.pin.v1")).f);
    info("con +1 h di orologio dopo ogni blocco, 30 tentativi consecutivi senza aspettare", `contatore f=${fails}, blocco ancora attivo: ${await lockShown(page)}`);
    await ctx.close();
  }
  // --- 3. manomissione di qa.pin.v1 e qa.data.v1
  for (const [nome, v] of [["azzerato ({})", "{}"], ["spazzatura", "not json"], ["f negativo", '{"f":-999,"w":0}'], ["w = 1e999 (infinito)", '{"f":5,"w":1e999}'], ["tipi sbagliati", '{"f":"a","w":[]}']]) {
    const { ctx, page, errors } = await open(browser, base, { data: withPin("2580"), pin: v });
    await typePin(page, "2580");
    const unlocked = !(await lockShown(page)) || (await page.waitForTimeout(1200), !(await lockShown(page)));
    info(`qa.pin.v1 ${nome}`, `PIN giusto ${unlocked ? "accettato" : "RIFIUTATO (blocco permanente fino a cancellazione dati)"}; errori JS: ${errors.length}`);
    check(`qa.pin.v1 manomesso (${nome}): nessun errore JS`, !errors.length, errors.join("|"));
    await ctx.close();
  }
  {
    // chi puo' scrivere in localStorage puo' togliere il blocco (non e' cifratura)
    const d = withPin("2580"); d.settings.lockMode = "nessuno"; d.settings.lock = false;
    const { ctx, page } = await open(browser, base, { data: d });
    const shown = await lockShown(page);
    info("qa.data.v1 con lockMode='nessuno' (serve accesso allo storage del browser/app)", shown ? "il blocco resta" : "il blocco NON compare: il PIN non e' una protezione se si puo' scrivere nello storage (vedi nota nel rapporto)");
    await ctx.close();
  }
  for (const [nome, raw] of [["JSON rotto", "{bad"], ["null", "null"], ["array", "[]"], ["stringa", '"x"'], ["v=2 (futura)", '{"v":2,"subs":[{"name":"X"}]}'], ["vuoto", ""]]) {
    const { ctx, page, errors } = await open(browser, base, { rawData: raw });
    await page.waitForTimeout(3300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const ok1 = await page.evaluate(() => document.getElementById("view").innerText.length > 20);
    check(`qa.data.v1 ${nome}: l'app si apre senza errori`, ok1 && !errors.length, errors.join("|"));
    // la prima azione sovrascrive i dati originali?
    await page.evaluate(() => { S.settings.sign = "x"; save(); });
    const now = await page.evaluate(() => localStorage.getItem("qa.data.v1"));
    const keptCopy = await page.evaluate(() => Object.keys(localStorage).some((k) => k !== "qa.data.v1" && k !== "qa.pin.v1" && /qa\./.test(k)));
    if (raw === '{"v":2,"subs":[{"name":"X"}]}' || raw === "{bad") check(`qa.data.v1 ${nome}: dopo il primo salvataggio i dati illeggibili/di versione futura restano recuperabili (copia di sicurezza)`, now === raw || keptCopy, "sovrascritti con dati vuoti, nessuna copia");
    await ctx.close();
  }
  // --- 4. fogli aperti, privacy cover, grace "quiet"
  {
    const { ctx, page } = await open(browser, base, { data: (() => { const d = withPin("2580"); return d; })() });
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    check("sblocco con il PIN giusto", !(await lockShown(page)));
    // privacy cover quando va in background
    await vis(page, true);
    const cover = await page.evaluate(() => ({ cls: document.documentElement.classList.contains("privacy"), app: getComputedStyle(document.getElementById("app")).visibility, sheet: getComputedStyle(document.getElementById("sheet")).visibility, toast: getComputedStyle(document.getElementById("toast")).visibility, tut: getComputedStyle(document.getElementById("tut")).visibility }));
    check("copertura privacy: in background app/fogli/toast/tutorial sono nascosti", cover.cls && [cover.app, cover.sheet, cover.toast, cover.tut].every((v) => v === "hidden"), JSON.stringify(cover));
    await vis(page, false); await page.waitForTimeout(100);
    check("tornando in primo piano (lockDelay=Subito) il blocco ricompare", await lockShown(page));
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    // foglio aperto
    await page.evaluate(() => { document.querySelectorAll("#tabbar button")[1].click(); document.querySelector('button[aria-label="Nuovo abbonamento"]').click(); });
    await vis(page, true); await vis(page, false); await page.waitForTimeout(100);
    const sh = await page.evaluate(() => ({ lock: !document.getElementById("lock").hidden, sheetInert: document.getElementById("sheet").inert }));
    check("con un foglio aperto il blocco ricompare e il foglio e' inert (fix W-3/W-5)", sh.lock && sh.sheetInert, JSON.stringify(sh));
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    // race: ritorno nell'app entro 1 s dallo sblocco
    await vis(page, true); await vis(page, false); await page.waitForTimeout(100);
    await typePin(page, "2580");            // sblocca (timer di chiusura ~1 s)
    await vis(page, true); await vis(page, false);   // esce e rientra subito
    const during = await lockShown(page);
    await page.waitForTimeout(1500);
    const after = await lockShown(page);
    check("uscire e rientrare entro 1 s dallo sblocco ripresenta il blocco (race di openLock)", after, `subito dopo il rientro: ${during ? "visibile" : "nascosto"}; dopo 1,5 s: ${after ? "visibile" : "NASCOSTO -> app aperta senza codice"}`);
    await ctx.close();
  }
  {
    // grace "quiet": file picker annullato (il focus torna alla pagina senza che sia mai andata in background), poi home e ritorno entro 60 s
    const { ctx, page } = await open(browser, base, { data: withPin("2580") });
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    await page.evaluate(() => { quiet(); });               // come dopo aver aperto il selettore file
    await page.evaluate(() => { window.dispatchEvent(new Event("focus")); }); // selettore annullato: la finestra torna attiva
    await page.waitForTimeout(900);
    await vis(page, true); await vis(page, false); await page.waitForTimeout(150);
    const shown = await lockShown(page);
    check("dopo aver aperto (e annullato) il selettore file, uscire dall'app e rientrare entro 60 s chiede comunque il codice", shown, shown ? "" : "grace di 60 s: rientrando non viene chiesto il codice");
    // selettore davvero usato (la pagina va in background mentre si sceglie il file): al ritorno NON chiede il codice (comportamento voluto)
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    await page.evaluate(() => { quiet(); });
    await vis(page, true); await page.waitForTimeout(300); await vis(page, false); await page.waitForTimeout(150);
    check("selettore file davvero aperto (pagina in background): al ritorno non richiede il codice", !(await lockShown(page)));
    await ctx.close();
  }
  // --- 5. importazione di un backup non puo' cambiare/togliere il codice; l'esportazione non contiene il codice
  {
    const { ctx, page } = await open(browser, base, { data: withPin("2580") });
    await typePin(page, "2580"); await page.waitForTimeout(1300);
    await page.evaluate(() => document.querySelectorAll("#tabbar button")[4].click());
    const evil = baseData(); Object.assign(evil.settings, { lockMode: "nessuno", lock: false, pinHash: "", pinSalt: "", webauthnId: "AAAA", lockDelay: 300 });
    const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Importa backup/.test(r.textContent)).click())]);
    await fc.setFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(evil)) });
    await page.waitForTimeout(250); await page.evaluate(() => document.getElementById("shSave").click()); await page.waitForTimeout(250);
    const st = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("qa.data.v1")).settings; return { lockMode: s.lockMode, pin: !!s.pinHash, delay: s.lockDelay, wa: s.webauthnId }; });
    check("un backup altrui non puo' togliere/cambiare il codice ne' il ritardo di blocco", st.lockMode === "pin" && st.pin && st.delay === 0 && !st.wa, JSON.stringify(st));
    const dl = await Promise.all([page.waitForEvent("download"), page.evaluate(() => [...document.querySelectorAll("#view .row.tap")].find((r) => /Esporta backup/.test(r.textContent)).click())]);
    const txt = require("fs").readFileSync(await dl[0].path(), "utf8");
    check("il file di backup esportato non contiene hash/sale del codice", !/pinHash|pinSalt|webauthnId/.test(txt), (txt.match(/pin\w+/g) || []).join(","));
    await ctx.close();
  }
  // --- 6. forza dell'hash del codice (attacco offline sull'hash letto da storage/backup Android)
  {
    // un codice nel formato vecchio deve passare a p2$ al primo sblocco; poi si misura il costo di un tentativo
    const { ctx, page } = await open(browser, base, { data: withPin("7391") });
    await typePin(page, "7391"); await page.waitForTimeout(1500);
    const st = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("qa.data.v1")).settings; return { h: s.pinHash, salt: s.pinSalt }; });
    const [pre, iter, hash] = String(st.h).split("$");
    check("il codice (vecchio formato) dopo lo sblocco e' salvato come p2$ con almeno 150000 giri", pre === "p2" && +iter >= 150000 && !!hash, String(st.h).slice(0, 24));
    const crypto = require("crypto"), salt = Buffer.from(st.salt, "base64");
    check("il valore salvato e' davvero PBKDF2-SHA256 del codice con quel sale", crypto.pbkdf2Sync("7391", salt, +iter, 32, "sha256").toString("base64") === hash);
    const t0 = process.hrtime.bigint(); for (let i = 0; i < 5; i++) crypto.pbkdf2Sync(String(1000 + i), salt, +iter, 32, "sha256");
    const per = Number(process.hrtime.bigint() - t0) / 5 / 1e6;
    // Con 4 cifre (10.000 codici) l'attacco resta possibile: dal vecchio 5,4 s si passa a minuti. Una soglia di 1 ora richiederebbe ~1,5 milioni di giri (> 1 s su un telefono): non e' un'aspettativa realistica per un codice di 4 cifre senza chiave hardware.
    check("hash del PIN a 4 cifre: ricerca esaustiva offline impiega piu' di 5 minuti (era 5,4 s)", per * 10000 / 1000 > 300, `${per.toFixed(1)} ms per tentativo -> ${(per * 10).toFixed(0)} s per i 10.000 codici con UNA CPU`);
    info("stima per un PIN a 6 cifre (1.000.000 codici)", `${(per * 1e6 / 1000 / 3600).toFixed(1)} ore con una sola CPU`);
    await ctx.close();
  }
});
