/**
 * Spatial query kernels — THE single walkability/movement facade.
 *
 * JoltPhysics.js Integration & Collision Architecture Audit (2026-11-30),
 * Phases 0–4. Before consolidation the same ~30-line point test + axis-slide
 * resolver existed six times (exterior `worldMap` + five hand-copied interior
 * variants — audit findings 1–2). These kernels are that logic, written once.
 *
 * Determinism contract (unchanged): every function is closed-form float
 * arithmetic over pure inputs — no DOM, no Three.js, no clock, no RNG — and
 * reproduces the historic implementations operator-for-operator, including
 * strict inequalities, array iteration order and the 0.2 u segment sampling
 * step. The golden differential probes (`spatialConsolidation.test.ts`) pin
 * kernel output byte-equal to the live consumer functions.
 *
 * The engine seam (audit §10.3): after consolidation the engine-facing
 * surface of the whole game is `walkablePoint` / `segmentClear` /
 * `resolveZoneMovement`. No PhysicsAdapter interface, no DI container, no
 * backend class — a future spatial adapter would implement these signatures.
 */

import type { Vec2 } from '../types';
import type { SpatialBox, SpatialZone } from './schema';

/**
 * Radius-inflated point test against one zone: inside bounds, not inside any
 * box (strict inequalities, authored array order), not inside any circle.
 * Identical arithmetic to the historic `isPointWalkable` and the five
 * interior `is*Walkable` functions. Supports an optional runtime-mutable
 * extra obstacle box (e.g. player-placed corner furniture).
 */
export function walkablePoint(
  zone: SpatialZone,
  x: number,
  z: number,
  actorRadius: number,
  extraBox?: SpatialBox | null,
): boolean {
  const b = zone.bounds;
  if (
    x < b.minX + actorRadius ||
    x > b.maxX - actorRadius ||
    z < b.minZ + actorRadius ||
    z > b.maxZ - actorRadius
  ) {
    return false;
  }

  for (const box of zone.boxes) {
    if (
      x > box.minX - actorRadius &&
      x < box.maxX + actorRadius &&
      z > box.minZ - actorRadius &&
      z < box.maxZ + actorRadius
    ) {
      return false;
    }
  }

  if (
    extraBox &&
    x > extraBox.minX - actorRadius &&
    x < extraBox.maxX + actorRadius &&
    z > extraBox.minZ - actorRadius &&
    z < extraBox.maxZ + actorRadius
  ) {
    return false;
  }

  const circles = zone.circles;
  if (circles) {
    for (const circle of circles) {
      const dx = x - circle.x;
      const dz = z - circle.z;
      const minDist = circle.radius + actorRadius;
      if (dx * dx + dz * dz < minDist * minDist) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Axis-separated sliding resolver over one zone — desired first, then X-only
 * slide, then Z-only slide, then hold. Identical to the historic
 * `resolveMovement` and the five interior `resolve*Movement` functions, so
 * movement along walls feels exactly as tuned.
 */
export function resolveZoneMovement(
  zone: SpatialZone,
  current: Vec2,
  desired: Vec2,
  actorRadius: number,
  extraBox?: SpatialBox | null,
): Vec2 {
  if (walkablePoint(zone, desired.x, desired.z, actorRadius, extraBox)) {
    return desired;
  }
  if (walkablePoint(zone, desired.x, current.z, actorRadius, extraBox)) {
    return { x: desired.x, z: current.z };
  }
  if (walkablePoint(zone, current.x, desired.z, actorRadius, extraBox)) {
    return { x: current.x, z: desired.z };
  }
  return current;
}

/**
 * Segment clearance by the interior routing contract: sample the open
 * interval at ≤ 0.2 u steps (minimum 4 samples), rejecting on the first
 * blocked sample. Identical to the five private `is*SegmentWalkable`
 * helpers (endpoints themselves are not sampled — callers pre-validate them).
 */
export function segmentClear(
  zone: SpatialZone,
  a: Vec2,
  b: Vec2,
  actorRadius: number,
  extraBox?: SpatialBox | null,
): boolean {
  const dist = Math.hypot(a.x - b.x, a.z - b.z);
  const steps = Math.max(4, Math.ceil(dist / 0.2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!walkablePoint(zone, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, actorRadius, extraBox)) {
      return false;
    }
  }
  return true;
}

function distance2D(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Interior hub-routed waypoint search: direct line when clear, else the
 * cheapest single-hub detour, else the cheapest pair-of-hubs detour, else
 * straight at the destination (the resolver slides as usual). Strict cost
 * comparisons keep first-authored-hub tie-breaking, matching every historic
 * `compute*Waypoints` implementation byte-for-byte.
 */
export function computeZoneWaypoints(
  zone: SpatialZone,
  from: Vec2,
  to: Vec2,
  actorRadius: number,
  extraBox?: SpatialBox | null,
): Vec2[] {
  const hubs = zone.hubs ?? [];
  if (segmentClear(zone, from, to, actorRadius, extraBox)) {
    return [to];
  }

  let bestSingle: Vec2[] | null = null;
  let bestSingleCost = Infinity;
  for (const hub of hubs) {
    if (!walkablePoint(zone, hub.x, hub.z, actorRadius, extraBox)) continue;
    if (
      segmentClear(zone, from, hub, actorRadius, extraBox) &&
      segmentClear(zone, hub, to, actorRadius, extraBox)
    ) {
      const cost = distance2D(from, hub) + distance2D(hub, to);
      if (cost < bestSingleCost) {
        bestSingleCost = cost;
        bestSingle = [hub, to];
      }
    }
  }
  if (bestSingle) return bestSingle;

  let bestPair: Vec2[] | null = null;
  let bestPairCost = Infinity;
  for (const h1 of hubs) {
    if (!walkablePoint(zone, h1.x, h1.z, actorRadius, extraBox)) continue;
    if (!segmentClear(zone, from, h1, actorRadius, extraBox)) continue;
    for (const h2 of hubs) {
      if (h1 === h2) continue;
      if (!walkablePoint(zone, h2.x, h2.z, actorRadius, extraBox)) continue;
      if (
        segmentClear(zone, h1, h2, actorRadius, extraBox) &&
        segmentClear(zone, h2, to, actorRadius, extraBox)
      ) {
        const cost = distance2D(from, h1) + distance2D(h1, h2) + distance2D(h2, to);
        if (cost < bestPairCost) {
          bestPairCost = cost;
          bestPair = [h1, h2, to];
        }
      }
    }
  }

  return bestPair ?? [to];
}
