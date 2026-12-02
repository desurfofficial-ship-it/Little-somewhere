# ARCHITECTURE.md — System & Engine Architecture

**LITTLE SOMEWHERE** is structured as a cleanly decoupled three-layer TypeScript + React + Three.js application.

> **Architectural governance:** the standing ownership, contract, dependency-graph, parallel-development, and integration-gate documentation lives in [`docs/architecture/master-architecture/`](docs/architecture/master-architecture/00-index.md) (recorded 2026-11-22 atop `origin/main` @ `a80a220`). This file remains the authoritative source for system mechanics (layers, camera math, reactivity pipeline, file map); the master-architecture directory governs how multiple teams evolve those mechanics in parallel.

---

## 1. High-Level System Diagram

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         React Game Shell (src/App.tsx)                    │
│  body[data-state]: 'title' | 'playing' | 'paused'                         │
│  Holds worldRef (mutable 60Hz ref) + throttled HUD state snapshots        │
├──────────────────────────────┬────────────────────────────────────────────┤
│   HUD & Storybook UI         │     Isometric 3D Diorama Viewport          │
│   (src/components/*)         │     (src/scene/NeighborhoodCanvas.tsx)     │
│                              │                                            │
│  • TitleOverlay              │  • Mounted once via useEffect(..., [])     │
│  • VirtualJoystick           │  • Composite 3-12 part clay models         │
│  • DialogueSheet             │  • Exterior + Cottage Interior Cutaway     │
│  • InventoryDrawer           │  • Procedural CanvasTextures & RoomEnv     │
│  • CottageStationModal       │  • Isometric follow/orbit camera damping   │
│  • JournalDrawer             │  • Raycast picking & ground tap-to-walk    │
│  • PauseModal                │  • Software-WebGL afterDraw() pacing       │
└──────────────┬───────────────┴──────────────────────┬─────────────────────┘
               │                                      │
               │ Reads/Mutates via pure reducers      │ Reads worldRef &
               │ & syncs ~6Hz snapshots               │ emits nearestTarget
               ▼                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│               Headless Game Engine (src/game/* — Zero UI/3D)              │
│                                                                           │
│  • types.ts      — WorldState v13, GreenhouseState, CottageHomeState,      │
│                    BakeryState/NookState/CopperwheelState, Memory,         │
│                    Storyline, DialogueSession                              │
│  • time.ts/rng.ts— Unified 360–1290 clock, 10-day seasons, deterministic PRNG│
│  • worldMap.ts   — Bounds, obstacles, seats, carryable & daily gather props│
│  • cottage.ts    — Cottage interior bounds, 7 home stations, bypass paths │
│  • greenhouse.ts — Greenhouse cutaway bounds, 5 stations, 4-pot growing   │
│                    loop registry (crops, walkability, waypoints, targets) │
│  • bakery.ts /   — Visitable neighbor interiors (Builds 7-9): bounds,     │
│    bookNook.ts,    stations, day-cycle registries, seats, walkability,    │
│    copperwheel.ts  hub waypoints per room                                 │
│  • inventory.ts  — 46 personal items, 13 hearth recipes, resident gift prefs│
│  • navigation.ts — 33-node A* lane graph, LOS smoothing, stuck recovery   │
│  • residents.ts  — 10 founding residents, traits, 4-phase slots & tasks   │
│  • simulation.ts — Needs, emotions, autonomous encounters & gossip hooks   │
│  • memories.ts   — Bounded NPC memories, witness rules, encounter gossip   │
│  • storylines.ts — Multi-stage storyline registry, state & journal views   │
│  • relationships.ts — Player<->NPC & NPC<->NPC tiers, daily cap, events    │
│  • dialogueEngine.ts — Declarative selector, non-omniscient memory & gossip│
│  • dialogue/     — 41 files (34 imported modules, 134 golden topics;       │
│                    aggregated in original order by dialogue/index.ts)      │
│  • narrative.ts  — DIALOGUE_TOPICS facade re-export, quest cues, env state │
│  • actions.ts    — Dialogue, home/greenhouse stations, gifting, prop &     │
│                    next-day reducers                                      │
│  • environment.ts— 5-layer Environment Composer (time/weather/season/props)│
│  • playerController.ts — Locomotion, bridge Y, bench sit, prop targeting   │
│  • migrations.ts — v1 -> v2 -> ... -> v13 save migrations (12 steps)       │
│  • storage.ts    — localStorage persistence ('little_somewhere_world_v1')  │
│  • audio.ts      — Procedural Web Audio API SFX (footsteps, chimes, bell)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. State Ownership & Frame Loop Decoupling

### Why `worldRef` + `worldSnapshot`?
Running React `setState` inside a 60 Hz Three.js animation loop causes continuous React reconciliation, GC pauses, and canvas stutter. Instead:
- **`worldRef.current`** is the live authoritative mutable state read by `NeighborhoodCanvas.tsx` each frame (player `x/z`, facing, and gently advancing `minuteOfDay`).
- **`hudSync`** throttles updates to React (`~6 Hz` or immediately when `nearestTarget` changes) to refresh the clock text, landmark label, and contextual `[E]` interact button.
- **Discrete Narrative Mutations** (selecting a dialogue choice, inspecting a prop, resting until morning, advancing time `+2h`) run through pure reducers in `src/game/actions.ts` and call `commitWorld()`, which atomically updates `worldRef.current`, React `worldSnapshot`, and `localStorage`.

---

## 3. Isometric Camera & Movement Math

- **Camera Rig**: `PerspectiveCamera` with narrow `fov = 28°` positioned at offset `(+19.5 * zoom, +18.2 * zoom, +19.5 * zoom)` relative to the player, smoothly damped with `THREE.MathUtils.damp(..., 6.5, dt)`.
- **Title Mode Orbit**: When `screenState === 'title'`, the camera smoothly orbits radius `27m` around `(1.5, 1.4, -2.5)` to keep west rooflines clear of the title card.
- **Screen-Aligned Isometric Input**:
  Because the camera looks along `(-1, 0, -1)`:
  - Screen Right (`+X_screen`) maps to world `(+0.7071, -0.7071)`.
  - Screen Down (`+Y_screen`) maps to world `(+0.7071, +0.7071)`.
  - Therefore:
    ```ts
    moveX = screenHoriz * 0.7071 + screenVert * 0.7071;
    moveZ = -screenHoriz * 0.7071 + screenVert * 0.7071;
    ```
  This single transform unifies WASD, Arrow Keys, and the mobile `VirtualJoystick`!

---

## 4. Collision & Resident Schedule Steering

- **Obstacle Primitives & 33-Node A* Graph (`src/game/worldMap.ts`, `src/game/navigation.ts`)**:
  - `BOX_OBSTACLES`: Rectangular footprints for all 6 buildings, Mirror Pond water basin, and `bridge_west_rail`.
  - `CIRCLE_OBSTACLES`: Circular footprints for the Stone Fountain, Gazebo plinth, Hollow Oak trunk, Tea Cart, Noticeboard, 5 cedar benches, Willow courtyard trees/signpost, and Fern Hollow Orchard trees/gate/props (synced with `src/scene/builders/orchard.ts`).
  - `NAV_NODES` (`33` nodes) & `NAV_EDGES`: Connected cobblestone, bridge, and orchard waypoint graph with line-of-sight smoothing for tap-to-walk and NPC steering.
- **Axis-Separated Sliding (`resolveMovement`)**:
  - Checks `(desired.x, desired.z)`. If blocked, falls back to `(desired.x, current.z)` or `(current.x, desired.z)` so players and NPCs glide smoothly along cottage walls and plaza rims instead of snagging.
- **Schedule Transitions**:
  - `getTimePhase(minuteOfDay)` maps `360–1290` (`6:00 AM–9:30 PM`, `src/game/time.ts`) into `morning`, `afternoon`, `golden`, and `dusk`.
  - `stepSimulationInPlace()` blends 4-phase anchor slots (`getResidentScheduleSlot()`) with utility-scored `RESIDENT_EXTRA_ACTIVITIES`, autonomous encounters, and late-dusk porch wind-down (`1225+`), moving residents at `2.3 m/s` (`DEFAULT_NPC_SPEED`).

---

## 5. Narrative Branching & Environmental Reactivity Pipeline

```
Dialogue Choice / Prop Inspection
        │
        ▼
applyDialogueChoice() / interactWithProp()
  ├── Mutates ResidentProgress (trust 0..5, mood, met, talkedToday)
  ├── Sets StoryFlags (e.g. clearedGazeboIvy, foundBrassClapper, bellRestored)
  └── Appends unique JournalMemory (day + phase stamped)
        │
        ▼
computeEnvironmentState(world.flags)
  ├── plantersBloomed (0..3)   ──▶ Scales cottage window-box flowers
  ├── ivyCleared               ──▶ Hides gazebo creeping ivy meshes
  ├── fountainFlowing          ──▶ Enables basin water + rising droplet arcs
  ├── festoonLanterns          ──▶ Reveals & lights plaza overhead string bulbs
  ├── bakeryTablesOpen         ──▶ Reveals Clara's outdoor sourdough café tables
  ├── orchardGatheringOutcome  ──▶ Reveals Fern Hollow Tasting Table, picnic/tart props & marigold lanterns
  ├── reconciledTogether       ──▶ Ties Nora's marigold ribbon + shifts Clara/Arthur Golden Hour
  └── bellGleaming             ──▶ Unlocks Gazebo Bell rope ring + damped spring swing + sparkles
```

---

## 6. File Map

| Path | Responsibility |
| :--- | :--- |
| `src/game/types.ts` | Core domain interfaces (`WorldState` v13, `GreenhouseState`, `CottageHomeState`, `BakeryState`, `NookState`, `CopperwheelState`, `PersonalItemId`, `StoryFlags`, `StorylineProgress`, `NpcMemoryEntry`, `DialogueSession`) |
| `src/game/time.ts`, `rng.ts` | Unified clock (`360–1290`), 10-day 4-season calendar, deterministic FNV/Mulberry PRNG |
| `src/game/worldMap.ts`, `navigation.ts`, `src/game/spatial/` | Neighborhood map, consolidated bounds/collision/ground kernels (`src/game/spatial/`), landmarks, daily gathering props, A* graph |
| `src/game/cottage.ts`, `greenhouse.ts`, `inventory.ts` | Willow Step Cottage cutaway bounds/stations/waypoints, Sunbeam Greenhouse cutaway + 4-pot shared growing-corner registry (crops, stage math, nightly growth), all-indoor-seat `resolveAnySeatById` registry, 46 satchel items, 13 hearth recipes, resident gift preferences |
| `src/game/bakery.ts`, `bookNook.ts`, `copperwheel.ts` | Visitable neighbor interiors (M3 Builds 7-9): local-coordinate cutaway bounds, obstacles, stations, deterministic day-cycle registries (daily bake roster / featured-book shelf / bench project cycle), indoor seats, walkability & hub waypoints |
| `src/game/residents.ts`, `simulation.ts`, `perceptions.ts` | 10 founding resident definitions, traits, schedules, needs/emotions, encounters, directional perceptions & gossip triggers |
| `src/game/memories.ts`, `storylines.ts`, `journal.ts`, `relationships.ts` | Bounded per-NPC subjective memories/gossip, multi-stage personal/conflict storylines, player-knowledge Pocket Journal projection, tiers & events |
| `src/game/dialogue/` (`41` files; `34` imported modules + `index.ts`), `narrative.ts` / `dialogueEngine.ts` | Dialogue content modules (`134` golden topics: quest, personal arcs, events, interiors incl. `copperwheel.ts`, everyday echoes) aggregated in original order; `narrative.ts` re-exports `DIALOGUE_TOPICS` + quest cues & `computeEnvironmentState()`; `dialogueEngine.ts` = declarative selector, knowledge-based gossip & reactions |
| `src/game/actions.ts`, `playerController.ts` | Pure state transition reducers (cottage cooking/vase/keepsakes, greenhouse sow/water/harvest/notes, bakery/nook/copperwheel rituals, fishing, photography, gardens, community, decor studio, festivals, gifting, gathering, water), the all-interiors sit-and-sip ritual, locomotion & bench logic |
| `src/game/environment.ts` | Pure 5-Layer Environment Composer (time, seeded weather, season, flags, NPC touches) |
| `src/game/migrations.ts`, `storage.ts`, `audio.ts` | `v1 -> … -> v13` (`12` sequential migrations), `localStorage` autosave + revision hash + export/import + interior-aware day rollover, Web Audio SFX |
| `src/game/exploration.ts` | Build 10 Wild Hollows discovery registry — deterministic exterior-only grants (`sideFlags` + journal memory) hooked into the sim step; centers/radii mirror `LANDMARK_ZONES` |
| `src/scene/builders/wilds.ts` | The Wild Hollows exterior geography (Foxglove Rise terraced lookout, Old Stone Well, Sorrel Hollow birches/brooklet, Marigold Lane drifts, wild bee log) with base × season-wash materials |
| `src/game/*.test.ts`, `src/scene/*.test.ts` | Deterministic `node:test` suites covering engine rules, cottage interior, satchel/gifting, journal knowledge boundaries, saves, exploration discoveries, and 3D contracts |
| `src/scene/textures.ts`, `materials.ts` | Seeded procedural `CanvasTexture` surfaces & shared `MaterialPalette` cache |
| `src/scene/models.ts`, `waterShaders.ts` | Shared rig type contracts (`GazeboRig`, `FountainRig`, `MirrorPondRig`, `CottageInteriorRig`, `OrchardRig`, `CharacterRig`) & water shaders |
| `src/scene/builders/*` | Composite clay buildings, cottage cutaway interior (`cottageInterior.ts`) + neighbor interior cutaways (`bakeryInterior.ts`, `bookNookInterior.ts`, `copperwheelInterior.ts`) + greenhouse cutaway interior & growing shelf (`greenhouseInterior.ts`), landmarks, Mirror Pond/bridge/grove, Fern Hollow Orchard + micro-life (`orchard.ts`, `orchardMicroLife.ts`), characters, reactive props & meadow botanicals |
| `src/scene/prototypes/willowLaneDiorama.ts` | Premium Handcrafted Storybook Diorama prototype (Willow Step Cottage, lane, foliage & Jun) |
| `src/scene/environmentRenderer.ts` | Dirty-flagged lighting, weather FX, season palettes, orchard/micro-life sync & prop sync (`EnvironmentVisualController`) |
| `src/scene/NeighborhoodCanvas.tsx` | Deferred (`React.lazy`) Three.js renderer, exterior/cottage/greenhouse/bakery/nook/copperwheel cutaway toggles, lighting cycle, movement, raycasting, animation loop |
| `src/components/*` | `TitleOverlay`, `VirtualJoystick`, `DialogueSheet`, `InventoryDrawer`, `CottageStationModal`, `GreenhousePanel`, `JournalDrawer`, `PauseModal` |
| `src/App.tsx` | Top-level game shell, HUD bar, keyboard shortcuts, lazy canvas mount, persistence wiring |
| `docs/art-direction/*` | Official **Premium Handcrafted Storybook Diorama** identity, standards, audit & roadmap |

---

## 7. Prototype Scope vs. Expandable Architecture

The current ten-resident cast (`RESIDENT_ORDER`, 9 founding plaza neighbors + Rowan in Fern Hollow Orchard) and Willow Lane & Fountain Square (`DEFAULT_REGION_ID = 'willow_square'`) represent a **controlled playable slice**, not a fixed world cap. Core subsystems are structured to scale without architectural rewrites:
- **Dynamic Resident Registry**: Simulation loops, relationship initialization, migration sanitization, and UI counters iterate `RESIDENT_ORDER` / `RESIDENTS` rather than hardcoding a fixed population of 9, and concurrent social encounter caps scale proportionally (`Math.max(2, Math.floor(RESIDENT_ORDER.length / 4))`).
- **Sparse Pairwise Relations**: `createInitialNpcRelations()` seeds only non-neutral lore bonds while `getNpcRelation()` resolves neutral defaults lazily and `sanitizeNpcRelations()` preserves arbitrary interacted pairs—avoiding $O(N^2)$ save bloat as the cast expands.
- **Region-Aware World State**: `WorldState.regionId` and `REGIONS` in `src/game/worldMap.ts` establish region-scoped bounds and landmark lookups for future neighborhoods and districts.


