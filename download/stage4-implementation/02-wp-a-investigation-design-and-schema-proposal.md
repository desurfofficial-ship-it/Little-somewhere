# WP-A — Year 2+ Resident Pursuits: Investigation, Design Gate & Schema Proposal

**Campaign:** Stage 4 — Year 2+ Living World (WP-A..WP-D)
**Baseline:** `origin/main` = `d9d6ff4` (verified live, Part I of report 01)
**Status:** DESIGN GATE — investigation complete, 11-field proposal below, **schema decision presented for explicit owner approval; no implementation has begun**
**Owner role:** single implementation owner (this campaign); independent design review recorded in report 03 — **verdict APPROVE-WITH-FINDINGS; findings 1–5 RESOLVED in revision R1 below**

---

## 1. Existing-system investigation (evidence, `file:line` against `d9d6ff4`)

### 1.1 The gap (re-verified live, not carried from the investigation report)

- `rg -in "pursuitStage|lifeChapter|residentPursuit" src/game/ src/scene/ src/components/` → **0 matches**. No persisted resident-side growth state exists anywhere.
- The 6 Year-1 storylines are **terminal** (`storylines.ts:625-626` — completion pins `status` and cooldowns apply only pre-completion); epilogue topics retire once told (`dialogue/events/epilogues.ts`).
- Roles, `favoriteThing`, schedules and personalities are static for Years 2+ (`residents.ts` `RESIDENTS` registry; only 3/10 residents carry Stage-1 `seasonalSchedule` overrides and 8/10 carry `onlySeasons` activity extras — no year dimension anywhere).
- Per-resident persisted containers today (`types.ts:935-1015`): `residents: Record<ResidentId, ResidentProgress>` (5 fixed fields, `types.ts:430-436`), `npcMemories` (14-slot buffer, 6-permanent cap, eviction folds into `npcBiographies`), `npcBiographies` (durable, **display-only by contract**), `playerRelations`, and the generic `sideFlags: Record<string, boolean|number|string>` (`types.ts:966`).

### 1.2 The insertion points (all shipped, test-pinned)

| Capability | Evidence | Reuse verdict |
|---|---|---|
| **Single day seam** | `advanceToNextDay` is the only production day-writer (`storage.ts:970`); it already hosts the biography fold (`:1006-1008`), day-scoped sideFlags GC (`:1016`), the annual almanac roll (`:1021-1027`, idempotent, crash-retry-safe, zero RNG), and nightly garden growth (`:1052-1056`) | Pursuit stage-turn evaluation sits beside the almanac roll — the exact pattern Stage 2 shipped |
| **Year/season math** | `yearOfDay(day)` (`chronicle.ts:390-393`); 40-day years, 10-day seasons (`time.ts:7`, `time.ts:43-45`); linear period index `floor((day-1)/N)` is pure | Boundary detection is a pure integer comparison; no new time concepts |
| **Witness/presence verb** | The talk commit sets `met: true, talkedToday: true` on the resident record (`actions.ts:290-300`) | One-line witness hook in the same immutable write |
| **Speaker-side memory factory** | `createNpcMemoryEntry(params)` (`memories.ts:240-290`) — pure, explicit provenance/retention/tags/detail | Stage-turn rows reuse it verbatim (retention `'permanent'`, provenance `'firsthand'`, tag `pursuit_<id>_stage_<n>`) |
| **Journal+chronicle append through the classification table** | `appendJournalMemoryRow(world: Pick<WorldState,'memories'|'chronicle'>, row)` (`chronicle.ts:273-304`) — pure, composable, dedupe-safe | Stage-turn milestone rows append via this helper; the new `mem_pursuit_` family must join the fail-loud classification table (`chronicle.ts:59-77` CHRONICLE_PREFIXES; golden-table test `chronicle.test.ts` scans producers and fails on unclassified ids) |
| **Echo dialogue pattern** | `dialogue/everyday/sharedVisitEcho.ts` — `makeSimpleTopic` (`dialogueEngine.ts:669`) + `requiresNpcMemory {tags, unmentionedOnly}` gating + `markMemoryTagsMentioned` retirement + the engine's exact-eventId surfacing fallback; registered at the append-only tail (`dialogue/index.ts`); golden snapshot `scripts/dialogue-topics-golden.json` (160 topics) pinned by `dialogueRegistry.test.ts:52+` | Stage-turn echoes are gated on the speaker's own stage-turn memory row — **zero new condition vocabulary needed**; golden regen 160 → N with written justification |
| **People-card read-side** | `journal.ts:1003-1034` builds the met-resident card from `deriveResidentChapter` (`emergentStories.ts:354-402`) + `biographyLine` (`:1009`); rendered by `JournalDrawer.tsx` | One derived pursuit line joins the same block — read-only, derive-always, no persisted UI state |
| **Schema-bump machinery** | 10-step protocol (`docs/architecture/master-architecture/07` §2): types field → migrator → sanitizer → save-revision fragment → version bump → doc 06 ownership → full gates; guard-test-first (`migrations-guard.test.ts`); v13→v14 migrator precedent (`migrations.ts:3304`), chain step (`:3608`), sanitizer wiring (`:2117-2152`), fingerprint fragment precedent = almanac (`storage.ts:522-538`) | WP-A follows the protocol step-for-step if v15 is approved |
| **Save budget** | Save-size gate: day-1000 high-activity 102,053 B < 256,000 (60.1% headroom, Stage 3 record) | A 10-resident pursuit record is ≈ 450–500 B worst case — no gate risk |

**Conclusion of 1.1/1.2:** every mechanical ingredient WP-A needs is shipped and pinned. The missing piece is exactly one thing: **a compact persisted per-resident growth record**, plus authored content that reads through the existing echo/People-card/chronicle surfaces.

---

## 2. Problem definition (player-facing)

After the Year-1 storylines and LR arcs complete, all 10 residents repeat identical routines forever. A player who loved Year 1 returns to Year 2 and finds a replay: Pip's zine is "Issue #1" forever, nobody finishes anything new, nobody grows, and the only year-differentiated surface is one Journal card. This is the single largest gap against the Stage 4 mission ("residents whose lives develop meaningfully over extended play") and against blueprint Pillar 4 ("Residents With Long-Term Lives", `LIFELONG-WORLD-DESIGN.md:129-139`), which names the missing capability verbatim: *"evolving personal pursuits (Pip publishing seasonal zine editions, Arthur restoring community instruments, Mina cultivating heirloom varieties…)"*.

Ties to doc 02 weakness register: the "Year-1-only world" family (Stage 1 closed the festival lock; the resident-growth half remained open, explicitly mapped to Stage 4 in `MASTER-ROADMAP.md` §6 Pillar 3 and §8 Stage 4 workstream 1).

---

## 3. The seven required design decisions (campaign directive Phase 2)

**D1. Can existing resident state support pursuits?** Partially. `ResidentProgress` is a fixed 5-field record with no room and a strict mirror-test surface (`cottage.test.ts` et al. pin its shape). `npcMemories`/`npcBiographies` are memory-projection stores (eviction; display-only contract) — wrong durability semantics for progression state. `sideFlags` *can* carry it (GC only prunes `needDone_*`/`gardenShare_*` keys, `migrations.ts:195-219`; strings survive `sanitizeSideFlags`, `migrations.ts:1180`).

**D2. Is a schema change genuinely necessary?** **Yes — recommended.** The authoritative blueprint prescribes the home for this state: *"Compact per-resident `lifeChapters` / `pursuitStage` records … rather than dozens of scattered `sideFlags`"* (`LIFELONG-WORLD-DESIGN.md:136` and §5.2 #3 at `:244`). The sideFlags route is viable (§6, Alternative B) but builds new permanent gameplay on the untyped container that X-03 explicitly plans to replace with typed registries, needs packed-string encoding, and has no per-field sanitizer. One additive structured field is the smaller long-term risk. **This is the campaign's explicit schema approval gate — see §6.**

**D3. Can existing memory and dialogue systems be reused?** Yes, entirely. Each stage turn writes (a) one speaker-side permanent memory row (tag `pursuit_<pursuitId>_stage_<n>`) — the echo gate reuses the proven `requiresNpcMemory {tags, unmentionedOnly}` machinery with zero new condition vocabulary; and (b) one chronicle-classified player-facing milestone row via `appendJournalMemoryRow`. Both flows are already test-pinned end to end.

**D4. How do pursuits progress deterministically?** Stage turns evaluate only inside `advanceToNextDay` via a pure reducer: **`yearOfDay(nextDay) >= 2`** (R1, review finding 1 — no turn can fire before day 41) AND `periodIndex(nextDay) > periodIndex(record.stageStartedDay)` where `periodIndex = floor((day-1)/10)` (season cadence) or `/40` (year cadence), AND the current stage has a witnessed beat (`beatWitnessedDay >= stageStartedDay`). Zero RNG, zero `Date.now()`, zero new time sources. Twin-replay determinism is test-pinned (the seam change joins the existing `longrun_stress.ts` discipline).

**D5. How do residents avoid becoming repetitive or predictable?** Each pursuit is an authored registry def with 3 stages of *qualitatively different* content (not numeric increments): the People-card line changes, a NEW echo topic exists per turn (each authored once per stage per the golden protocol — nothing procedural), and the chronicle row records the milestone. Nothing loops numerically; final stages are **ongoing practice** states, never completion cliffs (Principle A).

**D6. How does progression remain meaningful without becoming a grind?** Advancement is gated on **presence, never absence** (Principle B): a stage turns only when the player has talked with the resident during the stage (the witness hook), and if the player is away the pursuit simply waits — no decay, no deadline, no loss, no counter shown. There is nothing to optimize: no yield, no score, no streak. The People card shows a qualitative "This season: …" line, never progress numbers.

**D7. How do returning players discover what has changed?** Three surfaces, all persistent: (a) the People-card pursuit line (current stage label, always readable); (b) the stage-turn echo, which fires on the next conversation whenever it happens (permanent speaker memory + `unmentionedOnly` — a returning player hears about Issue #2 months later, honestly phrased season-neutral); (c) the chronicle milestone row, which carries the existing "Kept in the neighborhood record" marker in the Memories tab and joins the durable neighborhood record.

---

## 4. Proposed solution (concise design statement)

**A registry-first pursuit system that reuses the Stage-2 seam architecture:**

1. **Registry** (new `src/game/residentPursuits.ts`): one authored pursuit per resident (`Record<ResidentId, ResidentPursuitDef>`), each with `cadence: 'season' | 'year'` and 3 authored stages. Stage 0 is the Year-1 baseline continuation; stages 1–2 are the Year 2+ turns. Final stages are ongoing-practice states (no cliff).
2. **State** (schema v15 — §6): `residentPursuits: Partial<Record<ResidentId, ResidentPursuitState>>` where `ResidentPursuitState = { stage, stageStartedDay, beatWitnessedDay? }`. The pursuit id is NOT persisted (it derives from the registry — one pursuit per resident).
3. **Reducer** (pure, in the same module): `evaluatePursuitStageTurns(state, nextDay)` — returns updated `{ residentPursuits, npcMemories, memories, chronicle }`; called from `advanceToNextDay` beside the almanac roll. Turn condition (**R1, review finding 1**): **`yearOfDay(nextDay) >= 2`** AND boundary crossed AND `beatWitnessedDay >= stageStartedDay`. On turn: advance stage, write speaker memory row (permanent, **importance 5** — R1 finding 2, dominates all importance ≤ 4 permanents in the cap-eviction score), firsthand, tagged), append chronicle milestone row (`mem_pursuit_<residentId>_stage_<n>` classified family), reset witness.
4. **Witness hook** (**R1, review finding 3** — corrected anchor): sets `beatWitnessedDay = world.day` inside **both commit points of `applyDialogueChoice`** — the shared-activity dialogue-completion spread (`actions.ts:291-299`) and the everyday-talk commit (`actions.ts:379-405`, where `talkedToday` is written) — via one pure helper; **NOT** inside `recordPlayerTalkAffinity` (the gift path `actions.ts:4875` and mail replies `mail.ts:844` route through it and must not witness). Talk and shared-activity dialogue completions witness; pure gift-giving and mail replies deliberately do not in this bounded slice (tests pin all four behaviors).
5. **Read-sides:** People-card pursuit line (derived, `journal.ts` next to `biographyLine`; rendered in `JournalDrawer.tsx`) — shown only for met residents, no numbers; stage-turn echo topics (new `dialogue/everyday/pursuitEcho.ts`, append-only tail, gated on the speaker's own stage-turn memory row, `unmentionedOnly`, single warm choice retiring the memory). **R1 (review finding 4):** `foldNpcMemoriesIntoBiographies` must NOT fold `pursuit_` tags into `npcBiographies.notableTags` — the machine-shaped echo gate key would otherwise render verbatim on the biography line beside the new pursuit line (scoped exclusion in the fold path, `memories.ts` `BIOGRAPHY_IMPORTANCE_FLOOR` block).
6. **Content:** 10 authored pursuits continuing existing lore — Pip's zine Issue #2 (year), Arthur's community instrument restoration (season), Mina's heirloom cross-pollination (season), Clara's seasonal oven tradition (season), Sora's small songbook (year), Toby's four-season sketchbook (year), Nora's almanac margin chronicle (year), Jun's route ledger (year), Barnaby's plaza upkeep anniversary (year), Rowan's orchard grafting boughs (year). All dialogue authored per `skills/cozy-character-dialogue/SKILL.md` (voice fingerprints, zero hyphens, epistemic honesty — the resident speaks only of their own pursuit).

**Explicit non-goals (this slice):** no personality drift, no relationship decay, no aging, no departures, no new residents, no procedural dialogue, no schedule shifts (the `seasonalSchedule`/candidate system stays untouched — zero regression surface on the RNG-pinned activity selection), no almanac shape change, no new condition vocabulary.

---

## 5. 11-field implementation proposal (doc 03 §8 template)

**5.1 Existing-system investigation** — §1 above (all `file:line` verified live at `d9d6ff4`). Doc 06 contract fields touched: new v15 field `residentPursuits` (cross-layer portion of `WorldState`, types.ts owner boundary). Doc 05 edges: storage → residentPursuits (new), actions → residentPursuits (witness write), journal/JournalDrawer read-side.

**5.2 Problem definition** — §2 above (doc 02 "Year-1-only world" family, Stage 4 half).

**5.3 Proposed solution** — §4 above; advances MASTER-ROADMAP §8 Stage 4 workstream 1 (pursuit chapters).

**5.4 Alternatives considered** — see §6 (Alternative A v15 structured field — recommended; Alternative B sideFlags packed values — viable, not recommended; Alternative C fully derived state from chronicle/topicHistory — rejected: derivation chains through conversational bookkeeping (`topicHistory[lastTopicByResident[id]].lastSeenDay`) are fragile, cap-coupled, and encode state into reads).

**5.5 Architecture & interfaces** — new subsystem `residentPursuits` owned by the simulation/persistence owner (doc 04 cell: game simulation — same owner as storage seam systems, no cross-team surface); doc 06 §1 table gains the `residentPursuits` row (same PR, protocol step 8); no shared-contract signature changes (the reducer's inputs/outputs are internal to `src/game`).

**5.6 Files affected** —

| File | Change | Ownership |
|---|---|---|
| `src/game/types.ts` | `ResidentPursuitState` interface + `WorldState.residentPursuits` (additive) | shared contract (protocol step 3) |
| `src/game/migrations.ts` | `migrateV14ToV15` (backfill stage 0 / `stageStartedDay = max(1, day)`), `sanitizeResidentPursuits`, fresh-world default, `CURRENT_SCHEMA_VERSION = 15`, chain step | persistence owner |
| **NEW** `src/game/residentPursuits.ts` | `PURSUITS` registry (10 defs), `evaluatePursuitStageTurns` (pure), `applyPursuitWitness` (pure), `derivePursuitLine` (read-side) | new module, single owner |
| `src/game/storage.ts` | `advanceToNextDay` reducer call (beside almanac roll) + `computeWorldSaveRevision` fragment (almanac pattern, `:522-538`) | persistence owner |
| `src/game/actions.ts` | witness hook inside BOTH `applyDialogueChoice` commit points (`:291-299` + `:379-405`) via one pure helper; NOT in `recordPlayerTalkAffinity` (gift/mail must not witness) | actions owner |
| `src/game/memories.ts` | `pursuit_` tag exclusion in the biography fold (`foldNpcMemoriesIntoBiographies`, `BIOGRAPHY_IMPORTANCE_FLOOR` block) — R1 finding 4 | memories owner |
| `src/game/chronicle.ts` | `mem_pursuit_` joins `CHRONICLE_PREFIXES` (milestone tier) | chronicle owner |
| `src/game/journal.ts` | `derivePursuitLine` call on the People card (next to `biographyLine`) | journal owner |
| `src/components/JournalDrawer.tsx` | render the pursuit line on the met-resident card | UI owner |
| **NEW** `src/game/dialogue/everyday/pursuitEcho.ts` + `src/game/dialogue/index.ts` tail | 20 echo topics (10 residents × 2 turns), append-only | dialogue owner |
| `scripts/dialogue-topics-golden.json` + justification | golden regen 160 → 180 | dialogue owner |
| Tests (new/extended) | see §7 | — |

**5.7 Dependencies** — upstream: none beyond merged `d9d6ff4` (verified §II.2 of report 01). Downstream: WP-D reuses the echo-tail regen pattern; WP-C touches the same JournalDrawer card (sequential, managed). **Schema-bump required: YES (Alternative A)** — protocol §2 steps 1-10, including the doc 06 register entry and duplicate-version guard.

**5.8 Risks** —

| Risk | Assessment | Mitigation |
|---|---|---|
| Save-size regression | ≈450–500 B worst case (10 residents × 3 numbers, short keys); gate headroom 60.1% | re-run `save_size_measurement.ts` gate at verification |
| Migration data loss | backfill is stage 0 everywhere — no read of old data can corrupt it; preserve-if-present pattern | `migration-v15` round-trip + idempotence + double-apply tests (Stage 2 protocol) |
| Determinism regression at the seam | reducer is pure; but the seam now allocates (immutable writes) only when a turn actually fires (rare, ≤10/year) — hot path unchanged | twin-replay `longrun_stress.ts --quick` at verification |
| RNG-order drift in activity selection | none — simulation/activity code untouched | no new RNG draws anywhere in WP-A |
| **Stage-turn echo evicted before firing (R1, review finding 2 — HIGH)** | permanent rows evict at `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` pressure by `importance*100 + createdDay` (`memories.ts:483-500`); a low-importance pursuit row could be evicted before its echo ever fires | pursuit rows authored at `importance: 5`; cap-pressure unit test (full 14-buffer + 6 permanents at stage-turn insert); **honest guarantee: the echo fires unless cap-evicted — the People-card line and the chronicle milestone carry the milestone regardless** (A4 wording reflects this) |
| Dialogue voice drift / omniscience | echoes speak only of the resident's own pursuit (firsthand by construction); zero-hyphen enforced | skill checklist + `dialogueRegistry.test.ts` + swap test during authoring |
| Checklist-ification (Pillar 6) | People card shows qualitative labels, never numbers; no deadlines, no counters | copy review at implementation; acceptance criterion E5 |
| Golden-tail collisions with WP-D | WP-A and WP-D both append topics — single append-only tail, one regen per merge; WP-D starts after WP-A verification (sequential campaign) | sequential execution per directive §12 |

**5.9 Acceptance criteria** —

- **A1** Year-2+ worlds: each pursuit advances exactly at its cadence boundary, and only when a talk happened during the stage (unit: boundary matrix × witnessed/not-witnessed). **No turn fires before day 41 in any world (R1 finding 1 — pinned for fresh day-1 worlds AND migrated mid-Year-1 saves).**
- **A2** Never-punish: unwitnessed stages hold indefinitely; no state ever regresses or expires (unit: 3-year absence simulation, no decay).
- **A3** People card: pursuit line renders for met residents with the current stage's qualitative label; absent/unmet residents show nothing; no numbers anywhere.
- **A4** Echoes: one new echo per stage turn, gated on the speaker's own memory row, retired after the warm choice (`unmentionedOnly` + `markMemoryTagsMentioned`), zero hyphens, swap-test-clean. **Honest guarantee (R1 finding 2): the echo fires unless its memory row was cap-evicted under `MAX_PERMANENT_MEMORIES_PER_RESIDENT` pressure (mitigated by `importance: 5` + a pinned cap-pressure test); the People-card line and the chronicle milestone carry the milestone in all cases.**
- **A4b (R1 finding 3)** witness semantics pinned: everyday talk witnesses; shared-activity dialogue completion witnesses; gift giving does NOT witness; mail replies do NOT witness.
- **A4c (R1 finding 4)** no `pursuit_` tag ever reaches `npcBiographies.notableTags` or the rendered biography line (fold-exclusion test).
- **A5** Chronicle: every stage turn produces exactly one `mem_pursuit_` row (dedupe-safe, classified; the golden classification test stays green).
- **A6** Migration: v14 → v15 round-trip, idempotence, double-apply, future-version refusal all green; fresh worlds and migrated saves produce identical state shapes.
- **A7** Determinism: twin-replay stress byte-identical; all existing 1,625 tests + new suites green; `tsc`/build/boundaries green; save gate PASS with headroom.
- **A8** Browser: the §12 scenario-1 evidence executes (Year-2 crafted world → People card line matches registry; echo fires on meeting and retires; nothing repeats).

**5.10 Testing plan** —

- NEW `src/game/residentPursuits.test.ts`: registry integrity (10 residents × 3 stages, unique ids, cadence validity), turn matrix (season/year × witnessed × boundary), witness hook purity, no-absence-decay, chronicle row shape, People-card line derivation, no-cliff (final stage stable), double-turn idempotence (seam crash-retry).
- NEW migration tests (extend `migrations-guard.test.ts` discipline): v14→v15 backfill, preserve-if-present, sanitizer clamping (bad stage/day/beat values), duplicate-version guard; **shape-identity test (R1 finding 5): a v15 payload missing the field and a migrated v14 payload produce identical evaluator-visible state — sanitizer returns `{}` on absence; the evaluator's absent-entry default is `{ stage: 0, stageStartedDay: <the same clamp the migrator uses> }`; one rule pinned on both sides**.
- **Save-revision dirtiness (R1 finding 6):** a pursuit-record-only change dirties `computeWorldSaveRevision` (mirrors the F-08 precedent tests for almanac/collections/biographies; the fragment is prophylactic since pursuit writes co-occur with hashed fields, but it is protocol step 6 and is tested).
- **Same-seam multi-resident ordering (R1 finding 6):** several stage turns on one seam compose deterministically (memory/chronicle append order pinned).
- **Deterministic row metadata (R1 finding 6):** seam-written memory rows carry a pinned `createdMinute` (the wake-minute constant from `time.ts`), never wall-clock derived.
- Echo test (`pursuitEcho.test.ts`): gating on memory tag, retirement, priority arithmetic (base 14 + context boost ≤ 5 band, mirroring `sharedVisitEcho`), non-firing for unmet residents.
- Golden: count 160 → 180, tail pin, justification entry; zero-hyphen scan.
- Seam integration: `advanceToNextDay` with a crafted Year-2 world (twin replay); save-size gate re-run; full gate battery per directive §11.E.

**5.11 Integration requirements** — schema register entry (doc 06) in the same PR; branch `feat/stage4-wpa-resident-pursuits` off `d9d6ff4` (protocol step 2); guard tests land before implementation (§3 guard-test-first); CI gates (test + lint + build + boundary) must pass; adversarial review per directive §11.F before any PR; WORKLOG Entry 102 + HANDOVER + MASTER-ROADMAP §5/§8/§6-Pillar-3 updates at package completion (6-state vocabulary only).

---

## 6. THE SCHEMA DECISION (explicit approval gate — campaign directive: "Do not implement a migration until its necessity and design have been explicitly approved")

**Existing schema and relevant structures** (verified live):

- `WorldState` (`types.ts:935-1015`) at `CURRENT_SCHEMA_VERSION = 14` (`migrations.ts:157`). The v14 block added `collections` / `chronicle` / `almanac` / `npcBiographies` with the full protocol machinery (migrator `migrations.ts:3304`, chain step `:3608`, sanitizers wired `:2117-2152`, fingerprint fragments `storage.ts:522-538`, fresh defaults `:403-415`).
- Candidate containers evaluated: `ResidentProgress` (fixed 5-field record, `types.ts:430-436`), `npcMemories` (evicting buffer), `npcBiographies` (durable but **display-only by contract**, `types.ts:905-921`), `sideFlags` (untyped generic, GC-safe for non-day keys, `migrations.ts:195-219`).

**Proposed change (Alternative A — RECOMMENDED):**

```ts
// types.ts — additive
export interface ResidentPursuitState {
  /** Index into the resident's authored pursuit stages (0 = Year-1 baseline). */
  stage: number;
  /** In-game day the current stage began (≥ 1). Never decreases. */
  stageStartedDay: number;
  /** Last in-game day the player talked with the resident during the current stage. */
  beatWitnessedDay?: number;
}
// WorldState — additive member
residentPursuits: Partial<Record<ResidentId, ResidentPursuitState>>;
```

`CURRENT_SCHEMA_VERSION` 14 → 15; `migrateV14ToV15` backfills stage 0 / `stageStartedDay = max(1, saveDay)` for all 10 residents (Year 2+ saves begin their new chapters at load — honest, nothing manufactured, no history fabricated); `sanitizeResidentPursuits` clamps to registry-valid values; fresh-world default seeds stage 0 at day 1; fingerprint fragment follows the almanac pattern.

**Migration implications:** additive-only; preserve-if-present; no data is read from v14 payloads to construct pursuit state (immune to legacy-shape drift); backfill is idempotent and crash-retry-safe by construction (Stage 2 protocol). Old saves migrate once at next load; export/import round-trips carry v15; future-schema refusal unchanged.

**Save compatibility:** v14 payloads load via the chain (`migrateWorldState`), v15 payloads load directly, pre-v13 payloads walk the existing chain. Save-size +≈500 B worst case (60.1% headroom). No tombstone/backup behavior change.

**Alternative B (no bump — viable, NOT recommended):** two keys per resident in `sideFlags` (`pursuit_<id>` = `${stage}|${stageStartedDay}|${beatWitnessedDay ?? ''}`, `pursuit_seen_<id>` = day) — survives GC and the string-preserving sanitizer, participates in the fingerprint automatically. Evaluated on the directive axes: worse correctness (no type safety, string-encoding fragility), worse maintainability (the blueprint explicitly prescribes against scattered pursuit sideFlags at `LIFELONG-WORLD-DESIGN.md:136`; X-03 plans to retire untyped sideFlags), worse extensibility (every future reader re-parses strings), equal runtime cost, equal testing difficulty minus the migration work. Compatible either way; switching B→A later is itself a schema bump with backfill-from-strings (strictly worse than doing A now).

**Tests required:** §5.10 (migration block is gate-first per protocol).

**Risks:** §5.8 — none rated above LOW; the dominant risk of A is procedural (protocol discipline), the dominant risk of B is architectural (permanent state on a deprecated container).

**Recommendation:** **Approve Alternative A (v15).** The blueprint prescribes it, the machinery is proven, the cost is one bounded additive migrator, and the state is the stage's single schema decision (per the Stage 4 investigation §10).

> **GATE:** Per the campaign directive ("The schema decision, if required, remains an explicit approval gate"), WP-A implementation starts ONLY after the owner explicitly approves Alternative A (or selects Alternative B). The remaining packages (WP-B/C/D) require no schema decision and are sequenced after WP-A per the campaign's sequential-execution rule.

---

## 7. Content plan (authored at implementation, after gate)

10 pursuits × 3 stages; stage 0 = honest continuation of shipped lore; stages 1–2 = the Year 2+ turns. Draft registry (labels indicative; final copy authored under the dialogue skill with swap-test + zero-hyphen checks):

| Resident | Pursuit | Cadence | Stage 1 (first turn) | Stage 2 (second turn) |
|---|---|---|---|---|
| Pip | Willow Lane Zine, Issue #2 | year | collecting neighbor stories | Issue #2 out on the bakery counter |
| Arthur | Community instrument restoration | season | bench project phase: the bell escapement | the restored piece joins the plaza |
| Mina | Heirloom cross-pollination | season | pairing beds for seed stock | the heirloom variety takes root |
| Clara | Seasonal oven tradition | season | testing one seasonal bake per season | the rotation becomes a lane fixture |
| Sora | A small songbook of lane melodies | year | gathering melodies at dusk | the songbook bound and shelved |
| Toby | Four-season sketchbook | year | sketching the season's small things | the sketchbook full, kept on the shelf |
| Nora | Almanac margin chronicle | year | pressing this year's leaves and notes | the annotated almanac returns to the shelf |
| Jun | Route ledger, year two | year | a steadier route rhythm | the ledger's first full year closed |
| Barnaby | Plaza upkeep anniversary | year | a quiet repair roster | the lane marks a neat year of upkeep |
| Rowan | Orchard grafting boughs | year | grafting new boughs on the north side | the grafted boughs settling into the orchard row |

*Copy discipline (R1, review finding 10 note): final-stage labels describe ongoing practice only — never phrases promising specific future content (no "planning #3", no "a new one begun").*

Every pursuit satisfies: continues shipped lore (storylines/LR arcs, blueprint §5.2 examples); the resident speaks only firsthand about their own pursuit; zero competition, currency, deadlines, or completion anxiety; final stages are ongoing practice.

---

*This document stops at the schema approval gate. No branch, commit, push, or PR has been created. WP-A implementation begins immediately upon the owner's schema ruling, followed by the verification + adversarial-review gates of directive §11.E–F.*
