# Three.js Resources — Ecosystem Intelligence Skill

> **Trigger:** Any task involving Three.js rendering, materials, shaders, animation, environment, physics, navigation, or asset pipeline decisions.
> **Mandatory:** Load this skill before adopting any new Three.js technology, library, or technique.

## What this skill does

Provides verified, project-specific guidance on which Three.js ecosystem resources are compatible with Little Somewhere and which should be avoided. Based on the Phase 10 independent verification campaign (6 agents, ~50K tokens of investigation).

## Quick reference

### ✅ Safe to adopt (built-in, no new deps, verified compatible)

| Resource | Use case | Docs |
|----------|----------|------|
| `THREE.BatchMesh` | Mixed-geometry draw-call batching | [docs](https://threejs.org/docs/#api/en/objects/BatchedMesh) |
| Morph Targets | Facial expression blending (needs compatible geometry) | [docs](https://threejs.org/docs/#api/en/core/BufferGeometry) |
| `MeshPhysicalMaterial` clearcoat/sheen | Ceramic glaze, wool rim (use with caution — mobile cost) | [docs](https://threejs.org/docs/?q=physical) |
| `THREE.Sky` | Atmospheric horizon (layer at low opacity) | [docs](https://threejs.org/docs/?q=sky) |

### ⏳ Deferred (available but not currently justified)

| Resource | Why deferred |
|----------|-------------|
| TSL / NodeMaterial | Only needed for WebGPU; no current WebGPU goal |
| `three-mesh-bvh` | Picking is microseconds at current scale; revisit after district expansion |
| `three-bvh-csg` | Build-time CSG; worth a spike on next major building build |

### ❌ Rejected (incompatible with project constraints)

| Resource | Reason |
|----------|--------|
| EffectComposer / post-processing | Prohibited by visual identity spec §1.1 |
| All physics engines | Already rejected by audit |
| NavMesh / pathfinding libs | Wrong data shape; breaks determinism |
| Tree/terrain generators | Violate handcrafted identity |
| `Water`/`Water2` addons | Existing storybook water shader is richer |
| R3F / drei | Architectural conflict with single-mount canvas |
| GSAP / Anime.js / Tween.js | Redundant with procedural system |

### 🏠 In-house systems that are already above ecosystem quality

Do NOT replace these with ecosystem libraries:

- `ambientSway.ts` — optimal foliage wind (shader-driven, draw-call neutral)
- `waterShaders.ts` — 3 storybook water materials (caustics, foam, ripples, ice, shimmer)
- `contactShadows.ts` — instanced contact shadow system (91 discs → 17 buckets)
- `MaterialPalette` — shared material cache with procedural CanvasTexture maps
- `botanicalDressing.ts` — CLUSTER_ANCHORS placement (hand-authored + scatter)
- `makeOrganicFoliageLobe()` — deterministic sculpted foliage
- `cobbleNetwork.ts` — single merged cobble geometry (eliminates z-fighting)
- Seasonal multi-layer system — per-instance tint + wash + hidden groups + snow + drift + ice

## Full reference

See: `docs/research/compatible-threejs-resources.md` for the complete verified inventory with file:line evidence, compatibility analysis, mobile cost estimates, and Phase 10 verdicts.

## Ecosystem directory

Browse the wider Three.js ecosystem at https://threejsresources.com (333 tools, 30 categories). Always evaluate candidates against Little Somewhere's constraints before adopting.

## Governance

- This skill does NOT override `AGENTS.md`, `VISUAL_IDENTITY.md`, or the layer boundaries.
- Any new runtime dependency requires explicit approval.
- Prefer the project's procedural + CanvasTexture + Web Audio approach for shipped runtime content.
- When a skill conflicts with `AGENTS.md` or the art-direction docs, `AGENTS.md` wins.
