# JoltPhysics.js Integration & Collision Architecture Audit — Decision Record (2026-11-30)

> **ARCHITECTURE DECISION RECORD.** This document is the repository's curated integration of the **JoltPhysics.js Strategic Integration, Collision Architecture and Physics Engine Audit** (final, 2026-11-30). The complete audit record — all 18 chapters with full tables, source evidence, external research and methodology — is preserved in two original deliverables held in this directory, pinned here by SHA-256:
>
> | Original | Size | SHA-256 |
> | :--- | :--- | :--- |
> | `LITTLE-SOMEWHERE_JoltPhysics-Integration-Audit.pdf` (29 pp) | 447,911 B | `82e46f403c1cb336514118a216aa3ad458d492684730653fb5d272687c5caf78` |
> | `LITTLE-SOMEWHERE_JoltPhysics-Integration-Audit.docx` (177 paragraphs, 10 tables) | 47,178 B | `11c6ebc84e1c1dccfc2867e946309182a598a70f6d6fe2369d1e522b3bba156f` |
>
> Both originals are **preserved in this directory** alongside this record (precedent: [`Lifetime-Game-Strategic-Audit-2026-11-30.pdf`](Lifetime-Game-Strategic-Audit-2026-11-30.pdf)) — the SHA-256 checksums above verify fidelity of the in-repo copies against the delivered originals. Where this digest and the original record or the live repository disagree, **the live repository wins** — re-verify before acting.

**Audit basis:** `main @ 807286d` (merge of the Candidate A integration with `origin/main f51981e`, committed 2026-11-30 09:17 UTC; working tree clean; 1,174/1,174 tests passing at audit time; `tsc` clean; vite build green). Method: six read-only investigation workstreams (collision/player movement; navigation/NPC spatial behavior; JoltPhysics.js technical; mobile/performance; architecture design; adversarial review), no sub-agent recursion, no repository writes. Every pivotal claim re-verified in source by the audit lead; numeric claims recomputed programmatically.

**STATUS: decision accepted — implementation of Phases 0–4 authorized separately (see WORKLOG entries following this publication). Phases 5–6 remain gated.**

---

## 1. Final verdict (preserved verbatim in intent)

> **DO NOT ADOPT JOLTPHYSICS.JS AT THIS TIME.**

**DO NOT ADOPT JOLTPHYSICS.JS** — nor any physics engine (Rapier, Havok, planck, cannon-es) — **at this time**. LITTLE SOMEWHERE does not have a physics problem; it has a **spatial data-architecture problem**. Improve the existing collision and spatial architecture with targeted consolidation work. **Confidence: 85%.**

This is **not** a permanent prohibition on physics engines. The door stays open through a natural two-to-three-function seam (§7 below), and concrete re-evaluation triggers are defined in §10. If a trigger fires, the decision re-enters evaluation with the audit's benchmark plan (Chapter 8.2 of the full record) as its evidence requirement.

The audited reality is small and concrete: the entire exterior world collides against **16 axis-aligned boxes and roughly 40 circles**, queried by closed-form point tests with radius inflation; interiors use **five hand-copied variants of the same ~30-line resolver**; NPC navigation is a hand-authored waypoint graph with A-star; there are no dynamic bodies, no stacking, no impulses, no projectiles, and no momentum gameplay anywhere in the roadmap. Adding a ~2.0 MB WebAssembly engine (roughly 2.5× raw payload, 2.6× compressed on this app) with a fixed 128 MB non-growable heap, fully manual memory management, only a `CharacterVirtual` controller, explicitly non-deterministic broadphase queries, and no official top-down example would purchase solver power the game will never invoke, at the cost of the properties that make this codebase trustworthy: deterministic byte-identical replay, a DOM-free/Three-free Node-testable game layer, and a mobile-first payload budget.

## 2. Verified weaknesses (the actual problem set)

Each finding below was verified in source by at least two independent investigators, anchored to `807286d`:

1. **Interior collision fragmentation.** Five hand-copied bounds + obstacle tables + walkability functions + resolvers + hub routers (`cottage.ts` 207–316; `bakery.ts` 228–333; `bookNook.ts`; `copperwheel.ts`; `greenhouse.ts`), plus a sixth pattern for the exterior. Adding one room today touches at least four files plus a comment-coupled scene module.
2. **Three location dispatches.** `isLocationPointWalkable` (`walkability.ts` 23–43), an if-chain in `stepPlayerMovement` (`playerController.ts` 324–334), and a third dispatch in the canvas tap-walk path (`NeighborhoodCanvas.tsx` ~1904–1945).
3. **Three ad-hoc collision radii.** Player 0.48 (`playerController.ts`), NPC 0.38 (`navigation.ts`), interior/seat paths 0.42 (`walkability.ts` 27) — de-facto collision profiles with no declared authority, pinned separately by tests.
4. **Comment-based scene mirroring.** Scene meshes duplicate collision tables with correctness maintained by comments (`bakeryInterior.ts` line 13; `orchard.ts` line 24; `buildings.ts`) and indirect sampling tests (`src/scene/spatialInvariants.test.ts` SPAT-01..06); there is no structural contract test asserting footprint set-equality, and no shared data source.
5. **Corner contact is a full stop.** `resolveMovement` returns the current position when both axes are blocked; diagonal pushes into concave corners halt entirely (mitigated in practice by tap-walk stuck recovery and widened pinch geometry).
6. **Player movement is frame-coupled.** World/NPC simulation steps on a fixed 0.05 s accumulator (byte-identical replayable); the player consumes frame delta in slices of at most 0.05 s. Player movement functions are pure, so exposure is confined to input timing. The audit **rejected** moving the player onto the fixed clock as an unevidenced feel-regression risk against a tuned movement envelope (`playerFeel.test.ts`).
7. **Player-versus-NPC overlap.** NPCs separate from each other and the player; the player's resolver never checks NPCs. A soft design choice in a cozy game — now documented as one.
8. **No bridge yielding protocol.** The 0.72 u bridge deck is narrower than two NPCs; separation fights path-following; the stuck loop resolves conflict by blacklisting the destination activity.
9. **Seats are claimed by teleport.** Arrival snaps onto `seatPos`; stand-up relocates via radial recovery.
10. **NPCs cannot path into buildings.** The single interior occupant is a teleport-placed invitation host, one worldwide.
11. **No runtime mutability.** No code path writes to any obstacle array; placed decoration is cosmetic. A future-capability gap (Decorating pillar), not a current defect.
12. **No spatial index.** All proximity queries are linear scans; encounter pairing is O(N²). Cheap at N=10; a scaling consideration, not a defect.
13. **Ground-height duplication.** `getGroundHeightAt` hard-codes three elevation regions whose bounds also exist in scene builder geometry, duplicating the `groundSurfaces.ts` single-table two-consumer pattern that already works.
14. **Forensic finding: an undocumented, abandoned physics experiment.** `node_modules` contained `@dimforge/rapier3d-compat` 0.12.0 — present in `package-lock.json`, absent from `package.json`, zero references anywhere in source or docs. Exactly the drift the audit process exists to catch.

**Post-publication correction (finding 14 retracted, 2026-12-01 — documented for honesty, same discipline as the retracted tunneling hypothesis):** re-verification at the Phase 0 implementation showed the lockfile entry is **not an abandoned experiment** — `@dimforge/rapier3d-compat ~0.12.0` is a declared regular dependency of `@types/three` 0.187.0 (DefinitelyTyped ships Rapier type definitions for three.js physics examples), confirmed in both the lockfile dependency graph and `node_modules/@types/three/package.json`. It therefore cannot be pruned without corrupting the dependency graph, and `npm ci` would legitimately restore it. It is a dev-graph artifact: zero source/docs references (re-verified), **zero occurrences in the built production bundle** (`dist/assets/index-*.js` grep count 0), no payload or runtime impact. No action needed; the governance item below is closed as a no-op with this recorded rationale.

**Retracted finding (documented for honesty):** the early "sprint-speed tunneling through the 0.12 u bridge rail" hypothesis was **disproven** during adversarial review. Radius inflation makes the effective blocked band 1.08 u for the player against a maximum substep of 0.38 u; a brute-force sweep over 6,321 legal starts × 128 headings × 400 steps found zero band crossings. The retraction confirms the system's primitive (radius-inflated point tests) is sound; the real costs live in duplication and coupling, not collision mathematics.

## 3. Why an engine is rejected (capability-versus-need)

Every capability the game needs — static collision, kinematic character movement, spatial/interaction queries, trigger zones, ground-height patches, placement validation, richer avoidance — is either already delivered analytically or is a well-bounded extension of the existing pure-TypeScript layer. Nothing in the Required rows of the requirements matrix (full record, Chapter 6) is a solver capability.

Key verified JoltPhysics.js facts (fetched 2026-11-30; full citations in the preserved record's appendix): `jolt-physics` v1.1.2 wraps upstream Jolt 5.6.0; 2,027,832 B wasm (~0.75 MB gzip) + ~970 KB glue; fixed 128 MB non-growable WASM heap that aborts on exhaustion; fully manual memory lifecycle; same-binary-only determinism with **explicitly non-deterministic BroadPhaseQuery**; no official top-down or zero-gravity example; multithreaded flavours impossible on GitHub Pages (no COOP/COEP); iOS WebKit jetsam risk under combined WebGL+WASM pressure. Payload impact: ~2.5× raw / ~2.6× compressed app payload, plus a deferred-init lifecycle the current synchronous boot does not have.

Alternatives evaluated (full record, Chapter 9): full custom spatial subsystem (partially adopted — narrowed, see §6), Rapier (strongest candidate *if* an engine is ever justified), Havok, planck.js, cannon-es — all rejected on cost-profile-versus-need grounds.

## 4. Determinism and persistence law (unchanged by this audit)

- **Replay scope, declared:** deterministic core = schedules, activities, NPC navigation, encounters, memories, world reducers (byte-identical replay tests pin it). Non-deterministic by design = player motion timing, rendering, audio. The consolidation does **not** move this boundary.
- **Mutation discipline:** any future obstacle mutation (Decorating, seasonal props) must occur only inside world reducers using the seeded RNG. The `sideFlags` registry is the sanctioned persistence channel; nothing engine-owned ever enters world-state; no save-schema bump for spatial state.
- **Saves store intent, not spatial state** (e.g. a placed bench saves `{ itemId, zone, x, z }`; the obstacle registry re-derives collision on load) — doubling as the iOS tab-reload rebuild path.

## 5. Recommended architecture (what implementation must build)

A new `src/game/spatial/` module — pure TypeScript, layer-law clean (no DOM, no Three.js), Node-testable:

```
src/game/spatial/
  schema.ts     one obstacle schema: Box | Circle (+ Capsule when authoring demands);
                named radius constants: PLAYER_R 0.48 / NPC_R 0.38 / INTERIOR_R 0.42
  zones.ts      RoomDefinition table: bounds, obstacles, seats, hubs, doors per zone
                (one authority replacing five interior copies + exterior defaults)
  query.ts      THE single facade: walkablePoint(zone, p, r) / segmentClear(a, b, r) /
                resolveZoneMovement(zone, from, to, r)
                [this 2–3 function boundary is also the future engine seam —
                 no abstraction layer beyond it]
  sweep.ts      segment-swept point tests (opportunistic hardening)
  ground.ts     GroundPatch table generalizing the groundSurfaces.ts precedent
  registry.ts   exterior registry built from BOX_OBSTACLES / CIRCLE_OBSTACLES (order-stable)
```

**Consumers change by delegation, not rewrite:** `worldMap.isPointWalkable` and `resolveMovement` keep their signatures and become delegates; the five interior `is*Walkable` / `resolve*Movement` functions become one-line delegates onto the zone registry (**names preserved, so their existing test batteries run unmodified as the equivalence proof**); the three dispatch sites collapse onto the query facade; ground lookups delegate to `ground.ts`. `navigation.ts` A-star, schedule logic, seating, invitations and the determinism core are explicitly untouched.

**The engine seam:** no `PhysicsAdapter` interface, no DI container, no backend class. After consolidation, the engine-facing surface of the whole game is two or three pure functions in `query.ts`. A future `spatial-jolt/` or `spatial-rapier/` adapter could implement the same signatures. An engine earning that door must meet four pre-declared non-negotiables: byte-identical replay compatibility for everything the determinism suite pins; lazy initialization after first render; full rebuild-from-save; heap ≤ 64 MB on iOS.

## 6. Scope decision register (what ships now vs. what stays gated)

| Item | Decision | Rationale |
| :--- | :--- | :--- |
| Zone consolidation (interiors into `zones.ts` + query facade) | **Ship now** | Findings 1–3; a sixth interior is a when-not-if cost multiplier; per-room tests give a free equivalence proof |
| Named radius constants | **Ship now** | Finding 3; zero-risk clarity; full CollisionProfile gating deferred |
| `ground.ts` consolidation | **Ship now** | Single-table two-consumer pattern already proven by `groundSurfaces.ts`; removes triple-maintained elevation bounds |
| Scene-collision contract tests | **Ship now (re-scoped)** | Executable footprint set-equality for deliberately mirrored geometry, with a documented exceptions list (`pond_driftwood_log`). Mesh derivation from data was **rejected** — visual intent legitimately diverges from collision intent (art charter: handcrafted multi-scale silhouettes) |
| Swept-segment hardening in `resolveMovement` | **Ship opportunistically** (~50 lines + battery) | Not fixing a live bug (tunneling disproven) — cheap insurance as speeds, substep budgets or collider sets evolve |
| Uniform-grid broadphase | Deferred until body count ≳ 500 or measured query cost matters | 15 boxes + 39 circles scan in microseconds today; a rebuild-on-mutation grid adds a bug class for zero measurable gain |
| Capsule shape | Deferred until rails/fences authoring demands it | No current consumer |
| CollisionProfile gating (placement/trigger/pet profiles) | Deferred; rides with the Decorating design | Profiles distinguish object classes only when flag-gated/table collision exists |
| Runtime-mutable obstacle registry | Deferred to Decorating implementation; ride the existing `world.sideFlags` registry, not a save-schema bump | Schema bumps are expensive; `sideFlags` already persists world mutation without version changes |
| Spot reservations (generalized occupancy) | Deferred to indoor-patrons design; name it **spot-claiming**, NOT occupancy (name collision with `occupancy.ts`) | Current scalar seat + single interior host is a content scope, not an engine gap |
| NPC yielding / local avoidance protocol | Deferred to NPC-density design; pure functions on the existing separation point | AI-layer investment; neither physics nor collision facade fixes it |
| Player joins the fixed 0.05 s clock | **Rejected** | The entire movement-feel investment is tuned at frame-rate dt; frame-coupled player motion is documented as accepted behavior with replay scope = NPC/world sim. Revisit only with a playtest-proven feel win |

## 7. Phased roadmap (dependency-ordered)

| Phase | Objective and scope | Key files | Acceptance / rollback |
| :--- | :--- | :--- | :--- |
| 0. Foundations (no behavior change) | Create `src/game/spatial/` (schema, query signatures, named radii); golden differential probes capturing current walkability/resolver outputs; decision record (+ finding-14 forensic correction — see §2 retraction note) | `src/game/spatial/*`; docs | Zero imports of `spatial/` outside its own tests; probes byte-equal to live functions. Rollback: delete new files |
| 1. Exterior delegation | Registry built from `BOX_OBSTACLES`/`CIRCLE_OBSTACLES`; `isPointWalkable`/`resolveMovement` become delegates, order-stable | `worldMap.ts`, `spatial/registry.ts` | Probe equality; perf pin (< 2 ms/tick at N=10) holds. Rollback: restore original functions (same signatures) |
| 2. Zones: interiors consolidated | Five rooms become `RoomDefinition`s; interior walkable/resolvers become one-line delegates; three dispatches collapse onto the query facade | `spatial/zones.ts`, cottage/bakery/bookNook/copperwheel/greenhouse `.ts`, `walkability.ts`, `playerController.ts`, canvas tap path | All five per-room spatial batteries pass **unmodified** (equivalence proof); seating battery green. Rollback: delegates revert per file |
| 3. Ground + contracts | `ground.ts` consolidation of elevation patches; scene-collision contract tests for mirrored geometry with exceptions list | `spatial/ground.ts`, `groundSurfaces.ts`, `worldMap.ts` 563–587, scene interior builders (tests only), new contract test files | SPAT belt green; ground probes equal; contract tests pass with documented exceptions. Rollback: tests removed, ground delegates revert |
| 4. Sweep hardening (opportunistic) | ~50-line segment-swept check inside `resolveMovement` + adversarial thin-collider test battery | `spatial/sweep.ts`, `worldMap.ts` | New battery green (sprint/perpendicular crossings, corner slides); movement-feel suites byte-green. Rollback: single-flag revert to endpoint tests — **exercised (see the Phase-4 outcome note below)** |
| 5. Mutability + profiles **[GATED: Decorating design authorization]** | Mutable SpatialObject insertion via placement reducers; placement profile validation; persistence via sideFlags (no schema bump) | `spatial/registry.ts`, `actions.ts` reducers, `types.ts` sideFlags keys | Placement cannot seal doors/seats; replay hashes stable; migrations-guard untouched. Gate: requires explicit design + authorization |
| 6. NPC spatial layer **[GATED: NPC-density design]** | Yield/pass protocol in narrow passages; spot-claiming reservations; indoor patrons; spatial index only if measurements demand | `navigation.ts`, `simulation.ts`, occupancy replacement module | Encounter/crowding batteries; determinism hashes unchanged; perf gates at target N. Gate: requires explicit design + authorization |

Engine adoption (Jolt or Rapier) is **not** a phase in this roadmap. It re-enters only through the triggers in §10, with the Chapter 8.2 benchmark plan as its evidence requirement.

**Phase-4 outcome note (2026-12-01 — executed as a spike, rolled back per the pre-declared rollback):** the swept-segment guard (≤ 0.19 u mid-segment samples of the radius-inflated point test, guarding all three accept paths of the axis-slide resolver) was implemented and evaluated against this roadmap's own acceptance bar. Findings, measured at `main` post-Phase-3:

- At true gameplay step lengths the guard is inert: **0 divergences** vs the endpoint-only resolver across 104,544 exterior sprint-step probes (0.38 u) and 18,720 bakery indoor-step probes (0.12 u), dense grid × 32 headings.
- But the movement suites pin resolver **geometry** (not gameplay speed): at the unit displacements those tests exercise (diagonals up to ~1.5 u), mid-segment samples land inside an obstacle's radius-inflated band although both endpoints and the straight path are legitimately clear — the guard over-rejects tuned diagonal slides and `bakery.test.ts` / `bookNook.test.ts` ("slides along walls instead of sticking") fail. This is precisely the tuned movement envelope the audit refused to regress (§6: player-clock rejection rationale).
- Per the roadmap's pre-declared rollback ("single-flag revert to endpoint tests"), the integration was reverted; the resolver remains endpoint-only. **Re-entry criteria:** a measured tunneling-class need (faster speeds, larger substep budgets, thin colliders) AND a core-crossing algorithm (segment-vs-AABB distance rather than inflated-point sampling) AND a playtest-proven feel win — the same evidence bar as the engine re-evaluation triggers in §10.

## 8. Test strategy (the regression belt)

The existing suite is the belt: per-room spatial batteries, seating and stand-spot recovery, navigation reachability at both radii, spatial invariants (SPAT-01..06), determinism hashes (byte-identical replay, 2000-tick stability), tick-load performance pins, and the movement-feel envelopes. New tests pin only intent the current suite cannot see:

- **Golden differential probes** (Phases 0–1): deterministic grids of world points and movement segments whose outputs under the current implementation are captured and asserted byte-equal against the delegated implementations — the equivalence proof for consolidation.
- **Thin-collider sweep battery** (Phase 4): sprint-speed crossings of the thinnest colliders from all headings, corner-slide continuity, tap-targets beyond thin walls.
- **Scene-collision contract tests** (Phase 3): footprint set-equality between mirrored scene geometry and spatial entries, plus the reviewed exceptions list as explicit assertions. Tests must fail when a meaningful spatial regression occurs and must not fail because an unrelated decorative object changes; visual geometry and collision geometry remain deliberately different artifacts.
- **Ground continuity tests** (Phase 3): elevation patch boundary continuity (the `groundSurfaces.ts` seam rules generalized).
- **Placement validation tests** (Phase 5, gated) and **yield-protocol tests** (Phase 6, gated) — deferred with their phases.

Determinism hash suites run unmodified in every phase; **any diff is a hard stop**. Do not modify tests to make an incorrect implementation pass; do not weaken assertions; do not delete tests.

## 9. Risk register (condensed)

| Risk | Severity / likelihood | Mitigation | Trigger to watch |
| :--- | :--- | :--- | :--- |
| Spatial fragmentation grows with each new interior/region before Phase 2 lands | Medium / High | Execute Phases 0–2 soon; forbid new per-room copies in review | Any PR adding a sixth `is*Walkable` copy |
| Contract-test drift: mirrored geometry changes without updating collision tables | Medium / Medium | Phase 3 contract tests fail loudly on footprint mismatch | Interior redesign PRs |
| Engine re-adoption attempt without decision record (recurrence of the Rapier orphan) | Medium / Medium | This decision record + CI-visible dependency allowlist; orphan pruned deliberately | Any physics dependency in `package.json` |
| Player feel regression if clock unification is ever revisited | High (feel) / Low (gated out) | Rejected by the audit; requires playtest-proven win to reopen | Any PR moving player onto simAcc |
| JS query cost growth with residents/props | Low now / Medium later | Perf pins; index gate pre-declared (N ≳ 500) | Tick-cost trend in benchmarks |
| Determinism broken by spatial mutation outside reducers | **Critical** / Low | Mutation discipline (§4); determinism hash hard-stop | Any replay-hash diff |
| iOS WASM memory if an engine is adopted later | High (then) / Gated | Heap ≤ 64 MB, deferred init, rebuild-from-save, benchmark gates | Engine revisit triggers (§10) |
| Upstream churn in a future engine dependency | Medium / Medium | Pin exact versions; adapter seam isolates surface | Release notes of pinned engine |

## 10. Re-evaluation triggers for Jolt/Rapier (preserved)

A new engine decision cycle is triggered by any of:

1. The roadmap adds **momentum gameplay**: pushable carts, throwable objects, knockable props, stacking.
2. **Real 3D terrain** (heightfields, slopes) replaces authored ground patches as the primary ground model.
3. Mover/body count approaches a scale where **measured JS query cost misses the frame budget** (order 500+ dynamic participants).
4. **Ragdolls or physics-driven animation** enter the art direction.
5. Any trigger fires → benchmark per Chapter 8.2 of the full record, evaluate Jolt (single-threaded) vs Rapier on measured evidence, require the four seam non-negotiables (replay compatibility, deferred init, rebuild-from-save, heap budget).

## 11. Live-repository reconciliation record (at publication)

The audit was conducted at `807286d`. At publication time, `origin/main` stood at **`62791b3`** — nine commits ahead (`eedd565` Neighborhood Echoes, `ebb106e` PR #64 merge, `20356f0` botanical catalog + flora diversity, `9ff5731`/`be4251e` governance docs, `1398376`/`8391fdd` character visual evolution, `c240adb` emergent story threads wiring, `62791b3` Neighborhood Echoes lifecycle fix). Reconciliation, verified directly at publication:

| Audit claim (@ `807286d`) | Live state (@ `62791b3`) | Status |
| :--- | :--- | :--- |
| All 14 findings + retraction, anchored to specific source regions | `git diff --name-only 807286d..62791b3` touches **zero** collision/walkability/navigation/ground/occupancy/interior-collision source files (verified per-commit and cumulative) | **All findings hold verbatim** |
| Canvas dispatch/timing regions | Delta to `NeighborhoodCanvas.tsx` is flora/prop visual dressing only (imports, group extraction, dispose handlers) — no dispatch or timing changes | **Holds** |
| Baseline suite "1,174/1,174" | **1,211/1,211 tests pass, 0 fail** (31 s), `tsc` clean, vite build green, layer-boundary guard clean — executed at publication | **Current truth** |
| Orphaned `@dimforge/rapier3d-compat` 0.12.0 in lockfile, absent from `package.json` | Still present (grep-verified at `62791b3`) | **Corrected post-publication** — transitive dependency of `@types/three` 0.187.0, not an orphan; see the retraction note under §2 finding 14 |
| Scene mirroring surfaces (`bakeryInterior.ts`, `orchard.ts`, `buildings.ts`) | `buildings.ts` visually evolved; NEW flora modules (`neighborhoodFlora.ts`, `botanicalCatalog.ts`) added — all visual-layer; no new collision authority introduced | **Holds; Phase 3 contract tests must derive footprints from current source, not audit line numbers** |

Where line numbers in the preserved full record have drifted due to the visual commits above, the current source is authoritative.

## 12. Governance and housekeeping (preserved)

The audit itself was read-only: no repository file was modified, no dependency installed, no branch, commit, push, or PR was created by the audit. Implementation of any roadmap phase requires separate, explicit authorization — which was granted separately for Phases 0–4 (see WORKLOG).

Housekeeping accompanying this record:

1. **Record and prune the orphaned `rapier3d-compat` installation deliberately** rather than leaving it to `npm ci` — **resolved as a no-op (2026-12-01)**: the entry proved to be `@types/three`'s own declared dependency, not an orphan; see the retraction note under §2 finding 14.
2. **Rotate the GitHub personal access token** used to deliver audit read-only access — it has traversed chat plaintext across sessions.
3. Any future PR adding a sixth per-room `is*Walkable` copy or a physics dependency should be rejected in review per §9's triggers.
4. **The original audit deliverables are preserved in-repo** alongside this record — `LITTLE-SOMEWHERE_JoltPhysics-Integration-Audit.pdf` and `.docx` in this directory, fidelity pinned by the SHA-256 checksums in the header.
