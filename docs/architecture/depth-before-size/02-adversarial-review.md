# Depth Before Size — Adversarial Review Record

> **STATUS: PROPOSED — review record.** This file documents the two adversarial gates applied to `01-depth-before-size-proposal.md`: (1) Workstream F's independent critical review of the investigation findings and proposed direction, and (2) the final pre-delivery review gate over the assembled proposal. The lead agent's responses are recorded point by point; disagreements were resolved with repository evidence, not consensus.

**Reviewer independence:** Workstream F was a separate read-only agent, briefed to *prevent* an over-engineered milestone, given the A–E findings only as claims to check, and instructed not to validate. It performed its own source verification (recorded in F's report, §F6 below). The lead agent independently re-verified F's load-bearing claims before accepting them (`emergentStories.ts:92,218-229`; `bookNook.ts:182-184`; `copperwheel.ts:216-218`; `types.ts:90-91`; `journal.ts:1224-1231`; golden justification tail).

---

## Part 1 — Workstream F critique (preserved verbatim in substance)

### F1. Verdicts per audit item

- **R-03/R-04 fixes — ESSENTIAL (preconditions).** Verified live: `playerKnowsTie` returns true for *any* pair off the bell flag (`emergentStories.ts:92`); quiet-feeling label reads `getEmotionLabel(feeling ?? 'sad')` while the trigger accepts `mood === 'wistful'` (`emergentStories.ts:218-221`, same defect at `:365`). R-04 is not latent — the wistful path is reachable in live play (documented in `social-foundation-audit/05` §8). C-01 *multiplies* R-04's visibility, so the fix must land first. Neither fix may ride along inside a content PR.
- **C-01 (seed surface) — OPTIONAL, and the recommended shape is wrong.** The workstream's own numbers undercut a six-item list: open_visit is already visible through the invitation flow; first_steps and community_pulse restate facts the player already holds; thank_you_owed and shared_tradition largely duplicate the chapter whisper. Only three kinds are genuinely additive. Worse, read-keyed seed entries track content doc 07 deliberately made "a whisper, not a log" (`07-journal-and-ui-audit.md` §3); mood-derived seeds appear/vanish intra-day and would flicker "new" state.
- **D-02 — ESSENTIAL but scoped down.** The one item where the sim visibly breaks a pillar promise (friction rolls fire, memories are created, gossip is live — and 20+ tags have zero speech consumers). But value is concentrated: witnessed/friction families and `gazebo_rift` + `clara_arthur_reconciled` permanent lore carry the depth; `moon_petals`/`postcard_delivered`/`chamomile_tea` are flavor filler. Ship ~8-12 topics for the high-signal family, not 25. Verified: the never-tell-friction-subject rule exists only in NPC gossip (`memories.ts:715-717`); nothing equivalent guards player-facing dialogue.
- **C-02 — OPTIONAL; Rowan pool yes, bulk seasonal topics no.** Rowan's day-1 gap is real (3 conditional topics verified in the golden snapshot), but it is the sharpest instance of a systemic novelty-exhaustion issue, not a Rowan-specific bug. `seasons` is evaluated with zero content uses, so Rowan unconditional topics + a *small* seasonal set is cheap. Hard rule needed: seasonal *color*, never seasonal *exclusivity*.
- **C-03 — DEFERRED (effectively reject as proposed).** Zero mastery state exists. `waterStreak` **resets on harvest, missed nights, and winter rest** (`types.ts:90-91`) — gating an expressive action on it punishes breaks and violates Pillar 6 and "knowledge-gated, never real-time-gated". Only monotonic lifetime counters are safe inputs, and "one expressive gated action per mastered practice" also needs action plumbing. Defer to STEP 4 with a written input contract.
- **C-04 — REJECT.** Rotation already exists: fishing seasonal pools ("seasons rotate the pool, never remove access", `fishing.ts:8`; `pickSeasonalCatch`), bakery/book-nook/copperwheel day-seeded cycles (`bakery.ts:187-188`, `bookNook.ts:182-183`, `copperwheel.ts:216-217`). Re-keying mod-4 cycles to seasons is cosmetic determinism-shuffling with three registries of churn and near-zero felt change — scope creep wearing a governance costume.

### F2. Abstraction and coupling challenges

No new types needed for any C-01 shape — no event-engine foreshadow in the data model. The problem is *placement*: the Stories-tab seed block is the weakest option — (a) Stories is authored-narrative today (`journal.ts:1190-1196`); (b) derived ambient content already has a home — lane moments in Discoveries (`journal.ts:1162-1177`); (c) social derived content already has a home — the chapter whisper. A third mixed home legitimizes arbitrary authored/derived mixing and forces read-keys for content doc 07 declined to track.

### F3. Sequencing challenge

A–E's implied order is wrong in one place and missing hygiene: **(1)** R-03+R-04 first; **(2)** golden-snapshot hygiene — verified gap: justification file documents 96→101 and 101→105 only while the snapshot holds 110; make justification a merge rule; **(3)** D-02 scoped slice (pure content, zero UI risk — good first big slice); **(4)** C-01 as People-card enrichment only; **(5)** C-02 Rowan pool + ≤4 seasonal-color topics. C-03 deferred; C-04 dropped. 4 bounded slices, each independently shippable.

### F4. UX/FOMO safety challenges

- Badge flicker: the HUD badge sums per-section isNew (`journal.ts:1224-1231`); unstable seed keys would make the badge breathe with mood changes — exclude seeds from badge sums or use People placement.
- Checklist creep is already half-crept (`X/5 Chapters` at `JournalDrawer.tsx:309`; `discoveredCount/totalItemCatalogCount` at `journal.ts:1241-1242`) — a "seed kinds discovered n/7" counter must be *named banned*, not just unstated.
- Knowledge boundary: port the friction-subject rule into player dialogue before D-02 ships.
- Golden churn: the justification gap proves discipline is slipping before ~15 more topics arrive.

### F5. Alternative shape

"Depth without a new surface": R-03/R-04 + scoped D-02 + Rowan day-1 pool + People-card seed enrichment. Zero new journal sections, zero new types, zero badge changes, zero read-key growth. If a seed list is insisted upon: put it in Discoveries next to lane moments and exclude it from badge sums.

### F6. Source checks performed by the reviewer

`emergentStories.ts:72,92,113-129,218-221,365` (consumers = tests only); `journal.ts:851,869,1162-1177,1190-1196,61,1224-1231,1241-1242`; `dialogueEngine.ts:383` + zero `seasons:` uses; golden snapshot Rowan = 3 all-conditional; justification doc covers 96→101, 101→105 only; `types.ts:90-91` waterStreak resets; zero "mastery" refs repo-wide; `memories.ts:715-717` never-tell rule gossip-only; `fishing.ts:8,208-212,339`; `bakery.ts:187-188`; `bookNook.ts:182-183`; `copperwheel.ts:216-217`. Placement: neither `05-emergent-stories-audit.md` nor `07-journal-and-ui-audit.md` fixes seed-surface placement; the Stories-tab choice was the workstreams' invention, not doc-mandated.

### F7. Final independent verdict

Approve a narrowed milestone; reject the shape as proposed. Conditions: (1) R-03/R-04 first, standalone; (2) golden justification debt closed and made a merge rule; (3) D-02 scoped to high-signal tags with a friction-subject guard; (4) C-01 as People-card enrichment — no seed list in Stories; (5) C-03 deferred to STEP 4 with lifetime-counter-only inputs (streaks banned); (6) C-04 removed from scope.

---

## Part 2 — Lead agent response (point by point)

| # | Criticism | Verdict | Response and evidence |
| :--- | :--- | :--- | :--- |
| AR-1 | R-03/R-04 are essential preconditions; standalone slice | **Accepted** | Lead re-verified both defects in source (`emergentStories.ts:92`; `:218-229`). Slice 1 created; gates Slices 3-5. Proposal §R.1, §O. |
| AR-2 | C-01 "Stories-tab seed list" is the wrong shape | **Accepted, resolved via synthesis** | F's fallback (Discoveries, no badge) and A/D's surface-wiring intent are both satisfied by the adopted shape: Discoveries "Around the lane" derived cards (existing lane-moments precedent) + People chapter enrichment, seeds excluded from isNew/read-keys/badge. The Stories tab stays authored-only. Refinement documented in §I and §P.1/P.2 with the reasoning made explicit. |
| AR-3 | C-01 is ~70% redundant; only 3 kinds additive | **Partially accepted** | Accepted for surface *design* (whole-lane card renders community_pulse + deduped open_visit only; social kinds stay on People cards). Not accepted as "skip the wiring": C-01's roadmap intent is retiring seed dormancy, and `deriveEmergentStorySeeds` remains production-dead until something consumes it — the refined shape does that with minimal surface. |
| AR-4 | Seeds must not participate in isNew/read-keys/badge | **Accepted** | Verified the badge sums (`journal.ts:1224-1231`) and read-key cap (240); transient mood-derived ids would churn both. §L.2 encodes the exclusion; test criterion §T.7. |
| AR-5 | D-02 essential but scoped to ~8-12 high-signal topics | **Accepted** | §J.1 ships 10-12 topics across six families; flavor filler stays out. The `gazebo_rift`/`clara_arthur_reconciled` "un-narratable deepest lore" finding is highlighted. |
| AR-6 | Friction-subject/never-tell rule missing in player dialogue | **Accepted with design refinement** | The literal rule (never tell a subject about their own friction) transfers imperfectly — player-facing dialogue is resident→player and the amends pathway already owns direct conflict. The adopted guards: (a) amends-precedence via dormant `excludesNpcMemories: ['player_blunt']` activation (zero engine change; shape verified `types.ts:1007`), (b) no-shaming content law, (c) integration tests per family. §J.2. |
| AR-7 | C-02: Rowan yes, bulk seasonal no; color-not-exclusivity rule | **Accepted** | 2-3 Rowan unconditional topics; 8 seasonal topics (2/season) as color; K.3 names the rule; K.4 documents the verified exhaustion math so the milestone is not accidentally justified as an exhaustion fix. |
| AR-8 | C-03 defer with streak-banning input contract | **Accepted** | `waterStreak` reset semantics verified (`types.ts:91`). §U row records the monotonic-counter contract and the STEP 4 revisit condition. |
| AR-9 | C-04 reject | **Accepted with downgrade to DEFER** | Evidence fully verified (fishing pools, three venue cycles, winter dormancy). Downgraded rather than rejected because the audit lists it P2 and a festivals design pass (Stage 5) may want season-keyed venue rosters; deferral preserves that option without scheduling work. Recorded as a resolved disagreement with rationale (§U). |
| AR-10 | Golden justification debt is a precondition, not a cleanup | **Accepted** | Verified the file tail stops at 101→105 while the snapshot holds 110. Slice 2 created; merge rule stated (§M.2); completion criterion §T.8. |
| AR-11 | Checklist idioms must be named-banned | **Accepted** | §L.3 names the banned idioms explicitly, grandfathering the existing authored counters. |
| AR-12 | Milestone too large as bundled; 4 bounded slices | **Accepted with count adjustment** | 5 slices (the reviewer's 4 plus the docs-only Slice 2, which should not ride inside a code slice). §R. |
| AR-13 | F's ordering (D-02 before C-01) vs roadmap ("first item: C-01") | **Resolved against F, with reasons** | The roadmap is authoritative (§10 governance) and C-01 remains first among *feature* slices — but the narrowed C-01 is small, so the practical difference is minor; Slices 3 and 4 are parallel-safe (disjoint files), which dissolves most of the disagreement. Ordering documented in §Q/§R with the parallelization note in §S. |
| AR-14 | "The audit's three-additive-kinds claim" — verify before trusting | **Verified by lead** | Spot-checked A1/D7 against source; open_visit/banner duplication confirmed (`JournalDrawer.tsx:271-297` vs `emergentStories.ts:133-154`); chapter composition covers bridging/tradition/keepsake/feeling/early-acquaintance (`emergentStories.ts:321-374`). |
| AR-15 | F's `residents.ts:1219` wistful citation | **Corrected** | That line is a Rowan schedule slot, not the wistful spawn; the wistful reachability stands on the audit doc 05 §8 record plus the code defect itself. The proposal cites the code, not the corrected line. Minor citation fix noted for honesty. |

**Unresolved disagreements:** none requiring owner arbitration beyond the proposal's own PROPOSED status. The two softest calls — C-04 as DEFER rather than REJECT (AR-9) and keeping the Discoveries card rather than going People-only (AR-3) — are documented with evidence and are trivially reversible by the owner at approval time.

**Gate result:** the proposal passed *only after* the adversarial gate reshaped it (C-01 placement, seed read-state exclusion, D-02 scope, C-03/C-04 deferral, two new precondition slices). The pre-gate shape would not have passed.

---

## Part 3 — Final pre-delivery review gate (lead agent, self-audit)

Checked before delivering: every file:line citation spot-verified or inherited from a workstream that quoted source directly (uncertain items marked UNVERIFIED in the workstream reports were either verified by the lead or excluded); status vocabulary matches the roadmap's (PROPOSED ≠ IMPLEMENTED); no unapproved feature is presented as existing (the C-01/D-02/C-02 shapes are uniformly future-tense); the game's permanent vision and the six pillars are untouched; the rejected-directions register is respected (no engine, no counters, no FOMO, no AI content); the proposal conflicts with no active branch (audit-time check); documentation edits are limited to this directory + the single roadmap §8 pointer; no runtime, test, snapshot, CI, dependency, or lockfile file was modified; no PR was merged; no force-push or destructive git operation was performed.
