#!/usr/bin/env bash
# Prove di robustezza, prestazioni e accessibilita. Uso: test/robustezza/run.sh [01 02 ...]
# Serve: node con playwright, e axe-core in $AXE_PATH (vedi lib.js).
cd "$(dirname "$0")"
REPO="$(cd ../.. && pwd)"
PORT="${PORT:-8765}"
mkdir -p out
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$REPO" >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
export BASE="http://localhost:$PORT"
FILES=${@:-"01 02 03 04 05"}
for n in $FILES; do
  f=$(ls ${n}-*.js)
  echo "=== $f ==="
  node "$f" 2>&1 | tee "out/${f%.js}.txt"
done
echo "=== RIEPILOGO ==="
cat out/*.txt | grep -c '^PASS' | sed 's/^/PASS: /'
cat out/*.txt | grep -c '^FAIL' | sed 's/^/FAIL: /'
