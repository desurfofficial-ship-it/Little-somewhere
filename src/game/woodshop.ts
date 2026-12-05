import {
  InteractiveTarget,
  Vec2,
  WoodshopInteractableId,
  WoodshopState,
  WorldState,
} from './types';
import { WOODSHOP_TEA_STATION_ID, WOODSHOP_OCCUPANT_APPROACH_POS, getOccupantAt } from './occupancy';
import { RESIDENTS } from './residents';
import { computeFacingAlignment, distance2D } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';

/**
 * Pinecone Woodshop enterable interior (WP-C, 2026-12-05).
 *
 * The woodshop uses the same local-coordinate cutaway pattern as Willow Step
 * Cottage, Sunbeam Greenhouse, Hearth & Crumb Bakery, Linden Book Nook and
 * Copperwheel Cottage: a small room centered on the origin with its own
 * obstacle table, walkability grid, hub-routed waypoints, and station
 * registry. `WOODSHOP_BOUNDS` and `WOODSHOP_INTERIOR_OBSTACLES` must stay
 * mirrored by `src/scene/builders/woodshopInterior.ts` (enforced by tests on
 * both sides).
 *
 * Dimensions (reference audit 2026-12-04, Table 9): room [-3.5, 3.5] x
 * [-2.8, 2.8] = 7.0 x 5.6 m (39.2 m2), ceiling 2.48 = the exterior core
 * `wallHeight` (R1 rule-as-written binding); the east 2.4 m of the room
 * represents the joinery cross-wing zone. The west door is honored: interior
 * spawn (-2.6, 0) facing east. Exterior geometry is UNCHANGED — the core was
 * 5.6 x 5.2 (29.12 m2, `STORYBOOK_BUILDING_CORES.woodshop`), so the R2
 * enclosure reads 39.2 / 29.12 ~= 1.346, inside the 1.00-1.40 band.
 *
 * Zones (Table 9): NW lathe corner, W workbench run beside the glazed west
 * door leaf, N plans wall, E joinery wing (board rack, clamps, half-built
 * gazebo bench referencing LR-6), S tea corner (kettle, two stools, Barnaby's
 * tin) doubling as Barnaby's hosting station. Barnaby occupies the shop
 * through the GENERIC occupancy system when his shop-tea invitation is live
 * (share_shop_tea, activities.ts); LR-6's exterior yard activity is untouched.
 */

export const WOODSHOP_BOUNDS = {
  minX: -3.5,
  maxX: 3.5,
  minZ: -2.8,
  maxZ: 2.8,
} as const;

/** Exterior door approach spot (world coordinates) just west of the woodshop's west door. */
export const WOODSHOP_PORCH_EXIT_POS: Vec2 = { x: 8.15, z: 13.0 };
export const WOODSHOP_PORCH_EXIT_FACING = -Math.PI * 0.5; // Facing west back toward the door

export const WOODSHOP_DOOR_SPAWN: Vec2 = { x: -2.6, z: 0.0 };
export const WOODSHOP_DOOR_DEFAULT_FACING = Math.PI * 0.5; // Facing inward east into the workshop

export type WoodshopStaticObstacleId = 'woodshop_lathe';

export interface WoodshopInteriorBoxObstacle {
  id: WoodshopInteractableId | WoodshopStaticObstacleId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Collision boxes (Table 9: 4-6 box obstacles; sealed flush to bounds edges
 * the same way every other room seals its wall-run furniture). Lanes: the
 * west door lane runs east along z 0 (spawn -2.6, 0); the north gallery
 * passes between the plans wall and the joinery wing; the tea corner is
 * reached across the open south-center. All lanes stay >= 0.9 m clear at the
 * INTERIOR_RADIUS 0.42 inflation — pinned by the woodshop.test.ts battery.
 */
export const WOODSHOP_INTERIOR_OBSTACLES: readonly WoodshopInteriorBoxObstacle[] = [
  // NW lathe corner: turning bench with tailstock, shavings bin, tool shadow board
  { id: 'woodshop_lathe', minX: -3.5, maxX: -1.8, minZ: -2.8, maxZ: -1.45 },
  // W workbench run beside the west door leaf (vice, hand planes, glue pots)
  // — obstacle id matches its interactable ('woodshop_workbench') per the
  // scene-collision contract's id-mirroring rule.
  { id: 'woodshop_workbench', minX: -3.5, maxX: -2.6, minZ: -1.1, maxZ: -0.6 },
  // N plans wall: blueprint shelf, pencil cup, measurements chalkboard (north wall, east segment)
  { id: 'woodshop_plans', minX: -1.35, maxX: 1.2, minZ: -2.8, maxZ: -2.35 },
  // E joinery wing: board rack, clamp rack, half-built LR-6 gazebo bench seat
  { id: 'woodshop_joinery', minX: 2.0, maxX: 3.5, minZ: -1.3, maxZ: 1.25 },
  // S tea corner: settle with kettle shelf, two stools, Barnaby's tin
  { id: 'woodshop_tea', minX: -1.6, maxX: 1.6, minZ: 1.85, maxZ: 2.8 },
];

export interface WoodshopInteractable {
  id: WoodshopInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const WOODSHOP_INTERACTABLES: readonly WoodshopInteractable[] = [
  {
    id: 'woodshop_door',
    name: 'Pinecone Woodshop Door',
    x: -3.35,
    z: 0.0,
    focusX: -3.7,
    focusZ: 0.0,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'woodshop_workbench',
    name: 'Workbench Run',
    x: -1.9,
    z: -0.85,
    focusX: -3.7,
    focusZ: -0.85,
    interactRadius: 2.0,
    actionLabel: 'Work the Hand Tools',
  },
  {
    id: 'woodshop_plans',
    name: 'Plans Wall',
    x: 0.0,
    z: -1.7,
    focusX: 0.0,
    focusZ: -3.0,
    interactRadius: 2.1,
    actionLabel: 'Study the Plans Wall',
  },
  {
    id: 'woodshop_joinery',
    name: 'Joinery Wing Bench',
    x: 1.5,
    z: 0.1,
    focusX: 3.7,
    focusZ: 0.1,
    interactRadius: 2.4,
    actionLabel: 'Check the Gazebo Bench',
  },
  {
    id: 'woodshop_tea',
    name: 'Tea Corner Kettle',
    x: 0.0,
    z: 1.1,
    focusX: 0.0,
    focusZ: 3.0,
    interactRadius: 2.0,
    actionLabel: 'Pour a Workshop Cup',
  },
];

// ---------------------------------------------------------------------------
// WoodshopState (WP-C, WorldState v16) — visit counters, bakeryState pattern
// ---------------------------------------------------------------------------

export function createInitialWoodshopState(): WoodshopState {
  return {
    workbenchDay: 0,
    plansWallDay: 0,
    teaCornerDay: 0,
    workbenchSessions: 0,
    plansWallReadings: 0,
    teaCups: 0,
  };
}

/** In-game minutes spent at each woodshop ritual. */
export const WOODSHOP_WORKBENCH_MINUTES = 15;
export const WOODSHOP_PLANS_MINUTES = 8;
export const WOODSHOP_TEA_MINUTES = 6;

// ---------------------------------------------------------------------------
// Interior walkability & routing (mirrors the cottage / bakery / nook contract)
// ---------------------------------------------------------------------------

export function isWoodshopInteriorWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(WOODSHOP_ZONE, x, z, actorRadius);
}

export function resolveWoodshopInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(WOODSHOP_ZONE, current, desired, actorRadius);
}

const WOODSHOP_HUBS: readonly Vec2[] = [
  { x: -1.2, z: 0.0 }, // West door threshold east of the spawn
  { x: -1.0, z: -1.0 }, // Between lathe corner and central floor
  { x: 0.6, z: -1.35 }, // North gallery between plans wall and joinery wing
  { x: 1.4, z: 0.35 }, // Joinery approach lane west of the east wing
  { x: 0.0, z: 1.1 }, // Tea corner approach north of the settle
  { x: 2.75, z: 2.05 }, // South-east passage behind the settle, east wing side
];

/**
 * The woodshop_interior collision zone — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. The delegates
 * above and below preserve every exported name, signature and default so
 * the room's spatial batteries run as the equivalence proof.
 */
export const WOODSHOP_ZONE: SpatialZone = {
  id: 'woodshop_interior',
  bounds: WOODSHOP_BOUNDS,
  boxes: WOODSHOP_INTERIOR_OBSTACLES,
  hubs: WOODSHOP_HUBS,
};

export function computeWoodshopWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(WOODSHOP_ZONE, from, to, actorRadius);
}

export function selectBestWoodshopTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  const evaluateCandidate = (target: InteractiveTarget, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      bestTarget = target;
    }
  };

  for (const prop of WOODSHOP_INTERACTABLES) {
    const dist = distance2D(world.playerPos, { x: prop.x, z: prop.z });
    const focusDist = distance2D(world.playerPos, { x: prop.focusX, z: prop.focusZ });
    const effDist = Math.min(dist, focusDist);
    if (effDist > prop.interactRadius) continue;

    const align = computeFacingAlignment(world.playerPos, world.playerFacing, {
      x: prop.focusX,
      z: prop.focusZ,
    });
    const facingPenalty = (1 - align) * 0.45;
    evaluateCandidate(
      {
        kind: 'woodshop_prop',
        id: prop.id,
        woodshopPropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      },
      effDist + facingPenalty,
    );
  }

  const occupant = getOccupantAt(world, 'woodshop_interior');
  if (occupant) {
    const resName = RESIDENTS[occupant.residentId]?.name ?? 'Neighbor';
    const dist = Math.min(
      distance2D(world.playerPos, occupant.localPos),
      distance2D(world.playerPos, WOODSHOP_OCCUPANT_APPROACH_POS) + 0.25,
    );
    if (dist <= 2.45) {
      const align = computeFacingAlignment(world.playerPos, world.playerFacing, occupant.localPos);
      const facingPenalty = (1 - align) * 0.45;
      evaluateCandidate(
        {
          kind: 'resident',
          id: occupant.residentId,
          label: resName,
          actionLabel:
            world.activeActivity?.activityId === 'share_shop_tea'
              ? `Share Tea with ${resName}`
              : `Talk to ${resName}`,
          distance: dist,
          worldPos: { ...occupant.localPos },
        },
        dist + facingPenalty - 0.12,
      );
    }
  }

  return bestTarget;
}
