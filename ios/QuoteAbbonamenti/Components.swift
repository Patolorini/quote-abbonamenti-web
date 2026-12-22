import SwiftUI

// Mattoncini dell'interfaccia: schede, titoli di sezione, righe, controlli segmentati, icone.

/// Scala dei caratteri (come --fs-title, --fs-hero, --fs-body, --fs-sub, --fs-min della versione web).
enum FS {
    static let title: CGFloat = 27
    static let hero: CGFloat = 32
    static let body: CGFloat = 17
    static let sub: CGFloat = 13
    static let min: CGFloat = 11.5
}

/// Carattere di dimensione base `size` che cresce con la dimensione del testo scelta nelle impostazioni (Dynamic Type).
/// Sostituisce `.font(.system(size:))`, che resta fisso.
struct ScaledFont: ViewModifier {
    @ScaledMetric private var size: CGFloat
    private let weight: Font.Weight
    init(size: CGFloat, weight: Font.Weight) {
        _size = ScaledMetric(wrappedValue: size, relativeTo: .body)
        self.weight = weight
    }
    func body(content: Content) -> some View { content.font(.system(size: size, weight: weight)) }
}
extension View {
    func fs(_ size: CGFloat, _ weight: Font.Weight = .regular) -> some View { modifier(ScaledFont(size: size, weight: weight)) }
}

struct Card<Content: View>: View {
    @Environment(\.pal) private var pal
    let content: Content
    init(@ViewBuilder _ content: () -> Content) { self.content = content() }
    var body: some View {
        VStack(spacing: 0) { content }
            .background(pal.cell, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

struct SecHead: View {
    @Environment(\.pal) private var pal
    let text: String
    var trailing: String? = nil
    var trailingColor: Color? = nil
    /// Nome di una persona: colore del testo invece del grigio.
    var strong: Bool = false
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Group { if strong { Text(text).lineLimit(1) } else { ScorriSeLungo(text) } }.fs(FS.sub, .semibold).foregroundStyle(strong ? pal.fg : pal.ink2)
            Spacer(minLength: 0)
            if let trailing {
                Text(trailing).fs(FS.sub, .semibold).foregroundStyle(trailingColor ?? pal.ink2).multilineTextAlignment(.trailing)
            }
        }
        .padding(.horizontal, 16).padding(.top, 24).padding(.bottom, 8)
    }
}

struct SecFoot: View {
    @Environment(\.pal) private var pal
    let text: String
    var color: Color? = nil
    init(_ text: String, color: Color? = nil) { self.text = text; self.color = color }
    var body: some View {
        Text(text).fs(FS.sub).foregroundStyle(color ?? pal.ink2)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16).padding(.top, 6).padding(.bottom, 4)
    }
}

/// Riga di una scheda, con il separatore sotto (tranne l'ultima).
struct Row<Content: View>: View {
    @Environment(\.pal) private var pal
    var last = false
    var action: (() -> Void)? = nil
    let content: Content
    init(last: Bool = false, action: (() -> Void)? = nil, @ViewBuilder _ content: () -> Content) { self.last = last; self.action = action; self.content = content() }
    var body: some View {
        let inner = HStack(spacing: 12) { content }
            .padding(.horizontal, 16).padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .contentShape(Rectangle())
        VStack(spacing: 0) {
            if let action { Button(action: action) { inner }.buttonStyle(.plain) } else { inner }
            if !last { Rectangle().fill(pal.sep).frame(height: 0.5).padding(.leading, 16) }
        }
    }
}

struct LinkText: View {
    @Environment(\.pal) private var pal
    let text: String
    var danger = false
    init(_ text: String, danger: Bool = false) { self.text = text; self.danger = danger }
    var body: some View { Text(text).foregroundStyle(danger ? pal.late : pal.accentText).frame(maxWidth: .infinity, alignment: .leading) }
}

/// Testo tradotto di una sola riga: se entra nello spazio resta com'è (identico a un `Text` con `lineLimit(1)`), se non entra scorre piano avanti e indietro
/// nella sua casella (~12 pt/s, sosta di 1,2 s agli estremi, come sul web). Toccandolo si ferma e si riavvia, a meno che sia dentro un pulsante (`inBottone: true`: il tocco resta del pulsante).
/// Con "Riduci movimento" non si anima e si scorre a mano (dentro un pulsante, dove il tocco è del pulsante, il testo lungo si taglia in fondo con "…").
/// Font, colore e peso si danno da fuori (`.fs(…)`, `.foregroundStyle(…)`), come per un `Text`. Da usare solo per testi fissi tradotti, mai per nomi scritti dall'utente né per importi.
struct ScorriSeLungo: View {
    /// Velocità dello scorrimento (punti al secondo) e sosta agli estremi (secondi).
    static let velocita: CGFloat = 12
    static let sosta: Double = 1.2

    /// Il testo non entra nello spazio (con 1 punto di tolleranza per gli arrotondamenti)?
    static func serveScorrimento(larghezzaTesto: CGFloat, larghezzaDisponibile: CGFloat) -> Bool { larghezzaTesto > larghezzaDisponibile + 1 }
    /// Di quanto deve spostarsi il testo per mostrare la fine (0 se entra).
    static func distanza(larghezzaTesto: CGFloat, larghezzaDisponibile: CGFloat) -> CGFloat {
        serveScorrimento(larghezzaTesto: larghezzaTesto, larghezzaDisponibile: larghezzaDisponibile) ? larghezzaTesto - larghezzaDisponibile : 0
    }
    /// Secondi di una corsa (andata o ritorno) per quella distanza.
    static func durata(distanza: CGFloat) -> Double { Double(distanza / velocita) }
    /// Spostamento del testo (0 = inizio, -distanza = fine) dopo `tempo` secondi di movimento: sosta, andata, sosta, ritorno, e da capo.
    static func posizione(tempo: Double, distanza: CGFloat) -> CGFloat {
        guard distanza > 0, tempo >= 0 else { return 0 }
        let corsa = durata(distanza: distanza), ciclo = 2 * (sosta + corsa)
        let t = tempo.truncatingRemainder(dividingBy: ciclo)
        if t < sosta { return 0 }
        if t < sosta + corsa { return -distanza * CGFloat((t - sosta) / corsa) }
        if t < 2 * sosta + corsa { return -distanza }
        return -distanza * CGFloat(1 - (t - 2 * sosta - corsa) / corsa)
    }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let testo: String
    let inBottone: Bool
    init(_ testo: String, inBottone: Bool = false) { self.testo = testo; self.inBottone = inBottone }
    var body: some View {
        ViewThatFits(in: .horizontal) {
            Text(testo).lineLimit(1).fixedSize(horizontal: true, vertical: false)
            if inBottone && reduceMotion {
                Text(testo).lineLimit(1).truncationMode(.tail)
            } else {
                TestoScorrevole(testo: testo, fermo: reduceMotion, inBottone: inBottone)
            }
        }
        // un solo elemento con il testo intero: VoiceOver lo legge una volta, anche dentro un pulsante
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(testo)
    }
}

private struct LarghezzaTestoChiave: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}
private struct LarghezzaCasellaChiave: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}

/// Il ramo di `ScorriSeLungo` che si usa solo quando il testo non entra. Senza "Riduci movimento" il testo va avanti e indietro da solo (la posizione è una funzione del tempo,
/// così si può fermare e riprendere da dov'era) e lo scorrimento a mano è spento, per non sommare il dito al movimento; con "Riduci movimento" sta fermo e si scorre a mano.
/// La `TimelineView` esiste solo mentre il testo scorre davvero (nessun timer se il testo entra o se è fermo).
private struct TestoScorrevole: View {
    let testo: String
    let fermo: Bool
    let inBottone: Bool
    @State private var larghezzaTesto: CGFloat = 0
    @State private var larghezzaCasella: CGFloat = 0
    @State private var inPausa = false
    @State private var trascorso: Double = 0
    @State private var ripartito: Date? = nil // da quando corre l'animazione (nil = ferma): lo si cambia nello stesso istante in cui cambia lo stato, cosi' il testo non fa salti
    private var distanza: CGFloat { ScorriSeLungo.distanza(larghezzaTesto: larghezzaTesto, larghezzaDisponibile: larghezzaCasella) }
    private var anima: Bool { !fermo && !inPausa && distanza > 0 }
    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            TimelineView(.animation(minimumInterval: 1.0 / 30, paused: !anima)) { tl in
                let t = trascorso + (ripartito.map { max(0, tl.date.timeIntervalSince($0)) } ?? 0)
                Text(testo).lineLimit(1).fixedSize(horizontal: true, vertical: false)
                    .background(GeometryReader { g in Color.clear.preference(key: LarghezzaTestoChiave.self, value: g.size.width) })
                    .offset(x: fermo ? 0 : ScorriSeLungo.posizione(tempo: t, distanza: distanza))
            }
        }
        .scrollDisabled(!fermo)
        .allowsHitTesting(!inBottone)
        .onTapGesture { if !fermo && !inBottone { tocca() } }
        .background(GeometryReader { g in Color.clear.preference(key: LarghezzaCasellaChiave.self, value: g.size.width) })
        .onPreferenceChange(LarghezzaTestoChiave.self) { larghezzaTesto = $0 }
        .onPreferenceChange(LarghezzaCasellaChiave.self) { larghezzaCasella = $0 }
        .onChange(of: distanza) { _, _ in trascorso = 0; ripartito = anima ? Date() : nil }
        .onChange(of: fermo) { _, _ in trascorso = 0; ripartito = anima ? Date() : nil } // al ritorno da "Riduci movimento" riparte da capo
    }
    /// Un tocco ferma l'animazione (ricordando dov'era) o la fa ripartire da li'.
    private func tocca() {
        guard distanza > 0 else { return }
        if let r = ripartito { trascorso += Date().timeIntervalSince(r); ripartito = nil; inPausa = true }
        else { ripartito = Date(); inPausa = false }
    }
}

/// Oltre queste righe un elenco (Puntualità, Più cari, Promemoria) mostra le prime e le altre stanno sotto un pulsante "Mostra altri N".
let RIGHE_PER_TENDINA = 5

/// Quante righe si vedono: tutte se non sono più di RIGHE_PER_TENDINA o se la tendina è aperta, altrimenti le prime RIGHE_PER_TENDINA.
func righeVisibili(totale: Int, aperto: Bool) -> Int { totale <= RIGHE_PER_TENDINA || aperto ? totale : RIGHE_PER_TENDINA }
/// Quante righe stanno nella tendina (0 = nessuna tendina).
func righeNascoste(totale: Int) -> Int { max(0, totale - RIGHE_PER_TENDINA) }

/// Righe di un elenco dentro una `Card`: le prime RIGHE_PER_TENDINA, poi (se ce ne sono altre) una riga-pulsante "Mostra altri N" / "Mostra meno"
/// e, solo se aperta, le restanti (come sul web). Con 5 righe o meno è identico a un semplice elenco. `riga` riceve la voce e se è l'ultima riga della card.
/// Lo stato aperto/chiuso sta in chi la usa (solo in memoria): le righe chiuse non sono nella vista.
struct ElencoATendina<Voce, Riga: View>: View {
    @Environment(\.pal) private var pal
    let voci: [Voce]
    @Binding var aperto: Bool
    @ViewBuilder let riga: (Voce, Bool) -> Riga
    var body: some View {
        let n = voci.count, nasc = righeNascoste(totale: n), fisse = n - nasc
        ForEach(0..<fisse, id: \.self) { i in riga(voci[i], nasc == 0 && i == n - 1) }
        if nasc > 0 {
            Row(last: !aperto, action: { withMotion(.easeInOut(duration: 0.2)) { aperto.toggle() } }) {
                ScorriSeLungo(aperto ? T("Mostra meno") : T("Mostra altri {0}", nasc), inBottone: true).foregroundStyle(pal.accentText)
                Spacer(minLength: 8)
                Image(systemName: "chevron.right").fs(14, .semibold).foregroundStyle(pal.ink2)
                    .rotationEffect(.degrees(aperto ? 90 : 0)).accessibilityHidden(true)
            }
            .accessibilityAddTraits(.isButton)
            if aperto { ForEach(fisse..<n, id: \.self) { i in riga(voci[i], i == n - 1) } }
        }
    }
}

/// Controllo segmentato nello stile dell'app.
struct Seg<T: Hashable>: View {
    @Environment(\.pal) private var pal
    let options: [(T, String)]
    @Binding var value: T
    var disabled: Set<T> = []
    var body: some View {
        HStack(spacing: 2) {
            ForEach(options.indices, id: \.self) { i in
                let v = options[i].0, lab = options[i].1
                let sel = v == value
                Button { if !disabled.contains(v) { withMotion(.easeOut(duration: 0.15)) { value = v } } } label: {
                    ScorriSeLungo(lab, inBottone: true).fs(14, sel ? .bold : .regular)
                        .frame(maxWidth: .infinity).padding(.vertical, 7)
                        .background(sel ? pal.cellSolid : .clear, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                        .contentShape(RoundedRectangle(cornerRadius: 7, style: .continuous)) // anche i segmenti non scelti, con il testo lungo che scorre, ricevono il tocco su tutta l'area
                        .shadow(color: sel ? .black.opacity(0.12) : .clear, radius: 2, y: 1)
                        .foregroundStyle(disabled.contains(v) ? pal.ink2.opacity(0.5) : pal.fg)
                }.buttonStyle(.plain).accessibilityAddTraits(sel ? .isSelected : [])
            }
        }
        .padding(2)
        .background(pal.dark ? Color.white.opacity(0.1) : Color(hex: "#767680", opacity: 0.12), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
    }
}

/// Icona del tipo di abbonamento, nello stile del tema.
struct Tile: View {
    @Environment(\.pal) private var pal
    let cat: String
    var size: CGFloat = 30
    var body: some View {
        Image("cat-\(pal.iconSkin)-\(CATS[cat] != nil ? cat : "altro")")
            .resizable().interpolation(.high)
            .frame(width: size, height: size)
            .clipShape(RoundedRectangle(cornerRadius: size * 0.27, style: .continuous))
            .accessibilityHidden(true) // il tipo è già nel nome
    }
}

/// Cerchio di spunta "pagato".
struct CheckCircle: View {
    @Environment(\.pal) private var pal
    let on: Bool
    var body: some View {
        ZStack {
            Circle().strokeBorder(on ? pal.ok : pal.sep, lineWidth: 1.5).background(Circle().fill(on ? pal.ok : .clear))
            if on { Image(systemName: "checkmark").fs(13, .bold).foregroundStyle(pal.dark ? Color.black : Color.white) }
        }.frame(width: 26, height: 26).accessibilityHidden(true) // lo stato lo dice la riga (pagato / da pagare)
    }
}

struct Badge: View {
    @Environment(\.pal) private var pal
    let text: String
    let kind: String // ok, mid, bad
    var body: some View {
        let c = kind == "ok" ? pal.ok : kind == "bad" ? pal.late : pal.warn
        Text(text).fs(FS.min, .bold).foregroundStyle(c).lineLimit(2).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 9).padding(.vertical, 3)
            .background(c.opacity(0.14), in: Capsule())
    }
}

/// Pillola WhatsApp / SMS / Copia: larga quanto il testo, allineata a sinistra.
struct ActPill: View {
    @Environment(\.pal) private var pal
    let title: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            ScorriSeLungo(title, inBottone: true).fs(FS.sub, .semibold)
                .padding(.horizontal, 14).padding(.vertical, 6).frame(minHeight: 34)
                .background(pal.accentSoft, in: Capsule())
                .foregroundStyle(pal.actText)
                .contentShape(Capsule())
        }.buttonStyle(.plain)
    }
}

/// Barra del titolo grande in alto, con i pulsanti.
struct TopBar<Trailing: View>: View {
    @Environment(\.pal) private var pal
    let title: String
    let trailing: Trailing
    init(_ title: String, @ViewBuilder trailing: () -> Trailing) { self.title = title; self.trailing = trailing() }
    var body: some View {
        HStack(spacing: 8) {
            ScorriSeLungo(title).fs(FS.title, .heavy).foregroundStyle(pal.fg)
            Spacer()
            trailing.foregroundStyle(pal.accentText)
        }
        .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 4)
    }
}
extension TopBar where Trailing == EmptyView { init(_ title: String) { self.init(title) { EmptyView() } } }

struct EmptyState: View {
    @Environment(\.pal) private var pal
    let title: String
    let text: String
    let actions: [(String, Bool, () -> Void)]
    var body: some View {
        VStack(spacing: 10) {
            Image("logo-art").resizable().frame(width: 84, height: 84).clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                .shadow(color: .black.opacity(0.15), radius: 8, y: 4).padding(.bottom, 6)
            Text(title).fs(FS.body, .semibold).foregroundStyle(pal.fg)
            Text(text).fs(FS.sub).foregroundStyle(pal.ink2).multilineTextAlignment(.center)
                .frame(maxWidth: 260).padding(.horizontal, 20)
            ForEach(actions.indices, id: \.self) { i in
                let a = actions[i]
                Button(action: a.2) {
                    Text(a.0).fs(16, .bold).frame(maxWidth: .infinity).padding(.vertical, 13)
                        .background(a.1 ? pal.accentSoft : pal.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .foregroundStyle(a.1 ? pal.accentText : pal.onAccent)
                }.buttonStyle(.plain).padding(.horizontal, 16)
            }
        }.padding(.vertical, 40)
    }
}

/// Avviso breve in basso.
struct ToastView: View {
    @Environment(\.pal) private var pal
    let text: String
    var body: some View {
        Text(text).fs(14).multilineTextAlignment(.center)
            .padding(.horizontal, 16).padding(.vertical, 10)
            .background(pal.fg, in: Capsule()).foregroundStyle(pal.cellSolid)
            .padding(.horizontal, 24)
    }
}

extension View {
    /// Contenuto di una schermata che scorre, con larghezza massima su iPad.
    func screen() -> some View { self.frame(maxWidth: 640).frame(maxWidth: .infinity).padding(.horizontal, 16) }
}

/// Campo per gli importi (accetta virgola e punto).
struct AmountField: View {
    @Environment(\.pal) private var pal
    let placeholder: String
    @Binding var value: Double
    /// Apre la tastiera quando il campo compare (dopo una scelta dal catalogo, con il Costo ancora da scrivere).
    var autofocus = false
    @State private var text = ""
    @FocusState private var focused: Bool
    var body: some View {
        TextField(placeholder, text: $text)
            .keyboardType(.decimalPad).multilineTextAlignment(.trailing).monospacedDigit()
            .focused($focused)
            .onAppear {
                text = amountText(value)
                if autofocus { DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { focused = true } }
            }
            .onChange(of: text) { _, t in value = parseAmount(t) }
            .onChange(of: value) { _, v in if !focused && parseAmount(text) != v { text = amountText(v) } }
            .onChange(of: focused) { _, f in if !f { text = amountText(value) } }
    }
}
