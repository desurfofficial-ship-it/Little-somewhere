/**
 * Feedback system tests — verifies event queue, cooldowns, and channel dispatch.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  emitFeedback,
  processFeedback,
  setFeedbackChannels,
  getProfile,
  type FeedbackChannels,
  type FeedbackEventType,
} from './feedback';

function makeMockChannels(): FeedbackChannels & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    playAudio: (type: FeedbackEventType, pitch: number) => calls.push(`audio:${type}:${pitch}`),
    spawnParticles: (type: FeedbackEventType, pos: { x: number; z: number }, intensity: number) =>
      calls.push(`particles:${type}:${pos.x},${pos.z}:${intensity}`),
    cameraImpulse: (intensity: number) => calls.push(`camera:${intensity}`),
    showToast: (msg: string) => calls.push(`toast:${msg}`),
    reducedMotion: false,
  };
}

test('feedback: event is enqueued and dispatched to channels', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  emitFeedback({ type: 'crop_harvest', pos: { x: 1, z: 2 }, intensity: 2, label: 'Sage Sprig' });
  processFeedback(1000);
  assert.ok(ch.calls.some((c) => c.startsWith('audio:crop_harvest')), 'audio dispatched');
  assert.ok(ch.calls.some((c) => c.startsWith('particles:crop_harvest')), 'particles dispatched');
  assert.ok(ch.calls.some((c) => c.startsWith('toast:')), 'toast dispatched');
});

test('feedback: cooldown prevents spam', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  emitFeedback({ type: 'ui_tap' });
  processFeedback(1000);
  const firstCallCount = ch.calls.length;
  // Emit again immediately — should be on cooldown (50ms)
  emitFeedback({ type: 'ui_tap' });
  processFeedback(1010);
  assert.equal(ch.calls.length, firstCallCount, 'second ui_tap suppressed by cooldown');
  // After cooldown expires
  emitFeedback({ type: 'ui_tap' });
  processFeedback(1060);
  assert.ok(ch.calls.length > firstCallCount, 'third ui_tap fires after cooldown');
});

test('feedback: reduced-motion skips particles and camera', () => {
  const ch = makeMockChannels();
  ch.reducedMotion = true;
  setFeedbackChannels(ch);
  emitFeedback({ type: 'fishing_catch', pos: { x: 0, z: 0 }, intensity: 3 });
  processFeedback(1000);
  assert.ok(ch.calls.some((c) => c.startsWith('audio:')), 'audio still plays');
  assert.ok(!ch.calls.some((c) => c.startsWith('particles:')), 'particles skipped under reduced motion');
  assert.ok(!ch.calls.some((c) => c.startsWith('camera:')), 'camera impulse skipped under reduced motion');
});

test('feedback: camera impulse only for intensity 3+', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  emitFeedback({ type: 'crop_harvest', pos: { x: 0, z: 0 }, intensity: 2 });
  processFeedback(1000);
  assert.ok(!ch.calls.some((c) => c.startsWith('camera:')), 'no camera impulse at intensity 2');
  emitFeedback({ type: 'fishing_catch', pos: { x: 0, z: 0 }, intensity: 3 });
  processFeedback(2000);
  assert.ok(ch.calls.some((c) => c.startsWith('camera:')), 'camera impulse at intensity 3');
});

test('feedback: toast only for intensity 2+ with label', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  emitFeedback({ type: 'ui_tap', intensity: 1 });
  processFeedback(1000);
  assert.ok(!ch.calls.some((c) => c.startsWith('toast:')), 'no toast for intensity 1');
  emitFeedback({ type: 'crop_harvest', intensity: 2 });
  processFeedback(2000);
  assert.ok(!ch.calls.some((c) => c.startsWith('toast:')), 'no toast without label');
  emitFeedback({ type: 'discovery', intensity: 3, label: 'Hidden Nook' });
  processFeedback(3000);
  assert.ok(ch.calls.some((c) => c.includes('Hidden Nook')), 'toast shows label for intensity 3');
});

test('feedback: queue overflow drops silently', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  // Fill queue past capacity (32 slots)
  for (let i = 0; i < 50; i++) {
    emitFeedback({ type: 'ui_tap' });
  }
  // Should not crash
  processFeedback(100000);
  assert.ok(ch.calls.length > 0, 'some events processed despite overflow');
});

test('feedback: profiles exist for all event types', () => {
  const types: FeedbackEventType[] = [
    'object_pickup', 'object_drop', 'object_place', 'seed_plant', 'plant_water',
    'crop_harvest', 'fishing_cast', 'fishing_bite', 'fishing_catch', 'cooking_action',
    'door_open', 'furniture_sit', 'furniture_stand', 'npc_greeting', 'gift_received',
    'discovery', 'task_completed', 'community_project_completed', 'photo_captured',
    'ui_tap', 'ui_confirm', 'ui_reject',
  ];
  for (const t of types) {
    const p = getProfile(t);
    assert.ok(p, `profile exists for ${t}`);
    assert.ok(typeof p.defaultIntensity === 'number', `intensity defined for ${t}`);
  }
});

test('feedback: setFeedbackChannels(null) safely clears active channels on unmount', () => {
  const ch = makeMockChannels();
  setFeedbackChannels(ch);
  setFeedbackChannels(null);
  emitFeedback({ type: 'ui_confirm', intensity: 2, label: 'Cleared' });
  processFeedback(5000);
  assert.equal(ch.calls.length, 0, 'cleared channels receive no dispatches');
});

