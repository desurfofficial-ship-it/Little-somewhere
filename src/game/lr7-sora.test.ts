/**
 * LR-7 Sora / South Lantern Caravan — Tea Cart Pause test battery.
 *
 * Mirrors the LR-6 Barnaby test pattern (lr6-barnaby.test.ts) for the second
 * EXTERIOR LR activity. Key gates:
 *   - location: 'exterior'; completion proximity uses Sora's live npcRuntime
 *     position (no interior, no occupancy, no scene builder)
 *   - Gate: brewedChamomileTea StoryFlag on world.flags (flagsTrue, never
 *     sideFlagsTrue — the flag-container bug class is guarded by
 *     flagContainerSafety.test.ts)
 *   - Offer phases: ['afternoon','golden'] (Sora's afternoon plaza slot and
 *     golden tea cart slot both sit inside the invitation home radius)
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

function stageSoraWorld(overrides?: {
  affinity?: number;
  reliability?: number;
  minuteOfDay?: number;
}): WorldState {
  let world = createFreshWorldState();
  world = {
    ...world,
    // Afternoon by default: Sora's plaza slot (-3.2, 3.4) is 5.46 m from her
    // caravan homePos, inside the 6.0 m invitation home radius, so the
    // availability gate passes while the offer window is open.
    minuteOfDay: overrides?.minuteOfDay ?? 840,
    flags: { ...world.flags, heardBellMystery: true, brewedChamomileTea: true },
    residents: {
      ...world.residents,
      sora: { ...world.residents.sora, met: true, trust: 3 },
    },
    playerRelations: {
      ...world.playerRelations,
      sora: {
        ...world.playerRelations.sora,
        affinity: overrides?.affinity ?? 50,
        reliability: overrides?.reliability ?? 30,
        dailyAffinityGained: 0,
        negativeCount: 0,
      },
    },
  };
  // Stage Sora at her tea cart (caravan homePos) and the player nearby — the
  // exterior completion check reads the live npcRuntime position.
  const teaCartPos = RESIDENTS.sora.homePos ?? { x: -5.4, z: -1.6 };
  world.npcRuntime.sora.position = { ...teaCartPos };
  world.npcRuntime.sora.posture = 'standing';
  world.playerPos = { x: teaCartPos.x + 1.5, z: teaCartPos.z };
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

function stageAcceptedSoraInvite(world: WorldState): WorldState {
  const offered = offerInvitation(world, 'sora', 'share_teacart_pause');
  assert.equal(offered.ok, true, `precondition offer succeeds: ${offered.reason ?? ''}`);
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, `precondition accept succeeds: ${accepted.reason ?? ''}`);
  return accepted.world;
}

// --- tests ------------------------------------------------------------------

test('LR7-01: share_teacart_pause registered with correct spec', () => {
  const def = SHARED_ACTIVITIES['share_teacart_pause'];
  assert.ok(def, 'share_teacart_pause exists in SHARED_ACTIVITIES');
  assert.equal(def.hostId, 'sora');
  assert.equal(def.title, 'Shared Tea Cart Pause');
  assert.equal(def.ledgerTitle, 'Shared Tea Cart Pause at South Lantern Caravan');
  assert.equal(def.location, 'exterior', 'second exterior LR activity');
  assert.equal(def.stationId, 'sora_teacart', 'host-scoped synthetic station id (barnaby convention)');
  assert.deepEqual(def.seatPos, { x: 0, z: 0 }, 'exterior chassis placeholder seat');
  assert.equal(def.seatFacing, 0);
  assert.equal(def.minTier, 'friendly');
  assert.equal(def.minAffinity, 45);
  assert.deepEqual(def.offerPhases, ['afternoon', 'golden']);
  assert.equal(def.defaultDurationMinutes, 180);
  assert.equal(def.minutesSpent, 15);
  assert.equal(def.affinityDelta, 6);
  assert.equal(def.reliabilityDelta, 2);
  assert.equal(def.memoryId, 'mem_inv_sora_teacart');
  assert.equal(def.memoryTitle, 'Chamomile and Slow Arpeggios');
  assert.equal(def.npcMemoryTag, 'shared_teacart_pause');
  assert.equal(def.activityNoun, 'tea cart pause');
  assert.equal(typeof def.arrivalLine, 'function');
  assert.equal(typeof def.summaryCompose, 'function');
  // Both offered phases keep the generic availability gate honest: the
  // schedule slot for the phase must sit inside the invitation home radius.
  for (const phase of def.offerPhases ?? []) {
    const slot = RESIDENTS.sora.schedule[phase];
    assert.ok(slot, `schedule slot exists for offered phase ${phase}`);
  }
});

test('LR7-02: offer topic condition evaluates via brewedChamomileTea StoryFlag', () => {
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'inv_sora_offer_teacart');
  assert.ok(topic, 'inv_sora_offer_teacart registered');
  const cond = topic!.condition;
  assert.ok(cond, 'offer topic has a condition');
  // Structural guard: the flag lives on world.flags (StoryFlags), so the topic
  // must read it via flagsTrue, never sideFlagsTrue.
  assert.ok(cond!.flagsTrue?.includes('brewedChamomileTea'), 'uses flagsTrue for the StoryFlag');
  assert.equal(
    cond!.sideFlagsTrue?.includes('brewedChamomileTea'),
    undefined,
    'does NOT use sideFlagsTrue for the StoryFlag',
  );

  // With met + flag + eligibility (afternoon window open): condition true.
  const eligible = stageSoraWorld();
  assert.equal(
    evaluateDialogueCondition(cond, 'sora', eligible, getTimePhase(eligible.minuteOfDay), topic!.id),
    true,
    'offer condition true with flag + met + eligibility in the afternoon',
  );

  // Without the flag the same world refuses through the topic gate.
  const noFlag = stageSoraWorld();
  noFlag.flags.brewedChamomileTea = false;
  assert.equal(
    evaluateDialogueCondition(cond, 'sora', noFlag, getTimePhase(noFlag.minuteOfDay), topic!.id),
    false,
    'offer condition false without brewedChamomileTea',
  );

  // Golden phase (the def's second offered window) also evaluates true.
  const golden = stageSoraWorld({ minuteOfDay: 990 });
  assert.equal(
    evaluateDialogueCondition(cond, 'sora', golden, getTimePhase(golden.minuteOfDay), topic!.id),
    true,
    'offer condition true in the golden window',
  );
});

test('LR7-03: tier/affinity/phase gates reject correctly', () => {
  // Affinity too low (39 < 45, acquaintance < friendly)
  const lowAff = stageSoraWorld({ affinity: 39 });
  const lowOffer = canOfferInvitation(lowAff, 'sora', 'share_teacart_pause');
  assert.equal(lowOffer.eligible, false);
  assert.equal(lowOffer.reason, 'tier_too_low');

  // Morning phase — offer_phase_closed (def window is afternoon + golden)
  const morning = stageSoraWorld({ minuteOfDay: 540 });
  assert.equal(getTimePhase(morning.minuteOfDay), 'morning');
  const morningOffer = canOfferInvitation(morning, 'sora', 'share_teacart_pause');
  assert.equal(morningOffer.eligible, false);
  assert.equal(morningOffer.reason, 'offer_phase_closed');

  // Dusk phase — also closed
  const dusk = stageSoraWorld({ minuteOfDay: 1140 });
  const duskOffer = canOfferInvitation(dusk, 'sora', 'share_teacart_pause');
  assert.equal(duskOffer.eligible, false);
  assert.equal(duskOffer.reason, 'offer_phase_closed');
});

test('LR7-04: offer to accept to complete lifecycle grants +6 affinity, +2 reliability, memory, completed archive', () => {
  const world = stageSoraWorld();
  const offered = offerInvitation(world, 'sora', 'share_teacart_pause');
  assert.equal(offered.ok, true, `offer succeeds in the afternoon window: ${offered.reason ?? ''}`);
  assert.equal(offered.world.invitations.active?.hostId, 'sora');
  assert.equal(offered.world.invitations.active?.activityId, 'share_teacart_pause');

  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, `accept succeeds: ${accepted.reason ?? ''}`);

  const beforeAff = accepted.world.playerRelations.sora?.affinity ?? 0;
  const beforeRel = accepted.world.playerRelations.sora?.reliability ?? 0;
  const res = completeSharedActivity(accepted.world, 'share_teacart_pause');
  assert.equal(res.ok, true, `completion succeeds near the tea cart: ${res.reason ?? ''}`);
  const after = res.world;

  // Rewards: +6 affinity / +2 reliability, outside the daily smalltalk cap
  assert.equal(after.playerRelations.sora?.affinity, beforeAff + 6);
  assert.equal(after.playerRelations.sora?.reliability, beforeRel + 2);

  // Journal memory written with the def's title
  const memory = journalMemoryUnion(after).find((m) => m.id === 'mem_inv_sora_teacart');
  assert.ok(memory, 'journal memory written');
  assert.equal(memory!.title, 'Chamomile and Slow Arpeggios');
  assert.equal(memory!.residentId, 'sora');

  // Host-only firsthand NPC memory + world event
  assert.ok(
    (after.npcMemories?.sora ?? []).some((m) => m.tag === 'shared_teacart_pause'),
    'Sora NPC memory written',
  );
  assert.ok(
    (after.worldEvents ?? []).some((e) => e.summaryTag === 'shared_teacart_pause'),
    'world event written',
  );

  // Invitation archived as completed, slot cleared
  assert.equal(after.invitations.active, null);
  const historyRow = after.invitations.history.at(-1);
  assert.equal(historyRow?.outcome, 'completed');
  assert.equal(historyRow?.hostId, 'sora');
  assert.equal(historyRow?.activityId, 'share_teacart_pause');
});

test('LR7-05: exterior completion proximity failure refuses with wrong_location and grants nothing', () => {
  const world = stageAcceptedSoraInvite(stageSoraWorld());
  // Player far from the tea cart (-5.4, -1.6)
  world.playerPos = { x: 0, z: 0 };
  const beforeAff = world.playerRelations.sora?.affinity ?? 0;
  const beforeRel = world.playerRelations.sora?.reliability ?? 0;
  const beforeMemCount = countJournalMemories(world);

  const res = completeSharedActivity(world, 'share_teacart_pause');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'wrong_location');

  // Nothing granted: affinity, reliability, memories, and the accepted invite
  // are all untouched.
  assert.equal(res.world.playerRelations.sora?.affinity, beforeAff);
  assert.equal(res.world.playerRelations.sora?.reliability, beforeRel);
  assert.equal(countJournalMemories(res.world), beforeMemCount);
  assert.equal(
    hasJournalMemory(res.world, 'mem_inv_sora_teacart'),
    false,
    'no journal memory written on refusal',
  );
  assert.equal(res.world.invitations.active?.status, 'accepted', 'accepted invite untouched');
  assert.equal(res.world.occupancy, null, 'exterior activity sets no occupancy');
});

test('LR7-06: duplicate completion blocked by pre-seeded memory id (already_completed)', () => {
  const world = stageSoraWorld();
  world.memories = [
    {
      id: 'mem_inv_sora_teacart',
      day: world.day,
      phase: 'afternoon',
      title: 'Chamomile and Slow Arpeggios',
      summary: 'Pre-seeded.',
    },
    ...world.memories,
  ];
  // Living Depth WP-epsilon: offer gate bypassed — direct staging for the
  // completion-layer guard (see stageAcceptedInviteDirect).
  const withInvite = stageAcceptedInviteDirect(world, 'sora', 'share_teacart_pause');
  const res = completeSharedActivity(withInvite, 'share_teacart_pause');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'already_completed');

  // No duplicate memory, and no rewards applied.
  const teacartMems = journalMemoryUnion(res.world).filter((m) => m.id === 'mem_inv_sora_teacart');
  assert.equal(teacartMems.length, 1, 'exactly one journal memory (no duplicate)');
  assert.equal(res.world.invitations.history.length, 0, 'invite not double-archived');
});

test('LR7-07: exactly four inv_sora_* invitation topics registered', () => {
  const topicIds = DIALOGUE_TOPICS.filter((t) => t.id?.startsWith('inv_sora_')).map((t) => t.id);
  assert.ok(topicIds.includes('inv_sora_teacart_completion'), 'completion topic');
  assert.ok(topicIds.includes('inv_sora_pending_offer'), 'pending offer topic');
  assert.ok(topicIds.includes('inv_sora_offer_teacart'), 'fresh offer topic');
  assert.ok(topicIds.includes('inv_sora_accepted_reminder'), 'accepted reminder topic');
  assert.equal(topicIds.length, 4, 'exactly 4 invitation topics for Sora');
});

test('LR7-08: existing hosts unaffected and invitation capability rows grow by one', () => {
  const world = stageSoraWorld();

  // Registry-driven capability rows: one per SHARED_ACTIVITIES def, with the
  // four legacy hosts intact and Sora added (4 → 5).
  const rows = describeInvitationCapabilities(world);
  assert.equal(rows.length, Object.keys(SHARED_ACTIVITIES).length, 'one row per registry def');
  const soraRow = rows.find((r) => r.activityId === 'share_teacart_pause');
  assert.ok(soraRow, 'Sora capability row present');
  assert.equal(soraRow!.hostId, 'sora');
  assert.equal(soraRow!.activityTitle, 'Shared Tea Cart Pause at South Lantern Caravan');
  const legacyHosts = ['nora', 'clara', 'arthur', 'barnaby'] as const;
  for (const host of legacyHosts) {
    assert.ok(rows.some((r) => r.hostId === host), `${host} capability row survives`);
  }
  // The registry grew by exactly one Sora row over the LR-1..LR-6 baseline:
  // every legacy activity keeps its row, and share_teacart_pause adds one.
  // (LR-8's Toby def is pinned the same way in lr8-toby.test.ts.)
  const legacyActivityIds = [
    'share_featured_reading',
    'share_morning_pastry',
    'share_workbench_hour',
    'share_quiet_repair',
  ] as const;
  assert.equal(
    rows.filter((r) => (legacyActivityIds as readonly string[]).includes(r.activityId)).length,
    legacyActivityIds.length,
    'the four baseline capability rows are untouched',
  );

  // Nora + Arthur canOfferInvitation spot checks still succeed at morning.
  const morning = createFreshWorldState();
  morning.minuteOfDay = 540;
  morning.residents.nora = { ...morning.residents.nora, met: true, trust: 3 };
  morning.playerRelations.nora = {
    ...morning.playerRelations.nora,
    affinity: 50,
    reliability: 30,
    dailyAffinityGained: 0,
    negativeCount: 0,
  };
  const noraCheck = canOfferInvitation(morning, 'nora', 'share_featured_reading');
  assert.equal(noraCheck.eligible, true, `nora offer still eligible: ${noraCheck.reason ?? ''}`);
  morning.residents.arthur = { ...morning.residents.arthur, met: true, trust: 3 };
  morning.playerRelations.arthur = {
    ...morning.playerRelations.arthur,
    affinity: 50,
    reliability: 30,
    dailyAffinityGained: 0,
    negativeCount: 0,
  };
  const arthurCheck = canOfferInvitation(morning, 'arthur', 'share_workbench_hour');
  assert.equal(arthurCheck.eligible, true, `arthur offer still eligible: ${arthurCheck.reason ?? ''}`);

  // One other exterior host end-to-end: Barnaby's morning repair offer.
  const barnabyWorld = createFreshWorldState();
  barnabyWorld.minuteOfDay = 540;
  barnabyWorld.flags = { ...barnabyWorld.flags, heardBellMystery: true, borrowedBarnabyLadder: true };
  barnabyWorld.residents.barnaby = { ...barnabyWorld.residents.barnaby, met: true, trust: 3 };
  barnabyWorld.playerRelations.barnaby = {
    ...barnabyWorld.playerRelations.barnaby,
    affinity: 50,
    reliability: 30,
    dailyAffinityGained: 0,
    negativeCount: 0,
  };
  const barnabyHome = RESIDENTS.barnaby.homePos ?? { x: 7.5, z: 11.8 };
  barnabyWorld.npcRuntime.barnaby.position = { ...barnabyHome };
  barnabyWorld.playerPos = { x: barnabyHome.x + 1.5, z: barnabyHome.z };
  const barnabyOffer = offerInvitation(barnabyWorld, 'barnaby', 'share_quiet_repair');
  assert.equal(barnabyOffer.ok, true, `barnaby offer still succeeds end-to-end: ${barnabyOffer.reason ?? ''}`);
  const barnabyAccept = acceptInvitation(barnabyOffer.world);
  assert.equal(barnabyAccept.ok, true, 'barnaby accept still succeeds');
  const barnabyComplete = completeSharedActivity(barnabyAccept.world, 'share_quiet_repair');
  assert.equal(barnabyComplete.ok, true, 'barnaby completion still succeeds');
});

test('LR7-09: zero schema bump and the Sora invitation round-trips the save sanitizer', () => {
  assert.equal(CURRENT_SCHEMA_VERSION, 16, 'WorldState tip is v16 (WP-C); LR-7 adds no bump');

  // Round-trip a live accepted Sora invitation through serialize/deserialize.
  const world = stageAcceptedSoraInvite(stageSoraWorld());
  const saveWarnings: string[] = [];
  const json = serializeWorldState(world, saveWarnings);
  assert.equal(saveWarnings.length, 0, `save sanitizer emits no warnings: ${saveWarnings.join('; ')}`);

  const result = deserializeWorldState(json);
  assert.deepEqual(result.warnings ?? [], [], 'load sanitizer emits no warnings');
  assert.equal(result.migratedFromVersion, CURRENT_SCHEMA_VERSION, 'no migration performed (same-version round trip)');

  const restored = result.state;
  const active = restored.invitations.active;
  assert.ok(active, 'sora invitation survives the round-trip');
  assert.equal(active!.hostId, 'sora');
  assert.equal(active!.activityId, 'share_teacart_pause');
  assert.equal(active!.status, 'accepted');
  assert.equal(active!.offeredDay, world.day);
  assert.equal(active!.windowStartMinute, world.invitations.active!.windowStartMinute);
  assert.equal(active!.windowEndMinute, world.invitations.active!.windowEndMinute);

  // The completed history variant also survives cleanly.
  const completed = completeSharedActivity(world, 'share_teacart_pause');
  assert.equal(completed.ok, true);
  const completedWarnings: string[] = [];
  const completedJson = serializeWorldState(completed.world, completedWarnings);
  assert.equal(completedWarnings.length, 0, 'no save warnings for the completed variant');
  const completedResult = deserializeWorldState(completedJson);
  assert.deepEqual(completedResult.warnings ?? [], [], 'no load warnings for the completed variant');
  assert.equal(completedResult.state.invitations.active, null);
  assert.equal(completedResult.state.invitations.history.at(-1)?.outcome, 'completed');
  assert.ok(
    hasJournalMemory(completedResult.state, 'mem_inv_sora_teacart'),
    'completed memory survives the round-trip',
  );
});

test('LR7-10: zero hyphens or dashes in all four Sora topic texts, mood labels, and choice labels', () => {
  const dashRe = /[-—–]/;
  const violations: string[] = [];
  const world = stageSoraWorld();
  const phases = ['morning', 'afternoon', 'golden', 'dusk'] as const;
  const topics = DIALOGUE_TOPICS.filter((t) => t.id?.startsWith('inv_sora_'));

  for (const phase of phases) {
    for (const topic of topics) {
      const built = topic.build('sora', world, phase);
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
  const def = getSharedActivityDef('share_teacart_pause')!;
  if (dashRe.test(def.memoryTitle)) violations.push(`def.memoryTitle: ${def.memoryTitle}`);
  if (dashRe.test(def.activityNoun ?? '')) violations.push(`def.activityNoun: ${def.activityNoun}`);
  if (dashRe.test(def.ledgerTitle ?? '')) violations.push(`def.ledgerTitle: ${def.ledgerTitle}`);
  const arrival = def.arrivalLine?.(RESIDENTS.sora.name) ?? '';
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
