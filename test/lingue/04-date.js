// Prove di mesi, giorni e date per lingua (Task 4 delle lingue). Uso: NODE_PATH=$(npm root -g) node test/lingue/04-date.js
//
//  (i)   per 2026-11-19 (giovedi') e 2026-03-02 (lunedi'), in it/en/de/fr/es: nome del mese (lungo e corto), nomi dei giorni (lungo e corto),
//        fmtShort, fmtDM, fmtLong, fmtDate, withYear e le iniziali del calendario, con i valori attesi SCRITTI QUI;
//  (ii)  gli elenchi interi (12 mesi, 7 giorni) e l'ordine (domenica = 0);
//  (iii) disegno: Questo mese, Statistiche (asse dei mesi), Promemoria (calendario, iniziali, note) e il foglio del promemoria in ogni lingua:
//        nessun nome italiano di mese o di giorno che non sia anche della lingua stessa, nessun "undefined"/"NaN", e i nomi della lingua presenti;
//  (iv)  nulla di tradotto o di formattato finisce nei dati salvati (S, backup JSON).
"use strict";
const L = require("../funzionali/lib.js");

// Valori attesi per lingua: [mese lungo, mese corto, giorno corto, giorno lungo, fmtShort, fmtDM, fmtLong, fmtDate, withYear]
const ATTESI = {
  "2026-11-19": {
    it: ["novembre", "nov", "gio", "giovedì", "gio 19 nov", "19 nov", "19 novembre", "giovedì 19 novembre 2026", "gio 19 nov 2026"],
    en: ["November", "Nov", "Thu", "Thursday", "Thu 19 Nov", "19 Nov", "19 November", "Thursday 19 November 2026", "Thu 19 Nov 2026"],
    de: ["November", "Nov", "Do", "Donnerstag", "Do 19. Nov", "19. Nov", "19. November", "Donnerstag, 19. November 2026", "Do 19. Nov 2026"],
    fr: ["novembre", "nov", "jeu", "jeudi", "jeu 19 nov", "19 nov", "19 novembre", "jeudi 19 novembre 2026", "jeu 19 nov 2026"],
    es: ["noviembre", "nov", "jue", "jueves", "jue 19 nov", "19 nov", "19 de noviembre", "jueves, 19 de noviembre de 2026", "jue 19 nov 2026"],
  },
  "2026-03-02": {
    it: ["marzo", "mar", "lun", "lunedì", "lun 2 mar", "2 mar", "2 marzo", "lunedì 2 marzo 2026", "lun 2 mar 2026"],
    en: ["March", "Mar", "Mon", "Monday", "Mon 2 Mar", "2 Mar", "2 March", "Monday 2 March 2026", "Mon 2 Mar 2026"],
    de: ["März", "Mär", "Mo", "Montag", "Mo 2. Mär", "2. Mär", "2. März", "Montag, 2. März 2026", "Mo 2. Mär 2026"],
    fr: ["mars", "mars", "lun", "lundi", "lun 2 mars", "2 mars", "2 mars", "lundi 2 mars 2026", "lun 2 mars 2026"],
    es: ["marzo", "mar", "lun", "lunes", "lun 2 mar", "2 mar", "2 de marzo", "lunes, 2 de marzo de 2026", "lun 2 mar 2026"],
  },
};
const INIZIALI = { it: "LMMGVSD", en: "MTWTFSS", de: "MDMDFSS", fr: "LMMJVSD", es: "LMMJVSD" }; // da lunedi' a domenica
const MESI = {
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
};
const MESI_CORTI = {
  it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  de: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
  fr: ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
};
const GIORNI = { // da domenica (0) a sabato (6)
  it: ["dom", "lun", "mar", "mer", "gio", "ven", "sab"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
  fr: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"], es: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"],
};
const GIORNI_LUNGHI = {
  it: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"], en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  de: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
};
const LINGUE = ["it", "en", "de", "fr", "es"];
// Testo che l'app mostra sopra il giorno di oggi (data-today): la traduzione vera di T("oggi") in ogni lingua.
const OGGI = { it: "oggi", en: "today", de: "heute", fr: "auj.", es: "hoy" };
// Parole che sono un nome di mese/giorno italiano ma anche una parola comune della lingua provata ("set" = "settembre" in italiano, ma "set" e' un verbo inglese: "You set it once...").
// Valgono solo se NON sono accanto a una cifra: "19 set" o "set 2026" (un vero mese italiano) resta segnalato.
const PAROLE_COMUNI = { en: ["set"] };
/** Parole italiane di mesi/giorni (non anche della lingua) presenti nel testo `t` in lingua `lang`; `vietate` = elenco minuscolo di SOLO_DATE(lang). */
function italianeTrovate(lang, t, vietate) {
  const comuni = PAROLE_COMUNI[lang] || [], out = [];
  for (const m of t.matchAll(/[\p{L}]+/gu)) {
    const w = m[0].toLowerCase();
    if (!vietate.includes(w)) continue;
    if (comuni.includes(w) && !/\d\s*$/.test(t.slice(0, m.index)) && !/^\s*\d/.test(t.slice(m.index + m[0].length))) continue;
    out.push(w);
  }
  return out;
}

(async () => {
  const { srv, url } = await L.serve(), b = await L.launch();
  try {
    // ------------------------------------------------------------ (i) e (ii): le funzioni
    {
      const p = await L.open(b, url, { time: "2026-11-19T10:00:00+01:00", seed: L.base() });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      for (const lang of LINGUE) {
        L.eq(`${lang}: mesi lunghi`, await ev((l) => { setLang(l); return months(); }, lang), MESI[lang]);
        L.eq(`${lang}: mesi corti`, await ev((l) => { setLang(l); return monthsShort(); }, lang), MESI_CORTI[lang]);
        L.eq(`${lang}: giorni corti (domenica = 0)`, await ev((l) => { setLang(l); return wd(); }, lang), GIORNI[lang]);
        L.eq(`${lang}: giorni lunghi (domenica = 0)`, await ev((l) => { setLang(l); return wdl(); }, lang), GIORNI_LUNGHI[lang]);
        L.eq(`${lang}: iniziali del calendario (da lunedi')`, await ev((l) => { setLang(l); return wdInitials().join(""); }, lang), INIZIALI[lang]);
        for (const [giorno, per] of Object.entries(ATTESI)) {
          const [y, m, d] = giorno.split("-").map(Number), a = per[lang];
          const r = await ev(([l, y, m, d]) => { setLang(l); const x = new Date(y, m - 1, d); return [months()[x.getMonth()], monthsShort()[x.getMonth()], wd()[x.getDay()], wdl()[x.getDay()], fmtShort(x), fmtDM(x), fmtLong(x), fmtDate(x), withYear(x)]; }, [lang, y, m, d]);
          const nomi = ["mese", "mese corto", "giorno corto", "giorno lungo", "fmtShort", "fmtDM", "fmtLong", "fmtDate", "withYear"];
          nomi.forEach((n, i) => L.eq(`${lang} ${giorno}: ${n}`, Array.isArray(r) ? r[i] : r, a[i]));
        }
      }
      // senza lingua impostata ne' dizionari: il nome in italiano resta quello di prima
      L.eq("setLang('it') ripristina l'italiano", await ev(() => { setLang("it"); return fmtDate(new Date(2026, 10, 19)); }), "giovedì 19 novembre 2026");
      // le funzioni seguono LANG a ogni chiamata (non sono congelate all'avvio)
      L.eq("le funzioni seguono il cambio di lingua", await ev(() => { setLang("en"); const a = fmtShort(new Date(2026, 10, 19)); setLang("de"); const b = fmtShort(new Date(2026, 10, 19)); setLang("it"); return [a, b]; }), ["Thu 19 Nov", "Do 19. Nov"]);
      L.check("nessuna costante MONTHS/WD/WDL rimasta", await ev(() => typeof MONTHS === "undefined" && typeof WD === "undefined" && typeof WDL === "undefined"));
      await p.context().close();
    }

    // ------------------------------------------------------------ (iii) il disegno in ogni lingua
    const mese = (a, m, g = 1) => new Date(a, m, g).toISOString();
    const rem = (id, o) => ({ id, on: true, all: true, subs: [], rep: "mese", day: 5, h: 9, m: 0, we: "no", label: "", endMode: "mai", endCount: 12, endDate: null, start: mese(2026, 0), onceY: 2026, onceM: 5, ...o });
    const seed = L.base({
      subs: [L.sub({ id: "s1", name: "Netflix", total: 20, members: [{ name: "Luca", share: 5 }, { name: "Marta", share: 5 }], startDay: "2026-01-01" }),
        L.sub({ id: "s2", name: "Spotify", cat: "musica", total: 12, members: [{ name: "Luca", share: 3 }], startDay: "2026-01-01", renewalAlert: true, alertDays: 5, renewal: 12 })],
      reminders: [rem("r1", {}), rem("r2", { day: 31 }), rem("r3", { day: 0 }), rem("r4", { rep: "una", onceM: 7, onceY: 2026, h: 18, m: 30, label: "Rata" }), rem("r5", { we: "dopo", day: 14 })],
      payments: { "2026-10": { "s1|luca": { on: new Date(2026, 9, 8, 9).toISOString(), amount: 5 } } },
    });
    const SOLO_DATE = (lang) => { // parole italiane di mesi e giorni che NON appartengono anche alla lingua provata
      const proprie = new Set([...MESI[lang], ...MESI_CORTI[lang], ...GIORNI[lang], ...GIORNI_LUNGHI[lang]].map((x) => x.toLowerCase()));
      return [...MESI.it, ...MESI_CORTI.it, ...GIORNI.it, ...GIORNI_LUNGHI.it].filter((x) => !proprie.has(x.toLowerCase()));
    };
    for (const lang of LINGUE) {
      const dati = JSON.parse(JSON.stringify(seed)); dati.settings.lang = lang;
      const p = await L.open(b, url, { time: "2026-11-19T10:00:00+01:00", seed: dati });
      const ev = (fn, arg) => p.evaluate(fn, arg).catch((e) => "ERRORE: " + String(e.message).split("\n")[0]);
      // testo visibile + aria-label/title di una regione (selettore) come elenco di righe
      const leggi = (sel) => ev((s) => { const out = []; for (const r of document.querySelectorAll(s)) { out.push(r.innerText || r.textContent || ""); for (const e of [r, ...r.querySelectorAll("[aria-label],[title]")]) { const a = e.getAttribute("aria-label"), t = e.getAttribute("title"); if (a) out.push(a); if (t) out.push(t); } if (r.querySelectorAll) for (const t of r.querySelectorAll("svg text")) out.push(t.textContent); } return out.join("\n"); }, sel);
      const vietate = SOLO_DATE(lang).map((x) => x.toLowerCase());
      const pulito = (nome, t, attese = []) => {
        L.check(`${lang}: ${nome}: nessun "undefined"/"NaN"/"[object"`, !/undefined|NaN|\[object/.test(t), t.slice(0, 200));
        const trovate = italianeTrovate(lang, t, vietate);
        L.check(`${lang}: ${nome}: nessun mese o giorno italiano (se non anche della lingua)`, trovate.length === 0, [...new Set(trovate)]);
        for (const a of attese) L.check(`${lang}: ${nome}: contiene "${a}"`, t.includes(a), t.slice(0, 300));
      };
      L.eq(`${lang}: LANG`, await ev(() => LANG), lang);
      // la parola comune ("set" in inglese) non e' accettata come mese italiano: accanto a una cifra resta segnalata; "giu" o "ott" restano segnalati sempre
      if (lang === "en") L.eq("en: 'set' verbo inglese ammesso, '19 set', 'set 2026', 'ott' e 'settembre' no", [italianeTrovate("en", "You set it once", vietate), italianeTrovate("en", "19 set", vietate), italianeTrovate("en", "set 2026", vietate), italianeTrovate("en", "Reminder 19 ott", vietate), italianeTrovate("en", "settembre", vietate)], [[], ["set"], ["set"], ["ott"], ["settembre"]]);

      // Questo mese: titolo, mese del rinnovo, date di scadenza
      await ev(() => { tab = "mese"; render(); });
      pulito("Questo mese: titolo", await leggi("#top"), [`${MESI[lang][10][0].toUpperCase()}${MESI[lang][10].slice(1)} 2026`]);
      pulito("Questo mese", await leggi("#view"));
      // un mese passato con ritardi e il mese prima: i nomi dei mesi nelle righe e negli aria-label
      await ev(() => { view.y = 2026; view.m = 9; render(); });
      pulito("Questo mese (ottobre)", await leggi("#top, #view"), [MESI[lang][9]]);
      await ev(() => { view.y = 2026; view.m = 10; render(); });
      // Statistiche: asse dei mesi (6 mesi: giu..nov)
      await ev(() => { tab = "statistiche"; render(); });
      {
        const t = await leggi("#view");
        pulito("Statistiche", t, [MESI_CORTI[lang][10]]);
        const asse = await ev(() => [...document.querySelectorAll("#view .chart svg text")].map((x) => x.textContent).filter((x) => !/[\d.]/.test(x)));
        L.eq(`${lang}: Statistiche: asse dei 6 mesi`, asse, [5, 6, 7, 8, 9, 10].map((i) => MESI_CORTI[lang][i]));
      }
      // Promemoria: elenco con date, calendario (iniziali, titolo, note)
      await ev(() => { tab = "promemoria"; render(); });
      {
        const t = await leggi("#view");
        pulito("Promemoria", t);
        const ini = await ev(() => [...document.querySelectorAll("#view .cal .wk span")].map((x) => x.textContent).join(""));
        L.eq(`${lang}: Promemoria: iniziali del calendario`, ini, INIZIALI[lang]);
        const titolo = await ev(() => document.querySelector("#view .cal .calhead b").textContent);
        L.eq(`${lang}: Promemoria: titolo del calendario`, titolo, `${MESI[lang][10][0].toUpperCase()}${MESI[lang][10].slice(1)} 2026`);
        L.check(`${lang}: Promemoria: il 19 e' segnato "oggi" in modo tradotto (non in CSS italiano)`, await ev(() => { const e = document.querySelector("#view .cal .d.today"); return !!e && /\b19\b/.test(e.textContent); }));
        // il testo "oggi" sopra il giorno viene dall'attributo data-today (T("oggi")): in ogni lingua e' la traduzione vera del dizionario
        L.eq(`${lang}: Promemoria: data-today del giorno di oggi`, await ev(() => { const e = document.querySelector("#view .cal .d.today"); return e && e.getAttribute("data-today"); }), OGGI[lang]);
        L.eq(`${lang}: Promemoria: data-today segue il dizionario`, await ev(() => { const d = I18N[LANG === "it" ? "en" : LANG], prima = d["oggi"]; d["oggi"] = "X:oggi"; const r = (LANG === "it") ? "oggi" : (render(), document.querySelector("#view .cal .d.today").getAttribute("data-today")); d["oggi"] = prima; render(); return r; }), lang === "it" ? "oggi" : "X:oggi");
        // un giorno del calendario ha l'aria-label con data lunga nella lingua
        const al = await ev(() => { const e = document.querySelector("#view .cal .d.today"); return e && e.getAttribute("aria-label"); });
        const lungo = { it: "19 novembre", en: "19 November", de: "19. November", fr: "19 novembre", es: "19 de noviembre" }[lang];
        L.check(`${lang}: Promemoria: aria-label del giorno di oggi inizia con "${lungo}"`, typeof al === "string" && al.startsWith(lungo), al);
      }
      // il foglio del promemoria: nota del calendario in vari mesi/promemoria
      for (const [idx, passi, nome] of [[1, 0, "giorno 31 a novembre"], [1, 1, "giorno 31 a dicembre"], [1, -9, "giorno 31 a febbraio"], [2, 0, "ultimo giorno"], [0, 0, "giorno 5"], [3, 0, "una volta"], [3, 2, "una volta, altro mese"], [4, -11, "prima dell'inizio"]]) {
        await ev(([ix, k]) => { editReminder(S.reminders[ix]); for (let n = 0; n < Math.abs(k); n++) document.querySelectorAll("#sheet .calhead button")[k < 0 ? 0 : 1].click(); }, [idx, passi]);
        const t = await leggi("#sheet .cal, #sheet .calnote, #sheet .secfoot");
        pulito(`foglio promemoria (${nome})`, t);
        await ev(() => closeSheet());
      }
      // nomi in lettere intere nelle note: il mese e il giorno della lingua compaiono
      await ev(() => { editReminder(S.reminders[2]); });
      {
        const nota = await ev(() => { const e = document.querySelector("#sheet .calnote"); return e ? e.innerText : ""; });
        L.check(`${lang}: nota del calendario ("ultimo giorno") ha il mese ${MESI[lang][10]} e un giorno della lingua`, nota.includes(MESI[lang][10]) && GIORNI[lang].some((g) => nota.includes(g)), nota);
        await ev(() => closeSheet());
      }
      // notifiche e messaggi: date nella lingua dell'app
      {
        const msg = await ev(() => { const p = peopleFor(2026, 10).find((x) => x.name === "Luca"); return p ? messageFor(p, p.items.filter((i) => !i.paid), 2026, 10, [{ sub: p.items[0].sub, y: 2026, m: 8, share: 5, late: 0, due: new Date(2026, 8, 5) }]) : "(nessuno)"; });
        pulito("messaggio agli amici", String(msg), [MESI[lang][10]]);
        const lista = await ev(() => buildSchedule().map((x) => x.title + "\n" + x.body).join("\n"));
        pulito("notifiche programmate", String(lista));
      }
      // nulla di tradotto/formattato nei dati salvati
      {
        const salvato = JSON.stringify(await L.S(p));
        const nomiDate = [...MESI[lang], ...MESI_CORTI[lang], ...GIORNI_LUNGHI[lang]].filter((x) => x.length > 3 && !MESI.it.includes(x));
        L.check(`${lang}: i dati salvati non contengono nomi di mesi/giorni`, nomiDate.every((x) => !salvato.includes(x)), nomiDate.filter((x) => salvato.includes(x)));
        const csv = await ev(() => paymentsCSV());
        L.check(`${lang}: il CSV ha le date in formato fisso (nessun nome di mese)`, typeof csv === "string" && csv.length > 20 && !/[A-Za-zÀ-ÿ]{3,}\s+\d{1,2}\b/.test(csv.split("\n").slice(1).join("\n")) && !MESI.it.some((x) => csv.split("\n").slice(1).join("\n").includes(x)), csv.slice(0, 200));
      }
      L.eq(`${lang}: nessun errore in console`, p.errors, []);
      await p.context().close();
    }
  } finally { await b.close(); srv.close(); }
  L.summary("date per lingua");
})();
