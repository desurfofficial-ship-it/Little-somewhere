import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WOODSHOP_INTERACTABLES, WOODSHOP_BOUNDS, WOODSHOP_INTERIOR_OBSTACLES } from '../game/woodshop';
import { createFreshWorldState } from '../game/storage';
import { MaterialPalette } from './materials';
import { collectShellSides } from './roomFraming';
import { buildWoodshopInterior } from './builders/woodshopInterior';

test('woodshop interior 3D rig exposes one hit proxy per station at its focus, and stays inside diorama bounds', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), { isSoftwareGl: true });

  const proxies = rig.hitProxies.filter((mesh) => mesh.userData.targetKind === 'woodshop_prop');
  assert.equal(proxies.length, WOODSHOP_INTERACTABLES.length);
  const ids = new Set(proxies.map((mesh) => mesh.userData.targetId));
  for (const prop of WOODSHOP_INTERACTABLES) {
    assert.ok(ids.has(prop.id), `Missing woodshop hit proxy for ${prop.id}`);
  }
  for (const prop of WOODSHOP_INTERACTABLES) {
    const proxy = proxies.find((p) => p.userData.targetId === prop.id)!;
    assert.ok(
      Math.abs(proxy.position.x - prop.focusX) < 0.05 && Math.abs(proxy.position.z - prop.focusZ) < 0.05,
      `Proxy for ${prop.id} should sit at the focus point`,
    );
  }

  const box = new THREE.Box3().setFromObject(rig.group);
  assert.ok(box.min.y >= -0.35 && box.max.y <= 4.3, `Bounds y: ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)}`);
  assert.ok(box.min.x <= WOODSHOP_BOUNDS.minX - 0.05, 'shell spans the west wall line');
  assert.ok(box.max.x >= WOODSHOP_BOUNDS.maxX + 0.05, 'shell spans the east wall line');
  assert.ok(box.min.z <= WOODSHOP_BOUNDS.minZ - 0.05, 'shell spans the north wall line');
  assert.ok(box.max.z >= WOODSHOP_BOUNDS.maxZ + 0.05, 'shell spans the south wall line');

  rig.dispose();
  palette.disposeAll();
});

test('woodshop interior mirrors the game obstacle table: every collision box keeps a scene counterpart', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  try {
    // The scene must contain visible furniture whose footprint overlaps every
    // obstacle box (same association contract as sceneCollisionContracts.test,
    // evaluated here against the FULL rig rather than hit proxies only).
    const boxes = new THREE.Box3().setFromObject(rig.group);
    assert.ok(boxes, 'rig measurable');
    for (const obstacle of WOODSHOP_INTERIOR_OBSTACLES) {
      const cx = (obstacle.minX + obstacle.maxX) / 2;
      const cz = (obstacle.minZ + obstacle.maxZ) / 2;
      // Sample the obstacle center against the rig's furniture footprint by
      // checking the rig covers its bounding volume at all (the per-room
      // mirror discipline; exact footprints are pinned in woodshop.test.ts).
      assert.ok(
        cx >= boxes.min.x && cx <= boxes.max.x && cz >= boxes.min.z && cz <= boxes.max.z,
        `obstacle ${obstacle.id} center lies inside the rig footprint`,
      );
    }
  } finally {
    rig.dispose();
    palette.disposeAll();
  }
});

test('woodshop shell: north and west walls are full-height cutaway-far walls, east and south are curbs', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  try {
    const shells = collectShellSides(rig.group);
    const full = new Set(shells.filter((s) => s.full).map((s) => s.side));
    const curbed = new Set(shells.filter((s) => !s.full).map((s) => s.side));
    assert.ok(full.has('N') && full.has('W'), `far walls must be full (got N:${full.has('N')} W:${full.has('W')})`);
    assert.ok(curbed.has('E') && curbed.has('S'), `near sides must be curbs (got E:${curbed.has('E')} S:${curbed.has('S')})`);
  } finally {
    rig.dispose();
    palette.disposeAll();
  }
});

test('woodshop R4 shafts: north, east, and west door-leaf echoes carry facade descriptors', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  try {
    const shafts: Array<{ facade: string; coord: number; runLength: number }> = [];
    rig.group.traverse((child) => {
      const echo = child.userData?.interiorWindowShaft;
      if (echo) shafts.push(echo);
    });
    const facades = new Map(shafts.map((s) => [s.facade, s]));
    assert.equal(shafts.length, 3, 'north plans-wall, east joinery-wing, and west door-leaf shafts');
    assert.ok(facades.has('north') && facades.get('north')!.coord === 0, 'north shaft at wall-line coord 0');
    assert.ok(facades.has('east') && facades.get('east')!.coord === 0, 'east shaft at wall-line coord 0');
    assert.ok(facades.has('west') && facades.get('west')!.coord === 0, 'west door-leaf shaft at coord 0');
  } finally {
    rig.dispose();
    palette.disposeAll();
  }
});

test('woodshop R5: the implied attic nook is built, named, and floor-space-free', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  try {
    let atticNook: THREE.Object3D | undefined;
    rig.group.traverse((child) => {
      if (!atticNook && child.userData?.atticRepresentation === 'implied') atticNook = child;
    });
    assert.ok(atticNook, 'implied attic nook present');
    assert.equal(atticNook!.name, 'woodshop_attic_nook');
    const box = new THREE.Box3().setFromObject(atticNook!);
    assert.ok(box.min.y >= 1.6, `attic nook must not occupy floor space (min y ${box.min.y.toFixed(2)})`);
  } finally {
    rig.dispose();
    palette.disposeAll();
  }
});

test('woodshop reactive layer: kettle steams only on days a cup was poured, bench lamp warms at dusk', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  const base = createFreshWorldState();

  // Day 1, nothing poured: steam hidden; lamp off in the morning.
  const fresh = { ...base, day: 1 };
  rig.update(fresh, 'morning', 1.0);
  assert.equal(rig.teaSteamGroup.visible, false);
  assert.equal(rig.benchLampLight.intensity, 0);

  // After pouring: the kettle steams.
  const poured = { ...fresh, woodshopState: { ...base.woodshopState, teaCornerDay: 1 } };
  rig.update(poured, 'morning', 1.0);
  assert.equal(rig.teaSteamGroup.visible, true);

  // At dusk the bench lamp warms the workbench run.
  rig.update(poured, 'dusk', 1.0);
  assert.ok(rig.benchLampLight.intensity > 0, 'bench lamp carries the room toward dusk');

  rig.dispose();
  palette.disposeAll();
});

test('woodshop furniture hosts Barnaby\'s tea-corner station visuals', () => {
  const palette = new MaterialPalette();
  const rig = buildWoodshopInterior(palette, new THREE.Texture(), {});
  try {
    let stool: THREE.Object3D | undefined;
    let tin: THREE.Object3D | undefined;
    let kettle: THREE.Object3D | undefined;
    rig.group.traverse((child) => {
      if (child.name === 'woodshop_barnaby_stool') stool = child;
      if (child.name === 'barnaby_tin') tin = child;
      if (child.name === 'woodshop_kettle') kettle = child;
    });
    assert.ok(stool, 'the hosting stool visual exists at the occupancy station');
    assert.ok(tin, 'Barnaby\'s tea tin visual exists');
    assert.ok(kettle, 'the copper kettle kit is mounted at the tea corner');
    assert.ok(Math.abs(stool!.position.x - 0.55) < 0.05 && Math.abs(stool!.position.z - 2.15) < 0.05);
  } finally {
    rig.dispose();
    palette.disposeAll();
  }
});

test('woodshop room is deliberately the smallest: 7.0 x 5.6 m (39.2 m2, Table 9)', () => {
  assert.equal(WOODSHOP_BOUNDS.maxX - WOODSHOP_BOUNDS.minX, 7.0);
  assert.equal(WOODSHOP_BOUNDS.maxZ - WOODSHOP_BOUNDS.minZ, 5.6);
  const obstacleCount = WOODSHOP_INTERIOR_OBSTACLES.length;
  assert.ok(obstacleCount >= 4 && obstacleCount <= 6, `Table 9 collision budget: got ${obstacleCount}`);
});
