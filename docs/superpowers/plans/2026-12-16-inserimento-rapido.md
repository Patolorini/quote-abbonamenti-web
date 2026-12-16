# Remabo 4.0: inserimento rapido — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In "Nuovo abbonamento", due scorciatoie (catalogo di ~140 servizi con ricerca; incolla una ricevuta) compilano il modulo esistente; l'utente controlla e salva.

**Architecture:** Un catalogo (dati) e un lettore di ricevute (funzioni pure) scritti una volta in `index.html`, provati con un file di casi condiviso (`test/catalogo/casi-ricevute.json`) che la parte iPhone eseguirà identico. L'interfaccia sono due pannelli dentro il foglio `editSub` che compilano `d`/`startDate` esistenti: nessun campo nuovo nei dati.

**Tech Stack:** JavaScript vanilla in `index.html` (Android = stesso file), Playwright per le prove, SwiftUI + XCTest per l'iPhone (ultimo task).

**Spec:** `docs/superpowers/specs/2026-12-14-inserimento-rapido-design.md` (con gli aggiornamenti del 2026-12-16 in fondo: leggili, prevalgono sul resto).

## Global Constraints
- Nessun prezzo preimpostato nel catalogo; nessuna rete, nessun nuovo permesso, nessuna conversione di valuta; il testo incollato non viene salvato, registrato né inviato (vive solo nel campo di testo).
- Il formato del backup JSON NON cambia (nessun campo nuovo nei dati; la chiave `twint` resta; `LOCK_KEYS` fuori dall'export). PIN, blocco, notifiche e dati esistenti non si toccano. Un backup 3.14 si importa nella 4.0 e viceversa.
- Importi: massimo 100000 CHF (`MAX_AMOUNT`); si riusa `rawAmount`/`parseAmount` esistenti ("1.234,50", "1'234.50", "CHF 5,75", "1.200" = 1200). Valuta diversa da CHF: avviso "importo in {0}: controlla", nessuna conversione.
- Non salva mai da sola: dopo "Usa questi dati" il modulo è compilato e l'utente preme Salva come oggi.
- Una sola finestra: `editSub` è l'unico foglio; catalogo e incolla sono pannelli interni con "‹ Indietro", non nuovi fogli.
- Ogni testo nuovo passa da `T()`/`Tn()` ed è tradotto in en, de (svizzero, SENZA ß), fr, es (`lingue/glossario.md`, `node lingue/controlla.js` verde, `node lingue/inserisci.js`, `node lingue/ios-logica.js`); testi lunghi: a scorrimento (`SCORRI_SEL`); nessuna banda semitrasparente dietro le scritte; menu/tendine nello stile già in uso (`pastdrop`, `select.pick`, `dopoSelect`).
- Accessibilità: nome su ogni pulsante e campo, bersagli ≥ 40 px, fuoco gestito all'apertura/chiusura dei pannelli, `prefers-reduced-motion` rispettato, axe a 0 violazioni sulle schermate nuove.
- Rami: lavoro su `claude/wizardly-goldberg-dv59q8`; `main` solo quando l'utente lo chiede o a prove verdi + suo via libera. Trailer dei commit: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01KVsszVKqred42xGUQ1RCeT`. Mai segreti nel repository.
- **Ogni singola prova dura al massimo 5 minuti** (si lanciano solo i file pertinenti con `timeout 280`); la grande prova finale la fa il controllore. I contesti Playwright usano `locale: "it-CH"`.
- Versione **4.0**, Android versionCode 39 (stessa chiave, impronta SHA-256 `98:CB:68:25:EE:23:E9:7B:54:A0:2B:92:D9:7E:54:AA:B4:9B:00:72:20:2F:06:E6:A6:83:3E:3E:16:CC:F1:AD`), cache `quote-v42`, iPhone `MARKETING_VERSION` 4.0.

## Review Focus
- Ricevuta con molti numeri (telefono, IBAN, data, n. fattura, CAP): non devono diventare l'importo; se dubbio, campo vuoto + avviso.
- Due importi (es. "CHF 120 all'anno (CHF 10 al mese)", prezzo prima e dopo sconto, IVA): sceglie quello vicino a *totale/total/betrag/importo/amount/prezzo*; ciclo coerente con l'importo scelto.
- Testo enorme (100 000 caratteri), vuoto, solo spazi, con `<script>`/HTML, emoji, a capo Windows, RTL: nessun blocco, nessun HTML interpretato (solo `textContent`), niente di salvato.
- Importo > 100000, negativo, "1.200" (= 1200), "5,75", "5.75 CHF", "CHF5.75", "Fr. 5.-": risultato uguale su web e iPhone.
- Date strane ("31.02.2026", "32/13/2026", solo "19"), giorno 29–31: giorno fuori intervallo → campo vuoto; 29–31 rispettano la regola già in uso (promemoria 29–31 → 1).
- Catalogo: ricerca con accenti/maiuscole ("celeste"= nessun risultato casuale; "dazn", "Disney Plus", "apple tv"), nomi doppi, sinonimi che collidono (es. "Prime Video" vs "Amazon Prime", "Blue" vs "Blue Hour"); servizio scelto che l'utente poi rinomina.
- Doppio tocco rapido, cambio lingua con un pannello aperto, tasto Indietro/Esc, foglio chiuso senza salvare: nessuno stato rimasto nei dati.

---

### Task 1: Catalogo dei servizi (dati e ricerca)
**Files:**
- Modify: `index.html` (blocco dati vicino a `CATS`, ~riga 2597: `const CATALOGO`, `normalizza`, `cercaCatalogo`, `trovaNelCatalogo`)
- Create: `test/catalogo/01-catalogo.js`

**Interfaces:**
- Produces: `CATALOGO: Array<{ nome: string, cat: "musica"|"video"|"cloud"|"giochi"|"notizie"|"fitness"|"software"|"internet"|"altro", ciclo: 1|3|6|12, sin: string[] }>` — le voci dell'elenco nella spec (nomi, tipo; ciclo 1 salvo Microsoft 365, Abbonamento generale FFS, Mezza tariffa FFS = 12). Mappa dei tipi: "Notizie e lettura"→`notizie`, "Fitness e benessere"→`fitness`, "Software e app"→`software`, "Internet e telefono"→`internet`.
- Produces: `normalizza(s: string): string` (minuscole, senza accenti/segni, spazi singoli); `cercaCatalogo(q: string): CATALOGO[]` (ricerca per nome e sinonimi, anche parziale, ordine: nome che inizia con q, poi contiene, poi sinonimo; `q` vuota → tutto raggruppato per tipo a cura della UI); `trovaNelCatalogo(testo: string): CATALOGO | null` (voce il cui nome o sinonimo compare come parola intera nel testo, la più lunga vince).

- [ ] **Step 1: Write the failing test** `test/catalogo/01-catalogo.js` (Playwright, `page.evaluate`): ≥ 130 voci; nessun nome doppio (confronto con `normalizza`); ogni `cat` è una chiave di `CATS`; ogni `ciclo` ∈ {1,3,6,12}; ogni sinonimo restituisce la propria voce con `cercaCatalogo` e `trovaNelCatalogo("abbonamento "+sin)`; `cercaCatalogo("disney")[0].nome === "Disney+"`, `("apple tv")` → "Apple TV+", `("netflix")` → Netflix; `trovaNelCatalogo("Grazie! Il tuo abbonamento Spotify Premium")` → Spotify; `trovaNelCatalogo("Amazon Prime Video")` → "Prime Video" (non "Amazon Prime"); `trovaNelCatalogo("")` e `("xyzxyz")` → null; Microsoft 365 → ciclo 12.
- [ ] **Step 2:** Run `NODE_PATH=$(npm root -g) timeout 280 node test/catalogo/01-catalogo.js` → FAIL (funzioni non definite).
- [ ] **Step 3:** Implement the three functions and `CATALOGO` (una riga per servizio, sinonimi minimi e non ambigui). Nessun prezzo.
- [ ] **Step 4:** Run the test → PASS; `bash test/funzionali/` file `01`..`03` non rotti (`timeout 280 node test/funzionali/01-*.js` ecc., solo quelli che toccano `CATS`/`guessCat`).
- [ ] **Step 5:** Commit.

### Task 2: Lettore di ricevute e file di casi condiviso
**Files:**
- Modify: `index.html` (`leggiRicevuta` e helper, accanto al catalogo)
- Create: `test/catalogo/casi-ricevute.json`, `test/catalogo/02-ricevute.js`

**Interfaces:**
- Consumes: `CATALOGO`, `trovaNelCatalogo`, `normalizza` (Task 1); `rawAmount`, `MAX_AMOUNT`, `CATS`.
- Produces: `leggiRicevuta(testo: string, oggi: Date): { nome: string, cat: string, importo: number|null, valuta: "CHF"|"EUR"|"USD"|string|null, ciclo: 1|3|6|12|null, giorno: number|null, mese: number|null, dalCatalogo: boolean, avvisi: string[] }` — campi non riconosciuti = `""`/`null`; `avvisi` sono CODICI stabili (`"valuta:EUR"`, `"ciclo-assunto"`, `"importo-assente"`, `"importi-multipli"`, `"nome-assente"`, `"giorno-assente"`), tradotti dalla UI, mai testo.
- Produces: `casi-ricevute.json`: array di `{ id, lingua, testo, oggi: "2026-11-15", atteso: {nome, cat, importo, valuta, ciclo, giorno, mese, dalCatalogo, avvisi} }`, ≥ 60 casi realistici in it/de/en/fr (+ ≥ 6 es), inclusi: SMS carta, email di fatturazione, riga dell'estratto conto, due importi, euro, senza importo, date `19.11.2026`/`19/11/2026`/`2026-11-19`/`19 novembre`/`19. November`/`Nov 19`, "1.200", "1'234.50", "CHF 5,75", "Fr. 5.-", importo > 100000 (→ `null` + avviso), testo vuoto, testo senza senso, numero di telefono/IBAN/n. fattura che non è importo, nome da "Da:/From:/Von:", ciclo annuale/trimestrale/semestrale.
- Regole (dalla spec, invariate): importo vicino a CHF/Fr./SFr./€/EUR/$/USD, preferenza per le parole *totale, total, betrag, importo, amount, prezzo, importe*; ciclo da *mese/mensile/monat/monthly/month/mois/mes/mensual*, *anno/annuale/jahr/yearly/annual/year/an/annuel/año/anual*, *trimestre/3 mesi/quarter/trimestre*, *semestre/6 mesi*; senza indizi `ciclo: 1` + avviso `ciclo-assunto`; giorno = giorno del mese (1–31) della data trovata, mese = 1–12 se presente; nome: catalogo, poi riga "Da:/From:/Von:/De:" (senza indirizzo e-mail), poi prima riga con maiuscola, se incerto `""`.

- [ ] **Step 1: Write the failing test** `test/catalogo/02-ricevute.js`: carica `casi-ricevute.json`, per ogni caso `page.evaluate(leggiRicevuta(testo, new Date(oggi)))` e confronta con `atteso` (deep equal, `avvisi` come insieme); più prove di robustezza: 100 000 caratteri < 500 ms, vuoto/spazi/`<script>` senza eccezioni, risultato sempre dello stesso tipo, `importo` mai > `MAX_AMOUNT` né negativo né NaN.
- [ ] **Step 2:** Run `timeout 280 node test/catalogo/02-ricevute.js` → FAIL.
- [ ] **Step 3:** Implement `leggiRicevuta` (funzione pura: nessun accesso a `S`, DOM o rete; espressioni regolari senza backtracking catastrofico). Scrivi i casi attesi dalla SPEC, non dall'output del codice.
- [ ] **Step 4:** Run → PASS (tutti i casi), poi `timeout 280 node test/funzionali/02-abbonamenti.js` invariato.
- [ ] **Step 5:** Commit (il JSON dei casi è la fonte per l'iPhone: Task 7).

### Task 3: Pannelli "Scegli dal catalogo" e "Incolla una ricevuta" nel foglio
**Files:**
- Modify: `index.html` (`editSub`, ~riga 3682: stato `pannello = "modulo"|"catalogo"|"incolla"`; CSS nuovo vicino a `.pastdrop`/`select.pick`)
- Create: `test/funzionali/19-rapido.js`

**Interfaces:**
- Consumes: Task 1 e 2; `editSub` esistente (`d`, `draw`, `startDate`, `catTouched`, `guessCat`, `tile`, `openSheet`, `T`, `toast`, `scorriPresto`).
- Produces (solo UI, `isNew` soltanto): in cima al modulo due pulsanti `[Scegli dal catalogo] [Incolla una ricevuta]` (`button.btn`, `id="rapidoCat"`/`"rapidoIncolla"`). **Catalogo**: pannello con campo di ricerca (`input type=search`, `aria-label`), elenco raggruppato per tipo (`sechead` + gruppo di righe con `tile`, nome, ciclo suggerito) o risultati filtrati; tocco su una voce → `d.name=nome; d.cat=cat; d.cycle=ciclo; catTouched=true;` (se `ciclo>1` anche `d.renewal` = mese corrente), torna al modulo con il fuoco sul campo "Costo". **Incolla**: `textarea` (`aria-label`, `maxlength` 20000), pulsante "Leggi", riquadro "Ho trovato: {nome} · CHF {importo} · {ciclo} · addebito il {giorno}" (solo i campi trovati) con avvisi tradotti da `avvisi`, pulsanti "Usa questi dati" (compila `d.name,d.cat,d.cycle,d.total,d.renewal`, `startDate`= giorno trovato nel mese corrente (clamp al mese; giorno non valido → non cambia), `catTouched=true`, torna al modulo) e "Annulla". Valuta ≠ CHF: avviso, `d.total` NON compilato. Nulla di nuovo in `d` oltre ai campi esistenti.
- Testi nuovi (T/Tn, 5 lingue): titoli dei pulsanti e dei pannelli, "Cerca un servizio", "Nessun servizio trovato", "Incolla qui il testo della ricevuta", "Leggi", "Ho trovato:", "Usa questi dati", avvisi (importo in {0}: controlla; ciclo non trovato: ho messo Mese; importo non trovato; più importi: controlla quello giusto; nome non trovato), "‹ Indietro", "Il testo resta solo su questo telefono." (nota di privacy).

- [ ] **Step 1: Write the failing test** `test/funzionali/19-rapido.js` (stile `17-gruppi.js`): i due pulsanti compaiono solo per un nuovo abbonamento (non in "Modifica"); catalogo: apre, cerca "disney" → Disney+, tocco compila nome/tipo/ciclo, fuoco sul Costo, "Salva" richiede ancora prezzo (come oggi); Microsoft 365 → ciclo Anno + mese di rinnovo; incolla: caso Spotify "CHF 22.95 ogni mese, addebito il 19" → riquadro e `d` compilato con `startDate` = 19 del mese corrente; euro → avviso e Costo vuoto; testo vuoto → messaggio, nessun errore; `<script>` incollato non interpretato; nulla salvato finché non si preme Salva; foglio chiuso e riaperto → pannelli azzerati; Esc e "Indietro"; backup esportato identico (stesse chiavi di prima); nome accessibile e tastiera; temi scuri/chiari + axe (`AXE_PATH`) sui due pannelli; 320 px con testi tedeschi lunghi senza overflow; cambio lingua con pannello aperto non perde il testo incollato.
- [ ] **Step 2:** Run `timeout 280 node test/funzionali/19-rapido.js` → FAIL.
- [ ] **Step 3:** Implement i pannelli dentro `draw()` (un solo `body`, un solo foglio), CSS coerente col tema, niente `innerHTML` con il testo dell'utente.
- [ ] **Step 4:** Run → PASS; poi i file toccati dall'editor, uno alla volta con `timeout 280`: `test/funzionali/02-abbonamenti.js`, `06-*.js`, `ui.js`-correlati, `test/lingue/visita.js` (aggiungi i passi nuovi) e rigenera `snapshot-it.json` (`node test/lingue/fotografa.js`): cambiano solo le schermate "Nuovo abbonamento".
- [ ] **Step 5:** Commit.

### Task 4: Traduzioni in 5 lingue dei testi nuovi
**Files:**
- Modify: `lingue/fonte-it.json` (`node lingue/estrai.js`), `lingue/en.json`, `de.json`, `fr.json`, `es.json`, `lingue/glossario.md` (termini nuovi: catalogo, ricevuta, addebito), `index.html` (blocco I18N via `node lingue/inserisci.js`), `ios/QuoteAbbonamenti/LingueTesti.swift` (`node lingue/ios-logica.js`)
- Create: `lingue/dubbi-rapido.md`

**Interfaces:** Consumes i testi `T()` del Task 3. Produces: dizionari completi, `controlla.js` e `--ios` "Tutto a posto".

- [ ] **Step 1:** `node lingue/controlla.js` → FAIL (chiavi mancanti). **Step 2:** tradurre ogni chiave (de svizzero senza ß, fr/es informale come il resto, brevi dove sono pulsanti), una passata di revisione da un secondo agente sul solo JSON. **Step 3:** `inserisci.js`, `controlla.js`, `controlla.js --ios`, `ios-logica.js`. **Step 4:** `timeout 280 node test/lingue/01-nucleo.js`, `03-avvolti.js`, `05-selettore.js`, `08-ios-logica.js`, `09-ios-estrai.js` verdi; screenshot dei due pannelli in de/fr a 320 px controllati (testi lunghi scorrono). **Step 5:** commit.

### Task 5: Prove su tutto il resto (web e Android), nessuna regressione
**Files:** Modify: prove esistenti solo se un loro riferimento al modulo "Nuovo abbonamento" è cambiato; nessun file di prodotto salvo correzioni.

- [ ] **Step 1:** Eseguire, ognuno con `timeout 280` e in parallelo dove possibile: funzionali 01–19, `test/lingue/01..07` (07 e 06c a pezzi con `LINGUE_A`/`PARTE`), `test/sicurezza/xss.js` e `import.js` (testo incollato = input ostile), `test/robustezza/01,02,04,05` + axe, `test/android/run.sh`. **Step 2:** correggere ciò che si rompe (un solo giro di fix, poi rilancio). **Step 3:** commit.

### Task 6: Rilascio 4.0 web/Android
**Files:** Modify: `index.html` (versione "4.0" nei due testi del piè di pagina), `sw.js` (`quote-v42`), `android/progetto/{build.sh,AndroidManifest.xml,LEGGIMI.md}`, `android/QuoteAbbonamenti.apk`, `ios/project.yml`/`SettingsView.swift`/`Correzioni38Tests.swift` (solo numero di versione 4.0), prove che citano versione e cache (`test/funzionali/10-offline-sw.js`, `13-robustezza.js`, `test/robustezza/03-pwa.js`, `test/lingue/03-avvolti.js`, `snapshot-it.json`), `README.md` (una riga sull'inserimento rapido).

- [ ] **Step 1:** Cambiare i numeri; rigenerare lo snapshot e verificare programmaticamente che cambi solo la versione. **Step 2:** `VERSION_CODE=39 VERSION_NAME=4.0 KS_PASS=… bash android/progetto/build.sh` (SDK/venv nello scratchpad), impronta, `application-label` "Remabo", `versionCode` 39, `index.html` dell'APK identico. **Step 3:** prove corte (Android, 19-rapido, 10-offline-sw, 13-robustezza, 03-avvolti, 08/09, controlla). **Step 4:** commit e push sul ramo; unione veloce su `main` SOLO quando l'utente lo dice; poi controllo CI di `main`.

### Task 7: App iPhone (ULTIMO, dopo il via libera dell'utente)
**Files:**
- Create: `ios/QuoteAbbonamenti/Catalogo.swift` (stesso `CATALOGO`, `normalizza`, `cercaCatalogo`, `trovaNelCatalogo`), `ios/QuoteAbbonamenti/Ricevuta.swift` (`leggiRicevuta(_ testo: String, oggi: Date) -> RicevutaLetta`, stessi campi e codici di avviso), `ios/QuoteAbbonamentiTests/RicevuteTests.swift`
- Modify: `ios/QuoteAbbonamenti/SubEditor.swift` (pannelli come sul web, T()/Tn con le stesse chiavi; nessun `Localizable.xcstrings`), `ios/project.yml` (risorsa di test `test/catalogo/casi-ricevute.json` copiata nel bundle di test), `lingue/*` (solo se servono chiavi iPhone), `.github/workflows/ios.yml` (passo `node` per eventuali nuove prove node)

**Interfaces:** Consumes: `casi-ricevute.json` e le regole del Task 2 (stesso risultato carattere per carattere); `rawAmount` iPhone già in `Logic.swift`.

- [ ] **Step 1:** `RicevuteTests.testCasiCondivisi` carica il JSON e confronta ogni caso (FAIL finché non c'è `Ricevuta.swift`); `testCatalogoSenzaDoppi`, `testRicerca`. **Step 2:** implementare catalogo e lettore (stesse regole), poi i pannelli in `SubEditor.swift` (stato in memoria, `Picker`/liste, accessibilità VoiceOver, Dynamic Type, `ScorriSeLungo` per i testi tradotti). **Step 3:** `node lingue/ios-estrai.js` exit 0, 08/09 verdi, CI iPhone verde (test, foto, IPA) con rilancio se il runner è annullato. **Step 4:** commit.

### Task 8: Video tutorial aggiornato
**Files:** Modify: `video/registra.js`, `video/studio.html`, `tutorial.mp4`, `sw.js` (se il video è in cache), `README.md`.

- [ ] **Step 1:** aggiungere al video la scena "Nuovo abbonamento → catalogo / incolla ricevuta" (durata totale ≈ 120 s, sintetico, stile esplicativo come l'ultimo). **Step 2:** registrare, controllare fotogrammi chiave, peso < 8 MB. **Step 3:** prove `test/funzionali/` che citano il video; commit.

## Verifica del piano contro il progetto
- Catalogo (spec "Catalogo") → Task 1, 3. Lettore e regole → Task 2. Due scorciatoie nel foglio → Task 3. Lingue (5) → Task 4. Non obiettivi e anti-obiettivi (dati, backup, PIN, invio testo) → Global Constraints, Task 3, 5 (xss/import). Un file di casi condiviso → Task 2 e 7. Backup 3.14↔4.0 → Task 3, 5. iPhone → Task 7. Versione 4.0, APK → Task 6. Video → Task 8.
- **Mie scelte non scritte nel progetto** (da riferire all'utente): giorno di addebito applicato al mese corrente (mai nel passato); parole chiave anche in spagnolo; avvisi come codici tradotti dall'interfaccia; iPhone e video per ultimi.
