// Prove: inserimento rapido nel foglio "Nuovo abbonamento" (pannelli "Scegli dal catalogo" e "Incolla una ricevuta").
// Uso: NODE_PATH=$(npm root -g) timeout 280 node test/funzionali/19-rapido.js     (axe: AXE_PATH=.../axe.min.js; senza, la prova axe e' saltata e lo dice)
"use strict";
const fs = require("fs");
const L = require("./lib.js");

const AXE = process.env.AXE_PATH || "";
const ORA = "2026-06-15T10:00:00+02:00"; // giugno: 30 giorni
const SPOTIFY = "Spotify Premium: CHF 22.95 ogni mese, addebito il 19";
const MARCATORE = "ZXQMARKER7731";

// i testi nuovi dell'inserimento rapido: nella sezione H si mettono in tedesco molto lungo per provare i 320 px (le traduzioni vere sono nella sezione H2)
const CHIAVI = ["Scegli dal catalogo", "Incolla una ricevuta", "‹ Indietro", "Indietro", "Cerca un servizio", "Nessun servizio trovato", "Incolla qui il testo della ricevuta", "Leggi", "Ho trovato:", "addebito il {0}", "Usa questi dati",
  "Il testo resta solo su questo telefono.", "Incolla prima il testo della ricevuta.", "Non ho trovato niente di utile: compila il modulo a mano.", "Importo in {0}: controlla", "Ciclo non trovato: ho messo Mese", "Importo non trovato", "Più importi: controlla quello giusto", "Nome non trovato"];

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const apri = (o = {}) => L.open(b, url, { seed: L.base(), time: ORA, viewport: { width: 390, height: 844 }, ...o });
  const nuovo = async (p) => { await L.tab(p, "Abbonamenti"); await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#shBody #fName"); };
  const modulo = (p) => p.evaluate(() => ({
    nome: document.getElementById("fName") && document.getElementById("fName").value,
    tipo: (document.querySelector(".cat.sel") || {}).dataset ? document.querySelector(".cat.sel").dataset.c : null,
    ciclo: (document.querySelector("#shBody .seg button.sel") || {}).textContent,
    costo: (document.querySelector('input[aria-label="Costo"]') || {}).value,
    inizio: (document.getElementById("fStart") || {}).value,
    rinnovo: (document.querySelector('select[aria-label="Mese del rinnovo"]') || {}).value,
    fuoco: document.activeElement.id || document.activeElement.getAttribute("aria-label") || document.activeElement.tagName,
    titolo: document.getElementById("shTitle").textContent,
    salva: { nascosto: document.getElementById("shSave").hidden, spento: document.getElementById("shSave").disabled },
    foglioAperto: !document.getElementById("sheet").hidden,
  }));
  const fuoco = (p) => p.evaluate(() => document.activeElement.id || document.activeElement.getAttribute("aria-label") || document.activeElement.tagName);
  const apriCat = async (p) => { await p.click("#rapidoCat"); await p.waitForSelector("#catCerca"); };
  const apriInc = async (p) => { await p.click("#rapidoIncolla"); await p.waitForSelector("#incollaTesto"); };
  const incolla = async (p, testo) => { await p.fill("#incollaTesto", testo); await p.click("#incollaLeggi"); await p.waitForSelector("#incollaEsito *"); };
  const esito = (p) => p.evaluate(() => { const c = document.getElementById("incollaEsito").cloneNode(true); c.querySelectorAll(".rapidi").forEach((e) => e.remove()); document.body.append(c); const t = c.innerText.replace(/\s+/g, " ").trim(); c.remove(); return t; });
  const dati = (p) => p.evaluate(() => localStorage.getItem("qa.data.v1") || "");
  const larg = (p) => p.evaluate(() => ({ doc: document.documentElement.scrollWidth - innerWidth, corpo: document.getElementById("shBody").scrollWidth - document.getElementById("shBody").clientWidth }));

  // =================================================================== A. i due pulsanti: solo per un nuovo abbonamento
  {
    const p = await apri({ seed: L.base({ subs: [L.sub({ id: "n1", name: "Netflix", total: 20 })] }) });
    await nuovo(p);
    const bt = await p.evaluate(() => ["rapidoCat", "rapidoIncolla"].map((id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return [e.tagName, e.classList.contains("btn"), e.textContent.trim(), r.height >= 40, r.width >= 40, e.getAttribute("type")]; }));
    L.eq("nuovo abbonamento: due pulsanti button.btn con nome, alti almeno 40 px", bt, [["BUTTON", true, "Scegli dal catalogo", true, true, "button"], ["BUTTON", true, "Incolla una ricevuta", true, true, "button"]]);
    L.check("i due pulsanti stanno in cima al modulo, prima del campo Nome", await p.evaluate(() => document.getElementById("rapidoIncolla").getBoundingClientRect().bottom <= document.getElementById("fName").getBoundingClientRect().top));
    L.check("il campo Nome ha ancora l'id fName e il Costo ha l'id fCost", await p.evaluate(() => !!document.getElementById("fName") && document.getElementById("fCost") === document.querySelector('input[aria-label="Costo"]')));
    await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" });
    await p.click("#view .row:has-text('Netflix')"); await p.waitForSelector("#shBody #fName");
    L.check("Modifica: i due pulsanti non ci sono", await p.evaluate(() => !document.getElementById("rapidoCat") && !document.getElementById("rapidoIncolla") && document.getElementById("shTitle").textContent === "Modifica"));
    L.check("nessun errore JS (pulsanti)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== A2. un foglio riaperto parte dall'alto, con i due pulsanti in vista
  {
    const p = await apri();
    await nuovo(p);
    const giu = await p.evaluate(() => { const c = document.getElementById("shBody"); c.scrollTop = c.scrollHeight; return c.scrollTop; });
    await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" });
    await nuovo(p); await p.waitForTimeout(350);
    const r = await p.evaluate(() => {
      const c = document.getElementById("shBody"), k = c.getBoundingClientRect();
      const inVista = (id) => { const e = document.getElementById(id).getBoundingClientRect(); return e.top >= k.top && e.bottom <= k.bottom; };
      return [c.scrollTop, inVista("rapidoCat"), inVista("rapidoIncolla")];
    });
    L.check("riaprire 'Nuovo abbonamento' dopo averlo scorso: parte dall'alto, con i due pulsanti visibili", giu > 100 && r[0] === 0 && r[1] && r[2], { scorsoPrima: giu, dopo: r });
    L.check("nessun errore JS (riapertura del foglio)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== B. catalogo
  {
    const p = await apri();
    await nuovo(p);
    await p.fill("#fName", "Mio"); // quello che c'era prima deve ritrovarsi tornando indietro
    await apriCat(p);
    const a = await p.evaluate(() => ({
      tipo: document.getElementById("catCerca").type, aria: document.getElementById("catCerca").getAttribute("aria-label"), fuoco: document.activeElement.id,
      titolo: document.getElementById("shTitle").textContent, salva: document.getElementById("shSave").hidden,
      fogli: document.querySelectorAll(".sheet").length, bodies: document.querySelectorAll("#shBody").length, dialoghi: document.querySelectorAll('[role="dialog"]:not([hidden])').length,
      modulo: !!document.getElementById("fName"), indietro: (document.getElementById("pannelloIndietro") || {}).textContent,
      teste: [...document.querySelectorAll("#catElenco .sechead")].map((e) => e.textContent), righe: document.querySelectorAll("#catElenco .voce").length, n: CATALOGO.length,
    }));
    L.eq("catalogo: apre nel foglio (un solo foglio, un solo body, nessuna finestra annidata), campo di ricerca type=search con nome, fuoco sulla ricerca",
      [a.tipo, a.aria, a.fuoco, a.fogli, a.bodies, a.dialoghi, a.modulo], ["search", "Cerca un servizio", "catCerca", 1, 1, 1, false]);
    L.eq("catalogo: titolo del foglio, 'Salva' nascosto, pulsante '‹ Indietro'", [a.titolo, a.salva, a.indietro], ["Scegli dal catalogo", true, "‹ Indietro"]);
    L.eq("catalogo: elenco raggruppato per tipo (nove intestazioni, nell'ordine dei tipi) con tutte le voci", [a.teste.length, a.teste[0], a.righe === a.n], [9, "Musica", true]);
    const r0 = await p.evaluate(() => { const v = document.querySelector("#catElenco .voce"); const r = v.getBoundingClientRect(); return { tag: v.tagName, h: r.height, tile: !!v.querySelector(".tile svg"), testo: v.innerText.replace(/\s+/g, " ").trim(), tipo: v.getAttribute("type") }; });
    L.check("catalogo: ogni voce e' un pulsante alto almeno 40 px con icona del tipo, nome e ciclo suggerito", r0.tag === "BUTTON" && r0.h >= 40 && r0.tile && r0.testo === "Spotify al mese" && r0.tipo === "button", r0);
    // ricerca
    L.eq("M3: la regione dell'esito esiste gia' prima della ricerca (role=status, vuota, fuori dall'elenco)", await p.evaluate(() => { const v = document.getElementById("catVuoto"); window.__vuoto = v; return v && [v.getAttribute("role"), v.textContent, !!v.closest("#catElenco")]; }), ["status", "", false]);
    await p.fill("#catCerca", "disney");
    L.eq("catalogo: cerca 'disney' -> prima Disney+ (e nessuna intestazione di tipo)", await p.evaluate(() => [document.querySelector("#catElenco .voce .grow > div").textContent, document.querySelectorAll("#catElenco .sechead").length]), ["Disney+", 0]);
    await p.fill("#catCerca", "celeste");
    L.eq("catalogo: cerca 'celeste' -> 'Nessun servizio trovato' e nessuna voce", await p.evaluate(() => [document.querySelectorAll("#catElenco .voce").length, (document.getElementById("catVuoto") || {}).textContent, window.__vuoto === document.getElementById("catVuoto")]), [0, "Nessun servizio trovato", true]);
    await p.fill("#catCerca", "tim");
    L.eq("catalogo: cerca 'tim' -> TIM davanti a Financial Times", await p.evaluate(() => { const n = [...document.querySelectorAll("#catElenco .voce .grow > div:first-child")].map((e) => e.textContent); return [n[0], n.indexOf("TIM") < n.indexOf("Financial Times")]; }), ["TIM", true]);
    await p.fill("#catCerca", "Disney Plus");
    L.eq("catalogo: 'Disney Plus' (sinonimo) trova Disney+", await p.evaluate(() => document.querySelector("#catElenco .voce .grow > div").textContent), "Disney+");
    await p.fill("#catCerca", "   ");
    L.check("catalogo: ricerca di soli spazi -> di nuovo l'elenco raggruppato", await p.evaluate(() => document.querySelectorAll("#catElenco .sechead").length === 9));
    L.check("M3: con dei risultati la regione resta la stessa, svuotata", await p.evaluate(() => !!window.__vuoto && window.__vuoto === document.getElementById("catVuoto") && window.__vuoto.textContent === ""));
    // indietro e Esc: il modulo e' come prima, il fuoco torna al pulsante che ha aperto il pannello
    await p.click("#pannelloIndietro");
    let m = await modulo(p);
    L.eq("catalogo: '‹ Indietro' -> modulo di prima (nome 'Mio'), titolo, Salva visibile, fuoco sul pulsante del catalogo, foglio ancora aperto", [m.nome, m.titolo, m.salva.nascosto, m.fuoco, m.foglioAperto], ["Mio", "Nuovo abbonamento", false, "rapidoCat", true]);
    await apriCat(p); await p.keyboard.press("Escape");
    m = await modulo(p);
    L.eq("catalogo: Esc chiude il pannello (non il foglio), fuoco sul pulsante del catalogo", [m.nome, m.titolo, m.fuoco, m.foglioAperto, await p.evaluate(() => !!document.getElementById("catCerca"))], ["Mio", "Nuovo abbonamento", "rapidoCat", true, false]);
    await p.keyboard.press("Escape"); // il modulo ha "Mio": il primo Esc avvisa soltanto (4.0.5)
    L.check("Esc dal modulo con modifiche non salvate: il foglio resta", await p.locator("#sheet").isVisible());
    await p.waitForTimeout(450); await p.keyboard.press("Escape"); await p.waitForSelector("#sheet", { state: "hidden" });
    L.check("il secondo Esc chiude il foglio", true);
    // scelta di Disney+: compila nome, tipo, ciclo; fuoco sul Costo; Salva richiede ancora il prezzo
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    L.eq("riaperto: modulo pulito (nome vuoto), nessun pannello", await p.evaluate(() => [document.getElementById("fName").value, !document.getElementById("catCerca"), document.getElementById("shTitle").textContent]), ["", true, "Nuovo abbonamento"]);
    await apriCat(p); await p.fill("#catCerca", "disney"); await p.click("#catElenco .voce >> nth=0");
    m = await modulo(p);
    L.eq("catalogo -> Disney+: nome, tipo Video, ciclo Mese, costo vuoto, fuoco sul Costo, Salva visibile ma spento", [m.nome, m.tipo, m.ciclo, m.costo, m.fuoco, m.titolo, m.salva], ["Disney+", "video", "Mese", "", "fCost", "Nuovo abbonamento", { nascosto: false, spento: true }]);
    L.eq("catalogo: ancora un solo foglio e il pannello e' sparito", await p.evaluate(() => [document.querySelectorAll(".sheet").length, !document.getElementById("catCerca"), !document.getElementById("pannelloIndietro")]), [1, true, true]);
    L.eq("niente salvato scegliendo dal catalogo", (await L.S(p)).subs.length, 0);
    await p.click("#shSave", { force: true }); await p.waitForTimeout(100);
    L.eq("'Salva' senza prezzo non salva (come oggi): foglio aperto, nessun abbonamento", [(await modulo(p)).foglioAperto, (await L.S(p)).subs.length], [true, 0]);
    await p.fill('input[aria-label="Costo"]', "13.90"); await p.fill("#fName", "La mia TV"); // il nome si puo' cambiare: il tipo scelto resta
    L.eq("dopo il Costo e un nome diverso: tipo resta Video, Salva acceso", await p.evaluate(() => [document.querySelector(".cat.sel").dataset.c, document.getElementById("shSave").disabled]), ["video", false]);
    await p.click("#shSave"); await p.waitForSelector("#sheet", { state: "hidden" });
    const s1 = (await L.S(p)).subs;
    L.eq("salvato: nome rinominato, tipo video, ciclo 1, totale 13.9", [s1.length, s1[0].name, s1[0].cat, s1[0].cycle, s1[0].total], [1, "La mia TV", "video", 1, 13.9]);
    // Microsoft 365: ciclo Anno + mese del rinnovo
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await apriCat(p); await p.fill("#catCerca", "microsoft"); await p.click("#catElenco .voce >> nth=0");
    m = await modulo(p);
    L.eq("catalogo -> Microsoft 365: ciclo Anno, mese del rinnovo = mese corrente (giugno), tipo software", [m.nome, m.ciclo, m.rinnovo, m.tipo, m.fuoco], ["Microsoft 365", "Anno", "6", "software", "fCost"]);
    await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" });
    L.eq("foglio chiuso senza salvare: nessun abbonamento in piu'", (await L.S(p)).subs.length, 1);
    // tastiera: Tab dalla ricerca arriva alla prima voce, Invio la sceglie
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await apriCat(p); await p.fill("#catCerca", "netflix"); await p.keyboard.press("Tab");
    L.check("tastiera: dalla ricerca Tab arriva alla prima voce (dentro il foglio)", await p.evaluate(() => document.activeElement.classList.contains("voce") && document.getElementById("sheet").contains(document.activeElement)));
    await p.keyboard.press("Enter");
    m = await modulo(p);
    L.eq("tastiera: Invio sulla voce la sceglie (Netflix, Video, fuoco sul Costo)", [m.nome, m.tipo, m.fuoco], ["Netflix", "video", "fCost"]);
    // doppio tocco rapido sul pulsante del catalogo: il secondo tocco cade sul pannello gia' aperto e non lo chiude ne' sceglie nulla
    await p.fill("#fName", ""); await p.click("#rapidoCat"); await p.waitForSelector("#catCerca");
    await p.click("#pannelloIndietro"); await p.waitForSelector("#rapidoCat");
    await p.dblclick("#rapidoCat"); await p.waitForTimeout(500);
    L.eq("doppio tocco su 'Scegli dal catalogo': il pannello resta aperto, nessuna voce scelta", await p.evaluate(() => [!!document.getElementById("catCerca"), document.getElementById("shTitle").textContent]), [true, "Scegli dal catalogo"]);
    // doppio tocco su una voce: sceglie una volta sola e il secondo tocco non cambia il modulo
    await p.waitForTimeout(100);
    await p.dblclick("#catElenco .voce >> nth=0", { position: { x: 20, y: 10 } }); await p.waitForTimeout(500);
    m = await modulo(p);
    L.eq("doppio tocco su una voce: modulo con la voce scelta (Spotify, Musica, Mese), nessun altro controllo toccato", [m.nome, m.tipo, m.ciclo, m.titolo], ["Spotify", "musica", "Mese", "Nuovo abbonamento"]);
    L.check("nessun errore JS (catalogo)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== C. incolla una ricevuta
  {
    const p = await apri();
    const log = []; p.on("console", (m) => log.push(m.text()));
    await nuovo(p);
    await apriInc(p);
    const a = await p.evaluate(() => { const t = document.getElementById("incollaTesto"); return { tag: t.tagName, aria: t.getAttribute("aria-label"), max: t.maxLength, fuoco: document.activeElement.id, titolo: document.getElementById("shTitle").textContent, salva: document.getElementById("shSave").hidden,
      nota: [...document.querySelectorAll("#shBody .secfoot")].map((e) => e.textContent), leggi: document.getElementById("incollaLeggi").textContent, h: document.getElementById("incollaLeggi").getBoundingClientRect().height, modulo: !!document.getElementById("fName"), fogli: document.querySelectorAll(".sheet").length, esito: document.getElementById("incollaEsito").children.length }; });
    L.eq("incolla: textarea con nome accessibile, maxlength 20000, fuoco sul campo, titolo, Salva nascosto, un solo foglio, riquadro vuoto", [a.tag, a.aria, a.max, a.fuoco, a.titolo, a.salva, a.modulo, a.fogli, a.esito], ["TEXTAREA", "Incolla qui il testo della ricevuta", 20000, "incollaTesto", "Incolla una ricevuta", true, false, 1, 0]);
    L.eq("M1: il campo di testo con il fuoco ha il contorno visibile", await p.evaluate(() => getComputedStyle(document.getElementById("incollaTesto")).outlineStyle), "solid");
    L.check("incolla: nota di privacy e pulsante 'Leggi' alto almeno 40 px", a.nota.includes("Il testo resta solo su questo telefono.") && a.leggi === "Leggi" && a.h >= 40, a);
    // testo vuoto e solo spazi: messaggio, nessun errore, nessun 'Usa'
    await p.click("#incollaLeggi");
    L.eq("incolla: testo vuoto -> messaggio e nessun pulsante 'Usa questi dati'", [await esito(p), await p.evaluate(() => !document.getElementById("incollaUsa"))], ["Incolla prima il testo della ricevuta.", true]);
    await p.fill("#incollaTesto", "   \n  \t "); await p.click("#incollaLeggi");
    L.eq("incolla: solo spazi -> lo stesso messaggio", await esito(p), "Incolla prima il testo della ricevuta.");
    // Spotify
    await incolla(p, SPOTIFY);
    L.eq("incolla Spotify: riquadro 'Ho trovato: Spotify · CHF 22.95 · al mese · addebito il 19', nessun avviso", await esito(p), "Ho trovato: Spotify · CHF 22.95 · al mese · addebito il 19");
    L.check("il riquadro dice di essere letto da un lettore di schermo (role=status) e 'Usa questi dati'/'Annulla' sono pulsanti alti almeno 40 px", await p.evaluate(() => { const u = document.getElementById("incollaUsa"), n = document.getElementById("incollaAnnulla"); return document.getElementById("incollaEsito").getAttribute("role") === "status" && u.tagName === "BUTTON" && n.tagName === "BUTTON" && u.getBoundingClientRect().height >= 40 && n.getBoundingClientRect().height >= 40 && u.textContent === "Usa questi dati" && n.textContent === "Annulla"; }));
    L.eq("niente di salvato prima di 'Usa': nessun abbonamento", (await L.S(p)).subs.length, 0);
    // modificare il testo dopo la lettura toglie il risultato (non si usano dati vecchi)
    await p.fill("#incollaTesto", SPOTIFY + " ");
    L.eq("incolla: dopo aver cambiato il testo il risultato sparisce", await p.evaluate(() => [document.getElementById("incollaEsito").children.length, !document.getElementById("incollaUsa")]), [0, true]);
    await p.click("#incollaLeggi"); await p.click("#incollaUsa");
    let m = await modulo(p);
    L.eq("Usa -> Spotify: nome, tipo Musica, ciclo Mese, costo 22.95, inizio = 19 del mese corrente, fuoco sul Costo", [m.nome, m.tipo, m.ciclo, m.costo, m.inizio, m.fuoco, m.titolo, m.salva.nascosto], ["Spotify", "musica", "Mese", "22.95", "2026-06-19", "fCost", "Nuovo abbonamento", false]);
    L.check("il giorno d'addebito mostrato nel modulo e' il 19", /19 di ogni mese/.test(await p.innerText("#shBody")), await p.innerText("#shBody"));
    await p.check("#swOwnRem");
    L.eq("promemoria: il giorno proposto e' il 19", await p.inputValue("#remDay"), "19");
    L.eq("niente salvato finche' non si preme Salva", [(await L.S(p)).subs.length, (await dati(p)).includes("Spotify")], [0, false]);
    await p.click("#shSave"); await p.waitForSelector("#sheet", { state: "hidden" });
    const s = (await L.S(p)).subs[0];
    L.eq("Salva: abbonamento Spotify, 22.95, giorno d'inizio 2026-06-19, addebito il 19", [s.name, s.cat, s.cycle, s.total, s.startDay, s.billingDay], ["Spotify", "musica", 1, 22.95, "2026-06-19", 19]);
    // euro: avviso e Costo vuoto
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await apriInc(p); await incolla(p, "Netflix EUR 15.90 al mese");
    L.eq("euro: 'Importo in EUR: controlla' fra i risultati, importo mostrato con la sua valuta", await esito(p), "Ho trovato: Netflix · EUR 15.90 · al mese Importo in EUR: controlla");
    await p.click("#incollaUsa"); m = await modulo(p);
    L.eq("euro: nome e tipo compilati, Costo VUOTO, inizio invariato (oggi), Salva spento", [m.nome, m.tipo, m.costo, m.inizio, m.salva.spento], ["Netflix", "video", "", "2026-06-15", true]);
    await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" });
    // ciclo non trovato, due importi, nome non trovato, importo non trovato, niente
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await apriInc(p);
    await incolla(p, "totale 12 euro");
    L.eq("avvisi: valuta, ciclo assunto, nome non trovato", await esito(p), "Ho trovato: EUR 12.00 Importo in EUR: controlla Ciclo non trovato: ho messo Mese Nome non trovato");
    await incolla(p, "Spotify\nTotale CHF 22.95\nIVA 7.7% CHF 1.64 inclusa");
    L.check("avvisi: importi diversi -> 'Più importi: controlla quello giusto'", /Più importi: controlla quello giusto/.test(await esito(p)), await esito(p));
    await incolla(p, "Ciao come stai");
    L.eq("niente di utile: messaggio e nessun pulsante 'Usa questi dati'", [await esito(p), await p.evaluate(() => !document.getElementById("incollaUsa"))], ["Non ho trovato niente di utile: compila il modulo a mano.", true]);
    // data: giorno inesistente -> inizio invariato; 31 in un mese di 30 giorni -> 30 (e promemoria al 1)
    await incolla(p, "Netflix CHF 13.90 al mese, addebito il 31 giugno");
    await p.click("#incollaUsa"); m = await modulo(p);
    L.eq("giorno non valido (31 giugno): l'inizio non cambia (oggi)", [m.nome, m.costo, m.inizio], ["Netflix", "13.90", "2026-06-15"]);
    await apriInc(p); await incolla(p, "Netflix CHF 13.90 al mese, addebito il 31 maggio");
    await p.click("#incollaUsa"); m = await modulo(p);
    L.eq("giorno 31 in un mese di 30 giorni: l'inizio e' il 30 (limitato al mese)", m.inizio, "2026-06-30");
    await p.check("#swOwnRem");
    L.eq("giorno 30: il promemoria proposto e' il 1 (regola 29-31)", await p.inputValue("#remDay"), "1");
    // ciclo lungo: mese del rinnovo = mese trovato
    await apriInc(p); await incolla(p, "Adobe Creative Cloud CHF 659.88 pro Jahr, nächste Abbuchung am 3. November");
    await p.click("#incollaUsa"); m = await modulo(p);
    L.eq("Adobe pro Jahr, 3. November: ciclo Anno, mese del rinnovo = novembre (11), inizio = 3 del mese corrente, costo 659.88", [m.nome, m.tipo, m.ciclo, m.rinnovo, m.inizio, m.costo], ["Adobe Creative Cloud", "software", "Anno", "11", "2026-06-03", "659.88"]);
    // Annulla: niente cambia, il testo viene dimenticato
    await p.fill("#fName", "Resta"); await apriInc(p); await incolla(p, "Spotify CHF 9.90 al mese " + MARCATORE);
    await p.click("#incollaAnnulla"); m = await modulo(p);
    L.eq("Annulla: modulo com'era (nome 'Resta'), fuoco sul pulsante 'Incolla una ricevuta'", [m.nome, m.fuoco, m.foglioAperto], ["Resta", "rapidoIncolla", true]);
    await apriInc(p);
    L.eq("riaprendo l'incolla il campo e' vuoto (il testo non e' rimasto)", await p.inputValue("#incollaTesto"), "");
    // Indietro ed Esc
    await p.fill("#incollaTesto", "Prova " + MARCATORE); await p.click("#pannelloIndietro"); m = await modulo(p);
    L.eq("incolla: '‹ Indietro' torna al modulo, fuoco sul pulsante dell'incolla", [m.nome, m.fuoco, m.titolo], ["Resta", "rapidoIncolla", "Nuovo abbonamento"]);
    await apriInc(p); await p.keyboard.press("Escape"); m = await modulo(p);
    L.eq("incolla: Esc chiude il pannello e non il foglio", [m.fuoco, m.foglioAperto, await p.evaluate(() => !document.getElementById("incollaTesto"))], ["rapidoIncolla", true, true]);
    // il testo non e' in nessun posto: ne' nei dati, ne' nel DOM fuori dal campo, ne' nei log
    await apriInc(p); await p.fill("#incollaTesto", "Spotify CHF 9.90 al mese " + MARCATORE); await p.click("#incollaLeggi");
    L.check("il testo incollato non e' nel salvataggio, ne' nel riquadro, ne' nei log, ne' nei toast", !(await dati(p)).includes(MARCATORE) && !(await esito(p)).includes(MARCATORE) && !log.some((x) => x.includes(MARCATORE)) && !(await p.innerText("#toast").catch(() => "")).includes(MARCATORE));
    L.check("il testo incollato vive solo nel campo di testo (nessun altro elemento lo contiene, ne' nello stato S)", await p.evaluate((mk) => [...document.querySelectorAll("body *")].filter((e) => e.tagName !== "TEXTAREA" && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes(mk))).length === 0 && !JSON.stringify(S).includes(mk), MARCATORE));
    // foglio chiuso con il pannello aperto e riaperto: tutto azzerato
    await p.evaluate(() => closeSheet()); await p.waitForSelector("#sheet", { state: "hidden" });
    L.eq("M1: chiuso il foglio, il testo incollato e il riquadro non restano nel DOM", await p.evaluate((mk) => [[...document.querySelectorAll("textarea")].filter((t) => t.value.includes(mk)).length, document.querySelectorAll("#incollaEsito *").length, document.body.textContent.includes(mk)], MARCATORE), [0, 0, false]);
    L.check("chiuso con l'incolla aperta: niente salvato, il testo non e' nei dati", !(await dati(p)).includes(MARCATORE) && (await L.S(p)).subs.length === 1);
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    L.eq("riaperto: modulo (nessun pannello), nome vuoto", await p.evaluate(() => [!!document.getElementById("fName"), document.getElementById("fName").value, !document.getElementById("incollaTesto"), document.getElementById("shSave").hidden]), [true, "", true, false]);
    await apriInc(p);
    L.eq("riaperto e di nuovo 'Incolla': campo vuoto, riquadro vuoto", await p.evaluate(() => [document.getElementById("incollaTesto").value, document.getElementById("incollaEsito").children.length]), ["", 0]);
    L.check("nessun errore JS (incolla)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== D. testi strani: HTML, enorme, CRLF, emoji, RTL
  {
    const p = await apri();
    await nuovo(p); await apriInc(p);
    await incolla(p, "<script>window.__x=1</script><img src=x onerror=\"window.__y=1\"><b>grassetto</b> Netflix CHF 13.90 al mese");
    L.eq("<script> e HTML incollati: non interpretati (nessuno script, nessuna immagine, nessun elemento <b> dentro il foglio)", await p.evaluate(() => [typeof window.__x, typeof window.__y, document.querySelectorAll("#shBody script, #shBody img, #shBody b").length]), ["undefined", "undefined", 0]);
    L.eq("HTML: il riquadro mostra comunque Netflix e l'importo", await esito(p), "Ho trovato: Netflix · CHF 13.90 · al mese");
    // nome non del catalogo con tag HTML nella riga Da:
    await incolla(p, "Da: Pizzeria <b>Roma</b> <img src=x onerror=window.__y=2> <info@pizza.ch>\nCHF 5.00 al mese");
    L.eq("nome con tag HTML nella riga 'Da:': mostrato come testo, nessun elemento creato", await p.evaluate(() => [typeof window.__y, document.querySelectorAll("#incollaEsito *:not(div):not(span):not(button)").length, document.getElementById("incollaEsito").querySelectorAll("img, b, script").length]), ["undefined", 0, 0]);
    await p.click("#incollaUsa"); const nm = await p.inputValue("#fName");
    L.check("il nome compilato e' testo (senza tag) e il campo non esegue nulla", !/[<>]/.test(nm) && (await p.evaluate(() => typeof window.__y)) === "undefined", nm);
    await apriInc(p);
    // enorme
    const enorme = "Spotify CHF 9.90 al mese. ".repeat(4000); // ~104000 caratteri
    const t0 = Date.now(); await incolla(p, enorme);
    L.check("100 000 caratteri: nessun blocco (letto in meno di 5 s), risultato mostrato", Date.now() - t0 < 5000 && /Ho trovato:/.test(await esito(p)), Date.now() - t0);
    await p.click("#incollaAnnulla");
    // CRLF, emoji, RTL
    await apriInc(p);
    await incolla(p, "Spotify\r\nCHF 9.90 al mese 🎵🎶 ‮abc‬ مرحبا");
    L.eq("CRLF + emoji + RTL: letto senza errori", await esito(p), "Ho trovato: Spotify · CHF 9.90 · al mese");
    L.check("nessun errore JS (testi strani)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== D2. Indietro di Android, "Annulla" in alto, tipo dei nomi fuori catalogo
  {
    const p = await apri();
    await nuovo(p); await p.fill("#fName", "Mio"); await p.fill('input[aria-label="Costo"]', "7");
    for (const [nome, aprire, campo, pulsante] of [["catalogo", apriCat, "catCerca", "rapidoCat"], ["incolla", apriInc, "incollaTesto", "rapidoIncolla"]]) {
      await aprire(p);
      const r = await p.evaluate(() => window.onBack()); await p.waitForTimeout(100);
      let m = await modulo(p);
      L.eq(`I1 ${nome}: Indietro di Android torna al modulo (gestito, foglio aperto, dati intatti)`, [r, m.foglioAperto, m.nome, Number(m.costo), m.fuoco, await p.evaluate((c) => !document.getElementById(c), campo)], [true, true, "Mio", 7, pulsante, true]);
      if (!m.foglioAperto) { await nuovo(p); await p.fill("#fName", "Mio"); await p.fill('input[aria-label="Costo"]', "7"); }
      await aprire(p); await p.click("#shCancel"); await p.waitForTimeout(100);
      m = await modulo(p);
      L.eq(`I2 ${nome}: 'Annulla' in alto torna al modulo (foglio aperto, dati intatti)`, [m.foglioAperto, m.nome, Number(m.costo), m.titolo], [true, "Mio", 7, "Nuovo abbonamento"]);
      if (!m.foglioAperto) { await nuovo(p); await p.fill("#fName", "Mio"); await p.fill('input[aria-label="Costo"]', "7"); }
    }
    const indietro = () => p.evaluate(() => [window.onBack(), document.getElementById("sheet").hidden]);
    L.eq("Indietro di Android dal modulo con modifiche: gestito, il foglio resta (4.0.5)", await indietro(), [true, false]);
    await p.waitForTimeout(450);
    L.eq("il secondo Indietro chiude il foglio", await indietro(), [true, true]);
    // I3: nome fuori catalogo
    const FUORI = "Da: Fitness Club Uster <info@club.ch>\nCHF 50 al mese";
    await nuovo(p); await apriInc(p); await incolla(p, FUORI); await p.click("#incollaUsa");
    let m = await modulo(p);
    L.eq("I3: nome fuori catalogo, tipo non ancora scelto: si indovina dal nome (fitness)", [m.nome, m.tipo], ["Fitness Club Uster", "fitness"]);
    await p.fill("#fName", "Netflix");
    L.eq("I3: il tipo non risulta scelto dall'utente: scrivendo il nome si aggiorna", (await modulo(p)).tipo, "video");
    await L.annulla(p); await nuovo(p); await p.click('.cat[data-c="musica"]'); await apriInc(p); await incolla(p, FUORI); await p.click("#incollaUsa");
    m = await modulo(p);
    L.eq("I3: nome fuori catalogo con il tipo gia' scelto: resta Musica", [m.nome, m.tipo], ["Fitness Club Uster", "musica"]);
    L.check("nessun errore JS (Indietro, Annulla, tipo)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== D3. ciclo assunto: non sovrascrive un ciclo gia' scelto
  {
    const p = await apri();
    const daCatalogo = async (nome) => { await apriCat(p); await p.fill("#catCerca", nome); await p.click("#catElenco .voce >> nth=0"); await p.waitForTimeout(400); };
    const leggiE = async (testo) => { await apriInc(p); await p.waitForTimeout(400); await incolla(p, testo); return esito(p); };
    const usa = async () => { await p.click("#incollaUsa"); await p.waitForTimeout(400); return modulo(p); };
    const chiudi = async () => { await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" }); await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName"); };
    await nuovo(p);
    await daCatalogo("microsoft"); await p.selectOption('select[aria-label="Mese del rinnovo"]', "11");
    let es = await leggiE("Totale CHF 99.00"), m = await usa();
    L.eq("I1: catalogo Microsoft 365, poi 'Totale CHF 99.00': resta Anno e il mese del rinnovo scelto, costo 99, nessun 'ho messo Mese'", [m.nome, m.ciclo, m.rinnovo, m.costo, /ho messo Mese/.test(es)], ["Microsoft 365", "Anno", "11", "99.00", false]);
    es = await leggiE("Totale CHF 9.00 al mese"); m = await usa();
    L.eq("I1: con la parola di ciclo vince il testo (Mese)", m.ciclo, "Mese");
    await chiudi(); await daCatalogo("microsoft"); es = await leggiE("Netflix CHF 13.90"); m = await usa();
    L.eq("I1: un altro servizio del catalogo nel testo porta il suo ciclo (Netflix, Mese)", [m.nome, m.ciclo, /ho messo Mese/.test(es)], ["Netflix", "Mese", true]);
    await chiudi(); await daCatalogo("generale"); es = await leggiE("Abbonamento generale FFS\nTotale CHF 3995\noppure CHF 340 al mese"); m = await usa();
    L.eq("I1: stesso servizio del catalogo con piu' importi (ciclo assunto): resta Anno", [m.nome, m.ciclo, /ho messo Mese/.test(es)], ["Abbonamento generale FFS", "Anno", false]);
    await chiudi(); await p.click('#shBody .seg button:has-text("3 mesi")'); es = await leggiE("Totale CHF 30.00"); m = await usa();
    L.eq("I1: ciclo scelto a mano (3 mesi): il ciclo assunto non lo cambia", [m.ciclo, m.costo, /ho messo Mese/.test(es)], ["3 mesi", "30.00", false]);
    await chiudi(); es = await leggiE("Mezza tariffa FFS CHF 190.-");
    L.eq("I1: modulo intatto, 'Mezza tariffa FFS CHF 190.-' -> all'anno nel riquadro", es, "Ho trovato: Mezza tariffa FFS · CHF 190.00 · all'anno");
    m = await usa(); L.eq("I1: ... e nel modulo Anno", [m.ciclo, m.costo], ["Anno", "190.00"]);
    es = await leggiE("Totale CHF 99.00"); m = await usa();
    L.eq("I1: ciclo venuto da una lettura precedente (non assunto): il ciclo assunto non lo riporta a Mese", m.ciclo, "Anno");
    await chiudi(); es = await leggiE("Totale CHF 30.00"); m = await usa();
    L.eq("I1: foglio riaperto, modulo intatto: resta Mese con l'avviso", [m.ciclo, /ho messo Mese/.test(es)], ["Mese", true]);
    L.check("nessun errore JS (ciclo assunto)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== E. il backup non cambia
  {
    const p = await apri();
    const esporta = async () => { const [dl] = await Promise.all([p.waitForEvent("download"), p.evaluate(() => exportBackup())]); return JSON.parse(fs.readFileSync(await dl.path(), "utf8")); };
    const prima = await esporta();
    await nuovo(p); await apriCat(p); await p.fill("#catCerca", "spotify"); await p.click("#catElenco .voce >> nth=0"); await p.fill('input[aria-label="Costo"]', "10"); await p.click("#shSave"); await p.waitForSelector("#sheet", { state: "hidden" });
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await apriInc(p); await incolla(p, "Netflix CHF 13.90 al mese, addebito il 12 novembre"); await p.click("#incollaUsa"); await p.click("#shSave"); await p.waitForSelector("#sheet", { state: "hidden" });
    await p.click('button[aria-label="Nuovo abbonamento"]'); await p.waitForSelector("#fName");
    await p.fill("#fName", "Manuale"); await p.fill('input[aria-label="Costo"]', "10"); await p.click("#shSave"); await p.waitForSelector("#sheet", { state: "hidden" });
    const dopo = await esporta();
    const chiavi = (o) => Object.keys(o).sort();
    L.eq("backup: stesse chiavi di primo livello e di impostazioni di prima (nessun campo nuovo)", [chiavi(dopo), chiavi(dopo.settings).filter((k) => k !== "lastBackup")], [chiavi(prima), chiavi(prima.settings).filter((k) => k !== "lastBackup")]);
    const [a, bb, c] = dopo.subs;
    L.eq("backup: un abbonamento dal catalogo, uno dall'incolla e uno scritto a mano hanno le stesse chiavi", [chiavi(a), chiavi(bb)], [chiavi(c), chiavi(c)]);
    L.check("nessun errore JS (backup)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== F. nomi accessibili, bersagli, Tab nel foglio, riduzione del movimento
  {
    const p = await apri({ ctxOpts: { reducedMotion: "reduce" } });
    await nuovo(p);
    const verifica = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => {
      const nome = (e.getAttribute("aria-label") || (e.labels && e.labels[0] && e.labels[0].textContent) || e.textContent || e.placeholder || "").trim();
      const r = e.getBoundingClientRect(); return !nome || r.height < 40 || r.width < 40 ? [e.tagName, e.id || e.className, nome, Math.round(r.width), Math.round(r.height)] : null;
    }).filter(Boolean), sel);
    L.eq("modulo: ogni pulsante e campo ha un nome (i due nuovi pulsanti sono alti e larghi almeno 40 px)", (await verifica("#rapidoCat, #rapidoIncolla")), []);
    await apriCat(p);
    L.eq("catalogo: pulsanti e campo di ricerca hanno nome e misure >= 40 px", await verifica("#shBody button, #shBody input"), []);
    await p.fill("#catCerca", "a");
    L.eq("catalogo con ricerca: voci con nome e misure >= 40 px", await verifica("#shBody button, #shBody input"), []);
    await p.click("#pannelloIndietro"); await apriInc(p); await incolla(p, "Netflix EUR 15.90 al mese");
    L.eq("incolla: pulsanti e campo di testo hanno nome e misure >= 40 px", (await verifica("#shBody button")).concat(await p.evaluate(() => { const t = document.getElementById("incollaTesto"); return t.getAttribute("aria-label") && t.getBoundingClientRect().height >= 40 ? [] : ["textarea"]; })), []);
    // Tab resta nel foglio e gira
    const giro = [];
    for (let i = 0; i < 8; i++) { await p.keyboard.press("Tab"); giro.push(await p.evaluate(() => document.getElementById("sheet").contains(document.activeElement))); }
    L.check("Tab dentro il pannello 'Incolla' non esce dal foglio", giro.every(Boolean), giro);
    // riduzione del movimento: i nuovi elementi non animano
    await p.click("#pannelloIndietro"); await apriCat(p);
    L.check("con 'Riduci movimento' i nuovi elementi non hanno animazioni ne' transizioni", await p.evaluate(() => [...document.querySelectorAll("#catElenco .voce, #pannelloIndietro, #catCerca, #catElenco .sechead")].every((e) => { const c = getComputedStyle(e); return c.animationName === "none" && /^0s(, 0s)*$/.test(c.transitionDuration); })));
    L.check("nessun errore JS (accessibilita')", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== G. cambio lingua con un pannello aperto
  {
    const p = await apri();
    await nuovo(p); await apriInc(p); await p.fill("#incollaTesto", "Spotify CHF 9.90 al mese " + MARCATORE); await p.click("#incollaLeggi");
    await p.evaluate(() => { S.settings.lang = "de"; setLang("de"); window.dispatchEvent(new Event("resize")); });
    await p.waitForTimeout(300);
    L.eq("cambio lingua con l'incolla aperta: pannello aperto, testo incollato e riquadro intatti", await p.evaluate(() => [!!document.getElementById("incollaTesto"), document.getElementById("incollaTesto").value.includes("ZXQMARKER7731"), !!document.getElementById("incollaUsa")]), [true, true, true]);
    await p.click("#incollaUsa"); await p.waitForTimeout(100);
    L.check("dopo il cambio lingua 'Usa' compila lo stesso il modulo (Spotify)", (await modulo(p)).nome === "Spotify");
    await L.annulla(p); await p.waitForSelector("#sheet", { state: "hidden" });
    L.check("chiuso il foglio la lingua scelta si applica (tedesco) e niente del testo resta", await p.evaluate(() => document.documentElement.lang === "de") && !(await dati(p)).includes(MARCATORE));
    L.check("nessun errore JS (lingua)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== H. 320 px con testi tedeschi lunghissimi
  {
    const p = await apri({ viewport: { width: 320, height: 640 } });
    await p.evaluate((chiavi) => { for (const k of chiavi) I18N.de[k] = "Donaudampfschifffahrtsgesellschaft " + k; S.settings.lang = "de"; setLang("de"); }, CHIAVI);
    await p.waitForTimeout(200);
    await p.evaluate(() => { tab = "abbonamenti"; render(); editSub(null); }); await p.waitForSelector("#shBody #fName");
    let w = await larg(p); L.check("modulo con i due pulsanti: nessun overflow orizzontale", w.doc <= 0 && w.corpo <= 0, w);
    L.check("pulsanti del modulo: alti almeno 40 px anche con il testo lungo", await p.evaluate(() => ["rapidoCat", "rapidoIncolla"].every((id) => document.getElementById(id).getBoundingClientRect().height >= 40)));
    await apriCat(p); w = await larg(p); L.check("catalogo: nessun overflow orizzontale (320 px)", w.doc <= 0 && w.corpo <= 0, w);
    await p.fill("#catCerca", "celeste"); w = await larg(p); L.check("catalogo vuoto: nessun overflow orizzontale", w.doc <= 0 && w.corpo <= 0, w);
    await p.click("#pannelloIndietro"); await apriInc(p);
    await incolla(p, "Da: Donaudampfschifffahrtsgesellschaftskapitaenspatent <x@y.ch>\nEUR 5.00 pro Jahr, nächste Abbuchung am 3. November");
    w = await larg(p); L.check("incolla con nome lunghissimo e avvisi: nessun overflow orizzontale", w.doc <= 0 && w.corpo <= 0, w);
    L.check("incolla: i pulsanti restano alti almeno 40 px e dentro lo schermo", await p.evaluate(() => ["incollaLeggi", "incollaUsa", "incollaAnnulla", "pannelloIndietro"].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.height >= 40 && r.left >= 0 && r.right <= innerWidth + 0.5; })));
    L.check("nessun errore JS (320 px)", p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== H2. 320 px con le traduzioni vere (en, de, fr, es)
  for (const lingua of ["en", "de", "fr", "es"]) {
    const p = await apri({ viewport: { width: 320, height: 640 } });
    await p.evaluate((l) => { S.settings.lang = l; setLang(l); tab = "abbonamenti"; render(); editSub(null); }, lingua);
    await p.waitForSelector("#shBody #fName"); await p.waitForTimeout(150);
    const tr = await p.evaluate((chiavi) => ({ uguali: chiavi.filter((k) => T(k, "X") === k.replace("{0}", "X")), t: Object.fromEntries(chiavi.map((k) => [k, T(k, "{0}")])) }), CHIAVI);
    L.eq(`[${lingua}] ogni testo nuovo ha una traduzione diversa dall'italiano`, tr.uguali, []);
    const t = tr.t, con = (k, v) => t[k].replace("{0}", v);
    const tagliati = () => p.evaluate(() => [...document.querySelectorAll("#sheet .bar2 *, #shBody *")].filter((e) => e.getClientRects().length && !e.closest(".scorri, svg, select, textarea, input, .cats") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.tagName}.${e.className} "${e.textContent.slice(0, 50)}" ${e.scrollWidth}>${e.clientWidth}`));
    const controlla = async (dove) => { const w = await larg(p); L.check(`[${lingua}] ${dove}: nessun overflow orizzontale (320 px)`, w.doc <= 0 && w.corpo <= 0, w); L.eq(`[${lingua}] ${dove}: nessun testo tagliato`, await tagliati(), []); };
    L.eq(`[${lingua}] riaprendo il modulo i due pulsanti sono tradotti`, await p.evaluate(() => ["rapidoCat", "rapidoIncolla"].map((id) => document.getElementById(id).textContent)), [t["Scegli dal catalogo"], t["Incolla una ricevuta"]]);
    await controlla("modulo");
    await apriCat(p); await p.waitForTimeout(150);
    L.eq(`[${lingua}] catalogo: titolo, indietro, ricerca e tipi tradotti; il nome del servizio no`, await p.evaluate(() => [$("shTitle").textContent, $("pannelloIndietro").textContent, $("pannelloIndietro").getAttribute("aria-label"), $("catCerca").placeholder, document.querySelector("#catElenco .sechead").textContent === catName("musica"), document.querySelector("#catElenco .voce .grow > div").textContent]),
      [t["Scegli dal catalogo"], t["‹ Indietro"], t["Indietro"], t["Cerca un servizio"], true, "Spotify"]);
    await controlla("catalogo");
    await p.fill("#catCerca", "celeste");
    L.eq(`[${lingua}] catalogo vuoto tradotto`, await p.evaluate(() => $("catVuoto").textContent), t["Nessun servizio trovato"]);
    await p.click("#pannelloIndietro"); await apriInc(p); await p.waitForTimeout(400);
    await controlla("incolla (vuoto)");
    await incolla(p, "Spotify\nTotale EUR 12.90\nExtra EUR 5.00\naddebito il 19");
    const es1 = await esito(p);
    L.check(`[${lingua}] risultato e avvisi tradotti, nome del servizio invariato`, [t["Ho trovato:"].replace(/\s+/g, " "), "Spotify", "EUR 12.90", con("addebito il {0}", 19), con("Importo in {0}: controlla", "EUR"), t["Ciclo non trovato: ho messo Mese"], t["Più importi: controlla quello giusto"]].every((x) => es1.includes(x.replace(/\s+/g, " "))), es1);
    await controlla("incolla (risultato con avvisi)");
    await p.fill("#incollaTesto", "xx 12"); await p.click("#incollaLeggi"); await p.waitForTimeout(150);
    const es2 = await esito(p);
    L.eq(`[${lingua}] niente di utile: solo la frase tradotta, senza avvisi`, es2, t["Non ho trovato niente di utile: compila il modulo a mano."].replace(/\s+/g, " "));
    await controlla("incolla (niente di utile)");
    L.check(`[${lingua}] nessun errore JS (traduzioni vere)`, p.errors.length === 0, p.errors);
    await p.ctx.close();
  }

  // =================================================================== I. axe e contrasti sulle schermate nuove
  {
    const A = require("../robustezza/a11y-lib.js");
    const haAxe = AXE && fs.existsSync(AXE);
    if (!haAxe) console.log("SKIP  axe non trovato (imposta AXE_PATH=.../axe.min.js): provo solo il contrasto reale");
    for (const [tema, mode] of [["predefinito", "chiaro"], ["predefinito", "scuro"], ["sakura", "chiaro"], ["stelle", "scuro"]]) {
      const d = L.base(); d.settings.theme = tema; d.settings.mode = mode;
      const p = await apri({ seed: d, colorScheme: mode === "scuro" ? "dark" : "light", viewport: { width: 390, height: 1500 } });
      await nuovo(p);
      for (const [nome, vai] of [["Nuovo abbonamento con i due pulsanti", async () => {}], ["Catalogo (elenco per tipo)", async () => { await apriCat(p); }], ["Catalogo (ricerca)", async () => { await p.fill("#catCerca", "apple"); }],
        ["Incolla (vuoto)", async () => { await p.click("#pannelloIndietro"); await apriInc(p); }], ["Incolla (risultato con avvisi)", async () => { await incolla(p, "Da: Pizzeria Roma <info@pizza.ch>\nEUR 12.00 al mese, addebito il 19 novembre"); }]]) {
        await vai(); await p.waitForTimeout(250);
        if (haAxe) { process.env.AXE_PATH = AXE; const ax = await A.runAxe(p); L.check(`axe: ${nome} [${tema}/${mode}]`, ax.violations.length === 0, ax.violations.map((v) => `${v.id}x${v.nodes}: ${v.ex[0] || ""}`).join(" || ")); }
        const c = await A.contrastAudit(p);
        L.check(`contrasto reale: ${nome} [${tema}/${mode}]`, c.bad.length === 0, `${c.bad.length}/${c.total}: ` + c.bad.slice(0, 4).map((x) => `"${x.text}" ${x.ratio}:1<${x.need}`).join(" | "));
      }
      L.check(`nessun errore JS (axe ${tema}/${mode})`, p.errors.length === 0, p.errors);
      await p.ctx.close();
    }
  }

  await b.close(); srv.close(); L.summary("19 inserimento rapido: catalogo e incolla nel foglio");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
