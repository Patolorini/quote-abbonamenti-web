# Remabo (web)

Web app per tenere traccia degli abbonamenti condivisi (Spotify, Netflix…): chi ti deve quanto ogni mese, chi ha già pagato, promemoria con il messaggio già pronto per WhatsApp o SMS.

Funziona sul telefono come un'app vera: si aggiunge alla schermata Home e funziona anche offline. I dati restano **solo sul tuo dispositivo** (nessun server, nessun account).

Inserimento rapido: in "Nuovo abbonamento", **Scegli dal catalogo** o **Incolla una ricevuta** compilano il modulo; controlli e salvi tu (il testo incollato non viene salvato né inviato).

## Metterla nella schermata Home dell'iPhone
1. Apri il link della pagina in **Safari**.
2. Tocca **Condividi** (il quadrato con la freccia) › **Aggiungi alla schermata Home** › **Aggiungi**.
3. Aprila dall'icona: si apre a schermo intero, come un'app.

Su Android: Chrome › menu ⋮ › **Aggiungi a schermata Home** (oppure usa l'APK).

## Pubblicarla con GitHub Pages
Settings › Pages › Source: **Deploy from a branch** › Branch **main**, cartella **/ (root)** › Save. Dopo un minuto la pagina è su `https://<utente>.github.io/quote-abbonamenti-web/`.

## Note
- Esporta ogni tanto un **backup** (Impostazioni › Backup): se cancelli i dati di Safari o l'app dalla Home, i dati vanno persi.
- Nella versione web non ci sono notifiche programmate né blocco con Face ID: per quelle serve l'app nativa.

## Lingue
Italiano, English, Deutsch (svizzero), Français (svizzero) e Español. Su web e Android si sceglie in Impostazioni › Lingua (di base segue il telefono); sull'iPhone segue la lingua di sistema. I messaggi agli amici e le notifiche escono nella lingua dell'app. Le traduzioni stanno in `lingue/` (`fonte-it.json` è la fonte; `node lingue/controlla.js` le verifica).

Il video tutorial c'è in ogni lingua: `tutorial.mp4` (italiano) e `tutorial-<en|de|fr|es>.mp4`; l'app web e quella Android aprono quello della lingua in uso e, se non si apre, quello italiano (l'app iPhone ha ancora solo quello italiano). Si registrano con `NODE_PATH=$(npm root -g) node video/registra.js <lingua> [file-uscita.mp4]` (servono Playwright con Chromium e ffmpeg): senza file d'uscita si scrive `tutorial-<lingua>.mp4`; per l'italiano il file va sempre indicato, così non si sovrascrive per sbaglio.

## File
- `index.html` — tutta l'app (HTML, CSS e JavaScript, nessuna libreria esterna)
- `manifest.webmanifest`, `icons/` — nome e icone per la schermata Home
- `sw.js` — funzionamento offline
- `tutorial*.mp4`, `video/` — il video tutorial nelle cinque lingue e lo script che lo registra
