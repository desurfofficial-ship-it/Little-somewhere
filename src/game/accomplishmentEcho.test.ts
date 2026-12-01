/**
 * Phase 2 Workstream B — accomplishment echo integration tests.
 *
 * Verifies that the 2 new accomplishment echo topics:
 * - Are registered in DIALOGUE_TOPICS.
 * - Are buildable.
 * - Gate correctly on their respective sideFlags.
 * - Do NOT fire when the sideFlag is absent.
 * - Are omniscience-safe (no world mutation).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { evaluateDialogueCondition } from './dialogueEngine';
import { DIALOGUE_TOPICS } from './dialogue';
import type { WorldState } from './types';

const ACCOMPLISHMENT_TOPIC_IDS = [
  'everyday_accomplishment_herb_loaf_clara',
  'everyday_accomplishment_zine_pip',
];

test('accomplishment echo: 2 topics registered in DIALOGUE_TOPICS', () => {
  for (const id of ACCOMPLISHMENT_TOPIC_IDS) {
    assert.ok(
      DIALOGUE_TOPICS.some((t) => t.id === id),
      `${id} is registered`,
    );
  }
});

test('accomplishment echo: all topics are buildable', () => {
  const world = createFreshWorldState();
  // Set the sideFlags so the topics are eligible
  world.sideFlags = {
    ...world.sideFlags,
    recipeFirstCooked_recipe_herb_loaf: true,
    pipZinePrinted: true,
  };
  for (const id of ACCOMPLISHMENT_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'clara' | 'pip';
    const built = topic.build(speaker, world, 'afternoon');
    assert.ok(built.nodes.root, `${id} builds a root node`);
    assert.ok(built.nodes.root.text.length > 0, `${id} produces non-empty text`);
  }
});

test('accomplishment echo: herb loaf topic fires when recipeFirstCooked sideFlag is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, recipeFirstCooked_recipe_herb_loaf: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_accomplishment_herb_loaf_clara')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Clara with recipeFirstCooked_recipe_herb_loaf → eligible');
});

test('accomplishment echo: herb loaf topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_accomplishment_herb_loaf_clara')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No recipeFirstCooked sideFlag → not eligible');
});

test('accomplishment echo: zine topic fires when pipZinePrinted sideFlag is set', () => {
  const world = createFreshWorldState();
  world.sideFlags = { ...world.sideFlags, pipZinePrinted: true };
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_accomplishment_zine_pip')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'pip', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Pip with pipZinePrinted → eligible');
});

test('accomplishment echo: zine topic does NOT fire without the sideFlag', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_accomplishment_zine_pip')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'pip', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No pipZinePrinted sideFlag → not eligible');
});

test('accomplishment echo: topics do not mutate world state', () => {
  const world = createFreshWorldState();
  world.sideFlags = {
    ...world.sideFlags,
    recipeFirstCooked_recipe_herb_loaf: true,
    pipZinePrinted: true,
  };
  const before = JSON.stringify(world);
  for (const id of ACCOMPLISHMENT_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId as 'clara' | 'pip';
    topic.build(speaker, world, 'afternoon');
  }
  const after = JSON.stringify(world);
  assert.equal(after, before, 'building topics does not mutate world');
});
