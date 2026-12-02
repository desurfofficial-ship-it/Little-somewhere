/**
 * Resident Daily Needs — intelligent request generation with resource
 * feasibility awareness and content variety.
 *
 * IMPROVEMENTS (this campaign):
 * 1. RESOURCE GROUP CONFLICT AVOIDANCE: Items that share a limited daily
 *    source are grouped. The generator tracks consumed supply per group and
 *    avoids selecting a second need from a scarce group when supply is
 *    exhausted. If a resident's primary need conflicts, their alternative
 *    need is tried. If no feasible need exists, the resident is skipped
 *    rather than generating an impossible request.
 *
 * 2. REASON VARIETY: Each (resident, item) pair has 2-3 curated reason
 *    variants. The generator picks one deterministically from (simSeed, day),
 *    preventing the same resident from saying the identical reason every time
 *    they need the same item.
 *
 * 3. SUPPLY-AWARE SELECTION: The generator knows the daily supply of each
 *    resource group and never generates more demand than supply can support.
 *
 * ZERO SCHEMA BUMP: Needs are DERIVED. Fulfillment tracked via sideFlags.
 * NO PUNISHMENT: Unmet needs expire silently. Pillar 6 preserved.
 */
import type { WorldState, ResidentId, PersonalItemId } from './types';

/** A single resident's need for a specific item on a specific day. */
export interface ResidentNeed {
  residentId: ResidentId;
  itemId: PersonalItemId;
  count: number;
  reason: string;
  fulfilled: boolean;
}

/**
 * Resource groups — items that share a limited daily acquisition source.
 * The generator tracks how many needs have been assigned per group and
 * refuses to exceed the daily supply, preventing impossible combinations.
 */
const RESOURCE_GROUPS: Record<string, { items: PersonalItemId[]; dailySupply: number }> = {
  // Window box OR sill planter — shared cottagePlanterTendedToday flag = 1/day
  chamomile: { items: ['chamomile_blossom'], dailySupply: 1 },
  // Pond driftwood rotating pool — 1/day TOTAL across all 4 varieties
  pond: { items: ['smooth_river_glass', 'pressed_fern', 'heron_feather', 'cedar_shaving_rose'], dailySupply: 1 },
  // Orchard harvest — 2 crabapples + 1 honey per day, but both from same source
  orchard_fruit: { items: ['crabapple'], dailySupply: 2 },
  orchard_honey: { items: ['wild_honey'], dailySupply: 1 },
  // Greenhouse planters + window box even days — 1-2/day
  lavender: { items: ['lavender_sprig'], dailySupply: 2 },
  // Marigold bank — 1/day
  posy: { items: ['meadow_posy'], dailySupply: 1 },
};

/** Map each item to its resource group for quick lookup. */
const ITEM_TO_GROUP: Record<string, string> = {};
for (const [group, def] of Object.entries(RESOURCE_GROUPS)) {
  for (const item of def.items) {
    ITEM_TO_GROUP[item] = group;
  }
}

/**
 * The need pool — each resident has 2-3 possible needs with curated reason
 * variants. The generator picks one need per resident, avoiding resource
 * conflicts. Reasons rotate deterministically.
 */
const NEED_POOL: Array<{
  residentId: ResidentId;
  needs: Array<{ itemId: PersonalItemId; reasons: string[] }>;
}> = [
  {
    residentId: 'clara',
    needs: [
      {
        itemId: 'chamomile_blossom',
        reasons: [
          'tomorrow morning\'s chamomile tea loaves',
          'a calming glaze for the afternoon pastry',
          'the evening bread proofing',
        ],
      },
      {
        itemId: 'lavender_sprig',
        reasons: [
          'infusing the shortbread glaze',
          'a lavender sugar rim for the tart trays',
          'the morning oven scent',
        ],
      },
      {
        itemId: 'crabapple',
        reasons: [
          'a test batch of crabapple galettes',
          'the preserve jars for market season',
          'a tart filling experiment',
        ],
      },
    ],
  },
  {
    residentId: 'mina',
    needs: [
      {
        itemId: 'chamomile_blossom',
        reasons: [
          'drying for next season\'s seed sachets',
          'the greenhouse companion planting study',
        ],
      },
      {
        itemId: 'lavender_sprig',
        reasons: [
          'the pollinator bed companion planting',
          'a cutting for the propagation bench',
        ],
      },
    ],
  },
  {
    residentId: 'sora',
    needs: [
      {
        itemId: 'chamomile_blossom',
        reasons: [
          'the evening tea service',
          'a restorative blend for the dusk patrons',
        ],
      },
      {
        itemId: 'lavender_sprig',
        reasons: [
          'a calming tisane blend',
          'the evening table garnish',
        ],
      },
    ],
  },
  {
    residentId: 'arthur',
    needs: [
      {
        itemId: 'smooth_river_glass',
        reasons: [
          'the pocket watch lens replacement',
          'a magnifier for the escapement inspection',
        ],
      },
      {
        itemId: 'cedar_shaving_rose',
        reasons: [
          'polishing the escapement housing',
          'the bench surface conditioning',
        ],
      },
    ],
  },
  {
    residentId: 'toby',
    needs: [
      {
        itemId: 'pressed_fern',
        reasons: [
          'the pond field journal',
          'a botanical plate for the herbarium',
        ],
      },
      {
        itemId: 'heron_feather',
        reasons: [
          'the heron observation log',
          'a quill for the pond map annotations',
        ],
      },
    ],
  },
  {
    residentId: 'barnaby',
    needs: [
      {
        itemId: 'cedar_shaving_rose',
        reasons: [
          'the bench repair',
          'finishing the shelf joinery',
          'the tool handle restoration',
        ],
      },
      {
        itemId: 'wild_honey',
        reasons: [
          'the woodshop tea break',
          'a natural finish for the cedar pieces',
        ],
      },
    ],
  },
  {
    residentId: 'nora',
    needs: [
      {
        itemId: 'chamomile_blossom',
        reasons: [
          'a bookmark pressing project',
          'the reading nook potpourri',
        ],
      },
      {
        itemId: 'pressed_fern',
        reasons: [
          'the seasonal reading display',
          'a botanical illustration reference',
        ],
      },
    ],
  },
  {
    residentId: 'pip',
    needs: [
      {
        itemId: 'wild_honey',
        reasons: [
          'a snack for the zine folding session',
          'sweetening the ink mixture',
        ],
      },
      {
        itemId: 'meadow_posy',
        reasons: [
          'the zine cover illustration',
          'a color study for the next issue',
        ],
      },
    ],
  },
  {
    residentId: 'jun',
    needs: [
      {
        itemId: 'lavender_sprig',
        reasons: [
          'the evening lantern scent',
          'a calming bundle for the dusk lanterns',
        ],
      },
      {
        itemId: 'crabapple',
        reasons: [
          'the lantern festival preparations',
          'a fruit offering for the evening ceremony',
        ],
      },
    ],
  },
  {
    residentId: 'rowan',
    needs: [
      {
        itemId: 'crabapple',
        reasons: [
          'the orchard tasting table',
          'a varietal comparison for the orchard log',
        ],
      },
      {
        itemId: 'wild_honey',
        reasons: [
          'the bee skep maintenance',
          'the orchard hive winter prep',
        ],
      },
    ],
  },
];

/**
 * Deterministic hash for need selection. Same (simSeed, day) → same needs.
 */
function needHash(simSeed: number, day: number, salt: string): number {
  let h = simSeed ^ (day * 0x9e3779b9) ^ salt.length;
  for (let i = 0; i < salt.length; i++) {
    h ^= salt.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return Math.abs(h);
}

/**
 * Derive today's resident needs with resource-feasibility awareness.
 *
 * Algorithm:
 * 1. Deterministically shuffle the NEED_POOL.
 * 2. Select 3-4 residents.
 * 3. For each resident, try their needs in deterministic order.
 * 4. Check if the need's resource group has remaining daily supply.
 * 5. If yes: assign the need, consume supply from the group.
 * 6. If no: try the resident's next need. If none work, skip the resident.
 * 7. Pick a reason variant deterministically from (simSeed, day, residentId, itemId).
 * 8. Check sideFlags for fulfillment status.
 *
 * This guarantees no generated request set exceeds the world's daily supply.
 * Skipping a resident is preferable to generating an impossible request.
 */
export function deriveResidentNeeds(world: WorldState): ResidentNeed[] {
  const sf = world.sideFlags ?? {};
  const results: ResidentNeed[] = [];

  // Track consumed supply per resource group
  const consumedSupply: Record<string, number> = {};
  for (const group of Object.keys(RESOURCE_GROUPS)) {
    consumedSupply[group] = 0;
  }

  // Deterministic shuffle of the NEED_POOL
  const poolShuffled = [...NEED_POOL];
  for (let i = poolShuffled.length - 1; i > 0; i--) {
    const j = needHash(world.simSeed, world.day, `shuffle_${i}`) % (i + 1);
    [poolShuffled[i], poolShuffled[j]] = [poolShuffled[j], poolShuffled[i]];
  }

  // Target 3-4 residents, but may get fewer if conflicts cause skips
  const targetCount = 3 + (needHash(world.simSeed, world.day, 'needCount') % 2);

  for (const entry of poolShuffled) {
    if (results.length >= targetCount) break;

    // Try each need in deterministic order until one fits
    const needOrder = needHash(world.simSeed, world.day, `${entry.residentId}_order`) % entry.needs.length;
    let assigned = false;

    for (let attempt = 0; attempt < entry.needs.length; attempt++) {
      const needIdx = (needOrder + attempt) % entry.needs.length;
      const need = entry.needs[needIdx];
      const group = ITEM_TO_GROUP[need.itemId];

      // Check if this resource group has remaining supply
      if (group && consumedSupply[group] >= RESOURCE_GROUPS[group].dailySupply) {
        continue; // Try next need
      }

      // Pick a reason variant deterministically
      const reasonIdx = needHash(world.simSeed, world.day, `${entry.residentId}_${need.itemId}_reason`) % need.reasons.length;
      const flagKey = `needDone_${entry.residentId}_${world.day}`;

      results.push({
        residentId: entry.residentId,
        itemId: need.itemId,
        count: 1,
        reason: need.reasons[reasonIdx],
        fulfilled: Boolean(sf[flagKey]),
      });

      // Consume supply from the resource group
      if (group) {
        consumedSupply[group]++;
      }
      assigned = true;
      break;
    }
    // If no need fit (all resource groups exhausted), skip this resident silently
  }

  return results;
}

/**
 * Check if a specific (residentId, itemId) gift matches an active, unfulfilled need.
 */
export function findMatchingNeed(
  world: WorldState,
  residentId: ResidentId,
  itemId: PersonalItemId,
): ResidentNeed | null {
  const needs = deriveResidentNeeds(world);
  return needs.find(
    (n) => n.residentId === residentId && n.itemId === itemId && !n.fulfilled,
  ) ?? null;
}

/**
 * Mark a need as fulfilled. Sets the sideFlag.
 */
export function needFulfillmentKey(residentId: ResidentId, day: number): string {
  return `needDone_${residentId}_${day}`;
}

/**
 * Get a human-readable description of a resident's need for the dialogue topic.
 */
export function getResidentNeedText(
  world: WorldState,
  residentId: ResidentId,
): { itemId: PersonalItemId; reason: string } | null {
  const needs = deriveResidentNeeds(world);
  const need = needs.find((n) => n.residentId === residentId && !n.fulfilled);
  if (!need) return null;
  return { itemId: need.itemId, reason: need.reason };
}
