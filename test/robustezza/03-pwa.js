// Prove PWA: manifest, icone, service worker, offline, aggiornamento da una versione vecchia della cache.
const L = require('./lib');
const D = require('./data');
const S = require('./server');
(async () => {
  const browser = await L.launch();
  const sv = await S.start();
  const U = sv.url;
  const seed = JSON.stringify(D.stress({ nSubs: 4, nPeople: 3, years: 1, membersPer: 2 }));

  // ---------- manifest e icone ----------
  const man = await (await fetch(U + '/manifest.webmanifest')).json();
  for (const k of ['name', 'short_name', 'start_url', 'display', 'icons', 'theme_color', 'background_color', 'scope', 'lang']) L.check(`manifest: campo ${k}`, man[k] !== undefined && man[k] !== '');
  L.info('manifest: campo "id" (consigliato)', man.id ? man.id : 'assente: Chrome usa start_url come identita dell\'app');
  L.info('manifest: screenshot (consigliati per l\'invito ricco all\'installazione)', Array.isArray(man.screenshots) && man.screenshots.length ? 'presenti' : 'assenti');
  const sizes = man.icons.map((i) => i.sizes);
  L.check('manifest: icona 192 e 512', sizes.includes('192x192') && sizes.includes('512x512'), sizes.join(','));
  L.check('manifest: icona maskable', man.icons.some((i) => /maskable/.test(i.purpose || '')));
  const html = await (await fetch(U + '/index.html')).text();
  const metaTheme = (html.match(/name="theme-color" content="([^"]+)"/) || [])[1];
  L.check('theme_color del manifest uguale al meta theme-color iniziale', man.theme_color.toLowerCase() === (metaTheme || '').toLowerCase(), `manifest ${man.theme_color}, pagina ${metaTheme} (la pagina lo cambia a ogni tema; lo splash usa quello del manifest)`);
  const pngDims = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colorType: buf[25] });
  for (const ic of man.icons) {
    const r = await fetch(U + '/' + ic.src); const buf = Buffer.from(await r.arrayBuffer());
    const ok = r.status === 200 && buf.slice(1, 4).toString() === 'PNG';
    L.check(`icona ${ic.src} esiste ed e un PNG`, ok, `stato ${r.status}`);
    if (ok) { const d = pngDims(buf); const [w, h] = ic.sizes.split('x').map(Number); L.check(`icona ${ic.src}: dimensioni ${d.w}x${d.h} = dichiarate ${ic.sizes}`, d.w === w && d.h === h); }
  }
  { const r = await fetch(U + '/icons/apple-touch-icon.png'); const b = Buffer.from(await r.arrayBuffer()); const d = pngDims(b); L.check('apple-touch-icon 180x180', r.status === 200 && d.w === 180 && d.h === 180, `${d.w}x${d.h}`); }
  // icona maskable: gli angoli devono essere pieni (niente trasparenza) e il disegno entro l'80% centrale
  {
    const ctx = await browser.newContext(); const pg = await ctx.newPage(); await pg.goto(U + '/manifest.webmanifest');
    const mk = await pg.evaluate(async (u) => {
      const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const a = (px, py) => x.getImageData(px, py, 1, 1).data[3]; const W = im.width;
      const corners = [a(2, 2), a(W - 3, 2), a(2, W - 3), a(W - 3, W - 3)];
      // bordo del disegno: colonne/righe in cui il pixel e diverso dal colore dell'angolo
      const bg = x.getImageData(2, 2, 1, 1).data; let minX = W, maxX = 0;
      const row = x.getImageData(0, Math.floor(W / 2), W, 1).data; for (let i = 0; i < W; i++) { const d = Math.abs(row[i * 4] - bg[0]) + Math.abs(row[i * 4 + 1] - bg[1]) + Math.abs(row[i * 4 + 2] - bg[2]); if (d > 60) { minX = Math.min(minX, i); maxX = Math.max(maxX, i); } }
      return { corners, minX, maxX, W };
    }, U + '/icons/icon-maskable-512.png');
    L.check('icona maskable: angoli opachi (nessuna trasparenza)', mk.corners.every((v) => v === 255), JSON.stringify(mk.corners));
    L.check('icona maskable: disegno dentro la zona sicura (80% centrale)', mk.minX >= mk.W * 0.1 && mk.maxX <= mk.W * 0.9, `disegno da ${mk.minX} a ${mk.maxX} su ${mk.W}`);
    await ctx.close();
  }

  // ---------- installabilita (Chrome) ----------
  const ctx = await browser.newContext({ locale: 'it-CH', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  await page.addInitScript(() => { window.__rej = []; window.addEventListener('unhandledrejection', (e) => window.__rej.push(String(e.reason))); });
  await page.addInitScript(([k, v]) => { try { if (!sessionStorage.__s) { sessionStorage.__s = 1; localStorage.setItem(k, v); } } catch (e) {} }, [L.KEY, seed]);
  await page.goto(U + '/index.html'); await L.waitReady(page);
  const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, state: r.active && r.active.state }; });
  L.check('service worker registrato e attivo', reg.state === 'activated', JSON.stringify(reg));
  await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page);
  const inst = await cdp.send('Page.getInstallabilityErrors');
  L.check('Chrome: nessun errore di installabilita', inst.installabilityErrors.length === 0, JSON.stringify(inst.installabilityErrors));
  const am = await cdp.send('Page.getAppManifest');
  L.check('Chrome: manifest senza errori di lettura', !am.errors.length, JSON.stringify(am.errors));
  const caches0 = await page.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname); return o; });
  L.info('cache dopo il primo avvio', JSON.stringify(caches0));
  const cached = Object.values(caches0)[0] || [];
  L.check('precache contiene pagina e manifest e icone', ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'].every((x) => cached.includes(x)), cached.join(','));
  L.check('precache contiene anche l\'icona maskable', cached.includes('/icons/icon-maskable-512.png'), 'non precaricata: offline la schermata di avvio/icona puo mancare');

  // ---------- offline ----------
  await ctx.setOffline(true);
  const o1 = await ctx.newPage(); const e1 = []; o1.on('pageerror', (e) => e1.push(e.message));
  await o1.goto(U + '/index.html'); await L.waitReady(o1).catch(() => {});
  const off = await o1.evaluate(() => ({ ready: document.getElementById('lock').hidden, subs: typeof S !== 'undefined' ? S.subs.length : -1, title: document.querySelector('#top h1') && document.querySelector('#top h1').textContent }));
  L.check('offline: l\'app si apre e i dati ci sono', off.ready && off.subs === 4, JSON.stringify(off));
  for (const [label, path] of [['radice "/"', '/'], ['con parametri ?a=1', '/index.html?a=1'], ['start_url "./"', '/?source=pwa']]) {
    const pg = await ctx.newPage(); await pg.goto(U + path).catch((e) => e1.push(e.message));
    const ok = await pg.evaluate(() => typeof S !== 'undefined').catch(() => false);
    L.check(`offline: apertura ${label}`, ok);
    await pg.close();
  }
  // le icone offline
  const icons = await o1.evaluate(async () => { const r = []; for (const p of ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png']) { try { const x = await fetch(p); r.push(p + ':' + x.status); } catch (e) { r.push(p + ':ERRORE'); } } return r; });
  L.info('icone offline', icons.join(' '));
  L.check('offline: tutte le icone disponibili', icons.every((x) => x.endsWith(':200')), icons.join(' '));
  // video del tutorial offline
  await o1.evaluate(() => { tab = 'impostazioni'; render(); showTutorial(true); });
  await o1.waitForTimeout(1500);
  const vid = await o1.evaluate(() => { const v = document.querySelector('#tut video'); return { err: v.error ? v.error.code : null, ns: v.networkState, rs: v.readyState }; });
  L.check('offline: il video del tutorial si carica', vid.rs > 0, `video non disponibile offline (readyState ${vid.rs}, errore ${vid.err}): il service worker esclude i file .mp4`);
  // offline: modifica e salvataggio
  await o1.evaluate(() => { document.getElementById('tut').hidden = true; tab = 'mese'; render(); });
  const before = await o1.evaluate(() => document.querySelectorAll('.ck.on').length);
  await o1.evaluate(() => document.querySelector('.ck:not(.on)').click());
  const after = await o1.evaluate((K) => JSON.stringify(JSON.parse(localStorage.getItem(K)).payments).length, L.KEY);
  L.check('offline: si puo segnare un pagamento e viene salvato', after > 0 && (await o1.evaluate(() => document.querySelectorAll('.ck.on').length)) === before + 1);
  L.check('offline: nessun errore JS', e1.length === 0, e1.join('|'));
  await o1.close();
  await ctx.setOffline(false);

  // ---------- aggiornamento da cache vecchia ----------
  {
    const sv2 = await S.start(); sv2.knobs.swVersion = 'quote-v31';
    const c2 = await browser.newContext(); const p2 = await c2.newPage();
    const errs = []; p2.on('pageerror', (e) => errs.push(e.message)); p2.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p2.addInitScript(([k, v]) => { try { if (!sessionStorage.__s) { sessionStorage.__s = 1; localStorage.setItem(k, v); } } catch (e) {} }, [L.KEY, seed]);
    await p2.goto(sv2.url + '/index.html'); await L.waitReady(p2);
    await p2.evaluate(() => navigator.serviceWorker.ready); await p2.waitForTimeout(400);
    // finta di una vecchia versione dell'app: cache v31 con un index.html "vecchio" e anche una cache v20 abbandonata
    await p2.evaluate(async () => { const c = await caches.open('quote-v31'); await c.put('./index.html', new Response('<html><body>VECCHIA-VERSIONE</body></html>', { headers: { 'content-type': 'text/html' } })); await (await caches.open('quote-v20')).put('./x', new Response('x')); await (await caches.open('altra-app')).put('./y', new Response('y')); });
    const k0 = await p2.evaluate(() => caches.keys());
    L.info('cache prima dell\'aggiornamento', k0.join(','));
    // il server ora pubblica la versione reale (v33)
    sv2.knobs.swVersion = null;
    const changed = p2.evaluate(() => new Promise((res) => { navigator.serviceWorker.addEventListener('controllerchange', () => res('controllerchange')); setTimeout(() => res('timeout'), 8000); }));
    await p2.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    const ev = await changed;
    let k1 = []; for (let i = 0; i < 20; i++) { await p2.waitForTimeout(250); k1 = await p2.evaluate(() => caches.keys()); if (!k1.includes('quote-v31')) break; }
    L.check('aggiornamento: il nuovo service worker prende il controllo da solo', ev === 'controllerchange', ev);
    L.check('aggiornamento: le cache "quote-*" vecchie vengono cancellate, resta solo la nuova', k1.filter((k) => k.startsWith('quote-')).join() === 'quote-v38', k1.join(','));
    L.check('aggiornamento: non tocca le cache di altre app', k1.includes('altra-app'), k1.join(','));
    await c2.setOffline(true);
    await p2.reload().catch(() => {}); await L.waitReady(p2).catch(() => {});
    const txt = await p2.evaluate(() => document.body.innerText.slice(0, 60));
    L.check('aggiornamento: offline dopo l\'aggiornamento non compare la pagina vecchia', !/VECCHIA/.test(txt) && (await p2.evaluate(() => typeof S !== 'undefined')), txt.replace(/\s+/g, ' '));
    const subs = await p2.evaluate(() => S.subs.length);
    L.check('aggiornamento: i dati dell\'utente sono intatti', subs === 4, String(subs));
    L.check('aggiornamento: nessun errore', errs.filter((e) => !/Failed to load|net::ERR/.test(e)).length === 0, errs.join('|'));
    await c2.setOffline(false);
    // pagina aperta durante l'aggiornamento: vede una nuova versione senza riavvio? (informativo)
    L.info('aggiornamento: l\'app avvisa l\'utente che c\'e una versione nuova?', 'no: skipWaiting + clients.claim senza messaggio; la pagina aperta resta con il vecchio codice fino al riavvio');
    await c2.close(); sv2.srv.close();
  }

  // ---------- rete lenta / server in errore con il service worker gia installato ----------
  {
    const warm = await ctx.newPage(); sv.knobs.delayIndex = 7000;
    const t0 = Date.now();
    await warm.goto(U + '/index.html', { waitUntil: 'commit' });
    await warm.waitForFunction(() => document.getElementById('lock') && !!document.body, null, { timeout: 20000 }).catch(() => {});
    const dt = Date.now() - t0;
    L.check('rete lentissima (server risponde dopo 7 s): l\'app parte dalla copia salvata dopo il timeout di rete di 3 s (<4 s; il timeout scelto e 3 s, non 2)', dt < 4000, `parte dopo ${dt} ms: il service worker aspetta la rete prima di usare la cache (nessun timeout)`);
    await warm.close(); sv.knobs.delayIndex = 0;
    const w2 = await ctx.newPage(); sv.knobs.indexStatus = 503;
    await w2.goto(U + '/index.html').catch(() => {});
    await w2.waitForTimeout(1500);
    const body = await w2.evaluate(() => document.body.innerText.slice(0, 50));
    L.check('server che risponde 503: l\'app si apre dalla copia salvata', !/Errore del server/.test(body), `pagina mostrata: "${body.replace(/\s+/g, ' ')}" (il service worker usa la cache solo se la rete e assente, non se risponde con errore)`);
    await w2.close(); sv.knobs.indexStatus = 200;
  }
  const pr = [...errors, ...(await page.evaluate(() => window.__rej).catch(() => []))];
  L.check('nessun errore in console durante le prove PWA', pr.length === 0, pr.slice(0, 3).join('|'));
  await browser.close(); sv.srv.close();
  L.summary();
})().catch((e) => { console.log('FAIL errore-interno-03-pwa - ' + e.stack); process.exit(1); });
