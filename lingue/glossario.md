# Glossario Remabo (it → en, de, fr, es)

Remabo è un'app per dividere gli abbonamenti condivisi con gli amici (Netflix, Spotify…) e tenere traccia di chi ha pagato la sua quota. Manda promemoria agli amici su WhatsApp o SMS. Valuta: CHF. Utente tipo: in Svizzera.

Fonte: le frasi italiane di `lingue/fonte-it.json` (l'italiano stesso è la chiave: `T("Segna tutto pagato")`). Mesi e giorni della settimana NON si traducono qui: stanno nella tabella `CAL` di `index.html` (tra `/*CAL-START*/` e `/*CAL-END*/`), già nelle 5 lingue.

Questo file è la fonte unica per i traduttori: un solo termine fisso per concetto, in ogni lingua. Se una frase nuova ha bisogno di una parola che non c'è, si aggiunge qui prima di tradurre.

---

## 1. Regole generali

### Per tutte le lingue

- **Tono**: diretto, amichevole, frasi corte. Si dà del tu. Niente giri di parole, niente burocratese, niente punti esclamativi in più rispetto all'italiano.
- **Segnaposto** `{0}`, `{1}`, `{2}`… e tag `<b>…</b>`: restano identici (stesso numero, stessa forma, nessuno spazio dentro le graffe). Si possono spostare nella frase, mai perdere o duplicare. Se in italiano `{1}` compare due volte, deve comparire due volte.
- **Invariati**: `Remabo`, `CHF`, i nomi dei servizi (Spotify, Netflix, Disney+, Microsoft 365 Family, Spotify Family… e tutto il `CATALOGO` di `index.html`, fra `/*CATALOGO-START*/` e `/*CATALOGO-END*/`), WhatsApp, SMS, Android, iPhone, iCloud Drive, Google Drive, Face ID, Excel, CSV, IBAN, PIN (tranne fr, vedi sotto), i dati scritti dall'utente (nomi di persone e di abbonamenti), il nome file `qa.data.v1.bak`.
- **Valuta**: solo `CHF`. Il "€" non esiste. Gli importi arrivano già formattati dall'app (`{0}` = "CHF 12.50"): non aggiungere né togliere "CHF" accanto a un segnaposto. Dove "CHF" è scritto nella frase italiana (es. "Importo massimo: CHF {0}") resta com'è.
- **Orari**: 24 ore, "09:00". Mai AM/PM.
- **Apostrofi**: SOLO quello dritto `'` (come nell'italiano). Mai `’`. Vale anche in francese ("l'abonnement", "d'ici").
- **Virgolette** (nei pochi casi in cui l'italiano ne usa: «{0}», “Salva su File”, “… ha pagato”, "Riduci movimento"): en “…”; de «…» (svizzero, senza spazi); fr « … » (spazio non separabile U+00A0 dentro); es «…».
- **Puntini**: un solo carattere `…` (U+2026), mai tre punti. Mai spazio prima in en/de/es.
- **Separatori e simboli**: `·` resta con uno spazio normale prima e dopo (" · "). `≈`, `‹`, `°` restano dove sono (vedi §3.5).
- **Maiuscole nei titoli e nelle etichette**: come in italiano, solo la prima lettera maiuscola ("Segna tutto pagato"). Quindi en "Mark all as paid", NON "Mark All As Paid". Il tedesco mantiene le maiuscole dei sostantivi, il resto minuscolo.
- **Verbi**: nei pulsanti e nelle voci di menu l'infinito (de/fr/es) o la forma base (en); nelle frasi rivolte all'utente l'imperativo informale ("Scegli" → "Choose", "Wähle", "Choisis", "Elige").
- **Genere**: dove l'italiano è neutro e la lingua no, preferire formulazioni neutre ("Te damos la bienvenida", non "Bienvenido/a").
- **Lunghezza**: lo schermo più stretto è 320 px. Le traduzioni di menu, tab, pulsanti, etichette segmentate e badge devono stare corte (vedi §2 "Forme brevi"). Se una traduzione è più lunga dell'italiano di oltre il 30%, cercare un sinonimo più corto prima di abbreviare con un punto.

### English (en, neutro)

- "you", forma base. Ortografia americana ma senza regionalismi ("canceled", "color", "gray", "installment").
- Contrazioni normali ("don't", "you're") per il tono amichevole.
- Date e importi li formatta l'app. Numero nudo (giorno del mese): niente articolo né ordinale ("Day 5", non "the 5th").
- "phone" (non "cell", non "mobile").

### Deutsch (de, svizzero)

- "du", "dein", sempre minuscolo (anche nei messaggi). Mai "Sie".
- **MAI "ß"**: sempre "ss" ("schliessen", "Strasse", "gross", "heisst", "ausserdem"). Il controllo `controlla.js` lo blocca. Valido anche per "Grösse" (con "ö", ma "ss").
- Tedesco standard svizzero, non dialetto: niente "Grüezi", "Znüni", "gäll". Vocaboli svizzeri dove naturali: "Abo", "Handy", "Total", "bis und mit", "Anzahl" senza articolo, "Zahlung".
- Virgolette «…» senza spazi. "z. B." con spazio (non separabile).
- Giorno con punto ("am 5.", "Do 19. Nov"): lo gestisce `CAL.de.dot` per le date; sui numeri nudi scrivilo tu ("Am {0}.").

### Français (fr, svizzero)

- "tu", "ton/ta/tes". Mai "vous".
- Spazio non separabile (U+00A0) PRIMA di `!` `?` `:` `;` e dentro « ». Esempio: `Merci !`, `Tu as {0} :`.
- Mesi in minuscolo; davanti a un mese usare "en" ("en {0}", "jusqu'en {0}"), mai "à {0}" né "de {0}" (evita elisioni: d'avril, d'août, d'octobre).
- Numeri: l'app usa cifre. Se mai servisse scrivere un numero a lettere, forme svizzere: septante, huitante (VD, VS, FR), nonante.
- Formule svizzere ok: "Salut", "Bonjour", "Bon après-midi", "Bonsoir", "NIP" (al posto di "PIN", vedi tabella), "Merci !".
- Pasti/momenti svizzeri: "midi" per il pranzo (non "déjeuner/dîner", ambigui tra Francia e Svizzera).
- Dimensioni file: "10 Mo".

### Español (es, neutro)

- "tú", "tu/tus", verbi in "tú" (tienes, puedes, elige). Mai "usted".
- Né spagnolo di Spagna né latinoamericano: "teléfono" (non "móvil"/"celular"), "ordenador" evitato, "enlace" (non "link"), voseo MAI.
- Segni d'apertura sempre: "¿…?" "¡…!".
- Virgolette «…».
- Gli articoli davanti a un numero di giorno: "el 5" ("El {0}").

---

## 2. Tabella dei termini

Convenzioni nella colonna "nota": **[BREVE]** = sta in una casella stretta, vedi sezione "Forme brevi" qui sotto; **[2→1]** = due parole italiane per un concetto, in tutte le lingue usare solo il termine in tabella; **[1→2]** = una parola italiana per due concetti diversi, che in alcune lingue vanno separati.

Ordine: prodotto (abbonamenti, soldi, pagamenti) → persone → rinnovo e disdetta → promemoria e messaggi → tempo → blocco e sicurezza → dati e file → aspetto → azioni → schermate e sezioni → categorie e nomi.

| italiano | English | Deutsch | Français | Español | nota |
|---|---|---|---|---|---|
| abbonamento | subscription | Abo | abonnement | suscripción | [BREVE] il tab "Abbonamenti" usa la forma breve (§2.1). In de sempre "Abo/Abos", mai "Abonnement". Singolare "{0} abbonamento" tiene `{0}` (non "un abbonamento"). |
| Nuovo abbonamento / Aggiungi abbonamento | New subscription / Add subscription | Neues Abo / Abo hinzufügen | Nouvel abonnement / Ajouter un abonnement | Nueva suscripción / Añadir suscripción | "Nuovo" concorda: fr nouvel/nouveau/nouvelle, es nuevo/nueva. "Aggiungi" = Add / Hinzufügen / Ajouter / Añadir (non "Agregar"). |
| Elimina abbonamento | Delete subscription | Abo löschen | Supprimer l'abonnement | Eliminar suscripción | "Elimina" = Delete / Löschen / Supprimer / Eliminar. Vedi "Cancella" e "Rimuovi". |
| quota | share | Anteil | part | parte | [2→1] "quota" (importo di ognuno) e "La tua parte" (la tua porzione) sono la stessa idea: un solo termine per lingua. es: "cuota" NON si usa qui (è riservata a "rata"). |
| La tua parte / La tua quota | Your share | Dein Anteil | Ta part | Tu parte | Stesso termine di "quota". "tua {0} · {1}" = "your {0} · {1}" / "dein {0} · {1}" / "ta part {0} · {1}" / "tu parte {0} · {1}". |
| Quote da incassare | Shares to collect | Offene Anteile | Parts à encaisser | Partes por cobrar | Plurale di quota. |
| rata | installment | Rate | mensualité | cuota | "rata di {0} {1}": installment of {0} {1} / Rate von {0} {1} / mensualité de {0} {1} / cuota de {0} {1}. Arrotondata ai 5 centesimi. Non confondere con "quota". |
| costo / prezzo | price | Preis | prix | precio | [2→1] l'italiano dice "Costo mensile" e "nuovo prezzo": in tutte le lingue "price/Preis/prix/precio" (Monthly price, Monatspreis…). "Costa/costerà" = "costs/kostet/coûte/cuesta". |
| importo | amount | Betrag | montant | importe | "Importo massimo: CHF {0}" = "Maximum amount: CHF {0}". |
| spesa | spending | Ausgaben | dépenses | gasto | "La tua spesa per tipo" = "Your spending by type". |
| in tutto / Totale | total | Total | total | total | Svizzero "Total". "In tutto ≈ {0} al mese" = "In total ≈ {0} per month". |
| al mese / all'anno | per month / per year | pro Monat / pro Jahr | par mois / par an | al mes / al año | [BREVE] unità del grande numero del riepilogo ("CHF 12.50 al mese"). |
| al trimestre / al semestre | per quarter / per half year | pro Quartal / pro Halbjahr | par trimestre / par semestre | al trimestre / al semestre | Cicli di rinnovo. "Ciclo" non compare come parola: appare come "al mese…", "Ripetizione" e "Costo mensile…". |
| mensile / annuale / trimestrale / semestrale | monthly / yearly / quarterly / half-yearly | monatlich / jährlich / vierteljährlich / halbjährlich | mensuel / annuel / trimestriel / semestriel | mensual / anual / trimestral / semestral | "Costo mensile" = "Monthly price" / "Monatspreis" / "Prix mensuel" / "Precio mensual". |
| da incassare | to collect | offen | à encaisser | por cobrar | "Ancora da incassare" = "Still to collect" / "Noch offen" / "Encore à encaisser" / "Aún por cobrar". "Da incassare a {0}" = "To collect in {0}" / "Offen im {0}" / "À encaisser en {0}" / "Por cobrar en {0}". |
| incassato | collected | eingegangen | encaissé | cobrado | "Incassati {0} su {1}" = "{0} of {1} collected" / "{0} von {1} eingegangen" / "{0} encaissés sur {1}" / "{0} cobrados de {1}". "Incassi degli ultimi 6 mesi" = "Collected over the last 6 months" / "Eingänge der letzten 6 Monate". |
| Mancante | Missing | Fehlt | Manquant | Pendiente | Legenda del grafico, accanto a "Incassato". Corto. |
| in ritardo / ritardo | late | überfällig | en retard | con retraso | "{0} persone in ritardo" = "{0} people late" / "{0} Personen überfällig". "{0} g di ritardo" = "{0} d late" / "{0} T überfällig" / "{0} j de retard" / "{0} d de retraso". |
| scadenza | due date | Fälligkeit | échéance | vencimiento | [1→2] due significati: (1) giorno entro cui pagare (= giorno del promemoria) = due date/Fälligkeit/échéance/vencimiento; (2) "L'abbonamento scade il" (fine abbonamento) = "ends on" / "läuft ab am" / "se termine le" / "termina el". Usare "due date" solo per (1). |
| scaduto non pagato | overdue and unpaid | überfällig, unbezahlt | échu et impayé | vencido y sin pagar | "{0} scaduti non pagati" = "{0} overdue and unpaid". |
| pagato | paid | bezahlt | payé | pagado | Pulsante/etichetta di stato. "Pagato il {0}" = "Paid on {0}" / "Bezahlt am {0}" / "Payé le {0}" / "Pagado el {0}". |
| non pagato | unpaid | unbezahlt | impayé | sin pagar | "{0} mese passato non pagato" = "{0} past month unpaid". |
| Segna tutto pagato | Mark all as paid | Alles als bezahlt markieren | Tout marquer comme payé | Marcar todo como pagado | Riga-link in lista persone; `· {0}` = importo. "Segna tutto pagato per {0}" = "Mark all as paid for {0}". |
| {0} ha pagato | {0} paid | {0} hat bezahlt | {0} a payé | {0} ha pagado | Toast e azione di notifica. "{0} ha pagato tutto" = "{0} paid everything" / "{0} hat alles bezahlt" / "{0} a tout payé" / "{0} ha pagado todo". |
| Hanno pagato tutti | Everyone has paid | Alle haben bezahlt | Tout le monde a payé | Todos han pagado | Azione di notifica: deve coincidere con l'etichetta mostrata dal sistema. |
| Ricordamelo domani | Remind me tomorrow | Morgen erinnern | Me le rappeler demain | Recuérdamelo mañana | Azione di notifica (citata nella frase "Tenendo premuta la notifica trovi …"). |
| In pari / Tutti in pari | Settled up / All settled up | Beglichen / Alle beglichen | À jour / Tous à jour | Al día / Todos al día | Intestazione della lista di chi non deve nulla. |
| Puntuale / Puntualità | On time / Punctuality | Pünktlich / Pünktlichkeit | Ponctuel / Ponctualité | Puntual / Puntualidad | [BREVE] "Puntuale" è un badge. "in media {0} giorni dopo" = "on average {0} days after". |
| persona | person (pl. people) | Person (Personen) | personne | persona | Termine fisso per chi divide l'abbonamento. "amico" NON compare nell'interfaccia: non introdurlo ("friend"/"Freund") in nessuna lingua. "Aggiungi persona" = "Add person". |
| Solo tu | Just you | Nur du | Seulement toi | Solo tú | Quando nessuno divide. |
| Con chi lo dividi | Split with | Aufgeteilt mit | Partagé avec | Compartido con | "Dividi in parti uguali (te incluso)" = "Split equally (including you)" / "Zu gleichen Teilen aufteilen (du inklusive)" / "Partager à parts égales (toi inclus)" / "Dividir a partes iguales (tú incluido)". Verbo "dividere" = split / aufteilen / partager / dividir. |
| Nome | Name | Name | Nom | Nombre | "Nome persona" = "Person name" / "Name der Person" / "Nom de la personne" / "Nombre de la persona". |
| Numero (di telefono) | Number | Nummer | Numéro | Número | [1→2] "Numero" = numero di telefono; "Numero di avvisi/di {0}" = quantità: en "Number of", de "Anzahl", fr "Nombre de", es "Número de" (qui: "Cantidad de"). |
| Rimuovi | Remove | Entfernen | Retirer | Quitar | Per le persone ("Rimuovi persona"). Non è "Elimina". |
| Cancella | Erase | Löschen | Effacer | Borrar | Solo per "Cancella tutti i dati". "Tocca di nuovo per cancellare tutto" = "Tap again to erase everything". |
| rinnovo | renewal | Verlängerung | renouvellement | renovación | "si rinnova {1}" = "renews {1}" / "verlängert sich {1}" / "se renouvelle {1}" / "se renueva {1}". "Rinnovo abbonamenti" = "Subscription renewals". "Mese del rinnovo" = "Renewal month". |
| prova gratuita | free trial | kostenlose Testphase | essai gratuit | prueba gratuita | "prova" da sola = trial / Testphase / essai / prueba. "La prova finisce {0}" = "The trial ends {0}". |
| disdetta / disdire | cancellation / to cancel | Kündigung / kündigen | résiliation / résilier | baja / dar de baja | [1→2] "disdire un abbonamento" non è "Annulla" (pulsante): in es "dar de baja" (non "cancelar", che è Annulla); in en lo stesso verbo "cancel" si usa per entrambi (è accettato). |
| Preavviso di disdetta | Cancellation notice | Kündigungsfrist | Préavis de résiliation | Preaviso de baja | "preavviso di {0} giorni" = "{0} days' notice" / "{0} Tage Frist" / "préavis de {0} jours" / "preaviso de {0} días". |
| Rinnovo e disdetta | Renewal and cancellation | Verlängerung und Kündigung | Renouvellement et résiliation | Renovación y baja | Titolo di sezione. |
| promemoria | reminder | Erinnerung | rappel | recordatorio | [BREVE] [1→2] "promemoria" è sia la regola mensile (con la sua data = scadenza) sia il testo che l'utente manda agli amici ("messaggi di promemoria"): stesso termine. Tab: forma breve §2.1. |
| avviso | alert | Hinweis | alerte | aviso | La singola notifica che parte dal promemoria ("Ultimo avviso", "Numero di avvisi", "Prossimi avvisi"). Non è "promemoria". |
| notifica | notification | Benachrichtigung | notification | notificación | "Attiva le notifiche" = "Turn on notifications". Sul web le notifiche non arrivano (frase fissa). |
| sollecito | nudge | Nachfrage | relance | seguimiento | La seconda spinta se qualcuno non ha pagato. "Sollecito automatico" = "Automatic nudge" / "Automatische Nachfrage" / "Relance automatique" / "Seguimiento automático". Come verbo: "mandare un sollecito" = "send a nudge" / "nachfragen" / "relancer" / "reclamar el pago". |
| Messaggi | Messages | Nachrichten | Messages | Mensajes | Sezione delle impostazioni sul testo inviato agli amici. Il messaggio che si manda alle persone: "Copia il messaggio per {0}" = "Copy message for {0}" / "Nachricht für {0} kopieren" / "Copier le message pour {0}" / "Copiar mensaje para {0}". |
| Copia | Copy | Kopieren | Copier | Copiar | Verbo (pulsante). Come sostantivo ("una copia") = copy / Kopie / copie / copia. "Messaggio copiato" = "Message copied" / "Nachricht kopiert" / "Message copié" / "Mensaje copiado". |
| WhatsApp a {0} / SMS a {0} | WhatsApp to {0} / SMS to {0} | WhatsApp an {0} / SMS an {0} | WhatsApp à {0} / SMS à {0} | WhatsApp a {0} / SMS a {0} | WhatsApp e SMS non si traducono. Sono pulsanti: corti. |
| Dove ricevere i soldi | Where to get paid | Wo du dein Geld bekommst | Où recevoir l'argent | Dónde recibir el dinero | Campo dei dati di pagamento (numero, IBAN, link). Esempio: "e.g. phone number, IBAN or payment link" / "z. B. Telefonnummer, IBAN oder Zahlungslink" / "p. ex. numéro de téléphone, IBAN ou lien de paiement" / "p. ej. número de teléfono, IBAN o enlace de pago". "es." → e.g. / z. B. / p. ex. / p. ej. |
| Firma | Sign-off | Absender | Signature | Firma | Il nome che chiude il messaggio. |
| Ciao {0}! (messaggio) | Hi {0}! | Hallo {0}! | Salut {0} ! | ¡Hola {0}! | Apertura del messaggio agli amici: tono da amici, mai formale. "Puoi mandarmeli quando riesci? Grazie!" = "Can you send it when you can? Thanks!" / "Kannst du sie mir schicken, wenn du Zeit hast? Danke!" / "Tu peux me les envoyer quand tu peux ? Merci !" / "¿Puedes enviármelos cuando puedas? ¡Gracias!" |
| oggi | today | heute | aujourd'hui | hoy | [BREVE] nelle celle del calendario vedi §3.1. Nelle frasi libere: parola intera. ("ieri" non compare nell'interfaccia.) |
| domani | tomorrow | morgen | demain | mañana | "tra {0} giorni" = "in {0} days" / "in {0} Tagen" / "dans {0} jours" / "en {0} días". |
| Oggi (pulsante) | Today | Heute | Aujourd'hui | Hoy | [BREVE] pulsante in alto per tornare al mese corrente. |
| Questo mese | This month | Dieser Monat | Ce mois | Este mes | [BREVE] primo tab. "Il prossimo mese" = "Next month" / "Nächster Monat" / "Mois prochain" / "Mes próximo". "Mese precedente/successivo" = "Previous month" / "Next month" (aria) → "Vormonat" / "Folgemonat", "Mois précédent" / "Mois suivant", "Mes anterior" / "Mes siguiente". "Il mese scorso" = "Last month". |
| mese / anno / giorno | month / year / day | Monat / Jahr / Tag | mois / an / jour | mes / año / día | "1 anno" = "1 year" / "1 Jahr" / "1 an" / "1 año". "2 anni" = "2 years" / "2 Jahre" / "2 ans" / "2 años". "Giorno del mese" = "Day of the month". |
| mesi passati / mese arretrato | past months | frühere Monate | mois passés | meses anteriores | [2→1] "arretrato" e "passato" sono la stessa idea: "past months". "{0} mesi passati non pagati" = "{0} past months unpaid". "Mesi passati ancora da pagare:" = "Past months still to pay:". |
| fine settimana (sabato, domenica) | weekend (Saturday, Sunday) | Wochenende (Samstag, Sonntag) | week-end (samedi, dimanche) | fin de semana (sábado, domingo) | "Se cade di sabato o domenica" = "If it falls on a Saturday or Sunday". |
| Venerdì prima / Lunedì dopo | Friday before / Monday after | Freitag davor / Montag danach | Vendredi avant / Lundi après | Viernes antes / Lunes después | [BREVE] pulsanti a 3 vie con "Non spostare". Nomi dei giorni: stesse grafie della tabella `CAL` (maiuscola solo all'inizio dell'etichetta). |
| Ora | Time | Uhrzeit | Heure | Hora | [1→2] "Ora" = orario del promemoria (questa chiave); "Ora conferma con {0}" usa "Ora" = adesso (frase a parte: "Now confirm with {0}"). |
| Subito | Instant | Sofort | Immédiat | Inmediato | [BREVE] "Richiedi il codice: Subito / 1 min / 5 min" (dopo quanto tempo l'app si blocca). |
| Mattina 08:00 / Pranzo 12:30 / Sera 18:30 | Morning 08:00 / Noon 12:30 / Evening 18:30 | Morgens 08:00 / Mittag 12:30 / Abend 18:30 | Matin 08:00 / Midi 12:30 / Soir 18:30 | Mañana 08:00 / Mediodía 12:30 / Tarde 18:30 | [BREVE] chip per l'ora. Tenere l'orario dopo il nome. In es "Mañana" qui è la mattina (non "domani"). |
| minuti / secondi | minutes / seconds | Minuten / Sekunden | minutes / secondes | minutos / segundos | "1 min" e "5 min" restano "1 min", "5 min". "{0} minuto" tiene `{0}`. |
| Ripetizione | Repeat | Wiederholung | Répétition | Repetición | Sezione del promemoria. Opzioni: Ogni mese / Solo una volta = Every month / Once; Jeden Monat / Einmalig; Chaque mois / Une seule fois; Cada mes / Una sola vez. |
| Mai / Dopo N volte / In una data | Never / After N times / On a date | Nie / Nach N Mal / Bis Datum | Jamais / Après N fois / À une date | Nunca / Tras N veces / En una fecha | [BREVE] pulsanti a 3 vie sulla fine del promemoria. "N" resta la lettera N. |
| in pausa / In pausa | paused / Paused | pausiert / Pausiert | en pause / En pause | en pausa / En pausa | "promemoria in pausa" = "reminder paused". |
| Terminato | Ended | Beendet | Terminé | Terminado | "Terminato il {0}" = "Ended on {0}". Diverso da "Fatto" (pulsante). In fr "Terminé" e "Fatto" coincidono: ok, non compaiono insieme. |
| in arrivo | upcoming | bevorstehend | à venir | próximo | "promemoria in arrivo" = "upcoming reminder". Non è "Prossimo". |
| Prossimo / Ultimo | Next / Last | Nächster / Letzter | Prochain / Dernier | Próximo / Último | "Prossimo: {0}" = "Next: {0}". "ultimo" = l'ultima occorrenza; "ultimo giorno del mese" = "last day of the month". |
| calendario | calendar | Kalender | calendrier | calendario | "Scegli mese e giorno nel calendario" = "Choose month and day in the calendar". |
| Codice / codice d'accesso | Passcode | Code | Code | Código | [2→1] "Codice" (voce di menu) e "Codice d'accesso": en "Passcode", de/fr/es "Code/Code/Código". "Scegli un codice di 4 cifre" = "Choose a 4-digit passcode". "I codici non coincidono" = "The codes don't match: try again." (en "passcodes"). |
| codice di riserva | fallback code | Ersatzcode | code de secours | código de reserva | NON "backup code": "backup" è un'altra cosa. È il codice che sblocca se la biometria non va. |
| PIN (del telefono) | phone PIN | PIN | NIP | PIN | In fr svizzero "NIP" ("le NIP du téléphone"). "Face ID" resta. |
| Impronta / Dito | Fingerprint / Finger | Fingerabdruck / Finger | Empreinte / Doigt | Huella / Huella | [BREVE] "Dito" è il pulsante corto (3 vie con Nessuno e Codice). "il volto" = "face" / "Gesicht" / "visage" / "visage" → es "rostro". |
| Accesso | Access | Zugang | Accès | Acceso | Sezione di sicurezza. "Accesso libero" = "Open access" / "Freier Zugang" / "Accès libre" / "Acceso libre". |
| Sblocca / Sblocco | Unlock / Unlocking | Entsperren / Entsperrung | Déverrouiller / Déverrouillage | Desbloquear / Desbloqueo | "Sblocca con {0}" = "Unlock with {0}". "Sblocco di Remabo" = "Unlock Remabo". "Entra" (pulsante del codice) = "Enter" / "Öffnen" / "Entrer" / "Entrar". |
| blocco schermo / schermo bloccato | screen lock / lock screen | Bildschirmsperre / Sperrbildschirm | verrouillage de l'écran / écran verrouillé | bloqueo de pantalla / pantalla de bloqueo | "blocco schermo" = impostazione del telefono; "schermo bloccato" = schermata di blocco. |
| Richiedi (il codice) | Require | Verlangen | Exiger | Pedir | [BREVE] riga con "Subito / 1 min / 5 min". |
| backup | backup | Backup | sauvegarde | copia de seguridad | [1→2] "Backup" (copia dei dati) ≠ "codice di riserva". In fr "sauvegarde" mai per "Salva" (= Enregistrer). "Ultimo backup: {0}." = "Last backup: {0}." "Esporta backup" = "Export backup". |
| Importa / Importazione | Import | Importieren | Importer | Importar | "Backup importato" = "Backup imported". "Importazione annullata" = "Import canceled". |
| Esporta | Export | Exportieren | Exporter | Exportar | "Esporta pagamenti per Excel (CSV)" = "Export payments for Excel (CSV)" / "Zahlungen für Excel exportieren (CSV)" / "Exporter les paiements pour Excel (CSV)" / "Exportar pagos para Excel (CSV)". |
| Sostituisci | Replace | Ersetzen | Remplacer | Reemplazar | "Sostituisce i tuoi dati: tocca di nuovo" = "This replaces your data: tap again". |
| file | file | Datei | fichier | archivo | iOS: "Salva su File" = "Save to Files" / "In Dateien sichern" / "Enregistrer dans Fichiers" / "Guardar en Archivos" (nome ufficiale dell'app Files di iOS). |
| Dati | Data | Daten | Données | Datos | "Dati di esempio" = "Sample data" / "Beispieldaten" / "Données d'exemple" / "Datos de ejemplo". "Cancella tutti i dati" = "Erase all data". |
| Tema | Theme | Design | Thème | Tema | In de "Design" ("Das Design {0} ist immer dunkel."). I nomi dei temi (Aurora, Bosco…) sono nella tabella nomi sotto. |
| Aspetto | Appearance | Darstellung | Apparence | Apariencia | Sezione delle impostazioni. "Chiaro / Scuro / Automatica" = Light / Dark / Automatic; Hell / Dunkel / Automatisch; Clair / Sombre / Automatique; Claro / Oscuro / Automático. |
| Colore principale / Colori | Main color / Colors | Hauptfarbe / Farben | Couleur principale / Couleurs | Color principal / Colores | "Su misura" = "Custom" / "Eigene" / "Personnalisée" / "Personalizado". |
| Sfondo | Background | Hintergrund | Arrière-plan | Fondo | Toni dello sfondo: Neutro = Neutral / Neutral / Neutre / Neutro; Caldo = Warm / Warm / Chaud / Cálido; Del colore = Tinted / Eingefärbt / Teinté / Teñido. |
| Annulla | Cancel | Abbrechen | Annuler | Cancelar | [BREVE] pulsante. NON per disdire. |
| Ripristina | Undo | Rückgängig | Rétablir | Deshacer | [BREVE] pulsante del messaggio dopo una cancellazione (in italiano si legge "Annulla"). |
| Salva | Save | Speichern | Enregistrer | Guardar | [BREVE] "Salvato" = Saved / Gespeichert / Enregistré / Guardado. |
| Elimina | Delete | Löschen | Supprimer | Eliminar | [BREVE] [2→1] "Elimina" e "Cancella" sono verbi diversi solo in it; vedi anche "Cancella" = Erase. "Tocca di nuovo per eliminare" = "Tap again to delete". |
| Chiudi | Close | Schliessen | Fermer | Cerrar | [BREVE] de con "ss". |
| Modifica | Edit | Bearbeiten | Modifier | Editar | [BREVE] [1→2] verbo (pulsante) e sostantivo ("la modifica è stata annullata" = "the change was canceled" / "die Änderung wurde abgebrochen" / "la modification a été annulée" / "el cambio se canceló"). "Modifica promemoria" = "Edit reminder". |
| Conferma | Confirm | Bestätigen | Confirmer | Confirmar | [BREVE] "Confermato" = Confirmed / Bestätigt / Confirmé / Confirmado. |
| Fatto | Done | Fertig | Terminé | Hecho | [BREVE] ultimo pulsante del tutorial. |
| Salta | Skip | Überspringen | Passer | Omitir | [BREVE] pulsante del tutorial. |
| Tocca / Tieni premuto | Tap / Press and hold | Tippe / Gedrückt halten | Appuie / Appuie longuement | Toca / Mantén pulsado | "Tocca di nuovo «{0}»" = "Tap “{0}” again" / "Tippe nochmals auf «{0}»" / "Appuie à nouveau sur « {0} »" / "Toca de nuevo «{0}»". Sempre "tocca", mai "clicca". |
| Impostazioni | Settings | Einstellungen | Réglages | Ajustes | [BREVE] ultimo tab. |
| Statistiche | Statistics | Statistik | Stats | Estadísticas | [BREVE] tab e titolo (stessa chiave). |
| Promemoria (schermata) | Reminders | Erinnerungen | Rappels | Recordat. | [BREVE] tab e titolo (stessa chiave): in es l'abbreviazione c'è solo per lo spazio, vedi dubbi aperti. |
| Lingua | Language | Sprache | Langue | Idioma | Sezione delle impostazioni. I nomi delle lingue ("Italiano", "English", "Deutsch", "Français", "Español") non si traducono e non sono chiavi. |
| Come funziona | How it works | So funktioniert's | Comment ça marche | Cómo funciona | Video-tutorial: "Guarda il video tutorial" = "Watch the video tutorial" / "Video-Anleitung ansehen" / "Regarder le tutoriel vidéo" / "Ver el videotutorial". "Aiuto" = Help / Hilfe / Aide / Ayuda. |
| Benvenuto! | Welcome! | Willkommen! | Bienvenue ! | ¡Te damos la bienvenida! | Neutro rispetto al genere. |
| Buongiorno / Buon pomeriggio / Buonasera | Good morning / Good afternoon / Good evening | Guten Morgen / Guten Tag / Guten Abend | Bonjour / Bon après-midi / Bonsoir | Buenos días / Buenas tardes / Buenas noches | Saluti con il nome: "Buongiorno, {0}" = "Good morning, {0}" / "Guten Morgen, {0}" / "Bonjour, {0}" / "Buenos días, {0}". |
| Schede | Tabs | Reiter | Onglets | Pestañas | [1→2] "Schede" (aria-label della barra in basso) ≠ "un'altra scheda" (scheda del browser: "another tab" / "einem anderen Tab" / "un autre onglet" / "otra pestaña"). |
| Aggiungi numero | Add number | Nummer hinzufügen | Ajouter un numéro | Añadir número | Placeholder del campo telefono. "Numero salvato" = "Number saved". |
| Notizie (categoria) | News | News | Actualités | Noticias | [1→2] categoria di abbonamento, NON "Messaggi" (de "Nachrichten" è riservato ai Messaggi). |
| Musica / Video / Giochi / Software / Cloud | Music / Video / Games / Software / Cloud | Musik / Video / Spiele / Software / Cloud | Musique / Vidéo / Jeux / Logiciels / Cloud | Música / Vídeo / Juegos / Software / Nube | Categorie dei tipi di abbonamento. "Internet e telefono" = "Internet and phone" / "Internet und Telefon" / "Internet et téléphone" / "Internet y teléfono". "Fitness" invariato. "Altro" = Other / Sonstiges / Autre / Otro. "Tipo" = Type / Typ / Type / Tipo. |
| Alpino, Lago, Bosco, Mare, Neve, Tramonto, Stelle, Autunno, Aurora, Sakura | Alpine, Lake, Forest, Sea, Snow, Sunset, Stars, Autumn, Aurora, Sakura | Alpin, See, Wald, Meer, Schnee, Sonnenuntergang, Sterne, Herbst, Aurora, Sakura | Alpin, Lac, Forêt, Mer, Neige, Coucher de soleil, Étoiles, Automne, Aurore, Sakura | Alpino, Lago, Bosque, Mar, Nieve, Atardecer, Estrellas, Otoño, Aurora, Sakura | Nomi dei temi: si traducono, tranne "Sakura" (e "Aurora" in en/de/es). Il nome può servire anche come etichetta di tema. |
| Blu, Rosso, Rosa, Viola, Indaco, Oro, Grafite | Blue, Red, Pink, Purple, Indigo, Gold, Graphite | Blau, Rot, Rosa, Violett, Indigo, Gold, Graphit | Bleu, Rouge, Rose, Violet, Indigo, Or, Graphite | Azul, Rojo, Rosa, Violeta, Índigo, Oro, Grafito | Nomi dei colori d'accento. |
| catalogo | catalog | Katalog | catalogue | catálogo | Inserimento rapido. "Scegli dal catalogo" (pulsante e titolo) = "Choose from catalog" / "Aus Katalog wählen" / "Choisir au catalogue" / "Elegir del catálogo". |
| servizio | service | Dienst | service | servicio | Una voce del catalogo. "Cerca un servizio" = "Search for a service" / "Dienst suchen" / "Chercher un service" / "Buscar un servicio". I nomi dei servizi del catalogo NON si traducono. |
| ricevuta | receipt | Quittung | reçu | recibo | Il testo che l'utente incolla. "Incolla una ricevuta" = "Paste a receipt" / "Quittung einfügen" / "Coller un reçu" / "Pegar un recibo". Verbo "incollare" = paste / einfügen / coller / pegar; "Leggi" = Read / Lesen / Lire / Leer. |
| addebito | charge | Abbuchung | prélèvement | cargo | "addebito il {0}" (dentro il riepilogo "Ho trovato:") = "charged on day {0}" / "Abbuchung am {0}." / "prélevé le {0}" / "cargo el {0}" (come "Addebito il {0}.", §3.2). |
| Indietro | Back | Zurück | Retour | Atrás | [BREVE] "‹ Indietro" tiene il segno `‹`. Diverso da "Annulla". |

### 2.1 Forme brevi (caselle strette, 320 px)

Le caselle sotto non vanno a capo: la traduzione deve entrare. Limiti pratici a 320 px: **tab in basso ≤ 12 caratteri** (meglio ≤ 11, 5 tab uguali larghi ~62 px con testo piccolo); **pulsanti a 3 vie ≤ 14 caratteri**; **pulsanti a 5 vie (es. "No · 3 g · 5 g · 7 g · 14 g") ≤ 5 caratteri**; **cella del calendario (la scritta "oggi", corpo 8 px) ≤ 5 caratteri, minuscolo**; **badge** una riga sola, il più corti possibile.

Una chiave condivisa tra tab e titolo di schermata ("Abbonamenti", "Statistiche", "Promemoria", "Impostazioni", "Questo mese") ha una sola traduzione, quindi la forma breve vale anche per il titolo.

| contesto | italiano | English | Deutsch | Français | Español |
|---|---|---|---|---|---|
| Tab 1 | Questo mese | This month | Dieser Monat | Ce mois | Este mes |
| Tab 2 | Abbonamenti | Subs | Abos | Abonnements | Suscrip. |
| Tab 3 | Statistiche | Statistics | Statistik | Stats | Estadísticas |
| Tab 4 | Promemoria | Reminders | Erinnerungen | Rappels | Recordat. |
| Tab 5 | Impostazioni | Settings | Einstellungen | Réglages | Ajustes |
| Pulsante in alto | Oggi | Today | Heute | Aujourd'hui | Hoy |
| Cella calendario (≤ 5) | oggi | today | heute | auj. | hoy |
| Pulsanti | Annulla / Salva / Chiudi / Fatto / Salta | Cancel / Save / Close / Done / Skip | Abbrechen / Speichern / Schliessen / Fertig / Überspringen | Annuler / Enregistrer / Fermer / Terminé / Passer | Cancelar / Guardar / Cerrar / Hecho / Omitir |
| Pulsanti | Copia / Modifica / Elimina / Conferma | Copy / Edit / Delete / Confirm | Kopieren / Bearbeiten / Löschen / Bestätigen | Copier / Modifier / Supprimer / Confirmer | Copiar / Editar / Eliminar / Confirmar |
| Sollecito (5 vie) | No / {0} g | No / {0} d | Nein / {0} T | Non / {0} j | No / {0} d |
| Sollecito (testo) | {0} g di ritardo | {0} d late | {0} T überfällig | {0} j de retard | {0} d de retraso |
| Fine promemoria (3 vie) | Mai / Dopo N volte / In una data | Never / After N times / On a date | Nie / Nach N Mal / Bis Datum | Jamais / Après N fois / À une date | Nunca / Tras N veces / En una fecha |
| Weekend (3 vie) | Non spostare / Venerdì prima / Lunedì dopo | Don't move / Friday before / Monday after | Nicht verschieben / Freitag davor / Montag danach | Ne pas déplacer / Vendredi avant / Lundi après | No mover / Viernes antes / Lunes después |
| Rata (2 vie) | Una rata al mese / Tutto al rinnovo | Monthly installments / All at renewal | Monatliche Raten / Alles bei Verlängerung | Une par mois / Tout au renouvellement | Cuota mensual / Todo en la renovación |
| Blocco (3 vie) | Nessuno / Dito / Codice | None / Finger / Passcode | Keine / Finger / Code | Aucun / Doigt / Code | Ninguno / Huella / Código |
| Blocco, ritardo | Subito / 1 min / 5 min | Instant / 1 min / 5 min | Sofort / 1 Min. / 5 Min. | Immédiat / 1 min / 5 min | Inmediato / 1 min / 5 min |
| Chip orario | Mattina 08:00 / Pranzo 12:30 / Sera 18:30 | Morning 08:00 / Noon 12:30 / Evening 18:30 | Morgens 08:00 / Mittag 12:30 / Abend 18:30 | Matin 08:00 / Midi 12:30 / Soir 18:30 | Mañana 08:00 / Mediodía 12:30 / Tarde 18:30 |
| Badge | Puntuale | On time | Pünktlich | Ponctuel | Puntual |
| Badge | prova fino {0} | trial until {0} | Test bis {0} | essai jusqu'au {0} | prueba hasta {0} |
| Badge | entro {0} | by {0} | bis {0} | d'ici le {0} | antes del {0} |
| Riga di stato | in ritardo di {0} giorni · {1} | {0} days late · {1} | {0} Tage überfällig · {1} | en retard de {0} jours · {1} | {0} días de retraso · {1} |
| Legenda grafico | Incassato / Mancante | Collected / Missing | Eingegangen / Fehlt | Encaissé / Manquant | Cobrado / Pendiente |

Nota per de: in "1 min" e "5 min" l'abbreviazione svizzera è "Min." (con punto) nel testo; nei pulsanti a 3 vie si può scrivere "1 min" come in italiano se serve spazio.

---

## 3. Casi difficili

### 3.1 "Oggi" nelle celle del calendario

La chiave `oggi` (minuscolo) è scritta nella cella del giorno corrente con corpo 8 px, sopra il numero. Spazio: 5 caratteri al massimo.

| it | en | de | fr | es |
|---|---|---|---|---|
| oggi | today | heute | auj. | hoy |

ATTENZIONE: la chiave `oggi` è una sola e serve anche nell'elenco "Prossimi avvisi" (accanto a "domani" e "tra {0} giorni"), nel testo di stato della cella per i lettori di schermo e altrove. Quindi la sua traduzione deve essere corta ovunque: fr "auj." (con il punto) in tutti i posti. Se si preferisce "aujourd'hui" nell'elenco, va separata una chiave nuova nel codice (`T("oggi")` → chiave diversa per la cella). Le altre lingue non hanno il problema ("today", "heute", "hoy" sono già corte). "domani" e "tra {0} giorni" restano parole intere: "demain", "dans {0} jours".

### 3.2 Frasi con mese e preposizione

I mesi arrivano da `CAL`: minuscolo in it/fr/es, maiuscolo in en/de ("March", "März"). Nei messaggi in cui il segnaposto è all'inizio della frase (`{0} ha solo {1} giorni…`) l'app mette già la maiuscola.

**Regola**: la preposizione davanti a un MESE si traduce ("a marzo", "in March", "im März", "en mars", "en marzo"). Davanti a un NUMERO NUDO di giorno (il giorno del mese passato come `{0}`) NON si mette preposizione né articolo in inglese ("Day {0}"); in de/fr/es il numero nudo vuole la sua preposizione ("Am {0}.", "Le {0}", "El {0}").

Tre usi diversi di `{0}`, da non confondere:

1. **Mese** (nome intero: "marzo"): "A {0}", "Fino a {0} resta…", "Da {0}", "Da incassare a {0}", "Già passati a {0}", "Il promemoria inizia a {0}".
2. **Data** (da `fmtShort`/`fmtDate`/`withYear`: "gio 19 nov", "giovedì 19 novembre 2026"): "fino a {0}", "entro {0}", "Pagato il {0}", "Per disdire hai tempo fino a {0}", "La prova finisce {0}".
3. **Numero nudo** (1–31): "Il {0}", "Il {0} (o l'ultimo giorno)", "Il {0} del mese alle {1}", "Addebito il {0}", "L'addebito è il {0} di ogni mese", "Ogni mese il {0}…".

| italiano | English | Deutsch | Français | Español |
|---|---|---|---|---|
| A {0} il {1} è <b>{2}</b>. | In {0}, {1} is a <b>{2}</b>. | Im {0} ist der {1}. ein <b>{2}</b>. | En {0}, le {1} est un <b>{2}</b>. | En {0}, el {1} es <b>{2}</b>. |
| A {0} l'ultimo giorno è il <b>{1}</b> ({2}). | In {0} the last day is <b>{1}</b> ({2}). | Im {0} ist der letzte Tag der <b>{1}.</b> ({2}) | En {0}, le dernier jour est le <b>{1}</b> ({2}). | En {0}, el último día es el <b>{1}</b> ({2}). |
| {0} ha solo {1} giorni: l'avviso del {2} arriva <b>{3} {1}</b>. | {0} only has {1} days: the alert for day {2} arrives <b>{3} {1}</b>. | Der {0} hat nur {1} Tage: der Hinweis vom {2}. kommt am <b>{3} {1}.</b> | {0} n'a que {1} jours : l'alerte du {2} arrive le <b>{3} {1}</b>. | {0} solo tiene {1} días: el aviso del {2} llega el <b>{3} {1}</b>. |
| Il promemoria inizia a {0}. | The reminder starts in {0}. | Die Erinnerung beginnt im {0}. | Le rappel commence en {0}. | El recordatorio empieza en {0}. |
| Da incassare a {0} | To collect in {0} | Offen im {0} | À encaisser en {0} | Por cobrar en {0} |
| Già passati a {0} | Already passed in {0} | Bereits vorbei im {0} | Déjà passés en {0} | Ya pasados en {0} |
| Fino a {0} resta {1}; da {2} {3} diventa {4}. I pagamenti già segnati non cambiano. | Through {0} it stays {1}; from {2} {3} it becomes {4}. Payments already marked don't change. | Bis und mit {0} bleibt es {1}; ab {2} {3} wird es {4}. Bereits markierte Zahlungen ändern sich nicht. | Jusqu'en {0} inclus, ça reste {1} ; dès {2} {3}, ça passe à {4}. Les paiements déjà marqués ne changent pas. | Hasta {0} (incluido) sigue en {1}; desde {2} {3} pasa a {4}. Los pagos ya marcados no cambian. |
| Da {0}: {1} (nuovo prezzo) | From {0}: {1} (new price) | Ab {0}: {1} (neuer Preis) | Dès {0} : {1} (nouveau prix) | Desde {0}: {1} (nuevo precio) |
| fino a {0} | until {0} | bis {0} | jusqu'au {0} | hasta el {0} |
| Per disdire hai tempo fino a {0}. Apri l'app per i dettagli. | You have until {0} to cancel. Open the app for details. | Du kannst bis {0} kündigen. Öffne die App für Details. | Tu as jusqu'au {0} pour résilier. Ouvre l'app pour les détails. | Tienes hasta el {0} para dar de baja. Abre la app para ver los detalles. |
| Il {0} | Day {0} | Am {0}. | Le {0} | El {0} |
| Il {0} (o l'ultimo giorno) | Day {0} (or the last day) | Am {0}. (oder am letzten Tag) | Le {0} (ou le dernier jour) | El {0} (o el último día) |
| Il {0} del mese alle {1} | Day {0} of the month at {1} | Am {0}. des Monats um {1} | Le {0} du mois à {1} | El {0} de cada mes a las {1} |
| Il {0} (o l'ultimo giorno) alle {1} | Day {0} (or the last day) at {1} | Am {0}. (oder am letzten Tag) um {1} | Le {0} (ou le dernier jour) à {1} | El {0} (o el último día) a las {1} |
| Ogni mese il {0}: è la scadenza per pagare. | Every month on day {0}: that's the due date. | Jeden Monat am {0}.: Das ist die Fälligkeit. | Chaque mois le {0} : c'est l'échéance. | Cada mes el {0}: es el vencimiento. |
| L'addebito è il {0} di ogni mese. | The charge is on day {0} of every month. | Die Abbuchung erfolgt am {0}. jedes Monats. | Le prélèvement a lieu le {0} de chaque mois. | El cargo es el {0} de cada mes. |
| Addebito il {0}. | Charged on day {0}. | Abbuchung am {0}. | Prélevé le {0}. | Cargo el {0}. |
| Ti avviso {0}. ({0} = data completa) | I'll let you know on {0}. | Ich sage dir am {0} Bescheid. | Je te préviens le {0}. | Te aviso el {0}. |
| {0} giorni prima / {0} giorno prima | {0} days before / {0} day before | {0} Tage vorher / {0} Tag vorher | {0} jours avant / {0} jour avant | {0} días antes / {0} día antes |

Note sul francese: mai "de {0}" davanti a un mese (elisione: "d'avril", "d'août", "d'octobre"), sempre "en {0}"; davanti a una data con il giorno della settimana "jusqu'au {0}" ("jusqu'au jeudi 19 novembre 2026"). Sullo spagnolo: "hasta el {0}" con le date, "hasta {0}" con i mesi.

In `{0} ha solo {1} giorni…` il segnaposto `{0}` è un mese già con la maiuscola iniziale: tenerlo all'inizio della frase, oppure (se la grammatica lo vuole altrove) accettare una maiuscola a metà frase. In de, "Der {0}" (articolo + mese) va bene perché `{0}` è già maiuscolo.

Nelle date lunghe/brevi (es. "gio 19 nov") il giorno della settimana è già nel segnaposto: non aggiungere "il giorno" o "am Tag" davanti. Tedesco: "am {0}" con le date ("am Do 19. Nov").

### 3.3 Plurali

Le chiavi singolari e plurali sono già separate (`Tn(n, "1 promemoria", "{0} promemoria")`): ci sono due traduzioni per coppia, la prima per `n === 1`, la seconda per tutti gli altri.

| lingua | regola nel codice |
|---|---|
| en, de, es | singolare solo per n = 1; **0 va al plurale** ("0 days", "0 Tage", "0 días") |
| fr | singolare per n = 1 **e per n = 0** quando la chiave singolare contiene `{0}` ("0 jour", "0 personne en retard"); quando la chiave singolare è il letterale "1 …" (senza `{0}`), lo 0 va al plurale |

Cosa deve fare chi traduce:

- Nella forma singolare con `{0}` tenere `{0}` (non scrivere "un", "ein", "one"): "{0} abbonamento" → "{0} subscription", "{0} Abo", "{0} abonnement", "{0} suscripción".
- Nella forma singolare SENZA `{0}` ("1 promemoria", "Pagamento segnato dalla notifica", "Il mese scorso è già stato pagato") il numero va scritto a cifra o assente: "1 reminder", "1 Erinnerung", "1 rappel", "1 recordatorio".
- Concordanza: ogni coppia ha i suoi aggettivi/participi già divisi ("{0} mese passato non pagato" / "{0} mesi passati non pagati"; "Ne resta {0}" / "Ne restano {0}"). Tradurre entrambe le forme con accordo corretto in fr ("{0} mois passé impayé" / "{0} mois passés impayés") e es ("{0} mes pasado sin pagar" / "{0} meses pasados sin pagar").
- Parole invariabili quando l'italiano ha la stessa forma: "{0} secondo" / "{0} secondi" → "{0} second" / "{0} seconds"; "{0} Sekunde" / "{0} Sekunden"; "{0} seconde" / "{0} secondes"; "{0} segundo" / "{0} segundos".
- "Ne resta {0}, poi si ferma da solo." / "Ne restano {0}…" = "{0} left, then it stops on its own." / "{0} left, then it stops on its own." (en: stessa frase in entrambe), de "Noch {0}, dann hört es von selbst auf." (stesso), fr "Il en reste {0}, puis ça s'arrête tout seul." / "Il en reste {0}, …", es "Queda {0}, luego se detiene solo." / "Quedan {0}, …".
- Le coppie con "in media {0} giorno dopo / giorni dopo", "in ritardo di {0} giorno / giorni", "{0} giorno prima / giorni prima", "{0} persona in ritardo / persone in ritardo", "{0} pagamento / pagamenti", "{0} minuto / minuti" seguono la stessa regola.
- Non ci sono plurali con numeri decimali.

### 3.4 Ordine delle parole con i segnaposto

- L'ordine dei segnaposto nella frase tradotta può cambiare: `{1}` può venire prima di `{0}`. Il significato di ogni numero resta quello della frase italiana.
- Esempio di inversione lecita: in tedesco "Der {1}. {0}" per "giorno + mese" è corretto, perché `{0}` (mese) arriva già da `CAL.de` con la maiuscola ("März"). In una frase con un numero nudo il punto dell'ordinale lo scrive il traduttore ("{1}.").
- "Costo {1}. Per disdire hai tempo fino a {2} (preavviso di {0} giorni)." ha `{0}` = giorni di preavviso, `{1}` = prezzo, `{2}` = data: l'ordine dei segnaposto italiano ({1}, {2}, {0}) non è obbligatorio: en "Price {1}. You have until {2} to cancel ({0} days' notice)." resta corretto.
- "Fino a {0} resta {1}; da {2} {3} diventa {4}.": 5 segnaposto, tutti obbligatori.
- "Ciao {0}! Quote abbonamenti di {1} {2}:" = nome, mese, anno: en "Hi {0}! Subscription shares for {1} {2}:", de "Hallo {0}! Abo-Anteile für {1} {2}:", fr "Salut {0} ! Parts d'abonnements de {1} {2} :", es "¡Hola {0}! Partes de suscripciones de {1} {2}:".
- "{0}: {1} di {2} pagato" = "{0}: {1} of {2} paid" / "{0}: {1} von {2} bezahlt" / "{0} : {1} sur {2} payé" / "{0}: {1} de {2} pagado".
- Una frase in lista con "·" ("rinnovo {0} · {1}", "{0} · tua {1}") mantiene i due blocchi separati da " · ": non fonderli in una frase.
- Tag `<b>` dentro la frase: vedi §3.6.

### 3.5 Simboli da conservare

Si copiano identici dal testo italiano (stessi caratteri, stessa posizione relativa):

| simbolo | dove | regola |
|---|---|---|
| `‹` | "con ‹, vedi chi è in ritardo", "‹ Indietro" | è il pulsante del mese precedente nel calendario (e la freccia di "Indietro"): resta `‹` in tutte le lingue |
| `…` | “… ha pagato” | i puntini sostituiscono il nome della persona nell'azione della notifica; un solo carattere `…` |
| `·` | 16 frasi ("Come funziona · meno di 2 minuti", "{0} · rinnovo {1}") | separatore con uno spazio normale prima e dopo |
| `≈` | "In tutto ≈ {0} al mese", "La tua parte ≈ {0} al mese" | resta `≈` |
| `°` | "il 1° del mese", "Promemoria il 1° del mese alle 09:00" | ordinale del giorno 1: en "the 1st", de "1.", fr "1er", es "1.º" (scrivi la forma corretta, non lasciare `°`) |
| `«{0}»`, `“…”`, `"…"` | pulsanti e etichette citate | vedi virgolette nel §1: en “…”, de «…», fr « … », es «…» |
| `+` | "+ Aggiungi persona" | resta all'inizio |
| `✓` e `›` | disegnati dal codice (spunta, freccia di dettaglio), non compaiono nelle chiavi | non aggiungerli nelle traduzioni |

### 3.6 I tag `<b>…</b>` (7 frasi)

Le chiavi con il tag sono queste 7: la traduzione deve contenere esattamente un `<b>` e un `</b>` per ogni coppia dell'italiano, senza attributi né spazi dentro il tag, intorno alla stessa informazione (giorno, mese, data o etichetta di sistema).

1. `A {0} il {1} è <b>{2}</b>.` → il giorno della settimana
2. `A {0} l'ultimo giorno è il <b>{1}</b> ({2}).` → il numero dell'ultimo giorno
3. `Cade nel fine settimana: arriva <b>{0}</b>.` → la data in cui arriva
4. `Il promemoria è fissato a <b>{0} {1}</b>. Tocca un giorno qui per spostarlo.` → mese e anno (sempre assieme)
5. `Il promemoria è già finito: l'ultimo avviso è <b>{0}</b>.` → la data
6. `Per averla come un'app: tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>Aggiungi alla schermata Home</b>.` → DUE coppie: usare i nomi esatti di iOS: en <b>Share</b> e <b>Add to Home Screen</b>; de <b>Teilen</b> e <b>Zum Home-Bildschirm</b>; fr <b>Partager</b> e <b>Sur l'écran d'accueil</b>; es <b>Compartir</b> e <b>Añadir a pantalla de inicio</b>
7. `{0} ha solo {1} giorni: l'avviso del {2} arriva <b>{3} {1}</b>.` → giorno della settimana e numero (dentro il tag ci sono due segnaposto)

---

## 4. Da non fare

- **Non tradurre** i nomi dei servizi (Netflix, Spotify, Disney+, Microsoft 365 Family, iCloud Drive, Google Drive…), "Remabo", "CHF", WhatsApp, SMS, Face ID, né i nomi propri o i dati che l'utente scrive (persone, nomi di abbonamenti). I nomi delle lingue (Italiano, English, Deutsch, Français, Español) restano nella loro lingua.
- **Non usare "ß"** in tedesco, mai: sempre "ss" ("schliessen", "heisst", "Strasse", "gross", "Grösse"). Il controllo `lingue/controlla.js` blocca il carattere.
- **Non usare il formale**: né "Sie/Ihr" in tedesco, né "vous/votre" in francese, né "usted/su" in spagnolo, né il "lei" in italiano di partenza. Sempre "du", "tu", "tú", "you".
- **Non usare il "€"** né simboli di altre valute: solo "CHF".
- **Non mischiare sinonimi** per lo stesso concetto: in de "Abo" mai a volte "Abonnement"; in fr "abonnement" mai "souscription"; in es "suscripción" mai a volte "plan"; "reminder/Erinnerung/rappel/recordatorio" sempre per "promemoria", mai "alert/notification/Mahnung" (che sono "avviso", "notifica", "sollecito"); "share/Anteil/part/parte" sempre per "quota" e per "La tua parte".
- **Non confondere** "Annulla" (Cancel) con "disdire" (cancel the subscription: es "dar de baja"), "Elimina" (Delete) con "Cancella" (Erase all) e con "Rimuovi" (Remove).
- **Non scrivere "amico/friend/Freund/ami/amigo"** nell'interfaccia: la parola italiana è "persona".
- **Non cambiare i segnaposto**: né numerarli di nuovo, né aggiungerne, né scriverli con spazi (`{ 0 }`), né sostituirli con parole ("un", "one").
- **Non usare apostrofi tipografici** (`’`): sempre `'`.
- **Non mettere il punto dopo il giorno** in de nel testo se il numero arriva già da `CAL` (le date formattate hanno già il punto); aggiungerlo solo sui numeri nudi passati come `{0}` ("Am {0}.").
- **Non usare "clicca"**: l'app si usa col dito: "tocca" / "tap" / "tippe" / "appuie" / "toca".
- **Non usare le maiuscole di titolo** in inglese ("Mark all as paid", non "Mark All As Paid") né in francese/spagnolo (tranne la prima lettera).
- **Non allungare** le etichette dei tab, dei pulsanti e dei badge: vedi §2.1. Se una forma lunga non entra, meglio un sinonimo breve che un punto di abbreviazione.
- **Non spezzare** "NIP"/"PIN": in fr svizzero "NIP", in tutte le altre lingue "PIN".
- **Non scrivere i numeri a lettere**: l'app usa cifre. (Se un giorno servisse in fr: septante, huitante, nonante.)
- **Non tradurre i nomi file** o i marcatori tecnici (`qa.data.v1.bak`, "CSV", "IBAN").

---

## 5. Decisioni del consulente (Opus) sui dubbi aperti

1. **Tab e titoli condivisi**: i tab ora scorrono dentro la casella se la parola non entra, quindi si usano le parole naturali complete, non le abbreviazioni con il punto: en "Subscriptions", es "Suscripciones" e "Recordatorios", fr "Abonnements" e "Statistiques", de "Abos" e "Einstellungen". Le abbreviazioni "Subs", "Suscrip.", "Recordat.", "Stats" NON si usano. Se i tab risultassero brutti nelle prove con le schermate, si separano le chiavi in seguito.
2. **"oggi" (minuscolo, cella calendario)**: en "today", de "heute", fr "auj.", es "hoy". "Oggi" (maiuscolo, pulsante) per esteso.
3. **Scelte lessicali confermate**: es "Añadir", "seguimiento" (sollecito), "cuota" riservata a "rata"; fr "NIP"; de "Abo" e "Design" (tema); en "nudge".
4. **Azioni di notifica** ("Ricordamelo domani", "Hanno pagato tutti", "… ha pagato"): la traduzione web usa la forma del glossario; Android/iPhone useranno gli stessi testi (Task 8 e 9).
5. **Dove una traduzione è molto più lunga dell'italiano** meglio un sinonimo più corto, ma senza abbreviazioni con il punto, tranne quelle già in tabella.

6. **Allineamenti dopo la revisione** (le revisioni sono più recenti della tabella): de "Segna tutto pagato" = "Alles bezahlt markieren"; fr "Non spostare" = "Ne pas décaler", "Tutto al rinnovo" = "En une fois", "Vale da" = "À partir de"; en "Fine del promemoria" = "When the reminder ends"; date brevi in fr/es con articolo ("le {0}", "el {0}") perché le date dell'app iniziano con il giorno della settimana. Fa fede il file `<lingua>.json`.
