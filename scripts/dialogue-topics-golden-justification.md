# Golden Snapshot Regeneration — Behavioral Justification (LR3-56 / LR3-98)

- **Date**: 2026-11-24
- **Regeneration**: 86 → 90 topics (QA-05 correction of doc 06's "85 → 89": the SF-2 overhaul had already raised the baseline to 86 on integrated main; the correct arithmetic is 86 + 4 Clara topics = 90).
- **Generator**: `scripts/generate_dialogue_golden.ts` (committed alongside; deterministic dump of `DIALOGUE_TOPICS` metadata in registry order, byte-compatible formatting `JSON.stringify(..., null, 1)`).
- **Verification basis**: `feat/lr3-slice-1` on top of `feat/bakery-spatial-comfort` (main lineage `052e1712`).

## What changed and why it is behaviorally justified

Exactly four topics were added — Clara's invitation quartet (`src/game/dialogue/invitations/clara.ts`, doc 05 §8), spread into the registry through `dialogue/invitations/index.ts` after Nora's quartet:

| index | id | purpose |
|---|---|---|
| 85 | `inv_clara_indoor_pastry` | Indoor completion topic (accepted + live + requireIndoors) — offers the `share_morning_pastry` completion choice, mirroring NR-01's shape |
| 86 | `inv_clara_pending_offer` | Re-ask while an offer awaits response (accept/decline flags wired to the invitation writers) |
| 87 | `inv_clara_offer_pastry` | Fresh morning offer, gated by `requiresInvitationEligible` — structurally silent outside the morning because `canOfferInvitation` carries the D10 `offerPhases: ['morning']` gate (LR3-02/50/86) |
| 88 | `inv_clara_accepted_reminder` | Reminder while accepted and still outdoors |

## Integrity statement (LR3-98)

- The 86 pre-existing entries are **content-identical field-for-field** (id, residentId, category, priority, historyScope, condition) — verified programmatically by stripping positional `index` fields and deep-comparing before/after. Positions from 85 onward shift by +4 because the invitation aggregator sits at that fixed point in the module concatenation order (`dialogue/index.ts:64`); the registry's fixed order is preserved exactly (no reorder, no mutation).
- No existing topic's condition, priority, category, or text metadata changed. The golden contract test (`dialogueRegistry.test.ts`) passes against the regenerated snapshot.
- The quartet topics reference the day's bake roster (`getBakeForDay`) at build time — dynamic text, static metadata — so future roster changes cannot alter topic identity or ordering.

---

# Golden Snapshot Regeneration — Living Relationships LR-4 (95 → 96 Topics)

- **Date**: 2026-11-26
- **Regeneration**: `95 → 96` topics (`scripts/dialogue-topics-golden.json`).
- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.

## What changed and why it is behaviorally justified

One topic (`src/game/dialogue/everyday/teaching.ts` -> `TEACHING_TOPICS`) was appended strictly at the tail of `DIALOGUE_TOPICS` (`src/game/dialogue/index.ts`) after `PHOTO_ECHO_TOPICS`:

| index | id | residentId | category | priority | condition | purpose |
|---|---|---|---|---|---|---|
| 95 | `teaching_nora_featured_reading` | `nora` | `event_reaction` | `20` | `requiresMet: true`, `requiresTeachingKnown: ['nora_featured_reading']`, `requiresNpcMemory: { tag: 'shared_featured_reading', unmentionedOnly: true, maxDaysOld: 6 }`, `notSeenToday: true`, `maxSeenCount: 1` | Nora post-reading "what you learned" reflection gated on `nora_featured_reading` (LR-4 L4-S4). Uses singular `tag` so SF-4 context boosts remain 0 while priority 20 (`88`) beats `everyday_shared_visit_echo` (`87`) cleanly once without repeating. |

## Integrity statement

- All `95` pre-existing entries (`0..94`) remain **content-identical and position-identical** (zero reordering, zero condition/priority mutation).
- LR-3's bakery quartet (`85..88`) and SF-4 / GA-1 / Photography echoes (`89..94`) are completely untouched.

---

# Golden Snapshot Regeneration — Living Relationships LR-5 (96 → 101 Topics)

- **Date**: 2026-11-27
- **Regeneration**: `96 → 101` topics (`scripts/dialogue-topics-golden.json`).
- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.

## What changed and why it is behaviorally justified

Five topics were added strictly following the established LR-2/LR-3 + LR-4 append points:
1. Four topics (`src/game/dialogue/invitations/arthur.ts` -> `ARTHUR_INVITATION_TOPICS`) spread after `CLARA_INVITATION_TOPICS` in `src/game/dialogue/invitations/index.ts` (positions shifted deterministically right after position `88`):
   - `inv_arthur_indoor_workbench` (`arthur`, `invitation`, priority `40`)
   - `inv_arthur_pending_offer` (`arthur`, `invitation`, priority `10`)
   - `inv_arthur_offer_workbench` (`arthur`, `invitation`, priority `8`, gated on `sideFlagsTrue: ['copperwheelVisited']` + `requiresInvitationEligible`)
   - `inv_arthur_accepted_reminder` (`arthur`, `invitation`, priority `6`)
2. One topic appended strictly at the tail of `TEACHING_TOPICS` (`src/game/dialogue/everyday/teaching.ts`, now index `100`):
   - `teaching_arthur_escapement_basics` (`arthur`, `event_reaction`, priority `20`, gated on `requiresTeachingKnown: ['arthur_escapement_basics']` + singular `requiresNpcMemory: { tag: 'shared_workbench_hour', unmentionedOnly: true, maxDaysOld: 6 }`, `notSeenToday: true`, `maxSeenCount: 1`)

## Integrity statement

- All `96` pre-existing topic entries remain **content-identical** (zero condition, priority, category, or ordering mutations; `0..88` position-identical, `89..95` shifted cleanly by `+4` for `INVITATION_TOPICS` concatenation).
- All LR-3 (`share_morning_pastry`) and LR-4 (`teaching_nora_featured_reading`) topics remain untouched.


## 2026-11-28 — Everyday Activity Social Integration (+4 topics)

Appended GARDEN_ECHO_TOPICS (2 topics: everyday_garden_witness_echo, everyday_garden_garden_noticer) and FISHING_ECHO_TOPICS (2 topics: everyday_fishing_witness_echo, everyday_fishing_noticer) between PHOTO_ECHO_TOPICS and TEACHING_TOPICS. These close the social afterlife loop for gardening (witness memories from tendResidentGardenInPlace) and fishing (witness memories from performFishingAction). Golden snapshot regenerated 101 → 105.

---

## 2026-11-29 — LR-6 Barnaby Quiet Repair (+5 topics, 105 → 110)

- **Date**: 2026-11-29
- **Regeneration**: `105 → 110` topics (`scripts/dialogue-topics-golden.json`).
- **Generator**: `npx --yes tsx scripts/generate_dialogue_golden.ts`.
- **Source commit**: `9b30715` — "feat: implement LR-6 Barnaby quiet repair — first exterior LR activity"

### What changed and why it is behaviorally justified

Five topics were added to support LR-6 (Barnaby's exterior quiet-repair activity — the first Living Relationships activity that takes place outdoors rather than in an interior):

1. **Barnaby invitation quartet** (`src/game/dialogue/invitations/barnaby.ts` -> `BARNABY_INVITATION_TOPICS`), spread into the registry through `dialogue/invitations/index.ts` after Arthur's quartet (positions shifted deterministically right after the Arthur invitation block):
   - `inv_barnaby_repair_completion` (`barnaby`, `invitation`, priority `40`) — Exterior completion topic (accepted + live invitation; no `requireIndoors` — this is the first LR activity that takes place outdoors in the yard, per `barnaby.ts:14`)
   - `inv_barnaby_pending_offer` (`barnaby`, `invitation`, priority `10`) — Re-ask while an offer awaits response
   - `inv_barnaby_offer_quiet_repair` (`barnaby`, `invitation`, priority `8`, gated on `requiresMet: true` + `sideFlagsTrue: ['borrowedBarnabyLadder']` + `requiresInvitationEligible`) — Fresh morning offer; the `borrowedBarnabyLadder` side-flag is the trust moment (cedar-ladder loan) that precedes a private repair invitation
   - `inv_barnaby_accepted_reminder` (`barnaby`, `invitation`, priority `6`) — Reminder while accepted and still outdoors

2. **One teaching topic** appended strictly at the tail of `TEACHING_TOPICS` (`src/game/dialogue/everyday/teaching.ts`, index `109`):
   - `teaching_barnaby_quiet_repair` (`barnaby`, `event_reaction`, priority `20`, gated on `requiresTeachingKnown: ['barnaby_quiet_repair']` + `requiresNpcMemory: { tags: ['shared_quiet_repair'], unmentionedOnly: true, maxDaysOld: 6, subjectPlayer: true }`, `maxSeenCount: 1`) — Barnaby post-repair "what you learned" reflection.

   **Divergence from LR-4/LR-5 teaching topics (verified at `teaching.ts:141-155`):** The Barnaby teaching topic is deliberately NOT identical in shape to `teaching_nora_featured_reading` (LR-4) and `teaching_arthur_escapement_basics` (LR-5). It diverges in four ways:
   - Uses the **plural** `tags: ['shared_quiet_repair']` field (LR-4/LR-5 use the **singular** `tag` field). This is behaviorally significant: `dialogueContext.ts` (`topicRequiresTagOverlap`) reads only the plural `.tags` field for the SF-4 R1 context boost, so the Barnaby topic IS eligible for that boost while LR-4/LR-5 deliberately forgo it (per the `teaching.ts:10` design comment "Singular tag → 0 context boost").
   - Omits `requiresMet: true` (LR-4/LR-5 have it).
   - Omits `notSeenToday: true` (LR-4/LR-5 have it).
   - Adds `subjectPlayer: true` (LR-4/LR-5 do not have it).

   These divergences are intentional design choices for the exterior LR-6 activity, not copy-paste errors — but they are documented here so future content reviewers do not assume parity with LR-4/LR-5.

### Integrity statement

- All `105` pre-existing topic entries remain **content-identical** (zero condition, priority, category, or ordering mutations). Positions `0..88` are position-identical; the invitation aggregator insertion shifts `89..` deterministically (the established append-only contract documented at `src/game/dialogue/index.ts:70-105`).
- The Barnaby invitation quartet follows the same 4-topic structural contract (completion / pending-offer / fresh-offer / accepted-reminder) as the Clara (LR-3) and Arthur (LR-5) quartets before it. The completion topic diverges structurally from LR-3/LR-5 in one intentional way: it omits `requireIndoors` because LR-6 is the first exterior LR activity (the player approaches Barnaby in the yard rather than at an interior station). The gate side-flag is `borrowedBarnabyLadder` (Barnaby's trust moment), not `copperwheelVisited` (Arthur's) — each LR activity gates on its own trust milestone.
- The teaching topic diverges from LR-4/LR-5 as documented above (plural `tags` vs singular `tag`, and three omitted/added fields). These divergences are intentional.
- No existing topic's condition, priority, category, or text metadata changed. The golden contract test (`dialogueRegistry.test.ts`) passes against the regenerated snapshot.

### Backfill note

This entry was backfilled on 2026-11-30 as part of the Depth Before Size Slice 2 (golden justification hygiene) — the original LR-6 commit (`9b30715`) regenerated the snapshot but did not record the justification. This entry closes that documentation-truth debt (audit finding: "justification file documents 96→101 and 101→105 only while the snapshot holds 110").

---

## Per-Regen Merge Rule (enforced from 2026-11-30)

**Every PR that regenerates `scripts/dialogue-topics-golden.json` MUST add a dated entry to this file** documenting:

1. The **date** of the regeneration.
2. The **source commit** (SHA) that triggered the regen.
3. The **count delta** (e.g. `110 → 115`).
4. **What changed**: every added/removed/reordered topic, with its id, residentId, category, priority, and condition shape.
5. An **integrity statement** confirming that all pre-existing entries remain content-identical and position-stable (or documenting any positional shift and why).
6. The **generator command** used (`npx --yes tsx scripts/generate_dialogue_golden.ts`).

A PR that regenerates the snapshot without a justification entry **fails review**. This rule exists because the golden snapshot is the dialogue system's byte-stable identity contract — an un-justified regen is indistinguishable from a corruption and erases the audit trail that content reviewers rely on. (Audit reference: `docs/architecture/depth-before-size/01-depth-before-size-proposal.md` §O row 2 / §R Slice 2.)
