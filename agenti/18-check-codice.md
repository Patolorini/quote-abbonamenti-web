# 18 - Check del codice (4.0, commit dc53e5e)

Revisione in sola lettura di web, Android e iPhone. Nessun file del prodotto o delle prove è stato toccato.

- **Confermato (prova)**: riprodotto in Chromium con Playwright (orologio fisso al 15.06.2026).
- **Confermato (lettura)**: il percorso nel codice è univoco, ma non è stato eseguito. Java e Swift qui non si possono eseguire: tutto ciò che li riguarda è per lettura.
- **Sforzo**: piccolo = poche righe in un punto; medio = più punti o più piattaforme, con prove nuove; grande = funzione nuova.

Percorsi abbreviati: `Notifier.java`, `ActionReceiver.java`, `MainActivity.java` stanno in `android/progetto/src/ch/quoteabbonamenti/app/`; i file `.swift` in `ios/QuoteAbbonamenti/`.

## Confermati

### Gravità alta

**C1. iPhone: "Carica dati di esempio" cancella tutto con un solo tocco** (lettura)
- Dove: `SettingsView.swift:328`, `Store.swift:78`.
- Scenario: in Impostazioni si tocca per curiosità o per sbaglio la riga. Abbonamenti, promemoria e pagamenti vengono sostituiti dagli esempi e salvati subito. Non c'è annulla. Web e Android chiedono un secondo tocco (`index.html:4915`).
- Correzione: stessa doppia conferma di "Cancella tutti i dati" quando `subs` non è vuoto.
- Sforzo: piccolo.

**C2. Android: notifiche con la stessa ora si sostituiscono** (prova sul lato JS, lettura sul lato Java)
- Dove: `Notifier.java:155` (`id = at / 1000 % 1_000_000`), usato anche per i pulsanti (`id * 10 + k`).
- Scenario: l'ora predefinita è le 09:00 sia per i promemoria sia per gli avvisi di rinnovo e prova. Due abbonamenti che rinnovano lo stesso giorno, o due promemoria nello stesso giorno, hanno lo stesso `at` e quindi lo stesso id: ne resta visibile una sola. Nella prova: due avvisi "si rinnova" del 21.06 con id 25200, due "Da incassare" del 22.06 con id 111600. L'id si ripete anche ogni 11,6 giorni circa.
- Nota: già segnalato in `08-audit-android.md` (punto 14) e rimandato in `09`; mai fatto. La collisione alla stessa ora è molto più comune di quanto lì suggerito.
- Correzione: id univoco per voce (indice, oppure hash di `at`+titolo+testo).
- Sforzo: piccolo.

### Gravità media

**C3. Il promemoria "Da incassare" conta anche chi ha già pagato** (prova)
- Dove: `index.html:3689-3700`, `Logic.swift:229`.
- Scenario: Marco deve due quote e ne paga una: il testo dice ancora "Da incassare: CHF 20.00, Marco (Spotify, Netflix)". Con tutto pagato il testo è identico. I pulsanti "ha pagato" invece filtrano correttamente, quindi testo e pulsanti non coincidono.
- Nota: visto in `11-prove-ios.md` (C12, "da verificare se voluto"), mai deciso.
- Correzione: filtrare `!i.paid`; se non manca nessuno, non programmare la notifica (salvo il caso "Rinnovo abbonamenti"). Attenzione all'anteprima in app, che usa la stessa funzione.
- Sforzo: piccolo.

**C4. Android: pagato dalla notifica ad app chiusa, il sollecito parte lo stesso** (lettura)
- Dove: `ActionReceiver.java:18-24`, `Notifier.java:260` (`addPending` salva e basta).
- Scenario: si tocca "Hanno pagato tutti" sulla notifica e non si apre l'app. Dopo N giorni arriva "Ancora da incassare" con i nomi di chi ha appena pagato. L'iPhone ripianifica, Android no.
- Correzione: in `addPending` togliere o filtrare dalle voci programmate gli elementi pagati (`actions[].items` permette di riconoscerli), oppure cancellare il sollecito di quel mese. Il testo va ricostruito o reso generico.
- Sforzo: medio.

**C5. Campo "Dal giorno": scrivendo da tastiera la data si rompe e può finire nel 1902** (prova)
- Dove: `index.html:4207-4208` (ridisegna il foglio a ogni `change`), `4164` (`pastPaid = true`). Stesso schema per `trialEnd` (`4287`) e `endDate` (`4707`).
- Scenario: su computer (PWA) si scrive la data a tastiera. Alla prima cifra il campo viene ricreato e perde il fuoco: resta una data sbagliata. Scrivendo "2" nell'anno si ottiene 15.06.1902, con l'interruttore "I 1488 mesi passati sono già stati pagati" acceso. Salvando, la prova ha scritto 1488 mesi di pagamenti (121 KB).
- Nota: `11-prove-robustezza.md` suggeriva un limite di 10 anni; non c'è.
- Correzione: non ricreare il campo (aggiornare solo le righe sotto, o applicare su `blur`), accettare solo anni plausibili, mettere `min`/`max`.
- Sforzo: piccolo/medio.

**C6. Guardando un mese futuro, il mese corrente non ancora scaduto diventa "arretrato"** (prova sul web, lettura su iPhone)
- Dove: `index.html:3663-3676` e `3995-4032`; `Logic.swift:196-209`.
- Scenario: il 15.06 le quote scadono il 28. Passando a luglio, Marco risulta "2 mesi arretrati · CHF 40.00", "2 mesi passati non pagati". Il messaggio WhatsApp generato da lì chiede "Mesi passati ancora da pagare", e "Segna tutto pagato" include giugno.
- Correzione: in `arrearsBefore` includere solo le voci con scadenza già passata (`due < oggi`), o non mostrare arretrati nei mesi futuri.
- Sforzo: piccolo (web e iOS).

**C7. L'avviso di rinnovo usa il prezzo di oggi, non quello del rinnovo** (prova sul web, lettura su iPhone)
- Dove: `index.html:3778`, `Notifications.swift:81` (che usa anche `s.cycle`, l'ultimo salvato).
- Scenario: aumento da 20 a 30 CHF "dal mese prossimo" (luglio). L'avviso del rinnovo del 5 luglio e quello di agosto dicono "Costo CHF 20.00". L'avviso serve proprio a decidere se disdire.
- Correzione: `terms(s, keyOf(c))` con `c` = data del rinnovo, dentro il ciclo.
- Sforzo: piccolo.

### Gravità bassa

**C8. Web: fine promemoria e fine prova slittano di un giorno cambiando fuso** (prova)
- Dove: `index.html:4282`, `4287`, `4653`, `4707` (salvate come mezzanotte locale).
- Scenario: fine scelta in Svizzera il 22.07, app letta a New York: l'ultimo promemoria del 22.07 sparisce e la prova risulta finire il 21.07. `startDay` è già stato corretto, questi due campi no. L'iPhone salva a mezzogiorno (`dayISO`).
- Correzione: salvare a mezzogiorno locale, come iOS.
- Sforzo: piccolo.

**C9. "Ultimo backup" viene aggiornato anche se il salvataggio è annullato** (prova sul web, lettura sulle altre)
- Dove: `index.html:4928`, `SettingsView.swift:305`.
- Scenario: "Esporta backup", poi si chiude il foglio di condivisione o il selettore file. L'app mostra "Ultimo backup: oggi" e non esiste nessun file.
- Correzione: registrare la data solo a esito positivo (`saveFile` restituisce l'esito; su Android in `onFileSaved(true)`; su iOS nel completamento di `fileExporter`).
- Sforzo: piccolo.

**C10. Le notifiche "Ricordamelo domani" restano vecchie** (lettura)
- Dove: `Notifier.java:240` (voci `s_*`, mai toccate da `scheduleAll`), `Notifications.swift:157-163`.
- Scenario: si rimanda il promemoria, poi si segna tutto pagato, si cancellano i dati, si importa un backup o si attiva "Nascondi importi". Il giorno dopo arriva comunque il testo vecchio, con nomi e importi, e con i pulsanti "ha pagato".
- Nota: segnalato per iOS in `08-audit-ios.md` e rimandato; non fatto. Vale anche per Android.
- Correzione: a ogni ripianificazione rimuovere le voci rimandate che non hanno più quote aperte; cancellarle tutte su wipe, import e cambio di `hideNotif`.
- Sforzo: medio.

**C11. Il foglio "Conferma" accetta tentativi di codice illimitati** (lettura)
- Dove: `index.html:5109` (`verifyLock`); nessun conteggio né attesa, a differenza della schermata di blocco.
- Scenario: con l'app già aperta, qualcuno può provare i 10 000 codici a mano per scoprire il codice e cambiare il blocco. Impatto limitato: a quel punto i dati sono già visibili.
- Correzione: usare lo stesso contatore e la stessa attesa della schermata di blocco (controllare anche il foglio equivalente su iOS).
- Sforzo: piccolo.

### Differenze tra le piattaforme e funzioni mancanti (lettura)

**F1. Non si può "terminare" un abbonamento** (tutte)
- Dove: `index.html:4315-4316`, `SubEditor.swift:414-424`.
- Scenario: disdico Netflix. O lo lascio, e continua a generare quote da incassare ogni mese, o lo elimino, e perdo tutto lo storico dei pagamenti e gli arretrati ancora aperti.
- Proposta: campo "Termina dal mese ..." (o "Archivia"): niente nuove quote, storico e arretrati restano. Richiede il campo anche in `sanitize` e nel modello Swift, altrimenti un passaggio tra piattaforme lo perde.
- Sforzo: grande. È il miglioramento più utile trovato.

**F2. Nessuna copia prima di un'operazione distruttiva** (tutte)
- Dove: import `index.html:4951`, cancella `4917`, esempio `4963`, elimina abbonamento `4315`.
- Proposta: tenere lo stato precedente in `qa.data.v1.prima` (iOS: file a parte) e offrire "Annulla" o "Ripristina".
- Sforzo: medio.

**F3. iPhone: manca la scelta della lingua** e `lang` non è tra i campi di `Settings` (`Model.swift`), quindi un backup passato dall'iPhone lo perde. Effetto contenuto: web e Android, se il backup non ha `lang`, tengono la lingua attuale. Sforzo: medio (solo conservare il campo: piccolo).

**F4. iPhone: promemoria in pausa mostrato acceso nel foglio abbonamento** (`SubEditor.swift:57`, `own != nil`; il web lo mostra spento). Sforzo: piccolo.

**F5. iPhone: eliminando un abbonamento restano promemoria senza abbonamenti** (`SubEditor.swift:421` rimuove solo quello "proprio"; il web rimuove tutti quelli rimasti vuoti). Sforzo: piccolo.

### Rischi per le prossime modifiche (lettura)

**M1. La 4.1 con il lettore di ricevute da foto/PDF non entrerebbe nell'APK né nell'offline.** `android/progetto/build.sh:18` copia negli asset solo `index.html` e `tutorial.mp4`; `sw.js:3` elenca solo i file base. Se l'app userà file di `ocr/`, vanno aggiunti a entrambi e a `test/android/apk-check.py`. Attenzione anche al peso: il service worker oggi mette in cache qualunque file dello stesso sito senza query. Sforzo: medio.

**M2. Numero di versione scritto a mano in più punti** (`index.html:4919` due volte, `sw.js:2`, `ios/project.yml:12`, `SettingsView.swift:333`, comando di build, prove con `"4.0"` e `quote-v42`). Proposta: una costante in `index.html` e una prova che confronti i valori. Sforzo: piccolo.

**M3. Le stesse regole vivono in JavaScript e in Swift** (notifiche, rinnovi, arretrati). C3, C6 e C7 vanno corretti due volte; conviene aggiungere casi di prova comuni, come già fatto per il catalogo (`test/catalogo/parita-web.json`). Sforzo: medio.

## Sospetti (da verificare)

**S1. Android: sovrascrivendo un backup esistente possono restare byte vecchi in coda** - `MainActivity.java:434` usa `openOutputStream(uri)` (modo `"w"`), che con alcuni fornitori di file non tronca. Il JSON diventerebbe illeggibile. Correzione: modo `"wt"`. Sforzo: piccolo. Da provare salvando un file più corto sopra uno più lungo, anche su Drive.

**S2. iPhone: un errore di lettura del database darebbe dati vuoti, poi salvati sopra quelli veri** - `Database.swift:80-97` ignora l'esito di `query`; `save` cancella e riscrive. Caso ipotetico (database danneggiato, o avvio in background prima del primo sblocco da "Ricordamelo domani"). Correzione: se la lettura fallisce, non salvare. Sforzo: piccolo.

**S3. Safari su iPhone (PWA): il ridisegno a ogni `change` potrebbe chiudere la ruota della data mentre si scorre** - stesso punto di C5. Non riprodotto (WebKit mobile non disponibile).

## Non riportati

Già corretti o accettati (orologio avanti per il codice, `localStorage` su github.io, CSP con script inline, solo verticale, video non offline, chiave `twint`, finestra di 5 minuti di `internalLeave`, rinomina di una persona dal mese scelto).
