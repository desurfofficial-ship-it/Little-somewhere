# Ambient Neighborhood Bird (Skill: animate-procedural-birds)

**Date**: 2026-12-02  
**Skill applied**: `skills/animate-procedural-birds/SKILL.md` (MengTo) + `skills/threejs-resources/SKILL.md`  
**Status**: Integrated & Verified — `src/scene/builders/ambientBird.ts` mounted in `src/scene/builders/orchardMicroLife.ts` (`buildOrchardAmbientExtras`)

**Goal**: Lightweight procedural ambient bird that can perch, hop, and take short wing-open flutters in the LITTLE SOMEWHERE diorama without breaking the PREMIUM HANDCRAFTED STORYBOOK DIORAMA identity or the three-layer architecture.

## Skill Utilization Matrix

| Skill | Available | Instructions inspected | Applicable | Applied | Evidence | Reason excluded or limitations |
|-------|-----------|------------------------|-----------|---------|----------|--------------------------------|
| animate-procedural-birds | Yes | Yes | Relevant | Yes | `src/scene/builders/ambientBird.ts`, `src/scene/builders/orchardMicroLife.ts`, `src/scene/orchardMicroLife.test.ts` | Live Chromium capture stayed centered at Cottage/Plaza; wing flutter validated in unit suite |
| threejs-resources | Yes | Yes | Relevant | Yes | `src/scene/builders/plazaLamps.ts` (`BatchedMesh` 20 -> 3 draws), `envMapIntensity` `0.6->0.85` / `1.0->1.2` across builders | Offsets songbird mesh draws cleanly (`-17` draws on plaza lamps) |
| cozy-character-dialogue | Yes | Yes | Not | No | — | Visual/3D task; daily needs echo already authored hyphen-free |
| design-glass-game-hud | Yes | No | Not | No | — | Pure ambient 3D creature, no HUD (`backdrop-filter` disallowed over WebGL) |
| site-3d-game-structures | Yes | No | Not | No | — | No buildings modified structurally |
| animate-3d-construction | Yes | No | Not | No | — | No construction sequence |
| control-camera-lenses | Yes | No | Partial | No | — | Future close-up of bird could use it; out of scope for this task |
| light-a-threejs-workspace | Yes | No | Not | No | — | Exterior ambient, not desk interior |
| shade-glass-button-press | Yes | No | Not | No | — | No interactive glass UI |
| woodland-chapter-cameras | Yes | No | Partial | No | — | Camera work deferred; bird works under existing isometric framing |

## What was implemented

1. **`createProceduralSongbird()` in `src/scene/builders/ambientBird.ts`**:
   - Origin between the feet; composite groups: body, breast, headPivot (with 2 eyes), left/right wing roots (primary + covert tracts), tail, planted legs, soft contact shadow disc (`clamp`ed scale/opacity during flutter lift).
   - `pose(seconds, flightWeight)` API — time in seconds, `flightWeight` `0` (folded) -> `1` (open + flap).
   - MeshBasic materials + zero per-frame allocations (software-GL safe).
2. **Mounted & animated in `buildOrchardAmbientExtras()` (`src/scene/builders/orchardMicroLife.ts`)**:
   - Swapped the 5-part inline songbirds for 3 `createProceduralSongbird` instances across `ORCHARD_SONGBIRD_ANCHORS` (`gate_wren`, `bench_robin`, `east_finch`), wrapped inside named anchor `THREE.Group`s.
   - Zero-GC staggered perch -> hop -> smooth `flightWeight` flutter pulse -> re-perch cycle inside `update(elapsed, opts)`, and full `.dispose()` cleanup on unmount.

## Project constraints respected

- 100% procedural Three.js, no external meshes or runtime fetches.
- Lives in `src/scene/builders/` only.
- No photoreal feather shaders.
- Compatible with the zero-GC / `BatchedMesh` / `InstancedMesh` / software-GL contracts used across the diorama.
