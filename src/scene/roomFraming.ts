import * as THREE from 'three';
import type { PlayerLocation } from '../game/types';
import { COTTAGE_BOUNDS } from '../game/cottage';
import { BAKERY_BOUNDS } from '../game/bakery';
import { NOOK_BOUNDS } from '../game/bookNook';
import { COPPERWHEEL_BOUNDS } from '../game/copperwheel';
import { GREENHOUSE_BOUNDS } from '../game/greenhouse';
import { STORYBOOK_BUILDING_CORES } from './builders/buildings';
import { WILLOW_COTTAGE_CORE } from './prototypes/willowLaneDiorama';

export const AUTHORED_YAW = Math.PI / 4;
export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 1.75;

export type ShellSide = 'N' | 'S' | 'E' | 'W';

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomCameraProfile {
  focusWeight: number;
  lookY: number;
  groundFollow: number;
  zoomScale: number;
  zoomMin: number;
  zoomMax: number;
  dialogueZoom: boolean;
  dialogueMidpoint: boolean;
  dialogueDrop: boolean;
  cornerLift: boolean;
  bounds?: RoomBounds;
  wallHeight?: number;
  baseDistance?: number;
}

export interface TaggedShellMesh {
  mesh: THREE.Object3D;
  side: ShellSide;
  full: boolean;
}

export type InteriorLocationId = Exclude<PlayerLocation, 'exterior'>;

export const INTERIOR_CEILING_HEIGHTS = {
  cottage_interior: WILLOW_COTTAGE_CORE.wallH,
  bakery_interior: STORYBOOK_BUILDING_CORES.bakery.wallHeight,
  nook_interior: STORYBOOK_BUILDING_CORES.bookNook.wallHeight,
  copperwheel_interior: STORYBOOK_BUILDING_CORES.copperwheel.wallHeight,
  greenhouse_interior: 4.4,
} as const satisfies Record<InteriorLocationId, number>;

export const EXTERIOR_PROFILE: RoomCameraProfile = {
  focusWeight: 1.0,
  lookY: 1.0,
  groundFollow: 1.0,
  zoomScale: 1.0,
  zoomMin: ZOOM_MIN,
  zoomMax: ZOOM_MAX,
  dialogueZoom: true,
  dialogueMidpoint: true,
  dialogueDrop: true,
  cornerLift: true,
};

const REFERENCE_FOV_DEG = 28;
const REFERENCE_ASPECT = 1.6;

export function fitDistance(
  bounds: RoomBounds,
  fovDeg: number,
  aspect: number,
  wallHeight = 2.6,
): number {
  const halfW = (bounds.maxX - bounds.minX) * 0.5;
  const halfD = (bounds.maxZ - bounds.minZ) * 0.5;
  const halfH = wallHeight * 0.5;
  const radius = Math.hypot(halfW, halfD, halfH);
  const halfV = (fovDeg * Math.PI) / 360;
  const halfHAngle = Math.atan(Math.tan(halfV) * Math.max(0.25, aspect));
  const limiting = Math.min(halfV, halfHAngle);
  return (radius * 1.32) / Math.tan(limiting);
}

function makeInteriorProfile(
  bounds: RoomBounds,
  wallHeight: number,
): RoomCameraProfile {
  return {
    focusWeight: 0.55,
    lookY: 0.95,
    groundFollow: 0.0,
    zoomScale: 0.68,
    zoomMin: 0.56,
    zoomMax: 0.92,
    dialogueZoom: false,
    dialogueMidpoint: false,
    dialogueDrop: false,
    cornerLift: false,
    bounds,
    wallHeight,
    baseDistance: fitDistance(bounds, REFERENCE_FOV_DEG, REFERENCE_ASPECT, wallHeight),
  };
}

const INTERIOR_PROFILES: Record<InteriorLocationId, RoomCameraProfile> = {
  cottage_interior: makeInteriorProfile(COTTAGE_BOUNDS, INTERIOR_CEILING_HEIGHTS.cottage_interior),
  bakery_interior: makeInteriorProfile(BAKERY_BOUNDS, INTERIOR_CEILING_HEIGHTS.bakery_interior),
  nook_interior: makeInteriorProfile(NOOK_BOUNDS, INTERIOR_CEILING_HEIGHTS.nook_interior),
  copperwheel_interior: makeInteriorProfile(
    COPPERWHEEL_BOUNDS,
    INTERIOR_CEILING_HEIGHTS.copperwheel_interior,
  ),
  greenhouse_interior: makeInteriorProfile(
    GREENHOUSE_BOUNDS,
    INTERIOR_CEILING_HEIGHTS.greenhouse_interior,
  ),
};

export function isInteriorLocation(location: PlayerLocation): location is InteriorLocationId {
  return location !== 'exterior';
}

export function profileForLocation(location: PlayerLocation): RoomCameraProfile {
  if (location === 'exterior') return EXTERIOR_PROFILE;
  return INTERIOR_PROFILES[location];
}

export function effectiveZoom(profile: RoomCameraProfile, rawZoom: number): number {
  const scaled = rawZoom * profile.zoomScale;
  return Math.min(profile.zoomMax, Math.max(profile.zoomMin, scaled));
}

export function screenToWorldMove(
  h: number,
  v: number,
  yaw: number,
  out: { x: number; z: number },
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  out.x = h * cos + v * sin;
  out.z = -h * sin + v * cos;
}

export function cutawaySidesForYaw(yaw: number): { near: ShellSide[]; far: ShellSide[] } {
  const cx = Math.sin(yaw);
  const cz = Math.cos(yaw);
  const near: ShellSide[] = [];
  const far: ShellSide[] = [];

  if (cx >= 0) near.push('E');
  else near.push('W');

  if (cz >= 0) near.push('S');
  else near.push('N');

  if (cz >= 0) far.push('N');
  else far.push('S');

  if (cx >= 0) far.push('W');
  else far.push('E');

  return { near, far };
}

function isShellSide(v: unknown): v is ShellSide {
  return v === 'N' || v === 'S' || v === 'E' || v === 'W';
}

export function collectShellSides(root: THREE.Object3D): TaggedShellMesh[] {
  const out: TaggedShellMesh[] = [];
  const walk = (
    obj: THREE.Object3D,
    inheritedSide?: ShellSide,
    inheritedFull?: boolean,
  ): void => {
    const ownSide = isShellSide(obj.userData?.shellSide) ? obj.userData.shellSide : inheritedSide;
    const ownFull =
      typeof obj.userData?.shellFull === 'boolean' ? obj.userData.shellFull : (inheritedFull ?? false);

    if (obj instanceof THREE.Mesh && ownSide) {
      out.push({ mesh: obj, side: ownSide, full: ownFull });
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i], ownSide, ownFull);
    }
  };
  walk(root);
  return out;
}

export function applyShellCutaway(shells: readonly TaggedShellMesh[], yaw: number): void {
  const { near } = cutawaySidesForYaw(yaw);
  for (let i = 0; i < shells.length; i++) {
    const entry = shells[i];
    if (!entry.full) {
      entry.mesh.visible = true;
    } else {
      entry.mesh.visible = !near.includes(entry.side);
    }
  }
}
