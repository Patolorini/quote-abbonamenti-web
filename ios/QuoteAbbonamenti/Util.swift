import Foundation

// Date sul calendario gregoriano, mesi da 0 a 11 come nella versione web.

let MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]
let WD = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"]
let WDL = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"]
let PER: [Int: String] = [1: "al mese", 3: "al trimestre", 6: "al semestre", 12: "all'anno"]
let COST: [Int: String] = [1: "Costo mensile", 3: "Costo trimestrale", 6: "Costo semestrale", 12: "Costo annuale"]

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
func fmtShort(_ d: Date) -> String { "\(WD[d.wd]) \(d.d) \(MONTHS[d.mo].prefix(3))" }
func fmtDate(_ d: Date) -> String { "\(WDL[d.wd]) \(d.d) \(MONTHS[d.mo]) \(d.y)" }
func withYear(_ d: Date) -> String { "\(fmtShort(d)) \(d.y)" }
func daysBetween(_ a: Date, _ b: Date) -> Int { cal.dateComponents([.day], from: startOfDay(a), to: startOfDay(b)).day ?? 0 }

func round2(_ x: Double) -> Double { (x * 100).rounded() / 100 }
func rappen(_ x: Double) -> Double { (x * 20).rounded() / 20 }
func chf(_ n: Double) -> String { "CHF " + String(format: "%.2f", round2(n)) }
func personKey(_ n: String) -> String { n.trimmingCharacters(in: .whitespaces).lowercased() }
/// Importo massimo accettato (CHF) in campi e backup: oltre, le statistiche e le somme perdono senso.
let MAX_AMOUNT = 100_000.0
/// Importo valido: finito, non negativo, al massimo MAX_AMOUNT (altrimenti 0 o il massimo).
func sanitizeAmount(_ x: Double) -> Double { x.isFinite ? min(max(x, 0), MAX_AMOUNT) : 0 }
/// Legge un importo scritto a mano: "5,75", "1'234.50", "1.234,50", "1,234.50", "CHF 5,75".
/// Rifiuta (0) testo con lettere o simboli ("1e307", "0x10", "inf"), numeri negativi e importi oltre MAX_AMOUNT.
func parseAmount(_ s: String) -> Double {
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
    guard let v = Double(t), v.isFinite, v >= 0, v <= MAX_AMOUNT else { return 0 }
    return v
}
func amountText(_ v: Double) -> String { v > 0 ? String(format: "%.2f", v) : "" }

private let isoFrac: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
private let isoPlain: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime]; return f }()
private let isoDay: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withFullDate]; f.timeZone = TimeZone.current; return f }()
func isoString(_ d: Date) -> String { isoFrac.string(from: d) }
func parseISO(_ s: String?) -> Date? {
    guard let s, !s.isEmpty else { return nil }
    return isoFrac.date(from: s) ?? isoPlain.date(from: s) ?? isoDay.date(from: s)
}
/// Data letta dal testo; se manca o non è valida vale "adesso" (mai il 1970).
func dateOf(_ s: String?) -> Date { parseISO(s) ?? Date() }
/// Giorno di calendario salvato a mezzogiorno locale: cambiando fuso orario resta lo stesso giorno.
func dayISO(_ d: Date) -> String { isoString(D(d.y, d.mo, d.d, 12)) }
/// Il testo se è una data leggibile, altrimenti `fallback`.
func validISO(_ s: String?, _ fallback: String) -> String { (s != nil && parseISO(s) != nil) ? s! : fallback }

/// Numero in formato internazionale per WhatsApp/SMS (svizzero se inizia con 0). Stessa regola della versione web.
func intlDigits(_ phone: String) -> String {
    let t = phone.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "(0)", with: "")
    let d = String(String.UnicodeScalarView(t.unicodeScalars.filter { (u: Unicode.Scalar) -> Bool in u.value >= 48 && u.value <= 57 }))
    let r: String
    if t.hasPrefix("+") { r = d }
    else if d.hasPrefix("00") { r = String(d.dropFirst(2)) }
    else if d.hasPrefix("0") { r = "41" + String(d.dropFirst()) }
    else { r = d.count >= 11 ? d : "" }
    return r.count >= 8 ? r : ""
}
/// "3 gen": giorno e mese abbreviato, senza giorno della settimana.
func fmtDM(_ d: Date) -> String { "\(d.d) \(MONTHS[d.mo].prefix(3))" }
