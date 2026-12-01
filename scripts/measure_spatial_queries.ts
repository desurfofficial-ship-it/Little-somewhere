/**
 * Workstream D measurement — spatial scan efficiency (audit Phase 4/D:
 * "measure first; defer the spatial index until N ≳ 500 or measured cost
 * matters"). This is a standalone benchmark, NOT a test — run with:
 *   npx tsx scripts/measure_spatial_queries.ts
 */
import { isPointWalkable, resolveMovement, getGroundHeightAt } from '../src/game/worldMap';

function bench(label: string, agents: number, ticks: number): void {
  // Deterministic pseudo-scenario: agents orbit fixed legal anchors with
  // small steps, mixing accepted moves, blocked moves and slides.
  const anchors: { x: number; z: number }[] = [];
  for (let i = 0; i < agents; i++) {
    const a = (i / agents) * Math.PI * 2;
    let x = -8.5 + Math.cos(a) * 6;
    let z = 9.5 + Math.sin(a) * 6;
    if (!isPointWalkable(x, z, 0.48)) {
      x = 0;
      z = -6.5;
    }
    anchors.push({ x, z });
  }

  let walkableChecks = 0;
  let resolverCalls = 0;
  const t0 = process.hrtime.bigint();
  for (let tick = 0; tick < ticks; tick++) {
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const ang = tick * 0.05 + i;
      const desired = {
        x: a.x + Math.cos(ang) * 0.38,
        z: a.z + Math.sin(ang) * 0.38,
      };
      const resolved = resolveMovement(a, desired, 0.48);
      anchors[i] = resolved;
      resolverCalls++;
      // Encounter-style proximity scan equivalent (each agent samples a point).
      if (isPointWalkable(desired.x, desired.z, 0.48)) walkableChecks++;
      // Ground lookups ride the same tick (movement rendering + HUD).
      getGroundHeightAt(a.x, a.z);
    }
  }
  const t1 = process.hrtime.bigint();
  const totalMs = Number(t1 - t0) / 1e6;
  const perTickMs = totalMs / ticks;
  console.log(
    `${label}: agents=${agents} ticks=${ticks} total=${totalMs.toFixed(1)}ms ` +
      `perTick=${perTickMs.toFixed(4)}ms budget2ms=${perTickMs < 2 ? 'OK' : 'BREACH'} ` +
      `resolverCalls=${resolverCalls} walkableChecks=${walkableChecks}`,
  );
}

console.log('=== spatial query cost per simulated tick (exterior, N agents) ===');
bench('N=10 ', 10, 2000);
bench('N=30 ', 30, 1000);
bench('N=50 ', 50, 1000);
bench('N=200', 200, 200);
bench('N=500', 500, 100);
