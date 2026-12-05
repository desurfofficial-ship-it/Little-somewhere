/**
 * Room-aware camera framing — pure math, no React, no DOM, no Three.js objects.
 *
 * Single source of truth for:
 * - Per-location camera profiles (exterior + 5 interiors).
 * - Yaw-derived screen→world movement basis (replaces hardcoded 0.7071 iso
 *   constants, so camera rotation cannot silently break WASD/joystick control).
 * - Cutaway-side mapping (which interior wall sides face the camera).
 * - Fit-distance math for bounds-derived interior framing.
 *
 * Parity contract: at the authored azimuth (yaw = π/4) and zero pitch, every
 * formula below reproduces the legacy inline camera behavior exactly
 * (offset (19.5, 18.2, 19.5) · zoom, focus compression ×0.42, lookY 0.85/1.0).
 * Locked by roomFraming.test.ts.
 */

import * as THREE from 'three';
import type { PlayerLocation } from '../game/types';
import { BAKERY_BOUNDS } from '../game/bakery';
import { COTTAGE_BOUNDS } from '../game/cottage';
import { NOOK_BOUNDS } from '../game/bookNook';
import { COPPERWHEEL_BOUNDS } from '../game/copperwheel';
import { GREENHOUSE_BOUNDS } from '../game/greenhouse';
import { WOODSHOP_BOUNDS } from '../game/woodshop';

/** Interior member of PlayerLocation (WP-A dimensional contract helper type). */
type InteriorLocationId = Exclude<PlayerLocation, 'exterior'>;

/** World-unit zoom limits for the raw zoom target (wheel / HUD / pinch / QA). */
export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 1.75;

/** Authored camera azimuth: offset (19.5, 18.2, 19.5) ⇒ 45° in the XZ plane. */
export const AUTHORED_YAW = Math.PI / 4;

export type ShellSide = 'N' | 'E' | 'S' | 'W';

/**
 * Camera profile per location. The controller consumes this instead of
 * per-branch magic numbers. Fields mirror the legacy exterior/interior branch
 * semantics; interiors are enriched with bounds-derived fit distance.
 */
export interface RoomCameraProfile {
  /** focus = roomCenter + (player − roomCenter) × focusWeight. */
  focusWeight: number;
  /** Base look-target height (legacy: 1.0 exterior, 0.85 interior). */
  lookY: number;
  /** How much of the player's ground elevation feeds the look target (0.6 exterior, 0 interior). */
  groundFollow: number;
  /** Dialogue adds a vertical drop to the look target (legacy exterior only). */
  dialogueDrop: boolean;
  /** Dialogue focuses the midpoint between player and NPC (legacy exterior only). */
  dialogueMidpoint: boolean;
  /** Dialogue multiplies the zoom target by 0.9 (legacy exterior only). */
  dialogueZoom: boolean;
  /** Exterior corner-lift heuristic (supplements raycast occlusion in SW quadrant). */
  cornerLift: boolean;
  /** zoomEff = clamp(zoomRaw × zoomScale, zoomMin, zoomMax). */
  zoomScale: number;
  zoomMin: number;
  zoomMax: number;
  /** Room-local bounds the framing must keep inside the frustum (interiors only). */
  bounds?: RoomBounds;
  /** Authored wall height (greenhouse uses the glass ridge). */
  wallHeight?: number;
  /** Precomputed distance at zoom = 1 that fits bounds + player margin (interiors only). */
  baseDistance?: number;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const EXTERIOR_PROFILE: RoomCameraProfile = {
  focusWeight: 1.0,
  lookY: 1.0,
  groundFollow: 0.6,
  dialogueDrop: true,
  dialogueMidpoint: true,
  dialogueZoom: true,
  cornerLift: true,
  zoomScale: 1.0,
  zoomMin: ZOOM_MIN,
  zoomMax: ZOOM_MAX,
};

/**
 * Interior profiles: bounds-derived framing per room. The fit distance adapts
 * to each room's actual footprint + wall height — small rooms frame closer,
 * tall/wide rooms farther — while the zoom semantics stay legacy-shaped
 * (scale 0.68, clamp [0.56, 0.92]) so the user's zoom wheel keeps its feel.
 * Focus weight 0.55 / lookY 0.95 are the player-weighted composition values.
 */
const NOMINAL_ASPECT = 1.6;
const CAMERA_FOV_DEG = 28;

function interiorProfile(bounds: RoomBounds, wallHeight: number): RoomCameraProfile {
  return {
    focusWeight: 0.55,
    lookY: 0.95,
    groundFollow: 0,
    dialogueDrop: false,
    dialogueMidpoint: false,
    dialogueZoom: false,
    cornerLift: false,
    zoomScale: 0.68,
    zoomMin: 0.56,
    zoomMax: 0.92,
    bounds,
    wallHeight,
    baseDistance: fitDistance(bounds, CAMERA_FOV_DEG, NOMINAL_ASPECT, wallHeight),
  };
}

/**
 * WP-A dimensional contract (R1): interior ceiling height per interior
 * location, in metres. The greenhouse's 4.4 value is its glass-volume framing
 * profile (rule-as-written R1 exception). WP-B1 bound the bakery to its 2.75
 * exterior eave; the remaining rooms keep the legacy flat 2.85 slab until
 * their WP-B packages bind the ceiling to their eave height. Consumed by the
 * profiles below and by
 * `src/scene/dimensionalContract.ts` — never inline duplicate literals.
 * The `satisfies` clause forces every future interior location (WP-C adds
 * woodshop_interior) to declare its ceiling explicitly.
 */
export const INTERIOR_CEILING_HEIGHTS = {
  // WP-B5: the cottage ceiling binds to its 2.52 m eave (R1 exception removed;
  //  cottageInterior.ts wall height consumes the same binding).
  cottage_interior: 2.52,
  // WP-B1: the bakery ceiling binds to its 2.75 m exterior eave (R1 exception
  // removed; bakeryInterior.ts wall height consumes the same binding).
  bakery_interior: 2.75,
  // WP-B2: the book nook ceiling binds to its 2.58 m exterior eave (R1 exception
  // removed; bookNookInterior.ts wall height consumes the same binding).
  nook_interior: 2.58,
  // WP-B3: the copperwheel ceiling binds to its 2.62 m exterior eave (R1
  // exception removed; copperwheelInterior.ts wall height consumes the binding).
  copperwheel_interior: 2.62,
  // WP-C: the woodshop ceiling binds to its 2.48 m exterior core wall height
  // (STORYBOOK_BUILDING_CORES.woodshop.wallHeight — R1 rule-as-written; the
  // cottage-core gable box has no raised eave, and woodshopInterior.ts wall
  // height consumes the same binding).
  woodshop_interior: 2.48,
  greenhouse_interior: 4.4,
} as const satisfies Record<InteriorLocationId, number>;

const COTTAGE_PROFILE = interiorProfile(COTTAGE_BOUNDS, INTERIOR_CEILING_HEIGHTS.cottage_interior);
const BAKERY_PROFILE = interiorProfile(BAKERY_BOUNDS, INTERIOR_CEILING_HEIGHTS.bakery_interior);
const NOOK_PROFILE = interiorProfile(NOOK_BOUNDS, INTERIOR_CEILING_HEIGHTS.nook_interior);
const COPPERWHEEL_PROFILE = interiorProfile(COPPERWHEEL_BOUNDS, INTERIOR_CEILING_HEIGHTS.copperwheel_interior);
const WOODSHOP_PROFILE = interiorProfile(WOODSHOP_BOUNDS, INTERIOR_CEILING_HEIGHTS.woodshop_interior);
const GREENHOUSE_PROFILE = interiorProfile(GREENHOUSE_BOUNDS, INTERIOR_CEILING_HEIGHTS.greenhouse_interior);

const INTERIOR_LOCATIONS: ReadonlySet<PlayerLocation> = new Set<PlayerLocation>([
  'cottage_interior',
  'bakery_interior',
  'nook_interior',
  'copperwheel_interior',
  'woodshop_interior',
  'greenhouse_interior',
]);

export function isInteriorLocation(location: PlayerLocation): boolean {
  return INTERIOR_LOCATIONS.has(location);
}

export function profileForLocation(location: PlayerLocation): RoomCameraProfile {
  switch (location) {
    case 'cottage_interior':
      return COTTAGE_PROFILE;
    case 'bakery_interior':
      return BAKERY_PROFILE;
    case 'nook_interior':
      return NOOK_PROFILE;
    case 'copperwheel_interior':
      return COPPERWHEEL_PROFILE;
    case 'woodshop_interior':
      return WOODSHOP_PROFILE;
    case 'greenhouse_interior':
      return GREENHOUSE_PROFILE;
    default:
      return EXTERIOR_PROFILE;
  }
}

/**
 * Effective zoom for a profile: legacy exterior used zoomRaw directly
 * (canvas-clamped), legacy interior clamped AFTER scaling by 0.68.
 */
export function effectiveZoom(profile: RoomCameraProfile, zoomRaw: number): number {
  const scaled = zoomRaw * profile.zoomScale;
  return Math.min(profile.zoomMax, Math.max(profile.zoomMin, scaled));
}

/**
 * Yaw-derived screen→world movement basis.
 *
 * yaw is the camera azimuth: the camera sits at focus + (sin yaw, ·, cos yaw)·d.
 * Screen-down (joyY/keyVert +1) walks toward the camera; screen-right
 * (keyHoriz +1) walks to the screen's right. At the authored yaw π/4 this is
 * bit-identical to the legacy constants:
 *   moveX = h·0.7071 + v·0.7071, moveZ = −h·0.7071 + v·0.7071
 * (values are deliberately NOT normalized — parity with legacy input).
 */
export function screenToWorldMove(
  screenHoriz: number,
  screenVert: number,
  yaw: number,
  out: { x: number; z: number },
): void {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  out.x = screenHoriz * cos + screenVert * sin;
  out.z = -screenHoriz * sin + screenVert * cos;
}

/**
 * Which interior shell sides sit between the camera and the room ("near" —
 * rendered as low cutaway curbs) versus behind the room ("far" — full walls).
 *
 * Convention: N = minZ wall, S = maxZ, E = maxX, W = minX. The camera sits in
 * the XZ direction (sin yaw, cos yaw) from the room center. At the authored
 * yaw π/4 the camera is in the +X/+Z quadrant ⇒ near = [E, S], far = [N, W] —
 * exactly the baked look of every existing interior (tall N/W, low E/S).
 */
// Module-level scratch for cutawaySidesForYaw — avoids ~9 allocations/frame
// in interiors (Camera Professionalization: zero-alloc hot path).
const _cutawayNear: ShellSide[] = [];
const _cutawayFar: ShellSide[] = [];

export function cutawaySidesForYaw(yaw: number): { near: ShellSide[]; far: ShellSide[] } {
  // A side is "near" when its outward normal has a positive component along
  // the camera direction (sin yaw, cos yaw): E:(1,0)→sin, W:(−1,0)→−sin,
  // S:(0,1)→cos, N:(0,−1)→−cos. Fixed N/E/S/W order keeps results deterministic.
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  _cutawayNear.length = 0;
  _cutawayFar.length = 0;
  // Inline the 4 dot-product checks (avoids tuple-array + destructuring allocs).
  if (-cos > 1e-6) _cutawayNear.push('N'); else _cutawayFar.push('N');
  if (sin > 1e-6) _cutawayNear.push('E'); else _cutawayFar.push('E');
  if (cos > 1e-6) _cutawayNear.push('S'); else _cutawayFar.push('S');
  if (-sin > 1e-6) _cutawayNear.push('W'); else _cutawayFar.push('W');
  return { near: _cutawayNear, far: _cutawayFar };
}

/**
 * Fit distance: how far along the authored viewing direction the camera must
 * sit (at zoom = 1) so that the room bounding sphere + a player margin stay
 * inside the frustum. Pure math used by the interior profiles.
 */
export function fitDistance(
  bounds: RoomBounds,
  fovYDeg: number,
  aspect: number,
  wallHeight: number,
  margin = 1.1,
): number {
  const hx = (bounds.maxX - bounds.minX) / 2 + margin;
  const hz = (bounds.maxZ - bounds.minZ) / 2 + margin;
  // Bounding-sphere radius of the room volume (walls included).
  const radius = Math.sqrt(hx * hx + hz * hz + ((wallHeight + margin) / 2) ** 2);
  const fovY = (fovYDeg * Math.PI) / 180;
  const fovX = 2 * Math.atan(Math.tan(fovY / 2) * aspect);
  const halfFov = Math.min(fovY, fovX) / 2;
  // Distance along the view axis so the bounding sphere fits inside the frustum.
  return radius / Math.sin(halfFov);
}

// ---------------------------------------------------------------------------
// Dynamic interior cutaway: interiors bake tall walls on two sides and
// low curbs on the other two, authored for the 45° azimuth. Camera rotation
// needs the NEAR full-height walls to step aside so they never block the room.
// Builders tag their wall meshes (userData.shellSide / shellFull); the canvas
// applies the cutaway per frame from the current camera yaw.
// ---------------------------------------------------------------------------

export interface ShellSideMesh {
  mesh: THREE.Mesh;
  side: ShellSide;
  full: boolean;
}

/** Find the nearest shellSide tag on the object or its ancestors (Groups may
 *  carry the tag for their whole subtree — wall-mounted props hide with their
 *  wall). */
function inheritedShell(obj: THREE.Object3D): { side?: ShellSide; full: boolean } {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const s = cur.userData.shellSide as ShellSide | undefined;
    if (s === 'N' || s === 'E' || s === 'S' || s === 'W') {
      return { side: s, full: cur.userData.shellFull === true };
    }
    cur = cur.parent;
  }
  return { full: false };
}

export function collectShellSides(root: THREE.Object3D): ShellSideMesh[] {
  const out: ShellSideMesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { side, full } = inheritedShell(mesh);
    if (side !== 'N' && side !== 'E' && side !== 'S' && side !== 'W') return;
    out.push({ mesh, side, full: Boolean(full) });
  });
  return out;
}

/**
 * Hide near-camera full walls (curbs and far walls stay). No-op on unchanged
 * visibilities, so it is safe to call every frame. At the authored yaw the
 * near sides are the baked curb sides, so full walls are never hidden and the
 * default look is bit-identical to the pre-cutaway dioramas.
 */
export function applyShellCutaway(shells: ShellSideMesh[], yaw: number): void {
  const { near } = cutawaySidesForYaw(yaw);
  for (const { mesh, side, full } of shells) {
    const hidden = full && near.includes(side);
    if (mesh.visible === hidden) {
      mesh.visible = !hidden;
    }
  }
}
