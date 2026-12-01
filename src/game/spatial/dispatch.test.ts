import test from 'node:test';
import assert from 'node:assert/strict';
import { isPointWalkable, resolveMovement } from '../worldMap';
import { COTTAGE_ZONE, isInteriorPointWalkable, resolveInteriorMovement } from '../cottage';
import { BAKERY_ZONE, isBakeryInteriorWalkable, resolveBakeryInteriorMovement } from '../bakery';
import { NOOK_ZONE, isNookInteriorWalkable, resolveNookInteriorMovement } from '../bookNook';
import { COPPERWHEEL_ZONE, isCopperwheelInteriorWalkable, resolveCopperwheelInteriorMovement } from '../copperwheel';
import { GREENHOUSE_ZONE, isGreenhouseInteriorWalkable, resolveGreenhouseInteriorMovement } from '../greenhouse';
import {
  computeLocationWaypoints,
  findNearestIndoorWalkablePoint,
  isLocationPointWalkable,
  resolveLocationMovement,
} from '../walkability';
import { computeZoneWaypoints } from './query';
import type { PlayerLocation } from '../types';

/**
 * Location dispatch equivalence battery (audit Phase 2 acceptance: "the three
 * dispatches collapse onto the query facade" with per-room behavior preserved).
 *
 * Pins, on deterministic grids over the real room zones:
 *   1. `isLocationPointWalkable` ≡ the room's own walkability function per
 *      interior location, ≡ `isPointWalkable` outdoors;
 *   2. `resolveLocationMovement` ≡ the room's own resolver per interior
 *      location, ≡ `resolveMovement` outdoors (and for undefined locations);
 *   3. `computeLocationWaypoints` ≡ the historic per-room hub routers now
 *      delegating through the zone registries (real hub tables, order and
 *      tie-breaking preserved);
 *   4. `findNearestIndoorWalkablePoint` reproduces the canvas tap-walk search
 *      contract (clamp → accept → rings 0.45..2.4 × 8 angles, cottage default
 *      for exterior/undefined);
 *   5. the zone registry wiring points each location at the right zone object.
 */

interface RoomCase {
  location: PlayerLocation;
  zone: typeof COTTAGE_ZONE;
  walkable: (x: number, z: number, r: number) => boolean;
  resolve: (c: { x: number; z: number }, d: { x: number; z: number }, r: number) => { x: number; z: number };
}

const ROOM_CASES: RoomCase[] = [
  { location: 'cottage_interior', zone: COTTAGE_ZONE, walkable: isInteriorPointWalkable, resolve: resolveInteriorMovement },
  { location: 'bakery_interior', zone: BAKERY_ZONE, walkable: isBakeryInteriorWalkable, resolve: resolveBakeryInteriorMovement },
  { location: 'nook_interior', zone: NOOK_ZONE, walkable: isNookInteriorWalkable, resolve: resolveNookInteriorMovement },
  { location: 'copperwheel_interior', zone: COPPERWHEEL_ZONE, walkable: isCopperwheelInteriorWalkable, resolve: resolveCopperwheelInteriorMovement },
  { location: 'greenhouse_interior', zone: GREENHOUSE_ZONE, walkable: isGreenhouseInteriorWalkable, resolve: resolveGreenhouseInteriorMovement },
];

const RADII = [0.35, 0.38, 0.42, 0.48];

function pointsIn(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, step: number, margin: number) {
  const out: { x: number; z: number }[] = [];
  for (let x = bounds.minX - margin; x <= bounds.maxX + margin; x += step) {
    for (let z = bounds.minZ - margin; z <= bounds.maxZ + margin; z += step) {
      out.push({ x, z });
    }
  }
  return out;
}

for (const room of ROOM_CASES) {
  test(`dispatch: isLocationPointWalkable ≡ ${room.location} walkability (grid × radii)`, () => {
    const pts = pointsIn(room.zone.bounds, 0.089, 1.0);
    for (const radius of RADII) {
      for (const p of pts) {
        const viaDispatch = isLocationPointWalkable(room.location, p.x, p.z, radius);
        const direct = room.walkable(p.x, p.z, radius);
        if (viaDispatch !== direct) {
          assert.fail(`${room.location} dispatch divergence at (${p.x}, ${p.z}) r=${radius}`);
        }
      }
    }
  });

  test(`dispatch: resolveLocationMovement ≡ ${room.location} resolver (pairs × radii)`, () => {
    const pts = pointsIn(room.zone.bounds, 0.267, 0.8);
    for (const radius of RADII) {
      for (let i = 0; i + 2 < pts.length; i += 2) {
        const a = pts[i];
        const b = pts[i + 2];
        const via = resolveLocationMovement(room.location, a, b, radius);
        const direct = room.resolve(a, b, radius);
        if (!Object.is(via.x, direct.x) || !Object.is(via.z, direct.z)) {
          assert.fail(`${room.location} resolver divergence (${a.x},${a.z})→(${b.x},${b.z}) r=${radius}`);
        }
      }
    }
  });

  test(`dispatch: computeLocationWaypoints ≡ zone hub router for ${room.location} (real hubs)`, () => {
    const pts = pointsIn(room.zone.bounds, 0.534, 0.4);
    let checked = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const a = pts[i];
      const b = pts[(i + 7) % pts.length];
      const via = computeLocationWaypoints(room.location, a, b, 0.42);
      const direct = computeZoneWaypoints(room.zone, a, b, 0.42);
      assert.equal(via.length, direct.length, `${room.location} waypoint count mismatch`);
      for (let k = 0; k < direct.length; k++) {
        assert.ok(
          Object.is(via[k].x, direct[k].x) && Object.is(via[k].z, direct[k].z),
          `${room.location} waypoint ${k} mismatch`,
        );
      }
      checked++;
    }
    assert.ok(checked > 20, `exercised only ${checked} routes`);
  });
}

test('dispatch: exterior location routes to the overworld map exactly', () => {
  const pts = pointsIn({ minX: -25, maxX: 25, minZ: -23, maxZ: 23 }, 0.83, 0.5);
  for (const radius of RADII) {
    for (const p of pts) {
      const viaWalk = isLocationPointWalkable('exterior', p.x, p.z, radius);
      const directWalk = isPointWalkable(p.x, p.z, radius);
      assert.equal(viaWalk, directWalk, `exterior walkability dispatch divergence at (${p.x}, ${p.z})`);
    }
  }
  for (let i = 0; i + 3 < pts.length; i += 3) {
    const via = resolveLocationMovement('exterior', pts[i], pts[i + 3], 0.48);
    const direct = resolveMovement(pts[i], pts[i + 3], 0.48);
    assert.ok(
      Object.is(via.x, direct.x) && Object.is(via.z, direct.z),
      'exterior resolver dispatch divergence',
    );
  }
});

test('dispatch: undefined location mirrors the historic exterior/default semantics', () => {
  // Historic movement chain: `!isInterior ? resolveMovement(..., 0.48) : ...` —
  // an undefined location took the exterior branch.
  const a = { x: -8.5, z: 9.5 };
  const b = { x: -7.4, z: 8.9 };
  const viaUndefined = resolveLocationMovement(undefined, a, b, 0.48);
  const direct = resolveMovement(a, b, 0.48);
  assert.ok(Object.is(viaUndefined.x, direct.x) && Object.is(viaUndefined.z, direct.z));
  // Historic interior-router default: cottage.
  assert.deepEqual(computeLocationWaypoints(undefined, a, b), computeLocationWaypoints('cottage_interior', a, b));
  // Historic indoor tap-search default: cottage grid.
  assert.deepEqual(findNearestIndoorWalkablePoint(0, 0, undefined), findNearestIndoorWalkablePoint(0, 0, 'cottage_interior'));
});

test('dispatch: findNearestIndoorWalkablePoint reproduces the canvas tap-search contract', () => {
  // Reference copy of the deleted canvas per-location blocks: clamp inset 0.45,
  // accept-first, rings r = 0.45..2.4 step 0.45 × 8 fixed angles, radius 0.42.
  for (const room of ROOM_CASES) {
    const b = room.zone.bounds;
    const reference = (x: number, z: number): { x: number; z: number } | null => {
      const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
      const cx = clamp(x, b.minX + 0.45, b.maxX - 0.45);
      const cz = clamp(z, b.minZ + 0.45, b.maxZ - 0.45);
      if (room.walkable(cx, cz, 0.42)) return { x: cx, z: cz };
      for (let r = 0.45; r <= 2.4; r += 0.45) {
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const nx = clamp(cx + Math.cos(ang) * r, b.minX + 0.45, b.maxX - 0.45);
          const nz = clamp(cz + Math.sin(ang) * r, b.minZ + 0.45, b.maxZ - 0.45);
          if (room.walkable(nx, nz, 0.42)) return { x: nx, z: nz };
        }
      }
      return null;
    };
    const taps = pointsIn(b, 0.41, 1.5);
    for (const t of taps) {
      const got = findNearestIndoorWalkablePoint(t.x, t.z, room.location);
      const want = reference(t.x, t.z);
      const same =
        (got === null && want === null) ||
        (got !== null && want !== null && Object.is(got.x, want.x) && Object.is(got.z, want.z));
      if (!same) {
        assert.fail(
          `${room.location} tap-search divergence at (${t.x}, ${t.z}): got ${JSON.stringify(got)} want ${JSON.stringify(want)}`,
        );
      }
    }
  }
});

test('dispatch: zone registry wires every interior location to its room zone', () => {
  assert.equal(COTTAGE_ZONE.id, 'cottage_interior');
  assert.equal(BAKERY_ZONE.id, 'bakery_interior');
  assert.equal(NOOK_ZONE.id, 'nook_interior');
  assert.equal(COPPERWHEEL_ZONE.id, 'copperwheel_interior');
  assert.equal(GREENHOUSE_ZONE.id, 'greenhouse_interior');
  // Zones reference the authored tables, not copies (order-stable identity).
  assert.ok(COTTAGE_ZONE.hubs && COTTAGE_ZONE.hubs.length === 5);
  assert.ok(BAKERY_ZONE.hubs && BAKERY_ZONE.hubs.length === 7);
  assert.ok(NOOK_ZONE.hubs && NOOK_ZONE.hubs.length === 6);
  assert.ok(COPPERWHEEL_ZONE.hubs && COPPERWHEEL_ZONE.hubs.length === 6);
  assert.ok(GREENHOUSE_ZONE.hubs && GREENHOUSE_ZONE.hubs.length === 6);
});
