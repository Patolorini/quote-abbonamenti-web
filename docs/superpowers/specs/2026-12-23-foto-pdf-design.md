# Remabo 4.1: leggere una ricevuta da foto o PDF

Data: 2026-12-23. Stato: **approvato dall'utente il 2026-12-24**, con due aggiunte (sezione "Foto illeggibile e dati mancanti") e la soglia della prova.
Si appoggia alla 4.0 (`2026-12-14-inserimento-rapido-design.md`): stesso pannello, stesso lettore di testo, stesso modulo.

## Intento e perché

Con la 4.0 l'utente incolla il testo di una ricevuta. Con foto e PDF dovrebbe copiare il testo a mano. La 4.1 lo fa l'app: si sceglie il file, il testo entra da solo, si controlla e si salva.
L'utente ha chiesto: nessun copia e incolla, su tutti i telefoni (iPhone 16, Samsung S24) e sul web.

## Cosa vede l'utente

1. In "Nuovo abbonamento" il pulsante "Incolla una ricevuta" diventa **"Leggi una ricevuta"** (scelta di chi scrive: "incolla" non fa pensare a foto e PDF).
2. Nel pannello, sopra la casella di testo: **"Scegli foto o PDF"**.
3. Mentre legge: "Sto leggendo…" con avanzamento e "Annulla".
4. Il testo letto compare nella casella (si può correggere) e l'app preme "Leggi" da sola: compare il riquadro "Ho trovato".
5. Sotto il riquadro, se il testo viene da una foto: "Letto da una foto: controlla l'importo."
6. "Usa questi dati" compila il modulo. **Salva** lo preme sempre l'utente.

## Foto illeggibile e dati mancanti (richiesta dell'utente)

**Foto illeggibile** (il lettore non trova né il nome né l'importo): avviso "Non riesco a leggere la foto: rifalla, più dritta, con più luce e da vicino." e pulsante "Scegli un'altra foto". La foto si rifà con la fotocamera del telefono: un pulsante "Scatta" dentro l'app chiederebbe un nuovo permesso su iPhone, quindi non c'è (scelta di chi scrive). Per un PDF illeggibile: "Non riesco a leggere il file: scegline un altro o compila a mano."

**Dati mancanti** (foto, PDF e anche testo incollato): il riquadro "Ho trovato" dice cosa manca; dopo "Usa questi dati" il modulo si apre sulla **prima casella da riempire**, nell'ordine Nome, Costo, Periodo, "Dal giorno". Le caselle mancanti sono segnate con "Da compilare"; il segno sparisce quando si scrive o si cambia il valore. Conta come mancante: nome non trovato; importo non trovato o in valuta diversa da CHF; periodo non trovato e non dato dal catalogo; giorno non trovato. Se non manca niente, il fuoco va sul Costo come oggi.

## Obiettivi

- Foto (JPEG, PNG; HEIC dove il telefono lo apre) e PDF, sia con testo sia fatti di sola immagine.
- Lingue lette: italiano, tedesco, francese, inglese.
- Una ricevuta fotografata storta, in ombra o di traverso (anche 90°) si legge.
- Funziona senza internet (sul web: dopo il primo uso).
- Chi non usa la funzione non ha l'app più lenta ad aprirsi.

## Non obiettivi

Fotocamera dentro l'app (si scatta con la fotocamera del telefono, poi si sceglie la foto; sul web il selettore del telefono può offrirla da sé); lettura in spagnolo delle foto; più abbonamenti da un solo documento; estratti conto; scrittura a mano; tenere il file allegato all'abbonamento.

## Anti-obiettivi (cose che farebbero fallire il lavoro)

- Salvare senza che l'utente controlli.
- Mandare file o testo online.
- Nuovi permessi sul telefono.
- Cambiare il formato del backup; toccare PIN, blocco, notifiche o dati esistenti.

## Vincoli

- File, immagine e testo vivono solo in memoria e si cancellano chiudendo il pannello (come il testo incollato oggi).
- Gli importi restano limitati come oggi; valuta diversa da CHF: avviso, nessuna conversione.
- Ogni testo nuovo tradotto in en, de (senza ß), fr, es. Accessibilità come nel resto dell'app (nome sui pulsanti, avanzamento annunciato, bersagli ≥ 40 px).
- La scelta del file non deve far scattare il blocco con codice né chiudere il foglio. Android: la stessa "uscita voluta" dell'importazione del backup (5 minuti). Web: quella esistente vale solo 60 secondi, per questo selettore va allungata. iPhone: il meccanismo non c'è e probabilmente non serve (il selettore di sistema non manda l'app in secondo piano): da verificare sul telefono.
- Versione 4.1; Android versionCode 40, stessa chiave; cache del sito `quote-v43`.

## Strade considerate

| Strada | Cosa dà | Costo |
|---|---|---|
| A: solo iPhone | foto e PDF con le funzioni di Apple | peso quasi nullo; Samsung e web senza novità |
| **B: ovunque (scelta)** | foto e PDF su tutti | Samsung e web +circa 12 MB (motore di lettura e 4 lingue) |
| C: iPhone tutto, altrove solo PDF | foto automatiche solo su iPhone | +circa 2 MB |

Scelta dall'utente il 2026-12-23: **B**, perché vuole la lettura automatica anche sulle foto del Samsung.

## Cosa si è già provato (2026-12-23, codice usa e getta)

- Chromium, pagina `file://`, senza server né rete: motore Tesseract 7 avviato da uno script locale; 84 foto finte (12 ricevute, 7 difetti). Con la pulizia della foto: importo giusto 82, periodo 84, giorno 83, nome 77, tutto giusto 75; meno di un secondo a foto su un computer.
- Pulizia che ha funzionato: lato lungo 1600, grigio, via lo sfondo sfocato (ombre e grana), raddrizzamento entro ±15°. Senza pulizia le foto scure e sgranate richiedevano fino a 90 secondi e uscivano illeggibili.
- PDF: pdf.js 6 (versione "legacy", impacchettata come script normale, lavoratore da blob) legge da `file://` il testo di un PDF e disegna la pagina di un PDF-foto.
- Errori visti: righe di scarti in cima prese per nome; un importo sbagliato (subtotale) quando la riga del totale non si leggeva.
- **Non provato:** WebView di Android, velocità sul telefono, foto vere, Safari, lettura su iPhone.

## Il come

**Web e Android (stesso codice).**
- Cartella `ocr/`: motore Tesseract (`tesseract.js` 7 + core LSTM, SIMD e non SIMD se serve), lingue ita/deu/fra/eng, pdf.js. Tutto caricato con `<script>` solo al primo uso, mai all'avvio. I file si generano con uno script da versioni npm fissate e si tengono nel repository (il sito è servito da lì), con le licenze (Apache 2.0).
- Sito: al primo uso si scaricano circa 12 MB (avviso: "La prima volta scarico il lettore"); poi restano in una cache propria, che gli aggiornamenti dell'app non cancellano. Oggi `sw.js` cancella ogni cache `quote-*` a ogni versione e salva tutto in quella: `ocr/` va servito "prima dalla cache" da una cache con altro prefisso (`lettore-…`) e versione propria. Al primo uso si scaricano insieme le parti per foto e per PDF.
- Android: i file stanno nell'APK. Serve `onShowFileChooser` in `MainActivity.java` perché oggi l'APK non apre il selettore di file della pagina; deve chiamare `markInternalLeave()` e rispondere sempre, anche se si annulla. `build.sh` deve copiare anche `ocr/`.
- Il testo di un PDF si usa direttamente; se la pagina non ha testo si disegna e si legge come una foto. Si leggono al massimo le prime 3 pagine.
- Foto di traverso (90°/270°) o capovolte: si provano le rotazioni su una copia piccola e si tiene quella che si legge meglio (niente dati aggiuntivi di orientamento). Da includere nella prova sul telefono, perché allunga i tempi.
- Dalla lettura di una foto si scartano le righe senza parole o numeri veri, prima di passarle al lettore.
- Il lettore di testo (`leggiRicevuta`) non cambia, salvo correzioni emerse dalle prove.

**iPhone.** Funzioni di Apple: `PhotosPicker` e `fileImporter` per scegliere, Vision per le foto, PDFKit per il testo dei PDF. Nessuna libreria aggiunta. Il testo passa a `Ricevuta.swift`.

**Errori da mostrare** (in chiaro, dentro il pannello): non riesco a leggere il testo (prova una foto più dritta e chiara, o incolla il testo); PDF protetto da password; formato non supportato; file troppo grande (oltre 20 MB); lettore non scaricato (sito senza rete al primo uso).

**Primo passo del lavoro, prima di tutto il resto:** un APK di prova con il solo lettore, da installare sull'S24. Si installa **accanto** all'app vera (nome di pacchetto diverso, chiave usa e getta, stesse impostazioni della WebView), quindi non tocca i dati.
**Soglia per andare avanti** (confermata): su circa 10 ricevute vere dell'utente, comprese alcune di traverso, importo giusto in almeno 8 e in genere meno di 10 secondi l'una. Se non va, ci si ferma e si ridiscute.

**Prove.** Una parte delle foto finte diventa prova fissa in `test/`: importo giusto in almeno 9 casi su 10. Ogni prova dura al massimo 5 minuti. Sull'iPhone le stesse foto nella CI.

## Lasciato a chi costruisce

Disposizione precisa nel pannello; come mostrare l'avanzamento; soglie della pulizia; nomi dei file in `ocr/`.

## Scelte di chi scrive, da confermare leggendo

1. Il pulsante cambia nome in "Leggi una ricevuta".
2. Le foto in spagnolo non si leggono (aggiungerlo: circa +2 MB).
3. Al massimo 3 pagine di PDF e 20 MB.
4. Sempre l'avviso "controlla l'importo" per le foto.
5. La 4.1 si costruisce sopra la 4.0: se la 4.0 non è ancora pubblicata, esce direttamente la 4.1.
