// Prove con dati estremi: stato vuoto, nomi lunghi/emoji/arabo/Zalgo, importi strani, virgola/punto, fusi orari, date lontane.
const L = require('./lib');
const D = require('./data');

const BAD = /NaN|undefined|Infinity|\[object|null\b/;
const TABS = ['mese', 'abbonamenti', 'statistiche', 'promemoria', 'impostazioni'];

async function badText(page) { return page.evaluate((src) => { const t = document.body.innerText; const m = t.match(new RegExp(src)); return m ? m[0] + ' ... ' + t.slice(Math.max(0, t.indexOf(m[0]) - 30), t.indexOf(m[0]) + 30).replace(/\n/g, ' / ') : ''; }, BAD.source); }
/** elementi che escono dallo schermo in larghezza + testo tagliato senza puntini */
async function overflow(page) {
  return page.evaluate(() => {
    const W = innerWidth, res = { page: document.documentElement.scrollWidth - W, views: [], out: [], clipped: [] };
    for (const id of ['view', 'shBody']) { const e = document.getElementById(id); if (e && e.offsetParent !== null) res.views.push(id + ':' + (e.scrollWidth - e.clientWidth)); }
    const dentroScorri = (e) => { const b = e.parentElement && e.parentElement.closest('.scorri'); return !!b; }; // il testo che scorre dentro la sua casella (.scorri > .sc-in) non esce dallo schermo: la casella e' tagliata, e la casella stessa e' controllata
    const skip = (e) => e.closest('#deco, .tiles, #lock, .toast') || e.tagName === 'OPTION' || getComputedStyle(e).visibility === 'hidden'; // le voci di un menu a tendina chiuso (select) non hanno una posizione nella pagina
    for (const e of document.querySelectorAll('#app *, #sheet *')) {
      if (skip(e) || e.closest('[hidden]')) continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      if (r.right > W + 1 && !e.closest('svg') && !dentroScorri(e)) { res.out.push(e.tagName + '.' + e.className + ' ' + Math.round(r.right)); if (res.out.length > 4) break; }
    }
    for (const e of document.querySelectorAll('#app *, #sheet *')) {
      if (skip(e) || e.closest('[hidden]')) continue;
      const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own.length) continue;
      const cs = getComputedStyle(e); if (cs.textOverflow === 'ellipsis') continue;
      { const sc = e.closest('.scorri'); if (sc && (/^scorri/.test(cs.animationName) || getComputedStyle(sc).overflowX === 'auto') && sc.scrollWidth > sc.clientWidth) continue; } // il testo scorre dentro la casella (animato, o a mano con "Riduci movimento"): non e' tagliato
      const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect();
      let a = e.parentElement; while (a && getComputedStyle(a).overflow === 'visible') a = a.parentElement;
      if (!a) continue; const ar = a.getBoundingClientRect();
      if (tr.right > ar.right + 1 || tr.left < ar.left - 1) { res.clipped.push((e.className || e.tagName) + ': ' + e.textContent.trim().slice(0, 25) + ' (' + Math.round(tr.right - ar.right) + 'px)'); if (res.clipped.length > 4) break; }
    }
    return res;
  });
}
const okOverflow = (o) => o.page <= 0 && o.views.every((v) => +v.split(':')[1] <= 0) && !o.out.length;

(async () => {
  const browser = await L.launch();

  // ---------- 1. stato vuoto + tutorial ----------
  {
    const r = await L.openApp(browser, { seed: null, noWait: true });
    const { page } = r;
    await L.waitReady(page);
    const tut = await page.evaluate(() => !document.getElementById('tut').hidden);
    L.check('primo avvio senza dati: compare il tutorial', tut);
    const vid = await page.evaluate(() => { const v = document.querySelector('#tut video'); return v ? { src: v.getAttribute('src'), err: v.error && v.error.code } : null; });
    L.info('video tutorial', JSON.stringify(vid));
    await page.getByRole('button', { name: 'Salta' }).click();
    for (let i = 0; i < 5; i++) { await L.goTab(page, i); const bt = await badText(page); L.check(`stato vuoto, scheda ${TABS[i]}: nessun NaN/undefined`, !bt, bt); const o = await overflow(page); L.check(`stato vuoto, scheda ${TABS[i]}: niente scorrimento orizzontale`, okOverflow(o), JSON.stringify(o)); }
    const pr = await L.problems(page, r.errors); L.check('stato vuoto: nessun errore', pr.length === 0, pr.join(' | '));
    await r.ctx.close();
  }

  // ---------- 2. nomi estremi ----------
  const NAMES = {
    'lungo 200 senza spazi': 'A'.repeat(200),
    'lungo con spazi': 'Spotify Family Premium '.repeat(9).trim(),
    'emoji': '🎵🎶'.repeat(40) + '👨‍👩‍👧‍👦'.repeat(10),
    'arabo (RTL)': 'اشتراك عائلي لخدمة الموسيقى والبث '.repeat(6).trim(),
    'Zalgo': 'Z̷̧̛͎a̸͙͌l̶̙̈g̵̱̎o̷̰̅'.repeat(14),
  };
  for (const width of [390, 320]) {
    const seed = D.base();
    let i = 0;
    const created = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString();
    for (const [k, nm] of Object.entries(NAMES)) {
      seed.subs.push({ id: 'n' + i, name: nm, cat: 'altro', total: 30, cycle: 1, renewal: 1, split: 'rate', members: [{ name: nm, share: 10 }, { name: 'Giulia', share: 5 }], history: [], createdAt: created, billingDay: 3, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null });
      seed.contacts[nm.toLowerCase()] = '079 123 45 67';
      i++;
    }
    seed.reminders.push({ id: 'rr', day: 3, h: 9, m: 0, we: 'no', rep: 'mese', onceY: 2026, onceM: 0, endMode: 'mai', endCount: 12, endDate: null, start: created, label: NAMES['lungo con spazi'], all: true, subs: [], on: true });
    const r = await L.openApp(browser, { seed, ctx: { viewport: { width, height: 800 } } });
    const { page } = r;
    for (let t = 0; t < 5; t++) {
      await L.goTab(page, t);
      const o = await overflow(page); const bt = await badText(page);
      L.check(`nomi estremi @${width}px, scheda ${TABS[t]}: nessun sbordo orizzontale`, okOverflow(o), JSON.stringify({ p: o.page, v: o.views, out: o.out }));
      L.check(`nomi estremi @${width}px, scheda ${TABS[t]}: nessun testo tagliato senza "..."`, o.clipped.length === 0, o.clipped.join(' | '));
      if (bt) L.fail(`nomi estremi @${width}px ${TABS[t]}: testo anomalo`, bt);
    }
    // foglio di modifica di ogni nome
    await L.goTab(page, 1);
    const n = await page.locator('#view .row.tap').count();
    for (let k = 0; k < Math.min(n, 5); k++) {
      await L.goTab(page, 1);
      await page.locator('#view .row.tap').nth(k).click();
      await page.waitForTimeout(150);
      const o = await overflow(page);
      L.check(`foglio modifica ${Object.keys(NAMES)[k]} @${width}px: nessun sbordo`, okOverflow(o) , JSON.stringify({ p: o.page, v: o.views, out: o.out }));
      await page.click('#shCancel'); await page.waitForTimeout(100);
    }
    // messaggio WhatsApp: testo prodotto con nomi lunghi
    const msg = await page.evaluate(() => { const p = peopleFor(now().getFullYear(), now().getMonth() - 1)[0]; return messageFor(p, p.items, now().getFullYear(), now().getMonth() - 1).length; });
    if (width === 390) L.info('lunghezza messaggio WhatsApp con nome da 200 caratteri', msg + ' caratteri (wa.me accetta ~2000 nella URL)');
    const pr = await L.problems(page, r.errors); L.check(`nomi estremi @${width}px: nessun errore in console`, pr.length === 0, pr.join(' | '));
    if (width === 390) { await page.screenshot({ path: L.path.join(__dirname, 'out', 'nomi-estremi-390.png') }).catch(() => {}); }
    await r.ctx.close();
  }

  // ---------- 3. importi estremi ----------
  {
    const amounts = [0, 0.01, 0.05, 99999.95, 33.333333, 1234567.89, 1e21];
    const seed = D.base(); const created = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    amounts.forEach((a, i) => seed.subs.push({ id: 'a' + i, name: 'Importo ' + a, cat: 'altro', total: a, cycle: 1, renewal: 1, split: 'rate', members: [{ name: 'Persona' + i, share: a / 2 }], history: [], createdAt: created, billingDay: 3, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null }));
    for (const width of [390, 320]) {
      const r = await L.openApp(browser, { seed, ctx: { viewport: { width, height: 800 } } });
      for (let t = 0; t < 5; t++) {
        await L.goTab(r.page, t);
        const o = await overflow(r.page); const bt = await badText(r.page);
        L.check(`importi estremi @${width}px ${TABS[t]}: nessun sbordo`, okOverflow(o) && !bt, JSON.stringify({ p: o.page, out: o.out }) + ' ' + bt);
      }
      const shown = await r.page.evaluate(() => [0, 0.01, 0.05, 99999.95, 33.333333, 1234567.89, 1e21].map((x) => chf(x)));
      if (width === 390) L.info('formattazione chf()', shown.join(' | '));
      const pr = await L.problems(r.page, r.errors); L.check(`importi estremi @${width}px: nessun errore`, pr.length === 0, pr.join(' | '));
      await r.ctx.close();
    }
  }

  // ---------- 4. virgola o punto ----------
  {
    const r = await L.openApp(browser, { seed: D.base() });
    const { page } = r;
    const cases = [['5,75', 5.75], ['5.75', 5.75], ['0,01', 0.01], ['0.01', 0.01], ["1'234.50", 1234.5], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['1 234,50', 1234.5], ['5,', 5], [',5', 0.5], ['99999,95', 99999.95], ['5.75 CHF', 5.75], ['CHF 5.75', 5.75], ['CHF 5,75', 5.75], ['5,75 €', 5.75], ['€ 5,75', 5.75], ['1.000', 1000], ['1,000', 1000], ['12,3456', 12.3456], ['-5', 0], ['abc', 0], ['', 0], ['1e3', 0], ['٥٫٧٥', 5.75]];
    for (const [inp, exp] of cases) {
      const v = await page.evaluate((s) => parseAmount(s), inp);
      L.check(`parseAmount("${inp}") = ${exp}`, Math.abs(v - exp) < 1e-9, `risultato ${v}`);
    }
    // prova vera dalla tastiera: "5,75" nel campo costo e nella quota
    await L.goTab(page, 1);
    await page.getByRole('button', { name: '+' }).first().click().catch(() => {});
    await page.waitForTimeout(200);
    const open = await page.evaluate(() => !document.getElementById('sheet').hidden);
    if (!open) { await page.evaluate(() => editSub(null)); await page.waitForTimeout(200); }
    await page.fill('#fName', 'Prova virgola');
    await page.fill('input[aria-label="Costo"]', '11,50');
    await page.fill('input[aria-label="Nome persona"]', 'Marco');
    await page.fill('input[aria-label="Quota"]', '5,75');
    const note = await page.textContent('#mineNote');
    L.check('foglio nuovo abbonamento: costo "11,50" e quota "5,75" danno "La tua quota: CHF 5.75"', /CHF 5\.75/.test(note), note);
    const dis = await page.evaluate(() => document.getElementById('shSave').disabled);
    L.check('foglio nuovo abbonamento: "Salva" attivo con dati validi', !dis);
    // testo non numerico nel costo
    await page.fill('input[aria-label="Costo"]', 'abc');
    const dis2 = await page.evaluate(() => document.getElementById('shSave').disabled);
    L.check('costo non numerico: "Salva" disattivato', dis2);
    await page.fill('input[aria-label="Costo"]', '11,50');
    // date lontanissime
    const t0 = Date.now();
    await page.evaluate(() => { const i = document.getElementById('fStart'); i.value = '0001-01-01'; i.dispatchEvent(new Event('change')); });
    const ms = Date.now() - t0;
    L.info('data di inizio 0001-01-01: ridisegno del foglio', `${ms} ms`);
    const label = await page.evaluate(() => [...document.querySelectorAll('#shBody label')].map((l) => l.textContent).find((t) => /mesi passati|mese scorso/.test(t)) || '');
    L.info('data di inizio 0001-01-01: avviso', label);
    const t1 = Date.now();
    await page.evaluate(() => document.getElementById('shSave').click());
    await page.waitForTimeout(500);
    const saveMs = await page.evaluate(() => 0); void saveMs;
    const total = Date.now() - t1;
    const stored = await page.evaluate((K) => { const j = JSON.parse(localStorage.getItem(K)); return { subs: j.subs.length, pay: Object.values(j.payments).reduce((a, o) => a + Object.keys(o).length, 0), size: localStorage.getItem(K).length }; }, L.KEY).catch((e) => ({ err: e.message }));
    L.check('abbonamento con inizio nell\'anno 1 (o 1900): salvataggio sotto 3 s e dati contenuti', total < 3000 && (stored.size || 0) < 500000, `tempo ${total} ms, ${JSON.stringify(stored)}`);
    const pr = await L.problems(page, r.errors); L.check('prova virgola/date: nessun errore', pr.length === 0, pr.join(' | '));
    await r.ctx.close();
  }

  // ---------- 5. fusi orari, lingue, giorni del cambio ora, date lontane ----------
  {
    // Con la lingua "auto" i nomi di mesi e giorni seguono la lingua del telefono (pickLang): attese scritte qui per ogni lingua (titolo del mese: iniziale maiuscola;
    // giorno breve di "Pagato il": domenica = 0; `punto` = punto dopo il giorno, solo in tedesco: "So 29. Mär").
    const LANG_DEL_TELEFONO = { it: 'it', de: 'de', fr: 'fr', es: 'es', en: 'en' };
    const NOMI = {
      it: { mesi: ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'], giorni: ['dom','lun','mar','mer','gio','ven','sab'], punto: '' },
      en: { mesi: ['January','February','March','April','May','June','July','August','September','October','November','December'], giorni: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], punto: '' },
      de: { mesi: ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'], giorni: ['So','Mo','Di','Mi','Do','Fr','Sa'], punto: '.' },
      fr: { mesi: ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'], giorni: ['dim','lun','mar','mer','jeu','ven','sam'], punto: '' },
    };
    const small = (nowDate) => D.stress({ nSubs: 6, nPeople: 4, years: 1, membersPer: 3, now: nowDate });
    const cases = [
      ['Europe/Zurich', 'de-CH', '2026-03-29T12:00:00+02:00', 'passa all\'ora legale'],
      ['Europe/Zurich', 'it-CH', '2026-10-25T12:00:00+01:00', 'torna all\'ora solare'],
      ['Europe/Zurich', 'it-IT', '2026-12-31T23:30:00+01:00', 'ultimo giorno dell\'anno, 23:30'],
      ['Europe/Zurich', 'fr-CH', '2027-03-01T00:10:00+01:00', '1 marzo, 00:10'],
      ['America/Los_Angeles', 'en-US', '2026-03-08T12:00:00-07:00', 'passa all\'ora legale (LA)'],
      ['America/Los_Angeles', 'en-US', '2026-11-01T12:00:00-08:00', 'torna all\'ora solare (LA)'],
      ['Pacific/Auckland', 'en-NZ', '2026-09-27T12:00:00+13:00', 'passa all\'ora legale (Auckland)'],
      ['Pacific/Auckland', 'en-NZ', '2026-12-31T23:59:00+13:00', 'Auckland, 23:59 del 31 dicembre'],
      ['Pacific/Kiritimati', 'en-US', '2026-02-28T23:30:00+14:00', 'UTC+14, 28 febbraio'],
      ['Pacific/Pago_Pago', 'en-US', '2028-02-29T12:00:00-11:00', 'UTC-11, 29 febbraio bisestile'],
      ['Europe/Zurich', 'ar-EG', '2026-06-15T12:00:00+02:00', 'lingua araba del telefono'],
      ['Europe/Zurich', 'it-IT', '1970-01-01T00:00:00+01:00', 'orologio del telefono al 1970'],
      ['Europe/Zurich', 'it-IT', '2000-01-01T12:00:00+01:00', 'orologio del telefono al 2000 (prima dei dati)'],
      ['Europe/Zurich', 'it-IT', '2099-12-31T12:00:00+01:00', 'orologio del telefono al 2099'],
      ['Europe/Zurich', 'it-IT', '2038-01-19T03:14:08+01:00', 'orologio al limite del 2038'],
    ];
    for (const [tz, loc, iso, label] of cases) {
      const ms = Date.parse(iso);
      const nd = new Date(ms);
      // le date dei dati sono quelle dell'orologio "finto" nel suo fuso: ricalcolate dentro la pagina
      const probe = await browser.newContext({ timezoneId: tz }); const pp = await probe.newPage();
      const ymd = await pp.evaluate((m) => { const d = new Date(m); return [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]; }, ms); await probe.close();
      const seedNow = new Date(ymd[0], ymd[1], ymd[2]);
      const r = await L.openApp(browser, { seed: small(seedNow), now: ms, ctx: { timezoneId: tz, locale: loc } });
      const { page } = r;
      const res = await page.evaluate(() => ({ title: document.querySelector('#top h1').textContent, y: now().getFullYear(), m: now().getMonth(), d: now().getDate() }));
      const lg = LANG_DEL_TELEFONO[loc.split('-')[0]] || 'en'; // la lingua scelta dall'app in "auto" per il locale del telefono (it, de, fr, en; ar e le altre -> en)
      const expTitle = NOMI[lg].mesi[ymd[1]] + ' ' + ymd[0];
      L.check(`${tz} ${loc} ${label}: il titolo e il mese giusto`, res.title === expTitle, `${res.title} (atteso ${expTitle})`);
      for (let t = 0; t < 5; t++) { await L.goTab(page, t); const bt = await badText(page); if (bt) L.fail(`${tz} ${label} ${TABS[t]}: testo anomalo`, bt); }
      await L.goTab(page, 3);
      const today = await page.evaluate(() => { const e = document.querySelector('.d.today'); return e ? e.textContent.replace('oggi', '').trim() : null; });
      L.check(`${tz} ${label}: "oggi" nel calendario = giorno ${ymd[2]}`, today === String(ymd[2]), `trovato ${today}`);
      // segna un pagamento e controlla "Pagato il"
      await L.goTab(page, 0);
      const paidInfo = await page.evaluate(() => { const b = document.querySelector('.ck:not(.on)'); if (!b) return null; b.click(); const c = document.querySelector('.ck.on'); return c ? c.title : 'nessuna spunta'; });
      if (paidInfo) { const expD = `${NOMI[lg].giorni[new Date(ymd[0], ymd[1], ymd[2]).getDay()]} ${ymd[2]}${NOMI[lg].punto}`; L.check(`${tz} ${label}: "Pagato il" mostra il giorno locale`, paidInfo.includes(expD), `${paidInfo} (atteso ...${expD})`); }
      // promemoria alle 02:30 nel giorno del cambio ora
      const rem = await page.evaluate(() => { const r = { day: now().getDate(), h: 2, m: 30, we: 'no', rep: 'mese', onceY: now().getFullYear(), onceM: now().getMonth(), endMode: 'mai', endCount: 12, endDate: null, start: new Date(now().getFullYear(), now().getMonth() - 2, 1).toISOString(), label: '', all: true, subs: [], on: true }; const d = occurrence(r, now().getFullYear(), now().getMonth()); return { d: d.getDate(), h: d.getHours(), valid: !isNaN(d) }; });
      L.check(`${tz} ${label}: promemoria alle 02:30 ha una data valida`, rem.valid, JSON.stringify(rem));
      await page.evaluate(() => { tab = 'statistiche'; render(); });
      const pr = await L.problems(page, r.errors); L.check(`${tz} ${loc} ${label}: nessun errore`, pr.length === 0, pr.join(' | '));
      await r.ctx.close();
    }
  }
  await browser.close();
  L.summary();
})().catch((e) => { console.log('FAIL errore-interno-02-edge - ' + e.stack); process.exit(1); });
