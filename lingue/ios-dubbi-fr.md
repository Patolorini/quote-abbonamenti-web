# Dubbi iOS fr (chiave -> scelta -> motivo)

- "mese arretrato" / "mesi arretrati" -> "mois passé" / "mois passés" -> stessa scelta del web ("{0} mois passé · {1}") e glossario §2 (arretrato = passato); un po' meno chiaro di "en retard", ma coerente.
- "{0} di {1}{2}, {3}, da pagare, {4} giorni di ritardo" -> "{0} en {1}{2}, {3}, à payer, {4} jours de retard" -> glossario: mai "de" davanti a un mese (elisione d'avril/d'août). Il codice usa sempre "giorni" al plurale: con 1 giorno VoiceOver leggerebbe "1 jours" (da sistemare nel codice con una chiave singolare).
- "Backup del {0}: {1} abbonamenti, {2} pagamenti e {3} promemoria…" -> plurale fisso ("{1} abonnements, {2} paiements, {3} rappels") -> nel codice non esistono chiavi singolari; con 1 si leggerebbe "1 abonnements". {0} è una data lunga con giorno della settimana, quindi "du jeudi 19 novembre…".
- "Mese;Persona;Abbonamento;Importo CHF;Pagato il" -> "Mois;Personne;Abonnement;Montant CHF;Payé le" -> intestazione del CSV (non localizzabile nel codice, anche sul web non passa da T()): tradotta per completezza; se resta italiana nel file esportato, ignorare. Stesso numero di ";" (4).
- "Attiva le notifiche nelle Impostazioni di iPhone" -> "Activer les notifications dans les Réglages de l'iPhone" -> infinito come "Activer les notifications" del web; "Réglages" è il nome Apple (fr-CH). Più lunga dell'italiano di poco, è una riga di link.
- "Sblocca Remabo" (motivo del prompt Face ID) -> "Déverrouiller Remabo" -> infinito come i titoli di sistema Apple; il web "Sblocco di Remabo" è un sostantivo, qui serve il verbo.
- "Usa il codice del telefono" (bottone alternativo di Face ID) -> "Utiliser le code du téléphone" -> glossario: "code" per il codice dell'iPhone (non NIP: il NIP del glossario è per il PIN del telefono nel testo web; qui Apple mostra "code").
- "tua {0}" -> "ta part {0}" -> glossario ("ta part {0} · {1}"); "rinnovo {0}" -> "renouvellement {0}" come "rinnovo {0} · {1}" del web.
- "Tocca due volte…" (accessibilityHint) -> "Appuie deux fois…" -> glossario/web usano "Appuie" per tocca; "non pagato" reso con "impayé" (glossario).
- "I mesi passati restano da pagare: in Questo mese li trovi tra gli arretrati." -> "…tu les trouves parmi les mois passés." -> "Ce mois" è il nome del tab; "arretrati" ripreso come "mois passés".
- "schermata d'entrata" -> "écran d'entrée" -> evitato "écran d'accueil" (ambiguo con la Home di iPhone).

## Revisione madrelingua (fr)

- RISOLTO: CSV "Mese;Persona;Abbonamento;Importo CHF;Pagato il" -> per decisione del coordinatore l'intestazione resta in italiano nell'export, in tutte le lingue (come sul web): la chiave resta in ios-fr.json com'era ("Mois;Personne;…") ma NON verrà usata dal codice.
- RISOLTO: "Usa il codice del telefono" -> "Utiliser le code de l'iPhone" (termine Apple: in francese il codice di sblocco si chiama "code", "code de l'iPhone"; "NIP" del glossario resta per il PIN nei testi web). Stesso termine in "…(ou le code de l'iPhone)" nella nota del blocco con Face ID/Touch ID.
- RISOLTO: "Conferma per cambiare l'accesso" -> "Confirmer pour changer l'accès": infinito come "Déverrouiller Remabo" (entrambi sono il motivo mostrato nel pannello Face ID; l'infinito è la forma neutra dei testi di sistema Apple e dei pulsanti del glossario).
- RISOLTO: "{0} di {1}{2}, {3}, da pagare, {4} giorni di ritardo" -> "{0} en {1}{2}, {3}, à payer, retard en jours : {4}": con "{4} jours de retard" VoiceOver leggerebbe "1 jours"; la forma con i due punti è corretta per ogni numero senza toccare il codice.
- RISOLTO: "I mesi passati restano da pagare…" -> "tu les retrouves avec les impayés" (evitata la ripetizione "mois passés … mois passés").
- RISOLTO: "schermata d'entrata" -> "écran de bienvenue" ("écran d'entrée" era un calco; "écran d'accueil" in francese è la Home di iPhone).
- RISOLTO: nota SQLite/backup -> "base de données SQLite de l'app" e "la même que celle de la version web et d'Android" (prima ambiguo: "sur Android").
- RISOLTO: notifiche con importi nascosti -> "elles restent visibles même quand le téléphone est verrouillé" (prima "tu peux les lire", che poteva suonare come un permesso); "réduis-les" al posto della ripetizione "réduis les parts".
- Confermato senza modifiche: "Réglages de l'iPhone" (nome Apple fr), "écran verrouillé" (glossario), "Appuie deux fois" (web), "mois passé(s)" (glossario §2), NBSP davanti a ":" e "en {mese}" nelle etichette VoiceOver e nelle note del calendario.
- APERTO: "Backup del {0}: {1} abbonamenti, {2} pagamenti e {3} promemoria" ha solo il plurale: con un solo elemento si leggerebbe "1 abonnements" (serve una chiave singolare nel codice).
