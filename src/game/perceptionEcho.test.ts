/**
 * Core Gameplay Integration Campaign (Workstream F) — requiresNpcPerception
 * dialogue predicate tests.
 *
 * Verifies that the `requiresNpcPerception` condition:
 * - Gates correctly on the speaker's directional perception overlay.
 * - Is omniscience-safe (speaker references only their OWN perception).
 * - Handles all filter variants (affinity delta, tension delta, tags).
 * - Returns false when no overlay exists.
 * - Returns false when the overlay exists but doesn't meet the criteria.
 *
 * Also verifies the 3 pilot perception echo topics are registered, buildable,
 * and produce grounded text.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { evaluateDialogueCondition } from './dialogueEngine';
import { DIALOGUE_TOPICS } from './dialogue';
import { adjustNpcPerceptionInPlace } from './perceptions';
import type { WorldState, ResidentId } from './types';

const PERCEPTION_TOPIC_IDS = [
  'everyday_perception_friction_echo',
  'everyday_perception_clara_warming_toward_arthur',
  'everyday_perception_toby_guarded_toward_sora',
];

// ── Registry ──────────────────────────────────────────────────────────────────

test('perception echo: 3 topics registered in DIALOGUE_TOPICS', () => {
  for (const id of PERCEPTION_TOPIC_IDS) {
    assert.ok(
      DIALOGUE_TOPICS.some((t) => t.id === id),
      `${id} is registered`,
    );
  }
});

test('perception echo: all topics are buildable', () => {
  const world = createFreshWorldState();
  // Seed a friction perception so the friction echo can build
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -3, 4, 'friction_encounter');
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, 8, 0);
  adjustNpcPerceptionInPlace(world, 'toby', 'sora', 1, -5, 3);
  for (const id of PERCEPTION_TOPIC_IDS) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === id)!;
    const speaker = topic.residentId === 'any' ? 'clara' : (topic.residentId as ResidentId);
    const built = topic.build(speaker, world, 'afternoon');
    assert.ok(built.nodes.root, `${id} builds a root node`);
    assert.ok(built.nodes.root.text.length > 0, `${id} produces non-empty text`);
  }
});

// ── Predicate: requiresNpcPerception ──────────────────────────────────────────

test('requiresNpcPerception: returns false when no overlay exists', () => {
  const world = createFreshWorldState();
  const result = evaluateDialogueCondition(
    {
      requiresNpcPerception: {
        targetId: 'arthur',
        minAffinityDelta: 1,
      },
    },
    'clara',
    world,
    'afternoon',
    'test_perception_no_overlay',
  );
  assert.equal(result, false, 'no overlay → condition not met');
});

test('requiresNpcPerception: minAffinityDelta gate works', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, 5, 0);
  const below = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', minAffinityDelta: 6 } }, 'clara', world, 'afternoon', 'test_below');
  assert.equal(below, false, 'delta 5 < minAffinityDelta 6 → false');
  const at = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', minAffinityDelta: 5 } }, 'clara', world, 'afternoon', 'test_at');
  assert.equal(at, true, 'delta 5 >= minAffinityDelta 5 → true');
});

test('requiresNpcPerception: maxAffinityDelta gate works', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -5, 0);
  const above = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', maxAffinityDelta: -6 } }, 'clara', world, 'afternoon', 'test_above');
  assert.equal(above, false, 'delta -5 > maxAffinityDelta -6 → false');
  const at = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', maxAffinityDelta: -5 } }, 'clara', world, 'afternoon', 'test_at');
  assert.equal(at, true, 'delta -5 <= maxAffinityDelta -5 → true');
});

test('requiresNpcPerception: tension delta gates work', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, 0, 10);
  const minOk = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', minTensionDelta: 5 } }, 'clara', world, 'afternoon', 'test_min_tension');
  assert.equal(minOk, true, 'tensionDelta 10 >= minTensionDelta 5 → true');
  const minFail = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', minTensionDelta: 11 } }, 'clara', world, 'afternoon', 'test_min_tension_fail');
  assert.equal(minFail, false, 'tensionDelta 10 < minTensionDelta 11 → false');
  const maxOk = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', maxTensionDelta: 10 } }, 'clara', world, 'afternoon', 'test_max_tension');
  assert.equal(maxOk, true, 'tensionDelta 10 <= maxTensionDelta 10 → true');
  const maxFail = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', maxTensionDelta: 9 } }, 'clara', world, 'afternoon', 'test_max_tension_fail');
  assert.equal(maxFail, false, 'tensionDelta 10 > maxTensionDelta 9 → false');
});

test('requiresNpcPerception: hasTag gate works', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -3, 4, 'friction_encounter');
  const withTag = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', hasTag: 'friction_encounter' } }, 'clara', world, 'afternoon', 'test_has_tag');
  assert.equal(withTag, true, 'tag present → true');
  const withoutTag = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', hasTag: 'warm_regard' } }, 'clara', world, 'afternoon', 'test_no_tag');
  assert.equal(withoutTag, false, 'tag absent → false');
});

test('requiresNpcPerception: hasAnyTag gate works', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -3, 4, 'friction_encounter');
  const anyMatch = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', hasAnyTag: ['warm_regard', 'friction_encounter'] } }, 'clara', world, 'afternoon', 'test_any_tag');
  assert.equal(anyMatch, true, 'one tag matches → true');
  const noneMatch = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', hasAnyTag: ['warm_regard', 'trusted_ally'] } }, 'clara', world, 'afternoon', 'test_no_any_tag');
  assert.equal(noneMatch, false, 'no tags match → false');
});

test('requiresNpcPerception: omniscience-safe (speaker references only OWN perception)', () => {
  const world = createFreshWorldState();
  // Clara perceives Arthur negatively, but Arthur has NO perception of Clara
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -10, 5, 'friction_encounter');
  // Clara's condition on her perception of Arthur → true (delta -10 <= maxAffinityDelta -5)
  const claraSees = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'arthur', maxAffinityDelta: -5 } }, 'clara', world, 'afternoon', 'test_clara_sees');
  assert.equal(claraSees, true, 'Clara can reference her own perception of Arthur');
  // Arthur's condition on his perception of Clara → false (no overlay)
  const arthurSees = evaluateDialogueCondition({ requiresNpcPerception: { targetId: 'clara', maxAffinityDelta: -5 } }, 'arthur', world, 'afternoon', 'test_arthur_sees');
  assert.equal(arthurSees, false, 'Arthur cannot reference a perception he does not hold');
});

test('requiresNpcPerception: combined gates (affinity + tag)', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, -10, 5, 'friction_encounter');
  // Both gates met
  const both = evaluateDialogueCondition({
    requiresNpcPerception: {
      targetId: 'arthur',
      maxAffinityDelta: -5,
      hasTag: 'friction_encounter',
    },
  }, 'clara', world, 'afternoon', 'test_both');
  assert.equal(both, true, 'both gates met → true');
  // Only affinity met, tag missing
  const tagMissing = evaluateDialogueCondition({
    requiresNpcPerception: {
      targetId: 'arthur',
      maxAffinityDelta: -5,
      hasTag: 'warm_regard',
    },
  }, 'clara', world, 'afternoon', 'test_tag_missing');
  assert.equal(tagMissing, false, 'tag missing → false even if affinity met');
});

// ── Pilot topic eligibility ───────────────────────────────────────────────────

test('perception echo: clara warming topic fires when Clara perceives Arthur positively', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'clara', 'arthur', 1, 8, 0);
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_perception_clara_warming_toward_arthur')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Clara with +8 affinity toward Arthur → eligible');
});

test('perception echo: clara warming topic does NOT fire without positive perception', () => {
  const world = createFreshWorldState();
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_perception_clara_warming_toward_arthur')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'clara', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'No perception overlay → not eligible');
});

test('perception echo: toby guarded topic fires when Toby perceives Sora negatively', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'toby', 'sora', 1, -5, 3);
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_perception_toby_guarded_toward_sora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'toby', world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'Toby with -5 affinity toward Sora → eligible');
});

test('perception echo: toby guarded topic does NOT fire when perception is positive', () => {
  const world = createFreshWorldState();
  adjustNpcPerceptionInPlace(world, 'toby', 'sora', 1, 5, 0);
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_perception_toby_guarded_toward_sora')!;
  const eligible = evaluateDialogueCondition(topic.condition!, 'toby', world, 'afternoon', topic.id);
  assert.equal(eligible, false, 'Toby with +5 affinity toward Sora → not eligible');
});

// ── Priority interaction regression (adversarial review M-2) ──────────────────

test('perception friction echo has strictly lower base score than the participant friction echo', () => {
  // When a friction participant is eligible for BOTH topics, the participant echo
  // (event_reaction band 68 + priority 8 = 76) must dominate the perception echo
  // (emotion_reaction band 54 + priority 10 = 64) by 12 points. This ensures the
  // perception echo is a FALLBACK that only surfaces after the participant echo's
  // unmentionedOnly gate has retired all firsthand friction memories today.
  const participant = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_encounter_friction_participant')!;
  const perception = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_perception_friction_echo')!;
  assert.ok(participant, 'participant friction echo exists');
  assert.ok(perception, 'perception friction echo exists');
  // Category base priorities (dialogueEngine.ts CATEGORY_PRIORITY)
  const CATEGORY_PRIORITY: Record<string, number> = {
    quest_milestone: 100, invitation: 86, conflict_reconciliation: 84,
    personal_story: 76, event_reaction: 68, relationship_tier: 60,
    emotion_reaction: 54, npc_gossip: 48, weather_season: 42, daily_slice: 34,
  };
  const participantScore = (CATEGORY_PRIORITY[participant.category] ?? 0) + (participant.priority ?? 0);
  const perceptionScore = (CATEGORY_PRIORITY[perception.category] ?? 0) + (perception.priority ?? 0);
  assert.ok(
    participantScore > perceptionScore,
    `participant (${participantScore}) must outrank perception (${perceptionScore})`,
  );
});
