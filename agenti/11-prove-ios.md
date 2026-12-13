# 11 - Collaudo statico app iPhone (iOS)

Branch `prove-3.6`. Revisione solo statica (container Linux: niente compilatore Swift, niente simulatore). Nessun file in `ios/QuoteAbbonamenti/` è stato toccato, nessun commit. Percorsi relativi a `ios/QuoteAbbonamenti/`.
Tutto ciò che non ho potuto confermare con certezza è marcato **da verificare**.

Nuovo file di test: `ios/QuoteAbbonamentiTests/AuditTests.swift` (classe `AuditTests`). I test sui bug noti usano `knownBug(...)` = `XCTExpectFailure` non rigoroso: la CI resta verde adesso e, quando il bug viene corretto, il test passa da solo. Per vedere i bug in rosso: `private let strict = true` in cima al file.

---

## 1. Compatibilità del backup con il web (`sanitize()` / export)

Confronto campo per campo (web `index.html` righe ~728-790 e ~1890-1925, iOS `Model.swift`).

| Campo | Web | iPhone | Esito |
|---|---|---|---|
| `v` | deve essere 1 | letto, l'import controlla `j.v == 1` (SettingsView.swift:54) | ok |
| `subs` | array obbligatorio, elementi non-oggetto scartati | obbligatorio; UN elemento rotto fa fallire tutto | vedi A1 |
| sub `id` | se manca: `uid()` | obbligatorio (Model.swift:39) | **A1** |
| sub `cat` | se non in CATS: "altro" | qualsiasi stringa | A6 (bassa) |
| sub `cycle` | [1,3,6,12] altrimenti 1 | uguale | ok |
| sub `renewal`, `billingDay`, `alertDays`, `notice` | non limitati | limitati a 1-12 / 0-31 / 0-365 | ok (più rigido, non perde dati validi) |
| sub `createdAt` | se manca/non valido: inizio mese corrente | se manca/non valido: **1970** (Model.swift:49) | **A3** |
| sub `members[]` | `name` String, `share` `+x.share \|\| 0` | `Member` strict: una persona malformata azzera TUTTA la lista | **A2** |
| `history[]` | `total`, `members` coerciti | `PriceChange` strict, stessa cosa | A2 |
| `payments` | mese `^\d{4}-\d{2}$`, chiave con `\|`, `on` di default | `[String:[String:Payment]]` strict: un solo pagamento senza `on` o con `amount` null azzera TUTTI i pagamenti (Model.swift:171) | **A2** |
| `reminders[].start` | non valido: ora | non valido: 1970 (Model.swift:86 + Logic.swift:53, tetto 240 mesi) | **A3** |
| reminder `day,h,m,onceY,onceM,endCount` | clamp / default | clamp / default | ok |
| `contacts` | solo stringhe | solo stringhe (altrimenti l'intera mappa va a `[:]`) | ok |
| `settings.theme` | 7 temi + 6 vecchi migrati | uguali (verificato tabella per tabella, stessi colori/sfondi) | ok |
| `settings.accent` | `^#[0-9a-f]{6}$` altrimenti default | qualsiasi stringa | A5 (bassa) |
| `settings.back` | tinta/neutro/caldo | qualsiasi stringa (cade nel `default` = tinta) | A5 |
| `settings.fu` | [0,3,5,7,14] altrimenti 5 | uguale | ok |
| `settings.lockDelay` | [0,60,300] | 0...3600 | irrilevante (il blocco non si esporta/importa) |
| `settings.mode` | chiaro/scuro (migrateTheme), `"sistema"` -> segue il telefono | `"sistema"` -> "chiaro" | bassa (il web non esporta mai "sistema") |
| chiavi di blocco | `withoutLock` le CANCELLA; l'import tiene quelle del telefono | `withoutLock` le AZZERA (`lock:false, lockMode:"nessuno", pinHash:""...`); l'import fa `keepLock` | ok, il web le sovrascrive con `lockOnly` |
| date | `toISOString()` = `...T..:..:...mmmZ` | stesso formato in uscita; in ingresso ms / senza ms / offset / solo data | vedi A7 |
| campi extra (`p` nei pagamenti, chiavi sconosciute) | `...p` li conserva | scartati | accettabile, non rompe il web |

Esempi concreti costruiti (nei test):
1. Backup web completo con emoji, storico prezzi, `trialEnd`, promemoria con `endDate`, tema "sakura": importato e riesportato su iPhone dà abbonamenti, pagamenti, promemoria e contatti identici (confronto NSDictionary) -> `testWebFullBackupRoundTripsIdentically`. **Passa (atteso)**.
2. `{"subs":[{"name":"X"}]}` (senza id): il web lo importa, l'iPhone risponde "Questo file non è un backup" -> `testSubWithoutIdIsImportedLikeWeb`.
3. `members:[{"name":"A","share":"5.75"},{"name":"B"}]`: il web mantiene A=5.75 e B=0, l'iPhone mantiene zero persone -> `testMembersWithLooseTypesKeptLikeWeb`.
4. File iPhone -> web: formato date, chiavi con `|`, mesi `YYYY-MM`, accent `#rrggbb`, tutti i campi presenti -> `testIPhoneExportMatchesWebExpectations`. **Passa (atteso)**.

---

## 2. Bug trovati

### ALTA

Nessun crash certo né bypass del blocco "a schermo" trovato. Le cose più gravi sono perdite di dati silenziose (A1, A2) e dati sensibili sulla schermata di blocco (B1).

### MEDIA

**A1. Un abbonamento senza `id` (o un elemento non decodificabile) fa fallire l'intero import** - `Model.swift:39` (`try c.decode(String.self, forKey: .id)`) + `Model.swift:170` (`try c.decode([Sub].self, ...)`).
Il web accetta (`if (!s.id) s.id = uid()`) e scarta solo gli elementi non oggetto. L'utente vede "Questo file non è un backup" (SettingsView.swift:54) anche se il file è valido per il web.
Fix: `id = c.v(.id, uid())` (e quando manca assegnarne uno), decodificare `subs` elemento per elemento con un wrapper `Lossy<Sub>` che salta i rotti.
Test: `testSubWithoutIdIsImportedLikeWeb` (knownBug).

**A2. Un solo dato malformato cancella un'intera sezione** - `Model.swift:47` (`members`), `:48` (`history`), `:171` (`payments`), `Model.swift:6-9`, `:91-94` (struct strict `Member`, `PriceChange`, `Payment`).
`c.v()` usa `try?` sull'intero array/dizionario: una persona senza `share`, una quota come stringa, un pagamento senza `on` o con `amount:null` (JSON.stringify di NaN) -> la lista dei partecipanti di quell'abbonamento, lo storico prezzi o **tutti i pagamenti di tutti i mesi** diventano vuoti, senza avviso. L'alert di import mostra "0 pagamenti" ma non spiega perché. Il web in questi casi coerce (`+x.share || 0`, `on` di default).
Fix: decoder tolleranti: `Member.init(from:)` con `name` default "" e `share` via `v(.share, 0.0)` (accettando anche stringhe numeriche), `Payment` con `on` default (1° del mese alle 9) e `amount` default 0, e array/dizionari decodificati con un wrapper che salta solo gli elementi rotti. Validare chiavi pagamenti come il web (mese `^\d{4}-\d{2}$`, chiave con `|`).
Test: `testMembersWithLooseTypesKeptLikeWeb`, `testOneBadPaymentDoesNotWipeAllPayments` (knownBug).

**A3. `createdAt`/`start` mancanti o non validi diventano il 1970** - `Model.swift:49` (il default è esplicitamente `Date(timeIntervalSince1970: 0)`), `Model.swift:86` (`start` non valido -> `dateOf()` -> 1970, Util `dateOf`).
Effetti: (a) l'abbonamento "esiste" dal 1970, quindi `arrearsBefore` (Logic.swift:160) inventa fino a 5 anni di quote arretrate non pagate per ogni persona (dai primi 60 mesi); (b) un promemoria con `start` non valido non suona mai: `sequence()` (Logic.swift:53) genera al massimo 240 mesi dal 1970 (fino al 1990). Il web sostituisce con "inizio mese corrente" / "ora".
Fix: nel decoder, se la data non si legge (`parseISO == nil`) usare `isoString(D(now().y, now().mo, 1))` per `createdAt` e `isoString(Date())` per `start` (come sanitize).
Test: `testMissingCreatedAtDoesNotCreateFiveYearsOfArrears`, `testInvalidReminderStartStillFires` (knownBug).

**B1. Le notifiche mostrano nomi e importi sulla schermata di blocco del telefono** - `Notifications.swift:111-112`, `Logic.swift:205`, `Notifications.swift:59-60`.
Titolo "Da incassare: CHF 54.30", corpo "Marco: CHF 10.45 (Netflix)...". Chi ha il blocco dell'app attivo (Face ID/codice) si aspetta che i dati non siano visibili senza sblocco. Le azioni "… ha pagato" hanno già `.authenticationRequired` (bene), ma il testo no.
Fix: se `settings.lockMode != "nessuno"`, usare un testo generico ("Quote Abbonamenti: promemoria incasso") e mettere nel `UNNotificationCategory` l'opzione `.hiddenPreviewsShowTitle` / `hiddenPreviewsBodyPlaceholder`; oppure un interruttore "Mostra importi nelle notifiche".
Test: non automatizzabile in modo sensato (decisione di prodotto). `testNotificationActionsRankedByAmount` e `testScheduleIsSortedFutureAndCapped` fotografano il comportamento attuale.

**B2. Il codice a 4 cifre e la sua impronta stanno nel database non cifrato** - `Model.swift:107-109`, `Database.swift:99` (impostazioni come JSON in SQLite), `Logic.swift:233-245` (`hashPin`).
L'impronta è compatibile col web (richiesto) ma debolissima (hash non crittografico, 10 000 combinazioni, tutte provabili offline in secondi). Il file `quote.sqlite` viene incluso nei backup di iTunes/iCloud del telefono. Il blocco è solo della UI: chi legge il file ha comunque tutti i dati. Il rallentamento dei tentativi (Lock.swift:16-28) è in `UserDefaults`.
Fix: spostare `pinHash/pinSalt` nel Keychain (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`); proteggere il file (vedi B3); per il PIN usare su iPhone un'impronta diversa e locale (il web non vede mai il PIN, non è nel backup). Se si vuole mantenere l'hash del web, almeno non salvarlo in chiaro nel DB.
Test: `testPinHashDependsOnSaltAndPin`, `testWrongPinThenLockoutSurvivesRelaunch` (regressioni).

**B3. Nessuna protezione esplicita dei file e nessuna esclusione dal backup** - `Database.swift:29-34` (`defaultURL`), nessun `FileProtectionType` / `isExcludedFromBackup` nel progetto (grep).
Vale il default di iOS (protezione "fino al primo sblocco") per `quote.sqlite`, `-wal`, `-shm`. Per dati finanziari/contatti meglio `.complete` (o `completeUnlessOpen`) sulla cartella e valutare l'esclusione dal backup iCloud (dati e PIN finirebbero su iCloud del telefono).
Fix: dopo `createDirectory`: `try? FileManager.default.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: dir.path)` e `var v = URLResourceValues(); v.isExcludedFromBackup = true`. **da verificare**: con `.complete` il DB non è leggibile con telefono bloccato (le notifiche programmate non ne hanno bisogno: sono già calcolate; l'azione "ha pagato" richiede sblocco, quindi è coerente).

### BASSA

**C1. `Database.save` non controlla `BEGIN` e `COMMIT`; salta in silenzio gli elementi non codificabili** - `Database.swift:87-103`.
(a) `exec("BEGIN IMMEDIATE;")` ignora l'esito: se fallisce (database occupato), i `DELETE` partono in autocommit e un fallimento successivo fa `ROLLBACK` senza transazione -> tabelle vuote. (b) `if let j = try? enc.encode(s)`: se un abbonamento non si codifica (`total = .infinity`, ottenibile con `parseAmount("1e307")` + `round2` in SubEditor.swift save) viene saltato ma `ok` resta true -> `COMMIT` dopo il `DELETE`: abbonamento perso al prossimo avvio. (c) un `COMMIT` fallito (SQLITE_BUSY) lascia la transazione aperta.
Fix: `guard exec("BEGIN IMMEDIATE") else { return }`; `ok = ok && ...` anche quando l'encode fallisce; `sqlite3_busy_timeout(db, 3000)`; controllare il risultato di COMMIT; limitare `parseAmount` a un massimo (es. 10 000 000).
Test: `testSQLiteDoesNotSilentlyDropSubWithNonFiniteNumber`, `testParseAmountRejectsAbsurdValues` (knownBug); `testSQLiteSecondSaveReplacesInsteadOfAccumulating`, `testSQLiteKeepsOrderUnicodeAndSettings` (regressioni, passano).

**C2. `parseAmount` non capisce i separatori delle migliaia** - `Util.swift:54-58`.
Il web (index.html:449) gestisce "1.234,50" e "1,234.50"; qui `Double("1.234.50")` è nil -> 0 senza avviso. Anche `0x10` -> 16 (Double accetta esadecimali). La tastiera `.decimalPad` riduce il rischio (niente apostrofi/spazi, ma accetta `.` e `,` insieme).
Fix: stessa regola del web: se ci sono entrambi i separatori, l'ultimo è il decimale.
Test: `testParseAmountThousandsLikeWeb`, `testParseAmountRejectsAbsurdValues` (knownBug), `testParseAmountBasics` (passa).

**C3. Rate: l'ultima rata può essere negativa con quote annuali molto piccole** - `Logic.swift:21`.
`rappen(share/12)` arrotonda per eccesso; con share 1.00/12: 11 rate da 0.10 = 1.10 -> ultima = -0.10 (stessa logica del web, quindi coerente ma sbagliata). Con quote >= ~2 CHF non succede.
Fix: `max(0, ...)` oppure distribuire l'errore sulle rate.
Test: `testRateNeverNegativeForSmallShares` (knownBug). Invariante positiva `testRateSumEqualsShareOverCycle` passa.

**C4. `personKey` non coincide con `trim().toLowerCase()` di JS** - `Util.swift:53`.
`.whitespaces` non include a capo né BOM (U+FEFF), JS `trim()` sì: la stessa persona può avere due chiavi diverse web/iPhone (pagamenti e contatti non si agganciano). Raro. Anche: **da verificare** `NBSP` e `lowercased()` per lettere come "İ" (JS e Swift differiscono).
Fix: `.whitespacesAndNewlines` + rimuovere U+FEFF.
Test: `testPersonKeyMatchesWebTrimLowercase` (knownBug).

**C5. Due persone con la stessa chiave nello stesso abbonamento (backup importato)** - `Logic.swift:107` (`Item.id = "\(sub.id)|\(y)-\(m)"`).
L'editor impedisce i doppioni (SubEditor.swift:52) ma l'import no: gli `id` delle righe sono duplicati (ForEach con id uguali, "segna pagato" su una righe segna entrambe, chiave pagamento unica).
Fix: dedup in decodifica o `id` con indice del partecipante.
Test: `testDuplicateMemberNamesGiveUniqueItemIds` (knownBug).

**C6. Colore accento non validato** - `Model.swift:120`, `Theme.swift:54-58`.
`rgb()` non valida: `"rosso"` -> nero, `"#fff"` -> `#000FFF`. Non crasha. Riesportato, il web lo resetta. Idem `back`.
Fix: regex `^#[0-9A-Fa-f]{6}$` e lista BACKS in `Settings.init(from:)`.
Test: `testAccentAndBackValidatedLikeWeb` (knownBug).

**C7. Categoria sconosciuta non riportata ad "altro"** - `Model.swift:41`. Il rendering è già sicuro (`CATS[cat] != nil ? cat : "altro"`, Components.swift:113; ma **SubEditor.swift:139 `CATS[c]!`** usa le chiavi di `CAT_ORDER`, quindi sicuro). Solo coerenza col web.
Test: `testUnknownCategoryFallsBackToAltro` (knownBug).

**C8. Formati data meno tolleranti del `new Date()` di JS** - `Util.swift:57-62` (`parseISO`).
Letti: `...Z` con/senza millisecondi, offset `+02:00`, solo data. Non letti (data -> 1970): senza fuso (`2026-06-01T09:30`), frazioni di secondo con 6+ cifre (Java `Instant.now().toString()` di una futura versione Android) - **da verificare** il secondo caso: `ISO8601DateFormatter` potrebbe accettarlo. `isoDay` legge "solo data" come mezzanotte locale, il web (`new Date("2026-05-01")`) come mezzanotte UTC: stesso giorno in Svizzera, può differire fuori dall'Europa.
Fix: fallback con `DateFormatter` (`yyyy-MM-dd'T'HH:mm[:ss]`) e normalizzare le frazioni.
Test: `testISOFormatsFromOtherPlatforms` (le parti ok passano, le altre knownBug).

**C9. Blocco: il rientro usa l'orologio di sistema** - `Lock.swift:69` (`Date().timeIntervalSince(a) >= lockDelay`).
Se l'ora del telefono torna indietro mentre l'app è in secondo piano (cambio manuale, correzione rete), `timeIntervalSince` è negativo e con "Subito" (delay 0) il blocco **non** compare. Richiede toccare l'ora (serve il telefono sbloccato); impatto basso.
Fix: usare `ProcessInfo.processInfo.systemUptime` (monotonico) al posto di `Date()`.
Test: non facile senza AppStore; **da verificare** sul dispositivo.

**C10. Azione "ha pagato" dalla notifica scrive anche per abbonamenti eliminati; stesso saldo del momento della programmazione** - `Notifications.swift:147-157`.
Se l'abbonamento è stato cancellato dopo che la notifica era stata programmata (il `reschedule` lo rimuove, ma una notifica già consegnata resta nel centro notifiche), il tocco crea un pagamento orfano (nel CSV "(eliminato)"). L'azione non richiede lo sblocco **dell'app** (solo del telefono: `.authenticationRequired`), quindi modifica i dati senza Face ID dell'app. Basso.
Fix: ignorare gli `s` non presenti in `store.data.subs`.

**C11. Promemoria `reschedule` in concorrenza** - `Notifications.swift:102-131`.
`getPendingNotificationRequests` è asincrono: due `reschedule` ravvicinati (debounce di `scheduleSave` + `saveNow` al passaggio in background) possono incrociarsi: entrambe rimuovono gli id `qa-*` pendenti e poi aggiungono; se il secondo piano è più corto del primo, restano notifiche `qa-N` vecchie. **da verificare** (dipende dall'ordine di esecuzione sul thread di UNUserNotificationCenter, che di norma serializza). Fix: coda seriale o rimuovere gli id `qa-0...qa-63` senza passare dal `getPending`.

**C12. Testo promemoria "Da incassare" anche quando hanno già pagato tutti** - `Logic.swift:191-206`.
`notificationText` non filtra `paid == nil` (a differenza di `notifActions` e dei solleciti). Il web fa lo stesso (index.html:950). Un promemoria già programmato mostra "Da incassare: CHF X" con tutti pagati finché non si ripianifica. **da verificare** se è voluto (è un promemoria periodico).

**C13. Limiti vari** (descrittivi, nessun test): `sequence()` genera al massimo 240 mesi dalla data d'inizio (Logic.swift:53): un promemoria avviato più di 20 anni fa non suona più (identico al web). Il salvataggio gira sul thread principale (Store.swift:41, DB piccolo, ok). `AppStore.scheduleSave` ha 250 ms di ritardo: se il sistema chiude l'app in quella finestra senza passare da `.background` si perde l'ultima modifica (Store.swift:36-44; `saveNow()` solo su `.background`, App.swift). `alertDays == 0` (backup esterno): il web usa 3 (`|| 3`), qui 0 giorni (Logic.swift:36 `max(0, before)`); l'editor consente 1...30 quindi non succede da app.

### Verificato e senza problemi

- WhatsApp/SMS (`MonthView.swift:176-177, 319`): il numero passa da `intlDigits` (solo cifre, nessuna iniezione di `&body=`, `#`, `?`), il testo è percent-encoded con `.alphanumerics`. `LSApplicationQueriesSchemes` incluso (non strettamente necessario). `sms:+41...&body=` è la forma accettata da iOS. Test `testPhoneDigitsNeverContainInjection`.
- Esportazione CSV: neutralizza `= + - @ \t \r` (Logic.swift:211) come il web. Test `testCsvNeutralisesFormulasAndKeepsFormat`.
- Interi fuori intervallo (Int.max): gestiti con `vi`. Date: `D()` (Util.swift:18) riproduce `new Date(y,m,d)` anche con mesi/giorni negativi e fine mese/bisestile; `daysBetween` usa giorni di calendario (sicuro col cambio d'ora). Test: `testDateConstructorOverflowLikeJavaScript`, `testDSTGapKeepsTheDay`.
- Import: tiene il blocco del telefono (`keepLock`, SettingsView.swift:61) anche con un backup vecchio con `lock:true`. Test `testExportOmitsLockAndImportKeepsPhoneLock`.
- Nessun `try!`, un solo `as!` (Notifications.swift:142, `mutableCopy` di una notifica: sicuro), `!` su `CATS[c]!` (sicuro) e `THEMES[id]!` (id da `THEME_ORDER`, sicuro) e `THEMES["predefinito"]!`.

---

## 3. Test aggiunti (`ios/QuoteAbbonamentiTests/AuditTests.swift`)

Passano (regressioni / compatibilità), da una macOS:
- `testWebFullBackupRoundTripsIdentically`: backup web completo -> decode -> encode: subs/payments/reminders/contacts identici e impostazioni conservate.
- `testWebNullsDecodeAsNil`: `trialEnd`, `endDate`, `label`, `lastBackup`, `lockMode` a null.
- `testEveryWebThemeIsKnown`, `testLegacyThemesMigrateLikeWeb`: 7 temi del web riconosciuti; i 6 vecchi migrano a "predefinito" con stesso accento/sfondo (notte -> scuro); tema sconosciuto/`__proto__` -> predefinito.
- `testFollowUpDaysLikeWeb`: `fu` ammesso solo 0/3/5/7/14.
- `testExportOmitsLockAndImportKeepsPhoneLock`: nessun segreto nel backup; backup vecchio con blocco non attiva il blocco sul telefono; il blocco del telefono sopravvive.
- `testIPhoneExportMatchesWebExpectations`: formato date ISO con ms, chiavi `|`, mesi `YYYY-MM`, accent hex, tutti i campi richiesti.
- `testBackupWithoutSubsOrWrongVersionIsNotAccepted`: manca `subs` -> errore; `v:2` decodificato ma bloccato dall'import; chiavi sconosciute ignorate.
- `testRangeBoundariesAcceptedByWebAreAcceptedHere`: estremi validi accettati, fuori intervallo -> default.
- `testISOFormatsFromOtherPlatforms` (parte non knownBug): `Z` senza ms, offset `+02:00`, round-trip.
- `testParseAmountBasics`, `testCHFRounding`, `testRateSumEqualsShareOverCycle` (somma rate = quota su un ciclo, tutte le combinazioni cicli 3/6/12 e rinnovi 1/5/12, anche "unica").
- `testChargeDateAtMonthEndAndLeapYear`, `testCancelAndAlertDatesCrossMonthAndYear`, `testReminderMonthEndLeapAndWeekendAcrossYear` (31 dic 2028 domenica -> 1 gen 2029 ma appartenente a dicembre), `testDSTGapKeepsTheDay`, `testDateConstructorOverflowLikeJavaScript`, `testEndedReminders`.
- `testPhoneDigitsNeverContainInjection`, `testPersonKeyMatchesWebTrimLowercase` (parte passante).
- `testNotificationActionsRankedByAmount`, `testMessageForContainsTotalsAndNoCrashOnEmptyNames`, `testScheduleIsSortedFutureAndCapped` (tetto 60, ordinate, tutte nel futuro), `testRenewalNotificationIsPlannedWithPrice`, `testTrialNotificationUsesAlertDays`.
- `testCsvNeutralisesFormulasAndKeepsFormat`.
- `testSQLiteSecondSaveReplacesInsteadOfAccumulating`, `testSQLiteKeepsOrderUnicodeAndSettings`.
- `testLockModeFallbacks`, `testWrongPinThenLockoutSurvivesRelaunch`, `testCorrectPinResetsCounter`, `testPinHashDependsOnSaltAndPin` (i test del blocco azzerano `pinFails`/`pinWaitUntil` in `setUp`/`tearDown`).

Falliscono "in modo atteso" finché il bug non è corretto (`knownBug`, non rigoroso): A1, A2 (due test), A3 (due test), C1, C2 (due), C3, C4, C5, C6, C7, C8 (due blocchi in `testISOFormatsFromOtherPlatforms`).

## 4. Rischi di compilazione / note per la CI

- Non ho potuto compilare. Usati solo tipi esistenti: `Sub(id:name:)`, `Member(name:share:)`, `Payment(on:amount:)`, `Reminder()`, `Person(key:name:)`, `Database(url:)`, `LockModel()`, `Settings()`, `hashPin`, `buildSchedule`, `notifActions`.
- `XCTExpectFailure(_:options:failingBlock:)` con `XCTExpectedFailure.Options().isStrict = false`: API di Xcode 12.5+, nel simulatore iOS 17 c'è. **da verificare** che compili con la sintassi `Options()` (in alternativa: `XCTExpectFailure(why, strict: false, failingBlock:)`).
- Le stringhe JSON con `"#` dentro usano la sintassi `##"..."##`.
- Il test `testScheduleIsSortedFutureAndCapped` dipende da `now()`, ma è costruito per essere vero in qualsiasi giorno (28 promemoria x 3 mesi > 60).
- I test del blocco usano `UserDefaults.standard` dell'host app: azzerati in `setUp`/`tearDown`.
- `testRenewalNotificationIsPlannedWithPrice` assume che in ogni giorno ci sia almeno un avviso di rinnovo nel futuro (vero: `nextCharge` è calcolato su 2 addebiti).

## 5. Ordine di priorità consigliato

1. A2 + A1 + A3 (import tollerante come `sanitize()`): sono le uniche differenze reali web/iPhone che fanno perdere dati in silenzio.
2. B1 (testo notifiche con blocco attivo) e B2/B3 (PIN e DB).
3. C1 (robustezza `save`), C2, C3, C6, resto.
