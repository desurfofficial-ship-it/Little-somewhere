/**
 * Ground elevation patches — the authored walk-height regions above the
 * cobble baseline (audit Phase 3: `ground.ts` consolidation).
 *
 * Before consolidation the three elevation regions lived as hard-coded
 * `if` regions inside `worldMap.getGroundHeightAt` (audit finding 13:
 * ground-height duplication — the same bounds also exist in scene builder
 * geometry). They now live in one ordered table: first matching patch wins,
 * otherwise the caller's baseline (the cobble network via
 * `groundSurfaces.getCobbleSurfaceHeight` — the proven single-table
 * two-consumer pattern stays the fallback authority).
 *
 * Pure data + pure math: zero DOM, zero Three.js (src/game layer law).
 * Boundary comparisons are kept operator-for-operator from the historic
 * implementation (inclusive vs exclusive edges matter where patches meet).
 */

import type { Vec2 } from '../types';

export interface GroundPatch {
  id: string;
  /**
   * Patch membership exactly as authored (first matching patch wins, so the
   * inclusive/exclusive edge decisions are part of the contract).
   */
  contains(x: number, z: number): boolean;
  /** Authored surface height inside the patch (closed-form, deterministic). */
  heightAt(x: number, z: number): number;
}

export const GROUND_PATCHES: readonly GroundPatch[] = [
  {
    // Mirror Pond Cedar Footbridge (Slice W1): the deck is a real arch —
    // center x -2.9, visual deck x -4.30..-1.70, z 12.25..15.75, peak 0.85 over
    // the widened culvert/brook channel. The logical height region matches the
    // walkable deck span (rail inflation west, pond box east).
    id: 'mirror_pond_footbridge_deck',
    contains: (x, z) => x >= -4.35 && x <= -2.0 && z >= 12.25 && z <= 15.75,
    heightAt: (x, z) => {
      const t = (z - 14.0) / 3.5; // -0.5..+0.5
      const normalized = Math.max(-0.5, Math.min(0.5, t));
      const arch = 0.24 + (1 - 4 * normalized * normalized) * 0.71;
      // Feather gently onto the stone abutments at the very tips
      const edgeFeather = Math.max(0, Math.min(1, (1.75 - Math.abs(z - 14.0)) / 0.4));
      void x;
      return arch * edgeFeather;
    },
  },
  {
    // Foxglove Rise lookout (SE, Build 10): the cedar deck at 0.62. Every edge
    // except the ramp approach is guarded by `rise_mound_*` obstacle boxes, so
    // the terrace discontinuities are unreachable (same walk-elevation
    // contract as the bridge).
    id: 'foxglove_rise_deck',
    contains: (x, z) => x >= 20.4 && x <= 22.5 && z >= 18.0 && z <= 20.2,
    heightAt: () => 0.62,
  },
  {
    // Ramp (20.44..22.36 × 16.7..18.0, widened in WP-1 to match the stair
    // visual) climbing to the deck. Upper edge excludes z = 18.0 exactly —
    // the deck patch owns that line at the same height (0.62), so the seam
    // is continuous for walkers.
    id: 'foxglove_rise_ramp',
    contains: (x, z) => x >= 20.44 && x <= 22.36 && z >= 16.7 && z < 18.0,
    heightAt: (_x, z) => 0.62 * ((z - 16.7) / 1.3),
  },
];

/**
 * Elevation of the first authored patch containing (x, z), or the caller's
 * baseline height when no patch matches (the historic `getGroundHeightAt`
 * contract, table-generalized).
 */
export function patchGroundHeightAt(
  x: number,
  z: number,
  baseline: (x: number, z: number) => number,
): number {
  for (const patch of GROUND_PATCHES) {
    if (patch.contains(x, z)) {
      return patch.heightAt(x, z);
    }
  }
  return baseline(x, z);
}

/** 2D distance helper shared with the continuity tests. */
export function groundDistance2D(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
