# 01 · Ricerca UX: app simili e design minimal

Autore: ricercatore-ux (Livello 1), 9 dicembre 2026.
Metodo: WebSearch (standard) e WebFetch. Questa sessione **non poteva aprire** apps.apple.com, blog.splitwise.com, monzo.com, macstories.net
e help.rocketmoney.com (dominio non consentito dalla rete). Per queste fonti ho letto solo gli estratti restituiti dalla ricerca.
La pagina Apple HIG "Lists and tables" invece l'ho letta per intero.
Legenda: **[letto]** = l'ho letto in una fonte. **[dedotto]** = è una mia deduzione o un'osservazione delle foto in `agenti/prima/`.

## 1. App simili: cosa mostrano e come

### Splitwise (dividere spese)
- [letto] Nella redesign Android 5.0 i saldi hanno più spazio. In alto c'è un totale ("You are owed $40 overall") e sotto i rimborsi consigliati che lo compongono.
  Su iOS 5.0 le schede della home sono state semplificate e un filtro persistente mostra solo gli amici con saldo aperto.
  Fonti: https://blog.splitwise.com/2019/07/09/splitwise-redesigned (tramite l'estratto di ricerca), https://www.producthunt.com/p/splitwise/splitwise-5-0
- [letto] In un case study universitario più del 33% dei tester non capiva il pulsante per pareggiare i conti.
  Fonte: https://pinklaura.github.io/portfolio/pdf/projects-presentations/splitwise-presentation.pdf
- [letto] Un concept mostra lo stato vuoto "You are all settled up!" con una sola azione successiva.
  Fonte: https://contra.com/community/6x7VNmG6-revolutionize-expense-management-with-splitwise-redesign
- [letto] Una guida YNAB descrive i colori: verde per quanto hai pagato, rosso per quanto devi. Fonte: https://support.ynab.com/en_us/splitwise-and-ynab-a-guide-H1GwOyuCq.md
- [dedotto] Il modello è una cifra netta in alto, poi una riga per persona con un solo importo colorato, poi il dettaglio al tocco.

### Tricount
- [letto] L'app calcola quanto deve ciascuno. Quando si segna un saldo come pagato, il saldo di tutti torna a 0. Ci sono una semplificazione dei debiti (meno bonifici possibili) e richieste di pagamento direttamente dall'app.
  Fonti: https://tricount.com/en-nl/couples, https://tricount.com/glossary, https://tricount.com/expense-tracker-features/payment-requests
- [letto] Alcune recensioni lodano la nuova interfaccia ma lamentano la perdita di una vista d'insieme e dell'export. Fonte: https://apps.apple.com/app/id349866256 (estratti)
- [dedotto] "Segna come pagato" è il gesto centrale e deve essere un'azione unica e chiara.

### Settle Up
- [letto] Mostra chi dovrebbe pagare la prossima volta per tenere il saldo in pari e riduce al minimo i trasferimenti. Non serve che tutti i membri del gruppo abbiano l'app, e funziona anche offline.
  Fonte: https://apps.apple.com/app/id737534985 (estratti)
- [dedotto] Gli altri membri non usano l'app, proprio come gli amici di Quote Abbonamenti che ricevono solo WhatsApp/SMS. L'interfaccia serve a una sola persona: chi incassa.

### Bobby (tracker abbonamenti)
- [letto] Recensioni: "clean, minimal, easy to use". Lo sviluppatore dice che Bobby sarà sempre "about clean and simple design".
  Personalizzazioni (icone dell'app, modalità scura, font) in un "Visual Pack" a pagamento, separato dal flusso principale.
  Fonti: https://apps.apple.com/us/app/-/id1059152023, https://www.macstories.net/reviews/bobby-subscription-tracking-made-easy/ (estratti)
- [dedotto] Dalla mia conoscenza generale di Bobby, da verificare sugli screenshot: una lista di card, una per abbonamento, con nome, prezzo e giorni al rinnovo, e un totale mensile in alto.

### Rocket Money
- [letto] Abbonamenti e bollette sono divisi in due schede: "Upcoming" (calendario di due settimane in alto, poi una lista ordinata per data di addebito) e "All".
  Le voci senza pagamento nell'ultimo mese finiscono in una lista "Inactive" in fondo. Le opzioni (cancella, rimuovi) stanno dentro il dettaglio della voce, in un menu Options.
  Fonti: https://help.rocketmoney.com/en/articles/3117398-where-can-i-view-my-subscriptions-and-bills, https://help.rocketmoney.com/en/articles/2185531-managing-your-bills-and-subscriptions (estratti)
- [dedotto] Ordinare per scadenza e spostare in fondo ciò che non serve ora riduce il rumore senza togliere funzioni.

### Chronicle (bill organizer)
- [letto] Viene descritta come "refreshingly focused on one thing" e "so minimal and yet gets the job done". La schermata Overview riassume le prossime scadenze, e il dettaglio e lo storico si aprono al tocco.
  Fonti: https://apps.apple.com/ca/story/id1451635788, https://setapp.com/apps/chronicle/customer-reviews (estratti)

### Subtrack / SubTrack'd, ReSubs, TrackMySubs
- [letto] Subtrack ha una "Gorgeous Colorful UI" con widget. SubTrack'd punta su widget piccoli e medi, sulla privacy e su un "renewal strip".
  Fonti: https://apps.apple.com/app/id1519946553, https://apps.apple.com/us/app/subtrackd/id6761031506 (estratti)
- [letto] ReSubs viene lodata come "beautifully designed and clean", e gli utenti chiedono i loghi reali dei servizi (logo.dev). Fonte: https://resubs.featurebase.app/
- [letto] TrackMySubs offre cartelle, un calendario dei "big payment days" e reminder prima della scadenza.
  Fonti: https://www.producthunt.com/products/gabe-alves?launch=trackmysubs, https://www.getapp.com/sales-software/a/trackmysubs/

### Monzo e Revolut (riepiloghi finanziari)
- [letto] Monzo: per il team la semplicità significa "portare ordine nella complessità". La ricerca ha coinvolto più di 1000 clienti, che volevano poter scegliere cosa vedere in Home, cioè riordinare o nascondere pots e conti.
  Fonti: https://www.monzo.com/blog/how-we-built-the-new-home-screen, https://monzo.com/blog/monzo-us-blog/new-home-screen (estratti)
- [letto] Revolut 10 promette una "clear hierarchy and no noise". Gli utenti però contano 23 pulsanti in home, chiedono un menu "More", vogliono il saldo in alto con un font più piccolo e criticano il grafico che ruba spazio.
  Fonti: https://www.revolut.com/blog/post/revolut-10/, https://community.revolut.com/t/ui-overhaul/147896?page=8, https://community.revolut.com/t/pointless-graph/44165

### Apple HIG – Lists and tables (pagina letta per intero)
- [letto] "Keep item text succinct so row content is comfortable to read". Se il testo è lungo, conviene mostrare solo i titoli e mettere il contenuto in una vista di dettaglio.
- [letto] Lo stile grouped usa intestazioni, piè di sezione e spazio per separare i gruppi. Per entrare nel dettaglio di una riga si usa l'indicatore di disclosure (chevron).
  Per le liste di opzioni, il feedback di selezione è un'immagine come una spunta.
  Fonte: https://developer.apple.com/design/human-interface-guidelines/lists-and-tables

## 2. Principi minimal per Quote Abbonamenti (ordinati per impatto)

1. **Una sola cifra in alto.** Mostrare solo "Mancano CHF 30.40", con l'avanzamento come barra sottile o come "12.10 di 42.50".
   I tre numeri affiancati (Da incassare, Incassato, Mancante) sono ridondanti, perché uno si ricava dagli altri due. (Splitwise, Monzo, Revolut)
2. **Una riga per persona, non per abbonamento.** In "Questo mese" ogni persona occupa una riga: nome, totale dovuto, stato, e una sola spunta "ha pagato tutto".
   Il dettaglio per abbonamento si apre al tocco. (Splitwise, Tricount, HIG "list titles only")
3. **Una riga si legge in una riga.** Titolo + una sola riga secondaria corta + l'importo a destra. Mai testo che va a capo su 3-4 righe. (HIG "succinct text")
4. **Il colore indica solo lo stato.** Il rosso solo per "in ritardo" e il verde solo per la spunta. Il resto resta neutro e l'importo in grigio scuro.
   Oggi rosso, verde e arancione compaiono insieme in quasi ogni riga. [dedotto]
5. **Chi ha pagato scende o si comprime.** Le persone in pari scendono in fondo, raccolte in "Pagato (1)" o in grigio chiaro, senza testo barrato.
   In cima restano solo i debitori. (Rocket Money "Inactive" in fondo, filtro saldi aperti di Splitwise)
6. **Un'azione principale per riga.** Spunta per "pagato" e swipe o menu per "Invia promemoria WhatsApp/SMS". Niente righe-form ("Numero / Aggiungi il numero di Giulia") dentro la lista. (HIG, Rocket Money "Options")
7. **Uno stato "tutto a posto" celebrativo e vuoto.** Quando tutti hanno pagato si vede solo "Tutti in pari ✓" e nient'altro. (concept Splitwise "settled up")
8. **Le date dicono quanto manca.** "tra 5 giorni" o "6 g di ritardo" al posto di "Scaduto il gio 3 dic · in ritardo di 6 giorni". [dedotto, Bobby/Rocket Money ordinano per scadenza]
9. **Meno schede in basso: da 5 a 3.** Questo mese · Abbonamenti · Altro (dentro Altro: Statistiche, Promemoria, Impostazioni).
   I promemoria sono una proprietà dell'abbonamento, non una sezione a sé. (Revolut "More", Chronicle "focused on one thing") [dedotto]
10. **Le statistiche in un solo numero più un dettaglio opzionale.** "La tua parte CHF 37.42/mese · risparmi CHF 509/anno". La torta e le barre vanno dietro un tocco, perché i grafici rubano spazio. (critiche a Revolut)
11. **Personalizzazione nascosta e ridotta.** Un tema chiaro/scuro di sistema e un solo colore d'accento. Temi decorativi (Sakura, Stelle…) come extra in fondo alle impostazioni o rimossi. (Bobby li tiene in un "Visual Pack" separato)
12. **Un'icona alla volta, sempre uguale.** Le icone di categoria si ripetono identiche per tipi diversi: Netflix e Disney hanno la stessa icona "Video".
    Meglio l'iniziale del servizio in un cerchio neutro, o il logo reale. (richiesta degli utenti ReSubs) [dedotto]
13. **Moduli progressivi.** La scheda abbonamento chiede solo nome, prezzo e persone, mentre tipo, periodicità e data di inizio stanno in "Altre opzioni". La griglia delle 9 categorie è troppo grande per un dato secondario. [dedotto]
14. **Niente testi esplicativi fissi.** Le legende ("Pieno = …, tratteggiato = …") e le note ("Nella versione web le notifiche…") vanno mostrate una volta sola o come ⓘ. [dedotto]
15. **Tipografia a due pesi.** Titolo grande solo nell'intestazione, poi testo normale e secondario. Grassetto solo per l'importo totale. [dedotto, stile grouped HIG]

## 3. Da togliere o nascondere (riferito alle foto in `agenti/prima/`)

**1-questo-mese.png**
- Togliere la riga a tre colonne Da incassare / Incassato / Mancante e lasciare una sola cifra più una barra.
- Togliere "2 persone sono in ritardo" come riga separata: è già visibile dalle righe rosse.
- Togliere il testo barrato e "Pagato il gio 3 dic" ripetuto su ogni abbonamento pagato. Comprimere Giulia in una sola riga "Giulia · pagato".
- Spostare "Rata mensile (si paga all'anno)" nel dettaglio dell'abbonamento.
- Spostare la riga "Numero · Aggiungi il numero di Giulia" nella scheda della persona, o chiederla solo al primo invio WhatsApp.
- Accorciare "Scaduto il gio 3 dic · in ritardo di 6 giorni", ripetuto 3 volte per Luca: basta uno stato sull'intestazione di Luca.
- Lasciare il testo "Oggi" + frecce, ma valutare lo swipe tra i mesi (dedotto).

**2-abbonamenti.png**
- Ridurre la riga secondaria a "Con Giulia, Luca · CHF 4.95" e spostare nel dettaglio "≈ CHF 8.25 al mese · rate mensili · rinnovo a marzo · Rinnovo lun 15 mar · avviso mer 10 feb".
- Mostrare "Prova gratuita fino a…" come piccolo badge, non come riga arancione.
- Lasciare il totale in fondo, ma con una sola cifra ("La tua parte CHF 37.42/mese").

**3-scheda-abbonamento.png**
- Comprimere la griglia "Tipo" con 9 icone grandi in un selettore a una riga o in "Altre opzioni".
- Rendere breve o eliminare la nota "Dal mercoledì 1 luglio 2026. L'addebito è il 1 di ogni mese".

**4-statistiche.png**
- Lasciare solo la card "La tua parte" con il risparmio. Torta per tipo, barre degli ultimi 6 mesi e "Puntualità" vanno in un "Vedi dettagli", o si toglie la puntualità.
- Rimuovere la frase "In tutto gli abbonamenti costano ≈ …", che duplica Abbonamenti.

**5-promemoria.png**
- Rimuovere il calendario mensile completo, la sua legenda e "Già passati a dicembre". Basta "Prossimo promemoria: 3 gen, 09:00" con l'interruttore.
- Mostrare il banner web sulle notifiche una sola volta.
- Spostare l'intera scheda dentro Impostazioni o dentro ogni abbonamento.

**6-impostazioni.png e 7/8/9 (temi)**
- Raccogliere i 7 temi illustrati, la fila di icone di anteprima, i 12 colori e lo "Sfondo" in una sottopagina "Aspetto".
- Ridurre l'aspetto predefinito a chiaro/scuro di sistema più un accento.
- Rimuovere le decorazioni del tema Sakura (fiori sopra il titolo e le frecce, in 8-sakura.png), che riducono la leggibilità dei numeri.

**Barra inferiore**
- Passare da 5 a 3 voci (vedi principio 9).
