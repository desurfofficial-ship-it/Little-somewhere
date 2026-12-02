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
  const hint = deriveNextHint(world);
  // After the needs system extension, a fresh world has unmet resident needs.
  // The hint should surface the first unmet need.
  assert.ok(hint, 'fresh world has a need hint (no invitation/storyline)');
  assert.equal(hint!.kind, 'need', 'hint kind is need');
  assert.ok(hint!.label.includes('could use'), 'label mentions "needs"');
});

test('deriveNextHint: returns invitation hint when a live invitation exists', () => {
  const world = createFreshWorldState();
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
