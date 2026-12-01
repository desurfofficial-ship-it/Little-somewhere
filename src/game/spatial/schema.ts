/**
 * Spatial schema — the single obstacle/zone vocabulary for collision truth.
 *
 * JoltPhysics.js Integration & Collision Architecture Audit (2026-11-30),
 * Phases 0–4: consolidate the duplicated walkability/resolver logic that the
 * exterior map and the five interiors each hand-copy, behind one pure
 * TypeScript kernel set. This module owns the DATA SHAPE only — zero logic,
 * zero imports beyond the game `Vec2`, zero DOM, zero Three.js
 * (src/game layer law — Node-testable).
 *
 * The obstacle types here are structurally identical to the pre-existing
 * `worldMap.BoxObstacle` / `worldMap.CircleObstacle` and the five room-local
 * `*InteriorBoxObstacle` interfaces; every one of those tables is assignable
 * to these forms, so consumers delegate without data migration.
 */

import type { Vec2 } from '../types';

/** Axis-aligned box obstacle in world XZ (exterior boxes and interior furniture). */
export interface SpatialBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Disc obstacle in world XZ (trees, fountain, pond shore posts). */
export interface SpatialCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

/** Rectangular room/world bounds in world XZ. */
export interface SpatialBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * One collision zone: the closed set of geometry a point test needs.
 *
 * A `RoomDefinition` in the audit's wording — bounds, obstacle tables and the
 * interior hub-routing waypoints, assembled once at the owning content module
 * and consumed by the `query.ts` kernels. `boxes` and `circles` keep their
 * authored array order: iteration order is part of the deterministic contract
 * (same inputs → same walkability verdicts and resolver slides).
 */
export interface SpatialZone {
  id: string;
  bounds: SpatialBounds;
  boxes: readonly SpatialBox[];
  circles?: readonly SpatialCircle[];
  /**
   * Interior hub-routing waypoints (cottage/bakery/nook/copperwheel/greenhouse
   * `compute*Waypoints`). Exterior and any zone without hub routing omit it.
   */
  hubs?: readonly Vec2[];
}

/**
 * Named collision radii — the three de-facto profiles the audit pinned
 * (finding 3), previously duplicated as bare numeric literals at every call
 * site. Declaring them here does NOT introduce profile gating (deferred);
 * it only names what already exists.
 */

/** Player collision radius outdoors (`worldMap.isPointWalkable` default, canvas tap path). */
export const PLAYER_RADIUS = 0.48;

/** NPC collision radius (`navigation.ts` defaults). */
export const NPC_RADIUS = 0.38;

/** Interior/seat-path collision radius (interior walkability defaults, `walkability.ts`). */
export const INTERIOR_RADIUS = 0.42;
