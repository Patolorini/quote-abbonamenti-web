import XCTest
@testable import QuoteAbbonamenti

/// Test delle correzioni 3.8 (agenti/12-advisor-prove.md, priorità 3 e 4): date ISO, `startDay`, id e persone doppi,
/// rata negativa, `personKey` come `trim()` del web, quote oltre il costo, telefono oltre 15 cifre, contrasti dei temi,
/// cache dei calcoli del calendario.
final class Correzioni38Tests: XCTestCase {
    private func decode(_ json: String) throws -> AppData {
        try JSONDecoder().decode(AppData.self, from: Data(json.utf8))
    }
    private func encodeObject(_ d: AppData) throws -> NSDictionary {
        try JSONSerialization.jsonObject(with: try JSONEncoder().encode(d)) as! NSDictionary
    }
    private func ymd(_ d: Date?) -> String {
        guard let d else { return "nil" }
        return "\(d.y)-\(d.mo + 1)-\(d.d) \(d.hh):\(d.mi)"
    }

    // MARK: date ISO

    func testISOWithAndWithoutFractionalSecondsAndZones() throws {
        let ref = try XCTUnwrap(parseISO("2026-06-01T00:00:00Z"))
        for s in ["2026-06-01T00:00:00.000Z", "2026-06-01T00:00:00.0Z", "2026-06-01T00:00:00.123Z", "2026-06-01T00:00:00,5Z",
                  "2026-06-01T00:00:00.123456Z", "2026-06-01T00:00:00.123456789Z", "2026-06-01t00:00:00z", " 2026-06-01T00:00:00Z\n",
                  "2026-06-01T02:00:00+02:00", "2026-06-01T02:00:00+0200", "2026-06-01T02:00:00+02", "2026-05-31T19:00:00-05:00",
                  "2026-06-01 02:00:00+02:00", "2026-06-01T00:00Z"] {
            let d = try XCTUnwrap(parseISO(s), "non letta: \(s)")
            XCTAssertEqual(d.timeIntervalSince1970, ref.timeIntervalSince1970, accuracy: 1.0, s)
        }
        XCTAssertEqual(try XCTUnwrap(parseISO("2026-06-01T00:00:00.123456Z")).timeIntervalSince(ref), 0.123456, accuracy: 0.000_01)
        XCTAssertEqual(try XCTUnwrap(parseISO("2026-06-01T00:00:00.5Z")).timeIntervalSince(ref), 0.5, accuracy: 0.000_01)
        XCTAssertEqual(try XCTUnwrap(parseISO("2026-05-31T19:30:00-04:30")).timeIntervalSince(ref), 0, accuracy: 0.001) // scarto con minuti
    }

    func testISOWithoutZoneIsLocalTimeAndPlainDayIsLocalMidnight() {
        XCTAssertEqual(ymd(parseISO("2026-06-01T09:30")), "2026-6-1 9:30")
        XCTAssertEqual(ymd(parseISO("2026-06-01T09:30:15")), "2026-6-1 9:30")
        XCTAssertEqual(ymd(parseISO("2026-06-01T09:30:15.250")), "2026-6-1 9:30")
        XCTAssertEqual(ymd(parseISO("2026-06-01 09:30")), "2026-6-1 9:30")
        XCTAssertEqual(ymd(parseISO("2026-06-01")), "2026-6-1 0:0")
        XCTAssertEqual(ymd(parseISO("2024-02-29")), "2024-2-29 0:0")
    }

    func testImpossibleOrBrokenDatesAreRejected() {
        for s in ["", "   ", "boh", "2026-02-30", "2026-02-29", "2026-13-01", "2026-00-10", "2026-06-00", "2026-06-31",
                  "2026-06-01T24:00:00Z", "2026-06-01T10:60:00Z", "2026-06-01T10:00:60Z", "2026-06-01T10:00:00+25:00",
                  "2026-6-1", "20260601", "2026-06-01T", "2026-06-01T10", "2026-06-01T10:00:00ZZ", "2026-06-01T10:00:00+2:00"] {
            XCTAssertNil(parseISO(s), "doveva essere rifiutata: \(s)")
        }
        XCTAssertNil(parseISO(nil))
        XCTAssertEqual(validISO("2026-02-30", "x"), "x")
        XCTAssertEqual(validISO("2026-06-01T00:00:00.123456Z", "x"), "2026-06-01T00:00:00.123456Z")
    }

    func testImportKeepsMicrosecondDatesOfAndroid() throws {
        // Android scrive Instant.now().toString(): microsecondi, nessun millisecondo fisso
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-03-15T10:20:30.123456Z"}],"reminders":[{"id":"r","start":"2026-03-15T10:20:30.123456Z"}],"payments":{"2026-03":{"a|luca":{"on":"2026-03-16T08:00:00.123456Z","amount":5}}}}"#)
        XCTAssertEqual(d.subs[0].createdAt, "2026-03-15T10:20:30.123456Z")   // il testo valido non viene riscritto
        XCTAssertEqual(d.reminders[0].start, "2026-03-15T10:20:30.123456Z")
        XCTAssertEqual(d.payments["2026-03"]?["a|luca"]?.on, "2026-03-16T08:00:00.123456Z")
        XCTAssertLessThan(abs(dateOf(d.subs[0].createdAt).timeIntervalSince1970 - 1_773_570_030), 86_400 * 2)
    }

    // MARK: startDay

    func testStartDayIsPreferredOverCreatedAt() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-05-31T22:00:00.000Z","startDay":"2026-06-01"}]}"#)
        XCTAssertEqual(d.subs[0].startDay, "2026-06-01")
        XCTAssertEqual(ymd(d.subs[0].startDate), "2026-6-1 0:0")
        XCTAssertEqual(d.subs[0].createdAt, "2026-05-31T22:00:00.000Z")      // createdAt resta com'è
    }

    func testInvalidStartDayFallsBackToCreatedAt() throws {
        for bad in [#""2026-02-30""#, #""ieri""#, #""2026-06-01T10:00:00Z""#, "5", "null", #""""#] {
            let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-04-10T12:00:00.000Z","startDay":\#(bad)}]}"#)
            XCTAssertNil(d.subs[0].startDay, "startDay \(bad)")
            XCTAssertTrue(sameDay(d.subs[0].startDate, dateOf("2026-04-10T12:00:00.000Z")), "startDay \(bad)")
        }
        let none = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-04-10T12:00:00.000Z"}]}"#)
        XCTAssertNil(none.subs[0].startDay)
    }

    func testStartDayRoundTripsAndIsAbsentWhenMissing() throws {
        let with = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-06-01T12:00:00.000Z","startDay":"2026-06-01"}]}"#)
        XCTAssertEqual((try encodeObject(with)["subs"] as! [NSDictionary])[0]["startDay"] as? String, "2026-06-01")
        let without = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","createdAt":"2026-06-01T12:00:00.000Z"}]}"#)
        XCTAssertNil((try encodeObject(without)["subs"] as! [NSDictionary])[0]["startDay"], "senza startDay nel file non se ne inventa uno")
    }

    func testExportWritesStartDayAndKeepsCreatedAt() throws {
        var s = Sub(id: "a", name: "A"); s.createdAt = isoString(D(2026, 5, 1, 12))
        var d = AppData(); d.subs = [s]
        let exported = d.withStartDays()
        XCTAssertEqual(exported.subs[0].startDay, "2026-06-01")
        XCTAssertEqual(exported.subs[0].createdAt, s.createdAt)
        let o = (try encodeObject(exported)["subs"] as! [NSDictionary])[0]
        XCTAssertEqual(o["startDay"] as? String, "2026-06-01")
        XCTAssertNotNil(o["createdAt"])
        // un startDay già valido non si tocca; uno non valido si sostituisce
        var t = s; t.startDay = "2026-03-09"
        XCTAssertEqual(AppData.with(t).withStartDays().subs[0].startDay, "2026-03-09")
        t.startDay = "boh"
        XCTAssertEqual(AppData.with(t).withStartDays().subs[0].startDay, "2026-06-01")
    }

    func testStartDayDecidesFromWhichMonthPeopleOwe() throws {
        let n = now()
        let twoAgo = D(n.y, n.mo - 2, 1, 12)
        let startThis = dayOnly(D(n.y, n.mo, 1))
        let d = try decode("""
        {"v":1,"subs":[{"id":"s","name":"Net","total":20,"createdAt":"\(isoString(twoAgo))","startDay":"\(startThis)","members":[{"name":"Marco","share":10}]}]}
        """)
        let prev = D(n.y, n.mo - 1, 1)
        XCTAssertTrue(d.peopleFor(prev.y, prev.mo).isEmpty, "startDay questo mese: il mese scorso non si deve niente")
        XCTAssertEqual(d.peopleFor(n.y, n.mo).count, 1)
        XCTAssertTrue(d.arrearsBefore(n.y, n.mo).isEmpty)
        // senza startDay vale createdAt (due mesi fa): il mese scorso c'è
        var o = d; o.subs[0].startDay = nil
        XCTAssertEqual(o.peopleFor(prev.y, prev.mo).count, 1)
    }

    // MARK: id e persone doppi

    func testDuplicateSubIdsAreMadeUniqueDeterministically() throws {
        let json = #"{"v":1,"subs":[{"id":"x","name":"Uno"},{"id":"x","name":"Due"},{"id":"x","name":"Tre"},{"id":"x-2","name":"Quattro"},{"id":"y","name":"Y"}]}"#
        let a = try decode(json), b = try decode(json)
        XCTAssertEqual(a.subs.map(\.id), ["x", "x-2", "x-3", "x-2-2", "y"])
        XCTAssertEqual(a.subs.map(\.id), b.subs.map(\.id), "ogni importazione dà gli stessi id")
        XCTAssertEqual(a.subs.map(\.name), ["Uno", "Due", "Tre", "Quattro", "Y"])
        XCTAssertEqual(Set(a.subs.map(\.id)).count, a.subs.count)
    }

    func testDuplicateReminderIdsAreMadeUnique() throws {
        let d = try decode(#"{"v":1,"subs":[],"reminders":[{"id":"r"},{"id":"r"},{"id":"r"}]}"#)
        XCTAssertEqual(d.reminders.map(\.id), ["r", "r-2", "r-3"])
    }

    func testPaymentsStayWithTheFirstSubOfADuplicateId() throws {
        let n = now()
        let created = isoString(D(n.y, n.mo - 1, 1, 12)), mk = keyOf(n)
        let d = try decode("""
        {"v":1,"subs":[{"id":"x","name":"Uno","total":10,"createdAt":"\(created)","members":[{"name":"Marco","share":5}]},
                       {"id":"x","name":"Due","total":10,"createdAt":"\(created)","members":[{"name":"Marco","share":5}]}],
         "payments":{"\(mk)":{"x|marco":{"on":"\(isoString(n))","amount":5}}}}
        """)
        let items = d.peopleFor(n.y, n.mo).flatMap(\.items)
        XCTAssertEqual(Set(items.map(\.id)).count, items.count, "nessun id doppio")
        XCTAssertEqual(items.filter { $0.paid != nil }.map { $0.sub.name }, ["Uno"], "il pagamento resta al primo")
    }

    func testDuplicateParticipantKeysAreMergedWithSummedShares() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"s","name":"N","total":30,"members":[{"name":"Marco","share":5},{"name":" marco\n","share":2.5},{"name":" MARCO","share":1},{"name":"Anna","share":3},{"name":"","share":1}],"history":[{"from":"0000-01","total":20,"members":[{"name":"Luca","share":4},{"name":"luca ","share":4}]}]}]}"#)
        let m = d.subs[0].members
        XCTAssertEqual(m.map { personKey($0.name) }, ["marco", "anna", ""])
        XCTAssertEqual(m[0].share, 8.5, accuracy: 0.0001)
        XCTAssertEqual(m[0].name, "Marco", "resta il nome della prima comparsa")
        XCTAssertEqual(d.subs[0].history[0].members.count, 1)
        XCTAssertEqual(d.subs[0].history[0].members[0].share, 8, accuracy: 0.0001)
    }

    func testPeopleForNeverGivesDuplicateItemIdsEvenWithDuplicatesAlreadyInMemory() {
        // dati già salvati con due righe uguali (prima della 3.8): peopleFor le unisce da sola
        var s = Sub(id: "s", name: "Net"); s.total = 30; s.createdAt = isoString(D(now().y, now().mo - 1, 1, 12))
        s.members = [Member(name: "Marco", share: 5), Member(name: "marco ", share: 5)]
        var d = AppData(); d.subs = [s]
        let people = d.peopleFor(now().y, now().mo)
        XCTAssertEqual(people.count, 1)
        XCTAssertEqual(people[0].items.count, 1)
        XCTAssertEqual(people[0].items[0].share, 10, accuracy: 0.0001)
    }

    // MARK: ultima rata

    func testLastInstalmentIsNeverNegativeAndSumsToTheShare() {
        var worst = 0.0
        for cents in stride(from: 1, through: 6000, by: 7) {
            let share = Double(cents) / 100
            for c in [3, 6, 12] {
                let r = instalments(share, c)
                XCTAssertGreaterThanOrEqual(r.rate, 0, "rata \(share) in \(c)")
                XCTAssertGreaterThanOrEqual(r.last, 0, "ultima \(share) in \(c)")
                let sum = r.rate * Double(c - 1) + r.last
                worst = max(worst, abs(sum - share))
            }
        }
        XCTAssertLessThan(worst, 0.011)
    }

    func testSmallYearlyAmountsGetCentRates() {
        let r = instalments(1.0, 12)
        XCTAssertEqual(r.rate, 0.08, accuracy: 1e-9)
        XCTAssertEqual(r.last, 0.12, accuracy: 1e-9)
        XCTAssertEqual(r.rate * 11 + r.last, 1.0, accuracy: 1e-9)
        let t = instalments(0.07, 12)
        XCTAssertGreaterThanOrEqual(t.last, 0)
        XCTAssertEqual(t.rate * 11 + t.last, 0.07, accuracy: 1e-9)
        // quote normali: invariate (rate da 5 centesimi, ultima che corregge)
        let n = instalments(16.5, 12)
        XCTAssertEqual(n.rate, 1.40, accuracy: 1e-9)
        XCTAssertEqual(n.last, 1.10, accuracy: 1e-9)
        XCTAssertEqual(instalments(99, 12).rate, 8.25, accuracy: 1e-9)
    }

    func testYearlySplitOverTheYearHasNoNegativeMonth() {
        for share in [0.01, 0.5, 1.0, 1.99, 3.33] {
            var s = Sub(id: "s"); s.cycle = 12; s.renewal = 5; s.split = "rate"
            let months = (1...12).map { dueShare(s, share, $0) }
            XCTAssertGreaterThanOrEqual(months.min() ?? 0, 0, "quota \(share)")
            XCTAssertEqual(months.reduce(0, +), share, accuracy: 0.0001, "quota \(share)")
        }
    }

    // MARK: personKey = trim() di JavaScript

    func testPersonKeyTrimsLikeJavaScript() {
        for sp in ["\n", "\r\n", "\t", "\u{0B}", "\u{0C}", "\u{FEFF}", "\u{00A0}", "\u{1680}", "\u{2000}", "\u{200A}", "\u{2028}", "\u{2029}", "\u{202F}", "\u{205F}", "\u{3000}"] {
            XCTAssertEqual(personKey(sp + "Marco" + sp), "marco", "spazio U+\(String(sp.unicodeScalars.first!.value, radix: 16))")
        }
        XCTAssertEqual(personKey("  Marco Rossi \u{FEFF}\n"), "marco rossi", "gli spazi dentro il nome restano")
        XCTAssertEqual(personKey("\u{200B}Marco"), "\u{200B}marco", "lo spazio a larghezza zero NON si toglie (come in JS)")
        XCTAssertEqual(personKey(" \n\u{FEFF} "), "")
        XCTAssertEqual(personKey("ÉMILE\n"), "émile")
        XCTAssertEqual("\u{FEFF}Anna\n".jsTrimmed, "Anna")
    }

    // MARK: quote oltre il costo, telefono

    func testSharesExceedTotalLikeTheWebMessage() {
        XCTAssertTrue(sharesExceedTotal(total: 10, shares: [6, 5]))
        XCTAssertFalse(sharesExceedTotal(total: 10, shares: [6, 4]))
        XCTAssertFalse(sharesExceedTotal(total: 10, shares: [6, 4.0005]), "fino a un decimo di centesimo si tollera (rounding)")
        XCTAssertTrue(sharesExceedTotal(total: 10, shares: [10.01]))
        XCTAssertFalse(sharesExceedTotal(total: 10, shares: []))
        XCTAssertFalse(sharesExceedTotal(total: 22.95, shares: [5.75, 5.75, 11.45]))
    }

    func testPhoneNumbersOver15DigitsAreRejected() {
        XCTAssertTrue(phoneIsValid(""))
        XCTAssertTrue(phoneIsValid("+41 79 123 45 67"))
        XCTAssertTrue(phoneIsValid("079 123 45 67"))
        XCTAssertTrue(phoneIsValid("+123456789012345"), "15 cifre: valido")
        XCTAssertFalse(phoneIsValid("+1234567890123456"), "16 cifre: non valido")
        XCTAssertFalse(phoneIsValid("0041 79 123 45 67 89 01 23"))
        XCTAssertTrue(phoneIsValid("tel. +41 79 123 45 67 (casa)"), "le lettere non contano come cifre")
        XCTAssertEqual(phoneDigits("+41 (0)79 123"), "4179123")
        XCTAssertEqual(intlDigits("+123456789012345"), "123456789012345")
        XCTAssertEqual(intlDigits("+1234567890123456"), "", "oltre 15 cifre WhatsApp/SMS non ricevono un numero")
        XCTAssertEqual(intlDigits("0079123456789012345"), "")
        XCTAssertEqual(intlDigits("079 123 45 67"), "41791234567")
    }

    // MARK: contrasto

    func testContrastRatioBasics() {
        XCTAssertEqual(contrastRatio("#000000", "#FFFFFF"), 21, accuracy: 0.001)
        XCTAssertEqual(contrastRatio("#777777", "#777777"), 1, accuracy: 0.001)
        XCTAssertEqual(contrastRatio("#767676", "#FFFFFF"), 4.54, accuracy: 0.02)   // valore noto del grigio minimo AA su bianco
    }

    func testEnsureContrastOnlyChangesWhatFails() {
        XCTAssertEqual(ensureContrast("#14201E", on: ["#FFFFFF", "#EAF2F0"]), "#14201E")
        let lighter = ensureContrast("#C98A06", on: ["#FFFFFF"], min: 4.5)
        XCTAssertGreaterThanOrEqual(contrastRatio(lighter, "#FFFFFF"), 4.5)
        let onDark = ensureContrast("#444444", on: ["#000000", "#101010"], min: 4.5)
        XCTAssertGreaterThanOrEqual(contrastRatio(onDark, "#101010"), 4.5)
    }

    func testTextColorsReach45InAllThemesModesAndAccents() {
        var settings: [Settings] = []
        for theme in THEME_ORDER { for mode in ["chiaro", "scuro"] {
            if theme == "predefinito" {
                for back in BACKS.map({ $0.0 }) { for acc in ACCENTS.map({ $0.0 }) {
                    var s = Settings(); s.theme = theme; s.mode = mode; s.back = back; s.accent = acc; settings.append(s)
                } }
            } else { var s = Settings(); s.theme = theme; s.mode = mode; settings.append(s) }
        } }
        XCTAssertGreaterThan(settings.count, 60)
        for s in settings {
            let p = Palette.make(s)
            let name = "\(s.theme)/\(s.mode)/\(s.back)/\(s.accent)"
            for surface in p.surfaces {
                XCTAssertGreaterThanOrEqual(contrastRatio(p.ink2Hex, surface), 4.5, "testo secondario \(name) su \(surface)")
                XCTAssertGreaterThanOrEqual(contrastRatio(p.accentTextHex, surface), 4.5, "colore principale come testo \(name) su \(surface)")
                XCTAssertGreaterThanOrEqual(contrastRatio(p.okHex, surface), 4.5, "ok \(name) su \(surface)")
                XCTAssertGreaterThanOrEqual(contrastRatio(p.lateHex, surface), 4.5, "in ritardo \(name) su \(surface)")
                XCTAssertGreaterThanOrEqual(contrastRatio(p.warnHex, surface), 4.5, "avviso \(name) su \(surface)")
                XCTAssertGreaterThanOrEqual(contrastRatio(p.fgHex, surface), 7, "testo \(name) su \(surface)")
            }
            // distintivi: testo colorato su fondo del 14% dello stesso colore
            for c in [p.okHex, p.lateHex, p.warnHex] {
                XCTAssertGreaterThanOrEqual(contrastRatio(c, mix(c, p.cellHex, 0.14)), 4.5, "distintivo \(c) in \(name)")
            }
            XCTAssertGreaterThanOrEqual(contrastRatio("#FFFFFF", p.lockBg[0]), 4.5, "schermata di blocco \(name)")
        }
    }

    func testWellKnownLowContrastCasesAreFixed() {
        // prima: grigio #636F6C su un fondo tinta chiaro dava 4,1 (Autunno) e #8D8D93 su Stelle 4,4
        var a = Settings(); a.theme = "autunno"
        var st = Settings(); st.theme = "stelle"
        for s in [a, st] {
            let p = Palette.make(s)
            for surface in p.surfaces { XCTAssertGreaterThanOrEqual(contrastRatio(p.ink2Hex, surface), 4.5, s.theme) }
        }
        // l'oro come testo (2,5:1 su bianco) ora è abbastanza scuro
        var oro = Settings(); oro.accent = "#C98A06"
        let p = Palette.make(oro)
        XCTAssertGreaterThanOrEqual(contrastRatio(p.accentTextHex, p.cellHex), 4.5)
        XCTAssertEqual(p.accentHex, "#C98A06", "il colore principale per le superfici non cambia")
    }

    func testTextOnAccentIsTheBetterOfBlackAndWhite() {
        for acc in ACCENTS.map({ $0.0 }) {
            var s = Settings(); s.accent = acc
            let p = Palette.make(s)
            let on = p.onAccent.hexString
            let best = max(contrastRatio("#FFFFFF", p.accentHex), contrastRatio("#0B0B0B", p.accentHex))
            XCTAssertEqual(contrastRatio(on, p.accentHex), best, accuracy: 0.05, acc)
        }
    }

    // MARK: cache dei calcoli

    func testScheduleCacheComputesOncePerRevisionAndMonth() {
        let n = now()
        var s = Sub(id: "s", name: "Net"); s.total = 20; s.createdAt = isoString(D(n.y, n.mo - 3, 1, 12)); s.members = [Member(name: "Marco", share: 10)]
        var d = AppData(); d.subs = [s]
        let cache = ScheduleCache()
        let first = cache.people(d, revision: 1, n.y, n.mo)
        XCTAssertEqual(cache.misses, 1)
        for _ in 0..<50 { XCTAssertEqual(cache.people(d, revision: 1, n.y, n.mo).count, first.count) }
        XCTAssertEqual(cache.misses, 1, "50 disegni della stessa vista: nessun ricalcolo")
        // gli arretrati riusano i mesi già calcolati e a loro volta si calcolano una volta
        let a1 = cache.arrears(d, revision: 1, n.y, n.mo)
        let missesAfterArrears = cache.misses
        XCTAssertLessThanOrEqual(missesAfterArrears, 1 + 60)
        for _ in 0..<50 { XCTAssertEqual(cache.arrears(d, revision: 1, n.y, n.mo).count, a1.count) }
        XCTAssertEqual(cache.misses, missesAfterArrears)
        // il mese prima riusa i mesi già calcolati degli arretrati
        let prev = D(n.y, n.mo - 1, 1)
        _ = cache.people(d, revision: 1, prev.y, prev.mo)
        XCTAssertEqual(cache.misses, missesAfterArrears, "già calcolato dentro gli arretrati")
    }

    func testScheduleCacheIsDroppedWhenDataChangeOrDayChanges() {
        let n = now()
        var s = Sub(id: "s", name: "Net"); s.total = 20; s.createdAt = isoString(D(n.y, n.mo - 1, 1, 12)); s.members = [Member(name: "Marco", share: 10)]
        var d = AppData(); d.subs = [s]
        let cache = ScheduleCache()
        XCTAssertNil(cache.people(d, revision: 1, n.y, n.mo)[0].items[0].paid)
        // un pagamento cambia i dati: con la revisione nuova si ricalcola e si vede
        d.setPaid(n.y, n.mo, "s", "marco", 10, true)
        XCTAssertNil(cache.people(d, revision: 1, n.y, n.mo)[0].items[0].paid, "stessa revisione: risposta in cache (l'app aumenta la revisione a ogni modifica)")
        XCTAssertNotNil(cache.people(d, revision: 2, n.y, n.mo)[0].items[0].paid)
        // cambio di giorno: i ritardi si ricalcolano
        let before = cache.misses
        _ = cache.people(d, revision: 2, n.y, n.mo, today: D(n.y, n.mo, n.d + 1, 10))
        XCTAssertEqual(cache.misses, before + 1)
    }

    func testCachedResultsEqualDirectOnes() throws {
        let n = now()
        var s = Sub(id: "s", name: "Net"); s.total = 30; s.createdAt = isoString(D(n.y, n.mo - 4, 1, 12))
        s.members = [Member(name: "Marco", share: 10), Member(name: "Anna", share: 10)]
        var d = AppData(); d.subs = [s]; let two = D(n.y, n.mo - 2, 1); d.setPaid(two.y, two.mo, "s", "marco", 10, true)
        let cache = ScheduleCache()
        let direct = d.arrearsBefore(n.y, n.mo), cached = cache.arrears(d, revision: 5, n.y, n.mo)
        XCTAssertEqual(Set(direct.keys), Set(cached.keys))
        for (k, v) in direct { XCTAssertEqual(cached[k]?.items.map(\.id), v.items.map(\.id)); XCTAssertEqual(cached[k]?.items.map(\.share), v.items.map(\.share)) }
        XCTAssertEqual(cache.people(d, revision: 5, n.y, n.mo).map(\.key), d.peopleFor(n.y, n.mo).map(\.key))
    }

    // MARK: versione

    func testProjectVersionIs312() throws {
        let v = Bundle(for: AppStore.self).object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
        XCTAssertEqual(v, "3.12")
    }
}

private extension AppData {
    static func with(_ s: Sub) -> AppData { var d = AppData(); d.subs = [s]; return d }
}
