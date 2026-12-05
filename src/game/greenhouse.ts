import {
  GreenhouseCropId,
  GreenhouseGrowthStage,
  GreenhouseInteractableId,
  GreenhousePlotState,
  GreenhouseState,
  InteractiveTarget,
  PersonalItemId,
  SeasonType,
  Vec2,
  WorldState,
} from './types';
import { PERSONAL_ITEM_MAP } from './inventory';
import { computeFacingAlignment, distance2D } from './worldMap';
import { walkablePoint, resolveZoneMovement, computeZoneWaypoints } from './spatial/query';
import { INTERIOR_RADIUS, SpatialZone } from './spatial/schema';

/**
 * Sunbeam Greenhouse enterable interior (Milestone 3 Build 6).
 *
 * The greenhouse uses the same local-coordinate cutaway pattern as Willow Step Cottage:
 * the interior is its own small room centered on the origin, with its own obstacle table,
 * walkability grid, hub-routed waypoints, and station registry. `GREENHOUSE_BOUNDS` and
 * `GREENHOUSE_INTERIOR_OBSTACLES` must stay mirrored by `src/scene/builders/greenhouseInterior.ts`
 * (enforced by tests on both sides).
 */
export const GREENHOUSE_BOUNDS = {
  // WP-B3-era note: WP-B4 trims the room 10.2 x 7.6 -> 9.2 x 6.4 (58.88 m2)
  // while the glass grows to 7.0 x 6.2 — ratio 1.357, INSIDE the R2 band.
  minX: -4.6,
  maxX: 4.6,
  minZ: -3.2,
  maxZ: 3.2,
} as const;

/** Exterior door approach spot (world coordinates) just outside the greenhouse west wall. */
export const GREENHOUSE_DOOR_POS: Vec2 = { x: 10.15, z: 3.2 };
export const GREENHOUSE_PORCH_EXIT_POS: Vec2 = { x: 9.9, z: 3.2 };
export const GREENHOUSE_PORCH_EXIT_FACING = Math.PI * 0.5; // Facing east toward the glasshouse door

// Building-audit Phase A door-side reconciliation: the interior door sits in the west
// glass wall (opening z 0.9..2.1) so the door the player walks to outside (west, world
// (11.53, 3.2)) is the door they step through inside. Spawn sits inside the enlarged
// 10.2 x 7.6 m conservatory just east of the mat (-4.25, 1.5); facing +π/2 looks east.
export const GREENHOUSE_DOOR_SPAWN: Vec2 = { x: -4.05, z: 1.5 };
export const GREENHOUSE_DOOR_DEFAULT_FACING = Math.PI * 0.5; // Facing inward east into the room

export type GreenhouseObstacleId = GreenhouseInteractableId | 'greenhouse_partition';

export interface GreenhouseInteriorBoxObstacle {
  id: GreenhouseObstacleId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const GREENHOUSE_INTERIOR_OBSTACLES: readonly GreenhouseInteriorBoxObstacle[] = [
  // Cedar potting bench & seed drawers in the north-west potting hall
  // (WP-B4: follows the trimmed 9.2 x 6.4 GREENHOUSE_BOUNDS)
  { id: 'greenhouse_potting', minX: -4.6, maxX: -2.05, minZ: -3.2, maxZ: -2.2 },
  // Central cedar conservatory lattice & archway trellis separating potting hall from east glass atrium
  { id: 'greenhouse_partition', minX: -1.05, maxX: -0.78, minZ: -3.2, maxZ: -1.35 },
  // Long propagation shelf with four shared terracotta pots along the east glass wall
  { id: 'greenhouse_shelf', minX: 3.78, maxX: 4.65, minZ: -2.25, maxZ: 2.25 },
  // Stone rain cistern + copper watering station in the north-east conservatory bay
  { id: 'greenhouse_water', minX: 2.35, maxX: 3.65, minZ: -3.2, maxZ: -2.2 },
  // Mina's botanical worktable & field notes against the south glass wall
  { id: 'greenhouse_table', minX: -1.45, maxX: 1.45, minZ: 2.45, maxZ: 3.2 },
];

export interface GreenhouseInteractable {
  id: GreenhouseInteractableId;
  name: string;
  x: number;
  z: number;
  focusX: number;
  focusZ: number;
  interactRadius: number;
  actionLabel: string;
}

export const GREENHOUSE_INTERACTABLES: readonly GreenhouseInteractable[] = [
  {
    id: 'greenhouse_door',
    name: 'Glasshouse Door',
    x: -4.05,
    z: 1.5,
    focusX: -4.58,
    focusZ: 1.5,
    interactRadius: 1.9,
    actionLabel: 'Step Outside',
  },
  {
    id: 'greenhouse_potting',
    name: 'Potting Bench & Seed Drawers',
    x: -3.5,
    z: -1.7,
    focusX: -3.5,
    focusZ: -3.0,
    interactRadius: 1.85,
    actionLabel: 'Sow Seeds in a Pot',
  },
  {
    id: 'greenhouse_shelf',
    name: 'Growing Shelf',
    x: 3.25,
    z: 0.0,
    focusX: 4.55,
    focusZ: 0.0,
    interactRadius: 1.9,
    actionLabel: 'Check Growing Pots',
  },
  {
    id: 'greenhouse_water',
    name: 'Rain Cistern & Watering Can',
    x: 2.85,
    z: -1.7,
    focusX: 3.0,
    focusZ: -3.0,
    interactRadius: 1.85,
    actionLabel: 'Water the Pots',
  },
  {
    id: 'greenhouse_table',
    name: 'Mina’s Worktable & Field Notes',
    x: 0.1,
    z: 1.95,
    focusX: 0.1,
    focusZ: 3.1,
    interactRadius: 1.85,
    actionLabel: 'Read Mina’s Planting Notes',
  },
];

// ---------------------------------------------------------------------------
// Crops & plots
// ---------------------------------------------------------------------------

export const GREENHOUSE_PLOT_COUNT = 4;

export interface GreenhouseCropDef {
  id: GreenhouseCropId;
  label: string;
  seedItemId: PersonalItemId;
  cropItemId: PersonalItemId;
  /** Watered in-game nights needed from sowing until the pot is ready to harvest. */
  growthNights: number;
  /** Harvest yield of the crop item (a seed of the same crop is always returned). */
  harvestCount: number;
  blurb: string;
}

export const GREENHOUSE_CROPS: readonly GreenhouseCropDef[] = [
  {
    id: 'chamomile',
    label: 'Chamomile',
    seedItemId: 'chamomile_seeds',
    cropItemId: 'chamomile_blossom',
    growthNights: 2,
    harvestCount: 2,
    blurb: 'Honey-scented white blossoms that love a sunny sill — ready after two gentle nights.',
  },
  {
    id: 'lavender',
    label: 'Sweet Lavender',
    seedItemId: 'lavender_seeds',
    cropItemId: 'lavender_sprig',
    growthNights: 2,
    harvestCount: 2,
    blurb: 'Fragrant violet stalks for biscuits, vases, and quiet drawers — ready after two nights.',
  },
  {
    id: 'thyme',
    label: 'Lemon Thyme',
    seedItemId: 'thyme_seeds',
    cropItemId: 'lemon_thyme',
    growthNights: 3,
    harvestCount: 2,
    blurb: 'A patient kitchen herb that sings in warm sourdough — ready after three nights.',
  },
  {
    id: 'foxglove',
    label: 'Wild Foxglove',
    seedItemId: 'foxglove_seeds',
    cropItemId: 'foxglove_bloom',
    growthNights: 3,
    harvestCount: 2,
    blurb: 'Speckled woodland bells from the hollow’s forgotten garden — slow, worth every night.',
  },
  // Gardening Expansion — new crops for outdoor beds. Also growable in the
  // greenhouse, but their seeds are discovered at outdoor garden locations.
  {
    id: 'marigold',
    label: 'Marigold',
    seedItemId: 'marigold_seeds',
    cropItemId: 'marigold_bloom',
    growthNights: 2,
    harvestCount: 2,
    blurb: 'Warm golden pom-poms that brighten any border — ready after two gentle nights.',
  },
  {
    id: 'sage',
    label: 'Garden Sage',
    seedItemId: 'sage_seeds',
    cropItemId: 'sage_sprig',
    growthNights: 3,
    harvestCount: 2,
    blurb: 'Silvery culinary leaves for roasts and stuffings — ready after three patient nights.',
  },
];

const GREENHOUSE_CROP_MAP: Record<GreenhouseCropId, GreenhouseCropDef> = GREENHOUSE_CROPS.reduce(
  (acc, crop) => {
    acc[crop.id] = crop;
    return acc;
  },
  {} as Record<GreenhouseCropId, GreenhouseCropDef>,
);

export function getGreenhouseCrop(cropId: GreenhouseCropId | null | undefined): GreenhouseCropDef | null {
  if (!cropId) return null;
  return GREENHOUSE_CROP_MAP[cropId] ?? null;
}

export function getGreenhouseCropBySeed(
  seedItemId: PersonalItemId,
): GreenhouseCropDef | null {
  return GREENHOUSE_CROPS.find((c) => c.seedItemId === seedItemId) ?? null;
}

/** Field-note planting time and watering time in in-game minutes. */
export const GREENHOUSE_PLANT_MINUTES = 10;
export const GREENHOUSE_WATER_MINUTES = 8;
export const GREENHOUSE_HARVEST_MINUTES = 12;
export const GREENHOUSE_NOTE_READ_MINUTES = 8;

export function createInitialGreenhousePlot(): GreenhousePlotState {
  return {
    cropId: null,
    plantedDay: 0,
    nightsGrown: 0,
    stage: 0,
    wateredToday: false,
    // GA-2 care streak — consecutive watered nights while actively growing.
    waterStreak: 0,
  };
}

export function createInitialGreenhouseState(): GreenhouseState {
  return {
    plots: Array.from({ length: GREENHOUSE_PLOT_COUNT }, () => createInitialGreenhousePlot()),
    noteReadDay: 0,
    totalHarvests: 0,
    totalPlanted: 0,
  };
}

/**
 * Consecutive watered nights of steady care needed for a lush harvest (GA-2).
 * A cozy streak, not a grind: missing a night just waits, nothing ever dies.
 */
export const LUSH_WATER_STREAK_MIN = 3;

/** True when a plot's care streak has ripened into a lush harvest (streak ≥ 3). */
export function isLushStreak(waterStreak: number): boolean {
  return Number.isFinite(waterStreak) && waterStreak >= LUSH_WATER_STREAK_MIN;
}

/**
 * Nightly growth advance applied inside `advanceToNextDay`.
 * A watered pot grows one stage-step per night (see `stageForNights`); an unwatered pot
 * simply waits — nothing ever withers. In winter all growth rests until spring.
 *
 * GA-2 care streaks: each actively-growing plot remembers its consecutive watered nights.
 * A missed night resets the streak (the pot waits, nothing dies), and winter rest starts a
 * fresh streak for spring. Ready pots (stage 3) keep their accumulated streak until harvest
 * so a lazy final day does not erase the care — but winter still resets it.
 */
export function advanceGreenhouseNightlyGrowthInPlace(
  state: GreenhouseState,
  nextSeason: SeasonType,
): GreenhouseState {
  for (const plot of state.plots) {
    if (!plot.cropId) continue;
    if (nextSeason === 'winter') {
      // Pots rest through winter; a fresh streak is a patient streak.
      plot.waterStreak = 0;
    } else if (plot.stage < 3 && plot.wateredToday) {
      plot.nightsGrown += 1;
      plot.stage = stageForNights(plot.nightsGrown, GREENHOUSE_CROP_MAP[plot.cropId].growthNights);
      plot.waterStreak += 1;
    } else if (plot.stage < 3 && !plot.wateredToday) {
      // A missed night resets care; the pot simply waits until the next gentle watering.
      plot.waterStreak = 0;
    }
    plot.wateredToday = false;
  }
  return state;
}

/** Warm prose for a plot's current care streak (GA-2). Deterministic, stateless. */
export function describeCareStreak(waterStreak: number): string {
  if (!(waterStreak > 0)) return 'the pot waits patiently for the next gentle watering';
  if (waterStreak === 1) return 'one night of steady care so far';
  if (waterStreak === 2) return 'two nights of steady care — one more brings a lush harvest';
  return `${waterStreak} nights of steady care — a lush harvest is ripening`;
}

/** Deterministic stage mapping: sprout → leafy → ready, paced by the crop's growth nights. */
export function stageForNights(nightsGrown: number, growthNights: number): GreenhouseGrowthStage {
  if (nightsGrown >= growthNights) return 3;
  return Math.min(2, Math.max(0, nightsGrown)) as GreenhouseGrowthStage;
}

export interface GreenhouseSummary {
  emptyPlots: number;
  growingPlots: number;
  thirstyPlots: number;
  readyPlots: number;
  totalPlots: number;
}

export function summarizeGreenhousePlots(state: GreenhouseState | null | undefined): GreenhouseSummary {
  const plots = state?.plots ?? [];
  let emptyPlots = 0;
  let growingPlots = 0;
  let thirstyPlots = 0;
  let readyPlots = 0;
  for (const plot of plots) {
    if (!plot.cropId) {
      emptyPlots += 1;
    } else if (plot.stage >= 3) {
      readyPlots += 1;
    } else {
      growingPlots += 1;
      if (!plot.wateredToday) thirstyPlots += 1;
    }
  }
  return {
    emptyPlots,
    growingPlots,
    thirstyPlots,
    readyPlots,
    totalPlots: plots.length || GREENHOUSE_PLOT_COUNT,
  };
}

export function describeGreenhouseStage(stage: GreenhouseGrowthStage, cropId: GreenhouseCropId | null): string {
  if (!cropId) return 'An empty terracotta pot with fresh potting soil.';
  const crop = getGreenhouseCrop(cropId);
  const label = crop?.label ?? 'seedling';
  switch (stage) {
    case 0:
      return `Newly sown ${label} seeds tucked under a fine layer of soil.`;
    case 1:
      return `A brave little ${label} sprout has pushed up its first leaves.`;
    case 2:
      return `Leafy young ${label} fills its pot, growing stronger every day.`;
    case 3:
      return `The ${label} is thriving — ready for a gentle harvest.`;
  }
}

// ---------------------------------------------------------------------------
// Interior walkability & routing (mirrors the cottage interior contract)
// ---------------------------------------------------------------------------

export function isGreenhouseInteriorWalkable(
  x: number,
  z: number,
  actorRadius = INTERIOR_RADIUS,
): boolean {
  return walkablePoint(GREENHOUSE_ZONE, x, z, actorRadius);
}

export function resolveGreenhouseInteriorMovement(
  current: Vec2,
  desired: Vec2,
  actorRadius = INTERIOR_RADIUS,
): Vec2 {
  return resolveZoneMovement(GREENHOUSE_ZONE, current, desired, actorRadius);
}

const GREENHOUSE_HUBS: readonly Vec2[] = [
  { x: -3.2, z: 1.5 }, // West entrance & lobby
  { x: -3.2, z: -0.65 }, // North-west potting lounge aisle
  { x: -1.9, z: -0.2 }, // West conservatory passage south of lattice partition
  { x: 0.1, z: -0.45 }, // Central sunlit conservatory atrium
  { x: 0.1, z: 1.55 }, // South botanical study passage above Mina's worktable
  { x: 2.35, z: -0.85 }, // North-east propagation & cistern junction
  { x: 2.75, z: 1.25 }, // South-east conservatory walkway
  { x: 1.15, z: -2.0 }, // North-east conservatory alcove beside cistern
];

/**
 * The greenhouse_interior collision zone (audit Phase 2) — one registry assembly of the
 * authored bounds, obstacle table and interior routing hubs. The delegates
 * above and below preserve every exported name, signature and default so
 * the room's spatial batteries run unmodified as the equivalence proof.
 */
export const GREENHOUSE_ZONE: SpatialZone = {
  id: 'greenhouse_interior',
  bounds: GREENHOUSE_BOUNDS,
  boxes: GREENHOUSE_INTERIOR_OBSTACLES,
  hubs: GREENHOUSE_HUBS,
};

export function computeGreenhouseWaypoints(from: Vec2, to: Vec2, actorRadius = INTERIOR_RADIUS): Vec2[] {
  return computeZoneWaypoints(GREENHOUSE_ZONE, from, to, actorRadius);
}

/** In-room stand positions for each plot pot on the growing shelf (visual positions live in the rig). */
export const GREENHOUSE_PLOT_SHELF_Z: readonly number[] = [-1.5, -0.5, 0.5, 1.5];

export function selectBestGreenhouseTarget(world: WorldState): InteractiveTarget | null {
  let bestTarget: InteractiveTarget | null = null;
  let bestScore = Infinity;

  for (const prop of GREENHOUSE_INTERACTABLES) {
    const dist = distance2D(world.playerPos, { x: prop.x, z: prop.z });
    const focusDist = distance2D(world.playerPos, { x: prop.focusX, z: prop.focusZ });
    const effDist = Math.min(dist, focusDist);
    if (effDist > prop.interactRadius) continue;

    const align = computeFacingAlignment(world.playerPos, world.playerFacing, {
      x: prop.focusX,
      z: prop.focusZ,
    });
    const facingPenalty = (1 - align) * 0.45;
    const score = effDist + facingPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestTarget = {
        kind: 'greenhouse_prop',
        id: prop.id,
        greenhousePropId: prop.id,
        label: prop.name,
        actionLabel: prop.actionLabel,
        distance: effDist,
        worldPos: { x: prop.focusX, z: prop.focusZ },
      };
    }
  }

  return bestTarget;
}
