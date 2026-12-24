#!/usr/bin/env bash
# APK di prova del lettore di ricevute: "Remabo prova" (ch.quoteabbonamenti.prova) si installa ACCANTO all'app vera e non la tocca.
# Stesso Java e stesse impostazioni della WebView dell'app; senza permessi; firmato con una chiave usa e getta FUORI dal repository
# (la chiave vera non serve e non va usata). Non scrive niente in android/progetto né in android/QuoteAbbonamenti.apk.
# Serve: gli stessi strumenti di ../progetto/build.sh, node, e i motori generati (cd ../../strumenti/ocr && npm ci && node genera.js).
# Uso: ANDROID_JAR=…/android-34/android.jar PROVA_CHIAVI=/cartella/fuori/dal/repository OUT=/dove/Remabo-prova.apk ./build.sh
# Per aggiornare la prova già installata serve la stessa PROVA_CHIAVI (altrimenti disinstallarla prima) e, volendo, VERSION_CODE maggiore.
set -euo pipefail
QUI=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$QUI/../.." && pwd)
APP="$REPO/android/progetto"
AJ=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-34/android.jar}
test -f "$AJ" || { echo "Manca $AJ: imposta ANDROID_JAR con un android.jar di API 31 o superiore." >&2; exit 1; }
CHIAVI=$(realpath -m "${PROVA_CHIAVI:-$HOME/.remabo-prova}")
OUT=$(realpath -m "${OUT:-$CHIAVI/Remabo-prova.apk}")
case "$CHIAVI/" in "$REPO"/*) echo "PROVA_CHIAVI deve stare fuori dal repository." >&2; exit 1;; esac
for f in lettore.js motore-foto.js motore-pdf.js LICENZE.md; do
  test -f "$REPO/ocr/$f" || { echo "Manca ocr/$f: cd strumenti/ocr && npm ci && node genera.js" >&2; exit 1; }
done
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT
mkdir -p "$B/gen" "$B/classes" "$B/assets/www"

echo "0/5 Pagina di prova"
node "$QUI/pagina.js" "$B/assets/www"

echo "1/5 Risorse e manifest (nome \"Remabo prova\", icona arancione, nessun permesso)"
cp -r "$APP/res" "$B/res"
sed -i 's|<string name="app_name">[^<]*</string>|<string name="app_name">Remabo prova</string>|' "$B"/res/values*/strings.xml
sed -i 's|android:startColor="[^"]*"|android:startColor="#FFD08A"|; s|android:endColor="[^"]*"|android:endColor="#E8730C"|' "$B/res/drawable/ic_launcher_bg.xml"
sed '/<uses-permission/d' "$APP/AndroidManifest.xml" > "$B/AndroidManifest.xml"
aapt package -f -M "$B/AndroidManifest.xml" -S "$B/res" -A "$B/assets" -I "$AJ" -J "$B/gen" -F "$B/app.unsigned.apk" \
  --rename-manifest-package ch.quoteabbonamenti.prova --version-code "${VERSION_CODE:-1}" --version-name "${VERSION_NAME:-4.1-prova}"

echo "2/5 Compilazione Java"
javac -nowarn -source 8 -target 8 -bootclasspath "$AJ" -d "$B/classes" $(find "$APP/src" "$B/gen" -name '*.java') 2>&1 | grep -v -e "^warning" -e "Picked up" || true
test -f "$B/classes/ch/quoteabbonamenti/app/MainActivity.class"

echo "3/5 Conversione per Android (dex)"
dalvik-exchange --dex --output="$B/classes.dex" "$B/classes"
(cd "$B" && aapt add app.unsigned.apk classes.dex >/dev/null)

echo "4/5 Allineamento"
zipalign -f 4 "$B/app.unsigned.apk" "$B/app.aligned.apk"

echo "5/5 Firma con la chiave usa e getta"
mkdir -p "$CHIAVI"; chmod 700 "$CHIAVI"
if [ ! -f "$CHIAVI/prova.jks" ]; then
  (umask 077; head -c 24 /dev/urandom | base64 > "$CHIAVI/prova.pass")
  keytool -genkeypair -keystore "$CHIAVI/prova.jks" -storepass:file "$CHIAVI/prova.pass" -keypass:file "$CHIAVI/prova.pass" \
    -alias prova -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Remabo prova" 2>&1 | grep -v "Picked up" || true
fi
mkdir -p "$(dirname "$OUT")"
apksigner sign --ks "$CHIAVI/prova.jks" --ks-pass "file:$CHIAVI/prova.pass" --ks-key-alias prova --out "$OUT" "$B/app.aligned.apk"
apksigner verify "$OUT"
rm -f "$OUT.idsig"
echo "Fatto: $OUT"
