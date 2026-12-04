import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CharacterEmotion,
  NpcAnimationState,
  ResidentAppearance,
  ResidentId,
  SeasonType,
} from '../../game/types';
import { MaterialPalette, STORYBOOK_PALETTE } from '../materials';
import { CharacterRig, EyeGazeBinding } from '../models';
import { addContactShadow } from './vegetation';

import {
  buildContouredBeretGeo,
  buildContouredCapCrownGeo,
  buildContouredCapVisorGeo,
  buildContouredHoodGeo,
  buildContouredStrawHatParts,
  buildEarsAndNeckGeo,
  buildFruitBasketParts,
  buildLoafBasketParts,
  buildSculptedBootGeo,
  buildSculptedBunGeo,
  buildSculptedHairpinGeo,
  buildSculptedHeadGeo,
  buildSculptedPantGeo,
  buildTailoredHair,
  buildViolinParts,
  buildWateringCanParts,
  paintGeometryColor,
  safeMerge,
  sculptCoatChestGeo,
  sculptCoatSkirtGeo,
} from './characterGeometry';

export type CharacterArchetypeId = ResidentId | 'player';

// Module-shared static indicator resources (zero per-rig geometry/material churn)
let sharedRingGeo: THREE.RingGeometry | null = null;
let sharedQuestPipGeo: THREE.OctahedronGeometry | null = null;
let sharedQuestPipMat: THREE.MeshStandardMaterial | null = null;

function getSharedRingGeo(): THREE.RingGeometry {
  if (!sharedRingGeo) {
    sharedRingGeo = new THREE.RingGeometry(0.55, 0.68, 24);
  }
  return sharedRingGeo;
}

function getSharedQuestPipResources(): {
  geo: THREE.OctahedronGeometry;
  mat: THREE.MeshStandardMaterial;
} {
  if (!sharedQuestPipGeo) {
    sharedQuestPipGeo = new THREE.OctahedronGeometry(0.14, 0);
  }
  if (!sharedQuestPipMat) {
    sharedQuestPipMat = new THREE.MeshStandardMaterial({
      color: '#FFD466',
      emissive: '#E59A28',
      emissiveIntensity: 0.5,
      roughness: 0.25,
    });
  }
  return { geo: sharedQuestPipGeo, mat: sharedQuestPipMat };
}

/**
 * Clones a MeshStandardMaterial while preserving `onBeforeCompile` and
 * `customProgramCacheKey` (Three.js Material.copy drops custom shader hooks).
 */
function cloneMaterialWithShaderState(
  src: THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  const clone = src.clone();
  if (src.onBeforeCompile) {
    clone.onBeforeCompile = src.onBeforeCompile;
    clone.customProgramCacheKey = src.customProgramCacheKey;
  }
  return clone;
}

export interface CharacterAnimationOptions {
  emotion?: CharacterEmotion;
  lookYaw?: number;
  lookPitch?: number;
  bankAngle?: number;
  carrying?: boolean;
  isMoving?: boolean;
  /** 0..1 normalized launch acceleration — torso leans into the run before speed arrives. */
  accelLean?: number;
  /** Squash & stretch: positive compresses the figure (skid/step impact), negative stretches (launch). */
  squash?: number;
  /**
   * Build 01 (Doc 04 §5.2): simulation emotion intensity (0.55–0.85, simulation.ts).
   * Scales face + emotion-pose amplitudes so feelings arrive instead of snapping.
   * The historical default 0.75 maps to a multiplier of exactly 1.0 — every
   * existing test expectation is preserved when the option is absent.
   */
  emotionIntensity?: number;
  /**
   * BUILD 02 (Doc 04 §4.4): per-call carry variant override — the runtime picks
   * the pose that matches the held item (e.g. the water pail carries 'two-hand')
   * without rebuilding the rig. Absent = the rig's build-time carryPose.
   */
  carryPose?: 'cradle' | 'side' | 'two-hand';
  /**
   * Character-quality program (Workstream B): continuous speed in u/s. When
   * present, walk/run/sprint gait amplitudes blend across the controller's own
   * tier thresholds instead of popping at the discrete state gates. Residents
   * (2.3 u/s) and tests (option absent) keep the authored walk baseline.
   */
  speed?: number;
  /**
   * Phase-10 Alt-4: brake deceleration envelope (0..~0.06 for NPCs via
   * `feel.brakeSquash`, 0..~0.06 for the player via `skidAmount * 0.06`).
   * Drives a forward scarf fling on hard brakes — the tail swings forward
   * when the body decelerates, matching real cloth behavior.
   */
  brakeDecel?: number;
  /**
   * Seat height while seated — drives the ankle-fake boot pitch so feet rest on
   * the seat edge instead of hovering. Absent while seated = a gentle default pitch.
   */
  seatHeight?: number;
  /**
   * Seated shared-activity layer (Workstream D): when true and animState is
   * 'sit', the arms/head layer a page-reading pose over the seated fold — the
   * Book Nook host reads along instead of sitting statically.
   */
  seatedReading?: boolean;
}

// ---------------------------------------------------------------------------
// Body archetype system (Doc 04 §3) — massing variety UNDER the shared builder.
// The five-archetype vocabulary parameterizes the existing per-character
// tailoring branch; nothing here invents new characters or changes identities.
// Cast roll-out is validation-gated (Doc 09 V1/V2): only Clara's Hearth-Round
// massing ships in Build 01; every other cast member stays 'standard' until
// the validation set passes, then the assignment table below extends.
// ---------------------------------------------------------------------------

export type BodyArchetype = 'standard' | 'hearth-round' | 'barrel' | 'slender' | 'bean';

interface ArchetypeParams {
  /** Lower flare radius of the coat skirt (0.34 / 0.37 base). */
  coatSkirtFlare?: number;
  /** Front/back flattening of the skirt (keeps seated-clearance contract green while widening the read). */
  coatSkirtFlattenZ?: number;
  /** Bottom radius of the chest cylinder (0.26 base). */
  coatChestBottom?: number;
  /** Top radius of the chest cylinder (0.23 base). */
  coatChestTop?: number;
  /** Baked torso pitch (radians) added by the animation driver every frame. */
  postureLeanX?: number;
  /** Sleeve radius multiplier. */
  sleeveScale?: number;
  /** Pant radius multiplier. */
  pantScale?: number;
  /** Head radius multiplier (archetype-relative massing). */
  headScale?: number;
  /** Shoulder pivot spread multiplier (0.30 base offset). */
  shoulderScale?: number;
}

const BODY_ARCHETYPES: Record<BodyArchetype, ArchetypeParams> = {
  standard: {},
  // Clara: the warm hearth of the town gains the silhouette of warmth —
  // soft, wider lower mass, welcoming lean (Doc 04 §3.1).
  'hearth-round': {
    coatSkirtFlare: 0.4,
    coatSkirtFlattenZ: 0.9, // elliptical skirt: ±0.36 front/back — seated clearance holds
    coatChestBottom: 0.275,
    postureLeanX: 0.02,
  },
  // Barnaby: broad chest, sturdy arms, monumental calm (Doc 04 §3.1).
  barrel: {
    coatChestTop: 0.295,
    coatChestBottom: 0.275,
    shoulderScale: 1.08, // ±0.30 → ±0.324 pivots — the "checks every beam" stance
    sleeveScale: 1.12,
    pantScale: 1.12,
    headScale: 0.96, // slightly smaller relative head (mass reads in the chest)
  },
  slender: {
    coatChestTop: 0.235,
    coatSkirtFlare: 0.315,
    sleeveScale: 0.92,
  },
  bean: {
    headScale: 1.05,
    sleeveScale: 0.9,
    pantScale: 0.9,
  },
};

/**
 * Validation-gated cast assignment (Doc 04 §3.2). BUILD 01 shipped Clara only
 * (V1) and verified Rowan as the 'standard' differentiation control (V2). The
 * BUILD 01 validation evidence (download/asset-qa/build01-validation/, V1–V6
 * artifacts captured before/after on the real assets) passed the Doc 09
 * readability rows, so BUILD 02 Stage 2 rolls the validated archetypes out to
 * the rest of the gated cast: Barnaby's gruff monumentality, Arthur's and
 * Sora's precise verticality, and Pip's child massing. Rowan / Mina / Toby /
 * Nora / player stay 'standard' — the system differentiates rather than
 * templates (Doc 04 §3.2 assignment table).
 */
const ARCHETYPE_ASSIGNMENT: Partial<Record<CharacterArchetypeId, BodyArchetype>> = {
  clara: 'hearth-round',
  barnaby: 'barrel',
  arthur: 'slender',
  sora: 'slender',
  pip: 'bean',
};

// ---------------------------------------------------------------------------
// Winter knit tinting — season-driven knitwear color shift (visually noticeable)
// ---------------------------------------------------------------------------

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

function hexToRgb(hex: string): [number, number, number] {
  const p = parseInt(hex.replace('#', ''), 16);
  return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/**
 * Maps a knit color to its winter-dyed heather: a short-way hue nudge toward the
 * cool range (≤9°, so terracotta stays terracotta), softened saturation and a
 * deeper value — every coat clearly reads as its winter wool while keeping each
 * neighbor's color identity. Pure + deterministic.
 */
export function computeWinterKnitTint(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  // Blend hue 6% toward 230° (cool steel-blue) along the SHORT circular path.
  let delta = 230 / 360 - h;
  while (delta > 0.5) delta -= 1;
  while (delta < -0.5) delta += 1;
  const winterH = (h + delta * 0.06 + 1) % 1;
  const winterS = Math.min(1, s * 0.86);
  const winterL = l * 0.84;
  const [wr, wg, wb] = hslToRgb(winterH, winterS, winterL);
  return rgbToHex(wr, wg, wb);
}

/**
 * Applies the season state to one rig's wardrobe system (edge-triggered by the
 * caller on season changes only — never per frame). Winter: knitwear shifts to
 * the winter-dyed heather and the hand-knit neck warmer appears. Any other
 * season: authoring colors restored, collar hidden, and exactly one seasonal
 * accent (spring/summer/autumn) is shown and tinted. The write-set is total:
 * every call writes collar visibility, all three accent visibilities, and all
 * three accent material colors — rig state is a pure function of
 * (rig, season), never of transition history. No scene-graph or material
 * allocation happens here; the tint computation does allocate transient
 * strings/numbers (F1/C2: the old "zero allocations" wording was inaccurate).
 */
export function applyCharacterSeasonalWardrobe(rig: CharacterRig, season: SeasonType): void {
  if (!rig.knitMaterials || !rig.knitBaseColors) return;
  const winter = season === 'winter';
  for (let i = 0; i < rig.knitMaterials.length; i++) {
    const base = rig.knitBaseColors[i];
    if (base === undefined) continue;
    rig.knitMaterials[i].color.set(winter ? computeWinterKnitTint(base) : base);
  }
  if (rig.winterKnitCollar) {
    rig.winterKnitCollar.visible = winter;
  }
  const accents = rig.seasonalAccents;
  if (accents) {
    for (const kind of SEASONAL_ACCENT_KINDS) {
      const group = accents[kind];
      if (!group) continue;
      const mat = group.userData.mat as THREE.MeshStandardMaterial | undefined;
      if (mat) {
        const accent = group.userData.accent as { base: string; anchor?: string } | undefined;
        if (accent) {
          mat.color.set(
            season === kind
              ? computeSeasonalYarnTint(accent.base, season, accent.anchor)
              : accent.base,
          );
        }
      }
      group.visible = season === kind;
    }
  }
}

/**
 * Builds the winter-only hand-knit neck warmer (torus wrap + short chest tail)
 * in the coat's yarn color. Hidden outside winter; its material joins the rig's
 * knit set so the tint applier can deepen it alongside the coat.
 */
export function buildWinterKnitCollar(
  palette: MaterialPalette,
  appearance: ResidentAppearance,
): { group: THREE.Group; material: THREE.MeshStandardMaterial } {
  const baseMat = palette.standard(appearance.coatColor, 0.86, 0.01, {
    mapSet: 'wool',
    clayWrap: true,
  });
  const material = cloneMaterialWithShaderState(baseMat);
  const group = new THREE.Group();
  group.name = 'winter_knit_collar';
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.062, 8, 16), material);
  wrap.rotation.x = Math.PI / 2;
  wrap.position.y = 0.562;
  const tailUpper = new THREE.CapsuleGeometry(0.052, 0.14, 4, 7);
  tailUpper.rotateZ(-0.14);
  tailUpper.translate(0.1, 0.445, 0.235);
  const tailTip = new THREE.BoxGeometry(0.088, 0.036, 0.044);
  tailTip.rotateZ(-0.14);
  tailTip.translate(0.114, 0.352, 0.238);
  const tail = new THREE.Mesh(safeMerge([tailUpper, tailTip]), material);
  group.add(wrap, tail);
  group.visible = false;
  return { group, material };
}

// ════════════════════════════════════════════════════════════════════════════
// WP-B seasonal wardrobe (Stage 4): one coherent system grown from the winter
// kit — three pre-built hidden accents (spring boutonniere, summer neck
// ribbon, autumn side-drape) sharing module-level geometry, per-rig cloned
// materials, and one exactly-one-visible gate beside the winter collar.
// Spec of record: download/stage4-implementation/07 (reconstruction of the
// audited original; winter behavior byte-identical by construction).
// ════════════════════════════════════════════════════════════════════════════

/** The three non-winter accent kinds, in transition-matrix order. */
export const SEASONAL_ACCENT_KINDS = ['spring', 'summer', 'autumn'] as const;
export type SeasonalAccentKind = (typeof SEASONAL_ACCENT_KINDS)[number];

/**
 * Seasonal yarn rules — the winter row reproduces `computeWinterKnitTint`'s
 * constants exactly (pinned by test): hue blended 6% toward the 230° anchor
 * along the SHORT circular path, saturation ×0.86, lightness ×0.84. Spring
 * (blossom base) and summer (straw-gold base) take their identity hue from
 * the resident's own coat yarn (the audited as-built anchor source); autumn
 * tints the coat toward the rust anchor while deepening it. All nudges stay
 * on the short path (blend 5-6% ≈ ≤9° for realistic deltas —
 * identity-preserving, distinct coat anchors stay distinct).
 */
export const SEASONAL_YARN_RULES: Record<
  SeasonType,
  { anchorHue: number | null; blend: number; sMul: number; lMul: number; lClamp: number }
> = {
  winter: { anchorHue: 230 / 360, blend: 0.06, sMul: 0.86, lMul: 0.84, lClamp: 1 },
  spring: { anchorHue: null, blend: 0.05, sMul: 0.95, lMul: 1.12, lClamp: 0.82 },
  summer: { anchorHue: null, blend: 0.05, sMul: 0.9, lMul: 1.08, lClamp: 0.78 },
  autumn: { anchorHue: 28 / 360, blend: 0.06, sMul: 0.92, lMul: 0.88, lClamp: 1 },
};

/**
 * Seasonal companion of `computeWinterKnitTint` — same HSL discipline, one
 * row per season. `anchorHex` supplies the identity hue for accent-anchored
 * rules (summer). C3 hardening: an unknown season key (direct programmatic
 * call) returns the input unchanged instead of throwing, and a missing
 * anchor for an accent-anchored rule does the same. Pure + deterministic.
 */
export function computeSeasonalYarnTint(hex: string, season: SeasonType, anchorHex?: string): string {
  const rule = SEASONAL_YARN_RULES[season];
  if (!rule) return hex;
  let anchorHue = rule.anchorHue;
  if (anchorHue === null) {
    if (!anchorHex) return hex;
    const [ar, ag, ab] = hexToRgb(anchorHex);
    anchorHue = rgbToHsl(ar, ag, ab)[0];
  }
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  let delta = anchorHue - h;
  while (delta > 0.5) delta -= 1;
  while (delta < -0.5) delta += 1;
  const outH = (h + delta * rule.blend + 1) % 1;
  const outS = Math.min(1, s * rule.sMul);
  const outL = Math.min(rule.lClamp, l * rule.lMul);
  const [or, og, ob] = hslToRgb(outH, outS, outL);
  return rgbToHex(or, og, ob);
}

// Lazy module-level geometry singletons — every rig in the village shares one
// geometry per accent (the sharedRingGeo precedent); materials are per-rig
// clones, never the shared palette cache.
let springAccentGeo: THREE.BufferGeometry | null = null;
let summerAccentGeo: THREE.BufferGeometry | null = null;
let autumnAccentGeo: THREE.BufferGeometry | null = null;

function getSpringAccentGeo(): THREE.BufferGeometry {
  if (!springAccentGeo) {
    // Left-shoulder boutonniere: stem + two leaves + blossom bead, merged.
    const stem = new THREE.CapsuleGeometry(0.011, 0.05, 4, 6);
    stem.rotateZ(-0.5);
    stem.translate(-0.235, 0.665, 0.03);
    const leafA = new THREE.SphereGeometry(0.02, 6, 5);
    leafA.scale(1, 0.45, 0.7);
    leafA.rotateZ(-1.1);
    leafA.translate(-0.252, 0.668, 0.03);
    const leafB = new THREE.SphereGeometry(0.017, 6, 5);
    leafB.scale(1, 0.45, 0.7);
    leafB.rotateZ(-0.2);
    leafB.translate(-0.219, 0.678, 0.026);
    const blossom = new THREE.SphereGeometry(0.028, 8, 6);
    blossom.translate(-0.219, 0.695, 0.03);
    springAccentGeo = safeMerge([stem, leafA, leafB, blossom]);
  }
  return springAccentGeo;
}

function getSummerAccentGeo(): THREE.BufferGeometry {
  if (!summerAccentGeo) {
    // Slim woven neck ribbon at the audit-pinned y 0.585, wrapped OUTSIDE the
    // universal collar band (clearance constraint set pinned in
    // seasonalWardrobe.test.ts): slim torus band + small knot, merged.
    const band = new THREE.TorusGeometry(0.28, 0.012, 8, 20);
    band.rotateX(Math.PI / 2);
    band.translate(0, 0.585, 0);
    const knot = new THREE.BoxGeometry(0.05, 0.018, 0.026);
    knot.rotateY(0.32);
    knot.translate(-0.1, 0.585, 0.263);
    summerAccentGeo = safeMerge([band, knot]);
  }
  return summerAccentGeo;
}

function getAutumnAccentGeo(): THREE.BufferGeometry {
  if (!autumnAccentGeo) {
    // Asymmetric left-shoulder side-drape: shoulder wrap arc + hanging panel.
    const arc = new THREE.TorusGeometry(0.262, 0.026, 8, 20, 2.0);
    arc.rotateX(Math.PI / 2);
    arc.rotateY(Math.PI - 1.0);
    arc.translate(0, 0.63, 0);
    const panel = new THREE.BoxGeometry(0.11, 0.3, 0.024);
    panel.rotateZ(0.14);
    panel.translate(-0.25, 0.47, -0.12);
    autumnAccentGeo = safeMerge([arc, panel]);
  }
  return autumnAccentGeo;
}

const SUMMER_RIBBON_BASE = '#E5C97B';
const SPRING_BLOSSOM_BASE = '#E8A7B7';

/**
 * Builds one pre-built hidden seasonal accent group beside the winter collar:
 * exactly one merged mesh with one per-rig cloned material (the winter
 * collar's construction — wool mapSet + clayWrap), hidden at build, parented
 * by the caller to the rig's torso pivot. Identity yarns ride in userData:
 * `base` is the tint source (spring: accentColor; summer: straw-gold;
 * autumn: coatColor), `anchor` carries the summer accent hue.
 */
export function buildSeasonalAccent(
  kind: SeasonalAccentKind,
  palette: MaterialPalette,
  appearance: ResidentAppearance,
): { group: THREE.Group; material: THREE.MeshStandardMaterial } {
  const base =
    kind === 'spring'
      ? SPRING_BLOSSOM_BASE
      : kind === 'summer'
        ? SUMMER_RIBBON_BASE
        : appearance.coatColor;
  const baseMat = palette.standard(base, 0.86, 0.01, { mapSet: 'wool', clayWrap: true });
  const material = cloneMaterialWithShaderState(baseMat);
  const group = new THREE.Group();
  group.name = `seasonal_accent_${kind}`;
  const mesh = new THREE.Mesh(
    kind === 'spring' ? getSpringAccentGeo() : kind === 'summer' ? getSummerAccentGeo() : getAutumnAccentGeo(),
    material,
  );
  group.add(mesh);
  group.userData.kind = kind;
  group.userData.mat = material;
  // Identity yarns: spring/summer bases take their hue nudge from the
  // resident's own COAT yarn (the audit's as-built one-liner — "tinted from
  // the rig's own coat via computeSeasonalYarnTint" — and the design's
  // identity test ("two residents with different coat colors build distinct
  // accent material colors") both bind over R1 §7's design-stage
  // "accentColor" wording; supersession recorded in spec 07). Autumn tints
  // the coat itself toward rust (fixed anchor).
  group.userData.accent =
    kind === 'autumn' ? { base } : { base, anchor: appearance.coatColor };
  group.visible = false;
  return { group, material };
}

/**
 * The rig's full seasonal accent set — three hidden groups added to the torso
 * pivot beside the winter collar (animation-safe: static relative to the
 * torso, like the collar). Structural coverage: every character rig flows
 * through buildStorybookCharacter, so player, all ten residents, and the
 * three interior occupants carry the wardrobe with no per-resident work.
 */
export function buildSeasonalAccents(
  palette: MaterialPalette,
  appearance: ResidentAppearance,
): { spring: THREE.Group; summer: THREE.Group; autumn: THREE.Group } {
  return {
    spring: buildSeasonalAccent('spring', palette, appearance).group,
    summer: buildSeasonalAccent('summer', palette, appearance).group,
    autumn: buildSeasonalAccent('autumn', palette, appearance).group,
  };
}

/**
 * C4 — the canvas season-edge wiring as a pure, guard-free unit-testable
 * helper: applies the seasonal wardrobe to every character-rig family
 * (player, the three interior occupants, the resident loop) exactly as the
 * canvas block did. The `lastKnitSeason` edge trigger stays in the canvas —
 * this helper MUST NOT grow one. Falsy resident rigs are skipped before the
 * applier runs; the applier's own knit guard keeps stub rigs no-throw.
 */
export interface SeasonalWardrobeTargets {
  player: CharacterRig;
  nookOccupant: CharacterRig;
  bakeryOccupant: CharacterRig;
  copperwheelOccupant: CharacterRig;
  residents: Iterable<CharacterRig | undefined>;
}

export function applySeasonalWardrobeEdge(season: SeasonType, targets: SeasonalWardrobeTargets): void {
  const families = [targets.player, targets.nookOccupant, targets.bakeryOccupant, targets.copperwheelOccupant];
  for (const rig of families) {
    if (rig) applyCharacterSeasonalWardrobe(rig, season);
  }
  for (const rig of targets.residents) {
    if (rig) applyCharacterSeasonalWardrobe(rig, season);
  }
}

/**
 * Two-tone garment panels (Doc 04 §6.1 "evident craft on characters"): a
 * deterministic HSL shade of the authoring color — positive dl lightens toward
 * linen (thread-worn panels), negative deepens (shadowed fold panels). Pure +
 * cached through the palette (each shaded hex is its own material key), so
 * front/back garment reads separate at the isometric 3/4 view without any
 * per-rig texture mutation.
 */
export function shadeHex(hex: string, dl: number): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nl = Math.min(0.92, Math.max(0.08, l + dl));
  const ns = Math.min(1, s * (dl > 0 ? 0.92 : 1.06));
  const [nr, ng, nb] = hslToRgb(h, ns, nl);
  return rgbToHex(nr, ng, nb);
}

interface FaceAccentParams {
  /** Eye bead scale (1 = the 0.052 v2 default; Pip ×1.1 per Doc 04 §5.3). */
  eyeScale?: number;
  /** Brow box scale [x, y, z] — elders gain mass, the child's thin out. */
  browScale?: [number, number, number];
  /** Nose bead scale (1 = 0.052; elders ×1.1). */
  noseScale?: number;
}

/**
 * Per-resident facial identity accents (Doc 04 §5.3): not every neighbor
 * shares identical brows/eyes/noses — age and personality arrive in the face
 * blocks. Names and visibility rules unchanged (identity contract); only the
 * v2 part scales vary per resident.
 */
const FACE_ACCENTS: Partial<Record<CharacterArchetypeId, FaceAccentParams>> = {
  pip: { eyeScale: 1.1, browScale: [0.9, 0.72, 0.8] },
  barnaby: { browScale: [1.15, 1.35, 1.2], noseScale: 1.1 },
  rowan: { browScale: [1.1, 1.28, 1.15], noseScale: 1.1 },
};

/**
 * Builds a handcrafted Storybook Diorama character rig with articulated hip/waist/shoulder joints,
 * layered coat/apron/scarf silhouettes, sculpted hair/hats, expressive eyelids & brows,
 * catchlight eyes, carry socket, and bespoke props.
 */
export function buildStorybookCharacter(
  appearance: ResidentAppearance,
  palette: MaterialPalette,
  shadowTex: THREE.Texture,
  characterId: CharacterArchetypeId = 'player',
): CharacterRig {
  const root = new THREE.Group();
  const s = appearance.heightScale;
  const archetypeName = ARCHETYPE_ASSIGNMENT[characterId] ?? 'standard';
  const archetype = BODY_ARCHETYPES[archetypeName];

  addContactShadow(root, shadowTex, 1.12, 1.12, 0.54, 0.024);

  const ringMesh = new THREE.Mesh(
    getSharedRingGeo(),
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

  // Calibrated storybook materials: matte wool & woven linen contrast cleanly against
  // oiled pebble leather, warm polymer clay skin, carved timber props, and brushed brass.
  const bootMat = palette.standard('#46342A', 0.58, 0.04, { mapSet: 'leather' });
  const trousersColor =
    characterId === 'pip'
      ? '#466886'
      : characterId === 'barnaby'
        ? '#584B42'
        : characterId === 'jun'
          ? '#344A61'
          : '#404552';
  const trousersMat = palette.standard(trousersColor, 0.84, 0.02, { mapSet: 'fabric' });
  const coatMat = palette.standard(appearance.coatColor, 0.86, 0.02, {
    mapSet: 'wool',
    clayWrap: true,
  });
  const shirtMat = palette.standard(appearance.shirtColor, 0.84, 0.01, { mapSet: 'fabric' });
  const accentMat = palette.standard(appearance.accentColor, 0.8, 0.03, {
    mapSet: 'wool',
    clayWrap: true,
  });
  const skinMat = palette.standard(appearance.skinColor, 0.72, 0.02, {
    mapSet: 'clay-skin',
    clayWrap: true,
  });
  const blushMat = palette.standard('#E59580', 0.74, 0.0, { clayWrap: true });
  const hairMat = palette.standard(appearance.hairColor, 0.78, 0.03, { clayWrap: true });
  const eyeMat = palette.standard('#1E1814', 0.14, 0.08);
  const highlightMat = palette.standard('#FAF5EC', 0.08, 0.0);
  const brassMat = palette.standard(STORYBOOK_PALETTE.agedBrass, 0.24, 0.85, {
    envMapIntensity: 1.2,
  });
  const leatherMat = palette.standard('#7C4F32', 0.58, 0.06, { mapSet: 'leather' });
  const vertexClayMat = palette.standard('#FFFFFF', 0.76, 0.02, {
    clayWrap: true,
    vertexColors: true,
  });

  // 1. Articulated Legs (hip pivot at y = 0.42) — sculpted trousers with rolled cuffs
  // and handcrafted leather boots (shared left/right geometries).
  const pantR = 0.105 * (archetype.pantScale ?? 1);
  const sharedPantGeo = buildSculptedPantGeo(pantR);
  const sharedBootGeo = buildSculptedBootGeo(archetype.pantScale ?? 1);

  const bootMeshes: THREE.Mesh[] = [];
  const makeLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.42, 0);
    const pant = new THREE.Mesh(sharedPantGeo, trousersMat);
    pant.position.y = -0.11;
    pant.castShadow = true;
    const boot = new THREE.Mesh(sharedBootGeo, bootMat);
    boot.name = 'boot';
    boot.castShadow = true;
    legPivot.add(pant, boot);
    bootMeshes.push(boot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  bodyGroup.add(leftLeg, rightLeg);

  // 2. Articulated Waist / Upper-Body Pivot (y = 0.45 in bodyGroup)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.45, 0);
  bodyGroup.add(torsoPivot);

  const skirtFlareBase =
    characterId === 'clara' || characterId === 'mina' || characterId === 'nora'
      ? 0.37
      : characterId === 'jun'
        ? 0.35
        : 0.34;
  const skirtFlare = archetype.coatSkirtFlare ?? skirtFlareBase;
  const coatSkirt = new THREE.Mesh(sculptCoatSkirtGeo(0.24, skirtFlare), coatMat);
  coatSkirt.position.y = 0.1;
  if (archetype.coatSkirtFlattenZ !== undefined) {
    coatSkirt.scale.z = archetype.coatSkirtFlattenZ;
  }
  coatSkirt.castShadow = true;

  const coatChest = new THREE.Mesh(
    sculptCoatChestGeo(
      archetype.coatChestTop ?? 0.23,
      archetype.coatChestBottom ?? 0.26,
      archetypeName,
    ),
    coatMat,
  );
  coatChest.position.y = 0.42;
  coatChest.castShadow = true;

  const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.055), shirtMat);
  lapel.position.set(0, 0.42, 0.206);
  torsoPivot.add(coatSkirt, coatChest, lapel);

  // Trimmer sculpted collar seated lower so chin & neck column read clearly
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.052, 8, 16), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.562;
  torsoPivot.add(collar);

  const rigExtras: {
    scarfPivot?: THREE.Group;
    satchelGroup?: THREE.Group;
    swayTail?: THREE.Group;
    knitAccentMeshes: THREE.Mesh[];
  } = { knitAccentMeshes: [] };

  // Bespoke chest/waist tailoring by character role (with material-bucket merging)
  if (characterId === 'player') {
    const btnGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.SphereGeometry(0.022, 8, 6);
      btn.scale(1.0, 1.0, 0.65);
      btn.translate(0, 0.26 + b * 0.105, 0.242);
      btnGeos.push(btn);
    }
    torsoPivot.add(new THREE.Mesh(safeMerge(btnGeos), brassMat));

    const satchelGroup = new THREE.Group();
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.048, 0.022), leatherMat);
    strap.position.set(0, 0.39, 0.238);
    strap.rotation.z = 0.62;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.026), brassMat);
    buckle.position.set(-0.07, 0.46, 0.246);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.088), leatherMat);
    pouch.position.set(-0.185, 0.16, -0.255);
    const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.098), bootMat);
    pouchFlap.position.set(-0.185, 0.235, -0.255);
    const pouchPin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), brassMat);
    pouchPin.position.set(-0.185, 0.2, -0.306);
    satchelGroup.add(strap, buckle, pouch, pouchFlap, pouchPin);
    torsoPivot.add(satchelGroup);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.048, 8, 16), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.556;
    torsoPivot.add(scarf);
    rigExtras.knitAccentMeshes.push(scarf);

    const scarfPivot = new THREE.Group();
    scarfPivot.position.set(0.075, 0.525, 0.228);
    const scarfTailUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.1, 4, 8), accentMat);
    scarfTailUpper.position.set(0, -0.08, 0.01);
    const scarfTailLower = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.1, 4, 8), accentMat);
    scarfTailLower.position.set(0.008, -0.19, 0.024);
    const scarfFringe = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.042, 0.046), accentMat);
    scarfFringe.position.set(0.01, -0.265, 0.03);
    scarfPivot.add(scarfTailUpper, scarfTailLower, scarfFringe);
    torsoPivot.add(scarfPivot);
    rigExtras.knitAccentMeshes.push(scarfTailUpper, scarfTailLower, scarfFringe);

    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.32, 0.02),
      palette.standard(shadeHex(appearance.coatColor, 0.1), 0.84, 0.02, {
        mapSet: 'wool',
        clayWrap: true,
      }),
    );
    placket.name = 'coat_placket_strip';
    placket.position.set(0, 0.35, 0.236);
    torsoPivot.add(placket);

    rigExtras.scarfPivot = scarfPivot;
    rigExtras.satchelGroup = satchelGroup;
  } else if (characterId === 'jun') {
    const btnGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.SphereGeometry(0.022, 8, 6);
      btn.scale(1.0, 1.0, 0.65);
      btn.translate(0, 0.26 + b * 0.105, 0.242);
      btnGeos.push(btn);
    }
    torsoPivot.add(new THREE.Mesh(safeMerge(btnGeos), brassMat));

    const junYoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.33, 0.056, 0.02),
      palette.standard(shadeHex(appearance.coatColor, 0.12), 0.84, 0.02, {
        mapSet: 'wool',
        clayWrap: true,
      }),
    );
    junYoke.name = 'courier_yoke_band';
    junYoke.position.set(0, 0.538, 0.228);
    torsoPivot.add(junYoke);

    // Jun's collar IS his knit courier scarf ring — avoids stacking two neck rings
    rigExtras.knitAccentMeshes.push(collar);

    const scarfTailPivot = new THREE.Group();
    scarfTailPivot.name = 'scarf_tail_pivot';
    scarfTailPivot.position.set(0.115, 0.545, 0.218);
    const tailBody = new THREE.CapsuleGeometry(0.048, 0.18, 4, 8);
    tailBody.translate(0, -0.105, 0.008);
    const tailFringe = new THREE.BoxGeometry(0.095, 0.04, 0.045);
    tailFringe.translate(0, -0.22, 0.012);
    const scarfTail = new THREE.Mesh(safeMerge([tailBody, tailFringe]), accentMat);
    scarfTail.rotation.z = -0.16;
    scarfTail.rotation.x = -0.12;
    scarfTailPivot.add(scarfTail);
    torsoPivot.add(scarfTailPivot);
    rigExtras.knitAccentMeshes.push(scarfTail);
    rigExtras.swayTail = scarfTailPivot;

    // Cross-body leather courier satchel + peeking stamped envelope
    const satchelStrap = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.025, 6, 16), leatherMat);
    satchelStrap.position.set(-0.02, 0.33, 0);
    satchelStrap.rotation.y = Math.PI / 2;
    satchelStrap.rotation.x = 0.65;
    torsoPivot.add(satchelStrap);

    const bagGroup = new THREE.Group();
    bagGroup.position.set(-0.315, 0.135, 0.04);
    bagGroup.rotation.z = -0.08;
    const bagBody = new THREE.BoxGeometry(0.155, 0.23, 0.285);
    const bagFlap = new THREE.BoxGeometry(0.175, 0.11, 0.295);
    bagFlap.translate(-0.01, 0.072, 0);
    const bagMesh = new THREE.Mesh(safeMerge([bagBody, bagFlap]), leatherMat);
    bagMesh.castShadow = true;
    const bagBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.052, 0.056), brassMat);
    bagBuckle.position.set(-0.095, 0.02, 0);

    const letterPeek = paintGeometryColor(new THREE.BoxGeometry(0.028, 0.15, 0.19), '#FAF2E1');
    letterPeek.rotateX(-0.18);
    letterPeek.translate(0.02, 0.12, -0.03);
    const letterStamp = paintGeometryColor(new THREE.BoxGeometry(0.033, 0.044, 0.044), '#C86446');
    letterStamp.translate(0.02, 0.16, 0.03);
    const mailMesh = new THREE.Mesh(safeMerge([letterPeek, letterStamp], true), vertexClayMat);
    bagGroup.add(bagMesh, bagBuckle, mailMesh);
    torsoPivot.add(bagGroup);
  } else if (characterId === 'clara' || characterId === 'mina') {
    const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.25, 0.046), shirtMat);
    apronBib.position.set(0, 0.38, 0.22);
    const apronSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.252,
        archetype.coatSkirtFlare !== undefined ? archetype.coatSkirtFlare + 0.02 : 0.38,
        0.34,
        14,
        1,
        false,
        -Math.PI * 0.38,
        Math.PI * 0.76,
      ),
      shirtMat,
    );
    apronSkirt.position.set(0, 0.1, 0.02);
    if (archetype.coatSkirtFlattenZ !== undefined) {
      apronSkirt.scale.z = archetype.coatSkirtFlattenZ;
    }
    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.258, 0.258, 0.055, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      palette.standard(shadeHex(appearance.shirtColor, -0.1), 0.84, 0.01, { mapSet: 'fabric' }),
    );
    waistband.name = 'apron_waistband';
    waistband.position.set(0, 0.212, 0.02);
    if (archetype.coatSkirtFlattenZ !== undefined) {
      waistband.scale.z = archetype.coatSkirtFlattenZ;
    }
    const bibTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.285, 0.042, 0.048),
      palette.standard(shadeHex(appearance.shirtColor, 0.14), 0.84, 0.01, { mapSet: 'fabric' }),
    );
    bibTrim.name = 'apron_bib_trim';
    bibTrim.position.set(0, 0.482, 0.222);
    torsoPivot.add(apronBib, apronSkirt, waistband, bibTrim);
  } else if (characterId === 'barnaby') {
    const leatherApron = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.51, 0.056), leatherMat);
    leatherApron.position.set(0, 0.225, 0.234);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.075), accentMat);
    pocket.position.set(0, 0.205, 0.245);
    const bibBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.052, 0.024),
      palette.standard(shadeHex('#7C4F32', 0.16), 0.58, 0.06, { mapSet: 'leather' }),
    );
    bibBand.name = 'apron_bib_band';
    bibBand.position.set(0, 0.448, 0.264);
    torsoPivot.add(leatherApron, pocket, bibBand);
  } else if (characterId === 'arthur') {
    const chainGeo = new THREE.TorusGeometry(0.105, 0.015, 6, 12, Math.PI);
    chainGeo.rotateZ(Math.PI);
    chainGeo.translate(0.06, 0.23, 0.246);
    const watchGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.024, 12);
    watchGeo.rotateX(Math.PI / 2);
    watchGeo.translate(0.155, 0.23, 0.255);
    torsoPivot.add(new THREE.Mesh(safeMerge([chainGeo, watchGeo]), brassMat));

    const waistcoat = new THREE.Mesh(
      new THREE.BoxGeometry(0.165, 0.22, 0.028),
      palette.standard(shadeHex(appearance.shirtColor, -0.12), 0.84, 0.01, { mapSet: 'fabric' }),
    );
    waistcoat.name = 'waistcoat_panel';
    waistcoat.position.set(0, 0.295, 0.218);
    torsoPivot.add(waistcoat);
  } else if (characterId === 'sora' || characterId === 'nora') {
    const shawlPivot = new THREE.Group();
    shawlPivot.name = 'shawl_tail_pivot';
    shawlPivot.position.set(0.115, 0.545, 0.218);
    const tailUpper = new THREE.BoxGeometry(0.115, 0.22, 0.046);
    tailUpper.rotateZ(-0.18);
    tailUpper.translate(0, -0.115, 0.005);
    const tailTip = new THREE.BoxGeometry(0.1, 0.05, 0.042);
    tailTip.rotateZ(-0.18);
    tailTip.translate(0.024, -0.235, 0.006);
    const shawlTail = new THREE.Mesh(safeMerge([tailUpper, tailTip]), accentMat);
    shawlPivot.add(shawlTail);
    torsoPivot.add(shawlPivot);
    rigExtras.knitAccentMeshes.push(shawlTail);
    rigExtras.swayTail = shawlPivot;

    const shawlTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.132, 0.03, 0.054),
      palette.standard(shadeHex(appearance.accentColor, 0.16), 0.8, 0.02, {
        mapSet: 'wool',
        clayWrap: true,
      }),
    );
    shawlTrim.name = 'shawl_trim_band';
    shawlTrim.position.set(0.115, 0.525, 0.218);
    torsoPivot.add(shawlTrim);
  } else if (characterId === 'toby') {
    const smudgeSpecs: Array<[number, number, number, string, number]> = [
      [0.105, 0.505, 0.224, '#7A9E76', 0.048],
      [-0.088, 0.355, 0.234, '#C8764F', 0.04],
      [0.058, 0.2, 0.238, '#7FA8C9', 0.035],
    ];
    const smudgeGeos = smudgeSpecs.map(([px, py, pz, col, pr]) => {
      const g = new THREE.SphereGeometry(pr, 8, 6);
      g.scale(1.3, 0.8, 0.4);
      g.translate(px, py, pz);
      return paintGeometryColor(g, col);
    });
    const smudges = new THREE.Mesh(safeMerge(smudgeGeos, true), vertexClayMat);
    smudges.name = 'paint_smudges';
    torsoPivot.add(smudges);

    const sketchRoll = new THREE.Group();
    sketchRoll.name = 'sketch_roll';
    const sketchStrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.048, 0.02),
      palette.standard('#A99A82', 0.85, 0.0, { mapSet: 'fabric' }),
    );
    sketchStrap.position.set(0, 0.36, 0.238);
    sketchStrap.rotation.z = 0.55;
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10),
      palette.standard('#EFE6D2', 0.88, 0.0),
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.set(-0.26, 0.14, -0.08);
    roll.castShadow = true;
    const bandA = new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10);
    bandA.rotateZ(Math.PI / 2);
    bandA.translate(-0.33, 0.14, -0.08);
    const bandB = new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10);
    bandB.rotateZ(Math.PI / 2);
    bandB.translate(-0.19, 0.14, -0.08);
    const rollBands = new THREE.Mesh(
      safeMerge([bandA, bandB]),
      palette.standard('#7A9E76', 0.84, 0.0, { mapSet: 'fabric' }),
    );
    sketchRoll.add(sketchStrap, roll, rollBands);
    torsoPivot.add(sketchRoll);

    const tobyYoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.056, 0.02),
      palette.standard(shadeHex(appearance.coatColor, 0.12), 0.84, 0.02, {
        mapSet: 'wool',
        clayWrap: true,
      }),
    );
    tobyYoke.name = 'coat_yoke_strip';
    tobyYoke.position.set(0, 0.54, 0.23);
    torsoPivot.add(tobyYoke);
  } else if (characterId === 'rowan') {
    const orchardBelt = new THREE.Group();
    orchardBelt.name = 'orchard_belt';
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.028, 7, 16), leatherMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.272;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.06, 0.028), brassMat);
    buckle.position.set(0, 0.272, 0.236);
    orchardBelt.add(belt, buckle);
    torsoPivot.add(orchardBelt);

    const shears = new THREE.Group();
    shears.name = 'pruning_shears';
    const bladeA = new THREE.BoxGeometry(0.026, 0.18, 0.012);
    bladeA.rotateZ(0.3);
    const bladeB = new THREE.BoxGeometry(0.026, 0.18, 0.012);
    bladeB.rotateZ(-0.3);
    const blades = new THREE.Mesh(
      safeMerge([bladeA, bladeB]),
      palette.standard('#9AA3AB', 0.36, 0.65, { envMapIntensity: 0.9 }),
    );
    const pivotDot = new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 6), brassMat);
    pivotDot.position.z = 0.01;
    shears.add(blades, pivotDot);
    shears.position.set(0.23, 0.17, 0.1);
    shears.rotation.y = 0.5;
    torsoPivot.add(shears);

    const kerchiefTri = new THREE.ConeGeometry(0.072, 0.14, 4);
    kerchiefTri.scale(1.1, 1.0, 0.35);
    kerchiefTri.rotateZ(0.12);
    const kerchiefKnot = new THREE.SphereGeometry(0.032, 8, 6);
    kerchiefKnot.translate(0, 0.062, 0.008);
    const neckerchief = new THREE.Mesh(safeMerge([kerchiefTri, kerchiefKnot]), accentMat);
    neckerchief.name = 'neckerchief';
    neckerchief.position.set(0.036, 0.485, 0.238);
    torsoPivot.add(neckerchief);

    const rowanYoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.056, 0.02),
      palette.standard(shadeHex(appearance.coatColor, -0.14), 0.84, 0.02, {
        mapSet: 'wool',
        clayWrap: true,
      }),
    );
    rowanYoke.name = 'coat_shoulder_yoke';
    rowanYoke.position.set(0, 0.538, 0.23);
    torsoPivot.add(rowanYoke);
  } else if (characterId === 'pip') {
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.27, 0.046), accentMat);
    bib.position.set(0, 0.365, 0.222);
    torsoPivot.add(bib);

    const strapButtons = new THREE.Group();
    strapButtons.name = 'bib_strap_buttons';
    const bGeos = [-1, 1].map((sx) => {
      const g = new THREE.SphereGeometry(0.019, 7, 6);
      g.translate(sx * 0.078, 0.478, 0.244);
      return g;
    });
    strapButtons.add(new THREE.Mesh(safeMerge(bGeos), brassMat));
    torsoPivot.add(strapButtons);

    const kneePatch = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 8), accentMat);
    kneePatch.name = 'knee_patch';
    kneePatch.rotation.x = Math.PI / 2 - 0.2;
    kneePatch.position.set(0, -0.17, 0.11);
    rightLeg.add(kneePatch);
  } else {
    const btnGeos: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.SphereGeometry(0.022, 7, 6);
      btn.scale(1.0, 1.0, 0.65);
      btn.translate(0, 0.26 + b * 0.105, 0.242);
      btnGeos.push(btn);
    }
    torsoPivot.add(new THREE.Mesh(safeMerge(btnGeos), brassMat));
  }

  const carrySocket = new THREE.Group();
  carrySocket.position.set(0, 0.31, 0.37);
  torsoPivot.add(carrySocket);

  // 3. Articulated Sleeved Arms with Cuffs, Elbows & Sculpted Mitten Hands
  const sleeveR = 0.074 * (archetype.sleeveScale ?? 1);
  const sharedSleeveGeo = new THREE.CylinderGeometry(sleeveR, sleeveR * 1.27, 0.33, 10);
  const sharedCuffGeo = new THREE.CylinderGeometry(sleeveR * 1.216, sleeveR * 1.216, 0.056, 10);

  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.3 * (archetype.shoulderScale ?? 1), 0.525, 0);
    const sleeve = new THREE.Mesh(sharedSleeveGeo, coatMat);
    sleeve.position.set(side * 0.04, -0.155, 0);
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(sharedCuffGeo, shirtMat);
    cuff.position.set(side * 0.07, -0.31, 0);
    cuff.rotation.z = side * 0.18;

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.055, -0.305, 0.008);
    const hand = new THREE.Group();
    hand.name = 'hand';
    hand.position.set(side * 0.035, -0.075, 0.012);

    const wristGeo = new THREE.CapsuleGeometry(0.05, 0.055, 4, 7);
    wristGeo.translate(side * -0.018, 0.042, -0.006);
    const palmGeo = new THREE.SphereGeometry(0.078, 10, 8);
    palmGeo.scale(1.15, 0.8, 1.25);
    const knuckleGeo = new THREE.SphereGeometry(0.062, 9, 7);
    knuckleGeo.scale(1.1, 0.7, 1.05);
    knuckleGeo.translate(0, 0.014, 0.05);
    const thumbGeo = new THREE.CapsuleGeometry(0.028, 0.032, 4, 6);
    thumbGeo.rotateX(0.5);
    thumbGeo.rotateZ(side * 0.35);
    thumbGeo.translate(side * -0.03, -0.012, 0.062);

    const palm = new THREE.Mesh(safeMerge([wristGeo, palmGeo, knuckleGeo, thumbGeo]), skinMat);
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

  // 4. Sculpted Expressive Head + Neck + Clay Ears + Face + Bespoke Hair + Headwear
  const HEAD_R = 0.31 * (archetype.headScale ?? 1);
  const faceReSeat = HEAD_R / 0.31;
  const face = FACE_ACCENTS[characterId] ?? {};
  const eyeR = 0.052 * (face.eyeScale ?? 1);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.916, 0);

  const head = new THREE.Mesh(buildSculptedHeadGeo(HEAD_R), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const earsAndNeck = new THREE.Mesh(buildEarsAndNeckGeo(faceReSeat), skinMat);
  earsAndNeck.castShadow = true;
  headGroup.add(earsAndNeck);

  const noseR = 0.052 * (face.noseScale ?? 1);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(noseR, 10, 8), skinMat);
  nose.scale.set(0.95, 0.9, 1.05);
  nose.position.set(0, -0.02 * faceReSeat, 0.283 * faceReSeat);
  headGroup.add(nose);

  const lidGeo = new THREE.SphereGeometry(0.062 * (face.eyeScale ?? 1), 8, 6);
  const browGeo = new THREE.CapsuleGeometry(0.013, 0.068, 4, 6);
  browGeo.rotateZ(Math.PI / 2);
  const sharedBlushGeo = new THREE.SphereGeometry(0.062, 8, 8);
  const sharedEyeGeo = new THREE.SphereGeometry(eyeR, 10, 8);
  const sharedCatchlightGeo = new THREE.SphereGeometry(0.02 * (face.eyeScale ?? 1), 6, 6);

  let leftEyelid!: THREE.Mesh;
  let rightEyelid!: THREE.Mesh;
  let leftBrow!: THREE.Mesh;
  let rightBrow!: THREE.Mesh;

  const blushMeshes: THREE.Mesh[] = [];
  const eyeBindings: EyeGazeBinding[] = [];

  for (const sx of [-1, 1] as const) {
    const blush = new THREE.Mesh(sharedBlushGeo, blushMat);
    blush.scale.set(1.2, 0.72, 0.45);
    blush.position.set(sx * 0.155 * faceReSeat, -0.06 * faceReSeat, 0.246 * faceReSeat);
    headGroup.add(blush);
    blushMeshes.push(blush);

    const eye = new THREE.Mesh(sharedEyeGeo, eyeMat);
    eye.position.set(sx * 0.12, 0.025 * faceReSeat, 0.272 * faceReSeat);
    const catchlight = new THREE.Mesh(sharedCatchlightGeo, highlightMat);
    catchlight.position.set(
      sx * 0.12 + 0.014,
      0.042 * faceReSeat,
      0.272 * faceReSeat + 0.05 * (face.eyeScale ?? 1),
    );
    headGroup.add(eye, catchlight);
    eyeBindings.push({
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
    eyelid.position.set(sx * 0.12, 0.07 * faceReSeat, 0.272 * faceReSeat);
    eyelid.scale.set(1.0, 0.2, 0.55);
    headGroup.add(eyelid);

    const brow = new THREE.Mesh(browGeo, hairMat);
    if (face.browScale) {
      brow.scale.set(...face.browScale);
    }
    brow.position.set(sx * 0.12, 0.08 * faceReSeat, 0.288 * faceReSeat);
    headGroup.add(brow);

    if (sx === -1) {
      leftEyelid = eyelid;
      leftBrow = brow;
    } else {
      rightEyelid = eyelid;
      rightBrow = brow;
    }
  }

  const mouthMat = palette.standard('#A85546', 0.62, 0.0, { clayWrap: true });
  const mouthSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.017, 7, 14, Math.PI * 0.72),
    mouthMat,
  );
  mouthSmile.name = 'mouth_smile';
  mouthSmile.rotation.z = Math.PI * 1.14;
  mouthSmile.position.set(0, -0.118 * faceReSeat, 0.268 * faceReSeat);
  const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 6, 12), mouthMat);
  mouthO.name = 'mouth_o';
  mouthO.position.set(0, -0.125 * faceReSeat, 0.266 * faceReSeat);
  mouthO.visible = false;
  headGroup.add(mouthSmile, mouthO);

  // Character-specific eyewear / facial hair / smudges (material-bucket merged)
  if (characterId === 'nora') {
    const rimL = new THREE.TorusGeometry(0.068, 0.012, 7, 14);
    rimL.translate(-0.12, 0.025 * faceReSeat, 0.302 * faceReSeat);
    const rimR = new THREE.TorusGeometry(0.068, 0.012, 7, 14);
    rimR.translate(0.12, 0.025 * faceReSeat, 0.302 * faceReSeat);
    const bridge = new THREE.BoxGeometry(0.096, 0.014, 0.014);
    bridge.translate(0, 0.03 * faceReSeat, 0.302 * faceReSeat);
    headGroup.add(new THREE.Mesh(safeMerge([rimL, rimR, bridge]), brassMat));
  } else if (characterId === 'arthur') {
    const loupe = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 7, 14), brassMat);
    loupe.position.set(0.12, 0.028 * faceReSeat, 0.304 * faceReSeat);
    headGroup.add(loupe);
  } else if (characterId === 'barnaby') {
    const stache = new THREE.CapsuleGeometry(0.044, 0.14, 4, 7);
    stache.rotateZ(Math.PI / 2);
    stache.translate(0, -0.075 * faceReSeat, 0.26 * faceReSeat);
    const beardCore = new THREE.SphereGeometry(0.155, 12, 9);
    beardCore.scale(1.18, 0.65, 0.56);
    beardCore.translate(0, -0.175 * faceReSeat, 0.16 * faceReSeat);
    const beard = new THREE.Mesh(safeMerge([stache, beardCore]), hairMat);
    beard.name = 'beard';
    const soot = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 7, 6),
      palette.standard('#57514C', 0.9, 0.0),
    );
    soot.name = 'soot_smudge';
    soot.scale.set(1.25, 0.75, 0.4);
    soot.position.set(-0.16 * faceReSeat, 0.015 * faceReSeat, 0.235 * faceReSeat);
    headGroup.add(beard, soot);
  } else if (characterId === 'rowan') {
    const beardCore = new THREE.SphereGeometry(0.148, 12, 9);
    beardCore.scale(1.12, 0.62, 0.54);
    beardCore.translate(0, -0.174 * faceReSeat, 0.166 * faceReSeat);
    const beard = new THREE.Mesh(beardCore, hairMat);
    beard.name = 'beard';
    headGroup.add(beard);
  } else if (characterId === 'toby') {
    const charcoal = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 7, 6),
      palette.standard('#4E4844', 0.9, 0.0),
    );
    charcoal.name = 'charcoal_smudge';
    charcoal.scale.set(1.3, 0.8, 0.4);
    charcoal.position.set(0.165 * faceReSeat, -0.055 * faceReSeat, 0.225 * faceReSeat);
    headGroup.add(charcoal);
  } else if (characterId === 'pip') {
    const freckles = new THREE.Group();
    freckles.name = 'freckles';
    const freckleMat = palette.standard('#D8997B', 0.75, 0.0);
    const freckleGeo = new THREE.SphereGeometry(0.014, 6, 5);
    const freckleSpecs: Array<[number, number]> = [
      [-0.28, 0.02],
      [-0.5, -0.07],
      [-0.32, -0.16],
      [0.28, 0.02],
      [0.5, -0.07],
      [0.32, -0.16],
    ];
    for (const [fx, fy] of freckleSpecs) {
      const freckle = new THREE.Mesh(freckleGeo, freckleMat);
      const fxLen = Math.hypot(fx, fy, 1);
      freckle.position.set(
        (fx / fxLen) * 0.307 * faceReSeat,
        (fy / fxLen) * 0.307 * faceReSeat,
        (1 / fxLen) * 0.307 * faceReSeat,
      );
      freckles.add(freckle);
    }
    headGroup.add(freckles);
  }

  // Character-tailored sculpted hairstyle (1 merged crown mesh + 0–1 named hair accent mesh)
  const hairStyle = buildTailoredHair(characterId, faceReSeat, appearance.hatStyle);
  const hairCrown = new THREE.Mesh(hairStyle.crownGeo, hairMat);
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  if (hairStyle.sideLocksGeo) {
    const locks = new THREE.Mesh(hairStyle.sideLocksGeo, hairMat);
    locks.name = 'hair_side_locks';
    locks.castShadow = true;
    headGroup.add(locks);
  }
  if (hairStyle.backFallGeo) {
    const backFall = new THREE.Mesh(hairStyle.backFallGeo, hairMat);
    backFall.name = 'hair_back_fall';
    backFall.castShadow = true;
    headGroup.add(backFall);
  }
  if (hairStyle.templeStrandsGeo) {
    const strands = new THREE.Mesh(hairStyle.templeStrandsGeo, hairMat);
    strands.name = 'hair_temple_strands';
    headGroup.add(strands);
  }
  if (hairStyle.escapedTuftGeo) {
    const tuft = new THREE.Mesh(hairStyle.escapedTuftGeo, hairMat);
    tuft.name = 'hair_escaped_tuft';
    headGroup.add(tuft);
  }

  // Contoured Hat / Hair Style Variants
  if (appearance.hatStyle === 'beret') {
    const beret = new THREE.Mesh(buildContouredBeretGeo(), accentMat);
    beret.castShadow = true;
    headGroup.add(beret);
  } else if (appearance.hatStyle === 'straw') {
    const strawMat = palette.standard('#E5C97B', 0.84, 0.0, {
      mapSet: 'fabric',
      clayWrap: true,
    });
    const { strawGeo, ribbonGeo } = buildContouredStrawHatParts();
    const hatMesh = new THREE.Mesh(strawGeo, strawMat);
    hatMesh.castShadow = true;
    const ribbonMesh = new THREE.Mesh(ribbonGeo, accentMat);
    headGroup.add(hatMesh, ribbonMesh);
    if (characterId === 'mina') {
      const flowerParts: THREE.BufferGeometry[] = [];
      for (let p = 0; p < 5; p++) {
        const petal = paintGeometryColor(new THREE.SphereGeometry(0.03, 7, 6), '#E48397');
        petal.scale(1.25, 0.55, 0.8);
        const a = (p / 5) * Math.PI * 2;
        petal.rotateY(-a);
        petal.translate(Math.cos(a) * 0.038, 0.012, Math.sin(a) * 0.038);
        flowerParts.push(petal);
      }
      const center = paintGeometryColor(new THREE.SphereGeometry(0.022, 7, 6), '#F6D26B');
      center.translate(0, 0.022, 0);
      flowerParts.push(center);
      const flower = new THREE.Mesh(safeMerge(flowerParts, true), vertexClayMat);
      flower.name = 'hat_flower';
      flower.position.set(0.21, 0.258, 0.2);
      flower.rotation.y = -0.75;
      headGroup.add(flower);
    }
  } else if (appearance.hatStyle === 'cap') {
    const capCrown = new THREE.Mesh(buildContouredCapCrownGeo(faceReSeat), coatMat);
    if (characterId !== 'jun') {
      capCrown.material = accentMat;
    }
    capCrown.position.set(0, 0.21 * faceReSeat, -0.02);
    capCrown.rotation.x = -0.14;
    capCrown.castShadow = true;

    const visorMat =
      characterId === 'jun'
        ? palette.standard('#3B5F87', 0.82, 0.02, { mapSet: 'wool', clayWrap: true })
        : accentMat;
    const visor = new THREE.Mesh(buildContouredCapVisorGeo(faceReSeat), visorMat);
    headGroup.add(capCrown, visor);

    if (characterId === 'jun') {
      const capBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.302, 0.302, 0.056, 16),
        visorMat,
      );
      capBand.position.set(0, 0.142, 0);
      capBand.rotation.x = -0.14;

      const badgeDisc = new THREE.CylinderGeometry(0.042, 0.042, 0.022, 10);
      badgeDisc.rotateX(Math.PI / 2);
      const badgeHorn = new THREE.TorusGeometry(0.024, 0.008, 5, 10);
      badgeHorn.translate(0, 0, 0.012);
      const capBadge = new THREE.Mesh(safeMerge([badgeDisc, badgeHorn]), brassMat);
      capBadge.position.set(0, 0.218, 0.298);
      headGroup.add(capBand, capBadge);
    }
  } else if (appearance.hatStyle === 'bun') {
    const bun = new THREE.Mesh(buildSculptedBunGeo(), hairMat);
    bun.castShadow = true;
    const hairPin = new THREE.Mesh(buildSculptedHairpinGeo(), accentMat);
    headGroup.add(bun, hairPin);
  } else if (appearance.hatStyle === 'hood') {
    const hood = new THREE.Mesh(buildContouredHoodGeo(), coatMat);
    hood.castShadow = true;
    headGroup.add(hood);
  }

  torsoPivot.add(headGroup);

  // 5. Handcrafted Signature Props (grip props ride `hand_anchor`)
  if (appearance.propType === 'watering_can') {
    const canMat = palette.standard('#6EA6B5', 0.34, 0.55, { envMapIntensity: 0.85 });
    const { canBodyAndHandleGeo, roseGeo } = buildWateringCanParts();
    const canGroup = new THREE.Group();
    canGroup.name = 'watering_can_prop';
    const bodyAndHandle = new THREE.Mesh(canBodyAndHandleGeo, canMat);
    bodyAndHandle.castShadow = true;
    const rose = new THREE.Mesh(roseGeo, brassMat);
    canGroup.add(bodyAndHandle, rose);
    rightArmResult.handAnchor.add(canGroup);
  } else if (appearance.propType === 'violin') {
    const violinWood = palette.standard('#8C4A2B', 0.42, 0.08, { mapSet: 'timber-dark' });
    const { woodBodyGeo, trimGeo } = buildViolinParts();
    const violinGroup = new THREE.Group();
    violinGroup.position.set(-0.22, 0.37, -0.25);
    violinGroup.rotation.z = 0.38;
    const vBody = new THREE.Mesh(woodBodyGeo, violinWood);
    vBody.castShadow = true;
    const vTrim = new THREE.Mesh(trimGeo, bootMat);
    violinGroup.add(vBody, vTrim);
    torsoPivot.add(violinGroup);
  } else if (appearance.propType === 'book' || appearance.propType === 'sketchbook') {
    const coverMat = palette.standard(
      appearance.propType === 'sketchbook' ? '#6D5543' : '#5878A3',
      0.68,
      0.03,
      { mapSet: 'leather' },
    );
    const pageMat = palette.standard('#FAF2E1', 0.88, 0.0);
    const book = new THREE.Group();
    book.name = 'book_prop';
    book.position.set(-0.04, 0.02, 0.1);
    book.rotation.y = 0.25;
    book.rotation.x = -0.35;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.3), coverMat);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.052, 0.28), pageMat);
    pages.position.x = 0.01;
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.01, 0.08), accentMat);
    ribbon.position.set(0.05, 0.025, 0.16);
    ribbon.rotation.y = 0.2;
    book.add(cover, pages, ribbon);
    rightArmResult.handAnchor.add(book);
  } else if (appearance.propType === 'loaf') {
    const basketMat = palette.standard('#B48653', 0.84, 0.02, { mapSet: 'timber-light' });
    const loafMat = palette.standard('#D8964B', 0.78, 0.0, { clayWrap: true });
    const { basketGeo, loafGeo } = buildLoafBasketParts();
    const loafGroup = new THREE.Group();
    loafGroup.name = 'loaf_basket_prop';
    const basket = new THREE.Mesh(basketGeo, basketMat);
    basket.castShadow = true;
    const loaf = new THREE.Mesh(loafGeo, loafMat);
    loaf.castShadow = true;
    loafGroup.add(basket, loaf);
    rightArmResult.handAnchor.add(loafGroup);
  } else if (appearance.propType === 'fruit_basket') {
    const basketMat = palette.standard('#A9804F', 0.84, 0.02, { mapSet: 'timber-light' });
    const basketShadeMat = palette.standard('#8B6540', 0.86, 0.02, { mapSet: 'timber-dark' });
    const appleMat = palette.standard('#C8553D', 0.48, 0.02, { clayWrap: true });
    const leafMat = palette.standard('#5F8B4C', 0.78, 0.0);
    const { basketGeo, rimAndHandleGeo, applesGeo, leavesGeo } = buildFruitBasketParts();
    const fruitBasketGroup = new THREE.Group();
    fruitBasketGroup.name = 'fruit_basket_prop';
    const basket = new THREE.Mesh(basketGeo, basketMat);
    basket.castShadow = true;
    const rimAndHandle = new THREE.Mesh(rimAndHandleGeo, basketShadeMat);
    const apples = new THREE.Mesh(applesGeo, appleMat);
    apples.castShadow = true;
    const leaves = new THREE.Mesh(leavesGeo, leafMat);
    fruitBasketGroup.add(basket, rimAndHandle, apples, leaves);
    rightArmResult.handAnchor.add(fruitBasketGroup);
  }

  // Story quest indicator diamond overhead (shared geometry + material across all rigs)
  const { geo: pipGeo, mat: pipMat } = getSharedQuestPipResources();
  const questPip = new THREE.Mesh(pipGeo, pipMat);
  questPip.position.set(0, 2.08 * s, 0);
  questPip.visible = false;
  root.add(questPip);

  // Winter knit kit (per-rig, zero shared-cache mutation, shader hooks preserved)
  const knitCoatMat = cloneMaterialWithShaderState(coatMat);
  for (const child of root.children) {
    child.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.material === coatMat) {
        mesh.material = knitCoatMat;
      }
    });
  }
  let knitAccentMat: THREE.MeshStandardMaterial | null = null;
  if (rigExtras.knitAccentMeshes.length > 0) {
    knitAccentMat = cloneMaterialWithShaderState(
      rigExtras.knitAccentMeshes[0].material as THREE.MeshStandardMaterial,
    );
    for (const mesh of rigExtras.knitAccentMeshes) {
      mesh.material = knitAccentMat;
    }
  }
  const winterCollar = buildWinterKnitCollar(palette, appearance);
  torsoPivot.add(winterCollar.group);
  // WP-B seasonal wardrobe: three pre-built hidden accents beside the collar
  // (shared geometry, per-rig cloned materials, exactly-one-visible applier).
  const seasonalAccents = buildSeasonalAccents(palette, appearance);
  torsoPivot.add(seasonalAccents.spring, seasonalAccents.summer, seasonalAccents.autumn);

  const knitMaterials: THREE.MeshStandardMaterial[] = [knitCoatMat, winterCollar.material];
  const knitBaseColors: string[] = [appearance.coatColor, appearance.coatColor];
  if (knitAccentMat) {
    knitMaterials.push(knitAccentMat);
    knitBaseColors.push(appearance.accentColor);
  }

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
    carryPose:
      appearance.propType === 'book' || appearance.propType === 'sketchbook'
        ? 'side'
        : 'cradle',
    postureLeanX: archetype.postureLeanX,
    ringMesh,
    questPip,
    scarfPivot: rigExtras.scarfPivot,
    satchelGroup: rigExtras.satchelGroup,
    mouthSmile,
    mouthO,
    swayTail: rigExtras.swayTail,
    heightScale: s,
    knitMaterials,
    knitBaseColors,
    winterKnitCollar: winterCollar.group,
    seasonalAccents,
    eyeBindings: eyeBindings as [EyeGazeBinding, EyeGazeBinding],
    eyeGazeState: { x: 0, y: 0 },
    blushMeshes,
    blushWarmState: 1,
    leftBoot: bootMeshes[0],
    rightBoot: bootMeshes[1],
    bootAnkle: { y: -0.24, z: 0.05 },
  };
}

/**
 * Zero-GC per-frame animation driver for all 17 NpcAnimationStates + 10 CharacterEmotion moods +
 * deterministic eye blinking + clamped head look-at + turn banking.
 */
export function animateCharacterRig(
  rig: CharacterRig,
  animState: NpcAnimationState,
  walkPhase: number,
  elapsed: number,
  dt: number,
  phaseSeed: number,
  opts?: CharacterAnimationOptions,
): void {
  const dampSpeed = dt > 0 ? Math.min(1, dt * 11) : 1;
  const emotion = opts?.emotion ?? 'relaxed';
  const carrying = opts?.carrying ?? animState === 'carry';
  const bankAngle = opts?.bankAngle ?? 0;
  // Build 01 (Doc 04 §5.2): emotion intensity plumbing. 0.75 is the historical
  // default → amplitude multiplier exactly 1.0, so every existing pose and
  // test expectation is preserved when the option is absent.
  const emotionIntensity = THREE.MathUtils.clamp(opts?.emotionIntensity ?? 0.75, 0.55, 0.9);
  const faceAmp = emotionIntensity / 0.75;
  const poseAmp = 0.6 + 0.4 * (emotionIntensity / 0.75);

  // Character-quality program (Workstream B): continuous gait blending. The
  // controller's own speed-tier thresholds (walk→run 4.2 @ 3.6–5.4 ramp,
  // run→sprint 6.1 @ 6.1–7.6 ramp) become amplitude ramps, so crossing a tier
  // eases the stride instead of snapping the pose. Without `speed` (tests,
  // static residents) every value stays at the authored walk baseline.
  const spd = opts?.speed;
  let gaitLegAmp = 0.48;
  let gaitArmAmp = 0.65;
  let gaitBobAmp = 0.045;
  let gaitTorsoPitch = 0.05;
  let gaitTorsoYawAmp = 0.055;
  let gaitArmBias = 0;
  if (spd !== undefined && Number.isFinite(spd) && spd > 3.2) {
    const tRun = THREE.MathUtils.clamp((spd - 3.6) / 1.8, 0, 1);
    const tSprint = THREE.MathUtils.clamp((spd - 6.1) / 1.5, 0, 1);
    gaitLegAmp = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.48, 0.72, tRun), 0.92, tSprint);
    gaitArmAmp = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.65, 0.8, tRun), 0.95, tSprint);
    gaitBobAmp = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.045, 0.072, tRun), 0.095, tSprint);
    gaitTorsoPitch = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.05, 0.12, tRun), 0.2, tSprint);
    gaitTorsoYawAmp = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.055, 0.08, tRun), 0.1, tSprint);
    gaitArmBias = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, 0.25, tRun), 0.45, tSprint);
  }

  let targetLeftLegX = 0;
  let targetRightLegX = 0;
  let targetLeftArmX = 0;
  let targetRightArmX = 0;
  let targetLeftArmZ = 0.06;
  let targetRightArmZ = -0.06;
  let targetLeftElbowX = 0;
  let targetRightElbowX = 0;
  let targetTorsoX = 0;
  let targetTorsoY = 0;
  let targetTorsoZ = bankAngle;
  let targetHeadX = 0;
  let targetHeadY = 0;
  let targetHeadZ = 0;
  let targetBodyY = Math.sin(elapsed * 2.1 + phaseSeed) * 0.022;
  let targetBodyZ = 0;

  if (animState === 'idle') {
    const breath = Math.sin(elapsed * 2.1 + phaseSeed);
    targetLeftArmX = breath * 0.035;
    targetRightArmX = -breath * 0.035;
    if (Math.abs(bankAngle) < 0.005) {
      targetTorsoZ = Math.sin(elapsed * 0.95 + phaseSeed) * 0.018;
    }
    targetHeadY = Math.sin(elapsed * 0.65 + phaseSeed * 1.3) * 0.045;
    // Layered idle variety: an occasional unhurried glance + soft weight shift so
    // long stands stay alive (deterministic window, zero allocations).
    const glanceWave = Math.sin(elapsed * 0.52 + phaseSeed * 2.1);
    if (glanceWave > 0.86) {
      const glance = (glanceWave - 0.86) * 1.35;
      targetHeadY += glance;
      targetTorsoY += glance * 0.24;
    }
    // Character-quality program (Workstream B): a slow ~20 s weight shift rides
    // the hips, plus an occasional thoughtful head tilt with a soft arm settle —
    // long waits read as a person thinking, not a statue blinking.
    if (Math.abs(bankAngle) < 0.005) {
      targetTorsoZ += Math.sin(elapsed * 0.31 + phaseSeed * 0.9) * 0.01;
    }
    const fidgetT = (elapsed + phaseSeed * 3.3) % 9.5;
    if (fidgetT > 6.8 && fidgetT < 8.2) {
      const fA = Math.sin(((fidgetT - 6.8) / 1.4) * Math.PI);
      targetHeadZ += fA * 0.09;
      targetLeftArmX -= fA * 0.06;
    }
  } else if (animState === 'walk') {
    const rSwing = Math.sin(walkPhase) * gaitLegAmp;
    targetLeftLegX = rSwing;
    targetRightLegX = -rSwing;
    targetLeftArmX = -rSwing * gaitArmAmp;
    targetRightArmX = rSwing * gaitArmAmp;
    targetLeftArmZ = 0.08;
    targetRightArmZ = -0.08;
    targetTorsoX = gaitTorsoPitch;
    targetTorsoY = -Math.sin(walkPhase) * gaitTorsoYawAmp;
    if (Math.abs(bankAngle) < 0.005) {
      targetTorsoZ += Math.cos(walkPhase) * 0.022;
    }
    targetBodyY = Math.abs(Math.sin(walkPhase)) * gaitBobAmp;
  } else if (animState === 'run') {
    const rSwing = Math.sin(walkPhase) * gaitLegAmp;
    targetLeftLegX = rSwing;
    targetRightLegX = -rSwing;
    targetLeftArmX = -gaitArmBias - rSwing * gaitArmAmp;
    targetRightArmX = -gaitArmBias + rSwing * gaitArmAmp;
    targetLeftArmZ = 0.1;
    targetRightArmZ = -0.1;
    targetTorsoX = gaitTorsoPitch;
    targetTorsoY = -Math.sin(walkPhase) * gaitTorsoYawAmp;
    if (Math.abs(bankAngle) < 0.005) {
      targetTorsoZ += Math.cos(walkPhase) * 0.028;
    }
    targetBodyY = Math.abs(Math.sin(walkPhase)) * gaitBobAmp;
  } else if (animState === 'sprint') {
    const rSwing = Math.sin(walkPhase) * gaitLegAmp;
    targetLeftLegX = rSwing;
    targetRightLegX = -rSwing;
    targetLeftArmX = -gaitArmBias - rSwing * gaitArmAmp;
    targetRightArmX = -gaitArmBias + rSwing * gaitArmAmp;
    targetLeftArmZ = 0.12;
    targetRightArmZ = -0.12;
    targetTorsoX = gaitTorsoPitch;
    targetTorsoY = -Math.sin(walkPhase) * gaitTorsoYawAmp;
    if (Math.abs(bankAngle) < 0.005) {
      targetTorsoZ += Math.cos(walkPhase) * 0.032;
    }
    targetBodyY = Math.abs(Math.sin(walkPhase)) * gaitBobAmp;
  } else if (animState === 'carry') {
    if (opts?.isMoving) {
      const rSwing = Math.sin(walkPhase) * 0.44;
      targetLeftLegX = rSwing;
      targetRightLegX = -rSwing;
      targetBodyY = Math.abs(Math.sin(walkPhase)) * 0.04;
      targetTorsoX = 0.04;
    } else {
      targetBodyY = Math.sin(elapsed * 2.0 + phaseSeed) * 0.018;
    }
  } else if (animState === 'turn') {
    targetLeftLegX = 0.16;
    targetRightLegX = -0.16;
    targetTorsoY = Math.sin(elapsed * 5 + phaseSeed) * 0.08;
  } else if (animState === 'sit') {
    targetLeftLegX = -1.18;
    targetRightLegX = -1.18;
    targetLeftArmX = -0.34;
    targetRightArmX = -0.34;
    targetLeftArmZ = 0.11;
    targetRightArmZ = -0.11;
    targetBodyY = -0.02;
    targetBodyZ = 0.19;
    targetTorsoX = 0.035 + Math.sin(elapsed * 1.4 + phaseSeed) * 0.018;
  } else if (animState === 'rest') {
    targetLeftArmX = -0.1;
    targetRightArmX = -0.1;
    targetTorsoX = 0.05;
    targetHeadX = 0.1 + Math.sin(elapsed * 1.2 + phaseSeed) * 0.04;
    targetHeadZ = 0.06;
    targetBodyY = Math.sin(elapsed * 1.3 + phaseSeed) * 0.018;
  } else if (animState === 'interact') {
    const reach = Math.sin(elapsed * 6.0 + phaseSeed) * 0.18;
    targetLeftArmX = -0.26;
    targetRightArmX = -0.92 + reach;
    targetRightArmZ = -0.14;
    targetTorsoX = 0.08;
    targetTorsoY = -0.05;
    targetHeadX = 0.14;
    targetBodyY = Math.sin(elapsed * 3.0 + phaseSeed) * 0.015;
  } else if (animState === 'talk') {
    const gesture = Math.sin(elapsed * 3.4 + phaseSeed);
    targetLeftArmX = -0.26 + Math.max(0, gesture) * 0.28;
    targetRightArmX = -0.28 + Math.max(0, -gesture) * 0.3;
    targetLeftArmZ = 0.14;
    targetRightArmZ = -0.14;
    targetHeadX = Math.sin(elapsed * 3.6 + phaseSeed) * 0.09;
    targetHeadY = Math.sin(elapsed * 1.8 + phaseSeed) * 0.1;
    targetBodyY = Math.sin(elapsed * 2.5 + phaseSeed) * 0.024;
  } else if (animState === 'listen') {
    targetLeftArmX = -0.12;
    targetRightArmX = -0.12;
    targetHeadX = Math.max(0, Math.sin(elapsed * 2.2 + phaseSeed)) * 0.1;
    targetHeadZ = 0.09;
  } else if (animState === 'wave') {
    targetLeftArmX = -0.08;
    targetRightArmX = -2.35;
    targetRightArmZ = -0.35 + Math.sin(elapsed * 8.5 + phaseSeed) * 0.26;
    targetHeadZ = -0.07;
    targetBodyY = Math.abs(Math.sin(elapsed * 4.2 + phaseSeed)) * 0.032;
  } else if (animState === 'work') {
    const workWave = Math.sin(elapsed * 3.1 + phaseSeed);
    targetLeftArmX = -0.38 + workWave * 0.16;
    targetRightArmX = -0.45 - workWave * 0.16;
    targetTorsoX = 0.08;
    targetHeadX = 0.14 + Math.sin(elapsed * 1.6 + phaseSeed) * 0.04;
    targetHeadY = Math.sin(elapsed * 0.9 + phaseSeed) * 0.08;
    targetBodyY = Math.sin(elapsed * 2.4 + phaseSeed) * 0.025;
  } else if (animState === 'sketch_read') {
    targetLeftArmX = -0.25;
    targetRightArmX = -0.62 + Math.sin(elapsed * 2.4 + phaseSeed) * 0.05;
    targetRightArmZ = -0.18;
    targetHeadX = 0.22;
    targetHeadY = Math.sin(elapsed * 0.7 + phaseSeed) * 0.08;
    targetBodyY = Math.sin(elapsed * 1.8 + phaseSeed) * 0.018;
  } else if (animState === 'music') {
    const bow = Math.sin(elapsed * 3.6 + phaseSeed) * 0.22;
    targetLeftArmX = -0.58;
    targetLeftArmZ = 0.26;
    targetRightArmX = -0.52 + bow;
    targetRightArmZ = -0.22;
    targetTorsoZ = Math.sin(elapsed * 1.5 + phaseSeed) * 0.04;
    targetHeadX = 0.08 + Math.sin(elapsed * 1.8 + phaseSeed) * 0.05;
    targetHeadY = Math.sin(elapsed * 1.2 + phaseSeed) * 0.14;
    targetBodyY = Math.sin(elapsed * 2.0 + phaseSeed) * 0.028;
  } else if (animState === 'converse') {
    const gesture = Math.sin(elapsed * 2.8 + phaseSeed);
    targetLeftArmX = -0.22 + Math.max(0, gesture) * 0.24;
    targetRightArmX = -0.22 + Math.max(0, -gesture) * 0.24;
    targetLeftArmZ = 0.14;
    targetRightArmZ = -0.14;
    targetHeadX = Math.sin(elapsed * 3.2 + phaseSeed) * 0.09;
    targetHeadY = Math.sin(elapsed * 1.5 + phaseSeed) * 0.12;
    targetBodyY = Math.sin(elapsed * 2.2 + phaseSeed) * 0.024;
  } else if (animState === 'admire') {
    targetLeftArmX = -0.08;
    targetRightArmX = -0.08;
    targetHeadX = -0.12;
    targetHeadY = Math.sin(elapsed * 0.65 + phaseSeed) * 0.18;
    targetBodyY = Math.sin(elapsed * 1.8 + phaseSeed) * 0.02;
  }

  // BUILD 04 elbow articulation (Doc 04 §8.2.2): per-state forearm bend so arms
  // articulate instead of pivoting as one rigid piece. Natural bend lives in
  // negative x (forearm closes forward); the damping below keeps the clay
  // follow-through, and the final clamp forbids hyperextension.
  if (animState === 'walk') {
    targetLeftElbowX = -0.25;
    targetRightElbowX = -0.25;
  } else if (animState === 'run') {
    targetLeftElbowX = -0.38;
    targetRightElbowX = -0.38;
  } else if (animState === 'sprint') {
    targetLeftElbowX = -0.5;
    targetRightElbowX = -0.5;
  } else if (animState === 'wave') {
    // Forearm snap: the waving hand whips from the elbow, not the shoulder.
    targetRightElbowX = -0.95 + Math.sin(elapsed * 8.5 + phaseSeed) * 0.22;
  } else if (animState === 'work') {
    const workBend = Math.sin(elapsed * 3.1 + phaseSeed) * 0.12;
    targetLeftElbowX = -0.5 + workBend;
    targetRightElbowX = -0.5 - workBend;
  } else if (animState === 'sketch_read') {
    targetLeftElbowX = -0.35;
    targetRightElbowX = -0.72; // steadies the sketchbook
  } else if (animState === 'music') {
    targetLeftElbowX = -0.78; // fret hand wraps the neck
    targetRightElbowX = -0.3 + Math.sin(elapsed * 3.6 + phaseSeed) * 0.3; // bow wrist
  } else if (animState === 'interact') {
    targetRightElbowX = -0.35 + Math.sin(elapsed * 6.0 + phaseSeed) * 0.1;
  } else if (animState === 'talk') {
    const gesture = Math.sin(elapsed * 3.4 + phaseSeed);
    targetLeftElbowX = -0.4 + Math.max(0, gesture) * 0.22;
    targetRightElbowX = -0.4 + Math.max(0, -gesture) * 0.24;
  } else if (animState === 'converse') {
    const gesture = Math.sin(elapsed * 2.8 + phaseSeed);
    targetLeftElbowX = -0.36 + Math.max(0, gesture) * 0.2;
    targetRightElbowX = -0.36 + Math.max(0, -gesture) * 0.2;
  } else if (animState === 'listen') {
    targetLeftElbowX = -0.18;
    targetRightElbowX = -0.18;
  } else if (animState === 'admire') {
    targetLeftElbowX = -0.25;
    targetRightElbowX = -0.25;
  } else if (animState === 'sit') {
    targetLeftElbowX = -0.5;
    targetRightElbowX = -0.5;
  } else if (animState === 'rest') {
    targetLeftElbowX = -0.4;
    targetRightElbowX = -0.4;
  }

  // Override arm cradle cleanly whenever carrying a prop across idle/walk/run.
  // Carry variants (Doc 04 §4.4): 'cradle' (two-arm basket/loaf tray), 'side'
  // (one bent arm for book/sketchbook the hand visibly holds) and 'two-hand'
  // (both hands forward on a heavy pail, slight lean back). The per-call
  // override lets the runtime pick the variant that matches the held item
  // (the water pail reads two-hand even though the rig's default is cradle).
  if (carrying && animState !== 'sit' && animState !== 'wave') {
    const carryPose = opts?.carryPose ?? rig.carryPose ?? 'cradle';
    if (carryPose === 'side') {
      targetRightArmX = -0.66;
      targetRightArmZ = -0.2;
      targetLeftArmX = 0;
      targetLeftArmZ = 0.06;
      targetRightElbowX = -0.7; // the book arm's forearm closes on the cover
      targetLeftElbowX = -0.1;
    } else if (carryPose === 'two-hand') {
      targetLeftArmX = -0.6;
      targetRightArmX = -0.6;
      targetLeftArmZ = 0.2;
      targetRightArmZ = -0.2;
      targetLeftElbowX = -0.5;
      targetRightElbowX = -0.5;
      targetTorsoX -= 0.04; // slight lean back under the weight
    } else {
      targetLeftArmX = -0.84;
      targetRightArmX = -0.84;
      targetLeftArmZ = 0.14;
      targetRightArmZ = -0.14;
      targetLeftElbowX = -0.55;
      targetRightElbowX = -0.55;
    }
  }

  // Emotion flavor rides the gait (Workstream C): joy lightens the stride,
  // weariness weighs it down — feelings travel through the whole body.
  if (animState === 'walk' || animState === 'run' || (animState === 'carry' && opts?.isMoving)) {
    if (emotion === 'excited') {
      targetBodyY += 0.014 * poseAmp;
      targetTorsoX -= 0.02 * poseAmp;
    } else if (emotion === 'sad' || emotion === 'tired') {
      targetTorsoX += 0.045 * poseAmp;
      targetBodyY *= 0.85;
    }
  }

  // Character-quality program (Workstream D): seated shared-activity layer —
  // when the occupant hosts a reading invitation, the seated fold gains page
  // arms and a downcast reading gaze instead of sitting statically. Legs keep
  // the sit pose (no chair clipping); only arms, elbows and head re-layer.
  if (animState === 'sit' && opts?.seatedReading) {
    const pageSway = Math.sin(elapsed * 1.4 + phaseSeed) * 0.04;
    targetLeftArmX = -0.52;
    targetRightArmX = -0.66 + pageSway;
    targetLeftArmZ = 0.16;
    targetRightArmZ = -0.2;
    targetLeftElbowX = -0.6;
    targetRightElbowX = -0.78;
    targetHeadX = 0.2 + Math.sin(elapsed * 0.8 + phaseSeed) * 0.03;
    targetHeadY = Math.sin(elapsed * 0.5 + phaseSeed) * 0.05;
  }

  // Player polish: lean into launch acceleration, keep the gaze level
  const accelLean = opts?.accelLean ?? 0;
  if (accelLean > 0) {
    targetTorsoX += accelLean * 0.16;
    targetHeadX -= accelLean * 0.07;
  }
  const squash = opts?.squash ?? 0;

  // Emotion posture & facial modifiers — deltas scale with the resident's
  // emotion intensity (poseAmp / faceAmp), so feelings arrive, not snap.
  let eyelidScaleY = 0.2;
  let eyelidPosY = 0.07; // v2: lids ride the larger eye spheres (r 0.052)
  let browOffsetY = 0.078;
  let browTiltZ = 0;

  if (emotion === 'happy') {
    targetTorsoX -= 0.03 * poseAmp;
    browOffsetY = 0.078 + 0.007 * faceAmp;
    eyelidScaleY = 0.2 + 0.06 * faceAmp;
  } else if (emotion === 'excited') {
    targetTorsoX -= 0.05 * poseAmp;
    browOffsetY = 0.078 + 0.014 * faceAmp;
    eyelidScaleY = 0.2 - 0.04 * faceAmp;
    if (animState === 'idle' || animState === 'talk') {
      targetBodyY += Math.abs(Math.sin(elapsed * 5.2 + phaseSeed)) * 0.028 * poseAmp;
    }
  } else if (emotion === 'sad') {
    targetTorsoX += 0.08 * poseAmp;
    targetHeadX += 0.08 * poseAmp;
    eyelidScaleY = 0.2 + 0.25 * faceAmp;
    eyelidPosY = 0.07 - 0.022 * faceAmp;
    browOffsetY = 0.078 - 0.002 * faceAmp;
    browTiltZ = 0.24 * faceAmp;
  } else if (emotion === 'tired') {
    targetTorsoX += 0.1 * poseAmp;
    targetHeadX += 0.09 * poseAmp;
    eyelidScaleY = 0.2 + 0.42 * faceAmp;
    eyelidPosY = 0.07 - 0.028 * faceAmp;
    browOffsetY = 0.078 - 0.006 * faceAmp;
  } else if (emotion === 'frustrated' || emotion === 'angry') {
    targetTorsoX += 0.05 * poseAmp;
    eyelidScaleY = 0.2 + 0.14 * faceAmp;
    eyelidPosY = 0.07 - 0.018 * faceAmp;
    browOffsetY = 0.078 - 0.006 * faceAmp;
    browTiltZ = (emotion === 'angry' ? -0.32 : -0.22) * faceAmp;
  } else if (emotion === 'curious') {
    targetHeadZ += 0.1 * poseAmp;
    browOffsetY = 0.078 + 0.01 * faceAmp;
    browTiltZ = 0.1 * faceAmp;
    eyelidScaleY = 0.2 - 0.06 * faceAmp;
  } else if (emotion === 'surprised') {
    browOffsetY = 0.078 + 0.018 * faceAmp;
    eyelidScaleY = 0.2 - 0.1 * faceAmp;
    targetHeadX -= 0.06 * poseAmp;
  } else if (emotion === 'embarrassed') {
    targetHeadX += 0.08 * poseAmp;
    targetHeadZ -= 0.08 * poseAmp;
    browOffsetY = 0.078 + 0.004 * faceAmp;
    browTiltZ = 0.16 * faceAmp;
  }

  // Deterministic natural blink cycle (~every 4.3s) — unconditional, so the
  // rhythm is identical for every intensity level. The lens cap fully covers
  // the r-0.052 eye without poking past the brow (review fix: blink overshoot).
  // Character-quality program: an occasional off-rhythm second blink keeps the
  // cadence from reading mechanical (deterministic, ~every 11.3 s).
  const blinkPhase = (elapsed + phaseSeed * 1.7) % 4.3;
  const dblBlinkPhase = (elapsed + phaseSeed * 3.7 + 1.1) % 11.3;
  if (blinkPhase > 4.14 || dblBlinkPhase > 11.12) {
    eyelidScaleY = 1.05;
    eyelidPosY = 0.018;
  }

  // Baked archetype posture (Hearth-Round's welcoming lean) — added before
  // damping so the lean composes with every animation state.
  if (rig.postureLeanX) {
    targetTorsoX += rig.postureLeanX;
  }

  // Apply clamped head look-at toward targetLookPos
  if (opts?.lookYaw !== undefined) {
    targetHeadY += THREE.MathUtils.clamp(opts.lookYaw, -0.55, 0.55);
  }
  if (opts?.lookPitch !== undefined) {
    targetHeadX += THREE.MathUtils.clamp(opts.lookPitch, -0.25, 0.25);
  }

  // Smoothly damp joint rotations & waist pivot (zero allocations)
  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, targetLeftLegX, dampSpeed);
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, targetRightLegX, dampSpeed);
  // Arms trail the body slightly (follow-through overlap — production walk-cycle standard)
  const armDamp = Math.min(1, dampSpeed * 0.82);
  rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, targetLeftArmX, armDamp);
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, targetRightArmX, armDamp);
  rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, targetLeftArmZ, armDamp);
  rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, targetRightArmZ, armDamp);
  // Elbows share the arm follow-through; clamped so no pose hyperextends.
  if (rig.leftElbow && rig.rightElbow) {
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(
      rig.leftElbow.rotation.x,
      THREE.MathUtils.clamp(targetLeftElbowX, -1.35, 0.2),
      armDamp,
    );
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(
      rig.rightElbow.rotation.x,
      THREE.MathUtils.clamp(targetRightElbowX, -1.35, 0.2),
      armDamp,
    );
  }
  rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, targetHeadX, dampSpeed);
  rig.headGroup.rotation.y = THREE.MathUtils.lerp(rig.headGroup.rotation.y, targetHeadY, dampSpeed);
  rig.headGroup.rotation.z = THREE.MathUtils.lerp(rig.headGroup.rotation.z, targetHeadZ, dampSpeed);
  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, targetBodyY, dampSpeed);
  rig.bodyGroup.position.z = THREE.MathUtils.lerp(rig.bodyGroup.position.z, targetBodyZ, dampSpeed);

  if (rig.torsoPivot) {
    rig.torsoPivot.rotation.x = THREE.MathUtils.lerp(rig.torsoPivot.rotation.x, targetTorsoX, dampSpeed);
    rig.torsoPivot.rotation.y = THREE.MathUtils.lerp(rig.torsoPivot.rotation.y, targetTorsoY, dampSpeed);
    rig.torsoPivot.rotation.z = THREE.MathUtils.lerp(rig.torsoPivot.rotation.z, targetTorsoZ, dampSpeed);
  }

  // Knit-scarf secondary motion: trails behind while moving, flares on turns,
  // breathes gently at rest. Positive rotation.x swings the hanging tail backward.
  if (rig.scarfPivot) {
    const moving = opts?.isMoving ?? false;
    const brakeDecel = opts?.brakeDecel ?? 0;
    const trailBoost = animState === 'sprint' ? 0.24 : animState === 'run' ? 0.15 : 0;
    // Phase-10 Alt-4: subtract brakeDecel * 3 from the trail target so the
    // scarf swings forward on hard brakes (reduced backward rotation.x =
    // less trailing = forward fling). Max fling ~0.18 (brakeDecel 0.06 * 3).
    const targetScarfX =
      (moving ? 0.34 + trailBoost + accelLean * 0.3 - brakeDecel * 3 : 0.08) +
      Math.sin(walkPhase * (moving ? 1 : 0.8) + phaseSeed) * (moving ? 0.06 : 0.05);
    const targetScarfZ =
      Math.sin(elapsed * 2.3 + phaseSeed) * (moving ? 0.1 : 0.055) + bankAngle * 0.55;
    rig.scarfPivot.rotation.x = THREE.MathUtils.lerp(rig.scarfPivot.rotation.x, targetScarfX, dampSpeed);
    rig.scarfPivot.rotation.z = THREE.MathUtils.lerp(rig.scarfPivot.rotation.z, targetScarfZ, dampSpeed);
  }

  // Expressive mouth (Pass 20, universal): emotion steers smile ↔ frown ↔ surprised "o".
  // The arc rotation lerps so a mood change visibly travels across the face.
  if (rig.mouthSmile && rig.mouthO) {
    const SMILE_RZ = Math.PI * 1.14;
    const FROWN_RZ = Math.PI * 0.14;
    let smileScaleT = 1;
    let smileRzT = SMILE_RZ;
    let showO = false;
    switch (emotion) {
      case 'happy':
        smileScaleT = 1.22;
        break;
      case 'excited':
        smileScaleT = 1.3;
        break;
      case 'curious':
        smileScaleT = 0.88;
        smileRzT = SMILE_RZ + 0.1;
        break;
      case 'sad':
      case 'tired':
        smileScaleT = 0.8;
        smileRzT = FROWN_RZ;
        break;
      case 'frustrated':
        smileScaleT = 0.9;
        smileRzT = FROWN_RZ;
        break;
      case 'angry':
        smileRzT = FROWN_RZ;
        break;
      case 'embarrassed':
        smileScaleT = 0.7;
        smileRzT = SMILE_RZ + 0.16;
        break;
      case 'surprised':
        showO = true;
        break;
      default:
        break;
    }
    // Emotion intensity scales the mouth's amplitude away from neutral 1.0.
    smileScaleT = 1 + (smileScaleT - 1) * faceAmp;
    // Character-quality program (Workstream C): speech cadence follows the
    // mood — excitement flutters faster, weariness slurs slower.
    const flapRate =
      emotion === 'excited' ? 22 : emotion === 'sad' || emotion === 'tired' ? 13 : 18;
    // Phase-10 Alt-2: smooth the surprised hard-cut. Keep the visible toggle
    // (for rendering efficiency and test contracts) but use scale-based
    // crossfade for visual smoothness: the outgoing mouth's scale is lerped
    // toward 0.001 while invisible, so when it becomes visible again it starts
    // from near-invisible and grows in via the damp lerp — no hard pop.
    rig.mouthSmile.visible = !showO;
    rig.mouthO.visible = showO;
    if (showO) {
      // Grow mouthO toward its pulse target (starts from 0.001 on first frame)
      let oPulse = 1 + Math.sin(elapsed * 5.5 + phaseSeed) * 0.12;
      if (animState === 'talk' || animState === 'converse') {
        oPulse *= 1 + Math.sin(elapsed * Math.PI * flapRate + phaseSeed) * 0.25 * faceAmp;
      }
      const oScale = THREE.MathUtils.lerp(rig.mouthO.scale.x || 0.001, oPulse, dampSpeed);
      rig.mouthO.scale.setScalar(oScale);
      // Shrink mouthSmile toward 0 (so it grows in smoothly when surprised ends)
      const smileFade = THREE.MathUtils.lerp(rig.mouthSmile.scale.x, 0.001, dampSpeed);
      rig.mouthSmile.scale.setScalar(smileFade);
    } else {
      // Shrink mouthO toward 0 (so it grows in smoothly when surprised starts)
      const oFade = THREE.MathUtils.lerp(rig.mouthO.scale.x, 0.001, dampSpeed);
      rig.mouthO.scale.setScalar(oFade);
      // Smile/frown (existing logic)
      rig.mouthSmile.rotation.z = THREE.MathUtils.lerp(rig.mouthSmile.rotation.z, smileRzT, dampSpeed);
      const mScale = THREE.MathUtils.lerp(rig.mouthSmile.scale.x, smileScaleT, dampSpeed);
      rig.mouthSmile.scale.setScalar(mScale);
      // BUILD 04 talk mouth-flap (Doc 04 §5.1.2): speech has a face at dialogue
      // zoom — the smile arc's height oscillates ±25% while talking/conversing
      // at the emotion-paced rate, scaled by emotion intensity. Uniform scale
      // restores automatically: setScalar above re-seeds scale.y every frame.
      if (animState === 'talk' || animState === 'converse') {
        const flap = Math.sin(elapsed * Math.PI * flapRate + phaseSeed);
        rig.mouthSmile.scale.y = mScale * (1 + flap * 0.25 * faceAmp);
      }
    }
  }

  // Character-quality program (Workstream C): emotion-gated blush warmth —
  // the cheeks answer feelings (warm for joy & embarrassment, faded when sad)
  // instead of sitting at a constant authored scale. Damped via blushWarmState.
  if (rig.blushMeshes && rig.blushMeshes.length > 0) {
    let blushWarmth = 1;
    switch (emotion) {
      case 'happy':
        blushWarmth = 1.1;
        break;
      case 'excited':
        blushWarmth = 1.18;
        break;
      case 'embarrassed':
        blushWarmth = 1.3;
        break;
      case 'surprised':
        blushWarmth = 0.95;
        break;
      case 'curious':
        blushWarmth = 0.98;
        break;
      case 'sad':
        blushWarmth = 0.8;
        break;
      case 'tired':
        blushWarmth = 0.78;
        break;
      case 'frustrated':
        blushWarmth = 0.88;
        break;
      case 'angry':
        blushWarmth = 0.85;
        break;
      default:
        break;
    }
    blushWarmth = 1 + (blushWarmth - 1) * faceAmp;
    rig.blushWarmState = THREE.MathUtils.lerp(rig.blushWarmState ?? 1, blushWarmth, dampSpeed);
    const bw = rig.blushWarmState;
    for (const blush of rig.blushMeshes) {
      blush.scale.set(1.2 * bw, 0.72 * bw, 0.45 * bw);
    }
  }

  // Character-quality program (Workstream C): damped micro-gaze — the eyes
  // wander, glance away, drop downward, or lead the head during speech,
  // layered ON TOP of head look-at. Zero allocations; offsets stay sub-2 cm.
  if (rig.eyeBindings && rig.eyeGazeState) {
    let gazeX = Math.sin(elapsed * 0.9 + phaseSeed * 2.9) * 0.0045;
    let gazeY = Math.sin(elapsed * 0.57 + phaseSeed * 1.3 + 1.7) * 0.003;
    // Phase-10 C6: route the residual lookYaw/lookPitch BEYOND the head's
    // clamp (±0.55 yaw, ±0.25 pitch) into the eye gaze offset. When a resident
    // watches the player walk past, the head hits its clamp and stops — the
    // eyes now continue tracking, closing the gap between "head turned away"
    // and "lost sight of the player." The residual is clamped to ±0.012 rad
    // (~7 mm) so the eye stays within its socket geometry. The data (lookYaw,
    // lookPitch) already exists in CharacterAnimationOptions and is already
    // plumbed from simulation-side targetLookPos — this is a 2-line addition
    // to the existing gaze computation, not a new tracking system.
    if (opts?.lookYaw !== undefined) {
      const headClampedYaw = THREE.MathUtils.clamp(opts.lookYaw, -0.55, 0.55);
      const residualYaw = opts.lookYaw - headClampedYaw;
      gazeX += THREE.MathUtils.clamp(residualYaw * 0.02, -0.012, 0.012);
    }
    if (opts?.lookPitch !== undefined) {
      const headClampedPitch = THREE.MathUtils.clamp(opts.lookPitch, -0.25, 0.25);
      const residualPitch = opts.lookPitch - headClampedPitch;
      gazeY += THREE.MathUtils.clamp(residualPitch * 0.015, -0.008, 0.008);
    }
    const atRest =
      animState === 'idle' ||
      animState === 'rest' ||
      animState === 'sit' ||
      animState === 'listen' ||
      animState === 'admire' ||
      animState === 'sketch_read';
    if (!atRest) {
      // In motion the gaze steadies forward — wander only while settled.
      gazeX *= 0.3;
      gazeY *= 0.3;
    }
    if (animState === 'talk' || animState === 'converse') {
      // Micro-saccade flicks: the eyes lead the head while speaking.
      gazeX += Math.sin(elapsed * 2.6 + phaseSeed * 1.9) * 0.006 * faceAmp;
    }
    if (emotion === 'sad' || emotion === 'tired') {
      gazeY -= 0.009 * faceAmp;
    } else if (emotion === 'embarrassed') {
      // The embarrassed glance darts away and down.
      gazeX += 0.012 * faceAmp;
      gazeY -= 0.007 * faceAmp;
    } else if (emotion === 'surprised') {
      gazeY += 0.004 * faceAmp;
    }
    rig.eyeGazeState.x = THREE.MathUtils.lerp(rig.eyeGazeState.x, gazeX, dampSpeed);
    rig.eyeGazeState.y = THREE.MathUtils.lerp(rig.eyeGazeState.y, gazeY, dampSpeed);
    const gx = rig.eyeGazeState.x;
    const gy = rig.eyeGazeState.y;
    for (const binding of rig.eyeBindings) {
      binding.eye.position.set(binding.baseX + gx, binding.baseY + gy, binding.baseZ);
      if (binding.catchlight) {
        binding.catchlight.position.set(
          (binding.catchlightBaseX ?? 0) + gx,
          (binding.catchlightBaseY ?? 0) + gy,
          binding.catchlightBaseZ ?? 0,
        );
      }
    }
  }

  // Character-quality program (Workstream B): seated ankle-fake — while seated
  // the boots pitch toes-down around an ankle point (mesh position compensated
  // so the boot pivots at the cuff, not the hip), grounding the feet on the
  // seat edge. Stands restore the untouched authored boot transform.
  if (rig.leftBoot && rig.rightBoot) {
    let bootPitch = 0;
    if (animState === 'sit') {
      const seatH = opts?.seatHeight;
      bootPitch =
        seatH === undefined
          ? 0.42
          : THREE.MathUtils.clamp((seatH - 0.24) * 2.1, 0.15, 0.72);
      bootPitch += Math.sin(elapsed * 1.1 + phaseSeed) * 0.02;
    }
    rig.leftBoot.rotation.x = THREE.MathUtils.lerp(rig.leftBoot.rotation.x, bootPitch, dampSpeed);
    rig.rightBoot.rotation.x = THREE.MathUtils.lerp(rig.rightBoot.rotation.x, bootPitch, dampSpeed);
    const ankle = rig.bootAnkle;
    if (ankle && (rig.leftBoot.rotation.x !== 0 || rig.rightBoot.rotation.x !== 0)) {
      const cosT = Math.cos(rig.leftBoot.rotation.x);
      const sinT = Math.sin(rig.leftBoot.rotation.x);
      const posY = ankle.y - (ankle.y * cosT - ankle.z * sinT);
      const posZ = ankle.z - (ankle.y * sinT + ankle.z * cosT);
      rig.leftBoot.position.set(0, posY, posZ);
      rig.rightBoot.position.set(0, posY, posZ);
    } else {
      rig.leftBoot.position.set(0, 0, 0);
      rig.rightBoot.position.set(0, 0, 0);
    }
  }

  // Hanging cloth accessories on resident rigs (shawl/scarf tails): sway with the
  // stride while walking, breathe gently at rest — cloth that answers motion reads alive.
  if (rig.swayTail) {
    const moving = opts?.isMoving ?? false;
    const swayAmp =
      animState === 'sprint' ? 0.26 : animState === 'run' ? 0.2 : animState === 'walk' ? 0.16 : 0.05;
    const targetTailZ = moving
      ? Math.sin(walkPhase) * swayAmp + bankAngle * 0.35
      : Math.sin(elapsed * 1.6 + phaseSeed) * 0.05;
    const targetTailX = moving
      ? Math.abs(Math.sin(walkPhase)) * swayAmp * 0.5
      : Math.sin(elapsed * 1.15 + phaseSeed) * 0.035;
    rig.swayTail.rotation.z = THREE.MathUtils.lerp(rig.swayTail.rotation.z, targetTailZ, dampSpeed);
    rig.swayTail.rotation.x = THREE.MathUtils.lerp(rig.swayTail.rotation.x, targetTailX, dampSpeed);
  }

  // Squash & stretch on the whole figure (rigs that expose their base height scale).
  // Applied directly (not damped) — the value passed in is already a smoothed envelope.
  if (rig.heightScale !== undefined) {
    const s = rig.heightScale;
    const sxz = s * (1 - squash * 0.55);
    rig.bodyGroup.scale.set(sxz, s * (1 + squash), sxz);
  }

  if (rig.leftEyelid && rig.rightEyelid) {
    rig.leftEyelid.scale.y = THREE.MathUtils.lerp(rig.leftEyelid.scale.y, eyelidScaleY, Math.min(1, dampSpeed * 1.8));
    rig.rightEyelid.scale.y = THREE.MathUtils.lerp(rig.rightEyelid.scale.y, eyelidScaleY, Math.min(1, dampSpeed * 1.8));
    rig.leftEyelid.position.y = THREE.MathUtils.lerp(rig.leftEyelid.position.y, eyelidPosY, Math.min(1, dampSpeed * 1.8));
    rig.rightEyelid.position.y = THREE.MathUtils.lerp(rig.rightEyelid.position.y, eyelidPosY, Math.min(1, dampSpeed * 1.8));
  }

  if (rig.leftBrow && rig.rightBrow) {
    rig.leftBrow.position.y = THREE.MathUtils.lerp(rig.leftBrow.position.y, browOffsetY, dampSpeed);
    rig.rightBrow.position.y = THREE.MathUtils.lerp(
      rig.rightBrow.position.y,
      emotion === 'curious' ? browOffsetY + 0.01 : browOffsetY,
      dampSpeed,
    );
    rig.leftBrow.rotation.z = THREE.MathUtils.lerp(rig.leftBrow.rotation.z, browTiltZ, dampSpeed);
    rig.rightBrow.rotation.z = THREE.MathUtils.lerp(rig.rightBrow.rotation.z, -browTiltZ, dampSpeed);
  }
}

