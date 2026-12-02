/**
 * Procedural ambient songbirds — skill: animate-procedural-birds
 *
 * Zero per-frame allocations. Origin strictly between the planted feet (y = 0).
 * Composite species-readable silhouette: sculpted body, breast bib, independent
 * head pivot (with brow accent, tapered beak, and eye sockets), two-tract
 * folding wings (primaries + pale covert wing-bar), fanned tail, grounded legs
 * with wrapped toes, and a soft contact shadow disc.
 *
 * Includes:
 * - `createProceduralSongbird(opts)`: reusable per-bird rig with `pose(seconds, flightWeight)`
 *   and autonomous `updateCycle(seconds)` (perch → hop → brief flutter takeoff → settle).
 * - `computeBirdCyclePose(seconds, phaseSeed, out)`: pure deterministic cycle math.
 * - `NEIGHBORHOOD_BIRD_ANCHORS` & `buildNeighborhoodBirdsRig`: Mirror Pond, Cedar Bridge,
 *   and Plaza Noticeboard songbirds wired into `EnvironmentVisualController`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialPalette } from '../materials';

export type BirdSpecies = 'wren' | 'robin' | 'finch' | 'wagtail' | 'sparrow';

interface SpeciesProfile {
  plumageColor: string;
  breastColor: string;
  wingBarColor: string;
  browColor: string;
  beakColor: string;
  tailScale: number;
  tailPitchBase: number;
  scale: number;
}

export const SPECIES_PROFILES: Record<BirdSpecies, SpeciesProfile> = {
  wren: {
    plumageColor: '#7A5642',
    breastColor: '#EBD9BE',
    wingBarColor: '#BFA584',
    browColor: '#F5EAD6',
    beakColor: '#D49A3A',
    tailScale: 0.92,
    tailPitchBase: 0.24,
    scale: 1.0,
  },
  robin: {
    plumageColor: '#566C7E',
    breastColor: '#D67B5A',
    wingBarColor: '#DCE2E6',
    browColor: '#8CA0B0',
    beakColor: '#D99B38',
    tailScale: 1.0,
    tailPitchBase: 0.08,
    scale: 1.04,
  },
  finch: {
    plumageColor: '#6D6644',
    breastColor: '#E3B94E',
    wingBarColor: '#F6E8BA',
    browColor: '#F0D578',
    beakColor: '#DFB062',
    tailScale: 0.95,
    tailPitchBase: 0.06,
    scale: 0.96,
  },
  wagtail: {
    plumageColor: '#3C434A',
    breastColor: '#F4EEE2',
    wingBarColor: '#EAE4D8',
    browColor: '#F7F3EA',
    beakColor: '#484542',
    tailScale: 1.46,
    tailPitchBase: 0.04,
    scale: 1.08,
  },
  sparrow: {
    plumageColor: '#5B4031',
    breastColor: '#F6EDE0',
    wingBarColor: '#EAD7B9',
    browColor: '#F3E6D0',
    beakColor: '#D49D4A',
    tailScale: 1.02,
    tailPitchBase: 0.1,
    scale: 1.06,
  },
};

export interface ProceduralBirdOptions {
  species?: BirdSpecies;
  plumageColor?: string;
  breastColor?: string;
  wingBarColor?: string;
  browColor?: string;
  beakColor?: string;
  scale?: number;
  /** Seed for slight variation in timing and phase. */
  seed?: number;
  /** Optional shared palette so birds respond cleanly to golden/dusk lighting. */
  palette?: MaterialPalette;
  /** Optional soft radial contact shadow texture. */
  shadowTex?: THREE.Texture;
}

export interface BirdCyclePose {
  flightWeight: number;
  arcY: number;
  arcZ: number;
  crouchY: number;
  feetTuck: number;
  pitchTilt: number;
}

export interface ProceduralBird {
  root: THREE.Group;
  eyes: THREE.Object3D[];
  /** Exposed for rig structure & feet-grounding verification in unit tests. */
  readonly species: BirdSpecies;
  readonly wingLeft: THREE.Group;
  readonly wingRight: THREE.Group;
  readonly feetGroup: THREE.Group;
  readonly bodyGroup: THREE.Group;
  /** 0 = fully folded on perch, 1 = open flight pose. */
  pose(seconds: number, flightWeight: number): void;
  /** Deterministic autonomous cycle: perch → hop → brief flutter → settle. */
  updateCycle(seconds: number): void;
  dispose(): void;
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep01(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/**
 * Pure deterministic perch → anticipation crouch → brief flutter takeoff →
 * landing recovery cycle driven strictly by elapsed seconds.
 * Zero allocations; identical pose at 30 fps and 60 fps.
 */
export function computeBirdCyclePose(
  seconds: number,
  phaseSeed: number,
  out: BirdCyclePose,
): BirdCyclePose {
  const cyclePeriod = 15.0;
  const phase = (((seconds + phaseSeed * cyclePeriod) % cyclePeriod) + cyclePeriod) % cyclePeriod;

  // 11.4s..11.75s: crisp anticipation crouch before takeoff
  // 11.75s..13.55s: brief fluttering wing-lift arc (max ~0.26m so perches stay clear)
  // 13.55s..14.05s: landing recovery dip
  if (phase >= 11.4 && phase < 11.75) {
    const t = (phase - 11.4) / 0.35;
    const bell = Math.sin(t * Math.PI);
    out.flightWeight = 0.08 * t;
    out.arcY = 0;
    out.arcZ = 0;
    out.crouchY = -0.011 * bell;
    out.feetTuck = 0;
    out.pitchTilt = 0.14 * bell;
  } else if (phase >= 11.75 && phase < 13.55) {
    const u = (phase - 11.75) / 1.8;
    const arch = Math.sin(u * Math.PI);
    const wingOpen = smoothstep01(u < 0.18 ? u / 0.18 : u > 0.82 ? (1 - u) / 0.18 : 1);
    out.flightWeight = wingOpen;
    out.arcY = arch * 0.24;
    out.arcZ = Math.sin(u * Math.PI * 2) * 0.035;
    out.crouchY = 0;
    out.feetTuck = arch > 0.2 ? smoothstep01((arch - 0.2) / 0.6) : 0;
    out.pitchTilt = -0.22 * Math.cos(u * Math.PI);
  } else if (phase >= 13.55 && phase < 14.05) {
    const t = (phase - 13.55) / 0.5;
    const settle = Math.sin(t * Math.PI) * (1 - t * 0.5);
    out.flightWeight = 0.12 * (1 - t);
    out.arcY = 0;
    out.arcZ = 0;
    out.crouchY = -0.009 * settle;
    out.feetTuck = 0;
    out.pitchTilt = 0.12 * settle;
  } else {
    out.flightWeight = 0;
    out.arcY = 0;
    out.arcZ = 0;
    out.crouchY = 0;
    out.feetTuck = 0;
    out.pitchTilt = 0;
  }
  return out;
}

function buildGroundedFeetGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const lx = side * 0.018;
    // Tarsus shank rising cleanly from toe hub at y = 0.004 into belly
    const tarsus = new THREE.CylinderGeometry(0.0045, 0.0055, 0.034, 5);
    tarsus.translate(lx, 0.02, 0.006);
    parts.push(tarsus);

    // Three splayed front toes + one hind hallux resting flush along y = 0.003
    for (const yaw of [-0.36, 0, 0.36]) {
      const toe = new THREE.CylinderGeometry(0.0028, 0.0022, 0.026, 4);
      toe.rotateX(Math.PI / 2);
      toe.translate(0, 0, 0.013);
      toe.rotateY(yaw);
      toe.translate(lx, 0.003, 0.008);
      parts.push(toe);
    }
    const hind = new THREE.CylinderGeometry(0.0028, 0.0022, 0.018, 4);
    hind.rotateX(Math.PI / 2);
    hind.translate(lx, 0.003, -0.004);
    parts.push(hind);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return merged;
}

export function createProceduralSongbird(opts: ProceduralBirdOptions = {}): ProceduralBird {
  const species: BirdSpecies = opts.species ?? 'wren';
  const profile = SPECIES_PROFILES[species];
  const scale = opts.scale ?? profile.scale;
  const seed = opts.seed ?? 42;
  const rand = seeded(seed);

  const plumage = opts.plumageColor ?? profile.plumageColor;
  const breast = opts.breastColor ?? profile.breastColor;
  const wingBar = opts.wingBarColor ?? profile.wingBarColor;
  const brow = opts.browColor ?? profile.browColor;
  const beakCol = opts.beakColor ?? profile.beakColor;
  const palette = opts.palette;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const makeMat = (hex: string, roughness: number, metalness = 0.01): THREE.Material => {
    if (palette) {
      return palette.standard(hex, roughness, metalness);
    }
    const m = new THREE.MeshBasicMaterial({ color: hex });
    ownedMats.push(m);
    return m;
  };

  const plumMat = makeMat(plumage, 0.85, 0.01);
  const breastMat = makeMat(breast, 0.86, 0.01);
  const wingBarMat = makeMat(wingBar, 0.82, 0.01);
  const browMat = makeMat(brow, 0.84, 0.01);
  const beakMat = makeMat(beakCol, 0.44, 0.05);
  const eyeMat = makeMat('#241D18', 0.2, 0.05);
  const catchlightMat = makeMat('#FAF5EC', 0.15, 0.02);
  const legMat = makeMat('#5C4030', 0.8, 0.02);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#2A221C',
    map: opts.shadowTex ?? null,
    transparent: true,
    opacity: opts.shadowTex ? 0.34 : 0.22,
    depthWrite: false,
  });
  ownedMats.push(shadowMat);

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Body pivot lifts cleanly on perch hops while planted feet stay fixed on perch
  const bodyGroup = new THREE.Group();

  // --- Torso + breast bib (sculpted clay silhouette) ---
  const bodyGeo = ownGeo(new THREE.SphereGeometry(0.056, 9, 7));
  bodyGeo.scale(0.84, 0.9, 1.32);
  const body = new THREE.Mesh(bodyGeo, plumMat);
  body.position.set(0, 0.062, 0);

  const breastGeo = ownGeo(new THREE.SphereGeometry(0.044, 8, 6));
  breastGeo.scale(0.84, 0.88, 0.98);
  const breastMesh = new THREE.Mesh(breastGeo, breastMat);
  breastMesh.position.set(0, 0.053, 0.032);

  // --- Head pivot (crown, supercilium brow streak, tapered bill, catchlight eyes) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.112, 0.05);
  const headGeo = ownGeo(new THREE.SphereGeometry(0.039, 8, 6));
  const head = new THREE.Mesh(headGeo, plumMat);

  // Subtle eyebrow markings for species readability at isometric zoom
  const browGeo = ownGeo(new THREE.BoxGeometry(0.01, 0.008, 0.036));
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.022, 0.017, 0.016);
  browL.rotation.y = 0.25;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.022, 0.017, 0.016);
  browR.rotation.y = -0.25;

  const beakGeo = ownGeo(new THREE.ConeGeometry(0.011, 0.04, 5));
  beakGeo.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, -0.003, 0.044);

  // Eyes + tiny specular catchlights as child objects inside animated head space
  const eyeGeo = ownGeo(new THREE.SphereGeometry(0.0082, 6, 5));
  const glintGeo = ownGeo(new THREE.SphereGeometry(0.0028, 4, 4));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.02, 0.008, 0.027);
  const glintL = new THREE.Mesh(glintGeo, catchlightMat);
  glintL.position.set(-0.0025, 0.0028, 0.0055);
  eyeL.add(glintL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.02, 0.008, 0.027);
  const glintR = new THREE.Mesh(glintGeo, catchlightMat);
  glintR.position.set(0.0025, 0.0028, 0.0055);
  eyeR.add(glintR);

  headPivot.add(head, browL, browR, beak, eyeL, eyeR);

  // --- Wings (two overlapping feather tracts per side: primary + pale covert wing-bar) ---
  // Uses identical geometry for folded (0) and open flight (1) poses.
  const wingPrimaryShape = new THREE.Shape();
  wingPrimaryShape.moveTo(0, 0.024);
  wingPrimaryShape.lineTo(0.088, 0.012);
  wingPrimaryShape.lineTo(0.108, -0.012);
  wingPrimaryShape.lineTo(0.042, -0.03);
  wingPrimaryShape.lineTo(0, -0.024);
  wingPrimaryShape.closePath();
  const primaryGeo = ownGeo(
    new THREE.ExtrudeGeometry(wingPrimaryShape, {
      depth: 0.007,
      bevelEnabled: false,
      curveSegments: 2,
    }),
  );
  primaryGeo.rotateX(-Math.PI / 2);

  const covertShape = new THREE.Shape();
  covertShape.moveTo(0, 0.022);
  covertShape.lineTo(0.062, 0.016);
  covertShape.lineTo(0.068, -0.016);
  covertShape.lineTo(0, -0.02);
  covertShape.closePath();
  const covertGeo = ownGeo(
    new THREE.ExtrudeGeometry(covertShape, {
      depth: 0.009,
      bevelEnabled: false,
      curveSegments: 2,
    }),
  );
  covertGeo.rotateX(-Math.PI / 2);

  const wingLRoot = new THREE.Group();
  wingLRoot.position.set(-0.032, 0.075, 0.008);
  const wingLPrimary = new THREE.Mesh(primaryGeo, plumMat);
  wingLPrimary.scale.x = -1;
  const wingLCovert = new THREE.Mesh(covertGeo, wingBarMat);
  wingLCovert.scale.x = -1;
  wingLCovert.position.set(0, 0.003, 0.004);
  wingLRoot.add(wingLPrimary, wingLCovert);

  const wingRRoot = new THREE.Group();
  wingRRoot.position.set(0.032, 0.075, 0.008);
  const wingRPrimary = new THREE.Mesh(primaryGeo, plumMat);
  const wingRCovert = new THREE.Mesh(covertGeo, wingBarMat);
  wingRCovert.position.set(0, 0.003, 0.004);
  wingRRoot.add(wingRPrimary, wingRCovert);

  // --- Tail (species-scaled fan silhouette) ---
  const tailLen = 0.098 * profile.tailScale;
  const tailGeo = ownGeo(new THREE.CylinderGeometry(0.011, 0.024, tailLen, 5));
  tailGeo.scale(1.25, 1.0, 0.35);
  tailGeo.translate(0, tailLen * 0.5, 0);
  tailGeo.rotateX(-Math.PI * 0.44);
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.068, -0.048);
  const tail = new THREE.Mesh(tailGeo, plumMat);
  tailPivot.add(tail);

  bodyGroup.add(body, breastMesh, headPivot, wingLRoot, wingRRoot, tailPivot);

  // --- Grounded feet + wrapped toes (planted fixed at y = 0; tucked in flight) ---
  const feetGroup = new THREE.Group();
  const feetGeo = ownGeo(buildGroundedFeetGeometry());
  const feetMesh = new THREE.Mesh(feetGeo, legMat);
  feetGroup.add(feetMesh);

  // --- Soft contact shadow disc resting just above perch ---
  const shadowGeo = ownGeo(new THREE.PlaneGeometry(0.15, 0.15));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.008;
  shadow.renderOrder = -1;

  root.add(bodyGroup, feetGroup, shadow);

  const phaseHead = rand() * Math.PI * 2;
  const phaseTail = rand() * Math.PI * 2;
  const phaseHop = rand() * Math.PI * 2;
  const cycleSeed = rand();
  const _cyclePose: BirdCyclePose = {
    flightWeight: 0,
    arcY: 0,
    arcZ: 0,
    crouchY: 0,
    feetTuck: 0,
    pitchTilt: 0,
  };
  const baseShadowOpacity = opts.shadowTex ? 0.34 : 0.22;

  const applyPose = (seconds: number, flightWeight: number, cycle?: BirdCyclePose) => {
    const fw = Math.min(1, Math.max(0, flightWeight));

    // Hop on perch when not airborne
    const hopT = seconds * 0.85 + phaseHop;
    const hop = Math.pow(Math.max(0, Math.sin(hopT)), 10) * 0.042 * (1 - fw);

    const arcY = cycle?.arcY ?? 0;
    const arcZ = cycle?.arcZ ?? 0;
    const crouchY = cycle?.crouchY ?? 0;
    const feetTuck = cycle?.feetTuck ?? Math.max(0, (fw - 0.2) / 0.8);
    const pitchTilt = cycle?.pitchTilt ?? 0;

    // Total vertical lift: hop + flight arc
    const totalLift = hop + arcY;
    bodyGroup.position.set(0, totalLift + crouchY, arcZ);
    bodyGroup.rotation.x = pitchTilt;

    // Planted feet remain locked to y = 0 until takeoff, then tuck cleanly under breast
    feetGroup.position.set(0, arcY + feetTuck * 0.022, arcZ);
    feetGroup.rotation.x = -0.75 * feetTuck;

    // Independent head scanning turns & inquisitive tilt
    const ht = seconds * 1.55 + phaseHead;
    headPivot.rotation.y = Math.sin(ht) * 0.44;
    headPivot.rotation.x = Math.sin(ht * 1.4) * 0.12 - pitchTilt * 0.4;

    // Expressive species tail flicks (wagtail bobs noticeably)
    const tt = seconds * (species === 'wagtail' ? 3.8 : 2.8) + phaseTail;
    const flickAmp = species === 'wagtail' ? 0.24 : 0.16;
    tailPivot.rotation.x = profile.tailPitchBase + Math.sin(tt) * flickAmp;
    tailPivot.rotation.z = Math.sin(tt * 0.7) * 0.08;

    // Two-tract wings fold snugly against flanks at rest (fw = 0) and sweep open/flap (fw = 1)
    const foldYawL = THREE.MathUtils.lerp(-1.28, -0.08, fw);
    const foldYawR = THREE.MathUtils.lerp(1.28, 0.08, fw);
    const foldRoll = THREE.MathUtils.lerp(0.55, 0.05, fw);
    const flap = fw > 0.12 ? Math.sin(seconds * 19.0 + cycleSeed * 6.0) * 0.48 * fw : 0;

    wingLRoot.rotation.set(fw * 0.22, foldYawL, foldRoll - flap);
    wingRRoot.rotation.set(fw * 0.22, foldYawR, -foldRoll + flap);

    // Contact shadow softens & scales slightly as bird lifts off perch
    const liftNorm = Math.min(1, totalLift / 0.26);
    shadow.scale.setScalar(1 - liftNorm * 0.35);
    shadowMat.opacity = Math.max(0.05, baseShadowOpacity * (1 - liftNorm * 0.65));
  };

  const bird: ProceduralBird = {
    root,
    eyes: [eyeL, eyeR],
    species,
    wingLeft: wingLRoot,
    wingRight: wingRRoot,
    feetGroup,
    bodyGroup,
    pose(seconds: number, flightWeight: number) {
      applyPose(seconds, flightWeight);
    },
    updateCycle(seconds: number) {
      computeBirdCyclePose(seconds, cycleSeed, _cyclePose);
      applyPose(seconds, _cyclePose.flightWeight, _cyclePose);
    },
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      root.clear();
    },
  };

  bird.pose(0, 0);
  return bird;
}

// ---------------------------------------------------------------------------
// Neighborhood Living Birds Rig (Mirror Pond, Cedar Bridge, Noticeboard)
// ---------------------------------------------------------------------------

export interface NeighborhoodBirdAnchor {
  id: string;
  species: BirdSpecies;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Verified perch positions matching exact scene geometry tops:
 * - pond_pier_wagtail: top of Mirror Pond cedar mooring post (local -0.48, 1.28, -0.58 + pier 0.62, 1.84 + pond 1.6, 14.0)
 * - noticeboard_wren: ridge peak of Neighborhood Noticeboard terracotta hood (4.4 + 0.36, 1.76 + 0.24 + 0.028, -3.2)
 * - bridge_sparrow: top rail of Arched Cedar Footbridge NE span (-2.9 + 1.12, 1.445, 14.0 - 0.75)
 */
export const NEIGHBORHOOD_BIRD_ANCHORS: readonly NeighborhoodBirdAnchor[] = [
  {
    id: 'pond_pier_wagtail',
    species: 'wagtail',
    x: 1.74,
    y: 1.28,
    z: 15.26,
    yaw: -0.65,
  },
  {
    id: 'noticeboard_wren',
    species: 'wren',
    x: 4.76,
    y: 2.028,
    z: -3.2,
    yaw: 0.42,
  },
  {
    id: 'bridge_sparrow',
    species: 'sparrow',
    x: -1.78,
    y: 1.445,
    z: 13.25,
    yaw: 0.42,
  },
] as const;

export interface NeighborhoodBirdsRig {
  group: THREE.Group;
  readonly birdCount: number;
  readonly birds: readonly ProceduralBird[];
  update(elapsed: number, active: boolean): void;
  dispose(): void;
}

export function buildNeighborhoodBirdsRig(opts: {
  palette?: MaterialPalette;
  shadowTex?: THREE.Texture;
} = {}): NeighborhoodBirdsRig {
  const group = new THREE.Group();
  const birds: ProceduralBird[] = [];

  for (let i = 0; i < NEIGHBORHOOD_BIRD_ANCHORS.length; i++) {
    const a = NEIGHBORHOOD_BIRD_ANCHORS[i];
    const bird = createProceduralSongbird({
      species: a.species,
      seed: 109 + i * 37,
      palette: opts.palette,
      shadowTex: opts.shadowTex,
    });
    bird.root.position.set(a.x, a.y, a.z);
    bird.root.rotation.y = a.yaw;
    group.add(bird.root);
    birds.push(bird);
  }

  const rig: NeighborhoodBirdsRig = {
    group,
    birdCount: birds.length,
    birds,
    update(elapsed: number, active: boolean) {
      group.visible = active;
      if (!active) return;
      for (let i = 0; i < birds.length; i++) {
        birds[i].updateCycle(elapsed);
      }
    },
    dispose() {
      for (const b of birds) b.dispose();
      group.clear();
    },
  };

  rig.update(0, false);
  return rig;
}
