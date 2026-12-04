#!/usr/bin/env bash
# Stage 4 integration audit — WP-A isolated battery (a2b5a25 in /tmp/wt-wpa)
set -u
cd /tmp/wt-wpa
OUT=/tmp/wpa_battery.log
: > "$OUT"
run() { echo "=== $1 ===" >> "$OUT"; shift; "$@" >> "$OUT" 2>&1; echo "EXIT:$? ===" >> "$OUT"; }

run "npm test" npm test
run "tsc --noEmit" npx tsc --noEmit
run "layer boundaries" npx tsx scripts/check_layer_boundaries.ts
run "save size gate" npx tsx scripts/save_size_measurement.ts
run "longrun quick" npx tsx scripts/longrun_stress.ts --quick
echo "BATTERY DONE" >> "$OUT"
