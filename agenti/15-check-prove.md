# 15. Check di tutte le prove automatiche

Commit provato: `dc53e5e` (uguale a `origin/main`). Nessun file di prodotto o di prova modificato, nessun commit, APK non ricostruito.
Ogni esecuzione singola è durata meno di 5 minuti (la più lunga 139 s).

## Risultati

| Suite | Passate | Fallite | Note |
|---|---:|---:|---|
| test/funzionali 01-19 | 1024 | 0 | |
| test/catalogo 01-03 | 263 | 0 | |
| test/lingue 01-09 (06c e 07 a pezzi) | 7730 | 0 | 6344 sono i controlli di 08-ios-logica |
| test/android (run.sh: apk-check, java-contract, bridge-contract, lingue) | 244 | **1** | fallimento nuovo, vedi sotto |
| test/sicurezza (7 parti) | 112 | 1 | nota e accettata: lock, orologio avanti di 1 h |
| test/robustezza 01 | 24 | 0 | |
| test/robustezza 02 | 160 | 0 | |
| test/robustezza 03 | 42 | 1 | nota e accettata: mp4 offline |
| test/robustezza 04 | 236 | 0 | |
| test/robustezza 05 | 80 | 2 | note e accettate: orientamento verticale, tasti PIN a 568x320 |
| test/ocr 01-04 | 139 | 0 | 04 eseguita davvero su WebKitGTK |
| **Totale in locale** | **10054** | **5** | 4 note, 1 nuova |
| iPhone (XCTest nella CI "App iPhone", fuori dal totale) | 139 | 0 | |

iOS: ultima esecuzione di "App iPhone" su main = run `51637171253`, commit `64afb34`, esito success, 139 prove XCTest senza fallimenti.
`dc53e5e` non l'ha fatta ripartire perché non tocca i percorsi che la attivano.

Android sull'emulatore (CI): run `51642924171` su `dc53e5e`, esito success.

## Fallimenti nuovi

### test/android/lingue.js: "messaggi per la pagina: esattamente l'elenco consentito"

- Riprodotto anche rieseguendo la prova da sola.
- Causa: `android/progetto/src/ch/quoteabbonamenti/app/MainActivity.java:383` mostra il messaggio "Nessuna app per scegliere un file" (aggiunto in `aceea37`, 4.1).
  La frase non è in `ALLOWED_TOASTS` della prova, e non è nemmeno in `lingue/fonte-it.json` né nei dizionari en, de, fr, es.
- È un **problema vero dell'app**, piccolo: chi usa l'app in inglese, tedesco, francese o spagnolo vede quel messaggio in italiano.
  Succede solo su un Android senza nessuna app capace di scegliere un file.
- Anche la prova andrà aggiornata (aggiungere la frase all'elenco consentito) insieme alla traduzione.
