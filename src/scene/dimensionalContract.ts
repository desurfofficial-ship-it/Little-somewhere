/**
 * dimensionalContract.ts — WP-A Architectural Dimensional Contract.
 *
 * Establishes the evidence-based dimensional rules that bind the three
 * registries that previously drifted independently (exterior builder
 * literals, interior spatial bounds in src/game/*.ts, and the plot rows in
 * src/game/worldMap.ts). Every measurement this module exposes is IMPORTED
 * from the authoritative source the builders and the simulation use — no
 * dimensional value is duplicated here, so a change to a building's geometry
 * or its room bounds automatically flows into every rule below.
 *
 * Rules (architectural audit §7.1, WP-A authorization §4):
 *
 *   R1  Unit and metric grammar — 1 world unit = 1 metre; exterior door leaf
 *       1.92 m as built; interior ceiling heights come from
 *       INTERIOR_CEILING_HEIGHTS (roomFraming.ts). The greenhouse's 4.4 m
 *       glass-volume profile is the one rule-as-written exception; every
 *       other room still uses the legacy flat 2.85 slab (dated exceptions,
 *       resolved per WP-B package).
 *   R2  Enclosure ratio — interior room area vs visible exterior wall-core
 *       area, target band 100–140%. Per-building core definitions are
 *       explicit (the greenhouse's glass counts fully; the Willow cottage's
 *       core is its main mass, excluding porch and wings). Buildings not yet
 *       reconciled carry dated exceptions whose recorded ratios are
 *       drift-locked by the contract test.
 *   R3  Door contract — the interior door spawn facade must equal the
 *       exterior door facade, and exterior approach points sit inside the
 *       0.3–0.7 m band outside the plot edge, unless an explicit standing
 *       exception says otherwise (the Willow cottage porch mouth).
 *   R4  Window mirroring — exterior glazing and interior window shafts are
 *       compared by wall fraction (fraction of facade wall length). No
 *       machine-readable facade descriptors exist yet, so every building is
 *       registry-marked `pending-wp-b`; each reconciliation package must
 *       export its facade descriptors before the correspondence can be
 *       asserted for it. No artificial windows are created or implied.
 *   R5  Attic truth-telling — exterior elements that promise enclosed attic
 *       volume (gable dormers, loft vents) must correspond to an interior
 *       representation (`implied`/`represented`) or carry a dated exception
 *       that the relevant building package resolves.
 *
 * This module is pure data and pure math (no three.js, no DOM) so the rules
 * stay testable in Node and reusable by debug tooling. Building scenes and
 * measuring real geometry happens in dimensionalContract.test.ts.
 *
 * WP-A boundary: nothing in this file changes any building dimension, plot,
 * collision volume, door position, or visual asset. It observes and locks
 * the authorized starting state.
 */

import { BOX_OBSTACLES, PROP_INTERACTABLES, type BoxObstacle } from '../game/worldMap';
import type { PlayerLocation, Vec2 } from '../game/types';
import { COTTAGE_BOUNDS, COTTAGE_DOOR_SPAWN, COTTAGE_PORCH_EXIT_POS } from '../game/cottage';
import { BAKERY_BOUNDS, BAKERY_DOOR_SPAWN, BAKERY_PORCH_EXIT_POS } from '../game/bakery';
import { NOOK_BOUNDS, NOOK_DOOR_SPAWN, NOOK_PORCH_EXIT_POS } from '../game/bookNook';
import { COPPERWHEEL_BOUNDS, COPPERWHEEL_DOOR_SPAWN, COPPERWHEEL_PORCH_EXIT_POS } from '../game/copperwheel';
import { GREENHOUSE_BOUNDS, GREENHOUSE_DOOR_SPAWN, GREENHOUSE_PORCH_EXIT_POS } from '../game/greenhouse';
import { WOODSHOP_BOUNDS, WOODSHOP_DOOR_SPAWN, WOODSHOP_PORCH_EXIT_POS } from '../game/woodshop';
import {
  DOOR_LEAF_HEIGHT_M,
  GREENHOUSE_GLASS_ENVELOPE,
  STORYBOOK_BUILDING_CORES,
  type BuildingDoorFacade,
} from './builders/buildings';
import { WILLOW_COTTAGE_CORE } from './prototypes/willowLaneDiorama';
import { INTERIOR_CEILING_HEIGHTS } from './roomFraming';

// ---------------------------------------------------------------------------
// R1 — unit and metric grammar
// ---------------------------------------------------------------------------

/** R1: the world is authored in metres — 1 world unit = 1 m. */
export const UNIT_METRES_PER_WORLD_UNIT = 1;

/** R1: exterior door leaf height in metres, as built (buildings.ts door leaf). */
export const R1_DOOR_LEAF_HEIGHT_M = DOOR_LEAF_HEIGHT_M;

/** Interior member of PlayerLocation (contract helper type). */
export type InteriorLocationId = Exclude<PlayerLocation, 'exterior'>;

/**
 * Compile-time interior coverage map: every non-exterior PlayerLocation MUST
 * map to a building record below. Adding a new interior location fails
 * compilation here until its dimensional record, ceiling entry, and exception
 * status are declared — the contract cannot be silently bypassed by new
 * rooms. (WP-C 2026-12-05: the map's sixth entry, woodshop_interior, landed
 * with the Pinecone Woodshop package; the former absence guard is inverted
 * into an existence proof below.)
 */
export const INTERIOR_LOCATION_TO_BUILDING: Record<InteriorLocationId, string> = {
  cottage_interior: 'willow_cottage',
  bakery_interior: 'bakery',
  nook_interior: 'book_nook',
  copperwheel_interior: 'copperwheel_cottage',
  greenhouse_interior: 'greenhouse',
  woodshop_interior: 'woodshop',
};

/**
 * WP-C (2026-12-05): the Pinecone Woodshop interior now EXISTS, so the WP-A
 * absence guard ("'woodshop_interior' extends InteriorLocationId ? never :
 * true") can no longer hold. It is retired by FULFILLMENT, not bypass: the
 * guard inverts into a compile-time existence proof. (The record mapping is
 * separately compile-enforced: INTERIOR_LOCATION_TO_BUILDING is a total
 * Record over InteriorLocationId, so removing the woodshop entry — or the
 * location — fails compilation just as loudly.)
 */
type WoodshopInteriorMustExist = 'woodshop_interior' extends InteriorLocationId ? true : never;
const WOODSHOP_INTERIOR_COMPILE_GUARD: WoodshopInteriorMustExist = true;
void WOODSHOP_INTERIOR_COMPILE_GUARD;

// ---------------------------------------------------------------------------
// R2 — enclosure ratio band, and R3 — door approach band
// ---------------------------------------------------------------------------

/** R2: interior area must fall inside this ratio band over visible core area. */
export const R2_ENCLOSURE_RATIO_BAND = { min: 1.0, max: 1.4 } as const;

/**
 * R3: exterior door ENTRY approach points (the door interactable the player
 * walks to, read live from PROP_INTERACTABLES) sit inside this band outside
 * the plot edge. EXIT re-entry positions (where the player appears after
 * leaving a room) are pinned separately — they stand clear of porch structure
 * and carry no band obligation.
 */
export const R3_DOOR_APPROACH_BAND_M = { min: 0.3, max: 0.7 } as const;

/** Ids of the door entry interactables in PROP_INTERACTABLES (live R3 data). */
export const DOOR_INTERACTABLE_IDS = {
  willow_cottage: 'player_door',
  bakery: 'bakery_door',
  book_nook: 'nook_door',
  copperwheel_cottage: 'copperwheel_door',
  greenhouse: 'greenhouse_door',
  woodshop: 'woodshop_door',
} as const satisfies Record<string, string>;

// ---------------------------------------------------------------------------
// Geometry helpers (pure)
// ---------------------------------------------------------------------------

/** Axis-aligned rectangle in world or interior-local XZ, in metres. */
export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Rectangle area in square metres. */
export function rectArea(r: Rect): number {
  return (r.maxX - r.minX) * (r.maxZ - r.minZ);
}

/** Facade derived from where a door spawn sits against its room bounds. */
export function facadeOfSpawn(spawn: Vec2, bounds: Rect): BuildingDoorFacade {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const dx = Math.abs(spawn.x - cx);
  const dz = Math.abs(spawn.z - cz);
  if (dx >= dz) return spawn.x >= cx ? 'east' : 'west';
  return spawn.z >= cz ? 'south' : 'north';
}

/**
 * R3 approach distance: how far an exterior approach point stands outside
 * the plot edge, measured along the door facade's normal (positive = outside).
 */
export function approachDistanceM(approach: Vec2, plot: Rect, facade: BuildingDoorFacade): number {
  switch (facade) {
    case 'south':
      return approach.z - plot.maxZ;
    case 'north':
      return plot.minZ - approach.z;
    case 'east':
      return approach.x - plot.maxX;
    case 'west':
      return plot.minX - approach.x;
  }
}

/** R4 helper: fraction (0..1) of a wall's length where `coord` sits. */
export function wallFraction(coord: number, wallMin: number, wallMax: number): number {
  const len = wallMax - wallMin;
  if (len <= 0) return 0;
  return (coord - wallMin) / len;
}

/**
 * R4 mapping: interior wall fraction → exterior wall fraction on the
 * corresponding facade segment. Identity while rooms keep uniform wall
 * runs; the mapping point exists so WP-B packages with bay windows,
 * projections, or segmented facades override only this function (plus the
 * per-building descriptor) instead of re-inventing the correspondence test.
 */
export function exteriorWallFractionFromInterior(interiorFraction: number): number {
  return interiorFraction;
}

// ---------------------------------------------------------------------------
// Per-building dimensional records (assembled from imported source data)
// ---------------------------------------------------------------------------

export interface ExteriorCoreSpec {
  /** Visible wall-core width along world X (metres). */
  width: number;
  /** Visible wall-core depth along world Z (metres). */
  depth: number;
  /**
   * Exterior eave height (metres) — the R1 interior-ceiling binding target.
   * `null` for the glass conservatory, whose envelope has no masonry eave
   * (the R1 greenhouse glass-volume exception is rule-as-written).
   */
  wallHeight: number | null;
  /** Facade the exterior door faces. */
  doorFacade: BuildingDoorFacade;
  /** R5 attic promises made by the exterior roof. */
  attic: { dormer: boolean; loftVents: boolean };
  /**
   * What the core area counts and why — the R2 metric is only meaningful
   * with an explicit, per-building core definition (R2 authorization note:
   * never blindly enforce the ratio across unusual footprints).
   */
  coreBasis: string;
}

export interface DoorContractSpec {
  /** Interior door spawn in interior-local coordinates; null = no interior yet. */
  interiorSpawn: Vec2 | null;
  /** Room bounds the spawn is expressed against; null = no interior yet. */
  interiorBounds: Rect | null;
  /**
   * PROP_INTERACTABLES id of the exterior door entry interactable (the live
   * approach datum the player actually walks to); null = no door flow yet.
   */
  entryInteractableId: string | null;
  /**
   * Exterior exit re-entry position (where the player appears after leaving
   * the room, from the *_PORCH_EXIT_POS constants); null = no interior yet.
   * Pinned for drift but intentionally NOT held to the entry band — exits
   * stand clear of porch structure by design.
   */
  exitPos: Vec2 | null;
  /**
   * Standing R3 exception for an entry approach outside the band, with its
   * architectural justification (none today; reserved for porch/apron
   * constructions where the wall-face band does not apply).
   */
  approachException?: { expectedM: number; reason: string };
}

export interface WindowMirrorSpec {
  /**
   * `pending-wp-b`: facade descriptors (exterior glazing + interior shafts,
   * as wall fractions) are not yet exported by the builders, so no
   * correspondence claim is made. `validated`: descriptors exist and the
   * contract test asserts their correspondence.
   */
  status: 'pending-wp-b' | 'validated';
  note: string;
}

export interface AtticSpec {
  /**
   * Interior representation of the attic volume the exterior promises:
   * `none` (flat slab — needs an R5 exception), `implied` (hatch, ladder
   * nook, curtained storage), or `represented` (walkable loft).
   */
  representation: 'none' | 'implied' | 'represented';
  note: string;
}

export interface BuildingDimensionalRecord {
  /** Contract id (also the exception registry key). */
  id: string;
  displayName: string;
  /** BOX_OBSTACLES plot id (plot data is read live from worldMap.ts). */
  plotObstacleId: string;
  /** Interior location covered by this building; null = exterior-only. */
  interiorLocation: InteriorLocationId | null;
  exterior: ExteriorCoreSpec;
  door: DoorContractSpec;
  windowMirroring: WindowMirrorSpec;
  attic: AtticSpec;
}

const WILLOW_CORE_BASIS =
  'main lime-plaster mass only (WILLOW_COTTAGE_CORE); the covered east porch ' +
  '(local x +1.86..+3.34) and the auxiliary wings are excluded from the core, ' +
  'matching the owner-approved reference audit (2026-12-04) Table 5 measurement';

/**
 * Map a builder core constant onto the contract's exterior spec. The builder
 * record names its door field `doorSide`; the contract normalizes it to
 * `doorFacade` so spawn-facade comparisons stay unambiguous. Cited core
 * values are the owner-approved reference audit (2026-12-04) Table 5 rows.
 */
function coreSpec(
  core: (typeof STORYBOOK_BUILDING_CORES)[keyof typeof STORYBOOK_BUILDING_CORES],
  coreBasis: string,
): ExteriorCoreSpec {
  return {
    width: core.width,
    depth: core.depth,
    wallHeight: core.wallHeight,
    doorFacade: core.doorSide,
    attic: { dormer: core.attic.dormer, loftVents: core.attic.loftVents },
    coreBasis,
  };
}

export const DIMENSIONAL_CONTRACT_BUILDINGS: readonly BuildingDimensionalRecord[] = [
  {
    id: 'willow_cottage',
    displayName: 'Willow Step Cottage',
    plotObstacleId: 'player_cottage',
    interiorLocation: 'cottage_interior',
    exterior: {
      width: WILLOW_COTTAGE_CORE.wallW,
      depth: WILLOW_COTTAGE_CORE.wallD,
      wallHeight: WILLOW_COTTAGE_CORE.wallH,
      doorFacade: WILLOW_COTTAGE_CORE.doorFacade,
      attic: { dormer: true, loftVents: false },
      coreBasis: WILLOW_CORE_BASIS,
    },
    door: {
      interiorSpawn: COTTAGE_DOOR_SPAWN,
      interiorBounds: COTTAGE_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.willow_cottage,
      exitPos: COTTAGE_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'pending-wp-b',
      note: 'north kitchen window shaft and exterior glazing must be exported as wall-fraction descriptors; WP-B5 reconciled the dimensions but the facade-descriptor export rides with the next cottage touch (honest pending state retained)',
    },
    attic: {
      representation: 'implied',
      note: 'WP-B5 (2026-12-05): the ridge dormer promise is acknowledged by the interior implied-attic nook (cottage_attic_nook: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail — floor-space-free); exception removed',
    },
  },
  {
    id: 'bakery',
    displayName: 'Hearth & Crumb Bakery',
    plotObstacleId: 'bakery',
    interiorLocation: 'bakery_interior',
    exterior: coreSpec(
      STORYBOOK_BUILDING_CORES.bakery,
      'cottage-core wall box (STORYBOOK_BUILDING_CORES.bakery); bake-oven bump-out, café wing and scullery lean-to excluded',
    ),
    door: {
      interiorSpawn: BAKERY_DOOR_SPAWN,
      interiorBounds: BAKERY_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.bakery,
      exitPos: BAKERY_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'validated',
      note: 'WP-B1 (2026-12-05) exported facade descriptors as geometry echoes: exterior glazing (core recipe windows + door leaf + east bow window + west bakehouse-wing kitchen window) pairs with the interior west kitchen shaft (coord 1.1), east café bay shaft (coord 1.45), and interior door window (coord 0) by shared wall-line coordinates — asserted in dimensionalContract.test.ts',
    },
    attic: {
      representation: 'implied',
      note: 'WP-B1 (2026-12-05): the loft-vent promise is acknowledged by the interior implied-attic nook (boarded ceiling hatch, ajar lid, pull cord, folded ladder rail — bakery_attic_nook, floor-space-free); exception removed',
    },
  },
  {
    id: 'book_nook',
    displayName: 'Linden Book Nook',
    plotObstacleId: 'book_nook',
    interiorLocation: 'nook_interior',
    exterior: coreSpec(
      STORYBOOK_BUILDING_CORES.bookNook,
      'cottage-core wall box (STORYBOOK_BUILDING_CORES.bookNook); bay reading projection, tea wing and reading alcove excluded — the audit target state counts the bay separately (accepted shop-with-bay exception)',
    ),
    door: {
      interiorSpawn: NOOK_DOOR_SPAWN,
      interiorBounds: NOOK_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.book_nook,
      exitPos: NOOK_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'validated',
      note: 'WP-B2 (2026-12-05) exported facade descriptors as geometry echoes: exterior glazing (core recipe north + west windows + door leaf + east bay front pane at coord -1.45) pairs with the interior west shaft (coord 0), north reading-alcove shaft (coord 0), east bay shaft (coord -1.45), and interior door window (coord 0) by shared wall-line coordinates — asserted in dimensionalContract.test.ts',
    },
    attic: {
      representation: 'implied',
      note: 'WP-B2 (2026-12-05): the north loft ridge dormer + loft-vent promise is acknowledged by the interior implied-attic nook (nook_attic_nook: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail beside the loft-stair deck — floor-space-free); exception removed',
    },
  },
  {
    id: 'copperwheel_cottage',
    displayName: 'Copperwheel Cottage',
    plotObstacleId: 'workshop_arthur',
    interiorLocation: 'copperwheel_interior',
    exterior: coreSpec(
      STORYBOOK_BUILDING_CORES.copperwheel,
      'cottage-core wall box (STORYBOOK_BUILDING_CORES.copperwheel); brass oriel, hearth wing and sleeping-alcove wing excluded',
    ),
    door: {
      interiorSpawn: COPPERWHEEL_DOOR_SPAWN,
      interiorBounds: COPPERWHEEL_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.copperwheel_cottage,
      exitPos: COPPERWHEEL_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'validated',
      note: 'WP-B3 (2026-12-05) exported facade descriptors as geometry echoes: exterior glazing (oriel pane west -0.55 + east alcove-wing pane east -0.25 + core north window 0 + door leaf 0) pairs with the interior west workshop shaft (coord -0.55) and interior door window (coord 0) by shared wall-line coordinates — asserted in dimensionalContract.test.ts',
    },
    attic: {
      representation: 'implied',
      note: 'WP-B3 (2026-12-05): the north horology ridge dormer + loft-vent promise is acknowledged by the interior implied-attic nook (cw_attic_nook: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail on the workshop beam — floor-space-free); exception removed',
    },
  },
  {
    id: 'greenhouse',
    displayName: 'Sunbeam Greenhouse',
    plotObstacleId: 'greenhouse',
    interiorLocation: 'greenhouse_interior',
    exterior: {
      width: GREENHOUSE_GLASS_ENVELOPE.eastX - GREENHOUSE_GLASS_ENVELOPE.westX,
      depth: GREENHOUSE_GLASS_ENVELOPE.southZ - GREENHOUSE_GLASS_ENVELOPE.northZ,
      wallHeight: null,
      doorFacade: GREENHOUSE_GLASS_ENVELOPE.doorFacade,
      attic: { dormer: false, loftVents: false },
      coreBasis:
        'full glass envelope (GREENHOUSE_GLASS_ENVELOPE) — R2 counts greenhouse glass ' +
        'fully per the rule-as-written exception; dwarf wall, ridge monitor and louvre panels excluded from nothing',
    },
    door: {
      interiorSpawn: GREENHOUSE_DOOR_SPAWN,
      interiorBounds: GREENHOUSE_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.greenhouse,
      exitPos: GREENHOUSE_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'validated',
      note: 'WP-B4 (2026-12-05): glass banding is itself glazing — the four fully-glazed envelope facades pair with the interior glass walls by facade (north/east/south continuous bands; west split around the door at interior z 1.5); the contract glass-envelope test verifies the record against the built dwarf course and the rig carries glazing on all four facades',
    },
    attic: {
      representation: 'none',
      note: 'glass conservatory — the ridge monitor is ventilation architecture, not a gable attic promise; no R5 obligation',
    },
  },
  {
    id: 'woodshop',
    displayName: 'Pinecone Woodshop',
    plotObstacleId: 'workshop_barnaby',
    interiorLocation: 'woodshop_interior',
    exterior: coreSpec(
      STORYBOOK_BUILDING_CORES.woodshop,
      'cottage-core wall box (STORYBOOK_BUILDING_CORES.woodshop); east joinery cross-wing and north lathe lean-to excluded',
    ),
    door: {
      interiorSpawn: WOODSHOP_DOOR_SPAWN,
      interiorBounds: WOODSHOP_BOUNDS,
      entryInteractableId: DOOR_INTERACTABLE_IDS.woodshop,
      exitPos: WOODSHOP_PORCH_EXIT_POS,
    },
    windowMirroring: {
      status: 'validated',
      note: 'WP-C (2026-12-05) exported facade descriptors as geometry echoes: exterior glazing (core north window coord 0 + core east window coord 0 + west door-leaf window coord 0) pairs with the interior north plans-wall shaft (coord 0), east joinery-wing shaft (coord 0), and the interior west door-leaf window (coord 0 — the west facade\'s only glazing is the glazed door leaf, which doubles as the Table 9 "west shaft over the workbench": the workbench run sits directly beside the door) by shared wall-line coordinates — asserted in dimensionalContract.test.ts',
    },
    attic: {
      representation: 'implied',
      note: 'WP-C (2026-12-05): the recipe dormer + loft-vent promise is acknowledged by the interior implied-attic nook (woodshop_attic_nook: boarded ceiling hatch, ajar lid, pull cord, folded ladder rail on the lathe beam — floor-space-free); exception removed',
    },
  },
];

/** Look up a record by contract id. */
export function getDimensionalRecord(buildingId: string): BuildingDimensionalRecord | undefined {
  return DIMENSIONAL_CONTRACT_BUILDINGS.find((b) => b.id === buildingId);
}

/** Plot row for a record, read live from BOX_OBSTACLES (never copied). */
export function getPlotFor(record: BuildingDimensionalRecord): BoxObstacle | undefined {
  return BOX_OBSTACLES.find((b) => b.id === record.plotObstacleId);
}

// ---------------------------------------------------------------------------
// Exception registry — dated, per-building, per-rule; shrink-only by design
// ---------------------------------------------------------------------------

export type ContractRule = 'R1' | 'R2' | 'R3' | 'R5';

/** Authorized packages allowed to resolve exceptions (WP-A authorization §1). */
export type ResolvingPackage = 'WP-B1' | 'WP-B2' | 'WP-B3' | 'WP-B4' | 'WP-B5' | 'WP-C';

export interface DimensionalContractException {
  buildingId: string;
  rule: ContractRule;
  reason: string;
  filedOn: string;
  /** Package that must remove the exception; undefined for standing design. */
  resolvedBy?: ResolvingPackage;
  /**
   * Standing exceptions are accepted permanent design (reviewed each WP-E),
   * not transitional debt.
   */
  standing?: boolean;
  /**
   * R2 transitional exceptions lock the measured ratio at authorization time;
   * the contract test fails if the live ratio drifts from this value while
   * the exception stands.
   */
  measuredEnclosureRatio?: number;
}

function r2(buildingId: string, resolvedBy: ResolvingPackage, measured: number, reason: string): DimensionalContractException {
  return { buildingId, rule: 'R2', reason, filedOn: '2026-12-05', resolvedBy, measuredEnclosureRatio: measured };
}

function r5(buildingId: string, resolvedBy: ResolvingPackage, reason: string): DimensionalContractException {
  return { buildingId, rule: 'R5', reason, filedOn: '2026-12-05', resolvedBy };
}

/**
 * Dated exception registry (owner-approved reference audit 2026-12-04, §7.1
 * rules and §10.1 risk-mitigation discipline: explicit, justified, testable,
 * dated per-building entries, WP-E requires the list empty or expiring;
 * shrink-only). Entries may only be REMOVED as their packages land.
 */
export const DIMENSIONAL_CONTRACT_EXCEPTIONS: readonly DimensionalContractException[] = [
  // --- R1: legacy flat 2.85 m ceiling slabs pending per-building binding ---
  // (WP-B1 removed the bakery entry: bakery_interior now binds to its 2.75 eave.
  //  WP-B2 removed the book nook entry: nook_interior now binds to its 2.58 eave.
  //  WP-B3 removed the copperwheel entry: copperwheel_interior binds to its 2.62 eave.)

  // --- R2: interiors enlarged past the band by commit 779bb07, Option 3 authorized ---
  // Target ratios are the per-building plans of the owner-approved reference
  // audit (2026-12-04) Table 8 — they exceed the band only where that table
  // explicitly accepts an exception (nook bay-counted, copperwheel near-enclosure).
  // (WP-B1 removed the bakery entry: core 8.0 x 6.0 with interior 9.6 x 6.8
  //  lands at 1.36, inside the band.
  //  WP-B2 reconciled the book nook: core 6.4 x 5.6 with interior 8.8 x 6.6
  //  lands at 1.62 — the audit's accepted shop-with-bay state, now a STANDING
  //  design exception: the bay reading projection is counted by the accepted
  //  design (§10.3), mitigated by R4 validated descriptors and the R5 implied
  //  loft. Reviewed at each WP-E per the standing-exception discipline.)
  {
    buildingId: 'book_nook',
    rule: 'R2',
    reason: 'reconciled shop-with-bay design (WP-B2, 2026-12-05): interior 58.08 m2 vs 35.84 m2 core = 1.62, the reference audit Table 8 accepted exception with the bay counted; mitigated by R4 validated facade descriptors and the R5 implied loft',
    filedOn: '2026-12-05',
    standing: true,
    measuredEnclosureRatio: 1.621,
  },

  // --- R5: attic promises without interior representation yet ---
  // (WP-B1 removed the bakery entry via the implied-attic nook; WP-B2 removed
  //  the book nook entry via nook_attic_nook; WP-B3 removed the copperwheel
  //  entry via cw_attic_nook; WP-C removed the woodshop entry via
  //  woodshop_attic_nook. The registry now carries ZERO R5 entries.)
];

// ---------------------------------------------------------------------------
// Validation — structured results consumed by the contract test and debug tooling
// ---------------------------------------------------------------------------

export interface EnclosureReading {
  buildingId: string;
  interiorAreaM2: number | null;
  coreAreaM2: number;
  /** interior / core; null when the building has no interior (woodshop). */
  ratio: number | null;
  inBand: boolean | null;
  exceptionId: string | null;
  detail: string;
}

export interface DoorReading {
  buildingId: string;
  spawnFacade: BuildingDoorFacade | null;
  exteriorFacade: BuildingDoorFacade;
  spawnFacadeMatchesExterior: boolean | null;
  /** Entry approach distance from the live PROP_INTERACTABLES door row. */
  entryApproachM: number | null;
  entryInBand: boolean | null;
  /** Exit re-entry distance from the *_PORCH_EXIT_POS constant (pinned, no band). */
  exitDistanceM: number | null;
  exceptionId: string | null;
  detail: string;
}

export interface CeilingReading {
  buildingId: string;
  interiorLocation: string;
  ceilingM: number;
  eaveM: number | null;
  /** Ceiling exceeds the exterior eave — needs a dated R1 exception. */
  exceedsEave: boolean | null;
  exceptionId: string | null;
  detail: string;
}

export interface AtticReading {
  buildingId: string;
  promisesAttic: boolean;
  representation: 'none' | 'implied' | 'represented';
  exceptionId: string | null;
  detail: string;
}

export interface ContractReport {
  enclosure: EnclosureReading[];
  doors: DoorReading[];
  ceilings: CeilingReading[];
  attic: AtticReading[];
  registry: {
    buildings: number;
    interiorBuildings: number;
    exteriorOnlyBuildings: number;
    exceptions: number;
    transitionalExceptions: number;
    standingExceptions: number;
  };
}

function findException(buildingId: string, rule: ContractRule): DimensionalContractException | undefined {
  return DIMENSIONAL_CONTRACT_EXCEPTIONS.find((e) => e.buildingId === buildingId && e.rule === rule);
}

/** R2 readings for every building (ratio vs band, exceptions honored). */
export function readEnclosureRatios(): EnclosureReading[] {
  return DIMENSIONAL_CONTRACT_BUILDINGS.map((b) => {
    const coreArea = rectArea({ minX: 0, maxX: b.exterior.width, minZ: 0, maxZ: b.exterior.depth });
    const exception = findException(b.id, 'R2');
    if (b.interiorLocation === null || b.door.interiorBounds === null) {
      return {
        buildingId: b.id,
        interiorAreaM2: null,
        coreAreaM2: coreArea,
        ratio: null,
        inBand: null,
        exceptionId: exception?.buildingId ?? null,
        detail: 'exterior-only building — no interior to measure (WP-C builds it inside the R2 band)',
      };
    }
    const interiorArea = rectArea(b.door.interiorBounds);
    const ratio = interiorArea / coreArea;
    const inBand = ratio >= R2_ENCLOSURE_RATIO_BAND.min && ratio <= R2_ENCLOSURE_RATIO_BAND.max;
    return {
      buildingId: b.id,
      interiorAreaM2: interiorArea,
      coreAreaM2: coreArea,
      ratio,
      inBand: exception ? true : inBand,
      exceptionId: exception ? `${b.id}:R2` : null,
      detail: exception
        ? `out-of-band by authorization: ${exception.reason}`
        : 'inside the R2 band',
    };
  });
}

/** R3 readings: spawn facade vs exterior facade, and entry/exit approach data. */
export function readDoorContract(): DoorReading[] {
  return DIMENSIONAL_CONTRACT_BUILDINGS.map((b) => {
    const plot = getPlotFor(b);
    if (!plot) {
      throw new Error(`dimensional contract: no BOX_OBSTACLES plot for ${b.plotObstacleId}`);
    }
    const { interiorSpawn, interiorBounds, entryInteractableId, exitPos } = b.door;
    const spawnFacade = interiorSpawn && interiorBounds ? facadeOfSpawn(interiorSpawn, interiorBounds) : null;
    const spawnFacadeMatchesExterior = spawnFacade === null ? null : spawnFacade === b.exterior.doorFacade;
    const entryRow = entryInteractableId
      ? PROP_INTERACTABLES.find((p) => p.id === entryInteractableId)
      : undefined;
    if (entryInteractableId && !entryRow) {
      throw new Error(`dimensional contract: no PROP_INTERACTABLES door row '${entryInteractableId}' for ${b.id}`);
    }
    const entryApproachM = entryRow
      ? approachDistanceM({ x: entryRow.x, z: entryRow.z }, plot, b.exterior.doorFacade)
      : null;
    const entryInBand =
      entryApproachM === null
        ? null
        : entryApproachM >= R3_DOOR_APPROACH_BAND_M.min && entryApproachM <= R3_DOOR_APPROACH_BAND_M.max;
    const exitDistanceM = exitPos
      ? approachDistanceM(exitPos, plot, b.exterior.doorFacade)
      : null;
    const exception = b.door.approachException;
    return {
      buildingId: b.id,
      spawnFacade,
      exteriorFacade: b.exterior.doorFacade,
      spawnFacadeMatchesExterior,
      entryApproachM,
      entryInBand: exception ? true : entryInBand,
      exitDistanceM,
      exceptionId: exception ? `${b.id}:R3` : null,
      detail: exception
        ? `standing entry-approach exception: ${exception.reason}`
        : 'door facade, live entry interactable, and exit re-entry point within contract',
    };
  });
}

/**
 * R1 readings: interior ceiling vs exterior eave per building. A ceiling
 * above its eave is allowed only while a dated R1 exception stands; once a
 * WP-B package binds the ceiling to the eave, a stale exception fails the
 * contract.
 */
export function readCeilingCompliance(): CeilingReading[] {
  return DIMENSIONAL_CONTRACT_BUILDINGS.map((b) => {
    if (b.interiorLocation === null) {
      return {
        buildingId: b.id,
        interiorLocation: '',
        ceilingM: NaN,
        eaveM: b.exterior.wallHeight,
        exceedsEave: null,
        exceptionId: null,
        detail: 'exterior-only — no interior ceiling yet (WP-C binds one to the 2.48 eave)',
      };
    }
    const ceiling = INTERIOR_CEILING_HEIGHTS[b.interiorLocation];
    const eave = b.exterior.wallHeight;
    const exceedsEave = eave === null ? null : ceiling > eave;
    const exception = findException(b.id, 'R1');
    return {
      buildingId: b.id,
      interiorLocation: b.interiorLocation,
      ceilingM: ceiling,
      eaveM: eave,
      exceedsEave,
      exceptionId: exception ? `${b.id}:R1` : null,
      detail:
        eave === null
          ? 'glass conservatory — no masonry eave; the 4.4 m glass-volume profile is rule-as-written'
          : exceedsEave
            ? `ceiling ${ceiling} m exceeds the ${eave} m eave — dated R1 exception required until WP-B binds it`
            : `ceiling ${ceiling} m at or under the ${eave} m eave — R1 compliant`,
    };
  });
}

/** R5 readings: attic promises vs interior representation, exceptions honored. */
export function readAtticTruth(): AtticReading[] {
  return DIMENSIONAL_CONTRACT_BUILDINGS.map((b) => {
    const promises = b.exterior.attic.dormer || b.exterior.attic.loftVents;
    const exception = findException(b.id, 'R5');
    return {
      buildingId: b.id,
      promisesAttic: promises,
      representation: b.attic.representation,
      exceptionId: exception ? `${b.id}:R5` : null,
      detail: b.attic.note,
    };
  });
}

/** R1 sanity readings over the imported metric data (unit-grammar check). */
export function validateUnitGrammar(): { pass: boolean; failures: string[] } {
  const failures: string[] = [];
  if (UNIT_METRES_PER_WORLD_UNIT !== 1) {
    failures.push('UNIT_METRES_PER_WORLD_UNIT must be 1');
  }
  if (R1_DOOR_LEAF_HEIGHT_M < 1.8 || R1_DOOR_LEAF_HEIGHT_M > 2.1) {
    failures.push(`exterior door leaf ${R1_DOOR_LEAF_HEIGHT_M} m is outside the human-scale band`);
  }
  for (const b of DIMENSIONAL_CONTRACT_BUILDINGS) {
    if (b.exterior.width < 2 || b.exterior.width > 16 || b.exterior.depth < 2 || b.exterior.depth > 16) {
      failures.push(`${b.id}: core ${b.exterior.width}x${b.exterior.depth} outside metre-scale plausibility`);
    }
    const plot = getPlotFor(b);
    if (!plot) {
      failures.push(`${b.id}: missing plot ${b.plotObstacleId}`);
      continue;
    }
    const pw = plot.maxX - plot.minX;
    const pd = plot.maxZ - plot.minZ;
    if (pw < 4 || pw > 20 || pd < 4 || pd > 20) {
      failures.push(`${b.id}: plot ${pw}x${pd} outside metre-scale plausibility`);
    }
    if (b.door.interiorBounds) {
      const iw = b.door.interiorBounds.maxX - b.door.interiorBounds.minX;
      const id = b.door.interiorBounds.maxZ - b.door.interiorBounds.minZ;
      if (iw < 4 || iw > 20 || id < 4 || id > 20) {
        failures.push(`${b.id}: interior ${iw}x${id} outside metre-scale plausibility`);
      }
    }
    if (b.exterior.wallHeight !== null && (b.exterior.wallHeight < 2 || b.exterior.wallHeight > 4.6)) {
      failures.push(`${b.id}: eave ${b.exterior.wallHeight} m outside metre-scale plausibility`);
    }
  }
  for (const [location, ceiling] of Object.entries(INTERIOR_CEILING_HEIGHTS)) {
    if (ceiling < 2 || ceiling > 6) {
      failures.push(`${location}: ceiling ${ceiling} m outside metre-scale plausibility`);
    }
  }
  return { pass: failures.length === 0, failures };
}

/** Full structured report (registry sanity included). */
export function evaluateDimensionalContract(): ContractReport {
  const transitional = DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => !e.standing).length;
  const standing = DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.standing).length;
  return {
    enclosure: readEnclosureRatios(),
    doors: readDoorContract(),
    ceilings: readCeilingCompliance(),
    attic: readAtticTruth(),
    registry: {
      buildings: DIMENSIONAL_CONTRACT_BUILDINGS.length,
      interiorBuildings: DIMENSIONAL_CONTRACT_BUILDINGS.filter((b) => b.interiorLocation !== null).length,
      exteriorOnlyBuildings: DIMENSIONAL_CONTRACT_BUILDINGS.filter((b) => b.interiorLocation === null).length,
      exceptions: DIMENSIONAL_CONTRACT_EXCEPTIONS.length,
      transitionalExceptions: transitional,
      standingExceptions: standing,
    },
  };
}
