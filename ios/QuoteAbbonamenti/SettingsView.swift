import SwiftUI
import UniformTypeIdentifiers
import LocalAuthentication

/// Documento per esportare e importare (backup JSON o pagamenti CSV).
struct TextFile: FileDocument {
    static var readableContentTypes: [UTType] { [.json, .commaSeparatedText, .plainText] }
    var text: String
    init(text: String) { self.text = text }
    init(configuration: ReadConfiguration) throws { text = String(decoding: configuration.file.regularFileContents ?? Data(), as: UTF8.self) }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: Data(text.utf8)) }
}

struct SettingsView: View {
    @Environment(AppStore.self) private var store
    @Environment(\.pal) private var pal
    let lock: LockModel

    @State private var exportDoc: TextFile? = nil
    @State private var exportName = ""
    @State private var exportType: UTType = .json
    @State private var exporting = false
    @State private var importing = false
    @State private var pendingImport: AppData? = nil
    @State private var wipeConfirm = false
    @State private var setPin: (() -> Void)? = nil
    /// Sezione "Numeri di telefono" aperta? Solo in memoria (chiusa a ogni avvio, non nei dati né nel backup).
    @State private var phonesOpen = false
    @State private var verifyPin: (() -> Void)? = nil

    var body: some View {
        @Bindable var st = store
        VStack(spacing: 0) {
            TopBar(T("Impostazioni"))
            ScrollView {
                VStack(spacing: 6) {
                    themes
                    if store.data.settings.theme == "predefinito" { colors } else {
                        SecFoot(T("{0}: colori, sfondo animato e icone degli abbonamenti in tema. Le animazioni si fermano se nel telefono hai attivato \"Riduci movimento\".", themeName(store.data.settings.theme)))
                    }
                    appearance
                    access
                    messages(st)
                    followUp
                    notifPrivacy
                    backup
                    dataSection
                }.screen().padding(.bottom, 30).padding(.top, 6)
            }.scrollDismissesKeyboard(.interactively)
        }
        .fileExporter(isPresented: $exporting, document: exportDoc, contentType: exportType, defaultFilename: exportName) { r in
            if case .success = r { store.show(T("File salvato")) }
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json, .plainText]) { r in
            guard case .success(let url) = r else { return }
            let ok = url.startAccessingSecurityScopedResource(); defer { if ok { url.stopAccessingSecurityScopedResource() } }
            guard let data = try? Data(contentsOf: url), let j = try? JSONDecoder().decode(AppData.self, from: data), j.v == 1 else {
                store.show(T("Questo file non è un backup di Remabo")); return
            }
            pendingImport = j
        }
        .alert(T("Importa backup"), isPresented: Binding(get: { pendingImport != nil }, set: { if !$0 { pendingImport = nil } })) {
            Button(T("Sostituisci"), role: .destructive) {
                if var j = pendingImport { j.exportedAt = nil; j.settings.migrate(); j.settings.keepLock(from: store.data.settings); if j.settings.tutorialSeen == nil { j.settings.tutorialSeen = !j.subs.isEmpty }; store.data = j; store.show(T("Backup importato")) }
                pendingImport = nil
            }
            Button(T("Annulla"), role: .cancel) { pendingImport = nil }
        } message: {
            if let j = pendingImport {
                let when = parseISO(j.exportedAt).map(fmtDate) ?? T("data sconosciuta")
                let nPay = j.payments.values.reduce(0) { $0 + $1.count }
                // due frasi intere unite da uno spazio: in italiano il testo è quello di sempre
                Text(T("Backup del {0}: {1}, {2} e {3}.", when, Tn(j.subs.count, "{0} abbonamento", "{0} abbonamenti"), Tn(nPay, "{0} pagamento", "{0} pagamenti"), Tn(j.reminders.count, "1 promemoria", "{0} promemoria"))
                     + " " + T("Tutti i dati attuali verranno sostituiti."))
            }
        }
        .sheet(isPresented: Binding(get: { setPin != nil }, set: { if !$0 { setPin = nil } })) {
            SetPinSheet(done: { setPin?(); setPin = nil }).privacyCovered().environment(store).environment(\.pal, pal)
        }
        .sheet(isPresented: Binding(get: { verifyPin != nil }, set: { if !$0 { verifyPin = nil } })) {
            VerifyPinSheet(done: { let f = verifyPin; verifyPin = nil; DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { f?() } }).privacyCovered().environment(store).environment(\.pal, pal)
        }
        .onChange(of: store.lockEpoch) { _, _ in setPin = nil; verifyPin = nil; importing = false; exporting = false; pendingImport = nil }
    }

    // MARK: tema

    @ViewBuilder private var themes: some View {
        SecHead(text: T("Tema"))
        Card {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                ForEach(THEME_ORDER, id: \.self) { id in
                    let on = store.data.settings.theme == id
                    Button { withMotion(.easeOut(duration: 0.25)) { store.data.settings.theme = id } } label: {
                        VStack(spacing: 7) {
                            ThemeIcon(id: id, accent: store.data.settings.accent).frame(width: 44, height: 44)
                            Text(themeName(id)).fs(13, on ? .bold : .regular).foregroundStyle(pal.fg)
                        }
                        .frame(maxWidth: .infinity).padding(.vertical, 12)
                        .background(pal.bg, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(on ? pal.accent : .clear, lineWidth: 2))
                    }.buttonStyle(.plain).accessibilityLabel(T("Tema {0}", themeName(id))).accessibilityAddTraits(on ? .isSelected : [])
                }
            }.padding(12)
            HStack {
                ForEach(CAT_ORDER, id: \.self) { c in
                    Tile(cat: c)
                    if c != "altro" { Spacer(minLength: 0) }
                }
            }
                .padding(.horizontal, 16).padding(.bottom, 14)
        }
    }

    @ViewBuilder private var colors: some View {
        let cur = store.data.settings.accent.uppercased()
        let custom = !ACCENTS.contains { $0.0.uppercased() == cur }
        SecHead(text: T("Colori"))
        Card {
            Row {
                Text(T("Colore principale")).frame(maxWidth: .infinity, alignment: .leading)
                Text(ACCENTS.first { $0.0.uppercased() == cur }.map { T($0.1) } ?? T("Su misura")).fs(14).foregroundStyle(pal.ink2)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6), spacing: 12) {
                ForEach(ACCENTS, id: \.0) { a in
                    Button { store.data.settings.accent = a.0 } label: { swatch(Color(hex: a.0), sel: a.0.uppercased() == cur) }.buttonStyle(.plain).accessibilityLabel(T(a.1)).accessibilityAddTraits(a.0.uppercased() == cur ? .isSelected : [])
                }
                ColorPicker(T("Colore su misura"), selection: Binding(get: { Color(hex: store.data.settings.accent) }, set: { c in store.data.settings.accent = c.hexString }), supportsOpacity: false)
                    .labelsHidden().overlay { if custom { Circle().strokeBorder(pal.fg, lineWidth: 2).frame(width: 40, height: 40).allowsHitTesting(false) } }
            }.padding(.horizontal, 16).padding(.vertical, 12)
            Rectangle().fill(pal.sep).frame(height: 0.5).padding(.leading, 16)
            Row(last: true) {
                Text(T("Sfondo"))
                Seg(options: BACKS.map { ($0.0, T($0.1)) }, value: Binding(get: { store.data.settings.back }, set: { store.data.settings.back = $0 }))
            }
        }
        SecFoot(T("L'ultimo cerchio colorato apre la tavolozza per un colore tutto tuo."))
    }

    /// Nome del tema nella lingua (vuoto se il tema non esiste).
    private func themeName(_ id: String) -> String { THEMES[id].map { T($0.name) } ?? "" }

    private func swatch(_ c: Color, sel: Bool) -> some View {
        ZStack {
            Circle().fill(c).frame(width: 36, height: 36)
            if sel { Circle().strokeBorder(pal.fg, lineWidth: 2).frame(width: 44, height: 44); Image(systemName: "checkmark").fs(14, .heavy).foregroundStyle(.white) }
        }.frame(width: 44, height: 44)
    }

    @ViewBuilder private var appearance: some View {
        let forced = THEMES[store.data.settings.theme]?.forceDark == true
        SecHead(text: T("Aspetto"))
        Card {
            Row(last: true) {
                Seg(options: [("chiaro", T("Chiaro")), ("scuro", T("Scuro"))], value: Binding(get: { forced ? "scuro" : store.data.settings.mode }, set: { if !forced { store.data.settings.mode = $0 } }),
                    disabled: forced ? ["chiaro"] : [])
            }
        }
        SecFoot(forced ? T("Il tema {0} è sempre scuro.", themeName(store.data.settings.theme)) : T("Scegli tu se usare l'app chiara o scura."))
    }

    // MARK: accesso

    @ViewBuilder private var access: some View {
        let s = store.data.settings, mode = lock.mode(s), bio = LockModel.bioName
        SecHead(text: T("Accesso"))
        Card {
            Row(last: mode == "nessuno") {
                Seg(options: [("nessuno", T("Nessuno")), ("bio", bio), ("pin", T("Codice"))], value: Binding(get: { mode }, set: { changeMode($0) }),
                    disabled: LockModel.bioAvailable ? [] : ["bio"])
            }
            if mode != "nessuno" {
                Row(last: !(mode == "pin")) {
                    Text(T("Richiedi"))
                    Seg(options: [(0, T("Subito")), (60, T("1 min")), (300, T("5 min"))], value: Binding(get: { store.data.settings.lockDelay }, set: { store.data.settings.lockDelay = $0 }))
                }
                if mode == "pin" {
                    Row(last: true, action: { verify { setPin = { store.show(T("Codice cambiato")) } } }) { LinkText(T("Cambia codice")) }
                }
            }
        }
        SecFoot(mode == "nessuno" ? T("L'app si apre con la schermata d'entrata, senza chiedere niente.")
                : mode == "bio" ? T("All'apertura l'app chiede {0} (o il codice del telefono). Per cambiare devi prima sbloccare.", bio)
                : T("All'apertura l'app chiede il codice di 4 cifre. Se lo dimentichi non si può recuperare: tieni un backup."))
    }

    private func verify(_ ok: @escaping () -> Void) {
        let mode = lock.mode(store.data.settings)
        if mode == "pin" { verifyPin = ok; return }
        if mode == "bio" {
            let c = LAContextHelper()
            c.authenticate { r in if r { ok() } else { store.show(T("Sblocco non riuscito")) } }
            return
        }
        ok()
    }

    private func changeMode(_ to: String) {
        let mode = lock.mode(store.data.settings)
        guard to != mode else { return }
        verify {
            switch to {
            case "nessuno": store.data.settings.lockMode = "nessuno"; store.data.settings.lock = false; store.show(T("Accesso libero"))
            case "pin": setPin = { store.data.settings.lockMode = "pin"; store.data.settings.lock = true; store.show(T("Codice attivato")) }
            default:
                LAContextHelper().authenticate { r in
                    if r { store.data.settings.lockMode = "bio"; store.data.settings.lock = true; store.show(T("{0} attivato", LockModel.bioName)) } else { store.show(T("Sblocco non riuscito")) }
                }
            }
        }
    }

    // MARK: messaggi, sollecito, backup, dati

    @ViewBuilder private func messages(_ st: AppStore) -> some View {
        @Bindable var st = st
        SecHead(text: T("Messaggi"))
        Card {
            Row {
                Text(T("Dove ricevere i soldi"))
                TextField(T("Es. numero di telefono, IBAN o link di pagamento"), text: $st.data.settings.twint).multilineTextAlignment(.trailing).foregroundStyle(pal.accentText)
                    .onChange(of: st.data.settings.twint) { _, v in if v.count > 120 { st.data.settings.twint = String(v.prefix(120)) } }
            }
            let people = knownPeople()
            Row(last: people.isEmpty) {
                Text(T("Firma"))
                TextField(T("Il tuo nome"), text: $st.data.settings.sign).multilineTextAlignment(.trailing).foregroundStyle(pal.accentText)
            }
            if !people.isEmpty {
                // una sola riga "Numeri di telefono" con il riepilogo (numeri salvati / persone): tocca per aprire o chiudere le righe delle persone
                Row(last: !phonesOpen, action: { withMotion(.easeInOut(duration: 0.2)) { phonesOpen.toggle() } }) {
                    ScorriSeLungo(T("Numeri di telefono"), inBottone: true).foregroundStyle(pal.fg)
                    Spacer(minLength: 8)
                    Text(T("{0} di {1}", numeriSalvati(people.map(\.key), st.data.contacts), people.count)).fs(FS.sub).foregroundStyle(pal.ink2).lineLimit(1)
                    Image(systemName: "chevron.right").fs(14, .semibold).foregroundStyle(pal.ink2)
                        .rotationEffect(.degrees(phonesOpen ? 90 : 0)).accessibilityHidden(true)
                }
                .accessibilityAddTraits(.isButton)
                .accessibilityHint(phonesOpen ? T("Chiudi") : "")
                if phonesOpen {
                    ForEach(Array(people.enumerated()), id: \.element.id) { i, person in
                        Row(last: i == people.count - 1) {
                            Text(person.name).foregroundStyle(pal.fg).lineLimit(1)
                            PhoneField(pk: person.key, name: person.name)
                        }
                    }
                }
            }
        }
        SecFoot(T("Quello che scrivi in “Dove ricevere i soldi” finisce nei messaggi di promemoria. I numeri delle persone servono per WhatsApp e SMS."))
    }

    /// Tutte le persone note: quelle degli abbonamenti (anche nei cambi di prezzo) e quelle con un numero salvato.
    private func knownPeople() -> [KnownPerson] {
        var names: [String: String] = [:]
        for sb in store.data.subs {
            let lists: [[Member]] = [sb.members] + sb.history.map(\.members)
            for list in lists {
                for mm in list {
                    let pk = personKey(mm.name)
                    if !pk.isEmpty && names[pk] == nil { names[pk] = mm.name.jsTrimmed }
                }
            }
        }
        for pk in store.data.contacts.keys where names[pk] == nil && !pk.isEmpty { names[pk] = cap(pk) }
        let out: [KnownPerson] = names.map { KnownPerson(key: $0.key, name: $0.value) }
        return out.sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
    }

    @ViewBuilder private var followUp: some View {
        let fu = store.data.settings.fu
        SecHead(text: T("Sollecito automatico"))
        Card { Row(last: true) { Seg(options: [(0, T("No")), (3, T("3 g")), (5, T("5 g")), (7, T("7 g")), (14, T("14 g"))], value: Binding(get: { fu }, set: { store.data.settings.fu = $0 })) } }
        SecFoot(fu > 0 ? T("{0} giorni dopo il promemoria, se qualcuno non ha ancora pagato, ricevi una notifica con chi manca. Se hanno pagato tutti, non arriva.", fu) : T("Nessun sollecito: ricevi solo il promemoria."))
    }

    @ViewBuilder private var notifPrivacy: some View {
        let hide = store.data.settings.hidesNotifDetails
        SecHead(text: T("Notifiche"))
        Card {
            Row(last: true) {
                Toggle(T("Nascondi importi nelle notifiche"), isOn: Binding(get: { hide }, set: { store.data.settings.hideNotif = $0 })).tint(pal.accent)
            }
        }
        SecFoot(notifFoot(hide))
    }

    /// Frasi intere unite da uno spazio: in italiano il testo è quello di sempre.
    private func notifFoot(_ hide: Bool) -> String {
        var frasi = [hide ? T("Le notifiche non mostrano nomi né importi: si leggono anche a telefono bloccato. Dettagli e pulsanti restano dentro l'app.")
                     : T("Le notifiche mostrano chi deve pagare e quanto, anche sulla schermata di blocco del telefono.")]
        if !hide && store.data.settings.hideNotif == nil { frasi.append(T("Se attivi il blocco dell'app, vengono nascosti.")) }
        return frasi.joined(separator: " ")
    }

    @ViewBuilder private var backup: some View {
        let day = "\(keyOf(now()))-\(two(now().d))"
        SecHead(text: T("Backup"))
        Card {
            Row(action: {
                var d = store.data.withStartDays(); d.exportedAt = isoString(Date()); d.settings = d.settings.withoutLock() // startDay + createdAt, come il web
                let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .sortedKeys]
                exportDoc = TextFile(text: String(decoding: (try? enc.encode(d)) ?? Data(), as: UTF8.self))
                exportName = "Remabo-backup-\(day).json"; exportType = .json; exporting = true
                store.data.settings.lastBackup = isoString(Date())
            }) { LinkText(T("Esporta backup")) }
            Row(action: { importing = true }) { LinkText(T("Importa backup")) }
            Row(last: true, action: {
                exportDoc = TextFile(text: store.data.paymentsCSV()); exportName = "Remabo-pagamenti-\(day).csv"; exportType = .commaSeparatedText; exporting = true
            }) { LinkText(T("Esporta pagamenti per Excel (CSV)")) }
        }
        SecFoot(backupFoot)
    }

    /// Frasi intere unite da uno spazio: in italiano il testo è quello di sempre.
    private var backupFoot: String {
        var frasi = [T("I dati restano solo su questo iPhone, in un archivio SQLite dentro l'app. Esporta ogni tanto un backup (per esempio su iCloud Drive) per non perderli se cambi telefono. Il backup è lo stesso della versione web e Android.")]
        if let lb = parseISO(store.data.settings.lastBackup) { frasi.append(T("Ultimo backup: {0}.", fmtDate(lb))) }
        return frasi.joined(separator: " ")
    }

    @ViewBuilder private var dataSection: some View {
        SecHead(text: T("Aiuto"))
        Card { Row(last: true, action: { store.tutorialAgain = true }) { LinkText(T("Guarda il video tutorial")) } }
        SecFoot(T("Un video di meno di due minuti che spiega come usare l'app."))
        SecHead(text: T("Dati"))
        Card {
            Row(action: { store.loadSample() }) { LinkText(T("Carica dati di esempio")) }
            Row(last: true, action: { if wipeConfirm { store.wipe(); wipeConfirm = false } else { wipeConfirm = true } }) {
                LinkText(wipeConfirm ? T("Tocca di nuovo per cancellare tutto") : T("Cancella tutti i dati"), danger: true)
            }
        }
        SecFoot(T("Remabo per iPhone · versione {0}", Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "3.13"))
    }
}

/// Persona nota, con la chiave usata per i contatti (nome in minuscolo).
/// Quante delle persone (chiavi) hanno un numero salvato (non vuoto): il riepilogo "{0} di {1}" della riga "Numeri di telefono".
func numeriSalvati(_ chiavi: [String], _ contatti: [String: String]) -> Int {
    chiavi.filter { !(contatti[$0] ?? "").isEmpty }.count
}

struct KnownPerson: Identifiable {
    let key: String
    let name: String
    var id: String { key }
}

/// Icona del tema nella scelta dei temi.
struct ThemeIcon: View {
    let id: String
    let accent: String
    var body: some View {
        if id == "predefinito" {
            ZStack {
                Circle().fill(LinearGradient(colors: [Color(hex: accent).opacity(0.55), Color(hex: accent)], startPoint: .topLeading, endPoint: .bottomTrailing))
                Image("palette").resizable()
                Circle().fill(Color(hex: accent)).overlay(Circle().strokeBorder(.white, lineWidth: 1)).frame(width: 5.2, height: 5.2).position(x: 29.6, y: 21.6)
            }.frame(width: 44, height: 44).clipShape(Circle())
        } else {
            Image("theme-\(id)").resizable().clipShape(Circle())
        }
    }
}

/// Richiesta di Face ID / codice del telefono.
final class LAContextHelper {
    func authenticate(_ done: @escaping (Bool) -> Void) {
        let c = LAContext()
        c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: T("Conferma per cambiare l'accesso")) { ok, _ in DispatchQueue.main.async { done(ok) } }
    }
}

extension Color {
    /// Colore in formato #RRGGBB.
    var hexString: String {
        let ui = UIColor(self)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        ui.getRed(&r, green: &g, blue: &b, alpha: &a)
        let c = [r, g, b].map { Int((max(0, min(1, $0)) * 255).rounded()) }
        return String(format: "#%02X%02X%02X", c[0], c[1], c[2])
    }
}
