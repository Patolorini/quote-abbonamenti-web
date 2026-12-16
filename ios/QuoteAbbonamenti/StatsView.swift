import SwiftUI
import Charts

/// Statistiche: la tua spesa, per tipo, incassi degli ultimi 6 mesi, puntualità, più cari.
struct StatsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @ScaledMetric(relativeTo: .largeTitle) private var heroSize: CGFloat = FS.hero
    @ScaledMetric(relativeTo: .body) private var bodySize: CGFloat = FS.body
    /// Elenchi lunghi aperti (Puntualità, Più cari): solo in memoria, chiusi a ogni avvio.
    @State private var puntualitaAperta = false
    @State private var piuCariAperto = false

    var body: some View {
        VStack(spacing: 0) {
            TopBar(T("Statistiche"))
            ScrollView {
                VStack(spacing: 6) {
                    if store.data.subs.isEmpty {
                        EmptyState(title: T("Ancora niente da mostrare"), text: T("Aggiungi un abbonamento: qui vedrai quanto spendi e chi paga puntuale."), actions: [(T("Prova con dati di esempio"), true, { store.loadSample() })])
                    } else { content }
                }.screen().padding(.bottom, 24).padding(.top, 6)
            }
        }
    }

    struct Bar: Identifiable { let id = UUID(); let month: String; let kind: String; let value: Double }

    @ViewBuilder private var content: some View {
        let data = store.data, k = keyOf(now())
        let mine = data.subs.reduce(0.0) { $0 + monthly(effSub($1, k), myShareOf(terms($1, k))) }
        let all = data.subs.reduce(0.0) { $0 + monthly(effSub($1, k), terms($1, k).total) }
        let byCat: [(String, Double)] = {
            var m: [String: Double] = [:]
            for s in data.subs { m[s.cat, default: 0] += monthly(effSub(s, k), myShareOf(terms(s, k))) }
            return m.filter { $0.value > 0.004 }.sorted { $0.value > $1.value }
        }()

        Card { summary(mine: mine, all: all) }

        SecHead(text: T("La tua spesa per tipo"))
        Card {
            HStack(spacing: 14) {
                ZStack {
                    Chart(byCat, id: \.0) { c in
                        SectorMark(angle: .value("CHF", c.1), innerRadius: .ratio(0.62), angularInset: 1).foregroundStyle(Color(hex: CATS[c.0]?.color ?? "#8A8A8E"))
                    }.frame(width: 96, height: 96)
                    Text(String(format: "%.2f", mine)).fs(13, .bold).monospacedDigit().foregroundStyle(pal.fg)
                        .lineLimit(1).minimumScaleFactor(0.7).frame(width: 54)
                }
                VStack(alignment: .leading, spacing: 6) {
                    if byCat.isEmpty { Text(T("La tua parte è zero: paghi tutto con gli altri.")).fs(13).foregroundStyle(pal.ink2) }
                    ForEach(byCat, id: \.0) { c in
                        HStack(spacing: 6) {
                            Circle().fill(Color(hex: CATS[c.0]?.color ?? "#8A8A8E")).frame(width: 8, height: 8)
                            Text(CATS[c.0].map { T($0.name) } ?? c.0).fs(13).foregroundStyle(pal.fg)
                            Spacer()
                            Text(chf(c.1)).fs(13).monospacedDigit().foregroundStyle(pal.ink2)
                        }
                    }
                }
            }.padding(16)
        }

        let months = (0..<6).reversed().map { i in D(now().y, now().mo - i, 1) }
        // i due nomi della legenda sono anche le chiavi dei colori: stessa traduzione in tutti e due i posti
        let paidName = T("Incassato"), missingName = T("Mancante")
        let bars: [Bar] = months.flatMap { dd -> [Bar] in
            let its = store.people(dd.y, dd.mo).flatMap(\.items)
            let paid = its.filter { $0.paid != nil }.reduce(0) { $0 + $1.share }, tot = its.reduce(0) { $0 + $1.share }
            let lab = monthsShort(.current)[dd.mo]
            return [Bar(month: lab, kind: paidName, value: paid), Bar(month: lab, kind: missingName, value: tot - paid)]
        }
        SecHead(text: T("Incassi degli ultimi 6 mesi (CHF)"))
        Card {
            Chart(bars) { b in
                BarMark(x: .value(LocalizedStringKey(T("Mese")), b.month), y: .value("CHF", b.value), width: .ratio(0.6))
                    .foregroundStyle(by: .value(LocalizedStringKey(T("Tipo")), b.kind))
                    .cornerRadius(3)
            }
            .chartForegroundStyleScale([paidName: pal.accent, missingName: pal.track])
            .chartLegend(position: .bottom, alignment: .leading)
            .frame(height: 190).padding(16)
        }

        punctuality(months)

        SecHead(text: T("Più cari (al mese)"))
        let ranked = data.subs.map { ($0, monthly(effSub($0, k), terms($0, k).total)) }.sorted { $0.1 > $1.1 }
        let mx: Double = max(0.01, ranked.first?.1 ?? 1)
        Card {
            ElencoATendina(voci: ranked, aperto: $piuCariAperto) { r, last in
                Row(last: last) {
                    Tile(cat: r.0.cat)
                    VStack(alignment: .leading, spacing: 5) {
                        HStack { Text(r.0.name).foregroundStyle(pal.fg); Spacer(); Text(chf(r.1)).monospacedDigit().foregroundStyle(pal.fg) }
                        GeometryReader { g in Capsule().fill(Color(hex: CATS[r.0.cat]?.color ?? "#8A8A8E")).frame(width: max(8, g.size.width * r.1 / mx)) }.frame(height: 6)
                    }
                }
            }
        }
    }

    @ViewBuilder private func punctuality(_ months: [Date]) -> some View {
        let rows: [(name: String, n: Int, unpaid: Int, avg: Double)] = {
            var st: [String: (name: String, delays: [Int], unpaid: Int)] = [:]
            for dd in months { for p in store.people(dd.y, dd.mo) { for i in p.items {
                var e: (name: String, delays: [Int], unpaid: Int) = st[p.key] ?? (name: p.name, delays: [Int](), unpaid: 0)
                if let pd = i.paid { e.delays.append(max(0, daysBetween(i.due, dateOf(pd.on)))) } else if i.due < now() { e.unpaid += 1 }
                st[p.key] = e
            } } }
            let list: [(name: String, n: Int, unpaid: Int, avg: Double)] = st.values.map { e in (name: e.name, n: e.delays.count, unpaid: e.unpaid, avg: e.delays.isEmpty ? 0 : Double(e.delays.reduce(0, +)) / Double(e.delays.count)) }
            return list
                .sorted { $0.unpaid != $1.unpaid ? $0.unpaid < $1.unpaid : $0.avg < $1.avg }
        }()
        if !rows.isEmpty {
            SecHead(text: T("Puntualità"))
            Card {
                ElencoATendina(voci: rows, aperto: $puntualitaAperta) { x, last in
                    Row(last: last) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(x.name).fontWeight(.bold).foregroundStyle(pal.fg)
                            Text(Tn(x.n, "{0} pagamento", "{0} pagamenti") + (x.unpaid > 0 ? " · " + Tn(x.unpaid, "{0} scaduto non pagato", "{0} scaduti non pagati") : "")).fs(13).foregroundStyle(x.unpaid > 0 ? pal.late : pal.ink2)
                        }.frame(maxWidth: .infinity, alignment: .leading)
                        let dd = Int(x.avg.rounded())
                        Badge(text: x.n == 0 ? "—" : x.avg < 1 ? T("Puntuale") : Tn(dd, "in media {0} giorno dopo", "in media {0} giorni dopo"), kind: x.n == 0 ? "mid" : x.avg < 1 ? "ok" : x.avg > 7 ? "bad" : "mid")
                    }
                }
            }
            SecFoot(T("Il ritardo si conta dalla scadenza: il giorno del primo promemoria del mese."))
        }
    }

    /// Card a colonna unica: la tua parte al mese, all'anno, il risparmio e il totale.
    private func summary(mine: Double, all: Double) -> some View {
        let heroText: Text = Text(chf(mine)).font(.system(size: heroSize, weight: .heavy)).foregroundColor(pal.fg)
            + Text(" " + T("al mese")).font(.system(size: bodySize, weight: .regular)).foregroundColor(pal.ink2)
        let yearText: Text = Text(T("{0} all'anno", chf(mine * 12)) + " · ").foregroundColor(pal.ink2)
            + Text(T("risparmi {0}", chf((all - mine) * 12))).fontWeight(.semibold).foregroundColor(pal.ok)
        return VStack(alignment: .leading, spacing: 2) {
            Text(T("La tua parte")).fs(FS.sub).foregroundStyle(pal.ink2)
            heroText.monospacedDigit().lineLimit(1).minimumScaleFactor(0.6).padding(.bottom, 6)
            yearText.fs(FS.sub)
            Text(T("In tutto ≈ {0} al mese", chf(all))).fs(FS.sub).foregroundStyle(pal.ink2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
    }
}
