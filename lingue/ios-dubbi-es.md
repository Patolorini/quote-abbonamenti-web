# Dubbi della traduzione iPhone spagnola (es)

Formato: chiave → scelta → motivo.

1. `14 g` / `3 g` / `5 g` / `7 g` → "14 d" / "3 d" / "5 d" / "7 d" → tabella 2.1 del glossario (es "No / {0} d"); quindi non sono "uguali" all'italiano.
2. `Mese;Persona;Abbonamento;Importo CHF;Pagato il` → "Mes;Persona;Suscripción;Importe CHF;Pagado el" → intestazione del CSV esportato: tradotta con separatore ";" invariato. Se il file deve restare identico tra lingue (per importazioni automatiche in Excel) va lasciata in italiano: da decidere.
3. `tua {0}` → "tu parte {0}" → coerente con il web ("tua {0} · {1}" → "tu parte {0} · {1}"); "quota" = "parte" da glossario, "cuota" riservata a "rata".
4. `I mesi passati restano da pagare: in Questo mese li trovi tra gli arretrati.` → "...los encuentras entre los meses pasados." → "arretrato" = "pasado" da glossario (§2: [2→1]); "atrasados" sarebbe più naturale ma non è nel glossario.
5. `Tema {0}` → "Tema {0}" → resta uguale all'italiano (accessibilityLabel del colore di tema); messa in `ios-uguali-es.json` ma presente anche in `ios-es.json`.
6. `All'apertura l'app chiede {0} (o il codice del telefono)…` / `Usa il codice del telefono` → "el código del teléfono" → richiesto "código" per iPhone; il web usa "PIN del teléfono", ma sull'iPhone il nome ufficiale Apple è "código".
7. `Attiva le notifiche nelle Impostazioni di iPhone` → "…en Ajustes de iPhone" → nome Apple "Ajustes"; è un link, la frase resta breve.
8. `Backup del {0}: … Tutti i dati attuali verranno sostituiti.` → "Se reemplazarán todos los datos actuales." → futuro impersonale; il web usa "reemplazar" per "Sostituisci".
9. `pagato il {0}` → "pagado el {0}" → "el" davanti a data breve, come nel web ("Pagado el {0}").
10. Chiavi duplicate nell'elenco ("giorni", "giorno", "Tocca due volte per segnare come pagato") → una sola voce nel JSON (le chiavi di un oggetto sono uniche): 64 righe dell'elenco = 59 chiavi uniche.
11. `Conferma per cambiare l'accesso` / `Sblocca Remabo` → "Confirma para cambiar el acceso" / "Desbloquear Remabo" → motivi mostrati dal sistema nella finestra Face ID/Touch ID: infinito/imperativo senza punto, come il web ("Desbloquear con {0}").
12. `1 minuto` → "1 minuto" → identico all'italiano (stessa parola in spagnolo); in `ios-uguali-es.json` insieme a `Tema {0}`.
