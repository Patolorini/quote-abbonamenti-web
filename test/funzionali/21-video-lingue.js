// Video tutorial nelle lingue: l'app apre quello della lingua in uso (non quella del telefono), se non si apre ripiega sull'italiano.
// Uso: node test/funzionali/21-video-lingue.js
const L = require("./lib.js"); const fs = require("fs"), path = require("path");
const FILE = { it: "tutorial.mp4", en: "tutorial-en.mp4", de: "tutorial-de.mp4", fr: "tutorial-fr.mp4", es: "tutorial-es.mp4" };
const conLingua = (lang) => { const d = L.base(); if (lang) d.settings.lang = lang; return d; };
// apre il video da Impostazioni › Aiuto, con le etichette che l'app mostra davvero
async function apri(p) {
  await L.tab(p, await p.evaluate(() => T("Impostazioni")));
  await p.click(`#view .row.tap:has-text("${await p.evaluate(() => T("Guarda il video tutorial"))}")`);
}
const video = (p) => p.evaluate(() => { const v = document.querySelector("#tut video"); return v && { src: v.getAttribute("src"), pronto: v.readyState >= 1, durata: v.duration }; });
const attendi = (p) => p.waitForFunction(() => { const v = document.querySelector("#tut video"); return v && v.readyState >= 1; }, null, { timeout: 8000 }).catch(() => {});
const chiudi = (p) => p.click("#tut .tbar button");
const senzaRete = (e) => !/Failed to load resource|reqfailed/.test(e);

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  // --- lingua scelta nell'app, telefono in italiano
  let italiano = 0;
  for (const [lang, file] of Object.entries(FILE)) {
    const p = await L.open(b, url, { seed: conLingua(lang) });
    await apri(p); await attendi(p);
    const v = await video(p), f = path.join(L.ROOT, file), c = fs.existsSync(f);
    // la durata promessa dall'app ("meno di N minuti") è vera, e il video contiene la scena sul salvataggio dei file
    const minuti = Number(((await p.innerText("#tut .tbar span")).match(/\d+/) || [0])[0]);
    L.check(`lingua ${lang}: il video dura meno dei ${minuti} minuti promessi`, !!v && v.durata > 0 && v.durata < minuti * 60, v && { durata: v.durata, minuti });
    L.check(`lingua ${lang}: c'è la scena sul salvataggio dei file (oltre 130 s)`, !!v && v.durata > 130, v && v.durata);
    L.check(`lingua ${lang}: il file pesa al massimo circa 2,8 MB`, c && fs.statSync(f).size <= 2850000, c && fs.statSync(f).size);
    L.eq(`lingua ${lang}: il tutorial apre ${file}`, v && v.src, file);
    L.check(`lingua ${lang}: ${file} esiste`, c);
    L.check(`lingua ${lang}: il video si apre`, !!(v && v.pronto), v);
    if (lang === "it") italiano = (v && v.durata) || 0;
    else {
      L.check(`lingua ${lang}: durata come l'italiano (scarto entro 5 s)`, !!v && Math.abs(v.durata - italiano) <= 5, v && { durata: v.durata, italiano });
    }
    L.check(`lingua ${lang}: nessun errore`, p.errors.length === 0, p.errors);
    // si vede nel video ("il tuo stile"): l'etichetta dello sfondo resta intera, non spezzata a metà parola
    await chiudi(p);
    const righe = await p.evaluate(() => { const e = [...document.querySelectorAll("#view .row > .grow")].find((x) => x.textContent === T("Sfondo")); return e && { testo: e.textContent, righe: e.getClientRects().length && Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight || "20")) }; });
    L.eq(`lingua ${lang}: l'etichetta "Sfondo" sta su una riga`, righe && righe.righe, 1);
    await p.ctx.close();
  }
  // --- lingua "automatica": segue il telefono; una lingua non prevista -> inglese
  for (const [locale, file] of [["it-CH", FILE.it], ["de-CH", FILE.de], ["fr-CH", FILE.fr], ["es-ES", FILE.es], ["pt-PT", FILE.en]]) {
    const p = await L.open(b, url, { seed: conLingua(), ctxOpts: { locale } });
    await apri(p);
    L.eq(`automatica, telefono ${locale}: ${file}`, (await video(p)).src, file);
    await p.ctx.close();
  }
  // --- cambio di lingua dal menu: il video aperto dopo è quello nuovo
  let p = await L.open(b, url, { seed: conLingua(), ctxOpts: { locale: "de-CH" } });
  await L.tab(p, "Einstellungen"); await L.scegli(p, "#langSel", "it"); await apri(p);
  L.eq("telefono tedesco, app in italiano: tutorial.mp4", (await video(p)).src, FILE.it);
  await chiudi(p); await L.scegli(p, "#langSel", "es"); await apri(p);
  L.eq("lingua cambiata in spagnolo: tutorial-es.mp4", (await video(p)).src, FILE.es);
  await p.ctx.close();
  // --- primo avvio: stessa regola
  p = await L.open(b, url, { enter: false, ctxOpts: { locale: "fr-CH" } });
  await p.waitForSelector("#lock:not([hidden])"); await p.click("#unlockBtn"); await p.waitForSelector("#tut:not([hidden])");
  L.eq("primo avvio, telefono francese: tutorial-fr.mp4", (await video(p)).src, FILE.fr);
  await p.ctx.close();
  // --- il file della lingua non si apre: si ripiega sull'italiano
  p = await L.open(b, url, { seed: conLingua("de") });
  await p.route("**/tutorial-de.mp4", (r) => r.fulfill({ status: 404, body: "nf" }));
  await apri(p);
  await p.waitForFunction(() => { const v = document.querySelector("#tut video"); return v && v.getAttribute("src") === "tutorial.mp4" && v.readyState >= 1; }, null, { timeout: 8000 }).catch(() => {});
  let v = await video(p);
  L.check("file tedesco mancante: parte tutorial.mp4", !!v && v.src === FILE.it && v.pronto, v);
  L.check("file tedesco mancante: nessun errore JS", p.errors.filter(senzaRete).length === 0, p.errors);
  await chiudi(p);
  L.check("file tedesco mancante: il tutorial si chiude", !(await p.locator("#tut").isVisible()));
  await p.ctx.close();
  // --- nessun video disponibile (offline): un solo ripiego, niente giri a vuoto
  p = await L.open(b, url, { seed: conLingua("es") });
  let richieste = 0;
  await p.route(/tutorial(-\w\w)?\.mp4$/, (r) => { richieste++; r.fulfill({ status: 404, body: "nf" }); });
  await apri(p); await p.waitForTimeout(1500);
  const dopo = richieste; await p.waitForTimeout(1000);
  L.check("nessun video: si prova lingua e italiano, poi basta", dopo >= 2 && dopo <= 4 && richieste === dopo, { dopo, richieste });
  L.check("nessun video: nessun errore JS", p.errors.filter(senzaRete).length === 0, p.errors);
  await chiudi(p);
  L.check("nessun video: il tutorial si chiude", !(await p.locator("#tut").isVisible()));
  await p.ctx.close();
  await b.close(); srv.close(); L.summary("21 video nelle lingue");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message); process.exit(1); });
