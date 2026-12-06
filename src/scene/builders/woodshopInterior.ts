import * as THREE from 'three';
import {
  WOODSHOP_INTERACTABLES,
  WOODSHOP_SEAT_SPOTS,
  getWorkshopPieceForDay,
  type WoodshopPieceId,
} from '../../game/woodshop';
import { TimePhase, WorldState } from '../../game/types';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { buildCopperKettle } from './interiorKit';

/**
 * Pinecone Woodshop Interior Cutaway Diorama (WP-C, 2026-12-05).
 *
 * Mirrors `WOODSHOP_BOUNDS` (-3.5..3.5 x -2.8..2.8) and the exact furniture
 * footprints of `WOODSHOP_INTERIOR_OBSTACLES` & `WOODSHOP_INTERACTABLES` in
 * `src/game/woodshop.ts` (both sides pinned by tests). North + West walls
 * rise tall around the plans wall and the workbench run; South + East edges
 * step down to cutaway wainscot so the isometric camera reads cleanly into
 * the maker's room. The west door — decorative since the exterior was built —
 * is honored with a real glazed leaf whose window pairs R4 with the exterior
 * door-leaf glazing (the west facade's only glass; the workbench run sits
 * directly beside it, so Table 9's "west shaft over the workbench" is the
 * door leaf itself).
 *
 * Zones (reference audit 2026-12-04, Table 9): NW lathe corner, W workbench
 * run, N plans wall, E joinery wing (board rack, clamp rack, half-built
 * LR-6 gazebo bench), S tea corner (kettle, two stools, Barnaby's tin) that
 * doubles as Barnaby's hosting station.
 *
 * R5: woodshop_attic_nook implies the attic the exterior recipe dormer +
 * loft vents promise (floor-space-free, min y 1.6).
 *
 * Rendering discipline (audit §7.3): merged shell + furniture, palette-cache
 * materials only, no new lights beyond the one bench lamp, total under the
 * 1,500-triangle interior budget.
 */
export interface PineconeWoodshopInteriorRig {
  group: THREE.Group;
  hitProxies: THREE.Mesh[];
  /** Bench lamp over the workbench run (dusk fallback; intensity 0 otherwise). */
  benchLampLight: THREE.PointLight;
  /** Kettle steam group above the tea corner — visible on days a cup was poured. */
  teaSteamGroup: THREE.Group;
  update(world: WorldState, phase: TimePhase, elapsed: number): void;
  dispose(): void;
}

export function buildWoodshopInterior(
  palette: MaterialPalette,
  _shadowTex: THREE.Texture,
  _options: { isSoftwareGl?: boolean } = {},
): PineconeWoodshopInteriorRig {
  const group = new THREE.Group();
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  // Shared palette-cache materials (wall tone matches the exterior #E7D5BD).
  const plasterMat = palette.standard('#E7D5BD', 0.86, 0.02, { mapSet: 'plaster' });
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.74, 0.04);
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04, { mapSet: 'timber-dark' });
  const plankMat = palette.standard('#C8996A', 0.8, 0.02, { mapSet: 'timber-light' });
  const plankDarkMat = palette.standard('#B08258', 0.82, 0.02);
  const stoneMat = palette.standard(STORYBOOK_PALETTE.limestone, 0.9, 0.02, { mapSet: 'stone' });
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86);
  const floorWoodMat = palette.standard('#B99B72', 0.82, 0.03, { mapSet: 'timber-light' });
  const paperMat = palette.standard('#F2E7CA', 0.88, 0.0, { mapSet: 'fabric' });
  const chalkMat = palette.standard('#3E4A42', 0.9, 0.02);
  const sawdustMat = palette.standard('#D9B487', 0.9, 0.0);
  const rugMat = palette.standard('#A8B8A0', 0.9, 0.0, { mapSet: 'fabric' });
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  ownedMats.push(hitProxyMat);

  const wallHeight = 2.48; // INTERIOR_CEILING_HEIGHTS.woodshop_interior (R1 binding)

  // ---------------------------------------------------------------------
  // 1. Foundation plinth + zoned wood floor + sawdust drift patches
  // ---------------------------------------------------------------------
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.1, 0.24, 5.7)), stoneMat);
  plinth.position.set(0, -0.15, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  const floorDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.9, 0.06, 5.5)), floorWoodMat);
  floorDeck.position.set(0, -0.02, 0);
  floorDeck.receiveShadow = true;
  group.add(floorDeck);

  // Sawdust drift patches near the lathe corner and the bench (Table 9 detail)
  const sawdustGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.62, 0.02, 10));
  const patchDefs: Array<[number, number, number]> = [
    [-2.55, -1.9, 0.9],
    [-2.2, -2.35, 0.62],
    [-2.75, -0.85, 0.5],
    [1.45, 0.45, 0.7],
    [0.25, -1.0, 0.55],
  ];
  for (const [px, pz, s] of patchDefs) {
    const patch = new THREE.Mesh(sawdustGeo, sawdustMat);
    patch.position.set(px, 0.012, pz);
    patch.scale.set(s, 1, s * 0.8);
    patch.receiveShadow = true;
    group.add(patch);
  }

  // ---------------------------------------------------------------------
  // 2. Room shell: tall north/west walls, cutaway south/east wainscot
  // ---------------------------------------------------------------------
  const tagShell = (obj: THREE.Object3D, side: 'N' | 'E' | 'S' | 'W', full: boolean) => {
    obj.userData.shellSide = side;
    obj.userData.shellFull = full;
  };

  // North wall (z = -2.8)
  const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, wallHeight, 0.16)), plasterMat);
  northWall.position.set(0, 0.8 + wallHeight / 2, -2.88);
  group.add(northWall);
  tagShell(northWall, 'N', true);
  const northWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.72, 0.18)), cedarWarmMat);
  northWainscot.position.set(0, 0.42, -2.86);
  northWainscot.castShadow = true;
  group.add(northWainscot);
  tagShell(northWainscot, 'N', true);

  // West wall (x = -3.5) — carries the real door group (below). The geometry
  // runs its length along local Z with thickness along local X and spans
  // y [0, wallHeight] (pre-translated), so the mesh sits at the wainscot line.
  const westWallSegments = trackGeo(
    mergeWallWithOpening(7.0, wallHeight, 0.5, 2.26),
  );
  const westWall = new THREE.Mesh(westWallSegments, plasterMat);
  westWall.position.set(-3.58, 0.8, 0);
  group.add(westWall);
  tagShell(westWall, 'W', true);

  // Cutaway curbs on the near sides (E/S) — low wainscot walls
  const eastCurb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 5.6)), plasterMat);
  eastCurb.position.set(3.58, 0.42, 0);
  eastCurb.castShadow = true;
  group.add(eastCurb);
  tagShell(eastCurb, 'E', false);
  const southCurb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.72, 0.18)), plasterMat);
  southCurb.position.set(0, 0.42, 2.88);
  southCurb.castShadow = true;
  group.add(southCurb);
  tagShell(southCurb, 'S', false);

  // ---------------------------------------------------------------------
  // 3. The west door (functional): posts, glazed leaf, R4 shaft echo
  // ---------------------------------------------------------------------
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-3.52, 0, 0);
  const doorPostGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.24, 0.15));
  for (const dz of [-0.55, 0.55]) {
    const post = new THREE.Mesh(doorPostGeo, cedarDarkMat);
    post.position.set(0, 1.12, dz);
    doorGroup.add(post);
  }
  const doorLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 1.24)), cedarDarkMat);
  doorLintel.position.set(0, 2.3, 0);
  doorGroup.add(doorLintel);
  const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 1.94, 0.88)), plankDarkMat);
  doorLeaf.position.set(0.02, 0.98, 0);
  doorLeaf.castShadow = true;
  doorGroup.add(doorLeaf);
  // R4: the glazed leaf is the west facade's interior window shaft (coord 0),
  // pairing with the exterior west door-leaf facadeWindow echo (coord 0).
  const doorWindow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.52, 0.5)), brassMat);
  doorWindow.position.set(0.07, 1.42, 0);
  doorGroup.add(doorWindow);
  doorWindow.userData.interiorWindowShaft = { facade: 'west', coord: 0, runLength: 5.2 };
  const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 8, 7)), brassMat);
  doorKnob.position.set(0.1, 1.02, -0.3);
  doorGroup.add(doorKnob);
  const doormat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.02, 1.1)), rugMat);
  doormat.position.set(-2.85, 0.02, 0);
  doormat.receiveShadow = true;
  group.add(doormat);
  group.add(doorGroup);
  tagShell(doorGroup, 'W', true);

  // ---------------------------------------------------------------------
  // 4. R4 shafts: north plans-wall window + east joinery-wing window
  // ---------------------------------------------------------------------
  const northShaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.78, 0.1)), brassMat);
  northShaft.position.set(0, 1.62, -2.82);
  group.add(northShaft);
  northShaft.userData.interiorWindowShaft = { facade: 'north', coord: 0, runLength: 5.6 };
  const northShaftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.64, 0.05)), paperMat);
  northShaftGlass.position.set(0, 1.62, -2.77);
  group.add(northShaftGlass);
  tagShell(northShaftGlass, 'N', true);

  const eastShaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.78, 1.0)), brassMat);
  eastShaft.position.set(3.52, 1.62, 0);
  group.add(eastShaft);
  eastShaft.userData.interiorWindowShaft = { facade: 'east', coord: 0, runLength: 5.2 };
  const eastShaftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.64, 0.86)), paperMat);
  eastShaftGlass.position.set(3.47, 1.62, 0);
  group.add(eastShaftGlass);
  tagShell(eastShaftGlass, 'E', false);

  // ---------------------------------------------------------------------
  // 5. Zones — furniture mirrors the WOODSHOP_INTERIOR_OBSTACLES footprints
  // ---------------------------------------------------------------------

  // 5a. NW lathe corner [-3.5,-1.8] x [-2.8,-1.45]: turning bench, head/tail
  // stock, shavings bin, tool shadow board on the north wall segment.
  const latheParts: THREE.BufferGeometry[] = [];
  latheParts.push(boxAt(1.6, 0.09, 0.5, -2.65, 0.82, -2.05)); // ways bed
  latheParts.push(boxAt(0.16, 0.72, 0.42, -3.3, 0.45, -2.05)); // headstock
  latheParts.push(boxAt(0.14, 0.6, 0.4, -2.0, 0.42, -2.05)); // tailstock
  latheParts.push(boxAt(0.1, 0.76, 0.1, -3.42, 0.44, -1.62)); // legs
  latheParts.push(boxAt(0.1, 0.76, 0.1, -3.42, 0.44, -2.48));
  latheParts.push(boxAt(0.1, 0.76, 0.1, -1.9, 0.44, -1.62));
  latheParts.push(boxAt(0.1, 0.76, 0.1, -1.9, 0.44, -2.48));
  latheParts.push(boxAt(0.42, 0.42, 0.4, -3.05, 0.24, -1.62)); // shavings bin
  const latheMesh = new THREE.Mesh(mergeGeos(latheParts), plankDarkMat);
  latheMesh.castShadow = true;
  group.add(latheMesh);
  const turningBlank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8)), plankMat);
  turningBlank.rotation.z = Math.PI / 2;
  turningBlank.position.set(-2.65, 0.9, -2.05);
  turningBlank.castShadow = true;
  group.add(turningBlank);
  const shadowBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.7, 0.05)), plankMat);
  shadowBoard.position.set(-2.65, 1.62, -2.79);
  group.add(shadowBoard);
  tagShell(shadowBoard, 'N', true);
  const toolSilhouettes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    toolSilhouettes.push(boxAt(0.06, 0.4 - (i % 2) * 0.1, 0.03, -3.2 + i * 0.28, 1.58, -2.75));
  }
  const toolMesh = new THREE.Mesh(mergeGeos(toolSilhouettes), ironMat);
  group.add(toolMesh);
  tagShell(toolMesh, 'N', true);

  // 5b. W workbench run [-3.5,-2.6] x [-1.1,-0.6]: bench top, vice, hand
  // planes in a row, drying glue pots.
  const benchParts: THREE.BufferGeometry[] = [];
  benchParts.push(boxAt(0.85, 0.1, 0.44, -3.02, 0.88, -0.85)); // bench top
  benchParts.push(boxAt(0.12, 0.84, 0.4, -3.4, 0.44, -0.85)); // leg (wall side)
  benchParts.push(boxAt(0.12, 0.84, 0.4, -2.64, 0.44, -0.85)); // leg
  benchParts.push(boxAt(0.1, 0.16, 0.2, -2.78, 0.98, -0.85)); // vice jaw
  benchParts.push(boxAt(0.34, 0.06, 0.12, -3.15, 0.96, -1.0)); // plane 1
  benchParts.push(boxAt(0.3, 0.05, 0.11, -3.15, 0.96, -0.72)); // plane 2
  const benchMesh = new THREE.Mesh(mergeGeos(benchParts), plankDarkMat);
  benchMesh.castShadow = true;
  group.add(benchMesh);
  const gluePotGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8));
  for (const gz of [-1.02, -0.9]) {
    const pot = new THREE.Mesh(gluePotGeo, brassMat);
    pot.position.set(-3.3, 0.97, gz);
    group.add(pot);
  }

  // Bench lamp (the room's single light; dusk fallback over the bench run)
  const benchLampLight = new THREE.PointLight('#FFD9A0', 0, 11.0, 1.7);
  benchLampLight.position.set(-2.9, 1.9, -0.85);
  group.add(benchLampLight);

  // 5c. N plans wall [-1.35,1.2] x [-2.8,-2.35]: blueprint shelf, pencil cup,
  // measurements chalkboard under the north shaft.
  const plansParts: THREE.BufferGeometry[] = [];
  plansParts.push(boxAt(2.4, 0.07, 0.4, -0.05, 1.28, -2.6)); // blueprint shelf
  plansParts.push(boxAt(2.4, 0.05, 0.34, -0.05, 0.86, -2.62)); // lower ledge
  plansParts.push(boxAt(0.09, 0.82, 0.34, -1.28, 0.9, -2.6)); // shelf posts
  plansParts.push(boxAt(0.09, 0.82, 0.34, 1.18, 0.9, -2.6));
  const plansMesh = new THREE.Mesh(mergeGeos(plansParts), plankMat);
  plansMesh.castShadow = true;
  group.add(plansMesh);
  tagShell(plansMesh, 'N', true);
  const chalkboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.62, 0.05)), chalkMat);
  chalkboard.position.set(0.55, 1.92, -2.79);
  group.add(chalkboard);
  tagShell(chalkboard, 'N', true);
  const blueprintStackGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.035, 0.3));
  for (let i = 0; i < 3; i++) {
    const sheet = new THREE.Mesh(blueprintStackGeo, paperMat);
    sheet.position.set(-0.75, 1.34 + i * 0.04, -2.6);
    sheet.rotation.y = (i - 1) * 0.08;
    group.add(sheet);
  }
  const pencilCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 7)), ironMat);
  pencilCup.position.set(0.9, 1.37, -2.6);
  group.add(pencilCup);

  // 5d. E joinery wing [2.0,3.5] x [-1.3,1.25]: board rack along the east
  // wall, clamp rack, and the half-built LR-6 gazebo bench on trestles.
  const rackParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    rackParts.push(boxAt(0.09, 0.07, 1.9, 3.38, 0.65 + i * 0.42, 0.05)); // rack rails
  }
  rackParts.push(boxAt(0.09, 1.95, 0.09, 3.38, 0.98, -0.9)); // uprights
  rackParts.push(boxAt(0.09, 1.95, 0.09, 3.38, 0.98, 1.0));
  const rackMesh = new THREE.Mesh(mergeGeos(rackParts), plankDarkMat);
  rackMesh.castShadow = true;
  group.add(rackMesh);
  const boardStackGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.16, 1.5));
  for (let i = 0; i < 4; i++) {
    const board = new THREE.Mesh(boardStackGeo, plankMat);
    board.position.set(3.3, 0.75 + i * 0.42, 0.05);
    group.add(board);
  }
  const clampParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    clampParts.push(boxAt(0.05, 0.34, 0.05, 3.34, 1.3, -0.85 + i * 0.16));
    clampParts.push(boxAt(0.16, 0.05, 0.05, 3.26, 1.44, -0.85 + i * 0.16));
  }
  const clampMesh = new THREE.Mesh(mergeGeos(clampParts), ironMat);
  group.add(clampMesh);
  tagShell(clampMesh, 'E', false);
  // The half-built gazebo bench (LR-6 twin): two trestles + slatted seat top,
  // knee braces cut, unclamped — clamps rest on the rack beside it.
  // Living Depth WP-α: the trestles stay mounted; the WORKPIECE on them is one
  // of three prebuilt pieces swapped by the reactive update() from the same
  // day rotation `getWorkshopPieceForDay` gives the reducers and the journal
  // (chalkboard and trestles always agree). All three pieces mount hidden at
  // build time and exactly one is visible per day — zero cost while the
  // interior itself is hidden, zero per-frame allocation in update().
  const gazeboParts: THREE.BufferGeometry[] = [];
  gazeboParts.push(boxAt(0.9, 0.07, 0.5, 2.75, 0.53, -0.7)); // seat slat panel
  gazeboParts.push(boxAt(0.8, 0.06, 0.06, 2.75, 0.65, -0.48)); // knee brace rail
  gazeboParts.push(boxAt(0.5, 0.07, 0.4, 2.7, 0.53, 0.15)); // second slat blank
  const gazeboMesh = new THREE.Mesh(mergeGeos(gazeboParts), plankMat);
  gazeboMesh.castShadow = true;
  group.add(gazeboMesh);

  // Orchard crate lid: wide pegged lid blank with two rows of peg holes hinted
  // by small peg stubs — the plans wall's "peg spacing worked and reworked".
  const crateParts: THREE.BufferGeometry[] = [];
  crateParts.push(boxAt(0.92, 0.06, 0.56, 2.75, 0.53, -0.7)); // lid blank
  crateParts.push(boxAt(0.92, 0.04, 0.08, 2.75, 0.6, -0.92)); // cleat rail north
  crateParts.push(boxAt(0.92, 0.04, 0.08, 2.75, 0.6, -0.48)); // cleat rail south
  for (let i = 0; i < 3; i++) {
    crateParts.push(boxAt(0.05, 0.03, 0.05, 2.45 + i * 0.3, 0.6, -0.7)); // peg row
  }
  const crateMesh = new THREE.Mesh(mergeGeos(crateParts), plankDarkMat);
  crateMesh.castShadow = true;
  group.add(crateMesh);

  // Porch board pattern: two matched step boards laid across the trestles with
  // a chalk-marked wear line, "the worn step copied over so the creak never
  // comes back".
  const porchParts: THREE.BufferGeometry[] = [];
  porchParts.push(boxAt(0.86, 0.05, 0.3, 2.72, 0.53, -0.85)); // step board A
  porchParts.push(boxAt(0.86, 0.05, 0.3, 2.78, 0.53, -0.52)); // step board B
  porchParts.push(boxAt(0.1, 0.02, 0.26, 2.72, 0.57, -0.85)); // wear-line marker
  const porchMesh = new THREE.Mesh(mergeGeos(porchParts), plankMat);
  porchMesh.castShadow = true;
  group.add(porchMesh);

  const workpieces = new Map<WoodshopPieceId, THREE.Mesh>([
    ['gazebo_bench', gazeboMesh],
    ['orchard_crate', crateMesh],
    ['porch_board', porchMesh],
  ]);
  // Trestles support whichever piece the day carries; they never swap.
  const trestleParts: THREE.BufferGeometry[] = [];
  trestleParts.push(boxAt(0.07, 0.46, 0.44, 2.4, 0.25, -0.7)); // trestle A
  trestleParts.push(boxAt(0.07, 0.46, 0.44, 3.1, 0.25, -0.7)); // trestle B
  const trestleMesh = new THREE.Mesh(mergeGeos(trestleParts), plankMat);
  trestleMesh.castShadow = true;
  group.add(trestleMesh);

  const applyWorkpieceVisibility = (day: number) => {
    const today = getWorkshopPieceForDay(day);
    for (const [pieceId, mesh] of workpieces) {
      mesh.visible = pieceId === today.id;
    }
  };
  // Initial state matches the build-day default before the first update().
  applyWorkpieceVisibility(0);

  // 5e. S tea corner [-1.6,1.6] x [1.85,2.8]: settle bench, copper kettle on
  // the shelf, two stools (one is Barnaby's hosting station), his tin.
  const teaParts: THREE.BufferGeometry[] = [];
  teaParts.push(boxAt(2.9, 0.09, 0.5, 0, 0.5, 2.55)); // settle seat
  teaParts.push(boxAt(2.9, 0.55, 0.42, 0, 0.22, 2.55)); // settle base
  teaParts.push(boxAt(2.9, 0.8, 0.1, 0, 1.1, 2.76)); // settle back
  teaParts.push(boxAt(0.5, 0.06, 0.3, -0.95, 1.02, 2.6)); // kettle shelf bracket
  const teaMesh = new THREE.Mesh(mergeGeos(teaParts), cedarWarmMat);
  teaMesh.castShadow = true;
  group.add(teaMesh);
  const kettleRig = buildCopperKettle(palette, trackGeo, { style: 'stove-cylinder' });
  kettleRig.group.position.set(-0.95, 1.1, 2.6);
  kettleRig.group.name = 'woodshop_kettle';
  group.add(kettleRig.group);
  // Barnaby's cedar tea tin (brass, worn)
  const tin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.085, 0.14, 9)), brassMat);
  tin.position.set(-0.55, 1.19, 2.62);
  tin.name = 'barnaby_tin';
  group.add(tin);
  // Two stools: the north stool is Barnaby's station (occupancy constants),
  // the second sits a hand-span east for the guest.
  const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.16, 0.46, 9));
  const barnabyStool = new THREE.Mesh(stoolGeo, plankDarkMat);
  barnabyStool.position.set(0.55, 0.23, 2.15);
  barnabyStool.castShadow = true;
  barnabyStool.name = 'woodshop_barnaby_stool';
  group.add(barnabyStool);
  const guestStool = new THREE.Mesh(stoolGeo, plankDarkMat);
  guestStool.position.set(1.25, 0.23, 2.15);
  guestStool.castShadow = true;
  group.add(guestStool);
  const teaSteamGroup = new THREE.Group();
  const puffGeo = trackGeo(new THREE.SphereGeometry(0.05, 6, 5));
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(puffGeo, paperMat);
    puff.position.set(0, 0.14 + i * 0.1, 0);
    puff.userData.puffPhase = i * 2.1;
    teaSteamGroup.add(puff);
  }
  teaSteamGroup.position.set(-0.95, 1.28, 2.6);
  teaSteamGroup.visible = false;
  group.add(teaSteamGroup);

  // Distinctive details: cedar shingle stack by the door, curled shavings,
  // the wall-mounted hand saw, the Pinecone shingle plaque.
  const shingleGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.045, 0.36));
  for (let i = 0; i < 5; i++) {
    const shingle = new THREE.Mesh(shingleGeo, plankDarkMat);
    shingle.position.set(-2.95, 0.03 + i * 0.05, 1.55);
    shingle.rotation.y = (i % 2) * 0.12;
    group.add(shingle);
  }
  const curlGeo = trackGeo(new THREE.TorusGeometry(0.06, 0.02, 5, 9, Math.PI * 1.5));
  for (const [cx, cz, r] of [
    [-2.1, -1.5, 0.4],
    [-1.4, -1.05, 1.9],
    [0.9, 0.1, 2.6],
  ] as Array<[number, number, number]>) {
    const curl = new THREE.Mesh(curlGeo, paperMat);
    curl.position.set(cx, 0.03, cz);
    curl.rotation.set(-Math.PI / 2, 0, r);
    group.add(curl);
  }
  const handSaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.16, 0.03)), ironMat);
  handSaw.position.set(-1.0, 1.7, -2.8);
  handSaw.rotation.z = 0.5;
  group.add(handSaw);
  tagShell(handSaw, 'N', true);
  const plaque = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10)), cedarWarmMat);
  plaque.rotation.x = Math.PI / 2;
  plaque.position.set(-3.53, 1.9, -1.5);
  group.add(plaque);
  tagShell(plaque, 'W', true);
  const pineconeCore = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.2, 7)), plankDarkMat);
  pineconeCore.rotation.x = Math.PI / 2;
  pineconeCore.position.set(-3.48, 1.9, -1.5);
  group.add(pineconeCore);
  tagShell(pineconeCore, 'W', true);

  // ---------------------------------------------------------------------
  // 6. R5 implied attic nook: hatch, ajar lid, pull cord, folded ladder rail
  //    on the lathe-beam line (floor-space-free, min y >= 1.6).
  // ---------------------------------------------------------------------
  const atticNook = new THREE.Group();
  atticNook.name = 'woodshop_attic_nook';
  atticNook.userData.atticRepresentation = 'implied';
  const hatchFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 0.86)), plankDarkMat);
  hatchFrame.position.set(-0.6, 2.42, -0.4);
  atticNook.add(hatchFrame);
  const hatchLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.04, 0.78)), plankMat);
  hatchLid.position.set(-0.52, 2.5, -0.34);
  hatchLid.rotation.x = -0.28;
  hatchLid.rotation.z = 0.1;
  atticNook.add(hatchLid);
  const pullCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5)), paperMat);
  pullCord.position.set(-0.35, 2.3, -0.15);
  atticNook.add(pullCord);
  const cordRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.035, 0.01, 5, 8)), brassMat);
  cordRing.position.set(-0.35, 2.11, -0.15);
  cordRing.rotation.x = Math.PI / 2;
  atticNook.add(cordRing);
  const ladderRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.5, 0.07)), plankMat);
  ladderRail.position.set(-1.05, 2.2, -1.0);
  ladderRail.rotation.z = 0.6;
  atticNook.add(ladderRail);
  group.add(atticNook);

  // ---------------------------------------------------------------------
  // 7. Hit proxies for the five interactables (invisible raycast targets)
  // ---------------------------------------------------------------------
  const hitProxies: THREE.Mesh[] = [];
  const proxyGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.6, 0.95));
  const doorProxyGeo = trackGeo(new THREE.BoxGeometry(0.5, 2.0, 1.3));
  // Proxies sit at the interactable FOCUS points (the nook/bakery convention:
  // the invisible hit volume overlaps the furniture's visible face even though
  // the focus rides just past the wall line), so clicks on the furniture read.
  for (const prop of WOODSHOP_INTERACTABLES) {
    const geo = prop.id === 'woodshop_door' ? doorProxyGeo : proxyGeo;
    const proxy = new THREE.Mesh(geo, hitProxyMat);
    proxy.position.set(prop.focusX, 0.8, prop.focusZ);
    proxy.userData = { targetKind: 'woodshop_prop', targetId: prop.id };
    group.add(proxy);
    hitProxies.push(proxy);
  }
  // Tea-corner guest stool hit proxy (Living Depth WP-α) — same convention as
  // the bakery café chair: clicks on the stool resolve to the shared seat
  // registry via resolveAnySeatById.
  const woodshopSeatProxyGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.9, 0.56));
  const woodshopSeatProxy = new THREE.Mesh(woodshopSeatProxyGeo, hitProxyMat);
  const woodshopSeat = WOODSHOP_SEAT_SPOTS[0];
  woodshopSeatProxy.position.set(woodshopSeat.seatPos.x, 0.6, woodshopSeat.seatPos.z);
  woodshopSeatProxy.userData = { targetKind: 'seat', targetId: woodshopSeat.id };
  group.add(woodshopSeatProxy);
  hitProxies.push(woodshopSeatProxy);

  // ---------------------------------------------------------------------
  // 8. Reactive layer
  // ---------------------------------------------------------------------
  const update = (world: WorldState, phase: TimePhase, elapsed: number) => {
    // Living Depth WP-α: the joinery workpiece follows the day rotation — the
    // same pure function the reducers and the journal landmark row read, so
    // chalkboard, trestles, and journal always agree.
    applyWorkpieceVisibility(world.day);
    // Kettle steams on days a workshop cup was poured (tea corner ritual).
    const ws = world.woodshopState;
    teaSteamGroup.visible = Boolean(ws && ws.teaCornerDay === world.day);
    if (teaSteamGroup.visible) {
      teaSteamGroup.children.forEach((puff, i) => {
        const t = elapsed * 1.4 + (puff.userData.puffPhase as number);
        puff.position.y = 0.14 + i * 0.1 + Math.sin(t) * 0.035;
        puff.scale.setScalar(0.8 + Math.sin(t * 0.7 + i) * 0.15);
      });
    }
    // The bench lamp warms the workbench run at dusk (visual only).
    benchLampLight.intensity = phase === 'dusk' ? 1.15 : phase === 'golden' ? 0.5 : 0;
  };

  const dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    group.clear();
  };

  return { group, hitProxies, benchLampLight, teaSteamGroup, update, dispose };
}

// ---------------------------------------------------------------------------
// Local geometry helpers (module-private, allocation at build time only)
// ---------------------------------------------------------------------------

function boxAt(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Minimal in-module merge (positions + normals only) — the scene-wide
  // mergeGeometries helper lives behind the builders' ctx; this module builds
  // before ctx exists. Input geometries are expanded to NON-INDEXED form
  // first (BoxGeometry stores vertices in a 24-entry pool driven by an index
  // buffer; concatenating raw pools scrambles the triangles), then appended
  // in deterministic order; inputs are consumed.
  let posCount = 0;
  const expanded: THREE.BufferGeometry[] = [];
  for (const g of geos) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    expanded.push(flat);
    posCount += flat.attributes.position.count;
  }
  const positions = new Float32Array(posCount * 3);
  const normals = new Float32Array(posCount * 3);
  let o = 0;
  for (const g of expanded) {
    const p = g.attributes.position.array as ArrayLike<number>;
    const n = g.attributes.normal.array as ArrayLike<number>;
    positions.set(p as Float32Array, o * 3);
    normals.set(n as Float32Array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * West wall slab with a door opening: two wall boxes flanking the 1.0 m
 * opening, plus a header above it, merged into one geometry (local +Y up,
 * wall runs along local +Z, thickness along local +X; the caller rotates the
 * mesh onto the west side).
 */
function mergeWallWithOpening(
  wallLength: number,
  wallHeight: number,
  openingHalf: number,
  openingTop: number,
): THREE.BufferGeometry {
  const th = 0.16;
  const segLength = (wallLength - openingHalf * 2) / 2;
  const parts = [
    boxAt(th, wallHeight, segLength / 1, 0, wallHeight / 2, -(wallLength / 2 - segLength / 2)),
    boxAt(th, wallHeight, segLength, 0, wallHeight / 2, wallLength / 2 - segLength / 2),
    boxAt(th, wallHeight - openingTop, openingHalf * 2, 0, openingTop + (wallHeight - openingTop) / 2, 0),
  ];
  return mergeGeos(parts);
}
