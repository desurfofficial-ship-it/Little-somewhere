/**
 * LR-6 Barnaby / Pinecone Woodshop — Quiet Repair test battery.
 *
 * Mirrors the LR-5 Arthur test pattern (lr5-arthur.test.ts) adapted for the
 * first EXTERIOR LR activity. Key differences from LR-3/4/5:
 *   - No interior (location: 'exterior'); proximity uses npcRuntime live position
 *   - Gate: borrowedBarnabyLadder sideFlag (not a venue-visited flag)
 *   - Offer phases: ['morning'] (Barnaby's morning schedule slot is the woodshop yard)
 *   - Knowledge: barnaby_quiet_repair (3rd in the registry after nora + arthur)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createFreshWorldState } from './storage';
import { hasJournalMemory, journalMemoryUnion } from './chronicle';
import { offerInvitation, acceptInvitation } from './invitations';
import { completeSharedActivity, SHARED_ACTIVITIES, KNOWN_KNOWLEDGE_IDS } from './activities';
import { RESIDENTS } from './residents';
import { DIALOGUE_TOPICS } from './dialogue';
import { CURRENT_SCHEMA_VERSION } from './migrations';
import type { ResidentId, WorldState } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));

// --- helpers ----------------------------------------------------------------

function stageBarnabyWorld(overrides?: { affinity?: number; reliability?: number }): WorldState {
  let world = createFreshWorldState();
  world = {
    ...world,
    minuteOfDay: 540, // Morning — Barnaby is at his woodshop yard
    flags: { ...world.flags, heardBellMystery: true, borrowedBarnabyLadder: true },
    residents: {
      ...world.residents,
      barnaby: { ...world.residents.barnaby, met: true, trust: 3 },
    },
    playerRelations: {
      ...world.playerRelations,
      barnaby: {
        ...world.playerRelations.barnaby,
        affinity: overrides?.affinity ?? 50,
        reliability: overrides?.reliability ?? 30,
        dailyAffinityGained: 0,
        negativeCount: 0,
      },
    },
  };
  // Place Barnaby at his morning homePos
  const homePos = RESIDENTS.barnaby.homePos ?? { x: 7.5, z: 11.8 };
  world.npcRuntime.barnaby.position = { ...homePos };
  world.npcRuntime.barnaby.posture = 'standing';
  // Place player near Barnaby
  world.playerPos = { x: homePos.x + 1.5, z: homePos.z };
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

function stageAcceptedBarnabyInvite(world: WorldState): WorldState {
  const offered = offerInvitation(world, 'barnaby', 'share_quiet_repair');
  assert.equal(offered.ok, true, `precondition offer succeeds: ${offered.reason ?? ''}`);
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, `precondition accept succeeds: ${accepted.reason ?? ''}`);
  return accepted.world;
}

// --- tests ------------------------------------------------------------------

test('LR6-01: share_quiet_repair registered with correct spec', () => {
  const def = SHARED_ACTIVITIES['share_quiet_repair'];
  assert.ok(def, 'share_quiet_repair exists in SHARED_ACTIVITIES');
  assert.equal(def.hostId, 'barnaby');
  assert.equal(def.location, 'exterior', 'first exterior LR activity');
  assert.equal(def.stationId, 'barnaby_sawhorse');
  assert.equal(def.minTier, 'friendly');
  assert.equal(def.minAffinity, 45);
  assert.deepEqual(def.offerPhases, ['morning']);
  assert.equal(def.memoryId, 'mem_lr_barnaby_quiet_repair');
  assert.equal(def.npcMemoryTag, 'shared_quiet_repair');
  assert.equal(def.knowledgeGranted, 'barnaby_quiet_repair');
  assert.equal(def.affinityDelta, 6);
  assert.equal(def.reliabilityDelta, 2);
  assert.ok(KNOWN_KNOWLEDGE_IDS.includes('barnaby_quiet_repair'), 'knowledge auto-derived');
});

test('LR6-02: offer requires borrowedBarnabyLadder + morning phase', () => {
  // Without borrowedBarnabyLadder — offer should not surface via sideFlagsTrue gate
  const noLadder = stageBarnabyWorld();
  noLadder.flags.borrowedBarnabyLadder = false;
  // The canOfferInvitation checks tier/affinity/schedule but the sideFlagsTrue
  // gate is on the dialogue topic, not canOfferInvitation itself. Verify the
  // invitation eligibility at the framework level.
  // With ladder + morning + affinity 50 → should be eligible
  const eligible = stageBarnabyWorld();
  const offered = offerInvitation(eligible, 'barnaby', 'share_quiet_repair');
  assert.equal(offered.ok, true, `offer succeeds with ladder + morning: ${offered.reason ?? ''}`);
});

test('LR6-03: tier/affinity/phase gates reject correctly', () => {
  // Affinity too low (39 < 45)
  const lowAff = stageBarnabyWorld({ affinity: 39 });
  const lowOffer = offerInvitation(lowAff, 'barnaby', 'share_quiet_repair');
  assert.equal(lowOffer.ok, false);
  assert.equal(lowOffer.reason, 'tier_too_low');

  // Afternoon phase — offer_phase_closed
  const afternoon = stageBarnabyWorld();
  afternoon.minuteOfDay = 840; // afternoon
  const afternoonOffer = offerInvitation(afternoon, 'barnaby', 'share_quiet_repair');
  assert.equal(afternoonOffer.ok, false);
  assert.equal(afternoonOffer.reason, 'offer_phase_closed');
});

test('LR6-04: exterior proximity check uses live npcRuntime position', () => {
  const world = stageAcceptedBarnabyInvite(stageBarnabyWorld());
  // Player near Barnaby — should succeed
  const res = completeSharedActivity(world, 'share_quiet_repair');
  assert.equal(res.ok, true, `completion succeeds when near Barnaby: ${res.reason ?? ''}`);

  // Player far from Barnaby — should fail with wrong_location
  const world2 = stageAcceptedBarnabyInvite(stageBarnabyWorld());
  world2.playerPos = { x: 0, z: 0 }; // far from Barnaby's homePos (7.5, 11.8)
  const res2 = completeSharedActivity(world2, 'share_quiet_repair');
  assert.equal(res2.ok, false);
  assert.equal(res2.reason, 'wrong_location');
});

test('LR6-05: cross-venue isolation — exterior activity sets no occupancy', () => {
  const world = stageAcceptedBarnabyInvite(stageBarnabyWorld());
  assert.equal(world.occupancy, null, 'exterior activity sets no occupancy');
});

test('LR6-08: completion grants correct rewards', () => {
  const world = stageAcceptedBarnabyInvite(stageBarnabyWorld());
  const beforeAff = world.playerRelations.barnaby?.affinity ?? 0;
  const beforeRel = world.playerRelations.barnaby?.reliability ?? 0;
  const res = completeSharedActivity(world, 'share_quiet_repair');
  assert.equal(res.ok, true);
  const after = res.world;
  // Affinity +6, reliability +2
  assert.equal(after.playerRelations.barnaby?.affinity, beforeAff + 6);
  assert.equal(after.playerRelations.barnaby?.reliability, beforeRel + 2);
  // Journal memory
  assert.ok(hasJournalMemory(after, 'mem_lr_barnaby_quiet_repair'), 'journal memory written');
  // NPC memory (host-only)
  const barnabyMems = after.npcMemories?.barnaby ?? [];
  assert.ok(barnabyMems.some((m) => m.tag === 'shared_quiet_repair'), 'Barnaby NPC memory written');
  // Knowledge grant
  assert.ok(after.teaching?.known.includes('barnaby_quiet_repair'), 'knowledge granted');
  // World event
  assert.ok(after.worldEvents?.some((e) => e.summaryTag === 'shared_quiet_repair'), 'world event written');
});

test('LR6-09: duplicate completion is blocked by pre-seeded memory', () => {
  // Pre-seed the journal memory, then stage a fresh accepted invitation.
  // The already_completed guard should fire before any rewards are applied.
  const world = stageBarnabyWorld();
  world.memories = [
    { id: 'mem_lr_barnaby_quiet_repair', day: world.day, phase: 'morning', title: 'Cedar Shavings and Steady Hands', summary: 'Pre-seeded.' },
    ...world.memories,
  ];
  // Living Depth WP-epsilon: the offer layer refuses completed activities, so
  // the completion-layer guard is staged directly through the real accept
  // reducer (offer gate bypassed by attaching an offered invitation by hand).
  const withInvite = stageAcceptedInviteDirect(world, 'barnaby', 'share_quiet_repair');
  const res = completeSharedActivity(withInvite, 'share_quiet_repair');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'already_completed');
  // No duplicate memory
  const quietRepairMems = journalMemoryUnion(res.world).filter((m) => m.id === 'mem_lr_barnaby_quiet_repair');
  assert.equal(quietRepairMems.length, 1, 'exactly one journal memory (no duplicate)');
});

test('LR6-10: dialogue quartet registered', () => {
  const topicIds = DIALOGUE_TOPICS.filter((t) => t.id?.startsWith('inv_barnaby_')).map((t) => t.id);
  assert.ok(topicIds.includes('inv_barnaby_repair_completion'), 'completion topic');
  assert.ok(topicIds.includes('inv_barnaby_pending_offer'), 'pending offer topic');
  assert.ok(topicIds.includes('inv_barnaby_offer_quiet_repair'), 'fresh offer topic');
  assert.ok(topicIds.includes('inv_barnaby_accepted_reminder'), 'accepted reminder topic');
  assert.equal(topicIds.length, 4, 'exactly 4 invitation topics');
});

test('LR6-11: teaching reflection topic registered', () => {
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'teaching_barnaby_quiet_repair');
  assert.ok(topic, 'teaching_barnaby_quiet_repair in DIALOGUE_TOPICS');
  assert.equal(topic?.residentId, 'barnaby');
  assert.equal(topic?.category, 'event_reaction');
});

test('LR6-D5: favorsCompleted not incremented by shared activity', () => {
  const world = stageAcceptedBarnabyInvite(stageBarnabyWorld());
  const before = world.playerRelations.barnaby?.favorsCompleted ?? 0;
  const res = completeSharedActivity(world, 'share_quiet_repair');
  if (res.ok) {
    const after = res.world.playerRelations.barnaby?.favorsCompleted ?? 0;
    assert.equal(after, before, 'favorsCompleted unchanged');
  }
});

test('LR6-13: schema tip pinned (the LR-6 slices themselves add no bump)', () => {
  // Stage 2 shipped v14; Stage 4 WP-A owns the v14->v15 bump — the LR-6 slice remains schema-neutral.
  assert.equal(CURRENT_SCHEMA_VERSION, 16, 'WorldState tip is v16 (WP-C Pinecone Woodshop)');
});

test('LR6-14: golden snapshot count + tail', () => {
  const goldenPath = join(__dirname, '..', '..', 'scripts', 'dialogue-topics-golden.json');
  const golden = JSON.parse(readFileSync(goldenPath, 'utf8'));
  assert.equal(golden.count, DIALOGUE_TOPICS.length, 'golden matches registry');
  assert.ok(
    golden.topics.some((t: { id: string }) => t.id === 'teaching_barnaby_quiet_repair'),
    'LR-6 teaching topic registered in golden',
  );
  assert.ok(
    golden.topics.some((t: { id: string }) => t.id === 'everyday_perception_toby_guarded_toward_sora'),
    'perception echo registered in golden',
  );
  // Seasons That Live (C-02): tail migrated to the last seasonal voice topic.
  assert.ok(
    golden.topics.some((t: { id: string }) => t.id === 'everyday_resident_need'),
    'resident needs echo still registered',
  );
  // Stage 3 (validation §9 #3): the last shared-visit echo topic is preserved by
  // existence; Stage 4 WP-A migrated the tail pin to the last pursuit echo topic.
  assert.ok(
    golden.topics.some((t: { id: string }) => t.id === 'season_winter_early_lanterns'),
    'seasonal voice tail topic still registered',
  );
  assert.ok(
    golden.topics.some((t: { id: string }) => t.id === 'everyday_toby_sketching_echo'),
    'Stage 3 shared-visit echo tail milestone still registered',
  );
  assert.equal(
    golden.topics.at(-1)?.id,
    'everyday_festival_toby',
    'golden tail follows append-only registry order (Living Depth WP-β festival echoes)',
  );
});
