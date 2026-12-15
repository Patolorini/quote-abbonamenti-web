// Accessibilita: tastiera, focus, nomi per lettore di schermo, "riduci movimento", zoom, schermi stretti.
const L = require('./lib');
const D = require('./data');
const TABS = ['mese', 'abbonamenti', 'statistiche', 'promemoria', 'impostazioni'];
const THEMES = ['predefinito', 'mare', 'sakura', 'stelle', 'aurora', 'autunno', 'neve'];
const seed = (extra) => { const d = D.stress({ nSubs: 6, nPeople: 4, years: 1, membersPer: 3, paidRatio: 0.7, settings: extra }); d.contacts = { marco: '079 123 45 67' }; d.subs[0].name = 'Spotify Family'; d.subs[1].name = 'Netflix'; return d; };

async function clickableNotFocusable(page) {
  return page.evaluate(() => {
    const res = [];
    for (const e of document.querySelectorAll('#app *, #sheet *')) {
      if (e.closest('[hidden], #deco, svg')) continue;
      const cs = getComputedStyle(e); if (cs.cursor !== 'pointer' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (e.matches('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), label')) continue;
      if (e.matches('[role="radio"]') && e.closest('[role="radiogroup"] ')?.querySelector('[role="radio"][tabindex="0"]')) continue; // gruppo di scelta: un Tab entra, le frecce scorrono le voci
      if (e.closest('button, a[href], label, [role="button"], [role="checkbox"]')) continue; // dentro un elemento che si raggiunge con Tab
      if (e.querySelector('button, input, select, a[href]') && !e.matches('.row')) continue;
      if (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer' && e.parentElement.matches('.row.tap')) continue; // figlio di una riga: si conta la riga
      res.push((e.className || e.tagName) + ': ' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40));
    }
    return res;
  });
}
async function focusInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement; if (!a || a === document.body) return null;
    const cs = getComputedStyle(a), r = a.getBoundingClientRect();
    const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && cs.outlineColor !== 'transparent') || (cs.boxShadow && cs.boxShadow !== 'none');
    return { sel: a.tagName.toLowerCase() + (a.className ? '.' + String(a.className).trim().split(/\s+/).join('.') : '') + (a.id ? '#' + a.id : ''), name: (a.getAttribute('aria-label') || a.textContent || a.placeholder || '').trim().slice(0, 30), visible, inSheet: !!a.closest('#sheet'), inApp: !!a.closest('#app'), inTut: !!a.closest('#tut'), inLock: !!a.closest('#lock'), w: r.width, h: r.height };
  });
}
async function axNames(page, ctx) {
  const cdp = await ctx.newCDPSession(page); await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const bad = [], names = new Map();
  for (const n of nodes) {
    if (n.ignored) continue; const role = n.role && n.role.value; const name = (n.name && n.name.value || '').trim();
    if (['button', 'textbox', 'combobox', 'checkbox', 'switch', 'radio', 'slider', 'spinbutton', 'link', 'menuitem', 'tab'].includes(role)) {
      if (!name) bad.push(role + ' senza nome'); else if (name.length <= 2 && !/[a-z0-9]/i.test(name)) bad.push(`${role} "${name}" (solo simbolo)`);
      if (role === 'checkbox' || role === 'button') names.set(name, (names.get(name) || 0) + 1);
    }
  }
  const dup = [...names].filter(([k, v]) => v > 1 && k).map(([k, v]) => `"${k}" x${v}`);
  await cdp.detach(); return { bad, dup };
}

(async () => {
  const browser = await L.launch();
  // ---------- viewport e orientamento ----------
  const html = require('fs').readFileSync(L.path.join(L.REPO, 'index.html'), 'utf8');
  const vp = (html.match(/name="viewport" content="([^"]+)"/) || [])[1] || '';
  L.check('viewport: la pagina si puo ingrandire con le dita (nessun maximum-scale=1 / user-scalable=no)', !/maximum-scale=1(\.0)?\b|user-scalable=(no|0)/.test(vp), `meta viewport: "${vp}" (WCAG 1.4.4)`);
  const man = JSON.parse(require('fs').readFileSync(L.path.join(L.REPO, 'manifest.webmanifest'), 'utf8'));
  L.check('manifest: l\'app non blocca l\'orientamento (WCAG 1.3.4)', !man.orientation || /any|natural/.test(man.orientation), `orientation: "${man.orientation}"`);
  L.check('dimensione del testo di base in unita relative (rispetta il carattere scelto dall\'utente)', !/html, body \{[^}]*font-size: 15px/.test(html) , 'html/body usano font-size in px (15/16/17/14px): la dimensione di testo del browser non conta');

  // ---------- tastiera: elementi cliccabili ma non raggiungibili ----------
  const r = await L.openApp(browser, { seed: seed({ mode: 'chiaro' }) });
  const { page, ctx } = r;
  const notFocus = {};
  for (let t = 0; t < 5; t++) { await L.goTab(page, t); notFocus[TABS[t]] = await clickableNotFocusable(page); L.check(`tastiera: scheda ${TABS[t]}, tutto cio che si tocca si raggiunge anche con Tab`, notFocus[TABS[t]].length === 0, `${notFocus[TABS[t]].length} elementi non raggiungibili: ` + notFocus[TABS[t]].slice(0, 5).join(' | ')); }
  await page.evaluate(() => { tab = 'abbonamenti'; render(); editSub(null); }); await page.waitForTimeout(200);
  const nf2 = await clickableNotFocusable(page); L.check('tastiera: foglio nuovo abbonamento, tutto si raggiunge con Tab', nf2.length === 0, nf2.slice(0, 5).join(' | '));
  await page.evaluate(() => closeSheet());

  // ---------- Tab e indicatore del focus ----------
  for (let t = 0; t < 5; t++) {
    await L.goTab(page, t); await page.evaluate(() => { const tp = document.getElementById('top'); tp.setAttribute('tabindex', '-1'); tp.focus(); tp.removeAttribute('tabindex'); document.getElementById('view').scrollTop = 0; });
    const seen = []; const noRing = [];
    for (let i = 0; i < 80; i++) { await page.keyboard.press('Tab'); const f = await focusInfo(page); if (!f) break; const kk = f.sel + f.name + Math.round(f.w) + i; if (i > 0 && f.sel === seen.first && f.name === seen.firstName) break; if (i === 0) { seen.first = f.sel; seen.firstName = f.name; } seen.push(kk); if (!f.visible) noRing.push(`${f.sel} "${f.name}"`); }
    L.check(`focus visibile su ogni elemento raggiunto con Tab, scheda ${TABS[t]}`, noRing.length === 0, `${seen.length} elementi, senza indicatore: ${noRing.slice(0, 4).join(' | ')}`);
    L.check(`Tab nella scheda ${TABS[t]} raggiunge almeno i pulsanti principali`, seen.length >= 6, `${seen.length} elementi raggiunti`);
  }
  // ---------- foglio (dialog): focus, Esc, sfondo ----------
  await L.goTab(page, 1);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  await page.getByRole('button', { name: '+' }).first().click().catch(() => {});
  await page.waitForTimeout(300);
  const sheetOpen = await page.evaluate(() => !document.getElementById('sheet').hidden);
  if (!sheetOpen) await page.evaluate(() => editSub(null));
  await page.waitForTimeout(200);
  const f0 = await focusInfo(page);
  L.check('foglio: aprendolo il focus passa dentro il foglio', !!f0 && f0.inSheet, f0 ? `focus su ${f0.sel} (nel foglio: ${f0.inSheet})` : 'il focus resta sul pulsante che ha aperto il foglio (o sul body)');
  const dlg = await page.evaluate(() => { const s = document.getElementById('sheet'); return { name: s.getAttribute('aria-label') || s.getAttribute('aria-labelledby'), inert: document.getElementById('app').inert, hiddenApp: document.getElementById('app').getAttribute('aria-hidden') }; });
  L.check('foglio: il dialogo ha un nome per il lettore di schermo', !!dlg.name, JSON.stringify(dlg));
  L.check('foglio: la pagina dietro e esclusa (inert/aria-hidden) mentre il foglio e aperto', dlg.inert || dlg.hiddenApp === 'true', JSON.stringify(dlg));
  let leaked = 0; for (let i = 0; i < 45; i++) { await page.keyboard.press('Tab'); const f = await focusInfo(page); if (f && f.inApp && !f.inSheet) leaked++; }
  L.check('foglio: con Tab il focus non finisce nelle schede nascoste dietro', leaked === 0, `${leaked} Tab su 45 sono finiti dietro al foglio`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  L.check('foglio: il tasto Esc lo chiude', await page.evaluate(() => document.getElementById('sheet').hidden));
  if (!(await page.evaluate(() => document.getElementById('sheet').hidden))) await page.evaluate(() => closeSheet());
  const f1 = await focusInfo(page);
  L.check('foglio: chiudendolo il focus torna dove era', !!f1 && f1.inApp, f1 ? 'focus su ' + f1.sel : 'il focus e perso (body): chi usa la tastiera riparte dall\'inizio della pagina');
  // ---------- nomi per il lettore di schermo ----------
  for (let t = 0; t < 5; t++) { await L.goTab(page, t); const ax = await axNames(page, ctx); L.check(`lettore di schermo: scheda ${TABS[t]}, tutti i controlli hanno un nome chiaro`, ax.bad.length === 0, ax.bad.slice(0, 5).join(' | ')); if (t === 0) L.check('lettore di schermo: nomi dei controlli non duplicati (scheda mese)', ax.dup.length === 0, 'nomi identici: ' + ax.dup.slice(0, 5).join(', ') + ' (non dicono di chi e il pagamento)'); if (t === 3) L.check('lettore di schermo: nomi dei controlli non duplicati (scheda promemoria)', ax.dup.length === 0, ax.dup.slice(0, 5).join(', ')); }
  await page.evaluate(() => { tab = 'abbonamenti'; render(); editSub(null); }); await page.waitForTimeout(200);
  { const ax = await axNames(page, ctx); L.check('lettore di schermo: foglio nuovo abbonamento, tutti i controlli hanno un nome', ax.bad.length === 0, ax.bad.slice(0, 5).join(' | ')); }
  const selNames = await page.evaluate(() => [...document.querySelectorAll('#sheet select')].map((s) => s.getAttribute('aria-label') || (s.labels && s.labels[0] && s.labels[0].textContent) || '(senza nome)'));
  L.check('lettore di schermo: i menu a tendina del foglio hanno un\'etichetta', selNames.every((n) => n !== '(senza nome)'), selNames.join(', '));
  await page.evaluate(() => closeSheet());
  const pr = await L.problems(page, r.errors); L.check('tastiera/nomi: nessun errore in console', pr.length === 0, pr.join(' | '));
  await r.ctx.close();

  // ---------- Riduci movimento ----------
  const runAnims = async (page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => { const t = a.effect && a.effect.target; return (a.animationName || a.transitionProperty || 'anim') + ' @ ' + (t ? (t.id ? '#' + t.id : '') + (t.className && typeof t.className === 'string' ? '.' + t.className.trim().split(/\s+/).join('.') : t.tagName) : '?'); }));
  const agg = new Map();
  const note = (where, list) => { for (const x of list) { const k = x.replace(/\.p(\.|$).*/, '.p'); const e = agg.get(k) || new Set(); e.add(where); agg.set(k, e); } };
  for (const th of THEMES) {
    const rr = await L.openApp(browser, { seed: seed({ theme: th, mode: 'scuro' }), noWait: true, ctx: { reducedMotion: 'reduce', colorScheme: 'dark' } });
    await rr.page.waitForTimeout(900); note(`ingresso/${th}`, await runAnims(rr.page));
    await rr.page.click('#unlockBtn').catch(() => {}); await rr.page.waitForTimeout(150); note(`apertura/${th}`, await runAnims(rr.page));
    await L.waitReady(rr.page);
    await rr.page.waitForTimeout(300); note(`app/${th}`, await runAnims(rr.page));
    await rr.page.evaluate(() => { editSub(null); }); await rr.page.waitForTimeout(100); note(`foglio/${th}`, await runAnims(rr.page)); await rr.page.evaluate(() => closeSheet());
    await rr.page.evaluate(() => { showTutorial(true); }); await rr.page.waitForTimeout(150); note(`tutorial/${th}`, await runAnims(rr.page)); await rr.page.evaluate(() => tutClose && tutClose());
    await rr.page.evaluate(() => { toast('prova'); }); note(`avviso/${th}`, await runAnims(rr.page));
    await rr.ctx.close();
  }
  L.check('"Riduci movimento": nessuna animazione resta attiva (7 temi, ingresso/app/fogli/tutorial)', agg.size === 0, [...agg].slice(0, 12).map(([k, w]) => `${k} (${[...w].slice(0, 2).join(',')})`).join(' | '));
  // la transizione di apertura (sblocco) con riduci movimento: si usa un'animazione "openUp" non spenta?
  L.check('"Riduci movimento": CSS spegne anche l\'apertura (.lock.opening) e il tutorial (.tut, .tdots)', /prefers-reduced-motion[^}]*\.lock\.opening|prefers-reduced-motion[^}]*\.tut/.test(html.replace(/\n/g, ' ')), 'nel blocco @media (prefers-reduced-motion) non compaiono .lock.opening, .tut, .dots.shake, .toast');

  // ---------- zoom e schermi stretti ----------
  const sizes = [[390, 844, 'telefono'], [320, 568, '320 px (iPhone SE / 400% di zoom su 1280)'], [195, 422, '200% di zoom su un telefono da 390'], [568, 320, 'telefono in orizzontale']];
  const ov = async (page) => page.evaluate(() => { const W = innerWidth; const r = { page: document.documentElement.scrollWidth - W, view: 0, out: [] }; const v = document.getElementById('view'); r.view = v.scrollWidth - v.clientWidth; const sb = document.getElementById('shBody'); if (sb && !document.getElementById('sheet').hidden) r.view = Math.max(r.view, sb.scrollWidth - sb.clientWidth);
    for (const e of document.querySelectorAll('#app *, #sheet *')) { if (e.closest('[hidden], #deco, svg') || (e.parentElement && e.parentElement.closest('.scorri'))) continue; const q = e.getBoundingClientRect(); if (q.width && q.right > W + 1 && getComputedStyle(e).visibility !== 'hidden') { r.out.push((e.className || e.tagName) + ' ' + Math.round(q.right)); if (r.out.length > 3) break; } } return r; });
  for (const [w, h, label] of sizes) {
    const rr = await L.openApp(browser, { seed: seed({ mode: 'chiaro' }), ctx: { viewport: { width: w, height: h } } });
    for (let t = 0; t < 5; t++) { await L.goTab(rr.page, t); const o = await ov(rr.page); L.check(`schermo ${label}: scheda ${TABS[t]} senza scorrimento orizzontale`, o.page <= 0 && o.view <= 0 && !o.out.length, JSON.stringify(o)); }
    for (const [name, fn] of [['nuovo abbonamento', () => editSub(null)], ['modifica abbonamento', () => editSub(S.subs[0])], ['nuovo promemoria', () => editReminder(null)]]) { await rr.page.evaluate(fn); await rr.page.waitForTimeout(200); const o = await ov(rr.page); L.check(`schermo ${label}: foglio ${name} senza scorrimento orizzontale`, o.page <= 0 && o.view <= 0 && !o.out.length, JSON.stringify(o)); await rr.page.evaluate(() => closeSheet()); }
    // la barra delle schede resta visibile e i bottoni non si sovrappongono
    const tb = await rr.page.evaluate(() => { const b = [...document.querySelectorAll('#tabbar button')].map((x) => x.getBoundingClientRect()); const c = document.querySelector('#tabbar').getBoundingClientRect(); return { n: b.length, minW: Math.min(...b.map((x) => x.width)), bottomOk: c.bottom <= innerHeight + 1, label: [...document.querySelectorAll('#tabbar button span')].map((s) => s.scrollWidth > s.clientWidth + 1).some(Boolean) }; });
    L.check(`schermo ${label}: barra delle schede tutta visibile`, tb.bottomOk && tb.minW >= 30, JSON.stringify(tb));
    const pr2 = await L.problems(rr.page, rr.errors); L.check(`schermo ${label}: nessun errore`, pr2.length === 0, pr2.join(' | '));
    await rr.ctx.close();
  }
  // tastierino del blocco su schermi bassi
  for (const [w, h] of [[320, 480], [390, 844], [568, 320], [360, 640]]) {
    const rr = await L.openApp(browser, { seed: seed({ mode: 'chiaro', lockMode: 'pin', pinHash: 'x', pinSalt: 'y', lock: true }), noWait: true, ctx: { viewport: { width: w, height: h } } });
    await rr.page.waitForTimeout(1500);
    const pad = await rr.page.evaluate(() => { const bs = [...document.querySelectorAll('#lockPin .pad button')].filter((b) => b.style.visibility !== 'hidden'); const lastB = bs.map((b) => b.getBoundingClientRect()); return { n: bs.length, maxBottom: Math.round(Math.max(...lastB.map((r) => r.bottom))), minTop: Math.round(Math.min(...lastB.map((r) => r.top))), H: innerHeight, minSize: Math.round(Math.min(...lastB.map((r) => Math.min(r.width, r.height)))) }; });
    L.check(`blocco con codice ${w}x${h}: tutti i tasti dentro lo schermo e almeno 40 px`, pad.n === 11 && pad.maxBottom <= pad.H && pad.minTop >= 0 && pad.minSize >= 40, JSON.stringify(pad));
    await rr.ctx.close();
  }
  // dimensioni dei bersagli da toccare
  { const rr = await L.openApp(browser, { seed: seed({ mode: 'chiaro' }) }); const small = {};
    for (let t = 0; t < 5; t++) { await L.goTab(rr.page, t); small[TABS[t]] = await rr.page.evaluate(() => [...document.querySelectorAll('#app button, #app input:not([type=hidden]), #app select')].filter((e) => !e.closest('[hidden]')).map((e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent || e.type).trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w && (x.w < 44 || x.h < 44)).map((x) => `${x.n} ${x.w}x${x.h}`)); }
    const tot = Object.values(small).reduce((a, x) => a + x.length, 0);
    L.info('bersagli da toccare sotto 44x44 px (linea guida Apple/Google; WCAG 2.1 AAA)', `${tot} in totale: ` + Object.entries(small).map(([k, v]) => `${k}: ${[...new Set(v)].slice(0, 5).join(', ')}`).join(' || '));
    const tiny = Object.values(small).flat().filter((s) => { const m = s.match(/(\d+)x(\d+)$/); return +m[1] < 24 || +m[2] < 24; });
    L.check('bersagli da toccare: nessuno sotto 24x24 px (WCAG 2.2, 2.5.8)', tiny.length === 0, tiny.slice(0, 6).join(', '));
    await rr.ctx.close(); }
  await browser.close();
  L.summary();
})().catch((e) => { console.log('FAIL errore-interno-05-a11y-manuale - ' + e.stack); process.exit(1); });
