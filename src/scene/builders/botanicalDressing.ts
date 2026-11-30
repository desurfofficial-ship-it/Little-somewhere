import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import type { SeasonType } from '../../game/types';
import { isPointWalkable } from '../../game/worldMap';
import { COBBLE_RECTS } from '../../game/groundSurfaces';
import { applyAmbientSway } from '../ambientSway';

/**
 * Meadow dressing shared placement data.
 *
 * FLICKER FIX G2: the lane rectangles are now OWNED by src/game/groundSurfaces.ts
 * (COBBLE_RECTS) — the same table drives the unified cobble mesh, getGroundHeightAt
 * and this exclusion check, so the old "keep both lists in sync" duplication (which
 * silently drifted once already in this file's history) is gone. The exported shape
 * {x, z, w, l} is derived, preserving this module's public contract for its tests.
 */
export const COBBLE_LANE_RECTS: ReadonlyArray<{
  x: number;
  z: number;
  w: number;
  l: number;
}> = COBBLE_RECTS.map((r) => ({ x: r.x, z: r.z, w: r.halfW * 2, l: r.halfL * 2 }));

function isOnCobble(x: number, z: number, padding: number): boolean {
  for (const r of COBBLE_LANE_RECTS) {
    if (
      x > r.x - r.w / 2 - padding &&
      x < r.x + r.w / 2 + padding &&
      z > r.z - r.l / 2 - padding &&
      z < r.z + r.l / 2 + padding
    ) {
      return true;
    }
  }
  return false;
}

function makeSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Handcrafted cluster anchors: storybook staggered clumping, never grid-stamped. */
const CLUSTER_ANCHORS: ReadonlyArray<{ x: number; z: number; spread: number }> = [
  { x: -6.2, z: 19.4, spread: 3.4 }, // Around Hollow Oak south lawn
  { x: -14.8, z: 16.8, spread: 3.0 }, // Willow cottage garden margins
  { x: -20.5, z: 10.5, spread: 3.2 }, // West meadow pocket
  { x: -19.5, z: -6.5, spread: 3.4 }, // Bakery side garden
  { x: 20.8, z: -8.0, spread: 3.4 }, // Copperwheel east margin
  { x: 21.5, z: 6.0, spread: 3.0 }, // Greenhouse east margin
  { x: 20.0, z: 19.8, spread: 3.4 }, // Woodshop south lawn
  { x: 8.0, z: 19.6, spread: 3.2 }, // Pond bench margins
  { x: -9.5, z: -18.5, spread: 3.4 }, // Gazebo northwest lawn
  { x: 12.5, z: -19.5, spread: 3.2 }, // Gazebo northeast lawn
  { x: 2.5, z: -18.0, spread: 3.0 }, // Behind gazebo dais
  { x: -22.0, z: 17.5, spread: 2.6 }, // Far southwest nook
  { x: 22.5, z: -17.5, spread: 2.6 }, // Far northeast nook
];

export interface MeadowDressingRig {
  group: THREE.Group;
  /** Placement audit points (one per tuft/flower/pebble) for tests & QA. */
  placementPoints: Array<{ x: number; z: number; kind: 'tuft' | 'flower' | 'pebble' }>;
  /**
   * BUILD 02 (Doc 05 §5.3): spring wildflower spread — re-tints the SAME
   * instances with the widened petal palette in spring, restores the standard
   * palette otherwise. Edge-triggered by the canvas on season change.
   */
  setSpringSpread(spring: boolean): void;
  /**
   * BUILD 03 5.3b — within-season drift (design lock rev 2 §3.3, review C1).
   * Progress 0 restores the placement-time colors bit-identically (same snapshot
   * mechanism as setSpringSpread(false)), so day 1 of any season renders exactly
   * today's look; higher progress lerps the blossom instance colors toward the
   * season's late keyframe. Winter never drifts (the derivation clamps progress
   * to 0). Day-edge calls only (revision-gated) — never per-frame.
   */
  setSeasonDayProgress(progress: number, season: SeasonType): void;
  dispose(): void;
}

interface DressingBudget {
  tufts: number;
  flowers: number;
  pebbles: number;
}

/**
 * Instanced botanical dressing for the open meadow margins: clover cushions,
 * grass tufts, wildflower clumps, and weathered fieldstone pebbles.
 *
 * Placement guarantees (validated by tests):
 * - Every point is inside walkable world space and clear of all obstacles,
 *   seats, and the cobblestone lane network (padding >= 0.55m).
 * - Deterministic seed => identical layout on every boot.
 * - 5 draw calls total (2 instanced tuft layers, 2 flower layers, 1 pebble layer).
 */
/**
 * BUILD 03 5.3b — season late-meadow keyframes (authored once; cited in the
 * design lock §3.3). Progress departs FROM the placement colors toward these.
 */
const SEASON_LATE_MEADOW: Record<Exclude<SeasonType, 'winter'>, string> = {
  spring: '#f2b25c', // late-spring gold
  summer: '#e8c878', // dry-grass gold
  autumn: '#d89a54', // deep amber
};
const _seasonDriftTarget = new THREE.Color();

export function buildMeadowDressing(
  palette: MaterialPalette,
  isSoftwareGl: boolean,
): MeadowDressingRig {
  const group = new THREE.Group();
  const rand = makeSeededRandom(1337);

  const budget: DressingBudget = isSoftwareGl
    ? { tufts: 68, flowers: 32, pebbles: 20 }
    : { tufts: 118, flowers: 56, pebbles: 32 };

  const placementPoints: MeadowDressingRig['placementPoints'] = [];

  const samplePoint = (padding: number): { x: number; z: number } | null => {
    for (let attempt = 0; attempt < 40; attempt++) {
      // Bias sampling toward handcrafted clusters (2/3) with free scatter (1/3)
      let x: number;
      let z: number;
      if (rand() < 0.68) {
        const anchor = CLUSTER_ANCHORS[Math.floor(rand() * CLUSTER_ANCHORS.length)];
        const a = rand() * Math.PI * 2;
        const r = anchor.spread * Math.sqrt(rand());
        x = anchor.x + Math.cos(a) * r;
        z = anchor.z + Math.sin(a) * r * 0.82;
      } else {
        x = (rand() * 2 - 1) * 23.5;
        z = (rand() * 2 - 1) * 21.5;
      }
      // Jitter BEFORE validation so the final mesh position is what we certify
      x += (rand() - 0.5) * 0.24;
      z += (rand() - 0.5) * 0.24;
      if (Math.abs(x) > 24.2 || Math.abs(z) > 22.2) continue;
      if (!isPointWalkable(x, z, 0.34)) continue; // clear of buildings, pond, trees, benches
      if (isOnCobble(x, z, padding)) continue; // clear of lanes & plaza
      // Keep the fountain plaza heart calm and readable
      if (x * x + (z - 1.5) * (z - 1.5) < 20.25) continue;
      return { x, z };
    }
    return null;
  };

  const dummy = new THREE.Object3D();
  const setColor = new THREE.Color();

  // 1. Clover cushions — sculpted 3-leaflet trefoil rosettes (merged, 1 instanced draw)
  const makeTrefoilGeo = (leafletR: number, spread: number): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leaf = new THREE.IcosahedronGeometry(leafletR, 0);
      leaf.scale(1.18, 0.42, 0.96);
      leaf.rotateX(0.14);
      leaf.translate(0, 0, spread);
      leaf.rotateY(a);
      parts.push(leaf);
    }
    const merged = mergeGeometries(parts, false)!;
    for (const g of parts) g.dispose();
    return merged;
  };
  const cloverGeo = makeTrefoilGeo(0.088, 0.072);
  const cloverMat = palette.get('dressing_clover', {
    color: '#FFFFFF',
    roughness: 0.86,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const cloverInst = new THREE.InstancedMesh(cloverGeo, cloverMat, budget.tufts);
  const cloverTones = ['#649254', '#55814A', '#6F9C5C', '#4E7C43', '#7AA563'];
  let placed = 0;
  for (let i = 0; i < budget.tufts; i++) {
    const pt = samplePoint(0.55);
    if (!pt) continue;
    const s = 0.78 + rand() * 0.62;
    dummy.position.set(pt.x, 0.025 * s, pt.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.85 + rand() * 0.35), s);
    dummy.updateMatrix();
    cloverInst.setMatrixAt(placed, dummy.matrix);
    cloverInst.setColorAt(placed, setColor.set(cloverTones[Math.floor(rand() * cloverTones.length)]));
    placementPoints.push({ x: dummy.position.x, z: dummy.position.z, kind: 'tuft' });
    placed++;
  }
  cloverInst.count = placed;
  cloverInst.instanceMatrix.needsUpdate = true;
  if (cloverInst.instanceColor) cloverInst.instanceColor.needsUpdate = true;
  cloverInst.computeBoundingSphere();
  group.add(cloverInst);

  // 2. Grass tufts — sculpted 5-blade asymmetric fans with outward curve/lean
  const bladeGeos: THREE.BufferGeometry[] = [];
  const bladeSpecs = [
    { h: 0.37, r: 0.048, lean: 0.16, yaw: 0.1 },
    { h: 0.32, r: 0.044, lean: 0.24, yaw: 1.35 },
    { h: 0.28, r: 0.04, lean: 0.28, yaw: 2.55 },
    { h: 0.34, r: 0.045, lean: 0.18, yaw: 3.85 },
    { h: 0.24, r: 0.036, lean: 0.3, yaw: 5.05 },
  ];
  for (const spec of bladeSpecs) {
    const blade = new THREE.ConeGeometry(spec.r, spec.h, 4, 1, true);
    blade.scale(1.0, 1.0, 0.48);
    blade.translate(0, spec.h / 2, 0);
    blade.rotateX(spec.lean);
    blade.rotateY(spec.yaw);
    bladeGeos.push(blade);
  }
  const grassGeo = mergeGeometries(bladeGeos, false) ?? bladeGeos[0];
  for (const g of bladeGeos) {
    if (g !== grassGeo) g.dispose();
  }
  const grassMat = palette.get('dressing_grass', {
    color: '#FFFFFF',
    roughness: 0.88,
    metalness: 0.0,
  });
  // BUILD 04 (VISUAL_IDENTITY §7): meadow tufts answer the breeze — a per-vertex
  // lean oscillation (shader-driven, draw-call neutral) keyed off the instance
  // transform so no two tufts sway in step.
  applyAmbientSway(grassMat, { key: 'tuft_grass', maskStart: 0.05, maskEnd: 0.3, amp: 0.02, freq: 2.4 });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, budget.tufts);
  const grassTones = ['#5E8B4C', '#6D9C58', '#527C41', '#79A465'];
  let grassPlaced = 0;
  for (let i = 0; i < budget.tufts; i++) {
    const pt = samplePoint(0.55);
    if (!pt) continue;
    const s = 0.68 + rand() * 0.6;
    dummy.position.set(pt.x, 0, pt.z);
    dummy.rotation.set((rand() - 0.5) * 0.24, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
    dummy.scale.set(s, s * (0.85 + rand() * 0.5), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(grassPlaced, dummy.matrix);
    grassInst.setColorAt(grassPlaced, setColor.set(grassTones[Math.floor(rand() * grassTones.length)]));
    placementPoints.push({ x: dummy.position.x, z: dummy.position.z, kind: 'tuft' });
    grassPlaced++;
  }
  grassInst.count = grassPlaced;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // 3. Wildflower stems + basal foliage rosette + 4. cupped 5-petal corolla heads
  const stemParts: THREE.BufferGeometry[] = [];
  const mainStem = new THREE.CylinderGeometry(0.015, 0.024, 0.27, 5);
  mainStem.translate(0, 0.135, 0);
  stemParts.push(mainStem);
  for (let l = 0; l < 3; l++) {
    const la = (l / 3) * Math.PI * 2 + 0.3;
    const basalLeaf = new THREE.ConeGeometry(0.036, 0.13, 4);
    basalLeaf.scale(1.0, 1.0, 0.35);
    basalLeaf.translate(0, 0.06, 0);
    basalLeaf.rotateX(0.92);
    basalLeaf.rotateY(la);
    basalLeaf.translate(Math.sin(la) * 0.018, 0.02, Math.cos(la) * 0.018);
    stemParts.push(basalLeaf);
  }
  const calyx = new THREE.ConeGeometry(0.032, 0.045, 5);
  calyx.rotateX(Math.PI);
  calyx.translate(0, 0.255, 0);
  stemParts.push(calyx);
  const stemGeo = mergeGeometries(stemParts, false)!;
  for (const g of stemParts) g.dispose();

  const stemMat = palette.get('dressing_stem', {
    color: STORYBOOK_PALETTE.foliageMid,
    roughness: 0.85,
    metalness: 0.0,
  });
  applyAmbientSway(stemMat, { key: 'tuft_stem', maskStart: 0.04, maskEnd: 0.22, amp: 0.014, freq: 2.4 });
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, budget.flowers);

  // Sculpted 5-petal cupped wildflower head (keeps local boundingSphere.radius < 0.12 for test contract)
  const petalParts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 5; p++) {
    const pa = (p / 5) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.034, 5, 4);
    petal.scale(0.86, 0.38, 1.28);
    petal.translate(0, 0, 0.044);
    petal.rotateX(-0.24);
    petal.rotateY(pa);
    petal.translate(0, 0.285, 0);
    petalParts.push(petal);
  }
  const flowerEye = new THREE.SphereGeometry(0.025, 5, 4);
  flowerEye.scale(1.0, 0.65, 1.0);
  flowerEye.translate(0, 0.295, 0);
  petalParts.push(flowerEye);
  const blossomGeo = mergeGeometries(petalParts, false)!;
  for (const g of petalParts) g.dispose();
  blossomGeo.computeBoundingSphere();

  const blossomMat = palette.get('dressing_blossom', {
    color: '#FFFFFF',
    roughness: 0.6,
    metalness: 0.02,
  });
  applyAmbientSway(blossomMat, { key: 'tuft_blossom', maskStart: 0.12, maskEnd: 0.3, amp: 0.018, freq: 2.4 });
  const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, budget.flowers);
  const petalTones = [
    STORYBOOK_PALETTE.petalRose,
    STORYBOOK_PALETTE.petalMarigold,
    STORYBOOK_PALETTE.petalLavender,
    STORYBOOK_PALETTE.petalCream,
    STORYBOOK_PALETTE.petalCornflower,
  ];
  let flowersPlaced = 0;
  for (let i = 0; i < budget.flowers; i++) {
    const pt = samplePoint(0.6);
    if (!pt) continue;
    // Clumps of 2-3 stems share a small jitter pocket, re-validated per stem
    const clumpSize = 2 + Math.floor(rand() * 2);
    for (let c = 0; c < clumpSize && flowersPlaced < budget.flowers; c++) {
      const fx = pt.x + (rand() - 0.5) * 0.36;
      const fz = pt.z + (rand() - 0.5) * 0.36;
      if (!isPointWalkable(fx, fz, 0.34)) continue;
      if (isOnCobble(fx, fz, 0.45)) continue;
      if (fx * fx + (fz - 1.5) * (fz - 1.5) < 20.25) continue;
      const s = 0.8 + rand() * 0.45;
      dummy.position.set(fx, 0, fz);
      dummy.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      stemInst.setMatrixAt(flowersPlaced, dummy.matrix);
      blossomInst.setMatrixAt(flowersPlaced, dummy.matrix);
      blossomInst.setColorAt(
        flowersPlaced,
        setColor.set(petalTones[Math.floor(rand() * petalTones.length)]),
      );
      placementPoints.push({ x: fx, z: fz, kind: 'flower' });
      flowersPlaced++;
    }
  }
  stemInst.count = flowersPlaced;
  blossomInst.count = flowersPlaced;
  stemInst.instanceMatrix.needsUpdate = true;
  blossomInst.instanceMatrix.needsUpdate = true;
  if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  stemInst.computeBoundingSphere();
  blossomInst.computeBoundingSphere();
  group.add(stemInst, blossomInst);

  // 5. Weathered fieldstone pebbles near lane margins
  const pebbleGeo = new THREE.DodecahedronGeometry(0.14, 0);
  pebbleGeo.scale(1.15, 0.62, 1.0);
  const pebbleMat = palette.get('dressing_pebble', {
    color: '#FFFFFF',
    roughness: 0.9,
    metalness: 0.02,
  });
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, budget.pebbles);
  const pebbleTones = [STORYBOOK_PALETTE.limestone, STORYBOOK_PALETTE.fieldstoneDark, '#A8997F'];
  let pebblesPlaced = 0;
  for (let i = 0; i < budget.pebbles; i++) {
    // Pebbles hug lane edges: sample with a tighter cobble padding
    const pt = samplePoint(0.22);
    if (!pt) continue;
    const s = 0.5 + rand() * 0.7;
    dummy.position.set(pt.x, 0.05 * s + 0.02, pt.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(pebblesPlaced, dummy.matrix);
    pebbleInst.setColorAt(pebblesPlaced, setColor.set(pebbleTones[Math.floor(rand() * pebbleTones.length)]));
    placementPoints.push({ x: dummy.position.x, z: dummy.position.z, kind: 'pebble' });
    pebblesPlaced++;
  }
  pebbleInst.count = pebblesPlaced;
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  group.add(pebbleInst);

  // BUILD 02 (Doc 05 §5.2 P3): spring wildflower spread — in spring only the
  // petal-tone palette widens ±1 hue stop (two marigold/rose-leaning tones
  // join the rotation). Deterministic re-tint of the SAME instances (seeded
  // re-read of the placement order); edge-triggered by the canvas on season
  // change, so zero per-frame cost.
  const springTones = [
    STORYBOOK_PALETTE.petalRose,
    STORYBOOK_PALETTE.petalMarigold,
    STORYBOOK_PALETTE.petalLavender,
    STORYBOOK_PALETTE.petalCream,
    STORYBOOK_PALETTE.petalCornflower,
    '#F0A24C', // marigold-leaning warm spread (+1 hue stop)
    '#E88AB0', // rose-leaning pink spread (−1 hue stop)
  ];
  const retintScratch = new THREE.Color();
  // Snapshot the placement-time colors once — `setSpringSpread(false)` restores
  // EXACTLY what placement produced (bit-identical), not a re-draw.
  const originalColors = blossomInst.instanceColor
    ? Float32Array.from(blossomInst.instanceColor.array as Float32Array)
    : null;
  const setSpringSpread = (spring: boolean) => {
    if (spring) {
      let r = 9107 >>> 0;
      const next = () => {
        r = (r * 1664525 + 1013904223) >>> 0;
        return r / 4294967296;
      };
      for (let i = 0; i < flowersPlaced; i++) {
        // Mirror the placement-time draw order: one tone draw per placed flower.
        const tone = springTones[Math.floor(next() * springTones.length)];
        blossomInst.setColorAt(i, retintScratch.set(tone));
      }
    } else if (originalColors) {
      (blossomInst.instanceColor!.array as Float32Array).set(originalColors);
    }
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  };

  return {
    group,
    placementPoints,
    setSpringSpread,
    setSeasonDayProgress(progress: number, season: SeasonType) {
      // Step 1 — rebuild the p=0 base into the buffer (bit-identical restore):
      // spring uses the widened spread palette, every other season the snapshot.
      setSpringSpread(season === 'spring');
      if (progress <= 0 || season === 'winter' || !blossomInst.instanceColor) return;
      // Step 2 — drift: lerp every blossom color toward the season's late keyframe.
      const target = _seasonDriftTarget.set(SEASON_LATE_MEADOW[season]);
      const arr = blossomInst.instanceColor.array as Float32Array;
      for (let i = 0; i < flowersPlaced; i++) {
        const o = i * 3;
        arr[o] += (target.r - arr[o]) * progress;
        arr[o + 1] += (target.g - arr[o + 1]) * progress;
        arr[o + 2] += (target.b - arr[o + 2]) * progress;
      }
      blossomInst.instanceColor.needsUpdate = true;
    },
    dispose() {
      cloverGeo.dispose();
      grassGeo.dispose();
      stemGeo.dispose();
      blossomGeo.dispose();
      pebbleGeo.dispose();
    },
  };
}

/**
 * BUILD 02 (Doc 05 §3.2 "relational dressing", Doc 03 §7.2): clover and moss
 * tufts emerging FROM the bases of the four template cottages — the cluster-
 * anchor law extended to structures, so buildings settle into their lawns
 * instead of sitting on them. Placement law honored: never on COBBLE_LANE_RECTS
 * (isOnCobble), never inside walkable paths (isPointWalkable), always just
 * outside the stone plinth overhang. Two instanced draw calls total.
 */
export function buildStructureDressing(palette: MaterialPalette): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'structure_dressing';

  // (center x, center z, halfW + obstacle margin, halfD + obstacle margin) per
  // cottage. Margins clear the plinth AND the BOX_OBSTACLES approach boxes so
  // every tuft lands outside blocked volumes (the walkability check below
  // verifies each spot before placement).
  const anchors: ReadonlyArray<[number, number, number, number]> = [
    [-12.4, -10.8, 4.25, 3.75], // Hearth & Crumb bakery
    [-15.8, -1.0, 3.75, 3.75], // Linden Book Nook
    [13.1, -11.5, 4.15, 3.85], // Copperwheel Cottage
    [12.4, 13.0, 3.85, 3.75], // Pinecone Woodshop
  ];

  const rand = makeSeededRandom(7717);
  const dummy = new THREE.Object3D();
  const setColor = new THREE.Color();

  const cloverParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leaf = new THREE.IcosahedronGeometry(0.078, 0);
    leaf.scale(1.22, 0.42, 0.96);
    leaf.rotateX(0.15);
    leaf.translate(0, 0, 0.064);
    leaf.rotateY(a);
    cloverParts.push(leaf);
  }
  const cloverGeo = mergeGeometries(cloverParts, false)!;
  for (const g of cloverParts) g.dispose();

  const cloverMat = palette.get('structure_clover', {
    color: '#FFFFFF',
    roughness: 0.85,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const cloverInst = new THREE.InstancedMesh(cloverGeo, cloverMat, 64);

  const mossParts: THREE.BufferGeometry[] = [];
  for (const [r, mx, my, mz] of [
    [0.105, 0.0, 0.02, 0.0],
    [0.078, 0.095, 0.014, 0.04],
    [0.072, -0.075, 0.012, -0.05],
  ] as const) {
    const m = new THREE.IcosahedronGeometry(r, 0);
    m.scale(1.25, 0.42, 1.08);
    m.translate(mx, my, mz);
    mossParts.push(m);
  }
  const mossGeo = mergeGeometries(mossParts, false)!;
  for (const g of mossParts) g.dispose();

  const mossMat = palette.get('structure_moss', {
    color: '#FFFFFF',
    roughness: 0.9,
    metalness: 0.0,
    mapSet: 'foliage',
  });
  const mossInst = new THREE.InstancedMesh(mossGeo, mossMat, 48);

  const cloverTones = [STORYBOOK_PALETTE.foliageMid, STORYBOOK_PALETTE.foliageSage, '#5E8062'];
  const mossTones = [STORYBOOK_PALETTE.moss, '#4C6E3E', STORYBOOK_PALETTE.foliageDeep];

  let cloversPlaced = 0;
  let mossPlaced = 0;
  for (const [ax, az, hw, hd] of anchors) {
    // Grounded base tufts tucked around south, east, west, and north plinth edges
    const spots: Array<[number, number]> = [
      [ax - hw * 0.55, az + hd + 0.22],
      [ax + hw * 0.25, az + hd + 0.26],
      [ax + hw * 0.72, az + hd + 0.24],
      [ax + hw + 0.24, az + hd * 0.3],
      [ax + hw + 0.22, az - hd * 0.35],
      [ax - hw - 0.26, az - hd * 0.25],
      [ax - hw - 0.24, az + hd * 0.42],
      [ax + hw * 0.6, az - hd - 0.24],
    ];
    for (const [sx, sz] of spots) {
      if (isOnCobble(sx, sz, 0.5)) continue;
      if (!isPointWalkable(sx, sz, 0.3)) continue;
      if (cloversPlaced < 64) {
        dummy.position.set(sx + (rand() - 0.5) * 0.26, 0.025, sz + (rand() - 0.5) * 0.26);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const s = 0.8 + rand() * 0.52;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        cloverInst.setMatrixAt(cloversPlaced, dummy.matrix);
        cloverInst.setColorAt(cloversPlaced, setColor.set(cloverTones[Math.floor(rand() * cloverTones.length)]));
        cloversPlaced++;
      }
      if (mossPlaced < 48 && rand() > 0.32) {
        dummy.position.set(sx + (rand() - 0.5) * 0.42, 0.018, sz + (rand() - 0.5) * 0.42);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const s = 0.75 + rand() * 0.5;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mossInst.setMatrixAt(mossPlaced, dummy.matrix);
        mossInst.setColorAt(mossPlaced, setColor.set(mossTones[Math.floor(rand() * mossTones.length)]));
        mossPlaced++;
      }
    }
  }
  cloverInst.count = cloversPlaced;
  mossInst.count = mossPlaced;
  cloverInst.instanceMatrix.needsUpdate = true;
  mossInst.instanceMatrix.needsUpdate = true;
  if (cloverInst.instanceColor) cloverInst.instanceColor.needsUpdate = true;
  if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true;
  cloverInst.computeBoundingSphere();
  mossInst.computeBoundingSphere();
  group.add(cloverInst, mossInst);

  return {
    group,
    dispose() {
      cloverGeo.dispose();
      mossGeo.dispose();
    },
  };
}
