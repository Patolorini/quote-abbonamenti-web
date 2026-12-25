#!/usr/bin/env python3
"""Controlli statici sull'APK 3.6 e sul manifest dei sorgenti. Uso: apk-check.py [percorso.apk]
Serve androguard (pip install androguard). Se manca, i controlli sull'APK sono SALTATI (non falliscono)."""
import sys, os, re, zipfile, hashlib
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
APK = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "android", "QuoteAbbonamenti.apk")
fails = 0
def check(name, cond, extra=""):
    global fails
    print(("PASS  " if cond else "FAIL  ") + name + ("" if cond else f"   -> {extra}"))
    if not cond: fails += 1

# --- manifest sorgente (sempre)
man = open(os.path.join(ROOT, "android/progetto/AndroidManifest.xml"), encoding="utf-8").read()
check("manifest sorgente: nessun android:debuggable", "debuggable" not in man)
check("manifest sorgente: nessun permesso INTERNET", "permission.INTERNET" not in man)
check("manifest sorgente: targetSdk 34", 'targetSdkVersion="34"' in man)
check("manifest sorgente: minSdk 23", 'minSdkVersion="23"' in man)
check("manifest sorgente: solo MainActivity esportata (BootReceiver non esportato dalla 3.7: B6)",
      len(re.findall(r'android:exported="true"', man)) == 1 and re.search(r'BootReceiver"\s+android:exported="false"', man))
check("manifest sorgente: ricevitori Alarm/Action non esportati",
      re.search(r'AlarmReceiver"\s+android:exported="false"', man) and re.search(r'ActionReceiver"\s+android:exported="false"', man))
check("manifest sorgente: allowBackup=false o regole di esclusione (vedi rapporto: oggi allowBackup=true senza regole)",
      'allowBackup="false"' in man or "dataExtractionRules" in man or "fullBackupContent" in man,
      "allowBackup=true senza fullBackupContent/dataExtractionRules: i dati finiscono nel backup Google")

# --- index.html incluso nell'APK vs repository
try:
    z = zipfile.ZipFile(APK)
    a = z.read("assets/www/index.html"); b = open(os.path.join(ROOT, "index.html"), "rb").read()
    check("APK: index.html identico a quello del repository", a == b,
          "differisce (%d vs %d byte, sha %s vs %s)" % (len(a), len(b), hashlib.sha1(a).hexdigest()[:8], hashlib.sha1(b).hexdigest()[:8]))
    for n in ["tutorial.mp4"] + [f"tutorial-{l}.mp4" for l in ("en", "de", "fr", "es")]:  # il video tutorial, uno per lingua
        check(f"APK: {n} identico", ("assets/www/" + n) in z.namelist() and os.path.isfile(os.path.join(ROOT, n)) and z.read("assets/www/" + n) == open(os.path.join(ROOT, n), "rb").read())
    check("APK: firmato (META-INF/*.RSA presente)", any(n.startswith("META-INF/") and n.endswith(".RSA") for n in z.namelist()))
except Exception as e:
    check("APK leggibile", False, str(e)); z = None

# --- manifest binario dell'APK
try:
    import logging; logging.disable(logging.CRITICAL)
    try:
        from loguru import logger; logger.remove()
    except Exception: pass
    from androguard.core.apk import APK as AP
    ap = AP(APK)
    x = ap.get_android_manifest_axml().get_xml().decode()
    check("APK: package ch.quoteabbonamenti.app", ap.get_package() == "ch.quoteabbonamenti.app")
    check("APK: minSdk 23 / targetSdk 34", (ap.get_min_sdk_version(), ap.get_target_sdk_version()) == ("23", "34"), (ap.get_min_sdk_version(), ap.get_target_sdk_version()))
    check("APK: non debuggable", "debuggable" not in x)
    perms = set(ap.get_permissions())
    exp = {"android.permission.POST_NOTIFICATIONS", "android.permission.RECEIVE_BOOT_COMPLETED", "android.permission.SCHEDULE_EXACT_ALARM",
           "android.permission.USE_EXACT_ALARM", "android.permission.VIBRATE"}
    check("APK: permessi esattamente quelli attesi (niente INTERNET)", perms == exp, sorted(perms ^ exp))
    check("APK: senza networkSecurityConfig/usesCleartextTraffic", "networkSecurityConfig" not in x and "usesCleartextTraffic" not in x)
    check("APK: firma v2/v3", ap.is_signed_v2() or ap.is_signed_v3())
    print("INFO  allowBackup nel manifest APK:", 'allowBackup="true"' in x)
    print("INFO  versione:", ap.get_androidversion_name(), ap.get_androidversion_code())
except ImportError:
    print("SKIP  androguard non installato: controlli sul manifest binario saltati")
except Exception as e:
    check("analisi manifest APK", False, repr(e))
sys.exit(1 if fails else 0)
