import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ORCHARD_BUTTERFLY_ANCHORS,
  ORCHARD_SKEP_ANCHOR,
  ORCHARD_SONGBIRD_ANCHORS,
  buildOrchardAmbientExtras,
  buildOrchardMicroLife,
  type OrchardMicroLifeRig,
} from './builders/orchardMicroLife';
import { buildPlazaLampPostsBatch, PLAZA_LAMP_POSITIONS } from './builders/plazaLamps';
import { MaterialPalette } from './materials';
import { computeBirdCyclePose } from './builders/ambientBird';
import { ORCHARD_GATE, ORCHARD_TREES } from './builders/orchard';

const INACTIVE = { butterfliesActive: false, beesActive: false, windStrength: 0 } as const;
const ACTIVE = { butterfliesActive: true, beesActive: true, windStrength: 0.8 } as const;

function collectInstanced(group: THREE.Group): THREE.InstancedMesh[] {
  const out: THREE.InstancedMesh[] = [];
  group.traverse((child) => {
    if ((child as THREE.InstancedMesh).isInstancedMesh) out.push(child as THREE.InstancedMesh);
  });
  return out;
}

function assertFiniteMatrices(mesh: THREE.InstancedMesh, label: string) {
  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    assert.ok(
      Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z),
      `${label}[${i}] position must stay finite`,
    );
    assert.ok(
      scale.x > 0.2 && scale.x < 2.5,
      `${label}[${i}] scale ${scale.x} must stay in the hand-tuned band`,
    );
  }
}

test('orchard micro-life rig builds pooled instanced meshes with blossom anchors', () => {
  const rig: OrchardMicroLifeRig = buildOrchardMicroLife({ isSoftwareGl: true });
  assert.equal(rig.butterflyCount, 3, 'software GL caps butterflies at 3');
  assert.equal(rig.beeCount, 2, 'software GL caps bees at 2');

  const meshes = collectInstanced(rig.group);
  assert.equal(meshes.length, 4, 'wingsL + wingsR + bodies + bees');
  assert.equal(meshes.filter((m) => m.count === rig.butterflyCount).length, 3);
  assert.equal(meshes.filter((m) => m.count === rig.beeCount).length, 1);

  // All butterfly anchors sit inside the orchard landmark district (north meadow)
  // and hug an orchard fixture: a crabapple crown, the gate arch, the bench or the skep.
  const orchardFixtures: Array<{ x: number; z: number }> = [
    ...ORCHARD_TREES.map((t) => ({ x: t.x, z: t.z })),
    { x: ORCHARD_GATE.x, z: ORCHARD_GATE.z },
    { x: -11.0, z: -20.6 }, // seat_orchard_bench obstacle
    { x: ORCHARD_SKEP_ANCHOR.x, z: ORCHARD_SKEP_ANCHOR.z },
  ];
  for (const anchor of ORCHARD_BUTTERFLY_ANCHORS) {
    assert.ok(anchor.z < -13.5, `anchor ${anchor.x},${anchor.z} must live in the north orchard`);
    const nearestFixture = orchardFixtures.reduce(
      (best, f) => Math.min(best, Math.hypot(anchor.x - f.x, anchor.z - f.z)),
      Infinity,
    );
    assert.ok(
      nearestFixture < 2.2,
      `anchor ${anchor.x},${anchor.z} must hug an orchard fixture (${nearestFixture.toFixed(2)})`,
    );
  }
  // The skep anchor mirrors the orchard builder's skep position
  assert.equal(ORCHARD_SKEP_ANCHOR.x, 4.9);
  assert.equal(ORCHARD_SKEP_ANCHOR.z, -16.3);

  rig.dispose();
});

test('butterfly and bee motion stays finite, anchored and weather-gated', () => {
  const rig: OrchardMicroLifeRig = buildOrchardMicroLife({ isSoftwareGl: false });

  // Inactive: everything hidden
  rig.update(0.5, INACTIVE);
  assert.equal(rig.group.visible, false);
  for (const mesh of collectInstanced(rig.group)) {
    assert.equal(mesh.visible, false);
  }

  // Active: motion runs, positions stay near their anchors, no NaN
  rig.group.visible = true;
  rig.update(1.0, ACTIVE);
  const meshes = collectInstanced(rig.group);
  const bodies = meshes.find((m) => m.count === rig.butterflyCount)!;
  const bees = meshes.find((m) => m.count === rig.beeCount)!;
  assertFiniteMatrices(bodies, 'butterflyBody');
  assertFiniteMatrices(bees, 'bee');

  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  for (let i = 0; i < bodies.count; i++) {
    bodies.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    const anchor = ORCHARD_BUTTERFLY_ANCHORS[i % ORCHARD_BUTTERFLY_ANCHORS.length];
    const drift = Math.hypot(pos.x - anchor.x, pos.z - anchor.z);
    assert.ok(
      drift < anchor.r * 1.35 + 0.75,
      `butterfly ${i} wandered ${drift.toFixed(2)} from its blossom anchor`,
    );
    assert.ok(pos.y > 0.3 && pos.y < 2.4, `butterfly ${i} hover height ${pos.y} out of band`);
  }
  for (let i = 0; i < bees.count; i++) {
    bees.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    const drift = Math.hypot(pos.x - ORCHARD_SKEP_ANCHOR.x, pos.z - ORCHARD_SKEP_ANCHOR.z);
    assert.ok(drift < 1.15, `bee ${i} strayed ${drift.toFixed(2)} from the skep`);
    assert.ok(pos.y > 0.5 && pos.y < 1.6, `bee ${i} altitude ${pos.y} out of skep band`);
  }

  // Per-blossom tint: left wings carry instance colors
  const wingsL = meshes.find(
    (mesh) => mesh.count === rig.butterflyCount && mesh !== bodies && mesh !== bees,
  )!;
  assert.ok(wingsL.instanceColor, 'butterfly wings must carry blossom tints');

  rig.dispose();
});

test('wind strength only modulates drift speed, never leaves the anchor bounds', () => {
  const rig: OrchardMicroLifeRig = buildOrchardMicroLife({ isSoftwareGl: false });
  rig.group.visible = true;

  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const bodies = collectInstanced(rig.group).find((mesh) => mesh.count === rig.butterflyCount)!;

  rig.update(2.5, { butterfliesActive: true, beesActive: false, windStrength: 0 });
  for (let i = 0; i < bodies.count; i++) {
    bodies.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    const anchor = ORCHARD_BUTTERFLY_ANCHORS[i % ORCHARD_BUTTERFLY_ANCHORS.length];
    const drift = Math.hypot(pos.x - anchor.x, pos.z - anchor.z);
    assert.ok(drift < anchor.r * 1.2 + 0.6, `calm-air butterfly ${i} still anchored`);
  }

  rig.update(2.5, { butterfliesActive: true, beesActive: false, windStrength: 1 });
  for (let i = 0; i < bodies.count; i++) {
    bodies.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    const anchor = ORCHARD_BUTTERFLY_ANCHORS[i % ORCHARD_BUTTERFLY_ANCHORS.length];
    const drift = Math.hypot(pos.x - anchor.x, pos.z - anchor.z);
    assert.ok(drift < anchor.r * 1.5 + 0.9, `brisk-breeze butterfly ${i} still anchored`);
  }

  rig.dispose();
});

test('Milestone 3 Build 2: orchard ambient extras mount 3 songbirds at anchors and bound seasonal blossom/leaf drift', () => {
  const softRig = buildOrchardAmbientExtras({ isSoftwareGl: true });
  assert.equal(softRig.birdCount, ORCHARD_SONGBIRD_ANCHORS.length);
  assert.equal(softRig.birdCount, 3);
  assert.equal(softRig.driftCount, 10, 'software GL caps drift petals at 10');

  // Active spring daytime: both songbirds and petal drift visible & bounded in north orchard
  softRig.update(1.4, {
    songbirdsActive: true,
    driftActive: true,
    season: 'spring',
    windStrength: 0.6,
  });
  assert.equal(softRig.group.visible, true);
  const driftMesh = collectInstanced(softRig.group)[0];
  assert.ok(driftMesh, 'expected single InstancedMesh for seasonal blossom/leaf drift');
  assert.equal(driftMesh.visible, true);
  assertFiniteMatrices(driftMesh, 'blossomDrift');

  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  for (let i = 0; i < driftMesh.count; i++) {
    driftMesh.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    assert.ok(pos.z < -13.5, `petal ${i} drifted outside orchard (z=${pos.z})`);
    assert.ok(pos.y >= 0.15 && pos.y <= 3.6, `petal ${i} y=${pos.y} outside canopy-to-ground band`);
  }

  // Winter hides drift even when songbirds stay perched
  softRig.update(2.2, {
    songbirdsActive: true,
    driftActive: false,
    season: 'winter',
    windStrength: 0.4,
  });
  assert.equal(softRig.group.visible, true);
  assert.equal(driftMesh.visible, false);

  // Rainy / dusk disables both
  softRig.update(2.8, {
    songbirdsActive: false,
    driftActive: false,
    season: 'autumn',
    windStrength: 0.5,
  });
  assert.equal(softRig.group.visible, false);

  softRig.dispose();
});

test('animate-procedural-birds: orchard songbirds mount articulated rigs and transition between perch and wing-open flutter', () => {
  const rig = buildOrchardAmbientExtras({ isSoftwareGl: false });
  const songbirds = rig.songbirds!;
  assert.equal(songbirds.length, ORCHARD_SONGBIRD_ANCHORS.length);
  for (let i = 0; i < songbirds.length; i++) {
    const bird = songbirds[i];
    const anchor = ORCHARD_SONGBIRD_ANCHORS[i];
    assert.equal(bird.eyes.length, 2, 'each articulated songbird has two eyes');
    assert.equal(bird.species, anchor.species, 'species matches authored anchor');
    // Boolean-form containment check: avoid assert.equal on THREE object graphs
    // (structural diffing cyclic scene graphs on failure is prohibitively expensive).
    assert.ok(
      bird.root.parent !== null && bird.root.parent !== undefined && bird.root.parent.parent === rig.group,
      'bird root parented under the extras rig group wrapper',
    );
    const anchorNode = rig.group.getObjectByName(`orchard_songbird_${anchor.id}`);
    assert.ok(anchorNode === bird.root, 'bird mounted under its named anchor node inside the rig group');
  }

  // Explicit flightWeight pose contrast: folded wings (fw = 0) yaw tightly
  // against the flanks; open flight (fw = 1) sweeps both tracts out.
  const sampleBird = songbirds[0];
  sampleBird.pose(0, 0);
  const foldedYaw = Math.abs(sampleBird.wingLeft.rotation.y);
  assert.ok(foldedYaw > 1.2, `wings fold snugly at rest (|yaw|=${foldedYaw.toFixed(3)})`);
  assert.equal(sampleBird.bodyGroup.position.y, 0, 'no lift while perched');

  sampleBird.pose(1.0, 1.0);
  const openYaw = Math.abs(sampleBird.wingLeft.rotation.y);
  assert.ok(openYaw < 0.2, `wings sweep open in flight pose (|yaw|=${openYaw.toFixed(3)})`);

  // Deterministic autonomous cycle: mid-flutter window lifts the body and
  // opens the wings; outside the window the bird sits fully perched.
  const flutterPose = computeBirdCyclePose(8.0, 0.3, {
    flightWeight: 0, arcY: 0, arcZ: 0, crouchY: 0, feetTuck: 0, pitchTilt: 0,
  });
  assert.ok(flutterPose.arcY > 0.2, `flutter window lifts the body (arcY=${flutterPose.arcY.toFixed(3)})`);
  assert.ok(flutterPose.flightWeight > 0.9, 'flutter window opens the wings');
  const perchedPose = computeBirdCyclePose(2, 0.3, {
    flightWeight: 0, arcY: 0, arcZ: 0, crouchY: 0, feetTuck: 0, pitchTilt: 0,
  });
  assert.equal(perchedPose.flightWeight, 0, 'outside the flutter window wings stay folded');
  assert.equal(perchedPose.arcY, 0, 'outside the flutter window the body stays grounded');

  // Root anchors stay grounded while the cycle animates internally: only the
  // bodyGroup lifts (<= 0.24 m flutter arc), never the mounted root.
  rig.update(1.0, { songbirdsActive: true, driftActive: false, season: 'spring', windStrength: 0.3 });
  assert.equal(rig.group.visible, true, 'active rig becomes visible');
  for (let i = 0; i < songbirds.length; i++) {
    assert.ok(Math.abs(songbirds[i].root.position.y - ORCHARD_SONGBIRD_ANCHORS[i].y) < 1e-9, `bird ${i} root stays pinned during flutter`);
  }

  rig.update(2.8, { songbirdsActive: false, driftActive: false, season: 'autumn', windStrength: 0.5 });
  assert.equal(rig.group.visible, false, 'inactive rig hides the birds');

  rig.dispose();
});

test('threejs-resources: plaza lamp posts pack 20 meshes into 3 BatchedMesh draw calls', () => {
  const dummyTex = new THREE.Texture();
  const lanternMat = new THREE.MeshStandardMaterial({ color: '#FFE6A3' });

  const rig = buildPlazaLampPostsBatch({ palette: new MaterialPalette(), shadowTex: dummyTex, lanternMat });
  assert.equal(rig.lampCount, PLAZA_LAMP_POSITIONS.length, 'one batched lamp per authored plaza position');
  assert.equal(rig.lampCount * 5, 20, '20 individual meshes packed into 3 batched draw calls');

  const batches: THREE.BatchedMesh[] = [];
  rig.group.traverse((obj) => {
    if ((obj as THREE.BatchedMesh).isBatchedMesh) batches.push(obj as THREE.BatchedMesh);
  });
  assert.equal(batches.length, 3, 'expected 3 BatchedMesh containers (stone, iron, bulb)');

  const instanceCounts = batches.map((b) => b.instanceCount).sort((a, b) => a - b);
  assert.deepEqual(
    instanceCounts,
    [PLAZA_LAMP_POSITIONS.length, PLAZA_LAMP_POSITIONS.length, PLAZA_LAMP_POSITIONS.length * 3],
    'stone (4), bulb (4), and mixed-geometry iron posts+collars+caps (12) batched accurately',
  );
  for (const batch of batches) {
    assert.ok(batch.boundingBox && !batch.boundingBox.isEmpty(), 'boundingBox computed');
    assert.ok(batch.boundingSphere && batch.boundingSphere.radius > 0, 'boundingSphere computed');
  }

  rig.dispose();
  dummyTex.dispose();
  lanternMat.dispose();
});

