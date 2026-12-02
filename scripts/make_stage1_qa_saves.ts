/**
 * Stage 1 QA save generator — Seasonal Rhythm & World Integrity evidence suite.
 *
 * Produces deterministic WorldState v13 saves for the browser gameplay
 * validation pass (docs/MASTER-ROADMAP.md §8 Stage 1; WORKLOG Entry 097):
 *
 *   spring5 | summer15 | autumn25 | winter35 — mid-season afternoons with the
 *       cast met, for seasonal world + resident-routine evidence;
 *   festival_y2 — day 41 (Year-2 spring opener) carrying the Year-1 legacy
 *       attendance flag + legacy memory row, for the multi-year festival E2E;
 *   sora_ready — afternoon, Sora met at friendly/50 with the brewedChamomileTea
 *       trust beat done, for the LR-7 invitation lifecycle;
 *   toby_ready — golden, Toby met at friendly/50 with the foundBrassClapper
 *       trust beat done, for the LR-8 invitation lifecycle;
 *   mobile_festival — 390x844 layout sweep on the Year-2 festival day.
 *
 * Usage: npx tsx scripts/make_stage1_qa_saves.ts <mode> > /tmp/save.json
 */
import { createFreshWorldState, serializeWorldState } from '../src/game/storage';
import { getTimePhase } from '../src/game/time';
import { isPointWalkable } from '../src/game/worldMap';
import type { SeasonType, WorldState } from '../src/game/types';

const mode = process.argv[2] ?? '';

function seasonAfternoon(day: number, season: SeasonType): WorldState {
  const world = createFreshWorldState();
  world.day = day;
  world.season = season;
  world.minuteOfDay = 780; // 1:00 PM — afternoon (getTimePhase verifies below)
  world.playerPos = { x: 0.4, z: 5.4 }; // central plaza walkable staging spot
  world.playerFacing = Math.PI;
  world.exteriorPlayerPos = { ...world.playerPos };
  world.exteriorPlayerFacing = Math.PI;
  // Meet the cast so People cards, greetings and invitation gates are live.
  // Reliability 30 clears the greeting-bubble floor (getGreetingBubbleText
  // requires reliability >= 20) for the runtime seasonal-greeting evidence.
  for (const id of ['clara', 'arthur', 'mina', 'jun', 'barnaby', 'sora', 'toby', 'nora', 'pip', 'rowan'] as const) {
    world.residents[id].met = true;
    world.playerRelations[id] = {
      ...world.playerRelations[id],
      affinity: Math.max(world.playerRelations[id].affinity, 30),
      reliability: Math.max(world.playerRelations[id].reliability ?? 0, 30),
    };
  }
  if (getTimePhase(world.minuteOfDay) !== 'afternoon') {
    throw new Error('season saves must stage the afternoon phase');
  }
  return world;
}

let world: WorldState;
switch (mode) {
  case 'spring5':
    world = seasonAfternoon(5, 'spring');
    break;
  case 'summer15':
    world = seasonAfternoon(15, 'summer');
    break;
  case 'summer16':
    // Day 16 = the (day + soraIndex) % 3 === 0 slot of the deterministic
    // seasonal-greeting cadence (index 8 + 16 = 24), and Sora's summer
    // seasonal anchor stages her OUTDOORS at Mirror Pond Bridge — so the
    // runtime bubble doubles as seasonal-location evidence.
    world = seasonAfternoon(16, 'summer');
    break;
  case 'autumn25':
    world = seasonAfternoon(25, 'autumn');
    break;
  case 'winter35':
    world = seasonAfternoon(35, 'winter');
    break;
  case 'festival_y2':
  case 'mobile_festival': {
    world = seasonAfternoon(41, 'spring');
    world.minuteOfDay = 540; // 9:00 AM, morning festival day
    if (getTimePhase(world.minuteOfDay) !== 'morning') throw new Error('festival save must stage morning');
    // Year-1 legacy attendance shape (old-save compatibility evidence):
    // the permanent legacy flag + the legacy memory row from last year.
    world.sideFlags = { ...world.sideFlags, festivalSpringBlossom: true };
    world.memories = [
      {
        id: 'mem_festival_spring_blossom_festival',
        day: 1,
        phase: 'morning',
        title: 'The Spring Blossom Festival',
        summary: 'Last year the lane hung paper lanterns between the crabapple trees and everyone brought something sweet to share.',
      },
      ...world.memories,
    ];
    world.playerRelations.clara = { ...world.playerRelations.clara, affinity: 20 };
    break;
  }
  case 'sora_ready': {
    world = seasonAfternoon(5, 'spring');
    world.sideFlags = { ...world.sideFlags };
    // The trust beat that precedes Sora's offer (StoryFlag on world.flags).
    (world.flags as Record<string, boolean>).brewedChamomileTea = true;
    world.playerRelations.sora = { ...world.playerRelations.sora, affinity: 50 };
    world.residents.sora.met = true;
    break;
  }
  case 'toby_ready': {
    world = seasonAfternoon(5, 'spring');
    world.minuteOfDay = 1080; // 6:00 PM — golden (getTimePhase verifies below)
    if (getTimePhase(world.minuteOfDay) !== 'golden') throw new Error('toby save must stage golden');
    (world.flags as Record<string, boolean>).foundBrassClapper = true;
    world.playerRelations.toby = { ...world.playerRelations.toby, affinity: 50 };
    world.residents.toby.met = true;
    // Settle the simulation to golden so the SAVED runtime is already parked
    // at Toby's golden activity position. Without this the save carries a
    // morning-built runtime that immediately re-selects at load and walks
    // away, racing the browser interact prompt (QA flake fix).
    const { stepSimulation } = await import('../src/game/simulation');
    let stepped: WorldState = world;
    for (let f = 0; f < 100; f++) {
      stepped = stepSimulation(stepped, 0.25, { clockRateMinutesPerSec: 6 });
      if (stepped.minuteOfDay >= 1080) break;
    }
    world = stepped;
    if (getTimePhase(world.minuteOfDay) !== 'golden') throw new Error('settle overshot golden');
    break;
  }
  default:
    throw new Error(`unknown mode: ${mode} (use spring5|summer15|autumn25|winter35|festival_y2|mobile_festival|sora_ready|toby_ready)`);
}

// Defense-in-depth: the staging spot must be walkable or every downstream
// browser check would be measuring a stuck player.
if (
  world.playerLocation === 'exterior' &&
  !isPointWalkable(world.playerPos.x, world.playerPos.z, 0.38)
) {
  throw new Error(`staging spot (${world.playerPos.x}, ${world.playerPos.z}) is not walkable`);
}

console.log(serializeWorldState(world));
