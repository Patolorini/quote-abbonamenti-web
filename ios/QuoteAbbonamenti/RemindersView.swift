import SwiftUI
import UserNotifications

/// Calendario del mese con i giorni segnati.
struct CalendarGrid: View {
    @Environment(\.pal) private var pal
    @Binding var y: Int
    @Binding var m: Int
    var mark: (Int, Int) -> Set<String>   // giorno, giorni del mese → "on", "paused", "fires", "dot"
    var onPick: ((Int) -> Void)? = nil
    var ghostTo = 0

    var body: some View {
        let n = daysIn(y, m), offset = (D(y, m, 1).wd + 6) % 7
        VStack(spacing: 8) {
            HStack {
                Button { step(-1) } label: { Image(systemName: "chevron.left") }.accessibilityLabel(T("Mese precedente"))
                Spacer()
                Text(verbatim: "\(cap(MONTHS[m])) \(y)").fs(16, .bold).foregroundStyle(pal.fg)
                Spacer()
                Button { step(1) } label: { Image(systemName: "chevron.right") }.accessibilityLabel(T("Mese successivo"))
            }.foregroundStyle(pal.accentText).fs(17, .semibold)
            // griglia a settimane: ogni casella ha un identificativo unico (con LazyVGrid i giorni si confondevano)
            HStack(spacing: 2) {
                ForEach(0..<7, id: \.self) { i in
                    // iniziale del giorno nella lingua, da lunedì (italiano: L M M G V S D)
                    Text(String(WD[(i + 1) % 7].prefix(1)).uppercased()).fs(11, .semibold).foregroundStyle(pal.ink2).frame(maxWidth: .infinity)
                }
            }
            let cells: [Int] = Array(repeating: 0, count: offset) + Array(1...n) + (ghostTo > n ? Array((n + 1)...ghostTo).map { -$0 } : [])
            let weeks = stride(from: 0, to: cells.count, by: 7).map { Array(cells[$0..<min($0 + 7, cells.count)]) }
            VStack(spacing: 4) {
                ForEach(weeks.indices, id: \.self) { w in
                    HStack(spacing: 2) {
                        ForEach(0..<7, id: \.self) { k in
                            let v = k < weeks[w].count ? weeks[w][k] : 0
                            Group {
                                if v > 0 { dayCell(v, n) }
                                else if v < 0 { Text("\(-v)").fs(15).foregroundStyle(pal.ink2.opacity(0.4)).strikethrough() }
                                else { Color.clear }
                            }
                            .frame(maxWidth: .infinity).frame(height: 36)
                        }
                    }
                }
            }
            .id("\(y)-\(m)")
        }.padding(12)
    }

    @ViewBuilder private func dayCell(_ d: Int, _ n: Int) -> some View {
        let mk = mark(d, n), date = D(y, m, d), we = date.wd == 0 || date.wd == 6, today = sameDay(date, now())
        let label = Text("\(d)").fs(15, mk.contains("on") || today ? .bold : .regular).lineLimit(1).minimumScaleFactor(0.5)
            .foregroundStyle(mk.contains("past") ? pal.accentText : mk.contains("on") ? pal.onAccent : mk.contains("paused") || mk.contains("fires") ? pal.accentText : we ? pal.ink2 : pal.fg)
            .frame(width: 34, height: 34)
            .background {
                if mk.contains("past") { Circle().strokeBorder(pal.accent.opacity(0.7), style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])) }
                else if mk.contains("on") { Circle().fill(pal.accent) }
                else if mk.contains("paused") || mk.contains("fires") { Circle().fill(pal.accentSoft) }
                else if today { Circle().strokeBorder(pal.accent, lineWidth: 1.5) }
            }
            .overlay(alignment: .bottom) { if mk.contains("dot") { Circle().fill(pal.warn).frame(width: 5, height: 5).offset(y: 4) } }
            .frame(height: 36)
        if let onPick { Button { onPick(d) } label: { label }.buttonStyle(.plain).accessibilityLabel(fmtLong(date)) } else { label }
    }

    private func step(_ k: Int) { let dd = D(y, m + k, 1); y = dd.y; m = dd.mo }
}

/// Promemoria: calendario e elenco.
struct RemindersView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @State private var editing: Reminder? = nil
    @State private var newOne = false
    /// Elenco lungo aperto: solo in memoria, chiuso a ogni avvio.
    @State private var elencoAperto = false
    @State private var auth: UNAuthorizationStatus = .authorized

    var body: some View {
        @Bindable var st = store
        VStack(spacing: 0) {
            TopBar(T("Promemoria")) {
                Button { newOne = true } label: { Image(systemName: "plus").fs(24, .medium) }.accessibilityLabel(T("Nuovo promemoria"))
            }
            ScrollView {
                VStack(spacing: 6) {
                    if auth == .denied || auth == .notDetermined {
                        Card { Row(last: true, action: askPermission) { LinkText(auth == .denied ? T("Attiva le notifiche nelle Impostazioni di iPhone") : T("Attiva le notifiche")) } }
                        SecFoot(T("Serve il tuo permesso perché l'app possa avvisarti nei giorni scelti."))
                    }
                    if store.data.reminders.isEmpty {
                        EmptyState(title: T("Nessun promemoria"), text: T("Scegli tu il giorno: uno solo per tutti gli abbonamenti, oppure uno diverso per ogni rinnovo."),
                                   actions: [(T("Promemoria il 1° del mese alle 09:00"), false, {
                                       var r = Reminder(); r.day = 1; store.data.reminders.append(r); askPermission()
                                   })])
                    } else {
                        Card {
                            CalendarGrid(y: $st.remY, m: $st.remM, mark: { d, _ in
                                var on = false, paused = false, past = false
                                let n = now()
                                for r in store.data.reminders { for x in shownIn(r, store.remY, store.remM) where x.d == d { if x < n { past = true } else if r.on { on = true } else { paused = true } } }
                                return on ? ["on"] : paused ? ["paused"] : past ? ["past"] : []
                            })
                            CalendarLegend()
                            let pastList: [String] = pastReminders(store.remY, store.remM)
                            if !pastList.isEmpty {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(T("Già passati a {0}", MONTHS[store.remM])).fs(FS.sub, .semibold).foregroundStyle(pal.fg)
                                    ForEach(pastList.indices, id: \.self) { i in Text(pastList[i]).fs(FS.sub).foregroundStyle(pal.fg) }
                                }.frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 16).padding(.bottom, 12)
                            }
                        }
                        SecHead(text: T("I tuoi promemoria"))
                        list
                        SecFoot(T("Le notifiche arrivano anche ad app chiusa. Tienile premute per segnare chi ha pagato."))
                    }
                }.screen().padding(.bottom, 24).padding(.top, 6)
            }
        }
        .onAppear { Notifications.status { auth = $0 } }
        .sheet(item: $editing) { r in ReminderEditor(rem: r).privacyCovered().environment(store).environment(\.pal, pal) }
        .sheet(isPresented: $newOne) { ReminderEditor(rem: nil).privacyCovered().environment(store).environment(\.pal, pal) }
        .onChange(of: store.lockEpoch) { _, _ in editing = nil; newOne = false }
    }

    private func askPermission() {
        if auth == .denied { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }; return }
        Notifications.requestPermission { _ in Notifications.status { auth = $0 } }
    }

    /// Promemoria già passati nel mese mostrato: "Tutti gli abbonamenti · gio 3 dic, 09:00".
    private func pastReminders(_ y: Int, _ m: Int) -> [String] {
        let n = now()
        var out: [String] = []
        for r in store.data.reminders {
            let name = r.label.isEmpty ? (r.all ? T("Tutti gli abbonamenti") : store.data.subsOf(r).map(\.name).joined(separator: ", ")) : r.label
            for x in shownIn(r, y, m) where x < n { out.append("\(name) · \(fmtShort(x)), \(two(x.hh)):\(two(x.mi))") }
        }
        return out
    }

    @ViewBuilder private var list: some View {
        let rank = { (r: Reminder) in isEnded(r) ? 2 : r.on ? 0 : 1 }
        let sorted = store.data.reminders.sorted { a, b in
            rank(a) != rank(b) ? rank(a) < rank(b) : (nextOcc(a, 1).first ?? .distantFuture) < (nextOcc(b, 1).first ?? .distantFuture)
        }
        Card {
            ElencoATendina(voci: sorted, aperto: $elencoAperto) { r, last in
                let ended = isEnded(r)
                Row(last: last) {
                    Button { editing = r } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(r.label.isEmpty ? whenText(r) : r.label).fontWeight(.semibold).foregroundStyle(pal.fg)
                            if !r.label.isEmpty { Text(whenText(r)).fs(FS.sub).foregroundStyle(pal.ink2) }
                            let det = details(r, ended)
                            if !det.isEmpty { Text(det).fs(FS.sub).foregroundStyle(pal.ink2) }
                        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                    }.buttonStyle(.plain).opacity(r.on && !ended ? 1 : 0.55)
                    if ended { Badge(text: T("Terminato"), kind: "mid") }
                    else {
                        Toggle("", isOn: Binding(get: { r.on }, set: { v in if let j = store.data.reminders.firstIndex(where: { $0.id == r.id }) { store.data.reminders[j].on = v } }))
                            .labelsHidden().tint(pal.accent)
                    }
                }
            }
        }
    }

    private func details(_ r: Reminder, _ ended: Bool) -> String {
        var parts: [String] = []
        let last = lastOcc(r), nx = nextOcc(r, 1).first
        if ended { parts.append(T("Terminato il {0}", last.map(withYear) ?? "")) }
        else if !r.on { parts.append(T("In pausa")) }
        else {
            if let nx, r.rep == "mese" { parts.append(T("Prossimo: {0}", fmtShort(nx))) }
            if let last, r.rep == "mese" { parts.append(T("fino a {0}", withYear(last))) }
        }
        if !r.all {
            let names = store.data.subsOf(r).map(\.name).joined(separator: ", ")
            parts.append(names.isEmpty ? T("Nessun abbonamento") : names)
        }
        return parts.joined(separator: " · ")
    }
}

/// Legenda del calendario dei promemoria: pieno = in arrivo, chiaro = in pausa, tratteggiato = passato.
struct CalendarLegend: View {
    @Environment(\.pal) private var pal
    var body: some View {
        HStack(spacing: 14) {
            item(T("in arrivo")) { Circle().fill(pal.accent) }
            item(T("in pausa")) { Circle().fill(pal.accentSoft) }
            item(T("passato")) { Circle().strokeBorder(pal.accent, style: StrokeStyle(lineWidth: 1.5, dash: [2, 2])) }
            Spacer(minLength: 0)
        }
        .fs(FS.min).foregroundStyle(pal.ink2)
        .padding(.horizontal, 16).padding(.bottom, 8)
        .accessibilityElement(children: .combine)
    }

    private func item<Dot: View>(_ label: String, @ViewBuilder dot: () -> Dot) -> some View {
        HStack(spacing: 5) {
            dot().frame(width: 10, height: 10)
            Text(label)
        }
    }
}
