# Ambient Neighborhood Bird (Skill: animate-procedural-birds)

**Date**: 2026-12-01  
**Skill applied**: `skills/animate-procedural-birds/SKILL.md` (MengTo)  
**Goal**: Add a lightweight, procedural ambient bird that can perch, hop, and take short flights in the LITTLE SOMEWHERE diorama without breaking the PREMIUM HANDCRAFTED STORYBOOK DIORAMA identity or the three-layer architecture.

## Skill Utilization Matrix

| Skill | Available | Instructions inspected | Applicable | Applied | Evidence | Reason excluded or limitations |
|-------|-----------|------------------------|-----------|---------|----------|--------------------------------|
| animate-procedural-birds | Yes | Yes | Relevant | Yes | This note + starter sketch | — |
| design-glass-game-hud | Yes | No | Not | No | — | Pure ambient 3D creature, no HUD |
| site-3d-game-structures | Yes | No | Not | No | — | No buildings |
| animate-3d-construction | Yes | No | Not | No | — | No construction sequence |
| control-camera-lenses | Yes | No | Partial | No | — | Future close-up of bird could use it; out of scope for this task |
| light-a-threejs-workspace | Yes | No | Not | No | — | Exterior ambient, not desk interior |
| shade-glass-button-press | Yes | No | Not | No | — | No interactive glass UI |
| woodland-chapter-cameras | Yes | No | Partial | No | — | Camera work deferred; bird must work under existing isometric framing |

## Design decisions (from the skill)

1. **Species & silhouette**  
   Prefer a small, readable neighborhood bird (house sparrow / light wagtail-inspired). Longish tail, modest bib, pale wing bar. Silhouette must still read at gameplay zoom against both light paths and darker foliage.

2. **Origin & grouping**  
   Origin between the feet. Separate groups for: breast/body, neck/head, left/right wing, tail. Eyes as child objects of the head for future focus / look-at.

3. **Wings**  
   Two overlapping feather tracts per wing (primaries + coverts). Same geometry for folded and open poses. Flight weight 0 → 1 drives fold/open.

4. **Feet & contact**  
   Fixed contact point on perch. Toes projected onto surface tangent. Planted feet stay fixed until takeoff. Weight shifts affect breast/hips only.

5. **Animation phases (time in seconds)**  
   - Idle settle + occasional tail flick / head turn  
   - Hop (compress → launch → tuck feet → extend on contact → short recovery)  
   - Short flight (takeoff → glide/flap → land)  
   All driven by a single `pose(seconds, flightWeight)` style API so 30/60 fps stay consistent.

6. **Shadows**  
   Soft radial contact shadow under the bird (project style already used by other actors). For future close-ups a local directional shadow camera can be added; keep it optional and gated.

7. **Project constraints**  
   - 100% procedural Three.js (no external meshes or runtime fetches).  
   - Shared palette materials / low draw-call cost (InstancedMesh friendly if multiple birds later).  
   - Lives in `src/scene/` only; pure pose math can be extracted to a tiny helper that stays testable.  
   - Must not introduce photoreal feather shaders or break software-WebGL path.

## Starter API sketch (illustrative)

```ts
// src/scene/ambientBird.ts (sketch — not yet wired)
import * as THREE from 'three';

export type BirdPose = {
  seconds: number;
  flightWeight: number; // 0 = fully folded, 1 = open
};

export function createNeighborhoodBird(THREE: typeof import('three')) {
  const root = new THREE.Group(); // origin between feet
  // ... body, head, wings, tail groups built procedurally ...
  // soft contact shadow disc at y ≈ 0.02

  function pose(seconds: number, flightWeight: number) {
    // independent phases for head, tail, hop, wing fold
    // keep planted feet fixed until takeoff
  }

  return { root, pose, eyes: /* head-space eye objects */ };
}
```

## Next steps (not in this change)

- Implement the procedural geometry following the skill’s feather and contact rules.  
- Place 1–3 instances on existing perches / roof edges with simple state machine (perch → hop → short flight → re-perch).  
- Verify silhouette readability at gameplay camera distance and under golden/dusk lighting.  
- Add optional local shadow camera only if a dedicated close-up camera is introduced later.

This change records the skill-driven design decision and keeps the implementation path aligned with AGENTS.md and the visual constitution.
