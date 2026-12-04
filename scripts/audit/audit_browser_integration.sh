#!/bin/bash
# Stage 4 INTEGRATION AUDIT — combined browser verification against the
# integration tree build (779bb07 + WP-A + WP-B), dist served on :4189.
# Scenarios: four-season plaza + perf rows (accent draw delta), WP-A pursuit
# end-to-end (People card, echo fire/retire/non-repeat, chronicle), mobile,
# renderer disclosure. Evidence -> download/asset-qa/stage4-integration/.
set -u
cd /tmp/wt-int
SHOTS=/home/z/my-project/download/asset-qa/stage4-integration
mkdir -p "$SHOTS"
export AGENT_BROWSER_SESSION=stage4-int-audit
SAVE=/tmp/int_pursuit_save.json

setsid nohup npx vite preview --port=4189 --host=0.0.0.0 > /tmp/vite_int.log 2>&1 < /dev/null &
for i in $(seq 1 40); do curl -s -o /dev/null http://localhost:4189/ && break; sleep 0.5; done
echo "== server ready"

errors_count() { agent-browser eval "window.__agentErrors ? window.__agentErrors.length : 0" 2>/dev/null; }

inject_json() { # $1 = path to full save JSON
  python3 - "$1" << 'EOF'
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

inject_mode() { # $1 = make_stage1_qa_saves mode
  npx tsx scripts/make_stage1_qa_saves.ts "$1" > /tmp/int_season_save.json 2>/dev/null || { echo "SAVEGEN FAIL $1"; exit 1; }
  inject_json /tmp/int_season_save.json
}

teleport() { # $1 x $2 z $3 facing $4 settle
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerPos = {x: $1, z: $2}; w.playerFacing = $3; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'tp'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "${4:-6}"
}

press_e() {
  agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyE', key: 'E', bubbles: true})); window.dispatchEvent(new KeyboardEvent('keyup', {code: 'KeyE', key: 'E', bubbles: true})); 'e-sent'" > /dev/null
  sleep 1.9
}

escape() {
  agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', key: 'Escape', bubbles: true})); window.dispatchEvent(new KeyboardEvent('keyup', {code: 'Escape', key: 'Escape', bubbles: true})); 'esc'" > /dev/null
  sleep 1.2
}

close_sheet() {
  local open=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
  if [ "$open" = "true" ]; then escape; fi
}

park_beside() { # $1 resident id [$2 settle]
  local rid="$1" settle=${2:-4}
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const r = w.npcRuntime && w.npcRuntime['$rid'] ? w.npcRuntime['$rid'].position : null; if (!r) return 'no-runtime'; w.playerPos = {x: r.x + 1.1, z: r.z + 0.2}; w.playerFacing = Math.PI; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'park'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "$settle"
  agent-browser eval "Math.round(Math.hypot(JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.x - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.x, JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.z - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.z)*10)/10" 2>/dev/null
}

journal_tab() {
  agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Open Pocket Journal'))?.click(); 'j'" > /dev/null
  sleep 1.5
  agent-browser eval "document.getElementById('$1')?.click(); 'tab'" > /dev/null
  sleep 1.5
}

perf_row() { # reset -> settle -> read summary JSON
  agent-browser eval "window.__LS_PERF__ && window.__LS_PERF__.reset(); 'reset'" > /dev/null
  sleep 6
  agent-browser eval "JSON.stringify(window.__LS_PERF__ ? window.__LS_PERF__.summary() : null)" 2>/dev/null | tail -1
}

# ════════════════════════════════════════════════════════════════════════════
agent-browser set viewport 1440 900 > /dev/null
agent-browser open "http://localhost:4189/?autostart=1&perf=1" > /dev/null
sleep 9
RENDERER=$(agent-browser eval "(() => { const c = document.createElement('canvas'); const gl = c.getContext('webgl'); if (!gl) return 'no-webgl'; const ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); })()" 2>/dev/null)
echo "== renderer: $RENDERER"

# ═══ S1: four-season plaza + perf rows (integration tree) ═══════════════════
for MODE in spring5 summer15 autumn25 winter35; do
  echo "== season: $MODE"
  inject_mode "$MODE"
  teleport 1.6 -3.2 2.4 7
  close_sheet
  P=$(perf_row)
  echo "   perf=$P"
  echo "$MODE $P" >> "$SHOTS/perf_rows_integration.txt"
  agent-browser screenshot "$SHOTS/${MODE}_plaza.png" > /dev/null
done

# ═══ S2: WP-A pursuit end-to-end on the integration tree ════════════════════
echo "== WP-A pursuit_y2 scenario"
npx tsx scripts/make_wpa_qa_save.ts pursuit_y2 > "$SAVE" 2>/dev/null || { echo "SAVEGEN FAIL"; exit 1; }
inject_json "$SAVE"
journal_tab "journal-tab-people"
PIP=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Pip')); if (!card) return 'no-pip-card'; return JSON.stringify({ pursuit: (card.textContent.match(/Collecting neighbor stories[^\\n]*/)||['none'])[0].slice(0,90) }); })()" 2>/dev/null)
echo "S2 pip_card=$PIP"
ARTHUR=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Arthur')); if (!card) return 'no-arthur-card'; return JSON.stringify({ pursuit: (card.textContent.match(/Restoring the old bench clock[^\\n]*/)||['none'])[0].slice(0,90) }); })()" 2>/dev/null)
echo "S2 arthur_card=$ARTHUR"
agent-browser screenshot "$SHOTS/int_people_pursuit_lines.png" > /dev/null
close_sheet
DIST=$(park_beside "arthur")
echo "S2 park_dist=$DIST"
SHEET='no-dialog'
for attempt in 1 2 3 4; do
  if [ "$attempt" -gt 1 ]; then park_beside "arthur" 4 > /dev/null; fi
  press_e
  SHEET=$(agent-browser eval "(() => { const d = document.querySelector('[role=\"dialog\"]'); return d ? d.textContent.slice(0, 400) : 'no-dialog'; })()" 2>/dev/null)
  if [[ "$SHEET" == *"bench clock"* ]]; then break; fi
  close_sheet
done
echo "S2 echo=${SHEET:0:180}"
agent-browser screenshot "$SHOTS/int_pursuit_echo_fires.png" > /dev/null
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /tick again/i.test(b.textContent||''))?.click(); 'warm'" > /dev/null
sleep 1.5
close_sheet
sleep 1
RETIRED=$(agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const rows = w.npcMemories && typeof w.npcMemories === 'object' ? w.npcMemories.arthur : null; if (!rows) return 'no-rows'; return JSON.stringify(rows.filter(m => (m.tag||'').indexOf('pursuit_') === 0).map(m => ({tag: m.tag, mentioned: m.mentionedToPlayer}))); })()" 2>/dev/null)
echo "S2 retirement=$RETIRED"
park_beside "arthur" 4 > /dev/null
press_e
SHEET2=$(agent-browser eval "(() => { const d = document.querySelector('[role=\"dialog\"]'); return d ? d.textContent.slice(0, 300) : 'no-dialog'; })()" 2>/dev/null)
if [[ "$SHEET2" == *"bench clock"* ]]; then echo "S3 VERDICT=repeated(FAIL)"; else echo "S3 VERDICT=not-repeated(OK)"; fi
close_sheet
journal_tab "journal-tab-memories"
CHRON=$(agent-browser eval "(() => { const txt = document.body.textContent || ''; return JSON.stringify({ marker: txt.includes('Kept in the neighborhood record'), milestoneRow: (txt.match(/Arthur began the bench clock restoration/)||['absent'])[0] }); })()" 2>/dev/null)
echo "S4 chronicle=$CHRON"
agent-browser screenshot "$SHOTS/int_chronicle_milestone.png" > /dev/null
close_sheet

# ═══ S5: mobile 390x844 on the integration tree ═════════════════════════════
echo "== mobile 390x844"
agent-browser set viewport 390 844 > /dev/null
sleep 2
journal_tab "journal-tab-people"
MPIP=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Pip')); if (!card) return 'no-card'; const r = card.getBoundingClientRect(); return JSON.stringify({ visible: r.width > 0 && r.height > 0, pursuit: (card.textContent.match(/Collecting neighbor stories[^\\n]*/)||['none'])[0].slice(0,60) }); })()" 2>/dev/null)
echo "S5 mobile_pip=$MPIP"
agent-browser screenshot "$SHOTS/int_mobile_people.png" > /dev/null
close_sheet
inject_mode "spring5"
teleport 1.6 -3.2 2.4 6
agent-browser screenshot "$SHOTS/int_mobile_spring_plaza.png" > /dev/null

echo "== done: errors=$(errors_count)"
agent-browser close > /dev/null 2>&1 || true
pkill -f "vite preview --port=4189" 2>/dev/null || true
echo "integration evidence complete"
