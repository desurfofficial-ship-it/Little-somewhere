import { createNpcMemoryEntry, recordNpcMemoryInPlace, MAX_NPC_MEMORIES_PER_RESIDENT } from '../src/game/memories';
import type { NpcMemoryEntry, ResidentBiography } from '../src/game/types';

function memory(id: string, tag: string, opts: any = {}): NpcMemoryEntry {
  return createNpcMemoryEntry({
    id, eventId: id, tag, category: 'interaction', subjectPlayer: true,
    subjectResidents: ['clara'], provenance: 'firsthand', sourceKind: 'participant',
    createdDay: opts.createdDay ?? 1, createdMinute: 540,
    importance: opts.importance ?? 3, retention: opts.retention ?? 'durable',
    valence: 'warm', emotionalWeight: 60,
  });
}
const bios: Record<string, ResidentBiography> = {};
const list: NpcMemoryEntry[] = [];
const holder: any = { clara: list };
recordNpcMemoryInPlace(holder, 'clara', memory('evict_test', 'gift_received', { importance: 4 }), 1, bios);
for (let i = 0; i < MAX_NPC_MEMORIES_PER_RESIDENT + 5; i++) {
  recordNpcMemoryInPlace(holder, 'clara', memory(`filler_${i}`, `filler_tag_${String(i).padStart(2, '0')}`, { importance: 2 + (i % 2), createdDay: 2 + i }), 2 + i, bios);
}
console.log('list len:', list.length, 'evict in list:', list.some(m => m.id === 'evict_test'));
console.log('bios:', JSON.stringify(bios.clara));
console.log('first ids:', list.slice(0, 6).map(m => m.id));
