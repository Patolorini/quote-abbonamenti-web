# 11 - Prove Android (versione 3.6)

Tester: agente 11. Ramo `prove-3.6`. Nessun sorgente dell'app è stato modificato, niente commit, niente firma né ricompilazione dell'APK (il keystore non c'è).

Come rilanciare tutto (senza emulatore): `test/android/run.sh` (stampa PASS/FAIL; per il controllo del manifest binario serve `PYTHON=<python con androguard>`, altrimenti quel pezzo viene saltato).
Risultato attuale: **119 PASS, 6 FAIL**. I FAIL sono tutti problemi reali descritti sotto (non errori della prova).

File creati in `test/android/`:
- `run.sh` - lancia le tre prove sotto e riassume.
- `apk-check.py` - manifest sorgente + APK (permessi, esportazioni, debuggable, backup, firma, confronto di `index.html` con il repository).
- `java-contract.js` - confronto statico tra ciò che `index.html` chiama (`A.metodo(...)`, `window.onXxx`) e `Bridge.java`/`MainActivity.java` (nomi, numero di argomenti, `@JavascriptInterface` presente, metodi morti, URL ammessi).
- `bridge-contract.js` - Playwright/Chromium con un `window.Android` finto che registra le chiamate (68 controlli): setBars, setPrivacy, scheduleAll, takePending, authenticate/onAuthResult, openFile/onFileOpened, notifiche, tema scuro, bridge che lancia eccezioni, bridge assente o vuoto, dati corrotti.
- `emulator-extra.sh` - PROPOSTA di passi in più per l'emulatore (non collegata alla CI, non eseguita qui: nessun emulatore disponibile).

---

## 1. APK `android/QuoteAbbonamenti.apk` (analizzato con androguard)

| Voce | Esito |
|---|---|
| Pacchetto / versione | `ch.quoteabbonamenti.app`, versionCode 30, versionName 1.0.30 |
| minSdk / targetSdk | 23 / 34 |
| Permessi | POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, SCHEDULE_EXACT_ALARM (maxSdk 32), USE_EXACT_ALARM, VIBRATE. Nessun INTERNET: bene |
| debuggable | no |
| networkSecurityConfig / cleartext | assenti (non servono: nessuna rete) |
| allowBackup | **true**, senza `fullBackupContent` né `dataExtractionRules` (vedi finding M1) |
| Componenti esportati | `MainActivity` (launcher, necessario) e `BootReceiver` (vedi B6). `AlarmReceiver` e `ActionReceiver` non esportati: bene |
| Firma | v1+v2+v3, RSA 2048, certificato valido fino al 2054 |
| `tutorial.mp4` | identico al repository |
| `assets/www/index.html` | **NON identico** al repository (finding M2) |

---

## 2. Finding (ordinati per gravità)

Nessuna gravità "alta": non ho trovato vie per leggere i dati dall'esterno né crash certi nell'uso normale. I punti medi sono di privacy e di coerenza della consegna.

### MEDIA

**M1 - I dati dell'app finiscono nel backup automatico di Google (e contraddicono la promessa "i dati restano solo sul telefono")**
- Perché conta: `allowBackup="true"` senza regole significa che Android copia su Google Drive (e nei trasferimenti da telefono a telefono) tutte le `SharedPreferences` "quote": abbonamenti, nomi e numeri di telefono degli amici, numero TWINT, e anche le impostazioni del blocco (`pinHash`, `pinSalt`, modalità blocco, perché stanno dentro lo stesso JSON `data`). Il README dice invece che i dati restano solo sul telefono. Anche `localStorage` della WebView (che `save()` riempie in doppio, riga 794 di `index.html`) rientra nel backup. In 3.5.3 si era escluso il blocco dall'export manuale, ma non da questo canale.
- Dove: `android/progetto/AndroidManifest.xml:27` (`android:allowBackup="true"`); `index.html:793-794` (doppia scrittura).
- Correzione suggerita: o `android:allowBackup="false"`, oppure tenerlo e aggiungere `android:dataExtractionRules` (Android 12+) e `android:fullBackupContent` (≤11) che escludano `sharedpref/quote.xml` e il `localStorage` (o almeno le chiavi del blocco). Decidere insieme al proprietario: con `false` il cambio telefono richiede Esporta/Importa backup (già previsto nel README).
- Prova: `apk-check.py`, riga "allowBackup" (FAIL finché non corretto). Emulatore: `bmgr` / `dumpsys package` (vedi `emulator-extra.sh`).

**M2 - L'`index.html` dentro l'APK non è quello del repository (1 riga di differenza)**
- Perché conta: chi installa l'APK vede un testo diverso da quello che il codice sorgente promette; significa che l'APK è stato costruito prima dell'ultima modifica di `index.html` (o viceversa) e non c'è un controllo che lo segnali. Differenza: l'APK mostra in Impostazioni "Quote Abbonamenti per Android · versione **3.6**", il repository dice "… versione **1.0**" (`index.html:1892`). Il `versionName` dell'APK è "1.0.30". Tre numeri di versione diversi (3.6 / 1.0 / 1.0.30) per la stessa app.
- Dove: `index.html:1892`; `android/progetto/build.sh:15` (copia `index.html` dalla radice a ogni build, quindi basta ricompilare).
- Correzione suggerita: decidere il testo giusto (probabilmente "3.6", come nell'APK), correggere il repository e **ricompilare l'APK** (serve il keystore, che io non ho) prima della consegna. Aggiungere a `build.sh` o alla CI un controllo `cmp` tra `index.html` e quello nell'APK (è già in `apk-check.py`). In `build.sh:15` e `LEGGIMI.md` la frase "ora 29" è vecchia (l'APK è 30).
- Prova: `apk-check.py` ("APK: index.html identico…", FAIL).

**M3 - Notifiche perse dopo un riavvio del telefono (e "Ricordamelo domani" persa del tutto)**
- Perché conta: `BootReceiver` richiama `Notifier.reschedule`, che riesegue `scheduleAll`: tutte le voci con `at <= now` vengono scartate. Se il telefono è spento o riavviato all'ora del promemoria, quella notifica non arriva mai (nemmeno in ritardo). Inoltre le sveglie di "Ricordamelo domani" (chiavi `s_…`) sono salvate a parte e **non** vengono riprogrammate dopo il riavvio né dopo un aggiornamento dell'app (`MY_PACKAGE_REPLACED`): la promessa fatta all'utente sparisce in silenzio. Stesso discorso per cambio di data/ora o fuso (nessun ascolto di `TIME_SET`/`TIMEZONE_CHANGED`; il JS ricalcola solo quando si apre l'app).
- Dove: `Notifier.java:82-89` (`if (at <= now) continue;`), `Notifier.java:97-99` (`reschedule`), `Notifier.java:176-187` (`snooze`), `AndroidManifest.xml:41-45`.
- Correzione suggerita: nel `reschedule` mostrare subito (o con 1-2 minuti di ritardo) le voci scadute da meno di qualche ora; riprogrammare anche le chiavi `s_*` ancora presenti; opzionale: aggiungere `TIMEZONE_CHANGED`/`TIME_SET` al filtro del `BootReceiver`.
- Stato: letto dal codice; il comportamento reale su telefono è **da verificare** (emulatore: `adb reboot` con una notifica programmata nel frattempo).

### BASSA

**B1 - Nessun gestore per il crash del processo di rendering della WebView**
- Perché conta: se il motore della WebView viene chiuso dal sistema (poca memoria, aggiornamento di Android System WebView mentre l'app è aperta) senza `onRenderProcessGone`, dall'Android 8 in poi **crasha tutta l'app**. È un rischio raro ma l'app si presenta come "sicura" per i dati: l'ultima modifica non ancora salvata andrebbe persa.
- Dove: `MainActivity.java:59-66` (il `WebViewClient` ha solo `shouldOverrideUrlLoading`).
- Correzione suggerita: override di `onRenderProcessGone(WebView, RenderProcessGoneDetail)` (API 26; con minSdk 23 va protetto con `SDK_INT >= 26`): distruggere la WebView, ricrearla e ricaricare la pagina, restituire `true`. Aggiungere anche `web.destroy()` in `onDestroy` (`MainActivity.java:98-101`).

**B2 - Importazione backup: lettura del file sul thread principale, fino a 20 MB**
- Perché conta: `startOpen/onActivityResult` legge tutto il file nel thread dell'interfaccia e poi lo invia al JS come stringa; un file grosso (o su Google Drive, lento) blocca la schermata (rischio "L'app non risponde") e il limite di 20 000 000 caratteri taglia in silenzio (poi il JS dice "non è un backup", messaggio fuorviante). Inoltre se l'utente annulla la scelta del file, o se `openInputStream` restituisce `null`, il JS non riceve nessuna callback (non si rompe nulla, ma nessun feedback).
- Dove: `MainActivity.java:278-293` (riga 287 il limite), `MainActivity.java:225-227` (catch senza callback JS).
- Correzione suggerita: leggere in un thread, rifiutare con messaggio chiaro i file oltre ~5 MB (un backup vero pesa pochi KB), chiamare sempre `window.onFileOpened('')` nei casi di errore.

**B3 - `internalLeave` può restare vero e saltare il blocco dell'app (da verificare)**
- Perché conta: prima di mostrare il permesso notifiche, `askNotificationPermission` imposta `internalLeave = true`. Se il sistema non mostra la finestra (permesso già negato due volte su Android 13+) e l'activity non passa da pausa/ripresa, il flag resta vero: alla prossima uscita dall'app `onPause` non chiama `onAppPause` e, tornando entro 5 minuti, `onResume` non richiede lo sblocco. Il JS chiama `requestNotifications()` a ogni salvataggio di un promemoria se le notifiche sono spente (`index.html:1496, 1776`), quindi il caso è raggiungibile. Effetto: per al massimo 5 minuti l'app non si ri-blocca. Probabilmente il sistema avvia comunque l'activity del permesso (e quindi pausa/ripresa azzerano il flag): per questo "da verificare".
- Dove: `MainActivity.java:231-251` (riga 236), `MainActivity.java:74-95`.
- Correzione suggerita: reimpostare `internalLeave = false` in `onRequestPermissionsResult` e in `onWindowFocusChanged(true)` quando non c'è stata una vera uscita; oppure basare la decisione su un timestamp ("sono uscito per una schermata nostra negli ultimi N secondi") invece che su un flag.
- Prova su emulatore: `emulator-extra.sh` (sezione notifiche), da completare con negazione ripetuta.

**B4 - Il JS non protegge alcune chiamate al bridge; con un bridge che lancia eccezioni l'app si ferma a metà disegno**
- Perché conta: in `applyTheme` la chiamata `A.isNightMode()` non è dentro un `try` (`index.html:646`): se il bridge lanciasse un'eccezione, `render()` si interrompe prima di finire (la prova: 4 FAIL in `bridge-contract.js`, "bridge che lancia…"). Non guardati nemmeno `openUrl` (`index.html:965`), `copy` (969), `saveFile` (973), `A.openFile()` (1919), `notificationsAllowed` (1496/1606/1776), `hasLock`/`authenticate` (1962/1998). Con il codice Java attuale queste funzioni non lanciano (a parte `copy`, vedi sotto), quindi oggi il rischio è teorico; diventa reale se in futuro un metodo Java solleva un'eccezione (es. `ClipboardManager` con testo enorme, `SecurityException`).
- Dove: `index.html:646, 965, 969, 973, 1496, 1606, 1919, 1962, 1998`; lato Java i metodi `Bridge.copy` (riga 101: eccezione nell'`Runnable` sul thread UI = crash dell'app) e `Bridge.hasLock/notificationsAllowed` (nessun try/catch).
- Correzione suggerita: un piccolo helper `const bridge = (n, ...a) => { try { return A && A[n] ? A[n](...a) : undefined } catch (e) {} }` usato ovunque; in Java avvolgere il corpo di ogni metodo `@JavascriptInterface` in `try/catch (Exception)`.
- Quando il bridge manca o è `{}` l'app funziona (provato).

**B5 - Rinvio dei pagamenti segnati dalla notifica: finestra in cui un pagamento può perdersi**
- Perché conta: `Bridge.takePending` svuota subito la lista (`prefs.remove("pending")`, `Notifier.java:206-211`) e solo dopo il JS la applica e salva. Se l'app viene chiusa dal sistema in quei millisecondi, il pagamento segnato dalla notifica è perso (la notifica era già sparita). Caso molto raro.
- Dove: `Notifier.java:206-211`, `index.html:1058-1066`.
- Correzione suggerita: cancellare la lista solo dopo conferma dal JS (es. `ackPending()` chiamato da `applyPending` dopo `save()`), oppure rimuovere nel `save()` successivo.

**B6 - `BootReceiver` esportato**
- Perché conta: è corretto che riceva i broadcast di sistema, ma `exported="true"` lo rende raggiungibile da qualsiasi app. Il codice controlla l'azione (`BootReceiver.java:12-13`) quindi un'app esterna può solo costringere a rieseguire `reschedule` (innocuo). Non c'è danno concreto; i broadcast di sistema arrivano anche ai ricevitori non esportati.
- Dove: `AndroidManifest.xml:41`.
- Correzione suggerita: `android:exported="false"` (da verificare su emulatore che BOOT_COMPLETED e MY_PACKAGE_REPLACED arrivino ancora: dovrebbero).

**B7 - Contenuto delle notifiche visibile sulla schermata bloccata**
- Perché conta: titolo e testo contengono nomi degli amici e importi ("Da incassare: …"). Con il blocco app attivo l'utente si aspetta riservatezza, ma la notifica non imposta `setVisibility(VISIBILITY_PRIVATE)` con una `publicVersion` neutra. Se sul telefono la schermata bloccata mostra tutto il contenuto (impostazione di default su molti telefoni), chiunque vede nomi e importi.
- Dove: `Notifier.java:140-149`.
- Correzione suggerita: quando il blocco è attivo, `setVisibility(Notification.VISIBILITY_PRIVATE)` e `setPublicVersion(...)` con un titolo generico ("Promemoria quote"). Il bridge dovrebbe passare un flag `private` nel JSON (al momento non esiste).

**B8 - Controllo del host in `isAllowedExternal` basato su `android.net.Uri` (da verificare)**
- Perché conta: oggi gli URL vengono costruiti solo da `index.html` (WhatsApp `https://wa.me/…`, SMS `sms:…`), non da testo inserito dall'utente, e il filtro (`https` + host esattamente `wa.me`, oppure `sms`) è corretto contro i casi classici (`wa.me.evil.com`, `wa.me@evil.com`). `android.net.Uri.getHost()` ha però un comportamento storico diverso dai browser con il backslash (`https://evil.com\@wa.me`): l'host letto da Android sarebbe `wa.me` mentre un browser aprirebbe `evil.com`. Per sfruttarlo servirebbe poter chiamare `A.openUrl` con un URL a scelta, cioè un XSS nella pagina; in tal caso aprire un link è comunque il male minore. Per questo bassa e "da verificare".
- Dove: `MainActivity.java:153-162`.
- Correzione suggerita: rifiutare URL con `\` o caratteri di controllo e confrontare con espressione regolare stretta (`^https://wa\.me/[0-9]*(\?text=[A-Za-z0-9%._~-]*)?$`).

**B9 - Impostazioni WebView e superficie del bridge: nessun problema evidente, ma nessuna rete di sicurezza se la pagina avesse un XSS**
- Verificato (bene): JavaScript attivo, file access disattivato (`setAllowFileAccess(false)`, anche da URL file), content access disattivato, nessun `INTERNET`, nessuna navigazione esterna oltre `wa.me`/`sms:`, nessun `loadUrl` di contenuto remoto, mixed content e Safe Browsing non pertinenti (niente rete), nessun `setWebContentsDebuggingEnabled`. Tutti i 16 metodi del bridge sono usati (nessuno morto) e tutti i `public` hanno `@JavascriptInterface`.
- Rimane che `index.html` non ha una Content-Security-Policy (`grep` su `Content-Security`: niente) e usa `innerHTML` in 25 punti. Se uno di questi inserisse testo dell'utente (nome abbonamento o persona, etichetta di un promemoria, contenuto di un backup importato) senza escape, uno script iniettato potrebbe chiamare `Android.saveData`, `Android.saveFile`, `Android.openUrl`. L'audit web (`08-audit-web.md`) ha già guardato gli escape: qui lo segnalo solo come difesa in profondità.
- Correzione suggerita: `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src 'self'">` (da provare: lo script è inline, quindi 'unsafe-inline' serve; l'utilità è soprattutto bloccare risorse remote). **Da verificare** con l'emulatore.

**B10 - Compatibilità futura (Android 15/16, targetSdk 34)**
- Oggi su Android 14 e 15 l'app funziona come progettata (la CI la apre su 34 e 35). Cose che si romperanno o cambieranno quando si alzerà il `targetSdk` (Google Play lo richiede 35+ per nuove app; per l'installazione fuori Play non è obbligatorio):
  - `onBackPressed` è deprecato; dal targetSdk 36 il gesto "indietro predittivo" è attivo per default e `onBackPressed` non viene più chiamato: il tasto Indietro non chiuderebbe più i fogli del JS (`MainActivity.java:109-117`). Servirebbe `OnBackInvokedCallback` (API 33) con decisione asincrona del JS.
  - targetSdk 35: schermo a bordo pieno obbligatorio; `setStatusBarColor/setNavigationBarColor` (`Bridge.java:136,143`) smettono di avere effetto, i contenuti finiscono sotto le barre di sistema.
  - `startActivityForResult`/`onActivityResult` deprecati (funzionano ancora).
  - `USE_EXACT_ALARM` (`AndroidManifest.xml:19`): fuori da Play va bene; se mai si pubblica su Play, serve la dichiarazione "sveglia/calendario" e la politica può rifiutarla.
- `android:configChanges` (`AndroidManifest.xml:32`) non copre `locale`, `layoutDirection`, `fontScale`, `density`: cambiando lingua o dimensione del carattere, l'activity viene ricreata, la WebView ricaricata e (con blocco attivo) l'utente rivede l'entrata. Nessuna perdita di dati (tutto è salvato), solo scomodo.

### Verificato e a posto (nessun problema)
- Esportazioni e permessi: vedi tabella; SCHEDULE_EXACT_ALARM con `maxSdkVersion=32` + USE_EXACT_ALARM (Android 13+) + ripiego su `setAndAllowWhileIdle` se manca il permesso (`Notifier.java:57-66`): corretto per Android 12/13/14. POST_NOTIFICATIONS richiesto solo da API 33 (`MainActivity.java:235`, `Bridge.java:358`). Canale notifiche creato all'avvio e al boot.
- PendingIntent: tutti con `FLAG_IMMUTABLE` (obbligatorio da Android 12) e azioni diverse per notifica (`Notifier.java:155,164`).
- Notifiche con pulsanti: richiesta di sblocco su Android 12+ per "ha pagato" (`setAuthenticationRequired`, `Notifier.java:122-130`).
- Privacy recenti: Android 13+ `setRecentsScreenshotEnabled(false)` via riflessione (metodo pubblico, nessuna restrizione hidden-API), prima `FLAG_SECURE`; il JS richiama `setPrivacy(lockActive())` all'avvio (`index.html:2156`) e a ogni salvataggio (795). Sotto API 33 `FLAG_SECURE` blocca anche gli screenshot dell'utente mentre il blocco è attivo (scelta, ma poco intuitiva).
- Tasto Indietro: `window.onBack()` restituisce sempre un booleano; `true` chiude fogli/tutorial/torna a "Questo mese", altrimenti `finish()` (l'app viene chiusa e alla riapertura riparte con l'entrata: coerente con la privacy). Provato in `bridge-contract.js`.
- File di backup: nessun `<input type=file>` nell'interfaccia Android; si usa `ACTION_OPEN_DOCUMENT`/`ACTION_CREATE_DOCUMENT` (nessun permesso di archiviazione necessario, nessun `onShowFileChooser` da implementare). Il JS rifiuta senza errori file vuoti, JSON rotti, `{"v":2}`, `subs` non array e chiavi `__proto__` (provato).
- Contratto JS-Java: tutti i 16 metodi usati esistono, con lo stesso numero di argomenti; tutte le 9 callback `window.onXxx`/`toast` chiamate da Java esistono nel JS; i colori passati a `setBars` sono sempre `#RRGGBB` (accettati da `Color.parseColor`); `scheduleAll` riceve un array ordinato, con `at` intero nel futuro, ≤ 60 voci (Java ne accetta 64), azioni con `title` e `items[{s,m,p,a}]` (provato). Con bridge assente o `{}` l'app parte e funziona.

---

## 3. Cosa copre `.github/workflows/android-test.yml` e cosa manca

**Cosa fa:** su push a `main` (solo se cambia `android/**` o il workflow) o a mano, su emulatori Android 34 e 35 (google_apis, x86_64): installa `android/QuoteAbbonamenti.apk`, avvia `MainActivity` con `am start -W`, aspetta 12 secondi, salva screenshot e log (filtrato su `quoteabbonamenti|AndroidRuntime|FATAL|PackageManager|chromium`) e carica tutto in una release "android-prova".

**Quindi copre:** l'APK si installa; l'activity parte; si può vedere a occhio (screenshot) se la WebView mostra qualcosa.

**Cosa non controlla (non c'è nessuna asserzione, tutti i comandi hanno `|| true`):**
1. Il job risulta sempre verde, anche se l'installazione fallisce, l'app va in crash o lo screenshot è nero: nessun `grep`/`exit 1` su "Success", `FATAL EXCEPTION`, `Status: ok`.
2. Nessun test su Android 23 (minSdk), 29, 33 (POST_NOTIFICATIONS): i salti di comportamento più rischiosi (notifiche, FLAG_SECURE vs `setRecentsScreenshotEnabled`, allarmi esatti) non vengono provati. Mancano 31-33.
3. Nessuna interazione: niente tocchi, nessuna lettura dell'albero UI (`uiautomator dump`), quindi non si sa se `index.html` è stato caricato (potrebbe essere una pagina bianca).
4. Nessun controllo sul pacchetto: debuggable, permessi, esportazioni, `allowBackup`, `index.html` uguale al repository.
5. Niente notifiche/allarmi: non si verifica che gli allarmi vengano programmati (`dumpsys alarm`), né che il `BootReceiver` funzioni (`am broadcast BOOT_COMPLETED`), né il riavvio.
6. Niente flusso di import/export file, niente tasto Indietro, rotazione, tema scuro, blocco con PIN, recenti.
7. Parte solo su `main`, non sulle richieste di modifica; il filtro `paths` non include `index.html`, quindi una modifica solo a `index.html` (che finisce nell'APK) non lancia la prova. `permissions: contents: write` serve solo per la release.
8. Il test usa l'APK già costruito e firmato nel repository: la CI non ricostruisce l'APK, quindi non capisce se è aggiornato (finding M2).
9. `actions/checkout@v4` e `reactivecircus/android-emulator-runner@v2` non sono fissati a un commit (rischio di supply chain, bassa).

### Passi in più proposti
In `test/android/emulator-extra.sh` (non collegato alla CI; sintassi verificata con `bash -n`, **mai eseguito**):
installazione con verifica "Success"; non debuggable (`run-as` rifiutato); nessun INTERNET; ricevitori interni non raggiungibili dalla shell; avvio e controllo "nessun FATAL" e "nessun Uncaught" in console WebView; testo dell'interfaccia presente via `uiautomator`; POST_NOTIFICATIONS (Android 13+) concesso/revocato; allarmi presenti in `dumpsys alarm` e permesso esatto concesso (Android 12+); `BootReceiver` con `BOOT_COMPLETED`/`MY_PACKAGE_REPLACED` e con azione estranea; Indietro dalla home chiude l'activity; rotazione e tema notturno senza crash; schermata Recenti con PIN impostato (da guardare a occhio); persistenza dopo `force-stop`; `allowBackup`; reinstallazione sopra la stessa versione. Matrice consigliata: API 23, 29, 33, 34, 35.
Aggiungere inoltre al workflow: `test/android/run.sh` come primo passo (veloce, senza emulatore; vedrebbe M1 e M2) e far fallire il job se mancano "Success", `Status: ok` o compare `FATAL EXCEPTION`.

---

## 4. Note e limiti
- Nessun emulatore né telefono disponibile: tutto il comportamento Android reale (permessi a runtime, allarmi, recenti, riavvio, WebView) è letto dal codice e quindi i punti relativi sono indicati "da verificare" o con `emulator-extra.sh`.
- L'ambiente non ha `aapt`/`apkanalyzer`: ho usato `androguard` (installato in una cartella temporanea fuori dal repository).
- La cartella `test/funzionali/` esiste già (di un altro agente) e non è stata toccata.
