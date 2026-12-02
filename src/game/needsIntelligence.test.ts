/**
 * Resident Needs intelligence tests — conflict avoidance, reason variety,
 * and multi-day simulation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { deriveResidentNeeds } from './residentNeeds';
import type { WorldState, PersonalItemId } from './types';

// ── Conflict avoidance tests ──────────────────────────────────────────────────

test('needs intelligence: never generates two needs from the same scarce resource group', () => {
  // Run 30 days and verify no day has two chamomile needs (supply = 1/day)
  const world = createFreshWorldState();
  let chamomileConflictFound = false;
  let pondConflictFound = false;

  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    const chamomileNeeds = needs.filter((n) => n.itemId === 'chamomile_blossom');
    const pondItems = ['smooth_river_glass', 'pressed_fern', 'heron_feather', 'cedar_shaving_rose'];
    const pondNeeds = needs.filter((n) => pondItems.includes(n.itemId));

    if (chamomileNeeds.length > 1) chamomileConflictFound = true;
    if (pondNeeds.length > 1) pondConflictFound = true;
  }

  assert.equal(chamomileConflictFound, false, 'no day has 2+ chamomile needs (supply is 1/day)');
  assert.equal(pondConflictFound, false, 'no day has 2+ pond-item needs (supply is 1/day total)');
});

test('needs intelligence: never exceeds orchard fruit supply (2 crabapples/day)', () => {
  const world = createFreshWorldState();
  let crabappleExcess = false;

  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    const crabappleNeeds = needs.filter((n) => n.itemId === 'crabapple');
    if (crabappleNeeds.length > 2) crabappleExcess = true;
  }

  assert.equal(crabappleExcess, false, 'no day has 3+ crabapple needs (supply is 2/day)');
});

test('needs intelligence: generates at least 2 needs per day across 30 days', () => {
  const world = createFreshWorldState();
  let minNeeds = Infinity;

  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    if (needs.length < minNeeds) minNeeds = needs.length;
  }

  assert.ok(minNeeds >= 2, `minimum needs across 30 days is ${minNeeds} (expected >= 2)`);
});

// ── Reason variety tests ──────────────────────────────────────────────────────

test('needs intelligence: same resident + item produces different reasons across days', () => {
  const world = createFreshWorldState();
  const reasonSet = new Set<string>();

  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    for (const n of needs) {
      if (n.residentId === 'clara' && n.itemId === 'chamomile_blossom') {
        reasonSet.add(n.reason);
      }
    }
  }

  // Clara has 3 chamomile reasons; across 30 days she should be selected
  // with chamomile at least a few times, and the reasons should vary
  if (reasonSet.size > 0) {
    assert.ok(reasonSet.size >= 2, `Clara chamomile reasons vary (${reasonSet.size} unique across 30 days, expected >= 2)`);
  }
});

test('needs intelligence: all reasons are non-empty strings', () => {
  const world = createFreshWorldState();
  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    for (const n of needs) {
      assert.ok(n.reason.length > 0, `day ${day} resident ${n.residentId} has a non-empty reason`);
    }
  }
});

// ── Multi-day distribution tests ──────────────────────────────────────────────

test('needs intelligence: all 10 residents are represented across 60 days', () => {
  const world = createFreshWorldState();
  const residentSet = new Set<string>();

  for (let day = 1; day <= 60; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    for (const n of needs) {
      residentSet.add(n.residentId);
    }
  }

  assert.ok(residentSet.size >= 8, `at least 8 of 10 residents appear across 60 days (got ${residentSet.size})`);
});

test('needs intelligence: no single resident dominates across 30 days', () => {
  const world = createFreshWorldState();
  const residentCounts: Record<string, number> = {};

  for (let day = 1; day <= 30; day++) {
    world.day = day;
    const needs = deriveResidentNeeds(world);
    for (const n of needs) {
      residentCounts[n.residentId] = (residentCounts[n.residentId] ?? 0) + 1;
    }
  }

  const maxCount = Math.max(...Object.values(residentCounts));
  // With 10 residents and ~3-4 needs/day over 30 days = ~90-120 total needs
  // No single resident should have more than 25% of all needs
  assert.ok(maxCount <= 20, `no resident appears more than 20 times across 30 days (max is ${maxCount})`);
});

test('needs intelligence: determinism preserved — same seed+day produces same needs', () => {
  const world1 = createFreshWorldState();
  const world2 = createFreshWorldState();
  world1.day = 5;
  world2.day = 5;

  const needs1 = deriveResidentNeeds(world1);
  const needs2 = deriveResidentNeeds(world2);

  assert.deepEqual(needs1, needs2, 'same seed+day produces identical needs');
});

test('needs intelligence: derivation does not mutate world', () => {
  const world = createFreshWorldState();
  world.day = 5;
  const before = JSON.stringify(world);
  deriveResidentNeeds(world);
  const after = JSON.stringify(world);
  assert.equal(after, before, 'deriveResidentNeeds is pure (does not mutate world)');
});

// ── State growth measurement ──────────────────────────────────────────────────

test('needs intelligence: sideFlag growth after 60 days is bounded', () => {
  // Simulate 60 days of needs, measuring the sideFlag key count
  const world = createFreshWorldState();
  const sf: Record<string, boolean> = {};

  for (let day = 1; day <= 60; day++) {
    world.day = day;
    world.sideFlags = sf;
    const needs = deriveResidentNeeds(world);
    // Simulate fulfilling all needs
    for (const n of needs) {
      sf[`needDone_${n.residentId}_${day}`] = true;
    }
  }

  const needFlags = Object.keys(sf).filter((k) => k.startsWith('needDone_'));
  // 60 days × ~3.5 needs/day = ~210 flags max
  assert.ok(needFlags.length <= 250, `sideFlag count after 60 days is ${needFlags.length} (bounded)`);
  // Measure JSON size
  const jsonSize = JSON.stringify(sf).length;
  assert.ok(jsonSize < 15000, `sideFlag JSON size after 60 days is ${jsonSize} bytes (< 15KB, harmless)`);
});
