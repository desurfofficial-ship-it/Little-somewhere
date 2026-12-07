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

## 2026-12-01 — Full Registry Reconciliation: Seasonal, Accomplishment, Mastery & Perception Modules (119 → 133 topics)

- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Reconciles `src/game/dialogue/index.ts` and `scripts/dialogue-topics-golden.json` with all newly authored modules sitting cleanly at the append-only tail after `TEACHING_TOPICS` (`0..118`, ending with `teaching_barnaby_quiet_repair`), preserving indices `0..118` content-identical and position-identical.

### What changed

1. **`SEASONAL_SLICE_TOPICS`** (`src/game/dialogue/everyday/seasonalSlice.ts`, indices `119..124`, 6 topics):
   - `daily_rowan_blossom_ledger`, `daily_rowan_crabapple_boughs`, `season_spring_buds`, `season_summer_shade`, `season_autumn_harvest`, `season_winter_hearths`.
2. **`ACCOMPLISHMENT_ECHO_TOPICS`** (`src/game/dialogue/everyday/accomplishmentEcho.ts`, indices `125..126`, 2 topics):
   - `everyday_accomplishment_herb_loaf_clara`, `everyday_accomplishment_zine_pip`.
3. **`MASTERY_ECHO_TOPICS`** (`src/game/dialogue/everyday/masteryEcho.ts`, indices `127..129`, 3 topics):
   - `everyday_mastery_greenhouse_mina`, `everyday_mastery_reading_nora`, `everyday_mastery_baking_clara`.
4. **`PERCEPTION_ECHO_TOPICS`** (`src/game/dialogue/everyday/perceptionEcho.ts`, indices `130..132`, 3 topics):
   - `everyday_perception_friction_echo`, `everyday_perception_clara_warming_toward_arthur`, `everyday_perception_toby_guarded_toward_sora` (append-only registry tail).

### Integrity statement

- Entries `0..118` remain content-identical and position-identical.
- `lr4-teaching.test.ts`, `lr6-barnaby.test.ts`, `lr5-arthur.test.ts`, `dialogueContext.test.ts`, `community-dialogue.test.ts`, and `stage3-baseline.test.ts` all pin the migrated tail `everyday_perception_toby_guarded_toward_sora` while keeping existence checks for their respective milestone topics.

---

## 2026-12-01 — NPC-Initiated Daily Needs (133 → 134 topics)

- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: Gameplay Evolution — NPC-initiated daily needs (`src/game/residentNeeds.ts`, `src/game/dialogue/everyday/residentNeedsEcho.ts`) giving finite daily satchel items competing opportunity cost without FOMO.

### What changed

1. **One new topic inserted immediately before `PERCEPTION_ECHO_TOPICS`** (`src/game/dialogue/everyday/residentNeedsEcho.ts`, registry index `130`):
   - `everyday_resident_need` (`any`, `daily_slice`, priority `0`, `requiresResidentNeed: true`, `requiresMet: true`, `notSeenToday: true`) — resident expresses today's deterministic need (`getResidentNeedText`).
2. **`PERCEPTION_ECHO_TOPICS`** (`131..133`) remains at the tail ending with `everyday_perception_toby_guarded_toward_sora`.

### Integrity statement

- Entries `0..129` remain content-identical and position-identical.
- `stage3-baseline.test.ts` pins `tailResidentNeeds = slice(-4, -3)` and `tailPerception = slice(-3)` (`134` total topics matching `scripts/dialogue-topics-golden.json`).



## 2026-12-02 — Seasons That Live: Rowan Slice Pool + Seasonal Voices (134 → 145 topics)

- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.
- **Scope**: STEP 3 C-02 completion ("Seasons That Live"). Registers the orphaned
  `ROWAN_SLICE_TOPICS` module (authored by the empty `f1410df` push but never
  imported) and adds `SEASON_TOPICS` at the registry tail, after
  `RESIDENT_NEEDS_TOPICS` (`0..133` unchanged), per the append-only ordering
  contract.

### What changed

1. **`ROWAN_SLICE_TOPICS`** (`src/game/dialogue/everyday/rowanSlice.ts`, indices `134..136`, 3 topics):
   - `daily_rowan_blossom_tally`, `daily_rowan_skep_hum`, `daily_rowan_bench_journal`
     (`rowan`, `daily_slice`, priority `2`, empty condition — unconditional,
     fresh-save reachable). Season-aware via `world.season` inside `buildText`
     (seasonal color, never seasonal exclusivity). Player-facing copy was
     de-hyphened to satisfy the zero-dash registry rule before registration.
2. **`SEASON_TOPICS`** (`src/game/dialogue/everyday/seasons.ts`, indices `137..144`, 8 topics):
   - `season_spring_planters`, `season_spring_postcards`, `season_summer_pond_ripples`,
     `season_summer_greenhouse_mist`, `season_autumn_crisp_morning`,
     `season_autumn_pressed_leaves`, `season_winter_pond_ice_rim`,
     `season_winter_early_lanterns` (`any`, `daily_slice`, priority `1`,
     `historyScope: 'global'`, gated exactly `seasons: [s]` + `notSeenToday` +
     `minTier: 'acquaintance'`) — two per season, mirroring the shipped
     seasonalSlice conventions so registry-order ties keep the earlier
     seasonalSlice observations ahead and residents' own pools ahead of both.

### Integrity statement

- Entries `0..133` are content-identical and position-identical (zero
  reordering, zero condition/priority mutation); verified via the golden
  diff and the registry test.
- Registry tail pins migrated (never reordered) in `stage3-baseline.test.ts`
  (all negative-index slices shifted by 11; Rowan slice pool pinned at
  `slice(-11,-8)`, seasonal voices at `slice(-8)`), `community-dialogue.test.ts`,
  `dialogueContext.test.ts`, `lr4-teaching.test.ts`, `lr5-arthur.test.ts`, and
  `lr6-barnaby.test.ts` (tail now `season_winter_early_lanterns`).
- `seasonalSlice.test.ts` Rowan daily-pool pin re-pinned 3 → 6 (2 seasonalSlice
  + 1 bee-line check-in + 3 rowanSlice).
- New behavioral suites: `seasons.test.ts` (T4 fresh-save reachability through
  the real selection path, T5 seasonal gating, T6 anti-exclusivity sweep) and
  `seasonalActivities.test.ts` (seasonal activity gate purity, in-season
  selection, filter-before-draw determinism).

## 2026-12-02 — Integration Reconciliation: Seasons That Live merged with mainline C-04/cooking/decoration advancement (145 topics, order-reconciled)

- **Scope**: the feature branch carried the registry as
  `[..., mastery(3), perception(3), need(1), rowanSlice(3), seasonVoices(8)]`
  while main had deliberately moved the resident-needs echo ahead of the
  perception echoes (`[..., mastery(3), need(1), perception(3)]`, golden 134).
  After merging, the authoritative generator (`generate_dialogue_golden.ts`)
  was re-run on the reconciled registry:
  `[..., mastery(3), need(1), perception(3), rowanSlice(3), seasonVoices(8)]`.
- **Integrity statement**:
  - Entries `0..133` are content-identical and position-identical to
    **main's** golden at `4c76d0f` (verified programmatically: 0 mismatches,
    order-sensitive deep compare) — the append-only contract is preserved
    against the mainline, and main's needs-before-perception semantics are
    kept intact.
  - The 11 Seasons That Live entries remain appended at the tail
    (`daily_rowan_*` at `134..136`, `season_*` voices at `137..144`),
    content-identical to the pre-merge branch state.
  - Tail pins in `stage3-baseline.test.ts` recomputed for the reconciled
    registry (need at `slice(-15,-14)`, perception at `slice(-14,-11)`,
    Rowan pool `slice(-11,-8)`, seasonal voices `slice(-8)`; one stale
    duplicate needs pin from the pre-move ordering removed). The five
    at(-1) tail suites keep `season_winter_early_lanterns`.
  - This entry supersedes the ordering claims of the 2026-12-02 branch-side
    entry above with respect to the `130..133` region only; that entry's
    content and integrity claims for the appended 11 topics remain accurate.

## 2026-12-02 — Stage 1: C-03 Mastery Continuations + Sora/Toby LR Host Parity (145 → 157 topics)

- **Date**: 2026-12-02 (Stage 1 — Seasonal Rhythm & World Integrity campaign, branch `feat/stage1-seasonal-rhythm`)
- **Regeneration**: `145 → 157` topics (`scripts/dialogue-topics-golden.json`, generator `scripts/generate_dialogue_golden.ts`).
- **Verification basis**: full battery green on the branch (1,516 tests), `tsc --noEmit` clean, build green, four-season smoke OK.

### What changed and why it is behaviorally justified

Twelve topics were added in two bounded, separately reviewed slices.

**+4 mastery echo continuations (Stage 1 C-03)** — appended to the existing `MASTERY_ECHO_TOPICS` array in `src/game/dialogue/everyday/masteryEcho.ts` (registered mid-registry; no tail shift). Completes the C-03 contract "one expressive gated action per mastered practice" for the four practices that had mastery counters but no acknowledgment:

| id | resident | gate (sideFlagsTrue) | everyday.ts tier |
|---|---|---|---|
| `everyday_mastery_tea_nora` | nora | `teaMilestone` (set by `pourReaderCupAction`/`pourKettleCupAction` at 5 combined cups) | tea_tables "Warm Rituals" (5) |
| `everyday_mastery_mending_arthur` | arthur | `mendingMilestone` (set by `checkWorkbenchProjectAction` at 6 combined sessions/admirations) | mending "Workbench Friend" (6) |
| `everyday_mastery_fishing_toby` | toby | `fishingMilestone` (set by `performFishingAction` at 4 catches) | fishing "Patient Angler" (4) |
| `everyday_mastery_photography_sora` | sora | `photoMilestone` (set by `performPhotoAction` at 3 captures) | photography "Quiet Observer" (3) |

All four reuse the established trio's shape exactly (category `relationship_tier`, priority 7, `notSeenToday: true`, trust/emotion consequence choices, zero hyphens per `skills/cozy-character-dialogue/SKILL.md`). Reducer wiring is behaviorally proven in `src/game/c03-milestones.test.ts`; gating in `src/game/masteryEcho.test.ts` (7 topics).

**+8 Sora/Toby invitation quartets (Stage 1 host parity, LR-7/LR-8)** — one quartet per host, registered in `src/game/dialogue/invitations/index.ts` after Barnaby's, mirroring the canonical four-topic host pattern (completion p40 / pending p10 / fresh offer p8 / reminder p6):

| id | purpose |
|---|---|
| `inv_sora_teacart_completion` | accepted+live completion for `share_teacart_pause` (exterior, tea cart) |
| `inv_sora_pending_offer` | re-ask while Sora's offer awaits response |
| `inv_sora_offer_teacart` | fresh offer, gated `requiresMet` + `flagsTrue: ['brewedChamomileTea']` + `requiresInvitationEligible` |
| `inv_sora_accepted_reminder` | reminder while accepted and live |
| `inv_toby_sketching_completion` | accepted+live completion for `share_sketching_hour` (exterior, Hollow Oak) |
| `inv_toby_pending_offer` | re-ask while Toby's offer awaits response |
| `inv_toby_offer_sketching` | fresh offer, gated `requiresMet` + `flagsTrue: ['foundBrassClapper']` + `requiresInvitationEligible` |
| `inv_toby_accepted_reminder` | reminder while accepted and live |

Both flag gates use `flagsTrue` (StoryFlags on `world.flags`) — the flagContainerSafety cross-check stays green. Lifecycle behavior is proven end-to-end in `src/game/lr7-sora.test.ts` (10 cases) and `src/game/lr8-toby.test.ts` (11 cases).

### Integrity statement

- The 145 pre-existing entries are content-identical field-for-field (id, residentId, category, priority, historyScope, condition); positions shift only where the mastery array and the invitation aggregator sit in the module concatenation order. Registry order itself is unchanged (append-only at fixed concatenation points).
- Golden tail id remains `season_winter_early_lanterns` (all five tail-pin consumers keep passing).
- Zero-hyphen rule: the registry dash scan (dialogueRegistry.test.ts) covers all 12 new topics across 4 seasons x 4 phases and passes.
- Zero schema bump: all 4 new milestone flags ride the sanitizer-safe open `sideFlags` record; the invitations ride the registry-driven invitation state.

---

## Stage 3 — Memory-Driven Living World: +3 shared-experience echoes (2026-12-04)

- **Campaign**: Stage 3 Implementation (branch `feat/stage3-memory-driven-living-world`), implementing validation report §9 priority #3 (finding V-3: shared-experience echo coverage was 3/6).
- **Regeneration**: `157 → 160` topics (`scripts/dialogue-topics-golden.json`, generator `scripts/generate_dialogue_golden.ts`).
- **Verification basis**: full battery green on the branch (see Stage 3 final report for exact counts), `tsc --noEmit` clean, build green.

### What changed and why it is behaviorally justified

Three topics were added in ONE bounded slice, closing the echo gap the Stage 2 Gameplay Validation campaign identified: Sora, Clara, and Toby had no everyday conversational afterlife for their shared activities, while Nora, Arthur, and Barnaby did.

| id | resident | gate (`requiresNpcMemory`, array form) | source activity |
|---|---|---|---|
| `everyday_sora_teacart_echo` | sora | `tags: ['shared_teacart_pause']`, `unmentionedOnly`, `maxDaysOld: 6` | `share_teacart_pause` (LR-7) |
| `everyday_clara_pastry_echo` | clara | `tags: ['shared_morning_pastry']`, `unmentionedOnly`, `maxDaysOld: 6` | `share_morning_pastry` (LR-3) |
| `everyday_toby_sketching_echo` | toby | `tags: ['shared_sketching_hour']`, `unmentionedOnly`, `maxDaysOld: 6` | `share_sketching_hour` (LR-8) |

All three reuse Nora's proven `everyday_shared_visit_echo` shape exactly (category `event_reaction`, priority 14 — base 14 + SF-4 R1 boost ≤ 5 = 19, above `event_gift_thanks`' 18, below the band ceiling; `notSeenToday: true`; single warm choice with `trustDelta: 1`, `setEmotion: 'happy'`, and `markMemoryTagsMentioned` as the belt-and-suspenders retirement path). The engine's general `requiresNpcMemory.unmentionedOnly` surfacing fallback retires exactly the surfaced memory, so the acknowledgement never repeats indefinitely. Each topic is resident-scoped, so the three never compete with each other. Zero hyphens per `skills/cozy-character-dialogue/SKILL.md`; provenance is strictly firsthand (each speaker hosted the activity). Registered at the END of `DIALOGUE_TOPICS` (new module `src/game/dialogue/everyday/sharedVisitEcho.ts`) per the append-only tail rule. End-to-end gating/retention behavior is pinned in `src/game/sharedVisitEcho.test.ts`.

### Integrity statement

- The 157 pre-existing entries are content-identical field-for-field (id, residentId, category, priority, historyScope, condition); no existing position shifted (pure tail append).
- Golden tail id is now `everyday_toby_sketching_echo`; the prior seasonal-voice tail milestone (`season_winter_early_lanterns`) remains pinned in `src/game/community-dialogue.test.ts` (pin migrated per the established append-only pattern).
- Zero-hyphen rule: the registry dash scan (dialogueRegistry.test.ts) covers all 3 new topics and passes.
- Zero schema bump: dialogue content only; no condition vocabulary, no persisted state, no new flags.

---

# Golden Snapshot Regeneration — Stage 4 WP-A Pursuit Echoes (160 → 180 Topics)

- **Date**: 2026-12-04
- **Regeneration**: `160 → 180` topics (`scripts/dialogue-topics-golden.json`) on branch `feat/stage4-wpa-resident-pursuits` (baseline `d9d6ff4`, PR #70 main).
- **Generator**: `scripts/regen_dialogue_golden.ts` (committed alongside; deterministic dump of `DIALOGUE_TOPICS` metadata in registry order, byte-compatible formatting `JSON.stringify(..., null, 1)`).
- **Verification basis**: full battery green on the branch (1,659 tests + this slice's suites), `tsc --noEmit` clean, build green.

## What changed and why it is behaviorally justified

Twenty topics were added in ONE bounded slice — Stage 4 WP-A's pursuit stage-turn echoes (spec of record: `download/stage4-implementation/02-wp-a-investigation-design-and-schema-proposal.md`, R1). Each pursuit stage turn (evaluated only inside `advanceToNextDay`, Year 2+ only, witnessed-beat required) writes ONE permanent speaker-side memory row tagged `pursuit_<resident>_stage_<n>` at importance 5; each topic gates on exactly that tag with `unmentionedOnly` and NO `maxDaysOld` window (permanent rows — a returning player hears about the turn whenever the next conversation happens, honestly phrased season-neutral).

| resident | stage 1 gate | stage 2 gate | content |
|---|---|---|---|
| arthur (season) | `pursuit_arthur_stage_1` | `pursuit_arthur_stage_2` | bench clock restoration → the clock joins the plaza |
| barnaby (year) | `pursuit_barnaby_stage_1` | `pursuit_barnaby_stage_2` | quiet repair roster → a neat year of upkeep |
| clara (season) | `pursuit_clara_stage_1` | `pursuit_clara_stage_2` | seasonal bake test → the rotation settles in |
| jun (year) | `pursuit_jun_stage_1` | `pursuit_jun_stage_2` | steadier route rhythm → the ledger's first closed year |
| mina (season) | `pursuit_mina_stage_1` | `pursuit_mina_stage_2` | heirloom bed pairing → the variety takes root |
| nora (year) | `pursuit_nora_stage_1` | `pursuit_nora_stage_2` | margin chronicle → the annotated almanac shelved |
| pip (year) | `pursuit_pip_stage_1` | `pursuit_pip_stage_2` | collecting stories → issue two on the bakery counter |
| rowan (year) | `pursuit_rowan_stage_1` | `pursuit_rowan_stage_2` | grafting north boughs → the grafts settle in |
| sora (year) | `pursuit_sora_stage_1` | `pursuit_sora_stage_2` | dusk melodies → the songbook bound and shelved |
| toby (year) | `pursuit_toby_stage_1` | `pursuit_toby_stage_2` | four season sketchbook → the book full and kept |

All twenty reuse the proven shared-visit echo shape exactly (category `event_reaction`, priority 14 — base 14 + SF-4 R1 boost ≤ 5 = 19, above `event_gift_thanks`' 18, below the band ceiling; `notSeenToday: true`; single warm choice with `trustDelta: 1`, `setEmotion: 'happy'`, and `markMemoryTagsMentioned` as the belt-and-suspenders retirement path; the engine's general `requiresNpcMemory.unmentionedOnly` surfacing fallback retires exactly the surfaced memory). Each topic is resident-scoped, so the twenty never compete with each other. Zero hyphens per `skills/cozy-character-dialogue/SKILL.md`; provenance is strictly firsthand (each speaker turns their OWN pursuit — the reducer writes the speaker's row). Final-stage copy describes ongoing practice only, never future content (review finding 10 note). Registered at the END of `DIALOGUE_TOPICS` (new module `src/game/dialogue/everyday/pursuitEcho.ts`, RESIDENT_ORDER × stage order) per the append-only tail rule. End-to-end gating/retirement behavior is pinned in `src/game/pursuitEcho.test.ts`.

## Integrity statement

- The 160 pre-existing entries are content-identical field-for-field (id, residentId, category, priority, historyScope, condition) — verified programmatically against the `d9d6ff4` snapshot (0 drifted entries); pure tail append.
- Golden tail id is now `everyday_pursuit_toby_stage_2` (RESIDENT_ORDER's last resident × last stage); the prior milestones (`season_winter_early_lanterns`, `everyday_toby_sketching_echo`) remain pinned by existence in `dialogueContext.test.ts` / `community-dialogue.test.ts` / `lr4-teaching.test.ts` / `lr6-barnaby.test.ts` (pins migrated per the established append-only pattern in `scripts/migrate_tail_pins.py`).
- Zero-hyphen rule: the registry dash scan (`dialogueRegistry.test.ts`) covers all 20 new topics and passes.
- The schema side of this slice (v15) is separate dialogue-neutral state; no condition vocabulary was added or changed (the echo gate reuses `requiresNpcMemory` array form verbatim).

## WP-C — Pinecone Woodshop interior topics (2026-12-05)

Golden snapshot regenerated 180 → 182: two new topics appended after
WILDS_TOPICS per the append-only ordering contract
(`side_barnaby_woodshop_open`, `daily_barnaby_woodshop_checkin` — the
Copperwheel Cottage invite + daily pair pattern, Barnaby voice, zero
hyphens/dashes in player-facing strings). Authorization: WP-C Pinecone
Woodshop interior construction (owner campaign charter, 2026-12-05).

## Living Depth WP-α — Pinecone Woodshop gameplay completion (2026-12-06)

Golden snapshot regenerated 182 → 183: one new topic appended after the
pursuit-echo tail per the append-only ordering contract
(`everyday_mastery_woodshop_barnaby` — the masteryEcho pattern, Barnaby
voice per `skills/cozy-character-dialogue/SKILL.md`, zero hyphens/dashes in
player-facing strings). Gates on the new `woodshopMilestone` sideFlag (set by
`workWoodshopBenchAction` at four bench sessions), `notSeenToday: true`,
category `relationship_tier`, priority 7 — identical shape to the seven
existing mastery acknowledgments. Authorization: Living Depth campaign
(owner charter, 2026-12-06). No existing entries changed; pure tail append.
