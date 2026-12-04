# WP-B — Seasonal Wardrobe Accents: Investigation, Design Gate & Implementation Proposal

**Campaign:** Stage 4 — Year 2+ Living World (WP-A..WP-D)
**Baseline:** branch `feat/stage4-wpa-resident-pursuits` @ `a2b5a25` (6 commits on `d9d6ff4`; WP-A recovered and verified — 1,691 tests green, both review gates passed, WORKLOG Entry 102)
**Status:** DESIGN GATE — investigation complete against live code; proposal below; **no implementation has begun**
**Owner role:** single implementation owner (this campaign); independent adversarial design review (§11.B) follows this document
**Recovery note:** the prior session's WP-B step-1 evidence survives as the `before/` screenshot set in `download/asset-qa/stage4-wpb/` (spring5/summer15/autumn25/winter35 closeups at `origin/main` + WP-A — WP-A has zero scene impact, so these remain valid pre-WP-B baselines). The session's src work was lost to a sandbox recycle; every architecture claim below was re-verified live for THIS document.

---

## 1. Existing-system investigation (evidence, `file:line` against `a2b5a25`)

### 1.1 What exists today (verified live, not carried from any report)

- **The winter wardrobe kit is the only seasonal resident visual** (`src/scene/builders/characters.ts`):
  - `computeWinterKnitTint(hex)` (`:277-289`) — pure HSL tint: hue blended 6% toward 230° along the SHORT circular path (≤9° — terracotta stays terracotta), saturation ×0.86, value ×0.84. Identity-preserving and deterministic (pinned by `winterKnits.test.ts`).
  - `applyCharacterWinterTint(rig, season)` (`:297-308`) — edge-triggered season application; winter shifts the rig's cloned knit materials and shows the collar; ANY other season restores authoring colors and hides the collar. Zero allocations.
  - `buildWinterKnitCollar` (`:315-339`) — the winter-only neck warmer (torus wrap + chest tail), ONE cloned material (`cloneMaterialWithShaderState` of a palette wool entry), `group.visible = false` at build; its material joins the rig's knit set so the tint deepens it with the coat.
- **CharacterRig carries the kit** (`src/scene/models.ts:130-139`): optional `knitMaterials: MeshStandardMaterial[]` (per-rig CLONED materials so season tint never mutates the shared palette cache), `knitBaseColors: string[]` (authoring colors, same order), `winterKnitCollar?: THREE.Group`. Assembly at `characters.ts:1304-1346`: `knitMaterials = [coatMat, collarMat(+accentMat)]`, `knitBaseColors = [coatColor, coatColor(+accentColor)]`.
- **The application site is edge-triggered** (`src/scene/NeighborhoodCanvas.tsx:2691-2712`): `if (lastKnitSeason !== world.season)` → apply to playerRig, the three interior occupant rigs, and all ten `residentRigs` — exactly 6 call sites, never per frame. The same block gates bench winter cushions (the BUILD 02 pattern).
- **Hats are BASE identity, not seasonal** (`characters.ts:1127-1200`): `beret | straw | cap | bun | hood` are authored per resident (`hatStyle` in `residents.ts` appearance) — the spring-5 baseline screenshots show berets/straw hats at every season. Any seasonal accent must COMPOSE with these, never replace or double-hat.
- **The pre-built hidden season-group precedent** (`src/scene/builders/porchSeasonLife.ts`): four named hidden season groups + `applyPorchSeason` scalar visibility gate (`:56-61`) — exactly one visible at a time; used by the cottage porch. This is the established pattern for season-keyed scenery.
- **Draw-call/memory discipline** (`docs` + live checks): hidden groups cost zero draw calls; the palette is a shared cache (`materials.ts`) — per-rig material CLONES are the sanctioned way to vary color per character (`cloneMaterialWithShaderState`, used by the winter collar); geometry sharing via module-level cached builders exists (`buildContouredStrawHatParts`, `safeMerge`).
- **Spring/summer/autumn resident visuals today:** authoring colors only — coats, hats, and swayTails are season-blind. The only per-season resident-adjacent signals are world scenery (meadow retint, porch groups) — the residents themselves do not dress with the year. Verified: `rg -in "spring|summer|autumn" src/scene/builders/characters.ts` → 0 matches.

### 1.2 The gap

The winter kit proves residents CAN visibly dress with the year, but three seasons of the year leave the cast visually identical. The Stage 4 mission ("the cast dresses with the year", investigation §WP-B) names this the cheapest visible "the world develops" signal — and the player-facing asymmetry is real: a returning Year-2 player sees winter transform everyone, then sees spring/summer/autumn do nothing for the people they know.

### 1.3 Constraints inherited from the directive

- Minimal complete design; reuse the winter-kit architecture (no second character system, no runtime asset generation).
- Accents must preserve resident identity/personality (the winter tint rules: ≤9° short-path hue nudge, distinct bases stay distinct).
- Correct season transitions (the porch `applyPorchSeason` exactly-one-visible discipline).
- Cover ALL supported residents + the player (the 6 existing call sites already enumerate the full cast — the applier shape guarantees coverage).
- Preserve animation/material behavior (new groups hang off existing pivots; no animation-driver changes).
- Avoid unnecessary draw calls and allocations (pre-built hidden groups; ≤1 visible accent per character per season; shared geometry, cloned materials only where tinting requires).
- Mobile + software-WebGL safe (no new shaders; `MeshStandardMaterial` on the existing wool/mapSet pipeline).
- **No schema migration** — scene-only; WP-B touches zero persisted state (verified: no `WorldState` surface needed).

---

## 2. Problem definition (player-facing)

After WP-A, Year 2 has narrative identity (pursuits, echoes, milestone chronicle). Visually, the year still passes THROUGH the residents rather than ON them: winter alone dresses the cast. The player who learned "my neighbors change with the seasons" from the winter kit gets three seasons of silence on the same channel. WP-B completes the wardrobe system so all four seasons carry resident-visible identity — one coherent system, not four disconnected outfit swaps.

---

## 3. The seven required design decisions

**D1. Is the existing winter kit sufficient?** No — by the stage's own definition it is the SEED of the system, not the system: it covers one season of four, and its single accessory slot (neck) plus whole-knit tint is a winter-specific answer (warmth). Spring/summer/autumn need their own registered answers that compose with it.

**D2. Do spring/summer/autumn truly lack accents?** Yes — verified live (§1.1 last bullet): zero season-conditional code in the character builder; hats/scarves are base identity. The resident visual system is season-blind outside winter.

**D3. Are pre-built hidden seasonal accents the right approach vs. alternatives?** Yes — this is exactly the shipped architecture's own answer, twice over: the winter collar (pre-built, hidden, visibility-gated, cloned material) and `porchSeasonLife` (four named hidden season groups, exactly-one-visible gate). Runtime asset generation is explicitly ruled out by the directive; palette-swap-only (Option B below) fails the "the cast DRESSES with the year" test because a color nudge alone reads as weather, not wardrobe.

**D4. Can the existing rig/material system carry it without duplication?** Yes — one new optional `CharacterRig` field (`seasonalAccents`), three builder functions beside `buildWinterKnitCollar`, three pure tint functions beside `computeWinterKnitTint`, and an extended applier. No new system, no new update loop, no animation-driver change.

**D5. Season transitions — visual consistency?** Exactly-one-visible discipline (the porch pattern) with a FIFTH state: winter shows the winter collar only; spring/summer/autumn each show exactly their own accent (collar hidden, knits restored). The edge-triggered caller already fires on every season change, so transitions are atomic — one applier call flips the full state. No cross-season blend states exist to drift.

**D6. Draw calls and memory?** Each accent merges to ONE mesh with ONE cloned tinted material (≤ the winter collar's 2 meshes / 1 material). Per rig: 3 new hidden groups (zero draw calls when hidden) + 3 small cloned materials. Worst case in any season: ≤11 extra draw calls village-wide (11 rigs × 1 visible accent), and 3 of the 4 seasons replace nothing that exists today. Geometry is shared module-level (cached builders — the `buildContouredStrawHatParts` precedent), so 11 rigs share 3 geometries. Mobile/software-WebGL: no shader changes, no per-frame work, no runtime allocation.

**D7. Save compatibility and determinism?** Zero persisted state, zero RNG, zero `Date.now()` — accents derive purely from (authored appearance colors, world.season). Saves are untouched (no schema, no sanitizer, no fingerprint change). Twin-replay unaffected (scene reads `world.season` only, which is already calendar-locked).

---

## 4. Proposed solution (concise design statement)

**One coherent seasonal wardrobe system, grown from the winter kit:**

1. **Three new accessory slots** — one per non-winter season, each a pre-built hidden group assembled into the rig beside `winterKnitCollar` (`characters.ts`), all parented to `torsoPivot` (animation-safe), all ≤2 merged meshes with ONE cloned tinted material each:
   - **Spring — bud sprig** (`buildSpringBudSprig`): a chest-pinned sprig (stem + two leaves + one blossom bead, merged) — "the season's first bloom". Blossom tinted from the resident's OWN `accentColor` hue (identity-preserving nudge toward the spring blossom range), leaf green shared. Reads as planting-season dress without touching hats.
   - **Summer — woven neck ribbon** (`buildSummerNeckRibbon`): a slim neck ribbon band + small knot (slimmer and lighter than the winter collar's chunky knit — same neck slot, opposite seasonal register). Straw-gold base nudged toward the resident's accent hue (≤9°, winter-tint rules) — reads as sun-field work, composes with every hatStyle.
   - **Autumn — harvest scarf** (`buildAutumnHarvestScarf`): two draped cloth tails from the shoulders-back (a different silhouette from the winter front-collar), coat color deepened and warmed toward the rust range (the investigation's "autumn scarf tones") — identity preserved by the same short-path hue rule.
2. **Three pure tint functions** beside `computeWinterKnitTint` (same discipline: short-path hue blend ≤9°, saturation/value rules, deterministic, identity-preserving — distinct bases stay distinct; verified by test).
3. **The applier grows into the wardrobe system**: `applyCharacterWinterTint` → `applyCharacterSeasonalWardrobe(rig, season)` — winter behavior byte-identical (knit tint + collar); spring/summer/autumn restore authoring knits and show exactly their own accent (all other groups hidden). One function, one call site block — the 6 existing call sites rename in place, so coverage of the player + all 10 residents + 3 interior occupants is structural, not per-resident work.
4. **CharacterRig** gains one optional field `seasonalAccents?: { spring, summer, autumn }` (named hidden groups). Optional-with-defaults keeps every existing rig/test contract green (the eyeBindings precedent at `models.ts:140-145`).
5. **Explicit non-goals:** no schema/simulation/dialogue changes; no per-resident bespoke meshes (one silhouette per season, tinted per identity — that IS the winter kit's design language); no hat replacement or stacking; no weather coupling; no new draw calls beyond the visible accent; no runtime asset generation; no schedule/behavior changes.

**Why this is "a coherent production wardrobe system, not four costume swaps":** one owner module section, one applier, one rig contract, shared geometry, uniform identity rules (every color derives from the resident's own yarns through the same HSL discipline), and a single exactly-one-visible gate that winter already belongs to.

---

## 5. 11-field implementation proposal

**5.1 Existing-system investigation** — §1 (all `file:line` verified live at `a2b5a25`). Doc 06 contract fields touched: none (scene-only; the CharacterRig addition is a scene-internal optional field, mirroring the eyeBindings precedent). Doc 05 edges: NeighborhoodCanvas (applier rename at the existing edge-triggered block) — no new edges.

**5.2 Problem definition** — §2.

**5.3 Proposed solution** — §4; advances MASTER-ROADMAP §8 Stage 4 workstream 1's second half ("zero-draw-call seasonal outfit palette/accessory accents") and §6 Pillar 3's "seasonal outfits" half.

**5.4 Alternatives considered** —
- **Option A (chosen): pre-built hidden per-season accessory groups + extended applier.** Reuses two proven in-repo patterns; zero schema; identity-safe; ≤11 draw calls; mobile-safe.
- **Option B: per-season palette tints of the existing knits only (no new meshes).** Rejected: weakest player value (a hue nudge reads as weather/lighting, not wardrobe — the winter kit works because tint + accessory land together); fails the directive's "dresses with the year" test.
- **Option C: per-resident bespoke seasonal outfits (10 residents × 4 seasons authored meshes).** Rejected: ~120 authored meshes for marginal identity gain; contradicts the directive's minimal-complete rule; the winter kit's one-silhouette-per-season design language is the shipped, reviewed aesthetic.
- **Option D: runtime-generated/displaced geometry keyed to season.** Rejected outright by the directive (no runtime asset generation) and by the zero-GC budget.

**5.5 Architecture & interfaces** — scene layer only. `characters.ts` owns the wardrobe section (builders + tints + applier); `models.ts` gains the optional rig field; `NeighborhoodCanvas.tsx` renames 6 call sites inside the existing edge-triggered block. No shared-contract signature changes; no `src/game` surface at all.

**5.6 Files affected** —

| File | Change |
|---|---|
| `src/scene/builders/characters.ts` | 3 tint functions + 3 accent builders (module-level cached geometry) + rig assembly wiring + `applyCharacterSeasonalWardrobe` (renamed/extended from `applyCharacterWinterTint`, winter byte-identical) |
| `src/scene/models.ts` | optional `seasonalAccents` rig field (documented) |
| `src/scene/NeighborhoodCanvas.tsx` | rename the 6 applier call sites inside the existing edge-triggered season block (no new logic) |
| Tests | NEW `seasonalWardrobe.test.ts` (see 5.10); `winterKnits.test.ts` imports renamed (winter pins byte-identical) |

**5.7 Dependencies** — upstream: none (builds on merged WP-A-state trunk; scene-only). Downstream: none (WP-C/WP-D do not touch the character wardrobe). **Schema-bump required: NO** (verified: zero persisted state).

**5.8 Risks** —

| Risk | Assessment | Mitigation |
|---|---|---|
| Season-transition visual glitch | LOW — one applier call flips the full state; no intermediate states exist | transition-matrix test (winter→spring→summer→autumn→winter leaves exact correct visibility) |
| Identity drift (accents reading as "same outfit on everyone") | MEDIUM — one silhouette per season is the winter kit's language, but tints must stay per-resident distinct | the winter test's discipline extended to all three tint functions: hex distance > threshold, distinct bases stay distinct, determinism |
| Draw-call creep | LOW — ≤11 visible accents worst case; hidden groups cost zero | test pins ≤2 meshes per accent + one visible group per season; perf probe before/after |
| Hat composition (double-hat / clipping) | LOW — no accent touches the hat zone; spring = chest, summer = slim neck ribbon BELOW the winter collar's chunky torus, autumn = shoulders-back | closeup screenshots at each hatStyle archetype (beret/straw/cap/bun/hood all present in the cast) |
| Animation interference | LOW — groups parent to `torsoPivot` (static relative to torso, like the winter collar); no animation-driver changes | existing animation tests unchanged + green |
| Mobile/software-WebGL | LOW — standard materials on the existing wool pipeline, shared geometry, no per-frame work | perf rows captured before/after (the `perf_rows_fresh.txt` precedent) |
| Winter regression | LOW — winter behavior must be byte-identical | `winterKnits.test.ts` pins kept + extended applier pins winter exactly |

**5.9 Acceptance criteria** —
- **W1** All four seasons carry a resident-visible wardrobe signal: winter unchanged (knit tint + collar); spring/summer/autumn each show exactly one pre-built accent per character, hidden otherwise.
- **W2** Identity preserved: every accent color derives from the resident's own coat/accent yarns via the documented HSL rules; distinct residents read distinct; deterministic across rebuilds (pure functions pinned).
- **W3** Coverage structural: the applier applies to the player, all ten residents, and the three interior occupants (the 6 renamed call sites); no resident requires bespoke work.
- **W4** Season transitions exact: any season sequence leaves exactly-one-visible state; authoring knit colors restored outside winter (byte-identical winter behavior pinned).
- **W5** Performance: zero allocations on the applied path; ≤2 meshes per accent; shared geometry across rigs; measured draw-call delta ≤ +12 village-wide at any season; perf rows recorded.
- **W6** Mobile + software-WebGL: no shader changes; visual quality at 390×844 verified by screenshot.
- **W7** Zero persisted-state impact: no schema/sanitizer/fingerprint change (grep-verified); full automated battery green (tests + tsc + build + boundaries).
- **W8** Visual quality gate (§6 below) passes: silhouette, material quality, color harmony, character readability, seasonal distinction, coherence with the existing winter kit — captured as real in-game evidence for all four seasons + transitions, including mobile resolution.

**5.10 Testing plan** —

- NEW `src/scene/seasonalWardrobe.test.ts` (mirrors `winterKnits.test.ts` + `porchSeasonLife.test.ts` discipline):
  - tint functions: visible-distinct (>14 hex distance from source), identity-preserving (distinct bases → distinct tints), deterministic, deep-not-washed value rules; per-function range pins (spring blossom range / summer straw range / autumn rust range).
  - rig assembly: all 3 accent groups exist on every built rig (player + a resident sample across all 5 hatStyles), hidden at build, named, ≤2 meshes, materials are per-rig clones (not palette-cache shared), geometry SHARED across two built rigs (same object identity).
  - applier matrix: 4 seasons × (collar, spring, summer, autumn) visibility; knit authoring restoration outside winter; winter tint exactness vs `computeWinterKnitTint`; idempotence (double-apply same season = no change); zero-allocation assertion where the harness allows.
  - transition matrix: winter→spring→summer→autumn→winter leaves exact correct state (no stuck visibility).
  - identity: two residents with different coat colors build distinct accent material colors in the same season.
- `winterKnits.test.ts`: imports renamed; every existing pin unchanged (winter byte-identical).
- Full battery + build + boundaries + save-size (expected unchanged) + perf rows.

**5.11 Integration requirements** — branch `feat/stage4-wpb-seasonal-wardrobe` off the WP-A branch tip `a2b5a25` (sequential campaign); implementation-stage adversarial review (§11.F) after verification; visual quality gate evidence under `download/asset-qa/stage4-wpb/`; WORKLOG Entry 103 + HANDOVER + MASTER-ROADMAP §6-Pillar-3/§8 updates at package completion. No doc 06 register change (no schema).

---

## 6. The visual quality gate (directive §4 — cannot pass on "it compiles")

Captured in the REAL game (headless Chromium, production build, the established evidence workflow) at 1440×900 and 390×844:

1. **Four-season closeups** of the same plaza residents (spring day 5 / summer day 15 / autumn day 25 / winter day 35 — the exact capture frames of the surviving `before/` set), reviewed for: silhouette (accent reads at 3/4 isometric without noise), material quality (wool/clay pipeline consistency), color harmony (accent vs coat vs environment), character readability (identity survives at mobile resolution), seasonal distinction (the four screenshots are mutually distinct at a glance).
2. **Winter comparison**: winter evidence must be indistinguishable from the shipped winter kit (regression frame vs the `before/` winter35 baseline).
3. **Transition evidence**: one captured season flip (e.g., the day-40→41 rest into Year-2 spring) showing the accent state flip atomically.
4. **Cast coverage**: a wide plaza frame per season showing multiple residents wearing their accents simultaneously (the coherence requirement — one wardrobe system, not per-character demos).
5. **Mobile**: the 390×844 sweep of the plaza per season.

Verdict recorded in the campaign report with the screenshots; any failed dimension loops back to implementation.

---

## 7. Content plan (authored at implementation, after gate)

| Season | Accessory | Silhouette | Color rule (identity-preserving) |
|---|---|---|---|
| spring | bud sprig (chest) | stem + 2 leaves + blossom bead, merged; 1 mesh | blossom from `accentColor` hue → spring blossom range (short-path ≤9° + lightness lift); leaf shared green |
| summer | woven neck ribbon | slim torus band + knot, merged; 1 mesh | straw-gold base `#E5C97B` hue-nudged toward the resident's `accentColor` (≤9°), lighter value than the winter collar |
| autumn | harvest scarf | two draped tails from shoulders-back + slim shoulder wrap; 1–2 meshes | coat color deepened + hue nudged toward rust (short-path ≤9°), distinct from the winter steel-blue rule |
| winter | (existing) knit collar + heather tint | unchanged | unchanged — byte-identical |

---

*This document stops at the design gate. The independent adversarial design review (§11.B) runs next; implementation begins only after its blocking/material findings are resolved.*
