# Remabo 3.10: l'app in inglese, tedesco, francese e spagnolo

Data: 2026-12-14 · Stato: **approvato dall'utente** (scelta "A" per i messaggi) · Piattaforme: web, Android (stesso codice del web), iPhone (SwiftUI)

## Perché
Remabo oggi è solo in italiano. L'utente vive in Svizzera e vuole poterla usare, e farla usare agli amici, in inglese, tedesco, francese e spagnolo. L'italiano resta la lingua di base.

## Cosa si costruisce
- Lingue: **Italiano (base), English, Deutsch, Français, Español**.
- **Quale lingua**: si segue la lingua del telefono. Su web e Android c'è anche "Lingua" in Impostazioni (Automatica, Italiano, English, Deutsch, Français, Español). Su iPhone si usa la lingua di sistema (Impostazioni di iOS), come ogni app Apple.
- **Cosa si traduce**: schermate, pulsanti, aiuti, errori, nomi di mesi e giorni, notifiche, finestre di Android, il video no (vedi sotto), **il messaggio per gli amici (WhatsApp, SMS, Copia) esce nella lingua dell'app** (scelta A dell'utente).
- **Cosa resta uguale**: "Remabo", "CHF" e il formato degli importi (`CHF 22.95`), i nomi dei servizi, i nomi inseriti dall'utente.
- **Testi che non entrano**: dove una parola tradotta non sta nella casella (pulsanti, etichette, righe, schede), il testo **scorre dentro la casella** invece di essere tagliato. Regole: scorre solo se non entra; avanti e indietro, lento, con pausa agli estremi; si ferma toccandolo; con "Riduci movimento" attivo non si muove da solo e si fa scorrere a mano con il dito; l'altezza della casella non cambia; per VoiceOver e TalkBack il testo resta intero.
- Tedesco **alla svizzera** (niente "ß": "ss") e francese **svizzero** (septante, huitante e nonante non servono: nessun numero in lettere). Inglese neutro. Spagnolo neutro.

## Non obiettivi
Lingue da destra a sinistra, altre lingue, traduzione dei dati dell'utente, lingua dei messaggi scelta per ogni amico (scelta B scartata), video in più lingue (si decide dopo la 4.0), conversione di date o importi.

## Anti-obiettivi
- Cambiare il comportamento in italiano: le prove di oggi devono passare identiche.
- Cambiare il formato del backup: l'unico campo nuovo è `lang` (facoltativo; i backup vecchi si importano, un backup nuovo si importa nella 3.9 senza errori).
- Testi tagliati senza che si possano leggere per intero, o che escono dalla casella (il tedesco è lungo).
- Segnaposto rotti (nome, importo, data) o plurali sbagliati ("1 persone").

## Approcci considerati
| Approccio | Esito |
|---|---|
| **A. Il testo italiano è la chiave**: ogni testo nel codice diventa `T("Segna tutto pagato")`, e un dizionario per lingua lo traduce | **Scelto**: poche modifiche al codice, si legge ancora, se manca una traduzione si vede l'italiano |
| B. Chiavi astratte (`btn.markAllPaid`) | Scartato: riscrive ogni riga e rende difficile controllare |
| C. Traduzione automatica a runtime | Scartato: richiede rete e manda i testi fuori dal telefono |

Su iPhone si usa lo strumento nativo (catalogo delle stringhe di Xcode, `Localizable.xcstrings`) con l'italiano come lingua di sviluppo.

## Come funziona (regole)
- **Web**: un blocco unico nel file `index.html` con i dizionari `en`, `de`, `fr`, `es`; funzione `T(testo, ...valori)` con segnaposto `{0}`, `{1}`; funzione per i plurali (`Tn(n, "una persona", "{0} persone")`); la lingua scelta è `S.settings.lang` (`"auto"` di default) e, in automatico, viene da `navigator.language`. Cambiare lingua ridisegna l'app senza ricaricare.
- Mesi e giorni (`MONTHS`, `WD`), formati delle date brevi e frasi composte (ritardi, scadenze) per lingua, **uguali su web e iPhone**.
- **Una sola fonte delle traduzioni**: file `lingue/*.json` nel repository (chiave italiana → traduzione), da cui uno script scrive il blocco in `index.html` e (per l'iPhone) il catalogo Xcode. Così web e iPhone dicono le stesse cose.
- **Glossario** comune (abbonamento, quota, da incassare, in ritardo, promemoria…) in `lingue/glossario.md`, usato da tutti i traduttori.
- **Android**: i testi nativi (finestre di sblocco, importazione, notifiche di riserva) vanno in `res/values-xx/strings.xml`; il resto viene dalla pagina web.
- Lettura delle ricevute (4.0) è già multilingue e non cambia.

## Come si traduce e si controlla
1. Uno script estrae tutti i testi italiani dal codice (web e iPhone) in `lingue/fonte-it.json` e segnala quelli non ancora avvolti in `T(...)`.
2. Un agente per lingua traduce col glossario; un secondo agente, diverso, rivede e segnala dubbi (frasi poco naturali, tono, ß/ss, lunghezza).
3. Uno script controlla: nessuna chiave mancante in nessuna lingua, stessi segnaposto in tutte, nessun testo vuoto o uguale all'italiano per sbaglio, plurali presenti.
4. DeepL non serve; resta come eventuale secondo parere su richiesta dell'utente (servirebbe una sua chiave e l'apertura della rete a quell'indirizzo).

## Prove (tutte verdi prima di toccare `main`)
- Funzionali (548), sicurezza (110/1 noto), accessibilità, Android (131): invariate, in italiano.
- Nuove: copertura delle traduzioni e segnaposto; cambio lingua dalle Impostazioni (le schermate cambiano e il messaggio per gli amici esce nella lingua giusta); nessun testo oltre il pulsante in tedesco a 360×640 e 320×568; axe senza errori in tedesco e francese; backup con `lang` importabile nella 3.9; nessun `T("...")` che mostri una chiave non tradotta.
- iPhone: prove della logica (messaggio nelle 5 lingue, mesi e giorni) e CI verde.

## Come si lavora
Ramo di lavoro, `main` intatto fino alle prove verdi. Versione **3.10**, service worker `quote-v37`, versionCode Android 34, stessa chiave del 3.9. Agenti Sonnet in parallelo: (1) strumenti e avvolgimento dei testi web, (2) iPhone, (3-6) una lingua ciascuno, (7) revisione; io decido le priorità, verifico e pubblico. La 4.0 (inserimento rapido) parte dopo e nasce già con `T(...)`.

## Lasciato al costruttore
Struttura esatta dei file in `lingue/`, formato delle date brevi per lingua, parole del glossario non ancora fissate (le propone e le fissa il revisore).
