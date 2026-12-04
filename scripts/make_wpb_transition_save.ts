import { createFreshWorldState } from '../src/game/storage';
import { getTimePhase } from '../src/game/time';
import type { WorldState } from '../src/game/types';

// WP-B transition evidence save: spring day 10 afternoon INSIDE the cottage,
// staged at the Patchwork Quilt Bed so the in-UI "Rest Until Morning" flow
// advances day 10 (spring) -> day 11 (summer) in the SAME canvas session —
// the live atomic-flip evidence through the real applier.
const world: WorldState = createFreshWorldState();
world.day = 10;
world.season = 'spring';
world.minuteOfDay = 780; // 1:00 PM afternoon
world.playerLocation = 'cottage_interior';
world.playerPos = { x: -3.4, z: 1.7 };
world.playerFacing = Math.PI * 0.75;
world.exteriorPlayerPos = { x: 0.4, z: 5.4 };
world.exteriorPlayerFacing = Math.PI;
for (const id of ['clara', 'arthur', 'mina', 'jun', 'barnaby', 'sora', 'toby', 'nora', 'pip', 'rowan'] as const) {
  world.residents[id].met = true;
  world.playerRelations[id] = {
    ...world.playerRelations[id],
    affinity: Math.max(world.playerRelations[id].affinity, 30),
    reliability: Math.max(world.playerRelations[id].reliability ?? 0, 30),
  };
}
if (getTimePhase(world.minuteOfDay) !== 'afternoon') throw new Error('must stage afternoon');
console.log(JSON.stringify(world));
