# 11 - Prove di sicurezza pratiche (Playwright) sulla versione 3.6

Data: 2026-12-13. Branch `prove-3.6`. Nessun file dell'app modificato (`index.html`, `sw.js`, `android/` intatti), nessun commit/push fatto da questo lavoro.
Script: `test/sicurezza/` (`run.sh` esegue tutto in circa 8 minuti; `run.sh xss|import|lock|csv-link|sw|regressione-w1|android` per una parte sola).
Ogni riga stampa **PASS** (difeso), **FAIL** (vulnerabile/difetto), **INFO**, **TEORICO** (non riproducibile qui).
Ultima esecuzione completa: **92 PASS, 16 FAIL, 1 TEORICO**. I FAIL sono i risultati elencati sotto (nessuno e' critico).

## Sintesi per il proprietario
Le correzioni della 3.5.3 -> 3.6 **funzionano**: non sono riuscito a far eseguire codice dell'attaccante (XSS) in nessun campo, ne' tramite backup, ne' tramite dati manomessi; un backup altrui non puo' cambiare ne' togliere il codice; i link WhatsApp/SMS non si possono dirottare.
Rimangono problemi **medio-bassi**: il codice a 4 cifre e' molto debole se qualcuno riesce a leggere i dati dell'app; l'app puo' restare "senza blocco" in due casi particolari; e alcuni valori enormi in un backup (o digitati per errore) rompono la scheda Statistiche. Nessun problema critico o alto.

## Problemi trovati (per gravita')

### 1. MEDIA - Il codice a 4 cifre si scopre in pochi secondi se si leggono i dati (W9 confermato e quantificato)
- **Riprodurre**: `node test/sicurezza/lock.js` (ultima sezione). Dato l'hash e il sale salvati, tutti i 10.000 codici provati in **5,5 secondi su una CPU** (0,55 ms l'uno). Un codice a 6 cifre cadrebbe in circa 9 minuti. Una sola corrispondenza: il codice trovato e' quello vero.
- **Dove sta l'hash**: nei dati dell'app (`qa.data.v1` nel browser; SharedPreferences "quote" su Android). Su Android `android:allowBackup="true"` (AndroidManifest.xml riga 23) fa finire quei dati nel backup Google/adb: l'hash lascia il telefono.
- **Impatto in parole semplici**: chi ottiene una copia dei dati dell'app ricava il codice in un istante e, soprattutto, i dati stessi non sono cifrati: il codice e' solo una "porta chiusa" davanti a un muro di carta. Non protegge da chi ha accesso ai file; protegge solo da chi ha il telefono in mano e usa l'app normalmente.
- **Codice**: `index.html` 1971-1981 (`hashPin`: 2000 giri di un hash non crittografico a 64 bit) e 1900 `checkPin`.
- **Correzione suggerita**: PBKDF2/SHA-256 con `crypto.subtle` (almeno 300.000 giri) e, se si vuole una vera protezione, cifrare i dati con una chiave derivata dal codice (AES-GCM); su Android usare la chiave del Keystore. Con 4 cifre resta comunque debole offline: dirlo nelle impostazioni. Mettere `allowBackup="false"` oppure escludere le preferenze con `dataExtractionRules`.

### 2. MEDIA-BASSA - Uscire e rientrare entro 1 secondo dopo lo sblocco lascia l'app aperta senza codice
- **Riprodurre**: `lock.js`, controllo "race di openLock". Sblocco col codice, poi (entro circa 1 s) mandare l'app in background e riportarla in primo piano: il blocco compare e dopo ~1 s **sparisce da solo**.
- **Causa**: `openLock()` (`index.html` 2105-2108) chiude il blocco con due `setTimeout` (400 + 560 ms) senza controllare che nel frattempo `showLock()` l'abbia riaperto.
- **Impatto**: se il proprietario sblocca e subito rimette il telefono in tasca/lo passa a qualcuno, l'app al rientro e' aperta. Finestra di 1 secondo, serve fortuna: severita' contenuta.
- **Correzione**: tenere i timer in una variabile, annullarli in `showLock()` (`clearTimeout`), oppure nei timer controllare un contatore "generazione" prima di nascondere.

### 3. BASSA - Dopo aver aperto il selettore file, il blocco puo' saltare per 60 secondi
- **Riprodurre**: `lock.js`, "grace quiet". Dopo `quiet()` (chiamata da Importa backup, Esporta, Face ID: `index.html` 1956) la prima uscita/rientro entro 60 s **non chiede il codice** (riga 2162). Se il selettore viene annullato senza che la pagina vada mai in background, la finestra resta aperta.
- **Impatto**: sul web/iPhone, chi apre "Importa backup", annulla, poi esce e passa il telefono entro un minuto: primo rientro senza codice. Su Android e' gestito da `internalLeave` (5 minuti, voluto).
- **Correzione**: azzerare `quietUntil` quando il selettore si chiude (evento `cancel` sull'input file / `focus` della finestra) e ridurre la finestra a pochi secondi.

### 4. BASSA - Contatore dei tentativi aggirabile cambiando l'ora (W8 confermato)
- **Riprodurre**: `lock.js`. Con l'orologio avanzato di 1 ora il codice giusto e' accettato durante l'attesa; avanzando l'ora dopo ogni gruppo di 5 errori si sono fatti **30 tentativi senza aspettare** (e senza limite pratico). Il contatore sta in `qa.pin.v1` ed e' basato su `Date.now()` (righe 2070-2088).
- **Impatto**: serve poter cambiare data e ora del telefono (impostazioni, quindi telefono gia' sbloccato) oppure scrivere nello storage. Combinato con il punto 1 il limite dei tentativi vale poco. Le prove di manomissione di `qa.pin.v1` con testo/negativi/oggetti non causano errori; il valore `w=1e999` blocca per sempre l'accesso (ma serve accesso allo storage, dove si puo' fare di peggio).
- **Correzione**: orologio monotono non disponibile sul web; su Android passare il tempo da `SystemClock.elapsedRealtime()`; accettare di non risolvere sul web.

### 5. BASSA - Statistiche si rompe (e si blocca 2-3 secondi) con importi enormi o infiniti
- **Riprodurre**: `import.js`. Un pagamento con importo `1e21`, un abbonamento con costo/quota `1e999` (Infinity per `JSON.parse`) o `1000000000`: aprendo **Statistiche** l'app si blocca circa 2,3 s e poi lancia "Invalid string length"; la scheda resta vuota ogni volta. Succede anche **digitando per errore `9999999999` nel campo Costo** (verificato dall'interfaccia).
- **Causa**: ciclo `for (let val = 0; val <= top; val += step)` in `index.html` riga 1536, con `top` pari al massimo importo (riga 1533). Con importi enormi costruisce una stringa gigantesca. Le altre schede funzionano.
- **Impatto**: un backup ostile (o un refuso) disabilita una scheda finche' non si correggono/cancellano i dati. Nessuna fuga di dati.
- **Correzione**: limitare gli importi in `sanitize()` e nei campi (es. `Math.min(v, 1e6)` e rifiutare non finiti); nel grafico limitare il numero di righe (`Math.min(top/step, 10)`).

### 6. BASSA - Dati illeggibili o di versione futura vengono cancellati al primo salvataggio
- **Riprodurre**: `lock.js`, sezione `qa.data.v1`. Con JSON troncato, `null`, `[]`, stringa, `{"v":2,...}`: l'app si apre senza errori (PASS) ma carica dati vuoti e il primo `save()` (`index.html` 781-797) **sovrascrive l'originale** senza nessuna copia (FAIL per JSON rotto e per v=2).
- **Impatto**: un salvataggio corrotto, o l'apertura con una versione piu' vecchia dell'app dopo un aggiornamento del formato, distrugge i dati. Con un solo ripristino da backup si recupera, ma chi non ha backup perde tutto.
- **Correzione**: se `getItem` non e' vuoto e non si legge, salvare prima il contenuto in `qa.data.v1.corrotto` e avvisare; con `v` > 1 non sovrascrivere.

### 7. BASSA - Import: un'eccezione durante la pulizia lascia l'app in stato incoerente; backup oltre ~5 MB "importati" ma non salvati
- **Riprodurre**: `import.js`. (a) Un campo di testo con 200.000 livelli di annidamento: `S` e' gia' sostituito (`index.html` 1917) quando `sanitize()` fallisce con `RangeError`; in memoria restano dati non puliti e il foglio resta aperto; ogni azione successiva fallisce fino al riavvio (i dati su disco restano quelli vecchi). (b) Backup di 5,4 MB: l'app dice "Backup importato" e mostra 20.000 voci, ma `localStorage.setItem` fallisce in silenzio (quota) e dopo il riavvio ci sono ancora i dati vecchi (W13).
- **Impatto**: confusione e possibile perdita delle modifiche fatte dopo un import enorme; nessuno sfruttamento.
- **Correzione**: pulire una copia e assegnare a `S` solo a successo (`const n = sanitize(...); S = n;`); mostrare un avviso se `setItem` lancia; limitare la dimensione del file importato (es. 2 MB) anche sul web.

### 8. INFORMATIVA / BASSA (progetto) - Stessa origine su GitHub Pages
- `localStorage` e' per origine (`https://<utente>.github.io`), non per cartella: qualsiasi altra pagina o repository pubblicata dallo stesso account puo' leggere `qa.data.v1` (importi, nomi, numeri, hash del codice) e scrivere `qa.pin.v1`. Non provabile qui (serve un secondo sito), quindi **TEORICO**. Correzione: usare un dominio dedicato (anche gratuito) o non pubblicare altro sull'account/origine.
- Nessuna CSP e nessuna protezione dal framing (GitHub Pages non permette intestazioni). Oggi non ho trovato XSS, quindi nessun danno; una CSP via `<meta>` e' possibile (script inline con hash) ma e' un'aggiunta di difesa, gia' discussa nel rapporto 09.

### 9. BASSA (Android) - Bridge senza controlli di input e `allowBackup`
Lettura del codice (non eseguibile qui; i FAIL di `android-statico.sh` sono controlli "di principio" in questa direzione):
- Il bridge `window.Android` espone 16 metodi (`saveData loadData setPrivacy scheduleAll takePending notificationsAllowed requestNotifications hasLock authenticate openUrl copy saveFile openFile isNightMode setBars vibrate`). Nessuno controlla la dimensione dell'input (`saveData`, `saveFile`, `scheduleAll` accettano stringhe di qualsiasi lunghezza) ne' l'origine della pagina. Il rischio reale dipende da un'XSS, che non ho trovato: oggi **teorico**.
- `openUrl` e' ristretto (`isAllowedExternal`, `MainActivity.java`) a `https://wa.me/...` e `sms:`: PASS. **TEORICO**: con codice JS iniettato, un indirizzo come `https://evil.com\@wa.me/` potrebbe essere letto da `Uri.getHost()` come `wa.me` e aperto da Chrome come `evil.com`. Suggerimento: rifiutare URL con `\`, `@`, spazi, e verificare con una regex `^https://wa\.me/[0-9]{0,20}\?text=[A-Za-z0-9%._~-]*$`.
- `saveFile(name, mime, content)`: nome e MIME arrivano dalla pagina senza controlli (solo con XSS).
- `AndroidManifest.xml` riga 23 `allowBackup="true"`: dati e hash del codice nel backup Google (vedi punto 1). Il rapporto 09 l'aveva respinto per non togliere l'unica rete di sicurezza a chi non esporta mai: valutare `dataExtractionRules` che escludano almeno `pinHash/pinSalt` non e' possibile (stesso file), quindi la scelta e' tra backup comodo e hash fuori dal telefono; decisione del proprietario.
- `ActionReceiver`/`AlarmReceiver` non esportati, `PendingIntent` immutabili, `BootReceiver` controlla l'action, nessun permesso INTERNET, `setAllowFileAccess(false)`, navigazione limitata a `file:///android_asset/`, debug WebView spento: tutti PASS.
- Mancanza nota (`takePending`/`applyPending`): i pagamenti segnati dalle notifiche passano da JSON non validato e vanno in `S.payments[it.m]`; solo dati interni, **teorico**.

### 10. BASSISSIMA - Cosmetico
- Una persona chiamata `constructor` o `toString` fa leggere a `S.contacts[nome]` una funzione di JavaScript (campo numero pieno di testo strano); `__proto__` come nome non permette di salvare il numero. Nessun effetto sui dati o sulla sicurezza (`index.html` 1112-1115, 1860). Correzione: `Object.create(null)` per `contacts` oppure `hasOwn`.
- Importi negativi nel backup vengono accettati e mostrati.

## Correzioni precedenti VERIFICATE come funzionanti
| Correzione (rapporti 08-10) | Prova | Esito |
|---|---|---|
| W1 XSS da `settings.accent` | `regressione-w1.js`: sulla 3.5.3 (commit 7e61476) l'attacco **riesce** (controllo positivo), sulla 3.6 no | PASS |
| XSS in ogni campo (nome abb., persona, note/titolo promemoria, TWINT, firma, numero, cat, id, date, tema) | `xss.js`: 9 payload (img onerror, svg onload, script, `javascript:`, RTL, CSS) in 3 vie (localStorage, ogni stringa = payload, backup importato) + digitazione reale; tutte le schede e i fogli visitati; controllo positivo del rilevatore | PASS |
| CSS/tema: accent, theme, back, mode | `import.js`: valori manomessi tornano a default, variabili CSS sempre `#rrggbb` | PASS |
| Prototype pollution (`__proto__`, `constructor`, `prototype` in radice, settings, payments, contacts, abbonamento, persona, promemoria; `cat: "constructor"`) | `import.js` (import reale + ricarica) | PASS |
| Fuzz di 1078 combinazioni campo/valore anomalo (null, tipi sbagliati, date invalide, `1e999`...) in tutte le schede, fogli di modifica, notifiche, CSV | `import.js` | PASS tranne importi enormi (punto 5) |
| Blocco: visibile all'avvio, app `inert`, Tab/Esc/Invio/Indietro/hash URL/ricarica/seconda scheda non sbloccano | `lock.js` | PASS |
| Attesa dopo 5 errori, mantenuta dopo ricarica e in altra scheda; anche il codice giusto e' rifiutato nell'attesa | `lock.js` | PASS |
| Blocco anche con foglio aperto, foglio `inert` (W-3, W-5) | `lock.js` | PASS |
| Copertura privacy in background (app, fogli, toast, tutorial nascosti) | `lock.js` | PASS |
| Backup altrui non cambia codice/ritardo; backup esportato senza hash/sale | `lock.js` | PASS |
| CSV senza formule (`= + - @ TAB CR`, anche nel nome della persona) | `csv-link.js` | PASS |
| Link WhatsApp/SMS: solo `wa.me/<cifre>?text=` o `sms:+<cifre>?body=` con 128 combinazioni ostili di numero/nome; nessun open redirect, nessun parametro iniettabile | `csv-link.js` | PASS |
| Notifiche: JSON valido anche con testo ostile | `csv-link.js` | PASS |
| Service worker: non cancella cache altrui, cancella le `quote-*` vecchie, non salva 404/500/URL con query, scope di cartella, offline funzionante | `sw.js` | PASS |
| Android (statico): file access, navigazione, whitelist link, receiver, PendingIntent, nessun INTERNET | `android-statico.sh` | PASS |

Note sul service worker (INFO, non vulnerabilita' da sito terzo): e' "prima la rete": se l'origine (o chi controlla il canale HTTPS) serve una volta un `index.html` diverso, resta in cache e viene riproposto offline fino al ritorno online. Il SW salva anche altri file dello stesso sito che la pagina richieda, ma l'app non ne richiede.

## Cosa NON e' stato possibile provare
Android reale (bridge, WebView, notifiche, `Uri.parse`), iPhone, Face ID/WebAuthn, selettore file nativo (simulato), attacchi di rete su HTTPS. Le righe corrispondenti sono segnate TEORICO o "lettura del codice".

## Ordine di intervento consigliato
1. (media) Race di `openLock` e grace `quiet` (correzioni di poche righe, punti 2-3).
2. (media) Hash/dati: decidere se il codice e' solo "occhi indiscreti" (allora dirlo) oppure usare PBKDF2 e/o cifratura; scegliere su `allowBackup` (punto 1).
3. (bassa) Limiti sugli importi + grafico Statistiche; sanitize su copia; copia di sicurezza dei dati illeggibili (punti 5-7).
