#!/bin/bash
# Controlli statici sui sorgenti Android (non si puo' eseguire Android qui): PASS = difeso, FAIL = problema.
D="$(cd "$(dirname "$0")/../.." && pwd)/android/progetto"; J="$D/src/ch/quoteabbonamenti/app"
c() { if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; fi; }
c "Android: nessun permesso INTERNET" "! grep -q 'permission.INTERNET' $D/AndroidManifest.xml"
c "Android: setAllowFileAccess(false)" "grep -q 'setAllowFileAccess(false)' $J/MainActivity.java"
c "Android: file-URL universali disattivati" "grep -q 'setAllowUniversalAccessFromFileURLs(false)' $J/MainActivity.java"
c "Android: debug WebView non attivato" "! grep -q 'setWebContentsDebuggingEnabled(true)' $J/MainActivity.java"
c "Android: openExternal accetta solo https://wa.me e sms:" "grep -q 'isAllowedExternal(url)' $J/MainActivity.java && grep -q 'WA_URL = .*wa' $J/MainActivity.java"
c "Android: navigazione WebView limitata a file:///android_asset/" "grep -q 'startsWith(\"file:///android_asset/www/\")' $J/MainActivity.java"
c "Android: receiver delle azioni e degli allarmi non esportati" "grep -q 'AlarmReceiver\" android:exported=\"false\"' $D/AndroidManifest.xml && grep -q 'ActionReceiver\" android:exported=\"false\"' $D/AndroidManifest.xml"
c "Android: BootReceiver controlla l'action" "grep -q 'ACTION_BOOT_COMPLETED.equals' $J/BootReceiver.java"
c "Android: PendingIntent immutabili" "grep -q FLAG_IMMUTABLE $J/Notifier.java"
c "Android: allowBackup disattivato (il backup Google includerebbe dati e hash del PIN)" "grep -q 'allowBackup=\"false\"' $D/AndroidManifest.xml"
c "Android: Bridge valida la lunghezza dei dati (saveData/saveFile/scheduleAll)" "grep -Eq 'length\(\) *> *MAX_DATA' $J/Bridge.java && grep -Eq 'length\(\) *> *MAX_SCHEDULE' $J/Bridge.java && grep -Eq 'length\(\) *> *MAX_FILE' $J/Bridge.java"
c "Android: Bridge saveFile limita/valida nome e tipo MIME" "grep -Eq 'm\.equals\(\"application/json\"\)' $J/Bridge.java && grep -Eq 'm\.equals\(\"text/csv\"\)|equals\(\"text/csv\"\)' $J/Bridge.java && grep -q 'safeFileName' $J/Bridge.java"
c "Android: Bridge riconosce l'origine della pagina (solo asset locali)" "[ \$(grep -c 'if (!trusted()' $J/Bridge.java) -ge 14 ] && grep -q 'isPageTrusted' $J/Bridge.java && grep -q 'onPageStarted' $J/MainActivity.java && grep -q 'volatile boolean pageTrusted' $J/MainActivity.java"
echo "INFO  metodi esposti a JS: $(grep -c '@JavascriptInterface' $J/Bridge.java) (saveData loadData setPrivacy scheduleAll takePending notificationsAllowed requestNotifications hasLock authenticate openUrl copy saveFile openFile isNightMode setBars vibrate)"
echo "TEORICO  Uri.parse(\"https://evil.com\\\\@wa.me/\").getHost() in Android puo' dare \"wa.me\" mentre Chrome apre evil.com: serve gia' codice JS iniettato per sfruttarlo (non provabile qui)"
