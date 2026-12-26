// Registra il video "Come funziona": l'app vera dentro l'iPhone di video/studio.html, con la stessa scaletta in ogni lingua.
// Uso:  NODE_PATH=$(npm root -g) node video/registra.js <it|en|de|fr|es> [file-uscita.mp4]
// Senza file d'uscita si scrive tutorial-<lingua>.mp4. L'italiano (tutorial.mp4) si scrive solo se il file è indicato, per non rifarlo per sbaglio.
// Serve: node con playwright (chromium) e ffmpeg. Data fissata al 19 novembre 2026 per avere sempre le stesse schermate.
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
// lingua del video: il locale decide la lingua dell'app (impostazione "Automatica") e il formato dei campi data
const LOCALI = { it: "it-CH", en: "en-GB", de: "de-CH", fr: "fr-CH", es: "es-ES" };
const LINGUA = process.argv[2], LOCALE = LOCALI[LINGUA];
if (!LOCALE || (LINGUA === "it" && !process.argv[3])) {
  console.error("Uso: node video/registra.js <it|en|de|fr|es> [file-uscita.mp4]   (per l'italiano il file d'uscita è obbligatorio)");
  process.exit(1);
}
const OUT = path.resolve(process.argv[3] || path.join(ROOT, `tutorial-${LINGUA}.mp4`));

// Scritte del video. {testo italiano} dentro una frase = il nome che l'app mostra in quella lingua (pulsanti, voci di menu).
// Titolo su una riga; titolo + sottotitolo non molto più lunghi che in italiano, altrimenti il video si allunga (vedi "leggibile").
const TESTI = {
  it: {
    intro: "Gli abbonamenti che dividi<br>con gli amici,<br>sempre sotto controllo.",
    problema: ["Il problema", "Paghi tu Spotify, Netflix, iCloud…", "Gli amici ti devono<br>la loro parte.", "Ma chi ha già pagato?<br>E quanto manca?", "Remabo tiene il conto<br>al posto tuo."],
    mese: ["Questo mese", "Il mese in un colpo d'occhio", "In alto: quanto devi incassare, quanto è arrivato e quanto manca."],
    debiti: ["Questo mese", "Chi ti deve dei soldi", "Sotto, ogni amico con i suoi abbonamenti. In rosso, i ritardi."],
    aggiungi: ["Aggiungere", "Aggiungi un abbonamento", "Tocca il +. Il modo più veloce è «{Scegli dal catalogo}»."],
    cerca: ["Catalogo", "Cerca il servizio e toccalo", "Nome, tipo e ogni quanto si paga si compilano da soli."],
    prezzo: ["Catalogo", "Il prezzo lo scrivi tu", "Il catalogo non ha prezzi: metti quello che paghi."],
    persone: ["Aggiungere", "Scegli con chi lo dividi", "Aggiungi le persone, basta il nome. Poi un tocco divide il costo in parti uguali."],
    divisione: ["Aggiungere", "La divisione è automatica", "22.95 diviso 3 fa 7.65 a testa, anche per te."],
    ricevuta: ["Ricevuta", "Oppure incolla una ricevuta", "Hai l'email o l'SMS dell'abbonamento? Copia il testo e incollalo qui."],
    testoRicevuta: "Da: Disney+\nGrazie, il tuo abbonamento è attivo.\nTotale: CHF 12.90 al mese\nProssimo addebito: 3 dicembre 2026",
    trovato: ["Ricevuta", "Controlla cosa ha trovato", "Nome, prezzo e giorno di addebito. Il testo resta sul tuo telefono."],
    salva: ["Ricevuta", "Poi tocchi tu «{Salva}»", "Il modulo è già compilato: controllalo. L'app non salva mai da sola."],
    pagamenti: ["Pagamenti", "Quando ti pagano, un tocco", "Tocca il cerchio accanto al nome: il totale da incassare si aggiorna."],
    scrivere: ["Chiedere i soldi", "Scrivere agli amici è facile", "Per chi non ha pagato: messaggio già pronto per WhatsApp o SMS."],
    ricevere: ["Chiedere i soldi", "Dove vuoi ricevere i soldi?", "Scrivilo una volta nelle {Impostazioni}: numero, IBAN o link. Finisce in ogni messaggio."],
    messaggio: "Messaggio per Luca",
    promemoria: ["Promemoria", "Non devi ricordarti niente", "Scegli un giorno del mese: Remabo ti avvisa quando c'è da incassare."],
    dati: ["Solo tuo", "I tuoi dati restano con te", "Nessun account, nessun server. Blocco con volto, impronta o codice."],
    esporta: ["I tuoi file", "Salva una copia dei dati", "Tocca «{Esporta backup}» e scegli dove tenerla: sul telefono o nel cloud."],
    importa: ["I tuoi file", "Riprendere una copia", "«{Importa backup}» sostituisce i dati attuali con quelli del file. Telefono nuovo? Tieni la copia nel cloud o sul computer."],
    excel: ["I tuoi file", "L'elenco per Excel", "«{Esporta pagamenti per Excel (CSV)}» salva chi ha pagato, cosa e quando."],
    file: { dove: "Dove salvare il file?", telefono: "Sul telefono", cloud: "Nel cloud", salvato: "Salvato sul telefono", quale: "Scegli il file" },
    stile: ["Il tuo stile", "E scegli il tuo stile", "Temi colorati e animati, chiari o scuri."],
    fine: ["Tutto qui.", "Rivedi questo video quando vuoi<br>in {Impostazioni} › {Aiuto}."],
  },
  en: {
    intro: "The subscriptions you<br>share with friends,<br>always under control.",
    problema: ["The problem", "You pay for Spotify, Netflix, iCloud…", "Your friends owe you<br>their share.", "But who has paid?<br>And what's still owed?", "Remabo keeps track<br>so you don't have to."],
    mese: ["This month", "Your month at a glance", "At the top: what you're owed, what has arrived and what's missing."],
    debiti: ["This month", "Who owes you money", "Below, each friend and their subscriptions. Late payments in red."],
    aggiungi: ["Adding", "Add a subscription", "Tap +. The quickest way is “{Scegli dal catalogo}”."],
    cerca: ["Catalog", "Find the service and tap it", "Name, type and billing period fill in by themselves."],
    prezzo: ["Catalog", "You type the price", "The catalog has no prices: enter what you pay."],
    persone: ["Adding", "Choose who shares it", "Add people, just their names. Then one tap splits the cost equally."],
    divisione: ["Adding", "The split is automatic", "22.95 split 3 ways is 7.65 each, you included."],
    ricevuta: ["Receipt", "Or paste a receipt", "Got the subscription email or SMS? Copy the text and paste it here."],
    testoRicevuta: "From: Disney+\nThanks, your subscription is active.\nTotal: CHF 12.90 per month\nNext charge: 3 December 2026",
    trovato: ["Receipt", "Check what it found", "Name, price and billing day. The text stays on your phone."],
    salva: ["Receipt", "Then you tap “{Salva}”", "The form is filled in: check it. The app never saves on its own."],
    pagamenti: ["Payments", "When they pay, one tap", "Tap the circle next to the name: the total to collect updates."],
    scrivere: ["Getting paid", "Messaging friends is easy", "Someone hasn't paid? A message is ready for WhatsApp or SMS."],
    ricevere: ["Getting paid", "How do you want to be paid?", "Write it once in {Impostazioni}: number, IBAN or link. It goes in every message."],
    messaggio: "Message for Luca",
    promemoria: ["Reminders", "Nothing to remember", "Pick a day of the month: Remabo tells you when it's time to collect."],
    dati: ["Only yours", "Your data stays with you", "No account, no server. Lock with face, fingerprint or passcode."],
    esporta: ["Your files", "Save a copy of your data", "Tap “{Esporta backup}” and choose where to keep it: phone or cloud."],
    importa: ["Your files", "Bring a copy back", "“{Importa backup}” replaces your current data with the file’s. New phone? Keep the copy in the cloud or on a computer."],
    excel: ["Your files", "A list for Excel", "“{Esporta pagamenti per Excel (CSV)}” saves who paid, for what and when."],
    file: { dove: "Where to save the file?", telefono: "On the phone", cloud: "In the cloud", salvato: "Saved on the phone", quale: "Choose the file" },
    stile: ["Your style", "And pick your style", "Colorful, animated themes, light or dark."],
    fine: ["That's all.", "Watch this video anytime<br>in {Impostazioni} › {Aiuto}."],
  },
  de: {
    intro: "Die Abos, die du<br>mit Freunden teilst,<br>immer im Griff.",
    problema: ["Das Problem", "Du zahlst Spotify, Netflix, iCloud…", "Deine Freunde schulden<br>dir ihren Anteil.", "Aber wer hat bezahlt?<br>Und wie viel fehlt?", "Remabo behält für dich<br>den Überblick."],
    mese: ["Dieser Monat", "Der Monat auf einen Blick", "Oben: was du einziehst, was schon da ist und was noch fehlt."],
    debiti: ["Dieser Monat", "Wer dir Geld schuldet", "Darunter alle Freunde mit ihren Abos. Verspätungen in Rot."],
    aggiungi: ["Hinzufügen", "Ein Abo hinzufügen", "Tippe auf +. Am schnellsten: «{Scegli dal catalogo}»."],
    cerca: ["Katalog", "Dienst suchen und antippen", "Name, Art und Zahlungsrhythmus füllen sich von selbst aus."],
    prezzo: ["Katalog", "Den Preis gibst du ein", "Der Katalog hat keine Preise: Trag ein, was du zahlst."],
    persone: ["Hinzufügen", "Mit wem teilst du es?", "Personen hinzufügen, der Name genügt. Ein Fingertipp teilt die Kosten gleich auf."],
    divisione: ["Hinzufügen", "Geteilt wird automatisch", "22.95 durch 3 sind 7.65 pro Person, auch für dich."],
    ricevuta: ["Quittung", "Oder eine Quittung einfügen", "E-Mail oder SMS zum Abo? Text kopieren und hier einfügen."],
    testoRicevuta: "Von: Disney+\nDanke, dein Abo ist aktiv.\nBetrag: CHF 12.90 pro Monat\nNächste Abbuchung: 3. Dezember 2026",
    trovato: ["Quittung", "Prüfe, was erkannt wurde", "Name, Preis und Abbuchungstag. Der Text bleibt auf deinem Handy."],
    salva: ["Quittung", "Dann tippst du «{Salva}»", "Das Formular ist ausgefüllt: Prüfe es. Die App speichert nie selbst."],
    pagamenti: ["Zahlungen", "Bezahlt? Einmal antippen", "Tippe auf den Kreis neben dem Namen: Der offene Betrag passt sich an."],
    scrivere: ["Geld anfragen", "Freunden schreiben ist leicht", "Noch nicht bezahlt? Die Nachricht für WhatsApp oder SMS ist bereit."],
    ricevere: ["Geld anfragen", "Wohin soll das Geld?", "Einmal in den {Impostazioni} notieren: Nummer, IBAN oder Link. Steht in jeder Nachricht."],
    messaggio: "Nachricht an Luca",
    promemoria: ["Erinnerungen", "An nichts denken müssen", "Wähle einen Tag im Monat: Remabo meldet sich, wenn Geld fällig ist."],
    dati: ["Nur deins", "Deine Daten bleiben bei dir", "Kein Konto, kein Server. Sperre: Gesicht, Fingerabdruck oder Code."],
    esporta: ["Deine Dateien", "Sichere deine Daten", "Tippe auf «{Esporta backup}» und wähle den Ort: Handy oder Cloud."],
    importa: ["Deine Dateien", "Eine Kopie zurückholen", "«{Importa backup}» ersetzt die jetzigen Daten durch jene aus der Datei. Neues Handy? Behalte die Kopie in der Cloud oder am Computer."],
    excel: ["Deine Dateien", "Die Liste für Excel", "«{Esporta pagamenti per Excel (CSV)}» speichert, wer was wann bezahlt hat."],
    file: { dove: "Wo die Datei sichern?", telefono: "Auf dem Handy", cloud: "In der Cloud", salvato: "Auf dem Handy gesichert", quale: "Datei auswählen" },
    stile: ["Dein Stil", "Und wähle deinen Stil", "Farbige, animierte Designs, hell oder dunkel."],
    fine: ["Das war's.", "Schau das Video jederzeit unter<br>{Impostazioni} › {Aiuto} an."],
  },
  fr: {
    intro: "Les abonnements partagés<br>avec tes amis,<br>toujours sous contrôle.",
    problema: ["Le problème", "Tu paies Spotify, Netflix, iCloud…", "Tes amis te doivent<br>leur part.", "Mais qui a déjà payé\u00a0?<br>Et combien manque-t-il\u00a0?", "Remabo fait les comptes<br>à ta place."],
    mese: ["Ce mois", "Le mois en un coup d'œil", "En haut\u00a0: à encaisser, déjà reçu et ce qui manque encore."],
    debiti: ["Ce mois", "Qui te doit de l'argent", "En dessous, chaque ami et ses abonnements. Les retards en rouge."],
    aggiungi: ["Ajouter", "Ajoute un abonnement", "Touche +. Le plus rapide\u00a0: «\u00a0{Scegli dal catalogo}\u00a0»."],
    cerca: ["Catalogue", "Cherche le service, touche-le", "Nom, type et rythme de paiement se remplissent tout seuls."],
    prezzo: ["Catalogue", "Le prix, c'est toi qui l'écris", "Le catalogue n'a pas de prix\u00a0: mets ce que tu paies."],
    persone: ["Ajouter", "Choisis avec qui partager", "Ajoute les personnes, le nom suffit. Un geste partage à parts égales."],
    divisione: ["Ajouter", "Le partage est automatique", "22.95 divisé par 3\u00a0: 7.65 chacun, toi aussi."],
    ricevuta: ["Reçu", "Ou colle un reçu", "Un e-mail ou un SMS de l'abonnement\u00a0? Copie le texte et colle-le ici."],
    testoRicevuta: "De\u00a0: Disney+\nMerci, ton abonnement est actif.\nTotal\u00a0: CHF 12.90 par mois\nProchain prélèvement\u00a0: 3 décembre 2026",
    trovato: ["Reçu", "Vérifie ce qui a été trouvé", "Nom, prix et jour de prélèvement. Le texte reste sur ton téléphone."],
    salva: ["Reçu", "Puis touche «\u00a0{Salva}\u00a0»", "Le formulaire est rempli\u00a0: vérifie-le. L'app n'enregistre jamais seule."],
    pagamenti: ["Paiements", "On te paie\u00a0? Un geste suffit", "Touche le cercle près du nom\u00a0: le total à encaisser se met à jour."],
    scrivere: ["Demander l'argent", "Écrire aux amis est facile", "Pas encore payé\u00a0? Le message est prêt pour WhatsApp ou SMS."],
    ricevere: ["Demander l'argent", "Où recevoir l'argent\u00a0?", "Écris-le une fois dans {Impostazioni}\u00a0: numéro, IBAN ou lien. Il est dans chaque message."],
    messaggio: "Message pour Luca",
    promemoria: ["Rappels", "Rien à retenir", "Choisis un jour du mois\u00a0: Remabo t'avertit quand il faut encaisser."],
    dati: ["Rien qu'à toi", "Tes données restent chez toi", "Aucun compte, aucun serveur. Verrouillage par visage, empreinte ou code."],
    esporta: ["Tes fichiers", "Garde une copie", "Touche « {Esporta backup} » et choisis où la garder : téléphone ou cloud."],
    importa: ["Tes fichiers", "Reprendre une copie", "«\u00a0{Importa backup}\u00a0» remplace les données actuelles par celles du fichier. Nouveau téléphone\u00a0? Garde-la dans le cloud ou sur PC."],
    excel: ["Tes fichiers", "La liste pour Excel", "« {Esporta pagamenti per Excel (CSV)} » enregistre qui a payé quoi, et quand."],
    file: { dove: "Où enregistrer le fichier ?", telefono: "Sur le téléphone", cloud: "Dans le cloud", salvato: "Enregistré sur le téléphone", quale: "Choisis le fichier" },
    stile: ["Ton style", "Et choisis ton style", "Des thèmes colorés et animés, clairs ou sombres."],
    fine: ["C'est tout.", "Revois cette vidéo quand tu veux<br>dans {Impostazioni} › {Aiuto}."],
  },
  es: {
    intro: "Las suscripciones que<br>compartes con amigos,<br>siempre bajo control.",
    problema: ["El problema", "Tú pagas Spotify, Netflix, iCloud…", "Tus amigos te deben<br>su parte.", "¿Pero quién ha pagado?<br>¿Y cuánto falta?", "Remabo lleva la cuenta<br>por ti."],
    mese: ["Este mes", "El mes de un vistazo", "Arriba: lo que debes cobrar, lo que ha llegado y lo que falta."],
    debiti: ["Este mes", "Quién te debe dinero", "Debajo, cada amigo con sus suscripciones. En rojo, los retrasos."],
    aggiungi: ["Añadir", "Añade una suscripción", "Toca +. Lo más rápido es «{Scegli dal catalogo}»."],
    cerca: ["Catálogo", "Busca el servicio y tócalo", "Nombre, tipo y cada cuánto se paga se rellenan solos."],
    prezzo: ["Catálogo", "El precio lo pones tú", "El catálogo no tiene precios: pon lo que pagas."],
    persone: ["Añadir", "Elige con quién la compartes", "Añade personas, basta el nombre. Un toque divide el precio a partes iguales."],
    divisione: ["Añadir", "El reparto es automático", "22.95 entre 3 son 7.65 cada uno, tú también."],
    ricevuta: ["Recibo", "O pega un recibo", "¿Tienes el email o SMS de la suscripción? Copia el texto y pégalo aquí."],
    testoRicevuta: "De: Disney+\nGracias, tu suscripción está activa.\nTotal: CHF 12.90 al mes\nPróximo cargo: 3 de diciembre de 2026",
    trovato: ["Recibo", "Revisa lo que ha encontrado", "Nombre, precio y día de cobro. El texto se queda en tu teléfono."],
    salva: ["Recibo", "Después tocas «{Salva}»", "El formulario ya está relleno: revísalo. La app nunca guarda sola."],
    pagamenti: ["Pagos", "Cuando te pagan, un toque", "Toca el círculo junto al nombre: el total por cobrar se actualiza."],
    scrivere: ["Pedir el dinero", "Escribir a amigos es fácil", "Para quien no ha pagado: mensaje listo para WhatsApp o SMS."],
    ricevere: ["Pedir el dinero", "¿Dónde recibir el dinero?", "Escríbelo una vez en {Impostazioni}: número, IBAN o enlace. Sale en cada mensaje."],
    messaggio: "Mensaje para Luca",
    promemoria: ["Recordatorios", "No tienes que acordarte", "Elige un día del mes: Remabo te avisa cuando toque cobrar."],
    dati: ["Solo tuyo", "Tus datos se quedan contigo", "Sin cuentas, sin servidores. Bloqueo con cara, huella o código."],
    esporta: ["Tus archivos", "Guarda una copia", "Toca «{Esporta backup}» y elige dónde guardarla: móvil o nube."],
    importa: ["Tus archivos", "Recuperar una copia", "«{Importa backup}» sustituye los datos actuales por los del archivo. ¿Móvil nuevo? Guarda la copia en la nube o en un PC."],
    excel: ["Tus archivos", "La lista para Excel", "«{Esporta pagamenti per Excel (CSV)}» guarda quién ha pagado, qué y cuándo."],
    file: { dove: "¿Dónde guardar el archivo?", telefono: "En el móvil", cloud: "En la nube", salvato: "Guardado en el móvil", quale: "Elige el archivo" },
    stile: ["Tu estilo", "Y elige tu estilo", "Temas de colores y animados, claros u oscuros."],
    fine: ["Eso es todo.", "Vuelve a verlo cuando quieras<br>en {Impostazioni} › {Aiuto}."],
  },
};
const L = TESTI[LINGUA];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const u = decodeURIComponent(req.url.split("?")[0]); const f = path.join(ROOT, u === "/" ? "index.html" : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("nf"); return; }
      rsp.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res({ srv, url: `http://localhost:${srv.address().port}/` }));
  });
}

(async () => {
  const { srv, url } = await serve();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "remabo-video-"));
  // lingua del video anche per il browser: senza, i campi data si vedono all'americana (mese/giorno/anno)
  const posix = LOCALE.replace("-", "_");
  const browser = await chromium.launch({ args: ["--lang=" + LOCALE], env: { ...process.env, LANG: posix + ".UTF-8", LANGUAGE: LINGUA === "it" ? "it" : posix } });
  const ctx = await browser.newContext({
    viewport: { width: 720, height: 1280 }, recordVideo: { dir: tmp, size: { width: 720, height: 1280 } },
    timezoneId: "Europe/Zurich", locale: LOCALE, colorScheme: "light", serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const errori = []; page.on("pageerror", (e) => errori.push(e.message));
  const tPage = Date.now();
  await page.clock.install({ time: new Date("2026-11-19T10:00:00") });
  // L'app parte già "usata": nessuna schermata di blocco né tutorial.
  await page.addInitScript(() => {
    // come su un telefono vero: lo sblocco con l'impronta è disponibile
    if (window.PublicKeyCredential) PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(true);
    if (!sessionStorage.getItem("__seeded")) {
      localStorage.setItem("qa.data.v1", JSON.stringify({ v: 1, subs: [], payments: {}, reminders: [], contacts: {}, settings: { theme: "predefinito", accent: "#0F8A7A", back: "tinta", mode: "chiaro", twint: "", sign: "", fu: 5, lock: false, lockDelay: 0, tutorialSeen: true, webNoteSeen: true, lockMode: null, pinHash: "", pinSalt: "", webauthnId: "" } }));
      sessionStorage.setItem("__seeded", "1");
    }
  });
  await page.goto(url + "video/studio.html");
  const app = page.frameLocator("#app");
  const fr = await (await page.waitForSelector("#app")).contentFrame();
  await fr.waitForSelector("#tabbar button");
  const usata = await fr.evaluate(() => LANG);
  if (usata !== LINGUA) throw new Error(`l'app è in "${usata}" invece che in "${LINGUA}"`);
  // i nomi dei pulsanti e delle voci, esattamente come li mostra l'app in questa lingua
  const T = (it, ...v) => fr.evaluate(([k, w]) => T(k, ...w), [it, v]);
  const nomi = async (testo) => { for (const [tutto, chiave] of testo.matchAll(/\{([^}]+)\}/g)) testo = testo.replace(tutto, await T(chiave)); return testo; };
  await fr.addStyleTag({ content: ".top, .tut .tbar { padding-top: 56px !important } .sheet .bar2 { padding-top: 54px !important } .tabbar { padding: 6px 16px 20px !important }" }); // spazio per Dynamic Island e angoli arrotondati
  await sleep(600);

  // Dati di partenza: Netflix e iCloud divisi con Giulia e Luca; Luca non ha ancora pagato iCloud.
  await fr.evaluate(() => {
    window.openUrl = (u) => { window.__ultimoLink = u; }; // niente WhatsApp vero durante la registrazione
    const start = startFields(new Date(2026, 10, 1));
    const mk = (id, name, cat, total, members, extra) => ({ id, name, cat, total, cycle: 1, renewal: 1, split: "rate", members: members.map(([nm, sh]) => ({ name: nm, share: sh })), history: [], ...start, billingDay: 5, renewalAlert: false, alertDays: 3, notice: 0, trialEnd: null, ...extra });
    S.subs = [mk("v-netflix", "Netflix", "video", 18, [["Giulia", 6], ["Luca", 6]], { billingDay: 5 }), mk("v-icloud", "iCloud+ 2 TB", "cloud", 9, [["Giulia", 3], ["Luca", 3]], { billingDay: 12 })];
    S.reminders = [{ id: "v-r1", day: 5, h: 9, m: 0, we: "no", rep: "mese", onceY: 2026, onceM: 10, endMode: "mai", endCount: 12, endDate: null, start: new Date(2026, 10, 1, 12).toISOString(), label: "", all: true, subs: [], on: true }];
    S.payments = {}; settledSnap.key = "";
    const [nf, ic] = S.subs;
    setPaid(2026, 10, nf, "giulia", 6, true); setPaid(2026, 10, ic, "giulia", 3, true); setPaid(2026, 10, nf, "luca", 6, true);
    save(); tab = "mese"; render();
  });
  const logo = await fr.evaluate(() => appIcon());

  // ---- strumenti di regia ----
  let tScene0 = 0; const scene = [];
  const scena = (nome) => scene.push([nome, (Date.now() - tScene0) / 1000]);
  // nessuna scritta di regia va a capo dove non deve, esce dallo schermo o finisce sotto il telefono
  const impaginazione = async () => {
    const guai = await page.evaluate(() => {
      const out = [], righe = (e) => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight || "0"));
      const card = document.getElementById("card");
      if (!card.classList.contains("hidden")) {
        for (const e of card.querySelectorAll("h2, p, .big, .lead")) if (e.innerHTML.includes("<br>") && righe(e) !== e.innerHTML.split("<br>").length) out.push("scheda, a capo in più: " + e.textContent);
        for (const e of card.children) if (e.offsetTop < 0 || e.offsetTop + e.offsetHeight > 1280 || e.scrollWidth > e.clientWidth + 1) out.push("scheda, fuori schermo: " + e.textContent);
      } else {
        const h = document.getElementById("title"), s = document.getElementById("sub");
        if (h.offsetHeight > 60) out.push("titolo su due righe: " + h.textContent);
        if (s.getBoundingClientRect().bottom > 320) out.push("sottotitolo sotto il telefono: " + s.textContent);
      }
      return out;
    });
    if (guai.length) throw new Error("impaginazione: " + guai.join(" | "));
  };
  // ogni didascalia resta intera sullo schermo almeno max(3.5, lettere/20) secondi: prima di cambiarla o di coprirla si aspetta
  let didascalia = null;
  const leggibile = async () => {
    if (!didascalia) return;
    const { titolo, da, minimo } = didascalia; didascalia = null;
    await impaginazione();
    await sleep(Math.max(0, da + minimo * 1000 - Date.now()));
    console.log(`  didascalia "${titolo}": ${((Date.now() - da) / 1000).toFixed(1)} s (minimo ${minimo.toFixed(1)})`);
  };
  const say = async (testo) => {
    const [label, title, sub] = await Promise.all(testo.map(nomi));
    await leggibile();
    await page.evaluate(([a, b, c]) => setStep(a, b, c), [label, title, sub]);
    didascalia = { titolo: title, da: Date.now() + 500, minimo: Math.max(3.5, (title.length + sub.length) / 20) }; // +0,5 s: la dissolvenza
  };
  const card = async (html) => { await leggibile(); await page.evaluate((h) => showCard(h), await nomi(html)); await sleep(100); await impaginazione(); };
  const hideCard = () => page.evaluate(() => hideCard());
  const reveal = async (loc) => {
    const b = await loc.boundingBox();
    if (b && b.y > 420 && b.y + b.height < 1130) return; // gia' ben visibile dentro lo schermo del telefono
    await loc.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" })); await sleep(800);
  };
  const center = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  async function tap(loc) {
    await reveal(loc);
    const [x, y] = await center(loc);
    await page.evaluate(([a, b]) => fingerTo(a, b), [x, y]); await sleep(650);
    await page.evaluate(() => fingerDown()); await sleep(150);
    await loc.click(); await page.evaluate(() => fingerUp()); await sleep(250);
  }
  async function write(loc, text) { await tap(loc); await loc.pressSequentially(text, { delay: 55 }); await sleep(200); }
  async function ring(loc, bordo) { await reveal(loc); const b = await loc.boundingBox(); await page.evaluate(([x, y, w, h, p]) => ringOn(x, y, w, h, p), [b.x, b.y, b.width, b.height, bordo]); }
  const unring = () => page.evaluate(() => ringOff());
  const tabBtn = async (name) => app.locator(`#tabbar button:has-text("${await T(name)}")`);

  // ====================== SCENE ======================
  await card(`<div class="logo">${logo}</div><h2>Remabo</h2><p>${L.intro}</p>`);
  await sleep(300);
  tScene0 = Date.now(); scena("Titolo");
  await sleep(3000);

  // 1. Il problema
  scena("Il problema");
  const [occhiello, p1, p2, p3, p4] = L.problema;
  await card(`<div class="lead l1">${occhiello}</div><div class="big l1">${p1}</div><div class="big l2">${p2}</div><div class="big l3">${p3}</div><div class="big l4" style="color:#F6C343">${p4}</div>`);
  await sleep(7500);

  // 2. Il mese
  scena("Questo mese");
  await say(L.mese);
  await hideCard(); await sleep(1000);
  await ring(app.locator("#view .group.summary")); await sleep(3200); await unring();
  await say(L.debiti);
  await sleep(500);
  await ring(app.locator("#view .group").nth(1)); await sleep(3000); await unring();

  // 3. Aggiungere un abbonamento, dal catalogo
  scena("Aggiungere dal catalogo");
  await say(L.aggiungi);
  await tap(await tabBtn("Abbonamenti"));
  const nuovo = app.locator(`button[aria-label="${await T("Nuovo abbonamento")}"]`);
  await tap(nuovo);
  await ring(app.locator("#rapidoCat")); await sleep(1500); await unring();
  await tap(app.locator("#rapidoCat"));
  await say(L.cerca);
  await sleep(900);
  await write(app.locator("#catCerca"), "spot"); await sleep(1200);
  await tap(app.locator('#catElenco button.voce:has-text("Spotify")'));
  await say(L.prezzo);
  await sleep(800);
  await write(app.locator(`input[aria-label="${await T("Costo")}"]`), "22.95"); await sleep(700);
  await say(L.persone);
  const persona = app.getByText(await T("+ Aggiungi persona")), nome = app.locator(`input[placeholder="${await T("Nome")}"]`);
  await tap(persona);
  await write(nome.first(), "Giulia");
  await tap(persona);
  await write(nome.nth(1), "Marco");
  await tap(app.getByText(await T("Dividi in parti uguali (te incluso)")));
  await say(L.divisione);
  await ring(app.locator("#mineNote")); await sleep(2000); await unring();
  await tap(app.locator("#shSave")); await sleep(900);

  // 4. Aggiungere da una ricevuta (testo inventato)
  scena("Incolla una ricevuta");
  await say(L.ricevuta);
  await tap(nuovo);
  await tap(app.locator("#rapidoIncolla")); await sleep(500);
  await tap(app.locator("#incollaTesto"));
  await app.locator("#incollaTesto").fill(L.testoRicevuta); // incollato tutto insieme
  await sleep(2000);
  await tap(app.locator("#incollaLeggi"));
  const letto = await app.locator("#incollaEsito .esito").innerText();
  if (!letto.endsWith(`Disney+ · CHF 12.90 · ${await T("al mese")} · ${await T("addebito il {0}", 3)}`)) throw new Error("ricevuta letta in modo inatteso: " + letto);
  await say(L.trovato);
  await ring(app.locator("#incollaEsito .group"), 1); await sleep(3800); await unring(); // bordo stretto: non copre i pulsanti sotto
  await tap(app.locator("#incollaUsa"));
  await say(L.salva);
  await sleep(600);
  await ring(app.locator("#shBody .group").first()); await sleep(2400); await unring();
  await ring(app.locator("#shSave")); await sleep(1100); await unring();
  await tap(app.locator("#shSave")); await sleep(1000);

  // 5. Segnare i pagamenti
  scena("Pagamenti");
  await say(L.pagamenti);
  await tap(await tabBtn("Questo mese"));
  await ring(app.locator("#view .group.summary")); await sleep(2000); await unring();
  await tap(app.locator(`button.ck[aria-label="${await T("{0}: {1} pagato", "Giulia", "Spotify")}"]`)); await sleep(500);
  await ring(app.locator("#view .group.summary")); await sleep(1500); await unring();

  // 6. Chiedere i soldi
  scena("Chiedere i soldi");
  await say(L.scrivere);
  await sleep(500);
  await ring(app.locator("#view .acts").first()); await sleep(3200); await unring();
  await say(L.ricevere);
  await tap(await tabBtn("Impostazioni"));
  await write(app.locator("#set-twint"), "079 123 45 67"); await sleep(1300);
  await tap(await tabBtn("Questo mese"));
  await tap(app.locator(`button[aria-label="${await T("WhatsApp a {0}", "Luca")}"]`)); await sleep(300);
  const msg = await fr.evaluate(() => decodeURIComponent((window.__ultimoLink || "").split("text=")[1] || ""));
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/(\d) (?=\d)/g, "$1\u00a0"); // il numero di telefono non va a capo a metà
  await page.evaluate(() => fingerHide());
  await card(`<div class="lead">${L.messaggio}</div><div class="bubble">${esc(msg)}</div>`);
  await sleep(4700); await hideCard(); await sleep(500);

  // 7. Promemoria
  scena("Promemoria");
  await say(L.promemoria);
  await tap(await tabBtn("Promemoria")); await sleep(3500);

  // 8. Dati e stile
  scena("Solo tuo");
  await say(L.dati);
  await tap(await tabBtn("Impostazioni"));
  await reveal(app.getByText(await T("Accesso"), { exact: true }).first()); await sleep(3000);

  // 9. Salvare i file: backup, ripristino, elenco per Excel. Le finestre del telefono (dove salvare, quale file)
  // non si aprono: al loro posto la scheda generica di studio.html. Tutto il resto (messaggi, riepilogo,
  // "Ultimo backup") lo fa l'app vera, con la condivisione dei file come sull'iPhone.
  scena("Salvare i file");
  await fr.evaluate(() => {
    window.__condivisi = [];
    const finta = (nome, fn) => Object.defineProperty(navigator, nome, { value: fn, configurable: true });
    finta("canShare", () => true);
    finta("share", (dati) => new Promise((ok) => { window.__condivisi.push(dati.files[0]); window.__condiviso = ok; }));
  });
  const scorrimento = await fr.evaluate(() => document.getElementById("view").scrollTop); // alla fine si torna qui
  // Gli stessi video vanno nell'APK: messaggio di salvataggio e nota sotto i pulsanti sono quelli di Android
  // (sull'iPhone l'app ne scrive di diversi). Le frasi sono dell'app: cambia solo quale delle due si vede.
  await fr.evaluate(() => {
    const pronto = T("File pronto: scegli “Salva su File” o dove vuoi tenerlo");
    const iphone = T("I dati restano solo su questo dispositivo, dentro l'app: esporta ogni tanto un backup (per esempio su iCloud Drive con “Salva su File”) per non perderli se cambi telefono.");
    const android = T("I dati restano solo su questo telefono: esporta ogni tanto un backup (per esempio su Google Drive) per non perderli se cambi telefono.");
    const avviso = window.toast;
    window.toast = (testo, ...altro) => avviso(testo === pronto ? T("File salvato") : testo, ...altro);
    const nota = () => { for (const n of document.querySelectorAll("#view .secfoot")) if (n.textContent.startsWith(iphone)) n.textContent = android + n.textContent.slice(iphone.length); };
    new MutationObserver(nota).observe(document.getElementById("view"), { childList: true, subtree: true }); // anche dopo ogni ridisegno
    nota();
  });
  const notaAndroid = async (quando) => {
    const ok = await fr.evaluate(() => document.getElementById("view").textContent.includes(T("I dati restano solo su questo telefono: esporta ogni tanto un backup (per esempio su Google Drive) per non perderli se cambi telefono.")));
    if (!ok) throw new Error("la nota sotto i pulsanti non è quella di Android: " + quando);
  };
  const avvisoAndroid = async () => {
    const [visto, atteso] = await fr.evaluate(() => [document.getElementById("toast").textContent, T("File salvato")]);
    if (visto !== atteso) throw new Error(`avviso "${visto}" invece di "${atteso}"`);
  };
  const voce = async (chiave) => app.locator("#view").getByText(await T(chiave), { exact: true });
  const scegli = async (scheda) => { await page.evaluate((s) => showFile(s), scheda); await sleep(1300); await tap(page.locator("#file .scelta").first()); };
  const salva = async (chiave) => { // tocco sulla voce, scelta del posto, l'app riceve l'esito
    const prima = await fr.evaluate(() => window.__condivisi.length);
    await tap(await voce(chiave));
    await fr.waitForFunction((n) => window.__condivisi.length > n, prima);
    const nome = await fr.evaluate(() => window.__condivisi.at(-1).name);
    await scegli({ titolo: L.file.dove, nome, righe: [{ testo: L.file.telefono, icona: "telefono" }, { testo: L.file.cloud, sotto: "iCloud Drive, Google Drive…", icona: "nuvola" }] });
    await page.evaluate((t) => fileSalvato(t), L.file.salvato); await sleep(1200);
    await page.evaluate(() => { hideFile(); fingerHide(); }); await sleep(250);
    await fr.evaluate(() => window.__condiviso());
    await sleep(100); await avvisoAndroid();
    return nome;
  };

  await notaAndroid("prima della scena");
  await say(L.esporta);
  await (await voce("Importa backup")).evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" })); await sleep(1500);
  await ring((await voce("Esporta backup")).locator("xpath=.."), 0); await sleep(1100); await unring();
  const nomeBackup = await salva("Esporta backup");
  await sleep(1200);
  // "Ultimo backup: …", in fondo alla nota sotto i tre pulsanti, evidenziato senza spostare niente (può andare a capo)
  const ultimo = await T("Ultimo backup: {0}.", await fr.evaluate(() => fmtDate(new Date(S.settings.lastBackup))));
  await fr.addStyleTag({ content: "::highlight(regia) { background-color: #F6C343; color: #111715 }" });
  const trovata = await fr.evaluate((testo) => {
    for (const nota of document.querySelectorAll("#view .secfoot")) {
      const n = nota.firstChild, i = n && n.textContent.indexOf(testo);
      if (i >= 0) { const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + testo.length); CSS.highlights.set("regia", new Highlight(g)); return true; }
    }
    return false;
  }, ultimo);
  if (!trovata) throw new Error("\"Ultimo backup\" non si vede: " + ultimo);
  await sleep(2400); await fr.evaluate(() => CSS.highlights.clear());

  await say(L.importa);
  await sleep(800);
  const [selettore] = await Promise.all([page.waitForEvent("filechooser"), tap(await voce("Importa backup"))]);
  await scegli({ titolo: L.file.quale, righe: [{ testo: nomeBackup, sotto: L.file.telefono, icona: "documento" }] });
  const copia = await fr.evaluate(() => window.__condivisi[0].text());
  await page.evaluate(() => { hideFile(); fingerHide(); }); await sleep(300);
  await selettore.setFiles({ name: nomeBackup, mimeType: "application/json", buffer: Buffer.from(copia) });
  await app.locator("#shBody .secfoot").first().waitFor(); await sleep(700);
  await ring(app.locator("#shBody .secfoot").first(), 6); await sleep(2200); await unring();
  await tap(app.locator("#shSave")); await page.evaluate(() => fingerHide()); await sleep(1800);

  await notaAndroid("dopo l'importazione");
  await say(L.excel);
  await (await voce("Importa backup")).evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" })); await sleep(1500);
  await ring((await voce("Esporta pagamenti per Excel (CSV)")).locator("xpath=.."), 0); await sleep(900); await unring();
  await salva("Esporta pagamenti per Excel (CSV)");
  await sleep(2600);
  await fr.evaluate((y) => document.getElementById("view").scrollTo({ top: y, behavior: "smooth" }), scorrimento); await sleep(900);

  scena("Il tuo stile");
  await say(L.stile);
  await reveal(app.getByText(await T("Tema"), { exact: true }).first()); await sleep(500);
  await tap(app.locator(`button:has-text("${await T("Sakura")}")`).first()); await sleep(2500);
  await page.evaluate(() => fingerHide());

  // 9. Chiusura
  scena("Chiusura");
  await card(`<div class="logo">${logo}</div><h2>${L.fine[0]}</h2><p>${L.fine[1]}</p>`);
  await sleep(3700);
  const tEnd = Date.now();

  if (errori.length) throw new Error("errori nell'app durante la registrazione: " + errori.join(" | "));
  await ctx.close();
  const webm = fs.readdirSync(tmp).filter((f) => f.endsWith(".webm")).map((f) => path.join(tmp, f))[0];
  const ss = ((tScene0 - tPage) / 1000).toFixed(2), dur = ((tEnd - tScene0) / 1000).toFixed(2);
  console.log("durata video (s):", dur);
  for (const [nome, t] of scene) console.log(`  ${t.toFixed(1).padStart(6)} s  ${nome}`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", ss, "-i", webm, "-t", dur, "-vf", "fps=30,scale=720:1280:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", process.env.CRF || "32", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", OUT], { stdio: "inherit" });
  console.log("scritto", OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + " KB");
  fs.rmSync(tmp, { recursive: true, force: true });
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
