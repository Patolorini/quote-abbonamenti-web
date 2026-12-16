import Foundation
import UserNotifications

/// Una notifica da programmare (come nella versione Android).
struct PlannedNote {
    var at: Date
    var title: String
    var body: String
    var actions: [(title: String, items: [PayItem])]
}
struct PayItem: Codable { var s: String; var m: String; var p: String; var a: Double }

extension AppData {
    /// Con `hide` (notifiche senza nomi) c'è una sola azione generica: i nomi sulla schermata di blocco sarebbero visibili.
    func notifActions(_ subList: [Sub], _ y: Int, _ m: Int, hide: Bool = false, lang: AppLang = .current) -> [(title: String, items: [PayItem])] {
        let ids = Set(subList.map(\.id)), key = mkey(y, m)
        var owed: [(name: String, sum: Double, items: [PayItem])] = []
        for p in peopleFor(y, m) {
            let its = p.items.filter { ids.contains($0.sub.id) && $0.paid == nil }
            if its.isEmpty { continue }
            owed.append((p.name, its.reduce(0) { $0 + $1.share }, its.map { PayItem(s: $0.sub.id, m: key, p: p.key, a: $0.share) }))
        }
        let ranked = owed.sorted { $0.sum > $1.sum }
        if hide { return ranked.isEmpty ? [] : [(title: Tx("Segna tutti come pagati", web: "Segna tutto pagato", lang: lang), items: ranked.flatMap(\.items))] }
        var actions = ranked.prefix(2).map { (title: T("{0} ha pagato", lang: lang, $0.name), items: $0.items) }
        if ranked.count > 1 { actions.append((title: T("Hanno pagato tutti", lang: lang), items: ranked.flatMap(\.items))) }
        return actions
    }

    /// Le notifiche da programmare, scritte nella lingua dell'app (`lang`).
    func buildSchedule(lang: AppLang = .current) -> [PlannedNote] {
        var list: [PlannedNote] = []
        let n = now(), fu = settings.fu
        let hide = settings.hidesNotifDetails   // senza nomi né importi: la notifica si legge anche a telefono bloccato
        let appName = "Remabo"
        // promemoria
        for r in reminders where r.on {
            let sl = subsOf(r); if sl.isEmpty { continue }
            for o in nextWithMonth(r, 3) {
                guard let t = notificationText(sl, o.y, o.m, lang: lang) else { continue }
                var body = t.body
                if r.rep == "mese", let last = lastOcc(r), sameDay(last, o.date) { body += "\n" + T("È l'ultimo promemoria: l'abbonamento sta per scadere.", lang: lang) }
                if hide {
                    var hb = Tx("Controlla chi deve ancora pagare.", web: "Apri l'app per vedere chi deve pagare.", lang: lang)
                    if r.rep == "mese", let last = lastOcc(r), sameDay(last, o.date) { hb += "\n" + Tx("È l'ultimo promemoria.", web: "È l'ultimo promemoria: l'abbonamento sta per scadere.", lang: lang) }
                    list.append(PlannedNote(at: o.date, title: appName, body: hb, actions: notifActions(sl, o.y, o.m, hide: true, lang: lang)))
                    continue
                }
                list.append(PlannedNote(at: o.date, title: r.label.isEmpty ? t.title : r.label, body: body, actions: notifActions(sl, o.y, o.m, lang: lang)))
            }
        }
        // solleciti: un mese alla volta, solo chi non ha ancora pagato
        if fu > 0 {
            var months: [String: (at: Date, y: Int, m: Int, subs: [String: Sub])] = [:]
            for r in reminders where r.on { for k in -1...2 {
                let b = D(n.y, n.mo + k, 1)
                guard let d = belonging(r, b.y, b.mo) else { continue }
                let f = D(d.y, d.mo, d.d + fu, d.hh, d.mi)
                if f <= n { continue }
                let mk = mkey(b.y, b.mo)
                var e: (at: Date, y: Int, m: Int, subs: [String: Sub]) = months[mk] ?? (at: f, y: b.y, m: b.mo, subs: [String: Sub]())
                if f < e.at { e.at = f }
                for s in subsOf(r) { e.subs[s.id] = s }
                months[mk] = e
            } }
            for e in months.values {
                let unpaid = peopleFor(e.y, e.m).map { p in (p: p, items: p.items.filter { $0.paid == nil && e.subs[$0.sub.id] != nil }) }.filter { !$0.items.isEmpty }
                if unpaid.isEmpty { continue }
                let tot = unpaid.reduce(0) { $0 + $1.items.reduce(0) { $0 + $1.share } }
                if hide {
                    list.append(PlannedNote(at: e.at, title: appName, body: Tx("Qualcuno non ha ancora pagato. Tocca per mandare un sollecito.", web: "Apri l'app per mandare un sollecito.", lang: lang), actions: notifActions(Array(e.subs.values), e.y, e.m, hide: true, lang: lang)))
                    continue
                }
                list.append(PlannedNote(at: e.at, title: T("Ancora da incassare: {0}", lang: lang, chf(tot)),
                                        body: unpaid.map { "\($0.p.name): \(chf($0.items.reduce(0) { $0 + $1.share })) (\($0.items.map(\.sub.name).joined(separator: ", ")))" }.joined(separator: "\n") + "\n" + T("Tocca per mandare un sollecito.", lang: lang),
                                        actions: notifActions(Array(e.subs.values), e.y, e.m, lang: lang)))
            }
        }
        // rinnovi e prove gratuite
        for s in subs {
            let price = "\(chf(terms(s, keyOf(n)).total)) \(per(s.cycle, lang))"
            if inTrial(s), let end = parseISO(s.trialEnd) {
                let at = D(end.y, end.mo, end.d - max(1, s.alertDays), 9)
                if at > n && hide { list.append(PlannedNote(at: at, title: T("Una prova gratuita finisce {0}", lang: lang, fmtShort(end, lang: lang)), body: Tx("Se non ti interessa, disdici prima di quella data.", web: "Apri l'app per i dettagli e per disdire in tempo.", lang: lang), actions: [])) }
                else if at > n { list.append(PlannedNote(at: at, title: T("La prova di {0} finisce {1}", lang: lang, s.name, fmtShort(end, lang: lang)), body: T("Dopo costerà {0}. Se non ti interessa, disdici prima di quella data.", lang: lang, price), actions: [])) }
                continue
            }
            if !s.renewalAlert { continue }
            var from = n
            for _ in 0..<2 {
                guard let c = nextCharge(s, from: from) else { break }
                from = D(c.y, c.mo, c.d + 1)
                let at = alertDate(c, s.notice, s.alertDays), dl = cancelDeadline(c, s.notice)
                if at > n && hide {
                    list.append(PlannedNote(at: at, title: T("Un abbonamento si rinnova {0}", lang: lang, fmtShort(c, lang: lang)), body: Tx("Per disdire hai tempo fino a {0}.", web: "Per disdire hai tempo fino a {0}. Apri l'app per i dettagli.", lang: lang, fmtDate(dl, lang: lang)), actions: []))
                } else if at > n {
                    list.append(PlannedNote(at: at, title: T("{0} si rinnova {1}", lang: lang, s.name, fmtShort(c, lang: lang)),
                                            body: s.notice > 0
                                                ? Tn(s.notice, "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorno).", "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni).", lang: lang, price, fmtDate(dl, lang: lang))
                                                : T("Costo {0}. Se vuoi disdire, fallo entro {1}.", lang: lang, price, fmtDate(dl, lang: lang)), actions: []))
                }
            }
        }
        return Array(list.filter { $0.at > n }.sorted { $0.at < $1.at }.prefix(60))
    }
}

/// Programma le notifiche e gestisce i pulsanti "… ha pagato".
final class Notifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Notifications()
    static let prefix = "qa-"

    static func requestPermission(_ done: @escaping (Bool) -> Void = { _ in }) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in
            DispatchQueue.main.async { done(ok); if ok { reschedule(AppStore.shared.data) } }
        }
    }
    static func status(_ done: @escaping (UNAuthorizationStatus) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { s in DispatchQueue.main.async { done(s.authorizationStatus) } }
    }

    /// Le notifiche già programmate restano nella lingua di prima: se la lingua del telefono è cambiata dall'ultima volta
    /// (il sistema riavvia l'app), si riprogrammano subito nella lingua nuova.
    static func rescheduleIfLanguageChanged() {
        let key = "qa-notif-lang", cur = AppLang.current.rawValue, d = UserDefaults.standard
        if d.string(forKey: key) == cur { return }
        d.set(cur, forKey: key)
        reschedule(AppStore.shared.data)
    }

    static let snoozePrefix = "snooze-"
    static let categoriaPrefix = "qa-cat-"

    /// Identificatore della categoria: i titoli dei pulsanti "ha pagato", separati da "|".
    static func idCategoria(_ titoli: [String]) -> String { categoriaPrefix + titoli.joined(separator: "|") }

    /// L'inverso di `idCategoria`: i titoli dei pulsanti "ha pagato" (nil se non e' una categoria dell'app).
    static func titoliDellaCategoria(_ id: String) -> [String]? {
        guard id.hasPrefix(categoriaPrefix) else { return nil }
        let t = id.dropFirst(categoriaPrefix.count).split(separator: "|", omittingEmptySubsequences: false).map(String.init)
        return t == [""] ? nil : t
    }

    /// La categoria con i pulsanti "ha pagato" e "Ricordamelo domani" (quest'ultimo nella lingua attuale).
    static func categoria(_ id: String, titoli: [String]) -> UNNotificationCategory {
        var acts = titoli.enumerated().map { j, t in
            UNNotificationAction(identifier: "pay\(j)", title: t, options: [.authenticationRequired])
        }
        acts.append(UNNotificationAction(identifier: "snooze", title: T("Ricordamelo domani"), options: []))
        return UNNotificationCategory(identifier: id, actions: acts, intentIdentifiers: [], options: [])
    }

    static func reschedule(_ data: AppData) {
        let plan = data.buildSchedule()
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { pending in
            center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix(prefix) })
            var cats: [String: UNNotificationCategory] = [:]
            // Le notifiche rimandate ("snooze-*") restano programmate e usano la categoria della notifica di origine:
            // si rifanno anche le loro categorie (con il pulsante "Ricordamelo domani" nella lingua attuale),
            // altrimenti dopo un cambio di lingua perderebbero i pulsanti.
            for r in pending where r.identifier.hasPrefix(snoozePrefix) {
                let id = r.content.categoryIdentifier
                if cats[id] == nil, let titoli = titoliDellaCategoria(id) { cats[id] = categoria(id, titoli: titoli) }
            }
            let enc = JSONEncoder()
            for (i, n) in plan.enumerated() {
                let content = UNMutableNotificationContent()
                content.title = n.title
                content.body = n.body
                content.sound = .default
                if !n.actions.isEmpty {
                    let titoli = n.actions.map { $0.title }
                    let catId = idCategoria(titoli)
                    cats[catId] = categoria(catId, titoli: titoli)
                    content.categoryIdentifier = catId
                    let payload = n.actions.map { $0.items }
                    if let j = try? enc.encode(payload) { content.userInfo = ["pay": String(decoding: j, as: UTF8.self)] }
                }
                let comps = cal.dateComponents([.year, .month, .day, .hour, .minute], from: n.at)
                let req = UNNotificationRequest(identifier: "\(prefix)\(i)", content: content, trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false))
                center.add(req)
            }
            center.setNotificationCategories(Set(cats.values))
        }
    }

    // mostra le notifiche anche con l'app aperta
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound, .list])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let id = response.actionIdentifier
        let content = response.notification.request.content
        if id == "snooze" {
            let c = content.mutableCopy() as! UNMutableNotificationContent
            let req = UNNotificationRequest(identifier: "\(Notifications.snoozePrefix)\(UUID().uuidString)", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 24 * 3600, repeats: false))
            center.add(req)
            completionHandler(); return
        }
        if id.hasPrefix("pay"), let idx = Int(id.dropFirst(3)), let s = content.userInfo["pay"] as? String,
           let all = try? JSONDecoder().decode([[PayItem]].self, from: Data(s.utf8)), idx < all.count {
            DispatchQueue.main.async {
                let store = AppStore.shared
                var d = store.data
                var count = 0
                for it in all[idx] {
                    if d.payments[it.m]?["\(it.s)|\(it.p)"] == nil { d.payments[it.m, default: [:]]["\(it.s)|\(it.p)"] = Payment(on: isoString(Date()), amount: it.a); count += 1 }
                }
                store.data = d
                store.saveNow()
                if count > 0 { store.show(Tn(count, "Pagamento segnato dalla notifica", "{0} pagamenti segnati dalla notifica")) }
                completionHandler()
            }
            return
        }
        DispatchQueue.main.async { AppStore.shared.tab = "mese"; completionHandler() }
    }
}
