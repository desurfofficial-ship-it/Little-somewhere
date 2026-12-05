import { PlayerLocation, SeatSpot, Vec2 } from './types';
import { COTTAGE_ZONE, computeInteriorWaypoints } from './cottage';
import { BAKERY_SEAT_SPOTS } from './bakery';
import { CW_OCCUPANT_APPROACH_POS } from './copperwheel';
import { NOOK_OCCUPANT_APPROACH_POS, WOODSHOP_OCCUPANT_APPROACH_POS } from './occupancy';
import { isPointWalkable, resolveMovement } from './worldMap';
import { interiorZoneFor } from './spatial/zones';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, type SpatialBox } from './spatial/schema';

/**
 * Location-aware walkability dispatch.
 *
 * Every interior (cottage, greenhouse, bakery, nook, copperwheel) owns its own bounds +
 * obstacle table, so a point is only meaningful against the grid of the room it lies in.
 * The historic stand-up path validated *every* indoor seat with the cottage-only
 * `isInteriorPointWalkable`, which permanently trapped the player at the bakery café
 * chair and the Copperwheel armchair (approach rejected → player left inside the chair
 * collision volume → 0 free movement directions). This dispatcher is the single routing
 * point shared by the movement stand-up path and the explicit sit/stand toggle action.
 *
 * Since the audit Phase 2 consolidation the per-room dispatch is a table lookup in
 * `spatial/zones.ts` over the same zone registries the rooms themselves delegate to —
 * one spatial truth serves player, seats, tap-walk and placement queries.
 *
 * The outdoor (`exterior`) default defers to the overworld map exactly as before.
 */
export function isLocationPointWalkable(
  location: PlayerLocation,
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
  extraInteriorBox?: SpatialBox | null,
): boolean {
  const zone = interiorZoneFor(location);
  if (zone) {
    return walkablePoint(zone, x, z, actorRadius, extraInteriorBox);
  }
  return isPointWalkable(x, z, actorRadius);
}

/**
 * Location-aware movement resolver — the movement-side twin of
 * `isLocationPointWalkable`, collapsing the per-room resolver if-chain that
 * `stepPlayerMovement` used to inline (audit finding 2: three location
 * dispatches, now one routing surface). Exterior/unknown locations resolve
 * against the overworld map exactly as before; interiors resolve against
 * their own zone with the cottage as the historic default.
 */
export function resolveLocationMovement(
  location: PlayerLocation | undefined,
  current: Vec2,
  desired: Vec2,
  actorRadius: number,
  extraInteriorBox?: SpatialBox | null,
): Vec2 {
  const zone = interiorZoneFor(location);
  if (zone) {
    return resolveZoneMovement(zone, current, desired, actorRadius, extraInteriorBox);
  }
  return resolveMovement(current, desired, actorRadius);
}

/**
 * Location-aware interior hub routing — collapses the canvas tap-path
 * if-chain over the five `compute*Waypoints` functions (audit finding 2).
 * Interiors route through their zone's hub table; unknown/exterior locations
 * fall back to the cottage router, matching the historic chain default.
 * Callers must only use this under an interior location (the canvas tap path
 * already guards with `isInteriorLocation`); the exterior tap path uses the
 * overworld navigation router (`computeWaypointPath`) as before.
 */
export function computeLocationWaypoints(
  location: PlayerLocation | undefined,
  from: Vec2,
  to: Vec2,
  actorRadius = INTERIOR_RADIUS,
  extraInteriorBox?: SpatialBox | null,
): Vec2[] {
  const zone = interiorZoneFor(location);
  if (zone) {
    return computeZoneWaypoints(zone, from, to, actorRadius, extraInteriorBox);
  }
  return computeInteriorWaypoints(from, to, actorRadius);
}

/**
 * Indoor tap-walk destination search — the generic form of the canvas's
 * per-location `findNearestInteriorWalkablePoint` blocks, which were byte
 * identical except for the bounds table and walkability function (audit
 * finding 1/2). Algorithm preserved exactly: clamp the tap point into the
 * room at a 0.45 u inset, accept it when walkable at the interior radius,
 * otherwise scan rings r = 0.45..2.4 (step 0.45) × 8 fixed angles, clamping
 * each candidate into the room, first hit wins, `null` when the room is
 * fully blocked. Unknown/exterior locations search the cottage grid (the
 * historic chain default).
 */
export function findNearestIndoorWalkablePoint(
  x: number,
  z: number,
  location: PlayerLocation | undefined,
  extraInteriorBox?: SpatialBox | null,
): Vec2 | null {
  const zone = interiorZoneFor(location) ?? COTTAGE_ZONE;
  const b = zone.bounds;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const cx = clamp(x, b.minX + 0.45, b.maxX - 0.45);
  const cz = clamp(z, b.minZ + 0.45, b.maxZ - 0.45);
  if (walkablePoint(zone, cx, cz, INTERIOR_RADIUS, extraInteriorBox)) return { x: cx, z: cz };
  for (let r = 0.45; r <= 2.4; r += 0.45) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const nx = clamp(cx + Math.cos(ang) * r, b.minX + 0.45, b.maxX - 0.45);
      const nz = clamp(cz + Math.sin(ang) * r, b.minZ + 0.45, b.maxZ - 0.45);
      if (walkablePoint(zone, nx, nz, INTERIOR_RADIUS, extraInteriorBox)) return { x: nx, z: nz };
    }
  }
  return null;
}

/**
 * The simulation location a seat belongs to. Indoor seats carry their zone id in
 * `zoneId` (values mirror `PlayerLocation`); outdoor benches map to the overworld.
 */
export function seatLocation(seat: SeatSpot): PlayerLocation {
  switch (seat.zoneId) {
    case 'cottage_interior':
    case 'bakery_interior':
    case 'nook_interior':
    case 'copperwheel_interior':
    case 'woodshop_interior':
    case 'greenhouse_interior':
      return seat.zoneId;
    default:
      return 'exterior';
  }
}

/**
 * Walk destination when the player clicks a seated interior occupant (D8,
 * doc 05 §8.3): their venue seat's approach position, resolved per location
 * instead of a hardcoded module constant. Nook returns the historic
 * `NOOK_OCCUPANT_APPROACH_POS` (byte-identical routing); bakery returns the
 * café seat's authored approach. `null` for venues without hosted activities.
 */
export function occupantApproachPos(location: PlayerLocation): Vec2 | null {
  switch (location) {
    case 'nook_interior':
      return { ...NOOK_OCCUPANT_APPROACH_POS };
    case 'bakery_interior':
      return { ...BAKERY_SEAT_SPOTS[0].approachPos };
    case 'copperwheel_interior':
      return { ...CW_OCCUPANT_APPROACH_POS };
    case 'woodshop_interior':
      // WP-C: Barnaby's tea-corner stool approach aisle.
      return { ...WOODSHOP_OCCUPANT_APPROACH_POS };
    default:
      return null;
  }
}

/**
 * Deterministic radial recovery search: 8 fixed directions (4 cardinal, then 4
 * diagonal) × 2 radii (0.35, 0.55). Returns the first walkable point in scan order,
 * or `null` when the whole shell is blocked. Fixed ordering keeps every call site
 * bit-for-bit deterministic (same inputs → same recovered position).
 */
const RADIAL_RECOVERY_RADII = [0.35, 0.55] as const;
const RADIAL_DIRECTIONS: readonly Vec2[] = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
  { x: Math.SQRT1_2, z: Math.SQRT1_2 },
  { x: Math.SQRT1_2, z: -Math.SQRT1_2 },
  { x: -Math.SQRT1_2, z: Math.SQRT1_2 },
  { x: -Math.SQRT1_2, z: -Math.SQRT1_2 },
];

export function findNearestWalkableSpot(
  location: PlayerLocation,
  x: number,
  z: number,
  actorRadius = 0.42,
): Vec2 | null {
  for (const dist of RADIAL_RECOVERY_RADII) {
    for (const dir of RADIAL_DIRECTIONS) {
      const px = x + dir.x * dist;
      const pz = z + dir.z * dist;
      if (isLocationPointWalkable(location, px, pz, actorRadius)) {
        return { x: px, z: pz };
      }
    }
  }
  return null;
}

/**
 * Resolves the position a player lands on when standing up from `seat`.
 *
 * 1. Prefer the authored `approachPos` when it is walkable under the seat's OWN
 *    interior grid (radius 0.42 indoors, 0.48 outdoors — matching the historic calls).
 * 2. Otherwise run the deterministic radial recovery around the seat position, then
 *    around the approach position, so a future seat squeezed by new obstacles still
 *    finds open floor instead of trapping the player inside the furniture's collision
 *    volume. Two anchors are needed: the Copperwheel window armchair sits in a deep
 *    corner pocket where the shell around `seatPos` alone is fully blocked.
 * 3. Final fallback: the authored `approachPos` itself. The historic `null`
 *    contract left callers keeping the sitter INSIDE the furniture collision
 *    volume with zero exit directions (C-2); a slightly crowded approach
 *    anchor is always preferable and movement resolvers slide as usual.
 */
export function resolveSeatStandPos(seat: SeatSpot): Vec2 | null {
  const location = seatLocation(seat);
  const radius = seat.indoor ? 0.42 : 0.48;
  if (
    isLocationPointWalkable(location, seat.approachPos.x, seat.approachPos.z, radius)
  ) {
    return { x: seat.approachPos.x, z: seat.approachPos.z };
  }
  return (
    findNearestWalkableSpot(location, seat.seatPos.x, seat.seatPos.z, radius) ??
    findNearestWalkableSpot(location, seat.approachPos.x, seat.approachPos.z, radius) ?? {
      x: seat.approachPos.x,
      z: seat.approachPos.z,
    }
  );
}
