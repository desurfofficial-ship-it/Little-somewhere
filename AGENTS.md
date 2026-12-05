# AGENTS.md — Repository Engineering & Agent Guide for LITTLE SOMEWHERE

This document defines the mandatory architecture, design constitution, coding rules, and verification workflow for all engineers and coding agents working in the **LITTLE SOMEWHERE** repository.

---

## 1. Project Identity & Core Pillars

- **Title**: **LITTLE SOMEWHERE**
- **Genre**: Cozy isometric 3D low-poly life-simulation game (*\"a little world filled with thousands of little stories\"*).
- **Selected Visual Direction**: **PREMIUM HANDCRAFTED STORYBOOK DIORAMA** *(evolving the warm personality of Sunlit Diorama & Clay Storybook to premium cozy-game craft — see `docs/art-direction/VISUAL_IDENTITY.md`)*.
- **Primary Platforms**: Mobile-browser-first (390px+ touch ergonomics, bottom thumb-zone sheets, virtual thumbstick, tap-to-walk/interact) with full desktop browser support (1440px+ viewport, WASD/Arrows, mouse raycast, keyboard shortcuts).
- **Core Priorities**:
  1. Believable living characters with daily schedules across 4 time phases (`morning`, `afternoon`, `golden`, `dusk`).
  2. Meaningful interconnected personal stories with narrative branching.
  3. Environmental reactivity where narrative choices physically transform the 3D neighborhood.
  4. Persistent world progression across days (`localStorage` key `little_somewhere_world_v1`).
  5. Zero external runtime asset failures (100% procedural Three.js geometry, `CanvasTexture` surfaces, and Web Audio synthesis).

---

## OFFICIAL VISUAL IDENTITY — MANDATORY

All agents and contributors **must** read and follow the permanent art-direction documentation before designing, modifying, or reviewing any visual element:

- **Source of Truth**: `docs/art-direction/VISUAL_IDENTITY.md` (**PREMIUM HANDCRAFTED STORYBOOK DIORAMA**).
- **Quality & Review Gate**: `docs/art-direction/VISUAL_QUALITY_STANDARDS.md` (including the mandatory Asset-Review Checklist).
- **Audit, Roadmap & References**: `docs/art-direction/VISUAL_AUDIT.md`, `docs/art-direction/VISUAL_TRANSFORMATION_ROADMAP.md`, and `docs/art-direction/REFERENCE_GUIDELINES.md`.

**Non-Negotiable Rules**:
1. **Strict Visual Consistency**: All new buildings, characters, vegetation, pathways, props, lighting changes, animations, and UI surfaces must match **PREMIUM HANDCRAFTED STORYBOOK DIORAMA**—never introduce photorealism, generic low-poly asset-pack blocks, or an unrelated style.
2. **Consult Quality Standards First**: Review `docs/art-direction/VISUAL_QUALITY_STANDARDS.md` before building or editing any 3D asset, texture, shader, or HUD component.
3. **No Placeholder Geometry as Finished Art**: Never accept raw unmodified boxes/spheres/cylinders, floating canopies/awnings, single-polyhedron lollipop trees, or disconnected perimeter blocks as final assets. Every structure/prop must show 3-scale silhouette craft, structural connections, grounded contact shadows, and calibrated material contrast.
4. **Mandatory Visual Verification**: Significant visual or scene modifications must be verified via live screenshots at desktop (`1440×900`) and mobile (`390×844`) viewports in headless Chromium with 0 console errors.
5. **Mobile-First Rendering Discipline**: Preserve shared palette materials, `InstancedMesh` batching, zero per-frame allocations inside `tick()`, and full `isSoftwareGl` parity without sacrificing frame pacing.
6. **Documentation Sync**: Whenever the official visual standard or quality checklist evolves, update `docs/art-direction/VISUAL_IDENTITY.md` and `VISUAL_QUALITY_STANDARDS.md` in the same change.

---

## Mandatory Art Pipeline — The 4 Knives (Non-Negotiable)

All visual work (UI, icons, 3D props, characters, environments, materials) MUST follow this exact sequence. Do not skip steps or reverse the order. These rules reinforce and operationalize the PREMIUM HANDCRAFTED STORYBOOK DIORAMA identity. They override default AI aesthetics.

**Operational Reference (required)**: Agents generating or revising any visual asset **must** open and follow `docs/art-direction/4-KNIVES-PROMPT-CARD.md`. It contains the locked palette table, physical material vocabulary, hard bans, and ready-to-copy prompt fragments for every knife.

### Knife 1 — Lock Color & Material First (The Anchor)
Before writing any prompt or generating any asset:
- Define and enforce a strict **60% primary base / 30% mid-tone material / 10% accent** ratio aligned with the official palette (Cream linen `#FAF5EC`, deep linen `#F1E8D9`, warm stone `#D4C4AE`, Espresso ink `#2D241E`, Terracotta `#C86446`, Sage `#5E8062`, Honey Amber `#E5A93C`).
- Use only physical material names (e.g. weathered oak, soft moss velvet, aged copper, matte ceramic, damp stone, hand-painted plaster, linen cloth). Never use abstract words like “premium”, “cinematic”, “high-end”, or “storybook magic”.
- Explicitly ban: fluorescent blue-purple gradients, neon green, glowing tech outlines, high-saturation cyber defaults, generic plastic materials, and any default AI UI look.
- All subsequent assets must stay inside this locked palette and material language.

### Knife 2 — Unified Icon Atlas (3×2 Grid Method)
- Never generate icons one-by-one.
- Always generate icons as a single **3×2 grid** (exact 3:2 aspect ratio canvas) so all six share identical lighting direction, stroke weight, base color, and style.
- Hard constraint in every icon prompt: “Must remain clear and readable when scaled to 54px”.
- Prefer dark or consistent base plates that match the storybook diorama palette. Output must be cuttable into a clean sprite atlas.

### Knife 3 — 3D Grounding & Lighting (Kill Plastic Look)
Every 3D object and environment must include:
1. Contact shadows / ground contact occlusion under every object (soft radial contact shadows at `y = 0.02–0.025` as already required).
2. Real depth-aware materials where relevant (especially water, fog, translucent surfaces, glass).
3. Deliberate cool/warm lighting contrast (cool ambient + warm practical lights or vice versa). Never flat even lighting.
- No floating objects. No pure flat-color water or ground planes. All geometry must feel grounded in the diorama.

### Knife 4 — Character Lock via Standard A-Pose
- All character concepts must first be generated in a clean, neutral-background, symmetrical **A-Pose** (arms slightly out, front-facing or strict orthographic preference).
- Lock silhouette, materials, damage/wear, clothing layers, and color hierarchy in the A-Pose stage before any angled, action, or 3D conversion work.
- Do not start with dynamic poses or poster-style images.

### Enforcement
- Any asset that violates these four knives must be rejected and regenerated.
- When in doubt, prioritize Knife 1 (palette + materials) over everything else.
- These rules apply to both 2D UI/icon work and 3D scene/character work.
- They sit under the Official Visual Identity and do not replace `docs/art-direction/` documentation.
- **Always consult the full prompt card**: `docs/art-direction/4-KNIVES-PROMPT-CARD.md`.

---

## 2. Repository Layer Boundaries (Strict Separation)

Never collapse game logic, 3D rendering, and React UI into a single file. Respect these three unidirectional layers:

1. **`src/game/` — Pure TypeScript Simulation & Narrative Engine (Zero DOM / Zero Three.js)**
   - Must remain importable and testable directly in Node (`npx --yes tsx --test`).
   - Never import `three`, React, or browser-only globals in `types.ts`, `worldMap.ts`, `residents.ts`, `narrative.ts`, or `actions.ts`. (`storage.ts` guards `window.localStorage`, and `audio.ts` guards `AudioContext`).
   - All coordinates in world-space XZ use `Vec2` (`{ x, z }`). Screen-space 2D inputs (like the virtual joystick) use `ScreenVec2` (`{ x, y }`).

2. **`src/scene/` — Three.js Isometric 3D Diorama Renderer**
   - Mounted **once** inside an isolated `<div ref={mountRef} />` via `useEffect(..., [])` in `NeighborhoodCanvas.tsx`.
   - Reads live React state through `useRef` mirrors (`worldRef`, `screenStateRef`, `dialogueOpenRef`, `joystickVectorRef`, `zoomRef`) so React HUD re-renders **never** tear down or reset the WebGL context.
   - Syncs HUD readouts back to React at a throttled cadence (`~6 Hz` or target-change edges), never at 60 Hz.
   - Zero per-frame object allocations inside `tick()` — reuse module-scope scratch `Vector3`, `Raycaster`, `Vector2`, `Plane`, and `Color` instances.

3. **`src/components/` & `src/App.tsx` — Storybook HUD & Game Shell**
   - Full-viewport game shell (`Title` -> `Playing` -> `Paused`) mirrored to `document.body.dataset.state`.
   - **Never** apply CSS `backdrop-filter` / `backdrop-blur` over the active WebGL canvas (use opaque/rgba linen surfaces like `bg-[#FAF5EC]/95` to prevent software-WebGL stalls).
   - **Never** render website marketing navbars, SaaS pill badges on static metadata, or pulsating decorative status dots.
   - Every interactive control must use semantic `<button>` / `<dialog>` elements with accessible labels and `>= 44px` touch hitboxes.

---

## 3. Visual & 3D Craft Rules (Summary — See `docs/art-direction/`)

- **Typography**:
  - Display / Character Names / Landmarks: `Fraunces` (`font-display`).
  - UI Body / Dialogue Choices: `Plus Jakarta Sans`.
  - Clock / Day / Numeric Readouts: `JetBrains Mono` (`font-mono-nums` with `tabular-nums`).
- **Palette**:
  - Cream linen cards `#FAF5EC`, deep linen `#F1E8D9`, warm stone borders `#D4C4AE`.
  - Espresso ink `#2D241E`, muted ink `#6A5B50`.
  - Accents: Terracotta `#C86446`, Sage `#5E8062`, Honey Amber `#E5A93C`.
- **3D Geometry & Materials**:
  - Every building, landmark, prop, and actor must be a composite multi-part `THREE.Group` pivoted at bottom-center (`y = 0`) with soft radial contact shadows (`y = 0.02–0.025`).
  - Vary `roughness` across adjacent materials (`>= 0.25` delta, e.g. matte plaster `0.86` vs glazed ceramic `0.42` vs brushed brass `0.25`) using shared palette materials.
  - Always initialize `RoomEnvironment` via `PMREMGenerator` so metallic brass & glass elements reflect warmly instead of rendering black.
- **Software WebGL Compatibility (`isSoftwareGl`)**:
  - Detect software renderers (`SwiftShader|llvmpipe|softpipe|Software|Basic Render`) from `WEBGL_debug_renderer_info` / `RENDERER`.
  - When `isSoftwareGl` is true: set pixel ratio to `1`, disable `antialias` and `shadowMap`, skip `renderer.compile()`, and pace the loop with `afterDraw(tick)` (never raw `setTimeout(tick, n)`). Never alter gameplay logic or scene contents under `isSoftwareGl`.

---

## 4. Mandatory Commands & Verification Gates

Before considering any change complete, run these checks in order after your final edit:

1. **Unit Tests (Pure Engine Logic)**:
   ```bash
   npm test
   # equivalent to: npx --yes tsx --test src/game/*.test.ts src/scene/*.test.ts
   ```
2. **TypeScript Check**:
   ```bash
   npm run lint
   ```
3. **Production Build**:
   ```bash
   npm run build
   ```
4. **Live Browser Check (for UI or 3D changes)**:
   - Launch `http://localhost:3000` (or `http://localhost:3000/?autostart=1`) in headless Chromium, check zero console errors, verify desktop (`1440x900`) and mobile (`390x844`) layouts, and inspect actual screenshots.

---

## 5. Adding New Content Safely

- **Adding a Resident**: Add ID to `ResidentId` in `src/game/types.ts`, add definition + all 4 walkable `ScheduleSlot` coordinates to `src/game/residents.ts`, add dialogue tree in `src/game/narrative.ts`, and run `npm test` (which automatically validates walkability for every resident across all 4 phases).
- **Dialogue Authoring (Zero Hyphens / Anti-Generic Craft)**: Never use hyphens (`-`), em-dashes (`—`), or en-dashes (`–`) anywhere in player-facing spoken dialogue, choice labels, greetings, or mood labels (`node.text`, `choice.label`, `node.moodLabel`, or interpolated resident `favoriteThing` / prop labels). Use commas, periods, semicolons, colons, or unhyphenated phrasing instead. Before authoring or revising dialogue, read `skills/cozy-character-dialogue/SKILL.md` so lines retain resident-specific voice, tactile detail, and epistemic honesty (`npm test` enforces zero hyphens/dashes in `src/game/dialogueRegistry.test.ts`).
- **Adding Environmental Reactivity**: Add flag to `StoryFlags` in `src/game/types.ts` and `createInitialStoryFlags()` in `src/game/narrative.ts`, derive visual boolean/count in `computeEnvironmentState()`, and toggle visibility/scale cleanly inside `EnvironmentVisualController.update()` in `src/scene/environmentRenderer.ts`.
- **Documentation Discipline**: Record every completed task in `WORKLOG.md` and update `HANDOVER.md` whenever architecture, storage keys, or open backlog items change.

---

## 6. Agent Skills — Integration Workflow (Mandatory Capability Enhancers)

The `skills/` directory contains skills that agents **must** discover and use when relevant. They **improve agent capability** for high-fidelity visuals, sound design, reference assets, and related techniques. They are **not** architectural authorities.

**Hard rule**: When any skill guidance conflicts with this document, `docs/MASTER-ROADMAP.md`, the art-direction docs, the three-layer architecture, or verification gates, **this document and the project authorities win**.

### 6.1 Skill discovery is required

Agents **must** treat skill discovery as mandatory for any work that could benefit from the skills in `skills/`:

1. Read `skills/README.md`.
2. Inspect the local skill entry points that match the task (`skills/dream-loop/SKILL.md`, `skills/polyhaven/SKILL.md`, `skills/earshot/README.md`, `skills/mengto/README.md`, or others discovered).
3. Perform a short applicability assessment (relevant / partially relevant / not relevant).
4. Read the actual skill instructions for any skill marked relevant or partially relevant.
5. Adapt useful techniques to LITTLE SOMEWHERE rather than copying foreign styles, architectures, or asset approaches.
6. Produce inspectable evidence that the skill influenced the work (or a clear reason it was excluded).
7. Allow independent review to challenge skill claims.

Only pure-simulation or purely mechanical changes with **no** visual, audio, material, lighting, or reference component may skip full discovery. In all other cases, discovery and the utilization matrix are **required**. Do not skip relevant skills.

### 6.2 Skill Utilization Matrix (required whenever skills may apply)

Before or with the implementation, produce a concise matrix:

| Skill | Available | Instructions inspected | Applicable | Applied | Evidence | Reason excluded or limitations |
|-------|-----------|------------------------|-----------|---------|----------|--------------------------------|
| …     | Yes/No    | Yes/No                 | Relevant / Partial / Not | Yes / Partial / No | File, screenshot, test, or decision record | … |

- **Activated / Applied**: instructions were read and techniques demonstrably influenced the result.
- **Considered but excluded**: investigated, then deliberately not used, with a defensible reason.
- **Unavailable**: identified but could not be executed; disclose the limitation.
- **Not relevant**: does not materially benefit the assigned task.

A list of skill names is not evidence. Screenshots, before/after captures, decision records, or concrete implementation changes are evidence.

### 6.3 Dream Loop (visual fidelity)

For substantial visual, architectural, environmental, character, lighting, material, camera, prop, or scene-quality work:

- Load and follow the actual Dream Loop workflow appropriate to the environment.
- Establish the existing visual baseline (prefer live in-engine captures at 1440×900 desktop and 390×844 mobile).
- Define an improvement target that preserves PREMIUM HANDCRAFTED STORYBOOK DIORAMA identity.
- Iterate with objective comparison; do not declare beauty by developer opinion alone.
- Keep `.dream-loop` artifacts isolated and gitignored where appropriate.
- Never allow Dream Loop to override the visual constitution.

If live capture is unavailable, document the limitation honestly and do not claim visual validation that did not occur.

### 6.4 PolyHaven, Earshot, MengTo

- **polyhaven**: reference / material / lighting / silhouette study only. Prefer procedural reconstruction. Record asset IDs, source URLs, and license. Never introduce runtime fetches.
- **earshot**: use when audio is in scope; respect existing Web Audio architecture and the zero-external-runtime-asset rule.
- **mengto**: technique library. Adapt useful patterns to the handcrafted storybook identity and three-layer architecture; never import conflicting styles or demo architectures.

### 6.5 Existing visual reference studies

- Bakery lighting & materials (PolyHaven study): `docs/visual-quality/bakery-lighting-polyhaven-references.md`  
  Use when polishing Hearth & Crumb Bakery (especially under golden-hour / lantern conditions or in support of LR-3 interior occupancy).

### 6.6 Governance summary

- Skills are **mandatory when applicable**; they enhance capability and do not redefine product identity, storage keys, schedules, verification gates, or the six pillars.
- Skill discovery is required for any task that could benefit from the skills; exclusion requires a documented reason.
- Evidence and independent review are required for skill-influenced work.
- Unavailable tools or missing capture environments must be reported accurately — never fabricated.

---

## 7. Master Roadmap & Mandatory Development Rules

**Authoritative product vision & roadmap:** [`docs/MASTER-ROADMAP.md`](docs/MASTER-ROADMAP.md) is the single source of truth for the product vision, the six pillars, product boundaries (what the game IS and IS NOT), implementation status, the milestone sequence, and the strategic development order. Read it before beginning any new feature. The audit evidence is in [`docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md`](docs/roadmap/REPOSITORY-ALIGNMENT-AUDIT.md); the strategic forward-audit (**Lifetime Game Strategic Audit, 2026-11-30**) is integrated there (§5, §8) and digested in [`docs/audits/2026-11-30-lifetime-game-strategic-audit.md`](docs/audits/2026-11-30-lifetime-game-strategic-audit.md). The collision & physics-engine decision (**JoltPhysics.js Integration & Collision Architecture Audit, 2026-11-30** — verdict: do not adopt any physics engine at this time; consolidate the existing spatial layer per its phased roadmap) is published in [`docs/audits/2026-11-30-joltphysics-integration-audit.md`](docs/audits/2026-11-30-joltphysics-integration-audit.md); consult it before any collision, spatial, movement, or physics-engine work.

**Product identity — preserve at all costs:** LITTLE SOMEWHERE is a cozy neighborhood life simulation — single-player-first, character-driven, living-world, persistent, peaceful. It is NOT a business tycoon, shop-management sim, farming grind, quest checklist, relationship-number grind, competitive multiplayer game, or a game where NPCs exist only to give quests. Do not let future development drift toward these categories.

**The six pillars** (full text in `docs/MASTER-ROADMAP.md` §1): (1) A Living Neighborhood; (2) Everyday Activities; (3) Actual Resident Personalities; (4) The Neighborhood Remembers; (5) Seasons and Atmosphere; (6) No Stressful Progression. Pillar 6 governs the entire game: no real-world timers, no energy depletion, no grinding, no punishment for breaks.

### Mandatory development rules

Every coding agent must follow these rules. They are mirrored in `docs/MASTER-ROADMAP.md` §11 and `docs/architecture/master-architecture/10-operating-directive.md`.

1. Read the master roadmap (`docs/MASTER-ROADMAP.md`) before beginning a new feature.
2. Inspect the existing implementation before designing a replacement.
3. Identify existing owners and active branches before touching a system (`docs/architecture/master-architecture/04` §1).
4. Never duplicate an existing system without a documented reason.
5. Do not implement deferred features (`docs/MASTER-ROADMAP.md` §7) without approval.
6. Preserve the original cozy neighborhood identity (product boundaries above).
7. Do not introduce real-world progression timers — simulation time governs all progression.
8. Keep the simulation driven by in-game time.
9. Preserve save compatibility and implement safe migrations when required (`docs/architecture/master-architecture/07` §2 schema-bump protocol).
10. Fix relevant existing bugs before adding unrelated features.
11. Use clear integration contracts for parallel agents (`docs/architecture/master-architecture/06`).
12. Provide evidence for implementation claims — a design doc is not proof of implementation.
13. Run relevant tests, typecheck, and production build (`docs/architecture/master-architecture/08` §2 gates).
14. Verify gameplay behavior where applicable.
15. Update the appropriate documentation after completing work.
16. Report incomplete work honestly.
17. Do not mark work complete before integration and verification — use the 6-state vocabulary (`docs/architecture/master-architecture/07` §6: Proposed → In progress → Implemented locally → Tested → Merged → Verified in integrated build).
18. **Subagents may not launch further subagents** (directive §1) — the lead owns synthesis.
19. **File an 11-field implementation proposal** (`docs/architecture/master-architecture/03` §8) before any substantial feature; lead + neighbor-team review required (directive §3).
20. **Every major implementation receives independent adversarial review** (directive §5, `docs/architecture/master-architecture/08` §2) — reviewers actively attempt to disprove correctness; reproducible findings must be addressed.
21. **Maintain a consolidated team report** per merge cycle (directive §7, `docs/architecture/master-architecture/07` §11) — completed / active / subagents / files / deps / blockers / test evidence / decisions / risks / next.

**Feature authorization:** distinguish between Approved active work, Approved future work, Proposed ideas, and Deferred work. A feature appearing in the original vision does NOT automatically authorize an agent to implement it immediately. The active milestone (`docs/MASTER-ROADMAP.md` §5) and its scope govern execution. **For narrative, story, NPC-arc, dialogue, district, or world-expansion work specifically, also read §8 (Strategic narrative & district-expansion direction) and `docs/MASTER-ROADMAP.md` §12 before proposing.**

**LR-3 scope control (directive §8; HISTORICAL — LR-3 shipped via PR #45, record preserved):** LR-3 (Clara's Morning Pastry Invitation) was owned by the LR team; its readiness gate (`docs/architecture/lr3-qa/lr3-integration-readiness.md`) cleared before merge. Other teams coordinate with the LR team on all living-relationships work — do not create a competing implementation, branch, or proposal.

---

## 8. Strategic Narrative & District Expansion Direction

See full guidance in the original document (sections preserved).
