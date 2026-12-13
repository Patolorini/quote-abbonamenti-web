# 13 - Correzioni web (priorità 1 e 2, punti 1-10 e 12 di `12-advisor-prove.md`)

Branch `correzioni-3.7`. Toccati: `index.html`, `sw.js` (versione cache), i test in `test/`. Nessun commit, nessuna modifica a `android/` e `ios/`. Il formato del backup JSON resta compatibile: ho aggiunto solo campi facoltativi (`startDay`, `cycle`/`renewal`/`split` nelle voci di `history`, `settings.hideNotif`); i backup vecchi si importano come prima e le chiavi del blocco restano escluse dall'esportazione.

Numeri di riga riferiti a `index.html` dopo le modifiche.

## Esito dei test

| Suite | Prima | Dopo |
|---|---|---|
| `test/funzionali/run.sh` | 479 PASS, 12 FAIL | 541 PASS, 5 FAIL |
| `test/sicurezza/run.sh` | 92 PASS, 16 FAIL (dal rapporto 11; rieseguito su una copia senza `android/`: i FAIL "Android: ..." non sono confrontabili) | 104 PASS, 7 FAIL |
| `test/robustezza` 01-stress + 02-edge | 155 PASS, 31 FAIL | 164 PASS, 22 FAIL |

Nessun controllo che passava prima ora fallisce (confronto per nome sui FAIL di robustezza, sicurezza e funzionali).

FAIL rimasti, tutti fuori dal mio perimetro:
- funzionali: quote oltre il costo (02), due numeri in un campo (05), anteprima notifica col titolo (06), due schede aperte (14), tutorial dopo import vecchio (14). Sono punti della priorità 4 o non assegnati.
- sicurezza: orologio portato AVANTI di 1 h (vedi punto 12), dati illeggibili/di versione futura senza copia (priorità 4), annidamento di 200000 livelli (non assegnato), tre controlli statici del ponte Java di Android (li corregge l'altro agente).
- robustezza: velocità con tanti dati, nomi estremi, `parseAmount` ambiguo e simili (priorità 3 e 4, non assegnati).

## Punto per punto

### 1. Salvataggio che fallisce in silenzio
- `save()` (riga 822) ora restituisce `true/false`. Su Android basta che il ponte `A.saveData` non lanci: vale come salvato anche se `localStorage` fallisce. Sul web, se `setItem` lancia (quota o archivio bloccato) il risultato è `false`.
- `showSaveWarning()` (riga 834) mostra un avviso fisso, rosso, in alto (`#saveWarn`, riga 399, CSS vicino a `.toast`): "Non riesco a salvare: lo spazio è pieno o l'archivio è bloccato. Le ultime modifiche andranno perse alla chiusura dell'app." con il pulsante "Esporta backup". Sparisce solo quando un salvataggio riesce.
- Le spunte "pagato" passano da `payAndSave()` (riga 963): se il salvataggio fallisce la modifica viene annullata, quindi la spunta non resta mostrata. Anche il "Salva" del foglio abbonamento non dice più "Salvato" se non è salvato.
- Import: l'app pulisce una copia (`sanitize`) e assegna `S` solo a pulizia riuscita. Se l'import non entra nella quota dice "Backup caricato ma NON salvato: spazio pieno..." e mostra l'avviso fisso.
- `exportBackup()` (riga 1972) è stata estratta dalle Impostazioni per poterla usare anche dall'avviso.
- Test: `01-stress` (quota piena: avviso, spunta non mostrata, dopo il riavvio coerente: 3 FAIL diventati PASS), `13-robustezza` (nuovo: avviso fisso, resta dopo 3 s, sparisce al salvataggio riuscito, niente "Salvato" falso, Android con ponte che salva = nessun avviso), `sicurezza/import.js` (import grande: avviso e messaggio "NON salvato").
- Test corretto: in `sicurezza/import.js` il controllo "dopo il riavvio i dati coincidono con quelli importati" pretendeva che 5,4 MB entrassero in una quota di circa 5 MB, cosa impossibile. Ora verifica che l'app lo dichiari; il dopo-riavvio è solo informativo.

### 2. Periodicità, mese di rinnovo e tipo di rata versionati
- `termsOf()` / `terms()` (righe 849-858) restituiscono anche `cycle`, `renewal`, `split` leggendoli dalla voce di `history` valida per il mese. Le voci senza questi campi (dati vecchi) usano quelli dell'abbonamento, cioè il comportamento di prima.
- `dueShare`, `isRenewal`, `monthly`, `nextCharge` (che ora guarda il mese), `peopleFor`, `notificationText`, elenco abbonamenti, statistiche e riga "rata di..." usano le condizioni del mese, non quelle correnti dell'abbonamento.
- Nel foglio (`editSub`, righe 1360 e seguenti) `termsChanged()` considera anche periodicità/rinnovo/rata: il cambio mostra "Da quando vale il cambio". Al salvataggio le voci vecchie senza campi ricevono i valori di prima e la nuova porta `cycle`, `renewal`, `split`.
- `sanitize` scarta valori non validi nei campi nuovi (cycle fuori da 1/3/6/12, renewal fuori da 1-12, split diverso da rate/unica).
- Test: `12-casi-limite` ("cambio periodicità non riscrive i mesi già pagati" era FAIL ed è PASS; nuovi: voci dello storico, marzo/aprile/maggio invariati, giugno senza quota, settembre annuale, storico vecchio senza campi che funziona come prima e riceve i valori dopo la modifica, import con campi non validi).

### 3. Promemoria in pausa
- `editSub`: `remPaused` (riga 1368). L'interruttore parte dallo stato vero (spento se in pausa). Al salvataggio un promemoria in pausa e non toccato resta com'è; se l'utente lo accende diventa attivo; se era attivo e lo spegne viene eliminato come prima.
- Test: `12-casi-limite` (2 FAIL diventati PASS; nuovi: accendere dal foglio lo riattiva, riaprendo l'interruttore è acceso).

### 4. `billingDay`
- `billing()` (riga 1365): ricalcolato dalla data d'inizio solo per un abbonamento nuovo o se la data cambia; altrimenti resta `sub.billingDay`. Le scritte "L'addebito è il..." e il riepilogo ne tengono conto.
- I dati di esempio (`loadSample`) ora hanno il giorno d'inizio uguale al giorno di addebito (5 per Spotify, 15 per Microsoft 365): "billingDay coerente" e "salvare senza modifiche non cambia 5" sono PASS. Nuovo test: cambiando la data il giorno si ricalcola (20) e rimettendo la stessa data resta 20.

### 5. Data d'inizio e fuso orario
- Nuovo campo facoltativo `startDay` ("AAAA-MM-GG", giorno locale). `startFields()` (riga 471) salva `startDay` e `createdAt` a mezzogiorno locale (così Android e iPhone, che leggono solo `createdAt`, vedono lo stesso giorno quasi ovunque).
- `subStart()` (riga 461) legge `startDay`; se manca usa `createdAt`: se è mezzanotte locale come prima, altrimenti, se è una mezzanotte ISO a ore piene scritta in un altro fuso (esempio `2026-05-31T22:00:00.000Z`), ricava il giorno di calendario (a est di Greenwich è già il giorno dopo in UTC). Sostituisce i vecchi `new Date(createdAt)` in `peopleFor`, `arrearsBefore` ed `editSub`.
- Salvando un abbonamento vecchio senza cambiare la data si aggiunge solo `startDay`, così il giorno non dipende più dal fuso. I nuovi abbonamenti e quelli con data cambiata salvano entrambi i campi. I dati di esempio e il valore predefinito di `sanitize` usano `startFields`.
- Limite noto: una mezzanotte vecchia di un fuso a +13/+14 vista da un telefono in un altro fuso a ovest non è ricostruibile (ambigua con -11/-12). Il caso comune (Svizzera, Europa, Americhe, Asia) è coperto.
- Test: `13-robustezza` (2 FAIL New York diventati PASS) e `12-casi-limite` (nuovi: `startDay` e `createdAt` a mezzogiorno dopo la creazione; l'abbonamento parte dal 1 giugno visto da New York, Honolulu, Auckland e Tokyo; vecchi `createdAt` da 5 fusi/stagioni).

### 6. iOS: saltato, come richiesto.

### 7. Tetto agli importi e asse delle Statistiche
- `MAX_AMOUNT = 100000` (riga 453). `parseAmount` limita a 100000; Infinity/NaN/negativi danno 0 (quindi "Salva" resta disattivato). Digitando un numero più grande nel costo o nella quota il campo scende a 100000 con un avviso.
- `capAmount` in `sanitize` per `total`, quote, `history` e importi dei pagamenti (quindi anche in import e al caricamento).
- L'asse del grafico (riga 1606) usa un passo "bello" proporzionale (1, 2, 5 x 10^n) quando servirebbero più di 6 righe, e il ciclo ha un tetto di 12 righe.
- Test: `sicurezza/import.js` (importi Infinity, 1e9 e 9999999999 digitato: ora PASS), `robustezza` (importi estremi: "Invalid string length" sparito, sbordi sparsi corretti), `12-casi-limite` (nuovi: tetto sul campo, importo enorme importato ridotto, Statistiche rapide, poche righe d'asse).

### 8. Blocco che sparisce dopo lo sblocco
- `openLock()` (riga 2225) conserva i timer in `lockTimers`; `showLock()` (riga 2191) li annulla; i timer ricontrollano lo stato prima di nascondere il blocco. `lockIsClosed()` fa sì che anche durante i ~1 s di animazione l'uscita/rientro rimetta il blocco (visibilità web e `onAppResume`).
- Test: `sicurezza/lock.js` "race di openLock" (era FAIL) ora PASS.

### 9. 60 s senza PIN dopo il selettore annullato
- `openBackup` (web): evento `cancel` dell'input file e `change` chiudono la finestra (`quietEnd`); in più un `focus` sulla finestra (riga 2292) termina la finestra quando il focus torna senza che la pagina sia mai andata in background. Se la pagina è davvero andata in background (selettore del telefono) il ritorno resta senza codice, come voluto.
- Test: `sicurezza/lock.js`. Il test simulava l'annullamento con la sola `quiet()` seguita da uscita/rientro: l'ho corretto aggiungendo l'evento `focus` che il browser invia davvero quando il selettore si chiude, e ho aggiunto il caso opposto (pagina in background durante il selettore: nessun codice richiesto).

### 10. "Nascondi importi nelle notifiche"
- Impostazione `settings.hideNotif` (booleana, facoltativa). `hideNotif()` (riga 1059): se non scelta è attiva quando c'è un blocco (`lockActive()`), altrimenti spenta. Interruttore in Impostazioni, nel blocco "Sollecito automatico" (visibile solo con il ponte Android), con testo esplicativo.
- Il testo delle notifiche nasce in `buildSchedule` (promemoria, solleciti, rinnovi, prove) tramite `notificationText` e `notifActions`. Con l'opzione attiva: titoli generici ("Quote da incassare", "Ancora da incassare", "Un abbonamento si rinnova ven 5 lug", "Una prova gratuita finisce..."), corpo "Apri l'app per ...", niente nomi, importi, nomi di abbonamenti né etichette personalizzate; i pulsanti diventano un solo "Segna tutto pagato". Le date restano. Le anteprime nell'app mostrano ancora il testo completo.
- Test: `15-notifiche` (nuovi: senza blocco testi completi, con blocco nascosto di default senza alcun nome o importo, interruttore acceso e salvato, scelta esplicita rispettata in entrambi i sensi, nessun errore JS).
- Nota per l'altro agente: sul lato Android Java non ho toccato nulla; il testo arriva già pronto da `scheduleAll`. Le azioni da notifica e il "Ricordamelo domani" di Java non cambiano.

### 12. Hash del PIN e orologio
- Nuovo formato in `pinHash`: `p2$<giri>$<hash base64>` con PBKDF2-SHA256 (WebCrypto), 300000 giri, sale casuale di 16 byte in `pinSalt` (righe 2067-2095). Senza WebCrypto (contesto non sicuro) resta il vecchio formato, così nessuno resta chiuso fuori.
- Migrazione trasparente: `checkPin` (riga 2080) riconosce ancora il vecchio hash (`hashPin` resta solo per questo); dopo uno sblocco o una conferma riusciti con il vecchio formato riscrive subito il codice in `p2$` con un sale nuovo. Un codice sbagliato non migra. `checkPin`, `pinPad`, `setPinFlow` e `verifyLock` sono diventati asincroni.
- Orologio: il contatore (`qa.pin.v1`) ricorda anche l'ultima ora vista (`t`). `pinClockGuard()` (riga 2185): se l'ora è tornata indietro di oltre 5 s e c'è un'attesa in corso, l'attesa riparte da ora e non si salta mai.
- Non risolto: orologio portato AVANTI. Sul web non esiste un orologio monotono che sopravviva al ricarico; resta un FAIL di `sicurezza/lock.js` ("+1 h") che l'advisor già accettava di non risolvere sul web. Il PIN a 4 cifre resta debole offline: 300000 giri portano la ricerca esaustiva da 5,4 s a circa 10 minuti con una CPU; la soglia "più di 1 ora" del vecchio test richiederebbe circa 1,5 milioni di giri (oltre 1 s a ogni sblocco su un telefono).
- Test: `sicurezza/lock.js`. Il controllo "più di 1 ora" non era raggiungibile per un codice di 4 cifre: l'ho sostituito con tre controlli (formato `p2$` con almeno 150000 giri dopo la migrazione, valore verificato con PBKDF2 di Node, più di 5 minuti per i 10.000 codici). `funzionali/09-pin-blocco.js`: nuovi controlli sul formato `p2$` alla creazione, migrazione vecchio→`p2$` (il vecchio PIN sblocca, uno sbagliato no e non migra, dopo il riavvio sblocca ancora, il backup non contiene il codice) e orologio indietro (l'attesa riparte e il codice giusto è respinto). Nei test ho aumentato le pause dopo il tastierino perché ora la verifica richiede qualche centinaio di ms.

## Versioni
- Piè di pagina Android "versione 3.7" e web "versione web 3.7" (righe 1966).
- `sw.js`: `VERSION` da `quote-v33` a `quote-v34`; adeguati i test che citavano `quote-v33` (`10-offline-sw.js`, `robustezza/03-pwa.js`).

## Non fatto o da sapere
- Punto 6 (iOS) e Android Java: non di mia competenza.
- Quote oltre il costo, due numeri nel campo telefono, anteprima notifica, due schede, tutorial dopo import vecchio, copia dei dati illeggibili: priorità 3-4, non richiesti.
- Compatibilità: Android usa questo stesso `index.html` (nulla da adeguare). Per iOS: il backup esportato dal web ora può contenere `startDay`, `hideNotif` e, nelle voci di `history`, `cycle`/`renewal`/`split`; sono campi facoltativi che un importatore tollerante ignora. Resta comunque da far verificare all'agente iOS che ignori i campi sconosciuti e che interpreti `createdAt` (ora a mezzogiorno locale) come un giorno.
