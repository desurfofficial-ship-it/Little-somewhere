/**
 * Stage 4 WP-A QA save generator — pursuit chapters browser evidence suite.
 *
 * Produces a deterministic WorldState v15 save for the WP-A browser gameplay
 * evidence pass (spec of record: download/stage4-implementation/02 §5.9 A8):
 *
 *   pursuit_y2 — day 41, Year 2, afternoon. The crafted seam history: the
 *       world advanced through the 40 → 41 year boundary with ALL TEN
 *       residents' stage beats witnessed, so every pursuit turned to stage 1
 *       through the REAL reducer (evaluatePursuitStageTurns), every speaker
 *       carries an unmentioned echo-gate row (pursuit_<id>_stage_1), and the
 *       chronicle holds the ten mem_pursuit_ milestone rows. The cast is met
 *       (friendly band) so People cards and everyday talk are live.
 *
 * Usage: npx tsx scripts/make_wpa_qa_save.ts pursuit_y2 > /tmp/save.json
 */
import { createFreshWorldState, serializeWorldState } from '../src/game/storage';
import { applyPursuitWitness, createInitialResidentPursuits, evaluatePursuitStageTurns } from '../src/game/residentPursuits';
import { RESIDENT_ORDER } from '../src/game/residents';
import { getSeasonForDay } from '../src/game/time';
import type { WorldState } from '../src/game/types';

const mode = process.argv[2] ?? '';

if (mode !== 'pursuit_y2') {
  console.error('usage: npx tsx scripts/make_wpa_qa_save.ts pursuit_y2');
  process.exit(1);
}

const world: WorldState = createFreshWorldState();
world.day = 41;
world.season = getSeasonForDay(41).season;
world.minuteOfDay = 780; // 1:00 PM — afternoon
world.playerPos = { x: 0.4, z: 5.4 }; // central plaza walkable staging spot
world.playerFacing = Math.PI;
world.exteriorPlayerPos = { ...world.playerPos };
world.exteriorPlayerFacing = Math.PI;
// QA fixture discipline (documented in qa_wpa_evidence.sh; mirrors
// encounterEcho.test.ts / sharedVisitEcho.test.ts): quest_milestone (100+)
// and personal_story (76+) bands legitimately outrank the event_reaction
// echo (68+14=82), so the crafted world quiets Arthur's higher-band topics
// (bell quest, Clara reconciliation conflict, workshop-bench arc) for the
// echo-selection evidence. Storyline arcs stay untouched otherwise.
world.flags = {
  ...world.flags,
  heardBellMystery: true,
  foundPostcard: true,
  deliveredPostcard: true,
  bellRestored: true,
  claraArthurReconciled: true,
};
world.sideFlags = { ...world.sideFlags, copperwheelVisited: true };
for (const id of RESIDENT_ORDER) {
  world.residents[id].met = true;
  world.playerRelations[id] = {
    ...world.playerRelations[id],
    affinity: Math.max(world.playerRelations[id].affinity, 30),
    reliability: Math.max(world.playerRelations[id].reliability ?? 0, 30),
  };
}

// Crafted seam history through the REAL reducer: day-40 baseline (all ten at
// stage 0, started at day 40), all beats witnessed on day 40, evaluate the
// 40 → 41 seam. This exercises the exact production path the campaign pins.
const base40: WorldState = {
  ...world,
  day: 40,
  season: getSeasonForDay(40).season,
  residentPursuits: createInitialResidentPursuits(40),
};
let witnessed = base40.residentPursuits;
for (const id of RESIDENT_ORDER) witnessed = applyPursuitWitness(witnessed, id, 40);
const seam = evaluatePursuitStageTurns(
  {
    day: base40.day,
    residentPursuits: witnessed,
    npcMemories: base40.npcMemories,
    npcBiographies: base40.npcBiographies,
    memories: base40.memories,
    chronicle: base40.chronicle,
  },
  41,
);

const finalWorld: WorldState = {
  ...world,
  day: 41,
  season: getSeasonForDay(41).season,
  residentPursuits: seam.residentPursuits,
  npcMemories: seam.npcMemories,
  npcBiographies: seam.npcBiographies,
  memories: seam.memories,
  chronicle: seam.chronicle,
};

console.log(serializeWorldState(finalWorld));
