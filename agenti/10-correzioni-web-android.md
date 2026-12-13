# 10 - Correzioni web, Android e repository (sviluppatore)

Data: 2026-12-13. Base: `09-advisor-sicurezza.md`. Nessun commit, nessun push. `ios/` non toccata. APK non firmato né prodotto.

## Cosa è stato fatto
**Web (`index.html`, `sw.js`)** - partendo da `advisor/patch.py` (applicato al file attuale, tutte le sostituzioni hanno trovato esattamente 1 corrispondenza).
- W-1 validazione in `sanitize()` (accent esadecimale, theme/back/fu/lockDelay, pagamenti, contatti, promemoria, `hasOwn(CATS)`, `dropBadKeys` in `load()` e `openBackup()`, anteprima import, guardia in `THEME_ICON.predefinito`).
- W-2 rinomina persona (pagamenti e numero seguono; `_k` in `editSub`). Logica inline nel salvataggio invece della funzione `followRename` (stesso algoritmo del riferimento).
- W-3 `intlDigits` + SMS senza destinatario se il numero non è valido.
- W-4 blocco anche con foglio aperto, con `quiet()` su selettore file, condivisione, WebAuthn create/get.
- W-5 `setInert()` su `app`, `sheet`, `tut` mentre il blocco è visibile.
- W-6 versione mostrata: "versione web 3.6" (richiesta del direttore, al posto di 3.5.4).
- W-7 `sw.js`: VERSION `quote-v33`, cancella solo cache `quote-*`, non mette in cache risposte non ok / non basic / con query, fallback offline con `ignoreSearch` per le navigazioni.
- Deviazione dal riferimento: aggiunto `quietEnd()` (dopo `credentials.create/get` la finestra "quiet" si accorcia a 600 ms). Motivo: con il riferimento, dopo uno sblocco Face ID la finestra restava aperta 60 s e `test-lock.js` falliva ("ritorno nell'app: blocco visibile" restava false, poi timeout su `#usePinBtn`). È un difetto reale: un'uscita subito dopo Face ID non avrebbe bloccato. Corretto il codice, non il test. Selettore file e condivisione mantengono i 60 s.

**Android (`android/progetto/`)**
- A-1 `isAllowedExternal` (solo `https://wa.me/...` e `sms:`), controllo in `openExternal`, `CATEGORY_BROWSABLE`, controllo in `shouldOverrideUrlLoading`.
- A-2 `setAllowFileAccess(false)` + `FileAccessFromFileURLs`/`UniversalAccessFromFileURLs` false.
- A-3 `BootReceiver` reagisce solo a `BOOT_COMPLETED` e `MY_PACKAGE_REPLACED`. Manifest invariato (nessuna modifica prevista).
- A-4 `build.sh`: copia `../../index.html` e `../../tutorial.mp4` in `assets/www/` (passo 0/5); `VERSION_CODE` obbligatorio; se manca il keystore si ferma con messaggio (niente `keytool -genkeypair`); `KS_PASS` obbligatorio e letto solo dall'ambiente (nessuna password nel repository). `LEGGIMI.md` aggiornato (comando `VERSION_CODE=30 KS_PASS=… ./build.sh`, `assets/` generata dallo script).
- Ricostruzione dell'APK (passo 5 di A-4) NON fatta: spetta al direttore.

**Repository** - R-1: creato `/home/user/quote-abbonamenti-web/.gitignore` (keystore/, build/, assets/ di `android/progetto`, `*.jks`, `*.keystore`). R-2 (cambio password del keystore) è un'azione locale sul computer con la chiave: non eseguibile qui, da fare dal direttore.

## Esiti dei test
- `advisor/verify.js` (porta 8812): XSS accent -> `window.__x` indefinito, accent `#0F8A7A`; `url()` neutralizzato; tutti i casi malformati (accent numerico, cat constructor/__proto__, pagamento senza `on`/`true`/importo stringa/mese null, promemoria non validi, contatto numerico, `__proto__` in radice) -> 5 schede disegnate, CSV ok, prototipi intatti, zero pageerror; telefono: tutti i valori attesi (`+41 (0)79…`->41791234567, `791234567`->"", `javascript:`->"" ecc.); rinomina: arretrati vuoti in tutti e 3 i casi, contatto seguito; blocco con foglio aperto: visibile, inert, focus nel blocco, foglio ancora aperto dopo lo sblocco, `quiet` OK (primo giro non blocca, secondo sì); roundtrip true.
- `rename2.js`: arretrati [], contatto `marco r.` = +41791234567.
- `swtest.js`: chiavi cache `quote-v33` + `other-app-v1`; solo i 6 file di FILES in cache; offline app ok, `?utm=1` ok, risorsa mancante = errore di rete.
- `run-tests.sh 8811` (finale): themes, lock, intro, arrears, start, subrem, tutorial, rem-past, web-iphone, android-ui tutti "ERRORI: nessuno"/"ERRORI []".
- `test-pinpersist.js` e `test-backuplock.js` (server su 8812): esiti attesi (attesa dopo 5 errori mantenuta dopo ricarica, scaduta -> sblocco; backup non contiene il blocco; dopo import PIN e tema conservati).
- Android: `aapt package` (solo R.java, in scratchpad) + `javac -source 8 -target 8 -bootclasspath android-23.jar` -> compila, nessun errore (solo nota di deprecazione preesistente); 24 classi generate in `scratchpad/dev2/javac`.
- `build.sh`: senza `VERSION_CODE` si ferma; con `VERSION_CODE=30` e senza keystore si ferma con il messaggio al passo 5/5 (nessun APK). `.gitignore`: un `keystore/prova.jks` di prova non compare in `git status`. Cartelle `assets/` e `build/` generate dal test rimosse.
- Non eseguiti (richiedono APK/dispositivo/emulatore): `apksigner verify`, `aapt dump badging`, workflow emulatore, prove su telefono, T-COMPAT con iPhone.

## Note per il direttore
- Per rilasciare l'APK: `cd android/progetto && VERSION_CODE=30 KS_PASS=<password> ./build.sh` (serve `keystore/quote-abbonamenti.jks` originale), poi copiare in `android/QuoteAbbonamenti.apk` e verificare certificato `adf2669e…a3e6`.
- `sw.js` VERSION `quote-v33`; versione web mostrata 3.6.
