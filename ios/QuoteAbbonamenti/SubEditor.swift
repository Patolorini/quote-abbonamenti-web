import SwiftUI

/// Scheda di un abbonamento: nuovo o da modificare.
struct SubEditor: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @Environment(\.dismiss) private var dismiss

    let original: Sub?
    @State private var d: Sub
    @State private var catTouched: Bool
    @State private var eff = 0
    @State private var startDate: Date
    @State private var pastPaid = true
    @State private var remOn: Bool
    @State private var remDay: Int
    @State private var remTime: Date
    @State private var trialEnd: Date
    @State private var delConfirm = false
    /// Chiave originale di ogni persona (vuota se nuova), per riconoscere una persona rinominata.
    @State private var origKeys: [String]
    // Inserimento rapido (solo nuovo abbonamento): il modulo o un pannello dentro lo stesso foglio. Solo in memoria: mai nei dati o nel backup.
    private enum Pannello { case modulo, catalogo, incolla }
    /// Dove va il fuoco di VoiceOver tornando al modulo.
    private enum Foco: Hashable { case catalogo, incolla, costo }
    @State private var pannello = Pannello.modulo
    /// Il ciclo del modulo: nil = intatto, "" = scelto a mano, altrimenti il nome del servizio da cui viene (catalogo o lettura). Un ciclo solo assunto da una lettura non lo sovrascrive.
    @State private var cicloScelto: String? = nil
    @State private var toccoBloccato = false
    @State private var costoDaScrivere = false
    @AccessibilityFocusState private var foco: Foco?
    @Environment(\.dynamicTypeSize) private var misuraTesto
    private let cur: Terms?
    private let origDate: Date
    private let ownRem: Reminder?

    init(sub: Sub?) {
        original = sub
        let st = AppStore.shared
        let c = sub.map { terms($0, "9999-12") }
        cur = c
        var draft = sub ?? Sub()
        if let c { draft.total = c.total; draft.members = c.members }
        if sub == nil {
            draft.members = [Member(name: "", share: 0)]
            draft.renewal = now().mo + 1 // come il web: il mese di rinnovo parte da quello corrente
        }
        _d = State(initialValue: draft)
        _origKeys = State(initialValue: draft.members.map { (m: Member) -> String in sub == nil ? "" : personKey(m.name) })
        _catTouched = State(initialValue: sub != nil)
        let od = sub?.startDate ?? startOfDay(now())
        origDate = od
        let viewFirst = D(st.viewY, st.viewM, 1)
        _startDate = State(initialValue: sub == nil && monthsAgo(viewFirst) > 0 ? viewFirst : od)
        let own = sub.flatMap { s in st.data.reminders.first { !$0.all && $0.subs == [s.id] } }
        ownRem = own
        _remOn = State(initialValue: own != nil)
        _remDay = State(initialValue: own?.day ?? (od.d > 28 ? 1 : od.d))
        _remTime = State(initialValue: D(2000, 0, 1, own?.h ?? 9, own?.m ?? 0))
        _trialEnd = State(initialValue: parseISO(sub?.trialEnd) ?? D(now().y, now().mo, now().d + 30))
        if let s = sub, st.data.payments[keyOf(now())]?.keys.contains(where: { $0.hasPrefix(s.id + "|") }) == true { _eff = State(initialValue: 1) }
    }

    private var isNew: Bool { original == nil }
    private func cleanMembers() -> [Member] { d.members.map { Member(name: $0.name.jsTrimmed, share: round2($0.share)) }.filter { !$0.name.isEmpty && $0.share > 0 } }
    private var dup: String? { var seen = Set<String>(); for x in cleanMembers() { let k = personKey(x.name); if seen.contains(k) { return x.name }; seen.insert(k) }; return nil }
    /// Periodicità, mese di rinnovo o divisione cambiati: vanno nello storico come totale e persone, così i mesi passati restano com'erano.
    private var structChanged: Bool {
        guard let o = original, let cur else { return false }
        return d.cycle != (cur.cycle ?? o.cycle) || d.renewal != (cur.renewal ?? o.renewal) || d.split != (cur.split ?? o.split)
    }
    private var termsChanged: Bool {
        guard let cur else { return false }
        let a = cur.members.map { "\(personKey($0.name)):\(round2($0.share))" }, b = cleanMembers().map { "\(personKey($0.name)):\($0.share)" }
        return round2(cur.total) != round2(d.total) || a != b || structChanged
    }
    /// La data d'inizio è cambiata (o l'abbonamento è nuovo): solo allora il giorno d'addebito si ricalcola.
    private var startChanged: Bool { isNew || startOfDay(startDate) != origDate }
    private var billing: Int { startChanged ? startDate.d : d.billingDay }
    /// Le quote delle persone superano il costo: non si può salvare (il messaggio rosso sotto l'elenco dice di quanto).
    private var exceeds: Bool { sharesExceedTotal(total: d.total, shares: cleanMembers().map(\.share)) }
    private var canSave: Bool { !d.name.jsTrimmed.isEmpty && d.total > 0 && dup == nil && !exceeds }
    private var saveHint: String { dup != nil ? T("Due persone hanno lo stesso nome") : exceeds ? T("Le quote delle persone superano il costo") : d.total <= 0 ? T("Inserisci il costo") : T("Inserisci il nome") }

    private var titolo: String {
        switch pannello {
        case .catalogo: return T("Scegli dal catalogo")
        case .incolla: return T("Incolla una ricevuta")
        case .modulo: return isNew ? T("Nuovo abbonamento") : T("Modifica")
        }
    }
    /// Con un pannello aperto il Salva non c'è (come sul web).
    private var azioneSalva: (() -> Void)? {
        if pannello != .modulo { return nil }
        return { save() }
    }

    var body: some View {
        VStack(spacing: 0) {
            SheetBar(title: titolo, saveEnabled: canSave, disabledHint: saveHint, onCancel: annulla, onSave: azioneSalva)
            // ZStack e non Group: durante la dissolvenza il vecchio e il nuovo si sovrappongono, invece di dividersi l'altezza
            ZStack(alignment: .top) {
                switch pannello {
                case .modulo: modulo
                case .catalogo: CatalogoPanel(scegli: scegli, indietro: { torna() })
                case .incolla: IncollaPanel(cicloModulo: d.cycle, applicaCiclo: applicaCiclo, usa: usa, indietro: { torna() })
                }
            }
            .frame(maxHeight: .infinity, alignment: .top)
            .allowsHitTesting(!toccoBloccato)
        }
        .background(pal.bg.ignoresSafeArea())
        .presentationDragIndicator(.visible)
        // con un pannello aperto lo scorrimento in giù non chiude il foglio (si perderebbe il modulo): si torna con "‹ Indietro", Annulla o Esc
        .interactiveDismissDisabled(pannello != .modulo)
        .accessibilityAction(.escape) { annulla() }
    }

    private var modulo: some View {
        ScrollView {
            VStack(spacing: 6) {
                if isNew { rapidi }
                nameCost
                if d.cycle > 1 { renewal }
                startSection
                categories
                people
                if termsChanged { effective }
                reminderSection
                renewalAlerts
                if !isNew { deleteRow }
            }.screen().padding(.bottom, 30).padding(.top, 6)
        }.scrollDismissesKeyboard(.interactively)
    }

    // MARK: inserimento rapido

    @ViewBuilder private var rapidi: some View {
        if misuraTesto.isAccessibilitySize {
            VStack(spacing: 10) { bottoniRapidi }
        } else {
            HStack(spacing: 10) { bottoniRapidi }
        }
    }
    @ViewBuilder private var bottoniRapidi: some View {
        BottoneRapido(titolo: T("Scegli dal catalogo"), azione: { vai(.catalogo) }).accessibilityFocused($foco, equals: Foco.catalogo)
        BottoneRapido(titolo: T("Incolla una ricevuta"), azione: { vai(.incolla) }).accessibilityFocused($foco, equals: Foco.incolla)
    }

    /// Cambia pannello; per un attimo il foglio non riceve tocchi: il secondo tocco di un doppio tocco non deve cadere sul pannello nuovo.
    private func vai(_ p: Pannello) {
        toccoBloccato = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { toccoBloccato = false }
        withMotion(.easeInOut(duration: 0.2)) { pannello = p }
    }
    /// "Annulla" con un pannello aperto torna al modulo.
    private func annulla() {
        if pannello == .modulo { dismiss() } else { torna() }
    }
    /// Torna al modulo (la ricerca e il testo incollato spariscono con il pannello). Dopo una scelta il fuoco va al Costo, altrimenti al pulsante che aveva aperto il pannello.
    private func torna(dopoScelta: Bool = false) {
        let era = pannello
        costoDaScrivere = dopoScelta && d.total <= 0
        vai(.modulo)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            costoDaScrivere = false
            if dopoScelta { foco = Foco.costo }
            else if era == .catalogo { foco = Foco.catalogo }
            else { foco = Foco.incolla }
        }
    }
    private func scegli(_ v: VoceCatalogo) {
        guard pannello == .catalogo else { return }
        d.name = v.nome
        d.cat = CATS[v.cat] != nil ? v.cat : "altro"
        d.cycle = v.ciclo
        cicloScelto = v.nome
        catTouched = true
        if v.ciclo > 1 { d.renewal = now().mo + 1 }
        torna(dopoScelta: true)
    }
    /// Il ciclo letto si applica se viene dal testo o dal catalogo; se è solo assunto, solo con il modulo intatto o se il testo porta un altro servizio del catalogo.
    private func applicaCiclo(_ r: RicevutaLetta) -> Bool {
        if !r.avvisi.contains("ciclo-assunto") { return true }
        guard let scelto = cicloScelto else { return true }
        return !scelto.isEmpty && r.dalCatalogo && r.nome != scelto
    }
    /// "Usa questi dati": compila il modulo (non salva).
    private func usa(_ r: RicevutaLetta) {
        guard pannello == .incolla else { return }
        if !r.nome.isEmpty {
            d.name = r.nome
            if r.dalCatalogo { d.cat = CATS[r.cat] != nil ? r.cat : "altro"; catTouched = true }
            else if !catTouched { d.cat = guessCat(r.nome) } // fuori catalogo il lettore non sa il tipo: non si sovrascrive una scelta dell'utente
        }
        let conCiclo = applicaCiclo(r)
        if conCiclo && [1, 3, 6, 12].contains(r.ciclo) {
            d.cycle = r.ciclo
            cicloScelto = r.avvisi.contains("ciclo-assunto") ? nil : r.nome
        }
        if let importo = r.importo, r.valuta == "CHF", importo > 0, importo <= MAX_AMOUNT { d.total = importo } // altra valuta: il Costo resta com'è, nessuna conversione
        if d.cycle > 1 && (conCiclo || r.mese != nil) { // ciclo tenuto e nessuna data: resta il mese già scelto
            if let m = r.mese, m >= 1, m <= 12 { d.renewal = m } else { d.renewal = now().mo + 1 }
        }
        if let g = r.giorno, g >= 1, g <= 31 { // solo il giorno, nel mese corrente (mai nel passato); 29-31 in un mese corto: l'ultimo giorno
            let oggi = now()
            startDate = D(oggi.y, oggi.mo, min(g, daysIn(oggi.y, oggi.mo)))
            if !remOn { remDay = startDate.d > 28 ? 1 : startDate.d }
        }
        torna(dopoScelta: true)
    }

    // MARK: sezioni

    private var nameCost: some View {
        Card {
            Row {
                Tile(cat: d.cat)
                TextField(T("Nome (es. Spotify Family)"), text: $d.name)
                    .onChange(of: d.name) { _, n in if !catTouched { d.cat = guessCat(n) } }
            }
            Row { Seg(options: [(1, T("Mese")), (3, T("3 mesi")), (6, T("6 mesi")), (12, T("Anno"))], value: Binding<Int>(get: { d.cycle }, set: { d.cycle = $0; cicloScelto = "" })) }
            Row(last: true) {
                Text(COST[d.cycle].map { T($0) } ?? T("Costo")).frame(maxWidth: .infinity, alignment: .leading)
                AmountField(placeholder: "0.00", value: $d.total, autofocus: costoDaScrivere).frame(maxWidth: 110)
                    .accessibilityLabel(T("Costo")).accessibilityFocused($foco, equals: Foco.costo)
                Text("CHF").fs(13).foregroundStyle(pal.ink2)
            }
        }
    }

    @ViewBuilder private var renewal: some View {
        SecHead(text: T("Rinnovo"))
        Card {
            Row {
                Text(T("Mese del rinnovo")).frame(maxWidth: .infinity, alignment: .leading)
                Picker("", selection: $d.renewal) { ForEach(1...12, id: \.self) { Text(cap(MONTHS[$0 - 1])).tag($0) } }.labelsHidden()
            }
            Row(last: true) { Seg(options: [("rate", T("Una rata al mese")), ("unica", T("Tutto al rinnovo"))], value: $d.split) }
        }
        SecFoot(d.split == "rate" ? T("La quota viene divisa in rate mensili, arrotondate ai 5 centesimi; l'ultima rata del periodo corregge la differenza.")
                : T("Nel mese del rinnovo ({0}) ognuno paga la quota intera; negli altri mesi niente.", MONTHS[((d.renewal - 1) % 12 + 12) % 12]))
    }

    @ViewBuilder private var startSection: some View {
        let ago = max(0, monthsAgo(startDate))
        let newPast = max(0, ago - (isNew ? 0 : max(0, monthsAgo(origDate))))
        SecHead(text: T("Da quando lo dividete"))
        Card {
            Row(last: newPast == 0) {
                Text(T("Dal giorno")).frame(maxWidth: .infinity, alignment: .leading)
                DatePicker("", selection: $startDate, displayedComponents: .date).labelsHidden().environment(\.locale, AppLang.current.locale)
            }
            if newPast > 0 {
                Row(last: true) {
                    Toggle(Tn(newPast, "Il mese scorso è già stato pagato", "I {0} mesi passati sono già stati pagati"), isOn: $pastPaid).tint(pal.accent)
                }
            }
        }
        SecFoot(d.cycle == 1 ? T("L'addebito è il {0} di ogni mese.", billing > 0 ? billing : startDate.d) : T("L'addebito è il {0} di ogni rinnovo.", billing > 0 ? billing : startDate.d))
        if newPast > 0 { SecFoot(pastPaid ? T("I mesi passati vengono segnati come pagati: li trovi con ‹ in Questo mese e puoi togliere la spunta a chi non ha pagato.") : T("I mesi passati restano da pagare: in Questo mese li trovi tra gli arretrati.")) }
    }

    @ViewBuilder private var categories: some View {
        SecHead(text: T("Tipo"))
        Card {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 10) {
                ForEach(CAT_ORDER, id: \.self) { c in
                    Button { d.cat = c; catTouched = true } label: {
                        VStack(spacing: 6) {
                            Tile(cat: c, size: 42)
                            Text(T(CATS[c]!.name)).fs(12, d.cat == c ? .bold : .regular).multilineTextAlignment(.center).lineLimit(2).foregroundStyle(pal.fg)
                        }
                        .frame(maxWidth: .infinity).padding(.vertical, 6)
                        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(d.cat == c ? pal.accent : .clear, lineWidth: 2))
                    }.buttonStyle(.plain)
                }
            }.padding(12)
        }
    }

    @ViewBuilder private var people: some View {
        let others = cleanMembers().reduce(0) { $0 + $1.share }, mine = d.total - others // solo le righe che si salvano (con nome e quota), come il web
        SecHead(text: d.cycle == 1 ? T("Con chi lo dividi") : T("Con chi lo dividi (quota {0})", per(d.cycle, .current)))
        Card {
            ForEach(d.members.indices, id: \.self) { i in
                Row {
                    TextField(T("Nome"), text: Binding<String>(get: { i < d.members.count ? d.members[i].name : "" }, set: { v in if i < d.members.count { d.members[i].name = v } }))
                        .padding(.horizontal, 10).padding(.vertical, 8).background(pal.bg, in: RoundedRectangle(cornerRadius: 8))
                    AmountField(placeholder: "0.00", value: Binding<Double>(get: { i < d.members.count ? d.members[i].share : 0 }, set: { v in if i < d.members.count { d.members[i].share = v } }))
                        .padding(.horizontal, 10).padding(.vertical, 8).background(pal.bg, in: RoundedRectangle(cornerRadius: 8)).frame(maxWidth: 96)
                    Button { if i < d.members.count { d.members.remove(at: i); if i < origKeys.count { origKeys.remove(at: i) } } } label: { Image(systemName: "xmark").foregroundStyle(pal.accentText).frame(minWidth: 32, minHeight: 32).contentShape(Rectangle()) }.buttonStyle(.plain).accessibilityLabel(i < d.members.count && !d.members[i].name.jsTrimmed.isEmpty ? T("Rimuovi {0}", d.members[i].name.jsTrimmed) : T("Rimuovi persona"))
                }
            }
            Row(action: { d.members.append(Member(name: "", share: 0)); origKeys.append("") }) { LinkText(T("+ Aggiungi persona")) }
            Row(last: true, action: divideEqually) { LinkText(T("Dividi in parti uguali (te incluso)")) }
        }
        if let dp = dup { SecFoot(T("{0} compare due volte: usa nomi diversi.", dp), color: pal.late) }
        else if exceeds { SecFoot(T("Le quote superano il costo di {0}: riduci le quote per poter salvare.", chf(-mine)), color: pal.late) }
        else { SecFoot(T("La tua quota: {0} {1}.", chf(mine), per(d.cycle, .current))) }
    }

    private func divideEqually() {
        let named = d.members.indices.filter { !d.members[$0].name.jsTrimmed.isEmpty }
        guard d.total > 0, !named.isEmpty else { store.show(T("Inserisci prima il costo e almeno un nome")); return }
        let each = rappen(d.total / Double(named.count + 1))
        for i in named { d.members[i].share = each }
    }

    @ViewBuilder private var effective: some View {
        let from = D(now().y, now().mo + eff, 1)
        let before = original.map { terms($0, keyOf(D(from.y, from.mo - 1, 1))) }
        SecHead(text: T("Da quando vale il cambio"))
        Card {
            Row(last: true) {
                Text(T("Vale da")).frame(maxWidth: .infinity, alignment: .leading)
                Picker("", selection: $eff) {
                    ForEach(-6...12, id: \.self) { o in
                        let dd = D(now().y, now().mo + o, 1)
                        Text(o == 0 ? T("Questo mese") : o == 1 ? T("Il prossimo mese") : "\(cap(MONTHS[dd.mo])) \(dd.y)").tag(o)
                    }
                }.labelsHidden()
            }
        }
        if let before { SecFoot(T("Fino a {0} resta {1}; da {2} {3} diventa {4}. I pagamenti già segnati non cambiano.", MONTHS[(from.mo + 11) % 12], chf(before.total), MONTHS[from.mo], from.y, chf(d.total))) }
    }

    @ViewBuilder private var reminderSection: some View {
        let sid = original?.id ?? ""
        let shared = store.data.reminders.filter { r in r.on && (r.all || (!sid.isEmpty && r.subs.contains(sid))) && r.id != ownRem?.id }
        SecHead(text: T("Promemoria"))
        Card {
            ForEach(shared) { r in
                Row {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r.label.isEmpty ? whenText(r) : r.label)
                        Text(r.all ? T("Promemoria per tutti gli abbonamenti") : T("Promemoria condiviso con altri abbonamenti")).fs(13).foregroundStyle(pal.ink2)
                    }
                }
            }
            Row(last: !remOn) { Toggle(shared.isEmpty ? T("Promemoria ogni mese") : T("Aggiungi un promemoria solo per questo"), isOn: $remOn).tint(pal.accent) }
            if remOn {
                Row {
                    Text(T("Giorno del mese")).frame(maxWidth: .infinity, alignment: .leading)
                    Picker("", selection: $remDay) { ForEach(1...31, id: \.self) { Text($0 > 28 ? T("Il {0} (o l'ultimo giorno)", $0) : T("Il {0}", $0)).tag($0) } }.labelsHidden()
                }
                Row(last: true) {
                    Text(T("Ora")).frame(maxWidth: .infinity, alignment: .leading)
                    DatePicker("", selection: $remTime, displayedComponents: .hourAndMinute).labelsHidden().environment(\.locale, AppLang.current.locale)
                }
            }
        }
        SecFoot(reminderFoot(shared: shared))
    }

    private func reminderFoot(shared: [Reminder]) -> String {
        // frasi intere, unite da uno spazio: in italiano il testo è quello di sempre
        var frasi: [String] = []
        if ownRem?.on == false { frasi.append(T("Il promemoria di questo abbonamento è in pausa: lo riattivi in Promemoria.")) }
        if remOn {
            frasi.append(remDay > 28 ? T("Ogni mese il {0} (nei mesi più corti l'ultimo giorno): è la scadenza per pagare.", remDay) : T("Ogni mese il {0}: è la scadenza per pagare.", remDay))
            if !shared.isEmpty { frasi.append(T("Con più promemoria vale il primo del mese.")) }
            frasi.append(T("Lo trovi e lo modifichi anche in Promemoria."))
        } else {
            frasi.append(shared.isEmpty ? T("Senza promemoria la scadenza è il 1° del mese.") : T("La scadenza per pagare è il giorno del promemoria."))
        }
        return frasi.joined(separator: " ")
    }

    @ViewBuilder private var renewalAlerts: some View {
        let trial = d.trialEnd != nil
        SecHead(text: T("Rinnovo e disdetta"))
        Card {
            Row { Toggle(T("È una prova gratuita"), isOn: Binding(get: { d.trialEnd != nil }, set: { d.trialEnd = $0 ? dayISO(trialEnd) : nil })).tint(pal.accent) }
            if trial {
                Row {
                    Text(T("La prova finisce il")).frame(maxWidth: .infinity, alignment: .leading)
                    DatePicker("", selection: Binding(get: { trialEnd }, set: { trialEnd = $0; d.trialEnd = dayISO($0) }), displayedComponents: .date).labelsHidden().environment(\.locale, AppLang.current.locale)
                }
            }
            Row(last: !(d.renewalAlert || trial) && trial) {
                Toggle(trial ? T("Avvisami prima della fine") : T("Avvisami prima del rinnovo"), isOn: Binding(get: { d.renewalAlert || trial }, set: { d.renewalAlert = $0 })).tint(pal.accent).disabled(trial)
            }
            if d.renewalAlert || trial {
                Row(last: trial) {
                    Text(Tn(d.alertDays, "{0} giorno prima", "{0} giorni prima")).frame(maxWidth: .infinity, alignment: .leading)
                    Stepper("", value: $d.alertDays, in: 1...30).labelsHidden()
                }
            }
            if !trial {
                Row(last: true) {
                    Text(T("Preavviso di disdetta")).frame(maxWidth: .infinity, alignment: .leading)
                    Picker("", selection: $d.notice) { ForEach([(0, T("Nessuno")), (7, T("7 giorni")), (14, T("14 giorni")), (30, T("1 mese")), (60, T("2 mesi")), (90, T("3 mesi"))], id: \.0) { Text($0.1).tag($0.0) } }.labelsHidden()
                }
            }
        }
        SecFoot(summary)
    }

    private var summary: String {
        if let te = parseISO(d.trialEnd) {
            let al = D(te.y, te.mo, te.d - d.alertDays)
            return T("La prova finisce {0}. Ti avviso {1}, così puoi disdire se non ti interessa.", fmtDate(te), fmtDate(al))
        }
        var s = d; s.billingDay = billing
        guard let c = nextCharge(s) else { return "" }
        // frasi intere, unite da uno spazio: in italiano il testo è quello di sempre
        var frasi = [T("Addebito il {0} (il giorno d'inizio). Prossimo rinnovo: {1}. Per disdire: entro {2}.", billing > 0 ? billing : startDate.d, fmtDate(c), fmtDate(cancelDeadline(c, d.notice)))]
        if d.renewalAlert { frasi.append(T("Ti avviso {0}.", fmtDate(alertDate(c, d.notice, d.alertDays)))) }
        return frasi.joined(separator: " ")
    }

    private var deleteRow: some View {
        Card {
            Row(last: true, action: {
                guard delConfirm, let o = original else { delConfirm = true; return }
                var data = store.data
                data.subs.removeAll { $0.id == o.id }
                for mk in data.payments.keys { data.payments[mk] = data.payments[mk]?.filter { !$0.key.hasPrefix(o.id + "|") } }
                for i in data.reminders.indices { data.reminders[i].subs.removeAll { $0 == o.id } }
                data.reminders.removeAll { !$0.all && $0.subs.isEmpty && $0.id == ownRem?.id }
                store.data = data
                store.show(T("Abbonamento eliminato"))
                dismiss()
            }) { LinkText(delConfirm ? T("Tocca di nuovo per eliminare") : T("Elimina abbonamento"), danger: true) }
        }.padding(.top, 14)
    }

    // MARK: salvataggio

    private func save() {
        guard canSave else { return }
        var data = store.data
        let members = cleanMembers()
        var out = d
        out.name = d.name.jsTrimmed
        out.total = round2(d.total)
        out.members = members
        out.billingDay = billing
        let ago = max(0, monthsAgo(startDate))
        if startChanged { out.createdAt = dayISO(startDate); out.startDay = dayOnly(startDate) } // createdAt a mezzogiorno locale; startDay è il giorno vero (come il web)
        else if isoDayParts(out.startDay) == nil { out.startDay = dayOnly(origDate) } // vecchi dati: da ora il giorno non dipende più dal fuso
        if let o = original, let cur {
            if termsChanged {
                var hist = o.history
                if hist.isEmpty { hist.append(PriceChange(from: "0000-01", total: cur.total, members: cur.members)) }
                // le voci senza periodicità/rinnovo/divisione valevano quelle di prima del cambio: si fissano ora
                for i in hist.indices {
                    if hist[i].cycle == nil { hist[i].cycle = o.cycle }
                    if hist[i].renewal == nil { hist[i].renewal = o.renewal }
                    if hist[i].split == nil { hist[i].split = o.split }
                }
                let from = keyOf(D(now().y, now().mo + eff, 1))
                hist = hist.filter { $0.from < from || $0.from == "0000-01" }
                hist.append(PriceChange(from: from, total: out.total, members: members, cycle: out.cycle, renewal: out.renewal, split: out.split))
                out.history = hist
            } else { out.history = o.history }
            if let i = data.subs.firstIndex(where: { $0.id == o.id }) { data.subs[i] = out }
            let oldKeys = Set(cur.members.map { (m: Member) -> String in personKey(m.name) })
            let newKeys = Set(members.map { (m: Member) -> String in personKey(m.name) })
            for (m, ok) in zip(d.members, origKeys) {
                let nk = personKey(m.name)
                if !ok.isEmpty, !nk.isEmpty, nk != ok, !oldKeys.contains(nk), !newKeys.contains(ok) { data.followRename(out, from: ok, to: nk) }
            }
        } else {
            data.subs.append(out)
        }
        // promemoria solo per questo abbonamento
        if remOn {
            if let own = ownRem, let i = data.reminders.firstIndex(where: { $0.id == own.id }) {
                data.reminders[i].day = remDay; data.reminders[i].h = remTime.hh; data.reminders[i].m = remTime.mi // `on` non si tocca: un promemoria in pausa resta in pausa
                if own.label.isEmpty || own.label == original?.name { data.reminders[i].label = out.name }
            } else {
                var r = Reminder(); r.day = remDay; r.h = remTime.hh; r.m = remTime.mi
                r.start = isoString(startDate < startOfDay(now()) ? startOfDay(startDate) : Date()); r.label = out.name; r.all = false; r.subs = [out.id]
                data.reminders.append(r)
                Notifications.requestPermission()
            }
        } else if let own = ownRem { data.reminders.removeAll { $0.id == own.id } }
        // mesi passati già pagati
        let markTo = isNew ? 0 : max(0, monthsAgo(origDate))
        if pastPaid && ago > markTo {
            for a in stride(from: ago, to: markTo, by: -1) {
                let dd = D(now().y, now().mo - a, 1)
                for p in data.peopleFor(dd.y, dd.mo) { for it in p.items where it.sub.id == out.id && it.paid == nil {
                    data.setPaid(dd.y, dd.mo, out.id, p.key, it.share, true, at: it.due)
                } }
            }
        }
        store.data = data
        store.show(isNew ? (ago > 0 ? T("Abbonamento aggiunto dal {0}", fmtDate(startDate)) : T("Abbonamento aggiunto")) : T("Salvato"))
        dismiss()
    }
}

func monthsAgo(_ dt: Date) -> Int { (now().y - dt.y) * 12 + now().mo - dt.mo }

// MARK: pannelli dell'inserimento rapido

/// Pulsante dell'inserimento rapido (`pieno`: azione principale).
private struct BottoneRapido: View {
    @Environment(\.pal) private var pal
    let titolo: String
    var pieno = false
    let azione: () -> Void
    var body: some View {
        Button(action: azione) {
            ScorriSeLungo(titolo, inBottone: true).fs(15, .bold)
                .padding(.horizontal, 10).padding(.vertical, 8).frame(maxWidth: .infinity, minHeight: 48)
                .background(pieno ? pal.accent : pal.accentSoft, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(pieno ? pal.onAccent : pal.accentText)
                .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }.buttonStyle(.plain)
    }
}

private struct PannelloIndietro: View {
    @Environment(\.pal) private var pal
    let azione: () -> Void
    var body: some View {
        Button(action: azione) {
            Text(T("‹ Indietro")).fontWeight(.bold).foregroundStyle(pal.accentText)
                .padding(.horizontal, 8).frame(minWidth: 44, minHeight: 44, alignment: .leading)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(T("Indietro"))
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// "Scegli dal catalogo": ricerca e servizi raggruppati per tipo.
private struct CatalogoPanel: View {
    @Environment(\.pal) private var pal
    let scegli: (VoceCatalogo) -> Void
    let indietro: () -> Void
    @State private var ricerca = ""
    @FocusState private var cerco: Bool

    /// nil = nessuna ricerca (tutto il catalogo, per tipo).
    private var trovati: [VoceCatalogo]? { normalizza(ricerca).isEmpty ? nil : cercaCatalogo(ricerca) }

    var body: some View {
        let risultati = trovati
        ScrollView {
            LazyVStack(spacing: 6) {
                PannelloIndietro(azione: indietro)
                Card {
                    Row(last: true) {
                        Image(systemName: "magnifyingglass").foregroundStyle(pal.ink2).accessibilityHidden(true)
                        TextField(T("Cerca un servizio"), text: $ricerca)
                            .focused($cerco).autocorrectionDisabled().textInputAutocapitalization(.never).submitLabel(.search)
                            .accessibilityLabel(T("Cerca un servizio"))
                    }
                }
                if let risultati {
                    if risultati.isEmpty { SecFoot(T("Nessun servizio trovato")) }
                    else { elenco(risultati) }
                } else {
                    ForEach(CAT_ORDER, id: \.self) { c in gruppo(c) }
                }
            }.screen().padding(.bottom, 30).padding(.top, 6)
        }
        .scrollDismissesKeyboard(.interactively)
        .onAppear { DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { cerco = true } }
        .onChange(of: ricerca) { _, q in if q.count > 60 { ricerca = String(q.prefix(60)) } }
        .onChange(of: risultati?.isEmpty == true) { _, vuoto in
            if vuoto { UIAccessibility.post(notification: .announcement, argument: T("Nessun servizio trovato")) }
        }
    }

    @ViewBuilder private func gruppo(_ c: String) -> some View {
        let voci = CATALOGO.filter { $0.cat == c }
        if !voci.isEmpty {
            SecHead(text: T(CATS[c]!.name))
            elenco(voci)
        }
    }

    private func elenco(_ voci: [VoceCatalogo]) -> some View {
        Card {
            ForEach(voci) { v in
                Row(last: v.id == voci.last?.id, action: { scegli(v) }) {
                    Tile(cat: v.cat)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(v.nome).foregroundStyle(pal.fg)
                        Text(per(v.ciclo, .current)).fs(FS.sub).foregroundStyle(pal.ink2)
                    }
                }
            }
        }
    }
}

/// "Incolla una ricevuta": il testo, "Leggi", il riquadro di quello che si è trovato.
/// Il testo incollato e ciò che se n'è letto vivono solo qui: chiudendo il pannello o il foglio spariscono. Mai salvati, inviati o scritti in un registro.
private struct IncollaPanel: View {
    @Environment(\.pal) private var pal
    /// Il ciclo oggi nel modulo, e se quello letto si applicherebbe: per non dire "ho messo Mese" quando si tiene un altro ciclo.
    let cicloModulo: Int
    let applicaCiclo: (RicevutaLetta) -> Bool
    let usa: (RicevutaLetta) -> Void
    let indietro: () -> Void
    @State private var testo = ""
    @State private var esito: Esito? = nil
    @FocusState private var scrivo: Bool

    private enum Esito { case senzaTesto, niente, letto(RicevutaLetta) }

    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                PannelloIndietro(azione: indietro)
                Card { campo }
                SecFoot(T("Il testo resta solo su questo telefono."))
                BottoneRapido(titolo: T("Leggi"), pieno: true, azione: leggi).padding(.top, 6)
                risultato
            }.screen().padding(.bottom, 30).padding(.top, 6)
        }
        .scrollDismissesKeyboard(.interactively)
        .onAppear { DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { scrivo = true } }
        .onDisappear { testo = ""; esito = nil }
    }

    private var campo: some View {
        ZStack(alignment: .topLeading) {
            if testo.isEmpty {
                Text(T("Incolla qui il testo della ricevuta")).foregroundStyle(pal.ink2)
                    .padding(.horizontal, 16).padding(.vertical, 14)
                    .allowsHitTesting(false).accessibilityHidden(true)
            }
            TextEditor(text: $testo)
                .focused($scrivo)
                .scrollContentBackground(.hidden)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)
                .padding(.horizontal, 11).padding(.vertical, 6)
                .frame(height: 180)
                .accessibilityLabel(T("Incolla qui il testo della ricevuta"))
        }
        .onChange(of: testo) { _, t in
            if t.utf16.count > RIC_MAX_CHARS { testo = String(decoding: t.utf16.prefix(RIC_MAX_CHARS), as: UTF16.self) }
            esito = nil
        }
    }

    @ViewBuilder private var risultato: some View {
        switch esito {
        case .senzaTesto?:
            SecFoot(T("Incolla prima il testo della ricevuta."), color: pal.late)
        case .niente?:
            SecFoot(T("Non ho trovato niente di utile: compila il modulo a mano."), color: pal.late)
        case .letto(let r)?:
            Card {
                Text(riepilogo(r)).fontWeight(.semibold).foregroundStyle(pal.fg)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16).padding(.vertical, 12)
            }.padding(.top, 10)
            ForEach(avvisi(r), id: \.self) { a in SecFoot(a, color: pal.late) }
            HStack(spacing: 10) {
                BottoneRapido(titolo: T("Usa questi dati"), pieno: true, azione: { usa(r) })
                BottoneRapido(titolo: T("Annulla"), azione: indietro)
            }.padding(.top, 10)
        case nil:
            EmptyView()
        }
    }

    private func riepilogo(_ r: RicevutaLetta) -> String {
        var parti: [String] = []
        if !r.nome.isEmpty { parti.append(r.nome) }
        if let importo = r.importo { parti.append((r.valuta ?? "CHF") + " " + String(format: "%.2f", importo)) }
        if !r.avvisi.contains("ciclo-assunto") { parti.append(per(r.ciclo, .current)) }
        if let g = r.giorno { parti.append(T("addebito il {0}", g)) }
        return T("Ho trovato:") + " " + parti.joined(separator: " · ")
    }

    /// Gli avvisi da mostrare, tradotti (giorno-assente non si dice).
    private func avvisi(_ r: RicevutaLetta) -> [String] {
        r.avvisi.compactMap { c -> String? in
            if c.hasPrefix("valuta:") { return T("Importo in {0}: controlla", String(c.dropFirst(7))) }
            switch c {
            case "ciclo-assunto": return cicloModulo != 1 && !applicaCiclo(r) ? nil : T("Ciclo non trovato: ho messo Mese") // ciclo tenuto: "ho messo Mese" non sarebbe vero
            case "importo-assente": return T("Importo non trovato")
            case "importi-multipli": return T("Più importi: controlla quello giusto")
            case "nome-assente": return T("Nome non trovato")
            default: return nil
            }
        }
    }

    private func leggi() {
        scrivo = false
        if testo.jsTrimmed.isEmpty {
            esito = .senzaTesto
            annuncia([T("Incolla prima il testo della ricevuta.")])
            return
        }
        let r = leggiRicevuta(testo, oggi: now())
        let utile = !r.nome.isEmpty || r.importo != nil || r.giorno != nil || !r.avvisi.contains("ciclo-assunto")
        if utile {
            esito = .letto(r)
            annuncia([riepilogo(r)] + avvisi(r))
        } else {
            esito = .niente
            annuncia([T("Non ho trovato niente di utile: compila il modulo a mano.")])
        }
    }

    /// VoiceOver legge l'esito (come la regione "status" del web).
    private func annuncia(_ frasi: [String]) {
        let frase = frasi.joined(separator: " ")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { UIAccessibility.post(notification: .announcement, argument: frase) }
    }
}
