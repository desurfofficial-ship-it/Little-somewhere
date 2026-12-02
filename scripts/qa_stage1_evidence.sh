#!/bin/bash
# Stage 1 — real gameplay validation evidence run (campaign Phase G).
# Drives the production build in headless Chromium via agent-browser:
#   1. fresh spring boot                    6. seasonal greeting via runtime bubble
#   2. summer / autumn / winter worlds      7. Sora invitation lifecycle (LR-7)
#   3. winter People-card seasonal routine  8. Toby invitation lifecycle (LR-8)
#   4. Year-2 festival hint + Attend E2E    9. mobile 390x844 sweep
#   5. seasonal scene screenshots
# Screenshots land in /home/z/my-project/download/asset-qa/stage1/.
# Usage: bash scripts/qa_stage1_evidence.sh
set -u
cd /home/z/my-project/Little-somewhere
SHOTS=/home/z/my-project/download/asset-qa/stage1
SAVE=/tmp/stage1_current.json
mkdir -p "$SHOTS"
rm -f "$SHOTS"/*.png

export AGENT_BROWSER_SESSION=stage1-evidence

# ── server: production preview (matches the shipped artifact) ────────────────
setsid nohup npx vite preview --port=4173 --host=0.0.0.0 > /tmp/vite_stage1.log 2>&1 < /dev/null &
for i in $(seq 1 40); do
  curl -s -o /dev/null http://localhost:4173/ && break
  sleep 0.5
done
echo "== server ready"

errors_count() {
  local errs
  errs=$(agent-browser errors 2>/dev/null | grep -c "Error" || true)
  echo "$errs"
}

inject() { # $1 = mode name; regenerates the save so the suite is self-contained
  npx tsx scripts/make_stage1_qa_saves.ts "$1" > "$SAVE" 2>/dev/null || { echo "SAVEGEN FAIL $1"; exit 1; }
  python3 - "$SAVE" << 'EOF'
import json, sys, base64
save = open(sys.argv[1]).read().strip()
js = ('const save = ' + json.dumps(save) + ';\n'
      'localStorage.setItem("little_somewhere_world_v1", save);\n'
      'Storage.prototype.setItem = function(){};\n'
      'Storage.prototype.removeItem = function(){};\n'
      'location.reload(); "injected";')
open('/tmp/inject.b64','w').write(base64.b64encode(js.encode()).decode())
EOF
  agent-browser eval -b "$(cat /tmp/inject.b64)" > /dev/null
  sleep 6
}

press_e() {
  agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyE', bubbles: true})); window.dispatchEvent(new KeyboardEvent('keyup', {code: 'KeyE', bubbles: true})); 'e-sent'" > /dev/null
  sleep 1.5
}

press_escape() {
  agent-browser eval "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', bubbles: true})); window.dispatchEvent(new KeyboardEvent('keyup', {code: 'Escape', bubbles: true})); 'esc'" > /dev/null
  sleep 1
}

teleport_beside() { # $1 = resident id [$2 = dx] [$3 = dz] [$4 = post-reload sleep]
  # parks the player near the live NPC, with an optional offset to dodge
  # competing prop prompt zones (e.g. Hollow Oak) and a tunable settle delay
  # (the greeting micro-bubble fires on the first sim ticks and expires after
  # 8 sim-minutes, so scenario 6 needs a short delay to catch it live)
  local dx=${2:-0} dz=${3:-1.2} settle=${4:-6}
  local js="(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); const r = w.npcRuntime && w.npcRuntime['$1'] ? w.npcRuntime['$1'].position : null; if (!r) return 'no-runtime'; w.playerPos = {x: r.x + $dx, z: r.z + $dz}; w.playerFacing = Math.PI; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; location.reload(); 'beside-$1'; })()"
  local b64
  b64=$(printf '%s' "$js" | base64 -w 0)
  agent-browser eval -b "$b64" > /dev/null
  sleep "$settle"
}

open_journal_people() {
  agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').startsWith('Open Pocket Journal'))?.click(); 'journal-open'" > /dev/null
  sleep 1.2
  agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').includes('People'))?.click(); 'people-tab'" > /dev/null
  sleep 1.2
}

# ════════════════════════════════════════════════════════════════════════════
echo "== 1. fresh spring boot (desktop 1440x900)"
agent-browser set viewport 1440 900 > /dev/null
agent-browser open "http://localhost:4173/?autostart=1" > /dev/null
sleep 9
echo "state=$(agent-browser eval 'document.body.dataset.state' 2>/dev/null)"
agent-browser screenshot "$SHOTS/01_spring_boot.png" > /dev/null
echo "boot_errors=$(errors_count)"

echo "== 2-3. seasonal worlds"
for s in spring5 summer15 autumn25 winter35; do
  inject "$s"
  echo "state=$s:$(agent-browser eval 'document.body.dataset.state' 2>/dev/null)"
  agent-browser screenshot "$SHOTS/02_world_${s}.png" > /dev/null
  echo "errors_after_${s}=$(errors_count)"
done

echo "== 3b. winter People cards (seasonal resident routines)"
open_journal_people
PEOPLE=$(agent-browser eval "(document.body.textContent.match(/(Linden Book Nook|Bakery Patio|Sunbeam Greenhouse|Greenhouse Door)[^|]{0,80}/)?.[0] || 'no-seasonal-place-line').slice(0,160)" 2>/dev/null)
echo "winter_place_lines=$PEOPLE"
agent-browser screenshot "$SHOTS/03_winter_people_rowan.png" > /dev/null
press_escape
echo "errors_after_people=$(errors_count)"

echo "== 4. Year-2 festival E2E (day 41 after Year-1 attendance)"
inject "festival_y2"
HINT=$(agent-browser eval "document.body.textContent.includes('Spring Blossom Festival today') || Array.from(document.querySelectorAll('button')).some(b => (b.getAttribute('aria-label')||'').includes('Spring Blossom Festival today'))" 2>/dev/null)
echo "hint_visible=$HINT"
agent-browser eval "Array.from(document.querySelectorAll('button')).find(b => (b.getAttribute('aria-label')||'').includes('Spring Blossom Festival today'))?.click(); 'hint-clicked'" > /dev/null
sleep 1.5
ATTEND=$(agent-browser eval "Boolean(document.querySelector('[data-testid=\"festival-attend-btn\"]'))" 2>/dev/null)
echo "attend_button_visible=$ATTEND"
agent-browser screenshot "$SHOTS/04_y2_festival_card.png" > /dev/null
agent-browser eval "document.querySelector('[data-testid=\"festival-attend-btn\"]')?.click(); 'attended'" > /dev/null
sleep 1.8
BADGE=$(agent-browser eval "Boolean(document.querySelector('[data-testid=\"festival-attended-badge\"]'))" 2>/dev/null)
TOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,90) || 'no-toast'" 2>/dev/null)
echo "y2_attended_badge=$BADGE toast=$TOAST"
agent-browser screenshot "$SHOTS/05_y2_festival_attended.png" > /dev/null
echo "errors_after_festival=$(errors_count)"
press_escape

echo "== 6. seasonal greeting runtime bubble (summer day 16, Sora at her pond anchor)"
inject "summer16"
# Stake out Sora's DESTINATION: on load she re-selects her summer pond anchor
# (Mirror Pond Bridge, -2.9,14.0) and walks there; the greeting bubble only
# fires once she settles (the greeting block is skipped while waypoints are
# live). Park 1.1u north of the bridge (walkable), then poll for the bubble.
b64=$(printf '%s' "(() => { const w = JSON.parse(localStorage.getItem('little_somewhere_world_v1')); w.playerPos = {x: -2.9, z: 12.9}; w.playerFacing = 0; localStorage.setItem('little_somewhere_world_v1', JSON.stringify(w)); Storage.prototype.setItem = function(){}; Storage.prototype.removeItem = function(){}; location.reload(); 'staked-out'; })()" | base64 -w 0)
agent-browser eval -b "$b64" > /dev/null
sleep 2
BUBBLE='waiting'
for i in $(seq 1 30); do
  BUBBLE=$(agent-browser eval "(() => { const st = document.querySelector('[role=\"status\"]'); const m = st ? st.textContent.match(/The pond is so still|bakery stays cool|golden hour light/) : null; return m ? m[0] : 'waiting'; })()" 2>/dev/null | tr -d '"')
  if [ "$BUBBLE" != "waiting" ] && [ -n "$BUBBLE" ]; then break; fi
  sleep 1.5
done
echo "bubble_dom=$BUBBLE (polls: $i)"
agent-browser screenshot "$SHOTS/06_summer_greeting_sora.png" > /dev/null
# also open the dialogue sheet to capture live seasonal conversation surface
press_e
SHEET=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
echo "dialogue_sheet_open=$SHEET"
agent-browser screenshot "$SHOTS/06b_summer_dialogue_sheet.png" > /dev/null
press_escape
echo "errors_after_greeting=$(errors_count)"

echo "== 7. Sora invitation lifecycle (LR-7)"
inject "sora_ready"
teleport_beside "sora"
PROMPT=$(agent-browser eval "(document.body.textContent.match(/Talk to Sora/)?.[0] || 'no-prompt')" 2>/dev/null | tr -d '"')
echo "prompt=$PROMPT"
press_e
SHEET=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
OFFER=$(agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).map(b => b.textContent.slice(0,60)).join(' § ').slice(0,600)" 2>/dev/null)
echo "sora_sheet=$SHEET buttons=$OFFER"
agent-browser screenshot "$SHOTS/07a_sora_offer.png" > /dev/null
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /pause|accept|Join|Sit|Share/i.test(b.textContent))?.click(); 'offer-clicked'" > /dev/null
sleep 1.5
agent-browser screenshot "$SHOTS/07b_sora_accepted.png" > /dev/null
press_escape
sleep 0.5
press_e
COMPLETE=$(agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).map(b => b.textContent.slice(0,60)).join(' § ').slice(0,600)" 2>/dev/null)
echo "sora_completion_choices=$COMPLETE"
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /Share the tea cart pause/i.test(b.textContent))?.click(); 'completed-clicked'" > /dev/null
sleep 1.8
CTOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,90) || 'no-toast'" 2>/dev/null)
echo "sora_completion_toast=$CTOAST"
agent-browser screenshot "$SHOTS/07c_sora_completed.png" > /dev/null
press_escape
echo "errors_after_sora=$(errors_count)"

echo "== 8. Toby invitation lifecycle (LR-8)"
inject "toby_ready"
# Offset north-east of Toby to dodge the Hollow Oak prop's prompt zone
# (the prop at (-6.2, 14.0) owns a 2.5 interactRadius and out-prioritizes the
# resident prompt if the player parks between them).
teleport_beside "toby" 1.3 -0.9
PROMPT=$(agent-browser eval "(document.body.textContent.match(/Talk to Toby/)?.[0] || 'no-prompt')" 2>/dev/null | tr -d '"')
if [ "$PROMPT" = "no-prompt" ]; then
  # One retry from the opposite flank (seat/occupancy races can steal the
  # first approach window)
  teleport_beside "toby" -0.4 -1.35
  PROMPT=$(agent-browser eval "(document.body.textContent.match(/Talk to Toby/)?.[0] || 'no-prompt')" 2>/dev/null | tr -d '"')
fi
echo "prompt=$PROMPT"
press_e
SHEET=$(agent-browser eval "Boolean(document.querySelector('[role=\"dialog\"]'))" 2>/dev/null)
OFFER=$(agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).map(b => b.textContent.slice(0,60)).join(' § ').slice(0,600)" 2>/dev/null)
echo "toby_sheet=$SHEET buttons=$OFFER"
agent-browser screenshot "$SHOTS/08a_toby_offer.png" > /dev/null
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /sketching hour|accept|Join|Sit|Share/i.test(b.textContent))?.click(); 'offer-clicked'" > /dev/null
sleep 1.5
agent-browser screenshot "$SHOTS/08b_toby_accepted.png" > /dev/null
press_escape
sleep 0.5
press_e
agent-browser eval "Array.from(document.querySelectorAll('[role=\"dialog\"] button')).find(b => /Share the sketching hour/i.test(b.textContent))?.click(); 'completed-clicked'" > /dev/null
sleep 1.8
CTOAST=$(agent-browser eval "document.querySelector('[data-testid=\"hud-toast\"]')?.textContent?.slice(0,90) || 'no-toast'" 2>/dev/null)
echo "toby_completion_toast=$CTOAST"
agent-browser screenshot "$SHOTS/08c_toby_completed.png" > /dev/null
press_escape
echo "errors_after_toby=$(errors_count)"

echo "== 9. mobile 390x844 sweep (Year-2 festival day)"
agent-browser set viewport 390 844 > /dev/null
inject "mobile_festival"
sleep 3
OVERFLOW=$(agent-browser eval "JSON.stringify({scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth})" 2>/dev/null)
echo "mobile_overflow_check=$OVERFLOW"
agent-browser screenshot "$SHOTS/09_mobile_festival.png" > /dev/null
echo "errors_after_mobile=$(errors_count)"

echo "== console error sweep (final, both channels)"
agent-browser errors 2>/dev/null | tail -5
agent-browser console 2>/dev/null | grep -i "error" | head -5
echo "== evidence run complete — screenshots in $SHOTS"
