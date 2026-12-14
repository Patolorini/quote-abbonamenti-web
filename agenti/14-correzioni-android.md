# 14 - Correzioni Android (3.8, priorità 4)

Sorgenti in `android/progetto/`. Non toccati `index.html` e `ios/`. Nessun commit, nessuna firma.
`targetSdk` resta **34** (manca il jar della piattaforma 35 per compilare, e `test/android/apk-check.py` richiede 34).

## 1. Bridge: validazione degli input e origine

| Cosa | Dove | Come |
|---|---|---|
| Flag di origine | `MainActivity.java:55` (`volatile boolean pageTrusted`), `:99` (`shouldOverrideUrlLoading`), `:107` (`onPageStarted`), `:122` (reset in `onRenderProcessGone`), `:138` (`isPageTrusted()`) | Vero solo se l'URL inizia per `file:///android_asset/www/`. Si scrive solo sul thread UI; `getUrl()` non serve. Un URL esterno bloccato in `shouldOverrideUrlLoading` non cambia il flag (la pagina resta la stessa). |
| Controllo in ogni metodo | `Bridge.java:49` (`trusted()`), usato in tutti i 16 metodi `@JavascriptInterface` (righe 58-232) | Se non fidata: metodi `void` non fanno nulla, `loadData` torna `null`, `takePending` `"[]"`, i booleani `false`. |
| `saveData` | `Bridge.java:58` | Max 10 000 000 caratteri (`MAX_DATA`), `null` rifiutato, try/catch. |
| `scheduleAll` | `Bridge.java:86` | Max 1 000 000 caratteri, deve essere un JSONArray valido (altrimenti restano le notifiche già programmate; prima un JSON rotto le cancellava tutte). |
| `saveFile` | `Bridge.java:162-186` | MIME solo `application/json` o `text/csv` (altro: `onFileSaved(false)`), contenuto max 10 M caratteri, nome ripulito da `safeFileName`: ultimo tratto dopo `/` o `\`, solo lettere/cifre/spazio/`._()-`, niente punti iniziali, max 100 caratteri, estensione forzata `.json`/`.csv` coerente col MIME. |
| `copy`, `setBars` | `Bridge.java:147`, `:206` | Testo max 100 000 caratteri; colori solo `#RRGGBB`/`#AARRGGBB`; try/catch interni (anche B4 lato Java). |

Limite noto: `addJavascriptInterface` vale per tutti i frame; il flag guarda solo la pagina principale. `index.html` non usa iframe, ma un iframe iniettato non sarebbe distinguibile.

## 2. B2, B3, B5, B8

- **B2 (import grosso, annullamento)**: `MainActivity.java:~405-440`. Lettura in un thread (`import-backup`), non più sul thread UI. File oltre `MAX_IMPORT` (10 M caratteri, `:45`) rifiutato con messaggio chiaro invece di troncare in silenzio; errore di lettura o `openInputStream == null` danno un toast; scelta annullata dà il toast "Importazione annullata" (via `window.toast`, già definito in `index.html`; non si richiama `onFileOpened('')` per non far comparire "non è un backup").
- **B3 (`internalLeave`)**: `MainActivity.java:67` `markInternalLeave()`, usata nei 6 punti dove prima c'era `internalLeave = true` (righe 294-367). Se entro 3 secondi l'activity non è andata in pausa (permesso notifiche non mostrato) il flag si azzera, quindi il blocco non salta. Non si azzera in `onRequestPermissionsResult` perché quel callback arriva prima di `onResume` e farebbe ripartire il blocco anche nel caso normale.
- **B5 (pagamenti da notifica)**: `Notifier.java:272-300`. `takePending` ora scrive la lista in `pending_taken` con `commit()` e restituisce `pending_taken + pending`; la copia viene cancellata solo in `Bridge.saveData` (`Bridge.java:58-63`), nello stesso `Editor` che salva i dati, quindi in modo atomico. Se l'app muore tra `takePending` e `save()`, alla riapertura i pagamenti sono riconsegnati; `applyPending` in `index.html:1131-1133` ignora le chiavi già segnate, quindi nessun doppione. Nessuna modifica a `index.html` necessaria. Aggiunto anche un tetto di 500 voci in `addPending`.
- **B8 (`isAllowedExternal`)**: `MainActivity.java:~275-286`. Non usa più `Uri.getHost()`: regex sull'intera stringa, `^https://wa\.me/[0-9]{0,20}(\?text=[A-Za-z0-9%._~!*'()-]*)?$` e `^sms:\+?[0-9]{0,20}([?&]body=...)?$`, max 8192 caratteri. Backslash, `@`, spazi, `\n`, porta, `http:`, `wa.me.evil.com` sono respinti. Le forme costruite da `index.html:1290-1291` passano (provato).

## 3. B10 (compatibilità futura)

- **Indietro**: `MainActivity.java:166-181` registra un `OnBackInvokedCallback` (API 33+, protetto da `SDK_INT`), de-registrato in `onDestroy`; `onBackPressed()` (`:226`) resta come ripiego per API 23-32; entrambi chiamano `handleBack()`. Manifest: `android:enableOnBackInvokedCallback="true"`.
- **Bordo a bordo**: `MainActivity.java:146-163`. La WebView è in un `FrameLayout`; da Android 15 (`SDK_INT >= 35`) un listener applica come padding gli insets di barre di sistema, ritaglio e tastiera (con edge-to-edge `adjustResize` non basta). `Bridge.setBars` su 35+ colora lo sfondo del contenitore (`setEdgeColor`) con il colore della barra di stato. Limite: un solo colore per sopra e sotto.
- **configChanges** (`AndroidManifest.xml`): aggiunti `keyboard|navigation|locale|layoutDirection|fontScale|density|colorMode`.
- Non fatto: `startActivityForResult`/`onActivityResult` (deprecati ma funzionanti), `USE_EXACT_ALARM` (solo rilevante per Play).

## Verifica

- Compilazione (nella scratchpad, nulla nel repo): `aapt package` (build-tools 34, res + manifest, esito OK), `javac -source 8 -target 8 -bootclasspath android-34/android.jar` senza errori, `d8` build-tools 35 `--min-api 23` produce `classes.dex` (35 KB). Cartella `.../scratchpad/build14`.
- Prova a banco (JVM) di `MainActivity.isAllowedExternal` e `Bridge.safeFileName` con 16 URL e 9 nomi (`../../etc/passwd` -> `passwd.json`, `C:\a\b.csv` -> `b.csv`, 300 caratteri -> 100, `x.exe` -> `x.exe.json`, URL con `\@`, `@`, spazio, newline, porta -> rifiutati).
- `test/sicurezza/android-statico.sh`: tutti PASS (i 3 FAIL del bridge ora passano). Ho dovuto **correggere 4 controlli**, perché cercavano una forma precisa di codice e non l'intento: (a) lunghezza: ora cerca `length() > MAX_DATA/MAX_SCHEDULE/MAX_FILE`; (b) MIME: la validazione è nel Bridge, non in `MainActivity`; (c) origine: la richiesta chiedeva `getUrl`, ma `getUrl()` non è chiamabile fuori dal thread UI; il controllo ora verifica `trusted()` nei metodi, `onPageStarted` e il flag volatile; (d) il prefisso asset è `file:///android_asset/www/` e `wa.me` ora è nella regex `WA_URL`.
- `test/android/run.sh`: da 119 PASS / 6 FAIL a 120 PASS / 5 FAIL. Corretto `apk-check.py`: si aspettava 2 componenti esportati, ma dalla 3.7 (B6) il `BootReceiver` non è esportato; ora esige 1 (MainActivity) e BootReceiver `false`. **Restano 5 FAIL, non risolvibili da me**: 4 in `bridge-contract.js` (B4 lato JS: `index.html` non avvolge in try `isNightMode`, `openUrl`, `openFile`; serve un helper in `index.html`) e 1 `APK: index.html identico` (`android/QuoteAbbonamenti.apk` è un APK vecchio: va ricompilato con `build.sh` e firmato con la chiave originale).

## Da provare sul telefono

1. Esporta backup JSON e CSV: il file si salva col nome atteso; l'esportazione ripetuta funziona.
2. Importa un backup normale; importa un file grosso (>10 MB, es. un video): toast "File troppo grande", app reattiva; annulla il selettore: toast "Importazione annullata"; importa da Google Drive: nessun blocco.
3. Segna un pagamento dalla notifica con app chiusa, apri l'app: pagamento presente. Poi (difficile) chiudi l'app a forza subito dopo l'apertura e riaprila: nessun doppione e nessuna perdita.
4. Android 13+: nega due volte il permesso notifiche, salva un promemoria, esci e rientra entro 5 minuti: deve richiedere lo sblocco.
5. Tasto/gesto Indietro su Android 13, 14, 15: chiude fogli e tutorial, torna a "Questo mese", poi esce.
6. Android 15: nessun contenuto sotto barra di stato/navigazione, tastiera non copre i campi, colore dietro le barre coerente col tema (chiaro e scuro).
7. Cambia lingua e dimensione del carattere con l'app aperta: non deve ricreare l'activity né chiedere di nuovo l'entrata.
8. Pulsanti WhatsApp e SMS sul sollecito ancora funzionanti (numero con prefisso, testo con accenti ed emoji).
9. Notifiche: programma, riavvia il telefono, verifica che arrivino ancora.
