import {
  CottageHomeState,
  CottageInteractableId,
  DailyActivitiesState,
  InteractiveTarget,
  PersonalItemId,
  SeasonType,
  SeatSpot,
  Vec2,
  WorldState,
} from './types';
import { PERSONAL_ITEM_MAP } from './inventory';
import { BAKERY_SEAT_SPOTS } from './bakery';
import { NOOK_SEAT_SPOTS } from './bookNook';
import { COPPERWHEEL_SEAT_SPOTS } from './copperwheel';
import { computeFacingAlignment, distance2D, getSeatById } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';

export const COTTAGE_BOUNDS = {
  minX: -5.2,
  maxX: 5.2,
  minZ: -3.8,
  maxZ: 3.8,
} as const;

export const COTTAGE_DOOR_SPAWN: Vec2 = { x: 4.3, z: 0.0 };
export const COTTAGE_DOOR_DEFAULT_FACING = -Math.PI * 0.5; // Facing inward west into room
export const COTTAGE_WAKE_SPAWN: Vec2 = { x: -3.25, z: 0.95 };
export const COTTAGE_WAKE_FACING = Math.PI * 0.25;
export const COTTAGE_PORCH_EXIT_POS: Vec2 = { x: -9.8, z: 10.0 };
export const COTTAGE_PORCH_EXIT_FACING = Math.PI * 0.5;

export interface InteriorBoxObstacle {
  id: CottageInteractableId | 'wall_rug_corner' | 'cottage_partition';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const COTTAGE_INTERIOR_OBSTACLES: readonly InteriorBoxObstacle[] = [
  // Hearth & kitchen stone stove along north-west wall
  { id: 'cottage_hearth', minX: -5.05, maxX: -2.25, minZ: -3.76, maxZ: -2.65 },
  // Carved timber bed tucked in south-west sleeping alcove
  { id: 'cottage_bed', minX: -5.08, maxX: -3.05, minZ: 1.75, maxZ: 3.65 },
  // Carved timber & linen room divider separating the sleeping alcove from the parlor
  { id: 'cottage_partition', minX: -2.05, maxX: -1.78, minZ: 1.45, maxZ: 3.76 },
  // Round oak dining & vase table in center-east parlor
  { id: 'cottage_table', minX: -0.35, maxX: 1.25, minZ: -0.15, maxZ: 1.25 },
  // Keepsake wall shelf & sideboard along north-east wall
  { id: 'cottage_shelf', minX: 1.25, maxX: 3.45, minZ: -3.76, maxZ: -2.88 },
  // Almanac writing desk in south-east study nook
  { id: 'cottage_desk', minX: 2.05, maxX: 3.85, minZ: 2.75, maxZ: 3.74 },
];

export interface CottageInteractable {
  id: CottageInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const COTTAGE_INTERACTABLES: readonly CottageInteractable[] = [
  {
    id: 'interior_door',
    name: 'Front Porch Door',
    x: 4.5,
    z: 0.0,
    focusX: 5.15,
    focusZ: 0.0,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'cottage_hearth',
    name: 'Kettle & Stone Hearth',
    x: -3.65,
    z: -2.0,
    focusX: -3.65,
    focusZ: -3.18,
    interactRadius: 1.95,
    actionLabel: 'Brew & Bake at Hearth',
  },
  {
    id: 'cottage_table',
    name: 'Oak Table & Vase',
    x: 0.45,
    z: -0.78,
    focusX: 0.45,
    focusZ: 0.55,
    interactRadius: 1.85,
    actionLabel: 'Arrange Table Vase',
  },
  {
    id: 'cottage_shelf',
    name: 'Keepsake Display Shelf',
    x: 2.35,
    z: -2.25,
    focusX: 2.35,
    focusZ: -3.32,
    interactRadius: 1.9,
    actionLabel: 'Arrange Keepsake Shelf',
  },
  {
    id: 'cottage_desk',
    name: 'Window Almanac Desk',
    x: 2.95,
    z: 2.15,
    focusX: 2.95,
    focusZ: 3.22,
    interactRadius: 1.85,
    actionLabel: 'Read Morning Almanac',
  },
  {
    id: 'cottage_planter',
    name: 'Sunlit Sill Planter',
    x: -4.45,
    z: -0.45,
    focusX: -5.18,
    focusZ: -0.45,
    interactRadius: 1.75,
    actionLabel: 'Tend Sill Planter',
  },
  {
    id: 'cottage_bed',
    name: 'Patchwork Quilt Bed',
    x: -3.65,
    z: 1.05,
    focusX: -4.02,
    focusZ: 2.65,
    interactRadius: 2.1,
    actionLabel: 'Rest Until Morning',
  },
];

export const COTTAGE_VASE_ITEMS = new Set<NonNullable<CottageHomeState['placedFlowerId']>>([
  'chamomile_blossom',
  'lavender_sprig',
  'crabapple',
]);

export function createInitialCottageState(): CottageHomeState {
  return {
    placedFlowerId: null,
    displayedKeepsakeIds: [],
    hearthLit: true,
    kettleWarmUntilMinute: 0,
    almanacReadToday: false,
    cottageRestCount: 0,
  };
}

export function createInitialDailyActivities(): DailyActivitiesState {
  return {
    cottagePlanterTendedToday: false,
    greenhousePlantersTendedToday: false,
    orchardHarvestedToday: false,
    pondCombedToday: false,
    bakedCountToday: 0,
    giftedResidentsToday: [],
  };
}

/**
 * Indoor dining seats on the two carved stools tucked under the oak table (Pass 5, everyday-life polish).
 * Seat positions sit exactly on the stool meshes built in `cottageInterior.ts` (table group origin (0.45, 0.55),
 * stool offsets (-0.67, 0.04) / (0.67, -0.06)); approach positions are verified interior-walkable standing spots.
 * Indoor seats are never claimed by NPCs (residents never enter the cottage) and never touch the outdoor
 * `SEAT_SPOTS` registry used by the Milestone 3 autonomous-simulation seat machinery.
 */
export const COTTAGE_SEAT_SPOTS: readonly SeatSpot[] = [
  {
    id: 'cottage_seat_table_west',
    label: 'Oak Table Stool',
    seatPos: { x: -0.22, z: 0.59 },
    approachPos: { x: -0.95, z: 0.55 },
    facingAngle: Math.atan2(0.45 - -0.22, 0.55 - 0.59), // Facing east across the table toward the vase
    seatHeight: 0.46,
    zoneId: 'cottage_interior',
    indoor: true,
  },
  {
    id: 'cottage_seat_table_east',
    label: 'Oak Table Stool',
    seatPos: { x: 1.12, z: 0.49 },
    approachPos: { x: 1.85, z: 0.49 },
    facingAngle: Math.atan2(0.45 - 1.12, 0.55 - 0.49), // Facing west across the table toward the hearth side
    seatHeight: 0.46,
    zoneId: 'cottage_interior',
    indoor: true,
  },
];

/** Resolve a seat by id across all registries — indoor cottage/bakery/nook/copperwheel seats, then outdoor benches. */
export function resolveAnySeatById(seatId: string | null | undefined): SeatSpot | undefined {
  if (!seatId) return undefined;
  return (
    COTTAGE_SEAT_SPOTS.find((s) => s.id === seatId) ??
    BAKERY_SEAT_SPOTS.find((s) => s.id === seatId) ??
    NOOK_SEAT_SPOTS.find((s) => s.id === seatId) ??
    COPPERWHEEL_SEAT_SPOTS.find((s) => s.id === seatId) ??
    getSeatById(seatId)
  );
}

export function isInteriorPointWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(COTTAGE_ZONE, x, z, actorRadius);
}

export function resolveInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(COTTAGE_ZONE, current, desired, actorRadius);
}

const COTTAGE_HUBS: readonly Vec2[] = [
  { x: -2.6, z: -0.95 }, // Hearth & NW window parlor center
  { x: -2.95, z: 0.85 }, // Sleeping alcove threshold north of quilt bed
  { x: 0.45, z: -1.15 }, // North gallery corridor above oak dining table
  { x: 2.4, z: -1.35 }, // North-east keepsake hall & foyer
  { x: 2.65, z: 0.0 }, // East doorway & central foyer aisle
  { x: 2.55, z: 1.75 }, // South-east almanac study corridor
  { x: 0.45, z: 2.25 }, // South parlor passage below dining table
  { x: -1.05, z: 0.65 }, // Parlor passage beside oak table & partition screen
];

/**
 * The cottage collision zone (audit Phase 2) — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. `walkablePoint`-/
 * `resolveZoneMovement`-based delegates above preserve every exported name,
 * signature and default so the cottage spatial batteries run unmodified.
 */
export const COTTAGE_ZONE: SpatialZone = {
  id: 'cottage_interior',
  bounds: COTTAGE_BOUNDS,
  boxes: COTTAGE_INTERIOR_OBSTACLES,
  hubs: COTTAGE_HUBS,
};

export function computeInteriorWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(COTTAGE_ZONE, from, to, actorRadius);
}

export function selectBestInteriorTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  const evaluateCandidate = (target: InteractiveTarget, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      bestTarget = target;
    }
  };

  for (const prop of COTTAGE_INTERACTABLES) {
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
        kind: 'cottage_prop',
        id: prop.id,
        cottagePropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      },
      effDist + facingPenalty,
    );
  }

  // Indoor dining seats (Pass 5): offered like outdoor benches, weight slightly behind props
  // so aiming at the hearth/table is never stolen by an adjacent stool.
  for (const seat of COTTAGE_SEAT_SPOTS) {
    const dist = Math.min(
      distance2D(world.playerPos, seat.seatPos),
      distance2D(world.playerPos, seat.approachPos) + 0.35,
    );
    if (dist > 2.0) continue;
    const align = computeFacingAlignment(world.playerPos, world.playerFacing, seat.seatPos);
    const facingPenalty = (1 - align) * 0.45;
    evaluateCandidate(
      {
        kind: 'seat',
        id: seat.id,
        seatId: seat.id,
        label: seat.label,
        actionLabel: `Sit on ${seat.label}`,
        distance: dist,
        worldPos: { ...seat.seatPos },
      },
      dist + facingPenalty + 0.22,
    );
  }

  return bestTarget;
}

export function getSeasonalAlmanacReading(season: SeasonType, day: number): {
  title: string;
  body: string;
} {
  const tips: Record<SeasonType, string[]> = {
    spring: [
      'Chamomile blossoms open fastest on sunny window sills—steep a cup for Arthur or Sora when rain settles in.',
      'Fern Hollow’s first crabapples drop lightly near the northern crates; Clara’s tart glaze loves wild honey.',
      'Toby walks near Mirror Pond’s reed bank most afternoons, collecting smooth pond glass for his sketches.',
    ],
    summer: [
      'Long golden evenings bring neighbors out past Sunbeam Greenhouse; sweet lavender sprigs stay fragrant for days.',
      'Warm sourdough loaves and lavender shortbread travel well along the cobblestone square after mid-afternoon.',
    ],
    autumn: [
      'Autumn fills Fern Hollow Orchard with crisp fruit and deep amber honey—keep your cottage kettle humming.',
      'Pressed fern fronds tucked in Nora’s favorite novels make thoughtful pocket keepsakes as dusk arrives early.',
    ],
    winter: [
      'Frost slows Mirror Pond’s edge, yet hearth bread and chamomile tea lift every neighbor’s afternoon spirits.',
      'Keep your favorite bloom or keepsake displayed on the oak shelf—warm corners anchor quiet winter mornings.',
    ],
  };
  const pool = tips[season] ?? tips.spring;
  return {
    title: `Willow Lane Almanac — Day ${day}`,
    body: pool[(Math.max(1, day) - 1) % pool.length],
  };
}

export function describePlacedFlower(flowerId: CottageHomeState['placedFlowerId']): string {
  if (!flowerId) return 'An empty stoneware pitcher waiting for a fresh bloom or orchard bough.';
  const def = PERSONAL_ITEM_MAP[flowerId as PersonalItemId];
  return def ? `A bright sprig of ${def.label.toLowerCase()} fills the cottage table with quiet color.` : '';
}

/**
 * Pass 10 (Everyday Life polish round 3, EL-18): pure mapping from home state to the
 * exterior chimney's smoke strength. The chimney advertises the hearth — it stays
 * clean while the fire is out and breathes harder while the kettle is still warm.
 * Deterministic, allocation-free, unit-testable.
 */
export function computeChimneySmokeStrength(
  world: Pick<WorldState, 'minuteOfDay' | 'cottageState'>,
): number {
  const cs = world.cottageState;
  if (!cs || !cs.hearthLit) return 0;
  const kettleWarm =
    (cs.kettleWarmUntilMinute ?? 0) > 0 && world.minuteOfDay <= cs.kettleWarmUntilMinute;
  return kettleWarm ? 1.3 : 1;
}
