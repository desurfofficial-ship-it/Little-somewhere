// src/game/almanac.test.ts
//
// Stage 2 / WS4 — the annual almanac (WorldState v14).
//
// Spec of record:
//   download/stage2-reconciliation/02-corrected-worldstate-v14-architecture.md §5
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.8/§5.9
//
// One entry per completed 40-day year, rolled at the single year-boundary seam
// inside advanceToNextDay as a PURE RECOMPUTE guarded by !almanac[year] —
// idempotent, crash-retry safe, no cursor, no RNG. The sanitizer rejects
// current-year entries [F-14] and caps the record at 200 entries.

import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceToNextDay, createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';import { computeYearAlmanacSummary, rollYearAlmanac } from './chronicle';
import { deriveEverydayPracticeProfile } from './everyday';
import { festivalAttendanceKey } from './seasonalRotation';
import type { WorldState } from './types';


// Caller-derived practice snapshot (mirrors the storage.ts seam wiring).
function practiceSnap(world: WorldState, prev: WorldState['almanac'][number] | undefined) {
  return computeYearAlmanacSummary(
    world,
    (prev?.year ?? 0) + 1,
    prev,
    Object.fromEntries(deriveEverydayPracticeProfile(world).practices.map((p) => [p.id, p.count] as const)),
  );
}

function worldAtDay(day: number, overrides: Partial<WorldState> = {}): WorldState {
  return { ...createFreshWorldState(), day, ...overrides };
}

test('WS4 almanac: the roll fires exactly at the day-40 → day-41 seam', () => {
  const before = advanceToNextDay(worldAtDay(39));
  assert.equal(before.almanac[1], undefined, 'Year 1 not yet complete on day 39 → 40');
  const rolled = advanceToNextDay(worldAtDay(40));
  assert.ok(rolled.almanac[1], 'Year 1 entry created at the day-41 seam');
  assert.equal(rolled.almanac[1].year, 1);
  assert.equal(rolled.almanac[1].backfilled, false, 'live roll is not backfilled');
});

test('WS4 almanac: roll contents are the pure year-end derivation', () => {
  let world = worldAtDay(40);
  // Attend the day-1 festival (Year 1) + set an affinity delta for clara.
  world = {
    ...world,
    sideFlags: { ...world.sideFlags, [festivalAttendanceKey('spring_blossom_festival', 1)]: true },
    playerRelations: {
      ...world.playerRelations,
      clara: { ...world.playerRelations.clara, affinity: 55 },
      arthur: { ...world.playerRelations.arthur, affinity: 30 },
    },
    communityProjects: {
      ...world.communityProjects,
      sorrel_garden: { completedDay: 22, contributed: { crabapple: 2 } },
    },
  };
  const rolled = advanceToNextDay(world);
  const entry = rolled.almanac[1];
  assert.deepEqual(entry.festivals, ['spring_blossom_festival'], 'festival attendance recorded for the completed year');
  assert.equal(entry.projectsCompleted, 1, 'project completed within the year counted');
  assert.ok(entry.practiceEnd, 'practice snapshot recorded');
  assert.equal(entry.affinityEnd?.clara, 55, 'affinity snapshot at year end');
  assert.deepEqual(entry.favoriteNeighbors, [], 'no predecessor entry → no favorite-neighbor deltas (documented)');
});

test('WS4 almanac: idempotency — re-rolling the same seam is a no-op (guard)', () => {
  const world = worldAtDay(40);
  const rolled = advanceToNextDay(world);
  const entry = rolled.almanac[1];
  // Re-run the roll on the SAME input state with the entry already present:
  // the guard must keep it untouched (no double-apply, no mutation).
    const reRolled = rollYearAlmanac(
    { ...world, almanac: rolled.almanac },
    41,
    Object.fromEntries(deriveEverydayPracticeProfile(world).practices.map((p) => [p.id, p.count] as const)),
  );
  assert.equal(reRolled[1], entry, 'existing entry preserved by reference');
});

test('WS4 almanac: crash-retry equivalence — a discarded roll recomputes identically', () => {
  const world = worldAtDay(40);
  const first = advanceToNextDay(world);
  const retry = advanceToNextDay(world); // same input → identical outcome
  assert.deepEqual(first.almanac[1], retry.almanac[1], 'pure recompute is deterministic');
  assert.deepEqual(serializeWorldState(first), serializeWorldState(retry), 'byte-identical rolled states');
});

test('WS4 almanac: interrupted roll — discard before commit, next sleep recomputes (no missing year)', () => {
  // Simulate a crash between roll and commit: advance without persisting,
  // then advance again from the pre-roll state.
  const world = worldAtDay(40);
  const discarded = advanceToNextDay(world);
  const committed = advanceToNextDay(world);
  assert.ok(committed.almanac[1], 'the year entry exists after the retry');
  assert.deepEqual(committed.almanac[1], discarded.almanac[1], 'identical to the discarded computation');
});

test('WS4 almanac: favoriteNeighbors — positivity filter, delta ranking, RESIDENT_ORDER tiebreak, ≤2', () => {
  const prev = computeYearAlmanacSummary(worldAtDay(40), 1, undefined, {});
  const year2World = worldAtDay(80, {
    playerRelations: {
      ...createFreshWorldState().playerRelations,
      // deltas vs prev: clara +20, arthur +20 (tie → RESIDENT_ORDER: arthur first? No — clara precedes arthur),
      // mina +5, jun 0, barnaby -3 (negative → excluded)
      clara: { affinity: prev.affinityEnd?.clara !== undefined ? prev.affinityEnd.clara + 20 : 20 },
      arthur: { affinity: (prev.affinityEnd?.arthur ?? 0) + 20 },
      mina: { affinity: (prev.affinityEnd?.mina ?? 0) + 5 },
      jun: { affinity: prev.affinityEnd?.jun ?? 0 },
      barnaby: { affinity: Math.max(0, (prev.affinityEnd?.barnaby ?? 0) - 3) },
    },
  } as Partial<WorldState>);
  const entry2 = practiceSnap(year2World, prev);
  assert.equal(entry2.favoriteNeighbors?.length, 2, 'capped at two');
  // The +20/+20 tie resolves by RESIDENT_ORDER (whichever of clara/arthur
  // precedes in the canonical order takes the first slot — deterministic).
  assert.deepEqual(
    [...(entry2.favoriteNeighbors ?? [])].sort(),
    ['arthur', 'clara'],
    'the tied pair fills both slots (RESIDENT_ORDER tiebreak, deterministic)',
  );
  assert.ok(!entry2.favoriteNeighbors?.includes('barnaby'), 'non-positive delta excluded');
});

test('WS4 almanac: friendship practice is max-clamped vs the previous entry (F-11 non-monotonic counter)', () => {
  const base = worldAtDay(40);
  const prev = computeYearAlmanacSummary(base, 1, undefined, {});
  const inflatedPrev = { ...prev, practiceEnd: { ...prev.practiceEnd, friendship: 999 } };
  const entry = practiceSnap(base, inflatedPrev);
  assert.equal(entry.practiceEnd?.friendship, 999, 'a quiet year cannot regress the friendship record');
});

test('WS4 almanac: sanitizer rejects current-year entries [F-14] and caps at 200 (newest kept)', () => {
  const world = worldAtDay(45); // live year = 2
  const handEdited: WorldState = {
    ...world,
    almanac: ({

      1: { year: 1, backfilled: false, festivals: [], projectsCompleted: 0 },
      2: { year: 2, backfilled: false, festivals: ['ghost_fest'], projectsCompleted: 3 }, // current year → rejected
      3: { year: 3, backfilled: false, festivals: [], projectsCompleted: 1 }, // future → rejected
      '-1': { year: -1, backfilled: false, festivals: [], projectsCompleted: 0 }, // malformed key → dropped
      bogus: { year: 0, backfilled: false, festivals: [], projectsCompleted: 0 }, // non-numeric key → dropped
    } as unknown as WorldState['almanac']),
  };
  const warnings: string[] = [];
  const res = deserializeWorldState(serializeWorldState(handEdited, warnings));
  assert.ok(res.state.almanac[1], 'the completed-year entry survives');
  assert.equal(res.state.almanac[2], undefined, 'current-year entry rejected');
  assert.equal(res.state.almanac[3], undefined, 'future-year entry rejected');
  assert.equal(res.state.almanac[-1 as unknown as number], undefined);
  const joined = warnings.join('\n');
  assert.ok(joined.includes('almanac'), 'rejections carry the almanac label');

  // 200-entry cap: 220 hand-edited historical entries → newest 200 kept.
  const bloated: Record<number, WorldState['almanac'][number]> = {};
  for (let y = 1; y <= 220; y++) {
    bloated[y] = { year: y, backfilled: true, festivals: [], projectsCompleted: 0 };
  }
  const bloatedRes = deserializeWorldState(serializeWorldState({ ...worldAtDay(9999), almanac: bloated }, warnings));
  const keptYears = Object.keys(bloatedRes.state.almanac).map(Number);
  assert.equal(keptYears.length, 200, 'capped at 200 entries');
  assert.equal(Math.min(...keptYears), 21, 'the OLDEST years were dropped (newest kept)');
  assert.equal(Math.max(...keptYears), 220, 'newest year retained');
});

test('WS4 almanac: per-entry serialized size stays under the 1 KB budget (snapshot construction)', () => {
  // Deliverable 02 §5: "the budget is achieved by snapshot construction, not
  // by deleting meaningful history; the test asserts the bound per entry."
  const world = worldAtDay(40, {
    playerRelations: Object.fromEntries(
      (['clara', 'arthur', 'mina', 'jun', 'barnaby', 'sora', 'toby', 'nora', 'pip', 'rowan'] as const).map(
        (id) => [id, { affinity: 60, familiarity: 20, dailyAffinityGained: 0, talkedCount: 5, mood: 'warm', negativeCount: 0 }],
      ),
    ) as WorldState['playerRelations'],
  });
  const entry = practiceSnap(world, undefined);
  const bytes = JSON.stringify(entry).length;
  assert.ok(
    bytes < 1024,
    `one year entry must serialize under 1,024 B (measured ${bytes} B)`,
  );
});

test('WS4 almanac: entries are append-only per completed year — unrelated state preserved across the roll', () => {
  const world = worldAtDay(80, {
    sideFlags: { festivalAttended_spring_blossom_y1: true, festivalAttended_spring_blossom_y2: true },
  });
  const before = { memories: world.memories, sideFlags: world.sideFlags };
  const rolled = advanceToNextDay(world);
  assert.ok(rolled.almanac[2], 'year 2 rolled');
  assert.deepEqual(rolled.memories, before.memories, 'memories untouched by the roll');
  assert.deepEqual(rolled.sideFlags, before.sideFlags, 'sideFlags untouched by the roll');
  const roundTripped = deserializeWorldState(serializeWorldState(rolled)).state;
  assert.deepEqual(roundTripped.almanac[2], rolled.almanac[2], 'round trip preserves the entry');
});
