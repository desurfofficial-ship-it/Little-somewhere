# Stage 2 Gameplay Validation & Stage 3 Readiness — Consolidated Report

**Project**: LITTLE SOMEWHERE (`desurfofficial-ship-it/Little-somewhere`)
**Baseline under validation**: `main` @ `a1d0d9a` (Stage 2 / WorldState v14 merge, PR #69)
**Date**: 2026-12-04
**Mission type**: Evidence-based gameplay QA, persistence validation, Stage 3 readiness assessment. READ-ONLY — no repository modifications were made; all validation scripts live outside the repo (`/home/z/my-project/scripts/qa_s2v_*.sh`, `/tmp/*`), all evidence in `download/stage2-validation/qa-evidence/`.

---

## 1. Executive summary

**The one-sentence answer to the mission question**: Stage 2 made LITTLE SOMEWHERE genuinely more persistent and more reactive — proven in live browser play, not just in tests — but its two flagship "world history" artifacts (the **Almanac** and **NPC Biographies**) are currently *computed for nobody*: they are written, fingerprinted, capped, and sanitized, yet rendered by zero UI components and read by zero dialogue conditions. The world remembers; part of what it remembers is still written in a drawer the player cannot open.

Verified live (all re-executed at `a1d0d9a` during this campaign):

- **1,610/1,610 tests pass**, clean TypeScript, production build green.
- **All six gameplay scenarios validated in a real browser** (headless Chromium 158, production build via `vite preview`, existing `agent-browser` workflow): **6 PASS, 0 FAIL**, with two partially-captured sub-steps honestly disclosed (§4).
- **A genuine v13 → v14 migration was executed LIVE in the browser** (a purpose-built v13 payload imported through the real UI): schema stamped 14, two milestone rows re-homed into the Chronicle, `almanac["1"]` backfilled from legacy festival evidence, save re-encoded in the L1 compact wire form — all with zero console errors.
- **The per-resident memory cap was observed holding at exactly 14** in a live 9-day browser session, and **the year-seam Almanac roll was observed firing on a real captured save** (day 80→81, `backfilled: false`, real practice/affinity snapshots).
- **Save-size gate re-measured and reproduced exactly**: day-1000 high-activity 101,482 B < 256,000 (60.4% headroom); worst-in-rules 110,507 B reported separately.

**Prioritized findings**: **zero P0, zero P1**. Six P2 findings (all "meaningful but invisible" or "quiet feedback" gaps — none is data loss, none breaks a loop), six P3 polish/documentation items.

**Verdict: READY WITH CONDITIONS** — conditions are not defects but connections: the Stage 3 "Memory-Driven Living World" direction is the correct and cheapest next step precisely because the missing player-facing layer (almanac rendering, biography display, shared-experience echoes, multi-year continuity) can be built **entirely on existing, already-proven systems** without new schema, new systems, or new abstractions.

---

## 2. Verified live repository baseline

| Check | Result |
| :--- | :--- |
| Repository identity | `https://github.com/desurfofficial-ship-it/Little-somewhere.git` |
| Branch / HEAD | `main` @ **`a1d0d9a1332ada0a9897d1179328f8d823720314`** |
| Working tree | clean (0 modified files) |
| Remote state | `origin/main` = `a1d0d9a` — **main contains the known merge commit exactly; no newer descendant exists** |
| Tag | `build-a1d0d9a1332a` present (tag-on-merge fired on the Stage 2 merge) |
| Schema | `CURRENT_SCHEMA_VERSION = 14` (`src/game/migrations.ts:157`); migration chain 1→14 contiguous, tip guarded (`migrations-guard.test.ts`) |
| Stage 2 commits | all 12 implementation commits + docs follow-up `e02520e` reachable from `main` |
| Tests | **re-executed live: 1,610 tests / 1,610 pass / 0 fail / 0 skipped** (matches the reported figure; not trusted from the prompt) |
| Validation scripts available | `npm test`, `npm run lint`, `npm run build`, `scripts/save_size_measurement.ts` (re-run, exit 0), `scripts/check_layer_boundaries.ts`, 20+ `scripts/qa_*.sh` browser suites, 8 save generators incl. `scripts/make_stage1_qa_saves.ts` |
| Browser tooling | `agent-browser` CLI + headless Chromium 158 + `vite preview` on :4174 — the exact workflow `scripts/qa_stage1_evidence.sh` established (reused, not reinvented) |

Note on QA generators: `make_stage1_qa_saves.ts` now produces **v14-shaped saves** (injected loads show `schemaVersion: 14` with zero migration warnings), so live migration evidence required a purpose-built genuine v13 payload (§4 S5b) — which used the game's own wire decoder, not a hand-rolled format.

---

## 3. Stage 2 system-by-system findings

All findings carry file:line evidence gathered by five parallel read-only investigations, spot-verified, and — where possible — confirmed live in the browser (§4).

### B1. NPC Memory and Biographies — **a real gameplay mechanic, not stored data** (with one dead display path)

**Creation** (24 producer families traced): every dialogue choice, dialogue gifts + witnessed gifts (`actions.ts:577–659`), story-flag milestones with witnesses (`actions.ts:664–853`), permanent lore (`bell_restored` imp5 perm, `actions.ts:721–775`), relationship-tier advances, gazebo bell rings (two-radius witness model, `memories.ts:38–39`), fountain/pond rituals (ephemeral), garden harvest witnesses, all six LR shared activities (`activities.ts:622–648`, imp4 durable), community projects, photo/fishing witnesses, postcards, **NPC↔NPC encounters + gossip propagation with 2-hop confidence decay and distortion** (`simulation.ts:1643–1700`, `memories.ts:1186–1338`), and evidence-backed migration backfills.

**Storage**: 26-field rows (`types.ts:682–709`), ≤14/resident of which ≤6 permanent (`memories.ts:34–35`), durable 18-day / ephemeral 5-day TTL, −1.5/day emotional decay after 3-day grace; eviction is score-ordered with **never-mentioned +1.25 retention bonus** (`memories.ts:382–394`); L1 compact wire codec encodes at save (`storage.ts:67`), decodes silently at load (`migrations.ts:1240–1254`) — **verified live: production autosave is array-of-arrays wire form**.

**Retrieval & use — behavioral, five independent channels**: (1) topic gating (`requiresNpcMemory`, `dialogueEngine.ts:508–515` — delete npcMemories and dozens of topics become unreachable); (2) subjective relations derived from memory rows (`dialogueEngine.ts:86–123`); (3) **movement**: place-affinity bias ±30% and seek/avoid intentions from remembered zone valence (`memories.ts:363–380` → `simulation.ts:497/533/654`, comment "memories now drive activity selection, not just dialogue" at `simulation.ts:490–493`); (4) gossip substrate (novelty/trait-weighted spread + distortion); (5) mention-retirement state machine (surfaced memories lose their +40 retrieval bonus, `dialogueEngine.ts:1107–1171`).

**Visibility**: People-tab "Shared notes & word heard" notes with certainty labels incl. "Unconfirmed rumor … (details sounded hazy)" (`JournalDrawer.tsx:796–824`, `journal.ts:574–603`), dialogue echo lines (`DialogueSheet.tsx:466`), emergent threads, connection lines. **Verified live**: after the Sora tea-cart completion, Sora's People card showed *"Shared together: Shared teacart pause."* (New) — and it was still there 5 in-game days later.

**Gaps found (feeds §7)**:
- **Biographies are write-only**: `biographyLine` ("You will remember: …") is composed at `journal.ts:992–994` and typed on the card at `journal.ts:172–178`, but **no component renders it** (zero grep hits in `src/components`). The WS5 fold itself works — **verified live: `npcBiographies.sora.notableTags` = [shared_teacart_pause, shared_community, encounter_evening_almanac, encounter_neighbor_chat] after the tea-cart completion, `backfilled: false`** — it is simply displayed nowhere and read by no behavior (by design, `types.ts:909–914`).
- **Echo coverage 3/6**: return-visit dialogue echo topics exist for `shared_featured_reading`, `shared_workbench_hour`, `shared_quiet_repair` (reflections.ts/teaching.ts) but **not** for `shared_teacart_pause` (Sora), `shared_morning_pastry` (Clara), `shared_sketching_hour` (Toby) — those returns change tier greeting, journal notes, and emergent threads, but no "I keep thinking about…" line exists.
- **placeZoneId behavioral signal is nearly dead**: only NPC↔NPC encounter rows carry it (`simulation.ts:1652,1686`); player-shared moments carry only `placeName`, so the movement-affinity channel cannot react to where the *player* shared a moment.

### B2. Chronicle — **intake accurate, consumers behavioral, history rendered, long-run safe**

**Intake**: deny-list first (`mem_garden_share_*` unbounded roll, `mem_fountain_wish`, `mem_pond_skip` stay everyday), then 15 allowed prefix families + 24 exact ids (`chronicle.ts:47–122`); classification totality is fail-loud over all `mem_` literals (`chronicle.test.ts:81–165`).

**Write path**: single choke point `appendJournalMemoryRow` (`chronicle.ts:273–304`) — cross-container dedup, append-ordered oldest-first, cap 512 with **two-tier never-silent overflow**: newest `mem_festival_*` rows drop first (attendance facts survive in sideFlags; each drop warns); a static-full shelf **refuses new appends loudly** rather than silently dropping a milestone. Cap first binds ≈ Year 102 at the measured growth rate — at day 1000 nothing is evicted.

**Consumers (behavioral)**: decorating's five journal-length gates + tea-table unlock (`decorating.ts:326–744,470` — RC-2), the LR completion guard's chronicle half (`activities.ts:580–586`), Toby letter unlock (`mail.ts:582`), cottage 3D mementos (`cottageInterior.ts:2069–2070`), book/bench counter suppression (`actions.ts:3980,4298`), progress detection + save fingerprint (`App.tsx:270,281`, `storage.ts:490–495`), community-pulse seed, almanac backfill/lrCompleted backfill at migration. Dialogue conditions read **none** — chronicle influences play through unlocks and guards, not conversation.

**Visibility**: the Memories tab projects the **two-container union** (`journal.ts:1346–1349`) — **verified live**: "The Brook at the Culvert — New · Day 1 · Morning" rendered in the Pocket Journal immediately after the first photo capture; persisted across reload; the Year-2 festival row and the Year-1 legacy row both rendered (two "The Spring Blossom Festival" rows, one from each container). Container identity is not visually distinguished (by design; observable only in save JSON).

### B3. Almanac & Seasonal Continuity — **seasonal engine rich and proven; the Almanac is mechanically excellent and completely invisible**

**Almanac mechanism**: pure recompute per completed year (`computeYearAlmanacSummary`, `chronicle.ts:322–387`), idempotent crash-safe roll at the day seam (`chronicle.ts:401–419`; byte-identical crash-retry pinned `almanac.test.ts:84–100`), cap 200 newest-kept with current-year rejection (`migrations.ts:1602–1713`), honest backfill (`backfilled: true`, `projectsCompleted: 0`, snapshots omitted). **Consumers: only save infrastructure** (roll, fingerprint, sanitizer, backfill). **Zero UI. Zero dialogue.** Grep-proven: no `almanac` reference in any of the 18 `.tsx` files. The visible word "Almanac" in-game is a *different* feature (the cottage "Window Almanac Desk" flavor reading, `cottage.ts:313–341`). **Verified live — both directions**: the v13 import produced `almanac["1"]` backfilled from legacy festival evidence; a 40-day Node-side advance of the real captured save crossed the 80→81 seam and produced `almanac["2"]` with `backfilled: false` and real `practiceEnd`/`affinityEnd` snapshots (day 41's festival attendance correctly recorded into Year 2).

**Seasonal engine**: 10-day seasons / 40-day year derived from day and re-normalized at every load (`time.ts:36–51`, `migrations.ts:1941–1944`); 3 resident anchor overrides + 8 `onlySeasons` activity variants (160-combo walkability matrix pinned, `seasonalMatrix.test.ts:62–87`); seasonal greeting bubbles for all 10 residents (1-in-3 cadence, `simulation.ts:119–144`); 12 seasonal dialogue topics; festivals on every season-opener day; winter greenhouse/garden dormancy with nothing withering (`greenhouse.ts:277–292`); winter scene dressing + character tints. **Verified live**: HUD "Winter", Discoveries "Season: Winter — Day 5 of 10, Year 1", Mina → "Sunbeam Greenhouse" in winter.

**Continuity judgment**: within a year the world feels strongly seasonal; **across years the only player-perceivable delta is the returning festival memory row**. Year-over-year content is year-invariant by design (`(season, day, residentIndex)` functions, no year term). The annual record that would carry "last winter" is computed and then hidden.

### B4. Collections — **canonical, self-healing, double-locked, gently visible**

Identity is canonical in `world.collections` (photos ≤15 / fish ≤5, registry-validated), independent of journal eviction; reward chain double-locked (canonical guard `photography.ts:378–397` / `fishing.ts:384–404` + row-level cross-container dedup `chronicle.ts:280–286`); keepsake granted exactly once (`photography.ts:402–417`); migration backfills from rows ∪ `ingredientDiscovered_*` flags. **Verified live**: capture → toast "Keepsake added: Framed First Photograph" → "Kept" state → Album "1 of 15 subjects kept" → Discoveries "Photographs 1 of 15 / Fish Species 0 of 5" → duplicate capture: **no toast, no new row (`mem_photo_first_west_brook_bank` exactly once), counts unchanged** → reload: schema 14, identity + chronicle row persisted. Behavioral consumers: two decor unlocks (1 photo → rug, 2 photos → lamp, `decorating.ts:326/:484` with visible "Unlock: Capture 1 photograph…" copy). Pillar-6 compliant: "no daily limit, no quota" copy, no checklist pressure, no currency, completion at 15/15 grants nothing extra (celebration over checklist, `GAME_DESIGN.md:300`).

### B5. Persistence & Save Integrity — **coherent, guarded, honest; progress preserved**

- **Serialize ≡ sanitize-on-both-ends** (`storage.ts:55–80`); L1 compact codec silent-normal at load (`migrations.ts:1240–1254`, **verified live**); L2 window 3; `computeWorldSaveRevision` hashes **all four v14 fields** plus state (`storage.ts:385–874`, sensitivity-pinned).
- **Autosave**: every action via `commitWorld` + 5s dirty interval + flush-on-hide + load-path rewrite; failures surfaced once per session (`App.tsx:1594–1633`).
- **Migration verified in code and live**: 11-step order walked in code (collections backfill PRE-MOVE → almanac backfill → chronicle MOVE → biographies fold → lrCompleted backfill POST-MOVE → sideFlags prune → warnings → schema stamp last, `migrations.ts:3304–3530`); purity/idempotence/chain-skip pinned; **the browser import of a genuine v13 payload executed the chain live** (§4 S5b).
- **Preservation audit**: PRESERVED (everyday rows, relations, flags, festival evidence via legacy-OR-year-keyed read); TRANSFORMED (milestone rows re-homed day-ascending with warnings; collections derived; almanac honestly backfilled; biographies folded with provenance); DROPPED (malformed rows, duplicates keep-first, stale day-keyed flags — all warned). Nothing a player would notice as lost.
- **Error handling**: corrupt-JSON vs migration-throw labels distinct (`storage.ts:94–147`); **tombstone-before-rewrite** to `little_somewhere_world_v1_backup` on every load repair and every import — **verified live**: after importing into the spring5 world, the backup key held the prior day-5 payload; after the festival-save load, the day-41 payload was tombstoned. The one honest gap: recovery from the backup is devtools-only (no UI restore flow).
- **Side-flag GC boundaries exact**: two families only, `entryDay < world.day` strictly, malformed/future/festival keys preserved by construction, `dailyLettersRead` structurally excluded, runtime ≡ migration via the shared helper (`migrations.ts:195–224`).
- **Growth bounded**: measured 58,224 → 101,482 B over day 100→1000 (reproduced twice); remaining unbounded paths are the ~45 B/festival-year sideFlag keys (~4/year) and O(1) monotonic counters — tiny, disclosed, no GC by design. **Verified live**: 9 active days grew the payload 18.8 → 37.2 KB with `npcWireMax` pinned at exactly 14 (= `MAX_NPC_MEMORIES_PER_RESIDENT`).
- **Most dangerous constructible path**: a migration/sanitizer *throw* would normally mean a fresh Day-1 world overwriting the save — the actual guard tombstones the raw payload before any rewrite with a distinct telemetry label (F-18, drill-tested). Residual: recovery requires devtools (P3).

---

## 4. Gameplay scenario validation matrix

Environment: headless Chromium 158, production build (`vite build` green, 984 ms) served by `vite preview` on :4174, desktop 1440×900, the repository's established `agent-browser` workflow. 16 screenshots archived in `download/stage2-validation/qa-evidence/`.

### Scenario 1 — Memory continuity → **PASS** (one sub-step partial, disclosed)

- **What was tested**: interact → meaningful event → advance in-game days → return; whether the experience persists and surfaces.
- **Exact steps**: injected the `sora_ready` QA save → teleported beside Sora → E → accepted the tea-cart invitation (toast: *"Invitation accepted — meet Sora inside South Lantern Caravan."*) → re-approached → completed *"Share the tea cart pause with Sora"* → toast **"Memory saved: Chamomile and Slow Arpeggios"** → opened Pocket Journal → People tab → then **4 successful in-UI bed rests** (day 5→9; a 5th rest attempt raced the prop-card load and was absorbed by the retry pattern) → re-inspected the save and the People card.
- **Expected**: completion grants affinity/reliability; an NPC memory row is created; the People card shows a new note; memory + note survive days; the durable fact folds into the biography.
- **Actual**: People card note **"Shared together: Shared teacart pause."** (New) appeared; after 5 days the note persisted, `shared_teacart_pause` was still on the wire save, and **`npcBiographies.sora.notableTags` contained the folded tag with `backfilled: false`** (live runtime fold); chronicle gained `mem_inv_sora_teacart`; relationship label visible on the card (mood drifted Cheerful→Peaceful across the days — simulated life continuing).
- **Evidence**: `s1_sora_accepted.png`, `s1_sora_completed.png`, `s1_people_note.png`, `s1_return_visit.png`; console error count 0 throughout.
- **Partial sub-step**: the *return-visit dialogue sheet* was not captured live (a teleport race opened the bed card instead of Sora's dialog). The dialogue-dimension of the return visit is covered by code-level tracing (B1 §4): for this specific tag **no echo topic exists** — the return feels different via tier greeting, notes, and emergent threads, not via a "thinking about the tea cart" line. Nora's book-nook tag does have such a line (`reflections.ts:54–58`). This is finding **V-3 (P2)**, not a test failure.

### Scenario 2 — World history → **PASS**

- **What was tested**: milestone events enter the Chronicle, render accurately, persist across reload.
- **Exact steps**: fresh world → teleported into view of a landmark → opened Camera → captured **"West Brook Bank"** (run 1 captured "Gazebo Bell Spire") → verified Album/Kept state → opened Journal → Memories tab → **reloaded the page** → re-opened Memories.
- **Expected**: one `mem_photo_first_*` row in the chronicle container, titled and day-labeled in the UI; survival across reload.
- **Actual**: Memories tab showed *"The Brook at the Culvert — New · Day 1 · Morning"* next to the arrival row; save JSON held `chronicle: ["mem_photo_first_west_brook_bank"]`, `collections.photos: 1`, `schemaVersion: 14`; identical after reload.
- **Evidence**: `s2_viewfinder.png`, `s2_memories_tab.png` (visually verified: Pocket Journal, "Personal Memories — 2 Recorded"), `s2_after_reload.png`.

### Scenario 3 — Seasonal continuity → **PASS** (winter dialogue-topic capture not taken)

- **What was tested**: season derivation, seasonal routines, Year-2 festival recurrence.
- **Exact steps**: injected `winter35` → read HUD + Discoveries + People cards → attempted a winter dialogue (no dialog opened — the resident was mid-walk; topics remain code-verified, `seasons.ts`/`seasonalSlice.ts`) → injected `festival_y2` (day 41, Year 2) → hint chip → Attend → badge/toast → Memories tab → save inspection.
- **Expected**: winter readouts; winter anchors; Year-2 festival attendable with its own year-scoped record; both years' festival rows visible.
- **Actual**: HUD **"Winter"**; Discoveries **"Season: Winter — Day 5 of 10, Year 1"**; **Mina → "Sunbeam Greenhouse"** (winter anchor); hint chip live; `festival-attend-btn` live with **"Year 2"** label; attend → toast **"Memory saved: The Spring Blossom Festival"** + attended badge; Memories tab showed **two "The Spring Blossom Festival" rows** (Year-1 legacy row in the everyday journal + Year-2 row auto-classified into the chronicle — the two-container union demonstrated on screen); sideFlag `festivalAttended_spring_blossom_festival_y2: true`; console errors 0.
- **Evidence**: `s3_winter_people.png`, `s3_y2_festival_card.png`, `s3_y2_attended.png`.

### Scenario 4 — Collection continuity → **PASS**

- **What was tested**: discovery, recording, duplicate safeguards, reload persistence.
- **Exact steps**: within Scenario 2's session — "Capture again" on the same subject → toast-region check → save-JSON row/count check → reload → state check.
- **Expected**: identity recorded once; duplicate grants nothing, adds no row, gives no second keepsake; progress visible as a set.
- **Actual**: duplicate capture produced **no toast** and no state change (`photos: 1`, `chronicle: 1`, exactly one `mem_photo_first_*` row); Collections card read **"Photographs 1 of 15 / Fish Species 0 of 5"**; identity + row survived reload. Fish branch: not captured live (day-gated to one cast/day and spot distance constraints; mechanism unit-pinned and code-traced) — disclosed in §10.
- **Evidence**: `s4_collections.png`, `s2_album.png`.

### Scenario 5 — Save round-trip (incl. live v13→v14 migration) → **PASS**

- **What was tested**: Export UI, Import UI, state fidelity, tombstone behavior, and the v13→v14 migration **in the browser**.
- **Exact steps**: rebuilt the festival world (attend) → captured the live wire payload → built two envelopes with the game's own tooling: a **v14 envelope** (world A) and a **genuine v13 payload** (same world minus the four v14 fields, npcMemories decoded back to canonical rows via `decodeNpcMemoriesCompact`, `lrCompleted_*` stripped — the shape a real v13 save would have) → injected a *different* world (spring5, day 5) → pause → **Export Save** (status: **"Saved Day 5 backup file."**) → **Import Save** → drove the real hidden `<input type=file>` via DataTransfer → preview → Load Save → verified state + tombstone → repeated the import with the **v13 envelope** → verified migration.
- **Expected**: preview line with day/season/neighbours/memories; toast; exact state restoration; prior save preserved under the backup key; v13 import materializes all four v14 fields with honest backfill.
- **Actual**: v14 preview **"Load Day 41 (Spring) · 10 neighbors · 3 memories?"** → toast **"Loaded Day 41 save (Spring)."** → state exactly restored (`chronicleN: 1` + y2 flag + wire form) with `backup(day 5)` tombstoned. v13 preview **"Load Day 41 (Spring) · 10 neighbors · 2 memories?"** → after Load: **`schema: 14`, `chronicleN: 2` with `[mem_festival_spring_blossom_festival, mem_arrival]` (both milestone rows re-homed), `almanac["1"] = {backfilled: true, festivals: ["spring_blossom_festival"]}`, npcMemories re-encoded to wire form** — all with zero console errors and the sanitizer's playerPos safety net observed working (non-walkable imported pos reset with warning).
- **Evidence**: `s5_import_preview.png` (visually verified: Save Portability panel live, preview dialog rendered), `s5_after_import.png`, `s5_v13_migration.png`.

### Scenario 6 — Long-term simulation → **PASS**

- **What was tested**: multi-day growth, caps, stability, plus year-seam roll and the 1,000-day budget on the same tree.
- **Exact steps**: from the festival world — **9 successful in-UI bed rests** (day 41→50; 3 retry-consuming races disclosed) with per-day telemetry; a **Node-side 40-day production-reducer advance** of the real captured save (day 41→81, crossing the 80→81 year seam); a fresh `save_size_measurement.ts` run.
- **Expected**: memory counts bounded, save growth bounded, no duplication, no errors; almanac year rolls real (not backfilled) at the seam; day-1000 payload under gate.
- **Actual**: **`npcWireMax` rose 2→14 and pinned exactly at 14** (`MAX_NPC_MEMORIES_PER_RESIDENT`) — the cap observed enforcing itself live; payload 18,755 → 37,166 B across the active 9 days, ~19–22 KB across the quieter 40 Node days; `chronicle` stable at 1; journal at 2; **`almanac["2"]` rolled at the seam with `backfilled: false`, real `practiceEnd`/`affinityEnd`, the day-41 festival recorded into Year 2**; console errors **0** across all sessions; measurement reproduced **day 1000 = 101,482 B < 256,000 — PASS** (identical to the merge-time figures).
- **Evidence**: `s6_after_12days.png`; the per-day telemetry in this campaign's run logs; `/tmp/seam_test.ts` output quoted in §5.

---

## 5. Persistence and migration assessment

**Verdict: the persistence promise holds in production-shaped conditions.** Concrete live proofs, all on `a1d0d9a`:

1. **Autosave wire form is the compact L1 form** (array-of-arrays observed in `localStorage` after real play) and decodes silently at load — the normal-path decision from WS4.5 works in production.
2. **The full v13→v14 migration ran live through the real UI** (import → preview → Load Save): schema stamp 14, chronicle MOVE (2 rows incl. `mem_arrival`), almanac backfill from legacy festival evidence, biography/wire re-encoding — matching the migration battery's unit pins exactly.
3. **Tombstone-before-overwrite held twice live** (import over day-5 world → `backup(day 5)`; a warning-bearing load → day-41 payload tombstoned).
4. **The sanitizer safety net fired in production** (non-walkable imported playerPos → reset to safe spawn with a `[little-somewhere save]` warning) — the repair posture (warn + fix + preserve original) is real, not theoretical.
5. **Caps enforce themselves in live play**: per-resident memory rows pinned at exactly 14; chronicle/journal/collections/almanac all within caps after 49 simulated days across browser + Node.
6. **Long-run growth**: 101,482 B at day 1000 (re-measured, identical to merge time); the only unbounded growth is ~45 B per festival-year key (~4/year) plus O(1) counters — bounded in practice, disclosed as finding **V-6 (P2, low-priority)**.
7. **Data preservation**: the migration preserves everything recoverable, transforms with warnings, drops only malformed/duplicate/stale-by-design state, and honestly marks what it cannot know (`backfilled: true`, `projectsCompleted: 0`). The two disclosed residuals are unchanged and honest: pre-evicted completion evidence cannot be reconstructed; v14-save almanac gaps cannot self-heal (only reachable via corruption/hand-editing — observed benignly in this campaign when the day-41 save legitimately had no Year-1 entry until the seam was crossed by *its own* play).

---

## 6. Player experience assessment

Assessed against the six pillars (esp. Pillar 4 "The Neighborhood Remembers" and Pillar 6 "No Stressful Progression"), answering the eight mission questions with the four-level distinction (*technically implemented → functionally working → visible to the player → meaningful in play*):

1. **Does the world remember what the player has done?** — **Yes, provably.** Milestones survive journal eviction (chronicle + canonical collections + `lrCompleted_*` markers — all live-verified); relationships, memories, and history persist across reloads and imports. *Level: meaningful.*
2. **Do residents feel as though they have individual histories?** — **Partially.** Residents accumulate visible "Shared notes" with provenance labels, relationship tiers, chapter lines, and emergent threads; gossip spreads with audible distortion ("details sounded hazy"). But the biography layer that would *summarize* each resident's history is invisible (V-2), and half the shared activities lack a spoken callback (V-3). *Level: visible-to-meaningful, incomplete.*
3. **Can past interactions influence future experiences?** — **Yes, mechanically proven**: memory-gated topics, subjective relations, place-affinity movement bias, gossip-based knowledge, mention-retirement, collection-driven decor unlocks, completion guards. The influence is real and observable — though the *spoken* callback coverage is 3/6 shared activities and the movement channel only hears about NPC↔NPC encounters, not player-shared moments (V-4b in §7). *Level: meaningful, with one thin channel.*
4. **Does the neighbourhood develop a recognizable identity over time?** — **Within a year, yes** (seasons, festivals, rituals, emergent threads). **Across years, barely**: year-over-year the only designed deltas are returning festival rows; the annual record that would say "last winter" is computed and hidden (V-1). *Level: visible within a year; unconnected across years.*
5. **Does returning after a period away reveal meaningful continuity?** — **Yes for the systems that render**: journal notes, chronicle rows, collections, relationship bands, unread badges all rehydrate; the save round-trip is lossless. What a returning player *cannot* see: the year in review (almanac) or each resident's distilled biography. *Level: visible, with two dormant drawers.*
6. **Does the player have compelling reasons to keep exploring?** — **Yes, gently**: 15 photo subjects / 5 fish / 4 wild hollows / 13 recipes / stamps / keepsakes as reflective sets, decor unlocks, six invitation arcs, wilds, rituals. Pillar 6 compliance verified in copy and code ("no daily limit, no quota", no currency, no missable-forever). *Level: meaningful, stress-free.*
7. **Are the systems visible and understandable?** — **Mostly**: Memories tab, Collections sets, People notes, festival cards, season line, pause-panel portability all render and read clearly (screenshots verified). Two gaps: the "Memories" stat tile counts journal∪chronicle but not NPC memories — a naming collision that quietly misstates what is counted (V-5); duplicate photo captures give zero textual feedback (V-6→renumbered below). *Level: visible with two quiet spots.*
8. **Do these systems create depth without stressful progression?** — **Yes.** No quota, no timer, no punishment for absence; caps are invisible; the overflow of history is tiered and warned rather than player-hostile. *Level: meaningful.*

**The honest overall characterization**: Stage 2 is **more than a technical implementation** — its memory, chronicle, and collections layers are wired into dialogue, movement, unlocks, and guards, and every one of those behaviors was exercised live in this campaign. But the campaign's own evidence shows the "living world memory" promise is **partially connected to the player**: the two summary-layer systems (Almanac, Biographies) have zero consumers, and the emotional callback layer (echoes) covers half the shared activities. In the four-level vocabulary: **collections, chronicle, memory, seasons, persistence = meaningful in play; almanac, biographies = technically implemented and functionally working but not visible; multi-year identity = not yet connected.**

---

## 7. Prioritized defects and gaps

No P0 (data loss / corruption / broken saves) and no P1 (broken core loop) were found. All findings below are verified with file:line evidence; none required new abstractions to fix.

### P2 — Meaningful gameplay or usability weaknesses

| ID | Finding | Evidence | Player-facing impact | Existing-system resolution | Recommended next action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **V-1** | **Almanac is stored-but-never-rendered**: zero UI components, zero dialogue conditions read `world.almanac` (grep-proven across all 18 `.tsx` files); `favoriteNeighbors`, `practiceEnd`, `affinityEnd` are computed for nothing | Consumers = only roll/fingerprint/sanitizer/backfill (`chronicle.ts:401–419`, `storage.ts:498–514`, `migrations.ts:1611–1713/3365–3400`) | The annual-continuity promise ("Nora promised to remember this winter in the almanac", `seasonalRotation.ts:175`) is invisible; Year-2 feels identical to Year-1 apart from one memory row | Yes — pure read-side work on existing data; a Discoveries "Year in review" card (like the existing Collections card) needs no schema change | Stage 3 item #1 (§9) |
| **V-2** | **NPC biographies are write-only**: `biographyLine` composed at `journal.ts:992–994` and typed on `JournalPersonCard` (`journal.ts:172–178`) but rendered by no component; notableTags read nowhere | Grep `biographyLine` in `src/components` = 0 hits | The "You will remember: …" distillation of each friendship never reaches the player | Yes — render the already-composed line on the People card | Stage 3 item #2 (§9) |
| **V-3** | **Shared-experience echo coverage 3/6**: dialogue echo topics exist for reading/workbench/quiet-repair only; `shared_teacart_pause`, `shared_morning_pastry`, `shared_sketching_hour` have no consumer topic — the SF-4 boost computed for them is inert | `reflections.ts:29–76`, `teaching.ts:29–150` vs grep: no topic requires the three missing tags; `dialogueContext.ts:121–134` computes the boost regardless | Returning to Sora/Clara/Toby after a shared visit never produces the "I keep thinking about…" moment the other three residents deliver | Yes — author three topics in the existing `everyday/reflections` family (the pattern is proven) | Stage 3 item #3 (§9) |
| **V-4** | **The movement-affinity channel cannot hear about player moments**: only NPC↔NPC encounter rows carry `placeZoneId`; all player-centric memories carry only `placeName`, so seek/avoid behavior reacts to NPC chatter but not to where the player shared tea, gifts, or harvests | `simulation.ts:1652,1686` vs `actions.ts` producers (e.g., `:745–775` gift rows have `detail.placeName` only) | The strongest "the world reacts to *you*" lever is wired to the narrowest input | Yes — populate `detail.placeZoneId` on player-centric producers from the existing zone registry | Stage 3 investigation topic (§9 #5) |
| **V-5** | **"Memories" stat tile miscounts by container**: PauseModal tile counts journal∪chronicle (`PauseModal.tsx:139–140`) while NPC memories — the resident-relationship layer — are counted nowhere; two unrelated stores share one name | `PauseModal.tsx:139–140` vs `journal.ts:963–974` (People notes are the only NPC-memory surface) | A player checking "how much does the world remember me by" sees one number for two different things | Yes — a second tile or an accurate label using existing counters | Small fix, ride with Stage 3 UI work |
| **V-6** | **`festivalAttended_*_y*` sideFlags grow unbounded** (~45 B/key, ≤4/year, never GC'd — by design, correctly protected from day-key GC) plus O(1) monotonic counters | `actions.ts:5135`, `seasonalRotation.ts:216–220`, `sideFlagsGc.test.ts:46–48` | None today (~180 B/year; ~7 KB by Year 40 — under the gate) | Yes — a future year-aware GC could fold old festival keys into the almanac (which already records them) | Note for Stage 4; no action now |

### P3 — Polish / documentation

| ID | Finding | Evidence | Recommended action |
| :--- | :--- | :--- | :--- |
| **D-1** | WORKLOG Entry 100 §3 still reads "Browser QA: not yet executed on this branch" — stale; browser QA was executed 2026-12-03 (campaign record §8 of the final implementation report) and re-executed 2026-12-04 (this report) | `WORKLOG.md:2443` | One-line doc reconciliation |
| **D-2** | Stale comment: `photography.ts:79–80` says "13 subjects"; the registry holds 15 (`types.ts:888`, `LIFELONG-WORLD-DESIGN.md:164`) | `photography.ts:79–80` | Comment fix |
| **D-3** | No in-UI restore from the tombstone backup key — recovery is devtools-only | `storage.ts:305–315,342–357`; no component reads `STORAGE_BACKUP_KEY` | Future portability surface (pause panel "restore previous save") |
| **D-4** | Chronicle rows are visually indistinguishable from everyday rows in the Memories tab (by design; container identity observable only in save JSON) | `journal.ts:843–862` | Optional subtle milestone styling |
| **D-5** | The Year readout exists only inside Journal → Discoveries ("Season: Winter — Day 5 of 10, Year 1"); the HUD shows `Day {n}` with no year | `JournalDrawer.tsx:899–908`, `App.tsx:1750–1764` | Optional HUD year term (supports V-1) |
| **D-6** | Winter weather does not exist (weather is `hashSeed(simSeed, day)`, not season-gated; winter identity carried by scene dressing only) — already roadmap-marked Stage 4 | `environment.ts:141–149`, Stage-1 report | No action (deferred scope) |

---

## 8. Stage 3 readiness verdict

**READY WITH CONDITIONS.**

**Why ready** (evidence-backed):

1. **The foundation is proven under real play, not just tests.** Every Stage 2 system was exercised live in this campaign — capture→chronicle→render→reload, invite→complete→memory→biography fold→persistence, import→migrate→tombstone, 9 days of live simulation with the memory cap enforcing itself, 40 production day-rolls crossing a year seam, and the 1,000-day budget reproduced.
2. **No P0/P1 defects exist.** The persistence layer has no data-loss path short of a migration *throw*, and that path is tombstone-guarded. The acceptance gates reported at merge time all reproduced exactly.
3. **The Memory-Driven Living World direction is the natural continuation, not a new build-out.** Every Stage 3 topic the owner named maps onto systems that already exist and already work:
   - *Residents developing relationships through shared experiences* → npcMemories + relationships + emergent threads already do this; the gap is echo coverage (V-3) and the placeZoneId channel (V-4).
   - *NPCs remembering and referencing meaningful past events* → the `requiresNpcMemory` machinery, echo families, and gossip already deliver this; what's missing is authoring surface, not architecture.
   - *Neighbourhood history shaping community identity* → chronicle + almanac hold the history; the almanac simply needs its read-side (V-1).
   - *Returning players discovering continuity* → persistence is lossless; the missing pieces are the two invisible summary layers (V-1, V-2) and the year readout (D-5).
4. **Constraints are satisfied by the existing architecture**: deterministic seeded simulation (no RNG in any Stage 2 fold), mobile-first discipline (allocation-free tick, bounded state), save budget (almanac 200×<1 KB and biographies ≤10×≤6 sit trivially under the 256 KB gate that now has 60.4% measured headroom), and the schema protocol (a read-side-only Stage 3 needs **no schema bump at all**).

**The conditions** (must shape, not gate, Stage 3):

1. **Connect before adding**: the six P2 findings are all read-side connections to proven stores. Stage 3 should be measured by how many of them become player-visible, not by new systems.
2. **Pillar 6 stays sovereign**: no checklist pressure around the almanac/collections surfaces (the "celebration over checklist" register is already established and must hold).
3. **Determinism and the save budget are hard gates**: any new rendered surface must be derived state (like the existing memento rigs), never newly persisted flags where derivation suffices.
4. **The two residual disclosures stay honest**: pre-evicted completion evidence and corrupted-almanac gaps are accepted behavior; Stage 3 UI must not pretend otherwise (the `backfilled` flag exists precisely so a future UI can be honest).

---

## 9. Recommended Stage 3 priorities (ordered by player impact)

Investigation topics per the mission — none is pre-approved for implementation; each is small, read-side-first, and reuses proven systems.

1. **Year in review — give the Almanac its read-side** (resolves V-1, supports D-5). A Discoveries sub-card (the Collections card is the exact template: `JournalDrawer.tsx:1163–1187` / `journal.ts:1531–1585`) rendering `almanac[year-1]`: festivals attended, favorite neighbors, quiet years marked honestly (`backfilled`). Highest impact-per-effort in the entire backlog: it converts the already-computed annual record into the "the neighbourhood remembers last winter" moment, and it makes Year 2 *mean* something.
2. **Render the biography line** (resolves V-2). The composed `biographyLine` and `notableTags` are one component read away from visible. Distills each friendship's history exactly as WS5 intended.
3. **Author the three missing shared-experience echoes** (resolves V-3). Three topics in the proven `everyday/reflections` pattern give Sora, Clara, and Toby the same spoken memory of shared time Nora, Arthur, and Barnaby already have.
4. **Accurate memory accounting** (resolves V-5). A second pause-panel tile or relabel so the player can see both "moments recorded" and "word heard" — small, clarifying, supports Pillar 4 legibility.
5. **Wire player moments into the movement channel** (resolves V-4). Populate `detail.placeZoneId` on player-centric memory producers from the existing zone registry so seek/avoid and place-affinity react to shared tea, gifts, and harvests — the deepest "the world reacts to you" lever, and a Stage 3 *investigation* (behavior-balance review needed before flipping it on).
6. **Multi-year differentiation (the only genuinely new authoring surface)**: after 1–5 land, year-scoped dialogue references ("last spring's blossom festival") become possible against existing stores — investigate the smallest authored set that makes Year 2 feel like a sequel rather than a replay, without a single new persisted field.
7. **Ride-along polish**: D-1 doc reconciliation, D-2 comment fix, D-4 milestone styling, D-3 backup-restore surface — trivial, non-blocking.

Explicitly NOT recommended (matches the mission boundary): combat/competitive systems, FOMO or absence punishment, login streaks, currencies, checklist-style collection pressure, or any new persistence where derivation from existing state suffices.

---

## 10. Explicitly untested areas and remaining uncertainty

**Live-tested and verified** (§4): photo milestone → chronicle → UI → reload; Sora invitation lifecycle → memory → note → biography fold → 5-day persistence; winter season readouts + Mina anchor; Year-2 festival E2E incl. dual-container rows; duplicate-capture safeguards; Export/Import UI incl. live v13→v14 migration and tombstones; 9 live days + 40 Node days incl. year-seam roll; memory cap at exactly 14; 1,000-day size gate (reproduced).

**Not tested live — carried as code-verified or explicitly open:**

1. **Winter/seasonal dialogue topics in the sheet** (S3 sub-step): no dialog opened during the winter walk attempt; the 12 seasonal topics are unit-pinned and code-traced but were not captured in a live conversation.
2. **Fish collection path in the browser** (S4 sub-step): one-cast-per-day gating and spot-distance constraints made a live first-catch capture impractical in this session; the mechanism is unit-pinned (`canonicalCollections.test.ts`, `fishing.test.ts`) and code-traced.
3. **The return-visit dialogue sheet for Sora** (S1 sub-step): teleport race; covered by code trace + the People-note/biography persistence evidence.
4. **Seasonal greeting bubbles**: cadence-gated (1-in-3 by `(day + residentIndex) % 3`) and was not captured this session (Stage 1's evidence suite captured one previously — Sora, "The pond is so still…").
5. **Multi-day *attended* sessions in one sitting** (the mission's "multi-day play session"): the longest single continuous session here was 12 rests; fatigue/visual pacing over hours of real play remains owner-side.
6. **Device matrix**: desktop 1440×900 only this session; mobile 390×844 overflow was validated by Stage 1's suite, not re-run here (zero reason to expect regression — no HUD/layout changes shipped in Stage 2 — but it was not re-measured).
7. **iOS Safari / real-device storage behavior** (`navigator.storage.persist()` grants on real iOS): the implementation is outcome-independent and four-outcome-tested; real-device grants remain unverified.
8. **Hostile/hand-edited save corpus**: only the two purpose-built payloads (v14 envelope, genuine v13) were exercised; the fuzzer-grade corpus is unit-covered, not browser-covered.
9. **Long-run UI rendering with a full chronicle (512) / full almanac (200)**: rendered paths were verified with small sets; cap-scale rendering (list length, scroll perf on mobile) is untested and irrelevant for years of play (cap binds ≈ Year 102).
10. **`fetch`/network-dependent surfaces**: none exist (zero-external-runtime-asset rule); N/A by architecture.

**Evidence archive**: 16 screenshots + run logs in `download/stage2-validation/qa-evidence/`; validation scripts `qa_s2v_part1/2/3/3b/3c.sh` in `/home/z/my-project/scripts/` (outside the repository, per the read-only mandate); seam test `/tmp/seam_test.ts`; size measurement reproduced via `scripts/save_size_measurement.ts` (repo file, unmodified).

---

*Campaign stop point: this report ends the mission. No fixes were implemented, no branches created, nothing committed. The repository remains exactly at `main` @ `a1d0d9a` with a clean working tree.*
