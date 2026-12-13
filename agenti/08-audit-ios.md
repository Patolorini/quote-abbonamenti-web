# 08 - Audit di sicurezza e qualita: app iOS "Quote Abbonamenti"

Ambito: `ios/QuoteAbbonamenti/*.swift`, `ios/project.yml`, `.github/workflows/ios.yml`.
Metodo: analisi statica a mano (nessun compilatore Swift disponibile). Nessun file modificato.
Modello di minaccia usato per la gravita: app personale, dati solo locali, installata con Sideloadly. Gli attaccanti realistici sono (a) una persona che ha in mano il telefono gia sbloccato, (b) un file di backup rovinato o costruito apposta, (c) la catena di pubblicazione su GitHub. Non conta il furto di un telefono bloccato.

Legenda: CONFERMATO = evidente dal codice. SOSPETTO = dipende dal comportamento di iOS/SwiftUI, da verificare su dispositivo.

## Sintesi

| # | Gravita | Esito | Titolo |
|---|---|---|---|
| 1 | media | SOSPETTO (molto probabile) | Fogli (sheet) aperti restano sopra blocco e copertura privacy |
| 2 | media | SOSPETTO (molto probabile) | Contenuto sotto la schermata di blocco raggiungibile con VoiceOver |
| 3 | media | CONFERMATO | Limite dei tentativi del codice aggirabile cambiando l'ora; codice di 4 cifre con hash debole |
| 4 | media | CONFERMATO | Backup con numeri enormi manda l'app in crash (overflow di interi) |
| 5 | bassa | CONFERMATO | Esporta CSV va in crash con una chiave di pagamento vuota |
| 6 | bassa | CONFERMATO | Notifiche sulla schermata bloccata mostrano nomi e importi |
| 7 | bassa | CONFERMATO | Modalita `-demo` disattiva il blocco e lo salva nel database |
| 8 | bassa | CONFERMATO | Stato del blocco (hash, modo, contatore) in file leggibili: nessuna protezione se il file system e accessibile; Keychain non usato |
| 9 | bassa | CONFERMATO | File del database senza classe di protezione esplicita e incluso nei backup iCloud/iTunes |
| 10 | bassa | CONFERMATO | Import: nessun limite di dimensione, ID duplicati, scarto silenzioso di dati malformati |
| 11 | bassa | CONFERMATO | Numeri di telefono: `+41 (0)79...` diventa un numero sbagliato; messaggio inviato al numero sbagliato |
| 12 | bassa | CONFERMATO | Azioni "pay" delle notifiche saltano il codice dell'app (solo telefono sbloccato) e la posticipazione lascia notifiche vecchie |
| 13 | bassa | CONFERMATO | Salvataggio SQLite: errori silenziosi, `BEGIN` senza controllo |
| 14 | bassa | CONFERMATO | Workflow: token con `contents: write` per tutto il job, action non fissate allo SHA, release non atomica, nessuna verifica di integrita dell'IPA |
| 15 | info | CONFERMATO | `LSApplicationQueriesSchemes` inutile; Copia usa la clipboard globale; codifica URL con `.alphanumerics` |
| 16 | info | CONFERMATO | Cose fatte bene (da non toccare) |

---

## 1. Fogli aperti restano visibili sopra blocco e copertura privacy (media, SOSPETTO)

File: `App.swift:56-57` (copertura e blocco come overlay nello ZStack), `App.swift:83-87` (cambio di fase). I fogli sono in `MonthView.swift:50`, `SubsView.swift:25-26`, `RemindersView.swift:119-120`, `SettingsView.swift:71-76`.

Problema: `PrivacyCover` (zIndex 9) e `LockScreen` (zIndex 10) sono sovrapposti dentro lo `ZStack` della vista radice. Un `.sheet` di SwiftUI viene presentato da UIKit sopra la gerarchia dello hosting controller. Un overlay della vista che presenta non lo copre. Su iOS questo e il comportamento normale dei fogli.

Scenario:
- Apri "Modifica abbonamento" (nomi, quote, numeri), poi vai al selettore app. L'anteprima mostra il foglio con i dati, non la copertura.
- Con il blocco "Subito" e un foglio aperto, torni all'app: la schermata di blocco compare sotto il foglio. Il foglio resta visibile e usabile (si puo salvare, cancellare, vedere i dati) senza Face ID o codice.

Correzione: far sparire i fogli quando l'app non e attiva o e bloccata. Esempio con un contatore nello store:

```swift
// Store.swift
var lockEpoch = 0            // aumenta a ogni blocco/uscita dall'app

// App.swift, dentro .onChange(of: phase)
.onChange(of: phase) { _, p in
    if p != .active && lock.mode(store.data.settings) != "nessuno" { privacy = true; store.lockEpoch += 1 }
    ...
}

// Ogni vista che presenta fogli (SubsView, MonthView, RemindersView, SettingsView):
.onChange(of: store.lockEpoch) { _, _ in
    editing = nil; newSub = false      // e gli stati equivalenti: newOne, setPin, verifyPin, importing, exporting
}
```

Alternativa piu robusta: mostrare copertura e blocco in una `UIWindow` separata a livello `.alert + 1`, che copre anche fogli e dialoghi di sistema. Dopo il fix verificare su dispositivo.

## 2. Contenuto sotto il blocco accessibile con VoiceOver (media, SOSPETTO)

File: `App.swift:36-57`, `Lock.swift:111`.

Problema: sotto `LockScreen` restano nella gerarchia tutte le viste vere (schede, importi, pulsanti). Nessuna ha `.accessibilityHidden(true)` e `LockScreen` non ha il tratto `.isModal`. Lo stesso vale per la tastiera hardware. Con VoiceOver attivo (triplo clic del tasto laterale, se il collegamento accessibilita e attivo) un estraneo con il telefono sbloccato puo esplorare e toccare gli elementi coperti, senza passare dal codice.

Correzione:

```swift
// RootView.body
VStack(spacing: 0) { ... }
    .accessibilityHidden(lock.visible || privacy)
    .allowsHitTesting(!lock.visible)

if lock.visible { LockScreen(lock: lock).accessibilityAddTraits(.isModal).transition(.opacity).zIndex(10) }
```

## 3. Limite tentativi aggirabile; codice di 4 cifre con hash debole (media, CONFERMATO)

File: `Lock.swift:16-28` (contatore in `UserDefaults`), `Lock.swift:92-101` (`checkPin`), `Logic.swift:222-234` (`hashPin`), `Lock.swift:271` (regola "troppo facile").

Fatti:
- L'attesa e `waitUntil = Date() + secondi`, confrontata con `Date()`. L'ora del telefono e modificabile (Impostazioni > Generali > Data e ora, togliendo "Imposta automaticamente"). Chi ha il telefono sbloccato avanza l'orologio di 15 minuti e riprova subito: l'attesa non serve a niente.
- Anche senza orologio: 10.000 combinazioni, 5 tentativi ogni 15 minuti al massimo, in media circa 10 giorni, ma con l'orologio avanzato e immediato.
- `hashPin` non e una funzione crittografica: e un mix 32 bit di tipo murmur con 2000 giri e uscita di 64 bit. Un PIN di 4 cifre e recuperabile in millisecondi da `pinHash` + `pinSalt`, che stanno nel database (`Settings`, `Model.swift:106-107`). L'hash serve solo per compatibilita con il web, ma l'export li azzera comunque (`Model.swift:137-142`), quindi la compatibilita non serve su questo percorso.
- `UserDefaults` (`pinFails`, `pinWaitUntil`) e un plist in chiaro nel sandbox.

Realismo: chi ha il telefono sbloccato ha gia accesso a molto. Resta pero il caso "figlio/collega che prende il telefono sbloccato": il codice dell'app dovrebbe fermarlo e non lo ferma se sa cambiare l'ora.

Correzione 1, attesa su orologio monotono (non modificabile dall'utente):

```swift
import Foundation
// uptime monotono: non cambia se l'utente sposta l'ora, riparte da 0 al riavvio
private var uptime: TimeInterval { ProcessInfo.processInfo.systemUptime }

private var waitUntilUp: TimeInterval {
    get { UserDefaults.standard.double(forKey: "pinWaitUntilUp") }
    set { UserDefaults.standard.set(newValue, forKey: "pinWaitUntilUp") }
}
private var bootStamp: String {   // cambia a ogni riavvio
    String(Int(Date().timeIntervalSince1970 - uptime) / 5)
}
```
Idea: si salva `waitUntilUp = uptime + secondi` e il boot stamp; se il boot stamp e cambiato (riavvio) l'attesa ancora dovuta si applica per intero. Meglio ancora: tenere contatore e scadenza nel Keychain (punto 8), cosi sopravvivono e non sono in un plist modificabile.

Correzione 2, hash del PIN con derivazione lenta (compatibilita web non necessaria, perche il backup non contiene piu l'hash). Con CryptoKit e CommonCrypto:

```swift
import CommonCrypto

func hashPinV2(_ pin: String, _ saltB64: String) -> String {
    let salt = Data(base64Encoded: saltB64) ?? Data()
    var out = [UInt8](repeating: 0, count: 32)
    let pw = Array(pin.utf8)
    _ = salt.withUnsafeBytes { s in
        CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), pw.map { CChar(bitPattern: $0) }, pw.count,
                             s.bindMemory(to: UInt8.self).baseAddress, salt.count,
                             CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600_000, &out, out.count)
    }
    return "v2:" + out.map { String(format: "%02x", $0) }.joined()
}
```
Con 4 cifre anche PBKDF2 a 600.000 giri regge solo contro attacco offline di minuti, ma rende l'attacco non banale. Il vero rimedio e legare il segreto al Keychain/Secure Enclave e permettere un codice piu lungo (6 cifre o alfanumerico). In `checkPin` e `VerifyPinSheet` (`Lock.swift:299`) usare confronto a tempo costante, per esempio `hashPinV2(...).utf8.elementsEqual(...)` va bene qui; la differenza e trascurabile.

Nota: se si passa a v2, `Settings.pinHash` con prefisso `v2:` e quello vecchio vanno accettati entrambi, con migrazione al primo sblocco.

## 4. Backup con interi enormi: crash per overflow (media, CONFERMATO)

File: `Util.swift:20-25` (`D`), `Notifications.swift:47` (`d.d + fu`), `Logic.swift:15` (`cyclePos`), `Model.swift:63-64,22-23,29-31`, `SettingsView.swift:51-58`.

In Swift l'overflow aritmetico fa trap anche in Release. I campi `Int` dei backup non sono limitati:
- `Reminder.onceY`/`onceM` (es. `9223372036854775807`): `D()` calcola `y * 12 + m` (`Util.swift:21`) e va in crash. Succede a ogni `occurrence`/`sequence`/`lastOcc` per un promemoria `rep == "una"`, cioe aprendo la scheda Promemoria e a ogni `buildSchedule` che lo tocca.
- `Settings.fu` enorme: `D(d.y, d.mo, d.d + fu, ...)` in `Notifications.swift:47` va in overflow. Si attiva a ogni salvataggio/`reschedule` (anche mandando l'app in background, `App.swift:84`).
- `Sub.cycle` vicino a `Int.max`: `(m1 - renewal) % c + c` in `Logic.swift:15` va in overflow. `Sub.renewal = Int.min` fa overflow in `m1 - renewal`.
- Il database viene riscritto subito dopo l'import (`Store.swift:32`), quindi il dato cattivo resta: dopo il riavvio la scheda coinvolta va in crash di nuovo. Non e un blocco totale: "Cancella tutti i dati" in Impostazioni (che non usa quei calcoli) lo risolve, ma perdendo i dati.

Gravita: media nel senso "un backup rovinato lascia l'app inutilizzabile finche non si cancella tutto". Non e sfruttabile da remoto: l'utente deve importare il file.

Correzione: validare e limitare dopo la decodifica, in un unico punto (`AppData.init(from:)` e `Settings.init(from:)`):

```swift
// Model.swift
extension KeyedDecodingContainer {
    func v<T: Decodable>(_ key: Key, _ def: T) -> T { ((try? decodeIfPresent(T.self, forKey: key)) ?? nil) ?? def }
    func vi(_ key: Key, _ def: Int, _ r: ClosedRange<Int>) -> Int { min(max(v(key, def), r.lowerBound), r.upperBound) }
}
// Sub
cycle = c.vi(.cycle, 1, 1...12); renewal = c.vi(.renewal, 1, 1...12); billingDay = c.vi(.billingDay, 0, 0...31)
alertDays = c.vi(.alertDays, 3, 0...365); notice = c.vi(.notice, 0, 0...365)
// Reminder
day = c.vi(.day, 1, 0...31); h = c.vi(.h, 9, 0...23); m = c.vi(.m, 0, 0...59)
onceY = c.vi(.onceY, Date().y, 2000...2200); onceM = c.vi(.onceM, Date().mo, 0...11); endCount = c.vi(.endCount, 12, 1...600)
// Settings
fu = c.vi(.fu, 5, 0...30); lockDelay (non serve: viene sovrascritto da keepLock)
```
Inoltre in `D()` usare aritmetica con controllo (`addingReportingOverflow`) o clampare `y` a 1...9999. Importi: scartare i valori non finiti o oltre un limite (es. `abs(x) <= 1e9`). Alleggerire anche `Reminder.start/createdAt` fuori range di date.

## 5. Esporta CSV va in crash con chiave pagamento vuota (bassa, CONFERMATO)

File: `Logic.swift:205-208`.

`"".split(separator: "|", maxSplits: 1)` restituisce `[]`, quindi `parts[0]` va fuori indice. Le chiavi dei pagamenti vengono da `payments[mk]` che un backup puo riempire a piacere (`{"2024-01": {"": {...}}}`). Con la UI normale non succede mai.

Correzione:

```swift
let parts = k.split(separator: "|", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
let sid = parts.first ?? "", who = parts.count > 1 ? parts[1] : ""
lines.append([cell(mk), cell(cap(who)), cell(names[sid] ?? "(eliminato)"), ...
```

## 6. Notifiche in chiaro sulla schermata bloccata (bassa, CONFERMATO)

File: `Notifications.swift:111-121`, testi in `Logic.swift:178-195`.

Titolo e corpo contengono nomi delle persone, importi e nomi degli abbonamenti ("Da incassare: CHF 40.00", "Marco: CHF 10.45 (Netflix)"). Sono visibili a chiunque guardi il telefono bloccato, se l'utente ha "Mostra anteprime: sempre". Per chi usa il blocco dell'app e una piccola perdita di coerenza. Nessun gesto su queste notifiche richiede il codice dell'app per essere letto.

Correzione senza perdere la funzione: usare il segnaposto nativo per quando iOS nasconde le anteprime (il testo completo resta se l'utente le ha attive), e metterlo dietro un'opzione in Impostazioni se si vuole il default privato:

```swift
cats[catId] = UNNotificationCategory(
    identifier: catId, actions: acts, intentIdentifiers: [],
    hiddenPreviewsBodyPlaceholder: "Hai quote da incassare",
    options: [.hiddenPreviewsShowTitle])      // senza questa opzione nasconde anche il titolo
```
`hiddenPreviewsBodyPlaceholder` (iOS 11+) e usato da iOS solo quando le anteprime sono nascoste per quel telefono. Per le notifiche senza azioni (rinnovi, prove, `actions: []`) la categoria non esiste: crearne una fissa "qa-info" con lo stesso segnaposto e assegnarla in `content.categoryIdentifier`. Se si vuole il comportamento privato a prescindere, aggiungere un'impostazione `hideNotifDetails` che sostituisce titolo e corpo con testi generici.

## 7. Modalita `-demo` disattiva il blocco e lo salva (bassa, CONFERMATO)

File: `App.swift:66-80`.

Con l'argomento di avvio `-demo` l'app imposta `lockMode = "nessuno"` e carica dati di esempio. Poiche `store.data` salva a ogni modifica (`Store.swift:5`), il blocco resta disattivato per sempre nel database. Gli argomenti di avvio non si passano da un tocco sul telefono: servono Xcode/`devicectl` con la modalita sviluppatore (che nelle istruzioni e attiva). Rischio basso, ma e codice di prova nel binario di produzione.

Correzione: racchiudere il blocco in `#if DEBUG ... #endif` e far compilare per lo screenshot la configurazione Debug (e gia cosi: `ios.yml:49` usa `-configuration Debug`). Se si vuole mantenerlo anche in Release, non scrivere nel database: applicare l'override solo in memoria e saltare `scheduleSave`.

## 8. Dove sta lo stato del blocco; Keychain non usato (bassa, CONFERMATO)

File: `Lock.swift:16-23`, `Model.swift:104-108`.

`pinHash`, `pinSalt`, `lockMode`, `lockDelay` stanno in `settings` (JSON dentro `quote.sqlite`); contatore e attesa in `UserDefaults`. Nessun uso di Keychain. Chi ha accesso ai file (backup locale non cifrato su PC, telefono con jailbreak, strumenti forensi) puo:
- impostare `lockMode` a `"nessuno"` nel database e aprire l'app senza codice;
- azzerare `pinFails`/`pinWaitUntil` e provare tutte le 10.000 cifre in locale.

Su un iPhone normale e non manomesso il sandbox protegge questi file, quindi la gravita e bassa; il sblocco biometrico (`evaluatePolicy`) non e comunque legato a un segreto, quindi non e crittograficamente solido su un dispositivo compromesso. Correzione utile e a basso costo: spostare in Keychain contatore, scadenza e un indicatore "blocco attivo", con `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`:

```swift
import Security
enum KC {
    static func set(_ key: String, _ value: Data) {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key]
        SecItemDelete(q as CFDictionary)
        var a = q
        a[kSecValueData as String] = value
        a[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemAdd(a as CFDictionary, nil)
    }
    static func get(_ key: String) -> Data? {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key,
                                kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var out: AnyObject?
        return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
}
```
Attenzione: con Sideloadly il Keychain puo cambiare gruppo di accesso se si firma di nuovo con un ID diverso, e le voci potrebbero non essere piu leggibili dopo un cambio di Apple ID. Se la voce manca, trattare come "nessun tentativo" ma non come "blocco disattivato" (cioe `lockMode` resta nel database).

## 9. Protezione file e backup (bassa, CONFERMATO)

File: `Database.swift:16,29-33`.

- `sqlite3_open` senza flag e nessun `setAttributes`/`protectionKey`: la classe di protezione non e impostata dal codice. Il valore predefinito di iOS per i file delle app e "Completa fino al primo sblocco", che va bene perche le notifiche con azione (`pay`) aprono il database a telefono sbloccato ma possono partire in background. Con un ID gratuito e firma di Sideloadly il default dipende dai diritti del profilo: verificare su dispositivo con un breve controllo dell'attributo.
- `Application Support/quote.sqlite` (+ `-wal`, `-shm`) e incluso nei backup di iCloud e iTunes/Finder. Contiene nomi, numeri di telefono, importi, hash del PIN. Un backup locale non cifrato esporta tutto (anche in chiaro, a chi lo apre).
- File di backup/CSV esportati: li scrive `fileExporter` dove sceglie l'utente (Files/iCloud Drive), senza cifratura. Il backup JSON contiene nomi e numeri di telefono: va detto nel testo (SettingsView:268) o si offre la cifratura.

Correzione (scegliere se il database deve stare nel backup; per un'app senza server, lasciarlo e utile: chi cambia telefono recupera i dati. Se si vuole escludere, vale `isExcludedFromBackup`):

```swift
static func defaultURL() -> URL {
    let fm = FileManager.default
    var dir = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    try? fm.createDirectory(at: dir, withIntermediateDirectories: true,
                            attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    try? fm.setAttributes([.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication], ofItemAtPath: dir.path)
    // var rv = URLResourceValues(); rv.isExcludedFromBackup = true; try? dir.setResourceValues(rv)   // opzionale
    return dir.appendingPathComponent("quote.sqlite")
}
```
Non usare `.complete`: le azioni delle notifiche a telefono bloccato (anche se `authenticationRequired`, l'app puo essere avviata in background) non potrebbero aprire il database.

## 10. Import di backup: dimensione, duplicati, scarto silenzioso (bassa, CONFERMATO)

File: `SettingsView.swift:51-58`, `Model.swift:37-54,164-174,178`, `Database.swift:68-79`.

- `Data(contentsOf: url)` legge tutto il file senza limite: un JSON da centinaia di MB consuma memoria e puo far chiudere l'app (jetsam).
- Due abbonamenti con lo stesso `id` stanno in memoria entrambi (`ForEach` con ID duplicati: comportamento non definito) mentre `INSERT OR REPLACE` ne salva uno: al riavvio uno sparisce.
- `c.v(...)` scarta in silenzio un intero campo se un solo elemento non e decodificabile (per esempio un `members` con un `share` testuale, o un solo pagamento senza `amount` azzera tutti i `payments`). Il riepilogo prima di sostituire mostra i conteggi, che mitiga ma non spiega. `Database.load()` fa lo stesso (`try?` righe 69-72) e `save()` poi cancella e riscrive: righe non decodificabili sparite per sempre. SOSPETTO su quanto sia frequente con i backup del web.
- `JSONDecoder` non ha limiti di profondita ma Foundation ne ha uno interno: nessun crash di stack atteso.

Correzione:

```swift
.fileImporter(isPresented: $importing, allowedContentTypes: [.json, .plainText]) { r in
    guard case .success(let url) = r else { return }
    let ok = url.startAccessingSecurityScopedResource(); defer { if ok { url.stopAccessingSecurityScopedResource() } }
    let size = (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
    guard size > 0, size <= 10_000_000 else { store.show("File troppo grande per essere un backup"); return }
    ...
}
// dopo la decodifica
j.subs = Array(Dictionary(grouping: j.subs, by: \.id).compactMap { $0.value.first })   // oppure: dedup mantenendo l'ordine
```
Per `members`/`payments` decodificare elemento per elemento e contare gli scartati, e mostrarli nell'avviso ("2 pagamenti non letti").

## 11. Numeri di telefono e messaggi al numero sbagliato (bassa, CONFERMATO)

File: `Util.swift:72-78`, `MonthView.swift:175-176`.

- `"+41 (0)79 123 45 67"` (scrittura svizzera molto comune) diventa `"41079123 4567"`: contiene lo 0 del prefisso locale. WhatsApp/SMS vanno a un numero inesistente o sbagliato.
- `filter(\.isNumber)` accetta cifre non ASCII (arabe, frazioni); `URL(string:)` puo fallire e il tocco non fa niente (nessun crash).
- Un numero senza 0 iniziale e senza `+` (es. "79 123 45 67") viene inviato cosi com'e, senza prefisso.
- Nessuna iniezione di URL: il numero e solo cifre e il testo e codificato (`MonthView.swift:317`), quindi non si possono aggiungere parametri.

Correzione:

```swift
func intlDigits(_ phone: String) -> String {
    let t = phone.trimmingCharacters(in: .whitespaces)
    var d = t.unicodeScalars.filter { $0.value >= 48 && $0.value <= 57 }.map { Character($0) }.reduce(into: "") { $0.append($1) }
    if t.hasPrefix("+") {
        if d.hasPrefix("410") { d.remove(at: d.index(d.startIndex, offsetBy: 2)) }   // +41 (0)79 -> +4179
        return d
    }
    if d.hasPrefix("00") { d.removeFirst(2); return d }
    if d.hasPrefix("0") { return "41" + d.dropFirst() }
    return d.count == 9 ? "41" + d : d
}
```

## 12. Azioni delle notifiche e posticipazione (bassa, CONFERMATO)

File: `Notifications.swift:117-119,138-164`.

Buono: le azioni "... ha pagato" hanno `.authenticationRequired`, quindi iOS le esegue solo a telefono sbloccato; non servono Face ID dell'app. L'azione "Ricordamelo domani" non lo ha, ma ripubblica solo lo stesso contenuto che e gia sulla schermata (nessuna scrittura di dati).

Resta:
- Con il blocco dell'app attivo, chi ha il telefono sbloccato e tocca "X ha pagato" dalla notifica segna un pagamento senza codice dell'app. Basso. Per chiudere il buco, rimuovere le azioni dalla lista se `lockMode != "nessuno"`, oppure usare `.foreground` (apre l'app, che chiede il blocco) e segnare il pagamento dopo lo sblocco.
- Le notifiche posticipate (`snooze-<uuid>`, riga 143) non hanno il prefisso `qa-`, quindi `reschedule` non le elimina: dopo che tutti hanno pagato resta una notifica "Da incassare" fuori data per il giorno dopo. In piu contano nel limite di 64 notifiche programmate di iOS (il piano ne usa fino a 60, `Notifications.swift:84`): quelle in eccesso vengono scartate senza avviso. Correzione: ridurre il piano a 50 e, nel gestore `pay`, rimuovere le notifiche `snooze-*` della stessa categoria (`center.getPendingNotificationRequests` + `removePending...` filtrando per `categoryIdentifier`), oppure usare l'id `qa-snooze-<n>` e ricalcolare i testi al momento di riprogrammarlo.
- Dopo lo snooze la categoria `qa-cat-...` puo non esistere piu (le categorie vengono sostituite a ogni `reschedule`): la notifica posticipata torna senza bottoni, senza errori.
- Race: `reschedule` e asincrono (`getPendingNotificationRequests`); due chiamate vicine (es. permesso + salvataggio) possono intrecciare rimozioni e aggiunte con gli stessi id `qa-<i>`. L'esito finale e quasi sempre corretto perche gli id coincidono, ma un piano piu corto lascia in coda notifiche vecchie. Basso. Correzione: serializzare con una coda o un `Task` unico.

## 13. SQLite: bind corretto, errori silenziosi (bassa, CONFERMATO)

File: `Database.swift:16-17,36,38-56,85-102`.

Positivo: nessuna SQL injection. Tutte le istruzioni con dati usano `?` e `sqlite3_bind_*` con `SQLITE_TRANSIENT` (righe 45-47, 90-100); le stringhe SQL costruite sono costanti. `sqlite3_finalize` e in `defer` (riga 41), `sqlite3_close` in `deinit`. Il `bind_text` con `-1` taglia al primo NUL: una stringa con `\u0000` nel backup verrebbe troncata in silenzio (innocuo).

Difetti:
- `exec("BEGIN IMMEDIATE;")` (riga 87) non ha controllo. Se fallisce (database occupato) le istruzioni successive girano fuori transazione: il `DELETE` ha effetto subito e un errore a meta lascia i dati dimezzati, poi `ROLLBACK` non fa niente.
- Un errore di apertura (`sqlite3_open != OK`, riga 16) lascia `db = nil`: l'app parte vuota e `save()` non salva niente senza avvisare l'utente. I dati di una sessione si perdono in silenzio.
- Nessun log degli errori SQLite (`sqlite3_errmsg`).

Correzione:

```swift
func save(_ data: AppData) {
    guard db != nil else { AppStore.shared.show("Impossibile salvare i dati"); return }
    guard exec("BEGIN IMMEDIATE;") else { AppStore.shared.show("Salvataggio non riuscito: riprova"); return }
    ...
}
private func fail(_ what: String) { print("SQLite", what, String(cString: sqlite3_errmsg(db))) }
```
Per la perdita dati per righe non leggibili, vedi punto 10: `save()` dovrebbe essere incrementale (UPSERT per riga) invece di `DELETE` + riscrittura.

## 14. Workflow GitHub (bassa, CONFERMATO)

File: `.github/workflows/ios.yml`.

Buono:
- Solo `push` su `main`/`claude/ios-native` e `workflow_dispatch`; nessun `pull_request`/`pull_request_target`, quindi niente token con scrittura per i fork.
- Nessuna interpolazione di dati non fidati nei comandi `run`: le uniche `${{ }}` sono `github.run_number` (intero), `github.sha` (esadecimale) e `github.token` in `env`. Nomi di branch e PR non entrano negli script: nessuna script injection.
- La pubblicazione e limitata a `refs/heads/main` (righe 82, 91).

Da migliorare:
1. `permissions: contents: write` (riga 9-10) vale per l'intero job, anche per `brew install`, `xcodebuild` e le action di terze parti. Dare `contents: read` al workflow e `contents: write` solo a un secondo job `release` (needs: ipa) che scarica l'artefatto.
2. Action fissate a tag mobile (`actions/checkout@v4`, `upload-artifact@v4`, righe 18, 76, 101): per massima sicurezza fissarle allo SHA del commit. `brew install xcodegen` (riga 28) installa l'ultima versione senza fissarla: dipendenza di catena di fornitura.
3. Release non atomica (righe 86-87): `gh release delete iphone --cleanup-tag` poi `gh release create`. Nel mezzo il link in `INSTALLA-SU-IPHONE.md` da 404; se `create` fallisce l'IPA sparisce. Inoltre `create` senza `--target` usa la testa del ramo predefinito, che puo non essere lo SHA compilato (spinta nel frattempo). Correzione:

```yaml
      - name: Pubblica l'IPA (release "iphone")
        if: github.ref == 'refs/heads/main'
        env: { GH_TOKEN: "${{ github.token }}" }
        run: |
          gh release view iphone >/dev/null 2>&1 || gh release create iphone --title "App iPhone" --notes "..." --latest=false --target "${{ github.sha }}"
          gh release upload iphone ios/QuoteAbbonamenti.ipa --clobber
          gh release edit iphone --title "App iPhone (build ${{ github.run_number }})" --target "${{ github.sha }}"
```
4. Nessun `concurrency`: due push ravvicinate gareggiano su delete/create. Aggiungere `concurrency: { group: ios-release, cancel-in-progress: false }`.
5. L'IPA e in una release pubblica e senza firma: chi compromette l'account GitHub o il token puo sostituirlo e l'utente lo firma e lo installa senza accorgersene. Mitigazione: pubblicare anche lo SHA-256 (`shasum -a 256`) nelle note e usare `actions/attest-build-provenance` per l'attestazione. L'IPA non contiene segreti (build senza firma, nessuna chiave nel repository). Il bundle ID e il nome sono pubblici comunque.
6. `runs-on: macos-15` e `Xcode_16.4` con `|| true`: se il percorso manca la build usa un Xcode diverso senza avviso. Basso.

## 15. Info.plist, URL e dettagli (info, CONFERMATO)

- `project.yml:32`: `LSApplicationQueriesSchemes: [whatsapp, sms]` serve solo per `canOpenURL`, che il codice non usa mai (grep: nessuna occorrenza). Rimuoverlo riduce la superficie di rilevamento delle app installate. `UIApplication.shared.open` non lo richiede.
- ATS: nessuna eccezione e nessuna rete oltre ai link `https://wa.me`: ottimo. Nessun URL scheme registrato, nessun `UIFileSharingEnabled`/`LSSupportsOpeningDocumentsInPlace`: la cartella Documenti non e esposta. `NSFaceIDUsageDescription` presente.
- `MonthView.swift:177`: "Copia" scrive il messaggio (nomi e importi) in `UIPasteboard.general`, leggibile da altre app e sincronizzato con gli altri dispositivi (Handoff). Correzione:
  ```swift
  UIPasteboard.general.setItems([[UIPasteboard.typeAutomatic: text]], options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(120)])
  ```
- `MonthView.swift:317`: `.alphanumerics` lascia non codificate le lettere accentate. Con iOS 17 `URL(string:)` le codifica da solo, ma per sicurezza usare un set solo ASCII: `CharacterSet(charactersIn: "A"..."Z").union(CharacterSet(charactersIn: "a"..."z")).union(CharacterSet(charactersIn: "0"..."9"))`.
- CSV: il tuo codice neutralizza `= + - @ tab CR` con l'apostrofo (`Logic.swift:199-203`), come raccomanda OWASP. Resta un compromesso: nomi che iniziano con `-` o `+` hanno un `'` davanti, e va bene. L'importo non e testo libero.
- Il file `.sqlite` e la cartella di backup non sono mai inclusi nell'IPA.

## 16. Cose fatte bene (non toccare)

- Nessuna SQL injection: bind ovunque, `finalize` in `defer`, transazione unica.
- `authenticationRequired` sulle azioni "pay" (`Notifications.swift:117`).
- Backup senza `pinHash`/`pinSalt`/`lockMode` (`withoutLock`), e import che mantiene il blocco del telefono (`keepLock`): un backup cattivo non puo togliere il codice.
- `evaluatePolicy(.deviceOwnerAuthentication)` con ritorno al codice del telefono, risultato sempre portato sul thread principale; sblocco biometrico mai bypassato da `mode()` (torna a `nessuno` solo se il telefono non ha piu codice, scelta documentata).
- Salt casuale con `UInt8.random` (generatore sicuro), contatore tentativi persistente, divieto di codici banali.
- Copertura privacy sul passaggio a `.inactive` (non solo `.background`).
- Il colpo di grazia `as!` in `Notifications.swift:142` (`mutableCopy() as! UNMutableNotificationContent`) e sicuro: `mutableCopy()` su `UNNotificationContent` restituisce sempre quel tipo. Nessun `try!`, nessun `!` su input esterni. `Array(1...n)` in `RemindersView.swift:29` e sicuro perche `daysIn` e sempre >= 28.
- Concorrenza: salvataggio, azioni notifica e UI girano tutti sul thread principale; `completionHandler` viene sempre chiamato.
- CI senza trigger da PR/fork e senza interpolazioni rischiose.

## Ordine di intervento consigliato

1. Punti 4 e 5 (validazione dei numeri in import, indice CSV): poche righe, eliminano i crash.
2. Punti 1 e 2 (fogli aperti sotto il blocco, VoiceOver): chiudono il modo piu realistico per aggirare il codice.
3. Punto 3 (orologio monotono, e se si vuole Keychain e PBKDF2).
4. Punti 6, 7, 9, 12 (privacy notifiche, `#if DEBUG`, protezione file, snooze).
5. Punto 14 (job separato per la release, concurrency, SHA-256).

Nessun test eseguito su dispositivo; i punti SOSPETTO (1, 2, parte del 9) vanno verificati dopo la correzione su un iPhone reale.
