# Agent Skills for LITTLE SOMEWHERE (Mandatory when applicable)

These skills **enhance** coding-agent capabilities. Agents **must** discover and apply them when the task matches their triggers. They are **not** architectural authorities.

**Always obey** the repository rules in `AGENTS.md`, `docs/art-direction/VISUAL_IDENTITY.md`, and the layer boundaries first. Skills must be loaded whenever they help execute work that already complies with those rules.

## How agents should use these

1. Read `AGENTS.md` and the visual constitution before any visual or structural change.
2. Load a skill when the task matches its trigger (high-fidelity visuals, sound design, reference assets, structures, HUD, construction, wildlife, cameras, lighting, glass UI, etc.) — this is required, not optional.
3. Never let a skill introduce photorealism, external runtime asset packs that can fail, or collapse of the three-layer architecture.
4. Prefer the project’s procedural + CanvasTexture + Web Audio approach for shipped runtime content.

## Included / referenced skills

| Skill | Purpose | How to load |
|-------|---------|-------------|
| **dream-loop** | Closed loop for high graphical fidelity (target image → build → critic) | Local: `skills/dream-loop/SKILL.md`. Full upstream: `npx skills add achimala/dream-loop` |
| **earshot** | Generate & evaluate sound effects (UI, foley, ambience, game SFX) from words | `npx skills add Leonxlnx/earshot` then `pip install "earshot @ git+https://github.com/Leonxlnx/earshot"` |
| **MengTo/Skills** | Rich library of design, Three.js, game, and UI workflows | `npx skills add MengTo/Skills` (or clone selectively). Prefer skills under `agent-skills/3d/`, `game-development/`, `web-design/` |
| **design-glass-game-hud** | Translucent toolbars, world-anchored inspectors and upgrade menus over moving 3D | Local: `skills/design-glass-game-hud/SKILL.md` (mandatory for glass/HUD work) |
| **site-3d-game-structures** | Placeable houses, walls, bridges; terrain fitting and walkable footprint matching | Local: `skills/site-3d-game-structures/SKILL.md` (mandatory for building kits) |
| **animate-3d-construction** | Staged assembly, scaffolding, mesh reveals and reversible build clocks | Local: `skills/animate-3d-construction/SKILL.md` (mandatory for construction sequences) |
| **animate-procedural-birds** | Procedural bird with species silhouette, folding wings, grounded toes, takeoff/flight/landing | Local: `skills/animate-procedural-birds/SKILL.md` (mandatory for wildlife / ambient fauna) |
| **control-camera-lenses** | Photographic focal length, sensor fit, subject tracking, depth-aware shallow focus | Local: `skills/control-camera-lenses/SKILL.md` (mandatory for lens / DOF work) |
| **light-a-threejs-workspace** | Procedural desk interior, volumetric daylight through blinds, coupled lighting presets | Local: `skills/light-a-threejs-workspace/SKILL.md` (mandatory for interior lighting studies) |
| **shade-glass-button-press** | Fingertip press deformation + refractive release wave on glass buttons | Local: `skills/shade-glass-button-press/SKILL.md` (mandatory for interactive glass UI) |
| **woodland-chapter-cameras** | Scroll-driven multi-chapter cameras across a live valley / creek scene | Local: `skills/woodland-chapter-cameras/SKILL.md` (mandatory for chaptered camera storytelling) |
| **polyhaven** | Search/download CC0 HDRIs, textures, models for **reference** use | Local: `skills/polyhaven/SKILL.md`. Prefer procedural geometry for runtime. |
| **threejs-resources** | Verified Three.js ecosystem intelligence — which built-in features, libraries, and techniques are compatible with Little Somewhere | Local: `skills/threejs-resources/SKILL.md` (mandatory before adopting any new Three.js technology). Full reference: `docs/research/compatible-threejs-resources.md` |
| **ThreeUI** | Catalog of copy-ready Three.js components, sections, shaders, glass UI, heroes and full templates (many with agent Skill.md) | Browse recent: https://threeui.com/browse?sort=recent — use as technique/reference source; adapt to storybook diorama style and never pull runtime external packs. |

## Installation notes for humans

```bash
# Install skills into your agent environment (recommended)
npx skills add achimala/dream-loop
npx skills add Leonxlnx/earshot
npx skills add MengTo/Skills

# earshot tool itself
pip install "earshot @ git+https://github.com/Leonxlnx/earshot"
```

After installation, agents that support the skills format will discover the `SKILL.md` files. In this repository the local copies under `skills/` are the preferred entry points so agents working on LITTLE SOMEWHERE see the project-specific guidance first.

## Governance

- Skills may suggest techniques, prompts, and tooling.
- They may **not** redefine visual identity, storage keys, schedule systems, or verification gates.
- When a skill conflicts with `AGENTS.md` or the art-direction docs, `AGENTS.md` wins.
- Skill discovery and utilization are **mandatory** when a skill is relevant to the task; document any exclusion.
