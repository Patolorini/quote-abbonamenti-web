# 02 · Proposta minimal per Quote Abbonamenti

Autore: designer-minimal (livello 2), 9 dicembre 2026. **Versione 2**: risponde alle 22 critiche di `02b-critiche.md`. Le risposte punto per punto sono nel §0.
Basi: `agenti/01-ricerca.md`; `index.html` (CSS righe 20–348, `chf()` riga 411, `THEMES` riga 596, `applyTheme()` riga ~626, `renderMonth` 1035, `renderSubs` 1128, `renderStats` 1377, `renderReminders` 1463, `renderSettings` 1639); le foto in `agenti/prima/`.

**Idea guida:** una riga dà un'informazione, e un colore indica uno stato. Nessuna funzione viene tolta.
**Questo giro:** 12 voci P1 da fare insieme (§10). Tutto il resto va nella lista "Dopo".
**Rischio:** B = solo CSS o testi; M = cambia l'HTML generato o aggiunge stato; A = cambia un flusso.

---

## 0. Risposte alle critiche (02b)

| # | Critica | Esito | Come |
|---|---|---|---|
| 1 | WA/SMS/Copia solo icone | **Accettato** | Restano tre `.act` con l'etichetta, come pillole compatte (§3.5). Tolto l'hint "Tocca per chiedere…". |
| 2 | "Questo mese" → "Mese" | **Accettato** | Le etichette restano identiche. Si toglie solo il grassetto della scheda attiva (§2.6). |
| 3 | `<span class="cur">` dentro `chf()` | **Accettato** | `chf()` non si tocca. L'eventuale `chfNode()` va nella lista "Dopo" (P3), solo per `.amt` di Mese e per l'importo di Abbonamenti. |
| 4 | Persone in pari compresse | **Accettato con dettagli** | `.ck:not(.on)` resta sempre visibile, perché chi deve pagare non viene mai compresso. Chi ha arretrati non può stare "In pari", perché i suoi arretrati contano nel dovuto, quindi la sua `.pastdrop` resta visibile. Nei mesi passati vale la stessa regola (§3.4). |
| 5 | Campi con id di test dietro espansione | **Accettato** | Si comprime solo la griglia Tipo. "Altre opzioni" diventa un semplice raggruppamento sempre aperto, e la cosa passa in "Dopo" (§5). |
| 6 | Temi in una fila scorrevole | **Accettato** | Griglia 4 + 3 di cerchi da 56 px, `.theme[data-theme]` invariato (§8, in "Dopo"). |
| 7 | Legenda dentro `.cal` con `.d` | **Accettato** | La legenda usa una classe nuova, `.lg`, ed è un fratello che sta **dopo** `.cal`, non dentro. `.calhead` non si tocca (§7.2). |
| 8 | `localStorage` per lo stato UI | **Accettato** | Barre e puntualità sono **chiuse a ogni apertura** e non si ricorda nulla. `webNoteSeen` va in `S.settings`, con il default in `load()`. |
| 9 | Troppi fogli nuovi | **Accettato** | Il foglio Persona e il foglio Aspetto sono rinviati. La riga Numero compare solo se la persona deve pagare e non ha un numero. I numeri si modificano in Impostazioni › Messaggi, in una riga per persona già pagante, senza foglio (§3.6). Tipo a espansione e barre dietro un tocco vanno in "Dopo". |
| 10 | Scala tipografica su tutto il CSS | **Accettato** | Ci sono 5 variabili `--fs-*`, applicate solo alle classi della tabella in §2.1. Le altre classi restano come sono. |
| 11 | Ramo Sakura con `top` negativo | **Accettato** | Il ramo non si sposta. "Oggi" è nascosto sul mese corrente. `#deco` ha già `pointer-events: none` (riga 177). Opacità del ramo .5 → .42. |
| 12 | Troncamento della riga secondaria | **Accettato** | Priorità: **nuovo prezzo > scadenza diversa > rata**. `.change` non si tronca mai e va a capo (§3.3). |
| 13 | Testi della card riassunto | **Accettato** | Testi esatti per 5 casi in §3.2: corrente, con arretrati, futuro, tutti in pari, nessuno deve. |
| 14 | Contrasto di `--accent-soft` | **Accettato e misurato** | Al 20% il contrasto su `--cell` è 1.29–1.33:1 in tutti i temi chiari, quindi **non passa** il test. Al 30% Predefinito resta a 1.48. **Al 35% tutti i temi passano**, da 1.58 a 2.55. Per barra e grafico si usa quindi `color-mix(in srgb, var(--accent) 35%, var(--cell))` (§2.4). |
| 15 | Riordino subito dopo la spunta | **Modificato** | L'ordine resta **alfabetico**. Il gruppo "In pari" si calcola solo quando si entra nella schermata o si cambia mese (istantanea). Una spunta non sposta nessuna persona finché non si cambia vista (§3.4). |
| 16 | `›` sull'intestazione persona | **Accettato** | Niente `›`: l'intestazione resta solo testo. |
| 17 | Banner web | **Accettato e verificato** | Oggi il banner compare solo con `!A`, cioè solo sul web (riga 1465), e resta così. `webNoteSeen` va nei backup, con default `false`. |
| 18 | `.lock .note` solo dopo errore | **Modificato** | La nota è "I tuoi dati restano solo su questo telefono." (riga 373): è una rassicurazione sulla privacy, non un errore, quindi **resta com'è**. `.err` e `#lockSeg` non si toccano. L'entrata non cambia in questo giro. |
| 19 | Modo scuro | **Accettato e misurato** | C'è una riga "Scuro:" in ogni schermata. Ho trovato un problema: `--ink2` chiaro `#6F7C79` su `#FFFFFF` ha contrasto **4.34:1, sotto 4.5**. Si corregge in `#636F6C`, che dà 5.22:1 su bianco, 4.59 su `--bg` e 4.67 su Sakura. Lo scuro `#8D8D93` ha già 4.85–5.34:1 (§2.3). |
| 20 | Selettori di test | **Accettato** | C'è una sezione fissa, il §1. |
| 21 | Stati vuoti | **Accettato** | Vedi §9. |
| 22 | Al massimo 12 voci P1 | **Accettato** | Vedi §10. |

---

## 1. Selettori e testi da NON toccare (sezione fissa per lo sviluppatore)

Devono restare **presenti, con lo stesso testo e raggiungibili senza tocchi in più**:
`button[aria-label="Nuovo abbonamento"]` · `#fName` · `input[aria-label="Costo"]` · `input[aria-label="Nome persona"]` · `input[aria-label="Quota"]` · `#shSave` · `.ck` · `.ck:not(.on)` · `.pastdrop` · `.act` con il testo "WhatsApp", "SMS", "Copia" · `#lockSeg` · `.theme[data-theme]` (un elemento per tema) · `#fStart` · `label[for=swPastPaid]` · `label[for=swOwnRem]` · `#remDay` · `#remTime` · `#tut` · il testo delle 5 schede nella `nav` ("Questo mese", "Abbonamenti", "Statistiche", "Promemoria", "Impostazioni") · `.calhead` · il numero di `.cal .d`.

Regole che ne derivano:
- **Nessun elemento nuovo** può usare le classi `.d`, `.ck` o `.act`.
- La funzione `chf()` non cambia, perché finisce nei messaggi e negli `aria-label`.

---

## 2. Regole globali

### 2.1 Tipografia: 5 variabili, applicate solo a queste classi (P1, B)
Su `:root` vanno aggiunte:
`--fs-title: 1.6rem; --fs-hero: 2rem; --fs-body: 1rem; --fs-sub: .8rem; --fs-min: .7rem`.

| Classe | Oggi | Dopo |
|---|---|---|
| `.top h1` | 1.8rem 800 | `var(--fs-title)` 800 |
| `.hero` (nuova, cifra della card in Mese) | — | `var(--fs-hero)` 800, `tabular-nums`, `line-height: 1.1` |
| `.kpis div:first-child b` (Statistiche) | 1.5rem | `var(--fs-hero)` |
| `.sechead` | .78rem, uppercase, letter-spacing .02em | `var(--fs-sub)` 600, **senza uppercase e senza letter-spacing** |
| `.sub` | .8rem | `var(--fs-sub)` (valore uguale, ora condiviso) |
| `.secfoot` | .8rem | `var(--fs-sub)` |
| `.calnote` | .8rem | `var(--fs-sub)` |
| `.change` | .74rem 600 | `var(--fs-sub)` 600 |
| `.per` | .7rem | `var(--fs-min)` |
| `.badge` | .72rem 700 | `var(--fs-min)` 700 |
| `.key`, `.lg` (nuova) | .74rem | `var(--fs-min)` |

- **Non cambiano**: `.tabbar button` (resta .64rem), `.stats`, `.seg`, `.chip`, `.cat`, `.theme`, `.lock`, `.tut`, `.pad`, `.toast` e tutto il resto.
- **Pesi**: il titolo della riga abbonamento in `renderSubs` passa da 800 a 600. La riga del promemoria in `renderReminders` passa da `fontWeight = "700"` a 600. Il resto non cambia.

### 2.2 Spaziature e raggi (P1, B)
- `.sechead` ha `padding: 24px 16px 8px` (oggi 14/6) e `.view` ha `gap: 6px` (invariato): tra un gruppo e il successivo ci sono circa 30 px, sempre uguali.
- `.row` ha `padding: 12px 16px` e `min-height: 48px` (oggi 11 px e 46 px).
- `.group` passa a `border-radius: 14px` (oggi 12). Nessuna ombra nuova.

### 2.3 Colore = stato (P1, B)
| Variabile | Solo per |
|---|---|
| `--accent` | elementi toccabili, scheda attiva, interruttori |
| `--ok` | `.ck.on`, "✓ Tutti in pari", "risparmi" in Statistiche |
| `--late` | ritardo: una volta per persona e nella card |
| `--warn` | prova gratuita, nuovo prezzo |
| `--ink2` | testo secondario, righe e importi già pagati |

- Spariscono il verde di "Incassato" e "Pagato il…", l'arancione di "Mancante" e l'arancione dei weekend nel calendario.
- **Correzione di contrasto:** `--ink2` chiaro passa da `#6F7C79` a **`#636F6C`**, sia in `:root` (riga 20) sia in `applyTheme()` (`"--ink2": dark ? "#8D8D93" : "#636F6C"`).
  Contrasti misurati: 5.22:1 su `#FFF`, 4.59 su `#EAF2F0` e 4.67 su `#FCEFF4` (Sakura). Il valore attuale è 4.34:1 e non raggiunge AA.
- Scuro: `#8D8D93` dà 4.85:1 su Predefinito scuro, 5.16 su `#1C1C1E`, 5.28 su Stelle e 5.34 su Aurora. Va bene così.

### 2.4 Tracce chiare (barra, grafico) (P1, B)
Per la barra di avanzamento della card in Mese (`.bar`) e per le barre "Mancante" del grafico serve una variabile nuova, calcolata in CSS:
`--track: color-mix(in srgb, var(--accent) 35%, var(--cell))`.
Contrasto su `--cell`, misurato per tema:

| Tema | Contrasto |
|---|---|
| Predefinito | 1.58 |
| Predefinito scuro | 1.88 |
| Mare | 1.63 |
| Sakura | 1.67 |
| Sakura scuro | 2.09 |
| Autunno | 1.65 |
| Neve | 1.62 |
| Neve scuro | 2.19 |
| Stelle | 2.55 |
| Aurora | 2.49 |

In tutti i casi si supera la soglia di 1.5:1.
- `--accent-soft` resta per gli sfondi dei pulsanti (`.act`, `.btn.ghost`, `.hint`), dove sopra c'è testo `--accent` e quindi non serve il contrasto della traccia.

### 2.5 Temi con decorazioni (P1, B)
- `html.has-deco #app .group`: `--cell` passa dall'84% al **92%**. Petali e stelle non coprono più gli importi.
- Il ramo Sakura non si sposta. Cambia solo `#deco .branch { opacity: .42 }` (oggi .5).
- Il conflitto con "Oggi" sparisce perché "Oggi" è nascosto sul mese corrente (§3.1).

### 2.6 Barra delle schede (P1, B)
- Etichette, icone e dimensioni restano come sono.
- Cambia solo `.tabbar button.on { font-weight: 600 }` (oggi 700). Il grassetto che fa "saltare" la parola si riduce, ma la scheda attiva resta distinguibile perché è in `--accent`.

---

## 3. Questo mese

### 3.1 Intestazione (P1, B)
- "Oggi" si mostra **solo quando `view` non è il mese corrente**. Le frecce ‹ › non cambiano.
- **Scuro:** nessun cambiamento.

### 3.2 Card riassunto: testi esatti (P1, M)
La struttura nuova sostituisce `.stats` a 3 colonne e `.latebar`:
```
<small class="sub">{etichetta}</small>
<b class="hero">{cifra}</b>
<div class="bar"><i></i></div>           (4px; traccia var(--track), riempimento var(--ok))
<div class="sub">{riga1}</div>
<div class="sub late">{riga2}</div>     (solo se esiste)
```
Il padding è di 16 px. Tra l'etichetta e la cifra ci sono 2 px, tra la cifra e la barra 10 px, tra la barra e riga1 8 px.
`mese` è il nome del mese minuscolo, come in `MONTHS`. `n` = `lateCount`.

| Caso | etichetta | cifra | riga1 | riga2 |
|---|---|---|---|---|
| Mese corrente o passato, c'è da incassare | `Da incassare a dicembre` | `CHF 30.40` (= total − paid) | `Incassati CHF 12.10 su CHF 42.50` | `2 persone in ritardo` / `1 persona in ritardo` |
| … e ci sono arretrati | uguale | uguale | uguale | `2 persone in ritardo · CHF 25.60 dai mesi passati` |
| Mese futuro (n = 0, nessun arretrato) | `Da incassare a gennaio` | `CHF 42.50` | `Incassati CHF 0.00 su CHF 42.50` | *(nessuna riga: mai "0 in ritardo")* |
| Tutti in pari (total − paid = 0 e nessun arretrato) | `Dicembre` | `✓ Tutti in pari` (`--fs-body` 1.1rem 600, `--ok`, **non** `.hero`) | `Incassati CHF 42.50` | — (anche la barra si nasconde) |
| Nessuno deve pagare (total = 0) | resta l'attuale `secfoot` "Questo mese nessuno deve pagare niente." | | | |

- Se `n = 0` ma ci sono arretrati (caso raro), riga2 è `CHF 25.60 dai mesi passati`.
- **Scuro** (foto 7): la cifra è `--fg` su `--cell`, la traccia `--track` ha contrasto 1.88. Da verificare: `--late` `#FF6961` su `#1C1C1E`.

### 3.3 Persona che deve pagare (P1, M)
**Intestazione** (`.sechead`, solo testo, nessun `›`):
- a sinistra il nome `Luca`, `--fg` 600 (oggi in maiuscolo grigio);
- a destra lo stato attuale, accorciato. Con ritardo: `6 g di ritardo · CHF 12.80` `--late`. Con arretrati: `2 mesi arretrati · CHF 25.60` `--late`. Altrimenti: `Deve CHF 12.80` in **`--ink2`** (oggi `--warn`).

**Riga abbonamento**: `[○] [tile] Disney+ ...... CHF 6.45`, alta 48 px.
- Testo barrato tolto da `.paidname`: le righe pagate hanno nome e importo in `--ink2` e la spunta `--ok`.
- Al massimo **una** riga `.sub`, scelta in quest'ordine:
  1. **Nuovo prezzo**, `.change`: `Da gennaio: CHF 7.45 (nuovo prezzo)` (testo invariato). **Mai troncato**: può andare a capo.
  2. **Scadenza diversa** da quella che determina lo stato nell'intestazione, `.sub`: `entro 18 dic`, oppure `scaduto il 3 dic` se è in ritardo ma con un ritardo minore di quello mostrato.
  3. **Rata**, `.sub`: `rata di CHF 99.00 all'anno` oppure `rinnovo: quota intera`.
  4. Altrimenti nessuna riga secondaria.

  Se valgono sia 1 sia 2 o 3, si mostra `.change` e il resto si lascia al dettaglio dell'abbonamento. Le `.sub` dei casi 2 e 3 hanno `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`.
- Le righe **pagate** non hanno nessuna riga secondaria ("Pagato il gio 3 dic" va solo nell'`aria-label` della `.ck`).
- Le righe **non pagate e non in ritardo** perdono "Da pagare entro 3 gen" se coincide con la scadenza in intestazione.

**Arretrati (`.pastdrop`, logica invariata)**:
- La riga ha testo `--fg` 400. L'importo è `--late` 600 e `›` è `--ink2`. Oggi tutta la riga è rossa e grassetta.
- Le righe aperte hanno come titolo `Disney+ · novembre` e come `.sub late` `36 g di ritardo` (abbreviato da "Scaduto il … · in ritardo di … giorni"). Rientro sinistro 28 px.
- **Scuro:** `--ink2` sulle righe pagate a 4.85–5.34:1. Va bene.

### 3.4 Persone in pari (P1, M)
- **Quando si calcola.** In `renderMonth` si tiene un'istantanea `settledSnap = { key: mkey(y,m) + tab, set }`, ricalcolata solo quando cambia mese o scheda, oppure all'avvio.
  Una persona già nello `set` viene mostrata compressa. Una persona che diventa in pari **dopo** una spunta resta al suo posto, con tutte le `.ck.on`, finché non si cambia vista. L'ordine resta alfabetico.
- **Come appare.** Dopo le persone che devono c'è un'intestazione `.sechead` "In pari" e **un solo gruppo**, con una riga per persona:
  `Giulia ........................ ✓ CHF 12.10 ›`
  La riga è `button.pastdrop.settled` (stesso meccanismo, nuovo Set `expandedPaid`), con il nome `--ink2`, ✓ `--ok` e l'importo `--ink2`.
  Toccandola si apre sotto con le sue righe `.ck.on`, per togliere un pagamento.
- **Garanzie per i test.**
  - Chi ha anche una sola `.ck:not(.on)` o un solo arretrato **non entra mai** in "In pari", quindi `.ck:not(.on)` e `.pastdrop` restano sempre visibili.
  - Per non confondere i test che cercano `.pastdrop`, il bottone compresso usa la classe **`.settled`** e non `.pastdrop`. Lo stile si condivide con un selettore `.pastdrop, .settled`.
- **Mesi passati** (navigando con ‹): vale la stessa regola. Di solito quasi tutti sono "In pari", quindi la pagina diventa una lista di righe da 48 px. Chi ha ancora arretrati resta sopra, con la sua `.pastdrop`.

### 3.5 Azioni: WhatsApp / SMS / Copia (P1, B)
- I 3 `.act` restano, con il testo invariato. Diventano pillole compatte:
  `.act { flex: none; height: 34px; padding: 0 14px; border-radius: 999px; font-size: .8rem; font-weight: 600 }`. Lo sfondo `--accent-soft` e il colore `--accent` non cambiano.
- `.acts { justify-content: flex-start; gap: 8px; padding: 10px 16px }`.
- **Disposizione:**
  - da 375 px in su: una riga con `[WhatsApp] [SMS] [Copia]` a sinistra e il link "Segna tutto pagato" a destra (`margin-left: auto`, `--accent`, `--fs-sub` 600). Con gli arretrati diventa "Tutto pagato · CHF 25.60";
  - sotto 375 px: due righe, prima le pillole e poi "Segna tutto pagato" come riga `.row.tap` (quella di oggi).
  - In pratica: `@media (max-width: 374px)` mette la riga "Segna tutto pagato" sotto. Lo sviluppatore può anche lasciarla sempre come riga a parte, se più semplice: si risparmia comunque la riga Numero.
- La riga "Segna tutto pagato" mantiene lo stesso listener di oggi.
- **Scuro:** testo `--accent` su `--accent-soft`, da verificare almeno a 4.5:1 su Predefinito scuro e Aurora.

### 3.6 Riga "Numero" (P1, M)
- **Compare solo se** la persona deve qualcosa (`owed.length || past.length`) **e** `!S.contacts[p.key]`.
- Testo: etichetta `Numero` a sinistra e input con placeholder `Aggiungi numero` (`--accent`). Logica e `id="ph-…"` invariati.
- Se il numero c'è, la riga non compare.
- **Dove si modifica dopo:** in Impostazioni › Messaggi si aggiunge, sotto le righe esistenti, una riga per ogni persona nota (le chiavi di `S.contacts` più i membri degli abbonamenti): `Giulia      +41 79 …`. È un input `tel` con lo stesso `change` handler. Nessun foglio nuovo. La `secfoot` della sezione diventa "Il numero viene usato per WhatsApp e SMS."

---

## 4. Abbonamenti (P1, B)

### 4.1 Riga: al massimo 2 righe
```
[tile] Microsoft 365 Family  [prova fino 25 dic]      CHF 99.00
       Giulia, Luca, Marco · tua CHF 49.50              all'anno
```
- Titolo 600. La `.sub` è **una sola**: `Con {persone} · tua CHF x` diventa `{persone} · tua CHF x`. È troncata con `…`.
- Si tolgono dalla lista "≈ CHF 8.25 al mese · rate mensili · rinnovo a marzo" e "Rinnovo lun 15 mar · avviso mer 10 feb". Restano nella scheda abbonamento, che li mostra già come campi.
- **Eccezione:** se il rinnovo cade entro 30 giorni, la `.sub` diventa `{persone} · rinnovo 15 mar`.
- **Prova gratuita:** `.badge.mid` `prova fino 25 dic` accanto al titolo. Se manca lo spazio, va al posto della `.sub`.
- `.per` resta (`all'anno`, `ogni 3 mesi`) a `--fs-min`.

### 4.2 Totale
La `secfoot` diventa una riga sola: `La tua parte ≈ CHF 37.42 al mese`. Il totale e l'importo annuale restano in Statistiche.

- **Scuro:** il badge `--warn` `#F0A35A` su un fondo con il 15% di warn. Da verificare.

---

## 5. Scheda abbonamento ("Dopo", P2)
Solo due cose, tutte e due rinviate:
- **Tipo a espansione sul posto.** Una riga `Tipo   [tile 24px] Video ›`: al tocco si apre sotto la griglia `.cats` invariata, che si richiude dopo la scelta. Nessun foglio.
- **"Con chi lo dividi" sale al secondo posto.**

Tutti i campi del §1 restano visibili come oggi. La nota sotto la data si accorcia subito (P1, B, rientra nella voce 9): "Dal mercoledì 1 luglio 2026. L'addebito è il 1 di ogni mese." diventa `L'addebito è il 1 di ogni mese.`

---

## 6. Statistiche

### 6.1 Card principale (P1, B)
```
La tua parte                                      (.sub)
CHF 37.42 al mese                                 (hero; "al mese" var(--fs-body) 400 --ink2)
CHF 449.10 all'anno · risparmi CHF 509.10         (.sub; "risparmi CHF 509.10" --ok 600)
```
- La `secfoot` "In tutto gli abbonamenti costano ≈ …" **resta**, ma dentro la card come quarta riga `.sub`: `In tutto ≈ CHF 79.85 al mese`. Si toglie un blocco senza perdere il dato.
- `.kpis` passa da una griglia a 2 colonne a una colonna sola.
- Torta: svg da 116 a **96 px**. Il testo centrale "CHF al mese" si toglie e resta il numero.
- **Scuro:** `--ok` `#5FD38D` su `#1C1C1E`. Va bene.

### 6.2 "Dopo" (P2)
- Barre e puntualità dietro una riga `Incassi e puntualità ›`, **chiusa a ogni apertura**, senza memoria.
- Le barre "Mancante" usano `var(--track)`, che sta già nella voce 11 P1 perché è la stessa variabile.

---

## 7. Promemoria (P1, B)

### 7.1 Banner web
Solo sul web (`!A`, come oggi). Ha un ✕ (`.hint button`) e testo `Sul web le notifiche non arrivano: scadenze e ritardi li vedi aprendo l'app.`
Il ✕ imposta `S.settings.webNoteSeen = true` e poi `save()`. Il default `false` va in `load()`.

### 7.2 Calendario (`.cal`, `.calhead` e `.cal .d` invariati nel numero)
- Il weekend nelle celle passa da `--warn` a `--ink2`. Le lettere S e D in testa passano a `--ink2`.
- Le celle e gli stati (pieno / chiaro / tratteggiato) restano. Il cerchio tratteggiato dei passati è un vincolo.
- **Legenda grafica**, **fuori** da `.cal`, come fratello successivo dentro lo stesso `.group`:
  `<div class="lg"><span><i class="on"></i>in arrivo</span><span><i class="paused"></i>in pausa</span><span><i class="past"></i>passato</span></div>`
  con `.lg { display:flex; gap:14px; padding: 0 16px 8px; font-size: var(--fs-min); color: var(--ink2) }` e `.lg i { width:10px; height:10px; border-radius:50%; display:inline-block; margin-right:5px }`.
  I tre stati: `.on` con sfondo `--accent`, `.paused` con sfondo `--accent-soft`, `.past` con bordo `1.5px dashed var(--accent)`.
  La frase "Dicembre ha 31 giorni. Pieno = …" si toglie.
- **"Già passati a dicembre"** (vincolo) resta sotto la legenda come mini-lista:
  - intestazione `Già passati a dicembre` (`.calnote` 600);
  - righe `Tutti gli abbonamenti · gio 3 dic, 09:00` (`.calnote` `--fg`), una per `<div>` invece dei `<br>`.
- "oggi" sopra il numero (.5rem) resta per ora: toglierlo non porta abbastanza vantaggio rispetto al rischio di confondere il giorno corrente.

### 7.3 Lista
- La riga ha titolo 600. La `.sub` è `Prossimo: dom 3 gen` e "· Tutti gli abbonamenti" si toglie quando `r.all` è vero.
- La nota in fondo "Il giorno del promemoria è la scadenza…" si sposta nel foglio del promemoria, sotto `#remDay`, come `secfoot`.

- **Scuro:** il tratteggio `--accent` su `--cell` scuro. La legenda è `--ink2` e regge.

---

## 8. Impostazioni ("Dopo", P2; in P1 solo la riga dei numeri del §3.6)
- **Temi:** griglia `repeat(4, 1fr)` di 7 `.theme[data-theme]`, un elemento per tema (4 + 3). Cerchio `.sw` da **56 px**, nome sotto `--fs-min`, `.theme { background: none; padding: 4px }`.
  Il tema selezionato ha l'anello `0 0 0 2px var(--cell), 0 0 0 4px var(--accent)`. Altezza circa 190 px (oggi circa 680).
- La fila `.iconprev` si toglie dalla pagina: le icone in tema si vedono nelle altre schede.
- Sotto la griglia, uno dopo l'altro: Colori (solo Predefinito, cerchi 36 → 32 px, nota "L'ultimo cerchio…" tolta e `aria-label="Colore personalizzato"` sul cerchio arcobaleno), Sfondo, poi Chiaro/Scuro/Sistema.
- Le note `secfoot` stanno su una riga.
- **Scuro:** l'anello del tema selezionato `--accent` su `--cell` scuro. Va bene.

---

## 9. Stati vuoti (con la nuova tipografia)
Restano i testi e i pulsanti di `emptyState()`. Si applica solo questo:
- `.empty b` passa da 1.05rem a `var(--fs-body)` 600;
- il paragrafo usa `var(--fs-sub)`, `--ink2`, `max-width: 32ch`;
- i pulsanti `.btn` restano.

| Schermata | Cosa si vede |
|---|---|
| Questo mese, senza abbonamenti | Titolo `Dicembre 2026` senza "Oggi". "Benvenuto!", 2 righe di testo, "Aggiungi il primo abbonamento" (pieno) e "Prova con dati di esempio" (ghost). Niente card riassunto, come oggi. |
| Promemoria, senza promemoria | Niente calendario, solo il banner web chiudibile. "Nessun promemoria", testo e il pulsante "Promemoria il 1° del mese alle 09:00". |
| Statistiche, senza dati | "Ancora niente da mostrare", testo e "Prova con dati di esempio". |
| Abbonamenti, senza dati | "Nessun abbonamento", con i due pulsanti di oggi. |

---

## 10. Priorità di questo giro: 12 voci P1, realizzabili insieme

| # | Voce | § | Rischio |
|---|---|---|---|
| 1 | Variabili `--fs-*` sulle classi della tabella; `.sechead` non maiuscolo; tabbar attiva a 600 | 2.1, 2.6 | B |
| 2 | Spaziature `.sechead` 24/8, `.row` 12/48; `.group` raggio 14 | 2.2 | B |
| 3 | Colore = stato; `--ink2` chiaro `#636F6C` | 2.3 | B |
| 4 | `--track` al 35% per la barra (e per il grafico) | 2.4 | B |
| 5 | Temi con decorazioni: gruppi al 92%, ramo a opacità .42; "Oggi" nascosto sul mese corrente | 2.5, 3.1 | B |
| 6 | Card riassunto con i testi esatti dei 5 casi | 3.2 | M |
| 7 | Intestazione persona; righe a una `.sub` con priorità; niente barrato né "Pagato il" | 3.3 | M |
| 8 | Persone in pari compresse (`.settled`, istantanea per vista) | 3.4 | M |
| 9 | `.act` a pillole compatte; riga Numero solo se manca; numeri in Impostazioni › Messaggi; nota data accorciata | 3.5, 3.6, 5 | M |
| 10 | Abbonamenti: 2 righe, badge prova, totale su 1 riga | 4 | B |
| 11 | Promemoria: banner chiudibile, weekend `--ink2`, legenda `.lg` fuori da `.cal`, "Già passati" a lista, nota spostata | 7 | B |
| 12 | Statistiche: card a una cifra con "In tutto" dentro, torta 96 px | 6.1 | B |

**Dopo** (prossimi giri, in ordine):
- **P2**
  - Tipo a espansione e "Con chi" al secondo posto (§5).
  - Temi 4 + 3 da 56 px, via `.iconprev`, colori a 32 px (§8).
  - Barre e puntualità dietro un tocco (§6.2).
- **P3**
  - `chfNode()` solo per `.amt` (Mese) e per l'importo di Abbonamenti, con "CHF" a .75em `--ink2`.
  - Ordine degli abbonamenti per prossimo addebito.
  - `.tut p { max-width: 32ch }`.
  - Foglio Persona (numero e anteprima del messaggio).
  - Foglio Aspetto.

## 11. Rischi residui
1. **Istantanea "In pari" (voce 8)**: è uno stato nuovo nel render. Se la chiave non include mese e scheda, una persona potrebbe restare "aperta" o "compressa" nel mese sbagliato. Va testato con le frecce ‹ › e con il ritorno alla scheda.
2. **Testi accorciati** ("6 g di ritardo", "36 g di ritardo"): se esistono test che cercano "in ritardo di", vanno aggiornati. Il revisore lo verifichi nello script delle prove. In alternativa si tiene `in ritardo di 6 giorni` solo nell'intestazione.
3. **Riga Numero nascosta quando c'è il numero**: chi vuole cambiarlo deve sapere che si trova in Impostazioni › Messaggi. Per mitigare: nel toast dopo il salvataggio del numero, "Numero salvato · lo cambi in Impostazioni".
4. **Contrasto di `.act`** (`--accent` su `--accent-soft`) nei temi scuri: non l'ho misurato. Va verificato a vista su Aurora e Stelle (foto 9).
5. **Dopo ogni voce** vanno rifatte le foto 1, 2, 4, 5, 7 (scuro), 8 (Sakura) e 9 (Stelle) a 390 px e a 360 px, e vanno eseguiti i test sui selettori del §1.
