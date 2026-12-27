#!/usr/bin/env bash
# Notifiche senza emulatore, con javac + java e org.json: le regole (NotifLogic.java) e Notifier.java con le classi Android finte di finto/.
# Uso: test/android/notif-logic.sh   (ORG_JSON=/percorso/json.jar; se manca lo scarica da repo1.maven.org fuori dal repository)
cd "$(dirname "$0")" || exit 2
command -v javac >/dev/null || { echo "SKIP  javac non trovato: regole Java delle notifiche non provate"; exit 0; }
JAR=${ORG_JSON:-${TMPDIR:-/tmp}/remabo-org-json/json-20240303.jar}
if [ ! -f "$JAR" ]; then
  mkdir -p "$(dirname "$JAR")"
  curl -sS -f -o "$JAR.tmp" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar && mv "$JAR.tmp" "$JAR" \
    || { echo "SKIP  org.json non disponibile (imposta ORG_JSON): regole Java delle notifiche non provate"; exit 0; }
fi
OUT=$(mktemp -d) || exit 2
trap 'rm -rf "$OUT"' EXIT
SRC=../../android/progetto/src/ch/quoteabbonamenti/app
javac -nowarn -encoding UTF-8 -cp "$JAR" -d "$OUT" "$SRC"/{NotifLogic,Notifier,ActionReceiver,AlarmReceiver}.java $(find finto -name '*.java') NotifLogicTest.java NotifierTest.java 2>&1 | grep -v "Picked up"
[ -f "$OUT/NotifLogicTest.class" ] && [ -f "$OUT/ch/quoteabbonamenti/app/NotifierTest.class" ] || { echo "FAIL  le regole non compilano"; exit 1; }
rc=0
java -Dstdout.encoding=UTF-8 -cp "$OUT:$JAR" NotifLogicTest 2> >(grep -v "Picked up" >&2) || rc=1
java -Dstdout.encoding=UTF-8 -cp "$OUT:$JAR" ch.quoteabbonamenti.app.NotifierTest 2> >(grep -v "Picked up" >&2) || rc=1
exit $rc
