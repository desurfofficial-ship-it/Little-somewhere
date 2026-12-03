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
import { createFreshWorldState, advanceToNextDay } from './storage';
import { hasJournalMemory, journalMemoryUnion } from './chronicle';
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
  hasAttendedFestivalInYear,
  getFestivalYear,
  festivalAttendanceKey,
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
  const festMem = journalMemoryUnion(result.nextWorld).find((m) => m.id === 'mem_festival_spring_blossom_festival');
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

// ============================================================================
// Stage 1 — Multi-Year Festival Integrity: year-scoped attendance records.
// A festival must recur every in-game year; each year's attendance is
// remembered separately; Year-1 saves stay compatible; no permanent lockout.
// ============================================================================

test('C-04 multi-year: player can attend the spring festival in Year 2 after attending Year 1', () => {
  let world = createFreshWorldState();
  world.day = 1;
  world.residents.clara.met = true;
  const first = attendFestivalAction(world);
  assert.equal(first.ok, true, 'Year 1 attendance succeeds');
  assert.ok(first.nextWorld.sideFlags?.festivalSpringBlossom, 'legacy Year-1 flag written');
  assert.ok(first.nextWorld.sideFlags?.festivalAttended_spring_blossom_festival_y1, 'year key written in Year 1');

  // Advance 40 days: day 41 is the Year-2 spring festival opener.
  world = first.nextWorld;
  world.day = 41;
  const second = attendFestivalAction(world);
  assert.equal(second.ok, true, 'Year 2 spring festival is attendable after Year 1 attendance');
  assert.ok(second.nextWorld.sideFlags?.festivalAttended_spring_blossom_festival_y2, 'Year-2 key written');
  assert.ok(
    second.nextWorld.sideFlags?.festivalSpringBlossom,
    'legacy Year-1 flag untouched',
  );
  const y2Mem = journalMemoryUnion(second.nextWorld).find((m) => m.id === 'mem_festival_spring_blossom_festival_y2');
  assert.ok(y2Mem, 'Year-2 memory awarded with year-scoped id');
  assert.equal(y2Mem?.day, 41, 'Year-2 memory stamped on day 41');
  assert.ok(
    hasJournalMemory(second.nextWorld, 'mem_festival_spring_blossom_festival'),
    'Year-1 memory preserved verbatim',
  );
});

test('C-04 multi-year: three consecutive years produce three distinct memories and three attendance keys', () => {
  let world = createFreshWorldState();
  const years = [1, 41, 81]; // Year 1, 2, 3 spring openers
  const seenMemIds: string[] = [];
  const seenKeys: string[] = [];
  for (const day of years) {
    world.day = day;
    const result = attendFestivalAction(world);
    assert.equal(result.ok, true, `attendance succeeds on day ${day}`);
    seenKeys.push(`festivalAttended_spring_blossom_festival_y${Math.floor((day - 1) / 40) + 1}`);
    seenMemIds.push(Math.floor((day - 1) / 40) + 1 === 1
      ? 'mem_festival_spring_blossom_festival'
      : `mem_festival_spring_blossom_festival_y${Math.floor((day - 1) / 40) + 1}`);
    world = result.nextWorld;
  }
  assert.equal(new Set(seenKeys).size, 3, 'three distinct attendance keys');
  assert.equal(new Set(seenMemIds).size, 3, 'three distinct memory ids');
  for (const key of seenKeys) {
    assert.ok(world.sideFlags?.[key], `key ${key} persisted`);
  }
  for (const id of seenMemIds) {
    assert.ok(hasJournalMemory(world, id), `memory ${id} persisted`);
  }
});

test('C-04 multi-year: same-day double attend stays blocked and bumps relations exactly once', () => {
  let world = createFreshWorldState();
  world.day = 41; // Year-2 spring festival
  world.residents.clara.met = true;
  const affinityBefore = world.playerRelations.clara.affinity;
  const trustBefore = world.residents.clara.trust;
  const first = attendFestivalAction(world);
  assert.equal(first.ok, true);
  const second = attendFestivalAction(first.nextWorld);
  assert.equal(second.ok, false, 'same-year double attend blocked');
  assert.equal(second.toast, 'You have already attended today.', 'existing toast preserved');
  assert.equal(
    journalMemoryUnion(second.nextWorld).filter((m) => m.id.startsWith('mem_festival_')).length,
    journalMemoryUnion(first.nextWorld).filter((m) => m.id.startsWith('mem_festival_')).length,
    'no duplicate festival memory',
  );
  assert.equal(second.nextWorld.residents.clara.trust, first.nextWorld.residents.clara.trust, 'trust bumped exactly once');
  assert.equal(
    second.nextWorld.playerRelations.clara.affinity,
    first.nextWorld.playerRelations.clara.affinity,
    'affinity bumped exactly once',
  );
  assert.equal(first.nextWorld.playerRelations.clara.affinity, Math.min(100, affinityBefore + 5), 'affinity +5 on attend');
  assert.ok(first.nextWorld.residents.clara.trust > trustBefore, 'trust bumped on attend');
});

test('C-04 multi-year: Year 1 attendance record is preserved under the year-scoped model (old-save shape)', () => {
  // Old-save shape: only the legacy permanent flag + the legacy memory row.
  let world = createFreshWorldState();
  world.day = 41; // Year 2 opener
  world.sideFlags = { festivalSpringBlossom: true };
  world.memories = [
    { id: 'mem_festival_spring_blossom_festival', day: 1, phase: 'morning', title: 'The Spring Blossom Festival', summary: 'Last year.' },
    ...world.memories,
  ];
  const result = attendFestivalAction(world);
  assert.equal(result.ok, true, 'legacy Year-1 save can still attend the Year-2 festival');
  assert.ok(
    hasJournalMemory(result.nextWorld, 'mem_festival_spring_blossom_festival'),
    'old Year-1 memory untouched',
  );
  assert.ok(hasJournalMemory(result.nextWorld, 'mem_festival_spring_blossom_festival_y2'), 'new Year-2 memory added');
});

test('C-04 multi-year: advanceToNextDay never prunes festival attendance flags', () => {
  let world = createFreshWorldState();
  world.day = 1;
  const first = attendFestivalAction(world);
  world = first.nextWorld;
  for (let i = 0; i < 40; i++) {
    world = advanceToNextDay(world);
  }
  assert.equal(world.day, 41, 'advanced to Year-2 spring opener');
  assert.ok(world.sideFlags?.festivalSpringBlossom, 'legacy flag survives 40 day advances');
  assert.ok(world.sideFlags?.festivalAttended_spring_blossom_festival_y1, 'year key survives 40 day advances');
});

test('C-04 multi-year: Year 1 attend writes the legacy flag alongside the year key', () => {
  const world = createFreshWorldState();
  world.day = 1;
  const result = attendFestivalAction(world);
  assert.equal(result.ok, true);
  assert.equal(result.nextWorld.sideFlags?.festivalSpringBlossom, true, 'legacy flag present');
  assert.equal(result.nextWorld.sideFlags?.festivalAttended_spring_blossom_festival_y1, true, 'year key present');
});

test('C-04: getTodayFestival year rollover and defensive clamps', () => {
  assert.ok(getTodayFestival(41), 'day 41 is the Year-2 spring festival');
  assert.equal(getTodayFestival(41)?.id, 'spring_blossom_festival');
  assert.equal(getTodayFestival(51)?.id, 'summer_solstice_gathering', 'day 51 Year-2 summer');
  assert.equal(getTodayFestival(61)?.id, 'autumn_harvest_fair', 'day 61 Year-2 autumn');
  assert.equal(getTodayFestival(71)?.id, 'winter_hearth_circle', 'day 71 Year-2 winter');
  assert.equal(getTodayFestival(81)?.id, 'spring_blossom_festival', 'day 81 Year-3 spring');
  assert.equal(getTodayFestival(0)?.id, 'spring_blossom_festival', 'day 0 clamps to day 1 (spring)');
  assert.equal(getTodayFestival(-5)?.id, 'spring_blossom_festival', 'negative day clamps to spring');
  assert.equal(getTodayFestival(NaN), null, 'NaN yields no festival');
  assert.equal(getTodayFestival(41.7)?.id, 'spring_blossom_festival', 'fractional day floors to the opener');
});

test('C-04 multi-year: year-scoped helpers agree with the legacy Year-1 read', () => {
  const legacyOnly = { festivalSpringBlossom: true };
  const yearKeyOnly = { festivalAttended_spring_blossom_festival_y1: true };
  const empty = {};
  const yearTwo = { festivalAttended_spring_blossom_festival_y2: true };
  assert.equal(hasAttendedFestivalInYear(legacyOnly, 'spring_blossom_festival', 1), true, 'legacy flag satisfies Year 1');
  assert.equal(hasAttendedFestivalInYear(yearKeyOnly, 'spring_blossom_festival', 1), true, 'y1 key satisfies Year 1');
  assert.equal(hasAttendedFestivalInYear(empty, 'spring_blossom_festival', 1), false);
  assert.equal(hasAttendedFestivalInYear(yearTwo, 'spring_blossom_festival', 2), true, 'y2 key satisfies Year 2');
  assert.equal(hasAttendedFestivalInYear(yearTwo, 'spring_blossom_festival', 3), false, 'y2 key does NOT satisfy Year 3');
  assert.equal(hasAttendedFestivalInYear(legacyOnly, 'spring_blossom_festival', 2), false, 'legacy flag does NOT lock Year 2');
  assert.equal(hasAttendedFestivalInYear(empty, 'unknown_festival', 1), false, 'unknown festival id is safe');
  assert.equal(getFestivalYear(1), 1);
  assert.equal(getFestivalYear(40), 1, 'day 40 is still Year 1');
  assert.equal(getFestivalYear(41), 2, 'day 41 is Year 2');
  assert.equal(getFestivalYear(81), 3, 'day 81 is Year 3');
  assert.equal(festivalAttendanceKey('x', 2), 'festivalAttended_x_y2');
});

test('C-04 multi-year: journal projection reports year-aware attendance', () => {
  // Year-1 legacy save: spring festival attended in Year 1 only.
  const legacySave = { festivalSpringBlossom: true };
  const y1Info = deriveSeasonalJournalInfo('spring', 1, legacySave);
  assert.equal(y1Info.festivalAttended, true, 'Year 1 day 1 reports attended (legacy read)');
  const y2Info = deriveSeasonalJournalInfo('spring', 41, legacySave);
  assert.equal(y2Info.festivalAttended, false, 'Year 2 day 41 reports unattended: festival returns');
  const y2After = deriveSeasonalJournalInfo('spring', 41, {
    ...legacySave,
    festivalAttended_spring_blossom_festival_y2: true,
  });
  assert.equal(y2After.festivalAttended, true, 'Year 2 reports attended after Year-2 attendance');
});
