#!/usr/bin/env bash
# Compila e firma l'APK senza Android Studio.
# Serve: JDK 8+ e i pacchetti Ubuntu/Debian android-sdk-platform-23 aapt dalvik-exchange apksigner zipalign.
# Uso: VERSION_CODE=42 KS_PASS=… ./build.sh   (4.0.3 = versionCode 42; VERSION_NAME per cambiare il nome)
# ANDROID_JAR deve essere di API 31 o superiore (serve per onRenderProcessGone, API 26, e android:dataExtractionRules, API 31),
# es. ANDROID_JAR=$ANDROID_HOME/platforms/android-34/android.jar. minSdk resta 23.
# Crea build/QuoteAbbonamenti.apk
# Il keystore (keystore/quote-abbonamenti.jks) NON è nel repository: tenerlo fuori da git.
set -euo pipefail
cd "$(dirname "$0")"
AJ=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-34/android.jar}
test -f "$AJ" || { echo "Manca $AJ: imposta ANDROID_JAR con un android.jar di API 31 o superiore." >&2; exit 1; }
OUT=build
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes"

echo "0/5 Interfaccia dalla radice del repository"
rm -rf assets && mkdir -p assets/www
cp ../../index.html ../../tutorial.mp4 ../../tutorial-{en,de,fr,es}.mp4 assets/www/  # il video tutorial, uno per lingua

echo "1/5 Risorse e manifest"
VC=${VERSION_CODE:?Imposta VERSION_CODE (maggiore di quello installato; prossimo valore: 42 per la 4.0.3)}
VERSION_ARGS=(--version-code "$VC" --version-name "${VERSION_NAME:-4.0.3}")
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$AJ" -J "$OUT/gen" -F "$OUT/app.unsigned.apk" "${VERSION_ARGS[@]}"

echo "2/5 Compilazione Java"
javac -nowarn -source 8 -target 8 -bootclasspath "$AJ" -d "$OUT/classes" $(find src "$OUT/gen" -name '*.java') 2>&1 | grep -v -e "^warning" -e "Picked up" || true
test -f "$OUT/classes/ch/quoteabbonamenti/app/MainActivity.class"

echo "3/5 Conversione per Android (dex)"
dalvik-exchange --dex --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && aapt add app.unsigned.apk classes.dex >/dev/null)

echo "4/5 Allineamento"
zipalign -f 4 "$OUT/app.unsigned.apk" "$OUT/app.aligned.apk"

echo "5/5 Firma"
KS=keystore/quote-abbonamenti.jks
if [ ! -f "$KS" ]; then
  echo "Manca $KS: senza la chiave originale l'APK non si installa come aggiornamento (l'utente perderebbe i dati)." >&2
  echo "Per una chiave NUOVA (solo per un'app nuova): keytool -genkeypair -keystore $KS -alias quote -keyalg RSA -keysize 2048 -validity 10000" >&2
  exit 1
fi
: "${KS_PASS:?Imposta KS_PASS con la password del keystore (non va scritta nel repository)}"
apksigner sign --ks "$KS" --ks-pass env:KS_PASS --key-pass env:KS_PASS --ks-key-alias quote \
  --out "$OUT/QuoteAbbonamenti.apk" "$OUT/app.aligned.apk"
apksigner verify "$OUT/QuoteAbbonamenti.apk"
echo "Fatto: $OUT/QuoteAbbonamenti.apk"
