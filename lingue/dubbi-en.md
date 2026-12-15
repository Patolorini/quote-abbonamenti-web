# Dubbi en

Formato: chiave → scelta → motivo.

1. `La tua parte è zero: paghi tutto con gli altri.` → "Your share is zero: you pay everything with the others." → Traduzione letterale: il senso italiano è ambiguo (legenda del grafico quando la tua fetta è 0). Il revisore verifichi cosa voleva dire (forse "gli altri pagano tutto"). RISOLTO: "Your share is zero: everyone else pays it all." (decisione del controller: la tua quota è zero, pagano tutto gli altri).
2. `Dal giorno` → "Start date" → Etichetta della riga data sotto "Da quando lo dividete" ("Split since"); non è nel glossario.
3. `Da quando vale il cambio` → "When the change applies" e `Vale da` → "Valid from" → Titolo di sezione e riga etichetta del cambio prezzo; non nel glossario, due formulazioni diverse per non ripetersi.
4. `A {0} il {1} è <b>{2}</b>.` → "In {0}, day {1} is a <b>{2}</b>." → Il glossario dà "{1} is a" ma {1} è un numero nudo: ho aggiunto "day" (regola "Day 5"). RISOLTO: confermato.
5. `A {0} l'ultimo giorno è il <b>{1}</b> ({2}).` → "In {0} the last day is day <b>{1}</b> ({2})." → Stesso motivo (il glossario non lo riporta per en). RISOLTO: aggiunta la virgola dopo "In {0}" → "In {0}, the last day is day <b>{1}</b> ({2})."
6. `Abbonamento aggiunto dal {0}` → "Subscription added from {0}" → {0} è una data di inizio nel passato; forma più corta possibile.
7. `Attivo: {0}` / `Attivo: {0} ({1})` → "Active: {0}" → aria-label di un interruttore (on/off): scelto "Active" invece di "On".
8. `Fine del promemoria` → "Reminder end" → Titolo di sezione (3 vie Never / After N times / On a date); non nel glossario. RISOLTO: "When the reminder ends" ("Reminder end" suonava come un'etichetta troncata).
9. `scaduto il {0} · {1} g di ritardo` → "due {0} · {1} d late" → {0} è la data di scadenza (giorno e mese), non "scaduto il".
10. `Es. numero di telefono, IBAN o link di pagamento` → "e.g. phone number, IBAN or payment link" → Seguito il glossario (minuscolo), anche se è un placeholder che inizia la riga.
11. `{0}: colori, sfondo animato e icone degli abbonamenti in tema. … "Riduci movimento"` → "… “Reduce motion” …" → Nome della voce di sistema: iOS "Reduce Motion", Android "Remove animations"; usato "Reduce motion" con virgolette en.
12. `Codice` (voce di menu) e `Codice d'accesso` → "Passcode" entrambe; `Entra` → "Enter"; `Nessuno` → "None" (preavviso e blocco).
13. `Avvisami prima del rinnovo` / `…della fine` → "Alert me before renewal" / "Alert me before it ends" → "alert" = avviso (glossario).
14. `Ti avviso {0}.` e `La prova finisce {0}. Ti avviso {1}…` → "I'll let you know on {0}/{1}" → Come glossario §3.2 (data completa).
15. `Con più promemoria vale il primo del mese.` → "With several reminders, the first one of the month counts." → "il primo" = il primo promemoria del mese (coerente con "il giorno del primo promemoria del mese"), non il giorno 1; la traduzione precedente ("the first of the month") era ambigua. Il controller verifichi in app.
16. `In questo mese non c'è niente da chiedere.` → "There's nothing to collect this month." → Corpo dell'anteprima di notifica quando non c'è nessuna quota; "collect" è il termine del glossario per "incassare".
17. `in media {0} giorni dopo` → lasciato "on average {0} days after" (glossario) → Badge nelle statistiche: sottinteso "dopo la scadenza"; "{0} days late on average" sarebbe più naturale ma il glossario lo fissa così.
18. Date senza preposizione: `La prova finisce {0}` (titolo di notifica, {0} = "Thu 19 Nov") resta senza "on", mentre con la data completa ("Thursday 19 November 2026") ho messo "on" (`Arriva solo {0}`, `La prova finisce {0}. Ti avviso {1}…`) → Le date en sono "Thu 19 Nov" / "Thursday 19 November 2026" (giorno prima del mese, scelta dell'app, tabella CAL): gli ordinali e il formato americano non dipendono dalla traduzione.
19. `Richiedi` → "Require" e `Subito` → "Instant" → Come da glossario (riga con "Instant / 1 min / 5 min"); "Immediately" sarebbe l'espressione iOS ma è più lunga.
