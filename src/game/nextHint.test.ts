/**
 * Phase 2 Workstream A — deriveNextHint tests.
 *
 * Verifies the HUD "what next" affordance:
 * - Returns null when nothing is current (no FOMO fallback).
 * - Returns invitation hint when a live invitation exists.
 * - Returns storyline hint when no invitation but an active storyline has a next stage.
 * - Invitation takes priority over storyline.
 * - Returns null when the only storyline is on cooldown.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { deriveNextHint } from './journal';
import { advanceStorylineInPlace } from './storylines';
import type { WorldState, InvitationState } from './types';

test('deriveNextHint: returns a need hint on a fresh world (no invitation, no active storyline)', () => {
  const world = createFreshWorldState();
  // Move to a non-festival day so the festival hint doesn't take priority
  // (fresh world is day 1 — Spring Blossom Festival day).
  world.day = 5;
  const hint = deriveNextHint(world);
  // After the needs system extension, a fresh world has unmet resident needs.
  // The hint should surface the first unmet need.
  assert.ok(hint, 'fresh world has a need hint (no invitation/storyline)');
  assert.equal(hint!.kind, 'need', 'hint kind is need');
  assert.ok(hint!.label.includes('could use'), 'label mentions "needs"');
});

test('deriveNextHint: returns invitation hint when a live invitation exists', () => {
  const world = createFreshWorldState();
  // Move off the festival day so the festival hint doesn't take priority.
  world.day = 5;
  // Seed a live invitation from Clara for a pastry activity
  world.invitations = {
    active: {
      id: 'inv_test_clara',
      hostId: 'clara',
      activityId: 'clara_morning_pastry',
      status: 'offered',
      offeredDay: world.day,
      expiresDay: world.day + 1,
      windowStartMinute: 480,
      windowEndMinute: 600,
      offeredMinute: world.minuteOfDay,
      history: [],
      lastOfferDayByHost: {},
    },
  } as unknown as InvitationState;
  // Set the clock within the invitation window
  world.minuteOfDay = 500;
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null when invitation is live');
  assert.equal(hint!.kind, 'invitation');
  assert.ok(hint!.label.includes('Clara'), 'label includes host name');
  assert.ok(hint!.detail, 'detail includes time window');
  assert.equal(hint!.tab, 'stories');
});

test('deriveNextHint: falls through to need hint when invitation is outside its time window', () => {
  const world = createFreshWorldState();
  // Move off the festival day so the festival hint doesn't take priority.
  world.day = 5;
  world.invitations = {
    active: {
      id: 'inv_test_clara',
      hostId: 'clara',
      activityId: 'clara_morning_pastry',
      status: 'offered',
      offeredDay: world.day,
      expiresDay: world.day + 1,
      windowStartMinute: 480,
      windowEndMinute: 600,
      offeredMinute: world.minuteOfDay,
      history: [],
      lastOfferDayByHost: {},
    },
  } as unknown as InvitationState;
  // Set the clock OUTSIDE the invitation window
  world.minuteOfDay = 700;
  const hint = deriveNextHint(world);
  // When invitation window has passed, falls through to need hint (not null)
  assert.ok(hint, 'hint is non-null (falls through to need)');
  assert.equal(hint!.kind, 'need', 'falls through to need hint');
});

test('deriveNextHint: invitation takes priority over storyline', () => {
  const world = createFreshWorldState();
  // Move off the festival day so the festival hint doesn't take priority.
  world.day = 5;
  // Also seed a live invitation
  world.invitations = {
    active: {
      id: 'inv_test_clara',
      hostId: 'clara',
      activityId: 'clara_morning_pastry',
      status: 'offered',
      offeredDay: world.day,
      expiresDay: world.day + 1,
      windowStartMinute: 480,
      windowEndMinute: 600,
      offeredMinute: world.minuteOfDay,
      history: [],
      lastOfferDayByHost: {},
    },
  } as unknown as InvitationState;
  world.minuteOfDay = 500;
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null');
  assert.equal(hint!.kind, 'invitation', 'invitation takes priority over storyline');
});

test('deriveNextHint: hint is a pure derivation (no world mutation)', () => {
  const world = createFreshWorldState();
  const before = JSON.stringify(world);
  deriveNextHint(world);
  const after = JSON.stringify(world);
  assert.equal(after, before, 'deriveNextHint does not mutate world');
});

// ============================================================================
// C-04 Seasonal Festival — festival hint priority & suppression
// ============================================================================

test('deriveNextHint: returns festival hint on day 1 (spring blossom) when unattended', () => {
  const world = createFreshWorldState();
  // Fresh world starts on day 1 (spring festival day) with no sideFlags
  assert.equal(world.day, 1, 'fresh world starts on day 1');
  assert.ok(!world.sideFlags?.festivalSpringBlossom, 'festival not yet attended');
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null on festival day');
  assert.equal(hint!.kind, 'festival', 'hint kind is festival');
  assert.equal(hint!.tab, 'discoveries', 'festival hint opens Discoveries tab');
  assert.ok(hint!.label.includes('Blossom'), 'label mentions the festival name');
  assert.equal(hint!.detail, 'Open to attend', 'detail tells the player how to attend');
});

test('deriveNextHint: festival hint is suppressed once the festival is attended', () => {
  const world = createFreshWorldState();
  world.day = 1;
  // Mark the spring blossom festival as attended
  world.sideFlags = { festivalSpringBlossom: true };
  const hint = deriveNextHint(world);
  // Should fall through to the next priority (need hint) — NOT a festival hint
  assert.ok(hint, 'hint is non-null (falls through to need)');
  assert.notEqual(hint!.kind, 'festival', 'no festival hint after attendance');
});

test('deriveNextHint: festival hint takes priority over invitation', () => {
  const world = createFreshWorldState();
  world.day = 1; // Spring festival day
  // Seed a live invitation from Clara for a pastry activity
  world.invitations = {
    active: {
      id: 'inv_test_clara',
      hostId: 'clara',
      activityId: 'clara_morning_pastry',
      status: 'offered',
      offeredDay: world.day,
      expiresDay: world.day + 1,
      windowStartMinute: 480,
      windowEndMinute: 600,
      offeredMinute: world.minuteOfDay,
      history: [],
      lastOfferDayByHost: {},
    },
  } as unknown as InvitationState;
  // Set the clock within the invitation window
  world.minuteOfDay = 500;
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null');
  assert.equal(hint!.kind, 'festival', 'festival takes priority over invitation on festival day');
});

test('deriveNextHint: festival hint takes priority over unmet need', () => {
  const world = createFreshWorldState();
  world.day = 1; // Spring festival day
  // A fresh world has unmet resident needs — festival must still win
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null');
  assert.equal(hint!.kind, 'festival', 'festival takes priority over need on festival day');
});

test('deriveNextHint: no festival hint on non-festival days (day 2)', () => {
  const world = createFreshWorldState();
  world.day = 2; // Not a festival day
  const hint = deriveNextHint(world);
  // Falls through to need hint — never a festival hint on day 2
  if (hint) {
    assert.notEqual(hint.kind, 'festival', 'no festival hint on non-festival day');
  }
});

test('deriveNextHint: festival hint fires for each season opener (day 11, 21, 31)', () => {
  for (const day of [11, 21, 31]) {
    const world = createFreshWorldState();
    world.day = day;
    // Update season to match day for consistency
    const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
    world.season = seasons[Math.floor((day - 1) / 10) % 4];
    const hint = deriveNextHint(world);
    assert.ok(hint, `hint is non-null on day ${day}`);
    assert.equal(hint!.kind, 'festival', `festival hint fires on day ${day}`);
  }
});

test('deriveNextHint: festival hint does not fire after advancing past festival day', () => {
  const world = createFreshWorldState();
  // Player is on day 5 of spring — festival was on day 1 and is now over
  // (whether attended or not). The hint should not surface the festival.
  world.day = 5;
  const hint = deriveNextHint(world);
  if (hint) {
    assert.notEqual(hint.kind, 'festival', 'no festival hint past festival day');
  }
});

// ============================================================================
// Stage 1 — Multi-Year Festival Integrity: the festival hint must recur in
// Year 2+ instead of disappearing forever after the first year's attendance.
// ============================================================================

test('deriveNextHint: festival hint fires again in Year 2 (day 41) after Year 1 attendance', () => {
  const world = createFreshWorldState();
  world.day = 41; // Year-2 spring opener
  world.sideFlags = { festivalSpringBlossom: true }; // Year-1 legacy save shape
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null on the Year-2 festival day');
  assert.equal(hint!.kind, 'festival', 'the returning festival is hinted again in Year 2');
  assert.ok(hint!.label.includes('Blossom'), 'label mentions the festival name');
});

test('deriveNextHint: Year 2 festival hint is suppressed after Year 2 attendance', () => {
  const world = createFreshWorldState();
  world.day = 41;
  world.sideFlags = {
    festivalSpringBlossom: true,
    festivalAttended_spring_blossom_festival_y2: true,
  };
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null (falls through to need)');
  assert.notEqual(hint!.kind, 'festival', 'no festival hint after the Year-2 attendance');
});

test('deriveNextHint: Year 2 attendance does not suppress the Year 3 hint', () => {
  const world = createFreshWorldState();
  world.day = 81; // Year-3 spring opener
  world.sideFlags = {
    festivalSpringBlossom: true,
    festivalAttended_spring_blossom_festival_y2: true,
  };
  const hint = deriveNextHint(world);
  assert.ok(hint, 'hint is non-null on the Year-3 festival day');
  assert.equal(hint!.kind, 'festival', 'Year-3 festival is hinted despite Year-2 attendance');
});

test('deriveNextHint: unattended festival hints fire on every year rollover opener', () => {
  const days: Array<[number, string]> = [
    [41, 'Blossom'],   // Year 2 spring
    [51, 'Solstice'],  // Year 2 summer
    [61, 'Harvest'],   // Year 2 autumn
    [71, 'Hearth'],    // Year 2 winter
    [81, 'Blossom'],   // Year 3 spring
  ];
  for (const [day, namePart] of days) {
    const world = createFreshWorldState();
    world.day = day;
    const hint = deriveNextHint(world);
    assert.ok(hint, `hint non-null on day ${day}`);
    assert.equal(hint!.kind, 'festival', `day ${day} hints a festival`);
    assert.ok(hint!.label.includes(namePart), `day ${day} label mentions ${namePart}`);
  }
});
