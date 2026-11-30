import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ResidentAppearance } from '../../game/types';
import type { BodyArchetype } from './characters';

export type CharacterArchetypeKey =
  | 'player'
  | 'clara'
  | 'arthur'
  | 'mina'
  | 'jun'
  | 'barnaby'
  | 'sora'
  | 'toby'
  | 'nora'
  | 'pip'
  | 'rowan';

/**
 * Normalizes geometry attributes (position, normal, uv, optional color) and merges
 * multiple geometries into a single draw call, disposing all intermediate pieces.
 */
export function safeMerge(
  geos: Array<THREE.BufferGeometry | null | undefined>,
  withVertexColors = false,
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const src of geos) {
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();

    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const posAttr = g.getAttribute('position');
    if (!posAttr) {
      g.dispose();
      continue;
    }
    if (!g.getAttribute('uv')) {
      const uvs = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        uvs[i * 2] = posAttr.getX(i) * 0.5 + 0.5;
        uvs[i * 2 + 1] = posAttr.getY(i) * 0.5 + 0.5;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    if (withVertexColors && !g.getAttribute('color')) {
      const cols = new Float32Array(posAttr.count * 3);
      cols.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    } else if (!withVertexColors && g.getAttribute('color')) {
      g.deleteAttribute('color');
    }
    if (g.getAttribute('tangent')) {
      g.deleteAttribute('tangent');
    }
    prepared.push(g);
  }

  if (prepared.length === 0) {
    return new THREE.BufferGeometry();
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) {
    return new THREE.BufferGeometry();
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Stamps a uniform linear vertex color onto every vertex of a geometry (for merged multi-tone props).
 */
export function paintGeometryColor(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Hand-sculpted figurine head built over a parameterized SphereGeometry(headR, 20, 16)
 * so downstream `SphereGeometry.parameters.radius` contracts remain untouched while
 * adding soft cheekbones, gentle jaw/chin taper, subtle orbital planes, and occipital roundness.
 */
export function buildSculptedHeadGeo(headR: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(headR, 20, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const invR = 1 / headR;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x * invR;
    const ny = y * invR;
    const nz = z * invR;

    // Gentle chin & lower-jaw taper, leaving soft sculpted cheeks
    if (ny < 0.05) {
      const lowT = Math.min(1, (0.05 - ny) / 0.95);
      // Narrow jaw subtly while softly rounding the lower chin forward
      x *= 1 - 0.055 * lowT * (1 - 0.35 * Math.max(0, nz));
      if (nz > 0.15) {
        y -= headR * 0.028 * lowT * nz;
        z += headR * 0.015 * Math.sin(lowT * Math.PI) * nz;
      }
    }

    // Soft cheekbone warmth (front-lower-lateral fullness)
    const cheekDistL = Math.hypot(nx + 0.5, ny + 0.16, nz - 0.78);
    const cheekDistR = Math.hypot(nx - 0.5, ny + 0.16, nz - 0.78);
    const cheekBoost =
      Math.max(0, 1 - cheekDistL / 0.52) + Math.max(0, 1 - cheekDistR / 0.52);
    if (cheekBoost > 0) {
      const f = cheekBoost * 0.045;
      x *= 1 + f * 0.5;
      z += headR * f * 0.65;
    }

    // Subtle orbital eye plane so eyes nest like hand-pressed clay rather than floating
    const eyeDistL = Math.hypot(nx + 0.38, ny - 0.08, nz - 0.88);
    const eyeDistR = Math.hypot(nx - 0.38, ny - 0.08, nz - 0.88);
    const orbitalIndent =
      Math.max(0, 1 - eyeDistL / 0.34) + Math.max(0, 1 - eyeDistR / 0.34);
    if (orbitalIndent > 0) {
      z -= headR * 0.022 * orbitalIndent;
    }

    // Keep back of skull softly rounded inside hair cap radius (no poke-through at nape)
    if (nz < -0.35 && ny > -0.45 && ny < 0.45) {
      z += headR * 0.01 * (-nz - 0.35);
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Merged skin geometry containing the sculpted neck column (eliminating collar gaps)
 * and left/right clay ear shells.
 */
export function buildEarsAndNeckGeo(faceReSeat: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Tapered neck bridge extending cleanly from beneath the chin down into the collar/scarf
  const neck = new THREE.CylinderGeometry(
    0.118 * faceReSeat,
    0.145 * faceReSeat,
    0.22,
    12,
    2,
  );
  neck.translate(0, -0.3 * faceReSeat, -0.012);
  parts.push(neck);

  // Left & right sculpted clay ear shells
  for (const sx of [-1, 1] as const) {
    const ear = new THREE.SphereGeometry(0.068 * faceReSeat, 10, 8);
    ear.scale(0.5, 1.08, 0.84);
    ear.rotateY(sx * 0.26);
    ear.rotateZ(-sx * 0.08);
    ear.translate(sx * 0.292 * faceReSeat, -0.015 * faceReSeat, -0.018 * faceReSeat);
    parts.push(ear);
  }

  return safeMerge(parts);
}

/**
 * Sculpted coat skirt & chest geometries that preserve exact CylinderGeometry `.parameters`
 * while adding gentle shoulder slope, waist taper, subtle vertical folds, and rolled hem detail.
 */
export function sculptCoatSkirtGeo(
  skirtTopR: number,
  skirtFlareR: number,
): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(skirtTopR, skirtFlareR, 0.35, 16, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const tY = (y + 0.175) / 0.35; // 0 = bottom hem, 1 = waist top
    const angle = Math.atan2(z, x);

    // Subtle organic A-line bell curve + soft cloth pleat undulation around the hem
    const bell = Math.sin(tY * Math.PI) * 0.032;
    const pleat = Math.cos(angle * 6) * 0.012 * (1 - tY) * (1 - tY);
    // Gentle rolled lower hem bead near the bottom 12%
    const hemBead = tY < 0.14 ? Math.sin((tY / 0.14) * Math.PI) * 0.016 : 0;
    const radialMul = 1 + bell + pleat + hemBead;

    x *= radialMul;
    z *= radialMul;
    // Softly dip the bottom rim along the front/back pleats
    if (tY < 0.05) {
      y += Math.cos(angle * 6) * 0.006;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

export function sculptCoatChestGeo(
  chestTopR: number,
  chestBottomR: number,
  archetype: BodyArchetype,
): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(chestTopR, chestBottomR, 0.38, 16, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const flattenZ = archetype === 'hearth-round' ? 0.91 : archetype === 'slender' ? 0.9 : 0.93;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const tY = (y + 0.19) / 0.38; // 0 = waist, 1 = shoulder top
    // Softly elliptical chest (broader shoulder-to-shoulder than front-to-back)
    z *= flattenZ;

    // Gentle waist cinch in the lower third + rounded chest fullness in middle
    const waistPull = tY < 0.45 ? -0.03 * Math.sin((tY / 0.45) * Math.PI) : 0;
    const chestFullness = tY >= 0.4 && tY <= 0.88 ? 0.035 * Math.sin(((tY - 0.4) / 0.48) * Math.PI) : 0;
    // Shoulder slope bevel at top ring so arms sit naturally into torso
    const shoulderBevel = tY > 0.85 ? -0.08 * ((tY - 0.85) / 0.15) : 0;
    const radialMul = 1 + waistPull + chestFullness + shoulderBevel;

    x *= radialMul;
    z *= radialMul;
    if (tY > 0.92 && Math.abs(x) > chestTopR * 0.55) {
      y -= 0.018 * ((tY - 0.92) / 0.08);
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Pre-bent trouser leg preserving exact CylinderGeometry `.parameters` for tests while
 * adding a subtle rolled ankle cuff ridge above the boot welt.
 */
export function buildSculptedPantGeo(pantR: number): THREE.CylinderGeometry {
  const pantGeo = new THREE.CylinderGeometry(pantR, pantR * 0.876, 0.22, 10, 4);
  const pantPos = pantGeo.attributes.position as THREE.BufferAttribute;
  for (let vi = 0; vi < pantPos.count; vi++) {
    const x = pantPos.getX(vi);
    const y = pantPos.getY(vi);
    let z = pantPos.getZ(vi);
    if (y < 0) {
      const t = Math.min(1, -y / 0.11);
      z += 0.026 * Math.pow(t, 1.6);
    }
    // Subtle turned-up trouser cuff near the bottom of the leg
    const cuffMask = y < -0.068 && y > -0.106 ? Math.sin(((-y - 0.068) / 0.038) * Math.PI) : 0;
    const cuffExpand = 1 + cuffMask * 0.085;
    pantPos.setXYZ(vi, x * cuffExpand, y, z * cuffExpand);
  }
  pantGeo.computeVertexNormals();
  return pantGeo;
}

/**
 * Handcrafted leather boot merged into one draw call: upper shaft, rolled leather collar welt,
 * sculpted toe cap, sole rim, and grounded heel block.
 */
export function buildSculptedBootGeo(pantScale = 1): THREE.BufferGeometry {
  const s = 0.92 + 0.08 * pantScale;
  const parts: THREE.BufferGeometry[] = [];

  // Main ankle/instep core
  const shaft = new THREE.CylinderGeometry(0.088 * s, 0.092 * s, 0.125, 10);
  shaft.translate(0, -0.258, 0.04);
  parts.push(shaft);

  // Rolled leather boot-top welt where trouser meets boot
  const cuffWelt = new THREE.TorusGeometry(0.089 * s, 0.016 * s, 6, 12);
  cuffWelt.rotateX(Math.PI / 2);
  cuffWelt.translate(0, -0.205, 0.032);
  parts.push(cuffWelt);

  // Midfoot bridge
  const footCore = new THREE.CapsuleGeometry(0.086 * s, 0.115, 5, 8);
  footCore.rotateX(Math.PI / 2);
  footCore.scale(1.0, 0.84, 1.0);
  footCore.translate(0, -0.322, 0.055);
  parts.push(footCore);

  // Sculpted rounded storybook toe cap (preserves max.z > 0.12 contract)
  const toeGeo = new THREE.SphereGeometry(0.078 * s, 10, 7);
  toeGeo.scale(1.02, 0.72, 1.16);
  toeGeo.translate(0, -0.332, 0.142);
  parts.push(toeGeo);

  // Thick cobbler sole lip along forefoot
  const soleFront = new THREE.CylinderGeometry(0.09 * s, 0.096 * s, 0.034, 10);
  soleFront.scale(1.0, 1.0, 1.38);
  soleFront.translate(0, -0.378, 0.095);
  parts.push(soleFront);

  // Planted heel block (preserves min.z < -0.1 and worldBox.min.y > -0.02 contracts)
  const heelGeo = new THREE.BoxGeometry(0.116 * s, 0.075, 0.11);
  heelGeo.translate(0, -0.358, -0.064);
  parts.push(heelGeo);

  return safeMerge(parts);
}

export interface TailoredHairResult {
  crownGeo: THREE.BufferGeometry;
  sideLocksGeo?: THREE.BufferGeometry;
  backFallGeo?: THREE.BufferGeometry;
  templeStrandsGeo?: THREE.BufferGeometry;
  escapedTuftGeo?: THREE.BufferGeometry;
}

/**
 * Generates character-bespoke sculpted hair geometry (swept fringes, wavy curls,
 * parted bobs, nape tapers) merged cleanly so every resident reads with an individual
 * clay silhouette instead of shared ball-bangs.
 */
export function buildTailoredHair(
  characterId: CharacterArchetypeKey,
  faceReSeat: number,
  hatStyle: ResidentAppearance['hatStyle'],
): TailoredHairResult {
  const crownParts: THREE.BufferGeometry[] = [];
  // Hoods snugly enclose the crown, so tuck the back hair dome slightly inside the hood shell
  const R = (hatStyle === 'hood' ? 0.304 : 0.319) * faceReSeat;

  // Main hair dome with softly sculpted nape skirt covering the back hairline cleanly
  const cap = new THREE.SphereGeometry(R, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.545);
  const capPos = cap.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < capPos.count; i++) {
    let x = capPos.getX(i);
    let y = capPos.getY(i);
    let z = capPos.getZ(i);
    // Subtle carved hair ridges along the crown (carved inward slightly on the front to keep clearance crisp)
    const angle = Math.atan2(x, z);
    const wave =
      z > 0.14
        ? 1 - Math.abs(Math.sin(angle * 7)) * 0.008
        : 1 + Math.sin(angle * 7) * 0.01;
    x *= wave;
    z *= wave;
    // Gently pull the back/sides slightly fuller so hair always clears the skull beneath
    if (z < -0.02) {
      const backT = Math.min(1, (-z - 0.02) / R);
      x *= 1 + 0.028 * backT;
      z -= 0.012 * backT;
    }
    // Lower tapered nape skirt across the back of the head down to the neck
    if (z < -0.02 && y < R * 0.3) {
      const backRatio = Math.min(1, (-z - 0.02) / (R * 0.92));
      const rimMask = Math.max(0, 1 - Math.max(0, y) / (R * 0.3));
      y -= (0.145 * faceReSeat) * Math.pow(backRatio, 0.85) * rimMask;
    }
    capPos.setXYZ(i, x, y, z);
  }
  cap.computeVertexNormals();
  cap.rotateX(-0.32);
  crownParts.push(cap);

  // Sideburn/temple tapers behind the ears for grounded transition
  for (const sx of [-1, 1] as const) {
    const temple = new THREE.CapsuleGeometry(0.036 * faceReSeat, 0.08 * faceReSeat, 4, 6);
    temple.rotateZ(sx * 0.14);
    temple.rotateX(0.18);
    temple.translate(sx * 0.275 * faceReSeat, 0.015 * faceReSeat, 0.06 * faceReSeat);
    crownParts.push(temple);
  }

  // Sculpted fringe locks tailored to each resident (placed above y = 0.125 so brows/eyes shine cleanly)
  const addLock = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    const lock = new THREE.SphereGeometry(0.064 * faceReSeat, 9, 7);
    lock.scale(sx, sy, sz * 0.88);
    lock.rotateX(rx);
    lock.rotateY(ry);
    lock.rotateZ(rz);
    lock.translate(x * faceReSeat, y * faceReSeat, (z - 0.014) * faceReSeat);
    crownParts.push(lock);
  };

  if (characterId === 'player') {
    // Swept left-parted traveler fringe under beret
    addLock(-0.15, 0.155, 0.24, 0.18, -0.35, 0.28, 1.3, 0.68, 0.82);
    addLock(-0.02, 0.172, 0.258, 0.15, -0.1, 0.18, 1.45, 0.65, 0.78);
    addLock(0.125, 0.15, 0.242, 0.2, 0.35, -0.25, 1.22, 0.68, 0.8);
  } else if (characterId === 'toby') {
    // Softly tucked layered side-swept artist bangs nested cleanly under the hood cuff
    addLock(-0.11, 0.162, 0.238, 0.16, -0.22, 0.26, 1.48, 0.56, 0.68);
    addLock(0.05, 0.168, 0.244, 0.16, 0.14, -0.2, 1.45, 0.54, 0.68);
    addLock(0.17, 0.148, 0.218, 0.18, 0.36, -0.3, 1.05, 0.54, 0.68);
  } else if (characterId === 'barnaby') {
    // Swept-back elder smith hairline (high forehead, thick side waves)
    addLock(-0.16, 0.195, 0.21, -0.2, -0.45, 0.2, 1.2, 0.65, 0.85);
    addLock(0.0, 0.215, 0.225, -0.25, 0.0, 0.0, 1.35, 0.62, 0.82);
    addLock(0.16, 0.195, 0.21, -0.2, 0.45, -0.2, 1.2, 0.65, 0.85);
  } else if (characterId === 'arthur') {
    // Crisp gentleman's side part
    addLock(-0.11, 0.178, 0.248, 0.08, -0.22, 0.2, 1.4, 0.64, 0.82);
    addLock(0.08, 0.175, 0.252, 0.08, 0.2, -0.22, 1.55, 0.64, 0.82);
  } else if (characterId === 'rowan') {
    // Windswept orchard-keeper forelock
    addLock(-0.13, 0.17, 0.245, 0.15, -0.28, 0.3, 1.25, 0.68, 0.85);
    addLock(0.02, 0.178, 0.256, 0.1, 0.05, -0.12, 1.35, 0.68, 0.85);
    addLock(0.15, 0.155, 0.235, 0.18, 0.38, -0.28, 1.15, 0.66, 0.82);
  } else if (characterId === 'jun' || characterId === 'pip') {
    // Crisp tucked fringe resting cleanly beneath cap visor
    const drop = characterId === 'pip' ? -0.01 : 0;
    addLock(-0.13, 0.145 + drop, 0.25, 0.22, -0.25, 0.22, 1.18, 0.62, 0.78);
    addLock(0.0, 0.152 + drop, 0.258, 0.22, 0.0, -0.05, 1.28, 0.6, 0.76);
    addLock(0.13, 0.145 + drop, 0.25, 0.22, 0.25, -0.22, 1.18, 0.62, 0.78);
  } else if (hatStyle === 'straw' || hatStyle === 'bun') {
    // Center-parted soft swept curtain bangs for Clara, Mina, Nora
    addLock(-0.11, 0.162, 0.25, 0.18, -0.24, 0.32, 1.42, 0.62, 0.78);
    addLock(0.11, 0.162, 0.25, 0.18, 0.24, -0.32, 1.42, 0.62, 0.78);
  } else {
    // Sora's sleek asymmetrical side-swept bob fringe
    addLock(-0.1, 0.158, 0.252, 0.16, -0.18, 0.26, 1.65, 0.62, 0.78);
    addLock(0.13, 0.155, 0.242, 0.18, 0.3, -0.26, 1.22, 0.62, 0.78);
  }

  const result: TailoredHairResult = {
    crownGeo: safeMerge(crownParts),
  };

  if (characterId === 'mina' || characterId === 'sora') {
    const sideParts: THREE.BufferGeometry[] = [];
    const lockLen = characterId === 'mina' ? 0.28 : 0.18;
    for (const sx of [-1, 1] as const) {
      const upper = new THREE.CapsuleGeometry(0.052, lockLen * 0.75, 4, 8);
      upper.rotateZ(sx * 0.08);
      upper.translate(sx * 0.265, 0.01 - lockLen * 0.32, 0.032);
      sideParts.push(upper);

      // Tapered curved tip lock
      const tip = new THREE.SphereGeometry(0.052, 8, 6);
      tip.scale(0.88, 1.35, 0.92);
      tip.rotateZ(-sx * 0.22);
      tip.translate(sx * (characterId === 'mina' ? 0.27 : 0.252), 0.01 - lockLen * 0.85, 0.042);
      sideParts.push(tip);
    }
    if (characterId === 'sora') {
      // Back bob drape linking side locks smoothly across the nape
      const bobBack = new THREE.SphereGeometry(0.24, 12, 8);
      bobBack.scale(1.06, 0.88, 0.56);
      bobBack.translate(0, -0.09, -0.165);
      sideParts.push(bobBack);
    }
    result.sideLocksGeo = safeMerge(sideParts);
  } else if (characterId === 'nora') {
    const backParts: THREE.BufferGeometry[] = [];
    const core = new THREE.SphereGeometry(0.23, 12, 9);
    core.scale(0.86, 1.22, 0.48);
    core.translate(0, -0.13, -0.185);
    backParts.push(core);
    for (const sx of [-1, 1] as const) {
      const sideWave = new THREE.CapsuleGeometry(0.055, 0.19, 4, 7);
      sideWave.rotateZ(-sx * 0.16);
      sideWave.rotateX(0.12);
      sideWave.translate(sx * 0.135, -0.13, -0.2);
      backParts.push(sideWave);
    }
    result.backFallGeo = safeMerge(backParts);
  } else if (characterId === 'clara') {
    const strandParts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1] as const) {
      const strand = new THREE.CapsuleGeometry(0.026, 0.14, 4, 6);
      strand.rotateZ(sx * 0.14);
      strand.rotateX(0.18);
      strand.translate(sx * 0.245, -0.025, 0.135);
      strandParts.push(strand);
      const curlTip = new THREE.SphereGeometry(0.025, 7, 5);
      curlTip.scale(0.9, 1.15, 0.9);
      curlTip.translate(sx * 0.232, -0.115, 0.148);
      strandParts.push(curlTip);
    }
    result.templeStrandsGeo = safeMerge(strandParts);
  } else if (characterId === 'pip') {
    const tuftParts: THREE.BufferGeometry[] = [];
    const tA = new THREE.CapsuleGeometry(0.036, 0.085, 4, 6);
    tA.rotateX(0.75);
    tA.rotateZ(0.22);
    tA.translate(0.02, 0.11, -0.265);
    tuftParts.push(tA);
    const tB = new THREE.CapsuleGeometry(0.028, 0.065, 4, 6);
    tB.rotateX(0.55);
    tB.rotateZ(-0.28);
    tB.translate(-0.04, 0.095, -0.258);
    tuftParts.push(tB);
    result.escapedTuftGeo = safeMerge(tuftParts);
  }

  return result;
}

/**
 * Sculpted headwear geometries tailored to Storybook proportions without obscuring the eyes.
 */
export function buildContouredBeretGeo(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.268, 0.022),
    new THREE.Vector2(0.322, 0.056),
    new THREE.Vector2(0.31, 0.096),
    new THREE.Vector2(0.21, 0.116),
    new THREE.Vector2(0.04, 0.112),
    new THREE.Vector2(0.0, 0.105),
  ];
  const crown = new THREE.LatheGeometry(profile, 18);
  crown.translate(0, -0.045, 0);

  const stalk = new THREE.CapsuleGeometry(0.015, 0.036, 4, 6);
  stalk.rotateZ(-0.22);
  stalk.translate(0.012, 0.078, 0);

  const merged = safeMerge([crown, stalk]);
  merged.rotateZ(-0.18);
  merged.rotateX(-0.06);
  merged.translate(0.04, 0.242, -0.025);
  return merged;
}

export function buildContouredStrawHatParts(): {
  strawGeo: THREE.BufferGeometry;
  ribbonGeo: THREE.BufferGeometry;
} {
  // Fluted sunlit straw brim + softly pinched tapered crown
  const strawProfile = [
    new THREE.Vector2(0.465, -0.014),
    new THREE.Vector2(0.39, 0.002),
    new THREE.Vector2(0.276, 0.008),
    new THREE.Vector2(0.268, 0.095),
    new THREE.Vector2(0.236, 0.168),
    new THREE.Vector2(0.15, 0.18),
    new THREE.Vector2(0.0, 0.172),
  ];
  const hat = new THREE.LatheGeometry(strawProfile, 22);
  const pos = hat.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.28) {
      // Soft organic brim wave so the hat doesn't read like a stiff washer
      const waveT = (r - 0.28) / 0.185;
      y += Math.cos(Math.atan2(z, x) * 2) * 0.018 * waveT;
      pos.setY(i, y);
    }
  }
  hat.computeVertexNormals();
  hat.translate(0, 0.205, 0);

  const ribbon = new THREE.CylinderGeometry(0.273, 0.278, 0.046, 18);
  ribbon.translate(0, 0.242, 0);

  return {
    strawGeo: hat,
    ribbonGeo: ribbon,
  };
}

export function buildContouredCapCrownGeo(faceReSeat: number): THREE.CylinderGeometry {
  // Keeps CylinderGeometry `.parameters` intact for characterEvolution.test.ts Jun test
  const geo = new THREE.CylinderGeometry(
    0.325 * faceReSeat,
    0.295 * faceReSeat,
    0.155,
    16,
    4,
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const tY = (y + 0.0775) / 0.155; // 0 = bottom band, 1 = top dome
    // Gently dome the upper third of the cap so it reads tailored rather than flat-topped
    if (tY > 0.55) {
      const domeT = (tY - 0.55) / 0.45;
      const pull = 1 - 0.28 * domeT * domeT;
      x *= pull;
      z *= pull;
      y += 0.022 * Math.sin(domeT * Math.PI * 0.5);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildContouredCapVisorGeo(faceReSeat: number): THREE.BufferGeometry {
  const visor = new THREE.CylinderGeometry(
    0.27 * faceReSeat,
    0.315 * faceReSeat,
    0.032,
    14,
    2,
    false,
    -Math.PI * 0.34,
    Math.PI * 0.68,
  );
  const pos = visor.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    // Curve front tip downward & outward gently for crisp brow shadow
    if (z > 0.14) {
      y -= (z - 0.14) * 0.12;
      pos.setY(i, y);
    }
    pos.setX(i, x);
  }
  visor.computeVertexNormals();
  visor.rotateX(0.06);
  visor.translate(0, 0.128 * faceReSeat, 0.062 * faceReSeat);
  return visor;
}

export function buildSculptedBunGeo(): THREE.BufferGeometry {
  const core = new THREE.SphereGeometry(0.145, 12, 10);
  core.scale(1.06, 0.92, 0.88);
  core.translate(0, 0.225, -0.225);
  const twist = new THREE.TorusGeometry(0.102, 0.038, 7, 14);
  twist.rotateX(0.32);
  twist.translate(0, 0.225, -0.215);
  return safeMerge([core, twist]);
}

export function buildSculptedHairpinGeo(): THREE.BufferGeometry {
  const stick = new THREE.CylinderGeometry(0.011, 0.008, 0.26, 7);
  stick.rotateZ(Math.PI / 2 + 0.35);
  stick.translate(0, 0.238, -0.225);
  const bead = new THREE.SphereGeometry(0.022, 8, 6);
  bead.translate(0.12, 0.28, -0.225);
  return safeMerge([stick, bead]);
}

export function buildContouredHoodGeo(): THREE.BufferGeometry {
  const outer = new THREE.SphereGeometry(
    0.368,
    18,
    13,
    Math.PI * 0.12,
    Math.PI * 1.76,
    0,
    Math.PI * 0.76,
  );
  outer.rotateY(-Math.PI / 2);
  outer.rotateX(-0.12);
  outer.translate(0, 0.028, -0.018);
  const rim = new THREE.TorusGeometry(0.326, 0.038, 7, 16, Math.PI * 1.35);
  rim.rotateZ(-Math.PI * 0.175);
  rim.translate(0, 0.022, 0.165);
  return safeMerge([outer, rim]);
}

/**
 * Handcrafted signature prop geometries.
 */
export function buildWateringCanParts(): {
  canBodyAndHandleGeo: THREE.BufferGeometry;
  roseGeo: THREE.BufferGeometry;
} {
  const canBody = new THREE.CylinderGeometry(0.105, 0.128, 0.22, 12);
  canBody.translate(0.01, -0.06, 0.06);

  const topRim = new THREE.TorusGeometry(0.106, 0.014, 6, 14);
  topRim.rotateX(Math.PI / 2);
  topRim.translate(0.01, 0.05, 0.06);

  const spout = new THREE.CylinderGeometry(0.022, 0.042, 0.22, 8);
  spout.rotateX(0.72);
  spout.translate(0.01, -0.015, 0.195);

  // Arched carry handle over the top + rear grip loop
  const topHandleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, 0.045, 0.14),
    new THREE.Vector3(0.01, 0.155, 0.08),
    new THREE.Vector3(0.01, 0.135, -0.03),
    new THREE.Vector3(0.01, 0.02, -0.085),
    new THREE.Vector3(0.01, -0.09, -0.065),
  ]);
  const handleGeo = new THREE.TubeGeometry(topHandleCurve, 14, 0.015, 6, false);

  const rose = new THREE.CylinderGeometry(0.054, 0.026, 0.04, 10);
  rose.rotateX(0.72);
  rose.translate(0.01, 0.062, 0.275);

  return {
    canBodyAndHandleGeo: safeMerge([canBody, topRim, spout, handleGeo]),
    roseGeo: rose,
  };
}

export function buildViolinParts(): {
  woodBodyGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
} {
  const lowerBout = new THREE.CylinderGeometry(0.112, 0.112, 0.052, 12);
  lowerBout.rotateX(Math.PI / 2);
  const waist = new THREE.BoxGeometry(0.105, 0.08, 0.052);
  waist.translate(0, 0.085, 0);
  const upperBout = new THREE.CylinderGeometry(0.086, 0.086, 0.052, 12);
  upperBout.rotateX(Math.PI / 2);
  upperBout.translate(0, 0.155, 0);

  const neck = new THREE.BoxGeometry(0.034, 0.25, 0.026);
  neck.translate(0, 0.305, 0.01);
  const scroll = new THREE.TorusGeometry(0.022, 0.01, 6, 10);
  scroll.rotateY(Math.PI / 2);
  scroll.translate(0, 0.435, 0.012);
  const chinrest = new THREE.SphereGeometry(0.046, 8, 6);
  chinrest.scale(1.1, 0.72, 0.45);
  chinrest.translate(-0.048, -0.048, 0.03);
  const tailpiece = new THREE.BoxGeometry(0.032, 0.095, 0.014);
  tailpiece.translate(0, -0.02, 0.032);
  const bow = new THREE.CylinderGeometry(0.006, 0.006, 0.38, 6);
  bow.rotateZ(-0.55);
  bow.translate(0.08, 0.12, 0.042);

  return {
    woodBodyGeo: safeMerge([lowerBout, waist, upperBout]),
    trimGeo: safeMerge([neck, scroll, chinrest, tailpiece, bow]),
  };
}

export function buildLoafBasketParts(): {
  basketGeo: THREE.BufferGeometry;
  loafGeo: THREE.BufferGeometry;
} {
  const profile = [
    new THREE.Vector2(0.01, -0.055),
    new THREE.Vector2(0.122, -0.048),
    new THREE.Vector2(0.162, 0.05),
    new THREE.Vector2(0.152, 0.062),
  ];
  const bowl = new THREE.LatheGeometry(profile, 14);
  bowl.translate(-0.03, 0, 0.12);
  const rim = new THREE.TorusGeometry(0.158, 0.018, 6, 14);
  rim.rotateX(Math.PI / 2);
  rim.translate(-0.03, 0.058, 0.12);

  // Hand-scored golden boule resting inside the basket
  const boule = new THREE.SphereGeometry(0.105, 12, 8);
  boule.scale(1.38, 0.72, 0.92);
  boule.translate(-0.03, 0.065, 0.12);

  return {
    basketGeo: safeMerge([bowl, rim]),
    loafGeo: boule,
  };
}

export function buildFruitBasketParts(): {
  basketGeo: THREE.BufferGeometry;
  rimAndHandleGeo: THREE.BufferGeometry;
  applesGeo: THREE.BufferGeometry;
  leavesGeo: THREE.BufferGeometry;
} {
  const basketProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.13, 0.015),
    new THREE.Vector2(0.17, 0.1),
    new THREE.Vector2(0.185, 0.17),
    new THREE.Vector2(0.165, 0.185),
  ];
  const basket = new THREE.LatheGeometry(basketProfile, 12);
  basket.translate(-0.02, -0.12, 0.11);

  const rim = new THREE.TorusGeometry(0.172, 0.02, 6, 14);
  rim.rotateX(Math.PI / 2);
  rim.translate(-0.02, 0.065, 0.11);

  const handleArc = new THREE.TorusGeometry(0.165, 0.015, 6, 14, Math.PI);
  handleArc.rotateY(Math.PI / 2);
  handleArc.translate(-0.02, 0.065, 0.11);

  const appleParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  for (const [ax, ay, az] of [
    [-0.055, 0.02, 0.01],
    [0.055, 0.015, -0.02],
    [0.0, 0.075, 0.015],
    [-0.01, 0.02, -0.055],
  ] as const) {
    const apple = new THREE.SphereGeometry(0.05, 8, 7);
    apple.scale(1.0, 0.88, 1.0);
    apple.translate(-0.02 + ax, 0.088 + ay, 0.11 + az);
    appleParts.push(apple);

    const leaf = new THREE.ConeGeometry(0.028, 0.052, 4);
    leaf.rotateZ(0.5);
    leaf.translate(-0.02 + ax + 0.018, 0.088 + ay + 0.052, 0.11 + az);
    leafParts.push(leaf);
  }

  return {
    basketGeo: basket,
    rimAndHandleGeo: safeMerge([rim, handleArc]),
    applesGeo: safeMerge(appleParts),
    leavesGeo: safeMerge(leafParts),
  };
}
