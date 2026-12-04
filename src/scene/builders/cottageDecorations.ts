/**
 * cottageDecorations.ts — Handcrafted 3D Interior & Porch Decorating Rigs.
 *
 * Implements PREMIUM HANDCRAFTED STORYBOOK DIORAMA multi-part geometry for:
 * - Cottage Interior: Rug styles, Bed textiles, Window reading corner furniture,
 *   Table linens & tapers, Ambient lamps & rafter stars, North wall art, West window curtains.
 * - Willow Step Porch: Porch seating + doorstep welcome mats + overhead eave bunting/chimes/lights.
 *
 * Rendering & Cutaway Contracts:
 * - Every material comes from shared MaterialPalette or tracked per-instance emissive materials.
 * - Zero per-frame allocations inside `update()` (scalar visibility, rotation, and emissive updates only).
 * - Wall/ceiling mounted pieces carry `shellSide` ('N' | 'W') + `shellFull = true` so camera cutaway
 *   stows them alongside their supporting wall.
 * - Default variant selection leaves the baseline cottage & porch 100% parity-identical to Day 1.
 */

import * as THREE from 'three';
import { getActiveDecorSelections } from '../../game/decorating';
import { TimePhase, WorldState } from '../../game/types';
import { addStaticContactShadow } from '../contactShadows';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { ShellSide } from '../roomFraming';

export interface CottageInteriorDecorHandles {
  defaultRugGroup: THREE.Group;
  defaultBeddingGroup: THREE.Group;
  defaultTableRunnerGroup: THREE.Group;
  defaultLampGroup: THREE.Group;
  defaultNorthArtGroup: THREE.Group;
  defaultCurtainGroup: THREE.Group;
}

export interface CottageInteriorDecorRig {
  group: THREE.Group;
  rugVariants: Record<string, THREE.Group>;
  beddingVariants: Record<string, THREE.Group>;
  cornerVariants: Record<string, THREE.Group>;
  tableVariants: Record<string, THREE.Group>;
  lampVariants: Record<string, THREE.Group>;
  northArtVariants: Record<string, THREE.Group>;
  curtainVariants: Record<string, THREE.Group>;
  update(world: WorldState, phase: TimePhase, elapsed: number): void;
  dispose(): void;
}

function tagSubtreeShell(obj: THREE.Object3D, side: ShellSide): void {
  obj.userData.shellSide = side;
  obj.userData.shellFull = true;
}

export function buildCottageInteriorDecorRig(
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  defaults: CottageInteriorDecorHandles,
): CottageInteriorDecorRig {
  const group = new THREE.Group();
  group.name = 'cottage_decor_rig';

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
  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.76, 0.04, {
    mapSet: 'timber-dark',
  });
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04, {
    mapSet: 'timber-dark',
  });
  const sageMat = palette.standard(STORYBOOK_PALETTE.sageShutter, 0.78, 0.02, {
    mapSet: 'fabric',
  });
  const terracottaMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.72, 0.02, {
    mapSet: 'fabric',
  });
  const linenMat = palette.standard('#F5EEE0', 0.88, 0.0, { mapSet: 'fabric' });
  const honeyMat = palette.standard('#E5A93C', 0.74, 0.02, { mapSet: 'fabric' });
  const indigoMat = palette.standard('#4E6280', 0.82, 0.02, { mapSet: 'fabric' });
  const tealLoomMat = palette.standard('#6496A6', 0.82, 0.02, { mapSet: 'fabric' });
  const seafoamMat = palette.standard('#CFE3E8', 0.85, 0.01, { mapSet: 'fabric' });
  const wickerMat = palette.standard('#C9A462', 0.82, 0.03, { mapSet: 'timber-light' });
  const ceramicMat = palette.standard(STORYBOOK_PALETTE.ceramicCream, 0.38, 0.04, {
    envMapIntensity: 0.6,
  });
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86, {
    envMapIntensity: 1.0,
  });
  const copperMat = palette.standard('#C56B45', 0.28, 0.82, { envMapIntensity: 0.9 });
  const ironMat = palette.standard(STORYBOOK_PALETTE.wroughtIron, 0.45, 0.65);
  const foliageMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.82, 0.0);
  const corkMat = palette.standard('#C7A274', 0.88, 0.02);
  const mirrorMat = palette.standard('#DAE6EB', 0.14, 0.75, { envMapIntensity: 1.1 });

  // Per-instance emissive lamp & candle flame materials
  const warmGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFDD99',
      emissive: '#FFB347',
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.04,
    }),
  );
  const fairyBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFEAC2',
      emissive: '#FFC15E',
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.05,
    }),
  );

  // -------------------------------------------------------------------------
  // 1. FLOOR RUGS (centered in NW/Center Hearth Parlor at -1.85, 0, -0.75)
  // -------------------------------------------------------------------------
  const rugCenter = new THREE.Vector3(-1.85, 0, -0.75);

  const rugMeadowLoom = new THREE.Group();
  rugMeadowLoom.position.copy(rugCenter);
  {
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.05, 0.022, 2.24)), linenMat);
    base.position.y = 0.012;
    base.receiveShadow = true;
    rugMeadowLoom.add(base);
    for (const sx of [-1.25, -0.98, 0.98, 1.25]) {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.008, 2.22)), sageMat);
      band.position.set(sx, 0.026, 0);
      band.receiveShadow = true;
      rugMeadowLoom.add(band);
    }
    const inlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.008, 0.9)), honeyMat);
    inlay.rotation.y = Math.PI * 0.25;
    inlay.position.y = 0.027;
    inlay.receiveShadow = true;
    rugMeadowLoom.add(inlay);
    for (const endX of [-1.56, 1.56]) {
      for (let fz = -0.9; fz <= 0.91; fz += 0.3) {
        const tassel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.01, 0.05)), linenMat);
        tassel.position.set(endX, 0.01, fz);
        rugMeadowLoom.add(tassel);
      }
    }
  }
  rugMeadowLoom.visible = false;
  group.add(rugMeadowLoom);

  const rugHoneyCheck = new THREE.Group();
  rugHoneyCheck.position.copy(rugCenter);
  {
    const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.16, 0.02, 2.32)), cedarDarkMat);
    rim.position.y = 0.01;
    rim.receiveShadow = true;
    rugHoneyCheck.add(rim);
    const tileW = 0.5;
    const tileD = 0.44;
    const tileGeo = trackGeo(new THREE.BoxGeometry(tileW - 0.015, 0.01, tileD - 0.015));
    const checkMats = [honeyMat, terracottaMat, linenMat];
    for (let ix = 0; ix < 6; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const tile = new THREE.Mesh(tileGeo, checkMats[(ix + iz) % 3]);
        tile.position.set((ix - 2.5) * tileW, 0.024, (iz - 2) * tileD);
        tile.receiveShadow = true;
        rugHoneyCheck.add(tile);
      }
    }
  }
  rugHoneyCheck.visible = false;
  group.add(rugHoneyCheck);

  const rugPondWeave = new THREE.Group();
  rugPondWeave.position.copy(rugCenter);
  {
    const outer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.56, 1.58, 0.022, 24)), tealLoomMat);
    outer.scale.set(1.22, 1, 0.85);
    outer.position.y = 0.012;
    outer.receiveShadow = true;
    const mid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.16, 1.18, 0.026, 24)), seafoamMat);
    mid.scale.set(1.2, 1, 0.82);
    mid.position.y = 0.015;
    mid.receiveShadow = true;
    const center = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.7, 0.03, 24)), linenMat);
    center.scale.set(1.18, 1, 0.8);
    center.position.y = 0.018;
    center.receiveShadow = true;
    rugPondWeave.add(outer, mid, center);
  }
  rugPondWeave.visible = false;
  group.add(rugPondWeave);

  // -------------------------------------------------------------------------
  // 2. BEDDING QUILTS & THROWS (centered at bedGroup origin -4.06, 0, 2.7)
  // -------------------------------------------------------------------------
  const makeBeddingVariant = (quiltMat: THREE.Material, bandMat: THREE.Material, bolsterMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(-4.06, 0, 2.7);
    const mainQuilt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.205, 1.445)), quiltMat);
    mainQuilt.position.set(0.24, 0.492, 0);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.214, 1.455)), bandMat);
    band.position.set(-0.08, 0.496, 0);
    const bolster = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 1.18, 10)), bolsterMat);
    bolster.rotation.x = Math.PI * 0.5;
    bolster.position.set(-0.34, 0.62, 0);
    g.add(mainQuilt, band, bolster);
    g.visible = false;
    group.add(g);
    return g;
  };

  const bedSunlitLinen = makeBeddingVariant(linenMat, honeyMat, terracottaMat);
  const bedIndigoStar = makeBeddingVariant(indigoMat, linenMat, honeyMat);
  const bedBotanicalThrow = makeBeddingVariant(sageMat, honeyMat, linenMat);

  // -------------------------------------------------------------------------
  // 3. WINDOW READING CORNER (x: -4.68, z: -1.92, clears hearth & west curtain)
  // -------------------------------------------------------------------------
  const cornerOrigin = new THREE.Vector3(-4.68, 0, -1.92);

  const cornerBench = new THREE.Group();
  cornerBench.position.copy(cornerOrigin);
  addStaticContactShadow(cornerBench, shadowTex, 0.72, 0.62, 0.3, 0.02);
  {
    for (const [lx, lz] of [
      [-0.22, -0.2],
      [0.22, -0.2],
      [-0.22, 0.2],
      [0.22, 0.2],
    ]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.38, 0.06)), cedarDarkMat);
      leg.position.set(lx, 0.19, lz);
      cornerBench.add(leg);
    }
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.06, 0.5)), cedarWarmMat);
    seat.position.y = 0.4;
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.065, 0.44)), terracottaMat);
    cushion.position.set(0.02, 0.455, 0);
    const bolster = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 8)), linenMat);
    bolster.rotation.x = Math.PI * 0.5;
    bolster.position.set(-0.18, 0.52, 0);
    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.5)), cedarDarkMat);
    backrest.position.set(-0.26, 0.6, 0);
    cornerBench.add(seat, cushion, bolster, backrest);
  }
  cornerBench.visible = false;
  group.add(cornerBench);

  const cornerBookNook = new THREE.Group();
  cornerBookNook.position.copy(cornerOrigin);
  addStaticContactShadow(cornerBookNook, shadowTex, 0.75, 0.68, 0.3, 0.02);
  {
    // Slatted wooden orchard crate + stacked books
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.36)), cedarWarmMat);
    crate.position.set(-0.08, 0.16, -0.06);
    const crateTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.05, 0.39)), cedarDarkMat);
    crateTrim.position.set(-0.08, 0.31, -0.06);
    const bookColors = [sageMat, terracottaMat, linenMat, indigoMat];
    for (let i = 0; i < 4; i++) {
      const book = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24 - i * 0.015, 0.042, 0.18 - i * 0.01)),
        bookColors[i],
      );
      book.position.set(-0.08 + (i % 2) * 0.015, 0.355 + i * 0.043, -0.06);
      book.rotation.y = (i - 1.5) * 0.14;
      cornerBookNook.add(book);
    }
    // Round woven floor pouf next to crate
    const poufBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 14)), sageMat);
    poufBody.position.set(0.18, 0.1, 0.14);
    const poufPiping = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.2, 0.016, 6, 14)), linenMat);
    poufPiping.rotation.x = Math.PI * 0.5;
    poufPiping.position.set(0.18, 0.19, 0.14);
    cornerBookNook.add(crate, crateTrim, poufBody, poufPiping);
  }
  cornerBookNook.visible = false;
  group.add(cornerBookNook);

  const cornerWickerChair = new THREE.Group();
  cornerWickerChair.position.copy(cornerOrigin);
  addStaticContactShadow(cornerWickerChair, shadowTex, 0.72, 0.66, 0.32, 0.02);
  {
    for (const [lx, lz] of [
      [-0.18, -0.17],
      [0.18, -0.17],
      [-0.18, 0.17],
      [0.18, 0.17],
    ]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.016, 0.28, 6)), cedarDarkMat);
      leg.position.set(lx, 0.14, lz);
      cornerWickerChair.add(leg);
    }
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.22, 0.16, 14)), wickerMat);
    bowl.position.y = 0.34;
    const backShell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.27, 0.26, 0.36, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9)),
      wickerMat,
    );
    backShell.position.y = 0.54;
    const cushion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.23, 0.08, 14)), linenMat);
    cushion.position.set(0.03, 0.44, 0);
    // Brass corner reading lamp standing right beside chair
    const lampPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.85, 6)), brassMat);
    lampPole.position.set(-0.22, 0.425, 0.2);
    const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 10)), brassMat);
    lampBase.position.set(-0.22, 0.015, 0.2);
    const lampShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.12, 10)), warmGlowMat);
    lampShade.position.set(-0.22, 0.86, 0.2);
    cornerWickerChair.add(bowl, backShell, cushion, lampPole, lampBase, lampShade);
  }
  cornerWickerChair.visible = false;
  group.add(cornerWickerChair);

  // -------------------------------------------------------------------------
  // 4. OAK TABLE DRESSINGS (centered on tableGroup 0.45, 0, 0.55)
  // -------------------------------------------------------------------------
  const tableOrigin = new THREE.Vector3(0.45, 0, 0.55);

  const tableEmbroideredSage = new THREE.Group();
  tableEmbroideredSage.position.copy(tableOrigin);
  {
    const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.016, 1.18)), sageMat);
    runner.position.y = 0.767;
    const endDropN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.02)), sageMat);
    endDropN.position.set(0, 0.7, -0.59);
    const endDropS = endDropN.clone();
    endDropS.position.set(0, 0.7, 0.59);
    const brassHolder = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.048, 0.04, 10)), brassMat);
    brassHolder.position.set(0.14, 0.79, 0.34);
    const candleStick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.12, 8)), linenMat);
    candleStick.position.set(0.14, 0.86, 0.34);
    const flame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 6, 6)), warmGlowMat);
    flame.position.set(0.14, 0.935, 0.34);
    tableEmbroideredSage.add(runner, endDropN, endDropS, brassHolder, candleStick, flame);
  }
  tableEmbroideredSage.visible = false;
  group.add(tableEmbroideredSage);

  const tableTeaMats = new THREE.Group();
  tableTeaMats.position.copy(tableOrigin);
  {
    for (const [mx, mz] of [
      [-0.31, 0.17],
      [0.32, 0.18],
    ]) {
      const mat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.15, 0.004, 14)), honeyMat);
      mat.position.set(mx, 0.762, mz);
      const inner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.004, 14)), linenMat);
      inner.position.set(mx, 0.7625, mz);
      tableTeaMats.add(mat, inner);
    }
    const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.012, 0.94)), linenMat);
    runner.position.y = 0.765;
    tableTeaMats.add(runner);
  }
  tableTeaMats.visible = false;
  group.add(tableTeaMats);

  const tableFestivalRunner = new THREE.Group();
  tableFestivalRunner.position.copy(tableOrigin);
  {
    const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.014, 1.14)), terracottaMat);
    runner.position.y = 0.766;
    const goldBorder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.017, 1.06)), honeyMat);
    goldBorder.position.y = 0.767;
    for (const [cx, cz] of [
      [-0.14, 0.36],
      [-0.08, -0.4],
    ]) {
      const holder = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.05, 10)), brassMat);
      holder.position.set(cx, 0.795, cz);
      const wax = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 8)), linenMat);
      wax.position.set(cx, 0.87, cz);
      const flame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.017, 6, 6)), warmGlowMat);
      flame.position.set(cx, 0.95, cz);
      tableFestivalRunner.add(holder, wax, flame);
    }
    tableFestivalRunner.add(runner, goldBorder);
  }
  tableFestivalRunner.visible = false;
  group.add(tableFestivalRunner);

  // -------------------------------------------------------------------------
  // 5. AMBIENT LAMP & RAFTER STAR GARLAND (desk spot 2.95 + 0.44, 0.78, 3.25 - 0.14)
  // -------------------------------------------------------------------------
  const deskLampPos = new THREE.Vector3(3.39, 0.78, 3.11);

  const lampAmberHurricane = new THREE.Group();
  lampAmberHurricane.position.copy(deskLampPos);
  {
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12)), ironMat);
    base.position.y = 0.02;
    const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 12)), brassMat);
    collar.position.y = 0.055;
    const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 12)), warmGlowMat);
    dome.position.y = 0.19;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.07, 10)), copperMat);
    cap.position.y = 0.335;
    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.055, 0.01, 5, 10, Math.PI)), brassMat);
    handle.position.y = 0.37;
    lampAmberHurricane.add(base, collar, dome, cap, handle);
  }
  lampAmberHurricane.visible = false;
  group.add(lampAmberHurricane);

  const lampMushroomCeramic = new THREE.Group();
  lampMushroomCeramic.position.copy(deskLampPos);
  {
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.078, 0.22, 12)), ceramicMat);
    stem.position.y = 0.11;
    const underGlow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.06, 0.04, 12)), warmGlowMat);
    underGlow.position.y = 0.22;
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      terracottaMat,
    );
    cap.position.y = 0.22;
    for (const [sx, sy, sz] of [
      [-0.08, 0.31, 0.06],
      [0.07, 0.33, -0.05],
      [0.02, 0.36, 0.07],
    ]) {
      const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 7, 6)), linenMat);
      dot.position.set(sx, sy, sz);
      lampMushroomCeramic.add(dot);
    }
    lampMushroomCeramic.add(stem, underGlow, cap);
  }
  lampMushroomCeramic.visible = false;
  group.add(lampMushroomCeramic);

  const lampStarGarland = new THREE.Group();
  {
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 5.6, 5)), cedarDarkMat);
    cord.rotation.z = Math.PI * 0.5;
    cord.position.set(0.0, 2.48, -2.35);
    lampStarGarland.add(cord);
    for (let i = 0; i < 6; i++) {
      const sx = -2.25 + i * 0.9;
      const drop = 0.12 + (i % 2) * 0.08;
      const string = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, drop, 4)), linenMat);
      string.position.set(sx, 2.48 - drop * 0.5, -2.35);
      const starA = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.095, 0)), fairyBulbMat);
      starA.scale.set(1.0, 1.0, 0.35);
      starA.position.set(sx, 2.48 - drop, -2.35);
      lampStarGarland.add(string, starA);
    }
    tagSubtreeShell(lampStarGarland, 'N');
  }
  lampStarGarland.visible = false;
  group.add(lampStarGarland);

  // -------------------------------------------------------------------------
  // 6. NORTH WALL DISPLAY (-0.1, 1.72, -3.76, tagged 'N' for shell cutaway)
  // -------------------------------------------------------------------------
  const northArtSpot = new THREE.Vector3(-0.1, 1.72, -3.76);

  const artWovenTapestry = new THREE.Group();
  artWovenTapestry.position.copy(northArtSpot);
  {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 8)), cedarDarkMat);
    rod.rotation.z = Math.PI * 0.5;
    rod.position.y = 0.24;
    const cloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.032)), terracottaMat);
    cloth.position.y = 0.01;
    const bandMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.425, 0.14, 0.036)), linenMat);
    bandMid.position.y = 0.03;
    const bandLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.425, 0.1, 0.036)), sageMat);
    bandLow.position.y = -0.13;
    const diamond = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.1, 0.042)), honeyMat);
    diamond.rotation.z = Math.PI * 0.25;
    diamond.position.y = 0.03;
    for (let tx = -0.15; tx <= 0.16; tx += 0.075) {
      const fringe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.008, 0.09, 5)), linenMat);
      fringe.position.set(tx, -0.25, 0);
      artWovenTapestry.add(fringe);
    }
    artWovenTapestry.add(rod, cloth, bandMid, bandLow, diamond);
    tagSubtreeShell(artWovenTapestry, 'N');
  }
  artWovenTapestry.visible = false;
  group.add(artWovenTapestry);

  const artPostcardsTrio = new THREE.Group();
  artPostcardsTrio.position.copy(northArtSpot);
  {
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.44, 0.032)), cedarWarmMat);
    const cork = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.37, 0.038)), corkMat);
    const cardColors = [tealLoomMat, sageMat, terracottaMat];
    const offsets: Array<[number, number, number]> = [
      [-0.16, 0.06, -0.08],
      [0.02, -0.04, 0.06],
      [0.16, 0.07, -0.04],
    ];
    artPostcardsTrio.add(board, cork);
    offsets.forEach(([ox, oy, rot], idx) => {
      const cardMat = trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.012));
      const card = new THREE.Mesh(cardMat, linenMat);
      card.position.set(ox, oy, 0.024);
      card.rotation.z = rot;
      const paint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.1, 0.015)), cardColors[idx]);
      paint.position.set(ox, oy, 0.026);
      paint.rotation.z = rot;
      const pin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 6, 6)), brassMat);
      pin.position.set(ox, oy + 0.055, 0.036);
      artPostcardsTrio.add(card, paint, pin);
    });
    tagSubtreeShell(artPostcardsTrio, 'N');
  }
  artPostcardsTrio.visible = false;
  group.add(artPostcardsTrio);

  const artCopperSconces = new THREE.Group();
  artCopperSconces.position.copy(northArtSpot);
  {
    const mirrorRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 18)), brassMat);
    mirrorRim.rotation.x = Math.PI * 0.5;
    const mirrorFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.042, 18)), mirrorMat);
    mirrorFace.rotation.x = Math.PI * 0.5;
    artCopperSconces.add(mirrorRim, mirrorFace);
    for (const side of [-0.32, 0.32]) {
      const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.08)), copperMat);
      bracket.position.set(side, -0.04, 0.02);
      const candle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.11, 8)), linenMat);
      candle.position.set(side, 0.05, 0.05);
      const flame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), warmGlowMat);
      flame.position.set(side, 0.12, 0.05);
      artCopperSconces.add(bracket, candle, flame);
    }
    tagSubtreeShell(artCopperSconces, 'N');
  }
  artCopperSconces.visible = false;
  group.add(artCopperSconces);

  // -------------------------------------------------------------------------
  // 7. WEST WINDOW CURTAINS (-5.22, 1.5, -0.45, tagged 'W' for shell cutaway)
  // -------------------------------------------------------------------------
  const makeCurtainSet = (panelMat: THREE.Material, tieMat: THREE.Material, addValance: boolean) => {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 1.18, 0.35)), panelMat);
      panel.position.set(-5.22, 1.5, -0.45 + side * 0.86);
      panel.rotation.z = -side * 0.02;
      const tie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.078, 0.018, 5, 10)), tieMat);
      tie.position.set(-5.2, 1.28, -0.45 + side * 0.83);
      tie.rotation.y = Math.PI * 0.5;
      g.add(panel, tie);
    }
    if (addValance) {
      const pelmet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.16, 1.98)), panelMat);
      pelmet.position.set(-5.2, 2.15, -0.45);
      g.add(pelmet);
    }
    tagSubtreeShell(g, 'W');
    g.visible = false;
    group.add(g);
    return g;
  };

  const curtainSage = makeCurtainSet(sageMat, terracottaMat, false);
  const curtainTerracotta = makeCurtainSet(terracottaMat, linenMat, true);

  const curtainFairyIvy = new THREE.Group();
  {
    for (let i = 0; i < 9; i++) {
      const z = -1.27 + i * 0.205;
      const drop = Math.sin((i / 8) * Math.PI) * 0.14;
      const leaf = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.065, 0)), foliageMat);
      leaf.scale.set(0.6, 0.8, 1.1);
      leaf.position.set(-5.18, 2.12 - drop * 0.6, z);
      curtainFairyIvy.add(leaf);
      if (i % 2 === 1) {
        const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.025, 7, 6)), fairyBulbMat);
        bulb.position.set(-5.16, 2.06 - drop * 0.6, z);
        curtainFairyIvy.add(bulb);
      }
    }
    tagSubtreeShell(curtainFairyIvy, 'W');
  }
  curtainFairyIvy.visible = false;
  group.add(curtainFairyIvy);

  const rugVariants: Record<string, THREE.Group> = {
    meadow_loom: rugMeadowLoom,
    honey_check: rugHoneyCheck,
    pond_mosaic_weave: rugPondWeave,
  };
  const beddingVariants: Record<string, THREE.Group> = {
    sunlit_linen: bedSunlitLinen,
    indigo_star_quilt: bedIndigoStar,
    botanical_throw: bedBotanicalThrow,
  };
  const cornerVariants: Record<string, THREE.Group> = {
    window_tea_bench: cornerBench,
    book_crate_nook: cornerBookNook,
    wicker_armchair: cornerWickerChair,
  };
  const tableVariants: Record<string, THREE.Group> = {
    embroidered_sage: tableEmbroideredSage,
    tea_mat_trio: tableTeaMats,
    festival_runner: tableFestivalRunner,
  };
  const lampVariants: Record<string, THREE.Group> = {
    amber_hurricane: lampAmberHurricane,
    mushroom_ceramic: lampMushroomCeramic,
    star_garland: lampStarGarland,
  };
  const northArtVariants: Record<string, THREE.Group> = {
    woven_tapestry: artWovenTapestry,
    postcards_trio: artPostcardsTrio,
    copper_sconces: artCopperSconces,
  };
  const curtainVariants: Record<string, THREE.Group> = {
    sage_gingham: curtainSage,
    terracotta_velvet: curtainTerracotta,
    fairy_ivy_drape: curtainFairyIvy,
  };

  function update(world: WorldState, phase: TimePhase, elapsed: number): void {
    const sel = getActiveDecorSelections(world);

    // 1. Rugs
    defaults.defaultRugGroup.visible = sel.rug_style === 'braided_hearth';
    rugMeadowLoom.visible = sel.rug_style === 'meadow_loom';
    rugHoneyCheck.visible = sel.rug_style === 'honey_check';
    rugPondWeave.visible = sel.rug_style === 'pond_mosaic_weave';

    // 2. Bedding
    defaults.defaultBeddingGroup.visible = sel.bedding_style === 'terracotta_patchwork';
    bedSunlitLinen.visible = sel.bedding_style === 'sunlit_linen';
    bedIndigoStar.visible = sel.bedding_style === 'indigo_star_quilt';
    bedBotanicalThrow.visible = sel.bedding_style === 'botanical_throw';

    // 3. Reading Corner
    cornerBench.visible = sel.reading_corner === 'window_tea_bench';
    cornerBookNook.visible = sel.reading_corner === 'book_crate_nook';
    cornerWickerChair.visible = sel.reading_corner === 'wicker_armchair';

    // 4. Table Dressing
    defaults.defaultTableRunnerGroup.visible = sel.table_dressing === 'plain_linen';
    tableEmbroideredSage.visible = sel.table_dressing === 'embroidered_sage';
    tableTeaMats.visible = sel.table_dressing === 'tea_mat_trio';
    tableFestivalRunner.visible = sel.table_dressing === 'festival_runner';

    // 5. Lamps (star_garland keeps desk brass lamp on while hanging glowing stars overhead)
    const showDefaultLamp =
      sel.ambient_lamp === 'brass_almanac_lamp' || sel.ambient_lamp === 'star_garland';
    defaults.defaultLampGroup.visible = showDefaultLamp;
    lampAmberHurricane.visible = sel.ambient_lamp === 'amber_hurricane';
    lampMushroomCeramic.visible = sel.ambient_lamp === 'mushroom_ceramic';
    lampStarGarland.visible = sel.ambient_lamp === 'star_garland';

    // 6. North Wall Art
    defaults.defaultNorthArtGroup.visible = sel.north_wall_art === 'botanical_duo';
    artWovenTapestry.visible = sel.north_wall_art === 'woven_tapestry';
    artPostcardsTrio.visible = sel.north_wall_art === 'postcards_trio';
    artCopperSconces.visible = sel.north_wall_art === 'copper_sconces';

    // 7. West Window Curtains (fairy_ivy_drape layers lushly over default cream linen)
    const showCreamCurtains =
      sel.west_wall_curtains === 'cream_linen' || sel.west_wall_curtains === 'fairy_ivy_drape';
    defaults.defaultCurtainGroup.visible = showCreamCurtains;
    curtainSage.visible = sel.west_wall_curtains === 'sage_gingham';
    curtainTerracotta.visible = sel.west_wall_curtains === 'terracotta_velvet';
    curtainFairyIvy.visible = sel.west_wall_curtains === 'fairy_ivy_drape';

    // Gentle golden-hour & dusk glow modulation (zero alloc)
    const pulse = Math.sin(elapsed * 2.4) * 0.08;
    if (phase === 'dusk') {
      warmGlowMat.emissiveIntensity = 1.65 + pulse;
      fairyBulbMat.emissiveIntensity = 1.85 + pulse;
    } else if (phase === 'golden') {
      warmGlowMat.emissiveIntensity = 0.95 + pulse * 0.6;
      fairyBulbMat.emissiveIntensity = 1.15 + pulse * 0.6;
    } else {
      warmGlowMat.emissiveIntensity = 0.28;
      fairyBulbMat.emissiveIntensity = 0.35;
    }
  }

  function dispose(): void {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    group,
    rugVariants,
    beddingVariants,
    cornerVariants,
    tableVariants,
    lampVariants,
    northArtVariants,
    curtainVariants,
    update,
    dispose,
  };
}

// ============================================================================
// Exterior Willow Step Porch Decorating Rig
// Mounted inside buildWillowStepCottage (willowLaneDiorama.ts)
// ============================================================================

export interface WillowPorchDecorHandles {
  defaultBenchGroup: THREE.Group;
  porchStartX: number;
  porchEndX: number;
  postX: number;
  deckY: number;
}

export interface WillowPorchDecorRig {
  group: THREE.Group;
  seatingVariants: Record<string, THREE.Group>;
  trimVariants: Record<string, THREE.Group>;
  update(world: WorldState | undefined, elapsed: number, phase?: TimePhase): void;
  dispose(): void;
}

export function buildWillowPorchDecorRig(
  palette: MaterialPalette,
  handles: WillowPorchDecorHandles,
): WillowPorchDecorRig {
  const { porchStartX, postX, deckY } = handles;
  const group = new THREE.Group();
  group.name = 'willow_porch_decor_rig';

  const ownedMats: THREE.Material[] = [];

  const cedarDarkMat = palette.standard(STORYBOOK_PALETTE.cedarDark, 0.78, 0.04);
  const cedarWarmMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.04);
  const sageMat = palette.standard(STORYBOOK_PALETTE.sageShutter, 0.74, 0.02);
  const terracottaMat = palette.standard(STORYBOOK_PALETTE.terracottaPot, 0.7, 0.02);
  const linenMat = palette.standard('#F5EEE0', 0.88, 0.0);
  const honeyMat = palette.standard('#E5A93C', 0.68, 0.02);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.25, 0.86);
  const copperMat = palette.standard('#C56B45', 0.28, 0.82);
  const foliageMat = palette.standard(STORYBOOK_PALETTE.foliageMid, 0.82, 0.0);
  const coirMat = palette.standard('#B8915C', 0.92, 0.0);

  const porchGlowMat = new THREE.MeshStandardMaterial({
    color: '#FFE39E',
    emissive: '#FFB94E',
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.05,
  });
  ownedMats.push(porchGlowMat);

  // 1. Sage Bistro Bench & Honeycomb Welcome Mat
  const seatSageBistro = new THREE.Group();
  {
    const bench = new THREE.Group();
    bench.position.set(porchStartX + 0.56, deckY, 1.44);
    for (const bz of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.08), sageMat);
      leg.position.set(0, 0.17, bz);
      bench.add(leg);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.98), sageMat);
    seat.position.set(0, 0.36, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.86), linenMat);
    pad.position.set(0.02, 0.42, 0);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.98), sageMat);
    backrest.position.set(-0.18, 0.59, 0);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.24), honeyMat);
    pillow.position.set(-0.08, 0.54, 0.22);
    pillow.rotation.z = -0.25;
    bench.add(seat, pad, backrest, pillow);

    const welcomeMat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.025, 0.78), coirMat);
    welcomeMat.position.set(porchStartX + 0.48, deckY + 0.015, 0);
    const matTrim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.58), terracottaMat);
    matTrim.position.set(porchStartX + 0.48, deckY + 0.017, 0);
    seatSageBistro.add(bench, welcomeMat, matTrim);
  }
  seatSageBistro.visible = false;
  group.add(seatSageBistro);

  // 2. Herb Terrace & Terracotta Planters (layers cleanly beside default bench!)
  const seatHerbPorch = new THREE.Group();
  {
    const rack = new THREE.Group();
    rack.position.set(porchStartX + 0.48, deckY, -1.0);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.48), cedarWarmMat);
    stand.position.y = 0.11;
    rack.add(stand);
    for (const [pz, pMat] of [
      [-0.12, foliageMat],
      [0.12, terracottaMat],
    ] as const) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.14, 8), terracottaMat);
      pot.position.set(0, 0.29, pz);
      const greens = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), pMat);
      greens.position.set(0, 0.41, pz);
      rack.add(pot, greens);
    }
    // Small copper watering can resting on the north deck beside the herb rack (clear of doorway)
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 10), copperMat);
    can.position.set(porchStartX + 0.86, deckY + 0.08, -1.14);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.16, 6), copperMat);
    spout.position.set(porchStartX + 0.96, deckY + 0.13, -1.14);
    spout.rotation.z = -0.7;
    const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 5, 10, Math.PI), copperMat);
    canHandle.position.set(porchStartX + 0.78, deckY + 0.1, -1.14);
    canHandle.rotation.z = Math.PI * 0.5;
    seatHerbPorch.add(rack, can, spout, canHandle);
  }
  seatHerbPorch.visible = false;
  group.add(seatHerbPorch);

  // 3. Twilight Porch Lounge & Copper Hurricane Lantern
  const seatTwilightRocker = new THREE.Group();
  {
    const lounge = new THREE.Group();
    lounge.position.set(porchStartX + 0.56, deckY, 1.44);
    for (const bz of [-0.42, 0.42]) {
      const rockerRunner = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.07), cedarDarkMat);
      rockerRunner.position.set(0, 0.025, bz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.08), cedarDarkMat);
      leg.position.set(0, 0.19, bz);
      lounge.add(rockerRunner, leg);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 1.0), cedarWarmMat);
    seat.position.set(0, 0.37, 0);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.88), terracottaMat);
    cushion.position.set(0.02, 0.43, 0);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.0), cedarWarmMat);
    backrest.position.set(-0.18, 0.62, 0);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.28), linenMat);
    pillow.position.set(-0.08, 0.55, -0.22);
    pillow.rotation.z = -0.2;
    // Copper floor hurricane lantern beside lounge
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 8), copperMat);
    lBase.position.set(0.18, 0.025, -0.62);
    const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8), porchGlowMat);
    lGlass.position.set(0.18, 0.13, -0.62);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.07, 8), copperMat);
    lCap.position.set(0.18, 0.24, -0.62);
    lounge.add(seat, cushion, backrest, pillow, lBase, lGlass, lCap);
    seatTwilightRocker.add(lounge);
  }
  seatTwilightRocker.visible = false;
  group.add(seatTwilightRocker);

  // 4. Trim: Storybook Linen Bunting under porch fascia
  const trimBunting = new THREE.Group();
  {
    const buntingX = postX + 0.06;
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 3.6), linenMat);
    cord.position.set(buntingX, 2.24, 0);
    trimBunting.add(cord);
    const flagMats = [terracottaMat, linenMat, sageMat, honeyMat];
    for (let i = 0; i < 8; i++) {
      const fz = -1.55 + i * 0.44;
      const sag = Math.cos((fz / 1.8) * Math.PI * 0.5) * 0.1;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 3), flagMats[i % 4]);
      flag.rotation.z = Math.PI;
      flag.rotation.y = Math.PI * 0.5;
      flag.position.set(buntingX, 2.12 - sag, fz);
      trimBunting.add(flag);
    }
  }
  trimBunting.visible = false;
  group.add(trimBunting);

  // 5. Trim: Cedar & Brass Windchimes beside south porch post
  const trimWindchime = new THREE.Group();
  trimWindchime.position.set(postX - 0.14, 2.18, 1.56);
  {
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), cedarDarkMat);
    hook.position.y = 0.04;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), cedarWarmMat);
    crown.position.y = -0.05;
    trimWindchime.add(hook, crown);
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2;
      const len = 0.26 + (c % 2) * 0.09;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 6), brassMat);
      pipe.position.set(Math.cos(ang) * 0.06, -0.06 - len * 0.5, Math.sin(ang) * 0.06);
      trimWindchime.add(pipe);
    }
    const clapper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.06, 8), copperMat);
    clapper.position.y = -0.34;
    trimWindchime.add(clapper);
  }
  trimWindchime.visible = false;
  group.add(trimWindchime);

  // 6. Trim: Warm Eave Fairy Lights along porch fascia
  const trimStarlight = new THREE.Group();
  {
    const lightX = postX + 0.08;
    const wire = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 3.7), cedarDarkMat);
    wire.position.set(lightX, 2.27, 0);
    trimStarlight.add(wire);
    for (let i = 0; i < 8; i++) {
      const lz = -1.6 + i * 0.455;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 6), porchGlowMat);
      bulb.position.set(lightX, 2.19, lz);
      trimStarlight.add(bulb);
    }
  }
  trimStarlight.visible = false;
  group.add(trimStarlight);

  const seatingVariants: Record<string, THREE.Group> = {
    sage_bistro: seatSageBistro,
    herb_planter_porch: seatHerbPorch,
    twilight_rocker: seatTwilightRocker,
  };
  const trimVariants: Record<string, THREE.Group> = {
    marigold_bunting: trimBunting,
    copper_windchime: trimWindchime,
    starlight_garland: trimStarlight,
  };

  function update(world: WorldState | undefined, elapsed: number, phase: TimePhase = 'morning'): void {
    const sel = world ? getActiveDecorSelections(world) : null;
    const seating = sel?.porch_seating ?? 'cedar_bench';
    const trim = sel?.porch_trim ?? 'brass_classic';

    const showDefaultBench = seating === 'cedar_bench' || seating === 'herb_planter_porch';
    handles.defaultBenchGroup.visible = showDefaultBench;
    seatSageBistro.visible = seating === 'sage_bistro';
    seatHerbPorch.visible = seating === 'herb_planter_porch';
    seatTwilightRocker.visible = seating === 'twilight_rocker';

    trimBunting.visible = trim === 'marigold_bunting';
    trimWindchime.visible = trim === 'copper_windchime';
    trimStarlight.visible = trim === 'starlight_garland';

    if (trimWindchime.visible) {
      trimWindchime.rotation.z = Math.sin(elapsed * 1.9) * 0.06;
    }

    const duskBoost = phase === 'dusk' ? 1.85 : phase === 'golden' ? 1.15 : 0.45;
    porchGlowMat.emissiveIntensity = duskBoost + Math.sin(elapsed * 2.2) * 0.07;
  }

  function dispose(): void {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    for (const m of ownedMats) m.dispose();
  }

  return {
    group,
    seatingVariants,
    trimVariants,
    update,
    dispose,
  };
}
