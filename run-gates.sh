#!/usr/bin/env bash
# Temporary gate runner; deleted after use.
cd "$(dirname "$0")"
out="$TMPDIR/gates"
mkdir -p "$out"
: > "$out/summary.txt"
for gate in lint typecheck build test test:types test:browser check:size check:publish check:treeshake docs:build docs:check; do
  npm run "$gate" > "$out/${gate//:/_}.log" 2>&1
  echo "$gate exit=$?" >> "$out/summary.txt"
done
echo done >> "$out/summary.txt"
