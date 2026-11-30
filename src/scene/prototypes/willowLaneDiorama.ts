import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ResidentAppearance, SeasonType } from '../../game/types';
import { CharacterRig, EyeGazeBinding } from '../models';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { buildWinterKnitCollar, shadeHex } from '../builders/characters';
import { addStaticContactShadow } from '../contactShadows';
import { makeOrganicFoliageLobe } from '../builders/vegetation';

export interface WillowCottageRig {
  group: THREE.Group;
  smokePuffs: THREE.Mesh[];
  lanternMesh: THREE.Mesh;
  /**
   * R5 Pass 17: the cottage's own window/door-glass material, kept OUT of the
   * shared neighborhood windowMaterials pool so the exterior renderer can glow
   * it to the hearth's truth (bright while lit — dark when the fire is cold).
   */
  windowMats: THREE.MeshStandardMaterial[];
  /**
   * R5 Pass 18: the porch keeps the seasons — observation handles for the
   * seasonal pot pair, step tufts, door wreath accent, winter rail frost and
   * the window-box sprig overlays. Gated in updateWillowPrototypeMotion from
   * world.season (visual-only; no collision or obstacle impact).
   */
  porchSeasonLife: {
    potsSpring: THREE.Group;
    potsSummer: THREE.Group;
    potsAutumn: THREE.Group;
    potsWinter: THREE.Group;
    stepTuftsSpring: THREE.Group;
    stepTuftsSummer: THREE.Group;
    stepTuftsAutumn: THREE.Group;
    wreathAccentMat: THREE.MeshStandardMaterial;
    winterRailFrost: THREE.Group;
    boxAutumnOverlays: THREE.Group[];
    boxWinterOverlays: THREE.Group[];
    marigoldBloom: THREE.Group;
  };
}

export interface WillowMailboxRig {
  group: THREE.Group;
  flagMesh: THREE.Mesh;
}

export interface WillowCourtyardRig {
  group: THREE.Group;
  swayClusters: THREE.Group[];
  lanternGlowMeshes: THREE.Mesh[];
}

export interface WillowPrototypeContext {
  palette: MaterialPalette;
  shadowTex: THREE.Texture;
  terracottaRoofTex: THREE.Texture;
  windowMaterials: THREE.MeshStandardMaterial[];
  lanternMaterials: THREE.MeshStandardMaterial[];
  flowerGroups: THREE.Group[];
}

/**
 * Legacy per-mesh disc helper, kept ONLY for dynamic discs (walking residents,
 * e.g. Jun) whose shadows must follow/hide with the rig. Static world discs
 * route through the imported `addStaticContactShadow` batcher instead.
 */
function addContactShadow(
  parent: THREE.Object3D,
  shadowTex: THREE.Texture,
  width: number,
  depth: number,
  opacity = 0.5,
  y = 0.018,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function makeFlowerTuft(
  palette: MaterialPalette,
  petalHex: string,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const leafMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.86, 0.0);
  const petalMat = palette.standard(petalHex, 0.62, 0.02);
  const centerMat = palette.standard(STORYBOOK_PALETTE.petalMarigold, 0.55, 0.04);

  const leafGeos: THREE.BufferGeometry[] = [];
  const petalGeos: THREE.BufferGeometry[] = [];
  const centerGeos: THREE.BufferGeometry[] = [];

  for (let l = 0; l < 4; l++) {
    const la = (l / 4) * Math.PI * 2 + 0.3;
    const leaf = new THREE.ConeGeometry(0.045 * scale, 0.14 * scale, 5);
    leaf.scale(1.05, 1.0, 0.28);
    leaf.rotateX(1.0);
    leaf.rotateY(la);
    leaf.translate(Math.sin(la) * 0.05 * scale, 0.04 * scale, Math.cos(la) * 0.05 * scale);
    leafGeos.push(leaf);
  }

  const budCount = 3;
  for (let i = 0; i < budCount; i++) {
    const a = (i / budCount) * Math.PI * 2 + 0.4;
    const bx = Math.cos(a) * 0.072 * scale;
    const by = (0.125 + (i % 2) * 0.032) * scale;
    const bz = Math.sin(a) * 0.072 * scale;

    const stem = new THREE.CylinderGeometry(0.008 * scale, 0.011 * scale, by - 0.02 * scale, 4);
    stem.translate(bx * 0.72, (by + 0.02 * scale) * 0.5, bz * 0.72);
    leafGeos.push(stem);

    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + i * 0.5;
      const petal = new THREE.SphereGeometry(0.024 * scale, 5, 4);
      petal.scale(1.0, 0.38, 1.32);
      petal.rotateX(-0.34);
      petal.rotateY(pa);
      petal.translate(bx + Math.sin(pa) * 0.024 * scale, by, bz + Math.cos(pa) * 0.024 * scale);
      petalGeos.push(petal);
    }

    const eye = new THREE.SphereGeometry(0.016 * scale, 5, 4);
    eye.scale(1, 0.72, 1);
    eye.translate(bx, by + 0.009 * scale, bz);
    centerGeos.push(eye);
  }

  const leafMesh = new THREE.Mesh(mergeGeometries(leafGeos, false)!, leafMat);
  const petalMesh = new THREE.Mesh(mergeGeometries(petalGeos, false)!, petalMat);
  const centerMesh = new THREE.Mesh(mergeGeometries(centerGeos, false)!, centerMat);
  for (const geo of leafGeos) geo.dispose();
  for (const geo of petalGeos) geo.dispose();
  for (const geo of centerGeos) geo.dispose();
  g.add(leafMesh, petalMesh, centerMesh);

  return g;
}

function makeCloverPatch(palette: MaterialPalette, radius = 0.24, count = 4): THREE.Group {
  const g = new THREE.Group();
  const matA = palette.standard(STORYBOOK_PALETTE.moss, 0.88, 0.0);
  const matB = palette.standard(STORYBOOK_PALETTE.foliageSun, 0.86, 0.0);
  const geosA: THREE.BufferGeometry[] = [];
  const geosB: THREE.BufferGeometry[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.35;
    const r = (i % 2 === 0 ? 0.45 : 0.78) * radius;
    const cx = Math.cos(angle) * r;
    const cz = Math.sin(angle) * r;
    const target = i % 2 === 0 ? geosA : geosB;
    for (let k = 0; k < 3; k++) {
      const ka = angle + (k / 3) * Math.PI * 2;
      const leaflet = new THREE.CylinderGeometry(0.036, 0.026, 0.018, 5);
      leaflet.scale(1.05, 1.0, 1.2);
      leaflet.rotateZ(0.14);
      leaflet.rotateY(ka);
      leaflet.translate(cx + Math.cos(ka) * 0.03, 0.03, cz + Math.sin(ka) * 0.03);
      target.push(leaflet);
    }
  }
  if (geosA.length > 0) {
    g.add(new THREE.Mesh(mergeGeometries(geosA, false)!, matA));
    for (const geo of geosA) geo.dispose();
  }
  if (geosB.length > 0) {
    g.add(new THREE.Mesh(mergeGeometries(geosB, false)!, matB));
    for (const geo of geosB) geo.dispose();
  }
  return g;
}

/**
 * 1. HERO BUILDING PROTOTYPE: Willow Step Cottage
 * Fits cleanly inside BOX_OBSTACLES['player_cottage'] (7.4 x 6.4 centered at (-14.5, 10.0)).
 */
export function buildWillowStepCottage(ctx: WillowPrototypeContext): WillowCottageRig {
  const { palette, shadowTex, terracottaRoofTex, windowMaterials, lanternMaterials, flowerGroups } = ctx;
  const group = new THREE.Group();

  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02);
  const darkStoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.92, 0.02);
  const plasterMat = palette.standard(STORYBOOK_PALETTE.warmPlaster, 0.86, 0.01);
  const creamTrimMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02);
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04);
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.74, 0.04);
  const doorMat = palette.standard(STORYBOOK_PALETTE.doorCedar, 0.7, 0.05);
  const shutterMat = palette.standard(STORYBOOK_PALETTE.sageShutter, 0.74, 0.03);
  const potMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.44, 0.04);
  const ceramicMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.38, 0.05);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.24, 0.86);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const roofMat = palette.get('willow_terracotta_roof', {
    color: '#FFFFFF',
    roughness: 0.76,
    metalness: 0.03,
  });
  if (!roofMat.map) {
    roofMat.map = terracottaRoofTex;
    roofMat.needsUpdate = true;
  }

  const winMat = new THREE.MeshStandardMaterial({
    color: '#D9AE6C',
    emissive: new THREE.Color('#FF9F38'),
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.08,
  });
  // R5 Pass 17: NOT pushed into the shared windowMaterials pool — the home's
  // own glass follows its hearth state (see EnvironmentVisualController).

  const porchLanternMat = new THREE.MeshStandardMaterial({
    color: '#FFE9AF',
    emissive: new THREE.Color('#FFAB3B'),
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
  });
  lanternMaterials.push(porchLanternMat);

  // Soft AO shadow skirt covering cottage + covered porch (effective in software GL too)
  addStaticContactShadow(group, shadowTex, 8.6, 7.2, 0.52, 0.016);

  // Main cottage mass shifted slightly west (-0.65) to house a true 1.45m East covered porch
  const wallCenterX = -0.65;
  const wallW = 5.0;
  const wallD = 4.9;
  const wallH = 2.45;
  const plinthH = 0.44;

  // 1. Stepped stone foundation plinth
  const lowerFoot = new THREE.Mesh(
    new THREE.BoxGeometry(wallW + 0.56, 0.22, wallD + 0.56),
    darkStoneMat,
  );
  lowerFoot.position.set(wallCenterX, 0.11, 0);
  lowerFoot.receiveShadow = true;
  group.add(lowerFoot);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(wallW + 0.34, 0.24, wallD + 0.34),
    stoneMat,
  );
  plinth.position.set(wallCenterX, 0.32, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main lime-plaster walls + horizontal timber sill beam
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(wallW, wallH, wallD),
    plasterMat,
  );
  body.position.set(wallCenterX, plinthH + wallH / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const sillBand = new THREE.Mesh(
    new THREE.BoxGeometry(wallW + 0.14, 0.14, wallD + 0.14),
    cedarDarkMat,
  );
  sillBand.position.set(wallCenterX, plinthH + 0.05, 0);
  group.add(sillBand);

  // Corner timber posts + chamfered stone corner quoins
  const halfW = wallW / 2;
  const halfD = wallD / 2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, wallH + 0.08, 0.24),
        cedarDarkMat,
      );
      post.position.set(wallCenterX + sx * halfW, plinthH + wallH / 2, sz * halfD);
      post.castShadow = true;
      group.add(post);

      // Stepped stone corner quoin block
      const quoin = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.38, 0.32),
        stoneMat,
      );
      quoin.position.set(wallCenterX + sx * halfW, plinthH + 0.24, sz * halfD);
      group.add(quoin);
    }
  }

  // 3. Beveled pitched gable roof (ridge along Z so terracotta slope faces East courtyard)
  const roofBaseY = plinthH + wallH - 0.04;
  const roofH = 1.98;
  const overhangX = 0.44;
  const overhangZ = 0.44;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-(halfW + overhangX), 0);
  gableShape.lineTo(halfW + overhangX, 0);
  gableShape.lineTo(0, roofH);
  gableShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: wallD + overhangZ * 2,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(wallD + overhangZ * 2) / 2);
  const mainRoof = new THREE.Mesh(roofGeo, roofMat);
  mainRoof.position.set(wallCenterX, roofBaseY, 0);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  group.add(mainRoof);

  // Plaster gable wall infill triangles (clean joinery beneath bargeboards)
  const infillShape = new THREE.Shape();
  infillShape.moveTo(-halfW, 0);
  infillShape.lineTo(halfW, 0);
  infillShape.lineTo(0, roofH - 0.14);
  infillShape.closePath();
  const infillGeo = new THREE.ExtrudeGeometry(infillShape, {
    depth: wallD - 0.02,
    bevelEnabled: false,
  });
  infillGeo.translate(0, 0, -(wallD - 0.02) / 2);
  const gableInfill = new THREE.Mesh(infillGeo, plasterMat);
  gableInfill.position.set(wallCenterX, roofBaseY + 0.02, 0);
  group.add(gableInfill);

  // Cream fascia bargeboards on North & South gable faces + cedar ridge beam + finial
  const slopeLen = Math.hypot(halfW + overhangX, roofH) + 0.16;
  const slopeAngle = Math.atan2(roofH, halfW + overhangX);
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const barge = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen, 0.16, 0.12),
        creamTrimMat,
      );
      barge.position.set(
        wallCenterX + sx * (halfW + overhangX) * 0.5,
        roofBaseY + roofH * 0.5 + 0.08,
        sz * (halfD + overhangZ + 0.06),
      );
      barge.rotation.z = -sx * slopeAngle;
      group.add(barge);
    }
  }

  const ridgeBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, wallD + overhangZ * 2 + 0.26),
    cedarDarkMat,
  );
  ridgeBeam.position.set(wallCenterX, roofBaseY + roofH + 0.06, 0);
  group.add(ridgeBeam);

  // Turned wooden gable finials
  for (const sz of [-1, 1]) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 0.42, 8),
      creamTrimMat,
    );
    spire.position.set(wallCenterX, roofBaseY + roofH + 0.22, sz * (halfD + overhangZ + 0.08));
    const capBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), brassMat);
    capBall.position.set(wallCenterX, roofBaseY + roofH + 0.45, sz * (halfD + overhangZ + 0.08));
    group.add(spire, capBall);
  }

  // 4. East Slope Storybook Dormer Window
  const dormerGroup = new THREE.Group();
  dormerGroup.position.set(wallCenterX + 1.22, roofBaseY + 0.76, -0.32);
  const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 1.04), plasterMat);
  dormerBox.castShadow = true;
  dormerGroup.add(dormerBox);

  const dRoofShape = new THREE.Shape();
  dRoofShape.moveTo(-0.66, 0);
  dRoofShape.lineTo(0.66, 0);
  dRoofShape.lineTo(0, 0.56);
  dRoofShape.closePath();
  const dRoofGeo = new THREE.ExtrudeGeometry(dRoofShape, {
    depth: 1.42,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  dRoofGeo.rotateY(Math.PI / 2);
  dRoofGeo.translate(-0.71, 0.44, 0);
  const dormerRoof = new THREE.Mesh(dRoofGeo, roofMat);
  dormerRoof.castShadow = true;
  dormerGroup.add(dormerRoof);

  const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.66), cedarDarkMat);
  dFrame.position.set(0.58, 0.04, 0);
  const dPane = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.48), winMat);
  dPane.position.set(0.58, 0.04, 0);
  const dMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.05), creamTrimMat);
  dMullionV.position.set(0.58, 0.04, 0);
  const dMullionH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.5), creamTrimMat);
  dMullionH.position.set(0.58, 0.04, 0);
  dormerGroup.add(dFrame, dPane, dMullionV, dMullionH);
  group.add(dormerGroup);

  // 5. Tapered Fieldstone Chimney + Terracotta Chimney Pot + Pooled Smoke Puffs
  const chimX = wallCenterX - 1.35;
  const chimZ = 1.25;
  const chimBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.35, 0.92), darkStoneMat);
  chimBase.position.set(chimX, roofBaseY - 0.1, chimZ);
  chimBase.castShadow = true;
  const chimShaft = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.45, 0.74), stoneMat);
  chimShaft.position.set(chimX, roofBaseY + 1.55, chimZ);
  chimShaft.castShadow = true;
  const chimCrown = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.86), darkStoneMat);
  chimCrown.position.set(chimX, roofBaseY + 2.28, chimZ);
  const chimPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.42, 8),
    potMat,
  );
  chimPot.position.set(chimX, roofBaseY + 2.55, chimZ);
  group.add(chimBase, chimShaft, chimCrown, chimPot);

  const smokeMat = palette.get('willow_chimney_smoke', {
    color: '#F7F1E5',
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const smokeGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.userData.originX = chimX;
    puff.userData.originY = roofBaseY + 2.85;
    puff.userData.originZ = chimZ;
    puff.userData.phase = i * 0.25;
    puff.position.set(chimX, roofBaseY + 2.85 + i * 0.45, chimZ);
    group.add(puff);
    smokePuffs.push(puff);
  }

  // 6. Covered East Timber Porch (Supported on Stone Piers — Zero Floating Geometry!)
  const porchStartX = wallCenterX + halfW; // +1.85
  const porchDepth = 1.48;
  const porchWidthZ = 4.4;
  const porchEndX = porchStartX + porchDepth; // +3.33 (world x = -11.17)
  const deckY = 0.42;

  const porchFoundation = new THREE.Mesh(
    new THREE.BoxGeometry(porchDepth + 0.12, 0.28, porchWidthZ + 0.14),
    darkStoneMat,
  );
  porchFoundation.position.set(porchStartX + porchDepth / 2, 0.14, 0);
  porchFoundation.receiveShadow = true;
  group.add(porchFoundation);

  const porchDeck = new THREE.Mesh(
    new THREE.BoxGeometry(porchDepth + 0.08, 0.14, porchWidthZ),
    cedarWarmMat,
  );
  porchDeck.position.set(porchStartX + porchDepth / 2, deckY - 0.07, 0);
  porchDeck.castShadow = true;
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  // Wide chamfered stone entrance step leading cleanly toward (-10.3, 10.0)
  const stepStone = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.24, 1.75),
    stoneMat,
  );
  stepStone.position.set(porchEndX + 0.22, 0.12, 0);
  stepStone.castShadow = true;
  stepStone.receiveShadow = true;
  group.add(stepStone);

  // Woven doormat on deck outside front door
  const doormat = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.04, 0.98),
    palette.standard('#B46A48', 0.92, 0.0),
  );
  doormat.position.set(porchStartX + 0.45, deckY + 0.02, 0);
  group.add(doormat);

  // Sloped shingled porch roof + beam + 4 solid posts resting on carved stone pads
  const porchRoofGroup = new THREE.Group();
  const porchRoofSlab = new THREE.Mesh(
    new THREE.BoxGeometry(porchDepth + 0.46, 0.14, porchWidthZ + 0.36),
    roofMat,
  );
  porchRoofSlab.position.set(porchStartX + porchDepth / 2 + 0.08, 2.66, 0);
  porchRoofSlab.rotation.z = -0.26;
  porchRoofSlab.castShadow = true;
  porchRoofSlab.receiveShadow = true;
  porchRoofGroup.add(porchRoofSlab);

  const porchHeaderBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, porchWidthZ + 0.16),
    cedarDarkMat,
  );
  porchHeaderBeam.position.set(porchEndX - 0.1, 2.38, 0);
  porchRoofGroup.add(porchHeaderBeam);

  const porchFascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, porchWidthZ + 0.4),
    creamTrimMat,
  );
  porchFascia.position.set(porchEndX + 0.28, 2.47, 0);
  porchRoofGroup.add(porchFascia);

  // 4 porch posts with stone pads & angled knee braces
  const postZs = [-2.02, -0.78, 0.78, 2.02];
  const postX = porchEndX - 0.1;
  const postHeight = 1.92;
  for (const pz of postZs) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.26), stoneMat);
    pad.position.set(postX, deckY + 0.07, pz);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.095, postHeight, 8),
      creamTrimMat,
    );
    post.position.set(postX, deckY + 0.14 + postHeight / 2, pz);
    post.castShadow = true;
    porchRoofGroup.add(pad, post);

    // Side eaves rafter bracket connecting post back to cottage wall
    const rafter = new THREE.Mesh(
      new THREE.BoxGeometry(porchDepth, 0.1, 0.1),
      cedarDarkMat,
    );
    rafter.position.set(porchStartX + porchDepth / 2, 2.48, pz);
    rafter.rotation.z = -0.22;
    porchRoofGroup.add(rafter);
  }
  group.add(porchRoofGroup);

  // Low porch railing flanking the stairs (leaves center doorway open)
  for (const sz of [-1, 1]) {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 1.24), creamTrimMat);
    railTop.position.set(postX, deckY + 0.72, sz * 1.4);
    group.add(railTop);
    for (let b = 0; b < 3; b++) {
      const baluster = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.62, 0.06),
        creamTrimMat,
      );
      baluster.position.set(postX, deckY + 0.38, sz * (1.02 + b * 0.36));
      group.add(baluster);
    }
  }

  // Hanging Brass Porch Lantern (mounted cleanly on doorway post bracket)
  const lanternBracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), ironMat);
  lanternBracket.position.set(postX + 0.14, 2.18, -0.78);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 6), ironMat);
  lanternCap.position.set(postX + 0.22, 2.02, -0.78);
  const lanternMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.18, 6),
    porchLanternMat,
  );
  lanternMesh.position.set(postX + 0.22, 1.88, -0.78);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.05, 6), ironMat);
  lanternBase.position.set(postX + 0.22, 1.76, -0.78);
  group.add(lanternBracket, lanternCap, lanternMesh, lanternBase);

  // Recessed Paneled Cedar Door + Glazed Upper Light + Brass Knob
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.98, 1.24), creamTrimMat);
  doorFrame.position.set(porchStartX + 0.02, deckY + 0.99, 0);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.84, 0.96), doorMat);
  doorLeaf.position.set(porchStartX + 0.03, deckY + 0.92, 0);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.46), winMat);
  doorGlass.position.set(porchStartX + 0.03, deckY + 1.32, 0);
  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
  doorHandle.position.set(porchStartX + 0.14, deckY + 0.9, 0.32);
  group.add(doorFrame, doorLeaf, doorGlass, doorHandle);

  // Porch Micro-Storytelling Props: Slatted Wooden Bench + Sage Throw + Tea Mug
  const benchGroup = new THREE.Group();
  benchGroup.position.set(porchStartX + 0.56, deckY, 1.44);
  for (const bz of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.08), cedarDarkMat);
    leg.position.set(0, 0.17, bz);
    benchGroup.add(leg);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.96), cedarWarmMat);
  seat.position.set(0, 0.36, 0);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.96), cedarWarmMat);
  backrest.position.set(-0.17, 0.58, 0);
  const foldedThrow = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.38),
    palette.standard('#6C8D6F', 0.9, 0),
  );
  foldedThrow.position.set(0.02, 0.43, 0.22);
  const ceramicMug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.1, 8), ceramicMat);
  ceramicMug.position.set(0.04, 0.44, -0.24);
  benchGroup.add(seat, backrest, foldedThrow, ceramicMug);
  group.add(benchGroup);

  // Potted porch marigold on north side of deck
  const porchPot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.28, 8), potMat);
  porchPot.position.set(porchStartX + 0.52, deckY + 0.14, -1.46);
  const porchBloom = makeFlowerTuft(palette, STORYBOOK_PALETTE.petalMarigold, 1.15);
  porchBloom.position.set(porchStartX + 0.52, deckY + 0.28, -1.46);
  group.add(porchPot);
  // R5 Pass 18: the original marigold tuft becomes the SUMMER pot variant and
  // is re-parented into its own gateable group.
  const potsSummer = new THREE.Group();
  potsSummer.add(porchBloom);
  group.add(potsSummer);

  // R5 Pass 18: the porch keeps the seasons. The north deck pot rotates with the
  // calendar (summer keeps the original marigold tuft), step-side tufts drift in
  // with the season, the door gains a wreath whose accent matches the interior
  // lintel swag, and winter adds rail frost. Visual-only — no obstacle changes.
  const potSeasonLoc = [porchStartX + 0.52, deckY + 0.28, -1.46] as const;
  const potsSpring = new THREE.Group();
  {
    const tulipA = makeFlowerTuft(palette, STORYBOOK_PALETTE.petalRose, 1.0);
    tulipA.position.set(...potSeasonLoc);
    const tulipB = makeFlowerTuft(palette, STORYBOOK_PALETTE.petalCream, 0.85);
    tulipB.position.set(potSeasonLoc[0] + 0.12, potSeasonLoc[1] - 0.02, potSeasonLoc[2] + 0.06);
    tulipB.rotation.y = 1.2;
    potsSpring.add(tulipA, tulipB);
  }
  potsSpring.visible = false;
  group.add(potsSpring);
  const potsAutumn = new THREE.Group();
  {
    const chrysA = makeFlowerTuft(palette, '#C9793C', 1.05);
    chrysA.position.set(...potSeasonLoc);
    const leafSprig = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 6, 5),
      palette.standard('#C6493E', 0.85, 0.0),
    );
    leafSprig.scale.set(0.6, 0.9, 0.5);
    leafSprig.position.set(potSeasonLoc[0] + 0.13, potSeasonLoc[1] + 0.02, potSeasonLoc[2] + 0.05);
    leafSprig.rotation.z = -0.3;
    potsAutumn.add(chrysA, leafSprig);
  }
  potsAutumn.visible = false;
  group.add(potsAutumn);
  const potsWinter = new THREE.Group();
  {
    const evergreenMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.86, 0.0);
    const tierGeos: THREE.BufferGeometry[] = [];
    const tierA = new THREE.ConeGeometry(0.115, 0.16, 7);
    tierA.translate(potSeasonLoc[0], potSeasonLoc[1] + 0.08, potSeasonLoc[2]);
    const tierB = new THREE.ConeGeometry(0.085, 0.14, 7);
    tierB.translate(potSeasonLoc[0], potSeasonLoc[1] + 0.17, potSeasonLoc[2]);
    tierGeos.push(tierA, tierB);
    const evergreen = new THREE.Mesh(mergeGeometries(tierGeos, false)!, evergreenMat);
    for (const g of tierGeos) g.dispose();
    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.072, 0.06, 7),
      palette.standard('#EDF4F8', 0.92, 0.0),
    );
    snowCap.position.set(potSeasonLoc[0], potSeasonLoc[1] + 0.22, potSeasonLoc[2]);
    potsWinter.add(evergreen, snowCap);
  }
  potsWinter.visible = false;
  group.add(potsWinter);

  // Step-side seasonal tufts (ground level beside the entrance step, off the
  // door approach line — visual dressing only, matching the garden-strip style)
  const stepLocX = porchEndX + 0.26;
  const makeStepTufts = (specs: Array<[number, number, string, number]>) => {
    const g = new THREE.Group();
    for (const [sz, off, hex, scl] of specs) {
      const tuft = makeFlowerTuft(palette, hex, scl);
      tuft.position.set(stepLocX, 0.02, sz + off);
      tuft.rotation.y = off * 3.1;
      g.add(tuft);
    }
    return g;
  };
  const stepTuftsSpring = makeStepTufts([
    [-1.02, 0.0, STORYBOOK_PALETTE.petalCream, 0.9],
    [1.02, 0.02, STORYBOOK_PALETTE.petalRose, 0.8],
    [1.12, -0.06, STORYBOOK_PALETTE.petalCream, 0.7],
  ]);
  const stepTuftsSummer = makeStepTufts([
    [-1.02, 0.0, STORYBOOK_PALETTE.petalMarigold, 0.9],
    [1.02, 0.0, STORYBOOK_PALETTE.petalLavender, 0.85],
  ]);
  const stepTuftsAutumn = makeStepTufts([
    [-1.02, 0.02, '#C9793C', 0.95],
    [1.02, 0.0, STORYBOOK_PALETTE.petalMarigold, 0.8],
  ]);
  stepTuftsSpring.visible = false;
  stepTuftsSummer.visible = false;
  stepTuftsAutumn.visible = false;
  group.add(stepTuftsSpring, stepTuftsSummer, stepTuftsAutumn);

  // Seasonal door wreath — evergreen ring above the door glass whose accent
  // dots swap color with the season (mirrors the interior lintel swag palette).
  const wreathAccentMat = new THREE.MeshStandardMaterial({
    color: '#F7EFD8',
    roughness: 0.72,
    metalness: 0.02,
  });
  const linenWreathMat = palette.standard('#F5EEE0', 0.88, 0.0);
  const wreath = new THREE.Group();
  {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.034, 7, 16),
      palette.standard(STORYBOOK_PALETTE.foliageMid, 0.86, 0.0),
    );
    ring.rotation.y = Math.PI / 2;
    wreath.add(ring);
    for (const ay of [-0.1, 0.0, 0.1]) {
      const accent = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), wreathAccentMat);
      accent.position.set(0.045, ay, -Math.sqrt(Math.max(0, 0.0169 - ay * ay)));
      wreath.add(accent);
    }
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.07), linenWreathMat);
    bow.position.set(0.05, -0.15, 0.0);
    wreath.add(bow);
  }
  wreath.position.set(porchStartX + 0.14, deckY + 1.62, 0);
  group.add(wreath);

  // Winter rail frost — thin linen-white ridges along the two porch rail tops
  const winterRailFrost = new THREE.Group();
  for (const sz of [-1, 1]) {
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.045, 1.24),
      palette.standard('#EDF4F8', 0.92, 0.0),
    );
    ridge.position.set(postX, deckY + 0.775, sz * 1.4);
    winterRailFrost.add(ridge);
  }
  winterRailFrost.visible = false;
  group.add(winterRailFrost);

  // 7. Recessed Shuttered Windows + Muntins + Blooming Window Planter Boxes
  // R5 Pass 18: seasonal overlays for the flower boxes (autumn red-leaf sprigs,
  // winter evergreen + snow ridge) are collected per window so the rig can gate
  // them without touching the progress-driven planter blooms (flowerGroups).
  const boxAutumnOverlays: THREE.Group[] = [];
  const boxWinterOverlays: THREE.Group[] = [];
  const addStorybookWindow = (
    wx: number,
    wy: number,
    wz: number,
    rotY: number,
    withShutters: boolean,
    withFlowerBox: boolean,
  ) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.08, 0.14), cedarDarkMat);
    const innerSash = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.15), creamTrimMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.16), winMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.18), creamTrimMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.18), creamTrimMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.28), cedarDarkMat);
    sill.position.set(0, -0.54, 0.1);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.22), cedarDarkMat);
    lintel.position.set(0, 0.56, 0.06);
    wg.add(frame, innerSash, pane, crossV, crossH, sill, lintel);

    if (withShutters) {
      for (const side of [-1, 1]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.94, 0.08), shutterMat);
        shutter.position.set(side * 0.72, 0, 0.04);
        shutter.rotation.y = -side * 0.14;
        wg.add(shutter);
      }
    }

    if (withFlowerBox) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.34), potMat);
      box.position.set(0, -0.7, 0.22);
      wg.add(box);

      const blooms = new THREE.Group();
      blooms.position.set(0, -0.58, 0.26);
      const colors = [
        STORYBOOK_PALETTE.petalRose,
        STORYBOOK_PALETTE.petalMarigold,
        STORYBOOK_PALETTE.petalLavender,
        STORYBOOK_PALETTE.petalCream,
      ];
      for (let i = -2; i <= 2; i++) {
        const tuft = makeFlowerTuft(palette, colors[(i + 2) % colors.length], 0.88);
        tuft.position.set(i * 0.21, 0, 0);
        blooms.add(tuft);
      }
      flowerGroups.push(blooms);
      wg.add(blooms);

      // R5 Pass 18: seasonal box overlays — tucked at the box ends so they
      // never hide the planter blooms that carry plantersBloomed progress.
      const autumnOverlay = new THREE.Group();
      const autumnMat = palette.standard('#C9793C', 0.85, 0.0);
      const autumnGeos: THREE.BufferGeometry[] = [];
      for (const [ax, tilt] of [
        [-0.44, 0.3],
        [0.44, -0.3],
      ] as const) {
        for (let k = -1; k <= 1; k++) {
          const leaf = new THREE.ConeGeometry(0.032, 0.095, 4);
          leaf.scale(1.0, 1.0, 0.28);
          leaf.rotateZ(tilt + k * 0.38);
          leaf.translate(ax + k * 0.028, -0.61 + (k === 0 ? 0.02 : 0), 0.2);
          autumnGeos.push(leaf);
        }
      }
      autumnOverlay.add(new THREE.Mesh(mergeGeometries(autumnGeos, false)!, autumnMat));
      for (const g of autumnGeos) g.dispose();
      wg.add(autumnOverlay);
      boxAutumnOverlays.push(autumnOverlay);

      const winterOverlay = new THREE.Group();
      const snowRidge = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.05, 0.3),
        palette.standard('#EDF4F8', 0.92, 0.0),
      );
      snowRidge.position.set(0, -0.55, 0.18);
      winterOverlay.add(snowRidge);
      const evergreenBoxMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.86, 0.0);
      const winterSprigGeos: THREE.BufferGeometry[] = [];
      for (const ex of [-0.44, 0.44]) {
        const lower = new THREE.ConeGeometry(0.058, 0.1, 6);
        lower.translate(ex, -0.61, 0.2);
        const upper = new THREE.ConeGeometry(0.042, 0.085, 6);
        upper.translate(ex, -0.55, 0.2);
        winterSprigGeos.push(lower, upper);
      }
      winterOverlay.add(new THREE.Mesh(mergeGeometries(winterSprigGeos, false)!, evergreenBoxMat));
      for (const g of winterSprigGeos) g.dispose();
      wg.add(winterOverlay);
      boxWinterOverlays.push(winterOverlay);
    }

    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    group.add(wg);
  };

  // South wall (facing foreground-left camera!): two shuttered windows + flower boxes
  addStorybookWindow(wallCenterX - 1.05, 1.72, halfD + 0.02, 0, true, true);
  addStorybookWindow(wallCenterX + 1.05, 1.72, halfD + 0.02, 0, true, true);
  // East wall porch windows flanking door
  addStorybookWindow(porchStartX + 0.02, 1.72, -1.45, Math.PI / 2, false, false);
  addStorybookWindow(porchStartX + 0.02, 1.72, 1.45, Math.PI / 2, false, false);
  // West wall window
  addStorybookWindow(wallCenterX - halfW - 0.02, 1.72, 0, -Math.PI / 2, true, true);

  // 8. South-Eave Story Vignette (Inside collision footprint z <= 3.12):
  // Stacked firewood rack + cedar rainwater barrel + flowerbed border
  const woodRack = new THREE.Group();
  woodRack.position.set(wallCenterX - 1.55, 0, halfD + 0.42);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.44), cedarDarkMat);
  rackBase.position.y = 0.04;
  woodRack.add(rackBase);
  const logBarkMat = palette.standard(STORYBOOK_PALETTE.oakBark, 0.88, 0.0);
  const logCutMat = palette.standard('#DFC69D', 0.84, 0.0);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4 - row; col++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.44, 7), logBarkMat);
      log.rotation.x = Math.PI / 2;
      log.position.set(-0.34 + row * 0.11 + col * 0.22, 0.16 + row * 0.14, 0);
      const cut = new THREE.Mesh(new THREE.CircleGeometry(0.072, 7), logCutMat);
      cut.position.set(log.position.x, log.position.y, 0.225);
      woodRack.add(log, cut);
    }
  }
  group.add(woodRack);

  // Cedar rainwater barrel by South-East wall corner
  const barrel = new THREE.Group();
  barrel.position.set(wallCenterX + 2.02, 0, halfD + 0.38);
  const barrelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.72, 10), cedarWarmMat);
  barrelBody.position.y = 0.36;
  barrelBody.castShadow = true;
  const hoopTop = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 6, 12), ironMat);
  hoopTop.rotation.x = Math.PI / 2;
  hoopTop.position.y = 0.56;
  const hoopBot = hoopTop.clone();
  hoopBot.position.y = 0.18;
  const barrelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), cedarDarkMat);
  barrelRim.position.y = 0.71;
  barrel.add(barrelBody, hoopTop, hoopBot, barrelRim);
  group.add(barrel);

  // Cottage south stone-edged garden strip (z = halfD + 0.38 = +2.83, comfortably inside z <= 3.2)
  const gardenColors = [
    STORYBOOK_PALETTE.petalLavender,
    STORYBOOK_PALETTE.petalMarigold,
    STORYBOOK_PALETTE.petalRose,
    STORYBOOK_PALETTE.petalCream,
  ];
  for (let i = 0; i < 6; i++) {
    const fx = wallCenterX - 0.35 + i * 0.4;
    const fz = halfD + 0.34 + ((i % 2) * 0.12);
    const tuft = makeFlowerTuft(palette, gardenColors[i % gardenColors.length], 0.92 + (i % 2) * 0.15);
    tuft.position.set(fx, 0, fz);
    tuft.rotation.y = i * 0.9;
    group.add(tuft);
  }

  return {
    group,
    smokePuffs,
    lanternMesh,
    windowMats: [winMat],
    porchSeasonLife: {
      potsSpring,
      potsSummer,
      potsAutumn,
      potsWinter,
      stepTuftsSpring,
      stepTuftsSummer,
      stepTuftsAutumn,
      wreathAccentMat,
      winterRailFrost,
      boxAutumnOverlays,
      boxWinterOverlays,
      marigoldBloom: porchBloom,
    },
  };
}

/**
 * 2. HANDCRAFTED MAILBOX PROTOTYPE: Willow Mailbox at (-9.8, 0, 7.2)
 */
export function buildWillowMailbox(ctx: WillowPrototypeContext): WillowMailboxRig {
  const { palette, shadowTex } = ctx;
  const group = new THREE.Group();

  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02);
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04);
  const boxSageMat = palette.standard('#547B5F', 0.48, 0.18);
  const tinRoofMat = palette.standard('#8C6A4E', 0.62, 0.12);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.85);
  const paperMat = palette.standard('#FBF4E4', 0.88, 0.0);
  const stampMat = palette.standard('#C86446', 0.68, 0.02);
  const flagMat = palette.standard('#D95642', 0.45, 0.05);

  addStaticContactShadow(group, shadowTex, 1.35, 1.35, 0.48, 0.018);

  // Stone base collar + tucked clover & tiny daisies
  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 8), stoneMat);
  basePad.position.y = 0.05;
  basePad.receiveShadow = true;
  group.add(basePad);

  const clover = makeCloverPatch(palette, 0.36, 4);
  clover.position.set(0.06, 0.01, 0.08);
  const daisy = makeFlowerTuft(palette, STORYBOOK_PALETTE.petalCream, 0.72);
  daisy.position.set(-0.24, 0.02, 0.2);
  group.add(clover, daisy);

  // Cedar post + angled support strut
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.02, 0.15), cedarMat);
  post.position.y = 0.54;
  post.castShadow = true;
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), cedarMat);
  brace.position.set(0, 0.88, 0.14);
  brace.rotation.x = 0.72;
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.66), cedarMat);
  shelf.position.set(0, 1.02, 0.05);
  group.add(post, brace, shelf);

  // Curved barrel mailbox housing
  const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.58), boxSageMat);
  lowerBox.position.set(0, 1.15, 0.05);
  lowerBox.castShadow = true;
  const archTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.58, 12, 1, false, 0, Math.PI),
    boxSageMat,
  );
  archTop.rotation.z = Math.PI / 2;
  archTop.rotation.y = Math.PI / 2;
  archTop.position.set(0, 1.25, 0.05);
  archTop.castShadow = true;
  group.add(lowerBox, archTop);

  // Tiny pitched decorative shingle cap + brass front latch
  for (const sx of [-1, 1]) {
    const eaves = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.64), tinRoofMat);
    eaves.position.set(sx * 0.11, 1.44, 0.05);
    eaves.rotation.z = -sx * 0.45;
    group.add(eaves);
  }
  const brassLatch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), brassMat);
  brassLatch.position.set(0, 1.24, 0.35);
  group.add(brassLatch);

  // Peeking cream stamped postcard sticking out the front slot
  const postcard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.2), paperMat);
  postcard.position.set(-0.02, 1.14, 0.37);
  postcard.rotation.y = 0.12;
  const stamp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.055), stampMat);
  stamp.position.set(0.05, 1.145, 0.42);
  stamp.rotation.y = 0.12;
  group.add(postcard, stamp);

  // Pivoted red wooden flag (rotation.z animated via world.mailboxUnread)
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.21, 1.2, -0.05);
  const flagStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.05), flagMat);
  flagStem.position.y = 0.16;
  const flagTip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.14), flagMat);
  flagTip.position.set(0, 0.28, 0.05);
  flagPivot.add(flagStem, flagTip);
  group.add(flagPivot);

  return { group, flagMesh: flagPivot as unknown as THREE.Mesh };
}

/**
 * 3. PATHWAY, TREES, FENCE, SIGNPOST & VEGETATION: Willow Lane Courtyard Diorama
 */
function buildSculptedTree(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  variant: 'willow_birch' | 'apple_blossom' | 'sage_birch',
): THREE.Group {
  const tree = new THREE.Group();
  addStaticContactShadow(tree, shadowTex, 3.3, 3.3, 0.46, 0.02);

  const barkMat =
    variant === 'willow_birch' || variant === 'sage_birch'
      ? palette.standard(STORYBOOK_PALETTE.birchBark, 0.88, 0.01)
      : palette.standard(STORYBOOK_PALETTE.oakBark, 0.9, 0.01);

  // Root flare + 4 sculpted buttress spurs + tapered trunk + 3 natural upper forks (merged to 1 bark mesh)
  const barkGeos: THREE.BufferGeometry[] = [];
  const rootFlare = new THREE.CylinderGeometry(0.21, 0.34, 0.42, 8);
  rootFlare.translate(0, 0.21, 0);
  barkGeos.push(rootFlare);

  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + 0.35;
    const spur = new THREE.ConeGeometry(0.11, 0.38, 5);
    spur.scale(0.95, 1.0, 1.35);
    spur.rotateX(0.62);
    spur.rotateY(ra);
    spur.translate(Math.sin(ra) * 0.2, 0.14, Math.cos(ra) * 0.2);
    barkGeos.push(spur);
  }

  const trunkTilt = variant === 'willow_birch' ? 0.06 : -0.04;
  const trunk = new THREE.CylinderGeometry(0.14, 0.23, 1.75, 8);
  trunk.rotateZ(trunkTilt);
  trunk.translate(0, 1.08, 0);
  barkGeos.push(trunk);

  const branchSpecs: Array<{ pos: [number, number, number]; rz: number; rx: number; len: number; rTop: number; rBot: number }> = [
    { pos: [-0.32, 1.88, 0.14], rz: 0.58, rx: 0.22, len: 1.02, rTop: 0.068, rBot: 0.125 },
    { pos: [0.34, 1.94, -0.16], rz: -0.54, rx: -0.22, len: 0.94, rTop: 0.064, rBot: 0.115 },
    { pos: [0.04, 2.02, 0.28], rz: -0.16, rx: 0.48, len: 0.78, rTop: 0.055, rBot: 0.095 },
  ];
  for (const b of branchSpecs) {
    const branch = new THREE.CylinderGeometry(b.rTop, b.rBot, b.len, 6);
    branch.rotateZ(b.rz);
    branch.rotateX(b.rx);
    branch.translate(...b.pos);
    barkGeos.push(branch);
  }
  const barkMesh = new THREE.Mesh(mergeGeometries(barkGeos, false)!, barkMat);
  for (const g of barkGeos) g.dispose();
  barkMesh.castShadow = true;
  barkMesh.receiveShadow = true;
  tree.add(barkMesh);

  // Curved birch bark lenticel collars (replacing floating rectangular boxes)
  if (variant !== 'apple_blossom') {
    const fleckMat = palette.standard('#4E443B', 0.88, 0.0);
    const fleckGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const collar = new THREE.TorusGeometry(0.185 - i * 0.012, 0.014, 4, 10, Math.PI * 0.65);
      collar.rotateX(Math.PI / 2);
      collar.rotateY(i * 1.45);
      collar.translate(-Math.sin(trunkTilt) * (0.45 + i * 0.34), 0.62 + i * 0.35, 0);
      fleckGeos.push(collar);
    }
    tree.add(new THREE.Mesh(mergeGeometries(fleckGeos, false)!, fleckMat));
    for (const g of fleckGeos) g.dispose();
  }

  // Sculpted 9-lobe multi-scale organic foliage canopy merged into 3 tone meshes
  const foliageA = palette.standard(STORYBOOK_PALETTE.foliageDeep, 0.86, 0.0);
  const foliageB = palette.standard(
    variant === 'willow_birch' ? STORYBOOK_PALETTE.foliageSage : STORYBOOK_PALETTE.foliageMid,
    0.84,
    0.0,
  );
  const foliageC = palette.standard(STORYBOOK_PALETTE.foliageSun, 0.82, 0.0);

  const lobeGeosA: THREE.BufferGeometry[] = [];
  const lobeGeosB: THREE.BufferGeometry[] = [];
  const lobeGeosC: THREE.BufferGeometry[] = [];

  const lobes: Array<{ pos: [number, number, number]; scale: [number, number, number]; r: number; tier: 'A' | 'B' | 'C'; seed: number }> = [
    { pos: [0, 2.66, 0], scale: [1.24, 0.9, 1.16], r: 0.9, tier: 'B', seed: 1.1 },
    { pos: [-0.64, 2.34, 0.34], scale: [1.08, 0.82, 1.04], r: 0.72, tier: 'A', seed: 2.2 },
    { pos: [0.64, 2.42, -0.28], scale: [1.06, 0.84, 1.04], r: 0.7, tier: 'B', seed: 3.3 },
    { pos: [-0.22, 2.42, -0.56], scale: [1.0, 0.8, 0.98], r: 0.66, tier: 'A', seed: 4.4 },
    { pos: [0.36, 2.38, 0.56], scale: [0.98, 0.8, 0.96], r: 0.64, tier: 'A', seed: 5.5 },
    { pos: [0.16, 3.14, 0.14], scale: [1.1, 0.84, 1.02], r: 0.68, tier: 'C', seed: 6.6 },
    { pos: [-0.42, 2.94, 0.22], scale: [0.95, 0.8, 0.92], r: 0.54, tier: 'C', seed: 7.7 },
    { pos: [0.48, 2.92, -0.18], scale: [0.92, 0.8, 0.92], r: 0.52, tier: 'B', seed: 8.8 },
    { pos: [0.02, 3.42, -0.04], scale: [0.98, 0.76, 0.94], r: 0.46, tier: 'C', seed: 9.9 },
    // Scalloped outer leaf-cluster shoulder tufts
    { pos: [-0.94, 2.52, -0.06], scale: [1.02, 0.74, 0.98], r: 0.42, tier: 'B', seed: 10.7 },
    { pos: [0.92, 2.6, 0.18], scale: [1.02, 0.74, 0.98], r: 0.4, tier: 'C', seed: 11.4 },
    { pos: [-0.14, 2.58, 0.9], scale: [1.02, 0.74, 0.98], r: 0.4, tier: 'C', seed: 12.1 },
    { pos: [0.12, 2.62, -0.88], scale: [1.0, 0.74, 0.98], r: 0.4, tier: 'B', seed: 12.9 },
  ];
  for (const l of lobes) {
    const puff = makeOrganicFoliageLobe(l.r, 1, l.seed, 0.16);
    puff.scale(...l.scale);
    puff.translate(...l.pos);
    if (l.tier === 'A') lobeGeosA.push(puff);
    else if (l.tier === 'B') lobeGeosB.push(puff);
    else lobeGeosC.push(puff);
  }
  for (const [geos, mat] of [
    [lobeGeosA, foliageA],
    [lobeGeosB, foliageB],
    [lobeGeosC, foliageC],
  ] as const) {
    if (geos.length === 0) continue;
    const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tree.add(mesh);
    for (const g of geos) g.dispose();
  }

  if (variant === 'willow_birch') {
    // Graceful cascading multi-segment weeping willow frond ribbons (merged to 1 mesh)
    const vineMat = palette.standard(STORYBOOK_PALETTE.foliageSage, 0.86, 0.0);
    const frondGeos: THREE.BufferGeometry[] = [];
    for (let v = 0; v < 9; v++) {
      const a = (v / 9) * Math.PI * 2 + 0.25;
      const rOut = 0.92 + (v % 2) * 0.16;
      const topY = 2.52 + (v % 3) * 0.12;
      const segCount = 3;
      for (let s = 0; s < segCount; s++) {
        const segLen = 0.34 - s * 0.04;
        const tMid = (s + 0.5) / segCount;
        const seg = new THREE.ConeGeometry(0.058 - s * 0.015, segLen, 4);
        seg.rotateX(Math.PI);
        seg.scale(1.15, 1.0, 0.55);
        seg.rotateZ(0.08 * (1 - tMid));
        seg.rotateY(a);
        const rHere = rOut + Math.sin(tMid * Math.PI * 0.5) * 0.12;
        const yHere = topY - s * 0.3 - 0.16;
        seg.translate(Math.cos(a) * rHere, yHere, Math.sin(a) * rHere);
        frondGeos.push(seg);
      }
    }
    const frondMesh = new THREE.Mesh(mergeGeometries(frondGeos, false)!, vineMat);
    frondMesh.castShadow = true;
    for (const g of frondGeos) g.dispose();
    tree.add(frondMesh);
  } else if (variant === 'apple_blossom') {
    // Delicate 5-petal apple blossom clusters + golden stamen centers nestled across crown
    const blossomMat = palette.standard(STORYBOOK_PALETTE.petalRose, 0.58, 0.02);
    const eyeMat = palette.standard(STORYBOOK_PALETTE.petalMarigold, 0.55, 0.03);
    const petalGeos: THREE.BufferGeometry[] = [];
    const eyeGeos: THREE.BufferGeometry[] = [];
    const blossomPositions: Array<[number, number, number]> = [
      [0.48, 2.68, 0.72],
      [-0.58, 2.52, 0.76],
      [0.76, 2.38, 0.28],
      [-0.12, 3.28, 0.58],
      [0.28, 2.98, -0.52],
      [-0.64, 2.86, -0.22],
      [0.54, 3.06, 0.42],
      [-0.24, 2.36, 0.84],
    ];
    for (let i = 0; i < blossomPositions.length; i++) {
      const [bx, by, bz] = blossomPositions[i];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + i * 0.6;
        const petal = new THREE.SphereGeometry(0.044, 5, 4);
        petal.scale(1.0, 0.42, 1.25);
        petal.rotateX(-0.3);
        petal.rotateY(pa);
        petal.translate(bx + Math.sin(pa) * 0.044, by, bz + Math.cos(pa) * 0.044);
        petalGeos.push(petal);
      }
      const eye = new THREE.SphereGeometry(0.026, 5, 4);
      eye.translate(bx, by + 0.012, bz);
      eyeGeos.push(eye);
    }
    tree.add(new THREE.Mesh(mergeGeometries(petalGeos, false)!, blossomMat));
    tree.add(new THREE.Mesh(mergeGeometries(eyeGeos, false)!, eyeMat));
    for (const g of petalGeos) g.dispose();
    for (const g of eyeGeos) g.dispose();
  }

  return tree;
}

export function buildWillowLaneCourtyardProps(ctx: WillowPrototypeContext): WillowCourtyardRig {
  const { palette, shadowTex, lanternMaterials } = ctx;
  const group = new THREE.Group();
  const swayClusters: THREE.Group[] = [];
  const lanternGlowMeshes: THREE.Mesh[] = [];

  const stoneCurbMat = palette.standard(STORYBOOK_PALETTE.limestoneCurb, 0.88, 0.02);
  const flagstoneWarmMat = palette.standard('#9D8D79', 0.88, 0.02);
  const flagstoneCoolMat = palette.standard('#8C7E6C', 0.9, 0.02);
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.78, 0.04);
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.75, 0.04);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const signCreamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.76, 0.02);
  const hedgeMat = palette.standard(STORYBOOK_PALETTE.foliageDeep, 0.86, 0.0);
  const hedgeSunMat = palette.standard(STORYBOOK_PALETTE.foliageSun, 0.84, 0.0);

  const postLanternMat = new THREE.MeshStandardMaterial({
    color: '#FFE9AF',
    emissive: new THREE.Color('#FFAB3B'),
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
  });
  lanternMaterials.push(postLanternMat);

  // A. PATHWAY ELEVATION: Handcrafted stepping flagstones (walkable, y = 0.036)
  // Path from cottage step (-10.6, 10.0) out into Willow Step Lane & spur up to Willow Mailbox (-9.8, 7.2)
  const flagstoneSpecs: Array<{ x: number; z: number; w: number; d: number; rot: number; warm: boolean }> = [
    { x: -10.35, z: 10.0, w: 0.82, d: 1.05, rot: 0.05, warm: true },
    { x: -9.55, z: 9.85, w: 0.76, d: 0.82, rot: -0.14, warm: false },
    { x: -8.75, z: 9.6, w: 0.78, d: 0.74, rot: 0.18, warm: true },
    { x: -7.95, z: 9.88, w: 0.72, d: 0.84, rot: -0.08, warm: false },
    { x: -7.15, z: 9.65, w: 0.76, d: 0.74, rot: 0.22, warm: true },
    { x: -6.35, z: 9.92, w: 0.82, d: 0.8, rot: -0.12, warm: false },
    // Spur stepping stones curving up toward Willow Mailbox (-9.8, 7.2)
    { x: -9.85, z: 9.05, w: 0.68, d: 0.62, rot: 0.25, warm: true },
    { x: -9.72, z: 8.32, w: 0.64, d: 0.58, rot: -0.2, warm: false },
    { x: -9.45, z: 7.65, w: 0.66, d: 0.58, rot: 0.12, warm: true },
  ];
  for (const fs of flagstoneSpecs) {
    const paver = new THREE.Mesh(
      new THREE.CylinderGeometry(fs.w * 0.55, fs.w * 0.6, 0.045, 7),
      fs.warm ? flagstoneWarmMat : flagstoneCoolMat,
    );
    paver.scale.set(1, 1, fs.d / fs.w);
    paver.position.set(fs.x, 0.036, fs.z);
    paver.rotation.y = fs.rot;
    paver.receiveShadow = true;
    group.add(paver);
  }

  // Beveled stone curb trim along non-blocking lane borders & cottage north/south perimeter
  const curbBlocks: Array<{ x: number; z: number; w: number; d: number }> = [
    // South cottage lane curb border (hugged tightly at z = 11.9, outside walk lane or flush? Wait: home lane cobbles span z: 8.2..11.8!)
    { x: -10.0, z: 11.92, w: 1.4, d: 0.26 },
    { x: -8.35, z: 11.92, w: 1.5, d: 0.26 },
    { x: -6.7, z: 11.92, w: 1.4, d: 0.26 },
    // North edge of cottage garden along z = 6.72, x = -18.2..-11.2 (inside unreachable plinth margin!)
    { x: -16.8, z: 6.72, w: 2.2, d: 0.24 },
    { x: -14.2, z: 6.72, w: 2.3, d: 0.24 },
    { x: -11.9, z: 6.72, w: 1.5, d: 0.24 },
    // West edge of West Lane north of cottage (x = -12.02, z = 4.5..6.4)
    { x: -12.02, z: 5.7, w: 0.26, d: 1.35 },
    { x: -12.02, z: 4.3, w: 0.26, d: 1.2 },
  ];
  for (const cb of curbBlocks) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(cb.w, 0.09, cb.d), stoneCurbMat);
    curb.position.set(cb.x, 0.045, cb.z);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // B. WOODEN SPLIT-RAIL GARDEN FENCE (hugging cottage south margin z = 13.38, inside player_cottage actorRadius buffer)
  const fenceGroup = new THREE.Group();
  const fenceZ = 13.38;
  const fenceXs = [-18.0, -16.25, -14.5, -12.75, -11.05];
  for (let i = 0; i < fenceXs.length; i++) {
    const fx = fenceXs[i];
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), cedarMat);
    post.position.set(fx, 0.36, fenceZ);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), cedarWarmMat);
    cap.position.set(fx, 0.73, fenceZ);
    fenceGroup.add(post, cap);

    if (i < fenceXs.length - 1) {
      const nextX = fenceXs[i + 1];
      const span = nextX - fx;
      const midX = (fx + nextX) / 2;
      for (const ry of [0.26, 0.52]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.075, 0.06), cedarWarmMat);
        rail.position.set(midX, ry, fenceZ);
        rail.castShadow = true;
        fenceGroup.add(rail);
      }
    }
  }
  group.add(fenceGroup);

  // C. SCULPTED TREES (matched to CIRCLE_OBSTACLES in worldMap.ts)
  const treeSW = buildSculptedTree(palette, shadowTex, 'willow_birch');
  treeSW.position.set(-19.2, 0, 13.6);
  treeSW.rotation.y = 0.7;
  group.add(treeSW);

  const treeSouth = buildSculptedTree(palette, shadowTex, 'apple_blossom');
  treeSouth.position.set(-15.5, 0, 15.0);
  treeSouth.scale.setScalar(0.92);
  treeSouth.rotation.y = -0.45;
  group.add(treeSouth);

  const treeNW = buildSculptedTree(palette, shadowTex, 'sage_birch');
  treeNW.position.set(-16.8, 0, 5.2);
  treeNW.scale.setScalar(0.96);
  treeNW.rotation.y = 1.9;
  group.add(treeNW);

  // D. LAYERED FLOWERING GARDEN SHRUBS (merged multi-lobe bushes + cream blossoms)
  const shrubSpots: Array<{ x: number; z: number; scale: number; warm: boolean }> = [
    { x: -18.35, z: 12.6, scale: 1.0, warm: false },
    { x: -18.4, z: 7.4, scale: 0.92, warm: true },
    { x: -12.3, z: 13.55, scale: 0.85, warm: false },
    { x: -16.8, z: 13.6, scale: 0.9, warm: true },
    { x: -14.8, z: 6.45, scale: 0.84, warm: false },
  ];
  const shrubBloomMat = palette.standard(STORYBOOK_PALETTE.petalCream, 0.62, 0.02);
  for (const sh of shrubSpots) {
    const sg = new THREE.Group();
    sg.position.set(sh.x, 0, sh.z);
    addStaticContactShadow(sg, shadowTex, 1.35 * sh.scale, 1.35 * sh.scale, 0.36, 0.018);

    const deepGeos: THREE.BufferGeometry[] = [];
    const sunGeos: THREE.BufferGeometry[] = [];
    const bloomGeos: THREE.BufferGeometry[] = [];
    const subLobes: Array<[number, number, number, number, boolean]> = [
      [0, 0.25, 0, 0.4, sh.warm],
      [-0.22, 0.19, 0.14, 0.28, !sh.warm],
      [0.24, 0.21, -0.1, 0.27, sh.warm],
      [0.06, 0.34, 0.04, 0.24, true],
    ];
    for (const [lx, ly, lz, lr, isSun] of subLobes) {
      const m = new THREE.IcosahedronGeometry(lr * sh.scale, 1);
      m.scale(1.16, 0.8, 1.12);
      m.translate(lx * sh.scale, ly * sh.scale, lz * sh.scale);
      if (isSun) sunGeos.push(m);
      else deepGeos.push(m);
    }
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + sh.x;
      const fl = new THREE.SphereGeometry(0.048 * sh.scale, 5, 4);
      fl.scale(1.0, 0.65, 1.0);
      fl.translate(
        Math.cos(ba) * 0.22 * sh.scale,
        (0.35 + (b % 2) * 0.05) * sh.scale,
        Math.sin(ba) * 0.22 * sh.scale,
      );
      bloomGeos.push(fl);
    }

    if (deepGeos.length > 0) {
      const dm = new THREE.Mesh(mergeGeometries(deepGeos, false)!, hedgeMat);
      dm.castShadow = true;
      dm.receiveShadow = true;
      sg.add(dm);
      for (const g of deepGeos) g.dispose();
    }
    if (sunGeos.length > 0) {
      const sm = new THREE.Mesh(mergeGeometries(sunGeos, false)!, hedgeSunMat);
      sm.castShadow = true;
      sm.receiveShadow = true;
      sg.add(sm);
      for (const g of sunGeos) g.dispose();
    }
    sg.add(new THREE.Mesh(mergeGeometries(bloomGeos, false)!, shrubBloomMat));
    for (const g of bloomGeos) g.dispose();
    group.add(sg);
  }

  // Wildflower & clover clusters around fence, curb corners, and tree bases
  const flowerBeds: Array<{ x: number; z: number; color: string; scale: number }> = [
    { x: -11.4, z: 13.55, color: STORYBOOK_PALETTE.petalMarigold, scale: 1.05 },
    { x: -13.6, z: 13.62, color: STORYBOOK_PALETTE.petalCornflower, scale: 0.95 },
    { x: -15.4, z: 13.6, color: STORYBOOK_PALETTE.petalRose, scale: 1.0 },
    { x: -17.5, z: 13.65, color: STORYBOOK_PALETTE.petalCream, scale: 0.95 },
    { x: -13.2, z: 6.52, color: STORYBOOK_PALETTE.petalLavender, scale: 0.95 },
    { x: -11.55, z: 6.54, color: STORYBOOK_PALETTE.petalMarigold, scale: 0.9 },
    { x: -10.55, z: 11.95, color: STORYBOOK_PALETTE.petalCream, scale: 0.78 },
    { x: -7.55, z: 11.98, color: STORYBOOK_PALETTE.petalCornflower, scale: 0.82 },
  ];
  for (let i = 0; i < flowerBeds.length; i++) {
    const fb = flowerBeds[i];
    const cluster = new THREE.Group();
    cluster.position.set(fb.x, 0, fb.z);
    const clover = makeCloverPatch(palette, 0.28 * fb.scale, 3);
    const tuft = makeFlowerTuft(palette, fb.color, fb.scale);
    cluster.add(clover, tuft);
    group.add(cluster);
    swayClusters.push(cluster);
  }

  // E. COURTYARD LANTERN SIGNPOST at (-12.5, 0, 5.7) (matched to CIRCLE_OBSTACLES)
  const signpost = new THREE.Group();
  signpost.position.set(-12.5, 0, 5.7);
  addStaticContactShadow(signpost, shadowTex, 1.45, 1.45, 0.48, 0.018);

  const signBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 8), stoneCurbMat);
  signBase.position.y = 0.07;
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 2.38, 8), cedarMat);
  signPost.position.y = 1.22;
  signPost.castShadow = true;
  const postFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), cedarWarmMat);
  postFinial.position.y = 2.46;
  signpost.add(signBase, signPost, postFinial);

  // Two carved directional sign planks ("Willow Step" & "Town Plaza")
  const signA = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.07), signCreamMat);
  signA.position.set(0.32, 1.56, 0.06);
  signA.rotation.y = -0.18;
  const signB = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.07), signCreamMat);
  signB.position.set(0.08, 1.28, -0.28);
  signB.rotation.y = Math.PI / 2 - 0.15;
  signpost.add(signA, signB);

  // Hanging wrought-iron lantern arm
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.06), ironMat);
  armBar.position.set(0.26, 2.22, 0);
  const armBrace = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), ironMat);
  armBrace.position.set(0.14, 2.06, 0);
  armBrace.rotation.z = 0.72;
  const postCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
  postCap.position.set(0.48, 2.04, 0);
  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.085, 0.22, 6),
    postLanternMat,
  );
  lanternBody.position.set(0.48, 1.88, 0);
  const lanternFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.06, 6), ironMat);
  lanternFoot.position.set(0.48, 1.74, 0);
  signpost.add(armBar, armBrace, postCap, lanternBody, lanternFoot);
  lanternGlowMeshes.push(lanternBody);

  // Tiny flower ring at signpost base
  const signFlower = makeFlowerTuft(palette, STORYBOOK_PALETTE.petalMarigold, 0.85);
  signFlower.position.set(0.28, 0.02, 0.22);
  signpost.add(signFlower);

  group.add(signpost);

  return { group, swayClusters, lanternGlowMeshes };
}

/**
 * 4. STORYBOOK CHARACTER PROTOTYPE: Jun the Letter Carrier
 * Returns a fully compatible CharacterRig for NeighborhoodCanvas.tsx.
 */
export function buildStorybookJun(
  appearance: ResidentAppearance,
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
): CharacterRig {
  const root = new THREE.Group();
  const s = appearance.heightScale;

  addContactShadow(root, shadowTex, 1.12, 1.12, 0.56, 0.024);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 24),
    new THREE.MeshBasicMaterial({
      color: '#E5A93C',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.04;
  ringMesh.visible = false;
  root.add(ringMesh);

  const bodyGroup = new THREE.Group();
  bodyGroup.scale.setScalar(s);
  root.add(bodyGroup);

  const bootMat = palette.standard('#46342A', 0.72, 0.05);
  const trousersMat = palette.standard('#344A61', 0.84, 0.02, { mapSet: 'fabric' });
  const coatMat = palette.standard(appearance.coatColor, 0.78, 0.02, { mapSet: 'fabric' });
  const coatShadeMat = palette.standard('#3B5F87', 0.8, 0.02, { mapSet: 'fabric' });
  const shirtMat = palette.standard(appearance.shirtColor, 0.84, 0.01, { mapSet: 'fabric' });
  const scarfMat = palette.standard(appearance.accentColor, 0.86, 0.01, { mapSet: 'fabric' });
  const skinMat = palette.standard(appearance.skinColor, 0.7, 0.02);
  const blushMat = palette.standard('#E59580', 0.74, 0.0);
  const hairMat = palette.standard(appearance.hairColor, 0.82, 0.03);
  const eyeMat = palette.standard('#1E1814', 0.16, 0.08);
  const highlightMat = palette.standard('#FAF5EC', 0.12, 0.0);
  const leatherMat = palette.standard('#7D4F30', 0.64, 0.08);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.24, 0.85, {
    envMapIntensity: 1.0,
  });
  const paperMat = palette.standard('#FAF2E1', 0.88, 0.0);
  const stampMat = palette.standard('#C86446', 0.65, 0.02);

  // Pivoted Legs (hip pivot at y = 0.42)
  const bootMeshes: THREE.Mesh[] = [];
  const makeLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.42, 0);
    // BUILD 04 pre-bent knee (Doc 04 §8.2.3): same baked forward arc as the
    // shared builder — Jun's stride matches the cast's gait language.
    const pantGeo = new THREE.CylinderGeometry(0.105, 0.095, 0.22, 8);
    const pantPos = pantGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < pantPos.count; vi++) {
      const y = pantPos.getY(vi);
      if (y < 0) {
        const t = Math.min(1, -y / 0.11);
        pantPos.setZ(vi, pantPos.getZ(vi) + 0.026 * Math.pow(t, 1.6));
      }
    }
    pantGeo.computeVertexNormals();
    const pant = new THREE.Mesh(pantGeo, trousersMat);
    pant.position.y = -0.11;
    pant.castShadow = true;
    // Character-quality program: boot geometry rides the baked knee bend exactly
    // like the shared builder (vertices translated, mesh at the pivot origin) so
    // the seated ankle-fake pivot math is identical across the whole cast.
    const bootGeo = new THREE.CapsuleGeometry(0.095, 0.1, 4, 8);
    bootGeo.translate(0, -0.28, 0.058);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.name = 'boot';
    boot.castShadow = true;
    legPivot.add(pant, boot);
    bootMeshes.push(boot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  bodyGroup.add(leftLeg, rightLeg);

  // Waist / Upper-Body Pivot (y = 0.45 inside bodyGroup)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.45, 0);
  bodyGroup.add(torsoPivot);

  // Flared Courier Coat + Shirt Placket + Brass Buttons
  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.35, 0.34, 12), coatMat);
  coatSkirt.position.y = 0.1;
  coatSkirt.castShadow = true;
  const coatChest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.38, 12), coatMat);
  coatChest.position.y = 0.42;
  coatChest.castShadow = true;
  const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.06), shirtMat);
  lapel.position.set(0, 0.43, 0.22);
  torsoPivot.add(coatSkirt, coatChest, lapel);

  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), brassMat);
    btn.position.set(0, 0.27 + b * 0.11, 0.26);
    torsoPivot.add(btn);
  }

  // Two-tone panel (BUILD 02, Doc 04 §6.1): a lighter shoulder yoke behind the
  // scarf — the courier's coat reads route-worn, and his front/back read
  // separates at the isometric 3/4 view like the rest of the cast.
  const junYoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.06, 0.02),
    palette.standard(shadeHex(appearance.coatColor, 0.12), 0.78, 0.02, { mapSet: 'fabric' }),
  );
  junYoke.name = 'courier_yoke_band';
  junYoke.position.set(0, 0.562, 0.248);
  torsoPivot.add(junYoke);
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.065, 8, 14), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 0.6;
  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.name = 'scarf_tail_pivot';
  scarfTailPivot.position.set(0.12, 0.575, 0.235);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.05), scarfMat);
  scarfTail.position.set(0, -0.125, 0.005);
  scarfTail.rotation.z = -0.16;
  scarfTail.rotation.x = -0.12;
  scarfTailPivot.add(scarfTail);
  torsoPivot.add(scarfCollar, scarfTailPivot);

  const carrySocket = new THREE.Group();
  carrySocket.position.set(0, 0.31, 0.37);
  torsoPivot.add(carrySocket);

  // Pivoted Sleeved Arms with Cream Cuffs & Sculpted Mitten Hands (shoulder pivot at y = 0.53)
  // — Jun shares the shared builder's hand system (Doc 04 §4), including the
  // hand anchor for future grip props.
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.3, 0.53, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.34, 8), coatMat);
    sleeve.position.set(side * 0.04, -0.16, 0);
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.06, 8), shirtMat);
    cuff.position.set(side * 0.07, -0.32, 0);
    cuff.rotation.z = side * 0.18;
    const hand = new THREE.Group();
    hand.name = 'hand';
    // BUILD 04 two-segment arms (Doc 04 §8.2.2): Jun gains the same clamped
    // elbow pivot as the shared builder (world-space hand position unchanged).
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.055, -0.305, 0.008);
    hand.position.set(side * 0.035, -0.085, 0.012);
    // Same two-lobe merged mitten as the shared builder (draw-call neutral).
    // BUILD 04: + skin wrist bridge so the bent elbow never shows a gap.
    const wristGeo = new THREE.CapsuleGeometry(0.05, 0.055, 4, 6);
    wristGeo.translate(side * -0.018, 0.042, -0.006);
    const palmGeo = new THREE.SphereGeometry(0.078, 8, 7);
    palmGeo.scale(1.15, 0.8, 1.25);
    const knuckleGeo = new THREE.SphereGeometry(0.062, 8, 6);
    knuckleGeo.scale(1.1, 0.7, 1.05);
    knuckleGeo.translate(0, 0.014, 0.05);
    const thumbGeo = new THREE.CapsuleGeometry(0.028, 0.032, 4, 6);
    thumbGeo.rotateX(0.5);
    thumbGeo.rotateZ(side * 0.35);
    thumbGeo.translate(side * -0.03, -0.012, 0.062);
    const palm = new THREE.Mesh(mergeGeometries([wristGeo, palmGeo, knuckleGeo, thumbGeo])!, skinMat);
    palm.castShadow = true;
    hand.add(palm);
    const handAnchor = new THREE.Group();
    handAnchor.name = 'hand_anchor';
    handAnchor.position.copy(hand.position);
    armPivot.add(sleeve, cuff, elbow);
    elbow.add(hand, handAnchor);
    return { armPivot, elbow, handAnchor };
  };
  const leftArmResult = makeArm(-1);
  const rightArmResult = makeArm(1);
  const leftArm = leftArmResult.armPivot;
  const rightArm = rightArmResult.armPivot;
  torsoPivot.add(leftArm, rightArm);

  // Cross-Body Leather Courier Satchel + Brass Buckle + Peeking Postcard
  const satchelStrap = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.028, 6, 16), leatherMat);
  satchelStrap.position.set(-0.02, 0.33, 0);
  satchelStrap.rotation.y = Math.PI / 2;
  satchelStrap.rotation.x = 0.65;
  torsoPivot.add(satchelStrap);

  const bagGroup = new THREE.Group();
  bagGroup.position.set(-0.32, 0.13, 0.04);
  bagGroup.rotation.z = -0.08;
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.3), leatherMat);
  bagBody.castShadow = true;
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.31), leatherMat);
  bagFlap.position.set(-0.01, 0.07, 0);
  const bagBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.06), brassMat);
  bagBuckle.position.set(-0.095, 0.02, 0);
  const letterPeek = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.2), paperMat);
  letterPeek.position.set(0.02, 0.12, -0.03);
  letterPeek.rotation.x = -0.18;
  const letterStamp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.045), stampMat);
  letterStamp.position.set(0.02, 0.16, 0.03);
  bagGroup.add(bagBody, bagFlap, bagBuckle, letterPeek, letterStamp);
  torsoPivot.add(bagGroup);

  // Expressive Storybook Head + Hair Tufts + Courier Cap + Brass Post-Horn Badge
  // — face v2 scales shared with buildStorybookCharacter (Doc 04 §2.1, roadmap
  // item 2.5): Jun's face consumes the same camera-calibrated part sizes.
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.9, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Sculpted nose + warm cheek blush
  // Character-quality program: capture the face parts the animation driver can
  // steer — blush warmth answers emotion; eye pairs ride a damped micro-gaze.
  const junBlushMeshes: THREE.Mesh[] = [];
  const junEyeBindings: EyeGazeBinding[] = [];
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
  nose.position.set(0, -0.02, 0.283);
  headGroup.add(nose);

  const lidGeo = new THREE.SphereGeometry(0.062, 8, 6);
  const browGeo = new THREE.BoxGeometry(0.096, 0.024, 0.03);
  let leftEyelid!: THREE.Mesh;
  let rightEyelid!: THREE.Mesh;
  let leftBrow!: THREE.Mesh;
  let rightBrow!: THREE.Mesh;

  for (const sx of [-1, 1] as const) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), blushMat);
    blush.scale.set(1.2, 0.72, 0.45);
    blush.position.set(sx * 0.155, -0.06, 0.245);
    headGroup.add(blush);
    junBlushMeshes.push(blush);

    // Expressive eye + tiny warm catchlight dot
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeMat);
    eye.position.set(sx * 0.12, 0.025, 0.272);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), highlightMat);
    catchlight.position.set(sx * 0.12 + 0.014, 0.042, 0.322);
    headGroup.add(eye, catchlight);
    junEyeBindings.push({
      eye,
      catchlight,
      baseX: eye.position.x,
      baseY: eye.position.y,
      baseZ: eye.position.z,
      catchlightBaseX: catchlight.position.x,
      catchlightBaseY: catchlight.position.y,
      catchlightBaseZ: catchlight.position.z,
    });

    const eyelid = new THREE.Mesh(lidGeo, skinMat);
    eyelid.position.set(sx * 0.12, 0.056, 0.272);
    eyelid.scale.y = 0.2;
    headGroup.add(eyelid);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(sx * 0.12, 0.078, 0.29);
    headGroup.add(brow);

    if (sx === -1) {
      leftEyelid = eyelid;
      leftBrow = brow;
    } else {
      rightEyelid = eyelid;
      rightBrow = brow;
    }
  }

  // Expressive mouth (Pass 20, universal) — same contract as the shared builder
  const junMouthMat = palette.standard('#A85546', 0.62, 0.0);
  const junMouthSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI * 0.72),
    junMouthMat,
  );
  junMouthSmile.name = 'mouth_smile';
  junMouthSmile.rotation.z = Math.PI * 1.14;
  junMouthSmile.position.set(0, -0.118, 0.268);
  const junMouthO = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.015, 6, 12), junMouthMat);
  junMouthO.name = 'mouth_o';
  junMouthO.position.set(0, -0.125, 0.266);
  junMouthO.visible = false;
  headGroup.add(junMouthSmile, junMouthO);

  // Sculpted back hair + bangs tufts under cap
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hairBack.rotation.x = -0.35;
  headGroup.add(hairBack);

  for (const bx of [-0.11, 0, 0.11]) {
    const bang = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 0), hairMat);
    bang.scale.set(1.1, 0.75, 0.8);
    bang.position.set(bx, 0.13, 0.26);
    headGroup.add(bang);
  }

  // Courier Cap + Visor + Brass Badge (scaled to the v2 head)
  const capCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.325, 0.295, 0.16, 12),
    coatMat,
  );
  capCrown.position.set(0, 0.21, -0.02);
  capCrown.rotation.x = -0.14;
  capCrown.castShadow = true;
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), coatShadeMat);
  capBand.position.set(0, 0.14, 0);
  capBand.rotation.x = -0.14;
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 12, 1, false, -Math.PI * 0.36, Math.PI * 0.72), coatShadeMat);
  capVisor.position.set(0, 0.12, 0.06);
  capVisor.rotation.x = 0.08;
  const capBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 8), brassMat);
  capBadge.rotation.x = Math.PI / 2;
  capBadge.position.set(0, 0.22, 0.3);
  headGroup.add(capCrown, capBand, capVisor, capBadge);

  torsoPivot.add(headGroup);

  const questPip = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshStandardMaterial({
      color: '#FFD466',
      emissive: '#E59A28',
      emissiveIntensity: 0.5,
      roughness: 0.25,
    }),
  );
  questPip.position.set(0, 2.1 * s, 0);
  questPip.visible = false;
  root.add(questPip);

  // Winter knit kit (same contract as buildStorybookCharacter — per-rig clones,
  // zero shared-cache mutation): coat clone swap, courier-scarf yarn clone,
  // winter-only neck warmer tinted from the coat yarn.
  const knitCoatMat = coatMat.clone();
  for (const child of root.children) {
    child.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.material === coatMat) {
        mesh.material = knitCoatMat;
      }
    });
  }
  const knitScarfMat = scarfMat.clone();
  scarfCollar.material = knitScarfMat;
  scarfTail.material = knitScarfMat;
  const winterCollar = buildWinterKnitCollar(palette, appearance);
  torsoPivot.add(winterCollar.group);

  return {
    root,
    bodyGroup,
    torsoPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftElbow: leftArmResult.elbow,
    rightElbow: rightArmResult.elbow,
    headGroup,
    leftEyelid,
    rightEyelid,
    leftBrow,
    rightBrow,
    carrySocket,
    handAnchor: rightArmResult.handAnchor,
    carryPose: 'cradle',
    ringMesh,
    questPip,
    mouthSmile: junMouthSmile,
    mouthO: junMouthO,
    swayTail: scarfTailPivot,
    knitMaterials: [knitCoatMat, winterCollar.material, knitScarfMat],
    knitBaseColors: [appearance.coatColor, appearance.coatColor, appearance.accentColor],
    winterKnitCollar: winterCollar.group,
    // Character-quality program: expression & seated-grounding kit (cast parity).
    eyeBindings: junEyeBindings as [EyeGazeBinding, EyeGazeBinding],
    eyeGazeState: { x: 0, y: 0 },
    blushMeshes: junBlushMeshes,
    blushWarmState: 1,
    leftBoot: bootMeshes[0],
    rightBoot: bootMeshes[1],
    bootAnkle: { y: -0.24, z: 0.05 },
  };
}

/**
 * Zero-GC per-frame subtle motion for the Willow Lane diorama prototype:
 * - Chimney smoke puffs, gated by the hearth state (Pass 10): strength 0 hides the
 *   puffs entirely (cold hearth), 1 is the cozy baseline, 1.3 reads as a kettle-warm
 *   haze. Shared smoke material is never mutated — visibility and scale only.
 * - Soft breeze sway on courtyard wildflower clusters
 */
export function updateWillowPrototypeMotion(
  cottage: WillowCottageRig,
  courtyard: WillowCourtyardRig,
  elapsed: number,
  smokeStrength = 1,
  season: SeasonType = 'spring',
): void {
  const smoking = smokeStrength > 0;
  const sizeBoost = Math.min(1.35, 0.72 + 0.28 * smokeStrength);
  for (let i = 0; i < cottage.smokePuffs.length; i++) {
    const puff = cottage.smokePuffs[i];
    puff.visible = smoking;
    if (!smoking) continue;
    const cyc = (elapsed * 0.28 + (puff.userData.phase as number)) % 1;
    const ox = puff.userData.originX as number;
    const oy = puff.userData.originY as number;
    const oz = puff.userData.originZ as number;
    puff.position.set(
      ox + Math.sin(elapsed * 0.9 + i) * 0.12 + cyc * 0.22,
      oy + cyc * 1.65,
      oz + cyc * 0.14,
    );
    const scale = (0.65 + cyc * 0.85) * sizeBoost * (1 - cyc * 0.38);
    puff.scale.setScalar(scale);
    puff.rotation.y = elapsed * 0.5 + i;
  }

  for (let i = 0; i < courtyard.swayClusters.length; i++) {
    const cluster = courtyard.swayClusters[i];
    cluster.rotation.z = Math.sin(elapsed * 1.7 + i * 0.9) * 0.045;
  }

  // R5 Pass 18: the porch keeps the seasons — pot blooms, step tufts, wreath
  // accent, rail frost and window-box overlays follow the calendar. Scalar
  // visibility writes only; zero allocation per frame.
  const life = cottage.porchSeasonLife;
  life.potsSpring.visible = season === 'spring';
  life.potsSummer.visible = season === 'summer';
  life.potsAutumn.visible = season === 'autumn';
  life.potsWinter.visible = season === 'winter';
  life.stepTuftsSpring.visible = season === 'spring';
  life.stepTuftsSummer.visible = season === 'summer';
  life.stepTuftsAutumn.visible = season === 'autumn';
  life.winterRailFrost.visible = season === 'winter';
  for (let i = 0; i < life.boxAutumnOverlays.length; i++) {
    life.boxAutumnOverlays[i].visible = season === 'autumn';
  }
  for (let i = 0; i < life.boxWinterOverlays.length; i++) {
    life.boxWinterOverlays[i].visible = season === 'winter';
  }
  const wreathAccents: Record<SeasonType, number> = {
    spring: 0xf7efd8,
    summer: 0xb9a3d6,
    autumn: 0xd97f3e,
    winter: 0xd9b36a,
  };
  life.wreathAccentMat.color.setHex(wreathAccents[season]);
}
