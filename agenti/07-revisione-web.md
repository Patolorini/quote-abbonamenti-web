# 07 · Revisione codice web (index.html)

Revisione di `index.html` dopo il redesign minimal. Modifiche minime, nessun cambio di design, testi o struttura dei dati salvati. Nessun commit.

## Bug trovati e corretti

1. **Statistiche: crash con tipo sconosciuto** (`renderStats`). Se un abbonamento ha `cat` mancante o non riconosciuto (dati vecchi, backup), `CATS[c].color` lanciava `TypeError` e la scheda restava vuota. Prova: dati con `cat:"boh"` davano "Cannot read properties of undefined (reading 'color')". Correzione: i tipi sconosciuti vanno in "altro".
2. **Dati vecchi o backup incompleti** (`load()` e import). Mancavano controlli su `payments`/`contacts`/`reminders` null o assenti, su `members`/`history` mancanti (crash in `peopleFor`), su `reminders[].subs` mancante, su `cycle` non valido e su `twint`/`sign` non stringhe. Inoltre un abbonamento senza `createdAt` generava fino a 60 mesi di arretrati inventati (parte dal 1970). Correzione: nuova `sanitize()`, che completa solo i campi mancanti; un `createdAt` assente diventa il 1° del mese corrente. Chiamata in `load()` e in "Sostituisci" dell'import.
3. **Import / Cancella / Dati di esempio: "In pari" non aggiornato** (`settledSnap`). L'istantanea restava quella dei dati precedenti nello stesso mese. Correzione: azzerata in import, cancellazione e caricamento dati di esempio.
4. **"Carica dati di esempio" in Impostazioni cancellava i dati senza conferma.** Ora, se esistono già abbonamenti, serve un secondo tocco ("Sostituisce i tuoi dati: tocca di nuovo"), come per "Cancella tutti i dati". Lo stato vuoto e il tutorial caricano ancora direttamente.
5. **Importi come "1.234,50"** letti come 1.234 (`parseAmount`). Ora il separatore decimale è l'ultimo tra `.` e `,`. Prova: 1.234,50 → 1234.5; 1,234.50 → 1234.5; 12,5 → 12.5; apostrofo svizzero ok; negativi → 0.
6. **CSS 320 px: icone di anteprima in Impostazioni** (`.iconprev`). 9 tile da 30px + gap = 334px: l'ultima tile usciva dal riquadro (tema chiaro e scuro). Ora le tile si restringono (`flex: 0 1 30px; aspect-ratio: 1`).
7. **CSS 320 px: Statistiche › "Più cari"** con nome lungo. Il prezzo usciva dallo schermo (360px). Ora il nome va a capo (`overflow-wrap:anywhere`) e il prezzo non si schiaccia.
8. **Modifica abbonamento con dati vecchi**: `alertDays`/`notice`/`renewal`/`split` assenti mostravano "undefined giorni prima" e davano `NaN` nel pulsante −. Aggiunti i valori predefiniti nel modulo (gli stessi usati altrove nel codice).
9. **Promemoria "ultimo giorno del mese" (day 0) nel modulo abbonamento**: il menù "Giorno del mese" restava vuoto e il testo diceva "Ogni mese il 0". Aggiunta l'opzione "L'ultimo giorno del mese" e il testo corretto.
10. **Eliminando un abbonamento restava il suo promemoria vuoto** (con `subs=[]`, `all=false`) in Promemoria, mostrato come "Nessun abbonamento". Ora viene rimosso se resta senza abbonamenti. Quelli "per tutti" non cambiano.
11. **CSV pagamenti**: la chiave `sub|persona` veniva divisa con `split("|")`, quindi un nome con `|` veniva troncato. Ora si divide al primo `|`.
12. **Accessibilità**: i pulsanti −/+ di "Numero di avvisi" in Modifica promemoria non avevano `aria-label` (quelli dell'abbonamento sì). Aggiunti.

## Verificato e senza problemi

- XSS: nomi di abbonamento e persone con `<img onerror>`, apici e virgolette non eseguono codice in nessuna scheda (`window.__xss` resta undefined). Tutti i punti con `innerHTML` usano `esc()` o testo fisso.
- Date: fine mese (giorno 31/30/29), anno bisestile 2028, "Venerdì prima/Lunedì dopo" a cavallo di mese, `nextCharge` il 31 gennaio (→ 29 febbraio), cambio ora legale (`daysBetween` arrotonda).
- Rate trimestrali: 3.30 / 3.35 / 3.35, somma esatta 10.00 (l'ultima corregge).
- Nessun overflow orizzontale a 320 e 430 px, tema chiaro e scuro, in tutte e 5 le schede, con nomi lunghi.
- Nessun errore JS sulla pagina con dati vecchi/incompleti.

## Sospetti, non corretti

- **Blocco PIN a 5 tentativi**: il contatore è in memoria, quindi ricaricando la pagina si azzera. Il PIN è comunque solo un blocco di comodo (i dati sono in localStorage in chiaro).
- **Backup JSON**: contiene `pinHash`/`pinSalt` e, importandolo, sostituisce anche le impostazioni di blocco. Decisione di prodotto.
- **Modifica abbonamento**: `billingDay` viene sempre riscritto col giorno della data di inizio. Per dati di esempio o importati dove i due giorni differiscono, il salvataggio cambia il giorno di addebito.
- **CSV**: i nomi che iniziano con `=`/`+`/`@` possono essere letti come formule da Excel. Inoltre il nome persona è `cap(chiave)`, quindi perde le maiuscole originali ("Marco Rossi" → "Marco rossi").
- **Vista Questo mese**: se si toglie la spunta a una persona "In pari" già aperta, resta nel gruppo "In pari" finché non si cambia scheda o mese. È voluto dal design ("una spunta non sposta nessuno").
- **Accessibilità**: il viewport ha `maximum-scale=1` (niente zoom a pizzico) e il foglio `#sheet` non ha `aria-labelledby`. Non toccati: scelte di design.
- **Service worker**: `VERSION` è `quote-v29`. Non l'ho cambiato; va incrementato al rilascio perché i client prendano l'`index.html` corretto (la strategia è comunque "prima la rete").

## Esito test

`bash run-tests.sh 8797` dopo le correzioni: test-themes, test-lock, test-intro, test-arrears, test-start, test-subrem, test-tutorial, web-iphone e android-ui danno tutti "ERRORI: nessuno"; test-rem-past dà "ERRORI []". Nessun vincolo toccato (testi, aria-label delle spunte, `.calnote.pastlist`, `.d.on/.paused/.past`, `.settled`, pulsanti WhatsApp/SMS/Copia). Cartella `ios/` non toccata.
