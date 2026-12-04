import * as THREE from 'three';

/**
 * models.ts — shared Three.js rig type contracts.
 *
 * R-06 hygiene note (2026-11-19): the deprecated "boxy template era" builders
 * (`buildClayCottage`, `buildGreenhouse`, `buildStoneFountain` and their
 * `CottageOptions`/`makeMat` helpers, ~370 lines of dead code reachable only from
 * a legacy equivalence test) were removed per the comprehensive visual audit
 * (docs/audits/09-comprehensive-asset-visual-audit.md, item R-06). All production
 * assets are built by the `src/scene/builders/*` and `src/scene/prototypes/*`
 * storybook factories; this module now only declares the rig interfaces those
 * factories return and the environment renderer consumes.
 */

export interface GazeboRig {
  group: THREE.Group;
  bellPivot: THREE.Group;
  bellMesh: THREE.Mesh;
  clapperMesh: THREE.Mesh;
  ivyGroup: THREE.Group;
  ribbonMesh: THREE.Mesh;
}

export interface FountainRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  spoutParticles: THREE.Group;
  clogDebrisGroup?: THREE.Group;
  submergedCoinsGroup?: THREE.Group;
  cascadeGroup?: THREE.Group;
  splashRings?: THREE.Mesh[];
  waterMat?: THREE.MeshStandardMaterial;
  streamMat?: THREE.MeshStandardMaterial;
}

export interface KoiFishRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phaseOffset: number;
}

export interface MirrorPondRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshStandardMaterial;
  koiFishes: KoiFishRig[];
  lilyPadGroups: THREE.Group[];
  lilyBlooms: THREE.Mesh[];
  reedStalks: THREE.Group[];
  dragonflies: THREE.Group[];
  sailboat: THREE.Group;
}

/**
 * Character-quality program (Workstream C): an eye + catchlight pair with the
 * build-time base positions preserved, so `animateCharacterRig` can drive a
 * damped micro-gaze (saccades, away-glances, downcast looks) by offsetting the
 * whole pair without disturbing the ±0.120 eye-spread identity contract.
 */
export interface EyeGazeBinding {
  eye: THREE.Mesh;
  catchlight?: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  catchlightBaseX?: number;
  catchlightBaseY?: number;
  catchlightBaseZ?: number;
}

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoPivot?: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  /**
   * BUILD 04 (Doc 04 §8.2.2): clamped elbow pivots under the sleeve — the
   * mitten and hand anchor ride them; rotation.x is driven per animation state
   * by `animateCharacterRig` (negative = forearm closes forward).
   */
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  headGroup: THREE.Group;
  leftEyelid?: THREE.Mesh;
  rightEyelid?: THREE.Mesh;
  leftBrow?: THREE.Mesh;
  rightBrow?: THREE.Mesh;
  carrySocket?: THREE.Group;
  ringMesh: THREE.Mesh;
  questPip: THREE.Mesh;
  /** Player-only: knit-scarf tail pivot at the collar front — gets speed/wind sway. */
  scarfPivot?: THREE.Group;
  /** Player-only: the traveller satchel group (strap + hip pouch) for adorning/detail passes. */
  satchelGroup?: THREE.Group;
  /** Universal (Pass 20): emotion-driven smile arc under the nose — every character reads mood. */
  mouthSmile?: THREE.Mesh;
  /** Universal (Pass 20): small "o" ring shown for the surprised emotion. */
  mouthO?: THREE.Mesh;
  /**
   * Build 01 (Doc 04 §4): hand-anchored attach point on the right mitten — props
   * with a visible grip narrative parent here so carried items ride the hand.
   */
  handAnchor?: THREE.Group;
  /**
   * Build 01 (Doc 04 §4.4): carry pose variant — 'cradle' (two-arm tray, the
   * historical pose) or 'side' (one bent arm; book/sketchbook carriers). BUILD 02
   * adds 'two-hand' (both hands forward, heavy pail) as a runtime override via
   * `CharacterAnimationOptions.carryPose`; the rig field stays the build-time default.
   */
  carryPose?: 'cradle' | 'side' | 'two-hand';
  /**
   * Build 01 (Doc 04 §3): baked posture lean (radians, torso pitch). Applied by
   * animateCharacterRig every frame before damping — archetype massing's "welcoming
   * lean forward" without fighting the animation driver.
   */
  postureLeanX?: number;
  /** NPC hanging-cloth accessory pivot (shawl/scarf tail) — sways with stride & rest breath. */
  swayTail?: THREE.Group;
  /** Base height scale of bodyGroup — enables squash-&-stretch without losing proportions. */
  heightScale?: number;
  /**
   * Winter knit system: per-rig CLONED knitwear materials (coat + scarf/shawl +
   * winter collar) so the season tint can shift colors without mutating the shared
   * palette cache. Base colors live in `knitBaseColors` (same order).
   */
  knitMaterials?: THREE.MeshStandardMaterial[];
  /** Authoring colors for `knitMaterials`, restored outside winter. */
  knitBaseColors?: string[];
  /** Hand-knit neck warmer shown only during winter (tinted from the coat color). */
  winterKnitCollar?: THREE.Group;
  /**
   * WP-B seasonal wardrobe: three pre-built hidden accent groups (spring
   * boutonniere, summer neck ribbon, autumn side-drape) parented to the torso
   * pivot beside the winter collar. Exactly-one-visible by the seasonal
   * applier — winter shows the collar only. Geometry is shared module-level;
   * materials are per-rig clones (see characters.ts wardrobe section).
   */
  seasonalAccents?: { spring: THREE.Group; summer: THREE.Group; autumn: THREE.Group };
  // ---------------------------------------------------------------------
  // Character-quality program (Build CQ) — expression & seated-grounding kit.
  // All fields are optional with neutral defaults, so every existing rig and
  // test contract stays green; the shared animation driver consumes them when
  // present and ignores them otherwise.
  // ---------------------------------------------------------------------
  /** Left/right eye + catchlight bindings for the damped micro-gaze system. */
  eyeBindings?: [EyeGazeBinding, EyeGazeBinding];
  /** Current damped gaze offset (lives on the rig; written only by animateCharacterRig). */
  eyeGazeState?: { x: number; y: number };
  /** Cheek blush meshes — warmth answers the current emotion instead of sitting constant. */
  blushMeshes?: THREE.Mesh[];
  /** Current damped blush warmth multiplier (1 = authored baseline). */
  blushWarmState?: number;
  /** Boot meshes (named 'boot', direct children of the hip pivots) for the seated ankle-fake. */
  leftBoot?: THREE.Mesh;
  rightBoot?: THREE.Mesh;
  /**
   * Ankle pivot point (legPivot-local) the seated boot pitch rotates around.
   * The animation compensates mesh position so the boot pivots at the ankle
   * rather than swinging around the hip origin — no new scene-graph DOF.
   */
  bootAnkle?: { y: number; z: number };
}
