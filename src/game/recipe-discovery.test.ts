/**
 * Recipe Discovery System — adversarial battery.
 *
 *   RD-01  undiscovered recipe is refused by cookRecipeAction
 *   RD-02  discovered recipe can be cooked
 *   RD-03  first cook writes a recipe-specific journal memory
 *   RD-04  second cook does NOT duplicate the first-cook memory
 *   RD-05  hearthCookedCount bumps on every cook
 *   RD-06  kitchen everyday practice includes hearth cooking count
 *   RD-07  cottage_window_box marks chamomile_blossom discovered
 *   RD-08  orchard_harvest marks crabapple + wild_honey discovered
 *   RD-09  lavender_shortbread requires BOTH lavender + crabapple discovered
 *   RD-10  sideFlags persistence — discovery survives save/load round-trip
 *   RD-11  input purity — cookRecipeAction does not mutate input world
 *   RD-12  UI filtering — isRecipeDiscovered returns correct booleans
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { journalMemoryUnion } from './chronicle';
import {
  HEARTH_RECIPES,
  isRecipeDiscovered,
  isRecipeFirstCooked,
  markIngredientDiscovered,
  ingredientDiscoveredKey,
  recipeFirstCookedKey,
} from './inventory';
import { cookRecipeAction, interactWithProp } from './actions';
import { harvestFromGardenAction, harvestPlotAction } from './actions';
import { createInitialGreenhousePlot, createInitialGreenhouseState } from './greenhouse';
import { GARDENS } from './gardens';
import { deriveEverydayPracticeProfile } from './everyday';
import type { WorldState, PersonalItemId, GreenhouseCropId, GreenhousePlotState } from './types';

function stageExterior(overrides: Partial<WorldState> = {}): WorldState {
  const world = createFreshWorldState();
  world.playerPos = { x: -10.1, z: 12.1 }; // near cottage window box
  world.playerLocation = 'exterior';
  return Object.assign(world, overrides);
}

const CHAMOMILE_TEA = HEARTH_RECIPES.find((r) => r.id === 'recipe_chamomile_tea')!;
const HERB_LOAF = HEARTH_RECIPES.find((r) => r.id === 'recipe_herb_loaf')!;
const LAVENDER_SHORTBREAD = HEARTH_RECIPES.find((r) => r.id === 'recipe_lavender_shortbread')!;

test('RD-01: undiscovered recipe is refused by cookRecipeAction', () => {
  const world = stageExterior({ inventory: { chamomile_blossom: 1 } });
  // No sideFlags → recipe not discovered.
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  assert.equal(res.ok, false, 'undiscovered recipe refused');
  assert.equal(res.nextWorld, world, 'refusal returns input world unchanged');
  assert.ok(res.toast.includes('discover'), 'toast hints at discovery');
});

test('RD-02: discovered recipe can be cooked', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: { [ingredientDiscoveredKey('chamomile_blossom')]: true },
  });
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  assert.equal(res.ok, true, 'discovered recipe cookable');
  assert.notEqual(res.nextWorld, world, 'cook advances the world');
});

test('RD-03: first cook writes a recipe-specific journal memory', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: { [ingredientDiscoveredKey('chamomile_blossom')]: true },
  });
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  const mem = journalMemoryUnion(res.nextWorld).find((m) => m.id === `mem_recipe_first_${CHAMOMILE_TEA.id}`);
  assert.ok(mem, 'first-cook memory written');
  assert.equal(mem!.title, CHAMOMILE_TEA.firstCookTitle);
  assert.ok(res.memoryUnlockedTitle, 'memoryUnlockedTitle set on first cook');
});

test('RD-04: second cook does NOT duplicate the first-cook memory', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 2 },
    sideFlags: {
      [ingredientDiscoveredKey('chamomile_blossom')]: true,
      [recipeFirstCookedKey(CHAMOMILE_TEA.id)]: true,
    },
    memories: [
      { id: `mem_recipe_first_${CHAMOMILE_TEA.id}`, day: 1, phase: 'morning', title: CHAMOMILE_TEA.firstCookTitle!, summary: CHAMOMILE_TEA.firstCookSummary! },
      { id: 'mem_cottage_hearth', day: 1, phase: 'morning', title: 'First Hearth Bake at Willow Step', summary: 'x' },
    ],
  });
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  const memCount = journalMemoryUnion(res.nextWorld).filter((m) => m.id === `mem_recipe_first_${CHAMOMILE_TEA.id}`).length;
  assert.equal(memCount, 1, 'no duplicate first-cook memory');
  assert.equal(res.memoryUnlockedTitle, undefined, 'no title on repeat cook');
});

test('RD-05: hearthCookedCount bumps on every cook', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: { [ingredientDiscoveredKey('chamomile_blossom')]: true },
  });
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  assert.equal(res.nextWorld.sideFlags.hearthCookedCount, 1, 'hearthCookedCount = 1 after first cook');
});

test('RD-06: kitchen everyday practice includes hearth cooking count', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: { [ingredientDiscoveredKey('chamomile_blossom')]: true },
  });
  const before = deriveEverydayPracticeProfile(world);
  const kitchenBefore = before.practices.find((p) => p.id === 'kitchen')!;
  const res = cookRecipeAction(world, CHAMOMILE_TEA.id);
  const after = deriveEverydayPracticeProfile(res.nextWorld);
  const kitchenAfter = after.practices.find((p) => p.id === 'kitchen')!;
  assert.ok(kitchenAfter.count > kitchenBefore.count, 'kitchen count increased after hearth cooking');
});

test('RD-07: cottage_window_box marks chamomile_blossom discovered', () => {
  const world = stageExterior();
  const res = interactWithProp(world, 'cottage_window_box');
  assert.ok(
    isIngredientDiscovered(res.nextWorld.sideFlags, 'chamomile_blossom'),
    'chamomile_blossom marked discovered after tending window box',
  );
  // Recipe should now be discovered.
  assert.ok(
    isRecipeDiscovered(res.nextWorld.sideFlags, CHAMOMILE_TEA),
    'chamomile tea recipe discovered after tending window box',
  );
});

function isIngredientDiscovered(
  sideFlags: Record<string, boolean | number | string> | undefined,
  itemId: PersonalItemId,
): boolean {
  return Boolean(sideFlags?.[ingredientDiscoveredKey(itemId)]);
}

test('RD-08: orchard_harvest marks crabapple + wild_honey discovered', () => {
  const world = stageExterior();
  world.playerPos = { x: -4.2, z: -19.2 }; // near orchard
  const res = interactWithProp(world, 'orchard_harvest');
  assert.ok(
    isIngredientDiscovered(res.nextWorld.sideFlags, 'crabapple'),
    'crabapple marked discovered after orchard harvest',
  );
  assert.ok(
    isIngredientDiscovered(res.nextWorld.sideFlags, 'wild_honey'),
    'wild_honey marked discovered after orchard harvest',
  );
  // herb_loaf requires wild_honey → should be discovered.
  assert.ok(
    isRecipeDiscovered(res.nextWorld.sideFlags, HERB_LOAF),
    'herb loaf recipe discovered after orchard harvest',
  );
});

test('RD-09: lavender_shortbread requires BOTH lavender + crabapple discovered', () => {
  const world = stageExterior({
    inventory: { lavender_sprig: 1, crabapple: 1 },
  });
  // Only lavender discovered → shortbread NOT discovered.
  let sf = markIngredientDiscovered({}, 'lavender_sprig');
  assert.equal(
    isRecipeDiscovered(sf, LAVENDER_SHORTBREAD),
    false,
    'shortbread not discovered with only lavender',
  );
  // Both discovered → shortbread discovered.
  sf = markIngredientDiscovered(sf, 'crabapple');
  assert.equal(
    isRecipeDiscovered(sf, LAVENDER_SHORTBREAD),
    true,
    'shortbread discovered with both lavender + crabapple',
  );
});

test('RD-10: sideFlags persistence — discovery survives save/load round-trip', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: {
      [ingredientDiscoveredKey('chamomile_blossom')]: true,
      [recipeFirstCookedKey(CHAMOMILE_TEA.id)]: true,
      hearthCookedCount: 3,
    },
  });
  const json = serializeWorldState(world);
  const loaded = deserializeWorldState(json).state;
  assert.ok(
    isIngredientDiscovered(loaded.sideFlags, 'chamomile_blossom'),
    'ingredient discovery survives round-trip',
  );
  assert.ok(
    isRecipeFirstCooked(loaded.sideFlags, CHAMOMILE_TEA.id),
    'recipe first-cooked flag survives round-trip',
  );
  assert.equal(loaded.sideFlags.hearthCookedCount, 3, 'hearthCookedCount survives round-trip');
});

test('RD-11: input purity — cookRecipeAction does not mutate input world', () => {
  const world = stageExterior({
    inventory: { chamomile_blossom: 1 },
    sideFlags: { [ingredientDiscoveredKey('chamomile_blossom')]: true },
  });
  const before = JSON.stringify(world);
  cookRecipeAction(world, CHAMOMILE_TEA.id);
  assert.equal(JSON.stringify(world), before, 'input world not mutated');
});

test('RD-12: isRecipeDiscovered returns correct booleans for all recipes', () => {
  const empty: Record<string, boolean | number | string> = {};
  for (const recipe of HEARTH_RECIPES) {
    assert.equal(
      isRecipeDiscovered(empty, recipe),
      false,
      `${recipe.id} not discovered with empty sideFlags`,
    );
  }
  // Discover all ingredients.
  let sf = markIngredientDiscovered({}, 'chamomile_blossom');
  sf = markIngredientDiscovered(sf, 'lavender_sprig');
  sf = markIngredientDiscovered(sf, 'crabapple');
  sf = markIngredientDiscovered(sf, 'wild_honey');
  // Cooking Expansion: discover fish + garden crop ingredients.
  sf = markIngredientDiscovered(sf, 'silver_dace');
  sf = markIngredientDiscovered(sf, 'sun_perch');
  sf = markIngredientDiscovered(sf, 'rain_trout');
  sf = markIngredientDiscovered(sf, 'mirror_carp');
  sf = markIngredientDiscovered(sf, 'ice_perch');
  sf = markIngredientDiscovered(sf, 'sage_sprig');
  sf = markIngredientDiscovered(sf, 'marigold_bloom');
  sf = markIngredientDiscovered(sf, 'foxglove_bloom');
  sf = markIngredientDiscovered(sf, 'meadow_posy');
  sf = markIngredientDiscovered(sf, 'lemon_thyme');
  for (const recipe of HEARTH_RECIPES) {
    assert.equal(
      isRecipeDiscovered(sf, recipe),
      true,
      `${recipe.id} discovered with all ingredients`,
    );
  }
});


// ── RD-13/14/15: harvest -> ingredient discovery closes the 3 locked recipes ──
// Before the Close-the-loop wiring, the ONLY writers of ingredientDiscovered_*
// were fishing, the window box, and the orchard — so sage_sprig /
// marigold_bloom / foxglove_bloom could never be marked and their three
// recipes were permanently undiscoverable despite their own discoverHint copy.

function readyGreenhouseWith(cropId: GreenhouseCropId, plotIndex: number): WorldState {
  const base = createFreshWorldState();
  const gh = createInitialGreenhouseState();
  const staged: GreenhousePlotState = { cropId, plantedDay: 1, nightsGrown: 3, stage: 3, wateredToday: false, waterStreak: 0 };
  gh.plots[plotIndex] = staged;
  gh.totalPlanted = 1;
  return { ...base, playerLocation: 'greenhouse_interior', greenhouseState: gh, minuteOfDay: 700 };
}

function readyGardenPlot(gardenId: string, cropId: GreenhouseCropId): WorldState {
  const base = createFreshWorldState();
  const def = GARDENS.find((g) => g.id === gardenId)!;
  const staged: GreenhousePlotState = { cropId, plantedDay: 1, nightsGrown: 3, stage: 3, wateredToday: false, waterStreak: 0 };
  const rest: GreenhousePlotState[] = [];
  for (let i = 1; i < def.plotCount; i++) rest.push(createInitialGreenhousePlot());
  const gardens: WorldState['gardens'] = {
    ...base.gardens,
    [gardenId]: { plots: [staged, ...rest], totalHarvests: 0, totalPlanted: 1, lastTendedDay: 0 },
  };
  return { ...base, playerLocation: 'exterior', gardens, minuteOfDay: 700 };
}

test('RD-13: greenhouse harvest marks the crop ingredient and unlocks recipe_sage_honey_tea', () => {
  const world = readyGreenhouseWith('sage', 0);
  assert.equal(isRecipeDiscovered(world.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_sage_honey_tea')!), false,
    'sage honey tea starts undiscovered on a fresh save');
  const res = harvestPlotAction(world, 0);
  assert.equal(res.ok, true);
  assert.equal(res.nextWorld.sideFlags[ingredientDiscoveredKey('sage_sprig')], true);
  assert.equal(isRecipeDiscovered(res.nextWorld.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_sage_honey_tea')!), true);
});

test('RD-14: garden bed harvest marks the crop ingredient and unlocks recipe_marigold_infusion', () => {
  const world = readyGardenPlot('pond_iris_border', 'marigold');
  const res = harvestFromGardenAction(world, 'pond_iris_border', 0);
  assert.equal(res.ok, true);
  assert.equal(res.nextWorld.sideFlags[ingredientDiscoveredKey('marigold_bloom')], true);
  assert.equal(isRecipeDiscovered(res.nextWorld.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_marigold_infusion')!), true);
});

test('RD-15: greenhouse harvest of foxglove unlocks recipe_foxglove_salad (third locked recipe)', () => {
  const world = readyGreenhouseWith('foxglove', 1);
  const res = harvestPlotAction(world, 1);
  assert.equal(res.ok, true);
  assert.equal(res.nextWorld.sideFlags[ingredientDiscoveredKey('foxglove_bloom')], true);
  assert.equal(isRecipeDiscovered(res.nextWorld.sideFlags, HEARTH_RECIPES.find((r) => r.id === 'recipe_foxglove_salad')!), true);
});
