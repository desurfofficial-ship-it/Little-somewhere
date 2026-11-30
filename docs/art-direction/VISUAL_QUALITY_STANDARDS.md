# VISUAL_QUALITY_STANDARDS.md — Reviewable Visual Quality Requirements & Checklist

This document translates **PREMIUM HANDCRAFTED STORYBOOK DIORAMA** (`docs/art-direction/VISUAL_IDENTITY.md`) into concrete, inspectable standards and an asset-review gate for all visual work in **LITTLE SOMEWHERE**.

---

## 1. Per-Domain Quality Standards

### A. Buildings & Architecture
1. **Silhouette & Massing**: Minimum **3 structural scales**—grounded foundation plinth (`y = 0`), main wall mass with corner framing/wainscot trim, and articulated roofline (overhangs `>= 0.35m`, fascia/bargeboard or ridge beam, chimney/dormer or spire detail).
2. **Structural Integrity**: All awnings, porch roofs, balconies, and signs MUST connect via visible posts, brackets, or wall mounts. Zero floating geometry.
3. **Openings**: Doors sit inside a frame + threshold step aligned to the walkable approach; windows have outer frame, recessed sill, glass pane, and at least one storybook detail (muntin crossbars, shutters, flower box, or warm interior glow).
4. **Hero Uniqueness**: Every named building (*Willow Step Cottage*, *Hearth & Crumb*, *Linden Book Nook*, *Copperwheel Cottage*, *Sunbeam Greenhouse*, *Pinecone Woodshop*, *Old Bell Gazebo*) must exhibit distinct silhouette cues (roof pitch, porch/awning shape, shop props, or chimney style), never identical recolored clones.
5. **Grounding**: Solid contact shadow/AO skirt at `y = 0.015–0.025` beneath the plinth so buildings read anchored even when dynamic shadows are off.

### B. Characters
1. **Proportions & Craft**: Stylized 3-head/storybook proportions (`heightScale` matched to character age/build), tapered torso/coat silhouette, articulated sleeve cuffs and hands, collar/scarf wrap, and grounded boots with contact shadow disc.
2. **Face & Head Readability**: Clearly sculpted hair volume + bangs/parting, nose hint, warm cheek tint, and two-tone eyes (dark iris + tiny highlight) or glasses/hat silhouette readable in isometric zoom `0.85–1.15`.
3. **Silhouette Identity**: Every resident retains unique hat/hair, palette, and signature prop (e.g. satchel + stamped envelope, watering can, violin case, sketchbook, sourdough loaf).
4. **Pose & Rig Contract**: Must expose `CharacterRig` joints (`root`, `bodyGroup`, `leftLeg`, `rightLeg`, `leftArm`, `rightArm`, `headGroup`, `ringMesh`, `questPip`) cleanly pivoted at hip/shoulder/neck joints rather than mid-limb centers.

### C. Vegetation (Trees, Shrubs, Flowers & Grass)
1. **Multi-Cluster Sculpted Canopy**: Trees MUST combine a flared, root-buttressed trunk (`1–3` visible branch forks) with **overlapping radially sculpted foliage lobes** (`makeOrganicFoliageLobe` coherent vertex displacement so silhouettes read as scalloped leaf masses rather than bare geometric spheres or lollipop polyhedra).
2. **Botanical Variety & Sill Clearance**: Ground-level clovers use 3-leaflet trefoils (`4`-leaflet rare accents in Sorrel Hollow); grass clumps use curved multi-blade tufts (`>= 3–5` blades); blossoms show a visible foliage base + stems/calyx + cupped petals (`3–5` petals) with warm centers (`>= 2` hues per bed); building window planters sit cleanly clear of window sills so buds and blooms read from isometric distance across all growth scales (`0.55`–`1.15`).
3. **Instanced & Merged Craft**: Perimeter boundaries use layered grove trees, `InstancedMesh` flowering hedgerows (`3` draws for `32` bushes), and weathered split-rail/fieldstone walls; climbing ivy (`Gazebo`) and `gardenBed` growth stages merge stems, foliage, and petals by material (`<= 3` draws per cluster) with seasonal tinting wired for orchard crowns as well as grove/wilds canopies.
4. **Watercolor Meadow Grounding**: Ground meadow textures (`createMeadowTexture`) must pair soft multi-scale watercolor turf washes and curved grass strokes with macro lightmap variation—never uniform high-contrast polka-dot speckles.
5. **Botanical Catalog & Asset Registration (`src/scene/botanicalCatalog.ts`)**:
   - **7 Authoritative Categories (`BOTANICAL_CATEGORIES`)**: `tree`, `shrub`, `flower`, `grass_groundcover`, `garden_plant`, `herb`, `other_natural`.
   - **Single Registry & Zero-Orphan Rule**: Every species (`baseline` or `expansion`) MUST be registered in `BOTANICAL_CATALOG` with category, silhouette description, calibrated storybook hexes, district `placementZones`, and `renderTarget`, AND actively mounted in the live 3D scene (`src/scene/botanicalCatalog.test.ts` fails on orphaned catalog IDs).
   - **Asset Design & Visual Consistency**: Geometry builders merge sub-parts by material (`safeMergeGeometries`) with bottom-center `y = 0` pivots, `3`-scale readability (bark/stem base, leaf mass, bloom/crest accent), shared palette materials (`MaterialPalette`) obeying roughness contrast, and curated 3-hue cottage window-box palettes (`flowerColors` in `buildings.ts`).
   - **Placement Hygiene (`src/scene/builders/neighborhoodFlora.ts`)**: All placements classify explicitly as `outer_perimeter`, `water_edge`, `architectural_skirt`, or `walkable_margin`. `walkable_margin` points are validated against `isPointWalkable(x, z, 0.34)`, `COBBLE_RECTS`, Fountain Plaza radius, and `PROP_INTERACTABLES`/`SEAT_SPOTS` clearance (`>= 0.92m`). Never alter `BOX_OBSTACLES`/`CIRCLE_OBSTACLES` for decorative flora.
   - **Variation & Performance**: Apply deterministic yaw/scale asymmetry, per-instance `setColorAt` accents, wind sway via `applyAmbientSway`, edge-triggered `setSeason()` palette curves (`spring`, `summer`, `autumn`, `winter`), and `InstancedMesh` batching keeping full-species parity under `isSoftwareGl` and net draw calls well below the `2,242` measured baseline.
   - **Future Asset Additions**: Add the `BotanicalSpeciesDef` entry in `BOTANICAL_CATALOG`, implement a merged multi-part builder in `botanicalCatalog.ts`, mount it in `neighborhoodFlora.ts` (or a dedicated district builder wired into `NeighborhoodCanvas.tsx` + `EnvironmentVisualController`), and verify via `src/scene/botanicalCatalog.test.ts` and desktop/mobile live captures.

### D. Pathways & Street Furniture
1. **Clean Edges**: Cobblestone lanes and plazas must meet grass cleanly with **curb stones, moss/clover edge tufts, or stepped flagstones**—zero accidental green sliver gaps or overlapping Z-fighting planes (`>= 0.02m` vertical separation).
2. **Artisan Props**: Benches, mailboxes, noticeboards, tea carts, lamps, and signs must be composite `4–10` part assemblies with readable function (slatted seat + legs + armrest, lamp post base + bracket + glass lantern housing, supported canopy posts).

### E. Materials & Textures
1. **Material Contrast**: Adjacent parts MUST vary roughness by `>= 0.25` (e.g., matte plaster `0.86` vs glazed ceramic `0.42` vs brushed brass `0.25`).
2. **ACES Calibration**: Ground meadow and stone textures must retain visible mid-tone texture contrast (`#5D8548` meadow, `#8E7D67`–`#B9A88F` cobble) under `ACESFilmicToneMapping` without bleaching to flat pastel cream.
3. **Shared Resource Discipline**: Palette materials should be cached/shared (`materialRegistry`) rather than instantiating redundant `MeshStandardMaterial` clones per small part.
4. **Zero External Assets**: All textures procedural (`CanvasTexture` with `SRGBColorSpace` on albedo maps and `maxAnisotropy` set).

### F. Lighting & Atmosphere
1. **Balanced Warm/Cool Contrast**: Directional key light (`castShadow` on GPU) paired with cool sky/warm ground `HemisphereLight` + `RoomEnvironment` IBL + horizon-matched `Fog`.
2. **Dusk & Golden Hour Warmth**: Windows (`emissiveIntensity`), porch lanterns, and plaza festoons visibly brighten across `golden` -> `dusk` to create cozy focal pools without washing out terrain.
3. **No Expensive Post-Processing Overheads**: Achieve richness via calibrated albedo, lighting curves, and emissive contrast—no heavy screen-space bloom/SSAO passes on mobile.

### G. Animation & Environmental Life
1. **Distance-Synced Stride**: Walking legs/arms and vertical bounce sync to actual ground displacement (`stepDist`); resting actors return smoothly to neutral stance with gentle breathing/head micro-motion.
2. **Pivoted Joints**: Limbs rotate around shoulder/hip/bell pivots, not geometric centers.
3. **Living Props**: Fountain droplets arc smoothly, mailbox flags respond to unread state, bell physics uses real clamped frame `dt`, and optional gentle breeze sway/smoke wisps stay pooled and zero-GC.

### H. UI & HUD Presentation
1. **Storybook Materiality**: Warm cream-linen surfaces (`#FAF5EC`), warm stone borders (`#D4C4AE`), espresso ink (`#2D241E`), Fraunces + Plus Jakarta Sans + JetBrains Mono (`tabular-nums`).
2. **Viewport Dominance**: `>= 85%` unobstructed 3D scene during play; top HUD single-row without wrapping on `390px` mobile; no `backdrop-filter` over WebGL.
3. **Touch & Accessibility**: All interactive controls `>= 44×44px` hitboxes with semantic `<button>`/`<dialog>` markup.

---

## 2. Mandatory Asset-Review Checklist

Before any visual asset, scene section, or UI adjustment is marked complete, the implementer must verify every box:

- [ ] **3-Scale Silhouette**: Asset has distinct primary mass, secondary framing, and micro storybook detail (no unfinished raw primitive placeholders).
- [ ] **Structural Connection**: Every awning, sign, roof, lamp, and prop sits flush or visibly supported; nothing floats in air.
- [ ] **Collision & Interaction Parity**: Visual footprint matches `BOX_OBSTACLES` / `CIRCLE_OBSTACLES` and `PROP_INTERACTABLES` (`npm test` passes).
- [ ] **Material & Roughness Contrast**: Matte vs satin/glazed vs metallic contrast reads clearly under `ACESFilmicToneMapping` without chalky blow-out.
- [ ] **Grounding**: Asset rests at `y = 0` with contact shadow / AO skirt effective even when `shadowMap.enabled === false` (`isSoftwareGl`).
- [ ] **Shared Resources & Draw-Call Budget**: Reuses cached materials / `InstancedMesh` where appropriate; zero per-frame `new Vector3/Color/Material` allocations in `tick()`.
- [ ] **Draw-Call Budget Reconciliation (explicit — BUILD 02 §14.3 claim completed by BUILD 03, audit deviation A8)**: the frozen "≤ 120–150 draw calls" line predates the scene's density and never described the real diorama; the honest measured BUILD 01 baseline was ≈2,238–2,242. Binding rule: **the fresh-save operating state holds net at or below the measured baseline (BUILD 03 measures exact parity: 1704 = 1704 same-save)**, and any addition to a fully-progressed state must name its draw-call offset and ride the sanctioned reduction tools (instanced contact-disc batches, merged-geometry builders). BUILD 03's full-progress register: +49 calls for every Doc 07 §5 signal earned at once, −25 already recovered by the merge pass, programs/textures unchanged. See `visual-identity-evolution/implementation/build03-03-implementation-report.md` §7 and `VISUAL_IDENTITY.md` §10. **BUILD 04 register (explicit):** veteran full-progress measured 2304 → 2305 (+1 ≈ 0.04 %, inside session variance; `geometries` unchanged at 2196 and `textures` unchanged at 22 — zero new scene meshes; the +2,412 triangles are the merged mitten wrist bridges across 11 rigs, and the +5 programs are the ambient-sway shader variants on existing cached materials). DOM-side Phase 7 work (tokens, icons, thumbnails, portraits, a11y) renders zero new scene draw calls. See `visual-identity-evolution/implementation/build04-implementation-report.md` §9 and `download/asset-qa/build04-validation/{baseline-perf.jsonl,metadata.jsonl}`.
- [ ] **4-Phase Lighting Check**: Looks harmonious in `morning`, `afternoon`, `golden`, and `dusk`.
- [ ] **Live Browser Inspection**: Captured and visually inspected in headless Chromium at `1440×900` desktop and `390×844` mobile with 0 console errors.
