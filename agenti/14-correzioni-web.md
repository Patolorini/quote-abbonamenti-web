# 14 - Correzioni web (priorità 3 e 4 di `12-advisor-prove.md`, più due richieste del coordinatore)

Branch `correzioni-3.8`. Toccati: `index.html`, `sw.js`, `manifest.webmanifest` e i test in `test/`. Nessuna modifica a `android/` e `ios/`, nessun commit. Il formato del backup JSON non cambia: nessun campo nuovo. `startDay`, `hideNotif` e `history[].cycle/renewal/split` sono già di 3.7 e facoltativi. I PIN esistenti funzionano come prima: non ho toccato l'hash né il blocco. Ho aggiunto solo l'accessibilità del blocco: focus, `role="dialog"` e contrasto.
Numeri di riga riferiti a `index.html` (non li ho ricontrollati dopo le ultime modifiche: cerca per nome della funzione).

## Esito dei test

| Suite | Prima (3.7) | Dopo |
|---|---|---|
| `test/funzionali/run.sh` | 541 PASS, 5 FAIL | **547 PASS, 0 FAIL** (+1 test nuovo sulle rate) |
| `test/sicurezza/run.sh` | 94 PASS, 15 FAIL | **110 PASS, 1 FAIL** |
| `test/robustezza/run.sh` | 318 PASS, 217 FAIL | **531 PASS, 4 FAIL**; la scheda 04 rieseguita dopo l'ultima modifica CSS: 226 PASS, 0 FAIL |
| `test/android/run.sh` (richiesta coordinatore) | 120 PASS, 5 FAIL | 124 PASS, 1 FAIL (APK vecchio, da ignorare) |

La sicurezza "prima" include 8 FAIL statici di Android: ora sono PASS perché l'altro agente ha sistemato il Java. Il FAIL rimasto è "orologio avanti di 1 h", limite accettato.
Nessun controllo che passava è diventato FAIL (confronto per nome, FAIL di robustezza prima/dopo). Il solo nuovo FAIL transitorio ("Tab nella scheda statistiche") l'ho corretto (vedi 13 sotto).

## Priorità 3

### 13. Righe toccabili (tastiera e lettore di schermo)
- Nuova `tappable(el, fn, label, role)` (riga ~430): `role="button"` (o `checkbox`), `tabindex=0`, Invio e Spazio, nome per il lettore. È usata per tutte le righe `.row.tap`: "Segna tutto pagato", elenco abbonamenti, "+ Aggiungi persona", "Dividi in parti uguali", "Elimina", "Attiva le notifiche", "Cambia codice", Backup/CSV, tutorial, dati di esempio, cancella dati, scelta abbonamenti del promemoria (`role="checkbox"` con `aria-checked`).
- Elenco promemoria: la riga contiene un interruttore, quindi `role=button` sta sul blocco di testo (`.grow`). Il nome viene dal contenuto: un `aria-label` diverso dal testo visibile faceva scattare axe `label-content-name-mismatch`.
- Nomi non più duplicati:
  - spunte "pagato": `Marco: Netflix pagato`
  - pulsanti: `WhatsApp a Marco`, `SMS a Marco`, `Copia il messaggio per Marco`
  - interruttore: `Attivo: <titolo>`
- `aria-label` su un div: `.iconprev` ora ha `role="img"`.
- Calendario: ogni giorno con uno stato ha un nome a parole ("15 giugno, promemoria in pausa", "scelto", "oggi", ...). Nel foglio i giorni sono `aria-pressed`. Visivamente: "in pausa" ha un anello pieno, "passato" un anello tratteggiato, "in arrivo" è pieno; la legenda è aggiornata.
- Test: `05-a11y-manuale` (righe raggiungibili con Tab, nomi senza duplicati, nomi dei controlli) e axe nella scheda 04: tutti PASS.

### 14. Zoom
- `maximum-scale=1` rimosso dal viewport (riga 5).
- Input e select restano a 16px (regola `!important` già presente), quindi iOS non ingrandisce.
- Bonus: il testo di base ora è relativo (`html{font-size:93.75%}`, 100% dai 390px, ecc.). Con il carattere standard del browser è identico a prima ed è un controllo che passa.
- Test: `05` "viewport" PASS.

### 15. Fogli e finestre
- Il foglio ha `role="dialog" aria-modal aria-labelledby="shTitle"`. Anche il blocco ha role e nome.
- `openSheet`/`closeSheet`: all'apertura il focus va al titolo. Dietro tutto è `inert` e `aria-hidden` (`updateInert()`, che fonde le esigenze del blocco, del tutorial e del foglio). Tab resta dentro (trappola). Esc chiude il foglio (come Annulla) e il tutorial. Alla chiusura il focus torna al controllo di partenza, ritrovato per nome perché la pagina si ridisegna (`rememberOpener`/`restoreFocus`). Se il controllo non esiste più, il focus va a `#view`.
- Tutorial e blocco: focus dentro, trappola, ritorno del focus.
- Test: `05` (focus dentro, nome, pagina dietro esclusa, 0 Tab su 45 dietro, Esc, focus ritorna): PASS.

### 16. Etichette e contrasti
- `select` con `aria-label`: mese del rinnovo, preavviso, "Da quando vale il cambio".
- Contrasti: `applyTheme` (~riga 715) calcola per ogni tema, modo e colore a scelta `--ink2`, `--late`, `--ok`, `--warn` e il nuovo `--accent-ink` (accento usato come testo). Parte dal colore di sempre e lo sposta verso nero (chiaro) o bianco (scuro) quanto serve per 4,6:1 su sfondo, celle, accento morbido, gradiente dello sfondo animato e fondo dei badge (`fitContrast`).
- Testo sui pulsanti pieni: `onColor()` sceglie bianco o quasi nero in base al contrasto, quindi funziona con qualsiasi colore personalizzato. Vale anche per il segno ✓ delle spunte (`--on-ok`) e per i cerchietti dei colori.
- Schermata d'ingresso e blocco: sfondo calcolato dall'accento, scurito finché il bianco ha almeno 5:1. Le icone che salgono sono sfumate nella parte alta (mask CSS) così non passano dietro al titolo. `--lockbtn` è calcolato.
- Aurora scuro: luci dello sfondo più tenui (opacità .24 / .2) e `peak` (colori più chiari che le luci raggiungono) nel calcolo.
- Sakura/Neve/Autunno con sfondo animato: titoli e note di sezione hanno un leggero sfondo (85% del colore di fondo) e i pulsanti ‹ + un fondo semitrasparente, perché petali e luci non tolgano leggibilità. In pausa o terminato: titolo grigio al posto di `opacity:.45`.
- Look: la differenza visibile è solo un verde/grigio un po' più scuro nel tema chiaro.
- Test: `04-a11y` rieseguito dopo l'ultima modifica CSS: 226 PASS, 0 FAIL (axe e contrasto reale per 12 combinazioni tema/modo e fogli, matrice 11 colori x 3 sfondi x chiaro/scuro, ingresso e blocco in 8 combinazioni).
- Test corretto: `a11y-lib.js::accentMatrix` misurava i link con `--accent`. Ora usa `--accent-ink`, la variabile che l'app usa per il testo. Il riempimento dei pulsanti resta `--accent`, che non è testo.

### 17. Velocità
- `memoScope()` (~riga 880): dentro `render()` e `buildSchedule()` si memorizzano `terms`, `belonging` (con un solo `sequence` completo per promemoria, che dà lo stesso risultato della sequenza troncata al mese), `dueDate` e `peopleFor` (restituisce una copia dell'elenco). Fuori dallo scope non c'è nessuna cache, quindi non si leggono mai dati vecchi (ad esempio i test che modificano `S` e chiamano `peopleFor` direttamente).
- Misure su 200 abbonamenti, 50 persone, 5 anni:

| Operazione | Prima | Dopo |
|---|---|---|
| "Questo mese" (max su 6 mesi) | 780 ms | **81 ms** |
| Un tocco su una spunta | 813 ms | **112 ms** |
| `buildSchedule()` | 540 ms | 12 ms |
| `save()` | | 27 ms |
| Avvio | | 310 ms |

- Test: `01-stress` tutti PASS (obiettivo < 150 ms raggiunto).

### 18. "Riduci movimento"
Nel blocco `@media (prefers-reduced-motion: reduce)` ora sono spenti:
- apertura del blocco (`.lock.opening`);
- animazione e transizioni dell'icona;
- tutorial (`.tut *`, puntini);
- scuotimento del codice (`.dots.shake`);
- frecce dei menu, toast.

Il controllo reale (nessuna animazione attiva in 7 temi, 6 fasi) passa.

## Priorità 4 (parti web)

- **Quote oltre il costo** (`editSub`): Salva è disabilitato, il testo spiega "Le quote superano il costo di CHF x: correggile per poter salvare", e il salvataggio rifiuta con un avviso. Test `02` PASS.
- **Telefono con due numeri**: `intlDigits` accetta al massimo 15 cifre (altrimenti ""). `savePhone` e il campo TWINT rifiutano più di 15 cifre con "Numero non valido: scrivi un solo numero". Test `05` PASS.
- **Import senza `tutorialSeen`**: se il backup non lo contiene si mantiene quello attuale (o "ha già abbonamenti"). Test `14` PASS.
- **Anteprima notifica mentre scrivi**: il titolo si aggiorna a ogni tasto (`.nbTitle`); se il campo si svuota torna il titolo automatico. Test `06` PASS.
- **Due schede** (`syncFromStorage`, evento `storage` e ritorno visibile): se un'altra scheda salva, questa rilegge i dati (`lastRaw`) invece di sovrascriverli. Se un foglio è aperto, viene chiuso con un avviso ("riapri la modifica"), perché salvarlo sovrascriverebbe dati nuovi con vecchi. Test `14` PASS. Limite: due scritture nello stesso millisecondo non si rilevano (l'ultima vince).
- **Dati illeggibili o di versione futura**: `load()` salva la stringa originale in `qa.data.v1.bak` e mostra un avviso di 7 s all'avvio; se non riesce a copiarla lo dice. Test `sicurezza/lock.js` (2 FAIL, ora PASS).
- **Annidamento profondo**: `tooDeep()` (scansione senza ricorsione, massimo 40 livelli) all'import e in `load()`: il file viene rifiutato con "troppo annidato". Test `sicurezza/import.js` (200000 livelli) PASS.
- **Service worker** (`sw.js`, versione `quote-v35`): corsa tra rete e timeout di 3 s, poi cache; la cache vale anche per risposte 5xx e per rete assente. Il precache include `icon-maskable-512.png`. Test `03-pwa` PASS (503 e rete lentissima).
- **Manifest**: `theme_color` = `#EAF2F0` (come il meta e `background_color`), aggiunto `"id": "./"`.
- **Nomi lunghi senza spazi**: `.row .grow` a capo ovunque; le etichette nelle righe (Impostazioni) al massimo 55% con puntini, quindi il campo del numero resta nello schermo. Test `02-edge` PASS.
- **`parseAmount`**: le cifre arabe ("٥٫٧٥") ora valgono 5,75 (le altre forme erano già a posto da 3.7).
- **Versioni**: piè di pagina "versione web 3.8" e Android "versione 3.8"; `sw.js` `quote-v35` (testi dei test aggiornati).

## Richieste extra del coordinatore

1. **Ponte `A.*` protetto**: `safeBridge()` (inizio dello script) avvolge ogni metodo del ponte in `try/catch` e restituisce `undefined` se Java lancia. `A` è questa versione avvolta: vale quindi per ogni chiamata (`isNightMode`, `openUrl`, `copy`, `saveFile`, `openFile`, `notificationsAllowed`, `hasLock`, `authenticate`, ...). Eccezione voluta: `saveData` non viene avvolto, perché `save()` deve sapere se è fallito (3.7). I metodi mancanti restano mancanti, quindi i controlli `A.x` continuano a funzionare. `test/android/run.sh`: da 4 FAIL a 0 (resta l'APK vecchio).
2. **Ultima rata mai negativa** (`dueShare`, come iPhone): `rate = rappen(q/c); last = round2(q - rate*(c-1)); se last < 0 → rate = floor(q/c*100)/100, last = max(0, ...)`. 1.00 in 12 = 11 x 0.08 + 0.12; 16.50 in 12 resta 11 x 1.40 + 1.10. Test nuovo in `funzionali/02-abbonamenti.js`: PASS.

## Test modificati (aspettative sbagliate o superate)
- `funzionali/03,10`: i selettori `aria-label="Netflix pagato"` ora usano `$=`, perché il nome contiene la persona (richiesto).
- `funzionali/06`: righe dei promemoria `.row:has(.tap)` invece di `.row.tap`; stessa modifica in `11-mobile-overflow`.
- `funzionali/13`: stringa "versione 3.8".
- `robustezza/05`: i figli di un elemento con `role=button/checkbox` non contano come "non raggiungibili".
- `robustezza/03-pwa`: l'app parte "dopo il timeout di rete" (< 4 s), perché il timeout scelto è 3 s come da compito (il test chiedeva < 2 s).
- `robustezza/a11y-lib` (vedi 16) e le versioni `quote-v35`.

## Cosa resta (4 FAIL di robustezza, 1 di sicurezza)
- **Orologio portato AVANTI di 1 h** (sicurezza): limite accettato, sul web non esiste un orologio monotono.
- **Video del tutorial offline** (robustezza): `.mp4` escluso di proposito dal service worker (file grande). Offline compare l'errore del video. Si può aggiungerlo al precache se serve.
- **Orientamento bloccato in verticale** e **tastierino del blocco in orizzontale 568x320** (robustezza): rimandati dall'advisor.
- **Zoom 200% su 390 px**: i test passano ora. Barra schede più stretta (testi con puntini) e pulsanti `.act` che vanno a capo. Prima dell'ultima esecuzione completa questi 8 FAIL erano presenti; nella rieseguita non compaiono più.
- **Non fatto** perché non richiesto: bersagli sotto 44 px (solo INFO), avviso di nuova versione, `sw` su 127.0.0.1.

Limiti noti: la scheda "Statistiche" non ha controlli oltre alla barra, quindi Tab vi raggiunge solo la barra più la zona scorrevole (nativa del browser, lasciata raggiungibile con la tastiera).
