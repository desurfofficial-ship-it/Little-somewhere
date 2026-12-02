/**
 * Forensic bug fix regression tests — LS-BUG-001 through LS-BUG-004.
 *
 * Each test verifies the specific defect identified in the forensic audit
 * and confirms the fix prevents regression.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { evaluateDialogueCondition } from './dialogueEngine';
import { DIALOGUE_TOPICS } from './dialogue';
import { giveInventoryItemAction, attendFestivalAction } from './actions';
import { buildResidentDialogue } from './narrative';
import { contributeToCommunityProject, COMMUNITY_SHELF_PROJECTS } from './community';
import { markIngredientDiscovered, isRecipeDiscovered, HEARTH_RECIPES } from './inventory';
import { deriveResidentNeeds, findMatchingNeed, needFulfillmentKey } from './residentNeeds';
import { applyItemGrants, consumeItemFromInventory, getItemCount } from './inventory';
import { advanceStorylineInPlace } from './storylines';
import { getTodayFestival } from './seasonalRotation';
import type { WorldState, PersonalItemId, ResidentId } from './types';

// ── LS-BUG-001: Barnaby invitation gate uses flagsTrue not sideFlagsTrue ────

test('LS-BUG-001: Barnaby offer topic fires after borrowing ladder (flagsTrue gate)', () => {
  const world = createFreshWorldState();
  // Set the StoryFlag (not sideFlag) as the narrative does
  world.flags = { ...world.flags, heardBellMystery: true, borrowedBarnabyLadder: true };
  // Meet Barnaby
  world.residents.barnaby.met = true;
  // Elevate relationship to eligible tier
  world.playerRelations = {
    ...world.playerRelations,
    barnaby: {
      ...world.playerRelations.barnaby,
      affinity: 50,
      reliability: 30,
    },
  };

  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'inv_barnaby_offer_quiet_repair');
  assert.ok(topic, 'topic is registered');
  const eligible = evaluateDialogueCondition(topic!.condition!, 'barnaby', world, 'morning', topic!.id);
  assert.equal(eligible, true, 'Barnaby offer topic fires after borrowing ladder');
});

test('LS-BUG-001: Barnaby offer topic does NOT fire before borrowing ladder', () => {
  const world = createFreshWorldState();
  world.flags = { ...world.flags, heardBellMystery: true };
  world.residents.barnaby.met = true;
  world.playerRelations = {
    ...world.playerRelations,
    barnaby: { ...world.playerRelations.barnaby, affinity: 50, reliability: 30 },
  };

  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'inv_barnaby_offer_quiet_repair');
  const eligible = evaluateDialogueCondition(topic!.condition!, 'barnaby', world, 'morning', topic!.id);
  assert.equal(eligible, false, 'Barnaby offer does not fire before borrowing ladder');
});

// ── LS-BUG-002: Need fulfillment bonus applies regardless of prior small-talk ──

test('LS-BUG-002: need fulfillment bonus applies +10 affinity even after small-talk', () => {
  const world = createFreshWorldState();
  // Set up a world where a resident needs an item
  const needs = deriveResidentNeeds(world);
  assert.ok(needs.length > 0, 'needs exist');
  const need = needs[0];
  const residentId = need.residentId;
  const itemId = need.itemId;

  // Meet the resident and give them small-talk affinity first
  world.residents[residentId].met = true;
  world.playerRelations = {
    ...world.playerRelations,
    [residentId]: {
      ...world.playerRelations[residentId],
      affinity: 20,
      dailyAffinityGained: 10, // Simulate prior small-talk
      lastTalkDay: world.day,
    },
  };

  // Grant the needed item to inventory
  const invRes = applyItemGrants(world.inventory, world.discoveredItemIds, [{ itemId, amount: 1 }]);
  world.inventory = invRes.inventory;
  world.discoveredItemIds = invRes.discoveredItemIds;

  // Verify the need matches
  const match = findMatchingNeed(world, residentId, itemId);
  assert.ok(match, 'need matches');

  // Build a dialogue session and gift the item
  const session = buildResidentDialogue(residentId, world, 'afternoon');
  const giftRes = giveInventoryItemAction(world, residentId, itemId, session);

  assert.equal(giftRes.ok, true, 'gift succeeds');

  // Verify bonus affinity was applied (should be +10 on top of gift affinity)
  const finalAffinity = giftRes.nextWorld.playerRelations[residentId].affinity;
  assert.ok(
    finalAffinity > 30, // 20 base + gift affinity + 10 bonus
    `bonus affinity applied (final: ${finalAffinity}, expected > 30)`,
  );

  // Verify giftsGiven is NOT double-incremented
  assert.equal(
    giftRes.nextWorld.playerRelations[residentId].giftsGiven,
    1,
    'giftsGiven is 1 (bonus does not increment it)',
  );
});

// ── LS-BUG-003: Harvest marks ingredient discovered ──────────────────────────

test('LS-BUG-003: markIngredientDiscovered unlocks sage recipes', () => {
  const world = createFreshWorldState();
  const sf = markIngredientDiscovered({ ...(world.sideFlags ?? {}) }, 'sage_sprig');
  world.sideFlags = sf;

  const recipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_sage_honey_tea')!;
  assert.ok(isRecipeDiscovered(world.sideFlags, recipe), 'sage_honey_tea discovered');
});

test('LS-BUG-003: markIngredientDiscovered unlocks marigold recipes', () => {
  const world = createFreshWorldState();
  const sf = markIngredientDiscovered({ ...(world.sideFlags ?? {}) }, 'marigold_bloom');
  world.sideFlags = sf;

  const recipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_marigold_infusion')!;
  assert.ok(isRecipeDiscovered(world.sideFlags, recipe), 'marigold_infusion discovered');
});

test('LS-BUG-003: markIngredientDiscovered unlocks foxglove recipes', () => {
  const world = createFreshWorldState();
  const sf = markIngredientDiscovered({ ...(world.sideFlags ?? {}) }, 'foxglove_bloom');
  world.sideFlags = sf;

  const recipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_foxglove_salad')!;
  assert.ok(isRecipeDiscovered(world.sideFlags, recipe), 'foxglove_salad discovered');
});

test('LS-BUG-003: undiscovered ingredients leave recipes locked', () => {
  const world = createFreshWorldState();
  const sageRecipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_sage_honey_tea')!;
  const marigoldRecipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_marigold_infusion')!;
  const foxgloveRecipe = HEARTH_RECIPES.find((r) => r.id === 'recipe_foxglove_salad')!;
  assert.equal(isRecipeDiscovered(world.sideFlags, sageRecipe), false, 'sage recipe locked');
  assert.equal(isRecipeDiscovered(world.sideFlags, marigoldRecipe), false, 'marigold recipe locked');
  assert.equal(isRecipeDiscovered(world.sideFlags, foxgloveRecipe), false, 'foxglove recipe locked');
});

// ── LS-BUG-004: Community completion preserves sideFlags ─────────────────────

test('LS-BUG-004: completing a community project preserves communityLastDay', () => {
  const world = createFreshWorldState();
  // Stage marigold_garland one contribution short
  const project = COMMUNITY_SHELF_PROJECTS[0]; // marigold_garland
  assert.equal(project.id, 'marigold_garland');

  // Pre-fill all accepted items to completion except the one we'll contribute
  // meadow_posy: goal 3 → pre-fill 2, contribute 1 to complete
  // chamomile_blossom: goal 3 → pre-fill 3 (already complete)
  // lavender_sprig: goal 2 → pre-fill 2 (already complete)
  world.communityProjects = {
    marigold_garland: {
      contributed: { meadow_posy: 2, chamomile_blossom: 3, lavender_sprig: 2 },
      completedDay: 0,
    },
  } as any;
  // Grant the item to contribute
  world.inventory = applyItemGrants(world.inventory, world.discoveredItemIds, [{ itemId: 'meadow_posy', amount: 1 }]).inventory;

  // Set prior contribution count
  world.sideFlags = { ...(world.sideFlags ?? {}), communityPlayerContributionCount: 5 };

  // Contribute the completing item
  const res = contributeToCommunityProject(world, 'marigold_garland', 'meadow_posy' as PersonalItemId, 1);

  // Verify communityLastDay is preserved (was wiped before the fix)
  assert.equal(
    res.world.sideFlags?.communityLastDay,
    world.day,
    'communityLastDay preserved on completion',
  );

  // Verify communityPlayerContributionCount was incremented (was reset before the fix)
  assert.equal(
    res.world.sideFlags?.communityPlayerContributionCount,
    6,
    'communityPlayerContributionCount incremented on completion (was reset before fix)',
  );

  // Verify the worldFlag was set
  assert.equal(
    res.world.sideFlags?.communityGarlandComplete,
    true,
    'completion worldFlag set',
  );
});

// ── LS-BUG-005: Festival trust bump visible in player relations ──────────────

test('LS-BUG-005: festival attendance bumps playerRelations affinity (visible in UI)', () => {
  const world = createFreshWorldState();
  // Meet Clara so she's eligible for the festival bump
  world.residents.clara.met = true;
  world.playerRelations = {
    ...world.playerRelations,
    clara: {
      ...world.playerRelations.clara,
      affinity: 20,
    },
  };

  // Find a festival day — festivals are on day 1 of each season (day 1, 11, 21, 31)
  let festDay = 1;
  for (let d = 1; d <= 40; d++) {
    const fest = getTodayFestival(d);
    if (fest) { festDay = d; break; }
  }
  world.day = festDay;

  const res = attendFestivalAction(world);
  assert.equal(res.ok, true, 'festival attendance succeeds');

  // Verify affinity was bumped (was only bumping trust, not affinity)
  const claraAffinity = res.nextWorld.playerRelations?.clara?.affinity;
  assert.ok(
    claraAffinity > 20,
    `Clara's affinity increased after festival (was 20, now ${claraAffinity})`,
  );
});

// ============================================================================
// Stage 1 — Multi-Year Festival Integrity: the affinity bump must recur
// every year the tradition returns, and must never fabricate state.
// ============================================================================

test('LS-BUG-005b: festival affinity bump applies again at the next year festival and respects the cap', () => {
  let world = createFreshWorldState();
  world.residents.clara.met = true;
  world.playerRelations = { ...world.playerRelations, clara: { ...world.playerRelations.clara, affinity: 20 } };

  world.day = 1;
  const y1 = attendFestivalAction(world);
  assert.equal(y1.ok, true, 'Year 1 attendance succeeds');
  const afterY1 = y1.nextWorld.playerRelations.clara.affinity;
  assert.ok(afterY1 > 20, `Year 1 bumped affinity (20 -> ${afterY1})`);

  // Year 2 opener: the returning festival warms relations again.
  world = y1.nextWorld;
  world.day = 41;
  const y2 = attendFestivalAction(world);
  assert.equal(y2.ok, true, 'Year 2 attendance succeeds');
  const afterY2 = y2.nextWorld.playerRelations.clara.affinity;
  assert.ok(afterY2 > afterY1, `Year 2 bumped affinity again (${afterY1} -> ${afterY2})`);

  // Cap: affinity never exceeds 100 even with many festival years.
  world = y2.nextWorld;
  world.playerRelations = { ...world.playerRelations, clara: { ...world.playerRelations.clara, affinity: 97 } };
  world.day = 81;
  const y3 = attendFestivalAction(world);
  assert.equal(y3.ok, true, 'Year 3 attendance succeeds');
  assert.equal(y3.nextWorld.playerRelations.clara.affinity, 100, 'affinity capped at 100');
});

test('LS-BUG-005c: festival affinity bump skips residents without a playerRelations entry', () => {
  const world = createFreshWorldState();
  world.residents.clara.met = true;
  // Hand-built state missing clara's entry (cannot occur via normal play,
  // which always creates every resident's relations entry).
  const relations = { ...world.playerRelations };
  delete (relations as Record<string, unknown>).clara;
  world.playerRelations = relations as typeof world.playerRelations;
  world.day = 1;

  const res = attendFestivalAction(world);
  assert.equal(res.ok, true, 'attendance succeeds without fabricating a relations entry');
  assert.equal(res.nextWorld.playerRelations.clara, undefined, 'no fabricated clara entry');
  assert.ok(res.nextWorld.residents.clara.trust > world.residents.clara.trust, 'trust bump still applies to met residents');
});
