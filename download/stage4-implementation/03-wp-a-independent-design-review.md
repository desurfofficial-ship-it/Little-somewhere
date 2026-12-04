# WP-A Independent Adversarial Design Review — Findings & Resolution Record

**Campaign:** Stage 4 (WP-A design gate, directive §11.B)
**Reviewer:** independent read-only reviewer (bounded task; no file modifications; no agent spawning — verified compliance)
**Reviewed:** `02-wp-a-investigation-design-and-schema-proposal.md` at baseline `d9d6ff4` (live repo)
**Verdict:** **APPROVE-WITH-FINDINGS** — Alternative A (schema v15) approved-worthy as specified; implementation to proceed only after the five substantive findings are resolved (all resolved in design revision R1, below) and the owner approves the schema decision.

---

## Findings (reviewer's own verification, live code)

| # | Severity | Finding | Resolution (design R1) |
|---|---|---|---|
| 1 | **BLOCKING** | The stage-turn condition had no Year-2 gate: season-cadence pursuits (Arthur/Mina/Clara) would fire on day 11 of **Year 1**, colliding with unresolved Year-1 lore; acceptance criterion A1 only tested Year-2 worlds, so the planned matrix would pass while the feature misfired. | Turn condition now includes **`yearOfDay(nextDay) >= 2`**; A1 pins "no turn before day 41" for fresh day-1 worlds AND migrated mid-Year-1 saves. |
| 2 | **HIGH** | The echo guarantee was overstated: permanent speaker rows evict at `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` pressure by `importance*100 + createdDay` (`memories.ts:483-500`), so a low-importance stage-turn row could be evicted before its echo ever fires (biography folds the tag, but the echo dies silently). "None rated above LOW" in the risk table was wrong. | Pursuit rows authored at **`importance: 5`** (eviction score dominates all importance ≤ 4 permanents); cap-pressure unit test added (full 14-buffer + 6 permanents at stage-turn insert); A4/D7 wording softened to the honest guarantee: echo fires unless cap-evicted — People card + chronicle carry the milestone regardless. |
| 3 | **MEDIUM** | The witness-hook anchor `actions.ts:290-300` was wrong (that block is the shared-activity completion spread); the everyday-talk commit is `actions.ts:379-405`; `talkedToday` has exactly two production writers (`actions.ts:296`, `relationships.ts:433`); a helper-level hook inside `recordPlayerTalkAffinity` would wrongly leak witnessing to gifts (`actions.ts:4875`) and mail replies (`mail.ts:844`). | Hook lands in **both** `applyDialogueChoice` commit points via one pure helper; explicitly NOT in `recordPlayerTalkAffinity`; new pins: gift does NOT witness / mail reply does NOT witness / shared-activity dialogue completion DOES witness (A4b). |
| 4 | **MEDIUM** | Unaddressed side effect: the stage-turn tag (`pursuit_…`) folds into `npcBiographies.notableTags` (`foldNpcMemoriesIntoBiographies`, `BIOGRAPHY_IMPORTANCE_FLOOR = 2`, `memories.ts:850/884`) and renders verbatim on the People card biography line — garbled machine vocabulary beside the new pursuit line. | Scoped fold exclusion for `pursuit_` tags in the biography fold path; A4c pins that no `pursuit_` tag ever reaches `notableTags` or the rendered biography line. |
| 5 | **MEDIUM** | Missing/partial-field sanitizer semantics were undecided, yet A6 claims "identical state shapes": `sanitizeWorldState` builds an explicit record (unknown keys silently dropped), so a v15 payload missing the field returns `{}` while migrated saves carry `stageStartedDay = max(1, day)` — divergence unless the evaluator's absent-entry default matches. | One rule pinned on both sides: sanitizer returns `{}` on absence; evaluator treats an absent entry as `{ stage: 0, stageStartedDay: <same clamp as the migrator> }`; shape-identity test added. |
| 6 | **LOW** | Test-plan gaps: no save-revision dirtiness test for a pursuit-only change (F-08 precedent exists for almanac/collections/biographies); no same-seam multi-resident ordering test; seam-written memory rows need a deterministic `createdMinute`. | All three added to §5.10 (fragment is prophylactic since pursuit writes co-occur with hashed fields, but protocol step 6 is implemented and tested; wake-minute constant pinned). |
| 7 | NOTE | Determinism verified clean: `advanceToNextDay` is the only production day-writer; the reducer adds no RNG; period math matches `time.ts` / `chronicle.ts` exactly. | — (design unchanged) |
| 8 | NOTE | Architecture consistent: `Partial<Record<ResidentId, …>>` mirrors shipped v13/v14 patterns; "pursuit id derives from the registry" is sound for one-pursuit-per-resident (absent-entry default covers a future 11th resident without migration). | — (design unchanged) |
| 9 | NOTE | Chronicle classification sufficient and dedupe-safe: adding `'mem_pursuit_'` to `CHRONICLE_PREFIXES` is enough for the golden producer scan; stage ids unique per resident+stage; cap-512 refusal unreachable at this growth rate. | — (design unchanged) |
| 10 | NOTE | Scope clean (matches §8 Stage 4 workstream 1 verbatim; no canonical Stage 3 absorption); file list verified complete; `dialogueContext.ts` needs no change; only copy risk: final-stage labels implying future content. | Copy discipline note added to §7; "planning #3" / "a new one begun" drafts replaced with strictly ongoing-practice labels. |

---

## Resolution record

- All five substantive findings (1–5) plus the LOW test gaps (6) and the copy note (10) are **incorporated into the design document (revision R1)** — the proposal text now carries R1 markers at each changed clause.
- Findings 7–9 required no change (reviewer-verified clean).
- **Reviewer's verdict applies:** Alternative A (schema v15) is approved-worthy as specified. Per the campaign directive, the schema decision remains the explicit owner approval gate — see the gate presentation in the campaign response (report 02 §6).

## Honest scope of this review

This is a DESIGN-stage review (directive §11.B: challenge proposed architecture, gameplay value, scope, edge cases, performance, save compatibility, regression risks). The implementation-stage adversarial review (directive §11.F) remains a separate, required gate after WP-A implementation and verification.
