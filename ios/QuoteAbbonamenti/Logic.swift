import Foundation
import CommonCrypto

// Calcoli: quote, rinnovi, promemoria sul calendario vero, chi deve pagare.
// È la stessa logica della versione web, riga per riga.

/// Condizioni valide in un mese. cycle/renewal/split sono nil se lo storico non le registra (valgono quelle attuali).
struct Terms { var total: Double; var members: [Member]; var cycle: Int? = nil; var renewal: Int? = nil; var split: String? = nil }

func terms(_ sub: Sub, _ key: String) -> Terms {
    let h = sub.history.sorted { $0.from < $1.from }
    if h.isEmpty { return Terms(total: sub.total, members: sub.members) }
    let c = h.reversed().first { $0.from <= key } ?? h[0]
    return Terms(total: c.total, members: c.members, cycle: c.cycle, renewal: c.renewal, split: c.split)
}
/// L'abbonamento com'era nel mese `key`: periodicità, mese di rinnovo e divisione dallo storico (se registrati).
/// Cambiare periodicità o rata non riscrive così i mesi passati.
func effSub(_ sub: Sub, _ key: String) -> Sub {
    if sub.history.isEmpty { return sub }
    let t = terms(sub, key)
    var s = sub
    if let c = t.cycle { s.cycle = c }
    if let r = t.renewal { s.renewal = r }
    if let p = t.split { s.split = p }
    return s
}
func myShareOf(_ t: Terms) -> Double { max(0, t.total - t.members.reduce(0) { $0 + $1.share }) }
func cyclePos(_ sub: Sub, _ m1: Int) -> Int { let c = max(1, sub.cycle); return (((m1 - sub.renewal) % c) + c) % c }
func isRenewal(_ sub: Sub, _ m1: Int) -> Bool { sub.cycle <= 1 || cyclePos(sub, m1) == 0 }
/// Quota del mese: tutta (mensile), una rata (l'ultima corregge l'arrotondamento) o tutto al rinnovo.
func dueShare(_ sub: Sub, _ share: Double, _ m1: Int) -> Double {
    let c = max(1, sub.cycle)
    if c == 1 { return share }
    if sub.split == "rate" { let r = instalments(share, c); return cyclePos(sub, m1) == c - 1 ? r.last : r.rate }
    return cyclePos(sub, m1) == 0 ? share : 0
}
/// Rata e ultima rata di una quota divisa in `c` rate. La rata è arrotondata ai 5 centesimi e l'ultima corregge la differenza.
/// Con quote piccole (1.00 in 12 rate: 11 × 0.10 = 1.10) l'ultima verrebbe negativa: allora la rata scende al centesimo
/// sotto (0.08) e l'ultima è positiva (0.12). La somma delle rate dà sempre la quota.
func instalments(_ share: Double, _ c: Int) -> (rate: Double, last: Double) {
    guard c > 1 else { return (share, share) }
    var rate = rappen(share / Double(c))
    var last = round2(share - rate * Double(c - 1))
    if last < 0 {
        rate = max(0, (share / Double(c) * 100 + 1e-9).rounded(.down) / 100)
        last = max(0, round2(share - rate * Double(c - 1)))
    }
    return (rate, last)
}
/// Le quote delle altre persone superano il costo (come "Le quote superano il costo" del web): il Salva resta spento.
func sharesExceedTotal(total: Double, shares: [Double]) -> Bool { total - shares.reduce(0, +) < -0.001 }
func monthly(_ sub: Sub, _ v: Double) -> Double { v / Double(max(1, sub.cycle)) }
func nextCharge(_ sub: Sub, from: Date = now()) -> Date? {
    if sub.cycle <= 1 && sub.billingDay == 0 { return nil }
    for k in 0..<26 {
        let mo = D(from.y, from.mo + k, 1)
        if !isRenewal(sub, mo.mo + 1) { continue }
        let d = D(mo.y, mo.mo, min(max(sub.billingDay, 1), daysIn(mo.y, mo.mo)), 9)
        if d >= startOfDay(from) { return d }
    }
    return nil
}
func cancelDeadline(_ charge: Date, _ notice: Int) -> Date { D(charge.y, charge.mo, charge.d - max(1, notice), 9) }
func alertDate(_ charge: Date, _ notice: Int, _ before: Int) -> Date { let d = cancelDeadline(charge, notice); return D(d.y, d.mo, d.d - max(0, before), 9) }
func inTrial(_ sub: Sub) -> Bool { guard let t = parseISO(sub.trialEnd) else { return false }; return endOfDay(t) >= now() }

// MARK: promemoria

func nominal(_ r: Reminder, _ y: Int, _ m: Int) -> Date { let n = daysIn(y, m); return D(y, m, r.day == 0 ? n : min(r.day, n), r.h, r.m) }
func occurrence(_ r: Reminder, _ y: Int, _ m: Int) -> Date {
    let d = nominal(r, y, m), wd = d.wd
    if r.we == "prima" && (wd == 6 || wd == 0) { return D(d.y, d.mo, d.d - (wd == 6 ? 1 : 2), r.h, r.m) }
    if r.we == "dopo" && (wd == 6 || wd == 0) { return D(d.y, d.mo, d.d + (wd == 6 ? 2 : 1), r.h, r.m) }
    return d
}
func sequence(_ r: Reminder, until: Date? = nil) -> [Date] {
    if r.rep == "una" { return [occurrence(r, r.onceY, r.onceM)] }
    let st = dateOf(r.start)
    let end: Date? = (r.endMode == "data" && r.endDate != nil) ? endOfDay(dateOf(r.endDate)) : nil
    var out: [Date] = []
    for i in -1..<240 {
        let b = D(st.y, st.mo + i, 1)
        if let until, b > until { break }
        let d = occurrence(r, b.y, b.mo)
        if d < st { continue }
        if let end, d > end { break }
        out.append(d)
        if r.endMode == "dopo" && out.count >= r.endCount { break }
    }
    return out
}
/// Avviso che appartiene al mese (anche se il fine settimana lo sposta nel mese dopo).
func belonging(_ r: Reminder, _ y: Int, _ m: Int) -> Date? {
    if r.rep == "una" { return r.onceY == y && r.onceM == m ? occurrence(r, y, m) : nil }
    let d = occurrence(r, y, m)
    return sequence(r, until: D(y, m + 1, 1)).contains(d) ? d : nil
}
func lastOcc(_ r: Reminder) -> Date? { (r.rep == "una" || r.endMode != "mai") ? sequence(r).last : nil }
func isEnded(_ r: Reminder) -> Bool { let l = lastOcc(r); if r.endMode == "data" && l == nil { return true }; return l.map { $0 < now() } ?? false }
func nextOcc(_ r: Reminder, _ count: Int) -> [Date] { let n = now(); return Array(sequence(r, until: D(n.y, n.mo + count + 2, 1)).filter { $0 > n }.prefix(count)) }
func nextWithMonth(_ r: Reminder, _ count: Int) -> [(date: Date, y: Int, m: Int)] {
    var out: [(date: Date, y: Int, m: Int)] = []
    let n = now()
    var k = -1
    while k < count + 4 && out.count < count {
        let b = D(n.y, n.mo + k, 1)
        if let d = belonging(r, b.y, b.mo), d > n { out.append((d, b.y, b.mo)) }
        k += 1
    }
    return out
}
func firesIn(_ r: Reminder, _ y: Int, _ m: Int) -> [Date] { sequence(r, until: D(y, m + 2, 1)).filter { $0.y == y && $0.mo == m } }
/// Promemoria da mostrare nel calendario: anche nei mesi passati (prima che fosse creato), come "già passato".
func shownIn(_ r: Reminder, _ y: Int, _ m: Int) -> [Date] {
    let f = firesIn(r, y, m), n = now()
    if !f.isEmpty || r.rep != "mese" || D(y, m, 1) > n { return f }
    let d = occurrence(r, y, m), last = lastOcc(r)
    return d < n && (last == nil || d <= last!) ? [d] : []
}
/// Quando arriva un promemoria, in una frase sola (giorno e ora): una chiave per ogni forma, mai pezzi da incollare (come sul web).
func whenText(_ r: Reminder, lang: AppLang = .current) -> String {
    let hm = "\(two(r.h)):\(two(r.m))"
    if r.rep == "una" { return T("Una volta: {0} alle {1}", lang: lang, withYear(occurrence(r, r.onceY, r.onceM), lang: lang), hm) }
    if r.day == 0 { return T("L'ultimo giorno del mese alle {0}", lang: lang, hm) }
    if r.day > 28 { return T("Il {0} (o l'ultimo giorno) alle {1}", lang: lang, r.day, hm) }
    return T("Il {0} del mese alle {1}", lang: lang, r.day, hm)
}

// MARK: chi deve pagare

struct Item: Identifiable {
    var sub: Sub
    var share: Double
    var paid: Payment?
    var due: Date
    var late: Int
    var y: Int = 0
    var m: Int = 0
    var id: String { "\(sub.id)|\(y)-\(m)" }
}
struct Person: Identifiable {
    var key: String
    var name: String
    var items: [Item] = []
    var id: String { key }
}

extension AppData {
    /// Persona rinominata in un abbonamento: i pagamenti dei mesi in cui vale il nuovo nome e il numero la seguono (come sul web).
    mutating func followRename(_ sub: Sub, from ok: String, to nk: String) {
        for mk in Array(payments.keys) {
            let mem = Set(terms(sub, mk).members.map { (m: Member) -> String in personKey(m.name) })
            guard mem.contains(nk), !mem.contains(ok) else { continue }
            let a = "\(sub.id)|\(ok)", b = "\(sub.id)|\(nk)"
            if let p = payments[mk]?[a], payments[mk]?[b] == nil { payments[mk]?[b] = p; payments[mk]?[a] = nil }
        }
        if let ph = contacts[ok], contacts[nk] == nil { contacts[nk] = ph }
    }

    func subsOf(_ r: Reminder) -> [Sub] { r.all ? subs : subs.filter { r.subs.contains($0.id) } }

    func dueDate(_ sub: Sub, _ y: Int, _ m: Int) -> Date {
        let ds = reminders.filter { $0.on && ($0.all || $0.subs.contains(sub.id)) }.compactMap { belonging($0, y, m) }
        return ds.min() ?? D(y, m, 1, 9)
    }

    func peopleFor(_ y: Int, _ m: Int) -> [Person] {
        let key = mkey(y, m), n = now()
        var map: [String: Person] = [:], order: [String] = []
        for s in subs {
            if s.startDate > D(y, m + 1, 0) { continue } // abbonamento aggiunto dopo
            let es = effSub(s, key)
            // stessa persona due volte nello stesso abbonamento (nome scritto in due modi): una riga sola, quote sommate
            for mem in mergedMembers(terms(s, key).members) {
                let share = dueShare(es, mem.share, m + 1), pk = personKey(mem.name)
                if share == 0 || pk.isEmpty { continue }
                if map[pk] == nil { map[pk] = Person(key: pk, name: mem.name.jsTrimmed); order.append(pk) }
                let paid = payments[key]?["\(s.id)|\(pk)"]
                var due = dueDate(s, y, m)
                let created = s.startDate
                if created > due { due = D(created.y, created.mo, created.d, 9) }
                map[pk]!.items.append(Item(sub: es, share: paid?.amount ?? share, paid: paid, due: due, late: paid != nil ? 0 : max(0, daysBetween(due, n)), y: y, m: m))
            }
        }
        return order.compactMap { map[$0] }.sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
    }

    mutating func setPaid(_ y: Int, _ m: Int, _ subId: String, _ pk: String, _ amount: Double, _ on: Bool, at: Date = Date()) {
        let key = mkey(y, m)
        if on { payments[key, default: [:]]["\(subId)|\(pk)"] = Payment(on: isoString(at), amount: amount) }
        else { payments[key]?.removeValue(forKey: "\(subId)|\(pk)") }
    }

    /// Quote non pagate dei mesi prima di (y, m), per persona (al massimo 5 anni indietro).
    /// `people` permette di riusare i calcoli già fatti (cache dello store); di solito è `peopleFor`.
    func arrearsBefore(_ y: Int, _ m: Int, people: ((Int, Int) -> [Person])? = nil) -> [String: (name: String, items: [Item])] {
        var out: [String: (name: String, items: [Item])] = [:]
        let peopleOf: (Int, Int) -> [Person] = people ?? { self.peopleFor($0, $1) }
        guard let first = subs.map({ $0.startDate }).min() else { return out }
        var d = D(max(first.y, y - 5), first.y < y - 5 ? 0 : first.mo, 1)
        let stop = D(y, m, 1)
        while d < stop {
            for p in peopleOf(d.y, d.mo) { for it in p.items where it.paid == nil {
                out[p.key, default: (p.name, [])].items.append(it)
            } }
            d = D(d.y, d.mo + 1, 1)
        }
        return out
    }

    /// Il messaggio per gli amici (WhatsApp, SMS, Copia), nella lingua dell'app: stessi testi e stesse chiavi del web.
    func messageFor(_ p: Person, _ owed: [Item], _ y: Int, _ m: Int, past: [Item] = [], lang: AppLang = .current) -> String {
        let mesi = months(lang)
        var lines = [T("Ciao {0}! Quote abbonamenti di {1} {2}:", lang: lang, p.name, mesi[m], y)] + owed.map { "• \($0.sub.name): \(chf($0.share))" }
        if owed.isEmpty { lines[0] = T("Ciao {0}! Quote abbonamenti ancora da pagare:", lang: lang, p.name) }
        if !past.isEmpty {
            if !owed.isEmpty { lines.append(T("Mesi passati ancora da pagare:", lang: lang)) }
            for i in past { lines.append("• \(i.sub.name) (\(mesi[i.m])\(i.y != y ? " \(i.y)" : "")): \(chf(i.share))") }
        }
        lines.append(T("Totale: {0}.", lang: lang, chf((owed + past).reduce(0) { $0 + $1.share })))
        if owed.contains(where: { $0.late > 0 }), let first = owed.map(\.due).min() { lines.append(T("Era da pagare entro {0}.", lang: lang, fmtShort(first, lang: lang))) }
        let t = settings.twint.jsTrimmed
        lines.append(t.isEmpty ? T("Puoi mandarmeli quando riesci? Grazie!", lang: lang) : T("Puoi mandarmeli qui: {0}. Grazie!", lang: lang, t))
        let sg = settings.sign.jsTrimmed
        if !sg.isEmpty { lines.append(sg) }
        return lines.joined(separator: "\n")
    }

    func notificationText(_ subList: [Sub], _ y: Int, _ m: Int, lang: AppLang = .current) -> (title: String, body: String)? {
        let ids = Set(subList.map(\.id))
        var owed: [(key: String, name: String, total: Double, subs: [String])] = []
        for p in peopleFor(y, m) {
            let its = p.items.filter { ids.contains($0.sub.id) }
            if its.isEmpty { continue }
            owed.append((p.key, p.name, its.reduce(0) { $0 + $1.share }, its.map(\.sub.name)))
        }
        if owed.isEmpty {
            let ren = subList.filter { isRenewal(effSub($0, mkey(y, m)), m + 1) }
            if ren.isEmpty { return nil }
            return (title: T("Rinnovo abbonamenti", lang: lang), body: ren.map(\.name).joined(separator: ", "))
        }
        let total = owed.reduce(0) { $0 + $1.total }
        return (title: T("Da incassare: {0}", lang: lang, chf(total)), body: owed.map { "\($0.name): \(chf($0.total)) (\($0.subs.joined(separator: ", ")))" }.joined(separator: "\n") + "\n" + T("Tocca per segnare chi ha pagato.", lang: lang))
    }

    func paymentsCSV() -> String {
        let names = Dictionary(subs.map { ($0.id, $0.name) }, uniquingKeysWith: { a, _ in a })
        // Un testo che inizia con = + - @ verrebbe letto da Excel come formula: si antepone un apostrofo.
        let cell = { (x: String) -> String in
            let safe = ["=", "+", "-", "@", "\t", "\r"].contains(where: { (p: String) -> Bool in x.hasPrefix(p) }) ? "'" + x : x
            return "\"" + safe.replacingOccurrences(of: "\"", with: "\"\"") + "\""
        }
        var lines = ["Mese;Persona;Abbonamento;Importo CHF;Pagato il"]
        for mk in payments.keys.sorted() { for (k, p) in payments[mk]!.sorted(by: { $0.key < $1.key }) {
            let parts = k.split(separator: "|", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
            let d = dateOf(p.on)
            lines.append([cell(mk), cell(cap(parts.count > 1 ? parts[1] : "")), cell(names[parts.first ?? ""] ?? "(eliminato)"), String(format: "%.2f", p.amount), "\(two(d.d)).\(two(d.mo + 1)).\(d.y)"].joined(separator: ";"))
        } }
        return "\u{FEFF}" + lines.joined(separator: "\r\n")
    }
}

/// Cache dei calcoli del calendario: `peopleFor` e `arrearsBefore` (che chiama `peopleFor` fino a 60 volte) non si rifanno
/// a ogni disegno di una vista. Vale per una "versione" dei dati (`revision`, che l'app aumenta a ogni modifica) e per un giorno
/// (i ritardi cambiano a mezzanotte). Non è osservata: usarla mentre si disegna non provoca altri disegni.
final class ScheduleCache {
    private var revision = -1
    private var day: TimeInterval = 0
    private var peopleCache: [Int: [Person]] = [:]
    private var arrearsCache: [Int: [String: (name: String, items: [Item])]] = [:]
    /// Quante volte si è dovuto calcolare davvero `peopleFor` (per i test).
    private(set) var misses = 0

    private func validate(_ rev: Int, _ today: Date) {
        let d = startOfDay(today).timeIntervalSince1970
        if rev != revision || d != day { peopleCache = [:]; arrearsCache = [:]; revision = rev; day = d }
    }
    func people(_ data: AppData, revision rev: Int, _ y: Int, _ m: Int, today: Date = now()) -> [Person] {
        validate(rev, today)
        let k = y * 12 + m
        if let c = peopleCache[k] { return c }
        misses += 1
        let v = data.peopleFor(y, m)
        peopleCache[k] = v
        return v
    }
    func arrears(_ data: AppData, revision rev: Int, _ y: Int, _ m: Int, today: Date = now()) -> [String: (name: String, items: [Item])] {
        validate(rev, today)
        let k = y * 12 + m
        if let c = arrearsCache[k] { return c }
        let v = data.arrearsBefore(y, m, people: { [unowned self] yy, mm in self.people(data, revision: rev, yy, mm, today: today) })
        arrearsCache[k] = v
        return v
    }
}

func guessCat(_ name: String) -> String {
    let n = name.lowercased()
    for k in CAT_ORDER { if (CATS[k]?.keys ?? []).contains(where: { n.contains($0) }) { return k } }
    return "altro"
}

// MARK: codice d'accesso
// Due formati: quello vecchio (stessa impronta della versione web, 16 caratteri) e "p2$" (PBKDF2-SHA256 con sale).
// Il codice di 4 cifre resta una barriera visiva (ha solo 10 000 combinazioni); l'impronta lenta rende più costoso provarle tutte.

let PIN_ROUNDS: UInt32 = 200_000

func hashPin(_ pin: String, _ salt: String) -> String {
    var h1: UInt32 = 0xdeadbeef, h2: UInt32 = 0x41c6ce57
    var str = salt + ":" + pin
    for _ in 0..<2000 {
        for c in str.utf16 { let cc = UInt32(c); h1 = (h1 ^ cc) &* 2654435761; h2 = (h2 ^ cc) &* 1597334677 }
        let a = (h1 ^ (h1 >> 16)) &* 2246822507, b = (h2 ^ (h2 >> 13)) &* 3266489909
        h1 = a ^ b
        let c2 = (h2 ^ (h2 >> 16)) &* 2246822507, d2 = (h1 ^ (h1 >> 13)) &* 3266489909
        h2 = c2 ^ d2
        str = String(h1, radix: 16) + String(h2, radix: 16)
    }
    return str
}

/// Impronta nuova: "p2$" + PBKDF2-HMAC-SHA256 (200 000 giri, 32 byte) in esadecimale.
func hashPinV2(_ pin: String, _ salt: String, rounds: UInt32 = PIN_ROUNDS) -> String {
    let pw: [CChar] = Array(pin.utf8).map { CChar(bitPattern: $0) }
    let sl: [UInt8] = Array(salt.utf8)
    var out = [UInt8](repeating: 0, count: 32)
    let outLen = out.count
    let status: Int32 = CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), pw, pw.count, sl, sl.count,
                                             CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), rounds, &out, outLen)
    if status != Int32(kCCSuccess) { return "p2$error" }
    return "p2$" + out.map { String(format: "%02x", $0) }.joined()
}

/// Sale casuale per un nuovo codice.
func newPinSalt() -> String { Data((0..<12).map { _ in UInt8.random(in: 0...255) }).base64EncodedString() }

/// Il codice è giusto? Riconosce sia l'impronta nuova (p2$) sia quella vecchia.
func pinMatches(_ pin: String, _ s: Settings) -> Bool {
    if s.pinHash.isEmpty { return false }
    if s.pinHash.hasPrefix("p2$") { return hashPinV2(pin, s.pinSalt) == s.pinHash }
    return hashPin(pin, s.pinSalt) == s.pinHash
}

/// Dopo uno sblocco riuscito con l'impronta vecchia: nuovo sale e nuova impronta da salvare (nil se è già quella nuova).
func pinUpgrade(_ pin: String, _ s: Settings) -> (salt: String, hash: String)? {
    if s.pinHash.isEmpty || s.pinHash.hasPrefix("p2$") { return nil }
    let salt = newPinSalt()
    return (salt, hashPinV2(pin, salt))
}
