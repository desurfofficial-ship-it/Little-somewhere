import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { addStaticContactShadow } from '../contactShadows';
import { GreenhouseCropId, GreenhousePlotState, SeasonType } from '../../game/types';
import { buildCropStageGeometries, CropBedStageVisualSpec } from '../botanicalCatalog';

/**
 * Outdoor Garden Bed Rig (Gardening Expansion — WS-C, Botanical Diversity Expansion).
 *
 * Reusable Three.js scene builder for outdoor raised garden beds. Mirrors the
 * "Premium Handcrafted Storybook Diorama" art direction and follows the
 * Sunbeam Greenhouse interior rig pattern: per-plot stage sub-groups toggled
 * by visibility writes, two pre-instantiated soil materials swapped on
 * `plot.wateredToday`, crop-accurate Stage 2/3 silhouettes for all 6 crops
 * (`chamomile`, `lavender`, `thyme`, `foxglove`, `marigold`, `sage`), and
 * gentle ambient sway on visible blooms.
 *
 * Draw-call budget per bed: 1 (merged cedar frame) + N (per-plot soil, 1..4)
 * + up to 3*N (foliage + petals + optional flower center per blooming plot).
 */

export interface GardenBedSpec {
  /** World-space X position of the bed centre. */
  x: number;
  /** World-space Z position of the bed centre. */
  z: number;
  /** Yaw rotation around Y (radians). Optional, defaults to 0. */
  yaw?: number;
  /** Bed footprint width along X (metres). Clamped to ≥ 0.6. */
  width: number;
  /** Bed footprint depth along Z (metres). Clamped to ≥ 0.6. */
  depth: number;
  /** Plot count, clamped to 1..4. */
  plotCount: number;
}

export interface GardenBedRig {
  group: THREE.Group;
  /**
   * Per-frame reactive update — zero allocations.
   *
   * @param plots   Index-aligned with the spec's plotCount; missing/extra entries tolerated.
   * @param season  Current season; 'winter' forces all stage groups hidden (dormant).
   * @param elapsed Seconds since scene start; drives the bloom sway phase.
   */
  update(plots: GreenhousePlotState[], season: SeasonType, elapsed: number): void;
  /** Removes the group from its parent and disposes owned geometries. */
  dispose(): void;
}

const CROP_IDS: readonly GreenhouseCropId[] = [
  'chamomile',
  'lavender',
  'thyme',
  'foxglove',
  'marigold',
  'sage',
];

// ----- Frame & soil constants (metres) -----
const BOARD_THICKNESS = 0.12;
const BOARD_HEIGHT = 0.18;
const SOIL_HEIGHT = 0.1;
/** Soil centre Y; top sits at 0.17 (just below frame top 0.18). */
const SOIL_Y = 0.12;
/** Stage group origin Y; embedded in soil so plants emerge from the surface. */
const STAGE_BASE_Y = 0.13;
/** Per-plot soil inset from its cell edge (small gap reads as a soil row). */
const SOIL_MARGIN = 0.04;

export function buildGardenBedRig(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  spec: GardenBedSpec,
): GardenBedRig {
  const plotCount = Math.max(1, Math.min(4, Math.floor(spec.plotCount)));
  const width = Math.max(0.6, spec.width);
  const depth = Math.max(0.6, spec.depth);

  const group = new THREE.Group();
  group.position.set(spec.x, 0, spec.z);
  if (spec.yaw) group.rotation.y = spec.yaw;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  // ----- Shared palette materials (scene-owned; rig does NOT dispose these) -----
  const cedarMat = palette.standard(
    STORYBOOK_PALETTE.cedarDark,
    0.74,
    0.04,
    { mapSet: 'timber-dark' },
  );
  // Two pre-instantiated soil materials; swapped per plot in update().
  const soilDryMat = palette.standard('#7A5B42', 0.95, 0.0);
  const soilWetMat = palette.standard('#4E3A2C', 0.94, 0.0);

  const sproutMat = palette.standard(
    STORYBOOK_PALETTE.foliageSun,
    0.78,
    0.0,
    { mapSet: 'foliage' },
  );

  // Pre-build crop-accurate Stage 2 & Stage 3 geometries + shared palette mats
  const cropSpecs = {} as Record<
    GreenhouseCropId,
    {
      geo: CropBedStageVisualSpec;
      foliageMat: THREE.MeshStandardMaterial;
      petalMat: THREE.MeshStandardMaterial;
      centerMat: THREE.MeshStandardMaterial;
    }
  >;
  for (const cropId of CROP_IDS) {
    const geo = buildCropStageGeometries(cropId);
    trackGeo(geo.leafyGeo);
    trackGeo(geo.bloomFoliageGeo);
    trackGeo(geo.bloomPetalGeo);
    if (geo.bloomCenterGeo) trackGeo(geo.bloomCenterGeo);

    cropSpecs[cropId] = {
      geo,
      foliageMat: palette.standard(geo.foliageHex, 0.8, 0.0, { mapSet: 'foliage' }),
      petalMat: palette.get(`garden_bed_bloom_${cropId}`, {
        color: geo.petalHex,
        emissive: geo.petalEmissiveHex,
        emissiveIntensity: 0.1,
        roughness: 0.58,
        metalness: 0.02,
      }),
      centerMat: palette.standard(geo.centerHex, 0.62, 0.02),
    };
  }

  // ---------------------------------------------------------------------
  // 1. Cedar frame — 4 boards merged into 1 mesh
  // ---------------------------------------------------------------------
  const halfW = width / 2;
  const halfD = depth / 2;
  const longX = halfW - BOARD_THICKNESS / 2;
  const crossZ = halfD - BOARD_THICKNESS / 2;

  const frameGeos: THREE.BufferGeometry[] = [];
  for (const [bx, bz, bw, bd] of [
    [-longX, 0, BOARD_THICKNESS, depth],
    [longX, 0, BOARD_THICKNESS, depth],
    [0, -crossZ, width, BOARD_THICKNESS],
    [0, crossZ, width, BOARD_THICKNESS],
  ] as const) {
    const board = new THREE.BoxGeometry(bw, BOARD_HEIGHT, bd);
    board.translate(bx, BOARD_HEIGHT / 2, bz);
    frameGeos.push(board);
  }
  const frameMesh = new THREE.Mesh(
    trackGeo(mergeGeometries(frameGeos, false) ?? frameGeos[0]),
    cedarMat,
  );
  for (const g of frameGeos) g.dispose();
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // ---------------------------------------------------------------------
  // 2. Plot layout inside the frame interior
  // ---------------------------------------------------------------------
  const interiorW = width - 2 * BOARD_THICKNESS;
  const interiorD = depth - 2 * BOARD_THICKNESS;

  let cols: number;
  let rows: number;
  if (plotCount <= 1) {
    cols = 1; rows = 1;
  } else if (plotCount === 2) {
    cols = 2; rows = 1;
  } else if (plotCount === 3) {
    if (interiorW >= interiorD) { cols = 3; rows = 1; }
    else { cols = 1; rows = 3; }
  } else {
    cols = 2; rows = 2;
  }

  const cellW = interiorW / cols;
  const cellD = interiorD / rows;
  const plotPositions: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < plotCount; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    plotPositions.push({
      x: -interiorW / 2 + cellW * (c + 0.5),
      z: -interiorD / 2 + cellD * (r + 0.5),
    });
  }

  // ---------------------------------------------------------------------
  // 3. Per-plot soil segments (material swap in update)
  // ---------------------------------------------------------------------
  const soilSegW = cellW - SOIL_MARGIN * 2;
  const soilSegD = cellD - SOIL_MARGIN * 2;
  const soilGeo = trackGeo(new THREE.BoxGeometry(soilSegW, SOIL_HEIGHT, soilSegD));
  const soilMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < plotCount; i++) {
    const soil = new THREE.Mesh(soilGeo, soilDryMat);
    soil.position.set(plotPositions[i].x, SOIL_Y, plotPositions[i].z);
    soil.receiveShadow = true;
    group.add(soil);
    soilMeshes.push(soil);
  }

  // ---------------------------------------------------------------------
  // 4. Per-plot stage groups (sprout · leafy · bloom)
  // ---------------------------------------------------------------------
  // Shared sprout geometry across all plots
  const sproutGeos: THREE.BufferGeometry[] = [];
  {
    const stem = new THREE.CylinderGeometry(0.009, 0.014, 0.095, 5);
    stem.translate(0, 0.048, 0);
    sproutGeos.push(stem);
    for (const side of [-1, 1]) {
      const cot = new THREE.ConeGeometry(0.032, 0.085, 5);
      cot.scale(1.0, 1.0, 0.34);
      cot.rotateZ(-side * 1.08);
      cot.translate(side * 0.042, 0.088, 0);
      sproutGeos.push(cot);
    }
    const bud = new THREE.SphereGeometry(0.015, 5, 4);
    bud.scale(0.9, 1.2, 0.9);
    bud.translate(0, 0.098, 0);
    sproutGeos.push(bud);
  }
  const sharedSproutGeo = trackGeo(mergeGeometries(sproutGeos, false) ?? sproutGeos[0]);
  for (const g of sproutGeos) g.dispose();

  const defaultCropSpec = cropSpecs.marigold;

  const plotStages: Array<{
    sprout: THREE.Group;
    leafy: THREE.Group;
    bloom: THREE.Group;
    leafyMesh: THREE.Mesh;
    bloomFoliageMesh: THREE.Mesh;
    bloomPetalMesh: THREE.Mesh;
    bloomCenterMesh: THREE.Mesh;
    activeCropId: GreenhouseCropId | null;
  }> = [];

  for (let i = 0; i < plotCount; i++) {
    const pos = plotPositions[i];
    const plotOrigin = new THREE.Group();
    plotOrigin.position.set(pos.x, 0, pos.z);

    const sprout = new THREE.Group();
    const sproutMesh = new THREE.Mesh(sharedSproutGeo, sproutMat);
    sproutMesh.name = 'garden_plot_sprout';
    sproutMesh.castShadow = true;
    sprout.add(sproutMesh);
    sprout.position.y = STAGE_BASE_Y;
    sprout.visible = false;
    plotOrigin.add(sprout);

    const leafy = new THREE.Group();
    const leafyMesh = new THREE.Mesh(defaultCropSpec.geo.leafyGeo, defaultCropSpec.foliageMat);
    leafyMesh.name = 'garden_plot_leafy';
    leafyMesh.castShadow = true;
    leafy.add(leafyMesh);
    leafy.position.y = STAGE_BASE_Y;
    leafy.visible = false;
    plotOrigin.add(leafy);

    const bloom = new THREE.Group();
    const bloomFoliageMesh = new THREE.Mesh(
      defaultCropSpec.geo.bloomFoliageGeo,
      defaultCropSpec.foliageMat,
    );
    bloomFoliageMesh.name = 'garden_plot_bloom_foliage';
    bloomFoliageMesh.castShadow = true;

    const bloomPetalMesh = new THREE.Mesh(
      defaultCropSpec.geo.bloomPetalGeo,
      defaultCropSpec.petalMat,
    );
    bloomPetalMesh.name = 'garden_plot_bloom_petal';
    bloomPetalMesh.castShadow = true;

    const bloomCenterMesh = new THREE.Mesh(
      defaultCropSpec.geo.bloomCenterGeo ?? defaultCropSpec.geo.bloomPetalGeo,
      defaultCropSpec.centerMat,
    );
    bloomCenterMesh.name = 'garden_plot_bloom_center';
    bloomCenterMesh.visible = defaultCropSpec.geo.bloomCenterGeo !== null;

    bloom.add(bloomFoliageMesh, bloomPetalMesh, bloomCenterMesh);
    bloom.position.y = STAGE_BASE_Y;
    bloom.visible = false;
    plotOrigin.add(bloom);

    plotStages.push({
      sprout,
      leafy,
      bloom,
      leafyMesh,
      bloomFoliageMesh,
      bloomPetalMesh,
      bloomCenterMesh,
      activeCropId: null,
    });
    group.add(plotOrigin);
  }

  // ---------------------------------------------------------------------
  // 5. Contact shadow — one per bed, registered with the scene batch
  // ---------------------------------------------------------------------
  addStaticContactShadow(group, shadowTex, width + 0.2, depth + 0.2, 0.5, 0.018);

  // ---------------------------------------------------------------------
  // Reactive update — zero per-frame allocation, crop swap on crop change
  // ---------------------------------------------------------------------
  function update(plots: GreenhousePlotState[], season: SeasonType, elapsed: number): void {
    const isWinter = season === 'winter';
    for (let i = 0; i < plotCount; i++) {
      const plot = plots?.[i];
      const stages = plotStages[i];
      const soil = soilMeshes[i];

      const cropId = plot?.cropId ?? null;
      const hasCrop = cropId !== null;
      const rawStage = hasCrop ? (plot?.stage ?? 0) : 0;
      const visibleStage = isWinter ? -1 : rawStage;

      if (hasCrop && cropId !== stages.activeCropId) {
        const resolved = cropSpecs[cropId] ?? defaultCropSpec;
        stages.activeCropId = cropId;
        stages.leafyMesh.geometry = resolved.geo.leafyGeo;
        stages.leafyMesh.material = resolved.foliageMat;
        stages.bloomFoliageMesh.geometry = resolved.geo.bloomFoliageGeo;
        stages.bloomFoliageMesh.material = resolved.foliageMat;
        stages.bloomPetalMesh.geometry = resolved.geo.bloomPetalGeo;
        stages.bloomPetalMesh.material = resolved.petalMat;
        if (resolved.geo.bloomCenterGeo) {
          stages.bloomCenterMesh.geometry = resolved.geo.bloomCenterGeo;
          stages.bloomCenterMesh.material = resolved.centerMat;
          stages.bloomCenterMesh.visible = true;
        } else {
          stages.bloomCenterMesh.visible = false;
        }
      }

      stages.sprout.visible = visibleStage === 1;
      stages.leafy.visible = visibleStage === 2;
      stages.bloom.visible = visibleStage === 3;

      if (stages.bloom.visible) {
        stages.bloom.rotation.z = Math.sin(elapsed * 1.3 + i * 1.7) * 0.035;
        stages.bloom.rotation.x = Math.cos(elapsed * 1.1 + i) * 0.025;
      }

      if (soil) {
        soil.material = plot?.wateredToday === true ? soilWetMat : soilDryMat;
      }
    }
  }

  function dispose(): void {
    group.removeFromParent();
    for (const g of ownedGeos) g.dispose();
  }

  return { group, update, dispose };
}

