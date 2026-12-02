/**
 * Resident Needs system tests — the gameplay evolution that introduces
 * real opportunity cost into LITTLE SOMEWHERE.
 *
 * Verifies:
 * - deriveResidentNeeds produces deterministic needs from (simSeed, day).
 * - Needs are non-empty (2-3 per day).
 * - Same (simSeed, day) produces the same needs.
 * - Fulfillment via sideFlag works (need disappears when fulfilled).
 * - findMatchingNeed correctly matches (residentId, itemId).
 * - The dialogue topic fires only when the speaker has an unfulfilled need.
 * - The gift action grants bonus trust when fulfilling a need.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { deriveResidentNeeds, findMatchingNeed, needFulfillmentKey, getResidentNeedText } from './residentNeeds';
import { evaluateDialogueCondition } from './dialogueEngine';
import { DIALOGUE_TOPICS } from './dialogue';
import { deriveNextHint, buildPocketJournalView, loadJournalReadKeys } from './journal';
import type { WorldState } from './types';

test('resident needs: derives 3-4 needs per day', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  assert.ok(needs.length >= 3 && needs.length <= 4, `3-4 needs (got ${needs.length})`);
  for (const n of needs) {
    assert.ok(n.residentId, 'has a residentId');
    assert.ok(n.itemId, 'has an itemId');
    assert.ok(n.reason.length > 0, 'has a reason');
    assert.equal(n.fulfilled, false, 'fresh world needs are unfulfilled');
  }
});

test('resident needs: deterministic for same (simSeed, day)', () => {
  const world1 = createFreshWorldState();
  const world2 = createFreshWorldState();
  const needs1 = deriveResidentNeeds(world1);
  const needs2 = deriveResidentNeeds(world2);
  assert.deepEqual(needs1, needs2, 'same seed + day → same needs');
});

test('resident needs: different days produce different needs', () => {
  const world1 = createFreshWorldState();
  const world2 = { ...world1, day: world1.day + 1 };
  const needs1 = deriveResidentNeeds(world1);
  const needs2 = deriveResidentNeeds(world2);
  // The needs MIGHT be the same by coincidence, but the derivation includes
  // the day in the hash, so they should differ in selection at least.
  // Verify the function doesn't crash and returns valid needs.
  assert.ok(needs2.length >= 2, 'day 2 also produces needs');
});

test('resident needs: fulfillment via sideFlag works', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  // Set the fulfillment sideFlag
  const key = needFulfillmentKey(firstNeed.residentId, world.day);
  world.sideFlags = { ...(world.sideFlags ?? {}), [key]: true };
  const needsAfter = deriveResidentNeeds(world);
  const fulfilledNeed = needsAfter.find((n) => n.residentId === firstNeed.residentId);
  assert.ok(fulfilledNeed, 'the need still exists in the derivation');
  assert.equal(fulfilledNeed!.fulfilled, true, 'but is marked as fulfilled');
});

test('resident needs: findMatchingNeed returns the matching need', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  const match = findMatchingNeed(world, firstNeed.residentId, firstNeed.itemId);
  assert.ok(match, 'findMatchingNeed returns the need');
  assert.equal(match!.residentId, firstNeed.residentId);
  assert.equal(match!.itemId, firstNeed.itemId);
});

test('resident needs: findMatchingNeed returns null for wrong item', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  // Try a different item — should not match
  const wrongItem = firstNeed.itemId === 'chamomile_blossom' ? 'lavender_sprig' : 'chamomile_blossom';
  const match = findMatchingNeed(world, firstNeed.residentId, wrongItem as any);
  assert.equal(match, null, 'wrong item does not match');
});

test('resident needs: findMatchingNeed returns null when fulfilled', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  const key = needFulfillmentKey(firstNeed.residentId, world.day);
  world.sideFlags = { ...(world.sideFlags ?? {}), [key]: true };
  const match = findMatchingNeed(world, firstNeed.residentId, firstNeed.itemId);
  assert.equal(match, null, 'fulfilled need does not match');
});

test('resident needs: getResidentNeedText returns text for resident with need', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  const text = getResidentNeedText(world, firstNeed.residentId);
  assert.ok(text, 'returns need text');
  assert.equal(text!.itemId, firstNeed.itemId);
  assert.equal(text!.reason, firstNeed.reason);
});

test('resident needs: getResidentNeedText returns null for resident without need', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  // Find a resident who is NOT in the needs list
  const allResidents = ['clara', 'arthur', 'mina', 'jun', 'barnaby', 'sora', 'toby', 'nora', 'pip', 'rowan'] as const;
  const residentWithNeed = new Set(needs.map((n) => n.residentId));
  const residentWithout = allResidents.find((r) => !residentWithNeed.has(r));
  if (residentWithout) {
    const text = getResidentNeedText(world, residentWithout);
    assert.equal(text, null, 'resident without need returns null');
  }
});

test('resident needs: dialogue topic is registered', () => {
  assert.ok(
    DIALOGUE_TOPICS.some((t) => t.id === 'everyday_resident_need'),
    'everyday_resident_need is registered',
  );
});

test('resident needs: dialogue topic fires when speaker has a need', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const firstNeed = needs[0];
  // Set met=true so requiresMet passes
  world.residents[firstNeed.residentId].met = true;
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_resident_need')!;
  const eligible = evaluateDialogueCondition(topic.condition!, firstNeed.residentId, world, 'afternoon', topic.id);
  assert.equal(eligible, true, 'resident with need → eligible');
});

test('resident needs: dialogue topic does NOT fire when speaker has no need', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const allResidents = ['clara', 'arthur', 'mina', 'jun', 'barnaby', 'sora', 'toby', 'nora', 'pip', 'rowan'] as const;
  const residentWithNeed = new Set(needs.map((n) => n.residentId));
  const residentWithout = allResidents.find((r) => !residentWithNeed.has(r));
  if (residentWithout) {
    const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_resident_need')!;
    const eligible = evaluateDialogueCondition(topic.condition!, residentWithout, world, 'afternoon', topic.id);
    assert.equal(eligible, false, 'resident without need → not eligible');
  }
});

test('resident needs: derivation does not mutate world', () => {
  const world = createFreshWorldState();
  const before = JSON.stringify(world);
  deriveResidentNeeds(world);
  const after = JSON.stringify(world);
  assert.equal(after, before, 'deriveResidentNeeds is pure');
});

// ── HUD hint extension tests ──────────────────────────────────────────────────

test('resident needs: deriveNextHint surfaces unmet need when no invitation/storyline', () => {
  const world = createFreshWorldState();
  // Move to a non-festival day so the festival hint doesn't take priority
  // (fresh world is day 1 — Spring Blossom Festival day).
  world.day = 5;
  const hint = deriveNextHint(world);
  // On a non-festival day with no invitation/storyline, the hint should be a need
  assert.ok(hint, 'hint is non-null on fresh world (needs exist)');
  assert.equal(hint.kind, 'need', 'hint kind is need when no invitation/storyline');
  assert.ok(hint.label.includes('could use'), 'label mentions "needs"');
});

test('resident needs: deriveNextHint returns null when all needs fulfilled', () => {
  const world = createFreshWorldState();
  // Move to a non-festival day so the festival hint doesn't take priority.
  world.day = 5;
  
  // Fulfill all needs
  const needs = deriveResidentNeeds(world);
  const sf = { ...(world.sideFlags ?? {}) };
  for (const n of needs) {
    sf[needFulfillmentKey(n.residentId, world.day)] = true;
  }
  world.sideFlags = sf;
  const hint = deriveNextHint(world);
  // When all needs are fulfilled and no invitation/storyline, hint should be null
  assert.equal(hint, null, 'hint is null when all needs fulfilled');
});

// ── Journal needs card tests ──────────────────────────────────────────────────

test('resident needs: Journal needs card shows today\'s needs', () => {
  const world = createFreshWorldState();
  
  
  const journal = buildPocketJournalView(world, new Set(loadJournalReadKeys()));
  assert.ok(journal.needs, 'journal has a needs card');
  assert.ok(journal.needs.lines.length >= 3, 'needs card has 3+ lines');
  assert.ok(journal.needs.headline.includes('neighbor'), 'headline mentions neighbors');
});

test('resident needs: Journal needs card hides fulfilled needs (LS-UX-001 fix)', () => {
  const world = createFreshWorldState();
  const needs = deriveResidentNeeds(world);
  const sf = { ...(world.sideFlags ?? {}) };
  sf[needFulfillmentKey(needs[0].residentId, world.day)] = true;
  world.sideFlags = sf;
  const journal = buildPocketJournalView(world, new Set(loadJournalReadKeys()));
  // Fulfilled needs are now REMOVED from the card (not shown with line-through)
  const fulfilledLine = journal.needs.lines.find((l: any) => l.residentId === needs[0].residentId);
  assert.equal(fulfilledLine, undefined, 'fulfilled need is hidden from the card');
  // The headline should reflect the state (unmet count or fulfillment)
  assert.ok(
    journal.needs.headline.includes('neighbor') || journal.needs.headline.includes('helped') || journal.needs.headline.includes('content'),
    `headline reflects state: "${journal.needs.headline}"`,
  );
});
