# Player Garden — Separate Bounded Design Proposal (NO implementation in this campaign)

**Campaign:** Stage 4 (directive §9: "Do not treat this as automatic authorization to build the entire gardening system… Do not implement the garden until its design and C-06 governance decision receive explicit approval")
**Baseline:** `d9d6ff4` (verified live)
**Status:** DESIGN PROPOSAL ONLY — no code, no branch, no commit. Two explicit owner decisions are required before any implementation: (1) approval of this design, (2) the C-06 governance ruling below.

---

## 1. Existing ownership architecture (verified live)

- `GardenDef.ownerId: 'player' | ResidentId | 'community'` — the `'player'` member is **already reserved** in the type union (`gardens.ts:58`), with the in-file comment "Ownership: player now" (`gardens.ts:57`).
- The registry holds exactly 5 beds today — clara / nora / community ×2 / barnaby (`gardens.ts:74-121`) — none player-owned (re-verified by grep during Phase 1).
- Ownership guards already exist in the action layer: `plantInGardenAction` / `harvestFromGardenAction` verify ownership semantics, and resident tending filters `def.ownerId !== residentId` (`gardens.ts:319`).
- **Verdict:** the data model anticipated a player bed; a player garden is an *extension of finished architecture*, not a new system. This matches the Stage 4 investigation §6.2 verdict ("extension, decisively") and the blueprint's Field-Notebook philosophy §5.6 ("turn collected harvests into displayable home artifacts" is the same reuse pattern).

## 2. Garden placement and spatial requirements

- **Authored anchor, zero spatial-layer changes.** Beds render from registry defs at `PROP_INTERACTABLES` anchors (`worldMap.ts:384-385` pattern: `{ id, name, x, z, interactRadius: 2.3 }`) and are built by the registry-driven rig `buildGardenBedRig` (`gardenBed.ts:72`); a new bed renders with **no new renderer code**.
- **Proposed location:** one bed, `player_cottage_garden`, anchored at the Willow Step Cottage porch/yard edge on the existing walk band's exterior side — composed to keep the diorama sightline intact (the porch already hosts the seasonal window box; the bed sits beside it, mirroring `clara_herb_garden`'s bakery-wall placement grammar). Exact anchor coordinates are chosen at implementation against `worldMap.ts` prop spacing + the nav-guard suite (player radius 0.48, walkability pins).
- **Plots:** `plotCount: 2` (the smallest existing beds' size), `allowedCropIds` reusing 2–3 of the six registered greenhouse crops (no new items).
- **Explicitly NOT in this design:** free-form placement, soil/terrain editing, fences/paths, multiple beds, greenhouse expansion (all Stage-5-adjacent or spatial-gated — the single-`extraBox` spatial layer stays untouched; WP-F remains deferred per the campaign directive §10).

## 3. Plant growth and seasonal behavior

- Reuses the shared plot kernels verbatim (`sowPlotInPlace` / `waterPlotInPlace` / `harvestPlotInPlace`, `gardens.ts:167-221`, "shared with greenhouse") and `advanceAllGardensNightlyGrowthInPlace` at the day seam (`storage.ts:1052-1056`) — **a new registry bed is automatically included** in nightly growth, seasonal bonuses (`actions.ts:3335-3341`), winter dormancy, and the never-wilts contract ("unwatered plots wait, never wilt"; greenhouse precedent "nothing ever dies").
- `sanitizeGardensState` enforces plot counts against the registry (`migrations.ts:2255`, wired `:2150`) — a registry append is migration-safe by construction; **zero schema movement** (`world.gardens` exists since v13).

## 4. Interaction mechanics

- Player verbs are the existing actions unchanged: sow (seed from inventory), water, harvest — the cottage-adjacent anchor makes this a 5–15-second daily beat inside the existing five-beat rhythm, not a chore loop (Pillar 6: no deadline, no decay, nothing punishes absence).
- **Harvest keepsake economy unchanged:** yields are modest and seasonal; harvests feed the existing ingredient→recipe discovery and seed-return sustainability loops (`inventory.ts:482-696`).
- **Social integration (bounded):** the NPC tending hook already fires per-`gardenId` schedule candidates (`simulation.ts:596-607`) — a player-owned bed can opt INTO resident tending by registering a `gardenId` candidate for one resident (proposal: Mina, thematically); the deterministic ~15% garden-share reciprocity (`hashSeed`, `gardens.ts:340-378`) already works per-owner and would let Mina leave a crop for the player exactly as resident beds do today. One witness-echo topic (existing `gardenEcho.ts` pattern) is the entire dialogue surface — no new dialogue architecture.

## 5. Save/load requirements

- State rides `world.gardens.player_cottage_garden` (v13 field, registry-validated sanitizer). **No schema bump. No migration. No new persisted containers.** Save-size impact ≈ the smallest existing bed's state (plots + counters ≈ 100–150 B). Reload/persistence/import-export behavior is inherited from the existing gardens machinery and its tests (`gardens.test.ts:932-1063` precedent).

## 6. Relationship to existing world vegetation

- The rig reuses `botanicalCatalog.ts` crop-accurate geometry (the same merged-geometry, per-stage visibility groups as the 5 existing beds) — the bed reads as one more tended border in the existing botanical language, not a new prop family. Winter dormancy visuals match the existing beds (dormant stage groups), keeping the storybook composition consistent in every season.

## 7. C-06 governance implications (the decision the owner must make)

The player-owned outdoor bed is **C-06 in the canonical Stage 3 contract** (`MASTER-ROADMAP.md` §8 Stage 3 workstream 4; §6 Pillar 2 row "player outdoor bed (`C-06`) mapped to **Stage 3**"). Canonical Stage 3 remains PROPOSED (report 01 §II). Implementing C-06 under Stage 4 is a **scope move** that requires the owner's explicit acknowledgment, exactly as the Stage 4 investigation framed it (§6.4):

- **Option 1 (recommended if the garden is wanted now):** approve this design AND explicitly move C-06 into Stage 4 as its own bounded slice (one line in the authorization; the roadmap's Stage 3 row keeps the C-06 mention annotated as moved, preserving the honest record). Rationale: the architecture is finished, the design is bounded, and C-06 has no Stage-3-prerequisite code dependency (verified §II.2 of report 01).
- **Option 2:** keep C-06 in canonical Stage 3; this proposal then serves as the C-06 design spec for that future campaign. No duplication risk; nothing in WP-A..D depends on the garden.

## 8. Mobile performance

- Estimated cost: one rig ≈ the smallest existing bed (merged geometry, per-stage groups, zero per-frame allocation `update` writes — `gardenBed.ts:322-365` pattern). Draw-call delta ≈ +2–4 static draws against the ≤1,350 budget (recorded baseline ~1,297); `?perf=1` probe before/after at verification. No lights, no shaders, no post-processing.

## 9. Implementation risks

| Risk | Assessment | Mitigation |
|---|---|---|
| Nav/walkability regression from a new anchor | LOW — exterior anchors are a proven pattern (5 existing beds) | `navigation.test.ts` + walkability pins re-run; anchor placed off the walk band |
| Ownership-guard bypass (player plant/harvest on resident beds) | NONE — existing guards unchanged; player bed is additive | `gardens.test.ts` extension: ownership matrix (player can tend own bed; resident-tend only via Mina candidate; water-any-bed behavior unchanged) |
| Scope creep into "garden building" | MEDIUM (mission explicitly warns) | This proposal bounds the slice to ONE authored bed, 2 plots, existing crops, zero spatial work; free-form stays deferred (directive §10) |
| C-06 governance ambiguity | Resolved by the owner's Option 1/2 ruling above | the ruling is recorded in the roadmap annotation either way |
| Determinism | NONE added — growth/shares reuse the seeded kernels | twin-replay suite re-run |

**Estimated implementation surface (if approved):** `gardens.ts` registry append (+1 def), `worldMap.ts` anchor prop (+1), `residents.ts` Mina tending candidate (+1, optional), scene rig auto-render (0 lines), tests (~6-8 pins). No schema. No new systems. One focused branch.

> **This proposal stops here by design.** No implementation authorization is claimed or assumed. WP-A..WP-D proceed independently of this decision.
