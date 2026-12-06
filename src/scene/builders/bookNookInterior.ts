import * as THREE from 'three';
import { NOOK_INTERACTABLES, NOOK_SEAT_SPOTS, getFeaturedBookForDay } from '../../game/bookNook';
import { TimePhase, WorldState } from '../../game/types';
import { getSeasonForDay } from '../../game/time';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { attachPorchSeasonLife, createPorchSeasonLife } from './porchSeasonLife';
import { addStaticContactShadow } from '../contactShadows';
import { buildCopperKettle } from './interiorKit';
import { composeProgressionVisualState } from '../../game/progressionVisuals';

/**
 * Linden Book Nook Interior Cutaway Diorama (Milestone 3 Build 8).
 *
 * Mirrors `NOOK_BOUNDS` (-4.4..4.4 x -3.3..3.3, WP-B2 trim) and the exact furniture footprints of
 * `NOOK_INTERIOR_OBSTACLES` & `NOOK_INTERACTABLES` in `src/game/bookNook.ts`.
 * North + West walls rise tall around the bookshelf wall and tea console; South + East
 * edges step down to cutaway wainscot so the isometric camera reads cleanly into the
 * paper-and-lamp-oil reading corner. The reactive layer: the tea kettle steams only on
 * days a reader's cup was poured, the open book appears beside the armchair after the
 * shelf's featured book was browsed, and the reading lamp warms the room at dusk.
 * WP-B2 R4: west (coord 0), north alcove (coord 0), east bay (coord -1.45), and door
 * (coord 0) shafts pair with their exterior glazing by shared wall-line coordinates;
 * R5: nook_attic_nook implies the loft the exterior dormer + vents promise.
 */
export interface LindenBookNookInteriorRig {
  group: THREE.Group;
  hitProxies: THREE.Mesh[];
  /** Warm reading-lamp light near the armchair (dusk fallback). */
  readingLampLight: THREE.PointLight;
  /** Tea steam group above the kettle — visible only when a cup was poured today. */
  teaSteamGroup: THREE.Group;
  /** Open book on the armchair side table — visible after browsing the featured book. */
  openBookGroup: THREE.Group;
  /**
   * Pass 23 "Reading Seasons": per-season dressing groups, all built hidden and
   * gated by `world.season` inside `update()`. Visual-only — no obstacle,
   * interactable, or the reading-armchair seat is touched.
   */
  seasonLife: {
    spring: THREE.Group;
    summer: THREE.Group;
    autumn: THREE.Group;
    winter: THREE.Group;
  };
  update(world: WorldState, phase: TimePhase, elapsed: number): void;
  dispose(): void;
}

export function buildLindenBookNookInterior(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  _options: { isSoftwareGl?: boolean } = {},
): LindenBookNookInteriorRig {
  const group = new THREE.Group();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Shared calibrated storybook materials
  const darkStoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02, { mapSet: 'stone' });
  const limestoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.88, 0.02, { mapSet: 'stone' });
  const creamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02, { mapSet: 'timber-light' });
  const plasterMat = palette.standard('#E8DEC9', 0.86, 0.02, { mapSet: 'plaster' }); // nook wall cream (matches exterior)
  const cedarDarkMat = palette.standard('#5D4438', 0.74, 0.04); // nook trim brown (matches exterior)
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04, { mapSet: 'timber-dark' });
  const doorMat = palette.standard('#7A5463', 0.7, 0.04, { mapSet: 'timber-dark' }); // awning plum, echoes the shop front
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);
  const copperMat = palette.standard('#C56B45', 0.28, 0.78);
  const linenMat = palette.standard('#F5EEE0', 0.88, 0.0, { mapSet: 'fabric' });
  const linenPlumMat = palette.standard('#7A5463', 0.82, 0.0, { mapSet: 'fabric' });
  const ceramicMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.4, 0.04);
  const mossMat = palette.standard(STORYBOOK_PALETTE.moss, 0.84, 0.0);
  const floorWoodMat = palette.standard('#B99B72', 0.82, 0.03, { mapSet: 'timber-light' });
  const rugMat = palette.standard('#A8B8A0', 0.9, 0.0, { mapSet: 'fabric' });
  const rugFringeMat = palette.standard('#E9D9B8', 0.9, 0.0);

  // Book spine colors (mirrors the outdoor book cart palette)
  const bookMats = ['#B5544A', '#4D7B64', '#5878A3', '#D69E4E', '#836391'].map((c) =>
    palette.standard(c, 0.72, 0.02),
  );

  // Per-instance dynamic materials
  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#CFE6DF',
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const shaftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFE9BC',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: '#FFF4DE',
      size: 0.04,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  // Pass 23 seasonal accents (registry-cached + one tracked translucent frost)
  const frostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAF4F1',
      roughness: 0.42,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const blossomMat = palette.standard('#F2C4CC', 0.6, 0.0);
  const sunflowerMat = palette.standard('#E9B23C', 0.72, 0.0);
  const leafAutumnMat = palette.standard('#C4762F', 0.8, 0.0);
  const leafRustMat = palette.standard('#A85030', 0.8, 0.0);
  const lampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFE8AD',
      emissive: '#FFC470',
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.04,
    }),
  );
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E8B86B',
      emissive: '#D98E3C',
      emissiveIntensity: 0.12,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FDF7EA',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const pageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F6EDD8',
      emissive: '#FFF3D6',
      emissiveIntensity: 0.06,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  const bookshopLampLight = new THREE.PointLight('#FFD79A', 0, 10.5, 1.7);
  bookshopLampLight.position.set(2.4, 2.2, 0.4);
  group.add(bookshopLampLight);

  // Reading lamp light near the armchair + ambient dusk fill
  const readingLampLight = new THREE.PointLight('#FFD9A0', 0, 12.0, 1.6);
  readingLampLight.position.set(-2.6, 1.85, 1.8);
  group.add(readingLampLight);

  // ---------------------------------------------------------------------
  // 1. Foundation plinth, zoned wood floor & reading rug
  //     (WP-B2: shell follows the trimmed 8.8 x 6.6 NOOK_BOUNDS)
  // ---------------------------------------------------------------------
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.1, 0.24, 7.0)), darkStoneMat);
  plinth.position.set(0, -0.15, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floorDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.06, 6.7)), floorWoodMat);
  floorDeck.position.set(0, -0.02, 0);
  floorDeck.receiveShadow = true;
  group.add(floorDeck);

  // Zone 3 warm parquet inlay defining the West Tea Parlor Sanctuary
  const parquetMat = palette.standard('#AD8A61', 0.78, 0.04, { mapSet: 'timber-light' });
  const parlorFloorInlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.015, 6.55)), parquetMat);
  parlorFloorInlay.position.set(-2.2, 0.008, 0);
  parlorFloorInlay.receiveShadow = true;
  group.add(parlorFloorInlay);
  const thresholdBrassStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.018, 3.3)), brassMat);
  thresholdBrassStrip.position.set(0.12, 0.01, -1.1);
  group.add(thresholdBrassStrip);

  // Oval-ish reading rug under the armchair corner
  const rug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 0.03, 22)), rugMat);
  rug.position.set(-2.4, 0.02, 1.2);
  rug.scale.set(1.05, 1.0, 0.85);
  rug.receiveShadow = true;
  group.add(rug);
  const rugRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.84, 1.84, 0.022, 22)), rugFringeMat);
  rugRim.position.set(-2.4, 0.013, 1.2);
  rugRim.scale.set(1.05, 1.0, 0.85);
  group.add(rugRim);

  const welcomeMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.025, 1.25)), rugMat);
  welcomeMat.position.set(3.75, 0.015, 0);
  welcomeMat.receiveShadow = true;
  group.add(welcomeMat);

  // ---------------------------------------------------------------------
  // 2. Room shell: tall north/west walls, cutaway south/east wainscot
  // ---------------------------------------------------------------------
  const tagShell = (obj: THREE.Object3D, side: 'N' | 'E' | 'S' | 'W', full: boolean) => {
    obj.userData.shellSide = side;
    obj.userData.shellFull = full;
  };
  const wallHeight = 2.58;
  // North wall (z = -3.3)
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.9, wallHeight, 0.16)), plasterMat);
  northWall.position.set(0, 0.8 + wallHeight / 2, -3.32);
  group.add(northWall);
  tagShell(northWall, 'N', true);
  const northWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.9, 0.72, 0.18)), cedarWarmMat);
  northWainscot.position.set(0, 0.42, -3.3);
  northWainscot.castShadow = true;
  group.add(northWainscot);
  tagShell(northWainscot, 'N', true);
  const shelfCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.9, 0.12, 0.24)), cedarDarkMat);
  shelfCrown.position.set(-2.575, 2.48, -3.22);
  group.add(shelfCrown);
  tagShell(shelfCrown, 'N', true);

  // Closed STACKS archive door on the north wall (east of the reading-alcove window)
  const stacksDoor = new THREE.Group();
  stacksDoor.position.set(1.38, 0, -3.26);
  for (const fx of [-0.5, 0.5]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 2.18, 0.15)), cedarDarkMat);
    post.position.set(fx, 1.09, 0.02);
    stacksDoor.add(post);
  }
  const stacksLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.14, 0.13, 0.17)), cedarDarkMat);
  stacksLintel.position.set(0, 2.24, 0.02);
  stacksDoor.add(stacksLintel);
  const stacksLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.96, 0.08)), doorMat);
  stacksLeaf.position.set(0, 0.99, 0.06);
  stacksLeaf.castShadow = true;
  stacksDoor.add(stacksLeaf);
  const stacksRailGeo = trackGeo(new THREE.BoxGeometry(0.8, 0.08, 0.1));
  for (const ry of [0.48, 1.28]) {
    const rail = new THREE.Mesh(stacksRailGeo, cedarDarkMat);
    rail.position.set(0, ry, 0.09);
    stacksDoor.add(rail);
  }
  const stacksKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 7)), brassMat);
  stacksKnob.position.set(-0.32, 1.02, 0.12);
  stacksDoor.add(stacksKnob);
  group.add(stacksDoor);
  tagShell(stacksDoor, 'N', true);

  // Returns stack beside the archive door
  const returnsStack = new THREE.Group();
  returnsStack.position.set(2.05, 0, -3.22);
  const slip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.015, 0.22)), linenMat);
  slip.position.set(0, 0.745, 0.02);
  slip.rotation.y = 0.3;
  returnsStack.add(slip);
  const rbA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.24, 0.14)), bookMats[0]);
  rbA.position.set(-0.03, 0.87, 0.01);
  rbA.rotation.z = 0.08;
  const rbB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.22, 0.13)), bookMats[2]);
  rbB.position.set(0.05, 0.85, 0.03);
  rbB.rotation.z = -0.14;
  returnsStack.add(rbA, rbB);
  group.add(returnsStack);
  tagShell(returnsStack, 'N', true);

  // NE Reading Loft Staircase + Upper Gallery Balustrade (WP-B2: follows the trimmed
  // shell; the top deck reads toward the implied attic hatch nook)
  const loftStair = new THREE.Group();
  loftStair.position.set(2.05, 0, -3.05);
  const treadGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.06, 0.38));
  for (let s = 0; s < 8; s++) {
    const stepMesh = new THREE.Mesh(treadGeo, cedarWarmMat);
    stepMesh.position.set(s * 0.28, 0.22 + s * 0.24, 0);
    stepMesh.castShadow = true;
    loftStair.add(stepMesh);
    if (s % 2 === 0 || s === 7) {
      const baluster = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.68, 6)), cedarDarkMat);
      baluster.position.set(s * 0.28, 0.56 + s * 0.24, 0.16);
      loftStair.add(baluster);
    }
  }
  const stringer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 0.14, 0.06)), cedarDarkMat);
  stringer.position.set(0.98, 1.0, 0.16);
  stringer.rotation.z = 0.71;
  loftStair.add(stringer);
  const stairHandrail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 0.06, 0.07)), cedarWarmMat);
  stairHandrail.position.set(0.98, 1.72, 0.16);
  stairHandrail.rotation.z = 0.71;
  loftStair.add(stairHandrail);
  const loftDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.12, 0.44)), cedarDarkMat);
  loftDeck.position.set(1.7, 2.15, 0);
  loftStair.add(loftDeck);
  group.add(loftStair);
  tagShell(loftStair, 'N', true);

  // West wall (x = -4.4) with tall reading window above the tea console.
  // WP-B2 R4: the window shaft moves to wall-line coord 0 so it pairs with the
  // exterior west core window (same centered coordinate).
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, wallHeight, 6.7)), plasterMat);
  westWall.position.set(-4.42, 0.8 + wallHeight / 2, 0);
  group.add(westWall);
  tagShell(westWall, 'W', true);
  const westWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 6.7)), cedarWarmMat);
  westWainscot.position.set(-4.4, 0.42, 0);
  westWainscot.castShadow = true;
  group.add(westWainscot);
  tagShell(westWainscot, 'W', true);
  const westWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.15, 1.55)), windowGlassMat);
  westWindow.position.set(-4.44, 1.75, 0);
  westWindow.userData.interiorWindowShaft = { facade: 'west', coord: 0, runLength: 6.6 };
  group.add(westWindow);
  tagShell(westWindow, 'W', true);
  const westWindowTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.3, 1.72)), creamMat);
  westWindowTrim.position.set(-4.42, 1.75, 0);
  group.add(westWindowTrim);
  tagShell(westWindowTrim, 'W', true);
  const westWindowMuntin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.15, 0.05)), creamMat);
  westWindowMuntin.position.set(-4.4, 1.75, 0);
  group.add(westWindowMuntin);
  tagShell(westWindowMuntin, 'W', true);
  const westSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.08, 1.78)), limestoneMat);
  westSill.position.set(-4.38, 1.14, 0);
  group.add(westSill);
  tagShell(westSill, 'W', true);

  // North reading-alcove window (WP-B2 R4): the shelf gallery ends at x -0.75 so
  // the exterior north core window (wall-line coord 0) opens onto a real light
  // shaft with a wall-hung book ledge — the audit's "reading alcove becomes a
  // true interior zone". Floor-space-free: the ledge hangs above walk height.
  const alcoveWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 1.15, 0.08)), windowGlassMat);
  alcoveWindow.position.set(0, 1.75, -3.34);
  alcoveWindow.userData.interiorWindowShaft = { facade: 'north', coord: 0, runLength: 8.8 };
  group.add(alcoveWindow);
  tagShell(alcoveWindow, 'N', true);
  const alcoveWindowTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 1.3, 0.14)), creamMat);
  alcoveWindowTrim.position.set(0, 1.75, -3.32);
  group.add(alcoveWindowTrim);
  tagShell(alcoveWindowTrim, 'N', true);
  const alcoveSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.08, 0.24)), limestoneMat);
  alcoveSill.position.set(0, 1.14, -3.28);
  group.add(alcoveSill);
  tagShell(alcoveSill, 'N', true);
  const alcoveLedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.05, 0.3)), cedarWarmMat);
  alcoveLedge.position.set(0, 0.82, -3.16);
  alcoveLedge.castShadow = true;
  group.add(alcoveLedge);
  tagShell(alcoveLedge, 'N', true);
  const alcoveLedgeBook = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.05)), bookMats[3]);
  alcoveLedgeBook.position.set(-0.22, 0.96, -3.16);
  alcoveLedgeBook.rotation.y = 0.24;
  group.add(alcoveLedgeBook);
  tagShell(alcoveLedgeBook, 'N', true);
  const alcoveLedgeMug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.04, 0.08, 8)), ceramicMat);
  alcoveLedgeMug.position.set(0.24, 0.89, -3.16);
  group.add(alcoveLedgeMug);
  tagShell(alcoveLedgeMug, 'N', true);

  // East wall (x = +4.4) — cutaway dwarf wainscot + east bay reading alcove
  // (WP-B2: the bay moves to wall-line coord -1.45, pairing with the exterior
  // east bay projection; the doorway gap at coord 0 widens to ±0.7)
  const eastWainscotNorth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 2.6)), cedarWarmMat);
  eastWainscotNorth.position.set(4.4, 0.42, -2.0);
  eastWainscotNorth.castShadow = true;
  group.add(eastWainscotNorth);
  tagShell(eastWainscotNorth, 'E', false);
  const eastWainscotSouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 2.6)), cedarWarmMat);
  eastWainscotSouth.position.set(4.4, 0.42, 2.0);
  eastWainscotSouth.castShadow = true;
  group.add(eastWainscotSouth);
  tagShell(eastWainscotSouth, 'E', false);
  const eastHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.78, 6.7)), plasterMat);
  eastHeader.position.set(4.42, 2.88, 0);
  group.add(eastHeader);
  const eastHeaderBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.16, 1.3)), cedarDarkMat);
  eastHeaderBeam.position.set(4.4, 2.15, 0);
  group.add(eastHeaderBeam);

  // East bay reading alcove (mirrors the exterior bay projection)
  const eastBay = new THREE.Group();
  eastBay.position.set(4.46, 0, -1.45);
  const eastBayBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.56, 1.7)), cedarWarmMat);
  eastBayBase.position.set(0.06, 0.28, 0);
  eastBay.add(eastBayBase);
  const eastBayCushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.07, 1.56)), rugMat);
  eastBayCushion.position.set(0.04, 0.59, 0);
  eastBay.add(eastBayCushion);
  const eastBayFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.08, 1.76)), creamMat);
  eastBayFrame.position.set(0.08, 0.74, 0);
  eastBay.add(eastBayFrame);
  for (const bz of [-0.82, 0, 0.82]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.55, 0.08)), creamMat);
    post.position.set(0.16, 1.0, bz);
    eastBay.add(post);
  }
  const eastBayGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.48, 1.62)), windowGlassMat);
  eastBayGlass.position.set(0.18, 0.98, 0);
  // WP-B2 R4 interior shaft echo: pairs with the exterior bay front pane at
  // the same east wall-line coordinate (z -1.45).
  eastBayGlass.userData.interiorWindowShaft = { facade: 'east', coord: -1.45, runLength: 6.6 };
  eastBay.add(eastBayGlass);
  const bayBook = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.05, 0.24)), bookMats[0]);
  bayBook.position.set(0.03, 0.65, -0.4);
  bayBook.rotation.y = 0.25;
  eastBay.add(bayBook);
  group.add(eastBay);
  tagShell(eastBay, 'E', false);

  // South wall (z = +3.3) — cutaway dwarf + header
  const southWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.9, 0.72, 0.18)), cedarWarmMat);
  southWainscot.position.set(0, 0.42, 3.3);
  southWainscot.castShadow = true;
  group.add(southWainscot);
  tagShell(southWainscot, 'S', false);
  const southHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.9, 0.8, 0.2)), plasterMat);
  southHeader.position.set(0, 2.88, 3.32);
  group.add(southHeader);
  const parlorSconce = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 7)), lampMat);
  parlorSconce.position.set(-2.68, 1.45, 3.22);
  group.add(parlorSconce);

  // Corner posts + ceiling beams
  const postGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.68, 0.18));
  for (const [px, pz] of [
    [-4.34, -3.24],
    [4.34, -3.24],
    [-4.34, 3.24],
    [4.34, 3.24],
  ] as Array<[number, number]>) {
    const post = new THREE.Mesh(postGeo, cedarWarmMat);
    post.position.set(px, 1.365, pz);
    post.castShadow = true;
    group.add(post);
  }
  const ceilingBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.12, 0.18)), cedarDarkMat);
  ceilingBeam.position.set(0, 2.49, -1.0);
  group.add(ceilingBeam);
  const ceilingBeamZone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 6.5)), cedarDarkMat);
  ceilingBeamZone.position.set(0.48, 2.49, 0);
  group.add(ceilingBeamZone);

  // WP-B2 R5 — implied attic representation: a boarded ceiling hatch with an
  // ajar lid, pull cord, and folded ladder rail hung on the main beam beside the
  // loft-stair top deck. The exterior north loft ridge dormer and loft vents
  // promise attic volume; this nook acknowledges it without occupying any
  // walkable floor (everything hangs above y 1.9).
  const atticNook = new THREE.Group();
  atticNook.name = 'nook_attic_nook';
  atticNook.userData.atticRepresentation = 'implied';
  const hatchFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.07, 0.9)), cedarWarmMat);
  hatchFrame.position.set(2.35, 2.42, -1.0);
  atticNook.add(hatchFrame);
  const hatchOpening = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 0.03, 0.74)), darkStoneMat);
  hatchOpening.position.set(2.35, 2.4, -1.0);
  atticNook.add(hatchOpening);
  const hatchLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.8, 0.04, 0.8)), cedarWarmMat);
  hatchLid.position.set(2.72, 2.5, -1.32);
  hatchLid.rotation.z = -0.34;
  hatchLid.rotation.y = 0.42;
  atticNook.add(hatchLid);
  const hatchCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5)), creamMat);
  hatchCord.position.set(2.6, 2.16, -1.22);
  atticNook.add(hatchCord);
  const hatchCordKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.035, 6, 5)), brassMat);
  hatchCordKnob.position.set(2.6, 1.94, -1.22);
  atticNook.add(hatchCordKnob);
  const atticLadderRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.07, 0.09)), cedarWarmMat);
  atticLadderRail.position.set(2.95, 2.32, -0.62);
  atticLadderRail.rotation.y = 0.5;
  atticNook.add(atticLadderRail);
  group.add(atticNook);

  // ---------------------------------------------------------------------
  // 3. Triple-bay library wall with rolling ladder (north) — mirrors nook_shelf
  //    (WP-B2: gallery shortens 5.35 -> 3.65 so the north alcove window opens)
  // ---------------------------------------------------------------------
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-2.575, 0, -2.8);
  addStaticContactShadow(shelfGroup, shadowTex, 3.8, 1.0, 0.44, 0.018);

  const shelfBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.65, 2.2, 0.62)), cedarWarmMat);
  shelfBody.position.set(0, 1.12, -0.1);
  shelfBody.castShadow = true;
  shelfGroup.add(shelfBody);
  const shelfBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.65, 2.2, 0.06)), cedarDarkMat);
  shelfBack.position.set(0, 1.12, -0.36);
  shelfGroup.add(shelfBack);
  // Two vertical bay dividers splitting the 3.65 m library into 3 arched alcoves
  const uprightGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.24, 0.66));
  for (const ux of [-1.7625, -0.5875, 0.5875, 1.7625]) {
    const upright = new THREE.Mesh(uprightGeo, cedarDarkMat);
    upright.position.set(ux, 1.14, -0.08);
    shelfGroup.add(upright);
  }
  // Brass rolling ladder rail + sliding oak library ladder
  const ladderRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 3.6, 6)), brassMat);
  ladderRail.rotation.z = Math.PI / 2;
  ladderRail.position.set(0, 2.1, 0.25);
  shelfGroup.add(ladderRail);
  const libraryLadder = new THREE.Group();
  libraryLadder.position.set(-1.2, 0, 0.34);
  libraryLadder.rotation.x = 0.14;
  for (const lx of [-0.18, 0.18]) {
    const stile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 2.2, 0.05)), cedarWarmMat);
    stile.position.set(lx, 1.1, 0);
    libraryLadder.add(stile);
  }
  const rungGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.05));
  for (let r = 0; r < 6; r++) {
    const rung = new THREE.Mesh(rungGeo, cedarDarkMat);
    rung.position.set(0, 0.28 + r * 0.34, 0);
    libraryLadder.add(rung);
  }
  shelfGroup.add(libraryLadder);

  // Five shelf boards across the triple bay with varied colorful book spines
  const spineGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.3, 0.17));
  const boardGeo = trackGeo(new THREE.BoxGeometry(3.54, 0.05, 0.52));
  const shelfRows: Array<[number, number]> = [
    [0.48, 18],
    [0.92, 16],
    [1.36, 17],
    [1.8, 15],
    [2.2, 13],
  ];
  for (const [ry, count] of shelfRows) {
    const board = new THREE.Mesh(boardGeo, cedarDarkMat);
    board.position.set(0, ry, -0.02);
    shelfGroup.add(board);
    for (let i = 0; i < count; i++) {
      const spine = new THREE.Mesh(spineGeo, bookMats[(i + Math.round(ry * 7)) % bookMats.length]);
      const x = -1.62 + (i + 0.5) * (3.24 / count);
      if (Math.abs(x - -0.5875) < 0.09 || Math.abs(x - 0.5875) < 0.09) continue;
      if (Math.abs(x - -1.7625) < 0.09 || Math.abs(x - 1.7625) < 0.09) continue;
      const lean = i % 8 === 3 ? 0.16 : 0;
      spine.position.set(x, ry + 0.17, 0.12);
      spine.rotation.z = lean;
      spine.scale.y = 0.82 + ((i * 13 + Math.round(ry * 3)) % 5) * 0.05;
      shelfGroup.add(spine);
    }
  }
  // Shelf-top keepsakes: fern pot, brass owl bookend, botanical folio
  const shelfPlant = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 7, 6)), mossMat);
  shelfPlant.position.set(-1.45, 2.34, 0.02);
  shelfGroup.add(shelfPlant);
  const shelfPlantPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.06, 0.11, 8)), terracottaSafe(palette));
  shelfPlantPot.position.set(-1.45, 2.24, 0.02);
  shelfGroup.add(shelfPlantPot);
  const bookend = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.075, 0.17, 6)), brassMat);
  bookend.position.set(1.45, 2.28, 0.02);
  shelfGroup.add(bookend);

  group.add(shelfGroup);

  // ---------------------------------------------------------------------
  // 3b. Center-shop curated display table ("Staff Picks") — mirrors nook_display
  // ---------------------------------------------------------------------
  const displayGroup = new THREE.Group();
  displayGroup.position.set(2.75, 0, -1.6);
  addStaticContactShadow(displayGroup, shadowTex, 1.3, 1.15, 0.42, 0.018);

  const dispTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.08, 0.96)), cedarWarmMat);
  dispTop.position.y = 0.78;
  dispTop.castShadow = true;
  displayGroup.add(dispTop);
  const dispShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.05, 0.82)), cedarDarkMat);
  dispShelf.position.y = 0.28;
  displayGroup.add(dispShelf);
  for (const [lx, lz] of [
    [-0.46, -0.38],
    [0.46, -0.38],
    [-0.46, 0.38],
    [0.46, 0.38],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.78, 0.09)), cedarDarkMat);
    leg.position.set(lx, 0.39, lz);
    displayGroup.add(leg);
  }
  const runnerCloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.014, 0.98)), linenPlumMat);
  runnerCloth.position.set(0, 0.825, 0);
  displayGroup.add(runnerCloth);
  // Featured display stacks + propped hero folio
  for (const [bx, bz, idx, h] of [
    [-0.28, -0.18, 0, 3],
    [0.24, 0.18, 2, 2],
    [-0.22, 0.24, 4, 2],
  ] as Array<[number, number, number, number]>) {
    for (let s = 0; s < h; s++) {
      const sb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.18)), bookMats[(idx + s) % bookMats.length]);
      sb.position.set(bx, 0.855 + s * 0.046, bz);
      sb.rotation.y = (s - 0.5) * 0.22;
      displayGroup.add(sb);
    }
  }
  const displayStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.06)), cedarDarkMat);
  displayStand.position.set(0.2, 0.94, -0.16);
  displayStand.rotation.x = -0.32;
  displayGroup.add(displayStand);
  const displayFolio = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.035)), bookMats[1]);
  displayFolio.position.set(0.2, 0.97, -0.12);
  displayFolio.rotation.x = -0.32;
  displayGroup.add(displayFolio);
  const dispSignPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.14, 0.025)), creamMat);
  dispSignPost.position.set(-0.24, 0.94, 0.02);
  dispSignPost.rotation.y = 0.2;
  displayGroup.add(dispSignPost);
  group.add(displayGroup);

  // ---------------------------------------------------------------------
  // 3c. Low double-sided oak divider bookcase — mirrors nook_divider
  // ---------------------------------------------------------------------
  const dividerGroup = new THREE.Group();
  dividerGroup.position.set(0.48, 0, 1.9);
  addStaticContactShadow(dividerGroup, shadowTex, 0.82, 2.95, 0.42, 0.018);

  const divBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.24, 2.8)), cedarWarmMat);
  divBody.position.y = 0.64;
  divBody.castShadow = true;
  dividerGroup.add(divBody);
  const divTopCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.08, 2.9)), cedarDarkMat);
  divTopCap.position.y = 1.28;
  dividerGroup.add(divTopCap);
  // Archway post anchoring the north end of the divider into the ceiling beam
  const archPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.68, 0.18)), cedarDarkMat);
  archPost.position.set(0, 1.34, -1.4);
  archPost.castShadow = true;
  dividerGroup.add(archPost);
  // Open shelves & double-sided spines visible from both parlor and shop
  const divBoardGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.04, 2.62));
  for (const ry of [0.46, 0.86]) {
    const db = new THREE.Mesh(divBoardGeo, cedarDarkMat);
    db.position.set(0, ry, 0);
    dividerGroup.add(db);
    for (let i = 0; i < 11; i++) {
      const z = -1.1 + i * 0.22;
      const bW = new THREE.Mesh(spineGeo, bookMats[(i + 1) % bookMats.length]);
      bW.rotation.y = Math.PI / 2;
      bW.position.set(-0.22, ry + 0.16, z);
      dividerGroup.add(bW);
      const bE = new THREE.Mesh(spineGeo, bookMats[(i + 3) % bookMats.length]);
      bE.rotation.y = Math.PI / 2;
      bE.position.set(0.22, ry + 0.16, z + 0.05);
      dividerGroup.add(bE);
    }
  }
  // Fern planter & candlestick atop the low divider
  const divPlanter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.15, 8)), terracottaSafe(palette));
  divPlanter.position.set(0, 1.4, -0.95);
  dividerGroup.add(divPlanter);
  const divFern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 7, 6)), mossMat);
  divFern.position.set(0, 1.56, -0.95);
  dividerGroup.add(divFern);
  const candleStick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 0.16, 8)), brassMat);
  candleStick.position.set(0, 1.4, 0.72);
  dividerGroup.add(candleStick);
  group.add(dividerGroup);

  // ---------------------------------------------------------------------
  // 4. Nora's lending desk (south-east shop zone) — mirrors nook_desk obstacle
  //    (WP-B2: follows the trimmed south-east shell)
  // ---------------------------------------------------------------------
  const deskGroup = new THREE.Group();
  deskGroup.position.set(3.35, 0, 2.85);
  addStaticContactShadow(deskGroup, shadowTex, 2.15, 1.15, 0.42, 0.018);

  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.08, 0.9)), cedarWarmMat);
  deskTop.position.y = 0.84;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);
  for (const [lx, lz] of [
    [-0.84, -0.34],
    [0.84, -0.34],
    [-0.84, 0.34],
    [0.84, 0.34],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.84, 0.1)), cedarDarkMat);
    leg.position.set(lx, 0.42, lz);
    deskGroup.add(leg);
  }
  const deskFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.56, 0.06)), cedarDarkMat);
  deskFront.position.set(0, 0.52, -0.36);
  deskGroup.add(deskFront);

  // Oilcloth lending ledger + brass inkwell + pen
  const ledger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.32)), linenPlumMat);
  ledger.position.set(-0.45, 0.9, 0.02);
  ledger.rotation.y = 0.22;
  deskGroup.add(ledger);
  const ledgerPages = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.015, 0.26)), linenMat);
  ledgerPages.position.set(-0.45, 0.925, 0.02);
  ledgerPages.rotation.y = 0.22;
  deskGroup.add(ledgerPages);
  const pen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 6)), brassMat);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.5;
  pen.position.set(-0.08, 0.9, 0.08);
  deskGroup.add(pen);
  const stackGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.05, 0.2));
  for (let i = 0; i < 3; i++) {
    const bk = new THREE.Mesh(stackGeo, bookMats[(i * 2 + 1) % bookMats.length]);
    bk.position.set(0.48, 0.91 + i * 0.05, 0.04);
    bk.rotation.y = 0.3 - i * 0.18;
    deskGroup.add(bk);
  }
  const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 8)), ironMat);
  lampBase.position.set(0.78, 0.9, -0.2);
  deskGroup.add(lampBase);
  const lampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 0.32, 6)), ironMat);
  lampStem.position.set(0.78, 1.07, -0.2);
  lampStem.rotation.z = 0.12;
  deskGroup.add(lampStem);
  const lampShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.13, 9, 1, true)), lampShadeMat);
  lampShade.position.set(0.8, 1.25, -0.2);
  deskGroup.add(lampShade);

  group.add(deskGroup);

  // ---------------------------------------------------------------------
  // 5. Reader's tea tray console (west parlor wall) — mirrors nook_tea
  // ---------------------------------------------------------------------
  const teaGroup = new THREE.Group();
  teaGroup.position.set(-3.92, 0, -0.92);
  addStaticContactShadow(teaGroup, shadowTex, 0.95, 2.0, 0.4, 0.018);

  const teaConsole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.08, 1.85)), cedarWarmMat);
  teaConsole.position.y = 0.86;
  teaConsole.castShadow = true;
  teaGroup.add(teaConsole);
  for (const tz of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.86, 0.1)), cedarDarkMat);
    leg.position.set(0, 0.43, tz);
    teaGroup.add(leg);
  }

  const kettle = buildCopperKettle(palette, trackGeo, { style: 'petite', bodyMat: copperMat });
  kettle.group.position.set(-0.02, 1.06, -0.34);
  teaGroup.add(kettle.group);

  const cupGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 9));
  for (const [cx, cz] of [
    [0.02, 0.28],
    [-0.05, 0.56],
  ] as Array<[number, number]>) {
    const cup = new THREE.Mesh(cupGeo, ceramicMat);
    cup.position.set(cx, 0.94, cz);
    teaGroup.add(cup);
    const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 10)), ceramicMat);
    saucer.position.set(cx, 0.905, cz);
    teaGroup.add(saucer);
  }
  const honeyPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 8)), ceramicMat);
  honeyPot.position.set(-0.02, 0.95, 0.0);
  teaGroup.add(honeyPot);

  // BUILD 03 5.2c — keepsake echo: Pip's willow_zine_copy rests on the nook tea bar
  const zineEcho = new THREE.Group();
  zineEcho.position.set(0.14, 0.9, 0.72);
  zineEcho.rotation.y = -0.3;
  zineEcho.visible = false;
  const zineEchoBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.024, 0.17)), linenMat);
  const zineEchoStitch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.008, 0.15)), linenPlumMat);
  zineEcho.add(zineEchoBody, zineEchoStitch);
  teaGroup.add(zineEcho);

  const teaSteamGroup = new THREE.Group();
  const steamPuffGeo = trackGeo(new THREE.SphereGeometry(0.06, 7, 6));
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(steamPuffGeo, steamMat);
    puff.visible = false;
    teaSteamGroup.add(puff);
    steamPuffs.push(puff);
  }
  teaSteamGroup.position.set(0.13, 1.16, -0.34);
  teaGroup.add(teaSteamGroup);

  group.add(teaGroup);

  // ---------------------------------------------------------------------
  // 6. Reading armchair (south-west parlor) — mirrors nook_chair + indoor seat
  // ---------------------------------------------------------------------
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-2.68, 0, 2.5);
  addStaticContactShadow(chairGroup, shadowTex, 1.2, 1.2, 0.42, 0.018);

  const mintFabric = palette.standard(STORYBOOK_PALETTE.upholsteryMint, 0.86, 0.0, { mapSet: 'fabric' });
  const sageFabric = palette.standard(STORYBOOK_PALETTE.upholsterySage, 0.88, 0.0, { mapSet: 'fabric' });
  const plushSeatGeo = trackGeo(new THREE.CapsuleGeometry(0.18, 0.58, 4, 10));
  plushSeatGeo.rotateZ(Math.PI / 2);
  plushSeatGeo.scale(1, 0.42, 2.6);
  const plushSeat = new THREE.Mesh(plushSeatGeo, mintFabric);
  plushSeat.position.set(0, 0.545, 0.02);
  plushSeat.castShadow = true;
  chairGroup.add(plushSeat);
  const plushBackGeo = trackGeo(new THREE.CapsuleGeometry(0.19, 0.5, 4, 10));
  plushBackGeo.rotateZ(Math.PI / 2);
  plushBackGeo.scale(1, 1.35, 0.42);
  const plushBack = new THREE.Mesh(plushBackGeo, mintFabric);
  plushBack.position.set(0, 0.87, -0.3);
  plushBack.rotation.x = -0.12;
  chairGroup.add(plushBack);
  const armRollGeo = trackGeo(new THREE.TorusGeometry(0.13, 0.062, 7, 12, Math.PI));
  for (const ax of [-0.44, 0.44]) {
    const armRoll = new THREE.Mesh(armRollGeo, sageFabric);
    armRoll.position.set(ax, 0.615, 0.45);
    chairGroup.add(armRoll);
  }
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.058, 0.06, 8));
  for (const [fx, fz] of [
    [-0.4, -0.38],
    [0.4, -0.38],
    [-0.4, 0.38],
    [0.4, 0.38],
  ] as Array<[number, number]>) {
    const foot = new THREE.Mesh(footGeo, cedarDarkMat);
    foot.position.set(fx, 0.03, fz);
    chairGroup.add(foot);
  }

  const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.32, 0.95)), linenPlumMat);
  cushion.position.y = 0.36;
  cushion.castShadow = true;
  chairGroup.add(cushion);
  const chairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.7, 0.22)), linenPlumMat);
  chairBack.position.set(0, 0.72, -0.36);
  chairBack.rotation.x = -0.12;
  chairGroup.add(chairBack);
  const armWest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.26, 0.9)), linenMat);
  armWest.position.set(-0.44, 0.62, 0.0);
  chairGroup.add(armWest);
  const armEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.26, 0.9)), linenMat);
  armEast.position.set(0.44, 0.62, 0.0);
  chairGroup.add(armEast);
  for (const [lx, lz] of [
    [-0.4, -0.38],
    [0.4, -0.38],
    [-0.4, 0.38],
    [0.4, 0.38],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.2, 6)), cedarDarkMat);
    leg.position.set(lx, 0.1, lz);
    chairGroup.add(leg);
  }

  const sideTable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.5, 9)), cedarWarmMat);
  sideTable.position.set(-0.82, 0.25, 0.1);
  chairGroup.add(sideTable);
  const openBookGroup = new THREE.Group();
  const pageL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.02, 0.2)), pageMat);
  pageL.rotation.y = -0.18;
  const pageR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.02, 0.2)), pageMat);
  pageR.rotation.y = 0.18;
  pageR.position.x = 0.14;
  pageL.position.x = -0.14;
  const bookCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.016, 0.24)), bookMats[1]);
  openBookGroup.add(bookCover, pageL, pageR);
  openBookGroup.position.set(-0.82, 0.53, 0.1);
  openBookGroup.rotation.y = 0.4;
  openBookGroup.visible = false;
  chairGroup.add(openBookGroup);

  const quilt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.05, 0.4)), rugFringeMat);
  quilt.position.set(-0.08, 0.54, 0.18);
  quilt.rotation.y = 0.2;
  chairGroup.add(quilt);

  group.add(chairGroup);

  // ---------------------------------------------------------------------
  // 7. Interior door (east wall) + coat hook
  //    (WP-B2: follows the trimmed east shell; the leaf window pairs with the
  //    exterior door-leaf window at east coord 0)
  // ---------------------------------------------------------------------
  const doorGroup = new THREE.Group();
  doorGroup.position.set(4.32, 0, 0);
  const doorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 1.9, 1.0)), doorMat);
  doorPanel.position.set(0, 0.97, 0);
  doorPanel.castShadow = true;
  doorGroup.add(doorPanel);
  const doorRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.09, 0.9));
  for (const ry of [0.42, 1.24, 1.66]) {
    const rail = new THREE.Mesh(doorRailGeo, cedarDarkMat);
    rail.position.set(0.01, ry, 0);
    doorGroup.add(rail);
  }
  const doorWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.4, 0.38)), windowGlassMat);
  doorWindow.position.set(0.02, 1.45, 0);
  doorWindow.userData.interiorWindowShaft = { facade: 'east', coord: 0, runLength: 6.6 };
  doorGroup.add(doorWindow);
  const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 7)), brassMat);
  knob.position.set(-0.07, 1.0, -0.36);
  doorGroup.add(knob);
  const hookRailNook = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.4)), cedarDarkMat);
  hookRailNook.position.set(-0.02, 1.86, 0.62);
  doorGroup.add(hookRailNook);
  const scarf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.34, 0.12)), rugFringeMat);
  scarf.position.set(-0.06, 1.66, 0.72);
  doorGroup.add(scarf);
  group.add(doorGroup);

  // ---------------------------------------------------------------------
  // 8. Reading floor lamp (parlor corner) + window shaft + dust motes
  // ---------------------------------------------------------------------
  const floorLamp = new THREE.Group();
  const floorLampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 9)), ironMat);
  floorLampBase.position.y = 0.03;
  floorLamp.add(floorLampBase);
  const floorLampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 1.35, 7)), ironMat);
  floorLampStem.position.y = 0.7;
  floorLamp.add(floorLampStem);
  const floorLampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.22, 10, 1, true)), lampShadeMat);
  floorLampShade.position.y = 1.45;
  floorLamp.add(floorLampShade);
  const floorLampGlow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 7)), lampMat);
  floorLampGlow.position.y = 1.42;
  floorLamp.add(floorLampGlow);
  floorLamp.position.set(-3.45, 0, 3.05);
  floorLamp.rotation.y = 0.6;
  group.add(floorLamp);

  const shaftGeo = trackGeo(new THREE.PlaneGeometry(1.6, 3.6));
  const shaftA = new THREE.Mesh(shaftGeo, shaftMat);
  shaftA.position.set(-3.3, 1.65, 0);
  shaftA.rotation.y = Math.PI / 2.2;
  shaftA.rotation.x = 0.15;
  group.add(shaftA);

  const MOTE_COUNT = 26;
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  const moteBase = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    moteBase[i * 3] = -3.5 + (i % 10) * 0.75;
    moteBase[i * 3 + 1] = 0.5 + ((i * 7) % 13) * 0.14;
    moteBase[i * 3 + 2] = -2.5 + ((i * 5) % 14) * 0.38;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteBase.slice(), 3));
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ---------------------------------------------------------------------
  // 8.5 Pass 23 "Reading Seasons" — anchored to expanded Nook zones
  // ---------------------------------------------------------------------
  const seasonLife = {
    spring: new THREE.Group(),
    summer: new THREE.Group(),
    autumn: new THREE.Group(),
    winter: new THREE.Group(),
  };
  seasonLife.spring.name = 'nook_season_spring';
  seasonLife.summer.name = 'nook_season_summer';
  seasonLife.autumn.name = 'nook_season_autumn';
  seasonLife.winter.name = 'nook_season_winter';

  // — Winter: plum knit blanket over the armchair's east arm + window frost + door swag —
  {
    const blanket = new THREE.Group();
    blanket.name = 'winter_arm_blanket';
    blanket.position.set(-2.68, 0, 2.5);
    const topSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.05, 0.6)), linenPlumMat);
    topSlab.position.set(0.44, 0.765, 0);
    blanket.add(topSlab);
    const hangOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.28, 0.5)), linenPlumMat);
    hangOuter.position.set(0.495, 0.61, 0);
    blanket.add(hangOuter);
    const hangInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.5)), linenPlumMat);
    hangInner.position.set(0.39, 0.63, 0);
    blanket.add(hangInner);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.27, 0.08, 0.61)), linenMat);
    band.position.set(0.44, 0.71, 0);
    blanket.add(band);
    seasonLife.winter.add(blanket);

    const frost = new THREE.Group();
    frost.name = 'winter_window_frost';
    for (const [fy, fz, r] of [
      [2.34, -0.6, 0.55],
      [2.34, 0.6, -0.55],
      [1.42, -0.6, -0.5],
      [1.42, 0.6, 0.5],
    ] as Array<[number, number, number]>) {
      const wedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.18, 0.28)), frostMat);
      wedge.position.set(-4.38, fy, fz);
      wedge.rotation.z = r;
      frost.add(wedge);
    }
    seasonLife.winter.add(frost);
    tagShell(frost, 'W', true);

    const swag = new THREE.Group();
    swag.name = 'winter_door_swag';
    swag.position.set(4.34, 2.2, 0);
    for (const [tz, ty, ts] of [
      [-0.5, -0.02, 0.8],
      [-0.25, -0.09, 1.0],
      [0.0, -0.12, 1.05],
      [0.25, -0.09, 1.0],
      [0.5, -0.02, 0.8],
    ] as Array<[number, number, number]>) {
      const tuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 7, 6)), mossMat);
      tuft.position.set(0, ty, tz);
      tuft.scale.set(0.62, 0.55 * ts, 1.15);
      swag.add(tuft);
    }
    for (const [bz, by] of [
      [-0.36, -0.06],
      [-0.1, -0.1],
      [0.18, -0.08],
      [0.42, -0.03],
    ] as Array<[number, number]>) {
      const berry = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.022, 6, 5)),
        palette.standard('#A64B3C', 0.6, 0.0),
      );
      berry.position.set(0.06, by + 0.02, bz);
      swag.add(berry);
    }
    const bellYoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.02, 0.05)), brassMat);
    bellYoke.position.set(0.04, -0.18, 0);
    const bellBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.05, 0.065, 8)), brassMat);
    bellBody.position.set(0.04, -0.24, 0);
    swag.add(bellYoke, bellBody);
    seasonLife.winter.add(swag);
  }

  // — Spring: bud bottle with a blossom sprig on the west sill —
  {
    const bud = new THREE.Group();
    bud.name = 'spring_sill_bud';
    bud.position.set(-4.35, 1.18, 0);
    const bottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.035, 0.11, 8)), ceramicMat);
    bottle.position.y = 0.055;
    bud.add(bottle);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.009, 0.26, 5)), cedarWarmMat);
    stem.position.set(0.01, 0.21, 0);
    stem.rotation.z = -0.2;
    bud.add(stem);
    for (const [fx, fy, fz, fs] of [
      [0.05, 0.3, 0.01, 1.0],
      [-0.02, 0.35, 0.02, 0.78],
      [0.02, 0.25, 0.03, 0.68],
    ] as Array<[number, number, number, number]>) {
      const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 6, 5)), blossomMat);
      bloom.position.set(fx, fy, fz);
      bloom.scale.setScalar(fs);
      bud.add(bloom);
    }
    seasonLife.spring.add(bud);
    tagShell(bud, 'W', true);
  }

  // — Summer: potted mini-sunflower on the triple library shelf top —
  {
    const flower = new THREE.Group();
    flower.name = 'summer_shelf_sunflower';
    flower.position.set(-1.45, 2.22, -2.78);
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 8)), terracottaSafe(palette));
    pot.position.y = 0.05;
    flower.add(pot);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.24, 5)), mossMat);
    stem.position.y = 0.21;
    flower.add(stem);
    const center = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 7, 6)), palette.standard('#8A5A28', 0.8, 0.0));
    center.position.y = 0.36;
    flower.add(center);
    for (let p = 0; p < 7; p++) {
      const ang = (p / 7) * Math.PI * 2;
      const petal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.035, 6, 5)), sunflowerMat);
      petal.position.set(Math.cos(ang) * 0.075, 0.36, Math.sin(ang) * 0.075);
      petal.scale.set(1.0, 0.55, 1.0);
      flower.add(petal);
    }
    seasonLife.summer.add(flower);
  }

  // — Autumn: leaf garland on the ceiling beam + leaves resting on Nora's desk —
  {
    const garland = new THREE.Group();
    garland.name = 'autumn_beam_garland';
    for (let i = 0; i < 9; i++) {
      const gx = -3.4 + i * 0.85;
      const leaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.012, 0.11)),
        i % 2 === 0 ? leafAutumnMat : leafRustMat,
      );
      leaf.position.set(gx, 2.37 - (i % 3) * 0.014, -1.0);
      leaf.rotation.y = (i * 2.1) % Math.PI;
      garland.add(leaf);
      const stem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.05, 0.02)), cedarWarmMat);
      stem.position.set(gx, 2.41, -1.0);
      garland.add(stem);
    }
    seasonLife.autumn.add(garland);

    const deskLeaves = new THREE.Group();
    deskLeaves.name = 'autumn_desk_leaves';
    for (const [lx, lz, r] of [
      [3.15, 2.6, 0.4],
      [3.55, 2.75, -0.7],
    ] as Array<[number, number, number]>) {
      const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.008, 0.12)), leafAutumnMat);
      leaf.position.set(lx, 0.887, lz);
      leaf.rotation.y = r;
      deskLeaves.add(leaf);
    }
    seasonLife.autumn.add(deskLeaves);
  }

  seasonLife.spring.visible = false;
  seasonLife.summer.visible = false;
  seasonLife.autumn.visible = false;
  seasonLife.winter.visible = false;
  group.add(seasonLife.spring, seasonLife.summer, seasonLife.autumn, seasonLife.winter);

  // ---------------------------------------------------------------------
  // 9. Interaction hit proxies (stations + reading armchair seat)
  // ---------------------------------------------------------------------
  const hitProxies: THREE.Mesh[] = [];
  const proxyGeoCache = new Map<string, THREE.BoxGeometry>();
  for (const prop of NOOK_INTERACTABLES) {
    const key = `${prop.id}_${Math.round(prop.x * 10)}`;
    let proxyGeo = proxyGeoCache.get(key);
    if (!proxyGeo) {
      proxyGeo = trackGeo(new THREE.BoxGeometry(0.62, 1.05, 0.62));
      proxyGeoCache.set(key, proxyGeo);
    }
    const proxy = new THREE.Mesh(proxyGeo, hitProxyMat);
    proxy.position.set(prop.focusX, 0.72, prop.focusZ);
    proxy.userData = { targetKind: 'nook_prop', targetId: prop.id };
    group.add(proxy);
    hitProxies.push(proxy);
  }
  const seatProxyGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.95, 0.6));
  const seatProxy = new THREE.Mesh(seatProxyGeo, hitProxyMat);
  const seat = NOOK_SEAT_SPOTS[0];
  seatProxy.position.set(seat.seatPos.x, 0.6, seat.seatPos.z);
  seatProxy.userData = { targetKind: 'seat', targetId: seat.id };
  group.add(seatProxy);
  hitProxies.push(seatProxy);

  // ---------------------------------------------------------------------
  // Reactive update — zero per-frame allocation
  // ---------------------------------------------------------------------
  function update(world: WorldState, phase: TimePhase, elapsed: number): void {
    const nk = world.nookState;
    zineEcho.visible = composeProgressionVisualState(world).keepsakeEchoes.some(
      (e) => e.residentId === 'pip',
    );
    const browsedToday = (nk?.shelfBrowsedDay ?? 0) === world.day;
    const teaPouredToday = (nk?.teaSharedDay ?? 0) === world.day;
    const featured = getFeaturedBookForDay(world.day);

    const season = world.season ?? getSeasonForDay(world.day).season;
    seasonLife.spring.visible = season === 'spring';
    seasonLife.summer.visible = season === 'summer';
    seasonLife.autumn.visible = season === 'autumn';
    seasonLife.winter.visible = season === 'winter';

    openBookGroup.visible = browsedToday;
    if (browsedToday) {
      const cover = openBookGroup.children[0] as THREE.Mesh;
      const coverIndex = NOOK_BOOK_SLOT_TINT[featured.id] ?? 1;
      cover.material = bookMats[coverIndex] ?? bookMats[1];
    }

    const steamOn = teaPouredToday && phase !== 'dusk';
    for (let i = 0; i < steamPuffs.length; i++) {
      const puff = steamPuffs[i];
      puff.visible = steamOn;
      if (steamOn) {
        const cycle = (elapsed * 0.4 + i * 0.25) % 1;
        puff.position.set(
          Math.sin(cycle * Math.PI * 2 + i) * 0.05,
          cycle * 0.5,
          Math.cos(cycle * Math.PI * 2 + i) * 0.04,
        );
        puff.scale.setScalar(0.5 + cycle * 0.7);
      }
    }

    if (phase === 'dusk') {
      readingLampLight.intensity = 1.3 + Math.sin(elapsed * 3.1) * 0.08;
      bookshopLampLight.intensity = 1.05 + Math.sin(elapsed * 2.7) * 0.05;
      lampMat.emissiveIntensity = 1.5 + Math.sin(elapsed * 4.0) * 0.12;
      lampShadeMat.emissiveIntensity = 0.6;
      shaftMat.opacity = 0.05;
      moteMat.opacity = 0.13;
    } else if (phase === 'golden') {
      readingLampLight.intensity = 0.4;
      bookshopLampLight.intensity = 0.3;
      lampMat.emissiveIntensity = 0.45;
      lampShadeMat.emissiveIntensity = 0.2;
      shaftMat.opacity = 0.24 + Math.sin(elapsed * 0.7) * 0.03;
      moteMat.opacity = 0.28;
    } else {
      readingLampLight.intensity = 0.0;
      bookshopLampLight.intensity = 0.0;
      lampMat.emissiveIntensity = 0.16;
      lampShadeMat.emissiveIntensity = 0.1;
      shaftMat.opacity = phase === 'morning' ? 0.3 : 0.17;
      moteMat.opacity = 0.28;
    }

    const moteArr = moteGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const i3 = i * 3;
      moteArr[i3] = moteBase[i3] + Math.sin(elapsed * 0.28 + i * 1.4) * 0.07;
      moteArr[i3 + 1] = moteBase[i3 + 1] + Math.sin(elapsed * 0.4 + i * 0.85) * 0.09;
      moteArr[i3 + 2] = moteBase[i3 + 2] + Math.cos(elapsed * 0.34 + i * 1.9) * 0.06;
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  function dispose(): void {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    group,
    hitProxies,
    readingLampLight,
    teaSteamGroup,
    openBookGroup,
    seasonLife,
    update,
    dispose,
  };
}

/** Shelf-palette slot per featured book so the reactive open-book cover matches its spine. */
const NOOK_BOOK_SLOT_TINT: Record<string, number> = {
  ivy_letters: 4,
  pond_sketches: 2,
  bread_hymns: 0,
  night_orchard: 3,
};

/** Tiny local helper: terracotta pot material cached from the palette registry. */
function terracottaSafe(palette: MaterialPalette): THREE.Material {
  return palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.58, 0.04);
}

/**
 * Small exterior porch dressing for the Book Nook's existing east door: a sage step stone,
 * a lit wall lantern accent, and a returned-book basket. Mounted by the canvas at the east
 * face of the Linden Book Nook (world position (-13.1, 0, -1.0), facing east).
 */
export function buildLindenBookNookPorchDressing(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const limestoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.88, 0.02);
  const cedarDarkMat = palette.standard('#5D4438', 0.74, 0.04, { mapSet: 'timber-dark' });
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);
  const bookMats = ['#B5544A', '#4D7B64', '#5878A3'].map((c) => palette.standard(c, 0.72, 0.02));

  // Step stone under the doorway
  const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.09, 1.25)), limestoneMat);
  step.position.set(0.55, 0.045, 0);
  step.receiveShadow = true;
  group.add(step);

  // Wall lantern bracket beside the door
  const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.22)), ironMat);
  bracket.position.set(0.1, 2.0, -0.85);
  group.add(bracket);
  const lanternCage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.17, 6)), ironMat);
  const lanternGlow = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 6)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFE8AD',
        emissive: '#FFC470',
        emissiveIntensity: 0.5,
        roughness: 0.4,
        metalness: 0.04,
      }),
    ),
  );
  lanternGlow.position.y = 0.005;
  const lantern = new THREE.Group();
  lantern.add(lanternCage, lanternGlow);
  lantern.position.set(0.22, 1.86, -0.85);
  group.add(lantern);

  // Returned-books basket on the step corner
  const basket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.16, 0.22, 9)), cedarDarkMat);
  basket.position.set(0.6, 0.2, 0.62);
  basket.castShadow = true;
  group.add(basket);
  const bkGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.05, 0.12));
  for (let i = 0; i < 3; i++) {
    const bk = new THREE.Mesh(bkGeo, bookMats[i % bookMats.length]);
    bk.position.set(0.6, 0.33 + i * 0.045, 0.62);
    bk.rotation.y = 0.5 - i * 0.4;
    group.add(bk);
  }

  // Pass 26 "Doorways of the Lane": the reading porch keeps the seasons like the
  // cottage and bakery porches do. Pieces hug the step, the book basket, or the
  // wall bracket inside the dressing's existing footprint (local x 0..0.95,
  // z -0.95..0.95, y <= 2.3) — the lane walk band reads unchanged.
  const porchLife = createPorchSeasonLife('linden_nook');
  const soilMat = palette.standard('#4A3527', 0.92, 0.0);
  const blossomMat = palette.standard('#EFA7B4', 0.72, 0.0);
  const leafMat = palette.standard('#5F8F5C', 0.78, 0.0);
  const frostMat = palette.standard('#EAF2F6', 0.32, 0.04);
  const snowMat = palette.standard('#F4F8FA', 0.62, 0.04);
  const evergreenMat = palette.standard('#3F6B4F', 0.8, 0.0);
  const copperMat = palette.standard('#A96B4C', 0.28, 0.76, { envMapIntensity: 0.95 });
  const cushionMat = palette.standard('#8E5D74', 0.86, 0.0);

  // Spring: a copper bud vase with a blossom sprig on the step's north end.
  {
    const vase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.15, 8)), copperMat);
    vase.name = 'nook_porch_spring_bud_vase';
    vase.position.set(0.55, 0.165, -0.42);
    porchLife.spring.add(vase);
    const sprigStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 5)), evergreenMat);
    sprigStem.position.set(0.55, 0.28, -0.42);
    sprigStem.rotation.z = 0.18;
    porchLife.spring.add(sprigStem);
    for (let b = 0; b < 4; b++) {
      const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 6, 5)), blossomMat);
      bloom.name = `nook_porch_spring_bloom_${b}`;
      bloom.position.set(0.55 + (b - 1.5) * 0.055, 0.35 + (b % 2) * 0.035, -0.42 + (b - 1.5) * 0.025);
      porchLife.spring.add(bloom);
    }
  }

  // Summer: a potted mini fern + a small reading cushion on the step's south end.
  {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.06, 0.11, 8)), palette.standard('#B96A4B', 0.82, 0.0));
    pot.name = 'nook_porch_summer_fern_pot';
    pot.position.set(0.84, 0.145, -0.4);
    pot.castShadow = true;
    porchLife.summer.add(pot);
    const soil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8)), soilMat);
    soil.position.set(0.84, 0.2, -0.4);
    porchLife.summer.add(soil);
    for (let f = 0; f < 4; f++) {
      const frond = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.13, 5)), leafMat);
      frond.name = `nook_porch_summer_frond_${f}`;
      frond.position.set(0.84 + (f % 2 === 0 ? -0.02 : 0.02), 0.26, -0.4 + (f < 2 ? -0.02 : 0.02));
      frond.rotation.set((f - 1.5) * 0.22, f * 1.6, (f - 1.5) * -0.18);
      porchLife.summer.add(frond);
    }
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.06, 0.2)), cushionMat);
    cushion.name = 'nook_porch_summer_reading_cushion';
    cushion.position.set(0.3, 0.12, 0.42);
    cushion.rotation.y = 0.3;
    porchLife.summer.add(cushion);
  }

  // Autumn: leaf scatter around the basket + a tiny pumpkin bookend guard.
  {
    const leafGeo = trackGeo(new THREE.SphereGeometry(0.04, 5, 4));
    const leafAutumnMat = palette.standard('#C97B3E', 0.82, 0.0);
    const leafSpots: Array<[number, number]> = [
      [0.34, 0.6],
      [0.86, 0.56],
      [0.58, 0.9],
      [0.62, -0.5],
    ];
    leafSpots.forEach(([lx, lz], li) => {
      const leaf = new THREE.Mesh(leafGeo, leafAutumnMat);
      leaf.name = `nook_porch_autumn_leaf_${li}`;
      leaf.scale.set(1.25, 0.35, 0.9);
      leaf.rotation.y = li * 1.1;
      leaf.position.set(lx, 0.105, lz);
      porchLife.autumn.add(leaf);
    });
    const bookend = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 6)), palette.standard('#D98A3D', 0.78, 0.0));
    bookend.name = 'nook_porch_autumn_pumpkin_bookend';
    bookend.scale.set(1.1, 0.72, 1.1);
    bookend.position.set(0.3, 0.1, -0.3);
    porchLife.autumn.add(bookend);
  }

  // Winter: frost ferns on the step corners, a snow cap on the returned books,
  // a berry evergreen sprig on the bracket, and a plum knit scarf on the step.
  {
    const fernGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.17, 5));
    const fernSpots: Array<[number, number]> = [
      [0.28, -0.52],
      [0.84, -0.5],
      [0.28, 0.5],
    ];
    fernSpots.forEach(([fx, fz], fi) => {
      const fern = new THREE.Mesh(fernGeo, frostMat);
      fern.name = `nook_porch_winter_frost_fern_${fi}`;
      fern.rotation.set((fi - 1) * 0.3, fi * 1.7, (fi - 1) * -0.25);
      fern.position.set(fx, 0.14, fz);
      porchLife.winter.add(fern);
    });
    const bookSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.07, 0.15)), snowMat);
    bookSnow.name = 'nook_porch_winter_book_snow';
    bookSnow.position.set(0.6, 0.475, 0.62);
    bookSnow.rotation.y = -0.3;
    porchLife.winter.add(bookSnow);
    const sprig = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.038, 0.18, 5)), evergreenMat);
    sprig.name = 'nook_porch_winter_evergreen_sprig';
    sprig.position.set(0.1, 2.03, -0.85);
    sprig.rotation.set(0.4, 0.5, 0.25);
    porchLife.winter.add(sprig);
    const berryMat = palette.standard('#C94F4F', 0.6, 0.0);
    for (let b = 0; b < 2; b++) {
      const berry = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 6, 5)), berryMat);
      berry.name = `nook_porch_winter_sprig_berry_${b}`;
      berry.position.set(0.13 + b * 0.035, 2.09 - b * 0.03, -0.83);
      porchLife.winter.add(berry);
    }
    // Plum knit scarf folded on the step's lane edge (the reader's own wool).
    const scarfMat = palette.standard('#8E5D74', 0.86, 0.0);
    const scarfStripe = palette.standard('#E8DCC8', 0.86, 0.0);
    const scarf = new THREE.Group();
    scarf.name = 'nook_porch_winter_knit_scarf';
    for (let m = 0; m < 3; m++) {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.03, 0.16 - m * 0.03)), m % 2 === 0 ? scarfMat : scarfStripe);
      band.position.set(0.55, 0.105 + m * 0.032, 0.16);
      band.rotation.y = 0.06 * m;
      scarf.add(band);
    }
    porchLife.winter.add(scarf);
  }

  attachPorchSeasonLife(group, porchLife);

  addStaticContactShadow(group, shadowTex, 1.6, 2.0, 0.4, 0.018);

  group.userData.dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return group;
}
