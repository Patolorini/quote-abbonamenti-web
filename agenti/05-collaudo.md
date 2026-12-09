# 05 · Collaudo (giro 1)

Autore: revisore-lead (livello 3), 9 dicembre 2026.
## Verdetto finale: **APPROVATO** (dopo il giro 1 di correzioni)

Giro 1: DA CORREGGERE, 3 correzioni piccole (vedi sotto). Giro 2: tutte e 3 fatte e verificate.

## Cosa ho verificato
- **Test.** Ho lanciato io `run-tests.sh`. Passano tutte e 10 le prove: test-themes, test-lock, test-intro, test-arrears, test-start, test-subrem, test-tutorial, test-rem-past, web-iphone e android-ui. Nessun errore.
- **Diff.** Gli `aria-label` delle `.ck` sono invariati (A2). "Segna tutto pagato" diventa "Segna tutto pagato · CHF x" quando ci sono arretrati. `.calnote.pastlist` è mantenuto. Nessun `localStorage` nuovo. `chf()` non è toccato. I nuovi id usano il prefisso `phs-`.
- **Foto.** Ho guardato `agenti/dopo/` a 390 px (1, 2, 4, 5, 7, 8, 9) e `scratchpad/xs/` a 360 px (Mese, Impostazioni) e le ho confrontate con `agenti/prima/`. Le 12 decisioni sono visibili e coerenti:
  - Mese: una cifra, "in ritardo di 6 giorni" intero, niente "Oggi" sul mese corrente, "In pari" compresso in fondo;
  - Abbonamenti: 2 righe;
  - Statistiche: una cifra;
  - Promemoria: legenda e "Già passati" in mini-lista.
  Funzionano anche in scuro, Sakura e Stelle.
- **Deviazioni dichiarate nel 04.** Le **approvo tutte e 6**:
  - "di ogni rinnovo" per i non mensili;
  - rinnovo entro 30 giorni solo per i non mensili;
  - `.change` tolto da Abbonamenti, perché resta in Mese e nella scheda;
  - nota sulla scadenza nel foglio promemoria;
  - "Pagato" in `--ink2` dopo una spunta;
  - toast breve in Impostazioni.
- **Sakura.** Le frecce ‹ › stanno sopra il ramo ma restano leggibili, e nessun testo è coperto. Accettato.

## Contrasto del testo di `.act` (misurato)
Ho misurato `color-mix(accent 65%, --fg)` su `--accent-soft`, cioè su `.act` con fondo bianco:

| Accento | Contrasto |
|---|---|
| Alpino | 5.38 |
| Blu | 5.18 |
| Lago | 6.47 |
| Indaco | 6.03 |
| Viola | 5.68 |
| Rosa | 5.41 |
| Rosso | 5.85 |
| Tramonto | 5.48 |
| **Oro** | **4.38 (sotto 4.5)** |
| Bosco | 6.82 |
| Grafite | 6.32 |
| Mare | 5.76 |
| Sakura | 5.90 |
| Autunno | 6.05 |
| Neve | 5.89 |

Con la mescola al **60%** Oro sale a 4.80, Blu a 5.60, Aurora a 7.84 e Stelle a 8.20. Tutti i valori salgono.
(Nota fuori da questo giro: i link in `--accent` puro con Oro sono 2.95:1 su bianco. È così anche da prima, quindi va nella lista "Dopo".)

## Correzioni (giro 1)
1. **`.act` (decisione 9):** `color: color-mix(in srgb, var(--accent) 60%, var(--fg))` (oggi 65%). Motivo: con Oro il contrasto è 4.38:1, sotto AA.
2. **Abbonamenti, riga secondaria (decisione 10):** la quota va **prima** dei nomi, così il troncamento taglia i nomi e non l'importo. Oggi Microsoft 365 mostra "Giulia, Luca, Marco · tua CHF…".
   - Formato: `tua CHF 49.50 · Giulia, Luca, Marco`.
   - Con il rinnovo vicino: `rinnovo 15 mar · Giulia, Luca, Marco`.
   - Il caso "Solo tu · …" resta com'è.
3. **Mese, riga "rata" (decisione 7):** a 360 px "rata di CHF 16.50 all'anno" viene troncata in "all'a…" e perde il senso. La `.sub` della rata (e di "rinnovo: quota intera") **non si tronca**: `white-space: normal`, può andare a capo come `.change`. Il testo resta lo stesso.

Dopo le correzioni: rilanciare `run-tests.sh` e rifare le foto 1, 2 e `xs/x-mese-360`, `xs/x-abbonamenti-360`.

## Ricollaudo (giro 2): APPROVATO
- `run-tests.sh` rilanciato da me: 10/10 senza errori.
- Correzione 1: in `index.html` riga 123 `.act` ha `color-mix(in srgb, var(--accent) 60%, var(--fg))`. Contrasto minimo misurato: Oro 4.80:1.
- Correzione 2: `xs/x-abbonamenti-360` mostra `tua CHF 49.50 · Giulia, Luc…` e `rinnovo 5 gen · Marco, Giulia`. L'importo è sempre intero e il troncamento colpisce i nomi.
- Correzione 3: `xs/x-mese-360` mostra "rata di CHF 16.50 / all'anno" a capo, senza troncamento.

## Per il prossimo giro (lista "Dopo")
- Voci P2/P3 di `03-decisioni.md` §D.
- Link in `--accent` puro con l'accento Oro: 2.95:1 su bianco. Il problema c'era già prima di questo giro. Va valutato un accento Oro più scuro per il testo.
