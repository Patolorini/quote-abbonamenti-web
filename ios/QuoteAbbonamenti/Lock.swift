import SwiftUI
import LocalAuthentication
import Observation

/// Schermata d'entrata e blocco: nessuno, Face ID o codice di 4 cifre.
@Observable
final class LockModel {
    var visible = true
    var unlocking = false
    var error: String? = nil
    var showPin = false
    var introOnly = false
    var key = 0 // per far ripartire l'animazione
    @ObservationIgnored private var awayAt: Date? = nil
    /// Orologio monotono (conta anche a telefono in standby, non si può spostare dalle impostazioni).
    @ObservationIgnored private var awayMono: TimeInterval? = nil
    /// Tentativi sbagliati e attesa: salvati in UserDefaults, così chiudere l'app non li azzera.
    private var fails: Int {
        get { UserDefaults.standard.integer(forKey: "pinFails") }
        set { UserDefaults.standard.set(newValue, forKey: "pinFails") }
    }
    private var waitUntil: Date {
        get { Date(timeIntervalSince1970: UserDefaults.standard.double(forKey: "pinWaitUntil")) }
        set { UserDefaults.standard.set(newValue.timeIntervalSince1970, forKey: "pinWaitUntil") }
    }
    /// Quando è iniziata l'attesa: se l'ora del telefono torna prima di questo istante, l'attesa riparte da capo.
    private var waitStart: Date {
        get { Date(timeIntervalSince1970: UserDefaults.standard.double(forKey: "pinWaitStart")) }
        set { UserDefaults.standard.set(newValue.timeIntervalSince1970, forKey: "pinWaitStart") }
    }
    /// Secondi che mancano alla fine dell'attesa (0 se non c'è).
    private func waitRemaining() -> Double {
        let n = Date(), until = waitUntil, start = waitStart
        guard until > start else { return 0 }
        if n < start { // orologio portato indietro: l'attesa ricomincia
            let total = until.timeIntervalSince(start)
            waitStart = n; waitUntil = n.addingTimeInterval(total)
            return total
        }
        return max(0, until.timeIntervalSince(n))
    }
    static func monotonicNow() -> TimeInterval { Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000_000 }
    /// Va richiesto il blocco al rientro? Anche se l'ora di sistema è tornata indietro (tempo trascorso negativo).
    static func shouldLock(wall: TimeInterval, mono: TimeInterval?, delay: Double) -> Bool {
        if wall < 0 { return true }
        if let mono, mono >= delay { return true }
        return wall >= delay
    }
    /// Ogni 5 errori l'attesa cresce: 30 s, 1 min, 5 min, poi 15 min.
    private var waitSeconds: Double {
        let steps: [Double] = [30, 60, 300, 900]
        return steps[min(max(fails / 5 - 1, 0), steps.count - 1)]
    }
    private func waitText(_ secs: Double) -> String {
        let s = Int(secs.rounded(.up))
        if s < 60 { return Tn(s, "{0} secondo", "{0} secondi") }
        let m = Int((Double(s) / 60).rounded(.up))
        return Tn(m, "{0} minuto", "{0} minuti")
    }
    @ObservationIgnored private var introTask: Task<Void, Never>?

    static var bioName: String {
        let c = LAContext(); _ = c.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        return c.biometryType == .touchID ? "Touch ID" : "Face ID"
    }
    static var bioAvailable: Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) }

    func mode(_ s: Settings) -> String {
        let m = s.lockMode ?? "nessuno"
        if m == "pin" && s.pinHash.isEmpty { return "nessuno" }
        // Face ID scelto ma il telefono non ha più né Face ID né codice: non restare chiusi fuori.
        if m == "bio" && !LockModel.bioAvailable { return s.pinHash.isEmpty ? "nessuno" : "pin" }
        return m
    }

    func start(_ store: AppStore) {
        key += 1
        error = nil
        visible = true
        let m = mode(store.data.settings)
        introOnly = m == "nessuno"
        showPin = m == "pin"
        if m == "bio" { Task { @MainActor in try? await Task.sleep(nanoseconds: 900_000_000); self.tryBio() } }
        if introOnly {
            introTask?.cancel()
            introTask = Task { @MainActor in try? await Task.sleep(nanoseconds: 2_600_000_000); if !Task.isCancelled { self.open() } }
        }
    }
    func wentAway() { awayAt = Date(); awayMono = LockModel.monotonicNow() }
    func cameBack(_ store: AppStore) {
        guard let a = awayAt, !visible else { return }
        awayAt = nil
        let mono = awayMono.map { LockModel.monotonicNow() - $0 }
        awayMono = nil
        let m = mode(store.data.settings)
        if m != "nessuno" && LockModel.shouldLock(wall: Date().timeIntervalSince(a), mono: mono, delay: Double(store.data.settings.lockDelay)) { start(store) }
    }

    func open() {
        introTask?.cancel()
        guard visible, !unlocking else { return }
        unlocking = true
        withMotion(.easeIn(duration: 0.45).delay(0.35)) { visible = false }
        Task { @MainActor in try? await Task.sleep(nanoseconds: 900_000_000); self.unlocking = false }
    }

    func tryBio() {
        guard visible else { return }
        let c = LAContext()
        c.localizedFallbackTitle = T("Usa il codice del telefono")
        c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: T("Sblocca Remabo")) { ok, _ in
            DispatchQueue.main.async {
                if ok { self.error = nil; self.open() } else { self.error = T("Sblocco annullato. Tocca “Sblocca” per riprovare.") }
            }
        }
    }

    /// Codice inserito nella schermata di blocco.
    /// `upgrade` riceve sale e impronta nuovi quando il codice giusto era ancora salvato nel formato vecchio.
    func checkPin(_ pin: String, _ s: Settings, upgrade: ((_ salt: String, _ hash: String) -> Void)? = nil) -> Bool {
        let rem = waitRemaining()
        if rem > 0 { error = T("Troppi tentativi: aspetta {0}.", waitText(rem)); return false }
        if !pinMatches(pin, s) {
            fails += 1
            if fails % 5 == 0 { let n = Date(); waitStart = n; waitUntil = n.addingTimeInterval(waitSeconds) }
            error = fails % 5 == 0 ? T("Troppi tentativi: aspetta {0}.", waitText(waitSeconds)) : T("Codice sbagliato")
            return false
        }
        if let up = pinUpgrade(pin, s) { upgrade?(up.salt, up.hash) }
        fails = 0; waitUntil = Date.distantPast; error = nil; open(); return true
    }
}

func greeting(_ s: Settings) -> String {
    let h = Date().hh
    let b = h < 12 ? T("Buongiorno") : h < 18 ? T("Buon pomeriggio") : T("Buonasera")
    let nm = s.sign.jsTrimmed
    return nm.isEmpty ? b : "\(b), \(nm)"
}

struct LockScreen: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    let lock: LockModel
    @State private var ring = false
    @State private var shown = false

    var body: some View {
        let mode = lock.mode(store.data.settings)
        ZStack {
            LinearGradient(colors: pal.lockBg.map { Color(hex: $0) }, startPoint: .top, endPoint: .bottom).ignoresSafeArea()
            FloatingTiles().ignoresSafeArea()
            VStack(spacing: 0) {
                Spacer().frame(height: lock.showPin ? 30 : 120)
                ZStack {
                    Circle().stroke(.white.opacity(0.55), lineWidth: 2).frame(width: 132, height: 132)
                        .scaleEffect(ring ? 1.9 : 0.8).opacity(ring ? 0 : 0.9)
                    CoinLogo(colors: pal.logo, animate: true).id(lock.key)
                        .frame(width: lock.showPin ? 76 : 100, height: lock.showPin ? 76 : 100)
                        .clipShape(RoundedRectangle(cornerRadius: lock.showPin ? 18 : 23, style: .continuous))
                        .shadow(color: .black.opacity(0.45), radius: 14, y: 10)
                        .scaleEffect(shown ? 1 : 0.4).opacity(shown ? 1 : 0)
                }
                Text("Remabo").fs(lock.showPin ? 22 : 26, .heavy).padding(.top, 22)
                Text(greeting(store.data.settings)).opacity(0.85).padding(.top, 4)
                Spacer()
                if let e = lock.error {
                    Text(e).fs(13, .bold).padding(.horizontal, 12).padding(.vertical, 5)
                        .background(Color(hex: "#D7372F", opacity: 0.8), in: Capsule()).padding(.bottom, 12)
                }
                if lock.showPin {
                    let bioExtra: (String, () -> Void)? = mode == "bio" ? (LockModel.bioName, { lock.tryBio() }) : nil
                    PinPad(light: true, extra: bioExtra) { pin in
                        lock.checkPin(pin, store.data.settings, upgrade: { salt, hash in
                            store.data.settings.pinSalt = salt; store.data.settings.pinHash = hash
                        })
                    }.padding(.bottom, 20)
                } else {
                    Button {
                        if lock.introOnly { lock.open() } else { lock.tryBio() }
                    } label: {
                        Text(lock.introOnly ? T("Entra") : T("Sblocca con {0}", LockModel.bioName)).fs(17, .heavy)
                            .frame(maxWidth: .infinity).padding(.vertical, 15)
                            .background(.white, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .foregroundStyle(pal.lockButtonText)
                    }.buttonStyle(.plain)
                    if mode == "bio" && !store.data.settings.pinHash.isEmpty {
                        Button(T("Usa il codice")) { lock.showPin = true }.fs(15, .bold).foregroundStyle(.white.opacity(0.85)).padding(.top, 12)
                    }
                }
                Text(T("I tuoi dati restano solo su questo telefono.")).fs(13).opacity(0.75).padding(.top, 12).padding(.bottom, 10)
            }
            .padding(.horizontal, 28)
            .foregroundStyle(.white)
            .frame(maxWidth: 520)
        }
        .contentShape(Rectangle())
        .onTapGesture { if lock.introOnly { lock.open() } }
        .scaleEffect(lock.unlocking ? 1.04 : 1)
        .onAppear {
            withMotion(.spring(response: 0.6, dampingFraction: 0.6)) { shown = true }
            withMotion(.easeOut(duration: 1.6).delay(0.25)) { ring = true }
        }
    }
}

/// Icone degli abbonamenti che salgono piano dietro al logo.
struct FloatingTiles: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let items: [(String, Double, Double, Double, Double)] = [("musica", 0.12, 0.05, 26, 34), ("video", 0.8, 0.35, 31, 40), ("cloud", 0.32, 0.62, 28, 30), ("giochi", 0.88, 0.85, 35, 32), ("fitness", 0.58, 0.18, 30, 28), ("notizie", 0.04, 0.5, 37, 30), ("software", 0.68, 0.72, 27, 34)]
    var body: some View {
        GeometryReader { geo in
            TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion)) { tl in
                let t = tl.date.timeIntervalSinceReferenceDate
                ZStack(alignment: .topLeading) {
                    ForEach(items.indices, id: \.self) { i in
                        let it = items[i]
                        let p = ((t / it.3) + it.2).truncatingRemainder(dividingBy: 1)
                        Tile(cat: it.0, size: it.4)
                            .rotationEffect(.degrees(-12 + 24 * p))
                            .opacity(0.38)
                            .position(x: it.1 * geo.size.width + it.4 / 2, y: geo.size.height + 70 - p * (geo.size.height + 140))
                    }
                }
            }
        }
        .allowsHitTesting(false)
    }
}

/// Tastierino del codice. onPin risponde true se il codice va bene.
struct PinPad: View {
    @Environment(\.pal) private var pal
    var light = false
    var extra: (String, () -> Void)? = nil
    let onPin: (String) -> Bool
    @State private var code = ""
    @State private var shake = 0

    var body: some View {
        padBody.dynamicTypeSize(...DynamicTypeSize.xxxLarge) // i tasti hanno misura fissa
    }
    private var padBody: some View {
        VStack(spacing: 18) {
            HStack(spacing: 16) {
                ForEach(0..<4, id: \.self) { i in
                    Circle().strokeBorder(dotColor, lineWidth: 2).background(Circle().fill(i < code.count ? dotColor : .clear)).frame(width: 14, height: 14)
                }
            }
            .modifier(Shake(amount: CGFloat(shake)))
            LazyVGrid(columns: Array(repeating: GridItem(.fixed(78), spacing: 22), count: 3), spacing: 14) {
                ForEach(["1", "2", "3", "4", "5", "6", "7", "8", "9", "x", "0", "⌫"], id: \.self) { k in
                    if k == "x" {
                        if let extra { Button(extra.0, action: extra.1).fs(14, .bold).foregroundStyle(light ? .white : pal.accentText).frame(width: 74, height: 74) }
                        else { Color.clear.frame(width: 74, height: 74) }
                    } else {
                        Button { press(k) } label: {
                            Group { if k == "⌫" { Image(systemName: "delete.left").fs(22) } else { Text(k).fs(30) } }
                                .frame(width: 74, height: 74)
                                .background(k == "⌫" ? Color.clear : (light ? Color.white.opacity(0.2) : pal.cellSolid), in: Circle())
                                .foregroundStyle(light ? .white : (k == "⌫" ? pal.accentText : pal.fg))
                        }.buttonStyle(.plain).accessibilityLabel(k == "⌫" ? T("Cancella") : k)
                    }
                }
            }
        }
    }
    private var dotColor: Color { light ? .white : pal.accent }
    private func press(_ k: String) {
        if k == "⌫" { if !code.isEmpty { code.removeLast() }; return }
        guard code.count < 4 else { return }
        code += k
        if code.count == 4 {
            let pin = code
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) {
                if !onPin(pin) { code = ""; withMotion(.linear(duration: 0.4)) { shake += 1 }; UINotificationFeedbackGenerator().notificationOccurred(.error) }
            }
        }
    }
}

struct Shake: GeometryEffect {
    var amount: CGFloat
    var animatableData: CGFloat { get { amount } set { amount = newValue } }
    func effectValue(size: CGSize) -> ProjectionTransform { ProjectionTransform(CGAffineTransform(translationX: 10 * sin(amount * .pi * 4), y: 0)) }
}

/// Foglio per scegliere un nuovo codice (due volte).
struct SetPinSheet: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @Environment(\.dismiss) private var dismiss
    var title = T("Scegli un codice di 4 cifre")
    let done: () -> Void
    @State private var first: String? = nil
    @State private var msg = T("Lo chiederà l'app all'apertura.")
    @State private var padKey = 0

    var body: some View {
        VStack(spacing: 6) {
            SheetBar(title: T("Codice d'accesso"), saveTitle: nil, onCancel: { dismiss() }, onSave: nil)
            Text(first == nil ? title : T("Ripeti il codice")).fs(19, .bold).foregroundStyle(pal.fg).padding(.top, 18)
            Text(msg).fs(14).foregroundStyle(pal.ink2).frame(minHeight: 20)
            PinPad { pin in
                if first == nil {
                    if Set(pin).count == 1 || pin == "1234" { msg = T("Troppo facile: scegline un altro."); return false }
                    first = pin; msg = ""; return false
                }
                if pin != first { first = nil; msg = T("I codici non coincidono: riprova."); return false }
                let salt = newPinSalt()
                store.data.settings.pinSalt = salt
                store.data.settings.pinHash = hashPinV2(pin, salt)
                dismiss(); done(); return true
            }.padding(.top, 10)
            Spacer()
        }
        .background(pal.bg.ignoresSafeArea())
    }
}

/// Foglio per confermare il codice attuale prima di cambiare l'accesso.
struct VerifyPinSheet: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    @Environment(\.dismiss) private var dismiss
    let done: () -> Void
    @State private var msg = ""
    var body: some View {
        VStack(spacing: 6) {
            SheetBar(title: T("Conferma"), saveTitle: nil, onCancel: { dismiss() }, onSave: nil)
            Text(T("Inserisci il codice attuale")).fs(19, .bold).foregroundStyle(pal.fg).padding(.top, 18)
            Text(msg).fs(14).foregroundStyle(pal.late).frame(minHeight: 20)
            PinPad { pin in
                let cur = store.data.settings
                if !pinMatches(pin, cur) { msg = T("Codice sbagliato"); return false }
                if let up = pinUpgrade(pin, cur) { store.data.settings.pinSalt = up.salt; store.data.settings.pinHash = up.hash }
                dismiss(); done(); return true
            }.padding(.top, 10)
            Spacer()
        }
        .background(pal.bg.ignoresSafeArea())
    }
}

/// Barra in cima ai fogli: Annulla · titolo · Salva.
struct SheetBar: View {
    @Environment(\.pal) private var pal
    let title: String
    var saveTitle: String? = T("Salva")
    var saveEnabled = true
    /// Perché il Salva è spento (lo legge VoiceOver).
    var disabledHint: String? = nil
    let onCancel: () -> Void
    var onSave: (() -> Void)? = nil
    var body: some View {
        HStack {
            Button(T("Annulla"), action: onCancel).foregroundStyle(pal.accentText)
            Spacer()
            Text(title).fs(17, .bold).foregroundStyle(pal.fg).lineLimit(1)
            Spacer()
            if let saveTitle, let onSave {
                Button(saveTitle, action: onSave).fs(17, .heavy).foregroundStyle(pal.accentText).disabled(!saveEnabled).opacity(saveEnabled ? 1 : 0.35)
                    .accessibilityHint(saveEnabled ? "" : (disabledHint ?? ""))
            } else { Text(T("Annulla")).opacity(0) }
        }
        .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 6)
    }
}
