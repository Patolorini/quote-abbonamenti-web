# 07 · Revisione app iOS nativa

Revisore Swift, 9 dicembre 2026. Letti tutti i file di `ios/QuoteAbbonamenti/` (tranne `Deco.swift`, `Logo.swift` e i temi, non toccati) e i test. Nessun compilatore disponibile: correzioni minime, API iOS 17. Nessun commit.

## Bug corretti

1. **`SubEditor.swift` ~riga 150-156: crash togliendo una persona.**
   `ForEach(d.members.indices, id: \.self)` con `$d.members[i]` e `remove(at: i)`: dopo la rimozione SwiftUI rivaluta i binding del vecchio indice e va fuori range ("Index out of range").
   Correzione: `Binding` con `get`/`set` protetti da `i < d.members.count` per nome e importo, e `remove(at:)` protetto.
2. **`SubEditor.swift` ~riga 106: `MONTHS[d.renewal - 1]`.**
   Con un backup che ha `renewal` 0 o >12 l'indice esce dal range e l'app va in crash entrando nell'editor.
   Correzione: indice normalizzato con `((r - 1) % 12 + 12) % 12`.
3. **`Database.swift` ~riga 90 e 93: id doppi perdono tutto il salvataggio.**
   Con due abbonamenti (o promemoria) con lo stesso id, per esempio da un backup importato, `INSERT` fallisce sulla PRIMARY KEY, `ok` diventa false, parte `ROLLBACK`, e ogni salvataggio successivo fallisce in silenzio. Alla riapertura i dati nuovi non ci sono più.
   Correzione: `INSERT OR REPLACE` per `subs` e `reminders`. Test aggiunto: `testSQLiteSaveWithDuplicateIdsKeepsData`.
4. **`Tutorial.swift` ~riga 411: "Aggiungi il primo abbonamento" non apriva l'editor.**
   `close()` rimuove `TutorialView` dalla gerarchia e subito dopo `newSub = true` agiva su uno `@State` di una vista già sparita, quindi il `.sheet` non compariva (si cambiava solo scheda).
   Correzione: nuovo `AppStore.openNewSub`; `SubsView.onAppear` lo legge e apre `SubEditor`. Tolto lo `@State newSub` e il `.sheet` dal tutorial.
5. **`Notifications.swift` ~riga 286-300: azioni sbagliate nelle notifiche rimandate.**
   Le categorie si chiamavano `qa-cat-<indice>` e `setNotificationCategories` le sostituisce a ogni salvataggio. Una notifica "Ricordamelo domani" (che conserva `userInfo` e `categoryIdentifier`) poteva ritrovarsi con pulsanti di un'altra persona, mentre il payload pagava quella originale: il pulsante diceva "Marco ha pagato" e segnava un'altra persona.
   Correzione: identificatore di categoria derivato dai titoli delle azioni (dizionario per evitare duplicati). Stesso titolo, stesso ordine, stesso payload.
6. **`StatsView.swift` ~riga 83-90: divisione per zero** in `g.size.width * r.1 / mx` se il costo mensile massimo è 0 (backup importato con totali 0): larghezza NaN. Correzione: `mx = max(0.01, …)`.
7. **`Util.swift` riga 14: fuso orario fisso.** `cal.timeZone = .current` viene letto una sola volta. Con l'app aperta in viaggio o in cambio ora legale di fuso le date restano sul vecchio fuso. Correzione: `TimeZone.autoupdatingCurrent`.
8. **`Util.swift` `parseISO`: date senza ora** (`"2026-05-01"`, per esempio da un backup modificato a mano) davano `nil`. Per `trialEnd` e `endDate` voleva dire prova ignorata e fine promemoria ignorata. Aggiunto un terzo formatter `.withFullDate`. Test aggiunto: `testDateOnlyISOIsAccepted`.
9. **`SettingsView.swift` ~riga 61: importando un backup web senza `tutorialSeen`** il tutorial video ricompariva sopra i dati importati. Il web in quel caso imposta `tutorialSeen = subs.length > 0` (`index.html:728`). Ora lo fa anche l'import iOS.

## Controllato e corretto, nessuna modifica
- `hashPin` è identico al web (stessi passaggi e `Math.imul`, stampa esadecimale senza segno).
- Date e calendario: `D()`, fine mese, bisestili, `occurrence`/`sequence`/`belonging`, `changeText` con `(m+1)%12+1` e arrotondamenti `rappen`/`round2` sono coerenti con il web.
- SQLite: tutti gli statement sono finalizzati con `defer`; `SQLITE_TRANSIENT` corretto; transazione unica.
- Backup JSON: campi opzionali con `decodeIfPresent`; `webNoteSeen` conservato.
- Nessun `try!`, nessun force unwrap pericoloso (`as!` di `mutableCopy` è sicuro).
- Limite notifiche: 60 pianificate più eventuali "domani" restano sotto 64.

## Sospetti non corretti
- **Contatore tentativi PIN solo in memoria** (`Lock.swift`, `fails`/`waitUntil`): chiudere e riaprire l'app azzera il blocco dei 30 secondi. Un PIN di 4 cifre si può forzare. Servirebbe salvarlo (Keychain/UserDefaults): cambio più ampio, lasciato.
- **Schermata di blocco assente nello snapshot dell'app switcher**: il blocco parte solo con `.background`; in `.inactive` il contenuto è visibile nell'anteprima. Servirebbe una copertura di privacy: scelta di design.
- **Blocco "Face ID" senza codice del telefono né PIN** (`Lock.swift`): se il dispositivo perde il codice, `evaluatePolicy` fallisce sempre e l'utente resta fuori. Il web in questo caso passa a "nessuno" (`index.html:1887`).
- `Member`, `PriceChange`, `Payment` si decodificano in modo rigido: un solo campo mancante o `null` (per esempio `share`) fa scartare in silenzio tutto l'array `members` dell'abbonamento (`c.v` ignora l'errore). Il web non produce questi casi.
- Nomi persona duplicati nello stesso abbonamento (non bloccati in import) danno `Item.id` doppi in `ForEach` e una sola chiave di pagamento.
- `AmountField`: con tastiera aperta, "Dividi in parti uguali" cambia il valore ma il testo si aggiorna solo all'uscita dal campo.
- Tap sulla notifica (azione predefinita) apre "Questo mese" ma non il mese della notifica.
- `Row(last: !(d.renewalAlert || trial) && trial)` in `SubEditor` è sempre `false` (solo estetico).
- `arrearsBefore` richiama `peopleFor` fino a 60 volte a ogni disegno di "Questo mese": costoso con molti abbonamenti.

## Rischi di compilazione (nessun compilatore qui)
- `Binding<String>(get:set:)` e `Binding<Double>(get:set:)` in `SubEditor` con closure su `@State` `d`: tipi espliciti, dovrebbe compilare.
- `Notifications.swift`: `cats` ora è `[String: UNNotificationCategory]`, passato come `Set(cats.values)`.
- `Tutorial.swift`: rimosso `newSub`; `grep` conferma nessun altro uso nel file.
- `Util.swift`: `isoDay` è `private let` a livello di file, come gli altri formatter.
- `LogicTests.swift`: due test nuovi in coda, quelli esistenti non sono stati toccati.
