import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GreenhouseCropId } from '../game/types';
import { MaterialPalette, STORYBOOK_PALETTE } from './materials';
import { addStaticContactShadow } from './contactShadows';

/**
 * Botanical Catalog & Asset Taxonomy for LITTLE SOMEWHERE.
 *
 * Single authoritative registry of all curated botanical species in the world:
 * - Baseline existing landmarks/meadow flora (origin: 'baseline')
 * - Natural World Diversity Expansion species (origin: 'expansion')
 *
 * Every entry in `BOTANICAL_CATALOG` must resolve to live geometry mounted in
 * the 3D neighborhood (enforced by `src/scene/botanicalCatalog.test.ts`).
 *
 * Pure Three.js + pure game-type references only (never imports React/DOM).
 */

export type BotanicalCategory =
  | 'tree'
  | 'shrub'
  | 'flower'
  | 'grass_groundcover'
  | 'garden_plant'
  | 'herb'
  | 'other_natural';

export type BotanicalPlacementZone =
  | 'outer_woodland'
  | 'pond_brook'
  | 'willow_lane'
  | 'bakery_nook'
  | 'plaza_gazebo'
  | 'greenhouse_east'
  | 'woodshop_south'
  | 'orchard_edge'
  | 'wild_hollows'
  | 'garden_beds'
  | 'building_planters'
  | 'porch_planters';

export type BotanicalRenderTarget =
  | 'neighborhood_flora'
  | 'garden_bed'
  | 'porch_herb_prop'
  | 'greenhouse_planter_prop'
  | 'building_planter'
  | 'vegetation_grove'
  | 'vegetation_oak'
  | 'vegetation_perimeter'
  | 'vegetation_pond'
  | 'orchard'
  | 'wilds'
  | 'meadow_dressing'
  | 'landmarks_gazebo';

export interface BotanicalSpeciesDef {
  readonly id: string;
  readonly name: string;
  readonly category: BotanicalCategory;
  readonly origin: 'baseline' | 'expansion';
  readonly silhouette: string;
  readonly paletteHexes: readonly string[];
  readonly placementZones: readonly BotanicalPlacementZone[];
  readonly renderTarget: BotanicalRenderTarget;
  readonly isInteractableLinked: boolean;
}

export const BOTANICAL_CATEGORIES: readonly BotanicalCategory[] = [
  'tree',
  'shrub',
  'flower',
  'grass_groundcover',
  'garden_plant',
  'herb',
  'other_natural',
];

export const BOTANICAL_CATALOG: readonly BotanicalSpeciesDef[] = [
  // ─── Trees ───────────────────────────────────────────────────────────────
  {
    id: 'broadleaf_oak_grove',
    name: 'Broadleaf Storybook Oak',
    category: 'tree',
    origin: 'baseline',
    silhouette: 'Buttressed flared trunk with 13-lobe layered canopy',
    paletteHexes: [STORYBOOK_PALETTE.oakBark, '#5A844D', '#78A360'],
    placementZones: ['outer_woodland'],
    renderTarget: 'vegetation_grove',
    isInteractableLinked: false,
  },
  {
    id: 'gnarled_hollow_oak',
    name: 'Monumental Hollow Oak',
    category: 'tree',
    origin: 'baseline',
    silhouette: '7.5m hero oak with flared roots, dark hollow & overhanging boughs',
    paletteHexes: ['#64432F', STORYBOOK_PALETTE.foliageDeep, STORYBOOK_PALETTE.foliageSun],
    placementZones: ['pond_brook'],
    renderTarget: 'vegetation_oak',
    isInteractableLinked: true,
  },
  {
    id: 'crabapple_orchard_tree',
    name: 'Fern Hollow Crabapple Tree',
    category: 'tree',
    origin: 'baseline',
    silhouette: 'Orchard trunk with seasonal blossom/fruit-laden crown',
    paletteHexes: [STORYBOOK_PALETTE.oakBark, '#669254', '#DF6B4E'],
    placementZones: ['orchard_edge'],
    renderTarget: 'orchard',
    isInteractableLinked: true,
  },
  {
    id: 'silver_hollow_birch',
    name: 'Silver Hollow Birch',
    category: 'tree',
    origin: 'baseline',
    silhouette: 'Chalk-white dashed bark stems with airy upper foliage clusters',
    paletteHexes: ['#E4E0D4', '#6B9556', '#82AC68'],
    placementZones: ['wild_hollows'],
    renderTarget: 'wilds',
    isInteractableLinked: false,
  },
  {
    id: 'evergreen_storybook_pine',
    name: 'Tiered Storybook Evergreen Pine',
    category: 'tree',
    origin: 'expansion',
    silhouette: '4-tier scalloped conifer bough whorls on tapered cedar trunk (3.6-4.5m)',
    paletteHexes: ['#5C3D2B', '#355C43', '#477250'],
    placementZones: ['outer_woodland', 'orchard_edge', 'wild_hollows'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'weeping_pond_willow',
    name: 'Weeping Pondside Willow',
    category: 'tree',
    origin: 'expansion',
    silhouette: 'Leaning forked willow trunk with crown cap & cascading leaf curtains',
    paletteHexes: ['#5E4634', '#67945E', '#7EA870'],
    placementZones: ['pond_brook'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'cherry_blossom_ornamental',
    name: 'Ornamental Cherry Blossom',
    category: 'tree',
    origin: 'expansion',
    silhouette: 'Dark plum-wood forked trunk with layered pink-ivory blossom clouds',
    paletteHexes: ['#56393A', '#F0B7C5', '#F9E0E6'],
    placementZones: ['bakery_nook', 'greenhouse_east', 'outer_woodland'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'courtyard_linden_sapling',
    name: 'Staked Courtyard Linden Sapling',
    category: 'tree',
    origin: 'expansion',
    silhouette: 'Twin cedar nursery stakes bracing slender sapling with olive-gold crown',
    paletteHexes: [STORYBOOK_PALETTE.cedarWarm, '#82A75A', '#99BC6C'],
    placementZones: ['greenhouse_east', 'bakery_nook', 'woodshop_south'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },

  // ─── Shrubs & Bushes ─────────────────────────────────────────────────────
  {
    id: 'flowering_hedgerow_shrub',
    name: 'Perimeter Flowering Hedgerow',
    category: 'shrub',
    origin: 'baseline',
    silhouette: 'Multi-lobe hedgerow cushion dotted with cream/marigold buds',
    paletteHexes: [STORYBOOK_PALETTE.foliageDeep, STORYBOOK_PALETTE.foliageMid, STORYBOOK_PALETTE.petalCream],
    placementZones: ['outer_woodland'],
    renderTarget: 'vegetation_perimeter',
    isInteractableLinked: false,
  },
  {
    id: 'clipped_boxwood_hedge',
    name: 'Trimmed Storybook Boxwood',
    category: 'shrub',
    origin: 'expansion',
    silhouette: 'Architectural chamfered double-tier manicured boxwood cushion',
    paletteHexes: ['#3D6841', '#527F50'],
    placementZones: ['bakery_nook', 'plaza_gazebo', 'greenhouse_east'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'hydrangea_bloom_bush',
    name: 'Storybook Hydrangea Mound',
    category: 'shrub',
    origin: 'expansion',
    silhouette: 'Broad scalloped dark-leaf mound topped with 5 periwinkle/lilac pom-poms',
    paletteHexes: ['#4A7348', '#87A6D8', '#D3A4D8'],
    placementZones: ['bakery_nook', 'willow_lane', 'greenhouse_east', 'plaza_gazebo'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'woodland_spirea_shrub',
    name: 'Arching Woodland Spirea',
    category: 'shrub',
    origin: 'expansion',
    silhouette: 'Fountain-arched woodland foliage canes spilling cream flower plumes',
    paletteHexes: ['#567F4A', '#F3E8D2'],
    placementZones: ['orchard_edge', 'wild_hollows', 'pond_brook'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },

  // ─── Flowers ─────────────────────────────────────────────────────────────
  {
    id: 'meadow_wildflower',
    name: '5-Petal Meadow Wildflower',
    category: 'flower',
    origin: 'baseline',
    silhouette: 'Slender stem with basal rosette & cupped 5-petal corolla',
    paletteHexes: [STORYBOOK_PALETTE.petalRose, STORYBOOK_PALETTE.petalMarigold, STORYBOOK_PALETTE.petalLavender],
    placementZones: ['willow_lane', 'wild_hollows', 'pond_brook'],
    renderTarget: 'meadow_dressing',
    isInteractableLinked: false,
  },
  {
    id: 'wilds_foxglove_drift',
    name: 'Foxglove Rise Wild Drift',
    category: 'flower',
    origin: 'baseline',
    silhouette: 'Sloped terrace drifts framing Foxglove Rise & Marigold Lane',
    paletteHexes: [STORYBOOK_PALETTE.petalLavender, STORYBOOK_PALETTE.petalMarigold],
    placementZones: ['wild_hollows'],
    renderTarget: 'wilds',
    isInteractableLinked: true,
  },
  {
    id: 'sunny_sunflower',
    name: 'Tall Sunny Sunflower',
    category: 'flower',
    origin: 'expansion',
    silhouette: '0.78m upright stalk with broad leaves, dark seed disc & 10 golden ray petals',
    paletteHexes: ['#5E884B', '#3E2A1E', '#E9AF34'],
    placementZones: ['woodshop_south', 'greenhouse_east', 'wild_hollows', 'bakery_nook'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'cupped_garden_tulip',
    name: 'Cupped Garden Tulip Clump',
    category: 'flower',
    origin: 'expansion',
    silhouette: 'Lanceolate sheathing leaves & 3-petal cupped chalice tulip blooms',
    paletteHexes: ['#5B8A56', '#DE6D63', '#F2CE68', '#C57D9F'],
    placementZones: ['bakery_nook', 'willow_lane', 'plaza_gazebo'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'english_lavender_spike',
    name: 'English Lavender Clump',
    category: 'flower',
    origin: 'expansion',
    silhouette: 'Silvery-sage cushion sending up 5 whorled violet-lavender flower spikes',
    paletteHexes: ['#6E8F7B', '#8A6EC2', '#9E82D6'],
    placementZones: ['bakery_nook', 'greenhouse_east', 'wild_hollows'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'climbing_garden_rose',
    name: 'Climbing Storybook Rose',
    category: 'flower',
    origin: 'expansion',
    silhouette: 'Arching woody canes with glossy foliage & layered spiral rose blooms',
    paletteHexes: ['#4B7447', '#DB7083', '#F3C4B8'],
    placementZones: ['bakery_nook', 'greenhouse_east', 'plaza_gazebo'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },

  // ─── Grass & Ground Cover ────────────────────────────────────────────────
  {
    id: 'meadow_grass_tuft',
    name: 'Meadow Grass Tuft',
    category: 'grass_groundcover',
    origin: 'baseline',
    silhouette: '5-blade asymmetric curved grass fan',
    paletteHexes: ['#5E8B4C', '#6D9C58', '#79A465'],
    placementZones: ['willow_lane', 'wild_hollows', 'pond_brook'],
    renderTarget: 'meadow_dressing',
    isInteractableLinked: false,
  },
  {
    id: 'meadow_clover_cushion',
    name: 'Meadow Trefoil Clover',
    category: 'grass_groundcover',
    origin: 'baseline',
    silhouette: '3-leaflet ground-hugging trefoil rosette',
    paletteHexes: ['#649254', '#55814A', '#7AA563'],
    placementZones: ['willow_lane', 'wild_hollows', 'bakery_nook'],
    renderTarget: 'meadow_dressing',
    isInteractableLinked: false,
  },
  {
    id: 'structure_moss_tuft',
    name: 'Plinth Moss & Clover Skirt',
    category: 'grass_groundcover',
    origin: 'baseline',
    silhouette: 'Low moss cluster settling cottage stonework into surrounding lawn',
    paletteHexes: [STORYBOOK_PALETTE.moss, '#4C6E3E'],
    placementZones: ['bakery_nook', 'woodshop_south'],
    renderTarget: 'meadow_dressing',
    isInteractableLinked: false,
  },
  {
    id: 'woodland_sword_fern',
    name: 'Woodland Sword Fern',
    category: 'grass_groundcover',
    origin: 'expansion',
    silhouette: '9 radiating arched pinnate fern fronds from a mossy understory crown',
    paletteHexes: ['#457249', '#5D8E5A'],
    placementZones: ['pond_brook', 'orchard_edge', 'wild_hollows', 'woodshop_south'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'wild_oat_plume_grass',
    name: 'Golden Wild Oat Grass',
    category: 'grass_groundcover',
    origin: 'expansion',
    silhouette: 'Slender arching blades crowned with nodding golden-wheat seed panicles',
    paletteHexes: ['#6F9756', '#D0B46C'],
    placementZones: ['wild_hollows', 'orchard_edge', 'outer_woodland'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'creeping_flowering_thyme',
    name: 'Creeping Flowering Thyme',
    category: 'grass_groundcover',
    origin: 'expansion',
    silhouette: 'Low curb-hugging mat speckled with tiny magenta-violet nectar florets',
    paletteHexes: ['#5A825B', '#C083BC'],
    placementZones: ['plaza_gazebo', 'bakery_nook', 'willow_lane', 'greenhouse_east'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },

  // ─── Herbs & Useful Plants ───────────────────────────────────────────────
  {
    id: 'culinary_rosemary',
    name: 'Culinary Rosemary Bush',
    category: 'herb',
    origin: 'expansion',
    silhouette: 'Woody upright sprigs clothed in pine-green needle whorls & pale blue buds',
    paletteHexes: ['#4F7854', '#9BBAD8'],
    placementZones: ['bakery_nook', 'greenhouse_east', 'willow_lane'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'sweet_basil_mound',
    name: 'Sweet Garden Basil',
    category: 'herb',
    origin: 'expansion',
    silhouette: 'Lush mound of glossy cupped-bowl leaves with crisp white flower tips',
    paletteHexes: ['#5C9B48', '#F2ECE0'],
    placementZones: ['bakery_nook', 'greenhouse_east'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'garden_mint_patch',
    name: 'Spreading Garden Mint',
    category: 'herb',
    origin: 'expansion',
    silhouette: 'Scalloped opposite leaf pairs along square shoots with pale lilac whorls',
    paletteHexes: ['#6DA668', '#BFA8DB'],
    placementZones: ['willow_lane', 'plaza_gazebo', 'pond_brook'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },

  // ─── Garden Plants (Crop-Accurate Outdoor Beds) ──────────────────────────
  {
    id: 'garden_crop_chamomile',
    name: 'Garden Bed Chamomile',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Feathery herb foliage topped with cream-rayed daisy flowers & golden discs',
    paletteHexes: [STORYBOOK_PALETTE.foliageSun, '#F5EFE0', '#E8B84B'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },
  {
    id: 'garden_crop_lavender',
    name: 'Garden Bed Lavender',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Silvery-sage tufted mound with 5 tiered purple flower spikes',
    paletteHexes: ['#6E8F7B', '#8E72CA', '#A890DF'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },
  {
    id: 'garden_crop_thyme',
    name: 'Garden Bed Lemon Thyme',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Low branching culinary thyme mat dusted in rose-lilac micro-blossoms',
    paletteHexes: ['#588055', '#C889C0'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },
  {
    id: 'garden_crop_foxglove',
    name: 'Garden Bed Foxglove',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Basal leaf rosette lifting tall flower spires hung with nodding rose bells',
    paletteHexes: [STORYBOOK_PALETTE.foliageMid, '#C86D8E', '#E39BB5'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },
  {
    id: 'garden_crop_marigold',
    name: 'Garden Bed Marigold',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Notched green foliage crowned by ruffled double-tier marigold pom-poms',
    paletteHexes: [STORYBOOK_PALETTE.foliageMid, '#E89A2D', '#F2C14E'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },
  {
    id: 'garden_crop_sage',
    name: 'Garden Bed Culinary Sage',
    category: 'garden_plant',
    origin: 'expansion',
    silhouette: 'Broad velvety grey-green oval leaves with upright violet-blue flower racemes',
    paletteHexes: ['#7A9E86', '#7F88C2'],
    placementZones: ['garden_beds'],
    renderTarget: 'garden_bed',
    isInteractableLinked: true,
  },

  // ─── Other Natural Elements ──────────────────────────────────────────────
  {
    id: 'pond_cattail_iris',
    name: 'Mirror Pond Cattails & Blue-Flag Iris',
    category: 'other_natural',
    origin: 'baseline',
    silhouette: 'Sword-blade reeds, velvety cattail spikes & 3-petal blue-flag iris',
    paletteHexes: ['#557A45', '#6B4834', '#5A7CC2'],
    placementZones: ['pond_brook'],
    renderTarget: 'vegetation_pond',
    isInteractableLinked: true,
  },
  {
    id: 'pond_water_lily',
    name: 'Mirror Pond Water Lily',
    category: 'other_natural',
    origin: 'baseline',
    silhouette: 'Notched floating lily pads with double-ring cupped lotus blossoms',
    paletteHexes: ['#5E884E', '#F7DCE2', '#E8B84B'],
    placementZones: ['pond_brook'],
    renderTarget: 'vegetation_pond',
    isInteractableLinked: true,
  },
  {
    id: 'gazebo_climbing_ivy',
    name: 'Old Bell Gazebo Climbing Ivy',
    category: 'other_natural',
    origin: 'baseline',
    silhouette: 'Woody climbing ivy vines & deep/sunlit heart-leaf clusters',
    paletteHexes: [STORYBOOK_PALETTE.foliageDeep, STORYBOOK_PALETTE.foliageSun],
    placementZones: ['plaza_gazebo'],
    renderTarget: 'landmarks_gazebo',
    isInteractableLinked: true,
  },
  {
    id: 'waterfront_arrowhead_lily',
    name: 'Waterfront Arrowhead & Pond Rush',
    category: 'other_natural',
    origin: 'expansion',
    silhouette: 'Broad sagittate arrow leaves on aquatic stalks with 3-petal white blooms',
    paletteHexes: ['#4D7F53', '#F5EFE2'],
    placementZones: ['pond_brook'],
    renderTarget: 'neighborhood_flora',
    isInteractableLinked: false,
  },
  {
    id: 'potted_terracotta_herb_trio',
    name: 'Crafted Porch & Greenhouse Herb Displays',
    category: 'other_natural',
    origin: 'expansion',
    silhouette: 'Cedar trough & terracotta pots holding sculpted chamomile, rosemary, thyme & lavender',
    paletteHexes: [STORYBOOK_PALETTE.terracottaPot, '#588253', '#F4EDE0', '#8A6EC2'],
    placementZones: ['porch_planters'],
    renderTarget: 'porch_herb_prop',
    isInteractableLinked: true,
  },
  {
    id: 'curated_window_planter_mix',
    name: 'District-Curated Cottage Window Boxes',
    category: 'other_natural',
    origin: 'expansion',
    silhouette: 'District-matched petal palettes across Bakery, Book Nook, Copperwheel & Woodshop boxes',
    paletteHexes: [
      STORYBOOK_PALETTE.petalRose,
      STORYBOOK_PALETTE.petalMarigold,
      STORYBOOK_PALETTE.petalLavender,
      STORYBOOK_PALETTE.petalCornflower,
    ],
    placementZones: ['building_planters'],
    renderTarget: 'building_planter',
    isInteractableLinked: false,
  },
];

export const BOTANICAL_SPECIES_MAP: Readonly<Record<string, BotanicalSpeciesDef>> =
  BOTANICAL_CATALOG.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<string, BotanicalSpeciesDef>,
  );

export function getBotanicalSpecies(id: string): BotanicalSpeciesDef | undefined {
  return BOTANICAL_SPECIES_MAP[id];
}

// ============================================================================
// Shared Geometry Helpers (indexed-safe merge + intermediate cleanup)
// ============================================================================

/**
 * Safely merges an array of BufferGeometries that may mix indexed primitives
 * (CylinderGeometry, SphereGeometry, ConeGeometry) and non-indexed polyhedra
 * (IcosahedronGeometry, DodecahedronGeometry), normalizing attributes and
 * disposing all input geometries cleanly.
 */
export function safeMergeGeometries(
  parts: readonly THREE.BufferGeometry[],
): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BoxGeometry(0.01, 0.01, 0.01);
  }
  const hasIndexed = parts.some((p) => p.index !== null);
  const hasNonIndexed = parts.some((p) => p.index === null);
  const prepared: THREE.BufferGeometry[] = [];
  const toDispose: THREE.BufferGeometry[] = [];

  for (const p of parts) {
    let g = p;
    if (hasIndexed && hasNonIndexed && p.index !== null) {
      g = p.toNonIndexed();
      toDispose.push(g);
    }
    if (!g.getAttribute('uv')) {
      const pos = g.getAttribute('position');
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    prepared.push(g);
  }

  const merged = mergeGeometries(prepared, false);
  for (const g of toDispose) g.dispose();
  for (const g of parts) g.dispose();

  const out = merged ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
  out.computeBoundingSphere();
  return out;
}

function makeScallopedLobe(
  radius: number,
  detail: number,
  seed: number,
  bumpAmp = 0.14,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const wave =
      Math.sin(nx * 3.8 + seed) * Math.cos(nz * 3.5 - seed * 0.7) +
      0.45 * Math.sin((ny + nx * 0.8) * 4.7 + seed * 1.4);
    const k = 1 + bumpAmp * wave;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// Handcrafted Botanical Geometry Factories (3-Scale Silhouette Craft)
// ============================================================================

export function buildEvergreenPineGeometries(): {
  trunk: THREE.BufferGeometry;
  boughs: THREE.BufferGeometry;
} {
  const trunkPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.13, 1.35),
    new THREE.Vector2(0.06, 2.45),
    new THREE.Vector2(0.0, 2.55),
  ];
  const trunkParts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(trunkPts, 7)];
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.4;
    const root = new THREE.CylinderGeometry(0.05, 0.11, 0.4, 5);
    root.translate(0, 0.16, 0);
    root.rotateZ(-0.68);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
    trunkParts.push(root);
  }
  const trunk = safeMergeGeometries(trunkParts);

  const boughParts: THREE.BufferGeometry[] = [];
  const tiers: Array<{ r: number; h: number; y: number; lobes: number }> = [
    { r: 1.05, h: 1.25, y: 1.45, lobes: 6 },
    { r: 0.85, h: 1.15, y: 2.15, lobes: 6 },
    { r: 0.64, h: 1.02, y: 2.82, lobes: 5 },
    { r: 0.42, h: 0.88, y: 3.45, lobes: 4 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    const cone = new THREE.ConeGeometry(tier.r, tier.h, 8);
    cone.translate(0, tier.y, 0);
    boughParts.push(cone);
    for (let k = 0; k < tier.lobes; k++) {
      const a = (k / tier.lobes) * Math.PI * 2 + t * 0.55;
      const tuft = makeScallopedLobe(tier.r * 0.34, 0, t * 2.1 + k, 0.12);
      tuft.scale(1.15, 0.62, 1.05);
      tuft.rotateY(a);
      tuft.translate(
        Math.cos(a) * tier.r * 0.68,
        tier.y - tier.h * 0.34,
        Math.sin(a) * tier.r * 0.68,
      );
      boughParts.push(tuft);
    }
  }
  const boughs = safeMergeGeometries(boughParts);
  return { trunk, boughs };
}

export function buildWeepingWillowGeometries(): {
  trunk: THREE.BufferGeometry;
  crown: THREE.BufferGeometry;
  fronds: THREE.BufferGeometry;
} {
  const trunkPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.28, 0.36),
    new THREE.Vector2(0.21, 1.45),
    new THREE.Vector2(0.14, 2.05),
    new THREE.Vector2(0.0, 2.1),
  ];
  const trunkParts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(trunkPts, 8)];
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.3;
    const arm = new THREE.CylinderGeometry(0.055, 0.1, 1.28, 6);
    arm.translate(0, 0.6, 0);
    arm.rotateZ(0.68);
    arm.rotateY(a);
    arm.translate(Math.cos(a) * 0.1, 1.72, Math.sin(a) * 0.1);
    trunkParts.push(arm);
  }
  const trunk = safeMergeGeometries(trunkParts);

  const crownParts: THREE.BufferGeometry[] = [];
  for (const [r, sx, sy, sz, x, y, z, seed] of [
    [0.92, 1.28, 0.72, 1.24, 0.0, 2.55, 0.0, 0.5],
    [0.64, 1.18, 0.68, 1.1, -0.62, 2.42, 0.3, 1.7],
    [0.62, 1.16, 0.68, 1.12, 0.6, 2.44, -0.28, 2.9],
    [0.56, 1.14, 0.66, 1.1, 0.05, 2.9, 0.18, 4.1],
  ] as const) {
    const lobe = makeScallopedLobe(r, 1, seed, 0.15);
    lobe.scale(sx, sy, sz);
    lobe.translate(x, y, z);
    crownParts.push(lobe);
  }
  const crown = safeMergeGeometries(crownParts);

  // Cascading hanging willow frond curtains (16 drooping ribbons around canopy skirt)
  const frondParts: THREE.BufferGeometry[] = [];
  const ringSpecs: Array<{ radius: number; count: number; topY: number; len: number; offset: number }> = [
    { radius: 1.18, count: 10, topY: 2.38, len: 1.58, offset: 0.0 },
    { radius: 0.88, count: 6, topY: 2.52, len: 1.22, offset: 0.34 },
  ];
  for (const ring of ringSpecs) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + ring.offset;
      const len = ring.len + ((i % 3) - 1) * 0.16;
      const ribbon = new THREE.ConeGeometry(0.11, len, 4);
      ribbon.scale(1.15, 1.0, 0.42);
      ribbon.rotateX(Math.PI); // tip points downward
      ribbon.rotateZ(0.06);
      ribbon.rotateY(a);
      ribbon.translate(
        Math.cos(a) * ring.radius,
        ring.topY - len * 0.5,
        Math.sin(a) * ring.radius,
      );
      frondParts.push(ribbon);
    }
  }
  const fronds = safeMergeGeometries(frondParts);
  return { trunk, crown, fronds };
}

export function buildCherryBlossomGeometries(): {
  trunk: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry;
  blossomPuffs: THREE.BufferGeometry;
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.11, 0.21, 1.55, 7);
  main.rotateZ(0.08);
  main.translate(0, 0.76, 0);
  trunkParts.push(main);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.5;
    const bough = new THREE.CylinderGeometry(0.045, 0.085, 1.05, 6);
    bough.translate(0, 0.5, 0);
    bough.rotateZ(0.66);
    bough.rotateY(a);
    bough.translate(Math.cos(a) * 0.08, 1.32, Math.sin(a) * 0.08);
    trunkParts.push(bough);
  }
  const trunk = safeMergeGeometries(trunkParts);

  const canopyParts: THREE.BufferGeometry[] = [];
  const puffParts: THREE.BufferGeometry[] = [];
  const cloudSpots: Array<[number, number, number, number, boolean]> = [
    [0.0, 2.25, 0.0, 0.72, false],
    [-0.58, 2.02, 0.28, 0.54, true],
    [0.56, 2.06, -0.26, 0.52, false],
    [-0.18, 1.98, -0.52, 0.48, true],
    [0.24, 2.48, 0.24, 0.48, true],
    [-0.36, 2.42, -0.14, 0.44, false],
    [0.44, 2.28, 0.36, 0.42, true],
  ];
  for (let i = 0; i < cloudSpots.length; i++) {
    const [cx, cy, cz, r, isLightPuff] = cloudSpots[i];
    const cloud = makeScallopedLobe(r, 1, i * 1.4, 0.16);
    cloud.scale(1.18, 0.74, 1.12);
    cloud.translate(cx, cy, cz);
    if (isLightPuff) puffParts.push(cloud);
    else canopyParts.push(cloud);
  }
  return {
    trunk,
    canopy: safeMergeGeometries(canopyParts),
    blossomPuffs: safeMergeGeometries(puffParts),
  };
}

export function buildLindenSaplingGeometries(): {
  stakesAndTrunk: THREE.BufferGeometry;
  crown: THREE.BufferGeometry;
} {
  const stakeParts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.04, 0.068, 1.42, 6);
  stem.translate(0, 0.71, 0);
  stakeParts.push(stem);
  for (const sx of [-0.15, 0.15]) {
    const stake = new THREE.CylinderGeometry(0.022, 0.026, 1.05, 5);
    stake.translate(sx, 0.52, 0.02);
    stakeParts.push(stake);
  }
  const tie = new THREE.BoxGeometry(0.32, 0.035, 0.05);
  tie.translate(0, 0.88, 0.01);
  stakeParts.push(tie);

  const crownParts: THREE.BufferGeometry[] = [];
  for (const [cx, cy, cz, r, seed] of [
    [0.0, 1.62, 0.0, 0.42, 0.6],
    [-0.18, 1.5, 0.14, 0.28, 1.8],
    [0.2, 1.52, -0.1, 0.27, 2.9],
    [0.02, 1.94, 0.0, 0.28, 4.1],
  ] as const) {
    const lobe = makeScallopedLobe(r, 1, seed, 0.13);
    lobe.scale(0.92, 1.12, 0.92);
    lobe.translate(cx, cy, cz);
    crownParts.push(lobe);
  }
  return {
    stakesAndTrunk: safeMergeGeometries(stakeParts),
    crown: safeMergeGeometries(crownParts),
  };
}

export function buildBoxwoodHedgeGeometries(): {
  base: THREE.BufferGeometry;
  crown: THREE.BufferGeometry;
} {
  const baseParts: THREE.BufferGeometry[] = [];
  const lower = new THREE.BoxGeometry(0.74, 0.34, 0.52);
  lower.translate(0, 0.17, 0);
  baseParts.push(lower);
  for (const cx of [-0.26, 0.26]) {
    const shoulder = makeScallopedLobe(0.24, 1, cx * 5, 0.08);
    shoulder.scale(1.05, 0.85, 1.05);
    shoulder.translate(cx, 0.24, 0);
    baseParts.push(shoulder);
  }

  const crownParts: THREE.BufferGeometry[] = [];
  for (const [cx, cy, cz, r] of [
    [0.0, 0.42, 0.0, 0.26],
    [-0.22, 0.39, 0.02, 0.21],
    [0.22, 0.39, -0.02, 0.21],
  ] as const) {
    const top = makeScallopedLobe(r, 1, cx * 7 + 1.2, 0.09);
    top.scale(1.12, 0.78, 1.02);
    top.translate(cx, cy, cz);
    crownParts.push(top);
  }
  return {
    base: safeMergeGeometries(baseParts),
    crown: safeMergeGeometries(crownParts),
  };
}

export function buildHydrangeaBushGeometries(): {
  foliage: THREE.BufferGeometry;
  pomPoms: THREE.BufferGeometry;
} {
  const foliageParts: THREE.BufferGeometry[] = [];
  for (const [cx, cy, cz, r, seed] of [
    [0.0, 0.22, 0.0, 0.36, 0.4],
    [-0.26, 0.18, 0.14, 0.25, 1.4],
    [0.25, 0.19, -0.12, 0.24, 2.5],
    [0.04, 0.17, -0.24, 0.23, 3.3],
    [-0.06, 0.18, 0.25, 0.24, 4.4],
  ] as const) {
    const m = makeScallopedLobe(r, 1, seed, 0.15);
    m.scale(1.14, 0.76, 1.08);
    m.translate(cx, cy, cz);
    foliageParts.push(m);
  }

  const pomParts: THREE.BufferGeometry[] = [];
  const pomSpots: Array<[number, number, number, number]> = [
    [0.0, 0.48, 0.0, 0.135],
    [-0.25, 0.38, 0.16, 0.115],
    [0.24, 0.4, 0.12, 0.115],
    [-0.14, 0.42, -0.2, 0.11],
    [0.18, 0.36, -0.22, 0.105],
  ];
  for (let i = 0; i < pomSpots.length; i++) {
    const [px, py, pz, pr] = pomSpots[i];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + i * 0.7;
      const floret = new THREE.IcosahedronGeometry(pr * 0.58, 0);
      floret.translate(
        px + Math.cos(a) * pr * 0.42,
        py + (f % 2) * 0.025,
        pz + Math.sin(a) * pr * 0.42,
      );
      pomParts.push(floret);
    }
  }
  return {
    foliage: safeMergeGeometries(foliageParts),
    pomPoms: safeMergeGeometries(pomParts),
  };
}

export function buildWoodlandSpireaGeometries(): {
  foliage: THREE.BufferGeometry;
  plumes: THREE.BufferGeometry;
} {
  const foliageParts: THREE.BufferGeometry[] = [];
  const plumeParts: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2 + 0.2;
    const cane = new THREE.ConeGeometry(0.11, 0.48, 5);
    cane.scale(1.1, 1.0, 0.55);
    cane.translate(0, 0.22, 0);
    cane.rotateX(0.55);
    cane.rotateY(a);
    cane.translate(Math.sin(a) * 0.14, 0.04, Math.cos(a) * 0.14);
    foliageParts.push(cane);

    for (let p = 0; p < 3; p++) {
      const dist = 0.25 + p * 0.08;
      const py = 0.38 - p * 0.04;
      const plume = new THREE.IcosahedronGeometry(0.068 - p * 0.01, 0);
      plume.scale(1.15, 0.72, 1.15);
      plume.translate(Math.sin(a) * dist, py, Math.cos(a) * dist);
      plumeParts.push(plume);
    }
  }
  const core = makeScallopedLobe(0.24, 1, 1.9, 0.12);
  core.scale(1.08, 0.8, 1.08);
  core.translate(0, 0.22, 0);
  foliageParts.push(core);
  return {
    foliage: safeMergeGeometries(foliageParts),
    plumes: safeMergeGeometries(plumeParts),
  };
}

export function buildSunnySunflowerGeometries(): {
  stemAndLeaves: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
  petals: THREE.BufferGeometry;
} {
  const greenParts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.022, 0.032, 0.72, 5);
  stem.rotateZ(0.05);
  stem.translate(0, 0.36, 0);
  greenParts.push(stem);

  for (const [side, yOff, yaw] of [
    [-1, 0.26, 0.3],
    [1, 0.42, 2.2],
    [-1, 0.54, 4.1],
  ] as const) {
    const leaf = new THREE.ConeGeometry(0.085, 0.22, 5);
    leaf.scale(1.15, 1.0, 0.24);
    leaf.translate(0, 0.1, 0);
    leaf.rotateX(1.05);
    leaf.rotateY(yaw);
    leaf.translate(side * 0.03, yOff, 0);
    greenParts.push(leaf);
  }
  const sepal = new THREE.CylinderGeometry(0.085, 0.035, 0.045, 7);
  sepal.rotateX(0.45);
  sepal.translate(0.018, 0.71, -0.01);
  greenParts.push(sepal);

  const discGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.042, 9);
  discGeo.rotateX(Math.PI / 2 - 0.45);
  discGeo.translate(0.018, 0.72, 0.018);

  const petalParts: THREE.BufferGeometry[] = [];
  const flowerCenter = new THREE.Vector3(0.018, 0.72, 0.022);
  const headRot = new THREE.Matrix4().makeRotationX(-0.45);
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * Math.PI * 2;
    const petal = new THREE.ConeGeometry(0.036, 0.125, 4);
    petal.scale(0.9, 1.0, 0.24);
    petal.translate(0, 0.115, 0);
    petal.rotateZ(a);
    petal.applyMatrix4(headRot);
    petal.translate(flowerCenter.x, flowerCenter.y, flowerCenter.z);
    petalParts.push(petal);
  }
  return {
    stemAndLeaves: safeMergeGeometries(greenParts),
    disc: discGeo,
    petals: safeMergeGeometries(petalParts),
  };
}

export function buildCuppedTulipGeometries(): {
  leavesAndStems: THREE.BufferGeometry;
  cups: THREE.BufferGeometry;
} {
  const leafParts: THREE.BufferGeometry[] = [];
  const cupParts: THREE.BufferGeometry[] = [];
  const stalks: Array<[number, number, number, number]> = [
    [0.0, 0.0, 0.34, 0.08],
    [-0.085, 0.055, 0.28, -0.14],
    [0.082, -0.045, 0.3, 0.12],
  ];
  for (let i = 0; i < stalks.length; i++) {
    const [sx, sz, h, lean] = stalks[i];
    const stem = new THREE.CylinderGeometry(0.012, 0.016, h, 5);
    stem.translate(0, h * 0.5, 0);
    stem.rotateZ(lean);
    stem.translate(sx, 0, sz);
    leafParts.push(stem);

    for (let l = 0; l < 2; l++) {
      const la = i * 1.9 + l * Math.PI;
      const blade = new THREE.ConeGeometry(0.036, 0.2, 4);
      blade.scale(1.0, 1.0, 0.26);
      blade.translate(0, 0.095, 0);
      blade.rotateX(0.38);
      blade.rotateY(la);
      blade.translate(sx, 0.01, sz);
      leafParts.push(blade);
    }

    const topX = sx - Math.sin(lean) * h;
    const topY = Math.cos(lean) * h;
    for (let p = 0; p < 3; p++) {
      const pa = (p / 3) * Math.PI * 2 + i * 0.6;
      const petal = new THREE.SphereGeometry(0.042, 5, 4);
      petal.scale(0.82, 1.38, 0.45);
      petal.rotateX(0.22);
      petal.rotateY(pa);
      petal.translate(
        topX + Math.sin(pa) * 0.018,
        topY + 0.032,
        sz + Math.cos(pa) * 0.018,
      );
      cupParts.push(petal);
    }
  }
  return {
    leavesAndStems: safeMergeGeometries(leafParts),
    cups: safeMergeGeometries(cupParts),
  };
}

export function buildEnglishLavenderGeometries(): {
  mound: THREE.BufferGeometry;
  spikes: THREE.BufferGeometry;
} {
  const moundParts: THREE.BufferGeometry[] = [];
  for (let l = 0; l < 7; l++) {
    const a = (l / 7) * Math.PI * 2;
    const tuft = new THREE.ConeGeometry(0.05, 0.16, 4);
    tuft.scale(1.0, 1.0, 0.45);
    tuft.translate(0, 0.075, 0);
    tuft.rotateX(0.68);
    tuft.rotateY(a);
    tuft.translate(Math.sin(a) * 0.04, 0.01, Math.cos(a) * 0.04);
    moundParts.push(tuft);
  }
  const cushion = makeScallopedLobe(0.11, 0, 2.2, 0.12);
  cushion.scale(1.15, 0.72, 1.15);
  cushion.translate(0, 0.075, 0);
  moundParts.push(cushion);

  const spikeParts: THREE.BufferGeometry[] = [];
  const spikeOffsets: Array<[number, number, number, number]> = [
    [0.0, 0.0, 0.36, 0.04],
    [-0.07, 0.05, 0.32, -0.14],
    [0.075, 0.04, 0.33, 0.15],
    [-0.04, -0.075, 0.3, -0.11],
    [0.055, -0.065, 0.31, 0.12],
  ];
  for (let s = 0; s < spikeOffsets.length; s++) {
    const [ox, oz, h, lean] = spikeOffsets[s];
    const stalk = new THREE.CylinderGeometry(0.008, 0.011, h * 0.68, 4);
    stalk.translate(ox, h * 0.34, oz);
    moundParts.push(stalk);

    for (let w = 0; w < 3; w++) {
      const whorl = new THREE.SphereGeometry(0.025 - w * 0.003, 5, 4);
      whorl.scale(0.85, 1.35, 0.85);
      whorl.translate(ox + lean * w * 0.08, h * 0.65 + w * 0.048, oz);
      spikeParts.push(whorl);
    }
  }
  return {
    mound: safeMergeGeometries(moundParts),
    spikes: safeMergeGeometries(spikeParts),
  };
}

export function buildClimbingRoseGeometries(): {
  canesAndLeaves: THREE.BufferGeometry;
  rosettes: THREE.BufferGeometry;
} {
  const greenParts: THREE.BufferGeometry[] = [];
  const roseParts: THREE.BufferGeometry[] = [];

  for (let c = 0; c < 4; c++) {
    const xOff = (c - 1.5) * 0.11;
    const h = 0.56 + (c % 2) * 0.18;
    const cane = new THREE.CylinderGeometry(0.012, 0.018, h, 5);
    cane.rotateZ((c % 2 === 0 ? 1 : -1) * 0.14);
    cane.translate(xOff, h * 0.5, (c % 2) * 0.04);
    greenParts.push(cane);

    for (let f = 0; f < 3; f++) {
      const fy = 0.22 + f * 0.16;
      const leaf = new THREE.ConeGeometry(0.042, 0.11, 4);
      leaf.scale(1.1, 1.0, 0.3);
      leaf.rotateX(0.95);
      leaf.rotateY(c * 1.4 + f * 2.1);
      leaf.translate(xOff + (f % 2 === 0 ? 0.04 : -0.04), fy, 0.05);
      greenParts.push(leaf);
    }

    const ry = h * 0.85;
    const outer = new THREE.DodecahedronGeometry(0.052, 0);
    outer.scale(1.15, 0.72, 1.15);
    outer.translate(xOff, ry, 0.05);
    roseParts.push(outer);
    const inner = new THREE.SphereGeometry(0.032, 5, 4);
    inner.translate(xOff, ry + 0.024, 0.05);
    roseParts.push(inner);
  }
  return {
    canesAndLeaves: safeMergeGeometries(greenParts),
    rosettes: safeMergeGeometries(roseParts),
  };
}

export function buildSwordFernGeometry(): THREE.BufferGeometry {
  const frondParts: THREE.BufferGeometry[] = [];
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.16;
    const len = 0.36 + (i % 3) * 0.05;
    const tilt = 0.62 + (i % 2) * 0.22;
    const blade = new THREE.ConeGeometry(0.075, len, 4);
    blade.scale(1.0, 1.0, 0.2);
    blade.translate(0, len * 0.5, 0);
    blade.rotateX(tilt);
    blade.rotateY(a);
    blade.translate(Math.sin(a) * 0.025, 0.02, Math.cos(a) * 0.025);
    frondParts.push(blade);
  }
  return safeMergeGeometries(frondParts);
}

export function buildWildOatPlumeGeometries(): {
  blades: THREE.BufferGeometry;
  plumes: THREE.BufferGeometry;
} {
  const bladeParts: THREE.BufferGeometry[] = [];
  const plumeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const h = 0.42 + (i % 3) * 0.08;
    const lean = 0.18 + (i % 2) * 0.14;
    const stalk = new THREE.ConeGeometry(0.024, h, 4);
    stalk.scale(1.0, 1.0, 0.38);
    stalk.translate(0, h * 0.5, 0);
    stalk.rotateX(lean);
    stalk.rotateY(a);
    bladeParts.push(stalk);

    if (i < 4) {
      const tipX = Math.sin(a) * Math.sin(lean) * h * 0.92;
      const tipZ = Math.cos(a) * Math.sin(lean) * h * 0.92;
      const tipY = Math.cos(lean) * h * 0.92;
      const panicle = new THREE.ConeGeometry(0.032, 0.12, 5);
      panicle.scale(0.85, 1.0, 0.85);
      panicle.rotateX(lean + 0.42);
      panicle.rotateY(a);
      panicle.translate(tipX, tipY, tipZ);
      plumeParts.push(panicle);
    }
  }
  return {
    blades: safeMergeGeometries(bladeParts),
    plumes: safeMergeGeometries(plumeParts),
  };
}

export function buildCreepingThymeGeometries(): {
  mat: THREE.BufferGeometry;
  florets: THREE.BufferGeometry;
} {
  const matParts: THREE.BufferGeometry[] = [];
  const floretParts: THREE.BufferGeometry[] = [];
  for (const [cx, cz, r] of [
    [0, 0, 0.16],
    [-0.12, 0.08, 0.11],
    [0.13, -0.06, 0.11],
    [-0.04, -0.11, 0.1],
  ] as const) {
    const puff = new THREE.IcosahedronGeometry(r, 0);
    puff.scale(1.22, 0.28, 1.15);
    puff.translate(cx, 0.028, cz);
    matParts.push(puff);
  }
  for (const [fx, fz] of [
    [-0.08, 0.05],
    [0.06, 0.08],
    [0.11, -0.05],
    [-0.03, -0.09],
    [0.01, 0.0],
  ] as const) {
    const fl = new THREE.DodecahedronGeometry(0.025, 0);
    fl.scale(1.1, 0.65, 1.1);
    fl.translate(fx, 0.064, fz);
    floretParts.push(fl);
  }
  return {
    mat: safeMergeGeometries(matParts),
    florets: safeMergeGeometries(floretParts),
  };
}

export function buildCulinaryRosemaryGeometries(): {
  stemsAndNeedles: THREE.BufferGeometry;
  florets: THREE.BufferGeometry;
} {
  const greenParts: THREE.BufferGeometry[] = [];
  const floretParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2 + 0.15;
    const lean = 0.22 + (s % 2) * 0.14;
    const h = 0.34 + (s % 2) * 0.06;
    const sprig = new THREE.CylinderGeometry(0.026, 0.014, h, 5);
    sprig.translate(0, h * 0.5, 0);
    sprig.rotateX(lean);
    sprig.rotateY(a);
    greenParts.push(sprig);

    for (let n = 0; n < 4; n++) {
      const ny = 0.1 + n * 0.065;
      const needle = new THREE.ConeGeometry(0.028, 0.08, 4);
      needle.scale(1.0, 1.0, 0.35);
      needle.rotateX(0.95);
      needle.rotateY(a + n * 1.4);
      needle.translate(Math.sin(a) * lean * ny, ny, Math.cos(a) * lean * ny);
      greenParts.push(needle);
    }

    const bud = new THREE.SphereGeometry(0.019, 4, 4);
    bud.translate(
      Math.sin(a) * Math.sin(lean) * h * 0.92,
      Math.cos(lean) * h * 0.92,
      Math.cos(a) * Math.sin(lean) * h * 0.92,
    );
    floretParts.push(bud);
  }
  return {
    stemsAndNeedles: safeMergeGeometries(greenParts),
    florets: safeMergeGeometries(floretParts),
  };
}

export function buildSweetBasilGeometries(): {
  foliage: THREE.BufferGeometry;
  buds: THREE.BufferGeometry;
} {
  const foliageParts: THREE.BufferGeometry[] = [];
  const budParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i < 4 ? 0.055 : 0.1;
    const y = i < 4 ? 0.15 : 0.095;
    const leaf = new THREE.SphereGeometry(0.055, 6, 4);
    leaf.scale(1.05, 0.42, 1.28);
    leaf.rotateX(0.32);
    leaf.rotateY(a);
    leaf.translate(Math.cos(a) * r, y, Math.sin(a) * r);
    foliageParts.push(leaf);
  }
  const crown = new THREE.SphereGeometry(0.068, 6, 5);
  crown.scale(1.0, 0.72, 1.0);
  crown.translate(0, 0.165, 0);
  foliageParts.push(crown);

  for (const [bx, bz] of [
    [0.03, 0.03],
    [-0.04, -0.02],
  ] as const) {
    const tip = new THREE.ConeGeometry(0.02, 0.065, 5);
    tip.translate(bx, 0.235, bz);
    budParts.push(tip);
  }
  return {
    foliage: safeMergeGeometries(foliageParts),
    buds: safeMergeGeometries(budParts),
  };
}

export function buildGardenMintGeometries(): {
  foliage: THREE.BufferGeometry;
  buds: THREE.BufferGeometry;
} {
  const foliageParts: THREE.BufferGeometry[] = [];
  const budParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2 + 0.4;
    const stem = new THREE.CylinderGeometry(0.008, 0.011, 0.19, 4);
    stem.translate(0, 0.095, 0);
    stem.rotateX(0.38);
    stem.rotateY(a);
    foliageParts.push(stem);

    for (const pair of [-1, 1]) {
      const leaf = new THREE.IcosahedronGeometry(0.044, 0);
      leaf.scale(1.18, 0.34, 0.92);
      leaf.rotateY(a + pair * 0.8);
      leaf.translate(
        Math.sin(a) * 0.06 + pair * Math.cos(a) * 0.035,
        0.135,
        Math.cos(a) * 0.06 - pair * Math.sin(a) * 0.035,
      );
      foliageParts.push(leaf);
    }

    const bud = new THREE.SphereGeometry(0.02, 4, 4);
    bud.scale(0.9, 1.3, 0.9);
    bud.translate(Math.sin(a) * 0.085, 0.195, Math.cos(a) * 0.085);
    budParts.push(bud);
  }
  return {
    foliage: safeMergeGeometries(foliageParts),
    buds: safeMergeGeometries(budParts),
  };
}

export function buildArrowheadAquaticGeometries(): {
  leaves: THREE.BufferGeometry;
  blooms: THREE.BufferGeometry;
} {
  const leafParts: THREE.BufferGeometry[] = [];
  const bloomParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const h = 0.34 + (i % 2) * 0.1;
    const stalk = new THREE.CylinderGeometry(0.011, 0.015, h, 4);
    stalk.translate(0, h * 0.5, 0);
    stalk.rotateX(0.24);
    stalk.rotateY(a);
    leafParts.push(stalk);

    const tipX = Math.sin(a) * Math.sin(0.24) * h;
    const tipZ = Math.cos(a) * Math.sin(0.24) * h;
    const tipY = Math.cos(0.24) * h;
    const arrowBlade = new THREE.ConeGeometry(0.075, 0.17, 3);
    arrowBlade.scale(1.1, 1.0, 0.24);
    arrowBlade.rotateX(0.55);
    arrowBlade.rotateY(a);
    arrowBlade.translate(tipX, tipY + 0.04, tipZ);
    leafParts.push(arrowBlade);
  }
  // Slender floral stalk with two 3-petal white aquatic blooms
  const fStalk = new THREE.CylinderGeometry(0.008, 0.011, 0.44, 4);
  fStalk.translate(0.02, 0.22, -0.02);
  leafParts.push(fStalk);
  for (const fy of [0.36, 0.44]) {
    for (let p = 0; p < 3; p++) {
      const pa = (p / 3) * Math.PI * 2 + fy;
      const petal = new THREE.SphereGeometry(0.026, 5, 4);
      petal.scale(0.95, 0.38, 1.25);
      petal.rotateY(pa);
      petal.translate(0.02 + Math.sin(pa) * 0.022, fy, -0.02 + Math.cos(pa) * 0.022);
      bloomParts.push(petal);
    }
  }
  return {
    leaves: safeMergeGeometries(leafParts),
    blooms: safeMergeGeometries(bloomParts),
  };
}

// ============================================================================
// Crop-Specific Garden Bed Geometries (All 6 GreenhouseCropIds)
// ============================================================================

export interface CropBedStageVisualSpec {
  cropId: GreenhouseCropId;
  leafyGeo: THREE.BufferGeometry;
  bloomFoliageGeo: THREE.BufferGeometry;
  bloomPetalGeo: THREE.BufferGeometry;
  bloomCenterGeo: THREE.BufferGeometry | null;
  foliageHex: string;
  petalHex: string;
  petalEmissiveHex: string;
  centerHex: string;
}

export function buildCropStageGeometries(
  cropId: GreenhouseCropId,
): CropBedStageVisualSpec {
  // Stage 2 Leafy: upright herb clump for tall crops vs low spreading cushion for herbs
  const leafyParts: THREE.BufferGeometry[] = [];
  if (cropId === 'thyme') {
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2;
      const cushion = new THREE.IcosahedronGeometry(0.058, 0);
      cushion.scale(1.3, 0.45, 1.1);
      cushion.translate(Math.cos(ang) * 0.055, 0.035, Math.sin(ang) * 0.055);
      leafyParts.push(cushion);
    }
  } else if (cropId === 'lavender' || cropId === 'sage') {
    for (let l = 0; l < 7; l++) {
      const ang = (l / 7) * Math.PI * 2 + 0.2;
      const blade = new THREE.ConeGeometry(0.04, 0.16, 5);
      blade.scale(1.0, 1.0, 0.38);
      blade.translate(0, 0.08, 0);
      blade.rotateX(0.55);
      blade.rotateY(ang);
      blade.translate(Math.sin(ang) * 0.032, 0.01, Math.cos(ang) * 0.032);
      leafyParts.push(blade);
    }
  } else {
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2 + 0.25;
      const blade = new THREE.ConeGeometry(0.046, 0.15, 5);
      blade.scale(1.05, 1.0, 0.3);
      blade.rotateX(0.95);
      blade.rotateY(ang);
      blade.translate(Math.sin(ang) * 0.055, 0.055 + (l % 2) * 0.015, Math.cos(ang) * 0.055);
      leafyParts.push(blade);
    }
    for (let l = 0; l < 3; l++) {
      const ang = (l / 3) * Math.PI * 2 + 0.7;
      const inner = new THREE.ConeGeometry(0.032, 0.11, 5);
      inner.scale(1.0, 1.0, 0.34);
      inner.rotateX(0.5);
      inner.rotateY(ang);
      inner.translate(Math.sin(ang) * 0.025, 0.092, Math.cos(ang) * 0.025);
      leafyParts.push(inner);
    }
  }
  const leafyGeo = safeMergeGeometries(leafyParts);

  // Stage 3 Bloom: unmistakably distinct per crop species!
  const fParts: THREE.BufferGeometry[] = [];
  const pParts: THREE.BufferGeometry[] = [];
  const cParts: THREE.BufferGeometry[] = [];

  if (cropId === 'chamomile') {
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2;
      const leaf = new THREE.ConeGeometry(0.04, 0.14, 4);
      leaf.scale(1.0, 1.0, 0.3);
      leaf.rotateX(0.96);
      leaf.rotateY(ang);
      leaf.translate(Math.sin(ang) * 0.055, 0.045, Math.cos(ang) * 0.055);
      fParts.push(leaf);
    }
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2;
      const sx = Math.cos(ang) * 0.058;
      const sz = Math.sin(ang) * 0.058;
      const h = 0.17 + (b % 2) * 0.035;
      const stem = new THREE.CylinderGeometry(0.008, 0.011, h, 5);
      stem.translate(sx, 0.03 + h * 0.5, sz);
      fParts.push(stem);
      const topY = 0.03 + h;
      for (let p = 0; p < 7; p++) {
        const pa = (p / 7) * Math.PI * 2 + b * 0.4;
        const ray = new THREE.SphereGeometry(0.024, 5, 4);
        ray.scale(0.75, 0.34, 1.45);
        ray.rotateX(-0.18);
        ray.rotateY(pa);
        ray.translate(sx + Math.sin(pa) * 0.026, topY, sz + Math.cos(pa) * 0.026);
        pParts.push(ray);
      }
      const button = new THREE.SphereGeometry(0.019, 5, 4);
      button.scale(1.05, 0.72, 1.05);
      button.translate(sx, topY + 0.01, sz);
      cParts.push(button);
    }
    return {
      cropId,
      leafyGeo,
      bloomFoliageGeo: safeMergeGeometries(fParts),
      bloomPetalGeo: safeMergeGeometries(pParts),
      bloomCenterGeo: safeMergeGeometries(cParts),
      foliageHex: STORYBOOK_PALETTE.foliageSun,
      petalHex: '#F7F1E2',
      petalEmissiveHex: '#FFF6DE',
      centerHex: '#E8AC38',
    };
  }

  if (cropId === 'lavender') {
    const lav = buildEnglishLavenderGeometries();
    return {
      cropId,
      leafyGeo,
      bloomFoliageGeo: lav.mound,
      bloomPetalGeo: lav.spikes,
      bloomCenterGeo: null,
      foliageHex: '#6E8F7B',
      petalHex: '#8E72CA',
      petalEmissiveHex: '#B69EE8',
      centerHex: '#8E72CA',
    };
  }

  if (cropId === 'thyme') {
    for (const [cx, cz, r] of [
      [0, 0, 0.095],
      [-0.075, 0.05, 0.07],
      [0.08, -0.04, 0.07],
      [-0.02, -0.08, 0.065],
    ] as const) {
      const mound = new THREE.IcosahedronGeometry(r, 0);
      mound.scale(1.25, 0.55, 1.15);
      mound.translate(cx, 0.042, cz);
      fParts.push(mound);
    }
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const rad = f % 2 === 0 ? 0.085 : 0.042;
      const fl = new THREE.DodecahedronGeometry(0.018, 0);
      fl.translate(Math.cos(a) * rad, 0.082 + (f % 3) * 0.01, Math.sin(a) * rad);
      pParts.push(fl);
    }
    return {
      cropId,
      leafyGeo,
      bloomFoliageGeo: safeMergeGeometries(fParts),
      bloomPetalGeo: safeMergeGeometries(pParts),
      bloomCenterGeo: null,
      foliageHex: '#588055',
      petalHex: '#C889C0',
      petalEmissiveHex: '#DFB0DA',
      centerHex: '#C889C0',
    };
  }

  if (cropId === 'foxglove') {
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2;
      const leaf = new THREE.ConeGeometry(0.05, 0.14, 5);
      leaf.scale(1.1, 1.0, 0.3);
      leaf.rotateX(1.02);
      leaf.rotateY(ang);
      leaf.translate(Math.sin(ang) * 0.06, 0.042, Math.cos(ang) * 0.06);
      fParts.push(leaf);
    }
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2 + 0.4;
      const sx = Math.cos(a) * 0.042;
      const sz = Math.sin(a) * 0.042;
      const spireH = 0.32 + (s % 2) * 0.045;
      const stalk = new THREE.CylinderGeometry(0.01, 0.014, spireH, 5);
      stalk.translate(sx, 0.03 + spireH * 0.5, sz);
      fParts.push(stalk);
      for (let bell = 0; bell < 4; bell++) {
        const by = 0.18 + bell * 0.045;
        const bAng = a + bell * 0.85;
        const cup = new THREE.ConeGeometry(0.022, 0.042, 5);
        cup.rotateX(1.85);
        cup.rotateY(bAng);
        cup.translate(sx + Math.sin(bAng) * 0.024, by, sz + Math.cos(bAng) * 0.024);
        pParts.push(cup);
      }
    }
    return {
      cropId,
      leafyGeo,
      bloomFoliageGeo: safeMergeGeometries(fParts),
      bloomPetalGeo: safeMergeGeometries(pParts),
      bloomCenterGeo: null,
      foliageHex: STORYBOOK_PALETTE.foliageMid,
      petalHex: '#C86D8E',
      petalEmissiveHex: '#E092AE',
      centerHex: '#C86D8E',
    };
  }

  if (cropId === 'sage') {
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2;
      const oval = new THREE.SphereGeometry(0.046, 5, 4);
      oval.scale(0.82, 0.36, 1.42);
      oval.rotateX(0.45);
      oval.rotateY(ang);
      oval.translate(Math.sin(ang) * 0.055, 0.068 + (l % 2) * 0.022, Math.cos(ang) * 0.055);
      fParts.push(oval);
    }
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const sx = Math.cos(a) * 0.045;
      const sz = Math.sin(a) * 0.045;
      const stalk = new THREE.CylinderGeometry(0.009, 0.012, 0.22, 5);
      stalk.translate(sx, 0.12, sz);
      fParts.push(stalk);
      for (let w = 0; w < 3; w++) {
        const fl = new THREE.SphereGeometry(0.022, 5, 4);
        fl.scale(0.9, 1.3, 0.9);
        fl.translate(sx, 0.19 + w * 0.036, sz);
        pParts.push(fl);
      }
    }
    return {
      cropId,
      leafyGeo,
      bloomFoliageGeo: safeMergeGeometries(fParts),
      bloomPetalGeo: safeMergeGeometries(pParts),
      bloomCenterGeo: null,
      foliageHex: '#7A9E86',
      petalHex: '#7F88C2',
      petalEmissiveHex: '#A2ABE0',
      centerHex: '#7F88C2',
    };
  }

  // Default / 'marigold': ruffled double-tier golden-orange pom-poms
  for (let l = 0; l < 6; l++) {
    const ang = (l / 6) * Math.PI * 2 + 0.18;
    const leaf = new THREE.ConeGeometry(0.048, 0.15, 5);
    leaf.scale(1.05, 1.0, 0.28);
    leaf.rotateX(1.02);
    leaf.rotateY(ang);
    leaf.translate(Math.sin(ang) * 0.068, 0.055, Math.cos(ang) * 0.068);
    fParts.push(leaf);
  }
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2;
    const sx = Math.cos(ang) * 0.065;
    const sz = Math.sin(ang) * 0.065;
    const stemH = 0.15 + (b % 2) * 0.025;
    const stem = new THREE.CylinderGeometry(0.009, 0.013, stemH, 5);
    stem.rotateZ(Math.cos(ang) * 0.2);
    stem.rotateX(Math.sin(ang) * -0.2);
    stem.translate(sx, 0.04 + stemH / 2, sz);
    fParts.push(stem);

    const topX = sx + Math.cos(ang) * 0.2 * stemH * 0.5;
    const topZ = sz + Math.sin(ang) * -0.2 * stemH * 0.5;
    const topY = 0.04 + stemH;
    const calyx = new THREE.ConeGeometry(0.024, 0.032, 5);
    calyx.rotateX(Math.PI);
    calyx.translate(topX, topY - 0.01, topZ);
    fParts.push(calyx);

    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2 + b * 0.5;
      const petal = new THREE.SphereGeometry(0.025, 5, 4);
      petal.scale(1.0, 0.48, 1.28);
      petal.rotateX(-0.35);
      petal.rotateY(pa);
      petal.translate(topX + Math.sin(pa) * 0.022, topY + 0.008, topZ + Math.cos(pa) * 0.022);
      pParts.push(petal);
    }
    const crown = new THREE.DodecahedronGeometry(0.024, 0);
    crown.scale(1.0, 0.78, 1.0);
    crown.translate(topX, topY + 0.022, topZ);
    cParts.push(crown);
  }
  return {
    cropId: 'marigold',
    leafyGeo,
    bloomFoliageGeo: safeMergeGeometries(fParts),
    bloomPetalGeo: safeMergeGeometries(pParts),
    bloomCenterGeo: safeMergeGeometries(cParts),
    foliageHex: STORYBOOK_PALETTE.foliageMid,
    petalHex: '#E89A2D',
    petalEmissiveHex: '#F2C66A',
    centerHex: '#D87228',
  };
}

// ============================================================================
// Handcrafted Porch & Greenhouse Herb Prop Upgrades (replacing single spheres)
// ============================================================================

export function buildUpgradedPorchHerbDisplay(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
): THREE.Group {
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.02, {
    mapSet: 'timber-light',
  });
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04);
  const soilMat = palette.standard('#4E3A2C', 0.94, 0.0);
  const herbMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.84, 0.0, {
    mapSet: 'foliage',
  });
  const rosemaryMat = palette.standard('#4F7854', 0.84, 0.0, { mapSet: 'foliage' });
  const camPetalMat = palette.standard('#F5EFE0', 0.62, 0.02);
  const camCoreMat = palette.standard('#E8AC38', 0.56, 0.04);
  const mintBudMat = palette.standard('#BFA8DB', 0.65, 0.02);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.85, {
    envMapIntensity: 1.2,
  });

  const group = new THREE.Group();
  group.name = 'porch_herb_display';
  group.position.set(-10.8, 0, 12.1);
  addStaticContactShadow(group, shadowTex, 0.95, 0.95, 0.35, 0.015);

  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.78), cedarMat);
  trough.position.y = 0.2;
  trough.castShadow = true;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.82), cedarDarkMat);
  rim.position.y = 0.35;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.72), soilMat);
  soil.position.y = 0.34;
  group.add(trough, rim, soil);

  // Rosemary sprigs in back half of cedar trough
  const roseGeo = buildCulinaryRosemaryGeometries();
  const roseFoliage = new THREE.Mesh(roseGeo.stemsAndNeedles, rosemaryMat);
  roseFoliage.position.set(-0.04, 0.35, -0.18);
  roseFoliage.scale.setScalar(0.85);
  roseFoliage.castShadow = true;
  roseGeo.florets.dispose();
  group.add(roseFoliage);

  // Chamomile flowers in center
  const camSpec = buildCropStageGeometries('chamomile');
  camSpec.leafyGeo.dispose();
  const camFoliage = new THREE.Mesh(camSpec.bloomFoliageGeo, herbMat);
  camFoliage.position.set(0.03, 0.36, 0.02);
  camFoliage.scale.setScalar(1.05);
  const camPetals = new THREE.Mesh(camSpec.bloomPetalGeo, camPetalMat);
  camPetals.position.copy(camFoliage.position);
  camPetals.scale.copy(camFoliage.scale);
  group.add(camFoliage, camPetals);
  if (camSpec.bloomCenterGeo) {
    const camCores = new THREE.Mesh(camSpec.bloomCenterGeo, camCoreMat);
    camCores.position.copy(camFoliage.position);
    camCores.scale.copy(camFoliage.scale);
    group.add(camCores);
  }

  // Mint patch spilling over front edge
  const mintGeo = buildGardenMintGeometries();
  const mintLeaves = new THREE.Mesh(mintGeo.foliage, herbMat);
  mintLeaves.position.set(0.02, 0.36, 0.22);
  mintLeaves.scale.setScalar(0.95);
  const mintBuds = new THREE.Mesh(mintGeo.buds, mintBudMat);
  mintBuds.position.copy(mintLeaves.position);
  mintBuds.scale.copy(mintLeaves.scale);
  group.add(mintLeaves, mintBuds);

  // Small brass watering can beside trough
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.19, 8), brassMat);
  can.position.set(0.24, 0.095, 0.26);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.16, 6), brassMat);
  spout.rotation.z = -0.75;
  spout.position.set(0.34, 0.13, 0.26);
  group.add(can, spout);

  return group;
}

export function buildUpgradedGreenhousePlanters(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
): THREE.Group {
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.02, {
    mapSet: 'timber-light',
  });
  const terraMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.44, 0.04, {
    envMapIntensity: 0.85,
  });
  const soilMat = palette.standard('#4E3A2C', 0.94, 0.0);
  const thymeMat = palette.standard('#588055', 0.84, 0.0, { mapSet: 'foliage' });
  const thymeFloretMat = palette.standard('#C889C0', 0.64, 0.02);
  const lavLeafMat = palette.standard('#6E8F7B', 0.84, 0.0, { mapSet: 'foliage' });
  const lavSpikeMat = palette.standard('#8E72CA', 0.64, 0.02);

  const group = new THREE.Group();
  group.name = 'greenhouse_herb_planters';
  group.position.set(11.1, 0, 1.7);
  addStaticContactShadow(group, shadowTex, 1.0, 1.1, 0.38, 0.015);

  const benchStand = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.46, 0.92), cedarMat);
  benchStand.position.y = 0.23;
  benchStand.castShadow = true;
  group.add(benchStand);

  for (const pz of [-0.24, 0.24]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.115, 0.22, 9), terraMat);
    pot.position.set(0, 0.57, pz);
    pot.castShadow = true;
    const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.04, 9), terraMat);
    potRim.position.set(0, 0.67, pz);
    const potSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 8), soilMat);
    potSoil.position.set(0, 0.675, pz);
    group.add(pot, potRim, potSoil);
  }

  // Pot A: Sculpted Creeping Thyme cascading with pink micro-florets
  const thymeGeo = buildCreepingThymeGeometries();
  const thymeMatMesh = new THREE.Mesh(thymeGeo.mat, thymeMat);
  thymeMatMesh.position.set(0, 0.67, -0.24);
  thymeMatMesh.scale.setScalar(1.05);
  const thymeFlorets = new THREE.Mesh(thymeGeo.florets, thymeFloretMat);
  thymeFlorets.position.copy(thymeMatMesh.position);
  thymeFlorets.scale.copy(thymeMatMesh.scale);
  group.add(thymeMatMesh, thymeFlorets);

  // Pot B: Sculpted English Lavender with 5 whorled spikes
  const lavGeo = buildEnglishLavenderGeometries();
  const lavMound = new THREE.Mesh(lavGeo.mound, lavLeafMat);
  lavMound.position.set(0, 0.67, 0.24);
  lavMound.scale.setScalar(0.95);
  const lavSpikes = new THREE.Mesh(lavGeo.spikes, lavSpikeMat);
  lavSpikes.position.copy(lavMound.position);
  lavSpikes.scale.copy(lavMound.scale);
  group.add(lavMound, lavSpikes);

  return group;
}
