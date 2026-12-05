import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WOODSHOP_BOUNDS,
  WOODSHOP_DOOR_SPAWN,
  WOODSHOP_INTERIOR_OBSTACLES,
  WOODSHOP_INTERACTABLES,
  WOODSHOP_PORCH_EXIT_POS,
  WOODSHOP_TEA_MINUTES,
  WOODSHOP_WORKBENCH_MINUTES,
  WOODSHOP_PLANS_MINUTES,
  computeWoodshopWaypoints,
  createInitialWoodshopState,
  isWoodshopInteriorWalkable,
  resolveWoodshopInteriorMovement,
  selectBestWoodshopTarget,
} from './woodshop';
import { WOODSHOP_TEA_STATION_ID, WOODSHOP_OCCUPANT_POS, setOccupant } from './occupancy';
import {
  enterWoodshopAction,
  exitWoodshopAction,
  interactWithProp,
  interactWithWoodshopProp,
  pourWorkshopCupAction,
  readWoodshopPlansAction,
  workWoodshopBenchAction,
} from './actions';
import { SHARED_ACTIVITIES } from './activities';
import { advanceToNextDay, createFreshWorldState, serializeWorldState } from './storage';
import { CURRENT_SCHEMA_VERSION, migrateWorldState } from './migrations';
import type { WorldState } from './types';

function freshInsideWoodshop(day = 1, minuteOfDay = 540): WorldState {
  const world = createFreshWorldState();
  return {
    ...world,
    day,
    minuteOfDay,
    playerLocation: 'woodshop_interior',
    playerPos: { ...WOODSHOP_DOOR_SPAWN },
  };
}

test('woodshop interior walkability, obstacle bounds, spawns, and interactable stand spots are valid', () => {
  assert.equal(isWoodshopInteriorWalkable(WOODSHOP_DOOR_SPAWN.x, WOODSHOP_DOOR_SPAWN.z, 0.42), true);
  for (const box of WOODSHOP_INTERIOR_OBSTACLES) {
    assert.ok(box.maxX > box.minX, `obstacle ${box.id} maxX above minX`);
    assert.ok(box.maxZ > box.minZ, `obstacle ${box.id} maxZ above minZ`);
    assert.equal(
      isWoodshopInteriorWalkable((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2, 0.42),
      false,
      `obstacle ${box.id} center must block`,
    );
  }
  for (const prop of WOODSHOP_INTERACTABLES) {
    const standOk =
      isWoodshopInteriorWalkable(prop.x, prop.z, 0.42) ||
      // door focus sits beyond the west wall by design (mirrors the other interior doors)
      prop.id === 'woodshop_door';
    assert.equal(standOk, true, `stand spot for ${prop.id} must be walkable`);
  }
  // Table 9 lanes: door lane east of the spawn stays walkable; the occupant
  // approach and Barnaby's hosting stool are inside the room's walkable band.
  assert.equal(isWoodshopInteriorWalkable(-1.2, 0, 0.42), true, 'door threshold lane');
  assert.equal(isWoodshopInteriorWalkable(0.55, 1.15, 0.42), true, 'occupant approach');
});

test('woodshop hubs route from the door spawn to every station', () => {
  for (const prop of WOODSHOP_INTERACTABLES) {
    if (prop.id === 'woodshop_door') continue;
    const target = isWoodshopInteriorWalkable(prop.x, prop.z, 0.42)
      ? { x: prop.x, z: prop.z }
      : { x: prop.focusX, z: prop.focusZ };
    const waypoints = computeWoodshopWaypoints(WOODSHOP_DOOR_SPAWN, target);
    assert.ok(waypoints.length >= 1, `hub route to ${prop.id} must resolve`);
    const last = waypoints[waypoints.length - 1];
    assert.ok(
      Math.abs(last.x - target.x) < 0.9 && Math.abs(last.z - target.z) < 0.9,
      `hub route to ${prop.id} must land at the station (got ${last.x.toFixed(2)}, ${last.z.toFixed(2)})`,
    );
  }
});

test('resolveWoodshopInteriorMovement slides along walls instead of sticking', () => {
  // Push straight into the tea settle from the north: the resolver must slide,
  // never teleport through, and never end inside the blocked box.
  const from = { x: 0.0, z: 1.1 };
  const desired = { x: 0.0, z: 2.6 };
  const next = resolveWoodshopInteriorMovement(from, desired);
  assert.equal(isWoodshopInteriorWalkable(next.x, next.z, 0.42), true, 'resolved point stays walkable');
  assert.ok(next.z < 1.75, `resolver must not enter the settle box (z ${next.z.toFixed(2)})`);
});

test('workWoodshopBenchAction is once per day, advances the clock, and saves one first-session memory', () => {
  let world = freshInsideWoodshop();
  const res1 = workWoodshopBenchAction(world);
  assert.equal(res1.nextWorld.minuteOfDay, 540 + WOODSHOP_WORKBENCH_MINUTES);
  assert.equal(res1.memoryUnlockedTitle, 'Sawdust and Honest Edges');
  assert.equal(res1.nextWorld.woodshopState.workbenchDay, 1);
  assert.equal(res1.nextWorld.woodshopState.workbenchSessions, 1);
  world = res1.nextWorld;
  const res2 = workWoodshopBenchAction(world);
  assert.equal(res2.nextWorld.minuteOfDay, world.minuteOfDay, 'same-day repeat costs no time');
  assert.equal(res2.memoryUnlockedTitle, undefined);
  assert.equal(res2.nextWorld.woodshopState.workbenchSessions, 1, 'counter counts sessions, not attempts');
});

test('readWoodshopPlansAction rotates its chalk drawing deterministically and stamps the day', () => {
  let world = freshInsideWoodshop();
  const res1 = readWoodshopPlansAction(world);
  assert.equal(res1.nextWorld.minuteOfDay, 540 + WOODSHOP_PLANS_MINUTES);
  assert.equal(res1.nextWorld.woodshopState.plansWallDay, 1);
  world = { ...res1.nextWorld, day: 4 };
  const res2 = readWoodshopPlansAction(world);
  assert.equal(res2.nextWorld.woodshopState.plansWallReadings, 2);
  const res3 = readWoodshopPlansAction(res2.nextWorld);
  assert.equal(res3.nextWorld.minuteOfDay, res2.nextWorld.minuteOfDay, 'same-day repeat costs no time');
});

test('pourWorkshopCupAction is once per day and advances the clock', () => {
  let world = freshInsideWoodshop();
  const res1 = pourWorkshopCupAction(world);
  assert.equal(res1.nextWorld.minuteOfDay, 540 + WOODSHOP_TEA_MINUTES);
  assert.equal(res1.nextWorld.woodshopState.teaCornerDay, 1);
  assert.equal(res1.nextWorld.woodshopState.teaCups, 1);
  const res2 = pourWorkshopCupAction(res1.nextWorld);
  assert.equal(res2.nextWorld.minuteOfDay, res1.nextWorld.minuteOfDay, 'same-day repeat costs no time');
});

test('interactWithWoodshopProp routes all five stations correctly', () => {
  const world = freshInsideWoodshop();
  assert.equal(interactWithWoodshopProp(world, 'woodshop_door').actionType, 'exit_woodshop');
  assert.ok(interactWithWoodshopProp(world, 'woodshop_workbench').title.includes('Workbench'));
  assert.ok(interactWithWoodshopProp(world, 'woodshop_plans').title.includes('Plans'));
  assert.ok(interactWithWoodshopProp(world, 'woodshop_joinery').title.includes('Joinery'));
  assert.ok(interactWithWoodshopProp(world, 'woodshop_tea').title.includes('Tea'));
});

test('enterWoodshopAction / exitWoodshopAction preserve exterior position', () => {
  const world = createFreshWorldState();
  world.playerPos = { x: 8.5, z: 13.0 };
  world.playerFacing = -1.2;
  const entered = enterWoodshopAction(world);
  assert.equal(entered.nextWorld.playerLocation, 'woodshop_interior');
  assert.deepEqual(entered.nextWorld.playerPos, { x: WOODSHOP_DOOR_SPAWN.x, z: WOODSHOP_DOOR_SPAWN.z });
  assert.deepEqual(entered.nextWorld.exteriorPlayerPos, { x: 8.5, z: 13.0 });
  const exited = exitWoodshopAction(entered.nextWorld);
  assert.equal(exited.nextWorld.playerLocation, 'exterior');
  assert.deepEqual(exited.nextWorld.playerPos, { x: 8.5, z: 13.0 });
});

test('interactWithProp routes the exterior woodshop door through enter_woodshop', () => {
  const world = createFreshWorldState();
  world.playerPos = { x: 8.5, z: 13.0 };
  const res = interactWithProp(world, 'woodshop_door');
  assert.equal(res.actionType, 'enter_woodshop');
});

test('selectBestWoodshopTarget prefers facing-aligned stations and the occupied host', () => {
  const world = freshInsideWoodshop();
  world.playerPos = { x: 0.0, z: 0.0 };
  world.playerFacing = Math.PI * 0.5; // facing east toward the joinery wing
  const joinery = selectBestWoodshopTarget(world);
  assert.ok(joinery && joinery.kind === 'woodshop_prop');
  // With Barnaby occupying the tea corner, the resident target surfaces near him.
  const hosted = setOccupant(world, {
    residentId: 'barnaby',
    location: 'woodshop_interior',
    stationId: WOODSHOP_TEA_STATION_ID,
    localPos: { ...WOODSHOP_OCCUPANT_POS },
    facing: Math.PI,
    invitationId: 'inv_test',
  });
  hosted.playerPos = { x: 0.55, z: 1.15 };
  hosted.playerFacing = Math.PI;
  const target = selectBestWoodshopTarget(hosted);
  assert.ok(target && target.kind === 'resident', 'occupied Barnaby surfaces as a resident target');
  assert.equal(target.id, 'barnaby');
});

test('the shop-tea shared activity def is registry-wired for the woodshop venue', () => {
  const def = SHARED_ACTIVITIES['share_shop_tea'];
  assert.ok(def, 'share_shop_tea registered');
  assert.equal(def.location, 'woodshop_interior');
  assert.equal(def.hostId, 'barnaby');
  assert.equal(def.stationId, WOODSHOP_TEA_STATION_ID);
  assert.deepEqual(def.offerPhases, ['morning']);
});

test('v15 saves migrate to v16 with a fresh woodshopState and interior locations preserved', () => {
  const v15 = {
    ...createFreshWorldState(),
    schemaVersion: 15,
    day: 12,
    playerLocation: 'woodshop_interior',
  };
  delete (v15 as Record<string, unknown>).woodshopState;
  const result = migrateWorldState(v15);
  assert.equal(result.state.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.deepEqual(result.state.woodshopState, createInitialWoodshopState(), 'counters backfill at zero');
  assert.equal(result.state.playerLocation, 'woodshop_interior', 'the new interior location survives migration');
  assert.ok(result.warnings.some((w) => w.includes('woodshopState backfill')));
});

test('woodshop state round-trips through serialize + migrate without loss', () => {
  const world = freshInsideWoodshop(9, 720);
  const played: WorldState = {
    ...world,
    woodshopState: {
      workbenchDay: 9,
      plansWallDay: 8,
      teaCornerDay: 9,
      workbenchSessions: 4,
      plansWallReadings: 7,
      teaCups: 11,
    },
  };
  const serialized = serializeWorldState(played);
  const result = migrateWorldState(JSON.parse(serialized));
  assert.deepEqual(result.state.woodshopState, played.woodshopState, 'counters survive the round trip');
});

test('advanceToNextDay steps a woodshop visitor out onto the yard path and keeps lifetime counters', () => {
  let world = freshInsideWoodshop();
  world = workWoodshopBenchAction(world).nextWorld;
  // A real entry records the walkable exterior position; the day advance
  // resumes there (the porch exit is only the fallback for corrupt saves).
  world = { ...world, exteriorPlayerPos: { x: 8.5, z: 13.0 } };
  const next = advanceToNextDay(world);
  assert.equal(next.playerLocation, 'exterior', 'interior sleepers wake outside');
  assert.equal(next.playerPos.x, 8.5);
  assert.equal(next.playerPos.z, 13.0);
  assert.equal(next.woodshopState.workbenchSessions, 1, 'lifetime counters persist across the day advance');
  assert.equal(next.woodshopState.workbenchDay, 1, 'day stamps persist (gates resume tomorrow)');
});

test('woodshop bounds and porch constants agree with the exterior geometry', () => {
  // R1: the room is Table 9's 7.0 x 5.6 centered on the origin.
  assert.equal(WOODSHOP_BOUNDS.maxX - WOODSHOP_BOUNDS.minX, 7.0);
  assert.equal(WOODSHOP_BOUNDS.maxZ - WOODSHOP_BOUNDS.minZ, 5.6);
  // The porch exit stands west of the workshop_barnaby plot edge (x 9.0).
  assert.ok(WOODSHOP_PORCH_EXIT_POS.x < 9.0, 'exit must sit outside the plot');
});
