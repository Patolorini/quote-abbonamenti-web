# Remabo 4.0.4: notifiche che dicono il vero (lotto 1B) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Le notifiche non devono dire cose false: niente avvisi persi, niente solleciti a chi ha pagato, prezzo e testi aggiornati.

**Architecture:** Il contenuto delle notifiche si calcola in `index.html` (`buildSchedule`) e Android (`Notifier.java`) lo programma. Le regole senza dipendenze Android vanno in una classe Java pura, provata con `javac`/`java`.

**Tech Stack:** JavaScript vanilla, Java (API Android), Playwright.

**Spec:** `agenti/19-advisor-miglioramenti.md` righe 11-15; passi per riprodurre in `agenti/18-check-codice.md` (C2, C3, C4, C7, C10).

## Global Constraints
- Il formato del backup JSON non cambia; il PIN esistente continua a funzionare; i pagamenti registrati non si cancellano mai.
- Testi nuovi tradotti in en, de (senza ß), fr, es. Nessuna banda semitrasparente; bersagli ≥ 40 px.
- "Nascondi importi nelle notifiche" vale anche per le notifiche aggiornate o rimandate: nessun nome né importo.
- iPhone: non in questo piano (l'utente lo vuole per ultimo). `ios/` non si tocca.
- Versione 4.0.4, Android versionCode 43 con la stessa chiave, cache `quote-v46`. La 4.1 (foto e PDF) passa a versionCode 44 e `quote-v47`. I video non si rifanno.
- Ogni singola prova al massimo 5 minuti (`timeout 280`); contesti Playwright `it-CH`. Mai segreti nel repository (la password del keystore non si stampa); mai `git add -A`.
- Ramo `claude/wizardly-goldberg-dv59q8`; `main` non si tocca.
- Trailer: `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01KVsszW3wucmTTM3v4sjgqi`.

## Review Focus
- Riavvio del telefono dopo "ha pagato" dalla notifica con l'app mai aperta: il sollecito non deve tornare.
- "Nascondi importi" attivato, dati cancellati o backup importato mentre c'è un "Ricordamelo domani" in attesa: niente testo vecchio.
- Più abbonamenti, più persone, una sola ha pagato: testo, importo e pulsanti coincidono.
- Aumento di prezzo "dal mese prossimo" con abbonamento annuale o con preavviso lungo: importo e periodo alla data del rinnovo.
- Aggiornamento dalla 4.0.3 con notifiche già in coda: niente crash, niente doppioni a raffica.

---

### Task 1: Testi e importi delle notifiche (`index.html`)

**Files:** Modify: `index.html`, `lingue/*.json`. Test: `test/funzionali/22-notifiche-1b.js` (nuovo, stile di `15-notifiche.js`).

**Interfaces — Produces:** ogni voce di `buildSchedule()` che ha pulsanti porta anche `ref: {k: "rem"|"fu", y, m, subs: [id]}` (più `label` per "rem") e `alt: {title, body}`, il testo generico senza nomi né importi già usato con "Nascondi importi".

- [ ] **Prove prima** (devono fallire), una per comportamento:
  - `tutto pagato → nessuna voce per quel mese` (né "Da incassare" né "Rinnovo abbonamenti" al suo posto);
  - `pagato in parte → titolo CHF e nomi contano solo i non pagati, come i pulsanti`;
  - `abbonamento senza quote di altri nel mese del rinnovo → resta "Rinnovo abbonamenti"`;
  - `prezzo da 20 a 30 dal mese prossimo → l'avviso del rinnovo dopo il cambio dice 30`;
  - `prova che finisce dopo il promemoria del mese → c'è un avviso alle 9:00 del giorno del primo addebito con chi deve pagare` (solo se un promemoria attivo copre l'abbonamento);
  - `voci con pulsanti hanno ref e alt; alt non contiene nomi né CHF`.
- [ ] `notificationText(subs, y, m, hide, asOf)`: conta solo `!i.paid`; torna `null` se c'erano quote e sono tutte pagate. Controllare anche l'anteprima in app che usa la stessa funzione.
- [ ] Rinnovi: prezzo e periodo da `terms(s, keyOf(c))`, con `c` = data del rinnovo.
- [ ] Primo addebito dopo la prova: avviso come nella prova sopra, senza doppioni se il promemoria del mese cade dopo.
- [ ] Modulo abbonamento: attivando (o allungando) la prova su un abbonamento con quote passate non pagate che la prova nasconderebbe, una riga sotto il campo lo dice, con il numero di mesi (singolare e plurale), es. "Con la prova, {0} mesi non pagati non verranno più chiesti." La riga sparisce se la prova si spegne. Non cambia i calcoli.
- [ ] `ref` e `alt` nelle voci di promemoria, solleciti e primo addebito.
- [ ] Prove verdi (nuove, `15-notifiche.js`, `20-correzioni-1a.js`, `test/lingue`); commit.

### Task 2: Android: id, "ha pagato" ad app chiusa, "Ricordamelo domani"

**Files:**
- Create: `android/progetto/src/ch/quoteabbonamenti/app/NotifLogic.java` (solo `org.json` e Java), `test/android/notif-logic.sh` + sorgente di prova.
- Modify: `Notifier.java`, `Bridge.java`, `index.html` (ripianificazione), `test/android/bridge-contract.js` / `java-contract.js`, versione (`index.html`, `sw.js`, `AndroidManifest.xml`, `build.sh`, `LEGGIMI.md`, prove legate), `android/QuoteAbbonamenti.apk`.

**Interfaces — Consumes:** `ref`, `alt` del Task 1. **Produces:**
- `NotifLogic.id(JSONObject n) -> int` — stabile per la stessa voce, diverso per due voci diverse alla stessa ora, `0 < id < 200_000_000` (così `id * 10 + 9` sta in un int).
- `NotifLogic.stripPaid(JSONObject n, Set<String> paidKeys) -> JSONObject|null` — chiave = `s|m|p` degli `items`. Nessuna voce toccata: `n` invariata. Qualcuna pagata: pulsanti filtrati (quelli vuoti tolti), `title`/`body` presi da `alt`. Tutte pagate: `null`. Voce senza pulsanti (rinnovi): invariata.
- Bridge: `String snoozed()` → `[{"key","ref","items"}]`; `void updateSnoozed(String json)` → `[{"key","title","body","actions","alt"} | {"key","remove":true}]`; l'ora del rinvio non cambia.

- [ ] **Prove Java prima** (devono fallire): id diversi per due voci alla stessa ora e uguali per la stessa voce; i quattro casi di `stripPaid`. `org.json` da `repo1.maven.org` in una cartella fuori dal repo.
- [ ] Punto 11: `Notifier.show` usa `NotifLogic.id`.
- [ ] Punto 14: in `addPending` applicare `stripPaid` a tutte le voci salvate (`n_*`, `s_*` e `"schedule"`, così un riavvio non le riporta); in `scheduleAll` e `snooze` applicarlo con le chiavi ancora in attesa (`pending`, `pending_taken`). Il controllo "già mostrata" (`PREF_FIRED`) non deve far ripartire una voce solo perché il testo è stato ridotto.
- [ ] Punto 15: a ogni ripianificazione il JS legge `snoozed()`, ricalcola ogni voce dal suo `ref` con i dati di adesso (stesse funzioni di `buildSchedule`, rispettando "Nascondi importi") e chiama `updateSnoozed`; voce senza più quote aperte, abbonamento sparito (cancella tutto, importa) → `remove`. Voci rimandate di versioni precedenti, senza `ref`: ricavarlo dagli `items` (`k: "fu"`). Controllare che "Cancella tutti i dati", "Importa" e il cambio di "Nascondi importi" ripianifichino davvero.
- [ ] Prova web con `window.Android` finto: pagato / cancellato tutto / "Nascondi importi" → `updateSnoozed` riceve `remove` o il testo nuovo.
- [ ] Versione 4.0.4, APK ricostruito, tutte le suite (una alla volta, ≤5 min ciascuna), commit, push del ramo.
