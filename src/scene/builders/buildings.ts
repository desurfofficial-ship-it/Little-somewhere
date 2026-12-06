import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import {
  addContactShadow,
} from './vegetation';
import { addStaticContactShadow } from '../contactShadows';
import { registerAmbientSwinger } from '../ambientSway';

// ---------------------------------------------------------------------------
// WP-A dimensional contract — authoritative exterior dimensions (2026-12-05).
//
// These exported constants are the single source for the visible exterior
// wall-core dimensions and door facades consumed by
// `src/scene/dimensionalContract.ts`. The builders below read them in place;
// never inline duplicate dimensional literals — extend this record instead.
// The values are byte-identical to the pre-WP-A inline literals; the
// extraction changes no geometry (docs/art-direction/building-architecture-audit.md,
// WP-A addendum).
// ---------------------------------------------------------------------------

/** Exterior door leaf height in metres (R1 metric grammar: 1 world unit = 1 m). */
export const DOOR_LEAF_HEIGHT_M = 1.92;

/** Facade a building's exterior door faces. */
export type BuildingDoorFacade = 'north' | 'south' | 'east' | 'west';

/** Visible exterior wall-core envelope of a cottage-core template building. */
export interface BuildingCoreDimensions {
  /** Core mass width along world X (metres). */
  readonly width: number;
  /** Core mass depth along world Z (metres). */
  readonly depth: number;
  /** Exterior eave height (metres) — the R1 interior-ceiling binding target. */
  readonly wallHeight: number;
  /** Facade the exterior door faces. */
  readonly doorSide: BuildingDoorFacade;
  /**
   * R5 attic truth-telling: exterior roof elements that promise enclosed
   * attic volume to the viewer (ridge dormer and/or gable loft vents).
   */
  readonly attic: { readonly dormer: boolean; readonly loftVents: boolean };
}

/**
 * Visible wall-core envelope + door facade + attic promises of the four
 * cottage-core template buildings. The greenhouse's glass envelope lives in
 * `GREENHOUSE_GLASS_ENVELOPE`; the Willow Step Cottage's custom mass lives in
 * `WILLOW_COTTAGE_CORE` (willowLaneDiorama.ts).
 */
export const STORYBOOK_BUILDING_CORES = {
  // WP-B1 (2026-12-05): the bakery core grows 6.4x5.2 -> 8.0x6.0 per the
  // owner-approved reference audit Table 8 ("cafe wing becomes a true room").
  // The east cafe wing mass is absorbed into this core as an articulated bay;
  // the west bakehouse bump-out and north scullery lean-to re-anchor to the
  // new faces. Plot: BOX_OBSTACLES['bakery'] -> 9.0 x 7.4 (north edge held at
  // z -7.4: Clara's home and the west-lane walk targets sit in the shared
  // bakery-nook gap, which therefore stays 3.2 m). Enclosure after the
  // matching interior trim: 65.28 / 48.0 = 1.36 (inside the R2 band).
  bakery: {
    width: 8.0,
    depth: 6.0,
    wallHeight: 2.75,
    doorSide: 'south',
    attic: { dormer: false, loftVents: true },
  },
  bookNook: {
    // WP-B2 (2026-12-05): the nook core grows 5.4x5.2 -> 6.4x5.6 per the
    // owner-approved reference audit Table 8 ("reading alcove becomes a true
    // interior zone" — the east bay reading projection gains real room behind
    // it). The mount shifts WEST 0.5 instead of east: Nora's porch anchors
    // (-10.8/-10.6, residents.ts) and the R3 door-approach band lock the east
    // lane, while the west lawn has room (WORLD_BOUNDS minX -25), so the east
    // face, door, porch dressing, and every lane position stay untouched.
    // Plot: BOX_OBSTACLES['book_nook'] -> 7.8 x 6.6 (south edge held at z -4.2:
    // the bakery-nook gap stays 3.2 m per the WP-B1 recorded deviation).
    // Enclosure after the matching interior trim: 58.08 / 35.84 = 1.62
    // (accepted shop-with-bay exception, bay counted, audit §10.3).
    width: 6.4,
    depth: 5.6,
    wallHeight: 2.58,
    doorSide: 'east',
    // dormer: the custom North Loft Ridge Dormer built inside
    // buildStorybookBookNook (tagged atticDormer) — the core craft flag stays
    // OFF so the recipe dormer is not doubled.
    attic: { dormer: true, loftVents: true },
  },
  copperwheel: {
    // WP-B3 (2026-12-05): the copperwheel core grows 6.2x5.4 -> 7.6x6.2 per the
    // owner-approved reference audit Table 8 (the roomiest site — full-enclosure
    // showcase). The mount shifts EAST 0.5: Arthur's porch/home anchors
    // (residents.ts 8.6/8.8, -7.5/-7.6) sit SOUTH-WEST of the old plot corner,
    // so the WEST and SOUTH edges hold and growth goes east (empty map area) and
    // north. Plot: BOX_OBSTACLES['workshop_arthur'] -> 8.5 x 7.2. The matching
    // interior trims to 9.4 x 7.0 = 65.8 m2 -> ratio 1.396, INSIDE the R2 band
    // (the audit's 9.6 x 7.0 sketch would exceed it at 1.43), so the copperwheel
    // R2 exception retires entirely.
    width: 7.6,
    depth: 6.2,
    wallHeight: 2.62,
    doorSide: 'south',
    // dormer: the custom North Horology Ridge Dormer built inside
    // buildStorybookArthurWorkshop (tagged atticDormer) — the core craft flag
    // stays OFF so the recipe dormer is not doubled.
    attic: { dormer: true, loftVents: true },
  },
  woodshop: {
    width: 5.6,
    depth: 5.2,
    wallHeight: 2.48,
    doorSide: 'west',
    attic: { dormer: true, loftVents: true },
  },
} as const satisfies Record<string, BuildingCoreDimensions>;

/**
 * Sunbeam Greenhouse visible glass envelope in builder-local coordinates
 * (the greenhouse has no cottage-core mass; the R2 enclosure metric counts
 * its glass fully). `doorFacade` is the scene-side door declaration consumed
 * by the dimensional contract.
 */
export const GREENHOUSE_GLASS_ENVELOPE = {
  // WP-B4 (2026-12-05): glass 6.09 x 5.56 -> 7.0 x 6.2 per audit Table 8 — the
  // depth grows NORTH (+0.64, south wall held) and the width re-centers on the
  // builder-local origin so the envelope stays within [-3.5, +3.5].
  westX: -3.5,
  eastX: 3.5,
  northZ: -3.48,
  southZ: 2.72,
  doorFacade: 'west',
} as const;

/**
 * BUILD 04 AM-3: re-parent a hanging sign assembly under a pivot group placed at
 * its bracket mount, so the registered swing rotates the board about the ironwork
 * (the bracket meshes stay outside the pivot — bolted to the wall). Children keep
 * their geometry; their positions become pivot-relative.
 */
const hangToSwingPivot = (
  parent: THREE.Group,
  pivot: THREE.Vector3,
  children: THREE.Mesh[],
  swing: { ampX: number; ampZ: number; speed: number; phase: number },
): THREE.Group => {
  const pivotGroup = new THREE.Group();
  pivotGroup.position.copy(pivot);
  for (const m of children) {
    m.position.sub(pivot);
    pivotGroup.add(m);
  }
  parent.add(pivotGroup);
  registerAmbientSwinger(pivotGroup, swing);
  return pivotGroup;
};

export interface BuildingBuildContext {
  palette: MaterialPalette;
  shadowTex: THREE.Texture;
  terracottaRoofTex: THREE.Texture;
  sageRoofTex: THREE.Texture;
  slateRoofTex: THREE.Texture;
  windowMaterials: THREE.MeshStandardMaterial[];
  lanternMaterials: THREE.MeshStandardMaterial[];
  flowerGroups: THREE.Group[];
}

// Module-level transformed-geometry factories shared by the building builders
// (audit §10.4 draw-call discipline: merged bar grids and multi-part props build
// their parts as baked primitives, then merge per material).
const boxAt = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotX) g.rotateX(rotX);
  if (rotY) g.rotateY(rotY);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
};
const cylAt = (
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotZ = 0,
  segments = 8,
): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(rt, rb, h, segments);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
};

interface StorybookCottageBaseOpts {
  width: number;
  depth: number;
  wallHeight: number;
  wallColor: string;
  trimColor: string;
  doorSide: 'north' | 'south' | 'east' | 'west';
  roofTex: THREE.Texture;
  roofCacheKey: string;
  roofHeight?: number;
  awning?: {
    colorA: string;
    colorB: string;
    postHeight?: number;
  };
  chimneyOffset?: [number, number];
  /**
   * Eave overhang in metres (default 0.46). Buildings on tight plots may reduce
   * it so the roof envelope stays inside their collision footprint.
   */
  eaveOverhang?: number;
  /**
   * Facades whose recipe recessed window should be skipped (a building whose
   * custom massing already glazes that facade — e.g. the bakery's east bay).
   */
  omitWindows?: BuildingDoorFacade[];
  /**
   * Building-architecture audit Phase B — shared-core craft back-port (Willow Step
   * patterns promoted into the template). Every toggle defaults OFF so existing
   * buildings (incl. Copperwheel, owned by another agent) keep their current look
   * until their own pass enables them.
   */
  craft?: {
    /** Horizontal timber sill beam at the wall base (Willow pattern). */
    sillBand?: boolean;
    /** Stepped stone corner quoin blocks (Willow pattern). */
    quoins?: boolean;
    /** Plaster gable-triangle infill under the roof + cream bargeboards on both slopes. */
    bargeboards?: boolean;
    /** Small louvred loft-vent window in each gable triangle (attic truth-telling). */
    loftVents?: boolean;
    /** Three-part tapered fieldstone chimney stack (Willow pattern). */
    taperedChimney?: boolean;
    /**
     * BUILD 02 (Doc 05 §2.2 second-roof-element rule): a small ridge dormer on
     * the north roof slope — the only slope the core never gives windows, so
     * the massing break never collides with glazing. Willow-dormer pattern,
     * scaled down; breaks the shared "gable prism" read.
     */
    dormer?: boolean;
  };
  /** Curated window-box flower palette (max 4 colors) for cottage botanical variety. */
  flowerColors?: readonly string[];
}

function addCuratedPlanterBlooms(
  parent: THREE.Group,
  ctx: BuildingBuildContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  customFlowerColors?: readonly string[],
): void {
  // Merged multi-leaf rosettes + 5-petal cupped blossoms + warm golden eyes
  // (1 leaf mesh + up to 4 petal color meshes + 1 center mesh = 6 meshes <= build02 limit).
  const blooms = new THREE.Group();
  blooms.position.set(x, y, z);
  blooms.rotation.y = rotY;
  const leafMat = ctx.palette.standard(STORYBOOK_PALETTE.foliageMid, 0.85, 0.0);
  const centerMat = ctx.palette.standard(STORYBOOK_PALETTE.petalMarigold, 0.54, 0.03);
  const flowerColors =
    customFlowerColors && customFlowerColors.length > 0
      ? customFlowerColors.slice(0, 4)
      : [
          STORYBOOK_PALETTE.petalRose,
          STORYBOOK_PALETTE.petalMarigold,
          STORYBOOK_PALETTE.petalLavender,
          STORYBOOK_PALETTE.petalCream,
        ];
  const leafGeos: THREE.BufferGeometry[] = [];
  const centerGeos: THREE.BufferGeometry[] = [];
  const petalGeos = new Map<string, THREE.BufferGeometry[]>();
  for (let i = -2; i <= 2; i++) {
    const tx = i * 0.21;
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2 + i * 0.9;
      const leaf = new THREE.ConeGeometry(0.056, 0.17, 5);
      leaf.scale(1.1, 1.0, 0.3);
      leaf.rotateX(0.95);
      leaf.rotateY(la);
      leaf.translate(tx + Math.sin(la) * 0.065, 0.045, Math.cos(la) * 0.06);
      leafGeos.push(leaf);
    }
    if (i % 2 === 0) {
      const trail = new THREE.ConeGeometry(0.05, 0.16, 4);
      trail.scale(1.05, 1.0, 0.26);
      trail.rotateX(1.92);
      trail.translate(tx, -0.04, 0.13);
      leafGeos.push(trail);
    }
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + i * 1.3;
      const bx = tx + Math.cos(a) * 0.072;
      const by = 0.165 + (b % 2) * 0.055;
      const bz = 0.045 + Math.sin(a) * 0.055;
      const colorHex = flowerColors[(i + b + 2) % flowerColors.length];
      let arr = petalGeos.get(colorHex);
      if (!arr) {
        arr = [];
        petalGeos.set(colorHex, arr);
      }
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + b * 0.4;
        const petal = new THREE.SphereGeometry(0.036, 5, 4);
        petal.scale(1.0, 0.42, 1.32);
        petal.rotateX(-0.34);
        petal.rotateY(pa);
        petal.translate(bx + Math.sin(pa) * 0.033, by, bz + Math.cos(pa) * 0.033);
        arr.push(petal);
      }
      const eye = new THREE.SphereGeometry(0.024, 5, 4);
      eye.scale(1, 0.72, 1);
      eye.translate(bx, by + 0.012, bz);
      centerGeos.push(eye);
    }
  }
  const leaves = new THREE.Mesh(mergeGeometries(leafGeos)!, leafMat);
  leaves.castShadow = true;
  blooms.add(leaves);
  for (const [colorHex, geos] of petalGeos) {
    const petals = new THREE.Mesh(
      mergeGeometries(geos)!,
      ctx.palette.standard(colorHex, 0.6, 0.02),
    );
    blooms.add(petals);
    for (const g of geos) g.dispose();
  }
  const centers = new THREE.Mesh(mergeGeometries(centerGeos)!, centerMat);
  blooms.add(centers);
  for (const g of leafGeos) if (g.dispose) g.dispose();
  for (const g of centerGeos) g.dispose();
  ctx.flowerGroups.push(blooms);
  parent.add(blooms);
}

function addRecessedWindowWithPlanter(
  group: THREE.Group,
  ctx: BuildingBuildContext,
  trimMat: THREE.MeshStandardMaterial,
  shutterMat: THREE.MeshStandardMaterial,
  potMat: THREE.MeshStandardMaterial,
  winMat: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  rotY: number,
  hasPlanter = true,
  customFlowerColors?: readonly string[],
): THREE.Group {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.12, 0.14), trimMat);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.86, 0.16), winMat);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.18), trimMat);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.18), trimMat);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.34), trimMat);
  sill.position.set(0, -0.57, 0.12);
  wg.add(frame, pane, mullionV, mullionH, sill);

  for (const sx of [-0.72, 0.72]) {
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.04, 0.08), shutterMat);
    shutter.position.set(sx, 0, 0.04);
    shutter.castShadow = true;
    wg.add(shutter);
  }

  if (hasPlanter) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.34), potMat);
    box.position.set(0, -0.72, 0.23);
    wg.add(box);
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.04, 0.26),
      ctx.palette.standard('#4D3A2A', 0.94, 0.0),
    );
    soil.position.set(0, -0.595, 0.23);
    wg.add(soil);

    addCuratedPlanterBlooms(wg, ctx, 0, -0.58, 0.28, 0, customFlowerColors);
  }

  group.add(wg);
  return wg;
}

function buildStorybookCottageCore(
  opts: StorybookCottageBaseOpts,
  ctx: BuildingBuildContext,
): { group: THREE.Group; doorGroup: THREE.Group; lanternMat: THREE.MeshStandardMaterial } {
  const { palette, shadowTex, windowMaterials, lanternMaterials } = ctx;
  const group = new THREE.Group();
  const { width, depth, wallHeight } = opts;
  const halfW = width / 2;
  const halfD = depth / 2;
  const roofH = opts.roofHeight ?? 2.1;

  addStaticContactShadow(group, shadowTex, width + 2.4, depth + 2.4, 0.46, 0.018);

  // Evident-craft material families (Doc 06 §2.1): plaster walls carry tooth,
  // timber carries grain, stone carries course mortar — each tier distinct at
  // gameplay distance; metals answer the environment map per family.
  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02, {
    mapSet: 'stone',
    envMapIntensity: 0.35,
    groundGradient: 0.6,
  });
  const darkStoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.92, 0.02, {
    mapSet: 'stone',
    envMapIntensity: 0.35,
    groundGradient: 0.6,
  });
  const wallMat = palette.standard(opts.wallColor, 0.85, 0.01, {
    mapSet: 'plaster',
    groundGradient: 2.7,
  });
  const trimMat = palette.standard(opts.trimColor, 0.74, 0.04, {
    mapSet: 'timber-dark',
    groundGradient: 2.7,
  });
  const creamTrimMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02, {
    mapSet: 'timber-light',
  });
  const shutterMat = palette.standard(STORYBOOK_PALETTE.sageShutter, 0.74, 0.03, {
    mapSet: 'timber-dark',
  });
  const potMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.44, 0.04, {
    envMapIntensity: 0.85,
  });
  const doorMat = palette.standard(STORYBOOK_PALETTE.doorCedar, 0.7, 0.05, {
    mapSet: 'timber-dark',
    groundGradient: 1.6,
  });
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.24, 0.86, {
    envMapIntensity: 1.2,
  });
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72, {
    envMapIntensity: 0.5,
  });

  const roofMat = palette.get(opts.roofCacheKey, {
    color: '#FFFFFF',
    roughness: 0.76,
    metalness: 0.03,
  });
  if (!roofMat.map) {
    roofMat.map = opts.roofTex;
    roofMat.needsUpdate = true;
  }

  const winMat = new THREE.MeshStandardMaterial({
    color: '#E6BE7C',
    emissive: new THREE.Color('#FF9F38'),
    emissiveIntensity: 0.24,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.9, // glass family (Doc 06 §2.2)
  });
  windowMaterials.push(winMat);

  /**
   * WP-B1 R4 facade-window echo: machine-readable exterior glazing descriptor
   * ({facade, coord, runLength}) stamped onto each recessed window group so
   * dimensionalContract.test.ts can pair exterior glazing with interior window
   * shafts by shared wall-line coordinates. Pure data — no visual effect.
   */
  const echoFacadeWindow = (
    target: THREE.Object3D,
    facade: BuildingDoorFacade,
    coord: number,
    runLength: number,
  ) => {
    target.userData.facadeWindow = { facade, coord, runLength };
  };

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#FFE9AF',
    emissive: new THREE.Color('#FFAB3B'),
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
    envMapIntensity: 0.9, // lantern-glass family
  });
  lanternMaterials.push(lanternMat);

  // 1. Layered Stone Foundation Plinth + Stone Curb Trim
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.48, 0.46, depth + 0.48),
    stoneMat,
  );
  plinth.position.y = 0.23;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  const plinthCap = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.56, 0.1, depth + 0.56),
    darkStoneMat,
  );
  plinthCap.position.y = 0.48;
  group.add(plinth, plinthCap);

  // 2. Main Lime Plaster Walls + optional timber sill band & corner quoins (Phase B)
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, depth), wallMat);
  body.position.y = 0.5 + wallHeight / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  // WP-A dimensional contract: machine-readable core envelope echo so the
  // contract test can verify the declared constants against the built
  // geometry (dimensionalContract.test.ts). Pure data — no visual effect.
  body.userData.exteriorWallCore = {
    width,
    depth,
    wallHeight,
    doorSide: opts.doorSide,
    attic: { dormer: opts.craft?.dormer === true, loftVents: opts.craft?.loftVents === true },
  };
  group.add(body);

  if (opts.craft?.sillBand) {
    const sillBand = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.14, 0.14, depth + 0.14),
      trimMat,
    );
    sillBand.position.y = 0.57;
    group.add(sillBand);
  }
  if (opts.craft?.quoins) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const quoinA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.34), stoneMat);
        quoinA.position.set(sx * halfW, 0.72, sz * halfD);
        const quoinB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.3), darkStoneMat);
        quoinB.position.set(sx * halfW, 1.08, sz * halfD);
        group.add(quoinA, quoinB);
      }
    }
  }

  // 3. Corner Timber Posts + Top Eave Beams
  const postGeo = new THREE.BoxGeometry(0.26, wallHeight + 0.12, 0.26);
  for (const [cx, cz] of [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ]) {
    const post = new THREE.Mesh(postGeo, trimMat);
    post.position.set(cx, 0.5 + wallHeight / 2, cz);
    post.castShadow = true;
    group.add(post);
  }

  // 4. Beveled Shingle Gable Roof + Ridge Cap + Cream Bargeboards
  // WP-B1: the eave overhang is per-building (default 0.46) so a wide core can
  // keep its whole roof envelope inside its BOX_OBSTACLES plot (sceneCollisionContracts).
  const overhang = opts.eaveOverhang ?? 0.46;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(halfW + overhang), 0);
  roofShape.lineTo(halfW + overhang, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: depth + overhang * 2,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(depth + overhang * 2) / 2);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 0.48 + wallHeight;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.22, depth + overhang * 2 + 0.2),
    trimMat,
  );
  ridge.position.y = 0.52 + wallHeight + roofH + 0.06;
  group.add(ridge);

  // Phase B: plaster gable infill + cream bargeboards + louvred loft vents.
  // The infill closes the open gable triangles (Willow pattern), the bargeboards
  // articulate the rakes, and the vents make the attic read as vented storage —
  // exterior truth-telling for the 1.6-2.1 m of gable volume the interiors do
  // not render as rooms (audit §7.3).
  if (opts.craft?.bargeboards || opts.craft?.loftVents) {
    const roofBaseY = 0.48 + wallHeight;
    // The infill closes the open gable triangles — required backing for the vents
    const infillShape = new THREE.Shape();
    infillShape.moveTo(-halfW, 0);
    infillShape.lineTo(halfW, 0);
    infillShape.lineTo(0, roofH - 0.14);
    infillShape.closePath();
    const infillGeo = new THREE.ExtrudeGeometry(infillShape, {
      depth: depth - 0.02,
      bevelEnabled: false,
    });
    infillGeo.translate(0, 0, -(depth - 0.02) / 2);
    const gableInfill = new THREE.Mesh(infillGeo, wallMat);
    gableInfill.position.y = roofBaseY + 0.02;
    group.add(gableInfill);

    if (opts.craft?.bargeboards) {
      const slopeLen = Math.hypot(halfW + overhang, roofH) + 0.16;
      const slopeAngle = Math.atan2(roofH, halfW + overhang);
      for (const sz of [-1, 1]) {
        for (const sx of [-1, 1]) {
          const barge = new THREE.Mesh(
            new THREE.BoxGeometry(slopeLen, 0.16, 0.12),
            creamTrimMat,
          );
          barge.position.set(
            sx * (halfW + overhang) * 0.5,
            roofBaseY + roofH * 0.5 + 0.08,
            sz * (halfD + overhang + 0.06),
          );
          barge.rotation.z = -sx * slopeAngle;
          barge.castShadow = true;
          group.add(barge);
        }
      }
    }
    if (opts.craft?.loftVents) {
      const ventY = 0.48 + wallHeight + roofH * 0.34;
      for (const sz of [-1, 1]) {
        const ventFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.66, 0.1),
          creamTrimMat,
        );
        ventFrame.position.set(0, ventY, sz * (halfD + 0.01));
        const ventDark = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.5, 0.12),
          darkStoneMat,
        );
        ventDark.position.set(0, ventY, sz * (halfD + 0.02));
        group.add(ventFrame, ventDark);
        for (let s = -1; s <= 1; s++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.13), trimMat);
          slat.position.set(0, ventY + s * 0.13, sz * (halfD + 0.03));
          slat.rotation.x = s * 0.5;
          group.add(slat);
        }
      }
    }
  }

  // BUILD 02 (Doc 05 §2.2): ridge dormer on the north slope — the second-roof-
  // element massing break. Willow-dormer recipe scaled down: beveled mini gable
  // roof + cedar-framed vent face, deterministic x offset so it never reads as
  // stamp-centered. The north slope never carries core windows, so the dormer
  // can never collide with glazing.
  if (opts.craft?.dormer) {
    const roofBaseY = 0.48 + wallHeight;
    const dormerW = 1.04;
    const dormerH = 0.72;
    const dormerD = 0.86;
    const dormerX = width * 0.14;
    const slopeRise = (roofH / (halfW + overhang)) * (halfD * 0.36);
    const dormerBaseY = roofBaseY + slopeRise * 0.62;
    const dormerZ = -(halfD - dormerD * 0.06);
    const dormerBody = new THREE.Mesh(
      new THREE.BoxGeometry(dormerW, dormerH, dormerD),
      wallMat,
    );
    dormerBody.position.set(dormerX, dormerBaseY + dormerH / 2 - 0.12, dormerZ);
    dormerBody.castShadow = true;
    group.add(dormerBody);
    // Mini beveled gable roof over the dormer
    const dRoofShape = new THREE.Shape();
    dRoofShape.moveTo(-dormerW / 2 - 0.14, 0);
    dRoofShape.lineTo(dormerW / 2 + 0.14, 0);
    dRoofShape.lineTo(0, 0.42);
    dRoofShape.closePath();
    const dRoofGeo = new THREE.ExtrudeGeometry(dRoofShape, {
      depth: dormerD + 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    dRoofGeo.translate(0, 0, -(dormerD + 0.22) / 2);
    const dRoof = new THREE.Mesh(dRoofGeo, roofMat);
    dRoof.position.set(dormerX, dormerBaseY + dormerH - 0.12, dormerZ);
    dRoof.castShadow = true;
    group.add(dRoof);
    // Louvred dormer face (attic truth-telling, matching the loft vents)
    const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.08), creamTrimMat);
    dFrame.position.set(dormerX, dormerBaseY + dormerH * 0.42, dormerZ - dormerD / 2 - 0.02);
    const dDark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.09), darkStoneMat);
    dDark.position.set(dormerX, dormerBaseY + dormerH * 0.42, dormerZ - dormerD / 2 - 0.03);
    group.add(dFrame, dDark);
  }

  // 5. Chimney Stack + Terracotta Pot (default box stack, or the Phase B
  //    three-part tapered fieldstone stack)
  const [chX, chZ] = opts.chimneyOffset ?? [-halfW * 0.52, -halfD * 0.36];
  if (opts.craft?.taperedChimney) {
    const stackBase = 0.5 + wallHeight;
    const stackA = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.72), darkStoneMat);
    stackA.position.set(chX, stackBase + 0.45, chZ);
    stackA.castShadow = true;
    const stackB = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.6), darkStoneMat);
    stackB.position.set(chX, stackBase + 1.35, chZ);
    stackB.castShadow = true;
    const stackC = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), stoneMat);
    stackC.position.set(chX, stackBase + 2.0, chZ);
    stackC.castShadow = true;
    const stackRim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.62), stoneMat);
    stackRim.position.set(chX, stackBase + 2.36, chZ);
    const stackPot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 8), potMat);
    stackPot.position.set(chX, stackBase + 2.56, chZ);
    group.add(stackA, stackB, stackC, stackRim, stackPot);
  } else {
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.0, 0.82), darkStoneMat);
    chimney.position.set(chX, 0.5 + wallHeight + 0.95, chZ);
    chimney.castShadow = true;
    const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.96), stoneMat);
    chimneyRim.position.set(chX, 0.5 + wallHeight + 1.98, chZ);
    const chimneyPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.34, 8), potMat);
    chimneyPot.position.set(chX, 0.5 + wallHeight + 2.2, chZ);
    group.add(chimney, chimneyRim, chimneyPot);
  }

  // 6. Recessed Porch Door + Steps + Hanging Lantern + Optional Supported Awning
  const doorGroup = new THREE.Group();
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.12, 0.18), trimMat);
  doorFrame.position.y = 1.06;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.08, DOOR_LEAF_HEIGHT_M, 0.22), doorMat);
  doorLeaf.position.y = 0.98;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), brassMat);
  knob.position.set(0.32, 0.96, 0.14);
  const doorWindow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.24), winMat);
  doorWindow.position.set(0, 1.38, 0.02);
  doorGroup.add(doorFrame, doorLeaf, knob, doorWindow);

  // Stone Porch Stoop & Lower Step
  const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.28, 0.95), stoneMat);
  stoop.position.set(0, 0.14, 0.48);
  stoop.receiveShadow = true;
  const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.44), darkStoneMat);
  lowerStep.position.set(0, 0.07, 1.08);
  lowerStep.receiveShadow = true;
  doorGroup.add(stoop, lowerStep);

  // Hanging brass/iron lantern beside door frame
  const lanternBracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), ironMat);
  lanternBracket.position.set(0.82, 2.02, 0.2);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
  lanternCap.position.set(0.82, 1.88, 0.34);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 6), lanternMat);
  lanternGlass.position.set(0.82, 1.72, 0.34);
  doorGroup.add(lanternBracket, lanternCap, lanternGlass);

  // Supported striped fabric awning (with chamfered cedar posts reaching ground plinth!)
  if (opts.awning) {
    const awningW = Math.min(width * 0.74, 4.4);
    const stripeCount = 5;
    const sw = awningW / stripeCount;
    const matA = palette.standard(opts.awning.colorA, 0.78, 0.02);
    const matB = palette.standard(opts.awning.colorB, 0.8, 0.02);

    const awningPivot = new THREE.Group();
    awningPivot.position.set(0, 2.38, 0.62);
    awningPivot.rotation.x = 0.28;
    for (let i = 0; i < stripeCount; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.11, 1.26), i % 2 === 0 ? matA : matB);
      stripe.position.x = -awningW / 2 + sw * (i + 0.5);
      stripe.castShadow = true;
      awningPivot.add(stripe);
    }
    const frontValance = new THREE.Mesh(new THREE.BoxGeometry(awningW, 0.18, 0.06), matA);
    frontValance.position.set(0, -0.06, 0.62);
    awningPivot.add(frontValance);
    doorGroup.add(awningPivot);

    // Timber posts supporting front corners of awning (reaching down cleanly to y = -0.35 -> y = 0!)
    const postH = opts.awning.postHeight ?? 2.52;
    for (const px of [-awningW / 2 + 0.14, awningW / 2 - 0.14]) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, postH, 8), trimMat);
      support.position.set(px, postH / 2 - 0.32, 1.14);
      support.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), darkStoneMat);
      shoe.position.set(px, -0.24, 1.14);
      doorGroup.add(support, shoe);
    }
  }

  // Orient door side cleanly
  if (opts.doorSide === 'south') {
    doorGroup.position.set(0, 0.34, halfD + 0.04);
  } else if (opts.doorSide === 'north') {
    doorGroup.position.set(0, 0.34, -(halfD + 0.04));
    doorGroup.rotation.y = Math.PI;
  } else if (opts.doorSide === 'east') {
    doorGroup.position.set(halfW + 0.04, 0.34, 0);
    doorGroup.rotation.y = Math.PI / 2;
  } else {
    doorGroup.position.set(-(halfW + 0.04), 0.34, 0);
    doorGroup.rotation.y = -Math.PI / 2;
  }
  group.add(doorGroup);

  // Shuttered windows on non-door sides (each tagged with an R4 facade-window echo)
  const omit = opts.omitWindows ?? [];
  if (opts.doorSide !== 'south' && !omit.includes('north')) {
    const northWin = addRecessedWindowWithPlanter(group, ctx, creamTrimMat, shutterMat, potMat, winMat, 0, 1.95, halfD + 0.05, 0, true, opts.flowerColors);
    echoFacadeWindow(northWin, 'north', 0, width);
  }
  if (opts.doorSide !== 'east' && !omit.includes('east')) {
    const eastWin = addRecessedWindowWithPlanter(group, ctx, creamTrimMat, shutterMat, potMat, winMat, halfW + 0.05, 1.95, 0, Math.PI / 2, true, opts.flowerColors);
    echoFacadeWindow(eastWin, 'east', 0, depth);
  }
  if (opts.doorSide !== 'west' && !omit.includes('west')) {
    const westWin = addRecessedWindowWithPlanter(group, ctx, creamTrimMat, shutterMat, potMat, winMat, -(halfW + 0.05), 1.95, 0, -Math.PI / 2, true, opts.flowerColors);
    echoFacadeWindow(westWin, 'west', 0, depth);
  }

  // R4: the door-leaf window is the south-facade glazing the interior door
  // window pairs with (same centered wall-line coordinate).
  echoFacadeWindow(doorWindow, opts.doorSide, 0, opts.doorSide === 'east' || opts.doorSide === 'west' ? depth : width);

  return { group, doorGroup, lanternMat };
}

/**
 * 1. Hearth & Crumb Bakery at (-12.4, 0, -11.0) (BOX_OBSTACLES minX:-17.1, maxX:-8.1, minZ:-14.8, maxZ:-7.4).
 * Striped awning on timber posts, stone hearth oven bump-out, east café bay with bow window,
 * display shelf with sourdough loaves, & menu sign. WP-B1: core 8.0 x 6.0 — the former
 * freestanding café wing is absorbed as the articulated east bay ("a true room").
 */
export function buildStorybookBakery(ctx: BuildingBuildContext): THREE.Group {
  const { palette, shadowTex } = ctx;
  const { group } = buildStorybookCottageCore(
    {
      width: STORYBOOK_BUILDING_CORES.bakery.width,
      depth: STORYBOOK_BUILDING_CORES.bakery.depth,
      wallHeight: STORYBOOK_BUILDING_CORES.bakery.wallHeight,
      wallColor: '#F5DFC2',
      trimColor: STORYBOOK_PALETTE.cedarDark,
      doorSide: STORYBOOK_BUILDING_CORES.bakery.doorSide,
      roofTex: ctx.terracottaRoofTex,
      roofCacheKey: 'bakery_terracotta_roof',
      awning: { colorA: '#CD6649', colorB: '#FAF2E3' },
      chimneyOffset: [-2.1, -0.9],
      // WP-B1: 8.0-wide core — 0.2 eave (with the 0.1 roof bevel the envelope
      // reaches halfW + 0.3 -> world east edge -8.0) keeps roof + bargeboards
      // inside the plot's east edge; the recipe east window is omitted because
      // the café bay glazes the east facade
      eaveOverhang: 0.2,
      omitWindows: ['east'],
      // Phase B core back-port: the bakery is the neighborhood's food hearth —
      // full Willow-pattern craft set + a tapered chimney worth photographing
      craft: {
        sillBand: true,
        quoins: true,
        bargeboards: true,
        loftVents: STORYBOOK_BUILDING_CORES.bakery.attic.loftVents,
        taperedChimney: true,
      },
      flowerColors: ['#E8B84B', '#F2E7CA', '#DF7E7A'],
    },
    ctx,
  );
  group.position.set(-12.4, 0, -11.0);

  const brickMat = palette.standard('#A85842', 0.86, 0.02);
  const stoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02);
  const loafMat = palette.standard('#D7944A', 0.82, 0.0);
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.74, 0.04);

  // Exterior stone & brick bake-oven dome on west gable side (WP-B1: follows the
  // west wall from local x -3.2 to -4.0; same protrusion/embed read as built;
  // x tuned so the bulging dome stays inside the plot's west edge)
  const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.35, 1.75), stoneMat);
  ovenBase.position.set(-4.06, 0.68, -0.9);
  ovenBase.castShadow = true;
  const ovenDome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), brickMat);
  ovenDome.position.set(-4.06, 1.32, -0.9);
  ovenDome.castShadow = true;
  const ovenPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1.9, 8), brickMat);
  ovenPipe.position.set(-4.06, 2.75, -0.9);
  ovenPipe.castShadow = true;
  group.add(ovenBase, ovenDome, ovenPipe);

  // East Café Parlor Bay (WP-B1: the former freestanding wing is ABSORBED into the
  // 8.0-wide core — "the café wing becomes a true room". The bay keeps the wing's
  // public face: multi-pane bow window, timber flower box, blooms, and the
  // cross-gable terracotta roof articulation, now protruding only 0.15 from the
  // core's east wall so the indoor East Sunlit Café Zone sits inside real walls.)
  const cafeWallMat = palette.standard('#F5DFC2', 0.85, 0.01);
  const cafeTrimMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.74, 0.04);
  const cafeCreamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02);
  const cafeGlassMat = new THREE.MeshStandardMaterial({
    color: '#E6BE7C',
    emissive: new THREE.Color('#FF9F38'),
    emissiveIntensity: 0.24,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  ctx.windowMaterials.push(cafeGlassMat);
  const cafeRoofMat = palette.get('bakery_wing_roof', { color: '#FFFFFF', roughness: 0.76, metalness: 0.03 });
  if (!cafeRoofMat.map) {
    cafeRoofMat.map = ctx.terracottaRoofTex;
    cafeRoofMat.needsUpdate = true;
  }

  const cafeWing = new THREE.Group();
  cafeWing.position.set(3.9, 0, 0.15);
  addStaticContactShadow(cafeWing, shadowTex, 1.4, 3.5, 0.42, 0.018);
  const cafePlinth = new THREE.Mesh(boxAt(0.5, 0.46, 3.24, 0, 0.23, 0), stoneMat);
  cafePlinth.castShadow = true;
  cafePlinth.receiveShadow = true;
  const cafeBody = new THREE.Mesh(boxAt(0.34, 2.24, 3.08, 0.03, 1.58, 0), cafeWallMat);
  cafeBody.castShadow = true;
  cafeBody.receiveShadow = true;
  const cafeSillBand = new THREE.Mesh(boxAt(0.42, 0.12, 3.16, 0.03, 0.56, 0), cafeTrimMat);
  cafeWing.add(cafePlinth, cafeBody, cafeSillBand);

  // Multi-pane café bow window on the bay's east face + timber flower box.
  // R4: tagged with the facade-window echo — its wall-line coordinate (z 1.45)
  // must equal the interior east bay shaft's coordinate.
  const cafeWinFrame = new THREE.Mesh(boxAt(0.14, 1.24, 2.1, 0.17, 1.66, 0), cafeCreamMat);
  const cafeWinGlass = new THREE.Mesh(boxAt(0.1, 1.06, 1.9, 0.2, 1.66, 0), cafeGlassMat);
  cafeWinGlass.userData.facadeWindow = { facade: 'east', coord: 1.45, runLength: STORYBOOK_BUILDING_CORES.bakery.depth };
  const cafeWinBox = new THREE.Mesh(boxAt(0.24, 0.22, 2.18, 0.21, 1.02, 0), cafeTrimMat);
  cafeWinBox.castShadow = true;
  cafeWing.add(cafeWinFrame, cafeWinGlass, cafeWinBox);
  for (const mz of [-0.62, 0, 0.62]) {
    cafeWing.add(new THREE.Mesh(boxAt(0.12, 1.12, 0.06, 0.2, 1.66, mz), cafeCreamMat));
  }
  const cafeBlooms = ['#E8B84B', '#DF7E7A', '#F2E7CA'];
  // WP-B1: the bay's timber flower box carries the district's curated window-box
  // botanical program (the recipe east window's planter moved here with the wing
  // absorption — the bay IS the bakery's east window now).
  addCuratedPlanterBlooms(cafeWing, ctx, 0.21, 1.16, 0, Math.PI / 2, cafeBlooms);
  for (let fi = 0; fi < 5; fi++) {
    const fz = -0.82 + fi * 0.41;
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 7, 6),
      palette.standard(cafeBlooms[fi % cafeBlooms.length], 0.78, 0.0),
    );
    bloom.position.set(0.25, 1.18, fz);
    cafeWing.add(bloom);
  }
  // Cross-gable terracotta roof articulation kept from the wing read
  // (WP-B1: extrusion depth tightened so the cross-gable stays inside the plot's
  // east edge — sceneCollisionContracts requires structure within plot + 0.05)
  const cafeRoofShape = new THREE.Shape();
  cafeRoofShape.moveTo(-1.66, 0);
  cafeRoofShape.lineTo(1.66, 0);
  cafeRoofShape.lineTo(0, 0.92);
  cafeRoofShape.closePath();
  const cafeRoofGeo = new THREE.ExtrudeGeometry(cafeRoofShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  cafeRoofGeo.translate(0, 0, -0.36);
  cafeRoofGeo.rotateY(Math.PI / 2);
  const cafeRoof = new THREE.Mesh(cafeRoofGeo, cafeRoofMat);
  cafeRoof.position.set(0.02, 2.66, 0);
  cafeRoof.castShadow = true;
  cafeRoof.receiveShadow = true;
  cafeWing.add(cafeRoof);
  cafeWing.add(new THREE.Mesh(boxAt(0.44, 0.14, 0.16, 0.02, 3.58, 0), cafeTrimMat));
  group.add(cafeWing);

  // North Rear Scullery / Flour-Loft Lean-To (WP-B1: follows the north wall from
  // local z -2.6 to -3.0; tilted roof reaches local z -3.78 = world -14.78, inside
  // the grown plot's minZ -14.8)
  const northWing = new THREE.Group();
  northWing.position.set(-0.25, 0, -3.25);
  const nPlinth = new THREE.Mesh(boxAt(4.2, 0.46, 0.92, 0, 0.23, 0), stoneMat);
  nPlinth.castShadow = true;
  nPlinth.receiveShadow = true;
  const nBody = new THREE.Mesh(boxAt(4.06, 1.78, 0.84, 0, 1.35, 0), cafeWallMat);
  nBody.castShadow = true;
  nBody.receiveShadow = true;
  const nRoof = new THREE.Mesh(boxAt(4.32, 0.16, 1.06, 0, 2.42, 0.02, -0.34, 0, 0), cafeRoofMat);
  nRoof.castShadow = true;
  const nWinA = new THREE.Mesh(boxAt(0.86, 0.64, 0.1, -1.05, 1.55, -0.42), cafeGlassMat);
  const nWinB = new THREE.Mesh(boxAt(0.86, 0.64, 0.1, 1.05, 1.55, -0.42), cafeGlassMat);
  northWing.add(nPlinth, nBody, nRoof, nWinA, nWinB);
  group.add(northWing);

  // Phase C — bakehouse bump-out wing (west bakehouse zone)
  // The wing extends the oven base southward along the west wall with its own small
  // terracotta gable; a service door reads on the wing's south face. WP-B1: the wing
  // follows the west wall from local x -3.2 to -4.0 (world x >= -17.11: wing roof
  // reaches local x -4.71) and now also carries the west kitchen window (z 1.1) that pairs
  // with the interior west shaft — the indoor window looks through the wing, not
  // into blank wall. No obstacle or interaction change.
  const wingWallMat = palette.standard('#EFDCC0', 0.85, 0.01);
  const wingRoofMat = palette.get('bakery_wing_roof', { color: '#FFFFFF', roughness: 0.76, metalness: 0.03 });
  if (!wingRoofMat.map) {
    wingRoofMat.map = ctx.terracottaRoofTex;
    wingRoofMat.needsUpdate = true;
  }
  const wingWalls: THREE.BufferGeometry[] = [
    boxAt(0.9, 2.0, 1.9, 0, 1.24, 0), // main wing mass hugging the west wall
  ];
  const wingMesh = new THREE.Mesh(mergeGeometries(wingWalls, false)!, wingWallMat);
  wingMesh.castShadow = true;
  wingMesh.receiveShadow = true;
  const wing = new THREE.Group();
  wing.position.set(-4.05, 0, 1.0);
  wing.add(wingMesh);
  // Wing roof: mini gable, ridge along Z (matching the main roof's ridge direction)
  const wingRoofShape = new THREE.Shape();
  wingRoofShape.moveTo(-0.58, 0);
  wingRoofShape.lineTo(0.58, 0);
  wingRoofShape.lineTo(0, 0.72);
  wingRoofShape.closePath();
  // BUILD 02 bevel sweep (Doc 05 §2.2 P3): the bakehouse wing roof gains its
  // softened edge — visible trim/roof extrusions carry the bevel program.
  const wingRoofGeo = new THREE.ExtrudeGeometry(wingRoofShape, {
    depth: 2.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  wingRoofGeo.translate(0, 0, -1.05);
  const wingRoof = new THREE.Mesh(wingRoofGeo, wingRoofMat);
  wingRoof.position.y = 2.24;
  wingRoof.castShadow = true;
  wingRoof.receiveShadow = true;
  wing.add(wingRoof);
  const wingRidge = new THREE.Mesh(boxAt(0.16, 0.14, 2.1, 0, 2.98, 0, 0, 0, 0), cedarMat);
  wing.add(wingRidge);
  // Service door on the wing's south face + a small vent slit
  const wingDoor = new THREE.Mesh(boxAt(0.52, 1.42, 0.08, 0, 0.73, 0.97, 0, 0, 0), palette.standard(STORYBOOK_PALETTE.doorCedar, 0.68, 0.05));
  wingDoor.castShadow = true;
  const wingVent = new THREE.Mesh(boxAt(0.3, 0.18, 0.1, 0, 1.7, 0.97, 0, 0, 0), stoneMat);
  wing.add(wingDoor, wingVent);
  // Timber lintel band tying the wing back into the main west wall
  wing.add(new THREE.Mesh(boxAt(0.98, 0.12, 1.86, 0, 2.1, 0, 0, 0, 0), cedarMat));
  // WP-B1 R4: west kitchen window on the wing's west face (z 1.1) — pairs with the
  // interior west shaft at the same wall-line coordinate.
  const wingWinFrame = new THREE.Mesh(boxAt(0.12, 1.2, 0.98, -0.44, 1.72, 0.1), cafeCreamMat);
  const wingWinGlass = new THREE.Mesh(boxAt(0.06, 1.02, 0.82, -0.47, 1.72, 0.1), cafeGlassMat);
  wingWinGlass.userData.facadeWindow = { facade: 'west', coord: 1.1, runLength: STORYBOOK_BUILDING_CORES.bakery.depth };
  const wingWinSill = new THREE.Mesh(boxAt(0.2, 0.08, 1.1, -0.42, 1.06, 0.1), stoneMat);
  wing.add(wingWinFrame, wingWinGlass, wingWinSill);
  group.add(wing);
  addStaticContactShadow(wing, shadowTex, 1.6, 2.4, 0.42, 0.018);
  // Flour sacks + delivery crate parked between the oven base and the wing door
  const bakeYard = new THREE.Group();
  bakeYard.position.set(-4.15, 0, -2.45);
  addStaticContactShadow(bakeYard, shadowTex, 1.5, 1.0, 0.4, 0.018);
  const flourSackMat = palette.standard('#F3EBDC', 0.92, 0.0);
  const sackA = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), flourSackMat);
  sackA.position.set(-0.25, 0.2, 0.05);
  sackA.scale.set(0.85, 1.05, 0.8);
  sackA.castShadow = true;
  const sackB = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), flourSackMat);
  sackB.position.set(0.12, 0.18, 0.28);
  sackB.scale.set(0.8, 0.95, 0.8);
  sackB.rotation.y = 0.5;
  sackB.castShadow = true;
  bakeYard.add(sackA, sackB);
  const deliveryCrate = new THREE.Mesh(boxAt(0.56, 0.4, 0.44, 0.42, 0.2, -0.18, 0, -0.24, 0), cedarMat);
  deliveryCrate.castShadow = true;
  bakeYard.add(deliveryCrate);
  const crateSlats = new THREE.Mesh(
    mergeGeometries([boxAt(0.58, 0.05, 0.46, 0.42, 0.3, -0.18, 0, -0.24, 0), boxAt(0.58, 0.05, 0.46, 0.42, 0.12, -0.18, 0, -0.24, 0)], false)!,
    palette.standard(STORYBOOK_PALETTE.cedarDark, 0.78, 0.04),
  );
  bakeYard.add(crateSlats);
  group.add(bakeYard);

  // Window display ledge with carved corbel supports (replaces the old floating shelf)
  // WP-B1: follows the south wall from local z 2.6 to 3.0.
  const displayShelf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.42), cedarMat);
  displayShelf.position.set(-2.05, 1.38, 3.16);
  group.add(displayShelf);
  const corbels: THREE.BufferGeometry[] = [];
  for (const cx of [-2.55, -1.55]) {
    corbels.push(boxAt(0.12, 0.3, 0.34, cx, 1.16, 3.12, 0, 0, 0.35));
    corbels.push(boxAt(0.16, 0.1, 0.38, cx, 1.0, 3.14, 0, 0, 0));
  }
  group.add(new THREE.Mesh(mergeGeometries(corbels, false)!, palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04)));
  for (let i = 0; i < 3; i++) {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 4, 6), loafMat);
    loaf.rotation.z = Math.PI / 2;
    loaf.position.set(-2.42 + i * 0.36, 1.54, 3.2);
    group.add(loaf);
  }
  // Second bread tier + a small chalk price card on the ledge front
  for (let i = 0; i < 2; i++) {
    const roll = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 6), loafMat);
    roll.position.set(-2.3 + i * 0.42, 1.72, 3.16);
    roll.scale.set(1.1, 0.8, 0.9);
    group.add(roll);
  }
  const priceCard = new THREE.Mesh(boxAt(0.18, 0.12, 0.02, -1.62, 1.3, 3.38), palette.standard('#F7F1E3', 0.9, 0.0));
  priceCard.rotation.x = -0.15;
  group.add(priceCard);

  // Hanging bakery sign — bread board on an iron bracket, east of the awning span
  // (WP-B1: bracket/board follow the south wall from z 2.94 to 3.34)
  const shopSign = new THREE.Group();
  shopSign.position.set(2.6, 0, 0);
  shopSign.add(
    new THREE.Mesh(boxAt(0.05, 0.05, 0.42, 0, 2.98, 3.18, 0, 0, 0), palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72)),
    new THREE.Mesh(boxAt(0.05, 0.4, 0.05, 0, 2.8, 3.34, 0, 0, 0), palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72)),
  );
  const signBoard = new THREE.Mesh(boxAt(0.56, 0.38, 0.06, 0, 2.5, 3.34, 0, 0, 0), cedarMat);
  signBoard.castShadow = true;
  shopSign.add(signBoard);
  const signLoaves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const signLoaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.12, 4, 6), loafMat);
    signLoaf.rotation.z = Math.PI / 2;
    signLoaf.position.set(-0.15 + i * 0.15, 2.52, 3.37);
    shopSign.add(signLoaf);
    signLoaves.push(signLoaf);
  }
  // BUILD 04 AM-3: the bread board + loaves hang from the bracket arm — a gentle
  // pendulum sway about the mount (breeze-scaled; the bracket stays rigid).
  hangToSwingPivot(
    shopSign,
    new THREE.Vector3(0, 2.93, 3.34),
    [signBoard, ...signLoaves],
    { ampX: 0.026, ampZ: 0.02, speed: 1.25, phase: 0 },
  );
  group.add(shopSign);

  // Chalkboard menu A-frame next to porch steps (kept inside the plot's north edge)
  const chalkGroup = new THREE.Group();
  chalkGroup.position.set(2.05, 0, 3.35);
  chalkGroup.rotation.y = -0.25;
  const boardA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.08), cedarMat);
  boardA.position.set(0, 0.46, 0.1);
  boardA.rotation.x = -0.22;
  const slate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.09), palette.standard('#35393B', 0.86, 0.02));
  slate.position.set(0, 0.5, 0.12);
  slate.rotation.x = -0.22;
  const boardB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.08), cedarMat);
  boardB.position.set(0, 0.46, -0.1);
  boardB.rotation.x = 0.22;
  chalkGroup.add(boardA, slate, boardB);
  group.add(chalkGroup);

  return group;
}

/**
 * Upgraded Reactive Outdoor Bakery Café Tables at (-8.0, 0, -6.4).
 */
export function buildBakeryCafeTables(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
): THREE.Group {
  const tablesGroup = new THREE.Group();
  tablesGroup.position.set(-8.0, 0, -6.4);

  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const clothMat = palette.standard('#FAF2E4', 0.82, 0.0);
  const runnerMat = palette.standard('#C9664A', 0.82, 0.0);
  const ceramicMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.36, 0.05);
  const loafMat = palette.standard('#D8964B', 0.8, 0.0);

  for (let i = 0; i < 2; i++) {
    const tbl = new THREE.Group();
    tbl.position.set(i * 2.1, 0, 0.4);
    // Café tables toggle with `bakeryTablesOpen` — disc must hide with the
    // group, so it stays a per-mesh quad (never batched).
    addContactShadow(tbl, shadowTex, 1.5, 1.5, 0.36, 0.018);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.08, 8), ironMat);
    foot.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.68, 8), ironMat);
    stem.position.y = 0.38;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.07, 14), clothMat);
    top.position.y = 0.74;
    top.castShadow = true;
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.24), runnerMat);
    runner.position.y = 0.745;

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.04, 10), ceramicMat);
    plate.position.set(0, 0.79, 0);
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.18, 4, 6), loafMat);
    loaf.rotation.z = Math.PI / 2;
    loaf.position.set(0, 0.87, 0);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 8), ceramicMat);
    mug.position.set(0.26, 0.83, 0.18);

    tbl.add(foot, stem, top, runner, plate, loaf, mug);
    tablesGroup.add(tbl);
  }
  tablesGroup.visible = false;
  return tablesGroup;
}

/**
 * 2. Linden Book Nook at (-16.3, 0, -1.0) (BOX_OBSTACLES minX:-20.2, maxX:-12.4, minZ:-4.2, maxZ:2.4).
 * Bay reading window + blade sign + tea parlor wing + reading alcove. WP-B2: core 6.4 x 5.6 —
 * the east bay reading projection gains a true interior zone behind it; the mount shifts west
 * 0.5 so the east face, door, porch, and Nora's lane anchors stay exactly where they were
 * (per-building eave overhang 0.38 keeps the deeper roof inside the plot).
 */
export function buildStorybookBookNook(ctx: BuildingBuildContext): THREE.Group {
  const { palette, shadowTex } = ctx;
  const { group } = buildStorybookCottageCore(
    {
      width: STORYBOOK_BUILDING_CORES.bookNook.width,
      depth: STORYBOOK_BUILDING_CORES.bookNook.depth,
      wallHeight: STORYBOOK_BUILDING_CORES.bookNook.wallHeight,
      wallColor: '#E8DEC9',
      trimColor: '#5D4438',
      doorSide: STORYBOOK_BUILDING_CORES.bookNook.doorSide,
      roofTex: ctx.sageRoofTex,
      roofCacheKey: 'booknook_sage_roof',
      awning: { colorA: '#7A5463', colorB: '#F2E7D3' },
      chimneyOffset: [-1.4, 1.2],
      // WP-B2: per-building eave overhang — the deeper 5.6 m core plus the
      // default 0.46 overhang would cross the held south plot edge (z -4.2);
      // 0.30 keeps the beveled roof envelope inside the 7.8 x 6.6 plot.
      eaveOverhang: 0.30,
      // Phase B core back-port: sill band + quoins close the "recolor clone" gap;
      // box chimney kept for stack-shape variety on the lane
      craft: {
        sillBand: true,
        quoins: true,
        bargeboards: true,
        loftVents: STORYBOOK_BUILDING_CORES.bookNook.attic.loftVents,
      },
      flowerColors: ['#A08CD6', '#DF7E7A', '#F2E7CA'],
    },
    ctx,
  );
  group.position.set(-16.3, 0, -1.0);

  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.78, 0.04);
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.74, 0.04);
  const bookColors = ['#B5544A', '#4D7B64', '#5878A3', '#D69E4E', '#836391'];

  // Outdoor timber rolling book cart tucked along East veranda beside doorway
  // (WP-B2: re-anchored to the grown east face, same 0.35 offset off the wall)
  const cart = new THREE.Group();
  cart.position.set(3.55, 0, -1.55);
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 1.05), cedarWarmMat);
  cartBody.position.y = 0.56;
  cartBody.castShadow = true;
  const cartShelf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.12), cedarMat);
  cartShelf.position.y = 0.96;
  cart.add(cartBody, cartShelf);

  for (const wz of [-0.4, 0.4]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10), cedarMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0.28, 0.16, wz);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), cedarMat);
    leg.position.set(-0.22, 0.11, wz);
    cart.add(wheel, leg);
  }

  for (let i = 0; i < 6; i++) {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.3, 0.1),
      palette.standard(bookColors[i % bookColors.length], 0.7, 0.03),
    );
    book.position.set(0.05, 1.15, -0.35 + i * 0.13);
    book.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.08;
    cart.add(book);
  }
  group.add(cart);

  // Small stacked book crate on South-East corner of plinth (WP-B2: follows the east face)
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), cedarWarmMat);
  crate.position.set(3.45, 0.21, 1.55);
  crate.castShadow = true;
  group.add(crate);

  // Phase C — bookshop architecture (audit §5.3): the promised bay reading window,
  // a hanging blade sign, and north-lawn returns crates give the Nook its own
  // silhouette. All props stay inside book_nook (local |x|,|z| <= 3.2/3.4) — the bay
  // projection reaches local x 3.19 (world -12.61, 0.21 inside the box edge) — and
  // no obstacle, interactable, or door position changes.
  const glassMat = palette.standard('#D2ECEB', 0.14, 0.1);
  const creamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const sageCapMat = palette.standard(STORYBOOK_PALETTE.sageRoof, 0.76, 0.03);

  // 1. True three-sided bay window on the east facade, north of the door —
  //    the docstring's promised "bay reading shelf", delivered at last.
  //    Canted geometry: wall opening (bay-local z ±0.5) widens to the front pane
  //    (z ±0.7) at 0.45 m projection; seat + books + mug read through the glass.
  //    WP-B2: rides the grown east face (x 2.74 -> 3.24 = face + 0.04); the front
  //    pane carries the R4 facadeWindow echo — the interior bay shaft pairs with
  //    it at the same east wall-line coordinate (z -1.45).
  const bay = new THREE.Group();
  bay.position.set(3.24, 0, -1.45);
  addStaticContactShadow(bay, shadowTex, 1.9, 1.7, 0.42, 0.018);
  const bayBase = new THREE.Mesh(boxAt(0.84, 0.5, 1.44, 0.22, 0.28, 0, 0, 0, 0), cedarWarmMat);
  bayBase.castShadow = true;
  bay.add(bayBase);
  const baySeat = new THREE.Mesh(boxAt(0.84, 0.07, 1.3, 0.3, 0.56, 0, 0, 0, 0), cedarMat);
  bay.add(baySeat);
  const seatBookA = new THREE.Mesh(boxAt(0.2, 0.26, 0.06, 0.16, 0.73, -0.24, 0, 0.3, 0.12), palette.standard(bookColors[0], 0.7, 0.03));
  const seatBookB = new THREE.Mesh(boxAt(0.18, 0.24, 0.06, 0.34, 0.72, -0.06, 0, -0.2, -0.1), palette.standard(bookColors[2], 0.7, 0.03));
  const seatMug = new THREE.Mesh(cylAt(0.05, 0.045, 0.09, 0.4, 0.64, 0.2, 0, 0, 9), palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.4, 0.04));
  bay.add(seatBookA, seatBookB, seatMug);
  // Front pane + two canted return panes with cream mullions
  const bayFront = new THREE.Mesh(boxAt(0.06, 1.5, 1.4, 0.62, 1.32, 0, 0, 0, 0), glassMat);
  // WP-B2 R4: exterior glazing descriptor — pairs with the interior east bay
  // shaft at wall-line coordinate -1.45 (dimensionalContract.test.ts).
  bayFront.userData.facadeWindow = { facade: 'east', coord: -1.45, runLength: 5.6 };
  bay.add(bayFront);
  bay.add(
    new THREE.Mesh(boxAt(0.08, 1.5, 0.07, 0.62, 1.32, 0), creamMat),
    new THREE.Mesh(boxAt(0.08, 0.07, 1.4, 0.62, 1.32, 0), creamMat),
  );
  const baySideN = new THREE.Mesh(boxAt(0.66, 1.5, 0.06, 0.31, 1.32, -0.6, 0, 0.314, 0), glassMat);
  const baySideS = new THREE.Mesh(boxAt(0.66, 1.5, 0.06, 0.31, 1.32, 0.6, 0, -0.314, 0), glassMat);
  bay.add(baySideN, baySideS);
  // Corner stiles tie the three panes together (front corners + wall corners)
  bay.add(
    new THREE.Mesh(boxAt(0.09, 1.52, 0.09, 0.62, 1.32, -0.7, 0, 0, 0), creamMat),
    new THREE.Mesh(boxAt(0.09, 1.52, 0.09, 0.62, 1.32, 0.7, 0, 0, 0), creamMat),
    new THREE.Mesh(boxAt(0.09, 1.52, 0.09, 0.0, 1.32, -0.5, 0, 0, 0), creamMat),
    new THREE.Mesh(boxAt(0.09, 1.52, 0.09, 0.0, 1.32, 0.5, 0, 0, 0), creamMat),
  );
  // Head beam + pyramid cap in the shop's sage
  const bayHead = new THREE.Mesh(boxAt(1.06, 0.12, 1.52, 0.28, 2.12, 0, 0, 0, 0), creamMat);
  bay.add(bayHead);
  const bayCapGeo = new THREE.CylinderGeometry(0.02, 1.05, 0.44, 4);
  bayCapGeo.rotateY(Math.PI / 4);
  bayCapGeo.translate(0.24, 2.38, 0);
  const bayCap = new THREE.Mesh(bayCapGeo, sageCapMat);
  bayCap.castShadow = true;
  bay.add(bayCap);
  const bayCapTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 7), palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86));
  bayCapTip.position.set(0.24, 2.62, 0);
  bay.add(bayCapTip);
  group.add(bay);

  // 2. Hanging blade sign (stacked-books motif) on a wrought-iron bracket, south wall
  //    (WP-B2: re-anchored to the deeper south face, same 0.1 offset off the wall)
  const bladeBracket = new THREE.Group();
  bladeBracket.position.set(1.35, 0, 2.9);
  bladeBracket.add(
    new THREE.Mesh(boxAt(0.05, 0.42, 0.05, 0, 2.94, -0.16), ironMat),
    new THREE.Mesh(boxAt(0.05, 0.05, 0.4, 0, 3.1, 0.02), ironMat),
  );
  const bladeBoard = new THREE.Mesh(boxAt(0.5, 0.34, 0.05, 0, 2.78, 0.16, 0, 0, 0), cedarMat);
  bladeBoard.castShadow = true;
  bladeBracket.add(bladeBoard);
  const bladeHangers = new THREE.Mesh(
    mergeGeometries([boxAt(0.02, 0.14, 0.02, -0.16, 3.0, 0.16), boxAt(0.02, 0.14, 0.02, 0.16, 3.0, 0.16)], false)!,
    ironMat,
  );
  bladeBracket.add(bladeHangers);
  const bladeSpines: THREE.Mesh[] = [];
  for (let s = 0; s < 3; s++) {
    const spine = new THREE.Mesh(boxAt(0.34, 0.075, 0.07, 0, 2.66 + s * 0.09, 0.16, 0, 0, (s % 2 === 0 ? 1 : -1) * 0.03), palette.standard(bookColors[(s + 1) % bookColors.length], 0.7, 0.03));
    bladeBracket.add(spine);
    bladeSpines.push(spine);
  }
  // BUILD 04 AM-3: the stacked-books blade sign swings from the bracket arm.
  hangToSwingPivot(
    bladeBracket,
    new THREE.Vector3(0, 3.02, 0.16),
    [bladeBoard, bladeHangers, ...bladeSpines],
    { ampX: 0.024, ampZ: 0.02, speed: 1.4, phase: 1.7 },
  );
  group.add(bladeBracket);

  // 3. Returns crates stacked on the north lawn (varied rotations)
  const returnsCrates = new THREE.Group();
  returnsCrates.position.set(-1.55, 0, -2.8);
  addStaticContactShadow(returnsCrates, shadowTex, 1.6, 1.1, 0.4, 0.018);
  const crateA = new THREE.Mesh(boxAt(0.62, 0.4, 0.5, 0, 0.2, 0, 0, 0.12, 0), cedarWarmMat);
  crateA.castShadow = true;
  const crateB = new THREE.Mesh(boxAt(0.52, 0.36, 0.46, 0.22, 0.58, 0.05, 0, -0.3, 0), cedarWarmMat);
  crateB.castShadow = true;
  returnsCrates.add(crateA, crateB);
  const crateBooks: THREE.BufferGeometry[] = [];
  const crateBookMats: THREE.MeshStandardMaterial[] = [];
  for (let b = 0; b < 5; b++) {
    const g = boxAt(0.3, 0.09, 0.2, -0.16 + (b % 3) * 0.14, 0.44 + Math.floor(b / 3) * 0.02, -0.12 + (b % 2) * 0.18, 0, (b % 2 === 0 ? 1 : -1) * 0.2, 0);
    crateBooks.push(g);
    crateBookMats.push(palette.standard(bookColors[(b + 2) % bookColors.length], 0.7, 0.03));
  }
  for (let b = 0; b < crateBooks.length; b++) {
    returnsCrates.add(new THREE.Mesh(crateBooks[b], crateBookMats[b]));
  }
  // One tipped crate leaning against the wall beside the stack
  const tippedCrate = new THREE.Mesh(boxAt(0.5, 0.38, 0.44, 1.15, 0.19, -0.06, 0, 0.5, 0.18), cedarWarmMat);
  tippedCrate.castShadow = true;
  returnsCrates.add(tippedCrate);
  group.add(returnsCrates);

  // 4. West Tea Parlor Wing (mirrors the indoor West Tea Parlor) — strictly inside local x >= -3.88
  //    (WP-B2: re-anchored to the grown west face, same 0.54 projection off the wall)
  const wallCreamMat = palette.standard('#E8DEC9', 0.85, 0.01);
  const stonePlinthMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02);
  const darkTrimMat = palette.standard('#5D4438', 0.74, 0.04);
  const nookGlassMat = new THREE.MeshStandardMaterial({
    color: '#E6BE7C',
    emissive: new THREE.Color('#FF9F38'),
    emissiveIntensity: 0.24,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  ctx.windowMaterials.push(nookGlassMat);
  const sageRoofWingMat = palette.get('booknook_sage_roof', { color: '#FFFFFF', roughness: 0.76, metalness: 0.03 });
  if (!sageRoofWingMat.map) {
    sageRoofWingMat.map = ctx.sageRoofTex;
    sageRoofWingMat.needsUpdate = true;
  }

  const parlorWing = new THREE.Group();
  parlorWing.position.set(-3.35, 0, 0.2);
  addStaticContactShadow(parlorWing, shadowTex, 1.1, 3.2, 0.4, 0.018);
  const pPlinth = new THREE.Mesh(boxAt(0.84, 0.46, 3.06, -0.02, 0.23, 0), stonePlinthMat);
  pPlinth.castShadow = true;
  pPlinth.receiveShadow = true;
  const pBody = new THREE.Mesh(boxAt(0.78, 2.08, 2.94, -0.02, 1.5, 0), wallCreamMat);
  pBody.castShadow = true;
  pBody.receiveShadow = true;
  const pSill = new THREE.Mesh(boxAt(0.84, 0.12, 3.02, -0.02, 0.56, 0), darkTrimMat);
  const pWinFrame = new THREE.Mesh(boxAt(0.1, 1.12, 1.56, -0.4, 1.62, 0), creamMat);
  const pWinGlass = new THREE.Mesh(boxAt(0.08, 0.96, 1.38, -0.42, 1.62, 0), nookGlassMat);
  const pWinMullion = new THREE.Mesh(boxAt(0.1, 0.96, 0.06, -0.43, 1.62, 0), creamMat);
  const pRoofShape = new THREE.Shape();
  pRoofShape.moveTo(-1.6, 0);
  pRoofShape.lineTo(1.6, 0);
  pRoofShape.lineTo(0, 0.84);
  pRoofShape.closePath();
  const pRoofGeo = new THREE.ExtrudeGeometry(pRoofShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  pRoofGeo.translate(0, 0, -0.48);
  pRoofGeo.rotateY(Math.PI / 2);
  const pRoof = new THREE.Mesh(pRoofGeo, sageRoofWingMat);
  pRoof.position.set(-0.02, 2.52, 0);
  pRoof.castShadow = true;
  pRoof.receiveShadow = true;
  parlorWing.add(pPlinth, pBody, pSill, pWinFrame, pWinGlass, pWinMullion, pRoof);
  group.add(parlorWing);

  // 5. South Reading Alcove Projection (strictly clear of bladeBracket at x=1.35 and inside z <= 3.16)
  //    (WP-B2: re-anchored to the deeper south face, same projection depth off the wall)
  const southAlcove = new THREE.Group();
  southAlcove.position.set(-0.95, 0, 2.94);
  addStaticContactShadow(southAlcove, shadowTex, 2.4, 0.85, 0.4, 0.018);
  const sPlinth = new THREE.Mesh(boxAt(2.3, 0.46, 0.64, 0, 0.23, 0), stonePlinthMat);
  sPlinth.castShadow = true;
  const sBody = new THREE.Mesh(boxAt(2.18, 1.96, 0.58, 0, 1.44, 0), wallCreamMat);
  sBody.castShadow = true;
  const sWinFrame = new THREE.Mesh(boxAt(1.48, 1.06, 0.1, 0, 1.54, 0.28), creamMat);
  const sWinGlass = new THREE.Mesh(boxAt(1.32, 0.9, 0.08, 0, 1.54, 0.3), nookGlassMat);
  const sPlanter = new THREE.Mesh(boxAt(1.56, 0.2, 0.22, 0, 0.94, 0.34), cedarMat);
  const sRoofShape = new THREE.Shape();
  sRoofShape.moveTo(-1.22, 0);
  sRoofShape.lineTo(1.22, 0);
  sRoofShape.lineTo(0, 0.68);
  sRoofShape.closePath();
  const sRoofGeo = new THREE.ExtrudeGeometry(sRoofShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  sRoofGeo.translate(0, 0, -0.36);
  const sRoof = new THREE.Mesh(sRoofGeo, sageRoofWingMat);
  sRoof.position.set(0, 2.38, 0);
  sRoof.castShadow = true;
  southAlcove.add(sPlinth, sBody, sWinFrame, sWinGlass, sPlanter, sRoof);
  group.add(southAlcove);

  // 6. North Loft Ridge Dormer (tucked inside roof slope so z stays inside -3.15)
  const nookDormer = new THREE.Group();
  nookDormer.position.set(0.75, 3.22, -2.05);
  // WP-A dimensional contract: tag the custom dormer as an R5 attic promise so
  // the contract test can verify it against the declared record. Pure data.
  nookDormer.userData.atticDormer = true;
  const ndBody = new THREE.Mesh(boxAt(1.0, 0.72, 0.86, 0, 0.3, 0), wallCreamMat);
  ndBody.castShadow = true;
  const ndFace = new THREE.Mesh(boxAt(0.74, 0.44, 0.08, 0, 0.34, -0.44), creamMat);
  const ndGlass = new THREE.Mesh(boxAt(0.56, 0.32, 0.08, 0, 0.34, -0.46), nookGlassMat);
  const ndRoofShape = new THREE.Shape();
  ndRoofShape.moveTo(-0.62, 0);
  ndRoofShape.lineTo(0.62, 0);
  ndRoofShape.lineTo(0, 0.42);
  ndRoofShape.closePath();
  const ndRoofGeo = new THREE.ExtrudeGeometry(ndRoofShape, {
    depth: 0.98,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  ndRoofGeo.translate(0, 0, -0.49);
  const ndRoof = new THREE.Mesh(ndRoofGeo, sageRoofWingMat);
  ndRoof.position.set(0, 0.62, 0);
  ndRoof.castShadow = true;
  nookDormer.add(ndBody, ndFace, ndGlass, ndRoof);
  group.add(nookDormer);

  return group;
}

/**
 * 3. Copperwheel Cottage (Arthur) at (13.6, 0, -11.5) (BOX_OBSTACLES minX:9.3, maxX:17.8, minZ:-15.4, maxZ:-7.8).
 * WP-B3: core 7.6 x 6.2 — the brass oriel re-anchors to the grown west face and
 * carries the R4 west facadeWindow echo; the east hearth/sleeping-alcove wing
 * glazes the east facade (recipe east window omitted, bakery precedent); the
 * door face, approach, and exit migrate +0.5 east with the mount while Arthur's
 * west-lane porch anchors stay untouched.
 */
export function buildStorybookArthurWorkshop(ctx: BuildingBuildContext): THREE.Group {
  const { palette } = ctx;
  const { group } = buildStorybookCottageCore(
    {
      width: STORYBOOK_BUILDING_CORES.copperwheel.width,
      depth: STORYBOOK_BUILDING_CORES.copperwheel.depth,
      wallHeight: STORYBOOK_BUILDING_CORES.copperwheel.wallHeight,
      wallColor: '#E1DFD5',
      trimColor: '#564940',
      doorSide: STORYBOOK_BUILDING_CORES.copperwheel.doorSide,
      roofTex: ctx.slateRoofTex,
      roofCacheKey: 'arthur_slate_roof',
      chimneyOffset: [1.8, -1.1],
      // WP-B3: the east facade is glazed by the hearth/sleeping-alcove wing
      // (echo at coord -0.25) — omit the recipe east window so no artificial
      // window opens behind the wing mass; per-building eave overhang 0.30
      // keeps the wider roof inside the 8.5-wide plot on the non-door sides.
      omitWindows: ['east'],
      eaveOverhang: 0.30,
      // BUILD 02 (Doc 05 §2.2 P1 — the last template building): the full craft
      // set lands here at last — sill band, quoins, bargeboards, loft vents and
      // the tapered chimney join the clockwork identity, and the workshop oriel
      // below adds the massing break that ends the "cream box + triangle" read.
      craft: {
        sillBand: true,
        quoins: true,
        bargeboards: true,
        loftVents: STORYBOOK_BUILDING_CORES.copperwheel.attic.loftVents,
        taperedChimney: true,
      },
      flowerColors: ['#6F92C4', '#E8B84B', '#F2E7CA'],
    },
    ctx,
  );
  group.position.set(13.6, 0, -11.5);

  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.24, 0.86);
  const clockFaceMat = palette.standard('#FAF2E1', 0.42, 0.02);

  // Gable brass clock emblem on South facade (WP-B2-style re-anchor: +0.5 off the deeper face)
  const clockRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 16), brassMat);
  clockRing.position.set(0, 3.68, 3.25);
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16), clockFaceMat);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 3.68, 3.23);
  group.add(clockRing, clockFace);

  // R-07: workshop signature props (Copperwheel was the thinnest-dressed building).
  // All props stay inside BOX_OBSTACLES 'workshop_arthur' (world x 9.3..17.8, z -15.4..-7.8)
  // -> group-local |x| <= 3.3, z <= 3.3; <= ~230 extra triangles, palette-cached materials.

  // 1. Brass vent pipe + elbow cap on the roof ridge beside the chimney
  const pipeMat = palette.standard('#B98E4A', 0.3, 0.82);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.78, 8, 1, true), pipeMat);
  pipe.position.set(-1.35, 4.62, -0.55);
  pipe.castShadow = true;
  const pipeElbow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.42, 8), pipeMat);
  pipeElbow.rotation.z = Math.PI / 2.6;
  pipeElbow.position.set(-1.19, 5.03, -0.55);
  pipeElbow.castShadow = true;
  const pipeCap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), pipeMat);
  pipeCap.position.set(-1.04, 5.14, -0.55);
  group.add(pipe, pipeElbow, pipeCap);

  // 2. Wall-mounted bronze gear medallion left of the south door (re-anchored)
  const gearMat = palette.standard('#8C6B3C', 0.38, 0.72);
  const gearHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 12), gearMat);
  gearHub.rotation.x = Math.PI / 2;
  gearHub.position.set(-1.85, 2.14, 3.22);
  gearHub.castShadow = true;
  const gearCore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10), brassMat);
  gearCore.rotation.x = Math.PI / 2;
  gearCore.position.set(-1.85, 2.14, 3.22);
  group.add(gearHub, gearCore);
  for (let t = 0; t < 8; t++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.07), gearMat);
    const angle = (t / 8) * Math.PI * 2;
    tooth.position.set(
      -1.85 + Math.cos(angle) * 0.3,
      2.14 + Math.sin(angle) * 0.3,
      3.22,
    );
    tooth.rotation.z = angle;
    group.add(tooth);
  }

  // 3. Weathered workbench crate with brass bolts against the south wall
  const crateMat = palette.standard('#C9A876', 0.8, 0.02);
  const crateEdgeMat = palette.standard('#9A7A50', 0.84, 0.02);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.58), crateMat);
  crate.position.set(-2.55, 0.26, 3.22);
  crate.castShadow = true;
  crate.receiveShadow = true;
  const crateLid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 0.64), crateEdgeMat);
  crateLid.position.set(-2.55, 0.56, 3.22);
  crateLid.castShadow = true;
  group.add(crate, crateLid);
  const boltMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.3, 0.8);
  for (const bx of [-2.86, -2.24]) {
    for (const bz of [2.96, 3.48]) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), boltMat);
      bolt.position.set(bx, 0.34, bz);
      group.add(bolt);
    }
  }
  // A folded cedar ruler leaning on the crate (workshop storytelling detail)
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.09), crateEdgeMat);
  ruler.rotation.z = 0.32;
  ruler.position.set(-2.13, 0.62, 3.24);
  ruler.castShadow = true;
  group.add(ruler);

  // BUILD 02 (Doc 05 §2.2): the brass-and-cedar workshop ORIEL — Copperwheel's
  // second-roof-element massing break (Doc 09 V3). It cantilevers off the west
  // wall over the workbench side (the interior's bench zone), at upper-wall
  // height (y 2.5+), so ground obstacles/footprint parity is untouched. Cedar
  // framing + brass roof cap + warm glass: hand-made mechanical charm per the
  // Doc 05 §2.4 doctrine — Arthur could have built this.
  const cedarFrameMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04, {
    mapSet: 'timber-dark',
  });
  const orielGlassMat = new THREE.MeshStandardMaterial({
    color: '#E6BE7C',
    emissive: new THREE.Color('#FF9F38'),
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 0.9,
  });
  ctx.windowMaterials.push(orielGlassMat);
  const orielW = 1.5; // along z
  const orielH = 0.78;
  const orielProtrusion = 0.52;
  const orielY = 3.02; // upper wall: wall top is 0.5 + 2.62 = 3.12, eaves at 3.1
  const orielZ = -0.55; // bench side (northwest interior)
  // WP-B3: rides the grown west face (-3.8) at the same 0.14 embed depth; the
  // pane carries the R4 west facadeWindow echo paired with the interior west
  // shaft at wall-line coordinate -0.55.
  const orielX = -3.94;
  const orielBody = new THREE.Mesh(
    new THREE.BoxGeometry(orielProtrusion, orielH, orielW),
    cedarFrameMat,
  );
  orielBody.position.set(orielX, orielY, orielZ);
  orielBody.castShadow = true;
  group.add(orielBody);
  const orielPane = new THREE.Mesh(
    new THREE.BoxGeometry(orielProtrusion * 0.72, orielH * 0.62, orielW * 0.86),
    orielGlassMat,
  );
  orielPane.position.set(orielX - 0.04, orielY, orielZ);
  orielPane.userData.facadeWindow = { facade: 'west', coord: -0.55, runLength: 6.2 };
  group.add(orielPane);
  // Brass cap roof (slight slope, beveled edge) + two angled cedar brackets
  const orielCap = new THREE.Mesh(
    new THREE.BoxGeometry(orielProtrusion + 0.18, 0.08, orielW + 0.16),
    brassMat,
  );
  orielCap.position.set(orielX, orielY + orielH / 2 + 0.1, orielZ);
  orielCap.rotation.z = 0.1;
  orielCap.castShadow = true;
  group.add(orielCap);
  for (const bz of [-orielW / 2 + 0.18, orielW / 2 - 0.18]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.09), cedarFrameMat);
    bracket.position.set(orielX + 0.08, orielY - orielH / 2 - 0.16, orielZ + bz);
    bracket.rotation.z = -0.62;
    bracket.castShadow = true;
    group.add(bracket);
  }

  // Grounded West Workbench Extension underneath the upper workshop oriel (local x >= -3.62)
  const stonePlinthMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02);
  const cwWallMat = palette.standard('#E1DFD5', 0.85, 0.01);
  const cwTrimMat = palette.standard('#564940', 0.74, 0.04);
  const cwCreamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02);
  const cwIronMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.44, 0.72);
  const cwSlateMat = palette.get('arthur_slate_roof', { color: '#FFFFFF', roughness: 0.76, metalness: 0.03 });
  if (!cwSlateMat.map) {
    cwSlateMat.map = ctx.slateRoofTex;
    cwSlateMat.needsUpdate = true;
  }

  const westBenchBay = new THREE.Group();
  westBenchBay.position.set(-3.9, 0, -0.55);
  const wbPlinth = new THREE.Mesh(boxAt(0.68, 0.46, 2.52, 0, 0.23, 0), stonePlinthMat);
  wbPlinth.castShadow = true;
  wbPlinth.receiveShadow = true;
  const wbBody = new THREE.Mesh(boxAt(0.6, 1.94, 2.4, 0.02, 1.43, 0), cwWallMat);
  wbBody.castShadow = true;
  wbBody.receiveShadow = true;
  const wbWinFrame = new THREE.Mesh(boxAt(0.1, 1.0, 1.48, -0.3, 1.56, 0), cwCreamMat);
  const wbWinGlass = new THREE.Mesh(boxAt(0.08, 0.84, 1.3, -0.32, 1.56, 0), orielGlassMat);
  const wbRoof = new THREE.Mesh(boxAt(0.76, 0.14, 2.6, -0.02, 2.46, 0, 0, 0, 0.26), cwSlateMat);
  wbRoof.castShadow = true;
  westBenchBay.add(wbPlinth, wbBody, wbWinFrame, wbWinGlass, wbRoof);
  group.add(westBenchBay);

  // East Hearth & Sleeping Alcove Wing (mirrors indoor stove & bed alcove, local x <= 4.2)
  // (WP-B3: re-anchored to the grown east face, same projection depth off the wall)
  const eastAlcoveWing = new THREE.Group();
  eastAlcoveWing.position.set(3.72, 0, 0.15);
  const eaPlinth = new THREE.Mesh(boxAt(0.74, 0.46, 3.16, 0.02, 0.23, 0), stonePlinthMat);
  eaPlinth.castShadow = true;
  eaPlinth.receiveShadow = true;
  const eaBody = new THREE.Mesh(boxAt(0.68, 2.04, 3.02, 0.02, 1.48, 0), cwWallMat);
  eaBody.castShadow = true;
  eaBody.receiveShadow = true;
  const eaSillBand = new THREE.Mesh(boxAt(0.74, 0.12, 3.1, 0.02, 0.56, 0), cwTrimMat);
  const eaWinFrame = new THREE.Mesh(boxAt(0.1, 1.06, 1.38, 0.36, 1.6, -0.25), cwCreamMat);
  const eaWinGlass = new THREE.Mesh(boxAt(0.08, 0.9, 1.2, 0.38, 1.6, -0.25), orielGlassMat);
  // WP-B3 R4: the wing glazes the east facade (recipe window omitted) — the
  // pane carries the east facadeWindow echo at wall-line coordinate -0.25.
  eaWinGlass.userData.facadeWindow = { facade: 'east', coord: -0.25, runLength: 6.2 };
  // Cedar flower box + curated blooms under the wing window keep the east
  // facade's botanical program (the omitted recipe window's planter lives here).
  const eaBox = new THREE.Mesh(boxAt(0.24, 0.22, 1.3, 0.34, 0.98, -0.25), cwTrimMat);
  eaBox.castShadow = true;
  eastAlcoveWing.add(eaBox);
  addCuratedPlanterBlooms(eastAlcoveWing, ctx, 0.26, 1.12, -0.25, Math.PI / 2, ['#6F92C4', '#E8B84B', '#F2E7CA']);
  const eaRoofShape = new THREE.Shape();
  eaRoofShape.moveTo(-1.62, 0);
  eaRoofShape.lineTo(1.62, 0);
  eaRoofShape.lineTo(0, 0.86);
  eaRoofShape.closePath();
  const eaRoofGeo = new THREE.ExtrudeGeometry(eaRoofShape, {
    depth: 0.8,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  eaRoofGeo.translate(0, 0, -0.4);
  eaRoofGeo.rotateY(Math.PI / 2);
  const eaRoof = new THREE.Mesh(eaRoofGeo, cwSlateMat);
  eaRoof.position.set(0.04, 2.48, 0);
  eaRoof.castShadow = true;
  eaRoof.receiveShadow = true;
  // Kettle-stove iron flue rising through roof collar aligned with indoor cw_stove
  const eaFlue = new THREE.Mesh(cylAt(0.09, 0.1, 1.25, 0.04, 3.45, 0.6, 0, 0, 8), cwIronMat);
  eaFlue.castShadow = true;
  const eaFlueCap = new THREE.Mesh(cylAt(0.15, 0.15, 0.06, 0.04, 4.1, 0.6, 0, 0, 8), brassMat);
  eastAlcoveWing.add(eaPlinth, eaBody, eaSillBand, eaWinFrame, eaWinGlass, eaRoof, eaFlue, eaFlueCap);
  group.add(eastAlcoveWing);

  // North Horology Ridge Dormer (tucked inside roof slope so local z >= -3.18)
  const cwDormer = new THREE.Group();
  cwDormer.position.set(-0.65, 3.28, -2.12);
  // WP-A dimensional contract: tag the custom dormer as an R5 attic promise so
  // the contract test can verify it against the declared record. Pure data.
  cwDormer.userData.atticDormer = true;
  const cwdBody = new THREE.Mesh(boxAt(1.08, 0.74, 0.9, 0, 0.32, 0), cwWallMat);
  cwdBody.castShadow = true;
  const cwdTrim = new THREE.Mesh(boxAt(0.8, 0.46, 0.08, 0, 0.36, -0.46), cwCreamMat);
  const cwdGlass = new THREE.Mesh(boxAt(0.62, 0.34, 0.08, 0, 0.36, -0.48), orielGlassMat);
  const cwdRoofShape = new THREE.Shape();
  cwdRoofShape.moveTo(-0.66, 0);
  cwdRoofShape.lineTo(0.66, 0);
  cwdRoofShape.lineTo(0, 0.44);
  cwdRoofShape.closePath();
  const cwdRoofGeo = new THREE.ExtrudeGeometry(cwdRoofShape, {
    depth: 1.02,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  cwdRoofGeo.translate(0, 0, -0.51);
  const cwdRoof = new THREE.Mesh(cwdRoofGeo, cwSlateMat);
  cwdRoof.position.set(0, 0.64, 0);
  cwdRoof.castShadow = true;
  cwDormer.add(cwdBody, cwdTrim, cwdGlass, cwdRoof);
  group.add(cwDormer);

  return group;
}

/**
 * 4. Pinecone Woodshop (Barnaby) at (12.4, 0, 13.0).
 */
export function buildStorybookBarnabyWoodshop(ctx: BuildingBuildContext): THREE.Group {
  const { palette, shadowTex } = ctx;
  const { group } = buildStorybookCottageCore(
    {
      width: STORYBOOK_BUILDING_CORES.woodshop.width,
      depth: STORYBOOK_BUILDING_CORES.woodshop.depth,
      wallHeight: STORYBOOK_BUILDING_CORES.woodshop.wallHeight,
      wallColor: '#E7D5BD',
      trimColor: STORYBOOK_PALETTE.cedarDark,
      doorSide: STORYBOOK_BUILDING_CORES.woodshop.doorSide,
      // Phase B/C: terracotta roof breaks the sage-twin pairing with the gazebo
      // lane read; full craft set + tapered chimney give the maker's yard its stack
      roofTex: ctx.terracottaRoofTex,
      roofCacheKey: 'barnaby_terracotta_roof',
      chimneyOffset: [1.4, 1.0],
      // BUILD 02 (Doc 05 §2.2): + the ridge dormer — the workbench gable gains
      // its second roof element, ending the shared gable-prism read.
      craft: {
        sillBand: true,
        quoins: true,
        bargeboards: true,
        loftVents: STORYBOOK_BUILDING_CORES.woodshop.attic.loftVents,
        taperedChimney: true,
        dormer: STORYBOOK_BUILDING_CORES.woodshop.attic.dormer,
      },
      flowerColors: ['#E8B84B', '#C86446', '#F2E7CA'],
    },
    ctx,
  );
  group.position.set(12.4, 0, 13.0);

  // Architectural Enlargement: East Timber-Seasoning & Joinery Cross-Wing
  // (stays strictly inside workshop_barnaby maxX = 3.4) + North Lathe Alcove Lean-To
  const wallMat = palette.standard('#E7D5BD', 0.86, 0.02, { mapSet: 'plaster' });
  const trimMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04, { mapSet: 'timber-dark' });
  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02, { mapSet: 'stone' });
  const stoneDarkMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const barkMat = palette.standard(STORYBOOK_PALETTE.oakBark, 0.88, 0.01);
  const woodCutMat = palette.standard('#DFC39B', 0.82, 0.0);
  const plankMat = palette.standard('#C8996A', 0.8, 0.02);
  const plankDarkMat = palette.standard('#B08258', 0.82, 0.02);
  const chipMat = palette.standard('#D9B487', 0.88, 0.0);
  const wingRoofMat = palette.get('barnaby_terracotta_roof_wing', {
    color: '#FFFFFF',
    roughness: 0.82,
    metalness: 0.02,
  });
  if (!wingRoofMat.map) {
    wingRoofMat.map = ctx.terracottaRoofTex;
    wingRoofMat.needsUpdate = true;
  }

  // 0a. East Joinery Wing (projects east to x = 3.34, z in [-1.8, +1.5])
  const eastWing = new THREE.Group();
  const eastPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 3.24), stoneMat);
  eastPlinth.position.set(3.0, 0.18, -0.15);
  eastPlinth.castShadow = true;
  eastPlinth.receiveShadow = true;
  const eastBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.88, 3.12), wallMat);
  eastBody.position.set(2.98, 1.28, -0.15);
  eastBody.castShadow = true;
  const eastPosts: THREE.BufferGeometry[] = [];
  for (const pz of [-1.66, -0.15, 1.36]) {
    eastPosts.push(boxAt(0.11, 1.9, 0.11, 3.26, 1.28, pz));
  }
  eastPosts.push(boxAt(0.1, 0.09, 3.18, 3.26, 2.2, -0.15));
  const eastPostMesh = new THREE.Mesh(mergeGeometries(eastPosts, false)!, trimMat);
  eastPostMesh.castShadow = true;
  const eastWingRoof = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 3.44), wingRoofMat);
  eastWingRoof.position.set(2.96, 2.42, -0.15);
  eastWingRoof.rotation.z = -0.34;
  eastWingRoof.castShadow = true;
  const eastWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 1.32), trimMat);
  eastWinFrame.position.set(3.31, 1.38, -0.15);
  const eastWinPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.56, 1.18),
    new THREE.MeshStandardMaterial({
      color: '#FFF1C8',
      emissive: '#FF9F38',
      emissiveIntensity: 0.2,
      roughness: 0.25,
    }),
  );
  eastWinPane.position.set(3.33, 1.38, -0.15);
  ctx.windowMaterials.push(eastWinPane.material);
  eastWing.add(eastPlinth, eastBody, eastPostMesh, eastWingRoof, eastWinFrame, eastWinPane);
  group.add(eastWing);

  // 0b. North Covered Lathe & Turning Alcove Lean-To (x in [-2.2, +0.4], z in [-3.12, -2.56])
  const northAlcove = new THREE.Group();
  const alcoveBase = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.12, 0.54), stoneMat);
  alcoveBase.position.set(-0.9, 0.06, -2.84);
  alcoveBase.receiveShadow = true;
  const alcovePosts: THREE.BufferGeometry[] = [];
  for (const ax of [-2.12, -0.9, 0.32]) {
    alcovePosts.push(boxAt(0.1, 1.72, 0.1, ax, 0.92, -3.04));
  }
  alcovePosts.push(boxAt(2.56, 0.09, 0.1, -0.9, 1.76, -3.04));
  const alcovePostsMesh = new THREE.Mesh(mergeGeometries(alcovePosts, false)!, trimMat);
  alcovePostsMesh.castShadow = true;
  const alcoveRoof = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.1, 0.72), wingRoofMat);
  alcoveRoof.position.set(-0.9, 1.98, -2.86);
  alcoveRoof.rotation.x = -0.32;
  alcoveRoof.castShadow = true;
  // Wood-turning lathe bench tucked inside the north alcove
  const latheBench = new THREE.Mesh(
    mergeGeometries(
      [
        boxAt(1.85, 0.08, 0.42, -0.9, 0.76, -2.8),
        boxAt(0.09, 0.72, 0.36, -1.72, 0.38, -2.8),
        boxAt(0.09, 0.72, 0.36, -0.08, 0.38, -2.8),
      ],
      false,
    )!,
    plankDarkMat,
  );
  const spindle = new THREE.Mesh(cylAt(0.055, 0.045, 0.9, -0.9, 0.88, -2.8, 0, Math.PI / 2, 8), plankMat);
  const tailstock = new THREE.Mesh(boxAt(0.14, 0.16, 0.18, -1.4, 0.88, -2.8), ironMat);
  const headstock = new THREE.Mesh(boxAt(0.14, 0.18, 0.18, -0.4, 0.89, -2.8), ironMat);
  northAlcove.add(alcoveBase, alcovePostsMesh, alcoveRoof, latheBench, spindle, tailstock, headstock);
  group.add(northAlcove);

  // Stacked firewood log rack tucked against West porch wall (kept inside plot x >= -3.32)
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.54, 7), barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(-3.04, 0.22 + row * 0.22, -1.55 + i * 0.27 + row * 0.135);
      const end = new THREE.Mesh(new THREE.CircleGeometry(0.115, 7), woodCutMat);
      end.rotation.y = -Math.PI / 2;
      end.position.set(-3.32, 0.22 + row * 0.22, -1.55 + i * 0.27 + row * 0.135);
      group.add(log, end);
    }
  }

  // 1. Stacked lumber with visible end-grain discs along the south wall
  const lumberGroup = new THREE.Group();
  lumberGroup.position.set(0.55, 0, 2.58);
  addStaticContactShadow(lumberGroup, shadowTex, 1.9, 0.82, 0.4, 0.018);
  const lumberBoards: THREE.BufferGeometry[] = [];
  const lumberEnds: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const count = 4 - (tier % 2);
    for (let b = 0; b < count; b++) {
      const bz = -0.28 + b * 0.18 + tier * 0.02;
      lumberBoards.push(boxAt(1.45, 0.09, 0.26, 0, 0.14 + tier * 0.095, bz, 0, 0, (b % 2 === 0 ? 1 : -1) * 0.012));
      lumberEnds.push(cylAt(0.13, 0.13, 0.03, -0.71, 0.14 + tier * 0.095, bz, 0, Math.PI / 2, 10));
    }
  }
  const lumberMesh = new THREE.Mesh(mergeGeometries(lumberBoards, false)!, plankMat);
  lumberMesh.castShadow = true;
  lumberGroup.add(lumberMesh);
  const lumberEndsMesh = new THREE.Mesh(mergeGeometries(lumberEnds, false)!, woodCutMat);
  lumberGroup.add(lumberEndsMesh);
  lumberGroup.add(
    new THREE.Mesh(mergeGeometries([boxAt(1.55, 0.08, 0.14, 0, 0.04, -0.08, 0, 0, 0), boxAt(1.55, 0.08, 0.14, 0, 0.04, 0.2, 0, 0, 0)], false)!, plankDarkMat),
  );
  group.add(lumberGroup);

  // 2. Sawhorse with a half-sawn plank + curling wood-chip pile (south-east lawn, inside bounds)
  const sawhorse = new THREE.Group();
  sawhorse.position.set(2.05, 0, 2.38);
  sawhorse.rotation.y = -0.35;
  addStaticContactShadow(sawhorse, shadowTex, 1.45, 1.05, 0.4, 0.018);
  const horseLegs: THREE.BufferGeometry[] = [];
  for (const lx of [-0.52, 0.52]) {
    horseLegs.push(boxAt(0.07, 0.62, 0.07, lx, 0.31, -0.2, 0, 0, 0.24));
    horseLegs.push(boxAt(0.07, 0.62, 0.07, lx, 0.31, 0.2, 0, 0, -0.24));
    horseLegs.push(boxAt(0.06, 0.3, 0.06, lx, 0.42, 0, 0, 0, 0));
  }
  horseLegs.push(boxAt(1.24, 0.09, 0.14, 0, 0.64, 0));
  const horseMesh = new THREE.Mesh(mergeGeometries(horseLegs, false)!, plankDarkMat);
  horseMesh.castShadow = true;
  sawhorse.add(horseMesh);
  const workPlank = new THREE.Mesh(boxAt(1.55, 0.07, 0.28, 0.08, 0.72, 0, 0, 0, 0), plankMat);
  workPlank.castShadow = true;
  sawhorse.add(workPlank);
  sawhorse.add(new THREE.Mesh(boxAt(0.03, 0.09, 0.3, 0.28, 0.72, 0), stoneDarkMat));
  const offcut = new THREE.Mesh(boxAt(0.38, 0.07, 0.26, 0.68, 0.045, 0.28, 0, 0.5, 0), plankMat);
  offcut.castShadow = true;
  sawhorse.add(offcut);
  const saw = new THREE.Mesh(boxAt(0.48, 0.02, 0.11, 0.45, 0.79, 0.05, 0, 0.4, 0), ironMat);
  sawhorse.add(saw);
  group.add(sawhorse);

  const chipPile = new THREE.Group();
  chipPile.position.set(-0.85, 0, 2.68);
  addStaticContactShadow(chipPile, shadowTex, 1.0, 0.9, 0.38, 0.018);
  const chips: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 9; c++) {
    const chip = new THREE.DodecahedronGeometry(0.09 + (c % 3) * 0.02, 0);
    chip.scale(1, 0.4, 1);
    chip.rotateY(c * 1.3);
    chip.translate(
      -0.28 + ((c * 5) % 5) * 0.14,
      0.06 + (c % 3) * 0.05,
      -0.18 + ((c * 3) % 4) * 0.12,
    );
    chips.push(chip);
  }
  chipPile.add(new THREE.Mesh(mergeGeometries(chips, false)!, chipMat));
  group.add(chipPile);

  // 3. Hanging shingle sign — carved pinecone disc on an iron bracket by the west door
  const shingleBracket = new THREE.Group();
  shingleBracket.position.set(-2.92, 0, 1.05);
  const bracketArm = new THREE.Mesh(boxAt(0.34, 0.05, 0.05, -0.2, 2.62, 0), ironMat);
  const bracketPost = new THREE.Mesh(boxAt(0.05, 0.5, 0.05, -0.02, 2.42, 0), ironMat);
  shingleBracket.add(bracketArm, bracketPost);
  const shingleHanger = new THREE.Mesh(cylAt(0.012, 0.012, 0.22, -0.32, 2.5, 0), ironMat);
  shingleBracket.add(shingleHanger);
  const shingleDisc = new THREE.Mesh(cylAt(0.26, 0.26, 0.05, -0.32, 2.28, 0, 0, Math.PI / 2, 14), plankDarkMat);
  shingleDisc.castShadow = true;
  shingleBracket.add(shingleDisc);
  const pineconeCore = new THREE.Mesh(cylAt(0.055, 0.11, 0.22, -0.36, 2.28, 0, 0, Math.PI / 2, 8), barkMat);
  shingleBracket.add(pineconeCore);
  const pineconeScales: THREE.Mesh[] = [];
  for (let s = 0; s < 4; s++) {
    const scale = new THREE.Mesh(boxAt(0.02, 0.045, 0.12, -0.375, 2.2 + s * 0.05, 0, 0, 0, 0.5), plankDarkMat);
    shingleBracket.add(scale);
    pineconeScales.push(scale);
  }
  hangToSwingPivot(
    shingleBracket,
    new THREE.Vector3(-0.32, 2.56, 0),
    [shingleHanger, shingleDisc, pineconeCore, ...pineconeScales],
    { ampX: 0.028, ampZ: 0.018, speed: 1.15, phase: 3.1 },
  );
  group.add(shingleBracket);

  // 4. Wheelbarrow leaning on the west gable, north of the firewood rack
  const barrow = new THREE.Group();
  barrow.position.set(-2.85, 0, -2.28);
  barrow.rotation.y = 0.5;
  addStaticContactShadow(barrow, shadowTex, 1.15, 0.85, 0.4, 0.018);
  const barrowTray = new THREE.Mesh(boxAt(0.58, 0.22, 0.4, 0, 0.35, 0, 0, 0, 0), plankMat);
  barrowTray.castShadow = true;
  const barrowLipA = new THREE.Mesh(boxAt(0.62, 0.05, 0.44, 0, 0.47, 0), plankDarkMat);
  const barrowLegs = new THREE.Group();
  for (const [lx, lz] of [
    [0.18, 0.13],
    [0.18, -0.13],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(boxAt(0.05, 0.26, 0.05, lx, 0.13, lz), plankDarkMat);
    barrowLegs.add(leg);
  }
  const barrowHandles = new THREE.Mesh(
    mergeGeometries(
      [
        boxAt(0.62, 0.05, 0.05, 0.24, 0.31, 0.15, 0, 0, -0.12),
        boxAt(0.62, 0.05, 0.05, 0.24, 0.31, -0.15, 0, 0, -0.12),
      ],
      false,
    )!,
    plankDarkMat,
  );
  const barrowWheel = new THREE.Mesh(cylAt(0.16, 0.16, 0.06, -0.38, 0.16, 0, Math.PI / 2, 0, 12), plankDarkMat);
  barrowWheel.castShadow = true;
  const barrowWheelHub = new THREE.Mesh(cylAt(0.045, 0.045, 0.09, -0.38, 0.16, 0, Math.PI / 2, 0, 8), ironMat);
  barrow.add(barrowTray, barrowLipA, barrowLegs, barrowHandles, barrowWheel, barrowWheelHub);
  group.add(barrow);

  return group;
}

/**
 * 5. Sunbeam Greenhouse (Mina) at (14.3, 0, 1.7) (BOX_OBSTACLES minX:10.8, maxX:17.8, minZ:-1.8, maxZ:5.2).
 *
 * Building-architecture audit Phase A — "Sunbeam Conservatory" rebuild (visual only; the reserved
 * plot, the exterior door interactable at (10.15, 3.2) and the herb-planter prop are unchanged):
 * - Panelized structural glazing: per-face merged bar grids (stiles + transom + base/head rails)
 *   on all four glass faces, glazing bars + collar bars on both roof slopes, raked gable framing
 *   with king posts (the roof is the largest surface at the 28° camera — it now reads as glasswork).
 * - Working-glasshouse features: two ridge sash vents (one propped open), dwarf-wall louvre vents,
 *   timber eaves boards with cedar trough gutters + iron brackets, and a downpipe feeding a cedar
 *   rain barrel on the north-west corner (inside the plot, off the door approach).
 * - Layered stone dwarf wall: three coursed bands, stepped corner quoins, chamfered coping.
 * - One entrance only: a gabled timber vestibule wraps the real west doorway (group-local
 *   x -2.77, z 1.5); the old decoy entry frame at local (-2.85, z 0) is deleted. The separate
 *   doorway dressing (leaf, lantern, sign, step) is mounted by NeighborhoodCanvas at the glass line.
 * - Interior-faithful furniture read through the glass, mirroring greenhouseInterior.ts after the
 *   door-side reconciliation: trestle potting bench (N), growing shelf (E), worktable (S), water
 *   barrel (NE) — every piece legs-grounded (the old floating 3.9 × 3.5 bench slab is gone).
 * - Gardener's yard: staging shelf with seed trays + copper can, propped cold frame, tool rack,
 *   two herb beds, vitrex climbers on the vestibule posts. All props stay inside the reserved
 *   plot and carry contact shadows.
 */
export function buildStorybookGreenhouse(ctx: BuildingBuildContext): THREE.Group {
  const { palette, shadowTex, windowMaterials } = ctx;
  const group = new THREE.Group();
  // WP-B4: mount re-centers the grown glass in the enlarged plot; the west
  // plot edge and the world door positions (approach/exit/interactable) hold.
  group.position.set(14.6, 0, 2.38);

  addStaticContactShadow(group, shadowTex, 7.2, 6.8, 0.42, 0.018);

  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.88, 0.02);
  const darkStoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02);
  const curbMat = palette.standard(STORYBOOK_PALETTE.limestoneCurb, 0.84, 0.02);
  const creamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02);
  const woodMat = palette.standard('#EAE0CA', 0.72, 0.04);
  const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.76, 0.04);
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.78, 0.04);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.42, 0.72);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.28, 0.8);
  const potMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.44, 0.04);
  const leafMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.84, 0.0);
  const soilMat = palette.standard('#5B4635', 0.9, 0.0);
  const copperMat = palette.standard('#A8663B', 0.34, 0.78);
  const linenMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.88, 0.01, { mapSet: 'fabric' });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#D2ECEB',
    roughness: 0.12,
    metalness: 0.1,
    envMapIntensity: 0.9,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const addMerged = (
    parts: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow = false,
  ): THREE.Mesh => {
    const merged = mergeGeometries(parts, false) ?? parts[0];
    if (merged !== parts[0]) for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    group.add(mesh);
    return mesh;
  };

  // Enlarged Victorian Conservatory envelope (strictly within local [-3.5..+3.5]):
  // WP-B4: glass 7.0 x 6.2 (west face x -3.5, east x +3.5, north -3.48, south +2.72);
  // the west doorway keeps its world position (10.15, 3.2).
  // Envelope faces come from the exported GREENHOUSE_GLASS_ENVELOPE contract record;
  // the center is DERIVED from the envelope so an envelope edit can never desync it.
  const { westX, eastX, northZ, southZ } = GREENHOUSE_GLASS_ENVELOPE;
  const cx = (westX + eastX) / 2;
  const cz = (northZ + southZ) / 2;
  const glassW = eastX - westX;
  const glassD = southZ - northZ;
  const halfRoofW = 3.58;

  // ---------------------------------------------------------------------
  // 1. Layered stone dwarf wall: three coursed bands + chamfered coping
  //    + stepped corner quoins + one louvre vent panel per side
  // ---------------------------------------------------------------------
  const dwarfCourses: Array<{ h: number; y: number; w: number; d: number; mat: THREE.Material }> = [
    { h: 0.34, y: 0.17, w: glassW + 0.06, d: glassD + 0.08, mat: stoneMat },
    { h: 0.3, y: 0.49, w: glassW + 0.02, d: glassD + 0.04, mat: darkStoneMat },
    { h: 0.24, y: 0.76, w: glassW + 0.1, d: glassD + 0.12, mat: stoneMat },
  ];
  let dwarfIndex = 0;
  for (const c of dwarfCourses) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), c.mat);
    mesh.position.set(cx, c.y, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (dwarfIndex === 0) {
      // WP-A dimensional contract: tag the lowest dwarf course so the contract
      // test can verify the built glass envelope against GREENHOUSE_GLASS_ENVELOPE.
      // Pure data — no visual effect.
      mesh.userData.exteriorGlassEnvelope = { width: c.w, depth: c.d, centerX: cx, centerZ: cz };
    }
    dwarfIndex += 1;
    group.add(mesh);
  }
  const copingBase = new THREE.Mesh(new THREE.BoxGeometry(glassW + 0.22, 0.08, glassD + 0.24), curbMat);
  copingBase.position.set(cx, 0.92, cz);
  const copingTop = new THREE.Mesh(new THREE.BoxGeometry(glassW + 0.1, 0.06, glassD + 0.12), curbMat);
  copingTop.position.set(cx, 0.955, cz);
  group.add(copingBase, copingTop);

  const quoins: THREE.BufferGeometry[] = [];
  for (const qx of [westX + 0.04, eastX - 0.04]) {
    for (const qz of [northZ + 0.04, southZ - 0.04]) {
      quoins.push(boxAt(0.36, 0.44, 0.36, qx, 0.26, qz));
      quoins.push(boxAt(0.32, 0.4, 0.32, qx, 0.68, qz));
    }
  }
  addMerged(quoins, darkStoneMat, true);

  // Louvre vent panels
  const louvreSpots: Array<{ x: number; z: number; rotY: number }> = [
    { x: cx + 1.15, z: northZ - 0.02, rotY: 0 },
    { x: cx - 1.15, z: southZ + 0.02, rotY: 0 },
    { x: eastX + 0.02, z: cz, rotY: Math.PI / 2 },
    { x: westX - 0.02, z: -0.9, rotY: Math.PI / 2 },
  ];
  const louvreBoxes: THREE.BufferGeometry[] = [];
  const louvreSlats: THREE.BufferGeometry[] = [];
  for (const s of louvreSpots) {
    for (let i = 0; i < 4; i++) {
      const ly = 0.36 + i * 0.11;
      if (s.rotY === 0) {
        louvreSlats.push(boxAt(0.48, 0.035, 0.1, s.x, ly, s.z, 0, 0, 0.42));
      } else {
        louvreSlats.push(boxAt(0.1, 0.035, 0.48, s.x, ly, s.z, 0.42, 0, 0));
      }
    }
    louvreBoxes.push(
      s.rotY === 0
        ? boxAt(0.56, 0.5, 0.08, s.x, 0.52, s.z)
        : boxAt(0.08, 0.5, 0.56, s.x, 0.52, s.z),
    );
  }
  addMerged(louvreBoxes, darkStoneMat);
  addMerged(louvreSlats, cedarDarkMat);

  // ---------------------------------------------------------------------
  // 2. Glass enclosure, pitched roof & raised Victorian clerestory lantern
  // ---------------------------------------------------------------------
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(glassW - 0.06, 2.25, glassD - 0.08), glassMat);
  glassBox.position.set(cx, 2.08, cz);
  group.add(glassBox);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-halfRoofW, 0);
  roofShape.lineTo(halfRoofW, 0);
  roofShape.lineTo(0, 1.72);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: glassD + 0.16, bevelEnabled: false });
  roofGeo.translate(cx, 0, cz - (glassD + 0.16) / 2);
  const roofGlass = new THREE.Mesh(roofGeo, glassMat);
  roofGlass.position.y = 3.2;
  group.add(roofGlass);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, glassD + 0.32), woodMat);
  ridge.position.set(cx, 4.92, cz);
  ridge.castShadow = true;
  group.add(ridge);

  // Raised Victorian Clerestory Monitor Lantern straddling the center ridge
  const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 2.55), glassMat);
  lanternGlass.position.set(cx, 5.0, cz);
  group.add(lanternGlass);
  const lanternBars: THREE.BufferGeometry[] = [
    boxAt(1.48, 0.08, 2.62, cx, 4.74, cz),
    boxAt(1.48, 0.08, 2.62, cx, 5.26, cz),
  ];
  for (const lz of [-1.26, -0.42, 0.42, 1.26]) {
    lanternBars.push(boxAt(0.08, 0.54, 0.08, cx - 0.7, 5.0, cz + lz));
    lanternBars.push(boxAt(0.08, 0.54, 0.08, cx + 0.7, 5.0, cz + lz));
  }
  const lanternCapShape = new THREE.Shape();
  lanternCapShape.moveTo(-0.82, 0);
  lanternCapShape.lineTo(0.82, 0);
  lanternCapShape.lineTo(0, 0.48);
  lanternCapShape.closePath();
  const lanternCapGeo = new THREE.ExtrudeGeometry(lanternCapShape, { depth: 2.74, bevelEnabled: false });
  lanternCapGeo.translate(cx, 5.28, cz - 1.37);
  group.add(new THREE.Mesh(lanternCapGeo, glassMat));
  const lanternRidge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 2.86), woodMat);
  lanternRidge.position.set(cx, 5.76, cz);
  lanternRidge.castShadow = true;
  group.add(lanternRidge);
  addMerged(lanternBars, woodMat, true);

  // Panelized structural glazing — per-face merged bar grids
  const northBars: THREE.BufferGeometry[] = [];
  const southBars: THREE.BufferGeometry[] = [];
  const eastBars: THREE.BufferGeometry[] = [];
  const westBars: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= 5; i++) {
    const bx = westX + (i / 5) * glassW;
    northBars.push(boxAt(0.08, 2.25, 0.09, bx, 2.08, northZ + 0.02));
    southBars.push(boxAt(0.08, 2.25, 0.09, bx, 2.08, southZ - 0.02));
  }
  for (let i = 0; i <= 5; i++) {
    const bz = northZ + (i / 5) * glassD;
    eastBars.push(boxAt(0.09, 2.25, 0.08, eastX, 2.08, bz));
  }
  // West face carries the doorway at group-local z 0.18..1.46 (WP-B4: the door
  // keeps its world position (10.15, 3.2) while the mount re-centers)
  for (const bz of [-3.3, -2.2, -1.1, 0.0, 2.1]) {
    westBars.push(boxAt(0.09, 2.25, 0.08, westX, 2.08, bz));
  }
  for (const z of [northZ + 0.02, southZ - 0.02]) {
    const bars = z < 0 ? northBars : southBars;
    bars.push(
      boxAt(glassW + 0.08, 0.09, 0.09, cx, 1.0, z),
      boxAt(glassW + 0.08, 0.09, 0.09, cx, 3.16, z),
      boxAt(glassW + 0.08, 0.08, 0.09, cx, 2.3, z),
    );
  }
  eastBars.push(
    boxAt(0.09, 0.09, glassD + 0.08, eastX, 1.0, cz),
    boxAt(0.09, 0.09, glassD + 0.08, eastX, 3.16, cz),
    boxAt(0.09, 0.08, glassD + 0.08, eastX, 2.3, cz),
  );
  // West rails split cleanly around the doorway at z 0.86..2.14
  westBars.push(
    boxAt(0.09, 0.09, 3.66, westX, 1.0, -1.65),
    boxAt(0.09, 0.09, 3.66, westX, 3.16, -1.65),
    boxAt(0.09, 0.09, 1.26, westX, 1.0, 2.09),
    boxAt(0.09, 0.09, 1.26, westX, 3.16, 2.09),
    boxAt(0.09, 0.08, 1.28, westX, 2.3, 0.82),
  );
  addMerged(northBars, woodMat, true);
  addMerged(southBars, woodMat, true);
  addMerged(eastBars, woodMat, true);
  addMerged(westBars, woodMat, true);

  // Corner posts
  const cornerPosts: THREE.BufferGeometry[] = [];
  for (const px of [westX + 0.03, eastX - 0.03]) {
    for (const pz of [northZ + 0.04, southZ - 0.04]) {
      cornerPosts.push(boxAt(0.16, 2.34, 0.16, px, 2.08, pz));
    }
  }
  addMerged(cornerPosts, woodMat, true);

  // Roof glazing bars + collar purlins on both slopes
  const pitch = Math.atan2(1.72, halfRoofW);
  const slopeLen = Math.hypot(halfRoofW, 1.72) + 0.12;
  const eastRoofBars: THREE.BufferGeometry[] = [];
  const westRoofBars: THREE.BufferGeometry[] = [];
  for (const bz of [-2.25, -1.15, -0.06, 1.03, 2.13]) {
    eastRoofBars.push(boxAt(slopeLen, 0.075, 0.09, cx + halfRoofW * 0.5, 4.08, bz, 0, 0, -pitch));
    westRoofBars.push(boxAt(slopeLen, 0.075, 0.09, cx - halfRoofW * 0.5, 4.08, bz, 0, 0, pitch));
  }
  for (const rx of [1.05, 2.1]) {
    const ry = 4.92 - (rx / halfRoofW) * 1.72 + 0.05;
    eastRoofBars.push(boxAt(0.07, 0.09, glassD, cx + rx, ry, cz));
    westRoofBars.push(boxAt(0.07, 0.09, glassD, cx - rx, ry, cz));
  }
  addMerged(eastRoofBars, woodMat, true);
  addMerged(westRoofBars, woodMat, true);

  // Raked gable framing (north & south)
  const gableFraming: THREE.BufferGeometry[] = [];
  for (const gz of [northZ - 0.06, southZ + 0.06]) {
    gableFraming.push(
      boxAt(slopeLen, 0.08, 0.09, cx + halfRoofW * 0.5, 4.08, gz, 0, 0, -pitch),
      boxAt(slopeLen, 0.08, 0.09, cx - halfRoofW * 0.5, 4.08, gz, 0, 0, pitch),
      boxAt(0.09, 1.5, 0.09, cx, 4.18, gz),
      boxAt(glassW - 0.7, 0.08, 0.09, cx, 3.47, gz),
    );
  }
  addMerged(gableFraming, woodMat, true);

  // Two ridge sash ventilators on the east slope
  for (const [vz, open] of [
    [cz + 1.8, false],
    [cz - 1.8, true],
  ] as Array<[number, boolean]>) {
    const vy = 4.92 - (0.5 / halfRoofW) * 1.72;
    const ventFrame: THREE.BufferGeometry[] = [
      boxAt(0.62, 0.06, 0.74, cx + 0.5, vy + 0.05, vz, 0, 0, -pitch),
      boxAt(0.5, 0.05, 0.1, cx + 0.5, vy + 0.05, vz - 0.32, 0, 0, -pitch),
      boxAt(0.5, 0.05, 0.1, cx + 0.5, vy + 0.05, vz + 0.32, 0, 0, -pitch),
    ];
    addMerged(ventFrame, cedarDarkMat, true);
    const ventGlass = new THREE.Mesh(
      open
        ? boxAt(0.52, 0.03, 0.58, cx + 0.57, vy + 0.16, vz, 0, 0, -pitch - 0.42)
        : boxAt(0.52, 0.03, 0.58, cx + 0.5, vy + 0.03, vz, 0, 0, -pitch),
      glassMat,
    );
    group.add(ventGlass);
    if (open) {
      group.add(new THREE.Mesh(boxAt(0.05, 0.05, 0.34, cx + 0.67, vy + 0.22, vz + 0.18, 0, 0, 0.9), cedarMat));
    }
  }

  // Turned gable finials at both apexes
  const finialSpires: THREE.BufferGeometry[] = [];
  const finialBalls: THREE.BufferGeometry[] = [];
  for (const gz of [northZ - 0.08, southZ + 0.08]) {
    finialSpires.push(cylAt(0.05, 0.09, 0.42, cx, 5.12, gz));
    const ball = new THREE.SphereGeometry(0.08, 8, 8);
    ball.translate(cx, 5.36, gz);
    finialBalls.push(ball);
  }
  addMerged(finialSpires, woodMat);
  addMerged(finialBalls, brassMat);

  // Timber eaves boards + cedar trough gutters + iron brackets
  const eavesParts: THREE.BufferGeometry[] = [];
  const troughParts: THREE.BufferGeometry[] = [];
  const brackets: THREE.BufferGeometry[] = [];
  for (const [ex, sx] of [
    [westX - 0.14, -1],
    [eastX + 0.14, 1],
  ]) {
    eavesParts.push(boxAt(0.16, 0.15, glassD + 0.36, ex, 3.13, cz));
    troughParts.push(boxAt(0.14, 0.1, glassD + 0.3, ex + sx * 0.02, 3.2, cz));
    for (const bz of [-2.1, 0, 2.0]) {
      brackets.push(boxAt(0.12, 0.03, 0.05, ex - sx * 0.04, 3.13, bz));
      brackets.push(boxAt(0.03, 0.14, 0.05, ex + sx * 0.02, 3.18, bz));
    }
  }
  addMerged(eavesParts, cedarMat, true);
  addMerged(troughParts, cedarDarkMat, true);
  addMerged(brackets, ironMat);

  // Downpipe from west trough north end into rain barrel (tucked inside plot minZ = -3.5)
  const pipe = new THREE.Mesh(cylAt(0.04, 0.04, 2.15, -2.92, 2.02, -2.94), ironMat);
  pipe.castShadow = true;
  const pipeElbow = new THREE.Mesh(cylAt(0.045, 0.045, 0.3, -2.84, 0.92, -3.02, 0, 0.9), ironMat);
  group.add(pipe, pipeElbow);

  const rainBarrel = new THREE.Group();
  rainBarrel.position.set(-2.68, 0, -3.12);
  addStaticContactShadow(rainBarrel, shadowTex, 1.0, 1.0, 0.4, 0.018);
  const rbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.76, 12), cedarDarkMat);
  rbBody.position.y = 0.38;
  rbBody.castShadow = true;
  rainBarrel.add(rbBody);
  const rbBands: THREE.BufferGeometry[] = [];
  for (const by of [0.14, 0.6]) {
    const band = new THREE.TorusGeometry(0.305, 0.022, 6, 14);
    band.rotateX(Math.PI / 2);
    band.translate(0, by, 0);
    rbBands.push(band);
  }
  rainBarrel.add(new THREE.Mesh(mergeGeometries(rbBands, false)!, ironMat));
  const rbWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.05, 12),
    palette.standard('#6E93A8', 0.3, 0.08),
  );
  rbWater.position.y = 0.7;
  rainBarrel.add(rbWater);
  group.add(rainBarrel);

  // ---------------------------------------------------------------------
  // 3. Entrance vestibule wrapping the pinned west doorway (local x -2.77, z 1.5)
  // ---------------------------------------------------------------------
  const vestibuleWood: THREE.BufferGeometry[] = [];
  const vestibulePads: THREE.BufferGeometry[] = [];
  for (const vz of [0.62, 2.38]) {
    vestibulePads.push(boxAt(0.34, 0.14, 0.34, -3.29, 0.07, vz));
    vestibuleWood.push(boxAt(0.16, 2.3, 0.16, -3.29, 1.29, vz));
    vestibuleWood.push(boxAt(0.12, 2.3, 0.12, -2.84, 1.29, vz));
  }
  vestibuleWood.push(
    boxAt(0.14, 0.16, 1.98, -3.29, 2.5, 1.5),
    boxAt(0.12, 0.14, 1.98, -2.84, 2.49, 1.5),
  );
  addMerged(vestibulePads, darkStoneMat);
  addMerged(vestibuleWood, cedarDarkMat, true);

  const porchPitch = Math.atan2(0.45, 0.85);
  const porchShape = new THREE.Shape();
  porchShape.moveTo(-0.85, 0);
  porchShape.lineTo(0.85, 0);
  porchShape.lineTo(0, 0.45);
  porchShape.closePath();
  for (const gx of [-3.5, -2.8]) {
    const gableGeo = new THREE.ExtrudeGeometry(porchShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    gableGeo.translate(0, 0, 0);
    const gable = new THREE.Mesh(gableGeo, creamMat);
    gable.rotation.y = Math.PI / 2;
    gable.position.set(gx, 2.5, 1.5);
    group.add(gable);
  }
  const porchRidge = new THREE.Mesh(boxAt(0.8, 0.09, 0.11, -3.15, 2.95, 1.5), cedarDarkMat);
  porchRidge.castShadow = true;
  group.add(porchRidge);
  const porchWood: THREE.BufferGeometry[] = [];
  for (const px of [-3.3, -3.0]) {
    porchWood.push(
      boxAt(0.08, 0.06, 1.02, px, 2.72, 1.07, porchPitch, 0, 0),
      boxAt(0.08, 0.06, 1.02, px, 2.72, 1.93, -porchPitch, 0, 0),
    );
  }
  porchWood.push(
    boxAt(0.82, 0.04, 1.0, -3.15, 2.79, 1.06, porchPitch, 0, 0),
    boxAt(0.82, 0.04, 1.0, -3.15, 2.79, 1.94, -porchPitch, 0, 0),
  );
  addMerged(porchWood, woodMat, true);
  const porchFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.26, 8), woodMat);
  porchFinial.position.set(-3.58, 3.06, 1.5);
  group.add(porchFinial);

  const thermoBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.04), linenMat);
  thermoBoard.position.set(-3.29, 1.72, 0.5);
  const thermoDial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), brassMat);
  thermoDial.rotation.x = Math.PI / 2;
  thermoDial.position.set(-3.29, 1.8, 0.47);
  group.add(thermoBoard, thermoDial);

  const vineStems: THREE.BufferGeometry[] = [];
  const vineLeaves: THREE.BufferGeometry[] = [];
  const vineBlooms: THREE.BufferGeometry[] = [];
  const vineCenters: THREE.BufferGeometry[] = [];
  for (const pz of [0.62, 2.36]) {
    vineStems.push(cylAt(0.018, 0.024, 1.55, -3.28, 1.18, pz, 0, 0.05, 5));
  }
  const vineSpots: Array<[number, number, number]> = [
    [-3.22, 0.55, 0.66],
    [-3.32, 0.95, 0.56],
    [-3.24, 1.35, 0.68],
    [-3.34, 1.75, 0.58],
    [-3.22, 0.6, 2.32],
    [-3.32, 1.0, 2.42],
    [-3.24, 1.4, 2.3],
    [-3.34, 1.8, 2.4],
  ];
  for (let i = 0; i < vineSpots.length; i++) {
    const [vx, vy, vz] = vineSpots[i];
    for (const side of [-1, 1]) {
      const leaf = new THREE.ConeGeometry(0.042, 0.12, 4);
      leaf.scale(1.05, 1.0, 0.25);
      leaf.rotateX(1.0);
      leaf.rotateY(i * 0.8 + side * 0.7);
      leaf.translate(vx - 0.03, vy, vz + side * 0.04);
      vineLeaves.push(leaf);
    }
  }
  for (const [vx, vy, vz] of [
    [-3.34, 0.98, 0.6],
    [-3.35, 1.48, 0.64],
    [-3.34, 1.12, 2.38],
    [-3.35, 1.62, 2.34],
  ]) {
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const petal = new THREE.SphereGeometry(0.032, 5, 4);
      petal.scale(1.0, 0.42, 1.25);
      petal.rotateZ(1.2);
      petal.rotateX(pa);
      petal.translate(vx - 0.02, vy + Math.sin(pa) * 0.024, vz + Math.cos(pa) * 0.024);
      vineBlooms.push(petal);
    }
    const eye = new THREE.SphereGeometry(0.018, 5, 4);
    eye.translate(vx - 0.03, vy, vz);
    vineCenters.push(eye);
  }
  addMerged(vineStems, cedarDarkMat);
  addMerged(vineLeaves, leafMat);
  addMerged(vineBlooms, palette.standard(STORYBOOK_PALETTE.petalRose, 0.6, 0.02));
  addMerged(vineCenters, palette.standard(STORYBOOK_PALETTE.petalMarigold, 0.55, 0.03));

  // ---------------------------------------------------------------------
  // 4. Interior-faithful conservatory furniture read through the glass
  //    (potting hall NW, central lattice trellis, cistern NE, 3m propagation shelf E, worktable S)
  // ---------------------------------------------------------------------
  const benchWood: THREE.BufferGeometry[] = [
    boxAt(1.85, 0.09, 0.78, -1.65, 0.86, -2.25),
    boxAt(1.85, 0.5, 0.06, -1.65, 0.56, -1.89),
    boxAt(0.12, 0.86, 0.12, -2.47, 0.43, -2.25),
    boxAt(0.12, 0.86, 0.12, -0.83, 0.43, -2.25),
    boxAt(1.6, 0.05, 0.6, -1.65, 0.3, -2.25),
  ];
  // Central conservatory lattice partition visible inside the glass
  benchWood.push(
    boxAt(0.14, 2.25, 0.14, -0.35, 1.15, -2.6),
    boxAt(0.14, 2.25, 0.14, -0.35, 1.15, -1.1),
    boxAt(0.14, 0.12, 1.65, -0.35, 2.24, -1.85),
    boxAt(0.08, 0.07, 1.5, -0.35, 1.45, -1.85),
  );
  addMerged(benchWood, cedarMat, true);
  const benchSoilBag = new THREE.Mesh(cylAt(0.17, 0.13, 0.34, -1.3, 1.07, -2.35, 0, 0.16), linenMat);
  benchSoilBag.castShadow = true;
  const benchPotStack: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) benchPotStack.push(cylAt(0.11, 0.08, 0.13, -1.0, 0.99 + i * 0.065, -2.13, 0, 0, 9));
  group.add(benchSoilBag);
  addMerged(benchPotStack, potMat);

  // Growing shelf (east wall at x = 2.86)
  const shelfWood: THREE.BufferGeometry[] = [
    boxAt(0.68, 0.07, 3.1, 2.86, 0.92, 0.0),
    boxAt(0.62, 0.06, 3.1, 2.86, 0.34, 0.0),
    boxAt(0.58, 0.28, 0.09, 2.86, 0.63, -1.35),
    boxAt(0.58, 0.28, 0.09, 2.86, 0.63, 0.0),
    boxAt(0.58, 0.28, 0.09, 2.86, 0.63, 1.35),
    boxAt(0.4, 0.05, 1.9, 3.05, 1.72, 0.05),
  ];
  addMerged(shelfWood, cedarMat, true);
  const shelfJars: THREE.BufferGeometry[] = [];
  for (const jz of [-0.55, -0.25, 0.55]) shelfJars.push(cylAt(0.07, 0.07, 0.18, 3.05, 1.84, jz, 0, 0, 8));
  addMerged(shelfJars, linenMat);

  // Worktable (south wall) + field notebook + tea cup
  const tableWood: THREE.BufferGeometry[] = [
    boxAt(2.1, 0.08, 0.82, 0.25, 0.8, 2.2),
    boxAt(0.11, 0.8, 0.11, -0.68, 0.4, 2.2),
    boxAt(0.11, 0.8, 0.11, 1.18, 0.4, 2.2),
  ];
  addMerged(tableWood, cedarMat, true);
  const notePages = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.26), linenMat);
  notePages.position.set(-0.35, 0.86, 2.25);
  notePages.rotation.y = 0.35;
  const teaCup = new THREE.Mesh(cylAt(0.055, 0.042, 0.075, 0.32, 0.89, 2.34), linenMat);
  group.add(notePages, teaCup);

  // Water cistern (north-east bay)
  const waterBarrel = new THREE.Group();
  waterBarrel.position.set(2.25, 0, -2.25);
  addStaticContactShadow(waterBarrel, shadowTex, 1.0, 1.0, 0.42, 0.018);
  const wbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.78, 12), cedarDarkMat);
  wbBody.position.y = 0.39;
  wbBody.castShadow = true;
  waterBarrel.add(wbBody);
  const wbBands: THREE.BufferGeometry[] = [];
  for (const by of [0.14, 0.42, 0.68]) {
    const band = new THREE.TorusGeometry(0.315, 0.022, 6, 14);
    band.rotateX(Math.PI / 2);
    band.translate(0, by, 0);
    wbBands.push(band);
  }
  waterBarrel.add(new THREE.Mesh(mergeGeometries(wbBands, false)!, ironMat));
  group.add(waterBarrel);

  // Six potted blooms redistributed onto the east shelf and south worktable
  const potColors = ['#E77C7C', '#F2BE54', '#9E8CE0', '#7BC490', '#F097A5', '#82BBE0'];
  const bloomPotGeos: THREE.BufferGeometry[] = [];
  const bloomLeafGeos: THREE.BufferGeometry[] = [];
  const bloomHeadGeos: THREE.BufferGeometry[] = [];
  const bloomSpots: Array<[number, number, number]> = [
    [2.86, 1.09, -0.95],
    [2.86, 1.09, 0.0],
    [2.86, 1.09, 0.95],
    [-0.35, 0.97, 2.18],
    [0.25, 0.97, 2.16],
    [0.85, 0.97, 2.22],
  ];
  const paintGeo = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const count = (g.getAttribute('position') as THREE.BufferAttribute).count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };
  for (let i = 0; i < 6; i++) {
    const [px, py, pz] = bloomSpots[i];
    bloomPotGeos.push(cylAt(0.24, 0.18, 0.34, px, py, pz, 0, 0, 8));
    const leaf = new THREE.DodecahedronGeometry(0.26, 0);
    leaf.translate(px, py + 0.28, pz);
    bloomLeafGeos.push(leaf);
    const head = new THREE.DodecahedronGeometry(0.16, 0);
    head.translate(px + 0.08, py + 0.48, pz);
    paintGeo(head, potColors[i]);
    bloomHeadGeos.push(head);
  }
  addMerged(bloomPotGeos, potMat);
  addMerged(bloomLeafGeos, leafMat);
  addMerged(
    bloomHeadGeos,
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.74, metalness: 0.02 }),
  );

  // Warm conservatory pendant hung from the clerestory lantern ridge
  const pendantCord = new THREE.Mesh(cylAt(0.014, 0.014, 1.95, cx, 4.45, cz), ironMat);
  const warmBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({
      color: '#FFF1BD',
      emissive: '#FFB347',
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  warmBulb.position.set(cx, 3.48, cz);
  windowMaterials.push(warmBulb.material);
  group.add(pendantCord, warmBulb);

  // ---------------------------------------------------------------------
  // 5. Gardener's yard (strictly inside plot x in [-3.45..+3.45], z in [-3.45..+3.45])
  // ---------------------------------------------------------------------
  // Staging shelf tucked against the south-west dwarf wall apron
  const staging = new THREE.Group();
  staging.position.set(-0.45, 0, 3.08);
  addStaticContactShadow(staging, shadowTex, 1.9, 0.85, 0.4, 0.018);
  const stagingWood: THREE.BufferGeometry[] = [
    boxAt(1.65, 0.07, 0.48, 0, 0.78, 0),
    boxAt(0.08, 0.74, 0.08, -0.72, 0.39, -0.17),
    boxAt(0.08, 0.74, 0.08, 0.72, 0.39, -0.17),
    boxAt(0.08, 0.74, 0.08, -0.72, 0.39, 0.17),
    boxAt(0.08, 0.74, 0.08, 0.72, 0.39, 0.17),
    boxAt(1.45, 0.05, 0.4, 0, 0.28, 0),
  ];
  const stagingWoodMesh = new THREE.Mesh(mergeGeometries(stagingWood, false)!, cedarMat);
  stagingWoodMesh.castShadow = true;
  staging.add(stagingWoodMesh);
  const stagingPotGeos: THREE.BufferGeometry[] = [];
  for (const px of [-0.52, -0.22, 0.48]) stagingPotGeos.push(cylAt(0.13, 0.1, 0.2, px, 0.92, -0.08, 0, 0, 9));
  const stagingPotsMesh = new THREE.Mesh(mergeGeometries(stagingPotGeos, false)!, potMat);
  stagingPotsMesh.castShadow = true;
  staging.add(stagingPotsMesh);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.26), cedarDarkMat);
  tray.position.set(0.12, 0.86, 0.09);
  staging.add(tray);
  const trayCells: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 4; c++) trayCells.push(boxAt(0.08, 0.05, 0.08, -0.01 + (c % 2) * 0.11, 0.92, 0.04 + Math.floor(c / 2) * 0.1));
  const trayCellsMesh = new THREE.Mesh(mergeGeometries(trayCells, false)!, soilMat);
  staging.add(trayCellsMesh);
  const canBody = new THREE.Mesh(cylAt(0.11, 0.09, 0.2, -0.02, 0.92, -0.14, 0, 0, 9), copperMat);
  const canSpout = new THREE.Mesh(cylAt(0.02, 0.03, 0.2, 0.1, 0.97, -0.14, 0, 0, -0.8), copperMat);
  staging.add(canBody, canSpout);
  group.add(staging);

  // Propped cold frame snug along the south-east dwarf wall (inside z <= 3.42, x <= 3.05)
  const coldFrame = new THREE.Group();
  coldFrame.position.set(2.15, 0, 3.08);
  coldFrame.rotation.y = Math.PI / 2;
  addStaticContactShadow(coldFrame, shadowTex, 0.95, 1.65, 0.38, 0.018);
  const cfBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 1.24), cedarDarkMat);
  cfBase.position.y = 0.12;
  cfBase.castShadow = true;
  const cfSoil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 1.12), soilMat);
  cfSoil.position.y = 0.26;
  coldFrame.add(cfBase, cfSoil);
  const cfLid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.035, 1.28), glassMat);
  cfLid.position.set(-0.02, 0.44, -0.08);
  cfLid.rotation.x = 0.24;
  coldFrame.add(cfLid);
  const cfLidFrame = new THREE.Group();
  cfLidFrame.position.set(-0.02, 0.44, -0.08);
  cfLidFrame.rotation.x = 0.24;
  const cfBars: THREE.BufferGeometry[] = [
    boxAt(0.56, 0.045, 0.05, 0, 0.02, -0.3),
    boxAt(0.56, 0.045, 0.05, 0, 0.02, 0.2),
    boxAt(0.05, 0.045, 1.24, -0.27, 0.02, 0),
    boxAt(0.05, 0.045, 1.24, 0.27, 0.02, 0),
  ];
  cfLidFrame.add(new THREE.Mesh(mergeGeometries(cfBars, false)!, cedarDarkMat));
  coldFrame.add(cfLidFrame);
  const cfProp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), cedarDarkMat);
  cfProp.position.set(0, 0.32, -0.48);
  cfProp.rotation.x = 0.55;
  coldFrame.add(cfProp);
  const cfTufts: THREE.BufferGeometry[] = [];
  for (const [tx, tz] of [
    [-0.08, -0.36],
    [0.08, -0.1],
    [-0.05, 0.18],
    [0.06, 0.42],
  ] as Array<[number, number]>) {
    for (let l = 0; l < 3; l++) {
      const ang = (l / 3) * Math.PI * 2 + tx * 4;
      const blade = new THREE.ConeGeometry(0.032, 0.09, 4);
      blade.scale(1.0, 1.0, 0.28);
      blade.rotateX(0.9);
      blade.rotateY(ang);
      blade.translate(tx + Math.sin(ang) * 0.03, 0.32, tz + Math.cos(ang) * 0.03);
      cfTufts.push(blade);
    }
  }
  const cfTuftsMesh = new THREE.Mesh(mergeGeometries(cfTufts, false)!, leafMat);
  for (const g of cfTufts) g.dispose();
  coldFrame.add(cfTuftsMesh);
  group.add(coldFrame);

  // Tool rack against the north-east dwarf wall
  const rack = new THREE.Group();
  rack.position.set(2.45, 0, -2.96);
  addStaticContactShadow(rack, shadowTex, 1.1, 0.7, 0.4, 0.018);
  const rackBoard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.06), cedarDarkMat);
  rackBoard.position.y = 0.62;
  rackBoard.castShadow = true;
  rack.add(rackBoard);
  const rackWood: THREE.BufferGeometry[] = [
    boxAt(0.8, 0.05, 0.05, 0, 0.98, 0.06),
    boxAt(0.8, 0.05, 0.05, 0, 0.4, 0.06),
    cylAt(0.025, 0.025, 1.0, -0.22, 0.62, 0.1, 0.12, 0.06),
    cylAt(0.025, 0.025, 1.0, 0.18, 0.62, 0.1, 0.12, -0.08),
  ];
  rack.add(new THREE.Mesh(mergeGeometries(rackWood, false)!, cedarMat));
  const rackIron: THREE.BufferGeometry[] = [
    boxAt(0.3, 0.06, 0.04, -0.14, 0.12, 0.16),
    boxAt(0.16, 0.1, 0.03, 0.28, 0.14, 0.14, 0, 0, 0.3),
  ];
  rack.add(new THREE.Mesh(mergeGeometries(rackIron, false)!, ironMat));
  const hangCan = new THREE.Mesh(cylAt(0.09, 0.07, 0.16, 0.36, 0.86, 0.08, 0, 0, 9), copperMat);
  rack.add(hangCan);
  group.add(rack);

  // Two stone-edged herb beds tucked along the north lawn (z in [-3.43..-2.89], inside -3.5)
  const bedEdges: THREE.BufferGeometry[] = [];
  const bedSoils: THREE.BufferGeometry[] = [];
  const bedTufts: THREE.BufferGeometry[] = [];
  const bedBlooms: THREE.BufferGeometry[] = [];
  const bedCenters: THREE.BufferGeometry[] = [];
  for (const bx of [-1.25, 0.75]) {
    const bz = -3.16;
    bedEdges.push(
      boxAt(1.14, 0.16, 0.09, bx, 0.08, bz - 0.23),
      boxAt(1.14, 0.16, 0.09, bx, 0.08, bz + 0.23),
      boxAt(0.09, 0.16, 0.46, bx - 0.53, 0.08, bz),
      boxAt(0.09, 0.16, 0.46, bx + 0.53, 0.08, bz),
    );
    bedSoils.push(boxAt(1.02, 0.1, 0.4, bx, 0.09, bz));
    for (let t = 0; t < 5; t++) {
      const tx = bx - 0.38 + t * 0.19;
      const tz = bz + ((t % 2 === 0 ? 1 : -1) * 0.09);
      for (let l = 0; l < 4; l++) {
        const ang = (l / 4) * Math.PI * 2 + t * 0.7;
        const blade = new THREE.ConeGeometry(0.038, 0.125, 5);
        blade.scale(1.0, 1.0, 0.28);
        blade.rotateX(0.95);
        blade.rotateY(ang);
        blade.translate(tx + Math.sin(ang) * 0.04, 0.16, tz + Math.cos(ang) * 0.04);
        bedTufts.push(blade);
      }
    }
    for (const [ox, oz] of [
      [-0.3, 0.06],
      [0.05, -0.07],
      [0.34, 0.04],
    ] as Array<[number, number]>) {
      const fx = bx + ox;
      const fz = bz + oz;
      bedTufts.push(cylAt(0.008, 0.011, 0.13, fx, 0.2, fz, 0.06, -0.05, 5));
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + ox * 4;
        const petal = new THREE.SphereGeometry(0.022, 5, 4);
        petal.scale(1.0, 0.38, 1.3);
        petal.rotateX(-0.32);
        petal.rotateY(pa);
        petal.translate(fx + Math.sin(pa) * 0.022, 0.268, fz + Math.cos(pa) * 0.022);
        bedBlooms.push(petal);
      }
      const eye = new THREE.SphereGeometry(0.014, 5, 4);
      eye.translate(fx, 0.275, fz);
      bedCenters.push(eye);
    }
  }
  addMerged(bedEdges, stoneMat, true);
  addMerged(bedSoils, soilMat);
  addMerged(bedTufts, leafMat);
  addMerged(bedBlooms, palette.standard(STORYBOOK_PALETTE.petalMarigold, 0.6, 0.02));
  addMerged(bedCenters, palette.standard('#8C5A2B', 0.65, 0.02));

  return group;
}
