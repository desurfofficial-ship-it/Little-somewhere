import {
  CopperwheelInteractableId,
  CopperwheelProjectId,
  CopperwheelState,
  InteractiveTarget,
  PersonalItemId,
  Vec2,
  WorldState,
} from './types';
import { computeFacingAlignment, distance2D } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';
import { getOccupantAt } from './occupancy';
import { RESIDENTS } from './residents';

/**
 * Copperwheel Cottage enterable interior (Milestone 3 Build 9).
 *
 * Arthur's home uses the same local-coordinate cutaway pattern as Willow Step Cottage,
 * Sunbeam Greenhouse, Hearth & Crumb Bakery, and Linden Book Nook: a small room centered
 * on the origin with its own obstacle table, walkability grid, hub-routed waypoints, and
 * station registry. `COPPERWHEEL_BOUNDS` and `COPPERWHEEL_INTERIOR_OBSTACLES` must stay
 * mirrored by `src/scene/builders/copperwheelInterior.ts` (enforced by tests on both sides).
 *
 * Design intent (GAME_DESIGN.md): Arthur is a gentle clockmaker perfectionist who locked
 * away his tools after an old rift — the rituals here are watching his patient work,
 * helping with one small mend, and sharing his beloved chamomile tea. No currency, no
 * management loop: one bench project rests on the felt each day, and the mending ledger
 * remembers every piece that came back to ticking.
 */
export const COPPERWHEEL_BOUNDS = {
  minX: -4.7,
  maxX: 4.7,
  minZ: -3.5,
  maxZ: 3.5,
} as const;

/** Exterior door approach spot (world coordinates) just south of Copperwheel's south door.
 *  WP-B3: migrated +0.5 east with the mount; the R3 offsets to the plot edge are unchanged. */
export const COPPERWHEEL_DOOR_POS: Vec2 = { x: 13.6, z: -7.45 };
export const COPPERWHEEL_PORCH_EXIT_POS: Vec2 = { x: 13.6, z: -7.2 };
export const COPPERWHEEL_PORCH_EXIT_FACING = Math.PI; // Facing north back toward the brass-lettered door

export const COPPERWHEEL_DOOR_SPAWN: Vec2 = { x: 1.0, z: 2.85 };
export const COPPERWHEEL_DOOR_DEFAULT_FACING = Math.PI; // Facing inward north into the cottage

/**
 * LR-5 workbench station & occupant placement anchors.
 * `CW_OCCUPANT_POS` keeps Arthur grounded on the workshop floor south of the bench
 * (`z = -2.12`) facing the bench project mount `(-2.7, -2.9)`.
 * `CW_OCCUPANT_APPROACH_POS` stays strictly walkable under actorRadius 0.42.
 */
export const CW_BENCH_STATION_ID = 'cw_bench';
export const CW_OCCUPANT_POS: Vec2 = { x: -3.3, z: -2.12 };
export const CW_OCCUPANT_APPROACH_POS: Vec2 = { x: -2.35, z: -1.75 };
export const CW_OCCUPANT_FACING = Math.atan2(-2.7 - CW_OCCUPANT_POS.x, -2.9 - CW_OCCUPANT_POS.z);

export type CopperwheelStaticObstacleId = 'cw_partition';

export interface CopperwheelInteriorBoxObstacle {
  id: CopperwheelInteractableId | CopperwheelStaticObstacleId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const COPPERWHEEL_INTERIOR_OBSTACLES: readonly CopperwheelInteriorBoxObstacle[] = [
  // Clockmaker's workbench with vise, gear trays and felt mat along the north-west wall
  // (WP-B3: follows the trimmed 9.4 x 7.0 COPPERWHEEL_BOUNDS)
  { id: 'cw_bench', minX: -4.7, maxX: -1.75, minZ: -3.5, maxZ: -2.5 },
  // Glazed timber horology partition dividing the greasy workshop wing from the domestic wing
  { id: 'cw_partition', minX: -0.1, maxX: 0.45, minZ: -3.5, maxZ: -1.1 },
  // Arthur's framed timber sleeping alcove and nightstand in the north-east corner
  { id: 'cw_bed', minX: 2.45, maxX: 4.7, minZ: -3.5, maxZ: -1.9 },
  // Mended-pieces showroom shelf and drawer cabinet along the west wall
  { id: 'cw_shelf', minX: -4.7, maxX: -3.65, minZ: -0.85, maxZ: 0.45 },
  // Copper kettle stove and stone hearth against the east domestic wall
  { id: 'cw_stove', minX: 3.55, maxX: 4.7, minZ: -0.25, maxZ: 1.75 },
  // Deep window armchair with footstool in the south-west parlor corner
  { id: 'cw_chair', minX: -3.35, maxX: -2.0, minZ: 2.05, maxZ: 3.25 },
];

export interface CopperwheelInteractable {
  id: CopperwheelInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const COPPERWHEEL_INTERACTABLES: readonly CopperwheelInteractable[] = [
  {
    id: 'cw_door',
    name: 'Copperwheel Cottage Door',
    x: 1.0,
    z: 3.0,
    focusX: 1.0,
    focusZ: 3.55,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'cw_bench',
    name: 'Clockmaker’s Workbench',
    x: -3.0,
    z: -1.65,
    focusX: -3.15,
    focusZ: -3.35,
    interactRadius: 2.0,
    actionLabel: 'Check the Workbench',
  },
  {
    id: 'cw_bed',
    name: 'Arthur’s Nightstand',
    x: 1.8,
    z: -2.75,
    focusX: 2.65,
    focusZ: -2.85,
    interactRadius: 2.0,
    actionLabel: 'Peek at the Nightstand',
  },
  {
    id: 'cw_shelf',
    name: 'Mended Pieces Shelf',
    x: -2.75,
    z: -0.2,
    focusX: -4.5,
    focusZ: -0.2,
    interactRadius: 2.0,
    actionLabel: 'Read the Mending Ledger',
  },
  {
    id: 'cw_stove',
    name: 'Copper Kettle Stove',
    x: 2.65,
    z: 0.75,
    focusX: 4.5,
    focusZ: 0.75,
    interactRadius: 2.0,
    actionLabel: 'Pour a Chamomile Cup',
  },
];

// ---------------------------------------------------------------------------
// Deterministic workbench project cycle
// ---------------------------------------------------------------------------

export interface CopperwheelProjectDef {
  id: CopperwheelProjectId;
  label: string;
  /** Short sensory line for the bench card. */
  blurb: string;
  /** What "helping with the fine work" means today (flavor for the help ritual). */
  fineWork: string;
  /** One-time memory saved the first time this project is admired. */
  memoryId: string;
  memoryTitle: string;
  memorySummary: string;
}

export const COPPERWHEEL_PROJECTS: readonly CopperwheelProjectDef[] = [
  {
    id: 'orchard_pendulum',
    label: 'The Orchard Pendulum',
    blurb:
      'A long-case pendulum clock half-built of crabwood for the Fern Hollow gate — Rowan asked for something that keeps orchard time, slow as sap.',
    fineWork: 'holding the crabwood case steady while the last pendulum link is trued',
    memoryId: 'mem_cw_project_pendulum',
    memoryTitle: 'The Orchard Pendulum',
    memorySummary:
      'Watched Arthur true the pendulum of a crabwood clock for Fern Hollow’s gate — orchard time, he called it, slow as sap and twice as sweet.',
  },
  {
    id: 'music_box_comb',
    label: 'A Music Box Comb',
    blurb:
      'The brass comb of a beeswax-rubbed cedar music box lies under the loupe — Barnaby sent it over after one of its teeth went quiet mid-lullaby.',
    fineWork: 'damping the bench while each comb tooth is coaxed back into tune',
    memoryId: 'mem_cw_project_comb',
    memoryTitle: 'A Music Box Comb',
    memorySummary:
      'Helped damp the bench while Arthur coaxed a cedar music box’s comb back into tune — one quiet tooth at a time, like teaching a cricket to sing again.',
  },
  {
    id: 'watch_escapement',
    label: 'The Watch Escapement',
    blurb:
      'A courier’s pocket watch ticks unevenly under the lamp — the escapement needs a steadier hand than Jun’s routes allow, so it rests here between deliveries.',
    fineWork: 'passing the oil pinion at exactly the right breath of the escapement',
    memoryId: 'mem_cw_project_escapement',
    memoryTitle: 'The Watch Escapement',
    memorySummary:
      'Watched Arthur calm a courier’s pocket watch with one breath of oil on the escapement — Jun’s routes will run steady again by morning.',
  },
  {
    id: 'bench_rest',
    label: 'Bench Resting',
    blurb:
      'Today the felt is rolled and the tools sleep in their oiled drawer — only the regulator’s tick and the kettle’s whisper keep the room company.',
    fineWork: '',
    memoryId: 'mem_cw_project_rest',
    memoryTitle: 'The Bench at Rest',
    memorySummary:
      'Found Arthur’s workbench rolled and resting, the regulator ticking alone — even clocks take their sabbath, and so does the clockmaker.',
  },
];

const COPPERWHEEL_PROJECT_MAP: Record<CopperwheelProjectId, CopperwheelProjectDef> =
  COPPERWHEEL_PROJECTS.reduce(
    (acc, project) => {
      acc[project.id] = project;
      return acc;
    },
    {} as Record<CopperwheelProjectId, CopperwheelProjectDef>,
  );

/** Deterministic project cycle: one bench project per day, rotating. Pure & unit-testable. */
export function getProjectForDay(day: number): CopperwheelProjectDef {
  const cycleIndex = ((Math.max(1, Math.floor(day)) - 1) % 4 + 4) % 4;
  return COPPERWHEEL_PROJECTS[cycleIndex];
}

/** In-game minutes spent at each Copperwheel ritual. */
export const COPPERWHEEL_BENCH_MINUTES = 10;
export const COPPERWHEEL_TEA_MINUTES = 6;
export const COPPERWHEEL_NOTES_MINUTES = 8;
export const COPPERWHEEL_NIGHTSTAND_MINUTES = 4;

/** The chamomile Arthur keeps warm on his copper kettle (his favorite thing, after escapements). */
export const COPPERWHEEL_TEA_ITEM_ID: PersonalItemId = 'chamomile_pear_tea';

export function createInitialCopperwheelState(): CopperwheelState {
  return {
    benchCheckedDay: 0,
    helpedDay: 0,
    teaSharedDay: 0,
    notesReadDay: 0,
    starterTeaDay: 0,
    projectsAdmired: 0,
    windingSessions: 0,
    teasShared: 0,
  };
}

// ---------------------------------------------------------------------------
// Interior walkability & routing (mirrors the cottage / greenhouse / bakery / nook contract)
// ---------------------------------------------------------------------------

export function isCopperwheelInteriorWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(COPPERWHEEL_ZONE, x, z, actorRadius);
}

export function resolveCopperwheelInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(COPPERWHEEL_ZONE, current, desired, actorRadius);
}

const COPPERWHEEL_HUBS: readonly Vec2[] = [
  { x: 0.5, z: 0.8 }, // Central parlor hub south of glazed partition
  { x: -2.2, z: -1.55 }, // Workshop floor south of workbench
  { x: -1.0, z: -2.4 }, // Workshop aisle between workbench and glazed partition
  { x: -2.8, z: 0.2 }, // Workshop floor in front of showroom shelf
  { x: 1.45, z: -2.2 }, // Domestic vestibule between partition and sleeping alcove
  { x: 2.9, z: -0.9 }, // Hearth threshold between sleeping alcove and copper kettle stove
  { x: 1.0, z: 2.7 }, // South entrance threshold
  { x: -1.35, z: 2.2 }, // Parlor armchair approach hub
  { x: -4.2, z: 2.3 }, // West parlor window alcove beside armchair
];

/**
 * The copperwheel_interior collision zone (audit Phase 2) — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. The delegates
 * above and below preserve every exported name, signature and default so
 * the room's spatial batteries run unmodified as the equivalence proof.
 */
export const COPPERWHEEL_ZONE: SpatialZone = {
  id: 'copperwheel_interior',
  bounds: COPPERWHEEL_BOUNDS,
  boxes: COPPERWHEEL_INTERIOR_OBSTACLES,
  hubs: COPPERWHEEL_HUBS,
};

export function computeCopperwheelWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(COPPERWHEEL_ZONE, from, to, actorRadius);
}

/**
 * One deep window armchair (indoor seat; visual mesh lives in the rig at the same spot).
 */
export const COPPERWHEEL_SEAT_SPOTS = [
  {
    id: 'cw_seat_armchair',
    label: 'Window Armchair',
    seatPos: { x: -2.63, z: 2.75 },
    approachPos: { x: -1.45, z: 2.35 },
    facingAngle: Math.atan2(3.15 - -2.63, 0.75 - 2.75), // Facing north-east across the room toward the hearth
    seatHeight: 0.48,
    zoneId: 'copperwheel_interior',
    indoor: true,
  },
] as const;

export function selectBestCopperwheelTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  const evaluateCandidate = (target: InteractiveTarget, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      bestTarget = target;
    }
  };

  for (const prop of COPPERWHEEL_INTERACTABLES) {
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
        kind: 'copperwheel_prop',
        id: prop.id,
        copperwheelPropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      },
      effDist + facingPenalty,
    );
  }

  // LR-5 occupant target: when Arthur is hosting a shared workbench hour inside
  // Copperwheel Cottage, surface him directly like Nora in Linden Book Nook.
  const occupant = getOccupantAt(world, 'copperwheel_interior');
  if (occupant) {
    const resName = RESIDENTS[occupant.residentId]?.name ?? 'Neighbor';
    const dist = Math.min(
      distance2D(world.playerPos, occupant.localPos),
      distance2D(world.playerPos, CW_OCCUPANT_APPROACH_POS) + 0.25,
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
            world.activeActivity?.activityId === 'share_workbench_hour'
              ? `Share Workbench Hour with ${resName}`
              : `Talk to ${resName}`,
          distance: dist,
          worldPos: { ...occupant.localPos },
        },
        dist + facingPenalty - 0.12,
      );
    }
  }

  // Window armchair seat: offered like the cottage stools and café chair, weighted
  // slightly behind props so aiming at the bench/stove is never stolen by the chair.
  for (const seat of COPPERWHEEL_SEAT_SPOTS) {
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
