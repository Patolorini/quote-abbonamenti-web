# Dubbi della traduzione spagnola (es)

Formato: chiave → scelta → motivo.

1. `La tua parte è zero: paghi tutto con gli altri.` → "Tu parte es cero: pagas todo con los demás." → traduzione letterale; l'italiano è ambiguo (legenda del grafico quando la tua fetta è 0): forse voleva dire "gli altri pagano tutto". Un revisore italiano dovrebbe confermare il senso. RISOLTO: il senso è "la tua quota è zero, pagano tutto gli altri" → ora "Tu parte es cero: los demás pagan todo."
2. `Numero di {0}` → "Número de {0}" → è l'aria-label del campo telefono di una persona (index.html riga 2275), quindi "numero di telefono di {nome}", non "quantità di": il glossario §2 dice "Cantidad de" solo per "Numero di avvisi" (tradotto "Cantidad de avisos").
3. `{0} si rinnova {1}`, `Un abbonamento si rinnova {0}`, `Una prova gratuita finisce {0}` → "se renueva el {1}", "se renueva el {0}", "termina el {0}" → il glossario scrive "se renueva {1}" senza articolo, ma {1} è una data breve ("jue 19 nov") e in spagnolo serve "el"; coerente con "Pagado el {0}" e "La prueba termina el {0}". RISOLTO (rilettura): confermato "el" davanti alle date; allineata anche "prueba hasta el {0}" (badge, {0} = "19 nov").
4. `Cade nel fine settimana: arriva <b>{0}</b>.` → "Cae en fin de semana: llega el <b>{0}</b>." → "el" aggiunto fuori dal tag perché {0} è una data breve.
5. `Da quando lo dividete` → "Desde cuándo se divide" → l'italiano è alla 2ª persona plurale; evitato vosotros/ustedes con una forma impersonale (neutro).
6. `Con chi lo dividi` / `Con chi lo dividi (quota {0})` → "Compartido con" / "Compartido con (parte {0})" → da glossario ("Split with"); "dividir" resta nel pulsante "Dividir a partes iguales".
7. `{0} mese arretrato · {1}` / `{0} mesi arretrati · {1}` → "{0} mes pasado · {1}" / "{0} meses pasados · {1}" → glossario §2: "arretrato" = "passato" ("past months"); la tabella dice "meses anteriores" ma §3.3 usa "meses pasados": scelto "pasados" per coerenza con "{0} meses pasados sin pagar".
8. `in media {0} giorni dopo` → "en promedio {0} días después" → "en promedio" è comprensibile ovunque; "de media" suona spagnolo di Spagna.
9. `Nessuna quota` → "Ninguna parte" → titolo di ripiego di una notifica senza quote; "parte" da glossario, suona un po' secco ma resta coerente.
10. `Nessun sollecito: ricevi solo il promemoria.` → "Sin seguimiento: solo recibes el recordatorio." → "seguimiento" è il termine fissato per "sollecito" (glossario §5.3); nei pulsanti "Apri l'app per mandare un sollecito" → "mandar un seguimiento": un po' astratto ma fisso. RISOLTO in parte: dove il glossario dà il verbo ("mandare un sollecito") ora è "reclamar el pago" ("Abre la app para reclamar el pago.", "Toca para reclamar el pago."); il sostantivo "seguimiento" resta fisso ("Seguimiento automático", "Sin seguimiento").
11. `{0} attivata` / `{0} attivato` → "{0} activada" / "{0} activado" → il genere segue il codice (Huella f. / Face ID m.); "Touch ID" dovrebbe prendere il maschile.
12. `Es. numero di telefono, IBAN o link di pagamento` → "p. ej. número de teléfono, IBAN o enlace de pago" → minuscolo come nel glossario; l'italiano ha "Es." maiuscolo (placeholder).
13. `Mattina 08:00` / `Sera 18:30` → "Mañana 08:00" / "Tarde 18:30" → da glossario; "Mañana" qui è la mattina, vicino al chip non c'è ambiguità con "domani" (= "mañana" anch'esso, minuscolo).
14. `{0}: colori, … "Riduci movimento".` → «Reducir movimiento» → virgolette «…» come da glossario §1; il nome reale dell'impostazione di iOS/Android in spagnolo è "Reducir movimiento".
15. `Troppo facile: scegline un altro.` → "Demasiado fácil: elige otro." → riferito a un codice (masc.), ok.
16. `Il mese scorso è già stato pagato` → "El mes pasado ya está pagado" → ma `Il prossimo mese` → "Mes próximo" (glossario) senza articolo, è un'etichetta.
17. `Con più promemoria vale il primo del mese.` → "Con varios recordatorios cuenta el que llega antes cada mes." → "el primero del mes" in spagnolo si legge come "il giorno 1"; il senso è "il primo promemoria del mese" (cfr. "il giorno del primo promemoria del mese").
18. `Rinnovo abbonamenti` → "Renovaciones de suscripciones" → titolo di una notifica che elenca più rinnovi: plurale come da glossario ("Subscription renewals").
19. `Richiedi` → "Pedir" → fissato dal glossario (riga con "Inmediato / 1 min / 5 min"); un po' secco, "Pedir código" sarebbe più chiaro ma richiede di cambiare la chiave o il glossario.
20. Tempi verbali: passato semplice nei messaggi (`ya pasó`, `No se pudo leer…`, `no pude conservar…`, `conservé…`) invece del pretérito perfecto di Spagna: più neutro tra Spagna e America Latina.
21. `Nessuna quota` → "Ninguna parte" → titolo di ripiego; "Sin partes" sarebbe un'alternativa, lasciato "Ninguna parte" per coerenza col glossario.
