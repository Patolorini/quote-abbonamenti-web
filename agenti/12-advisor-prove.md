# Advisor (Opus): decisioni sulle prove 3.6

Fonti: `11-prove-funzionali.md`, `11-prove-sicurezza.md`, `11-prove-robustezza.md`, `11-prove-ios.md`, `11-prove-android.md`.
Nessun problema critico: nessun XSS, nessun crash, nessun aggiramento grave del blocco.

## Priorità 1: dati persi o sbagliati (da fare subito)
1. **Salvataggio che fallisce in silenzio** (web `save()`, quota localStorage): avvisare con un messaggio chiaro e non mostrare la spunta come salvata. Su Android i dati vanno anche nel bridge, quindi il rischio è soprattutto web/PWA.
2. **Cambiare periodicità/rata riscrive il passato** (funzionali #2): salvare `cycle`, `renewal`, `split` nello storico come già succede per totale e membri.
3. **Promemoria in pausa riattivato al salvataggio** (funzionali #1).
4. **`billingDay` ricalcolato salvando senza modifiche** (funzionali #4).
5. **Data d'inizio che slitta col fuso orario** (web funzionali #3, iOS #2): salvare la data come giorno (AAAA-MM-GG) o a mezzogiorno; su iOS una data mancante diventa "oggi" come sul web, non 1970.
6. **Import iPhone più severo del web** (iOS #1): un campo mancante non deve cancellare persone o pagamenti.
7. **Importi enormi** bloccano le Statistiche (sicurezza + robustezza): limite massimo sul costo (es. 100 000) e passo dell'asse calcolato.

## Priorità 2: blocco e privacy
8. **Blocco che sparisce rientrando entro ~1 s** (sicurezza, `openLock`).
9. **60 s senza PIN dopo il selettore file annullato**: chiudere la finestra di quiete quando il selettore ritorna.
10. **Notifiche con nomi e importi sullo schermo bloccato** (iOS + Android): opzione "Nascondi importi nelle notifiche", attiva di default quando c'è il blocco.
11. **Backup Google su Android** (`allowBackup`): rivedo la decisione dell'audit precedente. Il README promette "i dati restano solo sul telefono": aggiungere regole di esclusione (`dataExtractionRules`/`fullBackupContent`) oppure correggere il README. Consiglio: escludere.
12. **Hash del PIN debole**: resta una barriera visiva (lo diciamo chiaro). Hash più lento (PBKDF2 con sale) con migrazione `p2$`, il PIN esistente deve continuare a funzionare. Orologio: contare i tentativi anche all'indietro (se l'ora torna indietro, l'attesa riparte).

## Priorità 3: accessibilità e velocità
13. Righe toccabili raggiungibili da tastiera e lettore di schermo (`role="button"`, `tabindex`, Invio/Spazio).
14. Togliere `maximum-scale=1` (zoom).
15. Fogli: nome del dialogo, Esc chiude, focus intrappolato e restituito.
16. Etichette sui `select`; contrasti `ink2`, `ok`, `late` portati a 4,5:1; testo sul pulsante scelto in base al contrasto.
17. Velocità con molti dati: memorizzare i calcoli di `sequence`/`peopleFor` per render.
18. "Riduci movimento" anche per apertura del blocco, tutorial, scuotimento.

## Priorità 4: piccoli
`parseAmount` ("1.000", "CHF 5,75", "1.234,50" su web e iOS), numero di telefono con due numeri, `tutorialSeen` mancante nell'import, anteprima notifica, due schede aperte (evento `storage`), copia di sicurezza dei dati illeggibili prima di sovrascriverli, service worker con timeout di rete (3 s) e ricaduta sulla cache anche per 5xx, icona maskable in precache, stringa "versione 1.0" su Android, Android `onRenderProcessGone`, `BootReceiver` e riprogrammazione degli allarmi dopo il riavvio, CI Android che non nasconde gli errori (`|| true`).

## Rimandato
CSP con script separato; orientamento orizzontale; localStorage condiviso su github.io (serve un dominio proprio).

## Vincoli per chi corregge
Formato del backup JSON invariato e compatibile tra web, Android e iOS; il PIN esistente deve continuare a funzionare; i test in `test/` devono restare verdi (i FAIL attuali devono diventare PASS).
