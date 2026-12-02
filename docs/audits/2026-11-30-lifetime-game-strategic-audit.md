# Lifetime Game Strategic Audit — Strategic Reference (2026-11-30)

> **STRATEGIC REFERENCE.** This document is the repository's curated integration of the **Lifetime Game Strategic Audit** (final, 2026-11-30). The complete audit record — all sections A–Y, with full tables, evidence, industry research and reasoning — is preserved verbatim at [`docs/audits/Lifetime-Game-Strategic-Audit-2026-11-30.pdf`](Lifetime-Game-Strategic-Audit-2026-11-30.pdf). Per `docs/MASTER-ROADMAP.md` §10, the roadmap conclusions of this audit are integrated into `docs/MASTER-ROADMAP.md` (§5 current milestone, §8 strategic sequence); this file is the durable strategic companion and the pointer to the full evidence. Where this digest and the live repository disagree, **the live repository wins** — re-verify before acting.

**Audit basis:** `main @ 516bf16` (2026-11-29 18:17 UTC; 312 commits; 237 source files; 106,886 lines). Method: 7 parallel audit tracks; suite executed (1,116 tests: 1,115 pass, 1 fail); typecheck executed (11 errors); production build executed (failed); headless gameplay observation at the last-known-good commit `056c3b0`; 33 cited industry sources opened.

---

## 1. Executive verdict

Little Somewhere is no longer a prototype: a genuinely playable, persistent, deterministic cozy neighborhood life simulation (10 hand-authored residents, five visitable interiors, 105→110 dialogue topics across 28 modules, six branching storylines, gossip physics, fishing/photography/gardening/cooking/community projects, procedural audio, `WorldState` v13 with reconstructive sanitizer, 1,116 tests at audit time). The code is faithful to its stated identity to an unusual degree — no currency, no grind loop, no login pressure, no quest-dispenser NPC, all structurally tested.

The audit's three material gaps: **(1) trustworthy delivery** — at the audited commit, `main` was broken (a committed 11-byte `PLACEHOLDER` had replaced the 1,950-line app shell) and the gate system could not see it (test glob covers `src/game`+`src/scene` only; zero app-shell/component tests); **(2) lifetime-scale foundations** — memory caps (14/6), journal cap (96, prepend-eviction), and tier ladders that exhaust within ~20–40 in-game days; **(3) a discovery layer that is half-built but dormant** — the audit's central insight is that the repo already contains an *accidental discovery architecture* (deterministic exploration registry, seven dormant emergent-story seed generators, a ~70-field dialogue condition DSL, gossip producing player-specific variation for free), so the cheapest path to the ambition is to **activate and consolidate what exists rather than build new engines**.

**Strategic conclusion: depth before size.** No feature work is safe on a red, self-reported trunk; a lifetime game that forgets is a contradiction; and discovery should come from existing systems before any new world.

## 2. Baseline vs. live repository — reconciliation record

The audit's findings were produced at `516bf16`. The live repository has since moved. Reconciliation verified directly against `origin/main` (documentation agent, 2026-11-30):

| Audit finding (@ `516bf16`) | Live state (@ `03a9491`) | Status |
| :--- | :--- | :--- |
| `main` broken: `src/App.tsx` = 11-byte `PLACEHOLDER`; tsc 11 errors; build fails (F-01) | App shell restored (1,947 lines); **PR #57 "Trusted Trunk" merged 2026-11-29**; tsc clean; build green | **CLOSED — verified** |
| Gate blind spot: no app-shell tests; CI used `npm install --legacy-peer-deps`; dual lockfiles (F-02) | `src/app-shell.test.ts` (7 structural integrity tests, dedicated CI step, included in `npm test`); `npm ci` in both workflows; `bun.lock` removed; `packageManager: npm@11.19.1` | **CLOSED — verified** |
| Dead dependencies `@google/genai`, `express`, `dotenv`, `motion` (F-05, in step-1 scope) | Still present in `package.json` (grep-verified 2026-11-30) | **OPEN — residual** |
| Strict TypeScript not enabled (F-03, P1 follow-up) | `tsconfig.json` has no `strict` | **OPEN — as expected** |
| Documentation drift (F-04: README 9→10 residents; GDD numeric claims; ROADMAP header; CHANGELOG backfill) | PR #57 fixed ARCHITECTURE, ROADMAP header, CHANGELOG `[0.13.0]` (PRs #41–#56); README + GDD numeric claims reconciled in this documentation pass | **CLOSED by this pass** |
| Tests "1,116" (1,115/1,116 at audit commit) | **1139/1139 pass** (1,132 game+scene + 7 app-shell), tsc clean, build green, CI green on main (both workflows) — independently executed 2026-11-30 | **Current truth** |
| Dialogue topics 105 | 110 (LR-6 Barnaby added 5; golden snapshot) | **Current truth** |
| LR-6 Barnaby "roadmap recommends next, design-first" (X-06 pilot) | **Implemented and merged** — proposal `27-lr6-barnaby-proposal.md` + implementation (PR #56, 2026-11-29), the first exterior LR activity. Do not resurrect; the content-**pipeline** hardening itself (X-01/X-02/X-03) remains open | **SUPERSEDED — merged** |
| Emergent story seeds dormant (`deriveEmergentStorySeeds` no production consumer) | Still true (grep-verified 2026-11-30 — only its test file references it) | **Holds — Depth Before Size basis** |
| Season-blind resident schedules; year counter unconsumed | Still true (`residents.ts` zero season conditions) | **Holds** |
| `REGIONS` single-entry placeholder | Still true (`worldMap.ts:48`) | **Holds** |

## 3. Capability framework (audit Table F1) — what each stage unlocks

| Stage | What must be true | What it unlocks |
| :--- | :--- | :--- |
| 0. Trusted trunk | main builds and boots; gates cover the app shell; `npm ci` with one lockfile; strict TS incrementally | Everything: no feature work is safe on a red trunk |
| 1. Truth restored | Documentation reconciled to code; single status vocabulary | Reliable agent-driven development |
| 2. Depth before size | Everyday variety (seasonal topics, Rowan slice pool, wired emergent seeds); mastery consequences; seasonal rotation in existing registries | Session-to-session renewal without world growth |
| 3. Memory that lasts | Journal milestone shelf beyond the 96 cap; NPC biographical memory compaction tier; year-counter first consumers | Multi-year saves become meaningful |
| 4. Welcome and portability | Absence-aware return digest; save export/import; `navigator.storage.persist()`; PWA installability | Returning-player lifecycle; device migration; eviction survival |
| 5. Discovery layer | Consolidated `DiscoveryDefinition` registry extending `exploration.ts`; condition-gated hidden interactions; mystery chains | The unexpected-world identity and word-of-mouth sharing |
| 6. Pipeline maturity | Content-pack schema and validation; registry consolidation; migrations split per-version; content versioning | Content velocity for a small team |
| 7. Expansion capability | Region-scoped registries, per-region world modules; then a first second-neighborhood slice | District growth as ecosystems |
| 8. Long-term evolution | Recurring traditions and festivals with return calendars; community cadences; resident life-arcs | The lifetime game as intended |

## 4. Dependency-ordered development sequence (audit Table W1) — status as of 2026-11-30

The authoritative execution order; integrated as `docs/MASTER-ROADMAP.md` §8. Dependency logic, not calendar. Steps 3 and 4 may proceed in parallel under different owners once step 2 lands (disjoint subsystems per the ownership matrix). Step 7 must not start until step 6's pilot has exercised the pipeline at least once.

| # | Step | Contents | Status (2026-11-30) |
| :--- | :--- | :--- | :--- |
| 1 | **Trusted Trunk — Reliability Gate Closure** (P0) | F-01 + F-02 + F-05: restore App.tsx; shell smoke gate; `npm ci`; single lockfile; dead-dep removal | **MERGED (PR #57, 2026-11-29) + core gate independently verified.** Evidence: 1139/1139 tests incl. 7 app-shell; tsc clean; `vite build` green; CI green on `main` (both workflows); `bun.lock` removed; `npm ci` reproducible. **Known limitations:** dead dependencies (F-05) were *not* removed and remain the immediate residual; the app-shell tests are **structural, not a rendered runtime check** — no real browser/WebGL boot smoke test was performed for the trunk work (none is claimed by PR #57); real-device rendering/ergonomics remain unverified (audit §Y) |
| 2 | **Documentation truth & strategic alignment** (P1) | F-04: one reconciliation pass (README, GDD numeric claims, ROADMAP, CHANGELOG) + integrate this audit; single status vocabulary | **THIS PASS** (docs-only; no gameplay code) |
| 3 | **Depth Before Size** (P1/P2) | C-01 wire dormant emergent seeds into a journal surface; D-02 dialogue for dormant friction/witness memory tags; C-02 seasonal slice topics + Rowan slice pool; C-03 mastery consequences; C-04 seasonal registry rotation | **NEXT — not started** (verified: seeds still lack a production consumer) |
| 4 | **Memory That Lasts** (P1) | F-06 journal milestone shelf beyond the 96-entry cap (schema v14, guard-test-first); F-07 NPC biographical memory compaction; year-counter consumers | Not started |
| 5 | **Welcome & Portability** (P1/P2) | F-08 save export/import + `navigator.storage.persist()`; C-05 absence-aware return digest (in-game-day derived, never wall-clock, never shaming) | Not started |
| 6 | **Content Pipeline Hardening** (P2) | X-01 content-pack validation script; X-02 migrations split per-version; X-03 typed sideFlags; then a selected content-pack pilot | Not started. **LR-6 Barnaby merged (PR #56) through the existing chassis, not a hardened pipeline** — the "LR-6 as pilot" rationale shifts to the first post-hardening pack |
| 7 | **Region Architecture** (P2) | X-05 region-scoped systems with **zero new content** (prove by relocating Wild Hollows under region scoping); X-04 mobile boot/code-splitting UX | Not started; blocked on step 6 by dependency |

## 5. Priority register (audit Tables U1–U4, compact)

**Foundations (U1):** F-01 restore main (DONE, PR #57) · F-02 close gate blind spots (DONE, PR #57) · F-03 incremental strict TypeScript (OPEN, P1) · F-04 documentation reconciliation (DONE by PR #57 + this pass) · F-05 dead-dependency removal (OPEN, residual) · F-06 journal milestone shelf, schema v14, sanitizer whitelist + guard tests first (OPEN) · F-07 NPC biographical compaction tier (OPEN, depends on F-06's save pattern) · F-08 save export/import + storage persistence + PWA manifest (OPEN, no schema change).

**Core gameplay (U2):** C-01 wire emergent seeds into a journal People/Stories surface (P1, pure derive, capped at 6) · C-02 everyday variety refresh — seasonal slice topics, Rowan slice pool (Rowan has 0 unconditional topics today), familiarity-band variants (P2, golden-snapshot regen) · C-03 mastery consequences — one expressive gated action per mastered practice, never numeric (P2) · C-04 seasonal registry rotation — fish pools, crop slots, bakery rosters via existing day-seeded RNG (P2) · C-05 absence-aware welcome-back digest at load (P2, derives from day-stamped state) · C-06 player-owned outdoor garden bed (P2) · C-07 resident-initiated contact — letters/porch gifts keyed to tier + day-roll pipeline (P2, depends on F-07).

**Discovery (U3):** D-01 consolidate one `DiscoveryDefinition` registry extending `exploration.ts` — layers ambient/event/mystery, condition vocabulary reuse, once + cooldown semantics, golden-snapshot coverage (P1, design doc per governance) · D-02 ship dialogue for dormant friction/witness memory tags (P1, pure content) · D-03 low-probability deterministic resident quirks — 1-in-60 seeded slot table (P2) · D-04 hidden hobbies + personal collections per resident (P2, depends on D-01) · D-05 compound conditions for rare interactions (P3, after D-01) · D-06 mystery framework — tiny + environmental scales, multi-pathway resolution metadata (P3, after D-01 + one arc rehearsal) · D-07 encounter topics generated compositionally from sharedTags/zone/season (P2, depends on F-07).

**Pipeline & expansion (U4):** X-01 content-pack cross-reference validation script (P2) · X-02 split `migrations.ts` (2,789 lines) per-version behind guard tests (P2) · X-03 type `sideFlags` as a closed union with a lint rule (P2) · X-04 code splitting + loading UX for mobile first paint (P2) · X-05 region architecture systems milestone, zero new content (P2, strategic gate) · X-06 content-pack pilot under the hardened pipeline (P2; LR-6 already shipped via the normal chassis — pick the pilot from the next pack) · X-07 recurring traditions + festival calendar with everything-returns semantics (P3, depends on X-05) · X-08 second-neighborhood slice as a full ecosystem (P3, depends on X-05 + X-04 + mobile validation + owner approval) · X-09 character rig instancing/LOD before cast or district growth (P3, depends on X-08 planning).

## 6. Rejection & deferral register (audit Table T1, condensed)

Ambition is not the disqualifier; identity violation, unmanageable cost, or missing prerequisites are. Each verdict carries a revisit condition in the full audit.

**Do not build:** a dedicated Singular Experiences engine (revisit after dormant seeds wired + D-01 consolidated) · a general event/simulation engine for unexpected events · procedural content generation (beyond existing micro-variation textures) · AI-generated dialogue or content (remove the unused `@google/genai` dependency) · multiplayer or multiplayer visits (revisit only after region architecture + a social design preserving single-player identity) · currencies, shops, trading, crafting economies · daily obligations, login streaks, energy, FOMO events · quest markers and objective-driven guidance (diegetic guidance only; at most contextual diegetic hints near untried systems) · massive-world architecture before region readiness · second-neighborhood content authoring yet · over-simulation (per-resident life-goals engines, full personality drift) · excessive UI (always-on trackers, collection counters, minimaps) · a content cadence the team cannot sustain.

**Defer with design:** pets, Sunday Market, festivals (roadmap-deferred or cadence-UNDECIDED; design docs required first per governance) · cloud saves and account systems (save export/import delivers the same player value without infrastructure).

## 7. Discovery strategy essentials (audit §G, condensed)

Four shipped systems already produce player-specific variation: the deterministic exploration registry (`exploration.ts`), gossip with bounded distortion, the ~70-field dialogue condition DSL, and seven dormant emergent-story seed generators (`emergentStories.ts`). The path is **distribute now, consolidate later**: wire the dormant seeds (C-01) and missing dialogue consumers (D-02) first; consolidate behind one `DiscoveryDefinition` registry (D-01) when several condition-gated registries exist; a "singular experience" is then simply an entry with high condition specificity. **Fairness rules:** (1) no permanent exclusivity — every hidden experience has a later re-access pathway; (2) knowledge-gated, never real-world-time-gated; (3) journal as memory, not completion — no numbered checklists; (4) rarity through specificity, not lottery; (5) shareable without auto-spoiling. **Three-layer event model** (no new scheduler): ambient variation → condition-gated authored moments (registry entries) → rare combination events. Mysteries are observation puzzles at three scales (tiny / environmental / neighborhood), reusing the gossip grammar of partial, secondhand, corroborated accounts.

## 8. Status vocabulary

Use exactly these labels for implementation status everywhere: **Proposed → Designed → Active → Implemented → Tested → Merged → Verified**. "Verified" additionally requires independent evidence (CI on main, executed checks, or a second reviewer). Do not label planned systems as completed; do not convert a proposal into an active milestone without owner sign-off; keep historical records intact.

## 9. Audit confidence & limitations (audit §Y + integration notes)

Verified by execution at the audit commit: full source inspection, suite/typecheck/build, byte-level App.tsx verification, runtime registry counts, headless gameplay observation at `056c3b0`, 33 opened research sources. **Limitations that still stand:** no real-device testing (mobile evidence is committed QA screenshots + software-WebGL headless); lifecycle-exhaustion horizons (~40 in-game days) are derived arithmetic, not playtesting; save-size figures partly analytical. **Integration-time limitations (2026-11-30):** the Trusted Trunk verification is CLI-level (tests, tsc, build, CI, `npm ci`) — **no rendered browser/WebGL boot smoke test was performed for PR #57**; the app-shell tests are structural (module contract, not pixels); real-GPU rendering and touch ergonomics remain unverified. Nothing in this integration modified the audit record; discrepancies between audit and live repo are recorded in §2 above.

---

## 10. Follow-up Reconciliation (2026-12-02)

> **Preservation & Governance Note:** Lines `1–92` above remain preserved verbatim as the `2026-11-30` strategic audit record (and its same-day `03a9491` reconciliation). This dated addendum records subsequent verified changes, unresolved issues, and the roadmap unification decision without rewriting historical audit findings. For the authoritative execution sequence, see [`docs/MASTER-ROADMAP.md`](../MASTER-ROADMAP.md) §8 (`Stage 1`..`Stage 5`); for vision and design principles, see [`docs/design/LIFELONG-WORLD-DESIGN.md`](../design/LIFELONG-WORLD-DESIGN.md).

- **Original Audit Observations Preserved (`2026-11-30`, §1–§9 above):**
  - Core trunk recovery via PR #57 (`1,139/1,139` tests, `110` topics / `28` modules, `WorldState v13`), residual dead dependencies (`F-05`) and non-strict TypeScript (`F-03`), dormant `deriveEmergentStorySeeds` (`C-01`), unwired `SEASONAL_GREETINGS`, season-blind resident schedules, Year 2+ memory-cap churn (`96` / `14` / `6`), and absence of `navigator.storage.persist()` / welcome-back digest (`F-08` / `C-05`).
- **Verified Subsequent Changes (`2026-12-02`, `WORKLOG.md` Entries 084–090):**
  - **Baseline metrics updated:** `WorldState` remains **v13** (`12` sequential migrations); **1,393/1,393** tests green; `tsc --noEmit` clean; `134` golden dialogue topics across `34` imported modules (`41` `.ts` files under `src/game/dialogue/`).
  - **Completed foundation & initial Step 3 items:** **Spatial Consolidation Phases 0–3** (`src/game/spatial/`), **`C-01`** (`deriveEmergentStorySeeds` wired in Journal), **`D-02`** (`encounterEcho.ts`), **`C-02`** (`seasonalSlice.ts` + Rowan slice topics), **`C-03 lite`** (`masteryEcho.ts` + `ACCOMPLISHMENT_ECHO_TOPICS`), **`C-04` UI partial** (Festival HUD hint & Journal Attend UI), `perceptionEcho.ts`, `GARDEN_SEED_DISCOVERY` (E1), NPC Daily Needs (`residentNeeds.ts`), `15` Photography subjects, `12` Postage Stamps (`mail.ts`), Zero-Hyphen dialogue enforcement, `36`-preset Home & Porch Decor Studio (`DecoratePanel.tsx`), and JSON Save Export/Import (`storage.ts` + `PauseModal.tsx`).
- **Current Unresolved Issues & Newly Verified Defects (re-verified in source `2026-12-02`):**
  - **Collection regression under `96`-cap eviction:** `deriveCollections()` (`src/game/journal.ts:1505-1522`) still derives Photographs and Fish Species from `world.memories`, which truncates oldest entries past `JOURNAL_MEMORY_CAP = 96` (`src/game/migrations.ts:162, 452-454`). `MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6` (`src/game/memories.ts:34, 415-430`) likewise evicts old permanent NPC memories.
  - **Year-1 festival lock & seasonal schedule gaps:** `attendFestivalAction` (`src/game/actions.ts:4936-4945`) gates on permanent boolean `sideFlags[fest.flagKey]` and `mem_festival_${fest.id}` dedupe; `SEASONAL_GREETINGS` (`src/game/seasonalRotation.ts:208-236`) remains unwired outside tests; `residents.ts` schedules remain season-blind; `needDone_<residentId>_<day>` writes unbounded daily `sideFlags` (`src/game/residentNeeds.ts:215, 248`).
  - **Remaining audit items:** `F-05` dead dependencies (`@google/genai`, `express`, `dotenv`, `motion` still in `package.json`), `F-03` global strict TS, `F-08` `navigator.storage.persist()`, `C-05` welcome-back digest, `X-01` content cross-ref validator, `X-02` `migrations.ts` (`2,789`L) split, `X-03` typed `sideFlags`, `X-04` mobile code-splitting, `X-05` `REGIONS` architecture (`willow_square` single entry), and Sunday Market.
- **Decisions Resulting from Roadmap Reconciliation (`2026-12-02`):**
  - The 2026-11-30 dependency sequence (`Steps 1–7`) and narrative vision (`ST-0..ST-6`) are now **unified into one authoritative Five-Stage Plan** in [`docs/MASTER-ROADMAP.md`](../MASTER-ROADMAP.md) §8:
    - *Completed Foundation:* `Steps 1–2` + landed `Step 3` depth (**VERIFIED**).
    - **Stage 1 — Seasonal Rhythm & World Integrity** *(closes remaining Step 3; immediate next campaign)*.
    - **Stage 2 — Memory, Persistence & World History** *(absorbs Steps 4–5 + `X-02` onto `WorldState v14`)*.
    - **Stage 3 — Traditions, Emergent Experiences & Discovery** *(multi-day plaza festivals, Sunday Market, seasonal civic prep, `D-01`..`D-07`, `C-06`, `C-07`)*.
    - **Stage 4 — Long-Term Resident Lives & Creative Expression** *(Year 2+ chapters, seasonal wardrobes, free-form decor, snow weather)*.
    - **Stage 5 — Modular Content Pipeline & World Expansion** *(absorbs Steps 6–7: `X-01`, `X-03`, `F-03`, `X-04`, `X-05`/`ST-4`, gated `X-08`/`ST-5`)*.
