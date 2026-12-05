import {
  BakeryBakeId,
  BakeryInteractableId,
  BakeryState,
  InteractiveTarget,
  PersonalItemId,
  Vec2,
  WorldState,
} from './types';
import { computeFacingAlignment, distance2D } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';
import { getSeasonalBake, type SeasonalBakeDef } from './seasonalRotation';

/**
 * Hearth & Crumb Bakery enterable interior (Milestone 3 Build 7).
 *
 * The bakery uses the same local-coordinate cutaway pattern as Willow Step Cottage and
 * Sunbeam Greenhouse: the interior is its own small room centered on the origin, with its
 * own obstacle table, walkability grid, hub-routed waypoints, and station registry.
 * `BAKERY_BOUNDS` and `BAKERY_INTERIOR_OBSTACLES` must stay mirrored by
 * `src/scene/builders/bakeryInterior.ts` (enforced by tests on both sides).
 *
 * WP-B1 (2026-12-05): the room trims 10.4 x 7.6 -> 9.6 x 6.8 (65.28 m2) while the
 * exterior core grows to 8.0 x 6.0 — enclosure 1.36, inside the R2 band; the five
 * zones (oven NW, counter W, prep island N-center, café partition, café table SE)
 * and every station survive; bounds-edge-sealed furniture re-anchors to the new
 * walls. Save compatibility is preserved by the migrations fallback to
 * BAKERY_DOOR_SPAWN for any now-unwalkable saved position.
 *
 * Design intent (GAME_DESIGN.md): the player is a *neighbor*, never a shopkeeper — the
 * rituals here are helping, tasting, and sharing. No currency, no management loop.
 */
export const BAKERY_BOUNDS = {
  minX: -4.8,
  maxX: 4.8,
  minZ: -3.4,
  maxZ: 3.4,
} as const;

/** Exterior door approach spot (world coordinates) just south of the bakery's porch door. */
export const BAKERY_DOOR_POS: Vec2 = { x: -12.4, z: -7.05 };
export const BAKERY_PORCH_EXIT_POS: Vec2 = { x: -12.4, z: -6.8 };
export const BAKERY_PORCH_EXIT_FACING = Math.PI; // Facing north back toward the warm doorway

export const BAKERY_DOOR_SPAWN: Vec2 = { x: 0.0, z: 2.85 };
export const BAKERY_DOOR_DEFAULT_FACING = Math.PI; // Facing inward north into the bakehouse

export type BakeryStaticObstacleId = 'bakery_partition';

export interface BakeryInteriorBoxObstacle {
  id: BakeryInteractableId | BakeryStaticObstacleId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const BAKERY_INTERIOR_OBSTACLES: readonly BakeryInteriorBoxObstacle[] = [
  // Grand brick dome bake oven with stone hearth base along the north-west wall (sealed NW;
  // WP-B1: west/north edges follow the trimmed walls)
  { id: 'bakery_oven', minX: -4.8, maxX: -2.6, minZ: -3.4, maxZ: -2.35 },
  // Cedar service counter along the west retail zone, sealed to south wall (maxZ 3.4)
  { id: 'bakery_counter', minX: -4.8, maxX: -3.45, minZ: -0.65, maxZ: 3.4 },
  // Freestanding flour-dusted bakehouse kneading island in the open north-center theater
  // (WP-B1: shifted 0.35 south with the trimmed north wall so the behind-island
  // passage keeps its >= 0.7 m comfort corridor — enforced by bakerySpatial.test.ts)
  { id: 'bakery_prep', minX: -1.0, maxX: 0.45, minZ: -1.8, maxZ: -0.7 },
  // Half-height glazed oak baker's rail partition framing the sunlit East Café Wing (sealed N wall)
  { id: 'bakery_partition', minX: 2.05, maxX: 2.55, minZ: -3.4, maxZ: -1.25 },
  // East Café round table + window settle nook sealed flush to East wall (maxX 4.8),
  // clear south aisle. WP-B1: the furniture pair shifts 0.25 north with the trimmed
  // south wall so the wrap-around aisle keeps its >= 0.7 m comfort corridor.
  { id: 'bakery_table', minX: 2.95, maxX: 4.8, minZ: 0.5, maxZ: 1.8 },
];

export interface BakeryInteractable {
  id: BakeryInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const BAKERY_INTERACTABLES: readonly BakeryInteractable[] = [
  {
    id: 'bakery_door',
    name: 'Bakery Porch Door',
    x: 0.0,
    z: 3.0,
    focusX: 0.0,
    focusZ: 3.45,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'bakery_oven',
    name: 'Brick Dome Bake Oven',
    x: -3.8,
    z: -1.65,
    focusX: -3.9,
    focusZ: -3.05,
    interactRadius: 2.0,
    actionLabel: 'Check the Morning Bake',
  },
  {
    id: 'bakery_counter',
    name: 'Service Counter & Loaf Shelf',
    x: -2.65,
    z: 1.4,
    focusX: -4.2,
    focusZ: 1.4,
    interactRadius: 2.0,
    actionLabel: 'Share the Morning Loaf',
  },
  {
    id: 'bakery_prep',
    name: 'Flour-Dusted Prep Island',
    x: -0.25,
    z: 0.0,
    focusX: -0.25,
    focusZ: -1.25,
    interactRadius: 2.0,
    actionLabel: 'Help Knead Dough',
  },
  {
    id: 'bakery_notes',
    name: 'Clara’s Recipe Notes Shelf',
    x: 3.85,
    z: -2.65,
    focusX: 3.85,
    focusZ: -3.35,
    interactRadius: 1.9,
    actionLabel: 'Read Clara’s Recipe Notes',
  },
  {
    id: 'bakery_cafe_table',
    name: 'Café Corner Table',
    x: 1.95,
    z: 1.15,
    focusX: 3.55,
    focusZ: 1.15,
    interactRadius: 2.0,
    actionLabel: 'View the Café Corner',
  },
];

// ---------------------------------------------------------------------------
// Deterministic daily bake roster
// ---------------------------------------------------------------------------

export interface BakeryBakeDef {
  id: BakeryBakeId;
  label: string;
  /** Short sensory line for the oven card. */
  blurb: string;
  /** Item Clara sets aside at the counter for a neighbor (null on oven-rest days). */
  shareItemId: PersonalItemId | null;
}

export const BAKERY_BAKES: readonly BakeryBakeDef[] = [
  {
    id: 'sunflower_sourdough',
    label: 'Sunflower Sourdough',
    blurb: 'A crackling golden sourdough studded with toasted sunflower seeds, still singing softly as it cools.',
    shareItemId: 'herb_loaf',
  },
  {
    id: 'crabapple_galette',
    label: 'Orchard Crabapple Galette',
    blurb: 'Rustic folded pastry glazed with spiced Fern Hollow crabapple — the plaza smells like autumn no matter the season.',
    shareItemId: 'crabapple_tart',
  },
  {
    id: 'lavender_butter_batch',
    label: 'Lavender Butter Batch',
    blurb: 'Crisp shortbread biscuits flecked with sweet lavender, lined up in butter-paper rows.',
    shareItemId: 'lavender_shortbread',
  },
  {
    id: 'oven_rest',
    label: 'Oven Resting',
    blurb: 'Today Clara lets the old brick dome rest — embers only, a low warm glow, and the smell of yesterday’s bread.',
    shareItemId: null,
  },
];

/**
 * Deterministic roster: days cycle bake → bake → bake → rest. Pure & unit-testable.
 *
 * Seasonal Rotation (C-04): when a seasonal bake is in-season, it takes over
 * day 4 of the 10-day season cycle (that season's seasonal-bake day), whatever
 * fixed roster slot the day lands on. The fixed roster's remaining oven-rest
 * slots stay true rest days, preserving the existing REST-gate test invariants
 * and the "oven needs a rest" rhythm. This means every season has exactly one
 * seasonal-bake day, plus the fixed roster with its rest slots.
 *
 * Integration correction (PR #66 reconciliation): the previous condition also
 * required `cycleIndex === 3`. Day-of-season 4 falls on cycleIndex 3 only in
 * spring and autumn (days 4, 24, 44, ...); summer and winter day-of-season-4
 * days (14, 34, 54, ...) land on cycleIndex 1, so the summer and winter
 * specials could never reach the oven card, the counter, or the shareable-bake
 * invitations — contradicting the per-season rhythm documented above and the
 * journal's "Bakery special" promise. Substituting on day-of-season 4 alone
 * restores that rhythm for all four seasons.
 */
export function getBakeForDay(day: number, season?: import('./types').SeasonType): BakeryBakeDef {
  const cycleIndex = ((Math.max(1, Math.floor(day)) - 1) % 4 + 4) % 4;
  // On each season's seasonal-bake day (day-of-season === 4, i.e.
  // (day-1) % 10 === 3), substitute that season's seasonal bake.
  if (season) {
    const dayOfSeason = ((Math.max(1, Math.floor(day)) - 1) % 10) + 1;
    if (dayOfSeason === 4) {
      const seasonalBake = getSeasonalBake(season);
      if (seasonalBake) {
        return seasonalBakeToBakeryBake(seasonalBake);
      }
    }
  }
  return BAKERY_BAKES[cycleIndex];
}

/** Convert a SeasonalBakeDef to the BakeryBakeDef shape expected by the bakery roster. */
function seasonalBakeToBakeryBake(sb: SeasonalBakeDef): BakeryBakeDef {
  return {
    id: sb.id as BakeryBakeId,
    label: sb.label,
    blurb: sb.blurb,
    shareItemId: sb.shareItemId,
  };
}

/** In-game minutes spent at each bakery ritual. */
export const BAKERY_CHECK_MINUTES = 8;
export const BAKERY_KNEAD_MINUTES = 12;
export const BAKERY_SHARE_MINUTES = 6;
export const BAKERY_NOTES_MINUTES = 8;

/**
 * LR-3 occupancy station id (D3): the as-built café chair doubles as the
 * station Clara claims during a shared morning pastry. Exported so reducers
 * and the def never re-type the literal.
 */
export const BAKERY_CAFE_STATION_ID: string = 'bakery_seat_cafe_west';

/** Café-corner card anchor labels (exported constants — reducer reads, bakery owns the voice). */
export const BAKERY_CAFE_TABLE_CARD_TITLE = 'Café Corner — Shared Morning Pastry';
export const BAKERY_CAFE_TABLE_CARD_LABEL = 'Share Morning Pastry';
export const BAKERY_CAFE_TABLE_FLAVOR_TITLE = 'Round Café Table';
export const BAKERY_CAFE_TABLE_FLAVOR_BODY =
  'A round café table with two bentwood chairs by the south-east window — flour dust on the runner, morning light across the wood.';

export function createInitialBakeryState(): BakeryState {
  return {
    bakeCheckedDay: 0,
    kneadedDay: 0,
    loafSharedDay: 0,
    notesReadDay: 0,
    starterNotesDay: 0,
    kneadingSessions: 0,
    loavesShared: 0,
  };
}

// ---------------------------------------------------------------------------
// Interior walkability & routing (mirrors the cottage / greenhouse contract)
// ---------------------------------------------------------------------------

export function isBakeryInteriorWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(BAKERY_ZONE, x, z, actorRadius);
}

export function resolveBakeryInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(BAKERY_ZONE, current, desired, actorRadius);
}

const BAKERY_HUBS: readonly Vec2[] = [
  { x: -1.2, z: 0.8 }, // Central customer plaza (turning-disc center)
  { x: -2.0, z: -1.5 }, // West bakehouse aisle between oven and counter
  { x: -0.25, z: -2.95 }, // North bakehouse passage behind kneading island
  { x: 1.25, z: -1.5 }, // Passage between kneading island and café partition
  { x: 1.95, z: 0.0 }, // Open café wing threshold south of partition
  { x: 3.85, z: -1.4 }, // East café nook south of recipe notes alcove
  { x: 0.0, z: 2.7 }, // South entrance doorway threshold
  { x: 3.7, z: 2.95 }, // South-east wrap-around café walkway
];

/**
 * The bakery_interior collision zone (audit Phase 2) — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. The delegates
 * above and below preserve every exported name, signature and default so
 * the room's spatial batteries run unmodified as the equivalence proof.
 */
export const BAKERY_ZONE: SpatialZone = {
  id: 'bakery_interior',
  bounds: BAKERY_BOUNDS,
  boxes: BAKERY_INTERIOR_OBSTACLES,
  hubs: BAKERY_HUBS,
};

export function computeBakeryWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(BAKERY_ZONE, from, to, actorRadius);
}

/** One indoor café-chair seat tucked at the round table's west side (visual mesh lives in the rig at the same spot). */
export const BAKERY_SEAT_SPOTS = [
  {
    id: 'bakery_seat_cafe_west',
    label: 'Café Corner Chair',
    seatPos: { x: 2.78, z: 1.15 },
    approachPos: { x: 1.95, z: 1.15 },
    facingAngle: Math.atan2(3.55 - 2.78, 1.15 - 1.15), // Facing east across the café table
    seatHeight: 0.46,
    zoneId: 'bakery_interior',
    indoor: true,
  },
] as const;

export function selectBestBakeryTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  const evaluateCandidate = (target: InteractiveTarget, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      bestTarget = target;
    }
  };

  for (const prop of BAKERY_INTERACTABLES) {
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
        kind: 'bakery_prop',
        id: prop.id,
        bakeryPropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      },
      effDist + facingPenalty,
    );
  }

  // Indoor café-chair seat (M3 Build 7): offered like the cottage stools, weighted
  // slightly behind props so aiming at the counter/oven is never stolen by the chair.
  for (const seat of BAKERY_SEAT_SPOTS) {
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
