# Stage 4 Integration Audit — C7 preservation archive (2026-12-05, re-created)

Archive of the disk-only Stage 4 artifacts, committed per Stage 4 Integration Audit
correction **C7** ("commit or archive the campaign artifacts that live only on disk")
during the authorised WP-A + WP-B integration mission.

**Re-creation note:** the first archive commit (756b70d, 2026-12-05) was itself lost
to a second sandbox rebuild before it could be pushed; this commit restores the same
manifest. The integration-session evidence of that first archive (battery + browser
QA logs for the then-merge-candidate `b41d87e`) survives on the persistent
`download/stage4-integration-session/` tree outside the repository.

## What is archived here (in-repo)

| Artifact | Path | Note |
| --- | --- | --- |
| Integration audit report (PDF) | `download/stage4-integration-audit/Stage4-Integration-Audit-Report.pdf` | The Stage 4 Integration Audit of record (2026-12-04). The .docx twin remains disk-only. |
| Paired perf rows, integration tree | `download/stage4-integration-audit/perf-rows/perf_rows_integration_35b3517_vs_ac632a8.txt` | Table 4-2 source (35b3517 vs ac632a8, desktop SwiftShader). |
| WP-B campaign perf rows | `download/stage4-integration-audit/perf-rows/perf_rows_wpb_campaign.txt`, `perf_rows_wpb_fresh_baseline.txt` | Campaign self-measurement rows (pre-upstream tree). |
| Audit QA batteries | `scripts/audit/audit_battery_{wpa,wpb,int}.sh`, `audit_browser_integration.sh`, `audit_perf_prewpb.sh` | Session tooling of record for the audit's verification matrix. Paths point at the audit session's `/tmp/wt-*` worktrees; they document methodology, they are not CI. |
| Audit report generator | `scripts/audit/audit_report_generate.js`, `audit_report_lib.js` | Reproduces the audit report document from the recorded findings. |

## Campaign records archived (disk-only before this commit)

- `download/stage4-implementation/01-live-baseline-and-stage3-reconciliation.md`
- `download/stage4-implementation/02-wp-a-investigation-design-and-schema-proposal.md` (WP-A spec of record, revision R1)
- `download/stage4-implementation/03-wp-a-independent-design-review.md`
- `download/stage4-implementation/04-player-garden-separate-design-proposal.md` (WP-C-scope proposal — recorded, NOT authorised for implementation)
- `download/stage4-implementation/06-wp-b-investigation-and-design-proposal.md` (WP-B spec of record)
- `download/stage4-investigation/01-stage4-investigation-and-implementation-plan.md`

## WP-A browser evidence

- `download/asset-qa/stage4-wpa/01..06_*.png` — the six WP-A browser-QA captures
  (People-card pursuit lines, echo fire/retire, chronicle milestone, mobile).

## Deliberately NOT archived in-repo (preserved on disk instead)

- `download/asset-qa/stage4-wpb/` (before/after frames, 35 MB) and
  `download/asset-qa/stage4-integration/` (browser captures, 9 MB, minus the perf
  rows archived above). These are WP-B visuals; WP-B is not part of this merge
  (see the branch-status disclosure below), and embedding 44 MB of WP-B frames in
  the WP-A integration PR would misattribute the diff. They live under the
  sandbox-preserved `download/` tree; a future WP-B campaign must commit them
  with WP-B itself.

## Branch-status disclosure (actual live state at archive time, 2026-12-05)

- `origin/main` = `779bb07` — matches the audit's integration base exactly.
- `feat/stage4-wpa-resident-pursuits` = `a2b5a25` — matches the audit's WP-A tip
  exactly (5 commits on `d9d6ff4`; 33 files, +3,602/−45). Intact; pushed in the
  integration session that re-created this archive.
- `feat/stage4-wpb-seasonal-wardrobe` (`92d6107`, `dbc59d0`, `3acb137`) —
  **lost with the sandbox rebuild** and verified unrecoverable (authenticated
  GitHub commits-API 422 for all four hashes incl. candidate `35b3517`; no
  branches, forks, bundles, reflogs, or dangling objects anywhere). The audit's
  WP-B conclusions stand as records; the branch must be re-implemented under the
  authorised WP-B recovery campaign using `06-wp-b-investigation-and-design-proposal.md`
  (revision R1), the audit report §3 checklist, and the preserved WP-B QA
  artifacts listed above as the evidence baseline.
