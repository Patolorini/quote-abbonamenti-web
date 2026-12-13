# Prove funzionali end-to-end: Quote Abbonamenti web 3.6

Data: 2026-12-13. Branch `prove-3.6`. File provati: `index.html`, `sw.js`. Nessun file del sito è stato modificato.
Script: `test/funzionali/` (Node + Playwright, Chromium). Esecuzione: `bash test/funzionali/run.sh` (circa 4 minuti, stampa PASS/FAIL per ogni controllo e un riepilogo).

Come ho provato: l'app gira da un piccolo server locale (così il service worker funziona), con fuso Europe/Zurich e orologio finto (`page.clock`, di norma lunedì 15 giugno 2026, ore 10:00). Le azioni passano dall'interfaccia (tocchi, campi, fogli). Per i calcoli delle date ho chiamato anche le funzioni dell'app dalla pagina. Per Android ho usato un finto `window.Android` che registra le chiamate (openUrl, copy, scheduleAll...).

Risultato complessivo: **479 controlli PASS, 12 FAIL**. I 12 FAIL corrispondono a **9 problemi** reali (tutti riverificati sul codice, nessun errore di test rimasto). Nessun errore in console in nessuna prova.

## Riepilogo per area

| Area | Esito | Script |
|---|---|---|
| Primo avvio, entrata automatica, tutorial, dati di esempio | ✅ | 01 |
| Aggiungi, modifica, elimina abbonamento; mensile, 3, 6 e 12 mesi; rate e "tutto al rinnovo"; storico prezzi | ✅ (1 problema: quote > costo) | 02 |
| Parti uguali e personalizzate, arrotondamento a 0.05, somme che tornano (8 combinazioni) | ✅ | 02 |
| Segna pagato / non pagato, "Segna tutto pagato", arretrati, navigazione mesi | ✅ | 03 |
| Scadenze e ritardi, 31 del mese, 29 febbraio 2028, fine settimana, cambio anno, mezzanotte | ✅ | 03, 04 |
| WhatsApp / SMS / Copia, normalizzazione numeri, testo del messaggio | ✅ (1 problema minore) | 05 |
| Promemoria (calendario, ripetizione, fine, pausa, elimina, creato dall'abbonamento) | ✅ (2 problemi) | 06, 12 |
| Notifiche pianificate (ponte Android finto), solleciti, rinnovi, prove gratuite | ✅ | 05, 15 |
| Statistiche (KPI, ciambella, barre, puntualità, più cari) | ✅ | 07 |
| Temi (7), chiaro/scuro, colore principale, colore su misura, sfondo | ✅ | 07, 13 |
| Backup: esporta, cancella, importa, esporta di nuovo (identico), file non validi e ostili | ✅ (1 problema minore) | 08, 14 |
| CSV (BOM, intestazione, ordine, virgolette, formule Excel) | ✅ | 08 |
| Rinomina persona (pagamenti e numero seguono) | ✅ (vedi nota sotto) | 08 |
| PIN: creazione, rifiuto codici facili, sbaglio, attesa 30 s / 1 / 5 / 15 min, ricarico, ritardo di blocco, cambio, disattivazione | ✅ | 09 |
| Offline con service worker, cache, URL con query | ✅ | 10 |
| Mobile 360x740, 390x844, 320x568, 844x390, chiaro e scuro: nessun overflow orizzontale in 5 schede e 3 fogli | ✅ | 11 |
| Robustezza: localStorage bloccato o corrotto, dati vecchi, 7 temi x 2 modi x 5 schede, tasto Indietro Android | ✅ | 13 |
| Fusi orari, due schede aperte, backup vecchio | ❌ (3 problemi) | 13, 14 |

## Problemi trovati (ordinati per gravità)

### 1. Media: salvare l'abbonamento riattiva un promemoria messo in pausa
- Riproduzione: crea un promemoria solo per Netflix, mettilo in pausa (interruttore in Promemoria). Apri Netflix in Abbonamenti, cambia solo il nome, Salva.
- Atteso: il promemoria resta in pausa. Nel foglio l'interruttore "Promemoria ogni mese" dovrebbe risultare spento.
- Ottenuto: nel foglio l'interruttore è acceso e dopo Salva il promemoria è di nuovo attivo (`on: true`). Se poi si spegne l'interruttore nel foglio, il promemoria viene cancellato.
- Righe: `index.html:1305` (`rem = ownRem ? {..., on: true}`) e `index.html:1494` (`Object.assign(ownRem, {..., on: true, ...})`).
- Correzione suggerita: `on: ownRem.on` in entrambe le righe. Se il promemoria è in pausa, mostrare l'interruttore spento e, al Salva, non toccare `on`.
- Prove: `12-casi-limite.js` (2 FAIL).

### 2. Media: cambiare periodicità o mese di rinnovo riscrive anche i mesi passati
- Riproduzione: abbonamento mensile da marzo, con Anna che ha pagato marzo, aprile e maggio (6.00). Modificalo: "Anno", rinnovo settembre, "Tutto al rinnovo", costo 72, quota 36, Salva.
- Atteso: marzo, aprile e maggio restano com'erano (6.00 pagati).
- Ottenuto: `cycle`, `renewal` e `split` non finiscono nello storico (`history` conserva solo totale e membri). Il nuovo ciclo vale per tutti i mesi: maggio non elenca più nessuno. I pagamenti restano in `S.payments` ma non si vedono più né in Questo mese né nelle statistiche. Compaiono solo nel CSV.
- Righe: `index.html:1469` (`out = {...d, ...}`; la `history` ha solo `total` e `members`), `index.html:803-818` (`terms`, `dueShare`, `isRenewal` leggono `sub.cycle` e `sub.split` correnti).
- Correzione suggerita: mettere `cycle`, `renewal` e `split` dentro le voci di `history` e leggerli con `terms()`. In alternativa avvisare nel foglio che il cambio vale anche per il passato.
- Prova: `12-casi-limite.js` ("cambio periodicità...").

### 3. Media/bassa: cambio di fuso orario, arretrato "fantasma" e giorno spostato
- Riproduzione: abbonamento creato il 1 giugno a Zurigo (`createdAt` = `2026-05-31T22:00Z`, mezzanotte locale). Apri l'app con il telefono su un fuso a ovest (New York, test con America/New_York), oppure ripristina un backup lì.
- Atteso: l'abbonamento parte da giugno.
- Ottenuto: per il fuso nuovo `createdAt` cade il 31 maggio. Maggio mostra Marco "in ritardo di 15 giorni", giugno mostra "1 mese arretrato · CHF 20.00" e il messaggio WhatsApp chiede anche maggio. Se si apre il foglio e si salva, il giorno di addebito diventa 31 (vedi anche problema 4).
- Righe: `index.html:897` (confronto di `startOfDay(new Date(createdAt))` col mese), `index.html:1294` e `index.html:1471` (`createdAt` salvato come istante ISO di mezzanotte locale).
- Correzione suggerita: salvare l'inizio come data senza fuso (`"2026-06-01"`) oppure come mezzogiorno locale (`new Date(y, m, d, 12)`), così ogni fuso da -11 a +11 vede lo stesso giorno.
- Prova: `13-robustezza.js` (2 FAIL).

### 4. Media/bassa: salvare un abbonamento esistente cambia il giorno di addebito
- Riproduzione: Impostazioni, "Carica dati di esempio". In Abbonamenti apri Spotify Family (addebito il 5, `billingDay: 5`, creato il 1°) e premi Salva senza toccare nulla.
- Atteso: `billingDay` resta 5.
- Ottenuto: diventa 1, perché `billingDay` viene sempre ricalcolato da `startDate.getDate()`. Cambiano il rinnovo e gli avvisi pianificati. Succede anche con i dati di esempio dell'app (Spotify 5, Microsoft 365 il 15, entrambi creati il 1°) e con ogni backup vecchio in cui giorno di creazione e giorno di addebito differiscono.
- Righe: `index.html:1404` (`d.billingDay = startDate.getDate()`), `index.html:1469` (`billingDay: startDate.getDate()`). Gli esempi sbagliati sono in `loadSample` (`billingDay: 5`, `billingDay: 15`).
- Correzione suggerita: ricalcolare `billingDay` solo se l'utente cambia la data di inizio (`startDate.getTime() !== origDate.getTime()`), altrimenti tenere `sub.billingDay`. In alternativa correggere i dati di esempio (creati il 5 e il 15).
- Prova: `12-casi-limite.js` (2 FAIL).

### 5. Bassa: due schede o finestre aperte si sovrascrivono
- Riproduzione: apri l'app in due schede dello stesso browser. Nella A aggiungi un abbonamento. Nella B (che ha ancora lo stato vecchio) cambia qualsiasi cosa, per esempio un numero di telefono.
- Atteso: nessuna perdita dei dati.
- Ottenuto: la B scrive il suo stato completo e l'abbonamento della A sparisce (`subs.length` 0). Non c'è nessun ascolto dell'evento `storage`.
- Righe: `index.html:791-797` (`save()` scrive tutto `S`); manca `window.addEventListener("storage", ...)`.
- Correzione suggerita: sull'evento `storage` per `qa.data.v1` ricaricare `S` e ridisegnare. In alternativa, prima di salvare, confrontare una versione o `updatedAt` e riunire i dati.
- Prova: `14-extra.js`.

### 6. Bassa: importando un backup vecchio il tutorial riparte
- Riproduzione: importa un backup senza `settings.tutorialSeen` (versioni vecchie) e riapri l'app.
- Atteso: nessun tutorial, perché ci sono già dei dati (è la regola di `load()`).
- Ottenuto: il tutorial riappare ("Fatto"). L'import parte da `DEFAULT().settings` con `tutorialSeen: false` e, dopo `save()`, quel valore `false` è esplicito, quindi `load()` non applica più la regola.
- Righe: `index.html:1917` (import) contro `index.html:786` (regola in `load()`).
- Correzione suggerita: nell'import, se `j.settings.tutorialSeen === undefined` impostare `S.settings.tutorialSeen = S.subs.length > 0`.
- Prova: `14-extra.js`.

### 7. Bassa: quote che superano il costo si possono salvare
- Riproduzione: nuovo abbonamento, costo 10, persona Zed con quota 15.
- Atteso: Salva bloccato. Ottenuto: compare solo l'avviso "Le quote superano il costo di CHF 5.00" ma Salva resta attivo. Nel mese Zed deve pagare 15 su un abbonamento da 10. La tua parte è tagliata a 0 con `Math.max(0, ...)` e nasconde l'errore.
- Righe: `index.html:1464` (`validate` controlla solo nome, costo e duplicati).
- Correzione suggerita: aggiungere `&& others <= d.total + 0.001` a `validate`.
- Prova: `02-abbonamenti.js`.

### 8. Bassa: il campo numero accetta due numeri e li unisce
- Riproduzione: in Impostazioni scrivi `079 123 45 67 / 078 999 88 77` per una persona e premi WhatsApp.
- Ottenuto: `intlDigits` restituisce `417912345670789998877` (21 cifre) e il link `wa.me/417912345670789998877` è sbagliato. Ho verificato che +41, 0041, 079, "(0)", trattini e punti funzionano (18 formati). Le stringhe senza prefisso con "(0)" davanti (`(0)79 123 45 67`) e i numeri senza zero iniziale (`333 1234567`) restituiscono vuoto, quindi il link non ha numero (comportamento sicuro).
- Righe: `index.html:918-922`.
- Correzione suggerita: scartare i risultati con più di 15 cifre (limite E.164): `return r.length >= 8 && r.length <= 15 ? r : ""`.
- Prova: `05-messaggi-numeri.js`.

### 9. Bassa: l'anteprima della notifica non si aggiorna col titolo
- Riproduzione: Nuovo promemoria, scrivi "Chiedi i soldi" nel campo "Titolo della notifica".
- Atteso: l'anteprima "Come arriverà la notifica" mostra quel titolo. Ottenuto: resta "Da incassare: CHF 15.00" finché non si tocca un altro controllo (che ridisegna).
- Righe: `index.html:1741` (il listener `input` aggiorna `d.label` ma non l'anteprima).
- Correzione suggerita: aggiornare direttamente il testo di `.notif b` nel listener, senza ridisegnare (altrimenti si perde il focus nel campo).
- Prova: `06-promemoria.js`.

## Osservazioni (non sono bug)
- **Rinomina di una persona.** I pagamenti seguono la persona solo dal mese di validità scelto. Se nel mese corrente c'è già un pagamento, il cambio parte per default dal mese prossimo (`eff = 1`): giugno resta con il vecchio nome, luglio col nuovo. Con "Questo mese" il pagamento di giugno e il numero seguono il nuovo nome. I mesi prima restano col nome vecchio (storico corretto, ma un errore di battitura resta nei mesi passati). L'intervallo di "Vale da" va da 6 mesi fa a 12 avanti.
- **Mezzanotte con l'app aperta.** Il mese mostrato non avanza (resta Dicembre dopo il 1° gennaio) e compare "Oggi". È voluto ("resta sul mese scelto"). I ritardi invece si aggiornano.
- **CSV.** Il separatore è `;` e gli importi usano il punto (`10.50`). Va bene con Excel svizzero. Con Excel in italiano d'Italia (decimale con virgola) gli importi diventerebbero testo.
- **Rate.** Per quote annuali minuscole (meno di circa 0.30 CHF) l'ultima rata di correzione può risultare negativa. Valore irrealistico, non l'ho segnato come bug.
- **Notifiche.** Date, costi e termini di disdetta corretti: Spotify avviso 1 luglio per rinnovo del 5 con disdetta entro sabato 4; Office annuale preavviso 30 giorni, disdetta entro il 13 febbraio 2027; prova Disney avvisata il 7 luglio per fine il 10. I solleciti spariscono quando tutti hanno pagato e il promemoria in pausa non genera nulla.
- **PIN.** Attese verificate: 5 errori 30 s, 10 errori 1 min, 15 errori 5 min, 20 e 25 errori 15 min. Contatore e attesa sopravvivono al ricarico. Il codice giusto durante l'attesa è respinto. Dopo lo sblocco il contatore si azzera. La sicurezza dell'hash è fuori da quest'area (vedi `agenti/09-advisor-sicurezza.md`).

## File creati (solo in `test/funzionali/`)
`run.sh` (runner), `lib.js` e `ui.js` (utilità), e gli script `01-primo-avvio.js`, `02-abbonamenti.js`, `03-mese-pagamenti.js`, `04-date-scadenze.js`, `05-messaggi-numeri.js`, `06-promemoria.js`, `07-statistiche-temi.js`, `08-backup-csv-rinomina.js`, `09-pin-blocco.js`, `10-offline-sw.js`, `11-mobile-overflow.js`, `12-casi-limite.js`, `13-robustezza.js`, `14-extra.js`, `15-notifiche.js`.
I controlli che falliscono per un problema vero restano FAIL di proposito: passeranno quando il problema sarà corretto.
