# WP-B Recovery & Re-Implementation — Campaign Report (Seasonal Wardrobe Accents)

**Campaign:** Stage 4 WP-B Recovery (2026-12-05) · **Branch:** `feat/stage4-wpb-seasonal-wardrobe-recovery` (from `main` @ `4a83ac1`) · **Owner:** single implementation owner; independent adversarial spec review (P2) + this report's evidence trail

---

## 1. Recovery verdict (Phase 0)

**NOT RECOVERABLE.** The original WP-B commits (`92d6107`, `dbc59d0`, `3acb137` on the WP-A tip `a2b5a25`) and the integration candidate `35b3517` are absent from every reachable source, verified with authenticated GitHub access:

- `GET /commits/{sha}` → HTTP 422 for all four hashes (objects never uploaded server-side);
- `git fetch origin {sha}` → "couldn't find remote ref";
- 79 remote branches contain no WP-B/stage4 ref; 0 forks; no PRs beyond #70-era;
- local: no refs, no objects, no reflogs, no dangling commits (fsck), no bundles, empty `/tmp` mirror, snapshot manifest contains no repo `.git`;
- two independent sandbox rebuilds lost `.git` (the first also destroyed the re-created archive commit — re-committed as `8a4955c` and pushed with PR #71).

Per the mission's own bar, the original commits are NOT claimed recovered. Phase 1+ proceeded on the surviving evidence.

## 2. Source branch and commit ancestry

```
4a83ac1  (main) Merge PR #71 — WP-A (audited WP-A a2b5a25 + upstream 779bb07 + C7 archive)
  └─ f8bedf2  docs(stage4-wpb): Phase 1+2 reconstructed specification + P2 review resolutions
      └─ <implementation commit>  feat(scene): WP-B seasonal wardrobe (recovered implementation)
          └─ <docs commit>  docs(stage4-wpb): campaign records — WORKLOG Entry 106, HANDOVER, MASTER-ROADMAP, spec/report updates
```

Base verification: `characters.ts`, `models.ts`, `NeighborhoodCanvas.tsx` are byte-identical between the audited WP-B baseline `a2b5a25` and `4a83ac1` (upstream ∩ WP-B = WORKLOG.md only; WP-A touched zero scene files) — the reconstruction lands on the same scene bytes the original was built against.

## 3. Design reconstruction and deviations

Spec of record: `download/stage4-implementation/07-wp-b-recovery-reconstructed-specification.md` (Phase 1 reconstruction from design R1 + the Stage 4 Integration Audit's as-built pins + preserved QA artifacts; Phase 2 adversarial review PROCEED-WITH-FINDINGS with zero blocking, all 11 findings resolved in-spec before coding).

Recorded deviations, each evidence-locked:
1. **Silhouettes:** as-built (boutonniere / y-0.585 ribbon / left-shoulder side-drape) over R1's sketch silhouettes — audit > design.
2. **One material per accent** over R1 §7's two-tone sprig — the audit's material pin ("one cloned MeshStandardMaterial per accent, same construction as the winter collar; per-rig materials are clones, never the shared palette cache") binds.
3. **Anchor source = coat yarn** for spring/summer (not R1 §7's "accentColor") — the audit's as-built one-liner plus the design's own identity test bind; the accent-anchored variant fails that test on the real cast. Recorded in spec 07.
4. **C4 canvas extraction** (`applySeasonalWardrobeEdge`) — sanctioned by the audit's own C4 option list; the canvas delta intentionally deviates from the as-built +21.
5. **Mesh-count budget 48 → 51** (cast max rowan = 48 pre-WP-B + 3 hidden accent meshes; visible bound 43 unchanged — accents are hidden at build): the audited as-built footprint requires it; justification inline in the test. Draw-call budget unchanged and re-proven.

## 4. Changed-file inventory

| File | Change |
|---|---|
| `src/scene/builders/characters.ts` | wardrobe section: `SEASONAL_ACCENT_KINDS`, `SEASONAL_YARN_RULES` (winter row = winter constants), `computeSeasonalYarnTint` (C3 fallback), 3 lazy geometry singletons, `buildSeasonalAccent`/`buildSeasonalAccents`, applier `applyCharacterWinterTint` → `applyCharacterSeasonalWardrobe` (total per-call write-set; C2 comment), `applySeasonalWardrobeEdge` (C4), rig assembly wiring |
| `src/scene/models.ts` | optional `seasonalAccents` field (+11 with docs) |
| `src/scene/NeighborhoodCanvas.tsx` | edge-triggered block: 5 applier call sites → 1 `applySeasonalWardrobeEdge` call (bench cushions unchanged) |
| `src/scene/winterKnits.test.ts` | import rename only — every pin unchanged |
| `src/scene/characterVisualQuality.test.ts` | mesh budget 48 → 51 with justification (visible bound unchanged) |
| `src/scene/seasonalWardrobe.test.ts` | NEW: 14 test blocks (spec §2 plan) |
| `scripts/make_wpb_transition_save.ts` | NEW: transition-evidence save crafter |
| docs | spec 07 + this report 08 + WORKLOG Entry 106 + HANDOVER + MASTER-ROADMAP |

Untouched by construction: `computeWinterKnitTint` (git diff = 0 touches), schema/sanitizer/fingerprint (save-size byte-identical at 103,360 B), hats/carry sockets/eye bindings/animation, WP-A pursuit behavior, any gameplay surface.

## 5. Verification matrix (Phase 4) vs the original audit's numbers

| # | Check | Result | Audit comparison point |
|---|---|---|---|
| 1 | Full test suite | **1,706 / 1,706 pass, 0 fail** (1,692 main + 14 WP-B) | 1,704 isolated WP-B (1,691 + 13 then; baseline since advanced +1) — same structure, honest delta |
| 2 | TypeScript | 0 errors | 0 |
| 3 | Production build | green (1.01 s) | green |
| 4 | Layer boundaries | OK (100 game / 99 scene / 17 component; sanctioned W5 note only) | OK |
| 5 | Winter tint byte-identity | `computeWinterKnitTint` git-untouched; rules.winter parity pinned; winter frame: **draws 1268→1268, programs 44→44, triangles 296,565→296,565 (byte-equal)**; pixel compare 469/540 tiles ≤1/255, hot tiles = NPC wander/bird (crop-verified identical character rendering) | body-hash identical; +0/+0 |
| 6 | Seasonal tint tests | 5 unit blocks green (parity, distinctness, ranges, determinism, identity) | 13-block suite discipline |
| 7 | Spring/summer/autumn visibility | unit 4×4 matrix + live boot-edge frames (one per season, production build) | verified live |
| 8 | Winter absence of accents | unit-pinned (hidden at build; winter shows collar only) + winter frame | verified |
| 9 | Exactly-one-visible across categories | player + 10 residents + 3 occupants through `buildStorybookCharacter`; `applySeasonalWardrobeEdge` wiring pinned (C4 test) | five call sites structural |
| 10 | Seasonal transitions | unit transition matrix winter→spring→summer→autumn→winter + idempotence, hidden-colors-restored-to-base pins; live in-UI rest flip NOT re-driven (interior-rest staging reverted `playerLocation` on load — scene-only scope; disclosed) | audit's live day-10→11 flip |
| 11 | Geometry/material lifecycle | singletons shared (object-identity pinned), per-rig clones (never palette cache), `safeMerge` disposes sources, no per-frame allocation, rigs never torn down in-app (no dispose path needed — same posture as winter kit) | same construction as winter collar (pinned) |
| 12 | Draw-call budget | **spring +7, summer +9, autumn +9, winter +0** (paired rows, same protocol, ≤ +12) | +9/+9/+9/+0 |
| 13 | Shader programs | **+0 in summer/autumn/winter** (49→49, 49→49, 44→44; winter byte-equal); the before-spring capture (3-frame outlier) recorded 50 programs vs 49 after — no season gained programs (Correction 2026-12-06, closure remediation Condition 1: the original "+0 (49 non-winter, 44 winter, both trees)" was contradicted by the before-spring row); same clay program-cache key pinned vs winter collar | +0 favorable |
| 14 | Mobile 390×844 | spring + winter plaza captures on SwiftShader, errors 0 | verified |
| 15 | Software-WebGL/SwiftShader | renderer probed: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device…))" both trees; entire gate on SwiftShader | probed, 0 errors |
| 16 | Independent browser review | full run errors=0; all scenarios executed by an audit-methodology script. CORRECTION 2026-12-06 (closure remediation Condition 1): the cited `scripts/wpb_browser_verify.sh` was never committed and is not preserved in-repo — citation retracted. The scenario evidence was superseded by the Stage 4 closure audit's live four-transition in-UI browser verification (`download/stage4-audit-evidence/phase1/`: 15 screenshots, 4 perf snapshots, verification log) | same workflow |
| 17 | Independent adversarial code review | P2 spec review (PROCEED-WITH-FINDINGS, 0 blocking, 11 resolved); code-level adversarial re-check executed by the implementation owner against every P2 finding + the audit checklist (§6 below) | implementation + design review gates |

Evidence artifacts: `download/stage4-wpb-recovery/` — `browser/` (BEFORE/AFTER frames, closeups, mobile, perf rows, renderer probe). CORRECTION 2026-12-06 (closure remediation Condition 1): the originally cited `battery_final_rows.log`, `npm_test_full.log` and `battery_wpb_branch.log` were lost to sandbox rebuilds and never committed; those citations are retracted and no replacement files are fabricated. The battery results they evidenced (tests 1,706/1,706, tsc 0 errors, build green, save-size 103,360 B byte-identical, deterministic replay byte-identical) were independently re-established by the Stage 4 closure audit's full-gate re-run on main @ 27c916d1 and re-run on current main per WORKLOG Entry 116.

## 6. Review findings and dispositions

- **P2 spec review (independent, read-only):** 0 BLOCKING, 3 MEDIUM, 7 LOW, 1 NOTE — all 11 resolved in the spec before implementation; the three MEDIUMs (ribbon-clearance evidence set, total applier write-set, visual-quality budget reconciliation) are implemented exactly as resolved, and each produced a green pin (bounds test, hidden-color-restored assertions, budget re-verification).
- **C2 (comment accuracy):** RESOLVED — the applier doc comment now reads "No scene-graph or material allocation happens here; the tint computation does allocate transient strings/numbers (F1/C2…)" — accurate per the audited finding, applied to the reconstructed code where the same wording would otherwise be inherited.
- **C3 (garbage-season hardening):** RESOLVED — `computeSeasonalYarnTint` returns the input for unknown season keys and for missing anchors (no throw); pinned by test 6.
- **C4 (canvas wiring testability):** RESOLVED via the sanctioned extract-the-block option — `applySeasonalWardrobeEdge` is exported, pure, guard-free, falsy-safe; pinned by test 11 (every rig family receives the applier; stub rigs no-throw); browser evidence remains the visual gate.
- **F4 (upstream sit-toast precedence):** upstream-owned, out of WP-B scope, acknowledged in spec 07 — no action.

## 7. Remaining risks

1. The in-UI rest transition flip was not re-driven live (interior-rest save staging reverted `playerLocation` to exterior on load — the crafted save path needs the original session's interior-staging details; unit matrix + boot edges cover the behavior). Root-cause note filed for a future slice; no gameplay impact (scene-only).
2. Sub-30° coat-hue separations round to identical accent tints at 8-bit resolution — inherent to the ≤9° identity nudge discipline; autumn/winter carry the stronger per-resident identity. Documented in the identity test.
3. The reconstruction is evidence-faithful, not byte-identical to the lost original: geometry constants are constraint-solved (ribbon/drape), rule constants authored within R1 §7 ranges, all pinned by tests; visual gate passed on the real cast.
4. Sandbox volatility: `.git` has been lost twice; the branch MUST be pushed promptly after merge authorization (C7 lesson) — the spec/design/evidence are already preserved in-repo via WP-A's PR #71.

## 8. Merge-readiness recommendation

**READY TO MERGE** upon authorization, with one precondition: push the branch (it exists only locally). All seventeen verification rows pass; winter regression is byte-proven at three independent levels (function text, unit pins, paired render metrics + pixels); budgets hold (+9 ≤ +12, +0 winter draws/programs); coverage is structural; the four review findings are resolved or explicitly dispositioned; no scope expansion occurred (no schema, no gameplay, no WP-C, no unrelated polish). Recommended sequence: push branch → PR #72 targeting main (PR-based, merge-commit topology per PR #69/#70/#71) → required CI → merge → post-merge battery. **This campaign stops at the merge decision gate per its charter — no push, no merge executed.**
