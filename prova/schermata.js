/* Schermata di prova del lettore di ricevute: la pagina prova/ del sito e l'APK "Remabo prova" (android/prova-lettore). Mai nell'app vera.
 * Serve a capire sul telefono vero se il lettore legge bene e in quanto tempo: scegli un file, guarda cosa ha trovato, rispondi Sì o No.
 * Usa window.leggiRicevuta (sul sito: prova/ricevuta.js, copia di quello di index.html; nell'APK: index.html senza avviare l'app)
 * e window.Lettore (ocr/lettore.js). Sul sito l'origine è la stessa dell'app vera: qui si legge e si scrive SOLO la chiave CHIAVE,
 * niente dell'app, niente service worker. File e testo letto restano in memoria: nel conteggio ci sono solo numeri. */
(function () {
  "use strict";
  const ponte = window.Android || null; // c'è solo nell'APK; sul sito si usa localStorage
  const CHIAVE = "remabo.prova.web.v1";
  const vuoto = () => ({ prove: [], falliti: 0, annullati: 0 });
  const memoria = {
    leggi() {
      try { const t = ponte ? ponte.loadData() : localStorage.getItem(CHIAVE); const d = t ? JSON.parse(t) : null; return d && Array.isArray(d.prove) ? { ...vuoto(), ...d } : vuoto(); }
      catch (e) { return vuoto(); }
    },
    scrivi(d) { try { const t = JSON.stringify(d); if (ponte) ponte.saveData(t); else localStorage.setItem(CHIAVE, t); } catch (e) { mostraGuasto("Non riesco a salvare il conteggio: " + e.message); } },
  };
  let dati = memoria.leggi();

  // ---------------------------------------------------------------- pagina (in una "shadow root": nell'APK lo stile dell'app non c'entra)
  const ospite = document.createElement("div");
  ospite.id = "prova";
  if (ponte) { // sotto c'è index.html: si nasconde e la prova gli sta sopra
    document.body.style.display = "none";
    ospite.style.cssText = "position:fixed;inset:0;overflow:auto;z-index:2147483647;background:#f2f5f4";
    document.documentElement.appendChild(ospite);
  } else { // pagina del sito: scorre come una pagina qualunque
    ospite.style.cssText = "display:block;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.body.textContent = "";
    document.body.appendChild(ospite);
  }
  const radice = ospite.attachShadow({ mode: "open" });
  radice.innerHTML = `<style>
    * { box-sizing: border-box; margin: 0; padding: 0 }
    main { font: 18px/1.45 system-ui, sans-serif; color: #14201e; max-width: 34rem; margin: 0 auto; padding: 20px 16px 48px; text-align: left }
    h1 { font-size: 1.5rem } h2 { font-size: 1.15rem; margin-bottom: 8px }
    p { margin-top: 8px } .piccolo { font-size: .85rem; color: #4a5a57 }
    a { display: inline-block; min-height: 44px; line-height: 44px; color: #0b5248; font-weight: 600 }
    .scheda { background: #fff; border-radius: 16px; padding: 16px; margin-top: 16px; box-shadow: 0 1px 4px #0002 }
    button { display: block; width: 100%; min-height: 56px; margin-top: 12px; border: 0; border-radius: 14px; background: #0b7163; color: #fff; font: 600 1.1rem system-ui, sans-serif; padding: 12px; cursor: pointer }
    button.chiaro { background: #e1eeeb; color: #0b5248 }
    button.no { background: #a3302a }
    button.sottile { min-height: 44px; font-size: .95rem }
    button:focus-visible { outline: 3px solid #14201e; outline-offset: 2px }
    .due { display: flex; gap: 12px } .due button { flex: 1 }
    table { width: 100%; border-collapse: collapse; margin-top: 8px } th, td { text-align: left; padding: 9px 0; border-top: 1px solid #dde5e3; vertical-align: top; font-weight: normal }
    th { color: #4a5a57; width: 38% } td { font-weight: 600; overflow-wrap: anywhere } td.manca { color: #8a5200 }
    .avviso { background: #fff1d6; color: #5c3b00; border-radius: 12px; padding: 12px; margin-top: 12px; font-weight: 600 }
    .barra { height: 14px; background: #dde5e3; border-radius: 7px; overflow: hidden; margin-top: 12px } .barra i { display: block; height: 100%; width: 0; background: #0b7163 }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; font: .85rem/1.4 ui-monospace, monospace; background: #f2f5f4; border-radius: 10px; padding: 10px; margin-top: 12px; user-select: text }
    [hidden] { display: none !important }
    #conto { font-weight: 700 }
  </style>
  <main>
    <h1>Remabo prova</h1>
    <p class="piccolo">Questa è una pagina di prova del lettore di ricevute: le foto, i PDF e il testo letto non escono dal telefono. L'app Remabo vera e i suoi dati non vengono toccati.</p>
    <a href="../" id="torna">Torna all'app Remabo</a>
    <div id="interrotta" class="avviso" role="alert" hidden></div>
    <div class="scheda">
      <p id="conto" aria-live="polite"></p>
      <p id="quanti" class="piccolo" aria-live="polite"></p>
      <button type="button" class="chiaro sottile" id="azzera">Azzera conteggio</button>
    </div>
    <input type="file" id="file" accept="image/*,application/pdf,.pdf" hidden>
    <button type="button" id="scegli">Scegli foto o PDF</button>
    <div class="scheda" id="attesa" hidden>
      <h2 role="status">Sto leggendo…</h2>
      <p id="fase"></p>
      <p id="primo" hidden>La prima volta scarico il lettore (circa 12 MB).</p>
      <div class="barra" id="barra" role="progressbar" aria-label="Avanzamento della lettura" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <p class="piccolo" id="orologio"></p>
      <button type="button" class="chiaro" id="annulla">Annulla</button>
    </div>
    <div id="risultato"></div>
    <pre id="guasti" role="alert" hidden></pre>
  </main>`;
  const $ = (id) => radice.getElementById(id);
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined) e.textContent = testo; return e; };
  const bottone = (testo, classe, azione) => { const b = el("button", classe, testo); b.type = "button"; b.addEventListener("click", azione); return b; };
  try { if (ponte) ponte.setBars("#f2f5f4", "#f2f5f4", true); } catch (e) {}
  if (ponte) $("torna").remove(); // nell'APK non c'è un'app a cui tornare

  function mostraGuasto(testo) { const g = $("guasti"); g.hidden = false; g.textContent += (g.textContent ? "\n\n" : "Errore (mandane una foto a chi fa l'app):\n") + testo; }
  window.addEventListener("error", (e) => mostraGuasto(e.message + " (" + String(e.filename).split("/").pop() + ":" + e.lineno + ")"));
  window.addEventListener("unhandledrejection", (e) => mostraGuasto(String((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));

  // ---------------------------------------------------------------- conteggio
  // Contano TUTTI i file provati: una lettura finita vale "non giusto" finché non si tocca Sì; un file rifiutato, una lettura
  // fallita o interrotta a metà sta tra i "non letti". Solo quelle annullate a mano restano fuori (e si vedono a parte).
  const numero = (n) => n.toFixed(1).replace(".", ",");
  function mediana(v) { const o = v.slice().sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; }
  function disegnaConto() {
    const p = dati.prove, tutti = p.length + dati.falliti;
    $("conto").textContent = "Importo giusto " + p.filter((x) => x.si).length + " su " + tutti + " · tempo tipico " + (p.length ? numero(mediana(p.map((x) => x.s))) + " s" : "–");
    $("quanti").textContent = tutti || dati.annullati
      ? "File letti: " + p.length + " · non letti: " + dati.falliti + (dati.annullati ? " · annullati (non contati): " + dati.annullati : "")
      : "Contano tutti i file provati, anche quelli che non si leggono.";
    $("azzera").hidden = !tutti && !dati.annullati;
    disarma();
  }
  let armato = 0; // "Azzera" va toccato due volte
  function disarma() { clearTimeout(armato); armato = 0; $("azzera").textContent = "Azzera conteggio"; $("azzera").className = "chiaro sottile"; }
  $("azzera").addEventListener("click", () => {
    if (!armato) { armato = setTimeout(disarma, 4000); $("azzera").textContent = "Tocca di nuovo per azzerare"; $("azzera").className = "no sottile"; return; }
    Object.assign(dati, vuoto()); memoria.scrivi(dati); disegnaConto();
    $("risultato").textContent = ""; $("interrotta").hidden = true; // non resta una domanda su una prova cancellata
  });
  function segna(prova, si, dove) {
    prova.si = si; memoria.scrivi(dati); disegnaConto();
    dove.textContent = ""; dove.append(el("p", null, "Segnato: " + (si ? "importo giusto." : "importo non giusto.")));
  }

  // ---------------------------------------------------------------- lettura
  const FASI = { "carico il lettore": "Preparo il lettore", "preparo la foto": "Preparo la foto", "apro il PDF": "Apro il PDF", "leggo": "Leggo le scritte", "giro la foto": "Provo a girare la foto", "fatto": "Fatto" };
  const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } };
  const descrivi = (f) => (f.type || "tipo sconosciuto") + ", " + numero(f.size / 1048576) + " MB";
  let lettura = null; // { annulla: AbortController }

  async function leggi(file) {
    if (lettura) return;
    const ctl = new AbortController(), inizio = performance.now();
    lettura = ctl;
    $("risultato").textContent = ""; $("guasti").hidden = true; $("guasti").textContent = ""; $("interrotta").hidden = true;
    $("scegli").hidden = true; $("attesa").hidden = false;
    let fase = "comincio";
    const passo = (p, f) => {
      $("barra").firstChild.style.width = Math.round(p * 100) + "%"; $("barra").setAttribute("aria-valuenow", String(Math.round(p * 100)));
      if (f && f !== fase) {
        // solo sul sito (nell'APK il lettore è già dentro), finché si scarica un pezzo che in questa pagina non c'è ancora:
        // all'inizio di un PDF il lettore dei PDF, altrimenti (foto, o pagine di un PDF da leggere come foto) quello delle foto
        const manca = fase === "comincio" && /pdf/i.test(file.type + file.name) ? !window.pdfjsLib : !window.Tesseract;
        $("primo").hidden = !(!ponte && f === "carico il lettore" && manca);
        fase = f; $("fase").textContent = FASI[f] || f; dati.inCorso.fase = f; memoria.scrivi(dati);
      }
    };
    // se il telefono chiude tutto a metà (poca memoria) alla riapertura si vede a che punto era
    dati.inCorso = { file: descrivi(file), fase }; memoria.scrivi(dati);
    $("fase").textContent = ""; $("primo").hidden = true; passo(0);
    const secondi = () => (performance.now() - inizio) / 1000;
    $("orologio").textContent = "0 secondi";
    const orologio = setInterval(() => ($("orologio").textContent = Math.round(secondi()) + " secondi"), 500);
    let esito = null, errore = null;
    try { esito = await window.Lettore.leggi(file, { avanzamento: passo, segnale: ctl.signal }); }
    catch (e) { errore = e; }
    const s = secondi();
    clearInterval(orologio);
    lettura = null; delete dati.inCorso;
    // si conta subito, in un solo salvataggio con la fine della lettura: non rispondere o cambiare pagina non toglie la prova
    let prova = null;
    if (esito) dati.prove.push((prova = { si: false, s: Math.round(s * 10) / 10 }));
    else if (errore && errore.codice === "annullato") dati.annullati++;
    else dati.falliti++;
    memoria.scrivi(dati); disegnaConto();
    $("attesa").hidden = true; $("scegli").hidden = false;
    $("scegli").textContent = "Scegli un'altra foto o PDF";
    try { if (errore) mostraErrore(errore, file, s, fase); else mostraRisultato(esito, s, prova); }
    catch (e) { mostraGuasto(e.stack || e.message); }
  }

  /** Domanda dopo la lettura. Senza importo non c'è niente da giudicare: la prova resta "non giusta". */
  function domanda(conImporto, prova) {
    const d = el("div", "scheda");
    d.append(el("h2", null, conImporto ? "Importo giusto?" : "L'importo non c'è"));
    if (!conImporto) { d.append(el("p", null, "Questa lettura conta come non giusta.")); return d; }
    const due = el("div", "due");
    due.append(bottone("Sì", "", () => segna(prova, true, d)), bottone("No", "no", () => segna(prova, false, d)));
    d.append(due, el("p", "piccolo", "Se non rispondi conta come non giusto."));
    return d;
  }

  const altra = () => bottone("Scegli un'altra foto", "", () => $("file").click());

  function mostraRisultato(esito, s, prova) {
    const r = window.leggiRicevuta(esito.testo, new Date());
    const foto = esito.origine !== "pdf-testo";
    const scheda = el("div", "scheda");
    scheda.append(el("h2", null, "Letto in " + numero(s) + " secondi"));
    if (!r.nome && r.importo === null) {
      const a = el("div", "avviso", esito.origine === "foto" ? "Foto non leggibile: rifalla, più dritta, con più luce e da vicino." : "Non riesco a leggere il file: scegline un altro o compila a mano.");
      a.setAttribute("role", "alert");
      scheda.append(a, altra());
    }
    const righe = [
      ["Nome", r.nome],
      ["Importo", r.importo === null ? "" : (r.valuta || "") + " " + r.importo.toFixed(2)],
      ["Periodo", r.avvisi.includes("ciclo-assunto") ? "" : { 1: "Ogni mese", 3: "Ogni 3 mesi", 6: "Ogni 6 mesi", 12: "Ogni anno" }[r.ciclo]],
      ["Giorno", r.giorno ? "Il " + r.giorno : ""],
    ];
    const t = el("table");
    for (const [nome, valore] of righe) {
      const tr = el("tr"), th = el("th", null, nome), td = el("td", valore ? "" : "manca", valore || "manca");
      th.scope = "row"; tr.append(th, td); t.append(tr);
    }
    scheda.append(t);
    const manca = righe.filter((x) => !x[1]).map((x) => x[0].toLowerCase());
    scheda.append(el("p", null, manca.length ? "Manca: " + manca.join(", ") + "." : "Non manca niente."));
    if (r.avvisi.includes("importi-multipli")) scheda.append(el("p", null, "Ci sono più importi: controlla quello giusto."));
    if (r.valuta && r.valuta !== "CHF") scheda.append(el("p", null, "L'importo non è in franchi."));
    if (foto) scheda.append(el("p", "piccolo", "Letto da una foto: controlla l'importo."));
    const pre = el("pre", null, esito.testo); pre.id = "letto"; pre.hidden = true;
    const vedi = bottone("Vedi il testo letto", "chiaro sottile", () => { pre.hidden = !pre.hidden; vedi.textContent = pre.hidden ? "Vedi il testo letto" : "Nascondi il testo letto"; });
    vedi.id = "vedi";
    $("risultato").append(scheda, domanda(r.importo !== null, prova));
    scheda.append(vedi, pre);
    $("risultato").scrollIntoView({ block: "start" }); // il risultato e la domanda subito sotto gli occhi
  }

  const MESSAGGI = {
    illeggibile: "Foto non leggibile: rifalla, più dritta, con più luce e da vicino.",
    protetto: "Il PDF è protetto da password: non si può leggere.",
    formato: "Questo file non è una foto né un PDF che so aprire.",
    "troppo-grande": "Il file è troppo grande (al massimo 20 MB).",
    "non-scaricato": ponte ? "Il lettore non parte su questo telefono." : "Il lettore non si è scaricato o non parte su questo telefono. Controlla la connessione e riprova.",
    annullato: "Lettura annullata.",
  };
  function mostraErrore(errore, file, s, fase) {
    const codice = errore.codice || "sconosciuto";
    const scheda = el("div", "scheda");
    const a = el("div", "avviso", MESSAGGI[codice] || "Qualcosa è andato storto."); a.setAttribute("role", "alert");
    if (codice === "illeggibile" && /pdf/i.test(file.type)) a.textContent = "Non riesco a leggere il file: scegline un altro o compila a mano.";
    scheda.append(a);
    if (codice !== "annullato") {
      const ua = navigator.userAgent, telefono = ponte
        ? ["WebView: " + ((ua.match(/Chrome\/[\d.]+/) || ["?"])[0]), "Android: " + ((ua.match(/Android [\d.]+/) || ["?"])[0])]
        : ["browser: " + ua];
      scheda.append(el("p", null, "Conta tra i file non letti."), altra(), el("p", "piccolo", "Per chi ha fatto l'app:"));
      scheda.append(el("pre", null, [
        "codice: " + codice, "dettaglio: " + (errore.dettaglio || errore.message), "fase: " + fase, "dopo: " + numero(s) + " s",
        "file: " + descrivi(file), ...telefono,
        "WebAssembly: " + (typeof WebAssembly === "object" ? "sì" : "no") + ", SIMD: " + (simd() ? "sì" : "no"),
      ].join("\n")));
    }
    $("risultato").append(scheda);
    $("risultato").scrollIntoView({ block: "start" }); // il risultato e la domanda subito sotto gli occhi
  }

  // ---------------------------------------------------------------- comandi
  $("scegli").addEventListener("click", () => $("file").click());
  $("file").addEventListener("change", () => {
    const f = $("file").files[0];
    $("file").value = ""; // così si può riscegliere lo stesso file
    if (f) leggi(f).catch((e) => mostraGuasto(e.stack || e.message));
  });
  $("annulla").addEventListener("click", () => { if (lettura) lettura.abort(); });
  // chiamate che arrivano dalla parte Android: qui non c'è niente da bloccare o aggiornare
  window.onAppPause = window.onAppResume = window.onPendingPayments = () => {};
  window.toast = (testo) => mostraGuasto(String(testo));
  window.onBack = () => { if (lettura) { lettura.abort(); return true; } return false; };

  if (dati.inCorso) {
    $("interrotta").hidden = false;
    $("interrotta").textContent = "L'ultima lettura si è interrotta a metà (fase: " + dati.inCorso.fase + "; file: " + dati.inCorso.file + "). Conta tra i file non letti: segnalalo a chi fa l'app.";
    delete dati.inCorso; dati.falliti++; memoria.scrivi(dati);
  }
  disegnaConto();
  if (typeof window.leggiRicevuta !== "function" || !window.Lettore) mostraGuasto("La prova è costruita male: manca il lettore.");
})();
