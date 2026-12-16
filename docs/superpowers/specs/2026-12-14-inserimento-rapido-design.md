# Remabo 4.0: inserimento rapido degli abbonamenti

Data: 2026-12-14 · Stato: **approvato dall'utente (2026-12-16: "Introduciamo l'automazione dell'inserimento degli abbonamenti")** · Piattaforme: web, Android (stesso codice del web), iPhone (SwiftUI)

## Perché
Oggi per aggiungere un abbonamento si compila tutto a mano (nome, tipo, costo, ciclo, data, persone). L'utente vuole **aggiungere un abbonamento in pochi secondi**, senza collegare banca o email e senza che i dati lascino il telefono.

## Cosa si costruisce
In "Nuovo abbonamento" compaiono due scorciatoie in cima:

```
Nuovo abbonamento
 [ Scegli dal catalogo ]   [ Incolla una ricevuta ]
```

1. **Catalogo** (circa 140 servizi, con ricerca e raggruppato per tipo). Un tocco compila nome, tipo e ciclo. Restano da scrivere prezzo e persone. **Nessun prezzo preimpostato**: i prezzi cambiano e un importo sbagliato in un'app di soldi è peggio di un campo vuoto.
2. **Incolla una ricevuta**. L'utente incolla il testo di un'email, di un SMS o di una riga dell'estratto conto. L'app propone *"Ho trovato: Spotify · CHF 22.95 · ogni mese · addebito il 19"* e compila il modulo. L'utente controlla e salva. **Non salva mai da sola.**

Il catalogo serve anche all'incolla: se nel testo compare il nome di un servizio del catalogo, quello vince.

## Obiettivi
- Aggiungere un abbonamento noto in 3 tocchi più prezzo e persone.
- Stessi risultati su web, Android e iPhone (stesse regole, stessi casi di prova).
- Tutto sul telefono, senza rete e senza nuovi permessi.

## Non obiettivi
- Nessun prezzo preimpostato. Nessun collegamento a banca, Gmail o server. Nessun salvataggio automatico. Nessuna conversione di valuta. Nessuna lettura di foto o screenshot. Nessun logo di marca (si usano le icone dei tipi già presenti).

## Anti-obiettivi (sarebbe un fallimento anche se "funziona")
- Salvare dati sbagliati senza che l'utente li veda.
- Cambiare il formato del backup JSON o far fallire un import vecchio.
- Toccare PIN, blocco, notifiche o dati esistenti.
- Inviare il testo incollato da qualche parte.

## Vincoli
- Web: un solo `index.html`, JavaScript semplice, nessuna libreria. Android mostra lo stesso file.
- iPhone: SwiftUI, da rifare in Swift con le stesse regole.
- Importi: massimo 100000 CHF; letti "1.234,50", "1'234.50", "CHF 5,75"; "1.200" = 1200 (web = iPhone).
- **Nessun campo nuovo nei dati**: le scorciatoie compilano solo il modulo esistente, quindi il backup resta compatibile.

## Approcci considerati
| Approccio | Esito |
|---|---|
| **A. Regole scritte una volta, due implementazioni (JS e Swift), provate con gli stessi casi** | **Scelto**: stesso comportamento ovunque, tutto offline |
| B. Solo web/Android ora, iPhone dopo | Scartato: l'utente usa un iPhone, le due app non devono divergere |
| C. Analisi con intelligenza artificiale in rete | Scartato: il testo delle ricevute lascerebbe il telefono |

## Come legge una ricevuta (regole)
- **Importo**: cerca "CHF", "Fr.", "SFr.", "€", "EUR", "$", "USD" vicino a un numero; con più importi sceglie quello vicino a parole come *totale, total, betrag, importo, amount, prezzo*; altrimenti il primo. Se la valuta non è CHF mostra un avviso "importo in EUR: controlla" e **non converte**.
- **Ciclo**: *mese, mensile, monat, monthly, month, mois* → Mese; *anno, annuale, jahr, yearly, annual, year* → Anno; *trimestre, 3 mesi, quarter* → 3 mesi; *semestre, 6 mesi* → 6 mesi. Se non trova nulla lascia "Mese" e lo dice.
- **Data di addebito**: formati `19.11.2026`, `19/11/2026`, `2026-11-19`, `19 novembre`, `19. November`, `Nov 19`. Prende il giorno come giorno di addebito.
- **Nome**: prima il catalogo (nomi e sinonimi); poi la riga "Da:/From:/Von:" o la prima riga con una maiuscola; se incerto lascia vuoto.
- Lingue: italiano, tedesco, inglese, francese (le lingue svizzere).
- Qualunque cosa non riconosca resta vuota e il modulo si compila a mano come oggi.

## Catalogo (nome · tipo · ciclo suggerito; i sinonimi servono alla ricerca e all'incolla)
Ciclo: Mese salvo dove indicato. Il tipo coincide con quelli già presenti.

- **Musica**: Spotify, Apple Music, Amazon Music, YouTube Music, Deezer, Tidal, SoundCloud Go, Qobuz, Napster, Audible, Storytel
- **Video**: Netflix, Disney+, Prime Video, Apple TV+, Sky Show, DAZN, Paramount+, Max (HBO Max), YouTube Premium, Crunchyroll, Infinity+, discovery+, MUBI, Blue (Swisscom), Teleclub, Zattoo, Wilmaa, Teleboy, Joyn
- **Cloud**: iCloud+, Google One, Dropbox, OneDrive, Proton, pCloud, MEGA, Backblaze
- **Giochi**: PlayStation Plus, Xbox Game Pass, Nintendo Switch Online, EA Play, Ubisoft+, Apple Arcade, Google Play Pass, GeForce Now, Twitch, Discord Nitro, Roblox Premium, Fortnite Crew
- **Notizie e lettura**: NZZ, Tages-Anzeiger, Blick+, Le Temps, Corriere della Sera, La Repubblica, Il Sole 24 Ore, La Stampa, Corriere del Ticino, The Economist, Financial Times, The New York Times, Medium, Kindle Unlimited, Apple News+, Substack, Patreon
- **Fitness e benessere**: Palestra (generica), Migros Fitness, Activ Fitness, Update Fitness, Fitnesspark, Basefit, Holmes Place, Strava, Peloton, Apple Fitness+, Fitbit Premium, Headspace, Calm, Freeletics
- **Software e app**: Microsoft 365 (Anno), Adobe Creative Cloud, ChatGPT Plus, Claude Pro, Google AI Pro, Perplexity Pro, GitHub Copilot, Notion, 1Password, Bitwarden, Dashlane, Canva Pro, Grammarly, NordVPN, ExpressVPN, Proton VPN, Duolingo, Babbel, LinkedIn Premium, Tinder, Bumble, Apple One, Todoist, Evernote
- **Internet e telefono**: Swisscom, Sunrise, Salt, Wingo, Yallo, Lebara, Lycamobile, Coop Mobile, M-Budget Mobile, Galaxus Mobile, Quickline, init7, TIM, Vodafone, WindTre, Iliad, Fastweb, ho. Mobile
- **Altro**: Abbonamento generale FFS (GA, Anno), Mezza tariffa FFS (Anno), Mobility, Amazon Prime, Revolut Premium

Sono i servizi più diffusi in Svizzera e in Italia. Il catalogo è un elenco unico nel codice: aggiungere un servizio è una riga.

## Prove (devono passare tutte prima di toccare `main`)
- Un file di casi condiviso (`test/catalogo/casi-ricevute.json`, almeno 60 ricevute reali-simili in IT/DE/EN/FR) con il risultato atteso; lo stesso file è eseguito dal test web e dal test iPhone, e i risultati devono coincidere.
- Il catalogo non ha nomi doppi, ogni voce ha un tipo valido, ogni sinonimo trova la voce giusta.
- Il testo senza importo, con più importi, in euro e con date strane non rompe nulla e lascia i campi vuoti.
- Prove esistenti invariate: funzionali (548), sicurezza (110/1 noto), accessibilità, Android (131), CI iPhone verde. Le nuove schermate passano i controlli di accessibilità (nome sui pulsanti, tocchi non troppo piccoli).
- Un backup della 3.9 si importa nella 4.0 e viceversa.

## Come si lavora
- Ramo di lavoro, `main` intatto fino alle prove verdi. Versione **4.0**, versionCode Android 34.
- Due agenti Sonnet in parallelo: (1) web e Android, (2) iPhone. Il catalogo e le regole di lettura sono la fonte comune; io verifico, rilancio le prove e pubblico.
- Alla fine: nuovo video "Come funziona" con le due scorciatoie (lo script `video/registra.js` esiste), nuovo APK con la stessa chiave del 3.9, CI iPhone.

## Lasciato al costruttore
Disposizione esatta delle schermate nello stile già usato, animazioni, testi di aiuto e messaggi di errore (in italiano, semplici).

## Aggiornamenti del 2026-12-16 (dopo le lingue 3.10–3.14)
- **Versione**: l'app è alla 3.14 (APK versionCode 38, cache `quote-v41`). Questa funzione esce come **4.0**, versionCode **39**, cache `quote-v42`.
- **Lingue**: l'app parla anche spagnolo. Le parole chiave della ricevuta coprono it, de, en, fr **e es** (mes, mensual, año, anual, total, importe); i testi nuovi dell'interfaccia vanno in tutte e 5 le lingue (`lingue/`, `controlla.js`).
- **Niente finestre annidate**: `editSub` è già l'unico foglio dell'app. Le due scorciatoie lavorano **dentro il foglio**: il catalogo e l'incolla sono pannelli che sostituiscono temporaneamente il modulo (con "‹ Indietro"), non nuove finestre.
- **Data di addebito**: si usa solo il **giorno** della ricevuta, applicato al mese corrente (mai una data nel passato: eviterebbe di creare mesi arretrati senza che l'utente lo veda). Per i cicli lunghi, il mese letto diventa il "Mese del rinnovo".
- **iPhone per ultimo**: web e Android prima; la parte SwiftUI si fa alla fine con lo stesso file di casi.
- **Prove**: ogni singola prova al massimo 5 minuti; una grande prova finale a parte.
- Il testo incollato non viene salvato né registrato né inviato: vive solo nel campo di testo finché si chiude il foglio.
