import { createFreshWorldState } from '../src/game/storage';
import { recordNpcMemoryInPlace, createNpcMemoryEntry } from '../src/game/memories';
import type { WorldState } from '../src/game/types';

const world: WorldState = createFreshWorldState();
console.log('bios before:', Object.keys(world.npcBiographies));
recordNpcMemoryInPlace(
  world.npcMemories,
  'jun',
  createNpcMemoryEntry({
    id: 'enc_test_jun', eventId: 'enc_test_jun', tag: 'encounter_neighbor_chat',
    category: 'interaction', subjectPlayer: false, subjectResidents: ['toby'],
    provenance: 'firsthand', sourceKind: 'participant',
    createdDay: 1, createdMinute: 690, importance: 2, retention: 'durable',
    valence: 'warm', emotionalWeight: 40,
  }),
  world.day,
  world.npcBiographies,
);
console.log('bios after:', Object.keys(world.npcBiographies));
console.log('jun bio:', JSON.stringify(world.npcBiographies.jun));
