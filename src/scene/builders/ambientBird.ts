/**
 * Procedural ambient songbird — skill: animate-procedural-birds
 *
 * Zero per-frame allocations. Origin between the feet. Separate body, head,
 * left/right wing tracts, tail. pose(seconds, flightWeight) drives fold/open,
 * hop, head turns and tail flicks. Soft contact shadow disc included.
 *
 * Designed for LITTLE SOMEWHERE storybook diorama (shared materials, software-GL safe).
 */
import * as THREE from 'three';

export interface ProceduralBirdOptions {
  plumageColor?: string;
  breastColor?: string;
  beakColor?: string;
  scale?: number;
  /** Seed for slight variation in proportions / timing. */
  seed?: number;
}

export interface ProceduralBird {
  root: THREE.Group;
  eyes: THREE.Object3D[];
  /** 0 = fully folded, 1 = open flight pose */
  pose(seconds: number, flightWeight: number): void;
  dispose(): void;
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralSongbird(opts: ProceduralBirdOptions = {}): ProceduralBird {
  const scale = opts.scale ?? 1;
  const rand = seeded(opts.seed ?? 42);
  const plumage = opts.plumageColor ?? '#7A5642';
  const breast = opts.breastColor ?? '#EBD9BE';
  const beakCol = opts.beakColor ?? '#E2A23B';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const ownMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Materials (MeshBasic for software-GL friendliness + low cost)
  const plumMat = ownMat(new THREE.MeshBasicMaterial({ color: plumage }));
  const breastMat = ownMat(new THREE.MeshBasicMaterial({ color: breast }));
  const beakMat = ownMat(new THREE.MeshBasicMaterial({ color: beakCol }));
  const eyeMat = ownMat(new THREE.MeshBasicMaterial({ color: '#2A221C' }));
  const shadowMat = ownMat(
    new THREE.MeshBasicMaterial({
      color: '#2A221C',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );

  // --- Body (origin between feet) ---
  const bodyGeo = ownGeo(new THREE.SphereGeometry(0.055, 8, 7));
  bodyGeo.scale(0.82, 0.9, 1.28);
  const body = new THREE.Mesh(bodyGeo, plumMat);
  body.position.set(0, 0.058, 0);

  const breastGeo = ownGeo(new THREE.SphereGeometry(0.042, 7, 6));
  breastGeo.scale(0.8, 0.85, 0.95);
  const breastMesh = new THREE.Mesh(breastGeo, breastMat);
  breastMesh.position.set(0, 0.048, 0.032);

  // --- Head pivot (independent motion) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.108, 0.048);
  const headGeo = ownGeo(new THREE.SphereGeometry(0.038, 7, 6));
  const head = new THREE.Mesh(headGeo, plumMat);
  const beakGeo = ownGeo(new THREE.ConeGeometry(0.011, 0.036, 5));
  beakGeo.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, -0.003, 0.042);

  // Eyes as child objects for future focus / look-at
  const eyeGeo = ownGeo(new THREE.SphereGeometry(0.008, 5, 4));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.018, 0.008, 0.028);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.018, 0.008, 0.028);
  headPivot.add(head, beak, eyeL, eyeR);

  // --- Wings (two tracts per side: primary + covert) ---
  // Same geometry used for folded and open poses; flightWeight drives rotation.
  const primaryGeo = ownGeo(new THREE.PlaneGeometry(0.095, 0.055));
  primaryGeo.translate(0.047, 0, 0);
  primaryGeo.rotateX(-Math.PI / 2);
  const covertGeo = ownGeo(new THREE.PlaneGeometry(0.065, 0.048));
  covertGeo.translate(0.032, 0, 0);
  covertGeo.rotateX(-Math.PI / 2);

  const wingLRoot = new THREE.Group();
  wingLRoot.position.set(-0.028, 0.072, 0.005);
  const wingLPrimary = new THREE.Mesh(primaryGeo, plumMat);
  wingLPrimary.scale.x = -1; // mirror
  const wingLCovert = new THREE.Mesh(covertGeo, plumMat);
  wingLCovert.scale.x = -1;
  wingLCovert.position.z = 0.008;
  wingLRoot.add(wingLPrimary, wingLCovert);

  const wingRRoot = new THREE.Group();
  wingRRoot.position.set(0.028, 0.072, 0.005);
  const wingRPrimary = new THREE.Mesh(primaryGeo, plumMat);
  const wingRCovert = new THREE.Mesh(covertGeo, plumMat);
  wingRCovert.position.z = 0.008;
  wingRRoot.add(wingRPrimary, wingRCovert);

  // --- Tail ---
  const tailGeo = ownGeo(new THREE.ConeGeometry(0.022, 0.095, 5));
  tailGeo.rotateX(-Math.PI * 0.62);
  const tail = new THREE.Mesh(tailGeo, plumMat);
  tail.position.set(0, 0.078, -0.078);

  // --- Soft contact shadow (project style) ---
  const shadowGeo = ownGeo(new THREE.CircleGeometry(0.07, 12));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.012;
  shadow.renderOrder = -1;

  // Legs (simple planted posts — fixed until takeoff)
  const legGeo = ownGeo(new THREE.CylinderGeometry(0.006, 0.008, 0.028, 5));
  const legMat = ownMat(new THREE.MeshBasicMaterial({ color: '#5C4030' }));
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.position.set(-0.018, 0.014, 0.01);
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.position.set(0.018, 0.014, 0.01);

  root.add(body, breastMesh, headPivot, wingLRoot, wingRRoot, tail, shadow, legL, legR);

  // Phase offsets for independent motion
  const phaseHead = rand() * Math.PI * 2;
  const phaseTail = rand() * Math.PI * 2;
  const phaseHop = rand() * Math.PI * 2;

  const bird: ProceduralBird = {
    root,
    eyes: [eyeL, eyeR],
    pose(seconds: number, flightWeight: number) {
      const fw = Math.min(1, Math.max(0, flightWeight));

      // Hop (rare, sharp) — planted feet stay fixed; whole body lifts
      const hopT = seconds * 0.85 + phaseHop;
      const hop = Math.pow(Math.max(0, Math.sin(hopT)), 10) * 0.048 * (1 - fw * 0.7);
      root.position.y = hop;

      // Head independent turns
      const ht = seconds * 1.55 + phaseHead;
      headPivot.rotation.y = Math.sin(ht) * 0.42;
      headPivot.rotation.x = Math.sin(ht * 1.4) * 0.12;

      // Tail flicks
      const tt = seconds * 2.9 + phaseTail;
      tail.rotation.x = Math.sin(tt) * 0.16;
      tail.rotation.z = Math.sin(tt * 0.7) * 0.08;

      // Wings: folded (resting against body) → open (flight)
      // flightWeight 0 = folded, 1 = open + slight flap
      const foldAngle = THREE.MathUtils.lerp(0.15, -0.95, fw); // Z rotation opens wing
      const flap = fw > 0.15 ? Math.sin(seconds * 18) * 0.35 * fw : 0;
      wingLRoot.rotation.z = foldAngle - flap;
      wingRRoot.rotation.z = -foldAngle + flap;
      // Slight X lift when open
      wingLRoot.rotation.x = fw * 0.25;
      wingRRoot.rotation.x = fw * 0.25;

      // Soft shadow scales a little with hop and flutter lift
      const lift = hop + fw * 0.08;
      shadow.scale.setScalar(Math.max(0.45, 1 - lift * 3.5));
      shadowMat.opacity = Math.max(0.05, 0.22 - lift * 1.2);
    },
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      root.clear();
    },
  };

  // Initial resting pose
  bird.pose(0, 0);
  return bird;
}
