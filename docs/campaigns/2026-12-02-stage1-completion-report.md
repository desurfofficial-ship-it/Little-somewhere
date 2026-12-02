# LITTLE SOMEWHERE — Stage 1 Completion Report
## Seasonal Rhythm & World Integrity Campaign (2026-12-02)

**Branch:** `feat/stage1-seasonal-rhythm` (local; not pushed — awaiting authorization)
**Campaign record:** `WORKLOG.md` Entry 099 · **Proposal basis:** 11-field workstream proposals consolidated per `docs/architecture/master-architecture/03` §8
**Verdict:** **Stage 1 is COMPLETE on the campaign branch** — all acceptance criteria met, all gates green, adversarial review resolved, real gameplay validated. Pending owner decision: review/merge to `main`.

---

## A. Executive Summary

Stage 1 of the Unified Five-Stage Lifelong World Plan is **complete** on `feat/stage1-seasonal-rhythm`. The neighborhood is now genuinely seasonal and multi-year: festivals recur every in-game year with per-year attendance history and Year-1 save compatibility; seasonal greetings are wired into the runtime (registered seasonal topics at 0 orphans + live greeting bubbles on the deterministic cadence); all 10 residents carry seasonal routine variation (8 `onlySeasons` extras + 3 residents' seasonal anchor overrides) proven by an automated residents×seasons×phases matrix with live-pipeline walks; Sora and Toby host invitations at full chassis parity with complete lifecycle batteries; every mastered practice has an expressive acknowledgment (7 mastery echoes); and the dependency/runtime hygiene items are resolved. `WorldState` remains **v13** — every feature rides existing persisted structures with zero schema bump.

The campaign also **repaired the trunk before any feature work**: commit `d5da3e0` on `main` had stripped ~2,700 lines of shipped functionality while leaving its tests (10 red tests, 4 `tsc` errors), re-added five dead dependencies (breaking `npm ci`, killing both CI workflows and the Pages deploy on main), un-fixed its own merged P0s, and deleted WORKLOG Entries 091–096. A labeled restore commit reinstated the last-verified-green code state (`966a113`, battery 1,456/1,456) with prose documentation intentionally kept and reconciled afterward.

**Evidence of the central question — "does the neighborhood genuinely change?"** Year 2 festivals are attendable (browser E2E + 16 unit cases), Sora greets the player with her summer line while working her seasonal pond anchor ("The pond is so still you can see every cloud in it.", captured live in the HUD), Rowan winters indoors at the Linden Book Nook (visible in the Journal People card), and winter-vs-spring live traces differ for 5+ residents with 8 of 10 residents showing seasonal variation across the year — all byte-identical under same-seed replay.

## B. Verified Baseline

| Item | Value at campaign start (`2c83f26`) |
|---|---|
| origin/main SHA | `2c83f26d870f74296158c423852683eb218aff36` (2026-12-02 17:14 UTC) |
| Branch | `main`, clean working tree, synced with origin |
| WorldState version | **v13** (`CURRENT_SCHEMA_VERSION = 13`, `migrations.ts:146`, 12 migrations) |
| Test census | **1,418 tests / 1,408 pass / 10 fail** |
| TypeScript | **FAIL — 4 errors** (`ActivityCandidate.onlySeasons` missing: `seasonalActivities.test.ts:33,37`, `scripts/smoke_seasons_that_live.ts:39,40`) |
| Production build | green (2,193.31 kB bundle, pre-existing chunk-size warning) |
| CI | **RED on main**: last green CI `966a113`; `d5da3e0` Deploy failed; `npm ci` EUSAGE (package.json declared 5 deps absent from the lockfile) → CI install gate + Pages deploy dead |
| Open PRs (untouched) | #67 (F-08 save portability), #63 (Lane Whispers), #3/#7/#8 (historical drafts) |

The 10 failing tests mapped exactly onto the campaign workstreams: LS-ARCH-001 ×2 + LS-BUG-001 (Barnaby flag gate), LS-BUG-004 (communityLastDay), LS-BUG-005 (festival affinity), seasonal-activities registry, ROWAN_SLICE registration, T4 ×2, T5 — all caused by the `d5da3e0` revert leaving its tests behind.

## C. Original State vs Delivered State (per workstream)

### WS1 — Multi-year festival integrity (Workstream A)
- **Before:** `attendFestivalAction` gated on permanent `sideFlags[fest.flagKey]` (never pruned by `advanceToNextDay` or the sanitizer) → every festival permanently dead from Year 2 (day 41 onward); `deriveNextHint` suppressed the hint on the same flag; the Journal Attend button hid via the same projection; attendance bumped invisible `trust` only (LS-BUG-005 regression).
- **Delivered:** year-scoped attendance records riding sanitizer-safe `sideFlags` — `festivalAttended_<festId>_y<year>`; Year 1 additionally writes the legacy flagKey and keeps the legacy memory id (old saves dedupe cleanly); Years 2+ write year-scoped keys and earn `mem_festival_<festId>_y<year>` memories; `deriveNextHint` and `deriveSeasonalJournalInfo` are year-aware (hint + Attend button recur); LS-BUG-005 affinity bump (+5, cap 100, skip-missing) verified.
- **Tests added:** 16 (3 consecutive years, double-attend across save round-trips and stale-autosave rollback, old-save compatibility, 40-day no-prune walk, day 41/51/61/71/81 rollovers, defensive clamps, hint recurrence ×4, affinity cap/skip, journal projection).
- **Runtime evidence:** Year-2 festival browser E2E — hint visible, Attend button click, attended badge, toast "Memory saved: The Spring Blossom Festival".
- **Remaining:** none for Stage 1; folding year-history into a Stage-2 `almanac[year]` is recorded as a Stage 2 dependency.

### WS2 — Seasonal greetings & dialogue (Workstream B)
- **Before:** `SEASONAL_GREETINGS` consumed by nothing in production; `ROWAN_SLICE_TOPICS`/`SEASON_TOPICS` orphaned (unregistered by the revert); golden snapshot shrunken 145→134; revert restored dash-laden `rowanSlice` text (13 violations).
- **Delivered:** registration restored (0 orphan modules); zero-hyphen copy restored; golden reconciled **134 → 145 → 157** with recorded justification; `SEASONAL_GREETINGS` verified wired into the runtime via `getGreetingBubbleText` (deterministic `(day + residentIndex) % 3` cadence, met + reliability ≥ 20 + non-distressed gates).
- **Runtime evidence:** Sora's summer seasonal line captured live in the HUD bubble at her seasonal pond anchor.
- **Remaining:** none; T5's 12-topic seasonal-slice pin preserved (greetings surface via bubbles, not extra topics — no test amendment needed).

### WS3 — Seasonal resident schedules (Workstream C)
- **Before:** season-blind schedules; `onlySeasons`/`seasonalSchedule` stripped while their tests survived (4 `tsc` errors, 1 red test, 6 vacuous tests).
- **Delivered:** full restoration (8 extras across 8 residents; Rowan winter indoor anchors ×4 phases, Mina winter greenhouse, Sora summer pond/brook; filter-before-draw so excluded candidates consume zero RNG draws) **plus new hardening**: `seasonalMatrix.test.ts` — 160-combo anchor walkability matrix, reconciled-priority check, per-season full-day live-pipeline walks (no idle, walkable dwellings, un-stuck), seasonal purity on traces, override reachability (M4/M4b), meaningful-variation contract (per-season ≥2 differing residents; union ≥8/10; Arthur invariant by design), per-season byte-identical determinism, save/load twin continuity across the day-20→21 season boundary, zero-new-persisted-state proof.
- **Runtime evidence:** winter Journal People card shows Rowan "Linden Book Nook"; four seasonal scene captures; 90,000-sample fine-grained reviewer probe found zero idle/walkability/stuck violations; naming deviation (`onlySeasons` vs roadmap's `seasons`) documented — it parallels the existing `onlyWeathers` idiom and matches the surviving acceptance tests.
- **Remaining:** M1 coherence deferral (below).

### WS4 — Sora & Toby host parity (Workstream D)
- **Before:** zero hosting for both residents (verified against full git history — never implemented); Barnaby's LR-6 offer chain dead (`sideFlagsTrue` on a StoryFlag — a previously-fixed P0 re-introduced by the revert).
- **Delivered:** `share_teacart_pause` (Sora, exterior, afternoon/golden, `brewedChamomileTea` gate) and `share_sketching_hour` (Toby, exterior, golden, `foundBrassClapper` gate) on the existing chassis — zero schema bump; 4-topic zero-hyphen quartets per host; Barnaby flag fix (restored); `lr7-sora.test.ts` (10 cases) + `lr8-toby.test.ts` (11 cases).
- **Runtime evidence:** both lifecycles completed in-browser — offer → accept → complete near the live host → memory toasts ("Chamomile and Slow Arpeggios" / "Charcoal and Oak Roots"), zero console errors.
- **Remaining:** none; seasonal host-drift contract documented on the Sora def (availability = static slots, completion = live position, no lockout).

### WS5 — C-03 expressive continuations (Workstream E)
- **Before:** 3-of-N practices had expressive acknowledgments (greenhouse, reading, baking); tea/mending/fishing/photography had counters but no acknowledgment; the gardening acknowledgment was greenhouse-only.
- **Delivered:** 4 new mastery echo topics (tea→Nora, mending→Arthur, fishing→Toby, photography→Sora) with milestone setters in the real reducers (5 combined cups, 6 combined bench turns, 4 catches, 3 captures); `c03-milestones.test.ts` threshold + sanitizer proofs; M-E greenhouse-coverage extension deliberately skipped (text-truthfulness; outdoor-bed masters still get the everyday ladder presentation).
- **Runtime evidence:** dialogue registry green with all 12 new topics; zero-hyphen enforced across seasons × phases.
- **Remaining:** none in Stage 1 scope; pursuit chapters (zine issues, instrument projects) belong to Stage 4 (documented, not designed).

### WS6 — F-05 dependency & runtime hygiene (Workstream F)
- **Before:** `npm ci` EUSAGE — package.json re-declared `@google/genai`, `express`, `dotenv`, `motion`, `@types/express` (absent from the lockfile); both CI workflows + Pages deploy dead on main; `metadata.json` advertised a dead AI capability; `.env.example` advertised `GEMINI_API_KEY`.
- **Delivered:** deps removed (verified zero imports in the entire git history); lockfile untouched (already consistent); clean-room `rm -rf node_modules && npm ci` **proven reproducible**; metadata/env cleaned; CI push-trigger byte-verified healthy (`branches: [main]` — an earlier "broken YAML" report was disproven by byte dump as a sandbox transport artifact).
- **Remaining:** hygiene debt noted, out of scope: `qa_*.sh` scripts hardcode stale worktree paths; `clean` script references a never-existent `server.js`; package name `react-example`.

### Cross-system integration review (campaign §4)
Festival/hint/button projections agree (single year-aware helper family); seasonal topics gate on `world.season` with zero cross-season leakage (evaluated across all 4 seasons × all seasonal topics); seasonal schedules derive from the canonical `world.season` (re-derived from `day` by the sanitizer — zero amnesia across save/load); invitation completion binds to live host positions while availability reads static slots (documented); dialogue/mastery/festival state all ride sanitizer-safe structures verified by round-trip tests. The reviewer's dedicated probes found no systemic disconnects.

## D. Seasonal Coverage Matrix (verified)

**Anchor slots — 10 residents × 4 seasons × 4 phases = 160/160 PASS** (M1: slot exists, target walkable at r=0.38, labels non-empty; M1b: reconciled gazebo outranks seasonal overrides).

**Live-pipeline day walks — 4/4 seasons PASS** (M3: every resident non-idle at every sampled frame, dwellings walkable, stuckSeconds < 3; M3b: no out-of-season extra ever selected in live traces).

**Meaningful variation (M5):** winter-vs-spring differs for **5** residents (jun, mina, nora, pip, rowan); spring-vs-summer ≥2 (sora pond stage, toby oak shade); spring-vs-autumn ≥2 (clara preserves, barnaby ladder lend); union ≥**8 of 10** (Arthur invariant by design).

**Failed combinations and resolutions:**
| Failure | Resolution |
|---|---|
| M3b initially vacuous (matched place tail, not activity token) | **Fixed** (adversarial finding H1); now load-bearing |
| M5 initially asserted ≥6 winter-vs-spring | Re-pinned to the authored design (≥5 + union ≥8) after headless trace analysis |
| First M1-fix attempt (restricting Rowan's 3 year-round bee/orchard extras) broke the authored 8-candidate registry contract + T2 win-tuning | **Reverted**; M1 deferred with rationale (Stage 3 seasonal authoring); zero functional harm |
| `walkOneDay` forgot to pin `world.season` (fresh worlds are spring) | Fixed; M4/M4b then proved overrides reach the pipeline |
| 90,000-sample reviewer walk (finer than M3's sampling) | zero idle / zero walkability / zero stuck violations |

## E. Multi-Year Festival Evidence

| Year | Day | Behavior verified |
|---|---|---|
| Year 1 | 1 | attend → legacy flagKey **and** `festivalAttended_spring_blossom_festival_y1` written; legacy memory id `mem_festival_spring_blossom_festival`; affinity +5; +1 trust |
| Year 1 → 2 | 1→41 | 40 × `advanceToNextDay`: no pruning; Year-2 attend succeeds; new key `_y2` + new memory `_y2`; Year-1 rows untouched |
| Year 2 → 3 | 41→81 | third distinct key/memory; hint reappears after each year's attendance |
| Old save | 41 | hand-built Year-1 shape (legacy flag + legacy memory only) → Year-2 attendable, zero data loss |
| Exploits | — | double-attend blocked via every path (re-invoke, round-trip, stale-save rollback); day 999,999,991 (Year 25,000,000) attends once; NaN/negative/fractional clamps pinned |
| Browser E2E | 41 | hint → Journal Attend → badge + memory toast, zero console errors |

## F. Resident and Dialogue Evidence

- **Seasonal behavior:** winter People card shows Rowan at "Linden Book Nook" (player-facing); Mina greenhouse + Rowan indoor anchors + Sora pond/brook verified reaching the live pipeline (M4/M4b); seasonal scene captures for all four seasons.
- **Reachable greetings:** Sora's summer seasonal line captured live in the HUD ("The pond is so still you can see every cloud in it.") on her deterministic cadence day at her seasonal anchor; standard-greeting cadence also observed (Toby's non-slot day used his standard line — cadence purity confirmed in the wild).
- **Invitation parity:** Sora and Toby lifecycles completed E2E in-browser; 21 unit cases cover flag gates (via `evaluateDialogueCondition`, `flagsTrue` on StoryFlags), phase gates, proximity completion/refusal, idempotency, legacy-host isolation, save round-trip, zero-hyphen; registry-driven capability ledger grows 4→6 rows with no byte drift to existing hosts.
- **Dialogue health:** 157 golden topics / 36 modules, zero duplicate ids, zero cross-season leakage, zero-hyphen/dash across all registered text (registry scan), golden tail pins intact.

## G. Dependency Audit (F-05)

| Dependency | Imports (src / scripts / configs / full history) | Disposition |
|---|---|---|
| `@google/genai` | 0 / 0 / 0 / **0** | **REMOVED** (strategic audit: AI content = do-not-build) |
| `express` | 0 / 0 / 0 / **0** (no server ever existed in history) | **REMOVED** |
| `dotenv` | 0 / 0 / 0 / **0** (vite reads shell env directly) | **REMOVED** |
| `motion` | 0 / 0 / 0 / **0** (animations are hand-rolled scene code) | **REMOVED** |
| `@types/express` | 0 / 0 / 0 / **0** | **REMOVED** (with express) |

Lockfile was already consistent with the reduced manifest → zero lockfile edits; `npm ci` reproducibility proven by clean-room reinstall; CI install gate + Pages deploy restored to working order; `.env.example` `GEMINI_API_KEY` and `metadata.json` AI capability flag removed. Dep lifecycle archaeology: added by the initial scaffold, removed by `852cb40`, re-added by the `d5da3e0` revert.

## H. Adversarial Review (independent reviewer, not an implementer)

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| H1 | **High** | `seasonalMatrix` M3b purity assertion was vacuous (matched the place-name tail of the trace token, could never fail) | **FIXED** — tokenizes and asserts the activity id; reviewer probe confirmed the original was unfalsifiable |
| M1 | Medium | Rowan's year-round bee/orchard extras contradict the "bees dormant in winter" design (~32% of sampled winter frames on those extras) | **DEFERRED with rationale** — direct fix implemented, broke the authored 8-candidate registry contract + T2 win-tuned weights, reverted; proper fix (winter variants + balance) belongs to Stage 3 seasonal authoring; no functional harm (no idle/nav/determinism defect) |
| M2 | Medium | Sora host availability reads static slots while her summer seasonal anchors move her ~15.8 m from home (offer copy names the tea cart; completion binds to live position) | **FIXED at copy level + documented** — arrival line made venue-agnostic; seasonal-drift contract documented on the def; reviewer confirmed no lockout either way |
| L1 | Low | `getFestivalYear(NaN)` diverged from `time.ts` (NaN vs Year 1) | **FIXED** — finite guard (defense-in-depth; unreachable in production) |
| L2 | Low | 2.4 m exterior completion boundary float-sensitive at the exact edge | Accepted (hairline; generous radius; inclusive intent holds) |
| L3 | Low | Golden justification entry cited a stale test count | **FIXED** |
| I-1..I-7 | Informational | offerPhases season-independence (Clara precedent), sanitizer poison-key truthiness (graceful), M5 weather contribution note, M7 heuristic nature, unmet-resident chassis gate (unreachable via gameplay: offer topics carry `requiresMet`), ci.yml "ain]" claim disproven by byte dump, LR7/LR8 registry-count pins | Accepted / documented |

All Critical/High findings resolved; the sole Medium deferral (M1) carries a defensible rationale per the campaign rule ("fix or document a defensible reason for deferral").

## I. Verification Results (exact commands, final tree)

```
npm test                          → ℹ tests 1516 · ℹ pass 1516 · ℹ fail 0
npm run lint                      → exit 0 (tsc --noEmit, 0 errors)
npm run build                     → ✓ built in ~1s (pre-existing chunk-size warning)
rm -rf node_modules && npm ci     → exit 0 (clean-room reproducibility)
npx tsx scripts/smoke_seasons_that_live.ts → SMOKE OK (four-season runtime smoke)
npx tsx scripts/check_layer_boundaries.ts  → OK (pre-existing sanctioned W5 note only)
```

Browser validation (headless Chromium via agent-browser, production preview build):
four-season boots, Year-2 festival E2E, seasonal greeting capture, Sora/Toby lifecycles,
mobile 390×844 overflow check (390 === 390) — **zero console/page errors in every scenario**.
QA tooling committed for reproducibility: `scripts/make_stage1_qa_saves.ts`, `scripts/qa_stage1_evidence.sh`.

## J. Changed Files (77 files, +5,854/−301 vs origin/main)

**Restored from `966a113` (revert damage, commit `ed640ab`)** — 58 files including `src/game/actions.ts`, `residents.ts`, `simulation.ts`, `journal.ts`, `storage.ts`, `types.ts`, `migrations.ts`, `dialogue/index.ts`, `dialogue/everyday/rowanSlice.ts`, `dialogue/invitations/barnaby.ts`, `community.ts`, `inventory.ts` (in-part), `gardens.ts`, `seasonalRotation.test.ts`, `seasons.test.ts` consumers, `src/App.tsx`, `src/scene/*`, `package.json`, `.github/workflows/ci.yml`, `.env.example`, golden JSON + justification doc.

**New capability code (commit `19cba89` + `6e3f061`)** —
- `src/game/seasonalRotation.ts` (year-scoped helpers + year-aware journal projection)
- `src/game/actions.ts` (year-scoped attend + 3 mastery setters)
- `src/game/journal.ts` (year-aware hint)
- `src/game/fishing.ts`, `src/game/photography.ts` (milestone setters)
- `src/game/dialogue/everyday/masteryEcho.ts` (+4 topics)
- `src/game/dialogue/invitations/sora.ts`, `toby.ts` (NEW quartets), `dialogue/invitations/index.ts` (registration)
- `src/game/activities.ts` (+2 host defs)
- `metadata.json` (AI flag removal)

**New test files** — `seasonalMatrix.test.ts`, `c03-milestones.test.ts`, `lr7-sora.test.ts`, `lr8-toby.test.ts`; extended `seasonalRotation.test.ts`, `nextHint.test.ts`, `forensicBugFixes.test.ts`, `masteryEcho.test.ts`; re-pinned `stage3-baseline.test.ts` (registry-tail offsets, documented convention).

**QA tooling** — `scripts/make_stage1_qa_saves.ts`, `scripts/qa_stage1_evidence.sh` (commits `de4ef6e`, `ea96194`).

**Documentation** — `WORKLOG.md` (Entries 091–096 restored, 097–098 renumbered with provenance, Entry 099 campaign record), `HANDOVER.md` (header reconciliation), `docs/MASTER-ROADMAP.md` (live snapshot + Stage 1 status), `scripts/dialogue-topics-golden-justification.md` (145→157 entry), this report (`docs/campaigns/2026-12-02-stage1-completion-report.md`) (commit `121dfbc`).

## K. Remaining Roadmap

- **Remaining Stage 1 work:** none on the branch. Awaiting owner decision: review + merge of `feat/stage1-seasonal-rhythm` into `main` (this campaign did not push, per authorization limits).
- **Stage 2 prerequisites (next campaign):** `WorldState v14` proposal (Chronicle Milestone Shelf, annual Almanac — fold `festivalAttended_*` year keys into it), `deriveCollections` decoupling from the 96-cap, `MAX_PERMANENT_MEMORIES_PER_RESIDENT` tier, `needDone_*` pruning, `navigator.storage.persist()`, welcome-back digest, `migrations.ts` split.
- **Stage 3 opportunities:** Sunday Market, multi-day plaza festivals, D-01..D-07 discovery, seasonal civic prep, **winter-voiced activity variants + weight rebalance for Rowan's bee/orchard extras (adversarial M1 deferral lands here)**, Field Notebook variants.
- **Stage 4 creative progression:** Year 2+ pursuit chapters (Pip's zine editions, Arthur's instrument projects), seasonal wardrobe accents, free-form decor, snow weather, shared meals.
- **Stage 5 expansion prerequisites:** X-01..X-05 pipeline/region work, mobile profiling, District 2 gate.
- **Revert-stripped content awaiting owner decision (restorable from `966a113`, no surviving test demands them):** neighbor keepsake expansion (5/10 residents), garden player-witness echo branches, NPC garden-share reciprocal gifting, staggered NPC wake times.

## L. Git Status

- **Commits created (local, on `feat/stage1-seasonal-rhythm`, based on `origin/main` `2c83f26`):**
  1. `ed640ab` — restore: undo `d5da3e0` code stripping that broke the trunk (Phase D-1)
  2. `19cba89` — feat(game,dialogue): Stage 1 implementation
  3. `6e3f061` — fix(review): adversarial-review findings H1/L1/L3/M2 (Phase F)
  4. `de4ef6e` — test(qa): browser gameplay evidence suite (Phase G)
  5. `ea96194` — fix(qa): type-safe StoryFlag assignment
  6. `121dfbc` — docs: WORKLOG ledger repair + HANDOVER/roadmap reconciliation (Phase H)
- **Branch:** `feat/stage1-seasonal-rhythm` · **Working tree:** clean · **Push status:** **not pushed** (campaign rule: no push/merge without explicit authorization) · **PR:** none opened · **main modified:** no (local commits only)
- **Open PRs #67/#63/#3/#7/#8:** untouched.
- **Security note:** the GitHub token supplied for repository access was used transiently for clone/API checks only, never written to any file, commit, or report; because it was pasted into chat, it should be **revoked/rotated** by the owner.
