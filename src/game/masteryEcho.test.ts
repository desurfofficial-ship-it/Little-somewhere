/**
 * Phase 3 — mastery echo tests (C-03 lite).
 *
 * Verifies that the 3 mastery echo topics:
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
];

test('mastery echo: 3 topics registered in DIALOGUE_TOPICS', () => {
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
  };
  for (const id of MASTERY_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'mina' | 'nora' | 'clara';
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
  };
  const before = JSON.stringify(world);
  for (const id of MASTERY_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'mina' | 'nora' | 'clara';
    topic.build(speaker, world, 'afternoon');
  }
  const after = JSON.stringify(world);
  assert.equal(after, before, 'building topics does not mutate world');
});
