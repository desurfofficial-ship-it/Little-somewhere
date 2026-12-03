import { createFreshWorldState, serializeWorldState, deserializeWorldState } from '../src/game/storage';
import { stepSimulation } from '../src/game/simulation';

let world = { ...createFreshWorldState(), minuteOfDay: 688 };
for (let f = 0; f < 12; f++) world = stepSimulation(world, 0.25);
console.log('pre-RT bios:', Object.keys(world.npcBiographies));
console.log('jun memories:', (world.npcMemories.jun ?? []).map((m) => `${m.id}:${m.tag}:${m.importance}:${m.retention}`));
const rt = deserializeWorldState(serializeWorldState(world)).state;
console.log('post-RT bios:', Object.keys(rt.npcBiographies));
console.log('jun memories post:', (rt.npcMemories.jun ?? []).map((m) => `${m.id}:${m.tag}:${m.importance}:${m.retention}`));
console.log('jun bio:', JSON.stringify(rt.npcBiographies.jun));
