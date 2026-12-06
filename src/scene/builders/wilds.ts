import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import {
  addContactShadow,
} from './vegetation';
import { addStaticContactShadow } from '../contactShadows';
import { applyAmbientSway } from '../ambientSway';

/**
 * The Wild Hollows (Build 10) — exterior geography for the world expansion.
 *
 * Four destinations stitched to the game layer's collision/nav contracts:
 * - Foxglove Rise (SE): terraced knoll, timber stair cutting the north face,
 *   cedar lookout deck at y 0.62 (matches `getGroundHeightAt`), rail on the three
 *   obstacle-guarded edges, foxglove drifts on the slopes. The lookout bench and
 *   seat proxy are rendered by the shared SEAT_SPOTS loop in the canvas.
 * - Sorrel Hollow (SW): mossy Old Stone Well, pale birches (visual twins of the
 *   `hollow_birch_*` circles), a cedar footlog over a dry brooklet on the trail.
 * - Marigold Lane (E): merged vertex-colored wildflower drifts, mossy boulders
 *   (visual twins of `lane_boulder_*`), carved lane signpost, stepping stones.
 * - The Bee Line (NE): mossy wild hive log (visual twin of `wild_bee_log`),
 *   a small stone cairn, clover cushions along the clover trail.
 *
 * All geometry is static builder output (zero per-frame allocation). Seasonal
 * response rides the shared crown/ground tint materials returned in the rig,
 * synced by EnvironmentVisualController section 1 exactly like the grove.
 */

export interface WildsRig {
  group: THREE.Group;
  /** Tinted on season change (knoll grass): base color × season wash. */
  moundMat: THREE.MeshStandardMaterial;
  /** Tinted on season change (birch + foxglove foliage): base × wash. */
  crownBaseMat: THREE.MeshStandardMaterial;
  crownTopMat: THREE.MeshStandardMaterial;
  /** Base colors preserved so the environment renderer can compose base × wash
   *  (the season hexes are near-white washes, not final colors). */
  baseColors: {
    mound: THREE.Color;
    crownBase: THREE.Color;
    crownTop: THREE.Color;
  };
  /**
   * WP-3 counter→visual echoes (audit-1d): the well lip remembers every pebble you
   * listen to (0..5 visible), and the wildflower bank shows where today's nosegay
   * was tied until the next morning regrows it. Both are pure visibility writes.
   */
  setWellPebbleStack(count: number): void;
  setPosyBankPickedToday(picked: boolean): void;
  /**
   * WP-4 (Workstream E): the Sorrel Hollow garden's persistent community-project
   * stage (0 = forgotten brambles … 3 = blooming again). Pure visibility writes
   * over prebuilt stage sub-groups; the transformation persists across days.
   */
  setGardenStage(stage: number): void;
  dispose(): void;
}

function makeSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWildHollows(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean,
): WildsRig {
  const group = new THREE.Group();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const own = <T extends THREE.BufferGeometry>(geo: T): T => {
    ownedGeos.push(geo);
    return geo;
  };
  const castShadows = !isSoftwareGl;
  const rand = makeSeededRandom(4212);

  // ------------------------------------------------------------------
  // Shared materials
  // ------------------------------------------------------------------
  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02);
  const stoneDarkMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.92, 0.02);
  // BUILD 02 (Doc 05 §1.6): rock variety — two genuinely distinct formulas +
  // per-instance tint spread. Variant A is the existing angular icosa-squash;
  // variant B is subdiv-1, flatter and river-worn. Merged batches split by
  // index parity across the two tones so stone clusters stop reading as stamps.
  const stoneMidMat = palette.standard('#9B9484', 0.9, 0.02);
  const rockGeoA = (r: number): THREE.BufferGeometry => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1.15, 0.62, 0.9);
    return g;
  };
  const rockGeoB = (r: number): THREE.BufferGeometry => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(0.95, 0.5, 1.25);
    g.rotateY(0.7);
    return g;
  };
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.76, 0.03);
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.8, 0.03);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.26, 0.82);
  const birchBarkMat = palette.standard('#E4E0D4', 0.82, 0.01);
  const birchDashMat = palette.standard('#3E3A34', 0.85, 0.01);
  const mossMat = palette.standard('#6F9A5B', 0.88, 0.0);
  const soilMat = palette.standard('#6E5240', 0.92, 0.0);
  const waterDarkMat = palette.standard('#7FA9B8', 0.3, 0.05);

  // NOTE: the environment renderer's season tint hexes are near-white washes
  // (spring meadowTintHex '#F3F7DE') layered OVER materials that carry their own
  // base color — the ground plane does it via its grass texture, the grove via
  // per-instance colors. The wilds materials therefore carry real storybook
  // greens here and let the wash season-shift them.
  const moundMat = palette.get('wilds_mound', {
    color: '#7CA85F',
    roughness: 0.9,
    metalness: 0.0,
  });
  const crownBaseMat = palette.get('wilds_crown_base', {
    color: '#6B9556',
    roughness: 0.85,
    metalness: 0.0,
  });
  const crownTopMat = palette.get('wilds_crown_top', {
    color: '#82AC68',
    roughness: 0.82,
    metalness: 0.0,
  });
  // BUILD 04 (VISUAL_IDENTITY §7): birch crowns join the shared breeze sway —
  // shader-driven, draw-call neutral, per-instance phase from instanceMatrix.
  applyAmbientSway(crownBaseMat, { key: 'crown_wilds_base', maskStart: 1.5, maskEnd: 3.0, amp: 0.04, freq: 1.1 });
  applyAmbientSway(crownTopMat, { key: 'crown_wilds_top', maskStart: 1.5, maskEnd: 2.9, amp: 0.05, freq: 1.1 });

  // ------------------------------------------------------------------
  // 1. Foxglove Rise — terraced knoll + stair + lookout deck (SE)
  //    Deck rect x 20.4..22.5 / z 18.0..20.2 @ y 0.62; ramp 20.44..22.36 / 16.7..18.0
  //    (widened in WP-1/WQA-01 to give the player radius a clear stair lane).
  // ------------------------------------------------------------------
  const RISE = new THREE.Group();
  RISE.position.set(21.4, 0, 19.2);
  const riseShadow = new THREE.Mesh(
    own(new THREE.PlaneGeometry(6.0, 4.9)),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  riseShadow.rotation.x = -Math.PI / 2;
  riseShadow.position.y = 0.022;
  RISE.add(riseShadow);

  // Three grassed tiers with stone retaining rims (top tier ends at y 0.62).
  // Z-scaled to 0.82 so the silhouette stays inside the rise_mound_* guard-box
  // union (world z 16.6..21.9 around the knoll center).
  const tiers: Array<{ r: number; h: number; top: number }> = [
    { r: 3.0, h: 0.21, top: 0.21 },
    { r: 2.5, h: 0.21, top: 0.42 },
    { r: 2.1, h: 0.21, top: 0.63 },
  ];
  const TIER_Z_SCALE = 0.82;
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const baseY = i === 0 ? 0 : tiers[i - 1].top;
    const tierGeo = own(new THREE.CylinderGeometry(t.r, t.r + 0.12, t.h, 26));
    tierGeo.scale(1, 1, TIER_Z_SCALE);
    const tier = new THREE.Mesh(tierGeo, moundMat);
    tier.position.set(0, baseY + t.h / 2 - 0.005, 0);
    tier.receiveShadow = true;
    tier.castShadow = castShadows;
    RISE.add(tier);
    const rimGeo = own(new THREE.TorusGeometry(t.r + 0.03, 0.042, 6, 30));
    rimGeo.scale(1, TIER_Z_SCALE, 1);
    const rim = new THREE.Mesh(rimGeo, i % 2 === 0 ? stoneMat : stoneDarkMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = baseY + t.h - 0.03;
    rim.receiveShadow = true;
    RISE.add(rim);
  }
  // A few mossy coping stones peeking from the rims (merged, alternating mats
  // via vertex tint offsets is overkill — one dark-stone mesh reads the same)
  const copingGeosA: THREE.BufferGeometry[] = [];
  const copingGeosB: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.35;
    const tier = tiers[i % 3];
    const baseY = (i % 3) === 0 ? 0 : tiers[(i % 3) - 1].top;
    const st = i % 2 === 0 ? rockGeoA(0.16) : rockGeoB(0.16);
    st.translate(Math.cos(a) * (tier.r + 0.1), baseY + 0.14, Math.sin(a) * (tier.r + 0.1) * TIER_Z_SCALE);
    (i % 2 === 0 ? copingGeosA : copingGeosB).push(st);
  }
  const copingMeshA = new THREE.Mesh(own(mergeGeometries(copingGeosA, false) ?? copingGeosA[0]), stoneDarkMat);
  const copingMeshB = new THREE.Mesh(own(mergeGeometries(copingGeosB, false) ?? copingGeosB[0]), stoneMidMat);
  copingMeshA.castShadow = castShadows;
  copingMeshB.castShadow = castShadows;
  RISE.add(copingMeshA, copingMeshB);

  // Timber stair cutting the north face (ramp x 20.44..22.36, z 16.7..18.0 world
  // => local x -0.96..0.96, z -2.5..-1.2; top of stair meets deck y 0.62).
  // WP-1/WQA-01: widened from ±0.58 to ±0.85 (treads) so the walkable stair lane
  // (player radius 0.48) sits between the stringers instead of pinching at 0.24 m.
  const stairTreads: THREE.BufferGeometry[] = [];
  const TREADS = 7;
  for (let s = 0; s < TREADS; s++) {
    const zLocal = -2.5 + (s + 0.5) * (1.3 / TREADS);
    const y = 0.62 * ((zLocal + 2.5) / 1.3);
    const tread = new THREE.BoxGeometry(1.7, 0.07, 1.3 / TREADS + 0.015);
    tread.translate(0, y - 0.035, zLocal);
    stairTreads.push(tread);
  }
  const treadsMesh = new THREE.Mesh(
    own(mergeGeometries(stairTreads, false) ?? stairTreads[0]),
    cedarMat,
  );
  treadsMesh.castShadow = castShadows;
  treadsMesh.receiveShadow = true;
  RISE.add(treadsMesh);

  const stairSides: THREE.BufferGeometry[] = [];
  for (const sx of [-0.85, 0.85]) {
    const stringer = new THREE.BoxGeometry(0.09, 0.6, 1.42);
    stringer.rotateX(-Math.atan2(0.62, 1.3));
    stringer.translate(sx, 0.58, -1.85);
    stairSides.push(stringer);
  }
  const stringersMesh = new THREE.Mesh(
    own(mergeGeometries(stairSides, false) ?? stairSides[0]),
    cedarMat,
  );
  stringersMesh.castShadow = castShadows;
  RISE.add(stringersMesh);

  const stairEdging: THREE.BufferGeometry[] = [];
  for (const sx of [-0.92, 0.92]) {
    for (const [sz, h, w] of [
      [-2.42, 0.3, 0.16],
      [-1.75, 0.42, 0.16],
      [-1.3, 0.56, 0.16],
    ] as const) {
      const block = new THREE.BoxGeometry(w, h, 0.24);
      block.translate(sx, h / 2, sz);
      stairEdging.push(block);
    }
  }
  const edgingMesh = new THREE.Mesh(
    own(mergeGeometries(stairEdging, false) ?? stairEdging[0]),
    stoneDarkMat,
  );
  edgingMesh.castShadow = castShadows;
  edgingMesh.receiveShadow = true;
  RISE.add(edgingMesh);

  // Cedar lookout deck (top y 0.62 — matches getGroundHeightAt)
  const deckPlanks: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 9; p++) {
    const zLocal = 0.92 - p * 0.23; // local deck spans z -1.2..1.0 (world 18.0..20.2)
    const plank = new THREE.BoxGeometry(2.06, 0.055, 0.2);
    plank.translate((p % 2 === 0 ? 0.02 : -0.02), 0.6 - 0.0275, zLocal);
    deckPlanks.push(plank);
  }
  const deckMesh = new THREE.Mesh(
    own(mergeGeometries(deckPlanks, false) ?? deckPlanks[0]),
    cedarMat,
  );
  deckMesh.castShadow = castShadows;
  deckMesh.receiveShadow = true;
  RISE.add(deckMesh);

  // Deck posts down to the tier surface
  const postGeos: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [
    [-0.95, -1.1],
    [0.95, -1.1],
    [-0.95, 0.92],
    [0.95, 0.92],
  ] as const) {
    const post = new THREE.BoxGeometry(0.12, 0.46, 0.12);
    post.translate(px, 0.34, pz);
    postGeos.push(post);
  }
  const postsMesh = new THREE.Mesh(own(mergeGeometries(postGeos, false) ?? postGeos[0]), cedarDarkMat);
  postsMesh.castShadow = castShadows;
  RISE.add(postsMesh);

  // Rail on the three obstacle-guarded edges (west, south, east; north = stair entry)
  const railGeos: THREE.BufferGeometry[] = [];
  const RAIL_H = 0.52;
  const railSegments: Array<[number, number, number, number]> = [
    // [x1, z1, x2, z2] in local deck coords
    [-0.98, -1.05, -0.98, 0.9], // west
    [-0.98, 0.9, 0.98, 0.9], // south
    [0.98, 0.9, 0.98, -0.35], // east (gap near stair entry corner)
  ];
  for (const [x1, z1, x2, z2] of railSegments) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const topRail = new THREE.BoxGeometry(0.055, 0.05, len + 0.06);
    topRail.rotateY(-Math.atan2(dz, dx));
    topRail.translate((x1 + x2) / 2, 0.62 + RAIL_H, (z1 + z2) / 2);
    railGeos.push(topRail);
    const midRail = new THREE.BoxGeometry(0.04, 0.04, len + 0.04);
    midRail.rotateY(-Math.atan2(dz, dx));
    midRail.translate((x1 + x2) / 2, 0.62 + RAIL_H * 0.55, (z1 + z2) / 2);
    railGeos.push(midRail);
  }
  for (const [px, pz] of [
    [-0.98, -1.05],
    [-0.98, 0.9],
    [0.0, 0.9],
    [0.98, 0.9],
    [0.98, -0.35],
    [0.98, -1.1],
  ] as const) {
    const post = new THREE.BoxGeometry(0.07, RAIL_H + 0.1, 0.07);
    post.translate(px, 0.62 + (RAIL_H + 0.1) / 2, pz);
    railGeos.push(post);
  }
  const railsMesh = new THREE.Mesh(own(mergeGeometries(railGeos, false) ?? railGeos[0]), cedarDarkMat);
  railsMesh.castShadow = castShadows;
  RISE.add(railsMesh);
  const railCap = new THREE.Mesh(own(new THREE.BoxGeometry(0.075, 0.045, 2.1)), brassMat);
  railCap.position.set(0, 0.62 + RAIL_H + 0.11, 0);
  railCap.rotation.y = Math.PI / 2;
  railCap.visible = false; // brass cap reserved; cedar rail reads cleaner in software GL
  RISE.add(railCap);

  // Wild foxgloves on the slopes (instanced arching spires + basal leaf rosettes + drooping tubular bells)
  const foxgloveSpots: Array<{ x: number; z: number; s: number }> = [];
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 1.55 + rand() * 1.3;
    const fx = Math.cos(a) * rr;
    const fz = Math.sin(a) * rr * 0.92;
    // Keep off the deck footprint (local rect x -1.05..1.05, z -1.2..1.0)
    if (fx > -1.2 && fx < 1.2 && fz > -1.35 && fz < 1.15) continue;
    foxgloveSpots.push({ x: fx, z: fz, s: 0.9 + rand() * 0.7 });
  }
  const foxSpireParts: THREE.BufferGeometry[] = [];
  const mainFoxStem = new THREE.CylinderGeometry(0.014, 0.032, 0.64, 5);
  mainFoxStem.translate(0, 0.32, 0);
  foxSpireParts.push(mainFoxStem);
  for (let br = 0; br < 3; br++) {
    const bract = new THREE.ConeGeometry(0.022, 0.08, 4);
    bract.scale(1.0, 1.0, 0.35);
    bract.translate(0, 0.04, 0);
    bract.rotateX(0.95);
    bract.rotateY((br - 1) * 0.85);
    bract.translate(0, 0.24 + br * 0.11, 0.015);
    foxSpireParts.push(bract);
  }
  const foxSpireGeo = own(mergeGeometries(foxSpireParts, false)!);
  for (const g of foxSpireParts) g.dispose();

  const foxSpireMat = palette.get('wilds_fox_stem', { color: '#4F6E3F', roughness: 0.85, metalness: 0.0 });
  applyAmbientSway(foxSpireMat, { key: 'wilds_fox_stem', maskStart: 0.08, maskEnd: 0.6, amp: 0.018, freq: 2.0 });
  const foxSpires = new THREE.InstancedMesh(foxSpireGeo, foxSpireMat, foxgloveSpots.length);

  // Tubular drooping foxglove bell oriented outward/downward
  const bellTube = new THREE.CylinderGeometry(0.018, 0.046, 0.095, 6);
  bellTube.translate(0, -0.045, 0);
  bellTube.rotateX(-0.55);
  const bellCollar = new THREE.SphereGeometry(0.02, 5, 4);
  bellCollar.translate(0, 0.005, 0);
  const foxBellGeo = own(mergeGeometries([bellTube, bellCollar], false)!);
  bellTube.dispose();
  bellCollar.dispose();

  const foxBellMat = palette.get('wilds_fox_bell', { color: '#FFFFFF', roughness: 0.58, metalness: 0.0 });
  applyAmbientSway(foxBellMat, { key: 'wilds_fox_bell', maskStart: 0.05, maskEnd: 0.5, amp: 0.018, freq: 2.0 });
  const foxBells = new THREE.InstancedMesh(foxBellGeo, foxBellMat, foxgloveSpots.length * 5);
  const foxBellTints = [
    new THREE.Color('#C98BA8'),
    new THREE.Color('#D79DB6'),
    new THREE.Color('#B97C9B'),
    new THREE.Color('#E3B6C8'),
  ];

  // Basal rosette pair of broad pointed foxglove leaves
  const foxLeafA = new THREE.ConeGeometry(0.072, 0.24, 4);
  foxLeafA.scale(1.0, 1.0, 0.28);
  foxLeafA.translate(0, 0.11, 0);
  foxLeafA.rotateX(1.12);
  const foxLeafB = foxLeafA.clone();
  foxLeafB.rotateY(2.35);
  const foxLeafGeo = own(mergeGeometries([foxLeafA, foxLeafB], false)!);
  foxLeafA.dispose();
  foxLeafB.dispose();

  const foxLeaves = new THREE.InstancedMesh(foxLeafGeo, crownBaseMat, foxgloveSpots.length * 2);
  const dummy = new THREE.Object3D();
  let bellIdx = 0;
  let leafIdx = 0;
  const foxTint = new THREE.Color();
  for (let i = 0; i < foxgloveSpots.length; i++) {
    const spot = foxgloveSpots[i];
    // Height follows the tier surface below the flower
    const dist = Math.hypot(spot.x, spot.z);
    const zDist = Math.abs(spot.z) / TIER_Z_SCALE;
    const effDist = Math.max(dist, zDist);
    const baseY = effDist > 2.5 ? 0.21 : effDist > 2.1 ? 0.42 : 0.63;
    const spireYaw = rand() * Math.PI * 2;
    dummy.position.set(spot.x, baseY, spot.z);
    dummy.rotation.set(0.04, spireYaw, 0);
    dummy.scale.setScalar(spot.s);
    dummy.updateMatrix();
    foxSpires.setMatrixAt(i, dummy.matrix);
    for (let b = 0; b < 5; b++) {
      // Raceme spiral of bells climbing the upper half of the spire
      const ang = spireYaw + (b - 2) * 0.55;
      const rad = 0.045 + (4 - b) * 0.006;
      const by = 0.34 + b * 0.068;
      dummy.position.set(
        spot.x + Math.sin(ang) * rad * spot.s,
        baseY + by * spot.s,
        spot.z + Math.cos(ang) * rad * spot.s,
      );
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(spot.s * (1.05 - b * 0.08));
      dummy.updateMatrix();
      foxBells.setMatrixAt(bellIdx, dummy.matrix);
      foxTint.copy(foxBellTints[(i + b) % foxBellTints.length]);
      foxBells.setColorAt(bellIdx, foxTint);
      bellIdx++;
    }
    for (let l = 0; l < 2; l++) {
      const ang = spireYaw + l * Math.PI + (rand() - 0.5) * 0.5;
      dummy.position.set(spot.x, baseY + 0.015, spot.z);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(spot.s * (0.85 + rand() * 0.4));
      dummy.updateMatrix();
      foxLeaves.setMatrixAt(leafIdx, dummy.matrix);
      leafIdx++;
    }
  }
  foxSpires.count = foxgloveSpots.length;
  foxBells.count = bellIdx;
  foxLeaves.count = leafIdx;
  foxSpires.instanceMatrix.needsUpdate = true;
  foxBells.instanceMatrix.needsUpdate = true;
  foxLeaves.instanceMatrix.needsUpdate = true;
  if (foxBells.instanceColor) foxBells.instanceColor.needsUpdate = true;
  foxSpires.castShadow = castShadows;
  RISE.add(foxSpires, foxBells, foxLeaves);
  group.add(RISE);

  // ------------------------------------------------------------------
  // 2. Sorrel Hollow — Old Stone Well (world -21.4, 19.0)
  // ------------------------------------------------------------------
  const well = new THREE.Group();
  well.position.set(-21.4, 0, 19.0);
  addStaticContactShadow(well, shadowTex, 1.9, 1.9, 0.9, 0.02);

  const wellRing = new THREE.Mesh(own(new THREE.CylinderGeometry(0.72, 0.8, 0.72, 14)), stoneMat);
  wellRing.position.y = 0.36;
  wellRing.castShadow = castShadows;
  wellRing.receiveShadow = true;
  well.add(wellRing);
  const wellInner = new THREE.Mesh(own(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12)), waterDarkMat);
  wellInner.position.y = 0.74;
  well.add(wellInner);
  const wellLip = new THREE.Mesh(own(new THREE.TorusGeometry(0.74, 0.07, 6, 16)), stoneDarkMat);
  wellLip.rotation.x = Math.PI / 2;
  wellLip.position.y = 0.73;
  wellLip.castShadow = castShadows;
  well.add(wellLip);
  // Mossy coping stones (merged into one dark-stone mesh)
  const wellCopGeosA: THREE.BufferGeometry[] = [];
  const wellCopGeosB: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const cop = i % 2 === 0 ? rockGeoA(0.15) : rockGeoB(0.15);
    cop.rotateY(a * 2.1);
    cop.translate(Math.cos(a) * 0.85, 0.14, Math.sin(a) * 0.85);
    (i % 2 === 0 ? wellCopGeosA : wellCopGeosB).push(cop);
  }
  const wellCopMeshA = new THREE.Mesh(own(mergeGeometries(wellCopGeosA, false) ?? wellCopGeosA[0]), stoneDarkMat);
  const wellCopMeshB = new THREE.Mesh(own(mergeGeometries(wellCopGeosB, false) ?? wellCopGeosB[0]), stoneMidMat);
  wellCopMeshA.castShadow = castShadows;
  wellCopMeshB.castShadow = castShadows;
  well.add(wellCopMeshA, wellCopMeshB);
  const mossCap = new THREE.Mesh(own(new THREE.SphereGeometry(0.24, 7, 5)), mossMat);
  mossCap.scale.set(1.3, 0.5, 0.9);
  mossCap.position.set(0.62, 0.68, -0.35);
  well.add(mossCap);
  // Cedar posts + little shake roof
  for (const sx of [-0.62, 0.62]) {
    const post = new THREE.Mesh(own(new THREE.BoxGeometry(0.11, 1.55, 0.11)), cedarDarkMat);
    post.position.set(sx, 1.42, 0);
    post.castShadow = castShadows;
    well.add(post);
  }
  const crossbar = new THREE.Mesh(own(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 8)), cedarMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 2.08;
  crossbar.castShadow = castShadows;
  well.add(crossbar);
  const roofSlabs: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const slab = new THREE.BoxGeometry(0.85, 0.05, 1.3);
    slab.rotateX(side * 0.5);
    slab.translate(side * 0.34, 2.42, 0);
    roofSlabs.push(slab);
  }
  const roofMesh = new THREE.Mesh(own(mergeGeometries(roofSlabs, false) ?? roofSlabs[0]), cedarDarkMat);
  roofMesh.castShadow = castShadows;
  well.add(roofMesh);
  const ridge = new THREE.Mesh(own(new THREE.BoxGeometry(0.09, 0.09, 1.36)), cedarMat);
  ridge.position.y = 2.63;
  ridge.castShadow = castShadows;
  well.add(ridge);
  // Rope + bucket
  const rope = new THREE.Mesh(own(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 5)), cedarDarkMat);
  rope.position.y = 1.62;
  well.add(rope);
  const bucket = new THREE.Mesh(own(new THREE.CylinderGeometry(0.16, 0.13, 0.2, 9)), cedarMat);
  bucket.position.y = 1.1;
  bucket.castShadow = castShadows;
  well.add(bucket);
  const bucketBand = new THREE.Mesh(own(new THREE.TorusGeometry(0.155, 0.016, 5, 12)), brassMat);
  bucketBand.rotation.x = Math.PI / 2;
  bucketBand.position.y = 1.05;
  well.add(bucketBand);
  // Wild wood-sorrel trefoil rosettes around the stone well base
  const sorrelParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.25;
    const leaflet = new THREE.IcosahedronGeometry(0.065, 0);
    leaflet.scale(1.18, 0.38, 0.94);
    leaflet.rotateX(0.18);
    leaflet.translate(0, 0.02, 0.058);
    leaflet.rotateY(a);
    sorrelParts.push(leaflet);
  }
  const sorrelGeo = own(mergeGeometries(sorrelParts, false)!);
  for (const g of sorrelParts) g.dispose();
  const sorrelMat = palette.get('wilds_sorrel', { color: '#7D9850', roughness: 0.85, metalness: 0.0 });
  const sorrelTufts = new THREE.InstancedMesh(sorrelGeo, sorrelMat, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.35;
    const rr = 0.98 + rand() * 0.45;
    dummy.position.set(Math.cos(a) * rr, 0.018, Math.sin(a) * rr);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.6);
    dummy.updateMatrix();
    sorrelTufts.setMatrixAt(i, dummy.matrix);
  }
  sorrelTufts.instanceMatrix.needsUpdate = true;
  well.add(sorrelTufts);
  group.add(well);

  // ------------------------------------------------------------------
  // 3. Sorrel Hollow birches (visual twins of hollow_birch_w/s/nw)
  // ------------------------------------------------------------------
  const birchTrunkParts: THREE.BufferGeometry[] = [
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.0),
        new THREE.Vector2(0.165, 0.42),
        new THREE.Vector2(0.12, 1.9),
        new THREE.Vector2(0.075, 2.75),
        new THREE.Vector2(0.0, 2.85),
      ],
      7,
    ),
  ];
  // 3 slender forked upper birch branches reaching into airy foliage clouds
  for (const [len, rz, ry, tx, ty, tz] of [
    [0.95, 0.56, 0.3, 0.06, 2.22, 0.04],
    [0.86, -0.52, 2.2, -0.05, 2.34, 0.02],
    [0.78, 0.48, 4.1, 0.02, 2.42, -0.05],
  ] as const) {
    const bough = new THREE.CylinderGeometry(0.032, 0.062, len, 5);
    bough.translate(0, len * 0.48, 0);
    bough.rotateZ(rz);
    bough.rotateY(ry);
    bough.translate(tx, ty, tz);
    birchTrunkParts.push(bough);
  }
  const birchTrunkProto = mergeGeometries(birchTrunkParts, false)!;
  for (const g of birchTrunkParts) g.dispose();

  // Curved horizontal bark lenticel collars hugging the trunk cylinder (never floating boxes)
  const birchDashProto = new THREE.TorusGeometry(0.135, 0.015, 4, 8, Math.PI * 0.9);
  birchDashProto.rotateX(Math.PI / 2);

  // Airy multi-cluster birch canopies (6 lower/mid + 5 upper tufts; max local Y ~4.35 <= 5.2 / 1.12)
  const birchBaseLobes: THREE.BufferGeometry[] = [];
  for (const [r, sx, sy, sz, x, y, z, ry] of [
    [0.64, 1.15, 0.72, 1.08, 0.0, 2.94, 0.0, 0.2],
    [0.48, 1.08, 0.68, 1.02, -0.52, 2.84, 0.28, 1.2],
    [0.46, 1.08, 0.7, 1.0, 0.54, 2.92, -0.22, 2.4],
    [0.42, 1.05, 0.68, 0.98, -0.22, 2.78, -0.46, 3.8],
    [0.44, 1.06, 0.68, 1.0, 0.28, 2.8, 0.44, 5.1],
  ] as const) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    g.rotateY(ry);
    g.translate(x, y, z);
    birchBaseLobes.push(g);
  }
  const birchCrownProto = own(mergeGeometries(birchBaseLobes, false)!);
  for (const g of birchBaseLobes) g.dispose();

  const birchTopLobes: THREE.BufferGeometry[] = [];
  for (const [r, sx, sy, sz, x, y, z, ry] of [
    [0.52, 1.1, 0.72, 1.04, 0.14, 3.5, -0.08, 0.5],
    [0.4, 1.06, 0.72, 0.98, -0.36, 3.34, 0.2, 1.9],
    [0.36, 1.04, 0.72, 0.98, 0.4, 3.32, 0.22, 3.3],
    [0.34, 1.06, 0.7, 1.0, -0.06, 3.82, -0.14, 4.7],
  ] as const) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    g.rotateY(ry);
    g.translate(x, y, z);
    birchTopLobes.push(g);
  }
  const birchCrownTopProto = own(mergeGeometries(birchTopLobes, false)!);
  for (const g of birchTopLobes) g.dispose();

  const birchSpots = [
    { x: -22.6, z: 16.3, s: 1.0, tilt: 0.06 },
    { x: -19.15, z: 20.7, s: 0.88, tilt: -0.08 },
    { x: -23.1, z: 19.7, s: 1.12, tilt: 0.04 },
  ];
  {
    // Merge trunks + bark lenticels into two meshes; crowns ride two instanced meshes
    const trunkGeos: THREE.BufferGeometry[] = [];
    const dashGeos: THREE.BufferGeometry[] = [];
    for (const b of birchSpots) {
      const trunk = birchTrunkProto.clone();
      trunk.scale(b.s, b.s, b.s);
      trunk.translate(b.x, 0, b.z);
      trunkGeos.push(trunk);
      for (let d = 0; d < 5; d++) {
        const a = rand() * Math.PI * 2;
        const dash = birchDashProto.clone();
        const ringScale = (1.06 - d * 0.1) * b.s;
        dash.scale(ringScale, b.s, ringScale);
        dash.rotateY(a);
        dash.translate(b.x, (0.45 + d * 0.44) * b.s, b.z);
        dashGeos.push(dash);
      }
    }
    birchTrunkProto.dispose();
    birchDashProto.dispose();
    const trunksMesh = new THREE.Mesh(own(mergeGeometries(trunkGeos, false) ?? trunkGeos[0]), birchBarkMat);
    trunksMesh.castShadow = castShadows;
    group.add(trunksMesh);
    const dashesMesh = new THREE.Mesh(own(mergeGeometries(dashGeos, false) ?? dashGeos[0]), birchDashMat);
    group.add(dashesMesh);
    const crownsInst = new THREE.InstancedMesh(birchCrownProto, crownBaseMat, birchSpots.length);
    const crownsTopInst = new THREE.InstancedMesh(birchCrownTopProto, crownTopMat, birchSpots.length);
    for (let i = 0; i < birchSpots.length; i++) {
      const b = birchSpots[i];
      dummy.position.set(b.x, 0, b.z);
      dummy.rotation.set(0, i * 1.7, b.tilt);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      crownsInst.setMatrixAt(i, dummy.matrix);
      crownsTopInst.setMatrixAt(i, dummy.matrix);
    }
    crownsInst.instanceMatrix.needsUpdate = true;
    crownsTopInst.instanceMatrix.needsUpdate = true;
    crownsInst.castShadow = castShadows;
    crownsTopInst.castShadow = castShadows;
    group.add(crownsInst, crownsTopInst);
  }

  // ------------------------------------------------------------------
  // 4. Trail brooklet + cedar footlog on the Sorrel trail (~-11.2, 18.3)
  // ------------------------------------------------------------------
  const brooklet = new THREE.Group();
  brooklet.position.set(-11.2, 0, 18.3);
  addStaticContactShadow(brooklet, shadowTex, 3.4, 1.7, 1.6, 0.015);
  // The raw cylinder already lies flat along Y (its height axis); scale gives a
  // thin ellipse in XZ — no rotation needed.
  const bedGeo = own(new THREE.CylinderGeometry(1.55, 1.7, 0.04, 20));
  bedGeo.scale(1.15, 1.0, 0.62);
  bedGeo.rotateY(Math.PI / 2);
  const bedMesh = new THREE.Mesh(bedGeo, waterDarkMat);
  bedMesh.scale.y = 0.06;
  bedMesh.position.y = 0.045;
  bedMesh.receiveShadow = true;
  brooklet.add(bedMesh);
  const bankStonesA: THREE.BufferGeometry[] = [];
  const bankStonesB: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const st = i % 2 === 0 ? rockGeoA(0.13) : rockGeoB(0.13);
    st.translate(Math.cos(a) * 1.15, 0.05, Math.sin(a) * 0.62);
    (i % 2 === 0 ? bankStonesA : bankStonesB).push(st);
  }
  const bankMeshA = new THREE.Mesh(own(mergeGeometries(bankStonesA, false) ?? bankStonesA[0]), stoneDarkMat);
  const bankMeshB = new THREE.Mesh(own(mergeGeometries(bankStonesB, false) ?? bankStonesB[0]), stoneMidMat);
  bankMeshA.castShadow = castShadows;
  bankMeshB.castShadow = castShadows;
  brooklet.add(bankMeshA, bankMeshB);
  const footlogGeo = own(new THREE.CylinderGeometry(0.15, 0.17, 1.35, 9));
  footlogGeo.rotateZ(Math.PI / 2);
  const footlog = new THREE.Mesh(footlogGeo, cedarDarkMat);
  footlog.position.y = 0.17;
  footlog.castShadow = castShadows;
  brooklet.add(footlog);
  const footlogMoss = new THREE.Mesh(own(new THREE.SphereGeometry(0.12, 6, 5)), mossMat);
  footlogMoss.scale.set(1.5, 0.45, 0.9);
  footlogMoss.position.set(-0.5, 0.24, -0.1);
  brooklet.add(footlogMoss);
  group.add(brooklet);

  // ------------------------------------------------------------------
  // 5. Marigold Lane — wildflower drifts, boulders, signpost, stepping stones
  // ------------------------------------------------------------------
  const laneFlowerSpecs: Array<{ x: number; z: number; kind: number }> = [];
  for (let i = 0; i < 116; i++) {
    // Drift along the trail edges with clustered pulls
    const z = 1.6 + rand() * 13.6;
    const side = rand() < 0.5 ? -1 : 1;
    const x = 20.35 + side * (0.7 + rand() * 1.5);
    if (Math.abs(x - 18.9) < 0.85 && Math.abs(z - 7.4) < 0.85) continue; // boulder_n
    if (Math.abs(x - 21.9) < 0.85 && Math.abs(z - 10.8) < 0.85) continue; // boulder_s
    laneFlowerSpecs.push({ x, z, kind: Math.floor(rand() * 3) });
  }
  for (let i = 0; i < 44; i++) {
    // Dense drift around the wildflower bank (interactable at 20.3, 2.5)
    const a = rand() * Math.PI * 2;
    const rr = rand() * 1.9;
    laneFlowerSpecs.push({ x: 20.3 + Math.cos(a) * rr * 1.3, z: 2.5 + Math.sin(a) * rr, kind: Math.floor(rand() * 3) });
  }
  // Leafy stem + basal rosette + calyx, cupped 5-petal corolla, and flower center (3 instanced draws total, saving 3 draws)
  const laneStemParts: THREE.BufferGeometry[] = [];
  const lStem = new THREE.CylinderGeometry(0.015, 0.024, 0.28, 5);
  lStem.translate(0, 0.14, 0);
  laneStemParts.push(lStem);
  for (let l = 0; l < 3; l++) {
    const la = (l / 3) * Math.PI * 2 + 0.2;
    const leaf = new THREE.ConeGeometry(0.038, 0.14, 4);
    leaf.scale(1.0, 1.0, 0.34);
    leaf.translate(0, 0.065, 0);
    leaf.rotateX(0.95);
    leaf.rotateY(la);
    leaf.translate(Math.sin(la) * 0.018, 0.02, Math.cos(la) * 0.018);
    laneStemParts.push(leaf);
  }
  const lCalyx = new THREE.ConeGeometry(0.034, 0.045, 5);
  lCalyx.rotateX(Math.PI);
  lCalyx.translate(0, 0.265, 0);
  laneStemParts.push(lCalyx);
  const stemGeo = own(mergeGeometries(laneStemParts, false)!);
  for (const g of laneStemParts) g.dispose();

  const lanePetalParts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 5; p++) {
    const pa = (p / 5) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.038, 5, 4);
    petal.scale(0.84, 0.36, 1.32);
    petal.translate(0, 0, 0.048);
    petal.rotateX(-0.24);
    petal.rotateY(pa);
    petal.translate(0, 0.292, 0);
    lanePetalParts.push(petal);
  }
  const headGeo = own(mergeGeometries(lanePetalParts, false)!);
  for (const g of lanePetalParts) g.dispose();

  const centerGeo = own(new THREE.SphereGeometry(0.026, 6, 5));
  centerGeo.scale(1.0, 0.68, 1.0);
  centerGeo.translate(0, 0.304, 0);

  const marigoldBloomMat = palette.get('wilds_marigold', { color: '#E5A93C', roughness: 0.62, metalness: 0.0 });
  const lanePetalMat = palette.get('wilds_lane_petal', { color: '#FFFFFF', roughness: 0.6, metalness: 0.02 });
  const laneCenterMat = palette.get('wilds_lane_center', { color: '#FFFFFF', roughness: 0.56, metalness: 0.02 });
  const stemMatShared = palette.get('wilds_lane_stem', { color: '#5E8062', roughness: 0.85, metalness: 0.0 });

  applyAmbientSway(stemMatShared, { key: 'wilds_lane_stem', maskStart: 0.04, maskEnd: 0.24, amp: 0.015, freq: 2.3 });
  applyAmbientSway(lanePetalMat, { key: 'wilds_lane_petal', maskStart: 0.12, maskEnd: 0.3, amp: 0.018, freq: 2.3 });
  applyAmbientSway(laneCenterMat, { key: 'wilds_lane_center', maskStart: 0.12, maskEnd: 0.3, amp: 0.018, freq: 2.3 });

  const laneTotal = laneFlowerSpecs.length;
  const laneStemsInst = new THREE.InstancedMesh(stemGeo, stemMatShared, laneTotal);
  const laneHeadsInst = new THREE.InstancedMesh(headGeo, lanePetalMat, laneTotal);
  const laneCentersInst = new THREE.InstancedMesh(centerGeo, laneCenterMat, laneTotal);

  const petalTints = ['#E5A93C', '#7B9EC7', '#F5F0E2', '#EDBE66'];
  const centerTints = ['#A45B2A', '#E8B84B', '#E5A93C', '#8F4D26'];
  const flColor = new THREE.Color();

  for (let i = 0; i < laneTotal; i++) {
    const f = laneFlowerSpecs[i];
    const jitterX = (rand() - 0.5) * 0.1;
    const jitterZ = (rand() - 0.5) * 0.1;
    const s = 0.78 + rand() * 0.55;
    dummy.position.set(f.x + jitterX, 0, f.z + jitterZ);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    laneStemsInst.setMatrixAt(i, dummy.matrix);
    laneHeadsInst.setMatrixAt(i, dummy.matrix);
    laneCentersInst.setMatrixAt(i, dummy.matrix);
    const ci = f.kind === 0 && rand() > 0.65 ? 3 : f.kind;
    laneHeadsInst.setColorAt(i, flColor.set(petalTints[ci]));
    laneCentersInst.setColorAt(i, flColor.set(centerTints[ci]));
  }
  laneStemsInst.instanceMatrix.needsUpdate = true;
  laneHeadsInst.instanceMatrix.needsUpdate = true;
  laneCentersInst.instanceMatrix.needsUpdate = true;
  if (laneHeadsInst.instanceColor) laneHeadsInst.instanceColor.needsUpdate = true;
  if (laneCentersInst.instanceColor) laneCentersInst.instanceColor.needsUpdate = true;
  group.add(laneStemsInst, laneHeadsInst, laneCentersInst);

  // Mossy boulders (visual twins of lane_boulder_n/s)
  for (const [bx, bz, bs] of [
    [18.9, 7.4, 1.0],
    [21.9, 10.8, 0.85],
  ] as const) {
    const boulder = new THREE.Group();
    boulder.position.set(bx, 0, bz);
    addStaticContactShadow(boulder, shadowTex, 1.5 * bs, 1.5 * bs, 0.7 * bs, 0.02);
    // BUILD 02 (Doc 05 §1.6): per-instance tint spread — the second boulder
    // wears the flatter river-worn variant and the weathered mid tone.
    const useVariantB = bx > 20;
    const rock = new THREE.Mesh(own(useVariantB ? rockGeoB(0.52 * bs) : rockGeoA(0.52 * bs)), useVariantB ? stoneMidMat : stoneMat);
    if (!useVariantB) rock.scale.set(1.2, 0.72, 1.0);
    rock.position.y = 0.42 * bs;
    rock.rotation.y = bx;
    rock.castShadow = castShadows;
    rock.receiveShadow = true;
    boulder.add(rock);
    const rockLip = new THREE.Mesh(own(new THREE.IcosahedronGeometry(0.3 * bs, 1)), stoneDarkMat);
    rockLip.position.set(0.3 * bs, 0.54 * bs, 0.12 * bs);
    rockLip.scale.set(1.1, 0.6, 0.9);
    rockLip.castShadow = castShadows;
    boulder.add(rockLip);
    const bMoss = new THREE.Mesh(own(new THREE.SphereGeometry(0.3 * bs, 7, 5)), mossMat);
    bMoss.scale.set(1.3, 0.4, 1.0);
    bMoss.position.set(-0.2 * bs, 0.5 * bs, 0.1 * bs);
    boulder.add(bMoss);
    group.add(boulder);
  }

  // Carved lane signpost (world 21.5, 0.8 — obstacle `lane_signpost`)
  const signpost = new THREE.Group();
  signpost.position.set(21.5, 0, 0.8);
  addStaticContactShadow(signpost, shadowTex, 0.8, 0.8, 0.4, 0.018);
  const post = new THREE.Mesh(own(new THREE.CylinderGeometry(0.055, 0.07, 1.25, 7)), cedarDarkMat);
  post.position.y = 0.625;
  post.castShadow = castShadows;
  signpost.add(post);
  const board = new THREE.Mesh(own(new THREE.BoxGeometry(0.72, 0.2, 0.05)), cedarMat);
  board.position.set(0.16, 1.0, 0);
  board.rotation.y = -0.5;
  board.castShadow = castShadows;
  signpost.add(board);
  const boardTrim = new THREE.Mesh(own(new THREE.BoxGeometry(0.76, 0.045, 0.06)), cedarDarkMat);
  boardTrim.position.set(0.16, 1.1, 0);
  boardTrim.rotation.y = -0.5;
  signpost.add(boardTrim);
  const arrowTip = new THREE.Mesh(own(new THREE.ConeGeometry(0.11, 0.22, 4)), cedarMat);
  arrowTip.rotation.set(0, -0.5, Math.PI / 2);
  arrowTip.position.set(0.58, 1.0, 0.0);
  arrowTip.castShadow = castShadows;
  signpost.add(arrowTip);
  const signFinial = new THREE.Mesh(own(new THREE.SphereGeometry(0.06, 6, 5)), brassMat);
  signFinial.position.y = 1.3;
  signpost.add(signFinial);
  group.add(signpost);

  // Stepping stones along the lane centerline
  const stepGeo = own(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 7));
  const stepMat = stoneDarkMat;
  const steps = new THREE.InstancedMesh(stepGeo, stepMat, 13);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const sx = 19.5 + t * 1.9 + (i % 3 - 1) * 0.18;
    const sz = 1.4 + t * 14.6;
    dummy.position.set(sx, 0.018, sz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.4);
    dummy.updateMatrix();
    steps.setMatrixAt(i, dummy.matrix);
  }
  steps.instanceMatrix.needsUpdate = true;
  steps.receiveShadow = true;
  group.add(steps);

  // ------------------------------------------------------------------
  // 6. The Bee Line — wild hive log, cairn, clover cushions
  // ------------------------------------------------------------------
  const beeLog = new THREE.Group();
  beeLog.position.set(11.0, 0, -19.7);
  addStaticContactShadow(beeLog, shadowTex, 2.0, 1.3, 0.9, 0.02);
  const logBodyGeo = own(new THREE.CylinderGeometry(0.26, 0.3, 1.5, 10));
  logBodyGeo.rotateZ(Math.PI / 2);
  logBodyGeo.rotateY(0.25);
  const logBody = new THREE.Mesh(logBodyGeo, cedarDarkMat);
  logBody.position.y = 0.32;
  logBody.castShadow = castShadows;
  logBody.receiveShadow = true;
  beeLog.add(logBody);
  const logFaceGeo = own(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 10));
  logFaceGeo.rotateZ(Math.PI / 2);
  logFaceGeo.rotateY(0.25);
  const logFace = new THREE.Mesh(logFaceGeo, soilMat);
  logFace.position.set(-0.72, 0.32, 0.06);
  beeLog.add(logFace);
  const holeGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6);
    hole.rotateZ(Math.PI / 2);
    hole.rotateY(0.25);
    hole.translate(-0.76, 0.22 + (i % 2) * 0.16, -0.06 + Math.floor(i / 2) * 0.14);
    holeGeos.push(hole);
  }
  const holesMesh = new THREE.Mesh(
    own(mergeGeometries(holeGeos, false) ?? holeGeos[0]),
    palette.get('wilds_hive_hole', { color: '#241C16', roughness: 0.95, metalness: 0.0 }),
  );
  beeLog.add(holesMesh);
  const logMoss = new THREE.Mesh(own(new THREE.SphereGeometry(0.3, 7, 5)), mossMat);
  logMoss.scale.set(1.7, 0.42, 1.0);
  logMoss.position.set(0.1, 0.5, 0.05);
  beeLog.add(logMoss);
  const beeDots = new THREE.InstancedMesh(
    own(new THREE.SphereGeometry(0.035, 5, 4)),
    palette.get('wilds_bee', { color: '#E5A93C', roughness: 0.72, metalness: 0.02 }),
    4,
  );
  for (let i = 0; i < 4; i++) {
    dummy.position.set(-0.5 + i * 0.28, 0.5 + rand() * 0.12, 0.1 + rand() * 0.2);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.9 + rand() * 0.4);
    dummy.updateMatrix();
    beeDots.setMatrixAt(i, dummy.matrix);
  }
  beeDots.instanceMatrix.needsUpdate = true;
  beeLog.add(beeDots);
  group.add(beeLog);

  // Stone cairn (world 8.2, -19.9 — obstacle `beeline_cairn`)
  const cairn = new THREE.Group();
  cairn.position.set(8.2, 0, -19.9);
  addStaticContactShadow(cairn, shadowTex, 0.9, 0.9, 0.45, 0.018);
  const cairnStonesA: THREE.BufferGeometry[] = [];
  const cairnStonesB: THREE.BufferGeometry[] = [];
  let cy = 0;
  for (let i = 0; i < 4; i++) {
    const r = 0.3 - i * 0.055;
    const st = i % 2 === 0 ? rockGeoA(r) : rockGeoB(r);
    st.translate((i % 2 === 0 ? 0.03 : -0.04), cy + r * 0.45, 0);
    cy += r * 0.58;
    (i % 2 === 0 ? cairnStonesA : cairnStonesB).push(st);
  }
  const cairnMeshA = new THREE.Mesh(own(mergeGeometries(cairnStonesA, false) ?? cairnStonesA[0]), stoneMat);
  const cairnMeshB = new THREE.Mesh(own(mergeGeometries(cairnStonesB, false) ?? cairnStonesB[0]), stoneMidMat);
  cairnMeshA.castShadow = castShadows;
  cairnMeshB.castShadow = castShadows;
  cairnMeshA.receiveShadow = true;
  cairnMeshB.receiveShadow = true;
  cairn.add(cairnMeshA, cairnMeshB);
  const cairnMoss = new THREE.Mesh(own(new THREE.SphereGeometry(0.14, 6, 5)), mossMat);
  cairnMoss.scale.set(1.3, 0.5, 1.0);
  cairnMoss.position.set(0.12, 0.5, 0.06);
  cairn.add(cairnMoss);
  group.add(cairn);

  // Sculpted 3-leaflet clover cushions + tiny cream-pink clover blooms along the Bee Line trail
  const beeCloverParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leaf = new THREE.IcosahedronGeometry(0.095, 0);
    leaf.scale(1.22, 0.4, 0.96);
    leaf.rotateX(0.14);
    leaf.translate(0, 0.02, 0.078);
    leaf.rotateY(a);
    beeCloverParts.push(leaf);
  }
  const cloverGeo = own(mergeGeometries(beeCloverParts, false)!);
  for (const g of beeCloverParts) g.dispose();
  const cloverMat = palette.get('wilds_clover', { color: '#5E8F55', roughness: 0.88, metalness: 0.0 });
  const clovers = new THREE.InstancedMesh(cloverGeo, cloverMat, 16);
  const cloverBloomGeo = own(new THREE.DodecahedronGeometry(0.036, 0).scale(1.0, 0.85, 1.0));
  const cloverBloomMat = palette.get('wilds_clover_bloom', { color: '#F3DFDA', roughness: 0.68, metalness: 0.0 });
  const cloverBlooms = new THREE.InstancedMesh(cloverBloomGeo, cloverBloomMat, 8);
  let cbIdx = 0;
  for (let i = 0; i < 16; i++) {
    const t = rand();
    const cx = 7.6 + t * 6.6 + (rand() - 0.5) * 1.6;
    const cz = -18.3 - rand() * 2.2;
    const s = 0.78 + rand() * 0.5;
    dummy.position.set(cx, 0.022, cz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    clovers.setMatrixAt(i, dummy.matrix);
    if (i % 2 === 0 && cbIdx < 8) {
      dummy.position.set(cx + (rand() - 0.5) * 0.09, 0.085 * s, cz + (rand() - 0.5) * 0.09);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      cloverBlooms.setMatrixAt(cbIdx++, dummy.matrix);
    }
  }
  clovers.instanceMatrix.needsUpdate = true;
  cloverBlooms.instanceMatrix.needsUpdate = true;
  group.add(clovers, cloverBlooms);

  // ------------------------------------------------------------------
  // WP-3 counter→visual echo rigs (EnvironmentVisualController static block
  // applies them from composed.worldEchoes). Mobile discipline: one
  // InstancedMesh for the pebbles (hidden instances collapse to zero scale —
  // still a single draw call) and one merged stem mesh for the nosegay stub.
  // ------------------------------------------------------------------
  // Well lip pebble stack: the well remembers every dropped pebble (cap 5).
  const PEBBLE_STACK_CAP = 5;
  const pebbleGeo = own(rockGeoA(0.09));
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, stoneMat, PEBBLE_STACK_CAP);
  pebbleInst.castShadow = castShadows;
  const pebbleAngles = [0.35, 1.28, 2.4, 3.45, 4.6];
  for (let i = 0; i < PEBBLE_STACK_CAP; i++) {
    const a = pebbleAngles[i];
    dummy.position.set(Math.cos(a) * 0.78, 0.8 + (i % 3) * 0.015, Math.sin(a) * 0.78);
    dummy.rotation.set(0.4 + i * 0.37, i * 1.7, 0.2);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  well.add(pebbleInst);
  // Wildflower bank nosegay stub: the picked-today marker at the bank heart —
  // short cut stems + a whisper of twine, hidden again on the next morning.
  const posyStubble = new THREE.Group();
  posyStubble.position.set(20.3, 0, 2.5);
  const stubStemGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const stub = new THREE.CylinderGeometry(0.012, 0.02, 0.1, 4);
    stub.translate(0, 0.05, 0);
    stub.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    stub.rotateZ((rand() - 0.5) * 0.6);
    stubStemGeos.push(stub);
  }
  const stubStemsMesh = new THREE.Mesh(
    own(mergeGeometries(stubStemGeos, false) ?? stubStemGeos[0]),
    stemMatShared,
  );
  const stubTwine = new THREE.Mesh(own(new THREE.TorusGeometry(0.09, 0.012, 5, 10)), cedarDarkMat);
  stubTwine.rotation.x = Math.PI / 2;
  stubTwine.position.y = 0.05;
  posyStubble.add(stubStemsMesh, stubTwine);
  posyStubble.visible = false;
  group.add(posyStubble);

  // ------------------------------------------------------------------
  // WP-4 (Workstream E): Sorrel Hollow garden bed — the first community project
  // anchor (registry: src/game/communityProjects.ts). Four prebuilt stage sub-groups
  // toggled by setGardenStage; the completed transformation persists world-side.
  // Bed visual at (-21.0, 21.3); the interactable stand spot (-20.9, 21.0) stays clear.
  // ------------------------------------------------------------------
  const gardenBed = new THREE.Group();
  gardenBed.position.set(-21.0, 0, 21.3);
  addStaticContactShadow(gardenBed, shadowTex, 1.5, 1.1, 0.5, 0.02);

  const gardenSoilMat = palette.get('wilds_garden_soil', { color: '#5C4636', roughness: 0.94, metalness: 0.0 });
  const brambleMat = palette.get('wilds_bramble', { color: '#46523C', roughness: 0.9, metalness: 0.0 });
  const foxgloveMat = palette.get('wilds_foxglove_bloom', { color: '#C97BA4', roughness: 0.58, metalness: 0.0 });

  // Shared bed frame + soil (stages 1+): cedar frame boards merged into one mesh.
  const frameGeos: THREE.BufferGeometry[] = [];
  for (const [fx, fz, w, d] of [
    [-0.7, 0, 0.14, 1.0],
    [0.7, 0, 0.14, 1.0],
    [0, -0.5, 1.4, 0.14],
    [0, 0.5, 1.4, 0.14],
  ] as const) {
    const board = new THREE.BoxGeometry(w, 0.18, d);
    board.translate(fx, 0.09, fz);
    frameGeos.push(board);
  }
  const frameMesh = new THREE.Mesh(own(mergeGeometries(frameGeos, false) ?? frameGeos[0]), cedarMat);
  frameMesh.castShadow = castShadows;
  frameMesh.receiveShadow = true;
  const soilMesh = new THREE.Mesh(own(new THREE.BoxGeometry(1.3, 0.1, 0.9)), gardenSoilMat);
  soilMesh.position.y = 0.12;
  soilMesh.receiveShadow = true;

  // Stage 0 — forgotten: a bramble tangle swallowing the old bed (merged). The
  // collapsed frame boards hide inside the tangle — no separate mesh needed.
  const gardenForgotten = new THREE.Group();
  const brambleGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const h = 0.55 + rand() * 0.3;
    const arc = new THREE.CylinderGeometry(0.016, 0.024, h, 4);
    // Rotate FIRST (geometry centered), then lift so the rotated extent stays above ground.
    arc.rotateZ((rand() - 0.5) * 1.5);
    arc.rotateX((rand() - 0.5) * 1.2);
    arc.translate((rand() - 0.5) * 1.3, h / 2 + 0.04, (rand() - 0.5) * 0.75);
    brambleGeos.push(arc);
  }
  const brambleMesh = new THREE.Mesh(own(mergeGeometries(brambleGeos, false) ?? brambleGeos[0]), brambleMat);
  brambleMesh.castShadow = castShadows;
  gardenForgotten.add(brambleMesh);

  // Stage 1 — tilled: frame + dark soil ribbons (soil gets raised row ridges via scale).
  const gardenTilled = new THREE.Group();
  gardenTilled.add(frameMesh, soilMesh);

  // Stage 2 — sprouting: 2-leaf sculpted seedlings (merged with shared stem material).
  const gardenSprouts = new THREE.Group();
  const sproutGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const sx = -0.48 + (i % 3) * 0.44 + (rand() - 0.5) * 0.16;
    const sz = -0.28 + Math.floor(i / 3) * 0.26 + (rand() - 0.5) * 0.12;
    const yaw = rand() * Math.PI * 2;
    const stalk = new THREE.CylinderGeometry(0.011, 0.014, 0.1, 4);
    stalk.translate(sx, 0.2, sz);
    sproutGeos.push(stalk);
    for (const side of [-1, 1]) {
      const leaf = new THREE.SphereGeometry(0.032, 5, 4);
      leaf.scale(0.65, 0.35, 1.35);
      leaf.translate(0, 0, 0.032);
      leaf.rotateX(-0.35);
      leaf.rotateY(yaw + (side > 0 ? 0 : Math.PI));
      leaf.translate(sx, 0.24, sz);
      sproutGeos.push(leaf);
    }
  }
  const sproutMesh = new THREE.Mesh(own(mergeGeometries(sproutGeos, false) ?? sproutGeos[0]), stemMatShared);
  for (const g of sproutGeos) g.dispose();
  gardenSprouts.add(sproutMesh);

  // Stage 3 — blooming: lush foliage + arched foxglove bells + multi-petal marigold blooms.
  const gardenBloom = new THREE.Group();
  const foxStemGeos: THREE.BufferGeometry[] = [];
  const foxBellGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const sx = -0.48 + i * 0.24;
    const sz = -0.26 + (i % 2) * 0.48;
    const stemH = 0.36 + (i % 3) * 0.08;
    const stem = new THREE.CylinderGeometry(0.015, 0.024, stemH, 5);
    stem.translate(sx, 0.16 + stemH / 2, sz);
    foxStemGeos.push(stem);
    // Basal leaves per foxglove spike
    for (let l = 0; l < 2; l++) {
      const leaf = new THREE.ConeGeometry(0.045, 0.15, 4);
      leaf.scale(1.0, 1.0, 0.32);
      leaf.translate(0, 0.07, 0);
      leaf.rotateX(1.05);
      leaf.rotateY(i * 1.4 + l * Math.PI);
      leaf.translate(sx, 0.17, sz);
      foxStemGeos.push(leaf);
    }
    for (let b = 0; b < 3; b++) {
      const bell = new THREE.CylinderGeometry(0.016, 0.036, 0.072, 6);
      bell.translate(0, -0.03, 0);
      bell.rotateX(-0.55);
      bell.rotateY((b - 1) * 0.65);
      bell.translate(sx + (b % 2 === 0 ? 0.035 : -0.035), 0.24 + stemH * 0.52 + b * 0.068, sz + 0.028);
      foxBellGeos.push(bell);
    }
  }
  // Low marigold foliage cushions
  const marigoldGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const mx = -0.48 + (i % 3) * 0.45 + (rand() - 0.5) * 0.12;
    const mz = -0.28 + Math.floor(i / 3) * 0.5 + (rand() - 0.5) * 0.12;
    for (let l = 0; l < 3; l++) {
      const leaf = new THREE.ConeGeometry(0.032, 0.11, 4);
      leaf.scale(1.0, 1.0, 0.34);
      leaf.translate(0, 0.05, 0);
      leaf.rotateX(0.96);
      leaf.rotateY((l / 3) * Math.PI * 2 + i);
      leaf.translate(mx, 0.16, mz);
      foxStemGeos.push(leaf);
    }
    for (let p = 0; p < 5; p++) {
      const petal = new THREE.SphereGeometry(0.024, 5, 4);
      petal.scale(0.84, 0.36, 1.28);
      petal.translate(0, 0, 0.03);
      petal.rotateX(-0.22);
      petal.rotateY((p / 5) * Math.PI * 2 + i * 0.4);
      petal.translate(mx, 0.23, mz);
      marigoldGeos.push(petal);
    }
  }
  const foxStemMesh = new THREE.Mesh(own(mergeGeometries(foxStemGeos, false) ?? foxStemGeos[0]), stemMatShared);
  const foxBellMesh = new THREE.Mesh(own(mergeGeometries(foxBellGeos, false) ?? foxBellGeos[0]), foxgloveMat);
  const marigoldMesh = new THREE.Mesh(own(mergeGeometries(marigoldGeos, false) ?? marigoldGeos[0]), marigoldBloomMat);
  for (const g of foxStemGeos) g.dispose();
  for (const g of foxBellGeos) g.dispose();
  for (const g of marigoldGeos) g.dispose();
  gardenBloom.add(foxStemMesh, foxBellMesh, marigoldMesh);

  gardenBed.add(gardenForgotten, gardenTilled, gardenSprouts, gardenBloom);
  group.add(gardenBed);

  return {
    group,
    moundMat,
    crownBaseMat,
    crownTopMat,
    baseColors: {
      mound: new THREE.Color('#7CA85F'),
      crownBase: new THREE.Color('#6B9556'),
      crownTop: new THREE.Color('#82AC68'),
    },
    setWellPebbleStack(count: number) {
      const n = Math.max(0, Math.min(PEBBLE_STACK_CAP, Math.floor(count)));
      for (let i = 0; i < PEBBLE_STACK_CAP; i++) {
        dummy.position.set(Math.cos(pebbleAngles[i]) * 0.78, 0.8 + (i % 3) * 0.015, Math.sin(pebbleAngles[i]) * 0.78);
        dummy.rotation.set(0.4 + i * 0.37, i * 1.7, 0.2);
        dummy.scale.setScalar(i < n ? 1 : 0.0001);
        dummy.updateMatrix();
        pebbleInst.setMatrixAt(i, dummy.matrix);
      }
      pebbleInst.instanceMatrix.needsUpdate = true;
    },
    setPosyBankPickedToday(picked: boolean) {
      posyStubble.visible = picked;
    },
    setGardenStage(stage: number) {
      const s = Math.max(0, Math.min(3, Math.floor(stage)));
      gardenForgotten.visible = s === 0;
      gardenTilled.visible = s >= 1;
      gardenSprouts.visible = s >= 2;
      gardenBloom.visible = s >= 3;
    },
    dispose() {
      group.removeFromParent();
      for (const geo of ownedGeos) geo.dispose();
    },
  };
}
