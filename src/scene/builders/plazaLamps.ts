/**
 * Plaza Lamp Posts Batched Rig — skill: threejs-resources
 * (`docs/research/compatible-threejs-resources.md` Recommendation #1)
 *
 * Replaces 4 × 5 = 20 individual plaza lamp-post mesh draw calls with 3
 * `THREE.BatchedMesh` draw calls (one per material: limestone plinths,
 * wrought-iron posts/collars/caps, and shared dusk-emissive glass bulbs).
 *
 * Software-WebGL safe: `BatchedMesh` is built into Three.js 0.187 and falls
 * back to multi-draw emulation automatically when `WEBGL_multi_draw` is absent.
 * Preserves the shared `lanternMat` reference so `EnvironmentVisualController`
 * drives golden/dusk lantern glow with zero changes.
 */
import * as THREE from 'three';
import type { MaterialPalette } from '../materials';
import { STORYBOOK_PALETTE } from '../materials';
import { addStaticContactShadow } from '../contactShadows';

export const PLAZA_LAMP_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [-6.2, -5.2],
  [6.2, -5.2],
  [-6.2, 6.2],
  [6.2, 6.2],
] as const;

export interface PlazaLampsBatchRig {
  group: THREE.Group;
  readonly lampCount: number;
  readonly plinthBatch: THREE.BatchedMesh;
  readonly ironBatch: THREE.BatchedMesh;
  readonly bulbBatch: THREE.BatchedMesh;
  dispose(): void;
}

function geometryStats(geos: readonly THREE.BufferGeometry[]): {
  maxVertices: number;
  maxIndices: number;
} {
  let maxVertices = 0;
  let maxIndices = 0;
  for (const g of geos) {
    maxVertices += g.attributes.position.count;
    maxIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  return { maxVertices, maxIndices };
}

export function buildPlazaLampPostsBatch(opts: {
  palette: MaterialPalette;
  shadowTex: THREE.Texture;
  lanternMat: THREE.MeshStandardMaterial;
  castShadow?: boolean;
}): PlazaLampsBatchRig {
  const { palette, shadowTex, lanternMat, castShadow = true } = opts;
  const group = new THREE.Group();
  group.name = 'plaza_lamps_batched';

  const lampStoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.88, 0.02);
  const lampIronMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);

  // Authored lamp sub-geometries (all indexed CylinderGeometry / ConeGeometry with
  // matching position + normal + uv layout required by THREE.BatchedMesh)
  const plinthGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.28, 8);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.1, 2.58, 8);
  const collarGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.09, 6);
  const bulbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.24, 6);
  const capGeo = new THREE.ConeGeometry(0.22, 0.16, 6);

  const count = PLAZA_LAMP_POSITIONS.length;

  const plinthStats = geometryStats([plinthGeo]);
  const plinthBatch = new THREE.BatchedMesh(
    count,
    plinthStats.maxVertices,
    plinthStats.maxIndices,
    lampStoneMat,
  );
  plinthBatch.name = 'plaza_lamps_plinth_batch';
  const plinthGeoId = plinthBatch.addGeometry(plinthGeo);

  const ironStats = geometryStats([postGeo, collarGeo, capGeo]);
  const ironBatch = new THREE.BatchedMesh(
    count * 3,
    ironStats.maxVertices,
    ironStats.maxIndices,
    lampIronMat,
  );
  ironBatch.name = 'plaza_lamps_iron_batch';
  ironBatch.castShadow = castShadow;
  const postGeoId = ironBatch.addGeometry(postGeo);
  const collarGeoId = ironBatch.addGeometry(collarGeo);
  const capGeoId = ironBatch.addGeometry(capGeo);

  const bulbStats = geometryStats([bulbGeo]);
  const bulbBatch = new THREE.BatchedMesh(
    count,
    bulbStats.maxVertices,
    bulbStats.maxIndices,
    lanternMat,
  );
  bulbBatch.name = 'plaza_lamps_bulb_batch';
  const bulbGeoId = bulbBatch.addGeometry(bulbGeo);

  const mat4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const [lx, lz] = PLAZA_LAMP_POSITIONS[i];

    // Grounded contact shadow disc (batched into ContactShadowBatch at mount flush)
    const shadowAnchor = new THREE.Group();
    shadowAnchor.position.set(lx, 0, lz);
    addStaticContactShadow(shadowAnchor, shadowTex, 0.95, 0.95, 0.42, 0.018);
    group.add(shadowAnchor);

    const plinthId = plinthBatch.addInstance(plinthGeoId);
    mat4.makeTranslation(lx, 0.14, lz);
    plinthBatch.setMatrixAt(plinthId, mat4);

    const postId = ironBatch.addInstance(postGeoId);
    mat4.makeTranslation(lx, 1.56, lz);
    ironBatch.setMatrixAt(postId, mat4);

    const collarId = ironBatch.addInstance(collarGeoId);
    mat4.makeTranslation(lx, 2.86, lz);
    ironBatch.setMatrixAt(collarId, mat4);

    const capId = ironBatch.addInstance(capGeoId);
    mat4.makeTranslation(lx, 3.2, lz);
    ironBatch.setMatrixAt(capId, mat4);

    const bulbId = bulbBatch.addInstance(bulbGeoId);
    mat4.makeTranslation(lx, 3.01, lz);
    bulbBatch.setMatrixAt(bulbId, mat4);
  }

  plinthBatch.computeBoundingBox();
  plinthBatch.computeBoundingSphere();
  ironBatch.computeBoundingBox();
  ironBatch.computeBoundingSphere();
  bulbBatch.computeBoundingBox();
  bulbBatch.computeBoundingSphere();

  group.add(plinthBatch, ironBatch, bulbBatch);

  return {
    group,
    lampCount: count,
    plinthBatch,
    ironBatch,
    bulbBatch,
    dispose() {
      plinthGeo.dispose();
      postGeo.dispose();
      collarGeo.dispose();
      bulbGeo.dispose();
      capGeo.dispose();
      plinthBatch.dispose();
      ironBatch.dispose();
      bulbBatch.dispose();
      group.clear();
    },
  };
}
