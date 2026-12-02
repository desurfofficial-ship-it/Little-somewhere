import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { WorldState } from '../game/types';
import { placeDecorItem } from '../game/decorating';
import { createFreshWorldState } from '../game/storage';
import { MaterialPalette } from './materials';
import { buildWillowCottageInterior } from './builders/cottageInterior';
import {
  buildWillowLaneCourtyardProps,
  buildWillowStepCottage,
  updateWillowPrototypeMotion,
  WillowCourtyardRig,
} from './prototypes/willowLaneDiorama';
import { applyShellCutaway, AUTHORED_YAW, collectShellSides } from './roomFraming';

test('cottage interior decor rig defaults hidden on fresh save and swaps cleanly across all 7 slots within diorama bounds', () => {
  const palette = new MaterialPalette();
  const rig = buildWillowCottageInterior(palette, new THREE.Texture());
  const fresh = createFreshWorldState();

  rig.update(fresh, 'morning', 1.0);
  for (const map of [
    rig.decorRig.rugVariants,
    rig.decorRig.beddingVariants,
    rig.decorRig.cornerVariants,
    rig.decorRig.tableVariants,
    rig.decorRig.lampVariants,
    rig.decorRig.northArtVariants,
    rig.decorRig.curtainVariants,
  ]) {
    for (const grp of Object.values(map)) {
      assert.equal(grp.visible, false, 'Fresh save keeps non-default decor hidden for baseline parity');
    }
  }

  // Place unlocked starter/earned items across all 7 interior slots (via unlocked world state)
  let customized: WorldState = {
    ...fresh,
    bellRungCount: 5,
    memories: [
      ...fresh.memories,
      { id: 'mem_photo_first_gazebo_bell', day: 1, phase: 'morning' as const, title: 'Bell', summary: 'Photo' },
      { id: 'mem_extra_test', day: 1, phase: 'morning' as const, title: 'Extra', summary: 'Test' },
    ],
    dailyActivities: { ...fresh.dailyActivities!, cottagePlanterTendedToday: true },
    greenhouseState: { ...fresh.greenhouseState!, totalHarvests: 3 },
    cottageState: { ...fresh.cottageState, almanacReadToday: true },
    bakeryState: { ...fresh.bakeryState!, kneadingSessions: 2 },
    flags: { ...fresh.flags, bellRestored: true },
  };

  for (const [slotId, itemId] of [
    ['rug_style', 'pond_mosaic_weave'],
    ['bedding_style', 'botanical_throw'],
    ['reading_corner', 'window_tea_bench'],
    ['table_dressing', 'festival_runner'],
    ['ambient_lamp', 'star_garland'],
    ['north_wall_art', 'woven_tapestry'],
    ['west_wall_curtains', 'fairy_ivy_drape'],
  ] as const) {
    const res = placeDecorItem(customized, slotId, itemId);
    assert.equal(res.ok, true, `Failed to place ${itemId}: ${res.toast}`);
    customized = res.nextWorld;
  }

  rig.update(customized, 'dusk', 2.4);

  assert.equal(rig.decorRig.rugVariants.pond_mosaic_weave.visible, true);
  assert.equal(rig.decorRig.rugVariants.meadow_loom.visible, false);
  assert.equal(rig.decorRig.beddingVariants.botanical_throw.visible, true);
  assert.equal(rig.decorRig.cornerVariants.window_tea_bench.visible, true);
  assert.equal(rig.decorRig.tableVariants.festival_runner.visible, true);
  assert.equal(rig.decorRig.lampVariants.star_garland.visible, true);
  assert.equal(rig.decorRig.northArtVariants.woven_tapestry.visible, true);
  assert.equal(rig.decorRig.curtainVariants.fairy_ivy_drape.visible, true);

  // Bound invariants stay cleanly inside the cottage diorama enclosure
  const box = new THREE.Box3().setFromObject(rig.group);
  assert.ok(box.min.y >= -0.35 && box.max.y <= 3.6, `Interior box height escaped bounds: ${box.max.y}`);
  assert.ok(box.min.x >= -4.2 && box.max.x <= 4.2);
  assert.ok(box.min.z >= -3.5 && box.max.z <= 3.5);

  // Dynamic cutaway collects shell tags cleanly on decorated wall/ceiling groups
  const shells = collectShellSides(rig.group);
  const tapestryMeshes: THREE.Mesh[] = [];
  rig.decorRig.northArtVariants.woven_tapestry.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) tapestryMeshes.push(o as THREE.Mesh);
  });
  assert.ok(tapestryMeshes.length > 0);
  // Rotate camera behind North wall (yaw = AUTHORED_YAW + Math.PI) -> North wall meshes hide
  applyShellCutaway(shells, AUTHORED_YAW + Math.PI);
  for (const m of tapestryMeshes) {
    assert.equal(m.visible, false, 'Wall-mounted tapestry should stow with North cutaway wall');
  }
  applyShellCutaway(shells, AUTHORED_YAW);
  for (const m of tapestryMeshes) {
    assert.equal(m.visible, true, 'Wall-mounted tapestry should restore at authored isometric yaw');
  }

  rig.dispose();
  palette.disposeAll();
});

test('willow exterior porch decor rig toggles seating and overhead trim cleanly within exterior cottage bounds', () => {
  const palette = new MaterialPalette();
  const ctx = {
    palette,
    shadowTex: new THREE.Texture(),
    terracottaRoofTex: new THREE.Texture(),
    windowMaterials: [] as THREE.MeshStandardMaterial[],
    lanternMaterials: [] as THREE.MeshStandardMaterial[],
    flowerGroups: [] as THREE.Group[],
  };
  const cottage = buildWillowStepCottage(ctx);
  const courtyard = buildWillowLaneCourtyardProps(ctx) as WillowCourtyardRig;
  const fresh = createFreshWorldState();

  updateWillowPrototypeMotion(cottage, courtyard, 0.5, 1, 'spring', fresh, 'morning');
  assert.equal(cottage.porchDecorRig.seatingVariants.sage_bistro.visible, false);
  assert.equal(cottage.porchDecorRig.trimVariants.marigold_bunting.visible, false);

  let porchWorld = placeDecorItem(fresh, 'porch_seating', 'sage_bistro').nextWorld;
  porchWorld = placeDecorItem(porchWorld, 'porch_trim', 'marigold_bunting').nextWorld;
  updateWillowPrototypeMotion(cottage, courtyard, 1.2, 1, 'summer', porchWorld, 'golden');

  assert.equal(cottage.porchDecorRig.seatingVariants.sage_bistro.visible, true);
  assert.equal(cottage.porchDecorRig.seatingVariants.twilight_rocker.visible, false);
  assert.equal(cottage.porchDecorRig.trimVariants.marigold_bunting.visible, true);
  assert.equal(cottage.porchDecorRig.trimVariants.starlight_garland.visible, false);

  const box = new THREE.Box3().setFromObject(cottage.group);
  assert.ok(box.max.y <= 7.5 && box.min.y >= -0.35);

  cottage.porchDecorRig.dispose();
  palette.disposeAll();
});
