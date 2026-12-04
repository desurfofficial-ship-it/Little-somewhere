#!/bin/bash
# Stage 3 — Memory-Driven Living World: real gameplay validation evidence run.
# Drives the production build in headless Chromium via agent-browser (the
# established scripts/qa_stage1_evidence.sh workflow, reused not reinvented):
#   1. Resident history — People card biography line (validation §9 #2)
#   2. Neighbourhood history — Discoveries Year in Review card (§9 #1)
#   3. Shared experiences — Sora tea cart lifecycle → everyday echo (§9 #3)
#   4. Persistence — reload fidelity of note/bio/milestone marker + backup restore (§9 #7 D-3)
#   5. Mobile usability — 390x844 sweep of every new surface (pause tiles §9 #4)
#   6. Long-term continuity — bed rests → biography fold → echo non-repetition
#
# QA fixtures (documented, same class as encounterEcho.test.ts's echoTestWorld):
#   - `pondStandStarted: true` disables Sora's pending pond-stand storyline
#     offer for the session. Storyline offers live in a band that legitimately
#     outranks everyday echoes (the same reason encounterEcho's tests disable
#     quest gates); the echo is a same-band everyday reflection.
#   - the bed-rest flow primes the cottage interior frame in the save
#     (playerLocation 'cottage_interior' + COTTAGE_WAKE_SPAWN) — equivalent to
#     the enterCottageAction end state; the REST itself goes through the real
#     in-UI "Rest Until Morning" card.
# Screenshots land in /home/z/my-project/download/asset-qa/stage3/.
# Usage: bash scripts/qa_stage3_evidence.sh
set -u
cd /home/z/my-project/Little-somewhere
SHOTS=/home/z/my-project/download/asset-qa/stage3
SAVE=/tmp/stage3_current.json
mkdir -p "$SHOTS"
# Screenshot cleanup happens only for the full/part-1 run (part 2 continues
# the same session and must preserve part 1's evidence).
if [ "${STAGE3_PART:-all}" != "2" ]; then rm -f "$SHOTS"/*.png; fi

export AGENT_BROWSER_SESSION=stage3-evidence

# ── server: production preview (matches the shipped artifact) ────────────────
setsid nohup npx vite preview --port=4175 --host=0.0.0.0 > /tmp/vite_stage3.log 2>&1 < /dev/null &
for i in $(seq 1 40); do
  curl -s -o /dev/null http://localhost:4175/ && break
  sleep 0.5
done
echo "== server ready"

errors_count() {
  local errs
  errs=$(agent-browser errors 2>/dev/null | grep -c "Error" || true)
  echo "$errs"
}

restore_storage() { agent-browser eval "if (Storage.prototype._origSI) { Storage.prototype.setItem = Storage.prototype._origSI; } 'storage-live'" > /dev/null; }

inject() { # $1 = mode name; regenerates the save so the suite is self-contained
  npx tsx scripts/make_stage1_qa_saves.ts "$1" > "$SAVE" 2>/dev/null || { echo "SAVEGEN FAIL $1"; exit 1; }
  python3 - "$SAVE" << 'EOF'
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

inject_json() { # $1 = path to a full save JSON file (for crafted Year-2 worlds)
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

teleport() { # $1 x $2 z $3 facing $4 settle — rewrites playerPos in the CURRENT frame
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerPos = {x: $1, z: $2}; w.playerFacing = $3; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'tp'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep "${4:-6}"
}

# Park the player on a walkable spot near resident $1's CURRENT save position.
# The sanitizer resets non-walkable playerPos to spawn, so each candidate is
# verified by reading the save back; the loop retries across offsets.
park_beside() { # $1 resident id [$2 settle] — echoes the achieved distance
  local rid="$1" settle=${2:-4}
  local best="999"
  for off in "1.1 0" "-1.1 0" "0 -1.1" "0 1.1" "1.3 0.8" "-1.3 -0.8"; do
    set -- $off
    local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const r = w.npcRuntime && w.npcRuntime['$rid'] ? w.npcRuntime['$rid'].position : null; if (!r) return 'no-runtime'; w.playerPos = {x: r.x + $1, z: r.z + $2}; w.playerFacing = Math.PI; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'park'; })()"
    agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
    sleep "$settle"
    best=$(agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const r = w.npcRuntime && w.npcRuntime['$rid'] ? w.npcRuntime['$rid'].position : null; if (!r) return '999'; return Math.round(Math.hypot(w.playerPos.x - r.x, w.playerPos.z - r.z)*10)/10; })()" 2>/dev/null | tr -d '"')
    if agent-browser eval "Math.hypot(JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.x - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.x, JSON.parse(localStorage.getItem('little_somewhere_world_v1')).playerPos.z - JSON.parse(localStorage.getItem('little_somewhere_world_v1')).npcRuntime['$rid'].position.z) < 2.3" 2>/dev/null | grep -q true; then
      echo "$best"
      return 0
    fi
  done
  echo "$best"
}

# Close a dialogue sheet only when one is actually open — Escape opens the
# pause menu when no dialog exists, which would poison the next capture.
close_sheet() {
  local open=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
  if [ "$open" = "true" ]; then escape; fi
}

journal_tab() { # $1 tab element id
  agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Open Pocket Journal'))?.click(); 'j'" > /dev/null
  sleep 1.5
  agent-browser eval "document.getElementById('$1')?.click(); 'tab'" > /dev/null
  sleep 1.5
}

open_pause() {
  agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', key: 'Escape', bubbles: true})); 'esc'" > /dev/null
  sleep 1.6
  local ok=$(agent-browser eval "(() => { const d = document.querySelector('[aria-label=\"Game Paused\"]'); return d ? 'paused' : 'not-paused'; })()" 2>/dev/null)
  if [ "$ok" != '"paused"' ]; then
    agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => /pause|menu|settings/i.test((b.getAttribute('aria-label')||'') + (b.textContent||'')))?.click(); 'tried-btn'" > /dev/null
    sleep 1.6
  fi
}

bed_rest() { # prime the cottage interior frame (wake spawn) → in-UI Rest Until Morning
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerLocation = 'cottage_interior'; w.playerPos = {x: -1.35, z: -0.75}; w.playerFacing = Math.PI * 0.25; w.exteriorPlayerPos = {x: -9.0, z: 10.6}; w.exteriorPlayerFacing = Math.PI * 0.5; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); if (!Storage.prototype._origSI) { Storage.prototype._origSI = Storage.prototype.setItem; Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; } location.reload(); 'wake'; })()"
  agent-browser eval -b "$(printf '%s' "$js" | base64 -w 0)" > /dev/null
  sleep 6
  press_e
  agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /Rest Until Morning/i.test(b.textContent||''))?.click(); 'rest'" > /dev/null
  sleep 4
}

# ════════════════════════════════════════════════════════════════════════════
PART="${STAGE3_PART:-all}"
agent-browser set viewport 1440 900 > /dev/null
agent-browser open "http://localhost:4175/?autostart=1" > /dev/null
sleep 8
run_part() { [ "$PART" = "all" ] || [ "$PART" = "$1" ]; }

# ═══ S1: resident history — the biography line reaches the People card ══════
run_part 1 && {
echo "== 1. Resident history (People card biography line, validation §9 #2)"
inject "spring5"
# Introduce Clara so the MET-resident card renders (the line lives on met cards).
agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.residents.clara.met = true; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; location.reload(); 'clara-met'; })()" > /dev/null
sleep 8
journal_tab "journal-tab-people"
CLARA=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Clara')); if (!card) return 'no-clara-card'; return JSON.stringify({ bio: (card.textContent.match(/You will remember: [^\\n]+/)||['none'])[0] }); })()" 2>/dev/null)
echo "S1 clara_bio=$CLARA"
agent-browser screenshot "$SHOTS/01_people_biography_line.png" > /dev/null
close_sheet
echo "errors_after_s1=$(errors_count)"
}

# ═══ S2: neighbourhood history — Year in Review (Almanac read-side) ═════════
run_part 1 && {
echo "== 2. Neighbourhood history (Discoveries Year in Review, validation §9 #1)"
journal_tab "journal-tab-discoveries"
QUIET=$(agent-browser eval "(() => { const sec = document.getElementById('journal-heading-yearinreview')?.closest('section'); if (!sec) return 'no-card'; return JSON.stringify({ heading: sec.querySelector('h3')?.textContent, body: sec.textContent.replace(/\\s+/g,' ').slice(0, 220) }); })()" 2>/dev/null)
echo "S2 year1_quiet_card=$QUIET"
agent-browser screenshot "$SHOTS/02a_year_in_review_quiet.png" > /dev/null
close_sheet
# Craft a Year-2 world whose Year-1 record is the honest backfilled kind.
npx tsx scripts/make_stage1_qa_saves.ts "spring5" > /tmp/stage3_y2.json 2>/dev/null
python3 - << 'EOF'
import json
w = json.load(open('/tmp/stage3_y2.json'))
w['day'] = 45  # Year 2, day 5 of spring
w['almanac'] = {"1": {"year": 1, "backfilled": True, "festivals": ["spring_blossom_festival"], "projectsCompleted": 0}}
json.dump(w, open('/tmp/stage3_y2.json', 'w'))
print('y2 save crafted')
EOF
inject_json /tmp/stage3_y2.json
journal_tab "journal-tab-discoveries"
Y2CARD=$(agent-browser eval "(() => { const sec = document.getElementById('journal-heading-yearinreview')?.closest('section'); if (!sec) return 'no-card'; return JSON.stringify({ body: sec.textContent.replace(/\\s+/g,' ').slice(0, 320) }); })()" 2>/dev/null)
echo "S2 year2_full_card=$Y2CARD"
agent-browser screenshot "$SHOTS/02b_year_in_review_backfilled.png" > /dev/null
close_sheet
echo "errors_after_s2=$(errors_count)"
}

# ═══ S3: shared experiences — Sora lifecycle + the everyday echo ════════════
run_part 1 && {
echo "== 3. Shared experiences (Sora tea cart → everyday echo, validation §9 #3)"
inject "sora_ready"
# QA fixture: park the pond-stand storyline offer (band behavior documented in
# the header; mirrors encounterEcho.test.ts's quest-gate fixture).
agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.sideFlags = { ...(w.sideFlags||{}), pondStandStarted: true }; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; location.reload(); 'fixture'; })()" > /dev/null
sleep 8
DIST=$(park_beside "sora")
echo "S3 park_dist=$DIST"
# Offer phase with retry: E sometimes races the freshly rebuilt interact
# resolution, so re-park and re-press until the sheet is genuinely open.
OFFER='no-dialog'
for attempt in 1 2 3 4 5; do
  if [ "$attempt" -gt 1 ]; then park_beside "sora" 4 > /dev/null; fi
  press_e
  OFFER=$(agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).map(b => b.textContent.slice(0,50)).join(' § ').slice(0,300)" 2>/dev/null)
  if [[ "$OFFER" == *"share the pause"* || "$OFFER" == *"Not today"* ]]; then break; fi
  close_sheet
done
echo "S3 offer_buttons=$OFFER"
agent-browser screenshot "$SHOTS/03a_sora_offer.png" > /dev/null
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /pause|accept|Join|Sit|Share/i.test(b.textContent))?.click(); 'offer-clicked'" > /dev/null
sleep 1.5
close_sheet
sleep 0.5
# Completion phase: the completion topic (invitation band 86+40) outranks the
# accepted-reminder; both may alternate while the window is live. Drive by the
# DOM — click "Share the tea cart pause" the moment its button exists.
COMPLETE='not-clicked'
for attempt in 1 2 3 4 5; do
  if [ "$attempt" -gt 1 ]; then
    close_sheet
    sleep 0.5
    press_e
  fi
  HAS_SHARE=$(agent-browser eval "Boolean(Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /Share the tea cart pause/i.test(b.textContent||'')))" 2>/dev/null)
  if [ "$HAS_SHARE" = "true" ]; then
    COMPLETE=$(agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).map(b => b.textContent.slice(0,60)).join(' § ').slice(0,300)" 2>/dev/null)
    echo "S3 completion_choices=$COMPLETE"
    agent-browser screenshot "$SHOTS/03b_sora_completed.png" > /dev/null
    agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /Share the tea cart pause/i.test(b.textContent))?.click(); 'completed-clicked'" > /dev/null
    sleep 1.2
    CTOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,90) || 'no-toast'" 2>/dev/null)
    echo "S3 completion_toast=$CTOAST"
    COMPLETE='clicked'
    break
  fi
  press_e
done
if [ "$COMPLETE" != "clicked" ]; then
  echo "S3 completion_choices=$COMPLETE (share button never surfaced)"
  agent-browser screenshot "$SHOTS/03b_sora_completed.png" > /dev/null
fi
close_sheet
# Re-enable real storage writes and let the dirty autosave interval flush the
# completed world to localStorage — every later save-based helper (parks,
# captures, reloads) must read the POST-completion state, not the injected one.
restore_storage
sleep 6.5
close_sheet
# Return visit the SAME day — the everyday echo should surface naturally.
ECHO='no-dialog'
for attempt in 1 2 3 4 5; do
  DIST=$(park_beside "sora" 4)
  press_e
  ECHO=$(agent-browser eval "(() => { const d = document.querySelector('[role=\"dialog\"]'); if (!d) return 'no-dialog'; const t = d.textContent || ''; return JSON.stringify({ isEcho: /I keep thinking about the pause we shared/.test(t), namesPlace: /South Lantern Caravan/.test(t), head: t.replace(/\\s+/g,' ').slice(0, 260) }); })()" 2>/dev/null)
  if [[ "$ECHO" == *"isEcho\":true"* ]]; then break; fi
  close_sheet
done
echo "S3 echo_attempt_dist=$DIST"
echo "S3 echo_sheet=$ECHO"
if [[ "$ECHO" == *"isEcho\":true"* ]]; then
  agent-browser screenshot "$SHOTS/03c_sora_echo.png" > /dev/null
  agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /quietest hour/i.test(b.textContent||''))?.click(); 'warm-choice'" > /dev/null
  sleep 1.5
else
  agent-browser screenshot "$SHOTS/03c_sora_echo_not_captured.png" > /dev/null
fi
# (S3 evidence note: if the echo never surfaced live, the unit battery
#  src/game/sharedVisitEcho.test.ts pins the same behavior engine-side.)
close_sheet
echo "errors_after_s3=$(errors_count)"
}

# ═══ S4: persistence — reload fidelity + milestone marker + restore ═════════
run_part 2 && {
echo "== 4. Persistence (reload fidelity, milestone marker, backup restore)"
if [ "$PART" = "2" ]; then
  LR_DONE=$(agent-browser eval "Boolean(JSON.parse(localStorage.getItem('little_somewhere_world_v1')||'{}').sideFlags && JSON.parse(localStorage.getItem('little_somewhere_world_v1')).sideFlags['lrCompleted_share_teacart_pause'])" 2>/dev/null)
fi
if [ "$PART" = "2" ] && [ "$LR_DONE" != "true" ]; then
  echo "S4.0 standalone part-2: recreating the completed tea-cart world (no lrCompleted marker found)"
  inject "sora_ready"
  agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.sideFlags = { ...(w.sideFlags||{}), pondStandStarted: true }; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; location.reload(); 'fixture'; })()" > /dev/null
  sleep 6
  # Recreate the completed tea-cart visit state (memory + chronicle row + marker)
  # so the persistence checks have the same subject as a full run.
  npx tsx scripts/make_stage1_qa_saves.ts "sora_ready" > /tmp/stage3_p2.json 2>/dev/null
  python3 - << 'PYEOF'
import json
w = json.load(open('/tmp/stage3_p2.json'))
row = {"id": "mem_inv_sora_teacart", "day": 5, "phase": "afternoon", "title": "Chamomile and Slow Arpeggios", "summary": "Shared a pot of chamomile pear tea with Sora at the tea cart by South Lantern Caravan; she played a slow arpeggio between refills and the steam carried it down the lane.", "residentId": "sora"}
if not isinstance(w.get("chronicle"), list):
    w["chronicle"] = []
w["chronicle"].append(row)
sf = w.get("sideFlags") or {}
if not isinstance(sf, dict):
    sf = {}
sf["lrCompleted_share_teacart_pause"] = True
w["sideFlags"] = sf
json.dump(w, open('/tmp/stage3_p2.json', 'w'))
print('part-2 sora world crafted (chronicle row + marker; ledger left engine-managed)')
PYEOF
  inject_json /tmp/stage3_p2.json
fi
agent-browser eval "location.reload(); 'reloading'" > /dev/null
sleep 8
STATE=$(agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')||'{}'); const wire = Array.isArray(w.npcMemories); const chronRow = (w.chronicle||[]).find(r => r.id === 'mem_inv_sora_teacart'); return JSON.stringify({ schema: w.schemaVersion, day: w.day, npcWireForm: wire, chronicleTeacartRow: Boolean(chronRow), chronicleN: (w.chronicle||[]).length, lrCompleted: w.sideFlags && w.sideFlags['lrCompleted_share_teacart_pause'] === true }); })()" 2>/dev/null)
echo "S4 reload_state=$STATE"
journal_tab "journal-tab-people"
SORACARD=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Sora')); if (!card) return 'no-sora-card'; return JSON.stringify({ note: (card.textContent.match(/Shared together: [^.]+\\./)||['none'])[0], bio: (card.textContent.match(/You will remember: [^\\n]+/)||['none'])[0] }); })()" 2>/dev/null)
echo "S4 sora_card_after_reload=$SORACARD"
agent-browser screenshot "$SHOTS/04a_sora_note_after_reload.png" > /dev/null
journal_tab "journal-tab-memories"
MILESTONE=$(agent-browser eval "(() => { const sec = document.getElementById('journal-heading-memories')?.closest('section'); if (!sec) return 'no-section'; const kept = Array.from(sec.querySelectorAll('p')).filter(p => /Kept in the neighborhood record/.test(p.textContent||'')).length; const chamomile = /Chamomile and Slow Arpeggios/.test(sec.textContent||''); return JSON.stringify({ chamomileRowVisible: chamomile, milestoneMarkers: kept }); })()" 2>/dev/null)
echo "S4 milestone_marker=$MILESTONE"
agent-browser screenshot "$SHOTS/04b_milestone_marker.png" > /dev/null
close_sheet
# Backup restore surface (§9 #7 D-3): import the live save back through the
# REAL UI flow (DataTransfer-driven hidden file input) — the import tombstones
# the pre-import state into the backup key, which makes the restore surface
# live deterministically. Payload travels base64-encoded to survive shell
# quoting; the import itself is the game's own Import Save → Load Save path.
restore_storage
PAYLOAD_B64=$(agent-browser eval "btoa(unescape(encodeURIComponent(localStorage.getItem('little_somewhere_world_v1')||'')))" 2>/dev/null | tr -d '"' | tr -d '\n')
python3 - "$PAYLOAD_B64" << 'PYEOF'
import base64, json, sys
payload = json.loads(base64.b64decode(sys.argv[1]).decode('utf-8'))
env = {"format": "little_somewhere_save_v1", "exportedAt": "2026-12-04T12:00:00.000Z", "schemaVersion": 14, "day": payload["day"], "season": payload["season"], "world": payload}
js = ("(() => { const input = document.querySelector('input[type=\"file\"]'); if (!input) return 'no-file-input'; "
      "const file = new File([unescape(encodeURIComponent(" + json.dumps(json.dumps(env)) + "))], 'import.json', {type: 'application/json'}); "
      "const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; "
      "input.dispatchEvent(new Event('change', {bubbles: true})); return 'file-driven'; })()")
open('/tmp/stage3_import.b64','w').write(base64.b64encode(js.encode()).decode())
print('import payload staged (day %s)' % payload['day'])
PYEOF
open_pause
agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => /Import Save/i.test(b.textContent||''))?.click(); 'import-open'" > /dev/null
sleep 1
agent-browser eval -b "$(cat /tmp/stage3_import.b64)" > /dev/null
sleep 2.2
PREVIEW=$(agent-browser eval "(() => { const root = document.querySelector('[aria-label=\"Game Paused\"]'); const t = root ? root.textContent : ''; const i = t.indexOf('Load Day'); return i < 0 ? 'no-preview' : t.slice(i, i + 90).replace(/\s+/g,' '); })()" 2>/dev/null)
echo "S4 import_preview=$PREVIEW"
agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => /^Load Save$/.test((b.textContent||'').trim()))?.click(); 'loaded'" > /dev/null
sleep 2.5
IMPORT_TOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,70) || 'no-toast'" 2>/dev/null)
echo "S4 import_toast=$IMPORT_TOAST"
restore_storage
open_pause
RESTORE=$(agent-browser eval "(() => { const d = document.querySelector('[aria-label=\"Game Paused\"]'); if (!d) return 'no-pause'; const btn = Array.from(d.querySelectorAll('button')).find(b => /Restore previous save/i.test(b.textContent||'')); if (!btn) return 'no-restore-button'; return JSON.stringify({ preview: (d.textContent.match(/A previous save from Day \\d+/)||['none'])[0] }); })()" 2>/dev/null)
echo "S4 restore_surface=$RESTORE"
agent-browser screenshot "$SHOTS/04c_restore_backup.png" > /dev/null
DAY_BEFORE=$(agent-browser eval "JSON.parse(localStorage.getItem('little_somewhere_world_v1')).day" 2>/dev/null)
agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => /Restore previous save/i.test(b.textContent||''))?.click(); 'restored'" > /dev/null
sleep 2.5
RESTORE_TOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,80) || 'no-toast'" 2>/dev/null)
DAY_AFTER=$(agent-browser eval "JSON.parse(localStorage.getItem('little_somewhere_world_v1')).day" 2>/dev/null)
echo "S4 restore_toast=$RESTORE_TOAST day=$DAY_BEFORE→$DAY_AFTER"
close_sheet
echo "errors_after_s4=$(errors_count)"
}

# ═══ S5: mobile usability — every new surface at 390x844 ════════════════════
run_part 2 && {
echo "== 5. Mobile usability (390x844 sweep)"
agent-browser set viewport 390 844 > /dev/null
sleep 2
OVERFLOW=$(agent-browser eval "JSON.stringify({scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth})" 2>/dev/null)
echo "S5 overflow_check=$OVERFLOW"
open_pause
TILES=$(agent-browser eval "(() => { const d = document.querySelector('[aria-label=\"Game Paused\"]'); if (!d) return 'no-pause'; const labels = ['Moments recorded','Word heard','Neighbors','Day']; const found = {}; for (const l of labels) { found[l] = (d.textContent||'').includes(l); } return JSON.stringify(found); })()" 2>/dev/null)
echo "S5 pause_tiles=$TILES"
agent-browser screenshot "$SHOTS/05a_mobile_pause_tiles.png" > /dev/null
close_sheet
journal_tab "journal-tab-discoveries"
agent-browser screenshot "$SHOTS/05b_mobile_year_in_review.png" > /dev/null
close_sheet
journal_tab "journal-tab-people"
agent-browser screenshot "$SHOTS/05c_mobile_people_bio.png" > /dev/null
close_sheet
journal_tab "journal-tab-memories"
agent-browser screenshot "$SHOTS/05d_mobile_milestone.png" > /dev/null
close_sheet
echo "errors_after_s5=$(errors_count)"
}

# ═══ S6: long-term continuity — days advance, biography folds, echo rests ═══
run_part 2 && {
echo "== 6. Long-term continuity (biography fold, echo non-repetition)"
agent-browser set viewport 1440 900 > /dev/null
sleep 2
restore_storage
bed_rest
bed_rest
DAYS=$(agent-browser eval "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')||'{}'); const bio = (w.npcBiographies||{}).sora; return JSON.stringify({ day: w.day, soraBioTags: bio ? bio.notableTags : 'absent', backfilled: bio ? bio.backfilled : null }); })()" 2>/dev/null)
echo "S6 after_two_rests=$DAYS"
restore_storage
journal_tab "journal-tab-people"
BIOFOLD=$(agent-browser eval "(() => { const arts = Array.from(document.querySelectorAll('article')); const card = arts.find(a => (a.textContent||'').includes('Sora')); if (!card) return 'no-sora-card'; return JSON.stringify({ bio: (card.textContent.match(/You will remember: [^\\n]+/)||['none'])[0], note: (card.textContent.match(/Shared together: [^.]+\\./)||['none'])[0] }); })()" 2>/dev/null)
echo "S6 sora_bio_folded=$BIOFOLD"
agent-browser screenshot "$SHOTS/06a_sora_bio_folded.png" > /dev/null
close_sheet
# The echo must NOT repeat: the memory was mentioned in S3, so a fresh visit
# surfaces ordinary conversation, never a second acknowledgement.
park_beside "sora" 4 > /dev/null
press_e
NOREPEAT=$(agent-browser eval "(() => { const d = document.querySelector('[role=\"dialog\"]'); if (!d) return 'no-dialog'; const t = d.textContent || ''; return JSON.stringify({ echoAgain: /I keep thinking about the pause we shared/.test(t), head: t.replace(/\\s+/g,' ').slice(0, 200) }); })()" 2>/dev/null)
echo "S6 echo_non_repeat=$NOREPEAT"
agent-browser screenshot "$SHOTS/06b_echo_not_repeated.png" > /dev/null
close_sheet
restore_storage
SIZE=$(agent-browser eval "(localStorage.getItem('little_somewhere_world_v1')||'').length" 2>/dev/null)
echo "S6 save_bytes=$SIZE day=$(agent-browser eval "JSON.parse(localStorage.getItem('little_somewhere_world_v1')).day" 2>/dev/null)"
echo "errors_after_s6=$(errors_count)"
}
echo "== console error sweep (final)"
agent-browser errors 2>/dev/null | tail -5
echo "== stage3 evidence run complete → $SHOTS"
