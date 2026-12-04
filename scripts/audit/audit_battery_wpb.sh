#!/usr/bin/env bash
# Audit battery for WP-B combined tree (3acb137) on the main worktree + baseline longrun check (d9d6ff4)
set -u
cd /home/z/my-project/Little-somewhere
OUT=/tmp/wpb_battery.log
: > "$OUT"
run() { echo "=== $1 ===" >> "$OUT"; shift; "$@" >> "$OUT" 2>&1; echo "EXIT:$? ===" >> "$OUT"; }

run "npm test" npm test
run "tsc --noEmit" npx tsc --noEmit
run "npm run build" npm run build
run "layer boundaries" npx tsx scripts/check_layer_boundaries.ts
run "save size gate" npx tsx scripts/save_size_measurement.ts
run "longrun quick" npx tsx scripts/longrun_stress.ts --quick
echo "WPB BATTERY DONE" >> "$OUT"
