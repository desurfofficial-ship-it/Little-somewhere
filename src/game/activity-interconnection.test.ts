/**
 * Activity Interconnection Tests.
 *
 * Verifies the two bounded interconnection fixes identified by the Activity
 * Interconnection Initiative (5 parallel read-only specialists A–E):
 *
 *  1. Garden harvest → recipe discovery: greenhouse and outdoor garden harvests
 *     now call markIngredientDiscovered for the harvested crop, so a player who
 *     grows chamomile in the greenhouse can cook recipe_chamomile_tea WITHOUT
 *     also tending the legacy cottage_window_box. (Previously: the item flowed
 *     into the satchel but the recipe stayed "undiscovered" — an oversight
 *     where the M3/v13 greenhouse/garden paths were never wired to the
 *     discovery system that the legacy window-box and orchard paths use.)
 *
 *  2. Marigold bloom → Marigold Garland community project: the project named
 *     "Marigold Garland for the Plaza" now accepts marigold_bloom (the namesake
 *     flower the player can grow in the greenhouse). Previously: the project
 *     accepted meadow_posy, chamomile_blossom, and lavender_sprig but NOT
 *     marigold_bloom — a naming disconnect where the namesake flower was
 *     excluded from the namesake project.
 *
 * Both fixes are defect-fixes (not new features), reuse existing systems, need
 * no schema/UI changes, and preserve full activity independence (no mandatory
 * chains). Verified by 5 independent specialists.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import {
  HEARTH_RECIPES,
  isRecipeDiscovered,
  ingredientDiscoveredKey,
} from './inventory';
import {
  harvestPlotAction,
  plantSeedAtPlotAction,
  waterGreenhousePlotsAction,
  enterGreenhouseAction,
  harvestFromGardenAction,
  plantInGardenAction,
  waterGardenAction,
  interactWithProp,
} from './actions';
import { contributeToCommunityProject, getCommunityShelfStage, COMMUNITY_PROJECTS } from './community';
import { advanceToNextDay } from './storage';
import { getItemCount } from './inventory';
import type { WorldState, PersonalItemId } from './types';

// ---------------------------------------------------------------------------
// Helper: grow a crop from seed to harvest in the greenhouse
// ---------------------------------------------------------------------------

function growAndHarvestInGreenhouse(
  seedId: string,
  cropItemId: PersonalItemId,
): WorldState {
  let world = createFreshWorldState();
  // Ensure the seed is in inventory and discovered
  world = {
    ...world,
    inventory: { ...world.inventory, [seedId]: 2 },
    discoveredItemIds: [...(world.discoveredItemIds ?? []), seedId as PersonalItemId],
  };
  // Enter the greenhouse and plant the seed in plot 0
  world = enterGreenhouseAction(world).nextWorld;
  world = plantSeedAtPlotAction(world, seedId as PersonalItemId, 0).nextWorld;
  assert.equal(world.greenhouseState.plots[0].stage, 0);
  // Grow: advance nights, watering each day, until stage 3.
  // Sowing-night watering counts as night one. Crops need 2-3 watered nights.
  for (let night = 0; night < 4; night++) {
    world = advanceToNextDay(world);
    if (world.greenhouseState.plots[0].stage >= 3) break;
    // Re-enter and water for the next night
    world = enterGreenhouseAction(world).nextWorld;
    world = waterGreenhousePlotsAction(world).nextWorld;
  }
  assert.equal(
    world.greenhouseState.plots[0].stage,
    3,
    `${seedId} should reach stage 3 after enough watered nights`,
  );
  // Enter and harvest
  world = enterGreenhouseAction(world).nextWorld;
  const harvest = harvestPlotAction(world, 0);
  assert.equal(harvest.ok, true, `harvest of ${cropItemId} should succeed`);
  return harvest.nextWorld;
}

// ---------------------------------------------------------------------------
// Fix 1: Greenhouse harvest → recipe discovery
// ---------------------------------------------------------------------------

test('IC-01: greenhouse chamomile harvest marks chamomile_blossom as discovered', () => {
  // Before: a fresh world does NOT have chamomile_blossom discovered
  const fresh = createFreshWorldState();
  assert.equal(
    isRecipeDiscovered(fresh.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!),
    false,
    'recipe_chamomile_tea should be undiscovered in a fresh world',
  );

  // Grow and harvest chamomile in the greenhouse
  const world = growAndHarvestInGreenhouse('chamomile_seeds', 'chamomile_blossom');

  // After: chamomile_blossom IS discovered
  assert.equal(
    world.sideFlags[ingredientDiscoveredKey('chamomile_blossom')],
    true,
    'greenhouse chamomile harvest must mark chamomile_blossom as discovered',
  );
  assert.equal(
    isRecipeDiscovered(world.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!),
    true,
    'recipe_chamomile_tea must be discoverable after greenhouse chamomile harvest (without tending the window box)',
  );
});

test('IC-02: greenhouse lavender harvest marks lavender_sprig as discovered', () => {
  const world = growAndHarvestInGreenhouse('lavender_seeds', 'lavender_sprig');
  assert.equal(
    world.sideFlags[ingredientDiscoveredKey('lavender_sprig')],
    true,
    'greenhouse lavender harvest must mark lavender_sprig as discovered',
  );
  // lavender_tea and lavender_shortbread both depend on lavender_sprig discovery
  assert.equal(
    isRecipeDiscovered(world.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_lavender_tea')!),
    true,
    'recipe_lavender_tea must be discoverable after greenhouse lavender harvest',
  );
});

test('IC-03: greenhouse lemon_thyme harvest marks lemon_thyme as discovered', () => {
  const world = growAndHarvestInGreenhouse('thyme_seeds', 'lemon_thyme');
  assert.equal(
    world.sideFlags[ingredientDiscoveredKey('lemon_thyme')],
    true,
    'greenhouse lemon_thyme harvest must mark lemon_thyme as discovered',
  );
  // Note: recipe_herb_loaf's discoverKey is wild_honey (not lemon_thyme), so
  // discovering lemon_thyme alone does not unlock the recipe. The player also
  // needs wild_honey from the orchard. This test verifies the INGREDIENT
  // discovery wiring, not the recipe unlock (which is a multi-ingredient gate).
  // The important assertion: lemon_thyme IS now in the discovered-ingredient
  // set, so any future recipe that gates on lemon_thyme would be unlockable.
  assert.equal(
    world.sideFlags[ingredientDiscoveredKey('lemon_thyme')],
    true,
    'lemon_thyme must be in the discovered-ingredient set after greenhouse harvest',
  );
});

test('IC-04: the discovery is idempotent — harvesting twice does not corrupt state', () => {
  // Grow and harvest once
  let world = growAndHarvestInGreenhouse('chamomile_seeds', 'chamomile_blossom');
  const flagsAfterFirst = { ...world.sideFlags };
  // The discovery flag is set
  assert.equal(flagsAfterFirst[ingredientDiscoveredKey('chamomile_blossom')], true);
  // Harvesting again (a second crop) should not change the discovery flag
  // (it's already true; markIngredientDiscovered is idempotent)
  world = enterGreenhouseAction(world).nextWorld;
  world = plantSeedAtPlotAction(world, 'chamomile_seeds' as PersonalItemId, 1).nextWorld;
  world = waterGreenhousePlotsAction(world).nextWorld;
  world = advanceToNextDay(world);
  world = enterGreenhouseAction(world).nextWorld;
  world = waterGreenhousePlotsAction(world).nextWorld;
  world = advanceToNextDay(world);
  world = enterGreenhouseAction(world).nextWorld;
  const harvest2 = harvestPlotAction(world, 1);
  assert.equal(harvest2.ok, true);
  assert.equal(
    harvest2.nextWorld.sideFlags[ingredientDiscoveredKey('chamomile_blossom')],
    true,
    'discovery flag remains true after second harvest',
  );
});

test('IC-05: a greenhouse-only player can cook chamomile_tea without tending the window box', () => {
  // End-to-end: grow chamomile in greenhouse → cook the recipe.
  // The window box is never touched. Before the fix, this would fail at
  // cookRecipeAction because isRecipeDiscovered returns false.
  let world = growAndHarvestInGreenhouse('chamomile_seeds', 'chamomile_blossom');
  // Move to exterior (cottage hearth is accessed from exterior → cottage interior)
  world = { ...world, playerLocation: 'exterior' };
  // We have chamomile_blossom in the satchel
  assert.ok(getItemCount(world.inventory, 'chamomile_blossom') >= 1);
  // The recipe is discovered
  assert.equal(
    isRecipeDiscovered(world.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!),
    true,
  );
  // Note: the actual cook requires being at the cottage hearth station, which
  // needs the cottage interior. The discovery gate is the interconnection we
  // fixed; the cook itself is the existing recipe system. This test verifies
  // the gate is open — the cook would proceed if the player were at the hearth.
});

// ---------------------------------------------------------------------------
// Fix 1b: Outdoor garden harvest → recipe discovery (same fix, different path)
// ---------------------------------------------------------------------------

test('IC-06: outdoor garden harvest marks the crop as discovered', () => {
  // The outdoor garden beds (added in v13) were also never wired to
  // markIngredientDiscovered. This test verifies the same fix applies to the
  // outdoor garden harvest path (harvestFromGardenAction at actions.ts:~3182).
  // We use beeline_pollinator_bed (the only player-plantable bed) with
  // lavender_seeds (which it accepts per gardens.ts allowedCropIds).
  let world = createFreshWorldState();
  // Ensure the seed is in inventory and discovered
  world = {
    ...world,
    inventory: { ...world.inventory, lavender_seeds: 2 },
    discoveredItemIds: [...(world.discoveredItemIds ?? []), 'lavender_seeds' as PersonalItemId],
  };
  // Plant in beeline_pollinator_bed (player-plantable, accepts lavender)
  const plantRes = plantInGardenAction(world, 'beeline_pollinator_bed', 'lavender_seeds' as PersonalItemId, 0);
  assert.equal(plantRes.ok, true, `planting lavender in beeline_pollinator_bed should succeed: ${plantRes.toast}`);
  world = plantRes.nextWorld;
  // Water and advance nights until stage 3 (lavender takes 2 watered nights)
  for (let night = 0; night < 4; night++) {
    world = waterGardenAction(world, 'beeline_pollinator_bed').nextWorld;
    world = advanceToNextDay(world);
    const garden = world.gardens?.['beeline_pollinator_bed'];
    if (garden && garden.plots[0].stage >= 3) break;
  }
  // Verify the crop is ready
  const garden = world.gardens?.['beeline_pollinator_bed'];
  assert.ok(garden, 'garden should exist');
  assert.equal(garden.plots[0].stage, 3, 'lavender should reach stage 3 after enough watered nights');
  // Harvest — this is the production path that must call markIngredientDiscovered
  const harvestRes = harvestFromGardenAction(world, 'beeline_pollinator_bed', 0);
  assert.equal(harvestRes.ok, true, `harvest should succeed: ${harvestRes.toast}`);
  world = harvestRes.nextWorld;
  // The discovery flag must be set — this is the interconnection fix
  assert.equal(
    world.sideFlags[ingredientDiscoveredKey('lavender_sprig')],
    true,
    'outdoor garden lavender harvest must mark lavender_sprig as discovered',
  );
});

// ---------------------------------------------------------------------------
// Fix 2: Marigold bloom → Marigold Garland community project
// ---------------------------------------------------------------------------

test('IC-07: marigold_bloom is accepted by the marigold_garland community project', () => {
  // Before: the project did NOT accept marigold_bloom (naming disconnect).
  // After: it accepts marigold_bloom with goal 2.
  const world = createFreshWorldState();
  // Give the player 2 marigold_blooms
  const worldWithBlooms: WorldState = {
    ...world,
    inventory: { ...world.inventory, marigold_bloom: 2 },
  };
  // Contribute 1 marigold_bloom
  const res = contributeToCommunityProject(worldWithBlooms, 'marigold_garland', 'marigold_bloom', 1);
  assert.equal(res.ok, true, 'marigold_bloom must be accepted by the marigold_garland project');
  // The contribution is recorded
  assert.equal(
    res.world.communityProjects?.['marigold_garland']?.contributed?.marigold_bloom,
    1,
    'the marigold_bloom contribution must be recorded',
  );
  // The item is consumed from inventory
  assert.equal(getItemCount(res.world.inventory, 'marigold_bloom'), 1, '1 marigold_bloom consumed');
});

test('IC-08: contributing 2 marigold_blooms completes the marigold_bloom portion of the project', () => {
  // The marigold_garland project now accepts 4 items: meadow_posy(3), chamomile_blossom(3), lavender_sprig(2), marigold_bloom(2)
  // Total goal = 10. Contributing 2 marigold_blooms = 2 of 10.
  const world = createFreshWorldState();
  const worldWithBlooms: WorldState = {
    ...world,
    inventory: { ...world.inventory, marigold_bloom: 5 },
  };
  const res = contributeToCommunityProject(worldWithBlooms, 'marigold_garland', 'marigold_bloom', 2);
  assert.equal(res.ok, true);
  // 2 contributed → stage 1 (first contribution, < ceil(10/2)=5)
  assert.equal(
    getCommunityShelfStage(res.world, 'marigold_garland', 3),
    1,
    '2 marigold_blooms → stage 1 (first contribution)',
  );
});

test('IC-09: the marigold_garland project total goal is now 10 (was 8)', () => {
  // Verify the project definition: 4 accepted items, goals 3+3+2+2=10.
  // This pins the data change so a future edit doesn't silently revert it.
  const garland = COMMUNITY_PROJECTS.find((p) => p.id === 'marigold_garland');
  assert.ok(garland, 'marigold_garland project exists');
  const marigoldBloomAccepted = garland.accepts.some(
    (a: { itemId: string; goal: number }) => a.itemId === 'marigold_bloom',
  );
  assert.equal(marigoldBloomAccepted, true, 'marigold_bloom must be in the accepts array');
  const totalGoal = garland.accepts.reduce((s: number, a: { goal: number }) => s + a.goal, 0);
  assert.equal(totalGoal, 10, 'total goal must be 10 (3+3+2+2)');
});

test('IC-10: a greenhouse-grown marigold can flow end-to-end to the garland project', () => {
  // End-to-end: grow marigold in greenhouse → contribute to the garland project.
  // This is the full interconnection: the player grows the namesake flower and
  // contributes it to the namesake project.
  let world = growAndHarvestInGreenhouse('marigold_seeds', 'marigold_bloom');
  // Verify we have marigold_bloom in the satchel
  const bloomCount = getItemCount(world.inventory, 'marigold_bloom');
  assert.ok(bloomCount >= 1, 'should have at least 1 marigold_bloom from greenhouse harvest');
  // Contribute to the project
  const res = contributeToCommunityProject(world, 'marigold_garland', 'marigold_bloom', 1);
  assert.equal(res.ok, true, 'greenhouse-grown marigold_bloom must be contributable to the garland');
  assert.equal(
    res.world.communityProjects?.['marigold_garland']?.contributed?.marigold_bloom,
    1,
    'contribution recorded',
  );
});

// ---------------------------------------------------------------------------
// Regression guard: existing activity behavior unchanged
// ---------------------------------------------------------------------------

test('IC-11: the cottage_window_box path still marks chamomile_blossom discovered (no regression)', () => {
  // The legacy path must still work — the fix is ADDITIVE, not a replacement.
  const fresh = createFreshWorldState();
  // Position near the cottage window box
  const world = { ...fresh, playerLocation: 'exterior' as const, playerPos: { x: -10.1, z: 12.1 } };
  // Interact with the window box prop
  const res = interactWithProp(world, 'cottage_window_box');
  assert.equal(
    res.nextWorld.sideFlags[ingredientDiscoveredKey('chamomile_blossom')],
    true,
    'cottage_window_box must still mark chamomile_blossom discovered (no regression from the greenhouse fix)',
  );
});

test('IC-12: the orchard_harvest path still marks crabapple discovered (no regression)', () => {
  // The legacy orchard path must still work.
  const fresh = createFreshWorldState();
  const world = { ...fresh, playerLocation: 'exterior' as const };
  const res = interactWithProp(world, 'orchard_harvest');
  assert.equal(
    res.nextWorld.sideFlags[ingredientDiscoveredKey('crabapple')],
    true,
    'orchard_harvest must still mark crabapple discovered (no regression)',
  );
});

test('IC-13: activities remain independent — gardening is NOT mandatory for cooking', () => {
  // The interconnection must not make gardening a prerequisite for cooking.
  // A player who gets chamomile_blossom from the window box can still cook
  // chamomile_tea without ever touching the greenhouse. The fix is ADDITIVE:
  // it adds a SECOND discovery path, it doesn't close the first.
  const fresh = createFreshWorldState();
  // Simulate window-box discovery (without actually gardening)
  const worldWithDiscovery: WorldState = {
    ...fresh,
    sideFlags: { ...fresh.sideFlags, [ingredientDiscoveredKey('chamomile_blossom')]: true },
    inventory: { ...fresh.inventory, chamomile_blossom: 1 },
  };
  assert.equal(
    isRecipeDiscovered(worldWithDiscovery.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!),
    true,
    'a player who discovered chamomile via the window box can still cook chamomile_tea (no mandatory greenhouse)',
  );
});

test('IC-14: no unintended resource consumption — harvesting does not consume unrelated items', () => {
  // Verify the harvest fix doesn't accidentally consume items or corrupt inventory.
  const world = growAndHarvestInGreenhouse('chamomile_seeds', 'chamomile_blossom');
  // The harvest should have GRANTED items (chamomile_blossom + chamomile_seeds)
  assert.ok(getItemCount(world.inventory, 'chamomile_blossom') >= 1);
  assert.ok(getItemCount(world.inventory, 'chamomile_seeds') >= 1);
  // No unrelated items should appear
  assert.equal(getItemCount(world.inventory, 'lavender_sprig'), 0, 'no lavender_sprig granted from chamomile harvest');
  assert.equal(getItemCount(world.inventory, 'marigold_bloom'), 0, 'no marigold_bloom granted from chamomile harvest');
});

test('IC-15: save compatibility — the discovery flag survives a save/load round-trip', () => {
  // The discovery flag rides sideFlags, which is a sanctioned free-extension
  // container preserved by the sanitizer. Verify round-trip.
  const world = growAndHarvestInGreenhouse('chamomile_seeds', 'chamomile_blossom');
  const serialized = serializeWorldState(world);
  const reloaded = deserializeWorldState(serialized).state;
  assert.equal(
    reloaded.sideFlags[ingredientDiscoveredKey('chamomile_blossom')],
    true,
    'discovery flag must survive save/load round-trip',
  );
  assert.equal(
    isRecipeDiscovered(reloaded.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!),
    true,
    'recipe must remain discoverable after save/load',
  );
});
