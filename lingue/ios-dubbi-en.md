# Dubbi iOS (en)

- "Tocca due volte per segnare come (non) pagato" → "Double-tap to mark as (un)paid" → è un suggerimento di VoiceOver: "double-tap" è il gesto ufficiale Apple, non "tap" come nel glossario.
- "Usa il codice del telefono" → "Use phone passcode" → titolo del pulsante di riserva di Face ID/Touch ID; "phone passcode" distingue dal "passcode" dell'app (stesso criterio in "…o il codice del telefono").
- "L'app si apre con la schermata d'entrata" → "opens on the welcome screen" → in Lock.swift è la schermata iniziale senza blocco; "welcome screen" è la resa più naturale.
- "A {0} il {1} è {2}." → "In {0}, day {1} is a {2}." → nel web c'è "{1} is a" con {1} giorno nudo; qui ho aggiunto "day" (come "Day {0}" del glossario) per leggibilità. Senza <b> perché la chiave iOS non li ha.
- "in media {0} {1} dopo" / "in ritardo di {0} {1} · {2}" / "{0} {1} prima" → "on average {0} {1} after" / "{0} {1} late · {2}" / "{0} {1} before" → {1} è la parola "day/days" (chiavi "giorno"/"giorni"), ordine invariato.
- "mese arretrato / mesi arretrati" → "past month / past months" → glossario [2→1] "mesi passati".
- "Tema {0}" → "{0} theme" → etichetta VoiceOver; {0} è il nome del tema (es. "Forest theme").
- "{0} di {1}{2}, …" → "{0} for {1}{2}, …" → "Netflix for March", "di" con il mese suona male in inglese; {2} è l'anno già preceduto da spazio.
- "Numero troppo lungo: al massimo {0} cifre" → "Number too long: {0} digits at most".
- "Mese;Persona;…" (intestazione CSV) → tradotta in inglese, separatore ";" invariato. Da verificare se l'intestazione deve restare uguale al web.
- Chiavi 3 g / 5 g / 7 g / 14 g → "3 d" ecc. (tabella 2.1 del glossario, "{0} d").
- Tutte le 5 chiavi con "1 …" singolare (1 minuto, 1 persona in ritardo, 1 mese passato non pagato) tradotte al singolare.
- Le chiavi duplicate nell'elenco (giorni, giorno, "Tocca due volte per segnare come pagato") compaiono una sola volta nel JSON (59 chiavi uniche su 64 voci).
