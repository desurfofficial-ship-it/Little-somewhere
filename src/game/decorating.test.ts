import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COTTAGE_DOOR_SPAWN,
  COTTAGE_INTERACTABLES,
  COTTAGE_INTERIOR_OBSTACLES,
  COTTAGE_SEAT_SPOTS,
} from './cottage';
import { placeDecorAction } from './actions';
import {
  DECOR_CATALOG,
  DECOR_FIRST_MEMORY_ID,
  DECOR_SLOTS,
  getActiveDecorCornerObstacle,
  getActiveDecorSelections,
  getDecorSummary,
  getItemsForDecorSlot,
  getPlacedDecorId,
  isDecorItemUnlocked,
  placeDecorItem,
} from './decorating';
import { stepPlayerMovement, createInitialPlayerMotion } from './playerController';
import { CURRENT_SCHEMA_VERSION } from './migrations';
import type { WorldState } from './types';
import {
  createFreshWorldState,
  deserializeWorldState,
  serializeWorldState,
} from './storage';

test('decorating catalog: every slot has Day-1 default + starter alternative without currency/timers', () => {
  const world = createFreshWorldState();
  assert.equal(DECOR_SLOTS.length, 9);
  assert.equal(DECOR_CATALOG.length, 36);

  for (const slot of DECOR_SLOTS) {
    const items = getItemsForDecorSlot(slot.id);
    assert.equal(items.length, 4, `${slot.id} should offer 4 curated options`);
    const defId = getPlacedDecorId(world, slot.id);
    assert.equal(defId, slot.defaultItemId);
    const unlockedCount = items.filter((it) => isDecorItemUnlocked(world, it.id)).length;
    assert.ok(unlockedCount >= 2, `${slot.id} should have at least 2 Day-1 unlocked choices`);
  }

  const summary = getDecorSummary(world);
  assert.equal(summary.customizedSlots, 0);
  assert.equal(summary.totalSlots, 9);
  assert.equal(summary.harmonyLabel, 'Quietly Waiting');
});

test('placing starter items persists via world.sideFlags without schema bump and awards first memory once', () => {
  const start = createFreshWorldState();

  const res1 = placeDecorAction(start, 'rug_style', 'meadow_loom');
  assert.equal(res1.ok, true);
  assert.ok(res1.unlockedMemory);
  assert.equal(res1.unlockedMemory?.id, DECOR_FIRST_MEMORY_ID);
  assert.equal(res1.nextWorld.sideFlags?.decor_slot_rug_style, 'meadow_loom');
  assert.equal(res1.nextWorld.sideFlags?.decor_customized_once, true);

  const res2 = placeDecorAction(res1.nextWorld, 'porch_trim', 'marigold_bunting');
  assert.equal(res2.ok, true);
  assert.equal(res2.unlockedMemory, undefined, 'First memory must only trigger once');
  assert.equal(res2.nextWorld.sideFlags?.decor_slot_porch_trim, 'marigold_bunting');

  // Round-trip save/load preserves zero schema bump (v13) and restored placements
  const serialized = serializeWorldState(res2.nextWorld);
  const parsedRes = deserializeWorldState(serialized);
  assert.ok(parsedRes.state);
  const parsed = parsedRes.state;
  assert.equal(parsed.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(getPlacedDecorId(parsed, 'rug_style'), 'meadow_loom');
  assert.equal(getPlacedDecorId(parsed, 'porch_trim'), 'marigold_bunting');

  const summary = getDecorSummary(parsed);
  assert.equal(summary.customizedSlots, 2);
  assert.equal(summary.interiorCustomized, 1);
  assert.equal(summary.porchCustomized, 1);

  // Returning slot to default removes its slot flag cleanly
  const reverted = placeDecorItem(parsed, 'rug_style', 'braided_hearth');
  assert.equal(reverted.ok, true);
  assert.equal(reverted.nextWorld.sideFlags?.decor_slot_rug_style, undefined);
  assert.equal(getPlacedDecorId(reverted.nextWorld, 'rug_style'), 'braided_hearth');
});

test('locked items refuse cleanly with hint and unlock organically from neighborhood play', () => {
  const fresh = createFreshWorldState();
  const lockedAttempt = placeDecorItem(fresh, 'bedding_style', 'botanical_throw');
  assert.equal(lockedAttempt.ok, false);
  assert.equal(lockedAttempt.reason, 'locked');
  assert.equal(lockedAttempt.nextWorld, fresh);
  assert.ok(lockedAttempt.toast.includes('Locked:'));

  // Progress: tending cottage planter unlocks Botanical Sage & Marigold Throw
  const gardened = {
    ...fresh,
    dailyActivities: {
      ...fresh.dailyActivities!,
      cottagePlanterTendedToday: true,
    },
  };
  assert.equal(isDecorItemUnlocked(gardened, 'botanical_throw'), true);
  const unlockedRes = placeDecorItem(gardened, 'bedding_style', 'botanical_throw');
  assert.equal(unlockedRes.ok, true);
  assert.equal(getPlacedDecorId(unlockedRes.nextWorld, 'bedding_style'), 'botanical_throw');

  // Unknown or slot-mismatched item refuses safely
  const mismatch = placeDecorItem(fresh, 'porch_seating', 'meadow_loom');
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'unknown_item');
});

test('runtime reading_corner obstacle clears all cottage furniture/seats/door and blocks player movement when placed', () => {
  const fresh = createFreshWorldState();
  assert.equal(getActiveDecorCornerObstacle(fresh), null);

  const withBench = placeDecorItem(fresh, 'reading_corner', 'window_tea_bench').nextWorld;
  const rawCornerBox = getActiveDecorCornerObstacle(withBench);
  assert.notEqual(rawCornerBox, null);
  if (!rawCornerBox) throw new Error('Expected active cornerBox');
  const cornerBox = rawCornerBox;

  // Must remain strictly disjoint from fixed obstacles
  for (const obs of COTTAGE_INTERIOR_OBSTACLES) {
    const overlapX: boolean = cornerBox.minX < obs.maxX && cornerBox.maxX > obs.minX;
    const overlapZ: boolean = cornerBox.minZ < obs.maxZ && cornerBox.maxZ > obs.minZ;
    assert.equal(
      overlapX && overlapZ,
      false,
      `Decor corner box overlaps fixed obstacle ${obs.id}`,
    );
  }

  // Must stay clear of door spawn, dining stools, and interactable standing spots
  const checkPoints: Array<{ label: string; x: number; z: number }> = [
    { label: 'door_spawn', ...COTTAGE_DOOR_SPAWN },
    ...COTTAGE_SEAT_SPOTS.map((s) => ({ label: s.id, ...s.approachPos })),
    ...COTTAGE_INTERACTABLES.map((i) => ({ label: i.id, x: i.x, z: i.z })),
  ];
  for (const pt of checkPoints) {
    const insideCorner: boolean =
      pt.x >= cornerBox.minX - 0.35 &&
      pt.x <= cornerBox.maxX + 0.35 &&
      pt.z >= cornerBox.minZ - 0.35 &&
      pt.z <= cornerBox.maxZ + 0.35;
    assert.equal(insideCorner, false, `Corner furniture crowds ${pt.label}`);
  }

  // Movement stops at corner bench when placed, yet passes when corner is open
  // WP-B5: the trimmed room's north-wall inflation band starts at z -2.02, so
  // the probe walks at z -1.9 — inside the corner box's z-band but clear of the
  // wall's player-radius seal.
  const startOutsideCorner = { x: -0.65, z: -1.9 };
  let motion = createInitialPlayerMotion(startOutsideCorner, 'cottage_interior');
  let blockedPos = { ...startOutsideCorner };
  for (let i = 0; i < 30; i++) {
    const step = stepPlayerMovement({
      pos: blockedPos,
      facing: -Math.PI * 0.5,
      motion,
      moveDirX: -1,
      moveDirZ: 0,
      inputMagnitude: 1,
      sprintHeld: false,
      walkHeld: false,
      carryingItem: false,
      interactionActive: false,
      posture: 'standing',
      seatId: null,
      location: 'cottage_interior',
      extraInteriorBox: cornerBox,
      dt: 0.05,
    });
    blockedPos = step.pos;
    motion = step.motion;
  }
  assert.ok(
    blockedPos.x >= cornerBox.maxX,
    `Player walked into placed corner bench (stopped at x=${blockedPos.x.toFixed(2)}, expected >= ${cornerBox.maxX})`,
  );

  // When corner is open, player moves smoothly further west
  let openMotion = createInitialPlayerMotion(startOutsideCorner, 'cottage_interior');
  let openPos = { ...startOutsideCorner };
  for (let i = 0; i < 30; i++) {
    const step = stepPlayerMovement({
      pos: openPos,
      facing: -Math.PI * 0.5,
      motion: openMotion,
      moveDirX: -1,
      moveDirZ: 0,
      inputMagnitude: 1,
      sprintHeld: false,
      walkHeld: false,
      carryingItem: false,
      interactionActive: false,
      posture: 'standing',
      seatId: null,
      location: 'cottage_interior',
      extraInteriorBox: getActiveDecorCornerObstacle(fresh),
      dt: 0.05,
    });
    openPos = step.pos;
    openMotion = step.motion;
  }
  assert.ok(openPos.x < cornerBox.maxX - 0.15, 'Open sunlight corner should let player walk deeper west');

  // Corrupt sideFlag strings fall back gracefully to default IDs
  const corrupted = {
    ...fresh,
    sideFlags: { decor_slot_rug_style: 'nonexistent_rug_xyz' },
  };
  assert.equal(getActiveDecorSelections(corrupted).rug_style, 'braided_hearth');
});

test('indoor tap-walk helpers respect runtime reading_corner obstacle when placed', async () => {
  const {
    computeLocationWaypoints,
    findNearestIndoorWalkablePoint,
    isLocationPointWalkable,
  } = await import('./walkability');

  const fresh = createFreshWorldState();
  const withBench = placeDecorItem(fresh, 'reading_corner', 'window_tea_bench').nextWorld;
  const cornerBox = getActiveDecorCornerObstacle(withBench);
  assert.ok(cornerBox);

  // WP-B5: sample inside the relocated corner box (north wall between hearth
  // and shelf), clear of the trimmed room's north-wall seal.
  const cornerSampleX = -1.6;
  const cornerSampleZ = -2.0;

  // Open corner allows walking directly to the sample spot
  assert.equal(isLocationPointWalkable('cottage_interior', cornerSampleX, cornerSampleZ, 0.42, null), true);
  // Placed corner furniture blocks direct walkability and pushes tap destination clear
  assert.equal(
    isLocationPointWalkable('cottage_interior', cornerSampleX, cornerSampleZ, 0.42, cornerBox),
    false,
  );
  const adjustedDest = findNearestIndoorWalkablePoint(
    cornerSampleX,
    cornerSampleZ,
    'cottage_interior',
    cornerBox,
  );
  assert.ok(adjustedDest, 'Expected a nearby walkable floor spot outside the placed corner piece');
  assert.equal(
    isLocationPointWalkable('cottage_interior', adjustedDest.x, adjustedDest.z, 0.42, cornerBox),
    true,
  );

  // Waypoint routing around a segment crossing the corner obstacle
  const waypoints = computeLocationWaypoints(
    'cottage_interior',
    { x: -4.65, z: -0.95 },
    { x: -3.65, z: -2.0 },
    0.42,
    cornerBox,
  );
  assert.ok(waypoints.length >= 1);
});


test('Close-the-loop: cook-threshold decor unlocks read recipeFirstCooked and survive the day roll', () => {
  const base = createFreshWorldState();
  // A recipe cooked YESTERDAY: the first-cook sideFlag persists, while
  // bakedCountToday resets to 0 overnight (the old bakedToday fallback).
  const cooked = {
    ...base,
    sideFlags: { ...(base.sideFlags ?? {}), recipeFirstCooked_recipe_herb_loaf: true },
    dailyActivities: { ...base.dailyActivities, bakedCountToday: 0 },
  };
  // 'honey_check' rug: "Cook 1 hearth recipe or harvest 1 crop" — cooking
  // alone must satisfy it (fresh world: zero harvests, spring season).
  assert.equal(isDecorItemUnlocked(cooked, 'honey_check'), true,
    'the cooked-once flag satisfies the cook-or-harvest rug unlock');
  // 'terracotta_velvet': "Cook 1 recipe or welcome Autumn/Winter" — a fresh
  // spring world with the flag must unlock purely through the cook count.
  assert.equal(isDecorItemUnlocked(cooked, 'terracotta_velvet'), true,
    'the cooked-once flag satisfies the cook-or-season curtain unlock');
  // Without the flag (and spring, zero harvests) both stay locked.
  assert.equal(isDecorItemUnlocked(base, 'honey_check'), false);
  assert.equal(isDecorItemUnlocked(base, 'terracotta_velvet'), false);
});

// ── Stage 2 / RC-2: the five journal-length unlock-threshold gates ──
//
// The final authorization review (AR-2) identified five decorating gates
// (formerly decorating.ts:320/:422/:527/:682/:733) reading the journal length
// as an OR-fallback unlock threshold. After the chronicle MOVE they are
// re-pointed onto the two-container count (countJournalMemories), so unlock
// timing stays byte-identical across the staged flip — pinned here.
test('RC-2: journal-length decor thresholds read the two-container count (pond_mosaic_weave)', () => {
  const world = createFreshWorldState();
  // Threshold: 3 memories. With the row in the CHRONICLE (post-MOVE shape),
  // the gate must still see it — a memories-only count would delay the unlock.
  const chronicleOnly: WorldState = {
    ...world,
    memories: [], // everyday journal legitimately empty
    chronicle: [
      { id: 'mem_arrival', day: 1, phase: 'morning', title: 'A', summary: '…' },
      { id: 'mem_teatable_chamomile_pear_tea', day: 1, phase: 'morning', title: 'B', summary: '…' },
      { id: 'mem_brass_clapper', day: 1, phase: 'morning', title: 'C', summary: '…' },
    ],
  };
  assert.equal(
    isDecorItemUnlocked(chronicleOnly, 'pond_mosaic_weave'),
    true,
    'three chronicle rows satisfy the >=3 threshold (two-container count)',
  );
});

test('RC-2: wicker_armchair and twilight_rocker thresholds see chronicle rows (>=2)', () => {
  const world = createFreshWorldState();
  const staged: WorldState = {
    ...world,
    memories: [],
    chronicle: [
      { id: 'mem_arrival', day: 1, phase: 'morning', title: 'A', summary: '…' },
      { id: 'mem_brass_clapper', day: 1, phase: 'morning', title: 'B', summary: '…' },
    ],
  };
  for (const id of ['wicker_armchair', 'twilight_rocker']) {
    // hasAnyFriendlyBond is false here — the memory-threshold OR-arm decides.
    assert.equal(
      isDecorItemUnlocked(staged, id),
      true,
      `${id}: two-container count >= 2 unlocks`,
    );
  }
});

test('RC-2: star_garland and starlight_garland thresholds see chronicle rows (>=3 / >=4)', () => {
  const base = createFreshWorldState();
  const three: WorldState = {
    ...base,
    memories: [],
    chronicle: [1, 2, 3].map((d) => ({ id: `mem_explored_x${d}`, day: d, phase: 'morning' as const, title: 'T', summary: 'S' })),
  };
  const four: WorldState = {
    ...base,
    memories: [],
    chronicle: [1, 2, 3, 4].map((d) => ({ id: `mem_explored_x${d}`, day: d, phase: 'morning' as const, title: 'T', summary: 'S' })),
  };
  assert.equal(
    isDecorItemUnlocked(three, 'star_garland'),
    true,
    'star_garland >= 3 via chronicle',
  );
  assert.equal(
    isDecorItemUnlocked(four, 'starlight_garland'),
    true,
    'starlight_garland >= 4 via chronicle (community OR-arm false)',
  );
});
