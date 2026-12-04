#!/bin/bash
# Stage 4 WP-A — pursuit chapters: real gameplay browser evidence run.
# Drives the production build in headless Chromium via agent-browser (the
# established scripts/qa_stage3_evidence.sh workflow, reused not reinvented):
#   1. People card pursuit line — Year-2 world, every pursuit turned at 40→41
#   2. Echo lifecycle — the pursuit stage-turn echo fires on meeting, retires
#      on the warm choice, and never repeats
#   3. Chronicle milestone — the mem_pursuit_ rows surface in the Memories tab
#      with the "Kept in the neighborhood record" marker
#   4. Mobile usability — 390x844 sweep of the People card pursuit line
#
# QA fixture (scripts/make_wpa_qa_save.ts pursuit_y2): a deterministic Year-2
# world (day 41, spring, afternoon) crafted through the REAL reducer — day-40
# baseline, all ten beats witnessed, the 40 → 41 seam evaluated. Every
# resident is met (friendly band) so People cards and everyday talk are live.
# Higher-band topics (quests/personal arcs) legitimately outrank the echo in
# selection; the echo fixture residents (arthur) were chosen so that with the
# save's crafted flags no higher-band topic outranks the pursuit echo —
# mirroring the documented fixture discipline of encounterEcho.test.ts /
# sharedVisitEcho.test.ts.
# Screenshots land in /home/z/my-project/download/asset-qa/stage4-wpa/.
# Usage: bash scripts/qa_wpa_evidence.sh
set -u
cd /home/z/my-project/Little-somewhere
SHOTS=/home/z/my-project/download/asset-qa/stage4-wpa
SAVE=/tmp/wpa_current.json
mkdir -p "$SHOTS"
rm -f "$SHOTS"/*.png

export AGENT_BROWSER_SESSION=stage4-wpa-evidence

# ── server: production preview (matches the shipped artifact) ────────────────
setsid nohup npx vite preview --port=4176 --host=0.0.0.0 > /tmp/vite_wpa.log 2>&1 < /dev/null &
for i in $(seq 1 40); do
  curl -s -o /dev/null http://localhost:4176/ && break
  sleep 0.5
done
echo "== server ready"

errors_count() {
  agent-browser eval "window.__agentErrors ? window.__agentErrors.length : 0" 2>/dev/null
}

inject_json() { # $1 = path to a full save JSON file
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

teleport() { # $1 x $2 z $3 facing $4 settle
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerPos = {x: $1, z: $2}; w.playerFacing = $3; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'tp'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "${4:-6}"
}

park_beside() { # $1 resident id [$2 settle]
  local rid="$1" settle=${2:-4}
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const r = w.npcRuntime && w.npcRuntime['$rid'] ? w.npcRuntime['$rid'].position : null; if (!r) return 'no-runtime'; w.playerPos = {x: r.x + 1.1, z: r.z + 0.2}; w.playerFacing = Math.PI; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'park'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "$settle"
  agent-browser eval "Math.round(Math.hypot(JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.x - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.x, JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.z - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.z)*10)/10" 2>/dev/null
}

journal_tab() { # $1 tab element id
  agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Open Pocket Journal'))?.click(); 'j'" > /dev/null
  sleep 1.5
  agent-browser eval "document.getElementById('$1')?.click(); 'tab'" > /dev/null
  sleep 1.5
}

# ════════════════════════════════════════════════════════════════════════════
agent-browser set viewport 1440 900 > /dev/null
agent-browser open "http://localhost:4176/?autostart=1" > /dev/null
sleep 8

# ═══ S1: People card pursuit line (Year-2 world, all ten turned) ════════════
echo "== 1. People card pursuit line (A3)"
npx tsx scripts/make_wpa_qa_save.ts pursuit_y2 > "$SAVE" 2>/dev/null || { echo "SAVEGEN FAIL"; exit 1; }
inject_json "$SAVE"
journal_tab "journal-tab-people"
PIP=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Pip')); if (!card) return 'no-pip-card'; return JSON.stringify({ pursuit: (card.textContent.match(/Collecting neighbor stories[^\\n]*/)||['none'])[0], bio: (card.textContent.match(/You will remember: [^\\n]+/)||['absent'])[0].slice(0,80) }); })()" 2>/dev/null)
echo "S1 pip_card=$PIP"
ARTHUR=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Arthur')); if (!card) return 'no-arthur-card'; return JSON.stringify({ pursuit: (card.textContent.match(/Restoring the old bench clock[^\\n]*/)||['none'])[0] }); })()" 2>/dev/null)
echo "S1 arthur_card=$ARTHUR"
agent-browser screenshot "$SHOTS/01_people_pursuit_lines.png" > /dev/null
close_sheet

# ═══ S2: the pursuit echo fires on meeting and retires on the warm choice ═══
echo "== 2. Echo lifecycle (A4 end-to-end)"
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
echo "S2 echo_sheet=${SHEET:0:220}"
agent-browser screenshot "$SHOTS/02_pursuit_echo_fires.png" > /dev/null
# The warm choice retires exactly the surfaced memory (markMemoryTagsMentioned).
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /tick again/i.test(b.textContent||''))?.click(); 'warm-choice'" > /dev/null
sleep 1.5
agent-browser screenshot "$SHOTS/03_pursuit_echo_end.png" > /dev/null
close_sheet
sleep 1
RETIRED=$(agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const decode = null; const rows = w.npcMemories && typeof w.npcMemories === 'object' ? w.npcMemories.arthur : null; if (!rows) return 'no-rows(compact)'; return JSON.stringify(rows.filter(m => (m.tag||'').indexOf('pursuit_') === 0).map(m => ({tag: m.tag, mentioned: m.mentionedToPlayer}))); })()" 2>/dev/null)
echo "S2 retirement=$RETIRED"

# ═══ S3: the echo never repeats ═════════════════════════════════════════════
echo "== 3. Echo non-repetition"
park_beside "arthur" 4 > /dev/null
press_e
SHEET2=$(agent-browser eval "(() => { const d = document.querySelector('[role=\"dialog\"]'); return d ? d.textContent.slice(0, 300) : 'no-dialog'; })()" 2>/dev/null)
echo "S3 second_sheet=${SHEET2:0:180}"
if [[ "$SHEET2" == *"bench clock"* ]]; then echo "S3 VERDICT=repeated(FAIL)"; else echo "S3 VERDICT=not-repeated(OK)"; fi
agent-browser screenshot "$SHOTS/04_after_echo_other_topic.png" > /dev/null
close_sheet

# ═══ S4: chronicle milestone in the Memories tab ════════════════════════════
echo "== 4. Chronicle milestone (A5)"
journal_tab "journal-tab-memories"
CHRON=$(agent-browser eval "(() => { const txt = document.body.textContent || ''; const marker = txt.includes('Kept in the neighborhood record'); const m = txt.match(/Arthur began the bench clock restoration/); return JSON.stringify({ marker, milestoneRow: m ? m[0] : 'absent' }); })()" 2>/dev/null)
echo "S4 chronicle=$CHRON"
agent-browser screenshot "$SHOTS/05_chronicle_milestone.png" > /dev/null
close_sheet

# ═══ S5: mobile 390x844 — People card pursuit line sweep ════════════════════
echo "== 5. Mobile 390x844 (A3 mobile)"
agent-browser set viewport 390 844 > /dev/null
sleep 2
journal_tab "journal-tab-people"
MPIP=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Pip')); if (!card) return 'no-card'; const r = card.getBoundingClientRect(); return JSON.stringify({ pursuit: (card.textContent.match(/Collecting neighbor stories[^\\n]*/)||['none'])[0].slice(0,80), visible: r.width > 0 && r.height > 0 }); })()" 2>/dev/null)
echo "S5 mobile_pip=$MPIP"
agent-browser screenshot "$SHOTS/06_mobile_people_pursuit.png" > /dev/null
close_sheet

echo "== done: errors=$(errors_count)"
agent-browser close > /dev/null 2>&1 || true
pkill -f "vite preview --port=4176" 2>/dev/null || true
echo "evidence complete"
