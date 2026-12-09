# 02 · Proposta minimal per Quote Abbonamenti

Autore: designer-minimal (livello 2), 9 dicembre 2026. Versione 1.
Basi: `agenti/01-ricerca.md`, `index.html` (CSS righe 20–348, `renderMonth` 1035, `renderSubs` 1128, `renderStats` 1377, `renderReminders` 1463, `renderSettings` 1639) e le foto in `agenti/prima/`.

**Idea guida:** ogni riga si legge in una riga e ogni colore vuol dire una cosa sola. Non tolgo nessuna funzione: le sposto, le comprimo o le metto dietro un tocco.
**Priorità:** P1 = subito, perché ha il guadagno più alto e il rischio più basso. P2 = dopo, perché tocca anche la logica. P3 = rifinitura.
**Rischio:** B = basso (solo CSS o testi), M = medio (cambia l'HTML generato o aggiunge stato), A = alto (cambia un flusso).

## 0. Cosa della ricerca NON prendo, e perché

| Principio della ricerca | Decisione | Motivo |
|---|---|---|
| 9 · da 5 a 3 schede | **Rifiutato** | È un vincolo dell'utente. Con 5 schede ogni funzione è a un tocco, e "Altro" aggiungerebbe un livello. Al loro posto ripulisco la barra (§1.7). |
| Togliere il calendario dei promemoria | **Rifiutato** | Vincolo dell'utente (cerchio tratteggiato per i passati e lista "Già passati a …"). Lo alleggerisco (§6). |
| Togliere i temi decorativi e i fiori di Sakura | **Rifiutato** | Vincolo dell'utente: il ramo l'ha appena chiesto. Proteggo solo la leggibilità dei numeri (§1.8). |
| 12 · Iniziali al posto delle icone | **Rifiutato** | Le icone in tema sono un vincolo. Le rimpicciolisco soltanto. |
| 10 · Statistiche ridotte a un numero | **Parziale** | La card principale diventa un numero e una riga. I grafici restano, ma le barre e la puntualità passano dietro un tocco. |
| 11 · Personalizzazione nascosta | **Parziale** | I temi restano visibili in Impostazioni ma in una sola fila compatta. Il resto va in un foglio "Aspetto". |

---

## 1. Regole globali

### 1.1 Scala tipografica (P1, rischio B)
Oggi ci sono 14 dimensioni diverse (.5, .64, .68, .7, .72, .74, .75, .78, .8, .82, .85, .86, .88, .9, .92, .95, 1.05…). Le riduco a **5 livelli** e **3 pesi** (400 / 600 / 800):

| Livello | Valore | Peso | Uso |
|---|---|---|---|
| Titolo | `1.6rem` (oggi 1.8) | 800 | `.top h1`, solo l'intestazione |
| Cifra eroe | `2rem` | 800, `tabular-nums` | una sola cifra per schermata (Mese, Statistiche) |
| Corpo | `1rem` | 400 (600 per il nome della persona) | titoli di riga, importi |
| Secondario | `.8rem` | 400, colore `--ink2` | `.sub`, `.secfoot`, `.sechead`, etichette |
| Minimo | `.7rem` | 600 | etichette della barra delle schede, legende, `.per`, `.badge` |

- Gli importi nelle righe sono a 400 e non in grassetto. Il grassetto 800 va solo al titolo e alla cifra eroe.
- `.sechead`: si toglie `text-transform: uppercase` e `letter-spacing`, e diventa `.8rem` 600 `--ink2`. Il maiuscolo grigio è "rumore" che si legge lentamente.
- Nelle righe "CHF" resta, ma più discreto: `<span class="cur">CHF</span> 6.45` con `.cur { font-size: .75em; color: var(--ink2) }`. Così l'importo si legge come numero e la valuta resta (vincolo CHF). (P2, rischio B: va toccato `chf()` o aggiunto `chfRow()`.)

### 1.2 Spaziature (P1, rischio B)
Uso una scala di **4 / 8 / 12 / 16 / 24 px** e nient'altro.
- `.row`: `padding: 12px 16px; min-height: 48px; gap: 12px`. Il separatore resta a `left: 16px` (oggi parte dal bordo del testo e va bene così).
- Tra due gruppi ci sono **24 px**: `.sechead` con `padding: 24px 16px 8px`, e `.view` con `gap: 0` al posto di 6. Oggi la distanza varia (6 px + 14 px); con un solo valore il ritmo si legge meglio.
- `.view` resta con `padding-bottom: 24px`. I bordi laterali restano su `--sl`/`--sr` (16 px).
- Il primo elemento sotto il titolo sta a 8 px dal titolo.

### 1.3 Raggi e ombre (P1, rischio B)
- `.group` 12 → **14px**. `.btn`, `.act` e `.hint` a **12px**. Pillole e badge a `999px`.
- Nessuna ombra nuova: restano solo quelle di `.seg button.sel` e del pomello `.switch`.

### 1.4 Colore: un significato per colore (P1, rischio B)
| Variabile | Si usa SOLO per |
|---|---|
| `--accent` | elementi toccabili: link, scheda attiva, interruttori, frecce, "+" |
| `--ok` | la spunta "pagato" (`.ck.on`) e lo stato "tutti in pari" |
| `--late` | "in ritardo" (una volta per persona, non per riga) |
| `--warn` | eccezioni temporanee: prova gratuita, nuovo prezzo dal mese prossimo |
| `--ink2` | tutto il testo secondario, compresi gli importi già pagati |
| `--fg` | testo principale, importi da incassare |

Quindi spariscono: il verde di "Incassato" e "Pagato il gio 3 dic", l'arancione di "Mancante" e l'arancione dei fine settimana nel calendario.

### 1.5 Icone (P2, rischio B)
- `.tile` 30 → **28px**, `border-radius: 8px` e svg a 17px. Le icone dei temi restano uguali: cambia solo la dimensione.
- Nella barra delle schede: svg da 24 a **22px** e `stroke-width` 1.8 (com'è oggi).

### 1.6 Righe "titolo + 1 riga" (P1, rischio M)
Regola: **al massimo 2 righe di testo per elemento**, e la seconda non va a capo (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis` su `.sub`).
Le informazioni in più si spostano nell'intestazione della persona o nel dettaglio. È la regola che riduce di più l'altezza: Luca passa da circa 480 px a circa 200 px.

### 1.7 Barra delle schede: restano 5 schede, più pulite (P1, rischio B)
- Le etichette diventano più corte: **Mese · Abbonamenti · Statistiche · Promemoria · Impostazioni**. Solo "Questo mese" diventa "Mese", perché è l'unica etichetta che a 390 px sta stretta.
- Le etichette sono `.7rem` a 500. La scheda attiva cambia solo colore (`--accent`) e **non diventa grassetto**: oggi il grassetto fa allargare la parola e la fa "saltare".
- Il padding è `8px 4px calc(6px + safe-area)`. Il bordo superiore resta a 0.5px `--sep`.
- Le icone sono le stesse, a 22 px.

### 1.8 Temi con decorazioni: leggibilità dei numeri (P1, rischio B)
- `html.has-deco #app .group`: lo sfondo passa da `color-mix(... --cell 84%)` a **92%**. I petali e le stelle restano visibili ai lati e nelle fasce tra i gruppi, ma non passano più "sotto" gli importi (8-sakura.png: un petalo copre "CHF 4.95").
- Sakura: il ramo resta (vincolo). In 8-sakura.png però copre "Oggi" e la freccia ›. Propongo `#deco .branch { top: calc(env(safe-area-inset-top) - 18px); opacity: .42 }` per alzarlo di circa 20 px, oltre la riga dei pulsanti. In alternativa, con rischio minore, si nasconde "Oggi" quando si è già sul mese corrente (§2.1): così il conflitto non c'è più nel caso più frequente. (P2, rischio B)
- I temi scuri forzati (Stelle, Aurora) usano le stesse variabili, quindi la regola dei colori del §1.4 vale anche per loro senza codice in più.

---

## 2. Questo mese (P1, la schermata più importante)

### 2.1 Intestazione
- "Dicembre 2026" a 1.6rem.
- **"Oggi" compare solo quando non si è sul mese corrente.** Le frecce ‹ › restano in `--accent`, con un'area di tocco di 44×44. (P1, B)

### 2.2 Card riassunto: una cifra, non tre
Prima: 3 colonne (Da incassare / Incassato / Mancante), poi la barra, poi "2 persone sono in ritardo" in rosso grassetto.
Dopo (3 righe, circa 112 px contro 214):
```
da incassare                                    (.8rem --ink2)
CHF 30.40                                       (2rem 800 --fg)
▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬                    (barra 4px: --ok su --accent-soft)
12.10 di 42.50 incassati · 2 in ritardo         (.8rem --ink2; "2 in ritardo" in --late)
```
- Padding 16px, con 4 px tra l'etichetta e la cifra e 12 px tra la cifra e la barra.
- "CHF 12.80 dai mesi passati" (oggi accodato a latebar) diventa "· 12.80 arretrati" sulla stessa riga, solo se c'è.
- **Stato "tutti in pari":** se manca 0, la card mostra solo "✓ Tutti in pari" (1.1rem 600 `--ok`) e sotto "42.50 incassati" in `--ink2`, senza barra (principio 7). (P1, M)

### 2.3 Ordine delle persone
Ordine: prima chi deve (in ritardo e poi in attesa), poi chi ha pagato. A parità vale l'ordine alfabetico. Oggi c'è solo l'ordine alfabetico, e Giulia, che ha già pagato, è la prima cosa che si vede. (P1, B: un `sort` in `renderMonth`)

### 2.4 Persona che deve pagare (es. Luca)
**Intestazione** (non più maiuscola): `Luca` 1rem 600 `--fg` a sinistra. A destra `6 g di ritardo · CHF 12.80` .8rem 600 `--late`.
Se la persona non è in ritardo: `entro 15 dic · CHF 12.80` in `--ink2`.
Diventa toccabile e apre il foglio persona (§2.7). Si tocca tutta l'intestazione, e c'è un piccolo `›` in `--ink2`.

**Righe degli abbonamenti**: `[○] [tile] Disney+ ............ CHF 6.45`
- Una riga sola (circa 48 px). Il ritardo è già nell'intestazione, quindi **la riga non ripete "Scaduto il gio 3 dic · in ritardo di 6 giorni"**.
- La seconda riga compare solo se dice qualcosa di diverso dall'intestazione:
  - una scadenza diversa da quella delle altre righe: "entro 18 dic" `--ink2`;
  - una rata o un rinnovo: "rata di 99.00/anno" `--ink2` (al posto di "Rata mensile (si paga all'anno)", che occupa 2 righe);
  - un nuovo prezzo: "da gennaio 7.45" `--warn` .8rem (resta `.change`, ma non più a .74rem 600).
- In tutto **al massimo 1 riga secondaria**. Se ce ne sono due, si uniscono con " · " e si troncano con "…".

**Arretrati (menu a tendina, vincolo)**: restano come sono nella logica (`expandedPast`). Cambia lo stile:
- `.pastdrop`: testo `1rem` 400 `--fg`, "2 mesi arretrati" con l'importo a destra in `--late` 400 e la freccia `›` in `--ink2`. Oggi tutta la riga è rossa e grassetta.
- Righe aperte: "Disney+ · novembre", seconda riga "36 g di ritardo" `--late` .8rem. Le righe aperte hanno un rientro a sinistra di 12 px in più, per far capire che sono "dentro" la tendina.

**Azioni (WhatsApp / SMS / Copia, vincolo)**: oggi sono 3 pulsanti pieni `--accent-soft` più la riga "Segna tutto pagato" più la riga "Numero": 3 righe. Dopo diventa **1 riga**:
```
Segna tutto pagato                         [WA] [SMS] [⧉]
```
- A sinistra c'è il link `--accent` 1rem 400. Con gli arretrati diventa "Segna tutto pagato · 25.60".
- A destra ci sono 3 pulsanti-icona tondi da 36 px (area di tocco 44 px), sfondo `--accent-soft`, icona 18px `--accent`, distanziati di 8 px. Le icone sono: fumetto con cornetta (WhatsApp), fumetto (SMS), due fogli (Copia). Hanno `aria-label` "Chiedi con WhatsApp", "Chiedi con SMS" e "Copia messaggio".
- Le icone vanno disegnate con lo stesso stile `.ico` delle schede. Non si usa il logo WhatsApp, così il marchio resta neutro.
- Rischio M: con le sole icone l'azione si capisce meno. Per mitigarlo, la prima volta compare sopra le icone un `.hint` da chiudere: "Tocca per chiedere i soldi a Luca".

**Riga "Numero"**: **esce dalla lista** e va nel foglio persona (§2.7).
Se si tocca WhatsApp o SMS senza un numero, si apre il foglio persona con il campo Numero già attivo: il numero si chiede solo quando serve (ricerca §3). (P1, M)

### 2.5 Persona che ha pagato tutto (es. Giulia)
Si comprime in **una riga sola** in fondo alla lista:
```
Giulia                                      ✓ CHF 12.10  ›
```
- Il nome è 1rem 400 `--ink2`. "✓" è in `--ok` e l'importo in `--ink2`. Non c'è intestazione separata.
- Le persone in pari sono riunite in un unico gruppo con l'intestazione "In pari".
- Toccandola si apre (stesso meccanismo della tendina degli arretrati, con un nuovo Set `expandedPaid`) e si vedono le righe con la spunta verde per poter **togliere** un pagamento.
- Nelle righe aperte **niente testo barrato** e niente "Pagato il gio 3 dic". La spunta basta, e la data compare in `title`/`aria-label`.
- Prima Giulia occupava circa 540 px, dopo 48 px. (P1, M)

### 2.6 Riga pagata dentro una persona che deve ancora
(Es. Luca paga 1 abbonamento su 3.) Il nome e l'importo vanno in `--ink2`, la spunta in `--ok`, senza testo barrato e senza riga "Pagato il…". (P1, B: `.paidname` perde `line-through`, e la riga `.sub.ok` non viene più generata.)

### 2.7 Nuovo foglio "Persona" (P2, rischio M)
Si apre toccando l'intestazione della persona. È un `.sheet` a schermo intero, con la stessa struttura di "Modifica".
- Il gruppo 1 ha la riga "Numero" (il campo di oggi, con la stessa logica di `S.contacts`).
- Il gruppo 2 ha l'anteprima del messaggio, in un `.notif` già esistente, e sotto i pulsanti WhatsApp / SMS / Copia **con le etichette**, cioè l'attuale `.acts`.
- È lo spazio "completo" per chi preferisce i pulsanti con il testo.

---

## 3. Abbonamenti (P1)

### 3.1 Riga
Prima: fino a 6 righe (Microsoft 365). Dopo, sempre al massimo 2:
```
[tile] Microsoft 365 Family                 CHF 99.00
       Giulia, Luca, Marco · tua 49.50           /anno
```
- Titolo 1rem **600** (oggi 800). Seconda riga `.8rem --ink2`, con "tua quota CHF" abbreviato in "tua", su una riga sola e troncata.
- A destra l'importo 1rem 400 `--fg`. `.per` diventa "/anno", "/3 mesi" o "/6 mesi" (.7rem `--ink2`), e non compare per i mensili.
- **Vanno nella scheda abbonamento**: "≈ CHF 8.25 al mese · rate mensili · rinnovo a marzo", "Rinnovo lun 15 mar · avviso mer 10 feb".
- **Unica eccezione**: se il rinnovo cade entro 30 giorni, la seconda riga diventa "Giulia, Luca, Marco · rinnovo 15 mar" (la quota passa nel dettaglio).
- **Prova gratuita**: diventa una pillola `.badge.mid` "prova fino 25 dic" accanto al titolo, sulla stessa riga. Non è più una terza riga arancione grassetta. Se il titolo è lungo, la pillola va al posto della seconda riga.

### 3.2 Totale in fondo
Prima: "Totale ≈ CHF 79.85 al mese. La tua parte: ≈ CHF 37.42 al mese, CHF 449.10 all'anno." su 2 righe.
Dopo (`.secfoot` su 1 riga): **"La tua parte ≈ CHF 37.42 al mese"**. Il totale e il valore annuale sono già in Statistiche. (P1, B)

### 3.3 Ordine (P3, B)
Ordine per prossimo addebito (Rocket Money "Upcoming"). È opzionale: l'ordine alfabetico attuale è prevedibile e non dà fastidio.

---

## 4. Scheda abbonamento (Modifica / Nuovo) (P2)

Ordine nuovo dei gruppi: **cosa → quanto → con chi → altre opzioni**.
1. **Gruppo 1**: [tile] Nome · periodicità (`.seg` Mese/3 mesi/6 mesi/Anno) · Costo. Resta com'è.
2. **Con chi lo dividi**: sale al secondo posto, perché è il dato che conta. Persone e quote come oggi.
3. **Altre opzioni**: un gruppo con righe compatte "etichetta → valore ›":
   - `Tipo        [tile 24px] Video ›`. Il tocco apre la griglia delle 9 categorie (`.cats`, invariata) **sotto la riga stessa**, come espansione, e si richiude dopo la scelta.
     Così la griglia da circa 560 px sparisce dalla vista normale. (rischio M)
   - `Dal giorno     1 lug 2026` (input date, come oggi).
   - Rate / quota intera, prova gratuita, avviso: righe esistenti, solo spostate qui.
- La nota sotto la data ("Dal mercoledì 1 luglio 2026. L'addebito è il 1 di ogni mese.") diventa **"Addebito il 1 di ogni mese"**, in `.secfoot`, su 1 riga. La data completa sarebbe un doppione del campo. (P1, B)
- Le intestazioni "DA QUANDO LO DIVIDETE" e "TIPO" spariscono, perché le righe si spiegano da sole.
- Il pulsante "Elimina abbonamento" (se c'è) resta in fondo, `.danger`, in un gruppo a sé.

---

## 5. Statistiche (P2)

### 5.1 Card principale (P1, B)
Prima: 3 cifre più 4 etichette su 6 righe, più la frase "In tutto gli abbonamenti costano…" fuori dalla card.
Dopo:
```
la tua parte                                  (.8rem --ink2)
CHF 37.42 al mese                             (2rem 800; "al mese" 1rem 400 --ink2)
449.10 all'anno · risparmi 509.10 dividendo   (.8rem --ink2; "risparmi 509.10" in --ok 600)
```
- "In tutto ≈ 79.85 al mese" entra nella card come quarta riga `.8rem --ink2`, oppure sparisce del tutto: è già in Abbonamenti. Scelgo di **toglierla** e di lasciarla solo nella §3.2 (dove resta "la tua parte"). Dico chiaramente che la cifra "totale" allora non si vede più a colpo d'occhio, ma si ricava toccando una riga di Abbonamenti. Se il revisore la ritiene necessaria, va come quarta riga.
- In questa schermata `--ok` vale come "buona notizia" (risparmio). È l'unica eccezione alla regola §1.4, ed è accettabile perché è lo stesso significato positivo.

### 5.2 Torta per tipo (P2, B)
Resta visibile, ma più piccola: svg 116 → **96px** e testo centrale solo "37.42" (togliere "CHF al mese", che è già nella card sopra).
Legenda `.8rem`, importi `--ink2` senza "CHF".
L'intestazione "LA TUA SPESA PER TIPO" diventa "Per tipo".

### 5.3 Incassi degli ultimi 6 mesi e puntualità (P2, M)
Le due sezioni vanno dietro **una riga di apertura** "Incassi e puntualità ›", con lo stesso meccanismo `pastdrop`/Set della tendina e stato ricordato in `localStorage`.
- Aperta: il grafico a barre resta com'è, l'altezza scende da circa 230 a **160 px** e la griglia passa a 3 linee (0, metà, max) invece di 4. La legenda "Incassato / Mancante" diventa più piccola.
- Il colore "Mancante" delle barre: oggi è un arancione desaturato. Propongo `--accent-soft` per "mancante" e `--accent` per "incassato", così il grafico segue il tema invece di introdurre un terzo colore.
- Puntualità: resta, nella stessa sezione aperta.

---

## 6. Promemoria (P1/P2; vincolo: calendario e "Già passati")

### 6.1 Banner web (P1, B)
"Nella versione web le notifiche non sono disponibili…" (3 righe sempre visibili) diventa un `.hint` **con il pulsante ✕** (lo stile c'è già: `.hint button`).
Dopo la chiusura si salva `S.settings.webNoteSeen = true` e il banner non torna. Testo più corto: "Sul web niente notifiche: scadenze e ritardi li vedi aprendo l'app."

### 6.2 Calendario (P1, B)
- **Fine settimana**: il numero passa da `--warn` (arancione) a `--ink2`. Il colore è riservato agli stati (§1.4).
- **Oggi**: si toglie l'etichetta "oggi" da .5rem sopra il numero. Il numero diventa `--accent` 800 con un puntino di 4 px sotto, `--accent`. Un'etichetta così piccola non si legge e rende la riga più alta.
- **Stati (vincolo)**: restano. "In arrivo" è un disco pieno `--accent` con il numero `--on-accent`. "In pausa" è un disco `--accent-soft`. "Già passato" è un cerchio **tratteggiato** 1.5px `--accent`.
- Celle a `.92rem` e testa dei giorni L M M G V S D a `.7rem` 600 `--ink2`.
- **Legenda**: la frase "Dicembre ha 31 giorni. Pieno = promemoria in arrivo, chiaro = in pausa, tratteggiato = già passato." (2 righe) diventa una **legenda grafica su 1 riga**, `.7rem --ink2`:
  `● in arrivo   ◍ in pausa   ◌ passato`. Ogni simbolo è un mini-cerchio da 10 px disegnato con lo stesso CSS delle celle. "Dicembre ha 31 giorni" si toglie, perché lo dice già il calendario.
- **"Già passati a dicembre" (vincolo)**: resta sotto la legenda, ma come mini-lista:
  intestazione "Già passati a dicembre" `.8rem` 600 `--ink2`, poi una riga per voce "Tutti · gio 3 dic, 09:00" `.8rem --fg`. Si toglie "alle". Separatore 4 px, senza `<br>` concatenati. Se ci sono più di 3 voci, si vedono le prime 3 più "+2 ›", che apre le altre.

### 6.3 Lista "I tuoi promemoria" (P1, B)
- Intestazione "I tuoi promemoria" (non maiuscola).
- Riga: "Il 3 del mese · 09:00" 1rem **600** (oggi 800, 1.05rem). Seconda riga "Prossimo dom 3 gen" `--ink2` .8rem, **una riga**. "Tutti gli abbonamenti" si toglie quando vale per tutti, perché è il caso normale; se vale per alcuni, si mostra "Netflix, Spotify".
- La nota in fondo "Il giorno del promemoria è la scadenza: dopo, chi non ha pagato risulta in ritardo." si sposta nel foglio "Nuovo/Modifica promemoria", sotto il campo del giorno, dove serve davvero.

---

## 7. Impostazioni (P2)

Oggi ci vogliono più di 2 schermate di scorrimento solo per l'aspetto. Proposta:

### 7.1 Tema in una fila (P2, rischio M)
- `TEMA`: i 7 temi (vincolo) restano tutti **visibili e scelti con un tocco**, ma in **una sola fila orizzontale scorrevole**: cerchi `.sw` da 52px, nome sotto `.7rem`, gap 12 px, padding 16. Il tema scelto ha l'anello `0 0 0 2px var(--cell), 0 0 0 4px var(--accent)`, come i colori.
  Altezza: da circa 680 a circa 104 px. Si toglie lo sfondo grigio `.theme { background: var(--bg) }`: resta solo il cerchio.
- Rischio: una fila scorrevole nasconde 1–2 temi a destra. Per mitigarlo, a 390 px entrano 5,5 cerchi e il mezzo cerchio tagliato fa capire che si può scorrere. Va fatto lo `scrollIntoView` sul tema selezionato.
- La **fila di anteprima delle 9 icone** (`.iconprev`) esce dalla pagina principale e si sposta nel foglio "Aspetto" (§7.2). Le icone in tema si vedono comunque subito nelle altre schede.

### 7.2 Foglio "Aspetto" (P2, rischio M)
Sotto la fila dei temi c'è una riga `Colori e sfondo   Alpino ›` (solo con il tema Predefinito, come oggi i Colori). Apre un `.sheet` con:
- i 12 colori (`.swatches`, invariati, cerchi 36 → 32 px);
- `Sfondo` (Del colore / Neutro / Caldo);
- chiaro / scuro / sistema (oggi nella sezione "Aspetto" separata);
- l'anteprima delle icone.
- La nota "L'ultimo cerchio colorato apre la tavolozza…" si toglie, perché il cerchio arcobaleno si spiega da solo. Se serve, `aria-label="Colore personalizzato"`.

### 7.3 Il resto: lista grouped come iOS (P2, B)
Le sezioni restano (Accesso, Messaggi, Sollecito automatico, Backup, Aiuto, Dati), con queste regole:
- ogni `.secfoot` passa a **1 riga al massimo**. Esempio: "Il numero viene aggiunto ai messaggi, così chi deve pagare sa subito dove mandare i soldi." diventa "Aggiunto ai messaggi di richiesta.";
- "Guarda il video tutorial" resta (vincolo) e la nota diventa "30 secondi.";
- "Cancella tutti i dati" resta `.danger`, da sola, in fondo.

---

## 8. Schermata d'entrata e accesso Face ID / codice (P3)

Vincolo: il logo con moneta e lancette, l'animazione e lo sblocco restano.
- `.lock h2` 1.6rem resta. Sotto il titolo va **una sola riga** (`.gr`).
- `.lock .note` (.78rem, opacità .75) va tolta, oppure mostrata solo dopo un errore. (B)
- Il pulsante "Sblocca" ha raggio 16 → **14px** (coerente con `.group`) e la stessa altezza.
- Il tastierino del codice non cambia.
- Tutorial: va bene così. Unica cosa: `.tut p` → `max-width: 32ch`, per righe più corte.

---

## 9. Riepilogo delle priorità

| # | Modifica | Schermata | P | Rischio |
|---|---|---|---|---|
| 1 | Scala tipografica 5 livelli / 3 pesi, sechead non maiuscolo | globale | P1 | B |
| 2 | Spaziature 4/8/12/16/24, gruppi a 24 px, raggio 14 | globale | P1 | B |
| 3 | Colore = stato (via verde e arancione decorativi) | globale | P1 | B |
| 4 | Card riassunto a una cifra + stato "Tutti in pari" | Mese | P1 | M |
| 5 | Ritardo una volta in intestazione, righe a 1 riga, senza barrato | Mese | P1 | M |
| 6 | Persone in pari compresse in fondo | Mese | P1 | M |
| 7 | WA/SMS/Copia → icone sulla riga "Segna tutto pagato"; Numero fuori dalla lista | Mese | P1 | M |
| 8 | Abbonamenti a 2 righe, prova gratuita come badge, totale in 1 riga | Abbonamenti | P1 | B |
| 9 | Banner web chiudibile, legenda grafica, niente arancione nei weekend | Promemoria | P1 | B |
| 10 | Group più opaco sui temi con decorazioni; "Oggi" solo fuori dal mese corrente | globale/Mese | P1 | B |
| 11 | Barra schede: "Mese", nessun grassetto sull'attiva, icone 22 px | globale | P1 | B |
| 12 | Foglio Persona (numero + anteprima messaggio) | Mese | P2 | M |
| 13 | Scheda abbonamento: Con chi in alto, "Altre opzioni", Tipo a espansione | Modifica | P2 | M |
| 14 | Statistiche: card a una cifra; barre e puntualità dietro un tocco | Statistiche | P2 | M |
| 15 | Temi in una fila + foglio "Aspetto" | Impostazioni | P2 | M |
| 16 | "CHF" più piccolo nelle righe | globale | P2 | B |
| 17 | Ramo Sakura più in alto | tema Sakura | P2 | B |
| 18 | Ordine per prossimo addebito; entrata senza nota | Abbonamenti/Entrata | P3 | B |

## 10. Rischi e come limitarli

1. **Azioni solo-icona meno comprensibili** (n. 7). Mitigazioni: `aria-label`, l'hint al primo uso e il foglio Persona con i pulsanti etichettati.
2. **Informazione "nascosta" ritenuta persa** (rinnovi, avvisi, puntualità, anteprima icone). Ogni elemento tolto dalla vista ha un posto preciso a un tocco, indicato in ogni sezione. Il revisore può verificarlo con la tabella §9.
3. **Ritardi diversi nella stessa persona.** Se Luca ha un abbonamento in ritardo e uno no, l'intestazione mostra il ritardo massimo (come oggi `late = max`). La riga non in ritardo mostra "entro 18 dic" come seconda riga (§2.4), così non si perde nulla.
4. **Persone in pari compresse.** Togliere una spunta per errore richiede ora un tocco in più. È accettabile, perché è il caso raro.
5. **Temi.** Tutte le modifiche usano `--accent`, `--accent-soft`, `--ink2`, `--cell`, `--ok`, `--late`, `--warn` e `--sep`, che `applyTheme()` ricalcola già per ogni tema e per la modalità scura.
   Da verificare a vista: Aurora (cell scura `#0F1A22`, `--accent-soft` molto scuro) per i pulsanti-icona su `--accent-soft`. Se il contrasto è sotto 3:1, usare `--accent` pieno con l'icona `--on-accent`.
6. **Larghezza minima (≤ 359 px, font 14 px).** La riga "Segna tutto pagato · 25.60 + 3 icone" può non starci. In quel caso, sotto 360 px, l'importo va a capo o si usa "Tutto pagato".
7. **Stato in più** (`expandedPaid`, `webNoteSeen`, sezione statistiche aperta). Va gestito come `expandedPast`. `webNoteSeen` finisce nei backup: serve il default in `load()` (riga ~712).
8. **Test.** Dopo ogni P1, rifare le foto 1, 2, 5 e 8 (Sakura) e 9 (Stelle) a 390 px e confrontarle con `agenti/prima/`.
