import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { composeEnvironmentState } from '../game/environment';
import { computeSitGroundY } from '../game/playerController';
import { RESIDENTS } from '../game/residents';
import { createFreshWorldState } from '../game/storage';
import { getGroundHeightAt, isPointWalkable } from '../game/worldMap';
import {
  EnvironmentVisualController,
  computeSunPlacement,
  shouldShowAmbientDrift,
} from './environmentRenderer';
import { animateCharacterRig, buildStorybookCharacter } from './builders/characters';
import { buildStorybookBench, buildStorybookFountain } from './builders/landmarks';
import { buildMirrorPondAndBridge } from './builders/vegetation';
import { buildStorybookJun, buildWillowMailbox } from './prototypes/willowLaneDiorama';
import { replyToLetterAction, sendGreetingPostcardAction } from '../game/mail';
import { MaterialPalette } from './materials';
import { getWaterShaderUniforms } from './waterShaders';

test('EnvironmentVisualController applies non-default season, weather, lighting, and StoryFlags on Frame 0 (dt=0)', () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');
  scene.fog = new THREE.Fog('#DCEBF2', 42, 86);

  const groundMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const groveBaseMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const groveTopMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const hemiLight = new THREE.HemisphereLight('#B5D7EB', '#7A664E', 0.54);
  const sunLight = new THREE.DirectionalLight('#FFF1D0', 1.52);
  const windowMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.22 });
  const lanternMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.15 });
  const protoLanternMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.22 });

  const flowerA = new THREE.Group();
  const flowerB = new THREE.Group();
  const flowerC = new THREE.Group();

  const ivyGroup = new THREE.Group();
  const clapperMesh = new THREE.Mesh();
  const ribbonMesh = new THREE.Mesh();
  ribbonMesh.visible = false;

  const waterMesh = new THREE.Mesh();
  waterMesh.visible = false;
  const spoutParticles = new THREE.Group();
  spoutParticles.visible = false;

  const bakeryTablesGroup = new THREE.Group();
  bakeryTablesGroup.visible = false;
  const festoonGroup = new THREE.Group();
  festoonGroup.visible = false;
  const flyers = [new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()];
  const oakGlint = new THREE.Mesh();
  const mbFlag = new THREE.Mesh();

  const controller = new EnvironmentVisualController({
    scene,
    groundMat,
    groveRig: {
      group: new THREE.Group(),
      crownBaseMat: groveBaseMat,
      crownTopMat: groveTopMat,
    },
    hemiLight,
    sunLight,
    windowMaterials: [windowMat],
    lanternMat,
    prototypeLanternMats: [protoLanternMat],
    flowerGroups: [flowerA, flowerB, flowerC],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh,
      ivyGroup,
      ribbonMesh,
    },
    fountainRig: {
      group: new THREE.Group(),
      waterMesh,
      spoutParticles,
    },
    bakeryTablesGroup,
    festoonGroup,
    noticeboardRig: {
      group: new THREE.Group(),
      flyers,
    },
    oakGlint,
    mbFlag,
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
  });

  const base = createFreshWorldState();
  const autumnDuskWorld = {
    ...base,
    // BUILD 03 5.3 within-season drift: day 21 = autumn dayOfSeason 1, the parity
    // anchor (dayOfSeason 1 renders the byte-equal season hex; days 2+ drift toward
    // CANOPY_DRIFT_TARGETS). Day 24 previously used here would now legitimately
    // drift — see environmentRendererProgression.test.ts.
    day: 21,
    season: 'autumn' as const,
    weather: 'light_rain' as const,
    minuteOfDay: 1180,
    mailboxUnread: false,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      clearedGazeboIvy: true,
      foundBrassClapper: true,
      repairedFountain: true,
      plantedMoonPetals: true,
      bellRestored: true,
      claraArthurReconciled: true,
      lanternsLit: true,
    },
  };

  // Simulate Frame-0 pre-render call (elapsed = 0, dt = 0)
  const composed = composeEnvironmentState(autumnDuskWorld);
  controller.update(composed, autumnDuskWorld, autumnDuskWorld.playerPos, 0, 0);

  // Seasonal ground & canopy tints applied immediately on Frame 0
  assert.equal(`#${groundMat.color.getHexString().toUpperCase()}`, composed.season.meadowTintHex);
  assert.equal(`#${groveBaseMat.color.getHexString().toUpperCase()}`, composed.season.groveBaseTintHex);
  assert.equal(`#${groveTopMat.color.getHexString().toUpperCase()}`, composed.season.groveTopTintHex);

  // Story flags, fountain, ivy, bunting, bakery tables, oak glint, mailbox, and dusk lighting applied on Frame 0
  assert.equal(ivyGroup.visible, false);
  assert.equal(clapperMesh.visible, true);
  assert.equal(ribbonMesh.visible, true);
  assert.equal(waterMesh.visible, true);
  assert.equal(spoutParticles.visible, true);
  assert.equal(bakeryTablesGroup.visible, true);
  assert.equal(festoonGroup.visible, true);
  assert.equal(oakGlint.visible, false);
  assert.equal(mbFlag.rotation.z, -1.2);
  assert.equal(flyers.every((f) => f.visible), true);
  assert.equal(windowMat.emissiveIntensity, 2.1);
  assert.equal(lanternMat.emissiveIntensity, 2.15);
  assert.equal((scene.fog as THREE.Fog).near, 32);

  controller.dispose();
});

test('buildStorybookFountain preserves stone walls and keeps water visible above dry stone bed', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();

  const rig = buildStorybookFountain(palette, dummyTex);
  const circleMeshes = rig.group.children.filter(
    (c): c is THREE.Mesh => c instanceof THREE.Mesh && c.geometry instanceof THREE.CircleGeometry,
  );
  assert.ok(
    circleMeshes.length >= 2,
    'buildStorybookFountain: expected dryFloor and waterMesh circle discs',
  );
  const dryFloor = circleMeshes.find((m) => m !== rig.waterMesh);
  assert.ok(dryFloor, 'buildStorybookFountain: expected dryFloor mesh inside fountain basin');
  assert.ok(
    rig.waterMesh.position.y > dryFloor.position.y + 0.08,
    `buildStorybookFountain: waterMesh (${rig.waterMesh.position.y}) must sit cleanly above dryFloor (${dryFloor.position.y})`,
  );

  const dryColor = (dryFloor.material as THREE.MeshStandardMaterial).color;
  assert.ok(
    dryColor.r >= dryColor.b,
    'buildStorybookFountain: dry stone bed should read as warm stone rather than blue water',
  );

  const latheBasin = rig.group.children.find(
    (c): c is THREE.Mesh =>
      c instanceof THREE.Mesh && c.geometry instanceof THREE.LatheGeometry && c.position.y === 0,
  );
  assert.ok(latheBasin, 'buildStorybookFountain: outer basin must use recessed LatheGeometry');
  assert.ok(
    rig.waterMesh.children.length >= 1,
    'buildStorybookFountain: repaired water should include ripple/pool details',
  );

  palette.disposeAll();
  dummyTex.dispose();
});

test('seated characters sit cleanly in front of bench backrest with zero back clipping across all silhouettes', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  const bench = buildStorybookBench(palette, dummyTex);
  bench.updateMatrixWorld(true);
  const backrestFrontZ = Number(bench.userData.backrestFrontZ);
  assert.ok(Number.isFinite(backrestFrontZ) && backrestFrontZ < -0.22);

  const testCases = [
    {
      label: 'player',
      scale: 1.0,
      rig: buildStorybookCharacter(
        {
          coatColor: '#D46E51',
          shirtColor: '#FAF4E8',
          hairColor: '#433027',
          skinColor: '#F0C5A7',
          accentColor: '#6E9A74',
          hatStyle: 'beret',
          propType: 'none',
          heightScale: 1.0,
        },
        palette,
        dummyTex,
        'player',
      ),
    },
    {
      label: 'clara',
      scale: RESIDENTS.clara.appearance.heightScale,
      rig: buildStorybookCharacter(RESIDENTS.clara.appearance, palette, dummyTex, 'clara'),
    },
    {
      label: 'toby',
      scale: RESIDENTS.toby.appearance.heightScale,
      rig: buildStorybookCharacter(RESIDENTS.toby.appearance, palette, dummyTex, 'toby'),
    },
    {
      label: 'barnaby',
      scale: RESIDENTS.barnaby.appearance.heightScale,
      rig: buildStorybookCharacter(RESIDENTS.barnaby.appearance, palette, dummyTex, 'barnaby'),
    },
    {
      label: 'sora',
      scale: RESIDENTS.sora.appearance.heightScale,
      rig: buildStorybookCharacter(RESIDENTS.sora.appearance, palette, dummyTex, 'sora'),
    },
    {
      label: 'jun',
      scale: RESIDENTS.jun.appearance.heightScale,
      rig: buildStorybookJun(RESIDENTS.jun.appearance, palette, dummyTex),
    },
  ];

  const box = new THREE.Box3();
  for (const tc of testCases) {
    tc.rig.root.position.set(0, computeSitGroundY(0.36, tc.scale), 0);
    animateCharacterRig(tc.rig, 'sit', 0, 0, 0, 0);
    tc.rig.root.updateMatrixWorld(true);

    // Measure seated bodyGroup bounds (coat skirt, torso, head, hair/hood/bun, backpack/violin)
    box.setFromObject(tc.rig.bodyGroup);
    assert.ok(
      box.min.z > backrestFrontZ + 0.015,
      `${tc.label}: seated body min.z (${box.min.z.toFixed(3)}) must clear backrestFrontZ (${backrestFrontZ.toFixed(3)})`,
    );
  }

  palette.disposeAll();
  dummyTex.dispose();
});

test('upgraded Fountain and Mirror Pond rigs animate water shaders, koi, debris/coins, and seasonal reactivity', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');
  scene.fog = new THREE.Fog('#DCEBF2', 42, 86);

  const fountainRig = buildStorybookFountain(palette, dummyTex);
  const protoLanterns: THREE.MeshStandardMaterial[] = [];
  const pondRig = buildMirrorPondAndBridge(palette, dummyTex, protoLanterns);

  assert.ok(fountainRig.clogDebrisGroup);
  assert.ok(fountainRig.submergedCoinsGroup);
  assert.ok(fountainRig.cascadeGroup);
  assert.ok((fountainRig.splashRings?.length ?? 0) >= 5);
  // WORLD-QUALITY OVERHAUL (Doc 04 §5): droplets grew 20 -> 28 (8 crown + 20 basin).
  // Kind layout unchanged: children 0-7 'crown', 8+ 'basin', so the
  // environmentRenderer ballistic animation contract still holds untouched.
  assert.equal(fountainRig.spoutParticles.children.length, 28);
  assert.equal(pondRig.koiFishes.length, 3);
  assert.ok(pondRig.lilyBlooms.length >= 3);
  assert.ok(pondRig.dragonflies.length >= 2);
  assert.ok(protoLanterns.length >= 1);

  const controller = new EnvironmentVisualController({
    scene,
    groundMat: new THREE.MeshStandardMaterial(),
    groveRig: {
      group: new THREE.Group(),
      crownBaseMat: new THREE.MeshStandardMaterial(),
      crownTopMat: new THREE.MeshStandardMaterial(),
    },
    hemiLight: new THREE.HemisphereLight(),
    sunLight: new THREE.DirectionalLight(),
    windowMaterials: [],
    lanternMat: new THREE.MeshStandardMaterial(),
    prototypeLanternMats: protoLanterns,
    flowerGroups: [],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh: new THREE.Mesh(),
      ivyGroup: new THREE.Group(),
      ribbonMesh: new THREE.Mesh(),
    },
    fountainRig,
    pondRig,
    bakeryTablesGroup: new THREE.Group(),
    festoonGroup: new THREE.Group(),
    noticeboardRig: { group: new THREE.Group(), flyers: [] },
    oakGlint: new THREE.Mesh(),
    mbFlag: new THREE.Mesh(),
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
  });

  // 1. Fresh clogged spring morning state
  const fresh = createFreshWorldState();
  controller.update(composeEnvironmentState(fresh), fresh, fresh.playerPos, 0.5, 0.03);
  assert.equal(fountainRig.clogDebrisGroup!.visible, true);
  assert.equal(fountainRig.submergedCoinsGroup!.visible, false);
  assert.equal(fountainRig.cascadeGroup!.visible, false);

  const initialKoiX = pondRig.koiFishes[0].group.position.x;

  // 2. Repaired fountain + splash triggers + winter freeze behavior
  const repairedSpring = {
    ...fresh,
    flags: { ...fresh.flags, repairedFountain: true },
  };
  controller.triggerFountainWishRipple();
  controller.triggerPondRipple(2.0, 14.2);
  controller.update(composeEnvironmentState(repairedSpring), repairedSpring, repairedSpring.playerPos, 2.2, 0.03);

  assert.equal(fountainRig.clogDebrisGroup!.visible, false);
  assert.equal(fountainRig.submergedCoinsGroup!.visible, true);
  assert.equal(fountainRig.cascadeGroup!.visible, true);
  assert.notEqual(pondRig.koiFishes[0].group.position.x, initialKoiX);
  assert.ok((getWaterShaderUniforms(pondRig.waterMat)?.uSplashAge.value ?? 99) < 0.2);
  assert.ok((getWaterShaderUniforms(fountainRig.waterMat)?.uSplashAge.value ?? 99) < 0.2);

  // Winter hides lily blooms & dragonflies and sets uWinter=1
  const winterWorld = { ...repairedSpring, season: 'winter' as const, day: 68 };
  controller.update(composeEnvironmentState(winterWorld), winterWorld, winterWorld.playerPos, 2.6, 0.03);
  assert.equal(getWaterShaderUniforms(pondRig.waterMat)?.uWinter.value, 1);
  assert.equal(pondRig.lilyBlooms.every((b) => !b.visible), true);
  assert.equal(pondRig.dragonflies.every((d) => !d.visible), true);

  controller.dispose();
  palette.disposeAll();
  dummyTex.dispose();
});

test('THREE.Box3 clearance verifies zero player-mesh clipping with Fountain and Mirror Pond geometry in idle & interact poses', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  const protoLanterns: THREE.MeshStandardMaterial[] = [];

  const fountainRig = buildStorybookFountain(palette, dummyTex);
  fountainRig.group.updateMatrixWorld(true);

  const pondRig = buildMirrorPondAndBridge(palette, dummyTex, protoLanterns);
  pondRig.group.updateMatrixWorld(true);

  const playerRig = buildStorybookCharacter(
    {
      coatColor: '#D46E51',
      shirtColor: '#FAF4E8',
      hairColor: '#433027',
      skinColor: '#F0C5A7',
      accentColor: '#6E9A74',
      hatStyle: 'beret',
      propType: 'none',
      heightScale: 1.0,
    },
    palette,
    dummyTex,
    'player',
  );

  // Measure physical Fountain stone coping/wall outer bounds & stepped apron bounds
  const fGroup = fountainRig.group;
  const fApronLower = fGroup.children.find(
    (c): c is THREE.Mesh => c instanceof THREE.Mesh && c.geometry instanceof THREE.CylinderGeometry,
  )!;
  const fCoping = fGroup.children.find(
    (c): c is THREE.Mesh => c instanceof THREE.Mesh && c.geometry instanceof THREE.TorusGeometry,
  )!;
  const apronBox = new THREE.Box3().setFromObject(fApronLower);
  const copingBox = new THREE.Box3().setFromObject(fCoping);
  const apronRadius = (apronBox.max.x - apronBox.min.x) * 0.5;
  const copingRadius = (copingBox.max.x - copingBox.min.x) * 0.5;

  const pBox = new THREE.Box3();
  const legBox = new THREE.Box3();

  // Check cardinal rim walkable edges (distance = 2.95m from center (0, 1.5)) facing center in idle & interact
  const fountainRimChecks = [
    { pos: { x: 0, z: 1.5 + 2.95 }, facing: Math.PI, check: () => ({ bMin: pBox.min.z - 1.5, lMin: legBox.min.z - 1.5 }) },
    { pos: { x: 0, z: 1.5 - 2.95 }, facing: 0, check: () => ({ bMin: 1.5 - pBox.max.z, lMin: 1.5 - legBox.max.z }) },
    { pos: { x: 2.95, z: 1.5 }, facing: -Math.PI / 2, check: () => ({ bMin: pBox.min.x, lMin: legBox.min.x }) },
    { pos: { x: -2.95, z: 1.5 }, facing: Math.PI / 2, check: () => ({ bMin: -pBox.max.x, lMin: -legBox.max.x }) },
  ];

  for (const rim of fountainRimChecks) {
    assert.equal(isPointWalkable(rim.pos.x, rim.pos.z, 0.48), true);
    for (const pose of ['idle', 'interact'] as const) {
      playerRig.root.position.set(rim.pos.x, 0, rim.pos.z);
      playerRig.root.rotation.y = rim.facing;
      animateCharacterRig(playerRig, pose, 0, Math.PI / 4, 0.1, 0, { lookPitch: 0.16 });
      playerRig.root.updateMatrixWorld(true);
      pBox.setFromObject(playerRig.bodyGroup);
      legBox.setFromObject(playerRig.leftLeg).union(new THREE.Box3().setFromObject(playerRig.rightLeg));
      const { bMin, lMin } = rim.check();
      assert.ok(bMin > copingRadius + 0.05, `Fountain ${pose} upper reach (${bMin.toFixed(3)}) must clear coping (${copingRadius.toFixed(3)})`);
      assert.ok(lMin > apronRadius + 0.05, `Fountain ${pose} boots (${lMin.toFixed(3)}) must clear apron (${apronRadius.toFixed(3)})`);
    }
  }

  // Compute Mirror Pond stone rocks, skipping ledge, pier step, and bridge rail bounds
  const pondSubGroup = pondRig.group.children[0] as THREE.Group;
  const bridgeSubGroup = pondRig.group.children[1] as THREE.Group;

  // North shore (z = 10.71, walkable edge) facing pond (+Z) must clear north stones/skipping ledge
  let minNorthStoneZ = Infinity;
  let maxSouthPierZ = -Infinity;
  pondSubGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && (obj.geometry instanceof THREE.DodecahedronGeometry || obj.geometry instanceof THREE.CylinderGeometry || obj.geometry instanceof THREE.BoxGeometry)) {
      const box = new THREE.Box3().setFromObject(obj);
      // Exclude water-surface lily pads / sailboat mast / bridge
      if (box.min.z < 12.2 && box.max.y < 0.8) {
        minNorthStoneZ = Math.min(minNorthStoneZ, box.min.z);
      }
      if (box.max.z > 15.8 && box.max.y < 0.8) {
        maxSouthPierZ = Math.max(maxSouthPierZ, box.max.z);
      }
    }
  });

  // 1) North skipping ledge walkable boundary
  assert.equal(isPointWalkable(1.8, 10.71, 0.48), true);
  playerRig.root.position.set(1.8, 0, 10.71);
  playerRig.root.rotation.y = 0;
  animateCharacterRig(playerRig, 'interact', 0, Math.PI / 4, 0.1, 0, { lookPitch: 0.16 });
  playerRig.root.updateMatrixWorld(true);
  pBox.setFromObject(playerRig.bodyGroup);
  assert.ok(pBox.max.z < minNorthStoneZ - 0.02, `North shore interact (${pBox.max.z.toFixed(3)}) must clear north rocks/ledge (${minNorthStoneZ.toFixed(3)})`);

  // 2) South viewing pier walkable boundary (x = 2.22, z = 17.14)
  assert.equal(isPointWalkable(2.22, 17.14, 0.48), true);
  playerRig.root.position.set(2.22, 0, 17.14);
  playerRig.root.rotation.y = Math.PI;
  animateCharacterRig(playerRig, 'interact', 0, Math.PI / 4, 0.1, 0, { lookPitch: 0.16 });
  playerRig.root.updateMatrixWorld(true);
  pBox.setFromObject(playerRig.bodyGroup);
  assert.ok(pBox.min.z > maxSouthPierZ + 0.02, `South pier interact (${pBox.min.z.toFixed(3)}) must clear pier shore step/rocks (${maxSouthPierZ.toFixed(3)})`);

  // 3) Cedar bridge deck clearance vs east & west bridge handrails.
  // Slice W1: the bridge merges per material, so per-mesh Box3 centers can no
  // longer classify rails. Measure the rail edges from the merged RAIL mesh's
  // VERTICES instead (top rails + brass caps live in named meshes; the lantern
  // is a separate mesh and is correctly excluded).
  const railVertexEdges = (mesh: THREE.Mesh) => {
    const pos = mesh.geometry.getAttribute('position');
    let westEdge = -Infinity; // max world-x of west-side rail vertices
    let eastEdge = Infinity; // min world-x of east-side rail vertices
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + (mesh.position.x ?? 0) - 2.9; // bridge group anchor x
      if (wx < -3.0) westEdge = Math.max(westEdge, wx);
      if (wx > -2.8) eastEdge = Math.min(eastEdge, wx);
    }
    return { westEdge, eastEdge };
  };
  let westRailMaxX = -Infinity;
  let eastRailMinX = Infinity;
  for (const name of ['bridge_rails_warm', 'bridge_brass_caps']) {
    const mesh = bridgeSubGroup.children.find(
      (c): c is THREE.Mesh => c instanceof THREE.Mesh && c.name === name,
    );
    assert.ok(mesh, `expected merged rail mesh '${name}' for the clearance contract`);
    const { westEdge, eastEdge } = railVertexEdges(mesh);
    westRailMaxX = Math.max(westRailMaxX, westEdge);
    eastRailMinX = Math.min(eastRailMinX, eastEdge);
  }

  assert.equal(isPointWalkable(-2.9, 14.0, 0.48), true);
  playerRig.root.position.set(-2.9, getGroundHeightAt(-2.9, 14.0), 14.0);
  playerRig.root.rotation.y = Math.PI / 2; // Facing east across pond rail
  animateCharacterRig(playerRig, 'interact', 0, Math.PI / 4, 0.1, 0, { lookPitch: 0.16 });
  playerRig.root.updateMatrixWorld(true);
  pBox.setFromObject(playerRig.bodyGroup);
  assert.ok(pBox.max.x < eastRailMinX - 0.02, `Bridge interact (${pBox.max.x.toFixed(3)}) must clear east bridge rail (${eastRailMinX.toFixed(3)})`);
  assert.ok(pBox.min.x > westRailMaxX + 0.02, `Bridge body (${pBox.min.x.toFixed(3)}) must clear west bridge rail (${westRailMaxX.toFixed(3)})`);

  palette.disposeAll();
  dummyTex.dispose();
});

test('EnvironmentVisualController drives orchardRig.setGatheringVisual and orchardAmbientExtras across outcomes and seasons', () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');
  scene.fog = new THREE.Fog('#DCEBF2', 42, 86);

  let lastOutcome: string | undefined;
  let lastLanterns: boolean | undefined;
  let lastExtrasOpts:
    | { songbirdsActive: boolean; driftActive: boolean; season: string; windStrength: number }
    | undefined;

  const controller = new EnvironmentVisualController({
    scene,
    groundMat: new THREE.MeshStandardMaterial(),
    groveRig: {
      group: new THREE.Group(),
      crownBaseMat: new THREE.MeshStandardMaterial(),
      crownTopMat: new THREE.MeshStandardMaterial(),
    },
    hemiLight: new THREE.HemisphereLight(),
    sunLight: new THREE.DirectionalLight(),
    windowMaterials: [],
    lanternMat: new THREE.MeshStandardMaterial(),
    prototypeLanternMats: [],
    flowerGroups: [],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh: new THREE.Mesh(),
      ivyGroup: new THREE.Group(),
      ribbonMesh: new THREE.Mesh(),
    },
    fountainRig: {
      group: new THREE.Group(),
      waterMesh: new THREE.Mesh(),
      spoutParticles: new THREE.Group(),
    },
    bakeryTablesGroup: new THREE.Group(),
    festoonGroup: new THREE.Group(),
    noticeboardRig: { group: new THREE.Group(), flyers: [] },
    oakGlint: new THREE.Mesh(),
    mbFlag: new THREE.Mesh(),
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
    orchardRig: {
      group: new THREE.Group(),
      updateWind() {},
      setGatheringVisual(outcome, lanternsOn) {
        lastOutcome = outcome;
        lastLanterns = lanternsOn;
      },
      dispose() {},
    },
    orchardAmbientExtras: {
      group: new THREE.Group(),
      birdCount: 3,
      songbirds: [],
      driftCount: 10,
      update(_elapsed, opts) {
        lastExtrasOpts = opts;
      },
      dispose() {},
    },
  });

  const duskPicnic = {
    ...createFreshWorldState(),
    day: 24,
    season: 'autumn' as const,
    weather: 'sunlit' as const,
    minuteOfDay: 1080, // golden hour: lanterns on + leaf drift active
    sideFlags: {
      ...createFreshWorldState().sideFlags,
      orchardGatheringComplete: true,
      orchardGatheringOutcome: 'blossom_honey_picnic' as const,
    },
  };
  controller.update(composeEnvironmentState(duskPicnic), duskPicnic, duskPicnic.playerPos, 1.0, 0.03);
  assert.equal(lastOutcome, 'blossom_honey_picnic');
  assert.equal(lastLanterns, true);
  assert.equal(lastExtrasOpts?.driftActive, true);
  assert.equal(lastExtrasOpts?.season, 'autumn');

  // Rainy morning: hides both songbirds and petal drift while keeping cozy lanterns lit
  const rainy = { ...duskPicnic, season: 'spring' as const, weather: 'light_rain' as const, minuteOfDay: 540 };
  controller.update(composeEnvironmentState(rainy), rainy, rainy.playerPos, 1.5, 0.03);
  assert.equal(lastLanterns, true);
  assert.equal(lastExtrasOpts?.songbirdsActive, false);
  assert.equal(lastExtrasOpts?.driftActive, false);

  // Sunlit afternoon turns daytime lanterns down while keeping songbirds and drift active
  const sunlitAfternoon = { ...duskPicnic, season: 'spring' as const, weather: 'sunlit' as const, minuteOfDay: 840 };
  controller.update(composeEnvironmentState(sunlitAfternoon), sunlitAfternoon, sunlitAfternoon.playerPos, 1.8, 0.03);
  assert.equal(lastLanterns, false);
  assert.equal(lastExtrasOpts?.songbirdsActive, true);
  assert.equal(lastExtrasOpts?.driftActive, true);

  // Dry winter: keeps songbirds active, suppresses blossom/leaf drift
  const dryWinter = { ...duskPicnic, season: 'winter' as const, weather: 'breezy' as const, minuteOfDay: 600 };
  controller.update(composeEnvironmentState(dryWinter), dryWinter, dryWinter.playerPos, 2.0, 0.03);
  assert.equal(lastExtrasOpts?.songbirdsActive, true);
  assert.equal(lastExtrasOpts?.driftActive, false);

  controller.dispose();
});


// ─── R5 Pass 17: your windows answer the hearth ──────────────────────────────

interface Pass17Harness {
  controller: EnvironmentVisualController;
  windowMat: THREE.MeshStandardMaterial;
  willowMat: THREE.MeshStandardMaterial;
  dispose(): void;
}

function buildPass17Harness(): Pass17Harness {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');
  const groundMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const groveBaseMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const groveTopMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF' });
  const hemiLight = new THREE.HemisphereLight('#B5D7EB', '#7A664E', 0.54);
  const sunLight = new THREE.DirectionalLight('#FFF1D0', 1.52);
  const windowMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.22 });
  const willowMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.22 });
  const lanternMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.15 });
  const protoLanternMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.22 });
  const flowerA = new THREE.Group();
  const ivyGroup = new THREE.Group();
  const clapperMesh = new THREE.Mesh();
  const ribbonMesh = new THREE.Mesh();
  ribbonMesh.visible = false;
  const waterMesh = new THREE.Mesh();
  waterMesh.visible = false;
  const spoutParticles = new THREE.Group();
  spoutParticles.visible = false;
  const bakeryTablesGroup = new THREE.Group();
  bakeryTablesGroup.visible = false;
  const festoonGroup = new THREE.Group();
  festoonGroup.visible = false;
  const flyers = [new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()];
  const oakGlint = new THREE.Mesh();
  const mbFlag = new THREE.Mesh();
  const controller = new EnvironmentVisualController({
    scene,
    groundMat,
    groveRig: { group: new THREE.Group(), crownBaseMat: groveBaseMat, crownTopMat: groveTopMat },
    hemiLight,
    sunLight,
    windowMaterials: [windowMat],
    willowWindowMaterials: [willowMat],
    lanternMat,
    prototypeLanternMats: [protoLanternMat],
    flowerGroups: [flowerA],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh,
      ivyGroup,
      ribbonMesh,
    },
    fountainRig: { group: new THREE.Group(), waterMesh, spoutParticles },
    bakeryTablesGroup,
    festoonGroup,
    noticeboardRig: { group: new THREE.Group(), flyers },
    oakGlint,
    mbFlag,
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
  });
  return {
    controller,
    windowMat,
    willowMat,
    dispose() {
      controller.dispose();
    },
  };
}

function duskWorld(overrides: { hearthLit?: boolean; kettleWarmUntilMinute?: number }) {
  const base = createFreshWorldState();
  return {
    ...base,
    minuteOfDay: 1180,
    cottageState: {
      ...base.cottageState,
      hearthLit: overrides.hearthLit ?? true,
      kettleWarmUntilMinute: overrides.kettleWarmUntilMinute ?? 0,
    },
  };
}

test('R5 Pass 17: at dusk the cottage windows glow bright with a lit hearth, brighter with the kettle warm', () => {
  const h = buildPass17Harness();
  const lit = duskWorld({ hearthLit: true });
  h.controller.update(composeEnvironmentState(lit), lit, lit.playerPos, 0, 0);
  assert.equal(h.windowMat.emissiveIntensity, 2.1, 'Neighborhood windows keep the uniform dusk glow');
  assert.equal(h.willowMat.emissiveIntensity, 2.5, 'A lit hearth glows warmer than the neighborhood');

  const kettle = duskWorld({ hearthLit: true, kettleWarmUntilMinute: 1180 });
  h.controller.update(composeEnvironmentState(kettle), kettle, kettle.playerPos, 0, 0);
  assert.equal(h.willowMat.emissiveIntensity, 2.85, 'Kettle-warm windows breathe brighter');

  const cold = duskWorld({ hearthLit: false });
  h.controller.update(composeEnvironmentState(cold), cold, cold.playerPos, 0, 0);
  assert.equal(h.willowMat.emissiveIntensity, 0.3, 'A cold hearth reads as a dark home at dusk');
  assert.equal(h.windowMat.emissiveIntensity, 2.1, 'Neighbors are unaffected by the cold hearth');
  h.dispose();
});

test('R5 Pass 17: golden hour lifts a lit home and dims a cold one; daytime keeps neighborhood parity', () => {
  const h = buildPass17Harness();
  const golden = duskWorld({ hearthLit: true });
  golden.minuteOfDay = 1010; // golden hour
  h.controller.update(composeEnvironmentState(golden), golden, golden.playerPos, 0, 0);
  assert.equal(h.windowMat.emissiveIntensity, 0.9, 'Neighborhood golden glow unchanged');
  assert.ok(
    Math.abs(h.willowMat.emissiveIntensity - 0.9 * 1.39) < 1e-9,
    `A lit home reads warmer at golden hour (got ${h.willowMat.emissiveIntensity})`,
  );

  const goldenCold = duskWorld({ hearthLit: false });
  goldenCold.minuteOfDay = 1010;
  h.controller.update(composeEnvironmentState(goldenCold), goldenCold, goldenCold.playerPos, 0, 0);
  assert.ok(
    Math.abs(h.willowMat.emissiveIntensity - 0.9 * 0.55) < 1e-9,
    `Cold hearth dims golden windows but never black (got ${h.willowMat.emissiveIntensity})`,
  );

  const morning = duskWorld({ hearthLit: true });
  morning.minuteOfDay = 500;
  h.controller.update(composeEnvironmentState(morning), morning, morning.playerPos, 0, 0);
  assert.equal(h.willowMat.emissiveIntensity, h.windowMat.emissiveIntensity, 'Morning keeps parity');
  const morningCold = duskWorld({ hearthLit: false });
  morningCold.minuteOfDay = 500;
  h.controller.update(composeEnvironmentState(morningCold), morningCold, morningCold.playerPos, 0, 0);
  assert.equal(
    h.willowMat.emissiveIntensity,
    h.windowMat.emissiveIntensity,
    'Morning parity is hearth-independent',
  );
  h.dispose();
});

// ---------------------------------------------------------------------------
// WP-2 (world-environment initiative, audit-1d): pure weather/sun contracts.
// ---------------------------------------------------------------------------

test('WP-2: ambient drift rule — calm winter days finally get snowfall, rain stays exclusive', () => {
  // Winter: flurries on every calm weather...
  assert.equal(shouldShowAmbientDrift('sunlit', 'winter'), true);
  assert.equal(shouldShowAmbientDrift('misty_morning', 'winter'), true);
  assert.equal(shouldShowAmbientDrift('breezy', 'winter'), true);
  // ...but never while the rain streaks are up (no double precipitation).
  assert.equal(shouldShowAmbientDrift('light_rain', 'winter'), false);
  // Non-winter contract unchanged: breezy drift + the signature sunlit spring petals.
  assert.equal(shouldShowAmbientDrift('breezy', 'summer'), true);
  assert.equal(shouldShowAmbientDrift('sunlit', 'spring'), true);
  assert.equal(shouldShowAmbientDrift('sunlit', 'summer'), false);
  assert.equal(shouldShowAmbientDrift('sunlit', 'autumn'), false);
  assert.equal(shouldShowAmbientDrift('misty_morning', 'spring'), false);
  assert.equal(shouldShowAmbientDrift('light_rain', 'spring'), false);
});

test('WP-2: sun placement derives from the composer sunElevation/sunAzimuth outputs', () => {
  // Composer outputs: elevation = max(0.18, sin(tNorm*PI)*1.12), azimuth = 0.5 + tNorm*1.9.
  const elevationAt = (tNorm: number) => Math.max(0.18, Math.sin(tNorm * Math.PI) * 1.12);
  const azimuthAt = (tNorm: number) => 0.5 + tNorm * 1.9;

  // Morning (tNorm 0.1): elevation 0.346 rad -> a low ~10.2-unit morning sun, east-ish.
  const morning = computeSunPlacement(elevationAt(0.1), azimuthAt(0.1));
  assert.ok(Math.abs(morning.y - Math.sin(elevationAt(0.1)) * 30) < 1e-9);
  assert.ok(Math.abs(morning.x - Math.cos(azimuthAt(0.1)) * 26) < 1e-9);
  assert.equal(morning.z, 16);
  assert.ok(morning.y < 16, 'morning sun must stay low');

  // Midday (tNorm 0.5): the sun crowns the arc — sin(1.12)*30 ≈ 27.0, due-west sweep.
  const noon = computeSunPlacement(elevationAt(0.5), azimuthAt(0.5));
  assert.ok(Math.abs(noon.y - Math.sin(1.12) * 30) < 1e-9);
  assert.ok(noon.y > 24, 'midday sun must clear the rooftops');

  // Dusk (tNorm 1.0): elevation hits the 0.18 rad composer floor and the 8-unit light
  // floor clamps the height; azimuth reaches the R-01 sweep end (2.4).
  const dusk = computeSunPlacement(elevationAt(1.0), azimuthAt(1.0));
  assert.equal(dusk.y, 8, 'dusk sun clamps to the 8-unit floor');
  assert.ok(Math.abs(dusk.x - Math.cos(2.4) * 26) < 1e-9);

  // The floor is total: even a degenerate elevation can never dip below 8.
  assert.equal(computeSunPlacement(-0.5, 1).y, 8);
});

test('Village Post: upgraded Willow Mailbox toggles cubby postcard parcels and unread seal glow dynamically', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#DCEBF2');

  const willowMailbox = buildWillowMailbox({
    palette,
    shadowTex: dummyTex,
    terracottaRoofTex: dummyTex,
    windowMaterials: [],
    lanternMaterials: [],
    flowerGroups: [],
  });
  assert.equal(willowMailbox.cubbyParcels?.length, 3);
  assert.ok(willowMailbox.unreadSealMat);

  const controller = new EnvironmentVisualController({
    scene,
    groundMat: new THREE.MeshStandardMaterial(),
    groveRig: {
      group: new THREE.Group(),
      crownBaseMat: new THREE.MeshStandardMaterial(),
      crownTopMat: new THREE.MeshStandardMaterial(),
    },
    hemiLight: new THREE.HemisphereLight(),
    sunLight: new THREE.DirectionalLight(),
    windowMaterials: [],
    lanternMat: new THREE.MeshStandardMaterial(),
    prototypeLanternMats: [],
    flowerGroups: [],
    gazeboRig: {
      group: new THREE.Group(),
      bellPivot: new THREE.Group(),
      bellMesh: new THREE.Mesh(),
      clapperMesh: new THREE.Mesh(),
      ivyGroup: new THREE.Group(),
      ribbonMesh: new THREE.Mesh(),
    },
    fountainRig: { group: new THREE.Group(), waterMesh: new THREE.Mesh(), spoutParticles: new THREE.Group() },
    bakeryTablesGroup: new THREE.Group(),
    festoonGroup: new THREE.Group(),
    noticeboardRig: { group: new THREE.Group(), flyers: [] },
    oakGlint: new THREE.Mesh(),
    mbFlag: willowMailbox.flagMesh,
    willowMailbox,
    bellSwingVelRef: { current: 0 },
    isSoftwareGl: true,
  });

  // Fresh world: 1 unread welcome letter, 0 sent postcards
  let world = createFreshWorldState();
  controller.update(composeEnvironmentState(world), world, world.playerPos, 0, 0);
  assert.equal(willowMailbox.unreadSealMat!.emissiveIntensity, 0.85);
  assert.equal(willowMailbox.cubbyParcels!.filter((p) => p.visible).length, 0);

  // Reply to welcome letter: 1 cubby parcel visible, all unread read -> crest calms to 0
  world = replyToLetterAction(world, 'welcome_committee', 'excited_to_explore').nextWorld;
  controller.update(composeEnvironmentState(world), world, world.playerPos, 0.1, 0.03);
  assert.equal(willowMailbox.unreadSealMat!.emissiveIntensity, 0);
  assert.equal(willowMailbox.cubbyParcels!.filter((p) => p.visible).length, 1);

  // Send two more greeting cards -> all 3 cubby parcels stacked
  world = {
    ...world,
    residents: {
      ...world.residents,
      clara: { ...world.residents.clara, met: true },
      arthur: { ...world.residents.arthur, met: true },
    },
  };
  world = sendGreetingPostcardAction(world, 'clara', 'cobble_sketch').nextWorld;
  world = sendGreetingPostcardAction(world, 'arthur', 'tea_steam').nextWorld;
  controller.update(composeEnvironmentState(world), world, world.playerPos, 0.2, 0.03);
  assert.equal(willowMailbox.cubbyParcels!.filter((p) => p.visible).length, 3);

  controller.dispose();
  willowMailbox.unreadSealMat!.dispose();
  palette.disposeAll();
  dummyTex.dispose();
});

