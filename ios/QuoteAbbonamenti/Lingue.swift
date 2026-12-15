import Foundation

// Lingue dell'app (logica e schermate): italiano (base), English, Deutsch, Français, Español.
// Le stesse regole della versione web (index.html: pickLang, T, Tn, CAL). Ogni testo visibile passa da T("frase italiana", valori…) o Tn(n, "singolare", "plurale", valori…):
// la chiave è la frase italiana con {0}, {1}…, e in italiano T la restituisce com'è. Niente catalogo di Xcode.
// I testi stanno in LingueTesti.swift, GENERATO da lingue/ios-logica.js a partire da lingue/<lingua>.json (frasi del web), lingue/ios-<lingua>.json (frasi solo dell'iPhone) e dalla tabella CAL di index.html.

enum AppLang: String, CaseIterable {
    case it, en, de, fr, es

    /// Lingua scelta apposta (solo per le prove): se c'è vale più della lingua del telefono.
    static var forced: AppLang? = nil

    /// Lingua dell'app: quella del telefono (primo prefisso previsto, altrimenti English).
    /// Dentro le prove (XCTest) vale l'italiano, come prima delle lingue, a meno che `forced` non dica altro:
    /// il simulatore di solito è in inglese e le prove storiche si aspettano i testi italiani.
    static var current: AppLang {
        if let f = forced { return f }
        if runningTests { return .it }
        return pickLang(Locale.preferredLanguages)
    }

    /// Locale dei selettori di data e ora di sistema (DatePicker), nella lingua dell'app: it → it_CH, de → de_CH, fr → fr_CH, es → es_ES,
    /// en → en_CH (inglese della Svizzera, come le altre lingue del paese) se il telefono lo conosce, altrimenti en_GB.
    /// Solo i controlli di sistema usano il Locale: i testi delle date dell'app vengono dalle tabelle CAL (calL, fmtDate…).
    var locale: Locale {
        switch self {
        case .it: return Locale(identifier: "it_CH")
        case .en: return Locale(identifier: Locale.availableIdentifiers.contains("en_CH") ? "en_CH" : "en_GB")
        case .de: return Locale(identifier: "de_CH")
        case .fr: return Locale(identifier: "fr_CH")
        case .es: return Locale(identifier: "es_ES")
        }
    }

    private static let runningTests: Bool =
        ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
        || ProcessInfo.processInfo.environment["XCTestBundlePath"] != nil
        || NSClassFromString("XCTestCase") != nil
}

/// Lingua da usare per l'elenco delle lingue preferite del telefono: la prima il cui prefisso (prima di "-" o "_") è previsto
/// (it, en, de, fr, es: "de-AT" → de, "it-CH" → it, "en-US" → en); se nessuna è prevista o l'elenco è vuoto, English.
func pickLang(_ preferred: [String]) -> AppLang {
    for p in preferred {
        let code = p.split(whereSeparator: { $0 == "-" || $0 == "_" }).first.map { String($0).lowercased() } ?? ""
        if let l = AppLang(rawValue: code) { return l }
    }
    return .en
}

/// Mesi, giorni e segni delle date di una lingua (dati: non sono testi traducibili). `dot`: punto dopo il giorno ("19." in tedesco);
/// `sep`: virgola dopo il giorno della settimana nella data lunga; `di`: "de " (spagnolo) prima del mese e dell'anno.
struct CalLingua {
    let m: [String]      // 12 mesi
    let ms: [String]     // 12 mesi in breve
    let wd: [String]     // 7 giorni in breve, da domenica
    let wdl: [String]    // 7 giorni lunghi, da domenica
    let dot: String
    let sep: String
    let di: String
}

/// Sostituisce {0}, {1}… con i valori (una sola passata: un valore che contiene "{1}" non viene sostituito di nuovo).
/// Un segnaposto senza valore resta com'è; senza valori il testo non cambia (come `fillT` del web).
func fillT(_ t: String, _ v: [Any]) -> String {
    if v.isEmpty { return t }
    let chars = Array(t)
    var out = "", i = 0
    while i < chars.count {
        if chars[i] == "{" {
            var j = i + 1, num = ""
            while j < chars.count, chars[j].isASCII, chars[j].isNumber { num.append(chars[j]); j += 1 }
            if !num.isEmpty, j < chars.count, chars[j] == "}", let k = Int(num), k < v.count {
                out += "\(v[k])"
                i = j + 1
                continue
            }
        }
        out.append(chars[i])
        i += 1
    }
    return out
}

/// Il testo italiano `key` nella lingua: se la lingua è l'italiano o manca la traduzione resta il testo italiano.
func trad(_ key: String, _ lang: AppLang) -> String {
    if lang == .it { return key }
    if let t = LINGUE_TESTI[lang.rawValue]?[key], !t.isEmpty { return t }
    return key
}

/// Traduce un testo italiano (la chiave) e sostituisce {0}, {1}… con `args`.
func T(_ key: String, lang: AppLang = .current, _ args: Any...) -> String {
    fillT(trad(key, lang), args)
}

/// Plurale: n == 1 usa `one`, altrimenti `many`; {0} = n, {1}… = i valori dopo. In francese anche 0 è singolare,
/// ma solo se `one` ha {0} (un singolare senza {0}, come "1 promemoria", direbbe "1" davanti a 0).
func Tn(_ n: Int, _ one: String, _ many: String, lang: AppLang = .current, _ args: Any...) -> String {
    let useOne = n == 1 || (lang == .fr && n == 0 && one.contains("{0}"))
    var values: [Any] = [n]
    values.append(contentsOf: args)
    return fillT(trad(useOne ? one : many, lang), values)
}

/// Come T, ma dove l'italiano dell'iPhone ha sempre detto una cosa diversa da quella del web (notifiche senza nomi): in italiano resta
/// `it` (invariato), nelle altre lingue vale la chiave `web`, tradotta come sul web. `it` e `web` usano gli stessi segnaposto.
func Tx(_ it: String, web: String, lang: AppLang = .current, _ args: Any...) -> String {
    lang == .it ? fillT(it, args) : fillT(trad(web, lang), args)
}
