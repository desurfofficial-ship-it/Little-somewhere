import test from 'node:test';
import assert from 'node:assert/strict';
import { BOX_OBSTACLES, PROP_INTERACTABLES, isPointWalkable } from './worldMap';
import { NAV_NODES, NAV_EDGES, computeWaypointPath } from './navigation';
import {
  WOODSHOP_PORCH_EXIT_POS,
  WOODSHOP_DOOR_SPAWN,
  isWoodshopInteriorWalkable,
} from './woodshop';
import { COPPERWHEEL_DOOR_SPAWN, isCopperwheelInteriorWalkable } from './copperwheel';
import { NOOK_DOOR_SPAWN, isNookInteriorWalkable } from './bookNook';
import { BAKERY_DOOR_SPAWN, isBakeryInteriorWalkable } from './bakery';
import { GREENHOUSE_DOOR_SPAWN, isGreenhouseInteriorWalkable } from './greenhouse';
import { COTTAGE_DOOR_SPAWN, isInteriorPointWalkable } from './cottage';

/**
 * WP-D — bounded world-integration regression battery (2026-12-05).
 *
 * Pins the audited post-campaign state of the built neighborhood so future
 * drift fails loudly. Findings evidence: the WP-D read-only probe (WORKLOG
 * Entry 114) found ZERO campaign-introduced defects — every audit dimension
 * was already carried by the per-package integration work — so this battery
 * pins the coherent state instead of "fixing" anything:
 *
 *   1. neighbor-gap matrix (reference audit §7.2 measured gaps, public lanes
 *      >= 2.0 m; the recorded bakery-nook 3.2 m deviation preserved);
 *   2. door approaches: exterior-walkable at the player radius AND A*-
 *      reachable from the plaza spawn (path + approach continuity);
 *   3. nav graph: single connected component, zero orphans;
 *   4. interior door spawns walkable at INTERIOR_RADIUS (all six rooms);
 *   5. the woodshop porch exit (the one exit point WP-C authored) walkable.
 */

const BUILDING_PLOT_IDS = [
  'player_cottage',
  'bakery',
  'book_nook',
  'workshop_arthur',
  'greenhouse',
  'workshop_barnaby',
] as const;

const PLOT_LABELS: Record<(typeof BUILDING_PLOT_IDS)[number], string> = {
  player_cottage: 'willow_cottage',
  bakery: 'bakery',
  book_nook: 'book_nook',
  workshop_arthur: 'copperwheel',
  greenhouse: 'greenhouse',
  workshop_barnaby: 'woodshop',
};

function rectGap(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
): number {
  const dx = Math.max(a.minX - b.maxX, b.minX - a.maxX, 0);
  const dz = Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ, 0);
  if (dx > 0 && dz > 0) return Math.hypot(dx, dz);
  return Math.max(dx, dz);
}

test('WP-D gaps: every pair of building plots keeps at least a 2.0 m public lane', () => {
  const plots = BUILDING_PLOT_IDS.map((id) => ({
    label: PLOT_LABELS[id],
    rect: BOX_OBSTACLES.find((b) => b.id === id)!,
  }));
  assert.equal(plots.length, 6, 'all six campaign plots present');
  for (let i = 0; i < plots.length; i++) {
    for (let j = i + 1; j < plots.length; j++) {
      const gap = rectGap(plots[i].rect, plots[j].rect);
      assert.ok(
        gap >= 2.0,
        `${plots[i].label}|${plots[j].label} gap ${gap.toFixed(2)} m below the 2.0 m public-lane floor`,
      );
    }
  }
});

test('WP-D gaps: the audited neighbor gaps still read their campaign values', () => {
  const rectOf = (id: (typeof BUILDING_PLOT_IDS)[number]) =>
    BOX_OBSTACLES.find((b) => b.id === id)!;
  const gapOf = (a: (typeof BUILDING_PLOT_IDS)[number], b: (typeof BUILDING_PLOT_IDS)[number]) =>
    Math.round(rectGap(rectOf(a), rectOf(b)) * 100) / 100;
  // The WP-B1 recorded deviation: the bakery-nook gap stays 3.2 m (the audit's
  // 2.4 m sketch would put Clara's home inside inflated collision).
  assert.equal(gapOf('bakery', 'book_nook'), 3.2, 'bakery-nook gap pinned at the recorded 3.2 m');
  // WP-B2: nook-cottage 4.6 -> 4.4 (>= 2.0 m lane).
  assert.equal(gapOf('book_nook', 'player_cottage'), 4.4, 'nook-cottage gap pinned at 4.4 m');
  // WP-B4: the greenhouse grows north +0.64, so greenhouse-woodshop reads
  // 4.6 - 0.64 ~= 4.0 and copperwheel-greenhouse reads 6.4 - 0.64 ~= 6.0.
  assert.equal(gapOf('greenhouse', 'workshop_barnaby'), 4.0, 'greenhouse-woodshop gap pinned at 4.0 m');
  assert.equal(gapOf('workshop_arthur', 'greenhouse'), 6.0, 'copperwheel-greenhouse gap pinned at 6.0 m');
});

test('WP-D doors: every exterior door approach is walkable and A*-reachable from the plaza', () => {
  const doorRows = PROP_INTERACTABLES.filter((p) => p.id.endsWith('_door'));
  assert.equal(doorRows.length, 6, 'six functional building doors');
  const plaza = { x: 2.0, z: 4.6 }; // fountain plaza hero spawn
  for (const row of doorRows) {
    assert.ok(
      isPointWalkable(row.x, row.z, 0.48),
      `${row.id} approach (${row.x}, ${row.z}) must be exterior-walkable at the player radius`,
    );
    const path = computeWaypointPath(plaza, { x: row.x, z: row.z }, 0.48);
    assert.ok(path, `${row.id} approach must be A*-reachable from the plaza spawn`);
  }
});

test('WP-D nav: the exterior graph is a single connected component with no orphans', () => {
  const adj = new Map<string, string[]>();
  for (const n of NAV_NODES) adj.set(n.id, []);
  for (const [a, b] of NAV_EDGES) {
    adj.get(a)?.push(b);
    adj.get(b)?.push(a);
  }
  const start = NAV_NODES[0].id;
  const seen = new Set<string>([start]);
  const stack = [start];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const nb of adj.get(cur) ?? []) {
      if (!seen.has(nb)) {
        seen.add(nb);
        stack.push(nb);
      }
    }
  }
  assert.equal(seen.size, NAV_NODES.length, 'every nav node reachable from the first');
  for (const n of NAV_NODES) {
    assert.ok((adj.get(n.id) ?? []).length > 0, `nav node ${n.id} has at least one edge`);
  }
});

test('WP-D interiors: every room door spawn is walkable at the interior radius', () => {
  const spawns: Array<[string, { x: number; z: number }, (x: number, z: number, r?: number) => boolean]> = [
    ['willow_cottage', COTTAGE_DOOR_SPAWN, isInteriorPointWalkable],
    ['bakery', BAKERY_DOOR_SPAWN, isBakeryInteriorWalkable],
    ['book_nook', NOOK_DOOR_SPAWN, isNookInteriorWalkable],
    ['copperwheel_cottage', COPPERWHEEL_DOOR_SPAWN, isCopperwheelInteriorWalkable],
    ['greenhouse', GREENHOUSE_DOOR_SPAWN, isGreenhouseInteriorWalkable],
    ['woodshop', WOODSHOP_DOOR_SPAWN, isWoodshopInteriorWalkable],
  ];
  for (const [building, spawn, walkableFn] of spawns) {
    assert.ok(
      walkableFn(spawn.x, spawn.z, 0.42),
      `${building} door spawn (${spawn.x}, ${spawn.z}) must be walkable at 0.42`,
    );
  }
});

test('WP-D woodshop: the authored porch exit stands walkable outside the plot', () => {
  assert.ok(isPointWalkable(WOODSHOP_PORCH_EXIT_POS.x, WOODSHOP_PORCH_EXIT_POS.z, 0.48));
  assert.ok(WOODSHOP_PORCH_EXIT_POS.x < 9.0, 'exit sits west of the workshop_barnaby plot edge');
});
