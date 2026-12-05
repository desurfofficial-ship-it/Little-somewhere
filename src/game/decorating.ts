/**
 * decorating.ts — Pure Cozy Home & Porch Decorating Engine.
 *
 * Implements the full Decorating Pillar from docs/MASTER-ROADMAP.md:
 * - Cottage Interior: floor rugs, bed quilts/throws, corner living furniture,
 *   table/mantel textiles, ambient lighting, north wall gallery/loom, west window curtains.
 * - Willow Step Porch: porch bench & welcome mat styling, overhead eave trim & lantern.
 *
 * Architecture & Pillar 6 contracts:
 * - Zero DOM, zero Three.js, zero React imports.
 * - Zero currency, zero timers, zero decay, zero stress. Starters are available on
 *   Day 1 (2 choices per slot) and additional artisan pieces unlock naturally from
 *   lived neighborhood moments.
 * - Zero save-schema bump (WorldState v13 preserved): all placements persist cleanly inside
 *   `world.sideFlags` (`decor_slot_<slotId>`) and derive deterministically on load.
 */

import { countExploredDiscoveries } from './exploration';
import { getGardenDef } from './gardens';
import { PERSONAL_ITEMS } from './inventory';
import { PHOTO_COUNT_KEY, readCounter } from './photography';
import { appendJournalMemoryRow, hasJournalMemory, hasJournalMemoryPrefix, countJournalMemories } from './chronicle';
import { getRelationshipTier } from './relationships';
import { countCommunityContributions } from './community';
import {
  JournalMemory,
  ResidentId,
  WorldState,
} from './types';

export type DecorCategoryId =
  | 'floor_cozy'
  | 'furniture_nooks'
  | 'walls_hearth'
  | 'exterior_porch';

export type DecorSlotId =
  | 'rug_style'
  | 'bedding_style'
  | 'reading_corner'
  | 'table_dressing'
  | 'ambient_lamp'
  | 'north_wall_art'
  | 'west_wall_curtains'
  | 'porch_seating'
  | 'porch_trim';

export type DecorZone = 'interior' | 'porch';

export interface DecorSlotDef {
  id: DecorSlotId;
  category: DecorCategoryId;
  zone: DecorZone;
  label: string;
  subtitle: string;
  defaultItemId: string;
}

export interface DecorUnlockRule {
  hint: string;
  check: (world: WorldState) => boolean;
}

export interface DecorItemDef {
  id: string;
  slotId: DecorSlotId;
  category: DecorCategoryId;
  zone: DecorZone;
  label: string;
  description: string;
  swatchHex: string;
  accentSwatchHex: string;
  isDefault?: boolean;
  unlock?: DecorUnlockRule;
}

export interface DecorSpatialBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const DECOR_FIRST_MEMORY_ID = 'mem_cottage_decor_first';

export const DECOR_CATEGORIES: ReadonlyArray<{
  id: DecorCategoryId;
  label: string;
  shortLabel: string;
}> = [
  { id: 'floor_cozy', label: 'Floor & Bedding', shortLabel: 'Floor' },
  { id: 'furniture_nooks', label: 'Nooks & Lamps', shortLabel: 'Nooks' },
  { id: 'walls_hearth', label: 'Walls & Curtains', shortLabel: 'Walls' },
  { id: 'exterior_porch', label: 'Cottage Porch', shortLabel: 'Porch' },
];

export const DECOR_SLOTS: readonly DecorSlotDef[] = [
  {
    id: 'rug_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Hearth Floor Rug',
    subtitle: 'Woven warmth across the center floorboards',
    defaultItemId: 'braided_hearth',
  },
  {
    id: 'bedding_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Quilt & Bedding',
    subtitle: 'Layered quilts and throws by the west window',
    defaultItemId: 'terracotta_patchwork',
  },
  {
    id: 'reading_corner',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Window Reading Corner',
    subtitle: 'Extra seating or book crates tucked beside the hearth',
    defaultItemId: 'empty',
  },
  {
    id: 'table_dressing',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Table Linen & Taper',
    subtitle: 'Hand-woven runners and coasters around your pitcher',
    defaultItemId: 'plain_linen',
  },
  {
    id: 'ambient_lamp',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Lamp & Evening Glow',
    subtitle: 'Soft table lamps and rafter stars for golden hour & dusk',
    defaultItemId: 'brass_almanac_lamp',
  },
  {
    id: 'north_wall_art',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'North Wall Display',
    subtitle: 'Framed memories, woven hangings, and warm brass sconces',
    defaultItemId: 'botanical_duo',
  },
  {
    id: 'west_wall_curtains',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'West Window Curtains',
    subtitle: 'Drapes and garlands framing the sunlit window sill',
    defaultItemId: 'cream_linen',
  },
  {
    id: 'porch_seating',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Porch Bench & Welcome Mat',
    subtitle: 'How your Willow Step doorstep greets neighbors passing by',
    defaultItemId: 'cedar_bench',
  },
  {
    id: 'porch_trim',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Porch Eave & Lantern',
    subtitle: 'Bunting, windchimes, or warm lights under your porch roof',
    defaultItemId: 'brass_classic',
  },
];

// --- Pure lived-progress predicates for natural unlocks (no coins, no grind) ---

function countTotalHarvests(world: WorldState): number {
  let total = Math.max(0, world.greenhouseState?.totalHarvests ?? 0);
  const gardens = world.gardens;
  if (gardens && typeof gardens === 'object') {
    for (const id of Object.keys(gardens)) {
      const def = getGardenDef(id);
      if (def && def.ownerId !== 'player' && def.ownerId !== 'community') continue;
      total += Math.max(0, gardens[id]?.totalHarvests ?? 0);
    }
  }
  return total;
}

function countCookedRecipes(world: WorldState): number {
  let count = 0;
  const sideFlags = world.sideFlags ?? {};
  // Close-the-loop fix: cookRecipeAction stamps `recipeFirstCooked_<id>` (the
  // inventory.ts helper contract); this counter previously scanned a
  // `recipe_cooked_` prefix that no writer ever produces, so every
  // cook-threshold decor unlock silently stayed locked after the day rolled.
  for (const key of Object.keys(sideFlags)) {
    if (key.startsWith('recipeFirstCooked_') && sideFlags[key] === true) {
      count += 1;
    }
  }
  const bakedToday = world.dailyActivities?.bakedCountToday ?? 0;
  return Math.max(count, bakedToday);
}

function countMetNeighbors(world: WorldState): number {
  let met = 0;
  const residents = world.residents;
  if (!residents) return 0;
  for (const id of Object.keys(residents) as ResidentId[]) {
    if (residents[id]?.met) met += 1;
  }
  return met;
}

function hasAnyFriendlyBond(world: WorldState): boolean {
  const rels = world.playerRelations;
  if (rels) {
    for (const id of Object.keys(rels) as ResidentId[]) {
      const rel = rels[id];
      if (!rel) continue;
      const tier = getRelationshipTier(rel.affinity);
      if (tier === 'friendly' || tier === 'close' || tier === 'kindred') {
        return true;
      }
    }
  }
  const residents = world.residents;
  if (residents) {
    for (const id of Object.keys(residents) as ResidentId[]) {
      if ((residents[id]?.trust ?? 0) >= 2) return true;
    }
  }
  return false;
}

function countGiftsGiven(world: WorldState): number {
  let total = world.dailyActivities?.giftedResidentsToday?.length ?? 0;
  const rels = world.playerRelations;
  if (rels) {
    let relGifts = 0;
    for (const id of Object.keys(rels) as ResidentId[]) {
      relGifts += Math.max(0, rels[id]?.giftsGiven ?? 0);
    }
    total = Math.max(total, relGifts);
  }
  return total;
}

function hasPlanterCare(world: WorldState): boolean {
  const tendedCount =
    typeof world.sideFlags?.planterTendedCount === 'number'
      ? world.sideFlags.planterTendedCount
      : 0;
  return tendedCount > 0 || Boolean(world.dailyActivities?.cottagePlanterTendedToday);
}

function countFieldFindsDiscovered(world: WorldState): number {
  const disc = new Set(world.discoveredItemIds ?? []);
  let n = 0;
  for (const item of PERSONAL_ITEMS) {
    if (item.category === 'field_find' && disc.has(item.id)) n += 1;
  }
  return n;
}

function countCapturedSubjects(world: WorldState): number {
  // Stage 2 / WS3: the captured count reads the CANONICAL photo collection
  // (registry-validated, eviction-independent). The retired Math.max conflation
  // mixed journal-row counting (evictable) with the lifetime event counter
  // (sideFlags.photoCount — captures, not identity); the two diverged under
  // journal pressure. Identity lives in world.collections; the lifetime event
  // counter remains sideFlags.photoCount (identity vs events — no conflict).
  return (world.collections?.photos ?? []).length;
}

// --- Authoritative Decorating Catalog (9 slots × 4 options = 36 items) ---

export const DECOR_CATALOG: readonly DecorItemDef[] = [
  // 1. Rug Style
  {
    id: 'braided_hearth',
    slotId: 'rug_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Braided Hearth Oval',
    description: 'Layered concentric braids of meadow sage, clay terracotta, and oat linen.',
    swatchHex: '#6F8D6A',
    accentSwatchHex: '#C86446',
    isDefault: true,
  },
  {
    id: 'meadow_loom',
    slotId: 'rug_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Cream & Sage Loom Rug',
    description: 'Hand-loomed oat cloth bordered with sage stripes and soft knotted fringe.',
    swatchHex: '#EAE0CE',
    accentSwatchHex: '#5E8062',
  },
  {
    id: 'honey_check',
    slotId: 'rug_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Honey & Clay Checkerboard',
    description: 'Warm woven rug in amber honey, clay rust, and cream squares.',
    swatchHex: '#E5A93C',
    accentSwatchHex: '#B65B43',
    unlock: {
      hint: 'Cook 1 hearth recipe or harvest 1 crop',
      check: (w) => countCookedRecipes(w) >= 1 || countTotalHarvests(w) >= 1,
    },
  },
  {
    id: 'pond_mosaic_weave',
    slotId: 'rug_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'River-Glass Loom Rug',
    description: 'Seafoam and slate-blue woven parlor rug echoing Mirror Pond ripples.',
    swatchHex: '#6E9FAF',
    accentSwatchHex: '#DCE8EC',
    unlock: {
      hint: 'Capture 1 photograph or record 3 journal memories',
      // Stage 2 / RC-2: journal-length threshold re-pointed onto the two-container count.
      check: (w) => countCapturedSubjects(w) >= 1 || countJournalMemories(w) >= 3,
    },
  },

  // 2. Bedding Style
  {
    id: 'terracotta_patchwork',
    slotId: 'bedding_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Terracotta & Sage Patchwork',
    description: 'Your familiar hand-stitched clay quilt with a sage center band.',
    swatchHex: '#C86446',
    accentSwatchHex: '#6E8E6D',
    isDefault: true,
  },
  {
    id: 'sunlit_linen',
    slotId: 'bedding_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Chamomile Linen Duvet',
    description: 'Airy cream linen duvet trimmed with golden chamomile piping.',
    swatchHex: '#F3EAD8',
    accentSwatchHex: '#E5A93C',
  },
  {
    id: 'indigo_star_quilt',
    slotId: 'bedding_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Dusk Indigo Star Quilt',
    description: 'Deep evening slate patchwork stitched with warm cream border bands.',
    swatchHex: '#4E6280',
    accentSwatchHex: '#EDE4D2',
    unlock: {
      hint: 'Meet 2 neighbors or rest into Day 2',
      check: (w) => w.day >= 2 || countMetNeighbors(w) >= 2,
    },
  },
  {
    id: 'botanical_throw',
    slotId: 'bedding_style',
    category: 'floor_cozy',
    zone: 'interior',
    label: 'Botanical Sage & Marigold Throw',
    description: 'Pressed-herb green coverlet finished with a folded marigold foot throw.',
    swatchHex: '#5E8062',
    accentSwatchHex: '#E5A93C',
    unlock: {
      hint: 'Tend your window planter or harvest a crop',
      check: (w) => hasPlanterCare(w) || countTotalHarvests(w) >= 1,
    },
  },

  // 3. Reading Corner Furniture
  {
    id: 'empty',
    slotId: 'reading_corner',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Open Sunlight Corner',
    description: 'Leave the north-west window corner clear for morning light on the floorboards.',
    swatchHex: '#A8825C',
    accentSwatchHex: '#E8DFCE',
    isDefault: true,
  },
  {
    id: 'window_tea_bench',
    slotId: 'reading_corner',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Cedar Window Bench',
    description: 'A low carved timber bench with a terracotta bolster cushion beside the window.',
    swatchHex: '#7A5438',
    accentSwatchHex: '#C86446',
  },
  {
    id: 'book_crate_nook',
    slotId: 'reading_corner',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Stacked Book Crates & Pouf',
    description: 'Orchard timber crates stacked with clothbound novels next to a soft floor pouf.',
    swatchHex: '#9C714B',
    accentSwatchHex: '#5E8062',
    unlock: {
      hint: 'Read your morning almanac or browse a book at Linden Nook',
      check: (w) => Boolean(w.cottageState?.almanacReadToday) || (w.nookState?.booksRead ?? 0) >= 1,
    },
  },
  {
    id: 'wicker_armchair',
    slotId: 'reading_corner',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Woven Wicker Reading Chair',
    description: 'Rounded woven armchair with a cream linen pad and brass floor lantern.',
    swatchHex: '#C9A86A',
    accentSwatchHex: '#F3EAD8',
    unlock: {
      hint: 'Reach Friendly ties with any neighbor or unlock 2 memories',
      // Stage 2 / RC-2: journal-length threshold re-pointed onto the two-container count.
      check: (w) => hasAnyFriendlyBond(w) || countJournalMemories(w) >= 2,
    },
  },

  // 4. Table Dressing & Taper
  {
    id: 'plain_linen',
    slotId: 'table_dressing',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Simple Cream Runner',
    description: 'The everyday unbleached linen cloth resting beneath your stoneware vase.',
    swatchHex: '#F5EEE0',
    accentSwatchHex: '#C9B89F',
    isDefault: true,
  },
  {
    id: 'embroidered_sage',
    slotId: 'table_dressing',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Sage Cloth & Brass Taper',
    description: 'Sage-dyed woven cloth paired with a turned brass candlestick at the oak table.',
    swatchHex: '#6D8A6B',
    accentSwatchHex: '#D1A54F',
  },
  {
    id: 'tea_mat_trio',
    slotId: 'table_dressing',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Honey-Straw Woven Placemats',
    description: 'Golden braided reed coasters set for two cups across the oak tabletop.',
    swatchHex: '#D8B36C',
    accentSwatchHex: '#EAE0CE',
    unlock: {
      hint: 'Steep tea or warm the cottage kettle once',
      check: (w) =>
        (w.cottageState?.kettleWarmUntilMinute ?? 0) > 0 ||
        Boolean(w.flags?.brewedChamomileTea) ||
        // Stage 2 / WS4: two-container read (tea-table rows live in the chronicle).
        hasJournalMemoryPrefix(w, 'mem_teatable_'),
    },
  },
  {
    id: 'festival_runner',
    slotId: 'table_dressing',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Terracotta Lantern Runner',
    description: 'Embroidered terracotta runner with twin brass candlesticks for evening gatherings.',
    swatchHex: '#C86446',
    accentSwatchHex: '#E5A93C',
    unlock: {
      hint: 'Restore the Plaza Gazebo Bell or capture 2 photos',
      check: (w) => Boolean(w.flags?.bellRestored) || countCapturedSubjects(w) >= 2,
    },
  },

  // 5. Ambient Lamp & Evening Glow
  {
    id: 'brass_almanac_lamp',
    slotId: 'ambient_lamp',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Brass Almanac Lamp',
    description: 'Your classic turned brass reading lamp beside the sunlit window desk.',
    swatchHex: '#D4A548',
    accentSwatchHex: '#FFE9B3',
    isDefault: true,
  },
  {
    id: 'amber_hurricane',
    slotId: 'ambient_lamp',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Amber Glass Hurricane Lamp',
    description: 'Ribbed honey-amber glass storm lantern with a deep twilight glow.',
    swatchHex: '#E59A38',
    accentSwatchHex: '#5C4434',
  },
  {
    id: 'mushroom_ceramic',
    slotId: 'ambient_lamp',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Terracotta Mushroom Lamp',
    description: 'Hand-glazed stoneware mushroom shade speckled in warm cream clay.',
    swatchHex: '#C86446',
    accentSwatchHex: '#F3EAD8',
    unlock: {
      hint: 'Tend a planter or discover a field find',
      check: (w) => hasPlanterCare(w) || countFieldFindsDiscovered(w) >= 1,
    },
  },
  {
    id: 'star_garland',
    slotId: 'ambient_lamp',
    category: 'furniture_nooks',
    zone: 'interior',
    label: 'Paper Star Rafter Garland',
    description: 'Warm folded paper stars glowing softly from the timber ceiling rafters.',
    swatchHex: '#F2C96B',
    accentSwatchHex: '#8B5E3C',
    unlock: {
      hint: 'Record 3 memories or reconcile Clara & Arthur',
      // Stage 2 / RC-2: journal-length threshold re-pointed onto the two-container count.
      check: (w) => countJournalMemories(w) >= 3 || Boolean(w.flags?.claraArthurReconciled),
    },
  },

  // 6. North Wall Art
  {
    id: 'botanical_duo',
    slotId: 'north_wall_art',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Botanical Leaf Frame',
    description: 'Pressed orchard leaf framed cleanly between the hearth and keepsake shelf.',
    swatchHex: '#F2E7CF',
    accentSwatchHex: '#5E8062',
    isDefault: true,
  },
  {
    id: 'woven_tapestry',
    slotId: 'north_wall_art',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Hand-Loomed Wall Tapestry',
    description: 'Woven terracotta, sage, and honey yarn hanging from a turned walnut dowel.',
    swatchHex: '#C86446',
    accentSwatchHex: '#E5A93C',
  },
  {
    id: 'postcards_trio',
    slotId: 'north_wall_art',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Willow Lane Postcard Trio',
    description: 'Three painted valley postcards pinned beside a little brass clock hook.',
    swatchHex: '#8BBCD1',
    accentSwatchHex: '#C86446',
    unlock: {
      hint: 'Read a mailbox letter or meet Jun the Letter Carrier',
      check: (w) =>
        (w.dailyLettersRead?.length ?? 0) >= 1 || Boolean(w.residents?.jun?.met),
    },
  },
  {
    id: 'copper_sconces',
    slotId: 'north_wall_art',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Brass Mirror & Copper Sconces',
    description: 'Rounded hall mirror flanked by warm hammered-copper candle sconces.',
    swatchHex: '#C56B45',
    accentSwatchHex: '#D8B36C',
    unlock: {
      hint: 'Share a gift with a neighbor or cook 2 treats',
      check: (w) => countGiftsGiven(w) >= 1 || countCookedRecipes(w) >= 2,
    },
  },

  // 7. West Wall Curtains
  {
    id: 'cream_linen',
    slotId: 'west_wall_curtains',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Cream Linen Drapes',
    description: 'Breezy unbleached linen curtains tied cleanly to the brass window rod.',
    swatchHex: '#F5EEE0',
    accentSwatchHex: '#C9A85C',
    isDefault: true,
  },
  {
    id: 'sage_gingham',
    slotId: 'west_wall_curtains',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Sage Garden Drapes',
    description: 'Meadow-sage drapes gathered with warm terracotta ribbon tiebacks.',
    swatchHex: '#6F8D6A',
    accentSwatchHex: '#C86446',
  },
  {
    id: 'terracotta_velvet',
    slotId: 'west_wall_curtains',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Spiced Terracotta Valance',
    description: 'Rich clay curtains crowned with a pleated timber-rail top valance.',
    swatchHex: '#C25E44',
    accentSwatchHex: '#EDE4D2',
    unlock: {
      hint: 'Cook 1 recipe or welcome Autumn/Winter',
      check: (w) =>
        countCookedRecipes(w) >= 1 || w.season === 'autumn' || w.season === 'winter',
    },
  },
  {
    id: 'fairy_ivy_drape',
    slotId: 'west_wall_curtains',
    category: 'walls_hearth',
    zone: 'interior',
    label: 'Trailing Ivy & Fairy Lights',
    description: 'Greenhouse ivy vines woven along the curtain rod with tiny amber twilight bulbs.',
    swatchHex: '#5E8062',
    accentSwatchHex: '#FFD57E',
    unlock: {
      hint: 'Harvest 2 crops or explore 1 wild hollow',
      check: (w) => countTotalHarvests(w) >= 2 || countExploredDiscoveries(w) >= 1,
    },
  },

  // 8. Exterior Porch Seating & Mat
  {
    id: 'cedar_bench',
    slotId: 'porch_seating',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Slatted Cedar Porch Bench',
    description: 'Your classic timber porch bench with folded sage wool throw and tea mug.',
    swatchHex: '#9C6D46',
    accentSwatchHex: '#6C8D6F',
    isDefault: true,
  },
  {
    id: 'sage_bistro',
    slotId: 'porch_seating',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Sage Garden Bench & Honeycomb Mat',
    description: 'Painted meadow-sage bench with quilted seat pads and a woven doorstep welcome mat.',
    swatchHex: '#5E8062',
    accentSwatchHex: '#E5A93C',
  },
  {
    id: 'herb_planter_porch',
    slotId: 'porch_seating',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Porch Herb Terrace',
    description: 'Terracotta herb pots and a copper watering can clustered on your warm porch deck.',
    swatchHex: '#C86446',
    accentSwatchHex: '#5E8062',
    unlock: {
      hint: 'Tend the cottage window box or harvest a garden crop',
      check: (w) => hasPlanterCare(w) || countTotalHarvests(w) >= 1,
    },
  },
  {
    id: 'twilight_rocker',
    slotId: 'porch_seating',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Cushioned Porch Lounge & Lantern',
    description: 'Deep cedar porch seat with cream pillows and a glowing copper deck lantern.',
    swatchHex: '#7B5439',
    accentSwatchHex: '#FFC266',
    unlock: {
      hint: 'Reach Friendly ties or record 2 journal memories',
      // Stage 2 / RC-2: journal-length threshold re-pointed onto the two-container count.
      check: (w) => hasAnyFriendlyBond(w) || countJournalMemories(w) >= 2,
    },
  },

  // 9. Exterior Porch Eave & Trim
  {
    id: 'brass_classic',
    slotId: 'porch_trim',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Classic Iron Porch Lantern',
    description: 'Wrought-iron lantern bracket casting steady brass warmth over your front steps.',
    swatchHex: '#423934',
    accentSwatchHex: '#FFE2A4',
    isDefault: true,
  },
  {
    id: 'marigold_bunting',
    slotId: 'porch_trim',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Storybook Linen Bunting',
    description: 'Festive terracotta, cream, and sage fabric pennants strung beneath the porch roof.',
    swatchHex: '#E5A93C',
    accentSwatchHex: '#C86446',
  },
  {
    id: 'copper_windchime',
    slotId: 'porch_trim',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Cedar & Brass Windchimes',
    description: 'Hand-tuned brass chime tubes beside a copper bell by the porch post.',
    swatchHex: '#D1A54F',
    accentSwatchHex: '#7A5438',
    unlock: {
      hint: 'Ring the Plaza Gazebo Bell or meet 3 neighbors',
      check: (w) => (w.bellRungCount ?? 0) >= 1 || countMetNeighbors(w) >= 3,
    },
  },
  {
    id: 'starlight_garland',
    slotId: 'porch_trim',
    category: 'exterior_porch',
    zone: 'porch',
    label: 'Warm Eave Fairy Lights',
    description: 'Strands of warm amber fairy bulbs tucked along your front porch fascia.',
    swatchHex: '#FFD57E',
    accentSwatchHex: '#6E8D6F',
    unlock: {
      hint: 'Contribute to a Community Shelf or collect 4 memories',
      // Stage 2 / RC-2: journal-length threshold re-pointed onto the two-container count.
      check: (w) => countCommunityContributions(w) >= 1 || countJournalMemories(w) >= 4,
    },
  },
];

export const DECOR_SLOT_MAP: Record<DecorSlotId, DecorSlotDef> = DECOR_SLOTS.reduce(
  (acc, slot) => {
    acc[slot.id] = slot;
    return acc;
  },
  {} as Record<DecorSlotId, DecorSlotDef>,
);

export const DECOR_ITEM_MAP: Record<string, DecorItemDef> = DECOR_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, DecorItemDef>,
);

export function getItemsForDecorSlot(slotId: DecorSlotId): readonly DecorItemDef[] {
  return DECOR_CATALOG.filter((item) => item.slotId === slotId);
}

export function getSlotsForDecorCategory(category: DecorCategoryId): readonly DecorSlotDef[] {
  return DECOR_SLOTS.filter((slot) => slot.category === category);
}

export function sideFlagKeyForDecorSlot(slotId: DecorSlotId): string {
  return `decor_slot_${slotId}`;
}

export function isDecorItemUnlocked(world: WorldState, itemId: string): boolean {
  const item = DECOR_ITEM_MAP[itemId];
  if (!item) return false;
  if (!item.unlock) return true;
  return Boolean(item.unlock.check(world));
}

/**
 * Resolve the currently active decoration item ID for a slot from `world.sideFlags`.
 * Always falls back safely to the slot's default item ID if unset or corrupted.
 */
export function getPlacedDecorId(world: Pick<WorldState, 'sideFlags'>, slotId: DecorSlotId): string {
  const slot = DECOR_SLOT_MAP[slotId];
  const raw = world.sideFlags?.[sideFlagKeyForDecorSlot(slotId)];
  if (typeof raw === 'string') {
    const item = DECOR_ITEM_MAP[raw];
    if (item && item.slotId === slotId) {
      return item.id;
    }
  }
  return slot.defaultItemId;
}

export type ActiveDecorSelections = Record<DecorSlotId, string>;

export function getActiveDecorSelections(world: Pick<WorldState, 'sideFlags'>): ActiveDecorSelections {
  return {
    rug_style: getPlacedDecorId(world, 'rug_style'),
    bedding_style: getPlacedDecorId(world, 'bedding_style'),
    reading_corner: getPlacedDecorId(world, 'reading_corner'),
    table_dressing: getPlacedDecorId(world, 'table_dressing'),
    ambient_lamp: getPlacedDecorId(world, 'ambient_lamp'),
    north_wall_art: getPlacedDecorId(world, 'north_wall_art'),
    west_wall_curtains: getPlacedDecorId(world, 'west_wall_curtains'),
    porch_seating: getPlacedDecorId(world, 'porch_seating'),
    porch_trim: getPlacedDecorId(world, 'porch_trim'),
  };
}

/**
 * Jolt Audit Phase 5 compliant runtime-mutable interior obstacle box:
 * when a physical corner piece is placed in the NW reading corner, return its tight
 * bounding box (completely clear of Hearth, Planter, Door Spawn, Seats, and Hubs).
 */
export function getActiveDecorCornerObstacle(
  world: Pick<WorldState, 'sideFlags'>,
): DecorSpatialBox | null {
  const cornerId = getPlacedDecorId(world, 'reading_corner');
  if (cornerId === 'empty') return null;
  // WP-B5: follows the trimmed 8.4 x 5.0 cottage shell — tucked into the
  // north wall between the hearth and the keepsake shelf.
  return {
    id: 'decor_reading_corner',
    minX: -2.0,
    maxX: -1.2,
    minZ: -2.5,
    maxZ: -1.78,
  };
}

export interface DecorPlacementResult {
  ok: boolean;
  alreadyActive?: boolean;
  reason?: 'unknown_item' | 'locked';
  nextWorld: WorldState;
  slot: DecorSlotDef;
  item: DecorItemDef;
  toast: string;
  unlockedMemory?: JournalMemory;
}

/**
 * Pure reducer to place/swap a cottage or porch decoration item.
 * Rides `world.sideFlags` (zero save-schema bump, zero time penalty, zero coin cost).
 */
export function placeDecorItem(
  world: WorldState,
  slotId: DecorSlotId,
  itemId: string,
): DecorPlacementResult {
  const slot = DECOR_SLOT_MAP[slotId];
  const item = DECOR_ITEM_MAP[itemId];
  if (!item || item.slotId !== slotId) {
    const fallback = DECOR_ITEM_MAP[slot.defaultItemId];
    return {
      ok: false,
      reason: 'unknown_item',
      nextWorld: world,
      slot,
      item: fallback,
      toast: 'That home piece does not fit in this spot.',
    };
  }

  if (!isDecorItemUnlocked(world, item.id)) {
    return {
      ok: false,
      reason: 'locked',
      nextWorld: world,
      slot,
      item,
      toast: item.unlock?.hint
        ? `Locked: ${item.unlock.hint}.`
        : `${item.label} is not yet unlocked.`,
    };
  }

  const currentId = getPlacedDecorId(world, slotId);
  if (currentId === item.id) {
    return {
      ok: true,
      alreadyActive: true,
      nextWorld: world,
      slot,
      item,
      toast: `${item.label} is already arranged here.`,
    };
  }

  const flagKey = sideFlagKeyForDecorSlot(slotId);
  const nextSideFlags: Record<string, boolean | number | string> = {
    ...(world.sideFlags ?? {}),
  };

  if (item.id === slot.defaultItemId) {
    delete nextSideFlags[flagKey];
  } else {
    nextSideFlags[flagKey] = item.id;
    nextSideFlags.decor_customized_once = true;
  }

  let unlockedMemory: JournalMemory | undefined;
  const customizedNonDefault = item.id !== slot.defaultItemId;
  // Stage 2 / WS4: the F-04 deviant (the codebase's only journal-memory APPEND)
  // is normalized onto the shared append helper — mem_cottage_decor_first is
  // chronicle-classified, so the row lands in the durable chronicle and the
  // ordering is append-consistent with every other producer.
  const decorAppend =
    customizedNonDefault && !hasJournalMemory(world, DECOR_FIRST_MEMORY_ID)
      ? appendJournalMemoryRow(world, (() => {
          const phase =
            world.minuteOfDay < 720
              ? 'morning'
              : world.minuteOfDay < 990
              ? 'afternoon'
              : world.minuteOfDay < 1110
              ? 'golden'
              : 'dusk';
          return {
            id: DECOR_FIRST_MEMORY_ID,
            day: world.day,
            phase,
            title: 'Made Willow Step Ours',
            summary: `Rearranged your cottage with ${item.label}—the floorboards, walls, and porch already feel warmer.`,
          };
        })())
      : { memories: world.memories, chronicle: world.chronicle, appended: false };
  if (decorAppend.appended) {
    unlockedMemory = decorAppend.chronicle[decorAppend.chronicle.length - 1];
  }

  const nextWorld: WorldState = {
    ...world,
    sideFlags: nextSideFlags,
    memories: decorAppend.memories,
    chronicle: decorAppend.chronicle,
  };

  const verb = item.id === slot.defaultItemId ? 'Returned' : 'Arranged';
  const toast =
    slot.zone === 'porch'
      ? `${verb} ${item.label} on Willow Step Porch.`
      : `${verb} ${item.label} inside your cottage.`;

  return {
    ok: true,
    nextWorld,
    slot,
    item,
    toast,
    unlockedMemory,
  };
}

export interface DecorSummary {
  customizedSlots: number;
  totalSlots: number;
  unlockedItems: number;
  totalItems: number;
  interiorCustomized: number;
  porchCustomized: number;
  harmonyLabel: string;
}

export function getDecorSummary(world: WorldState): DecorSummary {
  let customizedSlots = 0;
  let interiorCustomized = 0;
  let porchCustomized = 0;
  for (const slot of DECOR_SLOTS) {
    const activeId = getPlacedDecorId(world, slot.id);
    if (activeId !== slot.defaultItemId) {
      customizedSlots += 1;
      if (slot.zone === 'porch') porchCustomized += 1;
      else interiorCustomized += 1;
    }
  }

  let unlockedItems = 0;
  for (const item of DECOR_CATALOG) {
    if (isDecorItemUnlocked(world, item.id)) {
      unlockedItems += 1;
    }
  }

  const harmonyLabel =
    customizedSlots >= 7
      ? 'True Storybook Home'
      : customizedSlots >= 4
      ? 'Warmly Lived-In'
      : customizedSlots >= 1
      ? 'Touched by Hand'
      : 'Quietly Waiting';

  return {
    customizedSlots,
    totalSlots: DECOR_SLOTS.length,
    unlockedItems,
    totalItems: DECOR_CATALOG.length,
    interiorCustomized,
    porchCustomized,
    harmonyLabel,
  };
}
