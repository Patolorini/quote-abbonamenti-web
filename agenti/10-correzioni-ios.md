# 10 - Correzioni iOS applicate (da 09-advisor-sicurezza.md, sezione 5)

Nessun commit/push. Nessun compilatore: da verificare in CI. Percorsi relativi a `ios/`. Backup JSON e PIN (`hashPin`) non toccati.

| Punto | Cosa | File:riga |
|---|---|---|
| I-1 CSV chiavi strane | `omittingEmptySubsequences: false`, `names[parts.first ?? ""]` | QuoteAbbonamenti/Logic.swift (`paymentsCSV`) |
| I-2 Interi fuori intervallo | nuovo `KeyedDecodingContainer.vi(_:_:_:)`; usato in Sub (cycle, renewal, billingDay, alertDays, notice), Reminder (day,h,m,onceY,onceM,endCount), Settings (fu, lockDelay) | Model.swift |
| I-3 Telefono | nuovo `intlDigits` (gestisce `(0)`, minimo 8 cifre, senza prefisso e senza 0 iniziale restituisce "" salvo >= 11 cifre); SMS usa `intlDigits(phone).isEmpty` | Util.swift (fine file), MonthView.swift:176 |
| I-4 Rinomina | `AppData.followRename` in Logic.swift; `@State origKeys` in SubEditor (init, rimuovi/aggiungi persona, `save()`) | Logic.swift (inizio `extension AppData`), SubEditor.swift |
| I-5 Fogli/blocco/VoiceOver | `store.privacy`, `store.lockEpoch` in Store.swift; App.swift: `.accessibilityHidden(lock.visible \|\| store.privacy)` sul VStack, `.accessibilityAddTraits(.isModal)` su LockScreen, `PrivacyCovered` + `.privacyCovered()`; applicato a tutti i fogli (SubsView x2, MonthView, RemindersView x2, SettingsView SetPinSheet/VerifyPinSheet); `.onChange(of: store.lockEpoch)` che chiude i fogli in SubsView, MonthView, RemindersView, SettingsView | App.swift, Store.swift, *View.swift |
| I-6 `-demo` solo Debug | blocco demo tra `#if DEBUG`/`#endif`; `project.yml`: `configs: Debug: SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG` (sotto `settings:` della radice) | App.swift (.onAppear), project.yml |

Test aggiunti in fondo a QuoteAbbonamentiTests/LogicTests.swift (i test esistenti non sono modificati): `testCsvWithOddKeys`, `testDecodeOutOfRangeNumbers`, `testPhoneNumbersEdgeCases` (invece di modificare `testPhoneNumbers`), `testRenameFollowsPayments`.

## Rischi di compilazione / note
- `intlDigits`: uso `String(String.UnicodeScalarView(...filter...))` con closure tipizzata; rischio basso. Il test esistente `testPhoneNumbers` (11 cifre "41791234567") resta verde grazie a `d.count >= 11`.
- `SubEditor.init`: `_origKeys = State(initialValue: draft.members.map { (m: Member) -> String in sub == nil ? "" : personKey(m.name) })` cattura il parametro `sub`, non `self`.
- `PrivacyCovered` richiede `AppStore` nell'environment: `.privacyCovered()` e' messo PRIMA di `.environment(store)` (come da advisor), quindi lo riceve.
- project.yml: la sezione `configs` e' nuova; XcodeGen la accetta sotto `settings:`. Se la CI rigenera il progetto e fallisce, rimuovere quelle 3 righe (Xcode definisce gia' DEBUG in Debug).
- Il demo non esiste piu' in Release: la CI delle foto usa `-configuration Debug` (verificato in .github/workflows/ios.yml), quindi continua a funzionare.
- `@State private var origKeys: [String]` senza valore predefinito: inizializzato nell'init.
- Prove su iPhone (I-5 a-e) non automatizzabili: vedi sezione 5 del documento 09.
