// Prove di carico: 200 abbonamenti, 50 persone, 5 anni di pagamenti; limite di spazio del localStorage.
const L = require('./lib');
const D = require('./data');
(async () => {
  const browser = await L.launch();
  const ENV = { cpu: 'macchina di prova senza limitazione CPU' };
  const seed = D.stress({ nSubs: 200, nPeople: 50, years: 5, membersPer: 4 });
  const json = JSON.stringify(seed);
  L.info('dimensione dati 200 abb / 50 persone / 5 anni', `${(json.length / 1048576).toFixed(2)} milioni di caratteri, ${Object.values(seed.payments).reduce((a, o) => a + Object.keys(o).length, 0)} pagamenti`);

  // --- caricamento ---
  const base = await L.openApp(browser, { seed: D.base(), noWait: false });
  const baseNav = await base.page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.domContentLoadedEventEnd; });
  await base.ctx.close();
  const big = await L.openApp(browser, { seed: json });
  const { page } = big;
  const reqs = []; page.on('request', (r) => { if (!r.url().startsWith(L.BASE)) reqs.push(r.url()); });
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.domContentLoadedEventEnd; });
  L.info('avvio (DOMContentLoaded) vuoto vs 200/50/5a', `${baseNav.toFixed(0)} ms vs ${nav.toFixed(0)} ms`);
  L.check('avvio con dati grandi sotto 1500 ms (pc di prova)', nav < 1500, `${nav.toFixed(0)} ms`);
  L.check('avvio con dati grandi sotto 600 ms (budget telefono medio, CPU 4x piu lenta ~ 2400 ms)', nav < 600, `${nav.toFixed(0)} ms`);

  // --- tempo di disegno di ogni scheda ---
  const tabs = ['mese', 'abbonamenti', 'statistiche', 'promemoria', 'impostazioni'];
  const times = {};
  for (const t of tabs) {
    times[t] = await page.evaluate((t) => { tab = t; settledSnap.key = ''; const a = performance.now(); render(); return performance.now() - a; }, t);
    L.check(`disegno scheda ${t} sotto 200 ms`, times[t] < 200, `${times[t].toFixed(0)} ms`);
  }
  // mese per mese (le "arretrati" guardano indietro fino a 5 anni a ogni disegno)
  const mesi = await page.evaluate(() => { tab = 'mese'; const r = []; for (let k = 0; k < 6; k++) { view.y = now().getFullYear(); view.m = now().getMonth() - k; const a = performance.now(); render(); r.push(performance.now() - a); } return r; });
  L.info('disegno "Questo mese" per 6 mesi', mesi.map((x) => x.toFixed(0)).join(', ') + ' ms');
  L.check('"Questo mese" sotto 200 ms', Math.max(...mesi) < 200, `max ${Math.max(...mesi).toFixed(0)} ms`);
  const notif = await page.evaluate(() => { const a = performance.now(); try { buildSchedule(); } catch (e) { return 'ERR ' + e.message; } return performance.now() - a; });
  L.info('buildSchedule() (calcolo notifiche)', typeof notif === 'number' ? notif.toFixed(0) + ' ms' : notif);

  // --- salvataggio (JSON.stringify + localStorage a ogni tocco) ---
  await page.evaluate(() => { tab = 'mese'; view.y = now().getFullYear(); view.m = now().getMonth(); render(); });
  const sv = await page.evaluate(() => { const a = performance.now(); save(); return performance.now() - a; });
  L.check('save() sotto 100 ms', sv < 100, `${sv.toFixed(0)} ms`);
  // tocco reale su una spunta: tempo dal click al ridisegno
  const click = await page.evaluate(() => { const b = document.querySelector('.ck'); if (!b) return null; const a = performance.now(); b.click(); return performance.now() - a; });
  L.check('un tocco su una spunta (click+save+render) sotto 250 ms', click !== null && click < 250, click === null ? 'nessuna spunta trovata' : `${click.toFixed(0)} ms`);
  // lunghezza della pagina
  const dom = await page.evaluate(() => ({ nodes: document.getElementsByTagName('*').length, rows: document.querySelectorAll('.row').length }));
  L.info('nodi DOM nella scheda Questo mese', JSON.stringify(dom));
  await page.evaluate(() => { tab = 'abbonamenti'; render(); });
  const dom2 = await page.evaluate(() => ({ nodes: document.getElementsByTagName('*').length, svgs: document.querySelectorAll('svg').length }));
  L.info('nodi DOM nella scheda Abbonamenti (200 righe)', JSON.stringify(dom2));

  // --- memoria ---
  const cdp = await big.ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
  const m = await cdp.send('Performance.getMetrics').catch(() => null);
  const get = (n) => m && ((m.metrics.find((x) => x.name === n) || {}).value);
  if (m) L.info('memoria JS usata', `${(get('JSHeapUsedSize') / 1048576).toFixed(1)} MB, nodi DOM ${get('Nodes')}`);
  if (m) L.check('memoria JS sotto 100 MB', get('JSHeapUsedSize') < 100 * 1048576, `${(get('JSHeapUsedSize') / 1048576).toFixed(1)} MB`);
  // perdita di memoria: 30 cambi di scheda
  await page.evaluate(() => { for (let i = 0; i < 30; i++) for (const t of ['mese', 'abbonamenti', 'statistiche']) { tab = t; render(); } });
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
  const m2 = await cdp.send('Performance.getMetrics').catch(() => null);
  if (m && m2) { const d = ((m2.metrics.find((x) => x.name === 'JSHeapUsedSize').value - get('JSHeapUsedSize')) / 1048576); L.check('nessuna crescita di memoria dopo 90 ridisegni (<5 MB)', d < 5, `${d.toFixed(2)} MB`); }
  L.check('nessuna richiesta verso siti esterni senza azione dell\'utente', reqs.length === 0, reqs.slice(0, 3).join(' '));
  const pr = await L.problems(page, big.errors);
  L.check('nessun errore in console / promise rifiutate (carico)', pr.length === 0, pr.join(' | '));
  await big.ctx.close();

  // --- limite del localStorage ---
  // quanti anni stanno nei ~5 milioni di caratteri?
  for (const years of [5, 8, 10]) {
    const s = JSON.stringify(D.stress({ nSubs: 200, nPeople: 50, years, membersPer: 4 }));
    L.info(`dati 200/50/${years} anni`, `${(s.length / 1e6).toFixed(2)} M caratteri (limite Chrome ~5.2 M)`);
  }
  const q = await L.openApp(browser, { seed: D.stress({ nSubs: 6, nPeople: 4, years: 1, membersPer: 3 }) });
  const qp = q.page;
  await qp.evaluate(() => { tab = 'mese'; view.y = now().getFullYear(); view.m = now().getMonth(); render(); });
  // riempie lo spazio che resta, lasciandone pochissimo
  const free = await qp.evaluate(() => {
    const chunk = (n) => 'x'.repeat(n);
    let n = 1 << 20; let used = 0;
    while (n >= 1) { try { localStorage.setItem('zz' + used, chunk(n)); used++; } catch (e) { n = n >> 1; } }
    // ora e pieno: libera solo 20 caratteri
    const k = 'zz' + (used - 1); const v = localStorage.getItem(k); localStorage.setItem(k, v.slice(0, v.length - 20)); return v.length;
  });
  const before = await qp.evaluate((K) => localStorage.getItem(K).length, L.KEY);
  const uiBefore = await qp.evaluate(() => document.querySelectorAll('.ck.on').length);
  const clicked = await qp.evaluate(() => { const b = document.querySelector('.ck:not(.on)'); if (!b) return false; b.click(); return true; });
  await qp.waitForTimeout(300);
  const after = await qp.evaluate((K) => localStorage.getItem(K).length, L.KEY);
  const uiAfter = await qp.evaluate(() => document.querySelectorAll('.ck.on').length);
  const toastTxt = await qp.evaluate(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
  const memStored = await qp.evaluate(() => JSON.stringify(S).length);
  L.info('prova quota: spunta cliccata', `${clicked}; spunte sullo schermo ${uiBefore} -> ${uiAfter}; dati salvati ${before} -> ${after} caratteri; dati in memoria ${memStored}`);
  L.check('quota piena: l\'app avvisa che il salvataggio e fallito', toastTxt !== '', toastTxt ? `avviso: "${toastTxt}"` : 'nessun avviso: la spunta compare ma non viene salvata (perdita silenziosa)');
  L.check('quota piena: lo schermo non mostra una spunta che non e stata salvata', !(clicked && uiAfter > uiBefore && after === before), `schermo mostra ${uiAfter} spunte, salvati ${after === before ? 'dati vecchi' : 'dati nuovi'}`);
  await qp.reload(); await L.waitReady(qp);
  const uiReload = await qp.evaluate(() => document.querySelectorAll('.ck.on').length);
  L.check('dopo il riavvio la spunta e ancora li', uiReload === uiAfter, `spunte dopo il riavvio ${uiReload} (prima del riavvio ${uiAfter})`);
  const intact = await qp.evaluate((K) => { try { const j = JSON.parse(localStorage.getItem(K)); return j.v === 1 && j.subs.length === 6; } catch (e) { return false; } }, L.KEY);
  L.check('quota piena: i dati gia salvati restano integri (non corrotti)', intact);
  await qp.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('zz')) localStorage.removeItem(k); });
  await q.ctx.close();

  // --- dati corrotti / troncati all'avvio ---
  for (const [name, val] of [['JSON troncato', json.slice(0, 5000)], ['stringa vuota', ''], ['null in testo', 'null'], ['array', '[]'], ['versione 2', JSON.stringify({ v: 2, subs: [] })]]) {
    const r = await L.openApp(browser, { seed: val });
    const ok = await r.page.evaluate(() => Array.isArray(S.subs));
    const pr2 = await L.problems(r.page, r.errors);
    L.check(`avvio con dati: ${name}`, ok && pr2.length === 0, pr2.join(' | '));
    if (name === 'JSON troncato') {
      const kept = await r.page.evaluate((K) => localStorage.getItem(K).length, L.KEY);
      await r.page.evaluate(() => { S.settings.sign = 'x'; save(); });
      const afterSave = await r.page.evaluate((K) => localStorage.getItem(K).length, L.KEY);
      const copies = await r.page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'qa.data.v1'));
      L.check('dati rovinati: al primo salvataggio i vecchi dati restano recuperabili (copia di sicurezza)', copies.length > 0, `prima ${kept} caratteri, dopo il salvataggio ${afterSave}; altre chiavi: ${copies.join(',') || 'nessuna'} (dati vecchi persi)`);
    }
    await r.ctx.close();
  }
  await browser.close();
  L.summary();
})().catch((e) => { console.log('FAIL errore-interno-01-stress - ' + e.stack); process.exit(1); });
