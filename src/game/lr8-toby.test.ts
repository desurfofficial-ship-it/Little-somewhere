/**
 * LR-8 Toby / Hollow Oak — Sketching Hour test battery.
 *
 * Mirrors the LR-7 Sora test pattern (lr7-sora.test.ts, itself modeled on
 * lr6-barnaby.test.ts) for the third EXTERIOR LR activity. Key gates:
 *   - location: 'exterior'; completion proximity uses Toby's live npcRuntime
 *     position at the Hollow Oak (no interior, no occupancy, no scene builder)
 *   - Gate: foundBrassClapper StoryFlag on world.flags (flagsTrue, never
 *     sideFlagsTrue — the flag-container bug class is guarded by
 *     flagContainerSafety.test.ts)
 *   - Offer phases: ['golden'] (identity-true single window, precedent:
 *     Clara's ['morning']). His golden schedule slot IS the Hollow Oak
 *     anchor (-4.9, 12.6), so golden availability passes and the morning is
 *     refused with the chassis' offer_phase_closed reason.
 *   - No knowledge grant (teaching stays LR-4 scope: nora / arthur / barnaby)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { countJournalMemories, hasJournalMemory, journalMemoryUnion } from './chronicle';
import { offerInvitation, acceptInvitation, canOfferInvitation } from './invitations';
import {
  completeSharedActivity,
  SHARED_ACTIVITIES,
  getSharedActivityDef,
} from './activities';
import { describeInvitationCapabilities } from './invitationFramework';
import { RESIDENTS, getTimePhase } from './residents';
import { DIALOGUE_TOPICS } from './dialogue';
import { evaluateDialogueCondition } from './dialogueEngine';
import { CURRENT_SCHEMA_VERSION } from './migrations';
import type { ResidentId, WorldState } from './types';

// --- helpers ----------------------------------------------------------------

function stageTobyWorld(overrides?: {
  affinity?: number;
  reliability?: number;
  minuteOfDay?: number;
}): WorldState {
  let world = createFreshWorldState();
  world = {
    ...world,
    // Golden by default (4:00 PM to 6:30 PM): Toby's golden schedule slot IS
    // the Hollow Oak anchor, 0.5 m from the Linden Loft homePos, so the
    // availability gate passes exactly in the offered phase.
    minuteOfDay: overrides?.minuteOfDay ?? 1020,
    flags: { ...world.flags, heardBellMystery: true, foundBrassClapper: true },
    residents: {
      ...world.residents,
      toby: { ...world.residents.toby, met: true, trust: 3 },
    },
    playerRelations: {
      ...world.playerRelations,
      toby: {
        ...world.playerRelations.toby,
        affinity: overrides?.affinity ?? 50,
        reliability: overrides?.reliability ?? 30,
        dailyAffinityGained: 0,
        negativeCount: 0,
      },
    },
  };
  // Stage Toby at his golden anchor (the Hollow Oak) and the player nearby —
  // the exterior completion check reads the live npcRuntime position. The
  // player stands 1.5 m south of the oak on a walkable lane tile (the ground
  // east of the oak is unwalkable, so the offset runs along the bank).
  const oakPos = RESIDENTS.toby.schedule.golden?.target ?? RESIDENTS.toby.homePos;
  world.npcRuntime.toby.position = { ...oakPos };
  world.npcRuntime.toby.posture = 'standing';
  world.playerPos = { x: oakPos.x, z: oakPos.z - 1.5 };
  return world;
}

/** Attach an offered invitation directly (bypasses the offer gate for
 * completion-layer tests); the real accept reducer does the transition. */
function stageAcceptedInviteDirect(world: WorldState, hostId: ResidentId, activityId: string): WorldState {
  const staged = {
    ...world,
    invitations: {
      active: {
        id: `inv_${activityId}_staged`,
        status: 'offered' as const,
        hostId,
        activityId,
        offeredDay: world.day,
        expiresDay: world.day + 1,
        windowStartMinute: 360,
        windowEndMinute: 1290,
      },
      history: [],
      lastOfferDayByHost: { [hostId]: world.day },
    },
  };
  const accepted = acceptInvitation(staged);
  assert.equal(accepted.ok, true, 'staging accept succeeds');
  return accepted.world;
}

function stageAcceptedTobyInvite(world: WorldState): WorldState {
  const offered = offerInvitation(world, 'toby', 'share_sketching_hour');
  assert.equal(offered.ok, true, `precondition offer succeeds: ${offered.reason ?? ''}`);
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, `precondition accept succeeds: ${accepted.reason ?? ''}`);
  return accepted.world;
}

// --- tests ------------------------------------------------------------------

test('LR8-01: share_sketching_hour registered with correct spec', () => {
  const def = SHARED_ACTIVITIES['share_sketching_hour'];
  assert.ok(def, 'share_sketching_hour exists in SHARED_ACTIVITIES');
  assert.equal(def.hostId, 'toby');
  assert.equal(def.title, 'Shared Sketching Hour');
  assert.equal(def.ledgerTitle, 'Shared Sketching Hour at the Hollow Oak');
  assert.equal(def.location, 'exterior', 'third exterior LR activity');
  assert.equal(def.stationId, 'toby_oak_root', 'host-scoped synthetic station id (barnaby convention)');
  assert.deepEqual(def.seatPos, { x: 0, z: 0 }, 'exterior chassis placeholder seat');
  assert.equal(def.seatFacing, 0);
  assert.equal(def.minTier, 'friendly');
  assert.equal(def.minAffinity, 45);
  assert.deepEqual(def.offerPhases, ['golden'], 'identity-true single window (clara morning precedent)');
  assert.equal(def.defaultDurationMinutes, 180);
  assert.equal(def.minutesSpent, 15);
  assert.equal(def.affinityDelta, 6);
  assert.equal(def.reliabilityDelta, 2);
  assert.equal(def.memoryId, 'mem_inv_toby_sketching');
  assert.equal(def.memoryTitle, 'Charcoal and Oak Roots');
  assert.equal(def.npcMemoryTag, 'shared_sketching_hour');
  assert.equal(def.activityNoun, 'sketching hour');
  assert.equal(typeof def.arrivalLine, 'function');
  assert.equal(typeof def.summaryCompose, 'function');
  // The offered phase is anchored at Toby's actual golden schedule slot: the
  // Hollow Oak must sit inside the invitation home radius of his homePos.
  const goldenSlot = RESIDENTS.toby.schedule.golden;
  assert.ok(goldenSlot, 'golden schedule slot exists');
  assert.equal(goldenSlot!.placeName, 'Hollow Oak', 'golden anchor is the Hollow Oak per RESIDENTS.toby');
});

test('LR8-02: offer topic condition evaluates via foundBrassClapper StoryFlag', () => {
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'inv_toby_offer_sketching');
  assert.ok(topic, 'inv_toby_offer_sketching registered');
  const cond = topic!.condition;
  assert.ok(cond, 'offer topic has a condition');
  // Structural guard: the flag lives on world.flags (StoryFlags), so the topic
  // must read it via flagsTrue, never sideFlagsTrue.
  assert.ok(cond!.flagsTrue?.includes('foundBrassClapper'), 'uses flagsTrue for the StoryFlag');
  assert.equal(
    cond!.sideFlagsTrue?.includes('foundBrassClapper'),
    undefined,
    'does NOT use sideFlagsTrue for the StoryFlag',
  );

  // With met + flag + eligibility (golden window open): condition true.
  const eligible = stageTobyWorld();
  assert.equal(
    evaluateDialogueCondition(cond, 'toby', eligible, getTimePhase(eligible.minuteOfDay), topic!.id),
    true,
    'offer condition true with flag + met + eligibility in the golden window',
  );

  // Without the flag the same world refuses through the topic gate.
  const noFlag = stageTobyWorld();
  noFlag.flags.foundBrassClapper = false;
  assert.equal(
    evaluateDialogueCondition(cond, 'toby', noFlag, getTimePhase(noFlag.minuteOfDay), topic!.id),
    false,
    'offer condition false without foundBrassClapper',
  );
});

test('LR8-03: tier/affinity/phase gates reject correctly', () => {
  // Affinity too low (39 < 45, acquaintance < friendly)
  const lowAff = stageTobyWorld({ affinity: 39 });
  const lowOffer = canOfferInvitation(lowAff, 'toby', 'share_sketching_hour');
  assert.equal(lowOffer.eligible, false);
  assert.equal(lowOffer.reason, 'tier_too_low');

  // Morning phase — offer_phase_closed (def window is golden only)
  const morning = stageTobyWorld({ minuteOfDay: 540 });
  assert.equal(getTimePhase(morning.minuteOfDay), 'morning');
  const morningOffer = canOfferInvitation(morning, 'toby', 'share_sketching_hour');
  assert.equal(morningOffer.eligible, false);
  assert.equal(morningOffer.reason, 'offer_phase_closed');

  // Afternoon phase — also closed
  const afternoon = stageTobyWorld({ minuteOfDay: 840 });
  const afternoonOffer = canOfferInvitation(afternoon, 'toby', 'share_sketching_hour');
  assert.equal(afternoonOffer.eligible, false);
  assert.equal(afternoonOffer.reason, 'offer_phase_closed');
});

test('LR8-04: offer to accept to complete lifecycle grants +6 affinity, +2 reliability, memory, completed archive', () => {
  const world = stageTobyWorld();
  const offered = offerInvitation(world, 'toby', 'share_sketching_hour');
  assert.equal(offered.ok, true, `offer succeeds in the golden window: ${offered.reason ?? ''}`);
  assert.equal(offered.world.invitations.active?.hostId, 'toby');
  assert.equal(offered.world.invitations.active?.activityId, 'share_sketching_hour');

  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, `accept succeeds: ${accepted.reason ?? ''}`);

  const beforeAff = accepted.world.playerRelations.toby?.affinity ?? 0;
  const beforeRel = accepted.world.playerRelations.toby?.reliability ?? 0;
  const res = completeSharedActivity(accepted.world, 'share_sketching_hour');
  assert.equal(res.ok, true, `completion succeeds near the Hollow Oak: ${res.reason ?? ''}`);
  const after = res.world;

  // Rewards: +6 affinity / +2 reliability, outside the daily smalltalk cap
  assert.equal(after.playerRelations.toby?.affinity, beforeAff + 6);
  assert.equal(after.playerRelations.toby?.reliability, beforeRel + 2);

  // Journal memory written with the def's title
  const memory = journalMemoryUnion(after).find((m) => m.id === 'mem_inv_toby_sketching');
  assert.ok(memory, 'journal memory written');
  assert.equal(memory!.title, 'Charcoal and Oak Roots');
  assert.equal(memory!.residentId, 'toby');

  // Host-only firsthand NPC memory + world event
  assert.ok(
    (after.npcMemories?.toby ?? []).some((m) => m.tag === 'shared_sketching_hour'),
    'Toby NPC memory written',
  );
  assert.ok(
    (after.worldEvents ?? []).some((e) => e.summaryTag === 'shared_sketching_hour'),
    'world event written',
  );

  // Invitation archived as completed, slot cleared
  assert.equal(after.invitations.active, null);
  const historyRow = after.invitations.history.at(-1);
  assert.equal(historyRow?.outcome, 'completed');
  assert.equal(historyRow?.hostId, 'toby');
  assert.equal(historyRow?.activityId, 'share_sketching_hour');
});

test('LR8-05: exterior completion proximity failure refuses with wrong_location and grants nothing', () => {
  const world = stageAcceptedTobyInvite(stageTobyWorld());
  // Player far from the Hollow Oak (-4.9, 12.6)
  world.playerPos = { x: 0, z: 0 };
  const beforeAff = world.playerRelations.toby?.affinity ?? 0;
  const beforeRel = world.playerRelations.toby?.reliability ?? 0;
  const beforeMemCount = countJournalMemories(world);

  const res = completeSharedActivity(world, 'share_sketching_hour');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'wrong_location');

  // Nothing granted: affinity, reliability, memories, and the accepted invite
  // are all untouched.
  assert.equal(res.world.playerRelations.toby?.affinity, beforeAff);
  assert.equal(res.world.playerRelations.toby?.reliability, beforeRel);
  assert.equal(countJournalMemories(res.world), beforeMemCount);
  assert.equal(
    hasJournalMemory(res.world, 'mem_inv_toby_sketching'),
    false,
    'no journal memory written on refusal',
  );
  assert.equal(res.world.invitations.active?.status, 'accepted', 'accepted invite untouched');
  assert.equal(res.world.occupancy, null, 'exterior activity sets no occupancy');
});

test('LR8-06: duplicate completion blocked by pre-seeded memory id (already_completed)', () => {
  const world = stageTobyWorld();
  world.memories = [
    {
      id: 'mem_inv_toby_sketching',
      day: world.day,
      phase: 'golden',
      title: 'Charcoal and Oak Roots',
      summary: 'Pre-seeded.',
    },
    ...world.memories,
  ];
  // Living Depth WP-epsilon: offer gate bypassed — direct staging for the
  // completion-layer guard (see stageAcceptedInviteDirect).
  const withInvite = stageAcceptedInviteDirect(world, 'toby', 'share_sketching_hour');
  const res = completeSharedActivity(withInvite, 'share_sketching_hour');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'already_completed');

  // No duplicate memory, and no rewards applied.
  const sketchingMems = journalMemoryUnion(res.world).filter((m) => m.id === 'mem_inv_toby_sketching');
  assert.equal(sketchingMems.length, 1, 'exactly one journal memory (no duplicate)');
  assert.equal(res.world.invitations.history.length, 0, 'invite not double-archived');
});

test('LR8-07: exactly four inv_toby_* invitation topics registered', () => {
  const topicIds = DIALOGUE_TOPICS.filter((t) => t.id?.startsWith('inv_toby_')).map((t) => t.id);
  assert.ok(topicIds.includes('inv_toby_sketching_completion'), 'completion topic');
  assert.ok(topicIds.includes('inv_toby_pending_offer'), 'pending offer topic');
  assert.ok(topicIds.includes('inv_toby_offer_sketching'), 'fresh offer topic');
  assert.ok(topicIds.includes('inv_toby_accepted_reminder'), 'accepted reminder topic');
  assert.equal(topicIds.length, 4, 'exactly 4 invitation topics for Toby');
});

test('LR8-08: existing hosts unaffected and invitation capability rows grow by one', () => {
  const world = stageTobyWorld();

  // Registry-driven capability rows: one per SHARED_ACTIVITIES def, with the
  // five earlier hosts intact and Toby added (5 → 6).
  const rows = describeInvitationCapabilities(world);
  assert.equal(rows.length, Object.keys(SHARED_ACTIVITIES).length, 'one row per registry def');
  const tobyRow = rows.find((r) => r.activityId === 'share_sketching_hour');
  assert.ok(tobyRow, 'Toby capability row present');
  assert.equal(tobyRow!.hostId, 'toby');
  assert.equal(tobyRow!.activityTitle, 'Shared Sketching Hour at the Hollow Oak');
  const earlierHosts = ['nora', 'clara', 'arthur', 'barnaby', 'sora'] as const;
  for (const host of earlierHosts) {
    assert.ok(rows.some((r) => r.hostId === host), `${host} capability row survives`);
  }
  // WP-C added Barnaby's interior shop-tea def alongside his LR-6 yard def,
  // so the non-Toby rows count is the five hosts plus that one extra row.
  assert.equal(
    rows.filter((r) => r.hostId !== 'toby').length,
    earlierHosts.length + 1,
    'non-Toby capability rows = 5 hosts + the WP-C Barnaby shop-tea row',
  );
  assert.ok(
    rows.some((r) => r.activityId === 'share_shop_tea' && r.hostId === 'barnaby'),
    'the WP-C shop-tea capability row survives Toby’s addition',
  );

  // Sora's LR-7 def is unaffected by Toby's addition: spot check her golden
  // window eligibility.
  const soraGolden = createFreshWorldState();
  soraGolden.minuteOfDay = 990;
  soraGolden.flags = { ...soraGolden.flags, brewedChamomileTea: true };
  soraGolden.residents.sora = { ...soraGolden.residents.sora, met: true, trust: 3 };
  soraGolden.playerRelations.sora = {
    ...soraGolden.playerRelations.sora,
    affinity: 50,
    reliability: 30,
    dailyAffinityGained: 0,
    negativeCount: 0,
  };
  const soraCheck = canOfferInvitation(soraGolden, 'sora', 'share_teacart_pause');
  assert.equal(soraCheck.eligible, true, `sora offer still eligible: ${soraCheck.reason ?? ''}`);

  // One other host end-to-end: Nora's morning reading offer.
  const noraWorld = createFreshWorldState();
  noraWorld.minuteOfDay = 540;
  noraWorld.residents.nora = { ...noraWorld.residents.nora, met: true, trust: 3 };
  noraWorld.playerRelations.nora = {
    ...noraWorld.playerRelations.nora,
    affinity: 50,
    reliability: 30,
    dailyAffinityGained: 0,
    negativeCount: 0,
  };
  const noraHome = RESIDENTS.nora.homePos ?? { x: -10.8, z: -0.6 };
  noraWorld.npcRuntime.nora.position = { ...noraHome };
  noraWorld.playerPos = { x: noraHome.x + 1.5, z: noraHome.z };
  const noraOffer = offerInvitation(noraWorld, 'nora', 'share_featured_reading');
  assert.equal(noraOffer.ok, true, `nora offer still succeeds end-to-end: ${noraOffer.reason ?? ''}`);
  const noraAccept = acceptInvitation(noraOffer.world);
  assert.equal(noraAccept.ok, true, 'nora accept still succeeds');
});

test('LR8-09: zero schema bump and the Toby invitation round-trips the save sanitizer', () => {
  assert.equal(CURRENT_SCHEMA_VERSION, 16, 'WorldState tip is v16 (WP-C); LR-8 adds no bump');

  // Round-trip a live accepted Toby invitation through serialize/deserialize.
  const world = stageAcceptedTobyInvite(stageTobyWorld());
  const saveWarnings: string[] = [];
  const json = serializeWorldState(world, saveWarnings);
  assert.equal(saveWarnings.length, 0, `save sanitizer emits no warnings: ${saveWarnings.join('; ')}`);

  const result = deserializeWorldState(json);
  assert.deepEqual(result.warnings ?? [], [], 'load sanitizer emits no warnings');
  assert.equal(result.migratedFromVersion, CURRENT_SCHEMA_VERSION, 'no migration performed (same-version round trip)');

  const restored = result.state;
  const active = restored.invitations.active;
  assert.ok(active, 'toby invitation survives the round-trip');
  assert.equal(active!.hostId, 'toby');
  assert.equal(active!.activityId, 'share_sketching_hour');
  assert.equal(active!.status, 'accepted');
  assert.equal(active!.offeredDay, world.day);
  assert.equal(active!.windowStartMinute, world.invitations.active!.windowStartMinute);
  assert.equal(active!.windowEndMinute, world.invitations.active!.windowEndMinute);

  // The completed history variant also survives cleanly.
  const completed = completeSharedActivity(world, 'share_sketching_hour');
  assert.equal(completed.ok, true);
  const completedWarnings: string[] = [];
  const completedJson = serializeWorldState(completed.world, completedWarnings);
  assert.equal(completedWarnings.length, 0, 'no save warnings for the completed variant');
  const completedResult = deserializeWorldState(completedJson);
  assert.deepEqual(completedResult.warnings ?? [], [], 'no load warnings for the completed variant');
  assert.equal(completedResult.state.invitations.active, null);
  assert.equal(completedResult.state.invitations.history.at(-1)?.outcome, 'completed');
  assert.ok(
    hasJournalMemory(completedResult.state, 'mem_inv_toby_sketching'),
    'completed memory survives the round-trip',
  );
});

test('LR8-10: zero hyphens or dashes in all four Toby topic texts, mood labels, and choice labels', () => {
  const dashRe = /[-—–]/;
  const violations: string[] = [];
  const world = stageTobyWorld();
  const phases = ['morning', 'afternoon', 'golden', 'dusk'] as const;
  const topics = DIALOGUE_TOPICS.filter((t) => t.id?.startsWith('inv_toby_'));

  for (const phase of phases) {
    for (const topic of topics) {
      const built = topic.build('toby', world, phase);
      for (const [nodeId, node] of Object.entries(built.nodes)) {
        if (dashRe.test(node.text)) violations.push(`${topic.id}.${nodeId}.text: ${node.text}`);
        if (dashRe.test(node.moodLabel)) violations.push(`${topic.id}.${nodeId}.moodLabel: ${node.moodLabel}`);
        for (const c of node.choices ?? []) {
          if (dashRe.test(c.label)) violations.push(`${topic.id}.${nodeId}.choice(${c.id}): ${c.label}`);
        }
      }
    }
  }

  // Def display strings the dialogue and ledger surface.
  const def = getSharedActivityDef('share_sketching_hour')!;
  if (dashRe.test(def.memoryTitle)) violations.push(`def.memoryTitle: ${def.memoryTitle}`);
  if (dashRe.test(def.activityNoun ?? '')) violations.push(`def.activityNoun: ${def.activityNoun}`);
  if (dashRe.test(def.ledgerTitle ?? '')) violations.push(`def.ledgerTitle: ${def.ledgerTitle}`);
  const arrival = def.arrivalLine?.(RESIDENTS.toby.name) ?? '';
  if (dashRe.test(arrival)) violations.push(`def.arrivalLine: ${arrival}`);
  const composed = def.summaryCompose?.(world);
  if (dashRe.test(composed?.memorySummary ?? '')) {
    violations.push(`def.summaryCompose.memorySummary: ${composed?.memorySummary}`);
  }
  if (dashRe.test(composed?.eventSummary ?? '')) {
    violations.push(`def.summaryCompose.eventSummary: ${composed?.eventSummary}`);
  }

  assert.deepEqual(violations, [], `hyphens or dashes found:\n${violations.join('\n')}`);
});

test('LR8-11: morning offer refused with offer_phase_closed; golden availability OK at the Hollow Oak', () => {
  // Morning: the framework-level offer mutation refuses with the chassis'
  // offer_phase_closed reason (the def's single golden window is shut).
  const morning = stageTobyWorld({ minuteOfDay: 540 });
  assert.equal(getTimePhase(morning.minuteOfDay), 'morning');
  const morningOffer = offerInvitation(morning, 'toby', 'share_sketching_hour');
  assert.equal(morningOffer.ok, false);
  assert.equal(morningOffer.reason, 'offer_phase_closed');
  assert.equal(morningOffer.world.invitations.active, null, 'no invitation created on refusal');

  // Golden: availability is honest — his static golden slot IS the Hollow
  // Oak, so the framework-level offer succeeds without any staging beyond
  // the relationship floor.
  const golden = stageTobyWorld();
  assert.equal(getTimePhase(golden.minuteOfDay), 'golden');
  const goldenCheck = canOfferInvitation(golden, 'toby', 'share_sketching_hour');
  assert.equal(goldenCheck.eligible, true, `golden offer eligible: ${goldenCheck.reason ?? ''}`);
  const goldenOffer = offerInvitation(golden, 'toby', 'share_sketching_hour');
  assert.equal(goldenOffer.ok, true, 'golden offer succeeds');
  const window = goldenOffer.world.invitations.active!;
  assert.ok(
    golden.minuteOfDay >= window.windowStartMinute && golden.minuteOfDay <= window.windowEndMinute,
    'offer minute falls inside the created live window',
  );
});
