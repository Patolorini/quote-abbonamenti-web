# 03 · Decisioni finali (giro 1)

Autore: revisore-lead (livello 3), 9 dicembre 2026. Fonti: `02-proposta.md` v2, `02b-critiche.md` e gli script delle prove in `scratchpad/run-tests.sh` (`test-arrears`, `test-rem-past`, `test-themes` e gli altri).
Le 12 voci qui sotto sono **approvate** e vanno realizzate tutte in questo giro, in `index.html`. Dove questo file e la proposta dicono cose diverse, **vale questo file**. Per i dettagli non ripetuti qui vale la sezione della proposta indicata con §.

---

## A. Regole fisse (valgono per ogni voce)

A1. **Selettori e testi da non toccare.** Devono restare presenti, con lo stesso testo e raggiungibili senza tocchi in più:
- `button[aria-label="Nuovo abbonamento"]`, `#fName`, `input[aria-label="Costo"]`, `input[aria-label="Nome persona"]`, `input[aria-label="Quota"]`, `#shSave`;
- `.ck`, `.ck:not(.on)`, `.pastdrop`;
- `.act` con `textContent` **esattamente** uguale a `WhatsApp`, `SMS` o `Copia`, senza icone né spazi dentro il pulsante;
- `#lockSeg`, `#lockErr`, `#unlockBtn`, `#usePinBtn`;
- `.theme[data-theme]`, `#fStart`, `label[for=swPastPaid]`, `#swOwnRem` e la sua label, `#remDay`, `#remTime`;
- `#tut` e `#tut .tfoot button`;
- i testi delle 5 schede nella `nav`;
- `.calhead` e `.calhead b`, `.cal .d`, `.d.on`, `.d.paused`, `.d.past`, `#sheet .cal button.d`;
- `#view .calnote.pastlist` (il contenitore di "Già passati" mantiene **entrambe** le classi);
- `.row.tap` con "Dividi in parti uguali" e "+ Aggiungi persona";
- il numero di figli di `#deco`;
- il testo "Segna tutto pagato", "Prova con dati di esempio", "Guarda il video tutorial" e "Promemoria il 1° del mese".

A2. **`aria-label` delle spunte invariati:** `${nome} pagato` e `${nome} di ${mese} pagato`. Il test degli arretrati cerca `[aria-label*=" di "][aria-label$="pagato"]`. La data "Pagato il gio 3 dic" va **solo** in `title`, non nell'`aria-label`.

A3. Nessun elemento nuovo usa le classi `.d`, `.ck`, `.act`, `.pastdrop`, `.on`/`.paused`/`.past` insieme a `.d`.

A4. `chf()` non cambia. I messaggi WhatsApp/SMS/Copia restano identici.

A5. Lo stato nuovo va in `S.settings` (con il default in `load()`) oppure resta in memoria. **Mai `localStorage`** diretto.

A6. Tutti i colori nuovi derivano dalle variabili di `applyTheme()`. Niente colori fissi, tranne `--ink2` chiaro (voce 3).

---

## B. Le 12 modifiche approvate

**1. Tipografia** (§2.1, §2.6)
- Su `:root`: `--fs-title:1.6rem; --fs-hero:2rem; --fs-body:1rem; --fs-sub:.8rem; --fs-min:.7rem`.
- Si applicano **solo** alle classi della tabella §2.1: `.top h1`, `.hero` (nuova), `.kpis div:first-child b`, `.sechead`, `.sub`, `.secfoot`, `.calnote`, `.change`, `.per`, `.badge`, `.key` e `.lg` (nuova).
- `.sechead`: niente `text-transform` e niente `letter-spacing`, peso 600.
- `.tabbar button.on { font-weight: 600 }`. Etichette e icone della barra restano come sono.
- Peso del titolo della riga abbonamento (`renderSubs`) e della riga promemoria: 600.

**2. Spaziature** (§2.2)
- `.sechead { padding: 24px 16px 8px }`.
- `.row { padding: 12px 16px; min-height: 48px }`.
- `.group { border-radius: 14px }`.
- `.view` resta con `gap: 6px`. Nessuna ombra nuova.

**3. Colore = stato** (§2.3)
- `--ink2` chiaro passa a `#636F6C`, sia in `:root` sia in `applyTheme()`. Lo scuro resta `#8D8D93`.
- Togliere il verde da "Incassato" e da "Pagato il…", l'arancione da "Mancante" e l'arancione (`--warn`) dai weekend del calendario, che vanno a `--ink2`.

**4. Traccia** (§2.4)
- In CSS: `--track: color-mix(in srgb, var(--accent) 35%, var(--cell))`.
- Si usa per la traccia di `.bar` nella card di Mese e per le barre "Mancante" del grafico in Statistiche.
- `--accent-soft` resta per gli sfondi dei pulsanti.

**5. Temi con decorazioni e "Oggi"** (§2.5, §3.1)
- `html.has-deco #app .group`: cell all'**92%** (oggi 84%).
- `#deco .branch { opacity: .42 }`. Il ramo non si sposta.
- "Oggi" in `.top` compare solo se il mese mostrato non è quello corrente. Le frecce ‹ › restano.

**6. Card riassunto di Questo mese** (§3.2)
- Testi e casi esattamente come nella tabella §3.2: etichetta `Da incassare a {mese}`, `.hero` `CHF x`, `.bar` con `--track` e `--ok`, poi `Incassati CHF a su CHF b` e `n persone in ritardo` (`1 persona in ritardo`) in `--late`, con ` · CHF y dai mesi passati` se ci sono arretrati.
- Mese futuro: nessuna riga di ritardo, mai "0 in ritardo".
- Tutti in pari: `✓ Tutti in pari` 1.1rem 600 `--ok`, senza barra.
- Totale 0: il `secfoot` resta come oggi.

**7. Persona che deve pagare** (§3.3, con due correzioni)
- **Intestazione:** solo testo, senza `›`. Il nome è `--fg` 600 e non è in maiuscolo. A destra:
  - in ritardo: **`in ritardo di 6 giorni · CHF 12.80`** in `--late`. Il testo **resta intero** (lo usa `test-arrears`). Correzione rispetto alla v2, che lo accorciava in "6 g di ritardo";
  - con arretrati: `2 mesi arretrati · CHF 25.60` in `--late`;
  - altrimenti **`entro 3 gen · CHF 12.80`** in `--ink2`. Correzione rispetto a "Deve CHF 12.80": la data serve, perché la riga non la ripete più.
- **Righe:** al massimo una `.sub`, con questa priorità: `.change` (mai troncata, va a capo), poi scadenza diversa (`entro 18 dic`, oppure `scaduto il 3 dic · 4 g di ritardo`), poi rata (`rata di CHF 99.00 all'anno`). Le righe 2 e 3 sono troncate con `…`.
- Le righe secondarie **possono** usare la forma corta "N g di ritardo". L'intestazione no.
- Righe pagate: niente barrato (`.paidname` senza `line-through`), nome e importo in `--ink2`, nessuna `.sub` "Pagato il…" (la data va in `title`, vedi A2).
- `.pastdrop`: testo `--fg` 400, importo `--late` 600, `›` in `--ink2`. Le righe aperte sono `Disney+ · novembre` con `.sub` `--late` "36 g di ritardo", con rientro di 28 px. La logica `expandedPast` non cambia.

**8. Persone in pari compresse** (§3.4)
- Si comprime solo chi non ha nessuna `.ck:not(.on)` e nessun arretrato. L'istantanea si calcola con la chiave mese + scheda, solo all'ingresso nella vista o al cambio di mese. Dopo una spunta nessuno si sposta.
- In fondo: `.sechead` "In pari", poi un `.group` con un `button.settled` per persona: `Giulia ...... ✓ CHF 12.10 ›`.
- Il bottone usa la classe `.settled`, **non** `.pastdrop`. Lo stile si condivide con il selettore `.pastdrop, .settled`.
- Toccandolo si apre (`Set expandedPaid`, in memoria) e compaiono le righe con `.ck.on`.
- L'ordine delle persone resta alfabetico.

**9. Azioni, numero e nota della data** (§3.5, §3.6, §5; **semplificato**)
- `.act { flex: none; height: 34px; padding: 0 14px; border-radius: 999px; font-size: .8rem; font-weight: 600; color: color-mix(in srgb, var(--accent) 65%, var(--fg)) }`.
  Motivo del colore: con il testo `--accent` su `--accent-soft`, i temi chiari danno 3.6–3.8:1 (sotto 4.5). Mescolato al 65% con `--fg` danno 5.4–6.0. I temi scuri passano già (Aurora 7.0, Stelle 7.5, Predefinito scuro 5.9) e con la mescola migliorano.
- `.acts { justify-content: flex-start; gap: 8px; padding: 10px 16px }`.
- **"Segna tutto pagato" resta la sua `.row.tap` sotto le pillole**, a tutte le larghezze, senza media query e senza versione "link". Il testo inizia sempre con **"Segna tutto pagato"**. Con gli arretrati diventa `Segna tutto pagato · CHF 25.60`. **Mai** "Tutto pagato", perché `test-arrears` clicca `text=Segna tutto pagato`.
- Riga "Numero": compare solo se la persona deve (`owed.length || past.length`) **e** non ha un numero. Il placeholder è `Aggiungi numero`. Logica e `id="ph-…"` restano.
- Dopo il salvataggio, il toast dice `Numero salvato · lo cambi in Impostazioni`.
- In Impostazioni › Messaggi, sotto le righe esistenti, c'è una riga per ogni persona nota: nome a sinistra, input `tel` a destra, `aria-label="Numero di {nome}"`, id con prefisso **`phs-`** (non `ph-`), stesso handler di salvataggio.
  `secfoot`: `Il numero viene usato per WhatsApp e SMS.`
- Scheda abbonamento: la nota sotto `#fStart` diventa `L'addebito è il {g} di ogni mese.` L'ordine dei gruppi **non cambia**.

**10. Abbonamenti** (§4)
- Al massimo 2 righe: titolo 600, una `.sub` `{persone} · tua CHF x` troncata.
- Se il rinnovo è entro 30 giorni: `{persone} · rinnovo 15 mar`.
- `.badge.mid` `prova fino 25 dic` accanto al titolo.
- Tolte dalla lista le righe "≈ … al mese · rate…" e "Rinnovo … · avviso …".
- `secfoot`: `La tua parte ≈ CHF 37.42 al mese`.

**11. Promemoria** (§7)
- Banner web solo con `!A`. Testo: `Sul web le notifiche non arrivano: scadenze e ritardi li vedi aprendo l'app.` Ha un ✕ che imposta `S.settings.webNoteSeen = true` e chiama `save()`. Il default è `false` in `load()`.
- Weekend in `--ink2`.
- Legenda `.lg` come fratello **dopo** `.cal`, nello stesso `.group`. HTML e CSS come nel §7.2: `i.on`, `i.paused`, `i.past` **senza** `.d`. Tolta la frase "Dicembre ha 31 giorni. Pieno = …".
- "Già passati a {mese}": stesso contenitore `.calnote.pastlist`, intestazione 600, una voce per `<div>` (niente `<br>`). L'etichetta "oggi" nel calendario resta.
- Lista: titolo 600, `.sub` `Prossimo: dom 3 gen`, e "· Tutti gli abbonamenti" si toglie quando vale per tutti.
- La nota "Il giorno del promemoria è la scadenza…" si sposta nel foglio promemoria, come `secfoot` sotto `#remDay`.

**12. Statistiche** (§6.1)
- Card a colonna unica: `La tua parte`, `.hero` `CHF 37.42` + ` al mese` (`--fs-body` 400 `--ink2`), poi `CHF 449.10 all'anno · risparmi CHF 509.10` ("risparmi…" in `--ok` 600), poi `In tutto ≈ CHF 79.85 al mese`. Il `secfoot` esterno si toglie.
- Torta da 96 px, senza "CHF al mese" al centro.
- Stati vuoti (§9): `.empty b` `var(--fs-body)` 600, testo `var(--fs-sub)` `--ink2` `max-width: 32ch`. I testi restano.

---

## C. Cosa NON fare in questo giro
1. Non rinominare le schede, non cambiare la dimensione delle etichette della barra e non togliere schede.
2. Non trasformare WhatsApp/SMS/Copia in icone e non aggiungere icone dentro `.act`.
3. Nessun foglio nuovo (Persona, Aspetto) e nessuna sezione chiusa nella scheda abbonamento. L'ordine dei gruppi della scheda non cambia.
4. Non toccare temi, griglia `.theme`, colori, `.iconprev`, schermata d'entrata, `.lock .note`, tastierino e tutorial.
5. Non spostare il ramo Sakura e non cambiare il numero di decorazioni.
6. Non modificare `chf()`, i messaggi, gli `aria-label` delle `.ck`, `expandedPast` e la logica dei pagamenti.
7. Non togliere il cerchio tratteggiato dei passati, la lista "Già passati" e l'etichetta "oggi" del calendario.
8. Non usare `localStorage` per lo stato della UI e non riordinare le persone dopo una spunta.
9. Non togliere informazioni senza un posto alternativo: rinnovi e avvisi restano nella scheda abbonamento, il totale resta in Statistiche.

## D. Lista "Dopo" (prossimi giri)
- **P2**
  - Tipo a espansione e "Con chi" al secondo posto nella scheda.
  - Temi in griglia 4 + 3 da 56 px, `.iconprev` tolta, colori da 32 px.
  - Barre e puntualità dietro un tocco.
- **P3**
  - `chfNode()` con "CHF" più piccolo, solo per `.amt`.
  - Ordine degli abbonamenti per prossimo addebito.
  - `.tut p` a 32ch.
  - Foglio Persona.
  - Foglio Aspetto.

## E. Come collaudo (fase 2)
1. `run-tests.sh`: tutte le prove devono dare lo stesso esito di prima. In particolare `test-arrears` (spunte arretrate, WhatsApp, Segna tutto pagato), `test-rem-past` (`.calnote.pastlist`), `test-themes` (decorazioni) e `test-start`.
2. Foto a 390 e 360 px di: Mese (chiaro, scuro, Sakura, Stelle, Aurora), Abbonamenti, Statistiche, Promemoria e Impostazioni › Messaggi. Le confronto con `agenti/prima/`.
3. Controlli a vista:
   - nessun testo sotto i petali;
   - pillole leggibili in ogni tema;
   - una spunta non fa saltare righe;
   - "In pari" corretto anche con ‹ ›;
   - nessun "0 in ritardo";
   - "Oggi" assente sul mese corrente.
