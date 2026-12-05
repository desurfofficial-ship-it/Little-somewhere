import { BOX_OBSTACLES, PROP_INTERACTABLES } from '../src/game/worldMap';
import { NAV_NODES, NAV_EDGES, computeWaypointPath } from '../src/game/navigation';
import { isPointWalkable } from '../src/game/worldMap';
import { RESIDENTS } from '../src/game/residents';
import { WOODSHOP_PORCH_EXIT_POS, isWoodshopInteriorWalkable, WOODSHOP_DOOR_SPAWN } from '../src/game/woodshop';
import { isCopperwheelInteriorWalkable, COPPERWHEEL_DOOR_SPAWN } from '../src/game/copperwheel';
import { isNookInteriorWalkable, NOOK_DOOR_SPAWN } from '../src/game/bookNook';
import { isBakeryInteriorWalkable, BAKERY_DOOR_SPAWN } from '../src/game/bakery';
import { isGreenhouseInteriorWalkable, GREENHOUSE_DOOR_SPAWN } from '../src/game/greenhouse';
import { isInteriorPointWalkable, COTTAGE_DOOR_SPAWN } from '../src/game/cottage';

/**
 * WP-D world-integration probe (read-only): computes the actual neighbor-gap
 * matrix between the six building plots, checks every door approach row and
 * porch exit for exterior walkability + A* reachability from the plaza spawn,
 * verifies the full nav graph is edge-connected, and walks every resident
 * schedule anchor. Evidence for the WP-D assessment — prints JSON.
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
  if (dx > 0 && dz > 0) return Math.hypot(dx, dz); // corner-to-corner
  return Math.max(dx, dz); // face-to-face
}

function edgesAdjacency(): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const n of NAV_NODES) adj.set(n.id, []);
  for (const [a, b] of NAV_EDGES) {
    adj.get(a)?.push(b);
    adj.get(b)?.push(a);
  }
  return adj;
}

function connectedComponent(adj: Map<string, string[]>): Set<string> {
  if (adj.size === 0) return new Set();
  const start = adj.keys().next().value as string;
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
  return seen;
}

const findings: Record<string, unknown> = {};
let blocking = 0;
let nonBlocking = 0;

// 1. Neighbor-gap matrix (campaign promises: bakery-nook 3.2 preserved; all
//    public lanes >= 2.0 per the reference audit §7.2 gap table).
const plots = BUILDING_PLOT_IDS.map((id) => ({
  id,
  label: PLOT_LABELS[id],
  rect: BOX_OBSTACLES.find((b) => b.id === id)!,
}));
const gaps: Array<Record<string, unknown>> = [];
for (let i = 0; i < plots.length; i++) {
  for (let j = i + 1; j < plots.length; j++) {
    const gap = rectGap(plots[i].rect, plots[j].rect);
    gaps.push({ pair: `${plots[i].label}|${plots[j].label}`, gapM: Math.round(gap * 100) / 100 });
    if (gap < 2.0) {
      blocking++;
      gaps[gaps.length - 1].finding = 'BLOCKING: below the 2.0 m public-lane floor';
    }
  }
}
findings.gaps = gaps;

// 2. Door approach + porch exit walkability & reachability (world walkable at
//    the player radius 0.48, A* from the plaza fountain spawn).
const doorRows = PROP_INTERACTABLES.filter((p) => p.id.endsWith('_door'));
const doorChecks: Array<Record<string, unknown>> = [];
const PLAZA_SPAWN = { x: 2.0, z: 4.6 };
for (const row of doorRows) {
  const walkable = isPointWalkable(row.x, row.z, 0.48);
  const path = walkable ? computeWaypointPath(PLAZA_SPAWN, { x: row.x, z: row.z }, 0.48) : null;
  doorChecks.push({
    id: row.id,
    pos: { x: row.x, z: row.z },
    walkable,
    astarReachable: Boolean(path),
    pathLength: path ? path.length : 0,
  });
  if (!walkable || !path) blocking++;
}
findings.doorApproaches = doorChecks;

const exitChecks: Array<Record<string, unknown>> = [];
const EXITS: Array<[string, { x: number; z: number }]> = [
  ['woodshop_porch_exit', WOODSHOP_PORCH_EXIT_POS],
];
for (const [id, pos] of EXITS) {
  const walkable = isPointWalkable(pos.x, pos.z, 0.48);
  exitChecks.push({ id, pos, walkable });
  if (!walkable) blocking++;
}
findings.porchExits = exitChecks;

// 3. Nav graph connectivity: every node must be reachable from any single node.
const adj = edgesAdjacency();
const component = connectedComponent(adj);
const orphans = NAV_NODES.filter((n) => !component.has(n.id)).map((n) => n.id);
findings.navGraph = {
  nodes: NAV_NODES.length,
  edges: NAV_EDGES.length,
  largestComponent: component.size,
  orphans,
};
if (orphans.length > 0) blocking += orphans.length;

// 4. Resident schedule anchors: each phase target must be walkable at 0.48.
const anchorChecks: Array<Record<string, unknown>> = [];
for (const [id, def] of Object.entries(RESIDENTS)) {
  for (const [phase, slot] of Object.entries(def.schedule)) {
    const walkable = isPointWalkable(slot.target.x, slot.target.z, 0.48);
    if (!walkable) {
      anchorChecks.push({ resident: id, phase, target: slot.target, walkable, finding: 'BLOCKING: anchor unwalkable' });
      blocking++;
    }
  }
}
findings.scheduleAnchors = { checked: anchorChecks.length, unwalkable: anchorChecks };
nonBlocking += 0;

// 5. Interior spawns: each room's door spawn must be walkable at 0.42 (the
//    dimensional contract's spawn facade test covers facade agreement; this
//    covers walkability of the exact saved point).
const interiorSpawnChecks: Array<Record<string, unknown>> = [];
const SPAWN_TABLE: Array<[string, { x: number; z: number }, (x: number, z: number, r?: number) => boolean]> = [
  ['willow_cottage', COTTAGE_DOOR_SPAWN, isInteriorPointWalkable],
  ['bakery', BAKERY_DOOR_SPAWN, isBakeryInteriorWalkable],
  ['book_nook', NOOK_DOOR_SPAWN, isNookInteriorWalkable],
  ['copperwheel_cottage', COPPERWHEEL_DOOR_SPAWN, isCopperwheelInteriorWalkable],
  ['greenhouse', GREENHOUSE_DOOR_SPAWN, isGreenhouseInteriorWalkable],
  ['woodshop', WOODSHOP_DOOR_SPAWN, isWoodshopInteriorWalkable],
];
for (const [building, spawn, walkableFn] of SPAWN_TABLE) {
  const walkable = walkableFn(spawn.x, spawn.z, 0.42);
  interiorSpawnChecks.push({ building, spawn, walkable });
  if (!walkable) blocking++;
}
findings.interiorSpawns = interiorSpawnChecks;

console.log(
  JSON.stringify(
    {
      blocking,
      nonBlocking,
      findings,
    },
    null,
    2,
  ),
);
