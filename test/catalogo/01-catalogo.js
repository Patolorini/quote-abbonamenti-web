// Prove del catalogo dei servizi (dati e ricerca): CATALOGO, normalizza, cercaCatalogo, trovaNelCatalogo.
// Uso: NODE_PATH=$(npm root -g) timeout 280 node test/catalogo/01-catalogo.js
"use strict";
const L = require("../funzionali/lib.js");

(async () => {
  const { srv, url } = await L.serve(); const b = await L.launch();
  const p = await L.open(b, url, { seed: L.base(), time: "2026-06-15T10:00:00+02:00" });
  const ev = (f, a) => p.evaluate(f, a);
  const nomi = (r) => r.map((x) => x.nome);

// L'elenco della spec (docs/superpowers/specs/2026-12-14-inserimento-rapido-design.md, "Catalogo"), per tipo: 128 servizi.
// Le note tra parentesi della spec non fanno parte del nome ("Palestra (generica)", "(Anno)", "Max (HBO Max)"); "Blue (Swisscom)" invece sì.
const SPEC = {
  musica: "Spotify, Apple Music, Amazon Music, YouTube Music, Deezer, Tidal, SoundCloud Go, Qobuz, Napster, Audible, Storytel",
  video: "Netflix, Disney+, Prime Video, Apple TV+, Sky Show, DAZN, Paramount+, Max, YouTube Premium, Crunchyroll, Infinity+, discovery+, MUBI, Blue (Swisscom), Teleclub, Zattoo, Wilmaa, Teleboy, Joyn",
  cloud: "iCloud+, Google One, Dropbox, OneDrive, Proton, pCloud, MEGA, Backblaze",
  giochi: "PlayStation Plus, Xbox Game Pass, Nintendo Switch Online, EA Play, Ubisoft+, Apple Arcade, Google Play Pass, GeForce Now, Twitch, Discord Nitro, Roblox Premium, Fortnite Crew",
  notizie: "NZZ, Tages-Anzeiger, Blick+, Le Temps, Corriere della Sera, La Repubblica, Il Sole 24 Ore, La Stampa, Corriere del Ticino, The Economist, Financial Times, The New York Times, Medium, Kindle Unlimited, Apple News+, Substack, Patreon",
  fitness: "Palestra, Migros Fitness, Activ Fitness, Update Fitness, Fitnesspark, Basefit, Holmes Place, Strava, Peloton, Apple Fitness+, Fitbit Premium, Headspace, Calm, Freeletics",
  software: "Microsoft 365, Adobe Creative Cloud, ChatGPT Plus, Claude Pro, Google AI Pro, Perplexity Pro, GitHub Copilot, Notion, 1Password, Bitwarden, Dashlane, Canva Pro, Grammarly, NordVPN, ExpressVPN, Proton VPN, Duolingo, Babbel, LinkedIn Premium, Tinder, Bumble, Apple One, Todoist, Evernote",
  internet: "Swisscom, Sunrise, Salt, Wingo, Yallo, Lebara, Lycamobile, Coop Mobile, M-Budget Mobile, Galaxus Mobile, Quickline, init7, TIM, Vodafone, WindTre, Iliad, Fastweb, ho. Mobile",
  altro: "Abbonamento generale FFS, Mezza tariffa FFS, Mobility, Amazon Prime, Revolut Premium",
};
const SPEC_VOCI = Object.entries(SPEC).flatMap(([cat, elenco]) => elenco.split(", ").map((nome) => nome + " | " + cat));

  // =================================================================== A. dati
  const info = await ev(() => ({
    tipi: typeof CATALOGO, n: CATALOGO.length, cats: Object.keys(CATS),
    forma: CATALOGO.map((v) => ({ nome: v.nome, cat: v.cat, ciclo: v.ciclo, sin: v.sin })),
    norm: CATALOGO.map((v) => normalizza(v.nome)),
  }));
  L.check("CATALOGO esiste ed è un elenco", info.tipi === "object");
  L.check("almeno 125 voci (la spec ne elenca 128)", info.n >= 125, info.n);
  const coppie = info.forma.map((v) => v.nome + " | " + v.cat);
  L.eq("la spec incollata qui sopra ha 128 servizi", SPEC_VOCI.length, 128);
  L.eq("n === 128: tante voci quante nella spec", info.n, 128);
  L.eq("stessi nomi e stessa categoria della spec (mancanti, in più)", [SPEC_VOCI.filter((x) => !coppie.includes(x)), coppie.filter((x) => !SPEC_VOCI.includes(x))], [[], []]);
  L.check("ogni voce ha nome, cat, ciclo e sin nel formato giusto", info.forma.every((v) => typeof v.nome === "string" && v.nome.trim() && typeof v.cat === "string" && Number.isInteger(v.ciclo) && Array.isArray(v.sin) && v.sin.every((s) => typeof s === "string" && s.trim())));
  L.check("nessun nome doppio (confronto con normalizza)", new Set(info.norm).size === info.norm.length, info.norm.filter((x, i) => info.norm.indexOf(x) !== i));
  L.check("ogni cat è una chiave di CATS", info.forma.every((v) => info.cats.includes(v.cat)), info.forma.filter((v) => !info.cats.includes(v.cat)).map((v) => v.nome));
  L.check("ogni ciclo è 1, 3, 6 o 12", info.forma.every((v) => [1, 3, 6, 12].includes(v.ciclo)));
  L.check("nessun prezzo nelle voci (solo nome, cat, ciclo, sin e, facoltativo, debole: true)", await ev(() => CATALOGO.every((v) => { const k = Object.keys(v).sort().join(); return k === "cat,ciclo,nome,sin" || (k === "cat,ciclo,debole,nome,sin" && v.debole === true); })));
  L.eq("voci deboli (nomi ambigui o corti: valgono solo in 'Da:' o nella prima riga dell'incolla)", await ev(() => CATALOGO.filter((v) => v.debole).map((v) => v.nome).sort()), ["Blick+", "Calm", "La Stampa", "Le Temps", "MEGA", "Max", "Medium", "Mobility", "Palestra", "Salt", "Sunrise", "TIM"]);
  L.check("tutti i nove tipi sono rappresentati (almeno 5 voci ciascuno)", await ev(() => Object.keys(CATS).every((c) => CATALOGO.filter((v) => v.cat === c).length >= 5)));
  const chi = (n) => info.forma.find((v) => v.nome === n);
  L.eq("Microsoft 365: ciclo 12", chi("Microsoft 365") && chi("Microsoft 365").ciclo, 12);
  L.eq("Abbonamento generale FFS: ciclo 12", chi("Abbonamento generale FFS") && chi("Abbonamento generale FFS").ciclo, 12);
  L.eq("Mezza tariffa FFS: ciclo 12", chi("Mezza tariffa FFS") && chi("Mezza tariffa FFS").ciclo, 12);
  L.eq("tutte le altre voci: ciclo 1 (mese)", info.forma.filter((v) => v.ciclo !== 1).map((v) => v.nome).sort(), ["Abbonamento generale FFS", "Mezza tariffa FFS", "Microsoft 365"]);
  L.eq("tipi delle voci d'esempio", ["Spotify", "Netflix", "iCloud+", "Xbox Game Pass", "NZZ", "Strava", "ChatGPT Plus", "Swisscom", "Mobility"].map((n) => chi(n) && chi(n).cat),
    ["musica", "video", "cloud", "giochi", "notizie", "fitness", "software", "internet", "altro"]);

  // =================================================================== B. normalizza
  const nz = (s) => ev((x) => normalizza(x), s);
  L.eq("normalizza: maiuscole, accenti, segni, spazi", await nz("  Zürich  CAFÉ—Été!! "), "zurich cafe ete");
  L.eq("normalizza: 'Disney+' e 'Apple TV+' perdono il più", [await nz("Disney+"), await nz("Apple TV+")], ["disney", "apple tv"]);
  L.eq("normalizza: stringa vuota e solo segni", [await nz(""), await nz(" ?!… ")], ["", ""]);
  L.eq("normalizza: 'ß' e tab/a capo Windows", [await nz("Straße"), await nz("a\r\nb\tc")], ["strasse", "a b c"]);

  // =================================================================== C. ogni sinonimo trova la propria voce
  const sinErr = await ev(() => {
    const out = [];
    for (const v of CATALOGO) {
      for (const termine of [v.nome, ...v.sin]) {
        const r = cercaCatalogo(termine);
        if (!r.includes(v)) out.push(["cerca", v.nome, termine]);
        const t = trovaNelCatalogo("abbonamento " + termine);
        if (t !== v) out.push(["trova", v.nome, termine, t && t.nome]);
      }
    }
    return out;
  });
  L.check("ogni nome e ogni sinonimo: cercaCatalogo include la voce e trovaNelCatalogo('abbonamento '+x) la restituisce", sinErr.length === 0, sinErr.slice(0, 6));
  L.check("nessun sinonimo doppio tra voci diverse", await ev(() => { const m = new Map(); const dup = []; for (const v of CATALOGO) for (const s of [v.nome, ...v.sin]) { const k = normalizza(s); if (m.has(k) && m.get(k) !== v) dup.push(k); m.set(k, v); } return dup.length ? dup : true; }));

  // =================================================================== D. cercaCatalogo
  const cerca = (q) => ev((x) => cercaCatalogo(x).map((v) => v.nome), q);
  L.eq("cerca 'disney' -> prima Disney+", (await cerca("disney"))[0], "Disney+");
  L.eq("cerca 'Disney Plus' -> Disney+", (await cerca("Disney Plus"))[0], "Disney+");
  L.eq("cerca 'apple tv' -> prima Apple TV+", (await cerca("apple tv"))[0], "Apple TV+");
  L.eq("cerca 'netflix' -> Netflix", (await cerca("netflix"))[0], "Netflix");
  L.eq("cerca 'NETFLIX' maiuscolo -> Netflix", (await cerca("NETFLIX"))[0], "Netflix");
  L.eq("cerca 'dazn' -> DAZN", (await cerca("dazn"))[0], "DAZN");
  L.eq("cerca 'Zürich/Café' non rompe (nessun errore, elenco)", Array.isArray(await cerca("Café")), true);
  L.eq("cerca 'celeste' -> nessun risultato casuale", await cerca("celeste"), []);
  L.eq("cerca 'xyzxyz' -> nessun risultato", await cerca("xyzxyz"), []);
  L.eq("cerca 'sp' (parziale): Spotify in testa fra i nomi che iniziano così", (await cerca("spot"))[0], "Spotify");
  const tutto = await cerca(""), spazi = await cerca("   ");
  L.check("cerca '' e solo spazi -> tutto il catalogo", tutto.length === info.n && spazi.length === info.n, [tutto.length, spazi.length]);
  const ord = await ev(() => { const r = cercaCatalogo("apple").map((v) => normalizza(v.nome)); const prima = r.findIndex((n) => !n.startsWith("apple")); return { r, prima, dopo: r.slice(prima < 0 ? r.length : prima).every((n) => !n.startsWith("apple")) }; });
  L.check("ordine: prima i nomi che iniziano con la ricerca, poi gli altri", ord.dopo && ord.r.length >= 4, ord);
  L.check("ordine: i nomi che contengono la ricerca vengono prima di chi la trova solo nei sinonimi", await ev(() => { for (const q of ["prime", "hbo", "music", "office"]) { const r = cercaCatalogo(q), nq = normalizza(q), nome = r.map((v) => normalizza(v.nome).includes(nq)); const ultimo = nome.lastIndexOf(true), primo = nome.indexOf(false); if (primo >= 0 && ultimo > primo) return q; } return true; }));
  L.eq("ordine: 'tim' -> TIM davanti a Financial Times (la parola che inizia batte la sottostringa a meta' parola)", await ev(() => { const r = cercaCatalogo("tim").map((v) => v.nome); return [r[0], r.indexOf("TIM") < r.indexOf("Financial Times"), r.includes("Financial Times")]; }), ["TIM", true, true]);
  L.check("ordine: i nomi che iniziano o hanno una parola che inizia con la ricerca stanno prima di sinonimi e sottostringhe a meta' parola", await ev(() => { for (const q of ["tim", "ti", "ne", "mu", "pro", "ma"]) { const nq = normalizza(q), rk = cercaCatalogo(q).map((v) => { const n = normalizza(v.nome); return n.startsWith(nq) ? 0 : (" " + n).includes(" " + nq) ? 1 : 9; }); const primo = rk.indexOf(9); if (primo >= 0 && rk.slice(primo).some((x) => x < 9)) return q; } return true; }));
  L.check("la ricerca non modifica CATALOGO (copia dell'elenco)", await ev(() => { const n = CATALOGO.length; const r = cercaCatalogo(""); r.pop(); return CATALOGO.length === n; }));
  L.check("cerca con 100000 caratteri: veloce, nessun blocco", await ev(() => { const t0 = performance.now(); cercaCatalogo("a".repeat(100000)); trovaNelCatalogo("netflix ".repeat(12500)); return performance.now() - t0 < 1500; }));

  // =================================================================== E. trovaNelCatalogo
  const trova = (t) => ev((x) => { const v = trovaNelCatalogo(x); return v && v.nome; }, t);
  L.eq("trova 'Grazie! Il tuo abbonamento Spotify Premium' -> Spotify", await trova("Grazie! Il tuo abbonamento Spotify Premium"), "Spotify");
  L.eq("trova 'Amazon Prime Video' -> Prime Video (non Amazon Prime)", await trova("Amazon Prime Video"), "Prime Video");
  L.eq("trova 'Amazon Prime' -> Amazon Prime", await trova("Il tuo Amazon Prime si rinnova"), "Amazon Prime");
  L.eq("trova 'Proton VPN' -> Proton VPN (la più lunga vince su Proton)", await trova("Proton VPN Plus"), "Proton VPN");
  L.eq("trova 'Disney Plus' (sinonimo)", await trova("Disney Plus – ricevuta"), "Disney+");
  L.eq("trova 'Apple TV' -> Apple TV+ e 'Apple Music' -> Apple Music", [await trova("Apple TV"), await trova("Apple Music Famiglia")], ["Apple TV+", "Apple Music"]);
  L.eq("trova maiuscole e accenti ('NETFLIX', 'Café Netflix')", [await trova("NETFLIX"), await trova("Café Netflix!")], ["Netflix", "Netflix"]);
  L.eq("trova solo parole intere ('Netflixx', 'xnetflix', 'dazno' non valgono)", [await trova("Netflixx"), await trova("xnetflix"), await trova("dazno")], [null, null, null]);
  L.eq("trova con 'Blue' colore o 'Blue Hour' non è Blue (Swisscom)", [await trova("Camicia blue"), await trova("Blue Hour Studio")], [null, null]);
  L.eq("trova 'Swisscom Blue' -> Blue, 'Swisscom' -> Swisscom", [await trova("Swisscom Blue TV"), await trova("Rechnung Swisscom")], ["Blue (Swisscom)", "Swisscom"]);
  L.eq("trova ''  e 'xyzxyz' e solo spazi -> null", [await trova(""), await trova("xyzxyz"), await trova("   \r\n ")], [null, null, null]);
  L.eq("trova con a capo Windows e HTML: nome del servizio, nessun errore", await trova("<script>alert(1)</script>\r\nFattura\r\nNetflix Standard\r\n"), "Netflix");
  L.eq("trova con emoji e testo RTL non rompe", [await trova("🎬 Netflix 🎬"), await trova("مرحبا ‏Spotify‏ שלום")], ["Netflix", "Spotify"]);
  L.eq("trova non confonde 'Max' con le parole vicine ('maximum', 'Maxi')", [await trova("maximum 5 persone"), await trova("Maxi offerta")], [null, null]);
  L.eq("trova tedesco/francese: 'Ihr Abonnement bei Wingo', 'Votre abonnement Le Temps'", [await trova("Ihr Abonnement bei Wingo"), await trova("Votre abonnement Le Temps")], ["Wingo", "Le Temps"]);
  L.eq("trova FFS: 'Halbtax' -> Mezza tariffa, 'Generalabonnement' -> GA", [await trova("SBB Halbtax Rechnung"), await trova("SBB Generalabonnement 2. Klasse")], ["Mezza tariffa FFS", "Abbonamento generale FFS"]);
  L.eq("trova: Microsoft 365 ha ciclo 12", await ev(() => trovaNelCatalogo("Microsoft 365 Personal").ciclo), 12);
  L.eq("trova ritorna un oggetto del CATALOGO (stesso riferimento)", await ev(() => trovaNelCatalogo("Netflix") === CATALOGO.find((v) => v.nome === "Netflix")), true);

  // =================================================================== F. il resto dell'app non cambia
  L.eq("guessCat('Netflix') invariato (video) e CATS ha ancora 9 tipi", await ev(() => [guessCat("Netflix"), Object.keys(CATS).length]), ["video", 9]);
  L.check("nessun errore JS", p.errors.length === 0, p.errors);
  await p.ctx.close();

  await b.close(); srv.close(); L.summary("catalogo: dati e ricerca");
})().catch((e) => { console.log("FAIL  eccezione test: " + e.message + "\n" + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
