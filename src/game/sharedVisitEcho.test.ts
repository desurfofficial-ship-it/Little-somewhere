/**
 * Stage 3 — Memory-Driven Living World (validation report §9 #3 / finding V-3):
 * behavioral contract tests for the three missing shared-experience echoes
 * (Sora tea cart, Clara morning pastry, Toby sketching hour).
 *
 * Verifies, with the REAL engine and the REAL memory writers' shapes:
 *   registry contract → eligibility (unmentioned, ≤6 days, own memory only)
 *   → memory-grounded text → exact retirement via the dialogue completion
 *   point → no indefinite repetition → provenance (no cross-resident leak,
 *   no omniscience).
 *
 * Fixtures mirror `activities.ts` shared-activity completion writers exactly
 * (tag `shared_*`, subjectPlayer true, host as subject, firsthand participant,
 * durable, warm, `detail.placeName` = host homeName) — the same fixture
 * discipline `encounterEcho.test.ts` established for its writers.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDialogueChoice } from './actions';
import { evaluateDialogueCondition } from './dialogueEngine';
import {
  createNpcMemoryEntry,
  recordNpcMemoryInPlace,
} from './memories';
import { buildResidentDialogue } from './narrative';
import { RESIDENTS } from './residents';
import { SHARED_VISIT_ECHO_TOPICS } from './dialogue/everyday/sharedVisitEcho';
import { createFreshWorldState } from './storage';
import { ResidentId, WorldState } from './types';

const TOPIC_IDS = SHARED_VISIT_ECHO_TOPICS.map((t) => t.id);

const CASES = [
  {
    topicId: 'everyday_sora_teacart_echo',
    residentId: 'sora' as ResidentId,
    tag: 'shared_teacart_pause',
    memoryId: 'mem_inv_sora_teacart',
    placeName: RESIDENTS.sora.homeName,
    textFragment: 'South Lantern Caravan',
  },
  {
    topicId: 'everyday_clara_pastry_echo',
    residentId: 'clara' as ResidentId,
    tag: 'shared_morning_pastry',
    memoryId: 'mem_lr_clara_morning_pastry',
    placeName: RESIDENTS.clara.homeName,
    textFragment: 'Hearth & Crumb Bakery',
  },
  {
    topicId: 'everyday_toby_sketching_echo',
    residentId: 'toby' as ResidentId,
    tag: 'shared_sketching_hour',
    memoryId: 'mem_inv_toby_sketching',
    placeName: RESIDENTS.toby.homeName,
    textFragment: 'Hollow Oak',
  },
];

/** Fresh world with the per-resident intro-quest gates disabled (mirrors
 *  encounterEcho.test.ts's echoTestWorld) so the seeded echo wins selection
 *  deterministically. Day 5 so day-offset seeds stay distinct. */
function echoTestWorld(): WorldState {
  const base = createFreshWorldState();
  return {
    ...base,
    day: 5,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      foundPostcard: true,
      claraArthurReconciled: true,
    },
  };
}

/** Seeds one memory exactly the way the activities.ts completion writer does. */
function seedSharedActivityMemory(
  world: WorldState,
  residentId: ResidentId,
  opts: { tag: string; memoryId: string; placeName: string; createdDay?: number },
): void {
  const evId = `ev_shared_${opts.memoryId}_d${opts.createdDay ?? world.day}_600`;
  recordNpcMemoryInPlace(
    world.npcMemories,
    residentId,
    createNpcMemoryEntry({
      id: evId,
      eventId: evId,
      tag: opts.tag,
      category: 'interaction',
      subjectPlayer: true,
      subjectResidents: [residentId],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: opts.createdDay ?? world.day,
      createdMinute: 600,
      importance: 4,
      retention: 'durable',
      valence: 'warm',
      emotionalWeight: 82,
      detail: { placeName: opts.placeName },
    }),
    world.day,
  );
}

function findTopic(id: string) {
  const topic = SHARED_VISIT_ECHO_TOPICS.find((t) => t.id === id);
  assert.ok(topic, `topic ${id} must exist in SHARED_VISIT_ECHO_TOPICS`);
  return topic;
}

// ===========================================================================
// Registry contract
// ===========================================================================

test('Shared visit echoes: exactly three topics, resident-scoped, proven condition shape', () => {
  assert.equal(TOPIC_IDS.length, 3);
  assert.deepEqual(
    TOPIC_IDS,
    ['everyday_sora_teacart_echo', 'everyday_clara_pastry_echo', 'everyday_toby_sketching_echo'],
  );
  for (const c of CASES) {
    const topic = findTopic(c.topicId);
    assert.equal(topic.residentId, c.residentId, `${c.topicId} is scoped to its host`);
    assert.equal(topic.category, 'event_reaction');
    assert.equal(topic.priority, 14, 'Nora arithmetic: base 14 + SF-4 boost ≤ 5 = 19');
    const req = topic.condition?.requiresNpcMemory;
    assert.ok(req, `${c.topicId} gates on requiresNpcMemory`);
    assert.deepEqual(req.tags, [c.tag]);
    assert.equal(req.unmentionedOnly, true);
    assert.equal(req.maxDaysOld, 6, 'matches SHARED_ECHO_WINDOW_DAYS');
    assert.equal(topic.condition?.notSeenToday, true);
  }
});

// ===========================================================================
// Eligibility + memory-grounded text + exact retirement
// ===========================================================================

for (const c of CASES) {
  test(`Shared visit echoes: ${c.residentId} echoes the shared visit and retires exactly that memory`, () => {
    const world = echoTestWorld();
    seedSharedActivityMemory(world, c.residentId, {
      tag: c.tag,
      memoryId: c.memoryId,
      placeName: c.placeName,
    });

    // Eligibility: the topic's own condition passes on the writer-shaped memory.
    const topic = findTopic(c.topicId);
    assert.equal(
      evaluateDialogueCondition(topic.condition, c.residentId, world, 'afternoon', c.topicId),
      true,
    );

    // Selection: the echo wins the everyday conversation (quest gates disabled).
    const session = buildResidentDialogue(c.residentId, world, 'afternoon');
    assert.equal(session.topicId, c.topicId);
    // The line is memory-grounded (non-omniscient: names what the speaker lived).
    assert.ok(session.nodes.root.text.includes(c.textFragment), session.nodes.root.text);

    // Building a session must not retire anything (retirement happens at the
    // dialogue completion point only).
    assert.ok(
      world.npcMemories[c.residentId].every((m) => !m.mentionedToPlayer),
      'building the session must not flip mentionedToPlayer',
    );

    // Completing the dialogue retires exactly the surfaced memory → the
    // acknowledgement cannot repeat indefinitely.
    const choice = session.nodes.root.choices[0];
    const after = applyDialogueChoice(world, session, choice).nextWorld;
    assert.equal(
      after.npcMemories[c.residentId].find((m) => m.tag === c.tag)?.mentionedToPlayer,
      true,
      'the surfaced memory is retired at the completion point',
    );
    assert.equal(
      evaluateDialogueCondition(topic.condition, c.residentId, after, 'afternoon', c.topicId),
      false,
      'a mentioned memory no longer satisfies unmentionedOnly (no repeat)',
    );
  });
}

// ===========================================================================
// Provenance / non-omniscience
// ===========================================================================

test('Shared visit echoes: provenance holds — no cross-resident leak, no stale echo, no omniscience', () => {
  const world = echoTestWorld();

  // Sora holds the tea-cart memory; nobody else may echo it.
  seedSharedActivityMemory(world, 'sora', {
    tag: 'shared_teacart_pause',
    memoryId: 'mem_inv_sora_teacart',
    placeName: RESIDENTS.sora.homeName,
  });
  for (const other of CASES.filter((x) => x.residentId !== 'sora')) {
    const session = buildResidentDialogue(other.residentId, world, 'afternoon');
    assert.notEqual(
      session.topicId,
      'everyday_sora_teacart_echo',
      `${other.residentId} must not echo Sora's lived experience`,
    );
  }

  // Stale memory (> 6 days) is outside the shared-echo window. Day 15 so the
  // 7-day-old seed (day 8) survives createNpcMemoryEntry's ≥1 day clamp.
  const staleWorld = { ...echoTestWorld(), day: 15 };
  seedSharedActivityMemory(staleWorld, 'clara', {
    tag: 'shared_morning_pastry',
    memoryId: 'mem_lr_clara_morning_pastry',
    placeName: RESIDENTS.clara.homeName,
    createdDay: staleWorld.day - 7,
  });
  const claraTopic = findTopic('everyday_clara_pastry_echo');
  assert.equal(
    evaluateDialogueCondition(
      claraTopic.condition,
      'clara',
      staleWorld,
      'morning',
      'everyday_clara_pastry_echo',
    ),
    false,
    'a memory older than 6 days is outside the shared-echo window',
  );

  // A mentioned memory does not re-surface (no indefinite acknowledgement).
  const mentionedWorld = echoTestWorld();
  seedSharedActivityMemory(mentionedWorld, 'toby', {
    tag: 'shared_sketching_hour',
    memoryId: 'mem_inv_toby_sketching',
    placeName: RESIDENTS.toby.homeName,
  });
  mentionedWorld.npcMemories.toby[0].mentionedToPlayer = true;
  const tobyTopic = findTopic('everyday_toby_sketching_echo');
  assert.equal(
    evaluateDialogueCondition(
      tobyTopic.condition,
      'toby',
      mentionedWorld,
      'golden',
      'everyday_toby_sketching_echo',
    ),
    false,
    'an already-mentioned memory never re-echoes',
  );
});

// ===========================================================================
// Craft rules
// ===========================================================================

test('Shared visit echoes: every authored player-facing string is free of hyphens and dashes', () => {
  for (const topic of SHARED_VISIT_ECHO_TOPICS) {
    const world = echoTestWorld();
    const c = CASES.find((x) => x.topicId === topic.id)!;
    seedSharedActivityMemory(world, c.residentId, {
      tag: c.tag,
      memoryId: c.memoryId,
      placeName: c.placeName,
    });
    const session = buildResidentDialogue(c.residentId, world, 'afternoon');
    for (const node of Object.values(session.nodes)) {
      assert.ok(!/[-\u2014\u2013]/.test(node.text), `node text has no hyphens: ${node.text}`);
      assert.ok(!/[-\u2014\u2013]/.test(node.moodLabel), `mood label has no hyphens: ${node.moodLabel}`);
      for (const choice of node.choices) {
        assert.ok(!/[-\u2014\u2013]/.test(choice.label), `choice label has no hyphens: ${choice.label}`);
      }
    }
  }
});
