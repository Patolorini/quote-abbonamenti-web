#!/bin/bash
# Prove di sicurezza: stampa PASS (difeso) / FAIL (vulnerabile) / INFO / TEORICO. Non modifica l'app.
# Uso: test/sicurezza/run.sh [xss|import|lock|csv-link|sw|regressione-w1|android]   (senza argomenti: tutto; ~6-8 minuti)
cd "$(dirname "$0")" || exit 1
export NODE_PATH="${NODE_PATH:-$(npm root -g 2>/dev/null)}"
T="${1:-all}"; OUT=$(mktemp)
run() { echo "=== $1"; shift; "$@" 2>&1 | grep -v '^\[agent-proxy\]\|^- wa.me\|^If a host\|^Use the Read' | tee -a "$OUT"; }
for s in xss import lock csv-link sw regressione-w1; do [ "$T" = all -o "$T" = "$s" ] && run "$s" node "$s.js"; done
[ "$T" = all -o "$T" = android ] && run android ./android-statico.sh
echo; echo "=== RIEPILOGO: PASS=$(grep -c '^PASS' "$OUT")  FAIL=$(grep -c '^FAIL' "$OUT")  TEORICO=$(grep -c '^TEORICO' "$OUT")"
grep '^FAIL' "$OUT" | cut -c1-200; rm -f "$OUT"
