# Depth Before Size — Implementation Proposal

> **STATUS: PROPOSED.** This document proposes; it does not authorize or implement.
> Audit basis: live repository `main` @ `d2a33a7`, 2026-11-30. Every factual claim below was verified against source during this investigation (file:line citations). Historical claims from prior audits were re-verified before use; where a prior audit was wrong, this document says so.

---

## A. Executive summary

**What Depth Before Size means for Little Somewhere.** The neighborhood already contains the systems a "living neighborhood" needs: residents with schedules, NPC↔NPC relationships, a rich memory ledger (provenance, distortion, retention), a 110-topic authored dialogue engine with a ~38-field condition DSL, gossip with bounded distortion, a deterministic day/season clock, and a Pocket Journal that already knows how to derive, cap, and mark-read content. The strategic audit's verdict — *distribute now, consolidate later: activate what exists rather than build new engines* — is confirmed by this investigation. Depth Before Size is the milestone that **wires the already-built, already-tested, dormant narrative pathways into player-visible, player-audible surfaces** so that the neighborhood's lived history becomes something the player can *hear* and *notice*, without adding a single new engine, schema, or system.

**What the investigation discovered.** Six read-only workstreams (A–F: story seeds, memory/dialogue pathways, dialogue coverage/seasonal/Rowan, journal/UX, engineering architecture, adversarial challenge) converged on a consistent picture, spot-verified by the lead agent against source:

1. The emergent story seed system is real, deterministic, tested, capped, and **almost entirely dormant**: its list API `deriveEmergentStorySeeds` (7 generators, `MAX_SEEDS = 6`) has **zero production consumers** — only its test file imports it (`emergentStories.test.ts:23-27`; verified by grep). The module is *partially* wired: `deriveResidentChapter` has been live since the Social Foundation milestone (`journal.ts:21`, called at `journal.ts:851`, rendered as the italic chapter whisper on People cards, `JournalDrawer.tsx:674-678`). The audit's "capped at 6" describes **existing** behavior (`emergentStories.ts:72,129`), not future work.
2. The witness/friction memory pipeline is **fully built and populated daily** by the simulation (`simulation.ts:1556-1614` creates participant `encounter_*` and bystander `witnessed_chat`/`witnessed_friction` memories; `actions.ts` creates gift/blunt/bell memories with witnesses) — but **no dialogue topic references any of them**. Twenty-plus created memory tags have zero dialogue consumers. The engine comment at `simulation.ts:1550-1553` explicitly anticipates the consumer that was never authored: *"This lets future dialogue reference 'the chat we had by the gazebo' via requiresNpcMemory conditions."*
3. The dialogue condition DSL has ~11 never-instantiated fields, including **`seasons`** — and the engine already evaluates it (`dialogueEngine.ts:383`). Seasonal dialogue needs **content only, zero engine work**. The audit's "residents.ts has zero season conditions" is verified true.
4. **Rowan is the one resident with no day-1 conversation pool**: 3 topics, all conditional (orchard arc ×2, beeline gated on `explored_bee_line`); 0 of the 14 unconditional topics are his (verified against the golden snapshot). On a fresh save, every Rowan conversation is the generic fallback (`dialogueEngine.ts:928-967`). His Build-4 daily topics were removed at some point and never replaced (`WORKLOG.md:516`; `git log -S`).
5. The journal is architecturally ready for seeds: it is a **pure derivation** (`buildPocketJournalView`, `journal.ts:1182-1337`) with a proven derived-card precedent (lane moments in Discoveries, `journal.ts:1162-1177`), a proven whisper precedent (chapter line on People cards), and a localStorage read-key system. The Stories tab is authored-narrative-only today — and should stay that way (see §L and the adversarial resolution).
6. Two **defects** in the seed system must be fixed before any surface amplifies them: R-03 (the `heardBellMystery` flag opens rift-bridging for *any* suppressed pair, not just Clara–Arthur — `emergentStories.ts:92`) and R-04 (a wistful-mood seed is labeled "sad" because the label derivation ignores the mood-only path — `emergentStories.ts:218-229`). The adversarial reviewer verified R-04 is reachable in live play, not theoretical.
7. The golden-snapshot discipline has a **doc-truth debt**: `scripts/dialogue-topics-golden-justification.md` documents regens up to 101→105, but the snapshot holds 110 — the 105→110 entries (LR-6 Barnaby, teaching) were never recorded. Verified by reading the justification file's tail.

**Recommended direction.** A narrowed, five-slice milestone (after approval), in this order: (1) seed-system defect fixes R-03/R-04 with pin tests; (2) documentation-truth hygiene for the golden snapshot workflow; (3) C-01 — complete the seed→surface mapping *without a new list surface* (People-card chapter enrichment + one derived "Around the lane" card in Discoveries, where derived lane moments already live); (4) D-02 — witness/friction/lore echo dialogue (~10-12 authored topics reusing `requiresNpcMemory` + `surfacedMemoryEventIds`, activating the dormant `excludesNpcMemories` field as the "amends takes precedence" guard); (5) C-02 — Rowan day-1 pool (2-3 unconditional topics) + a small seasonal slice module (2 topics per season) governed by a hard design rule: **seasonal color, never seasonal exclusivity**. **C-03 (mastery consequences) is deferred to STEP 4 with a written input contract** (streak-based inputs are banned — `waterStreak` resets on harvest/missed nights/winter rest, `types.ts:91`, which would punish breaks and violate Pillar 6). **C-04 (registry rotation) is deferred out of this milestone**: the investigation found the rotation it asks for substantially already exists (seasonal fishing pools `fishing.ts:206-215`, day-seeded bakery/book-nook/copperwheel cycles `bakery.ts:187-188`, `bookNook.ts:182-184`, `copperwheel.ts:216-218`, winter garden dormancy).

**Expected player-experience improvement.** Before: residents live rich inner lives the player mostly cannot perceive — the sim remembers, the dialogue forgets. After: a player who watched two neighbors make peace hears it echoed back days later; a player who was blunt hears witnesses mention it gently (and the amends conversation still leads); the deepest lore in the game (the gazebo rift, the reconciliation) finally becomes *speakable*; Rowan greets a fresh player with orchard talk instead of a fallback line; the neighborhood reads differently in each season without ever locking content away; and the journal quietly reflects all of it without a single new counter, checklist, or badge mechanic.

**Proposed scope.** Slices 1–5 above (§R). **Intentionally excluded:** no new engine, no event system, no WorldState schema change (v13 preserved), no migrations, no golden-snapshot modifications for unimplemented features, no seed persistence, no story-seed lifecycle state machine, no familiarity-band DSL field (deferred), no mastery system, no registry re-keying, no HUD toasts for seeds, no fifth journal tab, no seasonal exclusivity, no AI/procedural content.

---

## B. Live repository baseline (verified 2026-11-30)

All facts in this section were executed or read directly from the audited working tree. **Verified facts** are marked ✅; items inherited from documentation without re-execution are marked ○.

| Item | State | Evidence |
| :--- | :--- | :--- |
| Branch | ✅ `main` @ `d2a33a7` (local == `origin/main` after fast-forward) | `git rev-parse HEAD` |
| Working tree | ✅ Clean (0 dirty files) | `git status --porcelain` |
| PR #58 (strategic audit roadmap integration) | ✅ **MERGED** — this investigation treats the roadmap as repository authority | merge commit `6937a12` in `origin/main` history |
| PR #59 (camera polish) | ✅ MERGED (tip `d2a33a7`) — noted because it post-dates the roadmap's recorded basis `03a9491` | `git log origin/main` |
| Roadmap status | ✅ `MASTER-ROADMAP.md` §5: STEP 1 MERGED+VERIFIED, STEP 2 merged (PR #58), **STEP 3 Depth Before Size = NEXT, PROPOSED, not started** | `docs/MASTER-ROADMAP.md:143` |
| Typecheck | ✅ `npx tsc --noEmit` — 0 errors (executed by lead agent on the audited commit) | executed 2026-11-30 |
| Tests | ✅ `npm test` — **1139/1139 pass, 0 fail** (executed by lead agent) | executed 2026-11-30 |
| Build | ✅ `npm run build` — green (pre-existing chunk-size warning only) | executed 2026-11-30 |
| WorldState | ✅ v13, `CURRENT_SCHEMA_VERSION = 13`, 12-step migration chain, guard tests green | `migrations.ts:146`; `migrations-guard.test.ts` |
| Dialogue | ✅ 110 topics / 28 modules (counting convention verified), golden snapshot in sync | `scripts/dialogue-topics-golden.json`; `src/game/dialogue/index.ts:47-106` |
| Trusted Trunk | ✅ MERGED + VERIFIED (PR #57); app-shell tests + `npm ci` in CI | roadmap §5; `.github/workflows/ci.yml` |
| CI gates | ✅ required check: `tsc --noEmit`, `npm test`, app-shell step, layer-boundary guard (incl. Tarjan SCC acyclicity), production build | `ci.yml`; `scripts/check_layer_boundaries.ts` |
| Open PRs relevant to this milestone | ✅ none touching dialogue/journal/seeds at audit time | `git branch -a`; remote branch list |

○ **Not re-executed** (inherited, flagged for honesty): CI greenness on `origin/main` at audit time (assumed from PR-merge policy; not independently observed), and real-device/WebGL validation — the audit's known blind spot (app-shell tests are structural, not a rendered boot smoke test; `app-shell.test.ts:1-27`).

**Distinction from historical claims.** The previous audit's phrase "seven dormant emergent-story seed generators" was *almost* right and is refined here: seven generators + one already-live chapter function; the *list API* is dormant, the *chapter* is not. The Social Foundation docs' claim that seeds derive in "0.02-0.075 ms" was not re-benchmarked; the derivation cost is bounded by construction (10 residents, capped scans, no RNG) and the journal memoizes per open (`JournalDrawer.tsx:59-61`).

---

## C. Current architecture (as verified)

The engine is a pure-TypeScript deterministic simulation; React and Three.js are strictly separated layers, CI-enforced (`scripts/check_layer_boundaries.ts` rule 1 + Tarjan SCC rule 6; verified: zero `three`/`react` imports in `src/game/` production files).

```mermaid
flowchart LR
    subgraph PERSIST["WorldState v13 — the only persisted state"]
        WS["simSeed · day · minuteOfDay · season · weather\nworldEvents · memories(cap 96) · npcMemories(cap 14)\nstorylines · topicHistory · flags · sideFlags\nplayerRelations · npcRelations · invitations"]
    end
    subgraph SIM["Deterministic simulation (pure TS, src/game)"]
        TICK["stepSimulationInPlace (50ms fixed step)"]
        DAY["advanceToNextDay"]
        MEM["memories.ts — creation · witnesses · gossip\nprovenance · distortion · retention · TTL"]
    end
    subgraph DERIVE["Pure derive layer — zero schema, zero RNG (re-derived on demand)"]
        SEEDS["emergentStories.ts\n7 seed generators + MAX_SEEDS=6\n(dormant)"]
        CHAP["deriveResidentChapter (live)"]
        JVIEW["buildPocketJournalView\n4 tabs + newCounts"]
        SOC["socialProfile.ts · exploration.ts ·\nprogressionVisuals.ts"]
    end
    subgraph DLG["Dialogue"]
        DSL["DialogueCondition DSL ~38 fields\n(evaluated at dialogueEngine.ts:301-566)"]
        SEL["selectDialogueSession (scored, no RNG)"]
        TOPICS["110 authored topics / 28 modules\n+ golden snapshot guard"]
    end
    subgraph UI["React HUD (src/components)"]
        JD["JournalDrawer (modal, 4 tabs,\nread-keys localStorage)"]
        DS["DialogueSheet (bottom sheet,\nmilestone pulse, gift picker)"]
    end

    WS --> TICK --> MEM --> WS
    TICK --> DAY --> WS
    WS --> SEEDS
    WS --> CHAP --> JVIEW
    WS --> JVIEW --> JD
    WS --> SOC
    WS --> DSL
    DSL --> SEL
    TOPICS --> SEL
    MEM --> DSL
    SEL --> DS
    JVIEW -- "read-keys (localStorage, cap 240)" --> JD
```

**Determinism spine (verified).** Nothing stochastic is persisted. Every random stream is re-derived from `(simSeed, day, label[, index])` via FNV-1a `hashSeed` + `mulberry32` (`rng.ts:5-27`; call sites: `simulation.ts:456,1403,1422-1423`, `fishing.ts:315`, `environment.ts:143`). Season is a pure function of day count (`getSeasonForDay`, `time.ts:36-51`, `DAYS_PER_SEASON = 10`); `world.season` is a persisted cache recomputed each day roll (`storage.ts:691,750`). The pure `stepSimulation` and the in-place production path are pinned to twin determinism including RNG call count and order (`simulation.ts:485-490,1626-1717`).

**Persistence cost model (verified).** A new *persisted* field costs a version bump + migration function + sanitizer whitelist entry + `computeWorldSaveRevision` fingerprint update + guard tests (`migrations.ts:2248-2789`; `storage.ts:193`). An *optional* field costs sanitizer defaults only (precedent: `npcPerceptions`/`npcSocialGroups`, `types.ts:907-911`). The sanitizer is closed-shape and has silently stripped an unlisted field once before (incident D-1, fixed at `types.ts:647-650`). **This milestone needs neither.**

---

## D. Existing capabilities (reuse strategy — what already works)

1. **Emergent story seeds** (`emergentStories.ts`, 374 lines, one commit, doctrine-documented): 7 deterministic generators — open visit, rift bridging, shared tradition, quiet feeling, thank-you owed, first steps, community pulse — priority-sorted, `MAX_SEEDS = 6` cap implemented and pinned by tests, stable ids documented as "safe for UI keys and read-markers" (`:60`), zero-FOMO copy already authored and regex-pinned, graceful degradation ("a seed can never dangle", `:44-45`), and a mutation pin (`SF3-13`, test `:308-315`) asserting zero WorldState writes. **Everything a surface needs is built and tested; only the surface is missing.**
2. **The chapter whisper** — `deriveResidentChapter` composes bridging → tradition → keepsake → feeling → early-acquaintance into one People-card line (`:321-374`), already rendered (`journal.ts:851` → `JournalDrawer.tsx:674-678`). This is the proven integration pattern for seeds.
3. **Memory infrastructure**: 12 creation-site families populate `npcMemories` daily (encounters, witnesses, gossip transfer, player actions, shared LR activities, community/garden/photo/fishing, migration backfills, dialogue choices); closed vocabularies for provenance (`firsthand/secondhand/rumor`), sourceKind, category, retention, valence, distortion (`memories.ts:54-93`); witness collection by radius with rain-shelter exclusion (`memories.ts:658-682`); dedupe/upgrade/corroboration merge that never downgrades provenance (`:440-581`).
4. **Gossip** — active and the richest existing memory→dialogue consumer: bounded hops/shares, affinity+tension gates, never-gossip-to-subject rule (`memories.ts:716-721`), seeded distortion in 4 flavors with honest in-dialogue rendering ("From what I saw myself" / "Heard from X" — `dialogue/everyday/gossip.ts:198-392`).
5. **The dialogue condition DSL** (`types.ts:962-1034`) with enforced knowledge gates: a speaker may reference a world event only as actor or memory-holder (D2 gate, `dialogueEngine.ts:405-439`), `requiresWitnessedEvent` demands actor+memory (`:449-465`), gossip subjects come strictly from the speaker's own memories (`:174-236`), and `surfacedMemoryEventIds` marks memories as mentioned (`:1064-1102`). ~19 topics already use `requiresNpcMemory`. The amends choice injection (`:1002-1025`) is a working precedent for context-injected conversation beats.
6. **The `seasons` condition** — field defined (`types.ts:983`) and evaluated (`dialogueEngine.ts:383`), waiting for content. Seasonal *rotation patterns* also exist outside dialogue: per-season almanac tip pools indexed by `(day-1) % pool.length` (`cottage.ts:381-407`) and the seasonal fishing pool rule (`fishing.ts:206-215`).
7. **Journal view machinery** — pure derive, 4 tabs, per-tab unread counts, localStorage read-keys with a 240-key cap (`journal.ts:54-61,260-290`), knowledge-gated People notes (`:318-323`), derived lane moments in Discoveries (`:1162-1177`).
8. **UX grammar** — polite toast system (`App.tsx:275-319`, `aria-live="polite"`, self-dismissing), dialogue-sheet milestone pulse kept distinct from mundane toasts (`DialogueSheet.tsx:433-456`), 44px hit targets, `useDialogA11y` focus management, prose ≥15px on phones.
9. **Test architecture** — Node test runner via tsx (1139 tests), golden snapshot guard with regen script (`scripts/generate_dialogue_golden.ts`), migration-chain guards, app-shell structural tests, layer-boundary CI, determinism/parity test patterns to copy (`dialogueContext.test.ts:169+`, `emergentStories.test.ts`).

**Reuse verdict:** every component this milestone needs already exists in production form. The work is wiring, content, and two small fixes — not construction.

---

## E. Dormant, incomplete or underutilized capabilities (verified state)

### E.1 Dormant with zero production consumers

| Capability | Definition site | Production consumers | Verdict |
| :--- | :--- | :--- | :--- |
| `deriveEmergentStorySeeds` (7 generators, cap 6) | `emergentStories.ts:113-130` | none (tests only) | **DORMANT** — C-01 target |
| `seasons` dialogue condition | `types.ts:983`; evaluated `dialogueEngine.ts:383` | 0 topics (grep; two prose mentions only) | **DORMANT** — C-02 target |
| `requiresTraits` (+5 sub-fields) | `types.ts:985-991` | 0 anywhere | DORMANT |
| `excludesNpcMemories` / `requiresNpcMemoriesAny` | `types.ts:1006-1007` | tests only | DORMANT (proposed for D-02 guard) |
| `minDaysSinceSeen`, `maxTrust`, `excludeEmotions`, `phases` (cond.), `requiresPosture`, `requiresWeatherNot`, `requiresRecentEventKind` | `types.ts:967-992` | 0 topics (tests only for 3 of them) | DORMANT |
| Friction→dialogue link | memories created `simulation.ts:1566,1599`, `actions.ts:791` | 0 topic references to `encounter_friction`/`witnessed_friction`/`player_blunt_observed` | **DORMANT** — D-02 target |

### E.2 Partially consumed (created but unheard)

Created-in-production memory tags with **zero dialogue references** (grep-verified): `encounter_*` (9 chat tags), `witnessed_chat`, `witnessed_friction`, `player_blunt_observed`, `gazebo_rift` (permanent lore), `clara_arthur_reconciled` (permanent lore), `moon_petals`, `postcard_delivered`, `chamomile_tea`, `brass_clapper`, `bell_mystery`, `shared_morning_pastry`. The deepest lore in the game — the gazebo rift and its reconciliation — is currently **un-narratable**. By contrast, `player_gift`, `bell_ring/restored`, `shared_workbench_hour`, `photo`, `fishing`, `garden`, `shared_community` and others are actively consumed.

### E.3 Live but thin

- **Perceptions** (`perceptions.ts`) drive friend-circles and social gravity, but `npcPerceptions` has **zero dialogue consumption** — the friction-encounter perception tag `friction_encounter` is written (`simulation.ts:1508-1511`) and read by nothing outside definitions.
- **Familiarity bands** (`getFamiliarityBand`, `socialProfile.ts:110-117`) are computed for the context snapshot and debug labels only; no topic gates on them.
- **Rowan**: 3 conditional topics, 0 unconditional, no day-1 pool (§K).
- **Journal memory surface**: the 96-row cap evicts oldest rows silently at load (`migrations.ts:452-458`); no milestone shelf exists (that is STEP 4, correctly out of scope).

### E.4 Incomplete by design (do not "complete" here)

Seed *arcs* — seeds are standing observations that evolve implicitly with state (a tradition seed's `evidenceCount` grows; a bridging seed vanishes on reconciliation) but have no beat structure or authored resolution moment. Explicit development of arcs is **deferred** (§U): the elegant first step is authored *resolution reactions* via the dialogue DSL (D-02 lore topics), not a lifecycle engine.

---

## F. Problems and opportunities (prioritized by player value)

| # | Problem (verified) | Player value | Architectural necessity |
| :--- | :--- | :--- | :--- |
| P1 | The neighborhood's witnessed life is inaudible: ~20 memory tags with no voice; friction happens daily and is never spoken | **Highest** — the sim's richest content is invisible; Pillar 1/3 promise ("a living neighborhood", "actual resident personalities") is half-kept | None — pure content on existing rails |
| P2 | The seed list is dormant; 6 of 7 kinds have no surface at all; even the live chapter covers only 5 kinds and never the whole-lane pulse | High — small moments the player caused or witnessed are never reflected | None — derive + render |
| P3 | Rowan (a full resident with schedule and arc) is a fallback line on day 1 — the only such resident | High for new players; cheap to fix | None — content |
| P4 | Seasons exist in the clock, visuals, fishing, gardens, almanac — but never in conversation; `seasons` DSL field untested by any topic | Medium-high — temporal variety with zero engine cost | One cheap validation test needed |
| P5 | Seed defects R-03 (pair-blind knowledge gate) and R-04 (wistful→sad mislabel) become *more* wrong as surfaces amplify them | Integrity — knowledge-boundary correctness is a fairness rule, not polish | Must precede C-01 |
| P6 | Golden-snapshot justification debt (105→110 unrecorded) — the merge discipline that keeps content auditable is slipping before this milestone adds ~15 topics | Process integrity | Must precede dialogue slices |
| P7 | Journal cannot express "a resident remembers", relationship history, or whole-lane life beyond top-5 notes | Medium — partially covered by notes/chapter; the rest is STEP 4 territory | Keep bounded |
| P8 | Mastery consequences (C-03) have no state to derive from; the obvious input (`waterStreak`) resets and would punish breaks | Deferred value | Contract needed, not code |

**Not problems (checked and dismissed):** dialogue repetition mechanics are bounded and adequate for current pool sizes (§K.4); unwitnessed-info leaks are already guarded by three enforced engine layers (§J.4); performance of seed derivation is bounded and memoized (§H.5); the 14-memory cap does not break dormant topics (conditions re-check expiry; silence, not breakage).

---

## G. Experience design

The measure of this milestone is not topics added; it is moments a player can *have*. Five grounded scenarios, each built only from verified mechanics:

**G-1 · The witnessed chat (D-02).** *Mechanics today:* the player watches Toby and Pip chat by the well; `simulation.ts:1556-1581` gives both a firsthand `encounter_<topic>` memory and `simulation.ts:1587-1614` gives nearby Mina a `witnessed_chat` memory. Nothing is ever spoken of it. *After:* days later, Mina greets the player with an authored echo — "I saw you two laughing by the well yesterday. Toby's been in a good mood since." — gated by `requiresNpcMemory: { tags: ['witnessed_chat'], unmentionedOnly: true, maxDaysOld: 6 }` and marked via `surfacedMemoryEventIds`. No notification, no journal entry required; the discovery is conversational and dies gracefully when the memory's TTL (5 days ephemeral) expires.

**G-2 · The rift and the reconciliation (D-02 lore + C-01).** The Clara–Arthur rift is the game's deepest thread. Today the player who knows about it (bell mystery) can see the bridging chapter on their People cards, and after `claraArthurReconciled` the seed silently vanishes — with no spoken aftermath. After: Clara and Arthur each gain a gentle reconciliation reflection topic (permanent lore, `requiresNpcMemory: { tag: 'clara_arthur_reconciled' }`), and the journal's "Around the lane" card lets the neighborhood's mended quiet be noticed rather than inferred from an absence.

**G-3 · The quiet accumulation (C-01).** A player who mostly *observes* — reads at the Book Nook, tends the garden, sits through golden hour — crosses the community-pulse threshold (books + harvests + loaves + memories ≥ 8, `emergentStories.ts:286-305`). The Discoveries tab gains a soft "Around the lane" card: the neighborhood feels different because of routines *the player performed*, phrased as the lane's warmth, not as a counter. Nothing was missed by not opening the journal; the card simply says what was already true.

**G-4 · The season turning (C-02).** Winter arrives (day 31). Fishing shifts to the winter pool (existing), the greenhouse sleeps (existing), and — new — Mina or Rowan mentions the frost in conversation through a seasonal slice topic; Rowan's beeline check-in already carries a hardcoded winter variant (`wilds.ts:92-95`) proving the appetite for this. In spring the topics rest. Nothing is lost by absence: every seasonal topic is renewable on return (`notSeenToday`), every season's pool is re-accessible, and year-round topics keep every resident conversational in all four seasons.

**G-5 · Meeting Rowan properly (C-02).** A fresh player walks to Fern Hollow Orchard on day 1 and talks to its keeper. Instead of the generic fallback line, Rowan has orchard talk: blossoms, skeps, his bench journal — 2-3 unconditional topics in his voice, with the orchard arc and beeline topics still gating his *deeper* layers as they do today.

**What the player is never shown:** no badge for seeds, no "n/7 stories found" counter, no toast announcing a memory exists, no checklist on seasonal content, no quest marker toward any of it. The audit's fairness rule (3) — *journal as memory, not completion* — is treated as a design law throughout (§L.3 names the banned idioms explicitly).

---

## H. Recommended architecture

**Principle: every addition is (a) authored dialogue content, (b) a pure derive function, or (c) a render of (a)+(b) in an existing surface. Nothing persists, nothing mutates WorldState, nothing new is scheduled.**

### H.1 Components and boundaries

| Component | Kind | Lives in | Talks to |
| :--- | :--- | :--- | :--- |
| Seed defect fixes (R-03/R-04) | Runtime fix (post-approval) | `emergentStories.ts` | its own tests |
| "Around the lane" derive card | Pure derive + view field | `journal.ts` (`buildPocketJournalView`) rendering `deriveEmergentStorySeeds` | `JournalDrawer.tsx` Discoveries tab |
| People-card chapter enrichment | View logic | `JournalDrawer.tsx` + `journal.ts` isNew keys | existing read-keys |
| Witness/friction/lore echo topics | Authored content | `src/game/dialogue/**` + `index.ts` append + golden regen | `requiresNpcMemory`, `excludesNpcMemories`, `surfacedMemoryEventIds` |
| Amends-precedence guard | Content-level condition composition (dormant DSL activation) | topics themselves (+ tests) | existing engine evaluation |
| Seasonal slice module | Authored content | `src/game/dialogue/everyday/seasons.ts` (new file) | `seasons` + `notSeenToday` + `weathers` conditions |
| Rowan day-1 pool | Authored content | `everyday/smalltalk.ts` (or seasons module) | none (unconditional) |
| Season-gate validation test | Test | `dialogue.test.ts` / registry test extension | `dialogueEngine.ts:383` |

### H.2 Data flow (seeds → player)

`WorldState` → `deriveEmergentStorySeeds(world)` (pure, capped 6) → `buildPocketJournalView` projects into a new read-only `aroundTheLane` field → `JournalDrawer` Discoveries tab renders ≤3 quiet cards below lane moments → People cards keep the per-resident chapter whisper (enriched to reflect seed-kind coverage consistently). **Read-state: seeds are excluded from read-keys and from badge sums** — transient mood-derived seeds ("quiet feeling") must not flicker the HUD badge or accumulate read-key churn (adversarial finding, adopted; rationale §L.2).

### H.3 Data flow (memories → dialogue)

Simulation/actions write memories (existing) → authored topics gate on `requiresNpcMemory` (existing, 19 precedents) → engine enforces knowledge gates (existing) → selection applies history penalties (existing) → `surfacedMemoryEventIds` marks memories mentioned (existing) → amends injection keeps precedence for direct-conflict conversations (existing; *enforced harder* via `excludesNpcMemories: ['player_blunt']` on observer topics so the amends conversation always leads — dormant-field activation, zero engine change, shape verified `types.ts:1007`).

### H.4 Determinism strategy

All derives stay RNG-free (emergentStories doctrine, `:42`); all content gates are functions of persisted state; seasonal gating uses the persisted/recomputed `world.season` — never wall-clock. No RNG-consuming feature is added anywhere in this milestone (the audit's C-04 rotation was the only RNG-adjacent item and is deferred; if ever revisited, it must use the `(simSeed, day, label)` stream idiom, `fishing.ts:315`).

### H.5 Performance

Seed derivation is bounded (10 residents, capped scans, memoized per journal open — `JournalDrawer.tsx:59-61`; social-foundation benchmark 0.02-0.075 ms, not re-benchmarked but structurally unchanged). Nothing new touches `tick()`, `onHudSync`, or per-frame allocations. The dialogue additions are static registry entries — zero runtime cost until selected. Mobile discipline (no `backdrop-filter` over WebGL, 44px targets, throttled HUD sync) is preserved by reusing existing surface patterns only.

### H.6 State ownership & persistence

Schema stays **v13**. No persisted state is added, removed, or re-keyed. localStorage gains nothing (seed surfaces deliberately opt out of read-keys). `computeWorldSaveRevision` untouched. Migration chain untouched — `migrations-guard.test.ts` must pass *unchanged*, which is itself a completion criterion.

---

## I. Story seed integration proposal (C-01, refined)

**Roadmap language:** "wire the dormant emergent-story seeds into a journal People/Stories surface (C-01)". **Refinement adopted here, with reasons:** the audit phrase is satisfied by the journal's *People* surface (chapter whisper — exists) plus the journal's *ambient derived* surface (Discoveries lane moments — the proven home for derived world-content, `journal.ts:1162-1177`). A new seed *list* in the Stories tab was considered and **rejected** (analysis §P.1; adversarial resolution AR-2): it would make Stories the third mixed authored/derived surface, force read-key tracking of transient mood-derived entries against the "whisper, not a log" doctrine (`emergentStories.ts:318-319`, doc 07 §3), and ~70% of its entries would restate facts the player already holds (first steps = own talk count; thank-you owed ≈ chapter keepsake line; open visit = invitation banner).

**Recommended shape (S1):**

1. **Discoveries tab — "Around the lane" card group.** `buildPocketJournalView` gains a derived `aroundTheLane` field: the top seeds from `deriveEmergentStorySeeds(world)` whose kind has no better home — `community_pulse` always; `open_visit` only when no active invitation banner exists (dedupe); the social kinds (`rift_bridging`, `shared_tradition`, `quiet_feeling`, `thank_you_owed`) **stay on People cards** where the chapter whisper already carries them. Render ≤3 cards, reusing lane-moment card styling. No isNew, no read-keys, no badge contribution.
2. **People tab — chapter enrichment.** The chapter line's coverage is verified consistent with seed kinds (it already composes bridging → tradition → keepsake → feeling → early-acquaintance); add: chapter-change awareness so a People card shows its "New" state when a resident's chapter text changes (today only notes trigger it, `journal.ts:846-847`) — a small, bounded use of existing per-card isNew machinery.
3. **Wiring integrity.** After this slice, `deriveEmergentStorySeeds` has a production consumer; the dormancy claim in the roadmap retires with a documentation update in the same PR (WORKLOG/CHANGELOG per merge governance — implementation-phase edits, listed here for the implementer).

**Explicitly out of this slice:** seed persistence, seed lifecycle state, per-seed acknowledgment, arc beats, dialogue reactions to seeds (D-02 handles the dialogue half through memories, not through seeds — simpler, and knowledge-gated for free).

**Preconditions:** R-03 and R-04 fixed and pinned (Slice 1). R-03 matters because a visible lane-level surface amplifies a pair-blind knowledge gate; R-04 matters because the "Around the lane"/chapter surfaces print the mislabeled emotion.

---

## J. Memory, witness and contextual dialogue proposal (D-02, scoped)

**Audit language:** "ship dialogue for dormant friction/witness memory tags (P1, pure content)". **Scope refinement adopted:** value is concentrated, not uniform — the adversarial review correctly split high-signal lore from flavor filler; the slice ships **10-12 topics**, not 25.

**J.1 Topic families (recommended authoring set):**

| Family | Tags consumed | Topics | Gates |
| :--- | :--- | :--- | :--- |
| Witness echo (warm) | `witnessed_chat` | 2-3 | `requiresNpcMemory { tags:['witnessed_chat'], unmentionedOnly, maxDaysOld:6 }` + `notSeenToday` |
| Witness echo (friction, gentle) | `witnessed_friction` | 2 | same pattern; valence-aware copy; observer never names the player as culprit |
| Participant friction aftermath | `encounter_friction` | 2 | participant memory; must not re-litigate — the amends pathway (existing injection, `dialogueEngine.ts:1002-1025`) keeps precedence |
| Blunt-speech observers | `player_blunt_observed` | 2 | + `excludesNpcMemories: ['player_blunt']` on the *speaker* so residents who were themselves the blunt target defer to their own amends conversation (dormant-field activation; shape verified `types.ts:1007`) |
| Permanent lore reflections | `gazebo_rift`, `clara_arthur_reconciled` | 2-3 | `requiresNpcMemory { tag, provenance:['firsthand','secondhand'] }`; tier-gated for weight (`minTier`), one-time or `maxSeenCount:1` |
| Story keepsake echoes | `moon_petals`, `postcard_delivered`, `chamomile_tea`, `brass_clapper`, `bell_mystery`, `shared_morning_pastry` | 2-3 | one representative topic per arc family; `unmentionedOnly` |

**J.2 Contextual integrity rules (content law for this slice, each with a test):**

1. **Knowledge boundary** — inherited, already enforced: speaker must hold the memory (D2 gate); nothing new needed.
2. **Amends precedence** — new, content-level: any topic referencing a friction the speaker *suffered from the player* must carry `excludesNpcMemories: ['player_blunt']` so the direct amends conversation leads; observers may mention the event but never assign blame.
3. **No shaming** — friction echo copy is valence-matched and gentle; the game never scolds the player for having been blunt (Pillar 6).
4. **Provenance honesty** — secondhand/rumor memory references must use the existing distortion-honest phrasing patterns (`gossip.ts:210-227`) or remain firsthand-only.
5. **Graceful expiry** — every new topic re-checks memory validity through the engine (existing `isMemoryExpired` behavior); eviction silences, never breaks.

**J.3 Engine change budget:** **zero**. All gates use existing evaluated fields; `excludesNpcMemories`/`requiresNpcMemoriesAny` are dormant *but already evaluated* — activation is authoring, not engineering (evaluation path verified at `dialogueEngine.ts:301-566`).

**J.4 What could go wrong and its guard:** the classic leak — a resident referencing an event they did not witness — is blocked by three enforced engine layers (D2 gate `:405-439`, witness gate `:449-465`, own-memories gossip `:174-236`); the residual risk is *tone* (blaming the player) and *precedence* (echo overriding amends), both handled by J.2.2/3 and pinned by tests.

---

## K. Seasonal dialogue and Rowan proposal (C-02, narrowed)

**K.1 Rowan pool.** Add 2-3 **unconditional** `daily_slice` topics in Rowan's voice (blossom counting, skep listening, bench journaling — his schedule already supplies the material, `residents.ts:572-631`). This fixes the verified day-1 fallback (§C2 of Workstream C; 0 of 14 unconditional topics are his) without touching his arc gating. A regression test asserts Rowan has selectable topics on a fresh save before any arc/flag exists.

**K.2 Seasonal slice module.** New `src/game/dialogue/everyday/seasons.ts` with **2 topics per season** (8 total), `residentId: 'any'`, gated `seasons: [<season>]` + `notSeenToday` (+ optional `weathers`), appended at the registry tail per the append-only contract, golden regen 110 → ~121, justification entries for every step.

**K.3 Hard design rule (born from Workstream C's risk finding):** **seasonal color, never seasonal exclusivity.** Seasonal topics are renewable whenever their season returns, never prerequisites for anything, never counted, and every resident's year-round pool keeps them conversable in all four seasons (the Rowan trap — a resident whose only renewable topic is season/flag-gated — is named in the proposal as the anti-pattern). The audit's fairness rules (knowledge-gated, never real-time-gated; no permanent exclusivity) are satisfied by construction: seasons are in-game time, fully cyclical, and missing a season loses nothing permanent.

**K.4 Repetition/exhaustion assessment (verified, not assumed):** selection penalties (same-day −28, seenCount×5 ≤ −20, last-topic −120 + skip, `dialogueEngine.ts:900-926`) plus 64 `notSeenToday` topics give the current pools a comfortable exhaustion horizon (~3-5 heavy-talk days to reach scored repeats, then a graceful fallback). The milestone does **not** re-engineer this; the added pools (Rowan +3, seasonal +8, D-02 ~11) extend the horizon where it is thinnest (Rowan, 'any' pool).

**K.5 Familiarity-band variants:** **deferred** (§U). No DSL field exists; expressing "familiar" via `talkedCountMin` (5 existing topics) is sufficient for this milestone, and adding a band condition is a small engine change that should ride a future content pass with its own justification — not this one.

**K.6 Season-gate test:** `dialogueEngine.ts:383` is currently exercised by zero topics and (per Workstream C's search) untested in anger; the slice adds a condition-evaluation test for `seasons` and a registry-test extension asserting every `seasons` value ∈ `SeasonType` (cheap content validation while the field has few users).

---

## L. Player-facing UX and journal integration proposal

**L.1 Surfaces used (all existing):** Discoveries tab (derived lane moments — precedent for the "Around the lane" cards), People tab (chapter whisper + isNew), DialogueSheet (the actual medium for D-02/C-02 content), HUD badge (unchanged), toasts (unchanged — not used for seeds).

**L.2 Notification discipline.** The journal badge sums per-section isNew (`journal.ts:1224-1231`). **Seeds are excluded from all isNew/read-key mechanics.** Reasons (adversarial finding AR-4, adopted with evidence): quiet-feeling seeds derive from runtime mood that refreshes intra-day — a read-keyed surface would flicker "new" state as moods shift; the read-key store is capped at 240 keys and mood-keyed churn would thrash it; and doc 07's "a whisper, not a log" doctrine is an argument *against* tracking ambient whispers. Players who never open the journal lose nothing: the same content reaches them as *dialogue* (D-02/C-02), which is the primary channel; the journal cards are the secondary, opt-in channel.

**L.3 Banned idioms (named explicitly so the implementer does not re-invent them):** no "n/7 stories discovered" counters; no stage counters ("Part n/N") on derived cards (the existing authored-storyline counters are grandfathered and out of scope); no per-seed toasts; no fifth tab; no always-on HUD tracker; no number on the "Around the lane" card group.

**L.4 Mobile/a11y:** reuse lane-moment card component styling (existing tested patterns: 44px targets, `useDialogA11y`, prose ≥15px, no horizontal overflow at 390px); the Discoveries tab already scrolls — the ≤3-card addition adds no new hit targets. A screenshot pass at 1440×900 and 390×844 against the existing baseline (`qa-screenshots/`) is part of the slice's exit criteria (structure-only change, so no new WebGL risk).

**L.5 Relationship-history gap ("when we became close"):** verified missing today (milestone pulse fires at tier-up, `actions.ts:961-988`, but the day is not recorded). **Deferred to STEP 4** — recording it implies persisted history (schema v14 territory). Named here so it is consciously deferred, not forgotten.

---

## M. Content authoring and validation

**M.1 Cost of a coherent dialogue story today (verified workflow):** new topics in a module → append at documented points in `src/game/dialogue/index.ts` → `npx tsx scripts/generate_dialogue_golden.ts` → written justification entry in `scripts/dialogue-topics-golden-justification.md` → condition tests. That is 3-4 files per content change; acceptable, not a rewrite target.

**M.2 Debt this milestone must pay before adding content:** the justification file documents 86→90, 90→95(96?), 96→101, 101→105 but **not 105→110** (LR-6 + teaching). Slice 2 backfills the missing entry and adds a merge rule to the slice definition: *no topic PR merges without its justification entry*. Optionally (DX, non-blocking): an `npm run dialogue:golden` alias for the raw tsx invocation.

**M.3 Validation gaps observed (documented, not expanded):** no script validates condition *fields* (a typo'd flag name fails only at runtime selection); no resident-reference validation beyond the registry test's name check (`dialogueRegistry.test.ts:104-112`). The full fix is audit item X-01 (STEP 6, explicitly not pulled forward). This milestone adds only the one-line `seasons`-value registry assertion (K.6) — bounded, in scope because the milestone itself introduces the field's first uses.

**M.4 Snapshots:** golden updates stay append-only at documented append points; mid-registry insertion remains forbidden (it renumbers all subsequent ids and breaks the sequence test). The D-02/C-02 slices are the first exercises of this discipline since LR-6 and will leave it better-documented than they found it.

---

## N. Testing strategy

Reuse the existing Node-runner patterns; **no new test machinery**.

| Layer | What | Where / pattern |
| :--- | :--- | :--- |
| Unit | R-03: rift-bridging requires pair-scoped player knowledge (cross-pair-silence pin: with `heardBellMystery` true, a *non-canonical* suppressed pair yields no bridging seed/chapter) | extend `emergentStories.test.ts` (SF3 pin style) |
| Unit | R-04: wistful-only path yields wistful label (not "sad") | same |
| Unit | Determinism + cap pins unchanged: same world → same seeds/order; >6 seeds → stable top-6; zero WorldState mutation (SF3-13) | existing pins must keep passing — regression guard |
| Unit | `seasons` condition evaluation (accept/reject per season); registry assertion: every `seasons` value ∈ `SeasonType` | `dialogue.test.ts` + `dialogueRegistry.test.ts` extension |
| Unit | `excludesNpcMemories` activation: speaker holding `player_blunt` memory is excluded from blunt-observer topics; speaker without it is included | `dialogue.test.ts` (field was tests-only before; now content-exercised) |
| Integration | Journal view with seeds: `aroundTheLane` present/absent rules (community_pulse always; open_visit deduped vs invitation banner); ≤3 cards; **no newCounts contribution**; badge sums unchanged | extend `journal.test.ts` |
| Integration | Knowledge boundary: witness/friction topics never select for a speaker without the memory; expired-memory silence | `dialogueContext.test.ts` patterns |
| Integration | Rowan day-1 non-fallback on fresh save | new, small |
| Content | Golden snapshot: count + id sequence + metadata equality; justification entry present for every regen (process test: file contains an entry naming the new count) | existing `dialogueRegistry.test.ts` + manual rule |
| Regression | Full suite green; `migrations-guard.test.ts` unchanged-pass (schema v13 proof); SF3-13 mutation pin; layer-boundary CI (Tarjan SCC) | CI |
| Mobile | Screenshot pass 1440×900 + 390×844 vs baseline; no console errors | existing headless-Chromium workflow (AGENTS.md rule 4) |
| App shell | If `JournalDrawer` structure changes: extend structural assertions for the new section (the suite is static analysis — it can pin the section's presence) | `app-shell.test.ts` |

**Deliberately not built:** snapshot-per-resident dialogue corpora, property-based fuzzing, a content-pack validator (X-01, STEP 6), performance CI gates (`journal_bench.ts` stays a script).

---

## O. Risks

| Risk | Class | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-03/R-04 surface amplification if unfixed | Determinism/integrity | Certain if unordered | Knowledge-boundary violation | Slice 1 gates Slices 3-5 |
| Transient seeds create journal noise / badge flicker | UX | Medium | Trust in journal signals | Seeds excluded from isNew/read-keys/badge (§L.2); ≤3 cards |
| Friction echo feels like blame | UX/tone | Medium | Pillar 6 violation | No-shaming content law + amends precedence guard + tests (J.2) |
| Knowledge-boundary regression in new topics | Integrity | Low (engine guards) | Omniscience leak | Engine layers enforced; integration tests per family |
| Seasonal topics invisible 3/4 of the year | Content | Certain if unmanaged | Dead content | Color-not-exclusivity rule + year-round pool requirement (K.3) |
| Golden-snapshot churn on every content PR | Process | Certain | Merge friction, discipline slip | Slice 2 hygiene; append-only contract; per-regen justification rule |
| `excludesNpcMemories` semantics misunderstood | Technical | Low | Wrong exclusion (silences or over-fires) | Unit tests at activation; field is simple tag-list, evaluation path read |
| JournalDrawer outside `SceneErrorBoundary` | Technical (pre-existing) | Low | Error blast radius on new render code | Documented in workstream A; hardening note attached to Slice 3 (bounded, non-blocking) |
| Scope creep (mastery, rotation, bands, arcs) | Scope | High without this doc | Milestone dilution | §U defers all four with reasons; owner gate on any re-inclusion |
| Save compatibility | Save | — | — | None possible: zero schema/persistence change; `migrations-guard` unchanged-pass proves it |
| Mobile performance | Mobile | Low | Frame pacing | Nothing touches tick/scene; derive memoized; screenshot pass verifies |

---

## P. Alternatives considered

**P.1 Seed list in the Stories tab** (Workstreams A/D original recommendation). Rejected: makes Stories a third mixed authored/derived surface when Discoveries already owns derived world-content; forces read-keys on mood-transient entries against the whisper doctrine; ~70% redundant with chapter/banner/own-counters. Evidence: `journal.ts:1190-1196` (Stories = authored), `journal.ts:1162-1177` (Discoveries = derived precedent), `emergentStories.ts:318-319` + doc 07 §3 (whisper doctrine).

**P.2 People-card-only, zero new surface** (adversarial reviewer's preferred alternative). Partially adopted: chapter enrichment and isNew-on-change are in; the "Around the lane" Discoveries card is retained because exactly two seed kinds (`community_pulse`, and `open_visit` sans banner) have no per-resident home, and Discoveries already renders exactly this class of derived ambient content — the delta is one derived view field + ≤3 cards, not a new surface.

**P.3 Persisted seed ledger / lifecycle state (schema v14).** Rejected: violates C-01's pure-derive contract, duplicates what state already implies, and spends the v14 budget that STEP 4 owns (milestone shelf). Seeds that "develop" already do so implicitly; authored *reactions* (D-02) deliver the felt development.

**P.4 Full seasonal breadth (4-6 topics/season + familiarity bands + NPC schedules seasons).** Rejected for now: volume without evidence of demand; residents.ts season conditions are a schedule-system change (WSP territory, "do not build a second simulation framework"); bands need a DSL field. Revisit as a content pass after the first seasonal slice is played.

**P.5 A "singular experiences" / event engine.** Rejected — explicitly in the audit's do-not-build register. The three-layer model (ambient variation → condition-gated authored moments → rare combination events) is already emergent from existing systems; this milestone strengthens layer 2 with content, not machinery.

---

## Q. Dependency graph

```mermaid
flowchart TD
    S1["Slice 1 — R-03 + R-04 fixes + pins\n(emergentStories.ts)"]
    S2["Slice 2 — golden justification hygiene\n(scripts/, docs truth)"]
    S3["Slice 3 — C-01 seed surface completion\n(journal.ts, JournalDrawer.tsx, tests)"]
    S4["Slice 4 — D-02 witness/friction/lore topics\n(dialogue modules, golden regen, DSL activation tests)"]
    S5["Slice 5 — C-02 Rowan pool + seasonal slice\n(dialogue modules, golden regen, season tests)"]
    DEF["Deferred: C-03 → STEP 4 (input contract)\nC-04 → Stage 5 revisit\nfamiliarity bands → future content pass"]

    S1 --> S3
    S2 --> S4
    S4 --> S5
    S1 -.-> S4
    S3 -.-> S5
```

Solid edges = hard prerequisites (S3 renders seeds whose defects S1 fixes; S4/S5 both mutate the golden snapshot and must serialize; S2 establishes the justification rule S4 first exercises). Dashed = ordering preference (S4 before S5 keeps golden churn one-directional; both may follow S3 freely).

---

## R. Implementation sequence (post-approval; nothing here has started)

**Slice 1 — Seed system defect fixes (precondition).**
- *Objective:* make the seed layer truthful before it becomes visible.
- *Scope:* R-03 — scope the `heardBellMystery` bypass to the canonical rift pair (or require pair-scoped player-known memory evidence); R-04 — wistful-aware label derivation.
- *Files:* `emergentStories.ts` (+ test). No other system reads these paths.
- *Risks:* behavior change in existing chapter lines (covered by pins).
- *Tests:* cross-pair-silence pin; wistful-label pin; full existing SF3 battery green.
- *Exit criteria:* both pins pass; 1139+ tests green; tsc clean.
- *Does not include:* any surface work.

**Slice 2 — Golden justification hygiene (docs-only).**
- *Objective:* restore content-auditability before adding topics.
- *Scope:* backfill the 105→110 justification entry; state the per-regen justification rule; optional `dialogue:golden` npm alias.
- *Files:* `scripts/dialogue-topics-golden-justification.md`, `package.json` (alias only, optional).
- *Risks:* none (no runtime).
- *Exit criteria:* justification file accounts for every historical regen including 110; no snapshot change.
- *Does not include:* any topic changes.

**Slice 3 — C-01 seed surface completion.**
- *Objective:* give the dormant list API a production consumer without a new list surface.
- *Scope:* `aroundTheLane` derive field in `buildPocketJournalView` (community_pulse; deduped open_visit) rendered ≤3 cards in Discoveries; People-card chapter isNew-on-change; seeds excluded from newCounts/read-keys.
- *Depends on:* Slice 1.
- *Files:* `journal.ts`, `JournalDrawer.tsx`, `journal.test.ts`, `app-shell.test.ts` (structural assertion), screenshot pass.
- *Risks:* view regressions (covered by journal tests); error-boundary note (§O).
- *Exit criteria:* `deriveEmergentStorySeeds` imported by production view; badge sums provably unchanged; mobile screenshots clean.
- *Does not include:* People-card seed list, fifth tab, read-keys for seeds, toasts.

**Slice 4 — D-02 witness/friction/lore echo topics.**
- *Objective:* give the neighborhood's remembered life a voice.
- *Scope:* the 10-12 topics of §J.1; `excludesNpcMemories` activation with unit tests; golden regen + justification entry.
- *Depends on:* Slice 2 (rule); Slice 1 (indirect — lore topics must not inherit mislabeled context).
- *Files:* 2-4 dialogue modules + `index.ts` append points + golden + justification + tests.
- *Risks:* tone (no-shaming law); exclusion semantics (tests); golden sequence (append-only).
- *Exit criteria:* every §J.1 tag family has ≥1 consumer or a documented deferral note; knowledge-boundary integration tests green.
- *Does not include:* perception-based dialogue (needs new DSL — deferred), rumor-flavor friction gossip expansion.

**Slice 5 — C-02 Rowan pool + seasonal slice.**
- *Objective:* fix the day-1 Rowan gap; prove the `seasons` pathway with a small, reversible content set.
- *Scope:* 2-3 Rowan unconditional topics; `everyday/seasons.ts` with 8 seasonal topics; season-gate unit test + registry assertion; golden regen + justification.
- *Depends on:* Slice 4 (serial golden updates).
- *Files:* `smalltalk.ts` (or new rowan module), new `seasons.ts`, `index.ts`, golden, tests.
- *Risks:* seasonal starvation anti-pattern (rule K.3); golden churn (bounded, justified).
- *Exit criteria:* Rowan fresh-save test green; ≥8 `seasons`-gated topics with valid values; color-not-exclusivity audit (every affected resident retains year-round topics).
- *Does not include:* schedule season conditions, familiarity bands, rotation changes (C-04).

**Sequencing rationale.** The roadmap's "first item: wire the seeds (C-01)" is preserved as Slice 3 and remains first *among feature slices*; Slices 1-2 are preconditions the adversarial gate established (a visible surface must not amplify a knowledge-boundary defect; content must not be added on top of undocumented snapshot state). D-02 before C-02 because both end in golden regens and D-02's exclusion-guard tests should exist before seasonal content shares the same snapshot churn. The milestone is four bounded, independently shippable feature changes across five slices — not one mega-PR.

---

## S. Parallel implementation strategy (for the eventual implementation, post-approval)

- **Parallel-safe pair:** Slices 3 and 4 touch disjoint files (`journal.ts`/`JournalDrawer.tsx` vs `dialogue/**`+golden) after their preconditions land. Two agents could hold them concurrently with zero merge surface.
- **Sequential pairs:** Slices 1→3 (same module family); Slices 2→4→5 (same golden snapshot — one writer at a time; the justification file is a shared sequential resource).
- **Ownership boundaries:** Slice 3 owner must not edit dialogue modules; Slice 4/5 owner must not edit journal UI. Shared files: none between lanes; `index.ts`+golden+justification within the dialogue lane only.
- **Review gates:** each slice lands as its own PR through the existing gates (tsc, test, app-shell, layer-boundary, build) + the golden-justification rule for dialogue slices; per governance rule 20, the D-02 content slice (the one touching player-facing tone) gets an independent adversarial content review before merge.
- **Agent constraints:** implementation agents may not spawn subagents (governance rule 18); the lead owns integration.
- **Merge-risk notes:** dialogue lane touches `index.ts` append points documented in-file; journal lane touches the view's final projection block — rebase order S3 then S4/S5 minimizes conflict surface.

---

## T. Completion criteria (measurable, evidence-based)

1. **Dormancy retired with proof:** `deriveEmergentStorySeeds` has ≥1 production consumer (import check + journal view test); the roadmap's "verified dormant" note is updated in the merge's documentation pass.
2. **Voice coverage:** every memory tag family listed in §J.1 has ≥1 dialogue consumer or an explicit deferral note in this proposal's addendum; verified by grep + test.
3. **Rowan parity:** ≥2 unconditional Rowan topics; fresh-save test proves day-1 non-fallback.
4. **Seasonal pathway proven:** ≥8 topics carry valid `seasons` gates; the previously untested engine branch (`dialogueEngine.ts:383`) has unit coverage; registry assertion prevents invalid season values.
5. **Integrity:** R-03/R-04 pins green; all SF3 pins green unchanged; knowledge-boundary integration tests green; amends-precedence test green.
6. **Persistence purity:** schema v13 unchanged; `migrations-guard.test.ts` passes unchanged; SF3-13 zero-mutation pin green; no new localStorage keys.
7. **UX discipline:** badge sums unchanged by seeds (test); no counters/toasts/checklist idioms on new surfaces (code review + app-shell assertion); mobile screenshots clean at both viewports with 0 console errors.
8. **Process:** golden count reflects the new total; justification file contains an entry for *every* regen including the backfilled 105→110; CI green on every slice PR.
9. **Counting what matters, not volume:** the milestone's success metric is the §G scenarios being reachable in a played save (manually verifiable from the simulation), not topic counts — counts appear in this document only as scoping bounds.

---

## U. Deferred work (explicit, with reasons and revisit conditions)

| Item | Deferred to | Reason | Revisit condition |
| :--- | :--- | :--- | :--- |
| C-03 mastery consequences | STEP 4 (Memory That Lasts) | No mastery state exists; safe inputs are monotonic lifetime counters only (`booksRead`, `totalHarvests`, `kneadingSessions`, `projectsAdmired`); `waterStreak`-style inputs are **banned** (reset on harvest/missed nights/winter rest, `types.ts:91` — punishes breaks, violates Pillar 6); expressive gated actions need action plumbing (not pure derive). | STEP 4's schema v14 work begins; input contract above is the starting point |
| C-04 seasonal registry rotation | Stage 5 (seasons/festivals content pass) | Rotation substantially exists (seasonal fishing pools, day-seeded venue cycles, winter dormancy); re-keying is cosmetic with real churn cost and would *reduce* within-season variety now | A festivals design doc needs concrete seasonal rosters |
| Familiarity-band dialogue variants | Future content pass | No DSL field; `talkedCountMin` suffices for current needs; field addition deserves its own design + golden cycle | When a second band-driven content set is authored |
| Seed arcs / lifecycle beats | Beyond STEP 3 | Standing observations + authored reactions (D-02) deliver the felt development without a lifecycle engine; true arcs need designed beat structure | After this milestone is played and the audit's singular-experiences revisit condition triggers |
| Perception-informed dialogue | Future (small engine addition) | `npcPerceptions` has zero DSL surface; first use should ride a designed case, not this milestone | With D-07 (compositional encounter topics) per audit dependency D-01 |
| Journal relationship-history ("when we became close") | STEP 4 | Requires persisted history | schema v14 |
| Milestone shelf / memory-cap transparency | STEP 4 (F-06) | Roadmap-assigned; guard-test-first | STEP 4 start |

---

## V. Final recommendation

**What to implement first (after owner approval):** Slices 1 and 2 immediately (they are small, riskless, and unblock everything); then Slice 3 (C-01 refined — the roadmap's first item, now honest about placement), with Slice 4 (D-02 scoped) in the parallel lane; Slice 5 (C-02 narrowed) last, serializing the golden snapshot.

**Why this shape:** it is the maximum player-value extraction from the existing architecture at minimum architectural cost — two bug fixes, one derived view field + ≤3 cards, ~20 authored topics across two gated families, and one new content module. It retires every dormancy claim in the roadmap's STEP 3 row, pays a real process debt, and defers (with contracts) everything that would otherwise become an engine.

**What to combine:** R-03+R-04 in one slice (same file, same pin style); Rowan + seasonal in one slice (same golden cycle, shared theme).

**What to separate:** journal UI from dialogue content (disjoint owners, parallel-safe); documentation hygiene from everything (lands first).

**What to reject:** a Stories-tab seed list (mixed-home precedent + transient read-keys); seed persistence or lifecycle state; a mastery system built on streaks; registry re-keying; any event engine.

**What to defer:** C-03 → STEP 4 with the monotonic-counter input contract; C-04 → Stage 5; familiarity bands → future content pass; relationship history → STEP 4; seed arcs → post-milestone revisit.

**Optimal next implementation task after proposal approval:** Slice 1 (R-03 + R-04 fixes with pins) — it is the smallest change that every other slice depends on, it is fully covered by the existing test chassis, and it makes the seed layer trustworthy before any player ever sees it.

---

*End of proposal. Status: PROPOSED. This document and its two companions (`00-index.md`, `02-adversarial-review.md`) are the only files this investigation created; no runtime, gameplay, test, snapshot, CI, or dependency file was touched.*

