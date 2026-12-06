#!/bin/bash
# qa_living_depth_validation.sh — Living Depth campaign (2026-12-06) browser
# validation + perf comparison, following the BUILD 01-04 harness doctrine
# (identical veteran save + plaza hero framing so rows are comparable).
#
# Evidence: download/asset-qa/living-depth-campaign/
#   baseline-perf.jsonl            — perf row (WP-C/WP-E protocol)
#   ld_festival_plaza_desktop.png  — festival gathering (day 21 afternoon)
#   ld_woodshop_desktop.png        — woodshop interior (exhibit + tea corner)
#   ld_woodshop_mobile.png         — woodshop interior + HUD at 390x844
#   ld_plaza_mobile.png            — mobile HUD at the festival gathering
set -u
cd /home/z/my-project/work/ls-live

OUT_DIR="download/asset-qa/living-depth-campaign"
mkdir -p "$OUT_DIR"
PORT=4187

setsid nohup npx vite preview --port=$PORT --host=127.0.0.1 > /tmp/vite_preview_ld.log 2>&1 < /dev/null &
VITE_PID=$!
for i in $(seq 1 60); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 0.5; done
echo "server ready on $PORT"

npx tsx scripts/make_build03_veteran_save.ts > /tmp/ld_veteran.json

# ---- save stage helper: inject a JSON world into localStorage, then open autostart
open_with_save () { # save_json_path extra_query
  python3 - "$1" << 'EOF'
import base64, json, sys
save = json.loads(open(sys.argv[1]).read().strip())
js = 'localStorage.setItem("little_somewhere_world_v1", ' + json.dumps(json.dumps(save)) + ');\n"stored";'
open('/tmp/ld_save.b64', 'w').write(base64.b64encode(js.encode()).decode())
EOF
  agent-browser open "http://localhost:$PORT/" > /dev/null
  sleep 1
  agent-browser eval -b "$(cat /tmp/ld_save.b64)" > /dev/null
  agent-browser open "http://localhost:$PORT/?autostart=1&perf=1&v=ld-$RANDOM" > /dev/null
  sleep 1
  for i in $(seq 1 40); do
    st=$(agent-browser eval "document.body.dataset.state || 'none'" 2>/dev/null | tail -1)
    case "$st" in *play*) echo "playing after ${i}s"; break;; esac
    sleep 1
  done
}

agent-browser close > /dev/null 2>&1 || true
pkill -f "agent-browser" 2>/dev/null || true
sleep 1
agent-browser set viewport 1440 900 > /dev/null

# ============================================================
# 1. PERF ROW — WP-C/WP-E protocol: BUILD 03 veteran save,
#    plaza hero framing (2.0, 4.6, facing -2.1), 8s warmup +
#    20s measure, SwiftShader, 1440x900.
# ============================================================
python3 - << 'EOF'
import json
save = json.loads(open('/tmp/ld_veteran.json').read().strip())
save['playerPos'] = {'x': 2.0, 'z': 4.6}
save['exteriorPlayerPos'] = {'x': 2.0, 'z': 4.6}
save['playerFacing'] = -2.1
save['exteriorPlayerFacing'] = -2.1
json.dump(save, open('/tmp/ld_perf_save.json', 'w'))
EOF
open_with_save /tmp/ld_perf_save.json
agent-browser eval "window.__LS_PERF__ && window.__LS_PERF__.reset(); 'warmup-start'" > /dev/null
sleep 8
agent-browser eval "window.__LS_PERF__ && window.__LS_PERF__.reset(); 'perf-reset'" > /dev/null
sleep 20
PERF_SUMMARY=$(agent-browser eval "JSON.stringify(window.__LS_PERF__ ? window.__LS_PERF__.summary() : null)" 2>/dev/null | tail -1)
PERF_GL=$(agent-browser eval "(()=>{const c=document.createElement('canvas');const g=c.getContext('webgl2')||c.getContext('webgl');if(!g)return'n/a';const e=g.getExtension('WEBGL_debug_renderer_info');return e?String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)):String(g.getParameter(g.RENDERER));})()" 2>/dev/null | tail -1)
PERF_ERRORS=$(agent-browser errors 2>/dev/null | rg -c "Error" || echo 0)
printf '{"shot":"perf_living_depth_final","viewport":"1440x900","zoom":"1.0","note":"20s campaign-final baseline, BUILD 03 veteran golden-hour gameplay (plaza hero framing, WP-C/WP-E protocol)","gl":%s,"pageErrors":%s,"perf":%s}\n' \
  "${PERF_GL:-\"unknown\"}" "${PERF_ERRORS:-0}" "${PERF_SUMMARY:-null}" | tee -a "$OUT_DIR/baseline-perf.jsonl"
echo "perf: $PERF_SUMMARY"

# ============================================================
# 2. FESTIVAL PLAZA GATHERING (desktop) — day 21 is the
#    winter festival (day-of-season 1). Stage an exterior save
#    near the plaza in the afternoon and let the live sim walk
#    the cast to Fountain Square.
# ============================================================
python3 - << 'EOF'
import json
save = json.loads(open('/tmp/ld_veteran.json').read().strip())
save['day'] = 21
save['minuteOfDay'] = 700
save['playerPos'] = {'x': 2.0, 'z': 4.6}
save['exteriorPlayerPos'] = {'x': 2.0, 'z': 4.6}
save['playerFacing'] = -2.1
save['exteriorPlayerFacing'] = -2.1
save['playerLocation'] = 'exterior'
json.dump(save, open('/tmp/ld_festival_save.json', 'w'))
EOF
open_with_save /tmp/ld_festival_save.json
sleep 45
agent-browser screenshot "$OUT_DIR/ld_festival_plaza_desktop.png" > /dev/null
FEST_BUBBLES=$(agent-browser eval "document.querySelectorAll('[data-state]').length + ''" 2>/dev/null | tail -1)
echo "festival desktop captured (page state markers: $FEST_BUBBLES)"
FEST_ERRORS=$(agent-browser errors 2>/dev/null | rg -c "Error" || echo 0)
echo "festival desktop console errors: $FEST_ERRORS"

# ============================================================
# 3. WOODSHOP INTERIOR (desktop) — staged inside the shop on a
#    crate-rotation day (day % 3 === 1) with the tea poured, so
#    the exhibit swap + steam + guest stool are all visible.
# ============================================================
python3 - << 'EOF'
import json
save = json.loads(open('/tmp/ld_veteran.json').read().strip())
save['day'] = 22  # 22 % 3 === 1 -> orchard crate on the trestles
save['minuteOfDay'] = 870
save['playerLocation'] = 'woodshop_interior'
save['playerPos'] = {'x': -2.6, 'z': 0.0}
save['exteriorPlayerPos'] = {'x': 8.5, 'z': 13.0}
save['playerFacing'] = 1.2
save['exteriorPlayerFacing'] = -1.5707963
if isinstance(save.get('woodshopState'), dict):
    save['woodshopState']['teaCornerDay'] = 22
    save['woodshopState']['teaCups'] = 3
    save['woodshopState']['workbenchSessions'] = 4
    save['woodshopState']['workbenchDay'] = 22
json.dump(save, open('/tmp/ld_woodshop_save.json', 'w'))
EOF
open_with_save /tmp/ld_woodshop_save.json
sleep 4
agent-browser screenshot "$OUT_DIR/ld_woodshop_desktop.png" > /dev/null
echo "woodshop desktop captured"

# ============================================================
# 4. MOBILE 390x844 — festival plaza (live sim) + woodshop
#    interior, HUD readability + console errors.
# ============================================================
agent-browser set viewport 390 844 > /dev/null
open_with_save /tmp/ld_festival_save.json
sleep 45
agent-browser screenshot "$OUT_DIR/ld_plaza_mobile.png" > /dev/null
echo "mobile plaza captured"
open_with_save /tmp/ld_woodshop_save.json
sleep 4
agent-browser screenshot "$OUT_DIR/ld_woodshop_mobile.png" > /dev/null
MOBILE_ERRORS=$(agent-browser errors 2>/dev/null | rg -c "Error" || echo 0)
echo "mobile woodshop captured; console errors: $MOBILE_ERRORS"

agent-browser close > /dev/null 2>&1 || true
kill $VITE_PID 2>/dev/null || true
echo "Living Depth campaign validation captures complete."
