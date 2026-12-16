import SwiftUI

/// Un gruppo della scheda Abbonamenti: il tipo, le posizioni (nell'elenco dato) dei suoi abbonamenti e il totale al mese.
struct GruppoTipo: Equatable {
    let cat: String
    let indici: [Int]
    let totale: Double
}

/// Raggruppa per tipo (nell'ordine di CAT_ORDER, solo i tipi con almeno un abbonamento; un tipo sconosciuto va in "altro").
/// Dentro ogni gruppo l'ordine è quello dell'elenco dato (già alfabetico); `totale` = somma dei costi al mese.
func gruppiPerTipo(_ voci: [(cat: String, mensile: Double)]) -> [GruppoTipo] {
    var indici: [String: [Int]] = [:], totali: [String: Double] = [:]
    for (i, v) in voci.enumerated() {
        let c = CAT_ORDER.contains(v.cat) ? v.cat : "altro"
        indici[c, default: []].append(i)
        totali[c, default: 0] += v.mensile
    }
    return CAT_ORDER.compactMap { c in indici[c].map { GruppoTipo(cat: c, indici: $0, totale: totali[c] ?? 0) } }
}

/// Elenco degli abbonamenti.
struct SubsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @State private var editing: Sub? = nil
    @State private var newSub = false
    /// Tipi chiusi: solo in memoria (tutti aperti a ogni avvio, non nei dati né nel backup).
    @State private var closedCats: Set<String> = []

    var body: some View {
        VStack(spacing: 0) {
            TopBar(T("Abbonamenti")) {
                Button { newSub = true } label: { Image(systemName: "plus").fs(24, .medium) }.accessibilityLabel(T("Nuovo abbonamento"))
            }
            ScrollView {
                VStack(spacing: 6) {
                    if store.data.subs.isEmpty {
                        EmptyState(title: T("Nessun abbonamento"), text: T("Aggiungi Spotify, Netflix o qualsiasi abbonamento che dividi."),
                                   actions: [(T("Aggiungi abbonamento"), false, { newSub = true }), (T("Prova con dati di esempio"), true, { store.loadSample() })])
                    } else { list }
                }.screen().padding(.bottom, 24).padding(.top, 6)
            }
        }
        .onAppear { if store.openNewSub { store.openNewSub = false; newSub = true } }
        .sheet(item: $editing) { s in SubEditor(sub: s).privacyCovered().environment(store).environment(\.pal, pal) }
        .sheet(isPresented: $newSub) { SubEditor(sub: nil).privacyCovered().environment(store).environment(\.pal, pal) }
        .onChange(of: store.lockEpoch) { _, _ in editing = nil; newSub = false }
    }

    @ViewBuilder private var list: some View {
        let k = keyOf(now())
        let subs = store.data.subs.sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
        let mine: Double = subs.reduce(0.0) { $0 + monthly(effSub($1, k), myShareOf(terms($1, k))) }
        let gruppi = gruppiPerTipo(subs.map { (cat: $0.cat, mensile: monthly(effSub($0, k), terms($0, k).total)) })
        ForEach(Array(gruppi.enumerated()), id: \.element.cat) { gi, g in
            let open = !closedCats.contains(g.cat)
            Card {
                Row(last: !open, action: { withMotion(.easeInOut(duration: 0.2)) { if open { closedCats.insert(g.cat) } else { closedCats.remove(g.cat) } } }) {
                    Tile(cat: g.cat)
                    VStack(alignment: .leading, spacing: 2) {
                        ScorriSeLungo(T(CATS[g.cat]?.name ?? "Altro"), inBottone: true).fontWeight(.semibold).foregroundStyle(pal.fg)
                        Text(Tn(g.indici.count, "{0} abbonamento", "{0} abbonamenti")).fs(FS.sub).foregroundStyle(pal.ink2).lineLimit(1)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    Text(chf(g.totale)).monospacedDigit().foregroundStyle(pal.fg).lineLimit(1)
                    Image(systemName: "chevron.right").fs(14, .semibold).foregroundStyle(pal.ink2)
                        .rotationEffect(.degrees(open ? 90 : 0)).accessibilityHidden(true)
                }
                .accessibilityAddTraits(.isButton)
                .accessibilityHint(open ? T("Chiudi") : "")
                if open {
                    ForEach(g.indici, id: \.self) { i in
                        subRow(subs[i], k, last: i == g.indici.last)
                    }
                }
            }
            .padding(.top, gi == 0 ? 0 : 6)
        }
        SecFoot(T("La tua parte ≈ {0} al mese", chf(mine)))
    }

    @ViewBuilder private func subRow(_ s: Sub, _ k: String, last: Bool) -> some View {
        let t = terms(s, k)
        Row(last: last, action: { editing = s }) {
            Tile(cat: s.cat)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(s.name).fontWeight(.semibold).foregroundStyle(pal.fg).lineLimit(1)
                    if inTrial(s), let e = parseISO(s.trialEnd) { Badge(text: T("prova fino {0}", fmtDM(e)), kind: "mid") }
                }
                // riga tutta di testo fisso (nessuna persona): scorre se non entra; con i nomi delle persone resta tagliata in fondo, così l'importo si legge sempre
                Group { if t.members.isEmpty { ScorriSeLungo(subLine(s, t), inBottone: true) } else { Text(subLine(s, t)).lineLimit(1).truncationMode(.tail) } }.fs(FS.sub).foregroundStyle(pal.ink2)
            }.frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: 1) {
                Text(chf(t.total)).monospacedDigit().foregroundStyle(pal.fg)
                if effSub(s, k).cycle > 1 { Text(per(effSub(s, k).cycle, .current)).fs(FS.min).foregroundStyle(pal.ink2) }
            }
        }
    }

    /// Una sola riga sotto il nome: prima la quota (o il rinnovo vicino), poi le persone,
    /// così se non c'è spazio si tagliano i nomi e non l'importo.
    private func subLine(_ s: Sub, _ t: Terms) -> String {
        let who = t.members.isEmpty ? T("Solo tu") : t.members.map(\.name).joined(separator: ", ")
        let c: Date? = !inTrial(s) && (s.cycle > 1 || s.renewalAlert) ? nextCharge(s) : nil
        let first: String
        if let c, daysBetween(now(), c) <= 30 { first = T("rinnovo {0}", fmtDM(c)) } else { first = T("tua {0}", chf(myShareOf(t))) }
        return t.members.isEmpty ? "\(who) · \(first)" : "\(first) · \(who)"
    }
}
