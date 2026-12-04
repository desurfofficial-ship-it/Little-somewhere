// Stage 4 Integration Audit Report — content + assembly
const {
  Document, Packer, Paragraph, TextRun, PageBreak, Footer, PageNumber, NumberFormat, SectionType,
  AlignmentType, TableOfContents, P, buildCoverR1, h1, h2, body, r, note, tableTitle, mkTable, figure, EN,
} = require("./audit_report_lib.js");
const fs = require("fs");

const FIG = "/tmp/report_figs";

// =========================== FRONT MATTER =================================
const execSummary = [
  // Front-matter title: NOT a HeadingLevel (front matter is excluded from the
  // TOC by convention; a Heading here also double-enters the placeholder pass).
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 240, after: 200, line: 312 },
    children: [new TextRun({ text: "Executive Summary", bold: true, size: 32, color: P.primary, font: EN })],
  }),
  body([r("This report independently verifies the two completed Stage 4 work packages of "), r("desurfofficial-ship-it/Little-somewhere", { i: true }), r(" — WP-A (Year 2+ resident pursuit chapters, WorldState v15) and WP-B (seasonal wardrobe accents) — and establishes a safe integration path into main. Nothing was assumed merge-ready from prior green reports: every claim was re-derived from the actual Git objects and the actual committed code, and the full verification battery was re-executed live in this audit session.")]),
  body([r("Integration order is ", { }), r("determined, not guessed", { bold: true }), r(": WP-B is a direct descendant of WP-A (merge base = WP-A tip a2b5a25), so WP-A merges first and WP-B follows. Both branches share the campaign baseline d9d6ff4 with origin/main, but origin/main moved forward by one large upstream commit, 779bb07 (interior-space enlargement), after the campaign started. A trial integration tree (35b3517 = 779bb07 + WP-A + WP-B) was assembled in a throwaway worktree: the only conflict was a single append-append block in WORKLOG.md; zero source conflicts.")]),
  body([r("The full battery passed on all three trees — WP-A isolated (1,691/1,691 tests), WP-B (1,704/1,704), and the integration candidate (1,705/1,705) — with TypeScript, production build, layer boundaries, and the save-size gate green everywhere. The single longrun-stress violation (B_twin_continuity reload divergence) was re-produced identically at the pre-campaign baseline d9d6ff4 and is therefore adjudicated pre-existing, not a regression of either package. Runtime performance isolation on the integration tree proved WP-B adds zero shader programs, exactly zero draw calls in winter, and +9 draw calls in each other season — inside the approved R1 budget of +12.")]),
  body([r("The independent bounded read-only adversarial review returned "), r("INTEGRATE-WITH-FINDINGS", { bold: true }), r(": zero blocking findings, three LOW and one NOTE, none requiring change before integration. Both packages are production-ready. The audit stops at the merge decision gate (Section 7): nothing has been pushed, merged, or opened as a PR.")]),
];

const tocBlock = [
  new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 480, after: 360 },
    children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: EN })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({ text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
      italics: true, size: 18, color: "888888", font: EN })],
  }),
  // No trailing PageBreak here: Section 3 uses SectionType.NEXT_PAGE, so a
  // PageBreak would double-break into a blank page (postcheck rule).
];

// =========================== SECTION 1 ====================================
const s1 = [
  h1("1. Git Ancestry and Branch Relationship Report"),
  body("Live remote state was established by an anonymous fetch from origin (public repository). The audit found origin/main has moved since the campaign baseline: one new commit, 779bb07, was pushed upstream on the audit date itself and is already deployed to gh-pages with a CI build tag. All audit conclusions below account for that upstream delta."),
  tableTitle("Table 1-1. Live refs and exact hashes"),
  mkTable(
    ["Ref", "Hash", "Meaning"],
    [
      ["origin/main", "779bb07", "Upstream head; \"feat(game): enlarge interior spaces\", 39 files, committed 2026-12-04 13:20 UTC, tagged build-779bb07051d5"],
      ["feat/stage4-wpa-resident-pursuits", "a2b5a25", "WP-A head (5 commits on d9d6ff4) — local only, not pushed"],
      ["feat/stage4-wpb-seasonal-wardrobe", "3acb137", "WP-B head (3 commits on WP-A tip) — local only, not pushed"],
      ["local main", "2c83f26", "Stale mirror of main, 28+ commits behind origin/main; not an integration target"],
      ["d9d6ff4 (baseline)", "d9d6ff4", "Merge of PR #70 (Stage 3) — the campaign baseline; parent of 779bb07"],
    ],
    [30, 14, 56]
  ),
  body([r("Ancestry facts, each verified with merge-base commands: (1) ", {}), r("merge-base(WP-B, WP-A) = a2b5a25 = the WP-A tip, and WP-A has zero commits not contained in WP-B — WP-B strictly contains WP-A", { bold: true }), r(". (2) merge-base(WP-A, origin/main) = merge-base(WP-B, origin/main) = d9d6ff4, so both branches are siblings forked from the campaign baseline. (3) 779bb07's parent is d9d6ff4 (linear upstream advance). (4) Both WP chains contain zero merge commits (rev-list --merges is empty) — no missing or duplicated commits, no interleaved history. (5) The correct integration order follows mechanically: WP-A first, then WP-B; merging WP-B alone would also carry WP-A, but the campaign protocol merges packages individually so each can be rejected independently.")]),
  body("File-level overlap between the upstream delta and the WP diffs was computed exactly: upstream touches 39 files; overlap with WP-A is WORKLOG.md plus src/game/actions.ts; overlap with WP-B is WORKLOG.md only. The actions.ts overlap is benign — upstream's only change there re-orders the Overhaul G-3 distance guard inside togglePlayerSitAction, a different function from WP-A's witness hooks — and an in-memory trial merge confirmed actions.ts auto-merges cleanly."),
  h2("1.1 Upstream commit 779bb07 in detail"),
  body([r("The upstream commit rebuilds three interior game modules and their scene builders, enlarges six buildings, relocates the sit-action distance guard, and minifies package.json (same dependency versions; note it also drops the packageManager field — an upstream artifact, recorded in Section 6). Its own WORKLOG entries are numbered 093 and 094, which ", {}), r("duplicate entry numbers that already exist", { bold: true }), r(" in the file (the original 093/094 from 2026-12-02) — a documentation-integrity defect introduced upstream, not by this campaign. Upstream also honestly discloses inside those entries that live browser evidence was unrun in their environment. None of this blocks integration, but the WORKLOG conflict resolution at merge time must also repair the numbering (Section 6, correction C1).")]),
  h2("1.2 Working tree and artifact preservation"),
  body([r("The main worktree is clean except one untracked directory, "), r("download/stage4-implementation/", { i: true }), r(" (the seven campaign design/review reports 01–08, which live only on disk). The WP-A evidence (6 screenshots), WP-B evidence (4 baseline closeups, 21 post-implementation captures, perf rows) also live only on disk under download/asset-qa/, while the QA scripts that produce them (make_wpa_qa_save.ts, qa_wpa_evidence.sh, qa_wpb_evidence*.sh) are committed in the branches. ", {}), r("Neither WP branch is pushed to origin — both exist only in this sandbox", { bold: true }), r(", which is the single largest preservation risk around the campaign and drives corrections C7 (push and archive before any further work).")]),
];

// =========================== SECTION 2 ====================================
const s2 = [
  h1("2. WP-A Independent Integration Audit"),
  body("The complete WP-A diff (d9d6ff4..a2b5a25, 33 files, +3,602/−45) was reviewed against its intended parent, area by area, reading the committed code rather than the campaign reports. Table 2-1 summarizes each mission checklist item and the evidence found in the commit itself."),
  tableTitle("Table 2-1. WP-A audit checklist — all items verified in committed code"),
  mkTable(
    ["Checklist item", "Verified evidence"],
    [
      ["Schema v15", "types.ts adds ResidentPursuitState {stage, stageStartedDay, beatWitnessedDay?} + required WorldState.residentPursuits; CURRENT_SCHEMA_VERSION = 15"],
      ["v14 to v15 migration", "migrateV14ToV15: additive, preserve-if-present, backfill all ten residents at stage 0 with stageStartedDay = max(1, saveDay) plus a warning; chain step placed before the newer-version refusal"],
      ["Resident pursuit registry", "residentPursuits.ts PURSUITS: 10 residents, cadence season (arthur/mina/clara) vs year (7 others), exactly three authored stages each, zero-hyphen copy verified by scan"],
      ["Deterministic reducer", "evaluatePursuitStageTurns: pure, copy-on-write, RESIDENT_ORDER composition, integer period math mirroring time.ts, zero RNG and zero Date.now"],
      ["Year-2 activation gate", "yearOfDay(nextDay) >= 2 guard inside the evaluator — no turn can fire before day 41 in any world"],
      ["Witness hooks", "applyDialogueChoice both commit points witness; gifts and mail replies never witness (deliverHeldItem exemption pinned); witnessSharedActivityCompletion wrapper covers the LR-3 prop-card surface"],
      ["Dialogue and chronicle integration", "20 echo topics gated on the speaker's own permanent memory row (unmentionedOnly, no window, priority 14); mem_pursuit_ classification family added to the chronicle table"],
      ["Biography-fold exclusion", "pursuit_ prefix excluded in both canonicalizeBiographyTag (memories.ts) and sanitizeBiographyTag (migrations.ts) — no machine tag can reach notableTags on any path"],
      ["People-card rendering", "journal.ts derives the current stage label for met residents; JournalDrawer.tsx renders it; browser evidence confirms on-screen"],
      ["Golden topic updates", "dialogue-topics-golden.json 160 -> 180 with zero drift on the first 160 entries (byte-computed in this audit), unique ids, RESIDENT_ORDER tail append, written justification"],
      ["Save compatibility", "sanitizeResidentPursuits: absence legal and silent, unknown keys dropped with warning, values clamped, stale beats dropped; save-revision fingerprint fragment added and pinned"],
      ["Documentation", "WORKLOG Entry 102, HANDOVER, MASTER-ROADMAP Section 5/6/8, architecture doc 06 schema register row — all consistent with the code"],
    ],
    [30, 70]
  ),
  h2("2.1 Fidelity to approved design revision R1"),
  body([r("Every design decision recorded for R1 is present in the implementation: the Year-2 gate (review finding 1), importance-5 permanent echo rows so they dominate the 6-permanent cap (finding 2), the corrected witness anchor at the two dialogue commit points with gift/mail exclusion (finding 3), the biography-fold exclusion on both fold paths (finding 4), one absence rule shared by migrator and evaluator (finding 5), the wake-minute seam stamp and RESIDENT_ORDER append order (finding 6), and the witness-reset-on-turn semantics. The implementation-review findings (held-prop delivery exemption, dual-surface witnessing via the single-source wrapper, shared yearOfDay import, sanitizer stale-beat symmetry, round-trip pin) are all in commit 8896ebf and were re-verified in the code during this audit.")]),
  h2("2.2 WP-A isolated runtime verification"),
  body("The WP-A tip was materialized in a detached worktree with the repository's node_modules linked, and the full battery was executed there from scratch in this audit session: 1,691/1,691 tests pass (Stage 3 baseline 1,625 plus 66 WP-A pins — exactly the WORKLOG claim), tsc --noEmit clean, production build green (1.06 s), layer boundaries OK with only the pre-existing sanctioned W5 note, and the save-size gate passes at 103,360 bytes against the 256,000 gate (worst-in-rules 112,870). The longrun stress harness reports F_deterministic_replay byte-identical = true and a single hard violation, B_twin_continuity reload divergence — the identical signature also produced at the pre-campaign baseline (Section 4.3), confirming it is not a WP-A regression."),
];

// =========================== SECTION 3 ====================================
const s3 = [
  h1("3. WP-B Independent Integration Audit"),
  body("The WP-B diff (a2b5a25..3acb137, 12 files, +864/−23) is scene-only: builders/characters.ts (+190/−5 across exactly five hunks), models.ts (+11, the optional CharacterRig.seasonalAccents field, following the eyeBindings optional-field precedent), NeighborhoodCanvas.tsx (+21, the six renamed call sites inside the existing edge-triggered season block), a new 300-line seasonalWardrobe.test.ts (13 test blocks, 31 assertions), rename-only updates to winterKnits.test.ts and characterVisualQuality.test.ts, and the QA evidence scripts and docs."),
  tableTitle("Table 3-1. WP-B audit checklist"),
  mkTable(
    ["Checklist item", "Verified evidence"],
    [
      ["Winter byte-identical", "computeWinterKnitTint body hash identical across baseline, WP-A, WP-B and the integration tree; the applier still calls it directly for winter; SEASONAL_YARN_RULES.winter (230/360 anchor, sMul 0.86, lRule l*0.84, 6% short-path blend) equals its constants; winterKnits.test.ts pins unchanged in meaning (rename only)"],
      ["Spring/summer/autumn accents", "Three pre-built hidden groups: left-shoulder boutonniere, slim neck ribbon (y 0.585, clears rowan's authored knot), asymmetric left-shoulder side-drape; tinted from the rig's own coat via computeSeasonalYarnTint"],
      ["Shared geometry architecture", "Lazy module-level singletons (spring/summer/autumn); object-identity pins assert all rigs share one geometry per accent; per-rig materials are cloneMaterialWithShaderState clones, never the shared palette cache (pinned)"],
      ["Material cloning and lifecycle", "One cloned MeshStandardMaterial per accent, wool mapSet + clayWrap, same construction as the winter collar (pinned); applier owns visibility + seasonal tint; no shader changes"],
      ["Exactly-one-visible invariant", "group.visible = (season === kind) per accent; winter shows the collar only; hidden at build (pinned for the whole cast); idempotence and the full 4x4 season transition matrix pinned"],
      ["Player and resident coverage", "The five renamed call sites cover player, nook/bakery/copperwheel occupants, and the resident loop structurally; adversarial review confirmed every character rig flows through buildStorybookCharacter"],
      ["Seasonal transitions", "Edge-triggered lastKnitSeason block unchanged; live transition evidence (spring day 10 -> in-UI rest -> summer day 11) flips atomically through the real applier"],
      ["Draw-call budget", "Winter +0 draws (quantified below); other seasons +9 measured on the integration tree; R1 budget is <= +12 (corrected from the initial design's +11 by the design review finding 3)"],
      ["Performance evidence", "Campaign rows: 1,269 vs 1,262 desktop, 608 vs 605 mobile; audit re-measured paired rows on the integration tree (Table 4-2)"],
      ["Mobile rendering", "390x844 captures exist for plaza sweeps and zoomed frames; the audit's integration run repeated the mobile People-card sweep successfully"],
      ["Software-WebGL compatibility", "The campaign gate ran entirely on SwiftShader (probed renderer string) with zero new shader programs; the audit's integration browser run also ran on SwiftShader with errors = 0"],
      ["No unrelated character changes", "All five characters.ts hunks audited: applier rename + accents block, tint function + rules, three geometry builders + buildSeasonalAccent, and the rig wiring; hats, carry sockets, eye bindings and animation untouched (present only as context lines)"],
    ],
    [26, 74]
  ),
  h2("3.1 Quantitative winter-regression evidence"),
  body("Three independent measurements were taken in this audit. First, pixel comparison of the surviving before/ baseline against the after set: fixed background patches (fountain, ground, winter bench cushions, roofline, grass, lamppost) differ by at most 1/255 per channel — antialiasing-level jitter — while the overall frame deltas localize entirely inside character bounding boxes (NPC wander between live capture sessions). Second, the winter frame shows the winter-dyed knit tint, the winter bench cushions, and no seasonal accent on any resident, matching the shipped winter kit. Third and most decisive, paired performance rows on the same integration build (Table 4-2) show winter is exactly +0 draws and +0 shader programs versus the pre-WP-B tree, proving the hidden accents cost nothing in the one season where they must be invisible."),
];

// =========================== SECTION 4 ====================================
const s4 = [
  h1("4. Combined Integration Verification"),
  body("The combined result was tested as a real integration candidate, not by inspecting branches separately. A throwaway worktree at 779bb07 merged WP-A (--no-ff), resolving the single WORKLOG.md append-append conflict by keeping both sides and renumbering upstream's duplicated new entries to 104/105, then merged WP-B (--no-ff), which auto-merged with zero conflicts. The resulting candidate 35b3517 (= upstream + WP-A + WP-B) received the full battery, the browser scenarios, and the performance isolation below. WORKLOG entry numbers are unique in the resolved tree and no source file carries conflict markers."),
  tableTitle("Table 4-1. Verification battery matrix (all rows executed live in this audit)"),
  mkTable(
    ["Check", "WP-A a2b5a25", "WP-B 3acb137", "Integration 35b3517"],
    [
      ["npm test", "1,691 / 1,691 pass", "1,704 / 1,704 pass", "1,705 / 1,705 pass"],
      ["tsc --noEmit", "0 errors", "0 errors", "0 errors"],
      ["Production build", "green (1.06 s)", "green (1.04 s)", "green"],
      ["Layer boundaries", "OK (W5 sanctioned note only)", "OK", "OK"],
      ["Save-size gate", "PASS 103,360 B < 256,000", "PASS (same)", "PASS (same)"],
      ["Twin replay (F_deterministic_replay)", "byte-identical = true", "byte-identical = true", "byte-identical = true"],
      ["Longrun hard violations", "1 (B_twin_continuity)", "1 (same)", "1 (same)"],
      ["Baseline d9d6ff4 longrun", "—", "—", "1 (same signature -> pre-existing)"],
    ],
    [28, 24, 24, 24]
  ),
  note("The 1,705 figure on the integration tree = 1,704 campaign tests + 1 net new test from upstream 779bb07 (their WORKLOG claims 1,626 = 1,625 + 1, consistent)."),
  h2("4.1 Browser scenarios on the integration tree"),
  body([r("The production build of 35b3517 was served and driven in headless Chromium (the established QA workflow) at 1440x900 and 390x844, entirely on SwiftShader software-WebGL (renderer probed) with "), r("zero console errors", { bold: true }), r(" across all scenarios. WP-A gameplay end-to-end on the integrated code: the Year-2 fixture People cards render the pursuit lines for the turned cast (Arthur: \"Restoring the old bench clock at his workbench, one escapement spring at a time.\"; Pip: \"Collecting neighbor stories for the second issue of the zine.\"); the Arthur stage-1 echo fires on meeting (\"The bench clock finally sits on my workbench...\"), retires on the warm choice, and the immediate second talk surfaces a different topic (non-repetition verdict OK); the chronicle milestone \"Arthur began the bench clock restoration\" renders with the neighborhood-record marker; the mobile People card renders the pursuit line. Season sweeps for spring/summer/autumn/winter captured the integrated world with upstream's enlarged buildings and the WP-B accents coexisting correctly.")]),
  ...figure(`${FIG}/int_people_pursuit_lines.jpg`, "Figure 4-1. Integration tree, People cards: pursuit lines render; biography fold clean (day-41 Year-2 fixture)"),
  ...figure(`${FIG}/spring5_plaza.jpg`, "Figure 4-2. Integration tree, spring plaza: upstream enlarged buildings + WP-B accents coexist"),
  h2("4.2 WP-B performance isolation on the integrated tree"),
  body("To attribute costs exactly, paired measurements were taken on the same integration tree with WP-B present (35b3517) and absent (ac632a8 = 779bb07 + WP-A), same capture position, same flow, ?perf=1 probe. Programs are identical per season (49 spring/summer/autumn, 44 winter — the seasonal variance pre-exists WP-B and stems from the base game's season-dependent materials), proving WP-B compiles zero new shader programs. Draw-call deltas: winter +0, spring +9, summer +9, autumn +9 — visible accents only, within the R1 <= +12 budget; geometries +1 per non-winter season (the shared singleton), triangles +~1,300 (roughly nine visible accent meshes at ~140 triangles)."),
  tableTitle("Table 4-2. Paired perf rows, same tree, same flow (desktop 1440x900, SwiftShader)"),
  mkTable(
    ["Season", "Pre-WP-B draws / programs", "Post-WP-B draws / programs", "Delta"],
    [
      ["spring5", "1,253 / 49", "1,262 / 49", "+9 draws, +0 programs"],
      ["summer15", "1,244 / 49", "1,253 / 49", "+9 draws, +0 programs"],
      ["autumn25", "1,242 / 49", "1,251 / 49", "+9 draws, +0 programs"],
      ["winter35", "1,268 / 44", "1,268 / 44", "+0 draws, +0 programs"],
    ],
    [16, 28, 28, 28]
  ),
  note("Campaign self-measurement on the pre-upstream tree was +7 desktop / +3 mobile (1,269 vs 1,262; 608 vs 605). Differences from the audit's +9 are NPC-wander noise and the different (upstream-enlarged) tree; both are far inside budget."),
  h2("4.3 Pre-existing violation adjudication"),
  body("The single longrun hard violation (B_twin_continuity: a save/reload twin diverges from a no-reload twin) was re-executed at the untouched baseline d9d6ff4 and produced the identical signature. It therefore predates both work packages and is not an integration regression. It remains a real pre-existing defect requiring its own root-cause slice (documented honestly in WORKLOG Entry 102 as a campaign-known limitation) — recommended to schedule post-merge, correction C6."),
];

// =========================== SECTION 5 ====================================
const s5 = [
  h1("5. Independent Adversarial Review"),
  body("A bounded read-only reviewer was dispatched against the integration tree 35b3517 with a ten-area challenge list and an explicit mandate to inspect code and tests rather than implementation reports. Verdict: INTEGRATE-WITH-FINDINGS — zero BLOCKING, zero MEDIUM, three LOW, one NOTE. All ten challenge areas were individually reported clean, with the reviewer honestly noting where suspected blind spots turned out to be covered."),
  tableTitle("Table 5-1. Review findings and dispositions"),
  mkTable(
    ["ID", "Severity", "Finding", "Disposition for this integration"],
    [
      ["F1", "NOTE", "The applier's \"zero allocations\" doc comment is literally inaccurate: tint computation allocates transient strings/arrays per call and THREE.Color.set parses strings. Edge-triggered only (once per season change), so no GC concern.", "Accept as comment-accuracy follow-up (C2); not merge-blocking."],
      ["F2", "LOW", "computeSeasonalYarnTint throws on a non-registry season key (direct programmatic call); the applier itself was runtime-verified garbage-safe (collar hidden, accents hidden, authoring colors restored). Garbage seasons cannot arise from saves.", "Accept as hardening follow-up: fallback return + pin test (C3)."],
      ["F3", "LOW", "The canvas season-edge wiring (five applier call sites incl. interior occupants) is covered only by manual browser evidence; no unit test imports NeighborhoodCanvas, so deleting the occupant call sites would not fail the battery.", "Accept as follow-up: export the occupant-rig list or pin coverage (C4); keep browser evidence as the gate meanwhile."],
      ["F4", "LOW", "Upstream 779bb07's sit-guard reorder silently changes one edge: a distant stale target pointing at an occupied station now returns a character-voiced toast instead of silent refusal. Upstream-inherited, not a merge artifact; no teleport-sit hole (the guard still precedes all mutation).", "Informational; upstream-owned pin or acceptance (C5)."],
    ],
    [8, 12, 46, 34]
  ),
  body("Areas reported clean by the reviewer, each with file:line evidence: rig coverage (all six rebuilt interior/exterior builders construct zero characters; every rig flows through buildStorybookCharacter and all three interior occupants are covered by the applier sites); actions.ts interaction (different functions, zero region overlap; integration-tree sit action byte-identical to upstream); topic registry (runtime 180 = golden 180, zero duplicate ids, zero order or field drift; upstream touched no dialogue file); migration chain (upstream's migrations.ts diff is empty; chain intact to v15); save fingerprint (pursuit fragment appears exactly once, net diff purely additive, upstream touched no persisted state); applier invariants (hidden-at-build pinned, garbage-season runtime safety, shared geometry + cloned materials confirmed by runtime probe, zero stale applyCharacterWinterTint imports anywhere); winter byte-identity (function hash identical across all four refs); canvas wiring (all sites inside the single edge-triggered block; no second path; bench cushions intact); schema/persistence surfaces (every production touchpoint present exactly once); and test blind spots (the reviewer confirmed the suspected seam-echo ordering and prop-card witness cases are in fact covered)."),
];

// =========================== SECTION 6 ====================================
const s6 = [
  h1("6. Required Corrections"),
  body("No correction blocks the merge. C1 is executed at merge time (its exact resolution was already demonstrated on the trial integration tree); the remainder are registered follow-ups."),
  tableTitle("Table 6-1. Corrections register"),
  mkTable(
    ["ID", "When", "Correction"],
    [
      ["C1", "At merge (WORKLOG.md resolution)", "Resolve the single append-append conflict by keeping both sides and renumbering upstream's duplicated new entries 093/094 to 104/105 (entry numbers must be unique; upstream introduced duplicates). Demonstrated in the audit's trial integration; optionally reorder the appended blocks so file order reads 102, 103 after 101, then 104/105 — cosmetic."],
      ["C2", "Follow-up (WP-B branch or post-merge slice)", "Reword the applier comment from \"zero allocations\" to \"no scene-graph/material allocation; edge-triggered\" (F1)."],
      ["C3", "Follow-up", "Add a fallback return for unknown season keys in computeSeasonalYarnTint plus a garbage-season pin test (F2)."],
      ["C4", "Follow-up", "Make the season-edge applier wiring unit-testable (export the occupant-rig/venue list or extract the block) and pin that every rig family receives the applier (F3)."],
      ["C5", "Upstream-owned", "Pin or consciously accept the distant-and-occupied sit-toast precedence changed by 779bb07 (F4)."],
      ["C6", "Post-campaign slice", "Root-cause the pre-existing B_twin_continuity reload divergence (suspect: harness checkpoint semantics vs the compact wire), already disclosed in WORKLOG Entry 102."],
      ["C7", "Before or immediately after merge", "Preservation: push both feature branches to origin (they exist only locally), and commit or archive the campaign artifacts that live only on disk (reports 01-08 directory; stage4-wpa/stage4-wpb evidence sets)."],
    ],
    [8, 22, 70]
  ),
];

// =========================== SECTION 7 ====================================
const s7 = [
  h1("7. Merge Decision Gate"),
  body("Per the mission contract, this audit stops here: nothing has been pushed, merged, or opened as a PR. The gate answers, exactly:"),
  tableTitle("Table 7-1. Gate answers"),
  mkTable(
    ["Question", "Answer"],
    [
      ["Is WP-A ready?", "YES. Production-ready: full checklist verified against committed code, isolated battery 1,691/1,691, R1 fidelity confirmed, no open findings against it."],
      ["Is WP-B ready?", "YES. Production-ready: scene-only diff audited, winter proven byte-identical (hash, pixels, +0 draws/+0 programs), budget honored (+9 <= +12), 1,704/1,704, zero blocking findings."],
      ["Must WP-B merge after WP-A?", "YES, structurally. WP-B's history sits directly on WP-A's tip (merge base = a2b5a25). Merge WP-A first; WP-B then integrates as a descendant with no further conflicts. (Merging WP-B alone would carry WP-A's commits, which defeats per-package rejection.)"],
      ["Exact commits to integrate", "WP-A: a6c5864, fb542f1, b3fb747, 8896ebf, a2b5a25 (on d9d6ff4). WP-B: 92d6107, dbc59d0, 3acb137 (on a2b5a25). Tip hashes: a2b5a25 and 3acb137."],
      ["Outstanding risks", "1) Both branches exist only in this sandbox — push first (C7). 2) origin/main moved to 779bb07 upstream; the merge targets that head, with one WORKLOG conflict (C1). 3) Pre-existing B_twin_continuity divergence ships in main today (C6). 4) Upstream 779bb07 shipped without live browser evidence and with duplicate WORKLOG entry numbers."],
    ],
    [28, 72]
  ),
  h2("7.1 Recommended merge sequence (requires owner authorization)"),
  body("Commands are listed exactly as recommended, using --no-ff to keep the campaign's per-package merge topology (as PR #69/#70 did). If the owner prefers PR-based integration: push both branches, open PR #1 from feat/stage4-wpa-resident-pursuits into main (CI green expected: 1,691-test tree + upstream delta resolves to the 1,705 state), merge it, then open PR #2 from feat/stage4-wpb-seasonal-wardrobe into main — because WP-B's branch contains WP-A, GitHub will show only WP-B's three commits as the PR delta after PR #1 lands; the same two-step WORKLOG resolution from Section 6/C1 applies to PR #1's WORKLOG conflict."),
  body([r("Direct local sequence (equivalent):", { bold: true })]),
  body("git push origin feat/stage4-wpa-resident-pursuits feat/stage4-wpb-seasonal-wardrobe", { after: 40 }),
  body("git fetch origin && git checkout -B integration 779bb07   # or a PR from each branch instead", { after: 40 }),
  body("git merge --no-ff feat/stage4-wpa-resident-pursuits       # resolves: WORKLOG.md only (C1); actions.ts auto-merges", { after: 40 }),
  body("git merge --no-ff feat/stage4-wpb-seasonal-wardrobe       # auto-merges, zero conflicts", { after: 40 }),
  body("npm test && npm run lint && npm run build                 # expect 1,705/1,705, tsc clean, build green", { after: 40 }),
  body("npx tsx scripts/check_layer_boundaries.ts && npx tsx scripts/save_size_measurement.ts && npx tsx scripts/longrun_stress.ts --quick   # expect the single known pre-existing B_twin_continuity violation only", { after: 120 }),
  body("The audit's trial integration tree already validated this exact sequence end-to-end (candidate 35b3517; results in Sections 4 and 5). After both merges land, WP-C remains investigation-only per the campaign scope; no new features or refactors are introduced by this integration."),
];

// =========================== ASSEMBLY =====================================
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, font: EN })],
  })],
});

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: EN, size: 24, color: P.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: EN, size: 32, bold: true, color: P.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: EN, size: 28, bold: true, color: P.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    { // Section 1: cover — margin 0, no footer
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCoverR1({
        title: "Stage 4 Integration Audit",
        subtitle: "WP-A + WP-B Pre-Merge Verification Campaign — LITTLE SOMEWHERE",
        englishLabel: "INTEGRATION AUDIT",
        metaLines: [
          "Repository: desurfofficial-ship-it/Little-somewhere",
          "Branches: feat/stage4-wpa-resident-pursuits (a2b5a25) / feat/stage4-wpb-seasonal-wardrobe (3acb137)",
          "Integration candidate verified: 35b3517 (779bb07 + WP-A + WP-B)",
          "Adversarial verdict: INTEGRATE-WITH-FINDINGS (0 blocking / 3 LOW / 1 NOTE)",
          "Date: 2026-12-04",
        ],
        footerLeft: "Stage 4 campaign — Depth Before Size",
        footerRight: "Audit stops at the merge decision gate",
        palette: P.cover,
      }),
    },
    { // Section 2: front matter — Roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: { default: pageFooter() },
      children: [...execSummary, ...tocBlock],
    },
    { // Section 3: body — Arabic from 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      footers: { default: pageFooter() },
      children: [...s1, ...s2, ...s3, ...s4, ...s5, ...s6, ...s7],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync("/home/z/my-project/download/Stage4-Integration-Audit-Report.docx", buf);
  console.log("WROTE /home/z/my-project/download/Stage4-Integration-Audit-Report.docx", buf.length, "bytes");
});
