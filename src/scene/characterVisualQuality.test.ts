import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { animateCharacterRig, buildStorybookCharacter } from './builders/characters';
import { buildStorybookJun } from './prototypes/willowLaneDiorama';
import { MaterialPalette } from './materials';
import { RESIDENTS } from '../game/residents';
import type { ResidentId } from '../game/types';

const PLAYER_APPEARANCE = {
  coatColor: '#D46E51',
  shirtColor: '#FAF4E8',
  hairColor: '#433027',
  skinColor: '#F0C5A7',
  accentColor: '#6E9A74',
  hatStyle: 'beret' as const,
  propType: 'none' as const,
  heightScale: 1.0,
};

const ALL_CAST: Array<ResidentId | 'player'> = [
  'player',
  'clara',
  'arthur',
  'mina',
  'jun',
  'barnaby',
  'sora',
  'toby',
  'nora',
  'pip',
  'rowan',
];

function buildRig(id: ResidentId | 'player', palette = new MaterialPalette()) {
  const dummyTex = new THREE.Texture();
  if (id === 'player') {
    return buildStorybookCharacter(PLAYER_APPEARANCE, palette, dummyTex, 'player');
  }
  if (id === 'jun') {
    return buildStorybookJun(RESIDENTS.jun.appearance, palette, dummyTex);
  }
  return buildStorybookCharacter(RESIDENTS[id].appearance, palette, dummyTex, id);
}

function countMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) count += 1;
  });
  return count;
}

function findNamed(root: THREE.Object3D, name: string): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  root.traverse((o) => {
    if (o.name === name) found = o;
  });
  return found;
}

function countVisibleMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((o) => {
    if (!o.visible) return;
    if (o instanceof THREE.Mesh) {
      let hiddenAncestor = false;
      let p = o.parent;
      while (p) {
        if (!p.visible) {
          hiddenAncestor = true;
          break;
        }
        p = p.parent;
      }
      if (!hiddenAncestor) count += 1;
    }
  });
  return count;
}

test('draw-call budget: every cast rig stays within compact mesh budget and shares static indicator & limb geometries', () => {
  const palette = new MaterialPalette();
  const rigs = ALL_CAST.map((id) => ({ id, rig: buildRig(id, palette) }));

  for (const { id, rig } of rigs) {
    const meshes = countMeshes(rig.root);
    const visible = countVisibleMeshes(rig.root);
    // WP-B seasonal wardrobe adds exactly 3 pre-built HIDDEN accent meshes
    // per rig (zero draw calls when hidden; draw-call budget unchanged) —
    // the audit-verified as-built footprint of the wardrobe feature. The
    // cast max is rowan at 51 (48 pre-WP-B + 3 hidden accent meshes).
    assert.ok(meshes <= 51, `${id} total mesh count (${meshes}) must stay <= 51`);
    assert.ok(visible <= 43, `${id} spring-visible mesh count (${visible}) must stay <= 43`);
    // Left/right boots share one merged BufferGeometry instance per rig
    assert.equal(rig.leftBoot!.geometry, rig.rightBoot!.geometry, `${id} shares L/R boot geometry`);
  }

  // Static questPip geometry & material are shared across all rigs; ringMesh geometry is shared
  // while ringMesh.material remains per-rig so hover/gift highlight colors stay isolated.
  const firstPip = rigs[0].rig.questPip!;
  const firstRing = rigs[0].rig.ringMesh!;
  for (let i = 1; i < rigs.length; i++) {
    const { id, rig } = rigs[i];
    assert.equal(rig.questPip!.geometry, firstPip.geometry, `${id} shares questPip geometry`);
    assert.equal(rig.questPip!.material, firstPip.material, `${id} shares questPip material`);
    assert.equal(rig.ringMesh!.geometry, firstRing.geometry, `${id} shares ringMesh geometry`);
    assert.notEqual(
      rig.ringMesh!.material,
      firstRing.material,
      `${id} keeps isolated ringMesh material for independent highlight coloring`,
    );
  }
});

test('unified Jun builder delivers full boot massing and sculpted courier details', () => {
  const jun = buildRig('jun');
  const boot = findNamed(jun.root, 'boot') as THREE.Mesh | undefined;
  assert.ok(boot, 'Jun rig carries merged sculpted boot mesh via shared builder');
  boot!.geometry.computeBoundingBox();
  const bb = boot!.geometry.boundingBox!;
  assert.ok(bb.max.z > 0.12, `Jun boot toe cap extends forward (max.z=${bb.max.z.toFixed(3)})`);
  assert.ok(bb.min.z < -0.1, `Jun boot heel extends backward (min.z=${bb.min.z.toFixed(3)})`);
  assert.ok(jun.handAnchor, 'Jun exposes right hand_anchor');
});

test('anatomical continuity: every cast member includes sculpted neck bridge and clay ears', () => {
  for (const id of ALL_CAST) {
    const rig = buildRig(id);
    // Find the merged skin ears+neck mesh (BufferGeometry inside headGroup extending beneath chin)
    let lowestSkinY = Infinity;
    for (const child of rig.headGroup.children) {
      if (child instanceof THREE.Mesh && !(child.geometry instanceof THREE.SphereGeometry)) {
        child.geometry.computeBoundingBox();
        const bb = child.geometry.boundingBox;
        if (bb && bb.max.x > 0.25 && bb.min.x < -0.25 && bb.min.y < -0.35) {
          lowestSkinY = Math.min(lowestSkinY, bb.min.y);
        }
      }
    }
    assert.ok(
      lowestSkinY < -0.35,
      `${id} must include merged neck+ears mesh bridging beneath chin into collar (lowestSkinY=${lowestSkinY})`,
    );
  }
});

test('crafted props: Mina watering can includes arched top carry handle and Toby smudges preserve multi-tone vertex colors', () => {
  const mina = buildRig('mina');
  const can = findNamed(mina.root, 'watering_can_prop')!;
  assert.ok(can, 'Mina carries watering_can_prop');
  const canMeshes = can.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  assert.equal(canMeshes.length, 2, 'watering can merges body/rim/spout/handle + separate brass rose (2 draw calls)');
  canMeshes[0].geometry.computeBoundingBox();
  assert.ok(
    canMeshes[0].geometry.boundingBox!.max.y > 0.12,
    `watering can carry handle arches cleanly over top (max.y=${canMeshes[0].geometry.boundingBox!.max.y.toFixed(3)})`,
  );

  const toby = buildRig('toby');
  const smudges = findNamed(toby.root, 'paint_smudges') as THREE.Mesh;
  assert.ok(smudges, 'Toby carries paint_smudges');
  assert.ok(smudges.geometry.getAttribute('color'), 'merged paint smudges retain per-dab vertex colors');
  assert.equal((smudges.material as THREE.MeshStandardMaterial).vertexColors, true);
});

test('calibrated PBR contrast & winter knit shader hook preservation', () => {
  const palette = new MaterialPalette();
  const clara = buildRig('clara', palette);

  const boot = findNamed(clara.root, 'boot') as THREE.Mesh;
  const bootMat = boot.material as THREE.MeshStandardMaterial;
  const coatMat = clara.knitMaterials![0];

  assert.ok(
    coatMat.roughness - bootMat.roughness >= 0.25,
    `wool coat (${coatMat.roughness}) vs leather boot (${bootMat.roughness}) contrast >= 0.25`,
  );

  const sourceWrapMat = palette.standard('#D46E51', 0.86, 0.02, { clayWrap: true });
  assert.equal(
    coatMat.customProgramCacheKey?.(),
    sourceWrapMat.customProgramCacheKey?.(),
    'cloned winter coat material preserves clay-wrap shader program key',
  );
  assert.equal(
    clara.knitMaterials![1].customProgramCacheKey?.(),
    sourceWrapMat.customProgramCacheKey?.(),
    'winter knit collar material preserves clay-wrap shader program key',
  );
});

test('gait polish: steady walk applies subtle opposite hip/shoulder roll without disturbing bankAngle override', () => {
  const rig = buildRig('rowan');
  for (let i = 0; i < 30; i++) {
    animateCharacterRig(rig, 'walk', 0, i / 30, 1 / 30, 0, { isMoving: true });
  }
  const rollZero = rig.torsoPivot!.rotation.z;
  assert.ok(rollZero > 0.015, `walkPhase=0 produces positive hip roll, got ${rollZero.toFixed(4)}`);

  for (let i = 0; i < 30; i++) {
    animateCharacterRig(rig, 'walk', Math.PI, i / 30, 1 / 30, 0, { isMoving: true });
  }
  const rollPi = rig.torsoPivot!.rotation.z;
  assert.ok(rollPi < -0.015, `walkPhase=PI reverses hip roll, got ${rollPi.toFixed(4)}`);
});
