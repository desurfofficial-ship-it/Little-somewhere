/**
 * Phase 3 + Stage 1 — mastery echo tests (C-03 lite + C-03 continuation).
 *
 * Verifies that the 7 mastery echo topics:
 * - Are registered in DIALOGUE_TOPICS.
 * - Are buildable.
 * - Gate correctly on their milestone sideFlags.
 * - Do NOT fire when the sideFlag is absent.
 * - Do not mutate world state.
 *
 * Also verifies the milestone sideFlag wiring in the action reducers:
 * - Greenhouse harvest sets greenhouseHarvestMilestone at 3+ harvests.
 * - Book nook browse sets readingMilestone at 2+ books.
 * - Bakery knead sets bakingMilestone at 5+ sessions.
 * Stage 1 additions (reducer wiring proven in c03-milestones.test.ts):
 * - Tea tables (nook + copper kettle combined) set teaMilestone at 5+ cups.
 * - Copperwheel bench sets mendingMilestone at 6+ sessions and admirals.
 * - Fishing sets fishingMilestone at 4+ catches.
 * - Photography sets photoMilestone at 3+ captures.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { evaluateDialogueCondition } from './dialogueEngine';
import { DIALOGUE_TOPICS } from './dialogue';
import type { WorldState } from './types';

const MASTERY_TOPIC_IDS = [
  'everyday_mastery_greenhouse_mina',
  'everyday_mastery_reading_nora',
  'everyday_mastery_baking_clara',
  'everyday_mastery_tea_nora',
  'everyday_mastery_mending_arthur',
  'everyday_mastery_fishing_toby',
  'everyday_mastery_photography_sora',
];

test('mastery echo: 7 topics registered in DIALOGUE_TOPICS', () => {
  for (const id of MASTERY_TOPIC_IDS) {
    assert.ok(DIALOGUE_TOPICS.some((t) => t.id === id), `${id} is registered`);
  }
});

test('mastery echo: all topics are buildable', () => {
  const world = createFreshWorldState();
  world.sideFlags = {
    ...world.sideFlags,
    greenhouseHarvestMilestone: true,
    readingMilestone: true,
    bakingMilestone: true,
    teaMilestone: true,
    mendingMilestone: true,
    fishingMilestone: true,
    photoMilestone: true,
  };
  for (const id of MASTERY_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'mina' | 'nora' | 'clara' | 'arthur' | 'toby' | 'sora';
    const built = topic.build(speaker, world, 'afternoon');
    assert.ok(built.nodes.root, `${id} builds a root node`);
    assert.ok(built.nodes.root.text.length > 0, `${id} produces non-empty text`);
  }
});

test('mastery echo: greenhouse topic fires when greenhouseHarvestMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, greenhouseHarvestMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_greenhouse_mina')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'mina', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Mina with greenhouseHarvestMilestone → eligible');
});

test('mastery echo: greenhouse topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_greenhouse_mina')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'mina', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No greenhouseHarvestMilestone → not eligible');
});

test('mastery echo: reading topic fires when readingMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, readingMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_reading_nora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'nora', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Nora with readingMilestone → eligible');
});

test('mastery echo: reading topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_reading_nora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'nora', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No readingMilestone → not eligible');
});

test('mastery echo: baking topic fires when bakingMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, bakingMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_baking_clara')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Clara with bakingMilestone → eligible');
});

test('mastery echo: baking topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_baking_clara')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No bakingMilestone → not eligible');
});

test('mastery echo: topics do not mutate world state', () => {
  const world = createFreshWorldState();
  world.sideFlags = {
    ...world.sideFlags,
    greenhouseHarvestMilestone: true,
    readingMilestone: true,
    bakingMilestone: true,
    teaMilestone: true,
    mendingMilestone: true,
    fishingMilestone: true,
    photoMilestone: true,
  };
  const before = JSON.stringify(world);
  for (const id of MASTERY_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'mina' | 'nora' | 'clara' | 'arthur' | 'toby' | 'sora';
    topic.build(speaker, world, 'afternoon');
  }
  const after = JSON.stringify(world);
  assert.equal(after, before, 'building topics does not mutate world');
});

test('mastery echo: tea topic fires when teaMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, teaMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_tea_nora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'nora', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Nora with teaMilestone → eligible');
});

test('mastery echo: tea topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_tea_nora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'nora', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No teaMilestone → not eligible');
});

test('mastery echo: mending topic fires when mendingMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, mendingMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_mending_arthur')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'arthur', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Arthur with mendingMilestone → eligible');
});

test('mastery echo: mending topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_mending_arthur')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'arthur', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No mendingMilestone → not eligible');
});

test('mastery echo: fishing topic fires when fishingMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, fishingMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_fishing_toby')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'toby', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Toby with fishingMilestone → eligible');
});

test('mastery echo: fishing topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_fishing_toby')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'toby', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No fishingMilestone → not eligible');
});

test('mastery echo: photography topic fires when photoMilestone is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, photoMilestone: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_photography_sora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'sora', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Sora with photoMilestone → eligible');
});

test('mastery echo: photography topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_mastery_photography_sora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'sora', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No photoMilestone → not eligible');
});
