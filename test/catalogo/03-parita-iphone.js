// Parità web/iPhone dell'inserimento rapido: fa girare CATALOGO, normalizza, cercaCatalogo e leggiRicevuta presi da index.html su molti ingressi
// (generati, con un seme fisso) e li scrive in parita-web.json. La prova Swift RicevuteTests.testParitaConIlWeb rifà tutto con il codice iPhone e
// pretende le stesse risposte: così anche le differenze fra JavaScript e Swift (ICU, UTF-16, Unicode) si vedono.
// Uso (solo Node, niente browser):  node test/catalogo/03-parita-iphone.js            controlla che parita-web.json sia quello di index.html di adesso
//                                   node test/catalogo/03-parita-iphone.js --scrivi   lo rigenera (dopo aver cambiato il lettore o il catalogo)
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "../.."), FILE = path.join(__dirname, "parita-web.json");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

/** Il pezzo di index.html da `da` (compreso) fino a `a` (escluso). */
function pezzo(da, a) {
  const i = html.indexOf(da), j = html.indexOf(a, i + 1);
  if (i < 0 || j < 0) throw new Error(`index.html: non trovo il blocco fra ${JSON.stringify(da)} e ${JSON.stringify(a)}`);
  return html.slice(i, j);
}
const codice = "const K = (s) => s;\n"
  + pezzo("const MAX_AMOUNT", "const parseAmount")
  + pezzo("const CATS = {", "/** Il nome del tipo")
  + pezzo("/*CATALOGO-START*/", "// Icona dell'app nei colori del tema")
  + "\n;({ CATALOGO, normalizza, cercaCatalogo, leggiRicevuta })";
const W = vm.runInNewContext(codice);

// ------------------------------------------------------------------ ingressi (deterministici)
let seme = 20261222;
const caso = (n) => { seme = (Math.imul(seme, 1103515245) + 12345) & 0x7fffffff; return (seme >>> 8) % n; };
const scegli = (a) => a[caso(a.length)];
const TERMINI = W.CATALOGO.flatMap((v) => [v.nome, ...v.sin]);
const PEZZI = ["CHF", "Fr.", "fr", "SFr.", "€", "EUR", "Euro", "$", "US$", "USD", "£", "GBP", "franken", "francs", "-", "−", "–", "—", ".-", ".–", ".", ",", "'", "’", "/", ":", "%",
  "0", "1", "5", "12", "19", "31", "32", "99", "2026", "4051", "100000", "100001", "1.200", "1,200", "1'234.50", "1 234", "5,75", "12.95", "9.90", "0.00", "079 123 45 67", "CH93 0076 2011 6238 5295 7",
  "19.11.2026", "31.02.2026", "29.02.2028", "32/13/2026", "11/19/2026", "19/11/26", "2026-11-19", "Nov 19", "November 19, 2026", "19 novembre", "19. November", "19. März", "1er février", "19 de noviembre", "1st May", "mar 3",
  "Da:", "From:", "Von:", "De:", "DE:", "Expediteur:", "<script>", "</b>", "<a@b.ch>", "info@netflix.com", "no-reply@", "\"Spotify\"", "«Netflix»",
  "al mese", "mensile", "pro Monat", "monatlich", "per month", "monthly", "par mois", "al mes", "mensual", "all'anno", "annuale", "pro Jahr", "jährlich", "per year", "year 2026", "yearly", "par an", "al año", "anual", "1 an", "12 mesi",
  "trimestrale", "quarterly", "vierteljährlich", "3 mesi", "tre mesi", "3 mois", "semestrale", "halbjährlich", "6 mesi", "six months", "12 months",
  "Totale", "Total", "Zwischensumme", "Subtotale", "sous-total", "Gesamtbetrag", "Betrag", "Importo", "Importe", "amount", "Montant", "zu zahlen", "a pagare", "to pay", "Prezzo", "price", "Preis", "IVA", "MwSt",
  "addebito il", "Addebito il giorno", "Il prossimo addebito sarà il", "Abbuchung am", "wird abgebucht am", "Charged on the", "billed on day", "prélevé le", "cargo el día", "il 5 di ogni mese", "am 3. des Monats", "on the 7th of each month", "le 8 de chaque mois",
  "Scadenza", "Fällig", "next payment", "giorni", "days", "Tage", "Uhr", "Fattura n.", "Rechnung", "Ricevuta", "Hallo", "Ciao", "Grazie!", "Hi Max,", "Salt Lake", "abbonamento", "Abo", "www.sito.fr", "zürich", "Straße", "é", "ß", "İ", "ǅ", "²", "١٩", "٢٢", "中文", "한글", "مرحبا", "🎬", "\u200f", "\u202e", "\ufeff", "\u00a0", "\u202f", "\t", "\u0000", "\u0085", "\u000b"];
const SEP = [" ", " ", " ", " ", "", "  ", "\n", "\n", "\r\n", "\n\n", "\u2028"];
const PRIME = ["", "Max – ricevuta", "Max - ricevuta", "Salt: la tua fattura", "TIM", "Palestra Centro", "Calm Premium", "Le Temps", "Medium", "Blick+", "La Stampa", "Mobility", "MEGA", "Sunrise", "Il tuo abbonamento max scade", "Your HBO Max plan", "Bahnhof Fitness AG", "Studio Yoga Sole", "Re: ordine", "Gentile cliente", "ACME SA", "Énergie Plus"];
const RIGHE = ["Da: Netflix <info@mailer.netflix.com>", "From: \"Acme Club\" <billing@acme.example>", "Von: Verein Zürich", "De: 'Club Lumière' (no-reply@club.fr)", "from:   <solo@indirizzo.ch>", "Mittente: Palestra Max", "Expediteur : La Poste"];

const testi = [];
for (let i = 0; i < 700; i++) {
  let s = "";
  if (caso(3) === 0) s += scegli(PRIME) + scegli(["\n", "\n\n", "\r\n"]);
  if (caso(5) === 0) s += scegli(RIGHE) + "\n";
  const lung = 1 + caso(i % 5 === 0 ? 45 : 16);
  for (let k = 0; k < lung; k++) s += (caso(12) === 0 ? scegli(TERMINI) : scegli(PEZZI)) + scegli(SEP);
  testi.push(s);
}
// frasi verosimili: servizio + importo + ciclo + data, in ordini diversi
for (let i = 0; i < 300; i++) {
  const nome = caso(4) === 0 ? scegli(["Studio Yoga Sole", "Acme SA", "Verein Bern"]) : scegli(TERMINI);
  const importo = scegli(["CHF 12.95", "Fr. 5.-", "9,90 €", "CHF 1'234.50", "USD 9.99", "CHF 3995", "CHF 190.–", "12 CHF", "CHF 0.00", "-CHF 5.00", "CHF 100000.01"]);
  const ciclo = scegli(["", "", " al mese", " all'anno", " pro Monat", " per year", " par mois", " trimestrale", " alle 6 Monate"]);
  const data = scegli(["", "Addebito il 19.11.2026", "Nächste Abbuchung am 5.", "Charged on the 31st", "il 29 di ogni mese", "19 novembre", "Data fattura: 28.10.2026\nAddebito il 19", "prélèvement le 3 mars 2027"]);
  const secondo = caso(3) === 0 ? "\n" + scegli(["Totale: CHF 14.50", "IVA 8.1% CHF 1.10", "oppure CHF 340 al mese", "Prezzo CHF 99 all'anno", "Total 25.00 EUR"]) : "";
  const righe = [nome, "Importo " + importo + ciclo, data].filter(Boolean);
  if (caso(3) === 0) righe.reverse();
  testi.push(righe.join(scegli(["\n", " ", ", ", "\n\n"])) + secondo);
}
testi.push("x".repeat(19999) + "🎬 CHF 9.90", "Netflix CHF 9.90 " + "a ".repeat(10000) + "CHF 1.00", "CHF 9.90\n", "CHF\n12", "12\nCHF", "Netflix\nCHF\n");

const ricerche = [""];
for (const t of TERMINI) { ricerche.push(t); const n = t.toLowerCase(); ricerche.push(n.slice(0, 1 + caso(4)), n.slice(1 + caso(3), 5 + caso(4))); }
ricerche.push("tim", "ne", "pro", "ma", "mu", "celeste", "xyz", "Zürich", "CAFÉ", "  apple   tv ", "+", "a".repeat(80));
const parole = [...PEZZI, "  Zürich  CAFÉ—Été!! ", "Disney+", "Straße ẞ", "ﬁtness", "Ⅻ ½ ①", "e\u0301clair", "a\r\nb\tc", "İstanbul", "ΟΔΟΣ", "ΟΔΟΣ ΣΟΦΙΑ Σ ΑΣ'Α ΑΣ.", "ΣΑΣ1 1Σ aΣ", "𝔸𝐁 𐐀"];

// ------------------------------------------------------------------ risposte del web
const uniti = (a) => [...new Set(a)];
const dati = {
  catalogo: W.CATALOGO.map((v) => ({ nome: v.nome, cat: v.cat, ciclo: v.ciclo, sin: v.sin, debole: !!v.debole })),
  normalizza: uniti(parole).map((s) => [s, W.normalizza(s)]),
  ricerche: uniti(ricerche).map((q) => [q, W.cercaCatalogo(q).length === W.CATALOGO.length ? "*" : W.cercaCatalogo(q).map((v) => v.nome).join("|")]),
  ricevute: uniti(testi).map((t) => ({ testo: t, atteso: W.leggiRicevuta(t, new Date(2026, 10, 15)) })),
};
const righe = (a) => "[\n" + a.map((x) => JSON.stringify(x)).join(",\n") + "\n]";
const testo = "{\n" + Object.entries(dati).map(([k, v]) => `"${k}": ${righe(v)}`).join(",\n") + "\n}\n";

if (process.argv.includes("--scrivi")) {
  fs.writeFileSync(FILE, testo);
  console.log(`parita-web.json scritto: ${dati.ricevute.length} ricevute, ${dati.ricerche.length} ricerche, ${dati.normalizza.length} normalizza, ${dati.catalogo.length} voci (${testo.length} byte)`);
} else if (fs.existsSync(FILE) && fs.readFileSync(FILE, "utf8") === testo) {
  console.log(`PASS  parita-web.json corrisponde a index.html (${dati.ricevute.length} ricevute, ${dati.ricerche.length} ricerche)`);
} else {
  console.log("FAIL  parita-web.json non corrisponde a index.html: rigenerare con  node test/catalogo/03-parita-iphone.js --scrivi  (e aggiornare il codice iPhone)");
  process.exitCode = 1;
}
