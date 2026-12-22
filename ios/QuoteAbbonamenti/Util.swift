import Foundation
import SwiftUI

// Date sul calendario gregoriano, mesi da 0 a 11 come nella versione web.

// Mesi e giorni per lingua: stesse tabelle del web (CAL in index.html), generate in LingueTesti.swift (CAL_TABELLE).
func calL(_ l: AppLang) -> CalLingua { CAL_TABELLE[l.rawValue] ?? CAL_TABELLE["it"]! }
/// Nomi dei mesi (12), dei mesi in breve (12), dei giorni brevi e lunghi (7, dalla domenica) nella lingua `l`.
func months(_ l: AppLang) -> [String] { calL(l).m }
func monthsShort(_ l: AppLang) -> [String] { calL(l).ms }
func wd(_ l: AppLang) -> [String] { calL(l).wd }
func wdl(_ l: AppLang) -> [String] { calL(l).wdl }
/// Gli stessi nomi nella lingua del telefono (le viste li usano così).
var MONTHS: [String] { months(.current) }
var WD: [String] { wd(.current) }
var WDL: [String] { wdl(.current) }
let PER: [Int: String] = [1: "al mese", 3: "al trimestre", 6: "al semestre", 12: "all'anno"]
let COST: [Int: String] = [1: "Costo mensile", 3: "Costo trimestrale", 6: "Costo semestrale", 12: "Costo annuale"]
/// "al mese", "al trimestre"… nella lingua (PER contiene i testi italiani, che sono le chiavi); vuoto se la periodicità non esiste.
func per(_ cycle: Int, _ l: AppLang) -> String { PER[cycle].map { T($0, lang: l) } ?? "" }

/// Calendario dei conti sulle date (giorni, mesi, anni): non produce testo, quindi il suo locale non dipende dalla lingua
/// (i testi delle date vengono dalle tabelle CAL_TABELLE); lunedì primo giorno della settimana.
let cal: Calendar = {
    var c = Calendar(identifier: .gregorian)
    c.locale = Locale(identifier: "it_CH")
    c.timeZone = TimeZone.autoupdatingCurrent
    c.firstWeekday = 2
    return c
}()

/// Come `new Date(y, m, d, h, mi)` in JavaScript: mesi e giorni fuori intervallo scorrono.
func D(_ y: Int, _ m: Int, _ d: Int = 1, _ h: Int = 0, _ mi: Int = 0) -> Date {
    let t = y * 12 + m
    let yy = Int((Double(t) / 12).rounded(.down)), mm = t - yy * 12
    let first = cal.date(from: DateComponents(year: yy, month: mm + 1, day: 1, hour: h, minute: mi)) ?? Date()
    return cal.date(byAdding: .day, value: d - 1, to: first) ?? first
}

extension Date {
    var y: Int { cal.component(.year, from: self) }
    var mo: Int { cal.component(.month, from: self) - 1 }
    var d: Int { cal.component(.day, from: self) }
    var wd: Int { cal.component(.weekday, from: self) - 1 } // 0 = domenica
    var hh: Int { cal.component(.hour, from: self) }
    var mi: Int { cal.component(.minute, from: self) }
}

func now() -> Date { Date() }
func daysIn(_ y: Int, _ m: Int) -> Int { D(y, m + 1, 0).d }
func startOfDay(_ d: Date) -> Date { cal.startOfDay(for: d) }
func endOfDay(_ d: Date) -> Date { D(d.y, d.mo, d.d, 23, 59).addingTimeInterval(59) }
func sameDay(_ a: Date, _ b: Date) -> Bool { cal.isDate(a, inSameDayAs: b) }
func mkey(_ y: Int, _ m: Int) -> String { String(format: "%04d-%02d", y, m + 1) }
func keyOf(_ d: Date) -> String { mkey(d.y, d.mo) }
func two(_ n: Int) -> String { String(format: "%02d", n) }
func cap(_ s: String) -> String { s.prefix(1).uppercased() + s.dropFirst() }
/// Le date nella lingua: fmtShort "gio 19 nov" / "Thu 19 Nov" / "Do 19. Nov"; fmtDM "19 nov"; fmtLong "19 novembre" / "19. November" / "19 de noviembre";
/// fmtDate con giorno della settimana e anno. Senza `lang` valgono nella lingua del telefono.
func dayNum(_ d: Date, _ l: AppLang) -> String { "\(d.d)" + calL(l).dot }
func fmtShort(_ d: Date, lang l: AppLang) -> String { "\(wd(l)[d.wd]) \(dayNum(d, l)) \(monthsShort(l)[d.mo])" }
func fmtShort(_ d: Date) -> String { fmtShort(d, lang: .current) }
func fmtLong(_ d: Date, lang l: AppLang) -> String { "\(dayNum(d, l)) \(calL(l).di)\(months(l)[d.mo])" }
func fmtLong(_ d: Date) -> String { fmtLong(d, lang: .current) }
func fmtDate(_ d: Date, lang l: AppLang) -> String { "\(wdl(l)[d.wd])\(calL(l).sep) \(fmtLong(d, lang: l)) \(calL(l).di)\(d.y)" }
func fmtDate(_ d: Date) -> String { fmtDate(d, lang: .current) }
func withYear(_ d: Date, lang l: AppLang) -> String { "\(fmtShort(d, lang: l)) \(d.y)" }
func withYear(_ d: Date) -> String { withYear(d, lang: .current) }
func daysBetween(_ a: Date, _ b: Date) -> Int { cal.dateComponents([.day], from: startOfDay(a), to: startOfDay(b)).day ?? 0 }

func round2(_ x: Double) -> Double { (x * 100).rounded() / 100 }
func rappen(_ x: Double) -> Double { (x * 20).rounded() / 20 }
func chf(_ n: Double) -> String { "CHF " + String(format: "%.2f", round2(n)) }
/// Spazi che `String.prototype.trim()` di JavaScript toglie: spazio, tab, a capo, NBSP, BOM e gli spazi Unicode (WhiteSpace + LineTerminator).
func isJSSpace(_ u: Unicode.Scalar) -> Bool {
    switch u.value {
    case 0x09...0x0D, 0x20, 0xA0, 0x1680, 0x2000...0x200A, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF: return true
    default: return false
    }
}
extension String {
    /// Come `trim()` del web (a capo, BOM e NBSP compresi), così la stessa persona ha la stessa chiave su tutte le piattaforme.
    var jsTrimmed: String {
        let v = Array(self.unicodeScalars)
        var a = 0, b = v.count
        while a < b && isJSSpace(v[a]) { a += 1 }
        while b > a && isJSSpace(v[b - 1]) { b -= 1 }
        var out = String.UnicodeScalarView()
        out.append(contentsOf: v[a..<b])
        return String(out)
    }
}
func personKey(_ n: String) -> String { n.jsTrimmed.lowercased() }
/// Importo massimo accettato (CHF) in campi e backup: oltre, le statistiche e le somme perdono senso.
let MAX_AMOUNT = 100_000.0
/// Importo valido: finito, non negativo, al massimo MAX_AMOUNT (altrimenti 0 o il massimo).
func sanitizeAmount(_ x: Double) -> Double { x.isFinite ? min(max(x, 0), MAX_AMOUNT) : 0 }
/// Legge un importo scritto a mano: "5,75", "1'234.50", "1.234,50", "1,234.50", "CHF 5,75".
/// Rifiuta (0) testo con lettere o simboli ("1e307", "0x10", "inf"), numeri negativi e importi oltre MAX_AMOUNT.
func parseAmount(_ s: String) -> Double {
    let v = rawAmount(s)
    return v <= MAX_AMOUNT ? v : 0
}
/// Come parseAmount ma senza il tetto (come `rawAmount` del web): serve al lettore di ricevute, che oltre il massimo non deve inventare un altro importo.
func rawAmount(_ s: String) -> Double {
    var t = String(s.unicodeScalars.filter { !CharacterSet.whitespacesAndNewlines.contains($0) }).lowercased()
    t = t.replacingOccurrences(of: "'", with: "").replacingOccurrences(of: "\u{2019}", with: "")
    for p in ["chf", "sfr", "fr.", "fr", "\u{20AC}", "eur"] where t.hasPrefix(p) { t = String(t.dropFirst(p.count)); break }
    for p in ["chf", "sfr", "fr.", "fr", "\u{20AC}", "eur"] where t.hasSuffix(p) { t = String(t.dropLast(p.count)); break }
    guard !t.isEmpty, t.unicodeScalars.allSatisfy({ (u: Unicode.Scalar) -> Bool in (u.value >= 48 && u.value <= 57) || u == "." || u == "," }) else { return 0 }
    let dot = t.lastIndex(of: "."), comma = t.lastIndex(of: ",")
    if let d = dot, let c = comma {
        // c'è sia il punto sia la virgola: l'ultimo è il decimale, l'altro separa le migliaia
        let dec: Character = d > c ? "." : ","
        let thou: Character = d > c ? "," : "."
        t = t.filter { $0 != thou }
        t = t.replacingOccurrences(of: String(dec), with: ".")
    } else if let sep = dot ?? comma {
        let ch = t[sep]
        let parts = t.split(separator: ch, omittingEmptySubsequences: false)
        let multiple = parts.count > 2
        // "1.200" o "1,200": gruppo di 3 cifre dopo un solo separatore e parte intera di 1-3 cifre diversa da 0 = migliaia
        let thousands = multiple || (parts.count == 2 && parts[1].count == 3 && (1...3).contains(parts[0].count) && parts[0] != "0")
        if thousands { t = t.filter { $0 != ch } } else { t = t.replacingOccurrences(of: String(ch), with: ".") }
    }
    guard let v = Double(t), v.isFinite, v >= 0 else { return 0 }
    return v
}
func amountText(_ v: Double) -> String { v > 0 ? String(format: "%.2f", v) : "" }

private let isoFrac: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
private let utcCal: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(secondsFromGMT: 0)!; return c }()
private let isoRegex = try! NSRegularExpression(pattern: #"^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?\s*(Z|z|[+-]\d{2}(?::?\d{2})?)?$"#)
func isoString(_ d: Date) -> String { isoFrac.string(from: d) }
/// Giorno AAAA-MM-GG (calendario gregoriano, senza fuso orario).
func isoDayParts(_ s: String?) -> (y: Int, m: Int, d: Int)? {
    guard let s, s.utf8.count == 10, let m = isoRegex.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)), m.range(at: 4).location == NSNotFound else { return nil }
    let ns = s as NSString
    guard let y = Int(ns.substring(with: m.range(at: 1))), let mo = Int(ns.substring(with: m.range(at: 2))), let d = Int(ns.substring(with: m.range(at: 3))) else { return nil }
    guard (1...12).contains(mo), d >= 1, d <= daysInMonth(y, mo) else { return nil }
    return (y, mo, d)
}
private func daysInMonth(_ y: Int, _ m: Int) -> Int {
    let leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
}
/// "AAAA-MM-GG" del giorno locale di `d`.
func dayOnly(_ d: Date) -> String { String(format: "%04d-%02d-%02d", d.y, d.mo + 1, d.d) }
/// Legge le date che arrivano da web, Android e altre app: con o senza decimali di secondo (anche microsecondi),
/// con `Z` o scarto d'ora (+02:00, +0200, +02), senza fuso (ora locale, come `new Date("2026-06-01T09:30")` del web)
/// e il solo giorno AAAA-MM-GG (mezzanotte locale). Date impossibili (30 febbraio, ora 25) danno nil.
func parseISO(_ s: String?) -> Date? {
    guard let s else { return nil }
    let t = s.jsTrimmed
    guard !t.isEmpty, let m = isoRegex.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) else { return nil }
    let ns = t as NSString
    func g(_ i: Int) -> String? { m.range(at: i).location == NSNotFound ? nil : ns.substring(with: m.range(at: i)) }
    guard let y = g(1).flatMap({ Int($0) }), let mo = g(2).flatMap({ Int($0) }), let d = g(3).flatMap({ Int($0) }) else { return nil }
    guard (1...12).contains(mo), d >= 1, d <= daysInMonth(y, mo) else { return nil }
    let hh = g(4).flatMap { Int($0) } ?? 0, mi = g(5).flatMap { Int($0) } ?? 0, ss = g(6).flatMap { Int($0) } ?? 0
    guard hh <= 23, mi <= 59, ss <= 59 else { return nil }
    let frac: Double = g(7).flatMap { Double("0." + $0) } ?? 0
    var c = DateComponents(); c.year = y; c.month = mo; c.day = d; c.hour = hh; c.minute = mi; c.second = ss
    var base: Date?
    if let z = g(8) {
        var off = 0
        if z.uppercased() != "Z" {
            let digits = z.dropFirst().filter { $0 != ":" }
            let oh = Int(digits.prefix(2)) ?? 0, om = digits.count > 2 ? (Int(digits.dropFirst(2)) ?? 0) : 0
            guard oh <= 23, om <= 59 else { return nil }
            off = (oh * 3600 + om * 60) * (z.hasPrefix("-") ? -1 : 1)
        }
        base = utcCal.date(from: c).map { $0.addingTimeInterval(-Double(off)) }
    } else {
        base = cal.date(from: c)
    }
    return base.map { $0.addingTimeInterval(frac) }
}
/// Data letta dal testo; se manca o non è valida vale "adesso" (mai il 1970).
func dateOf(_ s: String?) -> Date { parseISO(s) ?? Date() }
/// Giorno di calendario salvato a mezzogiorno locale: cambiando fuso orario resta lo stesso giorno.
func dayISO(_ d: Date) -> String { isoString(D(d.y, d.mo, d.d, 12)) }
/// Il testo se è una data leggibile, altrimenti `fallback`.
func validISO(_ s: String?, _ fallback: String) -> String { (s != nil && parseISO(s) != nil) ? s! : fallback }

/// Animazione che rispetta "Riduci movimento": con l'opzione attiva il cambio è immediato.
func withMotion<R>(_ animation: Animation? = .default, _ body: () throws -> R) rethrows -> R {
    try withAnimation(UIAccessibility.isReduceMotionEnabled ? nil : animation, body)
}

/// Cifre di un numero di telefono (senza il "(0)" facoltativo dei numeri svizzeri).
func phoneDigits(_ phone: String) -> String {
    let t = phone.jsTrimmed.replacingOccurrences(of: "(0)", with: "")
    return String(String.UnicodeScalarView(t.unicodeScalars.filter { (u: Unicode.Scalar) -> Bool in u.value >= 48 && u.value <= 57 }))
}
/// Massimo di cifre di un numero (E.164): oltre non è un numero telefonico.
let MAX_PHONE_DIGITS = 15
/// Vuoto o con al massimo 15 cifre (come la versione web).
func phoneIsValid(_ phone: String) -> Bool { phoneDigits(phone).count <= MAX_PHONE_DIGITS }

/// Numero in formato internazionale per WhatsApp/SMS (svizzero se inizia con 0). Stessa regola della versione web;
/// più di 15 cifre non è un numero valido (risposta vuota).
func intlDigits(_ phone: String) -> String {
    let t = phone.jsTrimmed.replacingOccurrences(of: "(0)", with: "")
    let d = phoneDigits(phone)
    let r: String
    if t.hasPrefix("+") { r = d }
    else if d.hasPrefix("00") { r = String(d.dropFirst(2)) }
    else if d.hasPrefix("0") { r = "41" + String(d.dropFirst()) }
    else { r = d.count >= 11 ? d : "" }
    return r.count >= 8 && r.count <= MAX_PHONE_DIGITS ? r : ""
}
/// "3 gen": giorno e mese abbreviato, senza giorno della settimana.
func fmtDM(_ d: Date, lang l: AppLang) -> String { "\(dayNum(d, l)) \(monthsShort(l)[d.mo])" }
func fmtDM(_ d: Date) -> String { fmtDM(d, lang: .current) }
