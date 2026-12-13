#!/usr/bin/env bash
# Esegue tutte le prove funzionali (Node + Playwright) e stampa PASS/FAIL per ogni controllo.
# Uso: bash test/funzionali/run.sh            (da qualsiasi cartella)
cd "$(dirname "$0")" || exit 1
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
tot_p=0; tot_f=0; falliti=()
for f in [0-9][0-9]-*.js; do
  echo; echo "######## $f"
  out=$(node "$f" 2>&1); echo "$out"
  p=$(echo "$out" | grep -c '^PASS'); k=$(echo "$out" | grep -c '^FAIL')
  tot_p=$((tot_p + p)); tot_f=$((tot_f + k))
  while IFS= read -r l; do falliti+=("$f: ${l#FAIL  }"); done < <(echo "$out" | grep '^FAIL' | cut -c1-160)
done
echo; echo "================ RIEPILOGO ================"
echo "PASS: $tot_p   FAIL: $tot_f"
for l in "${falliti[@]}"; do echo "  FAIL  $l"; done
[ "$tot_f" -eq 0 ]
