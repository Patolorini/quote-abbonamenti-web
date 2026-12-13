// Generatori di dati di prova nel formato dell'app (versione 1).
const NAMES = ['Marco', 'Giulia', 'Luca', 'Sara', 'Anna', 'Paolo', 'Elena', 'Davide', 'Chiara', 'Matteo'];
const CATS = ['musica', 'video', 'cloud', 'giochi', 'notizie', 'fitness', 'software', 'internet', 'altro'];
const two = (n) => String(n).padStart(2, '0');
const mkey = (y, m) => `${y}-${two(m + 1)}`;
function person(i) { return i < NAMES.length ? NAMES[i] : NAMES[i % NAMES.length] + ' ' + Math.floor(i / NAMES.length); }
function base(settings) {
  return { v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: Object.assign({ theme: 'predefinito', accent: '#0F8A7A', back: 'tinta', mode: 'chiaro', twint: '', sign: '', fu: 5, lock: true, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: null, pinHash: '', pinSalt: '', webauthnId: '' }, settings || {}) };
}
/** nSubs abbonamenti, nPeople persone (ognuno in ~membersPer abbonamenti), years anni di storico pagato fino ad oggi. */
function stress({ nSubs = 200, nPeople = 50, years = 5, membersPer = 4, paidRatio = 0.9, nRem = 3, now = new Date(), settings } = {}) {
  const d = base(settings);
  const y0 = now.getFullYear(), m0 = now.getMonth();
  const start = new Date(y0 - years, m0, 1);
  for (let i = 0; i < nSubs; i++) {
    const members = [];
    for (let k = 0; k < membersPer; k++) members.push({ name: person((i * 7 + k * 13) % nPeople), share: 3 + ((i + k) % 9) + 0.25 });
    const seen = new Set(); const mem = members.filter((m) => { const kk = m.name.toLowerCase(); if (seen.has(kk)) return false; seen.add(kk); return true; });
    d.subs.push({ id: 's' + i, name: 'Abbonamento ' + i + ' ' + ['Spotify', 'Netflix', 'iCloud', 'Disney+'][i % 4], cat: CATS[i % 9], total: 40, cycle: [1, 1, 1, 3, 6, 12][i % 6], renewal: (i % 12) + 1, split: i % 2 ? 'rate' : 'unica', members: mem, history: [], createdAt: start.toISOString(), billingDay: 1 + (i % 28), renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null });
  }
  for (let r = 0; r < nRem; r++) d.reminders.push({ id: 'r' + r, day: 3 + r * 5, h: 9, m: 0, we: 'no', rep: 'mese', onceY: y0, onceM: m0, endMode: 'mai', endCount: 12, endDate: null, start: start.toISOString(), label: '', all: r === 0, subs: r === 0 ? [] : d.subs.slice(r * 10, r * 10 + 10).map((s) => s.id), on: true });
  let seed = 12345; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const total = years * 12;
  for (let k = total; k >= 1; k--) {
    const dt = new Date(y0, m0 - k, 1); const key = mkey(dt.getFullYear(), dt.getMonth());
    const mo = {};
    for (const s of d.subs) {
      const mm = dt.getMonth() + 1; const c = s.cycle; const pos = (((mm - s.renewal) % c) + c) % c;
      for (const mem of s.members) {
        const due = c === 1 ? mem.share : (s.split === 'rate' ? Math.round(mem.share / c * 20) / 20 : (pos === 0 ? mem.share : 0));
        if (!due) continue;
        if (rnd() < paidRatio) mo[s.id + '|' + mem.name.toLowerCase()] = { on: new Date(dt.getFullYear(), dt.getMonth(), 4, 10).toISOString(), amount: due };
      }
    }
    d.payments[key] = mo;
  }
  return d;
}
module.exports = { base, stress, person, mkey, two };
