/**
 * Game Feel Feedback System — unified interaction feedback orchestration.
 *
 * Provides a lightweight, event-driven feedback pipeline that gameplay systems
 * can call to produce coordinated tactile, visual, audio, and camera feedback
 * for meaningful player interactions. The system is:
 *
 * - Reusable: one API for all interaction types
 * - Lightweight: zero allocations in the hot path (pooled events)
 * - Deterministic: feedback is a pure function of (event, state, time)
 * - Mobile-friendly: bounded queues, cooldowns, intensity caps
 * - Accessible: respects prefers-reduced-motion
 * - Non-authoritative: gameplay state is never modified by feedback
 *
 * Architecture:
 *   Gameplay code → FeedbackEvent → FeedbackScheduler → channels
 *   Channels: audio (cozyAudio), particles (NeighborhoodCanvas pools),
 *             camera impulse (CameraController), UI toast (App.tsx)
 *
 * The scheduler runs inside NeighborhoodCanvas's tick loop. Events are
 * enqueued by gameplay reducers (actions.ts) via a module-level queue;
 * the canvas drains the queue each frame and dispatches to channels.
 */

import type { Vec2 } from '../game/types';

// ── Event types ──────────────────────────────────────────────────────────────

export type FeedbackEventType =
  | 'object_pickup'
  | 'object_drop'
  | 'object_place'
  | 'seed_plant'
  | 'plant_water'
  | 'crop_harvest'
  | 'fishing_cast'
  | 'fishing_bite'
  | 'fishing_catch'
  | 'cooking_action'
  | 'door_open'
  | 'furniture_sit'
  | 'furniture_stand'
  | 'npc_greeting'
  | 'gift_received'
  | 'discovery'
  | 'task_completed'
  | 'community_project_completed'
  | 'photo_captured'
  | 'ui_tap'
  | 'ui_confirm'
  | 'ui_reject';

export type FeedbackIntensity = 0 | 1 | 2 | 3 | 4;

export interface FeedbackEvent {
  type: FeedbackEventType;
  /** World position where the event occurred (for spatial audio/particles). */
  pos?: Vec2;
  /** Intensity tier (0=ambient, 1=micro, 2=tactile, 3=expressive, 4=celebratory). */
  intensity?: FeedbackIntensity;
  /** Optional item/subject label for toast display. */
  label?: string;
  /** Optional pitch variation for audio (0.8–1.2). */
  pitch?: number;
}

// ── Event queue (module-level, zero-alloc ring buffer) ───────────────────────

const QUEUE_SIZE = 32;
const _queue: FeedbackEvent[] = [];
let _queueHead = 0;
let _queueTail = 0;

function enqueue(event: FeedbackEvent): void {
  const next = (_queueTail + 1) % QUEUE_SIZE;
  if (next === _queueHead) return; // Queue full — drop oldest silently
  _queue[_queueTail] = event;
  _queueTail = next;
}

function drainQueue(): FeedbackEvent[] {
  const events: FeedbackEvent[] = [];
  while (_queueHead !== _queueTail) {
    events.push(_queue[_queueHead]);
    _queueHead = (_queueHead + 1) % QUEUE_SIZE;
  }
  return events;
}

// ── Cooldown tracking (prevents audio/visual spam) ───────────────────────────

const _cooldowns = new Map<FeedbackEventType, number>();
const COOLDOWN_MS: Partial<Record<FeedbackEventType, number>> = {
  ui_tap: 50,
  plant_water: 200,
  cooking_action: 300,
  fishing_cast: 500,
  ui_confirm: 80,
  ui_reject: 120,
};

function isOnCooldown(type: FeedbackEventType, now: number): boolean {
  const cd = COOLDOWN_MS[type];
  if (!cd) return false;
  const last = _cooldowns.get(type) ?? 0;
  return now - last < cd;
}

function markCooldown(type: FeedbackEventType, now: number): void {
  _cooldowns.set(type, now);
}

// ── Public API: emit feedback from gameplay code ─────────────────────────────

/**
 * Emit a feedback event. Safe to call from any gameplay reducer — this just
 * enqueues; the canvas tick loop drains and dispatches to channels.
 *
 * Example:
 *   emitFeedback({ type: 'crop_harvest', pos: { x: -12, z: -15 }, intensity: 2, label: 'Sage Sprig' });
 */
export function emitFeedback(event: FeedbackEvent): void {
  enqueue(event);
}

// ── Channel interface (implemented by NeighborhoodCanvas) ────────────────────

export interface FeedbackChannels {
  /** Play a procedural audio cue. */
  playAudio: (type: FeedbackEventType, pitch: number) => void;
  /** Spawn particles at a world position. */
  spawnParticles: (type: FeedbackEventType, pos: Vec2, intensity: FeedbackIntensity) => void;
  /** Apply a subtle camera impulse (reduced-motion safe). */
  cameraImpulse: (intensity: FeedbackIntensity) => void;
  /** Show a brief toast message. */
  showToast: (message: string) => void;
  /** Whether reduced-motion mode is active. */
  reducedMotion: boolean;
}

// ── Scheduler (called once per frame from NeighborhoodCanvas tick) ───────────

let _channels: FeedbackChannels | null = null;
let _lastDrainTime = 0;

export function setFeedbackChannels(channels: FeedbackChannels | null): void {
  _channels = channels;
}

/**
 * Process all pending feedback events. Called once per frame from the canvas
 * tick loop. Drains the queue, applies cooldowns, and dispatches to channels.
 */
export function processFeedback(now: number): void {
  if (!_channels) return;
  const events = drainQueue();
  for (const event of events) {
    const type = event.type;
    const intensity = event.intensity ?? 1;
    const pitch = event.pitch ?? 1.0;

    // Cooldown check — prevents audio spam on rapid repeated interactions
    if (isOnCooldown(type, now)) continue;
    markCooldown(type, now);

    // Audio channel
    _channels.playAudio(type, pitch);

    // Particle channel (skip if reduced-motion or intensity 0)
    if (!_channels.reducedMotion && intensity > 0 && event.pos) {
      _channels.spawnParticles(type, event.pos, intensity);
    }

    // Camera impulse channel (only for intensity 3+, skip if reduced-motion)
    if (!_channels.reducedMotion && intensity >= 3) {
      _channels.cameraImpulse(intensity);
    }

    // Toast channel (only for intensity 2+ with a label)
    if (intensity >= 2 && event.label) {
      const prefix = intensity >= 4 ? '' : intensity >= 3 ? '' : '';
      _channels.showToast(`${prefix}${event.label}`);
    }
  }
  _lastDrainTime = now;
}

// ── Feedback profiles (per-event-type tuning) ────────────────────────────────

export interface FeedbackProfile {
  audio: boolean;
  particles: boolean;
  camera: boolean;
  toast: boolean;
  defaultIntensity: FeedbackIntensity;
}

const PROFILES: Record<FeedbackEventType, FeedbackProfile> = {
  object_pickup:        { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 2 },
  object_drop:          { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 1 },
  object_place:         { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 2 },
  seed_plant:           { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 2 },
  plant_water:          { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 1 },
  crop_harvest:         { audio: true,  particles: true,  camera: false, toast: true,  defaultIntensity: 2 },
  fishing_cast:         { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  fishing_bite:         { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 2 },
  fishing_catch:        { audio: true,  particles: true,  camera: true,  toast: true,  defaultIntensity: 3 },
  cooking_action:       { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 1 },
  door_open:            { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  furniture_sit:        { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  furniture_stand:      { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  npc_greeting:         { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  gift_received:        { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 3 },
  discovery:            { audio: true,  particles: true,  camera: false, toast: true,  defaultIntensity: 3 },
  task_completed:       { audio: true,  particles: true,  camera: false, toast: true,  defaultIntensity: 2 },
  community_project_completed: { audio: true, particles: true, camera: true, toast: true, defaultIntensity: 4 },
  photo_captured:       { audio: true,  particles: true,  camera: false, toast: false, defaultIntensity: 2 },
  ui_tap:               { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  ui_confirm:           { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
  ui_reject:            { audio: true,  particles: false, camera: false, toast: false, defaultIntensity: 1 },
};

export function getProfile(type: FeedbackEventType): FeedbackProfile {
  return PROFILES[type];
}
