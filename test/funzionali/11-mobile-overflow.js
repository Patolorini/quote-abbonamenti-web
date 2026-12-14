const L = require("./lib.js");
const D = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
const offenders = (page) => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  const clipped = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowX; if (o === "hidden" || o === "auto" || o === "scroll") return true; } return false; };
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest("#deco, .tiles, #lock")) continue;
    const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > W + 1 || r.left < -1) && !clipped(e)) out.push(`${e.tagName.toLowerCase()}.${(e.className && e.className.baseVal === undefined ? e.className : "").toString().slice(0, 30)} [${Math.round(r.left)},${Math.round(r.right)}] "${(e.textContent || "").trim().slice(0, 30)}"`);
  }
  const de = document.documentElement;
  return { scrollW: de.scrollWidth, W, bodyScrollW: document.body.scrollWidth, out: out.slice(0, 6) };
});
(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const long = "Abbonamento-con-un-nome-lunghissimo-senza-spazi-per-provare-il-testo-a-capo";
  const seed = L.base({
    subs: [
      L.sub({ id: "a", name: long, total: 1234.5, cycle: 12, renewal: 3, billingDay: 15, renewalAlert: true, notice: 30, members: [{ name: "Maria-Antonietta-Bartolomea-Longhissima", share: 400.55 }, { name: "Giulia", share: 300 }], createdAt: D(2026, 0, 1) }),
      L.sub({ id: "b", name: "Spotify Family", cat: "musica", total: 22.95, members: [{ name: "Marco", share: 5.75 }, { name: "Luca", share: 5.75 }, { name: "Giulia", share: 5.75 }], createdAt: D(2026, 3, 1), trialEnd: D(2026, 6, 10) }),
    ],
    reminders: [{ id: "r", day: 31, h: 18, m: 30, we: "prima", rep: "mese", onceY: 2026, onceM: 5, endMode: "dopo", endCount: 12, endDate: null, start: D(2026, 0, 1), label: long, all: true, subs: [], on: true }],
    contacts: { marco: "079 123 45 67" }, settings: { ...L.base().settings, sign: "Piero con una firma molto lunga che non finisce mai", twint: "079 123 45 67" },
  });
  const sizes = [[360, 740], [390, 844], [320, 568], [844, 390]];
  const allErr = [];
  for (const [w, h] of sizes) {
    for (const cs of ["light", "dark"]) {
      const p = await L.open(b, url, { time: "2026-06-15T10:00:00", viewport: { width: w, height: h }, colorScheme: cs, seed: { ...seed, settings: { ...seed.settings, mode: cs === "dark" ? "scuro" : "chiaro" } } });
      const tag = `${w}x${h} ${cs}`;
      for (const t of ["Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni"]) {
        await L.tab(p, t); await p.waitForTimeout(60);
        const o = await offenders(p);
        L.check(`${tag} · ${t}: nessun overflow orizzontale`, o.scrollW <= o.W && o.bodyScrollW <= o.W && o.out.length === 0, o);
      }
      // la scheda Questo mese: espandi arretrati
      await L.tab(p, "Questo mese"); if (await p.locator(".pastdrop").count()) await p.locator(".pastdrop").first().click();
      let o = await offenders(p); L.check(`${tag} · Questo mese con arretrati aperti`, o.scrollW <= o.W && o.out.length === 0, o);
      // fogli
      await L.tab(p, "Abbonamenti"); await p.click(".row.tap >> nth=0"); await p.waitForTimeout(60);
      o = await offenders(p); L.check(`${tag} · foglio Modifica abbonamento`, o.scrollW <= o.W && o.out.length === 0, o); await p.click("#shCancel");
      await p.click('button[aria-label="Nuovo abbonamento"]'); await p.click('#shBody .seg button:text-is("Anno")'); o = await offenders(p); L.check(`${tag} · foglio Nuovo abbonamento (annuale)`, o.scrollW <= o.W && o.out.length === 0, o); await p.click("#shCancel");
      await L.tab(p, "Promemoria"); await p.click(".row .tap >> nth=0"); await p.waitForTimeout(60);
      o = await offenders(p); L.check(`${tag} · foglio Modifica promemoria`, o.scrollW <= o.W && o.out.length === 0, o); await p.click("#shCancel");
      // pulsanti principali raggiungibili: tab bar interamente visibile
      const tb = await p.evaluate(() => { const r = document.getElementById("tabbar").getBoundingClientRect(); return [Math.round(r.bottom), innerHeight, [...document.querySelectorAll("#tabbar button")].every((x) => { const q = x.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.height >= 40; })]; });
      L.check(`${tag} · barra schede visibile e con target >= 40px`, tb[0] <= tb[1] && tb[2], tb);
      allErr.push(...p.errors);
      await p.context().close();
    }
  }
  L.check("nessun errore in console su tutte le viste", allErr.length === 0, allErr);
  // schermata d'entrata e tutorial su mobile
  const p = await L.open(b, url, { time: "2026-06-15T10:00:00", viewport: { width: 360, height: 740 }, enter: false });
  await p.waitForSelector("#lock:not([hidden])"); let o = await offenders(p); L.check("360x740 schermata d'entrata senza overflow", o.scrollW <= o.W, o);
  await p.click("#unlockBtn"); await p.waitForSelector("#tut:not([hidden])"); o = await offenders(p); L.check("360x740 tutorial senza overflow", o.scrollW <= o.W && o.out.length === 0, o);
  L.check("viewport meta presente", await p.evaluate(() => /width=device-width/.test(document.querySelector('meta[name=viewport]').content)));
  await b.close(); srv.close(); L.summary("11 mobile");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
