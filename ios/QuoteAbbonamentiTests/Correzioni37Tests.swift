import XCTest
@testable import QuoteAbbonamenti

/// Test delle correzioni 3.7 (agenti/12-advisor-prove.md, priorità 1 e 2): import tollerante, date, importi,
/// storico di periodicità, notifiche senza importi, blocco e impronta del codice.
final class Correzioni37Tests: XCTestCase {
    private func decode(_ json: String) throws -> AppData {
        try JSONDecoder().decode(AppData.self, from: Data(json.utf8))
    }
    private func ymd(_ d: Date?) -> String {
        guard let d else { return "nil" }
        return "\(d.y)-\(d.mo + 1)-\(d.d) \(d.hh):\(d.mi)"
    }
    private func resetLockDefaults() { for k in ["pinFails", "pinWaitUntil", "pinWaitStart"] { UserDefaults.standard.removeObject(forKey: k) } }
    override func setUp() { super.setUp(); resetLockDefaults() }
    override func tearDown() { resetLockDefaults(); super.tearDown() }

    // MARK: import tollerante (come sanitize() del web)

    /// Un file come lo può produrre il web (o un backup vecchio / rovinato): nessun elemento sbagliato deve far perdere gli altri.
    func testTolerantImportKeepsEverythingThatIsReadable() throws {
        let json = """
        {"v":1,"exportedAt":"2026-07-10T08:15:30.123Z",
         "subs":[
           42, "testo", null,
           {"name":"Senza id","total":12.5,"members":[{"name":"A","share":"5.75"},{"name":"B"},7,{"share":3}],
            "history":[{"from":"0000-01","total":"11","members":[{"name":"A"}]},{"total":9},"x"],
            "createdAt":"ieri","cat":"boh","cycle":4},
           {"id":"ok","name":"Normale","total":20,"createdAt":"2026-01-15T00:00:00.000Z","members":[{"name":"Luca","share":10}]},
           {"id":"enorme","name":"Enorme","total":1e30,"members":[{"name":"Z","share":-5}]}
         ],
         "payments":{
           "2026-07":{"ok|luca":{"on":"2026-07-04T09:00:00.000Z","amount":10},"ok|anna":{"amount":null},"ok|bad":{"on":"mai"},"senzapipe":{"on":"2026-07-04T09:00:00.000Z","amount":1},"ok|zz":5},
           "2026-7":{"ok|luca":{"on":"2026-07-04T09:00:00.000Z","amount":10}},
           "2026-06":"rotto"
         },
         "reminders":[{"id":"r1","day":5,"start":null},{"id":"r2","day":6,"start":"non-una-data","on":false},17],
         "contacts":{"luca":"079 1","anna":5,"zed":null},
         "settings":{"theme":"predefinito","accent":"rosso","back":"viola"}}
        """
        let d = try decode(json)
        // abbonamenti: i tre non-oggetto spariscono, gli altri restano; l'id mancante viene assegnato
        XCTAssertEqual(d.subs.count, 3)
        XCTAssertEqual(d.subs.map(\.name), ["Senza id", "Normale", "Enorme"])
        XCTAssertFalse(d.subs[0].id.isEmpty)
        XCTAssertEqual(d.subs[0].cat, "altro")
        XCTAssertEqual(d.subs[0].cycle, 1)
        // persone: quelle senza share valgono 0, quella non-oggetto sparisce, quella senza nome resta con nome vuoto
        XCTAssertEqual(d.subs[0].members.map(\.name), ["A", "B", ""])
        XCTAssertEqual(d.subs[0].members.map(\.share), [5.75, 0, 3])
        // storico: la voce senza `from` e quella non-oggetto sono scartate; il totale come testo è letto
        XCTAssertEqual(d.subs[0].history.count, 1)
        XCTAssertEqual(d.subs[0].history[0].total, 11)
        XCTAssertEqual(d.subs[0].history[0].members.map(\.name), ["A"])
        // data non valida: oggi (mai il 1970); data valida: invariata
        XCTAssertTrue(sameDay(dateOf(d.subs[0].createdAt), now()))
        XCTAssertEqual(d.subs[1].createdAt, "2026-01-15T00:00:00.000Z")
        // importi enormi o negativi: limitati
        XCTAssertEqual(d.subs[2].total, MAX_AMOUNT)
        XCTAssertEqual(d.subs[2].members[0].share, 0)
        // pagamenti: restano quelli leggibili, anche se un altro è rotto
        let jul = d.payments["2026-07"] ?? [:]
        XCTAssertEqual(jul["ok|luca"]?.amount, 10)
        XCTAssertEqual(jul["ok|anna"]?.amount, 0)
        XCTAssertEqual(ymd(parseISO(jul["ok|anna"]?.on)), "2026-7-1 9:0", "senza data: 1° del mese alle 9")
        XCTAssertNotNil(jul["ok|bad"])
        XCTAssertNil(jul["senzapipe"], "come il web: chiave senza |")
        XCTAssertNil(jul["ok|zz"])
        XCTAssertNil(d.payments["2026-7"], "mese non AAAA-MM")
        XCTAssertNil(d.payments["2026-06"])
        // promemoria: start nullo o non valido = adesso; la pausa si conserva
        XCTAssertEqual(d.reminders.count, 2)
        XCTAssertTrue(sameDay(dateOf(d.reminders[0].start), now()))
        XCTAssertTrue(sameDay(dateOf(d.reminders[1].start), now()))
        XCTAssertFalse(d.reminders[1].on)
        XCTAssertEqual(d.contacts, ["luca": "079 1"])
        XCTAssertEqual(d.settings.accent, "#0F8A7A")
        XCTAssertEqual(d.settings.back, "tinta")
    }

    func testBackupWithoutSubsStillRejected() {
        XCTAssertThrowsError(try decode(#"{"v":1}"#))
        XCTAssertThrowsError(try decode(#"{"v":1,"subs":{"a":1}}"#))
    }

    func testRoundTripOfValidWebFileIsUnchangedAndHistoryKeepsOptionalFields() throws {
        let web = """
        {"v":1,"subs":[{"id":"k","name":"N","cat":"video","total":12.9,"cycle":12,"renewal":3,"split":"unica",
          "members":[{"name":"Luca","share":6.45}],
          "history":[{"from":"0000-01","total":11.9,"members":[{"name":"Luca","share":5.95}]},
                     {"from":"2026-03","total":12.9,"members":[{"name":"Luca","share":6.45}],"cycle":12,"renewal":3,"split":"unica"}],
          "createdAt":"2025-11-01T12:00:00.000Z","billingDay":15,"renewalAlert":true,"alertDays":7,"notice":30,"trialEnd":null}],
         "payments":{},"reminders":[],"contacts":{},"settings":{}}
        """
        let d = try decode(web)
        let data = try JSONEncoder().encode(d)
        let o = try JSONSerialization.jsonObject(with: data) as! NSDictionary
        let a = try JSONSerialization.jsonObject(with: Data(web.utf8)) as! NSDictionary
        let sa = ((a["subs"] as! [NSDictionary])[0]["history"]) as! [NSDictionary]
        let sb = ((o["subs"] as! [NSDictionary])[0]["history"]) as! [NSDictionary]
        XCTAssertEqual(sa, sb, "lo storico non guadagna chiavi in più (niente null) e conserva quelle facoltative")
        XCTAssertEqual(d.subs[0].history[1].cycle, 12)
        XCTAssertNil(d.subs[0].history[0].cycle)
    }

    func testInvalidHistoryOptionsAreDropped() throws {
        let d = try decode(#"{"v":1,"subs":[{"id":"a","name":"A","history":[{"from":"0000-01","total":1,"members":[],"cycle":5,"renewal":13,"split":"boh"}]}]}"#)
        let h = d.subs[0].history[0]
        XCTAssertNil(h.cycle); XCTAssertNil(h.renewal); XCTAssertNil(h.split)
    }

    // MARK: date e fuso orario

    func testDayISOStaysTheSameDayInOtherTimeZones() throws {
        let iso = dayISO(D(2026, 5, 1, 0, 30))
        let date = try XCTUnwrap(parseISO(iso))
        for id in ["America/New_York", "America/Los_Angeles", "Pacific/Honolulu", "Europe/Zurich", "Asia/Tokyo"] {
            guard let tz = TimeZone(identifier: id) else { continue }
            // il mezzogiorno resta nello stesso giorno solo entro 11 ore di differenza dal fuso in cui è stato scritto
            if abs(tz.secondsFromGMT(for: date) - cal.timeZone.secondsFromGMT(for: date)) > 11 * 3600 { continue }
            var c = Calendar(identifier: .gregorian); c.timeZone = tz
            let p = c.dateComponents([.year, .month, .day], from: date)
            XCTAssertEqual([p.year!, p.month!, p.day!], [2026, 6, 1], "fuso \(id)")
        }
    }

    func testDateOnlyStringIsReadAsLocalDayAndMissingDatesAreNeverEpoch() {
        XCTAssertEqual(ymd(parseISO("2026-06-01")), "2026-6-1 0:0")
        XCTAssertGreaterThan(dateOf(nil).timeIntervalSince1970, 86_400 * 365)
        XCTAssertGreaterThan(dateOf("boh").timeIntervalSince1970, 86_400 * 365)
        XCTAssertEqual(validISO("boh", "x"), "x")
        XCTAssertEqual(validISO("2026-06-01T10:00:00.000Z", "x"), "2026-06-01T10:00:00.000Z")
    }

    // MARK: importi

    func testParseAmountFormats() {
        XCTAssertEqual(parseAmount("1.234,50"), 1234.5)
        XCTAssertEqual(parseAmount("1,234.50"), 1234.5)
        XCTAssertEqual(parseAmount("1'234.50"), 1234.5)
        XCTAssertEqual(parseAmount("CHF 5,75"), 5.75)
        XCTAssertEqual(parseAmount("chf5.75"), 5.75)
        XCTAssertEqual(parseAmount("Fr. 12"), 12)
        XCTAssertEqual(parseAmount("5,75 CHF"), 5.75)
        XCTAssertEqual(parseAmount("5.75"), 5.75)
        XCTAssertEqual(parseAmount("12,5"), 12.5)
        XCTAssertEqual(parseAmount("1.200"), 1200, "gruppo di tre cifre dopo un solo separatore = migliaia")
        XCTAssertEqual(parseAmount("0.500"), 0.5)
        XCTAssertEqual(parseAmount("1.5"), 1.5)
        XCTAssertEqual(parseAmount("1.234.567,89"), 0, "oltre il massimo")
    }

    func testParseAmountRejectsGarbageAndHugeValues() {
        for bad in ["1e307", "1E3", "0x10", "inf", "nan", "-5", "abc", "", "  ", "5,7,5x", "٣"] { XCTAssertEqual(parseAmount(bad), 0, bad) }
        XCTAssertEqual(parseAmount("100000"), 100_000)
        XCTAssertEqual(parseAmount("100000.01"), 0)
        XCTAssertEqual(parseAmount("99999,95"), 99_999.95)
        XCTAssertEqual(sanitizeAmount(.infinity), 0)
        XCTAssertEqual(sanitizeAmount(.nan), 0)
        XCTAssertEqual(sanitizeAmount(1e30), MAX_AMOUNT)
        XCTAssertEqual(sanitizeAmount(-3), 0)
    }

    // MARK: storico di periodicità / rinnovo / divisione

    private func historySub() -> AppData {
        var d = AppData()
        var s = Sub(id: "s", name: "Net"); s.total = 30; s.cycle = 12; s.renewal = 3; s.split = "rate"
        s.members = [Member(name: "Anna", share: 12)]
        s.createdAt = isoString(D(2025, 0, 1, 12))
        s.history = [PriceChange(from: "0000-01", total: 10, members: [Member(name: "Anna", share: 4)], cycle: 1, renewal: 1, split: "rate"),
                     PriceChange(from: "2025-06", total: 30, members: [Member(name: "Anna", share: 12)], cycle: 12, renewal: 3, split: "rate")]
        d.subs = [s]
        return d
    }

    func testChangingCycleDoesNotRewritePastMonths() throws {
        let d = historySub()
        let may = try XCTUnwrap(d.peopleFor(2025, 4).first?.items.first)
        XCTAssertEqual(may.share, 4, "maggio 2025: ancora mensile, quota 4")
        XCTAssertEqual(may.sub.cycle, 1)
        let jun = try XCTUnwrap(d.peopleFor(2025, 5).first?.items.first)
        XCTAssertEqual(jun.sub.cycle, 12)
        XCTAssertEqual(jun.share, rappen(12.0 / 12), "da giugno: annuale a rate")
        XCTAssertEqual(terms(d.subs[0], "2025-05").cycle, 1)
        XCTAssertEqual(effSub(d.subs[0], "2025-05").renewal, 1)
        XCTAssertEqual(effSub(d.subs[0], "2025-07").renewal, 3)
    }

    func testHistoryWithoutCycleFallsBackToCurrentValues() {
        var s = Sub(id: "s", name: "N"); s.cycle = 3; s.renewal = 2; s.split = "unica"
        s.history = [PriceChange(from: "0000-01", total: 5, members: [])]
        let e = effSub(s, "2025-01")
        XCTAssertEqual(e.cycle, 3); XCTAssertEqual(e.renewal, 2); XCTAssertEqual(e.split, "unica")
        XCTAssertEqual(effSub(Sub(id: "x"), "2025-01").cycle, 1)
    }

    // MARK: notifiche senza importi

    private func notifData(lock: String, hide: Bool? = nil) -> AppData {
        var d = AppData()
        var s = Sub(id: "s1", name: "Netflix"); s.total = 40
        s.members = [Member(name: "Anna", share: 15), Member(name: "Luca", share: 10)]
        s.createdAt = isoString(D(now().y, now().mo - 2, 1, 12))
        s.billingDay = 5; s.renewalAlert = true; s.alertDays = 3
        d.subs = [s]
        var r = Reminder(); r.id = "r1"; r.day = 1; r.start = isoString(D(now().y, now().mo - 2, 1)); r.label = "Quote Netflix"
        d.reminders = [r]
        d.settings.fu = 3
        d.settings.lockMode = lock
        d.settings.hideNotif = hide
        return d
    }

    func testHideNotificationDefaultFollowsLock() {
        XCTAssertFalse(Settings().hidesNotifDetails)
        var s = Settings(); s.lockMode = "bio"
        XCTAssertTrue(s.hidesNotifDetails)
        s.lockMode = "pin"; s.hideNotif = false
        XCTAssertFalse(s.hidesNotifDetails, "scelta esplicita dell'utente")
        s.lockMode = "nessuno"; s.hideNotif = true
        XCTAssertTrue(s.hidesNotifDetails)
        XCTAssertNil(s.withoutLock().hideNotif, "non va nel backup")
        var other = Settings(); other.hideNotif = true
        var imported = Settings(); imported.keepLock(from: other)
        XCTAssertEqual(imported.hideNotif, true, "importando si tiene quello del telefono")
    }

    func testNotificationsWithLockHaveNoNamesOrAmounts() {
        let plan = notifData(lock: "pin").buildSchedule()
        XCTAssertFalse(plan.isEmpty)
        for n in plan {
            let all = n.title + "\n" + n.body + "\n" + n.actions.map { $0.title }.joined(separator: "\n")
            for secret in ["Netflix", "Anna", "Luca", "CHF", "Quote Netflix"] { XCTAssertFalse(all.contains(secret), "\(secret) in: \(all)") }
        }
        XCTAssertTrue(plan.contains { $0.actions.map { $0.title } == ["Segna tutti come pagati"] })
    }

    func testNotificationsWithoutLockKeepDetailsAndExplicitChoiceWins() {
        let open = notifData(lock: "nessuno").buildSchedule()
        XCTAssertTrue(open.contains { ($0.title + $0.body).contains("CHF") })
        XCTAssertTrue(open.contains { ($0.title + $0.body).contains("Anna") })
        let forced = notifData(lock: "nessuno", hide: true).buildSchedule()
        XCTAssertFalse(forced.contains { ($0.title + $0.body).contains("CHF") })
        let shown = notifData(lock: "pin", hide: false).buildSchedule()
        XCTAssertTrue(shown.contains { ($0.title + $0.body).contains("CHF") })
    }

    // MARK: blocco: orologio e impronta del codice

    func testClockGoingBackwardsStillLocks() {
        XCTAssertTrue(LockModel.shouldLock(wall: -5, mono: 1, delay: 0), "con 'Subito' l'ora tornata indietro non salta il blocco")
        XCTAssertTrue(LockModel.shouldLock(wall: -3600, mono: 2, delay: 300))
        XCTAssertTrue(LockModel.shouldLock(wall: 0, mono: 0, delay: 0))
        XCTAssertFalse(LockModel.shouldLock(wall: 10, mono: 10, delay: 60))
        XCTAssertTrue(LockModel.shouldLock(wall: 10, mono: 61, delay: 60), "l'orologio monotono vince se l'ora è stata spostata in avanti e indietro")
        XCTAssertTrue(LockModel.shouldLock(wall: 61, mono: nil, delay: 60))
        XCTAssertGreaterThan(LockModel.monotonicNow(), 0)
    }

    func testPinWaitRestartsWhenClockGoesBack() {
        let ud = UserDefaults.standard
        let start = Date().addingTimeInterval(3600)               // l'attesa "è iniziata" nel futuro: l'ora è tornata indietro
        ud.set(start.timeIntervalSince1970, forKey: "pinWaitStart")
        ud.set(start.addingTimeInterval(30).timeIntervalSince1970, forKey: "pinWaitUntil")
        var s = Settings(); s.lockMode = "pin"; s.pinSalt = "abc"; s.pinHash = hashPin("2580", "abc")
        let l = LockModel()
        XCTAssertFalse(l.checkPin("2580", s), "il codice giusto è rifiutato: l'attesa riparte")
        XCTAssertTrue(l.error?.contains("Troppi tentativi") ?? false)
        XCTAssertLessThanOrEqual(ud.double(forKey: "pinWaitStart"), Date().timeIntervalSince1970 + 1, "l'inizio dell'attesa è stato riportato a adesso")
    }

    func testPBKDF2KnownVector() {
        // RFC 7914, sezione 11: P="passwd", S="salt", c=1 (primi 32 byte)
        XCTAssertEqual(hashPinV2("passwd", "salt", rounds: 1), "p2$55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc")
    }

    func testNewPinHashFormat() {
        let h = hashPinV2("2580", "abc")
        XCTAssertTrue(h.hasPrefix("p2$"))
        XCTAssertEqual(h.count, 3 + 64)
        XCTAssertEqual(h, hashPinV2("2580", "abc"))
        XCTAssertNotEqual(h, hashPinV2("2580", "abd"))
        XCTAssertNotEqual(h, hashPinV2("2581", "abc"))
        XCTAssertGreaterThanOrEqual(PIN_ROUNDS, 150_000)
        XCTAssertNotEqual(newPinSalt(), newPinSalt())
    }

    func testLegacyPinStillUnlocksAndIsUpgraded() {
        var s = Settings(); s.lockMode = "pin"; s.lock = true; s.pinSalt = "abc"; s.pinHash = hashPin("2580", "abc")
        XCTAssertTrue(pinMatches("2580", s))
        XCTAssertFalse(pinMatches("0000", s))
        var already = s; already.pinHash = "p2$00"
        XCTAssertNil(pinUpgrade("2580", already), "già nel formato nuovo: niente da migrare")
        var got: (salt: String, hash: String)? = nil
        XCTAssertFalse(LockModel().checkPin("0000", s, upgrade: { got = ($0, $1) }))
        XCTAssertNil(got, "un codice sbagliato non migra niente")
        resetLockDefaults()
        XCTAssertTrue(LockModel().checkPin("2580", s, upgrade: { got = ($0, $1) }), "il codice esistente sblocca ancora")
        XCTAssertNotNil(got)
        XCTAssertTrue(got?.hash.hasPrefix("p2$") ?? false)
        XCTAssertNotEqual(got?.salt, "abc", "nuovo sale")
        // salvato il nuovo formato: sblocca ancora, e non migra una seconda volta
        s.pinSalt = got!.salt; s.pinHash = got!.hash
        XCTAssertTrue(pinMatches("2580", s))
        XCTAssertFalse(pinMatches("2581", s))
        var again = false
        XCTAssertTrue(LockModel().checkPin("2580", s, upgrade: { _, _ in again = true }))
        XCTAssertFalse(again)
        XCTAssertFalse(pinMatches("2580", Settings()), "senza impronta non si sblocca mai")
    }

    // MARK: database

    func testSaveReportsFailureAndKeepsOldData() {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("c37-\(UUID().uuidString).sqlite")
        let db = Database(url: url)
        var ok = AppData(); var a = Sub(id: "a", name: "A"); a.total = 5; ok.subs = [a]
        XCTAssertTrue(db.save(ok))
        var bad = AppData(); var b = Sub(id: "b", name: "B"); b.total = .nan; bad.subs = [b]
        XCTAssertFalse(db.save(bad))
        XCTAssertEqual(Database(url: url).load().subs.map(\.id), ["a"])
        XCTAssertTrue(db.save(ok), "dopo un errore il database è di nuovo utilizzabile (nessuna transazione rimasta aperta)")
    }
}
