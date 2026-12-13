# 09 - Advisor di sicurezza: verifica degli audit e piano di correzione

Data: 2026-12-13. Base: `08-audit-web.md`, `08-audit-android.md`, `08-audit-ios.md`.
Codice dell'app NON modificato. Le correzioni web e Android qui sotto sono state provate su una copia in
`/tmp/claude-0/-home-user/3ef34bf5-4897-5f9c-9fa9-ee3ceefda3a4/scratchpad/advisor/` (`patch.py` = implementazione di riferimento
delle correzioni web; `verify.js`, `swtest.js`, `csp2.js`, `rename2.js` = prove Playwright; `android/` = sorgenti Java con le
correzioni, compilati con `javac` contro `android-23.jar`). La cartella può sparire: le istruzioni qui sotto bastano da sole.

Modello di minaccia (invariato): app personale, nessun server. Attacchi realistici: (a) l'utente importa un backup preparato da
altri; (b) qualcuno ha in mano il telefono già sbloccato; (c) qualcuno legge i file dell'app (backup, root). Il PIN dell'app è un
blocco contro occhi indiscreti, non una cifratura.

---

## 1. Verdetto sui rilievi (verificati di persona)

### Web (`index.html`, `sw.js`)
| Rilievo audit | Verdetto | Note della verifica |
|---|---|---|
| W1 XSS da `settings.accent` (media) | **CONFERMATO, media** | Riprodotto sull'originale (`window.__x = 1` all'apertura di Impostazioni). È l'unica iniezione trovata. Vale anche per l'APK (stesso `index.html`). |
| W2 Nessuna CSP (media) | **CONFERMATO come difesa aggiuntiva, ma DOPO** | Provata una CSP con lo script spostato in `app.js` e `script-src 'self'`: funziona in http e in `file://` (Chromium) e blocca l'XSS. La causa vera (W1) si chiude con la validazione. Vedi sezione 6. |
| W3 Blocco non scatta con un foglio aperto | **CONFERMATO, media-bassa** | Condizione `$("sheet").hidden` alla riga 2110. Il blocco ha z-index 30, il foglio 20: toglierla è sicuro. Serve un'eccezione per le uscite volute (selettore file, condivisione, Face ID web), altrimenti si richiede lo sblocco dopo ogni import. |
| W4 Rinomina perde lo storico (media-bassa) | **RIDIMENSIONATO, bug reale ma diverso** | La prova dell'audit modificava `S.subs` a mano, non l'editor. Con l'editor vero e "Vale da" predefinito lo storico NON si perde (l'editor crea una voce `history` col vecchio nome). Bug reali riprodotti: (1) se in "Vale da" si sceglie un mese passato, i mesi già pagati da quel mese in poi diventano arretrati (prova: "Vale da settembre" → 3 arretrati falsi per Netflix); (2) il numero di telefono non segue mai la persona rinominata. Uguale su iOS (`SubEditor.save`). |
| W5 Backup con tipi sbagliati: crash | **CONFERMATO, bassa** (il caso `accent` non stringa blocca l'app fino alla cancellazione dei dati) | Tutti i casi della tabella dell'audit riprodotti e risolti dalla correzione W1. |
| W6 `accent` con `url(...)` | **CONFERMATO, bassa** | Chiuso da W1. |
| W7 Telefono `+41 (0)79…` sbagliato | **CONFERMATO, bassa ma con effetto su privacy** (messaggio con nomi/importi a uno sconosciuto) | Stesso difetto su iOS (`Util.swift:72`). |
| W8 Contatore PIN e ora di sistema | **CONFERMATO, bassa** | Sul web non esiste un orologio monotono persistente. Respinto (sezione 7). |
| W9 Hash PIN debole | **CONFERMATO, bassa** | Con 10.000 PIN possibili anche PBKDF2 cade in secondi/minuti offline. Rinviato con progetto di migrazione (sezione 6). |
| W10 Overlay di blocco non `inert` | **CONFERMATO, bassa** | Riprodotto: con la correzione il Tab resta nel blocco e l'albero di accessibilità non mostra più i dati. |
| W11 SW cancella cache di altre app dello stesso origin | **CONFERMATO, bassa** | Una riga. |
| W12 SW mette in cache 404/500 e URL con query | **CONFERMATO, bassa** | Il caso "500 in cache → app morta offline" è realistico durante un deploy. |
| W13 Salvataggio che fallisce in silenzio (quota) | Confermato, bassa | Solo con dati enormi. DOPO. |
| W14-W18 info | Confermati come info | Nessuna azione urgente; `noopener`, `id` nel manifest e viewport respinti (sezione 7). |

Rilievo NUOVO (advisor): `openLock()` nasconde l'overlay con due `setTimeout` (righe 2053-2056) anche se nel frattempo `showLock()` lo ha
riaperto: se si torna all'app entro ~1 s dallo sblocco il blocco può sparire. Serve aver appena sbloccato: informativo, nessuna azione.

### Android (`android/progetto/`)
| Rilievo audit | Verdetto | Note |
|---|---|---|
| A1 XSS (media) | **CONFERMATO**, stesso difetto di W1 | L'APK attuale (versionCode 29) contiene un `index.html` più vecchio: va ricostruito dopo W1. |
| A2 `openUrl`/`shouldOverrideUrlLoading` aprono qualsiasi URI (media) | **CONFERMATO, media solo in catena con un'XSS**; da solo bassa | L'app apre solo `https://wa.me/...` e `sms:...` (righe 1187-1188). Whitelist compilata e provata. |
| A3 Bridge senza controlli (media) | **RIDIMENSIONATO a info** | Il bridge è raggiungibile solo dal JS della pagina locale; un token non servirebbe (lo leggerebbe lo stesso JS). Si chiude chiudendo W1 e A2. |
| A4 `allowBackup="true"` (media) | **RIDIMENSIONATO a bassa, RESPINTO** | Il backup Google da Android 9 è cifrato col blocco schermo; è l'unica rete di sicurezza per chi non esporta mai il file. Vedi sezione 7. |
| A5 `setAllowFileAccess(true)` inutile | **CONFERMATO, bassa** | Gli asset restano leggibili con `false`. |
| A6 `BootReceiver` esportato | **CONFERMATO, bassa** | Controllo dell'action sì; `exported="false"` no (rischio di perdere i promemoria dopo il riavvio su alcuni produttori, beneficio nullo). |
| A7 Notifiche sulla schermata di blocco | **FALSO ALLARME parziale** | La visibilità predefinita di `Notification` è già `VISIBILITY_PRIVATE`: se l'utente nasconde i contenuti sensibili, Android mostra "Contenuto nascosto". `setPublicVersion` cambierebbe solo quel testo. Respinto. |
| A8 Dati in chiaro, PIN | Confermato, bassa | Vedi W9. |
| A9 Lettura backup fino a 20M caratteri | Confermato, bassa | DOPO. |
| A10 Sblocco fail-open, 5 minuti `internalLeave` | Confermato, comportamento voluto | Nessuna azione. |
| A11 Firma, password nella storia | Vedi R2 | Il keystore non è mai stato in nessun commit (verificato `git log --all --name-only`). |
| A12 APK non coerente coi sorgenti, `build.sh` non riproducibile | **CONFERMATO, e più grave di "info"** | Vedi A1-bis: `build.sh` (1) non copia l'interfaccia, (2) usa `VERSION_CODE=1` se non lo si imposta (l'APK non si installa sopra il 29), (3) **crea una chiave nuova se il keystore manca**: un APK firmato con un'altra chiave non si installa come aggiornamento, l'utente disinstalla e **perde i dati**. |
| A13-A15 | Info | `takePending`, id delle notifiche, snooze: DOPO. `intent:` chiuso dalla whitelist A2. |

### iOS (`ios/`)
| Rilievo audit | Verdetto | Note |
|---|---|---|
| I1 Fogli aperti sopra blocco e copertura privacy (media) | **CONFERMATO dal codice, media** | `PrivacyCover`/`LockScreen` sono nello `ZStack` di `RootView` (App.swift:56-57); i `.sheet` sono presentati sopra. Con un foglio aperto il blocco compare sotto il foglio. Va provato su iPhone dopo la correzione. |
| I2 VoiceOver sotto il blocco (media) | **CONFERMATO dal codice, bassa-media** | Correzione di una riga. |
| I3 Tentativi e ora; hash debole (media) | **RIDIMENSIONATO a bassa** | Serve il telefono sbloccato e migliaia di cambi d'ora. Rinviato. |
| I4 Overflow di interi da backup (media) | **CONFERMATO, bassa** (serve un file costruito apposta: il web non produce mai quei valori) | Correzione semplice nei decoder. |
| I5 CSV con chiave vuota | **CONFERMATO, bassa** | `"".split(separator:"|")` è `[]` → `parts[0]` va in crash. |
| I6 Notifiche sulla schermata bloccata | **FALSO ALLARME parziale** | Il predefinito di iOS è "Mostra anteprime: Se sbloccato". Respinto. |
| I7 `-demo` disattiva il blocco | Confermato, bassa | Serve Xcode/devicectl. Correzione a costo zero con `#if DEBUG` (l'IPA è compilato in Release, le foto in Debug). |
| I8 Keychain non usato | Confermato, bassa | Respinto (Sideloadly e gruppi Keychain). |
| I9 Protezione file e backup iCloud | Confermato, info | Il predefinito iOS va bene; il backup iCloud è utile. Respinto. |
| I10 Import: dimensione, ID duplicati, scarto silenzioso | Confermato, bassa | DOPO. |
| I11 Telefono `+41 (0)` | **CONFERMATO** | Correggere insieme a W7, con la stessa regola. |
| I12 Azioni "pagato" senza codice dell'app | Confermato, bassa | Serve telefono sbloccato; respinto. Snooze rimasti: DOPO. |
| I13 SQLite `BEGIN` non controllato | Confermato, bassa | Una sola connessione: quasi impossibile. DOPO. |
| I14 Workflow | Confermato, bassa | DOPO. |
| I15 Info | Info | Respinti, salvo appunti locali (DOPO, facoltativo). |

---

## 2. Ordine di rilascio

1. **Lotto 1 (ora, web)**: W-1 … W-6 in un solo commit; poi `sw.js` (W-7). Pubblicare su Pages.
2. **Lotto 2 (ora, Android)**: A-1 … A-4, poi ricostruire l'APK con il nuovo `index.html` (versionCode 30) e committarlo. Senza
   la ricostruzione l'APK resta vulnerabile a W1.
3. **Lotto 3 (ora, iOS)**: I-1 … I-6 in un commit; CI su GitHub deve passare (test + build Release).
4. **Repository**: R-1, R-2 (subito, indipendenti).
5. **Dopo** che i lotti 1-3 sono in uso da qualche giorno senza problemi: CSP (sezione 6).

Regola per tutti: nessun cambio di formato del backup. Le correzioni scartano o normalizzano solo valori che nessuna versione
dell'app scrive. Prova obbligatoria a fine lotto: un backup esportato dal web si importa su iOS e viceversa (sezione 5, T-COMPAT).

---

## 3. WEB - correzioni APPROVATE (ora)

Righe riferite a `index.html` attuale (2142 righe). Il codice di riferimento completo e provato è in `patch.py` (vedi sopra).

### W-1. Validare `settings`, pagamenti, contatti e promemoria in `sanitize()` (chiude W1, W5, W6, W14)
1. Subito PRIMA di `function sanitize(o) {` (riga 725) aggiungere:
   ```js
   const HEX = /^#[0-9a-f]{6}$/i;
   const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
   const BAD_KEYS = ["__proto__", "constructor", "prototype"];
   ```
2. Riga 738: `if (!CATS[s.cat]) s.cat = "altro";` → `if (!hasOwn(CATS, s.cat)) s.cat = "altro";`
3. Sostituire le ultime due righe della funzione (`for (const k of ["twint", "sign"]) …` e `return o;`, righe 743-744) con:
   ```js
     for (const k of ["twint", "sign"]) if (typeof o.settings[k] !== "string") o.settings[k] = "";
     for (const r of o.reminders) {
       r.day = Math.min(31, Math.max(0, Math.round(r.day))); r.h = Math.min(23, Math.max(0, Math.round(r.h))); r.m = Math.min(59, Math.max(0, Math.round(r.m)));
       if (!Number.isInteger(r.onceY) || r.onceY < 1970 || r.onceY > 2200) r.onceY = now().getFullYear();
       if (!Number.isInteger(r.onceM) || r.onceM < 0 || r.onceM > 11) r.onceM = now().getMonth();
       if (!Number.isInteger(r.endCount) || r.endCount < 1 || r.endCount > 120) r.endCount = 12;
     }
     // pagamenti: { "AAAA-MM": { "idAbbonamento|persona": { on: data ISO, amount: numero } } }
     const pay = {};
     for (const mk of Object.keys(o.payments)) {
       const month = o.payments[mk];
       if (!/^\d{4}-\d{2}$/.test(mk) || !isObj(month)) continue;
       const out = {};
       for (const k of Object.keys(month)) {
         const p = month[k];
         if (BAD_KEYS.includes(k) || !k.includes("|") || !isObj(p)) continue;
         const on = typeof p.on === "string" && !isNaN(new Date(p.on)) ? p.on : new Date(+mk.slice(0, 4), +mk.slice(5, 7) - 1, 1, 9).toISOString();
         out[k] = { ...p, on, amount: isFinite(+p.amount) ? +p.amount : 0 };
       }
       pay[mk] = out;
     }
     o.payments = pay;
     const ct = {};
     for (const k of Object.keys(o.contacts)) if (!BAD_KEYS.includes(k) && typeof o.contacts[k] === "string") ct[k] = o.contacts[k];
     o.contacts = ct;
     const st = o.settings;
     for (const k of BAD_KEYS) if (hasOwn(st, k)) delete st[k];
     if (typeof st.accent !== "string" || !HEX.test(st.accent)) st.accent = ACCENTS[0][0];
     if (typeof st.theme !== "string" || !hasOwn(THEMES, st.theme)) st.theme = "predefinito";
     if (typeof st.back !== "string" || !hasOwn(BACKS, st.back)) st.back = "tinta";
     if (![0, 3, 5, 7, 14].includes(st.fu)) st.fu = 5;
     if (![0, 60, 300].includes(st.lockDelay)) st.lockDelay = 0;
     return o;
   ```
   Non toccare `st.mode`: lo normalizza già `migrateTheme()` (chiamata prima di `sanitize` sia in `load()` sia nell'import).
4. Togliere `__proto__`/`constructor` dalla radice PRIMA di `Object.assign` (il setter di `__proto__` cambierebbe il prototipo di `S`).
   Subito prima di `let S = load();` (riga 746) aggiungere:
   ```js
   function dropBadKeys(j) { for (const o of [j, j.settings]) if (o && typeof o === "object") for (const k of BAD_KEYS) if (hasOwn(o, k)) delete o[k]; }
   ```
   - in `load()` riga 751: `if (j && j.v === 1) {` → `if (j && j.v === 1) { dropBadKeys(j);`
   - in `openBackup()` dopo la riga 1866 (`if (!j || j.v !== 1 …) { toast(…); return; }`) aggiungere la riga `    dropBadKeys(j);`
5. Anteprima dell'import (riga 1869) non deve lanciare con un mese `null`: sostituire
   `Object.values(j.payments || {}).reduce((a, o) => a + Object.keys(o).length, 0)` con
   `Object.values(j.payments || {}).reduce((a, o) => a + (o && typeof o === "object" ? Object.keys(o).length : 0), 0)`.
6. Difesa in profondità in `THEME_ICON.predefinito` (righe 589-591): trasformare la freccia in corpo con blocco:
   `predefinito: (a) => { const accent = HEX.test(a) ? a : ACCENTS[0][0]; return \`<svg …(template invariato)…</svg>\`; },`
   (cambiano solo l'inizio `(accent) => \`` e la fine `</svg>\`,` → `</svg>\`; },`).

Test di accettazione W-1 (Playwright, server `python3 -m http.server` su 127.0.0.1, `serviceWorkers:'block'`):
- T-W1a: `localStorage['qa.data.v1']` = backup con `settings.accent = '#f00"/><img src=x onerror="window.__x=1">'` → ricarica,
  render delle 5 schede: `window.__x` indefinito, `S.settings.accent === "#0F8A7A"`, nessun `pageerror`. Stesso esito importando
  il file dal vero flusso Impostazioni › Importa backup › Sostituisci.
- T-W1b: `accent = "url(http://127.0.0.1:1/p.png)"` → `S.settings.accent === "#0F8A7A"`, nessuna richiesta verso la porta 1.
- T-W1c: per ciascuno di questi backup le 5 schede si disegnano (testo di `#app` non vuoto), `paymentsCSV()` non lancia, zero
  `pageerror`: `accent: 12`; `subs[0].cat: "constructor"` e `"__proto__"`; pagamento del mese corrente `{amount:5}` senza `on`;
  pagamento `true`; `amount: "5"`; `payments: {"2025-02": null}`; promemoria `rep:"una", onceY:"abc", onceM:"x"`;
  `contacts: {marco: 791234567}`; JSON con `"__proto__"` in radice e in `settings` → `Object.getPrototypeOf(S) === Object.prototype`.
- T-W1d (compatibilità): con i dati di esempio + un contatto, `sanitize()` applicato a una copia dell'export
  (`{...S, settings: withoutLock(S.settings)}` passato per `JSON.parse(JSON.stringify())`) lascia identici `subs`, `payments`,
  `contacts`, `reminders` (confronto `JSON.stringify`). Esito nella prova dell'advisor: identici.
- T-W1e: un backup esportato da iPhone (vedi T-COMPAT) si importa senza perdite.

### W-2. Rinomina di una persona: pagamenti e numero la seguono (W4, stesso algoritmo di I-4)
1. Dopo la riga 883 (fine di `setPaid`, subito prima di `function intlDigits`) aggiungere:
   ```js
   /** Persona rinominata in un abbonamento: i pagamenti dei mesi in cui vale il nuovo nome e il numero di telefono la seguono. */
   function followRename(sub, ok, nk) {
     for (const mk of Object.keys(S.payments)) {
       const mem = new Set(terms(sub, mk).members.map((y) => personKey(y.name))), from = `${sub.id}|${ok}`, to = `${sub.id}|${nk}`;
       if (mem.has(nk) && !mem.has(ok) && S.payments[mk][from] && !S.payments[mk][to]) { S.payments[mk][to] = S.payments[mk][from]; delete S.payments[mk][from]; }
     }
     if (S.contacts[ok] && !S.contacts[nk]) S.contacts[nk] = S.contacts[ok];
   }
   ```
2. In `editSub`, subito PRIMA di `const cleanMembers = …` (riga 1275):
   `  if (sub) d.members.forEach((x) => (x._k = personKey(x.name))); // chiave originale, per riconoscere una persona rinominata`
   (`_k` non finisce nei dati: `cleanMembers()` crea oggetti nuovi `{name, share}`.)
3. Subito DOPO la riga 1447 (`if (isNew) S.subs.push(out); else S.subs[…] = out;`):
   ```js
       if (!isNew) {
         const oldKeys = new Set(cur.members.map((x) => personKey(x.name))), newKeys = new Set(members.map((x) => personKey(x.name)));
         for (const x of d.members) { const ok = x._k, nk = personKey(x.name); if (ok && nk && nk !== ok && !oldKeys.has(nk) && !newKeys.has(ok)) followRename(out, ok, nk); }
       }
   ```
   Le condizioni escludono scambi di nomi (A↔B) e fusioni: in quei casi non si sposta niente.

Test W-2 (dati di esempio, `S.contacts.marco = '+41791234567'`, editor vero: `editSub(Netflix)`, campo "Nome persona" da "Marco"
a "Marco R.", Salva):
- "Vale da" lasciato com'è: `arrearsBefore(oggi)` vuoto; `S.contacts['marco r.'] === '+41791234567'`.
- "Vale da" = 3 mesi fa: `arrearsBefore` vuoto (prima della correzione: 3 arretrati per "marco r."); i 3 mesi hanno la chiave
  `ex-netflix|marco r.`, i 2 precedenti restano `ex-netflix|marco`.
- "Vale da" = 6 mesi fa: tutte e 5 le chiavi passano a `marco r.`, nessun arretrato.
- Scambio "Giulia"↔"Luca" in iCloud+: nessuna chiave spostata.

### W-3. Numero di telefono (W7; stessa regola di I-3)
1. Sostituire `intlDigits` (righe 884-890) con:
   ```js
   function intlDigits(phone) {
     const t = String(phone).trim().replace(/\(0\)/g, ""), d = t.replace(/\D/g, "");
     const r = t.startsWith("+") ? d : d.startsWith("00") ? d.slice(2) : d.startsWith("0") ? "41" + d.slice(1) : d.length >= 11 ? d : "";
     return r.length >= 8 ? r : "";
   }
   ```
   Senza prefisso internazionale e senza 0 iniziale il numero non viene indovinato: WhatsApp si apre senza destinatario (sceglie l'utente).
2. Riga 1188 (SMS): `sms:${phone ? "+" + intlDigits(phone) : ""}` → `sms:${intlDigits(phone) ? "+" + intlDigits(phone) : ""}`.

Test W-3: `intlDigits` restituisce: `"+41 (0)79 123 45 67"`→`41791234567`; `"079 123 45 67"`, `"+41 79 123 45 67"`, `"0041791234567"`,
`"41791234567"`→`41791234567`; `"791234567"`→`""`; `"333 1234567"`→`""`; `"0"`→`""`; `"+39 333 1234567"`→`393331234567`;
`"javascript:alert(1)"`→`""`. (Tutti verificati sulla copia.)

### W-4. Blocco anche con un foglio aperto, senza bloccare dopo un'uscita voluta (W3)
1. Dopo `let authCb = null;` (riga 1907):
   ```js
   /* Uscite volute dalla pagina (selettore file, condivisione, Face ID): al ritorno entro 60 s non si richiede lo sblocco. */
   let quietUntil = 0;
   const quiet = () => { quietUntil = Date.now() + 60000; };
   ```
2. Chiamare `quiet()`: riga 1875 prima di `i.click();` (`… f.text().then(handle); }); quiet(); i.click();`); riga 945 prima di
   `await navigator.share(`; riga 1936 prima di `navigator.credentials.create`; riga 1943 prima di `navigator.credentials.get`.
   NON in `openUrl` (WhatsApp/SMS sono uscite vere: lì il blocco deve scattare).
3. Gestore `visibilitychange` (righe 2109-2110): dopo `document.documentElement.classList.remove("privacy");` mettere
   `const quiet = Date.now() < quietUntil; quietUntil = 0;` e la condizione diventa
   `if (hiddenAt && lockActive() && !quiet && Date.now() - hiddenAt >= (S.settings.lockDelay || 0) * 1000 && $("lock").hidden) showLock();`
   (tolto `&& $("sheet").hidden`). Il foglio resta sotto il blocco e si ritrova dopo lo sblocco.

Test W-4: PIN attivo, `editSub()` aperto, simulare `document.hidden` true→false: `#lock` visibile; inserito il PIN il foglio è
ancora aperto. Dopo `quiet()` lo stesso giro NON mostra il blocco; il giro successivo sì. A mano su iPhone (PWA) e Android Chrome:
Impostazioni › Importa backup › scegliere il file → nessuna richiesta di sblocco; WhatsApp e ritorno → blocco (con "Subito").

### W-5. Contenuto sotto il blocco irraggiungibile (W10)
1. Prima di `function openLock() {` (riga 2053):
   ```js
   /** Con il blocco visibile, quello che c'è sotto non si raggiunge né con Tab né col lettore dello schermo. */
   function setInert(on) { for (const id of ["app", "sheet", "tut"]) { const e = $(id); e.inert = on; if (on) e.setAttribute("aria-hidden", "true"); else e.removeAttribute("aria-hidden"); } }
   ```
2. In `showLock()` (riga 2027) aggiungere `setInert(true);` come prima istruzione dopo la dichiarazione di `L`/`mode`.
3. In `openLock()` (riga 2055) nel `setTimeout` interno: `L.hidden = true;` → `L.hidden = true; setInert(false);`.
   Non aggiungerlo a `showIntro()` (senza blocco non c'è niente da proteggere).

Test W-5: PIN attivo e blocco visibile: 3 volte Tab → `document.activeElement` è dentro `#lock` (o `body`);
`page.locator('body').ariaSnapshot()` non contiene il nome di un abbonamento. Dopo lo sblocco: `#app.inert === false`, le schede
si toccano. Regressione: avvio senza blocco, intro, poi tutte le schede cliccabili.

### W-6. Versione
Riga 1847: `versione web 3.5.3` → `versione web 3.5.4`.

### W-7. Service worker (W11, W12)
In `sw.js`: `VERSION = "quote-v33"`; in `activate` il filtro diventa `keys.filter((k) => k.startsWith("quote-") && k !== VERSION)`;
il `respondWith` diventa:
```js
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((r) => {
      if (r.ok && r.type === "basic" && !new URL(e.request.url).search) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { cacheName: VERSION, ignoreSearch: e.request.mode === "navigate" })
      .then((r) => r || (e.request.mode === "navigate" ? caches.match("./index.html", { cacheName: VERSION }) : Response.error())))
  );
```
Test W-7 (su `http://localhost:<porta>/index.html`, `serviceWorkers:'allow'`): creata prima la cache `other-app-v1`, dopo
l'attivazione `caches.keys()` contiene `quote-v33` e `other-app-v1`; dopo `fetch('icons/nonexistent.png')` e `fetch('index.html?x=1')`
la cache `quote-v33` contiene solo i 6 file di `FILES`; offline: il reload mostra l'app, `index.html?utm=1` mostra l'app, una
risorsa mancante dà errore di rete (non HTML). Tutto verificato sulla copia.

---

## 4. ANDROID - correzioni APPROVATE (ora)

Compilate con successo contro `android-23.jar` (copia in `scratchpad/advisor/android/`).

### A-1. Solo link WhatsApp e SMS (A2, A15) - `MainActivity.java`
1. Prima di `void openExternal(final String url) {` (riga 150):
   ```java
   /** Solo i link che l'app costruisce da sé: WhatsApp (https://wa.me/...) e SMS. */
   static boolean isAllowedExternal(String url) {
       if (url == null) return false;
       Uri u = Uri.parse(url);
       String sc = u.getScheme();
       if (sc == null) return false;
       sc = sc.toLowerCase(java.util.Locale.ROOT);
       if (sc.equals("sms")) return true;
       if (sc.equals("https")) return "wa.me".equals(u.getHost());
       return false;
   }
   ```
2. Prima riga di `openExternal`: `if (!isAllowedExternal(url)) { js("window.toast && window.toast('Link non consentito')"); return; }`
   e dopo `Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));` aggiungere `i.addCategory(Intent.CATEGORY_BROWSABLE);`.
3. `shouldOverrideUrlLoading` (righe 60-62): `openExternal(url);` → `if (isAllowedExternal(url)) openExternal(url);` (resta `return true`).

### A-2. WebView senza accesso ai file (A5) - `MainActivity.java:53`
`s.setAllowFileAccess(true);` → tre righe:
```java
s.setAllowFileAccess(false); // gli asset (file:///android_asset/) restano leggibili comunque
s.setAllowFileAccessFromFileURLs(false);
s.setAllowUniversalAccessFromFileURLs(false);
```

### A-3. `BootReceiver` reagisce solo agli eventi di sistema (A6) - `BootReceiver.java`
Prima di `Notifier.createChannel(context);`:
```java
String a = intent == null ? null : intent.getAction();
if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
```
Il manifest resta `exported="true"` (i due broadcast sono protetti: un'altra app non può inviarli con quella action).

### A-4. `build.sh` riproducibile e senza trappole (A12, A11)
1. Dopo `rm -rf "$OUT"; mkdir -p …` (riga 9) aggiungere:
   ```bash
   echo "0/5 Interfaccia dalla radice del repository"
   rm -rf assets && mkdir -p assets/www
   cp ../../index.html ../../tutorial.mp4 assets/www/
   ```
2. Riga 12: `VC=${VERSION_CODE:-1}` → `VC=${VERSION_CODE:?Imposta VERSION_CODE (maggiore di quello installato, ora 29)}`.
3. Righe 30-34: sostituire il blocco `if [ ! -f "$KS" ]; then … keytool -genkeypair … fi` con:
   ```bash
   if [ ! -f "$KS" ]; then
     echo "Manca $KS: senza la chiave originale l'APK non si installa come aggiornamento (l'utente perderebbe i dati)." >&2
     echo "Per una chiave NUOVA (solo per un'app nuova): keytool -genkeypair -keystore $KS -alias quote -keyalg RSA -keysize 2048 -validity 10000" >&2
     exit 1
   fi
   ```
4. `LEGGIMI.md` (sezione "Ricompilare"): scrivere che si lancia `VERSION_CODE=30 KS_PASS=… ./build.sh` e che `assets/` viene
   creato dallo script (non va committato).
5. Ricostruire: `cd android/progetto && VERSION_CODE=30 KS_PASS=… ./build.sh`, copiare `build/QuoteAbbonamenti.apk` in
   `android/QuoteAbbonamenti.apk`, committare.

Test di accettazione Android:
- `apksigner verify --print-certs android/QuoteAbbonamenti.apk`: certificato SHA-256 uguale a quello attuale (`adf2669e…a3e6`);
  `aapt dump badging`: `versionCode='30'`; `unzip -p … assets/www/index.html | cmp - index.html` → identico.
- `build.sh` senza `VERSION_CODE` o senza keystore: si ferma con il messaggio, nessun APK.
- Workflow "Prova APK sull'emulatore" (API 34, 35): installazione `Success`, screenshot con l'app, nessun `FATAL` nel log.
- Sul telefono (APK installato SOPRA la 1.0.29, senza disinstallare): dati ancora presenti; tutorial video si avvia; WhatsApp e SMS
  si aprono; Importa backup funziona; Esporta backup salva il file; un backup con l'XSS di T-W1a non esegue nulla; da console
  remota (o con un backup di prova modificato a mano, se si è in debug) `Android.openUrl("https://example.com")` mostra
  "Link non consentito"; riavvio del telefono → il promemoria arriva.

---

## 5. iOS - correzioni APPROVATE (ora)

Niente compilatore locale: un commit con tutte, poi controllare la CI (`xcodebuild test` + build Release). Ogni modifica ha un test
in `QuoteAbbonamentiTests/LogicTests.swift` dove possibile.

### I-1. CSV con chiavi strane (I5) - `Logic.swift:205-207`
`let parts = k.split(separator: "|", maxSplits: 1).map(String.init)` →
`let parts = k.split(separator: "|", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)` e
`names[parts[0]]` → `names[parts.first ?? ""]`.
Test:
```swift
func testCsvWithOddKeys() {
    var d = AppData()
    d.payments = ["2025-01": ["": Payment(on: isoString(D(2025, 0, 5)), amount: 1), "x": Payment(on: "", amount: 2)]]
    XCTAssertEqual(d.paymentsCSV().components(separatedBy: "\r\n").count, 3)
}
```

### I-2. Numeri fuori intervallo nei backup (I4) - `Model.swift`
1. Nell'`extension KeyedDecodingContainer` aggiungere:
   ```swift
   /// Intero dentro l'intervallo, altrimenti quello predefinito (come sanitize() della versione web).
   func vi(_ key: Key, _ def: Int, _ r: ClosedRange<Int>) -> Int { let x: Int = v(key, def); return r.contains(x) ? x : def }
   ```
2. `Sub.init(from:)`: `cycle = c.v(.cycle, 1)` → `let cy: Int = c.v(.cycle, 1); cycle = [1, 3, 6, 12].contains(cy) ? cy : 1`;
   `renewal = c.vi(.renewal, 1, 1...12)`; `billingDay = c.vi(.billingDay, 0, 0...31)`; `alertDays = c.vi(.alertDays, 3, 0...365)`;
   `notice = c.vi(.notice, 0, 0...365)`.
3. `Reminder.init(from:)`: `day = c.vi(.day, 1, 0...31); h = c.vi(.h, 9, 0...23); m = c.vi(.m, 0, 0...59)`;
   `onceY = c.vi(.onceY, Date().y, 1970...2200); onceM = c.vi(.onceM, Date().mo, 0...11)`; `endCount = c.vi(.endCount, 12, 1...120)`.
4. `Settings.init(from:)`: `fu = c.v(.fu, 5)` → `let f: Int = c.v(.fu, 5); fu = [0, 3, 5, 7, 14].contains(f) ? f : 5`;
   `lockDelay = c.vi(.lockDelay, 0, 0...3600)`.
Tutti i valori che le app scrivono sono dentro questi intervalli (verificato: web e iOS usano gli stessi elenchi).
Test:
```swift
func testDecodeOutOfRangeNumbers() throws {
    let json = #"{"v":1,"subs":[{"id":"s","name":"N","cycle":9223372036854775807,"renewal":-9223372036854775808}],"reminders":[{"rep":"una","onceY":9223372036854775807,"onceM":99,"day":1000}],"settings":{"fu":9223372036854775807}}"#
    let d = try JSONDecoder().decode(AppData.self, from: Data(json.utf8))
    XCTAssertEqual(d.subs[0].cycle, 1); XCTAssertEqual(d.subs[0].renewal, 1)
    XCTAssertEqual(d.reminders[0].onceY, Date().y); XCTAssertEqual(d.reminders[0].onceM, Date().mo); XCTAssertEqual(d.reminders[0].day, 1)
    XCTAssertEqual(d.settings.fu, 5)
    _ = sequence(d.reminders[0]); _ = d.paymentsCSV()
}
```

### I-3. Numero di telefono (I11) - `Util.swift:72-78` e `MonthView.swift:176`
```swift
/// Numero in formato internazionale per WhatsApp/SMS (svizzero se inizia con 0). Stessa regola della versione web.
func intlDigits(_ phone: String) -> String {
    let t = phone.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "(0)", with: "")
    let d = String(t.unicodeScalars.filter { $0.value >= 48 && $0.value <= 57 }.map(Character.init))
    let r: String
    if t.hasPrefix("+") { r = d }
    else if d.hasPrefix("00") { r = String(d.dropFirst(2)) }
    else if d.hasPrefix("0") { r = "41" + d.dropFirst() }
    else { r = d.count >= 11 ? d : "" }
    return r.count >= 8 ? r : ""
}
```
`MonthView.swift:176`: `"sms:\(phone.isEmpty ? "" : "+" + intlDigits(phone))&body=…"` →
`"sms:\(intlDigits(phone).isEmpty ? "" : "+" + intlDigits(phone))&body=…"`.
Test: in `testPhoneNumbers` aggiungere
`XCTAssertEqual(["+41 (0)79 123 45 67", "791234567", "0", "+39 333 1234567"].map(intlDigits), ["41791234567", "", "", "393331234567"])`
(il test esistente deve restare verde).

### I-4. Rinomina di una persona (W4 su iOS)
1. `Logic.swift`, dentro `extension AppData` (riga 116), aggiungere:
   ```swift
   /// Persona rinominata in un abbonamento: i pagamenti dei mesi in cui vale il nuovo nome e il numero la seguono (come sul web).
   mutating func followRename(_ sub: Sub, from ok: String, to nk: String) {
       for mk in Array(payments.keys) {
           let mem = Set(terms(sub, mk).members.map { personKey($0.name) })
           guard mem.contains(nk), !mem.contains(ok) else { continue }
           let a = "\(sub.id)|\(ok)", b = "\(sub.id)|\(nk)"
           if let p = payments[mk]?[a], payments[mk]?[b] == nil { payments[mk]?[b] = p; payments[mk]?[a] = nil }
       }
       if let ph = contacts[ok], contacts[nk] == nil { contacts[nk] = ph }
   }
   ```
2. `SubEditor.swift`: nuovo stato `@State private var origKeys: [String]`; nell'`init` dopo `_d = State(initialValue: draft)`:
   `_origKeys = State(initialValue: draft.members.map { sub == nil ? "" : personKey($0.name) })`.
   Riga 156 (rimuovi persona): `d.members.remove(at: i)` → `d.members.remove(at: i); if i < origKeys.count { origKeys.remove(at: i) }`.
   Riga 159 (aggiungi persona): `d.members.append(Member(name: "", share: 0))` → aggiungere `; origKeys.append("")`.
3. In `save()`, dentro `if let o = original, let cur {`, DOPO `if let i = data.subs.firstIndex(…) { data.subs[i] = out }`:
   ```swift
   let oldKeys = Set(cur.members.map { personKey($0.name) }), newKeys = Set(members.map { personKey($0.name) })
   for (m, ok) in zip(d.members, origKeys) {
       let nk = personKey(m.name)
       if !ok.isEmpty, !nk.isEmpty, nk != ok, !oldKeys.contains(nk), !newKeys.contains(ok) { data.followRename(out, from: ok, to: nk) }
   }
   ```
Test:
```swift
func testRenameFollowsPayments() {
    var d = AppData()
    var s = Sub(id: "n", name: "Netflix"); s.total = 20; s.members = [Member(name: "Marco R.", share: 10)]
    s.history = [PriceChange(from: "0000-01", total: 20, members: [Member(name: "Marco", share: 10)]),
                 PriceChange(from: "2025-03", total: 20, members: [Member(name: "Marco R.", share: 10)])]
    d.subs = [s]; d.contacts = ["marco": "+41791234567"]
    d.payments = ["2025-02": ["n|marco": Payment(on: "2025-02-03T09:00:00.000Z", amount: 10)],
                  "2025-04": ["n|marco": Payment(on: "2025-04-03T09:00:00.000Z", amount: 10)]]
    d.followRename(s, from: "marco", to: "marco r.")
    XCTAssertNotNil(d.payments["2025-02"]?["n|marco"])
    XCTAssertNotNil(d.payments["2025-04"]?["n|marco r."]); XCTAssertNil(d.payments["2025-04"]?["n|marco"])
    XCTAssertEqual(d.contacts["marco r."], "+41791234567")
}
```

### I-5. Fogli sotto il blocco e nell'anteprima; VoiceOver (I1, I2)
1. `Store.swift`, dopo `var openNewSub = false`:
   ```swift
   /// Copertura dei dati quando l'app non è attiva (anche dentro i fogli aperti).
   var privacy = false
   /// Aumenta ogni volta che compare il blocco: le viste chiudono i fogli aperti.
   var lockEpoch = 0
   ```
2. `App.swift`: togliere `@State private var privacy = false` (righe 29-30); riga 56 `if privacy && …` → `if store.privacy && …`;
   riga 84 `privacy = true` → `store.privacy = true`; riga 86 diventa
   `if p == .active { lock.cameBack(store); if lock.visible { store.lockEpoch += 1 }; store.privacy = false }`.
   Dopo la `}` che chiude `VStack(spacing: 0) { … TabBar() }` (riga 48) aggiungere
   `.accessibilityHidden(lock.visible || store.privacy)`.
   Riga 57: `LockScreen(lock: lock).transition(.opacity).zIndex(10)` → aggiungere `.accessibilityAddTraits(.isModal)` prima di `.transition`.
3. In `App.swift`, dopo `struct PrivacyCover`:
   ```swift
   /// Dentro i fogli: copre i dati come la schermata principale quando l'app non è attiva.
   struct PrivacyCovered: ViewModifier {
       @Environment(AppStore.self) private var store
       func body(content: Content) -> some View {
           content.overlay { if store.privacy { PrivacyCover().ignoresSafeArea() } }.accessibilityHidden(store.privacy)
       }
   }
   extension View { func privacyCovered() -> some View { modifier(PrivacyCovered()) } }
   ```
4. Applicare `.privacyCovered()` subito dopo il costruttore della vista in TUTTI i fogli, prima di `.environment(store)`:
   `SubsView.swift:25,26`, `MonthView.swift:50`, `RemindersView.swift:119,120`, `SettingsView.swift:72` (`SetPinSheet(…)`) e `:75`
   (`VerifyPinSheet(…)`). Esempio: `SubEditor(sub: s).privacyCovered().environment(store).environment(\.pal, pal)`.
5. Chiudere i fogli quando il blocco ricompare (le modifiche non salvate si perdono: voluto):
   - `SubsView`, dopo il secondo `.sheet`: `.onChange(of: store.lockEpoch) { _, _ in editing = nil; newSub = false }`
   - `MonthView`, dopo `.sheet` (riga 50): `.onChange(of: store.lockEpoch) { _, _ in newSub = false }`
   - `RemindersView`, dopo riga 120: `.onChange(of: store.lockEpoch) { _, _ in editing = nil; newOne = false }`
   - `SettingsView`, dopo riga 76: `.onChange(of: store.lockEpoch) { _, _ in setPin = nil; verifyPin = nil; importing = false; exporting = false; pendingImport = nil }`

Test I-5 (su iPhone, dopo l'installazione; non automatizzabile in CI): blocco "Codice", "Subito".
(a) Apri "Modifica abbonamento", scorri al selettore delle app: l'anteprima mostra il logo, non i dati.
(b) Con il foglio aperto, vai alla Home e torna: compare il blocco, il foglio non c'è più; dopo lo sblocco l'app funziona.
(c) Stesso con Impostazioni › Importa backup (selettore file aperto) e con il foglio "Codice".
(d) VoiceOver attivo, blocco visibile: scorrendo si leggono solo gli elementi del blocco.
(e) Regressione: Face ID nel foglio "Conferma" (VerifyPinSheet) NON chiude il foglio e NON fa ricomparire il blocco; con blocco
"1 min", uscita di 10 s → nessun blocco, il foglio resta aperto.

### I-6. `-demo` solo nelle build di prova (I7)
`App.swift:66-80`: racchiudere da `let args = ProcessInfo.processInfo.arguments` fino alla `}` che chiude `if args.contains("-demo") { … return }`
tra `#if DEBUG` e `#endif` (resta fuori `lock.start(store)`). In `project.yml`, sotto `settings:` aggiungere
```yaml
  configs:
    Debug:
      SWIFT_ACTIVE_COMPILATION_CONDITIONS: DEBUG
```
Test: CI verde; la release "iphone-foto" contiene ancora le foto con i dati di esempio (build Debug); l'IPA (Release) avviato con
`-demo` non cambia `lockMode`.

---

## 5-bis. Repository e chiave di firma

### R-1. `.gitignore` (nuovo file nella radice) - APPROVATO
```
android/progetto/keystore/
android/progetto/build/
android/progetto/assets/
*.jks
*.keystore
```
Oggi non esiste un `.gitignore`: un `git add -A` lanciato in `android/progetto` con la chiave presente la pubblicherebbe.
Test: `touch android/progetto/keystore/prova.jks && git status --porcelain` non la mostra.

### R-2. Password della chiave finita nella storia pubblica - APPROVATO (solo azioni locali)
Fatti verificati: la password era nel commit `28a7645` (`android/progetto/LEGGIMI.md`), tolta in `9f7720c`; nessun file `.jks`/keystore
in nessun commit (`git log --all --name-only`). La password da sola non serve a nulla senza il file della chiave.
- NON riscrivere la storia git (force push): il repository è pubblico, la password può essere già copiata; si rischiano danni
  ai cloni senza beneficio.
- NON cambiare chiave: un APK firmato con un'altra chiave non si installa sopra quello esistente (l'utente dovrebbe disinstallare
  e perderebbe i dati; la rotazione v3 non vale sui telefoni prima di Android 9, e minSdk è 23).
- FARE, sul computer che ha la chiave: cambiare la password del keystore lasciando la chiave identica:
  `keytool -storepasswd -keystore android/progetto/keystore/quote-abbonamenti.jks`
  (se `keytool -list -v` indica tipo `JKS`, anche `keytool -keypasswd -alias quote -keystore …` con la stessa nuova password; per
  `PKCS12` basta `-storepasswd`). Tenere 2 copie della `.jks` fuori dal repository (es. chiavetta + gestore password con la password).
- Test: firmare con la nuova password (`VERSION_CODE=30 KS_PASS=<nuova> ./build.sh`) e verificare con
  `apksigner verify --print-certs` che il digest SHA-256 del certificato sia ancora `adf2669e…a3e6`.

---

## 5-ter. Test di compatibilità del backup (obbligatorio a fine lotti)
T-COMPAT: (1) dati di esempio sul web aggiornato + un contatto + un promemoria "una volta" → Esporta backup. (2) Importarlo
nell'app iPhone aggiornata e nell'APK aggiornato: stessi abbonamenti, pagamenti, contatti, promemoria (conteggi dell'anteprima
uguali). (3) Esportare da iPhone e importare sul web: nessun valore cambiato da `sanitize()` (confrontare `JSON.stringify` di
`subs`/`payments`/`contacts`/`reminders` prima e dopo l'import, a parte `exportedAt`). (4) Il PIN impostato prima
dell'aggiornamento sblocca ancora su web, Android e iPhone (nessuna di queste correzioni tocca `hashPin`).

---

## 6. RINVIATE (dopo, con condizioni)

1. **CSP (W2)** - conviene, ma come seconda fase. NON usare l'hash dello script inline: lo script cambia spesso e un hash
   dimenticato dà una pagina bianca su web e APK. Modo mantenibile, già provato dall'advisor (Chromium, http e `file://`: app
   funzionante, video, WhatsApp, import via callback, XSS bloccato, 0 violazioni nell'uso normale):
   - spostare il contenuto di `<script>` (righe 399-2139) così com'è in `app.js` nella radice; al suo posto
     `<script src="app.js"></script>` (stessa posizione, in fondo al `body`);
   - nel `<head>`, subito dopo `<meta charset="utf-8">`:
     `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">`
     (`'unsafe-inline'` sugli stili serve per gli attributi `style=` generati; non permette script);
   - `sw.js`: aggiungere `"./app.js"` a `FILES` e aumentare `VERSION`;
   - `build.sh`: copiare anche `../../app.js` in `assets/www/`;
   - iOS nativo non è toccato; `video/studio.html` continua a funzionare.
   Condizioni: lotti 1-2 in uso senza problemi; prova sull'emulatore con API 24 e 28 (aggiungerle alla matrice di
   `android-test.yml`) oltre a 34/35, perché `'self'` con `file://` su WebView vecchie non è garantito. Se una WebView vecchia
   fallisce, `build.sh` toglie la riga CSP dalla copia per l'APK (`sed -i '/Content-Security-Policy/d' assets/www/index.html`):
   sull'APK resta la protezione di W-1 e A-1.
2. **Hash del PIN più forte (W9, A8, I3)** - beneficio piccolo con 4 cifre; se lo si fa, progetto obbligato:
   formato `"p2$" + hex(PBKDF2-HMAC-SHA256(pin, salt, 310000, 32 byte))` in `pinHash`, stesso `pinSalt`. Verifica: se `pinHash`
   inizia con `p2$` usare PBKDF2, altrimenti il vecchio `hashPin`; al primo sblocco riuscito con il vecchio formato ricalcolare in
   `p2$` e salvare (migrazione trasparente). Web: `crypto.subtle` è asincrono, quindi `pinPad`/`checkPin` vanno resi asincroni
   (oggi `onPin` deve rispondere subito `true`/messaggio): è la parte rischiosa. iOS: `CCKeyDerivationPBKDF` (CommonCrypto). Il
   backup non contiene `pinHash`, quindi nessun problema di compatibilità tra piattaforme. Test: PIN vecchio sblocca e diventa
   `p2$…`; PIN sbagliato conta i tentativi come prima; secondo sblocco col nuovo formato.
3. **Attesa dei tentativi su orologio monotono (I3, A-W8)** - iOS: `ProcessInfo.systemUptime` + stamp del riavvio; Android: un metodo
   `Bridge.elapsedRealtime()` usato da `showPinOnLock` quando `A` esiste. Web: non possibile.
4. **Pubblicazione su Pages (agenti/, .claude/, video/studio.html)** - il repository è pubblico, quindi toglierli da Pages non
   nasconde nulla; l'unico effetto utile è non servire `studio.html` (incornicia l'app vera sullo stesso origin). Quando conviene:
   workflow `pages.yml` (Settings › Pages › Source: GitHub Actions) che copia in `_site/` solo `index.html`, `sw.js`,
   `manifest.webmanifest`, `icons/`, `tutorial.mp4`, `.nojekyll`, `android/QuoteAbbonamenti.apk` (per non rompere eventuali link)
   e pubblica con `actions/upload-pages-artifact` + `actions/deploy-pages`. Test: `https://…/quote-abbonamenti-web/agenti/LEGGIMI.md`
   dà 404, l'app e l'APK si scaricano.
5. **`save()` che segnala lo spazio esaurito (W13)** e limite di 5 MB all'import web; limite di 5.000.000 caratteri e
   `catch (Throwable)` nella lettura file Android (A9, chiamando `onFileOpened('')`); limite 10 MB e deduplica `id` su iOS (I10).
6. **Android**: `takePending` con conferma (`ackPending`), snooze riprogrammati al riavvio, id notifica univoco (A14).
7. **iOS**: `BEGIN IMMEDIATE` controllato in `Database.save` (I13); snooze `qa-snooze-*` rimossi dopo "pagato" (I12); workflow con
   `permissions: contents: read` + job di release separato, `concurrency`, release aggiornata con `upload --clobber` invece di
   delete/create, SHA-256 dell'IPA nelle note (I14); `UIPasteboard` con `.localOnly` e scadenza (I15).

---

## 7. RESPINTE (con motivo)

| Proposta | Motivo |
|---|---|
| `android:allowBackup="false"` (A4) | Il backup Google (cifrato col blocco schermo da Android 9) e il trasferimento tra telefoni sono l'unica rete di sicurezza per chi non esporta mai il file; i dati sono nomi e importi. Toglierlo crea più perdite di dati di quante fughe eviti. |
| `BootReceiver exported="false"` (A6) | Beneficio nullo dopo A-3; rischio di promemoria persi dopo il riavvio su alcuni produttori. |
| `setVisibility`/`setPublicVersion` (A7), segnaposto anteprime iOS (I6) | Già privato per impostazione di sistema (Android `VISIBILITY_PRIVATE` predefinito; iOS "Se sbloccato"). Cambierebbe solo il testo segnaposto. |
| Limiti/validazione su `saveData`/`scheduleAll` nel Bridge, token (A3) | Il JS fidato è l'unico chiamante; chiuso W1+A-1 non c'è JS non fidato. |
| Keychain per contatore/stato del blocco (I8), classe di protezione file ed esclusione dal backup iCloud (I9) | Con Sideloadly il gruppo Keychain può cambiare a ogni firma; il predefinito iOS è adeguato; il backup iCloud protegge i dati dell'utente. |
| Azioni "ha pagato" solo dopo il codice dell'app (I12) | Serve già il telefono sbloccato; cambierebbe l'esperienza delle notifiche. |
| `try/catch` in `render()` con schermata "Reimposta" (W5) | Cambia il design; la causa (dati malformati) è chiusa da W-1. |
| `window.open(…, "noopener")`, `id` nel manifest, `maximum-scale` (W18) | Rischio nullo (`wa.me` fidato; l'`id` predefinito è già `start_url`); il viewport è una scelta di design. |
| Contatore PIN su orologio monotono sul web (W8) | Non esiste un orologio monotono persistente nel browser. |
| Rimuovere `LSApplicationQueriesSchemes`, set ASCII per la codifica URL (I15) | Nessun effetto pratico (iOS 17 codifica da sé). |
| Fissare le action GitHub allo SHA (I14.2) | Facoltativo; nessun segreto oltre al `GITHUB_TOKEN` del repository. |
| Riscrivere la storia git / cambiare la chiave Android (R-2) | Vedi R-2: inutile e dannoso. |
