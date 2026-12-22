import Foundation

// Catalogo dei servizi dell'inserimento rapido: stesso contenuto e stesse regole di CATALOGO, normalizza, cercaCatalogo e trovaNelCatalogo della versione web
// (index.html). La prova RicevuteTests.testParitaConIlWeb confronta tutto con quello che fa il web (test/catalogo/parita-web.json): se cambia una voce sul web va cambiata anche qui.
// I nomi dei servizi sono dati, non testi da tradurre (lingue/ios-estrai.js salta il blocco fra DATI-START e DATI-END).

/// Una riga del catalogo. `ciclo`: mesi (1, 3, 6, 12). `sin`: sinonimi per la ricerca e per l'incolla. NESSUN prezzo.
/// `debole`: il nome è anche una parola comune o corta ("Max", "TIM", "Salt"…): nell'incolla vale solo in "Da:/From:/Von:/De:" o all'inizio della prima riga.
struct VoceCatalogo: Equatable, Identifiable {
    let nome: String
    let cat: String
    let ciclo: Int
    let sin: [String]
    var debole: Bool = false
    var id: String { nome }
}

// DATI-START
let CATALOGO: [VoceCatalogo] = [
    // Musica
    VoceCatalogo(nome: "Spotify", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Apple Music", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Amazon Music", cat: "musica", ciclo: 1, sin: ["Amazon Music Unlimited"]),
    VoceCatalogo(nome: "YouTube Music", cat: "musica", ciclo: 1, sin: ["YT Music"]),
    VoceCatalogo(nome: "Deezer", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Tidal", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "SoundCloud Go", cat: "musica", ciclo: 1, sin: ["SoundCloud", "SoundCloud Go Plus"]),
    VoceCatalogo(nome: "Qobuz", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Napster", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Audible", cat: "musica", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Storytel", cat: "musica", ciclo: 1, sin: []),
    // Video
    VoceCatalogo(nome: "Netflix", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Disney+", cat: "video", ciclo: 1, sin: ["Disney Plus"]),
    VoceCatalogo(nome: "Prime Video", cat: "video", ciclo: 1, sin: ["Amazon Prime Video", "Amazon Video"]),
    VoceCatalogo(nome: "Apple TV+", cat: "video", ciclo: 1, sin: ["Apple TV Plus"]),
    VoceCatalogo(nome: "Sky Show", cat: "video", ciclo: 1, sin: ["Sky Schweiz", "Sky Italia", "Sky TV"]),
    VoceCatalogo(nome: "DAZN", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Paramount+", cat: "video", ciclo: 1, sin: ["Paramount Plus"]),
    VoceCatalogo(nome: "Max", cat: "video", ciclo: 1, sin: ["HBO Max", "HBO"], debole: true),
    VoceCatalogo(nome: "YouTube Premium", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Crunchyroll", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Infinity+", cat: "video", ciclo: 1, sin: ["Infinity Plus", "Infinity TV"]),
    VoceCatalogo(nome: "discovery+", cat: "video", ciclo: 1, sin: ["Discovery Plus"]),
    VoceCatalogo(nome: "MUBI", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Blue (Swisscom)", cat: "video", ciclo: 1, sin: ["Swisscom Blue", "Blue TV"]),
    VoceCatalogo(nome: "Teleclub", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Zattoo", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Wilmaa", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Teleboy", cat: "video", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Joyn", cat: "video", ciclo: 1, sin: []),
    // Cloud
    VoceCatalogo(nome: "iCloud+", cat: "cloud", ciclo: 1, sin: ["iCloud Plus"]),
    VoceCatalogo(nome: "Google One", cat: "cloud", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Dropbox", cat: "cloud", ciclo: 1, sin: []),
    VoceCatalogo(nome: "OneDrive", cat: "cloud", ciclo: 1, sin: ["Microsoft OneDrive"]),
    VoceCatalogo(nome: "Proton", cat: "cloud", ciclo: 1, sin: ["Proton Drive", "Proton Mail"]),
    VoceCatalogo(nome: "pCloud", cat: "cloud", ciclo: 1, sin: []),
    VoceCatalogo(nome: "MEGA", cat: "cloud", ciclo: 1, sin: ["MEGA.nz"], debole: true),
    VoceCatalogo(nome: "Backblaze", cat: "cloud", ciclo: 1, sin: []),
    // Giochi
    VoceCatalogo(nome: "PlayStation Plus", cat: "giochi", ciclo: 1, sin: ["PS Plus", "PSN Plus", "PlayStation Network"]),
    VoceCatalogo(nome: "Xbox Game Pass", cat: "giochi", ciclo: 1, sin: ["Game Pass", "Xbox Live"]),
    VoceCatalogo(nome: "Nintendo Switch Online", cat: "giochi", ciclo: 1, sin: ["Nintendo Online"]),
    VoceCatalogo(nome: "EA Play", cat: "giochi", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Ubisoft+", cat: "giochi", ciclo: 1, sin: ["Ubisoft Plus"]),
    VoceCatalogo(nome: "Apple Arcade", cat: "giochi", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Google Play Pass", cat: "giochi", ciclo: 1, sin: []),
    VoceCatalogo(nome: "GeForce Now", cat: "giochi", ciclo: 1, sin: ["Nvidia GeForce Now"]),
    VoceCatalogo(nome: "Twitch", cat: "giochi", ciclo: 1, sin: ["Twitch Turbo"]),
    VoceCatalogo(nome: "Discord Nitro", cat: "giochi", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Roblox Premium", cat: "giochi", ciclo: 1, sin: ["Roblox"]),
    VoceCatalogo(nome: "Fortnite Crew", cat: "giochi", ciclo: 1, sin: ["Fortnite"]),
    // Notizie e lettura
    VoceCatalogo(nome: "NZZ", cat: "notizie", ciclo: 1, sin: ["Neue Zürcher Zeitung"]),
    VoceCatalogo(nome: "Tages-Anzeiger", cat: "notizie", ciclo: 1, sin: ["Tagesanzeiger", "Tagi"]),
    VoceCatalogo(nome: "Blick+", cat: "notizie", ciclo: 1, sin: ["Blick Plus"], debole: true),
    VoceCatalogo(nome: "Le Temps", cat: "notizie", ciclo: 1, sin: [], debole: true),
    VoceCatalogo(nome: "Corriere della Sera", cat: "notizie", ciclo: 1, sin: []),
    VoceCatalogo(nome: "La Repubblica", cat: "notizie", ciclo: 1, sin: ["Repubblica"]),
    VoceCatalogo(nome: "Il Sole 24 Ore", cat: "notizie", ciclo: 1, sin: ["Sole 24 Ore"]),
    VoceCatalogo(nome: "La Stampa", cat: "notizie", ciclo: 1, sin: [], debole: true),
    VoceCatalogo(nome: "Corriere del Ticino", cat: "notizie", ciclo: 1, sin: ["CdT"]),
    VoceCatalogo(nome: "The Economist", cat: "notizie", ciclo: 1, sin: ["Economist"]),
    VoceCatalogo(nome: "Financial Times", cat: "notizie", ciclo: 1, sin: ["FT.com"]),
    VoceCatalogo(nome: "The New York Times", cat: "notizie", ciclo: 1, sin: ["NYT", "NY Times", "New York Times"]),
    VoceCatalogo(nome: "Medium", cat: "notizie", ciclo: 1, sin: [], debole: true),
    VoceCatalogo(nome: "Kindle Unlimited", cat: "notizie", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Apple News+", cat: "notizie", ciclo: 1, sin: ["Apple News Plus"]),
    VoceCatalogo(nome: "Substack", cat: "notizie", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Patreon", cat: "notizie", ciclo: 1, sin: []),
    // Fitness e benessere
    VoceCatalogo(nome: "Palestra", cat: "fitness", ciclo: 1, sin: ["Gym"], debole: true),
    VoceCatalogo(nome: "Migros Fitness", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Activ Fitness", cat: "fitness", ciclo: 1, sin: ["Activfitness"]),
    VoceCatalogo(nome: "Update Fitness", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Fitnesspark", cat: "fitness", ciclo: 1, sin: ["Fitness Park"]),
    VoceCatalogo(nome: "Basefit", cat: "fitness", ciclo: 1, sin: ["Base Fit"]),
    VoceCatalogo(nome: "Holmes Place", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Strava", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Peloton", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Apple Fitness+", cat: "fitness", ciclo: 1, sin: ["Apple Fitness Plus"]),
    VoceCatalogo(nome: "Fitbit Premium", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Headspace", cat: "fitness", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Calm", cat: "fitness", ciclo: 1, sin: [], debole: true),
    VoceCatalogo(nome: "Freeletics", cat: "fitness", ciclo: 1, sin: []),
    // Software e app
    VoceCatalogo(nome: "Microsoft 365", cat: "software", ciclo: 12, sin: ["Office 365", "Microsoft Office", "M365"]),
    VoceCatalogo(nome: "Adobe Creative Cloud", cat: "software", ciclo: 1, sin: ["Creative Cloud", "Adobe CC", "Adobe"]),
    VoceCatalogo(nome: "ChatGPT Plus", cat: "software", ciclo: 1, sin: ["ChatGPT", "OpenAI"]),
    VoceCatalogo(nome: "Claude Pro", cat: "software", ciclo: 1, sin: ["Claude AI", "Anthropic"]),
    VoceCatalogo(nome: "Google AI Pro", cat: "software", ciclo: 1, sin: ["Google One AI Premium", "Gemini Advanced", "Google Gemini"]),
    VoceCatalogo(nome: "Perplexity Pro", cat: "software", ciclo: 1, sin: ["Perplexity"]),
    VoceCatalogo(nome: "GitHub Copilot", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Notion", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "1Password", cat: "software", ciclo: 1, sin: ["One Password"]),
    VoceCatalogo(nome: "Bitwarden", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Dashlane", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Canva Pro", cat: "software", ciclo: 1, sin: ["Canva"]),
    VoceCatalogo(nome: "Grammarly", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "NordVPN", cat: "software", ciclo: 1, sin: ["Nord VPN"]),
    VoceCatalogo(nome: "ExpressVPN", cat: "software", ciclo: 1, sin: ["Express VPN"]),
    VoceCatalogo(nome: "Proton VPN", cat: "software", ciclo: 1, sin: ["ProtonVPN"]),
    VoceCatalogo(nome: "Duolingo", cat: "software", ciclo: 1, sin: ["Duolingo Super", "Super Duolingo"]),
    VoceCatalogo(nome: "Babbel", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "LinkedIn Premium", cat: "software", ciclo: 1, sin: ["LinkedIn"]),
    VoceCatalogo(nome: "Tinder", cat: "software", ciclo: 1, sin: ["Tinder Gold", "Tinder Plus"]),
    VoceCatalogo(nome: "Bumble", cat: "software", ciclo: 1, sin: ["Bumble Boost"]),
    VoceCatalogo(nome: "Apple One", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Todoist", cat: "software", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Evernote", cat: "software", ciclo: 1, sin: []),
    // Internet e telefono
    VoceCatalogo(nome: "Swisscom", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Sunrise", cat: "internet", ciclo: 1, sin: [], debole: true),
    VoceCatalogo(nome: "Salt", cat: "internet", ciclo: 1, sin: ["Salt Mobile"], debole: true),
    VoceCatalogo(nome: "Wingo", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Yallo", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Lebara", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Lycamobile", cat: "internet", ciclo: 1, sin: ["Lyca Mobile"]),
    VoceCatalogo(nome: "Coop Mobile", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "M-Budget Mobile", cat: "internet", ciclo: 1, sin: ["M Budget", "Migros Mobile"]),
    VoceCatalogo(nome: "Galaxus Mobile", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Quickline", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "init7", cat: "internet", ciclo: 1, sin: ["Init Seven"]),
    VoceCatalogo(nome: "TIM", cat: "internet", ciclo: 1, sin: ["TIM Italia", "Telecom Italia"], debole: true),
    VoceCatalogo(nome: "Vodafone", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "WindTre", cat: "internet", ciclo: 1, sin: ["Wind Tre", "Wind 3"]),
    VoceCatalogo(nome: "Iliad", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Fastweb", cat: "internet", ciclo: 1, sin: []),
    VoceCatalogo(nome: "ho. Mobile", cat: "internet", ciclo: 1, sin: ["Ho Mobile"]),
    // Altro
    VoceCatalogo(nome: "Abbonamento generale FFS", cat: "altro", ciclo: 12, sin: ["GA FFS", "GA SBB", "Generalabonnement", "SBB Generalabonnement", "AG CFF", "Abbonamento generale", "Abonnement général", "GA 1. Klasse", "GA 2. Klasse"]),
    VoceCatalogo(nome: "Mezza tariffa FFS", cat: "altro", ciclo: 12, sin: ["Mezza tariffa", "Halbtax", "Halbtax SBB", "Demi-tarif"]),
    VoceCatalogo(nome: "Mobility", cat: "altro", ciclo: 1, sin: ["Mobility Carsharing"], debole: true),
    VoceCatalogo(nome: "Amazon Prime", cat: "altro", ciclo: 1, sin: []),
    VoceCatalogo(nome: "Revolut Premium", cat: "altro", ciclo: 1, sin: ["Revolut"]),
]
// DATI-END

/// Come `toLowerCase()` del web, che a differenza di `lowercased()` scrive "ς" per la sigma greca in fine di parola.
private func jsMinuscolo(_ s: String) -> String {
    let v = Array(s.unicodeScalars)
    let sigma: UInt32 = 0x3A3, finale = Unicode.Scalar(UInt32(0x3C2))!
    guard v.contains(where: { $0.value == sigma }) else { return s.lowercased() }
    /// La prima lettera che conta andando da `i` nel verso `passo` ha maiuscola e minuscola?
    func letteraAccanto(_ i: Int, _ passo: Int) -> Bool {
        var j = i + passo
        while j >= 0 && j < v.count && v[j].properties.isCaseIgnorable { j += passo }
        return j >= 0 && j < v.count && v[j].properties.isCased
    }
    var out = String.UnicodeScalarView()
    for (i, u) in v.enumerated() {
        out.append(u.value == sigma && letteraAccanto(i, -1) && !letteraAccanto(i, 1) ? finale : u)
    }
    return String(out).lowercased()
}

/// Come `normalizza` del web: minuscole, "ß" → "ss", senza accenti (NFD senza segni), tutto ciò che non è lettera o numero diventa un solo spazio, senza spazi ai lati.
func normalizza(_ s: String) -> String {
    let base = jsMinuscolo(s).replacingOccurrences(of: "\u{DF}", with: "ss", options: .literal).decomposedStringWithCanonicalMapping
    var out = String.UnicodeScalarView()
    var spazio = false
    for u in base.unicodeScalars {
        switch u.properties.generalCategory {
        case .nonspacingMark, .spacingMark, .enclosingMark:
            continue
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter, .decimalNumber, .letterNumber, .otherNumber:
            if spazio && !out.isEmpty { out.append(" ") }
            spazio = false
            out.append(u)
        default:
            spazio = true
        }
    }
    return String(out)
}

/// Nomi e sinonimi già normalizzati, calcolati una volta sola (stessa lunghezza e ordine di CATALOGO; il nome è il primo).
let CATALOGO_TERMINI: [[String]] = CATALOGO.map { v in ([v.nome] + v.sin).map(normalizza).filter { !$0.isEmpty } }

/// Come `a.includes(b)` del web: confronto per unità UTF-16, senza le equivalenze Unicode di Swift.
func jsContiene(_ a: NSString, _ b: String) -> Bool { b.isEmpty || a.range(of: b, options: .literal).location != NSNotFound }
/// Come `a.startsWith(b)` del web.
func jsIniziaCon(_ a: NSString, _ b: String) -> Bool { b.isEmpty || a.range(of: b, options: [.literal, .anchored]).location != NSNotFound }

/// Ricerca per nome e sinonimi, anche parziale. Ordine: nome che inizia con la ricerca, poi nome con una parola che inizia così ("tim" → TIM prima di Financial Times),
/// poi sinonimo, poi la ricerca a metà di una parola del nome. Ricerca vuota: tutto il catalogo.
func cercaCatalogo(_ q: String) -> [VoceCatalogo] {
    let s = normalizza(q)
    if s.isEmpty { return CATALOGO }
    var trovati: [(rango: Int, i: Int)] = []
    for i in CATALOGO.indices {
        let termini = CATALOGO_TERMINI[i]
        let nome = (termini.first ?? "") as NSString
        let rango: Int
        if jsIniziaCon(nome, s) { rango = 0 }
        else if jsContiene((" " + (nome as String)) as NSString, " " + s) { rango = 1 }
        else if termini.dropFirst().contains(where: { jsContiene($0 as NSString, s) }) { rango = 2 }
        else if jsContiene(nome, s) { rango = 3 }
        else { continue }
        trovati.append((rango, i))
    }
    return trovati.sorted { $0.rango != $1.rango ? $0.rango < $1.rango : $0.i < $1.i }.map { CATALOGO[$0.i] }
}

/// La voce il cui nome o sinonimo compare come parola intera nel testo (la più lunga vince: "Amazon Prime Video" non è "Amazon Prime"), o nil.
/// `contesto`: le parti del testo dove una voce `debole` è credibile (riga "Da:" e prima riga). Senza contesto nessun filtro.
func trovaNelCatalogo(_ testo: String, contesto: String? = nil) -> VoceCatalogo? {
    let t = (" " + normalizza(testo) + " ") as NSString
    if t.length < 3 { return nil }
    let c: NSString? = contesto.map { (" " + normalizza($0) + " ") as NSString }
    var meglio: VoceCatalogo? = nil
    var lung = 0
    for (i, v) in CATALOGO.enumerated() {
        let dove: NSString = v.debole ? (c ?? t) : t
        for x in CATALOGO_TERMINI[i] where x.utf16.count > lung && jsContiene(dove, " " + x + " ") {
            meglio = v
            lung = x.utf16.count
        }
    }
    return meglio
}
