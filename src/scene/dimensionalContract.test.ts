import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { MaterialPalette } from './materials';
import {
  DIMENSIONAL_CONTRACT_BUILDINGS,
  DIMENSIONAL_CONTRACT_EXCEPTIONS,
  INTERIOR_LOCATION_TO_BUILDING,
  R1_DOOR_LEAF_HEIGHT_M,
  R2_ENCLOSURE_RATIO_BAND,
  R3_DOOR_APPROACH_BAND_M,
  UNIT_METRES_PER_WORLD_UNIT,
  evaluateDimensionalContract,
  exteriorWallFractionFromInterior,
  getDimensionalRecord,
  readAtticTruth,
  readCeilingCompliance,
  readDoorContract,
  readEnclosureRatios,
  rectArea,
  validateUnitGrammar,
  wallFraction,
  type Rect,
} from './dimensionalContract';
import {
  DOOR_LEAF_HEIGHT_M,
  GREENHOUSE_GLASS_ENVELOPE,
  STORYBOOK_BUILDING_CORES,
  buildStorybookArthurWorkshop,
  buildStorybookBakery,
  buildStorybookBarnabyWoodshop,
  buildStorybookBookNook,
  buildStorybookGreenhouse,
  type BuildingBuildContext,
} from './builders/buildings';
import { buildWillowStepCottage, WILLOW_COTTAGE_CORE } from './prototypes/willowLaneDiorama';
import { INTERIOR_CEILING_HEIGHTS } from './roomFraming';
import { buildHearthCrumbInterior } from './builders/bakeryInterior';
import { buildLindenBookNookInterior } from './builders/bookNookInterior';
import { buildWoodshopInterior } from './builders/woodshopInterior';
import { BOX_OBSTACLES } from '../game/worldMap';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * WP-A dimensional contract tests.
 *
 * These tests assert that the contract module's rules hold against the SAME
 * authoritative data the builders and the simulation use, and — critically —
 * that the declared exterior dimensions still agree with the geometry the
 * builders actually produce (the anti-drift cross-check). See
 * docs/art-direction/building-architecture-audit.md (WP-A addendum).
 */

/** Machine-readable core echo attached by the builders to the core body mesh. */
interface ExteriorWallCoreEcho {
  width: number;
  depth: number;
  wallHeight: number;
  doorSide: string;
  attic: { dormer: boolean; loftVents: boolean };
}

function buildContext(): BuildingBuildContext {
  const palette = new MaterialPalette();
  return {
    palette,
    shadowTex: new THREE.Texture(),
    terracottaRoofTex: new THREE.Texture(),
    sageRoofTex: new THREE.Texture(),
    slateRoofTex: new THREE.Texture(),
    windowMaterials: [],
    lanternMaterials: [],
    flowerGroups: [],
  };
}

/** Builders whose exteriors carry a tagged core-body mesh (all but greenhouse). */
const TAGGED_CORE_BUILDERS: Record<string, (ctx: BuildingBuildContext) => THREE.Object3D> = {
  willow_cottage: (ctx) => buildWillowStepCottage(ctx).group,
  bakery: (ctx) => buildStorybookBakery(ctx),
  book_nook: (ctx) => buildStorybookBookNook(ctx),
  copperwheel_cottage: (ctx) => buildStorybookArthurWorkshop(ctx),
  woodshop: (ctx) => buildStorybookBarnabyWoodshop(ctx),
};

function hasTaggedAtticDormer(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((child) => {
    if (child.userData?.atticDormer === true) found = true;
  });
  return found;
}

// ---------------------------------------------------------------------------
// R1 — unit and metric grammar
// ---------------------------------------------------------------------------

test('contract R1: the world is authored in metres and door leaves stay human-scale', () => {
  assert.equal(UNIT_METRES_PER_WORLD_UNIT, 1);
  assert.equal(R1_DOOR_LEAF_HEIGHT_M, 1.92);
  assert.equal(DOOR_LEAF_HEIGHT_M, 1.92, 'builders and contract must share the door-leaf constant');
  const grammar = validateUnitGrammar();
  assert.deepEqual(grammar.failures, [], `unit grammar failures: ${grammar.failures.join('; ')}`);
  assert.equal(grammar.pass, true);
});

test('contract R1: ceiling registry covers every interior location with plausible heights', () => {
  const entries = Object.entries(INTERIOR_CEILING_HEIGHTS);
  assert.equal(entries.length, 6, 'every interior location must declare a ceiling (compile-enforced)');
  const byId = new Map(entries);
  // The greenhouse 4.4 m glass volume is the rule-as-written R1 exception.
  assert.equal(byId.get('greenhouse_interior'), 4.4);
  // WP-C: the woodshop binds to its 2.48 exterior core wall height.
  assert.equal(byId.get('woodshop_interior'), 2.48);
  for (const [location, height] of entries) {
    assert.ok(height >= 2 && height <= 6, `${location} ceiling ${height} m outside metre plausibility`);
    assert.ok(
      INTERIOR_LOCATION_TO_BUILDING[location as keyof typeof INTERIOR_LOCATION_TO_BUILDING],
      `${location} has no dimensional record`,
    );
  }
});

test('contract R1: built exterior geometry matches the declared core constants exactly', () => {
  for (const record of DIMENSIONAL_CONTRACT_BUILDINGS) {
    const builder = TAGGED_CORE_BUILDERS[record.id];
    if (!builder) continue; // greenhouse: envelope cross-checked separately
    const ctx = buildContext();
    try {
      const root = builder(ctx);
      let echoMesh: THREE.Mesh | undefined;
      root.traverse((child) => {
        if (!echoMesh && child.userData?.exteriorWallCore) echoMesh = child as THREE.Mesh;
      });
      assert.ok(echoMesh, `${record.id}: builder did not tag a core body mesh`);
      const echo = echoMesh!.userData.exteriorWallCore as ExteriorWallCoreEcho;
      // The echo must agree with the ACTUAL built BoxGeometry parameters, not
      // only with the opts the builder was handed.
      const geo = echoMesh!.geometry as THREE.BoxGeometry;
      assert.ok(Math.abs(geo.parameters.width - echo.width) < 1e-9, `${record.id}: core echo width disagrees with built geometry`);
      assert.ok(Math.abs(geo.parameters.depth - echo.depth) < 1e-9, `${record.id}: core echo depth disagrees with built geometry`);
      assert.ok(Math.abs(geo.parameters.height - echo.wallHeight) < 1e-9, `${record.id}: core echo wallHeight disagrees with built geometry`);
      // BoxGeometry(width, height, depth) maps to X / Y / Z.
      assert.equal(geo.parameters.width, record.exterior.width, `${record.id}: declared core width drifted from built geometry`);
      assert.equal(geo.parameters.depth, record.exterior.depth, `${record.id}: declared core depth drifted from built geometry`);
      assert.equal(
        geo.parameters.height,
        record.exterior.wallHeight,
        `${record.id}: declared core wallHeight drifted from built geometry`,
      );
      assert.equal(echo.doorSide, record.exterior.doorFacade, `${record.id}: door facade echo disagrees with record`);
      // R5 attic promises: core echo OR a tagged custom dormer must match the record.
      const builtDormer = echo.attic.dormer || hasTaggedAtticDormer(root);
      assert.equal(
        builtDormer,
        record.exterior.attic.dormer,
        `${record.id}: dormer promise disagrees with the built exterior`,
      );
      // Known limitation, documented in the WP-A addendum: loftVents echoes the
      // craft flag (the declared promise), not a mesh census — vent geometry is
      // decorative detail owned by the builder recipe.
      assert.equal(
        echo.attic.loftVents,
        record.exterior.attic.loftVents,
        `${record.id}: loft-vent promise disagrees with the built exterior`,
      );
    } finally {
      ctx.palette.disposeAll();
    }
  }
});

test('contract R1: greenhouse glass envelope matches its record, builder-local bounds, and the built dwarf wall', () => {
  const record = getDimensionalRecord('greenhouse');
  assert.ok(record, 'greenhouse record missing');
  const width = GREENHOUSE_GLASS_ENVELOPE.eastX - GREENHOUSE_GLASS_ENVELOPE.westX;
  const depth = GREENHOUSE_GLASS_ENVELOPE.southZ - GREENHOUSE_GLASS_ENVELOPE.northZ;
  assert.equal(record.exterior.width, width);
  assert.equal(record.exterior.depth, depth);
  // WP-B4 reconciled state (audit Table 8): glass 7.0 x 6.2.
  assert.ok(Math.abs(width - 7.0) < 1e-9, `glass envelope width ${width} must stay 7.0`);
  assert.ok(Math.abs(depth - 6.2) < 1e-9, `glass envelope depth ${depth} must stay 6.2`);
  // Builder-local bounds comment: envelope strictly within [-3.5, +3.5].
  for (const face of [GREENHOUSE_GLASS_ENVELOPE.westX, GREENHOUSE_GLASS_ENVELOPE.eastX, GREENHOUSE_GLASS_ENVELOPE.northZ, GREENHOUSE_GLASS_ENVELOPE.southZ]) {
    assert.ok(Math.abs(face) <= 3.5, `glass face ${face} outside the builder-local envelope bounds`);
  }
  assert.equal(record.exterior.wallHeight, null, 'glass conservatory has no masonry eave (R1 glass-volume exception)');

  // Built-geometry cross-check: the lowest dwarf course is tagged with its
  // footprint; measure its real Box3 against the envelope-derived expectation
  // (band padding +0.06 X / +0.08 Z per the dwarf-course recipe).
  const ctx = buildContext();
  try {
    const root = buildStorybookGreenhouse(ctx);
    let band: THREE.Mesh | undefined;
    root.traverse((child) => {
      if (!band && child.userData?.exteriorGlassEnvelope) band = child as THREE.Mesh;
    });
    assert.ok(band, 'greenhouse: builder did not tag a dwarf-course mesh');
    const box = new THREE.Box3().setFromObject(band);
    assert.ok(
      Math.abs((box.max.x - box.min.x) - (width + 0.06)) < 1e-6,
      `built dwarf band X ${(box.max.x - box.min.x).toFixed(4)} disagrees with envelope ${width} + 0.06`,
    );
    assert.ok(
      Math.abs((box.max.z - box.min.z) - (depth + 0.08)) < 1e-6,
      `built dwarf band Z ${(box.max.z - box.min.z).toFixed(4)} disagrees with envelope ${depth} + 0.08`,
    );
    const centerX = (box.min.x + box.max.x) / 2;
    const centerZ = (box.min.z + box.max.z) / 2;
    assert.ok(
      Math.abs(centerX - (GREENHOUSE_GLASS_ENVELOPE.westX + GREENHOUSE_GLASS_ENVELOPE.eastX) / 2) < 1e-6,
      `built dwarf band center X ${centerX.toFixed(4)} desynced from the envelope center`,
    );
    assert.ok(
      Math.abs(centerZ - (GREENHOUSE_GLASS_ENVELOPE.northZ + GREENHOUSE_GLASS_ENVELOPE.southZ) / 2) < 1e-6,
      `built dwarf band center Z ${centerZ.toFixed(4)} desynced from the envelope center`,
    );
  } finally {
    ctx.palette.disposeAll();
  }
});

// ---------------------------------------------------------------------------
// R2 — enclosure ratio
// ---------------------------------------------------------------------------

/** Authorization-time ratios from the owner-approved reference audit (2026-12-04).
 *  WP-B1 removed the bakery entry: its reconciled ratio 65.28/48.0 = 1.36 sits
 *  inside the R2 band and is asserted by the generic in-band checks below.
 *  WP-B2 reconciled the book nook: its ratio is asserted by the dedicated
 *  shop-with-bay test below (standing exception, bay counted). */
const AUDITED_RATIOS: Record<string, number> = {};

test('contract R2: the willow cottage lands inside the band after the brook-safe trim', () => {
  const reading = readEnclosureRatios().find((r) => r.buildingId === 'willow_cottage')!;
  assert.ok(reading);
  // WP-B5 reconciled state: interior 8.4 x 5.0 = 42.0 m2 over the widened main
  // mass 5.9 x 5.1 = 30.09 m2 -> 1.396, inside the band; all five zones and
  // every interactable id survive (the audit's 8.4 x 6.6 sketch would exceed
  // the band at 1.84, so the south wall pulls in one span more).
  assert.ok(Math.abs(reading.ratio! - 1.396) < 0.002, `willow ratio ${reading.ratio!.toFixed(4)} must sit inside the band at ~1.40`);
  assert.equal(reading.inBand, true);
  assert.equal(reading.exceptionId, null, 'willow cottage must not carry an R2 exception anymore');
});

test('contract R2: computed enclosure ratios reproduce the audited authorization values', () => {
  const readings = readEnclosureRatios();
  const byId = new Map(readings.map((r) => [r.buildingId, r]));
  for (const [buildingId, audited] of Object.entries(AUDITED_RATIOS)) {
    const reading = byId.get(buildingId);
    assert.ok(reading, `${buildingId} reading missing`);
    assert.ok(reading.ratio !== null, `${buildingId} must have an interior to measure`);
    assert.ok(
      Math.abs(reading.ratio! - audited) < 0.002,
      `${buildingId}: live ratio ${reading.ratio!.toFixed(4)} drifted from the audited ${audited}`,
    );
  }
  // WP-B1: the bakery landed inside the band exactly where the audit planned it.
  const bakery = byId.get('bakery')!;
  assert.ok(bakery.ratio !== null);
  assert.ok(Math.abs(bakery.ratio! - 1.36) < 0.002, `bakery ratio ${bakery.ratio!.toFixed(4)} must be the audit Table 8 target 1.36`);
  assert.equal(bakery.inBand, true);
  assert.equal(bakery.exceptionId, null, 'bakery must not carry an R2 exception anymore');
});

test('contract R2: the book nook reconciles to the accepted shop-with-bay state (bay counted)', () => {
  const reading = readEnclosureRatios().find((r) => r.buildingId === 'book_nook')!;
  assert.ok(reading);
  // Reference audit Table 8 target state: interior 8.8 x 6.6 = 58.08 m2 over
  // core 6.4 x 5.6 = 35.84 m2 -> 1.621 (accepted exception, bay counted).
  assert.ok(Math.abs(reading.ratio! - 1.621) < 0.002, `nook ratio ${reading.ratio!.toFixed(4)} must be the audit Table 8 target 1.62`);
  const exception = DIMENSIONAL_CONTRACT_EXCEPTIONS.find(
    (e) => e.buildingId === 'book_nook' && e.rule === 'R2',
  );
  assert.ok(exception, 'nook keeps an R2 exception for the accepted shop-with-bay design');
  assert.equal(exception.standing, true, 'the nook bay-counted ratio is accepted standing design, not transitional debt');
  assert.equal(exception.resolvedBy, undefined, 'standing exceptions carry no resolving package');
  assert.ok(exception.measuredEnclosureRatio !== undefined);
  assert.ok(
    Math.abs(exception.measuredEnclosureRatio! - reading.ratio!) < 0.002,
    'standing exception stays drift-locked to the live ratio',
  );
});

test('contract R2: the copperwheel lands inside the band at the near-enclosure target', () => {
  const reading = readEnclosureRatios().find((r) => r.buildingId === 'copperwheel_cottage')!;
  assert.ok(reading);
  // WP-B3 reconciled state: interior 9.4 x 7.0 = 65.8 m2 over core 7.6 x 6.2 =
  // 47.12 m2 -> 1.396, inside the band (the audit Table 8 sketch of 9.6 x 7.0
  // would have exceeded it at 1.43, so the interior trims one hand-span more).
  assert.ok(Math.abs(reading.ratio! - 1.396) < 0.002, `copperwheel ratio ${reading.ratio!.toFixed(4)} must sit inside the band at ~1.40`);
  assert.equal(reading.inBand, true);
  assert.equal(reading.exceptionId, null, 'copperwheel must not carry an R2 exception anymore');
});

test('contract R2: the greenhouse lands inside the band at the glass-grown target', () => {
  const reading = readEnclosureRatios().find((r) => r.buildingId === 'greenhouse')!;
  assert.ok(reading);
  // WP-B4 reconciled state: interior 9.2 x 6.4 = 58.88 m2 over glass 7.0 x 6.2
  // = 43.4 m2 -> 1.357, inside the band; the greenhouse R2 exception retires.
  assert.ok(Math.abs(reading.ratio! - 1.357) < 0.002, `greenhouse ratio ${reading.ratio!.toFixed(4)} must sit inside the band at ~1.36`);
  assert.equal(reading.inBand, true);
  assert.equal(reading.exceptionId, null, 'greenhouse must not carry an R2 exception anymore');
});

test('contract R2: every out-of-band interior carries a dated exception; woodshop stays exterior-only', () => {
  const readings = readEnclosureRatios();
  for (const reading of readings) {
    if (reading.ratio === null) {
      assert.equal(reading.buildingId, 'woodshop', 'only the woodshop may lack an interior');
      continue;
    }
    const inBand = reading.ratio >= R2_ENCLOSURE_RATIO_BAND.min && reading.ratio <= R2_ENCLOSURE_RATIO_BAND.max;
    const hasException = reading.exceptionId !== null;
    if (inBand) {
      assert.equal(hasException, false, `${reading.buildingId} is in band but still carries an R2 exception — prune it`);
    } else {
      assert.equal(hasException, true, `${reading.buildingId} is out of band without a dated R2 exception`);
    }
    // Transitional exceptions must be drift-locked to the audited value.
    const exception = DIMENSIONAL_CONTRACT_EXCEPTIONS.find(
      (e) => e.buildingId === reading.buildingId && e.rule === 'R2',
    );
    if (exception) {
      assert.ok(exception.measuredEnclosureRatio !== undefined, `${reading.buildingId} R2 exception must lock its measured ratio`);
      assert.ok(
        Math.abs(exception.measuredEnclosureRatio - reading.ratio!) < 0.002,
        `${reading.buildingId}: exception ratio ${exception.measuredEnclosureRatio} no longer matches the live ratio ${reading.ratio!.toFixed(4)} — update the exception or reconcile the building`,
      );
    }
  }
});

test('contract R2: the woodshop interior lands inside the band without an exception (WP-C)', () => {
  const reading = readEnclosureRatios().find((r) => r.buildingId === 'woodshop');
  assert.ok(reading);
  // WP-C (audit Table 9): room [-3.5,3.5] x [-2.8,2.8] = 7.0 x 5.6 = 39.2 m2
  // over the unchanged 5.6 x 5.2 = 29.12 m2 core — ratio ~= 1.346, INSIDE the
  // 1.00-1.40 band, so no R2 exception is filed (and none may be).
  assert.ok(Math.abs(reading.interiorAreaM2! - 39.2) < 1e-9);
  assert.ok(Math.abs(reading.coreAreaM2 - 29.12) < 1e-9);
  assert.ok(Math.abs(reading.ratio! - 1.3456) < 0.001, `woodshop ratio ${reading.ratio} drifted from the Table 9 target 1.3456`);
  assert.equal(reading.inBand, true);
  assert.equal(reading.exceptionId, null, 'in-band buildings must not carry exceptions');
});

// ---------------------------------------------------------------------------
// R1b — ceiling-to-eave compliance (the R1 binding rule, computed)
// ---------------------------------------------------------------------------

test('contract R1: ceilings above their eave always carry a dated exception; compliant ceilings never do', () => {
  const readings = readCeilingCompliance();
  const byId = new Map(readings.map((r) => [r.buildingId, r]));
  // The known transitional state: two legacy 2.85 slabs over their eaves
  // (WP-B1 removed the bakery entry — its ceiling now binds to the 2.75 eave;
  //  WP-B2 removed the book nook entry — its ceiling now binds to the 2.58 eave).
  const expectedExceedances: Record<string, [number, number]> = {};
  // WP-B5: the willow cottage is R1-compliant — ceiling bound to its 2.52 eave.
  const willow = byId.get('willow_cottage')!;
  assert.equal(willow.ceilingM, 2.52);
  assert.equal(willow.eaveM, 2.52);
  assert.equal(willow.exceedsEave, false, 'willow ceiling must equal its eave after WP-B5');
  assert.equal(willow.exceptionId, null, 'willow must not carry an R1 exception anymore');
  for (const [buildingId, [ceiling, eave]] of Object.entries(expectedExceedances)) {
    const reading = byId.get(buildingId)!;
    assert.equal(reading.exceedsEave, true, `${buildingId}: expected ceiling ${ceiling} > eave ${eave}`);
    assert.equal(reading.ceilingM, ceiling);
    assert.equal(reading.eaveM, eave);
    assert.ok(reading.exceptionId, `${buildingId}: exceedance without a dated R1 exception`);
  }
  // WP-B1: the bakery is R1-compliant — ceiling bound to its eave, no exception.
  const bakery = byId.get('bakery')!;
  assert.equal(bakery.ceilingM, 2.75);
  assert.equal(bakery.eaveM, 2.75);
  assert.equal(bakery.exceedsEave, false, 'bakery ceiling must equal its eave after WP-B1');
  assert.equal(bakery.exceptionId, null, 'bakery must not carry an R1 exception anymore');
  // WP-B3: the copperwheel is R1-compliant — ceiling bound to its 2.62 eave.
  const copperwheel = byId.get('copperwheel_cottage')!;
  assert.equal(copperwheel.ceilingM, 2.62);
  assert.equal(copperwheel.eaveM, 2.62);
  assert.equal(copperwheel.exceedsEave, false, 'copperwheel ceiling must equal its eave after WP-B3');
  assert.equal(copperwheel.exceptionId, null, 'copperwheel must not carry an R1 exception anymore');
  // WP-B2: the book nook is R1-compliant — ceiling bound to its 2.58 eave.
  const nook = byId.get('book_nook')!;
  assert.equal(nook.ceilingM, 2.58);
  assert.equal(nook.eaveM, 2.58);
  assert.equal(nook.exceedsEave, false, 'nook ceiling must equal its eave after WP-B2');
  assert.equal(nook.exceptionId, null, 'nook must not carry an R1 exception anymore');
  for (const reading of readings) {
    if (reading.exceedsEave === false) {
      assert.equal(reading.exceptionId, null, `${reading.buildingId}: R1 compliant but still carries an exception — prune it`);
    }
  }
  // WP-C: the woodshop is R1-compliant — ceiling bound to its 2.48 core wall
  // height (the cottage-core gable box's eave), no exception.
  const woodshop = byId.get('woodshop')!;
  assert.equal(woodshop.ceilingM, 2.48);
  assert.equal(woodshop.eaveM, 2.48);
  assert.equal(woodshop.exceedsEave, false, 'woodshop ceiling must equal its eave after WP-C');
  assert.equal(woodshop.exceptionId, null, 'woodshop must not carry an R1 exception anymore');
  const greenhouse = byId.get('greenhouse');
  assert.ok(greenhouse && greenhouse.exceedsEave === null, 'greenhouse glass volume carries no eave binding');
  assert.equal(greenhouse.exceptionId, null, 'greenhouse needs no R1 exception (rule-as-written glass volume)');
});

// ---------------------------------------------------------------------------
// R3 — door contract
// ---------------------------------------------------------------------------

test('contract R3: interior door spawn facades match exterior door facades', () => {
  const readings = readDoorContract();
  const byId = new Map(readings.map((r) => [r.buildingId, r]));
  for (const record of DIMENSIONAL_CONTRACT_BUILDINGS) {
    const reading = byId.get(record.id)!;
    if (record.interiorLocation === null) {
      assert.equal(reading.spawnFacadeMatchesExterior, null, `${record.id} has no interior yet`);
      continue;
    }
    assert.equal(
      reading.spawnFacadeMatchesExterior,
      true,
      `${record.id}: interior spawn facade ${reading.spawnFacade} does not match exterior facade ${reading.exteriorFacade}`,
    );
  }
});

test('contract R3: live entry interactables sit inside the band; exit re-entry points stay pinned', () => {
  const readings = readDoorContract();
  const byId = new Map(readings.map((r) => [r.buildingId, r]));
  // Entry approach = the PROP_INTERACTABLES door row the player actually walks to.
  const expectedEntry: Record<string, number | null> = {
    willow_cottage: 0.5,
    bakery: 0.65,
    book_nook: 0.6,
    copperwheel_cottage: 0.65,
    greenhouse: 0.65,
    // WP-C: the woodshop west-door approach sits 0.5 m west of the
    // workshop_barnaby plot edge (x 9.0) at the door's world z (13.0).
    woodshop: 0.5,
  };
  for (const [buildingId, expectedDistance] of Object.entries(expectedEntry)) {
    const reading = byId.get(buildingId);
    assert.ok(reading, `${buildingId} door reading missing`);
    if (expectedDistance === null) {
      assert.equal(reading.entryApproachM, null, `${buildingId} must have no entry interactable yet`);
      continue;
    }
    assert.ok(
      Math.abs(reading.entryApproachM! - expectedDistance) < 0.01,
      `${buildingId}: entry approach ${reading.entryApproachM} drifted from the live interactable pin ${expectedDistance}`,
    );
    assert.equal(
      reading.entryInBand,
      true,
      `${buildingId}: live entry approach ${reading.entryApproachM} must sit inside the R3 band`,
    );
    assert.ok(
      reading.entryApproachM! >= R3_DOOR_APPROACH_BAND_M.min && reading.entryApproachM! <= R3_DOOR_APPROACH_BAND_M.max,
      `${buildingId}: in-band claim inconsistent`,
    );
  }
  // Exit re-entry points (post-interior appearance spots) are pinned but
  // deliberately NOT held to the entry band — they clear porch structure.
  const expectedExit: Record<string, number | null> = {
    willow_cottage: 1.0,
    bakery: 0.6,
    book_nook: 0.85,
    copperwheel_cottage: 0.6,
    greenhouse: 0.9,
    // WP-C: the woodshop exit stands 0.85 m west of the plot edge, clear of
    // the door swing and the yard props — pinned, no band obligation.
    woodshop: 0.85,
  };
  for (const [buildingId, expectedDistance] of Object.entries(expectedExit)) {
    const reading = byId.get(buildingId)!;
    if (expectedDistance === null) {
      assert.equal(reading.exitDistanceM, null, `${buildingId} must have no exit re-entry point yet`);
      continue;
    }
    assert.ok(
      reading.exitDistanceM !== null && Math.abs(reading.exitDistanceM - expectedDistance) < 0.01,
      `${buildingId}: exit re-entry point drifted (${reading.exitDistanceM} vs pinned ${expectedDistance})`,
    );
  }
  // No standing R3 exception exists today: every live entry sits in band.
  const standingExceptions = DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.rule === 'R3');
  assert.equal(standingExceptions.length, 0, 'no building needs an R3 exception while all entries sit in band');
});

// ---------------------------------------------------------------------------
// R4 — window mirroring
// ---------------------------------------------------------------------------

test('contract R4: window-mirroring status is registry-complete and honestly pending', () => {
  const VALIDATED = new Set(['bakery', 'book_nook', 'copperwheel_cottage', 'greenhouse', 'woodshop']);
  for (const record of DIMENSIONAL_CONTRACT_BUILDINGS) {
    assert.ok(record.windowMirroring.status === 'pending-wp-b' || record.windowMirroring.status === 'validated');
    if (VALIDATED.has(record.id)) {
      // WP-B1 (bakery) and WP-B2 (book nook) flipped their records to validated
      // with real geometry-echo descriptors.
      assert.equal(record.windowMirroring.status, 'validated');
    } else {
      assert.equal(
        record.windowMirroring.status,
        'pending-wp-b',
        `${record.id}: facade descriptors are not exported yet — a validated claim would be fabricated`,
      );
    }
    assert.ok(record.windowMirroring.note.length > 10, `${record.id}: window note must explain the pending state`);
  }
});

test('contract R4: bakery facade descriptors pair exterior glazing with interior shafts by wall-line coordinate', () => {
  const ctx = buildContext();
  try {
    const exterior = buildStorybookBakery(ctx);
    const interiorRig = buildHearthCrumbInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    const collect = (root: THREE.Object3D, key: 'facadeWindow' | 'interiorWindowShaft') => {
      const found: Array<{ facade: string; coord: number; runLength: number }> = [];
      root.traverse((child) => {
        const echo = child.userData?.[key];
        if (echo) found.push(echo);
      });
      return found;
    };
    const exteriorGlazing = collect(exterior, 'facadeWindow');
    const interiorShafts = collect(interiorRig.group, 'interiorWindowShaft');
    assert.ok(exteriorGlazing.length >= 4, `expected >= 4 echoed exterior glazing descriptors, got ${exteriorGlazing.length}`);
    assert.equal(interiorShafts.length, 3, 'interior west kitchen, east bay, and door window must all carry shaft echoes');
    // Every interior shaft must find exterior glazing on the same facade at the
    // same wall-line coordinate (within a hand-scale 5 cm tolerance).
    for (const shaft of interiorShafts) {
      const partner = exteriorGlazing.find(
        (w) => w.facade === shaft.facade && Math.abs(w.coord - shaft.coord) <= 0.05,
      );
      assert.ok(partner, `interior ${shaft.facade} shaft at coord ${shaft.coord} has no exterior glazing partner`);
    }
    // The pairing claimed by the record must be the pairing the geometry shows.
    const record = getDimensionalRecord('bakery')!;
    assert.equal(record.windowMirroring.status, 'validated');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R5: the bakery loft-vent promise is acknowledged by a built implied-attic nook', () => {
  const ctx = buildContext();
  try {
    const interiorRig = buildHearthCrumbInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    let atticNook: THREE.Object3D | undefined;
    interiorRig.group.traverse((child) => {
      if (!atticNook && child.userData?.atticRepresentation === 'implied') atticNook = child;
    });
    assert.ok(atticNook, 'bakery interior must carry the implied-attic nook (bakery_attic_nook)');
    assert.equal(atticNook!.name, 'bakery_attic_nook');
    // Floor-space-free: every nook child hangs above the walkable head height.
    const box = new THREE.Box3().setFromObject(atticNook!);
    assert.ok(box.min.y >= 1.6, `attic nook must not occupy floor space (min y ${box.min.y.toFixed(2)})`);
    const record = getDimensionalRecord('bakery')!;
    assert.equal(record.attic.representation, 'implied');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R4: book nook facade descriptors pair exterior glazing with interior shafts by wall-line coordinate', () => {
  const ctx = buildContext();
  try {
    const exterior = buildStorybookBookNook(ctx);
    const interiorRig = buildLindenBookNookInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    const collect = (root: THREE.Object3D, key: 'facadeWindow' | 'interiorWindowShaft') => {
      const found: Array<{ facade: string; coord: number; runLength: number }> = [];
      root.traverse((child) => {
        const echo = child.userData?.[key];
        if (echo) found.push(echo);
      });
      return found;
    };
    const exteriorGlazing = collect(exterior, 'facadeWindow');
    const interiorShafts = collect(interiorRig.group, 'interiorWindowShaft');
    // Core recipe: north window, west window, door-leaf window. WP-B2: east bay pane.
    assert.ok(exteriorGlazing.length >= 4, `expected >= 4 echoed exterior glazing descriptors, got ${exteriorGlazing.length}`);
    assert.equal(interiorShafts.length, 4, 'interior west, north alcove, east bay, and door window must all carry shaft echoes');
    // Every interior shaft must find exterior glazing on the same facade at the
    // same wall-line coordinate (within a hand-scale 5 cm tolerance).
    for (const shaft of interiorShafts) {
      const partner = exteriorGlazing.find(
        (w) => w.facade === shaft.facade && Math.abs(w.coord - shaft.coord) <= 0.05,
      );
      assert.ok(partner, `interior ${shaft.facade} shaft at coord ${shaft.coord} has no exterior glazing partner`);
    }
    // The pairing claimed by the record must be the pairing the geometry shows.
    const record = getDimensionalRecord('book_nook')!;
    assert.equal(record.windowMirroring.status, 'validated');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R5: the book nook loft-vent promise is acknowledged by a built implied-attic nook', () => {
  const ctx = buildContext();
  try {
    const interiorRig = buildLindenBookNookInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    let atticNook: THREE.Object3D | undefined;
    interiorRig.group.traverse((child) => {
      if (!atticNook && child.userData?.atticRepresentation === 'implied') atticNook = child;
    });
    assert.ok(atticNook, 'nook interior must carry the implied-attic nook (nook_attic_nook)');
    assert.equal(atticNook!.name, 'nook_attic_nook');
    // Floor-space-free: every nook child hangs above the walkable head height.
    const box = new THREE.Box3().setFromObject(atticNook!);
    assert.ok(box.min.y >= 1.6, `attic nook must not occupy floor space (min y ${box.min.y.toFixed(2)})`);
    const record = getDimensionalRecord('book_nook')!;
    assert.equal(record.attic.representation, 'implied');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R4: woodshop facade descriptors pair exterior glazing with interior shafts by wall-line coordinate (WP-C)', () => {
  const ctx = buildContext();
  try {
    const exterior = buildStorybookBarnabyWoodshop(ctx);
    const interiorRig = buildWoodshopInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    const collect = (root: THREE.Object3D, key: 'facadeWindow' | 'interiorWindowShaft') => {
      const found: Array<{ facade: string; coord: number; runLength: number }> = [];
      root.traverse((child) => {
        const echo = child.userData?.[key];
        if (echo) found.push(echo);
      });
      return found;
    };
    const exteriorGlazing = collect(exterior, 'facadeWindow');
    const interiorShafts = collect(interiorRig.group, 'interiorWindowShaft');
    // Core recipe echoes: north window, east window, west door-leaf window.
    assert.equal(exteriorGlazing.length, 3, 'the woodshop exterior carries exactly the three core-recipe echoes');
    assert.equal(
      interiorShafts.length,
      3,
      'interior north plans-wall shaft, east joinery-wing shaft, and west door-leaf window must all carry shaft echoes',
    );
    // Every interior shaft must find exterior glazing on the same facade at the
    // same wall-line coordinate (within a hand-scale 5 cm tolerance).
    for (const shaft of interiorShafts) {
      const partner = exteriorGlazing.find(
        (w) => w.facade === shaft.facade && Math.abs(w.coord - shaft.coord) <= 0.05,
      );
      assert.ok(partner, `interior ${shaft.facade} shaft at coord ${shaft.coord} has no exterior glazing partner`);
    }
    // And every exterior window is paired (the woodshop is the first room small
    // enough that the correspondence reads both ways).
    for (const glazing of exteriorGlazing) {
      const partner = interiorShafts.find(
        (s) => s.facade === glazing.facade && Math.abs(s.coord - glazing.coord) <= 0.05,
      );
      assert.ok(partner, `exterior ${glazing.facade} window at coord ${glazing.coord} has no interior shaft partner`);
    }
    const record = getDimensionalRecord('woodshop')!;
    assert.equal(record.windowMirroring.status, 'validated');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R5: the woodshop dormer + vent promise is acknowledged by a built implied-attic nook (WP-C)', () => {
  const ctx = buildContext();
  try {
    const interiorRig = buildWoodshopInterior(ctx.palette, new THREE.Texture(), { isSoftwareGl: false });
    let atticNook: THREE.Object3D | undefined;
    interiorRig.group.traverse((child) => {
      if (!atticNook && child.userData?.atticRepresentation === 'implied') atticNook = child;
    });
    assert.ok(atticNook, 'woodshop interior must carry the implied-attic nook (woodshop_attic_nook)');
    assert.equal(atticNook!.name, 'woodshop_attic_nook');
    // Floor-space-free: every nook child hangs above the walkable head height.
    const box = new THREE.Box3().setFromObject(atticNook!);
    assert.ok(box.min.y >= 1.6, `attic nook must not occupy floor space (min y ${box.min.y.toFixed(2)})`);
    const record = getDimensionalRecord('woodshop')!;
    assert.equal(record.attic.representation, 'implied');
    interiorRig.dispose();
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract R4: wall-fraction helpers map interior positions onto exterior facades', () => {
  // Reference audit (2026-12-04) §5.2: bakery west kitchen window at wall-fraction ~0.29 of its run.
  const run: Rect = { minX: -3.8, maxX: 3.8, minZ: 0, maxZ: 0 };
  const fraction = wallFraction(-1.596, run.minX, run.maxX); // -3.8 + 0.29 * 7.6
  assert.ok(Math.abs(fraction - 0.29) < 1e-9);
  // The mapping is identity until a WP-B package overrides it for a segmented facade.
  assert.equal(exteriorWallFractionFromInterior(fraction), fraction);
  // Degenerate walls yield a stable 0 fraction instead of NaN.
  assert.equal(wallFraction(1, 1, 1), 0);
  // Round trip: fraction of a wall reproduces the coordinate.
  const coord = -3.8 + 0.42 * 7.6;
  assert.ok(Math.abs(wallFraction(coord, -3.8, 3.8) - 0.42) < 1e-9);
});

// ---------------------------------------------------------------------------
// R5 — attic truth-telling
// ---------------------------------------------------------------------------

test('contract R5: attic promises either have interior representation or a dated exception', () => {
  const readings = readAtticTruth();
  const byId = new Map(readings.map((r) => [r.buildingId, r]));
  for (const record of DIMENSIONAL_CONTRACT_BUILDINGS) {
    const reading = byId.get(record.id)!;
    if (!reading.promisesAttic) {
      assert.equal(reading.exceptionId, null, `${record.id} makes no attic promise but carries an R5 exception — prune it`);
      continue;
    }
    const represented = reading.representation !== 'none';
    assert.ok(
      represented || reading.exceptionId !== null,
      `${record.id} promises an attic with no representation and no exception`,
    );
  }
});

test('contract R5: greenhouse makes no gable-attic promise', () => {
  const reading = readAtticTruth().find((r) => r.buildingId === 'greenhouse');
  assert.ok(reading);
  assert.equal(reading.promisesAttic, false, 'ridge monitor is ventilation architecture, not an attic promise');
  assert.equal(reading.exceptionId, null);
});

// ---------------------------------------------------------------------------
// Registry integrity
// ---------------------------------------------------------------------------

test('contract registry: interior coverage map is bidirectionally consistent', () => {
  const mappedBuildings = new Set(Object.values(INTERIOR_LOCATION_TO_BUILDING));
  for (const record of DIMENSIONAL_CONTRACT_BUILDINGS) {
    if (record.interiorLocation === null) {
      assert.equal(mappedBuildings.has(record.id), false, `${record.id} has no interior but is mapped as one`);
      continue;
    }
    assert.equal(
      INTERIOR_LOCATION_TO_BUILDING[record.interiorLocation],
      record.id,
      `coverage map for ${record.interiorLocation} points away from its own record`,
    );
  }
  for (const [location, buildingId] of Object.entries(INTERIOR_LOCATION_TO_BUILDING)) {
    const record = getDimensionalRecord(buildingId);
    assert.ok(record, `coverage map target ${buildingId} has no record`);
    assert.equal(record.interiorLocation, location, `${buildingId} record disagrees with the coverage map`);
  }
});

test('contract registry: every exception is dated, justified, resolvable, and unique', () => {
  const ALLOWED_PACKAGES = new Set(['WP-B1', 'WP-B2', 'WP-B3', 'WP-B4', 'WP-B5', 'WP-C']);
  const seen = new Set<string>();
  for (const exception of DIMENSIONAL_CONTRACT_EXCEPTIONS) {
    const key = `${exception.buildingId}:${exception.rule}`;
    assert.equal(seen.has(key), false, `duplicate exception ${key}`);
    seen.add(key);
    assert.ok(getDimensionalRecord(exception.buildingId), `exception ${key} references an unknown building`);
    assert.ok(exception.reason.length > 20, `exception ${key} must carry a real justification`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(exception.filedOn), `exception ${key} must be dated`);
    if (exception.standing) {
      assert.equal(exception.resolvedBy, undefined, `standing exception ${key} must not claim a resolving package`);
    } else {
      assert.ok(exception.resolvedBy, `transitional exception ${key} must name its resolving package`);
      assert.ok(ALLOWED_PACKAGES.has(exception.resolvedBy), `exception ${key} resolves via an unauthorized package`);
    }
    if (exception.rule === 'R2' && !exception.standing) {
      assert.ok(exception.measuredEnclosureRatio !== undefined, `R2 exception ${key} must lock its measured ratio`);
    }
  }
  // Registry state after WP-C: 1 exception — the nook's accepted STANDING R2
  // shop-with-bay design (reviewed each WP-E). ZERO R1 and ZERO R5 entries
  // remain: WP-C removed the woodshop R5 entry via woodshop_attic_nook.
  // Updated deliberately — in the same change set — as WP-B/WP-C packages land.
  assert.equal(DIMENSIONAL_CONTRACT_EXCEPTIONS.length, 1);
  assert.equal(DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.standing).length, 1);
  assert.equal(DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.rule === 'R1').length, 0);
  assert.equal(DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.rule === 'R2').length, 1);
  assert.equal(DIMENSIONAL_CONTRACT_EXCEPTIONS.filter((e) => e.rule === 'R5').length, 0);
});

test('contract registry: full report is coherent', () => {
  const report = evaluateDimensionalContract();
  assert.equal(report.registry.buildings, 6);
  assert.equal(report.registry.interiorBuildings, 6);
  assert.equal(report.registry.exteriorOnlyBuildings, 0);
  assert.equal(report.enclosure.length, 6);
  assert.equal(report.doors.length, 6);
  assert.equal(report.ceilings.length, 6);
  assert.equal(report.attic.length, 6);
  assert.equal(report.registry.exceptions, 1);
  assert.equal(report.registry.transitionalExceptions, 0);
  assert.equal(report.registry.standingExceptions, 1);
});

// ---------------------------------------------------------------------------
// Geometry sanity beyond the echoes (audit cross-verification)
// ---------------------------------------------------------------------------

test('contract geometry: willow main mass agrees with WILLOW_COTTAGE_CORE', () => {
  const ctx = buildContext();
  try {
    const rig = buildWillowStepCottage(ctx);
    let core: THREE.Mesh | undefined;
    rig.group.traverse((child) => {
      if (!core && child.userData?.exteriorWallCore) core = child as THREE.Mesh;
    });
    assert.ok(core, 'willow core mesh missing');
    const geo = core.geometry as THREE.BoxGeometry;
    assert.ok(Math.abs(geo.parameters.width - WILLOW_COTTAGE_CORE.wallW) < 1e-9);
    assert.ok(Math.abs(geo.parameters.depth - WILLOW_COTTAGE_CORE.wallD) < 1e-9);
    assert.ok(Math.abs(geo.parameters.height - WILLOW_COTTAGE_CORE.wallH) < 1e-9);
  } finally {
    ctx.palette.disposeAll();
  }
});

test('contract geometry: template core constants agree with the audited registry values', () => {
  // Bakery (WP-B1) and book nook (WP-B2) record their reconciled Table 8 states;
  // copperwheel and woodshop still record their pre-reconciliation Table 5 state.
  assert.deepEqual(
    {
      bakery: [STORYBOOK_BUILDING_CORES.bakery.width, STORYBOOK_BUILDING_CORES.bakery.depth, STORYBOOK_BUILDING_CORES.bakery.wallHeight],
      bookNook: [STORYBOOK_BUILDING_CORES.bookNook.width, STORYBOOK_BUILDING_CORES.bookNook.depth, STORYBOOK_BUILDING_CORES.bookNook.wallHeight],
      copperwheel: [STORYBOOK_BUILDING_CORES.copperwheel.width, STORYBOOK_BUILDING_CORES.copperwheel.depth, STORYBOOK_BUILDING_CORES.copperwheel.wallHeight],
      woodshop: [STORYBOOK_BUILDING_CORES.woodshop.width, STORYBOOK_BUILDING_CORES.woodshop.depth, STORYBOOK_BUILDING_CORES.woodshop.wallHeight],
    },
    {
      bakery: [8.0, 6.0, 2.75],
      bookNook: [6.4, 5.6, 2.58],
      copperwheel: [7.6, 6.2, 2.62],
      woodshop: [5.6, 5.2, 2.48],
    },
  );
});

test('contract geometry: interior areas reproduce the audited room sizes', () => {
  const areas = new Map(
    DIMENSIONAL_CONTRACT_BUILDINGS.filter((b) => b.door.interiorBounds).map((b) => [
      b.id,
      rectArea(b.door.interiorBounds!),
    ]),
  );
  // WP-B5: the cottage room trimmed 10.4 x 7.6 -> 8.4 x 5.0 (inside the band).
  assert.ok(Math.abs(areas.get('willow_cottage')! - 42.0) < 1e-9);
  // WP-B1: the bakery room trimmed 10.4 x 7.6 -> 9.6 x 6.8 per audit Table 8.
  assert.ok(Math.abs(areas.get('bakery')! - 65.28) < 1e-9);
  // WP-B2: the nook room trimmed 10.0 x 7.6 -> 8.8 x 6.6 per audit Table 8.
  assert.ok(Math.abs(areas.get('book_nook')! - 58.08) < 1e-9);
  // WP-B3: the copperwheel room trimmed 10.2 x 7.6 -> 9.4 x 7.0 (inside the band).
  assert.ok(Math.abs(areas.get('copperwheel_cottage')! - 65.8) < 1e-9);
  // WP-B4: the greenhouse room trimmed 10.2 x 7.6 -> 9.2 x 6.4 (inside the band).
  assert.ok(Math.abs(areas.get('greenhouse')! - 58.88) < 1e-9);
  // WP-C: the woodshop room opened at 7.0 x 5.6 = 39.2 per audit Table 9.
  assert.ok(Math.abs(areas.get('woodshop')! - 39.2) < 1e-9);
});

test('contract census: every storybook building builder maps to a dimensional-contract record', () => {
  // WP-B1 review resolution: a future exterior-only building could previously be
  // added to the scene without contract coverage (independent-review finding).
  // This census pins the NeighborhoodCanvas builder call sites against the
  // contract registry, following the app-shell static-source-analysis pattern.
  // WP-B2 hardening (review finding): the pattern GENERALIZES over storybook
  // builder names so a newly wired 7th building fails this census instead of
  // silently shipping unregistered; known non-building call sites are excluded
  // by name below.
  const canvasPath = fileURLToPath(new URL('./NeighborhoodCanvas.tsx', import.meta.url));
  const source = readFileSync(canvasPath, 'utf8');
  const callSites = new Set<string>();
  const pattern = /build(?:Storybook[A-Z]\w*|WillowStepCottage)\(/g;
  // Known non-building call sites: characters and plaza props are not buildings
  // and must never consume a dimensional-contract record.
  const NON_BUILDING_SITES = new Set([
    'Character',
    'Bench',
    'Fountain',
    'Gazebo',
    'Jun',
    'Noticeboard',
    'TeaCart',
  ]);
  for (const match of source.matchAll(pattern)) {
    const name = match[0].replace('build', '').replace('Storybook', '').replace('(', '');
    if (NON_BUILDING_SITES.has(name)) continue;
    callSites.add(name);
  }
  const expected = new Set([
    'Bakery',
    'BookNook',
    'ArthurWorkshop',
    'BarnabyWoodshop',
    'Greenhouse',
    'WillowStepCottage',
  ]);
  assert.deepEqual(
    [...callSites].sort(),
    [...expected].sort(),
    'NeighborhoodCanvas must build exactly the six storybook buildings — if a new building builder is wired into the scene, it MUST get a DIMENSIONAL_CONTRACT_BUILDINGS record in the same change',
  );
});

test('WP-E containment: every campaign building\'s visible wall core sits inside its plot', () => {
  // The plot-containment discipline (reference audit 7.2): the visible wall
  // core (the userData.exteriorWallCore echo - the massing the contract
  // governs; the greenhouse's exteriorGlassEnvelope counts fully) must sit
  // inside its BOX_OBSTACLES plot. Decorative overhangs (awnings, roof paper,
  // planter blooms) intentionally read past the plot edge and are excluded,
  // exactly as in the per-package containment claims (WP-B1..B5; WP-C's plot
  // is untouched).
  const TOLERANCE = 0.1;
  const cases: Array<{
    id: string;
    plotId: string;
    build: (ctx: BuildingBuildContext) => unknown;
    echoKey: 'exteriorWallCore' | 'exteriorGlassEnvelope';
    mount?: [number, number];
  }> = [
    { id: 'bakery', plotId: 'bakery', build: (ctx) => buildStorybookBakery(ctx), echoKey: 'exteriorWallCore' },
    { id: 'book_nook', plotId: 'book_nook', build: (ctx) => buildStorybookBookNook(ctx), echoKey: 'exteriorWallCore' },
    { id: 'copperwheel_cottage', plotId: 'workshop_arthur', build: (ctx) => buildStorybookArthurWorkshop(ctx), echoKey: 'exteriorWallCore' },
    { id: 'greenhouse', plotId: 'greenhouse', build: (ctx) => buildStorybookGreenhouse(ctx), echoKey: 'exteriorGlassEnvelope' },
    { id: 'woodshop', plotId: 'workshop_barnaby', build: (ctx) => buildStorybookBarnabyWoodshop(ctx), echoKey: 'exteriorWallCore' },
    {
      id: 'willow_cottage',
      plotId: 'player_cottage',
      build: (ctx) => buildWillowStepCottage(ctx),
      echoKey: 'exteriorWallCore',
      mount: [-14.5, 10.0],
    },
  ];
  for (const c of cases) {
    const plot = BOX_OBSTACLES.find((b) => b.id === c.plotId);
    assert.ok(plot, `${c.id}: plot ${c.plotId} missing`);
    const ctx = buildContext();
    try {
      const built = c.build(ctx) as unknown as { group?: THREE.Group } & THREE.Group;
      const group = ((built as { group?: THREE.Group }).group ?? (built as unknown as THREE.Group)) as THREE.Group;
      if (c.mount) group.position.set(c.mount[0], 0, c.mount[1]);
      group.updateMatrixWorld(true);
      let echo: THREE.Mesh | undefined;
      group.traverse((o) => {
        if (!echo && (o as THREE.Mesh).userData?.[c.echoKey]) echo = o as THREE.Mesh;
      });
      assert.ok(echo, `${c.id}: builder did not tag the ${c.echoKey} echo mesh`);
      const box = new THREE.Box3().setFromObject(echo!);
      const msg =
        `${c.id}: core bbox x[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] ` +
        `z[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}] vs plot x[${plot.minX},${plot.maxX}] z[${plot.minZ},${plot.maxZ}]`;
      assert.ok(box.min.x >= plot.minX - TOLERANCE, `${c.id} core west edge outside plot: ${msg}`);
      assert.ok(box.max.x <= plot.maxX + TOLERANCE, `${c.id} core east edge outside plot: ${msg}`);
      assert.ok(box.min.z >= plot.minZ - TOLERANCE, `${c.id} core north edge outside plot: ${msg}`);
      assert.ok(box.max.z <= plot.maxZ + TOLERANCE, `${c.id} core south edge outside plot: ${msg}`);
    } finally {
      ctx.palette.disposeAll();
    }
  }
});
