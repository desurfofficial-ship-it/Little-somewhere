# Ambient Neighborhood Bird & Batched Plaza Lamps (Skills: animate-procedural-birds, threejs-resources)

**Date**: 2026-12-02  
**Skills applied**: `skills/animate-procedural-birds/SKILL.md`, `skills/threejs-resources/SKILL.md`, `skills/dream-loop/SKILL.md`, `skills/light-a-threejs-workspace/SKILL.md`  
**Status**: **Integrated & Verified** — `src/scene/builders/ambientBird.ts`, `src/scene/builders/orchardMicroLife.ts`, `src/scene/builders/plazaLamps.ts`, `src/scene/environmentRenderer.ts`, `src/scene/NeighborhoodCanvas.tsx`

**Goal**: Upgrade outdoor ambient bird life to articulated, multi-species procedural songbirds with grounded feet and bounded perch-flutter lifecycles across Fern Hollow Orchard, Mirror Pond, Cedar Footbridge, and the Neighborhood Noticeboard, while batching the 4 plaza lamp posts via `THREE.BatchedMesh` (`20 -> 3` draw calls) to keep net scene draw calls at/below baseline under **PREMIUM HANDCRAFTED STORYBOOK DIORAMA**.

## Skill Utilization Matrix

| Skill | Available | Instructions inspected | Applicable | Applied | Evidence | Reason excluded or limitations |
|-------|-----------|------------------------|-----------|---------|----------|--------------------------------|
| `animate-procedural-birds` | Yes | Yes | Relevant | Yes | `src/scene/builders/ambientBird.ts`, `orchardMicroLife.ts`, `ambientBird.test.ts` | Replaced flat orchard minis & added pond/noticeboard/bridge perches |
| `threejs-resources` | Yes | Yes | Relevant | Yes | `src/scene/builders/plazaLamps.ts`, `plazaLamps.test.ts` (`THREE.BatchedMesh`) | Applied top recommendation to offset bird mesh count |
| `dream-loop` | Yes | Yes | Relevant | Yes | Live Chromium captures (`r1`–`r3`), caught & fixed `bridge_sparrow` contrast/yaw | Headless SwiftShader used (software WebGL parity verified) |
| `light-a-threejs-workspace` | Yes | Yes | Partial | Yes | Calibrated `MaterialPalette` PBR roughness + dusk-reactive `lanternMat` bulb batch | Interior desk preset not imported literally |
| `control-camera-lenses` | Yes | Yes | Not | No | Fixed `28°` isometric FOV (`VISUAL_IDENTITY.md` §7) + camera lock | Excluded — would break isometric craft & `roomFraming.test.ts` |
| `design-glass-game-hud` | Yes | Yes | Not | No | N/A | Excluded — `AGENTS.md` §2 forbids `backdrop-filter` over WebGL |
| `shade-glass-button-press` | Yes | Yes | Not | No | N/A | Excluded — same WebGL compositor rule & opaque cream linen HUD |
| `animate-3d-construction` | Yes | Yes | Not | No | N/A | Excluded — no construction reveal sequence requested |
| `site-3d-game-structures` | Yes | Yes | Not | No | N/A | Excluded — no new buildings |
| `woodland-chapter-cameras` | Yes | Yes | Not | No | N/A | Excluded — fixed isometric world view |
| `polyhaven` | Yes | Yes | Not | No | Zero runtime fetches; 100% procedural geometry | Excluded — already covered on Bakery reference |
| `earshot` | Yes | Yes | Not | No | Pure visual/scene polish scope | Excluded — zero audio changes |
| `cozy-character-dialogue` | Yes | Yes | Not | No | Pure scene scope | Excluded — zero dialogue copy modified |
| `mengto` | Yes | Yes | Not | No | N/A | Meta index for above MengTo sub-skills |

## What Was Integrated & Verified

1. **Articulated 5-Species Procedural Songbirds (`src/scene/builders/ambientBird.ts`)**:
   - Five distinct species profiles (`SPECIES_PROFILES`: `wren`, `robin`, `finch`, `wagtail`, `sparrow`) with calibrated proportions (`wagtail` long tail `1.46×`, `sparrow` dark chestnut cap + bright cream breast contrast).
   - Multi-part craft: sculpted breast/belly (`>= 0.10` roughness step), head pivot with eye sockets & warm catchlight glints, brow streak, two-tract folding wings (primary blades + pale wing-bar coverts), tail blade, grounded feet with wrapped toes pinned at `y = 0` during perching (`feetTuck` lifts in flight), and fading soft contact shadow.
   - Pure deterministic `computeBirdCyclePose(seconds, phaseSeed, out)` (`perch -> crouch anticipation -> <= 0.24 m flutter takeoff -> landing settle`, zero per-frame allocations).
   - Shared `MaterialPalette` integration so birds respond cleanly to Morning / Golden Hour / Dusk key and IBL curves.
2. **Living Neighborhood Perches (`orchardMicroLife.ts`, `ambientBird.ts`, `environmentRenderer.ts`)**:
   - **Fern Hollow Orchard (`buildOrchardAmbientExtras`)**: `gate_wren` (`(-2.05, 2.23, -14.9)`), `bench_robin` (`(-11.32, 0.76, -20.15)`), `east_finch` (`(-0.9, 1.785, -14.9)`).
   - **Willow Square Landmarks (`buildNeighborhoodBirdsRig`)**: `pond_pier_wagtail` (`(1.74, 1.28, 15.26)` on Mirror Pond mooring post), `noticeboard_wren` (`(4.76, 2.028, -3.2)` on Noticeboard shingle ridge), `bridge_sparrow` (`(-1.78, 1.445, 13.25)` on Cedar Footbridge NE top rail).
   - Weather & daylight gated cleanly by `EnvironmentVisualController` (`songbirdsActive` hides birds in `light_rain` and `dusk` roosting).
3. **`THREE.BatchedMesh` Plaza Lamp Offset (`src/scene/builders/plazaLamps.ts`)**:
   - Collapses the 4 Plaza Lamp Posts (`20` individual meshes) into `3` mixed-geometry `THREE.BatchedMesh` draws (`plinthBatch`, `ironBatch` with `castShadow`, `bulbBatch` sharing dusk-reactive `lanternMat`) plus `staticContactShadows` discs.
   - Live Chromium `?perf=1` verification measured **`1,297` draw calls**, **`302,760` triangles**, **`0` console errors**, and verified dusk lamp luminescence synchronized with gazebo festoons.
