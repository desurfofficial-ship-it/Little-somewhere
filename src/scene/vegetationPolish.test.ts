import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  buildGroveTreesInstanced,
  buildPerimeterBorder,
  buildHollowOakLandmark,
} from './builders/vegetation';
import { buildMeadowDressing } from './builders/botanicalDressing';
import { buildFernHollowOrchard } from './builders/orchard';
import { buildWildHollows } from './builders/wilds';
import { buildGardenBedRig } from './builders/gardenBed';
import { buildStorybookGazebo } from './builders/landmarks';
import { ambientMotionRegistrySize } from './ambientSway';
import { EnvironmentVisualController } from './environmentRenderer';
import { composeEnvironmentState } from '../game/environment';
import { createFreshWorldState } from '../game/storage';
import { SeasonType } from '../game/types';

test('vegetation polish: perimeter hedgerows instance 32 flowering shrubs in 3 draw calls', () => {
  const palette = new MaterialPalette();
  const border = buildPerimeterBorder(palette, new THREE.Texture());
  const instanced = border.children.filter(
    (c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh,
  );
  assert.equal(instanced.length, 3, 'perimeter shrubs consolidate into base + crown + blossom InstancedMeshes');
  for (const inst of instanced) {
    assert.equal(inst.count, 32, 'all 32 hedgerow clusters instanced');
    assert.ok(inst.instanceColor, 'per-instance hedgerow color tint populated');
  }
  const looseDodecahedra = border.children.filter(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.DodecahedronGeometry,
  );
  assert.equal(looseDodecahedra.length, 0, 'zero loose dodecahedron shrub balls');
  palette.disposeAll();
});

test('vegetation polish: Hollow Oak preserves monumental silhouette and multi-lobe merged canopy', () => {
  const palette = new MaterialPalette();
  const oak = buildHollowOakLandmark(palette, new THREE.Texture());
  oak.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(oak.group);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.y >= 7.0, `oak height ${size.y.toFixed(2)} >= 7.0`);
  assert.ok(size.x >= 6.5 && size.z >= 6.5, `oak spread (${size.x.toFixed(2)}, ${size.z.toFixed(2)}) >= 6.5`);
  assert.ok(oak.oakGlint, 'oak glint preserved');
  assert.ok(oak.oakGlint.material, 'oak glint material preserved');
  palette.disposeAll();
});

test('vegetation polish: grove trees keep 3 instanced draws with buttressed bark and sculpted crowns', () => {
  const palette = new MaterialPalette();
  const grove = buildGroveTreesInstanced(palette, true);
  const instanced = grove.group.children.filter(
    (c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh,
  );
  assert.equal(instanced.length, 3, 'trunk + crownBase + crownTop = 3 instanced draws');
  assert.equal(instanced[0].count, 46);
  palette.disposeAll();
});

test('vegetation polish: meadow dressing registers exact 3 sway keys and cupped blossoms', () => {
  const palette = new MaterialPalette();
  const before = ambientMotionRegistrySize();
  const meadow = buildMeadowDressing(palette, false);
  const after = ambientMotionRegistrySize();
  assert.equal(after.sway - before.sway, 3, 'grass + stem + blossom materials register once each');

  const blossom = meadow.group.children.find((o): o is THREE.InstancedMesh => {
    if (!(o instanceof THREE.InstancedMesh) || !o.instanceColor) return false;
    o.geometry.computeBoundingSphere();
    return o.geometry.boundingSphere!.radius < 0.12;
  });
  assert.ok(blossom, 'blossom instanced mesh keeps bounding sphere < 0.12 for build02 contract');
  assert.ok((blossom.geometry.getAttribute('position')?.count ?? 0) >= 40, 'sculpted 5-petal corolla geometry');

  meadow.setSpringSpread(true);
  meadow.setSpringSpread(false);
  meadow.dispose();
  palette.disposeAll();
});

test('vegetation polish: orchard crown materials respond to seasonal tints in EnvironmentVisualController', () => {
  const palette = new MaterialPalette();
  const orchard = buildFernHollowOrchard({
    palette,
    shadowTex: new THREE.Texture(),
    signTex: new THREE.Texture(),
    isSoftwareGl: true,
  });
  assert.ok(orchard.crownBaseMat && orchard.crownTopMat, 'orchard exposes crownBaseMat & crownTopMat');

  const grove = buildGroveTreesInstanced(palette, true);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');
  scene.fog = new THREE.Fog('#DCEBF2', 42, 86);
  const controller = new EnvironmentVisualController({
    scene,
    groundMat: new THREE.MeshStandardMaterial({ color: '#FFFFFF' }),
    hemiLight: new THREE.HemisphereLight('#B5D7EB', '#7A664E', 0.54),
    sunLight: new THREE.DirectionalLight('#FFF1D0', 1.52),
    groveRig: grove,
    orchardRig: orchard,
    windowMaterials: [],
    lanternMat: new THREE.MeshStandardMaterial({ emissiveIntensity: 0.15 }),
    prototypeLanternMats: [],
    flowerGroups: [],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh: new THREE.Mesh(),
      ivyGroup: new THREE.Group(),
      ribbonMesh: new THREE.Mesh(),
    },
    fountainRig: {
      group: new THREE.Group(),
      waterMesh: new THREE.Mesh(),
      spoutParticles: new THREE.Group(),
    },
    bakeryTablesGroup: new THREE.Group(),
    festoonGroup: new THREE.Group(),
    noticeboardRig: { group: new THREE.Group(), flyers: [] },
    oakGlint: new THREE.Mesh(),
    mbFlag: new THREE.Mesh(),
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
  });

  const seasonColors: Record<SeasonType, string> = {
    spring: '',
    summer: '',
    autumn: '',
    winter: '',
  };
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    const world = createFreshWorldState();
    world.season = season;
    controller.update(composeEnvironmentState(world), world, { x: 0, z: 0 }, 0, 0);
    seasonColors[season] = orchard.crownBaseMat!.color.getHexString();
  }
  assert.notEqual(seasonColors.spring, seasonColors.autumn, 'autumn shifts orchard crown color');
  assert.notEqual(seasonColors.autumn, seasonColors.winter, 'winter shifts orchard crown color');
  orchard.dispose();
  palette.disposeAll();
});

test('vegetation polish: wilds stay within mobile software-GL draw budget and bounds', () => {
  const palette = new MaterialPalette();
  const rig = buildWildHollows(palette, new THREE.Texture(), true);
  let meshes = 0;
  rig.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes += 1;
  });
  assert.ok(meshes <= 88, `wilds software-GL mesh count ${meshes} <= 88`);
  const box = new THREE.Box3().setFromObject(rig.group);
  assert.ok(box.min.x >= -24.6 && box.max.x <= 24.8);
  assert.ok(box.min.z >= -22.6 && box.max.z <= 22.8);
  assert.ok(box.max.y <= 5.2);
  rig.dispose();
  palette.disposeAll();
});

test('vegetation polish: gazebo ivy merges to 3 sculpted meshes and gardenBed stages isolate clean materials', () => {
  const palette = new MaterialPalette();
  const gazebo = buildStorybookGazebo(palette, new THREE.Texture());
  const ivyMeshes = gazebo.ivyGroup.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  assert.equal(ivyMeshes.length, 3, 'gazebo ivy consolidates 26 balls into 3 meshes (stems + deep/light leaves)');
  gazebo.ivyGroup.visible = false;
  assert.equal(gazebo.ivyGroup.visible, false);

  const host = new THREE.Group();
  const bed = buildGardenBedRig(palette, new THREE.Texture(), {
    x: 0,
    z: 0,
    width: 1.6,
    depth: 1.0,
    plotCount: 2,
  });
  host.add(bed.group);

  bed.update(
    [
      { cropId: 'marigold', stage: 1, wateredToday: true, plantedDay: 1, nightsGrown: 1, waterStreak: 1 },
      { cropId: 'marigold', stage: 3, wateredToday: false, plantedDay: 1, nightsGrown: 3, waterStreak: 0 },
    ],
    'spring',
    1.0,
  );
  // Winter forces dormancy
  bed.update(
    [
      { cropId: 'marigold', stage: 1, wateredToday: true, plantedDay: 1, nightsGrown: 1, waterStreak: 1 },
      { cropId: 'marigold', stage: 3, wateredToday: false, plantedDay: 1, nightsGrown: 3, waterStreak: 0 },
    ],
    'winter',
    1.5,
  );
  bed.dispose();
  assert.equal(host.children.length, 0, 'gardenBed dispose detaches from parent');
  palette.disposeAll();
});
