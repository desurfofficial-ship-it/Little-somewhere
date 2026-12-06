import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAKERY_BOUNDS, BAKERY_INTERACTABLES, BAKERY_SEAT_SPOTS, getBakeForDay } from '../../game/bakery';
import { TimePhase, WorldState } from '../../game/types';
import { getSeasonForDay } from '../../game/time';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { attachPorchSeasonLife, createPorchSeasonLife } from './porchSeasonLife';
import { addStaticContactShadow } from '../contactShadows';

/**
 * Hearth & Crumb Bakery Interior Cutaway Diorama (Milestone 3 Build 7).
 *
 * Mirrors `BAKERY_BOUNDS` (-3.0..3.0 x -2.4..2.4) and the exact furniture footprints of
 * `BAKERY_INTERIOR_OBSTACLES` & `BAKERY_INTERACTABLES` in `src/game/bakery.ts`.
 * North + West walls rise tall around the brick dome oven and service counter; South + East
 * edges step down to cutaway plaster wainscot so the isometric camera reads cleanly into the
 * flour-warm kitchen. The reactive layer: the bake oven's ember glow and steam puffs answer
 * `world.bakeryState.bakeCheckedDay` + the deterministic daily bake roster, the wall lantern
 * warms the room at dusk, and flour-dust motes drift through the morning window shaft.
 */
export interface HearthCrumbInteriorRig {
  group: THREE.Group;
  hitProxies: THREE.Mesh[];
  /** Reactive ember glow inside the oven mouth (driven by bake/rest day state). */
  ovenEmberLight: THREE.PointLight;
  /** Steam puff group above the oven door — visible only when today's bake was checked. */
  bakeSteamGroup: THREE.Group;
  /** Counter loaf-row visibility flips on oven-rest days (nothing to share). */
  counterLoafGroup: THREE.Group;
  /**
   * Pass 22 "Seasons of the Crumb": per-season dressing groups, all built hidden
   * and gated by `world.season` inside `update()`. Visual-only — no obstacle,
   * interactable, or seat position is touched.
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

export function buildHearthCrumbInterior(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  _options: { isSoftwareGl?: boolean } = {},
): HearthCrumbInteriorRig {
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

  // Shared calibrated storybook materials (registry-cached, zero warnings)
  const darkStoneMat = palette.standard(STORYBOOK_PALETTE.fieldstoneDark, 0.9, 0.02, { mapSet: 'stone' });
  const limestoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.88, 0.02, { mapSet: 'stone' });
  const creamMat = palette.standard(STORYBOOK_PALETTE.creamTrim, 0.78, 0.02, { mapSet: 'timber-light' });
  const plasterMat = palette.standard('#F5DFC2', 0.86, 0.02, { mapSet: 'plaster' }); // bakery wall cream (matches exterior)
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.74, 0.04, { mapSet: 'timber-dark' });
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04, { mapSet: 'timber-dark' });
  const doorMat = palette.standard(STORYBOOK_PALETTE.doorCedar, 0.7, 0.04, { mapSet: 'timber-dark' });
  const brickMat = palette.standard('#A85842', 0.86, 0.02, { mapSet: 'stone' }); // matches the exterior oven dome
  const terracottaMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.58, 0.04);
  const ceramicMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.4, 0.04);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);
  const copperMat = palette.standard('#C56B45', 0.28, 0.78);
  const linenMat = palette.standard('#F5EEE0', 0.88, 0.0, { mapSet: 'fabric' });
  const linenRedMat = palette.standard('#CD6649', 0.82, 0.0, { mapSet: 'fabric' }); // awning stripe red
  const flourMat = palette.standard('#F3EBDC', 0.94, 0.0);
  const loafMat = palette.standard('#D7944A', 0.82, 0.0); // sourdough — matches exterior display loaves
  const loafDeepMat = palette.standard('#B4733A', 0.86, 0.0);
  // Loaf variety pack (Dream Loop — bake-story display contract): three distinct
  // bread reads so the counter row reads as a real bakery display, not four
  // identical props. Dark pumpernickel rye + pale golden brioche flank the house
  // sourdough; registry-cached so zero new shader variants beyond the palette.
  const loafRyeMat = palette.standard('#4A2D1E', 0.86, 0.0); // dark pumpernickel
  const loafBriocheMat = palette.standard('#EAC070', 0.82, 0.0); // pale golden brioche
  const mossMat = palette.standard(STORYBOOK_PALETTE.moss, 0.84, 0.0);
  const floorPlankMat = palette.standard('#C7A578', 0.82, 0.03, { mapSet: 'timber-light' });
  const slateMat = palette.standard('#35393B', 0.86, 0.02);

  // Per-instance dynamic materials
  // Window glass carries a warm emissive that brightens across golden -> dusk so
  // the kitchen window + door transom glow with the neighborhood at twilight
  // (VISUAL_QUALITY_STANDARDS.md F.2 — windows visibly brighten golden -> dusk).
  // Previously this material had NO emissive, so the bakery windows stayed cool
  // blue at dusk while every exterior window glowed warm — breaking the cozy
  // focal-pool contract. Intensity is driven per-phase in update() below.
  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#CFE6DF',
      emissive: '#FFD9A0',
      emissiveIntensity: 0,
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
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: '#FFF4DE',
      size: 0.045,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFE8AD',
      emissive: '#FFC470',
      emissiveIntensity: 0.2,
      roughness: 0.4,
      metalness: 0.04,
    }),
  );
  const emberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E8843C',
      emissive: '#FF9A3C',
      emissiveIntensity: 0.9,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FDF7EA',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  // Pass 22 seasonal accents (registry-cached + one tracked translucent frost)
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
  const berryMat = palette.standard('#A64B3C', 0.6, 0.0);
  const blossomMat = palette.standard('#F2C4CC', 0.6, 0.0);
  const leafAutumnMat = palette.standard('#C4762F', 0.8, 0.0);
  const leafRustMat = palette.standard('#A85030', 0.8, 0.0);
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // Warm ember light inside the oven + dusk lantern fallback light
  const ovenEmberLight = new THREE.PointLight('#FF9C4A', 0.95, 11.5, 1.7);
  ovenEmberLight.position.set(-3.7, 1.05, -2.6);
  group.add(ovenEmberLight);
  const lanternLight = new THREE.PointLight('#FFD9A0', 0, 12.5, 1.6);
  lanternLight.position.set(1.6, 2.4, 0.8);
  group.add(lanternLight);

  // ---------------------------------------------------------------------
  // 1. Foundation plinth, zoned bakehouse/café flooring & door mat
  // ---------------------------------------------------------------------
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.9, 0.24, 7.2)), darkStoneMat);
  plinth.position.set(0, -0.15, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floorDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.06, 6.9)), floorPlankMat);
  floorDeck.position.set(0, -0.02, 0);
  floorDeck.receiveShadow = true;
  group.add(floorDeck);

  // Bakehouse hearth apron (NW stone flagstones) vs East Café Parlor warm wood inlay
  const cafeFloorMat = palette.standard('#C9A574', 0.78, 0.03, { mapSet: 'timber-light' });
  const cafeFloorInlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.95, 0.012, 6.7)), cafeFloorMat);
  cafeFloorInlay.position.set(3.25, 0.007, 0);
  cafeFloorInlay.receiveShadow = true;
  group.add(cafeFloorInlay);
  const thresholdBrass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.016, 3.4)), brassMat);
  thresholdBrass.position.set(2.2, 0.009, -1.7);
  group.add(thresholdBrass);

  const stoneGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 7));
  const stoneSpots: Array<[number, number, number]> = [
    [-4.1, -1.5, 1.05],
    [-2.6, -1.2, 0.92],
    [-1.5, -2.7, 0.88],
    [-3.0, 0.4, 0.95],
    [0.8, 0.1, 1.05],
    [2.8, -0.4, 0.9],
  ];
  for (const [sx, sz, s] of stoneSpots) {
    const stone = new THREE.Mesh(stoneGeo, limestoneMat);
    stone.position.set(sx, 0.008, sz);
    stone.scale.set(s, 1, s * 0.86);
    stone.receiveShadow = true;
    group.add(stone);
  }

  const doorMatMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.025, 0.65)), mossMat);
  doorMatMesh.position.set(0, 0.015, 2.82);
  doorMatMesh.receiveShadow = true;
  group.add(doorMatMesh);

  // ---------------------------------------------------------------------
  // 2. Room shell: tall north/west walls, cutaway south/east wainscot
  // ---------------------------------------------------------------------
  const tagShell = (obj: THREE.Object3D, side: 'N' | 'E' | 'S' | 'W', full: boolean) => {
    obj.userData.shellSide = side;
    obj.userData.shellFull = full;
  };
  const wallHeight = 2.75;
  // North wall (z = -3.4) — chimney breast anchors the hearth oven
  // (WP-B1: walls follow the trimmed 9.6 x 6.8 BAKERY_BOUNDS)
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.7, wallHeight, 0.16)), plasterMat);
  northWall.position.set(0, 0.8 + wallHeight / 2, -3.42);
  group.add(northWall);
  tagShell(northWall, 'N', true);
  const northWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.7, 0.72, 0.18)), cedarWarmMat);
  northWainscot.position.set(0, 0.42, -3.4);
  northWainscot.castShadow = true;
  group.add(northWainscot);
  tagShell(northWainscot, 'N', true);
  const chimneyBreast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 2.75, 0.36)), darkStoneMat);
  chimneyBreast.position.set(-3.8, 2.05, -3.32);
  chimneyBreast.castShadow = true;
  group.add(chimneyBreast);
  tagShell(chimneyBreast, 'N', true);
  const mantle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 0.13, 0.46)), cedarDarkMat);
  mantle.position.set(-3.8, 1.18, -3.24);
  mantle.castShadow = true;
  group.add(mantle);
  tagShell(mantle, 'N', true);
  const mantleJar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8)), ceramicMat);
  mantleJar.position.set(-4.5, 1.33, -3.24);
  group.add(mantleJar);
  tagShell(mantleJar, 'N', true);
  const mantlePot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8)), terracottaMat);
  mantlePot.position.set(-3.8, 1.3, -3.24);
  group.add(mantlePot);
  tagShell(mantlePot, 'N', true);
  const mantleHerb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 7, 6)), mossMat);
  mantleHerb.position.set(-3.8, 1.41, -3.24);
  group.add(mantleHerb);
  tagShell(mantleHerb, 'N', true);

  // West wall (x = -4.8) with scullery door (north-west) + tall kitchen window (south-west).
  // R4: the kitchen window shaft carries an interiorWindowShaft echo — its wall-line
  // coordinate (z 1.1) must equal the exterior bakehouse-wing window's coordinate.
  const westWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, wallHeight, 6.9)), plasterMat);
  westWall.position.set(-4.82, 0.8 + wallHeight / 2, 0);
  group.add(westWall);
  tagShell(westWall, 'W', true);
  const westWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 6.9)), cedarWarmMat);
  westWainscot.position.set(-4.8, 0.42, 0);
  westWainscot.castShadow = true;
  group.add(westWainscot);
  tagShell(westWainscot, 'W', true);
  const westWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.05, 1.6)), windowGlassMat);
  westWindow.position.set(-4.84, 1.85, 1.1);
  westWindow.userData.interiorWindowShaft = { facade: 'west', coord: 1.1, runLength: 6.8 };
  group.add(westWindow);
  tagShell(westWindow, 'W', true);
  const westWindowTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.2, 1.76)), creamMat);
  westWindowTrim.position.set(-4.82, 1.85, 1.1);
  group.add(westWindowTrim);
  tagShell(westWindowTrim, 'W', true);
  const westSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.08, 1.82)), limestoneMat);
  westSill.position.set(-4.78, 1.28, 1.1);
  group.add(westSill);
  tagShell(westSill, 'W', true);

  const bakehouseDoor = new THREE.Group();
  bakehouseDoor.position.set(-4.72, 0, -1.55);
  bakehouseDoor.rotation.y = -Math.PI / 2;
  for (const fz of [-0.53, 0.53]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 2.18, 0.16)), cedarDarkMat);
    post.position.set(0, 1.09, fz);
    bakehouseDoor.add(post);
  }
  const bhLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.2)), cedarDarkMat);
  bhLintel.position.set(0, 2.24, 0);
  bakehouseDoor.add(bhLintel);
  const bhLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.96, 0.96)), doorMat);
  bhLeaf.position.set(0.06, 0.99, 0);
  bhLeaf.castShadow = true;
  bakehouseDoor.add(bhLeaf);
  const bhRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.09, 0.86));
  for (const ry of [0.5, 1.3]) {
    const rail = new THREE.Mesh(bhRailGeo, cedarDarkMat);
    rail.position.set(0.09, ry, 0);
    bakehouseDoor.add(rail);
  }
  const bhKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 7)), brassMat);
  bhKnob.position.set(0.12, 1.02, 0.34);
  bakehouseDoor.add(bhKnob);
  const bhThreshold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.05, 1.1)), limestoneMat);
  bhThreshold.position.set(0.1, 0.03, 0);
  bakehouseDoor.add(bhThreshold);
  group.add(bakehouseDoor);
  tagShell(bakehouseDoor, 'W', true);
  const peelHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.9)), cedarWarmMat);
  peelHandle.position.set(-4.76, 2.62, -1.55);
  const peelBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.34, 0.5)), cedarWarmMat);
  peelBoard.position.set(-4.76, 2.42, -1.99);
  peelBoard.rotation.x = -0.25;
  group.add(peelHandle, peelBoard);
  tagShell(peelHandle, 'W', true);
  tagShell(peelBoard, 'W', true);

  // East wall (x = +5.2) — cutaway dwarf wainscot + sunlit café bay alcove
  const eastWainscotNorth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 2.45)), cedarWarmMat);
  eastWainscotNorth.position.set(4.8, 0.42, -2.175);
  eastWainscotNorth.castShadow = true;
  group.add(eastWainscotNorth);
  tagShell(eastWainscotNorth, 'E', false);
  const eastWainscotSouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 2.45)), cedarWarmMat);
  eastWainscotSouth.position.set(4.8, 0.42, 2.175);
  eastWainscotSouth.castShadow = true;
  group.add(eastWainscotSouth);
  tagShell(eastWainscotSouth, 'E', false);
  const eastHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.72, 6.9)), plasterMat);
  eastHeader.position.set(4.82, 3.08, 0);
  group.add(eastHeader);

  // East sunlit café bay projection (matches exterior east café window)
  const eastCafeBay = new THREE.Group();
  eastCafeBay.position.set(4.84, 0, 1.45);
  const baySill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 1.65)), limestoneMat);
  baySill.position.set(0.06, 0.76, 0);
  eastCafeBay.add(baySill);
  const bayGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.55, 1.5)), windowGlassMat);
  bayGlass.position.set(0.14, 1.06, 0);
  // R4 interior shaft echo: the east café bay pairs with the exterior bow window
  // (both at wall-line coordinate z 1.45).
  bayGlass.userData.interiorWindowShaft = { facade: 'east', coord: 1.45, runLength: 6.8 };
  eastCafeBay.add(bayGlass);
  for (const bz of [-0.76, 0, 0.76]) {
    const mullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.62, 0.07)), creamMat);
    mullion.position.set(0.14, 1.06, bz);
    eastCafeBay.add(mullion);
  }
  group.add(eastCafeBay);
  tagShell(eastCafeBay, 'E', false);

  // South wall (z = +3.8) — cutaway dwarf + header with centered door opening
  const southWainscotWest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.72, 0.18)), cedarWarmMat);
  southWainscotWest.position.set(-2.8, 0.42, 3.4);
  southWainscotWest.castShadow = true;
  group.add(southWainscotWest);
  tagShell(southWainscotWest, 'S', false);
  const southWainscotEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.72, 0.18)), cedarWarmMat);
  southWainscotEast.position.set(2.8, 0.42, 3.4);
  southWainscotEast.castShadow = true;
  group.add(southWainscotEast);
  tagShell(southWainscotEast, 'S', false);
  const southHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.7, 0.8, 0.2)), plasterMat);
  southHeader.position.set(0, 3.04, 3.42);
  group.add(southHeader);
  const southHeaderBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.16, 0.24)), cedarDarkMat);
  southHeaderBeam.position.set(0, 2.32, 3.4);
  group.add(southHeaderBeam);

  // Corner posts
  const postGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.85, 0.18));
  const cornerPosts: Array<[number, number]> = [
    [-4.72, -3.34],
    [4.72, -3.34],
    [-4.72, 3.34],
    [4.72, 3.34],
  ];
  for (const [px, pz] of cornerPosts) {
    const post = new THREE.Mesh(postGeo, cedarWarmMat);
    post.position.set(px, 1.45, pz);
    post.castShadow = true;
    group.add(post);
  }
  // Main bakehouse beam + zone crossbeam with hanging pans & dried herbs
  const ceilingBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.3, 0.12, 0.18)), cedarDarkMat);
  ceilingBeam.position.set(0, 2.66, 0.25);
  group.add(ceilingBeam);
  const ceilingBeamZone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 6.7)), cedarDarkMat);
  ceilingBeamZone.position.set(2.3, 2.66, 0);
  group.add(ceilingBeamZone);
  const hookRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.04, 0.04)), brassMat);
  hookRail.position.set(0.2, 2.52, 0.25);
  group.add(hookRail);

  // WP-B1 R5 — implied attic representation: a boarded ceiling hatch with an
  // ajar lid, pull cord, and folded ladder rail hung on the main beam. The loft
  // vents on the exterior roof promise attic volume; this nook acknowledges it
  // without occupying any walkable floor (everything hangs above y 2.1).
  const atticNook = new THREE.Group();
  atticNook.name = 'bakery_attic_nook';
  atticNook.userData.atticRepresentation = 'implied';
  const hatchFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.07, 0.95)), cedarWarmMat);
  hatchFrame.position.set(0.4, 2.72, -0.55);
  atticNook.add(hatchFrame);
  const hatchOpening = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.03, 0.78)), slateMat);
  hatchOpening.position.set(0.4, 2.7, -0.55);
  atticNook.add(hatchOpening);
  const hatchLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.035, 0.82)), cedarWarmMat);
  hatchLid.position.set(0.13, 2.87, -0.68);
  hatchLid.rotation.x = 0.62;
  hatchLid.castShadow = true;
  atticNook.add(hatchLid);
  const ladderRailGeo = trackGeo(new THREE.BoxGeometry(0.05, 1.15, 0.035));
  for (const lx of [-0.19, 0.19]) {
    const rail = new THREE.Mesh(ladderRailGeo, cedarDarkMat);
    rail.position.set(0.4 + lx, 2.22, 0.06);
    rail.rotation.x = 0.24;
    atticNook.add(rail);
  }
  for (const ly of [1.82, 2.05, 2.28, 2.5]) {
    const rung = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.035, 0.03)), cedarDarkMat);
    rung.position.set(0.4, ly, 0.13);
    rung.rotation.x = 0.24;
    atticNook.add(rung);
  }
  const hatchCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 5)), linenMat);
  hatchCord.position.set(0.72, 2.42, -0.4);
  atticNook.add(hatchCord);
  const cordToggle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.026, 0.07, 6)), cedarWarmMat);
  cordToggle.position.set(0.72, 2.14, -0.4);
  atticNook.add(cordToggle);
  group.add(atticNook);
  const panGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.11, 0.05, 10));
  for (const [px, mat] of [
    [-0.25, copperMat],
    [0.15, copperMat],
    [0.55, ironMat],
  ] as Array<[number, THREE.Material]>) {
    const pan = new THREE.Mesh(panGeo, mat);
    pan.position.set(px, 2.38, 0.25);
    pan.rotation.x = 0.12;
    group.add(pan);
    const hook = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.008, 5, 8)), ironMat);
    hook.position.set(px, 2.48, 0.25);
    group.add(hook);
  }
  const driedHerbGeo = trackGeo(new THREE.ConeGeometry(0.05, 0.28, 6));
  for (const hx of [-2.4, -1.0, 3.4]) {
    const bundle = new THREE.Mesh(driedHerbGeo, mossMat);
    bundle.position.set(hx, 2.52, 0.25);
    bundle.rotation.x = Math.PI;
    group.add(bundle);
  }

  // ---------------------------------------------------------------------
  // 3. Brick dome bake oven (north-west) — mirrors bakery_oven obstacle
  // ---------------------------------------------------------------------
  const ovenGroup = new THREE.Group();
  ovenGroup.position.set(-3.7, 0, -2.875);
  addStaticContactShadow(ovenGroup, shadowTex, 2.5, 1.35, 0.44, 0.018);

  const ovenBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.66, 1.1)), darkStoneMat);
  ovenBase.position.y = 0.33;
  ovenBase.castShadow = true;
  ovenGroup.add(ovenBase);
  const hearthSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.34, 0.1, 1.2)), limestoneMat);
  hearthSlab.position.y = 0.71;
  ovenGroup.add(hearthSlab);
  const dome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.72, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    brickMat,
  );
  dome.position.set(-0.15, 0.76, -0.05);
  dome.scale.set(1.24, 1.08, 0.96);
  dome.castShadow = true;
  ovenGroup.add(dome);
  const flue = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 1.65, 8)), brickMat);
  flue.position.set(-0.4, 1.95, -0.2);
  ovenGroup.add(flue);
  const ovenMouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.12)), ironMat);
  ovenMouth.position.set(-0.2, 0.55, 0.5);
  ovenGroup.add(ovenMouth);
  const emberBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.06)), emberMat);
  emberBed.position.set(-0.2, 0.46, 0.54);
  ovenGroup.add(emberBed);
  const peelShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 1.8, 6)), cedarWarmMat);
  peelShaft.position.set(0.85, 0.9, 0.22);
  peelShaft.rotation.z = -0.45;
  ovenGroup.add(peelShaft);
  const peelBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.26)), brassMat);
  peelBlade.position.set(0.54, 1.66, 0.22);
  peelBlade.rotation.z = -0.45;
  ovenGroup.add(peelBlade);
  const woodBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.34, 0.42)), cedarDarkMat);
  woodBox.position.set(0.88, 0.17, 0.18);
  ovenGroup.add(woodBox);
  const logGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.46, 6));
  for (const [lx, lr] of [
    [-0.08, 0.4],
    [0.08, 0.9],
    [0.0, 1.5],
  ] as Array<[number, number]>) {
    const log = new THREE.Mesh(logGeo, cedarDarkMat);
    log.position.set(0.88 + lx, 0.4, 0.18);
    log.rotation.x = Math.PI / 2;
    log.rotation.z = lr;
    ovenGroup.add(log);
  }

  group.add(ovenGroup);

  // ---------------------------------------------------------------------
  // 4. Long service counter with pastry hood & loaf display — mirrors bakery_counter
  // ---------------------------------------------------------------------
  const counterGroup = new THREE.Group();
  counterGroup.position.set(-4.125, 0, 1.375);
  addStaticContactShadow(counterGroup, shadowTex, 1.65, 3.95, 0.42, 0.018);

  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.08, 3.85)), cedarWarmMat);
  counterTop.position.set(0.35, 0.92, 0);
  counterTop.castShadow = true;
  counterGroup.add(counterTop);
  const counterFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.86, 3.72)), cedarDarkMat);
  counterFront.position.set(0.79, 0.45, 0);
  counterGroup.add(counterFront);
  for (const cz of [-1.75, 0.0, 1.75]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.9, 0.12)), cedarDarkMat);
    leg.position.set(-0.05, 0.45, cz);
    counterGroup.add(leg);
  }
  const counterLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.05, 3.65)), cedarWarmMat);
  counterLower.position.set(0.35, 0.3, 0);
  counterGroup.add(counterLower);
  // Back work-side pastry rack hugging the west wall behind the counter
  const backCredenza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.86, 3.4)), cedarDarkMat);
  backCredenza.position.set(-0.55, 0.43, 0);
  counterGroup.add(backCredenza);

  // Four-loaf bakery display row + brass-rimmed glass pastry hood
  const counterLoafGroup = new THREE.Group();
  const loafGeo = trackGeo(new THREE.CapsuleGeometry(0.1, 0.16, 4, 7));
  const loafSpots: Array<[number, number]> = [
    [0.16, -0.78],
    [0.44, -0.25],
    [0.2, 0.3],
    [0.46, 0.84],
  ];
  const loafMats = [loafMat, loafRyeMat, loafBriocheMat, loafMat];
  const loafScales: Array<[number, number, number]> = [
    [1.0, 1.0, 1.0],
    [0.9, 0.85, 0.9],
    [0.85, 0.8, 0.85],
    [1.05, 0.95, 1.05],
  ];
  for (let i = 0; i < loafSpots.length; i++) {
    const [lx, lz] = loafSpots[i];
    const loaf = new THREE.Mesh(loafGeo, loafMats[i]);
    loaf.rotation.z = Math.PI / 2;
    loaf.rotation.y = Math.sin(lz * 7) * 0.6;
    loaf.position.set(lx, 1.06, lz);
    loaf.scale.set(loafScales[i][0], loafScales[i][1], loafScales[i][2]);
    counterLoafGroup.add(loaf);
  }
  counterGroup.add(counterLoafGroup);

  const hoodGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.34, 1.85)), windowGlassMat);
  hoodGlass.position.set(0.34, 1.13, 0.02);
  counterGroup.add(hoodGlass);
  const hoodTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.04, 1.88)), brassMat);
  hoodTrim.position.set(0.34, 1.31, 0.02);
  counterGroup.add(hoodTrim);

  // Brass service bell + folded cloth on north/south ends of the long counter
  const bellBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 9)), brassMat);
  bellBase.position.set(0.45, 0.98, -1.45);
  counterGroup.add(bellBase);
  const bellDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.55)), brassMat);
  bellDome.position.set(0.45, 1.0, -1.45);
  counterGroup.add(bellDome);
  const counterCloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.02, 0.3)), linenRedMat);
  counterCloth.position.set(0.42, 0.97, 1.45);
  counterGroup.add(counterCloth);

  const sackGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
  for (const [sx, sz, s] of [
    [0.2, -1.1, 1.0],
    [0.3, 1.1, 0.88],
  ] as Array<[number, number, number]>) {
    const sack = new THREE.Mesh(sackGeo, flourMat);
    sack.position.set(sx, 0.28, sz);
    sack.scale.set(0.85, s, 0.95);
    counterGroup.add(sack);
  }

  // Wall chalk slate behind the counter
  const slate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.54, 0.46)), slateMat);
  slate.position.set(-0.82, 1.75, -1.55);
  counterGroup.add(slate);
  const slateFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.62, 0.54)), cedarWarmMat);
  slateFrame.position.set(-0.84, 1.75, -1.55);
  counterGroup.add(slateFrame);
  const chalkLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.02, 0.28)), linenMat);
  chalkLine.position.set(-0.79, 1.84, -1.55);
  counterGroup.add(chalkLine);
  const chalkLine2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.02, 0.2)), linenMat);
  chalkLine2.position.set(-0.79, 1.76, -1.55);
  counterGroup.add(chalkLine2);

  group.add(counterGroup);

  // ---------------------------------------------------------------------
  // 5. Freestanding kneading island (center-north) — mirrors bakery_prep
  // ---------------------------------------------------------------------
  const prepGroup = new THREE.Group();
  prepGroup.position.set(-0.28, 0, -1.25);
  addStaticContactShadow(prepGroup, shadowTex, 1.65, 1.15, 0.42, 0.018);

  const prepTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.09, 0.92)), cedarWarmMat);
  prepTop.position.y = 0.86;
  prepTop.castShadow = true;
  prepGroup.add(prepTop);
  const flourDust = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.012, 0.78)), flourMat);
  flourDust.position.y = 0.92;
  prepGroup.add(flourDust);
  const prepShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.05, 0.74)), cedarDarkMat);
  prepShelf.position.y = 0.28;
  prepGroup.add(prepShelf);
  for (const [lx, lz] of [
    [-0.56, -0.34],
    [0.56, -0.34],
    [-0.56, 0.34],
    [0.56, 0.34],
  ] as Array<[number, number]>) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.86, 0.1)), cedarDarkMat);
    leg.position.set(lx, 0.43, lz);
    prepGroup.add(leg);
  }

  const doughMound = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 9, 7)), flourMat);
  doughMound.position.set(-0.26, 0.99, 0.02);
  doughMound.scale.set(1.15, 0.6, 1.0);
  prepGroup.add(doughMound);
  const pinBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8)), cedarWarmMat);
  pinBody.rotation.x = Math.PI / 2;
  pinBody.rotation.z = 0.18;
  pinBody.position.set(0.18, 0.96, 0.18);
  prepGroup.add(pinBody);
  const pinHandleGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.08, 6));
  const pinHandleA = new THREE.Mesh(pinHandleGeo, cedarDarkMat);
  pinHandleA.position.set(0.11, 0.965, 0.34);
  pinHandleA.rotation.x = Math.PI / 2;
  prepGroup.add(pinHandleA);
  const pinHandleB = new THREE.Mesh(pinHandleGeo, cedarDarkMat);
  pinHandleB.position.set(0.25, 0.965, 0.0);
  pinHandleB.rotation.x = Math.PI / 2;
  prepGroup.add(pinHandleB);
  const flourJar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 9)), ceramicMat);
  flourJar.position.set(0.5, 1.0, -0.18);
  prepGroup.add(flourJar);
  const proofBasket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.13, 0.14, 9)), cedarDarkMat);
  proofBasket.position.set(-0.48, 0.95, -0.22);
  prepGroup.add(proofBasket);
  const proofCloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.015, 0.3)), linenMat);
  proofCloth.position.set(-0.48, 1.03, -0.22);
  proofCloth.rotation.y = 0.3;
  prepGroup.add(proofCloth);

  group.add(prepGroup);

  // ---------------------------------------------------------------------
  // 5b. Glazed oak bakehouse-to-café partition screen — mirrors bakery_partition
  // ---------------------------------------------------------------------
  const partitionGroup = new THREE.Group();
  partitionGroup.position.set(2.3, 0, -2.325);
  addStaticContactShadow(partitionGroup, shadowTex, 0.55, 2.15, 0.42, 0.018);

  const partBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.98, 2.08)), cedarWarmMat);
  partBase.position.y = 0.49;
  partBase.castShadow = true;
  partitionGroup.add(partBase);
  const partGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.15, 1.9)), windowGlassMat);
  partGlass.position.y = 1.62;
  partitionGroup.add(partGlass);
  const partCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.1, 2.14)), cedarDarkMat);
  partCap.position.y = 2.24;
  partitionGroup.add(partCap);
  for (const pz of [-0.95, 0.0, 0.95]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.66, 0.18)), cedarDarkMat);
    post.position.set(0, 1.33, pz);
    post.castShadow = true;
    partitionGroup.add(post);
  }
  const partRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 2.08)), cedarDarkMat);
  partRail.position.y = 1.02;
  partitionGroup.add(partRail);
  group.add(partitionGroup);

  // ---------------------------------------------------------------------
  // 6. Recipe notes shelf (north-east café alcove) — bakery_notes station
  // ---------------------------------------------------------------------
  const notesGroup = new THREE.Group();
  notesGroup.position.set(3.85, 0, -3.22);

  const noteShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.05, 0.36)), cedarWarmMat);
  noteShelf.position.set(0, 1.5, 0);
  notesGroup.add(noteShelf);
  const noteShelfBrace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.22, 0.1)), cedarDarkMat);
  noteShelfBrace.position.set(0, 1.38, -0.08);
  notesGroup.add(noteShelfBrace);
  const bookGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.05, 0.2));
  const bookA = new THREE.Mesh(bookGeo, linenRedMat);
  bookA.position.set(-0.26, 1.55, 0);
  bookA.rotation.y = 0.2;
  notesGroup.add(bookA);
  const bookB = new THREE.Mesh(bookGeo, linenMat);
  bookB.position.set(0.06, 1.55, 0);
  bookB.rotation.y = -0.12;
  notesGroup.add(bookB);
  const recipeCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.012, 0.14)), flourMat);
  recipeCard.position.set(0.36, 1.53, 0);
  recipeCard.rotation.y = 0.5;
  notesGroup.add(recipeCard);

  group.add(notesGroup);
  tagShell(notesGroup, 'N', true);

  // ---------------------------------------------------------------------
  // 7. Sunlit café bay table & settle (east parlor) — mirrors bakery_table
  // ---------------------------------------------------------------------
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(3.55, 0, 1.15);
  addStaticContactShadow(cafeGroup, shadowTex, 1.9, 1.75, 0.4, 0.018);

  const tableTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.6, 0.62, 0.07, 14)), cedarWarmMat);
  tableTop.position.y = 0.78;
  tableTop.castShadow = true;
  cafeGroup.add(tableTop);
  const tableStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 0.74, 8)), ironMat);
  tableStem.position.y = 0.39;
  cafeGroup.add(tableStem);
  const tableFoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.07, 10)), ironMat);
  tableFoot.position.y = 0.04;
  cafeGroup.add(tableFoot);

  const cafeCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.07, 9)), ceramicMat);
  cafeCup.position.set(-0.16, 0.85, 0.1);
  cafeGroup.add(cafeCup);
  const cafeSaucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 10)), ceramicMat);
  cafeSaucer.position.set(-0.16, 0.815, 0.1);
  cafeGroup.add(cafeSaucer);
  const cafeVase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8)), terracottaMat);
  cafeVase.position.set(0.14, 0.87, -0.12);
  cafeGroup.add(cafeVase);
  const cafeSprig = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 6, 5)), mossMat);
  cafeSprig.position.set(0.14, 0.97, -0.12);
  cafeGroup.add(cafeSprig);

  // Interactive guest bentwood chair at world (2.78, 0, 1.15)
  const chairWest = new THREE.Group();
  const chairSeat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.05, 10)), cedarWarmMat);
  chairSeat.position.y = 0.46;
  chairSeat.castShadow = true;
  chairWest.add(chairSeat);
  const chairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.44, 0.3)), cedarWarmMat);
  chairBack.position.set(-0.17, 0.72, 0);
  chairBack.rotation.y = Math.PI / 2;
  chairWest.add(chairBack);
  const chairLegGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.46, 6));
  for (const [lx, lz] of [
    [-0.1, -0.1],
    [0.1, -0.1],
    [-0.1, 0.1],
    [0.1, 0.1],
  ] as Array<[number, number]>) {
    const cleg = new THREE.Mesh(chairLegGeo, cedarDarkMat);
    cleg.position.set(lx, 0.23, lz);
    chairWest.add(cleg);
  }
  chairWest.position.set(-0.77, 0, 0.0);
  chairWest.rotation.y = 0.15;
  cafeGroup.add(chairWest);

  const chairEast = chairWest.clone();
  chairEast.position.set(0.75, 0, -0.02);
  chairEast.rotation.y = Math.PI - 0.15;
  cafeGroup.add(chairEast);

  const cafeRunner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.014, 0.34)), linenRedMat);
  cafeRunner.position.set(0.02, 0.82, 0.02);
  cafeRunner.rotation.y = 0.2;
  cafeGroup.add(cafeRunner);

  // East window-settle bench against the café bay wall
  const settleGroup = new THREE.Group();
  settleGroup.position.set(4.52, 0, 1.15);
  addStaticContactShadow(settleGroup, shadowTex, 0.55, 1.25, 0.4, 0.016);

  const settleSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.06, 1.15)), cedarWarmMat);
  settleSeat.position.y = 0.44;
  settleSeat.castShadow = true;
  settleGroup.add(settleSeat);
  const settleBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.4, 1.08)), cedarDarkMat);
  settleBase.position.y = 0.2;
  settleGroup.add(settleBase);
  const settleBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.62, 1.15)), cedarWarmMat);
  settleBack.position.set(0.18, 0.72, 0);
  settleGroup.add(settleBack);
  const settleCushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.05, 1.0)), linenRedMat);
  settleCushion.position.y = 0.49;
  settleGroup.add(settleCushion);
  const settlePlant = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 8)), terracottaMat);
  settlePlant.position.set(-0.02, 0.87, 0.4);
  settleGroup.add(settlePlant);
  const settleHerb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 6, 5)), mossMat);
  settleHerb.position.set(-0.02, 0.99, 0.4);
  settleGroup.add(settleHerb);
  const settlePlant2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.11, 8)), ceramicMat);
  settlePlant2.position.set(0.0, 0.84, -0.38);
  settleGroup.add(settlePlant2);
  const settleHerb2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 6, 5)), mossMat);
  settleHerb2.position.set(0.0, 0.94, -0.38);
  settleGroup.add(settleHerb2);

  group.add(settleGroup);
  group.add(cafeGroup);

  // ---------------------------------------------------------------------
  // 8. Interior door (south wall) + wall lantern
  // ---------------------------------------------------------------------
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, 3.32);
  const doorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 1.92, 0.09)), doorMat);
  doorPanel.position.set(0, 0.97, 0);
  doorPanel.castShadow = true;
  doorGroup.add(doorPanel);
  const doorRailGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.09, 0.1));
  for (const ry of [0.42, 1.24, 1.68]) {
    const rail = new THREE.Mesh(doorRailGeo, cedarDarkMat);
    rail.position.set(0, ry, 0.01);
    doorGroup.add(rail);
  }
  const doorWindow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.4, 0.44, 0.05)),
    windowGlassMat,
  );
  doorWindow.position.set(0, 1.48, 0.02);
  // R4 interior shaft echo: the interior door window pairs with the exterior
  // door-leaf window (both centered on the south wall-line, coord 0).
  doorWindow.userData.interiorWindowShaft = { facade: 'south', coord: 0, runLength: 9.6 };
  doorGroup.add(doorWindow);
  const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 7)), brassMat);
  knob.position.set(0.36, 1.0, 0.08);
  doorGroup.add(knob);
  const doorLantern = new THREE.Group();
  const lanternCage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 6)), ironMat);
  const lanternGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 6)), lanternMat);
  lanternGlass.position.y = 0.005;
  doorLantern.add(lanternCage, lanternGlass);
  doorLantern.position.set(-0.78, 2.1, 0.05);
  doorGroup.add(doorLantern);
  group.add(doorGroup);

  // ---------------------------------------------------------------------
  // 9. Morning window shaft & drifting flour-dust motes (atmosphere layer)
  // ---------------------------------------------------------------------
  const shaftGeo = trackGeo(new THREE.PlaneGeometry(1.7, 3.6));
  const shaftA = new THREE.Mesh(shaftGeo, shaftMat);
  shaftA.position.set(-3.7, 1.75, 1.1);
  shaftA.rotation.y = Math.PI / 2.3;
  shaftA.rotation.x = 0.14;
  group.add(shaftA);

  const MOTE_COUNT = 26;
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  const moteBase = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    moteBase[i * 3] = -4.2 + (i % 11) * 0.78;
    moteBase[i * 3 + 1] = 0.5 + ((i * 7) % 14) * 0.14;
    moteBase[i * 3 + 2] = -2.8 + ((i * 5) % 15) * 0.4;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteBase.slice(), 3));
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // ---------------------------------------------------------------------
  // 10. Bake steam puffs above the oven mouth (pooled, toggled by state)
  // ---------------------------------------------------------------------
  const bakeSteamGroup = new THREE.Group();
  const steamPuffGeo = trackGeo(new THREE.SphereGeometry(0.09, 7, 6));
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(steamPuffGeo, steamMat);
    puff.position.set(-0.2, 0.78, 0.54);
    puff.visible = false;
    bakeSteamGroup.add(puff);
    steamPuffs.push(puff);
  }
  bakeSteamGroup.position.set(0, 0, 0);
  ovenGroup.add(bakeSteamGroup);

  // ---------------------------------------------------------------------
  // 10.5 Pass 22 "Seasons of the Crumb" — anchored to expanded zones
  // ---------------------------------------------------------------------
  const seasonLife = {
    spring: new THREE.Group(),
    summer: new THREE.Group(),
    autumn: new THREE.Group(),
    winter: new THREE.Group(),
  };
  seasonLife.spring.name = 'bakery_season_spring';
  seasonLife.summer.name = 'bakery_season_summer';
  seasonLife.autumn.name = 'bakery_season_autumn';
  seasonLife.winter.name = 'bakery_season_winter';

  // — Winter: evergreen swag + brass bell over the door lintel beam —
  {
    const swag = new THREE.Group();
    swag.name = 'winter_swag';
    swag.position.set(0, 2.3, 3.34);
    for (const [tx, ty, ts] of [
      [-0.62, -0.03, 0.8],
      [-0.31, -0.1, 1.0],
      [0.0, -0.13, 1.05],
      [0.31, -0.1, 1.0],
      [0.62, -0.03, 0.8],
    ] as Array<[number, number, number]>) {
      const tuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 7, 6)), mossMat);
      tuft.position.set(tx, ty, 0);
      tuft.scale.set(1.15, 0.55 * ts, 0.62);
      swag.add(tuft);
    }
    for (const [bx, by] of [
      [-0.45, -0.07],
      [-0.12, -0.12],
      [0.2, -0.09],
      [0.5, -0.04],
    ] as Array<[number, number]>) {
      const berry = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 6, 5)), berryMat);
      berry.position.set(bx, by + 0.02, 0.06);
      swag.add(berry);
    }
    const bellYoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.02, 0.05)), brassMat);
    bellYoke.position.set(0, -0.19, 0.04);
    const bellBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 0.07, 8)), brassMat);
    bellBody.position.set(0, -0.25, 0.04);
    swag.add(bellYoke, bellBody);
    seasonLife.winter.add(swag);

    // Knit wool runner draped on the service counter's customer face (2 meshes)
    const runner = new THREE.Group();
    runner.name = 'winter_counter_runner';
    runner.position.set(-4.125, 0, 1.375);
    const runnerProfile = new THREE.Shape();
    const hemY = -0.2;
    runnerProfile.moveTo(-0.71, hemY + 0.09);
    const hemW = 1.42 / 6;
    for (let h = 0; h < 6; h++) {
      const x0 = -0.71 + h * hemW;
      runnerProfile.quadraticCurveTo(x0 + hemW * 0.5, hemY - 0.022, x0 + hemW, hemY + 0.09);
    }
    runnerProfile.lineTo(0.71, 0.2);
    runnerProfile.lineTo(-0.71, 0.2);
    runnerProfile.closePath();
    const runnerGeo = trackGeo(new THREE.ExtrudeGeometry(runnerProfile, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 1,
    }));
    runnerGeo.rotateY(Math.PI / 2);
    const runnerBody = new THREE.Mesh(runnerGeo, linenMat);
    runnerBody.position.set(0.81, 0.58, 0);
    runner.add(runnerBody);
    const bandGeos: THREE.BufferGeometry[] = [];
    for (const rz of [-0.15, -0.05, 0.05, 0.15]) {
      const band = new THREE.BoxGeometry(0.052, 0.06, 1.43);
      band.translate(0, rz, 0);
      bandGeos.push(band);
    }
    const bands = new THREE.Mesh(trackGeo(mergeGeometries(bandGeos)!), linenRedMat);
    bands.position.set(0.835, 0.58, 0);
    runner.add(bands);
    for (const g of bandGeos) g.dispose();
    seasonLife.winter.add(runner);

    // Mince pie cooling on the west kitchen windowsill
    const sillPie = new THREE.Group();
    sillPie.name = 'winter_sill_pie';
    sillPie.position.set(-4.74, 1.325, 1.52);
    const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.085, 0.02, 10)), ceramicMat);
    plate.position.y = 0.01;
    const pie = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.055, 0.05, 9)), loafDeepMat);
    pie.position.y = 0.045;
    const latticeA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 0.008, 0.02)), flourMat);
    latticeA.position.set(0, 0.075, 0);
    const latticeB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.008, 0.115)), flourMat);
    latticeB.position.set(0, 0.075, 0);
    sillPie.add(plate, pie, latticeA, latticeB);
    seasonLife.winter.add(sillPie);
    tagShell(sillPie, 'W', true);

    // Frost tracery wedges at the west window corners
    const frost = new THREE.Group();
    frost.name = 'winter_frost_wedges';
    for (const [fy, fz, r] of [
      [2.24, 0.46, 0.55],
      [2.24, 1.74, -0.55],
      [1.46, 0.46, -0.5],
      [1.46, 1.74, 0.5],
    ] as Array<[number, number, number]>) {
      const wedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.2, 0.3)), frostMat);
      wedge.position.set(-4.78, fy, fz);
      wedge.rotation.z = r;
      frost.add(wedge);
    }
    seasonLife.winter.add(frost);
    tagShell(frost, 'W', true);
  }

  // — Spring: blossom-branch jug on the west windowsill —
  {
    const jug = new THREE.Group();
    jug.name = 'spring_sill_jug';
    jug.position.set(-4.74, 1.325, 0.7);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.042, 0.12, 8)), ceramicMat);
    body.position.y = 0.06;
    jug.add(body);
    const branch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.011, 0.3, 5)), cedarWarmMat);
    branch.position.set(0.01, 0.24, 0);
    branch.rotation.z = -0.24;
    jug.add(branch);
    for (const [fx, fy, fz, fs] of [
      [0.06, 0.35, 0.01, 1.0],
      [-0.03, 0.4, 0.02, 0.8],
      [0.03, 0.28, 0.03, 0.7],
    ] as Array<[number, number, number, number]>) {
      const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 5)), blossomMat);
      bloom.position.set(fx, fy, fz);
      bloom.scale.setScalar(fs);
      jug.add(bloom);
    }
    seasonLife.spring.add(jug);
    tagShell(jug, 'W', true);
  }

  // — Summer: two basil & mint pots on the west windowsill —
  {
    const herbs = new THREE.Group();
    herbs.name = 'summer_sill_herbs';
    for (const [hz, hs] of [
      [1.76, 1.0],
      [1.24, 0.85],
    ] as Array<[number, number]>) {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.09, 8)), terracottaMat);
      pot.position.set(-4.74, 1.325 + 0.045, hz);
      herbs.add(pot);
      const tuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 6, 5)), mossMat);
      tuft.position.set(-4.74, 1.325 + 0.115, hz);
      tuft.scale.set(1, hs, 1);
      herbs.add(tuft);
    }
    seasonLife.summer.add(herbs);
    tagShell(herbs, 'W', true);
  }

  // — Autumn: dried-leaf garland on the ceiling beam + harvest basket hugging the east wall —
  {
    const garland = new THREE.Group();
    garland.name = 'autumn_beam_garland';
    for (let i = 0; i < 9; i++) {
      const gx = -3.8 + i * 0.95;
      const leaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.085, 0.012, 0.12)),
        i % 2 === 0 ? leafAutumnMat : leafRustMat,
      );
      leaf.position.set(gx, 2.54 - (i % 3) * 0.015, 0.25);
      leaf.rotation.y = (i * 1.9) % Math.PI;
      garland.add(leaf);
      const stem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.05, 0.02)), cedarWarmMat);
      stem.position.set(gx, 2.58, 0.25);
      garland.add(stem);
    }
    seasonLife.autumn.add(garland);

    const basket = new THREE.Group();
    basket.name = 'autumn_harvest_basket';
    basket.position.set(4.45, 0, -0.55);
    const bin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.14, 0.14, 9)), cedarDarkMat);
    bin.position.y = 0.07;
    basket.add(bin);
    const basketRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.016, 5, 12)), cedarWarmMat);
    basketRim.rotation.x = Math.PI / 2;
    basketRim.position.y = 0.14;
    basket.add(basketRim);
    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1, 0.012, 5, 12, Math.PI)), cedarWarmMat);
    handle.position.y = 0.14;
    basket.add(handle);
    for (const [ax, az] of [
      [-0.05, 0.02],
      [0.06, -0.04],
      [0.0, 0.06],
    ] as Array<[number, number]>) {
      const apple = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 7, 6)), berryMat);
      apple.position.set(ax, 0.15, az);
      basket.add(apple);
    }
    seasonLife.autumn.add(basket);
  }

  seasonLife.spring.visible = false;
  seasonLife.summer.visible = false;
  seasonLife.autumn.visible = false;
  seasonLife.winter.visible = false;
  group.add(seasonLife.spring, seasonLife.summer, seasonLife.autumn, seasonLife.winter);

  // ---------------------------------------------------------------------
  // 11. Contact shadows + interaction hit proxies (stations + café seat)
  // ---------------------------------------------------------------------
  const hitProxies: THREE.Mesh[] = [];
  const proxyGeoCache = new Map<string, THREE.BoxGeometry>();
  for (const prop of BAKERY_INTERACTABLES) {
    const key = `${prop.id}_${Math.round(prop.x * 10)}`;
    let proxyGeo = proxyGeoCache.get(key);
    if (!proxyGeo) {
      proxyGeo = trackGeo(new THREE.BoxGeometry(0.62, 1.05, 0.62));
      proxyGeoCache.set(key, proxyGeo);
    }
    const proxy = new THREE.Mesh(proxyGeo, hitProxyMat);
    proxy.position.set(prop.focusX, 0.72, prop.focusZ);
    proxy.userData = { targetKind: 'bakery_prop', targetId: prop.id };
    group.add(proxy);
    hitProxies.push(proxy);
  }
  const seatProxyGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.9, 0.56));
  const seatProxy = new THREE.Mesh(seatProxyGeo, hitProxyMat);
  const seat = BAKERY_SEAT_SPOTS[0];
  seatProxy.position.set(seat.seatPos.x, 0.6, seat.seatPos.z);
  seatProxy.userData = { targetKind: 'seat', targetId: seat.id };
  group.add(seatProxy);
  hitProxies.push(seatProxy);

  // ---------------------------------------------------------------------
  // Reactive update — zero per-frame allocation
  // ---------------------------------------------------------------------
  function update(world: WorldState, phase: TimePhase, elapsed: number): void {
    const bk = world.bakeryState;
    const bakeCheckedToday = (bk?.bakeCheckedDay ?? 0) === world.day;
    const todayBake = getBakeForDay(world.day, world.season);
    const bakeActive = todayBake.id !== 'oven_rest';

    // Pass 22: seasonal dressing answers the calendar (visual-only, zero alloc)
    const season = world.season ?? getSeasonForDay(world.day).season;
    seasonLife.spring.visible = season === 'spring';
    seasonLife.summer.visible = season === 'summer';
    seasonLife.autumn.visible = season === 'autumn';
    seasonLife.winter.visible = season === 'winter';

    // Oven ember glow: full warmth on bake days, banked embers on rest days,
    // and a small extra lift once the morning bake has been revealed.
    // The ember material + cast light share the SAME flicker frequencies (5.2 +
    // 2.3 rad/s) so the glowing ember bed and the cast warm pool breathe in
    // sync — previously they used different frequencies (4.6 vs 5.2) and the
    // light pool brightened while the embers dimmed, a subtle desync.
    const emberBase = bakeActive ? (bakeCheckedToday ? 1.15 : 0.95) : 0.35;
    const emberFlicker = Math.sin(elapsed * 5.2) * 0.07 + Math.sin(elapsed * 2.3) * 0.04;
    ovenEmberLight.intensity = emberBase + emberFlicker;
    emberMat.emissiveIntensity = bakeActive
      ? 0.95 + Math.sin(elapsed * 5.2) * 0.12 + Math.sin(elapsed * 2.3) * 0.06
      : 0.3;

    // Steam puffs rise only when today's bake is fresh and the dome was checked
    const steamOn = bakeActive && bakeCheckedToday && phase !== 'dusk';
    for (let i = 0; i < steamPuffs.length; i++) {
      const puff = steamPuffs[i];
      puff.visible = steamOn;
      if (steamOn) {
        const cycle = (elapsed * 0.45 + i * 0.2) % 1;
        puff.position.set(
          -0.15 + Math.sin(cycle * Math.PI * 2 + i) * 0.06,
          0.78 + cycle * 0.55,
          0.4 + Math.cos(cycle * Math.PI * 2 + i) * 0.04,
        );
        puff.scale.setScalar(0.55 + cycle * 0.75);
      }
    }

    // Counter loaf row only shows when the dome actually baked today's goods
    counterLoafGroup.visible = bakeActive;

    // Phase lighting: warm morning shafts, ember-warm dusk with the wall lantern.
    // Window glass brightens across golden -> dusk so the kitchen window + door
    // transom join the neighborhood's warm focal pools (F.2). The west kitchen
    // window + door transom share windowGlassMat, so one scalar write lights both.
    // Dream Loop iteration-2: the oven is the bakery's largest warm element, so at
    // dusk — when the room darkens and the global sun dims to 0.56 — the ember
    // glow + cast light lift 25% / 15% to keep the hearth the warm focal anchor.
    // The window pane stays at its daytime opacity 0.3 (making it opaque at dusk
    // was tested and regressed: it blocked the light streaming through the far
    // wall pane and darkened the frame by 7 L). Instead the emissive alone rises
    // to 2.2 so the pane reads as a warm-glowing slit without blocking light.
    if (phase === 'dusk') {
      ovenEmberLight.intensity *= 1.15;
      emberMat.emissiveIntensity *= 1.25;
      lanternLight.intensity = 1.3 + Math.sin(elapsed * 3.2) * 0.08;
      lanternMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 4.2) * 0.13;
      windowGlassMat.emissiveIntensity = 2.2;
      shaftMat.opacity = 0.05;
      moteMat.opacity = 0.14;
    } else if (phase === 'golden') {
      lanternLight.intensity = 0.4;
      lanternMat.emissiveIntensity = 0.5;
      windowGlassMat.emissiveIntensity = 0.4;
      shaftMat.opacity = 0.26 + Math.sin(elapsed * 0.7) * 0.03;
      moteMat.opacity = 0.3;
    } else {
      lanternLight.intensity = 0.0;
      lanternMat.emissiveIntensity = 0.18;
      windowGlassMat.emissiveIntensity = 0.0;
      shaftMat.opacity = phase === 'morning' ? 0.32 : 0.18;
      moteMat.opacity = 0.3;
    }

    // Drifting flour-dust motes in the window shaft
    const moteArr = moteGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const i3 = i * 3;
      moteArr[i3] = moteBase[i3] + Math.sin(elapsed * 0.3 + i * 1.5) * 0.08;
      moteArr[i3 + 1] = moteBase[i3 + 1] + Math.sin(elapsed * 0.42 + i * 0.9) * 0.1;
      moteArr[i3 + 2] = moteBase[i3 + 2] + Math.cos(elapsed * 0.36 + i * 2.0) * 0.07;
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
    ovenEmberLight,
    bakeSteamGroup,
    counterLoafGroup,
    seasonLife,
    update,
    dispose,
  };
}

/**
 * Small exterior porch dressing for the bakery's existing south door: a warm step stone,
 * a lit wall lantern accent, and a butter-paper delivery crate. Mounted by the canvas at
 * the south face of Hearth & Crumb (world position (-12.4, 0, -8.16), facing south).
 */
export function buildHearthCrumbPorchDressing(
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
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.74, 0.04);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86);
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);

  // Warm step stone under the doorway
  const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.09, 0.7)), limestoneMat);
  step.position.set(0, 0.045, 0.55);
  step.receiveShadow = true;
  group.add(step);

  // Small hanging lantern bracket beside the door
  const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.05, 0.24)), ironMat);
  bracket.position.set(-0.82, 2.05, 0.08);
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
  lantern.position.set(-0.82, 1.92, 0.18);
  group.add(lantern);

  // Butter-paper delivery crate on the step corner
  const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.2, 0.26)), cedarDarkMat);
  crate.position.set(0.72, 0.19, 0.62);
  crate.rotation.y = 0.18;
  crate.castShadow = true;
  group.add(crate);
  const crateRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.03, 0.03)), brassMat);
  crateRail.position.set(0.72, 0.3, 0.62);
  group.add(crateRail);

  // Pass 26 "Doorways of the Lane": the bakery porch keeps the seasons the way
  // the Willow Step Cottage porch does (R5 Pass 18). All pieces hug the step,
  // the crate, or the wall bracket inside the dressing's existing footprint —
  // the lane walk band and every interaction target read unchanged.
  const porchLife = createPorchSeasonLife('hearth_crumb');
  const terracottaMat = palette.standard('#B96A4B', 0.82, 0.0);
  const soilMat = palette.standard('#4A3527', 0.92, 0.0);
  const leafMat = palette.standard('#5F8F5C', 0.78, 0.0);
  const blossomMat = palette.standard('#EFA7B4', 0.72, 0.0);
  const frostMat = palette.standard('#EAF2F6', 0.32, 0.04);
  const snowMat = palette.standard('#F4F8FA', 0.62, 0.04);
  const evergreenMat = palette.standard('#3F6B4F', 0.8, 0.0);
  const pumpkinMat = palette.standard('#D98A3D', 0.78, 0.0);
  const driedHerbMat = palette.standard('#9A7B44', 0.86, 0.0);

  // Spring: two herb pots (basil for the bake) on the step's west corner + a
  // blossom swag strung beneath the lantern bracket.
  {
    const potGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.09, 0.17, 8));
    const soilGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 8));
    const potSpots: Array<[number, number]> = [
      [-0.5, 0.68],
      [-0.26, 0.78],
    ];
    potSpots.forEach(([px, pz], pi) => {
      const pot = new THREE.Mesh(potGeo, terracottaMat);
      pot.name = `bakery_porch_spring_pot_${pi}`;
      pot.position.set(px, 0.175, pz);
      pot.castShadow = true;
      porchLife.spring.add(pot);
      const soil = new THREE.Mesh(soilGeo, soilMat);
      soil.position.set(px, 0.255, pz);
      porchLife.spring.add(soil);
      for (let s = 0; s < 4; s++) {
        const sprig = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 6, 5)), leafMat);
        sprig.position.set(px + (s - 1.5) * 0.045, 0.31 + (s % 2) * 0.04, pz + (s - 1.5) * 0.025);
        porchLife.spring.add(sprig);
      }
    });
    const swag = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.17, 0.02, 5, 14, Math.PI)), blossomMat);
    swag.name = 'bakery_porch_spring_swag';
    swag.position.set(-0.82, 1.96, 0.12);
    swag.rotation.y = Math.PI / 2;
    porchLife.spring.add(swag);
    const bloomGeo = trackGeo(new THREE.SphereGeometry(0.035, 6, 5));
    for (let b = 0; b < 3; b++) {
      const bloom = new THREE.Mesh(bloomGeo, blossomMat);
      bloom.name = `bakery_porch_spring_swag_bloom_${b}`;
      bloom.position.set(-0.82, 1.86 - b * 0.02, 0.12 + (b - 1) * 0.09);
      porchLife.spring.add(bloom);
    }
  }

  // Summer: a taller tomato pot + the copper watering can resting by the crate.
  {
    const tallPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.18, 8)), terracottaMat);
    tallPot.name = 'bakery_porch_summer_tomato_pot';
    tallPot.position.set(-0.5, 0.18, 0.5);
    tallPot.castShadow = true;
    porchLife.summer.add(tallPot);
    const tomatoGeo = trackGeo(new THREE.SphereGeometry(0.038, 6, 5));
    for (let t = 0; t < 3; t++) {
      const tomato = new THREE.Mesh(tomatoGeo, palette.standard('#D9694F', 0.7, 0.0));
      tomato.name = `bakery_porch_summer_tomato_${t}`;
      tomato.position.set(-0.5 + (t - 1) * 0.04, 0.3 + (t % 2) * 0.04, 0.5 + (t - 1) * 0.03);
      porchLife.summer.add(tomato);
    }
    const canBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8)), brassMat);
    canBody.name = 'bakery_porch_summer_watering_can';
    canBody.position.set(0.98, 0.16, 0.34);
    canBody.rotation.z = 0.12;
    porchLife.summer.add(canBody);
    const spout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.16, 6)), brassMat);
    spout.position.set(1.06, 0.22, 0.3);
    spout.rotation.z = -0.7;
    porchLife.summer.add(spout);
  }

  // Autumn: a bake-day pumpkin by the step + leaf scatter + a dried-herb string
  // on the bracket (kitchen garden going to seed).
  {
    const pumpkin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 9, 7)), pumpkinMat);
    pumpkin.name = 'bakery_porch_autumn_pumpkin';
    pumpkin.scale.set(1.1, 0.72, 1.1);
    pumpkin.position.set(-0.46, 0.14, 0.68);
    pumpkin.castShadow = true;
    porchLife.autumn.add(pumpkin);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.024, 0.06, 6)), evergreenMat);
    stem.position.set(-0.46, 0.23, 0.68);
    porchLife.autumn.add(stem);
    const leafGeo = trackGeo(new THREE.SphereGeometry(0.042, 5, 4));
    const leafAutumnMat = palette.standard('#C97B3E', 0.82, 0.0);
    const leafSpots: Array<[number, number]> = [
      [-0.2, 0.86],
      [0.14, 0.9],
      [0.44, 0.9],
      [-0.62, 0.3],
    ];
    leafSpots.forEach(([lx, lz], li) => {
      const leaf = new THREE.Mesh(leafGeo, leafAutumnMat);
      leaf.name = `bakery_porch_autumn_leaf_${li}`;
      leaf.scale.set(1.25, 0.35, 0.9);
      leaf.rotation.y = li * 1.3;
      leaf.position.set(lx, 0.105, lz);
      porchLife.autumn.add(leaf);
    });
    const herbString = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 5)), driedHerbMat);
    herbString.name = 'bakery_porch_autumn_herb_string';
    herbString.position.set(-0.82, 1.9, 0.1);
    porchLife.autumn.add(herbString);
  }

  // Winter: frost edging along the step's lane face, a snow cap on the delivery
  // crate, an evergreen-and-berry bundle tied to the bracket, and a striped knit
  // muffler draped over the crate edge (winter-warm storybook touch).
  {
    const frostStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.05, 0.16)), frostMat);
    frostStrip.name = 'bakery_porch_winter_frost_strip';
    frostStrip.position.set(0, 0.1, 0.84);
    porchLife.winter.add(frostStrip);
    const crateSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.37, 0.08, 0.29)), snowMat);
    crateSnow.name = 'bakery_porch_winter_crate_snow';
    crateSnow.position.set(0.72, 0.33, 0.62);
    crateSnow.rotation.y = 0.18;
    porchLife.winter.add(crateSnow);
    const bundle = new THREE.Group();
    bundle.name = 'bakery_porch_winter_evergreen_bundle';
    const sprigGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.2, 5));
    for (let s = 0; s < 3; s++) {
      const sprig = new THREE.Mesh(sprigGeo, evergreenMat);
      sprig.position.set(-0.82 + (s - 1) * 0.045, 2.0, 0.14 + (s - 1) * 0.025);
      sprig.rotation.set((s - 1) * 0.35, s * 1.1, (s - 1) * -0.3);
      bundle.add(sprig);
    }
    const berryMat = palette.standard('#C94F4F', 0.6, 0.0);
    const berryGeo = trackGeo(new THREE.SphereGeometry(0.022, 6, 5));
    for (let b = 0; b < 3; b++) {
      const berry = new THREE.Mesh(berryGeo, berryMat);
      berry.name = `bakery_porch_winter_berry_${b}`;
      berry.position.set(-0.8 + (b - 1) * 0.05, 2.08 - (b % 2) * 0.03, 0.15 + (b - 1) * 0.02);
      bundle.add(berry);
    }
    porchLife.winter.add(bundle);
    // Striped knit muffler over the crate's lane face.
    const muffler = new THREE.Group();
    muffler.name = 'bakery_porch_winter_knit_muffler';
    const mufflerMat = palette.standard('#C97B5A', 0.86, 0.0);
    const stripeMat = palette.standard('#E8DCC8', 0.86, 0.0);
    for (let m = 0; m < 4; m++) {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36 - m * 0.015, 0.032, 0.02)), m % 2 === 0 ? mufflerMat : stripeMat);
      band.position.set(0.72, 0.21 - m * 0.034, 0.755);
      muffler.add(band);
    }
    porchLife.winter.add(muffler);
  }

  attachPorchSeasonLife(group, porchLife);

  addStaticContactShadow(group, shadowTex, 2.0, 1.4, 0.4, 0.018);

  group.userData.dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return group;
}
