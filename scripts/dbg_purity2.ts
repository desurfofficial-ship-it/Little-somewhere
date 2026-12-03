import { createFreshWorldState } from '../src/game/storage';
import { stepSimulation } from '../src/game/simulation';
import type { WorldState } from '../src/game/types';

const world: WorldState = createFreshWorldState();
delete (world.residents as Record<string, unknown>).pip;
const inputClaraBio = world.npcBiographies.clara;
console.log('input clara bio ref:', inputClaraBio);
let current: WorldState = world;
for (let i = 0; i < 50; i++) {
  const prevInput = JSON.stringify(world.npcBiographies);
  current = stepSimulation(current, 1 / 60);
  const afterInput = JSON.stringify(world.npcBiographies);
  if (prevInput !== afterInput) {
    console.log(`INPUT MUTATED at frame ${i}`);
    console.log('before:', prevInput.slice(0, 200));
    console.log('after :', afterInput.slice(0, 200));
    console.log('clara bio identity shared:', current.npcBiographies.clara === inputClaraBio);
    break;
  }
}
