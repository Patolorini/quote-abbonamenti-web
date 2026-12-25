# 16 – Check d'uso di Remabo 4.0 (web)

Come è stato provato: Chromium con Playwright, 390×844, it-CH, server http locale, data simulata 25.12.2026. Volume grande: 18 abbonamenti, 34 persone, nomi lunghi. Provate anche de/fr/es/en, tutti i temi, `prova/`. Nessuna modifica a codice o test, nessun commit.

Non provato: telefono vero (tastiera, gesti), notifiche e blocco nativi, Face ID/impronta, menu di condivisione. Lo scorrimento del video non è verificabile con il server di prova.

Le schermate sono in `/tmp/claude-0/s/259128501564/scratchpad/check-uso/` (sotto, `S/`). È una cartella temporanea.

## A. Bug

### Gravità alta

**A1. Persone perse in silenzio al salvataggio**
- Passi: nuovo abbonamento, aggiungere "Sara" senza scrivere la quota, Salva. Vale anche per una quota senza nome.
- Atteso: avviso, oppure Salva bloccato con la spiegazione.
- Visto: "Abbonamento aggiunto"; Sara non c'è più. Con la sola persona "Carlo" senza quota l'abbonamento risulta "Solo tu".
- Schermata: `S/10-netflix-modulo.png` (prima di salvare). Codice: `cleanMembers` in `editSub`.

**A2. Correggere un nome sdoppia la persona**
- Passi: abbonamento con "Gulia" e mesi non pagati, Modifica, scrivere "Giulia", Salva (con il "Vale da" proposto).
- Atteso: stessa persona con il nome corretto.
- Visto: in Questo mese ci sono "Giulia" (mese corrente) e "Gulia" (2 mesi arretrati, CHF 20.90). Il numero compare due volte e la Puntualità è divisa. Il modulo mostra anche "resta CHF 20.90; da dicembre 2026 diventa CHF 20.90".
- Schermata: `S/81-rinomina-mese.png`, `S/80-rinomina-modulo.png`.

**A3. Durante la prova gratuita si chiedono già i soldi**
- Passi: nuovo abbonamento CHF 12.90, Luca 6.45, "È una prova gratuita" (fine 24.01.2027), Salva.
- Atteso: niente da incassare fino alla fine della prova.
- Visto: "Da incassare a dicembre CHF 6.45", con WhatsApp e "entro 25 dic". Anche l'esempio Disney+ è una prova con quota (dal codice).
- Schermata: `S/25-prova-mese.png`.

**A4. Termine di disdetta già passato scritto come se fosse futuro**
- Passi: annuale, inizio 10.01.2026, rinnovo gennaio, preavviso 2 mesi, avviso attivo.
- Atteso: "Il termine era l'11 novembre: il prossimo utile è …".
- Visto: "Prossimo rinnovo: 10 gennaio 2027. Per disdire: entro 11 novembre 2026. Ti avviso 8 novembre 2026" (oggi è il 25 dicembre). Nell'elenco solo "rinnovo 10 gen". Succede anche a ogni mensile nuovo con inizio oggi: "entro giovedì 24 dicembre", cioè ieri.
- Schermata: `S/99b-disdetta-modulo.png`, `S/05-nuovo-vuoto.png`.

**A5. "L'abbonamento scade il" non ferma niente**
- Passi: promemoria di un abbonamento, Fine "In una data" (campo "L'abbonamento scade il") 31.10.2026.
- Atteso: dopo quella data non si chiede più la quota.
- Visto: finisce solo il promemoria. Novembre e dicembre risultano dovuti (CHF 80.00), con scadenza tornata al 1° del mese.
- Schermata: `S/98-scade-mese.png`.

### Gravità media

**A6. Promemoria con data di fine passata**
- Passi: nuovo promemoria, "In una data", 31.10.2026, Salva (il modulo dice "non arriva nessun avviso" ma Salva resta attivo).
- Atteso: Salva bloccato.
- Visto: nell'elenco "Terminato il " senza data; il calendario mostra "Già passati a dicembre … ven 25 dic" per un avviso mai esistito.
- Schermata: `S/31-prom-elenco.png`.

**A7. Numero di mesi e importo degli arretrati non corrispondono**
- Passi: abbonamento da gennaio non pagato, aprire dicembre, poi gennaio 2027.
- Visto: dicembre "11 mesi arretrati · CHF 125.40" e sotto "11 mesi passati non pagati · CHF 114.95". Gennaio (futuro) "12 mesi arretrati · CHF 135.85", che include gennaio non ancora scaduto.
- Schermata: `S/17-mese-futuro.png`.

**A8. Numero di telefono qualsiasi accettato**
- Passi: in "Numero" scrivere `abc`, `123` o `79 123 45 67`.
- Atteso: "Numero non valido".
- Visto: "Numero salvato"; WhatsApp si apre senza destinatario e la riga per correggerlo sparisce da Questo mese.
- Schermata: `S/101-numero-abc.png`.

**A9. Un doppio tocco cancella tutti i dati**
- Passi: doppio tocco su "Cancella tutti i dati".
- Atteso: conferma che non passa con un doppio tocco, oppure Annulla.
- Visto: 0 abbonamenti, nessun modo di tornare indietro. "Carica dati di esempio" sostituisce i dati con lo stesso meccanismo (dal codice).

**A10. Abbonamento con inizio futuro già contato**
- Passi: nuovo abbonamento con inizio 01.03.2027.
- Visto: entra subito in "La tua parte ≈ … al mese", in Statistiche e in "risparmi"; nell'elenco niente dice "dal 1° marzo".
- Schermata: `S/100-futuro-elenco.png`.

### Gravità bassa

| # | Passi → visto (atteso) | Schermata |
|---|---|---|
| A11 | Impostazioni in tedesco: l'etichetta va a capo "Hintergrun / d" | `S/60-de-impostazioni-tutto.png` |
| A12 | In fondo a Impostazioni (web): "schermo 844/844/844" (dato di diagnosi visibile a tutti) | `S/04-vuoto-Impostazioni.png` |
| A13 | CSV: "Maria antonietta bernasconi-vanzetti" (attese le maiuscole come scritte) | file CSV scaricato in `S/` |
| A14 | Esporta backup: "Ultimo backup: …" non compare finché non si ridisegna la pagina | `S/102-backup-senza-data.png` |
| A15 | "Dove ricevere i soldi": suggerimento tagliato "Es. numero di telefon", IBAN non leggibile per intero | `S/55-pin-attivo.png` |
| A16 | Guardando novembre 2025: "Questo mese nessuno deve pagare niente" (atteso il nome del mese) | testo |
| A17 | Colore su misura giallo: barra di avanzamento, barre "Mancante" e bordo del tema scelto quasi invisibili | `S/71-giallo-t2.png` |

## B. Miglioramenti, in ordine di valore

| # | Cosa | Perché (visto) | Sforzo |
|---|---|---|---|
| B1 | **"Annulla" nel messaggio** dopo "Segna tutto pagato", spunta di un arretrato, eliminazione | "Segna tutto pagato · CHF 28.25" segna 4 mesi con un tocco; per tornare indietro bisogna sfogliare mese per mese (`S/14-tutto-pagato.png`) | medio |
| B2 | **"Disdetto dal …"** sull'abbonamento, conservando lo storico | L'unica via è Elimina, che cancella anche tutti i pagamenti segnati | medio |
| B3 | **Cifra grande = tutto ciò che devono**, arretrati compresi (o due cifre chiare) | "Da incassare CHF 0.00" mentre mancano CHF 114.95 (`S/16-spuntato.png`) | piccolo |
| B4 | **Questo mese a tendine** con tante persone: una riga per persona (nome, importo, ritardo), si apre al tocco; prima chi è in ritardo | 34 persone = pagina di 11'600 px, circa 14 schermate; il menu elenca solo i nomi (`S/40-big-mese.png`) | medio |
| B5 | **Nomi già usati proposti** quando si aggiunge una persona, e rinomina in un posto solo | Previene doppioni e risolve A2 alla radice | medio |
| B6 | **"+ Aggiungi persona" porta il cursore sul nuovo nome**; "parti uguali" si aggiorna se cambia il costo | Dopo il tocco il fuoco si perde; cambiando 10 in 30 le quote restano 3.35 | piccolo |
| B7 | **Chiedere prima di buttare un modulo compilato**; sul web il tasto Indietro chiude il foglio | "Annulla" scarta tutto subito; Indietro del browser esce dalla pagina | piccolo / medio |
| B8 | **Puntualità dal peggiore** | Ora in cima ci sono i più puntuali; chi non ha mai pagato finisce dietro "Mostra altri 29" (`S/43-big-stat.png`) | piccolo |
| B9 | **Tutorial nella lingua dell'app** (almeno sottotitoli o avviso) | Con l'app in tedesco il video è in italiano (`S/96-video-de.png`) | grande |
| B10 | Messaggio agli amici: "Era da pagare entro il 1° dicembre" | Ora "entro mar 1 dic": "mar" si legge come marzo | piccolo |
| B11 | Nuovo promemoria: elenco abbonamenti **a tendina** quando sono più di 5 | 18 righe aperte in mezzo al foglio (`S/44-big-prom-scelta.png`) | piccolo |
| B12 | Proporre il backup prima di cancellare o sostituire i dati, e ricordarlo ogni tanto | Vedi A9 | piccolo |
| B13 | Temi decorati: tasti ‹ › con fondo pieno invece che semitrasparente | Riquadri chiari all'80% dietro le frecce (`S/70-mare-chiaro-t0.png`) | piccolo |

## Cosa funziona bene
- Primo avvio, stati vuoti, catalogo con ricerca, dati di esempio.
- Incolla ricevuta: 7 testi provati (it, de, en); importi e avvisi sensati, testo non pertinente rifiutato.
- Trimestrale "tutto al rinnovo", spunta e togli spunta.
- Codice: rifiuto di 1234, attesa dopo 5 errori, richiesta al rientro, disattivazione con conferma.
- Backup esportato e reimportato (18 abbonamenti, 142 pagamenti); file non valido rifiutato.
- Lingue e temi senza testi fuori schermo (salvo A11); i testi lunghi scorrono. Nessun errore in console dall'app.
- `prova/`: 2 foto e 1 PDF letti in circa 1 secondo, con importi giusti.
