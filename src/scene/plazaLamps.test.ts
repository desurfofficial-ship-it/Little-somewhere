import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildPlazaLampPostsBatch,
  PLAZA_LAMP_POSITIONS,
} from './builders/plazaLamps';
import { staticContactShadows } from './contactShadows';
import { MaterialPalette } from './materials';

test('plaza lamps batch collapses 4 mixed-geometry lamp posts into 3 THREE.BatchedMesh draws', () => {
  staticContactShadows.dispose();
  const palette = new MaterialPalette();
  const shadowTex = new THREE.Texture();
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#FFE6A3',
    emissive: new THREE.Color('#FFAA3B'),
    emissiveIntensity: 0.22,
    roughness: 0.2,
  });

  const rig = buildPlazaLampPostsBatch({
    palette,
    shadowTex,
    lanternMat,
    castShadow: true,
  });

  assert.equal(rig.lampCount, PLAZA_LAMP_POSITIONS.length);
  assert.equal(rig.plinthBatch.isBatchedMesh, true);
  assert.equal(rig.ironBatch.isBatchedMesh, true);
  assert.equal(rig.bulbBatch.isBatchedMesh, true);

  assert.equal(rig.plinthBatch.instanceCount, 4, '4 stone plinths batched into 1 draw call');
  assert.equal(rig.ironBatch.instanceCount, 12, '4×(post+collar+cap) = 12 iron pieces batched into 1 draw call');
  assert.equal(rig.bulbBatch.instanceCount, 4, '4 emissive bulbs batched into 1 draw call');
  assert.equal(rig.ironBatch.castShadow, true, 'iron posts cast shadows when enabled');
  assert.equal(rig.bulbBatch.material, lanternMat, 'bulb batch shares dusk-reactive lanternMat');

  // Verify bulb instance matrices land at each authored plaza lamp coordinate
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  for (let i = 0; i < PLAZA_LAMP_POSITIONS.length; i++) {
    const [lx, lz] = PLAZA_LAMP_POSITIONS[i];
    rig.bulbBatch.getMatrixAt(i, mat);
    mat.decompose(pos, quat, scale);
    assert.ok(Math.abs(pos.x - lx) < 1e-5);
    assert.ok(Math.abs(pos.y - 3.01) < 1e-5);
    assert.ok(Math.abs(pos.z - lz) < 1e-5);
  }

  // Ensure all 4 contact shadow discs flush cleanly into staticContactShadows and reset afterward
  staticContactShadows.flush(rig.group);
  assert.equal(staticContactShadows.instancedDiscCount, 4);
  staticContactShadows.dispose();

  rig.dispose();
  lanternMat.dispose();
  shadowTex.dispose();
  palette.disposeAll();
});
