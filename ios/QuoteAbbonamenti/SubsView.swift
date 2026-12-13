import SwiftUI

/// Elenco degli abbonamenti.
struct SubsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @State private var editing: Sub? = nil
    @State private var newSub = false

    var body: some View {
        VStack(spacing: 0) {
            TopBar("Abbonamenti") {
                Button { newSub = true } label: { Image(systemName: "plus").font(.system(size: 24, weight: .medium)) }.accessibilityLabel("Nuovo abbonamento")
            }
            ScrollView {
                VStack(spacing: 6) {
                    if store.data.subs.isEmpty {
                        EmptyState(title: "Nessun abbonamento", text: "Aggiungi Spotify, Netflix o qualsiasi abbonamento che dividi.",
                                   actions: [("Aggiungi abbonamento", false, { newSub = true }), ("Prova con dati di esempio", true, { store.loadSample() })])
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
        Card {
            ForEach(subs.indices, id: \.self) { i in
                let s = subs[i], t = terms(s, k)
                Row(last: i == subs.count - 1, action: { editing = s }) {
                    Tile(cat: s.cat)
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 6) {
                            Text(s.name).fontWeight(.semibold).foregroundStyle(pal.fg).lineLimit(1)
                            if inTrial(s), let e = parseISO(s.trialEnd) { Badge(text: "prova fino \(fmtDM(e))", kind: "mid") }
                        }
                        Text(subLine(s, t)).font(.system(size: FS.sub)).foregroundStyle(pal.ink2).lineLimit(1).truncationMode(.tail)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .trailing, spacing: 1) {
                        Text(chf(t.total)).monospacedDigit().foregroundStyle(pal.fg)
                        if effSub(s, k).cycle > 1 { Text(PER[effSub(s, k).cycle] ?? "").font(.system(size: FS.min)).foregroundStyle(pal.ink2) }
                    }
                }
            }
        }
        SecFoot("La tua parte ≈ \(chf(mine)) al mese")
    }

    /// Una sola riga sotto il nome: prima la quota (o il rinnovo vicino), poi le persone,
    /// così se non c'è spazio si tagliano i nomi e non l'importo.
    private func subLine(_ s: Sub, _ t: Terms) -> String {
        let who = t.members.isEmpty ? "Solo tu" : t.members.map(\.name).joined(separator: ", ")
        let c: Date? = !inTrial(s) && (s.cycle > 1 || s.renewalAlert) ? nextCharge(s) : nil
        let first: String
        if let c, daysBetween(now(), c) <= 30 { first = "rinnovo \(fmtDM(c))" } else { first = "tua \(chf(myShareOf(t)))" }
        return t.members.isEmpty ? "\(who) · \(first)" : "\(first) · \(who)"
    }
}
