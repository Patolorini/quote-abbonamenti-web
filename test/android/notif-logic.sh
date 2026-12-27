#!/usr/bin/env bash
# Regole delle notifiche senza Android (NotifLogic.java): javac + java con org.json.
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
javac -nowarn -encoding UTF-8 -cp "$JAR" -d "$OUT" ../../android/progetto/src/ch/quoteabbonamenti/app/NotifLogic.java NotifLogicTest.java 2>&1 | grep -v "Picked up"
[ -f "$OUT/NotifLogicTest.class" ] || { echo "FAIL  le regole non compilano"; exit 1; }
java -Dstdout.encoding=UTF-8 -cp "$OUT:$JAR" NotifLogicTest 2> >(grep -v "Picked up" >&2)
