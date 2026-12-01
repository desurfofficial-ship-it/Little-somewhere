/**
 * Golden ground-height capture (audit Phase 3 / Workstream B companion tool).
 *
 * Reproduces the `GROUND_GOLDEN` fixture embedded in
 * `src/game/spatial/ground.test.ts`: a deterministic grid of world points
 * (footbridge deck + approaches, Foxglove Rise deck/ramp + surroundings, and
 * a world sprinkle across the cobble network, meadow and boundaries) run
 * through the LIVE `worldMap.getGroundHeightAt`, printed as a TypeScript
 * array literal.
 *
 * The committed fixture in ground.test.ts was captured from the
 * pre-consolidation implementation (hard-coded if-regions) and asserted
 * byte-equal against the delegated `GROUND_PATCHES` table. Regenerate this
 * fixture ONLY when ground authoring deliberately changes (new patch, moved
 * boundary, re-authored cobble heights) — rerun:
 *
 *   npx tsx scripts/capture_ground_golden.ts > /tmp/ground-golden.ts
 *
 * then splice the printed block into ground.test.ts and review the diff
 * hunk-by-hunk; every changed row is a deliberate gameplay-visible height
 * change and needs its own justification. Note the baseline rows (meadow =
 * 0, plaza slabs = 0.05) pin the untouched `getCobbleSurfaceHeight` fallback
 * too — the patch table must keep delegating to it unchanged.
 */
import { getGroundHeightAt } from '../src/game/worldMap';

function r2(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const pts: [number, number][] = [];
// Bridge deck + approaches
for (let x = -5.0; x <= -1.4; x += 0.11) {
  for (let z = 11.6; z <= 16.4; z += 0.11) {
    pts.push([r2(x), r2(z)]);
  }
}
// Foxglove Rise deck + ramp + surroundings
for (let x = 20.0; x <= 23.0; x += 0.11) {
  for (let z = 16.2; z <= 20.7; z += 0.11) {
    pts.push([r2(x), r2(z)]);
  }
}
// World sprinkle (cobble network, meadow, boundaries)
for (let x = -24.5; x <= 24.5; x += 1.3) {
  for (let z = -22.0; z <= 22.0; z += 1.3) {
    pts.push([r2(x), r2(z)]);
  }
}

console.log('const GROUND_GOLDEN: [number, number, number][] = [');
for (const [x, z] of pts) {
  console.log(`  [${x}, ${z}, ${getGroundHeightAt(x, z)}],`);
}
console.log('];');
console.log(`// ${pts.length} samples`);
