# Stage 4 Investigation Report — Long-Term Resident Lives & Creative Expression

**Repository:** `desurfofficial-ship-it/Little-somewhere`
**Mission:** Read-only investigation, design & implementation planning for Stage 4 of the Unified Five-Stage Plan
**Reported:** 2026-12-04
**Investigation baseline:** `origin/main` = `d9d6ff4` (merge of PR #70)
**Report status:** INVESTIGATION ONLY — no implementation, no branch, no commit, no push, no PR. This report stops at the decision gate.

---

## 0. Executive summary

LITTLE SOMEWHERE enters Stage 4 with an unusually strong, already-verified foundation: the daily simulation loop (memory → movement → dialogue → journal) and the annual scaffold (year counter, Almanac roll, Year in Review, year-scoped festivals) are **implemented, tested, and player-visible**. What the world structurally lacks for Years 2–5 is:

1. **Any persisted resident-side growth.** No `pursuitStage` / `lifeChapter` / hobby-mastery state exists anywhere in `src/game` (verified by grep). After the 6 storylines and LR-1..LR-8 complete, all 10 residents repeat identical routines forever. This is the single largest gap against the Stage 4 mission ("residents whose lives develop meaningfully over extended play").
2. **Any year-aware behavior beyond festivals.** The `DialogueCondition` vocabulary has a `seasons` term but no year/almanac term; Year 2 identity today lives almost entirely in one Journal card (Year in Review) plus repeatable festival attendance.
3. **Showcase surfaces for creations that already exist.** 16 items are shelf-displayable but only 9 have 3D meshes (7 display to nothing); photographs persist as canonical identity but there is no wall/gallery presentation and no bitmap store by design; decor state (`decor_slot_*`, `decor_customized_once`, `getDecorSummary`) has **zero dialogue consumers** — nobody ever reacts to the player's home.
4. **A player-owned growing space.** `GardenDef.ownerId` already reserves `'player'` (`gardens.ts:58`), the plot lifecycle kernels are explicitly shared (`gardens.ts:167-221`), and the scene rig builder is registry-driven — but no player bed is registered. (Note: the player outdoor bed is **C-06 in the canonical Stage 3 contract**, see §1.3.)
5. **A return warm-up.** The C-05 welcome-back digest remains deferred (verified absent); a returning player resumes mid-day with only the wake line.

The spatial layer supports exactly **one** dynamic obstacle (`extraBox?: SpatialBox | null` on all four kernels, `spatial/query.ts:37/96/121/150`), with no yaw support, no placement validator, and no persisted placement records — so **bounded free-form decor placement is not implementable without a dedicated spatial audit slice** (the roadmap already names "spatial/ Phase 5 dynamic-box audit clearance" as a Stage 4 blocker).

**Recommended Stage 4 shape (details in §7/§14):** four bounded work packages on the current `v14` schema — (A) Year 2+ resident pursuit chapters [requires one schema decision], (B) zero-draw-call seasonal wardrobe accents, (C) creative-expression completion (photo wall + keepsake meshes + home-reactive dialogue), (D) year-aware tradition callbacks via the already-drafted WS-6 condition sketch — plus one separately-authorized garden slice (design delivered in §6) and two explicitly deferred items (free-form placement; canonical Stage 3 scope).

---

## 1. Actual repository and Stage 3 merged baseline

### 1.1 Git state (established live, not assumed)

| Item | Value |
|---|---|
| `origin/main` HEAD | **`d9d6ff4`** — "Merge pull request #70 from desurfofficial-ship-it/feat/stage3-memory-driven-living-world" |
| Latest merged PR | **PR #70**, merged **2026-12-04**, CI check "test + lint + build + boundary" **passed** (verified on the GitHub PR page) |
| Prior merges | PR #69 = Stage 2 `WorldState v14` (`a1d0d9a`); PR #68 = Stage 1 Seasonal Rhythm (`bcc722c`) |
| Local checkout at investigation start | branch `feat/stage2-worldstate-v14` @ `55bf2d6` (stale), local `main` @ `2c83f26` (stale), working tree clean |
| Investigation action taken | `git fetch origin` + **detached checkout to `origin/main` (`d9d6ff4`)**. No file was modified; working tree stayed clean throughout; no branch/commit/push was created. Disclosed for full transparency. |
| `WorldState` schema | `CURRENT_SCHEMA_VERSION = 14` (`src/game/migrations.ts:157`) |
| Working tree at report time | clean, detached at `d9d6ff4` |

### 1.2 Verification baseline re-executed during this investigation

| Gate | Command | Result |
|---|---|---|
| Unit tests | `npm test` | **1,625 / 1,625 pass, 0 fail** (re-run locally at `d9d6ff4`, 2026-12-04) |
| TypeScript | `npm run lint` (`tsc --noEmit`) | **0 errors** |
| Layer boundaries | `npx tsx scripts/check_layer_boundaries.ts` | **green** — 98 game / 98 scene / 17 component files; only the pre-existing sanctioned W5 `journal.ts` note |
| Save-size gate | (from Stage 3 record, Entry 101) | PASS — day-1000 high-activity **102,053 B < 256,000** (60.1% headroom) |
| Production build / CI | not re-run locally | CI on PR #70 green (verified on GitHub); `npm run build` green per Entry 101 |

Not executed during this mission (read-only constraints, and not needed for planning): headless browser capture, long-run stress re-run.

### 1.3 Scope reconciliation — what "Stage 3 merged" actually means (load-bearing for Stage 4)

The Stage 3 mission delivered the owner-authorized **"Memory-Driven Living World" interim read-side campaign** (mission-named "Stage 3", `WORKLOG.md` Entry 101): Almanac Year-in-Review card, People-card biography line, three shared-experience echoes (Sora/Clara/Toby; golden 157→160), accurate pause-panel memory accounting, `placeZoneId` movement channel, ride-alongs D-1/D-2/D-3/D-4. That campaign is what PR #70 merged.

**The canonical Stage 3 contract — "Traditions, Emergent Experiences & Discovery" (`docs/MASTER-ROADMAP.md` §8) — remains PROPOSED and is NOT implemented.** Verified absent from code:

- **Sunday Market**: 0 matches in `src/` (design-proposal only, `LIFELONG-WORLD-DESIGN.md:320,339`; `GAME_DESIGN.md` §8.4 marks cadence "UNDECIDED").
- **Multi-day plaza festival gatherings, seasonal civic prep**: absent (festivals are still a Journal Attend button + memory).
- **D-01..D-07** (DiscoveryDefinition consolidation, quirks, hidden hobbies, compound moments, observational mysteries, D-07 compositional encounter reflections): absent.
- **C-06 player-owned outdoor garden bed**: absent from code (docs-only references; `gardens.ts` has exactly 5 registered beds, none player-owned).
- **C-07 resident-initiated letters**: the roadmap contract lists it as Remaining Work. What *does* exist is the 12-letter / 12-stamp Postal Desk (`mail.ts`, close-the-loop campaign, Entry 096) — a related but distinct surface. The roadmap's C-07 (proactive, relationship-keyed resident outreach) is not shipped.

Two Stage 3-adjacent items were explicitly **deferred with records** and are Stage 4-relevant carry-forwards:

- **WS-6 multi-year differentiation** (Stage 2 validation §9 #6): deferred **with a concrete design sketch** in the Stage 3 final report — extend `requiresNpcMemory` with an optional `fromPriorYear: true` flag (pure RNG-free read of `m.createdDay` vs `yearOfDay(world.day)`), then author one reflection per resident-festival pairing that already has a memory row. Zero new persisted fields. (§7 WP-D adopts this sketch.)
- **C-05 welcome-back digest** (Stage 2 scope exclusion, "rides with later campaigns"): verified absent; design sketch exists (`LIFELONG-WORLD-DESIGN.md:283`).

Stage 3's canonical contract also fenced two items **out** of Stage 3 and into Stage 4: "Year 2+ resident life-chapter mutations or free-form spatial decor placement (Stage 4)" (`MASTER-ROADMAP.md` §8 Stage 3 "Do NOT implement yet"). Those are squarely Stage 4 candidates.

**Governance implication:** the roadmap's Stage 4 contract says "Requires Stage 2 (**merged**) and Stage 3 (recurring traditions, discovery/photo curation foundations) **+ spatial/ Phase 5 dynamic-box audit clearance**." Stage 2 is merged; the interim Stage 3 read-side campaign is merged; **the canonical Stage 3 traditions/discovery layer is not built.** §8 maps every Stage 4 work package against this honestly: none of the recommended packages *depends* on Sunday Market/plaza gatherings; the one overlap is C-06 (player garden bed), which is canonically Stage 3 scope — implementing it under Stage 4 requires the owner to explicitly acknowledge the scope move (§6.4, §14).

---

## 2. Current architecture and relevant gameplay systems (map of what Stage 4 builds on)

All citations refer to `d9d6ff4`. Three-layer architecture (pure `src/game` / `src/scene` / `src/components`) is intact and enforced by `scripts/check_layer_boundaries.ts`.

### 2.1 Simulation & time
- **Calendar:** 40-day year (4 seasons × 10 days), `DAYS_PER_SEASON = 10` (`time.ts:7`); `getSeasonForDay(day)` returns `{ season, dayOfSeason, year }` (`time.ts:36-51`); parallel `yearOfDay()` (`chronicle.ts:389-392`). Day phases 6:00 AM–9:30 PM across morning/afternoon/golden/dusk.
- **Weather:** exactly 4 types (`WeatherType = 'sunlit'|'breezy'|'misty_morning'|'light_rain'`, `types.ts:477`); deterministic daily roll `rollWeatherForDay(simSeed, day)` (`environment.ts:141-149`); no winter/snow weather type — winter exists as **particle flurries + frost dressing** (`environmentRenderer.ts:57-64` `shouldShowAmbientDrift`, water ice edge `waterShaders.ts:156`, interior/exterior frost rigs).
- **Resident scheduling:** `ScheduleSlot` per phase (`types.ts:382-388`); Stage 1 added `seasonalSchedule` overrides (3 of 10 residents: Mina/Sora/Rowan, `residents.ts:202-222/408-429/680-714`) and `onlySeasons` activity extras (8 of 10; Arthur and Mina have none, `residents.ts:785-792`). `getResidentScheduleSlot` resolves reconciled-beat → seasonal → default (`residents.ts:731-767`). **No year-aware routine exists** (no `minYear` anywhere).
- **Activity selection:** `selectActivityForResident` (`simulation.ts:419-698`) — multiplicative scoring over zone affinity, graded needs, emotion, companion bias (confidant proximity ×1.12), **place-affinity memory channel** (Stage 3, `computePlaceAffinityBias` ±0.30, `memories.ts:384-414`), seeded jitter, repeat suppression, crowding. RNG draw count/order is pinned by twin-replay tests.

### 2.2 Relationships, memories, dialogue
- **Player↔resident:** `world.playerRelations` (affinity 0..100, reliability, daily caps), tiers `stranger→acquaintance→friendly→close→kindred` (`relationships.ts:38-45`); development via talk (cap 20/day), gifts, story milestones.
- **Resident↔resident:** `NpcNpcRelation` (affinity/tension/`sharedTags`/`familiarity`/`encounterCount`), tiers up to `confidant` (affinity ≥65 AND tension <10 AND familiarity ≥2); 10 authored baseline bonds incl. the arthur:clara rift; autonomous encounters with firsthand + witness memories, friction rolls, gossip propagation (2-hop, confidence decay, 5 distortion flavors) — all deterministic.
- **NPC memories:** 14-slot buffer per resident, `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6`, score-based eviction **with fold-before-evict into `npcBiographies`** (durable v14 field, display-only by contract, `types.ts:905-921`).
- **WorldState history tiers (v14, all shipped):** `world.memories` (96-cap rolling journal), `world.chronicle` (512-cap milestone shelf, append API + classification table `chronicle.ts:39-111`), `world.almanac[year]` (≤200 entries, `<1 KB`/year, rolled at the single `advanceToNextDay` seam, `storage.ts:1021-1027`), canonical `world.collections { photos ≤15, fish ≤5 }` (registry-validated, self-healing).
- **Dialogue:** 160 golden topics across the append-only registry; `DialogueCondition` vocabulary enumerated at `types.ts:1061-1168` (includes `seasons`, `requiresNpcMemory {tag|tags|id, provenance, maxDaysOld, unmentionedOnly, subjectPlayer, subjectResidentId}`, `requiresWitnessedEvent`, `requiresNpcPerception`, `requiresTeachingKnown`, `requiresResidentNeed`, …). **No condition reads a year or the almanac** (verified). Echo families: shared-visit (Stage 3), encounter, perception, mastery (7), accomplishment (2), photo, garden, fishing, community, gossip, seasonal (SEASON_TOPICS 8 + SEASONAL_SLICE_TOPICS 4). `SEASONAL_GREETINGS` is wired into greeting bubbles (`simulation.ts:136-144`; Stage 1 record confirms — the older Entry 096 "unwired" line is historical).

### 2.3 Player actions & creative systems
- **Decor:** 9 slots × 4 options = **36 items** across 4 categories, interior (7 slots) + porch (2 slots) (`decorating.ts:277-747`, pinned `decorating.test.ts:33-34`); unlock predicates read lived progress (harvests, first-cooks, met neighbors, photos…); placement persists as `sideFlags decor_slot_<slotId>` (flag **deleted** on revert-to-default; zero schema footprint); scene renders pre-built variant groups by **visibility swap** (`cottageDecorations.ts:624-670/924-943`), zero per-frame allocation. One dynamic collision box exists (`getActiveDecorCornerObstacle`, hardcoded AABB, cottage-only).
- **Cottage:** 7 interactables (door/hearth/table/shelf/desk/planter/bed), vase flora (3 ids), keepsake shelf cap 5 with ownership gate + sanitizer, season dressing rig, home mementos + progression tiers (visual-only). **Residents never enter the cottage** (`cottage.ts:170-173` pin) and invitations hard-exclude it (`invitations.ts:486-489`).
- **Photography:** 15 subjects / 4 categories, capture writes canonical `collections.photos` + chronicle row + keepsake grant (once) + witness memories; album UI is **text cards** (no bitmaps are persisted anywhere — deliberate).
- **Gardening:** greenhouse (4 pots, 6 crops, sow→water→harvest, rain-free watering, winter dormancy, nothing ever dies) + 5 outdoor beds (player may water any bed; plant/harvest only resident/community-owned by design guards) + garden-share reciprocity (deterministic ~15% NPC→player crop gift, `gardens.ts:340-376`) + sorrel_garden 3-stage community project + 13 recipes with ingredient-discovery loop + 6 seed items with per-bed discovery grants and sustainable seed-return.
- **Community:** 3 shelf projects (any-of item goals, keepsake rewards, permanent world flags, `npcCommunityDayTick` 0.25/day per resident, **never the finishing touch**) + 1 stage project. **Nothing recurs after completion** (verified; almanac's `projectsCompleted` is a "degenerate column" per `chronicle.ts:336-342`).
- **Mail:** 12 stamps, 12 one-time letters with 2-tone replies, outgoing greeting postcards (once per resident per day). No recurring incoming mail.
- **Practice & mastery (player-side):** 10 everyday practices with lifetime counters and **label-only tier ladders** (`everyday.ts:59-161`); 7 one-shot mastery milestones → mastery echo topics. Tiers unlock no behavior (by design "expressive, never numeric").
- **Teaching:** 3 knowledge ids (`nora_featured_reading`, `arthur_escapement_basics`, `barnaby_quiet_repair`) each with a single one-shot teaching topic.
- **Storylines:** 6 three-stage storylines; completions are **terminal** (cooldowns apply only pre-completion, `storylines.ts:625-626`); epilogue topics retire once told. Pip's zine is "Issue #1" forever.
- **Emergent stories:** 7 derive-only seed families surfaced as Journal whispers + People-card chapter/bond lines; **no state, no follow-ups** ("Nothing here writes state, spawns quests, starts timers", `emergentStories.ts:32-36`).
- **Social cliques:** `deriveEmergentSocialGroups` persists `world.npcSocialGroups` but **no UI reads it** — simulated depth with no player surface.

### 2.4 Return/persistence
- `navigator.storage.persist()` (F-08) called at mount; JSON export/import with preview-first + future-schema refusal; tombstone backup + "Restore previous save" (D-3, preview-first). **C-05 welcome-back digest: absent.** No real-world timestamp is consumed by gameplay (`lastSavedRealMs` design-only). Pause panel shows Day / Neighbors / Moments recorded / Word heard.

---

## 3. Evidence-based assessment of the investigation areas

Classification vocabulary (per mission §5): **(1)** Already implemented and working · **(2)** Implemented but not sufficiently player-facing · **(3)** Partially implemented · **(4)** Dormant or disconnected · **(5)** Missing · **(6)** Not recommended.

### 3.A Long-term resident lives

| Capability | Class | Evidence |
|---|---|---|
| Resident identity & personality (10 residents, traits, temperament, appearance, prop, voice raw material) | 1 | `ResidentDefinition` `types.ts:401-426`; `RESIDENTS` `residents.ts:16-718`; `favoriteThing` consumed by dialogue (`dialogueEngine.ts:810`, `gossip.ts:208`) |
| Daily schedules, needs, emotions, weather/rain behavior | 1 | `simulation.ts:419-779`; `residentNeeds.ts` (3-4 residents/day, no-punishment contract) |
| Seasonal routine variation | 1 (partial coverage) | Stage 1: 3/10 `seasonalSchedule` overrides + 8/10 `onlySeasons` extras; **Arthur & Mina have no seasonal variant**; no year dimension |
| Player↔resident relationships (tiers, affinity, reliability, gift tiers, daily caps) | 1 | `relationships.ts:38-45, 327-444`; `inventory.ts:1054-1082` |
| Resident↔resident bonds, familiarity, confidant tier, encounters, friction, gossip, perceptions | 1 | `relationships.ts:191-209, 465-496`; `simulation.ts:1460-1707`; `memories.ts:1220-1392` |
| NPC memory depth (firsthand/witness/heard, provenance, caps, decay) | 1 | `memories.ts:34-53, 416-516` |
| Durable biographies (v14 fold) | 1 as storage; **2 as experience** | `types.ts:905-921`; one static line per resident on the People card (`journal.ts:1007-1012`); display-only contract bars behavioral use |
| **Resident pursuits / evolving hobbies / life chapters (`pursuitStage`)** | **5 — Missing** | grep for `pursuit|lifeChapter|hobby|mastery(NPC)` across `src/game`: 0 matches; roles/favoriteThings static forever |
| Storyline afterlife (replay, anniversaries, "next issue") | 5 (terminal today) | `storylines.ts:625-626`; epilogues retire once (`dialogue/events/epilogues.ts:16-144`) |
| Multi-year relationship evolution beyond `kindred` | 3 | affinity caps at 100/5 hearts; no post-kindred deepening; emergent `shared_tradition` seed counts visits only (`emergentStories.ts:189-207`) |
| Long-term NPC↔NPC arcs (new feuds/reconciliations across years) | 3 | one authored rift with terminal reconciled state; friction loop is day-scale |
| Year-aware dialogue / tradition callbacks | 5 | no year/almanac condition term (`types.ts:1061-1168` verified); WS-6 sketch drafted, unimplemented |
| Player influence on residents (gifts, shared activities, movement channel, needs) | 1 | 6 `SHARED_ACTIVITIES` (`activities.ts:108-386`); `computePlaceAffinityBias` (`memories.ts:384-414`); need-matched gifts (`actions.ts:5027-5030`) |
| Seasonal appearance variants | 3 | winter knit kit exists at scene layer (`winterKnits.test.ts`); no other seasons; no accessory progression |
| Social groups (cliques) player-facing surface | 4 (dormant) | `perceptions.ts:214-321` persists groups; no UI consumer |

**Bottom line A:** the *daily* life loop is deep and pinned; the *long-term* life loop is almost entirely missing. The one structural insertion point for growth is a compact persisted per-resident record + the existing schedule/topic read-sides.

### 3.B Personal spaces and creative expression

| Capability | Class | Evidence |
|---|---|---|
| 9-slot × 36-item decor (interior + porch), live 3D swap, unlock-by-lived-progress | 1 | `decorating.ts:277-747`; `cottageDecorations.ts:624-670`; pinned by tests |
| Decor persistence & sanitizer safety | 1 | `sideFlags` ride + read-time validation (`decorating.ts:788-798`); day-keyed GC never touches decor keys |
| Cottage stations (vase/hearth/shelf/desk/planter/bed) | 1 | `actions.ts:2484-2588` |
| Keepsake shelf display | **3** | 16 items are shelf-displayable; **only 9 have meshes**; 7 display as invisible no-ops (`cottageInterior.ts:1139-1149` vs `inventory.ts:90-350`; SK-17 pins the no-crash behavior) |
| Photography capture + canonical album | 1 | `photography.ts:316-495`; `collections.photos` |
| Photo album presentation | 2 | text+swatch cards only (`PhotoPanel.tsx:238-280`); no rendered images anywhere (no bitmap store — deliberate constraint) |
| **Wall-hanging / photo wall / gallery** | **5 — Missing** | only 1 framed keepsake leans on the shelf sideboard (`cottageInterior.ts:1119-1133`); `north_wall_art` slots are static catalog art |
| **Free-form placement (x, z, yaw), multi-item obstacles, placement validator** | **5 — Missing** (and gated) | all four spatial kernels accept a single optional AABB `extraBox` (`spatial/query.ts:37/96/121/150`); no yaw/OBB; no persisted placement records; wired only for cottage interior |
| Resident reaction to the player's home | 3 | home-state topics exist for shelf **count**, kettle, vase, bake (`dialogue/everyday/home.ts:84-189`) — the only NPC dialogue reading home state; **zero consumers of decor state** (`decor_slot_*`/`getDecorSummary` grep: scene + journal card only) |
| Residents visiting the cottage | 5 (by explicit design pin) | `cottage.ts:170-173`; `invitations.ts:486-489` hard-excludes cottage |
| Seasonal dressing of cottage/porch (world-driven) | 1 | `cottageInterior.ts:2003-2022`; `porchSeasonLife.ts:56-61` |
| Progress-derived home mementos & tiers | 1 (visual-only) | `cottageInterior.ts:2060-2082`; `progressionVisuals.ts` |

**Bottom line B:** the decor *catalog* is complete and safe; the *expression ceiling* is low — one fixed frame per slot, no arrangement, no gallery, no social acknowledgment. The "creative identity through spaces" mission goal is today met only by 36 preset swaps + 5 shelf slots.

### 3.C Garden-building design inputs (full design in §6)

| Capability | Class | Evidence |
|---|---|---|
| Plot lifecycle kernels (sow/water/harvest/nightly growth), shared greenhouse↔gardens | 1 | `gardens.ts:167-221` ("shared with greenhouse"); `greenhouse.ts:277-311` |
| Registry-first garden definitions (5 beds; **`ownerId: 'player'` reserved but unused**) | 1 | `gardens.ts:50-120` (verified: clara/nook/pond-iris/beeline/compost — no player bed) |
| Seasonal & lush yield bonuses, seed-return sustainability, ingredient→recipe discovery | 1 | `actions.ts:3335-3341`; `seasonalRotation.ts:94-104`; `inventory.ts:482-696` |
| NPC tending + garden-share reciprocity + witness echoes | 1 | `gardens.ts:311-439`; `gardens.test.ts:932-1063`; `gardenEcho.ts` |
| Scene rig builder (registry-driven, merged geometry, per-stage groups, winter dormancy) | 1 | `gardenBed.ts:72-373` (budget documented in-file); `botanicalCatalog.ts` crop-accurate geometry |
| Player-owned outdoor bed (**C-06**) | **5 — Missing** (canonical Stage 3 scope) | docs-only: `MASTER-ROADMAP.md:164/247`; no code |
| Free-form garden *building* (layout editing, placed planter objects) | 5 — gated behind the same spatial gap as §3.B | single `extraBox` kernel; no placement system |
| Exterior "yard" SpatialZone | 5 | `spatial/zones.ts` covers the 5 interiors only; exteriors use worldMap collision/prop tables |

**Bottom line C:** a player garden is a *cheap extension* of finished architecture (registry entry + authored anchor + existing kernels/rigs), while garden *building* (free-form layout) inherits the full spatial/PH-5 cost. Reuse is the clearly correct architecture.

### 3.D Creative progression & showcasing

| Capability | Class | Evidence |
|---|---|---|
| Collections card (7 rows; canonical photo/fish truth post-v14; rows are a clean literal — new rows are cheap) | 1 | `journal.ts:1547-1601`; `collections.test.ts:32-44` |
| Chronicle milestone shelf + "Kept in the neighborhood record" marker | 1 | `chronicle.ts:39-111`; `journal.test.ts:1064` |
| Year in Review card (Almanac read-side) | 1 (single surface) | `journal.ts:1621-1656`; `JournalDrawer.tsx:1209-1259` |
| Photography as expression (capture, album, witness echoes, mastery) | 1 | `photography.ts`; `photoEcho.ts:76-187` |
| **Showing creations to residents (show a photo, gift a crafted item, invite appreciation)** | **5 — Missing** | no "show photo" code path (grep: zero); gift thanks exist only for giftable items (`celebrations.ts:140-211`) |
| Craft verbs for the player (cook 13 recipes, knead, tea rituals, workshop admiration) | 1 | `actions.ts:4505-4655, 3632-3762, 1147-1214`; `copperwheel.ts` |
| Zine / music stand / watch / herb crate as *player creations* | 3 | world responds (scene props, echoes, keepsake) but the player never "makes" them — they advance via dialogue/storyline choices |
| Mastery/accomplishment acknowledgment | 1 | `masteryEcho.ts` (7 topics), `accomplishmentEcho.ts` (2) |
| Milestone framing (isMilestone marker, progression visuals, resident tokens) | 1 | `journal.ts:856/874`; `progressionVisuals.ts:44-110` |
| Noncompetitive appreciation surfaces (noticeboard, community shelves, letters) | 3 | noticeboard is view-only (player cannot post); community contributions one-shot; mail is reply-only |

**Bottom line D:** collection *tracking* is excellent and extensible; appreciation *loops* (show → response → memory) are the missing half. Any new milestone id must join the chronicle golden classification table or `chronicle.test.ts:81` fails loudly (a helpful guard, not a blocker).

### 3.E Long-term engagement

| Capability | Class | Evidence |
|---|---|---|
| 40-day year / seasons / phases / 4-weather roll | 1 | `time.ts`; `environment.ts:141-149` |
| Winter atmosphere (flurries, frost, winter audio bed, ice-sheen pond) | 1 (visuals); no ground-snow layer / no winter weather type | `environmentRenderer.ts:57-64, 808-809`; `waterShaders.ts:156` |
| Multi-year festivals (year-scoped attendance, year memory ids, recurring priority-1 hint) | 1 | `seasonalRotation.ts:218-255`; `actions.ts:5115-5191`; `journal.ts:1671-1687` |
| Seasonal pools (fish/bakes/crops/forage) + greetings + SEASON_TOPICS | 1 | all wired (§2.1) |
| Almanac roll + Year in Review | 1 | `chronicle.ts:322-419` |
| **Year-aware content beyond festivals (dialogue, letters, hints, anniversaries)** | **5 — Missing** | the Year card is the *only* year-differentiated surface (§9 #6 explicitly deferred) |
| Return experience (persist, export/import, restore, memory accounting) | 1 (persist/restore) | `storage.ts:952-968, 342-380`; `PauseModal.tsx:212-323` |
| C-05 welcome-back digest | 5 (deferred with design sketch) | verified absent; `MASTER-ROADMAP.md:214/284` |
| Community cadence after completion | 5 | verified: nothing recurs post-completion; `npcCommunityDayTick` skips completed projects (`community.ts:771-772`) |
| Emergent multi-day follow-ups | 5 (by design, Stage 3 scope) | `emergentStories.ts:32-36` |
| Recurring incoming mail / seasonal letters | 5 | outgoing postcards only (`mail.ts:653-655, 1073-1097`) |
| Restore-previous-save dedicated test coverage | 4 (partial) | tombstone *write* tested; `inspectBackupSavePayload`/restore flow has no dedicated test (matches only `storage.ts` + `PauseModal.tsx`) |

---

## 4. Existing capabilities worth preserving (do-not-break register)

1. **Determinism discipline** — seeded `hashSeed`/`mulberry32` everywhere, RNG draw-order pins in `selectActivityForResident`, twin-replay byte-identical tests, zero `Date.now()` in simulation. Every Stage 4 addition must re-derive rather than roll freely.
2. **The v14 memory tiers** — chronicle append API + golden classification table, almanac single-seam rollover, canonical collections, biography fold. Stage 4 additions must use these containers, not invent new ones.
3. **The dialogue governance stack** — append-only golden registry (160 topics + justification file), zero-hyphen craft (`skills/cozy-character-dialogue/SKILL.md`), anti-omniscience gates (D2: speaker-ledger-only), `unmentionedOnly` + mention-retirement so nothing repeats forever, context-boost ceiling 5.
4. **The echo pattern** — action → memory row (tagged) → gated echo topic → `markMemoryTagsMentioned` retirement. This is the proven template for any new appreciation/reaction loop.
5. **Decor architecture** — prebuilt variant groups + visibility swap (zero per-frame allocation, Day-1 parity pinned), sideFlags persistence with revert-deletes-flag, unlock-by-lived-progress predicates (no currency).
6. **Garden/plot kernels and registry-first pattern** — shared lifecycle functions, registry-validated sanitizers, rigs built from `GARDENS` + `PROP_INTERACTABLES`.
7. **Caps & budget guards** — save-size gate (102,053 B at day-1000 vs 256,000), chronicle 512 / almanac 200 / journal 96, `dialogue-topics-golden.json` fail-loud, draw-call discipline (roadmap-recorded ~1,297 baseline vs ≤1,350 budget), nav guards at player radius 0.48.
8. **Zero-punishment contracts** — nothing dies, nothing decays, greenhouse "nothing ever dies" precedent, needs never punish, festivals recur forever.
9. **The invitation/shared-activity chassis** — offer windows, per-host spacing, `completeSharedActivity` writing host memory with `placeZoneId`, LR battery test discipline (one host per slice).
10. **Verification gates** — `npm test` / `tsc` / `build` / boundary script / save-size script / browser evidence scripts (`qa_stage*_evidence.sh` pattern).

---

## 5. Missing and incomplete player-facing experiences (the gap register)

Ranked by impact on the Stage 4 mission ("make the player's world, residents and personal creations become increasingly meaningful over time"):

1. **G1 — Residents stop growing after Year 1.** No pursuit/hobby/chapter state; storylines terminal; teaching depth 1; roles and favorite things static. *(Areas A; the core Stage 4 gap.)*
2. **G2 — Years don't feel different.** No year-aware dialogue conditions or anniversaries; the Year in Review card is the only year-differentiated surface; WS-6 sketch ready but unimplemented. *(Areas A/E.)*
3. **G3 — Creations have no audience.** No resident ever reacts to decor; 7 shelf-displayable keepsakes render as nothing; no photo display beyond 1 static frame; no "show" verb; noticeboard view-only. *(Areas B/D.)*
4. **G4 — No personal patch of land.** `ownerId: 'player'` reserved but unused; C-06 unimplemented (canonical Stage 3 scope). *(Area C.)*
5. **G5 — Returns are cold.** No welcome-back digest (C-05 deferred); resume shows a bare wake line; community cadence ends permanently after 4 projects. *(Areas E.)*
6. **G6 — Simulated depth with no surface.** NPC social groups persisted but unrendered; biographies display-only by contract; practice tiers label-only. *(These are partially by-design; surfaces, not engines, are missing.)*
7. **G7 — Free-form expression is blocked by a one-box spatial layer.** Single `extraBox`, no yaw, no validator, no placement persistence. *(Areas B/C; roadmap names the Phase-5 audit as a Stage 4 blocker.)*
8. **G8 — Small QA debts.** Restore-save flow untested; `photography.test.ts` header comment still says 13 (registry is 15; the `photography.ts` comment was fixed in D-2); Entry 096's historical "SEASONAL_GREETINGS unwired" line can mislead (it *is* wired since Stage 1).

---

## 6. Garden-building design proposal (investigation deliverable — implementation requires separate approval)

### 6.1 Purpose and role in the gameplay loop
A **player-tended garden** gives creative expression a living, time-responding medium and gives Years 2+ a gentle long-term project. It is *not* a farming economy: no currency, no yield targets, no decay. The loop is the existing cozy triad — sow → water → harvest → share/cook/display — already proven in the greenhouse and five resident beds, now owned and composed by the player. It deepens four existing pillars at once: everyday activities (watering beats), world reactivity (the rig visibly grows), community (garden-share reciprocity + Mina visits), and collections (harvest→recipe discovery).

### 6.2 Standalone system vs extension — verdict: **extension, decisively**
- `GardenDef.ownerId` already types `'player'` (`gardens.ts:58`) — the data model anticipated this.
- Plot lifecycle kernels are explicitly shared (`gardens.ts:167-221`) and reused by the greenhouse.
- The scene rig builder `buildGardenBedRig` is registry-driven (built per `GARDENS` def at a `PROP_INTERACTABLES` anchor, updated from `world.gardens` with zero-allocation writes) — a new bed renders with **no new renderer code**.
- Sanitizer `sanitizeGardensState` enforces plot counts against the registry, so a registry append is migration-safe by construction.
- Dialogue integration reuses the proven witness-memory + `gardenEcho.ts` pattern.
A standalone "garden-building system" (free-form planter placement, layout editing) is **not recommended now** (class 6): it inherits the entire spatial gap of §5-G7 (multi-item dynamic obstacles, yaw, validator, placement persistence, placement UI) — a campaign-sized risk for cosmetic benefit, and the roadmap's own failure-risk list calls out draw-call and path-blocking hazards.

### 6.3 Proposed design (bounded, registry-first)
- **Space:** one authored bed anchored at the cottage's existing porch/yard edge (the porch already hosts the window box; a `player_cottage_garden` anchor ~2 plots keeps the diorama composition intact). Placement is **authored, not free-form** — the spatial layer stays untouched.
- **Plots:** start small — `plotCount: 2` (matching the smallest existing beds), all 6 existing crops allowed (`allowedCropIds` reuses `GREENHOUSE_CROPS` pairs; no new items).
- **Mechanics:** reuse `plantInGardenAction` / `waterGardenAction` / `harvestFromGardenAction` unchanged — they already (a) guard ownership, (b) apply seasonal + lush bonuses, (c) return one seed, (d) write witness memories, (e) fire ingredient discovery. Unwatered plots wait, never wilt (greenhouse precedent); winter dormancy is already kernel behavior.
- **Identity/customization (the "building" part, without building):** crop *composition* is the creative act — the rig renders crop-accurate stages, so a player's lavender+marigold patch looks different from a neighbor's sage patch, and changes seasonally. Optional Stage-4-bounded flavor: per-plot `grownFromSeedDiscovery` visual variants only if trivially derivable (not required).
- **Residents & community:** the existing NPC tending hook already fires per `gardenId` schedule candidates (`simulation.ts:1234-1243`) — adding Mina's seasonal visit to the player bed is a `requiresSideFlag` candidate append; `gardenShare_<residentId>_<day>` reciprocity works per-owner semantics with a one-line extension if the owner wants player→NPC shares (else player keeps their harvest; shares remain NPC→player as today).
- **Persistence:** `world.gardens.player_cottage_garden` rides the existing v13 field; **zero schema movement** (registry entry + sanitizer registry validation only).
- **Long-term, no-stress:** yields are modest and seasonal; there is no completion state — the bed is a practice surface (the existing `gardening` everyday practice counter already counts garden actions, `everyday.ts:84-90`).
- **Compatibility with future districts:** registry-first means future plots are more registry rows + anchors; nothing here forecloses Stage 5 region partitioning.

### 6.4 Governance note (must be resolved before any garden implementation)
The player-owned outdoor bed is **C-06 in the canonical Stage 3 contract** (`MASTER-ROADMAP.md:164/247/295-298`). Two honest options:
- **Option 1 (recommended):** Stage 4 implements the §6.3 garden slice under an explicit owner-approved scope move of C-06 (one line in the authorization), rationale: the Stage 4 mission explicitly demands the garden investigation; the architecture is finished; C-06 has no Stage 3-prerequisite code dependency.
- **Option 2:** Stage 4 delivers the design only; C-06 rides with the canonical Stage 3 campaign. No duplication risk either way — the design here is reusable as the C-06 spec.
(If neither, the garden drops from Stage 4 with no downstream effect on WP-A/B/C/D.)

### 6.5 What is explicitly out of the garden design
Free-form planter placement, soil/terrain editing, fences/paths, greenhouse expansion, new crop species, growth timers beyond the nightly kernel, any yield economy. (All either Stage 5-adjacent, spatial-gated, or identity violations.)

---

## 7. Recommended Stage 4 work packages (priority-ranked, with player value)

> Ordering principle: depth over feature count; every package reuses a finished system; nothing here invents a parallel architecture. WP-A is the heart of the stage; B/C/D are high-leverage, low-risk companions; E is separately authorized; F is deferred with a path.

### WP-A — Year 2+ resident pursuit chapters (PRIORITY 1) — *residents visibly live forward*
- **Player outcome:** from Year 2, each resident carries an authored, season-aware *pursuit* that advances across years — Pip's zine returns as Issue #2 with new anecdotes, Arthur restores a community instrument across phases, Mina breeds an heirloom variety, Barnaby's plaza upkeep earns a quiet anniversary, Sora/Toby/Nora/Jun/Rowan/Clara each get one fitting arc. The People card shows "This season: …"; dialogue echoes when a stage turns; schedules can shift via the existing candidate system.
- **Design (evidence-anchored):** compact structured state per resident — `residentPursuits: Record<ResidentId, { pursuitId, stage, yearStarted }>` (LIFELONG-WORLD-DESIGN §5.2 explicitly prescribes "compact per-resident `pursuitStage` records rather than dozens of scattered sideFlags"). Stage turns evaluate at the existing year/season seams (`advanceToNextDay`), advancing **only** when the player has witnessed/attended the relevant beat (progression via presence, never absence — Principle B). Content = authored pursuit defs (registry, like `COMMUNITY_STAGE_PROJECTS` pattern) + 1-2 echo topics per resident per stage turn (append-only golden protocol) + one People-card line (extend the existing `deriveResidentChapter` read-side) + optional schedule/expression hooks reusing `requiresSideFlag` candidates and the winter-knit accessory path.
- **Why P1:** it is the *only* package that addresses the stage's titular objective (G1); everything it needs (year seams, People card, echo pattern, candidate system) is shipped and test-pinned.
- **Schema:** requires the stage's one schema decision — see §10 (v15 proposal, or a sideFlags-backed fallback the owner may prefer; the structured field is the cleaner route and the sanitizer cost is small).
- **Explicit non-goals:** personality drift, relationship decay, aging, departures, new residents, procedural dialogue.

### WP-B — Seasonal wardrobe accents (PRIORITY 2) — *the cast dresses with the year*
- **Player outcome:** zero-draw-call seasonal outfit accents beyond the existing winter knits — autumn scarf tones, spring apron, summer straw hat — reusing `CharacterRig` palette slots and cached `MaterialPalette` colors (0 new draw calls; visual-regression screenshots pin identity).
- **Design:** extend the existing scene-level seasonal kit (`winterKnits` precedent) with per-season palette/accessory visibility groups keyed off `world.season` the same way `porchSeasonLife` does. No schema, no simulation change.
- **Why P2:** cheapest visible "the world develops" signal; completes the roadmap WS-1 second half; low regression surface.

### WP-C — Creative expression completion: photo wall, keepsakes made visible, a home that gets noticed (PRIORITY 2) — *creations finally have an audience*
- **Player outcome:** hang 1-3 album photos as framed vignettes on the cottage wall; every shelf-displayable keepsake actually renders; a neighbor occasionally *notices* the home (decor/keepsake/photo-reactive topic in the proven home-state pattern).
- **Design (bounded, sideFlags-backed):**
  1. **Photo wall:** 2-3 authored wall frames (extending the `north_wall_art`/shelf precedent) with `sideFlags wall_photo_<idx> = <subjectId>` + sanitizer-style read-time registry validation (same pattern as decor slots — flag deleted on clear). **Critical constraint (discovered):** photos persist as identity only — no bitmaps — so frames render *procedural subject vignettes* (category swatch + silhouette + season tint derived from the subject def), never a saved screenshot. This respects the "no raw canvas bitmaps in localStorage" rule and the save gate.
  2. **Keepsake mesh completion:** 7 mesh-less shelf items (5 affinity keepsakes + foxglove_bloom + meadow_posy) get small shared-geometry builders appended to the extensible `shelfKeepsakeMeshes` map (one builder + one map entry each, per the PR #37 precedent), or — owner's alternative — are filtered from the shelf UI. Leaving them invisible is the one unacceptable option (G3).
  3. **Home-reactive dialogue:** 1-2 topics in `dialogue/everyday/home.ts` pattern reading `getDecorSummary`/`displayedKeepsakeIds`/wall frames (Nora already reads the shelf — this generalizes it; speaker-ledger + home-presence gating keeps it honest and rare).
- **Why P2:** converts existing content into showcased identity (mission area D) with small, well-precedented surfaces; closes two concrete defects of the current experience.

### WP-D — Year-aware tradition callbacks (PRIORITY 3) — *Year 2 feels like a sequel, not a replay*
- **Player outcome:** after Year 1's festivals, returning residents remember them: "Last spring's blossom garland took the whole lane a morning; this year you were here for it."
- **Design:** implement exactly the deferred WS-6 sketch (Stage 3 final report §9): extend `requiresNpcMemory` with optional `fromPriorYear: true` (engine: `yearOfDay(m.createdDay) < yearOfDay(world.day)` — pure, RNG-free read of an existing field; no new persisted field), then author one reflection per resident-festival pairing that already has memory rows (Year-1 attendance writes them today via `mem_festival_<id>_y<year>`, `actions.ts:5145`). Optionally pair with a Year-in-Review "traditions continued" line when a festival memory exists in both years. The condition-vocabulary touch is the only engine surface and must be reviewed against the five suites that pin dialogue gating (roadmap's own caution).
- **Why P3 (not P1):** smallest package, but its value only appears in Year 2+, and WP-A already delivers the stronger Year-2 identity; still strongly recommended as the cheap "sequel feeling" multiplier and it discharges the recorded WS-6 carry-forward.

### WP-E — Player garden (PRIORITY 3 — **separately authorized**)
- §6 is the design. Implementation is a single bounded slice **only if** the owner approves the C-06 scope move (Option 1) or assigns it here explicitly. Est. surface: registry append + 3 existing action reuse + 1 schedule candidate + rig auto-render + tests. No spatial work.

### WP-F — Bounded free-form decor placement (DEFERRED — do not implement this campaign)
- Evidence: §3.B/§5-G7. Requires, in order: spatial dynamic-box list + rotated-box-or-conservative-AABB approach, placement validator (door/seat/hub clearance + entrance→anchor reachability property tests), placement persistence + sanitizer, canvas wiring beyond cottage, a placement UI mode (snap-grid, rotate, green/amber rings, ≥44px targets), draw-call budget re-proof. The roadmap itself lists "spatial/ Phase 5 dynamic-box audit clearance" as a Stage 4 blocker. **Recommendation:** a standalone design/audit slice in a later campaign (or its own campaign); do not bundle. Slots + wall frames + garden composition already deliver the stage's creative-expression goal within today's architecture.

### Ride-alongs (owner discretion, none blocking)
- **R1:** C-05 welcome-back digest (design sketch exists; strictly storage-envelope side; ban list already written) — fits mission area E; can also ride with the canonical Stage 3 campaign as the roadmap originally scoped.
- **R2:** dedicated test for `inspectBackupSavePayload`/restore flow (G8).
- **R3:** comment fix — `photography.test.ts` stale "13" header; WORKLOG Entry 096 historical greetings line annotation.
- **R4:** P3 echo mention-flag observation from Entry 101 §6 (secondhand gossip copy of a shared-activity event can momentarily re-surface an echo) — only if WP-D touches the echo family anyway.

---

## 8. Dependency map and implementation order

```
Stage 2 (v14) merged ─┬─► WP-D (fromPriorYear)          [no schema change]
                      ├─► WP-C (canonical photos; sideFlags wall frames)
                      └─► WP-E (gardens registry)       [no schema change]
Stage 1 seasonal kits ─► WP-B (wardrobe)                [scene-only]
WP-A (pursuit chapters) ─ needs schema decision (v15 proposal, migrations-guard-first)
                          ─► then content/echoes/People-card line
WP-F (free-form) ─ needs spatial audit slice ─► separate campaign (deferred)
R1 (C-05) ─ independent; strictly storage-envelope side
```

**Recommended sequence** (parallelizable per the repo's module-owner discipline):
1. **Gate decision first:** schema v15 authorization for WP-A (11-field proposal per `docs/architecture/master-architecture/03` §8) — everything else can start without it.
2. Parallel-safe on v14: WP-B → WP-C → WP-D → (WP-E if authorized).
3. WP-A content authoring proceeds only after its schema slice lands and migration guard tests are green.
4. Browser evidence suite + documentation close the campaign.

**Cross-package collisions to manage:** WP-A and WP-D both append dialogue topics (single append-only tail, one golden regen per merge); WP-C and WP-A both touch the People card (small, sequential); WP-B and WP-A both touch resident visuals (WP-B first, WP-A inherits).

---

## 9. Exact files likely to require changes (per package)

**WP-A (pursuit chapters)**
- `src/game/types.ts` — `ResidentPursuitState`, `WorldState.residentPursuits` (v15)
- `src/game/migrations.ts` — v14→v15 migrator + sanitizer (+ `migrations-guard.test.ts` first)
- NEW `src/game/residentPursuits.ts` — registry + stage-turn reducer (pure)
- `src/game/storage.ts` — day/season seam hook next to the almanac roll
- `src/game/journal.ts` — People-card pursuit line (next to `biographyLine`)
- `src/components/JournalDrawer.tsx` — render the line
- NEW `src/game/dialogue/everyday/pursuitEcho.ts` + `src/game/dialogue/index.ts` (append-only tail) + `scripts/dialogue-topics-golden.json` regen + justification
- `src/game/residents.ts` — optional `requiresSideFlag` candidates per pursuit
- Tests: NEW `residentPursuits.test.ts`, `migration-v15.test.ts`, echo test, golden update

**WP-B (wardrobe)**
- `src/scene/characterRig*` / `winterKnits.ts` successor (seasonal accessory groups + material copies)
- `src/scene/NeighborhoodCanvas.tsx` (season-keyed update hook)
- Tests: scene seasonal regression (mirror `winterKnits.test.ts`, `porchSeasonLife.test.ts`)

**WP-C (photo wall + keepsakes + home topics)**
- `src/game/decorating.ts` or NEW `src/game/cottageWall.ts` — wall-frame slots + validation
- `src/components/CottageStationModal.tsx` (or DecoratePanel extension) — hang/clear UI
- `src/scene/builders/cottageInterior.ts` — 2-3 frame meshes + procedural vignette textures; 7 keepsake builders + map entries
- `src/game/dialogue/everyday/home.ts` + `dialogue/index.ts` + golden regen
- Tests: wall-slot round-trip, keepsake visibility, echo gating (`cottageShelfKeepsakes.test.ts` extension)

**WP-D (year callbacks)**
- `src/game/types.ts` — `requiresNpcMemory.fromPriorYear?`
- `src/game/dialogueEngine.ts` — evaluator branch (pure comparison)
- NEW `src/game/dialogue/everyday/festivalMemoryEcho.ts` + registry tail + golden regen
- `src/game/journal.ts` — optional Year-in-Review "traditions continued" line
- Tests: evaluator unit + echo gating + Year-1/Year-2 matrix

**WP-E (garden, if authorized)**
- `src/game/gardens.ts` — `player_cottage_garden` def (+ share semantics if extended)
- `src/game/worldMap.ts` — anchor prop + zone wiring
- `src/game/actions.ts` — (usually zero; existing actions already honor owner guards)
- `src/game/residents.ts` — Mina visit candidate (optional)
- Tests: `gardens.test.ts` extension (ownership, growth, seasonal yield, twin determinism)

**All packages:** `WORKLOG.md` (Entry 102+), `HANDOVER.md`, `docs/MASTER-ROADMAP.md` §5/§8 status, campaign report under `download/stage4-implementation/`, evidence under `download/asset-qa/stage4*/`.

---

## 10. Save-schema and migration implications

| Package | Schema impact | Notes |
|---|---|---|
| WP-B | **None** | scene-only |
| WP-C | **None if sideFlags-backed** (recommended) | `wall_photo_<idx>` keys ride the sanctioned sideFlags container exactly like `decor_slot_*`; read-time registry validation; flag deleted on clear; `sanitizeSideFlags` already preserves string values |
| WP-D | **None** | `fromPriorYear` reads existing `createdDay`; zero persisted fields (the WS-6 sketch's explicit design) |
| WP-E | **None** | `world.gardens` exists since v13; registry-validated; no new fields |
| WP-A | **v15 (the stage's one bump), OR none if sideFlags-backed** | Recommended: one structured `residentPursuits` field per LIFELONG-WORLD-DESIGN §5.2 and the X-03 direction (structured sub-states over scattered flags); v14→v15 migrator backfills empty records; guard tests first per the Stage 2 protocol. Fallback (no bump): per-resident sideFlags (`pursuit_<id>` = stage number) — workable but scatters state the blueprint explicitly advises against; owner's call, recorded either way |
| WP-F (deferred) | would require placement records (v15/v16) | one more reason it is deferred |

Save-budget: all additions are tiny (≤ ~60 B/resident for pursuits; ≤ 3 wall ids). Day-1000 gate stands at 102,053 B of 256,000 — no risk. All new ids must join the sanitizers' registry checks and, for dialogue, the golden file. No v13 (pre-Stage-2) compatibility burden remains beyond the existing chain.

---

## 11. Performance, mobile and visual-identity risks

| Risk | Mitigation (evidence-precedented) |
|---|---|
| Draw-call growth (roadmap budget ≤1,350; recorded baseline ~1,297 + garden rigs) | All scene additions follow the decor/garden pattern: prebuilt groups + visibility swaps, merged geometry, `InstancedMesh`; wardrobe = material color copies (0 draws); photo wall = 3 static frames with procedural swatch textures (0 per-frame allocs). `?perf=1` probe before/after |
| Zero-GC / per-frame allocation violations | Reuse module-scope scratch; the `update(world, ...)` rig pattern is already zero-allocation (`gardenBed.ts:322-365`, `cottageDecorations.ts:624-670`) |
| Free-form placement blocking nav/doorways | Moot while WP-F is deferred; authored anchors + registry sanitizer keep WP-E collision-free |
| Dialogue bloat / voice drift | Append-only golden protocol, zero-hyphen test, voice fingerprints per `skills/cozy-character-dialogue/SKILL.md`, `unmentionedOnly` + retirement so nothing repeats; anti-omniscience gates keep residents non-all-knowing (WP-D lines are speaker-memory-gated) |
| Save-size / determinism regressions | Save-size script gate; twin-replay stress (`longrun_stress.ts`) for any seam change (WP-A's stage turns must be day-seam pure functions); no `Date.now()` anywhere |
| Visual-identity drift (storybook diorama) | Seasonal accents limited to existing palette materials; VISUAL_QUALITY_STANDARDS checklist + desktop/mobile screenshots mandatory (AGENTS.md §3 rule 4); Dream Loop skill discovery required for the wardrobe/frames work (AGENTS.md §6) |
| Mobile UX (390×844) | All new controls ≥44px; wall/decor UI extends the existing half-sheet studio pattern (`max-h-[52dvh]`, non-blocking); no hover-only affordances |
| Scope creep into canonical Stage 3 | §1.3/§14 fences: no Sunday Market, no plaza gatherings, no D-01..D-07, no district content; C-06 only via explicit owner scope move |

---

## 12. Testing and browser-validation strategy

**Automated (per repo gates, all existing):**
- `npm test` (target ≥1,625 + new suites), `npm run lint`, `npm run build`, `check_layer_boundaries.ts`, `save_size_measurement.ts` gate, `longrun_stress.ts --quick` (twin determinism) for any seam touch.
- New unit pins: pursuit stage-turn determinism + witnessed-advancement only + no-absence-penalty; v15 migration round-trip + idempotence + backfill; wall-slot validate/clear round-trip + sanitizer; fromPriorYear evaluator matrix (same-year / prior-year / missing memory / provenance); garden ownership guards + growth + seasonal yield (if WP-E); golden dialogue count/tail + zero-hyphen.
- Property tests where spatial-adjacent: authored anchors stay walkable/routable (nav-guard suite pattern).

**Browser gameplay validation (headless Chromium, production build via `vite preview`, desktop 1440×900 + mobile 390×844, zero-console-error bar, `download/asset-qa/stage4*/` evidence)** — six scenarios mirroring the campaign contract:
1. **Resident lives:** open a People card in a crafted Year-2 world — pursuit line renders and matches the registry stage; echo topic fires on meeting; wardrobe accent visible per season.
2. **Creative expression:** hang a photo, swap a keepsake, place decor — frames/keepsakes visibly render; home-reactive topic fires once (retires after mention).
3. **Garden (if approved):** plant/water/harvest at the player bed; seasonal bonus; Mina visit; reload persistence.
4. **Persistence:** reload + import/export + restore-previous-save with the new state present and schema-correct.
5. **Mobile usability:** 390×844 overflow check exact, all new surfaces reachable, ≥44px targets.
6. **Long-term continuity:** advance across a year boundary (bed-rest flow) — pursuit stage turns exactly once with witnessed beats; Year in Review + festival memory echo align; nothing repeats unbounded.

Screenshot regression for wardrobe variants and wall frames at both viewports; draw-call probe before/after. **No browser scenario will be claimed without executed evidence.**

---

## 13. Explicit exclusions and deferred opportunities

**Excluded from Stage 4 (hard):** combat; competitive multiplayer; any currency/economy; login streaks, daily obligations, punitive absence decay, FOMO windows, expiring content; forced grinding; artificially time-gated content; AI-generated dialogue or content; quest-marker checklist gameplay; new frameworks, architecture rewrites, heavyweight dependencies (incl. physics engines); EffectComposer/bloom/SSAO; new residents, new districts, District 2 geometry, multi-region save partitioning (Stage 5, hard-gated); Sunday Market, plaza festival gatherings, seasonal civic prep, D-01..D-07, clique-outing playable threads (canonical Stage 3 scope — remain PROPOSED there); personality-drift engines; procedural "generic soup" prose; saved photo bitmaps; completionist counters, red missing-percentage badges, guilt mechanics of any kind.

**Deferred with a path (not abandoned):**
- WP-F free-form placement → spatial dynamic-box audit slice, then a dedicated campaign (roadmap already lists the audit as a Stage 4 blocker).
- C-05 welcome-back digest → ride-along R1 or canonical-Stage-3 ride (roadmap's original assignment).
- Clique social-group UI (G6) → natural candidate after canonical Stage 3's clique outings exist.
- Multi-year NPC↔NPC arcs beyond the authored rift → after WP-A proves the pursuit-state pattern.
- Recurring community cadence / seasonal civic prep → canonical Stage 3.
- Ground-snow accumulation layer / winter weather *type* → visual-campaign decision, not Stage 4 core (flurries/frost already ship).

---

## 14. Implementation authorization proposal (concise)

**Proposed campaign:** **"Stage 4 — Long-Term Resident Lives & Creative Expression"**, four work packages + one conditional slice, one owner, standard governance (11-field proposal for the schema item; independent adversarial review; WORKLOG/HANDOVER/roadmap documentation; evidence-first reporting).

| Item | Scope verdict | Schema | Depends on |
|---|---|---|---|
| WP-A pursuit chapters | recommend IMPLEMENT | **v15 decision required** | — |
| WP-B seasonal wardrobe | recommend IMPLEMENT | none | — |
| WP-C photo wall + keepsakes + home topics | recommend IMPLEMENT | none (sideFlags) | — |
| WP-D year-aware tradition callbacks (WS-6 sketch) | recommend IMPLEMENT | none | — |
| WP-E player garden (C-06 scope move) | recommend IMPLEMENT **only with explicit owner approval** of the C-06 move (§6.4 Option 1); otherwise design-only | none | — |
| WP-F free-form placement | **DEFER** to a spatial-audit-first campaign | would need v15/v16 | spatial audit |
| R1 C-05 welcome-back digest | owner-discretion ride-along | envelope-only | — |
| R2-R4 QA ride-alongs | recommend INCLUDE | none | — |

**Acceptance criteria (per package, verifiable):** the six browser scenarios of §12 executed with evidence; all gates green (tests/tsc/build/boundaries/save-gate/stress); pursuit stages advance only on witnessed beats and never punish absence; every new dialogue line zero-hyphen and golden-registered; every keepsake either renders or is filtered (no invisible displays); wall frames show registry-validated subjects only; residents' new lines are speaker-memory-gated (no omniscience); determinism twin-replay byte-identical; save gate passes with headroom; mobile 390×844 exact-overflow clean; roadmap §5/§8 updated with the 6-state vocabulary (no partial completion claims).

**Decision gate:** per the mission, this report **stops here**. No branch, no commit, no push, no PR has been created. Implementation begins only upon the owner's explicit authorization of the scoped package list above (and the WP-A schema decision + WP-E C-06 ruling). Any materially new feature beyond this list requires separate authorization per the standing campaign rules.

---

### Source index (read during this investigation)

- Git/live: `origin/main d9d6ff4` state, PR #70 page (CI verified), local re-run of tests/tsc/boundaries at the merge commit.
- Governance: `AGENTS.md`, `HANDOVER.md` (incl. §20-§25 addenda), `WORKLOG.md` Entries 094-101, `docs/MASTER-ROADMAP.md` (§1-§8, §11-§12), `GAME_DESIGN.md` (§2-§11), `ARCHITECTURE.md`, `docs/design/LIFELONG-WORLD-DESIGN.md` (Nine Pillars, Principles A-H, §5, §7-§9).
- Campaign records: `download/stage2-validation/01-…md` (in-repo), `download/stage3-implementation/01-authorization-report.md` + `02-final-implementation-report.md` (WS-6 sketch §9), Stage 1 completion report.
- Code investigation (read-only, at `d9d6ff4`): five bounded parallel investigations over `src/game` (residents/relationships/memories/dialogue/activities/invitations/storylines/emergentStories/gardens/greenhouse/community/mail/journal/chronicle/decorating/photography/everyday/time/environment), `src/game/spatial/`, `src/scene/` (cottage/garden/wilds/vegetation/renderers), `src/components/` (Journal/Decorate/Photo/Pause panels), `scripts/` (golden, boundaries, stress), plus the test corpus. Line numbers cited throughout refer to `d9d6ff4`.

*All claims above are backed by file:line evidence gathered during this mission or by commands executed in §1.2; where a claim rests on an agent-reported line number, it was cross-checked against a second independent investigation or a direct spot check.*
