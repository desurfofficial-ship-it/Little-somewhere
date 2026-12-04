// src/game/pursuitEcho.test.ts
//
// Stage 4 WP-A — behavioral contract tests for the twenty pursuit stage-turn
// echoes (10 residents × 2 turns), mirroring sharedVisitEcho.test.ts's
// fixture discipline:
//   registry contract → eligibility (own memory row, unmentioned, NO window)
//   → memory-grounded authored text → exact retirement via the dialogue
//   completion point → no indefinite repetition → no cross-resident leak
//   (no omniscience) → end-to-end gating through the REAL reducer + engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDialogueChoice } from './actions';
import { evaluateDialogueCondition } from './dialogueEngine';
import { buildResidentDialogue } from './narrative';
import { RESIDENTS, RESIDENT_ORDER } from './residents';
import { PURSUIT_ECHO_TOPICS } from './dialogue/everyday/pursuitEcho';
import {
  PURSUITS,
  applyPursuitWitness,
  createInitialResidentPursuits,
  evaluatePursuitStageTurns,
} from './residentPursuits';
import { createFreshWorldState } from './storage';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { ResidentId, WorldState } from './types';

const TOPIC_IDS = PURSUIT_ECHO_TOPICS.map((t) => t.id);

/** Fresh world with the per-resident intro-quest gates disabled AND every
 *  storyline completed — quest_milestone (100+) and personal_story (76+)
 *  topics legitimately outrank the event_reaction band (68), so the echo
 *  can win selection only when those arcs are quiet. This mirrors the
 *  sharedVisitEcho fixture discipline extended to all ten residents. */
function echoTestWorld(day = 5): WorldState {
  const base = createFreshWorldState();
  const storylines = { ...base.storylines };
  for (const id of Object.keys(storylines)) {
    storylines[id] = { ...storylines[id], status: 'completed', stage: 1, completedDay: day };
  }
  return {
    ...base,
    day,
    storylines,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      foundPostcard: true,
      deliveredPostcard: true,
      bellRestored: true,
      claraArthurReconciled: true,
      lanternsLit: true,
    },
  };
}

function findTopic(id: string) {
  const topic = PURSUIT_ECHO_TOPICS.find((t) => t.id === id);
  assert.ok(topic, `topic ${id} must exist in PURSUIT_ECHO_TOPICS`);
  return topic;
}

// ===========================================================================
// Registry contract
// ===========================================================================

test('Pursuit echoes: exactly twenty topics, RESIDENT_ORDER × stage order, proven condition shape', () => {
  assert.equal(TOPIC_IDS.length, 20);
  const expected = RESIDENT_ORDER.flatMap((rid) =>
    [1, 2].map((stage) => `everyday_pursuit_${rid}_stage_${stage}`),
  );
  assert.deepEqual(TOPIC_IDS, expected, 'append-only tail order: RESIDENT_ORDER × stage');
  for (const topic of PURSUIT_ECHO_TOPICS) {
    const rid = topic.residentId as ResidentId;
    const stage = Number(topic.id.slice(-1));
    assert.ok(RESIDENT_ORDER.includes(rid), `${topic.id} scoped to a valid resident`);
    assert.equal(topic.category, 'event_reaction');
    assert.equal(topic.priority, 14, 'shared-visit arithmetic: base 14 + boost ≤ 5');
    const req = topic.condition?.requiresNpcMemory;
    assert.ok(req, `${topic.id} gates on requiresNpcMemory`);
    assert.deepEqual(req.tags, [`pursuit_${rid}_stage_${stage}`]);
    assert.equal(req.unmentionedOnly, true);
    assert.equal(req.maxDaysOld, undefined, 'permanent rows carry NO window');
    assert.equal(topic.condition?.notSeenToday, true);
  }
});

test('Pursuit echoes: copy discipline — zero hyphens, resident-anchored, no season names', () => {
  for (const topic of PURSUIT_ECHO_TOPICS) {
    // Registry-level metadata dash scan already covers spoken text
    // (dialogueRegistry.test.ts); this pin adds the season-neutrality rule:
    // a stage-turn echo may surface in ANY season, so its text must never
    // name one (honest phrasing per design D7b).
    const built = topic.build!(topic.residentId as ResidentId, echoTestWorld(), 'morning');
    const rootText = built.nodes.root.text;
    const seasonWords = ['spring', 'summer', 'autumn', 'winter'];
    assert.ok(rootText.length > 0);
    for (const season of seasonWords) {
      assert.ok(
        !rootText.toLowerCase().includes(season),
        `${topic.id} names a season ("${season}") — stage-turn echoes must be season-neutral`,
      );
    }
  }
});

// ===========================================================================
// Eligibility + retirement (per-resident, both stages, representative cases)
// ===========================================================================

for (const rid of RESIDENT_ORDER) {
  for (const stage of [1, 2] as const) {
    const topicId = `everyday_pursuit_${rid}_stage_${stage}`;
    test(`Pursuit echoes: ${topicId} gates, grounds, and retires exactly its own row`, () => {
      const world = echoTestWorld();
      // Seed the speaker-side row EXACTLY the way the seam writes it
      // (permanent, importance 5, firsthand, tag pursuit_<rid>_stage_<n>).
      const tag = `pursuit_${rid}_stage_${stage}`;
      recordNpcMemoryInPlace(
        world.npcMemories,
        rid,
        createNpcMemoryEntry({
          id: `npc_${tag}`,
          eventId: `npc_${tag}`,
          tag,
          category: 'event',
          subjectPlayer: false,
          subjectResidents: [rid],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: 41,
          createdMinute: 480,
          importance: 5,
          retention: 'permanent',
          valence: 'warm',
        }),
        world.day,
      );

      const topic = findTopic(topicId);
      assert.equal(
        evaluateDialogueCondition(topic.condition, rid, world, 'afternoon', topicId),
        true,
        'eligible on the seam-written row (no maxDaysOld window)',
      );

      // Selection: the echo wins the everyday conversation (quest gates disabled).
      const session = buildResidentDialogue(rid, world, 'afternoon');
      assert.equal(session.topicId, topicId, `${topicId} wins selection for ${rid}`);

      // Building the session must not retire anything.
      assert.ok(world.npcMemories[rid].every((m) => !m.mentionedToPlayer));

      // Completing the dialogue retires exactly the surfaced memory.
      const choice = session.nodes.root.choices[0];
      const after = applyDialogueChoice(world, session, choice).nextWorld;
      const row = after.npcMemories[rid].find((m) => m.tag === tag);
      assert.ok(row, 'the row survives retirement (marked, not deleted)');
      assert.equal(row.mentionedToPlayer, true, 'the echo retired its own memory');
      assert.equal(
        after.npcMemories[rid].filter((m) => m.mentionedToPlayer).length,
        1,
        'exactly ONE memory was retired (no collateral retirement)',
      );
    });
  }
}

test('Pursuit echoes: no cross-resident leak — the echo never fires for the wrong speaker', () => {
  const world = echoTestWorld();
  // Seed ROWAN's stage-1 row; PIP's stage-1 topic must not surface for pip,
  // and rowan's topic must not surface when talking to pip.
  const tag = 'pursuit_rowan_stage_1';
  recordNpcMemoryInPlace(
    world.npcMemories,
    'rowan',
    createNpcMemoryEntry({
      id: `npc_${tag}`,
      eventId: `npc_${tag}`,
      tag,
      category: 'event',
      subjectPlayer: false,
      subjectResidents: ['rowan'],
      provenance: 'firsthand',
      createdDay: 41,
      createdMinute: 480,
      importance: 5,
      retention: 'permanent',
    }),
    world.day,
  );
  const pipSession = buildResidentDialogue('pip', world, 'afternoon');
  assert.notEqual(pipSession.topicId, 'everyday_pursuit_rowan_stage_1', 'topics are resident-scoped');
  assert.equal(
    evaluateDialogueCondition(findTopic('everyday_pursuit_rowan_stage_1').condition, 'pip', world, 'afternoon', 'everyday_pursuit_rowan_stage_1'),
    false,
    'findSpeakerMemory gates on the SPEAKER\u2019S own ledger',
  );
});

test('Pursuit echoes: an unmet resident\u2019s stage turn can never produce an echo (no row, no topic)', () => {
  // The echo gates on a memory row that ONLY the seam writes; a fresh world
  // carries no pursuit rows, so no pursuit echo can be selected anywhere.
  const world = echoTestWorld();
  for (const rid of RESIDENT_ORDER) {
    assert.equal(
      world.npcMemories[rid].some((m) => m.tag.startsWith('pursuit_')),
      false,
    );
  }
  const session = buildResidentDialogue('arthur', world, 'afternoon');
  assert.ok(!session.topicId?.startsWith('everyday_pursuit_'));
});

test('Pursuit echoes: end-to-end — the REAL seam turn makes the echo fire on the next conversation', () => {
  // A Year-2 world (day 40, migrated shapes) with witnessed beats → seam
  // 40 → 41 turns arthur to stage 1 → the very next conversation surfaces
  // the echo.
  const base = echoTestWorld(40);
  base.residentPursuits = createInitialResidentPursuits(40);
  let witnessed = base.residentPursuits;
  for (const id of RESIDENT_ORDER) witnessed = applyPursuitWitness(witnessed, id, 40);
  const world: WorldState = { ...base, residentPursuits: witnessed };

  const seam = evaluatePursuitStageTurns(
    {
      day: world.day,
      residentPursuits: world.residentPursuits,
      npcMemories: world.npcMemories,
      npcBiographies: world.npcBiographies,
      memories: world.memories,
      chronicle: world.chronicle,
    },
    41,
  );
  const world2: WorldState = {
    ...world,
    day: 41,
    residentPursuits: seam.residentPursuits,
    npcMemories: seam.npcMemories,
  };
  assert.ok(seam.turns.some((t) => t.residentId === 'arthur'), 'arthur turned at the year boundary');
  const session = buildResidentDialogue('arthur', world2, 'afternoon');
  assert.equal(session.topicId, 'everyday_pursuit_arthur_stage_1', 'the echo surfaces on the next conversation');
  const text = session.nodes.root.text;
  assert.ok(text.includes('bench clock'), `the line is pursuit-grounded: ${text}`);
  assert.ok(!/-|—|–/.test(text), 'zero hyphens in the spoken line');
});
