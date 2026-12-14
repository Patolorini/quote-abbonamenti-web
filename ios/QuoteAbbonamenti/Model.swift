import Foundation

// Dati dell'app. Il formato è lo stesso del backup della versione web e Android,
// così un backup si può importare in qualsiasi versione.

struct Member: Codable, Hashable {
    var name: String
    var share: Double
    enum CodingKeys: String, CodingKey { case name, share }
}
extension Member {
    /// Tollerante come sanitize() del web: `share` mancante o scritto come testo ("5.75") non scarta la persona.
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        self.init(name: c.v(.name, ""), share: sanitizeAmount(c.num(.share)))
    }
}

/// Persone con la stessa chiave (stesso nome a meno di maiuscole e spazi) diventano una sola, con le quote sommate:
/// nell'ordine della prima comparsa, così il risultato è sempre lo stesso. Chi ha il nome vuoto resta com'è.
func mergedMembers(_ list: [Member]) -> [Member] {
    var out: [Member] = [], at: [String: Int] = [:]
    for m in list {
        let k = personKey(m.name)
        if k.isEmpty { out.append(m); continue }
        if let i = at[k] { out[i].share = sanitizeAmount(round2(out[i].share + m.share)) } else { at[k] = out.count; out.append(m) }
    }
    return out
}

struct PriceChange: Codable, Hashable {
    var from: String          // "AAAA-MM"; "0000-01" = dall'inizio
    var total: Double
    var members: [Member]
    /// Campi facoltativi (aggiunti in 3.7): periodicità, mese di rinnovo e divisione valide da `from`.
    /// Se mancano (backup vecchi, web) valgono quelli attuali dell'abbonamento.
    var cycle: Int? = nil
    var renewal: Int? = nil
    var split: String? = nil
    enum CodingKeys: String, CodingKey { case from, total, members, cycle, renewal, split }
}
extension PriceChange {
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        let f: String = try c.decode(String.self, forKey: .from)
        let cy: Int? = (try? c.decodeIfPresent(Int.self, forKey: .cycle)) ?? nil
        let rn: Int? = (try? c.decodeIfPresent(Int.self, forKey: .renewal)) ?? nil
        let sp: String? = (try? c.decodeIfPresent(String.self, forKey: .split)) ?? nil
        self.init(from: f, total: sanitizeAmount(c.num(.total)), members: mergedMembers(c.list(.members, Member.self)),
                  cycle: cy.flatMap { [1, 3, 6, 12].contains($0) ? $0 : nil },
                  renewal: rn.flatMap { (1...12).contains($0) ? $0 : nil },
                  split: sp.flatMap { $0 == "rate" || $0 == "unica" ? $0 : nil })
    }
}

struct Sub: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var cat: String = "altro"
    var total: Double = 0
    var cycle: Int = 1          // 1, 3, 6, 12 mesi
    var renewal: Int = 1        // mese del rinnovo (1-12)
    var split: String = "rate"  // "rate" o "unica"
    var members: [Member] = []
    var history: [PriceChange] = []
    var createdAt: String = isoString(Date())
    /// Giorno d'inizio "AAAA-MM-GG" (campo facoltativo scritto anche dal web dalla 3.7). Se c'è vale più di `createdAt`.
    var startDay: String? = nil
    var billingDay: Int = 0
    var renewalAlert: Bool = false
    var alertDays: Int = 3
    var notice: Int = 0
    var trialEnd: String? = nil

    init(id: String = uid(), name: String = "") { self.id = id; self.name = name }

    /// Primo giorno dell'abbonamento (mezzanotte locale): `startDay` se valido, altrimenti il giorno locale di `createdAt`.
    var startDate: Date {
        if let p = isoDayParts(startDay) { return D(p.y, p.m - 1, p.d) }
        return startOfDay(dateOf(createdAt))
    }

    enum CodingKeys: String, CodingKey { case id, name, cat, total, cycle, renewal, split, members, history, createdAt, startDay, billingDay, renewalAlert, alertDays, notice, trialEnd }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        let i: String = c.v(.id, "")
        id = i.isEmpty ? uid() : i                       // come il web: senza id se ne assegna uno
        name = c.v(.name, "")
        let ct: String = c.v(.cat, "altro")
        cat = CATS[ct] != nil ? ct : "altro"
        total = sanitizeAmount(c.num(.total))
        let cy: Int = c.v(.cycle, 1)
        cycle = [1, 3, 6, 12].contains(cy) ? cy : 1
        renewal = c.vi(.renewal, 1, 1...12)
        split = c.v(.split, "rate")
        members = mergedMembers(c.list(.members, Member.self)) // un elemento rotto non cancella gli altri; nomi doppi = una persona
        history = c.list(.history, PriceChange.self)
        let ca: String? = (try? c.decodeIfPresent(String.self, forKey: .createdAt)) ?? nil
        createdAt = validISO(ca, dayISO(Date()))          // mancante o non valida: oggi, mai il 1970
        let sd: String? = (try? c.decodeIfPresent(String.self, forKey: .startDay)) ?? nil
        startDay = isoDayParts(sd?.jsTrimmed) != nil ? sd?.jsTrimmed : nil // giorno non valido: si ignora e vale createdAt
        billingDay = c.vi(.billingDay, 0, 0...31)
        renewalAlert = c.v(.renewalAlert, false)
        alertDays = c.vi(.alertDays, 3, 0...365)
        notice = c.vi(.notice, 0, 0...365)
        trialEnd = try? c.decodeIfPresent(String.self, forKey: .trialEnd)
    }
}

struct Reminder: Codable, Identifiable, Hashable {
    var id: String = uid()
    var day: Int = 1            // 0 = ultimo giorno del mese
    var h: Int = 9
    var m: Int = 0
    var we: String = "no"       // "no", "prima", "dopo"
    var rep: String = "mese"    // "mese" o "una"
    var onceY: Int = Date().y
    var onceM: Int = Date().mo
    var endMode: String = "mai" // "mai", "dopo", "data"
    var endCount: Int = 12
    var endDate: String? = nil
    var start: String = isoString(Date())
    var label: String = ""
    var all: Bool = true
    var subs: [String] = []
    var on: Bool = true

    init() {}
    enum CodingKeys: String, CodingKey { case id, day, h, m, we, rep, onceY, onceM, endMode, endCount, endDate, start, label, all, subs, on }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        id = c.v(.id, uid())
        day = c.vi(.day, 1, 0...31); h = c.vi(.h, 9, 0...23); m = c.vi(.m, 0, 0...59)
        we = c.v(.we, "no"); rep = c.v(.rep, "mese")
        onceY = c.vi(.onceY, Date().y, 1970...2200); onceM = c.vi(.onceM, Date().mo, 0...11)
        endMode = c.v(.endMode, "mai"); endCount = c.vi(.endCount, 12, 1...120)
        endDate = try? c.decodeIfPresent(String.self, forKey: .endDate)
        let st: String? = (try? c.decodeIfPresent(String.self, forKey: .start)) ?? nil
        start = validISO(st, isoString(Date()))
        label = c.v(.label, ""); all = c.v(.all, true); subs = c.v(.subs, [String]()); on = c.v(.on, true)
    }
}

struct Payment: Codable, Hashable {
    var on: String
    var amount: Double
    enum CodingKeys: String, CodingKey { case on, amount }
}
extension Payment {
    /// `on` mancante o non valida resta vuota qui: AppData la sostituisce con il 1° del mese (come il web).
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        let on: String? = (try? c.decodeIfPresent(String.self, forKey: .on)) ?? nil
        self.init(on: validISO(on, ""), amount: sanitizeAmount(c.num(.amount)))
    }
}

struct Settings: Codable, Hashable {
    var theme: String = "predefinito"
    var accent: String = "#0F8A7A"
    var back: String = "tinta"
    var mode: String = "chiaro"
    var twint: String = ""
    var sign: String = ""
    var fu: Int = 5
    var lock: Bool = false
    var lockDelay: Int = 0
    var lockMode: String? = "nessuno"
    var pinHash: String = ""
    var pinSalt: String = ""
    var webauthnId: String = ""
    var lastBackup: String? = nil
    var tutorialSeen: Bool? = nil
    /// Solo per la versione web (banner sulle notifiche chiuso). Su iPhone non si usa:
    /// si conserva così com'è, perché un backup importato e riesportato resti uguale.
    var webNoteSeen: Bool? = nil
    /// "Nascondi importi nelle notifiche". nil = scelta automatica: nascosti se il blocco è attivo.
    /// Appartiene al telefono come il blocco: non va nel backup e importando si tiene quello attuale.
    var hideNotif: Bool? = nil

    /// Notifiche senza nomi né importi (schermata di blocco del telefono).
    var hidesNotifDetails: Bool { hideNotif ?? ((lockMode ?? "nessuno") != "nessuno") }

    init() {}
    enum CodingKeys: String, CodingKey { case theme, accent, back, mode, twint, sign, fu, lock, lockDelay, lockMode, pinHash, pinSalt, webauthnId, lastBackup, tutorialSeen, webNoteSeen, hideNotif }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        theme = c.v(.theme, "predefinito")
        let ac: String = c.v(.accent, "#0F8A7A")
        accent = ac.range(of: "^#[0-9A-Fa-f]{6}$", options: .regularExpression) != nil ? ac : "#0F8A7A"
        let bk: String = c.v(.back, "tinta")
        back = BACKS.contains { $0.0 == bk } ? bk : "tinta"
        mode = c.v(.mode, "chiaro"); twint = c.v(.twint, ""); sign = c.v(.sign, "")
        let f: Int = c.v(.fu, 5)
        fu = [0, 3, 5, 7, 14].contains(f) ? f : 5
        lock = c.v(.lock, false); lockDelay = c.vi(.lockDelay, 0, 0...3600)
        lockMode = try? c.decodeIfPresent(String.self, forKey: .lockMode)
        pinHash = c.v(.pinHash, ""); pinSalt = c.v(.pinSalt, ""); webauthnId = c.v(.webauthnId, "")
        lastBackup = try? c.decodeIfPresent(String.self, forKey: .lastBackup)
        tutorialSeen = try? c.decodeIfPresent(Bool.self, forKey: .tutorialSeen)
        webNoteSeen = try? c.decodeIfPresent(Bool.self, forKey: .webNoteSeen)
        hideNotif = try? c.decodeIfPresent(Bool.self, forKey: .hideNotif)
        migrate()
    }

    /// Temi e impostazioni delle versioni precedenti.
    /// Il blocco appartiene al telefono: importando un backup si tengono quelli attuali.
    mutating func keepLock(from o: Settings) {
        lock = o.lock; lockDelay = o.lockDelay; lockMode = o.lockMode
        pinHash = o.pinHash; pinSalt = o.pinSalt; webauthnId = o.webauthnId
        hideNotif = o.hideNotif
    }
    /// Copia senza codice né impostazioni di blocco, per il file di backup.
    func withoutLock() -> Settings {
        var s = self
        s.lock = false; s.lockDelay = 0; s.lockMode = "nessuno"
        s.pinHash = ""; s.pinSalt = ""; s.webauthnId = ""; s.hideNotif = nil
        return s
    }
    mutating func migrate() {
        let old: [String: (String, String)] = ["classico": ("#007AFF", "neutro"), "alpino": ("#0F8A7A", "tinta"), "lago": ("#1D5FD1", "tinta"),
                                               "tramonto": ("#D2522A", "tinta"), "bosco": ("#2F6B3A", "tinta"), "notte": ("#8E5BD8", "neutro")]
        if let o = old[theme] { if theme == "notte" { mode = "scuro" }; theme = "predefinito"; accent = o.0; back = o.1 }
        if THEMES[theme] == nil { theme = "predefinito" }
        if mode != "chiaro" && mode != "scuro" { mode = "chiaro" }
        if lockMode == nil { lockMode = lock ? "bio" : "nessuno" }
    }
}

struct AppData: Codable {
    var v: Int = 1
    var subs: [Sub] = []
    var payments: [String: [String: Payment]] = [:]
    var reminders: [Reminder] = []
    var contacts: [String: String] = [:]
    var settings = Settings()
    var exportedAt: String? = nil

    init() {}
    enum CodingKeys: String, CodingKey { case v, subs, payments, reminders, contacts, settings, exportedAt }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        v = c.v(.v, 1)
        // `subs` deve esserci ed essere una lista; i singoli elementi rotti si scartano senza far fallire il resto
        subs = try c.decode([Lossy<Sub>].self, forKey: .subs).compactMap { $0.value }
        // id doppi: il primo resta, i successivi diventano "id-2", "id-3"... (sempre uguale a ogni importazione)
        var seenSub = Set<String>()
        for i in subs.indices { subs[i].id = uniqueId(subs[i].id, &seenSub) }
        let rawPay: [String: Lossy<[String: Lossy<Payment>]>] = c.v(.payments, [:])
        var pay: [String: [String: Payment]] = [:]
        for (mk, month) in rawPay {
            // come sanitize() del web: mese AAAA-MM, chiave con "|", pagamento senza data = 1° del mese alle 9
            guard mk.range(of: "^[0-9]{4}-[0-9]{2}$", options: .regularExpression) != nil, let items = month.value else { continue }
            var out: [String: Payment] = [:]
            for (k, lp) in items {
                guard k.contains("|"), var p = lp.value else { continue }
                if p.on.isEmpty { p.on = isoString(D(Int(mk.prefix(4)) ?? 1970, (Int(mk.suffix(2)) ?? 1) - 1, 1, 9)) }
                out[k] = p
            }
            pay[mk] = out
        }
        payments = pay
        reminders = c.list(.reminders, Reminder.self)
        var seenRem = Set<String>()
        for i in reminders.indices { reminders[i].id = uniqueId(reminders[i].id, &seenRem) }
        let rawContacts: [String: Lossy<String>] = c.v(.contacts, [:])
        contacts = rawContacts.compactMapValues { $0.value }
        settings = c.v(.settings, Settings())
        exportedAt = try? c.decodeIfPresent(String.self, forKey: .exportedAt)
    }
}

/// `id` se non è già in `seen`, altrimenti il primo "id-2", "id-3"... libero. Aggiunge il risultato a `seen`.
func uniqueId(_ id: String, _ seen: inout Set<String>) -> String {
    var out = id, n = 2
    while seen.contains(out) { out = "\(id)-\(n)"; n += 1 }
    seen.insert(out)
    return out
}

extension AppData {
    /// Copia per il backup: ogni abbonamento ha `startDay` (oltre a `createdAt`), come scrive il web.
    func withStartDays() -> AppData {
        var d = self
        for i in d.subs.indices where isoDayParts(d.subs[i].startDay) == nil { d.subs[i].startDay = dayOnly(d.subs[i].startDate) }
        return d
    }
}

/// Decodifica un elemento senza far fallire la lista che lo contiene: se è rotto il valore è nil.
struct Lossy<T: Decodable>: Decodable {
    let value: T?
    init(from d: Decoder) throws { value = try? T(from: d) }
}

extension KeyedDecodingContainer {
    /// Numero scritto come numero o come testo ("5.75"); altrimenti 0. Come `+x || 0` del web.
    func num(_ key: Key, _ def: Double = 0) -> Double {
        if let x = (try? decodeIfPresent(Double.self, forKey: key)) ?? nil { return x }
        if let t = (try? decodeIfPresent(String.self, forKey: key)) ?? nil, let x = Double(t.jsTrimmed) { return x }
        return def
    }
    /// Lista in cui gli elementi non leggibili vengono scartati uno per uno.
    func list<T: Decodable>(_ key: Key, _ type: T.Type) -> [T] {
        let a: [Lossy<T>]? = (try? decodeIfPresent([Lossy<T>].self, forKey: key)) ?? nil
        return (a ?? []).compactMap { $0.value }
    }
    /// Valore se presente e leggibile, altrimenti quello predefinito.
    func v<T: Decodable>(_ key: Key, _ def: T) -> T { ((try? decodeIfPresent(T.self, forKey: key)) ?? nil) ?? def }
    /// Intero dentro l'intervallo, altrimenti quello predefinito (come sanitize() della versione web).
    func vi(_ key: Key, _ def: Int, _ r: ClosedRange<Int>) -> Int { let x: Int = v(key, def); return r.contains(x) ? x : def }
}

func uid() -> String {
    String(Int(Date().timeIntervalSince1970 * 1000), radix: 36) + String(UInt32.random(in: 0...UInt32.max), radix: 36).prefix(6)
}
