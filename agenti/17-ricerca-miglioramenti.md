# 17 · Ricerca: cosa migliorerebbe di più Remabo

Data: 25 dicembre 2026. Vincoli: niente account, niente server, dati sul telefono, stile minimale.

**Come leggere le fonti.** Vengono dai riassunti della ricerca web (schede store, pagine dei produttori), senza aprire e controllare le pagine: `subziez.com` e `renewreminder.com` non sono raggiungibili da questa sessione (vanno consentiti nelle impostazioni di rete). L'ordine per valore e lo sforzo sono una mia stima, non dati d'uso.

**Cosa manca oggi** (controllato nel codice): nessun avviso di backup (c'è solo la data in Impostazioni), `allowBackup="false"` su Android, nessun calendario `.ics`, nessuna condivisione verso l'app, nessun widget. La spunta è pagato / non pagato.

## Proposte, per valore

### 1. Backup che non si dimentica
- **Cosa:** in Questo mese una riga discreta "Ultimo backup 2 mesi fa · Salva" (un tocco). Poi, su Android, copia automatica in una cartella scelta dall'utente.
- **Chi:** [Subscription Tracker: Renewals](https://apps.apple.com/app/id6749521313) fa il backup automatico su iCloud Drive (serve l'account Apple); [PayClear](https://www.producthunt.com/products/payclear-2) offre solo l'esportazione JSON, senza account.
- **Perché qui:** senza server, telefono perso o dati cancellati significa perdere chi ha pagato. È il rischio più grave.
- **Sforzo:** piccolo (avviso); medio (copia automatica). **Server/account:** no.

### 2. "Ha pagato in anticipo"
- **Cosa:** sulla persona, "Paga più mesi" (3, 6, 12) che segna insieme i mesi futuri. In un secondo tempo, importo libero con resto a credito.
- **Chi:** gli splitter registrano rimborsi e saldi, per esempio [Tricount](https://apps.apple.com/us/app/tricount/id349866256) e [Splid](https://apps.apple.com/gb/app/splid-split-group-bills/id991473495). Non ho trovato un tracker di abbonamenti con il credito prepagato.
- **Perché qui:** chi dà i soldi per un anno oggi va spuntato mese per mese con ›.
- **Sforzo:** medio (mesi interi); grande (importo libero: cambia il modello dei pagamenti su tre piattaforme). **Server/account:** no.

### 3. Estratto per persona
- **Cosa:** dal nome, "Riepilogo": ultimi 12 mesi, pagati e mancanti, totale. Si condivide come testo.
- **Chi:** [Splid](https://apps.apple.com/gb/app/splid-split-group-bills/id991473495) esporta riepiloghi PDF ed Excel (Excel a pagamento).
- **Perché qui:** risolve il "ma io avevo pagato" senza che l'amico installi nulla. Oggi il CSV è unico per tutti e contiene solo i pagamenti fatti.
- **Sforzo:** piccolo. **Server/account:** no.

### 4. Scadenze nel calendario del telefono (.ics)
- **Cosa:** "Aggiungi al calendario" per promemoria mensile, rinnovo, disdetta e fine prova. Con l'opzione senza nomi né importi.
- **Chi:** [SubTrackr](https://newreleases.io/project/github/bscott/subtrackr/release/v0.4.5) e [SubTracker](https://subtracker.io/handbook) esportano `.ics`.
- **Perché qui:** sul web le notifiche programmate non ci sono; il calendario avvisa anche ad app chiusa.
- **Sforzo:** piccolo. **Server/account:** no (solo file, niente calendario "in abbonamento").

### 5. Aumento di prezzo spiegato nel messaggio
- **Cosa:** una riga nel messaggio WhatsApp/SMS: "Da marzo Netflix: CHF 6.50 (prima 5.75)".
- **Chi:** [Subkept](https://subkept.com/best/subscription-tracker-apps/) avvisa degli aumenti (fonte del produttore stesso).
- **Perché qui:** l'app conosce già il "nuovo prezzo" e lo mostra a te, non a chi deve pagarlo.
- **Sforzo:** piccolo (più le 5 lingue). **Server/account:** no.

### 6. Link di pagamento con l'importo già dentro
- **Cosa:** se "Dove ricevere i soldi" è un link PayPal.Me, il messaggio aggiunge l'importo (`.../12.80CHF`).
- **Chi:** formato documentato da [PayPal](https://www.paypal.com/au/cshelp/article/what-is-paypalme-help432).
- **Perché qui:** un tocco per chi paga, meno importi sbagliati.
- **Sforzo:** piccolo. **Server/account:** nessuno per Remabo, ma serve un **account PayPal** per chi usa il link.

### 7. Condividere una ricevuta verso Remabo
- **Cosa:** da Mail, PDF o foto: Condividi › Remabo apre il modulo già compilato.
- **Chi:** [Sentinel](https://apps.apple.com/us/app/-/id6754334446) lo fa con le mail; [Cutty](https://apps.apple.com/app/id6504582511) legge PDF, schermate e testo sul dispositivo.
- **Perché qui:** la lettura della ricevuta c'è già; si toglie il copia e incolla. Serve solo quando si aggiunge un abbonamento, quindi è raro.
- **Sforzo:** medio (Android e iOS; non sulla PWA iPhone). **Server/account:** no.

### 8. Widget "da incassare"
- **Cosa:** totale del mese e chi manca; il tocco apre l'app. Importi nascosti se c'è il blocco.
- **Chi:** [Chronicle](https://chronicleapp.com/introducing-interactive-widgets/) segna pagato dal widget, con conferma nell'app.
- **Perché qui:** si vede chi manca senza aprire l'app.
- **Sforzo:** grande (due widget nativi; niente web). **Server/account:** no.

### 9. QR-fattura svizzera nel promemoria
- **Cosa:** immagine con QR e importo, da pagare con l'app della banca.
- **Chi:** standard [SIX](https://www.six-group.com/dam/download/banking-services/standardization/qr-bill/ig-qr-bill-v2.4-en.pdf); dati richiesti spiegati da [PostFinance](https://developer.postfinance.ch/en/support/payments/invoices/qr-bill-explained.html). Non ho trovato app di quote che lo facciano.
- **Perché qui:** utile solo a chi riceve su IBAN CH/LI. Da provare prima con un utente vero: il QR contiene nome e indirizzo di chi incassa.
- **Sforzo:** medio-grande (generatore QR senza librerie). **Server/account:** no (serve un conto bancario).

## Da non fare

1. **Collegare banca o e-mail per trovare gli abbonamenti** (come [Rocket Money](https://aitakescare.com/blog/apps-that-track-subscriptions) o [Pausely](https://apps.apple.com/app/id6759973158)): richiede account, permessi e quasi sempre un server.
2. **Gruppo online condiviso con gli amici** (link dal vivo di [Tricount](https://apps.apple.com/us/app/tricount/id349866256), sincronizzazione di [Splid](https://apps.apple.com/gb/app/splid-split-group-bills/id991473495)): richiede un **server**, contro la promessa dell'app. L'estratto (proposta 3) copre il bisogno principale.
3. **Diventare uno splitter generico** (cene, viaggi, semplificazione dei debiti, come [Splitwise](https://apps.apple.com/us/app/splitwise/id458023433)): app affollate, e Remabo perderebbe la sua semplicità.

## Da dove partire
Avviso di backup, estratto per persona e `.ics`: tre lavori piccoli, senza cambiare il modello dei dati.
