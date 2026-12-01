# Golden Snapshot Regeneration — Behavioral Justification (LR3-56 / LR3-98)

- **Date**: 2026-11-24
- **Regeneration**: 86 → 90 topics (QA-05 correction of doc 06's "85 → 89": the SF-2 overhaul had already raised the baseline to 86 on integrated main; the correct arithmetic is 86 + 4 Clara topics = 90).
- **Generator**: `scripts/generate_dialogue_golden.ts` (committed alongside; deterministic dump of `DIALOGUE_TOPICS` metadata in registry order, byte-compatible formatting `JSON.stringify(..., null, 1)`).
- **Verification basis**: `feat/lr3-slice-1` on top of `feat/bakery-spatial-comfort` (main lineage `052e1712`).

## What changed and why it is behaviorally justified

Exactly four topics were added — Clara's invitation quartet (`src/game/dialogue/invitations/clara.ts`, doc 05 §8), spread into the registry through `dialogue/invitations/index.ts` after Nora's quartet:

| index | id | purpose |
|---|---|---|
| 85 | `inv_clara_indoor_pastry` | Indoor completion topic (accepted + live + requireIndoors) — offers the `share_morning_pastry` completion choice, mirroring NR-01's shape |
| 86 | `inv_clara_pending_offer` | Re-ask while an offer awaits response (accept/decline flags wired to the invitation writers) |
| 87 | `inv_clara_offer_pastry` | Fresh morning offer, gated by `requiresInvitationEligible` — structurally silent outside the morning because `canOfferInvitation` carries the D10 `offerPhases: ['morning']` gate (LR3-02/50/86) |
| 88 | `inv_clara_accepted_reminder` | Reminder while accepted and still outdoors |

## Integrity statement (LR3-98)

- The 86 pre-existing entries are **content-identical field-for-field** (id, residentId, category, priority, historyScope, condition) — verified programmatically by stripping positional `index` fields and deep-comparing before/after. Positions from 85 onward shift by +4 because the invitation aggregator sits at that fixed point in the module concatenation order (`dialogue/index.ts:64`); the registry's fixed order is preserved exactly (no reorder, no mutation).
- No existing topic's condition, priority, category, or text metadata changed. The golden contract test (`dialogueRegistry.test.ts`) passes against the regenerated snapshot.
- The quartet topics reference the day's bake roster (`getBakeForDay`) at build time — dynamic text, static metadata — so future roster changes cannot alter topic identity or ordering.

---

# Golden Snapshot Regeneration — Living Relationships LR-4 (95 → 96 Topics)

- **Date**: 2026-11-26
- **Regeneration**: `95 → 96` topics (`scripts/dialogue-topics-golden.json`).
- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.

## What changed and why it is behaviorally justified

One topic (`src/game/dialogue/everyday/teaching.ts` -> `TEACHING_TOPICS`) was appended strictly at the tail of `DIALOGUE_TOPICS` (`src/game/dialogue/index.ts`) after `PHOTO_ECHO_TOPICS`:

| index | id | residentId | category | priority | condition | purpose |
|---|---|---|---|---|---|---|
| 95 | `teaching_nora_featured_reading` | `nora` | `event_reaction` | `20` | `requiresMet: true`, `requiresTeachingKnown: ['nora_featured_reading']`, `requiresNpcMemory: { tag: 'shared_featured_reading', unmentionedOnly: true, maxDaysOld: 6 }`, `notSeenToday: true`, `maxSeenCount: 1` | Nora post-reading "what you learned" reflection gated on `nora_featured_reading` (LR-4 L4-S4). Uses singular `tag` so SF-4 context boosts remain 0 while priority 20 (`88`) beats `everyday_shared_visit_echo` (`87`) cleanly once without repeating. |

## Integrity statement

- All `95` pre-existing entries (`0..94`) remain **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- LR-3's bakery quartet (`85..88`) and SF-4 / GA-1 / Photography echoes (`89..94`) are completely untouched.

---

# Golden Snapshot Regeneration — Living Relationships LR-5 (96 → 101 Topics)

- **Date**: 2026-11-27
- **Regeneration**: `96 → 101` topics (`scripts/dialogue-topics-golden.json`).
- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.

## What changed and why it is behaviorally justified

Five topics were added strictly following the established LR-2/LR-3 + LR-4 append points:
1. Four topics (`src/game/dialogue/invitations/arthur.ts` -> `ARTHUR_INVITATION_TOPICS`) spread after `CLARA_INVITATION_TOPICS` in `src/game/dialogue/invitations/index.ts` (positions shifted deterministically right after position `88`):
   - `inv_arthur_indoor_workbench` (`arthur`, `invitation`, priority `40`)
   - `inv_arthur_pending_offer` (`arthur`, `invitation`, priority `10`)
   - `inv_arthur_offer_workbench` (`arthur`, `invitation`, priority `8`, gated on `sideFlagsTrue: ['copperwheelVisited']` + `requiresInvitationEligible`)
   - `inv_arthur_accepted_reminder` (`arthur`, `invitation`, priority `6`)
2. One topic appended strictly at the tail of `TEACHING_TOPICS` (`src/game/dialogue/everyday/teaching.ts`, now index `100`):
   - `teaching_arthur_escapement_basics` (`arthur`, `event_reaction`, priority `20`, gated on `requiresTeachingKnown: ['arthur_escapement_basics']` + singular `requiresNpcMemory: { tag: 'shared_workbench_hour', unmentionedOnly: true, maxDaysOld: 6 }`, `notSeenToday: true`, `maxSeenCount: 1`)

## Integrity statement

- All `96` pre-existing topic entries remain **content-identical** (zero condition, priority, category, or ordering mutations; `0..88` position-identical, `89..95` shifted cleanly by `+4` for `INVITATION_TOPICS` concatenation).
- All LR-3 (`share_morning_pastry`) and LR-4 (`teaching_nora_featured_reading`) topics remain untouched.


## 2026-11-28 — Everyday Activity Social Integration (+4 topics)

Appended GARDEN_ECHO_TOPICS (2 topics: everyday_garden_witness_echo, everyday_garden_noticer) and FISHING_ECHO_TOPICS (2 topics: everyday_fishing_witness_echo, everyday_fishing_noticer) between PHOTO_ECHO_TOPICS and TEACHING_TOPICS. These close the social afterlife loop for gardening (witness memories from tendResidentGardenInPlace) and fishing (witness memories from performFishingAction). Golden snapshot regenerated 101 → 105.

---

## 2026-11-30 — Backfill: undocumented regenerations 105 → 110 and 110 → 118

Neither of the two regenerations below received a justification entry when they
landed; both are reconstructed here verbatim from the git record (verified
programmatic id-diff of the golden file at each commit) so the ledger is
complete going forward.

- **105 → 110** — commit `9b30715` ("feat: implement LR-6 Barnaby quiet repair — first exterior LR activity") appended five Barnaby topics per the append-only contract: `inv_barnaby_offer_quiet_repair`, `inv_barnaby_pending_offer`, `inv_barnaby_accepted_reminder`, `inv_barnaby_repair_completion` (invitation quartet), `teaching_barnaby_quiet_repair` (tail).
- **110 → 118** — commit `eedd565` (PR #64, "feat: Neighborhood Echoes") appended the eight ENCOUNTER_ECHO_TOPICS (`everyday_encounter_witness_echo`, `everyday_encounter_participant_echo`, `everyday_encounter_friction_witness`, `everyday_encounter_friction_participant`, `everyday_fountain_wish_echo`, `everyday_pond_skip_echo`, `everyday_player_blunt_echo`, `everyday_player_amends_echo`) at indices 107–114, before `TEACHING_TOPICS`.

---

## 2026-11-30 — Neighborhood Echoes correctness & coverage (118 → 119 topics)

- **Generator**: `npx tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Neighborhood Echoes memory-retirement/provenance correction mission. No quest, personal-arc, invitation, interiors, or community/photo/garden/fishing topic was touched.

### What changed

1. **One new topic appended inside `ENCOUNTER_ECHO_TOPICS`** (registry index `109`, after `everyday_encounter_participant_echo`):
   - `everyday_encounter_reconciled_echo` (`any`, `event_reaction`, priority `8`, condition `requiresNpcMemory: { tags: ['encounter_reconciled_chat'], provenance: ['firsthand'], unmentionedOnly: true, maxDaysOld: 4 }`, `notSeenToday: true`) — the healed Arthur/Clara pair's everyday reminiscence. The tag is written by the simulation's social tick only for pairs whose relation is no longer socially suppressed (the rift's guarded state — baseline affinity −20 / tension 75, suppression threshold `shouldSuppressNpcSocial` — blocks their encounters, so the tag only appears once daily mediation easings have genuinely warmed the pair, which can precede the story flag; the authored line stays truthful to the relation state either way).
2. **Eight echo conditions updated** (indices 107–108, 110–115):
   - `everyday_encounter_witness_echo`, `everyday_encounter_participant_echo`, `everyday_encounter_friction_witness`, `everyday_encounter_friction_participant`, `everyday_fountain_wish_echo`, `everyday_pond_skip_echo`, `everyday_player_blunt_echo`, `everyday_player_amends_echo` each gained `provenance: ['firsthand']` in `requiresNpcMemory`. Encounter gossip transfers preserve the original tag with `mentionedToPlayer: false` (memories.ts `propagateEncounterGossipInPlace`), so a tag-only gate allowed a hearsay holder to speak a firsthand line ("I saw…") about an event they never witnessed. Firsthand-gating is the data-earned attribution fix.
   - `everyday_encounter_participant_echo` additionally extended `tags` from `['encounter_neighbor_chat']` to the full warm participant family written by the social tick (`encounter_neighbor_chat`, `encounter_helped_chore`, `encounter_evening_almanac`, `encounter_pond_stories`, `encounter_bell_chimes`, `encounter_orchard_tea_talk`, `encounter_orchard_tart_talk`, `encounter_orchard_blossoms`) — one cohesive topic with a tag-grounded flavor line per ritual instead of seven new topics.

### Integrity statement

- Entries `0..106` are **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- Entries `107..115` are the encounter echo block: positions preserved for the eight pre-existing ids; `everyday_encounter_reconciled_echo` inserted at `109` shifting `everyday_encounter_friction_witness`..`everyday_player_amends_echo` right by one; the only condition changes are the documented `provenance` additions and the participant-echo tag-family extension above.
- `TEACHING_TOPICS` remain the append-only tail at `116..118`.
- `stage3-baseline.test.ts` registry-tail pins updated for the +1 block size (encounter block `slice(-12,-3)`; fishing/garden/photo/community slices shifted by one).

## 2026-12-01 — Core Gameplay Integration Campaign: Perception Echo (119 → 122 topics)

- **Generator**: `npx tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Core Gameplay Integration Campaign, Workstream F — NPC Intelligence Evolution S4 perception-overlay dialogue surface. No quest, personal-arc, invitation, interiors, or community/photo/garden/fishing/encounter/teaching topic was touched.

### What changed

1. **Three new topics appended after `TEACHING_TOPICS`** (registry indices `119..121`):
   - `everyday_perception_friction_echo` (`any`, `emotion_reaction`, priority `10`, condition `requiresNpcMemoriesAny: ['encounter_friction']` + `notSeenToday: true`) — any resident who participated in a friction encounter reflects on the lingering prickliness. buildText iterates the speaker's perception overlay to find the friction target and names them. Fallback line when no overlay is found.
   - `everyday_perception_clara_warming_toward_arthur` (`clara`, `relationship_tier`, priority `8`, condition `requiresNpcPerception: { targetId: 'arthur', minAffinityDelta: 5 }` + `notSeenToday: true`) — Clara acknowledges her own positive perception shift toward Arthur (the canonical rift pair). Omniscience-safe: Clara references only her own perception overlay.
   - `everyday_perception_toby_guarded_toward_sora` (`toby`, `relationship_tier`, priority `8`, condition `requiresNpcPerception: { targetId: 'sora', maxAffinityDelta: -3 }` + `notSeenToday: true`) — Toby acknowledges his own negative perception shift toward Sora. Honest, not hostile.

2. **New `requiresNpcPerception` dialogue predicate** added to `DialogueCondition` (types.ts) and `evaluateDialogueCondition` (dialogueEngine.ts). Gates on the speaker's directional perception overlay (`world.npcPerceptions[speaker][target]`). Supports `minAffinityDelta`, `maxAffinityDelta`, `minTensionDelta`, `maxTensionDelta`, `hasTag`, `hasAnyTag`. Omniscience-safe by construction: the speaker can only reference their OWN perception, never another resident's.

### Integrity statement

- Entries `0..118` are **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- Entries `119..121` are the new perception echo block, appended strictly after `TEACHING_TOPICS` per the append-only ordering contract.
- `stage3-baseline.test.ts` registry-tail pins updated for the +3 block size (perception echo `slice(-3)`; teaching `slice(-6,-3)`; encounter `slice(-15,-6)`; fishing/garden/photo/community slices shifted by three).

---

## 2026-12-01 — STEP 3 Depth Before Size C-02: Rowan Daily Slice Pool & Four-Season Everyday Voices (122 → 128 topics)

- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: STEP 3 Depth Before Size (`C-02`), closing two everyday conversational gaps identified on Willow Step Lane: Rowan was the only resident without unconditional `daily_slice` chat, and `WEATHER_SEASON_TOPICS` contained zero season-gated observations across the 40-day year.

### What changed

1. **Six new topics appended strictly after `PERCEPTION_ECHO_TOPICS`** (`src/game/dialogue/everyday/seasonalSlice.ts`, registry indices `122..127`):
   - `daily_rowan_blossom_ledger` (`rowan`, `daily_slice`, priority `2`, unconditional) — Rowan shares his south-row crabapple blossom pocket ledger.
   - `daily_rowan_crabapple_boughs` (`rowan`, `daily_slice`, priority `2`, unconditional) — Rowan talks about light pruning and keeping the bee skep flight path open.
   - `season_spring_buds` (`any`, `daily_slice`, priority `1`, `seasons: ['spring'], minTier: 'acquaintance', notSeenToday: true`, `historyScope: 'global'`) — spring lane cobble shoots & warm cedar benches.
   - `season_summer_shade` (`any`, `daily_slice`, priority `1`, `seasons: ['summer'], minTier: 'acquaintance', notSeenToday: true`, `historyScope: 'global'`) — summer Hollow Oak shade across Mirror Pond.
   - `season_autumn_harvest` (`any`, `daily_slice`, priority `1`, `seasons: ['autumn'], minTier: 'acquaintance', notSeenToday: true`, `historyScope: 'global'`) — autumn cider smoke and amber leaves by the orchard gate.
   - `season_winter_hearths` (`any`, `daily_slice`, priority `1`, `seasons: ['winter'], minTier: 'acquaintance', notSeenToday: true`, `historyScope: 'global'`) — winter window-box frost and neighbor chimney smoke.

2. **Priority discipline**: Placing the four seasonal remarks at `daily_slice`, `priority: 1` (score `35`) with `minTier: 'acquaintance'` and `historyScope: 'global'` guarantees they never hijack Day-1 stranger introductions, never preempt resident signature `daily_slice` chat (`priority: 2`, score `36`), and always yield cleanly to active weather reflections (`46..49`), arcs, echoes, and invitations.

### Integrity statement

- Entries `0..121` remain **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- Entries `122..127` occupy the new append-only tail (`SEASONAL_SLICE_TOPICS`), and `stage3-baseline.test.ts` + golden tail pins migrated from `everyday_perception_toby_guarded_toward_sora` to `season_winter_hearths` while pinning `everyday_perception_toby_guarded_toward_sora` by existence check.

=======
## 2026-12-01 — Phase 2: What-Next UX, Cross-System Integration, Collections (122 → 124 topics)

- **Generator**: `npx tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Core Gameplay Integration Campaign Phase 2, Workstream B — cross-system integration via `sideFlagsTrue`. No existing topic was touched.

### What changed

1. **Two new topics appended after `PERCEPTION_ECHO_TOPICS`** (registry indices `122..123`):
   - `everyday_accomplishment_herb_loaf_clara` (`clara`, `relationship_tier`, priority `6`, condition `sideFlagsTrue: ['recipeFirstCooked_recipe_herb_loaf']` + `notSeenToday: true`) — Clara acknowledges the player's first herb loaf cook. Connects the cooking system to resident dialogue.
   - `everyday_accomplishment_zine_pip` (`pip`, `relationship_tier`, priority `6`, condition `sideFlagsTrue: ['pipZinePrinted']` + `notSeenToday: true`) — Pip acknowledges the printed zine. Connects the storyline system to resident dialogue.

### Integrity statement

- Entries `0..121` are **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- Entries `122..123` are the new accomplishment echo block, appended strictly after `PERCEPTION_ECHO_TOPICS` per the append-only ordering contract.
- `stage3-baseline.test.ts` registry-tail pins updated for the +2 block size.

## 2026-12-01 — Phase 3: Mastery Echo / C-03 lite (130 → 133 topics)

- **Generator**: `npx tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Core Gameplay Integration Campaign Phase 3 — wires dormant memento tiers to expressive dialogue. No existing topic was touched.

### What changed

1. **Three new topics appended after `ACCOMPLISHMENT_ECHO_TOPICS`** (registry indices `130..132`):
   - `everyday_mastery_greenhouse_mina` (`mina`, `relationship_tier`, priority `7`, condition `sideFlagsTrue: ['greenhouseHarvestMilestone']` + `notSeenToday: true`) — Mina acknowledges the player's greenhouse mastery (honeyDipper tier).
   - `everyday_mastery_reading_nora` (`nora`, `relationship_tier`, priority `7`, condition `sideFlagsTrue: ['readingMilestone']` + `notSeenToday: true`) — Nora acknowledges the player's reading habit (bookStack tier).
   - `everyday_mastery_baking_clara` (`clara`, `relationship_tier`, priority `7`, condition `sideFlagsTrue: ['bakingMilestone']` + `notSeenToday: true`) — Clara acknowledges the player's baking practice (recipeCard tier).

2. **Three milestone sideFlags wired** in action reducers:
   - `greenhouseHarvestMilestone` — set by greenhouse harvest when `totalHarvests >= 3`.
   - `readingMilestone` — set by book nook browse when `booksRead >= 2`.
   - `bakingMilestone` — set by bakery knead when `kneadingSessions >= 5`.

### Integrity statement

- Entries `0..129` are **content-identical and position-identical**.
- Entries `130..132` are the new mastery echo block, appended strictly after `ACCOMPLISHMENT_ECHO_TOPICS`.
