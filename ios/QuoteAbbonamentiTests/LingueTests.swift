import XCTest
@testable import QuoteAbbonamenti

/// Prove delle lingue (parte logica): i valori attesi sono SCRITTI QUI e arrivano dalla versione web (test/lingue/04-date.js,
/// messageFor e notificationText eseguiti nel browser con gli stessi dati), non dal codice che si prova.
final class LingueTests: XCTestCase {
    private let tutte: [AppLang] = [.it, .en, .de, .fr, .es]

    override func tearDown() { AppLang.forced = nil; super.tearDown() }

    // MARK: la lingua del telefono

    func testPickLang() {
        XCTAssertEqual(pickLang(["it-CH"]), .it)
        XCTAssertEqual(pickLang(["it"]), .it)
        XCTAssertEqual(pickLang(["it-IT"]), .it)
        XCTAssertEqual(pickLang(["en-US"]), .en)
        XCTAssertEqual(pickLang(["en-GB"]), .en)
        XCTAssertEqual(pickLang(["de-AT"]), .de)
        XCTAssertEqual(pickLang(["de-CH"]), .de)
        XCTAssertEqual(pickLang(["fr-CA"]), .fr)
        XCTAssertEqual(pickLang(["fr-CH"]), .fr)
        XCTAssertEqual(pickLang(["es-MX"]), .es)
        XCTAssertEqual(pickLang(["es-419"]), .es)
        XCTAssertEqual(pickLang(["DE-at"]), .de, "maiuscole e minuscole non contano")
        XCTAssertEqual(pickLang(["fr_CA"]), .fr, "anche con il trattino basso")
        XCTAssertEqual(pickLang(["pt-BR"]), .en, "non previsto: English")
        XCTAssertEqual(pickLang(["ja"]), .en)
        XCTAssertEqual(pickLang(["zh-Hans-CN"]), .en)
        XCTAssertEqual(pickLang([]), .en, "elenco vuoto: English")
        XCTAssertEqual(pickLang([""]), .en)
        XCTAssertEqual(pickLang(["pt-BR", "de-CH", "it"]), .de, "la prima lingua prevista dell'elenco")
        XCTAssertEqual(pickLang(["ja", "pt"]), .en)
    }

    func testCurrentFollowsForcedAndTestsStayItalian() {
        AppLang.forced = nil
        XCTAssertEqual(AppLang.current, .it, "dentro le prove, senza scelta esplicita, vale l'italiano (le prove storiche sono in italiano)")
        AppLang.forced = .de
        XCTAssertEqual(AppLang.current, .de)
        XCTAssertEqual(MONTHS[10], "November")
        XCTAssertEqual(WD[4], "Do")
        XCTAssertEqual(WDL[4], "Donnerstag")
        XCTAssertEqual(fmtShort(D(2026, 10, 19)), "Do 19. Nov")
        XCTAssertEqual(fmtDM(D(2026, 10, 19)), "19. Nov")
        XCTAssertEqual(fmtDate(D(2026, 10, 19)), "Donnerstag, 19. November 2026")
        XCTAssertEqual(withYear(D(2026, 10, 19)), "Do 19. Nov 2026")
        AppLang.forced = nil
        XCTAssertEqual(MONTHS[10], "novembre")
    }

    // MARK: mesi e giorni
    private let mesi: [AppLang: [String]] = [
        .it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
        .en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
        .de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
        .fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
        .es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
    ]
    private let mesiCorti: [AppLang: [String]] = [
        .it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
        .en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        .de: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
        .fr: ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"],
        .es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
    ]
    private let giorni: [AppLang: [String]] = [
        .it: ["dom", "lun", "mar", "mer", "gio", "ven", "sab"],
        .en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        .de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
        .fr: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"],
        .es: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]
    ]
    private let giorniLunghi: [AppLang: [String]] = [
        .it: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
        .en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        .de: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
        .fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
        .es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
    ]

    func testMesiEGiorniNelleCinqueLingue() {
        for l in tutte {
            XCTAssertEqual(months(l), mesi[l], "mesi \(l)")
            XCTAssertEqual(monthsShort(l), mesiCorti[l], "mesi corti \(l)")
            XCTAssertEqual(wd(l), giorni[l], "giorni \(l)")
            XCTAssertEqual(wdl(l), giorniLunghi[l], "giorni lunghi \(l)")
            XCTAssertEqual(months(l).count, 12); XCTAssertEqual(wd(l).count, 7); XCTAssertEqual(wdl(l).count, 7)
        }
        XCTAssertEqual(MONTHS, mesi[.it], "i nomi globali restano italiani senza altra lingua")
        XCTAssertEqual(WD, giorni[.it]); XCTAssertEqual(WDL, giorniLunghi[.it])
    }

    /// [fmtShort, fmtDM, fmtLong, fmtDate, withYear]: valori di test/lingue/04-date.js (giovedì 19 novembre 2026 e lunedì 2 marzo 2026).
    private let date19: [AppLang: [String]] = [
        .it: ["gio 19 nov", "19 nov", "19 novembre", "giovedì 19 novembre 2026", "gio 19 nov 2026"],
        .en: ["Thu 19 Nov", "19 Nov", "19 November", "Thursday 19 November 2026", "Thu 19 Nov 2026"],
        .de: ["Do 19. Nov", "19. Nov", "19. November", "Donnerstag, 19. November 2026", "Do 19. Nov 2026"],
        .fr: ["jeu 19 nov", "19 nov", "19 novembre", "jeudi 19 novembre 2026", "jeu 19 nov 2026"],
        .es: ["jue 19 nov", "19 nov", "19 de noviembre", "jueves, 19 de noviembre de 2026", "jue 19 nov 2026"]
    ]
    private let date2: [AppLang: [String]] = [
        .it: ["lun 2 mar", "2 mar", "2 marzo", "lunedì 2 marzo 2026", "lun 2 mar 2026"],
        .en: ["Mon 2 Mar", "2 Mar", "2 March", "Monday 2 March 2026", "Mon 2 Mar 2026"],
        .de: ["Mo 2. Mär", "2. Mär", "2. März", "Montag, 2. März 2026", "Mo 2. Mär 2026"],
        .fr: ["lun 2 mars", "2 mars", "2 mars", "lundi 2 mars 2026", "lun 2 mars 2026"],
        .es: ["lun 2 mar", "2 mar", "2 de marzo", "lunes, 2 de marzo de 2026", "lun 2 mar 2026"]
    ]

    func testDateNelleCinqueLingue() {
        for (d, att) in [(D(2026, 10, 19), date19), (D(2026, 2, 2), date2)] {
            for l in tutte {
                let a = att[l]!
                XCTAssertEqual(fmtShort(d, lang: l), a[0], "fmtShort \(l)")
                XCTAssertEqual(fmtDM(d, lang: l), a[1], "fmtDM \(l)")
                XCTAssertEqual(fmtLong(d, lang: l), a[2], "fmtLong \(l)")
                XCTAssertEqual(fmtDate(d, lang: l), a[3], "fmtDate \(l)")
                XCTAssertEqual(withYear(d, lang: l), a[4], "withYear \(l)")
            }
        }
        // Senza lingua: l'italiano di sempre (le prove storiche)
        XCTAssertEqual(fmtDM(D(2027, 0, 3)), "3 gen")
        XCTAssertEqual(fmtShort(D(2026, 10, 19)), "gio 19 nov")
        XCTAssertEqual(fmtDate(D(2026, 10, 19)), "giovedì 19 novembre 2026")
    }

    // MARK: il messaggio per gli amici

    private func item(_ name: String, _ share: Double, late: Int, due: Date, y: Int, m: Int) -> Item {
        Item(sub: Sub(id: "id-\(name)", name: name), share: share, paid: nil, due: due, late: late, y: y, m: m)
    }
    private let luca = Person(key: "luca", name: "Luca")

    /// Due quote del mese (una in ritardo), due mesi passati, TWINT e firma: i testi del web (messageFor nel browser, 19 novembre 2026).
    private let messaggioA: [AppLang: String] = [
        .it: "Ciao Luca! Quote abbonamenti di novembre 2026:\n• Netflix: CHF 10.00\n• Spotify: CHF 5.75\nMesi passati ancora da pagare:\n• Hulu (settembre): CHF 5.75\n• Disney (dicembre 2025): CHF 3.00\nTotale: CHF 24.50.\nEra da pagare entro gio 5 nov.\nPuoi mandarmeli qui: 079 123 45 67. Grazie!\nPiero",
        .en: "Hi Luca! Subscription shares for November 2026:\n• Netflix: CHF 10.00\n• Spotify: CHF 5.75\nPast months still to pay:\n• Hulu (September): CHF 5.75\n• Disney (December 2025): CHF 3.00\nTotal: CHF 24.50.\nIt was due by Thu 5 Nov.\nYou can send it to me here: 079 123 45 67. Thanks!\nPiero",
        .de: "Hallo Luca! Abo-Anteile für November 2026:\n• Netflix: CHF 10.00\n• Spotify: CHF 5.75\nFrühere Monate, die noch offen sind:\n• Hulu (September): CHF 5.75\n• Disney (Dezember 2025): CHF 3.00\nTotal: CHF 24.50.\nWar bis Do 5. Nov fällig.\nDu kannst sie mir hier schicken: 079 123 45 67. Danke!\nPiero",
        .fr: "Salut Luca ! Parts d'abonnements de novembre 2026 :\n• Netflix: CHF 10.00\n• Spotify: CHF 5.75\nMois passés encore à payer :\n• Hulu (septembre): CHF 5.75\n• Disney (décembre 2025): CHF 3.00\nTotal : CHF 24.50.\nIl fallait payer au plus tard le jeu 5 nov.\nTu peux me les envoyer ici : 079 123 45 67. Merci !\nPiero",
        .es: "¡Hola Luca! Partes de suscripciones de noviembre 2026:\n• Netflix: CHF 10.00\n• Spotify: CHF 5.75\nMeses pasados aún por pagar:\n• Hulu (septiembre): CHF 5.75\n• Disney (diciembre 2025): CHF 3.00\nTotal: CHF 24.50.\nHabía que pagar a más tardar el jue 5 nov.\nPuedes enviármelos aquí: 079 123 45 67. ¡Gracias!\nPiero"
    ]
    /// Niente da pagare nel mese, un mese passato, senza TWINT né firma.
    private let messaggioB: [AppLang: String] = [
        .it: "Ciao Luca! Quote abbonamenti ancora da pagare:\n• Hulu (settembre): CHF 5.75\nTotale: CHF 5.75.\nPuoi mandarmeli quando riesci? Grazie!",
        .en: "Hi Luca! Subscription shares still to pay:\n• Hulu (September): CHF 5.75\nTotal: CHF 5.75.\nCan you send it when you can? Thanks!",
        .de: "Hallo Luca! Abo-Anteile, die noch offen sind:\n• Hulu (September): CHF 5.75\nTotal: CHF 5.75.\nKannst du sie mir schicken, wenn du Zeit hast? Danke!",
        .fr: "Salut Luca ! Parts d'abonnements encore à payer :\n• Hulu (septembre): CHF 5.75\nTotal : CHF 5.75.\nTu peux me les envoyer quand tu peux ? Merci !",
        .es: "¡Hola Luca! Partes de suscripciones aún por pagar:\n• Hulu (septiembre): CHF 5.75\nTotal: CHF 5.75.\n¿Puedes enviármelos cuando puedas? ¡Gracias!"
    ]

    func testMessageForNelleCinqueLingue() {
        var d = AppData()
        let owed = [item("Netflix", 10, late: 14, due: D(2026, 10, 5), y: 2026, m: 10), item("Spotify", 5.75, late: 0, due: D(2026, 10, 20), y: 2026, m: 10)]
        let past = [item("Hulu", 5.75, late: 0, due: D(2026, 8, 5), y: 2026, m: 8), item("Disney", 3, late: 0, due: D(2025, 11, 5), y: 2025, m: 11)]
        d.settings.twint = " 079 123 45 67 "; d.settings.sign = " Piero "
        for l in tutte { XCTAssertEqual(d.messageFor(luca, owed, 2026, 10, past: past, lang: l), messaggioA[l], "messaggio A \(l)") }
        d.settings.twint = "  "; d.settings.sign = ""
        let hulu = [item("Hulu", 5.75, late: 0, due: D(2026, 8, 5), y: 2026, m: 8)]
        for l in tutte { XCTAssertEqual(d.messageFor(luca, [], 2026, 10, past: hulu, lang: l), messaggioB[l], "messaggio B \(l)") }
    }

    func testMessageForSenzaLinguaUsaLaLinguaCorrente() {
        var d = AppData(); d.settings.twint = ""; d.settings.sign = ""
        let owed = [item("Netflix", 10, late: 0, due: D(2026, 10, 5), y: 2026, m: 10)]
        XCTAssertTrue(d.messageFor(luca, owed, 2026, 10).hasPrefix("Ciao Luca! Quote abbonamenti di novembre 2026:"))
        AppLang.forced = .en
        XCTAssertTrue(d.messageFor(luca, owed, 2026, 10).hasPrefix("Hi Luca! Subscription shares for November 2026:"))
        AppLang.forced = .de
        XCTAssertTrue(d.messageFor(luca, owed, 2026, 10).hasPrefix("Hallo Luca! Abo-Anteile für November 2026:"))
        XCTAssertFalse(d.messageFor(luca, owed, 2026, 10).contains("ß"), "tedesco svizzero: niente ß")
    }

    // MARK: notifiche

    private func notifSample() -> AppData {
        var d = AppData()
        var s = Sub(id: "s1", name: "Netflix"); s.total = 40
        s.members = [Member(name: "Anna", share: 15), Member(name: "Luca", share: 10)]
        s.createdAt = isoString(D(2026, 0, 1, 12))
        var n = Sub(id: "s2", name: "Spotify"); n.total = 10
        n.createdAt = isoString(D(2026, 0, 1, 12))
        d.subs = [s, n]
        return d
    }
    /// notificationText di web: Netflix (Anna 15 e Luca 10 da pagare), senza chi paga (rinnovo di Spotify) e la versione senza nomi.
    private let notifTitolo: [AppLang: String] = [
        .it: "Da incassare: CHF 25.00",
        .en: "To collect: CHF 25.00",
        .de: "Offen: CHF 25.00",
        .fr: "À encaisser : CHF 25.00",
        .es: "Por cobrar: CHF 25.00"
    ]
    private let notifCorpo: [AppLang: String] = [
        .it: "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\nTocca per segnare chi ha pagato.",
        .en: "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\nTap to mark who has paid.",
        .de: "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\nTippe, um zu markieren, wer bezahlt hat.",
        .fr: "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\nAppuie pour marquer qui a payé.",
        .es: "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\nToca para marcar quién ha pagado."
    ]
    private let rinnoviTitolo: [AppLang: String] = [
        .it: "Rinnovo abbonamenti",
        .en: "Subscription renewals",
        .de: "Abo-Verlängerungen",
        .fr: "Renouvellement des abonnements",
        .es: "Renovaciones de suscripciones"
    ]
    private let azioni: [AppLang: [String]] = [
        .it: ["Anna ha pagato", "Luca ha pagato", "Hanno pagato tutti"],
        .en: ["Anna paid", "Luca paid", "Everyone has paid"],
        .de: ["Anna hat bezahlt", "Luca hat bezahlt", "Alle haben bezahlt"],
        .fr: ["Anna a payé", "Luca a payé", "Tout le monde a payé"],
        .es: ["Anna ha pagado", "Luca ha pagado", "Todos han pagado"]
    ]
    private let azioneSenzaNomi: [AppLang: String] = [
        .it: "Segna tutti come pagati",
        .en: "Mark all as paid",
        .de: "Alles bezahlt markieren",
        .fr: "Tout marquer comme payé",
        .es: "Marcar todo como pagado"
    ]

    func testNotificationTextNelleCinqueLingue() {
        let d = notifSample()
        for l in tutte {
            guard let t = d.notificationText([d.subs[0]], 2026, 10, lang: l) else { return XCTFail("nessun testo \(l)") }
            XCTAssertEqual(t.title, notifTitolo[l], "titolo \(l)")
            XCTAssertEqual(t.body, notifCorpo[l], "corpo \(l)")
            guard let r = d.notificationText([d.subs[1]], 2026, 10, lang: l) else { return XCTFail("nessun rinnovo \(l)") }
            XCTAssertEqual(r.title, rinnoviTitolo[l], "titolo rinnovo \(l)")
            XCTAssertEqual(r.body, "Spotify")
        }
        XCTAssertEqual(d.notificationText([d.subs[0]], 2026, 10)?.title, "Da incassare: CHF 25.00", "senza lingua: italiano")
    }

    func testNotifActionsNelleCinqueLingue() {
        let d = notifSample()
        for l in tutte {
            XCTAssertEqual(d.notifActions([d.subs[0]], 2026, 9, lang: l).map { $0.title }, azioni[l], "azioni \(l)")
            XCTAssertEqual(d.notifActions([d.subs[0]], 2026, 9, hide: true, lang: l).map { $0.title }, [azioneSenzaNomi[l]!], "azione senza nomi \(l)")
        }
        XCTAssertEqual(d.notifActions([d.subs[0]], 2026, 9, hide: true).map { $0.title }, ["Segna tutti come pagati"], "in italiano resta com'era")
    }

    // MARK: notifiche programmate (promemoria, solleciti, prove, rinnovi)

    private func scheduleData(lock: String) -> AppData {
        var d = AppData()
        var s = Sub(id: "s1", name: "Netflix"); s.total = 40
        s.members = [Member(name: "Anna", share: 15), Member(name: "Luca", share: 10)]
        s.createdAt = isoString(D(now().y, now().mo - 2, 1, 12))
        var r = Reminder(); r.id = "r1"; r.day = 1; r.start = isoString(D(now().y, now().mo - 2, 1)); r.label = "Quote Netflix"
        d.subs = [s]; d.reminders = [r]
        d.settings.fu = 3
        d.settings.lockMode = lock
        return d
    }
    /// "Aperte" (senza codice): titolo e testo del sollecito e del promemoria.
    private let sollecitoTitolo: [AppLang: String] = [
        .it: "Ancora da incassare: CHF 25.00",
        .en: "Still to collect: CHF 25.00",
        .de: "Noch offen: CHF 25.00",
        .fr: "Encore à encaisser : CHF 25.00",
        .es: "Aún por cobrar: CHF 25.00"
    ]
    private let sollecitoCoda: [AppLang: String] = [
        .it: "Tocca per mandare un sollecito.",
        .en: "Tap to send a nudge.",
        .de: "Tippe, um nachzufragen.",
        .fr: "Appuie pour envoyer une relance.",
        .es: "Toca para reclamar el pago."
    ]
    /// Con il codice (notifiche senza nomi né importi): i testi sono quelli del web (in italiano restano quelli di sempre).
    private let sollecitoSenzaNomi: [AppLang: String] = [
        .it: "Qualcuno non ha ancora pagato. Tocca per mandare un sollecito.",
        .en: "Open the app to send a nudge.",
        .de: "Öffne die App, um nachzufragen.",
        .fr: "Ouvre l'app pour envoyer une relance.",
        .es: "Abre la app para reclamar el pago."
    ]
    private let promemoriaSenzaNomi: [AppLang: String] = [
        .it: "Controlla chi deve ancora pagare.",
        .en: "Open the app to see who needs to pay.",
        .de: "Öffne die App, um zu sehen, wer zahlen muss.",
        .fr: "Ouvre l'app pour voir qui doit payer.",
        .es: "Abre la app para ver quién debe pagar."
    ]

    func testPromemoriaESollecitiNelleCinqueLingue() {
        let open = scheduleData(lock: "nessuno"), locked = scheduleData(lock: "pin")
        for l in tutte {
            let plan = open.buildSchedule(lang: l)
            let corpoSollecito: String = "Anna: CHF 15.00 (Netflix)\nLuca: CHF 10.00 (Netflix)\n" + sollecitoCoda[l]!
            XCTAssertTrue(plan.contains { $0.title == sollecitoTitolo[l] && $0.body == corpoSollecito }, "sollecito \(l): \(elenco(plan))")
            XCTAssertTrue(plan.contains { $0.title == "Quote Netflix" && $0.body == notifCorpo[l] }, "promemoria \(l)")
            XCTAssertTrue(plan.contains { $0.actions.map { $0.title } == azioni[l]! }, "pulsanti \(l)")
            let hidden = locked.buildSchedule(lang: l)
            XCTAssertTrue(hidden.contains { $0.title == "Remabo" && $0.body == promemoriaSenzaNomi[l] }, "promemoria senza nomi \(l)")
            XCTAssertTrue(hidden.contains { $0.title == "Remabo" && $0.body == sollecitoSenzaNomi[l] }, "sollecito senza nomi \(l)")
            XCTAssertTrue(hidden.contains { $0.actions.map { $0.title } == [azioneSenzaNomi[l]!] }, "pulsante senza nomi \(l)")
            for n in hidden {
                let all = n.title + "\n" + n.body + "\n" + n.actions.map { $0.title }.joined(separator: "\n")
                for secret in ["Netflix", "Anna", "Luca", "CHF"] { XCTAssertFalse(all.contains(secret), "\(secret) in \(l): \(all)") }
            }
        }
    }

    private let provaTitolo: [AppLang: String] = [
        .it: "La prova di {0} finisce {1}",
        .en: "The {0} trial ends {1}",
        .de: "Die Testphase von {0} endet am {1}",
        .fr: "L'essai de {0} se termine le {1}",
        .es: "La prueba de {0} termina el {1}"
    ]
    private let provaTitoloSenzaNomi: [AppLang: String] = [
        .it: "Una prova gratuita finisce {0}",
        .en: "A free trial ends {0}",
        .de: "Eine Testphase endet am {0}",
        .fr: "Un essai gratuit se termine le {0}",
        .es: "Una prueba gratuita termina el {0}"
    ]
    private let provaCorpo: [AppLang: String] = [
        .it: "Dopo costerà {0}. Se non ti interessa, disdici prima di quella data.",
        .en: "After that it will cost {0}. If you're not interested, cancel before that date.",
        .de: "Danach kostet es {0}. Wenn es dich nicht interessiert, kündige vor diesem Datum.",
        .fr: "Ensuite ça coûtera {0}. Si ça ne t'intéresse pas, résilie avant cette date.",
        .es: "Después costará {0}. Si no te interesa, date de baja antes de esa fecha."
    ]
    private let provaCorpoSenzaNomi: [AppLang: String] = [
        .it: "Se non ti interessa, disdici prima di quella data.",
        .en: "Open the app for details and to cancel in time.",
        .de: "Öffne die App für Details und um rechtzeitig zu kündigen.",
        .fr: "Ouvre l'app pour les détails et pour résilier à temps.",
        .es: "Abre la app para ver los detalles y dar de baja a tiempo."
    ]
    private let alMese: [AppLang: String] = [
        .it: "al mese",
        .en: "per month",
        .de: "pro Monat",
        .fr: "par mois",
        .es: "al mes"
    ]

    private func elenco(_ plan: [PlannedNote]) -> String { plan.map { $0.title + " | " + $0.body }.joined(separator: " // ") }

    private func fill(_ t: String, _ v: [String]) -> String {
        var r = t
        for (i, x) in v.enumerated() { r = r.replacingOccurrences(of: "{\(i)}", with: x) }
        return r
    }

    func testProvaGratuitaNelleCinqueLingue() {
        var d = AppData()
        var s = Sub(id: "t", name: "Prova"); s.total = 10; s.alertDays = 5
        let end = D(now().y, now().mo, now().d + 20)
        s.trialEnd = isoString(end)
        d.subs = [s]
        for l in tutte {
            let plan = d.buildSchedule(lang: l)
            let titolo = fill(provaTitolo[l]!, ["Prova", fmtShort(end, lang: l)])
            let corpo = fill(provaCorpo[l]!, ["CHF 10.00 " + alMese[l]!])
            XCTAssertTrue(plan.contains { $0.title == titolo && $0.body == corpo }, "prova \(l): \(elenco(plan))")
        }
        d.settings.lockMode = "pin"
        for l in tutte {
            let plan = d.buildSchedule(lang: l)
            let titolo = fill(provaTitoloSenzaNomi[l]!, [fmtShort(end, lang: l)])
            XCTAssertTrue(plan.contains { $0.title == titolo && $0.body == provaCorpoSenzaNomi[l] }, "prova senza nomi \(l)")
        }
    }

    private let rinnovoTitolo: [AppLang: String] = [
        .it: "{0} si rinnova {1}",
        .en: "{0} renews {1}",
        .de: "{0} verlängert sich am {1}",
        .fr: "{0} se renouvelle le {1}",
        .es: "{0} se renueva el {1}"
    ]
    private let rinnovoSenza: [AppLang: String] = [
        .it: "Costo {0}. Se vuoi disdire, fallo entro {1}.",
        .en: "Price {0}. If you want to cancel, do it by {1}.",
        .de: "Preis {0}. Wenn du kündigen willst, tu das bis {1}.",
        .fr: "Prix {0}. Si tu veux résilier, fais-le d'ici le {1}.",
        .es: "Precio {0}. Si quieres darla de baja, hazlo a más tardar el {1}."
    ]
    private let rinnovoUnGiorno: [AppLang: String] = [
        .it: "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorno).",
        .en: "Price {1}. You have until {2} to cancel ({0} day's notice).",
        .de: "Preis {1}. Zum Kündigen hast du Zeit bis {2} (Frist: {0} Tag).",
        .fr: "Prix {1}. Tu as jusqu'au {2} pour résilier (préavis de {0} jour).",
        .es: "Precio {1}. Tienes hasta el {2} para dar de baja (preaviso de {0} día)."
    ]
    private let rinnovoPiuGiorni: [AppLang: String] = [
        .it: "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni).",
        .en: "Price {1}. You have until {2} to cancel ({0} days' notice).",
        .de: "Preis {1}. Zum Kündigen hast du Zeit bis {2} (Frist: {0} Tage).",
        .fr: "Prix {1}. Tu as jusqu'au {2} pour résilier (préavis de {0} jours).",
        .es: "Precio {1}. Tienes hasta el {2} para dar de baja (preaviso de {0} días)."
    ]
    private let rinnovoTitoloSenzaNomi: [AppLang: String] = [
        .it: "Un abbonamento si rinnova {0}",
        .en: "A subscription renews {0}",
        .de: "Ein Abo verlängert sich am {0}",
        .fr: "Un abonnement se renouvelle le {0}",
        .es: "Una suscripción se renueva el {0}"
    ]
    private let rinnovoCorpoSenzaNomi: [AppLang: String] = [
        .it: "Per disdire hai tempo fino a {0}.",
        .en: "You have until {0} to cancel. Open the app for details.",
        .de: "Du kannst bis {0} kündigen. Öffne die App für Details.",
        .fr: "Tu as jusqu'au {0} pour résilier. Ouvre l'app pour les détails.",
        .es: "Tienes hasta el {0} para dar de baja. Abre la app para ver los detalles."
    ]

    func testRinnovoNelleCinqueLingue() {
        for notice in [0, 1, 10] {
            var d = AppData()
            var s = Sub(id: "r", name: "Rivista"); s.total = 40; s.billingDay = 5; s.renewalAlert = true; s.alertDays = 3; s.notice = notice
            d.subs = [s]
            for lock in ["nessuno", "pin"] {
                d.settings.lockMode = lock
                for l in tutte {
                    let plan = d.buildSchedule(lang: l)
                    var from = now(), verificati = 0
                    for _ in 0..<2 {
                        guard let c = nextCharge(s, from: from) else { break }
                        from = D(c.y, c.mo, c.d + 1)
                        if alertDate(c, notice, 3) <= now() { continue }
                        let dl = fmtDate(cancelDeadline(c, notice), lang: l)
                        let titolo: String, corpo: String
                        if lock == "pin" {
                            titolo = fill(rinnovoTitoloSenzaNomi[l]!, [fmtShort(c, lang: l)])
                            corpo = fill(rinnovoCorpoSenzaNomi[l]!, [dl])
                        } else {
                            titolo = fill(rinnovoTitolo[l]!, ["Rivista", fmtShort(c, lang: l)])
                            let prezzo = "CHF 40.00 " + alMese[l]!
                            corpo = notice == 0 ? fill(rinnovoSenza[l]!, [prezzo, dl]) : fill(notice == 1 ? rinnovoUnGiorno[l]! : rinnovoPiuGiorni[l]!, [String(notice), prezzo, dl])
                        }
                        XCTAssertTrue(plan.contains { $0.title == titolo && $0.body == corpo }, "rinnovo \(l) preavviso \(notice) \(lock): \(elenco(plan))")
                        verificati += 1
                    }
                    XCTAssertGreaterThan(verificati, 0, "almeno un rinnovo da verificare")
                }
            }
        }
    }

    // MARK: quando arriva un promemoria

    private let unaVolta: [AppLang: String] = [
        .it: "Una volta: {0} alle {1}",
        .en: "Once: {0} at {1}",
        .de: "Einmalig: am {0} um {1}",
        .fr: "Une fois : {0} à {1}",
        .es: "Una vez: {0} a las {1}"
    ]
    private let ultimoGiorno: [AppLang: String] = [
        .it: "L'ultimo giorno del mese alle {0}",
        .en: "The last day of the month at {0}",
        .de: "Am letzten Tag des Monats um {0}",
        .fr: "Le dernier jour du mois à {0}",
        .es: "El último día del mes a las {0}"
    ]
    private let giornoOUltimo: [AppLang: String] = [
        .it: "Il {0} (o l'ultimo giorno) alle {1}",
        .en: "Day {0} (or the last day) at {1}",
        .de: "Am {0}. (oder am letzten Tag) um {1}",
        .fr: "Le {0} (ou le dernier jour) à {1}",
        .es: "El {0} (o el último día) a las {1}"
    ]
    private let giornoDelMese: [AppLang: String] = [
        .it: "Il {0} del mese alle {1}",
        .en: "Day {0} of the month at {1}",
        .de: "Am {0}. des Monats um {1}",
        .fr: "Le {0} du mois à {1}",
        .es: "El {0} de cada mes a las {1}"
    ]

    func testWhenTextNelleCinqueLingue() {
        var r = Reminder(); r.h = 9; r.m = 5
        for l in tutte {
            r.rep = "mese"; r.day = 5
            XCTAssertEqual(whenText(r, lang: l), fill(giornoDelMese[l]!, ["5", "09:05"]), "giorno \(l)")
            r.day = 31
            XCTAssertEqual(whenText(r, lang: l), fill(giornoOUltimo[l]!, ["31", "09:05"]), "31 \(l)")
            r.day = 0
            XCTAssertEqual(whenText(r, lang: l), fill(ultimoGiorno[l]!, ["09:05"]), "ultimo giorno \(l)")
            r.rep = "una"; r.onceY = 2026; r.onceM = 10
            XCTAssertEqual(whenText(r, lang: l), fill(unaVolta[l]!, [withYear(occurrence(r, 2026, 10), lang: l), "09:05"]), "una volta \(l)")
        }
        r.rep = "mese"; r.day = 5
        XCTAssertEqual(whenText(r), "Il 5 del mese alle 09:05", "in italiano com'era")
        r.day = 0; XCTAssertEqual(whenText(r), "L'ultimo giorno del mese alle 09:05")
        r.day = 30; XCTAssertEqual(whenText(r), "Il 30 (o l'ultimo giorno) alle 09:05")
    }

    // MARK: plurali, segnaposto, lingua mancante

    private let unPagamento: [AppLang: String] = [
        .it: "Pagamento segnato dalla notifica",
        .en: "Payment marked from the notification",
        .de: "Zahlung per Benachrichtigung markiert",
        .fr: "Paiement marqué depuis la notification",
        .es: "Pago marcado desde la notificación"
    ]
    private let piuPagamenti: [AppLang: String] = [
        .it: "{0} pagamenti segnati dalla notifica",
        .en: "{0} payments marked from the notification",
        .de: "{0} Zahlungen per Benachrichtigung markiert",
        .fr: "{0} paiements marqués depuis la notification",
        .es: "{0} pagos marcados desde la notificación"
    ]

    func testPluraliConZeroUnoDueCinque() {
        for l in tutte {
            let un = unPagamento[l]!
            let molti = piuPagamenti[l]!
            XCTAssertEqual(Tn(1, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", lang: l), un, "1 \(l)")
            for n in [0, 2, 5] {
                XCTAssertEqual(Tn(n, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica", lang: l), molti.replacingOccurrences(of: "{0}", with: String(n)), "\(n) \(l)")
            }
        }
        // Regola del francese: 0 e' singolare solo se il singolare ha {0}; le altre lingue: 0 e' plurale
        XCTAssertEqual(Tn(0, "{0} persona", "{0} persone", lang: .fr), "0 persona")
        XCTAssertEqual(Tn(0, "Una persona", "{0} persone", lang: .fr), "0 persone")
        XCTAssertEqual(Tn(0, "{0} persona", "{0} persone", lang: .en), "0 persone")
        XCTAssertEqual(Tn(0, "{0} persona", "{0} persone", lang: .de), "0 persone")
        XCTAssertEqual(Tn(1, "{0} persona", "{0} persone", lang: .fr), "1 persona")
        XCTAssertEqual(Tn(2, "{0} persona", "{0} persone", lang: .fr), "2 persone")
        XCTAssertEqual(Tn(5, "{0} persona", "{0} persone", lang: .it), "5 persone")
        // Il numero e gli altri valori: {0} = n, {1}... = i valori dopo
        XCTAssertEqual(Tn(10, "Costo {1} (preavviso di {0} giorno).", "Costo {1} (preavviso di {0} giorni).", lang: .it, "CHF 40.00"), "Costo CHF 40.00 (preavviso di 10 giorni).")
        XCTAssertEqual(Tn(1, "Costo {1} (preavviso di {0} giorno).", "Costo {1} (preavviso di {0} giorni).", lang: .it, "CHF 40.00"), "Costo CHF 40.00 (preavviso di 1 giorno).")
    }

    func testSegnapostoEFallback() {
        XCTAssertEqual(T("Totale: {0}.", lang: .it, "CHF 5.00"), "Totale: CHF 5.00.")
        XCTAssertEqual(T("Totale: {0}.", lang: .en, "CHF 5.00"), "Total: CHF 5.00.")
        XCTAssertEqual(T("Totale: {0}.", lang: .de, "CHF 5.00"), "Total: CHF 5.00.")
        XCTAssertEqual(T("Totale: {0}.", lang: .fr, "CHF 5.00"), "Total : CHF 5.00.")
        XCTAssertEqual(T("Ciao {0}! Quote abbonamenti di {1} {2}:", lang: .it, "A", "B", 3), "Ciao A! Quote abbonamenti di B 3:")
        // Chiave senza traduzione: resta il testo italiano, con i valori
        XCTAssertEqual(T("Una frase mai tradotta {0} e {1}", lang: .de, "x", 2), "Una frase mai tradotta x e 2")
        XCTAssertEqual(T("Una frase mai tradotta {0} e {1}", lang: .en, "x", 2), "Una frase mai tradotta x e 2")
        // Segnaposto senza valore resta com'e'; senza valori il testo non cambia; un valore con {1} non si sostituisce di nuovo
        XCTAssertEqual(T("A {0} e {1}", lang: .it, "x"), "A x e {1}")
        XCTAssertEqual(T("A {0} e {1}", lang: .it), "A {0} e {1}")
        XCTAssertEqual(T("A {0} e {1}", lang: .it, "{1}", "y"), "A {1} e y")
        XCTAssertEqual(T("Graffe { e } e {x} e {0", lang: .it, "q"), "Graffe { e } e {x} e {0")
        // Tx: l'italiano di sempre, le altre lingue come sul web
        XCTAssertEqual(Tx("Solo italiano {0}", web: "Totale: {0}.", lang: .it, "1"), "Solo italiano 1")
        XCTAssertEqual(Tx("Solo italiano {0}", web: "Totale: {0}.", lang: .en, "1"), "Total: 1.")
        // Nessuna ß nei testi tedeschi della logica
        for (_, v) in LINGUE_TESTI["de"] ?? [:] { XCTAssertFalse(v.contains("ß"), v) }
    }

    /// Locale dei selettori di data di sistema (DatePicker): uno per lingua, valori letterali.
    func testLocaleDeiSelettoriDiDataNelleCinqueLingue() {
        XCTAssertEqual(AppLang.it.locale.identifier, "it_CH")
        XCTAssertEqual(AppLang.de.locale.identifier, "de_CH")
        XCTAssertEqual(AppLang.fr.locale.identifier, "fr_CH")
        XCTAssertEqual(AppLang.es.locale.identifier, "es_ES")
        XCTAssertTrue(["en_CH", "en_GB"].contains(AppLang.en.locale.identifier), AppLang.en.locale.identifier)
        for l in tutte { XCTAssertTrue(l.locale.identifier.hasPrefix(l.rawValue + "_"), "\(l): \(l.locale.identifier)") }
        // Il calendario dei conti non produce testo e non cambia con la lingua: lunedì primo giorno, giorno e mese come prima
        XCTAssertEqual(cal.firstWeekday, 2)
        AppLang.forced = .de
        XCTAssertEqual(AppLang.current.locale.identifier, "de_CH")
        XCTAssertEqual(cal.firstWeekday, 2)
        XCTAssertEqual(D(2026, 10, 19).d, 19)
        XCTAssertEqual(D(2026, 10, 19).mo, 10)
    }

    /// Le tabelle di testi (COST, PER, categorie, temi, sfondi, schede) si traducono al punto d'uso, in ogni lingua.
    func testTabelleDiTestiNelleCinqueLingue() {
        let att: [AppLang: [String]] = [
            .it: ["Costo mensile", "al mese", "Musica", "Predefinito", "Del colore", "Impostazioni", "Codice sbagliato", "1 minuto"],
            .en: ["Monthly price", "per month", "Music", "Default", "Tinted", "Settings", "Wrong passcode", "1 minute"],
            .de: ["Monatspreis", "pro Monat", "Musik", "Standard", "Eingefärbt", "Einstellungen", "Falscher Code", "1 Minute"],
            .fr: ["Prix mensuel", "par mois", "Musique", "Par défaut", "Teinté", "Réglages", "Code incorrect", "1 minute"],
            .es: ["Precio mensual", "al mes", "Música", "Predeterminado", "Teñido", "Ajustes", "Código incorrecto", "1 minuto"],
        ]
        for l in tutte {
            let a = att[l]!
            XCTAssertEqual(T(COST[1]!, lang: l), a[0], "COST \(l)")
            XCTAssertEqual(per(1, l), a[1], "PER \(l)")
            XCTAssertEqual(T(CATS["musica"]!.name, lang: l), a[2], "CATS \(l)")
            XCTAssertEqual(T(THEMES["predefinito"]!.name, lang: l), a[3], "THEMES \(l)")
            XCTAssertEqual(T(BACKS[0].1, lang: l), a[4], "BACKS \(l)")
            XCTAssertEqual(T(TABS[4].title, lang: l), a[5], "TABS \(l)")
            XCTAssertEqual(T("Codice sbagliato", lang: l), a[6], "blocco \(l)")
            XCTAssertEqual(Tn(1, "{0} minuto", "{0} minuti", lang: l), a[7], "minuti \(l)")
        }
        XCTAssertEqual(TABS.map { $0.title }, ["Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni"])
        // ogni testo delle tabelle ha la traduzione in ogni lingua (non resta italiano per una dimenticanza)
        let en = LINGUE_TESTI["en"] ?? [:]
        var chiavi: [String] = []
        chiavi += COST.values.map { (v: String) -> String in v }
        chiavi += PER.values.map { (v: String) -> String in v }
        chiavi += CATS.values.map { (c: CatInfo) -> String in c.name }
        chiavi += THEMES.values.map { (t: ThemeDef) -> String in t.name }
        chiavi += ACCENTS.map { (a: (String, String)) -> String in a.1 }
        chiavi += BACKS.map { (b: (String, String)) -> String in b.1 }
        chiavi += TABS.map { (t: (id: String, title: String, icon: String)) -> String in t.title }
        for k in chiavi { XCTAssertNotNil(en[k], "manca la traduzione di \(k)") }
    }

    /// Scorrimento dei testi che non entrano (ScorriSeLungo): la decisione e le misure sono funzioni pure; con testo corto non si crea nessuno scorrimento.
    func testScorrimentoDeiTestiLunghi() {
        // entra: nessuno scorrimento, distanza 0
        XCTAssertFalse(ScorriSeLungo.serveScorrimento(larghezzaTesto: 60, larghezzaDisponibile: 80))
        XCTAssertFalse(ScorriSeLungo.serveScorrimento(larghezzaTesto: 80, larghezzaDisponibile: 80))
        XCTAssertFalse(ScorriSeLungo.serveScorrimento(larghezzaTesto: 80.9, larghezzaDisponibile: 80)) // tolleranza di 1 punto
        XCTAssertEqual(ScorriSeLungo.distanza(larghezzaTesto: 60, larghezzaDisponibile: 80), 0)
        XCTAssertEqual(ScorriSeLungo.distanza(larghezzaTesto: 0, larghezzaDisponibile: 0), 0)
        // non entra: scorre della differenza
        XCTAssertTrue(ScorriSeLungo.serveScorrimento(larghezzaTesto: 81.1, larghezzaDisponibile: 80))
        XCTAssertTrue(ScorriSeLungo.serveScorrimento(larghezzaTesto: 140, larghezzaDisponibile: 80))
        XCTAssertEqual(ScorriSeLungo.distanza(larghezzaTesto: 140, larghezzaDisponibile: 80), 60)
        // circa 12 punti al secondo, sosta di 1,2 s agli estremi (come sul web)
        XCTAssertEqual(ScorriSeLungo.velocita, 12)
        XCTAssertEqual(ScorriSeLungo.sosta, 1.2)
        XCTAssertEqual(ScorriSeLungo.durata(distanza: 60), 5, accuracy: 0.0001)
        XCTAssertEqual(ScorriSeLungo.durata(distanza: 0), 0)
        // posizione nel tempo (distanza 60 → corsa di 5 s, ciclo di 12,4 s): sosta, andata, sosta, ritorno
        let ps: [(Double, CGFloat)] = [(0, 0), (1.2, 0), (3.7, -30), (6.2, -60), (7.4, -60), (9.9, -30), (12.4, 0), (13.6, 0), (16.1, -30)]
        for (t, x) in ps { XCTAssertEqual(ScorriSeLungo.posizione(tempo: t, distanza: 60), x, accuracy: 0.001, "t = \(t)") }
        XCTAssertEqual(ScorriSeLungo.posizione(tempo: 5, distanza: 0), 0) // se entra non si muove mai
        XCTAssertEqual(ScorriSeLungo.posizione(tempo: -1, distanza: 60), 0)
        // dentro un pulsante il tocco resta del pulsante: il parametro c'è e per default è spento
        XCTAssertFalse(ScorriSeLungo("x").inBottone)
        XCTAssertTrue(ScorriSeLungo("x", inBottone: true).inBottone)
        // il componente tiene il testo intero (anche tradotto) per VoiceOver
        XCTAssertEqual(ScorriSeLungo(T("Segna tutto pagato", lang: .de)).testo, "Alles bezahlt markieren")
        XCTAssertEqual(ScorriSeLungo("Segna tutto pagato").testo, "Segna tutto pagato")
    }

    func testOgniLinguaHaTutteLeChiaviDellaLogica() {
        let en = LINGUE_TESTI["en"] ?? [:]
        XCTAssertFalse(en.isEmpty)
        for l in ["de", "fr", "es"] {
            XCTAssertEqual(Set(LINGUE_TESTI[l]?.keys.map { $0 } ?? []), Set(en.keys), "chiavi di \(l)")
            for (k, v) in LINGUE_TESTI[l] ?? [:] { XCTAssertFalse(v.isEmpty, "\(l): \(k)") }
        }
        for l in tutte { XCTAssertNotNil(CAL_TABELLE[l.rawValue], "tabella mesi \(l)") }
        XCTAssertEqual(T("Ricordamelo domani", lang: .en), "Remind me tomorrow")
        XCTAssertEqual(T("Ricordamelo domani", lang: .it), "Ricordamelo domani")
    }

    /// Elenchi lunghi (Puntualità, Più cari, Promemoria): oltre 5 righe le altre stanno sotto "Mostra altri N".
    func testElenchiATendina() {
        XCTAssertEqual(RIGHE_PER_TENDINA, 5)
        XCTAssertEqual(righeNascoste(totale: 0), 0)
        XCTAssertEqual(righeNascoste(totale: 5), 0)   // 5 righe: nessuna tendina
        XCTAssertEqual(righeNascoste(totale: 6), 1)   // "Mostra altri 1"
        XCTAssertEqual(righeNascoste(totale: 8), 3)   // "Mostra altri 3"
        XCTAssertEqual(righeVisibili(totale: 5, aperto: false), 5)
        XCTAssertEqual(righeVisibili(totale: 6, aperto: false), 5)
        XCTAssertEqual(righeVisibili(totale: 8, aperto: false), 5)
        XCTAssertEqual(righeVisibili(totale: 8, aperto: true), 8)   // aperto: tutte
        XCTAssertEqual(righeVisibili(totale: 3, aperto: true), 3)
        XCTAssertEqual(righeVisibili(totale: 0, aperto: false), 0)
        let altri: [AppLang: String] = [.it: "Mostra altri 3", .en: "Show 3 more", .de: "Weitere 3 anzeigen", .fr: "Afficher 3 de plus", .es: "Mostrar 3 más"]
        let meno: [AppLang: String] = [.it: "Mostra meno", .en: "Show less", .de: "Weniger anzeigen", .fr: "Afficher moins", .es: "Mostrar menos"]
        for l in tutte {
            XCTAssertEqual(T("Mostra altri {0}", lang: l, 3), altri[l], "altri \(l)")
            XCTAssertEqual(T("Mostra meno", lang: l), meno[l], "meno \(l)")
        }
    }

    /// Scheda Abbonamenti: i gruppi per tipo (ordine di CAT_ORDER, solo non vuoti, tipo sconosciuto in "altro") e i totali al mese.
    func testGruppiPerTipo() {
        XCTAssertEqual(gruppiPerTipo([]), [])
        let g = gruppiPerTipo([("video", 10), ("video", 7.5), ("musica", 5), ("boh", 3), ("altro", 1)])
        XCTAssertEqual(g, [GruppoTipo(cat: "musica", indici: [2], totale: 5),
                           GruppoTipo(cat: "video", indici: [0, 1], totale: 17.5),
                           GruppoTipo(cat: "altro", indici: [3, 4], totale: 4)])
        XCTAssertEqual(gruppiPerTipo([("cloud", 2.5)]), [GruppoTipo(cat: "cloud", indici: [0], totale: 2.5)])
        XCTAssertEqual(CAT_ORDER.first, "musica")
    }

    /// Questo mese: il menu delle persone compare con più di 4 persone e vale solo per una persona presente.
    func testMenuPersoneDiQuestoMese() {
        XCTAssertEqual(PERSONE_PER_TENDINA, 4)
        let quattro = ["anna", "bea", "carlo", "dino"], sei = quattro + ["elia", "fede"]
        XCTAssertNil(sceltaPersonaValida(quattro, "anna"))      // 4 persone: nessun menu, nessun filtro
        XCTAssertEqual(sceltaPersonaValida(quattro + ["elia"], "elia"), "elia")
        XCTAssertEqual(sceltaPersonaValida(sei, "bea"), "bea")
        XCTAssertNil(sceltaPersonaValida(sei, nil))
        XCTAssertNil(sceltaPersonaValida(sei, "zeno"))          // persona sparita: si torna a "Tutti"
        XCTAssertEqual(T("Tutti ({0})", sei.count), "Tutti (6)")
        XCTAssertEqual(T("Tutti ({0})", lang: .en, 6), "All (6)")
        XCTAssertEqual(T("Mostra la persona", lang: .en), "Show person")
    }

    /// Riepilogo della riga "Numeri di telefono": quante persone hanno un numero salvato (non vuoto).
    func testRiepilogoNumeriDiTelefono() {
        XCTAssertEqual(numeriSalvati([], [:]), 0)
        XCTAssertEqual(numeriSalvati(["anna", "marco", "lia"], ["anna": "+41 79 000 00 00", "lia": ""]), 1)
        XCTAssertEqual(numeriSalvati(["anna", "marco"], ["anna": "1", "marco": "2", "altro": "3"]), 2)
        XCTAssertEqual(T("{0} di {1}", numeriSalvati(["anna"], ["anna": "1"]), 3), "1 di 3")
        XCTAssertEqual(T("{0} di {1}", lang: .en, 1, 3), "1 of 3")
        XCTAssertEqual(T("Numeri di telefono", lang: .de), "Telefonnummern")
    }

    /// Dopo un cambio di lingua le notifiche rimandate ("snooze-*") devono riavere i loro pulsanti: la categoria
    /// si ricostruisce dal suo identificatore, con "Ricordamelo domani" nella lingua attuale.
    func testCategoriaDellaNotificaRimandata() {
        let id = Notifications.idCategoria(["Anna ha pagato", "Marco ha pagato"])
        XCTAssertEqual(id, "qa-cat-Anna ha pagato|Marco ha pagato")
        XCTAssertEqual(Notifications.titoliDellaCategoria(id) ?? [], ["Anna ha pagato", "Marco ha pagato"])
        XCTAssertNil(Notifications.titoliDellaCategoria(""))
        XCTAssertNil(Notifications.titoliDellaCategoria("altra-categoria"))
        XCTAssertNil(Notifications.titoliDellaCategoria("qa-cat-"))
        let cat = Notifications.categoria(id, titoli: ["Anna ha pagato", "Marco ha pagato"])
        XCTAssertEqual(cat.identifier, id)
        XCTAssertEqual(cat.actions.map(\.identifier), ["pay0", "pay1", "snooze"])
        XCTAssertEqual(cat.actions.map(\.title), ["Anna ha pagato", "Marco ha pagato", "Ricordamelo domani"])
        XCTAssertEqual(T("Ricordamelo domani", lang: .de), "Morgen erinnern")
    }
}
