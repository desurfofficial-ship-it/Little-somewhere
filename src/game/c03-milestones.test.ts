/**
 * Stage 1 — C-03 milestone sideFlag reducer wiring (Workstream E).
 *
 * Proves that each everyday practice's expressive acknowledgment (mastery
 * echo topic) is actually reachable through normal gameplay: the reducers
 * set their milestone sideFlags exactly when the everyday.ts tier threshold
 * is crossed, never before, and the flags survive serialization.
 *
 * Threshold sources (everyday.ts tier ladders):
 *   tea_tables  "Warm Rituals"    = 5 combined shared cups (nook + copperwheel)
 *   mending     "Workbench Friend" = 6 combined winding sessions + admired projects
 *   fishing     "Patient Angler"   = 4 catches
 *   photography "Quiet Observer"   = 3 captures
 *
 * Run: npm test (tsx --test src/game/*.test.ts src/game/spatial/*.test.ts ...)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFreshWorldState,
  advanceToNextDay,
  serializeWorldState,
  deserializeWorldState,
} from './storage';
import { pourReaderCupAction, pourKettleCupAction, checkWorkbenchProjectAction } from './actions';
import { performFishingAction, FISHING_SPOT, FISHING_CATCHES_KEY } from './fishing';
import { performPhotoAction, getPhotoSubjectDef } from './photography';
import { hashSeed, mulberry32 } from './rng';
import type { WorldState } from './types';

const MIRROR_POND = getPhotoSubjectDef('mirror_pond')!;

/** White-box replica of the fishing resolution roll (same contract as fishing.test.ts). */
function rollFor(simSeed: number, day: number, catchIndex: number): number {
  return mulberry32(hashSeed(simSeed, day, 'fishing_v1', catchIndex))();
}

function stageAtJetty(): WorldState {
  const world = createFreshWorldState();
  world.playerPos = { x: FISHING_SPOT.x, z: FISHING_SPOT.z };
  world.playerLocation = 'exterior';
  return world;
}

function stageAtPond(): WorldState {
  const world = createFreshWorldState();
  world.playerPos = { x: MIRROR_POND.anchorX, z: MIRROR_POND.anchorZ };
  world.playerLocation = 'exterior';
  return world;
}

test('c03 milestone: tea flag NOT set at 4 combined cups, set at the 5th (nook pours)', () => {
  let world = createFreshWorldState();
  for (let pour = 1; pour <= 4; pour++) {
    world = pourReaderCupAction(world).nextWorld;
    const combined = (world.nookState?.teasShared ?? 0) + (world.copperwheelState?.teasShared ?? 0);
    assert.equal(combined, pour, `combined counter is ${pour} after pour ${pour}`);
    assert.notEqual(
      world.sideFlags?.teaMilestone,
      true,
      `teaMilestone must NOT be set at ${pour} cups (threshold is 5)`,
    );
    world = advanceToNextDay(world);
  }
  // 5th cup crosses the "Warm Rituals" tier.
  world = pourReaderCupAction(world).nextWorld;
  assert.equal((world.nookState?.teasShared ?? 0), 5, 'counter reached 5');
  assert.equal(world.sideFlags?.teaMilestone, true, 'teaMilestone set at the 5th cup');
});

test('c03 milestone: tea flag also fires when the copper kettle crosses the combined threshold', () => {
  // Mixed venues: 3 nook pours then copper kettle pours carry it past 5.
  let world = createFreshWorldState();
  for (let pour = 0; pour < 3; pour++) {
    world = pourReaderCupAction(world).nextWorld;
    world = advanceToNextDay(world);
  }
  world = pourKettleCupAction(world).nextWorld;
  assert.notEqual(world.sideFlags?.teaMilestone, true, '4 combined cups are not enough');
  world = advanceToNextDay(world);
  world = pourKettleCupAction(world).nextWorld;
  assert.equal(world.sideFlags?.teaMilestone, true, 'kettle pour crosses 5 combined cups');
});

test('c03 milestone: mending flag NOT set at 4 combined turns, set at 6 (3 visits on non-rest days)', () => {
  let world = createFreshWorldState();
  // Days 1, 2, 3 are non-rest bench days (cycle index (day-1)%4; index 3 is bench_rest).
  world = checkWorkbenchProjectAction(world).nextWorld;
  let combined = (world.copperwheelState?.windingSessions ?? 0) + (world.copperwheelState?.projectsAdmired ?? 0);
  assert.equal(combined, 2, 'first bench visit: 1 winding + 1 admired');
  assert.notEqual(world.sideFlags?.mendingMilestone, true);
  world = advanceToNextDay(world);
  world = checkWorkbenchProjectAction(world).nextWorld;
  combined = (world.copperwheelState?.windingSessions ?? 0) + (world.copperwheelState?.projectsAdmired ?? 0);
  assert.equal(combined, 4, 'second bench visit: 2 winding + 2 admired');
  assert.notEqual(world.sideFlags?.mendingMilestone, true, 'mendingMilestone must NOT be set at 4');
  world = advanceToNextDay(world);
  world = checkWorkbenchProjectAction(world).nextWorld;
  combined = (world.copperwheelState?.windingSessions ?? 0) + (world.copperwheelState?.projectsAdmired ?? 0);
  assert.equal(combined, 6, 'third bench visit: 3 winding + 3 admired');
  assert.equal(world.sideFlags?.mendingMilestone, true, 'mendingMilestone set at the 6th combined turn');
});

test('c03 milestone: fishing flag NOT set at 3 catches, set at the 4th (catch days only)', () => {
  const seed = createFreshWorldState().simSeed;
  let world = stageAtJetty();
  let day = 1;
  for (let catchIndex = 0; catchIndex < 4; catchIndex++) {
    // Skip quiet days: they deliberately yield no catch and no counter bump.
    while (rollFor(seed, day, catchIndex) < 0.14) day++;
    world.day = day;
    const res = performFishingAction(world);
    assert.equal(
      res.nextWorld.sideFlags?.[FISHING_CATCHES_KEY],
      catchIndex + 1,
      `catch counter is ${catchIndex + 1} after this cast`,
    );
    world = res.nextWorld;
    if (catchIndex < 3) {
      assert.notEqual(world.sideFlags?.fishingMilestone, true, `fishingMilestone must NOT be set at ${catchIndex + 1} catches`);
    }
    day++;
    world = advanceToNextDay(world);
    world = { ...world, playerPos: { x: FISHING_SPOT.x, z: FISHING_SPOT.z }, playerLocation: 'exterior' };
  }
  assert.equal(world.sideFlags?.fishingMilestone, true, 'fishingMilestone set at the 4th catch');
});

test('c03 milestone: photography flag NOT set at 2 captures, set at the 3rd', () => {
  let world = stageAtPond();
  for (let capture = 1; capture <= 2; capture++) {
    world = performPhotoAction(world, 'mirror_pond').nextWorld;
    assert.notEqual(
      world.sideFlags?.photoMilestone,
      true,
      `photoMilestone must NOT be set at ${capture} capture(s) (threshold is 3)`,
    );
    world = advanceToNextDay(world);
    world = { ...world, playerPos: { x: MIRROR_POND.anchorX, z: MIRROR_POND.anchorZ }, playerLocation: 'exterior' };
  }
  world = performPhotoAction(world, 'mirror_pond').nextWorld;
  assert.equal(world.sideFlags?.photoMilestone, true, 'photoMilestone set at the 3rd capture');
});

test('c03 milestone: all four milestone flags survive a save round-trip', () => {
  let world = createFreshWorldState();
  world.sideFlags = {
    ...world.sideFlags,
    teaMilestone: true,
    mendingMilestone: true,
    fishingMilestone: true,
    photoMilestone: true,
  };
  const json = serializeWorldState(world);
  const restored = deserializeWorldState(json).state;
  assert.equal(restored.sideFlags?.teaMilestone, true, 'teaMilestone survives the sanitizer');
  assert.equal(restored.sideFlags?.mendingMilestone, true, 'mendingMilestone survives the sanitizer');
  assert.equal(restored.sideFlags?.fishingMilestone, true, 'fishingMilestone survives the sanitizer');
  assert.equal(restored.sideFlags?.photoMilestone, true, 'photoMilestone survives the sanitizer');
});
