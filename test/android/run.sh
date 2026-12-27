#!/usr/bin/env bash
# Prove Android senza emulatore: manifest/APK, contratto JS<->Java, contratto con bridge finto (Playwright).
# Uso: test/android/run.sh   (opzionale: PYTHON=/percorso/python con androguard, APK=/percorso.apk)
# Non modifica i sorgenti. Esce con 1 se almeno una prova fallisce (alcune FAIL sono problemi noti: vedi agenti/11-prove-android.md).
cd "$(dirname "$0")" || exit 2
PY=${PYTHON:-python3}
tot=0; bad=0
run() { echo; echo "=== $1 ==="; shift; out=$("$@" 2>&1); rc=$?; echo "$out"; p=$(grep -c '^PASS' <<<"$out"); f=$(grep -c '^FAIL' <<<"$out"); tot=$((tot+p+f)); bad=$((bad+f)); [ $rc -ge 2 ] && { echo "FAIL  (errore di esecuzione, rc=$rc)"; bad=$((bad+1)); }; }
run "APK e manifest"            "$PY" -I apk-check.py ${APK:+"$APK"}
run "Contratto JS <-> Bridge.java" node java-contract.js
run "Bridge finto in Chromium"  node bridge-contract.js
run "Lingue dei testi nativi"   node lingue.js
run "Regole Java delle notifiche" bash notif-logic.sh
echo; echo "== RIEPILOGO: $((tot-bad)) PASS, $bad FAIL =="
[ $bad -eq 0 ] && echo "PASS" || echo "FAIL"
exit $((bad>0))
