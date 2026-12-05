# Building Architecture Quality Audit — LITTLE SOMEWHERE

**Audit date**: 2026-11-20
**Auditor role**: Senior Three.js Environment Artist / Architectural Modeller / Technical Art Director
**Method**: Direct source inspection of `src/scene/builders/buildings.ts`, `src/scene/builders/landmarks.ts`, `src/scene/builders/vegetation.ts`, `src/scene/builders/orchard.ts`, `src/scene/prototypes/willowLaneDiorama.ts`, the five interior builders under `src/scene/builders/*Interior.ts`, `src/game/worldMap.ts`, and the interior bounds/walkability modules (`src/game/cottage.ts`, `bakery.ts`, `bookNook.ts`, `copperwheel.ts`, `greenhouse.ts`). All dimensions below are computed from the actual geometry constants in those files — nothing is estimated from screenshots.
**References**: `docs/art-direction/VISUAL_IDENTITY.md` (Premium Handcrafted Storybook Diorama), `docs/art-direction/VISUAL_QUALITY_STANDARDS.md` (per-domain review gate), `docs/art-direction/VISUAL_AUDIT.md` (2026-11-18 baseline audit, largely remediated), `docs/art-direction/VISUAL_TRANSFORMATION_ROADMAP.md` (Stage 2 — Signature Architecture).

**Scope guard**: This document is AUDIT ONLY. It changes no gameplay code, no building geometry, no collision footprints, no interaction positions, and adds no dependencies. The Copperwheel Cottage (Arthur) content is owned by another agent; it is assessed here for context, but its improvement items are flagged for coordination, not for unilateral execution.

---

## 1. Executive Summary

The neighborhood's architectural quality is **highly uneven — and the unevenness is systematic, not random**. LITTLE SOMEWHERE contains a small set of genuinely premium architectural assets (Willow Step Cottage, Old Bell Gazebo, Mossy Stone Fountain, Mirror Pond & Cedar Footbridge, Fern Hollow Orchard) and a set of buildings that all descend from **one shared parametric template** (`buildStorybookCottageCore`, `buildings.ts:98–317`) whose differentiation budget is only a roof texture, a wall color, and 2–4 loose props. The result is exactly what a player articulates informally: *"every building looks like the same house with a different paint job, the greenhouse is a glass box, and the interiors are one small room no matter how big the house looks."* That perception is **measurable and correct**:

1. **Template monoculture.** Four of the six named buildings (Bakery, Book Nook, Copperwheel, Pinecone Woodshop) are the *same 5.2–5.4 m deep gable box* with wall heights within a 0.27 m band (2.48–2.75 m), the same single extruded bevel roof (no dormers, no gable windows, no secondary masses), the same box chimney, the same lone window per wall, and the same door group. Their silhouettes are distinguishable only by roof tint. Against VISUAL_QUALITY_STANDARDS §A.4 ("never identical recolored clones"), three of the four fail the spirit of the gate.
2. **Sunbeam Greenhouse is the weakest named building.** Despite being the project's designated "glass flower house," it is one translucent box (`5.55 × 2.25 × 5.15`), one unglazed-bar glass gable, five corner posts, a plain stone box dwarf wall, a floating legless potting bench, **no door leaf in its own builder**, no roof vents, no eaves, no gutters, no exterior planting program — plus a **decoy entrance frame 1.50 m away from the real doorway** and an **exterior-west / interior-east door-side contradiction**.
3. **The "big house outside, small room inside" effect is real and quantified.** The game reserves generous building plots (`BOX_OBSTACLES`, 43.5–54.4 m² each), the visible exteriors occupy only 52–69 % of those plots, and every interior is a **single-room studio** (24.0–37.8 m² gross walkable, flat ~2.5–2.7 m ceilings) with no hallway, no second floor, no implied back rooms — while the exteriors carry 1.6–2.1 m of gable attic volume and, in Willow Step's case, a dormer that explicitly promises an upper floor. The disconnect is not that interiors are "small" per se — Willow's room is 37.8 m² — it is that **the interior program (one room, everything in it) contradicts the exterior promise (a full cottage)**.
4. **The pond is not lazy — it is a benchmark.** Mirror Pond is one of the strongest objects in the project (spline-outline basin, custom shader water, koi, lily pads, cattails, pier, footbridge). If anything deserves the "assembled by a lazy dude" complaint, it is the shared cottage core and the greenhouse, not the pond.

**Overall verdict**: the project does not have a *lazy* art team — it has an **inconsistent differentiation budget**. The fix is not a redesign of the visual identity (explicitly out of scope); it is to bring the four template buildings and the greenhouse up to the craft floor that Willow Step Cottage, the Gazebo, and the Pond already prove this codebase can hit.

---

## 2. Complete Building-by-Building Quality Assessment

Ratings use the three-scale silhouette rule from VISUAL_IDENTITY.md §3: **P**rimary mass / **S**econdary framing / **T**ertiary story accents, plus grounding, openings, uniqueness, and storytelling.

### 2.0 Shared core — `buildStorybookCottageCore` (buildings.ts:98–317)

The single most consequential piece of architecture code in the project. What it provides, verified:

| Element | Implementation | Verdict |
| --- | --- | --- |
| Foundation | Two-layer stone plinth `+0.48/+0.56` overhang, cap rail | Good — matches §A.1 |
| Walls | Single box `width × wallHeight × depth`, one flat color | Functional; zero wall articulation (no wainscot band, no sill beam, no quoins) |
| Framing | 4 corner posts only (`0.26 × 0.26`), no intermediate studs, no lintels | Minimal — below Willow Step (which adds sill band + quoins) |
| Roof | One extruded bevel gable, ridge cap box; overhang `0.46` | Passable; **no fascia/bargeboards, no gutter, no dormer, no gable window, no secondary gable** |
| Chimney | One box `0.82 × 2.0 × 0.82` + rim + pot | Flat single-volume stack; below Willow Step's 3-part tapered stack |
| Door | Recessed frame + leaf + knob + glazed light + stoop + lower step + bracket lantern | Good — best part of the core |
| Windows | `addRecessedWindowWithPlanter` on south/east/west faces only — **the north wall can never carry a window**, and every door-side eliminates one more face; in practice **every core building ships with exactly 2 windows** (`1.1 × 1.12`) | Severely under-windowed for walls 5.2–6.4 m wide; no gable/attic lights |
| Grounding | `addContactShadow(width+2.4, depth+2.4)` | Good |

**Consequence**: every building built on this core inherits the same fingerprint. Per-building builders can only add props *around* the box; they cannot change massing.

### 2.1 Willow Step Cottage (player home) — `willowLaneDiorama.ts:135+` — **TIER A (benchmark)**

- Plot `player_cottage` 7.4 × 6.4 (47.4 m²); wall mass 5.0 × 4.9 × 2.45 + 1.48 m covered porch; total height ≈ 4.93 m + finials.
- Secondary craft: stepped two-course plinth, timber sill band, corner posts **with stone quoins**, plaster gable infill under bargeboards, 4 cream bargeboards, ridge beam, **two turned gable finials**, east-slope **dormer** with its own mini gable roof, 3-part tapered fieldstone chimney **with pooled smoke puffs**, covered east porch on 4 stone-pad posts with knee-brace rafters, porch railing with 3 balusters per side, doormat, porch bench + throw + mug.
- Openings: paneled cedar door with glazed upper light + brass handle; lantern on bracket.
- Seasonal contract: porch pot ×4 seasons, step tufts ×3, wreath, winter rail frost (R5 Pass 18) — the only building whose exterior is season-gated at this granularity.
- **Shortcomings (minor)**: no gable loft window in the north/south gable triangles; garden strip west of the house is generic; the dormer is decorative only (interior has no loft acknowledgment); no visible gutters.

### 2.2 Hearth & Crumb Bakery (Clara) — `buildings.ts:323–387` — **TIER B−**

- 6.4 × 5.2 × 2.75 terracotta roof, south door, striped awning on posts; bake-oven dome bump-out on west gable (base + half-sphere + pipe); display shelf with 3 loaves; chalkboard A-frame. Plot 8.0 × 6.8 (largest reserved plot, 54.4 m²).
- **What works**: the oven dome is genuine functional storytelling; awning posts are grounded (fixes the old P0); porch café tables add life.
- **Shortcomings**: silhouette is still the core gable box — from any isometric angle > 12 m the bakery reads as "cream cottage, terracotta roof"; the 6.4 m south facade carries a door + awning but the facade's *display* function (a bakery!) is one floating shelf and three loaves; no hanging shop sign; no flour/barrel/crate delivery story; gable triangles empty; chimney is the default core stack (the *bakery's* chimney should be the neighborhood's most characterful — it is not); the west oven bump-out is a stub (1.1 wide) that could anchor a whole bakehouse wing.

### 2.3 Linden Book Nook (Nora) — `buildings.ts:439–499` — **TIER C+**

- 5.4 × 5.2 × 2.58 sage roof, east door, burgundy awning, rolling book cart (6 books), one crate. Plot 6.8 × 6.4.
- **What works**: cart wheels/leg construction is honest joinery; book color variety is good micro-story.
- **Shortcomings**: **the weakest identity of the four core buildings** — after the awning, cart, and crate there is nothing that says "bookshop" on the building itself. The builder docstring promises a "bay reading shelf" that does not exist in geometry. No bay window (the classic bookshop cue), no window-seat storytelling, no hanging sign, no stacked-book window display, gable triangles empty, and only 2 windows (east wall is the door; the core never lights the north wall, so just south + west). It is one recolor away from being the Woodshop's twin.

### 2.4 Copperwheel Cottage (Arthur) — `buildings.ts:504–599` — **TIER B** *(other agent's ownership)*

- 6.2 × 5.4 × 2.62 slate roof, south door, gable brass clock emblem (torus + cylinder face), roof vent pipe + elbow + cap, 8-tooth gear medallion, bolted crate + leaning ruler. R-07 pass already notes "Copperwheel was the thinnest-dressed building" and fixed it.
- **Shortcomings**: still core-box massing; clock is a flat emblem, not a works-driven feature (no gable clock case, no pendulum window); slate roof + gray-white walls make it the coldest building on the lane with no warm counterpoint. **Ownership note**: improvements here must be coordinated with the Copperwheel agent; this audit does not task them unilaterally.

### 2.5 Pinecone Woodshop (Barnaby) — `buildings.ts:604–638` — **TIER C−**

- 5.6 × 5.2 × 2.48 sage roof, west door, firewood rack (5 logs + end discs). Plot 6.8 × 6.4, southeast of the plaza.
- **Shortcomings**: **the most under-dressed named building in the project** — 34 lines of builder code, one prop cluster. No lumber stack, no sawhorse/workbench, no wood-chip pile, no shingle/sign, no hanging tools, no barrow, no workshop window glow story. For the neighborhood's *maker*, the exterior tells zero maker stories. It also fails the §A.4 uniqueness gate hardest: sage roof + east neighbor greenhouse also sage = visual twins on the same lane.

### 2.6 Sunbeam Greenhouse (Mina) — `buildings.ts:643–743` — **TIER D (weakest named building)**

Verified defects, in construction order:

1. **Dwarf wall is a plain stone box** (5.9 × 0.88 × 5.5 + cap). No coursing, no buttresses, no vent louvres — a conservatory plinth should be its most characterful masonry.
2. **The glazing is one translucent box** (5.55 × 2.25 × 5.15, `opacity 0.44, depthWrite: false`). No structural glazing divisions on the faces — glass panels, muntins, or sash bars are absent. The only framing is 5 vertical post pairs at the *side walls* (x = ±2.78); the front/back glass faces are completely unarticulated.
3. **Roof glass has zero glazing bars** — one extruded glass prism (5.9 × 1.62 × 5.36) + ridge cap. Real conservatories are read by their roof bars; from the isometric camera (which looks *down* at 28° FOV) the roof is the single largest visible surface of this building, and it is empty.
4. **No eaves, no gutters, no downpipes, no ridge vents / ventilators** — the ventilation features that make a conservatory read as a working glasshouse are absent.
5. **No door in the main builder.** The west "entry" is a solid wood slab (`0.22 × 2.35 × 1.38`, buildings.ts:702–706) + step — an architrave-shaped *wall panel*, not a door: no leaf, no glass, no handle, no aperture.
6. **Decoy entrance.** The real, beautifully built cedar doorway (`buildSunbeamGreenhouseDoorway` — leaf with rails, glazed window, brass knob, hanging lantern, planted sign, step, flanking pots) is placed separately in `NeighborhoodCanvas.tsx:819–822` at world **(11.14, 3.20)**, while the decoy frame in the main builder sits at world **(11.45, 1.70)** — **1.50 m apart on the same facade**. Players approach the interactable at `(10.15, 3.20)` and see two competing "entrances."
7. **Door-side contradiction.** Exterior entrances (both of them) are on the **west** wall; the interior room's door is built into the **east** glass wall (`greenhouseInterior.ts:258` "East glass wall with door opening", door mat at local x 2.15, `GREENHOUSE_DOOR_SPAWN (2.3, -0.4)` facing west). Every other building's exterior/interior door sides match; the greenhouse is the only one that teleports the player through the building. (All four other interiors: verified consistent.)
8. **Floating potting bench.** The interior-visible bench slab (`3.9 × 0.24 × 3.5` at y = 1.15, buildings.ts:709–711) has **no legs, brackets, or trestles** — a direct violation of §A.2 "zero floating geometry," visible through the glass from the outside.
9. **No exterior program.** No cold frames, no rain barrel, no tool rack, no wheelbarrow, no staging shelves against the dwarf wall, no herb beds, no path apron — the "gardener's building" has no gardening around it. Contrast: the bakery got an oven, shelf, and chalkboard.
10. **Proportions.** Total ridge height ≈ 4.37 m over a 7.0 × 7.0 plot — the shortest named building, sitting lowest on the lane, reinforcing the "shed" read.

### 2.7 Old Bell Gazebo — `landmarks.ts:17–259` — **TIER A (benchmark #2)**

Stepped octagonal dais + coping + south steps; 6 chamfered columns on plinth blocks with knee braces; balustrade with 5 spindles/span; octagonal ring beam + fascia; **two-tier shingled spire with cupola**; brass collar + orb + tip finial; lathe-profiled bell with lip torus, yoke, clapper (correctly `visible = false` until restored), rope + knot; 18-tuft ivy ring + trailing runners; festival ribbon ring. The only multi-tier roofline in the neighborhood — which is exactly why the single-tier cottages feel flat next to it.

### 2.8 Mossy Stone Fountain — `landmarks.ts:270+` — **TIER A**

Two-step octagonal apron, 8 buttress pilasters, lathe double-moulded basin, bullnose coping, scalloped catch-bowl with brass weirs, lion spouts, pineapple finial, custom ripple water, droplets. Fully satisfying §A.1–A.5; not a concern for this audit.

### 2.9 Mirror Pond & Cedar Footbridge ("Objects: Pond") — `vegetation.ts:416–867` — **TIER A (benchmark #3)**

**Verdict on the user's instinct to flag the Pond: the source does not support "lazy" here — this is one of the most-detailed objects in the project.** Verified inventory: organic 18-point spline basin outline (main pond + west culvert brook), teal bed + sandy shoal rim + deep center, 18 submerged pebbles, custom shader water at y = 0.105, 17 coping boulders with 7 moss tufts, skipping-stone ledge with 4 flat stones, cedar viewing pier (pilings, beam, 5 planks, mooring post, rope coil, lantern), moored walnut sailboat (hull, cabin, mast, sail, pennant), 3 animated koi, 6 notched lily pads + 3 layered blossoms, 4 cattail/iris clumps, 2 dragonflies; plus the footbridge: 2 stone abutments + caps, 11 individually cambered planks following the same arch function as `getGroundHeightAt`, 2 stringers, top/mid rails, 6 posts with brass finials, iron lantern.
**Honest minor notes (P2 polish, not defects)**: the water plane is perfectly flat, so banks read slightly "cut-out" where the spline meets grass; the culvert brook is a stub with no flow read; only 4 reed clumps for a 7.9 × 5.5 m basin; no bank-side path dressing (the pond interacts richly but sits in a bare meadow pocket).

### 2.10 Hollow Oak — `vegetation.ts:245–349` — **TIER A−**

Flared root buttresses with moss, two-stage gnarled trunk, framed cavity + dark void + brass glint, 3 forked boughs, 6-lobe layered canopy. Storybook-correct.

### 2.11 Fern Hollow Orchard — `orchard.ts:140+` — **TIER B+**

Six instanced season-tinted trees, stone-and-cedar gate with hanging lettered sign, leaning harvest ladder, crate-and-basket corner, skep on stool, stepping-stone path (per builder contract, positions mirror `CIRCLE_OBSTACLES` exactly). District-level dressing is above the cottage tier; the gate is the orchard's best architectural moment.

### 2.12 Street furniture — `landmarks.ts` (Tea Cart, Noticeboard, Benches) — **TIER A−**

Tea cart: spoked wheels, grounded legs, beadboard cabinet, 4 chamfered posts + striped scalloped awning (the old floating-canopy P0 is fully remediated). Benches are composite slatted assemblies with armrests. No audit concerns.

---

## 3. Weakest Buildings Ranked by Priority

| Rank | Building | Tier | Core reason |
| --- | --- | --- | --- |
| 1 | **Sunbeam Greenhouse** | D | Glass-box massing, no structural glazing, no door in builder, decoy entrance, floating bench, no exterior program, door-side contradiction |
| 2 | **Pinecone Woodshop** | C− | One prop cluster; no maker identity; roof-twin of the greenhouse on the same lane |
| 3 | **Linden Book Nook** | C+ | Recolor-only identity; promised bay window absent; weakest interior ratio (24 m² in a 43.5 m² plot) |
| 4 | **Hearth & Crumb Bakery** | B− | Good props, but silhouette-identical to the other three; facade under-merchandised; default chimney |
| 5 | **Copperwheel Cottage** | B | Post-R-07 props help; still core massing; *owned by another agent — coordinate* |
| 6 | **Willow Step Cottage** | A | Benchmark; minor elevations only |

---

## 4. Exact Shortcomings (per building, evidence-cited)

**Sunbeam Greenhouse** — `buildings.ts:643–743`, `NeighborhoodCanvas.tsx:819–822`, `greenhouseInterior.ts:258`, `greenhouse.ts`:
glass faces have no mullions/sash bars (only 5 side post-pairs, buildings.ts:690–696); roof prism has no glazing bars (678–687); no vents/eaves/gutters anywhere in the builder; entry is a solid slab, not a door (702–706); decoy frame at world (11.45, 1.70) vs real doorway at (11.14, 3.20) — 1.50 m apart; interior door east vs exterior door west; potting bench `3.9 × 0.24 × 3.5` at y = 1.15 floats with no supports (709–711); ridge height 4.37 m is the lowest of all named buildings; no exterior planting/equipment props.

**Pinecone Woodshop** — `buildings.ts:604–638`:
total builder body = 34 lines; single prop system (firewood rack, 5 logs); no trade signage, no lumber/sawhorse/chips/barrow/tools; shares sage roof cache family with greenhouse (`barnaby_sage_roof` vs gazebo `sage_shingles` textures — distinct caches but same tint family); west door faces the map edge rather than the lane.

**Linden Book Nook** — `buildings.ts:439–499`:
identity props = cart + crate only; docstring claims "bay reading shelf" with no bay geometry; only 2 wall windows (north + west); gable triangles empty; smallest interior (5.0 × 4.8) against a 6.8 × 6.4 plot.

**Hearth & Crumb Bakery** — `buildings.ts:323–387`:
massing identical to core; display = 1 shelf + 3 loaves floating on wall brackets (no corbels, `buildings.ts:360–368` — technically wall-mounted but visually thin); no hanging sign; oven bump-out is 1.1 m wide stub with no work surface, no wood store; chimney is default core stack (215–224); gable triangles empty.

**Copperwheel Cottage** — `buildings.ts:504–599`:
massing identical to core; clock = flat torus + disc on the gable (526–531); slate + `#E1DFD5` walls = coldest palette on the lane; ownership red line applies.

**Willow Step Cottage** — `willowLaneDiorama.ts`:
no gable loft windows in either gable triangle (273–286 infill is blank plaster); dormer is exterior-only (interior has no loft echo); no gutters; west/north garden strips rely on generic courtyard props.

**Mirror Pond** — `vegetation.ts:416–867`:
flat water plane at y = 0.105 meets the shoal rim in a hard line; brook culvert has no flow animation; only 4 reed clumps; meadow pocket around the basin is under-dressed vs the plaza.

---

## 5. Specific Geometry & Detailing Improvements

All proposals stay inside each building's existing `BOX_OBSTACLES` plot and preserve every interaction point; they are additive visual geometry on the existing builder seams.

### 5.1 Sunbeam Greenhouse → "Sunbeam Conservatory" (full concept in §6)
- **Structural glazing**: replace the single glass box with a panelized cage — bay spacing 0.95–1.05 m across the 5.55 m width; each bay gets a glazing bar grid (vertical stiles + 1–2 horizontal transom bars) in the existing `woodMat`; front/back faces get the same treatment. Glass stays a single cached material; bars are thin boxes (`0.06–0.08`) merged per face to control draw calls.
- **Roof articulation**: add roof glazing bars mirroring the wall bays; 2 ridge ventilators (small timber-framed glass sashes, one opening apparent via a slight tilt); a finial at both gable apexes.
- **Eaves & rain goods**: timber eaves boards under both roof slopes + 2 half-round gutters + 1 downpipe into a **cedar rain barrel** on the north-west corner (inside plot, off the door approach).
- **Dwarf wall upgrade**: 3-course stone blocking with quoin stones at corners, one louvred vent panel per side, and a chamfered coping (replaces the flat cap).
- **Entrance reconciliation**: remove the decoy frame from `buildStorybookGreenhouse`; the real doorway (`buildSunbeamGreenhouseDoorway`) becomes the single west entrance; add a gabled entry porch vestibule (1.6 × 1.2 footprint, 2.4 m tall) around that doorway so the entrance is an architectural event; integrate the door leaf from the doorway builder into the main builder or keep the canvas composite but delete the conflict.
- **Interior-visible fixes**: give the potting bench trestle legs + lower shelf (or move it against the dwarf wall with visible corbels); align the interior door wall to the west in a later phase (game-layer contract change — see §9 risks).
- **Exterior program**: staging shelf against the south dwarf wall with 4–5 pots; cold frame (timber + glass lid) on the east lawn inside the plot; tool rack (rake + hoe + watering can); 2 herb beds with the existing flower-tuft system; stepping-stone path from plaza.

### 5.2 Pinecone Woodshop → maker identity
- Lumber stack (4–6 boards with visible end-grain discs) + sawhorse with a half-sawn plank + curling wood-chip pile (flattened dodecahedra) along the south wall (inside plot).
- Hanging shingle sign ("carved pinecone" disc on iron bracket) over the west door; barrow leaning on the west gable; log-sawing stool.
- Swap the roof to the terracotta or a cedar-shake cache to break the sage-twin pairing with the gazebo/greenhouse lane.

### 5.3 Linden Book Nook → bookshop architecture
- **True bay window** on the east facade beside the door: 3-sided, 0.40–0.45 m projection, 1.9 m tall, own mini copper/sage roof, window seat visible inside with 2 books + mug — this delivers the docstring's promised "bay reading shelf."
- Hanging blade sign (book stack motif) on wrought-iron bracket; stacked book crates (2–3, varied rotations) on the north wall; gable loft vent window in both gable triangles.

### 5.4 Hearth & Crumb Bakery → bakery facade + bakehouse wing
- Hanging sign (pretzel/bread board) on the south facade; corbel-supported display ledge (replace floating shelf) with 2 bread tiers + chalk prices; flour sacks + delivery crate beside the oven bump-out.
- Grow the oven stub into a **bakehouse bump-out wing** (≈ 2.4 × 1.8, own small gable) on the west side — creates the only L-shaped massing in the core four and breaks the template silhouette.
- Tapered 3-part chimney (Willow pattern) + copper kettle vent.

### 5.5 Copperwheel Cottage (coordinate with owning agent)
- Gable clock *case* (timber hood + pendulum window) instead of flat emblem; warm lantern or brass weathervane to counter the cold palette. **Not tasked unilaterally.**

### 5.6 Shared core template upgrades (benefits all four at once)
- Gable triangles: plaster infill + one loft vent window option (per-building toggle).
- Fascia/bargeboards on both gable slopes (Willow pattern, `slopeLen`/`slopeAngle` math already proven at willowLaneDiorama.ts:289–305).
- Sill band + corner quoins (Willow pattern, 218–246) promoted from prototype to core.
- Chimney: tapered 3-part option.
- Optional dormer slot (core already has Willow's as proof).

---

## 6. Special Study — Sunbeam Greenhouse as a Storybook Conservatory

**Design target**: from "glass box on a stone slab" to *"the neighborhood's jewel box"* — a Victorian-style lean-to conservatory read at isometric glance, recognizable by silhouette alone:

1. **Silhouette**: dwarf wall (0.9–1.1 m) → glazed wall zone with strong bay rhythm → decorative eaves line with gutters → steep glass gable with visible bars → ventilated ridge with 2 sash vents + finials → optional small cross-wing (potting porch) on the north face for asymmetry. Total ridge 4.7–4.9 m (from 4.37 m) so it stops reading as a shed between two 5+ m cottages.
2. **Structural glazing divisions**: 6 wall bays × (2 stiles + transom) + roof bars aligned to the same bays — the bar grid is what makes glass architecture read from a 28° top-down camera. Timber color stays the existing `#EAE0CA` family; glass stays the single cached `opacity 0.44` material (draw-call discipline in §9).
3. **Entrance architecture**: one entrance only — the existing cedar doorway upgraded with a gabled vestibule (timber posts on stone pads, mini glass gable above the lintel carrying the roofline down), a stone step apron, and the existing planted sign + lantern reused. Delete the decoy frame at (11.45, 1.70).
4. **Ventilation & function features**: 2 ridge sash vents, 2 dwarf-wall louvre panels, rain barrel + downpipe, thermometer board by the door — each is 2–4 meshes, each is *storytelling*, and together they make the building "work" for a living.
5. **Gardener's yard (inside the 7.0 × 7.0 plot, off the approach line)**: staging shelf with propagated cuttings, cold frame, tool rack, 2 herb beds, stepping-stone path — mirroring the density the bakery already has.
6. **Interior continuity fix** (phase-gated, touches game layer): move `GREENHOUSE_DOOR_SPAWN`/door wall to the west so the door the player clicks is the door they walked to; until then, at minimum mirror the exterior vestibule geometry inside at the east wall so both ends have architecture.

**Reference comparisons within the project**: Willow Step Cottage proves the codebase supports multi-part masonry + dormer + porch craft; the Gazebo proves tiered roofs + lathe ornaments; the Pond proves spline outlines + shader surfaces + rig animation. The conservatory should consciously borrow all three: *Willow's dwarf-wall/quoins, the Gazebo's ridge finials, the Pond's disciplined glazing-bar rhythm.*

---

## 7. The Exterior–Interior Scale Mismatch ("big house outside, small room inside")

This complaint from live play is **structurally true** and worth naming precisely, because it drives more perceived "laziness" than any single mesh.

### 7.1 The numbers (all measured from source)

| Building | Reserved plot (`BOX_OBSTACLES`) | Visual wall box | Interior walkable room | Interior ÷ plot | Interior ÷ visual box |
| --- | --- | --- | --- | --- | --- |
| Willow Step Cottage | 47.4 m² | 24.5 m² (+porch ≈ 32 m²) | 37.8 m² (7.0 × 5.4) | 80 % | ≈ 154 % |
| Hearth & Crumb | 54.4 m² | 33.3 m² | 28.8 m² (6.0 × 4.8) | 53 % | 86 % |
| Linden Book Nook | 43.5 m² | 28.1 m² | 24.0 m² (5.0 × 4.8) | 55 % | 85 % |
| Copperwheel | 48.8 m² | 33.5 m² | 30.0 m² (6.0 × 5.0) | 61 % | 90 % |
| Sunbeam Greenhouse | 49.0 m² | 32.5 m² | 31.6 m² (6.04 × 5.24) | 65 % | 97 % |
| Pinecone Woodshop | 43.5 m² | 29.1 m² | *(no interior)* | — | — |

### 7.2 Why it *feels* like a big house with a tiny room

1. **Program mismatch, not area mismatch.** In plan, four of the five interiors are roughly footprint-faithful (85–97 % of the visual wall box); the cottage is the outlier in the *opposite* direction — its 37.8 m² room is larger than its 24.5 m² visible wall mass (≈ 154 %, covering wall box + porch envelope), so the player's own home is literally bigger inside than out. The problem in both directions is *program*: each interior is **one room doing everything** (Bakery = shop + kitchen; Cottage = bed + hearth + table + desk + kitchen + shelf in one studio; Nook = shop + reading room). Meanwhile every exterior promises more: 1.6–2.1 m of gable attic, chimneys for rooms the player never sees, a dormer on Willow that literally draws an upper-floor window, awnings implying a second interior zone behind the shop. The eye does the math — *"that's a 1½-storey house, why is it one room?"*
2. **Ceiling compression.** Interior ceilings sit at 2.42–2.56 m with beams (cottage rafters ≤ 3.35), while exteriors top out at ≈ 4.9–5.4 m. In the interior cutaway camera the low ceiling plus full-height furniture makes the room read dollhouse-scale even where the floor area is generous (Willow: 27.2 m² free floor after furniture).
3. **Plot padding inflation.** `BOX_OBSTACLES` boxes are 1.24–1.40× the visual wall box (they must cover porches, awnings, bump-outs, props). Players perceive the *reserved plot* as the building's footprint — so the bakery "feels" 54 m² outside and 29 m² inside.
4. **Zero circulation language.** No hallways, no interior door to a back room, no stair, no landing — nothing says "this room is part of a larger home." The strongest trick used by cozy games (a visible, *locked* door to a back room, a stair nook with a rope, a hatch) is absent everywhere.

### 7.3 Remediation directions (phase-gated; interiors are content-heavy)

- **Cheapest (visual-only, no walkability change)**: add *implied-space architecture* inside each room — a visible interior door with frame + lintel on a blank wall segment ("back room"), a curtained stair nook or loft ladder under the gable, a ceiling hatch, wall-mounted room signage ("Bakehouse", "Parlour"). This costs meshes, not m², and directly answers the one-room contradiction. Align at least one exterior window per building with an interior window shaft.
- **Medium (interior rebuild within current bounds)**: densify zoning so each room reads as *one wing* of a bigger plan — e.g. bakery gets a serving counter separating "shop" from "kitchen" zones; cottage gets a rug/ceiling-beam axis separating sleeping vs living halves. (Copperwheel's interior already does this best with its bench-and-felt zoning.)
- **Largest (contract change, later phase)**: grow interiors toward plot parity (bakery 6.0 × 4.8 → 7.0 × 5.6) — but this touches `*_BOUNDS`, all obstacles, seating, waypoints, and their mirrored tests; it is a Milestone-scale change, not a polish pass.
- **Exterior truth-telling**: where an interior cannot grow, make the exterior honest — reduce attic volume read via lower roof pitch or add functional uses of the implied space (dormer shutters, attic vent) so the promise shrinks.

### 7.4 Verdict on "does it look like a lazy dude did it?"

Fair question, and the honest answer is *half-yes*: **no one who built the Pond, the Gazebo, the Fountain, the Orchard, or Willow Step Cottage is lazy** — those are 400–800-line, multi-system, season-gated constructions with genuine joinery discipline. But **the four template cottages + greenhouse *do* read as assembled from the cheapest possible primitives** relative to that bar, because the shared core was built to ship five buildings fast and only two buildings ever escaped it (Willow got a bespoke prototype; Copperwheel got a prop pass). The project's weakness is not effort — it is that **the craft floor visible in the best assets was never back-ported into the shared building core**. That is a fixable, bounded problem, and §8 sequences it.

---

## 8. Reference Comparisons Against the Strongest Buildings

| Craft dimension | Benchmark (Willow Step / Gazebo / Pond) | Template cottages today | Greenhouse today |
| --- | --- | --- | --- |
| Primary massing | Compound: porch + dormer + tiered spire / spline basin | Single gable box | Single glass box + prism |
| Secondary framing | Quoins, sill bands, knee braces, stringers | 4 corner posts | 5 side post-pairs only |
| Openings | Paneled door, dormer window, muntins | Same recessed window ×3 | No door; unbroken glass |
| Roof complexity | Dormer roof, cupola, bargeboards, finials | 1 bevel gable + ridge | 1 unbarred glass gable |
| Micro-story props | Smoke puffs, bench+throw+mug, doormat, rope coils | 2–4 props (Bakery best: oven) | 6 pots + floating bench |
| Seasonal life | 4-season porch contract | None on exteriors (porch dressing exists via `porchSeasonLife` for 3 buildings) | Seasonal interior dressing only |
| Grounding | Contact shadows everywhere | Present | Present |
| Uniqueness at 20 m | Instantly identifiable | Roof-tint only | "The glass shed" |

**Transferable patterns to copy**: (a) Willow's *stepped plinth + quoins + sill band* trio; (b) Willow's *bargeboard math* (lines 289–305); (c) Willow's *3-part tapered chimney*; (d) Gazebo's *tier the roofline* principle (even a 2-tier gable + loft band breaks monotony); (e) Pond's *outline discipline* — an asymmetrical, hand-plotted silhouette beats a rectangle every time (directly applicable to the greenhouse's rectangular plan: notch the NE corner for a potting porch).

---

## 9. Prioritized Implementation Roadmap (next phases — audit proposal only)

> **Implementation status (2026-11-20, Entry 047)**: Phases A, B and C are **implemented and committed** (`9e9906c` Phase A; `c152233` Phases B+C).
> - **A — Sunbeam Conservatory**: ✅ A-1 visual rebuild + A-2 west-door reconciliation (decoy deleted, panelized glazing, roof bars + vents, gutters + rain barrel, coursing + quoins, potting-bench legs / interior-faithful furniture, gardener's yard, interior door now west agreeing with the exterior doorway).
> - **B — template core back-port**: ✅ `craft` toggles (sill band, quoins, bargeboards + gable infill, loft vents, tapered chimney) promoted into `buildStorybookCottageCore`, enabled for bakery/nook/woodshop, OFF for Copperwheel; implied-space interior pass (pantry/bakehouse/stacks doors, cottage loft ladder) delivered as visual-only.
> - **C — Pinecone Woodshop**: ✅ terracotta roof swap + lumber/sawhorse/chips/shingle/barrow maker yard.
> - **D — Linden Book Nook**: ✅ delivered inside the C commit (canted bay window with window seat, blade sign, returns crates) — the audit's D items shipped with Phase C.
> - **E — Hearth & Crumb**: ✅ bakehouse wing, corbel display ledge + second tier, flour sacks + crate, hanging sign.
> - **F — implied-space interiors**: ✅ delivered with Phase B (back-room doors + loft acknowledgment; window-shaft micro-alignment remains open).
> - **G — Copperwheel clock case**: ⏸ pending coordination with the owning agent (craft toggles available but not enabled).
> - **H — Pond micro-polish**: ⏸ not started (P2, after A–E as originally sequenced).
> Verification artifacts: `scripts/probe_plot_compliance.ts` (plot gate), `scripts/probe_greenhouse_budget.ts` (draw budget), `scripts/qa_building_phase_a.sh` + `scripts/qa_building_phase_bc.sh` (headless visual QA).

**Phase A — Sunbeam Conservatory rebuild (highest visual ROI, highest defect density)**
1. Delete decoy west frame; single vestibule entrance at (11.14, 3.20). *(visual only)*
2. Panelized glazing (wall bays + roof bars), eaves + gutters + rain barrel, ridge vents, dwarf-wall coursing + louvres. *(visual only)*
3. Potting-bench legs; exterior gardener's yard set. *(visual only)*
4. Door-side reconciliation east→west interior door. *(touches `greenhouse.ts` spawn constants + mirrored tests — schedule as its own gated pass with `npm test` + interior rebuild)*

**Phase B — Template core back-port (fixes 4 buildings with one change)**
1. Sill band + quoins + bargeboards + loft-vent option + tapered chimney option into `buildStorybookCottageCore` with per-building toggles. *(visual only; verify `BOX_OBSTACLES` margins — all additions ≤ existing overhang 0.46 except chimneys which already pierce the roof)*

**Phase C — Pinecone Woodshop dressing** (lumber/sawhorse/chips/sign/barrow + roof cache swap). *(visual only)*

**Phase D — Linden Book Nook bay window + signage + crates.** *(visual only; bay projection ≤ 0.45 m stays inside `book_nook` BOX maxX −12.4)*

**Phase E — Hearth & Crumb bakehouse wing + facade merchandising + sign.** *(visual only; wing stays inside the 8.0 × 6.8 BOX west margin — oven bump-out already occupies x ≈ −15.85 world, margin to minX −16.4 allows ≤ 0.5 m more)*

**Phase F — Implied-space interior pass** (back-room doors, stair nooks, window alignment). *(visual only; no bounds changes)*

**Phase G — Copperwheel clock case & warmth** — *coordinated with the Copperwheel agent's ownership; do not run in parallel with their in-flight content work.*

**Phase H — Pond micro-polish** (bank transition ring, brook flow, extra reeds) — P2, only after A–E.

**Order rationale**: A removes the only two structural-defect-class findings (floating geometry, decoy entrance) and upgrades the flagged weakest building; B lifts four buildings at once; C and D close the two weakest identity stories; E adds the first non-rectangular massing; F addresses the interior promise gap; G/H are polish.

---

## 10. Risks — Collisions, Navigation, Interaction, Performance

1. **`BOX_OBSTACLES` fidelity (§A gate)**: every proposed prop must remain inside the existing box; visual geometry *outside* the box is walkable-through (players will clip it). Additions in Phases A–E are specified within margins; re-verify with the walkability test suite (`npm test`, `worldMap` obstacle assertions) after each phase.
2. **Interaction points**: `PROP_INTERACTABLES` (`greenhouse_door` at 10.15/3.20, `bakery_door` −12.4/−7.05, `nook_door` −11.8/−1.0, `copperwheel_door` 13.1/−7.85, `greenhouse_planters` 10.0/1.7) and `SEAT_SPOTS` approaches must keep ≥ 0.9 m clear approach. The greenhouse vestibule must not crowd the `greenhouse_door` radius (2.1); keep the step apron ≤ 0.6 m proud of the glass line.
3. **Door-side reconciliation (Phase A.4)** is the only proposal that touches game constants (`GREENHOUSE_DOOR_SPAWN`, interior obstacles, waypoints, seating) — it invalidates mirrored interior tests and needs its own save-compat review (visual spawn change is save-safe; position constants are not persisted, but waypoint tests assert them).
4. **Draw calls & materials**: the glazing-bar grids could add 40–80 meshes if naively built. Mandate: merge bars per face (`BufferGeometryUtils.mergeGeometries` — already imported in `orchard.ts`), share the single cached glass + wood materials, keep each building ≤ ~300 added triangles. Mobile budget (≤ 120–150 total draws, VISUAL_IDENTITY §10) must be re-measured via the standard headless-Chromium pass.
5. **Transparency sorting**: more glass geometry near `depthWrite: false` panes risks sort flicker; keep glass as the *last-added, single-material* surfaces and bars as opaque geometry (bars opaque → no sorting cost).
6. **Zero per-frame allocation**: all new geometry is static builder output; no `tick()` work. Seasonal gating (if any greenhouse yard items rotate) must follow the existing `porchSeasonLife` group-gate pattern, not per-frame checks.
7. **Contact shadows**: new exterior props (cold frame, barrow, beds) each need `addContactShadow` to satisfy the software-GL grounding gate.
8. **Save/WorldState compatibility**: Phases A–F are visual-only — no schema, WorldState, topic-ID, or migration impact. Golden dialogue snapshot unaffected.
9. **Ownership red line**: Phase G touches another agent's building; sequence it explicitly to avoid merge conflicts in `buildings.ts:504–599`.
10. **Camera framing**: raising the greenhouse ridge to ≈ 4.8 m and adding bakery awning depth changes title-screen orbit silhouettes; re-check the title framing note from `VISUAL_AUDIT.md` §Audit 9 (title card overlap).

---

## 11. Recommendation for the Next Implementation Phase

**Execute Phase A — the Sunbeam Conservatory rebuild — as the next implementation pass**, in two gated sub-passes:

- **A-1 (visual, ~1 pass)**: vestibule entrance + decoy-frame removal + panelized glazing + roof bars + vents + gutters + rain barrel + dwarf-wall coursing + potting-bench legs. Gates: `npm test`, `npm run lint`, `vite build`, headless-Chromium captures at 1440×900 and 390×844, 4-phase lighting check, zero console errors.
- **A-2 (contract, ~1 pass)**: greenhouse door-side reconciliation (exterior west ↔ interior west) with the mirrored interior/scene tests updated together, plus the gardener's-yard exterior set.

Then proceed B → C → D → E → F as scheduled above. This ordering removes both structural-defect-class violations first, rescues the two weakest identity stories next, and defers all game-contract risk to isolated, test-gated passes — while keeping every collision footprint, interaction position, and the entire dialogue/save contract untouched.

*Audit complete. No code was modified in the production of this document.*

---

## WP-A Addendum (2026-12-05) — The Architectural Dimensional Contract Is Live

**Authorization**: WP-A only (Option 3, per-building hybrid, approved by the owner 2026-12-05). This addendum documents the implemented contract; it changes no building geometry, no plot, no collision volume, and no visual asset. The Pinecone Woodshop still has no interior; the five enlarged interiors remain out of band under dated exceptions until their WP-B packages land.

**Provenance note**: this repository contains TWO audit documents that must not be conflated. The in-repo `docs/art-direction/building-architecture-audit.md` above (2026-11-20) is the PRE-expansion audit — its §7.1 tables record the small pre-779bb07 interiors and must NOT be read as the current state. All rule, table, and section citations in the contract code comments (R1–R5, Table 5 dimension registry, Table 8 per-building reconciliation targets, Table 9 woodshop specification, §10.1 risk-mitigation discipline) refer to the owner-approved **reference audit of 2026-12-04** (*LITTLE SOMEWHERE — Architectural Audit and Design Proposal*, delivered to the owner alongside the WP-A authorization; it lives outside the repository). When WP-B packages land, the post-reconciliation state recorded there becomes the new baseline.

### A.1 The contract module

`src/scene/dimensionalContract.ts` (pure data + pure math, no three.js objects) declares the R1–R5 rules and assembles one `BuildingDimensionalRecord` per building. **Every measurement is imported from the authoritative source the builders and the simulation already use** — the module copies no dimensional value:

| Measurement | Authoritative source |
| --- | --- |
| Plots | `BOX_OBSTACLES` rows (`src/game/worldMap.ts`), read live by id |
| Interior room bounds | `BAKERY_BOUNDS` / `NOOK_BOUNDS` / `COTTAGE_BOUNDS` / `COPPERWHEEL_BOUNDS` / `GREENHOUSE_BOUNDS` (`src/game/*.ts`) |
| Visible exterior wall cores | `STORYBOOK_BUILDING_CORES` (`src/scene/builders/buildings.ts`), `WILLOW_COTTAGE_CORE` (`src/scene/prototypes/willowLaneDiorama.ts`), `GREENHOUSE_GLASS_ENVELOPE` (`buildings.ts`) |
| Interior ceilings | `INTERIOR_CEILING_HEIGHTS` (`src/scene/roomFraming.ts`) — the camera profiles consume the same record |
| Door spawns & exterior approach points | `*_DOOR_SPAWN` / `*_DOOR_POS` / `COTTAGE_PORCH_EXIT_POS` (`src/game/*.ts`) |
| Door leaf height | `DOOR_LEAF_HEIGHT_M = 1.92` (`buildings.ts`, used by the built door leaf) |

The extraction into exported constants was byte-identical: the builders consume the same numbers they did before WP-A (verified by the full suite, the plot-containment contract, and identical pre/post telemetry rows). `buildStorybookCottageCore` and `buildWillowStepCottage` stamp a machine-readable `userData.exteriorWallCore` echo on their core body meshes, and the custom Nook/Copperwheel ridge dormers carry `userData.atticDormer`, so `src/scene/dimensionalContract.test.ts` can verify **declared constants against built geometry** — the anti-drift guarantee. Two compile-time guards make the contract un-bypassable: `INTERIOR_LOCATION_TO_BUILDING` (every new interior `PlayerLocation` fails compilation until its record, ceiling, and exception status exist) and the `woodshop_interior` absence guard (fails compilation the moment WP-C adds the location, forcing a deliberate contract update).

### A.2 The rules as validated (R1–R5)

- **R1 unit grammar**: 1 world unit = 1 m everywhere; exterior door leaf 1.92 m; metre-scale sanity bounds assert plots (4–20 m), cores (2–16 m), interiors (4–20 m), eaves (2–4.6 m), ceilings (2–6 m). The greenhouse's 4.4 m glass-volume framing is rule-as-written (its envelope has no masonry eave — `wallHeight: null` in its record). The legacy flat 2.85 m slab on cottage/bakery/nook/copperwheel violates the per-building ceiling-to-eave binding today; the contract COMPUTES this (readCeilingCompliance(): ceiling vs eave per building) and every exceedance must carry a dated R1 exception resolved by that building's WP-B package, while a compliant ceiling with a leftover exception also fails (stale-exception detection). No duplicate unit system exists.
- **R2 enclosure ratio** (interior area / visible core area, band 1.00–1.40): meaningful only with explicit per-building core definitions, which the records declare (`coreBasis`). Greenhouse glass counts fully (rule-as-written); the Willow core is its main mass (porch and wings excluded); the nook bay is excluded from the core but its WP-B2 target ratio (~162%) is pre-accepted as the shop-with-bay exception. Live ratios reproduce the audit exactly — Willow 3.075, Bakery 2.375, Nook 2.707, Copperwheel 2.315, Greenhouse 2.289 — and every out-of-band interior carries a dated R2 exception whose recorded ratio is **drift-locked** (if the live ratio moves, the test fails before any WP-B package can silently inherit a different starting state). The woodshop record has no interior ratio (null) until WP-C.
- **R3 door contract**: all five interior spawn facades match their exterior door facades (east/east for cottage and nook; south/south for bakery and Copperwheel; west/west for greenhouse), derived from the DOOR_SPAWN constants via `facadeOfSpawn()`. R3 distinguishes two datums. The **entry approach** is the live `PROP_INTERACTABLES` door row the player actually walks to (`player_door`, `bakery_door`, `nook_door`, `copperwheel_door`, `greenhouse_door`): all five sit inside the 0.3–0.7 m band today (cottage 0.5, bakery 0.65, nook 0.60, Copperwheel 0.65, greenhouse 0.65), so no R3 exception exists. The **exit re-entry points** (`*_PORCH_EXIT_POS`, where the player appears after leaving a room) are pinned for drift (cottage 1.0, bakery 0.6, nook 0.85, Copperwheel 0.6, greenhouse 0.9) but deliberately carry no band obligation — they stand clear of porch structure by design. The legacy `*_DOOR_POS` constants are unused by gameplay and are NOT contract data (cleanup is left to a future package). The woodshop has no door flow until WP-C.
- **R4 window mirroring**: no machine-readable facade descriptors exist yet, so every record is honestly marked `pending-wp-b` (a `validated` claim today would be fabricated). The contract ships the wall-fraction vocabulary (`wallFraction`, `exteriorWallFractionFromInterior` — identity mapping until a segmented facade overrides it) and requires each WP-B/WP-C package to export exterior-glazing and interior-shaft descriptors as wall fractions, at which point this registry flips per building and the correspondence test asserts it. No artificial windows are created or implied by this rule.
- **R5 attic truth-telling**: exterior attic promises are declared data (`attic: { dormer, loftVents }`) cross-checked against the built scene. Today: Willow dormer; Nook custom loft dormer + vents; Copperwheel custom horology dormer + vents; Woodshop recipe dormer + vents; Bakery vents; Greenhouse none (its ridge monitor is ventilation architecture, not a gable attic). All five existing interiors are flat slabs (`representation: 'none'`), so every promising building carries a dated R5 exception resolved by its own package (implied representation, e.g. hatch/ladder nook/curtained storage, or exterior adjustment — R5 forbids neither and mandates no new windows).

### A.3 Exception registry discipline

`DIMENSIONAL_CONTRACT_EXCEPTIONS` is **dated, per-building, per-rule, and shrink-only**: 14 transitional entries (4 × R1 ceiling, 5 × R2 ratio, 5 × R5 attic, each naming its authorized resolving package WP-B1…B5/WP-C) and 0 standing entries (the contract test asserts the exact per-rule counts and the registry total, updated deliberately in the same change set as packages land). The contract test enforces: real justifications, ISO dates, no duplicates, resolving packages within the authorized set, R2 ratios drift-locked, R1 ceiling-vs-eave computed with stale-exception detection, in-band buildings must NOT carry exceptions, and exception-free buildings must be in band. WP-E requires the transitional list empty or expiring. **An allowlist entry is a debt marker, not an escape hatch** — WP-B packages remove their entries; nothing else may add one without owner authorization.

### A.4 How future packages validate

Every WP-B/WP-C package MUST:

1. Run `npm test` — the dimensional contract suite (`src/scene/dimensionalContract.test.ts`) is part of the default suite (`src/scene/*.test.ts`).
2. Remove its building's R1/R2/R5 exception entries in the same change set that reconciles the building; the R2 ratio must land inside 1.00–1.40 (or the pre-accepted nook/copperwheel targets documented in their exception reasons).
3. Keep the R3 door pins green: if a plot moves, the approach point moves with it inside the 0.3–0.7 m band (the Willow porch exception stays).
4. Export facade window descriptors (wall fractions) and flip its `windowMirroring` status to `validated` in the same change set.
5. Update `WILLOW_COTTAGE_CORE` / `STORYBOOK_BUILDING_CORES` / `GREENHOUSE_GLASS_ENVELOPE` — never re-inline literals — and keep the `userData.exteriorWallCore` echo honest; the built-geometry cross-check fails if declaration and geometry diverge (the greenhouse's conservatory center is DERIVED from its envelope faces, so an envelope edit cannot desync the massing; its dwarf wall is Box3-verified against the envelope). Known documented limitation: the `loftVents` attic promise echoes the craft flag (the declared promise), not a vent-mesh census.
6. Record before/after `?perf=1` telemetry rows (existing `perfProbe` infrastructure) under `download/asset-qa/<package>/` and keep the campaign ceilings (1,350 active draw calls / 400k triangles) under review per the master roadmap.

### A.5 Extending the contract without duplication

New building → add its core to the existing constants record (or an equally exported one), add its plot in `worldMap.ts`, add its record to `DIMENSIONAL_CONTRACT_BUILDINGS`, add its interior location to `INTERIOR_LOCATION_TO_BUILDING` (compile-enforced) and a ceiling entry to `INTERIOR_CEILING_HEIGHTS` (compile-enforced). New rule → extend the record interface and add a reader + test, following the R1–R5 pattern (import, don't copy; pin, don't estimate; exceptions dated or the test fails). New interior room → the woodshop compile guard demonstrates the flow: adding the location breaks compilation until the contract acknowledges it deliberately.

### A.6 WP-A telemetry baseline (recorded evidence, not estimates)

Via the existing `perfProbe` (`?perf=1`, dev-only, zero per-frame allocations) and the established veteran-save protocol, recorded in `download/asset-qa/wp-a-dimensional-contract/baseline-perf.jsonl`:

| Row | Draw calls | Triangles | Geometries | Page errors |
| --- | --- | --- | --- | --- |
| Pre-change (779bb07, WP-A stashed) | 2,196 | 419,095 | 1,987 | 0 |
| Post-change (779bb07 + WP-A) | 2,196 | 419,095 | 1,987 | 0 |

Identical rows prove WP-A added zero rendering cost (it adds data only). Environment disclosure: headless Chromium on SwiftShader software GL in the audit container; absolute frame times there are not representative of target devices. The recorded totals already sit above the roadmap's campaign ceilings (2,196 > 1,350 active draw calls; 419,095 > 400,000 triangles under this measurement context) — this is the pre-existing state the WP-B–WP-E campaign must reconcile, reported here honestly rather than adjusted. Per-package budgets from audit §9.3 remain the operative constraint for later packages.

*WP-A complete: contract, tests, telemetry baseline, and this addendum implemented; all gates green (1,646/1,646 tests, tsc clean, production build green); independent adversarial review executed and its substantive findings resolved (provenance disambiguation, R3 re-anchored to live interactables + exit pins, greenhouse envelope geometry check + derived center, R1 ceiling compliance computed, registry counts corrected to 14/0). Awaiting WP-B1 authorization.*

---

## WP-B1 Addendum (2026-12-05) — Hearth & Crumb Bakery Reconciled

**Scope**: bakery only (owner authorization 2026-12-05). The bakery's three dated exceptions (R1 ceiling, R2 ratio, R5 attic) are REMOVED; the registry now holds 11 transitional entries (3 R1, 4 R2, 4 R5) — WP-B2/B3/B4/B5/C each still own theirs.

**As-built state** (all measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-B1 | Post-WP-B1 |
| --- | --- | --- |
| Visible wall core | 6.4 x 5.2 (33.28 m2) | **8.0 x 6.0 (48.0 m2)**, eave 2.75 unchanged |
| Interior room | 10.4 x 7.6 (79.04 m2), ceiling 2.85 | **9.6 x 6.8 (65.28 m2)**, ceiling **2.75 = eave** |
| R2 enclosure | 2.375 (exception) | **1.36 — inside the band, no exception** |
| R5 attic | vents promise, no representation | **implied** (ceiling hatch + folded ladder + cord; floor-space-free) |
| R4 windows | pending-wp-b | **validated** (echo-paired: west kitchen 1.1, east bay 1.45, door 0) |
| Plot (BOX_OBSTACLES) | 8.0 x 6.8 | **9.0 x 7.4** `[−17.1,−8.1] × [−14.8,−7.4]` |
| R3 door approach / exit | 0.65 / 0.6 | **unchanged** (plot north edge held at −7.4) |
| Perf (veteran save, plaza framing, 1440x900) | 1,832 draws / 379,172 tris | **1,824 draws / 376,242 tris** |

**Documented deviation from Table 8**: the audit proposed a bakery-nook gap of 2.4 m (plot north edge −6.6). That would put Clara's home `(-9.0, -6.4)` and four west-lane walk targets inside inflated collision (closest clearance 0.2 m < the 0.38 m NPC radius), and resident schedules are out of scope for any building package. The gap therefore stays **3.2 m**; WP-B2 must size its own east growth against the same constraint. The plot is 9.0 x 7.4 instead of 8.8 x 7.2 for the same reason plus the plot-containment contract (structure within plot + 0.05 m on non-door sides), which the 8.0-wide core meets via a per-building 0.2 eave overhang and by absorbing the east wing as the glazed bay ("cafe wing becomes a true room").

**Evidence**: `download/asset-qa/wp-b1-bakery/` (pre/post telemetry + pre/post captures at 1440x900 and 390x844); WORKLOG Entry 096; HANDOVER WP-B1 addendum.

---

## WP-B2 addendum — Linden Book Nook reconciled (2026-12-05)

Reference-audit Table 8 row: core 6.4 x 5.6, plot 7.6 x 6.8, interior 8.8 x 6.6 = 58.1 m2 (~162%, accepted shop-with-bay exception, bay counted), "grow east toward lane margin; reading alcove becomes true interior zone".

**As-built state** (all measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-B2 | Post-WP-B2 |
| --- | --- | --- |
| Visible wall core | 5.4 x 5.2 (28.08 m2) | **6.4 x 5.6 (35.84 m2)**, eave 2.58 unchanged |
| Interior room | 10.0 x 7.6 (76.0 m2), ceiling 2.85 | **8.8 x 6.6 (58.08 m2)**, ceiling **2.58 = eave** |
| R2 enclosure | 2.707 (transitional exception) | **1.62 — accepted STANDING shop-with-bay exception** (bay counted, drift-locked; R4 + R5 mitigations landed) |
| R5 attic | dormer + vents promise, no representation | **implied** (`nook_attic_nook`: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail beside the loft-stair deck; floor-space-free, min y 1.90) |
| R4 windows | pending-wp-b | **validated** (echo-paired: west 0, north alcove 0, east bay −1.45, door 0) |
| Plot (BOX_OBSTACLES) | 6.8 x 6.4 `[−19.2,−12.4] × [−4.2,2.2]` | **7.8 x 6.6** `[−20.2,−12.4] × [−4.2,2.4]` |
| R3 door approach / exit | 0.6 / 0.85 | **unchanged** (east face, door interactable, porch dressing, approach and exit do not move) |
| Perf (veteran save, plaza framing, 1440x900) | 1,824 draws / 376,242 tris | **1,823 draws / 374,400 tris** |

**Documented deviation from Table 8 (direction of growth)**: the audit proposed growing the plot EAST toward the lane margin (east edge −11.6). Live world data locks that lane: Nora's porch/home anchors (`residents.ts` morning/golden/dusk −10.8/−10.6/−10.8, homePos −10.8) and the R3 door-approach band both live east of the old plot edge, and the door porch (stoop + awning + lower step) already projects to −10.76 under the 0.78 m door-side tolerance. Resident schedules are out of scope for any building package, so the growth goes **WEST and NORTH** instead (mount −15.8 -> −16.3 shifts the core west around an unchanged east face): the west lawn is empty (WORLD_BOUNDS minX −25, no obstacle in the strip) and the north edge moves +0.2 to cover the re-anchored south alcove roof at the 0.05 m non-door tolerance. Plot depth is 6.6 rather than the audit's 6.8 because the per-building eave overhang (0.30; the default 0.46 would push the beveled roof past the HELD south edge z −4.2 and erode the recorded 3.2 m bakery-nook gap) trims the roof envelope; the bakery-nook gap stays exactly **3.2 m** and the nook-cottage gap goes 4.6 -> 4.4 (>= 2.0 m lane). The interior follows Table 8 exactly (8.8 x 6.6); the shelf gallery shortens 5.35 -> 3.65 m so the exterior north core window (coord 0) opens onto a real floor-space-free reading alcove (window shaft + wall-hung book ledge) — the audit's "reading alcove becomes true interior zone" — and the interior east bay shaft moves to coord −1.45 to pair with the exterior bay projection.

**Evidence**: `download/asset-qa/wp-b2-nook/` (pre/post telemetry + post captures at 1440x900 and 390x844); WORKLOG Entry 097; HANDOVER WP-B2 addendum.

---

## WP-B3 addendum — Copperwheel Cottage reconciled (2026-12-05)

Reference-audit Table 8 row: core 7.6 x 6.2, plot 8.6 x 7.2 ("greenhouse gap 6.4 minus 0.6"), interior 9.6 x 7.0 = 67.2 (~142% near-enclosure), "roomiest site: full enclosure candidate".

**As-built state** (all measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-B3 | Post-WP-B3 |
| --- | --- | --- |
| Visible wall core | 6.2 x 5.4 (33.48 m2) | **7.6 x 6.2 (47.12 m2)**, eave 2.62 unchanged |
| Interior room | 10.2 x 7.6 (77.52 m2), ceiling 2.85 | **9.4 x 7.0 (65.8 m2)**, ceiling **2.62 = eave** |
| R2 enclosure | 2.315 (transitional exception) | **1.396 — INSIDE the band, exception removed** (the audit's 9.6 x 7.0 sketch would exceed the band at 1.43; the interior trims one hand-span more) |
| R5 attic | horology dormer + vents promise, no representation | **implied** (`cw_attic_nook`: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail on the workshop beam; floor-space-free) |
| R4 windows | pending-wp-b | **validated** (oriel pane west −0.55 + east alcove-wing pane east −0.25 + core north window 0 + door leaf 0; interior west shaft moved to −0.55 to pair with the oriel; east recipe window omitted — the wing glazes that facade) |
| Plot (BOX_OBSTACLES) | 7.4 x 6.6 `[9.4,16.8] × [−14.8,−8.2]` | **8.5 x 7.2** `[9.3,17.8] × [−15.4,−7.8]` |
| R3 door approach / exit | 0.65 / 0.6 | **unchanged offsets** (door face, interactable, door pos, and porch exit migrate +0.5 east with the mount; the band pins hold exactly) |
| Nav ring | copperwheel_ne (18.1, −12) | ring nodes shifted east (`copperwheel_ne` 18.6, `beeline_corner` 18.6, `copperwheel_east` 18.4) to keep 0.48 line-of-sight clearance around the grown plot |
| Perf (veteran save, plaza framing, 1440x900) | 1,824 draws / 376,242 tris (WP-B1 tip) | **1,825 draws / 373,518 tris** |

**Documented deviations from Table 8**: (1) the audit grows the plot SOUTH toward the greenhouse ("greenhouse gap 6.4 minus 0.6"); live world data pins Arthur's porch/home anchors (`residents.ts` 8.6/8.8 at z −7.5/−7.6) just off the old south-west corner, so the SOUTH and WEST edges hold and the growth goes EAST (verified-empty lawn) and NORTH; the arthur-greenhouse gap becomes 6.0 (>= 2.0 lane) instead of 5.8, and the plot is 8.5 wide (the west edge keeps 0.5 m of Arthur-anchor clearance at the corner). (2) the interior is 9.4 x 7.0 rather than 9.6 x 7.0 because §10.3's acceptance criteria hold the R2 band at 1.40 for every building except the explicitly excepted nook; 9.4 x 7.0 lands at 1.396 and retires the copperwheel R2 exception entirely. The east wing's flower box carries the omitted recipe window's curated botanical program.

**Evidence**: `download/asset-qa/wp-b3-copperwheel/` (post telemetry + captures at 1440x900 and 390x844); WORKLOG Entry 098; HANDOVER WP-B3 addendum.


---

## WP-B4 addendum — Sunbeam Greenhouse reconciled (2026-12-05)

Reference-audit Table 8 row: glass 7.0 x 6.2, plot 7.6 x 7.6, interior 9.2 x 6.4 = 58.9 (~133%), "grow glass north (woodshop gap 4.6); nudge lane boulder 0.7 west".

**As-built state** (all measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-B4 | Post-WP-B4 |
| --- | --- | --- |
| Glass envelope | 6.09 x 5.56 (33.86 m2) | **7.0 x 6.2 (43.4 m2)** — depth grows NORTH +0.64 (south wall held), width re-centers on the builder-local origin so the envelope stays within [-3.5, +3.5] |
| Interior room | 10.2 x 7.6 (77.52 m2), ceiling 4.4 | **9.2 x 6.4 (58.88 m2)**, ceiling 4.4 (rule-as-written glass volume) |
| R2 enclosure | 2.289 (transitional exception) | **1.357 — INSIDE the band, exception removed** |
| R4 windows | pending-wp-b | **validated** (glass banding is itself glazing: four fully-glazed envelope facades pair with the interior glass walls by facade; west split around the door) |
| R5 attic | no gable promise (ridge monitor = ventilation) | **no obligation** (unchanged) |
| Plot (BOX_OBSTACLES) | 7.0 x 7.0 `[10.8,17.8] × [−1.8,5.2]` | **7.6 x 7.6** `[10.8,18.4] × [−1.8,5.8]` |
| lane_boulder_n | (18.9, 7.4) r 0.5 | **(18.2, 7.4)** — nudged 0.7 west per Table 8; keeps 1.1 m clearance to the grown plot |
| R3 door approach / exit | 0.65 / 0.9 | **unchanged** (west plot edge held; the door interactable, door pos, and porch exit keep their exact world positions) |
| Nav ring | greenhouse_ne (18.6, −3.0) | shifted east (18.8) for the grown plot's 0.48 line-of-sight clearance |
| Perf (veteran save, plaza framing, 1440x900) | 1,825 draws / 373,518 tris | **1,823 draws / 371,754 tris** |

**Documented deviation from Table 8**: none material — the plot is exactly 7.6 x 7.6, the glass exactly 7.0 x 6.2 with the northward growth the audit planned, and the boulder nudge is taken. The interior door spawn/stand spot moves 0.2-0.3 east (−4.25/−4.35 -> −4.05) purely to keep the 0.42 walkability seal against the trimmed west wall; the world-side door positions never move.

**Evidence**: `download/asset-qa/wp-b4-greenhouse/` (post telemetry + captures at 1440x900 and 390x844); WORKLOG Entry 099; HANDOVER WP-B4 addendum.


---

## WP-B5 addendum — Willow Step Cottage reconciled (2026-12-05)

Reference-audit Table 8 row: core 5.9 x 5.1 (+0.86 east), plot unchanged, interior 8.4 x 6.6 = 55.4 (~123%), "trim room, widen shell modestly east, make dormer a read loft".

**As-built state** (all measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-B5 | Post-WP-B5 |
| --- | --- | --- |
| Visible wall core (main mass) | 5.04 x 5.1 (25.704 m2) | **5.9 x 5.1 (30.09 m2)** — widened EAST +0.86 (west face held; wallCenterX −0.66 -> −0.23), eave 2.52 unchanged |
| Interior room | 10.4 x 7.6 (79.04 m2), ceiling 2.85 | **8.4 x 5.0 (42.0 m2)**, ceiling **2.52 = eave** |
| R2 enclosure | 3.075 (transitional exception) | **1.396 — INSIDE the band, exception removed** |
| R5 attic | ridge dormer promise, no representation | **implied** (`cottage_attic_nook`: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail; floor-space-free) |
| R4 windows | pending-wp-b | **honestly pending** (dimensions reconciled; the facade-descriptor export rides with the next cottage touch — noted in the registry) |
| Plot (BOX_OBSTACLES) | 7.4 x 6.4 | **7.65 x 6.4** — east edge −10.8 -> **−10.52** (+0.28): the widened core carries the covered east porch +0.86 east, and the porch needs the 0.78 m door-side tolerance room; the brook margin (west_brook_run at z 13.3) is untouched (south edge held at 13.2, gap 0.1 preserved as built) |
| R3 door approach / exit | 0.5 / 1.0 | **unchanged offsets** (the door interactable and porch exit migrate +0.28 east with the porch; the band pins hold exactly) |
| Interior door | spawn (4.3, 0), door interactable (4.5, 0) | **spawn (3.7, 0), interactable (3.6, 0)** — follows the trimmed east wall |
| Perf (veteran save, plaza framing, 1440x900) | 1,823 draws / 371,754 tris | **1,822 draws / 369,996 tris** (trimmed room sheds more than the widened shell adds) |

**Documented deviation from Table 8**: the interior is 8.4 x 5.0 rather than the audit's 8.4 x 6.6 — the audit's own ratio column (~123%) is arithmetically inconsistent with its dimensions (55.44 / 30.09 = 1.84), and §10.3 holds the R2 band at 1.40 for every building except the explicitly accepted nook; 8.4 x 5.0 keeps all five zones, every interactable id, both seat spots, the wake spawn, and the runtime reading-corner decor slot, and lands inside the band so the willow R2 exception retires. The plot grows east 0.28 (7.65 x 6.4 vs 7.4 x 6.4) purely to contain the porch under the door-side tolerance.

**Evidence**: `download/asset-qa/wp-b5-willow/` (post telemetry + captures at 1440x900 and 390x844); WORKLOG Entry 100; HANDOVER WP-B5 addendum.


---

## WP-C addendum — Pinecone Woodshop interior built (2026-12-05)

Reference-audit Table 9: room [-3.5, 3.5] x [-2.8, 2.8] = 7.0 x 5.6 = 39.2 m2 (~118% of the audit's core+wings reading), ceiling 2.48 per R1, 4-6 box obstacles, 4 hubs, west spawn facing east, north + west window shafts, under 1,500 triangles.

**As-built state** (measurements from the exported contract constants; the contract test verifies declared-vs-built):

| Datum | Pre-WP-C | Post-WP-C |
| --- | --- | --- |
| Visible wall core (cottage-core box) | 5.6 x 5.2 (29.12 m2), eave 2.48 | **unchanged** — the exterior, yard, plot and LR-6 are untouched |
| Interior room | none (the audit's one remaining building) | **7.0 x 5.6 (39.2 m2)**, ceiling **2.48 = core wall height** |
| R2 enclosure | null (no interior) | **1.346 — INSIDE the band, no exception filed** |
| R3 door | decorative west door | **functional**: entry interactable 0.5 m west of the plot edge (in band), exit pinned 0.85, spawn (-2.6, 0) facing east |
| R4 windows | pending-wp-b (Table 9 promised north + west shafts) | **validated BOTH directions**: north plans-wall shaft (0), east joinery-wing shaft (0, added beyond Table 9's two), west door-leaf window (0 — the west facade's only glazing, documented as the "west shaft over the workbench") |
| R5 attic | dated exception (dormer + vents promise) | **implied** (`woodshop_attic_nook`: boarded hatch, ajar lid, pull cord, folded ladder rail); exception REMOVED — the registry now carries exactly 1 entry (the nook's standing R2) |
| Collision / routing | — | 5 box obstacles (Table 9: 4-6), 6 hubs, INTERIOR_RADIUS walkability, mirrored by the scene contract with one reviewed static exception (lathe) |
| Persistence | — | WorldState **v16**: additive `woodshopState` visit counters (bakeryState pattern), zero-backfill migration, preserve-if-present |
| Occupancy | — | Barnaby hosts at the tea-corner stool through the GENERIC occupancy + invitation pipeline (`share_shop_tea`, morning offers); LR-6 yard activity untouched |
| Perf (veteran save, plaza framing, 1440x900) | 1,839 draws / 375,466 tris | **1,839 draws / 375,466 tris** — byte-identical (the interior mounts hidden; triangles budget ~1,300 when the room is visible) |

**Documented deviations from Table 9**: (1) the "west shaft over the workbench" is realized as the interior door-leaf window (the west facade's only glazing), with the workbench run directly beside it; (2) an east shaft was added so the exterior east core window is paired too; (3) `WoodshopState` carries day stamps + lifetime counters per the audit's bakeryState pattern — one schema bump (v16), documented migration/rollback.

**Evidence**: `download/asset-qa/wp-c-woodshop/` (pre/post telemetry + captures at 1440x900 and 390x844); WORKLOG Entry 113; HANDOVER WP-C addendum.
