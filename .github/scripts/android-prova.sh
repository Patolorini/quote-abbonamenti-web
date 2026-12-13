#!/usr/bin/env bash
# Prova dell'APK sull'emulatore: installa, apre, controlla che l'app sia viva e senza crash.
# Uso: android-prova.sh <api>. Gira dentro android-emulator-runner. Ogni passo essenziale fa fallire lo script.
set -uo pipefail
API=$1
PKG=ch.quoteabbonamenti.app
mkdir -p out
LOG=out/install-$API.txt
fail() { echo "FALLITO: $*" | tee -a "$LOG"; FAILED=1; }
FAILED=0

# Il rilascio dei risultati deve funzionare anche se qualcosa va storto: li raccogliamo sempre.
raccogli() {
  adb exec-out screencap -p > out/shot-$API.png 2>/dev/null || true
  adb logcat -d -v brief > out/logcat-$API.txt 2>&1 || true
  grep -iE "quoteabbonamenti|AndroidRuntime|FATAL|PackageManager|chromium" out/logcat-$API.txt | tail -150 > out/log-$API.txt || true
}
trap raccogli EXIT

: > "$LOG"
adb install -r android/QuoteAbbonamenti.apk >> "$LOG" 2>&1 || fail "installazione"
adb shell pm list packages $PKG | tee -a "$LOG" | grep -q "package:$PKG" || fail "pacchetto non installato"
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity >> "$LOG" 2>&1 || fail "avvio"
if grep -qiE "Error type|Exception|Status: (crashed|timeout)" "$LOG"; then fail "am start ha segnalato un errore"; fi
sleep 12

adb shell pidof $PKG >> "$LOG" 2>&1 || fail "il processo dell'app non è vivo dopo 12 secondi"
if adb logcat -d -v brief | grep -E "FATAL EXCEPTION|ANR in $PKG|Process: $PKG.*died|AndroidRuntime.*$PKG" ; then
  fail "crash trovato nel logcat"
fi >> "$LOG" 2>&1
# L'attività in primo piano deve essere la nostra.
adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" | tee -a "$LOG" | grep -q "$PKG" || fail "MainActivity non è in primo piano"

cat "$LOG"
exit $FAILED
