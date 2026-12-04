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

  const box = new THREE.Box3().setFromObject(rig.group);
  assert.ok(box.min.y >= -0.35 && box.max.y <= 3.6, `Interior box height escaped bounds: ${box.max.y}`);
  assert.ok(box.min.x >= -5.85 && box.max.x <= 5.85);
  assert.ok(box.min.z >= -4.2 && box.max.z <= 4.2);

  const visibleBox = new THREE.Box3();
  const childBox = new THREE.Box3();
  const proxySet = new Set<THREE.Object3D>(rig.hitProxies);
  rig.group.updateMatrixWorld(true);
  rig.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible || proxySet.has(m)) return;
    childBox.setFromObject(m);
    visibleBox.union(childBox);
  });
  assert.ok(visibleBox.min.x >= -5.6 && visibleBox.max.x <= 5.6);
  assert.ok(visibleBox.min.z >= -4.2 && visibleBox.max.z <= 4.2);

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

  // Herb Terrace & Copper Watering Can must never obstruct the porch doorway opening (|z| < 0.78 on step/deck approach)
  const herbWorld = placeDecorItem(
    { ...fresh, dailyActivities: { ...fresh.dailyActivities!, cottagePlanterTendedToday: true } },
    'porch_seating',
    'herb_planter_porch',
  ).nextWorld;
  updateWillowPrototypeMotion(cottage, courtyard, 1.4, 1, 'spring', herbWorld, 'morning');
  cottage.porchDecorRig.seatingVariants.herb_planter_porch.updateMatrixWorld(true);
  const herbMeshBox = new THREE.Box3();
  cottage.porchDecorRig.seatingVariants.herb_planter_porch.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      herbMeshBox.setFromObject(obj);
      const inDoorwayPath =
        herbMeshBox.max.x > 2.4 && herbMeshBox.max.z > -0.75 && herbMeshBox.min.z < 0.75;
      assert.equal(
        inDoorwayPath,
        false,
        `Porch herb mesh overlaps doorway step corridor: x=${herbMeshBox.min.x.toFixed(2)}..${herbMeshBox.max.x.toFixed(2)}, z=${herbMeshBox.min.z.toFixed(2)}..${herbMeshBox.max.z.toFixed(2)}`,
      );
    }
  });

  cottage.porchDecorRig.dispose();
  palette.disposeAll();
});

test('every non-default catalog item has a matching 3D variant group in interior or porch decor rig', async () => {
  const { DECOR_CATALOG, DECOR_SLOT_MAP } = await import('../game/decorating');
  const palette = new MaterialPalette();
  const rig = buildWillowCottageInterior(palette, new THREE.Texture());
  const ctx = {
    palette,
    shadowTex: new THREE.Texture(),
    terracottaRoofTex: new THREE.Texture(),
    windowMaterials: [] as THREE.MeshStandardMaterial[],
    lanternMaterials: [] as THREE.MeshStandardMaterial[],
    flowerGroups: [] as THREE.Group[],
  };
  const cottage = buildWillowStepCottage(ctx);

  const interiorMapBySlot: Record<string, Record<string, THREE.Group>> = {
    rug_style: rig.decorRig.rugVariants,
    bedding_style: rig.decorRig.beddingVariants,
    reading_corner: rig.decorRig.cornerVariants,
    table_dressing: rig.decorRig.tableVariants,
    ambient_lamp: rig.decorRig.lampVariants,
    north_wall_art: rig.decorRig.northArtVariants,
    west_wall_curtains: rig.decorRig.curtainVariants,
  };
  const porchMapBySlot: Record<string, Record<string, THREE.Group>> = {
    porch_seating: cottage.porchDecorRig.seatingVariants,
    porch_trim: cottage.porchDecorRig.trimVariants,
  };

  for (const item of DECOR_CATALOG) {
    const slot = DECOR_SLOT_MAP[item.slotId];
    if (item.id === slot.defaultItemId) continue;
    const map = item.zone === 'interior' ? interiorMapBySlot[item.slotId] : porchMapBySlot[item.slotId];
    assert.ok(map?.[item.id], `Missing 3D variant group for catalog item ${item.slotId}:${item.id}`);
  }

  rig.dispose();
  cottage.porchDecorRig.dispose();
  palette.disposeAll();
});
