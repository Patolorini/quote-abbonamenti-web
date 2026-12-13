import XCTest
@testable import QuoteAbbonamenti

/// Test di collaudo (agenti/11-prove-ios.md).
///
/// Due tipi di test:
/// - normali: descrivono il comportamento attuale che deve restare vero (regressioni, compatibilità con il web);
/// - `knownBug(...)`: descrivono un comportamento CORRETTO che oggi NON è rispettato. Sono in "fallimento atteso"
///   non rigoroso: la CI resta verde adesso e, quando il bug viene corretto, il test passa da solo senza modifiche.
///   Per vedere i bug come rossi basta mettere `strict = true` qui sotto.
final class AuditTests: XCTestCase {
    private let strict = false

    private func knownBug(_ why: String, _ body: () -> Void) {
        let o = XCTExpectedFailure.Options()
        o.isStrict = strict
        XCTExpectFailure(why, options: o, failingBlock: body)
    }

    private func decode(_ json: String) throws -> AppData {
        try JSONDecoder().decode(AppData.self, from: Data(json.utf8))
    }
    private func encodeObject(_ d: AppData) throws -> NSDictionary {
        let data = try JSONEncoder().encode(d)
        return try JSONSerialization.jsonObject(with: data) as! NSDictionary
    }
    private func ymd(_ d: Date?) -> String {
        guard let d else { return "nil" }
        return "\(d.y)-\(d.mo + 1)-\(d.d) \(d.hh):\(d.mi)"
    }
    private func matches(_ s: String, _ pattern: String) -> Bool { s.range(of: pattern, options: .regularExpression) != nil }
    private func rem(_ edit: (inout Reminder) -> Void = { _ in }) -> Reminder {
        var r = Reminder(); r.id = "r"; r.day = 31; r.h = 9; r.m = 0; r.start = isoString(D(2026, 0, 1)); edit(&r); return r
    }

    // MARK: compatibilità con il backup del web

    /// Backup "completo" come lo esporta il web (JSON.stringify di S dopo sanitize): tutti i campi, accenti e emoji.
    /// Dopo decodifica + codifica su iPhone, abbonamenti, pagamenti, promemoria e contatti devono essere IDENTICI.
    func testWebFullBackupRoundTripsIdentically() throws {
        let web = """
        {"v":1,"exportedAt":"2026-07-10T08:15:30.123Z",
        "subs":[{"id":"k1abc","name":"Disney+","cat":"video","total":12.9,"cycle":12,"renewal":3,"split":"unica",
          "members":[{"name":"Luca","share":6.45},{"name":"Zoë 🎬","share":3.2}],
          "history":[{"from":"0000-01","total":11.9,"members":[{"name":"Luca","share":5.95}]},{"from":"2026-03","total":12.9,"members":[{"name":"Luca","share":6.45}]}],
          "createdAt":"2025-11-01T00:00:00.000Z","billingDay":15,"renewalAlert":true,"alertDays":7,"notice":30,"trialEnd":"2026-08-15T22:00:00.000Z"}],
        "payments":{"2026-03":{"k1abc|luca":{"on":"2026-03-04T09:00:00.000Z","amount":6.45}}},
        "reminders":[{"id":"r9","day":0,"h":18,"m":30,"we":"prima","rep":"mese","onceY":2026,"onceM":6,"endMode":"data","endCount":12,
          "endDate":"2027-07-10T00:00:00.000Z","start":"2026-07-10T08:00:00.000Z","label":"Disney","all":false,"subs":["k1abc"],"on":true}],
        "contacts":{"luca":"+41 79 123 45 67","zoë 🎬":"079 000 00 00"},
        "settings":{"theme":"sakura","accent":"#D6487E","back":"caldo","mode":"scuro","twint":"079 123 45 67","sign":"Anna","fu":14,"tutorialSeen":true,"webNoteSeen":true}}
        """
        let d = try decode(web)
        let a = try JSONSerialization.jsonObject(with: Data(web.utf8)) as! NSDictionary
        let b = try encodeObject(d)
        for key in ["subs", "payments", "reminders", "contacts"] {
            XCTAssertEqual(a[key] as? NSObject, b[key] as? NSObject, "campo \(key) cambiato dopo importazione + esportazione")
        }
        let sa = a["settings"] as! NSDictionary, sb = b["settings"] as! NSDictionary
        for key in ["theme", "accent", "back", "mode", "twint", "sign", "fu", "tutorialSeen", "webNoteSeen"] {
            XCTAssertEqual(sa[key] as? NSObject, sb[key] as? NSObject, "impostazione \(key)")
        }
    }

    /// Campi opzionali a null (come li scrive il web): trialEnd, endDate.
    func testWebNullsDecodeAsNil() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"X","trialEnd":null}],"reminders":[{"id":"r","endDate":null,"label":null}],"settings":{"lastBackup":null,"lockMode":null}}"#)
        XCTAssertNil(d.subs[0].trialEnd)
        XCTAssertNil(d.reminders[0].endDate)
        XCTAssertEqual(d.reminders[0].label, "")
        XCTAssertNil(d.settings.lastBackup)
    }

    func testEveryWebThemeIsKnown() throws {
        for t in ["predefinito", "mare", "sakura", "stelle", "aurora", "autunno", "neve"] {
            let d = try decode(#"{"v":1,"subs":[],"settings":{"theme":"\#(t)"}}"#)
            XCTAssertEqual(d.settings.theme, t, "tema \(t) del web non riconosciuto")
            XCTAssertNotNil(THEMES[t])
        }
        XCTAssertEqual(try decode(#"{"v":1,"subs":[],"settings":{"theme":"hacker"}}"#).settings.theme, "predefinito")
        XCTAssertEqual(try decode(#"{"v":1,"subs":[],"settings":{"theme":"__proto__"}}"#).settings.theme, "predefinito")
    }

    func testLegacyThemesMigrateLikeWeb() throws {
        let table: [(String, String, String)] = [("classico", "#007AFF", "neutro"), ("alpino", "#0F8A7A", "tinta"), ("lago", "#1D5FD1", "tinta"),
                                                 ("tramonto", "#D2522A", "tinta"), ("bosco", "#2F6B3A", "tinta"), ("notte", "#8E5BD8", "neutro")]
        for (old, accent, back) in table {
            let s = try decode(##"{"v":1,"subs":[],"settings":{"theme":"\##(old)","accent":"#000000","back":"caldo"}}"##).settings
            XCTAssertEqual(s.theme, "predefinito", old)
            XCTAssertEqual(s.accent, accent, old)
            XCTAssertEqual(s.back, back, old)
            XCTAssertEqual(s.mode, old == "notte" ? "scuro" : "chiaro", old)
        }
    }

    /// sanitize() del web: ![0,3,5,7,14].includes(fu) → 5.
    func testFollowUpDaysLikeWeb() throws {
        for (input, expected) in [(0, 0), (3, 3), (4, 5), (5, 5), (7, 7), (14, 14), (15, 5), (-1, 5)] {
            XCTAssertEqual(try decode(#"{"v":1,"subs":[],"settings":{"fu":\#(input)}}"#).settings.fu, expected, "fu=\(input)")
        }
    }

    /// sanitize() del web: accent deve essere #rrggbb, back deve essere tinta/neutro/caldo, altrimenti torna il predefinito.
    func testAccentAndBackValidatedLikeWeb() throws {
        let ok = try decode(##"{"v":1,"subs":[],"settings":{"accent":"#aBc123","back":"neutro"}}"##).settings
        XCTAssertEqual(ok.accent.lowercased(), "#abc123")
        XCTAssertEqual(ok.back, "neutro")
        let bad = try decode(#"{"v":1,"subs":[],"settings":{"accent":"rosso","back":"viola"}}"#).settings
        knownBug("l'accento non valido non viene scartato (il web lo riporta a #0F8A7A); il colore finisce nero") {
            XCTAssertEqual(bad.accent, "#0F8A7A")
        }
        knownBug("lo sfondo sconosciuto non viene riportato a 'tinta' come fa il web") {
            XCTAssertEqual(bad.back, "tinta")
        }
        let short = try decode(##"{"v":1,"subs":[],"settings":{"accent":"#fff"}}"##).settings
        knownBug("'#fff' (3 cifre) non è accettato dal web ma qui diventa un colore sbagliato (#000FFF)") {
            XCTAssertEqual(short.accent, "#0F8A7A")
        }
    }

    /// Il blocco non va nel backup (web: withoutLock cancella le chiavi) e, importando, restano quelli del telefono.
    func testExportOmitsLockAndImportKeepsPhoneLock() throws {
        var cur = AppData()
        cur.settings.lock = true; cur.settings.lockMode = "pin"; cur.settings.pinHash = "deadbeefdeadbeef"
        cur.settings.pinSalt = "SaltSegreto=="; cur.settings.webauthnId = "credenziale"; cur.settings.lockDelay = 300
        var out = cur; out.settings = out.settings.withoutLock()
        let enc = JSONEncoder()
        let json = String(decoding: try enc.encode(out), as: UTF8.self)
        for secret in ["deadbeefdeadbeef", "SaltSegreto==", "credenziale"] { XCTAssertFalse(json.contains(secret), "\(secret) finito nel backup") }
        let st = try encodeObject(out)["settings"] as! NSDictionary
        XCTAssertEqual(st["lock"] as? Bool, false)
        XCTAssertEqual(st["lockMode"] as? String, "nessuno")
        XCTAssertEqual(st["lockDelay"] as? Int, 0)
        // l'originale non è stato toccato
        XCTAssertEqual(cur.settings.pinHash, "deadbeefdeadbeef")

        // Backup vecchio del web che contiene ancora il blocco (lock:true, lockMode:null): su iPhone non deve attivarlo.
        var incoming = try decode(#"{"v":1,"subs":[],"settings":{"lock":true,"lockMode":null,"pinHash":"evil","pinSalt":"x","webauthnId":"w","lockDelay":300}}"#)
        XCTAssertEqual(incoming.settings.lockMode, "bio", "migrate(): lock:true senza modalità diventa 'bio'")
        var phone = AppData()   // telefono senza blocco
        incoming.settings.keepLock(from: phone.settings)
        XCTAssertFalse(incoming.settings.lock)
        XCTAssertEqual(incoming.settings.lockMode, "nessuno")
        XCTAssertEqual(incoming.settings.pinHash, "")
        XCTAssertEqual(incoming.settings.lockDelay, 0)
        // e viceversa: il blocco del telefono sopravvive a un backup senza chiavi di blocco
        var clean = try decode(#"{"v":1,"subs":[],"settings":{"theme":"mare"}}"#)
        phone = cur
        clean.settings.keepLock(from: phone.settings)
        XCTAssertEqual(clean.settings.pinHash, "deadbeefdeadbeef")
        XCTAssertEqual(clean.settings.lockMode, "pin")
        XCTAssertEqual(clean.settings.theme, "mare")
    }

    /// Cosa vede il web quando importa un file scritto da iPhone: formati e chiavi che sanitize()/il resto del web si aspettano.
    func testIPhoneExportMatchesWebExpectations() throws {
        var d = AppData()
        var s = Sub(id: "s1", name: "Netflix"); s.total = 20.9; s.createdAt = isoString(D(2026, 5, 1))
        s.members = [Member(name: "Marco", share: 10.45)]; s.trialEnd = isoString(D(2026, 7, 1))
        d.subs = [s]
        d.setPaid(2026, 6, "s1", "marco", 10.45, true, at: D(2026, 6, 4, 9))
        var r = Reminder(); r.id = "r1"; r.endMode = "data"; r.endDate = isoString(D(2027, 0, 1))
        d.reminders = [r]
        d.contacts = ["marco": "079 111 22 33"]
        d.exportedAt = isoString(Date())
        d.settings = d.settings.withoutLock()
        let o = try encodeObject(d)
        XCTAssertEqual(o["v"] as? Int, 1)
        let iso = #"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$"#
        XCTAssertTrue(matches(o["exportedAt"] as! String, iso))
        let sub = (o["subs"] as! [NSDictionary])[0]
        XCTAssertTrue(matches(sub["createdAt"] as! String, iso))
        XCTAssertTrue(matches(sub["trialEnd"] as! String, iso))
        for k in ["id", "name", "cat", "total", "cycle", "renewal", "split", "members", "history", "createdAt", "billingDay", "renewalAlert", "alertDays", "notice"] {
            XCTAssertNotNil(sub[k], "campo \(k) mancante nel backup")
        }
        let rem = (o["reminders"] as! [NSDictionary])[0]
        for k in ["id", "day", "h", "m", "we", "rep", "onceY", "onceM", "endMode", "endCount", "endDate", "start", "label", "all", "subs", "on"] {
            XCTAssertNotNil(rem[k], "campo \(k) mancante nel promemoria")
        }
        XCTAssertTrue(matches(rem["start"] as! String, iso))
        let pay = o["payments"] as! NSDictionary
        for (mk, items) in pay {
            XCTAssertTrue(matches(mk as! String, #"^\d{4}-\d{2}$"#))
            for (k, p) in items as! NSDictionary {
                XCTAssertTrue((k as! String).contains("|"), "il web scarta le voci senza '|'")
                XCTAssertTrue(matches((p as! NSDictionary)["on"] as! String, iso))
            }
        }
        let st = o["settings"] as! NSDictionary
        XCTAssertTrue(matches(st["accent"] as! String, #"^#[0-9A-Fa-f]{6}$"#))
        XCTAssertTrue(["chiaro", "scuro"].contains(st["mode"] as! String))
        XCTAssertNotNil(THEMES[st["theme"] as! String])
    }

    func testBackupWithoutSubsOrWrongVersionIsNotAccepted() throws {
        XCTAssertThrowsError(try decode(#"{"v":1}"#), "il web rifiuta un backup senza subs")
        XCTAssertThrowsError(try decode(#"{"v":1,"subs":"no"}"#))
        XCTAssertEqual(try decode(#"{"v":2,"subs":[]}"#).v, 2, "l'import in SettingsView controlla j.v == 1")
        // chiavi sconosciute (versioni future / altre piattaforme) ignorate
        XCTAssertNoThrow(try decode(#"{"v":1,"subs":[],"futuro":{"a":1},"settings":{"nuova":true}}"#))
    }

    func testRangeBoundariesAcceptedByWebAreAcceptedHere() throws {
        let d = try decode("""
        {"v":1,"subs":[{"id":"a","name":"A","cycle":12,"renewal":12,"billingDay":31,"alertDays":365,"notice":365},{"id":"b","name":"B","cycle":3,"renewal":1,"billingDay":0}],
         "reminders":[{"id":"r","day":0,"h":23,"m":59,"onceY":2200,"onceM":11,"endCount":120},{"id":"q","day":31,"h":0,"m":0,"onceY":1970,"onceM":0,"endCount":1}]}
        """)
        XCTAssertEqual(d.subs[0].cycle, 12); XCTAssertEqual(d.subs[0].renewal, 12); XCTAssertEqual(d.subs[0].billingDay, 31)
        XCTAssertEqual(d.subs[1].cycle, 3)
        XCTAssertEqual(d.reminders[0].day, 0); XCTAssertEqual(d.reminders[0].h, 23); XCTAssertEqual(d.reminders[0].m, 59)
        XCTAssertEqual(d.reminders[0].onceY, 2200); XCTAssertEqual(d.reminders[0].onceM, 11); XCTAssertEqual(d.reminders[0].endCount, 120)
        XCTAssertEqual(d.reminders[1].onceY, 1970); XCTAssertEqual(d.reminders[1].endCount, 1)
        // limiti sforati come in sanitize(): si torna al valore predefinito
        let bad = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","cycle":2}],"reminders":[{"id":"r","h":24,"m":60,"day":32,"endCount":0}]}"#)
        XCTAssertEqual(bad.subs[0].cycle, 1)
        XCTAssertEqual(bad.reminders[0].h, 9); XCTAssertEqual(bad.reminders[0].m, 0); XCTAssertEqual(bad.reminders[0].day, 1); XCTAssertEqual(bad.reminders[0].endCount, 12)
    }

    // MARK: date ISO (web, Android, altri)

    func testISOFormatsFromOtherPlatforms() {
        let ref = parseISO("2026-06-01T00:00:00.000Z")
        XCTAssertNotNil(ref)
        XCTAssertEqual(parseISO("2026-06-01T00:00:00Z"), ref)                // Android (Instant.toString) senza millisecondi
        XCTAssertEqual(parseISO("2026-06-01T02:00:00+02:00"), ref)           // con offset
        let back = parseISO(isoString(Date()))
        XCTAssertNotNil(back)
        knownBug("microsecondi (Instant.now().toString() di Java) non letti: la data diventa 1970") {
            XCTAssertNotNil(parseISO("2026-06-01T00:00:00.123456Z"))
        }
        knownBug("data senza fuso (new Date('2026-06-01T09:30') nel web la legge come locale) non letta") {
            XCTAssertNotNil(parseISO("2026-06-01T09:30"))
            XCTAssertNotNil(parseISO("2026-06-01T09:30:00"))
        }
    }

    // MARK: robustezza all'importazione rispetto a sanitize() del web (bug noti)

    func testSubWithoutIdIsImportedLikeWeb() {
        let d = try? decode(#"{"v":1,"subs":[{"name":"Senza id","total":10,"members":[{"name":"A","share":5}]}]}"#)
        knownBug("web: `if (!s.id) s.id = uid()`; qui un solo abbonamento senza id fa fallire TUTTO l'import ('non è un backup')") {
            XCTAssertNotNil(d)
            XCTAssertEqual(d?.subs.count, 1)
            XCTAssertFalse(d?.subs.first?.id.isEmpty ?? true)
        }
    }

    func testMembersWithLooseTypesKeptLikeWeb() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"X","total":10,"members":[{"name":"A","share":"5.75"},{"name":"B"},{"name":"C","share":2}]}]}"#)
        knownBug("web: share = +x.share || 0 per ogni persona; qui UNA persona malformata azzera la lista di tutti i partecipanti") {
            XCTAssertEqual(d.subs[0].members.map(\.name), ["A", "B", "C"])
            XCTAssertEqual(d.subs[0].members.last?.share, 2)
        }
    }

    func testOneBadPaymentDoesNotWipeAllPayments() throws {
        let d = try decode(#"{"v":1,"subs":[],"payments":{"2026-07":{"a|marco":{"amount":5},"a|luca":{"on":"2026-07-01T00:00:00.000Z","amount":3}},"2026-06":{"a|luca":{"on":"2026-06-01T00:00:00.000Z","amount":3}}}}"#)
        knownBug("web: un pagamento senza 'on' riceve una data di default; qui un solo pagamento malformato fa sparire TUTTA la cronologia dei pagamenti") {
            XCTAssertEqual(d.payments["2026-06"]?["a|luca"]?.amount, 3)
            XCTAssertEqual(d.payments["2026-07"]?["a|luca"]?.amount, 3)
        }
    }

    func testMissingCreatedAtDoesNotCreateFiveYearsOfArrears() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"s","name":"Net","total":20,"members":[{"name":"Luca","share":10}]}]}"#)
        XCTAssertEqual(d.subs.count, 1)
        knownBug("createdAt mancante/non valido: il web usa l'inizio del mese corrente, qui 1970 → 5 anni di 'arretrati' inventati") {
            XCTAssertGreaterThan(dateOf(d.subs[0].createdAt).timeIntervalSince1970, 86_400 * 365)
            XCTAssertNil(d.arrearsBefore(now().y, now().mo)["luca"])
        }
    }

    func testInvalidReminderStartStillFires() throws {
        let d = try decode(#"{"v":1,"subs":[],"reminders":[{"id":"r","day":5,"rep":"mese","start":"non-una-data"}]}"#)
        XCTAssertEqual(d.reminders.count, 1)
        knownBug("start non valido: il web lo sostituisce con ora; qui diventa 1970 e il promemoria non suona mai (la sequenza si ferma a 240 mesi dal 1970)") {
            XCTAssertFalse(nextOcc(d.reminders[0], 1).isEmpty)
        }
    }

    func testUnknownCategoryFallsBackToAltro() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"X","cat":"boh"}]}"#)
        knownBug("web: `if (!hasOwn(CATS, s.cat)) s.cat = 'altro'`") { XCTAssertEqual(d.subs[0].cat, "altro") }
    }

    func testDuplicateMemberNamesGiveUniqueItemIds() throws {
        let d = try decode("""
        {"v":1,"subs":[{"id":"s","name":"Net","total":30,"createdAt":"\(isoString(D(now().y, now().mo - 2, 1)))","members":[{"name":"Marco","share":5},{"name":"marco ","share":5}]}]}
        """)
        let items = d.peopleFor(now().y, now().mo).flatMap(\.items)
        knownBug("due partecipanti con la stessa chiave persona danno due righe con lo stesso id (ForEach duplicato, segna-pagato doppio)") {
            XCTAssertEqual(Set(items.map(\.id)).count, items.count)
        }
    }

    // MARK: importi

    func testParseAmountBasics() {
        XCTAssertEqual(parseAmount("12.5"), 12.5)
        XCTAssertEqual(parseAmount("12,5"), 12.5)
        XCTAssertEqual(parseAmount(" 1'234.50 "), 1234.5)
        XCTAssertEqual(parseAmount("-5"), 0)
        XCTAssertEqual(parseAmount("abc"), 0)
        XCTAssertEqual(parseAmount("inf"), 0)
        XCTAssertEqual(parseAmount("nan"), 0)
        XCTAssertEqual(parseAmount(""), 0)
    }

    func testParseAmountThousandsLikeWeb() {
        knownBug("il web gestisce '1.234,50' e '1,234.50' (migliaia + decimali); qui diventano 0 in silenzio") {
            XCTAssertEqual(parseAmount("1.234,50"), 1234.5)
            XCTAssertEqual(parseAmount("1,234.50"), 1234.5)
        }
    }

    func testParseAmountRejectsAbsurdValues() {
        knownBug("'1e307' passa isFinite ma round2() lo manda a infinito: poi il JSON non si può più scrivere") {
            XCTAssertTrue(round2(parseAmount("1e307")).isFinite)
        }
        knownBug("'0x10' è letto come 16 (Double() accetta gli esadecimali)") {
            XCTAssertEqual(parseAmount("0x10"), 0)
        }
    }

    func testCHFRounding() {
        XCTAssertEqual(chf(0.1 + 0.2), "CHF 0.30")
        XCTAssertEqual(chf(1234.5), "CHF 1234.50")
        XCTAssertEqual(chf(0), "CHF 0.00")
        XCTAssertEqual(rappen(0.025), 0.05)
        XCTAssertEqual(rappen(0.02), 0.0)
        XCTAssertEqual(rappen(99.99), 100.0)
    }

    /// Su un ciclo completo la somma delle rate deve dare esattamente la quota (l'ultima corregge l'arrotondamento).
    func testRateSumEqualsShareOverCycle() {
        for share in [2.0, 7.35, 16.5, 33.33, 99.99, 1234.56] {
            for c in [3, 6, 12] {
                for renewal in [1, 5, 12] {
                    var s = Sub(id: "s"); s.cycle = c; s.renewal = renewal; s.split = "rate"
                    let total = (1...12).reduce(0.0) { $0 + dueShare(s, share, $1) }
                    XCTAssertEqual(total, share * Double(12 / c), accuracy: 0.011, "share \(share) ciclo \(c) rinnovo \(renewal)")
                    s.split = "unica"
                    let one = (1...12).reduce(0.0) { $0 + dueShare(s, share, $1) }
                    XCTAssertEqual(one, share * Double(12 / c), accuracy: 0.0001, "unica \(share) ciclo \(c)")
                }
            }
        }
    }

    func testRateNeverNegativeForSmallShares() {
        var s = Sub(id: "s"); s.cycle = 12; s.renewal = 1; s.split = "rate"
        let rates = (1...12).map { dueShare(s, 1.0, $0) }
        knownBug("quota annuale 1.00 in 12 rate: 11 rate da 0.10 = 1.10 → l'ultima rata è -0.10 (stessa logica del web)") {
            XCTAssertGreaterThanOrEqual(rates.min() ?? 0, 0)
        }
    }

    // MARK: date (fine mese, anni bisestili, cambi d'ora)

    func testDateConstructorOverflowLikeJavaScript() {
        XCTAssertEqual(ymd(D(2026, -1, 1)), "2025-12-1 0:0")
        XCTAssertEqual(ymd(D(2026, 12, 1)), "2027-1-1 0:0")
        XCTAssertEqual(ymd(D(2026, 0, 0)), "2025-12-31 0:0")
        XCTAssertEqual(ymd(D(2024, 1, 30)), "2024-3-1 0:0")
        XCTAssertEqual(ymd(D(2026, 24, 1)), "2028-1-1 0:0")
        XCTAssertEqual(ymd(D(2026, -13, 15)), "2024-12-15 0:0")
        XCTAssertEqual([daysIn(2024, 1), daysIn(2026, 1), daysIn(2100, 1), daysIn(2000, 1), daysIn(2026, 11)], [29, 28, 28, 29, 31])
        XCTAssertEqual(mkey(2026, 0), "2026-01")
        XCTAssertEqual(mkey(D(2026, 12, 1).y, D(2026, 12, 1).mo), "2027-01")
    }

    func testChargeDateAtMonthEndAndLeapYear() {
        var s = Sub(id: "s"); s.cycle = 1; s.billingDay = 31
        XCTAssertEqual(ymd(nextCharge(s, from: D(2026, 1, 10))), "2026-2-28 9:0")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2028, 1, 10))), "2028-2-29 9:0")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2026, 3, 1))), "2026-4-30 9:0")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2026, 0, 31, 12))), "2026-1-31 9:0", "oggi stesso conta ancora")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2026, 0, 31, 12).addingTimeInterval(86_400))), "2026-2-28 9:0")
        s.cycle = 12; s.renewal = 2; s.billingDay = 29
        XCTAssertEqual(ymd(nextCharge(s, from: D(2027, 0, 1))), "2027-2-28 9:0")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2028, 0, 1))), "2028-2-29 9:0")
        XCTAssertEqual(ymd(nextCharge(s, from: D(2027, 2, 1))), "2028-2-29 9:0")
        s.cycle = 1; s.billingDay = 0
        XCTAssertNil(nextCharge(s, from: D(2026, 0, 1)), "mensile senza giorno di addebito: nessun rinnovo")
    }

    func testCancelAndAlertDatesCrossMonthAndYear() {
        XCTAssertEqual(ymd(cancelDeadline(D(2026, 2, 1, 9), 0)), "2026-2-28 9:0")
        XCTAssertEqual(ymd(cancelDeadline(D(2027, 0, 1, 9), 0)), "2026-12-31 9:0")
        XCTAssertEqual(ymd(alertDate(D(2026, 2, 5, 9), 30, 3)), "2026-1-31 9:0")
        XCTAssertEqual(ymd(alertDate(D(2028, 2, 1, 9), 0, 0)), "2028-2-29 9:0")
    }

    func testReminderMonthEndLeapAndWeekendAcrossYear() {
        XCTAssertEqual(ymd(occurrence(rem { $0.day = 29 }, 2027, 1)), "2027-2-28 9:0")
        XCTAssertEqual(ymd(occurrence(rem { $0.day = 29 }, 2028, 1)), "2028-2-29 9:0")
        XCTAssertEqual(ymd(occurrence(rem { $0.day = 0 }, 2100, 1)), "2100-2-28 9:0")
        XCTAssertEqual(ymd(occurrence(rem { $0.day = 31 }, 2026, 3)), "2026-4-30 9:0")
        // 31 dicembre 2028 è domenica: "dopo" → lunedì 1 gennaio 2029, ma l'avviso appartiene a dicembre
        let r = rem { $0.we = "dopo" }
        XCTAssertEqual(ymd(occurrence(r, 2028, 11)), "2029-1-1 9:0")
        XCTAssertEqual(ymd(belonging(r, 2028, 11)), "2029-1-1 9:0")
        XCTAssertEqual(ymd(belonging(r, 2029, 0)), "2029-1-31 9:0")
    }

    /// Indipendente dal fuso: a fine marzo il giorno non deve mai slittare, anche con l'ora nel salto dell'ora legale (02:30).
    func testDSTGapKeepsTheDay() {
        let o = occurrence(rem { $0.day = 29; $0.h = 2; $0.m = 30 }, 2026, 2)
        XCTAssertEqual(o.d, 29)
        XCTAssertEqual(o.mo, 2)
        XCTAssertEqual(daysBetween(D(2026, 2, 28, 23), D(2026, 2, 30, 1)), 2)
        XCTAssertEqual(daysBetween(D(2026, 9, 24, 23), D(2026, 9, 26, 1)), 2)   // fine ora legale
    }

    func testEndedReminders() {
        XCTAssertTrue(isEnded(rem { $0.endMode = "data"; $0.endDate = isoString(D(2025, 0, 1)) }), "fine prima dell'inizio: nessuna occorrenza")
        XCTAssertTrue(isEnded(rem { $0.start = isoString(D(2020, 0, 1)); $0.endMode = "dopo"; $0.endCount = 3 }), "3 avvisi dal 2020: già finiti")
        XCTAssertFalse(isEnded(rem { $0.endMode = "mai" }))
    }

    // MARK: persone e messaggi

    func testPersonKeyMatchesWebTrimLowercase() {
        XCTAssertEqual(personKey("  Marco "), "marco")
        knownBug("JS trim() toglie anche a capo e BOM; qui '\\n' resta nella chiave: stessa persona, due chiavi diverse tra web e iPhone") {
            XCTAssertEqual(personKey("Marco\n"), "marco")
            XCTAssertEqual(personKey("\u{FEFF}Marco"), "marco")
            XCTAssertEqual(personKey("MARCO\u{00A0}"), "marco")
        }
    }

    func testPhoneDigitsNeverContainInjection() {
        for p in ["+41791234567&text=ciao#", "079 123 45 67?body=x", "+41 79 123 45 67\n&body=", "0041 (0)79 123 45 67"] {
            let r = intlDigits(p)
            XCTAssertTrue(r.allSatisfy { $0 >= "0" && $0 <= "9" }, "intlDigits(\(p)) = \(r)")
            XCTAssertEqual(r, "41791234567")
        }
        XCTAssertEqual(intlDigits("abc"), "")
        XCTAssertEqual(intlDigits(""), "")
        XCTAssertEqual(intlDigits("+41 7"), "")
    }

    private func sample3() -> AppData {
        var d = AppData()
        var s = Sub(id: "s1", name: "Netflix"); s.total = 40
        s.members = [Member(name: "Anna", share: 15), Member(name: "Luca", share: 10), Member(name: "Zed", share: 5)]
        s.createdAt = isoString(D(now().y, now().mo - 2, 1))
        d.subs = [s]
        return d
    }

    func testNotificationActionsRankedByAmount() {
        var d = sample3()
        let y = now().y, m = now().mo
        var acts = d.notifActions(d.subs, y, m)
        XCTAssertEqual(acts.map { $0.title }, ["Anna ha pagato", "Luca ha pagato", "Hanno pagato tutti"])
        XCTAssertEqual(acts[2].items.count, 3)
        XCTAssertEqual(acts[0].items.first?.m, mkey(y, m))
        XCTAssertEqual(acts[0].items.first?.p, "anna")
        XCTAssertEqual(acts[0].items.first?.a, 15)
        d.setPaid(y, m, "s1", "anna", 15, true)
        d.setPaid(y, m, "s1", "zed", 5, true)
        acts = d.notifActions(d.subs, y, m)
        XCTAssertEqual(acts.map { $0.title }, ["Luca ha pagato"], "chi ha già pagato non compare; con una sola persona non c'è 'tutti'")
        d.setPaid(y, m, "s1", "luca", 10, true)
        XCTAssertTrue(d.notifActions(d.subs, y, m).isEmpty)
    }

    func testMessageForContainsTotalsAndNoCrashOnEmptyNames() {
        var d = sample3()
        d.settings.twint = " 079 123 45 67 "; d.settings.sign = "  "
        let y = now().y, m = now().mo
        let p = d.peopleFor(y, m).first { $0.key == "luca" }!
        let owed = p.items.filter { $0.paid == nil }
        let msg = d.messageFor(p, owed, y, m)
        XCTAssertTrue(msg.contains("• Netflix: CHF 10.00"))
        XCTAssertTrue(msg.contains("Totale: CHF 10.00."))
        XCTAssertTrue(msg.contains("TWINT al 079 123 45 67?"))
        XCTAssertTrue(msg.hasSuffix("Grazie!"), "la firma vuota non aggiunge righe")
        let empty = Person(key: "", name: "")
        _ = d.messageFor(empty, [], y, m)
    }

    func testScheduleIsSortedFutureAndCapped() {
        var d = sample3()
        d.subs[0].billingDay = 5; d.subs[0].renewalAlert = true; d.subs[0].alertDays = 3
        for day in 1...28 {
            var r = Reminder(); r.id = "r\(day)"; r.day = day; r.start = d.subs[0].createdAt
            d.reminders.append(r)
        }
        let plan = d.buildSchedule()
        XCTAssertEqual(plan.count, 60, "limite di 60 notifiche (iOS ne tiene al massimo 64)")
        XCTAssertEqual(plan.map(\.at), plan.map(\.at).sorted())
        XCTAssertTrue(plan.allSatisfy { $0.at > now() })
        XCTAssertTrue(plan.allSatisfy { !$0.title.isEmpty })
    }

    func testRenewalNotificationIsPlannedWithPrice() {
        var d = sample3()
        d.subs[0].billingDay = 5; d.subs[0].renewalAlert = true; d.subs[0].alertDays = 3; d.subs[0].notice = 0
        let plan = d.buildSchedule()
        guard let n = plan.first(where: { $0.title.contains("si rinnova") }) else { return XCTFail("nessun avviso di rinnovo") }
        XCTAssertTrue(n.body.contains("CHF 40.00 al mese"))
        XCTAssertGreaterThan(n.at, now())
        // 1 giorno di preavviso minimo + 3 giorni prima = alle 9:00
        XCTAssertEqual(n.at.hh, 9)
        XCTAssertEqual(n.at.mi, 0)
    }

    func testTrialNotificationUsesAlertDays() {
        var d = AppData()
        var s = Sub(id: "t", name: "Prova"); s.total = 10; s.alertDays = 5
        s.trialEnd = isoString(D(now().y, now().mo, now().d + 20))
        d.subs = [s]
        let plan = d.buildSchedule()
        guard let n = plan.first(where: { $0.title.contains("La prova di Prova finisce") }) else { return XCTFail("nessun avviso di prova") }
        XCTAssertEqual(daysBetween(n.at, D(now().y, now().mo, now().d + 20)), 5)
    }

    // MARK: CSV

    func testCsvNeutralisesFormulasAndKeepsFormat() {
        var d = AppData()
        d.subs = [Sub(id: "s", name: "=HYPERLINK(\"http://x\")")]
        d.payments = ["2026-01": ["s|=cmd": Payment(on: isoString(D(2026, 0, 5, 9)), amount: 5.75),
                                  "s|@evil": Payment(on: isoString(D(2026, 0, 6, 9)), amount: 1)]]
        let csv = d.paymentsCSV()
        XCTAssertTrue(csv.hasPrefix("\u{FEFF}Mese;Persona;Abbonamento;Importo CHF;Pagato il\r\n"))
        XCTAssertTrue(csv.contains("\"'=HYPERLINK("))
        XCTAssertTrue(csv.contains("\"'=cmd\""))
        XCTAssertTrue(csv.contains("\"'@evil\""))
        XCTAssertTrue(csv.contains(";5.75;05.01.2026"))
        XCTAssertTrue(csv.contains(";1.00;06.01.2026"))
    }

    // MARK: SQLite

    private func tmpDB(_ name: String) -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("audit-\(name)-\(UUID().uuidString).sqlite")
    }

    func testSQLiteSecondSaveReplacesInsteadOfAccumulating() {
        let url = tmpDB("replace")
        var d = sample3()
        d.payments = ["2026-01": ["s1|anna": Payment(on: isoString(D(2026, 0, 5, 9)), amount: 15), "s1|luca": Payment(on: isoString(D(2026, 0, 6, 9)), amount: 10)]]
        d.contacts = ["anna": "079 1", "luca": "079 2"]
        var r = Reminder(); r.id = "r1"; d.reminders = [r]
        let db = Database(url: url)
        XCTAssertTrue(db.isEmpty)
        db.save(d)
        XCTAssertFalse(db.isEmpty)
        d.payments["2026-01"]?["s1|luca"] = nil
        d.contacts["luca"] = nil
        d.reminders = []
        db.save(d)
        let back = Database(url: url).load()
        XCTAssertEqual(back.payments["2026-01"]?.count, 1)
        XCTAssertEqual(back.contacts.count, 1)
        XCTAssertTrue(back.reminders.isEmpty)
        XCTAssertEqual(back.subs.first?.members.count, 3)
        // svuotare tutto
        d.subs = []; d.payments = [:]; d.contacts = [:]
        db.save(d)
        XCTAssertTrue(Database(url: url).load().subs.isEmpty)
    }

    func testSQLiteKeepsOrderUnicodeAndSettings() {
        let url = tmpDB("order")
        var d = AppData()
        for (i, n) in ["Zeta", "Àlfa 🎬", "Beta", "O'Brien \"Q\""].enumerated() { var s = Sub(id: "id\(i)", name: n); s.total = Double(i) + 0.05; d.subs.append(s) }
        d.contacts = ["zoë 🎬": "079 \u{00A0}1"]
        d.settings.theme = "aurora"; d.settings.accent = "#112233"; d.settings.mode = "scuro"; d.settings.fu = 14; d.settings.sign = "Anna ✓"
        d.settings.pinHash = "abc"; d.settings.lockMode = "pin"; d.settings.lock = true
        Database(url: url).save(d)
        let back = Database(url: url).load()
        XCTAssertEqual(back.subs.map(\.name), ["Zeta", "Àlfa 🎬", "Beta", "O'Brien \"Q\""])
        XCTAssertEqual(back.subs.map(\.total), d.subs.map(\.total))
        XCTAssertEqual(back.contacts, d.contacts)
        XCTAssertEqual(back.settings, d.settings)
    }

    func testSQLiteDoesNotSilentlyDropSubWithNonFiniteNumber() {
        let url = tmpDB("inf")
        var d = AppData()
        var a = Sub(id: "a", name: "Infinito"); a.total = .infinity
        var b = Sub(id: "b", name: "Normale"); b.total = 5
        d.subs = [a, b]
        Database(url: url).save(d)
        let back = Database(url: url).load()
        XCTAssertTrue(back.subs.contains { $0.id == "b" })
        knownBug("save(): se un abbonamento non si codifica (numero non finito) viene saltato ma la transazione fa COMMIT dopo il DELETE: dato perso in silenzio") {
            XCTAssertEqual(back.subs.count, 2)
        }
    }

    // MARK: blocco con codice

    private func resetLockDefaults() { for k in ["pinFails", "pinWaitUntil"] { UserDefaults.standard.removeObject(forKey: k) } }
    override func setUp() { super.setUp(); resetLockDefaults() }
    override func tearDown() { resetLockDefaults(); super.tearDown() }

    private func pinSettings(pin: String = "2580") -> Settings {
        var s = Settings(); s.lockMode = "pin"; s.lock = true; s.pinSalt = "abc"; s.pinHash = hashPin(pin, "abc"); return s
    }

    func testLockModeFallbacks() {
        let l = LockModel()
        var s = Settings()
        s.lockMode = "pin"; s.pinHash = ""
        XCTAssertEqual(l.mode(s), "nessuno", "codice scelto ma senza impronta: non restare chiusi fuori")
        s.pinHash = "abc"
        XCTAssertEqual(l.mode(s), "pin")
        s.lockMode = nil
        XCTAssertEqual(l.mode(s), "nessuno")
        s.lockMode = "nessuno"
        XCTAssertEqual(l.mode(s), "nessuno")
    }

    func testWrongPinThenLockoutSurvivesRelaunch() {
        let s = pinSettings()
        let l = LockModel()
        for _ in 0..<4 {
            XCTAssertFalse(l.checkPin("0000", s))
            XCTAssertEqual(l.error, "Codice sbagliato")
        }
        XCTAssertFalse(l.checkPin("0000", s))
        XCTAssertTrue(l.error?.contains("Troppi tentativi") ?? false)
        XCTAssertFalse(l.checkPin("2580", s), "durante l'attesa anche il codice giusto è rifiutato")
        XCTAssertTrue(l.error?.contains("Troppi tentativi") ?? false)
        let relaunched = LockModel()   // l'app riavviata (stesso UserDefaults)
        XCTAssertFalse(relaunched.checkPin("2580", s), "riavviare l'app non azzera l'attesa")
    }

    func testCorrectPinResetsCounter() {
        let s = pinSettings()
        let l = LockModel()
        for _ in 0..<3 { XCTAssertFalse(l.checkPin("1111", s)) }
        XCTAssertTrue(l.checkPin("2580", s))
        XCTAssertNil(l.error)
        let l2 = LockModel()
        for _ in 0..<4 { XCTAssertFalse(l2.checkPin("1111", s)) }
        XCTAssertEqual(l2.error, "Codice sbagliato", "dopo uno sblocco riuscito il conteggio riparte da zero")
    }

    func testPinHashDependsOnSaltAndPin() {
        XCTAssertNotEqual(hashPin("2580", "a"), hashPin("2580", "b"))
        XCTAssertNotEqual(hashPin("2580", "a"), hashPin("2581", "a"))
        XCTAssertEqual(hashPin("2580", "abc"), "922fb25f2cf8c60f")
        XCTAssertEqual(hashPin("2580", "abc").count, 16)
    }
}
