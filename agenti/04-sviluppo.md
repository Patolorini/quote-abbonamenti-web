# 04 · Sviluppo (giro 1)

Autore: sviluppatore-web (livello 2), 9 dicembre 2026. Tutte le modifiche sono in `index.html`. Copia di prima: `scratchpad/index.before.html`.
Non ho toccato la struttura dei dati salvati (c'è solo il nuovo `settings.webNoteSeen`, con default in `DEFAULT()`, quindi anche in `load()`), né `chf()`, i messaggi, temi, intro, tutorial, il tastierino e il ramo Sakura (posizione).

## Le 12 decisioni

1. **Tipografia**: in `:root` ci sono `--fs-title/hero/body/sub/min`, applicate a `.top h1`, `.hero` (nuova), `.kpis div:first-child b`, `.sechead` (600, senza uppercase e senza letter-spacing), `.sub`, `.secfoot`, `.calnote`, `.change` (600), `.per`, `.badge`, `.key` e `.lg`. `.tabbar button.on` va a 600. Titolo della riga abbonamento (`.ttl`) e della riga promemoria a 600.
2. **Spaziature**: `.sechead` 24/16/8, `.row` 12px 16px con min-height 48, `.group` con raggio 14. `.view` resta con gap 6.
3. **Colore = stato**: `--ink2` chiaro `#636F6C` in `:root` e in `applyTheme()`. Tolti verde e arancione dalla card (che ora è nuova) e da "Pagato il" (tolto). Weekend (`.d.we`, `.wk span:nth-child(n+6)`) in `--ink2`.
4. **`--track`**: definita in `:root` come `color-mix(in srgb, var(--accent) 35%, var(--cell))`. Usata in `.bar`, nei rettangoli "Mancante" del grafico e nella loro legenda.
5. **Decorazioni**: `html.has-deco #app .group` all'92%, `#deco .branch` a opacità .42. In `renderMonth` il pulsante "Oggi" si aggiunge solo se il mese mostrato non è quello corrente.
6. **Card riassunto** (`.group.summary`): `Da incassare a {mese}`, `.hero` con total − paid, `.bar` (4 px), `Incassati X su Y`, riga `.sub.late` con `n persone in ritardo` / `1 persona in ritardo` e ` · CHF y dai mesi passati`. Nei mesi futuri la riga di ritardo non c'è mai. "Tutti in pari" (dovuto 0 e nessun arretrato) mostra `{Mese}`, `✓ Tutti in pari` (`.allok`, 1.1rem 600 `--ok`) e `Incassati X`, senza barra. Con total 0 e nessun arretrato resta solo il secfoot di prima, senza card.
7. **Persona**: intestazione `.sechead` con `.nm` (`--fg` 600) e `.st`: `N mesi arretrati · CHF` (late), `in ritardo di N giorni · CHF` (late, testo intero), altrimenti `entro 3 gen · CHF` (`--ink2`). La precedenza arretrati > ritardo è quella del codice di prima. La riga è in `monthItemRow()` e ha al massimo una riga secondaria: `.change` > `entro 18 dic` / `scaduto il 3 dic · N g di ritardo` (solo se diversa dallo stato in intestazione) > `rata di CHF x {PER}` / `rinnovo: quota intera`. Le ultime due hanno la classe `.sub.one`, troncata. Le righe pagate non sono barrate e non hanno `.sub`: "Pagato il …" va nel `title` della `.ck`. Gli `aria-label` non cambiano. In `.pastdrop` il testo è `--fg` 400, l'importo `--late` 600 e la freccia `--ink2`. Le righe aperte sono `.row.indent` (44 px a sinistra, quindi 28 di rientro) con `.sub.late` "N g di ritardo". `expandedPast` non cambia.
8. **In pari**: `settledSnap = {key, set}` si ricalcola quando cambia la chiave del mese, oppure quando si cambia scheda (il clic nella tabbar azzera la chiave). In fondo c'è `.sechead` "In pari", poi un `.group` con un `button.settled` per persona (nome `--ink2`, ✓ `--ok`, importo `--ink2`, ›). `expandedPaid` (un Set in memoria) apre le righe `.ck.on`. Lo stile è condiviso con `.pastdrop, .settled`. Ho verificato che dopo una spunta nessuno si sposta e che l'ordine resta alfabetico.
9. **Azioni**: `.act` e `.acts` hanno esattamente i valori della decisione. "Segna tutto pagato" resta una `.row.tap`; con gli arretrati diventa `Segna tutto pagato · CHF x`. La riga Numero compare solo se la persona deve e non ha un numero, con placeholder `Aggiungi numero` e `id="ph-…"`. C'è un nuovo `savePhone()`, con il toast `Numero salvato · lo cambi in Impostazioni`. In Impostazioni › Messaggi c'è una riga per persona (membri degli abbonamenti, anche nella cronologia, più le chiavi di `S.contacts`) con `id="phs-…"`, `aria-label="Numero di {nome}"`, `type=tel` e lo stesso `savePhone()`. Il secfoot è `Il numero viene usato per WhatsApp e SMS.` La nota sotto `#fStart` è `L'addebito è il {g} di ogni mese.` e l'ordine dei gruppi non cambia.
10. **Abbonamenti**: titolo `.ttl` 600 con `.badge.mid` `prova fino 25 dic`. Una sola `.sub.one`: `{persone} · tua CHF x` (oppure `Solo tu · …`), che diventa `{persone} · rinnovo 15 mar` se il prossimo addebito cade entro 30 giorni. Tolte le righe "≈ … al mese · rate", "Si chiede tutto al rinnovo", "Rinnovo … · avviso …" e "Prova gratuita fino a". Il secfoot è `La tua parte ≈ CHF x al mese`.
11. **Promemoria**: banner web solo con `!A && !webNoteSeen`, con il testo nuovo; il ✕ imposta `webNoteSeen = true` e chiama `save()`. Weekend in `--ink2`. La legenda `.lg` (con `i.on`, `i.paused` e `i.past`, senza `.d`) è un fratello dopo `.cal` nello stesso `.group`. Tolta la frase "… ha 31 giorni. Pieno = …". `.calnote.pastlist` è anch'essa dopo la legenda nel gruppo: un `<div>` di intestazione (600) e un `<div>` per voce, nel formato `Tutti gli abbonamenti · gio 3 dic, 09:00`. "oggi" resta. Nella lista il titolo è 600 e "Tutti gli abbonamenti" si toglie se `r.all`. La nota sulla scadenza è un `secfoot` nel foglio del promemoria.
12. **Statistiche**: `.kpis` a colonna unica: `La tua parte`, `.hero` con ` al mese` (`.unit`), `CHF x all'anno · risparmi CHF y` (`.save` `--ok` 600) e `In tutto ≈ CHF z al mese`. Tolto il secfoot esterno. La torta è da 96 px; al centro resta solo il numero (font 15 nel viewBox, per leggibilità). `.empty b` è `--fs-body` 600; `.empty span` è `--fs-sub` `--ink2` con max 32ch.

## Deviazioni e interpretazioni (le più conservative)
- **Nota data (9)**: per gli abbonamenti non mensili ho tenuto "di ogni rinnovo" al posto di "di ogni mese", come nel codice di prima. "Di ogni mese" sarebbe falso per un abbonamento annuale.
- **Rinnovo entro 30 giorni (10)**: vale solo per gli abbonamenti con ciclo > 1 mese o con avviso di rinnovo attivo, e non durante una prova. Un mensile si rinnova sempre entro 30 giorni e coprirebbe la quota.
- **Aumento futuro in Abbonamenti (10)**: ho tolto la riga `.change` "Da gennaio 2027: CHF x" per rispettare le 2 righe. L'informazione resta nella scheda dell'abbonamento, che mostra il nuovo costo, e nella riga `.change` di Questo mese.
- **Nota "Il giorno del promemoria è la scadenza…" (11)**: `#remDay` esiste solo nella scheda abbonamento, che sotto il campo ha già un secfoot con lo stesso concetto ("…è la scadenza per pagare"). Ho messo la nota nel foglio promemoria vero (`editReminder`), come secfoot sotto il calendario "Giorno del mese", che fa la stessa cosa di `#remDay`. Su Android resta il secfoot sulle notifiche.
- **Intestazione di chi diventa in pari dopo una spunta**: resta al suo posto con la scritta "Pagato" in `--ink2`.
- **Toast in Impostazioni**: dice `Numero salvato`, senza "· lo cambi in Impostazioni", perché lì sarebbe ridondante. Il gestore è lo stesso.
- **"Mese futuro"**: la riga di ritardo nella card è nascosta anche se ci sono arretrati del mese corrente. Le `.pastdrop` per persona restano.

## Test
`run-tests.sh`: tutte le prove passano, senza errori, come prima. Sono test-themes, test-lock, test-intro, test-arrears, test-start, test-subrem, test-tutorial, test-rem-past, web-iphone e android-ui.
Uscite complete a confronto con la base (`scratchpad/baseline-full.txt` e `after-full.txt`): stessi conteggi di arretrati (0 → 6), stessi pagamenti e stesso messaggio WhatsApp; cambiano solo i testi previsti. test-themes ha le decorazioni invariate (12/21/49/27/13/22). In test-rem-past `.calnote.pastlist` legge `Già passati a aprile | Tutti gli abbonamenti · ven 3 apr, 09:00 | …`.
Prova in più (`scratchpad/extra-shots.js`, 360 px):
- c'è 1 `.settled`;
- dopo l'apertura sono visibili 3 `.ck.on`;
- dopo una spunta le intestazioni restano nello stesso ordine;
- a novembre compare "Oggi" e la card dice "✓ Tutti in pari";
- a gennaio non c'è la riga di ritardo;
- ci sono 3 `phs-`;
- il ✕ del banner salva `webNoteSeen: true`.

Foto: `agenti/dopo/` (390 px) e `scratchpad/xs/` (360 px, pagina intera).

## Correzioni dopo il collaudo (05-collaudo.md)
1. **Colore del testo di `.act`**: ora è `color-mix(in srgb, var(--accent) 60%, var(--fg))`, prima era al 65%. Con Oro il contrasto sale da 4.38 a 4.80:1.
2. **Abbonamenti, `.sub.one`**: la quota viene prima dei nomi, così il troncamento taglia i nomi e non l'importo.
   - Diventa `tua CHF 49.50 · Giulia, Luca, Marco`.
   - Con il rinnovo vicino diventa `rinnovo 5 gen · Marco, Giulia`.
   - Senza persone resta `Solo tu · tua CHF x` (oppure `Solo tu · rinnovo …`).
   - Codice: `renderSubs`.
3. **Mese, riga "rata"**: in `monthItemRow()` la `.sub` di "rata di … " e di "rinnovo: quota intera" non ha più la classe `.one`, quindi va a capo e non si tronca. Il testo è invariato. Restano troncate solo le righe "entro …" e "scaduto il …".

Esito: `run-tests.sh` passa 10/10, senza errori. Ho rifatto le foto in `agenti/dopo/` (tutte e 9) e in `scratchpad/xs/` (360 px). Ho controllato a vista:
- x-abbonamenti-360: "tua CHF 49.50 · Giulia, Luc…";
- x-mese-360: "rata di CHF 16.50 / all'anno" va a capo.
