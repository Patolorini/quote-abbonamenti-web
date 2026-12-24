/* Generato da strumenti/ocr/prova-ricevuta.js: non modificare. È il lettore di ricevute di index.html, per la sola pagina di prova. */
(function () {
"use strict";
const MAX_AMOUNT = 100000; // CHF per abbonamento: oltre è quasi di sicuro un errore di battitura
const rawAmount = (s) => { // stesse regole dell'app iPhone: "1.234,50", "1'234.50", "CHF 5,75", "1.200" = 1200
  let t = String(s).toLowerCase().replace(/[\u0660-\u0669]/g, (c) => c.charCodeAt(0) - 0x660).replace(/\u066b/g, ",").replace(/\u066c/g, ".").replace(/[\s'\u2019]/g, "").replace(/^(chf|sfr|fr\.|fr|€|eur)/, "").replace(/(chf|sfr|fr\.|fr|€|eur)$/, "");
  if (!t || !/^[\d.,]+$/.test(t)) return 0;
  const dot = t.lastIndexOf("."), com = t.lastIndexOf(",");
  if (dot >= 0 && com >= 0) { const dec = dot > com ? "." : ","; t = t.split(dec === "." ? "," : ".").join("").replace(dec, "."); }
  else if (dot >= 0 || com >= 0) { const ch = dot >= 0 ? "." : ",", parts = t.split(ch);
    const thousands = parts.length > 2 || (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3 && parts[0] !== "0");
    t = thousands ? parts.join("") : parts.join("."); }
  const v = Number(t); return isFinite(v) && v >= 0 ? v : 0; // Infinity/NaN/negativi: 0, cioè non valido
};

const K = (it) => it;

const CATS = {
  musica: { name: K("Musica"), color: "#E0457B", keys: ["spotify", "apple music", "deezer", "tidal", "youtube music", "soundcloud", "audible"] },
  video: { name: K("Video"), color: "#D9342B", keys: ["netflix", "disney", "prime video", "amazon prime", "apple tv", "sky", "dazn", "paramount", "youtube", "blue", "teleclub", "zattoo"] },
  cloud: { name: K("Cloud"), color: "#2F80ED", keys: ["icloud", "google one", "dropbox", "onedrive", "drive", "cloud"] },
  giochi: { name: K("Giochi"), color: "#7B5CF0", keys: ["playstation", "ps plus", "xbox", "game pass", "nintendo", "steam", "arcade"] },
  notizie: { name: K("Notizie"), color: "#C47F17", keys: ["giornale", "news", "corriere", "nzz", "tages", "blick", "rsi", "times", "kindle", "magazine"] },
  fitness: { name: K("Fitness"), color: "#1F9D5C", keys: ["palestra", "gym", "fitness", "strava", "peloton", "yoga"] },
  software: { name: K("Software"), color: "#55657A", keys: ["office", "microsoft 365", "adobe", "chatgpt", "claude", "notion", "1password", "canva"] },
  internet: { name: K("Internet e telefono"), color: "#0E97A6", keys: ["swisscom", "sunrise", "salt", "wingo", "yallo", "internet", "telefono", "mobile", "fibra", "wifi"] },
  altro: { name: K("Altro"), color: "#8A8A8E", keys: [] },
};

/*CATALOGO-START*/
const CATALOGO = [
  // Musica
  { nome: "Spotify", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Apple Music", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Amazon Music", cat: "musica", ciclo: 1, sin: ["Amazon Music Unlimited"] },
  { nome: "YouTube Music", cat: "musica", ciclo: 1, sin: ["YT Music"] },
  { nome: "Deezer", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Tidal", cat: "musica", ciclo: 1, sin: [] },
  { nome: "SoundCloud Go", cat: "musica", ciclo: 1, sin: ["SoundCloud", "SoundCloud Go Plus"] },
  { nome: "Qobuz", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Napster", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Audible", cat: "musica", ciclo: 1, sin: [] },
  { nome: "Storytel", cat: "musica", ciclo: 1, sin: [] },
  // Video
  { nome: "Netflix", cat: "video", ciclo: 1, sin: [] },
  { nome: "Disney+", cat: "video", ciclo: 1, sin: ["Disney Plus"] },
  { nome: "Prime Video", cat: "video", ciclo: 1, sin: ["Amazon Prime Video", "Amazon Video"] },
  { nome: "Apple TV+", cat: "video", ciclo: 1, sin: ["Apple TV Plus"] },
  { nome: "Sky Show", cat: "video", ciclo: 1, sin: ["Sky Schweiz", "Sky Italia", "Sky TV"] },
  { nome: "DAZN", cat: "video", ciclo: 1, sin: [] },
  { nome: "Paramount+", cat: "video", ciclo: 1, sin: ["Paramount Plus"] },
  { nome: "Max", cat: "video", ciclo: 1, sin: ["HBO Max", "HBO"], debole: true },
  { nome: "YouTube Premium", cat: "video", ciclo: 1, sin: [] },
  { nome: "Crunchyroll", cat: "video", ciclo: 1, sin: [] },
  { nome: "Infinity+", cat: "video", ciclo: 1, sin: ["Infinity Plus", "Infinity TV"] },
  { nome: "discovery+", cat: "video", ciclo: 1, sin: ["Discovery Plus"] },
  { nome: "MUBI", cat: "video", ciclo: 1, sin: [] },
  { nome: "Blue (Swisscom)", cat: "video", ciclo: 1, sin: ["Swisscom Blue", "Blue TV"] },
  { nome: "Teleclub", cat: "video", ciclo: 1, sin: [] },
  { nome: "Zattoo", cat: "video", ciclo: 1, sin: [] },
  { nome: "Wilmaa", cat: "video", ciclo: 1, sin: [] },
  { nome: "Teleboy", cat: "video", ciclo: 1, sin: [] },
  { nome: "Joyn", cat: "video", ciclo: 1, sin: [] },
  // Cloud
  { nome: "iCloud+", cat: "cloud", ciclo: 1, sin: ["iCloud Plus"] },
  { nome: "Google One", cat: "cloud", ciclo: 1, sin: [] },
  { nome: "Dropbox", cat: "cloud", ciclo: 1, sin: [] },
  { nome: "OneDrive", cat: "cloud", ciclo: 1, sin: ["Microsoft OneDrive"] },
  { nome: "Proton", cat: "cloud", ciclo: 1, sin: ["Proton Drive", "Proton Mail"] },
  { nome: "pCloud", cat: "cloud", ciclo: 1, sin: [] },
  { nome: "MEGA", cat: "cloud", ciclo: 1, sin: ["MEGA.nz"], debole: true },
  { nome: "Backblaze", cat: "cloud", ciclo: 1, sin: [] },
  // Giochi
  { nome: "PlayStation Plus", cat: "giochi", ciclo: 1, sin: ["PS Plus", "PSN Plus", "PlayStation Network"] },
  { nome: "Xbox Game Pass", cat: "giochi", ciclo: 1, sin: ["Game Pass", "Xbox Live"] },
  { nome: "Nintendo Switch Online", cat: "giochi", ciclo: 1, sin: ["Nintendo Online"] },
  { nome: "EA Play", cat: "giochi", ciclo: 1, sin: [] },
  { nome: "Ubisoft+", cat: "giochi", ciclo: 1, sin: ["Ubisoft Plus"] },
  { nome: "Apple Arcade", cat: "giochi", ciclo: 1, sin: [] },
  { nome: "Google Play Pass", cat: "giochi", ciclo: 1, sin: [] },
  { nome: "GeForce Now", cat: "giochi", ciclo: 1, sin: ["Nvidia GeForce Now"] },
  { nome: "Twitch", cat: "giochi", ciclo: 1, sin: ["Twitch Turbo"] },
  { nome: "Discord Nitro", cat: "giochi", ciclo: 1, sin: [] },
  { nome: "Roblox Premium", cat: "giochi", ciclo: 1, sin: ["Roblox"] },
  { nome: "Fortnite Crew", cat: "giochi", ciclo: 1, sin: ["Fortnite"] },
  // Notizie e lettura
  { nome: "NZZ", cat: "notizie", ciclo: 1, sin: ["Neue Zürcher Zeitung"] },
  { nome: "Tages-Anzeiger", cat: "notizie", ciclo: 1, sin: ["Tagesanzeiger", "Tagi"] },
  { nome: "Blick+", cat: "notizie", ciclo: 1, sin: ["Blick Plus"], debole: true },
  { nome: "Le Temps", cat: "notizie", ciclo: 1, sin: [], debole: true },
  { nome: "Corriere della Sera", cat: "notizie", ciclo: 1, sin: [] },
  { nome: "La Repubblica", cat: "notizie", ciclo: 1, sin: ["Repubblica"] },
  { nome: "Il Sole 24 Ore", cat: "notizie", ciclo: 1, sin: ["Sole 24 Ore"] },
  { nome: "La Stampa", cat: "notizie", ciclo: 1, sin: [], debole: true },
  { nome: "Corriere del Ticino", cat: "notizie", ciclo: 1, sin: ["CdT"] },
  { nome: "The Economist", cat: "notizie", ciclo: 1, sin: ["Economist"] },
  { nome: "Financial Times", cat: "notizie", ciclo: 1, sin: ["FT.com"] },
  { nome: "The New York Times", cat: "notizie", ciclo: 1, sin: ["NYT", "NY Times", "New York Times"] },
  { nome: "Medium", cat: "notizie", ciclo: 1, sin: [], debole: true },
  { nome: "Kindle Unlimited", cat: "notizie", ciclo: 1, sin: [] },
  { nome: "Apple News+", cat: "notizie", ciclo: 1, sin: ["Apple News Plus"] },
  { nome: "Substack", cat: "notizie", ciclo: 1, sin: [] },
  { nome: "Patreon", cat: "notizie", ciclo: 1, sin: [] },
  // Fitness e benessere
  { nome: "Palestra", cat: "fitness", ciclo: 1, sin: ["Gym"], debole: true },
  { nome: "Migros Fitness", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Activ Fitness", cat: "fitness", ciclo: 1, sin: ["Activfitness"] },
  { nome: "Update Fitness", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Fitnesspark", cat: "fitness", ciclo: 1, sin: ["Fitness Park"] },
  { nome: "Basefit", cat: "fitness", ciclo: 1, sin: ["Base Fit"] },
  { nome: "Holmes Place", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Strava", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Peloton", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Apple Fitness+", cat: "fitness", ciclo: 1, sin: ["Apple Fitness Plus"] },
  { nome: "Fitbit Premium", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Headspace", cat: "fitness", ciclo: 1, sin: [] },
  { nome: "Calm", cat: "fitness", ciclo: 1, sin: [], debole: true },
  { nome: "Freeletics", cat: "fitness", ciclo: 1, sin: [] },
  // Software e app
  { nome: "Microsoft 365", cat: "software", ciclo: 12, sin: ["Office 365", "Microsoft Office", "M365"] },
  { nome: "Adobe Creative Cloud", cat: "software", ciclo: 1, sin: ["Creative Cloud", "Adobe CC", "Adobe"] },
  { nome: "ChatGPT Plus", cat: "software", ciclo: 1, sin: ["ChatGPT", "OpenAI"] },
  { nome: "Claude Pro", cat: "software", ciclo: 1, sin: ["Claude AI", "Anthropic"] },
  { nome: "Google AI Pro", cat: "software", ciclo: 1, sin: ["Google One AI Premium", "Gemini Advanced", "Google Gemini"] },
  { nome: "Perplexity Pro", cat: "software", ciclo: 1, sin: ["Perplexity"] },
  { nome: "GitHub Copilot", cat: "software", ciclo: 1, sin: [] },
  { nome: "Notion", cat: "software", ciclo: 1, sin: [] },
  { nome: "1Password", cat: "software", ciclo: 1, sin: ["One Password"] },
  { nome: "Bitwarden", cat: "software", ciclo: 1, sin: [] },
  { nome: "Dashlane", cat: "software", ciclo: 1, sin: [] },
  { nome: "Canva Pro", cat: "software", ciclo: 1, sin: ["Canva"] },
  { nome: "Grammarly", cat: "software", ciclo: 1, sin: [] },
  { nome: "NordVPN", cat: "software", ciclo: 1, sin: ["Nord VPN"] },
  { nome: "ExpressVPN", cat: "software", ciclo: 1, sin: ["Express VPN"] },
  { nome: "Proton VPN", cat: "software", ciclo: 1, sin: ["ProtonVPN"] },
  { nome: "Duolingo", cat: "software", ciclo: 1, sin: ["Duolingo Super", "Super Duolingo"] },
  { nome: "Babbel", cat: "software", ciclo: 1, sin: [] },
  { nome: "LinkedIn Premium", cat: "software", ciclo: 1, sin: ["LinkedIn"] },
  { nome: "Tinder", cat: "software", ciclo: 1, sin: ["Tinder Gold", "Tinder Plus"] },
  { nome: "Bumble", cat: "software", ciclo: 1, sin: ["Bumble Boost"] },
  { nome: "Apple One", cat: "software", ciclo: 1, sin: [] },
  { nome: "Todoist", cat: "software", ciclo: 1, sin: [] },
  { nome: "Evernote", cat: "software", ciclo: 1, sin: [] },
  // Internet e telefono
  { nome: "Swisscom", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Sunrise", cat: "internet", ciclo: 1, sin: [], debole: true },
  { nome: "Salt", cat: "internet", ciclo: 1, sin: ["Salt Mobile"], debole: true },
  { nome: "Wingo", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Yallo", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Lebara", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Lycamobile", cat: "internet", ciclo: 1, sin: ["Lyca Mobile"] },
  { nome: "Coop Mobile", cat: "internet", ciclo: 1, sin: [] },
  { nome: "M-Budget Mobile", cat: "internet", ciclo: 1, sin: ["M Budget", "Migros Mobile"] },
  { nome: "Galaxus Mobile", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Quickline", cat: "internet", ciclo: 1, sin: [] },
  { nome: "init7", cat: "internet", ciclo: 1, sin: ["Init Seven"] },
  { nome: "TIM", cat: "internet", ciclo: 1, sin: ["TIM Italia", "Telecom Italia"], debole: true },
  { nome: "Vodafone", cat: "internet", ciclo: 1, sin: [] },
  { nome: "WindTre", cat: "internet", ciclo: 1, sin: ["Wind Tre", "Wind 3"] },
  { nome: "Iliad", cat: "internet", ciclo: 1, sin: [] },
  { nome: "Fastweb", cat: "internet", ciclo: 1, sin: [] },
  { nome: "ho. Mobile", cat: "internet", ciclo: 1, sin: ["Ho Mobile"] },
  // Altro
  { nome: "Abbonamento generale FFS", cat: "altro", ciclo: 12, sin: ["GA FFS", "GA SBB", "Generalabonnement", "SBB Generalabonnement", "AG CFF", "Abbonamento generale", "Abonnement général", "GA 1. Klasse", "GA 2. Klasse"] },
  { nome: "Mezza tariffa FFS", cat: "altro", ciclo: 12, sin: ["Mezza tariffa", "Halbtax", "Halbtax SBB", "Demi-tarif"] },
  { nome: "Mobility", cat: "altro", ciclo: 1, sin: ["Mobility Carsharing"], debole: true },
  { nome: "Amazon Prime", cat: "altro", ciclo: 1, sin: [] },
  { nome: "Revolut Premium", cat: "altro", ciclo: 1, sin: ["Revolut"] },
];
/*CATALOGO-END*/
/** Minuscole, senza accenti né segni, spazi singoli ("Disney+" -> "disney", "Zürich!" -> "zurich"). */
const normalizza = (s) => String(s == null ? "" : s).toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Nomi e sinonimi già normalizzati, calcolati una volta sola (stessa lunghezza e ordine di CATALOGO). */
const CATALOGO_TERMINI = CATALOGO.map((v) => [normalizza(v.nome), ...v.sin.map(normalizza)].filter(Boolean));
/**
 * Ricerca per nome e sinonimi, anche parziale. Ordine: nome che inizia con la ricerca, poi nome con una parola che inizia così ("tim" -> TIM prima di Financial Times),
 * poi sinonimo, poi la ricerca a metà di una parola del nome.
 * Ricerca vuota: tutto il catalogo (la UI lo raggruppa per tipo). Restituisce una copia: l'elenco non si altera.
 */
const cercaCatalogo = (q) => {
  const s = normalizza(q);
  if (!s) return CATALOGO.slice();
  const trovati = [];
  CATALOGO.forEach((v, i) => {
    const [nome, ...sin] = CATALOGO_TERMINI[i];
    const rango = nome.startsWith(s) ? 0 : (" " + nome).includes(" " + s) ? 1 : sin.some((x) => x.includes(s)) ? 2 : nome.includes(s) ? 3 : -1;
    if (rango >= 0) trovati.push([rango, i]);
  });
  return trovati.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => CATALOGO[i]);
};
/**
 * La voce il cui nome o sinonimo compare come parola intera nel testo (la più lunga vince: "Amazon Prime Video" non è "Amazon Prime"), o null.
 * `contesto` (facoltativo): le parti del testo dove una voce `debole` è credibile (riga "Da:" e prima riga). Senza `contesto` nessun filtro;
 * con `contesto` una voce debole conta solo se il suo nome o sinonimo compare lì ("Il tuo abbonamento max scade" in mezzo al testo = nessuna voce).
 */
const trovaNelCatalogo = (testo, contesto) => {
  const t = " " + normalizza(testo) + " ";
  if (t.length < 3) return null;
  const c = contesto === undefined ? null : " " + normalizza(contesto) + " ";
  let meglio = null, lung = 0;
  CATALOGO.forEach((v, i) => {
    const dove = v.debole && c !== null ? c : t;
    for (const x of CATALOGO_TERMINI[i]) if (x.length > lung && dove.includes(" " + x + " ")) { meglio = v; lung = x.length; }
  });
  return meglio;
};
// ---------- Lettore di ricevute (inserimento rapido) ----------
// Funzioni PURE: nessun accesso a S, al DOM o alla rete; il testo incollato non viene salvato né registrato. Le stesse regole sono nell'app iPhone
// (stessi casi in test/catalogo/casi-ricevute.json). Restituiscono solo stringhe e numeri: chi le mostra usa textContent, mai innerHTML.
const RIC_MAX_CHARS = 20000; // oltre non si legge: una ricevuta è corta e così il tempo resta limitato
/** Mesi (senza accenti, minuscoli) in it, de, en, fr, es: nome intero e abbreviazione. Evitati "set" e "ago" (parole comuni). */
const RIC_MESI = (() => {
  const m = {}, add = (n, ...nomi) => nomi.forEach((x) => { m[x] = n; });
  add(1, "gennaio", "gen", "januar", "janner", "jan", "january", "janvier", "janv", "enero", "ene");
  add(2, "febbraio", "feb", "februar", "february", "fevrier", "fevr", "febrero");
  add(3, "marzo", "mar", "marz", "march", "mars");
  add(4, "aprile", "apr", "april", "avril", "avr", "abril", "abr");
  add(5, "maggio", "mag", "mai", "may", "mayo");
  add(6, "giugno", "giu", "juni", "jun", "june", "juin", "junio");
  add(7, "luglio", "lug", "juli", "jul", "july", "juillet", "juil", "julio");
  add(8, "agosto", "august", "aug", "aout");
  add(9, "settembre", "september", "sep", "sept", "septembre", "septiembre", "setiembre");
  add(10, "ottobre", "ott", "oktober", "okt", "october", "oct", "octobre", "octubre");
  add(11, "novembre", "november", "noviembre", "nov");
  add(12, "dicembre", "dic", "dezember", "dez", "december", "dec", "decembre", "diciembre");
  return m;
})();
const RIC_MESE_RE = Object.keys(RIC_MESI).sort((a, b) => b.length - a.length).join("|");
const RIC_VAL = "chf|sfr|fr|eur|usd|gbp|us\\$|€|\\$|£";
const RIC_VALUTA = { chf: "CHF", sfr: "CHF", fr: "CHF", franken: "CHF", franc: "CHF", francs: "CHF", franchi: "CHF", eur: "EUR", euro: "EUR", euros: "EUR", "€": "EUR", usd: "USD", "us$": "USD", $: "USD", dollar: "USD", dollars: "USD", dollari: "USD", gbp: "GBP", "£": "GBP" };
// Un numero (con migliaia "1'234", "1.234,50", "1 234"; "5.-" = 5) e la valuta subito prima o subito dopo. Ogni parte ha un inizio obbligatorio: niente backtracking esponenziale.
const RIC_NUM = /\d{1,3}(?: \d{3}(?!\d))+(?:[.,]\d{1,2}(?!\d))?(?:[.,][-–—](?!\d))?|\d+(?:[.,'’]\d+)*(?:[.,][-–—](?!\d))?/g;
const RIC_NUM_OK = /^(?:\d{1,3}(?:[.,' \u2019]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)$/;
const RIC_PRE = new RegExp("(^|[^a-z])(?:([-−])[ ]?)?(" + RIC_VAL + ")\\.?[ ]{0,2}(?:([-−])[ ]?)?$");
const RIC_POST = new RegExp("^[ ]{0,2}(" + RIC_VAL + "|euros?|franken|francs?|franchi|dollars?|dollari)\\.?(?![a-z0-9])");
const RIC_GIORNO_DOPO = new RegExp("^(?:st|nd|rd|th|er|ere|o|º|°)?\\.?[ ]{0,2}(?:of |de |del |d')?(?:" + RIC_MESE_RE + ")(?![a-z])");
// Parole vicine all'importo giusto: "forte" = totale/total/betrag/importo/amount/importe/montant; "debole" = prezzo/price/preis/prix/precio/costo.
const RIC_KW_FORTE = /(?:^|[^a-z])(sub|sous|zwischen)?[ -]?(totale|total|totaal|gesamt\w*|betrag|summe|importo|amount|importe|montant|a pagare|zu zahlen|a payer|to pay)(?![a-z])/g;
const RIC_KW_DEBOLE = /(?:^|[^a-z])(?:prezzo|price|preis|prix|precio|costo|coste|cost|kosten)(?![a-z])/;
// Ciclo (su testo normalizzato: minuscolo, senza accenti né segni, parole separate da uno spazio). Non si confonde "year 2026" con un ciclo.
const RIC_MESI_P = "(?:mesi|monate|monaten|monats|months|mois|meses)";
const RIC_CICLI = [
  [3, ["trimestre", "trimestri", "trimestrale", "trimestrali", "trimestriel\\w*", "trimestral\\w*", "quarter", "quarterly", "quartal\\w*", "vierteljahr\\w*", "(?:3|tre|drei|three|trois|tres) " + RIC_MESI_P]],
  [6, ["semestre", "semestri", "semestrale", "semestrali", "semestriel\\w*", "semestral\\w*", "semester", "halbjahr\\w*", "(?:6|sei|sechs|six|seis) " + RIC_MESI_P]],
  [12, ["anno", "annuale", "annuali", "annuo", "annua", "annui", "annualmente", "jahr", "jahres\\w*", "jahrlich\\w*", "yearly", "annual", "annually", "year", "annuel\\w*", "anual\\w*",
    "(?:par|per|chaque|un|1|d un|de l|tous les) an", "tous les ans", "(?:al|por|cada|un|el) ano", "\\d+ an", "(?:12|dodici|zwolf|twelve|douze|doce) " + RIC_MESI_P]],
  [1, ["mese", "mensile", "mensili", "mensilmente", "monat", "monats\\w*", "monatlich\\w*", "monthly", "month", "mois", "mensuel\\w*", "mensual\\w*", "(?:al|por|cada|un|1|este) mes"]],
].map(([c, alt]) => [c, new RegExp(" (?:" + alt.join("|") + ")(?= (?!(?:19|20)\\d\\d(?: |$)))", "g")]);
/** Il ciclo (1, 3, 6, 12) letto in un pezzo di testo: la parola più vicina all'inizio, o con `ultimo` quella più vicina alla fine ("3 mois" vince su "mois"); null se niente. */
function ricCiclo(pezzo, ultimo) {
  const t = " " + normalizza(pezzo) + " ";
  let meglio = null, ms = 0, me = 0;
  for (const [c, re] of RIC_CICLI) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(t))) {
      const s = m.index, e = s + m[0].length;
      if (meglio === null || (ultimo ? e > me || (e === me && s < ms) : s < ms || (s === ms && e > me))) { meglio = c; ms = s; me = e; }
      if (!ultimo) break;
      if (m[0] === "") re.lastIndex++;
    }
  }
  return meglio;
}
const ricEach = (re, s, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(s))) { fn(m); if (m[0] === "") re.lastIndex++; } };
/** Testo pulito, stessa lunghezza dopo: a capo uniformi, niente caratteri di controllo o di direzione (RTL), spazi strani = spazio. */
const ricPulisci = (t) => String(t == null ? "" : t).slice(0, RIC_MAX_CHARS).replace(/\r\n?|\u2028|\u2029/g, "\n")
  .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
  .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, " ");
/** Minuscolo e senza accenti, lettera per lettera (le posizioni restano quelle del testo originale). */
const ricFold = (s) => { const f = s.replace(/[\u00c0-\u024f]/g, (c) => c.normalize("NFD")[0]).toLowerCase(); return f.length === s.length ? f : s.replace(/[^\x00-\x7f]/g, " ").toLowerCase(); };
const ricGiornoValido = (d, m, y) => m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 ? (y === null || (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);
/** Importi vicini a una valuta: [{ini, fin, valore, valuta, neg, kw}] in ordine di testo. Date, telefoni, IBAN, numeri di fattura, CAP e percentuali non sono importi. */
function ricImporti(F) {
  const out = []; let precFin = 0;
  ricEach(RIC_NUM, F, (m) => {
    const tok = m[0], i = m.index, j = i + tok.length, prev = F[i - 1] || "", next = F[j] || "";
    const pulito = tok.replace(/[.,][-–—]$/, "");
    if (!RIC_NUM_OK.test(pulito)) return; // "19.11.2026", "1.2.3", "2026-0045"…
    if (/[./:\-,]/.test(prev) && /\d/.test(F[i - 2] || "")) return; // pezzo di una data, di un'ora o di un codice
    if ((next === "/" || next === ":" || next === "-") && /\d/.test(F[j + 1] || "")) return;
    if (next === "%") return;
    if (/^\d{1,2}$/.test(tok) && RIC_GIORNO_DOPO.test(F.slice(j, j + 24))) return; // "19 novembre": è un giorno
    let valuta = null, neg = false, ini = i, fin = j;
    const pre = F.slice(Math.max(0, i - 14), i), mp = RIC_PRE.exec(pre);
    if (mp && !(mp[3] === "fr" && /[.@/]/.test(mp[1]))) { // "www.sito.fr 12" non è "Fr. 12"
      valuta = RIC_VALUTA[mp[3]]; neg = !!(mp[2] || mp[4]); ini = i - pre.length + mp.index + mp[1].length;
    } else {
      const mq = RIC_POST.exec(F.slice(j, j + 16));
      if (!mq) return;
      const fm = j + mq[0].length;
      if (/^[ ]{0,2}[-−]?[ ]?\d/.test(F.slice(fm, fm + 5))) return; // la valuta appartiene al numero che segue ("… 67 CHF 9.90")
      valuta = RIC_VALUTA[mq[1]]; neg = (prev === "-" || prev === "−") && !/[a-z0-9]/.test(F[i - 2] || " "); fin = fm;
    }
    const valore = Math.round(rawAmount(pulito) * 100) / 100;
    // parola "totale/total/…" tra l'importo precedente e questo (al massimo 40 caratteri, senza riga vuota)
    let w = F.slice(Math.max(precFin, ini - 40), ini); const k = w.lastIndexOf("\n\n"); if (k >= 0) w = w.slice(k + 2);
    let kw = RIC_KW_DEBOLE.test(w) ? 1 : 0, mk; RIC_KW_FORTE.lastIndex = 0;
    while ((mk = RIC_KW_FORTE.exec(w))) { if (!mk[1]) { kw = 2; break; } }
    out.push({ ini, fin, valore, valuta, neg, kw }); precFin = fin;
  });
  return out;
}
/* Giorno senza mese ("addebito il 19", "il 19 di ogni mese", "Abbuchung am 19."): vale solo con una parola d'addebito prima (e l'articolo) o con "di ogni mese / des Monats" dopo,
 * e solo se il numero non è un importo, una data, un telefono o una quantità. Testo già piegato da ricFold (minuscolo, senza accenti). */
const RIC_G_NUM = "(?<![\\d.,'/:\\-])(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th|er|o|º|°)?";
const RIC_G_FINE = "(?![a-z0-9º°]|[.,'/:\\-] ?\\d|[ \\t]*(?:\\d|%|€|\\$|£|(?:chf|eur|usd|gbp|fr|franchi|franken|francs?|euros?|giorni|days|tage|jours|dias|ore|uhr|mesi|months?|monate|mois|meses|anni|years?|jahre)(?![a-z]))|[ \\t.]{0,3}(?:of |de |del |di |d')?(?:" + RIC_MESE_RE + ")(?![a-z]))";
const RIC_G_ADDEBITO = new RegExp("(?<![a-z])(?:addebit|prelev|preliev|abbuch|abgebucht|belast|charg|debit|bill|renew|rinnov|preleve|cargo|cobr)[a-z]*(?:[ \\t:]+(?:automatico|previsto|sara|viene|verra|avviene|effettuato|erfolgt|immer|jeweils|will|be|is|sera|se|cada|ogni|mese|mensile|each|month|monthly|chaque|mois)){0,4}[ \\t:]+(?:il giorno|il|am|le|el dia|el|on the(?= \\d{1,2}(?:st|nd|rd|th))|on day|giorno|dia)[ \\t]+" + RIC_G_NUM + RIC_G_FINE, "g");
const RIC_G_OGNI_MESE = new RegExp("(?<![a-z])(?:il giorno|il|am|le|el dia|el|on the)[ \\t]+" + RIC_G_NUM + "\\.?[ \\t]+(?:di ogni mese|di ciascun mese|del mese|des monats|jedes monats|jeden monats|eines jeden monats|of (?:each|every|the) month|de chaque mois|du mois|de cada mes|del mes)(?![a-z])", "g");
function ricGiorno(F) {
  for (const re of [RIC_G_ADDEBITO, RIC_G_OGNI_MESE]) { re.lastIndex = 0; const m = re.exec(F); if (m) return +m[1]; }
  return null;
}
/** Data di addebito: [{idx, d, m}] in ordine di testo (solo date che esistono nel calendario e che non sono dentro un importo). */
function ricDate(F, importi) {
  const trovate = [];
  const aggiungi = (idx, len, d, m, y) => {
    if (!ricGiornoValido(d, m, y)) return;
    for (const c of importi) if (idx < c.fin && idx + len > c.ini) return;
    trovate.push({ idx, d, m });
  };
  ricEach(/(^|[^\d])((?:19|20)\d\d)([-/.])(\d{1,2})\3(\d{1,2})(?!\d)/g, F, (m) => aggiungi(m.index + m[1].length, m[0].length - m[1].length, +m[5], +m[4], +m[2])); // 2026-11-19
  ricEach(/(^|[^\d])(\d{1,2})([./-])(\d{1,2})\3(\d{4}|\d{2})(?!\d)/g, F, (m) => { // 19.11.2026, 19/11/2026 (e 11/19/2026 all'americana quando il secondo numero supera 12)
    let d = +m[2], mo = +m[4]; const a = m[5].length === 2 ? 2000 + +m[5] : +m[5];
    if (m[5].length === 4 && !/^(?:19|20)/.test(m[5])) return;
    if (m[3] === "/" && mo > 12 && d <= 12) [d, mo] = [mo, d];
    aggiungi(m.index + m[1].length, m[0].length - m[1].length, d, mo, a);
  });
  ricEach(new RegExp("(^|[^\\d])(\\d{1,2})(?:st|nd|rd|th|er|ere|o|º|°)?\\.?[ ]{0,2}(?:of |de |del |d')?(" + RIC_MESE_RE + ")(?![a-z])(?:[ ,.]{0,3}((?:19|20)\\d\\d)(?!\\d))?", "g"), F, (m) => // 19 novembre, 19. November, 19 de noviembre
    aggiungi(m.index + m[1].length, m[0].length - m[1].length, +m[2], RIC_MESI[m[3]], m[4] ? +m[4] : null));
  ricEach(new RegExp("(^|[^a-z])(" + RIC_MESE_RE + ")\\.?[ ]{1,2}(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:/])(?:[ ,]{1,3}((?:19|20)\\d\\d)(?!\\d))?", "g"), F, (m) => // Nov 19, 2026
    aggiungi(m.index + m[1].length, m[0].length - m[1].length, +m[3], RIC_MESI[m[2]], m[4] ? +m[4] : null));
  return trovate.sort((a, b) => a.idx - b.idx);
}
const RIC_ADDEBITO = /addebit|abbuch|belast|prelev|debit|charg|bill|renew|rinnov|renov|verlang|prochain|nachst|next|prossim|proxim|scad|fallig|echeance|vencim|cobr|cargo|zahlung|payment|pagament|paiement|pago/;
const RIC_NO_NOME = new Set(("ciao hallo hello hi hey bonjour bonsoir salut hola buongiorno buonasera guten gentile spettabile dear sehr cher chere estimado estimada grazie danke thank thanks merci gracias oggetto subject betreff objet asunto " +
  "ricevuta fattura rechnung receipt invoice facture factura quittung beleg conferma bestatigung confirmation confirmacion totale total importo betrag amount importe montant prezzo preis price prix precio addebito abbuchung pagamento zahlung payment paiement pago " +
  "abbonamento abonnement subscription suscripcion abo il lo la le i gli un una the an der die das ein eine les des du une el los las re fwd fw da from von de van mittente sender absender expediteur remitente acquisto kauf purchase achat compra carta karte card kartenzahlung bestellung order ordine commande pedido").split(" "));
/** Nome da una riga "Da:/From:/Von:/De:" ("Spotify <no-reply@…>" -> "Spotify"; solo un indirizzo e-mail -> ""). */
function ricNomeDaRiga(s) {
  const n = String(s).slice(0, 300).replace(/<[^>]*>?/g, " ").replace(/\S+@\S+/g, " ").replace(/\s+/g, " ").trim().replace(/^["“”«»'`´‘’]+|["“”«»'`´‘’]+$/g, "").replace(/[,;:.\s]+$/, "").trim();
  return n.length >= 2 && n.length <= 60 && /\p{L}/u.test(n) && !/[<>]/.test(n) ? n : "";
}
/** Nome dalla prima riga, solo se sembra un nome: corta (al massimo 3 parole), con la maiuscola, senza cifre né punteggiatura da frase, non un saluto o un'intestazione. */
function ricNomeDaPrimaRiga(riga) {
  const r = riga.trim();
  if (r.length < 2 || r.length > 32 || !/^\p{Lu}/u.test(r) || /[\d,:;!?@<>()[\]{}\/\\|*#=]/.test(r) || /[.]$/.test(r)) return "";
  const parole = r.split(/\s+/);
  return parole.length <= 3 && !RIC_NO_NOME.has(normalizza(parole[0])) ? r : "";
}
/**
 * Legge il testo di una ricevuta, di un SMS o di una riga dell'estratto conto e propone i dati del modulo "Nuovo abbonamento".
 * Restituisce { nome, cat, importo, valuta, ciclo, giorno, mese, dalCatalogo, avvisi }; ciò che non riconosce resta ""/null (ciclo: 1 + avviso).
 * `avvisi` sono codici stabili, tradotti dalla UI: "valuta:EUR" (valuta diversa da CHF, nessuna conversione), "importo-assente" (nessun importo, o fuori da 0–MAX_AMOUNT,
 * o negativo), "importi-multipli", "ciclo-assunto", "nome-assente", "giorno-assente". `oggi` è nell'interfaccia (come nell'app iPhone) ma oggi non cambia il risultato:
 * si legge solo il giorno, applicato dal modulo al mese corrente.
 */
function leggiRicevuta(testo, oggi) {
  const T = ricPulisci(testo), F = ricFold(T);
  const righe = T.split("\n");
  // ---- importo, valuta e ciclo
  const cand = ricImporti(F), validi = cand.filter((c) => !c.neg && c.valore > 0);
  let importo = null, valuta = null, ciclo = null, scelto = null;
  if (validi.length) {
    scelto = validi.reduce((b, c) => (c.kw > b.kw ? c : b)); // vicino a "totale/total/…", altrimenti il primo
    if (scelto.valore <= MAX_AMOUNT) { importo = scelto.valore; valuta = scelto.valuta; } // oltre il massimo: nessun importo (e nessun altro importo inventato)
  }
  const multipli = importo !== null && new Set(validi.filter((c) => c.valore <= MAX_AMOUNT).map((c) => c.valore)).size > 1;
  if (scelto) { // il ciclo vicino all'importo scelto: dopo, poi prima (sulla stessa riga, senza passare all'importo accanto), poi in tutto il testo
    const k = cand.indexOf(scelto), prima = k > 0 ? cand[k - 1].fin : 0, dopo = k + 1 < cand.length ? cand[k + 1].ini : Infinity;
    let ls = F.lastIndexOf("\n", scelto.ini - 1) + 1; if (ls > scelto.ini) ls = 0;
    let le = F.indexOf("\n", scelto.fin); if (le < 0) le = F.length;
    ciclo = ricCiclo(T.slice(scelto.fin, Math.min(scelto.fin + 80, le, dopo)), false) || ricCiclo(T.slice(Math.max(ls, scelto.ini - 80, prima), scelto.ini), true);
  }
  if (importo === null) valuta = null;
  const cicloAssunto = (ciclo = ciclo || (multipli ? null : ricCiclo(T, false))) === null; // con importi diversi il ciclo di un altro importo non vale: meglio assumere e dirlo
  if (cicloAssunto) ciclo = 1;
  // ---- giorno e mese (la data vicina a una parola d'addebito, altrimenti la prima)
  const date = ricDate(F, cand);
  const vicina = date.find((x) => { const ls = F.lastIndexOf("\n", x.idx - 1) + 1; return RIC_ADDEBITO.test(F.slice(Math.max(ls > x.idx ? 0 : ls, x.idx - 45), x.idx)); });
  const solo = vicina ? null : ricGiorno(F); // il giorno senza mese batte una data che non ha parole d'addebito (es. la data della fattura)
  const data = vicina || (solo !== null ? { d: solo, m: null } : date[0] || null);
  // ---- nome: catalogo, poi "Da:/From:/Von:/De:", poi la prima riga
  const daRighe = []; ricEach(/^[ \t]*(?:da|from|von|de|van|mittente|sender|absender|expediteur|remitente)[ \t]*:[ \t]*(.*)$/gim, T, (m) => { if (daRighe.length < 5) daRighe.push(m[1]); });
  const primaRiga = righe.find((r) => r.trim() !== "") || "";
  // una voce debole vale in "Da:" o se la prima riga INIZIA con il suo nome ("Max – ricevuta"; non "Hi Max," né "Your HBO Max plan…")
  const pr = " " + normalizza(primaRiga) + " ", iniziaDebole = CATALOGO_TERMINI.some((ts, i) => CATALOGO[i].debole && ts.some((x) => pr.startsWith(" " + x + " ")));
  const voce = trovaNelCatalogo(T, (iniziaDebole ? primaRiga : "") + "\n" + daRighe.join("\n"));
  let nome = "", cat = "altro";
  if (voce) { nome = voce.nome; cat = CATS[voce.cat] ? voce.cat : "altro"; }
  else { for (const r of daRighe) { nome = ricNomeDaRiga(r); if (nome) break; } if (!nome) nome = ricNomeDaPrimaRiga(primaRiga); }
  // ---- ciclo assunto ma il servizio del catalogo ha il suo (Microsoft 365, FFS: annuale): vale quello. Se nel testo c'è una parola di ciclo (di un altro importo) resta prudente
  const daCatalogo = cicloAssunto && !!voce && voce.ciclo !== 1 && ricCiclo(T, false) === null;
  if (daCatalogo) ciclo = voce.ciclo;
  // ---- avvisi
  const avvisi = [];
  if (valuta && valuta !== "CHF") avvisi.push("valuta:" + valuta);
  if (importo === null) avvisi.push("importo-assente");
  if (multipli) avvisi.push("importi-multipli");
  if (cicloAssunto && !daCatalogo) avvisi.push("ciclo-assunto");
  if (!nome) avvisi.push("nome-assente");
  if (!data) avvisi.push("giorno-assente");
  return { nome, cat, importo, valuta, ciclo, giorno: data ? data.d : null, mese: data ? data.m : null, dalCatalogo: !!voce, avvisi };
}

window.leggiRicevuta = leggiRicevuta;
})();
