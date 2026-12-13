#!/usr/bin/env bash
# PROPOSTA (non collegata alla CI). Passi in più per android-emulator-runner, da incollare in `script:`
# oppure da lanciare a mano con un emulatore acceso:  APK=android/QuoteAbbonamenti.apk test/android/emulator-extra.sh
# Matrice consigliata: api-level 23, 29, 33 (POST_NOTIFICATIONS), 34, 35; target google_apis.
# Ogni passo stampa PASS/FAIL; lo script esce con 1 se uno fallisce.
APK=${APK:-android/QuoteAbbonamenti.apk}; PKG=ch.quoteabbonamenti.app; ACT=$PKG/.MainActivity
OUT=${OUT:-out}; mkdir -p "$OUT"; bad=0
ok()  { echo "PASS  $1"; }
ko()  { echo "FAIL  $1"; bad=$((bad+1)); }
t()   { if eval "$2"; then ok "$1"; else ko "$1"; fi; }
API=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
ui()  { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml; }

adb install -r "$APK" | grep -q Success && ok "installazione" || ko "installazione"
adb logcat -c
# 1. sicurezza del pacchetto installato
D=$(adb shell dumpsys package $PKG)
t "non debuggable"                     '! grep -q "DEBUGGABLE" <<<"$D"'
t "run-as rifiutato (non debuggable)"  'adb shell run-as '$PKG' ls 2>&1 | grep -qiE "not debuggable|unknown package"'
t "nessun permesso INTERNET"           '! grep -q "android.permission.INTERNET" <<<"$D"'
t "ricevitori interni non raggiungibili dalla shell" '[[ "$(adb shell am broadcast -n '$PKG'/.AlarmReceiver --es key n_0 2>&1)" == *"Permission Denial"* || "$(adb shell am broadcast -n '$PKG'/.AlarmReceiver 2>&1)" == *"not exported"* ]]'
# 2. avvio, nessun crash, WebView carica la pagina
adb shell pm clear $PKG >/dev/null
adb shell am start -W -n $ACT | grep -q "Status: ok" && ok "avvio" || ko "avvio"
sleep 8
t "processo vivo"                      'adb shell pidof '$PKG' >/dev/null'
t "nessun FATAL EXCEPTION"             '! adb logcat -d | grep -q "FATAL EXCEPTION"'
t "nessun errore JS in console WebView" '! adb logcat -d -s chromium:E | grep -i "Uncaught" | grep -q .'
t "testo dell'interfaccia presente (Entra / Benvenuto)" 'ui | grep -qE "Entra|Benvenuto|Questo mese"'
# 3. permesso notifiche (Android 13+)
if [ "$API" -ge 33 ]; then
  t "POST_NOTIFICATIONS non concesso di default" '! adb shell dumpsys package '$PKG' | grep -q "POST_NOTIFICATIONS: granted=true"'
  adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS && ok "grant POST_NOTIFICATIONS"
  adb shell pm revoke $PKG android.permission.POST_NOTIFICATIONS && ok "revoke POST_NOTIFICATIONS"
  # DA VERIFICARE: dopo 2 rifiuti requestPermissions non mostra più la finestra; il flag internalLeave resta true
  # (MainActivity.askNotificationPermission) e il blocco app non scatta al ritorno: vedi rapporto, punto "internalLeave".
fi
# 4. allarmi: dopo aver aperto l'app con dati, devono esserci allarmi dell'app
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>/dev/null
t "allarmi programmati (dumpsys alarm)" 'adb shell dumpsys alarm | grep -q "'$PKG'"'
if [ "$API" -ge 31 ]; then
  t "app autorizzata ad allarmi esatti (USE_EXACT_ALARM / SCHEDULE_EXACT_ALARM)" 'adb shell dumpsys package '$PKG' | grep -qE "(USE_EXACT_ALARM|SCHEDULE_EXACT_ALARM).*granted=true"'
fi
# 5. BootReceiver: broadcast simulato; non deve andare in crash
adb logcat -c
adb shell am broadcast -a android.intent.action.BOOT_COMPLETED -p $PKG >/dev/null 2>&1
adb shell am broadcast -a android.intent.action.MY_PACKAGE_REPLACED -p $PKG >/dev/null 2>&1
sleep 2
t "BootReceiver: nessun crash" '! adb logcat -d | grep -q "FATAL EXCEPTION"'
# BootReceiver deve ignorare azioni diverse
adb shell am broadcast -a android.intent.action.BATTERY_LOW -n $PKG/.BootReceiver >/dev/null 2>&1
t "BootReceiver: azione estranea ignorata senza crash" '! adb logcat -d | grep -q "FATAL EXCEPTION"'
# 6. tasto Indietro dalla schermata principale chiude l'app
adb shell input keyevent KEYCODE_BACK; sleep 2
t "Indietro dalla home dell'app: l'activity si chiude" '! adb shell dumpsys activity activities | grep -q "mResumedActivity.*'$PKG'"'
# 7. rotazione e cambio tema notturno senza perdere la pagina né crashare
adb shell am start -n $ACT >/dev/null; sleep 4
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 2
adb shell cmd uimode night yes; sleep 2; adb shell cmd uimode night no; adb shell settings put system user_rotation 0; sleep 1
t "rotazione + tema scuro: nessun crash" '! adb logcat -d | grep -q "FATAL EXCEPTION"'
# 8. privacy nelle app recenti (con blocco attivo; richiede un telefono con PIN: adb shell locksettings set-pin 1234)
adb shell locksettings set-pin 1234 >/dev/null 2>&1
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 2
adb exec-out screencap -p > "$OUT/recenti-$API.png"; echo "INFO  controllare a occhio $OUT/recenti-$API.png: l'anteprima dell'app deve essere vuota/oscurata"
adb shell input keyevent KEYCODE_HOME
adb shell locksettings clear --old 1234 >/dev/null 2>&1
# 9. dati: sopravvivono a force-stop
adb shell am force-stop $PKG; adb shell am start -W -n $ACT >/dev/null; sleep 5
t "riavvio dopo force-stop senza crash" '! adb logcat -d | grep -q "FATAL EXCEPTION"'
# 10. intent esterni: solo wa.me e sms (l'app non ha un modo da shell: provare via Chrome DevTools se si abilita il debug WebView in una build di prova)
# 11. backup: l'app dichiara allowBackup=true: verificare che i dati finiscano nel backup (messaggio atteso: "KEY_VALUE_BACKUP" / bmgr)
t "allowBackup attivo (atteso: FAIL dopo la correzione)" 'adb shell dumpsys package '$PKG' | grep -q "ALLOW_BACKUP"'
# 12. aggiornamento sopra versione precedente mantiene i dati
adb install -r "$APK" | grep -q Success && ok "reinstallazione sopra la stessa versione"
adb logcat -d -v brief > "$OUT/logcat-extra-$API.txt"
echo "== emulator-extra: $bad FAIL =="; exit $((bad>0))
