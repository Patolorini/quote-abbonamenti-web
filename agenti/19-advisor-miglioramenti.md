# 19 · Advisor: cosa migliorare, in ordine

Ho riletto i rapporti 16, 17 e 18 e ricontrollato le cose più importanti. **Provato** = rifatto nell'app web in Chromium. **Letto** = il codice lo dice chiaramente, ma non l'ho eseguito (vale per Android e iPhone). **Non verificato** = preso dal rapporto. Il rapporto 15 (tutte le prove) non c'era ancora.

Ogni lotto si approva da solo. La parte iPhone si fa per ultima, nel lotto 4. Salvo dove è scritto, il file di backup non cambia.

## Lotto 1A: dati persi, soldi o persone sbagliati

| # | Cosa vede l'utente oggi → dopo | Dove | Sforzo | Controllo |
|---|---|---|---|---|
| 1 | Un doppio tocco su "Cancella tutti i dati" svuota l'app, senza ritorno. → Il secondo tocco vale solo dopo un secondo; "Annulla" per qualche secondo dopo cancella, esempi, importa ed elimina abbonamento | tutte | medio | provato (cancella); letto (altri) |
| 2 | Persona senza quota, o quota senza nome: Salva dice "Abbonamento aggiunto" e la persona sparisce. → Salva si ferma e indica la riga | tutte | piccolo | provato |
| 3 | "2 mesi arretrati" quando il mese è **uno** ma gli abbonamenti sono due (conta le quote, non i mesi). Accanto, l'importo comprende anche il mese in corso. → "1 mese arretrato", con l'importo dei soli mesi passati | tutte | piccolo | provato |
| 4 | Guardando un mese futuro, il mese in corso non ancora scaduto diventa arretrato e finisce nel messaggio. → Arretrato solo ciò che è già scaduto | tutte | piccolo | provato |
| 5 | Durante la prova gratuita la quota è chiesta, e può risultare "in ritardo". → Niente da pagare fino alla fine della prova. **Domanda A** | tutte | medio | provato |
| 6 | Correggere "Gulia" in "Giulia" crea due persone: una con questo mese, una con gli arretrati. → L'app chiede se è la stessa persona. **Domanda B** | tutte | medio | provato |
| 7 | Un abbonamento che inizia a marzo conta già oggi in "La tua parte". → Conta dall'inizio, e nell'elenco si legge "dal 1° marzo" | web, Android (iPhone da controllare) | piccolo | provato |
| 8 | Backup annullato: l'app scrive comunque "Ultimo backup: oggi", ma il file non esiste. → Data scritta solo a file salvato, e mostrata subito | tutte | piccolo | provato (web); letto (altre) |
| 9 | Scrivendo la data "Dal giorno" con la tastiera del computer il campo perde il fuoco dopo la prima parte. Con un anno come 1902 si salvano circa 1490 mesi pagati. → Il campo resta fermo e gli anni assurdi sono rifiutati | web da computer | piccolo | provato |
| 10 | Android: salvando un backup sopra un file più lungo può restare un pezzo del vecchio, e il file non si apre più. → Il file viene sempre svuotato prima | Android | piccolo | **non verificato**: possibile, correzione di prudenza |

Nota al punto 6: scegliendo in "Vale da" il primo mese non pagato lo sdoppiamento si evita, ma nessuno può indovinarlo.

## Lotto 1B: notifiche che dicono il falso

| # | Oggi → dopo | Dove | Sforzo | Controllo |
|---|---|---|---|---|
| 11 | Due avvisi alla stessa ora (le 9:00 sono l'ora di partenza): il secondo sostituisce il primo e uno si perde. → Si vedono entrambi | Android | piccolo | provato (stesso numero per due avvisi); letto (Android) |
| 12 | "Da incassare CHF 20.00: Marco" anche se Marco ha già pagato tutto. → Solo chi manca; se hanno pagato tutti, nessuna notifica | Android, iPhone, anteprima web | piccolo | provato |
| 13 | L'avviso di rinnovo scrive il prezzo di oggi anche se al rinnovo sarà più alto. → Prezzo giusto alla data del rinnovo | Android, iPhone | piccolo | provato |
| 14 | "Ha pagato" toccato nella notifica con l'app chiusa: il sollecito arriva lo stesso. → Non arriva | Android | medio | letto |
| 15 | "Ricordamelo domani" ripete nomi e importi vecchi, anche dopo aver pagato, cancellato i dati o nascosto gli importi. → Si aggiorna o si toglie | Android, iPhone | medio | letto |

## Lotto 2: fastidi

| # | Oggi → dopo | Dove | Sforzo | Controllo |
|---|---|---|---|---|
| 16 | "Per disdire: entro 11 novembre 2026" letto il 25 dicembre. Un nuovo mensile dice "entro ieri". → "Il termine è passato; il prossimo è …" | tutte | piccolo | provato |
| 17 | Nel promemoria, "L'abbonamento scade il" ferma solo gli avvisi, non le quote. → "Ultimo avviso entro il" | tutte | piccolo | letto |
| 18 | Promemoria con fine già passata: si salva lo stesso, "Terminato il" resta senza data e il calendario mostra un avviso mai partito. → Salva bloccato | web, Android (iPhone da controllare) | piccolo | provato |
| 19 | "Segna tutto pagato" segna più mesi in un tocco e si corregge mese per mese. → "Annulla" nel messaggio in basso | tutte | piccolo dopo il punto 1 | letto |
| 20 | "abc" o "123" accettati come numero: WhatsApp si apre senza destinatario. → "Numero non valido"; "79 123 45 67" riconosciuto come svizzero | tutte | piccolo | provato (web) |
| 21 | "Annulla" butta un modulo compilato senza chiedere. → Chiede solo se hai scritto qualcosa | tutte | piccolo | letto |
| 22 | "+ Aggiungi persona" non porta sul nuovo nome. → Cursore già lì | web, Android | piccolo | letto |
| 23 | Con molte persone "Questo mese" è lunghissimo (34 persone, circa 14 schermate). → Con più di 4 persone, una riga a tendina ciascuna, prima chi è in ritardo | tutte | medio | non verificato |
| 24 | Nuovo promemoria con molti abbonamenti: tutti aperti in mezzo al foglio. → Tendina oltre 5 | tutte | piccolo | letto |
| 25 | Puntualità: in cima i più puntuali. → Prima chi è in ritardo | tutte | piccolo | letto |
| 26 | Messaggio agli amici: "entro mar 1 dic" ("mar" sembra marzo). → "entro il 1° dicembre" | tutte | piccolo | letto |
| 27 | Ritocchi: "schermo 844/844/844" nelle Impostazioni, "Hintergrund" spezzato in tedesco, suggerimento tagliato, "Questo mese" guardando un altro mese, maiuscole nel CSV, frecce semitrasparenti nei temi decorati, giallo poco visibile | web, Android | piccolo | in parte letto |
| 28 | Cambiando fuso orario, fine prova e fine promemoria possono slittare di un giorno. → Giorno fisso | web, Android | piccolo | letto |
| 29 | Il foglio "Conferma" del codice accetta tentativi senza limite. → Stessa attesa della schermata di blocco | web, Android con codice | piccolo | letto |

## Lotto 3: funzioni nuove, una alla volta

| # | Funzione | Dove | Sforzo | Backup | Domanda per te |
|---|---|---|---|---|---|
| 30 | **"Finisce da…"**: l'abbonamento smette di chiedere quote, storico e arretrati restano | tutte | grande | sì, un campo facoltativo | C |
| 31 | **Avviso di backup**: riga discreta "Ultimo backup 2 mesi fa · Salva" (dopo il punto 8) | tutte | piccolo | no | D |
| 32 | **Riepilogo per persona**: ultimi 12 mesi, pagati e mancanti, da mandare come messaggio | tutte | medio | no | nessuna |
| 33 | **Paga più mesi insieme** (3, 6, 12) | tutte | medio | no | E |
| 34 | **Persone in un posto solo**: nomi già usati proposti, rinomina ovunque (dopo il punto 6) | tutte | medio | no | nessuna |
| 35 | **Aumento spiegato nel messaggio**: "Da marzo Netflix: 6.50 (prima 5.75)" | tutte | piccolo | no | nessuna |
| 36 | **Scadenze nel calendario** del telefono; utile soprattutto sul web, che non ha notifiche | tutte | medio | no | F |
| 37 | Più avanti: Condividi › Remabo (dopo la 4.1), widget, QR-fattura, link PayPal con importo, tutorial in altre lingue | varie | da medio a grande | no | G |

Già oggi, per il punto 30: togli tutte le persone e scegli "Il prossimo mese". Le quote si fermano e gli arretrati restano (provato). Non è vero quindi che l'unica via è eliminare. L'abbonamento però continua a contare nella tua spesa.

## Lotto 4: iPhone, per ultimo

Prima riportare i punti dei lotti approvati. In più, solo iPhone (tutto letto, non eseguito):
- **"Carica dati di esempio" sostituisce tutti i dati con un solo tocco.** È il più grave: se esce una versione iPhone prima del resto, va corretto lì. Piccolo.
- Se la lettura dei dati fallisce, l'app parte vuota e può salvare sopra quelli veri. Caso raro. Piccolo.
- Promemoria in pausa mostrato acceso; promemoria senza abbonamenti che restano; lingua persa nel backup passato da iPhone. Piccoli.

## Domande per te

- **A.** Durante la prova gratuita gli amici non devono niente? *Consiglio: sì, si parte dal primo addebito vero.*
- **B.** Cambiando un nome, l'app può chiedere "È la stessa persona o una nuova?" *Consiglio: sì, perché a volte una persona ne sostituisce davvero un'altra.*
- **C.** Un abbonamento finito resta nell'elenco, in un gruppo "Finiti" chiuso, o sparisce? *Consiglio: gruppo "Finiti".*
- **D.** Dopo quanto tempo ricordare il backup? *Consiglio: 30 giorni, con una ✕ per nasconderlo.*
- **E.** Se uno paga 12 mesi e poi il prezzo sale, i mesi pagati restano a posto o deve la differenza? *Consiglio: restano a posto.*
- **F.** Nel calendario si scrivono nomi e importi? *Consiglio: no, perché può essere condiviso.*
- **G.** Quale di queste useresti davvero? *Consiglio: nessuna, prima di aver finito i lotti 1 e 2.*

## Scartato o ridimensionato

- **A5 "grave"**: è un'etichetta che inganna, non un calcolo sbagliato. Diventa il punto 17; il bisogno vero è il punto 30.
- **A4 "grave" → media**: sbaglia la frase, non l'avviso, che viene programmato solo per date future.
- **A9 "grave" → media**: la conferma c'è già; manca il ritorno indietro.
- **C5 "1488 mesi"**: vero, ma solo scrivendo la data a mano sul computer.
- **B3 "Da incassare 0.00"**: scartato. Gli arretrati sono scritti in rosso subito sotto; sommarli confonderebbe il mese.
- **Aggiornare da sole le "parti uguali" se cambia il costo** (B6): scartato, cambierebbe quote scritte a mano.
- **Copia nascosta dopo "Cancella tutti i dati"** (F2): scartata. Chi cancella vuole che i dati spariscano; basta "Annulla" per qualche secondo.
- **M1 (il lettore 4.1 non entra nell'app)**: non è un difetto della 4.0. È un promemoria per quando la 4.1 sarà approvata.
- **M2, M3** (versione in più punti, regole doppie JavaScript/Swift): lavoro interno, da fare mentre si toccano quei punti.
- **Collegamento a banca o e-mail, gruppo online, divisione di cene e viaggi**: no, contro "niente server, niente account".
- Le fonti del rapporto 17 vengono da riassunti di ricerca: non le ho ricontrollate.

## Da dove partire

Lotto 1A. Servono solo le risposte **A** e **B**; gli altri punti non richiedono decisioni.
