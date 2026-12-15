# Dubbi della traduzione iPhone spagnola (es)

Formato: chiave → scelta → motivo.

1. `14 g` / `3 g` / `5 g` / `7 g` → "14 d" / "3 d" / "5 d" / "7 d" → tabella 2.1 del glossario (es "No / {0} d"); quindi non sono "uguali" all'italiano.
2. `Mese;Persona;Abbonamento;Importo CHF;Pagato il` → "Mes;Persona;Suscripción;Importe CHF;Pagado el" → intestazione del CSV esportato. RISOLTO: per decisione del coordinatore l'intestazione resta in italiano nell'export, in tutte le lingue (come sul web): la chiave resta com'è e la traduzione non verrà usata.
3. `tua {0}` → "tu parte {0}" → coerente con il web ("tua {0} · {1}" → "tu parte {0} · {1}"); "quota" = "parte" da glossario, "cuota" riservata a "rata".
4. `I mesi passati restano da pagare: in Questo mese li trovi tra gli arretrati.` → "Los meses pasados quedan por pagar: en Este mes los encuentras como meses pasados sin pagar." → RISOLTO: "arretrato" = "pasado" da glossario (§2: [2→1]); la prima versione ripeteva "meses pasados" due volte in modo goffo, ora richiama l'etichetta reale della riga ("N meses pasados sin pagar", MonthView.swift:266).
5. `Tema {0}` → "Tema {0}" → resta uguale all'italiano (accessibilityLabel del colore di tema); messa in `ios-uguali-es.json` ma presente anche in `ios-es.json`.
6. `All'apertura l'app chiede {0} (o il codice del telefono)…` / `Usa il codice del telefono` → "el código del iPhone" / "Usar el código del iPhone" → RISOLTO: sull'iPhone il termine Apple è "código" (non "PIN", usato dal web per Android); "del iPhone" al posto di "del teléfono" perché la frase parla di questo dispositivo, come nei testi Apple. Stessa scelta per "pantalla de bloqueo del iPhone" e "con el iPhone bloqueado".
7. `Attiva le notifiche nelle Impostazioni di iPhone` → "Activa las notificaciones en los Ajustes del iPhone" → RISOLTO: nome Apple "Ajustes", con articolo per renderla grammaticale.
8. `Backup del {0}: … Tutti i dati attuali verranno sostituiti.` → "Se reemplazarán todos los datos actuales." → futuro impersonale; il web usa "reemplazar" per "Sostituisci".
9. `pagato il {0}` → "pagado el {0}" → "el" davanti a data breve, come nel web ("Pagado el {0}").
10. Chiavi duplicate nell'elenco ("giorni", "giorno", "Tocca due volte per segnare come pagato") → una sola voce nel JSON (le chiavi di un oggetto sono uniche): 64 righe dell'elenco = 59 chiavi uniche.
11. `Conferma per cambiare l'accesso` / `Sblocca Remabo` → "Confirma para cambiar el acceso" / "Desbloquear Remabo" → motivi mostrati dal sistema nella finestra Face ID/Touch ID: infinito/imperativo senza punto, come il web ("Desbloquear con {0}").
12. `1 minuto` → "1 minuto" → identico all'italiano (stessa parola in spagnolo); in `ios-uguali-es.json` insieme a `Tema {0}`.
13. RISOLTO (revisione): altre correzioni di naturalezza: "Las partes superan el precio en {0}: redúcelas para poder guardar." (evita la ripetizione "reduce las partes"); "se quedan dentro de la app" (al posto di "quedan"); `schermata d'entrata` → "pantalla de bienvenida" (è la schermata iniziale con il pulsante "Entra"; "pantalla de inicio" in iOS è la Home Screen, da evitare).
14. RISOLTO (revisione): confermate invariate, coerenti con il web: "Cargo el {0}", "Para dar de baja: antes del {2}", "En {0}, el {1} es {2}.", "fijado en", "en promedio", "mes pasado"/"meses pasados", "tu parte", "al día", "copia de seguridad", "Introduce", "Quitar", "Vídeo".
