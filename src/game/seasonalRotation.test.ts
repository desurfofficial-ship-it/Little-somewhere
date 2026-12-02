/**
 * Seasonal Rotation System (C-04) — tests.
 *
 * Verifies that seasons meaningfully affect gameplay:
 * - Fishing: seasonal featured fish get bonus odds
 * - Bakery: seasonal bakes exist for all 4 seasons
 * - Garden: in-season crops get bonus yield
 * - Foraging: seasonal forage items exist
 * - Festival: festival detection, attendance, trust bump, memory
 * - Journal: seasonal info derivation
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { interactWithProp } from './actions';
import {
  SEASONAL_FEATURED_FISH,
  SEASONAL_FISH_BONUS,
  getSeasonalFeaturedFish,
  SEASONAL_BAKES,
  getSeasonalBake,
  SEASONAL_BONUS_CROPS,
  isCropInSeason,
  SEASONAL_FORAGE,
  getSeasonalForage,
  SEASONAL_FESTIVALS,
  getSeasonalFestival,
  hasAttendedFestival,
  getTodayFestival,
  SEASONAL_GREETINGS,
  getSeasonalGreeting,
  deriveSeasonalJournalInfo,
} from './seasonalRotation';
import { attendFestivalAction } from './actions';
import type { SeasonType } from './types';

const SEASONS: readonly SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];

test('C-04: every season has a featured fish', () => {
  for (const season of SEASONS) {
    const fish = getSeasonalFeaturedFish(season);
    assert.ok(fish, `${season} must have a featured fish`);
    assert.equal(fish, SEASONAL_FEATURED_FISH[season]);
  }
});

test('C-04: seasonal fish bonus is between 0 and 1', () => {
  assert.ok(SEASONAL_FISH_BONUS > 0 && SEASONAL_FISH_BONUS < 1, 'bonus must be a valid probability');
});

test('C-04: every season has a seasonal bake', () => {
  assert.equal(SEASONAL_BAKES.length, 4, '4 seasonal bakes (one per season)');
  for (const season of SEASONS) {
    const bake = getSeasonalBake(season);
    assert.ok(bake, `${season} must have a seasonal bake`);
    assert.equal(bake!.season, season);
    assert.ok(bake!.label.length > 0, `${season} bake must have a label`);
    assert.ok(bake!.blurb.length > 0, `${season} bake must have a blurb`);
  }
});

test('C-04: seasonal bake labels have zero hyphens (cozy-character-dialogue skill)', () => {
  for (const bake of SEASONAL_BAKES) {
    assert.ok(!bake.label.includes('-'), `${bake.id} label must not contain hyphens`);
    assert.ok(!bake.label.includes('—'), `${bake.id} label must not contain em dashes`);
  }
});

test('C-04: seasonal bonus crops are correct per season', () => {
  // Spring: chamomile + lavender
  assert.ok(isCropInSeason('chamomile', 'spring'));
  assert.ok(isCropInSeason('lavender', 'spring'));
  assert.ok(!isCropInSeason('sage', 'spring'));
  // Summer: marigold + sage
  assert.ok(isCropInSeason('marigold', 'summer'));
  assert.ok(isCropInSeason('sage', 'summer'));
  // Autumn: thyme + foxglove
  assert.ok(isCropInSeason('thyme', 'autumn'));
  assert.ok(isCropInSeason('foxglove', 'autumn'));
  // Winter: nothing
  assert.ok(!isCropInSeason('chamomile', 'winter'));
  assert.ok(!isCropInSeason('sage', 'winter'));
  assert.equal(SEASONAL_BONUS_CROPS.winter.length, 0);
});

test('C-04: every season except winter has a forage item', () => {
  for (const season of SEASONS) {
    const forage = getSeasonalForage(season);
    if (season === 'winter') {
      assert.equal(forage, null, 'winter has no forage item');
    } else {
      assert.ok(forage, `${season} must have a forage item`);
    }
  }
});

test('C-04: every season has a festival', () => {
  assert.equal(SEASONAL_FESTIVALS.length, 4, '4 seasonal festivals');
  for (const season of SEASONS) {
    const fest = getSeasonalFestival(season);
    assert.ok(fest, `${season} must have a festival`);
    assert.equal(fest!.season, season);
    assert.ok(fest!.name.length > 0);
    assert.ok(fest!.description.length > 0);
    assert.ok(fest!.flagKey.length > 0);
    assert.ok(fest!.memoryTitle.length > 0);
    assert.ok(fest!.memorySummary.length > 0);
  }
});

test('C-04: festival descriptions have zero hyphens (cozy-character-dialogue skill)', () => {
  for (const fest of SEASONAL_FESTIVALS) {
    assert.ok(!fest.description.includes('-'), `${fest.id} description must not contain hyphens`);
    assert.ok(!fest.description.includes('—'), `${fest.id} description must not contain em dashes`);
    assert.ok(!fest.memorySummary.includes('-'), `${fest.id} memory must not contain hyphens`);
  }
});

test('C-04: festival detection on day 1 of each season', () => {
  // Day 1 = spring, Day 11 = summer, Day 21 = autumn, Day 31 = winter
  assert.ok(getTodayFestival(1), 'day 1 is a festival day (spring)');
  assert.ok(getTodayFestival(11), 'day 11 is a festival day (summer)');
  assert.ok(getTodayFestival(21), 'day 21 is a festival day (autumn)');
  assert.ok(getTodayFestival(31), 'day 31 is a festival day (winter)');
  // Day 2 is NOT a festival day
  assert.equal(getTodayFestival(2), null, 'day 2 is not a festival day');
  assert.equal(getTodayFestival(10), null, 'day 10 is not a festival day');
  assert.equal(getTodayFestival(15), null, 'day 15 is not a festival day');
});

test('C-04: festival attendance awards memory, trust, and sideFlag', () => {
  // Day 1 = spring festival
  let world = createFreshWorldState();
  world.day = 1;
  // Meet at least one resident so the trust bump is testable
  world.residents.clara.met = true;
  world.residents.clara.trust = 2;
  const claraTrustBefore = world.residents.clara.trust;

  const result = attendFestivalAction(world);
  assert.equal(result.ok, true, 'festival attendance succeeds on day 1');
  assert.ok(result.memoryUnlockedTitle, 'memory title is awarded');
  assert.ok(result.nextWorld.sideFlags?.festivalSpringBlossom, 'festival flag is set');

  // Memory was added
  const festMem = result.nextWorld.memories.find((m) => m.id === 'mem_festival_spring_blossom_festival');
  assert.ok(festMem, 'festival memory was added');

  // Trust bump
  assert.ok(
    result.nextWorld.residents.clara.trust > claraTrustBefore,
    'Clara trust increased from festival attendance',
  );
});

test('C-04: festival attendance fails on non-festival days', () => {
  let world = createFreshWorldState();
  world.day = 5; // Not day 1 of a season
  const result = attendFestivalAction(world);
  assert.equal(result.ok, false, 'festival attendance fails on non-festival day');
});

test('C-04: festival attendance is idempotent (cannot attend twice)', () => {
  let world = createFreshWorldState();
  world.day = 1; // Spring festival day
  const first = attendFestivalAction(world);
  assert.equal(first.ok, true);
  const second = attendFestivalAction(first.nextWorld);
  assert.equal(second.ok, false, 'cannot attend the same festival twice');
});

test('C-04: every season has greeting lines with zero hyphens', () => {
  for (const season of SEASONS) {
    const lines = SEASONAL_GREETINGS[season];
    assert.ok(lines.length > 0, `${season} must have greeting lines`);
    for (const line of lines) {
      assert.ok(!line.includes('-'), `${season} greeting must not contain hyphens: "${line}"`);
      assert.ok(!line.includes('—'), `${season} greeting must not contain em dashes: "${line}"`);
    }
  }
});

test('C-04: getSeasonalGreeting is deterministic', () => {
  const g1 = getSeasonalGreeting('spring', 0);
  const g2 = getSeasonalGreeting('spring', 0);
  assert.equal(g1, g2, 'same seed produces same greeting');
  const g3 = getSeasonalGreeting('spring', 1);
  assert.notEqual(g1, g3, 'different seed produces different greeting (usually)');
});

test('C-04: deriveSeasonalJournalInfo returns complete info', () => {
  const world = createFreshWorldState();
  world.day = 1; // Spring festival day
  const info = deriveSeasonalJournalInfo(world.season, world.day, world.sideFlags ?? {});
  assert.equal(info.season, 'spring');
  assert.equal(info.featuredFish, 'silver_dace');
  assert.ok(info.seasonalBake, 'seasonal bake exists');
  assert.ok(info.bonusCrops.length > 0, 'bonus crops exist for spring');
  assert.ok(info.forageItem, 'forage item exists for spring');
  assert.ok(info.festival, 'festival exists');
  assert.equal(info.festivalAttended, false, 'festival not yet attended');
  assert.equal(info.isFestivalDay, true, 'day 1 is a festival day');
});

test('C-04: deriveSeasonalJournalInfo reflects festival attendance', () => {
  const world = createFreshWorldState();
  world.day = 1;
  world.sideFlags = { festivalSpringBlossom: true };
  const info = deriveSeasonalJournalInfo(world.season, world.day, world.sideFlags);
  assert.equal(info.festivalAttended, true, 'festival is marked as attended');
});


// ── Close-the-loop: C-04 §4 wiring — the journal's "Forage find" line is true ──

test('C-04 §4 wiring: the seasonal forage find joins the shoreline pool in its season', () => {
  // Spring day 1, minute 180 -> (day + floor(minute/60)) % 5 = (1 + 3) % 5 = 4,
  // the appended meadow_posy slot: a season-blind pool of 4 could never roll it.
  const springWorld = createFreshWorldState();
  springWorld.minuteOfDay = 180;
  const spring = interactWithProp(springWorld, 'pond_driftwood');
  assert.equal(spring.gainedItems?.[0]?.itemId, 'meadow_posy', 'spring comb can surface the seasonal forage find');

  // Winter (day 31) has no seasonal forage: the pool stays the 4 shoreline
  // treasures, so the roll stays on the fixed band ((31 + 3) % 4 = 2).
  const winterWorld = { ...createFreshWorldState(), day: 31, season: 'winter' as const, minuteOfDay: 180 };
  const winter = interactWithProp(winterWorld, 'pond_driftwood');
  assert.equal(winter.gainedItems?.length, 1);
  assert.equal(winter.gainedItems?.[0]?.itemId, 'pressed_fern');
  assert.notEqual(winter.gainedItems?.[0]?.itemId, 'meadow_posy');
});
