import SwiftUI

/// Istantanea di chi è in pari: si calcola entrando nella scheda o cambiando mese,
/// così una spunta non sposta nessuno. È una classe semplice (non osservata):
/// aggiornarla mentre si disegna la vista non provoca un nuovo disegno.
final class SettledSnapshot {
    var key = ""
    var keys: Set<String> = []
}

/// Oltre queste persone (schede + "In pari") compare il menu a tendina per sceglierne una.
let PERSONE_PER_TENDINA = 4

/// La persona scelta nel menu (chiave), se vale ancora: serve il menu (più di PERSONE_PER_TENDINA persone) e la persona deve esserci nel mese mostrato.
func sceltaPersonaValida(_ chiavi: [String], _ scelta: String?) -> String? {
    guard chiavi.count > PERSONE_PER_TENDINA, let scelta, chiavi.contains(scelta) else { return nil }
    return scelta
}

/// Stato già scritto nell'intestazione della persona (per non ripeterlo nelle righe).
struct PersonHeader {
    var late: Int? = nil
    var due: Date? = nil
}

/// "Questo mese": chi deve quanto, spunte dei pagamenti, arretrati, WhatsApp/SMS/Copia.
struct MonthView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @State private var expanded: Set<String> = []
    @State private var expandedPaid: Set<String> = []
    @State private var snap = SettledSnapshot()
    @State private var newSub = false
    /// Persona scelta nel menu (nil = tutte): solo in memoria, non nei dati né nel backup.
    @State private var monthPerson: String? = nil

    var body: some View {
        let y = store.viewY, m = store.viewM
        let n0 = now()
        let isCur = y == n0.y && m == n0.mo
        VStack(spacing: 0) {
            TopBar("\(cap(MONTHS[m])) \(y)") {
                HStack(spacing: 14) {
                    Button { move(-1) } label: { Image(systemName: "chevron.left").fs(20, .semibold) }.accessibilityLabel(T("Mese precedente"))
                    if !isCur { Button(T("Oggi")) { store.viewY = now().y; store.viewM = now().mo } }
                    Button { move(1) } label: { Image(systemName: "chevron.right").fs(20, .semibold) }.accessibilityLabel(T("Mese successivo"))
                }
            }
            ScrollView {
                VStack(spacing: 6) {
                    if store.data.subs.isEmpty {
                        EmptyState(title: T("Benvenuto!"), text: T("Aggiungi gli abbonamenti che dividi con altre persone: l'app ti ricorda chi deve pagare e quanto."),
                                   actions: [(T("Aggiungi il primo abbonamento"), false, { newSub = true }), (T("Prova con dati di esempio"), true, { store.loadSample() })])
                    } else {
                        content(y, m)
                    }
                }.screen().padding(.bottom, 24)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .sheet(isPresented: $newSub) { SubEditor(sub: nil).privacyCovered().environment(store).environment(\.pal, pal) }
        .onChange(of: store.lockEpoch) { _, _ in newSub = false }
        .onChange(of: mkey(y, m)) { _, _ in monthPerson = nil } // cambiando mese si torna a "Tutti"
    }

    private func move(_ k: Int) { let d = D(store.viewY, store.viewM + k, 1); store.viewY = d.y; store.viewM = d.mo }

    @ViewBuilder private func content(_ y: Int, _ m: Int) -> some View {
        let arr = store.arrears(y, m)
        let people: [Person] = {
            var ps = store.people(y, m)
            for (pk, a) in arr where !ps.contains(where: { $0.key == pk }) { ps.append(Person(key: pk, name: a.name)) }
            return ps.sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
        }()
        let all: [Item] = people.flatMap(\.items)
        let total: Double = all.reduce(0) { $0 + $1.share }
        let paid: Double = all.filter { $0.paid != nil }.reduce(0) { $0 + $1.share }
        let pastTotal: Double = arr.values.reduce(0) { $0 + $1.items.reduce(0) { $0 + $1.share } }
        let lateCount: Int = people.filter { p in p.items.contains { $0.late > 0 } || arr[p.key] != nil }.count
        let n0 = now()
        let isFuture = D(y, m, 1) > D(n0.y, n0.mo, 1)

        if people.isEmpty || (total < 0.005 && pastTotal < 0.005) {
            SecFoot(T("Questo mese nessuno deve pagare niente."))
        } else {
            summary(m, total: total, paid: paid, pastTotal: pastTotal, lateCount: lateCount, isFuture: isFuture)
                // se la persona scelta sparisce (o le persone scendono a 4 o meno) si torna a "Tutti"
                .onChange(of: people.map(\.key)) { _, k in if sceltaPersonaValida(k, monthPerson) == nil { monthPerson = nil } }
            let settledKeys = settledSet(mkey(y, m), people, arrearsKeys: Set(arr.keys))
            let chosen = sceltaPersonaValida(people.map(\.key), monthPerson)
            if people.count > PERSONE_PER_TENDINA { personMenu(people, chosen: chosen) }
            let owing: [Person] = people.filter { !settledKeys.contains($0.key) && (chosen == nil || $0.key == chosen) }
            let settled: [Person] = people.filter { settledKeys.contains($0.key) && (chosen == nil || $0.key == chosen) }
            ForEach(owing) { p in personBlock(p, past: arr[p.key]?.items ?? [], y, m) }
            if !settled.isEmpty { settledBlock(settled, y, m) }
        }
    }

    /// Il menu a tendina per scegliere la persona: "Tutti ({0})" e poi le persone in ordine alfabetico. Il riassunto resta quello del mese intero.
    @ViewBuilder private func personMenu(_ people: [Person], chosen: String?) -> some View {
        let sel = Binding<String>(get: { chosen ?? "" }, set: { v in
            monthPerson = v.isEmpty ? nil : v
            if !v.isEmpty { expandedPaid.insert(v) } // se la persona è in pari, la sua riga si vede aperta
        })
        Card {
            Row(last: true) {
                Picker(T("Mostra la persona"), selection: sel) {
                    Text(T("Tutti ({0})", people.count)).tag("")
                    ForEach(people) { p in Text(p.name).tag(p.key) }
                }
                .pickerStyle(.menu).labelsHidden().tint(pal.accentText)
                .accessibilityLabel(T("Mostra la persona"))
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    /// Chi è in pari (nessuna quota da pagare, nessun arretrato), fissato per mese e scheda.
    private func settledSet(_ key: String, _ people: [Person], arrearsKeys: Set<String>) -> Set<String> {
        if snap.key != key {
            let keys: [String] = people.filter { p in
                !p.items.isEmpty && p.items.allSatisfy { $0.paid != nil } && !arrearsKeys.contains(p.key)
            }.map(\.key)
            snap.key = key
            snap.keys = Set(keys)
        }
        return snap.keys
    }

    // MARK: card riassunto

    @ViewBuilder private func summary(_ m: Int, total: Double, paid: Double, pastTotal: Double, lateCount: Int, isFuture: Bool) -> some View {
        let due = max(0, total - paid)
        Card {
            VStack(alignment: .leading, spacing: 0) {
                if due < 0.005 && pastTotal < 0.005 {
                    Text(cap(MONTHS[m])).fs(FS.sub).foregroundStyle(pal.ink2)
                    Text(T("✓ Tutti in pari")).fs(18, .semibold).foregroundStyle(pal.ok)
                        .padding(.top, 2).padding(.bottom, 8)
                    Text(T("Incassati {0}", chf(paid))).fs(FS.sub).foregroundStyle(pal.ink2)
                } else {
                    Text(T("Da incassare a {0}", MONTHS[m])).fs(FS.sub).foregroundStyle(pal.ink2)
                    Text(chf(due)).fs(FS.hero, .heavy).monospacedDigit().foregroundStyle(pal.fg)
                        .lineLimit(1).minimumScaleFactor(0.6).padding(.top, 2)
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(pal.track)
                            Capsule().fill(pal.ok).frame(width: total > 0 ? g.size.width * min(1, paid / total) : 0)
                        }
                    }
                    .frame(height: 4).padding(.top, 10).padding(.bottom, 8)
                    Text(T("Incassati {0} su {1}", chf(paid), chf(total))).fs(FS.sub).foregroundStyle(pal.ink2)
                    let r2 = lateLine(lateCount: lateCount, pastTotal: pastTotal, isFuture: isFuture)
                    if !r2.isEmpty {
                        Text(r2).fs(FS.sub).foregroundStyle(pal.late).padding(.top, 2)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
        }
    }

    /// "2 persone in ritardo · CHF 25.60 dai mesi passati"; mai nei mesi futuri e mai "0 in ritardo".
    private func lateLine(lateCount: Int, pastTotal: Double, isFuture: Bool) -> String {
        if isFuture || (lateCount == 0 && pastTotal < 0.005) { return "" }
        var s = ""
        if lateCount > 0 { s = Tn(lateCount, "{0} persona in ritardo", "{0} persone in ritardo") }
        if pastTotal >= 0.005 { s += (lateCount > 0 ? " · " : "") + T("{0} dai mesi passati", chf(pastTotal)) }
        return s
    }

    // MARK: persona che deve pagare

    private func header(owed: [Item], past: [Item], late: Int, owedSum: Double) -> PersonHeader {
        var h = PersonHeader()
        if owedSum == 0 || !past.isEmpty { return h }
        if late > 0 { h.late = late } else { h.due = owed.map(\.due).min() }
        return h
    }

    private func statusText(owedSum: Double, past: [Item], late: Int, hdr: PersonHeader) -> String {
        if owedSum == 0 { return T("Pagato") }
        if !past.isEmpty { return Tn(past.count, "{0} mese arretrato · {1}", "{0} mesi arretrati · {1}", chf(owedSum)) }
        if late > 0 { return Tn(late, "in ritardo di {0} giorno · {1}", "in ritardo di {0} giorni · {1}", chf(owedSum)) }
        if let d = hdr.due { return T("entro {0} · {1}", fmtDM(d), chf(owedSum)) }
        return chf(owedSum)
    }

    @ViewBuilder private func personBlock(_ p: Person, past: [Item], _ y: Int, _ m: Int) -> some View {
        let owed: [Item] = p.items.filter { $0.paid == nil }
        let owedSum: Double = owed.reduce(0) { $0 + $1.share } + past.reduce(0) { $0 + $1.share }
        let late: Int = max(0, (owed + past).map(\.late).max() ?? 0)
        let hdr = header(owed: owed, past: past, late: late, owedSum: owedSum)
        let isLate = owedSum != 0 && (!past.isEmpty || late > 0)
        let owes = !owed.isEmpty || !past.isEmpty
        let hasPhone = !(store.data.contacts[p.key] ?? "").isEmpty
        SecHead(text: p.name, trailing: statusText(owedSum: owedSum, past: past, late: late, hdr: hdr),
                trailingColor: isLate ? pal.late : pal.ink2, strong: true)
        Card {
            ForEach(Array(p.items.enumerated()), id: \.element.id) { i, it in
                itemRow(it, pk: p.key, y: y, m: m, hdr: hdr, last: !owes && i == p.items.count - 1)
            }
            if !past.isEmpty { pastBlock(p, past, y) }
            if owes {
                let text = store.data.messageFor(p, owed, y, m, past: past)
                let phone = store.data.contacts[p.key] ?? ""
                VStack(spacing: 0) {
                    HStack(spacing: 8) {
                        ActPill(title: "WhatsApp") { open("https://wa.me/\(intlDigits(phone))?text=\(enc(text))") }
                        ActPill(title: "SMS") { open("sms:\(intlDigits(phone).isEmpty ? "" : "+" + intlDigits(phone))&body=\(enc(text))") }
                        ActPill(title: T("Copia")) { UIPasteboard.general.string = text; store.show(T("Messaggio copiato")) }
                        Spacer(minLength: 0)
                    }.padding(.horizontal, 16).padding(.vertical, 10)
                    Rectangle().fill(pal.sep).frame(height: 0.5).padding(.leading, 16)
                }
                Row(last: hasPhone, action: {
                    var d = store.data
                    for i in owed { d.setPaid(y, m, i.sub.id, p.key, i.share, true) }
                    for i in past { d.setPaid(i.y, i.m, i.sub.id, p.key, i.share, true) }
                    store.data = d
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                    store.show(T("{0} ha pagato tutto", p.name))
                }) { LinkText(past.isEmpty ? T("Segna tutto pagato") : T("Segna tutto pagato · {0}", chf(owedSum))) }
                if !hasPhone { PhoneRow(pk: p.key, name: p.name) }
            }
        }
    }

    /// Frase letta da VoiceOver per una quota: nome, importo, stato e (se da pagare) la scadenza o il cambio di prezzo.
    private func itemSpoken(_ it: Item, extra: String?) -> String {
        var t = "\(it.sub.name), \(chf(it.share)), "
        if let p = it.paid { t += T("pagato il {0}", fmtShort(dateOf(p.on))) } else { t += T("da pagare") + (extra.map { ", " + $0 } ?? "") }
        return t
    }

    private func itemRow(_ it: Item, pk: String, y: Int, m: Int, hdr: PersonHeader, last: Bool) -> some View {
        let isPaid = it.paid != nil
        let extra: String? = isPaid ? nil : (changeText(it, pk: pk, y: y, m: m) ?? dueText(it, hdr: hdr) ?? (it.sub.cycle > 1 ? rateText(it, pk: pk, y: y, m: m) : nil))
        return Row(last: last) {
            Button { store.togglePaid(it, pk); UIImpactFeedbackGenerator(style: .light).impactOccurred() } label: { CheckCircle(on: isPaid) }
                .buttonStyle(.plain)
            Tile(cat: it.sub.cat)
            VStack(alignment: .leading, spacing: 2) {
                Text(it.sub.name).foregroundStyle(isPaid ? pal.ink2 : pal.fg)
                if !isPaid { secondaryLine(it, pk: pk, y: y, m: m, hdr: hdr) }
            }.frame(maxWidth: .infinity, alignment: .leading)
            Text(chf(it.share)).monospacedDigit().foregroundStyle(isPaid ? pal.ink2 : pal.fg)
        }
        // per VoiceOver la riga è un solo elemento: "Spotify, CHF 5.75, da pagare", e si tocca due volte per segnare
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(itemSpoken(it, extra: extra))
        .accessibilityHint(isPaid ? T("Tocca due volte per segnare come non pagato") : T("Tocca due volte per segnare come pagato"))
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { store.togglePaid(it, pk) }
    }

    /// Al massimo una riga sotto il nome: nuovo prezzo > scadenza diversa > rata.
    @ViewBuilder private func secondaryLine(_ it: Item, pk: String, y: Int, m: Int, hdr: PersonHeader) -> some View {
        let change: String? = changeText(it, pk: pk, y: y, m: m)
        let due: String? = dueText(it, hdr: hdr)
        if let change {
            Text(change).fs(FS.sub, .semibold).foregroundStyle(pal.warn).fixedSize(horizontal: false, vertical: true)
        } else if let due {
            Text(due).fs(FS.sub).foregroundStyle(pal.ink2).fixedSize(horizontal: false, vertical: true)
        } else if it.sub.cycle > 1 {
            Text(rateText(it, pk: pk, y: y, m: m)).fs(FS.sub).foregroundStyle(pal.ink2).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func changeText(_ it: Item, pk: String, y: Int, m: Int) -> String? {
        let nk = keyOf(D(y, m + 1, 1))
        guard let h = it.sub.history.first(where: { $0.from == nk }) else { return nil }
        let ns: Member? = h.members.first(where: { personKey($0.name) == pk })
        let nv: Double = ns.map { dueShare(effSub(it.sub, nk), $0.share, (m + 1) % 12 + 1) } ?? 0
        return abs(nv - it.share) > 0.004 ? T("Da {0}: {1} (nuovo prezzo)", MONTHS[(m + 1) % 12], chf(nv)) : nil
    }

    private func dueText(_ it: Item, hdr: PersonHeader) -> String? {
        if it.late > 0 {
            if let hl = hdr.late, hl == it.late { return nil }
            return T("scaduto il {0} · {1} g di ritardo", fmtDM(it.due), it.late)
        }
        if let hd = hdr.due, sameDay(it.due, hd) { return nil }
        return T("entro {0}", fmtDM(it.due))
    }

    private func rateText(_ it: Item, pk: String, y: Int, m: Int) -> String {
        if it.sub.split != "rate" { return T("rinnovo: quota intera") }
        let mem: Member? = terms(it.sub, mkey(y, m)).members.first(where: { personKey($0.name) == pk })
        return T("rata di {0} {1}", chf(mem?.share ?? it.share), per(it.sub.cycle, .current))
    }

    @ViewBuilder private func pastBlock(_ p: Person, _ past: [Item], _ y: Int) -> some View {
        let open = expanded.contains(p.key)
        let sum: Double = past.reduce(0) { $0 + $1.share }
        Button {
            withMotion(.easeOut(duration: 0.2)) { if open { expanded.remove(p.key) } else { expanded.insert(p.key) } }
        } label: {
            HStack(spacing: 10) {
                Text(Tn(past.count, "{0} mese passato non pagato", "{0} mesi passati non pagati"))
                    .foregroundStyle(pal.fg).frame(maxWidth: .infinity, alignment: .leading)
                Text(chf(sum)).fontWeight(.semibold).monospacedDigit().foregroundStyle(pal.late)
                Image(systemName: "chevron.right").fs(14, .semibold)
                    .rotationEffect(.degrees(open ? 90 : 0)).foregroundStyle(pal.ink2).accessibilityHidden(true)
            }
            .padding(.horizontal, 16).padding(.vertical, 12).frame(minHeight: 48).contentShape(Rectangle())
        }.buttonStyle(.plain)
        Rectangle().fill(pal.sep).frame(height: 0.5).padding(.leading, 16)
        if open {
            ForEach(past) { it in
                Row {
                    Button {
                        var d = store.data; d.setPaid(it.y, it.m, it.sub.id, p.key, it.share, true); store.data = d
                        store.show(T("{0}: {1} di {2} pagato", p.name, it.sub.name, MONTHS[it.m]))
                    } label: { CheckCircle(on: false) }
                        .buttonStyle(.plain)
                    Tile(cat: it.sub.cat)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(it.sub.name) · \(MONTHS[it.m])\(it.y != y ? " \(it.y)" : "")").foregroundStyle(pal.fg)
                        ScorriSeLungo(T("{0} g di ritardo", it.late)).fs(FS.sub).foregroundStyle(pal.late)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    Text(chf(it.share)).monospacedDigit().foregroundStyle(pal.fg)
                }
                .padding(.leading, 28)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(T("{0} di {1}{2}, {3}, da pagare, {4}", it.sub.name, MONTHS[it.m], it.y != y ? " \(it.y)" : "", chf(it.share),
                                      Tn(it.late, "{0} giorno di ritardo", "{0} giorni di ritardo")))
                .accessibilityHint(T("Tocca due volte per segnare come pagato"))
                .accessibilityAddTraits(.isButton)
                .accessibilityAction {
                    var d = store.data; d.setPaid(it.y, it.m, it.sub.id, p.key, it.share, true); store.data = d
                    store.show(T("{0}: {1} di {2} pagato", p.name, it.sub.name, MONTHS[it.m]))
                }
            }
        }
    }

    // MARK: persone in pari

    @ViewBuilder private func settledBlock(_ settled: [Person], _ y: Int, _ m: Int) -> some View {
        SecHead(text: T("In pari"))
        Card {
            ForEach(Array(settled.enumerated()), id: \.element.id) { i, p in
                let isOpen = expandedPaid.contains(p.key)
                let paidSum: Double = p.items.filter { $0.paid != nil }.reduce(0) { $0 + $1.share }
                let lastPerson = i == settled.count - 1
                Button {
                    withMotion(.easeOut(duration: 0.2)) {
                        if isOpen { expandedPaid.remove(p.key) } else { expandedPaid.insert(p.key) }
                    }
                } label: {
                    HStack(spacing: 10) {
                        Text(p.name).foregroundStyle(pal.ink2).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                        Text("✓").fontWeight(.semibold).foregroundStyle(pal.ok)
                        Text(chf(paidSum)).monospacedDigit().foregroundStyle(pal.ink2)
                        Image(systemName: "chevron.right").fs(14, .semibold)
                            .rotationEffect(.degrees(isOpen ? 90 : 0)).foregroundStyle(pal.ink2).accessibilityHidden(true)
                    }
                    .padding(.horizontal, 16).padding(.vertical, 12).frame(minHeight: 48).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(T("{0}, in pari, {1}", p.name, chf(paidSum)))
                if isOpen || !lastPerson { Rectangle().fill(pal.sep).frame(height: 0.5).padding(.leading, 16) }
                if isOpen {
                    ForEach(Array(p.items.enumerated()), id: \.element.id) { j, it in
                        itemRow(it, pk: p.key, y: y, m: m, hdr: PersonHeader(), last: lastPerson && j == p.items.count - 1)
                    }
                }
            }
        }
    }

    private func enc(_ s: String) -> String { s.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "" }
    private func open(_ s: String) { if let u = URL(string: s) { UIApplication.shared.open(u) } }
}

/// Riga "Numero" in Questo mese: compare solo se la persona deve e non ha ancora un numero.
struct PhoneRow: View {
    @Environment(\.pal) private var pal
    let pk: String
    let name: String
    var body: some View {
        Row(last: true) {
            Text(T("Numero")).foregroundStyle(pal.fg)
            PhoneField(pk: pk, name: name, fromMonth: true)
        }
    }
}

/// Campo del numero di telefono di una persona (per WhatsApp e SMS).
/// Salva quando si esce dal campo o con "Salva", non a ogni cifra.
struct PhoneField: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    let pk: String
    let name: String
    var fromMonth: Bool = false
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: 8) {
            TextField(T("Aggiungi numero"), text: $text)
                .keyboardType(.phonePad).textContentType(.telephoneNumber)
                .multilineTextAlignment(.trailing).foregroundStyle(phoneIsValid(text) ? pal.accentText : pal.late)
                .focused($focused)
                .accessibilityLabel(T("Numero di {0}", name))
                .onAppear { text = store.data.contacts[pk] ?? "" }
                .onSubmit { saveNumber() }
                .onChange(of: focused) { _, isFocused in if !isFocused { saveNumber() } }
                .onDisappear { saveNumber() }
            if focused {
                Button(T("Salva")) { focused = false }
                    .fs(FS.sub, .semibold).foregroundStyle(pal.accentText).buttonStyle(.plain)
            }
        }
    }

    private func saveNumber() {
        let v = text.jsTrimmed
        if (store.data.contacts[pk] ?? "") == v { return }
        if !phoneIsValid(v) { // più di 15 cifre non è un numero: non si salva, si torna a quello di prima
            store.show(T("Numero troppo lungo: al massimo {0} cifre", MAX_PHONE_DIGITS))
            text = store.data.contacts[pk] ?? ""
            return
        }
        if v.isEmpty { store.data.contacts.removeValue(forKey: pk) } else { store.data.contacts[pk] = v }
        if !v.isEmpty { store.show(fromMonth ? T("Numero salvato · lo cambi in Impostazioni") : T("Numero salvato")) }
    }
}
