import { createNpcMemoryEntry, recordNpcMemoryInPlace, enforceResidentMemoryCapInPlace, computeRetentionScore, MAX_NPC_MEMORIES_PER_RESIDENT } from '../src/game/memories';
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
// Manually fill to overflow and watch the eviction decisions
for (let i = 0; i < MAX_NPC_MEMORIES_PER_RESIDENT; i++) {
  list.unshift(memory(`filler_${i}`, `filler_tag_${String(i).padStart(2, '0')}`, { importance: 2 + (i % 2), createdDay: 2 + i }));
}
console.log('before cap:', list.length, list.map(m => `${m.id}:${computeRetentionScore(m, 16).toFixed(2)}`));
enforceResidentMemoryCapInPlace(list, 16, bios, 'clara');
console.log('after cap:', list.length);
console.log('bios:', JSON.stringify(bios.clara));
