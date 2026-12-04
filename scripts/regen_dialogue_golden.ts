// scripts/regen_dialogue_golden.ts
// Regenerate scripts/dialogue-topics-golden.json from the live registry.
// The golden is { count, topics: [{ index, id, residentId, category,
// priority, historyScope, condition }] } in registry order (dialogueRegistry
// test contract). Run: npx tsx scripts/regen_dialogue_golden.ts
import { writeFileSync } from 'node:fs';
import { DIALOGUE_TOPICS } from '../src/game/dialogue';

const topics = DIALOGUE_TOPICS.map((t, index) => ({
  index,
  id: t.id,
  residentId: t.residentId,
  category: t.category,
  priority: t.priority,
  historyScope: t.historyScope ?? null,
  condition: t.condition ?? null,
}));

const payload = { count: topics.length, topics };
writeFileSync(
  new URL('../scripts/dialogue-topics-golden.json', import.meta.url),
  `${JSON.stringify(payload, null, 1)}\n`,
);
console.log(`golden regenerated: ${topics.length} topics`);
