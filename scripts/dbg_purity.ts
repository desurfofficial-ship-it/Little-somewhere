import { createFreshWorldState } from '../src/game/storage';
import { stepSimulation } from '../src/game/simulation';
import type { WorldState } from '../src/game/types';

// Replicate the R1-S-02 malformed fixture shape
const base = createFreshWorldState();
const fixture: WorldState = {
  ...base,
  residents: { ...base.residents, jun: { ...base.residents.jun, trust: 1 } },
};
const before = JSON.stringify(fixture);
stepSimulation(fixture, 0.2);
const after = JSON.stringify(fixture);
console.log('identical:', before === after);
if (before !== after) {
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    if (before[i] !== after[i]) {
      console.log('first divergence at', i);
      console.log('before:', before.slice(Math.max(0, i - 80), i + 120));
      console.log('after :', after.slice(Math.max(0, i - 80), i + 120));
      break;
    }
  }
}
