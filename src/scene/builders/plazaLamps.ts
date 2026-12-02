/**
 * Plaza Lamp Posts — BatchedMesh Pilot (docs/research/compatible-threejs-resources.md)
 *
 * Replaces 4×5 = 20 individual Three.js Mesh draws and 20 duplicate geometries
 * with 3 THREE.BatchedMesh containers (1 stone, 1 mixed-geometry iron, 1 lantern bulb),
 * preserving exact geometry silhouettes, shadow casting, and static contact shadows.
 */
import * as THREE from 'three';
import { addStaticContactShadow } from '../contactShadows';

export const PLAZA_LAMP_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [-6.2, -5.2],
  [6.2, -5.2],
  [-6.2, 6.2],
  [6.2, 6.2],
];

export interface PlazaLampsRig {
  group: THREE.Group;
  readonly drawCallCount: number;
  dispose(): void;
}

function geoVertexCount(g: THREE.BufferGeometry): number {
  return g.attributes.position.count;
}

function geoIndexCount(g: THREE.BufferGeometry): number {
  return g.index ? g.index.count : g.attributes.position.count;
}

export function buildPlazaLampsBatched(
  shadowTex: THREE.Texture,
  lampStoneMat: THREE.Material,
  lampIronMat: THREE.Material,
  lanternMat: THREE.Material,
): PlazaLampsRig {
  const group = new THREE.Group();
  group.name = 'plaza_lamps_batched';

  const plinthGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.28, 8);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.1, 2.58, 8);
  const collarGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.09, 6);
  const capGeo = new THREE.ConeGeometry(0.22, 0.16, 6);
  const bulbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.24, 6);

  const count = PLAZA_LAMP_POSITIONS.length;

  // 1. Limestone plinths (1 geometry × 4 instances = 1 draw)
  const stoneBatch = new THREE.BatchedMesh(
    count,
    geoVertexCount(plinthGeo),
    geoIndexCount(plinthGeo),
    lampStoneMat,
  );
  const plinthGeoId = stoneBatch.addGeometry(plinthGeo);

  // 2. Wrought-iron posts + collars + caps (3 distinct geometries × 4 lamps = 12 instances in 1 draw)
  const ironGeos = [postGeo, collarGeo, capGeo];
  const ironMaxVerts = ironGeos.reduce((sum, g) => sum + geoVertexCount(g), 0);
  const ironMaxIndices = ironGeos.reduce((sum, g) => sum + geoIndexCount(g), 0);
  const ironBatch = new THREE.BatchedMesh(
    count * 3,
    ironMaxVerts,
    ironMaxIndices,
    lampIronMat,
  );
  ironBatch.castShadow = true;
  const postGeoId = ironBatch.addGeometry(postGeo);
  const collarGeoId = ironBatch.addGeometry(collarGeo);
  const capGeoId = ironBatch.addGeometry(capGeo);

  // 3. Emissive lantern glass bulbs (1 geometry × 4 instances = 1 draw)
  const bulbBatch = new THREE.BatchedMesh(
    count,
    geoVertexCount(bulbGeo),
    geoIndexCount(bulbGeo),
    lanternMat,
  );
  const bulbGeoId = bulbBatch.addGeometry(bulbGeo);

  const mat4 = new THREE.Matrix4();

  for (const [lx, lz] of PLAZA_LAMP_POSITIONS) {
    // Ground contact shadow anchor (flattens cleanly via flushStaticContactShadows)
    const shadowAnchor = new THREE.Group();
    shadowAnchor.position.set(lx, 0, lz);
    addStaticContactShadow(shadowAnchor, shadowTex, 0.95, 0.95, 0.42, 0.018);
    group.add(shadowAnchor);

    const plinthId = stoneBatch.addInstance(plinthGeoId);
    mat4.makeTranslation(lx, 0.14, lz);
    stoneBatch.setMatrixAt(plinthId, mat4);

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

  for (const batch of [stoneBatch, ironBatch, bulbBatch]) {
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    group.add(batch);
  }

  // BatchedMesh copies geometry buffers into its unified backing buffer, so source primitives can be freed immediately.
  plinthGeo.dispose();
  postGeo.dispose();
  collarGeo.dispose();
  capGeo.dispose();
  bulbGeo.dispose();

  return {
    group,
    drawCallCount: 3,
    dispose() {
      stoneBatch.dispose();
      ironBatch.dispose();
      bulbBatch.dispose();
      group.clear();
    },
  };
}
