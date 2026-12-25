# Remabo per Android

App per Android 6.0 o successivo (consigliato Android 10+). Il file da installare è `build/QuoteAbbonamenti.apk`.

## Installare l'APK sul telefono
1. Copia `QuoteAbbonamenti.apk` sul telefono (per esempio mandandolo a te stesso su WhatsApp/Telegram/email, oppure su Google Drive).
2. Toccalo per aprirlo. Android chiede di consentire l'installazione da quella app (es. "File" o "Chrome"): tocca **Impostazioni › Consenti da questa fonte**, poi torna indietro e tocca **Installa**.
3. **Google Play Protect** può avvisare che l'app non è conosciuta (è normale per le app installate fuori dal Play Store): tocca **Altri dettagli › Installa comunque**.
4. Al primo avvio l'app chiede il permesso per le **notifiche**: rispondi **Consenti**, altrimenti i promemoria non arrivano.

### Se le notifiche non arrivano
Alcuni telefoni (Xiaomi, Huawei, Oppo, OnePlus, Samsung con il risparmio energetico) chiudono le app in secondo piano e bloccano i promemoria. Vai in **Impostazioni › App › Remabo › Batteria** e scegli **Nessuna limitazione** (o "Non ottimizzare"). Su Xiaomi attiva anche **Avvio automatico**.

## Cosa fa
- **Questo mese**: chi ti deve quanto, con le spunte per i pagamenti, scadenze e ritardi in rosso, pulsanti **WhatsApp**, **SMS** e **Copia** con il messaggio già scritto (con scritto dove ricevere i soldi), numero di telefono per persona.
- **Abbonamenti**: mensili, trimestrali, semestrali o annuali (rate mensili o tutto al rinnovo, con l'ultima rata che corregge l'arrotondamento), tipo con icona, persone e quote, "Dividi in parti uguali", storico dei prezzi ("Vale da…"), giorno di addebito, preavviso di disdetta e prova gratuita.
- **Statistiche**: la tua spesa al mese e all'anno, quanto risparmi, spesa per tipo, incassi degli ultimi 6 mesi, puntualità di ognuno, abbonamenti più cari.
- **Promemoria**: calendario vero (mesi da 28–31 giorni, fine settimana), ogni mese o una volta sola, fine dopo N volte o in una data, ora e titolo, per tutti o alcuni abbonamenti, anteprima della notifica.
- **Notifiche**: promemoria, sollecito automatico dopo 3–14 giorni a chi non ha pagato, avviso prima del rinnovo o della fine della prova. Tenendo premuta la notifica: **"Marco ha pagato"**, **"Hanno pagato tutti"**, **"Ricordamelo domani"** (da Android 12 serve sbloccare il telefono per segnare un pagamento). Le notifiche vengono riprogrammate anche dopo il riavvio del telefono.
- **Accesso**: all'apertura chiede l'impronta, il volto o il PIN del telefono (si può disattivare o ritardare di 1–5 minuti). Schermata d'entrata animata.
- **Impostazioni**: 6 temi, chiaro/scuro/automatico, dove ricevere i soldi e firma, sollecito automatico, **backup** (esporta/importa un file, da salvare per esempio su Google Drive) ed **esportazione dei pagamenti per Excel (CSV)**.
- **Dati di esempio** per provare l'app, cancellabili da Impostazioni › Dati.

I dati restano **solo sul telefono**: l'app non ha nemmeno il permesso di usare internet. Esporta ogni tanto un backup.

## Differenze rispetto alla versione iPhone
- Niente **widget** sulla schermata Home (per ora).
- Niente sincronizzazione **iCloud**: per passare a un altro telefono usa Esporta/Importa backup.
- Lo sblocco usa la schermata di sistema di Android (impronta, volto o PIN).

## Ricompilare l'APK (per sviluppatori)
Servono un JDK (8 o successivo) e, su Ubuntu/Debian, i pacchetti:
```
sudo apt install android-sdk-platform-23 aapt dalvik-exchange apksigner zipalign
```
Poi:
```
VERSION_CODE=41 VERSION_NAME=4.0.2 KS_PASS=… ./build.sh
```
`VERSION_CODE` è obbligatorio e deve essere maggiore di quello installato (la 4.0.2 è la 41; la prossima almeno 42). Lo script copia l'interfaccia dalla radice del repository
(`index.html`, `tutorial.mp4` e i video nelle altre lingue `tutorial-<en|de|fr|es>.mp4`) in `assets/www/`: la cartella `assets/` viene creata dallo script e non va committata (è in `.gitignore`).
Se manca il keystore lo script si ferma: non ne crea uno nuovo.
L'interfaccia è `index.html` nella radice del repository (HTML e JavaScript), la parte Android in `src/` (Java, nessuna libreria esterna).
Per provare l'interfaccia basta aprire `index.html` nel browser del computer.

### Chiave di firma — importante
`keystore/quote-abbonamenti.jks` (non è nel repository; la password si passa con la variabile `KS_PASS`) firma l'APK. **Conservala**: per installare un aggiornamento sopra la versione già installata (senza perdere i dati) l'APK nuovo deve essere firmato con la stessa chiave. Se pubblichi sul Play Store, crea una chiave tua con una password segreta.

## Pubblicare sul Google Play Store
Serve un account Google Play Console (25 USD una volta sola). Il Play Store richiede un pacchetto AAB con target Android recente e la compilazione con Android Studio: questo progetto è pensato per l'installazione diretta dell'APK. Per il Play Store conviene importare `assets/` e `src/` in un progetto Android Studio.

## Chiave di firma (dalla 3.8)
Dalla versione 3.8 (versionCode 32) l'APK è firmato con una **chiave nuova**: la vecchia è andata persa.
Impronta SHA-256 del certificato: `98:CB:68:25:EE:23:E9:7B:54:A0:2B:92:D9:7E:54:AA:B4:9B:00:72:20:2F:06:E6:A6:83:3E:3E:16:CC:F1:AD`.
Chi aveva una versione precedente deve esportare il backup, disinstallare, installare la 3.8 e importare il backup.
Il keystore e la sua password **non** sono nel repository: li conserva il proprietario dell'app.
Per compilare: copiare il keystore in `keystore/quote-abbonamenti.jks` e lanciare `VERSION_CODE=41 VERSION_NAME=4.0.2 KS_PASS=… ./build.sh` (la 4.0.2 è la 41; la prossima almeno 42).
