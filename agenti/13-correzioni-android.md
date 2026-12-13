# 13 - Correzioni Android (branch correzioni-3.7)

Verifica generale: nel container non c'è nessun `android.jar` né `aapt` (cercato con `find / -name android.jar`), quindi **non ho potuto compilare**. Ho controllato solo la sintassi con `javac` semplice (gli unici errori sono i simboli Android mancanti, nessun errore di sintassi), `bash -n` sugli script e `yaml.safe_load` sul workflow. Nessun APK costruito, nessuna chiave creata, `index.html` e `ios/` non toccati, nessun commit.

## 1. Esclusione dal backup Google / trasferimento telefono
- `android/progetto/res/xml/backup_rules.xml` (nuovo, `full-backup-content`, Android 11 e prima) e `res/xml/data_extraction_rules.xml` (nuovo, Android 12+, sia `cloud-backup` sia `device-transfer`): escludono i domini root, file, database, sharedpref, external.
- `AndroidManifest.xml:21-24`: `android:allowBackup="false"` + `android:fullBackupContent` + `android:dataExtractionRules`.
- Motivo: i dati stanno in SharedPreferences ("quote") e nel localStorage della WebView (cartella dell'app), entrambi coperti dal backup automatico. Ho scelto le regole di esclusione esplicite (come richiesto) E anche `allowBackup=false` come cintura di sicurezza (copre anche backup via `adb` e i telefoni che ignorano le regole). Così "i dati restano solo sul telefono" vale davvero.
- Attenzione: `android:dataExtractionRules` è API 31, quindi `aapt` deve usare un `android.jar` >= 31 (vedi punto 4).
- Da provare su telefono vero: `adb shell bmgr backupnow ch.quoteabbonamenti.app` (deve dire che l'app non fa backup), e un trasferimento telefono-telefono con l'app installata: i dati non devono arrivare.

## 2. Notifiche sullo schermo bloccato
- Il lato Java sa se il blocco dell'app è attivo solo perché l'interfaccia chiama `setPrivacy(lockActive())` (all'avvio e a ogni salvataggio). `hasLock()` dice solo se il telefono ha un PIN di sistema, non se l'utente ha attivato il blocco dell'app: non è adatto.
- `Bridge.java:41`: `setPrivacy` ora salva il valore anche in SharedPreferences (`privacy`), perché dopo un riavvio l'interfaccia non c'è ma le notifiche programmate partono lo stesso.
- `Notifier.java:220-229`: se `privacy` è vero la notifica ha `VISIBILITY_PRIVATE` e una `publicVersion` con titolo "Quote Abbonamenti" e testo "Hai pagamenti da controllare" (nessun nome, nessun importo). Con blocco spento comportamento invariato.
- Per l'altro agente (impostazione "Nascondi importi nelle notifiche" in JS): il Java rispetta già `setPrivacy`. Se vuole nascondere gli importi anche con blocco spento deve passare un flag separato (non esiste ancora); oggi basta che il JS non cambi il significato di `setPrivacy(lockActive())`.
- Da provare: blocco app attivo, telefono con PIN, schermo spento: la notifica mostra solo il testo generico; sbloccando si vede tutto. Impostazioni telefono "Notifiche sulla schermata di blocco: mostra contenuti sensibili" può cambiare il risultato. Con blocco app spento si deve vedere il testo completo.

## 3. Notifiche dopo riavvio/aggiornamento e "Ricordamelo domani"
- `Notifier.java:76-122`: `scheduleAll(c, json, catchUp)`. Dopo riavvio o aggiornamento (`reschedule`, `BootReceiver`) le voci già scadute da meno di 48 ore (`GRACE_MS`) e non ancora mostrate non vengono più scartate: partono 5 secondi dopo, scaglionate di 2 secondi. Una voce mostrata viene ricordata (`markFired`, `Notifier.java:~125`, elenco `fired`, max 200) così non riappare a ogni riavvio. Le chiamate normali dal JS (`Bridge.scheduleAll`) mantengono il comportamento di prima (scadute scartate).
- Snooze: la voce era già salvata come `s_<ora>` ma nessuno la riarmava dopo il riavvio. `Notifier.reschedule` (riga 134) ora scorre le chiavi `s_*` e ripianifica la sveglia (se già scaduta, tra pochi secondi; se più vecchia di 7 giorni la elimina). Estratto `snoozeIntent` (riga 248) per usare lo stesso PendingIntent.
- Da provare: programmare una notifica a +3 minuti, spegnere il telefono per 5 minuti, riaccendere: deve comparire una volta sola; riavviare di nuovo: non deve ricomparire. Toccare "Ricordamelo domani", riavviare: la notifica deve arrivare il giorno dopo (per provare in fretta, cambiare l'ora di sistema +1 giorno).

## 4. Processo WebView, BootReceiver, versione
- `MainActivity.java:~68-84`: `onRenderProcessGone` (API 26): toglie e distrugge la WebView e chiama `recreate()`; se succede due volte entro 30 secondi fa `finish()` per evitare un ciclo. L'interfaccia riparte dallo sblocco; i dati sono nelle preferenze quindi non si perdono. `onBackPressed` gestisce `web == null`.
  - Richiede compilazione con `android.jar` >= 26 (la firma usa `RenderProcessGoneDetail`); a runtime su API 23-25 il metodo non viene mai chiamato. Per questo `build.sh` ora usa di default `platforms/android-34` ed esce con un messaggio chiaro se manca (`ANDROID_JAR` per cambiarlo). minSdk resta 23. Rischio: non ho potuto provare `aapt`/`dalvik-exchange` con un jar recente; se `aapt` (v1) dà problemi con il jar 34, provare il 31/33 o `aapt2`.
- `AndroidManifest.xml:43`: `BootReceiver` ora `exported="false"`. Verifica (da documentazione, non provato qui): BOOT_COMPLETED e MY_PACKAGE_REPLACED sono broadcast inviati dal sistema (uid di sistema) e il sistema può consegnare a receiver non esportati; `exported=true` serviva solo a lasciare chiamare il receiver da altre app, cosa indesiderata. Da provare: riavvio con l'app installata, la notifica programmata deve funzionare (punto 3 lo prova già); `adb shell am broadcast -a android.intent.action.BOOT_COMPLETED -n ch.quoteabbonamenti.app/.BootReceiver` da una shell non root deve essere rifiutato.
- Versione: `build.sh` ora imposta `--version-name "${VERSION_NAME:-3.7}"` (prima `1.0.$VC`); il commento in `AndroidManifest.xml:5` e l'uso in `build.sh:4,19` documentano **VERSION_CODE=31** per la 3.7. Il build va lanciato con `VERSION_CODE=31`.

## 5. Workflow `android-test.yml`
- Nuovo `.github/scripts/android-prova.sh` (chiamato dal workflow, perché `android-emulator-runner` esegue ogni riga come comando separato). Senza `|| true` sui passi essenziali: installazione (`adb install`), pacchetto presente, `am start -W`, processo vivo dopo 12 secondi (`pidof`), nessun `FATAL EXCEPTION` / ANR nel logcat, MainActivity in primo piano. Ogni controllo fallito scrive "FALLITO: ..." nel log e lo script esce con errore, quindi il job diventa rosso.
- Screenshot e logcat vengono sempre raccolti (`trap ... EXIT`); questi restano "best effort" perché sono solo diagnostica. Il passo di pubblicazione risultati resta `if: always()` ma il caricamento ora emette un `::warning::` se fallisce. Il filtro `paths` include anche lo script.
- Non provato su GitHub (nessun accesso). Nota: il workflow prova l'APK già presente in `android/QuoteAbbonamenti.apk`, non quello con queste correzioni, finché non viene ricostruito e firmato.

## Da fare / da provare su telefono vero
1. Ricostruire con `ANDROID_JAR` >= 31 e `VERSION_CODE=31`, firmare con la chiave originale (non disponibile qui) e installare come aggiornamento sopra la 30 (i dati devono restare).
2. Provare i test dei punti 1, 2, 3 sopra, più: uccidere il processo WebView (`adb shell pkill -f sandboxed_process` / "Android System WebView" da Impostazioni > Arresta) con l'app aperta: deve ricomparire la schermata di sblocco, senza chiudersi.
3. Verificare che il pacchetto compili davvero: non l'ho potuto fare.
