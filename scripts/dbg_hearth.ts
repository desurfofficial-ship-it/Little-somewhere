import { createFreshWorldState } from '../src/game/storage';
import { cookRecipeAction } from '../src/game/actions';

const world = cookRecipeAction({
  ...(createFreshWorldState() as any),
  sideFlags: { ingredientDiscovered_chamomile_blossom: true },
}, 'recipe_chamomile_tea').nextWorld as any;
console.log('memories:', world.memories.map((m: any) => m.id));
console.log('chronicle:', (world.chronicle ?? []).map((m: any) => m.id));
