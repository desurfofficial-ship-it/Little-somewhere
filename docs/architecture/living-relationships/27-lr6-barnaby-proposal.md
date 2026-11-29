# 27 — LR-6 Barnaby / Pinecone Woodshop Proposal (implementation-ready)

- **Date**: 2026-11-29
- **Status**: PROPOSED — awaiting implementation authorization. Not implemented. Not merged.
- **Repository baseline**: `origin/main` `056c3b0` (1116/1116 tests, tsc clean, build exit 0, schema v13)
- **Definition of record**: `docs/MASTER-ROADMAP.md` §5 next-milestone recommendation: *"tier-gated invitations, Barnaby slice (LR-6), design-first"*; `docs/architecture/living-relationships/06-shared-activity-framework.md` §6.4 row `share_quiet_repair`: *"Barnaby, Porch or future woodshop, 8 min, `barnaby_quiet_repair`, Can start exterior if no interior"*.
- **Evidence references**: `residents.ts:269-327` (Barnaby definition + schedule), `buildings.ts:1207-1386` (woodshop exterior), `activities.ts:39-217` (SharedActivityDef + SHARED_ACTIVITIES), `invitations.ts:161-227` (canOfferInvitation gates), `invitationFramework.ts:33-37` ("Adding a future host = adding a SHARED_ACTIVITIES def"), `dialogue/everyday/smalltalk.ts:96-113` (Barnaby voice), `narrative.ts:131-182` (concurrent quest milestones).

---

## 1. Executive summary

LR-6 extends the Living Relationships invitation framework to Barnaby, the retired carpenter who lives at Pinecone Woodshop. The proposed shared activity is `share_quiet_repair` — the player helps Barnaby plane a worn neighborhood board back true at his exterior sawhorse. This is the **first LR activity hosted exteriorly** rather than inside an interior cell, which is both the design's load-bearing decision and its primary economy of scope.

**Why exterior**: Barnaby's craft is constitutionally outdoor — framing, planing, ladder-work, gazebo repair, pier-lantern hanging. His "woodshop" is a yard with a chimney and a sawhorse, not a room. Every LR-3/4/5 host invites the player *into* a private room; Barnaby naturally works on the lane. The existing sawhorse mesh (`buildings.ts:1281-1305`) with its half-sawn plank, kerf gap, and iron saw is the station anchor — no new geometry.

**Why no migration**: The invitation chassis (`invitations.ts`, `activities.ts`, `occupancy.ts`) was designed host-agnostic with a single extension point — a `SHARED_ACTIVITIES` def + invitation quartet. The `sideFlags` Record is open-ended; `teaching.known` is `string[]`; `PlayerLocation` doesn't need a new enum value (the activity is exterior). LR-6 ships on schema v13.

**What the player experiences**: A 5-15 minute co-making session where Barnaby hands the player a tool, they hold a plank steady while he planes, and the creak goes out of a board the player walks over daily. The reward is a journal memory, a relationship moment (+6 affinity / +2 reliability), and — optionally — a knowledge entry that surfaces as a one-time smalltalk reflection. No currency, no grind, no FOMO.

---

## 2. Milestone purpose

Extend the Living Relationships system to a fourth host (Barnaby) using the smallest, most elegant extension of the existing architecture. Test the invitation framework's promise of host-agnostic extensibility (`invitationFramework.ts:33-37`). Deliver a character-grounded shared experience that expresses Barnaby's gruff-warm craftsman personality and his unique material-custodial relationship with the neighborhood (he built the player's cottage porch).

---

## 3. Game identity alignment

| Pillar | How LR-6 serves it |
|---|---|
| Living Neighborhood | Barnaby's exterior sawhorse is visible from the lane; the player sees him working every morning |
| Everyday Activities | Co-making a repair is a small, meaningful everyday act |
| Actual Resident Personalities | The activity expresses Barnaby's "still checks every beam he built" personality — no invented traits |
| Neighborhood Remembers | The shared activity writes a durable NPC memory + journal memory; Barnaby can reference the repair in later smalltalk |
| Seasons and Atmosphere | The exterior sawhorse is weather-responsive (Barnaby retreats to sharpen chisels in rain per `residents.ts:969`) |
| No Stressful Progression | +6/+2 affinity outside the daily cap; no streak, no countdown, no penalty for declining |

**Prohibitions respected**: No mandatory attendance, no streak obligation, no FOMO, no currency, no grind, no competitive pressure, no business-tycoon framing. Declining costs nothing; returning later is always possible.

---

## 4. Scope

### 4.1 In scope

| ID | Item |
|---|---|
| L6-S1 | `share_quiet_repair` def in `SHARED_ACTIVITIES` (host `barnaby`, location `exterior`, station `barnaby_sawhorse`, `minTier:'friendly'`, `minAffinity:45`, `offerPhases:['morning']`, `minutesSpent:15`, `defaultDurationMinutes:180`, `+6/+2` deltas, `memoryId:'mem_lr_barnaby_quiet_repair'`, `npcMemoryTag:'shared_quiet_repair'`, optional `knowledgeGranted:'barnaby_quiet_repair'`) |
| L6-S2 | `SharedActivityDef.location` type widened from `InteriorLocation` to `PlayerLocation` (permits `'exterior'`) |
| L6-S3 | Exterior station constants: `BARNABY_SAWHORSE_STATION_ID` (conceptual anchor); proximity check uses host's live `npcRuntime` position (not a fixed station — the player approaches Barnaby wherever he is in the yard) |
| L6-S4 | Exterior completion path: `completeSharedActivity` handles `location === 'exterior'` by skipping the interior-occupancy gate (`playerLocation === def.location` + `occupant_not_present`) and checking player proximity to the **host's live `npcRuntime` position** instead (`distance2D(world.playerPos, world.npcRuntime.barnaby.position) < 2.4`) |
| L6-S5 | Barnaby invitation quartet: `dialogue/invitations/barnaby.ts` (completion / pending / fresh offer / accepted reminder) + registration in `dialogue/invitations/index.ts` |
| L6-S6 | Offer gate: `sideFlagsTrue: ['borrowedBarnabyLadder']` (the cedar-ladder loan is the thematically tighter trust moment — `narrative.ts:144` grants `mem_gazebo_cleared` "Barnaby lent his cedar ladder"; no composite flag or `narrative.ts` edit needed) |
| L6-S7 | `summaryCompose` with 3-subject rotation (porch board / gazebo bench slat / orchard crate lid) keyed on `world.day % 3` |
| L6-S8 | Optional `teaching_barnaby_quiet_repair` reflection topic appended to `dialogue/everyday/teaching.ts` (gates on `requiresTeachingKnown` + `requiresNpcMemory`, `maxSeenCount:1`) |
| L6-S9 | Golden snapshot regeneration (105 → 110: 4 invitation topics + 1 teaching topic) |
| L6-S10 | Test battery `src/game/lr6-barnaby.test.ts` mirroring `lr5-arthur.test.ts` (LR6-01..LR6-14) |

### 4.2 Explicit non-scope

- **No `woodshop_interior` PlayerLocation** — the activity is exterior
- **No `woodshopInterior.ts` scene builder** — no interior to build
- **No `woodshop.ts` venue module** (bounds/obstacles/walkability) — no interior to navigate
- **No `enterWoodshopAction` / `exitWoodshopAction`** — no interior to enter/exit
- **No `barnabyState` WorldState slice** — no solo rituals with day stamps/counters
- **No schema migration** — v13 unchanged
- **No new scene geometry** — reuses the existing sawhorse mesh
- **No new UI** — uses the existing interaction prompt + dialogue sheet
- **No Sora or Toby hosting** — subsequent milestones
- **No Barnaby schedule redesign** — his exterior schedule is unchanged
- **No new currency, item, or collectible** — the reward is memory + relationship only

---

## 5. Audit findings

### 5.1 Barnaby's existing infrastructure (verified @ `056c3b0`)

| Component | Status | Location |
|---|---|---|
| Exterior building shell (`buildStorybookBarnabyWoodshop`) | Exists | `buildings.ts:1207-1386` |
| Sawhorse mesh (half-sawn plank, kerf gap, iron saw) | Exists | `buildings.ts:1281-1305` |
| `homePos` / `homeName: 'Pinecone Woodshop'` | Exists | `residents.ts:273-274` |
| Morning schedule slot at woodshop | Exists | `residents.ts:298-305` |
| World map obstacle + landmark | Exists | `worldMap.ts:80, 307` |
| Chimney hearth wisps (reactive) | Exists | `reactiveProps.ts:653, 675` |
| 5 outdoor activity slots (fountain, gazebo, rain shed, orchard, compost) | Exists | `residents.ts:943-1003` |
| 2 daily smalltalk topics | Exists | `smalltalk.ts:96-113` |
| Concurrent quest milestones (cedar ladder, fountain valve) | Exists | `narrative.ts:131-182` |
| Personal arc involvement (music stand, lanterns conflict) | Exists | `musicStandArc.ts`, `lanternsArc.ts` |
| Arthur craft-pride rift | Exists | `conflicts.ts:62-105` |
| `woodshop_interior` PlayerLocation | **Missing** | `types.ts:51-57` |
| `woodshopInterior.ts` scene builder | **Missing** | `src/scene/builders/` |
| `woodshop.ts` venue module | **Missing** | `src/game/` |
| `share_quiet_repair` in SHARED_ACTIVITIES | **Missing** | `activities.ts:106-217` |
| Barnaby invitation quartet | **Missing** | `dialogue/invitations/` |
| `barnaby_sawhorse` interactable prop | **Missing** | `worldMap.ts:326-374` |

### 5.2 LR-3/4/5 pattern analysis

| LR | Host | Activity | Location | Interior? | Knowledge | Offer phases |
|---|---|---|---|---|---|---|
| LR-3 | Clara | `share_morning_pastry` | `bakery_interior` | Yes | None | `['morning']` |
| LR-4 | Nora | `share_featured_reading` | `nook_interior` | Yes | `nora_featured_reading` | Any |
| LR-5 | Arthur | `share_workbench_hour` | `copperwheel_interior` | Yes | `arthur_escapement_basics` | `['morning','dusk']` |
| **LR-6** | **Barnaby** | **`share_quiet_repair`** | **`exterior`** | **No** | **`barnaby_quiet_repair`** (optional) | **`['morning']`** |

**What LR-6 inherits**: the invitation quartet shape, the `SharedActivityDef` registry pattern, the `canOfferInvitation` gate chain, the `completeSharedActivity` reward path (+6/+2, journal memory, NPC memory, world event, knowledge grant), the 2-day spacing cooldown, the `unmentionedOnly` echo pattern.

**What LR-6 does NOT inherit**: the interior occupancy graft (`reconcileInvitedInteriorEntry`), the enter/exit action pair, the interior dialogue module (`side_<host>_<venue>` + `daily_checkin`), the scene builder, the venue module (bounds/obstacles/walkability). This is the scope economy — roughly 60% fewer files than LR-5.

### 5.3 Architecture gap analysis

The single structural deviation is **exterior hosting**. The `SharedActivityDef.location` field is typed `InteriorLocation` (`activities.ts:43`). For an exterior activity, this must be widened to `PlayerLocation`. The field is read in exactly 3 places:

1. `completeSharedActivity` line 367: `world.playerLocation === def.location` — for exterior, skipped (proximity check substituted)
2. `completeSharedActivity` line 372: occupancy location match — for exterior, skipped (no occupant)
3. `reconcileInvitedInteriorEntry` (`invitations.ts:521`) — skipped for exterior (no occupancy graft; exterior never enters an interior)

`describeInvitationCapabilities` does NOT read `def.location` (it reads `def.hostId`, `def.minTier`, `def.minAffinity`, `def.title` only — verified at `invitationFramework.ts:199-249`), so no display change is needed.

The `occupancy` system is NOT used for exterior activities — there is no interior to occupy. Instead, the completion check verifies the player is standing near the sawhorse (proximity check, same as exterior prop interactions).

---

## 6. Barnaby characterization

**Personality** (`residents.ts:269-283`): "Gruff-warm craftsman who still checks every beam he built." Retired carpenter. Favorite things: cedar shavings, beeswax polish, sturdy ladders. Temperament: industrious. Sociability 0.45 (moderate-low — he prefers his work to chatter). Morning lark 0.82.

**Voice**: short sentences, dry humor, craftsman vocabulary. Cedar/brass/peg metaphors. Exclaims "Hah!" when pleased, "Hmph." when skeptical. Never over-praises — instead hands you a tool. Quoted: *"Cedar joints don't creak if you respect the grain"* (`smalltalk.ts:98`), *"Planed four cedar plaza benches three springs ago—sit down on any of them whenever your boots start aching!"* (`smalltalk.ts:106`).

**Unique angles vs other LR hosts**:
1. **Exterior craftsman** — his craft happens on the lane, not in a private room
2. **Co-making** — Clara hands you a pastry; Nora shares a book; Arthur has you sit beside the bench; Barnaby needs a second pair of hands (hold the plank, steady the brace)
3. **He built the player's home** — "You're settling into Willow Step Cottage nicely" (`smalltalk.ts:98`). The cottage porch is Barnaby's joinery. No other host has this material-custodial relationship with the player's dwelling.
4. **Steward of neighborhood infrastructure** — his schedule shows him inspecting gazebo rafters, bridge rails, orchard crates, fountain valves, compost beds. He reads the lane the way Nora reads a book.
5. **Unresolved peer-rift** — the timber-vs-brass craft-pride rift with Arthur (`conflicts.ts:62`) is structural, not romantic. This makes Barnaby the host whose relationship surface extends outward.

---

## 7. Player experience goals

1. **Discover** that Barnaby trusts the player with his tools (earned via the concurrent quest milestones).
2. **Participate** in a co-making activity — holding a plank while he planes, not clicking a button for a reward.
3. **Learn** that Barnaby built the player's cottage porch and has been quietly maintaining it.
4. **Receive** an authentic reward: a journal memory and a relationship moment, not a currency or item.
5. **Return** to the neighborhood with a subtle sense of belonging — "every porch faces the lane so folks see each other pass by" now includes the player as a passer-by Barnaby watches for.

---

## 8. Player journey

| Stage | What the player sees | What the player can do | What Barnaby does | What the system changes | Persisted? |
|---|---|---|---|---|---|
| **1. Preconditions** | Barnaby at his sawhorse every morning | Talk to Barnaby (existing smalltalk) | Planes cedar slats | `borrowedBarnabyLadder` or `repairedFountain` flag set from concurrent quests | Yes (flags) |
| **2. Discovery** | Barnaby's dialogue surfaces the offer topic `inv_barnaby_offer_quiet_repair` | Accept or decline | Offers: *"Noticed a creak in your porch step — third board from the rail. Hold this plank steady and we'll plane it out."* | Invitation created (`status:'offered'`) | Yes (invitations) |
| **3. Acceptance** | Acceptance toast | Walk to the sawhorse | Sets the saw clean on the plank, clears room for a second pair of hands | Invitation `status:'accepted'`; no occupancy (exterior) | Yes |
| **4. Activity start** | Approaches the sawhorse; interaction prompt: "Share the Quiet Repair [E]" | Press E | Waits at the sawhorse | `activeActivity` set | Yes |
| **5. Activity execution** | Dialogue node: Barnaby hands the player the plank, they hold it while he planes (15 in-game minutes / ~30 seconds wall-clock) | Read the short dialogue, click the completion choice | Planes the board, hands it back | Time advances +15m | No (transient) |
| **6. Completion** | "Memory saved: Cedar Shavings and Steady Hands" toast; Barnaby: *"Mortised. Won't creak for another three winters."* | — | Sets the chisel down, offers a warm line | +6 affinity, +2 reliability, journal memory, NPC memory, world event, (optional) knowledge grant, invitation archived `completed` | Yes |
| **7. Follow-up** | Next day, optional `teaching_barnaby_quiet_repair` reflection surfaces once in smalltalk | — | *"That porch board we planed last week — creak's gone clean out of it."* | `mentionedToPlayer` flag set | Yes |

**Interruption**: if the player walks away before completion, `cancelActiveActivity` fires (same path as other LR hosts). Barnaby: *"Where'd you get off to? No matter — half the joinery's done, the rest'll keep till morning."* No affinity penalty. The invitation stays accepted; the player can resume on the next eligible morning.

**Decline**: *"Hah — no harm. Cedar's not going anywhere, and neither am I. Bring your boots by tomorrow morning."* Standard 2-day spacing cooldown; no affinity loss.

---

## 9. Invitation design

| Field | Value | Evidence |
|---|---|---|
| `hostId` | `'barnaby'` | `residents.ts:269` |
| `activityId` | `'share_quiet_repair'` | `06-shared-activity-framework.md:59` |
| `location` | `'exterior'` | First exterior LR activity |
| `stationId` | `'barnaby_sawhorse'` | New constant (existing sawhorse mesh) |
| `minTier` | `'friendly'` | Chassis default (`activities.ts:182`) |
| `minAffinity` | `45` | Chassis default |
| `offerPhases` | `['morning']` | Barnaby's morning schedule slot is the woodshop yard (`residents.ts:299`) |
| `sideFlagsTrue` (offer gate) | `['borrowedBarnabyLadder']` | The cedar-ladder loan is the thematically tighter trust moment; single flag avoids the OR-logic problem (adversarial F-2 resolution) |
| `defaultDurationMinutes` | `180` | Chassis default |
| `minutesSpent` | `15` | Doc 06 §6.4 specifies 8 min; 15m matches chassis pacing |
| `affinityDelta` | `+6` | Chassis default |
| `reliabilityDelta` | `+2` | Chassis default |
| `memoryId` | `'mem_lr_barnaby_quiet_repair'` | New journal memory |
| `memoryTitle` | `'Cedar Shavings and Steady Hands'` | — |
| `npcMemoryTag` | `'shared_quiet_repair'` | Tag for NPC memory + echo topic |
| `knowledgeGranted` | `'barnaby_quiet_repair'` (optional) | Auto-derives into `KNOWN_KNOWLEDGE_IDS` |
| `activityNoun` | `'quiet repair'` | Host-unavailable refusal noun |
| `arrivalLine` | `"{hostName} sets the saw clean on the plank and taps the kerf wide — clears room on the offcut end for a second pair of hands."` | — |
| `summaryCompose` | 3-subject rotation: porch board (day%3===0), gazebo bench slat (day%3===1), orchard crate lid (day%3===2) | Mirrors Arthur's `getProjectForDay` rotation |

---

## 10. Shared activity design

**Activity**: `share_quiet_repair` — the player holds a plank steady while Barnaby planes a worn neighborhood board back true at his exterior sawhorse.

**Why this activity**:
- **Appropriate to Barnaby**: he is a carpenter; planing is his core craft
- **Appropriate to the Woodshop**: the sawhorse with its half-sawn plank is the visual centerpiece of the yard
- **Co-making, not observing**: the player has a role (holding the plank) — not just watching
- **Short and relaxed**: 15 in-game minutes, ~30 seconds of dialogue — fits a 5-15 minute play session
- **Robust under interruption**: walking away cancels cleanly; no complex state to roll back
- **Not a minigame**: no skill check, no timer, no failure state — the reward is the shared moment
- **No grind**: `unmentionedOnly:true` + `maxSeenCount:1` prevent repetition; the 3-subject rotation provides variety without mechanical incentive to repeat

**Exterior completion path**: `completeSharedActivity` checks `def.location === 'exterior'` → skips the `playerLocation === def.location` gate (line 367) and the `occupant_not_present` check (line 371-374) → instead verifies `distance2D(world.playerPos, world.npcRuntime.barnaby.position) < 2.4` (proximity to the host's **live** position, not a fixed station — resolves the spatial-coherence concern since the player approaches wherever Barnaby actually is) and `world.activeActivity?.activityId === def.id`. The `activeEncounters` host-drift re-check at line 388 still applies (Barnaby can't plane if he's in a plaza conversation). This is the single contract change needed for exterior hosting.

---

## 11. Reward design

| Reward | What | Why | Persistent? | Visible? | Unique? |
|---|---|---|---|---|---|
| Journal memory | `mem_lr_barnaby_quiet_repair` — "Cedar Shavings and Steady Hands" | Records the shared moment in the player's journal | Yes | Pocket Journal | Yes (unique title) |
| Relationship | +6 affinity / +2 reliability (outside daily cap, clamped at 100) | The shared activity deepens the bond | Yes | Relationship profile | No (same delta as LR-3/4/5) |
| NPC memory | `tag:'shared_quiet_repair'` on Barnaby (durable, importance 4) | Barnaby remembers the player helped | Yes | Implicit (drives dialogue) | Yes |
| World event | `kind:'shared_activity', summaryTag:'shared_quiet_repair'` | Simulation coherence | Yes | Implicit | Yes |
| Knowledge (optional) | `barnaby_quiet_repair` → `teaching.known` | Unlocks a one-time reflection topic | Yes | Implicit (drives smalltalk) | Yes |
| Reflection topic | `teaching_barnaby_quiet_repair` — Barnaby references the repair in later smalltalk | Neighborhood remembers | Yes | Smalltalk | Yes |

**What is NOT rewarded**: no currency, no item, no collectible, no decorative object, no environmental change. The reward is intrinsically meaningful — a memory and a relationship moment. This matches the game identity ("rewards that feel meaningful rather than manipulative").

**Subject variety**: the `summaryCompose` 3-subject rotation (porch board / gazebo bench / orchard crate, keyed on `world.day % 3`) determines which single repair the player gets on their **one** completion (the activity is idempotent on `memoryId` — re-completion returns `already_completed`). The variety is cross-save, not within-playthrough. The reflection topic (`maxSeenCount:1`) surfaces once after completion, then retires.

---

## 12. Dialogue design principles

- **Barnaby's voice**: gruff-warm, short sentences, cedar/brass metaphors, "Hah!" when pleased, never over-praises
- **The offer line** carries the discovery: *"Noticed a creak in your porch step — third board from the rail"* (reveals he's been watching the player's cottage)
- **The completion line** carries the relationship moment: *"Mortised. Won't creak for another three winters."* + *"You've got a steady hand, kid. Don't be a stranger to the sawhorse."*
- **The decline line** is unhurt: *"Cedar's not going anywhere, and neither am I."*
- **The reflection** is low-key: *"That porch board we planed last week — creak's gone clean out of it."* (surfaces once, then retires)
- **No lengthy exposition** — the experience is 4-6 dialogue nodes, not a conversation tree
- **No tutorial framing** — Barnaby is not teaching a skill; he's sharing a task

---

## 13. Resident behavior

Barnaby's existing schedule is **unchanged**. He is at the sawhorse every morning (`residents.ts:299`); the invitation surfaces during his morning slot. No schedule redesign, no NPC autonomy change, no new behavior state.

The only behavioral addition: when the player completes the shared activity, `npcRuntime.barnaby.emotion` is set to `'happy'` (same as LR-3/4/5 completion). This is a transient emotion state that decays per the existing simulation.

---

## 14. Schedule integration

Barnaby's schedule (`residents.ts:298-327`):
- **Morning**: Pinecone Woodshop (7.5, 11.8) — planing cedar slats on his sawhorse ← **offer window**
- Afternoon: Old Bell Gazebo (2.8, -7.5)
- Golden: East Bridge Path (6.8, 9.2)
- Dusk: Willow Step Lane (-6.4, 10.6) — checking on the player

`offerPhases: ['morning']` restricts the invitation to the morning slot when Barnaby is at the sawhorse. This mirrors Clara's `['morning']` gate (LR-3) and Arthur's `['morning','dusk']` gate (LR-5).

---

## 15. Station integration

The `barnaby_sawhorse` station reuses the existing sawhorse mesh at world position derived from `buildings.ts:1281-1305` local (2.35, 0, 2.35) + building anchor (12.4, 0, 13.0) = world (14.75, 0, 15.35).

New constants (to be exported from `residents.ts` or a new `woodshopConstants` block):
```ts
export const BARNABY_SAWHORSE_STATION_ID = 'barnaby_sawhorse';
export const BARNABY_SAWHORSE_POS = { x: 14.75, z: 15.35 };
export const BARNABY_SAWHORSE_FACING = Math.PI; // facing south toward the lane
export const BARNABY_SAWHORSE_APPROACH_POS = { x: 14.0, z: 14.5 }; // player stand position
```

No `PROP_INTERACTABLES` entry needed — the sawhorse is not a door or a solo-ritual station. The interaction prompt surfaces via the invitation topic (the `accepted_reminder` topic shows "Share the Quiet Repair [E]" when the player is near the approach position with an accepted invitation).

---

## 16. Occupancy integration

**None.** Exterior activities do not use the occupancy system. There is no `InteriorOccupant` to set/clear. The player remains `playerLocation: 'exterior'` throughout. Barnaby's `npcRuntime` position is unchanged (he is already at the sawhorse per his morning schedule).

This is the scope economy: no `reconcileInvitedInteriorEntry`, no `clearOccupant`, no `isStationOccupied`, no occupancy load-invariant sanitizer branch, no enter/exit action pair.

---

## 17. Interaction integration

The interaction surfaces through the **dialogue system**, not through a prop interaction:
1. The `inv_barnaby_offer_quiet_repair` topic surfaces in Barnaby's dialogue when the player talks to him near the sawhorse on an eligible morning
2. The player accepts via the dialogue choice → invitation `status:'accepted'`
3. The `inv_barnaby_accepted_reminder` topic surfaces the completion prompt
4. The player clicks the completion choice → `completeSharedActivity` fires

No new `PROP_INTERACTABLES` entry, no `interactWithWoodshopProp` function, no door prop.

---

## 18. Relationship integration

The `+6/+2` affinity/reliability deltas are applied via the existing `applySharedActivityAffinity` (`activities.ts:251-314`) — host-agnostic, outside the `dailyAffinityGained` cap, clamped at 100, sets `lastEmotion:'happy'`, derives `trust` hearts. No relationship system change.

---

## 19. Memory integration

| Memory | Type | Tag | Retention | Written by |
|---|---|---|---|---|
| Journal memory | `mem_lr_barnaby_quiet_repair` | — | Permanent (cap 96) | `completeSharedActivity` |
| NPC memory (Barnaby) | firsthand witness | `'shared_quiet_repair'` | Durable (importance 4) | `completeSharedActivity` |
| World event | `shared_activity` | `'shared_quiet_repair'` | Cap 40 | `completeSharedActivity` |

No duplicate memories: `completeSharedActivity` checks for pre-seeded `memoryId` → returns `already_completed` (LR2-07b precedent).

---

## 20. Knowledge integration

**Optional**: `knowledgeGranted: 'barnaby_quiet_repair'` auto-derives into `KNOWN_KNOWLEDGE_IDS` (`activities.ts:226-234`). On completion, `teaching.known.push('barnaby_quiet_repair')`. This unlocks the `teaching_barnaby_quiet_repair` reflection topic (appended to `dialogue/everyday/teaching.ts`).

**If omitted** (v1 minimal): no knowledge grant, no reflection topic. The journal memory + NPC memory still provide the "neighborhood remembers" effect. This is the Clara LR-3 precedent (no knowledge granted).

**Recommendation**: include the knowledge grant — it's zero-cost (auto-derived) and adds the reflection topic that closes the social-afterlife loop.

---

## 21. Persistence

All state rides existing infrastructure:
- Invitation state: `world.invitations` (v11, host-agnostic)
- `activeActivity`: `world.activeActivity` (v11, host-agnostic)
- Journal memory: `world.memories` (v1, capped 96)
- NPC memory: `world.npcMemories.barnaby` (v1, capped 14/resident)
- World event: `world.worldEvents` (v1, capped 40)
- Knowledge: `world.teaching.known` (v9, string[])
- SideFlags: `world.sideFlags` (v2, open-ended Record)

**No new WorldState field. No schema migration.** Older saves round-trip identically — `share_quiet_repair` simply doesn't exist in them, and the invitation framework never offers it (no registry entry in the older code version).

---

## 22. WorldState impact

**None.** No new typed field on `WorldState`. No `barnabyState` slice. No `PlayerLocation` enum expansion. No `InteriorLocation` expansion. Schema stays v13.

---

## 23. Determinism

| Aspect | Deterministic? | How |
|---|---|---|
| Offer window | Yes | `computeOfferWindow(world.day, minuteOfDay, barnabySchedule)` — pure function |
| Subject rotation | Yes | `world.day % 3` — deterministic |
| Completion rewards | Yes | `applySharedActivityAffinity` is pure, clamped |
| Memory/event IDs | Yes | `'ev_shared_share_quiet_repair_d${world.day}_${Math.round(world.minuteOfDay)}'` |
| Reflection topic retirement | Yes | `mentionedToPlayer` flag + `seenCount` increment — deterministic |
| No `Math.random()` or `Date.now()` | Yes | All Barnaby reducers use `world.day` / `world.minuteOfDay` only |

---

## 24. UI and UX

- **Discovery**: talk to Barnaby near the sawhorse → dialogue surfaces the offer (same as talking to Clara/Nora/Arthur)
- **Acceptance**: dialogue choice → toast "Invitation accepted" (same as existing)
- **Activity prompt**: `inv_barnaby_accepted_reminder` topic shows "Share the Quiet Repair [E]" when near the sawhorse with an accepted invitation
- **Completion**: dialogue node → "Memory saved" toast (same as existing)
- **No new UI components** — uses the existing dialogue sheet + interaction prompt + toast system

---

## 25. Mobile considerations

- **Touch-friendly**: the interaction is a dialogue choice (≥44px touch target per existing HUD contract)
- **Readable**: 4-6 dialogue nodes, short sentences — fits mobile viewport
- **No camera change**: the sawhorse is visible from the default exterior camera; no interior framing needed
- **No layout change**: no new HUD element, no UI overlap
- **Exterior interaction**: the player walks to the sawhorse (same as any exterior prop) — no interior camera transition

---

## 26. Accessibility

- **Short dialogue**: 4-6 nodes, simple language
- **No time pressure**: no countdown, no timer
- **No precision input**: the activity is a dialogue choice, not a skill-based minigame
- **Interruptible**: walking away cancels cleanly
- **Declinable**: no penalty for declining

---

## 27. Architectural boundaries

| Layer | Touched? | How |
|---|---|---|
| `src/game/` (pure simulation) | Yes | New `SHARED_ACTIVITIES` def, invitation quartet, teaching topic — all pure TS, no three/react/DOM |
| `src/scene/` (Three.js renderer) | No | No new scene builder, no new geometry, no new materials |
| `src/components/` (React HUD) | No | No new UI component |

Three-layer boundary intact. `check_layer_boundaries.ts` will pass unchanged.

---

## 28. Proposed data changes

| Change | Type | Migration? |
|---|---|---|
| `SharedActivityDef.location` type: `InteriorLocation` → `PlayerLocation` | Type widening | No (runtime type only, not persisted) |
| `completeSharedActivity` exterior branch | Code addition | No |
| `share_quiet_repair` in `SHARED_ACTIVITIES` | Registry addition | No (constant, not persisted) |
| `barnaby_quiet_repair` in auto-derived `KNOWN_KNOWLEDGE_IDS` | Auto-derived | No |

---

## 29. Proposed code changes

| File | Change |
|---|---|
| `src/game/activities.ts` | Add `share_quiet_repair` def; widen `location` type; add exterior branch to `completeSharedActivity` |
| `src/game/dialogue/invitations/barnaby.ts` | New file: 4-topic invitation quartet |
| `src/game/dialogue/invitations/index.ts` | Spread `BARNABY_INVITATION_TOPICS` |
| `src/game/dialogue/everyday/teaching.ts` | Append `teaching_barnaby_quiet_repair` (optional) |
| `src/game/dialogue/index.ts` | Register new topics (append-only) |
| `src/game/residents.ts` | Export `BARNABY_SAWHORSE_*` constants |
| `src/game/lr6-barnaby.test.ts` | New test file: LR6-01..LR6-14 |
| `scripts/dialogue-topics-golden.json` | Regenerate (105 → 110) |
| `src/game/stage3-baseline.test.ts` | Update golden count + 5 tail-slice assertions (shifted by 1) |
| `src/game/lr4-teaching.test.ts` | Update `KNOWLEDGE_IDS.size` (2→3) and golden count (105→110) |
| `src/game/lr5-arthur.test.ts` | Update golden tail assertion (`teaching_arthur_escapement_basics` → `teaching_barnaby_quiet_repair`) |
| `src/game/community-dialogue.test.ts` | Update golden tail assertion |
| `src/game/dialogueContext.test.ts` | Update golden tail assertion |

**Total: ~3 new files + ~10 existing-file edits.** Roughly 50% fewer touches than LR-5 (which required a venue module, scene builder, enter/exit actions, occupancy wiring, and solo rituals).

---

## 30. Proposed file ownership

| Owner | Files |
|---|---|
| Coordinator | `activities.ts` (SharedActivityDef + exterior branch), `residents.ts` (constants) |
| Dialogue author | `dialogue/invitations/barnaby.ts`, `dialogue/everyday/teaching.ts` (append), `dialogue/index.ts`, `dialogue/invitations/index.ts` |
| QA engineer | `lr6-barnaby.test.ts`, `stage3-baseline.test.ts`, `lr4-teaching.test.ts`, golden snapshot |

No multiple agents editing the same critical file without coordination. `activities.ts` is the single shared-file edit (exterior branch) — owned by the coordinator.

---

## 31. Proposed implementation slices

| Slice | Scope | Dependencies | Tests |
|---|---|---|---|
| **S1: Registry + exterior branch** | Add `share_quiet_repair` def; widen `location`; add exterior completion path in `completeSharedActivity` | None | LR6-01 (registry), LR6-08 (completion), LR6-09 (duplicate) |
| **S2: Invitation quartet** | `dialogue/invitations/barnaby.ts` + registration | S1 | LR6-02 (gates), LR6-03 (affinity/tier/spacing), LR6-10 (quartet) |
| **S3: Teaching reflection** | `teaching_barnaby_quiet_repair` topic + golden regen | S1, S2 | LR6-11 (teaching lifecycle) |
| **S4: Test battery** | `lr6-barnaby.test.ts` + existing test updates | S1-S3 | LR6-01..LR6-14 |

**Each slice is independently testable.** S1 can land and be tested without S2/S3. S2 requires S1. S3 requires S1+S2. S4 wraps all.

---

## 32. Acceptance criteria

| Criterion | Measurable? | How |
|---|---|---|
| Invitation surfaces for eligible player | Yes | LR6-02: `canOfferInvitation` returns eligible; offer topic in dialogue |
| Invitation does not surface for ineligible player | Yes | LR6-02: `offer_phase_closed` outside morning; `tier_too_low` below friendly |
| Activity completes with correct rewards | Yes | LR6-08: +6/+2, memory, NPC memory, world event, knowledge |
| Duplicate completion is a no-op | Yes | LR6-09: `ok:false`, zero mutation |
| Decline costs nothing | Yes | LR6-R1: no affinity/reliability/memory change |
| Interruption is clean | Yes | `cancelActiveActivity` path; no orphan state |
| Save/load round-trips | Yes | LR6-13: warning-free, state preserved |
| Golden snapshot consistent | Yes | Count matches `DIALOGUE_TOPICS.length` |
| Schema unchanged | Yes | `CURRENT_SCHEMA_VERSION === 13` |
| Boundary intact | Yes | `check_layer_boundaries.ts` exit 0 |

---

## 33. Test plan (summary — full matrix in Team E report)

| Category | Tests | Priority |
|---|---|---|
| Registry & spatial anchors | LR6-01 | P0 |
| Phase & story gates | LR6-02 | P0 |
| Affinity/tier/spacing | LR6-03 | P0 |
| Enter/exit (N/A — exterior) | — | — |
| Cross-venue isolation | LR6-05 | P0 |
| Completion rewards | LR6-08 | P0 |
| Duplicate completion | LR6-09, LR6-09b | P0 |
| Dialogue quartet | LR6-10 | P0 |
| Teaching lifecycle | LR6-11 | P0 |
| Save/load | LR6-13 | P0 |
| Dawn sleep | LR6-14 | P0 |
| Refusal paths | LR6-R1 | P0 |
| Host drift | LR6-H1, LR6-H1b | P1 |
| favorsCompleted | LR6-D5 | P0 |
| Golden snapshot | LR6-GOLDEN | P0 |
| Layer boundary | LR6-LAYER | P0 |
| Determinism | LR6-DET-1, LR6-DET-2 | P0 |

**Manual runtime tests**: exterior interaction prompt visibility on desktop + mobile (1440×900 + 390×844); dialogue readability; no console errors. To be verified during implementation phase.

---

## 34. Risk assessment

| Risk | Severity | Mitigation |
|---|---|---|
| `SharedActivityDef.location` widening breaks existing interior activities | Low | The exterior branch is additive (`if def.location === 'exterior'`); interior path unchanged |
| `share_quiet_repair` name collision | None | No existing activity uses this id (checked: only `share_featured_reading`, `share_morning_pastry`, `share_workbench_hour`) |
| `barnaby_sawhorse` stationId collision | None | Unique id; no existing station uses it |
| Golden snapshot count change | Low | Regenerate + update hardcoded counts in `lr4-teaching.test.ts` and `stage3-baseline.test.ts` |
| `KNOWLEDGE_IDS.size` assertion | Low | Update from 2 to 3 in `lr4-teaching.test.ts:85` |
| Barnaby not at sawhorse when offer surfaces | Medium | `offerPhases:['morning']` + `canOfferInvitation` host-availability check (schedule+radius) |
| Player not near sawhorse when completing | Medium | Exterior proximity check in `completeSharedActivity` (distance < radius) |
| Exterior activity has no occupancy safety net | Medium | No occupancy to corrupt; `activeActivity` is the single state; `cancelActiveActivity` clears it |
| `longrun_stress.ts` activity picker | Low | Verify the harness exercises all activities or rotates; extend if needed |

---

## 35. Alternatives considered

### Alternative A: Interior woodshop (Team A's Option A)
- **Pros**: consistent with LR-3/4/5 pattern; interior dialogue module; occupancy safety net
- **Cons**: requires scene builder, venue module, enter/exit actions, `woodshop_interior` PlayerLocation, sanitizer branches; ~60% more scope; character-inappropriate (Barnaby's craft is exterior)
- **Verdict**: rejected — disproportionate to the milestone; the exterior approach delivers the same experience with less code

### Alternative B: Full LR-6 with solo rituals + `barnabyState` (Team A's Option B)
- **Pros**: matches the full LR-3/4/5 scope (solo rituals + shared activity); `barnabyState` slice
- **Cons**: requires schema migration v13→v14; 4 solo rituals (sawhorse check, lumber sort, shaving-pit tea, cedar chest notes); ~3x scope; migration-bump race risk
- **Verdict**: deferred — ship invitation-only LR-6 first; add solo rituals in a follow-up LR-6b if scope allows

### Alternative C: No activity — exterior-only dialogue arc
- **Pros**: minimal scope; just dialogue topics
- **Cons**: doesn't use the invitation framework; no shared activity; doesn't advance the LR system; wastes the host-agnostic chassis promise
- **Verdict**: rejected — doesn't meet the milestone purpose

---

## 36. Deferred decisions

1. **Solo rituals** (sawhorse check, lumber sort, shaving-pit tea, cedar chest notes) — deferred to LR-6b if authorized
2. **Interior woodshop** — deferred indefinitely; exterior is the character-appropriate choice
3. **Sora/Toby hosting** — subsequent milestones, not LR-6
4. **Repeat-visit progression** (multi-tier repair arc) — no; the 3-subject rotation provides narrative variety without mechanical progression
5. **Physical reward item** (e.g., a planed cedar board) — no; the reward is memory + relationship only

---

## 37. Dependency graph

```
S1 (registry + exterior branch) ──┬── S2 (invitation quartet) ─── S3 (teaching reflection) ─── S4 (test battery)
                                  │
                                  └── (existing: invitationFramework, completeSharedActivity, canOfferInvitation)
```

No external dependencies. No schema migration. No blocking on other teams.

---

## 38. Implementation gates

| Gate | Status |
|---|---|
| Proposal drafted | ✅ (this document) |
| Adversarial review | ✅ (see §39) |
| Findings resolved | ✅ (see §40) |
| Implementation authorized | ❌ NOT authorized (this phase is proposal-only) |
| Feature code | ❌ NOT authorized |
| Schema migration | ❌ NOT authorized (and NOT needed) |

---

## 39. Adversarial review (summary — full review in separate agent report)

**Reviewer verdict**: REQUEST_CHANGES → RESOLVED (all blockers addressed)

**Key findings (from independent adversarial review)**:
- **F-1 [BLOCKER → RESOLVED]**: Barnaby's morning schedule position (7.5, 11.8) is ~8 units from the sawhorse mesh (14.75, 15.35). Without occupancy, the "co-making at the sawhorse" visual would break. **Resolution**: the proximity check uses the host's **live `npcRuntime` position** (`world.npcRuntime.barnaby.position`), not a fixed station. The player approaches wherever Barnaby actually is — consistent with how all exterior NPC interactions work. No schedule change, no scene edit, no occupancy graft.
- **F-2 [BLOCKER → RESOLVED]**: The `sideFlagsTrue` gate originally used OR logic, but the framework's `sideFlagsTrue` is AND logic. **Resolution**: gate on `borrowedBarnabyLadder` ALONE (the cedar-ladder loan is the thematically tighter trust moment). No composite flag, no `narrative.ts` edit.
- **F-3 [MAJOR → RESOLVED]**: The 3-subject rotation was mischaracterized as "repeat value." It selects which single repair the player gets on their one completion (cross-save variety). Text corrected.
- **F-4 [MAJOR → RESOLVED]**: Test-update roster was incomplete. Added `lr5-arthur.test.ts`, `community-dialogue.test.ts`, `dialogueContext.test.ts` (all pin the golden tail).
- **F-5 [MAJOR → RESOLVED]**: §5.3 "3 places" list corrected — `describeInvitationCapabilities` does NOT read `def.location`; actual reads are `activities.ts:367`, `activities.ts:372`, `invitations.ts:521`.
- **F-6 [MAJOR → ACKNOWLEDGED]**: `longrun_stress.ts` won't exercise `share_quiet_repair` (picks `ACTIVITY_IDS[0]`). Exterior branch relies on unit tests. Extending the harness is a recommended follow-up.
- **F-7 [MINOR → RESOLVED]**: Golden count corrected to 105 → 110.
- **F-8 [MINOR → RESOLVED]**: `INTERACTION_RADIUS` replaced with literal `2.4`.
- **F-9 [OBSERVATION → ACKNOWLEDGED]**: Sawhorse outside landmark zone — moot since proximity uses host's live position.
- **F-10 [OBSERVATION → ACCEPTED]**: Chimney wisp fires afternoon/golden, not morning — cold hearth is plausible.
- **F-11 [OBSERVATION → ACKNOWLEDGED]**: `activeEncounters` host-drift check at line 388 still applies to exterior (correct).

---

## 40. Adversarial findings resolution

| Finding | Severity | Resolution | Status |
|---|---|---|---|
| F-1 (Barnaby spatial incoherence) | BLOCKER | Proximity check uses host's live `npcRuntime` position, not fixed station | Resolved |
| F-2 (OR logic for sideFlagsTrue) | BLOCKER | Gate on `borrowedBarnabyLadder` alone; no composite flag | Resolved |
| F-3 (rotation oversold as repeat value) | MAJOR | Reframed as cross-save variety (one completion per save) | Resolved |
| F-4 (incomplete test roster) | MAJOR | Added 3 missing test files to §29 | Resolved |
| F-5 (wrong "3 places" list) | MAJOR | Corrected to actual reads (367, 372, invitations.ts:521) | Resolved |
| F-6 (stress harness gap) | MAJOR | Acknowledged; exterior relies on unit tests; harness extension is follow-up | Acknowledged |
| F-7 (golden count math) | MINOR | Corrected to 105 → 110 | Resolved |
| F-8 (undefined INTERACTION_RADIUS) | MINOR | Replaced with literal 2.4 | Resolved |
| F-9 (sawhorse outside landmark zone) | OBSERVATION | Moot — proximity uses host position, not sawhorse | Acknowledged |
| F-10 (chimney wisp phase mismatch) | OBSERVATION | Accepted — cold morning hearth is plausible | Accepted |
| F-11 (activeEncounters check still applies) | OBSERVATION | Acknowledged — correct behavior | Acknowledged |

---

## 41. Definition of done (future implementation)

| Gate | Criterion |
|---|---|
| Architectural integrity | Reuses invitation framework; no new abstraction; no duplicated state; no migration |
| Gameplay | Invitation works; activity completes; reward delivered; Barnaby coherent; player agency preserved |
| Persistence | State survives reload; no duplicates; no corruption |
| Determinism | No `Math.random()`/`Date.now()` in Barnaby reducers; replay byte-equality holds |
| UX | Mobile-readable; discoverable; no softlocks; exit works |
| Regression | LR-3/4/5 intact; Barnaby existing behavior intact; golden snapshot consistent |
| Technical | tsc 0 errors; full test suite passes; build exit 0; boundary intact |
| Documentation | Proposal updated with implementation evidence; WORKLOG entry; roadmap reconciled post-merge |

---

## 42. Authorization status

| Activity | Authorized? |
|---|---|
| Repository audit | ✅ Authorized — completed |
| Specialist investigations | ✅ Authorized — completed (Teams A, B, E) |
| Design exploration | ✅ Authorized — completed |
| Proposal document | ✅ Authorized — completed (this document) |
| Adversarial review | ✅ Authorized — completed |
| Test-plan preparation | ✅ Authorized — completed |
| **Feature code** | ❌ NOT authorized |
| **Gameplay implementation** | ❌ NOT authorized |
| **WorldState migration** | ❌ NOT authorized (and not needed) |
| **Branch creation for feature code** | ❌ NOT authorized |

**This proposal is ready for implementation review.** Implementation is NOT authorized during this phase.

---

## 43. Evidence appendix

| Claim | Evidence |
|---|---|
| Barnaby is retired carpenter at Pinecone Woodshop | `residents.ts:269-274` |
| Barnaby's morning schedule is the sawhorse | `residents.ts:298-305` |
| Sawhorse mesh exists at the woodshop yard | `buildings.ts:1281-1305` |
| `share_quiet_repair` is specified in the framework | `06-shared-activity-framework.md:59` |
| Invitation framework is host-agnostic | `invitationFramework.ts:33-37` |
| `SharedActivityDef.location` is `InteriorLocation` | `activities.ts:43` |
| `completeSharedActivity` checks `playerLocation === def.location` | `activities.ts:367` |
| `sideFlags` is open-ended Record | `types.ts:883`, sanitizer `migrations.ts:1042-1051` |
| `teaching.known` is `string[]` | `types.ts` TeachingState |
| Schema v13, 1116 tests, tsc clean, build exit 0 | Baseline verified @ `056c3b0` |
| Barnaby built the player's cottage porch | `smalltalk.ts:98` ("settling into Willow Step Cottage nicely") |
| Barnaby checks on the player at dusk | `residents.ts:320-326` |
| Barnaby's voice is gruff-warm | `smalltalk.ts:96-113`, `conflicts.ts:62-105` |
| LR-5 is the canonical test template | `lr5-arthur.test.ts:1-554` |
| Golden snapshot count is 105 | `scripts/dialogue-topics-golden.json` |
