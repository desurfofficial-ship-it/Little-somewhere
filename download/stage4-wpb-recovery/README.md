# Stage 4 WP-B Recovery — Verification Evidence Pack

Evidence for the WP-B (Seasonal Wardrobe Accents) recovery campaign, referenced by
`WORKLOG.md` Entry 106 and `download/stage4-implementation/08-wp-b-recovery-implementation-report.md` §5.
Preserved in-repo per the C7 lesson (sandbox rebuilds lost local data twice; evidence must ride with the branch).

Branch of record: `feat/stage4-wpb-seasonal-wardrobe-recovery`
(base `4a83ac1` = main after WP-A PR #71; implementation `cd279d6`; merged via PR #72, merge commit `16605ed`).

## Contents

- `browser/before_*.png` / `browser/after_*.png` — paired production-build plaza frames per season
  (spring5 / summer15 / autumn25 / winter35 day-ticks), same camera and save fixture, BEFORE = base `4a83ac1`,
  AFTER = WP-B implementation. `*_hotcrop.png` — pixel-diff hot tiles crop-verified as NPC wander/bird
  animation (winter pixel compare: 469/540 tiles ≤ 1/255; character rendering identical).
- `browser/after_*_closeup.png` — character closeups: spring boutonniere / summer straw ribbon (audit-pinned
  y 0.585, wrapped outside the collar band) / autumn rust side-drape / winter heather + collar (untouched).
- `browser/w8_{season}_clara.png` — same-resident (clara) four-season comparison: mutually distinct accents,
  identity preserved, no clipping or hat interference.
- `browser/mobile_{spring,winter}_plaza.png` — mobile 390×844 gate (SwiftShader probed, console errors = 0).
- `browser/perf_rows_before.txt` / `browser/perf_rows_after.txt` — paired render-stats rows (same protocol as
  `audit_perf_prewpb.sh`): winter draws 1268→1268, programs 44→44, triangles 296,565→296,565 (byte-equal);
  draw calls spring +7 / summer +9 / autumn +9 / winter +0 (budget ≤ +12). Shader programs: +0 in
  summer/autumn/winter (49→49, 49→49, 44→44; winter byte-equal); the before-spring capture (a 3-frame
  outlier) recorded 50 programs vs 49 after — no season gained programs, direction favorable.
  (Correction 2026-12-06, Stage 4 closure remediation Condition 1: the earlier "+0 shader programs
  (49 non-winter / 44 winter, both trees)" wording was contradicted by the before-spring row —
  programs 50, frames 3.)
- `browser/renderer_probe.txt` — renderer/program inventory probe output for both trees.
- ~~`battery_final_rows.log`, `battery_wpb_branch.log`, `npm_test_full.log`~~ — RETRACTED CITATION
  (correction 2026-12-06, Stage 4 closure remediation Condition 1): these three files were lost to the
  sandbox rebuilds recorded in WORKLOG Entry 103 and were never committed, so they are absent from the
  repository and unrecoverable. The battery claims they evidenced (tests 1,706/1,706; tsc 0 errors; build
  green; save-size 103,360 B byte-identical; deterministic replay byte-identical) were independently
  re-established by the Stage 4 post-merge closure audit's full-gate re-run on main @ 27c916d1, and were
  re-run again on current main by the remediation itself — fresh numbers recorded in WORKLOG Entry 116.
  No replacement files are fabricated.

## Disclosure

The live in-UI interior-rest transition was not re-driven (crafted interior-rest save had `playerLocation`
reverted on load — original session's interior-staging details did not survive). Transition evidence is carried
by the unit 4×4 transition matrix + idempotence pins + four live boot-edge applications (see report 08 §5).
