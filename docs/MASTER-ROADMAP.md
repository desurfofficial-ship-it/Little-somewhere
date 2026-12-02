# LITTLE SOMEWHERE — Master Product Roadmap

> **AUTHORITATIVE.** This is the single source of truth for the product vision, the six pillars, what the game is and is not, what is actually built, and the strategic order in which development continues. Every other document that touches product direction is SUPPORTING or HISTORICAL relative to this one (see §10 — Document Authority).

**Repository:** https://github.com/desurfofficial-ship-it/Little-somewhere
**Recorded:** 2026-11-23 (last revised **2026-12-02**, reconciled against live workspace `WORKLOG.md` Entries 084–090; last recorded `origin/main` anchor `03a9491` — PR #57 merged, `.git` absent in imported container).
**Audit basis:** full repository audit (codebase + tests + docs + git history) — see `docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md`. Strategic forward-audits: **Lifetime Game Strategic Audit (2026-11-30)** (`docs/audits/2026-11-30-lifetime-game-strategic-audit.md`) and **Lifelong World Design Blueprint (2026-12-02)** (`docs/design/LIFELONG-WORLD-DESIGN.md`, synthesizing the Nine Lifelong World Pillars & Principles A–H). Collision & physics-engine decision: **JoltPhysics.js Integration & Collision Architecture Audit (2026-11-30)** (`docs/audits/2026-11-30-joltphysics-integration-audit.md`; verdict: **do not adopt any physics engine; consolidate existing spatial layer** — Phases 0–3 landed).
**Live status snapshot (2026-12-02):** `WorldState` **v13** · **1,461/1,461 tests** green (`src/game`, `src/game/spatial`, `src/scene`, `src/app-shell.test.ts`) · `tsc` clean · build green · **134** golden dialogue topics across **34** imported modules (`39` dialogue files) · Spatial Consolidation Phases 0–3, Decor Studio (`36` presets), Postal Stamps (`12`), Daily Needs, & Seasonal Festival UI wired.

---

## 1. Product vision

**LITTLE SOMEWHERE** is a cozy neighborhood life simulation. You move into a little neighborhood where everybody has a life of their own. You have a small home, a few belongings, and an unfamiliar neighborhood to discover.

There is no world-ending threat. No business competition. No multiplayer race. No pressure to become the richest or most successful person. You gradually become part of a community — you get to know the people around you, discover their stories, participate in everyday activities, build relationships, improve your surroundings, and create a place that feels like home.

**The neighborhood should feel alive even when the player is doing absolutely nothing.** The player should be able to sit on a bench and watch residents go about their day.

That is the experience we are building.

### The six core pillars

1. **A Living Neighborhood** — the neighborhood operates as a living environment, not a collection of static NPCs waiting for interaction. Residents wake, follow daily routines, visit destinations, work/shop/cook/garden/read/rest/socialize, have independent NPC↔NPC relationships, react to weather/time, and continue living when the player is absent.
2. **Everyday Activities** — gardening, fishing, decorating, cooking, sharing meals, photography, exploring, collecting, discovering, helping neighbors, community activities. Activities connect naturally to the world and its residents. Not grinding.
3. **Actual Resident Personalities** — every important resident is an individual with personality, preferences, schedules, interests, friendships, memories, stories, and meaningful dialogue. A relationship system represents lived experiences, not merely a numerical score.
4. **The Neighborhood Remembers** — the world visibly responds to the player's actions and residents' lives: trees grow, gardens restore, shops reopen, residents become friends, places improve. Changes persist. The player can look at a place and recognize that something changed because of events in the simulation.
5. **Seasons and Atmosphere** — morning/afternoon/evening/night, seasonal changes, weather, wildlife, ambient sound, lighting, seasonal resident behaviors, community celebrations. The world feels beautiful and peaceful even when the player is not completing an activity.
6. **No Stressful Progression** — no punishing login requirements, no real-world timers, no energy depletion, no artificial urgency, no grinding, no punishment for breaks, no competitive business progression, no systems that make players feel behind. **Reward returning to the neighborhood. Never punish leaving it.**

> **Lifelong-world strategic direction ("A World That Never Stops Becoming"):** beyond the six core gameplay pillars, LITTLE SOMEWHERE is designed to stay deeply rewarding across months and years through **Nine Lifelong World Pillars** (Cyclical Seasons & Traditions, Endless Creative Canvas, Emergent Daily Experiences, Long-Term Resident Lives, Permanent World History, Evolving Collections & Discovery, Growing Community, Meaningful Return Experience, Sustainable Architecture) and **Eight Non-Negotiable Design Principles (A–H)** — detailed in §12 and [`docs/design/LIFELONG-WORLD-DESIGN.md`](design/LIFELONG-WORLD-DESIGN.md). This long-term blueprint guides stage ordering while preserving Pillar 6 (Zero-FOMO, Zero-Currency, Zero-Real-World Timers) at all times.

---

## 2. Product boundaries — what this game IS and IS NOT

### LITTLE SOMEWHERE IS
- A cozy neighborhood life simulation.
- A single-player-first experience.
- A character-driven social simulation.
- A living-world simulation.
- An exploration and everyday-life experience.
- A persistent neighborhood with meaningful consequences.
- A peaceful game centered on community, relationships, and personal expression.

### LITTLE SOMEWHERE IS NOT
- A business tycoon.
- A shop-management simulator.
- A farming grind game.
- A conventional quest checklist.
- A relationship-number grinding game.
- A competitive multiplayer game.
- A game driven by artificial real-world urgency.
- A game where NPCs exist only to give the player quests.

**Do not let future development drift toward these categories.** Business interiors, shops, workshops, and establishments are part of the neighborhood ecosystem — they are not an excuse to transform the project into a business-management game.

---

## 3. Current development status (executive summary)

The project is a genuinely playable, persistent cozy life-sim with a deterministic simulation, 10 named residents with daily routines, directional perceptions, social cliques, and NPC↔NPC relationships, 5 visitable interiors, resident gardens (window boxes, 5 outdoor soil beds, orchard tending), multi-spot fishing, 15-subject photography, recipe-discovery cooking, a home & porch decor studio (36 presets), postal desk & 12 postage stamps, NPC-initiated daily needs, a branching dialogue engine (**134 golden topics across 34 imported modules**), a Pocket Journal with emergent threads & seasonal rhythms, environmental reactivity, seasonal/weather systems, procedural audio, Save Export/Import, consolidated `src/game/spatial/` collision, and `WorldState` v13 persistence (**1,393/1,393 tests** green) — protected by the Trusted Trunk reliability gate.

**All six core pillars are embodied**, yet verified code inspection (`2026-12-02`) exposes specific **Year 2+ longevity defects** (e.g., `JOURNAL_MEMORY_CAP = 96` oldest-eviction breaking photo/fish collection counts, Year-1 boolean festival lockout, unpruned `needDone_*` flags, season-blind NPC schedules, absent `navigator.storage.persist()` / welcome-back digest) that govern our next execution stages (§5, §8). The negative space (no business sim, no grinding, no multiplayer race, no NPC-quest-dispensers, no real-world timers) remains robustly defended in `GAME_DESIGN.md` §2/§11, `AGENTS.md` §7, and Principles A–H.

**Status vocabulary** (per the directive and the Lifetime Game Strategic Audit — one vocabulary everywhere; evidence in `docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md`):

| Status | Meaning |
| :--- | :--- |
| **PROPOSED** | Accepted future work without completed design. |
| **DESIGNED** | Requirements/design exist; implementation not present. |
| **ACTIVE** | Active implementation with identifiable ownership. |
| **IMPLEMENTED** | Integrated and functioning, supported by evidence ("PARTIALLY IMPLEMENTED" in older tables = IMPLEMENTED with partial scope). |
| **TESTED** | Implemented and passing the verification gates (`npm test`, `tsc`, build) in the working tree. |
| **MERGED** | Merged to `main` through the integration gate. |
| **VERIFIED** | MERGED plus independent evidence: CI green on `main`, executed checks, or a second reviewer. |
| **DEFERRED** | Intentionally postponed. |
| **SUPERSEDED** | Replaced by a newer approved design/implementation. |
| **BLOCKED** | Cannot proceed due to an identified dependency. |

Legacy labels appearing in older tables map as: PLANNED → PROPOSED; IN DEVELOPMENT → ACTIVE; SHIPPED/IMPLEMENTED → MERGED or VERIFIED depending on evidence.

---

## 4. Completed milestones (authoritative)

All milestones below are **IMPLEMENTED** and verified in the integrated baseline (historical milestones reconciled through `03a9491` / PR #57, plus subsequent Entries 084–090 recorded in `WORKLOG.md`). Dialogue content: **134** golden topics across **34** imported modules (`scripts/dialogue-topics-golden.json`).

| Milestone | What it delivered | Evidence |
| :--- | :--- | :--- |
| **Milestone 1** | Simulation foundation: deterministic tick, time/calendar, WorldState v1, first residents | `CHANGELOG.md`, `WORKLOG.md` early entries |
| **Milestone 2A** | Simulation foundation hardening | `docs/audits/01-current-simulation-audit.md` |
| **Milestone 2B** | Ambient neighborhood life (phases 1-5) | `docs/audits/02-npc-life-simulation-blueprint.md` |
| **Milestone 2C** | Character & experience polish (rounds 1-8) | `docs/production/everyday-life-polish-roadmap.md` (HISTORICAL); `HANDOVER.md §10-§15` |
| **Milestone 3 (Builds 1-9)** | Neighborhood & story expansion: 5 visitable interiors (Cottage, Greenhouse, Bakery, Book Nook, Copperwheel), Fern Hollow Orchard, 10 residents, dialogue modularization | `CHANGELOG.md [0.3.0]-[0.9.0]`; `docs/milestones/16-19` |
| **Build 10 — Wild Hollows** | Exterior exploration: Foxglove Rise, Old Stone Well, Sorrel Hollow, Marigold Lane, The Bee Line | `docs/design/20-build-10-wild-hollows-world-expansion.md`; recovered via `docs/architecture/build10-lr-recovery/` |
| **Dialogue Modularization** | Branching dialogue registry (27 modules at modularization; 28 modules / 110 topics today incl. LR-6) | `src/game/dialogue/index.ts` |
| **Systemic Reliability** | Save integrity, sanitizer, migration hardening, stress harness | `docs/architecture/systemic-reliability-integration/07-final-integration-audit.md`; PR #11 |
| **Living Relationships LR-1** | Invitation foundation (`WorldState` v11) | `invitations.ts`, `occupancy.ts`; `docs/architecture/living-relationships/` |
| **Living Relationships LR-2** | Linden Book Nook indoor occupancy + shared featured reading | `activities.ts:52` (`share_featured_reading`); `docs/architecture/living-relationships/22` |
| **Social Foundation SF-1..SF-4** | Derive-only social layer: `socialProfile`, `invitationFramework`, `emergentStories`, `dialogueContext` | `src/game/socialProfile.ts` etc.; `docs/architecture/social-foundation/`; commit `8b715fc` |
| **Character Quality CQ-1** | Expression, motion & presentation program | `src/scene/builders/characters.ts`; HANDOVER §21 |
| **Everyday Gameplay (GA-0..GA-6)** | Community Projects (3), greenhouse care streaks, Everyday Practice Profile (`WorldState` v13) | `src/game/community.ts`; `docs/architecture/everyday-gameplay/`; CHANGELOG `[0.11.0]` |
| **NPC Intelligence & Living Simulation** | Memory→behavior bridge, directional perception, social groups, friction, atrophy | `src/game/perceptions.ts`; `docs/architecture/npc-intelligence-living-simulation/`; PR #23 |
| **World-Quality Overhaul** | Camera system, fountain reconstruction, furniture quality, occlusion, room framing | `src/scene/cameraController.ts`, `occlusion.ts`, `roomFraming.ts`; `docs/proposals/2026-11-22-world-quality-overhaul/` |
| **Visual Identity Build 04** | Life in motion (talk mouth-flap, two-segment arms, ambient sway, token discipline) | `docs/art-direction/visual-identity-evolution/`; PR #10 |
| **Rendering Integrity** | Floor-flicker elimination (unified cobble network, truthful ground contract) | `src/scene/builders/cobbleNetwork.ts`; commit `f4590ea`; WORKLOG Entry 071 |
| **Whisper-bubble reposition** | Nearby neighbor whisper moved from mid-screen to bottom (unblocks scene focal point) | `src/App.tsx`; PR #24 |
| **Master Architecture Governance** | Ownership matrix, contracts, parallel-dev protocol, CI gates, operating directive | `docs/architecture/master-architecture/00-10`; PRs #14, #18 |
| **Living Relationships LR-3** | Clara's Morning Pastry Invitation: `share_morning_pastry`, bakery interior occupancy, invitation dialogue quartet, restday eligibility gate | Merged via PR #45 (stacked slice series PRs #26–#30); `src/game/activities.ts`, `src/game/lr3-restday-gate.test.ts` |
| **Living Relationships LR-4** | Nora teaching & shared hobbies: `teaching.known` (v13 sanitize), `knowledgeGranted` chassis, `teaching_nora_featured_reading` follow-up | commit `4acf2f3`; `docs/architecture/living-relationships/23,25` |
| **Living Relationships LR-5** | Arthur Copperwheel Workshop hosting: `share_workbench_hour`, `arthur_escapement_basics`, bench station occupancy + occupant rig | PR #46; `docs/architecture/living-relationships/24,26` |
| **Gardening Expansion** | Beyond-greenhouse gardening: cottage window boxes, outdoor soil beds, orchard tending (`gardens.ts`, GardenPanel) | PR #40; `docs/architecture/gardening-expansion-contract.md` |
| **Resident Gardens hardening & social integration** | Activation tuning, planting/harvest ownership guards, everyday-practice filter, garden social layer | PRs #42 (review), #44 (social integration), #47 (critical fixes) |
| **Recipe Discovery** | Ingredient-gated cooking unlocks, first-cook memories, kitchen practice integration | PR #43 |
| **Fishing v11 — West Brook Bank** | Multi-spot `FISHING_SPOTS` registry (Willow Jetty + West Brook Bank), fishing-photo keepsakes | PRs #37, #38 |
| **Photography** | 13-subject registry, viewfinder + album, framed-photo keepsake, `'photo'` witness echoes | `src/game/photography.ts`, `src/components/PhotoPanel.tsx` |
| **Community Projects Advance** | Contribution progression, keepsake rewards, visible reward rigs (garland/lanterns/mosaic) | PR #41; `src/scene/builders/plazaGarland.ts`, `orchardLanterns.ts`, `pondMosaic.ts` |
| **Everyday-Activity Social Integration** | Everyday activities feeding relationships/dialogue (`fishingEcho`, `gardenEcho`, photo echoes) | PR #49 |
| **Earshot skill exercise** | Procedural page-turn foley for the Book Nook shelf browse (zero shipped audio assets) | PR #50; WORKLOG Entry 073 |
| **Dream Loop visual improvements** | Balanced bridge lanterns on the Mirror Pond footbridge (mirrored iron buffer, shared lantern glass) | PR #51 |
| **Bakery warm-hearth Dream Loop** | Bakery window glow, ember-sync fix, loaf display variety, dusk ember lift (visual polish only) | PR #54 |
| **Camera Professionalization** | Zoom smoothing, frame-rate-independent drag, reduced-motion support, touch-aware thresholds, pinch tuning | PR #55 |
| **Living Relationships LR-6** | Barnaby quiet repair — first exterior LR activity | PR #56; `docs/architecture/living-relationships/27-lr6-barnaby-proposal.md` |
| **Trusted Trunk — Reliability Gate Closure** | App-shell regression protection (7 structural tests), reproducible CI (`npm ci` both workflows), single canonical lockfile (`bun.lock` removed, `packageManager` field), doc-truth fixes | PR #57 |
| **Spatial Consolidation (Phases 0–3)** | Unified `src/game/spatial/` collision/walkability/ground kernels, single-source `SpatialZone` dispatchers, golden ground fixture verification | `src/game/spatial/`, `WORKLOG.md` Entry 084 |
| **Core Gameplay Integration & Daily Life (`C-01`–`C-03 lite`)** | `deriveEmergentStorySeeds` wired in Journal, `GARDEN_SEED_DISCOVERY` (E1), `requiresNpcPerception` + `perceptionEcho` (F), `SEASONAL_SLICE_TOPICS` (C-02), `MASTERY_ECHO_TOPICS` (C-03 lite), `ACCOMPLISHMENT_ECHO_TOPICS`, NPC Daily Needs (`residentNeeds.ts`), 15 photo subjects, 12 postage stamps (`mail.ts`), Zero-Hyphen dialogue enforcement | `WORKLOG.md` Entries 085–087 |
| **Ambient Songbirds, `BatchedMesh` Lamps, Festival UI & Decor Studio** | 5-species articulated songbirds, `BatchedMesh` plaza lamps (`1,297` draw calls), Seasonal Festival HUD hint + Journal Attend UI (`C-04` UI), 36-preset Home & Porch Decor Studio (`DECOR_CATALOG`, `DecoratePanel.tsx`, spatial corner collision), Save Export/Import (`PauseModal.tsx`) | `WORKLOG.md` Entries 088–090 |

---

## 5. Status reconciliation (2026-12-02) & current position

> **[Reconciliation record — 2026-12-02]** Supersedes the 2026-11-30 snapshot. Since PR #57, verified workspace milestones (`WORKLOG.md` Entries 084–090) landed **Spatial Consolidation Phases 0–3**, **Core Gameplay Integration** (`C-01` wired in Journal, `D-02` `encounterEcho`, `C-02` `seasonalSlice` + Rowan pool, `C-03 lite` `masteryEcho`, NPC Daily Needs `residentNeeds.ts`, `perceptionEcho`, `GARDEN_SEED_DISCOVERY`), **Living Songbirds & `BatchedMesh` Plaza Lamps**, **Seasonal Festival UI Wiring (`C-04` partial)**, **Home & Porch Decor Studio (`36` presets)**, **Postal Desk & 12 Stamps**, and **Save Export/Import**. The full verified baseline is **1,393/1,393 tests**, **134** golden dialogue topics (`34` modules), `tsc` clean, build green, atop `WorldState` **v13**.

**Verified Lifelong-World Defects & Architectural Gaps Requiring Attention:**
1. **`JOURNAL_MEMORY_CAP = 96` Prepend-Eviction Corruption (`migrations.ts:162, 452-454`):** All memory writers prepend newest entries while `sanitizeMemories` trims tail entries past `96`, silently deleting arrival/milestone memories, home memento signals (`cottageInterior.ts`), and `deriveCollections()` photograph/fish counts (`journal.ts:1505-1522`).
2. **Per-NPC Permanent Memory Eviction (`memories.ts:34, 415-430`) & Unbounded `sideFlags` (`residentNeeds.ts:215, 248`):** `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` evicts older permanent NPC memories, and `needDone_<residentId>_<day>` appends unpruned daily keys forever.
3. **Year-1-Only Festival Lock & Season-Blind Schedules:** `attendFestivalAction` (`actions.ts:4936-4945`) and `deriveNextHint` (`journal.ts:1574`) gate on permanent boolean `sideFlags[fest.flagKey]` and single `mem_festival_${fest.id}` dedupe, locking out Year 2+ festivals while `time.ts` computes an unconsumed `year`, `SEASONAL_GREETINGS` (`seasonalRotation.ts:208`) remains unwired, and `ScheduleSlot`/`ActivityCandidate` (`residents.ts`) lack `seasons` filters.
4. **Return Durability & Missing Traditions:** Zero `navigator.storage.persist()` call (`storage.ts`), zero absence-aware welcome-back digest (`C-05`), zero Sunday Market implementation, and residual dead dependencies (`F-05`) / strict TS (`F-03`) / monolithic `migrations.ts` (`2,790`L).

**Unified Lifelong World Execution Position (§8):**
- **Foundation (Steps 1–2 + Initial Depth):** **VERIFIED** (`PR #57`, `Entries 084–090`).
- **Next Active Execution Priority:** **Stage 1 (Seasonal Rhythm & World Integrity Repair)** — closes remaining Step 3 items (`C-04` seasonal schedules & multi-year festival unlock, `SEASONAL_GREETINGS` wiring, Sora/Toby LR parity, `F-05` cleanup), paired or immediately followed by **Stage 2 (Memory That Lasts & Welcome Portability, `WorldState v14`)**. Full specifications & governance boundaries live in [`docs/design/LIFELONG-WORLD-DESIGN.md`](design/LIFELONG-WORLD-DESIGN.md).

**Rejected directions remain permanently banned** (Principles A–H & `LIFELONG-WORLD-DESIGN.md` §6): currency economies, daily obligations / login streaks, punitive absence decay, FOMO expiry locks, AI-generated dialogue/content, quest-marker checklists, multiplayer before single-player maturity, and heavyweight physics engines (`2026-11-30-joltphysics-integration-audit.md`).

---

## 6. Remaining work — organized by the six pillars

### Pillar 1 — A Living Neighborhood
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| NPC Intelligence Evolution Tier 1-3 (G1-G9 gaps) | IN DEVELOPMENT | `docs/architecture/npc-intelligence-evolution.md`; branch `feat/npc-intelligence-evolution` |
| More memorable residents (beyond 10) | PLANNED | Current cast is a foundation, not a cap (`RESIDENT_ORDER` scales) |
| Multi-district `REGIONS` expansion | PLANNED | `worldMap.ts:57 DEFAULT_REGION_ID='willow_square'`; only one region |
| Spontaneous resident-to-resident interactions | PARTIALLY IMPLEMENTED | Encounters + gossip fire; more variety desired |
| Independent resident activities (no player needed) | IMPLEMENTED | `simulation.ts:402 selectActivityForResident`; autonomous |

### Pillar 2 — Everyday Activities (the most underrepresented pillar)
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| **Gardening** (full pillar) | IMPLEMENTED | Greenhouse (4 plots, 4 crops) + resident gardens: cottage window boxes, outdoor soil beds, orchard tending (PRs #40, #42, #44, #47). `gardens.ts` + GardenPanel; everyday-practice integrated. |
| **Fishing** | IMPLEMENTED | Willow Jetty (Stage 3) + West Brook Bank (v1.1, multi-spot `FISHING_SPOTS` registry). `src/game/fishing.ts`. One cast/day, zero-migration, deterministic. |
| **Photography** | IMPLEMENTED | `src/game/photography.ts` (`15`-subject registry incl. storyline subjects) + `PhotoPanel.tsx`; `'photo'` witness echoes. Relies on `world.memories` for collection row (vulnerable past 96 memories — Stage 2 fix). |
| **Decorating** (full pillar) | IMPLEMENTED (PARTIAL) | Home & Porch Decor Studio shipped (`decorating.ts`, `36` presets across `9` slots + `DecoratePanel.tsx` + corner collision; Entry 090). Free-form `(x, z, yaw)` placement & photo-wall curation — PROPOSED (Stage 4). |
| **Cooking & shared meals** | PARTIALLY IMPLEMENTED | Hearth baking, tea brewing, bakery help, and recipe discovery (PR #43) exist. Teachable exchange shipped via LR-4; shared cooking/meals — PROPOSED. |
| **Exploration & discoveries** | IMPLEMENTED (PARTIAL) | `4` wild destinations (`exploration.ts`) + Journal discoveries; consolidated `DiscoveryDefinition` & observational mysteries (`D-01`..`D-06`) — PROPOSED (Stage 3). |
| **Collectibles** | IMPLEMENTED (PARTIAL) | `deriveCollections` tracks `7` finite rows (Photos, Fish, Hollows, Recipes, Knowledge, Keepsakes, `12` Postage Stamps via `mail.ts`). Lacks seasonal variants & decoupled permanent ID sets (Stage 2). |
| **Community activities** | IMPLEMENTED | `COMMUNITY_SHELF_PROJECTS` (`3` plaza/orchard/pond projects, PR #41) + `sorrel_garden` (`communityProjects.ts`) + NPC daily trickle. Recurring seasonal civic prep — PROPOSED (Stage 3). |
| **Sunday Market** | PROPOSED | `GAME_DESIGN.md:211`. Currency-free weekly social market — Stage 3 candidate (design doc required first). |
| **Seasonal Festivals** | IMPLEMENTED (YEAR-1 LOCKED) | `seasonalRotation.ts`, Priority-1 HUD hint, Journal Attend UI (`Entry 089`). Locked to Year 1 via boolean `sideFlags` & missing living plaza gathering (Stage 1 fix, Stage 3 expansion). |

### Pillar 3 — Actual Resident Personalities
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| 10 named residents with traits/schedules/needs/emotions | IMPLEMENTED | `residents.ts` (`RESIDENT_ORDER`, `residentNeeds.ts` daily requests) |
| NPC↔NPC relationships (affinity/tension/familiarity) | IMPLEMENTED | `relationships.ts` |
| NPC memories (firsthand + gossip, capped) | IMPLEMENTED (EVICTION CAP) | `memories.ts` (`14` total / `6` permanent cap — biographical compaction `F-07` in Stage 2) |
| Memory→behavior bridge | IMPLEMENTED | `simulation.ts:343` (PR #23) |
| Directional perception + social groups + atrophy | IMPLEMENTED | `perceptions.ts` (PR #23) + `perceptionEcho.ts` (`3` topics, Entry 085) |
| **LR-1..LR-6** (Nora, Clara, Arthur, Barnaby) | VERIFIED | `activities.ts`, `invitations.ts`, `occupancy.ts` (PRs #45, #46, #56) |
| Tier-gated invitations across remaining hosts (Sora, Toby) | PROPOSED | LR-6 pattern proven; one host per slice, Stage 1 |
| Compositional reflections & emergent thread follow-ups | PROPOSED | `emergentStories.ts` wired in Journal (`C-01`); `D-07` reflections & clique outings in Stage 3 |
| Long-term resident life chapters & seasonal outfits | PROPOSED | Stage 4 (`year >= 2` personal pursuit evolution, zero-draw-call seasonal accessories) |

### Pillar 4 — The Neighborhood Remembers
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| Environmental reactivity (blooming sills, restored fountain, cleared ivy, lit festoons, café tables, bell) | IMPLEMENTED | `environment.ts:computeEnvironmentState`; `environmentRenderer.ts` |
| Community Projects (3 permanent flags + visible rewards) | IMPLEMENTED | `community.ts`; `plazaGarland.ts`, `orchardLanterns.ts`, `pondMosaic.ts` |
| Journal Memory Chronicle & Annual Almanac | DEFECTIVE / PROPOSED | `JOURNAL_MEMORY_CAP = 96` (`migrations.ts:452`) drops oldest milestones & breaks `deriveCollections`! Tiered `v14` Chronicle/Almanac (`F-06`) in Stage 2. |
| Per-NPC memories & Storylines persist | IMPLEMENTED | `npcMemories` (v4), `storylines` (v5) |
| Home/greenhouse/bakery/nook/copperwheel/gardens/decor state | IMPLEMENTED | `v6–v13` (`gardens.ts`, `decorating.ts`) |
| Cross-district growth | PROPOSED | `REGIONS` expansion (`X-05` / `ST-4`, gated Stage 5) |

### Pillar 5 — Seasons and Atmosphere
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| 4 time phases & 4 seasons (10-day each, 40-day cycle) | IMPLEMENTED | `time.ts` (`year` computed, currently unconsumed outside Journal header) |
| 4 weather types (sunlit/breezy/misty_morning/light_rain) | PARTIALLY IMPLEMENTED | No snowfall/frost or storm depth (Stage 4) |
| Lighting cycle & 5-species living songbirds | IMPLEMENTED | `environmentRenderer.ts`, `ambientBird.ts`, `plazaLamps.ts` (`BatchedMesh`, Entry 088) |
| Procedural audio (room-tones, weather beds, foley, UI, page-turn) | IMPLEMENTED | `audio.ts`; page-turn foley (PR #50) |
| Wildlife (butterflies, skep bees, 5-species birds) | IMPLEMENTED | `orchardMicroLife.ts`, `ambientBird.ts` |
| Seasonal NPC behaviors & greetings | ENGINE-PRESENT / MISSING | `SEASONAL_GREETINGS` unwired (`seasonalRotation.ts:208`); `residents.ts` has zero `seasons` schedule conditions (Stage 1) |
| Seasonal decorations / porch life | IMPLEMENTED | `builders/porchSeasonLife.ts`; seasonal interior dressing |
| Multi-year Festivals & plaza gatherings | DEFECTIVE / PROPOSED | Year-1 boolean lock (`actions.ts:4936`); flexible multi-day plaza festivals in Stages 1 & 3 |

### Pillar 6 — No Stressful Progression & Return Experience
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| Currency-free, anti-grind, zero-real-timer identity | IMPLEMENTED & DEFENDED | `GAME_DESIGN.md:24,29,255-264`, Principles A–H |
| Save Export/Import (portability) | IMPLEMENTED | `storage.ts` + `PauseModal.tsx:188-254` |
| `navigator.storage.persist()` & Zero-Guilt Welcome-Back Digest (`C-05`) | PROPOSED | Missing today — Stage 2 priority (`F-08`, `C-05`) |
| **Maintain Principles A–H across all future work** | ONGOING DISCIPLINE | Guard against FOMO windows, collection checklist anxiety, & daily-flag bloat (`needDone_*`) |

---

## 7. Deferred features (explicitly)

| Feature | Status | Rationale |
| :--- | :--- | :--- |
| **Multiplayer** | DEFERRED | Single-player-first. Multiplayer is a potential future expansion requiring a separate approval + architecture decision. Do not build multiplayer infrastructure prematurely. |
| **Cross-device Cloud Saves** | DEFERRED (long-term) | Always 100% optional, never gating offline. `localStorage` is the current persistence. |
| **New connected districts** | DEFERRED (long-term) | `REGIONS` expansion; only after core neighborhood is sufficiently mature. Elevated to a strategic pillar — see §12 and `docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md` (PROPOSED ST-4/ST-5). |
| **Pets** | DEFERRED (long-term) | `GAME_DESIGN.md:341` "LONG-TERM VISION." |
| **LayaAir engine migration** | SUPERSEDED (rejected) | `docs/architecture/layaair-reference/10-final-engineering-assessment.md` — reference only; not adopted. |

---

## 8. Strategic development sequence — Unified 5-Stage Lifelong World Plan

The **authoritative execution order** unifies the Lifetime Game Strategic Audit's dependency chain (`Steps 1–7`) and the Lifelong World Strategy (`docs/design/LIFELONG-WORLD-DESIGN.md` §7) into one sequential blueprint. **Steps 1 (Trusted Trunk, PR #57) and 2 (Documentation Alignment) are COMPLETE**, and **Step 3 initial depth (`C-01`, `D-02`, `C-02`, `C-03 lite`, `C-04 UI`, Spatial Phases 0–3, Decor Studio, Daily Needs)** is already shipped in `v13`. This sequence is **NOT** authorization to start all stages simultaneously; each stage's active slice requires an 11-field proposal (`docs/architecture/master-architecture/03` §8), owner alignment, and verification gates.

| Stage | Unified Focus & Audit Mapping | Contents & Deliverables | Status (`2026-12-02`) |
| :--- | :--- | :--- | :--- |
| **Foundation** | Former **Steps 1–2** + **Step 3 partial** | Trusted Trunk (PR #57), Spatial Consolidation Phases 0–3, `C-01`, `D-02`, `C-02` (PR #65, Entry 091), `C-03 lite`, Festival UI (`C-04` partial), Decor Studio (`36` presets), Postal Stamps (`12`), Daily Needs, Seasons That Live routines + dialogue (PR #65, Entry 091), Close the Loop wiring (PR #66, Entry 096), F-08 save export/import UI (Entry 097, PR #67) | **VERIFIED** (`v13`, **1461 tests** green, `tsc` clean, build green, boundaries clean) |
| **Stage 1** | **Seasonal Rhythm & World Integrity Repair** *(closes Step 3)* | Fix Year-1 festival boolean lock (`actions.ts:4936`), connect `SEASONAL_GREETINGS` (`seasonalRotation.ts:208`), add `seasons` filters to `ScheduleSlot`/`ActivityCandidate` (`residents.ts`), ship Sora/Toby LR host parity + expressive `C-03` actions, prune dead deps (`F-05`) | **PROPOSED — Next Immediate Slice** |
| **Stage 2** | **Memory That Lasts & Welcome Portability** *(former Steps 4–5 + `X-02`)* | Fix `JOURNAL_MEMORY_CAP = 96` oldest eviction & `deriveCollections` photo/fish loss via `WorldState v14` tiered Chronicle + `almanac[year]` (`F-06`), NPC biographical compaction (`F-07`), `dailyNeeds` flag pruning, `navigator.storage.persist()` *(the save export/import UI half of F-08 already shipped: Entry 097, PR #67)*, zero-guilt welcome-back digest (`C-05`), split `migrations.ts` (`X-02`) | **PROPOSED — High Structural Priority** *(can parallelize disjoint parts with Stage 1)* |
| **Stage 3** | **Living Traditions, Emergent Depth & Discovery** *(ST-1/ST-3 foundations)* | Multi-day plaza festival gatherings (flexible zero-FOMO windows), currency-free **Sunday Market**, recurring seasonal civic projects, clique outings & `D-07` compositional encounter reflections, consolidated `DiscoveryDefinition` (`D-01`..`D-06`), player garden bed (`C-06`), resident letters (`C-07`) | **PROPOSED** *(depends on Stages 1 & 2)* |
| **Stage 4** | **Long-Term Resident Lives & Creative Canvas** *(ST-6 depth)* | Multi-year resident life chapters (`year >= 2`), zero-draw-call seasonal outfit variants, bounded free-form cottage/yard decor & photo-wall display via `src/game/spatial/` obstacle checks, winter snowfall/frost weather, multi-year festival callbacks | **PROPOSED** *(depends on Stages 2 & 3)* |
| **Stage 5** | **Sustainable Pipeline & Multi-District `REGIONS`** *(former Steps 6–7 + `ST-4`/`ST-5`)* | Cross-ref content validator (`X-01`), typed `sideFlags` (`X-03`), strict TS completion (`F-03`), mobile bundle code-splitting (`X-04`), **`X-05` Region Architecture** (relocate Wild Hollows with **zero new content** first), then gated **District 2 (`X-08`/`ST-5`)** after real-device mobile profiling | **PROPOSED — Gated** *(must not start District 2 before `X-01`..`X-05` & mobile validation)* |

Stages 1 and 2 may proceed concurrently only on strictly disjoint modules under separate owners (`docs/architecture/master-architecture/04`). **Stage 5 (`X-08` District 2) is strictly gated** on Stage 2 (`v14` memory), `X-05` Region Architecture verification, and mobile WebGL budget validation (`<= 1,350` draw calls).

### Long-range product staging (six stages) — context, not the execution order

The product-stage map below groups capability areas across the whole lifetime of the game; the 7-step table above governs what executes next. Stage status is kept as last reconciled, for continuity.

### Stage 1 — Finish Living Relationships — COMPLETE (reconciled 2026-11-30; LR-6 closed the final open item)
1. ~~**LR-3**~~ — SHIPPED (Clara's Morning Pastry; merged via PR #45).
2. ~~**LR-4**~~ — SHIPPED (Teaching & shared hobbies; commit `4acf2f3`).
3. ~~**LR-5**~~ — SHIPPED (Arthur Copperwheel; PR #46).
4. ~~**LR-6 Barnaby quiet repair**~~ — SHIPPED (first exterior LR activity; proposal doc 27; PR #56). Remaining tier-gated hosts (Sora, Toby) continue under the LR chassis, design-first.

Goal reminder: relationships grow through meaningful shared experiences, not added dialogue or score inflation.

### Stage 2 — Community Projects — CORE COMPLETE (reconciled 2026-11-28)
- ~~Resident contributions~~ — SHIPPED (PR #41).
- ~~Collaborative improvement~~ — SHIPPED (3 permanent projects + contribution progression).
- ~~Persistent environmental changes~~ — SHIPPED (visible reward rigs: plaza garland, orchard lanterns, pond mosaic; PR #41).
- ~~Relationship-influenced participation~~ — SHIPPED (PRs #44, #49).
- Open remainder: **cooperative building phase** (no design doc; community progression must remain believable and day-driven).

### Stage 3 — Everyday Activity Expansion — LARGELY SHIPPED (reconciled 2026-11-28)
1. ~~**Gardening**~~ — SHIPPED (window boxes, outdoor soil beds, orchard tending; PRs #40, #42, #44, #47).
2. ~~**Fishing**~~ — SHIPPED (Willow Jetty + West Brook Bank; PRs #37, #38).
3. ~~**Photography**~~ — SHIPPED (Stage 3 Continuation; see `docs/architecture/stage3-everyday-activities/05-photography-design.md`).
4. **Home decorating** (furniture placement, wall placement, porch) — open; design-first candidate.
5. ~~**Cooking — recipe discovery**~~ — SHIPPED (PR #43); shared cooking/meals remain open.
6. **Exploration and discoveries** (expand the Wild Hollows) — open.

Each activity must keep a meaningful place in the neighborhood simulation; no repetitive grinding systems. NPC participation in activities remains deferred pending simulation-owner coordination (do not build a second simulation framework).

### Stage 4 — Living World Expansion
- NPC autonomy deepening (NPC Intelligence Evolution Tier 1-3, G1-G9).
- More spontaneous resident-to-resident interactions.
- Resident personal stories (deeper side arcs).
- Population variety (more memorable residents — quality over count).
- Environmental reactions to time passage.
- Community events.
- Resident-to-resident relationships (more variety).

Prioritize simulation quality and believable behavior over simply increasing NPC count.

### Stage 5 — Seasons and Personal Expression
- Seasonal activities.
- Festivals and community celebrations.
- Weather-dependent behaviors (snow, heavy rain, storms).
- Home customization (full decorating pillar).
- Pets (long-term).
- Seasonal decorations.
- Personal collections and displays (photo album, collection album).
- Additional neighborhood experiences (Sunday Market — cadence decision needed).

### Stage 6 — Long-Term Expansion (only after core is sufficiently mature)
- Additional neighborhoods / connected districts (`REGIONS`) — elevated to a strategic pillar (see §12).
- District expansion architecture, introduction philosophy & safeguards: see §12 and `docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md` (PROPOSED ST-4/ST-5, not yet authorized).
- Larger resident populations.
- Expanded storylines.
- More complex community systems.
- **Optional multiplayer visits** — requires a separate approval and architecture decision. Remains deferred until single-player is sufficiently mature.

---

## 9. Development and technical principles

1. **Single-player comes first.** The single-player experience must be genuinely enjoyable and complete before multiplayer is considered. Do not build multiplayer infrastructure prematurely.
2. **Simulation time governs progression.** All meaningful progression is driven by the in-game clock and calendar. Never make major neighborhood or business growth depend on real-world days. No real-world waiting mechanics.
3. **Existing architecture is respected.** Preserve React, TypeScript, Three.js, Vite, the simulation architecture, save/persistence, NPC intelligence, and relationship systems. Do not replace without a demonstrated technical reason + explicit approval. Before proposing a new system, inspect whether an equivalent exists.
4. **Quality before feature count.** The game should become deeper, more coherent, more enjoyable — not simply larger. Fix existing defects before starting unrelated feature builds.
5. **Agent coordination.** One authoritative development status (this roadmap + `HANDOVER.md` live state + `docs/architecture/master-architecture/` governance). Parallel work has clear ownership (doc 04) and integration contracts (doc 06).

---

## 10. Document authority (governance structure)

This section establishes which documents are authoritative for what. See `docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md` §1 for the full inventory + the reconciliation of stale claims.

| Document | Authority | Scope |
| :--- | :--- | :--- |
| **`docs/MASTER-ROADMAP.md`** (this file) | **AUTHORITATIVE — strategic product** | Product vision, six pillars, product boundaries, implementation status, milestone sequence, deferred features. |
| `HANDOVER.md` | AUTHORITATIVE — current technical state | Live status, current milestone, contracts, open backlog. Cross-links here for "what's next." |
| `GAME_DESIGN.md` | AUTHORITATIVE — mechanics | 12-section GDD: pillars elaborated, daily rhythm, residents, locations, dialogue, reward philosophy. |
| `AGENTS.md` | AUTHORITATIVE — engineering rules | Layer boundaries, visual constitution, verification gates, the 21 mandatory rules (§7). |
| `ARCHITECTURE.md` | AUTHORITATIVE — system mechanics | Layers, camera math, reactivity pipeline, file map. |
| `docs/architecture/master-architecture/00-10` | AUTHORITATIVE — engineering governance | Ownership matrix, contracts, parallel-dev protocol, integration gates, operating directive. **Complementary to this roadmap** — master-architecture = "how teams evolve mechanics in parallel"; this roadmap = "what the product is and where it's going." |
| `docs/architecture/{living-relationships,build10-lr-recovery,systemic-reliability{,-integration},social-foundation,everyday-gameplay,npc-intelligence-living-simulation,lr3,lr3-qa}` | SUPPORTING — feature-scoped | Per-initiative design + as-built records. |
| `docs/design/LIFELONG-WORLD-DESIGN.md` | **SUPPORTING — lifelong strategy & architecture** | Comprehensive 9-Pillar evaluation (10-point live-repo audit), Principles A–H, tiered `WorldState v14` Chronicle/Almanac blueprint, 5-Stage Priority Plan, prohibited anti-patterns, and 4-perspective adversarial review. Execution order & authority remain governed by this roadmap. |
| `docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md` | SUPPORTING — strategic vision | Full expression of the §12 narrative pillar (lifelong-game ambition, Tier 1–6 narrative progression framework, 8 narrative engines, narrative web, district expansion strategy, proposed ST-0..ST-6 program, exploratory district concepts). Concise authoritative summary in §12 and unified into Stages 1–5 above. |
| `docs/audits/2026-11-30-lifetime-game-strategic-audit.md` (with its preserved full-audit PDF + 2026-12-02 reconciliation) | SUPPORTING — strategic reference | Curated integration of the **Lifetime Game Strategic Audit**: executive verdict, live-repo reconciliation record (`2026-11-30` & `2026-12-02`), capability framework, priority register (F/C/D/X), rejection & deferral register, discovery strategy, status vocabulary, confidence & limitations. Where the digest and the live repository disagree, **the live repository wins**. |
| `docs/audits/2026-11-30-joltphysics-integration-audit.md` (with its preserved full-audit PDF + DOCX) | SUPPORTING — architecture decision record | Curated integration of the **JoltPhysics.js Integration & Collision Architecture Audit**: final verdict (**do not adopt JoltPhysics.js — nor any physics engine — at this time**; consolidate the existing spatial layer, confidence 85%), 14 verified findings + one retracted hypothesis, requirements classification, recommended `src/game/spatial/` consolidation architecture, scope decision register (ship now vs gated), dependency-ordered phased roadmap (Phases 0–4 active; 5–6 gated on Decorating/NPC-density designs), determinism & persistence law, test strategy, risk register, engine re-evaluation triggers, and a live-repo reconciliation record. Where the digest and the live repository disagree, **the live repository wins**. |
| `docs/milestones/`, `docs/audits/` (except the two 2026-11-30 references above), `docs/research/`, `docs/proposals/`, `docs/production/`, `docs/visual-quality/` | HISTORICAL | Dated records, append-only. Tagged `STATUS: HISTORICAL` where not already. |
| `CHANGELOG.md` + `WORKLOG.md` + `git tag build-<sha>` | AUTHORITATIVE — release record | Per `docs/architecture/master-architecture/08` §9. |

**No competing roadmap authority.** The 9+ documents that previously carried "roadmap" in their filename are now SUPPORTING/HISTORICAL relative to this file (see `docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md` §2 for the list + their new status).

---

## 11. Mandatory agent rules (governance)

Every coding agent must understand these rules. They are mirrored in `AGENTS.md` §7 and `docs/architecture/master-architecture/10-operating-directive.md`.

1. Read this master roadmap before beginning a new feature.
2. Inspect the existing implementation before designing a replacement.
3. Identify existing owners and active branches before touching a system (doc 04 §1).
4. Never duplicate an existing system without a documented reason.
5. Do not implement deferred features (§7) without approval.
6. Preserve the original cozy neighborhood identity (§1-§2).
7. Do not introduce real-world progression timers.
8. Keep the simulation driven by in-game time.
9. Preserve save compatibility and implement safe migrations when required (doc 07 §2 schema-bump protocol).
10. Fix relevant existing bugs before adding unrelated features.
11. Use clear integration contracts for parallel agents (doc 06).
12. Provide evidence for implementation claims.
13. Run relevant tests, typecheck, and production build (doc 08 §2 gates).
14. Verify gameplay behavior where applicable.
15. Update the appropriate documentation after completing work.
16. Report incomplete work honestly.
17. Do not mark work complete before integration and verification (use the 6-state vocabulary: doc 07 §6).
18. **Subagents may not launch further subagents** (directive §1) — the lead owns synthesis.
19. **File an 11-field implementation proposal** (doc 03 §8) before any substantial feature; lead + neighbor-team review required (directive §3).
20. **Every major implementation receives independent adversarial review** (directive §5, doc 08 §2) — reviewers actively attempt to disprove correctness; reproducible findings must be addressed.
21. **Maintain a consolidated team report** per merge cycle (directive §7, doc 07 §11).

**Feature authorization:** agents distinguish between Approved active work, Approved future work, Proposed ideas, and Deferred work. A feature appearing in the original vision does NOT automatically authorize an agent to implement it immediately. The current position (§5) and the Unified 5-Stage Plan (§8) govern execution.

---

## 12. Strategic pillar — The Lifelong World & Storytelling Strategy

> **Status: AUTHORITATIVE STRATEGIC DIRECTION (`2026-12-02`) — implementation governed by §8 Stages 1–5.** This section unifies the Storytelling, Narrative Progression & Lifelong World Expansion pillar (`docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md`) with **The Nine Pillars of the Lifelong World** and **Principles A–H** (`docs/design/LIFELONG-WORLD-DESIGN.md`). Individual feature proposals remain required before coding any stage.

LITTLE SOMEWHERE is designed to remain welcoming and rewarding across months and years (**"A WORLD THAT NEVER STOPS BECOMING"**), achieved strictly through **this game's own cozy identity**, never by copying competitive, monetary, timer-driven, or FOMO live-service mechanics. **Pillar 6 (No Stressful Progression) and Principles A–H govern every long-term system.**

### Nine Lifelong World Pillars & Eight Design Principles (Summary)
- **Nine Pillars:** *(1)* Cyclical Seasons & Living Traditions (year-aware celebrations, seasonal routines, Sunday Market) · *(2)* Endless Creative Canvas (bounded free-form home/yard expression, zero currency) · *(3)* Emergent Daily Experiences (clique outings, `D-07` compositional reflections, actionable emergent threads) · *(4)* Residents With Long-Term Lives (Year 2+ life chapters, seasonal outfits) · *(5)* Permanent World History & Memories (Chronicle/Almanac tiers immune to `96`-cap churn, NPC biographies, daily flag hygiene) · *(6)* Evolving Collections & Endless Discovery (Field Notebook variants, `D-01`..`D-06` mysteries, zero checklist guilt) · *(7)* Growing Community (recurring seasonal civic preparations, zero fail states) · *(8)* Meaningful Return Experience (`navigator.storage.persist()`, zero-guilt welcome-back digest) · *(9)* Sustainable Architecture (modular migrations, `X-01` validator, typed `sideFlags`, `REGIONS` & mobile render budgets).
- **Eight Non-Negotiable Principles (A–H):** Zero mandatory end state *(A)* · Zero punitive decay or guilt *(B)* · Zero currencies, shops, or real-world timers *(C)* · Earned, witnessed world memory *(D)* · Bounded compositional authored craft over generic slop or AI dialogue *(E)* · Fair rediscoverable permanence / "everything returns" *(F)* · Depth before size *(G)* · Mobile-first diorama & WebGL performance integrity *(H)*.

- **Narrative progression & district safeguards (`00-LIFELONG-NARRATIVE-VISION.md`):**
  - Stories grow in richness (`Tier 1–6` internal model—never player-facing XP levels) while preserving standalone accessibility (`Narrative Web`).
  - District expansion (`REGIONS`, `X-05` → `ST-4`/`ST-5`) connects organically through world stories/relationships—never lockouts or level gates—only after mobile WebGL budgets (`<= 1,350` draw calls) and Stage 2–3 foundations clear.

### Proposed ST program mapping (all PROPOSED — governed by §8 Stages 1–5)

| Initiative | Purpose | Unified Plan Mapping (§8) |
|---|---|---|
| **ST-0** Narrative & Lifelong-Game Audit | Evidence-based audit of narrative, progression, district readiness | **Evidence base delivered** (`2026-11-30` Audit + `2026-12-02` `LIFELONG-WORLD-DESIGN.md`) |
| **ST-1** Narrative Architecture & Narrative Web | Scalable story lifecycle, compositional echoes, authoring standards | **Stage 3** (`D-01`, `D-07`, emergent threads) |
| **ST-2** Early-Game Story Excellence | Welcoming, memorable, non-tutorialized first experience | **Stage 1** (`C-04` + Sora/Toby LR parity) |
| **ST-3** Narrative Interconnection | Cross-story, activity, festival, and resident memory connections | **Stage 1 & Stage 3** |
| **ST-4** District Expansion Architecture | Region-scoped state/navigation/render architecture (`X-05`) | **Stage 5** (pre-requisite `X-01`..`X-04` + `X-05` zero-content proof) |
| **ST-5** First Future District Expansion | First evidence-based connected neighborhood (`X-08`) | **Stage 5** (gated on `ST-4`/`X-05` + mobile profiling + owner sign-off) |
| **ST-6** Lifelong Narrative Content Pipeline | Year 2+ life chapters, traditions, & content-validation tooling | **Stage 4 & Stage 5** (`X-01`..`X-03`) |

**Dependency note:** Execution order is strictly governed by §8 (**Stage 1 → Stage 2 → Stage 3 → Stage 4 → Stage 5**), preserving `MASTER-ROADMAP.md` as the single authoritative roadmap.

### Exploratory district concepts (NOT APPROVED — examples only)

Six exploratory concepts (A — Home Neighborhood; B — Green District; C — Cultural; D — Waterside; E — Highland; F — Town Center) are documented in `docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md` §9 as **exploratory examples only — NOT approved map plans, fixed names, geography, sequencing, or commitments to build**. Future district selection emerges from ST-4/ST-5 evidence-based planning. **Do not rename existing areas** (verify `willow_square`, Fern Hollow, Wild Hollows in the repository first).

### Guardrails for future agents

Any agent proposing narrative, story, or district work must: read this section + the full-vision doc first; audit existing narrative content before creating new stories (ST-0 discipline); respect the active milestone; **not independently invent** district progression, story tiers, content economies, or story architecture without design/roadmap review; preserve Pillar 6; validate mobile performance before district proposals; and use evidence for all claims.

---

## 13. Final

LITTLE SOMEWHERE must remain LITTLE SOMEWHERE. The goal is not to build the largest possible neighborhood or accumulate the most features. The goal is to build a neighborhood that feels like somewhere people genuinely live — a place where residents have their own lives, where relationships develop naturally, where ordinary activities become memorable experiences, where the environment remembers what happened, and where the player gradually feels that they belong.

**Preserve the vision. Respect the existing implementation. Establish one authoritative roadmap. Make the next development steps unmistakably clear.**
