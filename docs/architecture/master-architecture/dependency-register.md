# Cross-Team Dependency Register

Maintained append-only per `07-parallel-development-protocol.md §6`. One entry per initiative
that crosses subsystem boundaries in doc 04 §1.

## [2026-11-22] Living World — World & Environment Lead (WP-1..WP-4)
- Team: World & Environment (owns `worldMap.ts`, `navigation.ts`, `walkability.ts`, `environment.ts`, `exploration.ts`, `playerController.ts`)
- Branch: `feat/world-environment-living-world` (pushed to origin)
- Scope: World & environmental systems (owner); touches Actions (reducers), Narrative (derive), Residents (schedules), Audio, Scene (builders/renderer/canvas), Types (contract), Items (none), Sim (none — no `simulation.ts` change)
- Shared files (additive-only per doc 07 §4): `types.ts` (+`sorrel_garden_bed` prop id), `actions.ts` (one `sorrel_garden_bed` reducer branch), `residents.ts` (one `mina_sorrel_garden_tend` candidate), `narrative.ts` (`festival_ring` festoon derive clause), `audio.ts` (outdoor rain mode + `playBreezeAmbience`), `narrative.ts` consumers untouched
- Schema bump: no (WorldState stays v11; project state rides `sideFlags`, sanitizer-safe)
- WORKLOG entries claimed: 059
- Contract surfaces: `ComposedEnvironmentState.worldEchoes` (new additive field: pebble stack / nosegay stub / garden stage), `communityProjects.ts` registry (pure, world-side half of GAME_DESIGN §12.2), `WildsRig.setGardenStage/setWellPebbleStack/setPosyBankPickedToday`, `cozyAudio.playRainAmbience(start, outdoor)` + `playBreezeAmbience(start, winter)`, `NeighborhoodCanvasProps.onDiscoveryFound?`, player-radius 0.48 nav guards
- Reviewers needed: Sim (residents candidate), Persistence (none needed — sanitizer untouched, `sanitizeSideFlags` already preserves arbitrary keys), HUD (toast wiring), Scene (wilds budget comment 80→88)
- Status: implemented on branch; ready-for-review

## [2026-12-03] Stage 2 — Memory, Persistence & World History (WorldState v14)
- Team: Persistence owner (single implementation owner, whole campaign); branch `feat/stage2-worldstate-v14` (local, ready-for-review, not merged)
- Scope: Persistence/migrations (owner); touches Types (contract: +`collections`/`chronicle`/`almanac`/`npcBiographies`), Actions (memory write funnel re-point), Activities (completion guard), Photography/Fishing/Exploration/Gardens/Community/Mail/EmergentStories (producer re-points), Decorating (RC-2 five length-threshold gates re-pointed onto the two-container count), Journal UI/PauseModal/App (two-container aggregates + Export/Import wiring), Simulation (biography reconcile at the day seam), Memories (L1 compact codec + biography fold), NEW `chronicle.ts`
- Shared files: `types.ts` (+4 v14 fields), `migrations.ts` (+`migrateV13ToV14`, `CURRENT_SCHEMA_VERSION 13→14`, `pruneDayScopedSideFlags`), `actions.ts`, `activities.ts`, `storage.ts` (+`requestDurableStorage`, chronicle/almanac revision-hash terms), `App.tsx` (+import wiring + persist effect)
- Schema bump: **yes — v13→v14** (migration chain tip; 11-step normative order in Deliverable 06 §4; schema stamp LAST; chain-guard + 16-test migration battery pin determinism/purity/idempotence/round-trips)
- WORKLOG entries claimed: 100
- Contract surfaces: `chronicle.ts` (`CHRONICLE_CAP 512`, `isChronicleRow`, `appendJournalMemoryRow`, `hasJournalMemory`/`countJournalMemories`/`journalMemoryUnion` — the ONLY sanctioned two-container read path; release-blocking grep guard in `chronicle.test.ts`), `CanonicalCollections` (`photos ≤15`/`fish ≤5` registry ids), `YearAlmanacSummary` (cap 200, current-year rejection), `ResidentBiography` (≤6 sanitized tags ≤48 chars; `backfilled` provenance flag), `pruneDayScopedSideFlags` (ONLY `needDone_*`/`gardenShare_*`, `entryDay < day`), `lrCompleted_<activityId>` permanent sideFlag family (closed `SHARED_ACTIVITIES` registry), `requestDurableStorage()` (best-effort, outcome-independent), UTF-8 save gate 256,000 B (`scripts/save_size_measurement.ts`, five checkpoints)
- Reviewers needed: Persistence (migration chain), Sim (biography fold + day seam), Actions (producer re-points), UI (PauseModal import flow)
- Status: implemented on branch; ready-for-review (browser QA + merge pending owner)
