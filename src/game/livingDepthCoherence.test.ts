import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canOfferInvitation,
  acceptInvitation,
} from './invitations';
import { completeSharedActivity } from './activities';
import { advanceToNextDay, createFreshWorldState } from './storage';
import { hasUnreadVillageMail, VILLAGE_LETTERS, LETTER_READ_PREFIX } from './mail';
import { getResidentScheduleSlot, RESIDENT_ORDER } from './residents';
import { getSeasonForDay } from './time';
import { getTimePhase } from './time';
import { giveInventoryItemAction } from './actions';
import { buildResidentDialogue } from './narrative';
import {
  recordNpcMemoryInPlace,
  createNpcMemoryEntry,
} from './memories';
import type { ResidentId, WorldState } from './types';

/**
 * Living Depth WP-epsilon battery (2026-12-06): coherence & honesty fixes.
 *
 * Five audited defects, each fixed and pinned here:
 *   1. One-time shared activities were re-offerable after completion, stranding
 *      the host seated over a completion choice that silently no-ops. The
 *      offer layer now refuses completed activities (`already_completed`).
 *   2. `mailboxUnread` was stamped `true` every day advance — a false daily
 *      ping. The badge now reads the honest `hasUnreadVillageMail` value.
 *   3. The day seam built the wake runtime with the OUTGOING season.
 *   4. A milestone keepsake refused by a full satchel was marked as given —
 *      permanently lost. The award now defers until satchel space exists.
 *   5. The provenance-upgrade and gossip-transfer memory paths skipped the
 *      biography fold the new-entry path performs.
 */

function stageFriendlyNora(): WorldState {
  const world = createFreshWorldState();
  return {
    ...world,
    minuteOfDay: 540,
    flags: { ...world.flags, foundPostcard: true },
    residents: {
      ...world.residents,
      nora: { ...world.residents.nora, met: true, trust: 3 },
    },
    playerRelations: {
      ...world.playerRelations,
      nora: {
        ...world.playerRelations.nora,
        affinity: 60,
        reliability: 40,
        dailyAffinityGained: 0,
        negativeCount: 0,
      },
    },
  };
}

function stageAcceptedInviteDirect(
  world: WorldState,
  hostId: ResidentId,
  activityId: string,
): WorldState {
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
      history: world.invitations?.history ?? [],
      lastOfferDayByHost: { ...(world.invitations?.lastOfferDayByHost ?? {}), [hostId]: world.day },
    },
  };
  const accepted = acceptInvitation(staged);
  assert.equal(accepted.ok, true, 'staging accept succeeds');
  return accepted.world;
}

test('WP-ε 1: the offer layer refuses a completed one-time activity before it can strand the host', () => {
  const base = stageFriendlyNora();
  assert.equal(
    canOfferInvitation(base, 'nora', 'share_featured_reading').eligible,
    true,
    'precondition: eligible before any completion evidence',
  );
  // Memory-only evidence (the RC-3 migration shape): refused.
  const withMemory = {
    ...base,
    chronicle: [
      {
        id: 'mem_lr_nora_featured_reading',
        day: base.day,
        phase: 'morning' as const,
        title: 'Quiet Pages, Shared',
        summary: 'Pre-seeded completion evidence.',
      },
    ],
  };
  const gate1 = canOfferInvitation(withMemory, 'nora', 'share_featured_reading');
  assert.equal(gate1.eligible, false);
  assert.equal(gate1.reason, 'already_completed');
  // Flag-only evidence (the eviction-immune marker): refused.
  const withFlag = {
    ...base,
    sideFlags: { ...(base.sideFlags ?? {}), lrCompleted_share_featured_reading: true },
  };
  const gate2 = canOfferInvitation(withFlag, 'nora', 'share_featured_reading');
  assert.equal(gate2.eligible, false);
  assert.equal(gate2.reason, 'already_completed');
  // And the completion layer still refuses a directly staged frame (defense in
  // depth — LR-EXP-01 covers the reward math; here we pin the seam end-to-end).
  const staged = stageAcceptedInviteDirect(withFlag, 'nora', 'share_featured_reading');
  const active = staged.invitations.active!;
  const entered = {
    ...staged,
    playerLocation: 'nook_interior' as const,
    occupancy: {
      residentId: 'nora' as const,
      location: 'nook_interior' as const,
      stationId: 'nook_chair',
      localPos: { x: 0, z: 0 },
      facing: 0,
      invitationId: active.id,
    },
  };
  const retry = completeSharedActivity(entered, 'share_featured_reading');
  assert.equal(retry.ok, false);
  assert.equal(retry.reason, 'already_completed');
});

test('WP-ε 2: the mailbox badge reads the honest unread value instead of a daily true', () => {
  // A world where every letter is already read: the day roll must NOT badge.
  const allRead = createFreshWorldState();
  const readFlags: Record<string, boolean | number | string> = {};
  for (const def of VILLAGE_LETTERS) readFlags[`${LETTER_READ_PREFIX}${def.id}`] = true;
  const after = advanceToNextDay({ ...allRead, sideFlags: { ...(allRead.sideFlags ?? {}), ...readFlags } });
  assert.equal(after.mailboxUnread, false, 'no new mail, no badge');
  assert.equal(hasUnreadVillageMail(after), false);
  // Consistency pin: whatever unlocks after the roll, the badge equals the
  // honest predicate over the post-seam world.
  const freshAfter = advanceToNextDay(createFreshWorldState());
  assert.equal(freshAfter.mailboxUnread, hasUnreadVillageMail(freshAfter));
});

test('WP-ε 3: the wake runtime is built with the NEW day\u2019s season', () => {
  // Day 10 -> 11 crosses the spring/summer boundary.
  const world = { ...createFreshWorldState(), day: 10, minuteOfDay: 700 };
  const next = advanceToNextDay(world);
  assert.equal(next.day, 11);
  assert.equal(getSeasonForDay(11).season, 'summer');
  const phase = getTimePhase(next.minuteOfDay);
  for (const id of RESIDENT_ORDER) {
    const expected = getResidentScheduleSlot(id, phase, false, 'summer');
    const rt = next.npcRuntime[id];
    // Late risers sit at home by design (staggered wake); awake residents
    // anchor at the NEW season's slot. Today no resident has a morning
    // seasonal override, so this pin is currently season-neutral — it becomes
    // load-bearing the moment Stage-1-style morning overrides appear.
    if (rt.currentActivityId.includes('home_wake')) continue;
    const dist = Math.sqrt(
      (rt.position.x - expected.target.x) ** 2 + (rt.position.z - expected.target.z) ** 2,
    );
    assert.ok(dist < 0.5, `${id} wakes at the new-season slot (${dist.toFixed(2)}m off)`);
  }
});

test('WP-ε 4: a keepsake refused by a full satchel stays claimable instead of being lost forever', () => {
  // Mirror the Milestone 2C staging: Mina at affinity 36 crosses her 40
  // keepsake threshold on a loved gift.
  const world = {
    ...createFreshWorldState(),
    inventory: { ...createFreshWorldState().inventory, chamomile_blossom: 1, woven_herb_wreath: 20 },
    playerRelations: {
      ...createFreshWorldState().playerRelations,
      mina: { ...createFreshWorldState().playerRelations.mina, affinity: 36 },
    },
  } as WorldState;
  const session = buildResidentDialogue('mina', world, 'afternoon');
  const refused = giveInventoryItemAction(world, 'mina', 'chamomile_blossom', session);
  assert.equal(refused.ok, true);
  assert.equal(refused.keepsakeAwardedId, undefined, 'full stack refuses the keepsake');
  assert.equal(
    refused.nextWorld.neighborGiftsReceived.includes('mina'),
    false,
    'the award is NOT marked given (the old bug lost it forever)',
  );
  // Free one slot: the next gift finds space and delivers the keepsake.
  const withSpace = {
    ...refused.nextWorld,
    day: refused.nextWorld.day + 1,
    dailyActivities: { ...refused.nextWorld.dailyActivities, giftedResidentsToday: [] },
    inventory: { ...refused.nextWorld.inventory, chamomile_blossom: 1, woven_herb_wreath: 19 },
  } as WorldState;
  const retrySession = buildResidentDialogue('mina', withSpace, 'afternoon');
  const retry = giveInventoryItemAction(withSpace, 'mina', 'chamomile_blossom', retrySession);
  assert.equal(retry.ok, true);
  assert.equal(retry.keepsakeAwardedId, 'woven_herb_wreath', 'the deferred keepsake arrives');
  assert.ok(retry.nextWorld.neighborGiftsReceived.includes('mina'));
});

test('WP-ε 5: the provenance-upgrade path folds evicted facts like the new-entry path', () => {
  // A later day so the expired row's TTL (18d) genuinely lapses (entry days
  // are clamped to >= 1 by the memory factory).
  const world = { ...createFreshWorldState(), day: 40 };
  const residentId: ResidentId = 'clara';
  // An expired durable row (TTL long past) that the next cap enforcement must
  // fold before removal, plus a rumor row the upgrade will replace.
  const expired = createNpcMemoryEntry({
    id: 'ev_expired',
    eventId: 'ev_expired',
    tag: 'gift_received',
    category: 'interaction',
    subjectPlayer: true,
    subjectResidents: [],
    provenance: 'firsthand',
    createdDay: world.day - 30,
    createdMinute: 480,
    importance: 2,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 40,
  });
  const rumor = createNpcMemoryEntry({
    id: 'ev_upgrade',
    eventId: 'ev_upgrade',
    tag: 'festival_gathering',
    category: 'interaction',
    subjectPlayer: false,
    subjectResidents: [],
    provenance: 'rumor',
    createdDay: world.day - 1,
    createdMinute: 480,
    importance: 2,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 30,
  });
  const npcMemories = { ...world.npcMemories, [residentId]: [expired, rumor] };
  const biographies = { ...(world.npcBiographies ?? {}) };
  const firsthandUpgrade = createNpcMemoryEntry({
    id: 'ev_upgrade',
    eventId: 'ev_upgrade',
    tag: 'festival_gathering',
    category: 'interaction',
    subjectPlayer: false,
    subjectResidents: [],
    provenance: 'firsthand',
    createdDay: world.day,
    createdMinute: 540,
    importance: 3,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 45,
  });
  recordNpcMemoryInPlace(npcMemories, residentId, firsthandUpgrade, world.day, biographies);
  // The expired row was folded (its durable tag survives in the biography)
  // instead of silently vanishing — the fold-parity contract.
  const bio = biographies[residentId];
  assert.ok(bio, 'biography exists after the fold');
  assert.ok(
    bio!.notableTags.some((t) => t.includes('gift_received')),
    `evicted durable fact folded (got tags: ${bio!.notableTags.join(', ')})`,
  );
  assert.equal(
    npcMemories[residentId].some((m) => m.id === 'ev_expired'),
    false,
    'the expired row is gone from the buffer',
  );
  // The upgraded row survived as firsthand.
  const upgraded = npcMemories[residentId].find((m) => m.id === 'ev_upgrade');
  assert.equal(upgraded?.provenance, 'firsthand');
});
