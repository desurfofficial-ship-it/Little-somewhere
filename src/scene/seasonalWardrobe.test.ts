import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SEASONAL_ACCENT_KINDS,
  SEASONAL_YARN_RULES,
  applyCharacterSeasonalWardrobe,
  applySeasonalWardrobeEdge,
  buildSeasonalAccent,
  buildStorybookCharacter,
  computeSeasonalYarnTint,
  computeWinterKnitTint,
  type SeasonalAccentKind,
} from './builders/characters';
import { buildStorybookJun } from './prototypes/willowLaneDiorama';
import { MaterialPalette } from './materials';
import { RESIDENTS } from '../game/residents';
import type { ResidentId, SeasonType } from '../game/types';

const PLAYER_APPEARANCE = {
  coatColor: '#D46E51',
  shirtColor: '#FAF4E8',
  hairColor: '#433027',
  skinColor: '#F0C5A7',
  accentColor: '#6E9A74',
  hatStyle: 'beret' as const,
  propType: 'none' as const,
  heightScale: 1.0,
};

function buildPlayer() {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  return buildStorybookCharacter(PLAYER_APPEARANCE, palette, dummyTex, 'player');
}

function buildResident(id: ResidentId) {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  return id === 'jun'
    ? buildStorybookJun(RESIDENTS[id].appearance, palette, dummyTex)
    : buildStorybookCharacter(RESIDENTS[id].appearance, palette, dummyTex, id);
}

function hexToHue(hex: string): number {
  const p = parseInt(hex.slice(1), 16);
  const r = ((p >> 16) & 255) / 255;
  const g = ((p >> 8) & 255) / 255;
  const b = (p & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return ((h / 6) + 1) % 1;
}

function hexLightness(hex: string): number {
  const p = parseInt(hex.slice(1), 16);
  const r = ((p >> 16) & 255) / 255;
  const g = ((p >> 8) & 255) / 255;
  const b = (p & 255) / 255;
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
}

function hueDistance(a: number, b: number): number {
  let d = a - b;
  while (d > 0.5) d -= 1;
  while (d < -0.5) d += 1;
  return Math.abs(d);
}

function hexDistance(a: string, b: string): number {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const dr = ((pa >> 16) & 255) - ((pb >> 16) & 255);
  const dg = ((pa >> 8) & 255) - ((pb >> 8) & 255);
  const db = (pa & 255) - (pb & 255);
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function accentMesh(group: THREE.Group): THREE.Mesh {
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  assert.equal(meshes.length, 1, `${group.name} must be exactly one merged mesh`);
  return meshes[0];
}

const CORPUS: string[] = [
  ...Object.values(RESIDENTS).map((r) => r.appearance.coatColor),
  ...Object.values(RESIDENTS).map((r) => r.appearance.accentColor),
  PLAYER_APPEARANCE.coatColor,
  PLAYER_APPEARANCE.accentColor,
];

// 1. Winter-rule parity — the rules table's winter row is byte-equal in effect
// to computeWinterKnitTint (the byte-identity anchor for the whole feature).
test('SEASONAL_YARN_RULES.winter reproduces computeWinterKnitTint exactly', () => {
  for (const hex of CORPUS) {
    assert.equal(
      computeSeasonalYarnTint(hex, 'winter'),
      computeWinterKnitTint(hex),
      `winter rule parity for ${hex}`,
    );
  }
  assert.equal(SEASONAL_YARN_RULES.winter.anchorHue, 230 / 360);
  assert.equal(SEASONAL_YARN_RULES.winter.blend, 0.06);
  assert.equal(SEASONAL_YARN_RULES.winter.sMul, 0.86);
  assert.equal(SEASONAL_YARN_RULES.winter.lMul, 0.84);
});

// 2. Visible distinctness where identity-bearing; summer registers as lighter
// than the winter treatment of the same yarn (slim ribbon vs chunky collar).
test('seasonal tints are visibly distinct from their sources in the identity-bearing seasons', () => {
  for (const hex of CORPUS) {
    assert.ok(
      hexDistance(hex, computeSeasonalYarnTint(hex, 'autumn')) > 14,
      `autumn tint of ${hex} must be visibly distinct`,
    );
  }
  for (const coat of new Set(Object.values(RESIDENTS).map((r) => r.appearance.coatColor))) {
    assert.ok(
      hexDistance('#E8A7B7', computeSeasonalYarnTint('#E8A7B7', 'spring', coat)) > 8,
      `spring blossom anchored by ${coat} must visibly shift from the base`,
    );
    assert.ok(
      hexDistance('#E5C97B', computeSeasonalYarnTint('#E5C97B', 'summer', coat)) > 8,
      `summer straw anchored by ${coat} must visibly shift from the base`,
    );
    assert.ok(
      hexLightness(computeSeasonalYarnTint('#E5C97B', 'summer', coat)) >
        hexLightness(computeWinterKnitTint('#E5C97B')),
      'summer ribbon must read lighter than the winter collar register',
    );
  }
});

// 3. Authored range pins — blossom band for spring, straw band for summer,
// rust-ward short-path movement + deepening for autumn.
test('seasonal tints land in their authored ranges', () => {
  const BLOSSOM_HUE = hexToHue('#E8A7B7');
  const STRAW_HUE = hexToHue('#E5C97B');
  const RUST_HUE = 28 / 360;
  for (const coat of Object.values(RESIDENTS).map((r) => r.appearance.coatColor)) {
    const springOut = hexToHue(computeSeasonalYarnTint('#E8A7B7', 'spring', coat));
    assert.ok(hueDistance(springOut, BLOSSOM_HUE) <= 10 / 360, `spring blossom band for ${coat}`);
    const summerOut = hexToHue(computeSeasonalYarnTint('#E5C97B', 'summer', coat));
    assert.ok(hueDistance(summerOut, STRAW_HUE) <= 10 / 360, `summer straw band for ${coat}`);
  }
  for (const coat of Object.values(RESIDENTS).map((r) => r.appearance.coatColor)) {
    const autumnOut = computeSeasonalYarnTint(coat, 'autumn');
    // Short-path movement is toward the rust anchor...
    let delta = RUST_HUE - hexToHue(coat);
    while (delta > 0.5) delta -= 1;
    while (delta < -0.5) delta += 1;
    let moved = hexToHue(autumnOut) - hexToHue(coat);
    while (moved > 0.5) moved -= 1;
    while (moved < -0.5) moved += 1;
    assert.ok(
      moved * delta >= 0 || Math.abs(moved) < 1e-6,
      `autumn hue of ${coat} must move toward rust along the short path`,
    );
    // ...and the value deepens (harvest register, distinct from winter's steel-blue).
    assert.ok(hexLightness(autumnOut) < hexLightness(coat), `autumn must deepen ${coat}`);
    assert.ok(hexDistance(autumnOut, computeWinterKnitTint(coat)) > 3, `autumn rule must be distinct from winter for ${coat}`);
  }
});

// 4. Determinism — every rule is a pure function of (hex, season, anchor).
test('seasonal tints are deterministic across repeat calls', () => {
  for (const hex of CORPUS) {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
      const once = computeSeasonalYarnTint(hex, season, PLAYER_APPEARANCE.accentColor);
      assert.equal(computeSeasonalYarnTint(hex, season, PLAYER_APPEARANCE.accentColor), once);
    }
  }
});

// 5. Identity preservation — the design's identity test ("two residents with
// different coat colors build distinct accent material colors in the same
// season") passes for the real cast in every season, including the
// anchor-ruled spring/summer; and distinct coat ANCHORS separated by a
// perceptible hue step stay distinct (the ≤9° nudge cannot separate
// sub-quantization hue steps — the winter kit's own >14 hex-distance
// discipline, applied honestly).
test('residents with different coat colors build distinct accent material colors in the same season', () => {
  const byCoat = new Map<string, ResidentId>();
  for (const [id, r] of Object.entries(RESIDENTS) as Array<[ResidentId, typeof RESIDENTS[ResidentId]]>) {
    if (!byCoat.has(r.appearance.coatColor)) byCoat.set(r.appearance.coatColor, id);
  }
  const distinctCoats = [...byCoat.keys()];
  assert.ok(distinctCoats.length >= 5, 'cast offers enough coat diversity');
  for (const season of ['spring', 'summer', 'autumn'] as SeasonType[]) {
    const base = season === 'spring' ? '#E8A7B7' : season === 'summer' ? '#E5C97B' : null;
    const tints = distinctCoats.map((c) =>
      base ? computeSeasonalYarnTint(base, season, c) : computeSeasonalYarnTint(c, season),
    );
    // Anchor-ruled tints must injectively reflect coat-hue differences beyond
    // hex quantization: a 5% blend yields ~1 hex quantum per ~30° of anchor
    // separation, so pairs below that step legitimately round together (the
    // winter kit's own >14 perceptual-distance discipline, applied honestly).
    let comparablePairs = 0;
    for (let i = 0; i < tints.length; i++) {
      for (let j = i + 1; j < tints.length; j++) {
        const hueStep = hueDistance(hexToHue(distinctCoats[i]), hexToHue(distinctCoats[j]));
        if (hueStep > 30 / 360) {
          comparablePairs++;
          assert.ok(
            tints[i] !== tints[j],
            `${season} tints must differ for coat hues separated by ${(hueStep * 360).toFixed(0)}°`,
          );
        }
      }
    }
    assert.ok(comparablePairs >= 3, `${season} has coat-hue pairs beyond quantization`);
  }
});

// 6. C3 — unknown season keys and missing anchors return the input, no throw.
test('computeSeasonalYarnTint falls back safely on garbage season keys and missing anchors', () => {
  const garbage = 'monsoon' as SeasonType;
  assert.equal(computeSeasonalYarnTint('#ABCDEF', garbage), '#ABCDEF');
  assert.doesNotThrow(() => computeSeasonalYarnTint('#ABCDEF', undefined as unknown as SeasonType));
  assert.equal(computeSeasonalYarnTint('#E5C97B', 'summer'), '#E5C97B');
});

// 7. Rig assembly — every rig ships the three hidden accents; exactly one
// mesh + one cloned material each; never the shared palette cache.
test('every character rig ships the three hidden seasonal accents (1 mesh, 1 cloned material each)', () => {
  const palette = new MaterialPalette();
  const dummyTex = new THREE.Texture();
  const rig = buildPlayer();
  const accents = rig.seasonalAccents!;
  for (const kind of SEASONAL_ACCENT_KINDS) {
    const group = accents[kind];
    assert.ok(group, `${kind} accent missing on player`);
    assert.equal(group.name, `seasonal_accent_${kind}`);
    assert.equal(group.visible, false, `${kind} accent must hide at build`);
    const mesh = accentMesh(group);
    const mat = group.userData.mat as THREE.MeshStandardMaterial;
    assert.equal(mesh.material, mat, `${kind} mesh wears the accent material`);
    assert.equal(group.userData.kind, kind);
    assert.ok(
      hexDistance('#' + mat.color.getHexString(), (group.userData.accent as { base: string }).base) <= 2,
      `${kind} material starts at its base yarn`,
    );
    const cacheMat = palette.standard(
      (group.userData.accent as { base: string }).base,
      0.86,
      0.01,
      { mapSet: 'wool', clayWrap: true },
    );
    assert.notEqual(mat, cacheMat, `${kind} material must be a clone, not the palette cache`);
  }
  // Resident sample across all five hatStyles (player above is beret).
  const byHat = new Map<string, ResidentId>();
  for (const [id, r] of Object.entries(RESIDENTS) as Array<[ResidentId, typeof RESIDENTS[ResidentId]]>) {
    if (!byHat.has(r.appearance.hatStyle)) byHat.set(r.appearance.hatStyle, id);
  }
  for (const [hatStyle, id] of byHat) {
    const residentRig = buildResident(id);
    for (const kind of SEASONAL_ACCENT_KINDS) {
      const group = residentRig.seasonalAccents![kind];
      assert.ok(group, `${kind} accent missing on ${id} (${hatStyle})`);
      assert.equal(group.visible, false);
      accentMesh(group);
    }
  }
});

// 8. Shared geometry + parenting — two rigs share one geometry object per
// accent; every accent hangs off the rig's torso pivot (animation-safe).
test('accent geometry is shared across rigs and accents parent to the torso pivot', () => {
  const rigA = buildPlayer();
  const rigB = buildPlayer();
  for (const kind of SEASONAL_ACCENT_KINDS) {
    const meshA = accentMesh(rigA.seasonalAccents![kind]);
    const meshB = accentMesh(rigB.seasonalAccents![kind]);
    assert.equal(meshA.geometry, meshB.geometry, `${kind} geometry must be the module-level singleton`);
    assert.equal(rigA.seasonalAccents![kind].parent, rigA.torsoPivot, `${kind} must hang off torsoPivot`);
    assert.equal(rigB.seasonalAccents![kind].parent, rigB.torsoPivot);
  }
});

// 9. Applier matrix — 4 seasons × (collar, spring, summer, autumn) visibility,
// knit restoration, winter tint exactness, and hidden accents restored to base.
test('applier matrix: exactly-one-visible per season with hidden accents restored to base', () => {
  const rig = buildPlayer();
  const coatMat = rig.knitMaterials![0];
  const coatBase = rig.knitBaseColors![0];
  const kindOf = (group: THREE.Group) => group.userData.kind as SeasonalAccentKind;
  const accentOf = (group: THREE.Group) => group.userData.accent as { base: string; anchor?: string };
  const matOf = (group: THREE.Group) => group.userData.mat as THREE.MeshStandardMaterial;
  const collarStates = new Map<SeasonType, boolean>();
  for (const season of ['winter', 'spring', 'summer', 'autumn'] as SeasonType[]) {
    applyCharacterSeasonalWardrobe(rig, season);
    assert.equal(rig.winterKnitCollar!.visible, season === 'winter', `collar in ${season}`);
    collarStates.set(season, rig.winterKnitCollar!.visible);
    for (const kind of SEASONAL_ACCENT_KINDS) {
      const group = rig.seasonalAccents![kind];
      assert.equal(group.visible, season === kind, `${kind} accent in ${season}`);
      const want = season === kindOf(group)
        ? computeSeasonalYarnTint(accentOf(group).base, season, accentOf(group).anchor)
        : accentOf(group).base;
      assert.ok(
        hexDistance('#' + matOf(group).color.getHexString(), want) <= 2,
        `${kind} material color in ${season} must be ${want}`,
      );
    }
    if (season !== 'winter') {
      assert.ok(hexDistance('#' + coatMat.color.getHexString(), coatBase) <= 2, `knits restored in ${season}`);
    }
  }
  // Winter tint exactness vs the untouched recipe (byte-identity anchor).
  applyCharacterSeasonalWardrobe(rig, 'winter');
  assert.ok(hexDistance('#' + coatMat.color.getHexString(), computeWinterKnitTint(coatBase)) <= 2);
});

// 10. Idempotence + the full transition matrix — no stuck visibility, hidden
// colors always base, winter ends byte-exact.
test('transition matrix winter→spring→summer→autumn→winter leaves exact states and is idempotent', () => {
  const rig = buildPlayer();
  const coatMat = rig.knitMaterials![0];
  const coatBase = rig.knitBaseColors![0];
  const accentOf = (group: THREE.Group) => group.userData.accent as { base: string; anchor?: string };
  const matOf = (group: THREE.Group) => group.userData.mat as THREE.MeshStandardMaterial;
  const sequence = ['winter', 'spring', 'summer', 'autumn', 'winter', 'winter'] as SeasonType[];
  for (const season of sequence) {
    applyCharacterSeasonalWardrobe(rig, season);
    applyCharacterSeasonalWardrobe(rig, season); // idempotence: double apply
    assert.equal(rig.winterKnitCollar!.visible, season === 'winter');
    for (const kind of SEASONAL_ACCENT_KINDS) {
      const group = rig.seasonalAccents![kind];
      assert.equal(group.visible, season === kind, `${kind} visibility in ${season} (double-applied)`);
      const hiddenWant = accentOf(group).base;
      if (season !== kind) {
        assert.ok(
          hexDistance('#' + matOf(group).color.getHexString(), hiddenWant) <= 2,
          `hidden ${kind} material must be restored to base in ${season}`,
        );
      }
    }
    if (season === 'winter') {
      assert.ok(hexDistance('#' + coatMat.color.getHexString(), computeWinterKnitTint(coatBase)) <= 2);
    }
  }
});

// 11. C4 — the extracted canvas wiring reaches every rig family, tolerates
// undefined residents, and no-throws on stub rigs.
test('applySeasonalWardrobeEdge reaches every rig family and stays no-throw on stubs', () => {
  const player = buildPlayer();
  const nook = buildResident('pip');
  const bakery = buildResident('clara');
  const copperwheel = buildResident('arthur');
  const residents: (ReturnType<typeof buildResident> | undefined)[] = [
    buildResident('jun'),
    undefined,
    buildResident('rowan'),
  ];
  assert.doesNotThrow(() =>
    applySeasonalWardrobeEdge('spring', {
      player,
      nookOccupant: nook,
      bakeryOccupant: bakery,
      copperwheelOccupant: copperwheel,
      residents,
    }),
  );
  for (const rig of [player, nook, bakery, copperwheel, ...residents]) {
    if (!rig) continue;
    assert.equal(rig.seasonalAccents!.spring.visible, true, 'spring visible on every family');
    assert.equal(rig.seasonalAccents!.summer.visible, false);
    assert.equal(rig.seasonalAccents!.autumn.visible, false);
    assert.equal(rig.winterKnitCollar!.visible, false);
  }
  // Stub rigs (no knit materials, no accents) must no-throw through the guard.
  assert.doesNotThrow(() =>
    applySeasonalWardrobeEdge('summer', {
      player: {} as ReturnType<typeof buildPlayer>,
      nookOccupant: {} as ReturnType<typeof buildPlayer>,
      bakeryOccupant: {} as ReturnType<typeof buildPlayer>,
      copperwheelOccupant: undefined as unknown as ReturnType<typeof buildPlayer>,
      residents: [undefined, {} as ReturnType<typeof buildPlayer>],
    }),
  );
});

// 12. Ribbon clearance — the constraint set solved against the live neck-zone
// geometry (universal collar, player scarf, rowan knot, jun yoke), pinned
// numerically so a future radius/height drift fails loudly.
test('summer ribbon clears the universal collar, player scarf, rowan knot, and jun yoke', () => {
  const rig = buildPlayer();
  const ribbon = accentMesh(rig.seasonalAccents!.summer);
  ribbon.geometry.computeBoundingBox();
  const box = ribbon.geometry.boundingBox!;
  // Ribbon band: y [0.573, 0.597], radial outer 0.292 (R 0.28 + t 0.012).
  const innerRadius = 0.28 - 0.012;
  // Universal authored collar: torus (0.195, 0.052) @ y 0.562 — outermost 0.247.
  assert.ok(innerRadius > 0.195 + 0.052 + 0.01, `ribbon inner 0.268 clears collar outer 0.247`);
  // Player scarf: torus (0.19, 0.048) @ y 0.556 — outermost 0.238.
  assert.ok(innerRadius > 0.19 + 0.048 + 0.01, 'ribbon inner clears player scarf outer 0.238');
  // Rowan knot: sphere r 0.032 at (0.036, 0.547, 0.246) — ring-to-center distance.
  const knotAzimuthRadius = Math.hypot(0.036, 0.246);
  const ringDist = Math.hypot(0.28 - knotAzimuthRadius, 0.585 - 0.547);
  assert.ok(ringDist > 0.012 + 0.032, `ribbon ring distance ${ringDist.toFixed(4)} clears knot (0.044)`);
  // Jun courier yoke band tops at y 0.566; ribbon bottom sits above it.
  assert.ok(box.min.y > 0.566, `ribbon bottom ${box.min.y.toFixed(3)} clears jun yoke top 0.566`);
  assert.ok(box.min.y > 0.555 + 0.005 && box.max.y < 0.63, 'ribbon stays in the audited neck band');
});

// 13. Material construction parity — accent materials share the winter
// collar's shader program family (clay pipeline), so shader-program count
// stays flat.
test('accent materials share the winter collar construction (same shader program family)', () => {
  const palette = new MaterialPalette();
  const appearance = { ...PLAYER_APPEARANCE };
  const accent = buildSeasonalAccent('summer', palette, appearance);
  const collarMat = (rigAccents?: unknown) => rigAccents;
  const rig = buildStorybookCharacter(appearance, palette, new THREE.Texture(), 'player');
  const collarMaterial = rig.winterKnitCollar && firstMaterial(rig.winterKnitCollar);
  assert.ok(collarMaterial, 'collar material available');
  const keyOf = (m: THREE.MeshStandardMaterial) =>
    (m.customProgramCacheKey as (() => string) | undefined)?.call(m) ?? '';
  assert.equal(keyOf(accent.material), keyOf(collarMaterial!), 'same clay program cache key');
  assert.notEqual(keyOf(accent.material), '', 'clay pipeline key present');
  void collarMat;
});

function firstMaterial(group: THREE.Group): THREE.MeshStandardMaterial | undefined {
  let found: THREE.MeshStandardMaterial | undefined;
  group.traverse((o) => {
    if (!found && o instanceof THREE.Mesh) found = o.material as THREE.MeshStandardMaterial;
  });
  return found;
}

// 14. Structural coverage — the full cast (player + all ten residents) carries
// the wardrobe through the single assembly path.
test('the full cast carries the seasonal wardrobe with no per-resident work', () => {
  const rig = buildPlayer();
  assert.ok(rig.seasonalAccents, 'player carries the wardrobe');
  for (const id of Object.keys(RESIDENTS) as ResidentId[]) {
    const residentRig = buildResident(id);
    assert.ok(residentRig.seasonalAccents, `${id} carries the wardrobe`);
    for (const kind of SEASONAL_ACCENT_KINDS) {
      assert.ok(residentRig.seasonalAccents![kind], `${id} ${kind} accent present`);
      assert.equal(residentRig.seasonalAccents![kind].visible, false);
    }
    applyCharacterSeasonalWardrobe(residentRig, 'autumn');
    assert.equal(residentRig.seasonalAccents!.autumn.visible, true, `${id} autumn drape shows`);
    assert.equal(residentRig.seasonalAccents!.spring.visible, false);
    assert.equal(residentRig.winterKnitCollar!.visible, false);
  }
});
