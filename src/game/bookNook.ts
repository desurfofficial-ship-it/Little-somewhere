import {
  InteractiveTarget,
  NookBookId,
  NookInteractableId,
  NookState,
  PersonalItemId,
  Vec2,
  WorldState,
} from './types';
import { NOOK_CHAIR_STATION_ID, NOOK_OCCUPANT_APPROACH_POS, getOccupantAt } from './occupancy';
import { RESIDENTS } from './residents';
import { computeFacingAlignment, distance2D } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';

/**
 * Linden Book Nook enterable interior (Milestone 3 Build 8).
 *
 * The book nook uses the same local-coordinate cutaway pattern as Willow Step Cottage,
 * Sunbeam Greenhouse, and Hearth & Crumb Bakery: a small room centered on the origin with
 * its own obstacle table, walkability grid, hub-routed waypoints, and station registry.
 * `NOOK_BOUNDS` and `NOOK_INTERIOR_OBSTACLES` must stay mirrored by
 * `src/scene/builders/bookNookInterior.ts` (enforced by tests on both sides).
 *
 * WP-B2 (2026-12-05): the room trims 10.0 x 7.6 -> 8.8 x 6.6 (58.08 m2) while the
 * exterior core grows to 6.4 x 5.6 — enclosure 58.08 / 35.84 = 1.62, the accepted
 * shop-with-bay exception (audit Table 8 + §10.3, bay counted). All five zones and
 * every interactable id survive; the shelf gallery shortens to open the north
 * reading-alcove window (R4 pairing with the exterior north core window).
 *
 * Design intent (GAME_DESIGN.md): Nora's paperbacks & tea — the rituals here are browsing,
 * settling in, and reading. No currency, no collection pressure: four shelf books cycle
 * gently, and each first read saves a quiet memory.
 */
export const NOOK_BOUNDS = {
  minX: -4.4,
  maxX: 4.4,
  minZ: -3.3,
  maxZ: 3.3,
} as const;

/** Exterior door approach spot (world coordinates) just east of the Book Nook's east door. */
export const NOOK_DOOR_POS: Vec2 = { x: -11.8, z: -1.0 };
export const NOOK_PORCH_EXIT_POS: Vec2 = { x: -11.55, z: -1.0 };
export const NOOK_PORCH_EXIT_FACING = Math.PI * 0.5; // Facing east back toward the door

export const NOOK_DOOR_SPAWN: Vec2 = { x: 3.8, z: 0.0 };
export const NOOK_DOOR_DEFAULT_FACING = -Math.PI * 0.5; // Facing inward west into the reading room

export type NookStaticObstacleId = 'nook_divider' | 'nook_display';

export interface NookInteriorBoxObstacle {
  id: NookInteractableId | NookStaticObstacleId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const NOOK_INTERIOR_OBSTACLES: readonly NookInteriorBoxObstacle[] = [
  // Grand floor-to-ceiling bookshelf gallery along the north wall (sealed flush to NW corner;
  // WP-B2: ends at x -0.75 to open the north reading-alcove window at wall-line coord 0)
  { id: 'nook_shelf', minX: -4.4, maxX: -0.75, minZ: -3.3, maxZ: -2.4 },
  // Staff Picks front display table in the east bookshop reception zone
  { id: 'nook_display', minX: 2.15, maxX: 3.35, minZ: -2.15, maxZ: -1.05 },
  // Low double-sided divider bookcase separating front bookshop from west tea parlor (runs to south wall)
  { id: 'nook_divider', minX: 0.1, maxX: 0.85, minZ: 0.55, maxZ: 3.3 },
  // Nora's lending & checkout desk against the south-east wall (WP-B2: follows the trimmed shell)
  { id: 'nook_desk', minX: 2.3, maxX: 4.4, minZ: 2.05, maxZ: 3.3 },
  // Tea & honey console along the west parlor window wall (tucked close to north shelf)
  { id: 'nook_tea', minX: -4.4, maxX: -3.45, minZ: -2.0, maxZ: 0.15 },
  // Deep reading armchair + side table in the south-west tea parlor sanctuary
  { id: 'nook_chair', minX: -3.35, maxX: -2.0, minZ: 1.85, maxZ: 3.15 },
];

export interface NookInteractable {
  id: NookInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const NOOK_INTERACTABLES: readonly NookInteractable[] = [
  {
    id: 'nook_door',
    name: 'Book Nook Door',
    x: 3.6,
    z: 0.0,
    focusX: 4.45,
    focusZ: 0.0,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'nook_shelf',
    name: 'Linden Bookshelf Wall',
    x: -1.8,
    z: -1.9,
    focusX: -1.8,
    focusZ: -3.45,
    interactRadius: 2.1,
    actionLabel: 'Browse the Bookshelf',
  },
  {
    id: 'nook_desk',
    name: 'Nora’s Lending Desk',
    x: 3.45,
    z: 1.55,
    focusX: 3.45,
    focusZ: 3.45,
    interactRadius: 2.0,
    actionLabel: 'Read the Lending Notes',
  },
  {
    id: 'nook_tea',
    name: 'Reader’s Tea Tray',
    x: -3.0,
    z: -0.9,
    focusX: -4.45,
    focusZ: -0.9,
    interactRadius: 2.0,
    actionLabel: 'Pour a Reader’s Cup',
  },
];

// ---------------------------------------------------------------------------
// Deterministic shelf book cycle
// ---------------------------------------------------------------------------

export interface NookBookDef {
  id: NookBookId;
  title: string;
  /** Shelf-card flavor line shown when browsing. */
  blurb: string;
  /** One-time memory saved the first time this book is settled into. */
  memoryId: string;
  memoryTitle: string;
  memorySummary: string;
}

export const NOOK_BOOKS: readonly NookBookDef[] = [
  {
    id: 'ivy_letters',
    title: 'The Ivy Letters',
    blurb:
      'A slim volume of letters exchanged across the gazebo railings decades ago — the ivy was younger then, and so were the writers.',
    memoryId: 'mem_book_ivy_letters',
    memoryTitle: 'The Ivy Letters',
    memorySummary:
      'Settled into the reading chair with The Ivy Letters from Nora’s shelf — old gazebo letters that made the quiet bell feel less lonely.',
  },
  {
    id: 'pond_sketches',
    title: 'Sketches of Mirror Pond',
    blurb:
      'Ink-and-wash studies of carp, reeds, and the cedar bridge through every season — someone clearly loved that water for years.',
    memoryId: 'mem_book_pond_sketches',
    memoryTitle: 'Sketches of Mirror Pond',
    memorySummary:
      'Turned through Sketches of Mirror Pond in Nora’s reading chair — the winter sketches of the cedar bridge look just like Toby’s.',
  },
  {
    id: 'bread_hymns',
    title: 'Bread & Bell: A Bakery Year',
    blurb:
      'Twelve months of Hearth & Crumb mornings — sourdough schedules, oven songs, and a chapter that only talks about rosemary.',
    memoryId: 'mem_book_bread_hymns',
    memoryTitle: 'Bread & Bell: A Bakery Year',
    memorySummary:
      'Read Bread & Bell: A Bakery Year at the book nook — Clara’s sourdough mornings, set down in print like they deserved.',
  },
  {
    id: 'night_orchard',
    title: 'The Night Orchard',
    blurb:
      'Essays on crabapples after dusk: moth lanterns, slow sap, and why the keeper walks the rows when nobody else does.',
    memoryId: 'mem_book_night_orchard',
    memoryTitle: 'The Night Orchard',
    memorySummary:
      'Finished The Night Orchard in the book nook — suddenly Rowan’s dusk walks through Fern Hollow make perfect sense.',
  },
];

const NOOK_BOOK_MAP: Record<NookBookId, NookBookDef> = NOOK_BOOKS.reduce(
  (acc, book) => {
    acc[book.id] = book;
    return acc;
  },
  {} as Record<NookBookId, NookBookDef>,
);

/** Deterministic featured-book cycle: one book per day, rotating. Pure & unit-testable. */
export function getFeaturedBookForDay(day: number): NookBookDef {
  const cycleIndex = ((Math.max(1, Math.floor(day)) - 1) % 4 + 4) % 4;
  return NOOK_BOOKS[cycleIndex];
}

/** In-game minutes spent at each book-nook ritual. */
export const NOOK_BROWSE_MINUTES = 12;
export const NOOK_TEA_MINUTES = 6;
export const NOOK_NOTES_MINUTES = 8;

/** The tea Nora pours for readers (from the kettle she keeps warm beside the desk). */
export const NOOK_TEA_ITEM_ID: PersonalItemId = 'chamomile_pear_tea';

export function createInitialNookState(): NookState {
  return {
    shelfBrowsedDay: 0,
    teaSharedDay: 0,
    notesReadDay: 0,
    starterTeaDay: 0,
    booksRead: 0,
    teasShared: 0,
  };
}

// ---------------------------------------------------------------------------
// Interior walkability & routing (mirrors the cottage / greenhouse / bakery contract)
// ---------------------------------------------------------------------------

export function isNookInteriorWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(NOOK_ZONE, x, z, actorRadius);
}

export function resolveNookInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(NOOK_ZONE, current, desired, actorRadius);
}

const NOOK_HUBS: readonly Vec2[] = [
  { x: 2.2, z: 0.0 }, // Front bookshop threshold west of east door
  { x: 1.2, z: -1.4 }, // Archway between stacks, display table, and divider
  { x: 3.8, z: -1.6 }, // East bay window aisle around Staff Picks display
  { x: 2.7, z: -2.85 }, // North passage beside loft staircase and stacks door
  { x: 1.6, z: 1.7 }, // Lending desk alcove between divider and checkout desk
  { x: -1.3, z: -1.1 }, // Central reading gallery between north stacks and archway
  { x: -2.9, z: -0.9 }, // West tea parlor aisle in front of tea console
  { x: -1.3, z: 1.3 }, // Tea parlor sanctuary north-east of reading armchair
  { x: -3.85, z: 2.5 }, // West parlor window passage beside armchair
];

/**
 * The nook_interior collision zone (audit Phase 2) — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. The delegates
 * above and below preserve every exported name, signature and default so
 * the room's spatial batteries run unmodified as the equivalence proof.
 */
export const NOOK_ZONE: SpatialZone = {
  id: 'nook_interior',
  bounds: NOOK_BOUNDS,
  boxes: NOOK_INTERIOR_OBSTACLES,
  hubs: NOOK_HUBS,
};

export function computeNookWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(NOOK_ZONE, from, to, actorRadius);
}

/** One deep reading armchair (indoor seat; visual mesh lives in the rig at the same spot). */
export const NOOK_SEAT_SPOTS = [
  {
    id: 'nook_seat_armchair',
    label: 'Reading Armchair',
    seatPos: { x: -2.68, z: 2.5 },
    approachPos: { x: -2.68, z: 1.25 },
    facingAngle: Math.atan2(-2.68 - -2.68, -0.9 - 2.5), // Facing north-east into the quiet parlor
    seatHeight: 0.5,
    zoneId: 'nook_interior',
    indoor: true,
  },
] as const;

export function selectBestNookTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  const evaluateCandidate = (target: InteractiveTarget, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      bestTarget = target;
    }
  };

  for (const prop of NOOK_INTERACTABLES) {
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
        kind: 'nook_prop',
        id: prop.id,
        nookPropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      },
      effDist + facingPenalty,
    );
  }

  const occupant = getOccupantAt(world, 'nook_interior');
  if (occupant) {
    const resName = RESIDENTS[occupant.residentId]?.name ?? 'Neighbor';
    const dist = Math.min(
      distance2D(world.playerPos, occupant.localPos),
      distance2D(world.playerPos, NOOK_OCCUPANT_APPROACH_POS) + 0.25,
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
            world.activeActivity?.activityId === 'share_featured_reading'
              ? `Share Reading with ${resName}`
              : `Talk to ${resName}`,
          distance: dist,
          worldPos: { ...occupant.localPos },
        },
        dist + facingPenalty - 0.12,
      );
    }
  }

  // Reading armchair seat: offered when unoccupied like the cottage stools and café chair,
  // weighted slightly behind props so aiming at the shelf/desk is never stolen by the chair.
  const chairOccupied = occupant?.stationId === NOOK_CHAIR_STATION_ID;
  if (!chairOccupied) {
    for (const seat of NOOK_SEAT_SPOTS) {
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
  }

  return bestTarget;
}
