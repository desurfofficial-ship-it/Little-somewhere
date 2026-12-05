# 4-KNIVES-PROMPT-CARD.md

**Status**: Mandatory for all visual generation (icons, UI, 3D props, characters, environments, materials).  
**Authority**: Sits under `AGENTS.md` → “Mandatory Art Pipeline — The 4 Knives” and `docs/art-direction/VISUAL_IDENTITY.md`.

Agents **must** read and apply this card before generating or revising any visual asset.

---

## Knife 1 — Lock Color & Material First (The Anchor)

### Official Locked Palette (60 / 30 / 10)

| Role | Hex | Physical Material Name | Usage |
|------|-----|------------------------|-------|
| **60% Primary Base** | `#FAF5EC` / `#F1E8D9` / `#EFE3CE` | Cream linen, warm plaster, parchment clay | Walls, cards, large surfaces, ground of UI |
| **30% Mid-tone Material** | `#D4C4AE` / `#8E7D67` / `#6A5B50` / `#5E8062` | Warm stone, weathered oak, sage timber, fieldstone | Framing, roofs, paths, secondary volumes |
| **10% Accent** | `#C86446` / `#E5A93C` / `#2D241E` | Terracotta clay, honey amber, espresso ink | Buttons, lanterns, signs, focal details, text |

### Required Physical Material Vocabulary
Always name materials physically. Preferred terms:

- Cream linen, warm plaster, parchment clay, matte ceramic  
- Weathered oak, cedar timber, sage-painted wood, aged copper  
- Fieldstone, limestone, damp cobble, terracotta pot  
- Soft moss velvet, linen cloth, aged brass, wrought iron  
- Honey amber glass, clear water, dew-kissed foliage

### Hard Bans (include in every prompt)
```
Banned: fluorescent blue-purple gradients, neon green, glowing tech outlines, high-saturation cyber defaults, generic plastic, glossy uniform plastic shaders, pure #FFFFFF or #000000 extremes, photorealistic grit, asset-pack low-poly look.
```

### Prompt Fragment (copy-paste)
```
Strict color lock: 60% cream linen / warm plaster (#FAF5EC–#EFE3CE), 30% warm stone / weathered oak / sage timber, 10% terracotta + honey amber + espresso ink. Use only physical material names (cream linen, weathered oak, terracotta clay, aged brass, fieldstone). Ban all fluorescent, neon, cyber, and plastic defaults.
```

---

## Knife 2 — Unified Icon Atlas (3×2 Grid Method)

- Never generate icons one-by-one.
- Always request a single **3×2 grid** on a 3:2 aspect-ratio canvas.
- All six icons must share identical lighting direction, stroke weight, base plate color, and style.
- Hard constraint: “Must remain clear and readable when scaled to 54px”.

### Prompt Fragment (copy-paste)
```
Generate a single 3×2 icon atlas on a 3:2 canvas. Six icons in exact grid positions (x=1/3, 2/3; y=1/2). Identical lighting, stroke weight, base color, and style across all six. Must stay clear and readable at 54px. Dark or cream-linen consistent base plates. Style: premium handcrafted storybook diorama, physical materials only.
```

---

## Knife 3 — 3D Grounding & Lighting (Kill Plastic Look)

Every 3D object **must** include:

1. **Contact shadow / ground contact occlusion** under the object (soft radial disc or AO skirt at y ≈ 0.02–0.025).
2. **Real depth-aware treatment** where relevant (especially water, glass, translucent surfaces).
3. **Deliberate cool/warm lighting contrast** — never flat even lighting. Prefer cool ambient + warm practical lights (or reverse for dusk).

No floating objects. No pure flat-color water or ground planes.

### Prompt Fragment (copy-paste)
```
3D object must sit grounded at y=0 with soft contact shadow / AO skirt. Include deliberate cool/warm lighting contrast. No floating geometry. No flat plastic materials. Match PREMIUM HANDCRAFTED STORYBOOK DIORAMA: multi-part silhouette, physical materials, roughness contrast ≥ 0.25 between adjacent surfaces.
```

---

## Knife 4 — Character Lock via Standard A-Pose

- All new or major character work starts with a clean, neutral-background, symmetrical **A-Pose**.
- Arms slightly out, front-facing or strict orthographic preference.
- Lock silhouette, materials, clothing layers, wear, and color hierarchy in A-Pose **before** any dynamic pose, action, or 3D conversion.

### Prompt Fragment (copy-paste)
```
First generate a clean neutral-background symmetrical A-Pose (arms slightly out, front-facing). Lock silhouette, materials, clothing layers, and color hierarchy. Style: expressive miniature storybook figurine, PREMIUM HANDCRAFTED STORYBOOK DIORAMA, physical materials only. No dynamic pose yet.
```

---

## Quick Enforcement Checklist (use before accepting any asset)

- [ ] Knife 1: Palette & physical materials locked, bans included
- [ ] Knife 2: Icons generated as 3×2 atlas with 54px readability (if icons)
- [ ] Knife 3: Contact shadow + cool/warm contrast present (if 3D)
- [ ] Knife 4: Character started from A-Pose (if character)
- [ ] Matches PREMIUM HANDCRAFTED STORYBOOK DIORAMA (no plastic, no neon, no floating)

Any asset that fails these must be rejected and regenerated.

---

**Source**: Derived from FiniYang’s 4-Knives pipeline, adapted and locked to Little Somewhere’s official visual identity.
