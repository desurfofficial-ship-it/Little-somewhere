import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOX_OBSTACLES,
  CIRCLE_OBSTACLES,
  WORLD_BOUNDS,
  isPointWalkable,
  resolveMovement,
} from '../worldMap';
import { COTTAGE_BOUNDS, COTTAGE_INTERIOR_OBSTACLES, isInteriorPointWalkable, resolveInteriorMovement } from '../cottage';
import { BAKERY_BOUNDS, BAKERY_INTERIOR_OBSTACLES, isBakeryInteriorWalkable, resolveBakeryInteriorMovement } from '../bakery';
import { NOOK_BOUNDS, NOOK_INTERIOR_OBSTACLES, isNookInteriorWalkable, resolveNookInteriorMovement } from '../bookNook';
import { COPPERWHEEL_BOUNDS, COPPERWHEEL_INTERIOR_OBSTACLES, isCopperwheelInteriorWalkable, resolveCopperwheelInteriorMovement } from '../copperwheel';
import { GREENHOUSE_BOUNDS, GREENHOUSE_INTERIOR_OBSTACLES, isGreenhouseInteriorWalkable, resolveGreenhouseInteriorMovement } from '../greenhouse';
import { PLAYER_RADIUS, NPC_RADIUS, INTERIOR_RADIUS, SpatialZone } from './schema';
import { walkablePoint, resolveZoneMovement, segmentClear, computeZoneWaypoints } from './query';

/**
 * Golden differential probes — the consolidation equivalence proof
 * (JoltPhysics.js Integration & Collision Architecture Audit, 2026-11-30,
 * Phases 0–2; test strategy §15.1 "golden differential probes").
 *
 * Deterministic grids of world points and movement segments, run through BOTH
 * the live consumer functions (exterior `worldMap`, five interior modules)
 * AND the `spatial/query.ts` kernels over zones built from the very same
 * authored tables. Every verdict must be BYTE-EQUAL (no tolerance, no
 * epsilon): while the rooms keep their own implementations these probes
 * prove the kernels are faithful replicas; once the rooms delegate (Phase 2)
 * they keep proving the delegation stays transparent.
 *
 * The historic per-room spatial batteries (cottage/bakery/nook/copperwheel/
 * greenhouse + bakerySpatial + seating + player tests) are the behavioral
 * belt and run unmodified alongside these probes.
 */

const PROBE_RADII = [0.35, NPC_RADIUS, INTERIOR_RADIUS, PLAYER_RADIUS];

/** Deterministic grid points covering a bounds rect plus an out-of-margin ring. */
function* gridPoints(
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  step: number,
  margin: number,
): Generator<{ x: number; z: number }> {
  for (let x = bounds.minX - margin; x <= bounds.maxX + margin; x += step) {
    for (let z = bounds.minZ - margin; z <= bounds.maxZ + margin; z += step) {
      yield { x, z };
    }
  }
}

function collectPoints(
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  step: number,
  margin: number,
): { x: number; z: number }[] {
  return Array.from(gridPoints(bounds, step, margin));
}

interface RoomSpec {
  id: string;
  zone: SpatialZone;
  walkable: (x: number, z: number, r: number) => boolean;
  resolve: (c: { x: number; z: number }, d: { x: number; z: number }, r: number) => { x: number; z: number };
  hasHubs: boolean;
}

const EXTERIOR_ZONE: SpatialZone = {
  id: 'exterior',
  bounds: WORLD_BOUNDS,
  boxes: BOX_OBSTACLES,
  circles: CIRCLE_OBSTACLES,
};

const ROOMS: RoomSpec[] = [
  {
    id: 'cottage',
    zone: { id: 'cottage_interior', bounds: COTTAGE_BOUNDS, boxes: COTTAGE_INTERIOR_OBSTACLES },
    walkable: isInteriorPointWalkable,
    resolve: resolveInteriorMovement,
    hasHubs: true,
  },
  {
    id: 'bakery',
    zone: { id: 'bakery_interior', bounds: BAKERY_BOUNDS, boxes: BAKERY_INTERIOR_OBSTACLES },
    walkable: isBakeryInteriorWalkable,
    resolve: resolveBakeryInteriorMovement,
    hasHubs: true,
  },
  {
    id: 'nook',
    zone: { id: 'nook_interior', bounds: NOOK_BOUNDS, boxes: NOOK_INTERIOR_OBSTACLES },
    walkable: isNookInteriorWalkable,
    resolve: resolveNookInteriorMovement,
    hasHubs: true,
  },
  {
    id: 'copperwheel',
    zone: { id: 'copperwheel_interior', bounds: COPPERWHEEL_BOUNDS, boxes: COPPERWHEEL_INTERIOR_OBSTACLES },
    walkable: isCopperwheelInteriorWalkable,
    resolve: resolveCopperwheelInteriorMovement,
    hasHubs: true,
  },
  {
    id: 'greenhouse',
    zone: { id: 'greenhouse_interior', bounds: GREENHOUSE_BOUNDS, boxes: GREENHOUSE_INTERIOR_OBSTACLES },
    walkable: isGreenhouseInteriorWalkable,
    resolve: resolveGreenhouseInteriorMovement,
    hasHubs: true,
  },
];

test('named radius constants pin the three live collision profiles', () => {
  assert.equal(PLAYER_RADIUS, 0.48);
  assert.equal(NPC_RADIUS, 0.38);
  assert.equal(INTERIOR_RADIUS, 0.42);
});

test('probe: exterior point tests byte-equal between worldMap and kernel (grid × 4 radii)', () => {
  // Coarse step keeps the 50×46 u world probe under ~110k evaluations per radius.
  const points = collectPoints(WORLD_BOUNDS, 0.31, 1.0);
  for (const radius of PROBE_RADII) {
    for (const p of points) {
      const live = isPointWalkable(p.x, p.z, radius);
      const kernel = walkablePoint(EXTERIOR_ZONE, p.x, p.z, radius);
      if (live !== kernel) {
        assert.fail(
          `exterior walkability divergence at (${p.x}, ${p.z}) r=${radius}: live=${live} kernel=${kernel}`,
        );
      }
    }
  }
});

test('probe: exterior resolver byte-equal between worldMap and kernel (segment pairs × radii)', () => {
  const points = collectPoints(WORLD_BOUNDS, 0.62, 0.5);
  const pairs: [{ x: number; z: number }, { x: number; z: number }][] = [];
  for (let i = 0; i + 3 < points.length; i += 3) {
    pairs.push([points[i], points[i + 3]]);
    pairs.push([points[i], points[i + 1]]);
  }
  for (const radius of PROBE_RADII) {
    for (const [from, to] of pairs) {
      const live = resolveMovement(from, to, radius);
      const kernel = resolveZoneMovement(EXTERIOR_ZONE, from, to, radius);
      const same =
        Object.is(live.x, kernel.x) && Object.is(live.z, kernel.z);
      if (!same) {
        assert.fail(
          `exterior resolver divergence from(${from.x},${from.z}) to(${to.x},${to.z}) r=${radius}: live=(${live.x},${live.z}) kernel=(${kernel.x},${kernel.z})`,
        );
      }
    }
  }
});

for (const room of ROOMS) {
  test(`probe: ${room.id} point tests byte-equal between room function and kernel (grid × 4 radii)`, () => {
    const points = collectPoints(room.zone.bounds, 0.043, 1.2);
    for (const radius of PROBE_RADII) {
      for (const p of points) {
        const live = room.walkable(p.x, p.z, radius);
        const kernel = walkablePoint(room.zone, p.x, p.z, radius);
        if (live !== kernel) {
          assert.fail(
            `${room.id} walkability divergence at (${p.x}, ${p.z}) r=${radius}: live=${live} kernel=${kernel}`,
          );
        }
      }
    }
  });

  test(`probe: ${room.id} resolver byte-equal between room function and kernel (segment pairs × radii)`, () => {
    const points = collectPoints(room.zone.bounds, 0.129, 0.9);
    const pairs: [{ x: number; z: number }, { x: number; z: number }][] = [];
    for (let i = 0; i + 5 < points.length; i += 5) {
      pairs.push([points[i], points[i + 5]]);
      pairs.push([points[i], points[i + 2]]);
    }
    for (const radius of PROBE_RADII) {
      for (const [from, to] of pairs) {
        const live = room.resolve(from, to, radius);
        const kernel = resolveZoneMovement(room.zone, from, to, radius);
        const same =
          Object.is(live.x, kernel.x) && Object.is(live.z, kernel.z);
        if (!same) {
          assert.fail(
            `${room.id} resolver divergence from(${from.x},${from.z}) to(${to.x},${to.z}) r=${radius}: live=(${live.x},${live.z}) kernel=(${kernel.x},${kernel.z})`,
          );
        }
      }
    }
  });

  test(`probe: ${room.id} segment sampling contract matches kernel (segmentClear)`, () => {
    // Kernel segmentClear replicates the historic private is*SegmentWalkable
    // sampling; verify sampled-vertex agreement across a dense pair set. The
    // historic helpers are module-private, so this probe pins the contract:
    // both must accept exactly when every interior sample (1..steps-1,
    // step ≤ 0.2 u) is walkable under the room's own point test.
    const points = collectPoints(room.zone.bounds, 0.258, 0.6);
    let checked = 0;
    for (let i = 0; i + 1 < points.length && checked < 4000; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      const steps = Math.max(4, Math.ceil(dist / 0.2));
      let expected = true;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        if (!room.walkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, INTERIOR_RADIUS)) {
          expected = false;
          break;
        }
      }
      const actual = segmentClear(room.zone, a, b, INTERIOR_RADIUS);
      if (expected !== actual) {
        assert.fail(
          `${room.id} segmentClear divergence (${a.x},${a.z})→(${b.x},${b.z}): expected=${expected} actual=${actual}`,
        );
      }
      checked++;
    }
  });
}

test('probe: hub router reproduces the historic algorithm on synthetic rooms (order + tie-breaking)', () => {
  // The historic compute*Waypoints live module-privately with per-room hub
  // tables; their behavior is pinned by the unmodified per-room batteries.
  // Here the ROUTER ITSELF is pinned on synthetic zones against a verbatim
  // reference copy of the historic algorithm, including first-hub
  // tie-breaking and the [to] fallback.
  const referenceHistoricRouter = (
    hubs: readonly { x: number; z: number }[],
    walkable: (x: number, z: number) => boolean,
    from: { x: number; z: number },
    to: { x: number; z: number },
  ): { x: number; z: number }[] => {
    const segment = (a: { x: number; z: number }, b: { x: number; z: number }): boolean => {
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      const steps = Math.max(4, Math.ceil(dist / 0.2));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (!walkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
      }
      return true;
    };
    const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) =>
      Math.hypot(a.x - b.x, a.z - b.z);
    if (segment(from, to)) return [to];
    let bestSingle: { x: number; z: number }[] | null = null;
    let bestSingleCost = Infinity;
    for (const hub of hubs) {
      if (!walkable(hub.x, hub.z)) continue;
      if (segment(from, hub) && segment(hub, to)) {
        const cost = d2(from, hub) + d2(hub, to);
        if (cost < bestSingleCost) {
          bestSingleCost = cost;
          bestSingle = [hub, to];
        }
      }
    }
    if (bestSingle) return bestSingle;
    let bestPair: { x: number; z: number }[] | null = null;
    let bestPairCost = Infinity;
    for (const h1 of hubs) {
      if (!walkable(h1.x, h1.z)) continue;
      if (!segment(from, h1)) continue;
      for (const h2 of hubs) {
        if (h1 === h2) continue;
        if (!walkable(h2.x, h2.z)) continue;
        if (segment(h1, h2) && segment(h2, to)) {
          const cost = d2(from, h1) + d2(h1, h2) + d2(h2, to);
          if (cost < bestPairCost) {
            bestPairCost = cost;
            bestPair = [h1, h2, to];
          }
        }
      }
    }
    return bestPair ?? [to];
  };

  // Synthetic room: 11×9 bounded hall, one central blocking slab; hub lattice
  // around it. Every route between random-ish corner pairs must match.
  const zone: SpatialZone = {
    id: 'probe_hall',
    bounds: { minX: -5.5, maxX: 5.5, minZ: -4.5, maxZ: 4.5 },
    boxes: [{ id: 'slab', minX: -1, maxX: 1, minZ: -1, maxZ: 1 }],
    hubs: [
      { x: -2.4, z: -2.4 },
      { x: 2.4, z: -2.4 },
      { x: -2.4, z: 2.4 },
      { x: 2.4, z: 2.4 },
      { x: 0, z: -2.4 },
      { x: 0, z: 2.4 },
      { x: -2.4, z: 0 },
      { x: 2.4, z: 0 },
    ],
  };
  const radius = 0.42;
  const walkable = (x: number, z: number) => walkablePoint(zone, x, z, radius);
  const starts = collectPoints(zone.bounds, 1.1, 0.5);
  let checked = 0;
  for (const from of starts) {
    for (const to of starts) {
      if (!walkable(from.x, from.z) || !walkable(to.x, to.z)) continue;
      const expected = referenceHistoricRouter(zone.hubs!, walkable, from, to);
      const actual = computeZoneWaypoints(zone, from, to, radius);
      assert.equal(
        actual.length,
        expected.length,
        `waypoint count divergence ${from.x},${from.z}→${to.x},${to.z}`,
      );
      for (let k = 0; k < expected.length; k++) {
        assert.ok(
          Object.is(actual[k].x, expected[k].x) && Object.is(actual[k].z, expected[k].z),
          `waypoint ${k} divergence ${from.x},${from.z}→${to.x},${to.z}`,
        );
      }
      checked++;
    }
  }
  assert.ok(checked > 50, `probe exercised ${checked} routes, expected a real lattice`);
});
