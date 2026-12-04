#!/usr/bin/env bash
# Audit battery for the INTEGRATION tree (35b3517 = 779bb07 + WP-A + WP-B) in /tmp/wt-int
set -u
cd /tmp/wt-int
OUT=/tmp/int_battery.log
: > "$OUT"
run() { echo "=== $1 ===" >> "$OUT"; shift; "$@" >> "$OUT" 2>&1; echo "EXIT:$? ===" >> "$OUT"; }

run "npm test" npm test
run "tsc --noEmit" npx tsc --noEmit
run "npm run build" npm run build
run "layer boundaries" npx tsx scripts/check_layer_boundaries.ts
run "save size gate" npx tsx scripts/save_size_measurement.ts
run "longrun quick" npx tsx scripts/longrun_stress.ts --quick
echo "INTEGRATION BATTERY DONE" >> "$OUT"
