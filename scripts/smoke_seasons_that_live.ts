/**
 * Runtime smoke check — Seasons That Live mission (STEP 3 C-02, 2026-12).
 *
 * Exercises the REAL pipeline headlessly, no mocked state:
 *   real calendar progression (advanceToNextDay derives season from the day)
 *   → real resident activity selection inside stepSimulation (including the
 *   pre-scoring `onlySeasons` filter) → real dialogue selection (seasonal
 *   topics + ordinary topics) → save/load serialization → deterministic
 *   replay.
 *
 * Run: npx tsx scripts/smoke_seasons_that_live.ts
 */
import {
  advanceToNextDay,
  createFreshWorldState,
  deserializeWorldState,
  serializeWorldState,
} from '../src/game/storage';
import { stepSimulation } from '../src/game/simulation';
import { buildResidentDialogue } from '../src/game/narrative';
import { DIALOGUE_TOPICS } from '../src/game/dialogue';
import { RESIDENTS, RESIDENT_EXTRA_ACTIVITIES, RESIDENT_ORDER } from '../src/game/residents';
import { DAYS_PER_SEASON, SEASON_ORDER } from '../src/game/time';
import { evaluateDialogueCondition } from '../src/game/dialogueEngine';
import type { ResidentId, SeasonType, WorldState } from '../src/game/types';

let failures = 0;
function check(label: string, ok: boolean, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures++;
}

const DAY_END_STEP_MINUTE = 1288;
const TICKS_PER_DAY_CAP = 4_000;
const CLOCK_RATE = 10; // 0.25s tick x 10 = 2.5 sim-minutes per tick

const SEASONAL_CANDIDATES = RESIDENT_ORDER.flatMap((resident) =>
  RESIDENT_EXTRA_ACTIVITIES[resident]
    .filter((c) => (c.onlySeasons?.length ?? 0) > 0)
    .map((c) => ({ resident, id: c.id, seasons: c.onlySeasons as readonly SeasonType[] })),
);

function stripPhase(activityId: string): string {
  const idx = activityId.indexOf(':');
  return idx === -1 ? activityId : activityId.slice(idx + 1);
}

/** Walks one full in-game day through the real pipeline, recording activity
 *  selections for every resident as they commit to them. */
function walkOneDay(world: WorldState, trace: string[], lastSeen: Map<ResidentId, string>): WorldState {
  let steps = 0;
  while (world.minuteOfDay < DAY_END_STEP_MINUTE && steps < TICKS_PER_DAY_CAP) {
    world = stepSimulation(world, 0.25, { clockRateMinutesPerSec: CLOCK_RATE });
    steps++;
    if (steps % 4 !== 0) continue; // sample roughly every sim-minute
    for (const id of RESIDENT_ORDER) {
      const rt = world.npcRuntime[id];
      const activityId = rt?.currentActivityId ?? '';
      if (!activityId || lastSeen.get(id) === activityId) continue;
      lastSeen.set(id, activityId);
      trace.push(`${world.day}|${id}|${activityId}`);
    }
  }
  return world;
}

/** Drives a seeded 40-day, four-season year through the real pipeline. */
function walkFullYear(seed: number): {
  trace: string[];
  finalJson: string;
  seasonByDay: Record<number, SeasonType>;
} {
  let world: WorldState = { ...createFreshWorldState(), simSeed: seed };
  const trace: string[] = [];
  const lastSeen = new Map<ResidentId, string>();
  const seasonByDay: Record<number, SeasonType> = {};

  for (let day = 1; day <= DAYS_PER_SEASON * SEASON_ORDER.length; day++) {
    seasonByDay[world.day] = world.season;
    world = walkOneDay(world, trace, lastSeen);
    if (day < DAYS_PER_SEASON * SEASON_ORDER.length) world = advanceToNextDay(world);
  }
  return { trace, finalJson: JSON.stringify(world), seasonByDay };
}

/** A lightly lived world: everyone met, acquaintance tier, common flags set. */
function livedWorld(day: number, season: SeasonType): WorldState {
  const world = createFreshWorldState();
  world.day = day;
  world.season = season;
  world.weather = 'sunlit';
  world.flags = {
    ...world.flags,
    heardBellMystery: true,
    claraArthurReconciled: true,
    lanternsLit: true,
    bellRestored: true,
  };
  for (const id of RESIDENT_ORDER) {
    world.residents[id] = { ...world.residents[id], met: true };
    world.playerRelations[id] = { ...world.playerRelations[id], affinity: 25 };
  }
  return world;
}

// ---------------------------------------------------------------------------
// Phase 1 — four-season walkthrough: real calendar, real activity selection,
// real dialogue availability, per-season observability.
// ---------------------------------------------------------------------------
function phase1(): void {
  const { trace, seasonByDay } = walkFullYear(20261202);

  // Calendar truth: the season field follows the real day count.
  for (let i = 0; i < SEASON_ORDER.length; i++) {
    const midDay = i * DAYS_PER_SEASON + Math.ceil(DAYS_PER_SEASON / 2);
    check(
      `phase1: day ${midDay} is ${SEASON_ORDER[i]}`,
      seasonByDay[midDay] === SEASON_ORDER[i],
      `observed ${seasonByDay[midDay]}`,
    );
  }

  // Seasonal activities: each season observes at least one of its two
  // declared activities actually winning selection; none is ever selected
  // outside its declared season.
  const seasonalSelections = new Map<string, number>();
  let outOfSeason = 0;
  for (const entry of trace) {
    const [dayStr, , activityId] = entry.split('|');
    const baseId = stripPhase(activityId);
    const cand = SEASONAL_CANDIDATES.find((c) => c.id === baseId);
    if (!cand) continue;
    seasonalSelections.set(baseId, (seasonalSelections.get(baseId) ?? 0) + 1);
    const season = seasonByDay[Number(dayStr)];
    if (!cand.seasons.includes(season)) outOfSeason++;
  }
  check(
    'phase1: no seasonal activity selected outside its declared season',
    outOfSeason === 0,
    `${outOfSeason} violations across ${trace.length} sampled selections`,
  );
  for (const season of SEASON_ORDER) {
    const inSeason = SEASONAL_CANDIDATES.filter((c) => c.seasons.includes(season));
    const observed = inSeason.filter((c) => (seasonalSelections.get(c.id) ?? 0) > 0);
    check(
      `phase1: ${season} seasonal routine observable in real selection`,
      observed.length >= 1,
      `${observed.length}/${inSeason.length} observed (${inSeason.map((c) => `${c.id}=${seasonalSelections.get(c.id) ?? 0}`).join(', ')})`,
    );
  }

  // Dialogue: every seasonal topic is available exactly in its declared
  // season; ordinary topics stay available in every season.
  const seasonalTopics = DIALOGUE_TOPICS.filter((t) => (t.condition?.seasons as SeasonType[] | undefined)?.length);
  check('phase1: seasonal dialogue slice is 12 topics (4 + 8)', seasonalTopics.length === 12, `${seasonalTopics.length}`);
  for (const season of SEASON_ORDER) {
    const world = livedWorld(5, season);
    let available = 0;
    for (const topic of seasonalTopics) {
      const speaker: ResidentId = topic.residentId === 'any' ? 'clara' : topic.residentId;
      if (evaluateDialogueCondition(topic.condition, speaker, world, 'afternoon', topic.id)) available++;
    }
    check(
      `phase1: ${season} seasonal dialogue available`,
      available === 3,
      `${available} seasonal topics available in ${season} (expected 3: one seasonalSlice + two season voices)`,
    );
  }
  for (const season of SEASON_ORDER) {
    const world = livedWorld(5, season);
    const ordinary = DIALOGUE_TOPICS.filter((t) => !(t.condition?.seasons as SeasonType[] | undefined)?.length);
    let seasonLocked = 0;
    for (const topic of ordinary) {
      const speaker: ResidentId = topic.residentId === 'any' ? 'clara' : topic.residentId;
      const results = SEASON_ORDER.map((s) => {
        const ws = livedWorld(5, s);
        return evaluateDialogueCondition(topic.condition, speaker, ws, 'afternoon', topic.id);
      });
      if (!results.every((r) => r === results[0])) seasonLocked++;
    }
    void season;
    void ordinary;
    check(
      `phase1: no ordinary topic became season-locked (${season} scan)`,
      seasonLocked === 0,
      `${seasonLocked} season-locked ordinary topics`,
    );
  }
  for (const season of SEASON_ORDER) {
    const world = livedWorld(5, season);
    const fallbacks: string[] = [];
    for (const id of RESIDENT_ORDER) {
      const session = buildResidentDialogue(id, world, 'afternoon');
      if (session.topicId === `${id}_fallback`) fallbacks.push(id);
    }
    check(
      `phase1: ${season} keeps ordinary conversation alive for the whole cast`,
      fallbacks.length === 0,
      fallbacks.length ? `fallback for: ${fallbacks.join(', ')}` : 'all 10 residents have live dialogue',
    );
  }
}

// ---------------------------------------------------------------------------
// Phase 2 — deterministic replay: same seed reproduces the year byte-for-byte.
// ---------------------------------------------------------------------------
function phase2(): void {
  const a = walkFullYear(20261202);
  const b = walkFullYear(20261202);
  check(
    'phase2: same-seed year replay produces an identical activity trace',
    JSON.stringify(a.trace) === JSON.stringify(b.trace),
  );
  check(
    'phase2: same-seed year replay produces a byte-identical final world state',
    a.finalJson === b.finalJson,
  );
}

// ---------------------------------------------------------------------------
// Phase 3 — save/load twin continuity across a season boundary, using the
// repository's established contract (longrun_stress.ts B_twin_continuity):
// compare the SERIALIZED (persisted) checkpoint after the boundary, not the
// live in-memory world (ephemeral runtime fields are sanitizer-stripped by
// design and legitimately reset on reload).
// ---------------------------------------------------------------------------
function phase3(): void {
  const buildToDay = (targetDay: number, saveAt?: number): string => {
    let world: WorldState = { ...createFreshWorldState(), simSeed: 20261202 };
    for (let day = 1; day < targetDay; day++) {
      world = walkOneDay(world, [], new Map());
      world = advanceToNextDay(world);
      if (saveAt !== undefined && day === saveAt) {
        const saved = serializeWorldState(world);
        const reloaded = deserializeWorldState(saved);
        if (reloaded.warnings.length > 0) {
          check('phase3: clean reload warnings', false, JSON.stringify(reloaded.warnings));
        }
        world = reloaded.state;
      }
    }
    world = walkOneDay(world, [], new Map());
    return serializeWorldState(world);
  };
  const uninterrupted = buildToDay(23);
  const viaSave = buildToDay(23, 21); // save/load at the summer -> autumn boundary eve
  check(
    'phase3: save/load at the season boundary resumes into the identical persisted future (twin continuity)',
    uninterrupted === viaSave,
  );
}

phase1();
phase2();
phase3();

console.log(
  failures === 0 ? '\nSMOKE OK — all seasons checks passed' : `\nSMOKE FAILED — ${failures} check(s) failed`,
);
process.exit(failures === 0 ? 0 : 1);
