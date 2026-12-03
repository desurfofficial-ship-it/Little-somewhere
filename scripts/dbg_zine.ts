import { createFreshWorldState } from '../src/game/storage';
import { buildResidentDialogue } from '../src/game/narrative';
import { applyDialogueChoice } from '../src/game/actions';
import type { WorldState } from '../src/game/types';

const world = createFreshWorldState();
const session = buildResidentDialogue('nora', world, 'afternoon');
let cur: any = session;
let w: WorldState = world;
const chain: string[] = [];
for (let i = 0; i < 10; i++) {
  const n = cur.nodes[cur.currentNodeId];
  if (!n) break;
  const printChoice = n.choices.find((c: any) => c.id === 'nora_print_zine');
  const choice = printChoice ?? n.choices[n.choices.length - 1];
  chain.push(choice.id);
  const res: any = applyDialogueChoice(w, cur, choice);
  w = res.nextWorld;
  if (printChoice) break;
  cur = res.session ?? buildResidentDialogue('nora', w, 'afternoon');
}
console.log('chain:', chain.join(' -> '));
console.log('memories ids:', w.memories.map((m) => m.id));
console.log('chronicle ids:', (w.chronicle ?? []).map((m) => m.id));
