// Controlli di accessibilita: axe-core + contrasto misurato sui pixel veri (sfondi decorati inclusi).
const L = require('./lib');

async function runAxe(page) {
  await L.addAxe(page);
  return page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations', 'incomplete'] });
    const f = (list) => list.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, ex: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.html || '').slice(0, 90)) }));
    return { violations: f(r.violations), incomplete: f(r.incomplete) };
  });
}

/** Contrasto di ogni testo visibile: colore del testo contro i pixel reali dello sfondo (testo nascosto per la misura). */
async function contrastAudit(page) {
  const items = await page.evaluate(() => {
    const out = []; const W = innerWidth, H = innerHeight;
    const rgba = (s) => { if (s.startsWith('color(')) { const mm = s.match(/color\(srgb ([^)]+)\)/); if (mm) { const q = mm[1].split(/[ \/]+/).filter(Boolean).map(Number); return [q[0] * 255, q[1] * 255, q[2] * 255, q.length > 3 ? q[3] : 1]; } } const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return [0, 0, 0, 1]; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
    const effOpacity = (e) => { let o = 1; for (let a = e; a && a.nodeType === 1; a = a.parentElement) o *= parseFloat(getComputedStyle(a).opacity); return o; };
    const label = (e) => (e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''));
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('#deco, [hidden], svg, script, style') || e.tagName === 'SVG') continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none' || e.disabled) continue;
      let text = '', color = cs.color, pseudo = false;
      if (e.tagName === 'INPUT' || e.tagName === 'SELECT') {
        if (['checkbox', 'color', 'range'].includes(e.type)) continue;
        if (e.tagName === 'SELECT') text = e.options[e.selectedIndex] ? e.options[e.selectedIndex].text : '';
        else if (e.value) text = e.value; else if (e.placeholder) { text = e.placeholder; color = getComputedStyle(e, '::placeholder').color; pseudo = true; }
      } else {
        text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      }
      if (!text) continue;
      const rg = document.createRange();
      if (e.tagName === 'INPUT' || e.tagName === 'SELECT') rg.selectNodeContents(e); else { const tn = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()); rg.setStartBefore(tn[0]); rg.setEndAfter(tn[tn.length - 1]); }
      const r = rg.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      { const px = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), py = Math.min(H - 1, Math.max(0, r.top + r.height / 2)); const top = document.elementFromPoint(px, py); if (!top || !(e.contains(top) || top.contains(e))) continue; } // coperto da un altro foglio: non si vede
      const op = effOpacity(e), c = rgba(color);
      out.push({ sel: label(e), text: text.slice(0, 32), x: Math.max(0, r.left), y: Math.max(0, r.top), w: Math.min(W, r.right) - Math.max(0, r.left), h: Math.min(H, r.bottom) - Math.max(0, r.top), c, op, size: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight) >= 700, pseudo });
    }
    return out;
  });
  // Petali, foglie, fiocchi e bolle dei temi con sfondo animato (#deco .p, #deco .bub) sono elementi in movimento che passano dietro al testo per un istante: dopo aver tolto le bande semitrasparenti
  // dietro alle scritte (scelta dell'utente) non si misurano; restano nello sfondo misurato il colore di fondo, i rami, le onde, le luci e le stelle (fissi o quasi).
  await page.addStyleTag({ content: '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;animation-play-state:paused!important;caret-color:transparent!important} #deco .p,#deco .bub{visibility:hidden!important} ::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important}' }).then(async (h) => { await page.waitForTimeout(60); (contrastAudit._h = h); });
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  await page.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent.startsWith('*,*::before,*::after{color:transparent')) s.remove(); }); });
  const res = await page.evaluate(async ({ png, items }) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const bad = [];
    for (const it of items) {
      let worst = 99, wb = null;
      const nx = 7, ny = 3;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const px = Math.min(im.width - 1, Math.max(0, Math.round(it.x + (it.w * (i + 0.5)) / nx))), py = Math.min(im.height - 1, Math.max(0, Math.round(it.y + (it.h * (j + 0.5)) / ny)));
        const [br, bg, bb] = cx.getImageData(px, py, 1, 1).data;
        const a = it.c[3] * it.op;
        const fr = it.c[0] * a + br * (1 - a), fg = it.c[1] * a + bg * (1 - a), fb = it.c[2] * a + bb * (1 - a);
        const l1 = L(fr, fg, fb), l2 = L(br, bg, bb), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (ratio < worst) { worst = ratio; wb = [br, bg, bb]; }
      }
      const large = it.size >= 24 || (it.size >= 18.66 && it.bold);
      const need = large ? 3 : 4.5;
      if (worst < need) bad.push({ sel: it.sel, text: it.text, ratio: Math.round(worst * 100) / 100, need, size: Math.round(it.size * 10) / 10, op: it.op, fg: it.c.slice(0, 3).map(Math.round).join(','), bg: wb.join(',') });
    }
    return { total: items.length, bad };
  }, { png, items });
  return res;
}

/** Contrasto calcolato dalle variabili CSS per colore principale x sfondo x chiaro/scuro (senza ricaricare la pagina). */
async function accentMatrix(page) {
  return page.evaluate(() => {
    const out = [];
    const rgb = (s) => { if (s.startsWith('color(')) { const q = s.match(/color\(srgb ([^)]+)\)/)[1].split(/[ \/]+/).filter(Boolean).map(Number); return [q[0] * 255, q[1] * 255, q[2] * 255]; } const m = s.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return p.slice(0, 3); };
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const Lm = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const ratio = (a, b) => { const x = Lm(a), y = Lm(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const probe = document.createElement('div'); document.body.append(probe);
    const col = (css) => { probe.style.color = css; probe.style.display = 'block'; return rgb(getComputedStyle(probe).color); };
    const saved = JSON.stringify(S.settings);
    for (const mode of ['chiaro', 'scuro']) for (const back of Object.keys(BACKS)) for (const [hex, nm] of ACCENTS) {
      S.settings.theme = 'predefinito'; S.settings.accent = hex; S.settings.back = back; S.settings.mode = mode; applyTheme();
      const cs = getComputedStyle(document.documentElement), v = (n) => col(cs.getPropertyValue(n).trim());
      const accent = v('--accent'), ink = v('--accent-ink'), bg = v('--bg'), cell = v('--cell'), soft = col(getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim()), on = v('--on-accent'), ink2 = v('--ink2'), late = v('--late'), ok = v('--ok'), warn = v('--warn'), fg = v('--fg');
      const act = col('color-mix(in srgb, ' + cs.getPropertyValue('--accent-ink').trim() + ' 60%, ' + cs.getPropertyValue('--fg').trim() + ')');
      const pairs = { 'testo su pulsante pieno': [on, accent, 4.5], 'link su cella': [ink, cell, 4.5], 'link su sfondo': [ink, bg, 4.5], 'pulsante chiaro (accento su accento morbido)': [ink, soft, 4.5], 'etichetta .act su accento morbido': [act, soft, 4.5], 'testo secondario su cella': [ink2, cell, 4.5], 'testo secondario su sfondo': [ink2, bg, 4.5], 'testo secondario su accento morbido': [ink2, soft, 4.5], 'ritardo su cella': [late, cell, 4.5], 'ok su cella': [ok, cell, 4.5], 'avviso su cella': [warn, cell, 4.5], 'ritardo su sfondo': [late, bg, 4.5] };
      for (const [k, [a, b, need]] of Object.entries(pairs)) { const r = ratio(a, b); if (r < need) out.push({ mode, back, accent: hex + ' ' + nm, k, r: Math.round(r * 100) / 100 }); }
    }
    S.settings = JSON.parse(saved); applyTheme(); probe.remove();
    return out;
  });
}
module.exports = { runAxe, contrastAudit, accentMatrix };
