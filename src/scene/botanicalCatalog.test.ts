import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BOTANICAL_CATALOG,
  BOTANICAL_CATEGORIES,
  BOTANICAL_SPECIES_MAP,
  buildCropStageGeometries,
  buildUpgradedGreenhousePlanters,
  buildUpgradedPorchHerbDisplay,
  getBotanicalSpecies,
} from './botanicalCatalog';
import { buildNeighborhoodFloraDressing } from './builders/neighborhoodFlora';
import { buildGardenBedRig } from './builders/gardenBed';
import { buildMeadowDressing, buildStructureDressing } from './builders/botanicalDressing';
import {
  buildGroveTreesInstanced,
  buildHollowOakLandmark,
  buildMirrorPondAndBridge,
  buildPerimeterBorder,
} from './builders/vegetation';
import { buildFernHollowOrchard } from './builders/orchard';
import { buildWildHollows } from './builders/wilds';
import {
  buildStorybookArthurWorkshop,
  buildStorybookBakery,
  buildStorybookBarnabyWoodshop,
  buildStorybookBookNook,
  type BuildingBuildContext,
} from './builders/buildings';
import { buildStorybookGazebo } from './builders/landmarks';
import { MaterialPalette } from './materials';
import { disposeAmbientMotion } from './ambientSway';
import { COBBLE_RECTS } from '../game/groundSurfaces';
import {
  isPointWalkable,
  PROP_INTERACTABLES,
  SEAT_SPOTS,
} from '../game/worldMap';
import type { GreenhouseCropId, GreenhousePlotState } from '../game/types';

function countNonEmptyMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      if (obj.count > 0 && obj.geometry.attributes.position.count > 0) count++;
    } else if (obj instanceof THREE.Mesh) {
      if (obj.geometry.attributes.position.count > 0) count++;
    }
  });
  return count;
}

function isNearCobble(x: number, z: number, pad: number): boolean {
  for (const r of COBBLE_RECTS) {
    if (
      x > r.x - r.halfW - pad &&
      x < r.x + r.halfW + pad &&
      z > r.z - r.halfL - pad &&
      z < r.z + r.halfL + pad
    ) {
      return true;
    }
  }
  return false;
}

function makeBuildingCtx(palette: MaterialPalette): {
  ctx: BuildingBuildContext;
  cleanup(): void;
} {
  const shadowTex = new THREE.Texture();
  const terracottaRoofTex = new THREE.Texture();
  const sageRoofTex = new THREE.Texture();
  const slateRoofTex = new THREE.Texture();
  return {
    ctx: {
      palette,
      shadowTex,
      terracottaRoofTex,
      sageRoofTex,
      slateRoofTex,
      windowMaterials: [],
      lanternMaterials: [],
      flowerGroups: [],
    },
    cleanup() {
      shadowTex.dispose();
      terracottaRoofTex.dispose();
      sageRoofTex.dispose();
      slateRoofTex.dispose();
    },
  };
}

test('Botanical Catalog: covers all 7 categories with valid metadata and >= 24 expansion species', () => {
  assert.equal(BOTANICAL_CATEGORIES.length, 7);
  const seenIds = new Set<string>();
  const categoriesSeen = new Set<string>();
  let expansionCount = 0;
  let baselineCount = 0;

  for (const species of BOTANICAL_CATALOG) {
    assert.ok(!seenIds.has(species.id), `duplicate species id: ${species.id}`);
    seenIds.add(species.id);
    assert.ok(species.name.trim().length > 0, `empty name for ${species.id}`);
    assert.ok(species.silhouette.trim().length > 10, `weak silhouette desc for ${species.id}`);
    assert.ok(species.paletteHexes.length >= 2, `need >= 2 palette colors for ${species.id}`);
    assert.ok(species.placementZones.length >= 1, `need >= 1 placementZone for ${species.id}`);
    for (const hex of species.paletteHexes) {
      assert.match(hex, /^#[0-9A-Fa-f]{6}$/, `invalid hex ${hex} in ${species.id}`);
    }
    assert.equal(BOTANICAL_SPECIES_MAP[species.id], species);
    assert.equal(getBotanicalSpecies(species.id), species);
    categoriesSeen.add(species.category);
    if (species.origin === 'expansion') expansionCount++;
    else baselineCount++;
  }

  for (const cat of BOTANICAL_CATEGORIES) {
    assert.ok(categoriesSeen.has(cat), `category ${cat} has at least one species`);
  }
  assert.ok(baselineCount >= 10, `expected baseline flora inventory, got ${baselineCount}`);
  assert.ok(expansionCount >= 24, `expected >= 24 expansion species, got ${expansionCount}`);
});

test('Botanical Catalog: zero orphaned catalog items — every catalog species resolves to live rendered geometry', () => {
  const palette = new MaterialPalette();
  const shadowTex = new THREE.Texture();
  const dummySignTex = new THREE.Texture();
  const { ctx, cleanup: cleanupCtx } = makeBuildingCtx(palette);

  const floraRig = buildNeighborhoodFloraDressing(palette, shadowTex, false);
  const meadowRig = buildMeadowDressing(palette, false);
  const structureRig = buildStructureDressing(palette);
  const groveRig = buildGroveTreesInstanced(palette, false);
  const oakRig = buildHollowOakLandmark(palette, shadowTex);
  const perimeterGroup = buildPerimeterBorder(palette, shadowTex);
  const pondRig = buildMirrorPondAndBridge(palette, shadowTex);
  const orchardRig = buildFernHollowOrchard({
    palette,
    shadowTex,
    signTex: dummySignTex,
    isSoftwareGl: false,
  });
  const wildsRig = buildWildHollows(palette, shadowTex, false);
  const gazeboRig = buildStorybookGazebo(palette, shadowTex);
  const porchHerbGroup = buildUpgradedPorchHerbDisplay(palette, shadowTex);
  const ghPlanterGroup = buildUpgradedGreenhousePlanters(palette, shadowTex);
  const gardenBedRig = buildGardenBedRig(palette, shadowTex, {
    x: 0,
    z: 0,
    width: 2.4,
    depth: 1.4,
    plotCount: 3,
  });

  const bakery = buildStorybookBakery(ctx);
  const bookNook = buildStorybookBookNook(ctx);
  const copperwheel = buildStorybookArthurWorkshop(ctx);
  const woodshop = buildStorybookBarnabyWoodshop(ctx);

  const renderTargetHasGeometry: Record<string, boolean> = {
    neighborhood_flora: countNonEmptyMeshes(floraRig.group) > 0,
    garden_bed: countNonEmptyMeshes(gardenBedRig.group) > 0,
    porch_herb_prop: countNonEmptyMeshes(porchHerbGroup) >= 6,
    greenhouse_planter_prop: countNonEmptyMeshes(ghPlanterGroup) >= 6,
    building_planter:
      countNonEmptyMeshes(bakery) > 0 &&
      countNonEmptyMeshes(bookNook) > 0 &&
      countNonEmptyMeshes(copperwheel) > 0 &&
      countNonEmptyMeshes(woodshop) > 0 &&
      ctx.flowerGroups.length >= 8,
    vegetation_grove: countNonEmptyMeshes(groveRig.group) >= 3,
    vegetation_oak: countNonEmptyMeshes(oakRig.group) >= 3,
    vegetation_perimeter: countNonEmptyMeshes(perimeterGroup) >= 3,
    vegetation_pond: countNonEmptyMeshes(pondRig.group) >= 5,
    orchard: countNonEmptyMeshes(orchardRig.group) >= 3,
    wilds: countNonEmptyMeshes(wildsRig.group) >= 3,
    meadow_dressing:
      countNonEmptyMeshes(meadowRig.group) >= 4 &&
      countNonEmptyMeshes(structureRig.group) >= 2,
    landmarks_gazebo: countNonEmptyMeshes(gazeboRig.group) >= 4,
  };

  for (const species of BOTANICAL_CATALOG) {
    assert.ok(
      renderTargetHasGeometry[species.renderTarget],
      `species ${species.id} renderTarget "${species.renderTarget}" must render live meshes`,
    );
    if (species.renderTarget === 'neighborhood_flora') {
      assert.ok(
        floraRig.placedSpeciesIds.has(species.id),
        `neighborhood_flora species "${species.id}" must be placed in live neighborhood`,
      );
    }
  }

  floraRig.dispose();
  meadowRig.dispose();
  structureRig.dispose();
  orchardRig.dispose();
  gardenBedRig.dispose();
  disposeAmbientMotion();
  cleanupCtx();
  shadowTex.dispose();
  dummySignTex.dispose();
  palette.disposeAll();
});

test('Neighborhood Flora: curated placements respect walkability, cobble paths, interactables, and water basins', () => {
  const palette = new MaterialPalette();
  const shadowTex = new THREE.Texture();
  const rig = buildNeighborhoodFloraDressing(palette, shadowTex, false);

  const floraCatalogIds = BOTANICAL_CATALOG.filter(
    (s) => s.renderTarget === 'neighborhood_flora',
  ).map((s) => s.id);

  assert.equal(rig.placedSpeciesIds.size, floraCatalogIds.length);
  for (const id of floraCatalogIds) {
    assert.ok(rig.placedSpeciesIds.has(id), `expected live placement for ${id}`);
  }

  assert.ok(rig.auditPlacements.length >= 60, `expected generous curated coverage, got ${rig.auditPlacements.length}`);

  for (const p of rig.auditPlacements) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), `finite coords for ${p.speciesId}`);
    if (p.placementClass === 'walkable_margin') {
      assert.ok(
        isPointWalkable(p.x, p.z, 0.34),
        `walkable_margin ${p.speciesId} at (${p.x}, ${p.z}) must stay walkable`,
      );
      assert.ok(
        !isNearCobble(p.x, p.z, 0.3),
        `walkable_margin ${p.speciesId} at (${p.x}, ${p.z}) must not block cobble paths`,
      );
      assert.ok(
        Math.hypot(p.x, p.z - 1.5) >= 4.4,
        `walkable_margin ${p.speciesId} at (${p.x}, ${p.z}) must clear plaza core`,
      );
      for (const prop of PROP_INTERACTABLES) {
        assert.ok(
          Math.hypot(p.x - prop.x, p.z - prop.z) >= 0.9,
          `walkable_margin ${p.speciesId} too close to prop ${prop.id}`,
        );
      }
      for (const seat of SEAT_SPOTS) {
        assert.ok(
          Math.hypot(p.x - seat.seatPos.x, p.z - seat.seatPos.z) >= 0.9 &&
            Math.hypot(p.x - seat.approachPos.x, p.z - seat.approachPos.z) >= 0.9,
          `walkable_margin ${p.speciesId} too close to seat ${seat.id}`,
        );
      }
    } else if (p.placementClass === 'water_edge') {
      assert.ok(
        Math.abs(p.x) <= 14.5 && p.z >= 10.8 && p.z <= 18.0,
        `water_edge ${p.speciesId} at (${p.x}, ${p.z}) should hug Mirror Pond / West Brook`,
      );
    }
  }

  // Verify draw-call discipline: total instanced meshes + contact shadow calls stay compact.
  let instancedCount = 0;
  rig.group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) instancedCount++;
  });
  assert.ok(instancedCount <= 42, `instanced draw calls (${instancedCount}) should stay compact`);

  rig.dispose();
  disposeAmbientMotion();
  shadowTex.dispose();
  palette.disposeAll();
});

test('Neighborhood Flora: software-GL parity & clean seasonal color shifts', () => {
  const paletteFull = new MaterialPalette();
  const paletteSw = new MaterialPalette();
  const shadowTex = new THREE.Texture();

  const fullRig = buildNeighborhoodFloraDressing(paletteFull, shadowTex, false);
  const swRig = buildNeighborhoodFloraDressing(paletteSw, shadowTex, true);

  assert.deepEqual(
    [...swRig.placedSpeciesIds].sort(),
    [...fullRig.placedSpeciesIds].sort(),
    'software-GL mode keeps 100% botanical species parity',
  );
  assert.ok(
    swRig.auditPlacements.length >= 70 &&
      swRig.auditPlacements.length <= fullRig.auditPlacements.length,
    `software-GL mode trims dense scatter (${swRig.auditPlacements.length} <= ${fullRig.auditPlacements.length}) while preserving all species`,
  );

  // Sample a material color across spring vs autumn vs winter
  const sampledMats = new Set<THREE.MeshStandardMaterial>();
  fullRig.group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh && obj.material instanceof THREE.MeshStandardMaterial) {
      sampledMats.add(obj.material);
    }
  });
  assert.ok(sampledMats.size >= 8);

  fullRig.setSeason('spring');
  const springHexes = [...sampledMats].map((m) => m.color.getHexString());
  fullRig.setSeason('autumn');
  const autumnHexes = [...sampledMats].map((m) => m.color.getHexString());
  fullRig.setSeason('winter');
  const winterHexes = [...sampledMats].map((m) => m.color.getHexString());

  assert.notDeepEqual(springHexes, autumnHexes, 'autumn shifts botanical palette');
  assert.notDeepEqual(autumnHexes, winterHexes, 'winter shifts botanical palette');

  fullRig.dispose();
  swRig.dispose();
  disposeAmbientMotion();
  shadowTex.dispose();
  paletteFull.disposeAll();
  paletteSw.disposeAll();
});

test('Garden Beds: all 6 crops render distinct Stage 2/3 silhouettes, swap cleanly, and honor winter dormancy', () => {
  const crops: readonly GreenhouseCropId[] = [
    'chamomile',
    'lavender',
    'thyme',
    'foxglove',
    'marigold',
    'sage',
  ];

  // Signature vertex/bounding differences across crops
  const signatures = new Set<string>();
  for (const cropId of crops) {
    const spec = buildCropStageGeometries(cropId);
    assert.ok(spec.leafyGeo.attributes.position.count >= 12, `${cropId} Stage 2 geometry non-empty`);
    assert.ok(spec.bloomFoliageGeo.attributes.position.count >= 18, `${cropId} Stage 3 foliage non-empty`);
    assert.ok(spec.bloomPetalGeo.attributes.position.count >= 18, `${cropId} Stage 3 petals non-empty`);
    spec.bloomPetalGeo.computeBoundingBox();
    const bb = spec.bloomPetalGeo.boundingBox!;
    const height = Math.round((bb.max.y - bb.min.y) * 100);
    const sig = `${spec.leafyGeo.attributes.position.count}:${spec.bloomPetalGeo.attributes.position.count}:${height}`;
    signatures.add(sig);
    spec.leafyGeo.dispose();
    spec.bloomFoliageGeo.dispose();
    spec.bloomPetalGeo.dispose();
    spec.bloomCenterGeo?.dispose();
  }
  assert.equal(signatures.size, 6, 'all 6 garden crops have distinct 3D geometry silhouettes');

  const palette = new MaterialPalette();
  const shadowTex = new THREE.Texture();
  const bed = buildGardenBedRig(palette, shadowTex, {
    x: -10.5,
    z: 9.0,
    width: 2.2,
    depth: 1.1,
    plotCount: 2,
  });

  const makePlot = (cropId: GreenhouseCropId, stage: 0 | 1 | 2 | 3, wateredToday: boolean): GreenhousePlotState => ({
    cropId,
    stage,
    nightsGrown: stage,
    wateredToday,
    plantedDay: 1,
    waterStreak: stage,
  });

  // Update with chamomile + foxglove at bloom stage
  bed.update([makePlot('chamomile', 3, true), makePlot('foxglove', 2, false)], 'spring', 1.2);
  let visibleMeshes = 0;
  bed.group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.visible) {
      let p: THREE.Object3D | null = o;
      let vis = true;
      while (p) {
        if (!p.visible) vis = false;
        p = p.parent;
      }
      if (vis) visibleMeshes++;
    }
  });
  assert.ok(visibleMeshes >= 6, 'chamomile bloom + foxglove leafy + frame/soil visible in spring');

  // Swap plot crops dynamically without throwing or leaking
  bed.update([makePlot('marigold', 3, false), makePlot('lavender', 3, true)], 'summer', 2.4);

  // Winter dormancy hides all stage subtrees
  bed.update([makePlot('marigold', 3, false), makePlot('lavender', 3, true)], 'winter', 3.0);
  let visibleStageMeshesInWinter = 0;
  bed.group.traverse((o) => {
    if (o.name.startsWith('plot_') && o.children.length >= 4) {
      for (const stageGroup of o.children.slice(-4)) {
        if (stageGroup.visible) visibleStageMeshesInWinter++;
      }
    }
  });
  assert.equal(visibleStageMeshesInWinter, 0, 'winter dormancy hides all crop stage groups');

  bed.dispose();
  shadowTex.dispose();
  palette.disposeAll();
});

test('Cottage Window Boxes & Herb Props: curated palettes preserve contract and upgraded props replace sphere stubs', () => {
  const palette = new MaterialPalette();
  const { ctx, cleanup } = makeBuildingCtx(palette);
  const shadowTex = new THREE.Texture();

  buildStorybookBakery(ctx);
  const bakeryCount = ctx.flowerGroups.length;
  buildStorybookBookNook(ctx);
  const nookCount = ctx.flowerGroups.length;
  buildStorybookArthurWorkshop(ctx);
  buildStorybookBarnabyWoodshop(ctx);

  assert.ok(bakeryCount >= 2, `bakery has ${bakeryCount} window planters`);
  assert.ok(nookCount > bakeryCount);

  for (const blooms of ctx.flowerGroups) {
    const meshes = blooms.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
    assert.ok(meshes.length >= 2 && meshes.length <= 6, `planter mesh budget <= 6, got ${meshes.length}`);
    const leafMesh = meshes.find((m) => m.geometry.attributes.position.count >= 60);
    assert.ok(leafMesh, 'planter retains merged leaf rosette geometry');
  }

  // Confirm Book Nook and Bakery window planters carry distinct floral palette colors
  const bakeryColors = new Set(
    ctx.flowerGroups[0].children
      .filter((o): o is THREE.Mesh => o instanceof THREE.Mesh)
      .map((m) => (m.material as THREE.MeshStandardMaterial).color.getHexString()),
  );
  const nookColors = new Set(
    ctx.flowerGroups[bakeryCount].children
      .filter((o): o is THREE.Mesh => o instanceof THREE.Mesh)
      .map((m) => (m.material as THREE.MeshStandardMaterial).color.getHexString()),
  );
  assert.notDeepEqual([...bakeryColors].sort(), [...nookColors].sort(), 'Bakery and Book Nook window boxes have distinct floral palettes');

  const porch = buildUpgradedPorchHerbDisplay(palette, shadowTex);
  const gh = buildUpgradedGreenhousePlanters(palette, shadowTex);
  assert.ok(countNonEmptyMeshes(porch) >= 8, 'upgraded porch display has composite rosemary, chamomile, mint & watering can');
  assert.ok(countNonEmptyMeshes(gh) >= 9, 'upgraded greenhouse planters have composite thyme & lavender spikes');

  for (const grp of [porch, gh]) {
    grp.traverse((c) => {
      if (c instanceof THREE.Mesh) c.geometry.dispose();
    });
  }
  shadowTex.dispose();
  cleanup();
  palette.disposeAll();
});
