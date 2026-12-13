# 11 - Prove di robustezza, prestazioni e accessibilità (web 3.6)

Tester: agente "robustezza". Branch `prove-3.6`. Nessun file dell'app è stato modificato.
Gli script sono in `test/robustezza/`. Si lanciano con `test/robustezza/run.sh` (stampa PASS/FAIL per ogni controllo; l'output completo resta in `test/robustezza/out/`).
Per l'accessibilità serve `axe-core` (vedi `AXE_PATH` in `lib.js`; qui installato fuori dal repo).

Risultato dell'ultima esecuzione: 304 controlli superati, 231 non superati. Molti FAIL sono lo stesso problema ripetuto per tema o per schermata (per esempio il `meta viewport` compare 101 volte). I problemi distinti sono quelli sotto.
Ogni FAIL è stato ricontrollato nel codice prima di entrare qui. Due falsi allarmi li ho scartati:
- il vecchio cache `quote-v31` sembrava non cancellato: il service worker invece lo cancella entro ~1 s dall'attivazione (il test controllava troppo presto);
- i controlli sul focus visibile hanno dato tutti esito positivo (l'anello del focus c'è ovunque).

Cosa è andato bene (nessun problema trovato):
- Fusi orari Europe/Zurich, America/Los_Angeles, Pacific/Auckland, Kiritimati, Pago_Pago; giorni del cambio ora, 31 dicembre 23:59, 29 febbraio; lingue de-CH, it, fr-CH, en-US, ar-EG; orologio del telefono al 1970, 2000, 2038 e 2099: mese, "oggi", "Pagato il" e promemoria alle 02:30 sono corretti, nessun errore in console.
- Stato vuoto, dati corrotti (JSON troncato, `null`, array, versione 2): l'app parte senza errori.
- Nomi lunghi, emoji, arabo, Zalgo: nessuno scorrimento orizzontale della pagina, nessun errore (ma vedi problema 8).
- Memoria: 5,4 MB con 200 abbonamenti; nessuna crescita dopo 90 ridisegni.
- Manifest, icone (dimensioni giuste, la maskable ha gli angoli pieni e il disegno nella zona sicura), installabilità secondo Chrome: nessun errore. Offline: l'app si apre da `/`, da `?a=1` e da `?source=pwa`, e i dati si salvano. Aggiornamento da una cache vecchia: il nuovo service worker prende il controllo da solo e cancella solo le cache `quote-*`.
- Focus visibile: anello presente su tutti gli elementi raggiunti con Tab.
- Schermo da 320 px: nessuno scorrimento orizzontale in nessuna scheda né foglio.
- `parseAmount`: "5,75", "5.75", "1'234.50", "1.234,50", "1,234.50", "99999,95" sono letti bene.

---

## Gravità ALTA

### 1. Quota del localStorage piena: il salvataggio fallisce in silenzio e i dati si perdono
- **Dove**: `index.html` riga 794 (`try { localStorage.setItem(KEY, json); } catch (e) {}`); stesso schema alla riga 793 per `A.saveData`.
- **Come riprodurre**: apri l'app con qualche abbonamento. Riempi il localStorage fino al limite (script `01-stress.js`, sezione "limite del localStorage"). Tocca la spunta "pagato" di una persona.
- **Atteso**: un avviso ("Spazio pieno: il dato non è stato salvato") e la spunta che non resta mostrata.
- **Ottenuto**: nessun avviso. La spunta compare sullo schermo, ma i dati salvati restano quelli vecchi. Riavviando l'app la spunta sparisce. I dati già salvati restano integri (nessuna corruzione).
- **Quanto è probabile**: con 200 abbonamenti, 50 persone e 5 anni di storico i dati pesano 2,4 milioni di caratteri; a 10 anni 4,7 milioni, vicino al limite di Chrome (circa 5,2 milioni). Il backup JSON non viene mai chiesto automaticamente.
- **Correzione suggerita**: far restituire a `save()` un `true/false`; se `false`, mostrare un toast di errore fisso e proporre "Esporta backup". Valutare IndexedDB al posto di localStorage per i dati grandi.

### 2. Sulla scheda "Abbonamenti" e in gran parte dell'app la tastiera e il lettore di schermo non possono usare le righe
- **Dove**: righe cliccabili fatte con `<div class="row tap">` senza `tabindex`, senza `role="button"` e senza gestione di Invio/Spazio. Righe 1223 ("Segna tutto pagato"), 1260 (ogni abbonamento della lista), 1376-1377 ("+ Aggiungi persona", "Dividi in parti uguali"), 1437 (elimina abbonamento), 1607, 1636 (ogni promemoria), 1748, 1762, 1838, 1876-1889 (Esporta/Importa backup, CSV, tutorial, dati di esempio, cancella tutto).
- **Come riprodurre**: apri "Abbonamenti" e premi Tab. Si raggiungono solo 6 elementi (barra delle schede e pulsante +); nessun abbonamento. Con un lettore di schermo le righe non sono annunciate come pulsanti.
- **Atteso**: ogni elemento che si tocca si raggiunge con Tab e si attiva con Invio/Spazio.
- **Ottenuto**: chi usa solo la tastiera, lo switch access o il lettore di schermo non può modificare un abbonamento, aggiungere persone, esportare il backup né cancellare i dati (WCAG 2.1.1, 4.1.2).
- **Correzione suggerita**: usare `<button>` (con stile di riga) al posto dei `div.tap`, oppure `role="button" tabindex="0"` più un gestore `keydown` per Invio e Spazio.

### 3. Un importo molto alto blocca la scheda Statistiche
- **Dove**: `index.html` riga 1536, `for (let val = 0; val <= top; val += step)` (il passo massimo è 80, non cresce con l'importo).
- **Come riprodurre**: crea un abbonamento da 100 000 000 CHF (o scrivi per sbaglio un numero lungo nel campo "Costo": non c'è limite). Apri "Statistiche".
- **Atteso**: l'asse del grafico si adatta, oppure il campo rifiuta importi assurdi.
- **Ottenuto**: misurato: 1 milione = 12 700 nodi (50 ms); 10 milioni = 125 000 nodi (0,5 s); 100 milioni = 5 secondi di blocco e poi `RangeError: Invalid string length`: la scheda resta vuota. L'eccezione interrompe `render()`, quindi la scheda non si apre finché non si corregge l'importo. Un errore di battitura basta.
- **Correzione suggerita**: calcolare il passo in base a `top` (per esempio 4-5 linee in tutto) e/o limitare `parseAmount` a un massimo (per esempio 1 000 000). Controllare anche che `chf()` non scriva "1e+21" (con 1e21 mostra `CHF 999999999999999868928.00`).

### 4. Con tanti dati "Questo mese" è molto lenta (secondi su un telefono)
- **Dove**: `arrearsBefore()` riga 924 chiama `peopleFor()` (riga 894) per ognuno dei 60 mesi precedenti ad **ogni** disegno; ogni `peopleFor` chiama `dueDate()` → `belonging()` → `sequence()` (riga 842, fino a 240 cicli) per ogni abbonamento e promemoria. `buildSchedule()` fa lo stesso.
- **Come riprodurre**: carica 200 abbonamenti, 50 persone, 5 anni (`01-stress.js`). Apri "Questo mese" o tocca una spunta.
- **Misure** (PC veloce; un telefono medio è 3-5 volte più lento):

| Operazione | Tempo |
|---|---|
| Avvio (lettura e controllo dei dati) | 0,97 s (vuoto: 0,03 s) |
| Disegno "Questo mese" | 0,7-1,1 s |
| Un tocco su una spunta (salva + ridisegna) | 0,8-0,9 s |
| Statistiche | 0,3 s |
| `buildSchedule()` | 0,54 s |
| Abbonamenti, Promemoria, Impostazioni | meno di 20 ms |

- La pagina "Questo mese" ha 12 400 nodi DOM (768 righe) senza virtualizzazione.
- **Atteso**: sotto 200 ms per tocco.
- **Correzione suggerita**: calcolare `arrearsBefore` una sola volta per mese e tenerlo in cache (da invalidare quando cambia `S`); in `dueDate` memorizzare le occorrenze dei promemoria per mese; non rifare tutto a ogni spunta.

---

## Gravità MEDIA

### 5. Zoom bloccato (`maximum-scale=1`)
- **Dove**: riga 6, `<meta name="viewport" content="..., maximum-scale=1, ...">`. Axe: `meta-viewport` su tutte le schermate (101 volte).
- **Atteso**: l'utente può ingrandire con le dita (WCAG 1.4.4).
- **Ottenuto**: su iPhone e Android la pagina non si ingrandisce con il pizzico. Per chi ha problemi di vista è un blocco serio.
- **Correzione suggerita**: togliere `maximum-scale=1`. Il campo `font-size:16px` già impedisce lo zoom automatico di iOS sui campi.

### 6. Fogli (dialoghi): nessuna gestione del focus
- **Dove**: `openSheet()` riga 1279 e `closeSheet()` riga 1284; riga 376 (`role="dialog" aria-modal="true"`). Nel file non c'è nessun gestore `keydown` o `Escape`, né `.focus()` per i fogli.
- **Come riprodurre**: apri "Nuovo abbonamento" con la tastiera e premi Tab 45 volte.
- **Ottenuto**: (a) il focus resta sul pulsante che ha aperto il foglio; (b) 11 Tab su 45 finiscono nelle schede nascoste dietro il foglio (`#app` non è `inert`, mentre per il blocco lo è); (c) Esc non chiude; (d) il dialogo non ha nome (`aria-label`); (e) alla chiusura il focus va perso.
- **Correzione suggerita**: all'apertura portare il focus sul titolo o sul primo campo, impostare `#app.inert = true`, aggiungere `aria-labelledby="shTitle"`, chiudere con Esc, e rimettere il focus sul pulsante di partenza alla chiusura.

### 7. Menu a tendina senza nome
- **Dove**: righe 1349 (Mese del rinnovo), 1427 (Preavviso di disdetta), 1456 (Vale da) e le altre `select` del foglio promemoria. L'etichetta è uno `<span>` accanto, non una `<label for>` né `aria-label`.
- **Ottenuto**: axe `select-name` (critico) 10 volte; il lettore di schermo dice solo "menu a comparsa" senza dire a cosa serve.
- **Correzione suggerita**: aggiungere `aria-label` o `<label htmlFor>` come già fatto per `remDay`.

### 8. Contrasto dei colori sotto 4,5:1 (tema Predefinito e altri)
Misurato con i pixel veri dello schermo (sfondi decorati inclusi) e, per i colori del tema Predefinito, con il calcolo diretto. Principali:

| Colore | Valore | Dove | Rapporto |
|---|---|---|---|
| `--ink2` (testo secondario) su `--bg` | #636F6C su #EAF2F0 | titoli di sezione, note (43 testi) | 4,36:1 |
| `--accent` su bianco | #0F8A7A su #FFF | link, pulsanti "Entra", "Segna tutto pagato", testo bianco su pulsante | 4,25:1 |
| `--ok` | #1F9D5C su bianco | "risparmi CHF...", "Tutti in pari" | 3,48:1 |
| `--late` su `--bg` | #D7372F su #EAF2F0 | "14 mesi arretrati" (22 testi) | 3,9:1 |
| `--warn` su fondo del badge | #B4540A | "prova fino 22 dic" | 4,0:1 |

- Il colore principale a scelta peggiora: con 11 colori x 3 sfondi x chiaro/scuro, 21 combinazioni hanno testo bianco illeggibile sul pulsante (Blu 4,0; Oro 2,95), 63 hanno il "pulsante chiaro" sotto soglia.
- Temi: Sakura chiaro (frecce e "+" 1,9-2,95:1 contro i petali di sfondo), Aurora scuro ("14 mesi arretrati" 1,74:1 sul riquadro colorato), Mare/Predefinito scuro (nota secondaria 1,0-1,5:1 su riquadri accentati).
- Schermata d'ingresso e blocco con codice: titolo bianco 1,8-2,9:1 e saluto 2,4-4,3:1 (misurato su un singolo fotogramma, dipende dalle icone che salgono).
- **Correzione suggerita**: scurire `--ink2` chiaro (per esempio #5A6663), `--accent` di default (#0B7466), `--ok` (#157A47), `--late` (#C42E26); calcolare automaticamente il colore del testo su `--accent` con il rapporto di contrasto (non con `lum > .55`); dare ai testi sul blocco un'ombra o uno sfondo scuro semitrasparente.

### 9. Il server in errore o lento rende l'app inutilizzabile anche se è già installata
- **Dove**: `sw.js` righe 14-18 (strategia "prima la rete"): `fetch(...)` senza timeout; la cache si usa solo se `fetch` fallisce (rete assente), non se risponde con 5xx.
- **Misurato**: con il service worker attivo, un server che risponde dopo 7 s fa partire l'app dopo 7,07 s; un server che risponde 503 mostra la pagina "Errore del server" invece dell'app salvata.
- **Atteso**: l'app parte dalla copia salvata dopo uno o due secondi (rete lenta) e anche con risposte 5xx.
- **Correzione suggerita**: `Promise.race` con un timeout (2-3 s) e fallback alla cache; trattare `!r.ok` come errore e usare la cache.

---

## Gravità BASSA

### 10. Nomi lunghi senza spazi: testo tagliato senza puntini e righe delle Impostazioni che sbordano
- **Dove**: nomi in `.row .grow` senza `overflow-wrap`; nelle Impostazioni, riga 1859, `<label>` con il nome e `<input>` del numero.
- **Come riprodurre**: abbonamento o persona con nome di 200 caratteri senza spazi (o 80 emoji, o Zalgo).
- **Ottenuto**: in "Questo mese" e "Statistiche" il nome esce dal riquadro ed è tagliato (`overflow:hidden` senza `text-overflow`). In "Impostazioni" il campo del numero di telefono viene spinto fuori dallo schermo (x = 1645 px): non si può digitare il numero di quella persona. Il foglio di modifica e la scheda Abbonamenti (che ha `overflow-wrap:anywhere`) sono a posto.
- **Correzione suggerita**: `overflow-wrap:anywhere; min-width:0` sulle etichette e sui nomi; nelle Impostazioni `label{min-width:0;flex:1}` con `text-overflow:ellipsis`.

### 11. "Riduci movimento" non è rispettato del tutto
- **Dove**: media query alle righe 218 e 342: spengono le decorazioni, `.sheet` e la schermata d'ingresso, ma non `.lock.opening` (riga 335, `openUp`), `.lock.success .ai` (transizione di scala e ombra), `.tut` (`tutIn`, `artIn`, `rise`, `pulse`), `.dots.shake`.
- **Misurato**: con `prefers-reduced-motion: reduce`, dopo "Sblocca" restano attive le transizioni `transform`/`box-shadow` sull'icona e `tutIn` sul tutorial (7 temi).
- **Correzione suggerita**: aggiungere queste classi al blocco `@media (prefers-reduced-motion: reduce)` con `animation:none; transition:none`.

### 12. Orientamento bloccato in verticale
- **Dove**: `manifest.webmanifest`, `"orientation": "portrait"`. WCAG 1.3.4 chiede di non bloccare l'orientamento (a meno che sia essenziale). Per chi usa il telefono fissato in orizzontale su un supporto (carrozzina) è un problema.
- **Altro**: il tastierino del blocco in orizzontale (568x320) esce dallo schermo (fondo a 336 px su 320) e i tasti scendono a 29 px.
- **Correzione suggerita**: togliere `orientation` dal manifest; per il tastierino usare `min()` anche sulla larghezza e ridurre i margini con `@media (max-height: 400px)`.

### 13. Altre note di accessibilità
- `aria-label` su un `div` senza ruolo (`.iconprev`, riga 1794): axe `aria-prohibited-attr`, 22 volte. Togliere l'`aria-label` o aggiungere `role="group"`.
- Nomi duplicati: le spunte si chiamano "Netflix pagato" per ogni persona (non dicono di chi); i pulsanti WhatsApp/SMS/Copia sono identici; ogni promemoria ha l'interruttore "Attivo". Aggiungere il nome della persona/promemoria nell'`aria-label`.
- Calendario dei promemoria: lo stato di un giorno (in arrivo, in pausa, passato) è solo un colore o un bordo tratteggiato (WCAG 1.4.1); i giorni nella scheda non hanno nome.
- Testo di base in `px` (14/15/16/17px sul `html`): la dimensione carattere scelta dall'utente nel browser è ignorata.
- Bersagli piccoli: 65 controlli sotto 44x44 px (frecce mese 26x31, spunte 26x26, pallini colore 36x36). Nessuno sotto 24 px.
- Schermo ingrandito al 200% su un telefono da 390 px (larghezza 195 px): i pulsanti `.act` (WhatsApp/SMS/Copia) e alcune righe escono dallo schermo di circa 50 px. A 320 px (soglia di WCAG 1.4.10) va tutto bene.

### 14. PWA: dettagli
- `theme_color` del manifest (#0F8A7A) diverso dal `meta theme-color` iniziale (#EAF2F0): lo splash e la barra sono di colori diversi per un istante.
- L'icona maskable non è nel precache (`sw.js` riga 3); offline la richiesta fallisce.
- Il video del tutorial (`.mp4` escluso dal service worker, riga 11) non si carica offline: errore 4, schermo nero in "Guarda il video tutorial".
- Il manifest non ha `id` né `screenshots` (consigliati per l'installazione).
- L'app non avvisa quando c'è una versione nuova (`skipWaiting` + `clients.claim` senza messaggio): la pagina aperta resta vecchia fino al riavvio.
- Il service worker si registra solo su `https` o `localhost` (riga 2192): su `127.0.0.1` o su un IP di rete locale non c'è funzionamento offline.

### 15. Input di importi ambigui
- `parseAmount` (riga 449): "1.000" e "1,000" diventano 1 (non 1000); "1e3" diventa 1000; "CHF 5,75" e "€ 5,75" diventano 0 (con "5,75 €" funziona); cifre arabe diventano 0. Con importi di una sola cifra dopo il punto (1.5) non c'è problema. Il rischio vero è un italiano che scrive "1.200" per mille e ottiene 1.20 CHF senza avvisi. Suggerito: mostrare sotto il campo il valore letto ("= CHF 1.20") e ignorare simboli di valuta all'inizio.
- Una data di inizio molto vecchia (anno 0001) segna 1511 mesi come "già pagati" e salva 126 KB di pagamenti in mezzo secondo. Non è un blocco, ma consuma quota (vedi problema 1). Suggerito: limitare la data a 10 anni fa.
- Dati rovinati nel localStorage (JSON troncato): all'avvio vengono ignorati e al primo salvataggio sostituiti da dati vuoti, senza nessuna copia di sicurezza della stringa originale. Suggerito: salvare la stringa illeggibile in una chiave `qa.data.v1.rotto`.

---

## Come rilanciare
```
test/robustezza/run.sh          # tutto (circa 12 minuti)
test/robustezza/run.sh 01 03    # solo alcune parti
```
File: `01-stress.js` (carico e quota), `02-edge.js` (dati estremi, fusi orari), `03-pwa.js` (manifest, offline, aggiornamento), `04-a11y.js` (axe e contrasto per 12 combinazioni tema/modo), `05-a11y-manuale.js` (tastiera, nomi, movimento ridotto, zoom). Aiuti: `lib.js`, `data.js`, `server.js`, `a11y-lib.js`.
