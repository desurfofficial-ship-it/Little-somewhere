import * as THREE from 'three';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { addStaticContactShadow } from '../contactShadows';
import { applyAmbientSway } from '../ambientSway';
import { COBBLE_RECTS } from '../../game/groundSurfaces';
import {
  isPointWalkable,
  PROP_INTERACTABLES,
  SEAT_SPOTS,
} from '../../game/worldMap';
import type { SeasonType } from '../../game/types';
import {
  buildArrowheadAquaticGeometries,
  buildBoxwoodHedgeGeometries,
  buildCherryBlossomGeometries,
  buildClimbingRoseGeometries,
  buildCreepingThymeGeometries,
  buildCulinaryRosemaryGeometries,
  buildCuppedTulipGeometries,
  buildEnglishLavenderGeometries,
  buildEvergreenPineGeometries,
  buildGardenMintGeometries,
  buildHydrangeaBushGeometries,
  buildLindenSaplingGeometries,
  buildSunnySunflowerGeometries,
  buildSweetBasilGeometries,
  buildSwordFernGeometry,
  buildWeepingWillowGeometries,
  buildWildOatPlumeGeometries,
  buildWoodlandSpireaGeometries,
} from '../botanicalCatalog';

export type FloraPlacementClass =
  | 'outer_perimeter'
  | 'water_edge'
  | 'architectural_skirt'
  | 'walkable_margin';

export interface NeighborhoodFloraPlacement {
  readonly speciesId: string;
  readonly x: number;
  readonly z: number;
  readonly zone: string;
  readonly placementClass: FloraPlacementClass;
}

export interface NeighborhoodFloraRig {
  group: THREE.Group;
  placedSpeciesIds: ReadonlySet<string>;
  auditPlacements: readonly NeighborhoodFloraPlacement[];
  setSeason(season: SeasonType): void;
  dispose(): void;
}

interface PlacementSpec {
  x: number;
  z: number;
  yaw?: number;
  scale?: number;
  zone: string;
  placementClass: FloraPlacementClass;
  colorHex?: string;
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

function isNearInteractableOrSeat(x: number, z: number, minDist: number): boolean {
  for (const p of PROP_INTERACTABLES) {
    if (Math.hypot(x - p.x, z - p.z) < minDist) return true;
  }
  for (const s of SEAT_SPOTS) {
    if (
      Math.hypot(x - s.seatPos.x, z - s.seatPos.z) < minDist ||
      Math.hypot(x - s.approachPos.x, z - s.approachPos.z) < minDist
    ) {
      return true;
    }
  }
  return false;
}

function isWalkableFloraClear(x: number, z: number): boolean {
  if (!isPointWalkable(x, z, 0.34)) return false;
  if (isNearCobble(x, z, 0.32)) return false;
  if (Math.hypot(x, z - 1.5) < 4.5) return false;
  if (isNearInteractableOrSeat(x, z, 0.92)) return false;
  return true;
}

/**
 * Curated Neighborhood Botanical Expansion Renderer.
 *
 * Mounts all 18 `neighborhood_flora` species from `BOTANICAL_CATALOG` across
 * Little Somewhere's distinct districts using instanced shared-material meshes,
 * subtle breeze sway on foliage/blooms, grounded contact shadows on canopy
 * trees/shrubs, and edge-triggered seasonal palette response.
 */
export function buildNeighborhoodFloraDressing(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean,
): NeighborhoodFloraRig {
  const group = new THREE.Group();
  group.name = 'neighborhood_flora_dressing';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  const placedSpecies = new Set<string>();
  const auditPlacements: NeighborhoodFloraPlacement[] = [];
  const dummy = new THREE.Object3D();
  const colorScratch = new THREE.Color();

  const recordPlacements = (
    speciesId: string,
    specs: readonly PlacementSpec[],
  ): PlacementSpec[] => {
    const accepted: PlacementSpec[] = [];
    for (const spec of specs) {
      if (spec.placementClass === 'walkable_margin' && !isWalkableFloraClear(spec.x, spec.z)) {
        continue;
      }
      accepted.push(spec);
      placedSpecies.add(speciesId);
      auditPlacements.push({
        speciesId,
        x: spec.x,
        z: spec.z,
        zone: spec.zone,
        placementClass: spec.placementClass,
      });
    }
    return accepted;
  };

  const buildInstancedLayer = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    specs: readonly PlacementSpec[],
    castShadow: boolean,
    receiveShadow: boolean,
    defaultTones?: readonly string[],
    yOffset = 0,
  ): THREE.InstancedMesh | null => {
    if (specs.length === 0) return null;
    const inst = new THREE.InstancedMesh(geo, mat, specs.length);
    inst.name = name;
    inst.castShadow = castShadow && !isSoftwareGl;
    inst.receiveShadow = receiveShadow;
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const sc = s.scale ?? 1.0;
      dummy.position.set(s.x, yOffset, s.z);
      dummy.rotation.set(0, s.yaw ?? (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (defaultTones && defaultTones.length > 0) {
        const hex = s.colorHex ?? defaultTones[i % defaultTones.length];
        inst.setColorAt(i, colorScratch.set(hex));
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    return inst;
  };

  // =========================================================================
  // Shared Palette Materials (all season-tracked materials exposed below)
  // =========================================================================
  const pineTrunkMat = palette.standard('#5C3D2B', 0.9, 0.01);
  const pineBoughMat = palette.get('flora_pine_boughs', {
    color: '#FFFFFF',
    roughness: 0.84,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  applyAmbientSway(pineBoughMat, {
    key: 'flora_pine_boughs',
    maskStart: 1.3,
    maskEnd: 3.6,
    amp: 0.032,
    freq: 0.95,
  });

  const willowTrunkMat = palette.standard('#5E4634', 0.9, 0.01);
  const willowCrownMat = palette.get('flora_willow_crown', {
    color: '#FFFFFF',
    roughness: 0.84,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const willowFrondMat = palette.get('flora_willow_fronds', {
    color: '#FFFFFF',
    roughness: 0.82,
    metalness: 0.0,
  });
  applyAmbientSway(willowFrondMat, {
    key: 'flora_willow_fronds',
    maskStart: 0.7,
    maskEnd: 2.3,
    amp: 0.048,
    freq: 1.35,
  });

  const cherryTrunkMat = palette.standard('#56393A', 0.88, 0.02);
  const cherryCanopyMat = palette.get('flora_cherry_canopy', {
    color: '#FFFFFF',
    roughness: 0.7,
    metalness: 0.02,
  });
  const cherryPuffMat = palette.get('flora_cherry_puff', {
    color: '#FFFFFF',
    roughness: 0.64,
    metalness: 0.02,
  });
  applyAmbientSway(cherryCanopyMat, {
    key: 'flora_cherry_canopy',
    maskStart: 1.6,
    maskEnd: 2.7,
    amp: 0.04,
    freq: 1.15,
  });
  applyAmbientSway(cherryPuffMat, {
    key: 'flora_cherry_puff',
    maskStart: 1.7,
    maskEnd: 2.8,
    amp: 0.048,
    freq: 1.2,
  });

  const cedarStakeMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.76, 0.03);
  const saplingCrownMat = palette.get('flora_sapling_crown', {
    color: '#FFFFFF',
    roughness: 0.82,
    metalness: 0.0,
    mapSet: 'foliage',
  });

  const boxwoodBaseMat = palette.get('flora_boxwood_base', {
    color: '#3D6841',
    roughness: 0.86,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const boxwoodCrownMat = palette.get('flora_boxwood_crown', {
    color: '#527F50',
    roughness: 0.82,
    metalness: 0.0,
    mapSet: 'foliage',
  });

  const hydrangeaLeafMat = palette.get('flora_hydrangea_leaf', {
    color: '#4A7348',
    roughness: 0.85,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const hydrangeaPomMat = palette.get('flora_hydrangea_pom', {
    color: '#FFFFFF',
    roughness: 0.62,
    metalness: 0.02,
  });

  const spireaLeafMat = palette.get('flora_spirea_leaf', {
    color: '#567F4A',
    roughness: 0.85,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const spireaPlumeMat = palette.get('flora_spirea_plume', {
    color: '#F3E8D2',
    roughness: 0.64,
    metalness: 0.02,
  });

  const herbFoliageMat = palette.get('flora_herb_foliage', {
    color: '#FFFFFF',
    roughness: 0.84,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  applyAmbientSway(herbFoliageMat, {
    key: 'flora_herb_foliage',
    maskStart: 0.08,
    maskEnd: 0.55,
    amp: 0.014,
    freq: 2.1,
  });

  const flowerPetalMat = palette.get('flora_flower_petals', {
    color: '#FFFFFF',
    roughness: 0.58,
    metalness: 0.02,
  });
  applyAmbientSway(flowerPetalMat, {
    key: 'flora_flower_petals',
    maskStart: 0.14,
    maskEnd: 0.78,
    amp: 0.02,
    freq: 2.0,
  });

  const sunflowerDiscMat = palette.standard('#3E2A1E', 0.88, 0.02);

  const fernMat = palette.get('flora_sword_fern', {
    color: '#FFFFFF',
    roughness: 0.84,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  applyAmbientSway(fernMat, {
    key: 'flora_sword_fern',
    maskStart: 0.06,
    maskEnd: 0.36,
    amp: 0.018,
    freq: 2.2,
  });

  const oatBladeMat = palette.get('flora_oat_blades', {
    color: '#FFFFFF',
    roughness: 0.86,
    metalness: 0.0,
  });
  const oatPlumeMat = palette.get('flora_oat_plumes', {
    color: '#FFFFFF',
    roughness: 0.72,
    metalness: 0.02,
  });
  applyAmbientSway(oatBladeMat, {
    key: 'flora_oat_blades',
    maskStart: 0.05,
    maskEnd: 0.45,
    amp: 0.024,
    freq: 2.35,
  });
  applyAmbientSway(oatPlumeMat, {
    key: 'flora_oat_plumes',
    maskStart: 0.2,
    maskEnd: 0.52,
    amp: 0.032,
    freq: 2.35,
  });

  const aquaticMat = palette.get('flora_aquatic_leaf', {
    color: '#4D7F53',
    roughness: 0.76,
    metalness: 0.02,
    mapSet: 'foliage',
  });
  const aquaticBloomMat = palette.standard('#F5EFE2', 0.58, 0.02);

  const addGroundShadowAt = (x: number, z: number, width: number, depth: number, opacity = 0.36): void => {
    const disc = addStaticContactShadow(group, shadowTex, width, depth, opacity, 0.018);
    disc.position.x = x;
    disc.position.z = z;
  };

  // =========================================================================
  // 1. TREES (4 Distinct Expansion Species)
  // =========================================================================

  // 1a. Evergreen Storybook Pine — framing north orchard rim, east/west skylines & south wilds
  const pineAll: PlacementSpec[] = [
    { x: -16.8, z: -23.6, scale: 1.05, yaw: 0.3, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: -10.2, z: -23.8, scale: 0.94, yaw: 1.8, zone: 'orchard_edge', placementClass: 'outer_perimeter' },
    { x: 4.5, z: -23.6, scale: 1.08, yaw: 2.9, zone: 'orchard_edge', placementClass: 'outer_perimeter' },
    { x: 13.8, z: -23.5, scale: 0.96, yaw: 0.9, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: 25.4, z: -14.2, scale: 1.04, yaw: 4.2, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: -25.4, z: -12.0, scale: 1.0, yaw: 2.1, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: -25.2, z: 13.8, scale: 1.06, yaw: 5.0, zone: 'wild_hollows', placementClass: 'outer_perimeter' },
    { x: -16.5, z: 23.8, scale: 0.98, yaw: 1.1, zone: 'wild_hollows', placementClass: 'outer_perimeter' },
    { x: 18.6, z: 23.6, scale: 1.06, yaw: 3.4, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: 25.4, z: 11.8, scale: 0.95, yaw: 0.6, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
  ];
  const pineList = recordPlacements(
    'evergreen_storybook_pine',
    isSoftwareGl ? pineAll.slice(0, 6) : pineAll,
  );
  const pineGeo = buildEvergreenPineGeometries();
  trackGeo(pineGeo.trunk);
  trackGeo(pineGeo.boughs);
  buildInstancedLayer('flora_pine_trunks', pineGeo.trunk, pineTrunkMat, pineList, true, false);
  buildInstancedLayer(
    'flora_pine_boughs',
    pineGeo.boughs,
    pineBoughMat,
    pineList,
    true,
    true,
    ['#355C43', '#416B4B', '#2F533D'],
  );
  for (const s of pineList) {
    addGroundShadowAt(s.x, s.z, 2.3 * (s.scale ?? 1), 2.3 * (s.scale ?? 1), 0.36);
  }

  // 1b. Weeping Pondside Willow — Mirror Pond SE rocky bank (clear of Hollow Oak occlusion) & South Pond rim
  const willowList = recordPlacements('weeping_pond_willow', [
    { x: 5.15, z: 15.85, scale: 0.94, yaw: 0.65, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: 8.4, z: 23.6, scale: 1.04, yaw: 2.4, zone: 'pond_brook', placementClass: 'outer_perimeter' },
  ]);
  const willowGeo = buildWeepingWillowGeometries();
  trackGeo(willowGeo.trunk);
  trackGeo(willowGeo.crown);
  trackGeo(willowGeo.fronds);
  buildInstancedLayer('flora_willow_trunks', willowGeo.trunk, willowTrunkMat, willowList, true, false);
  buildInstancedLayer(
    'flora_willow_crowns',
    willowGeo.crown,
    willowCrownMat,
    willowList,
    true,
    true,
    ['#67945E', '#749F68'],
  );
  buildInstancedLayer(
    'flora_willow_fronds',
    willowGeo.fronds,
    willowFrondMat,
    willowList,
    false,
    true,
    ['#7EA870', '#8AB47A'],
  );
  for (const s of willowList) {
    addGroundShadowAt(s.x, s.z, 2.3 * (s.scale ?? 1), 2.3 * (s.scale ?? 1), 0.34);
  }

  // 1c. Ornamental Cherry Blossom — Bakery meadow, Copperwheel east margin & orchard edge
  const cherryAll: PlacementSpec[] = [
    { x: -18.8, z: -14.6, scale: 0.96, yaw: 0.7, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: 18.8, z: -12.6, scale: 1.0, yaw: 2.2, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: -14.2, z: -23.2, scale: 0.94, yaw: 4.1, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
    { x: 17.8, z: -23.0, scale: 0.98, yaw: 1.4, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
  ];
  const cherryList = recordPlacements(
    'cherry_blossom_ornamental',
    isSoftwareGl ? cherryAll.slice(0, 3) : cherryAll,
  );
  const cherryGeo = buildCherryBlossomGeometries();
  trackGeo(cherryGeo.trunk);
  trackGeo(cherryGeo.canopy);
  trackGeo(cherryGeo.blossomPuffs);
  buildInstancedLayer('flora_cherry_trunks', cherryGeo.trunk, cherryTrunkMat, cherryList, true, false);
  buildInstancedLayer(
    'flora_cherry_canopy',
    cherryGeo.canopy,
    cherryCanopyMat,
    cherryList,
    true,
    true,
    ['#EEB0C0', '#F2BAC8'],
  );
  buildInstancedLayer(
    'flora_cherry_puffs',
    cherryGeo.blossomPuffs,
    cherryPuffMat,
    cherryList,
    false,
    true,
    ['#F9E0E6', '#FAD6E0'],
  );
  for (const s of cherryList) {
    addGroundShadowAt(s.x, s.z, 2.2 * (s.scale ?? 1), 2.2 * (s.scale ?? 1), 0.34);
  }

  // 1d. Staked Courtyard Linden Sapling — nursery-staked young trees cleanly clear of Greenhouse glass & Bakery plinth
  const saplingList = recordPlacements('courtyard_linden_sapling', [
    { x: 11.4, z: 5.8, scale: 0.96, yaw: 0.4, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: -8.35, z: -14.15, scale: 0.94, yaw: 1.8, zone: 'bakery_nook', placementClass: 'architectural_skirt' },
    { x: 16.8, z: 9.6, scale: 0.92, yaw: 3.1, zone: 'woodshop_south', placementClass: 'walkable_margin' },
  ]);
  const saplingGeo = buildLindenSaplingGeometries();
  trackGeo(saplingGeo.stakesAndTrunk);
  trackGeo(saplingGeo.crown);
  buildInstancedLayer('flora_sapling_stakes', saplingGeo.stakesAndTrunk, cedarStakeMat, saplingList, true, false);
  buildInstancedLayer(
    'flora_sapling_crowns',
    saplingGeo.crown,
    saplingCrownMat,
    saplingList,
    true,
    true,
    ['#82A75A', '#94B868'],
  );
  for (const s of saplingList) {
    addGroundShadowAt(s.x, s.z, 1.15 * (s.scale ?? 1), 1.15 * (s.scale ?? 1), 0.34);
  }

  // =========================================================================
  // 2. SHRUBS & BUSHES (3 Distinct Expansion Species)
  // =========================================================================

  // 2a. Clipped Boxwood Hedge — architectural symmetry around Bakery, Gazebo, Book Nook & Greenhouse
  const boxwoodList = recordPlacements('clipped_boxwood_hedge', [
    { x: -11.4, z: -13.65, scale: 1.0, yaw: 0, zone: 'bakery_nook', placementClass: 'architectural_skirt' },
    { x: -13.4, z: -13.65, scale: 1.0, yaw: 0, zone: 'bakery_nook', placementClass: 'architectural_skirt' },
    { x: -3.2, z: -11.6, scale: 0.92, yaw: 0.78, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 3.2, z: -11.6, scale: 0.92, yaw: -0.78, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: -18.75, z: 1.75, scale: 0.95, yaw: Math.PI / 2, zone: 'bakery_nook', placementClass: 'architectural_skirt' },
    { x: 17.35, z: 4.75, scale: 0.96, yaw: 0, zone: 'greenhouse_east', placementClass: 'architectural_skirt' },
  ]);
  const boxwoodGeo = buildBoxwoodHedgeGeometries();
  trackGeo(boxwoodGeo.base);
  trackGeo(boxwoodGeo.crown);
  buildInstancedLayer('flora_boxwood_bases', boxwoodGeo.base, boxwoodBaseMat, boxwoodList, true, true);
  buildInstancedLayer('flora_boxwood_crowns', boxwoodGeo.crown, boxwoodCrownMat, boxwoodList, true, true);
  for (const s of boxwoodList) {
    addGroundShadowAt(s.x, s.z, 0.95 * (s.scale ?? 1), 0.75 * (s.scale ?? 1), 0.34);
  }

  // 2b. Storybook Hydrangea Mound — cottage corners & gazebo lawn
  const hydrangeaList = recordPlacements('hydrangea_bloom_bush', [
    { x: -18.75, z: -3.75, scale: 1.0, yaw: 0.4, zone: 'bakery_nook', placementClass: 'architectural_skirt', colorHex: '#87A6D8' },
    { x: -16.8, z: -14.7, scale: 0.96, yaw: 1.9, zone: 'bakery_nook', placementClass: 'walkable_margin', colorHex: '#C59AD8' },
    { x: -14.4, z: 16.4, scale: 1.02, yaw: 2.7, zone: 'willow_lane', placementClass: 'walkable_margin', colorHex: '#87A6D8' },
    { x: 16.4, z: -8.65, scale: 0.95, yaw: 0.8, zone: 'greenhouse_east', placementClass: 'architectural_skirt', colorHex: '#94B2E2' },
    { x: -3.6, z: -8.8, scale: 0.92, yaw: 3.5, zone: 'plaza_gazebo', placementClass: 'walkable_margin', colorHex: '#D3A4D8' },
    { x: 18.8, z: 0.9, scale: 1.0, yaw: 5.1, zone: 'greenhouse_east', placementClass: 'walkable_margin', colorHex: '#87A6D8' },
  ]);
  const hydrangeaGeo = buildHydrangeaBushGeometries();
  trackGeo(hydrangeaGeo.foliage);
  trackGeo(hydrangeaGeo.pomPoms);
  buildInstancedLayer('flora_hydrangea_foliage', hydrangeaGeo.foliage, hydrangeaLeafMat, hydrangeaList, true, true);
  buildInstancedLayer(
    'flora_hydrangea_poms',
    hydrangeaGeo.pomPoms,
    hydrangeaPomMat,
    hydrangeaList,
    false,
    true,
    ['#87A6D8', '#D3A4D8'],
  );
  for (const s of hydrangeaList) {
    addGroundShadowAt(s.x, s.z, 0.95 * (s.scale ?? 1), 0.9 * (s.scale ?? 1), 0.34);
  }

  // 2c. Arching Woodland Spirea — orchard approach, Sorrel Hollow & pond margins
  const spireaList = recordPlacements('woodland_spirea_shrub', [
    { x: -6.4, z: -15.3, scale: 1.0, yaw: 0.5, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: 1.8, z: -15.2, scale: 0.95, yaw: 2.1, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: -19.2, z: 15.2, scale: 1.02, yaw: 3.8, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: 4.2, z: 19.2, scale: 0.98, yaw: 1.4, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: -3.8, z: 17.6, scale: 0.94, yaw: 2.8, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 16.4, z: 16.4, scale: 0.98, yaw: 4.6, zone: 'woodshop_south', placementClass: 'walkable_margin' },
  ]);
  const spireaGeo = buildWoodlandSpireaGeometries();
  trackGeo(spireaGeo.foliage);
  trackGeo(spireaGeo.plumes);
  buildInstancedLayer('flora_spirea_foliage', spireaGeo.foliage, spireaLeafMat, spireaList, true, true);
  buildInstancedLayer('flora_spirea_plumes', spireaGeo.plumes, spireaPlumeMat, spireaList, false, true);
  for (const s of spireaList) {
    addGroundShadowAt(s.x, s.z, 0.9 * (s.scale ?? 1), 0.9 * (s.scale ?? 1), 0.32);
  }

  // =========================================================================
  // 3. FLOWERS (4 Distinct Expansion Species)
  // =========================================================================

  // 3a. Tall Sunny Sunflower — Woodshop/Pond lawn, Gazebo-Copperwheel sunny border, Greenhouse & Marigold Lane
  const sunflowerList = recordPlacements('sunny_sunflower', [
    { x: 19.6, z: 12.2, scale: 1.0, yaw: 2.9, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: 20.3, z: 12.9, scale: 0.92, yaw: 2.5, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: 19.3, z: 13.4, scale: 1.06, yaw: 3.3, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: 5.4, z: 19.8, scale: 1.02, yaw: 3.1, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 4.7, z: 20.1, scale: 0.94, yaw: 2.7, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 15.6, z: 16.8, scale: 1.04, yaw: 3.4, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: 16.3, z: 17.3, scale: 0.95, yaw: 2.8, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: 7.6, z: -13.6, scale: 1.0, yaw: 3.6, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 8.2, z: -13.1, scale: 0.92, yaw: 3.2, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 19.4, z: 4.8, scale: 0.98, yaw: 3.9, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 13.6, z: -18.2, scale: 1.04, yaw: 2.2, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: -18.4, z: -11.4, scale: 0.96, yaw: 1.4, zone: 'bakery_nook', placementClass: 'walkable_margin' },
  ]);
  const sunflowerGeo = buildSunnySunflowerGeometries();
  trackGeo(sunflowerGeo.stemAndLeaves);
  trackGeo(sunflowerGeo.disc);
  trackGeo(sunflowerGeo.petals);
  buildInstancedLayer(
    'flora_sunflower_stems',
    sunflowerGeo.stemAndLeaves,
    herbFoliageMat,
    sunflowerList,
    true,
    false,
    ['#5E884B', '#547D44'],
  );
  buildInstancedLayer('flora_sunflower_discs', sunflowerGeo.disc, sunflowerDiscMat, sunflowerList, false, false);
  buildInstancedLayer(
    'flora_sunflower_petals',
    sunflowerGeo.petals,
    flowerPetalMat,
    sunflowerList,
    false,
    false,
    ['#E9AF34', '#F0BD42'],
  );

  // 3b. Cupped Garden Tulip Clump — Bakery, Willow Courtyard, Pond Walk & Gazebo borders
  const tulipList = recordPlacements('cupped_garden_tulip', [
    { x: -17.8, z: -8.8, scale: 1.0, yaw: 0.4, zone: 'bakery_nook', placementClass: 'walkable_margin', colorHex: '#DE6D63' },
    { x: -18.3, z: -8.1, scale: 0.92, yaw: 1.5, zone: 'bakery_nook', placementClass: 'walkable_margin', colorHex: '#F2CE68' },
    { x: -17.6, z: -7.5, scale: 0.96, yaw: 2.8, zone: 'bakery_nook', placementClass: 'walkable_margin', colorHex: '#C57D9F' },
    { x: -13.6, z: 15.8, scale: 1.04, yaw: 0.9, zone: 'willow_lane', placementClass: 'walkable_margin', colorHex: '#DE6D63' },
    { x: -12.8, z: 16.3, scale: 0.94, yaw: 2.1, zone: 'willow_lane', placementClass: 'walkable_margin', colorHex: '#F2CE68' },
    { x: -2.9, z: 17.6, scale: 1.0, yaw: 1.1, zone: 'pond_brook', placementClass: 'walkable_margin', colorHex: '#DE6D63' },
    { x: -2.3, z: 17.8, scale: 0.94, yaw: 2.4, zone: 'pond_brook', placementClass: 'walkable_margin', colorHex: '#F2CE68' },
    { x: -3.9, z: -10.9, scale: 0.96, yaw: 3.4, zone: 'plaza_gazebo', placementClass: 'walkable_margin', colorHex: '#C57D9F' },
    { x: 3.9, z: -10.9, scale: 0.98, yaw: 4.5, zone: 'plaza_gazebo', placementClass: 'walkable_margin', colorHex: '#DE6D63' },
    { x: -19.8, z: 1.4, scale: 0.95, yaw: 1.2, zone: 'bakery_nook', placementClass: 'walkable_margin', colorHex: '#F2CE68' },
  ]);
  const tulipGeo = buildCuppedTulipGeometries();
  trackGeo(tulipGeo.leavesAndStems);
  trackGeo(tulipGeo.cups);
  buildInstancedLayer(
    'flora_tulip_stems',
    tulipGeo.leavesAndStems,
    herbFoliageMat,
    tulipList,
    false,
    false,
    ['#5B8A56'],
  );
  buildInstancedLayer(
    'flora_tulip_cups',
    tulipGeo.cups,
    flowerPetalMat,
    tulipList,
    false,
    false,
    ['#DE6D63', '#F2CE68', '#C57D9F'],
  );

  // 3c. English Lavender Clump — Book Nook, Gazebo North Lawn, Greenhouse & Copperwheel sunny beds
  const lavenderList = recordPlacements('english_lavender_spike', [
    { x: -19.8, z: -1.8, scale: 1.0, yaw: 0.3, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -20.4, z: -0.9, scale: 0.95, yaw: 1.7, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -6.8, z: -9.6, scale: 1.02, yaw: 0.9, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: -7.2, z: -10.3, scale: 0.95, yaw: 2.3, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 12.6, z: 7.0, scale: 1.0, yaw: 0.6, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 13.3, z: 7.3, scale: 0.94, yaw: 2.1, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 18.6, z: -1.4, scale: 1.0, yaw: 0.8, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 18.1, z: -9.8, scale: 1.04, yaw: 3.4, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 15.6, z: -16.8, scale: 0.98, yaw: 1.1, zone: 'wild_hollows', placementClass: 'walkable_margin' },
  ]);
  const lavenderGeo = buildEnglishLavenderGeometries();
  trackGeo(lavenderGeo.mound);
  trackGeo(lavenderGeo.spikes);
  buildInstancedLayer(
    'flora_lavender_mounds',
    lavenderGeo.mound,
    herbFoliageMat,
    lavenderList,
    false,
    true,
    ['#6E8F7B', '#668773'],
  );
  buildInstancedLayer(
    'flora_lavender_spikes',
    lavenderGeo.spikes,
    flowerPetalMat,
    lavenderList,
    false,
    false,
    ['#8A6EC2', '#9E82D6'],
  );

  // 3d. Climbing Storybook Rose — hugging sunlit cottage walls (never blocking doors)
  const roseList = recordPlacements('climbing_garden_rose', [
    { x: -9.05, z: -9.4, scale: 1.05, yaw: Math.PI / 2, zone: 'bakery_nook', placementClass: 'architectural_skirt', colorHex: '#DB7083' },
    { x: 14.9, z: -8.65, scale: 1.02, yaw: 0, zone: 'greenhouse_east', placementClass: 'architectural_skirt', colorHex: '#F3C4B8' },
    { x: -17.4, z: 1.78, scale: 1.04, yaw: 0, zone: 'bakery_nook', placementClass: 'architectural_skirt', colorHex: '#DB7083' },
    { x: 11.2, z: 0.55, scale: 1.0, yaw: -Math.PI / 2, zone: 'greenhouse_east', placementClass: 'architectural_skirt', colorHex: '#DB7083' },
  ]);
  const roseGeo = buildClimbingRoseGeometries();
  trackGeo(roseGeo.canesAndLeaves);
  trackGeo(roseGeo.rosettes);
  buildInstancedLayer(
    'flora_rose_canes',
    roseGeo.canesAndLeaves,
    herbFoliageMat,
    roseList,
    false,
    true,
    ['#4B7447'],
  );
  buildInstancedLayer(
    'flora_rose_rosettes',
    roseGeo.rosettes,
    flowerPetalMat,
    roseList,
    false,
    false,
    ['#DB7083', '#F3C4B8'],
  );

  // =========================================================================
  // 4. GRASS & GROUND COVER (3 Distinct Expansion Species)
  // =========================================================================

  // 4a. Woodland Sword Fern — shady pond, Hollow Oak, Orchard & Sorrel Hollow understory
  const fernAll: PlacementSpec[] = [
    { x: -4.2, z: 16.8, scale: 1.05, yaw: 0.4, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: -8.6, z: 16.5, scale: 0.98, yaw: 1.7, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 0.2, z: 17.8, scale: 1.0, yaw: 2.9, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 9.2, z: 16.8, scale: 0.96, yaw: 0.7, zone: 'woodshop_south', placementClass: 'walkable_margin' },
    { x: -20.8, z: 14.8, scale: 1.08, yaw: 0.8, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: -17.6, z: 19.2, scale: 0.94, yaw: 2.1, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: -7.9, z: -17.6, scale: 1.02, yaw: 3.5, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: -1.6, z: -19.2, scale: 0.95, yaw: 4.8, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: 4.4, z: -18.4, scale: 0.98, yaw: 1.2, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: 17.2, z: 14.8, scale: 0.95, yaw: 5.2, zone: 'woodshop_south', placementClass: 'walkable_margin' },
  ];
  const fernList = recordPlacements(
    'woodland_sword_fern',
    isSoftwareGl ? fernAll.slice(0, 6) : fernAll,
  );
  const fernGeo = trackGeo(buildSwordFernGeometry());
  buildInstancedLayer(
    'flora_sword_ferns',
    fernGeo,
    fernMat,
    fernList,
    false,
    true,
    ['#457249', '#527F52', '#5D8E5A'],
  );

  // 4b. Golden Wild Oat Grass — pond south lawn, breezy outer edges, Bee Line & Marigold Lane apron
  const oatAll: PlacementSpec[] = [
    { x: 3.4, z: 19.6, scale: 1.02, yaw: 0.5, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: 9.8, z: 18.8, scale: 0.96, yaw: 1.8, zone: 'pond_brook', placementClass: 'walkable_margin' },
    { x: -13.8, z: 17.2, scale: 1.0, yaw: 2.9, zone: 'willow_lane', placementClass: 'walkable_margin' },
    { x: 19.2, z: -4.8, scale: 1.0, yaw: 0.3, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 22.4, z: -2.2, scale: 1.08, yaw: 1.6, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: 22.8, z: 7.4, scale: 0.94, yaw: 2.8, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: 17.6, z: 18.6, scale: 1.02, yaw: 4.1, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: 9.2, z: -17.4, scale: 0.96, yaw: 0.9, zone: 'wild_hollows', placementClass: 'walkable_margin' },
    { x: -13.4, z: -19.6, scale: 1.0, yaw: 3.7, zone: 'orchard_edge', placementClass: 'walkable_margin' },
    { x: 12.2, z: 23.8, scale: 1.06, yaw: 2.0, zone: 'outer_woodland', placementClass: 'outer_perimeter' },
  ];
  const oatList = recordPlacements(
    'wild_oat_plume_grass',
    isSoftwareGl ? oatAll.slice(0, 6) : oatAll,
  );
  const oatGeo = buildWildOatPlumeGeometries();
  trackGeo(oatGeo.blades);
  trackGeo(oatGeo.plumes);
  buildInstancedLayer(
    'flora_oat_blades',
    oatGeo.blades,
    oatBladeMat,
    oatList,
    false,
    false,
    ['#6F9756', '#7CA25F'],
  );
  buildInstancedLayer(
    'flora_oat_plumes',
    oatGeo.plumes,
    oatPlumeMat,
    oatList,
    false,
    false,
    ['#D0B46C', '#DCC078'],
  );

  // 4c. Creeping Flowering Thyme — cobble-margin & gazebo stepping-stone borders
  const thymeList = recordPlacements('creeping_flowering_thyme', [
    { x: -6.8, z: -8.6, scale: 1.05, yaw: 0.4, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: -13.4, z: -14.8, scale: 0.98, yaw: 2.7, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: 12.6, z: 6.2, scale: 1.0, yaw: 3.5, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
    { x: -12.6, z: 14.0, scale: 1.02, yaw: 4.7, zone: 'willow_lane', placementClass: 'walkable_margin' },
  ]);
  const thymeGeo = buildCreepingThymeGeometries();
  trackGeo(thymeGeo.mat);
  trackGeo(thymeGeo.florets);
  buildInstancedLayer(
    'flora_thyme_mats',
    thymeGeo.mat,
    herbFoliageMat,
    thymeList,
    false,
    true,
    ['#5A825B', '#547B56'],
  );
  buildInstancedLayer(
    'flora_thyme_florets',
    thymeGeo.florets,
    flowerPetalMat,
    thymeList,
    false,
    false,
    ['#C083BC', '#CE92CA'],
  );

  // =========================================================================
  // 5. HERBS & USEFUL PLANTS (3 Distinct Expansion Species)
  // =========================================================================

  // 5a. Culinary Rosemary — outside Bakery, Willow Lane & Greenhouse sunny edges
  const rosemaryList = recordPlacements('culinary_rosemary', [
    { x: -7.4, z: -12.8, scale: 1.04, yaw: 0.5, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -15.4, z: -15.0, scale: 1.04, yaw: 1.2, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -16.9, z: -13.6, scale: 0.96, yaw: 2.0, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: 18.4, z: 1.6, scale: 1.02, yaw: 3.3, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
  ]);
  const rosemaryGeo = buildCulinaryRosemaryGeometries();
  trackGeo(rosemaryGeo.stemsAndNeedles);
  trackGeo(rosemaryGeo.florets);
  buildInstancedLayer(
    'flora_rosemary_foliage',
    rosemaryGeo.stemsAndNeedles,
    herbFoliageMat,
    rosemaryList,
    false,
    true,
    ['#4F7854'],
  );
  buildInstancedLayer(
    'flora_rosemary_florets',
    rosemaryGeo.florets,
    flowerPetalMat,
    rosemaryList,
    false,
    false,
    ['#9BBAD8'],
  );

  // 5b. Sweet Garden Basil — Bakery & Greenhouse kitchen herb beds
  const basilList = recordPlacements('sweet_basil_mound', [
    { x: -7.4, z: -11.5, scale: 1.02, yaw: 0.4, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -10.8, z: -15.1, scale: 1.0, yaw: 0.8, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: -13.9, z: -15.1, scale: 0.95, yaw: 2.4, zone: 'bakery_nook', placementClass: 'walkable_margin' },
    { x: 18.4, z: 3.1, scale: 1.02, yaw: 1.3, zone: 'greenhouse_east', placementClass: 'walkable_margin' },
  ]);
  const basilGeo = buildSweetBasilGeometries();
  trackGeo(basilGeo.foliage);
  trackGeo(basilGeo.buds);
  buildInstancedLayer(
    'flora_basil_leaves',
    basilGeo.foliage,
    herbFoliageMat,
    basilList,
    false,
    true,
    ['#5C9B48'],
  );
  buildInstancedLayer(
    'flora_basil_tips',
    basilGeo.buds,
    flowerPetalMat,
    basilList,
    false,
    false,
    ['#F2ECE0'],
  );

  // 5c. Spreading Garden Mint — cool moist margins by Willow Cottage, Gazebo & Pond
  const mintList = recordPlacements('garden_mint_patch', [
    { x: -13.6, z: 14.4, scale: 1.02, yaw: 0.4, zone: 'willow_lane', placementClass: 'walkable_margin' },
    { x: -2.4, z: -11.4, scale: 0.96, yaw: 1.9, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 2.4, z: -11.4, scale: 0.98, yaw: 3.2, zone: 'plaza_gazebo', placementClass: 'walkable_margin' },
    { x: 0.8, z: 17.8, scale: 1.04, yaw: 4.8, zone: 'pond_brook', placementClass: 'walkable_margin' },
  ]);
  const mintGeo = buildGardenMintGeometries();
  trackGeo(mintGeo.foliage);
  trackGeo(mintGeo.buds);
  buildInstancedLayer(
    'flora_mint_foliage',
    mintGeo.foliage,
    herbFoliageMat,
    mintList,
    false,
    true,
    ['#6DA668'],
  );
  buildInstancedLayer(
    'flora_mint_buds',
    mintGeo.buds,
    flowerPetalMat,
    mintList,
    false,
    false,
    ['#BFA8DB'],
  );

  // =========================================================================
  // 6. OTHER NATURAL ELEMENTS (1 Aquatic Species — Arrowhead & Pond Rush)
  // =========================================================================
  const arrowheadList = recordPlacements('waterfront_arrowhead_lily', [
    { x: 5.95, z: 13.05, scale: 1.02, yaw: 0.6, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: 5.95, z: 14.85, scale: 0.96, yaw: 2.2, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: 0.85, z: 11.62, scale: 0.94, yaw: 3.9, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: 3.65, z: 16.12, scale: 1.0, yaw: 1.3, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: -5.25, z: 14.48, scale: 0.95, yaw: 4.5, zone: 'pond_brook', placementClass: 'water_edge' },
    { x: -8.55, z: 13.68, scale: 1.04, yaw: 0.9, zone: 'pond_brook', placementClass: 'water_edge' },
  ]);
  const arrowGeo = buildArrowheadAquaticGeometries();
  trackGeo(arrowGeo.leaves);
  trackGeo(arrowGeo.blooms);
  buildInstancedLayer('flora_arrowhead_leaves', arrowGeo.leaves, aquaticMat, arrowheadList, false, true, undefined, 0.08);
  buildInstancedLayer('flora_arrowhead_blooms', arrowGeo.blooms, aquaticBloomMat, arrowheadList, false, false, undefined, 0.08);

  // =========================================================================
  // Edge-Triggered Seasonal Palette Adjustment (0 allocations)
  // =========================================================================
  let currentSeason: SeasonType | null = null;
  function setSeason(season: SeasonType): void {
    if (season === currentSeason) return;
    currentSeason = season;

    if (season === 'spring') {
      pineBoughMat.color.set('#FFFFFF');
      willowCrownMat.color.set('#FFFFFF');
      willowFrondMat.color.set('#FFFFFF');
      cherryCanopyMat.color.set('#FFFFFF');
      cherryPuffMat.color.set('#FFFFFF');
      saplingCrownMat.color.set('#FFFFFF');
      boxwoodBaseMat.color.set('#3D6841');
      boxwoodCrownMat.color.set('#527F50');
      hydrangeaLeafMat.color.set('#4A7348');
      hydrangeaPomMat.color.set('#FFFFFF');
      spireaLeafMat.color.set('#567F4A');
      spireaPlumeMat.color.set('#F3E8D2');
      herbFoliageMat.color.set('#FFFFFF');
      flowerPetalMat.color.set('#FFFFFF');
      fernMat.color.set('#FFFFFF');
      oatBladeMat.color.set('#FFFFFF');
      oatPlumeMat.color.set('#FFFFFF');
      aquaticMat.color.set('#4D7F53');
    } else if (season === 'summer') {
      pineBoughMat.color.set('#F7FCEE');
      willowCrownMat.color.set('#FAF8E4');
      willowFrondMat.color.set('#FAF8E4');
      // Summer ornamental cherry shifts from full spring blossom into lush rose-bronze foliage
      cherryCanopyMat.color.set('#7CA362');
      cherryPuffMat.color.set('#96BA76');
      saplingCrownMat.color.set('#FBF6E2');
      boxwoodBaseMat.color.set('#3A653D');
      boxwoodCrownMat.color.set('#54834F');
      hydrangeaLeafMat.color.set('#497246');
      hydrangeaPomMat.color.set('#FAF7FF');
      spireaLeafMat.color.set('#5A844A');
      spireaPlumeMat.color.set('#F6EEDF');
      herbFoliageMat.color.set('#FAFAE8');
      flowerPetalMat.color.set('#FFF8EC');
      fernMat.color.set('#FAFAE6');
      oatBladeMat.color.set('#F6F4D8');
      oatPlumeMat.color.set('#FFF2CE');
      aquaticMat.color.set('#4B7E50');
    } else if (season === 'autumn') {
      pineBoughMat.color.set('#DCE6D4');
      willowCrownMat.color.set('#E6BF6E');
      willowFrondMat.color.set('#DFB25C');
      cherryCanopyMat.color.set('#D87A5C');
      cherryPuffMat.color.set('#E89A6C');
      saplingCrownMat.color.set('#D99A4E');
      boxwoodBaseMat.color.set('#3A5F3D');
      boxwoodCrownMat.color.set('#4E734B');
      hydrangeaLeafMat.color.set('#686D42');
      hydrangeaPomMat.color.set('#B7A3B2');
      spireaLeafMat.color.set('#9A6B40');
      spireaPlumeMat.color.set('#DFCFBA');
      herbFoliageMat.color.set('#E2CA96');
      flowerPetalMat.color.set('#F0CFA0');
      fernMat.color.set('#C9A860');
      oatBladeMat.color.set('#D8BE78');
      oatPlumeMat.color.set('#E6C472');
      aquaticMat.color.set('#5F7A4A');
    } else {
      // Winter: evergreen pines deepen & frost-dust; deciduous trees/shrubs/herbs hush cleanly
      pineBoughMat.color.set('#C8D8D8');
      willowCrownMat.color.set('#9EAAB0');
      willowFrondMat.color.set('#909DA6');
      cherryCanopyMat.color.set('#A8A2A6');
      cherryPuffMat.color.set('#BEC2CA');
      saplingCrownMat.color.set('#9AA49C');
      boxwoodBaseMat.color.set('#32523B');
      boxwoodCrownMat.color.set('#446750');
      hydrangeaLeafMat.color.set('#6B776D');
      hydrangeaPomMat.color.set('#A8AFB8');
      spireaLeafMat.color.set('#7A7368');
      spireaPlumeMat.color.set('#C8C4BE');
      herbFoliageMat.color.set('#8DA096');
      flowerPetalMat.color.set('#B4BAC4');
      fernMat.color.set('#7C8D80');
      oatBladeMat.color.set('#B8B29A');
      oatPlumeMat.color.set('#D4CDB8');
      aquaticMat.color.set('#546B62');
    }
  }

  return {
    group,
    placedSpeciesIds: placedSpecies,
    auditPlacements,
    setSeason,
    dispose() {
      group.removeFromParent();
      for (const g of ownedGeos) g.dispose();
    },
  };
}
