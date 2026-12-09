# 06 · App iOS nativa (giro 1)

Autore: sviluppatore (livello 2), 9 dicembre 2026. Ho portato nell'app SwiftUI (`ios/QuoteAbbonamenti/`) le 12 decisioni di `03-decisioni.md`, seguendo come sono state fatte sul web (`04-sviluppo.md`, comprese le correzioni finali approvate in `05-collaudo.md`).
Non ho toccato temi (`THEMES`, `ACCENTS`), intro, lock, tutorial, logo e `Deco.swift`. Non ho modificato `chf()`, i messaggi WhatsApp/SMS/Copia, la logica dei pagamenti e gli `accessibilityLabel` delle spunte.

## Formato dei dati
Il formato non cambia. C'è un solo campo nuovo, `Settings.webNoteSeen: Bool?`, opzionale, con default `nil`, letto con `decodeIfPresent`.
- iPhone non lo usa, perché il banner è solo web.
- Lo conservo così com'è: un backup web importato e poi riesportato da iPhone non lo perde.
- Se vale `nil` non viene scritto nel JSON, perché l'`Encodable` sintetizzato usa `encodeIfPresent`.

I numeri di telefono restano in `contacts[personKey]`, come prima.

## Le 12 decisioni

1. **Tipografia.**
   - In `Components.swift` c'è il nuovo `enum FS`, con questi valori:

     | Nome | Valore |
     |---|---|
     | `title` | 27 |
     | `hero` | 32 |
     | `body` | 17 |
     | `sub` | 13 |
     | `min` | 11.5 |

   - Dove si usano:
     - `TopBar` usa `FS.title`;
     - `SecHead` non è più in maiuscolo, non ha kerning ed è `.semibold` a 13;
     - `SecFoot` e `Badge` usano rispettivamente `FS.sub` e `FS.min`.
   - Etichetta della scheda attiva nella tab bar (`App.swift`): `.semibold`. Dimensioni e icone non cambiano.
   - I titoli delle righe in Abbonamenti e in Promemoria sono `.semibold`.
2. **Spaziature.**
   - `SecHead`: 24 sopra e 8 sotto.
   - `Row`: 12 in verticale e `minHeight` 48.
   - `Card`: raggio 14.
   - Lo spazio tra le schede resta 6.
3. **Colore = stato.**
   - `ink2` chiaro passa a `#636F6C`, lo scuro resta `#8D8D93` (`Theme.swift`).
   - Tolti il verde da "Incassato" e da "Pagato il…" e l'arancione da "Mancante" (card nuova).
   - I weekend del calendario erano già in `ink2`.
4. **Traccia.**
   - Nuovo `Palette.track` = `mix(accent, cell, 0.35)`.
   - Si usa nella barra della card di Questo mese e per "Mancante" nel grafico delle Statistiche (`chartForegroundStyleScale`).
5. **Decorazioni e "Oggi".**
   - `Palette.cell` con decorazioni è ora all'opacità **0.92** (prima 0.86).
   - "Oggi" compare solo se il mese mostrato non è quello corrente. Le frecce restano.
   - **Non fatto:** l'opacità del ramo Sakura (0.5 → 0.42) è in `Deco.swift`, che non dovevo toccare. È una sola riga: `drawBranch`, `g.opacity = 0.5`. Se il direttore approva, si cambia in 0.42.
6. **Card riassunto** (`MonthView.summary`).
   - Testi:
     - `Da incassare a {mese}`;
     - la cifra grande con total − paid;
     - una barra da 4 pt (`track` + `ok`);
     - `Incassati X su Y`;
     - la riga in `late` con `n persone in ritardo` / `1 persona in ritardo` e ` · CHF y dai mesi passati`.
   - Mese futuro: la riga di ritardo non c'è mai.
   - Tutti in pari: il mese, poi `✓ Tutti in pari` (18 pt `.semibold`, `ok`), poi `Incassati X`, senza barra.
   - Totale 0 e nessun arretrato: resta solo il SecFoot "Questo mese nessuno deve pagare niente.".
7. **Persona.**
   - Intestazione: nome in `fg` `.semibold` (`SecHead(strong: true)`). A destra, uno di questi:
     - `N mesi arretrati · CHF` in `late`;
     - `in ritardo di N giorni · CHF`, testo intero, in `late`;
     - `entro 3 gen · CHF` in `ink2`;
     - `Pagato` in `ink2`.
   - Righe: al massimo una riga secondaria, in quest'ordine di priorità:
     1. nuovo prezzo, in `warn` `.semibold`, mai troncato;
     2. `entro 18 dic` / `scaduto il 3 dic · N g di ritardo`, troncata su 1 riga e mostrata solo se è diversa dall'intestazione;
     3. `rata di CHF x all'anno` / `rinnovo: quota intera`, che va a capo (correzione 3 del collaudo).
   - Righe pagate: niente barrato, nome e importo in `ink2`, nessuna riga "Pagato il". La data va in `accessibilityHint`, l'`accessibilityLabel` resta `"{nome} pagato"`.
   - Arretrati (`pastBlock`):
     - testo in `fg`, importo in `late` `.semibold`, freccia in `ink2`;
     - le righe aperte rientrano di 28 pt e hanno `N g di ritardo` in `late`;
     - alla spunta ho aggiunto `accessibilityLabel` `"{nome} di {mese} pagato"`, come sul web.
   - La logica di `expanded` non cambia.
8. **Persone in pari compresse.**
   - `SettledSnapshot` è una classe semplice dentro `@State`, con chiave = mese.
   - Si ricalcola solo quando cambia il mese. Cambiando scheda `MonthView` viene ricreata e lo `@State` riparte.
   - Una spunta non sposta nessuno.
   - In fondo ci sono `In pari` e una riga per persona: nome `ink2`, `✓` `ok`, importo `ink2`, `›` che ruota.
   - Toccando la riga si apre (`expandedPaid`, solo in memoria) e compaiono le righe pagate. L'ordine resta alfabetico.
9. **Azioni e numero.**
   - Nuovo `ActPill` al posto di `ActButton`, che è stato tolto:
     - capsula alta 34, padding orizzontale 14;
     - testo 13 `.semibold` in `Palette.actText` = `mix(accent, fg, 0.6)`, come la correzione 1 del collaudo;
     - pillole allineate a sinistra.
   - Il testo resta esattamente `WhatsApp` / `SMS` / `Copia`.
   - "Segna tutto pagato" resta una riga. Con arretrati diventa `Segna tutto pagato · CHF x`.
   - La riga "Numero" compare solo se la persona deve e non ha un numero. Il placeholder è `Aggiungi numero`.
   - Nuovo `PhoneField` (in `MonthView.swift`):
     - salva quando si esce dal campo, con il pulsante "Salva" che compare durante la scrittura, oppure quando il campo scompare;
     - non salva più a ogni cifra, altrimenti la riga sparirebbe alla prima cifra;
     - toast `Numero salvato · lo cambi in Impostazioni` (in Impostazioni solo `Numero salvato`).
   - Impostazioni › Messaggi:
     - una riga per ogni persona nota (membri degli abbonamenti, anche nella cronologia prezzi, più le chiavi di `contacts`), in ordine alfabetico;
     - nome a sinistra e `PhoneField` a destra, con `accessibilityLabel` `Numero di {nome}`;
     - SecFoot `Il numero viene usato per WhatsApp e SMS.`
   - Scheda abbonamento: la nota sotto "Dal giorno" diventa `L'addebito è il {g} di ogni mese.` ("rinnovo" per i non mensili, come sul web). L'ordine dei gruppi non cambia.
10. **Abbonamenti.**
    - Titolo `.semibold` più `Badge` `prova fino 25 dic`.
    - Una sola riga secondaria, troncata, con la quota prima dei nomi (correzione 2):
      - `tua CHF x · nomi`;
      - `rinnovo 15 mar · nomi`, se entro 30 giorni (solo non mensili o con avviso, e non in prova);
      - `Solo tu · …`.
    - Tolte le righe "Prova gratuita", "Si chiede tutto…" e "Rinnovo … · avviso …".
    - SecFoot: `La tua parte ≈ CHF x al mese`.
11. **Promemoria.**
    - Il banner web non c'è: su iPhone le notifiche arrivano.
    - Weekend in `ink2`.
    - Nuova legenda `CalendarLegend` sotto il calendario, nella stessa card: pieno = in arrivo, chiaro = in pausa, tratteggiato = passato.
    - Tolta la frase "… ha N giorni. Pieno = …".
    - "Già passati a {mese}":
      - intestazione `.semibold`;
      - una voce per riga, in `fg`, nel formato `Tutti gli abbonamenti · gio 3 dic, 09:00`.
    - Lista: titolo `.semibold`, "Tutti gli abbonamenti" tolto quando vale per tutti, nessuna riga vuota.
    - La nota "Il giorno del promemoria è la scadenza: dopo, chi non ha pagato risulta in ritardo." è un SecFoot sotto "Giorno del mese" nel foglio del promemoria (`ReminderEditor`).
    - Il SecFoot sulle notifiche della lista resta, come su Android.
12. **Statistiche.**
    - Card a colonna unica:
      - `La tua parte`;
      - `CHF x` (32 heavy) + ` al mese` (17 regular `ink2`);
      - `CHF y all'anno · risparmi CHF z` ("risparmi…" in `ok` `.semibold`);
      - `In tutto ≈ CHF w al mese`.
    - Tolto il SecFoot esterno.
    - Torta da 96 pt, al centro solo il numero.
    - Stati vuoti (`EmptyState`): titolo 17 `.semibold`, testo 13 `ink2`, larghezza massima 260 pt (circa 32ch).

## File toccati
- `ios/QuoteAbbonamenti/Theme.swift`:
  - `ink2`, `fgHex`, `track`, `actText`;
  - cella con decorazioni a 0.92.
- `ios/QuoteAbbonamenti/Components.swift`:
  - `FS`, `SecHead` (più `strong`), `SecFoot`, `Row`, `Card`, `Badge`, `TopBar`, `EmptyState`;
  - `ActPill` nuovo, `ActButton` tolto.
- `ios/QuoteAbbonamenti/MonthView.swift`:
  - riscritto: card, intestazioni, righe, In pari;
  - `PhoneRow` e `PhoneField`.
- `ios/QuoteAbbonamenti/SubsView.swift`.
- `ios/QuoteAbbonamenti/StatsView.swift`.
- `ios/QuoteAbbonamenti/RemindersView.swift`: legenda, già passati, lista.
- `ios/QuoteAbbonamenti/ReminderEditor.swift`: SecFoot sulla scadenza.
- `ios/QuoteAbbonamenti/SubEditor.swift`: nota sotto la data.
- `ios/QuoteAbbonamenti/SettingsView.swift`: numeri per persona, `KnownPerson`.
- `ios/QuoteAbbonamenti/Model.swift`: `webNoteSeen` opzionale.
- `ios/QuoteAbbonamenti/Util.swift`: `fmtDM()` ("3 gen").
- `ios/QuoteAbbonamenti/App.swift`: solo il peso dell'etichetta attiva della tab bar.
- `ios/QuoteAbbonamentiTests/LogicTests.swift`: **aggiunti** due test, `testWebNoteSeenKeptInBackup` e `testShortDayMonth`. Quelli esistenti non sono stati toccati.

## Verifica e rischi di compilazione
Su questa macchina non c'è Swift. Ho controllato la sintassi di tutti i file con il parser `tree-sitter-swift`: tutti OK, tranne `Deco.swift`, che non ho toccato e che il parser segnalava già prima (un limite del parser, non del codice). La compilazione vera la fa il CI.

Punti da guardare se il CI fallisce:
- **`SettledSnapshot` in `@State`.** È una classe non osservata, aggiornata mentre si disegna la vista. È voluto: non deve far ridisegnare. Non usa `@Observable`, quindi SwiftUI non dà l'avviso "Modifying state during view update".
- **`Text + Text` in `StatsView.summary`.** Usa `.font`, `.fontWeight` e `.foregroundColor`, che restituiscono tutti `Text`. Non ho usato `foregroundStyle`, per evitare ambiguità.
- **`withAnimation { if … { set.remove } else { set.insert } }` in `settledBlock`.** È lo stesso schema già usato in `pastBlock`, che compilava.
- **`accessibilityHint(String)`.** Usa l'overload `StringProtocol` (iOS 14+).
- **`Badge`.** Ora ha `.fixedSize()`, così il nome dell'abbonamento si tronca e il badge no. In Statistiche › Puntualità un badge molto lungo non si accorcia più.
- **`PhoneField`.** Usa `@FocusState` e `.onChange(of:)` a due parametri (iOS 17). Salva anche in `onDisappear`.

## Da decidere
- Ramo Sakura a 0.42 (`Deco.swift`, una riga), vedi la decisione 5.
- Le foto del CI (`-demo -tab …`) mostrano già il nuovo aspetto. Non ci sono nuovi argomenti demo.
