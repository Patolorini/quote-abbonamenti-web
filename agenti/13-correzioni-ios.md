# 13 - Correzioni iPhone (iOS) per la 3.7

Branch `correzioni-3.7`. Container Linux: **niente compilatore Swift, niente test eseguiti**. Tutto è scritto a mano sui tipi esistenti; la CI su macOS deve compilare e far girare i test. I dubbi di compilazione sono in fondo.
Percorsi relativi a `ios/QuoteAbbonamenti/` salvo dove indicato. Non toccati `index.html`, `sw.js`, `android/`. Nessun commit.

## Cosa è stato fatto, voce per voce

### 1. Import tollerante come `sanitize()` del web (Priorità 1, voce 6)
- `Model.swift:247` nuovo `Lossy<T>`: decodifica un elemento senza far fallire la lista. `Model.swift:254-262` nuovi helper `num()` (numero o testo "5.75", altrimenti 0, come `+x || 0`) e `list()` (lista in cui si scartano solo gli elementi rotti).
- Abbonamento senza `id`: ne riceve uno (`uid()`), come il web (`Model.swift:~66`). `subs` deve ancora esserci ed essere una lista (altrimenti "non è un backup", come prima e come il web), ma un elemento rotto o non-oggetto viene scartato, non fa fallire tutto (`Model.swift:223`).
- `Member` (`Model.swift:11`): `share` mancante o come testo non scarta la persona (0 o valore letto); un elemento non-oggetto sì. `PriceChange` (`Model.swift:30`): senza `from` la voce è scartata, `total`/`members` tolleranti. `Payment` (`Model.swift:127`): `on` mancante/non valida e `amount` null non scartano il pagamento.
- Pagamenti (`Model.swift:224-240`): validazione come il web: mese `AAAA-MM`, chiave con `|`, `on` mancante = 1° del mese alle 9:00; un pagamento rotto non azzera più gli altri né gli altri mesi. Contatti: si scartano solo i valori non-stringa.
- Categoria sconosciuta → "altro" (bug C7 dell'audit), accento non `#rrggbb` → predefinito, sfondo sconosciuto → "tinta" (C6). Erano nello stesso decoder, quasi gratis.

### 2. Date mai 1970 e senza slittamenti di fuso (voce 5)
- `Util.swift:95` `dateOf()` ora ripiega su "adesso" (era 1970). `Util.swift:97` `dayISO()`: salva il giorno a **mezzogiorno locale**; `Util.swift:99` `validISO()`.
- `createdAt` mancante/non valida → oggi (`Model.swift:79`); `start` del promemoria non valido → adesso (`Model.swift:117`). Le date valide non vengono riscritte (il round-trip di un backup web resta identico).
- Salvataggio: `createdAt` dell'abbonamento, `trialEnd` e `endDate` dei promemoria passano da `dayISO` (`SubEditor.swift:312`, `:248/:252`, `ReminderEditor.swift:30`): il giorno non cambia aprendo il backup in un altro fuso.
- Differenza dal web: il web (`sanitize`) usa l'**inizio del mese corrente** per `createdAt` mancante; qui, come da incarico, **oggi**. Effetto: nessun arretrato inventato in entrambi i casi.
- Non fatto: i dati già salvati a mezzanotte locale (versioni precedenti) restano com'erano; non si può sapere in quale fuso furono scritti.

### 3. Pausa, billingDay, storico di periodicità (voci 2, 3, 4)
- **Promemoria in pausa**: il salvataggio non tocca più `on` (`SubEditor.swift:341`); il foglio avverte "in pausa: lo riattivi in Promemoria" (`SubEditor.swift:231`). L'interruttore resta acceso (il promemoria esiste); scelta voluta per non far cancellare il promemoria in pausa spegnendo l'interruttore.
- **billingDay**: ricalcolato solo se l'abbonamento è nuovo o la data d'inizio cambia (`SubEditor.swift:64-65`, `:310`). Anche le anteprime ("L'addebito è il…") usano lo stesso valore.
- **Cambio periodicità/rinnovo/divisione non riscrive il passato**: il modello iPhone ha lo stesso concetto del web (`history` con `from/total/members`). Ho aggiunto alle voci dello storico tre campi **facoltativi** `cycle`, `renewal`, `split` (`Model.swift:~20`; non scritti se assenti, quindi compatibili con web/Android che li ignorano o li conservano). Per leggerli: `terms()` li restituisce (`Logic.swift:8`), nuova `effSub(sub, key)` (`Logic.swift:18`) dà l'abbonamento com'era in quel mese; `peopleFor` la usa (`Logic.swift:153`), e così Mese, Statistiche, Abbonamenti, notifiche (`MonthView.swift:228`, `StatsView.swift:26-82`, `SubsView.swift:33/48`). Nel foglio, un cambio di ciclo/rinnovo/divisione conta come "cambio di condizioni" (`SubEditor.swift:54-61`): compare "Da quando vale" e al salvataggio si crea la voce di storico; le voci vecchie senza i campi vengono "fissate" ai valori prima del cambio (`SubEditor.swift:319`), altrimenti verrebbero riscritte col nuovo ciclo.
- **Da concordare con il web**: la convenzione `cycle`/`renewal`/`split` dentro `history[]` è quella suggerita da `11-prove-funzionali.md` (#2). Se chi corregge `index.html` sceglie nomi diversi, basta allinearli in `PriceChange.CodingKeys`. Una voce senza questi campi vale come prima (valori attuali dell'abbonamento).
- Limite noto: `nextCharge()` (data del prossimo rinnovo, avvisi) usa ancora `cycle/renewal` attuali, non quelli di un mese futuro con cambio programmato.

### 4. Importi (voce 7 + `parseAmount`)
- `Util.swift:55` `MAX_AMOUNT = 100000`, `sanitizeAmount()` (inf/NaN → 0, limite 0...100000), usato in import (totali, quote, importi dei pagamenti, storico). `parseAmount` (`Util.swift:60`) riscritta: legge "1.234,50", "1,234.50", "1'234.50", "CHF 5,75", "5,75 CHF", "Fr. 12"; rifiuta (0) "1e307", "0x10", "inf", negativi, tutto ciò che ha lettere/simboli e > 100000.
- Regola scelta per un solo separatore seguito da esattamente 3 cifre ("1.200", "1,200"): **migliaia** (parte intera 1-3 cifre, diversa da 0). "0.500" e "1.5" restano decimali. Il web oggi dà 1.20; se non si vuole questa regola va allineata nei due posti.
- Un importo digitato oltre 100000 diventa 0 e il Salva resta spento (nessun messaggio dedicato).

### 5. Notifiche (voce 10)
- Nuova impostazione `Settings.hideNotif: Bool?` (`Model.swift:157`), `hidesNotifDetails` (`Model.swift:160`): nil = nascoste se il blocco è attivo. Interruttore "Nascondi importi nelle notifiche" in Impostazioni (`SettingsView.swift:254`, sezione "Notifiche" dopo il sollecito).
- Con "nascondi": titolo "Quote Abbonamenti", corpo senza nomi/importi/etichette, rinnovi e prove senza nome né prezzo, azione unica "Segna tutti come pagati" (`Notifications.swift:15,33` e rami `hide`).
- Come il blocco, l'impostazione è del telefono: `withoutLock()` la toglie dal backup e `keepLock()` tiene quella del telefono. Campo facoltativo, nessun cambio per web/Android. Se Android sceglie un altro nome per la stessa opzione, basta rinominare la chiave.

### 6. Blocco e PIN (voce 12)
- Orologio indietro: al rientro si blocca se il tempo trascorso è negativo o se l'orologio monotono (`clock_gettime_nsec_np(CLOCK_MONOTONIC)`, conta anche in standby) supera l'attesa (`Lock.swift:42-49`, `:93-96`). L'attesa dopo 5 errori riparte da capo se l'ora torna prima del suo inizio (`Lock.swift:32`, nuova chiave `pinWaitStart`).
- PIN: `hashPinV2` = PBKDF2-HMAC-SHA256 (`CCKeyDerivationPBKDF`), 200 000 giri, 32 byte, prefisso `p2$` (`Logic.swift:249-270`). `pinMatches` riconosce sia `p2$` sia il vecchio formato; `pinUpgrade` dopo uno sblocco riuscito col vecchio dà nuovo sale + impronta, che `LockScreen` e `VerifyPinSheet` salvano (`Lock.swift:120-130`, schermate). `SetPinSheet` scrive subito il formato nuovo. Un PIN esistente continua a sbloccare.
- Protezione file: `.completeUntilFirstUserAuthentication` su `quote.sqlite`, `-wal`, `-shm` (`Database.swift:40`, chiamata a `:28` e dopo ogni salvataggio `:123`).
- Voce 9 (selettore file 60 s) e `openLock` ~1 s sono web: non si applicano a iOS.

### 7. `Database.save` (C1)
- `Database.swift:101`: controlla `BEGIN` (se fallisce non cancella niente), ferma e annulla se un abbonamento/promemoria non si codifica o una riga non si scrive, controlla `COMMIT`, fa `ROLLBACK` se qualcosa va storto; ora restituisce `Bool`. Aggiunto `sqlite3_busy_timeout` 3 s (`:18`). `Store.swift` mostra "Impossibile salvare i dati…" se fallisce. Prima un abbonamento non codificabile veniva saltato e perso.

### 8. Versione 3.7
- `project.yml`: `MARKETING_VERSION: "3.7"` (che alimenta `CFBundleShortVersionString`). `SettingsView.swift:~296`: testo "versione X" legge dal bundle, valore di riserva ora "3.7" (era "1.0").

## Test
Aggiornato `ios/QuoteAbbonamentiTests/AuditTests.swift`: **tolti i `knownBug`** dei bug corretti: accento/sfondo (3), sub senza id, persone tolleranti, pagamento rotto, `createdAt` mancante, `start` non valido, categoria, `parseAmount` (migliaia e "1e307"/"0x10"). Il test del `save` con numero non finito è stato riscritto (ora `save` fallisce e il rollback lascia i dati di prima; il vecchio test presupponeva il salvataggio parziale). `setUp/tearDown` azzerano anche `pinWaitStart`.
Restano `knownBug` (non richiesti): date ISO con microsecondi/senza fuso (C8), id righe duplicati (C5), rata negativa (C3), `personKey` con a capo/BOM (C4).

Nuovo `ios/QuoteAbbonamentiTests/Correzioni37Tests.swift`:
- import tollerante con un file "alla web" pieno di elementi rotti (non-oggetti, `null`, share come testo, mese `2026-7`, pagamento senza `on`/con `amount:null`, accento non valido, importi enormi e negativi); `subs` mancante ancora rifiutato; round-trip di un file web con storico (nessuna chiave in più) e campi facoltativi dello storico (validi/non validi);
- fuso orario: `dayISO` dà lo stesso giorno a New York, Los Angeles, Honolulu, Zurigo, Tokyo; data solo-giorno; `dateOf` mai 1970;
- `parseAmount` (formati e rifiuti), `sanitizeAmount`;
- storico: maggio mensile / giugno annuale non si riscrivono; voci senza i nuovi campi usano i valori attuali;
- notifiche: default legato al blocco, scelta esplicita, nessun nome/importo/etichetta nel piano con blocco, dettagli presenti senza blocco;
- blocco: orologio indietro (`shouldLock`), attesa che riparte, vettore ufficiale PBKDF2 (RFC 7914, 1 giro), formato `p2$`, **migrazione del PIN** (vecchio sblocca, nuovo formato salvato, nessuna seconda migrazione, errato non migra);
- `Database.save` fallisce con NaN, mantiene i dati e resta utilizzabile.
Non testati (richiedono la UI): pausa del promemoria, `billingDay` al salvataggio, `SubEditor` in generale; l'attributo di protezione del file (su simulatore non è affidabile).

## Non fatto / da sapere
- Importo oltre 100 000: nessun messaggio, solo Salva disattivato.
- Priorità 3-4 non richieste (accessibilità, velocità, ecc.).
- Il PIN resta una barriera visiva (10 000 combinazioni): PBKDF2 la rende solo più lenta da provare. Non spostato nel Keychain.
- La UI non mostra lo stato "in pausa" nell'interruttore del foglio (solo nel testo sotto).

## Cosa potrebbe non compilare (da guardare per primo in CI)
1. `Logic.swift` `hashPinV2`: chiamata a `CCKeyDerivationPBKDF` con array passati come puntatori e le conversioni `CCPBKDFAlgorithm(kCCPBKDF2)`, `CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256)`, `Int32(kCCSuccess)`. `import CommonCrypto` aggiunto in cima.
2. `Lock.swift:42` `clock_gettime_nsec_np(CLOCK_MONOTONIC)` (tipo `clockid_t`).
3. `Model.swift`: `init(from:)` di `Member`, `PriceChange`, `Payment` messi in `extension` (per tenere l'init membro-a-membro usato dai test); `CodingKeys` espliciti nella struct. Se il compilatore protesta, spostare l'init dentro la struct e aggiungere un init membro-a-membro a mano.
4. `Lossy<T>` con `T(from:)` e `[String: Lossy<[String: Lossy<Payment>]>]`; `try? ... ?? nil` ripetuto come nel resto del file (può dare avvisi, non errori).
5. `Util.swift` `parseAmount`: `t.lastIndex(of:)`, `parts[0] != "0"` (confronto Substring/letterale).
6. `Correzioni37Tests`: il test `testPBKDF2KnownVector` usa il vettore RFC 7914 ("passwd"/"salt", 1 giro) ricordato a memoria: se fallisce solo quello, controllare il valore atteso prima del codice. Il test dei fusi orari salta i fusi troppo distanti da quello del simulatore.
7. `Database.swift`: `path` assegnato per primo in `init` (prima di usare `self`).
