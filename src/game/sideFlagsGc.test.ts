// src/game/sideFlagsGc.test.ts
//
// Stage 2 / WS6 — day-keyed sideFlags garbage collection (red-first).
//
// Spec of record:
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §4.1 (normative grammar)
//   download/stage2-reconciliation/05-state-lifecycle-and-portability-design.md §1 (lifecycle decisions)
//
// Two families ONLY are eligible for pruning: `needDone_<residentId>_<day>` and
// `gardenShare_<residentId>_<day>`. The day suffix (segment after the LAST `_`)
// must parse as a canonical non-negative decimal integer. Boundary rule:
//   entryDay <  currentDay → eligible for pruning
//   entryDay === currentDay → preserve
//   entryDay >  currentDay → preserve
// There is no `day <= currentDay` pruning anywhere. Malformed keys are
// preserved untouched. `dailyLettersRead` is a dedicated top-level field (not a
// sideFlag at all) and is excluded from key-space GC by construction — pinned
// here anyway. `lrCompleted_*` and festival keys are permanently retained.
//
// The SAME helper serves the runtime GC (advanceToNextDay) and the one-time
// v14 migration prune — runtime ≡ migration semantics cannot drift.

import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceToNextDay, createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { pruneDayScopedSideFlags } from './migrations';
import { WorldState } from './types';

function sideFlag(key: string, value: boolean | number | string = true) {
  return [key, value] as const;
}

function worldWithSideFlags(entries: Array<readonly [string, boolean | number | string]>, day = 10): WorldState {
  const base = createFreshWorldState();
  const sideFlags: Record<string, boolean | number | string> = {};
  for (const [k, v] of entries) sideFlags[k] = v;
  return { ...base, day, sideFlags };
}

test('WS6 grammar: exactly the two eligible families are pruned; everything else is preserved', () => {
  const input = worldWithSideFlags([
    sideFlag('needDone_clara_3'),
    sideFlag('gardenShare_rowan_4'),
    // Unrelated families — all preserved by construction:
    sideFlag('festivalSpringBlossom'),
    sideFlag('festivalAttended_blossom_market_y2'),
    sideFlag('festivalAttended_sunset_moot_y12'),
    sideFlag('fishingCatchesCount', 7),
    sideFlag('photoCount', 3),
    sideFlag('recipeFirstCooked_herb_loaf'),
    sideFlag('ingredientDiscovered_wild_honey'),
    sideFlag('mail_stamp_first_postcard'),
    sideFlag('lrCompleted_share_featured_reading'),
    sideFlag('copperwheelVisited'),
    sideFlag('gardenTendedDay', 9),
    sideFlag('posyPickedDay', 8),
    sideFlag('photoLastDay', 7),
    sideFlag('communityLastDay', 6),
    sideFlag('mail_outbox_last_day_clara', 5),
    sideFlag('topic_greeting', 1),
  ]);
  const pruned = pruneDayScopedSideFlags(input.sideFlags, input.day);
  const keptKeys = Object.keys(pruned.record);
  assert.equal(keptKeys.includes('needDone_clara_3'), false, 'needDone_* earlier-day key pruned');
  assert.equal(keptKeys.includes('gardenShare_rowan_4'), false, 'gardenShare_* earlier-day key pruned');
  for (const mustStay of [
    'festivalSpringBlossom',
    'festivalAttended_blossom_market_y2',
    'festivalAttended_sunset_moot_y12',
    'fishingCatchesCount',
    'photoCount',
    'recipeFirstCooked_herb_loaf',
    'ingredientDiscovered_wild_honey',
    'mail_stamp_first_postcard',
    'lrCompleted_share_featured_reading',
    'copperwheelVisited',
    'gardenTendedDay',
    'posyPickedDay',
    'photoLastDay',
    'communityLastDay',
    'mail_outbox_last_day_clara',
    'topic_greeting',
  ]) {
    assert.equal(keptKeys.includes(mustStay), true, `unrelated key preserved: ${mustStay}`);
  }
});

test('WS6 boundary triplet: entryDay < currentDay pruned; === preserved; > preserved', () => {
  const input = worldWithSideFlags([
    sideFlag('needDone_clara_9'), // < day 10 → pruned
    sideFlag('needDone_arthur_10'), // === day 10 → preserved (current day)
    sideFlag('needDone_mina_11'), // > day 10 → preserved (future-dated)
    sideFlag('gardenShare_clara_9'), // < → pruned
    sideFlag('gardenShare_arthur_10'), // === → preserved
    sideFlag('gardenShare_mina_11'), // > → preserved
  ]);
  const pruned = pruneDayScopedSideFlags(input.sideFlags, 10);
  assert.equal(pruned.record['needDone_clara_9'], undefined);
  assert.equal(pruned.record['gardenShare_clara_9'], undefined);
  assert.equal(pruned.record['needDone_arthur_10'], true, 'current-day entry preserved');
  assert.equal(pruned.record['needDone_mina_11'], true, 'future-dated entry preserved');
  assert.equal(pruned.record['gardenShare_arthur_10'], true, 'current-day gardenShare preserved');
  assert.equal(pruned.record['gardenShare_mina_11'], true, 'future-dated gardenShare preserved');
  assert.deepEqual(pruned.prunedKeys.sort(), ['gardenShare_clara_9', 'needDone_clara_9']);
});

test('WS6 malformed suffixes are preserved untouched (never pruned, never rewritten)', () => {
  const malformed = [
    'needDone_clara_', // empty suffix
    'needDone_clara', // no suffix segment at all
    'needDone_clara_-3', // negative
    'needDone_clara_+3', // signed
    'needDone_clara_3.5', // decimal
    'needDone_clara_03', // leading zero (non-canonical)
    'needDone_clara_abc', // non-numeric
    'needDone_clara_3x', // trailing garbage
    'gardenShare_clara_', // empty suffix (garden family)
    'gardenShare_clara_y2', // y-prefixed (festival-year shaped)
  ];
  const entries = malformed.map((k) => sideFlag(k)) as Array<readonly [string, boolean | number | string]>;
  const input = worldWithSideFlags([...entries, sideFlag('needDone_clara_2')]);
  const pruned = pruneDayScopedSideFlags(input.sideFlags, 10);
  for (const key of malformed) {
    assert.equal(pruned.record[key], true, `malformed key preserved: ${key}`);
  }
  assert.equal(pruned.record['needDone_clara_2'], undefined, 'well-formed stale key still pruned');
  assert.deepEqual(pruned.prunedKeys, ['needDone_clara_2']);
});

test('WS6 resident ids never contain underscores — day is unambiguously the last segment', () => {
  // The 10-member ResidentId union (clara…rowan) has no underscore members, so
  // the suffix after the LAST underscore is always the day. A two-digit day and
  // a three-digit day both parse; the family prefix is matched exactly.
  const input = worldWithSideFlags([
    sideFlag('needDone_sora_99'),
    sideFlag('needDone_barnaby_123'),
    sideFlag('gardenShare_jun_1000'),
  ]);
  const pruned = pruneDayScopedSideFlags(input.sideFlags, 1001);
  assert.deepEqual(Object.keys(pruned.record), [], 'all well-formed stale keys pruned regardless of day width');
});

test('WS6 values under matching keys are removed regardless of type (writers set booleans today)', () => {
  const input = worldWithSideFlags([
    sideFlag('needDone_clara_3', true),
    sideFlag('needDone_arthur_2', 1),
    sideFlag('gardenShare_pip_1', 'x'),
  ]);
  const pruned = pruneDayScopedSideFlags(input.sideFlags, 10);
  assert.deepEqual(Object.keys(pruned.record), []);
});

test('WS6 purity: the helper never mutates its input record', () => {
  const input = worldWithSideFlags([sideFlag('needDone_clara_3'), sideFlag('fishingCatchesCount', 7)]);
  const before = { ...input.sideFlags };
  pruneDayScopedSideFlags(input.sideFlags, 10);
  assert.deepEqual(input.sideFlags, before, 'input record byte-identical after the call');
});

test('WS6 runtime: advanceToNextDay prunes strictly-older day keys and keeps current/future keys', () => {
  // Keys written "today" (day 10) go stale when the world rolls to day 11 —
  // readers construct their keys from the current world.day, so day-10 keys are
  // never read again after the roll.
  const world = worldWithSideFlags(
    [
      sideFlag('needDone_clara_9'),
      sideFlag('needDone_clara_10'),
      sideFlag('needDone_mina_11'),
      sideFlag('gardenShare_rowan_9'),
      sideFlag('gardenShare_rowan_10'),
      sideFlag('lrCompleted_share_featured_reading'),
    ],
    10,
  );
  const rolled = advanceToNextDay(world);
  assert.equal(rolled.day, 11);
  assert.equal(rolled.sideFlags['needDone_clara_9'], undefined, 'yesterday-1 key pruned');
  assert.equal(rolled.sideFlags['gardenShare_rowan_9'], undefined, 'gardenShare yesterday-1 pruned');
  assert.equal(rolled.sideFlags['needDone_clara_10'], undefined, 'just-ended day key pruned (entryDay < new day)');
  assert.equal(rolled.sideFlags['gardenShare_rowan_10'], undefined, 'gardenShare just-ended day pruned');
  assert.equal(rolled.sideFlags['needDone_mina_11'], true, 'future-dated key preserved');
  assert.equal(rolled.sideFlags['lrCompleted_share_featured_reading'], true, 'permanent marker never GC’d');
  // Purity: the input world's sideFlags are untouched (immutable-clone guarantee).
  assert.equal(world.sideFlags['needDone_clara_9'], true, 'input world not mutated by the roll');
});

// WS6 runtime ≡ migration behavioral pin (stale-key prune through a full
// save/load round trip on the same day) is wired when migrateV13ToV14 lands
// (migration sequence step 9) — the migration prune calls THIS same exported
// helper, so runtime ≡ migration cannot drift. See save-integrity.test.ts
// 'WS6 migration prune' at the v14 migration commit.

test('WS6 dailyLettersRead is structurally untouched by the GC (top-level field, not a sideFlag)', () => {
  const world = worldWithSideFlags([sideFlag('needDone_clara_4')], 10);
  const withLetters: WorldState = { ...world, dailyLettersRead: [1, 2, 3] };
  const rolled = advanceToNextDay(withLetters);
  assert.deepEqual(rolled.dailyLettersRead, [1, 2, 3], 'dailyLettersRead never touched by day-keyed GC');
  const roundTripped = deserializeWorldState(serializeWorldState(withLetters)).state;
  assert.deepEqual(roundTripped.dailyLettersRead, [1, 2, 3], 'dailyLettersRead untouched at migration time');
});

test('WS6 determinism: GC is RNG-free and idempotent (twin-safe)', () => {
  const input = worldWithSideFlags([sideFlag('needDone_clara_3'), sideFlag('gardenShare_arthur_5')]);
  const first = pruneDayScopedSideFlags(input.sideFlags, 10);
  const second = pruneDayScopedSideFlags(first.record, 10);
  assert.deepEqual(first.record, second.record, 'prune of a pruned record is a fixed point');
  assert.deepEqual(prunedKeysStable(input.sideFlags, 10), prunedKeysStable(input.sideFlags, 10));
});

function prunedKeysStable(record: Record<string, boolean | number | string>, day: number): string[] {
  return pruneDayScopedSideFlags(record, day).prunedKeys;
}
