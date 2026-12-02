/**
 * Seasons That Live (STEP 3 C-02) — behavioral test battery for the optional
 * seasonal resident-activity filter (`ActivityCandidate.onlySeasons`).
 *
 * These tests exercise the REAL pipeline: fresh world state, real calendar
 * progression via `advanceToNextDay` (which derives the season from the day
 * count), real activity selection inside `stepSimulation` (including the
 * pre-scoring seasonal filter), and real deterministic replay. No registry
 * shape check can substitute for an observed selection — the central
 * acceptance rule is that seasonal activities are actually chosen in their
 * declared seasons and never chosen outside them.
 *
 * Determinism contract (same-build byte-identical replay; cross-build stream
 * identity is NOT promised): the seasonal filter runs in the hard-filter
 * chain before any RNG-consuming scoring, so excluded candidates consume zero
 * draws and same-seed replays remain byte-identical within this build.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceToNextDay, createFreshWorldState } from './storage';
import { stepSimulation } from './simulation';
import { RESIDENTS, RESIDENT_EXTRA_ACTIVITIES, RESIDENT_ORDER } from './residents';
import { DAYS_PER_SEASON, SEASON_ORDER } from './time';
import type { ResidentId, SeasonType, WorldState } from './types';

// ---------------------------------------------------------------------------
// Registry shape: the seasonal slice is exactly 8 activities, two per season,
// spread across 8 different residents, all reusing existing world locations.
// ---------------------------------------------------------------------------

const SEASONAL_CANDIDATES = RESIDENT_ORDER.flatMap((resident) =>
  RESIDENT_EXTRA_ACTIVITIES[resident]
    .filter((c) => (c.onlySeasons?.length ?? 0) > 0)
    .map((c) => ({
      resident,
      id: c.id,
      seasons: c.onlySeasons as readonly SeasonType[],
      phases: c.phases,
    })),
);

const SEASONAL_IDS = new Set(SEASONAL_CANDIDATES.map((c) => c.id));

test('seasonal activities: registry declares 8 seasonal activities, two per season across 8 residents', () => {
  assert.equal(SEASONAL_CANDIDATES.length, 8, `expected 8 seasonal activities, got ${SEASONAL_CANDIDATES.length}`);

  for (const season of SEASON_ORDER) {
    const inSeason = SEASONAL_CANDIDATES.filter((c) => c.seasons.includes(season));
    assert.equal(inSeason.length, 2, `expected exactly 2 seasonal activities for ${season}, got ${inSeason.length}`);
  }

  const residents = new Set(SEASONAL_CANDIDATES.map((c) => c.resident));
  assert.equal(residents.size, 8, 'seasonal activities should span 8 distinct residents');
});

test('seasonal activities: every seasonal declaration is well formed', () => {
  for (const c of SEASONAL_CANDIDATES) {
    assert.ok(c.seasons.length > 0 && c.seasons.every((s) => SEASON_ORDER.includes(s)), `${c.id} declares only valid seasons`);
    assert.ok(c.phases.length > 0 && c.phases.length <= 4, `${c.id} declares a bounded phase window`);
    assert.ok(RESIDENTS[c.resident], `${c.id} references a valid resident`);
    const all = RESIDENT_EXTRA_ACTIVITIES[c.resident];
    assert.equal(all.filter((x) => x.id === c.id).length, 1, `${c.id} is unique within its resident pool`);
  }
});

// ---------------------------------------------------------------------------
// Real-pipeline season walks.
// ---------------------------------------------------------------------------

const DAY_END_STEP_MINUTE = 1288; // just before the 21:30 clamp
const TICKS_PER_DAY_CAP = 4_000;
const CLOCK_RATE = 10; // established test pattern: 0.25s tick x 10 = 2.5 sim-minutes
const WALK_SEEDS = [0, 424242, 90210];

interface WalkTrace {
  /** Every sampled (day, resident, activityId) activity-change record. */
  trace: string[];
  /** Final serialized world for byte-identical replay verification. */
  finalJson: string;
  /** day -> season label actually observed on the world. */
  seasonByDay: Record<number, SeasonType>;
}

function walkOneYear(seed: number): WalkTrace {
  let world: WorldState = { ...createFreshWorldState(), simSeed: seed };
  const trace: string[] = [];
  const lastSeen = new Map<ResidentId, string>();
  const seasonByDay: Record<number, SeasonType> = {};

  for (let day = 1; day <= DAYS_PER_SEASON * SEASON_ORDER.length; day++) {
    seasonByDay[world.day] = world.season;
    let steps = 0;
    while (world.minuteOfDay < DAY_END_STEP_MINUTE && steps < TICKS_PER_DAY_CAP) {
      world = stepSimulation(world, 0.25, { clockRateMinutesPerSec: CLOCK_RATE });
      steps++;
      if (steps % 4 !== 0) continue; // sample activity state every ~1 sim-minute
      for (const id of RESIDENT_ORDER) {
        const rt = world.npcRuntime[id];
        const activityId = rt?.currentActivityId ?? '';
        if (!activityId || lastSeen.get(id) === activityId) continue;
        lastSeen.set(id, activityId);
        trace.push(`${world.day}|${id}|${activityId}`);
      }
    }
    if (day < DAYS_PER_SEASON * SEASON_ORDER.length) {
      world = advanceToNextDay(world);
    }
  }

  return { trace, finalJson: JSON.stringify(world), seasonByDay };
}

function seasonOfTraceDay(seasonByDay: Record<number, SeasonType>, day: number): SeasonType {
  return seasonByDay[day];
}

function stripPhase(activityId: string): string {
  const idx = activityId.indexOf(':');
  return idx === -1 ? activityId : activityId.slice(idx + 1);
}

const walks = WALK_SEEDS.map((seed) => ({ seed, trace: walkOneYear(seed) }));

test('seasonal activities: calendar walk observes all four seasons in order', () => {
  const first = walks[0].trace;
  const seasonByDay = first.seasonByDay;
  for (let i = 0; i < SEASON_ORDER.length; i++) {
    const midDay = i * DAYS_PER_SEASON + Math.ceil(DAYS_PER_SEASON / 2);
    assert.equal(seasonByDay[midDay], SEASON_ORDER[i], `day ${midDay} must fall in ${SEASON_ORDER[i]}`);
  }
});

test('T1 season gate purity: seasonal activities are never selected outside their declared seasons', () => {
  for (const { seed, trace } of walks) {
    for (const entry of trace.trace) {
      const [dayStr, , activityId] = entry.split('|');
      const baseId = stripPhase(activityId);
      if (!SEASONAL_IDS.has(baseId)) continue;
      const cand = SEASONAL_CANDIDATES.find((c) => c.id === baseId)!;
      const season = seasonOfTraceDay(trace.seasonByDay, Number(dayStr));
      assert.ok(
        cand.seasons.includes(season),
        `${baseId} was selected on day ${dayStr} (${season}) but declares only [${cand.seasons.join(', ')}] (seed ${seed})`,
      );
    }
  }
});

test('T2 in-season selection: every seasonal activity actually wins selection in its season', () => {
  const observed = new Map<string, number>();
  for (const { trace } of walks) {
    for (const entry of trace.trace) {
      const baseId = stripPhase(entry.split('|')[2]);
      if (!SEASONAL_IDS.has(baseId)) continue;
      observed.set(baseId, (observed.get(baseId) ?? 0) + 1);
    }
  }
  const missing = SEASONAL_CANDIDATES.filter((c) => !observed.has(c.id)).map((c) => c.id);
  assert.deepEqual(
    missing,
    [],
    `seasonal activities never observed winning selection across ${WALK_SEEDS.length} seeded year-walks: ${missing.join(', ')}`,
  );
});

test('seasonal additions do not starve ordinary routines', () => {
  for (const { seed, trace } of walks) {
    // Per season: every resident with a seasonal activity must also select at
    // least one ordinary NON-ANCHOR activity during that season (the schedule
    // anchor always remains available, so counting it would make this check
    // tautological; the A5 repeat-suppression rotation plus the extra pool is
    // what keeps daily life varied).
    for (const season of SEASON_ORDER) {
      const seasonDays = Object.entries(trace.seasonByDay)
        .filter(([, s]) => s === season)
        .map(([d]) => Number(d));
      const daySet = new Set(seasonDays);
      for (const c of SEASONAL_CANDIDATES.filter((x) => x.seasons.includes(season))) {
        const ordinaryForResident = new Set(
          trace.trace
            .filter((e) => {
              const [dayStr, resident] = e.split('|');
              return daySet.has(Number(dayStr)) && resident === c.resident;
            })
            .map((e) => stripPhase(e.split('|')[2]))
            .filter((base) => !SEASONAL_IDS.has(base) && !base.endsWith(':anchor')),
        );
        assert.ok(
          ordinaryForResident.size >= 1,
          `${c.resident} selected no non-anchor ordinary activity in ${season} (seed ${seed}); seasonal filter starves ordinary routines`,
        );
      }
    }
  }
});

test('T3 filter-before-draw determinism: same-seed year replay is byte-identical within the build', () => {
  const replay = walkOneYear(WALK_SEEDS[0]);
  const original = walks[0].trace;
  assert.deepEqual(replay.trace, original.trace, 'same-seed activity trace must replay identically');
  assert.equal(replay.finalJson, original.finalJson, 'same-seed final world state must be byte-identical');
});
