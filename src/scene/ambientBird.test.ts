import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildNeighborhoodBirdsRig,
  computeBirdCyclePose,
  createProceduralSongbird,
  NEIGHBORHOOD_BIRD_ANCHORS,
  SPECIES_PROFILES,
  type BirdCyclePose,
  type BirdSpecies,
} from './builders/ambientBird';
import { MaterialPalette } from './materials';
import { composeEnvironmentState } from '../game/environment';
import { createFreshWorldState } from '../game/storage';
import { EnvironmentVisualController } from './environmentRenderer';

test('procedural songbird builds all 5 species silhouettes with eyes, two-tract wings, and grounded feet at y = 0', () => {
  const palette = new MaterialPalette();
  const speciesList: BirdSpecies[] = ['wren', 'robin', 'finch', 'wagtail', 'sparrow'];

  for (const species of speciesList) {
    const bird = createProceduralSongbird({ species, palette, seed: 77 });
    assert.equal(bird.species, species);
    assert.equal(bird.eyes.length, 2, `${species} must expose 2 eye focus targets`);
    assert.equal(bird.wingLeft.children.length, 2, `${species} left wing must carry primary + covert tracts`);
    assert.equal(bird.wingRight.children.length, 2, `${species} right wing must carry primary + covert tracts`);

    // Feet sit grounded at y = 0 on perch
    const feetBox = new THREE.Box3().setFromObject(bird.feetGroup);
    assert.ok(
      feetBox.min.y >= -0.005 && feetBox.min.y <= 0.01,
      `${species} feet minY=${feetBox.min.y.toFixed(4)} must touch perch at y=0`,
    );

    // Folded pose vs open flight pose changes wing opening angle cleanly
    bird.pose(1.0, 0.0);
    const foldedYaw = bird.wingRight.rotation.y;
    const foldedFeetY = bird.feetGroup.position.y;
    bird.pose(1.0, 1.0);
    const openYaw = bird.wingRight.rotation.y;
    const openFeetY = bird.feetGroup.position.y;

    assert.notEqual(
      foldedYaw,
      openYaw,
      `${species} wings must sweep cleanly between folded (0) and open (1)`,
    );
    assert.ok(
      openFeetY > foldedFeetY,
      `${species} feet must tuck upward during open-wing flight`,
    );

    bird.dispose();
  }

  palette.disposeAll();
  assert.ok(SPECIES_PROFILES.wagtail.tailScale > SPECIES_PROFILES.wren.tailScale);
});

test('computeBirdCyclePose deterministically cycles perch -> anticipation -> brief flutter -> settle', () => {
  const out: BirdCyclePose = {
    flightWeight: 0,
    arcY: 0,
    arcZ: 0,
    crouchY: 0,
    feetTuck: 0,
    pitchTilt: 0,
  };

  // Mid-perch rest: zero flight lift, planted feet
  computeBirdCyclePose(3.0, 0, out);
  assert.equal(out.flightWeight, 0);
  assert.equal(out.arcY, 0);
  assert.equal(out.feetTuck, 0);

  // Mid-flutter arc: wings open, bird hovers within bounded <= 0.26m height, feet tuck
  computeBirdCyclePose(12.65, 0, out);
  assert.ok(out.flightWeight > 0.85, `expected open wings at arc apex, got ${out.flightWeight}`);
  assert.ok(out.arcY > 0.15 && out.arcY <= 0.25, `expected gentle arc height, got ${out.arcY}`);
  assert.ok(out.feetTuck > 0.5, `expected tucked feet in flight, got ${out.feetTuck}`);

  // Determinism: calling same second repeatedly produces identical pose (rate-independent)
  const snapshotA = { ...computeBirdCyclePose(12.2, 0.37, out) };
  const snapshotB = { ...computeBirdCyclePose(12.2, 0.37, out) };
  assert.deepEqual(snapshotA, snapshotB);
});

test('neighborhood birds rig mounts grounded Mirror Pond, Noticeboard & Bridge birds and obeys weather/dusk gating', () => {
  const palette = new MaterialPalette();
  const rig = buildNeighborhoodBirdsRig({ palette });

  assert.equal(rig.birdCount, 3);
  assert.equal(NEIGHBORHOOD_BIRD_ANCHORS.length, 3);
  assert.equal(rig.group.visible, false, 'starts hidden before first env tick');

  rig.update(1.5, true);
  assert.equal(rig.group.visible, true);

  for (let i = 0; i < rig.birds.length; i++) {
    const anchor = NEIGHBORHOOD_BIRD_ANCHORS[i];
    const bird = rig.birds[i];
    assert.ok(Math.abs(bird.root.position.x - anchor.x) < 1e-6);
    assert.ok(Math.abs(bird.root.position.y - anchor.y) < 1e-6);
    assert.ok(Math.abs(bird.root.position.z - anchor.z) < 1e-6);
  }

  // Controller wiring: sunlit morning turns neighborhood birds on; light_rain and dusk hide them
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#FAF5EC');
  const controller = new EnvironmentVisualController({
    scene,
    groundMat: new THREE.MeshStandardMaterial(),
    groveRig: {
      group: new THREE.Group(),
      crownBaseMat: new THREE.MeshStandardMaterial(),
      crownTopMat: new THREE.MeshStandardMaterial(),
    },
    hemiLight: new THREE.HemisphereLight(),
    sunLight: new THREE.DirectionalLight(),
    windowMaterials: [],
    lanternMat: new THREE.MeshStandardMaterial(),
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
    neighborhoodBirds: rig,
  });

  const base = createFreshWorldState();
  const clearMorning = { ...base, minuteOfDay: 540, weather: 'sunlit' as const };
  controller.update(composeEnvironmentState(clearMorning), clearMorning, { x: 0, z: 0 }, 1.2, 0.016);
  assert.equal(rig.group.visible, true, 'clear morning shows neighborhood birds');

  const rainyMorning = { ...clearMorning, weather: 'light_rain' as const };
  controller.update(composeEnvironmentState(rainyMorning), rainyMorning, { x: 0, z: 0 }, 2.0, 0.016);
  assert.equal(rig.group.visible, false, 'rain hides outdoor songbirds');

  const duskClear = { ...clearMorning, minuteOfDay: 1220 };
  controller.update(composeEnvironmentState(duskClear), duskClear, { x: 0, z: 0 }, 2.4, 0.016);
  assert.equal(rig.group.visible, false, 'dusk hides daytime songbirds');

  controller.dispose();
  rig.dispose();
  palette.disposeAll();
});
