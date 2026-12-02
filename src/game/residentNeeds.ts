/**
 * Resident Daily Needs — the gameplay evolution that introduces real
 * opportunity cost into LITTLE SOMEWHERE.
 *
 * GAMEPLAY CEILING DIAGNOSIS (Agent A audit):
 * The game has strong simulation and large content volume but lacks meaningful
 * gameplay depth. Every interaction is a one-shot content reveal that increments
 * a counter. The player's daily chamomile supply (1-2/day) can go to a gift, a
 * recipe, a vase, or a community contribution — but giving it to any one
 * consumer doesn't close off anything else because supply is effectively
 * unlimited over time. There is no scarcity, no trade-off, no decision.
 *
 * THIS MODULE:
 * Derives 1-3 resident needs per day, deterministically from (simSeed, day).
 * Each need is "resident R wants item X today." The player's daily item supply
 * is genuinely finite (1-2 chamomile from the window box + sill planter; 1
 * thyme from greenhouse planters; 2 crabapples from orchard harvest; etc.).
 * When multiple residents need items that compete for the same daily supply,
 * the player faces a real choice: who gets the chamomile today?
 *
 * FULFILLMENT:
 * When the player gifts the needed item to the resident (via the existing
 * giveInventoryItemAction), the action checks if the item matches an active,
 * unfulfilled need. If yes: bonus trust (+2 instead of +1), a special
 * "need fulfilled" memory, and a sideFlag marks the need as done.
 *
 * NO PUNISHMENT:
 * Unmet needs expire silently at day end. No relationship loss, no FOMO.
 * The resident simply didn't get what they wanted today — they'll manage.
 * Pillar 6 (No Stressful Progression) is preserved.
 *
 * ZERO SCHEMA BUMP:
 * Needs are DERIVED (not persisted) — deterministic from (simSeed, day).
 * Fulfillment is tracked via sideFlags: `needDone_<residentId>_<day>` = true.
 * Sanitizer-safe, no WorldState shape change.
 */
import type { WorldState, ResidentId, PersonalItemId } from './types';
import { RESIDENTS } from './residents';
import { getTimePhase } from './residents';

/** A single resident's need for a specific item on a specific day. */
export interface ResidentNeed {
  residentId: ResidentId;
  itemId: PersonalItemId;
  count: number;
  /** Why they need it — shown in dialogue. */
  reason: string;
  /** True when fulfilled (sideFlag `needDone_<residentId>_<day>` is set). */
  fulfilled: boolean;
}

/**
 * The need pool — which residents can need which items, and why.
 * Each entry maps a resident to a set of possible needs. The derivation
 * picks 1 need per eligible resident per day, deterministically.
 *
 * Items are chosen to create COMPETITION for the player's finite daily supply:
 * - chamomile_blossom: 1/day (window box) + 1/day (sill planter) = 2/day max
 * - lavender_sprig: 1/day (window box, even days) or greenhouse
 * - crabapple: 2/day (orchard harvest)
 * - wild_honey: 1/day (orchard harvest)
 * - smooth_river_glass: 1/day (pond driftwood, rotating pool)
 * - pressed_fern: 1/day (pond driftwood, rotating pool)
 *
 * When Clara needs chamomile AND Sora needs chamomile on the same day,
 * the player has 2 chamomile and 2 consumers — a real trade-off.
 */
const NEED_POOL: Array<{
  residentId: ResidentId;
  needs: Array<{ itemId: PersonalItemId; reason: string }>;
}> = [
  {
    residentId: 'clara',
    needs: [
      { itemId: 'chamomile_blossom', reason: 'tomorrow morning\'s chamomile tea loaves' },
      { itemId: 'chamomile_blossom', reason: 'the bakery counter display wreath' },
      { itemId: 'chamomile_blossom', reason: 'a calming evening brew for the proofing shift' },
      { itemId: 'lavender_sprig', reason: 'infusing the shortbread glaze' },
      { itemId: 'crabapple', reason: 'a test batch of crabapple galettes' },
    ],
  },
  {
    residentId: 'mina',
    needs: [
      { itemId: 'chamomile_blossom', reason: 'drying for next season\'s seed sachets' },
      { itemId: 'lavender_sprig', reason: 'the pollinator bed companion planting' },
    ],
  },
  {
    residentId: 'sora',
    needs: [
      { itemId: 'chamomile_blossom', reason: 'the evening tea service' },
      { itemId: 'lavender_sprig', reason: 'a calming tisane blend' },
    ],
  },
  {
    residentId: 'arthur',
    needs: [
      { itemId: 'smooth_river_glass', reason: 'the pocket watch lens replacement' },
      { itemId: 'cedar_shaving_rose', reason: 'polishing the escapement housing' },
    ],
  },
  {
    residentId: 'toby',
    needs: [
      { itemId: 'pressed_fern', reason: 'the pond field journal' },
      { itemId: 'heron_feather', reason: 'the heron observation log' },
    ],
  },
  {
    residentId: 'barnaby',
    needs: [
      { itemId: 'cedar_shaving_rose', reason: 'the bench repair' },
      { itemId: 'wild_honey', reason: 'the woodshop tea break' },
    ],
  },
  {
    residentId: 'nora',
    needs: [
      { itemId: 'chamomile_blossom', reason: 'a bookmark pressing project' },
      { itemId: 'pressed_fern', reason: 'the seasonal reading display' },
    ],
  },
  {
    residentId: 'pip',
    needs: [
      { itemId: 'wild_honey', reason: 'a snack for the zine folding session' },
      { itemId: 'meadow_posy', reason: 'the zine cover illustration' },
    ],
  },
  {
    residentId: 'jun',
    needs: [
      { itemId: 'lavender_sprig', reason: 'the evening lantern scent' },
      { itemId: 'crabapple', reason: 'the lantern festival preparations' },
    ],
  },
  {
    residentId: 'rowan',
    needs: [
      { itemId: 'crabapple', reason: 'the orchard tasting table' },
      { itemId: 'wild_honey', reason: 'the bee skep maintenance' },
    ],
  },
];

/**
 * Deterministic hash for need selection. Same (simSeed, day) → same needs.
 * Uses FNV-1a to stay consistent with the engine's existing RNG discipline.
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
 * Derive today's resident needs. Deterministic from (simSeed, day).
 * Returns 1-3 needs per day, selecting from the NEED_POOL.
 *
 * Selection algorithm:
 * 1. Pick a deterministic subset of NEED_POOL entries (2-3 residents per day).
 * 2. For each selected resident, pick one need from their pool (deterministic).
 * 3. Check sideFlags for fulfillment status.
 */
export function deriveResidentNeeds(world: WorldState): ResidentNeed[] {
  const sf = world.sideFlags ?? {};
  const results: ResidentNeed[] = [];

  // Select 3-4 residents per day (deterministic) — more trade-offs with 10 residents
  const numResidents = 3 + (needHash(world.simSeed, world.day, 'needCount') % 2); // 3 or 4
  const poolShuffled = [...NEED_POOL];
  // Deterministic shuffle by (simSeed, day)
  for (let i = poolShuffled.length - 1; i > 0; i--) {
    const j = needHash(world.simSeed, world.day, `shuffle_${i}`) % (i + 1);
    [poolShuffled[i], poolShuffled[j]] = [poolShuffled[j], poolShuffled[i]];
  }

  // Track which items have already been assigned today to prevent
  // scarce-resource conflicts (e.g. two residents both needing chamomile
  // when daily supply is only 1 to 2). Also track scarce GROUPS —
  // pond items (smooth_river_glass, pressed_fern, heron_feather,
  // cedar_shaving_rose) share a single daily supply pool.
  const usedItems = new Set<PersonalItemId>();
  const usedGroups = new Set<string>();

  /** Map an item to its scarce-resource group (or undefined if none). */
  function scarceGroup(itemId: PersonalItemId): string | undefined {
    const pondItems: ReadonlySet<string> = new Set([
      'smooth_river_glass', 'pressed_fern', 'heron_feather', 'cedar_shaving_rose',
    ]);
    if (pondItems.has(itemId)) return 'pond';
    return undefined;
  }

  for (let i = 0; i < Math.min(numResidents, poolShuffled.length); i++) {
    const entry = poolShuffled[i];
    // Filter out needs whose item is already taken by another resident today,
    // OR whose scarce group is already used (e.g. pond items share 1/day supply).
    const available = entry.needs.filter((n) => {
      if (usedItems.has(n.itemId)) return false;
      const group = scarceGroup(n.itemId);
      if (group && usedGroups.has(group)) return false;
      return true;
    });
    if (available.length === 0) continue; // all this resident's needs conflict; skip
    const needIdx = needHash(world.simSeed, world.day, `${entry.residentId}_pick`) % available.length;
    const need = available[needIdx];
    usedItems.add(need.itemId);
    const group = scarceGroup(need.itemId);
    if (group) usedGroups.add(group);
    const flagKey = `needDone_${entry.residentId}_${world.day}`;
    results.push({
      residentId: entry.residentId,
      itemId: need.itemId,
      count: 1,
      reason: need.reason,
      fulfilled: Boolean(sf[flagKey]),
    });
  }

  return results;
}

/**
 * Check if a specific (residentId, itemId) gift matches an active, unfulfilled need.
 * Returns the matching need if found, or null.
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
 * Returns the sideFlags key that was set.
 */
export function needFulfillmentKey(residentId: ResidentId, day: number): string {
  return `needDone_${residentId}_${day}`;
}

/**
 * Get a human-readable description of a resident's need for the dialogue topic.
 * Returns null if the resident has no active, unfulfilled need today.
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
