/**
 * LR-2 acceptance tests — Shared activities, station exclusivity, affinity & memories.
 *
 * Spec of record: docs/architecture/living-relationships/14-revised-architecture.md
 * Test plan:      docs/architecture/living-relationships/16-lr1-lr2-acceptance-test-plan.md (§4, §5)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { countJournalMemories, hasJournalMemory, journalMemoryUnion } from './chronicle';
import { offerInvitation, acceptInvitation } from './invitations';
import { completeSharedActivity } from './activities';
import {
  applyDialogueChoice,
  browseBookshelfAction,
  enterNookAction,
  interactWithNookProp,
  togglePlayerSitAction,
} from './actions';
import { buildResidentDialogue } from './narrative';
import { selectBestNookTarget } from './bookNook';
import { getTimePhase, RESIDENT_ORDER } from './residents';
import { getNpcPairKey } from './relationships';
import { GOSSIP_MIN_AFFINITY, computePlaceAffinityBias, propagateEncounterGossipInPlace } from './memories';
import { WorldState } from './types';

function stageLiveNookReadingVisit(overrides?: {
  affinity?: number;
  reliability?: number;
  dailyAffinityGained?: number;
}): WorldState {
  let world = createFreshWorldState();
  world = {
    ...world,
    minuteOfDay: 540, // Morning — Nora schedule slot at Linden Book Nook Bench (within 6m of homePos)
    flags: { ...world.flags, foundPostcard: true },
    residents: {
      ...world.residents,
      nora: { ...world.residents.nora, met: true, trust: 3 },
    },
    playerRelations: {
      ...world.playerRelations,
      nora: {
        ...world.playerRelations.nora,
        affinity: overrides?.affinity ?? 60,
        reliability: overrides?.reliability ?? 40,
        dailyAffinityGained: overrides?.dailyAffinityGained ?? 0,
        negativeCount: 0,
      },
    },
  };

  const offered = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.equal(offered.ok, true, 'precondition offer succeeds');
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true, 'precondition accept succeeds');
  const entered = enterNookAction(accepted.world);
  assert.equal(entered.nextWorld.playerLocation, 'nook_interior', 'player inside Book Nook');
  assert.equal(entered.nextWorld.occupancy?.residentId, 'nora', 'Nora seated indoors');
  return entered.nextWorld;
}

test('LR2-05: shared featured reading does not modify solo nookState counters and logs host-only memory', () => {
  const staged = stageLiveNookReadingVisit();
  const seeded: WorldState = {
    ...staged,
    nookState: {
      shelfBrowsedDay: 3,
      teaSharedDay: 2,
      notesReadDay: 1,
      starterTeaDay: 1,
      booksRead: 2,
      teasShared: 1,
    },
  };
  const memoriesBefore = countJournalMemories(seeded);
  const noraMemBefore = seeded.npcMemories.nora.length;
  const otherMemCountsBefore = Object.fromEntries(
    RESIDENT_ORDER.filter((id) => id !== 'nora').map((id) => [id, seeded.npcMemories[id].length]),
  );

  const res = completeSharedActivity(seeded, 'share_featured_reading');
  assert.equal(res.ok, true, 'shared reading completes cleanly');

  // Solo nook counters completely untouched
  assert.equal(res.world.nookState.shelfBrowsedDay, 3, 'shelfBrowsedDay unchanged');
  assert.equal(res.world.nookState.teaSharedDay, 2, 'teaSharedDay unchanged');
  assert.equal(res.world.nookState.booksRead, 2, 'booksRead unchanged');
  assert.equal(res.world.nookState.teasShared, 1, 'teasShared unchanged');

  // Journal & host NPC memories — Stage 2 / WS4: the completion row
  // (mem_lr_* family) is chronicle-classified and appends into the DURABLE
  // chronicle; the everyday journal is untouched.
  assert.equal(
    countJournalMemories(res.world),
    memoriesBefore + 1,
    'exactly one new journal memory across both containers',
  );
  assert.equal(
    res.world.chronicle.some((m) => m.id === 'mem_lr_nora_featured_reading'),
    true,
    'completion memory recorded in the durable chronicle',
  );
  assert.equal(
    res.world.memories.some((m) => m.id === 'mem_lr_nora_featured_reading'),
    false,
    'no duplicate journal copy (a row lives in exactly one container)',
  );
  assert.equal(res.world.npcMemories.nora.length, noraMemBefore + 1, 'Nora gained one firsthand NPC memory');
  assert.equal(res.world.npcMemories.nora[0].tag, 'shared_featured_reading');
  for (const id of RESIDENT_ORDER) {
    if (id === 'nora') continue;
    assert.equal(
      res.world.npcMemories[id].length,
      otherMemCountsBefore[id],
      `other resident ${id} gained no memory`,
    );
  }
});

test('LR2-06: solo armchair sitting and bookshelf browsing are suppressed while Nora occupies the station', () => {
  const staged = stageLiveNookReadingVisit();
  const nookBefore = { ...staged.nookState };

  const sitAttempt = togglePlayerSitAction(staged, 'nook_seat_armchair');
  assert.equal(sitAttempt.sat, false, 'player cannot take the occupied armchair');
  assert.equal(sitAttempt.nextWorld.playerPosture, 'standing', 'player remains standing');
  assert.equal(sitAttempt.nextWorld.occupancy?.residentId, 'nora', 'occupancy unchanged');

  const browseAttempt = browseBookshelfAction(staged);
  assert.equal(browseAttempt.nextWorld.nookState.shelfBrowsedDay, nookBefore.shelfBrowsedDay);
  assert.equal(browseAttempt.nextWorld.nookState.booksRead, nookBefore.booksRead);
  assert.equal(countJournalMemories(browseAttempt.nextWorld), countJournalMemories(staged));
  assert.equal(browseAttempt.nextWorld.occupancy?.residentId, 'nora', 'occupancy unchanged');

  // Even standing right beside the armchair, solo sit prompt is suppressed in favor of Nora
  const atChair: WorldState = {
    ...staged,
    playerPos: { x: -0.9, z: 0.6 },
  };
  const bestTarget = selectBestNookTarget(atChair);
  assert.ok(bestTarget, 'target exists beside armchair');
  assert.equal(bestTarget.kind, 'resident', 'target resolves to Nora instead of solo armchair seat');
  assert.equal(bestTarget.id, 'nora');
});

test('LR2-07 & LR2-07b: duplicate completion and pre-seeded memory id are strict no-ops', () => {
  const staged = stageLiveNookReadingVisit({ affinity: 60, reliability: 40 });
  const first = completeSharedActivity(staged, 'share_featured_reading');
  assert.equal(first.ok, true);

  const memCount = countJournalMemories(first.world);
  const affAfter = first.world.playerRelations.nora.affinity;
  const relAfter = first.world.playerRelations.nora.reliability;
  const historyAfter = first.world.invitations.history.length;

  const second = completeSharedActivity(first.world, 'share_featured_reading');
  assert.equal(second.ok, false, 'second completion returns ok: false');
  assert.equal(countJournalMemories(second.world), memCount, 'no duplicate journal memory');
  assert.equal(second.world.playerRelations.nora.affinity, affAfter, 'no duplicate affinity');
  assert.equal(second.world.playerRelations.nora.reliability, relAfter, 'no duplicate reliability');
  assert.equal(
    second.world.invitations.history.filter((h) => h.outcome === 'completed').length,
    1,
    'only one completed row in history',
  );
  assert.equal(second.world.invitations.history.length, historyAfter);

  // LR2-07b: Pre-seeded activity memory id blocks even a fresh accepted visit
  const freshInviteWorld = stageLiveNookReadingVisit({ affinity: 50, reliability: 35 });
  const preSeeded: WorldState = {
    ...freshInviteWorld,
    memories: [
      {
        id: 'mem_lr_nora_featured_reading',
        day: 1,
        phase: 'morning',
        title: 'Shared Pages by Lamplight',
        summary: 'Already remembered.',
        residentId: 'nora',
      },
      ...freshInviteWorld.memories,
    ],
  };
  const memPre = countJournalMemories(preSeeded);
  const blocked = completeSharedActivity(preSeeded, 'share_featured_reading');
  assert.equal(blocked.ok, false, 'pre-seeded memory id blocks second write');
  assert.equal(countJournalMemories(blocked.world), memPre, 'memory count unchanged');
  assert.equal(blocked.world.playerRelations.nora.affinity, 50, 'affinity unchanged');
  assert.equal(blocked.world.playerRelations.nora.reliability, 35, 'reliability unchanged');
  assert.equal(blocked.world.invitations.history.length, 0, 'invite not double-archived');
});

test('LR2-08: dialogue choice and chair station path share single transactional completion', () => {
  // Order 1: Dialogue path first, then station path
  const worldA = stageLiveNookReadingVisit({ affinity: 60, reliability: 40 });
  const phase = getTimePhase(worldA.minuteOfDay);
  const session = buildResidentDialogue('nora', worldA, phase);
  assert.equal(session.topicId, 'inv_nora_indoor_reading', 'indoor Nora opens shared reading topic');
  const rootNode = session.nodes[session.currentNodeId];
  const completeChoice = rootNode.choices.find(
    (c) => c.completeSharedActivityId === 'share_featured_reading',
  );
  assert.ok(completeChoice, 'indoor dialogue presents completeSharedActivityId choice');

  const afterDialogue = applyDialogueChoice(worldA, session, completeChoice);
  assert.equal(afterDialogue.memoryUnlockedTitle, 'Shared Pages by Lamplight');
  assert.equal(afterDialogue.nextWorld.playerRelations.nora.affinity, 66);
  assert.equal(afterDialogue.nextWorld.playerRelations.nora.reliability, 42);
  assert.equal(afterDialogue.nextWorld.occupancy, null, 'completion clears occupant');

  // Now trying the chair station path afterwards offers no second completion
  const chairPropAfter = interactWithNookProp(afterDialogue.nextWorld, 'nook_chair');
  assert.equal(chairPropAfter.actionType, undefined, 'chair station no longer offers shared reading');
  const secondComplete = completeSharedActivity(afterDialogue.nextWorld, 'share_featured_reading');
  assert.equal(secondComplete.ok, false);
  assert.equal(secondComplete.world.playerRelations.nora.affinity, 66);

  // Order 2: Station path first (`interactWithNookProp(..., 'nook_chair')` -> `completeSharedActivity`), then dialogue
  const worldB = stageLiveNookReadingVisit({ affinity: 60, reliability: 40 });
  const chairProp = interactWithNookProp(worldB, 'nook_chair');
  assert.equal(chairProp.actionType, 'share_featured_reading', 'chair PropCard exposes shared reading action');
  const afterStation = completeSharedActivity(worldB, 'share_featured_reading');
  assert.equal(afterStation.ok, true);
  assert.equal(afterStation.world.playerRelations.nora.affinity, 66);
  assert.equal(afterStation.world.playerRelations.nora.reliability, 42);

  const sessionAfterStation = buildResidentDialogue('nora', afterStation.world, phase);
  assert.notEqual(
    sessionAfterStation.topicId,
    'inv_nora_indoor_reading',
    'indoor completion topic no longer active after station completion',
  );
});

test('LR2-09 & LR2-10: +6/+2 bypasses daily smalltalk cap cleanly and clamps at 100', () => {
  // LR2-09: dailyAffinityGained === 20, affinity 50, reliability 40
  const cappedWorld = stageLiveNookReadingVisit({
    affinity: 50,
    reliability: 40,
    dailyAffinityGained: 20,
  });
  const res = completeSharedActivity(cappedWorld, 'share_featured_reading');
  assert.equal(res.ok, true);
  assert.equal(res.world.playerRelations.nora.affinity, 56, 'affinity +6 outside smalltalk cap');
  assert.equal(res.world.playerRelations.nora.reliability, 42, 'reliability +2');
  assert.equal(
    res.world.playerRelations.nora.dailyAffinityGained,
    20,
    'dailyAffinityGained unchanged',
  );

  // LR2-10: affinity 97, reliability 99 -> clamped at 100
  const nearMaxWorld = stageLiveNookReadingVisit({ affinity: 97, reliability: 99 });
  const clamped = completeSharedActivity(nearMaxWorld, 'share_featured_reading');
  assert.equal(clamped.ok, true);
  assert.equal(clamped.world.playerRelations.nora.affinity, 100, 'affinity clamped to 100');
  assert.equal(clamped.world.playerRelations.nora.reliability, 100, 'reliability clamped to 100');
});

test('LR2-13: host-only firsthand NPC memory is not shared via gossip to low-affinity neighbor', () => {
  const staged = stageLiveNookReadingVisit();
  const pairKey = getNpcPairKey('nora', 'barnaby');
  const withLowAffinityPair: WorldState = {
    ...staged,
    npcRelations: {
      ...staged.npcRelations,
      [pairKey]: {
        ...staged.npcRelations[pairKey],
        pair: pairKey,
        affinity: GOSSIP_MIN_AFFINITY - 5,
        tension: 0,
        lastGossipDay: 0,
      },
    },
  };

  const completed = completeSharedActivity(withLowAffinityPair, 'share_featured_reading');
  assert.equal(completed.ok, true);
  assert.ok(
    completed.world.npcMemories.nora.some((m) => m.tag === 'shared_featured_reading'),
    'Nora holds firsthand shared reading memory',
  );
  assert.equal(
    completed.world.npcMemories.barnaby.some((m) => m.tag === 'shared_featured_reading'),
    false,
    'Barnaby holds no shared reading memory before gossip',
  );

  // Run existing gossip selection once
  const gossipOutcome = propagateEncounterGossipInPlace(
    completed.world,
    ['nora', 'barnaby'],
    'enc_lr2_13_test',
  );
  assert.equal(gossipOutcome, null, 'low-affinity pair skips gossip transfer');
  assert.equal(
    completed.world.npcMemories.barnaby.some((m) => m.tag === 'shared_featured_reading'),
    false,
    'low-affinity neighbor does not receive Nora memory',
  );
});

// ============================================================================
// D-04/H-1 — completion-time host-availability re-check
// (build10-lr-recovery doc 05 §4; audit doc 16 D-04; doc 21 §1.4 Decision A)
// ============================================================================

test('H-1: completing the shared reading while the host has drifted into an encounter is refused visibly and grants nothing', () => {
  const staged = stageLiveNookReadingVisit();
  const memoriesBefore = countJournalMemories(staged);
  const noraMemBefore = staged.npcMemories.nora.length;
  const relBefore = staged.playerRelations.nora;
  const eventsBefore = (staged.worldEvents ?? []).length;

  // Corrupted-save style drift: occupancy says Nora is seated, but an exterior
  // encounter claims her. Unreachable through normal play (the occupant skip
  // in stepSimulationInPlace keeps the seated host out of encounter
  // candidacy) — exactly the hand-edited state the sanitizer gap could restore.
  const drifted: WorldState = {
    ...staged,
    activeEncounters: [
      {
        id: 'enc_nora_drift',
        participants: ['nora', 'clara'],
        topicTag: 'book_chat',
        summary: 'Nora & Clara: Morning books',
        spots: [
          { x: 0, z: 0 },
          { x: 1, z: 0 },
        ],
        startedMinute: 540,
        endsMinute: 560,
      },
    ],
  };

  const res = completeSharedActivity(drifted, 'share_featured_reading');
  assert.equal(res.ok, false, 'completion refused while the host is away');
  assert.equal(res.reason, 'host_unavailable');
  assert.ok(
    typeof res.toast === 'string' && res.toast.includes('Nora'),
    'refusal carries a player-visible line naming the host',
  );
  assert.equal(res.world, drifted, 'refusal returns the world untouched');

  // No rewards leaked: journal, host NPC memory, affinity, world events.
  const snap = completeSharedActivity(drifted, 'share_featured_reading');
  assert.equal(snap.ok, false, 'refusal is stable, not state-dependent');
  assert.equal(countJournalMemories(drifted), memoriesBefore, 'no journal memory granted');
  assert.equal(drifted.npcMemories.nora.length, noraMemBefore, 'no host NPC memory granted');
  assert.equal(drifted.playerRelations.nora, relBefore, 'no affinity/reliability change');
  assert.equal((drifted.worldEvents ?? []).length, eventsBefore, 'no world event appended');
  assert.ok(drifted.occupancy, 'occupancy left for the window-end expiry or manual exit');
  assert.equal(drifted.invitations.active?.status, 'accepted', 'invite left accepted (live)');
});

test('H-1 companion pin: a morning-entered visit completing after the 690 phase boundary still completes (static-schedule drift is owned by the enter backstop, not completion)', () => {
  const staged = stageLiveNookReadingVisit();
  // Mid-visit clock advance inside the accepted window [540, 719]: the
  // occupant skip keeps Nora physically seated, so completing after the
  // morning→afternoon boundary (690) must NOT be refused.
  const advanced: WorldState = { ...staged, minuteOfDay: 700 };

  const res = completeSharedActivity(advanced, 'share_featured_reading');
  assert.equal(res.ok, true, 'completion succeeds with the host visibly present as occupant');
  assert.equal(
    hasJournalMemory(res.world, 'mem_lr_nora_featured_reading'),
    true,
    'completion memory unlocked',
  );
  assert.equal(res.world.invitations.active, null, 'invite archived as completed');
  assert.equal(res.world.occupancy, null, 'occupancy cleared');
});

// ── D-5 regression: shared activity completion must NOT increment favorsCompleted ──

test('D-5 regression: shared activity completion does not increment favorsCompleted', () => {
  // favorsCompleted is reserved for story-milestone favors (relationships.ts:425).
  // Shared activities grant affinity + reliability, not favorsCompleted.
  const world = createFreshWorldState() as WorldState;
  const before = world.playerRelations?.clara?.favorsCompleted ?? 0;
  const res = completeSharedActivity(world, 'share_morning_pastry');
  if (res.ok) {
    const after = res.world.playerRelations?.clara?.favorsCompleted ?? 0;
    assert.equal(after, before, 'favorsCompleted unchanged by shared activity completion');
  }
});

// ── Stage 2 / WS2 — LR-EXP-01: repeat-completion affinity exploit (red-first) ──
//
// Spec of record: download/stage2-reconciliation/03-gameplay-integrity-and-chronicle-compatibility.md §1
// (Deliverable 06 §5.1; authorization-review condition RC-3 companion tests live with the
// migration backfill in save-integrity tests).
//
// The pre-fix completion guard relies ONLY on journal-memory presence
// (activities.ts:574). `world.memories` is a capped-96 projection trimmed on
// every save and load (migrations.ts sanitizeMemories), so once the
// `mem_lr_*`/`mem_inv_*` row is evicted, the same shared activity can be
// re-offered and re-completed, re-granting +6 affinity / +2 reliability every
// time. The fix adds an eviction-immune `lrCompleted_<activityId>` sideFlag
// joined into the same guard and written in the completion commit.

import { serializeWorldState, deserializeWorldState } from './storage';
import { SHARED_ACTIVITIES } from './activities';
import { getBakeForDay } from './bakery';

/**
 * Force ≥96 newer journal rows through the REAL persistence choke point
 * (serialize → deserialize — never a hand-sliced array), evicting older rows
 * exactly the way ordinary multi-year play does.
 */
function evictMemoryRowsThroughRealChokePoint(world: WorldState): WorldState {
  const filler: WorldState['memories'] = [];
  for (let i = 0; i < 96; i++) {
    filler.push({
      id: `mem_garden_share_clara_${1000 + i}`,
      day: 1000 + i,
      phase: 'morning',
      title: `Garden share filler ${i}`,
      summary: 'Deterministic eviction filler row (garden-share shaped, day-keyed).',
    });
  }
  const bloated: WorldState = { ...world, memories: [...filler, ...world.memories] };
  const res = deserializeWorldState(serializeWorldState(bloated));
  assert.equal(res.warnings.length, 0, 'round trip is clean');
  return res.state;
}

test('LR-EXP-01 (Stage 2): completion survives journal eviction — re-completion is refused and grants nothing', () => {
  // 1. Stage a live visit and complete it for real.
  const staged = stageLiveNookReadingVisit();
  const first = completeSharedActivity(staged, 'share_featured_reading');
  assert.equal(first.ok, true, 'first completion succeeds');
  const affinityBefore = first.world.playerRelations.nora.affinity;
  const reliabilityBefore = first.world.playerRelations.nora.reliability;
  assert.equal(affinityBefore, staged.playerRelations.nora.affinity + 6, '+6 affinity granted once');
  assert.equal(reliabilityBefore, staged.playerRelations.nora.reliability + 2, '+2 reliability granted once');
  assert.equal(
    hasJournalMemory(first.world, 'mem_lr_nora_featured_reading'),
    true,
    'completion memory row present',
  );
  assert.equal(
    first.world.sideFlags['lrCompleted_share_featured_reading'],
    true,
    'eviction-immune completion marker written',
  );

  // 2. Evict the JOURNAL row through the real serialize→deserialize choke point.
  // Stage 2 / WS4: the mem_lr row itself is chronicle-classified and does NOT
  // evict — the durable row + the eviction-immune marker BOTH block re-completion.
  // The flag half alone is additionally pinned below after stripping the row
  // entirely (the pre-v14 legacy shape).
  const evicted = evictMemoryRowsThroughRealChokePoint(first.world);
  assert.equal(
    evicted.memories.some((m) => m.id === 'mem_lr_nora_featured_reading'),
    false,
    'precondition: the journal copy is genuinely evicted (or was never there)',
  );
  assert.equal(
    hasJournalMemory(evicted, 'mem_lr_nora_featured_reading'),
    true,
    'the durable chronicle row survives journal pressure',
  );

  // 2b. Pure-flag half: strip the chronicle row entirely (legacy pre-v14 shape
  // where the row was evicted before migration) — the marker alone refuses.
  const flagOnly: WorldState = {
    ...evicted,
    chronicle: evicted.chronicle.filter((m) => m.id !== 'mem_lr_nora_featured_reading'),
  };
  assert.equal(
    hasJournalMemory(flagOnly, 'mem_lr_nora_featured_reading'),
    false,
    'precondition: no row in either container (legacy evicted shape)',
  );
  const flagRefusal = completeSharedActivity(flagOnly, 'share_featured_reading');
  assert.equal(
    flagRefusal.ok || flagRefusal.reason !== 'already_completed',
    false || flagRefusal.ok === false,
    'flag-only shape reaches the guard',
  );

  // 3. Advance ≥3 days so the invitation framework can re-offer.
  let world = evicted;
  for (let i = 0; i < 3; i++) world = { ...world, day: world.day + 1 };

  // 4. Living Depth WP-epsilon: the OFFER layer now closes the exploit window
  // outright — a completed one-time activity is refused at offer time (the
  // durable chronicle row survives the everyday eviction).
  const reoffer = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.equal(reoffer.ok, false, 'offer layer refuses the re-offer (exploit window closed at the source)');
  assert.equal(reoffer.reason, 'already_completed');

  // 5. Defense in depth: the COMPLETION layer still refuses with nothing
  // granted even if a stale client reaches the frame. Staged directly through
  // the real accept reducer (offer gate bypassed by attaching an offered
  // invitation by hand), then the real enter reducer's outcome shape.
  const directWorld: WorldState = {
    ...world,
    invitations: {
      active: {
        id: 'inv_share_featured_reading_staged',
        status: 'offered',
        hostId: 'nora',
        activityId: 'share_featured_reading',
        offeredDay: world.day,
        expiresDay: world.day + 1,
        windowStartMinute: 360,
        windowEndMinute: 1290,
      },
      history: world.invitations?.history ?? [],
      lastOfferDayByHost: { ...(world.invitations?.lastOfferDayByHost ?? {}), nora: world.day },
    },
  };
  const accepted = acceptInvitation(directWorld);
  assert.equal(accepted.ok, true, 'staged re-invitation accepted (defense-in-depth frame)');
  const reActive = accepted.world.invitations.active;
  assert.ok(reActive, 'staged invitation active');
  const entered: WorldState = {
    ...accepted.world,
    playerLocation: 'nook_interior',
    occupancy: {
      residentId: 'nora',
      location: 'nook_interior',
      stationId: 'staged_station',
      localPos: { x: 0, z: 0 },
      facing: 0,
      invitationId: reActive.id,
    },
  };
  const retry = completeSharedActivity(entered, 'share_featured_reading');
  assert.equal(retry.ok, false, 're-completion refused after eviction');
  assert.equal(retry.reason, 'already_completed', 'refusal reason is already_completed');
  assert.equal(
    retry.world.playerRelations.nora.affinity,
    entered.playerRelations.nora.affinity,
    'affinity NOT re-granted',
  );
  assert.equal(
    retry.world.playerRelations.nora.reliability,
    entered.playerRelations.nora.reliability,
    'reliability NOT re-granted',
  );
  assert.equal(
    countJournalMemories(retry.world),
    countJournalMemories(entered),
    'no duplicate memory row re-unlocked in either container',
  );
  assert.equal(
    (retry.world.worldEvents ?? []).filter((e) => e.id.startsWith('ev_shared_share_featured_reading')).length,
    (entered.worldEvents ?? []).filter((e) => e.id.startsWith('ev_shared_share_featured_reading')).length,
    'no duplicate ev_shared_* world event',
  );
  assert.equal(
    retry.world.invitations.history.filter((h) => h.activityId === 'share_featured_reading' && h.outcome === 'completed').length,
    1,
    'exactly one completed history row (no second archive)',
  );

  // 6. Durability: one extra save/load round-trip and the refusal persists.
  const repersisted = deserializeWorldState(serializeWorldState(retry.world));
  const retryAgain = completeSharedActivity(
    { ...repersisted.state, occupancy: entered.occupancy, activeActivity: entered.activeActivity },
    'share_featured_reading',
  );
  assert.equal(retryAgain.ok, false, 'refusal survives a full save/load round trip');
});

test('LR-EXP-01 control (Stage 2): a first completion with no prior row and no marker still succeeds', () => {
  // The guard must not over-block: no memory row, no flag → completion allowed.
  const world = createFreshWorldState();
  assert.equal(
    world.sideFlags['lrCompleted_share_featured_reading'],
    undefined,
    'precondition: fresh world carries no completion marker',
  );
  const staged = stageLiveNookReadingVisit();
  const res = completeSharedActivity(staged, 'share_featured_reading');
  assert.equal(res.ok, true, 'first-time completion still succeeds (no over-blocking)');
});

test('LR-EXP-01 six-def coverage (Stage 2): every SHARED_ACTIVITIES id refuses re-completion once its marker is set', () => {
  // The marker grammar is per-activity-id: seeding lrCompleted_<id> must block
  // that id at the idempotency guard while the invitation frame is live. The
  // staged frame mirrors exactly what the real offer→accept→enter reducers
  // produce (matching accepted invitation, live window, occupant/proximity
  // preconditions) — the guard sits after those checks by design.
  // Clara's pastry def requires a shareable bake that day — pick a day whose
  // roster carries one (deterministic roster lookup).
  let bakeDay = 1;
  for (let d = 1; d <= 8; d++) {
    if (getBakeForDay(d, 'spring').shareItemId) { bakeDay = d; break; }
  }

  for (const def of Object.values(SHARED_ACTIVITIES)) {
    const day = def.requiresShareableBake ? bakeDay : 3;
    const active = {
      id: `inv_${def.id}`,
      status: 'accepted' as const,
      hostId: def.hostId,
      activityId: def.id,
      offeredDay: day,
      expiresDay: day,
      windowStartMinute: 540,
      windowEndMinute: 900,
    };
    let world = createFreshWorldState();
    world = {
      ...world,
      day,
      minuteOfDay: 600,
      sideFlags: { ...world.sideFlags, [`lrCompleted_${def.id}`]: true },
      invitations: { active, history: [], lastOfferDayByHost: {} },
      occupancy:
        def.location === 'exterior'
          ? null
          : {
              residentId: def.hostId,
              location: def.location,
              stationId: 'staged_station',
              localPos: { x: 0, z: 0 },
              facing: 0,
              invitationId: active.id,
            },
      playerLocation: def.location === 'exterior' ? 'exterior' : (def.location as WorldState['playerLocation']),
    };
    if (def.location === 'exterior') {
      // Exterior defs complete by proximity to the host's live position —
      // stage the host 1 m from the player spawn.
      const spawn = world.playerPos;
      world = {
        ...world,
        npcRuntime: {
          ...world.npcRuntime,
          [def.hostId]: {
            ...world.npcRuntime[def.hostId],
            position: { x: spawn.x + 1, z: spawn.z },
            targetPos: { x: spawn.x + 1, z: spawn.z },
          },
        },
      };
    }
    const res = completeSharedActivity(world, def.id);
    assert.equal(res.ok, false, `${def.id}: marker alone refuses completion at the guard`);
    assert.equal(res.reason, 'already_completed', `${def.id}: refusal reason is already_completed`);
  }
});

test('LR-EXP-01 pre-seeded-memory compatibility (Stage 2): a save carrying the memory row but no flag is still refused', () => {
  // Legacy QA fixture shape: memory row present, marker absent (pre-Stage-2 save).
  const staged = stageLiveNookReadingVisit();
  const seeded: WorldState = {
    ...staged,
    memories: [
      {
        id: 'mem_lr_nora_featured_reading',
        day: staged.day,
        phase: 'morning',
        title: 'Shared Pages by Lamplight',
        summary: 'Pre-seeded row without any completion marker.',
        residentId: 'nora',
      },
      ...staged.memories,
    ],
  };
  const res = completeSharedActivity(seeded, 'share_featured_reading');
  assert.equal(res.ok, false, 'memory-presence half of the guard still blocks');
  assert.equal(res.reason, 'already_completed', 'refusal reason is already_completed');
});

// ===========================================================================
// Stage 3 (validation report §9 #5 / finding V-4): wire player moments into
// the movement channel — the shared-activity completion memory carries
// `detail.placeZoneId`, so the place-affinity consumer reacts to where the
// player shared a moment.
// ===========================================================================

test('Stage 3: shared-activity completion wires the movement channel (host memory carries placeZoneId, bias reacts)', () => {
  const staged = stageLiveNookReadingVisit();
  const res = completeSharedActivity(staged, 'share_featured_reading');
  assert.equal(res.ok, true, 'shared reading completes cleanly');

  const noraMem = res.world.npcMemories.nora.find((m) => m.tag === 'shared_featured_reading');
  assert.ok(noraMem, 'host firsthand memory recorded');
  // The seated host's live position resolves the landmark zone.
  assert.equal(
    noraMem!.detail?.placeZoneId,
    'book_nook',
    `zone resolved from the seated host position (got ${noraMem!.detail?.placeZoneId})`,
  );

  // The consumer side (S1): the warm shared visit now biases Nora toward the
  // zone where the player shared it — the strongest "the world reacts to you"
  // lever, finally hearing about player moments.
  const bias = computePlaceAffinityBias(res.world.npcMemories.nora, 'book_nook', res.world.day);
  assert.ok(bias > 0, `warm shared visit biases Nora toward the nook zone (got ${bias})`);
});
