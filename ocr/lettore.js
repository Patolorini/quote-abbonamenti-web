/* Lettore di ricevute da foto o PDF: trasforma un file in testo, sul telefono. File, immagine e testo restano solo in memoria; niente rete.
 * Si carica con <script>: window.Lettore.leggi(file, { avanzamento(p, fase), segnale }) -> Promise<{ testo, origine: "foto" | "pdf-testo" | "pdf-foto" }>.
 * Rifiuta con un Error che ha `codice`: "illeggibile" | "protetto" | "formato" | "troppo-grande" | "non-scaricato" | "annullato" (e `dettaglio` per capire perché).
 * I motori (motore-foto.js, motore-pdf.js, generati da strumenti/ocr/genera.js) si caricano dalla stessa cartella solo al primo uso. */
(function () {
  "use strict";
  const IO = document.currentScript ? document.currentScript.src : "";
  const QUI = IO ? IO.replace(/[?#].*$/, "").replace(/[^/]*$/, "") : "ocr/";
  // Un eventuale "?…" di lettore.js passa anche ai motori: il service worker dell'app non mette in cache gli indirizzi con "?",
  // così la pagina di prova (prova/) non riempie la cache dell'app.
  const CODA = (IO.match(/\?[^#]*/) || [""])[0];
  const MAX_BYTE = 20 * 1024 * 1024;
  const MAX_PIXEL = 110e6; // oltre (una piccola immagine compressa può valerne miliardi) la memoria del telefono non basta
  const PAGINE_PDF = 3, LATO_FOTO = 1600, LATO_PDF = 2000, LATO_PROVA = 1200;
  const LINGUE = "ita+deu+fra+eng";
  const RIPOSO = 120000; // dopo 2 minuti senza letture il motore si spegne e libera la memoria

  const errore = (codice, dettaglio) => Object.assign(new Error(codice + (dettaglio ? ": " + dettaglio : "")), { codice, dettaglio: dettaglio || "" });
  const perche = (x) => String((x && (x.message || x.type)) || x);
  const pausa = () => new Promise((ok) => setTimeout(ok, 0)); // lascia disegnare la pagina e arrivare il tocco su "Annulla"
  const blobScript = (codice) => URL.createObjectURL(new Blob([codice], { type: "application/javascript" }));

  // ---------------------------------------------------------------- una lettura: annullamento, scadenze, avanzamento
  function operazione({ segnale, avanzamento } = {}) {
    let stop, finita = false, p = 0;
    const fermo = new Promise((_, no) => (stop = no));
    fermo.catch(() => {});
    const annulla = () => stop(errore("annullato"));
    if (segnale) { if (segnale.aborted) annulla(); else segnale.addEventListener("abort", annulla); }
    const op = {
      fermo,
      controlla() { if (segnale && segnale.aborted) throw errore("annullato"); },
      /** Aspetta `promessa`, ma smette subito se si annulla o se passa troppo tempo. */
      async attendi(promessa, ms, codice) {
        let t;
        const gare = [promessa, fermo];
        if (ms) gare.push(new Promise((_, no) => (t = setTimeout(() => no(errore(codice, "nessuna risposta dopo " + ms / 1000 + " secondi")), ms))));
        try { const r = await Promise.race(gare); op.controlla(); return r; } finally { clearTimeout(t); }
      },
      avanza(q, fase) {
        if (finita || (segnale && segnale.aborted) || !avanzamento) return;
        p = Math.max(p, Math.min(1, q));
        try { avanzamento(p, fase); } catch (e) { /* un errore di chi disegna non ferma la lettura */ }
      },
      fine() { finita = true; if (segnale) segnale.removeEventListener("abort", annulla); },
    };
    return op;
  }

  // ---------------------------------------------------------------- motori
  function script(nome, globale) {
    return new Promise((ok, no) => {
      const s = document.createElement("script");
      const fine = (e) => { s.remove(); if (e) no(e); else ok(); };
      s.src = QUI + nome + CODA;
      s.onload = () => fine(window[globale] ? null : errore("non-scaricato", nome + " è incompleto o non parte"));
      s.onerror = () => fine(errore("non-scaricato", "non riesco a caricare " + nome));
      document.head.appendChild(s);
    });
  }

  let operaiOk = null;
  /** Il lettore lavora in un "worker" creato da un blob: se il telefono non lo permette lo si dice subito, invece di restare fermi. */
  function provaOperai() {
    if (!operaiOk) {
      operaiOk = new Promise((ok, no) => {
        let w = null;
        const fine = (e) => { clearTimeout(t); if (w) w.terminate(); if (e) { operaiOk = null; no(errore("non-scaricato", e)); } else ok(); };
        const t = setTimeout(() => fine("il worker non risponde"), 10000);
        try {
          w = new Worker(blobScript("postMessage(typeof WebAssembly)"));
          w.onmessage = (m) => fine(m.data === "object" ? null : "WebAssembly non disponibile");
          w.onerror = (e) => fine("il worker non parte: " + perche(e));
        } catch (e) { fine("il worker non si può creare: " + perche(e)); }
      });
    }
    return operaiOk;
  }

  let urlFoto = null, caricaFoto = null;
  function motoreFoto() {
    if (!caricaFoto) {
      caricaFoto = script("motore-foto.js", "__lettoreFoto").then(() => {
        urlFoto = blobScript(window.__lettoreFoto);
        delete window.__lettoreFoto; // il testo del motore (12 MB) ora sta solo nel blob
      }).catch((e) => { caricaFoto = null; throw e; });
    }
    return caricaFoto;
  }

  let tess = null, riposo = null;
  function operaioFoto() {
    if (tess) return tess;
    const t = (tess = { ascolta: null, operaio: null, morto: false });
    t.pronto = (async () => {
      await provaOperai();
      await motoreFoto();
      const w = await window.Tesseract.createWorker(LINGUE, 1, {
        workerPath: urlFoto, workerBlobURL: false, langPath: "https://locale.invalid", cacheMethod: "none",
        logger: (m) => t.ascolta && t.ascolta(m), errorHandler: () => {},
      });
      if (t.morto) { w.terminate(); throw errore("annullato"); }
      return (t.operaio = w);
    })().catch((e) => { if (tess === t) tess = null; throw e && e.codice ? e : errore("non-scaricato", "il motore di lettura non parte: " + perche(e)); });
    t.pronto.catch(() => {});
    return t;
  }
  function spegniFoto() {
    clearTimeout(riposo);
    if (!tess) return;
    tess.morto = true;
    if (tess.operaio) tess.operaio.terminate();
    tess = null;
  }

  /** Il motore acceso. Se non parte entro il tempo lo si butta: la prossima volta si ricomincia da capo, non si resta in attesa. */
  async function motorePronto(op) {
    try { return await op.attendi(operaioFoto().pronto, 90000, "non-scaricato"); }
    catch (e) { if (e.codice !== "annullato") spegniFoto(); throw e; }
  }

  /** Una lettura di Tesseract. Se si annulla a metà il lavoratore si spegne (non si può interrompere in altro modo). */
  async function ocr(tela, op, avanti) {
    const w = await motorePronto(op), t = tess;
    const file = await op.attendi(new Promise((ok, no) => tela.toBlob((b) => (b ? ok(b) : no(errore("illeggibile", "memoria insufficiente per l'immagine"))), "image/png")));
    // Byte già letti: così tesseract.js manda il lavoro subito. Con un Blob lo farebbe più tardi e, annullando nel frattempo,
    // scriverebbe a un lavoratore già spento (errore in pagina).
    const png = new Uint8Array(await op.attendi(file.arrayBuffer()));
    libera(tela);
    t.ascolta = (m) => { if (m.status === "recognizing text" && avanti) avanti(m.progress); };
    op.controlla();
    try {
      const r = await op.attendi(w.recognize(png, {}, { text: true, blocks: true }), 90000, "illeggibile");
      return r.data;
    } catch (e) {
      spegniFoto();
      throw e && e.codice ? e : errore("illeggibile", perche(e));
    } finally { t.ascolta = null; }
  }

  // ---------------------------------------------------------------- immagini
  function tela(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  const libera = (c) => { c.width = c.height = 0; };

  /** Lato lungo `lato`; per le strisce (scontrini lunghi, panorami) il lato corto non scende sotto il 56% di `lato`. */
  function riduci(img, w, h, lato) {
    const lungo = Math.max(w, h), corto = Math.min(w, h);
    let k = Math.min(1, lato / lungo);
    if (corto * k < lato * 0.56) k = Math.min(1, (lato * 0.56) / corto, (lato * 2.5) / lungo);
    const c = tela(w * k, h * k), x = c.getContext("2d");
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /** Sfocatura a scatola, orizzontale e verticale (media sulla finestra che resta dentro l'immagine). ctx.filter non c'è ovunque. */
  function sfoca(a, w, h, r) {
    const b = new Float32Array(w * h), out = new Float32Array(w * h), col = new Float32Array(w);
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0, n = 0;
      for (let x = 0; x < Math.min(r, w); x++) { s += a[o + x]; n++; }
      for (let x = 0; x < w; x++) {
        if (x + r < w) { s += a[o + x + r]; n++; }
        if (x - r - 1 >= 0) { s -= a[o + x - r - 1]; n--; }
        b[o + x] = s / n;
      }
    }
    let n = 0;
    for (let y = 0; y < Math.min(r, h); y++) { for (let x = 0; x < w; x++) col[x] += b[y * w + x]; n++; }
    for (let y = 0; y < h; y++) {
      if (y + r < h) { const o = (y + r) * w; for (let x = 0; x < w; x++) col[x] += b[o + x]; n++; }
      if (y - r - 1 >= 0) { const o = (y - r - 1) * w; for (let x = 0; x < w; x++) col[x] -= b[o + x]; n--; }
      for (let x = 0; x < w; x++) out[y * w + x] = col[x] / n;
    }
    return out;
  }

  /** Grigio, contrasto recuperato se la foto è buia, via lo sfondo sfocato (ombre e grana): restano le scritte, nere su bianco. */
  function pulisci(c) {
    const w = c.width, h = c.height, x = c.getContext("2d"), img = x.getImageData(0, 0, w, h), p = img.data;
    const g = new Float32Array(w * h), isto = new Uint32Array(256);
    for (let i = 0; i < g.length; i++) { const v = (p[i * 4] * 77 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 29) >> 8; g[i] = v; isto[v]++; }
    let chiaro = 255; for (let n = 0; chiaro > 0; chiaro--) { n += isto[chiaro]; if (n > g.length * 0.005) break; }
    if (chiaro < 160) { const k = Math.min(2.5, 220 / Math.max(chiaro, 1)); for (let i = 0; i < g.length; i++) g[i] = Math.min(255, g[i] * k); }
    const r = Math.max(10, Math.round(Math.min(w, h) / 24));
    const m = sfoca(sfoca(sfoca(g, w, h, r), w, h, r), w, h, r);
    for (let i = 0; i < g.length; i++) {
      const d = m[i] < 95 ? g[i] - m[i] : m[i] - g[i]; // sfondo scuro: scritte chiare; sfondo chiaro: scritte scure
      const v = 255 - Math.min(255, Math.max(0, d - 14) * 4);
      p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; p[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  /** L'immagine girata di `quarti` × 90° + `gradi`, con il lato lungo al massimo `lato`. */
  function girata(src, quarti, gradi, lato) {
    const k = Math.min(1, lato / Math.max(src.width, src.height)), w = src.width * k, h = src.height * k;
    const c = quarti % 2 ? tela(h, w) : tela(w, h), x = c.getContext("2d");
    x.translate(c.width / 2, c.height / 2);
    x.rotate(((quarti * 90 + gradi) * Math.PI) / 180);
    x.drawImage(src, -w / 2, -h / 2, w, h);
    return c;
  }

  /** L'inclinazione (±15°) che rende le righe più nette, per l'immagine com'è (quarto 0) o coricata (quarto 1). */
  function inclinazione(src, quarto) {
    const L = 500, k = L / Math.max(src.width, src.height), w = src.width * k, h = src.height * k;
    const c = tela(L, L), x = c.getContext("2d"), da = Math.round(L * 0.15), a = L - da;
    const voti = new Map();
    const voto = (g) => {
      if (voti.has(g)) return voti.get(g);
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#fff"; x.fillRect(0, 0, L, L);
      x.translate(L / 2, L / 2); x.rotate(((quarto * 90 + g) * Math.PI) / 180); x.drawImage(src, -w / 2, -h / 2, w, h);
      const p = x.getImageData(0, 0, L, L).data;
      let s = 0, prima = 0;
      for (let y = da; y < a; y++) {
        let n = 0;
        for (let q = da; q < a; q++) if (p[(y * L + q) * 4] < 128) n++;
        if (y > da) s += (n - prima) * (n - prima);
        prima = n;
      }
      voti.set(g, s);
      return s;
    };
    let meglio = 0;
    for (let g = -14; g <= 14; g += 2) if (voto(g) > voto(meglio)) meglio = g;
    const centro = meglio;
    for (const g of [centro - 1, centro + 1]) if (Math.abs(g) <= 15 && voto(g) > voto(meglio)) meglio = g;
    libera(c);
    return meglio;
  }

  /** Le righe di scritte sono coricate? Di ogni segno (lettera) si guarda da che parte sta il vicino più prossimo: nelle parole
   * le lettere si toccano quasi, le righe invece sono più distanti. Vale anche per gli scontrini con le colonne allineate. */
  function coricata(pulita) {
    const c = girata(pulita, 0, 0, 1000), w = c.width, h = c.height, p = c.getContext("2d").getImageData(0, 0, w, h).data;
    libera(c);
    const scuro = new Uint8Array(w * h), pila = new Int32Array(w * h), segni = [];
    for (let i = 0; i < w * h; i++) scuro[i] = p[i * 4] < 128 ? 1 : 0;
    for (let i = 0; i < w * h; i++) {
      if (!scuro[i]) continue;
      let n = 1, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      pila[0] = i; scuro[i] = 0;
      while (n) {
        const j = pila[--n], x = j % w, y = (j - x) / w;
        area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++)
          for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) if (scuro[yy * w + xx]) { scuro[yy * w + xx] = 0; pila[n++] = yy * w + xx; }
      }
      const lato = Math.max(x1 - x0, y1 - y0) + 1;
      if (area >= 6 && lato >= 4 && lato <= 60) segni.push({ x0, x1: x1 + 1, y0, y1: y1 + 1 }); // né granelli né bordi del foglio
    }
    const P = 40, caselle = new Map(), chiave = (x, y) => Math.floor(x / P) * 10000 + Math.floor(y / P);
    for (const s of segni) { const k = chiave(s.x0, s.y0); if (!caselle.has(k)) caselle.set(k, []); caselle.get(k).push(s); }
    let lungo = 0, alto = 0; // vicino di lato, vicino sopra o sotto
    for (const s of segni) {
      let meglio = P, dx = 0, dy = 0;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of caselle.get(chiave(s.x0 + i * P, s.y0 + j * P)) || []) {
        const gx = Math.max(0, t.x0 - s.x1, s.x0 - t.x1), gy = Math.max(0, t.y0 - s.y1, s.y0 - t.y1), d = Math.hypot(gx, gy);
        if (t !== s && d > 0 && d < meglio) { meglio = d; dx = gx; dy = gy; }
      }
      if (dx > dy) lungo++; else if (dy > dx) alto++;
    }
    return alto > lungo * 1.3 && alto >= 8;
  }

  // ---------------------------------------------------------------- che cosa si è letto davvero
  const righeDi = (data) => (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => l.words)));
  const conLettera = /[\p{L}\p{N}€$£]/u;
  /** Una parola vera: almeno 3 lettere (con una vocale, o una sigla tutta maiuscola) letta con una certa sicurezza. */
  function parolaVera(w) {
    const t = w.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    const lettere = (t.match(/\p{L}/gu) || []).length;
    if (lettere < 3 || lettere < t.length * 0.6) return false;
    if (/[aeiouyàâäáèéêëìíîïòóôöùúûü]/i.test(t)) return w.confidence >= 60;
    return t === t.toUpperCase() && w.confidence >= 75;
  }
  /** Un numero vero (almeno due cifre) o una valuta: le righe con questi si tengono anche se lette male. */
  const numeroVero = (w) => (/\d\D{0,2}\d/.test(w.text) && w.confidence >= 25) || (/^(chf|sfr|fr\.|eur|usd|€)/i.test(w.text) && w.confidence >= 40);
  /** Il nome in cima, grande, a volte esce giusto ma con poca sicurezza: una parola sola con la maiuscola si tiene. */
  const nomePossibile = (w) => w.confidence >= 20 && /^\p{Lu}\p{Ll}{3,}\+?$/u.test(w.text) && /[aeiouy]/i.test(w.text);
  /** Segni in testa e in coda: il bordo del foglio o un'ombra escono come "E", "|", "i", "4" isolati ("5.-" e "€" restano). */
  const scarto = (w) => w.confidence < 20 || !conLettera.test(w.text) ||
    (/^[^\p{L}\p{N}]*[\p{L}\p{N}]?[^\p{L}\p{N}]*$/u.test(w.text) && w.confidence < 90 && !/\d[.,]?[-–—]|[€$£]/.test(w.text));
  /** Scarta le righe di scarti (bordi, ombre, fondo del tavolo) e i segni in testa e in coda alle righe buone. */
  function righeVere(data) {
    const righe = [];
    for (const parole of righeDi(data)) {
      let i = 0, j = parole.length;
      while (i < j && scarto(parole[i])) i++;
      while (j > i && scarto(parole[j - 1])) j--;
      const resto = parole.slice(i, j);
      if (resto.some((w) => parolaVera(w) || numeroVero(w)) || (resto.length === 1 && nomePossibile(resto[0]))) righe.push(resto.map((w) => w.text).join(" "));
    }
    return righe;
  }
  /** Quanto testo sicuro c'è, per scegliere il verso della foto. Capovolta si leggono anche cifre e sigle "convinte", ma quasi nessuna
   * parola intera: `forti` (lettere di parole lette con molta sicurezza) è il segno più chiaro del verso giusto. La sicurezza media
   * `s` (circa 90 dritta, 50 capovolta) scende però anche nelle foto sgranate dritte, per via degli scarti: da sola non basta. */
  function voto(data) {
    let n = 0, forti = 0;
    for (const parole of righeDi(data)) for (const w of parole) {
      const vera = parolaVera(w);
      if (w.confidence >= 65 && (vera || numeroVero(w))) n += w.text.length;
      if (vera && w.confidence >= 85) forti += w.text.length;
    }
    const s = data.confidence || 0;
    return { n, forti, s, punti: forti + n * Math.pow(s / 100, 3) };
  }

  // ---------------------------------------------------------------- da un'immagine pulita al testo, nel verso giusto
  const BASTA = 14; // caratteri sicuri per dire "questo è il verso giusto"
  /** Poco testo ma tutto letto bene, oppure abbastanza parole intere lette molto bene. */
  const convince = (v) => (v.n >= BASTA && v.s >= 75) || v.forti >= 14;
  async function leggiImmagine(pulita, op, da, a) {
    const passo = (q) => da + (a - da) * q;
    // Le righe coricate si vedono anche senza leggere; capovolta o dritta, invece, lo dice solo la lettura.
    const traverso = coricata(pulita); await pausa(); op.controlla();
    const pendenze = [];
    const gradi = (q) => (pendenze[q % 2] === undefined ? (pendenze[q % 2] = inclinazione(pulita, q % 2)) : pendenze[q % 2]);
    const intera = async (q, da2, a2) => {
      const d = await ocr(girata(pulita, q, gradi(q), Infinity), op, (p) => op.avanza(passo(da2 + (a2 - da2) * p), "leggo"));
      return { ...voto(d), righe: righeVere(d) };
    };
    let lettura = null;
    if (!traverso) {
      lettura = await intera(0, 0, 0.6);
      if (convince(lettura)) return lettura;
    }
    // Il verso non convince: si provano gli altri su una copia più piccola e si tiene quello che si legge meglio.
    const prove = new Map();
    const prova = async (quarti) => {
      for (const q of quarti) {
        const v = voto(await ocr(girata(pulita, q, gradi(q), LATO_PROVA), op));
        prove.set(q, v);
        op.avanza(passo(0.6 + 0.05 * prove.size), "giro la foto");
        if (q !== 0 && convince(v)) return; // non serve guardare gli altri
      }
    };
    await prova(traverso ? [1, 3] : [2, 1, 3]); // il verso 0 è già stato letto per intero
    const migliore = () => [...prove].reduce((m, x) => (x[1].punti > m[1].punti ? x : m));
    if (traverso && !convince(migliore()[1])) await prova([0, 2]);
    const [verso, v] = migliore();
    if (!lettura || v.punti > lettura.punti) {
      const altra = await intera(verso, 0.8, 1);
      if (!lettura || altra.punti > lettura.punti) lettura = altra;
    }
    return lettura;
  }

  // ---------------------------------------------------------------- foto
  const ascii = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
  function riconosci(b) {
    if (ascii(b, 0, 1024).includes("%PDF-")) return "pdf";
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
    if (b[0] === 0x89 && ascii(b, 1, 3) === "PNG") return "png";
    if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
    if (ascii(b, 0, 4) === "GIF8") return "gif";
    if (ascii(b, 4, 4) === "ftyp" && /^(hei|hev|mif1|msf1|avif)/.test(ascii(b, 8, 4))) return "heic";
    return null;
  }
  /** Larghezza × altezza scritte nel file (PNG e JPEG), per non aprire immagini che non starebbero in memoria. */
  function pixel(b, tipo) {
    const n32 = (i) => b[i] * 16777216 + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    if (tipo === "png") return b.length > 24 ? n32(16) * n32(20) : 0;
    if (tipo !== "jpeg") return 0;
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return 0;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return ((b[i + 5] << 8) | b[i + 6]) * ((b[i + 7] << 8) | b[i + 8]);
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return 0;
  }

  /** La foto decodificata: {img, width, height, chiudi}. Se createImageBitmap rifiuta un formato si riprova con <img> (Safari apre così anche HEIC). */
  async function apri(file) {
    try {
      const b = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
      return { img: b, width: b.width, height: b.height, chiudi: () => b.close() };
    } catch (e) {
      const url = URL.createObjectURL(file), img = new Image(), chiudi = () => URL.revokeObjectURL(url);
      try { img.src = url; await img.decode(); } catch (e2) { chiudi(); throw e; }
      return { img, width: img.naturalWidth, height: img.naturalHeight, chiudi };
    }
  }

  async function leggiFoto(file, testa, tipo, op) {
    if (pixel(testa, tipo) > MAX_PIXEL) throw errore("troppo-grande", "immagine di " + Math.round(pixel(testa, tipo) / 1e6) + " milioni di punti");
    op.avanza(0.03, "carico il lettore");
    await motorePronto(op);
    op.avanza(0.15, "preparo la foto");
    let foto;
    try {
      foto = await op.attendi(apri(file), 30000, "illeggibile");
    } catch (e) {
      throw e.codice ? e : errore("formato", "immagine non apribile (" + tipo + "): " + perche(e));
    }
    const piccola = riduci(foto.img, foto.width, foto.height, LATO_FOTO);
    foto.chiudi();
    await pausa(); op.controlla();
    const pulita = pulisci(piccola);
    op.avanza(0.22, "preparo la foto");
    await pausa(); op.controlla();
    const r = await leggiImmagine(pulita, op, 0.25, 0.98);
    libera(pulita);
    if (!r.righe.length) throw errore("illeggibile", "nessuna scritta riconosciuta");
    return { testo: r.righe.join("\n"), origine: "foto" };
  }

  // ---------------------------------------------------------------- PDF
  let urlPdf = null, datiPdf = null, caricaPdf = null;
  function motorePdf() {
    if (!caricaPdf) {
      caricaPdf = script("motore-pdf.js", "__lettorePdf").then(() => {
        urlPdf = blobScript(window.__lettorePdf.operaio);
        datiPdf = window.__lettorePdf.dati;
        delete window.__lettorePdf;
      }).catch((e) => { caricaPdf = null; throw e; });
    }
    return caricaPdf;
  }
  /** I decodificatori di immagini di pdf.js (JBIG2, JPEG 2000: li usano gli scanner) dalla memoria: da file:// non si possono scaricare. */
  class DatiIncorporati {
    async fetch({ filename }) {
      if (!datiPdf[filename]) throw new Error("non incluso: " + filename);
      return Uint8Array.from(atob(datiPdf[filename]), (c) => c.charCodeAt(0));
    }
  }

  /** Le righe di testo di una pagina, nell'ordine in cui si leggono (anche se la pagina è girata). */
  async function righePagina(pagina) {
    const vista = pagina.getViewport({ scale: 1 });
    const pezzi = (await pagina.getTextContent()).items.filter((it) => it.str && it.str.trim()).map((it) => {
      const m = window.pdfjsLib.Util.transform(vista.transform, it.transform);
      return { s: it.str, x: m[4], y: m[5], w: it.width, h: Math.hypot(m[2], m[3]) || 10 };
    }).sort((a, b) => a.y - b.y || a.x - b.x);
    const righe = [];
    for (const p of pezzi) {
      const r = righe[righe.length - 1];
      if (r && Math.abs(p.y - r.y) <= Math.max(2, Math.min(p.h, r.h) * 0.5)) r.pezzi.push(p);
      else righe.push({ y: p.y, h: p.h, pezzi: [p] });
    }
    return righe.map((r) => {
      let out = "", fine = null;
      for (const p of r.pezzi.sort((a, b) => a.x - b.x)) {
        if (fine !== null && p.x - fine > p.h * 0.2) out += " ";
        out += p.s; fine = p.x + p.w;
      }
      return out.replace(/\s+/g, " ").trim();
    }).filter(Boolean);
  }
  /** C'è del testo da usare? (Non una pagina vuota, una filigrana o caratteri senza significato.) */
  function testoUtile(righe) {
    const t = righe.join(" ").replace(/\s/g, ""), buoni = (t.match(/[\p{L}\p{N}]/gu) || []).length;
    return buoni >= t.length * 0.6 && (buoni >= 40 || (buoni >= 10 && /\d[.,'’]\d\d/.test(t)));
  }

  /** Dopo la pulizia non è rimasto quasi niente di scuro. */
  function vuota(c) {
    const p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < p.length && n < 30; i += 4) if (p[i] < 128) n++;
    return n < 30;
  }

  async function leggiPdf(file, op) {
    op.avanza(0.03, "carico il lettore");
    await op.attendi(provaOperai(), 20000, "non-scaricato");
    await op.attendi(motorePdf(), 60000, "non-scaricato");
    const data = new Uint8Array(await op.attendi(file.arrayBuffer()));
    op.avanza(0.1, "apro il PDF");
    const lib = window.pdfjsLib;
    let operaio = null, pdfWorker = null, compito = null;
    try {
      operaio = new Worker(urlPdf);
      pdfWorker = new lib.PDFWorker({ port: operaio });
      compito = lib.getDocument({ data, worker: pdfWorker, BinaryDataFactory: DatiIncorporati, useWorkerFetch: false, isEvalSupported: false, useSystemFonts: true, maxImageSize: MAX_PIXEL, verbosity: 0 });
      let doc;
      try { doc = await op.attendi(compito.promise, 45000, "illeggibile"); }
      catch (e) {
        if (e.codice) throw e;
        if (e.name === "PasswordException") throw errore("protetto");
        throw errore(e.name === "InvalidPDFException" ? "formato" : "illeggibile", perche(e));
      }
      const pagine = [];
      for (let i = 1; i <= Math.min(PAGINE_PDF, doc.numPages); i++) {
        const pagina = await op.attendi(doc.getPage(i), 30000, "illeggibile");
        pagine.push({ pagina, righe: await op.attendi(righePagina(pagina), 30000, "illeggibile") });
      }
      // Ogni pagina si decide da sé: il testo dove c'è; le altre (foto o scansioni, anche con un piccolo timbro di testo sopra)
      // si disegnano e si leggono come una foto. Le righe restano nell'ordine delle pagine.
      const daLeggere = pagine.filter((p) => !testoUtile(p.righe)), fetta = 0.83 / (daLeggere.length || 1);
      let daFoto = false;
      for (const [i, p] of daLeggere.entries()) {
        const uno = p.pagina.getViewport({ scale: 1 });
        const vista = p.pagina.getViewport({ scale: Math.min(6, LATO_PDF / Math.max(uno.width, uno.height)) });
        const c = tela(vista.width, vista.height);
        await op.attendi(p.pagina.render({ canvas: c, viewport: vista, intent: "print" }).promise, 60000, "illeggibile");
        pulisci(c);
        await pausa(); op.controlla();
        if (vuota(c)) { libera(c); continue; } // pagina bianca: niente da leggere
        if (!daFoto) { op.avanza(0.15, "carico il lettore"); await motorePronto(op); daFoto = true; }
        const r = await leggiImmagine(c, op, 0.15 + fetta * i, 0.15 + fetta * (i + 1));
        libera(c);
        if (r.righe.length) p.righe = r.righe; // se la lettura non trova niente resta il poco testo della pagina
      }
      const righe = pagine.flatMap((p) => p.righe);
      if (!righe.length) throw errore("illeggibile", "nessuna scritta riconosciuta nelle pagine");
      return { testo: righe.join("\n"), origine: daFoto ? "pdf-foto" : "pdf-testo" };
    } finally {
      if (compito) compito.destroy().catch(() => {});
      // il lavoratore si spegne dopo che pdf.js ha chiuso i suoi canali
      setTimeout(() => { try { if (pdfWorker) pdfWorker.destroy(); } catch (e) {} if (operaio) operaio.terminate(); }, 0);
    }
  }

  // ---------------------------------------------------------------- ingresso
  async function esegui(file, op) {
    if (!file || typeof file.slice !== "function") throw errore("formato", "nessun file");
    if (file.size === 0) throw errore("formato", "il file è vuoto (0 byte)");
    if (file.size > MAX_BYTE) throw errore("troppo-grande", (file.size / 1048576).toFixed(1) + " MB, il massimo è 20 MB");
    let testa;
    try { testa = new Uint8Array(await op.attendi(file.slice(0, 1 << 19).arrayBuffer(), 30000, "formato")); }
    catch (e) { throw e.codice ? e : errore("formato", "non riesco ad aprire il file: " + perche(e)); }
    const tipo = riconosci(testa);
    if (!tipo) throw errore("formato", "non è una foto né un PDF");
    clearTimeout(riposo);
    try {
      const r = tipo === "pdf" ? await leggiPdf(file, op) : await leggiFoto(file, testa, tipo, op);
      op.controlla();
      op.avanza(1, "fatto");
      return r;
    } catch (e) {
      throw e && e.codice ? e : errore("illeggibile", perche(e));
    } finally {
      clearTimeout(riposo);
      riposo = setTimeout(spegniFoto, RIPOSO);
    }
  }

  let coda = Promise.resolve(); // una lettura per volta: il motore è uno solo
  function leggi(file, opzioni) {
    const op = operazione(opzioni);
    const turno = coda.then(() => { op.controlla(); return esegui(file, op); });
    coda = turno.catch(() => {});
    // se si annulla mentre aspetta il suo turno, la risposta arriva subito
    return Promise.race([turno, op.fermo]).then((r) => { op.controlla(); return r; }).finally(op.fine);
  }

  window.Lettore = { leggi };
})();
