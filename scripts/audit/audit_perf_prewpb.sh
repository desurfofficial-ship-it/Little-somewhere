#!/bin/bash
# Pre-WP-B integration baseline perf (ac632a8 = 779bb07 + WP-A) for isolating
# WP-B's draw/program delta on the same tree. Same flow as the post-WP-B run.
set -u
cd /tmp/wt-int
git checkout -q ac632a8
SHOTS=/tmp/int_pre_wpb
mkdir -p "$SHOTS"
export AGENT_BROWSER_SESSION=stage4-int-pre
npx vite build > /tmp/int_pre_build.log 2>&1 || { echo "BUILD FAIL"; exit 1; }

setsid nohup npx vite preview --port=4191 --host=0.0.0.0 > /tmp/vite_intpre.log 2>&1 < /dev/null &
for i in $(seq 1 40); do curl -s -o /dev/null http://localhost:4191/ && break; sleep 0.5; done
echo "== server ready (pre-WP-B ac632a8)"

inject_mode() {
  npx tsx scripts/make_stage1_qa_saves.ts "$1" > /tmp/int_pre_save.json 2>/dev/null || { echo "SAVEGEN FAIL $1"; exit 1; }
  python3 - /tmp/int_pre_save.json << 'EOF'
import json, sys, base64
save = open(sys.argv[1]).read().strip()
js = ('const save = ' + json.dumps(save) + ';\n'
      'localStorage.setItem("little_somewhere_world_v1", save);\n'
      'localStorage.setItem("little_somewhere_journal_read_v1", "{}");\n'
      'Storage.prototype._origSI = Storage.prototype.setItem;\n'
      'Storage.prototype.setItem = function(){};\n'
      'Storage.prototype.removeItem = function(){};\n'
      'location.reload(); "injected";')
open('/tmp/inject.b64','w').write(base64.b64encode(js.encode()).decode())
EOF
  agent-browser eval -b "$(cat /tmp/inject.b64)" > /dev/null
  sleep 8
}

teleport() {
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerPos = {x: $1, z: $2}; w.playerFacing = $3; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'tp'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "${4:-6}"
}

close_sheet() {
  local open=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
  if [ "$open" = "true" ]; then
    agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', key: 'Escape', bubbles: true})); 'esc'" > /dev/null
    sleep 1.2
  fi
}

agent-browser set viewport 1440 900 > /dev/null
agent-browser open "http://localhost:4191/?autostart=1&perf=1" > /dev/null
sleep 9

for MODE in spring5 winter35 summer15 autumn25; do
  inject_mode "$MODE"
  teleport 1.6 -3.2 2.4 7
  close_sheet
  agent-browser eval "window.__LS_PERF__ && window.__LS_PERF__.reset(); 'reset'" > /dev/null
  sleep 6
  P=$(agent-browser eval "JSON.stringify(window.__LS_PERF__ ? window.__LS_PERF__.summary() : null)" 2>/dev/null | tail -1)
  echo "preWPB $MODE $P" | tee -a "$SHOTS/perf_rows_pre_wpb.txt"
done

agent-browser close > /dev/null 2>&1 || true
pkill -f "vite preview --port=4191" 2>/dev/null || true
echo "pre-WP-B baseline complete"
