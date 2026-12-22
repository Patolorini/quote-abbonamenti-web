import Foundation

// Lettore di ricevute (inserimento rapido): le stesse regole di leggiRicevuta nella versione web (index.html), provate con gli stessi casi
// (test/catalogo/casi-ricevute.json) e con test/catalogo/parita-web.json. Funzioni PURE: nessun dato dell'app, nessuna rete; il testo incollato
// non viene salvato né registrato.
//
// Portabilità (NSRegularExpression è ICU, il web è JavaScript):
//  - le posizioni sono unità UTF-16, come in JS: il testo si tratta come NSString (in Swift "\r\n" sarebbe un solo Character);
//  - al posto di \d e \w (che in ICU prendono anche cifre e lettere non ASCII) si usano [0-9] e [A-Za-z0-9_];
//  - al posto di $ (che in ICU vale anche prima di un a capo finale) si usa \z.
// Il blocco fra DATI-START e DATI-END sono espressioni e parole chiave, non testi da tradurre.

/// Quello che si è letto. `avvisi` sono codici stabili, tradotti dalla vista: "valuta:EUR", "importo-assente", "importi-multipli", "ciclo-assunto", "nome-assente", "giorno-assente".
struct RicevutaLetta: Equatable {
    var nome: String
    var cat: String
    var importo: Double?
    var valuta: String?
    var ciclo: Int
    var giorno: Int?
    var mese: Int?
    var dalCatalogo: Bool
    var avvisi: [String]
}

/// Oltre (in unità UTF-16) non si legge: una ricevuta è corta e così il tempo resta limitato.
let RIC_MAX_CHARS = 20000

private func ricRE(_ p: String, _ o: NSRegularExpression.Options = []) -> NSRegularExpression { try! NSRegularExpression(pattern: p, options: o) }

// DATI-START
/// Mesi (senza accenti, minuscoli) in it, de, en, fr, es: nome intero e abbreviazione. Evitati "set" e "ago" (parole comuni).
private let RIC_MESI: [String: Int] = {
    let righe = [
        "gennaio gen januar janner jan january janvier janv enero ene",
        "febbraio feb februar february fevrier fevr febrero",
        "marzo mar marz march mars",
        "aprile apr april avril avr abril abr",
        "maggio mag mai may mayo",
        "giugno giu juni jun june juin junio",
        "luglio lug juli jul july juillet juil julio",
        "agosto august aug aout",
        "settembre september sep sept septembre septiembre setiembre",
        "ottobre ott oktober okt october oct octobre octubre",
        "novembre november noviembre nov",
        "dicembre dic dezember dez december dec decembre diciembre"
    ]
    var m: [String: Int] = [:]
    for (i, riga) in righe.enumerated() { for x in riga.split(separator: " ") { m[String(x)] = i + 1 } }
    return m
}()
private let RIC_MESE_RE: String = RIC_MESI.keys.sorted { $0.count != $1.count ? $0.count > $1.count : $0 < $1 }.joined(separator: "|")
private let RIC_VAL = #"chf|sfr|fr|eur|usd|gbp|us\$|€|\$|£"#
private let RIC_VALUTA: [String: String] = [
    "chf": "CHF", "sfr": "CHF", "fr": "CHF", "franken": "CHF", "franc": "CHF", "francs": "CHF", "franchi": "CHF",
    "eur": "EUR", "euro": "EUR", "euros": "EUR", "€": "EUR",
    "usd": "USD", "us$": "USD", "$": "USD", "dollar": "USD", "dollars": "USD", "dollari": "USD",
    "gbp": "GBP", "£": "GBP"
]
// Un numero (con migliaia "1'234", "1.234,50", "1 234"; "5.-" = 5) e la valuta subito prima o subito dopo.
private let RE_NUM = ricRE(#"[0-9]{1,3}(?: [0-9]{3}(?![0-9]))+(?:[.,][0-9]{1,2}(?![0-9]))?(?:[.,][\-–—](?![0-9]))?|[0-9]+(?:[.,'’][0-9]+)*(?:[.,][\-–—](?![0-9]))?"#)
private let RE_NUM_OK = ricRE(#"\A(?:[0-9]{1,3}(?:[.,' \u2019][0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)\z"#)
private let RE_CODA_TRATTINO = ricRE(#"[.,][\-–—]\z"#)
private let RE_PRE = ricRE(#"(\A|[^a-z])(?:([\-−])[ ]?)?("# + RIC_VAL + #")\.?[ ]{0,2}(?:([\-−])[ ]?)?\z"#)
private let RE_POST = ricRE(#"\A[ ]{0,2}("# + RIC_VAL + #"|euros?|franken|francs?|franchi|dollars?|dollari)\.?(?![a-z0-9])"#)
private let RE_GIORNO_DOPO = ricRE(#"\A(?:st|nd|rd|th|er|ere|o|º|°)?\.?[ ]{0,2}(?:of |de |del |d')?(?:"# + RIC_MESE_RE + #")(?![a-z])"#)
private let RE_VALUTA_DEL_SEGUENTE = ricRE(#"\A[ ]{0,2}[\-−]?[ ]?[0-9]"#)
private let RE_PUNTO_CHIOCCIOLA = ricRE(#"[.@/]"#)
private let RE_UNA_DUE_CIFRE = ricRE(#"\A[0-9]{1,2}\z"#)
// Parole vicine all'importo giusto: "forte" = totale/total/betrag/importo/amount/importe/montant; "debole" = prezzo/price/preis/prix/precio/costo.
private let RE_KW_FORTE = ricRE(#"(?:\A|[^a-z])(sub|sous|zwischen)?[ \-]?(totale|total|totaal|gesamt[A-Za-z0-9_]*|betrag|summe|importo|amount|importe|montant|a pagare|zu zahlen|a payer|to pay)(?![a-z])"#)
private let RE_KW_DEBOLE = ricRE(#"(?:\A|[^a-z])(?:prezzo|price|preis|prix|precio|costo|coste|cost|kosten)(?![a-z])"#)
// Ciclo (su testo normalizzato: minuscolo, senza accenti né segni, parole separate da uno spazio). Non si confonde "year 2026" con un ciclo.
private let RIC_CICLI: [(Int, NSRegularExpression)] = {
    let m = "(?:mesi|monate|monaten|monats|months|mois|meses)" // "3 mesi"
    let w = "[A-Za-z0-9_]*" // il \w del web
    // (niente concatenazioni con +: il compilatore Swift sarebbe lentissimo a tipizzarle)
    let tre: [String] = ["trimestre", "trimestri", "trimestrale", "trimestrali", "trimestriel\(w)", "trimestral\(w)", "quarter", "quarterly", "quartal\(w)", "vierteljahr\(w)",
                         "(?:3|tre|drei|three|trois|tres) \(m)"]
    let sei: [String] = ["semestre", "semestri", "semestrale", "semestrali", "semestriel\(w)", "semestral\(w)", "semester", "halbjahr\(w)", "(?:6|sei|sechs|six|seis) \(m)"]
    let anno: [String] = ["anno", "annuale", "annuali", "annuo", "annua", "annui", "annualmente", "jahr", "jahres\(w)", "jahrlich\(w)", "yearly", "annual", "annually", "year", "annuel\(w)", "anual\(w)",
                          "(?:par|per|chaque|un|1|d un|de l|tous les) an", "tous les ans", "(?:al|por|cada|un|el) ano", "[0-9]+ an", "(?:12|dodici|zwolf|twelve|douze|doce) \(m)"]
    let mese: [String] = ["mese", "mensile", "mensili", "mensilmente", "monat", "monats\(w)", "monatlich\(w)", "monthly", "month", "mois", "mensuel\(w)", "mensual\(w)", "(?:al|por|cada|un|1|este) mes"]
    let gruppi: [(Int, [String])] = [(3, tre), (6, sei), (12, anno), (1, mese)]
    let coda = #"(?= (?!(?:19|20)[0-9][0-9](?: |\z)))"#
    var out: [(Int, NSRegularExpression)] = []
    for (c, alt) in gruppi {
        let parole = alt.joined(separator: "|")
        out.append((c, ricRE(" (?:\(parole))\(coda)")))
    }
    return out
}()
// Date.
private let RE_DATA_ISO = ricRE(#"(\A|[^0-9])((?:19|20)[0-9][0-9])([\-/.])([0-9]{1,2})\3([0-9]{1,2})(?![0-9])"#)
private let RE_DATA_NUM = ricRE(#"(\A|[^0-9])([0-9]{1,2})([./\-])([0-9]{1,2})\3([0-9]{4}|[0-9]{2})(?![0-9])"#)
private let RE_ANNO_PIENO = ricRE(#"\A(?:19|20)"#)
private let RE_DATA_GIORNO_MESE = ricRE(#"(\A|[^0-9])([0-9]{1,2})(?:st|nd|rd|th|er|ere|o|º|°)?\.?[ ]{0,2}(?:of |de |del |d')?("# + RIC_MESE_RE + #")(?![a-z])(?:[ ,.]{0,3}((?:19|20)[0-9][0-9])(?![0-9]))?"#)
private let RE_DATA_MESE_GIORNO = ricRE(#"(\A|[^a-z])("# + RIC_MESE_RE + #")\.?[ ]{1,2}([0-9]{1,2})(?:st|nd|rd|th)?(?![0-9:/])(?:[ ,]{1,3}((?:19|20)[0-9][0-9])(?![0-9]))?"#)
/* Giorno senza mese ("addebito il 19", "il 19 di ogni mese", "Abbuchung am 19."): solo con una parola d'addebito prima o con "di ogni mese / des Monats" dopo,
   e solo se il numero non è un importo, una data, un telefono o una quantità. */
private let RIC_G_NUM = #"(?<![0-9.,'/:\-])(0?[1-9]|[12][0-9]|3[01])(?:st|nd|rd|th|er|o|º|°)?"#
private let RIC_G_FINE = #"(?![a-z0-9º°]|[.,'/:\-] ?[0-9]|[ \t]*(?:[0-9]|%|€|\$|£|(?:chf|eur|usd|gbp|fr|franchi|franken|francs?|euros?|giorni|days|tage|jours|dias|ore|uhr|mesi|months?|monate|mois|meses|anni|years?|jahre)(?![a-z]))|[ \t.]{0,3}(?:of |de |del |di |d')?(?:"# + RIC_MESE_RE + #")(?![a-z]))"#
private let RE_G_ADDEBITO = ricRE(#"(?<![a-z])(?:addebit|prelev|preliev|abbuch|abgebucht|belast|charg|debit|bill|renew|rinnov|preleve|cargo|cobr)[a-z]*(?:[ \t:]+(?:automatico|previsto|sara|viene|verra|avviene|effettuato|erfolgt|immer|jeweils|will|be|is|sera|se|cada|ogni|mese|mensile|each|month|monthly|chaque|mois)){0,4}[ \t:]+(?:il giorno|il|am|le|el dia|el|on the(?= [0-9]{1,2}(?:st|nd|rd|th))|on day|giorno|dia)[ \t]+"# + RIC_G_NUM + RIC_G_FINE)
private let RE_G_OGNI_MESE = ricRE(#"(?<![a-z])(?:il giorno|il|am|le|el dia|el|on the)[ \t]+"# + RIC_G_NUM + #"\.?[ \t]+(?:di ogni mese|di ciascun mese|del mese|des monats|jedes monats|jeden monats|eines jeden monats|of (?:each|every|the) month|de chaque mois|du mois|de cada mes|del mes)(?![a-z])"#)
private let RE_ADDEBITO = ricRE(#"addebit|abbuch|belast|prelev|debit|charg|bill|renew|rinnov|renov|verlang|prochain|nachst|next|prossim|proxim|scad|fallig|echeance|vencim|cobr|cargo|zahlung|payment|pagament|paiement|pago"#)
// Nome.
private let RIC_NO_NOME: Set<String> = {
    let righe: [String] = [
        "ciao hallo hello hi hey bonjour bonsoir salut hola buongiorno buonasera guten gentile spettabile dear sehr cher chere estimado estimada grazie danke thank thanks merci gracias oggetto subject betreff objet asunto",
        "ricevuta fattura rechnung receipt invoice facture factura quittung beleg conferma bestatigung confirmation confirmacion totale total importo betrag amount importe montant prezzo preis price prix precio addebito abbuchung pagamento zahlung payment paiement pago",
        "abbonamento abonnement subscription suscripcion abo il lo la le i gli un una the an der die das ein eine les des du une el los las re fwd fw da from von de van mittente sender absender expediteur remitente acquisto kauf purchase achat compra carta karte card kartenzahlung bestellung order ordine commande pedido"
    ]
    var out = Set<String>()
    for riga in righe { for x in riga.split(separator: " ") { out.insert(String(x)) } }
    return out
}()
/// Gli spazi di \s in JavaScript.
private let JS_S = #"\t\n\u000B\u000C\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF"#
private let RE_DA_RIGA = ricRE(#"^[ \t]*(?:da|from|von|de|van|mittente|sender|absender|expediteur|remitente)[ \t]*:[ \t]*(.*)$"#, [.anchorsMatchLines, .caseInsensitive])
private let RE_TAG = ricRE(#"<[^>]*>?"#)
private let RE_EMAIL = ricRE("[^\(JS_S)]+@[^\(JS_S)]+")
private let RE_SPAZI = ricRE("[\(JS_S)]+")
private let RE_VIRGOLETTE = ricRE(#"\A["“”«»'`´‘’]+|["“”«»'`´‘’]+\z"#)
private let RE_CODA_PUNTI = ricRE("[,;:.\(JS_S)]+\\z")
private let RE_UNA_LETTERA = ricRE(#"\p{L}"#)
private let RE_ANGOLARI = ricRE(#"[<>]"#)
private let RE_MAIUSCOLA_INIZIALE = ricRE(#"\A\p{Lu}"#)
private let RE_NON_DA_NOME = ricRE(#"[0-9,:;!?@<>()\[\]\{\}/\\|*#=]"#)
private let RE_PUNTO_FINALE = ricRE(#"\.\z"#)
// DATI-END

// MARK: piccoli equivalenti di JavaScript

private func ricTutto(_ s: NSString) -> NSRange { NSRange(location: 0, length: s.length) }
private func ricPrimo(_ re: NSRegularExpression, _ s: NSString) -> NSTextCheckingResult? { re.firstMatch(in: s as String, range: ricTutto(s)) }
private func ricTutti(_ re: NSRegularExpression, _ s: NSString) -> [NSTextCheckingResult] { re.matches(in: s as String, range: ricTutto(s)) }
private func ricProva(_ re: NSRegularExpression, _ s: String) -> Bool { ricPrimo(re, s as NSString) != nil }
private func ricSostituisci(_ re: NSRegularExpression, _ s: String, _ con: String) -> String {
    re.stringByReplacingMatches(in: s, range: ricTutto(s as NSString), withTemplate: con)
}
/// Il gruppo `i` della corrispondenza, o nil se non ha partecipato.
private func ricGruppo(_ m: NSTextCheckingResult, _ i: Int, _ s: NSString) -> String? {
    let r = m.range(at: i)
    return r.location == NSNotFound ? nil : s.substring(with: r)
}
/// Come `s.slice(a, b)` (indici non negativi): vuoto se b <= a, mai fuori dal testo.
private func ricFetta(_ s: NSString, _ a: Int, _ b: Int) -> String {
    let x = min(max(a, 0), s.length), y = min(max(b, 0), s.length)
    return y > x ? s.substring(with: NSRange(location: x, length: y - x)) : ""
}
/// L'unità UTF-16 alla posizione `i`, 0 se fuori dal testo.
private func ricUnita(_ s: NSString, _ i: Int) -> unichar { i >= 0 && i < s.length ? s.character(at: i) : 0 }
private func ricCifra(_ c: unichar) -> Bool { c >= 48 && c <= 57 }
private func ricNS(_ s: String) -> NSString {
    let u = Array(s.utf16)
    return NSString(characters: u, length: u.count)
}
/// Come `s.lastIndexOf("\n", da)`: -1 se non c'è.
private func ricUltimoACapo(_ s: NSString, da: Int) -> Int {
    var i = min(max(da, 0), s.length - 1)
    while i >= 0 { if s.character(at: i) == 10 { return i }; i -= 1 }
    return -1
}
/// Come `s.indexOf("\n", da)`: -1 se non c'è.
private func ricPrimoACapo(_ s: NSString, da: Int) -> Int {
    var i = max(da, 0)
    while i < s.length { if s.character(at: i) == 10 { return i }; i += 1 }
    return -1
}

// MARK: pulizia

/// Testo pulito: al massimo RIC_MAX_CHARS unità, a capo uniformi, niente caratteri di controllo o di direzione (RTL), spazi strani = spazio.
func ricPulisci(_ t: String) -> String {
    var u = Array(t.utf16.prefix(RIC_MAX_CHARS))
    if let l = u.last, l >= 0xD800, l <= 0xDBFF { u[u.count - 1] = 0xFFFD } // il taglio non lascia mezzo carattere
    var out: [UInt16] = []
    out.reserveCapacity(u.count)
    var i = 0
    while i < u.count {
        let c = u[i]
        switch c {
        case 0x000D:
            if i + 1 < u.count && u[i + 1] == 0x000A { i += 1 }
            out.append(0x000A)
        case 0x2028, 0x2029: out.append(0x000A)
        case 0x200B...0x200F, 0x202A...0x202E, 0x2060...0x2069, 0xFEFF: break
        case 0x0000...0x0009, 0x000B...0x001F, 0x007F...0x009F, 0x00A0, 0x1680, 0x2000...0x200A, 0x202F, 0x205F, 0x3000: out.append(0x0020)
        default: out.append(c)
        }
        i += 1
    }
    return String(decoding: out, as: UTF16.self)
}

/// Minuscolo e senza accenti, lettera per lettera (le posizioni restano quelle del testo originale).
private func ricFold(_ t: String) -> String {
    let m: [UInt16] = t.utf16.map { (c: UInt16) -> UInt16 in
        guard c >= 0x00C0, c <= 0x024F, let s = Unicode.Scalar(c) else { return c }
        return String(Character(s)).decomposedStringWithCanonicalMapping.utf16.first ?? c
    }
    let f = String(decoding: m, as: UTF16.self).lowercased()
    if f.utf16.count == t.utf16.count { return f }
    let ascii: [UInt16] = t.utf16.map { $0 < 0x80 ? $0 : 0x20 }
    return String(decoding: ascii, as: UTF16.self).lowercased()
}

private func ricGiornoValido(_ d: Int, _ m: Int, _ y: Int?) -> Bool {
    guard m >= 1, m <= 12, d >= 1 else { return false }
    if m == 2 {
        let bisestile = y.map { ($0 % 4 == 0 && $0 % 100 != 0) || $0 % 400 == 0 } ?? true
        return d <= (bisestile ? 29 : 28)
    }
    return d <= ([4, 6, 9, 11].contains(m) ? 30 : 31)
}

// MARK: ciclo, importi, date

/// Il ciclo (1, 3, 6, 12) letto in un pezzo di testo: la parola più vicina all'inizio, o con `ultimo` quella più vicina alla fine ("3 mois" vince su "mois"); nil se niente.
private func ricCiclo(_ pezzo: String, ultimo: Bool) -> Int? {
    let t = ricNS(" " + normalizza(pezzo) + " ")
    var meglio: Int? = nil
    var ms = 0, me = 0
    for (c, re) in RIC_CICLI {
        let trovati = ultimo ? ricTutti(re, t) : (ricPrimo(re, t).map { [$0] } ?? [])
        for m in trovati {
            let s = m.range.location, e = s + m.range.length
            if meglio == nil || (ultimo ? (e > me || (e == me && s < ms)) : (s < ms || (s == ms && e > me))) { meglio = c; ms = s; me = e }
        }
    }
    return meglio
}

private struct RicImporto {
    let ini: Int
    let fin: Int
    let valore: Double
    let valuta: String
    let neg: Bool
    let kw: Int
}

/// Importi vicini a una valuta, in ordine di testo. Date, telefoni, IBAN, numeri di fattura, CAP e percentuali non sono importi.
private func ricImporti(_ F: NSString) -> [RicImporto] {
    var out: [RicImporto] = []
    var precFin = 0
    let meno: unichar = 45, menoLungo: unichar = 0x2212, barra: unichar = 47, punti: unichar = 58, punto: unichar = 46, virgola: unichar = 44, percento: unichar = 37
    for m in ricTutti(RE_NUM, F) {
        let tok = F.substring(with: m.range), i = m.range.location, j = i + m.range.length
        let prev = ricUnita(F, i - 1), next = ricUnita(F, j)
        let pulito = ricSostituisci(RE_CODA_TRATTINO, tok, "")
        if !ricProva(RE_NUM_OK, pulito) { continue } // "19.11.2026", "1.2.3", "2026-0045"…
        if [punto, barra, punti, meno, virgola].contains(prev) && ricCifra(ricUnita(F, i - 2)) { continue } // pezzo di una data, di un'ora o di un codice
        if (next == barra || next == punti || next == meno) && ricCifra(ricUnita(F, j + 1)) { continue }
        if next == percento { continue }
        if ricProva(RE_UNA_DUE_CIFRE, tok) && ricProva(RE_GIORNO_DOPO, ricFetta(F, j, j + 24)) { continue } // "19 novembre": è un giorno
        var valuta = "", neg = false, ini = i, fin = j
        let pre = ricNS(ricFetta(F, max(0, i - 14), i))
        var daPrima = false
        if let mp = ricPrimo(RE_PRE, pre) {
            let testa = ricGruppo(mp, 1, pre) ?? "", v = ricGruppo(mp, 3, pre) ?? ""
            if !(v == "fr" && ricProva(RE_PUNTO_CHIOCCIOLA, testa)) { // "www.sito.fr 12" non è "Fr. 12"
                daPrima = true
                valuta = RIC_VALUTA[v] ?? ""
                neg = ricGruppo(mp, 2, pre) != nil || ricGruppo(mp, 4, pre) != nil
                ini = i - pre.length + mp.range.location + (testa as NSString).length
            }
        }
        if !daPrima {
            let q = ricNS(ricFetta(F, j, j + 16))
            guard let mq = ricPrimo(RE_POST, q) else { continue }
            let fm = j + mq.range.length
            if ricProva(RE_VALUTA_DEL_SEGUENTE, ricFetta(F, fm, fm + 5)) { continue } // la valuta appartiene al numero che segue ("… 67 CHF 9.90")
            valuta = RIC_VALUTA[ricGruppo(mq, 1, q) ?? ""] ?? ""
            let due = ricUnita(F, i - 2)
            neg = (prev == meno || prev == menoLungo) && !((due >= 97 && due <= 122) || ricCifra(due))
            fin = fm
        }
        let valore = (rawAmount(pulito) * 100).rounded() / 100
        // parola "totale/total/…" tra l'importo precedente e questo (al massimo 40 caratteri, senza riga vuota)
        var w = ricNS(ricFetta(F, max(precFin, ini - 40), ini))
        let k = w.range(of: "\n\n", options: [.literal, .backwards])
        if k.location != NSNotFound { w = ricNS(w.substring(from: k.location + 2)) }
        var kw = ricPrimo(RE_KW_DEBOLE, w) != nil ? 1 : 0
        if ricTutti(RE_KW_FORTE, w).contains(where: { $0.range(at: 1).location == NSNotFound }) { kw = 2 }
        out.append(RicImporto(ini: ini, fin: fin, valore: valore, valuta: valuta, neg: neg, kw: kw))
        precFin = fin
    }
    return out
}

private func ricGiorno(_ F: NSString) -> Int? {
    for re in [RE_G_ADDEBITO, RE_G_OGNI_MESE] {
        if let m = ricPrimo(re, F), let g = ricGruppo(m, 1, F).flatMap({ Int($0) }) { return g }
    }
    return nil
}

private struct RicData {
    let idx: Int
    let d: Int
    let m: Int?
}

/// Date di addebito in ordine di testo (solo date che esistono nel calendario e che non sono dentro un importo).
private func ricDate(_ F: NSString, _ importi: [RicImporto]) -> [RicData] {
    var trovate: [RicData] = []
    /// `r` è la corrispondenza, il cui gruppo 1 è il carattere prima della data (non ne fa parte).
    func aggiungi(_ r: NSTextCheckingResult, _ d: Int, _ m: Int, _ y: Int?) {
        let testa = r.range(at: 1).length
        let idx = r.range.location + testa, len = r.range.length - testa
        if !ricGiornoValido(d, m, y) { return }
        for c in importi where idx < c.fin && idx + len > c.ini { return }
        trovate.append(RicData(idx: idx, d: d, m: m))
    }
    func num(_ r: NSTextCheckingResult, _ i: Int) -> Int? { ricGruppo(r, i, F).flatMap { Int($0) } }
    for r in ricTutti(RE_DATA_ISO, F) { // 2026-11-19
        if let y = num(r, 2), let m = num(r, 4), let d = num(r, 5) { aggiungi(r, d, m, y) }
    }
    for r in ricTutti(RE_DATA_NUM, F) { // 19.11.2026, 19/11/2026 (e 11/19/2026 all'americana quando il secondo numero supera 12)
        guard var d = num(r, 2), var mo = num(r, 4), let testoAnno = ricGruppo(r, 5, F), let anno = Int(testoAnno) else { continue }
        if testoAnno.count == 4 && !ricProva(RE_ANNO_PIENO, testoAnno) { continue }
        if ricGruppo(r, 3, F) == "/" && mo > 12 && d <= 12 { (d, mo) = (mo, d) }
        aggiungi(r, d, mo, testoAnno.count == 2 ? 2000 + anno : anno)
    }
    for r in ricTutti(RE_DATA_GIORNO_MESE, F) { // 19 novembre, 19. November, 19 de noviembre
        if let d = num(r, 2), let nome = ricGruppo(r, 3, F), let m = RIC_MESI[nome] { aggiungi(r, d, m, num(r, 4)) }
    }
    for r in ricTutti(RE_DATA_MESE_GIORNO, F) { // Nov 19, 2026
        if let nome = ricGruppo(r, 2, F), let m = RIC_MESI[nome], let d = num(r, 3) { aggiungi(r, d, m, num(r, 4)) }
    }
    // ordine di testo; a parità di posizione resta l'ordine in cui sono state trovate (come l'ordinamento stabile del web)
    return trovate.enumerated().sorted { $0.element.idx != $1.element.idx ? $0.element.idx < $1.element.idx : $0.offset < $1.offset }.map { $0.element }
}

// MARK: nome

/// Nome da una riga "Da:/From:/Von:/De:" ("Spotify <no-reply@…>" → "Spotify"; solo un indirizzo e-mail → "").
private func ricNomeDaRiga(_ s: String) -> String {
    var n = ricFetta(ricNS(s), 0, 300)
    n = ricSostituisci(RE_TAG, n, " ")
    n = ricSostituisci(RE_EMAIL, n, " ")
    n = ricSostituisci(RE_SPAZI, n, " ").jsTrimmed
    n = ricSostituisci(RE_VIRGOLETTE, n, "")
    n = ricSostituisci(RE_CODA_PUNTI, n, "").jsTrimmed
    let lung = n.utf16.count
    return lung >= 2 && lung <= 60 && ricProva(RE_UNA_LETTERA, n) && !ricProva(RE_ANGOLARI, n) ? n : ""
}

/// Nome dalla prima riga, solo se sembra un nome: corta (al massimo 3 parole), con la maiuscola, senza cifre né punteggiatura da frase, non un saluto o un'intestazione.
private func ricNomeDaPrimaRiga(_ riga: String) -> String {
    let r = riga.jsTrimmed
    let lung = r.utf16.count
    if lung < 2 || lung > 32 || !ricProva(RE_MAIUSCOLA_INIZIALE, r) || ricProva(RE_NON_DA_NOME, r) || ricProva(RE_PUNTO_FINALE, r) { return "" }
    let parole = r.unicodeScalars.split(whereSeparator: { isJSSpace($0) }).map { String($0) }
    return parole.count <= 3 && !RIC_NO_NOME.contains(normalizza(parole.first ?? "")) ? r : ""
}

// MARK: lettura

/// Legge il testo di una ricevuta, di un SMS o di una riga dell'estratto conto e propone i dati del modulo "Nuovo abbonamento".
/// Ciò che non riconosce resta ""/nil (ciclo: 1 + avviso). `oggi` è nell'interfaccia come sul web ma non cambia il risultato:
/// si legge solo il giorno, applicato dal modulo al mese corrente.
func leggiRicevuta(_ testo: String, oggi: Date) -> RicevutaLetta {
    let pulito = ricPulisci(testo)
    let P = ricNS(pulito), F = ricNS(ricFold(pulito))
    let righe = pulito.components(separatedBy: "\n")
    // ---- importo, valuta e ciclo
    let cand = ricImporti(F), validi = cand.indices.filter { !cand[$0].neg && cand[$0].valore > 0 }
    var importo: Double? = nil
    var valuta: String? = nil
    var ciclo: Int? = nil
    var scelto: Int? = nil
    if var s = validi.first {
        for i in validi where cand[i].kw > cand[s].kw { s = i } // vicino a "totale/total/…", altrimenti il primo
        scelto = s
        if cand[s].valore <= MAX_AMOUNT { importo = cand[s].valore; valuta = cand[s].valuta } // oltre il massimo: nessun importo (e nessun altro importo inventato)
    }
    let multipli = importo != nil && Set(validi.map { cand[$0].valore }.filter { $0 <= MAX_AMOUNT }).count > 1
    if let k = scelto { // il ciclo vicino all'importo scelto: dopo, poi prima (sulla stessa riga, senza passare all'importo accanto), poi in tutto il testo
        let c = cand[k]
        let prima = k > 0 ? cand[k - 1].fin : 0, dopo = k + 1 < cand.count ? cand[k + 1].ini : Int.max
        var ls = ricUltimoACapo(F, da: c.ini - 1) + 1
        if ls > c.ini { ls = 0 }
        var le = ricPrimoACapo(F, da: c.fin)
        if le < 0 { le = F.length }
        ciclo = ricCiclo(ricFetta(P, c.fin, min(c.fin + 80, le, dopo)), ultimo: false)
            ?? ricCiclo(ricFetta(P, max(ls, c.ini - 80, prima), c.ini), ultimo: true)
    }
    if importo == nil { valuta = nil }
    // con importi diversi il ciclo di un altro importo non vale: meglio assumere e dirlo
    if ciclo == nil && !multipli { ciclo = ricCiclo(pulito, ultimo: false) }
    let cicloAssunto = ciclo == nil
    var cicloLetto = ciclo ?? 1
    // ---- giorno e mese (la data vicina a una parola d'addebito, altrimenti la prima)
    let date = ricDate(F, cand)
    let vicina = date.first { x in
        let ls = ricUltimoACapo(F, da: x.idx - 1) + 1
        return ricProva(RE_ADDEBITO, ricFetta(F, max(ls > x.idx ? 0 : ls, x.idx - 45), x.idx))
    }
    var data: (d: Int, m: Int?)? = nil
    if let v = vicina { data = (v.d, v.m) }
    else if let solo = ricGiorno(F) { data = (solo, nil) } // il giorno senza mese batte una data che non ha parole d'addebito (es. la data della fattura)
    else if let p = date.first { data = (p.d, p.m) }
    // ---- nome: catalogo, poi "Da:/From:/Von:/De:", poi la prima riga
    let daRighe: [String] = ricTutti(RE_DA_RIGA, P).prefix(5).map { ricGruppo($0, 1, P) ?? "" }
    let primaRiga = righe.first { !$0.jsTrimmed.isEmpty } ?? ""
    // una voce debole vale in "Da:" o se la prima riga INIZIA con il suo nome ("Max – ricevuta"; non "Hi Max," né "Your HBO Max plan…")
    let pr = ricNS(" " + normalizza(primaRiga) + " ")
    let iniziaDebole = CATALOGO.indices.contains { i in CATALOGO[i].debole && CATALOGO_TERMINI[i].contains { jsIniziaCon(pr, " " + $0 + " ") } }
    let voce = trovaNelCatalogo(pulito, contesto: (iniziaDebole ? primaRiga : "") + "\n" + daRighe.joined(separator: "\n"))
    var nome = "", cat = "altro"
    if let v = voce {
        nome = v.nome
        cat = CATS[v.cat] != nil ? v.cat : "altro"
    } else {
        for r in daRighe { nome = ricNomeDaRiga(r); if !nome.isEmpty { break } }
        if nome.isEmpty { nome = ricNomeDaPrimaRiga(primaRiga) }
    }
    // ---- ciclo assunto ma il servizio del catalogo ha il suo (Microsoft 365, FFS: annuale): vale quello. Se nel testo c'è una parola di ciclo (di un altro importo) resta prudente
    var daCatalogo = false
    if cicloAssunto, let v = voce, v.ciclo != 1, ricCiclo(pulito, ultimo: false) == nil { daCatalogo = true; cicloLetto = v.ciclo }
    // ---- avvisi
    var avvisi: [String] = []
    if let v = valuta, v != "CHF" { avvisi.append(#"valuta:"# + v) }
    if importo == nil { avvisi.append(#"importo-assente"#) }
    if multipli { avvisi.append(#"importi-multipli"#) }
    if cicloAssunto && !daCatalogo { avvisi.append(#"ciclo-assunto"#) }
    if nome.isEmpty { avvisi.append(#"nome-assente"#) }
    if data == nil { avvisi.append(#"giorno-assente"#) }
    return RicevutaLetta(nome: nome, cat: cat, importo: importo, valuta: valuta, ciclo: cicloLetto, giorno: data?.d, mese: data?.m, dalCatalogo: voce != nil, avvisi: avvisi)
}
