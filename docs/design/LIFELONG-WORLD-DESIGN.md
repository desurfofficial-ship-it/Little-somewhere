# LITTLE SOMEWHERE — Lifelong World Design Blueprint

> **DESIGN & STRATEGIC BLUEPRINT (`2026-12-02`).**
> **Authority relationship:** [`docs/MASTER-ROADMAP.md`](../MASTER-ROADMAP.md) remains the **single authoritative source of truth** for product direction, priorities, and execution order. This blueprint is the comprehensive design architecture for evolving **LITTLE SOMEWHERE** into *"a world that never stops becoming"*, synthesizing verified live codebase truth (`WorldState` v13, **1,393** unit tests, **134** golden dialogue topics across **34** modules) with the **Nine Pillars of the Lifelong World** and **Principles A–H**.
>
> **Authorization boundary:** This document **does NOT authorize immediate implementation** of new gameplay code, schema bumps, or district expansions. Each proposed stage or initiative requires a scoped implementation proposal, dependency clearance, and independent review under [`AGENTS.md`](../../AGENTS.md) §7 and [`docs/architecture/master-architecture/10-operating-directive.md`](../architecture/master-architecture/10-operating-directive.md).

---

## Executive Summary & Design Boundary

**LITTLE SOMEWHERE** is already a faithful, persistent, deterministic cozy neighborhood life simulation (`10` living residents, `5` visitable interiors, `4` seasonal phases across a `40`-day calendar, directional NPC perception/gossip, `6` multi-stage storylines, gardening, fishing, photography, postal stamps, home/porch presets, and community projects). However, verified code inspection confirms that its current longevity horizon plateaus around **Year 1 / Days 20–40** because of four structural bottlenecks:

1. **Multi-year amnesia & silent data eviction (`WorldState` v13):** `JOURNAL_MEMORY_CAP = 96` (`src/game/migrations.ts:162, 452-454`) truncates newest-first prepended memories on save/load, silently deleting early arrival/milestone memories, home memento signals (`mem_orchard_harvest`, `mem_teatable_*`), and `deriveCollections()` photograph/fish progress (`src/game/journal.ts:1505-1522`). Simultaneously, `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` (`src/game/memories.ts:34, 415-430`) evicts older permanent NPC memories, and `needDone_<residentId>_<day>` writes unbounded stale keys into `sideFlags` (`src/game/residentNeeds.ts:215, 248`).
2. **Year-1-only seasonal & festival locking:** `attendFestivalAction` (`src/game/actions.ts:4936-4945`) and `deriveNextHint` (`src/game/journal.ts:1571-1582`) gate on permanent boolean `sideFlags` (`festivalSpringBlossom`, etc.) and single `mem_festival_${fest.id}` memory IDs, locking players out of Year 2+ festivals while `time.ts` computes an unconsumed `year` counter, `SEASONAL_GREETINGS` (`src/game/seasonalRotation.ts:208-236`) sits disconnected from `dialogueEngine`, and `ScheduleSlot` / `ActivityCandidate` (`src/game/residents.ts:375-405, 681-699`) contain zero `season` conditions.
3. **Finite completion endpoints:** All `7` Pocket Journal collection rows (`deriveCollections`), `3` community shelf projects (`COMMUNITY_SHELF_PROJECTS`), `1` staged community project (`sorrel_garden`), `6` storylines (`STORYLINES`), and `36` preset home decor swaps (`DECOR_CATALOG`) terminate in static finished states without recurring seasonal renewal or open-ended creative combinations.
4. **Zero return-experience warmth & durability:** Browser persistence lacks `navigator.storage.persist()` (`src/game/storage.ts`), and returning players receive no absence-aware welcome-back digest (`C-05`).

To resolve this without distorting the game's identity, this blueprint establishes the long-term vision **"A WORLD THAT NEVER STOPS BECOMING"** built upon **Nine Pillars** and **Eight Non-Negotiable Principles (A–H)**, sequenced across a dependency-ordered **5-Stage Lifelong World Plan** grounded strictly in the live codebase.

### Explicit Separation: Established Decisions vs. Proposed Future Ideas

| Category | Scope in This Blueprint | Governance Status |
|---|---|---|
| **Established Decisions** *(Authoritative Boundaries & Reconciled Truth)* | • Six Core Pillars + IS/IS-NOT Product Boundaries (`MASTER-ROADMAP.md` §1–§2)<br>• Nine Lifelong World Pillars + Principles A–H (Zero-FOMO, Zero-Currency, Zero-Real-World Timers, No Punitive Decay)<br>• Live Repository Audit Baseline (`WorldState` v13, 1,393 tests, verified defects above)<br>• Three-Layer Separation (`src/game`, `src/scene`, `src/components`), Spatial Consolidation (`src/game/spatial/`), & `VISUAL_IDENTITY.md` | **AUTHORITATIVE** — binding on all future proposals and code |
| **Proposed Future Ideas** *(Scoped Architecture & Sequenced Concepts)* | • 5-Stage Priority Sequence (Stages 1–5) unifying roadmap Steps 3–7 & ST-0..ST-6<br>• `WorldState` v14 Tiered Memory / Chronicle / Almanac & Biographical Compaction models<br>• Multi-Year Festival Calendar, Recurring Sunday Market, Seasonal Resident Wardrobes/Routines<br>• Compositional Encounter Reflections, Field-Notebook Curation, Free-Form Spatial Decor, Multi-District `REGIONS` | **PROPOSED / DESIGNED CANDIDATES** — require 11-field proposals, owner review, and guard tests before implementation |

---

## 1. Lifelong World Vision & Philosophy ("A World That Never Stops Becoming")

LITTLE SOMEWHERE aspires to the **staying power** of games players keep returning to for years—not through competitive ladders, artificial timers, monetization loops, or endless numeric grinds, but through **accumulating lived history, seasonal rhythm, quiet mastery, social entanglement, and gentle creative expression**.

> **Core Thesis:** Players stop playing cozy games when the world stops noticing time, forgets what they did together, and reduces living neighbors into finished checklists. Players play **forever** when ordinary days keep producing personal memories, the neighborhood carries forward what everyone built together, seasons return with continuity rather than amnesia, and every return feels like stepping back into an ongoing home.

What **"Never Stops Becoming"** means in practice:
- **No artificial finish line:** Year 1 is an introduction, not the entire game. Year 2, Year 3, and Year 5 bring evolving festivals, deeper resident recollections, seasonal schedule shifts, and living community traditions.
- **No invalidation of early progress:** Your early choices, restored gazebo bell, planted gardens, and friendships remain the soil out of which later years grow.
- **Calm at every tempo:** Whether a player checks in for five peaceful minutes on a train, plays three seasons straight on a weekend, or returns after four months away, the world greets them warmly without guilt, punishment, or expired chores.

---

## 2. Live Repository Baseline & Honest Gap Assessment (`2026-12-02`)

### 2.1 Verified Workspace & Environment State
- **Save Schema & Migration Chain:** `CURRENT_SCHEMA_VERSION = 13` (`src/game/migrations.ts:146`, 2,790 lines). Storage key: `little_somewhere_world_v1` (`src/game/storage.ts`).
- **Verification Baseline (reconciled via `WORKLOG.md` Entry 090, 2026-12-02):** **1,393 / 1,393** unit tests green (`src/game/*.test.ts`, `src/game/spatial/*.test.ts`, `src/scene/*.test.ts`, `src/app-shell.test.ts`), `tsc --noEmit` 0 errors, `vite build` green, layer-boundary audit clean (`93` game, `98` scene, `17` component files, acyclic).
- **Dialogue Corpus:** **134** golden topics (`scripts/dialogue-topics-golden.json`) across **34** imported topic modules in `src/game/dialogue/index.ts` (**39** module files excluding `index.ts` under `src/game/dialogue/`). Zero-hyphen rule enforced by `src/game/dialogueRegistry.test.ts`.
- **World Geography:** `REGIONS` (`src/game/worldMap.ts:60-66`) holds **1** region (`willow_square`, bounds `[-25..25, -23..23]`), `5` enterable interiors (`player_cottage`, `sunbeam_greenhouse`, `hearth_bakery`, `linden_book_nook`, `copperwheel_cottage`), `4` Wild Hollows exploration sites (`src/game/exploration.ts`), and `10` founding residents (`RESIDENT_ORDER` in `src/game/residents.ts`).
- **Workspace Provenance Note:** `.git` metadata is absent in this imported container workspace; commit anchors reference verified historical entries in `docs/MASTER-ROADMAP.md` (`03a9491` / PR #57) and chronological `WORKLOG.md` records through **Entry 090 (2026-12-02)**.

### 2.2 Skill Discovery & Utilization Matrix (`AGENTS.md` §6.2)

Per `AGENTS.md` §6, `skills/README.md` and domain skills were inspected before finalizing architectural constraints for this blueprint. Because this mission is strictly strategic design and documentation (zero runtime/code changes), skills informed **design constraints and target craft standards** rather than runtime implementation:

| Skill | Available | Instructions Inspected | Applicable | Applied | Evidence / Influence on Blueprint | Reason Excluded / Limitations |
|---|---|---|---|---|---|---|
| `dream-loop` | Yes | Yes | Partial | Yes | Informed mobile/desktop WebGL framing, lighting/seasonal atmosphere rules, and visual verification gates in Pillars 1, 2, 9 | Documentation-only mission; zero live Chromium capture or Three.js scene edits authorized |
| `polyhaven` | Yes | Yes | Partial | Yes | Enforced procedural material roughness separation & zero-runtime-fetch asset constraint in Pillar 2 & Pillar 9 | Reference study standard only; zero external textures/HDRIs bundled |
| `earshot` | Yes | Yes | Partial | Yes | Preserved zero-external-audio-asset Web Audio synthesis policy for future seasonal ambient/festival soundscapes (Pillar 1, 9) | No audio code edits in scope |
| `mengto` | Yes | Yes | Partial | Yes | Guided spatial HUD ergonomics (`44px` mobile thumb-zone targets, zero `backdrop-filter` over WebGL) in Pillar 2 & Stage 2–4 UX gates | No React/CSS/shader edits in scope |
| `cozy-character-dialogue` | Yes | Yes | Relevant | Yes | Governed zero-hyphen/dash dialogue rules, distinct resident voice cadence, and epistemic honesty for compositional reflections & Year 2+ topics (Pillars 3, 4, 9) | Blueprint-level authoring rules only; no topic edits in scope |

### 2.3 Seven-Tier Audit Matrix Across All Nine Pillars

Status classification uses explicit factual tags distinguishing live truth from stale claims:
- `Implemented & Verified` · `Implemented (Partial / Needs Depth)` · `Engine-Present / Unwired` · `Dormant / Defective` · `Designed / Not Implemented` · `Proposed (Future)` · `Deferred`

| Pillar | System / Capability | Live Repo Evidence | Lifecycle Classification | Key Bottleneck / Gap |
|---|---|---|---|---|
| **1. Cyclical Seasons & Traditions** | 40-day 4-season calendar & `year` counter | `src/game/time.ts` (`DAYS_PER_SEASON=10`, `year` computed); `journal.ts` displays year | **Implemented & Verified** *(calendar)* / **Dormant** *(`year` consumers)* | `year` counter has zero gameplay/festival/dialogue consumers beyond Journal header |
| **1. Cyclical Seasons & Traditions** | Seasonal rotation, UI & festival attendance | `seasonalRotation.ts`, `actions.ts:4925`, `journal.ts:1571`, `JournalDrawer.tsx` | **Dormant / Defective** *(Year-1 lock)* | `sideFlags[fest.flagKey]` & `mem_festival_${fest.id}` dedupe lock out Year 2+ festivals; Day-1-only window risks soft FOMO |
| **1. Cyclical Seasons & Traditions** | Seasonal greetings & resident schedules | `seasonalRotation.ts:208-236` (`SEASONAL_GREETINGS`); `residents.ts:375-405` | **Engine-Present / Unwired** *(greetings)* · **Missing** *(schedules)* | `SEASONAL_GREETINGS` unused outside tests; `ScheduleSlot` / `ActivityCandidate` lack `seasons` filter |
| **1. Cyclical Seasons & Traditions** | Sunday Market & Weather depth (snow/storms) | `GAME_DESIGN.md:211`, `time.ts` (`4` weathers only) | **Proposed (Future)** | Zero code implementation for Sunday Market or winter snowfall/frost mechanics |
| **2. Endless Creative Canvas** | Cottage & Porch Preset Studio | `decorating.ts` (`9` slots × `4` = `36` presets), `DecoratePanel.tsx`, `cottageDecorations.ts` | **Implemented & Verified** | Fixed slot-swapping only; zero free-form `(x, z, yaw)` placement or unlockable craft catalog growth |
| **2. Endless Creative Canvas** | Outdoor gardens & community visual props | `gardens.ts` (`5` beds), `community.ts` (`3` rigs), `worldMap.ts:60` | **Implemented (Partial)** | Player owns no outdoor plot (`C-06` open); public spaces & `REGIONS` cannot expand freely |
| **3. Emergent Daily Experiences** | Autonomous NPC life, gossip, perceptions, cliques | `simulation.ts`, `memories.ts`, `perceptions.ts`, `encounterEcho.ts`, `perceptionEcho.ts` | **Implemented (Partial)** | Cliques (`deriveEmergentSocialGroups`) don't schedule emergent group outings; only `3` perception echo topics |
| **3. Emergent Daily Experiences** | Emergent stories & daily resident needs | `emergentStories.ts` (`journal.ts:807`), `residentNeeds.ts`, `residentNeedsEcho.ts` | **Implemented (Partial)** | `7` emergent seeds render as static Journal cards rather than triggering multi-day follow-ups |
| **4. Residents With Long-Term Lives** | 10 residents, 6 storylines, LR-1..LR-6, teaching | `residents.ts`, `storylines.ts`, `activities.ts`, `dialogue/` (`134` topics) | **Implemented & Verified** *(Year 1)* | Schedules only branch on `claraArthurReconciled`/`orchardGatheringComplete`; static outfits; no post-arc Year 2+ evolution |
| **5. Permanent World History** | Journal Memories (`world.memories`) | `migrations.ts:162, 452`, `actions.ts`, `journal.ts:1505-1522` | **Dormant / Defective** *(prepend-eviction bug)* | `JOURNAL_MEMORY_CAP = 96` drops **oldest** memories on save/load, erasing arrival, mementos, & photo/fish collection state |
| **5. Permanent World History** | NPC memories, `worldEvents`, `sideFlags` | `memories.ts:33-34`, `relationships.ts:19-20`, `residentNeeds.ts:215` | **Dormant / Defective** *(unbounded `sideFlags` + permanent cap)* | `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` evicts old permanent memories; `needDone_<id>_<day>` bloats `sideFlags` infinitely |
| **6. Collections & Discovery** | 7 finite collections, Fishing, Photos, Wilds, Stamps | `journal.ts:1504-1553`, `photography.ts` (`15`), `fishing.ts` (`5`), `exploration.ts` (`4`), `mail.ts` (`12`) | **Implemented (Partial)** | All `7` rows terminate at finite totals; photo/fish totals break if `mem_*` evicts past `96`; zero mystery chains (`D-01`..`D-06`) |
| **7. Growing Community** | 3 Shelf Projects + Sorrel Garden + Env Reactivity | `community.ts`, `communityProjects.ts`, `environment.ts`, `environmentRenderer.ts` | **Implemented & Verified** *(one-time)* | Finite permanent completions; zero recurring seasonal civic projects or multi-district expansion |
| **8. Return Experience** | Save Export/Import & Wake Toast | `storage.ts`, `PauseModal.tsx:188-254`, `narrative.ts:420` | **Implemented (Partial)** | Zero `navigator.storage.persist()`; zero absence-aware welcome-back digest (`C-05`); no PWA manifest |
| **9. Sustainable Architecture** | Pure 3-layer separation, `spatial/`, `BatchedMesh` | `src/game/spatial/`, `plazaLamps.ts`, `dialogue/index.ts`, `package.json` | **Implemented (Partial)** | Monolithic `migrations.ts` (`2,790`L), `actions.ts` (`4,973`L), `journal.ts` (`1,647`L); untyped `sideFlags`; dead deps (`F-05`); single `REGIONS` |

---

## 3. The Nine Pillars of the Lifelong World (10-Point Investigation)

Each pillar below follows a consistent 10-point evaluation: *(1) Current State, (2) Real Gaps, (3) Architectural Bottlenecks, (4) Longevity Potential, (5) Failure Risks, (6) System Interactions, (7) Data & Persistence Implications, (8) UI/UX Implications, (9) Performance & Mobile Constraints, (10) Priority Sequencing*.

### Pillar 1 — Cyclical Seasons and Living Traditions
1. **Current State:** `time.ts` defines a `40`-day cyclical calendar (`4` seasons × `10` days) and computes `year`. `seasonalRotation.ts` maps featured fish, bakery bakes, greenhouse bonus crops, forage finds, and `4` season-opener festivals (`day % 10 === 1`), surfaced via Priority-1 HUD hints (`journal.ts:1571`) and `JournalDrawer.tsx`. `SEASONAL_SLICE_TOPICS` provides `4` season-gated conversational observations.
2. **Real Gaps:** Multi-year festival replay is blocked by permanent boolean `sideFlags[fest.flagKey]`; `SEASONAL_GREETINGS` is unwired; `residents.ts` schedules have zero season conditions; Sunday Market (`GAME_DESIGN.md:211`) is nonexistent; festivals occur as a Journal button click rather than a physical plaza gathering; winter has no snowfall/ice weather.
3. **Architectural Bottlenecks:** `ScheduleSlot` and `ActivityCandidate` (`residents.ts:375-405`) lack `seasons?: SeasonType[]`; `attendFestivalAction` (`actions.ts:4925`) dedupes by `mem_festival_${fest.id}` rather than year-scoped keys; seasonal festival triggers on exact `day % 10 === 1` without a flexible window risk soft FOMO if missed.
4. **Longevity Potential:** **Very High.** Turning seasons into shifting routines, annual tradition evolution (Year 1 → Year 2 → Year 3+ memory callbacks), and a recurring Sunday Market creates natural cadence across dozens of in-game years.
5. **Failure Risks:** (a) Making Year 2+ festivals identical text copies (checklist fatigue); (b) locking festivals to a single strict calendar day so players who sleep past Day 1 feel punished ("missed Spring for 39 days" — FOMO risk).
6. **System Interactions:** Connects `time.ts` → `residents.ts` schedules → `environmentRenderer.ts` seasonal plaza dressing → `bakery.ts`/`greenhouse.ts`/`fishing.ts` seasonal pools → `dialogueEngine.ts` annual memories → `almanac[year]` chronicle.
7. **Data & Persistence:** Requires year-indexed festival attendance (`festivalAttendances: Record<SeasonId, number[]>` or `lastAttendedYear` + year-scoped memory IDs `mem_festival_${fest.id}_y${year}`), additive to `WorldState v14+` with zero loss of Year-1 `sideFlags`.
8. **UI/UX:** Replace abstract button-only festival attendance with diegetic plaza gathering presence (bunting, tables, residents gathered around Fountain/Gazebo across a cozy 2-day or flexible seasonal window) + Journal Season Almanac showing past years' celebrations.
9. **Performance & Mobile:** Reuse shared `MaterialPalette` seasonal tints and `InstancedMesh` / `BatchedMesh` props (garland, bunting, stalls swapped via visibility toggles—zero runtime mesh allocation in `tick()`).
10. **Priority Sequencing:** Stage 1 fixes Year-1 lock, connects `SEASONAL_GREETINGS`, and adds seasonal `ScheduleSlot` filters (`C-04` closure); Stage 3 delivers living plaza festivals & Sunday Market; Stage 4 delivers Year 2+ tradition evolution & winter weather.

### Pillar 2 — An Endless Creative Canvas
1. **Current State:** `decorating.ts` (`DECOR_CATALOG`, `36` items across `9` cottage/porch slots) swaps pre-authored variants inside `DecoratePanel.tsx`, dynamically updating NW corner collision (`getActiveDecorCornerObstacle`, `WORKLOG` Entry 090). Outdoor personalization is limited to `5` resident-owned garden beds (`gardens.ts`) and `3` finite plaza/orchard/pond projects (`community.ts`).
2. **Real Gaps:** Zero free-form placement (`x, z, yaw`); zero wall/tabletop curio arrangement beyond 5 keepsake shelf slots; zero player-owned outdoor garden plot (`C-06`); zero customizable neighborhood public corners (e.g., bench planters, noticeboard pinboard curation); zero multi-district destinations (`REGIONS` single zone).
3. **Architectural Bottlenecks:** `worldMap.ts` and `spatial/zones.ts` assume static compile-time obstacle arrays except for `extraBox: SpatialBox | null` (`spatial/query.ts`). True free-form placement needs an array of dynamic placed `SpatialBox` obstacles validated against doorways, NPC waypoints (`NAV_NODES`), and `PLAYER_RADIUS`/`NPC_RADIUS` corridor clearance.
4. **Longevity Potential:** **Very High.** Creative expression (seasonal cottage re-styling, garden layouts, curio/photo walls, public craft projects) sustains intrinsic play indefinitely without numerical progression.
5. **Failure Risks:** (a) Turning furniture into a money/currency shop (violates IS-NOT); (b) allowing players to wall off interiors or block NPC schedules; (c) exploding WebGL draw calls on mobile (`390×844`).
6. **System Interactions:** Links `photography.ts` (hang any album photo on cottage walls), `fishing.ts`/`gardens.ts`/`copperwheel.ts` (handcrafted keepsakes & blooms become decor pieces), `spatial/` (collision validation), and resident dialogue echoes complimenting player room changes.
7. **Data & Persistence:** Placed decor items require compact `{ itemId, zoneId, x, z, rotationIdx }` records (strictly bounded per zone, e.g., max 24 indoor / 16 yard items) validated and collision-clamped in sanitizer.
8. **UI/UX:** Mobile-first snap-grid / tap-to-place mode with rotate (`90°`/`45°`) and clear green/amber placement rings (`>= 44px` touch buttons, zero hover-only controls).
9. **Performance & Mobile:** Placed items must instantiate from shared pooled geometries/palettes or `BatchedMesh` slots, keeping scene draw calls `<= 1,350` and zero GC inside `tick()`.
10. **Priority Sequencing:** Stage 2 adds player outdoor bed (`C-06`) & photo-frame/keepsake curation; Stage 4 introduces bounded free-form cottage/yard placement via `src/game/spatial/` validation; Stage 5 unlocks new neighborhood plots/districts.

### Pillar 3 — Emergent Daily Experiences
1. **Current State:** Rich emergent foundations exist: utility-scored `simulation.ts`, `2–3` resident `activeEncounters`, directional `npcPerceptions` (`perceptions.ts`), gossip with `5` distortion flavors (`memories.ts`), `deriveEmergentSocialGroups`, `7` `emergentStories.ts` templates surfaced in Journal (`Whispers & Threads Around the Lane`), `residentNeeds.ts` daily requests, and `encounterEcho.ts` / `perceptionEcho.ts`.
2. **Real Gaps:** `SocialGroup` cliques do not generate shared emergent activities (e.g., 3 friends deciding to meet at the bakery/pond); `emergentStories` threads are read-only summaries instead of multi-day playable dialogue follow-ups; `perceptionEcho.ts` covers only `3` scenarios; NPC daily needs do not cascade into neighbor-to-neighbor help or post-gift social ripple dialogue.
3. **Architectural Bottlenecks:** Authoring one bespoke dialogue topic per pair combination (`10 × 9 = 90` pairs × seasons) does not scale manually. Missing `D-07`: **compositional encounter reflection topics** bound cleanly to `(speaker, memory.sharedTags, zone, season, distortionFlavor)` within existing zero-hyphen dialogue constraints.
4. **Longevity Potential:** **Highest compounding ROI.** Combinatorial interaction between memories, weather, seasons, perceptions, and relationships generates unique neighborhood anecdotes even in Year 4+.
5. **Failure Risks:** Generic templated "Mad Libs" prose that breaks character voice (`skills/cozy-character-dialogue/SKILL.md`), or omniscient gossip where NPCs cite events they had zero chain of witness for.
6. **System Interactions:** Connects `simulation.ts` encounters → `memories.ts` witness/rumor spread → `perceptions.ts` sentiment shift → `emergentStories.ts` active threads → `dialogueEngine.ts` compositional echoes.
7. **Data & Persistence:** Avoid bloating `WorldState` with full prose strings; store typed tags/anchors (`memoryId`, `participants`, `zoneId`, `distortionFlavor`) and derive narrative prose deterministically at read time.
8. **UI/UX:** Keep Journal `Whispers & Threads` compact (max 6 visible threads, fading gently when resolved or dormant) and avoid floating exclamation-mark quest icons above NPCs.
9. **Performance & Mobile:** All emergent evaluations run deterministically on minute/phase transitions or Journal open (`derive*` pure functions), zero per-frame simulation allocation.
10. **Priority Sequencing:** Stage 1 expands `perceptionEcho` + wires `SEASONAL_GREETINGS`; Stage 3 wires clique outings + compositional reflections (`D-07`) + playable emergent thread follow-ups; Stage 4 integrates Year 2+ life shifts.

### Pillar 4 — Residents With Long-Term Lives
1. **Current State:** `10` distinct residents (`RESIDENT_ORDER`) each carry traits, daily needs (`energy/hunger/social/fulfillment`), emotions, `6` multi-stage storylines (`storylines.ts`), and `LR-1..LR-6` invitations/teaching (`teaching.known`). `residents.ts` shifts schedules on `claraArthurReconciled` and `orchardGatheringComplete`.
2. **Real Gaps:** After finishing the `6` Year-1 storylines and `LR-1..LR-6` milestones, residents repeat identical routines across Years 2–10. Missing: seasonal clothing accents, evolving personal pursuits (Pip publishing seasonal zine editions, Arthur restoring community instruments, Mina cultivating heirloom varieties, Sora & Toby LR invitation parity), and multi-year NPC↔NPC relationship chapter shifts.
3. **Architectural Bottlenecks:** `residents.ts` couples static biography data (`RESIDENTS`) directly with `ScheduleSlot` arrays (`4` slots/resident), making multi-season or multi-year routine shifts verbose if hand-duplicated per resident × season × year.
4. **Longevity Potential:** **High.** Watching neighbors pursue gentle next chapters across years makes the cast feel alive rather than frozen after Day 30.
5. **Failure Risks:** Over-simulating chaotic drift (friends permanently turning hostile without player agency or residents disappearing permanently), or creating unwieldy combinatorial schedule bugs (`engine.test.ts` walkability guards must pass for every variant).
6. **System Interactions:** Feeds off `almanac` year milestones, `teaching.known` player mastery, `npcRelations` / `npcPerceptions`, and seasonal festivals.
7. **Data & Persistence:** Compact per-resident `lifeChapters` / `pursuitStage` records (e.g., `zineIssueCount`, `seasonalProjectPhase`) rather than dozens of scattered `sideFlags`.
8. **UI/UX:** Subtle visual cues on `CharacterRig` (seasonal scarf/hat color variants, carrying seasonal props) + `Pocket Journal -> People` tab showing residents' current season pursuit rather than static blurbs.
9. **Performance & Mobile:** Seasonal outfit swaps must reuse existing `CharacterRig` mesh slots & palette materials (`0` extra draw calls).
10. **Priority Sequencing:** Stage 1 completes seasonal schedules (`C-04`) + Sora/Toby LR parity; Stage 3 introduces `C-03` expressive hobby continuations; Stage 4 ships multi-year pursuit chapters & seasonal appearance variants.

### Pillar 5 — Permanent World History & Memories
1. **Current State:** `world.memories` (Journal), `world.npcMemories` (NPC firsthand/gossip), `world.worldEvents`, `npcActivityHistory`, `storylines`, and `sideFlags`.
2. **Real Gaps & Verified Bugs:**
   - `JOURNAL_MEMORY_CAP = 96` (`migrations.ts:162, 452-454`) evicts **oldest** memories when prepended memories exceed `96`, silently deleting arrival memories, home mementos (`cottageInterior.ts`), and `deriveCollections()` photograph/fish progress (`journal.ts:1505-1522`).
   - `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` (`memories.ts:34, 415-430`) evicts oldest permanent NPC memories past `6`.
   - `MAX_WORLD_EVENTS = 40` and `MAX_ACTIVITY_HISTORY_PER_RESIDENT = 8` drop history with zero annual rollover summary.
   - `needDone_<residentId>_<day>` (`residentNeeds.ts:215, 248`) accumulates unbounded stale keys in `sideFlags` forever.
3. **Architectural Bottlenecks:** Single flat `world.memories` array mixes permanent once-in-a-save milestones (`mem_arrival`, `mem_story_*`, `mem_photo_first_*`, `mem_fish_first_*`) with repeatable everyday slices (`tea_table`, `daily_bake`, `gift`).
4. **Longevity Potential:** **Foundational.** Without fixing long-term memory, Year 2+ saves literally degrade and lose Year 1 history.
5. **Failure Risks:** Unbounded JSON growth blowing `localStorage` `~5 MB` quota on mobile browsers (`save_integrity.test.ts` explicitly enforces bounded memory!).
6. **System Interactions:** Every system (`actions.ts`, `photography.ts`, `fishing.ts`, `exploration.ts`, `community.ts`, `journal.ts`, `cottageInterior.ts`, `memories.ts`) writes or reads memories.
7. **Data & Persistence:** **Tiered Memory & Chronicle Architecture (`WorldState v14` proposed):**
   - **Canonical Collection Flags / Sets:** Stop deriving `Photographs` and `Fish Species` solely from `world.memories` (`journal.ts:1505-1522`). Store compact deduplicated discovery registries (`discoveredPhotoIds`, `caughtFishIds`, or structured sets) immune to journal trimming.
   - **Chronicle Milestone Shelf (`pinned` / `chronicleMemories`):** Dedicated bounded shelf (`max ~200–256` lightweight entries) for landmarks, storylines, annual festivals, and first-times — **never** evicted by everyday teas/bakes.
   - **Rolling Everyday Journal (`world.memories`):** Keeps `96` recent everyday moments safely sliding without touching milestones.
   - **Yearly Almanac Digest (`almanac: Record<number, YearAlmanacSummary>`):** Rolls each completed `40`-day year into ~1 KB summary (`year`, `festivalsAttended`, `dominantHighlights`, `favoriteNeighbors`, `projectsCompleted`).
   - **NPC Biographical Digest (`npcBiographies`):** When `npcMemories` evicts a `permanent` or `high-importance` memory beyond buffer (`14`), compress its essence (`sharedCount`, `favoriteGiftCount`, `keyTags`, `milestoneDay`) into a permanent lightweight per-NPC biography record (`F-07`).
   - **Daily Hygiene:** Prune `needDone_*_<oldDay>` (and migrate daily needs into `needsFulfilledToday: { day, residentIds }`) so `sideFlags` stays O(1) bounded over 10,000+ days.
8. **UI/UX:** `Pocket Journal -> Memories` splits cleanly into **Milestones & Years** (Almanac + Landmark Timeline) and **Recent Days** (Everyday Moments).
9. **Performance & Mobile:** Keeps total `localStorage` JSON payload well under `250 KB` even at **Year 20 (800+ days)**!
10. **Priority Sequencing:** **Stage 2 (Highest Structural Priority after Stage 1 quick wins)** — must land BEFORE heavy multi-year festivals, collections, or District 2 add hundreds of memories.

### Pillar 6 — Evolving Collections & Endless Discovery
1. **Current State:** `deriveCollections` (`journal.ts:1504-1553`) displays `7` rows (`15` Photos, `5` Fish, `4` Wild Hollows, Recipes, Knowledge, Keepsakes, `12` Postage Stamps). All `7` are finite Year-1 lists.
2. **Real Gaps:** Zero progression past `100%`; `Photographs` and `Fish Species` rely precariously on `world.memories` (`96`-cap bug); zero seasonal fish/forage/photo variants (`C-04` partial); zero curated hidden discovery registry (`D-01`..`D-06`); zero creative/open-ended portfolio (framing favorite seasonal photos rather than 1-per-subject checklist).
3. **Architectural Bottlenecks:** `PHOTO_SUBJECTS` (`photography.ts`) and `EXPLORATION_DISCOVERIES` (`exploration.ts`) are rigid flat arrays without seasonal tags, condition DSL reuse, or multi-step observational clues.
4. **Longevity Potential:** **High.** Shifting from a finite checklist (`15/15 done`) to a living **Field & Curiosity Almanac** (seasonal sightings, rare weather phenomena, resident studio keepsakes, hidden neighborhood lore fragments) invites unhurried exploration for years.
5. **Failure Risks:** Turning collections into completionist anxiety (`"23/200 unfound"` red badges or timed exclusives). **Rule:** Unknown entries stay delightfully uncounted/hinted gently via gossip or environmental clues, never mocked as missing percentages.
6. **System Interactions:** Links `exploration.ts` + `photography.ts` + `fishing.ts` + `mail.ts` + `dialogueEngine.ts` condition DSL (`D-01`) + Cottage wall/album curation.
7. **Data & Persistence:** Decouple `discoveredIds` from `world.memories`; store compact IDs + optional seasonal bitmasks (`seenSeasonsMask`) for lightweight seasonal variant tracking.
8. **UI/UX:** Journal `Discoveries` organized as a calm **Field Notebook** with seasonal tabs / discovered curiosities and zero red notification dots.
9. **Performance & Mobile:** Minimal — `derive*` projections plus optional reusable photo-snapshot thumbnail metadata (no raw canvas bitmaps saved in `localStorage`!).
10. **Priority Sequencing:** Stage 1 decouples photo/fish collection truth & expands seasonal pools (`C-04`); Stage 3 implements consolidated `DiscoveryDefinition` (`D-01`) + tiny/environmental mysteries (`D-06`) + creative album curation.

### Pillar 7 — Growing Community & Living World Changes
1. **Current State:** `3` `COMMUNITY_SHELF_PROJECTS` (`community.ts`, visibly rendering Plaza Garland, Orchard Lanterns, Mirror Pond Mosaic), `1` multi-stage `sorrel_garden` (`communityProjects.ts`), `5` resident garden beds (`gardens.ts`), and `npcCommunityDayTick` (NPCs contribute passively each day).
2. **Real Gaps:** Community projects permanently end after the initial 4 endeavors; zero recurring seasonal neighborhood preparations (Spring Greenhouse Refresh, Summer Pier Lanterns, Autumn Cider Pressing, Winter Hearth Sharing); zero collaborative "Neighborhood Day" where player + NPCs work side-by-side in the 3D plaza; zero second district (`REGIONS` single zone).
3. **Architectural Bottlenecks:** Two separate project registries exist (`COMMUNITY_SHELF_PROJECTS` vs `COMMUNITY_STAGE_PROJECTS`) with separate schemas (`communityProjects` in v12 vs `sideFlags`). `worldMap.ts` hardcodes single-region coordinates (`[-25..25, -23..23]`).
4. **Longevity Potential:** **High.** Shared seasonal preparations give resources (foraged flowers, baked loaves, fish, woodshop parts) joyful civic purpose without introducing currency or shop-tycoon timers.
5. **Failure Risks:** Making seasonal community goals punitive if the player doesn't contribute (`"The festival failed because you didn't deliver 20 loaves"` — strictly forbidden!). Neighbors contribute steadily on their own (`npcCommunityDayTick`), while player gifts enrich/celebrate the outcome (`0` failure state).
6. **System Interactions:** Absorbs surplus seasonal forage/crops/bakes from Pillars 1 & 6, triggers `environmentRenderer.ts` plaza seasonal rigs, writes shared witness memories to Pillar 3/5.
7. **Data & Persistence:** Add seasonal community preparation state that cleanly resets/archives per season cycle into the Yearly Almanac (`almanac[year].communityMoments`) while permanent neighborhood landmarks remain forever.
8. **UI/UX:** Noticeboard acts as the single cozy hub for active neighborhood preparations and Sunday/Seasonal gatherings.
9. **Performance & Mobile:** Seasonal public props swap visibility inside `EnvironmentVisualController` using prebuilt pooled/batched meshes (`0` per-frame allocation).
10. **Priority Sequencing:** Stage 3 introduces recurring seasonal community traditions (zero-failure collaborative prep); Stage 5 unlocks `REGIONS` District 2 civic ecosystem after mobile/pipeline gates pass.

### Pillar 8 — A Meaningful Return Experience
1. **Current State:** JSON Save Export/Import exists in `PauseModal.tsx:188-254` + `storage.ts`. `buildMorningWakeLine` (`narrative.ts:420`) emits a 1-line toast after sleeping on the porch.
2. **Real Gaps:** Zero `navigator.storage.persist()` durability request; zero welcome-back digest (`C-05`) on app startup/resume after a real-world break or multi-day absence; zero human-friendly save health/backup reminder (e.g., after completing a season/year, gently offering "Save a Keepsake Backup" without nagging).
3. **Architectural Bottlenecks:** `WorldState` currently stores simulation `day` and `minuteOfDay`, without a non-gameplay `meta.lastSessionAtMs` or `lastSeenDay` snapshot marker for distinguishing "reloaded 30 seconds ago" vs "returning after weeks away" — and must keep simulation `tick()` 100% `Date.now()`-free!
4. **Longevity Potential:** **Critical for months/years retention.** Most players bounce off single-player life sims after a 3-week real-world break because they forget what was happening and feel disconnected ("Where was I?"). A warm 3-bullet "Since You Were Away / On Your Desk" letter solves return friction completely.
5. **Failure Risks:** **Pillar 6 danger zone:** NEVER deduct affinity, wither crops, scold the player (`"Clara missed you and got upset"`), or lock rewards behind consecutive-day logins.
6. **System Interactions:** Reads active storylines, upcoming/live invitations, active seasonal festival/market, NPC recent encounters/perceptions, and postal desk stamps (`mail.ts`).
7. **Data & Persistence:** Store optional `lastSavedRealMs` purely inside `storage.ts` envelope / HUD-only metadata (strictly excluded from deterministic simulation replay & `longrun_stress.ts` determinism checks!). Call `navigator.storage.persist()` quietly on first user interaction/save.
8. **UI/UX:** Show a gentle, dismissible **Welcome Back Postcard** inside the courtyard/title-resume transition (max `3` warm observations + current season/day context + `[Step Outside]`), never blocking quick play or `?autostart=1` tests.
9. **Performance & Mobile:** Zero runtime overhead; pure read-only derivation once at session boot.
10. **Priority Sequencing:** **Stage 2 (together with Memory durability)** — `navigator.storage.persist()` (`F-08`) + zero-guilt welcome-back digest (`C-05`).

### Pillar 9 — Sustainable Long-Term Architecture & Modest Content Expansion
1. **Current State:** Clean 3-layer boundary (`src/game` / `src/scene` / `src/components`), 100% procedural WebGL (`BatchedMesh`, `InstancedMesh`, zero-GC `tick()`, `isSoftwareGl` fallback), procedural Web Audio (`audio.ts`), `src/game/spatial/` consolidation Phases 0–3 (`WORKLOG` Entry 084), append-only `scripts/dialogue-topics-golden.json`, `scripts/check_layer_boundaries.ts`, `scripts/longrun_stress.ts`.
2. **Real Gaps:**
   - Monolithic source files slowing maintenance: `migrations.ts` (`2,790`L), `actions.ts` (`4,973`L), `journal.ts` (`1,647`L).
   - Overloaded `sideFlags: Record<string, boolean>` (`X-03` typed union needed).
   - No automated cross-reference content validator (`X-01`) checking orphaned item IDs, dialogue conditions, resident schedule spots, or festival flags.
   - Residual dead dependencies (`@google/genai`, `express`, `dotenv`, `motion` in `package.json`, `F-05`) and disabled global strict TypeScript (`F-03`).
   - Single-entry `REGIONS` (`worldMap.ts:60`), lacking zone-scoped loaders/state partitions for multi-district growth (`X-05`, `ST-4`).
3. **Architectural Bottlenecks:** Putting new districts or 100+ new topics into `migrations.ts` + flat `sideFlags` + single-scene `NeighborhoodCanvas.tsx` will degrade mobile load time, exceed WebGL draw budgets (`1,297` calls already!), and invite regression bugs.
4. **Longevity Potential:** **Enables sustainable Year 2–5 content packs** for a tiny team without rewriting the engine.
5. **Failure Risks:** Premature over-engineering (e.g., installing JoltPhysics, rewriting Three.js into another engine, or adding AI-generated dialogue pipelines — all explicitly rejected in `MASTER-ROADMAP.md` §7/§8).
6. **System Interactions:** Touches every layer via `scripts/check_layer_boundaries.ts`, `spatial/`, `dialogue/index.ts`, `migrations/`, and `NeighborhoodCanvas.tsx`.
7. **Data & Persistence:** Split `migrations.ts` per version (`v1..v13` frozen + `v14+` modular files) behind `save-integrity.test.ts` & `migrations-guard.test.ts`; replace arbitrary string keys in `sideFlags` with typed unions + structured sub-states.
8. **UI/UX:** Code-split heavy optional panels (`DecoratePanel`, `PhotoPanel`, `JournalDrawer`) + fast mobile boot loading indicator (`X-04`).
9. **Performance & Mobile:** Enforce **Hard Mobile WebGL Budget** (`<= 1,350` draw calls, `< 400k` triangles, `<= 40` textures, `0` per-frame heap allocations, `BatchedMesh`/`InstancedMesh` sharing, active-district scene mounting so District 2 never doubles District 1's active GPU cost).
10. **Priority Sequencing:** Stage 1 cleans dead deps & starts `X-01` check rules; Stage 2 hardens `WorldState v14` + splits `migrations.ts` (`X-02`); Stage 5 executes `X-03`, `X-04`, `X-05` Region Architecture BEFORE any District 2 content (`X-08`).

---

## 4. Eight Non-Negotiable Design Principles (A–H)

Every future proposal, feature, dialogue pack, UI panel, and district addition **must pass all eight gates**:

- **Principle A — Zero Mandatory End State:** No feature may create a "game beaten / nothing left to do" cliff. Completed storylines, projects, and albums transition into ongoing life, annual traditions, or creative curation rather than closing systems down.
- **Principle B — Zero Punitive Decay & Zero Guilt (Pillar 6):** Leaving for days, weeks, or months in real life (or sleeping through an in-game season) **never** lowers affinity, kills crops, degrades gardens, triggers scolding dialogue, or locks rewards permanently.
- **Principle C — Zero Currencies, Economies, or Artificial Timers:** No coins, gold, shop counters, stamina bars, real-world countdown clocks (`Date.now()`-gated progression), or artificial inventory bottlenecks designed to force waiting.
- **Principle D — Earned & Witnessed World Memory:** Events matter because neighbors remember them, mention them accurately (or with believable cozy gossip distortion), and physical spaces carry them forward—never because a hidden XP bar ticked up.
- **Principle E — Bounded Compositional Authored Craft Over Slop:** Prefer curated registries, typed condition predicates, and compositional authored fragments reflecting true character voice (`skills/cozy-character-dialogue/SKILL.md`, zero-hyphen standard) over generic procedural soup or LLM-generated text.
- **Principle F — Fair, Rediscoverable Permanence ("Everything Returns"):** Seasonal festivals, rare weather moments, and special discoveries must remain accessible via flexible windows, annual return, or alternate knowledge/gossip pathways—never one-shot missable FOMO.
- **Principle G — Depth Before Size:** Activate, deepen, connect, and fix existing systems (`willow_square`, the `10` residents, seasons, memories, spatial layer) before multiplying map footprint or NPC headcount.
- **Principle H — Mobile-First Diorama & Performance Integrity:** Every visual, UI, and district addition preserves **PREMIUM HANDCRAFTED STORYBOOK DIORAMA** craft (`docs/art-direction/VISUAL_IDENTITY.md`), `>= 44px` touch targets, zero `backdrop-filter` over WebGL, `isSoftwareGl` parity, zero-GC `tick()`, and mobile draw-call/save-size budgets.

---

## 5. Deep Dive Architectures for Long-Term Systems

### 5.1 Gameplay Implications Across Years 1–5+
- **Year 1 (Arrival & Belonging):** Learn the lane, restore the Bell, unlock interiors (`Bakery`, `Book Nook`, `Copperwheel`, `Greenhouse`), complete founding community shelves, attend first seasonal festivals, learn resident rhythms.
- **Year 2 (Deepening Rhythms & Recognition):** Multi-year festivals remember Year 1; seasonal schedules shift where residents gather; `Sunday Market` opens regular social trading/sharing (story- and craft-based, zero currency); Year 2+ pursuit chapters and Sora/Toby deep invitations unfold; emergent cliques spark small group gatherings.
- **Year 3–5+ (Steward of a Living Place):** Yearly Almanac records recurring milestones (`"4th Autumn Harvest"`, `almanac[year]`); cottage & yard reflect years of curated photos, seasonal blooms, and handcrafted keepsakes; connected District 2 (`X-05` gated) introduces a complementary ecosystem bridged naturally by characters and stories rather than unlock gates.

### 5.2 Resident Long-Term Development (Without Over-Simulation)
Rather than building an unpredictable emergent personality-drift engine that breaks authored character integrity:
1. **Seasonal Routine Layers:** Extend `ScheduleSlot` / `ActivityCandidate` (`residents.ts`) with optional `seasons?: SeasonType[]` and `minYear?: number` so each resident naturally moves outdoors in summer, shelters at Bakery/Book Nook/Copperwheel in winter, and participates in seasonal chores.
2. **Seasonal Wardrobe Variants:** Subtle `CharacterRig` palette/accessory toggles (autumn wool scarf, winter knit cap, spring apron) backed by cached `MaterialPalette` colors (`0` extra draw calls).
3. **Structured Life-Chapter Milestones:** Compact per-resident `pursuitStage` state (e.g., Pip's annual zine editions, Arthur's seasonal bench projects, Mina's seasonal cross-pollinations, Barnaby's plaza upkeep) advancing peacefully alongside player witnessing and community seasons—zero aging-out or departure trauma.

### 5.3 World-History & Tiered Memory Architecture (`WorldState v14` Proposal)

To cure the verified **`JOURNAL_MEMORY_CAP = 96`** oldest-eviction defect, **`MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6`** loss, and **`needDone_*` `sideFlags` bloat**, `WorldState v14` (to be specified via an 11-field proposal + `migrations-guard.test.ts` before coding) separates persistent history into **four clean tiers**:

| Tier | State Container | Capacity / Retention Policy | Purpose |
|---|---|---|---|
| **Tier 1: Canonical Discovery Sets** | `collections` / normalized ID sets (`photos`, `fish`, `stamps`, `recipes`, `hollows`) | **Permanent, deduped ID lists** (never shares sliding memory slots) | Fixes `deriveCollections` & home memento loss when >96 memories exist |
| **Tier 2: Milestone Chronicle & Annual Almanac** | `chronicleMemories` (capped cleanly e.g. `256` oldest-protected / grouped) + `almanac[year]` | **Protected from everyday churn;** yearly rollup compacts `40`-day summaries into `<1 KB/year` | Preserves arrival, storylines, Year 1..10 festivals, & community history forever |
| **Tier 3: Rolling Everyday Journal** | `world.memories` (cap `96`) + `worldEvents` (cap `40`) | **Sliding recent buffer** of everyday walks, teas, gifts, & encounters | Keeps recent days vivid while keeping JSON size `O(1)` bounded |
| **Tier 4: NPC Biographical Summary + Recent Buffer** | `npcMemories` (14 recent) + `npcBiographies[residentId]` | When permanent/high-importance NPC memories age out of the 14-slot buffer, counters & key tags merge into `npcBiographies` | Residents remember multi-year bond & shared themes without unbounded array growth |

*Daily Flag Hygiene:* Migrate daily `needDone_<id>_<day>` flags into a single day-keyed record (`dailyNeeds: { day: number; fulfilledIds: ResidentId[] }`) pruned automatically inside `advanceToNextDay`, keeping `sideFlags` finite and type-safe (`X-03`).

### 5.4 Seasonal & Tradition Design (Zero-FOMO Return Semantics)
- **Flexible Festival Windows:** Instead of expiring permanently after midnight of Day 1 of a season, each seasonal celebration spans a cozy **Seasonal Gathering Window** (e.g., Days `1–3` or weekend-equivalent window in each `10`-day season, with gentle plaza preparation visual cues on the eve and gathering presence during the window). Missing the window leaves zero penalty; the season returns in `~37` in-game days, and residents warmly fill you in (`"Next spring we'll string the extra paper lanterns earlier"`).
- **Year-Aware Celebrations:** Track `festivalHistory[festivalId]: number[]` (years attended). Year 1 introduces the tradition; Year 2+ unlocks neighbor reflections referencing prior years and evolving plaza keepsakes/lantern arrangements.
- **Sunday Market (Day `7` / Weekly Cozy Cadence):** On Day `7` (and/or Day `10` / `7` of a 10-day season—cadence finalized in Stage 3 design spec), residents set up low-key neighborhood tables in Willow Square to **swap stories, seasonal cuttings, baked treats, zine issues, and keepsake patterns**—strictly currency-free, zero timers, zero pressure.

### 5.5 Emergent Storytelling & Compositional Reflections
- **Phase A (Content & Triggers):** Connect `SEASONAL_GREETINGS`, expand `perceptionEcho.ts` beyond 3 topics, and let `deriveEmergentSocialGroups` bias 3-person cozy gatherings at Tea Cart, Bakery, or Pond.
- **Phase B (`D-07` Compositional Reflections):** Build a bounded compositional topic matcher inside `dialogueEngine.ts` pairing `(residentVoice, memory.sharedTags, season, zone, distortionFlavor)` using zero-hyphen curated templates so secondhand rumors and witnessed moments produce hundreds of natural, character-accurate remarks without writing 500 static files.
- **Phase C (Actionable Emergent Threads):** Allow selected `emergentStories.ts` threads to unlock 1–2 lightweight conversational follow-ups with the involved neighbors (clearing gracefully without penalty once discussed or after season turn).

### 5.6 Collections & Field-Notebook Philosophy
Replace checklist completionism with a **Field & Curiosity Notebook**:
- Fix `deriveCollections` immediately in Stage 2 so `Photographs` and `Fish Species` never regress past `96` memories.
- Add **Seasonal Variants & Sightings** (e.g., photographing Mirror Pond under mist vs winter dusk; catching seasonal featured fish; collecting seasonal botanical pressings / Sunday Market zine stamps).
- Introduce **`DiscoveryDefinition` (`D-01`)** unifying wild exploration, subtle environmental curiosities, and 3-scale observational mysteries (tiny object clues, environmental changes, neighborhood history) gated by curiosity & knowledge rather than luck.
- Turn collected photos & keepsakes into **displayable home & porch artifacts** (cottage photo wall / curio frames).

### 5.7 Community Evolution & Shared Projects
- Unify naming/UX expectations between `COMMUNITY_SHELF_PROJECTS` and `COMMUNITY_STAGE_PROJECTS` (`sorrel_garden`).
- Add **Recurring Seasonal Civic Preparations** (4 gentle seasonal community tables/installations per year) driven by neighborhood participation (`npcCommunityDayTick` always advances steadily; player gifts add personal signature details and shared celebration memories).
- Gate **Connected District Expansion (`ST-4` / `X-05`)** behind `REGIONS` architecture + mobile profiling so new areas expand the civic ecosystem naturally (e.g., shared ferry/lane link from Wild Hollows or West Brook) without stranding Willow Square.

### 5.8 Return Experience & Save Portability
- **Storage Durability (`F-08`):** Invoke `navigator.storage.persist()` quietly alongside first auto-save/export, surface non-intrusive backup guidance in `PauseModal.tsx`, and maintain deterministic JSON Export/Import fidelity across `WorldState v13 -> v14+`.
- **Zero-Guilt Welcome-Back Digest (`C-05`):** When resuming a save after a noticeable in-game gap or real-world session gap (`lastSessionSavedAt` stored strictly in storage envelope outside simulation determinism), present a single warm **Welcome Home Card**:
  1. Season, Year, and Weather orientation (`"Welcome back to Autumn, Year 2 — light rain over Willow Square"`).
  2. `2–3` positive/neutral neighborhood highlights derived from `npcMemories` / `worldEvents` / `almanac` (`"Clara tested rosemary scones at Hearth & Crumb"`, `"Arthur and Barnaby spent a quiet afternoon at the footbridge"`).
  3. Gentle open doors (`"The Spring Blossom lanterns are out today whenever you'd like to wander down"`). Zero missing-streak warnings, zero lost progress.

### 5.9 Technical & Sustainable Content Architecture
- **Modularize Overgrown Files (`X-02`):** Split `migrations.ts` (`2,790`L) into `src/game/migrations/v1_to_v13.ts` (frozen legacy chain protected by `migrations-guard.test.ts`) + per-version `v14.ts`, `v15.ts` modules. Gradually partition `actions.ts` (`4,973`L) by domain (`homeActions`, `socialActions`, `gardenActions`, `festivalActions`).
- **Typed `sideFlags` & Content Validator (`X-01`, `X-03`):** Convert untyped `sideFlags` strings into a discriminated union / typed registry keys with a build/test script validating every topic ID, item ID, resident ID, schedule spot walkability, seasonal reference, and festival flag cross-reference.
- **Dependency & Type Safety Hygiene (`F-05`, `F-03`):** Remove dead runtime dependencies (`@google/genai`, `express`, `dotenv`, `motion` — verify no server/tooling breakage) and enable strict TS (`strictNullChecks` / `strict`) incrementally per module directory.
- **Region & Mobile Rendering Budgets (`X-04`, `X-05`):** Code-split optional panels; partition `worldMap.ts` / `spatial/` / `NeighborhoodCanvas` scene roots by `RegionId` so only the active district's meshes/lights/NPC rigs populate GPU draw calls (`<= 1,350` calls, `< 400k` tris on `390×844` mobile, `isSoftwareGl` parity guaranteed).

---

## 6. Prohibited Mechanics & Anti-Patterns

To prevent drift toward Clash of Clans / eFootball / live-service traps, the following mechanics are **permanently banned**:
1. **Currencies, Coins, Gems, or Shop Prices:** Never introduce money, trading profit margins, pricing tables, or paid/virtual wallets.
2. **Real-World Waiting Timers & Energy Bars:** Zero `Date.now()` cooldowns on crops, crafts, building, energy stamina, or stamina refills.
3. **Login Streaks & Punitive Return Mechanics:** Never reward consecutive real-world days, never decay relationships/gardens over real-world absence, and never show "Days missed" counters.
4. **FOMO Expiry Windows:** Never delete seasonal recipes, collectibles, or stories forever because a player missed a specific day.
5. **Quest Checklists & Floating Objective Markers:** No `"! / ?"` overhead icons, no XP bars, no `"Collect 20/20 to unlock District 2"` gates.
6. **NPC Personality Drift Into Hostility:** Friction and misunderstandings must feel cozy, grounded, and resolvable—never permanent toxic alienation.
7. **LLM / Runtime Procedural Text Generation:** Zero runtime AI dialogue calls or generic infinite procedural quests; preserve human-authored, zero-hyphen character voice.
8. **Physics Engine Overreach or Visual Style Drift:** Do not adopt heavyweight WASM physics engines (`2026-11-30-joltphysics-integration-audit.md`) or violate **PREMIUM HANDCRAFTED STORYBOOK DIORAMA** (`VISUAL_IDENTITY.md`).

---

## 7. Unified 5-Stage Priority Development Plan

This 5-stage sequence **reconciles** `docs/MASTER-ROADMAP.md` §8 (Steps 3–7) and §12 (`ST-0..ST-6`) into one coherent, dependency-ordered roadmap anchored in live repo state (`Step 1` Trusted Trunk and `Step 2` Baseline Alignment already complete; `Step 3` `C-01`/`C-02`/`C-03 lite`/initial `C-04` landed).

### Stage Overview & Mapping

| Lifelong Stage | Focus & Consolidated Scope | Maps To (Roadmap §8 / §12) | Entry Prerequisites | Target Schema |
|---|---|---|---|---|
| **Stage 1: Seasonal Rhythm & World Integrity Repair** | Fix Year-1 festival lock & `SEASONAL_GREETINGS`; add seasonal `ScheduleSlot` filters (`C-04` completion); add Sora/Toby LR host parity; prune dead deps (`F-05`) | Closes remaining **STEP 3** (`C-04`, `C-03` expressive polish) + early `ST-2`/`ST-3` | Live `v13` baseline (1,393 tests green) | `v13` (or `v14` with Stage 2) |
| **Stage 2: Memory That Lasts & Welcome Portability** | Tiered Chronicle/Almanac (`F-06`), canonical photo/fish collection tracking fix, NPC biographical compaction (`F-07`), `dailyNeeds` cleanup, `navigator.storage.persist()` (`F-08`), zero-guilt welcome-back digest (`C-05`), split `migrations.ts` (`X-02`) | **STEP 4** + **STEP 5** + `X-02` | `migrations-guard.test.ts` + 11-field `v14` proposal | **`WorldState v14`** |
| **Stage 3: Living Traditions, Emergent Depth & Discovery** | Multi-year flexible festivals + Sunday Market; recurring seasonal civic preparations; clique outings & `D-07` compositional reflections; consolidated `DiscoveryDefinition` (`D-01`..`D-06`) + player garden bed (`C-06`) + resident letters (`C-07`) | **ST-1** / **ST-3** foundations + remaining **Stage 2/3/5** cozy loops | Stage 1 + Stage 2 (`v14` durable chronicle & Almanac) | `v14` / `v15` |
| **Stage 4: Long-Term Resident Lives & Creative Canvas** | Multi-year resident life chapters & seasonal wardrobe variants; free-form cottage/yard decor & photo-wall display via `src/game/spatial/` dynamic boxes; winter snow weather & year-2+ tradition callbacks | **Stage 4/5** personal expression + `ST-6` authoring depth | Stage 2 (`v14`) + Stage 3 traditions + spatial safety tests | `v15` / `v16` |
| **Stage 5: Sustainable Pipeline & Multi-District `REGIONS`** | Cross-ref content validator (`X-01`), typed `sideFlags` (`X-03`), strict TS (`F-03`), bundle/mobile boot split (`X-04`), Region-scoped architecture (`X-05`/`ST-4`, relocate Wild Hollows first with 0 new content), then gated District 2 (`X-08`/`ST-5`) | **STEP 6** + **STEP 7** + **ST-4** / **ST-5** | Stages 1–3 proven + mobile hardware profiling (`<= 1,350` draw calls) | `v16+` (region-partitioned) |

### Stage-by-Stage Engineering Specifications

#### Stage 1 — Seasonal Rhythm & World Integrity Repair
- **Objectives:** Close remaining gaps in **STEP 3 (Depth Before Size)**: make seasons change where NPCs go (`residents.ts`), make festivals replayable across Year 2+ without Year-1 boolean traps, wire unused `SEASONAL_GREETINGS`, and finish LR host parity (Sora & Toby) + expressive `C-03` mastery actions.
- **Dependencies:** None (builds directly atop `v13` verified trunk).
- **Risks & Mitigations:** *Risk:* Adding `seasons` to `ScheduleSlot` could leave a resident without a valid slot or colliding with obstacles. *Mitigation:* Expand `residents.test.ts` exhaustive matrix to assert every resident × 4 phases × 4 seasons × 4 weathers resolves a walkable position.
- **Expected Player Benefit:** Every season feels observably distinct in the plaza, neighbors use seasonal greetings naturally, and players entering Year 2+ aren't locked out of seasonal festivals.
- **Tests & Definition of Done:** Multi-year festival test (Year 1 → Day 41 Year 2 replayable), 10×4×4×4 schedule walkability test, golden dialogue snapshot + zero-hyphen verification, `npm test`, `tsc --noEmit`, `vite build`, desktop + mobile Chromium check.

#### Stage 2 — Memory That Lasts & Welcome Portability (`WorldState v14`)
- **Objectives:** Eliminate multi-year amnesia and silent collection regression (`journal.ts:1505-1522`), protect `WorldState` durability, deliver the warm welcome-back digest (`C-05`), and split monolithic `migrations.ts` (`X-02`).
- **Dependencies:** Stage 1 recommended first (can run in parallel for disjoint subsystems under separate owners per `MASTER-ROADMAP.md` §8).
- **Risks & Mitigations:** *Risk:* Save corruption migrating `v13 -> v14` or exceeding mobile `localStorage` limits over 20 years. *Mitigation:* Guard-test-first sequential `v13 -> v14` migrator, round-trip `save-integrity.test.ts` proving 1,000-day saves keep JSON `< 250 KB`, backfill `collections` from `world.memories` during `v13 -> v14` migration so existing Year-1 saves lose nothing!
- **Expected Player Benefit:** Players keep arrival memories, photo/fish progress, and annual highlights across 10+ years, survive browser eviction (`navigator.storage.persist()`), and receive a warm, guilt-free orientation postcard when returning after time away.
- **Tests & Definition of Done:** `1,000`-day simulation stress test verifying `mem_arrival` survival, zero `sideFlags` daily bloat, deterministic replay invariance (`lastSavedRealMs` isolated from sim), and `v13 -> v14` migration tests passing.

#### Stage 3 — Living Traditions, Emergent Depth & Discovery
- **Objectives:** Transform festivals into physical multi-day plaza gatherings; launch the currency-free **Sunday Market**; add recurring seasonal community preparations; ship `D-07` compositional encounter reflections + clique outings; consolidate `DiscoveryDefinition` (`D-01`..`D-06`), player outdoor bed (`C-06`), and resident letters (`C-07`).
- **Dependencies:** **Requires Stage 1** (seasonal schedules/multi-year festival fix) and **Stage 2** (`v14` Almanac & NPC biographical compaction so emergent echoes & annual traditions persist).
- **Risks & Mitigations:** *Risk:* Sunday Market or seasonal projects feeling like weekly chores/FOMO, or compositional text breaking resident tone. *Mitigation:* Zero-failure collaborative progress (`npcCommunityDayTick` carries forward cleanly), flexible multi-day festival windows, and strict zero-hyphen/voice-swap tests across generated reflections.
- **Expected Player Benefit:** Weeks and years acquire real social rhythm; neighbors form visible cliques and talk organically about past moments; curious players uncover observational mysteries across Willow Square and Wild Hollows.
- **Tests & Definition of Done:** Deterministic compositional echo golden tests, FOMO/failure-absence audit tests, market schedule walkability tests, mobile `390×844` drawer/plaza visual capture.

#### Stage 4 — Long-Term Resident Lives & Creative Canvas
- **Objectives:** Introduce Year 2+ resident life-chapter developments & zero-draw-call seasonal outfit accents; unlock bounded free-form cottage/yard decor & album photo-wall framing routed through `src/game/spatial/` obstacle validation; add winter snowfall/frost atmosphere and multi-year festival callbacks.
- **Dependencies:** **Requires Stage 2 (`v14`)** and **Stage 3** (`DiscoveryDefinition` & Almanac years).
- **Risks & Mitigations:** *Risk:* Free-form decor blocking doorways/NPCs or blowing mobile draw calls. *Mitigation:* Pre-placement `spatial/query.ts` clearance validator guaranteeing valid pathing from entrance to bed/hearth/NPC anchors + shared `BatchedMesh`/palette instancing (`<= 1,350` draw calls).
- **Expected Player Benefit:** Homes and yards become deeply personal creative reflections of a multi-year life, while neighbors visually and personally evolve with the seasons.
- **Tests & Definition of Done:** Spatial path-preservation property tests across arbitrary decor placements, seasonal outfit visual regression screenshots, mobile FPS/draw-call probe (`?perf=1`).

#### Stage 5 — Sustainable Pipeline & Multi-District `REGIONS` Expansion
- **Objectives:** Lock in long-term scalability via `X-01` content cross-ref validator, `X-03` typed `sideFlags`, `F-03` strict TS completion, `X-04` mobile code-splitting, and **`X-05` Region Architecture** (relocating `Wild Hollows` / `willow_square` into region-scoped state/render lifecycles with **zero new map content** first), gating **`X-08` / `ST-5` First Connected District** behind real mobile performance profiling.
- **Dependencies:** **Strictly gated on Stages 2–3** and **complete mobile-device performance verification** (`MASTER-ROADMAP.md` §8 & `AGENTS.md` §8). **Cannot start before `X-01`..`X-04` and `X-05` prove clean!**
- **Risks & Mitigations:** *Risk:* Multiplying world size breaks mobile WebGL memory (`390×844`), creates stale disconnected towns, or fragments save files. *Mitigation:* Active-region scene mounting (unmounted regions consume `0` active GPU draw calls), lightweight travel transitions driven by story/relationships (zero level gates), and `v16+` partition tests.
- **Expected Player Benefit:** Sustainable multi-year district & story packs that expand LITTLE SOMEWHERE seamlessly while keeping Willow Square at the heart of the world.
- **Tests & Definition of Done:** `X-01` validator passes with 0 dangling refs, `X-05` Wild Hollows relocation passes all 1,393+ behavioral/spatial tests unchanged, real-device mobile WebGL frame-time & bundle check green before authoring District 2.

### Parallelization Guidance
- **Safe in Parallel:** Stage 1 content (`SEASONAL_GREETINGS`, Sora/Toby LR dialogue) and Stage 2 infrastructure (`migrations.ts` split `X-02` + `navigator.storage.persist()`) touch disjoint modules under separate owners (`docs/architecture/master-architecture/04`).
- **Strictly Sequential:** `Stage 2 (v14 Tiered Memory)` MUST land before `Stage 3 (Annual Traditions & Compositional Reflections)` and `Stage 5 (Multi-District)` so multi-year history never corrupts or bloats. `X-05 Region Architecture` MUST be verified with zero new content before `X-08 District 2`.

---

## 8. Four-Perspective Adversarial Review Record

*(Conducted across four independent analytical lenses against verified workspace evidence; no unexecuted subagent calls claimed.)*

1. **Perspective A — Gameplay Longevity Critique:**
   - *Challenge:* Could Year 2 simply feel like repeating a 40-day loop with swapped dialogue lines?
   - *Resolution:* Single-day triggers (`day % 10 === 1`) and static Year-1 loops were flagged as insufficient. Stage 3 pairs **multi-year memory callbacks** (`almanac`), **Sunday Market social swaps**, **clique outings**, and **D-07 compositional reflections** so Year 2+ combines familiar rhythm with genuinely novel social anecdotes.
2. **Perspective B — Architecture, Memory & Persistence Critique:**
   - *Challenge:* Are existing `WorldState` structures safe for a 10-year save?
   - *Resolution:* **No—proven defective today.** Live inspection uncovered three concrete failure modes: (1) `JOURNAL_MEMORY_CAP = 96` (`migrations.ts:452`) erasing arrival/mementos and breaking `deriveCollections` photos/fish (`journal.ts:1505-1522`); (2) `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` (`memories.ts:34`); (3) unbounded `needDone_*_<day>` in `sideFlags` (`residentNeeds.ts:215`). Elevating **Stage 2 (`WorldState v14`)** with canonical collection sets, Chronicle/Almanac tiers, `npcBiographies`, and daily pruning directly resolves all three while bounding save size `< 250 KB`.
3. **Perspective C — Product Identity & Pillar 6 Critique:**
   - *Challenge:* Do Sunday Market, seasonal festivals, welcome-back digests, or expanded collections sneak in Clash-style retention traps, FOMO, or completionist grind?
   - *Resolution:* Every deadline-based or penalty-based hook was stripped. Festivals get flexible gathering windows + `"everything returns"`; Sunday Market is currency-free social sharing; community projects progress autonomously via neighbors (`0` fail state); welcome-back digests ban streaks/decay; Discoveries avoid `"0/100 missing"` guilt counters.
4. **Perspective D — Roadmap & Documentation Alignment Critique:**
   - *Challenge:* Does introducing a 5-Stage Lifelong Plan conflict with `MASTER-ROADMAP.md` §8 (Steps 1–7) and §12 (`ST-0..ST-6`)?
   - *Resolution:* Rather than creating a second competing roadmap, `docs/MASTER-ROADMAP.md` has been updated directly as the single authority: completed `Steps 1–2` & landed `Step 3` items are reconciled accurately, and remaining `Steps 3–7` + `ST-1..ST-6` map cleanly onto **Stages 1–5** with zero duplicate authorities.

---

## 9. Measurable Success Indicators & Health Checks

Rather than monetization metrics or manipulative DAU streaks, long-term health of LITTLE SOMEWHERE is verified structurally and experientially:
1. **10-Year Save Integrity:** A `400`-day (`10`-year) headless stress simulation keeps `localStorage` JSON `< 250 KB`, retains `mem_arrival` and all storyline/collection milestones (`0` silent evictions), and maintains `0` stale `needDone_*` keys.
2. **Zero Year-2 Lockouts:** Attending every festival in Year 1 leaves Year 2, Year 3, and Year 5 festivals cleanly playable with evolving recognition.
3. **Zero Dead Seasonal Content:** `100%` of seasonal dialogue/greeting registries (`SEASONAL_GREETINGS`, `seasonalRotation.ts`) are reachable in gameplay, and all `10` residents exhibit seasonal routine variation.
4. **Return Warmth:** Loading a save after a simulated multi-day/multi-season break displays a accurate, zero-guilt 3-point Welcome Postcard with `0` affinity loss and `0` wilted gardens.
5. **Mobile Diorama Stability:** Desktop (`1440×900`) and Mobile (`390×844`) maintain `<= 1,350` active WebGL draw calls, `>= 44px` interactive targets, `0` horizontal overflow, `0` console errors, and `isSoftwareGl` parity.
6. **Test & Governance Health:** `100%` of content cross-references pass `X-01` validation, `check_layer_boundaries.ts` stays acyclic, and `longrun_stress.ts` maintains byte-identical determinism.
