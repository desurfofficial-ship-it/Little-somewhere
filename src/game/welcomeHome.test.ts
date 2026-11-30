/**
 * Welcome-Home Line — behavioral tests.
 *
 * Verifies the pure derive-only welcome-home line:
 *  - Returns undefined for fresh saves (no progress to welcome home to).
 *  - Returns a defined line for returning saves.
 *  - Never mutates WorldState (derive-only doctrine).
 *  - Content is grounded in real state (weather, season, phase).
 *  - Never uses wall-clock time (determinism pillar).
 *  - No FOMO / absence / guilt language.
 *  - Deterministic: same state → same line.
 *  - Save fingerprint unaffected (no writes).
 *
 * The module under test is `src/game/welcomeHome.ts`. The production pathway
 * is: `App.tsx` calls `deriveWelcomeHomeLine(initialLoaded)` at boot and passes
 * the result to `TitleOverlay` as `welcomeHomeLine`, which renders it under the
 * "Continue Day N" button for returning players.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { deriveWelcomeHomeLine } from './welcomeHome';
import type { WorldState } from './types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A returning save: day > 1 (enough to pass the hasProgress gate). */
function returningWorld(overrides: Partial<WorldState> = {}): WorldState {
  const world = createFreshWorldState();
  return { ...world, day: 5, ...overrides };
}

// ---------------------------------------------------------------------------
// T1: Fresh save returns undefined
// ---------------------------------------------------------------------------

test('WH-01: a fresh save (day 1, no progress) returns undefined', () => {
  const fresh = createFreshWorldState();
  assert.equal(
    deriveWelcomeHomeLine(fresh),
    undefined,
    'a fresh save with no progress should not get a welcome-home line',
  );
});

test('WH-02: a save with only day > 1 returns a defined line', () => {
  const world = returningWorld();
  assert.ok(
    deriveWelcomeHomeLine(world),
    'a returning save (day > 1) should get a welcome-home line',
  );
});

test('WH-03: a save with met residents but day 1 returns a defined line', () => {
  const world = createFreshWorldState();
  world.residents.clara.met = true;
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line, 'a save with a met resident should get a welcome-home line');
});

// ---------------------------------------------------------------------------
// T2: Derive-only — no WorldState mutation
// ---------------------------------------------------------------------------

test('WH-04: deriveWelcomeHomeLine never mutates WorldState (derive-only doctrine)', () => {
  const world = returningWorld();
  const before = JSON.stringify(world);
  // Call it — the function must not write anything.
  deriveWelcomeHomeLine(world);
  const after = JSON.stringify(world);
  assert.equal(after, before, 'deriveWelcomeHomeLine must not mutate WorldState');
});

// ---------------------------------------------------------------------------
// T3: Save fingerprint unaffected — the line doesn't change the save
// ---------------------------------------------------------------------------

test('WH-05: the save fingerprint is unaffected by calling deriveWelcomeHomeLine', () => {
  const world = returningWorld();
  const serializedBefore = serializeWorldState(world);
  deriveWelcomeHomeLine(world);
  const serializedAfter = serializeWorldState(world);
  assert.equal(
    serializedAfter,
    serializedBefore,
    'serializeWorldState must be byte-identical before and after calling deriveWelcomeHomeLine',
  );
});

test('WH-06: the save survives a serialize/deserialize round-trip unchanged after calling deriveWelcomeHomeLine', () => {
  const world = returningWorld();
  deriveWelcomeHomeLine(world);
  const serialized = serializeWorldState(world);
  const reloaded = deserializeWorldState(serialized).state;
  assert.equal(reloaded.day, world.day);
  assert.equal(reloaded.weather, world.weather);
  assert.equal(reloaded.season, world.season);
});

// ---------------------------------------------------------------------------
// T4: Content is grounded in real state
// ---------------------------------------------------------------------------

test('WH-07: the line reflects the current weather', () => {
  const world = returningWorld({ weather: 'light_rain' });
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line);
  assert.ok(line.includes('rain'), `line should mention rain, got: "${line}"`);
});

test('WH-08: the line reflects the current season', () => {
  const world = returningWorld({ season: 'winter' });
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line);
  assert.ok(
    line.toLowerCase().includes('winter'),
    `line should mention winter, got: "${line}"`,
  );
});

test('WH-09: the line reflects the time-of-day phase', () => {
  // Dusk: minuteOfDay in the dusk range (1080-1290)
  const world = returningWorld({ minuteOfDay: 1200 });
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line);
  assert.ok(
    line.toLowerCase().includes('dusk'),
    `line should mention dusk, got: "${line}"`,
  );
});

test('WH-10: different weather produces different lines', () => {
  const rainy = returningWorld({ weather: 'light_rain' });
  const sunny = returningWorld({ weather: 'sunlit' });
  const rainyLine = deriveWelcomeHomeLine(rainy);
  const sunnyLine = deriveWelcomeHomeLine(sunny);
  assert.ok(rainyLine && sunnyLine);
  assert.notEqual(rainyLine, sunnyLine, 'different weather should produce different lines');
});

// ---------------------------------------------------------------------------
// T5: No FOMO / absence / guilt language
// ---------------------------------------------------------------------------

test('WH-11: the line never contains absence/FOMO/guilt language', () => {
  // Test across all weather/season/phase combinations.
  const weathers = ['sunlit', 'breezy', 'misty_morning', 'light_rain'] as const;
  const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
  const phases = [
    { minute: 420, label: 'morning' },
    { minute: 720, label: 'afternoon' },
    { minute: 1080, label: 'golden' },
    { minute: 1200, label: 'dusk' },
  ];

  const bannedPhrases = [
    'missed',
    'away',
    'absent',
    'gone',
    'back',
    'return',
    'waiting',
    'should',
    'must',
    'need to',
    'before it',
    'too late',
    'streak',
    'daily',
    'reward',
    'catch up',
    'behind',
    'punish',
    'guilt',
    'come back',
    "haven't",
    'yet to',
    'unfinished',
    'don\'t forget',
  ];

  for (const weather of weathers) {
    for (const season of seasons) {
      for (const phase of phases) {
        const world = returningWorld({
          weather,
          season,
          minuteOfDay: phase.minute,
        });
        const line = deriveWelcomeHomeLine(world);
        if (!line) continue;
        const lower = line.toLowerCase();
        for (const banned of bannedPhrases) {
          assert.ok(
            !lower.includes(banned),
            `line for ${weather}/${season}/${phase.label} contains banned phrase "${banned}": "${line}"`,
          );
        }
      }
    }
  }
});

// ---------------------------------------------------------------------------
// T6: Determinism — same state produces the same line
// ---------------------------------------------------------------------------

test('WH-12: deriveWelcomeHomeLine is deterministic — same state produces the same line', () => {
  const world = returningWorld({ weather: 'breezy', season: 'autumn', minuteOfDay: 720 });
  const line1 = deriveWelcomeHomeLine(world);
  const line2 = deriveWelcomeHomeLine({ ...world });
  assert.equal(line1, line2, 'the same world state must produce the same line');
});

test('WH-13: deriveWelcomeHomeLine is idempotent — calling twice returns the same result', () => {
  const world = returningWorld();
  const line1 = deriveWelcomeHomeLine(world);
  const line2 = deriveWelcomeHomeLine(world);
  assert.equal(line1, line2);
});

// ---------------------------------------------------------------------------
// T7: Source-text regression lock — no wall-clock reads (determinism pillar)
// ---------------------------------------------------------------------------

test('WH-14: welcomeHome.ts source contains no Date.now / performance.now / new Date (determinism lock)', () => {
  // Precedent: FISH-17 (fishing.test.ts:307-312), PHOTO-13 (photography.test.ts:281).
  // The welcome-home module MUST NOT read wall-clock time — the line is
  // byte-identical whether the player was away 5 minutes or 5 months.
  const src = fs.readFileSync(
    path.resolve(import.meta.dirname, 'welcomeHome.ts'),
    'utf-8',
  );
  assert.ok(
    !src.includes('Date.now'),
    'welcomeHome.ts must not read Date.now() (determinism pillar, GDD §11.5)',
  );
  assert.ok(
    !src.includes('performance.now'),
    'welcomeHome.ts must not read performance.now() (determinism pillar)',
  );
  assert.ok(
    !src.includes('new Date'),
    'welcomeHome.ts must not construct new Date() (determinism pillar)',
  );
});

// ---------------------------------------------------------------------------
// T8: Edge cases
// ---------------------------------------------------------------------------

test('WH-15: a minimal-progress save (only bellRungCount > 0) returns a defined line', () => {
  const world = createFreshWorldState();
  world.bellRungCount = 1;
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line, 'a save with bellRungCount > 0 should get a welcome-home line');
});

test('WH-16: a save with only flags set (but day 1, no met residents) returns a defined line', () => {
  const world = createFreshWorldState();
  world.flags.heardBellMystery = true;
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line, 'a save with a flag set should get a welcome-home line');
});

test('WH-17: the line is a single string (not a list, not a digest)', () => {
  const world = returningWorld();
  const line = deriveWelcomeHomeLine(world);
  assert.ok(line);
  assert.equal(typeof line, 'string');
  // The line should be short — a whisper, not a digest.
  assert.ok(
    line.length < 200,
    `the welcome-home line should be short (< 200 chars), got ${line.length}: "${line}"`,
  );
});
