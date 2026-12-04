# LITTLE SOMEWHERE — Master Product Roadmap

> **AUTHORITATIVE.** This is the single source of truth for the product vision, the six pillars, what the game is and is not, what is actually built, and the strategic order in which development continues. Every other document that touches product direction is SUPPORTING or HISTORICAL relative to this one (see §10 — Document Authority).

**Repository:** https://github.com/desurfofficial-ship-it/Little-somewhere
**Recorded:** 2026-11-23 (last revised **2026-12-02**, reconciled against live workspace `WORKLOG.md` Entries 084–090; last recorded `origin/main` anchor `03a9491` — PR #57 merged, `.git` absent in imported container).
**Audit basis:** full repository audit (codebase + tests + docs + git history) — see `docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md`. Strategic forward-audits: **Lifetime Game Strategic Audit (2026-11-30)** (`docs/audits/2026-11-30-lifetime-game-strategic-audit.md`) and **Lifelong World Design Blueprint (2026-12-02)** (`docs/design/LIFELONG-WORLD-DESIGN.md`, synthesizing the Nine Lifelong World Pillars & Principles A–H). Collision & physics-engine decision: **JoltPhysics.js Integration & Collision Architecture Audit (2026-11-30)** (`docs/audits/2026-11-30-joltphysics-integration-audit.md`; verdict: **do not adopt any physics engine; consolidate existing spatial layer** — Phases 0–3 landed).
**Live status snapshot (2026-12-02, post-Stage 1 campaign, `WORKLOG.md` Entry 099):** `WorldState` **v13** (`12` sequential migrations) · **1,516/1,516 tests** green (`src/game`, `src/game/spatial`, `src/scene`, `src/app-shell.test.ts`) · `tsc` clean · build green · clean-room `npm ci` reproducible · **157** golden dialogue topics across **36** imported modules · Spatial Consolidation Phases 0–3, Decor Studio (`36` presets), Postal Stamps (`12`), Daily Needs, Seasonal Festival UI, **multi-year festival attendance, wired seasonal dialogue + greeting bubbles, seasonal resident schedules (`onlySeasons` + anchor overrides + walkability matrix), Sora/Toby LR host parity, C-03 mastery continuations, `F-05` dependency repair** — all delivered by the Stage 1 campaign (branch `feat/stage1-seasonal-rhythm`, commits `ed640ab`/`19cba89`/`6e3f061`/`de4ef6e`).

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

> **Lifelong-world strategic direction ("A World That Never Stops Becoming"):** beyond the six core gameplay pillars, LITTLE SOMEWHERE is designed to remain deeply rewarding across months and years through **The Nine Pillars of the Lifelong World** and **Eight Non-Negotiable Design Principles** — detailed in §12 and [`docs/design/LIFELONG-WORLD-DESIGN.md`](design/LIFELONG-WORLD-DESIGN.md). `docs/design/LIFELONG-WORLD-DESIGN.md` defines the strategic vision and design principles; this roadmap (`docs/MASTER-ROADMAP.md`) defines the authoritative implementation sequence, dependencies, priorities, and verified delivery status. All future stages preserve Pillar 6 (Zero-FOMO, Zero-Currency, Zero-Real-World Timers).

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
| **Dialogue Modularization** | Branching dialogue registry (`27` modules at modularization; `134` golden topics across `34` imported modules as of `2026-12-02`) | `src/game/dialogue/index.ts`; `scripts/dialogue-topics-golden.json` |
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
4. **Return Durability & Missing Traditions:** Zero `navigator.storage.persist()` call (`storage.ts`), zero absence-aware welcome-back digest (`C-05`), zero Sunday Market implementation, and residual dead dependencies (`F-05`) / strict TS (`F-03`) / monolithic `migrations.ts` (`2,789`L).

**Unified Lifelong World Execution Position (§8):**
- **Foundation (Trusted Trunk + Spatial Consolidation + Initial Depth):** **VERIFIED** (`PR #57`, `WORKLOG.md` Entries 084–090; `WorldState` v13, `1,393/1,393` tests).
- **Immediate Next Execution Campaign:** **Stage 1 — Seasonal Rhythm & World Integrity** (fix Year-1 festival boolean lock, wire `SEASONAL_GREETINGS`, add `seasons` filters to `ScheduleSlot`/`ActivityCandidate`, Sora/Toby LR host parity + expressive `C-03`, remove `F-05` dead dependencies), followed immediately by **Stage 2 — Memory, Persistence & World History** (`WorldState v14` tiered Chronicle/Almanac & welcome-back portability). Governance: `docs/design/LIFELONG-WORLD-DESIGN.md` defines strategic vision and design principles; this roadmap (§8) defines the authoritative implementation sequence, dependencies, priorities, and verified delivery status.

**Rejected directions remain permanently banned** (`LIFELONG-WORLD-DESIGN.md` §6): currency economies, daily obligations / login streaks, punitive absence decay, FOMO expiry locks, AI-generated dialogue/content, quest-marker checklists, multiplayer before single-player maturity, and heavyweight physics engines (`2026-11-30-joltphysics-integration-audit.md`).

---

## 6. Remaining work — organized by the six pillars

### Pillar 1 — A Living Neighborhood
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| NPC Intelligence Evolution Tier 1-3 (`S1–S6`) | **MERGED** *(core)* / **PROPOSED** *(G8–G9 extensions)* | Core `S1–S6` (`G1–G7`) shipped (`PR #23`, `perceptions.ts`, `simulation.ts:326,343`, `perceptionEcho.ts`); deeper `G8`/`G9` & clique outings deferred to **Stage 3** |
| More memorable residents (beyond 10) | **PROPOSED** *(Stage 5 / gated)* | Current 10-resident cast is a foundation, not a cap (`RESIDENT_ORDER` scales); prioritize Stage 4 resident life-chapters before cast growth |
| Multi-district `REGIONS` expansion | **PROPOSED** *(Stage 5 — gated)* | `worldMap.ts:60` defines `DEFAULT_REGION_ID='willow_square'` (only one region); requires `X-01`..`X-05` + mobile profiling first |
| Spontaneous resident-to-resident interactions | **IMPLEMENTED** *(partial depth)* | Encounters + gossip fire (`simulation.ts`); clique outings & compositional encounter reflections (`D-07`) mapped to **Stage 3** |
| Independent resident activities (no player needed) | **IMPLEMENTED** | `simulation.ts` `selectActivityForResident`; season-blind today (**Stage 1** adds `seasons` filters) |

### Pillar 2 — Everyday Activities
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| **Gardening** (full pillar) | **VERIFIED** *(core)* / **PROPOSED** *(`C-06` player bed)* | Greenhouse (`4` pots, `4` crops) + `5` resident beds + orchard tending (`gardens.ts`, PRs #40, #42, #44, #47); player outdoor bed (`C-06`) mapped to **Stage 3** |
| **Fishing** | **VERIFIED** *(5 species)* / **PROPOSED** *(seasonal pools)* | Willow Jetty + West Brook Bank (`src/game/fishing.ts`, PRs #37–#38); collection row now backed by canonical `collections.fish` (**Stage 2** fix — IMPLEMENTED on `feat/stage2-worldstate-v14`, Entry 100) |
| **Photography** | **VERIFIED** *(15 subjects)* / **PROPOSED** *(wall curation)* | `src/game/photography.ts` + `PhotoPanel.tsx` + `'photo'` echoes; now backed by canonical `collections.photos` (**Stage 2** fix — IMPLEMENTED on `feat/stage2-worldstate-v14`, Entry 100); photo-wall framing mapped to **Stage 4** |
| **Decorating** (full pillar) | **IMPLEMENTED** *(36 presets)* / **PROPOSED** *(free-form)* | Home & Porch Decor Studio shipped (`decorating.ts`, `36` presets across `9` slots + `DecoratePanel.tsx` + corner collision; Entry 090); bounded free-form `(x, z, yaw)` placement mapped to **Stage 4** |
| **Cooking & shared meals** | **IMPLEMENTED** *(13 recipes)* / **PROPOSED** *(shared meals)* | Hearth baking, tea brewing, bakery help, recipe discovery (PR #43), LR-4 exchange; shared cooking/meals mapped to **Stage 3** |
| **Exploration & discoveries** | **IMPLEMENTED** *(4 sites)* / **PROPOSED** *(`D-01`..`D-06`)* | `4` wild destinations (`exploration.ts`) + Journal discoveries; consolidated `DiscoveryDefinition` & observational mysteries (`D-01`..`D-06`) mapped to **Stage 3** |
| **Collectibles** | **IMPLEMENTED** *(7 finite rows)* / **FIXED** *(eviction-proof canonical identity)* | `deriveCollections` tracks `7` rows (`15` Photos, `5` Fish, `4` Hollows, Recipes, Knowledge, Keepsakes, `12` Postage Stamps via `mail.ts`); canonical photo/fish identity decoupled in **Stage 2** (IMPLEMENTED, `WorldState.collections`); seasonal Field Notebook variants in **Stage 3** |
| **Community activities** | **VERIFIED** *(4 initial projects)* / **PROPOSED** *(recurring)* | `COMMUNITY_SHELF_PROJECTS` (`3`, PR #41) + `sorrel_garden` (`communityProjects.ts`) + NPC trickle; recurring seasonal civic prep mapped to **Stage 3** |
| **Sunday Market** | **PROPOSED** *(Stage 3)* | `GAME_DESIGN.md:211`. Currency-free weekly social market (**Stage 3**, design spec required first) |
| **Seasonal Festivals** | **IMPLEMENTED** *(DEFECTIVE: Year-1 locked)* | `seasonalRotation.ts`, Priority-1 HUD hint, Journal Attend UI (`Entry 089`). Locked to Year 1 via permanent boolean `sideFlags` & missing living plaza gathering (**Stage 1** fix, **Stage 3** plaza expansion) |

### Pillar 3 — Actual Resident Personalities
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| 10 named residents with traits/schedules/needs/emotions | **IMPLEMENTED** | `residents.ts` (`RESIDENT_ORDER`), `residentNeeds.ts` (`needDone_*` pruning now day-scoped GC — **Stage 2** IMPLEMENTED on `feat/stage2-worldstate-v14`) |
| NPC↔NPC relationships (affinity/tension/familiarity) | **IMPLEMENTED** | `relationships.ts` |
| NPC memories (firsthand + gossip, capped) | **IMPLEMENTED** *(+ biography compaction)* | `memories.ts` (`14` total / `6` permanent cap — biographical compaction `F-07` now `npcBiographies` with durable-tag folding, **Stage 2** IMPLEMENTED) |
| Memory→behavior bridge & perceptions | **VERIFIED** *(PR #23)* | `simulation.ts:343`, `perceptions.ts`, `perceptionEcho.ts` (`3` topics, Entry 085) |
| **LR-1..LR-6** (Nora, Clara, Arthur, Barnaby) | **VERIFIED** | `activities.ts`, `invitations.ts`, `occupancy.ts` (PRs #45, #46, #56) |
| Tier-gated invitations across remaining hosts (Sora, Toby) | **PROPOSED** *(Stage 1)* | LR-6 pattern proven; one host per slice in **Stage 1** |
| Compositional reflections & emergent thread follow-ups | **PROPOSED** *(Stage 3)* | `emergentStories.ts` wired in Journal (`C-01`); `D-07` reflections & clique outings in **Stage 3** |
| Long-term resident life chapters & seasonal outfits | **PARTIAL — IMPLEMENTED** *(WP-A pursuit chapters, `WORKLOG.md` Entry 102)* / **PROPOSED** *(WP-B seasonal outfits)* | Year 2+ pursuit chapters SHIPPED on `feat/stage4-wpa-resident-pursuits` (`WorldState v15`: registry-first `residentPursuits`, witnessed stage turns at the day seam, People-card pursuit line, 20 stage-turn echoes, chronicle milestones); zero-draw-call seasonal accessories remain WP-B (in progress) |

### Pillar 4 — The Neighborhood Remembers
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| Environmental reactivity (blooming sills, fountain, ivy, festoons, café tables, bell) | **IMPLEMENTED** | `environment.ts:computeEnvironmentState`; `environmentRenderer.ts` |
| Community Projects (3 permanent flags + visible rewards) | **VERIFIED** *(PR #41)* | `community.ts`; `plazaGarland.ts`, `orchardLanterns.ts`, `pondMosaic.ts` |
| Journal Memory Chronicle & Annual Almanac | **IMPLEMENTED** *(WorldState v14)* / **PROPOSED** *(plaza UI)* | `JOURNAL_MEMORY_CAP = 96` everyday journal + the durable `chronicle` (cap 512) + `almanac[year]` (cap 200) landed in **Stage 2** (IMPLEMENTED on `feat/stage2-worldstate-v14`, Entry 100); flexible multi-day plaza gatherings in **Stage 3** |
| Per-NPC memories & Storylines persist | **IMPLEMENTED** | `npcMemories` (v4), `storylines` (v5) |
| Home/greenhouse/bakery/nook/copperwheel/gardens/decor state | **IMPLEMENTED** | `v6–v13` (`gardens.ts`, `decorating.ts`) |
| Cross-district growth | **PROPOSED** *(Stage 5 — gated)* | `REGIONS` expansion (`X-05` / `ST-4`, gated **Stage 5**) |

### Pillar 5 — Seasons and Atmosphere
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| 4 time phases & 4 seasons (10-day each, 40-day cycle) | **IMPLEMENTED** | `time.ts` (`year` computed, currently unconsumed outside Journal header) |
| 4 weather types (sunlit/breezy/misty_morning/light_rain) | **IMPLEMENTED** *(partial depth)* | Winter snowfall/frost weather mapped to **Stage 4** |
| Lighting cycle & 5-species living songbirds | **IMPLEMENTED** | `environmentRenderer.ts`, `ambientBird.ts`, `plazaLamps.ts` (`BatchedMesh`, Entry 088) |
| Procedural audio (room-tones, weather beds, foley, UI, page-turn) | **IMPLEMENTED** | `audio.ts`; page-turn foley (PR #50) |
| Wildlife (butterflies, skep bees, 5-species birds) | **IMPLEMENTED** | `orchardMicroLife.ts`, `ambientBird.ts` |
| Seasonal NPC behaviors & greetings | **ENGINE-PRESENT / UNWIRED** | `SEASONAL_GREETINGS` unwired (`seasonalRotation.ts:208`); `residents.ts` has zero `seasons` schedule conditions (**Stage 1**) |
| Seasonal decorations / porch life | **IMPLEMENTED** | `builders/porchSeasonLife.ts`; seasonal interior dressing |
| Multi-year Festivals & plaza gatherings | **DEFECTIVE** *(Year-1 lock)* / **PROPOSED** | Year-1 boolean lock fixed in **Stage 1**; flexible multi-day plaza festivals in **Stage 3** |

### Pillar 6 — No Stressful Progression & Return Experience
| Item | Status | Evidence / next |
| :--- | :--- | :--- |
| Currency-free, anti-grind, zero-real-timer identity | **VERIFIED** *(ongoing discipline)* | `GAME_DESIGN.md:24,29,255-264`, Eight Design Principles |
| Save Export/Import (portability) | **IMPLEMENTED** | `storage.ts` + `PauseModal.tsx` — the previously dormant `onImportSave` wiring is now live (App import commit with §5.16 tombstone-before-overwrite; **Stage 2** Entry 100) |
| `navigator.storage.persist()` & Zero-Guilt Welcome-Back Digest (`C-05`) | **PARTIALLY IMPLEMENTED** *(persist: yes; digest: deferred)* | Best-effort `navigator.storage.persist()` wired at mount (`requestDurableStorage`, **Stage 2** Entry 100); the welcome-back digest remains **deferred** per the Stage 2 implementation authorization's explicit scope exclusions (`F-08` delivered; `C-05` digest rides a later campaign) |
| **Protect Principles 1–8 across all future work** | **ONGOING DISCIPLINE** | Guard against FOMO windows, collection checklist anxiety, & daily-flag bloat (`needDone_*`) |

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

## 8. Authoritative Implementation Sequence — Unified Five-Stage Lifelong World Plan

> **Governance Boundary:** `docs/design/LIFELONG-WORLD-DESIGN.md` defines the strategic vision and design principles. `docs/MASTER-ROADMAP.md` defines the authoritative implementation sequence, dependencies, priorities, and verified delivery status.

This **Unified Five-Stage Plan** is the **sole authoritative implementation sequence** for LITTLE SOMEWHERE, unifying the prior 2026-11-30 strategic audit steps (`Steps 1–7`) and narrative vision (`ST-0..ST-6`) into one dependency-ordered progression. The prerequisite foundation (**Trusted Trunk PR #57**, **Documentation Alignment**, **Spatial Consolidation Phases 0–3**, and initial Step 3 depth via `WORKLOG.md` Entries 084–090) is **VERIFIED** on `WorldState v13` (`1,393/1,393` tests).

This sequence is **not** authorization to begin coding all five stages or bypassing governance: every slice requires an 11-field implementation proposal (`docs/architecture/master-architecture/03` §8), owner coordination (`doc 04`), and verification/adversarial-review gates (`doc 08` §2).

### Authoritative Five-Stage Overview

| Stage | Canonical Name | Consolidated Audit / Strategy Mapping | Target Schema | Current Status (`2026-12-02`) |
| :--- | :--- | :--- | :--- | :--- |
| **Completed Foundation** | Pre-Stage Baseline (`PR #57` + `Entries 084–090`) | Former `Steps 1–2` + partial `Step 3` (`C-01`, `D-02`, `C-02`, `C-03 lite`, `C-04 UI`, Spatial `0–3`, Decor Studio, `12` Stamps, Daily Needs) | `v13` | **VERIFIED** (`1,456/1,456` tests at the restored trunk, `ed640ab`) |
| **Stage 1** | **Seasonal Rhythm & World Integrity** | Closes former `Step 3` (`C-04` multi-year/schedules/greetings, `C-03` expressive polish, `F-05`) + `ST-2`/`ST-3` early parity | `v13` (additive) | **IMPLEMENTED LOCALLY → TESTED** (`feat/stage1-seasonal-rhythm`, `Entry 099`: 1,516/1,516 tests, tsc clean, build green, smoke OK, adversarial review resolved, browser gameplay validated; pending owner merge decision) |
| **Stage 2** | **Memory, Persistence & World History** | Former `Step 4` (`F-06`, `F-07`) + `Step 5` (`F-08`, `C-05`) + `X-02` `migrations.ts` split | **`v14`** | **MERGED → VALIDATED** (`a1d0d9a` via PR #69, `Entry 100` + validation campaign 2026-12-04: **1,610/1,610** tests re-executed at the merge, all six gameplay scenarios live in a browser, live v13→v14 import migration, save gate reproduced; report committed at `download/stage2-validation/`. Deferred: `C-05` digest + `X-02` split ride with later campaigns) |
| **Stage 3 (interim read-side campaign)** | **Memory-Driven Living World** | Stage 2 validation report §9 priorities #1–#5 + #7 (the §9 read-side connections: Almanac Year-in-Review card, People-card biography line, three shared-experience echoes, pause-panel memory accounting, player moments → movement channel, ride-alongs D-1/D-2/D-3/D-4) | `v14` (no bump — `placeZoneId` is a pre-existing optional detail field) | **IMPLEMENTED LOCALLY → TESTED → REVIEWED (APPROVE)** (`feat/stage3-memory-driven-living-world`, `Entry 101`: **1,625/1,625** tests, tsc clean, build green, gate PASS, six browser scenarios + 15 evidence screenshots, zero console errors; pending owner merge decision. §9 #6 multi-year differentiation deferred as an investigation with design sketch) |
| **Stage 3** | **Traditions, Emergent Experiences & Discovery** | Multi-year plaza gatherings, Sunday Market, seasonal civic prep, `D-01`..`D-07`, `C-06`, `C-07`, `ST-1`/`ST-3` | `v14` / `v15` | **PROPOSED** *(blocked until Stages 1 & 2)* |
| **Stage 4** | **Long-Term Resident Lives & Creative Expression** | Year 2+ life chapters, seasonal wardrobes, free-form decor & photo wall via `spatial/`, winter snow weather (`ST-6` depth) | `v15` / `v16` | **IN PROGRESS** *(owner-directed override of the staging note — see §8 Stage 4; WP-A pursuit chapters MERGED via PR #71 (`v15` on main); WP-B seasonal wardrobes re-implemented on `feat/stage4-wpb-seasonal-wardrobe-recovery` from preserved evidence after the original branch was lost to a sandbox rebuild — 1,706/1,706, winter byte-identical, +9/+0 draw deltas, at the merge decision gate; canonical Stage 3 stays `PROPOSED` untouched)* |
| **Stage 5** | **Modular Content Pipeline & World Expansion** | Former `Steps 6–7`: `X-01`, `X-03`, `F-03`, `X-04`, `X-05`/`ST-4` Region Architecture, gated District 2 (`X-08`/`ST-5`) | `v16+` | **PROPOSED — Gated** *(blocked until Stages 2–3 & mobile/pipeline proof)* |

---

### Stage-by-Stage Execution Contracts

#### Stage 1 — Seasonal Rhythm & World Integrity *(Immediate Next Campaign)*
- **Purpose:** Close every Year-1 seasonal lockout and dangling hook so each of the 4 seasons changes neighborhood life visibly and enters Year 2+ without dead content or schedule amnesia.
- **Major Workstreams:**
  1. Remove Year-1 festival lockout in `attendFestivalAction` (`src/game/actions.ts:4936-4945`) and `deriveNextHint` (`src/game/journal.ts:1571-1582`) using year-scoped / repeatable records preserving Year-1 compatibility.
  2. Connect `SEASONAL_GREETINGS` (`src/game/seasonalRotation.ts:208-236`) into `src/game/dialogueEngine.ts` / topic modules (`0` orphans, zero-hyphen checked).
  3. Add optional `seasons?: SeasonType[]` filtering to `ScheduleSlot` / `ActivityCandidate` (`src/game/residents.ts:375-405`) so all `10` residents adapt routines seasonally while remaining 100% walkable.
  4. Ship Sora and Toby LR host parity (`activities.ts`, `invitations.ts` — one host per slice) and remaining expressive `C-03` hobby continuations.
  5. Remove verified dead runtime dependencies `@google/genai`, `express`, `dotenv`, `motion` (`package.json`, `F-05`) after confirming zero script/toolchain consumers.
- **Explicit Dependencies:** Builds directly atop the verified `WorldState v13` trunk (`PR #57`, `Entries 084–090`). No schema bump strictly required unless festival year-history arrays trigger early `v14` coordination with Stage 2.
- **Verified Existing Work:**
  - `src/game/time.ts` computes `year` (`Implemented & Verified`, unconsumed in gameplay);
  - `src/game/seasonalRotation.ts` exports `SEASONAL_FESTIVALS` (`4`) & `SEASONAL_GREETINGS` (`Engine-Present / Unwired`);
  - Festival Priority-1 HUD hint & Journal Attend UI shipped in `Entry 089` (`Implemented`, but **Defective** past Year 1 due to `sideFlags[fest.flagKey]`);
  - `C-01`, `D-02`, `C-02` (`SEASONAL_SLICE_TOPICS`), `C-03 lite` (`masteryEcho`), and `LR-1..LR-6` (`Verified`).
- **Remaining Work:** Multi-year festival attendance logic; `SEASONAL_GREETINGS` runtime wiring; seasonal `ScheduleSlot` matrices + `10×4×4×4` walkability verification; Sora/Toby LR proposals & slices; `F-05` dependency cleanup.
- **Blockers:** None technical (requires 11-field proposal + owner coordination per slice).
- **Do NOT implement yet:** `WorldState v14` schema migrations or Chronicle splitting (belongs to Stage 2 unless coordinated explicitly), Sunday Market (Stage 3), free-form `(x, z, yaw)` decor placement (Stage 4), or multi-district `REGIONS` expansion (Stage 5).

#### Stage 2 — Memory, Persistence & World History
- **Purpose:** Eliminate Year 2+ memory amnesia, silent collection regression, unbounded daily `sideFlags` growth, and fragile browser-storage risk while welcoming returning players warmly without guilt.
- **Major Workstreams:**
  1. Decouple `deriveCollections()` (`src/game/journal.ts:1505-1522`) Photographs and Fish Species from `world.memories` eviction via canonical deduplicated ID sets (`v14`).
  2. Split flat `world.memories` (`JOURNAL_MEMORY_CAP = 96`, `src/game/migrations.ts:162, 452-454`) into a protected Chronicle Milestone Shelf (`F-06`), rolling 96-entry Everyday Journal, and `almanac[year]` annual rollover summaries (`< 1 KB/year`).
  3. Add NPC biographical compaction (`npcBiographies[residentId]`, `F-07`) when `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` (`src/game/memories.ts:34, 415-430`) rotates entries out of the 14-slot buffer.
  4. Prune legacy `needDone_<residentId>_<day>` bloat (`src/game/residentNeeds.ts:215, 248`) into compact day-scoped state inside `advanceToNextDay`.
  5. Wire `navigator.storage.persist()` (`F-08` in `src/game/storage.ts`) and build the zero-guilt welcome-back digest (`C-05`, using storage-envelope `lastSavedRealMs` strictly isolated from simulation determinism).
  6. Modularize `src/game/migrations.ts` (`2,789` lines, `12` chained migrators) per-version behind `migrations-guard.test.ts` and `save-integrity.test.ts` (`X-02`).
- **Explicit Dependencies:** Guard tests (`migrations-guard.test.ts`, `save-integrity.test.ts`) MUST update first; disjoint preparation (`X-02` split, `navigator.storage.persist()`) may parallelize with Stage 1 under separate module owners (`doc 04`).
- **Verified Existing Work:** `src/game/storage.ts` JSON save export/import (`PauseModal.tsx`, `Implemented`); `buildMorningWakeLine` (`src/game/narrative.ts:420`, `Implemented`); `computeWorldSaveRevision()` (`Implemented`). Confirmed defects: `JOURNAL_MEMORY_CAP = 96`, `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6`, `deriveCollections` memory coupling, unpruned `needDone_*` keys, and zero `navigator.storage.persist()` call.
- **Remaining Work:** Full `WorldState v14` design proposal, v13→v14 backfill migrator (reconstructing canonical collections from surviving pre-v14 memories), `1,000`-day stress validation (`< 250 KB`), `F-07`, `F-08`, `C-05`, and `X-02` file split. *(Reconciled 2026-12-03, Entry 100: the v14 proposal, backfill migrator, 1,000-day UTF-8 gate validation, `F-07` biographies, and `F-08` persistence are IMPLEMENTED on `feat/stage2-worldstate-v14` — the gate measures 101,482 B at day 1,000, well under 256,000. Deferred per the implementation authorization's scope exclusions: the `C-05` welcome-back digest and the `X-02` `migrations.ts` file split, which ride with later campaigns.)*
- **Blockers:** Requires approved `WorldState v14` 11-field schema-bump proposal (`doc 07` §2).
- **Do NOT implement yet:** Compositional `D-07` reflection generation or Sunday Market (Stage 3 — depend on stable `v14` history), seasonal outfits / free-form decor (Stage 4), or `REGIONS` District 2 content (Stage 5).

#### Stage 3 — Traditions, Emergent Experiences & Discovery
- **Purpose:** Turn multi-year rhythms into living community rituals and deepen emergent resident storytelling and observational discovery inside the existing neighborhood before any map expansion.
- **2026-12-04 interim record (does not alter this contract):** the owner-authorized **Memory-Driven Living World** campaign (mission-named "Stage 3", `WORKLOG.md` Entry 101) landed the Stage 2 validation report's §9 read-side connections — the Almanac Year-in-Review card, the People-card biography line, the three missing shared-experience echoes, accurate pause-panel memory accounting, `placeZoneId` on player moments (movement channel), and ride-alongs D-1/D-2/D-3/D-4 — atop the proven `v14` history with **no schema bump**. The canonical Stage 3 contract below remains **PROPOSED** and its scope is unchanged; its traditions/discovery workstreams now build on a world whose summary layers are already player-visible.
- **Major Workstreams:**
  1. Transform seasonal festivals into flexible multi-day plaza gatherings (`"everything returns"`, zero FOMO windows) and introduce the currency-free **Sunday Market** (cadence/etiquette design spec first).
  2. Add recurring seasonal civic preparations building atop `COMMUNITY_SHELF_PROJECTS` & `COMMUNITY_STAGE_PROJECTS` with zero failure states (`npcCommunityDayTick` carries forward naturally).
  3. Ship clique outings (`deriveEmergentSocialGroups`), `D-07` compositional encounter reflections from `(speaker, sharedTags, zone, season, distortionFlavor)`, and playable multi-day follow-ups for `emergentStories.ts` (`C-01` currently Journal-only).
  4. Consolidate `DiscoveryDefinition` (`D-01` extending `exploration.ts`), quirks (`D-03`), hidden resident hobbies (`D-04`), rare compound moments (`D-05`), observational mysteries (`D-06`), player-owned outdoor garden bed (`C-06`), resident-initiated letters (`C-07`), and seasonal Field Notebook collection variants.
- **Explicit Dependencies:** **Strictly requires Stage 1** (multi-year festivals, seasonal routines) and **Stage 2** (`WorldState v14` Chronicle/Almanac & NPC biographies so multi-year traditions and `D-07` callbacks persist reliably).
- **Verified Existing Work:** `COMMUNITY_SHELF_PROJECTS` (`3`), `sorrel_garden` (`1`), `deriveEmergentSocialGroups` (`perceptions.ts`), `7` `emergentStories.ts` seeds wired in `journal.ts` (`C-01`), `exploration.ts` (`4` sites), `mail.ts` (`12` stamps), `encounterEcho.ts` (`D-02`), and `perceptionEcho.ts` (`3` topics).
- **Remaining Work:** Design specs + implementations for Sunday Market, flexible festival plaza presence, seasonal civic prep, `D-01`..`D-07`, `C-06`, `C-07`, Field Notebook UI, and `G8`/`G9` NPC intelligence extensions.
- **Blockers:** Depends on Stage 1 and Stage 2 completion.
- **Do NOT implement yet:** Year 2+ resident life-chapter mutations or free-form spatial decor placement (Stage 4), or new `REGIONS` districts / District 2 authoring (Stage 5).

#### Stage 4 — Long-Term Resident Lives & Creative Expression
- **Execution status (2026-12-04):** proceeding under the owner's Stage 4 campaign directive (sequencing override recorded in the campaign baseline report; canonical Stage 3 remains `PROPOSED` and untouched). **Delivered: WP-A — Year 2+ resident pursuit chapters** (`WorldState v15`, `WORKLOG.md` Entry 102, branch `feat/stage4-wpa-resident-pursuits`): authored 10-pursuit registry (3 season / 7 year cadence), witnessed stage turns at the single day seam, People-card pursuit line, 20 stage-turn echoes (golden 160 → 180), chronicle milestones, v14→v15 migration; both adversarial review gates passed. **In progress: WP-B — seasonal wardrobe accents** (scene-only, no schema). Deferred to later packages per the campaign: WP-C photo wall/keepsakes/home topics, WP-D year-aware tradition callbacks (the deferred WS-6 sketch), WP-F free-form placement.
- **Purpose:** Make Years 2–5 feel personally transformative for both the 10 residents and the player's home/yard without simulation chaos, economy loops, or mobile GPU spikes.
- **Major Workstreams:**
  1. Author structured Year 2+ resident pursuit chapters (`pursuitStage`, e.g., Pip's annual zine issues, Arthur's instrument projects) and zero-draw-call seasonal outfit palette/accessory accents.
  2. Expand Cottage & Porch Decor (`36` fixed presets today) into bounded free-form interior/yard placement (`(x, z, yaw)`) validated against doorways and NPC nav corridors via `src/game/spatial/` dynamic boxes (`JoltPhysics` audit Phase 5), plus framed album photo-walls.
  3. Add winter snowfall/frost weather depth (`environmentRenderer.ts`, `time.ts`), shared cooking/meals, and multi-year `almanac[year]` tradition callbacks.
- **Explicit Dependencies:** **Requires Stage 2** (`v14` Almanac & history durability) and **Stage 3** (recurring traditions, discovery/photo curation foundations).
- **Verified Existing Work:** `DecoratePanel.tsx` & `DECOR_CATALOG` (`36` presets across `9` slots with NW corner `SpatialBox` obstacle clearance, Entry 090), `4` basic weathers (`time.ts`), `photography.ts` (`15` subjects), `cottageInterior.ts` season dressing.
- **Remaining Work:** Resident pursuit state schemas, seasonal `CharacterRig` shared-palette variants, spatial clearance validators for multi-item placement, photo-wall texture curation, snow weather emitter/audio, and shared-meal cooking action.
- **Blockers:** Depends on Stage 2 (`v14`) and Stage 3 completion, plus `spatial/` Phase 5 dynamic-box audit clearance.
- **Do NOT implement yet:** District 2 map geometry, multi-region save partitioning, or new districts (`Stage 5`).

#### Stage 5 — Modular Content Pipeline & World Expansion
- **Purpose:** Harden authoring pipelines, type safety, mobile boot performance, and `REGIONS` partitioning cleanly **before** opening any second connected district ecosystem.
- **Major Workstreams:**
  1. Ship automated cross-reference content validator (`X-01`), closed union typed `sideFlags` (`X-03`), incremental strict TypeScript (`F-03`), and mobile bundle code-splitting/boot UX (`X-04`).
  2. Execute **`X-05` / `ST-4` Region Architecture** with **zero new map content** first (prove region-scoped bounds, state, & active-district scene mounting by migrating `Wild Hollows` / `willow_square`).
  3. Only after `X-01`..`X-05` pass and real-device mobile profiling verifies `<= 1,350` active WebGL draw calls and `< 400k` triangles, open the gated **`X-08` / `ST-5` First Connected District** via natural narrative links (never XP/friendship unlock gates).
- **Explicit Dependencies:** **Strictly gated on Stages 2–3**, `X-01`..`X-05` zero-content region proof, and real-device mobile WebGL profiling (`<= 1,350` draw calls).
- **Verified Existing Work:** `scripts/check_layer_boundaries.ts` (`93` game, `98` scene, `17` component files), `scripts/dialogue-topics-golden.json` (`134` topics), `BatchedMesh` plaza lamps (`1,297` baseline draw calls, Entry 088), `REGIONS` single-entry registry (`willow_square`, `worldMap.ts:60-66`).
- **Remaining Work:** `X-01`, `X-03`, `F-03`, `X-04`, `X-05`/`ST-4` zero-content proof, real-device mobile WebGL telemetry, then owner-approved `X-08`/`ST-5` District 2 proposal.
- **Blockers:** **Hard-blocked** on Stages 2–3, `X-05` zero-content verification, and mobile performance validation.
- **Do NOT implement yet:** **ALL Stage 5 features (`X-05` district split, `X-08` / `ST-5` District 2 content, or expanded population above 10 residents)** are explicitly gated off during Stages 1–4.

---

## 8A. Historical Reference — Superseded Six-Stage Product Staging (Archived Pre-2026-12)

> **STATUS: HISTORICAL / SUPERSEDED (preserved for continuity only — NOT the execution sequence).**
> Prior to the `2026-12-02` Unified Five-Stage Lifelong World Plan (`§8`), the roadmap used a six-phase capability grouping (`Historical Phases I–VI`). That structure is retired as an execution guide so agents never confuse `Historical Phase I..VI` with `Stage 1..5` in `§8`. Every item below is accounted for either as **VERIFIED / SHIPPED** or mapped cleanly to **§8 Stages 1–5** / **§7 Deferred**.

- **Historical Phase I — Finish Living Relationships *(COMPLETE — reconciled 2026-11-30)*:**
  - `LR-3` Clara's Morning Pastry (PR #45), `LR-4` Teaching & Shared Hobbies (`4acf2f3`), `LR-5` Arthur Copperwheel Workshop (PR #46), `LR-6` Barnaby Quiet Repair (PR #56) — **ALL VERIFIED / SHIPPED**. Remaining Sora & Toby host parity → **§8 Stage 1**.
- **Historical Phase II — Community Projects *(CORE COMPLETE — reconciled 2026-11-28)*:**
  - `3` `COMMUNITY_SHELF_PROJECTS` + visual rigs + social echo integration (PRs #41, #44, #49) + `sorrel_garden` (`communityProjects.ts`) — **VERIFIED / SHIPPED**. Recurring seasonal civic cooperation → **§8 Stage 3**.
- **Historical Phase III — Everyday Activity Expansion *(LARGELY SHIPPED — reconciled 2026-12-02)*:**
  - Gardening (`PRs #40, #42, #44, #47`), Fishing (`PRs #37–#38`), Photography (`15` subjects, `PhotoPanel.tsx`), Recipe Discovery (`PR #43`), Home & Porch Decor Studio (`36` presets, `Entry 090`) — **SHIPPED**. Shared cooking/meals & `D-01`..`D-06` Wild Hollows exploration → **§8 Stage 3**; free-form decor placement → **§8 Stage 4**.
- **Historical Phase IV — Living World Expansion *(MAPPED TO §8 STAGES 1–4)*:**
  - Core NPC Intelligence `S1–S6` (`PR #23`, `perceptions.ts`) — **MERGED**. Seasonal schedules (`Entry` target) → **§8 Stage 1**; clique outings & `D-07` reflections → **§8 Stage 3**; Year 2+ resident life chapters → **§8 Stage 4**; cast expansion beyond 10 → **§8 Stage 5**.
- **Historical Phase V — Seasons and Personal Expression *(MAPPED TO §8 STAGES 1–4)*:**
  - Festival UI (`Entry 089`, Year-1 locked today) & `SEASONAL_GREETINGS` wiring → **§8 Stage 1**; canonical collection durability → **§8 Stage 2**; multi-day festivals, Sunday Market, Field Notebook variants → **§8 Stage 3**; snow/frost weather, photo wall, free-form decor → **§8 Stage 4**; Pets → **§7 Deferred**.
- **Historical Phase VI — Long-Term Expansion *(MAPPED TO §8 STAGE 5 & §7 DEFERRED)*:**
  - Multi-district `REGIONS` (`X-05` / `ST-4` / `ST-5`) → **§8 Stage 5 (Gated)**; Optional Multiplayer Visits → **§7 Deferred**.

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
| `docs/design/LIFELONG-WORLD-DESIGN.md` | **SUPPORTING — strategic vision & design principles** | Defines the strategic vision (*"A World That Never Stops Becoming"*), the Nine Pillars of the Lifelong World, the Eight Non-Negotiable Design Principles, tiered `WorldState v14` architecture concepts, prohibited anti-patterns, and adversarial review. `docs/MASTER-ROADMAP.md` defines the authoritative implementation sequence, dependencies, priorities, and verified delivery status. |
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

> **Status: AUTHORITATIVE STRATEGIC DIRECTION (`2026-12-02`) — implementation governed by §8 Stages 1–5.** `docs/design/LIFELONG-WORLD-DESIGN.md` defines the strategic vision and design principles; `docs/MASTER-ROADMAP.md` (§8) defines the authoritative implementation sequence, dependencies, priorities, and verified delivery status. Individual 11-field proposals remain required before coding any stage.

LITTLE SOMEWHERE is designed to remain welcoming and rewarding across months and years (**"A WORLD THAT NEVER STOPS BECOMING"**), achieved strictly through **this game's own cozy identity**, never by copying competitive, monetary, timer-driven, or FOMO live-service mechanics. **Pillar 6 (No Stressful Progression) and the Eight Design Principles govern every long-term system.**

### Nine Lifelong World Pillars & Eight Design Principles (Summary)
- **The Nine Pillars of the Lifelong World:** *(1)* Cyclical seasons and traditions · *(2)* An endless creative canvas · *(3)* Emergent daily experiences · *(4)* Residents with long-term lives · *(5)* Permanent world history and memories · *(6)* Meaningful collections and discoveries · *(7)* A world that remembers player contributions (growing community) · *(8)* Meaningful return experiences · *(9)* Modular, expandable content architecture.
- **The Eight Design Principles:** *(1)* No artificial longevity (`Principle A`) · *(2)* No disposable history (`Principle D`) · *(3)* No meaningless progression (`Principle E`) · *(4)* No manipulative retention (`Principle B`) · *(5)* No unnecessary economy pivot (`Principle C`) · *(6)* Depth before size (`Principle G`) · *(7)* Preserve the established identity (`Principles F & H`) · *(8)* History creates meaning (`Principle D`).

- **Narrative progression & district safeguards (`00-LIFELONG-NARRATIVE-VISION.md`):**
  - Stories grow in richness (`Tier 1–6` internal model — never player-facing XP levels) while preserving standalone accessibility (`Narrative Web`).
  - District expansion (`REGIONS`, `X-05` → `ST-4`/`ST-5`) connects organically through world stories/relationships — never lockouts or level gates — only after mobile WebGL budgets (`<= 1,350` draw calls) and Stage 2–3 foundations clear.

### Historical ST Initiative Cross-Reference (Unified into §8 Stages 1–5 — NOT a Separate Execution Sequence)

| Initiative | Purpose | Authoritative §8 Stage Mapping |
|---|---|---|
| **ST-0** Narrative & Lifelong-Game Audit | Evidence-based audit of narrative, progression, district readiness | **Evidence base delivered** (`2026-11-30` Audit + `2026-12-02` `LIFELONG-WORLD-DESIGN.md`) |
| **ST-1** Narrative Architecture & Narrative Web | Scalable story lifecycle, compositional echoes, authoring standards | **Stage 3 — Traditions, Emergent Experiences & Discovery** (`D-01`, `D-07`, emergent threads) |
| **ST-2** Early-Game Story Excellence | Welcoming, memorable, non-tutorialized first experience | **Stage 1 — Seasonal Rhythm & World Integrity** (`C-04`, Sora/Toby LR parity) |
| **ST-3** Narrative Interconnection | Cross-story, activity, festival, and resident memory connections | **Stage 1 & Stage 3** |
| **ST-4** District Expansion Architecture | Region-scoped state/navigation/render architecture (`X-05`) | **Stage 5 — Modular Content Pipeline & World Expansion** (`X-01`..`X-05` zero-content proof) |
| **ST-5** First Future District Expansion | First evidence-based connected neighborhood (`X-08`) | **Stage 5 — Modular Content Pipeline & World Expansion** (gated on `X-05` + mobile profiling + owner sign-off) |
| **ST-6** Lifelong Narrative Content Pipeline | Year 2+ life chapters, traditions, & content-validation tooling | **Stage 4 & Stage 5** (`X-01`..`X-03`) |

**Dependency note:** Execution order is strictly governed by **§8 (Stage 1 → Stage 2 → Stage 3 → Stage 4 → Stage 5)**, preserving `docs/MASTER-ROADMAP.md` as the single authoritative roadmap.

### Exploratory district concepts (NOT APPROVED — examples only)

Six exploratory concepts (A — Home Neighborhood; B — Green District; C — Cultural; D — Waterside; E — Highland; F — Town Center) are documented in `docs/architecture/lifelong-narrative/00-LIFELONG-NARRATIVE-VISION.md` §9 as **exploratory examples only — NOT approved map plans, fixed names, geography, sequencing, or commitments to build**. Future district selection emerges from ST-4/ST-5 evidence-based planning. **Do not rename existing areas** (verify `willow_square`, Fern Hollow, Wild Hollows in the repository first).

### Guardrails for future agents

Any agent proposing narrative, story, or district work must: read this section + the full-vision doc first; audit existing narrative content before creating new stories (ST-0 discipline); respect the active execution stage (`§8 Stages 1–5`); **not independently invent** district progression, story tiers, content economies, or story architecture without design/roadmap review; preserve Pillar 6; validate mobile performance before district proposals; and use evidence for all claims.

---

## 13. Final

LITTLE SOMEWHERE must remain LITTLE SOMEWHERE. The goal is not to build the largest possible neighborhood or accumulate the most features. The goal is to build a neighborhood that feels like somewhere people genuinely live — a place where residents have their own lives, where relationships develop naturally, where ordinary activities become memorable experiences, where the environment remembers what happened, and where the player gradually feels that they belong.

**Preserve the vision. Respect the existing implementation. Establish one authoritative roadmap. Make the next development steps unmistakably clear.**
