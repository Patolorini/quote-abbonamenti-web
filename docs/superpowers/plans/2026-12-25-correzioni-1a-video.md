# Remabo 4.0.1: primo gruppo di correzioni e video nelle lingue — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Correggere i dieci errori del lotto 1A e avere il video tutorial in italiano, inglese, tedesco, francese e spagnolo.

**Architecture:** Correzioni in `index.html` (web e Android) e nel codice Android; il video viene registrato una volta per lingua con `video/registra.js` e l'app sceglie il file secondo la lingua in uso.

**Tech Stack:** JavaScript vanilla, Java (WebView), Playwright, ffmpeg.

**Spec:** `agenti/19-advisor-miglioramenti.md` (lotto 1A, righe 1-10), con i passi per riprodurre in `agenti/16-check-uso.md` e `agenti/18-check-codice.md`.

## Global Constraints
- Risposte dell'utente: **A** = durante la prova gratuita nessuno deve niente, si parte dal primo addebito vero; **B** = cambiando un nome l'app chiede "È la stessa persona o una nuova?".
- Il formato del backup JSON non cambia; il PIN esistente continua a funzionare; i pagamenti già registrati non si cancellano mai.
- Testi nuovi tradotti in en, de (senza ß), fr, es; bersagli ≥ 40 px; nessuna banda semitrasparente.
- iPhone: non in questo piano (l'utente lo vuole per ultimo). Il codice in `ios/` non si tocca.
- Versione 4.0.1, Android versionCode 40 con la stessa chiave, cache `quote-v43`. I video tradotti escono come 4.0.2 (versionCode 41, `quote-v44`). La scena "Salvare i file" esce come 4.0.3 (versionCode 42, `quote-v45`). La 4.1 (foto e PDF) userà versionCode 43 e `quote-v46`.
- Ogni singola prova dura al massimo 5 minuti; contesti Playwright `it-CH`. Mai segreti nel repository; mai `git add -A`.
- Ramo `claude/wizardly-goldberg-dv59q8`; `main` solo su richiesta esplicita.
- Trailer: `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01KVsszW3wucmTTM3v4sjgqi`.

## Review Focus
- "Annulla" dopo una cancellazione, con l'app che si blocca o si chiude nel frattempo: niente dati a metà, blocco e PIN invariati.
- Cambio di un nome verso uno che esiste già: le due persone non vanno fuse senza dirlo.
- Prova gratuita su abbonamento annuale, a rate o "tutto al rinnovo", e fine prova a fine mese.
- Backup vecchi importati: i conti dei mesi passati già pagati restano uguali.
- Lingua scelta dall'utente diversa da quella del telefono: parte il video giusto.

---

### Task 1: Lotto 1A
**Files:** Modify: `index.html`, `sw.js`, `lingue/*`, `android/progetto/src/ch/quoteabbonamenti/app/MainActivity.java`, `android/progetto/build.sh`, `android/QuoteAbbonamenti.apk`, `README.md`, `test/android/*`; Create: `test/funzionali/20-correzioni-1a.js`
**Interfaces (Produces):** nessuna nuova interfaccia tra moduli; l'app continua a esporre gli stessi nomi alle prove.
- [ ] Per ciascuna riga 1-10 della Spec: una prova in `20-correzioni-1a.js` che riproduce l'errore (FAIL), poi la correzione (PASS).
  1. secondo tocco di "Cancella tutti i dati" ignorato per 1 s; avviso con "Annulla" (8 s, copia solo in memoria) dopo cancella tutto, dati di esempio, importa, elimina abbonamento.
  2. riga con nome senza quota o quota senza nome: Salva si ferma e dice quale; riga del tutto vuota ignorata come oggi.
  3. arretrati = mesi distinti, importo dei soli mesi passati.
  4. arretrato solo ciò che è scaduto rispetto a oggi, anche guardando altri mesi e nel messaggio.
  5. risposta A: elenco, mese, messaggi, promemoria, "Da incassare" e statistiche.
  6. risposta B: "stessa persona" sposta storico e numero sul nuovo nome, "nuova" fa come oggi; nome già presente nello stesso abbonamento rifiutato.
  7. un abbonamento futuro non conta in "La tua parte" prima dell'inizio; nell'elenco "dal {data}".
  8. "Ultimo backup" scritto solo a file salvato (Android: risposta del salvataggio; web: quando il browser lo permette) e mostrato subito.
  9. "Dal giorno" scritto da tastiera non perde il fuoco; accettati solo anni dal 2000 a cinque anni da oggi.
  10. Android: il file di backup viene svuotato prima di scrivere.
- [ ] Tradurre anche "Nessuna app per scegliere un file" (prova `test/android/lingue.js` oggi rossa).
- [ ] Versione 4.0.1, `quote-v43`, APK ricostruito e verificato con `apk-check.py`; suite esistenti verdi (salvo le 4 note); commit.

### Task 2: Traduzioni del video tutorial (en, de, fr, es)
Richiesta dell'utente: **il video italiano resta com'è** (`tutorial.mp4` non si registra di nuovo e non si modifica); le altre lingue sono quello stesso video tradotto.
**Files:** Modify: `video/registra.js`, `video/studio.html`, `index.html`, `android/progetto/build.sh`, `android/QuoteAbbonamenti.apk`, `README.md`; Create: `tutorial-en.mp4`, `tutorial-de.mp4`, `tutorial-fr.mp4`, `tutorial-es.mp4`; Test: `test/funzionali/21-video-lingue.js`
**Interfaces (Produces):** `tutorial.mp4` (italiano) e `tutorial-<en|de|fr|es>.mp4`; l'app apre quello della lingua in uso.
- [ ] Prova: con ogni lingua il tutorial apre il file giusto ed esiste; FAIL prima.
- [ ] Registrazione di en, de, fr, es con la stessa scaletta del video italiano: stesse scene, stessi tempi e durata; app e scritte nella lingua (de senza ß); ogni file al massimo circa 2,5 MB.
- [ ] Guardare fotogrammi di ogni lingua: nessuna scritta tagliata o in italiano rimasta.
- [ ] APK con i cinque video, `apk-check` verde; commit.

### Task 3: Scena "Salvare i file" in tutti i video (4.0.3)
Richiesta dell'utente (2026-12-26): "Nei video manca la parte su come salvare i file in locale".
**Files:** Modify: `video/registra.js`, `video/studio.html` (solo se serve), `tutorial.mp4`, `tutorial-{en,de,fr,es}.mp4`, `index.html` (versione), `sw.js`, `android/*`, prove legate alla versione.
- [ ] Scena nuova subito dopo "Solo tuo", uguale nelle cinque lingue, con i nomi dei pulsanti come li mostra l'app: (1) in Impostazioni si tocca «Esporta backup», si sceglie dove salvarlo e il file resta sul telefono; (2) «Importa backup» rimette tutto, anche su un telefono nuovo; (3) «Esporta pagamenti per Excel (CSV)» salva l'elenco dei pagamenti.
- [ ] Deve vedersi il gesto e l'esito (file salvato, "Ultimo backup: …"), senza promettere cose che l'app non fa.
- [ ] Il resto del video resta identico, italiano compreso. Ogni file al massimo circa 2,8 MB.
- [ ] Versione 4.0.3, versionCode 42, `quote-v45` (la 4.1 passa a versionCode 43, `quote-v46`); APK ricostruito; prove verdi; commit sul ramo. `main` non si tocca.
