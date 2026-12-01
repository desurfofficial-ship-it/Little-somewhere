# Compatible Three.js Resources for Little Somewhere

> **Status:** REFERENCE — produced by the Three.js Ecosystem Intelligence Campaign (Phase 10 verified).
> These are Three.js 0.187 built-in features and techniques that are **compatible** with Little Somewhere's architecture, visual identity, and mobile-first constraints.
> This document is a developer reference, not an implementation authorization.

## Verification basis

- Repository baseline: `main` @ `513f44a`, Three.js 0.187.0, React 19, Vite 8, TypeScript 7
- 1263 tests, tsc clean, build clean, schema v13
- Visual identity: "PREMIUM HANDCRAFTED STORYBOOK DIORAMA"
- Hard constraints: zero-GC per-frame, software-WebGL parity, deterministic simulation, no post-processing (per `06-rendering-technical-art-specification.md §1.1`), no new runtime dependencies without approval

---

## Tier 1 — Available and verified safe to adopt

These are built-in Three.js 0.187 features that are already in the project's dependency tree, require no new packages, and have been verified as compatible with the project's constraints.

### 1. `THREE.BatchMesh` (draw-call optimization)

- **What:** Multiple distinct geometries sharing one material in a single draw call with per-instance transforms and per-instance frustum culling
- **Three.js docs:** https://threejs.org/docs/#api/en/objects/BatchedMesh
- **Availability:** Built into `three` since 0.156; project is on 0.187 — already available
- **Compatibility:** Works with `MeshStandardMaterial` + `onBeforeCompile`; supported on software-WebGL (falls back to individual draws when `WEBGL_multi_draw` is unavailable)
- **Best use case:** Always-on mixed-geometry props (plaza lamp posts, festoon bulbs+wire) where `InstancedMesh` can't be used (different geometries per instance)
- **NOT recommended for:** The orchard lanterns (only 20 draws, 0.87% of scene; `mergeGeometries` is simpler and already in-repo with 47+ uses)
- **Phase 10 verdict:** Monitor — pilot on plaza lamp posts if draw-call reduction is desired; not urgent at current scale (~600 mobile draws)

### 2. Morph Targets (facial animation)

- **What:** Per-vertex displacement targets (`morphAttributes`) blended via `mesh.morphTargetInfluences[i]` (0..1). GPU-cheap, no extra draw calls
- **Three.js docs:** https://threejs.org/docs/#api/en/core/BufferGeometry (morphAttributes)
- **Availability:** Built into `MeshStandardMaterial` when `morphTargets: true`
- **Compatibility:** Works with existing `onBeforeCompile` shaders (chunks are inherited). However, `customProgramCacheKey` must be updated to encode morph state to prevent cache-key collisions
- **Best use case:** Smooth mouth expression transitions (smile ↔ surprised "o") — currently a hard-cut `visible` toggle
- **Constraint:** Morph targets require identical vertex count and ordering across all targets. The existing `mouthSmile` (TorusGeometry arc, 98 vertices) and `mouthO` (TorusGeometry ring, 72 vertices) are **topologically incompatible** — would require authoring new geometries from scratch
- **Phase 10 verdict:** Rejected for the current mouth implementation; a simpler scale-based crossfade was adopted instead (commit `513f44a`). Revisit if the character rig is rebuilt with morph-compatible geometry

### 3. `MeshPhysicalMaterial` (clearcoat + sheen)

- **What:** Extends `MeshStandardMaterial` with `clearcoat` (lacquer/ceramic glaze specular), `sheen` (velvet/fabric rim), `iridescence`, `transmission` (glass/water)
- **Three.js docs:** https://threejs.org/docs/?q=physical#api/en/materials/MeshPhysicalMaterial
- **Availability:** Built into `three`; no new dependency
- **Compatibility:** `onBeforeCompile` chunks (`#include <common>`, `#include <begin_vertex>`, `#include <color_fragment>`, `#include <opaque_fragment>`) are inherited from `MeshStandardMaterial` — existing shaders carry over. Cache key needs a `phy:` prefix to prevent cross-class collision
- **Best use case:** Clearcoat on glazed ceramics, sheen on wool knits — both are explicit `VISUAL_IDENTITY.md §4` surface classes
- **Constraints:**
  - Clearcoat adds ~+20-30% fragment cost on affected materials
  - Sheen adds ~+10-15% fragment cost
  - First-use compile: ~50-150ms on mid-mobile, ~500ms-2s on SwiftShader (re-introduces the stall the `renderer.compile()` skip was added to prevent)
  - `transmission` requires a transmission render pass — forbidden on mobile
- **Phase 10 verdict:** Rejected for clearcoat (sub-pixel gain on 5-8px ceramics; wrong aesthetic — pushes toward "wet/lacquer" look). Simpler alternative: tighten existing `envMapIntensity` (0.6→0.85 for ceramics, 1.0→1.2 for brass) — 1 line, zero risk

### 4. `THREE.Sky` addon (atmospheric scattering)

- **What:** Procedural sky dome with Preetham Rayleigh/Mie scattering. Sun-driven sky color, horizon haze
- **Three.js docs:** https://threejs.org/docs/?q=sky#api/en/objects/Sky
- **Availability:** `three/addons/objects/Sky.js` — no new package, but needs to be added to `vite.config.ts` `optimizeDeps.include`
- **Compatibility:** One fullscreen quad/dome with ~40 ALU ops per fragment. Software-WebGL safe
- **Best use case:** Layered at 25-35% opacity over the existing 4-color phase background to add soft horizon depth at dusk (the weakest current visual phase)
- **Constraint:** Preetham skies trend toward photographic realism — must be layered at low opacity to preserve the matte-clay foreground read
- **Phase 10 verdict:** Experiment first — needs a Phase-0 A/B capture (4-phase × 4-season headless screenshots) before adoption

### 5. `THREE.FogExp2` (exponential fog)

- **What:** Exponential distance fog (`density` scalar) vs the current linear `near/far` `THREE.Fog`
- **Three.js docs:** https://threejs.org/docs/?q=fog#api/en/scenes/FogExp2
- **Availability:** Built into `three`
- **Compatibility:** Identical per-fragment cost to current linear fog
- **Phase 10 verdict:** Rejected — marginal gain. The current linear fog with per-weather near/far tuning (misty=26/68, rain=32/76, default=42/86) provides better authorial control over the horizon line

---

## Tier 2 — Available but deferred

These features are available and compatible but not currently justified.

### 6. TSL (Three.js Shader Language) / NodeMaterial

- **What:** TypeScript-first node-graph shader language. Replaces `onBeforeCompile` injection with composable nodes
- **Three.js docs:** https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language
- **Availability:** Solid for new shaders in 0.187; runs on WebGL2 via the WebGL backend
- **Best use case:** WebGPU-readiness — `onBeforeCompile` does not work with `WebGPURenderer`; TSL is the only path forward if the project ever migrates
- **Phase 10 verdict:** Defer — no WebGPU goal today. Track quarterly. When triggered, port the 4 existing `onBeforeCompile` shaders one at a time (water first — highest complexity)

### 7. `three-mesh-bvh` (BVH-accelerated raycasting)

- **What:** Bounding Volume Hierarchy for Three.js meshes; accelerates `raycast` from O(N×triangles) to O(log N)
- **URL:** https://github.com/gkjohnson/three-mesh-bvh
- **Compatibility:** Pure JS, ~30KB, no shader cost. BVH build is one-time at scene construction
- **Phase 10 verdict:** Monitor — picking currently runs against ~30 invisible proxy meshes (microseconds). Revisit only if picking moves to full-scene raycasts or the world grows past the current single-district scale

### 8. `three-bvh-csg` (Constructive Solid Geometry)

- **What:** Boolean union/subtract/intersect on `BufferGeometry` via BVH
- **URL:** https://github.com/gkjohnson/three-bvh-csg
- **Compatibility:** Build-time only — CSG output is baked into static geometry at scene construction; zero runtime cost
- **Best use case:** Carving window openings, door jambs, complex roof joinery from primitive operations
- **Phase 10 verdict:** Monitor — worth a spike when the next major building-interior build lands. Not justified for retrofitting the 24 tested builders

---

## Tier 3 — Rejected (incompatible with project constraints)

These technologies were investigated and explicitly rejected. Documented here to prevent repetitive research.

| Technology | Reason for rejection |
|------------|---------------------|
| EffectComposer / UnrealBloom / pmndrs postprocessing | Prohibited by `06-rendering-technical-art-specification.md §1.1` and `VISUAL_IDENTITY.md §2` (neon/cyberpunk); violates software-WebGL parity + zero-GC |
| `MeshToonMaterial` | Wrong aesthetic (anime cel, not warm clay) |
| All physics engines (Rapier, Cannon, Jolt, planck) | Already rejected by standing audit; no re-evaluation triggers fire |
| `three-pathfinding` (NavMesh) | Wrong data shape (waypoint graph, not grid); breaks determinism |
| `recast-navigation` (WASM) | Same payload/determinism constraints as rejected JoltPhysics |
| `proctree.js` / L-system tree generators | Photorealistic; violates "handcrafted, never procedurally generic" |
| `three.terrain.js` / heightmap terrain | Conflicts with flat-tabletop-diorama identity |
| Three.js `Water` / `Water2` addons | Realistic ocean; existing storybook water shader is richer for this identity |
| GPU instanced billboard grass | Photorealistic; existing 5-blade instanced fan is more storybook |
| `react-three-fiber` + `@react-three/drei` | Architectural conflict with AGENTS.md §2 single-mount canvas |
| GSAP / Anime.js / Tween.js | Redundant with existing procedural system; non-deterministic |
| `rbush` / `kdbush` (spatial indexing) | Explicitly gated by audit (N≥500); currently N=10, scans in microseconds |
| `sat.js` (SAT collision) | All obstacles are AABBs + circles; radius-inflated point tests are sufficient |
| CSM (Cascaded Shadow Maps) | Wrong scene scale (tabletop, not outdoor world) |
| VSM (Variance Shadow Maps) | Light-bleeding risk on dense architecture |
| Quaternius / Kenney asset packs | "Generic low-poly asset-pack look" explicitly prohibited |

---

## Existing in-house equivalents that are already above ecosystem quality

The Phase 10 verification established that Little Somewhere's existing implementation is **already above ecosystem-library quality** for its specific visual identity. These in-house systems should be extended, not replaced:

| In-house system | Ecosystem equivalent | Why the in-house version is better |
|-----------------|---------------------|-----------------------------------|
| `ambientSway.ts` (foliage wind) | GPU grass wind systems | Shader-driven, draw-call neutral, per-instance phase from `instanceMatrix[3]`; winter attenuation; zero per-frame JS |
| `waterShaders.ts` (3 storybook water materials) | Three.js `Water`/`Water2` | Caustics, depth gradient, Fresnel, shoreline foam, raindrop ripples, interactive splash, winter ice, dusk lantern shimmer — all in `onBeforeCompile` |
| `contactShadows.ts` (instanced contact shadows) | Blob shadow / drop ellipsoid | 91 discs batched into 17 instanced buckets; static vs. dynamic split; zero per-frame cost |
| `MaterialPalette` + `STORYBOOK_PALETTE` | Material libraries | 33 calibrated hexes, 9 procedural CanvasTexture map families, per-material `envMapIntensity`, `onBeforeCompile` ground-gradient + clay-wrap |
| `botanicalDressing.ts` CLUSTER_ANCHORS | Scatter libraries | ⅔ hand-authored clusters + ⅓ scatter, walkable/cobble validation, deterministic seed |
| `makeOrganicFoliageLobe()` | Tree generators | Deterministic icosahedron vertex nudges producing scalloped leaf masses — more storybook than any tree generator |
| `cobbleNetwork.ts` (single merged geometry) | Delaunay tessellation | Grid-decomposed, world-aligned UVs, skirt walls only at true boundaries; eliminates z-fighting |
| Seasonal multi-layer system | No ecosystem equivalent | Per-instance tint + material wash + hidden season groups + snow particles + spring spread + within-season drift + winter ice + seasonal hemisphere moods |

---

## Recommended next steps (not authorizations)

1. **Pilot `BatchedMesh` on plaza lamp posts** (always-on, mixed geometries, 3 materials) — if draw-call reduction is desired
2. **Experiment with `THREE.Sky` at low opacity** — A/B capture at 4 phases × 4 seasons; ship only if horizon-depth gain is clear without breaking the matte-clay foreground
3. **Track TSL quarterly** — port the 4 `onBeforeCompile` shaders when the project commits to WebGPU
4. **Monitor `three-mesh-bvh`** — revisit if the world grows past single-district scale
5. **Do NOT adopt any rejected technology** without a material change in the project's constraints or identity

---

## Sources

- Three.js official documentation: https://threejs.org/docs
- Three.js Resources (ecosystem directory): https://threejsresources.com (333 tools, 30 categories)
- Phase 10 verification report: 6 independent agents (A-F), ~50K tokens of investigation
- Repository source code: `src/scene/` (92 files), `src/game/` (83 files)
- `docs/art-direction/visual-identity-evolution/06-rendering-technical-art-specification.md`
- `docs/art-direction/VISUAL_IDENTITY.md`
- `docs/audits/2026-11-30-joltphysics-integration-audit.md`
