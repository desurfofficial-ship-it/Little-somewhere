# WP-B Recovery — Reconstructed Implementation Specification (Seasonal Wardrobe Accents)

**Campaign:** Stage 4 WP-B Recovery & Re-Implementation (2026-12-05)
**Sources of record (surviving evidence, all preserved):**
- `download/stage4-implementation/06-wp-b-investigation-and-design-proposal.md` — approved design R1 (D1–D7, §5 11-field proposal incl. W1–W8 acceptance criteria, §6 visual quality gate, §7 content plan)
- Stage 4 Integration Audit report §3 + Tables 3/4/5 + §5 findings F1–F4 + §6 corrections C1–C7 (as-built verification of the original implementation, which this spec reconstructs)
- Preserved WP-B QA artifacts: `download/asset-qa/stage4-wpb/` (before/after frames + perf rows); the audit's methodology scripts are archived in-repo at `scripts/audit/audit_battery_wpb.sh`, `audit_perf_prewpb.sh`, `audit_browser_integration.sh` (disk originals at the workspace `scripts/` tree)
- Mission text (WP-B recovery campaign): scope bullets, budget, coverage, stop conditions

**Recovery status (Phase 0):** NOT RECOVERABLE — original commits `92d6107`, `dbc59d0`, `3acb137` (and candidate `35b3517`) are absent from every local and remote source (authenticated GitHub commits-API 422 ×4; no branches; 0 forks; no bundles/reflogs/dangling objects; two sandbox rebuilds lost `.git`). This spec re-derives the implementation from the evidence; it does NOT claim byte-equality with the lost code.

**Base branch:** `main` @ `4a83ac1` (WP-A merged via PR #71 — audited WP-A + upstream `779bb07` + C7 archive; scene files `characters.ts`/`models.ts`/`NeighborhoodCanvas.tsx` verified byte-identical to the audited WP-B baseline `a2b5a25` for all WP-B-touched surfaces, since upstream ∩ WP-B = WORKLOG.md only and WP-A touched zero scene files).

---

## 1. Reconstructed scope (exact, no inference beyond evidence)

1. **Generalize seasonal yarn tinting** while preserving winter behavior **byte-for-byte**: `computeWinterKnitTint` (characters.ts:277-289) is NOT modified (its body hash remains the winter-regression anchor); the seasonal path goes through a NEW pure function + rules table whose winter entry reproduces its constants exactly (pinned by test).
2. **Three pre-built hidden seasonal accent groups** beside the winter collar, parented to `torsoPivot`, assembled into every character rig:
   - **Spring — left-shoulder boutonniere** (as-built realization of R1's chest bud sprig): stem + two leaves + blossom bead, merged, **exactly 1 mesh**; blossom base tinted with the resident's own coat yarn as the identity anchor into the spring blossom range (short-path nudge ≤ ~9°, lightness lift; anchor-source supersession below). Placement (−0.235, 0.665, 0.03) — above the collar's top (y 0.614), on the shoulder seam.
   - **Summer — slim woven neck ribbon** at **y 0.585** (audit-pinned height): slim torus band + small knot, merged, **exactly 1 mesh**; straw-gold base `#E5C97B` hue-nudged toward the resident's coat yarn (≤ ~9°; anchor-source supersession below), lighter value than the winter collar. **Clearance constraint set (P2 finding 1, verified live):** the universal authored collar torus `TorusGeometry(0.195, 0.052)` @ y 0.562 exists on ALL rigs (characters.ts:513-516) and at y 0.585 its cross-section spans radial [0.148, 0.242]; the player's scarf torus (0.19/0.048 @ y 0.556) spans [0.142, 0.238]; rowan's neckerchief knot is a sphere r 0.032 at (0.036, 0.547, 0.246) (top ≈ y 0.579); jun's courier yoke band tops at y 0.566. The neck column (r 0.118–0.145) is snug INSIDE the collar, so the only free band at y 0.585 is OUTSIDE the collar — and the audit's knot-clearance callout only carries meaning in that shared radial zone, confirming the outside-the-collar architecture. **Reconstructed geometry: `TorusGeometry(0.28, 0.012, 8, 20)` @ y 0.585** — clears the collar (inner 0.268 > 0.242), the player scarf, jun's yoke, and rowan's knot (ring-to-knot-center distance 0.0493 > 0.012 + 0.032); all four separations pinned by bounds-check tests.
   - **Autumn — asymmetric left-shoulder side-drape** (as-built realization of R1's harvest scarf): shoulder wrap arc + draped side panel, merged, **exactly 1 mesh**; coat color deepened and warmed toward the rust range (short-path nudge ≤ ~9°), distinct from the winter steel-blue rule. Wrap arc `TorusGeometry(0.262, 0.026, 8, 20, arc 2.0)` seated at y 0.63 centered on the left shoulder (clears the collar's outer cross-section: inner 0.236 > 0.228 at the overlapping y band); drape panel (0.11 × 0.30 × 0.024) at (−0.25, 0.47, −0.12) rot z 0.14, hanging along the coat side (deliberate cloth-on-coat contact; gated visually).

**Anchor-source supersession (implementation-stage, evidence-locked):** R1 §7 words spring/summer identity as "from `accentColor` hue"; the audit's as-built one-liner ("tinted from the rig's own **coat** via computeSeasonalYarnTint") and the design's own identity test ("two residents with different **coat** colors build distinct accent material colors") both bind over it — the accent-anchored reading fails that test on the real cast (several residents share accent hues; output collapses), while coat-anchored tints satisfy it. Bases: spring `#E8A7B7` (blossom range, lightness lift), summer `#E5C97B` (straw-gold, lighter than the collar register), autumn = the coat itself toward rust. Range pins + the design's identity test pass on the live cast; sub-30° anchor separations legitimately round together at 8-bit resolution (documented in the test).
3. **Shared geometry architecture:** the three accent geometries are **lazy module-level singletons** (built once, reused by every rig); object-identity tests pin that two built rigs share the SAME geometry object per accent. Per-rig materials are **`cloneMaterialWithShaderState` clones** (never the shared palette cache) — one cloned `MeshStandardMaterial` per accent, `mapSet: 'wool'` + `clayWrap: true`, same construction as the winter collar.
4. **Exactly-one-visible seasonal selection** applied consistently to **the player, all ten residents, and the three interior occupants** (nook/bakery/copperwheel): `group.visible = (season === kind)` per accent; winter shows the winter collar only; accents hidden at build; idempotence and the full 4×4 season-transition matrix pinned.
5. **No new shaders, no post-processing, no runtime asset generation** — `MeshStandardMaterial` on the existing wool/mapSet pipeline only.
6. **Draw-call budget ≤ +12 village-wide in any season** (R1, corrected from +11 by the design review finding 3); audit-measured as-built delta: +9 spring/summer/autumn, **+0 winter** (winter must remain exactly +0 draws and +0 shader programs).
7. **No schema, no sanitizer, no fingerprint, no gameplay, no animation-driver, no hat changes** — scene-only, zero persisted state, zero RNG, zero `Date.now()`.

**As-built supersessions recorded (evidence-ranked):** R1's silhouettes (chest sprig / shoulders-back scarf) were realized in the audited build as left-shoulder boutonniere / asymmetric left-shoulder side-drape — the audit's verified descriptions bind. R1 §7's two-tone sprig ("leaf green shared") yields to the audit's material pin ("one cloned MeshStandardMaterial per accent… per-rig materials are clones, never the shared palette cache") → single-tinted-material accents. Audit §3 prose says "six renamed call sites"; the live file has **five** character-applier call sites (player + 3 occupants + resident loop) plus the bench-cushion visibility loop in the same edge-triggered block — Table 3/F3's "five" is the correct count (prose miscount).

## 2. Architecture (as audited: five hunks in characters.ts)

**Hunk bookkeeping (P2 finding 4):** the audit's five characters.ts hunks are addressed by FOUR logical sections here (the applier rename and the accents block may be separate hunks in the diff; the +190/−5 shape is a comparison point, not a byte target).

**Hunk 1 — applier rename + accents block.** `applyCharacterWinterTint` → `applyCharacterSeasonalWardrobe(rig, season)`. The write-set is **TOTAL and pure per call** (P2 finding 2) — every call writes, regardless of season:
- knit loop unchanged: `rig.knitMaterials[i].color.set(winter ? computeWinterKnitTint(base) : base)` (winter byte-identical; accent materials are NOT members of `knitMaterials`/`knitBaseColors`, so this loop's write-set is untouched);
- collar: `rig.winterKnitCollar.visible = (season === 'winter')` (unchanged);
- accents: for each of spring/summer/autumn — `group.visible = (season === kind)` AND `material.color.set((season === kind) ? computeSeasonalYarnTint(base, season, anchor?) : base)` — hidden accents are restored to base on EVERY call, so rig state is a pure function of (rig, season), never of transition history;
- no `new` allocation anywhere on the applied path; doc comment per C2: "no scene-graph/material allocation; edge-triggered" (not "zero allocations" — F1).

**Hunk 2 — tint function + rules.**
```
SEASONAL_YARN_RULES: Record<SeasonType, {anchorHue: number; blend: number; sMul: number; lMul: number; lClamp: number}>
  winter: { anchorHue: 230/360, blend: 0.06, sMul: 0.86, lMul: 0.84, lClamp: 1 }   // equals computeWinterKnitTint constants (pinned)
  spring: { anchorHue: 335/360, blend: 0.05, sMul: 0.95, lMul: 1.12, lClamp: 0.82 } // blossom range + lightness lift
  summer: { anchorHue: null (from accent), blend: 0.05, sMul: 0.90, lMul: 1.08, lClamp: 0.78 } // lighter than collar
  autumn: { anchorHue: 28/360,  blend: 0.06, sMul: 0.92, lMul: 0.88, lClamp: 1 }   // rust range, deepened
computeSeasonalYarnTint(hex, season, anchorHex?):
  - unknown season key → return hex unchanged (C3 fallback; no throw) + pin test
  - short-path hue blend of hex toward (anchorHex hue if rule.anchorFromAccent && anchorHex, else rule.anchorHue) at rule.blend
  - saturation × sMul, lightness × lMul clamped to lClamp; pure + deterministic
  - material construction constants (recorded per P2 finding 5): every accent material = `cloneMaterialWithShaderState(palette.standard(base, 0.86, 0.01, { mapSet: 'wool', clayWrap: true }))` — exactly the winter collar's construction (characters.ts:319-323)
```
Winter-rule parity test: applying `SEASONAL_YARN_RULES.winter` via the generic path equals `computeWinterKnitTint(hex)` for a hex corpus.

**Hunk 3 — three geometry builders + `buildSeasonalAccent(kind, palette, appearance)` dispatcher.** Lazy module-level singletons (`let springGeo: BufferGeometry | null = null` … build-once; the `sharedRingGeo`/`sharedQuestPipGeo` precedent, characters.ts:40-67); each accent = exactly **one safeMerged mesh + one cloned material** (P2 finding 6 — the audit's tighter pin, not R1's ≤2); groups named `seasonal_accent_spring|summer|autumn`; `visible = false` at build; parented to `torsoPivot` (P2 finding 9 parenting pin); `group.userData = { kind, base, anchor?, mat }` where base = accentColor (spring), `#E5C97B` (summer), coatColor (autumn), anchor = accentColor (summer only), mat = the accent's cloned material (the applier's handle; no child-mesh traversal convention).

**Hunk 4 — rig wiring.** Assembly builds the three accents via `buildSeasonalAccent`, adds them to `torsoPivot`, exposes `seasonalAccents: { spring, summer, autumn }` on the rig. Player + all residents + all interior occupants flow through the single `buildStorybookCharacter` assembly, so coverage is structural.

**Hunk 5 — models.ts (+11).** Optional field beside `winterKnitCollar` (the eyeBindings optional-field precedent), documented:
```
seasonalAccents?: { spring: THREE.Group; summer: THREE.Group; autumn: THREE.Group };
```

**Canvas wiring (C4 re-evaluated, minimal).** The edge-triggered `lastKnitSeason` block keeps its shape and trigger; the five character-applier calls are extracted into an exported pure helper in characters.ts — `applySeasonalWardrobeEdge(season, { player, nookOccupant, bakeryOccupant, copperwheelOccupant, residents })` — which the canvas calls once. The helper is **guard-free and pure** (the `lastKnitSeason` guard stays in the canvas; documented so a future refactor cannot migrate the edge trigger into the builder) and **skips falsy rigs before calling the applier** (the applier keeps its own knit guard; stub rigs without `knitMaterials`/`seasonalAccents` must no-throw — pinned). Bench-cushion visibility stays in the canvas block (unchanged). This is exactly the audit's sanctioned C4 option ("export the occupant-rig list or extract the block") and makes the wiring unit-testable without architectural change: a test builds dummy/stub rigs, calls the helper, and pins that every rig family receives the applier. The canvas delta therefore intentionally deviates from the as-built +21 (P2 finding 7); browser evidence remains the visual gate. **F4 acknowledgment (P2 finding 10):** audit finding F4 (upstream sit-toast precedence) is upstream-owned, out of WP-B scope, and carries no WP-B action — recorded here so the audit trail closes.

**Tests — NEW `src/scene/seasonalWardrobe.test.ts`** (target structure per audit: ~13 test blocks / ~31 assertions; actual counts reported honestly):
1. rules.winter parity with `computeWinterKnitTint` (hex corpus);
2–4. per-season tint: visible-distinct (>14 hex distance), range pins (blossom/straw/rust), determinism;
5. identity preservation: distinct bases → distinct tints in every season;
6. C3 fallback: unknown season key returns input, no throw;
7–9. rig assembly: three accents exist on player + resident sample across all 5 hatStyles; hidden at build; named; **exactly 1 mesh + 1 material per accent**; materials are clones not palette-cache entries;
10. geometry sharing: two rigs share the same geometry object per accent; parenting: each accent group's parent is `rig.torsoPivot`;
11. applier matrix: 4 seasons × (collar, spring, summer, autumn) visibility + knit authoring restoration + winter tint exactness + **hidden-accent material color == base after every transition** (P2 finding 2);
12. idempotence (double-apply same season) + full transition matrix winter→spring→summer→autumn→winter with the same hidden-color assertion;
13. `applySeasonalWardrobeEdge` wiring pin (C4): every rig family receives the applier; residents tolerate undefined holes; stub rigs no-throw;
14. summer ribbon bounds-separation (P2 findings 1/9): ribbon bounding shell vs universal collar cross-section, player scarf, rowan knot, jun yoke — numeric margins recorded.
Distinctness (P2 finding 6 reword): distinct rigs (coat/accent identity) → distinct accent tints per season, **including summer via the anchor-from-accent path** (its base `#E5C97B` is shared; identity arrives through the anchor).
`winterKnits.test.ts`: import rename only, every pin unchanged. `characterVisualQuality.test.ts`: the audit records a rename-only touch whose content is not recoverable; the live file has no applier/collar-name reference, so the resolution is **no-op for this file, recorded as an explicit reconciliation note** (P2 finding 3) — and Phase 4 re-verifies its rig-level budgets (`meshes ≤ 48` / `visible ≤ 43` at :89-90) still hold for all 14 rigs with the +3 hidden accent meshes; the bounds bump only with justification.

## 3. Acceptance criteria (reconstructed: R1 W1–W8 + mission Phase 4 matrix)

W1 four-season wardrobe signal; W2 identity-preserving deterministic tints; W3 structural coverage (player + 10 residents + 3 occupants); W4 exact transitions + byte-identical winter; W5 ≤ +12 draw calls any season, winter exactly +0/+0, **exactly 1 mesh + 1 cloned material per accent**, shared geometry, no scene-graph/material allocation on the applied path; W6 no shader changes + 390×844 visual verification; W7 zero persisted-state impact + full battery green; W8 visual quality gate (silhouette, material quality, color harmony, readability, seasonal distinction, winter-kit coherence; real-game captures at 1440×900 + 390×844 incl. transition evidence and cast-coverage frames vs the preserved `before/` baseline; **closeup set includes the PLAYER and rowan** per P2 finding 1). Perf rows reuse the `audit_perf_prewpb.sh` BEFORE/AFTER + battery protocols verbatim for comparability with the audited numbers (P2 finding 11).

**Non-goals (unchanged from R1 §4.5):** no schema/simulation/dialogue changes; no per-resident bespoke meshes; no hat replacement/stacking; no weather coupling; no new draw calls beyond the visible accent; no runtime asset generation; no schedule/behavior changes.

## 4. Open risks carried into Phase 2 (to be challenged)

(a) exact rule constants for spring/summer/autumn are authored under R1 §7's implementation-stage authority — bounded by the documented ranges, pinned by tests; (b) summer ribbon clearance is now constraint-solved against the verified neck-zone set (collar/scarf/knot/yoke) with numeric bounds pins, not just closeup eyeballing; (c) one-material-per-accent vs R1 §7's two-tone sprig (resolved toward the audit's pin — recorded above); (d) canvas helper extraction must not change edge-trigger semantics or bench-cushion behavior; (e) draw-call delta must reproduce ≤ +12 (target the audited +9) and winter +0/+0 on SwiftShader, measured with the audit's own protocol.
