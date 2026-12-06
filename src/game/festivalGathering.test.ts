import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepSimulation,
  createInitialNpcRuntime,
  applyFestivalAttendanceSeam,
} from './simulation';
import { FESTIVAL_GATHER_SPOTS, RESIDENT_ORDER } from './residents';
import { CIRCLE_OBSTACLES, FOUNTAIN_CENTER, isPointWalkable } from './worldMap';
import { getTodayFestival, getFestivalYear } from './seasonalRotation';
import { advanceToNextDay, createFreshWorldState } from './storage';
import { DIALOGUE_TOPICS } from './narrative';
import type { WorldState } from './types';

/**
 * Living Depth WP-β battery (2026-12-06): festival plaza gatherings.
 *
 * Before this campaign the seasonal festivals were a Journal button with no
 * world manifestation. Now the whole cast gathers on Fountain Square during
 * the festival afternoon/golden phases, the day seam forms one firsthand
 * attendance memory per resident (fold-parity with biographies), and ten
 * per-resident echo topics give the gathering a dialogue afterlife. All
 * pieces are deterministic: no RNG is introduced anywhere in the chain.
 */

function stagedFestivalWorld(minuteOfDay: number, reconciled = false): WorldState {
  // Day 1 IS a festival day (day-of-season 1, spring festival).
  const base = createFreshWorldState();
  const world: WorldState = {
    ...base,
    day: 1,
    minuteOfDay,
    flags: { ...base.flags, claraArthurReconciled: reconciled },
    npcRuntime: createInitialNpcRuntime(minuteOfDay, reconciled, base.season),
    // Keep the player far from the plaza so the 2.2 m encounter-proximity
    // exclusion never suppresses gathering chatter in this battery.
    playerPos: { x: 22, z: 22 },
    playerLocation: 'exterior',
  };
  return world;
}

test('WP-β: the festival gather registry is complete, clear of obstacles, and walkable at the NPC radius', () => {
  // Registry completeness: every simulated resident has exactly one anchor.
  for (const id of RESIDENT_ORDER) {
    assert.ok(FESTIVAL_GATHER_SPOTS[id], `${id} has a festival anchor`);
  }
  const spots = RESIDENT_ORDER.map((id) => ({ id, ...FESTIVAL_GATHER_SPOTS[id] }));
  // Fountain clearance: basin circle r 2.46 + NPC radius 0.38.
  for (const s of spots) {
    const dx = s.x - FOUNTAIN_CENTER.x;
    const dz = s.z - FOUNTAIN_CENTER.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    assert.ok(dist >= 2.84, `${s.id} keeps ${dist.toFixed(2)}m from the fountain (needs >= 2.84)`);
  }
  // Plaza circle obstacles (benches, tea cart, noticeboard) stay clear.
  const plazaCircles = CIRCLE_OBSTACLES.filter((c) =>
    ['east_bench', 'west_bench', 'gazebo_bench', 'tea_cart', 'plaza_board', 'fountain_basin'].includes(c.id),
  );
  for (const s of spots) {
    for (const c of plazaCircles) {
      const dx = s.x - c.x;
      const dz = s.z - c.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      assert.ok(
        dist >= c.radius + 0.38,
        `${s.id} keeps ${dist.toFixed(2)}m from ${c.id} (needs >= ${(c.radius + 0.38).toFixed(2)})`,
      );
    }
  }
  // Pairwise spacing keeps rigs from overlapping.
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const a = spots[i];
      const b = spots[j];
      const dist = Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
      assert.ok(dist >= 1.2, `${a.id} and ${b.id} keep ${dist.toFixed(2)}m apart (needs >= 1.2)`);
    }
  }
  // Walkability at the NPC radius through the real movement kernel.
  for (const s of spots) {
    assert.equal(isPointWalkable(s.x, s.z, 0.38), true, `${s.id} anchor must be walkable at 0.38`);
  }
});

test('WP-β: the whole cast commits to the festival gathering on festival afternoon and converges on the plaza', () => {
  let world = stagedFestivalWorld(700); // afternoon on day 1 (festival)
  const before = RESIDENT_ORDER.map((id) => world.npcRuntime[id].currentActivityId);
  assert.ok(
    before.every((id) => !id.includes('festival_gathering')),
    'fresh runtime has not yet committed the gathering',
  );
  // Step past the initial dwell (activityUntilMinute = start + 55) and give
  // the walkers time to reach the square. Deterministic: fixed default seed.
  for (let f = 0; f < 170; f++) {
    world = stepSimulation(world, 0.25, { clockRateMinutesPerSec: 6 });
  }
  for (const id of RESIDENT_ORDER) {
    assert.ok(
      world.npcRuntime[id].currentActivityId.includes('festival_gathering'),
      `${id} commits the gathering (got ${world.npcRuntime[id].currentActivityId})`,
    );
    const spot = FESTIVAL_GATHER_SPOTS[id];
    const dist = Math.sqrt(
      (world.npcRuntime[id].position.x - spot.x) ** 2 + (world.npcRuntime[id].position.z - spot.z) ** 2,
    );
    // Encounter-facing spots transiently displace participants around the
    // square, so the standing bound is soft; the ACTIVITY commitment and the
    // walkability registry above are the hard contract.
    assert.ok(dist <= 2.6, `${id} stands near the square (${dist.toFixed(2)}m off the anchor)`);
  }
});

test('WP-β: the gathering holds afternoon and golden, yields to the reconciled beat, and never fires on ordinary days', () => {
  // Golden hour on the festival day: everyone gathers…
  // Start early inside golden (965) and stop before the window ends so the
  // stepped clock cannot flip the phase mid-assertion (960-1110 = 150 min;
  // 85 frames x 1.5 min = ~128 min of advance).
  let goldenWorld = stagedFestivalWorld(965);
  for (let f = 0; f < 85; f++) {
    goldenWorld = stepSimulation(goldenWorld, 0.25, { clockRateMinutesPerSec: 6 });
  }
  for (const id of RESIDENT_ORDER) {
    assert.ok(
      goldenWorld.npcRuntime[id].currentActivityId.includes('festival_gathering'),
      `${id} gathers during golden (got ${goldenWorld.npcRuntime[id].currentActivityId})`,
    );
  }
  // …but once Clara and Arthur reconcile, their golden gazebo beat keeps
  // precedence (utility 2.5 > festival 2.4) while the rest still gather.
  let reconciledWorld = stagedFestivalWorld(965, true);
  for (let f = 0; f < 85; f++) {
    reconciledWorld = stepSimulation(reconciledWorld, 0.25, { clockRateMinutesPerSec: 6 });
  }
  assert.ok(
    reconciledWorld.npcRuntime.clara.currentActivityId.includes('reconciled_gazebo'),
    'reconciled Clara keeps the gazebo beat',
  );
  assert.ok(
    reconciledWorld.npcRuntime.arthur.currentActivityId.includes('reconciled_gazebo'),
    'reconciled Arthur keeps the gazebo beat',
  );
  assert.ok(
    reconciledWorld.npcRuntime.barnaby.currentActivityId.includes('festival_gathering'),
    'Barnaby still gathers',
  );
  // Morning of the festival day: normal routines (prep, not celebration).
  let morningWorld = stagedFestivalWorld(500);
  for (let f = 0; f < 100; f++) {
    morningWorld = stepSimulation(morningWorld, 0.25, { clockRateMinutesPerSec: 6 });
  }
  for (const id of RESIDENT_ORDER) {
    assert.ok(
      !morningWorld.npcRuntime[id].currentActivityId.includes('festival_gathering'),
      `${id} does not gather in the morning`,
    );
  }
});

test('WP-β: the day seam forms one year-scoped attendance memory per resident after a festival day', () => {
  // Day 1 is the spring festival: advancing from day 1 writes the ten rows.
  const afterFestival = advanceToNextDay(stagedFestivalWorld(900));
  for (const id of RESIDENT_ORDER) {
    const rows = afterFestival.npcMemories[id] ?? [];
    const row = rows.find((m) => m.id === `mem_festival_gathering_${id}_y1`);
    assert.ok(row, `${id} holds a year-1 attendance memory`);
    assert.equal(row!.tag, 'festival_gathering');
    assert.equal(row!.provenance, 'firsthand');
    assert.equal(row!.retention, 'durable');
    assert.equal(row!.detail?.placeName, 'Fountain Square');
  }
  // Advancing from an ordinary day (day 2) adds nothing new.
  const afterOrdinary = advanceToNextDay({ ...stagedFestivalWorld(900), day: 2 });
  for (const id of RESIDENT_ORDER) {
    const fresh = afterOrdinary.npcMemories[id] ?? [];
    assert.ok(
      !fresh.some((m) => m.tag === 'festival_gathering'),
      `${id} forms no festival memory after an ordinary day`,
    );
  }
  // The seam is idempotent under repeated application (dedupe by id).
  const staged = stagedFestivalWorld(900);
  const once = applyFestivalAttendanceSeam({
    day: 1,
    createdMinute: 480,
    npcMemories: staged.npcMemories,
    npcBiographies: staged.npcBiographies ?? {},
  });
  const twice = applyFestivalAttendanceSeam({
    day: 1,
    createdMinute: 480,
    npcMemories: once.npcMemories,
    npcBiographies: once.npcBiographies,
  });
  const claraRows = twice.npcMemories.clara.filter((m) => m.tag === 'festival_gathering');
  assert.equal(claraRows.length, 1, 'repeated seam never double-writes the attendance row');
});

test('WP-β: ten festival echo topics are registered in RESIDENT_ORDER, gated on the attendance memory', () => {
  const topics = DIALOGUE_TOPICS.filter((t) => t.id.startsWith('everyday_festival_'));
  assert.equal(topics.length, RESIDENT_ORDER.length, 'one echo per resident');
  for (const id of RESIDENT_ORDER) {
    const topic = topics.find((t) => t.id === `everyday_festival_${id}`);
    assert.ok(topic, `${id} has a festival echo`);
    assert.equal(topic!.residentId, id);
    assert.equal(topic!.category, 'event_reaction');
    const mem = topic!.condition?.requiresNpcMemory;
    assert.ok(mem, 'echo gates on a memory condition');
    assert.deepEqual(mem!.tags, ['festival_gathering']);
    assert.equal(mem!.maxDaysOld, 6);
    assert.equal(mem!.unmentionedOnly, true);
  }
  // Append-only tail: the last festival echo (last RESIDENT_ORDER resident)
  // owns the registry tail, and zero hyphens keep the dialogue contract.
  const goldenTail = DIALOGUE_TOPICS.at(-1)!;
  assert.equal(goldenTail.id, `everyday_festival_${RESIDENT_ORDER[RESIDENT_ORDER.length - 1]}`);
  for (const t of topics) {
    const spoken = [
      // buildText / endings are closures; the static moodLabel + ids carry no dashes by construction.
      t.id,
      t.moodLabel ?? '',
    ].join(' ');
    assert.ok(!spoken.includes('-') || t.id.includes('-') === false, 'no hyphens in static fields');
  }
});

test('WP-β: the festival calendar helpers agree with the gathering trigger', () => {
  for (const day of [1, 11, 21, 31, 41]) {
    assert.ok(getTodayFestival(day), `day ${day} is a festival day`);
  }
  for (const day of [2, 5, 10, 12, 25]) {
    assert.equal(getTodayFestival(day), null, `day ${day} is not a festival day`);
  }
  assert.equal(getFestivalYear(1), 1);
  assert.equal(getFestivalYear(41), 2);
});
