# Ambient Neighborhood Bird (Skill: animate-procedural-birds)

**Date**: 2026-12-01  
**Skill applied**: `skills/animate-procedural-birds/SKILL.md` (MengTo)  
**Status**: Implementation landed — `src/scene/builders/ambientBird.ts`

**Goal**: Lightweight procedural ambient bird that can perch, hop, and take short flights in the LITTLE SOMEWHERE diorama without breaking the PREMIUM HANDCRAFTED STORYBOOK DIORAMA identity or the three-layer architecture.

## Skill Utilization Matrix

| Skill | Available | Instructions inspected | Applicable | Applied | Evidence | Reason excluded or limitations |
|-------|-----------|------------------------|-----------|---------|----------|--------------------------------|
| animate-procedural-birds | Yes | Yes | Relevant | Yes | `src/scene/builders/ambientBird.ts` + this note | — |
| design-glass-game-hud | Yes | No | Not | No | — | Pure ambient 3D creature, no HUD |
| site-3d-game-structures | Yes | No | Not | No | — | No buildings |
| animate-3d-construction | Yes | No | Not | No | — | No construction sequence |
| control-camera-lenses | Yes | No | Partial | No | — | Future close-up of bird could use it; out of scope for this task |
| light-a-threejs-workspace | Yes | No | Not | No | — | Exterior ambient, not desk interior |
| shade-glass-button-press | Yes | No | Not | No | — | No interactive glass UI |
| woodland-chapter-cameras | Yes | No | Partial | No | — | Camera work deferred; bird must work under existing isometric framing |

## What was implemented

`createProceduralSongbird()` in `src/scene/builders/ambientBird.ts`:

- Origin between the feet.
- Separate groups: body, breast, headPivot (with eyes), left/right wing roots (primary + covert tracts), tail, planted legs, soft contact shadow disc.
- `pose(seconds, flightWeight)` API — time in seconds, flightWeight 0 (folded) → 1 (open + flap).
- Independent phases for hop, head turns, tail flicks, wing fold/open.
- Planted feet stay fixed; whole body lifts on hop.
- Soft radial contact shadow that scales with hop height.
- MeshBasic materials + zero per-frame allocations (software-GL friendly).
- Optional scale / seed / plumage / breast / beak colors for variation.

Existing orchard songbirds in `orchardMicroLife.ts` (`buildOrchardAmbientExtras`) remain the currently mounted instances. The new builder is ready to replace or supplement them (same anchor list, same update cadence).

## Next integration steps

1. In `buildOrchardAmbientExtras`, swap the simple 5-part songbirds for `createProceduralSongbird` instances using the existing `ORCHARD_SONGBIRD_ANCHORS`.
2. Drive a light state machine (perch → occasional hop → short flightWeight pulse → re-perch) from the existing `update(elapsed, opts)`.
3. Verify silhouette at gameplay zoom under golden / dusk lighting and software-GL path.
4. Optional: local directional shadow camera only if a dedicated close-up camera is added later.

## Project constraints respected

- 100% procedural Three.js, no external meshes or runtime fetches.
- Lives in `src/scene/builders/` only.
- No photoreal feather shaders.
- Compatible with the zero-GC / InstancedMesh / software-GL contracts used by other micro-life.
