/**
 * Stage 1 — Seasonal Coverage Matrix (Workstream C hardening).
 *
 * The campaign requires an explicit automated coverage matrix over
 * residents x seasons x daily phases, proving:
 *   M1  every anchor slot exists, is walkable, and seasonal overrides only
 *       reuse known-walkable positions;
 *   M3  a full real-pipeline day walk per season: no resident idles, every
 *       dwelling position stays walkable, no stuck residents;
 *   M4  the C-04 seasonal anchor overrides actually reach the live pipeline
 *       (not just the helper): Rowan/Mina winter indoors, Sora summer pond;
 *   M5  seasons differ meaningfully (not random repositioning) while
 *       same-season same-seed replay is byte-identical (determinism);
 *   M6  save/load across a season boundary resumes into the identical
 *       persisted future (twin continuity);
 *   M7  seasonal scheduling introduces ZERO new persisted state (derived
 *       only from world.season; zero schema bump contract).
 *
 * Companion coverage (already enforced elsewhere):
 *   - seasonalActivities.test.ts: registry shape, filter-before-draw purity
 *     (T1), in-season win visibility (T2), byte-identical year replay (T3),
 *     anti-starvation;
 *   - seasons.test.ts: dialogue seasonal gating + anti-exclusivity (T5/T6);
 *   - resident-registry.test.ts: per-resident override content contracts;
 *   - scripts/smoke_seasons_that_live.ts: four-season runtime smoke (CI).
 *
 * Run: npm test (tsx --test src/game/*.test.ts ...)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFreshWorldState,
  advanceToNextDay,
  serializeWorldState,
  deserializeWorldState,
} from './storage';
import { stepSimulation } from './simulation';
import { RESIDENTS, RESIDENT_ORDER, getResidentScheduleSlot } from './residents';
import { RESIDENT_EXTRA_ACTIVITIES, type ActivityCandidate } from './residents';
import { SEASON_ORDER, getTimePhase } from './time';
import { isPointWalkable } from './worldMap';
import type { ResidentId, SeasonType, TimePhase, WorldState } from './types';

const PHASES: readonly TimePhase[] = ['morning', 'afternoon', 'golden', 'dusk'];
const SEASONS: readonly SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];

/** Mid-season day index for a season (day 5 of that season's 10-day block). */
function midSeasonDay(season: SeasonType): number {
  return SEASON_ORDER.indexOf(season) * 10 + 5;
}

function seasonalExtras(): Array<{ resident: ResidentId; candidate: ActivityCandidate }> {
  const out: Array<{ resident: ResidentId; candidate: ActivityCandidate }> = [];
  for (const id of RESIDENT_ORDER) {
    for (const cand of RESIDENT_EXTRA_ACTIVITIES[id] ?? []) {
      if ((cand.onlySeasons?.length ?? 0) > 0) out.push({ resident: id, candidate: cand });
    }
  }
  return out;
}

// ── M1: the 10 x 4 x 4 anchor-slot matrix ────────────────────────────────────

test('seasonal matrix M1: every resident x season x phase anchor slot exists, is walkable, and resolves', () => {
  let combos = 0;
  for (const id of RESIDENT_ORDER) {
    for (const season of SEASONS) {
      for (const phase of PHASES) {
        combos++;
        const slot = getResidentScheduleSlot(id, phase, false, season);
        assert.ok(slot, `${id}/${season}/${phase} resolves a slot`);
        assert.ok(slot.placeName.length > 0, `${id}/${season}/${phase} has a place name`);
        assert.ok(slot.activity.length > 0, `${id}/${season}/${phase} has an activity label`);
        assert.ok(
          Number.isFinite(slot.target.x) && Number.isFinite(slot.target.z),
          `${id}/${season}/${phase} target is finite`,
        );
        assert.equal(
          isPointWalkable(slot.target.x, slot.target.z, 0.38),
          true,
          `${id}/${season}/${phase} anchor target (${slot.target.x},${slot.target.z}) must be walkable`,
        );
      }
    }
  }
  assert.equal(combos, RESIDENT_ORDER.length * 4 * 4, 'matrix covers every combination');
});

test('seasonal matrix M1b: reconciled gazebo meeting outranks seasonal overrides for Clara and Arthur', () => {
  for (const season of SEASONS) {
    for (const id of ['clara', 'arthur'] as const) {
      const slot = getResidentScheduleSlot(id, 'golden', true, season);
      assert.ok(
        slot.placeName.includes('Gazebo'),
        `reconciled ${id} golden slot stays at the gazebo in ${season}`,
      );
    }
  }
});

// ── M3: real-pipeline full-day walk per season ───────────────────────────────

interface SeasonDayWalk {
  endWorld: WorldState;
  /** residentId -> set of "activityId@placeName" sampled across the day */
  traces: Map<ResidentId, Set<string>>;
}

function walkOneDay(startSeason: SeasonType): SeasonDayWalk {
  let world = createFreshWorldState();
  world.day = midSeasonDay(startSeason);
  // createFreshWorldState() is a spring world; the live pipeline reads the
  // persisted world.season field, so pin it to the walked season (consistent
  // with the day index, exactly as the day-advance/sanitizer derivation would).
  world.season = startSeason;
  const traces = new Map<ResidentId, Set<string>>();
  for (const id of RESIDENT_ORDER) traces.set(id, new Set());
  // Sample ~every 10 frames across a full dawn-to-dusk day (600 frames at 6 min/s).
  for (let step = 0; step < 600; step++) {
    world = stepSimulation(world, 0.25, { clockRateMinutesPerSec: 6 });
    if (step % 10 === 0) {
      for (const id of RESIDENT_ORDER) {
        const rt = world.npcRuntime[id];
        traces.get(id)!.add(`${rt.currentActivityId}@${rt.currentPlaceName}`);
      }
    }
    if (step % 25 === 0) {
      for (const id of RESIDENT_ORDER) {
        const rt = world.npcRuntime[id];
        assert.ok(rt, `${id} has runtime on ${startSeason} day`);
        assert.ok(
          rt.currentActivityId.length > 0,
          `${id} must never be idle on ${startSeason} day (step ${step})`,
        );
        if (rt.posture !== 'sitting') {
          assert.equal(
            isPointWalkable(rt.position.x, rt.position.z, 0.35),
            true,
            `${id} dwelling position must stay walkable on ${startSeason} day (step ${step}) at (${rt.position.x.toFixed(2)}, ${rt.position.z.toFixed(2)})`,
          );
        }
        assert.ok(
          rt.stuckSeconds < 3.0,
          `${id} got stuck on ${startSeason} day (step ${step}, stuckSeconds=${rt.stuckSeconds})`,
        );
      }
    }
  }
  return { endWorld: world, traces };
}

test('seasonal matrix M3: a full pipeline day in every season keeps all 10 residents active, un-stuck, and on walkable ground', () => {
  for (const season of SEASONS) {
    walkOneDay(season);
  }
});

test('seasonal matrix M3b: seasonal activities are never selected outside their declared season in the live pipeline', () => {
  const extras = seasonalExtras();
  assert.ok(extras.length >= 8, 'the seasonal extras registry is populated');
  for (const season of SEASONS) {
    const { traces } = walkOneDay(season);
    const inSeasonIds = extras
      .filter(({ candidate }) => candidate.onlySeasons!.includes(season))
      .map(({ candidate }) => candidate.id);
    for (const id of RESIDENT_ORDER) {
      for (const entry of traces.get(id)!) {
        // The trace token is "<activityId>@<placeName>"; the seasonal purity
        // check must match the ACTIVITY token (the head), not the place tail.
        const activityId = entry.split('@')[0];
        for (const extra of extras) {
          if (!inSeasonIds.includes(extra.candidate.id)) {
            assert.ok(
              !activityId.endsWith(extra.candidate.id),
              `${id} must not run out-of-season extra ${extra.candidate.id} in ${season} (observed ${entry})`,
            );
          }
        }
      }
    }
  }
});

// ── M4: seasonal anchor overrides reach the live pipeline ────────────────────

test('seasonal matrix M4: winter anchor overrides surface in the live runtime trace (Rowan indoors, Mina greenhouse)', () => {
  const { traces } = walkOneDay('winter');
  // Rowan's winter anchors route him indoors (book nook / bakery patio band).
  const rowanPlaces = [...traces.get('rowan')!].map((entry) => entry.split('@')[1]);
  assert.ok(
    rowanPlaces.some((p) => p.includes('Linden Book Nook') || p.includes('Bakery Patio')),
    `Rowan winter trace must include his indoor anchor venues (got: ${[...new Set(rowanPlaces)].join(' | ')})`,
  );
  // Mina's winter anchors keep her at the greenhouse band.
  const minaPlaces = [...traces.get('mina')!].map((entry) => entry.split('@')[1]);
  assert.ok(
    minaPlaces.some((p) => p.includes('Greenhouse')),
    `Mina winter trace must include greenhouse venues (got: ${[...new Set(minaPlaces)].join(' | ')})`,
  );
});

test('seasonal matrix M4b: summer anchor override surfaces in the live runtime trace (Sora pond stage)', () => {
  const { traces } = walkOneDay('summer');
  const soraPlaces = [...traces.get('sora')!].map((entry) => entry.split('@')[1]);
  assert.ok(
    soraPlaces.some((p) => p.includes('Pond') || p.includes('Brook')),
    `Sora summer trace must include her pond/brook anchor venues (got: ${[...new Set(soraPlaces)].join(' | ')})`,
  );
});

// ── M5: seasons differ meaningfully; same season replays byte-identically ────

test('seasonal matrix M5: seasons differ meaningfully, matching the authored seasonal variation design', () => {
  const walks: Record<SeasonType, SeasonDayWalk> = {
    spring: walkOneDay('spring'),
    summer: walkOneDay('summer'),
    autumn: walkOneDay('autumn'),
    winter: walkOneDay('winter'),
  };
  const differing = (a: SeasonType, b: SeasonType): ResidentId[] => {
    const out: ResidentId[] = [];
    for (const id of RESIDENT_ORDER) {
      const sigA = [...walks[a].traces.get(id)!].sort().join('||');
      const sigB = [...walks[b].traces.get(id)!].sort().join('||');
      if (sigA !== sigB) out.push(id);
    }
    return out;
  };
  // Every non-spring season carries at least 2 designed routine changes
  // (spring: jun garden route + pip paper boats; summer: sora pond stage +
  // toby oak shade; autumn: clara preserves + barnaby ladder lend; winter:
  // mina/rowan indoor anchors + nora almanac + sora cafe duet).
  const vsSummer = differing('spring', 'summer');
  const vsAutumn = differing('spring', 'autumn');
  const vsWinter = differing('spring', 'winter');
  assert.ok(vsSummer.length >= 2, `summer must differ from spring for >=2 residents (got ${vsSummer.join(',')})`);
  assert.ok(vsAutumn.length >= 2, `autumn must differ from spring for >=2 residents (got ${vsAutumn.join(',')})`);
  assert.ok(vsWinter.length >= 5, `winter must differ from spring for >=5 residents (got ${vsWinter.join(',')})`);
  // Across the year, at least 8 of 10 residents participate in seasonal
  // variation (Arthur is invariant by design: his golden hour is the
  // reconciled gazebo meeting year-round; Barnaby's autumn beat wins selection
  // under the staged T2 contract in seasonalActivities.test.ts but competes
  // with the anchor in full-day walks, so the union floor is 8, not 9).
  const union = new Set([...vsSummer, ...vsAutumn, ...vsWinter]);
  assert.ok(
    union.size >= 8,
    `at least 8 of ${RESIDENT_ORDER.length} residents must show some seasonal variation across the year (got ${union.size}: ${[...union].join(',')})`,
  );
});

test('seasonal matrix M5b: same-season same-seed replay is byte-identical (determinism holds per season)', () => {
  for (const season of SEASONS) {
    const a = walkOneDay(season);
    const b = walkOneDay(season);
    assert.equal(
      JSON.stringify(a.endWorld.npcRuntime),
      JSON.stringify(b.endWorld.npcRuntime),
      `${season} day walk is deterministic`,
    );
    assert.equal(
      JSON.stringify([...a.traces.entries()].map(([k, v]) => [k, [...v].sort()])),
      JSON.stringify([...b.traces.entries()].map(([k, v]) => [k, [...v].sort()])),
      `${season} day trace is deterministic`,
    );
  }
});

// ── M6: save/load twin continuity across a season boundary ───────────────────

test('seasonal matrix M6: save/load at the summer-to-autumn boundary resumes into the identical future', () => {
  // Day 20 is the last summer day; day 21 flips the season to autumn.
  let base = createFreshWorldState();
  base.day = 20;
  for (let step = 0; step < 120; step++) {
    base = stepSimulation(base, 0.25, { clockRateMinutesPerSec: 6 });
  }
  const snapshot = serializeWorldState(base);
  const restored = deserializeWorldState(snapshot);
  assert.equal(restored.warnings.length, 0, `restored save carries no warnings: ${restored.warnings.join('; ')}`);
  assert.equal(getTimePhase(restored.state.minuteOfDay), getTimePhase(base.minuteOfDay));
  // Twin continuation: both worlds step identically across the season flip.
  let twinA = base;
  let twinB = restored.state;
  twinA = advanceToNextDay(twinA);
  twinB = advanceToNextDay(twinB);
  assert.equal(twinA.season, 'autumn', 'season flips to autumn after day 20');
  assert.equal(twinB.season, twinA.season, 'restored twin flips season identically');
  for (let step = 0; step < 200; step++) {
    twinA = stepSimulation(twinA, 0.25, { clockRateMinutesPerSec: 6 });
    twinB = stepSimulation(twinB, 0.25, { clockRateMinutesPerSec: 6 });
  }
  assert.equal(
    JSON.stringify(twinA.npcRuntime),
    JSON.stringify(twinB.npcRuntime),
    'post-boundary twin continuity: runtime states identical',
  );
});

// ── M7: zero new persisted state from seasonal scheduling ────────────────────

test('seasonal matrix M7: seasonal scheduling derives from world.season only (zero new persisted keys)', () => {
  const { endWorld: world } = walkOneDay('winter');
  const snapshot = JSON.parse(serializeWorldState(world));
  const keys = Object.keys(snapshot);
  const seasonalKeys = keys.filter(
    (k) => k.toLowerCase().includes('seasonal') || k.toLowerCase().includes('schedule'),
  );
  assert.deepEqual(seasonalKeys, [], 'no seasonal/schedule state is persisted');
  // sideFlags carries no seasonal schedule residue either.
  const flagKeys = Object.keys(snapshot.sideFlags ?? {}).filter(
    (k) => k.toLowerCase().includes('seasonal') || k.toLowerCase().includes('schedule'),
  );
  assert.deepEqual(flagKeys, [], 'sideFlags carries no seasonal schedule residue');
});
