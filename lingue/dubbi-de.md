# Dubbi de (Deutsch svizzero)

Formato: chiave → scelta → motivo.

1. "La tua parte è zero: paghi tutto con gli altri." → "Dein Anteil ist null: Du zahlst alles zusammen mit den anderen." → il senso italiano è ambiguo (legenda del grafico a torta vuoto); tradotto alla lettera, un revisore dovrebbe confermare l'intenzione. RISOLTO: reso col senso (decisione del controller) → "Dein Anteil ist null: Die anderen zahlen alles."
2. "tua {0} · {1}" / "{0} · tua {1}" → "dein {0} · {1}" / "{0} · dein {1}" → è la forma del glossario, ma "dein CHF 12.50 · Anna" suona un po' secco; alternativa "Dein Anteil {0} · {1}" (più lunga, riga singola "sub one"). RISOLTO: "dein CHF 12.50" non è tedesco corretto (manca il sostantivo) → "Dein Anteil {0} · {1}" / "{0} · dein Anteil {1}"; la riga `.sub.one` scorre in orizzontale (SCORRI_SEL), quindi la lunghezza non è un problema.
3. "Richiedi" → "Verlangen" → forma del glossario (riga "Richiedi: Subito / 1 min / 5 min"); "Code verlangen" sarebbe più naturale ma la chiave è solo la riga; alternativa "Anfordern". Confermato in revisione: resta "Verlangen" (la riga è solo "Richiedi" accanto a Sofort / 1 Min. / 5 Min.; "Entsperren verlangen" sarebbe troppo largo per la riga); da rivedere sullo schermo.
4. "1 min" / "5 min" → "1 Min." / "5 Min." → glossario dice "Min." nel testo e "1 min" ammesso nei pulsanti a 3 vie se serve spazio; scelto "Min." (lo stesso per entrambe le chiavi, usate nei pulsanti del blocco).
5. "scaduto il {0} · {1} g di ritardo" → "fällig am {0} · {1} T überfällig" → "scaduto" reso con "fällig" (Fälligkeit del glossario) invece di "abgelaufen". RISOLTO: confermato.
6. "Abbonamento aggiunto dal {0}" → "Abo hinzugefügt ab {0}" → il {0} è la data d'inizio nel passato; alternativa "Abo seit {0} hinzugefügt". RISOLTO: resta "Abo hinzugefügt ab {0}" (toast con data lunga; "seit" suonerebbe come se fosse stato aggiunto in passato).
7. "Dal giorno" → "Ab dem Tag" → etichetta del campo data d'inizio ("Da quando lo dividete" = "Aufgeteilt seit"); non coperto dal glossario. RISOLTO: etichetta di riga accanto a un campo data, sotto l'intestazione "Aufgeteilt seit" → "Startdatum" (naturale, corta).
8. "Avvisami prima del rinnovo" / "Avvisami prima della fine" → "Sag mir vor der Verlängerung / vor dem Ende Bescheid" → allineato a "Ich sage dir am {0} Bescheid" del glossario; alternativa più corta "Hinweis vor der Verlängerung". RISOLTO: confermato "Sag mir … Bescheid".
9. "Attiva le notifiche" → "Benachrichtigungen einschalten" → glossario dice solo "Turn on notifications".
10. "{0} attivata" / "{0} attivato" → entrambe "{0} aktiviert" → in tedesco il genere non serve (Fingerabdruck/Face ID).
11. "Nessuno" → "Keine" → glossario (3 vie "Keine / Finger / Code"); la stessa chiave è usata anche per il preavviso di disdetta ("Keine" = nessun preavviso), accettabile.
12. "Nessuna quota" → "Keine Anteile" → titolo di riserva della notifica quando non ci sono quote.
13. "passato" (legenda calendario) → "vorbei" → coerente con "Bereits vorbei im {0}"; "in arrivo" = "bevorstehend", "in pausa" = "pausiert".
14. "Prossimo: {0}" / "ultimo" → "Nächster: {0}" / "letzter" → il genere del sostantivo sottinteso (Hinweis/Termin) non è chiaro; scelto il maschile come in glossario. RISOLTO: "Prossimo: {0}" (riga del promemoria con data) → "Als Nächstes: {0}" (neutro, senza genere); "ultimo" (etichetta accanto a heute/morgen) → "der letzte".
15. "{0} mese arretrato · {1}" / "{0} mesi arretrati · {1}" → "{0} früherer Monat · {1}" / "{0} frühere Monate · {1}" → glossario [2→1]: arretrato = passato = "frühere Monate".
16. "Nel mese del rinnovo ({0}) ognuno paga la quota intera…" → "Im Monat der Verlängerung ({0}) zahlt jede Person den ganzen Anteil; in den anderen Monaten nichts." → {0} è un mese con maiuscola; "jede Person" per evitare "jeder".
17. "La quota viene divisa in rate mensili, arrotondate ai 5 centesimi" → "…auf 5 Rappen gerundet" → "Rappen" è la parola svizzera per centesimi (CHF).
18. "Z. B. …" / "z. B." → con spazio non separabile (U+00A0) come da glossario; nei file i caratteri sono "z. B.".
19. "Il {0} del mese alle {1}" e simili → "Am {0}. des Monats um {1}" → seguono le tabelle del glossario §3.2; nei casi non esplicitati (es. "L'addebito è il {0} di ogni rinnovo.") ho riformulato "Die Abbuchung erfolgt bei jeder Verlängerung am {0}." per tenere il punto ordinale come punto di fine frase.
20. "Preavviso … {0} giorno/giorni" → "(Frist: {0} Tag/Tage)" → glossario "{0} Tage Frist"; scelto "Frist: " tra parentesi per mantenere la struttura della frase.
21. "Segna tutto pagato" (+ varianti con {0}/{1}) → "Alles bezahlt markieren" (era "Alles als bezahlt markieren") → il glossario §1/§5 chiede un sinonimo più corto quando la traduzione supera l'italiano di oltre il 30% (27 contro 18 caratteri = +50%); "Alles bezahlt markieren" è naturale e 4 caratteri più corto. La riga di tabella del glossario (§2) va allineata dal controller.
22. "Mattina 08:00" → "Morgen 08:00" → come da glossario, ma "Morgen" può leggersi "domani" (stessa parola di "Morgen erinnern"); nel contesto dei chip (Morgen / Mittag / Abend) si capisce; alternativa "Früh 08:00".
23. "Dopo N volte" / "In una data" → "Nach N Mal" / "Bis Datum" → forma del glossario, un po' telegrafica ma entra nelle caselle a 3 vie.
24. "Tutto al rinnovo" → "Alles bei Verlängerung" → glossario; più naturale "Alles bei der Verlängerung" ma più lungo nel pulsante a 2 vie.
