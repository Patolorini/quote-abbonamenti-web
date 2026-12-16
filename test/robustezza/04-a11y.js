// Accessibilita (WCAG 2.1 AA): axe-core e contrasto reale su ogni scheda, ogni tema, chiaro e scuro.
const L = require('./lib');
const D = require('./data');
const A = require('./a11y-lib');
const THEMES = ['predefinito', 'mare', 'sakura', 'stelle', 'aurora', 'autunno', 'neve'];
const FORCED = ['stelle', 'aurora'];
const TABS = ['mese', 'abbonamenti', 'statistiche', 'promemoria', 'impostazioni'];

function seedFor(theme, mode, extra = {}) {
  const d = D.stress({ nSubs: 6, nPeople: 4, years: 1, membersPer: 3, paidRatio: 0.7, settings: { theme, mode, ...extra } });
  d.contacts = { marco: '079 123 45 67', giulia: '079 765 43 21' };
  d.subs[0].name = 'Spotify Family'; d.subs[1].name = 'Netflix'; d.subs[2].name = 'iCloud+'; d.subs[3].trialEnd = new Date(Date.now() + 9 * 864e5).toISOString(); d.subs[3].renewalAlert = true; d.subs[3].notice = 14;
  return d;
}
const fmtV = (vs) => vs.map((v) => `${v.id}[${v.impact}]x${v.nodes}: ${v.ex[0] || ''}`).join(' || ');
const fmtC = (bad) => bad.slice(0, 6).map((b) => `"${b.text}" ${b.sel} ${b.ratio}:1<${b.need} (testo ${b.fg} su ${b.bg}${b.op < 1 ? ', opacita ' + b.op : ''})`).join(' | ');

async function oneCombo(browser, theme, mode, sheets) {
  const lines = [];
  const add = (ok, name, detail) => lines.push([ok, name, detail]);
  const tag = `${theme}/${mode}`;
  const r = await L.openApp(browser, { seed: seedFor(theme, mode), ctx: { viewport: { width: 390, height: 2300 }, colorScheme: mode === 'scuro' ? 'dark' : 'light' } });
  const { page } = r;
  const rowsInc = {};
  const audit = async (name) => {
    const ax = await A.runAxe(page);
    add(ax.violations.length === 0, `axe ${name} [${tag}]`, fmtV(ax.violations));
    for (const i of ax.incomplete) if (i.id === 'color-contrast') rowsInc[name] = i.nodes;
    const c = await A.contrastAudit(page);
    add(c.bad.length === 0, `contrasto reale ${name} [${tag}]`, `${c.bad.length}/${c.total} testi sotto soglia: ` + fmtC(c.bad));
  };
  for (let t = 0; t < 5; t++) { await L.goTab(page, t); await page.waitForTimeout(150); await audit('scheda ' + TABS[t]); }
  if (sheets) {
    await page.evaluate(() => { tab = 'impostazioni'; phonesOpen = true; render(); }); await page.waitForTimeout(300); await audit('scheda impostazioni con i numeri aperti'); await page.evaluate(() => { phonesOpen = false; render(); });
    await page.evaluate(() => { tab = 'abbonamenti'; render(); editSub(null); }); await page.waitForTimeout(400); await audit('foglio nuovo abbonamento'); await page.evaluate(() => closeSheet());
    await page.evaluate(() => { editSub(S.subs[0]); }); await page.waitForTimeout(400); await audit('foglio modifica abbonamento'); await page.evaluate(() => closeSheet());
    await page.evaluate(() => { tab = 'promemoria'; render(); editReminder(null); }); await page.waitForTimeout(400); await audit('foglio nuovo promemoria'); await page.evaluate(() => closeSheet());
    await page.evaluate(() => { tab = 'impostazioni'; render(); setPinFlow(() => {}); }); await page.waitForTimeout(400); await audit('foglio codice (tastierino)'); await page.evaluate(() => closeSheet());
    await page.evaluate(() => { showTutorial(true); }); await page.waitForTimeout(600); await audit('tutorial'); await page.evaluate(() => tutClose && tutClose());
  }
  const pr = await L.problems(page, r.errors);
  add(pr.length === 0, `errori in console [${tag}]`, pr.slice(0, 3).join(' | '));
  await r.ctx.close();
  return { lines, rowsInc };
}

(async () => {
  const browser = await L.launch();
  const combos = [];
  for (const th of THEMES) for (const mode of ['chiaro', 'scuro']) { if (FORCED.includes(th) && mode === 'chiaro') continue; combos.push([th, mode, ['predefinito', 'sakura', 'stelle'].includes(th)]); }
  const results = []; let idx = 0;
  const worker = async () => { while (idx < combos.length) { const c = combos[idx++]; try { results[combos.indexOf(c)] = await oneCombo(browser, ...c); } catch (e) { results[combos.indexOf(c)] = { lines: [[false, `errore interno ${c[0]}/${c[1]}`, e.message]], rowsInc: {} }; } } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  let incTotal = 0;
  for (const res of results) { for (const [ok, n, d] of res.lines) (ok ? L.pass(n) : L.fail(n, d)); for (const v of Object.values(res.rowsInc)) incTotal += v; }
  L.info('contrasto che axe non sa calcolare (sfondi con gradienti/immagini), controllato con i pixel', incTotal + ' elementi');

  // tutte le combinazioni colore principale x sfondo x chiaro/scuro (calcolo dalle variabili)
  const p = await L.openApp(browser, { seed: seedFor('predefinito', 'chiaro') });
  const am = await A.accentMatrix(p.page);
  const byK = {}; for (const x of am) (byK[x.k] = byK[x.k] || []).push(`${x.accent} ${x.mode}/${x.back} ${x.r}:1`);
  const KEYS = ['testo su pulsante pieno', 'link su cella', 'link su sfondo', 'pulsante chiaro (accento su accento morbido)', 'etichetta .act su accento morbido', 'testo secondario su cella', 'testo secondario su sfondo', 'testo secondario su accento morbido', 'ritardo su cella', 'ok su cella', 'avviso su cella', 'ritardo su sfondo'];
  for (const k of KEYS) L.check(`colori del tema Predefinito (11 colori x 3 sfondi x chiaro/scuro): ${k}`, !byK[k], byK[k] ? `${byK[k].length} combinazioni sotto 4.5:1, per esempio ${byK[k].slice(0, 5).join('; ')}` : '');
  await p.ctx.close();

  // schermata d'ingresso (intro) e tastierino del blocco, per tema
  for (const [th, mode] of [['predefinito', 'chiaro'], ['predefinito', 'scuro'], ['sakura', 'chiaro'], ['mare', 'scuro'], ['stelle', 'scuro'], ['aurora', 'scuro'], ['autunno', 'chiaro'], ['neve', 'chiaro']]) {
    const base = seedFor(th, mode);
    for (const kind of ['intro', 'codice']) {
      const seed = kind === 'codice' ? seedFor(th, mode, { lockMode: 'pin', pinHash: 'x', pinSalt: 'y', lock: true }) : base;
      const r = await L.openApp(browser, { seed, noWait: true, ctx: { viewport: { width: 390, height: 844 }, colorScheme: mode === 'scuro' ? 'dark' : 'light' } });
      await r.page.waitForTimeout(kind === 'intro' ? 1700 : 1700);
      const ax = await A.runAxe(r.page); const c = await A.contrastAudit(r.page);
      L.check(`axe schermata ${kind === 'intro' ? 'd\'ingresso' : 'blocco con codice'} [${th}/${mode}]`, ax.violations.length === 0, fmtV(ax.violations));
      L.check(`contrasto reale schermata ${kind === 'intro' ? 'd\'ingresso' : 'blocco con codice'} [${th}/${mode}]`, c.bad.length === 0, `${c.bad.length}/${c.total}: ` + fmtC(c.bad));
      await r.ctx.close();
    }
  }
  await browser.close();
  L.summary();
})().catch((e) => { console.log('FAIL errore-interno-04-a11y - ' + e.stack); process.exit(1); });
