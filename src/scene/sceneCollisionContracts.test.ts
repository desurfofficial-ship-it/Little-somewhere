import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { MaterialPalette } from './materials';
import { buildWillowCottageInterior } from './builders/cottageInterior';
import { buildHearthCrumbInterior } from './builders/bakeryInterior';
import { buildLindenBookNookInterior } from './builders/bookNookInterior';
import { buildCopperwheelInterior } from './builders/copperwheelInterior';
import { buildSunbeamGreenhouseInterior } from './builders/greenhouseInterior';
import { buildWoodshopInterior } from './builders/woodshopInterior';
import { COTTAGE_INTERIOR_OBSTACLES, COTTAGE_INTERACTABLES } from '../game/cottage';
import { BAKERY_INTERIOR_OBSTACLES, BAKERY_INTERACTABLES } from '../game/bakery';
import { NOOK_INTERIOR_OBSTACLES, NOOK_INTERACTABLES } from '../game/bookNook';
import { COPPERWHEEL_INTERIOR_OBSTACLES, COPPERWHEEL_INTERACTABLES } from '../game/copperwheel';
import { GREENHOUSE_INTERIOR_OBSTACLES, GREENHOUSE_INTERACTABLES } from '../game/greenhouse';
import { WOODSHOP_INTERIOR_OBSTACLES, WOODSHOP_INTERACTABLES } from '../game/woodshop';
import { CIRCLE_OBSTACLES, BOX_OBSTACLES } from '../game/worldMap';
import {
  buildStorybookBakery,
  buildStorybookBarnabyWoodshop,
  buildStorybookBookNook,
  buildStorybookArthurWorkshop,
  buildStorybookGreenhouse,
  type BuildingBuildContext,
} from './builders/buildings';
import { buildWillowStepCottage } from './prototypes/willowLaneDiorama';
import { ORCHARD_TREES, ORCHARD_GATE } from './builders/orchard';
import type { SeatSpot } from '../game/types';

/**
 * Scene-collision contract tests (audit Phase 3 / Workstream C).
 *
 * The JoltPhysics.js audit (2026-11-30, finding 4) replaced comment-based
 * scene mirroring — scene meshes duplicating collision tables with correctness
 * maintained only by comments — with executable contracts. Scope decisions
 * preserved from the audit's adversarial review:
 *
 *   - Visual geometry and collision geometry remain DELIBERATELY different
 *     artifacts (art charter: handcrafted multi-scale silhouettes; collision:
 *     conservative primitives). Mesh derivation from data was rejected.
 *   - The contract pins only blocking intent: every collision obstacle must
 *     have its visual/interactive counterpart in the scene, and mirrored
 *     spec tables must agree with the collision tables exactly.
 *   - The one-directional (obstacle → visual) direction is deliberate: a new
 *     purely decorative prop must NOT fail these tests; a collision volume
 *     that loses its scene counterpart MUST fail.
 *   - Exceptions are explicit, reviewed, and must reference existing ids —
 *     stale exception entries fail loudly.
 */

/** Obstacle ids whose blocking volume intentionally has no interaction proxy. */
// Note: `wall_rug_corner` appears in the cottage obstacle id type union but
// has no actual obstacle row — nothing to except here (kept out of the list;
// a stale entry would fail the contract below).
const PROXY_CONTRACT_EXCEPTIONS: Record<string, { id: string; reason: string }[]> = {
  cottage_interior: [
    { id: 'cottage_partition', reason: 'static carved timber & linen screen separating sleeping alcove from parlor' },
  ],
  bakery_interior: [
    { id: 'bakery_table', reason: 'static café table — blocking furniture, interactable layer only exposes the seat/station' },
    { id: 'bakery_partition', reason: 'static glazed pastry screen dividing bakehouse from east café parlor' },
  ],
  nook_interior: [
    { id: 'nook_chair', reason: 'static reading chair — blocking furniture without its own interaction target' },
    { id: 'nook_display', reason: 'static staff-picks center island table — blocking furniture, books are inspected at main stacks' },
    { id: 'nook_divider', reason: 'static double-sided bookcase partition dividing main book room from tea parlor' },
  ],
  copperwheel_interior: [
    { id: 'cw_chair', reason: 'static window armchair — blocking furniture; sit flow owns the seat proxy' },
    { id: 'cw_partition', reason: 'static glazed horology screen dividing workbench bay from sleeping alcove' },
  ],
  greenhouse_interior: [
    { id: 'greenhouse_partition', reason: 'static cedar conservatory trellis dividing potting hall from east glasshouse' },
  ],
  woodshop_interior: [
    { id: 'woodshop_lathe', reason: 'static turning bench with head/tail stock — blocking furniture; the shop layer works the west workbench run, the plans wall, the joinery wing, and the tea corner' },
  ],
};

/**
 * Footprint overlap tolerance (world units). Proxy hit volumes are standard
 * 1.15 u interaction boxes centered on the interactable's look target, which
 * legitimately differs from the obstacle box center; the contract asserts
 * geometric association, not dimension equality.
 */
const OVERLAP_TOLERANCE = 0.35;

interface RoomContract {
  id: string;
  obstacles: readonly { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  interactables: readonly { id: string }[];
  build: (palette: MaterialPalette) => { hitProxies: THREE.Mesh[]; dispose: () => void };
}

function box2D(obj: THREE.Object3D): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const box = new THREE.Box3().setFromObject(obj);
  return { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z };
}

function overlaps(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  tolerance: number,
): boolean {
  return (
    a.minX <= b.maxX + tolerance &&
    a.maxX >= b.minX - tolerance &&
    a.minZ <= b.maxZ + tolerance &&
    a.maxZ >= b.minZ - tolerance
  );
}

const ROOM_CONTRACTS: RoomContract[] = [
  {
    id: 'cottage_interior',
    obstacles: COTTAGE_INTERIOR_OBSTACLES,
    interactables: COTTAGE_INTERACTABLES,
    build: (palette) => buildWillowCottageInterior(palette, new THREE.Texture()),
  },
  {
    id: 'bakery_interior',
    obstacles: BAKERY_INTERIOR_OBSTACLES,
    interactables: BAKERY_INTERACTABLES,
    build: (palette) => buildHearthCrumbInterior(palette, new THREE.Texture()),
  },
  {
    id: 'nook_interior',
    obstacles: NOOK_INTERIOR_OBSTACLES,
    interactables: NOOK_INTERACTABLES,
    build: (palette) => buildLindenBookNookInterior(palette, new THREE.Texture()),
  },
  {
    id: 'copperwheel_interior',
    obstacles: COPPERWHEEL_INTERIOR_OBSTACLES,
    interactables: COPPERWHEEL_INTERACTABLES,
    build: (palette) => buildCopperwheelInterior(palette, new THREE.Texture()),
  },
  {
    id: 'greenhouse_interior',
    obstacles: GREENHOUSE_INTERIOR_OBSTACLES,
    interactables: GREENHOUSE_INTERACTABLES,
    build: (palette) => buildSunbeamGreenhouseInterior(palette, new THREE.Texture(), {}),
  },
  {
    id: 'woodshop_interior',
    obstacles: WOODSHOP_INTERIOR_OBSTACLES,
    interactables: WOODSHOP_INTERACTABLES,
    build: (palette) => buildWoodshopInterior(palette, new THREE.Texture()),
  },
];

for (const room of ROOM_CONTRACTS) {
  test(`contract: every ${room.id} collision obstacle keeps its scene counterpart`, () => {
    const palette = new MaterialPalette();
    const rig = room.build(palette) as { hitProxies: THREE.Mesh[]; dispose: () => void };
    try {
      const proxyById = new Map<string, THREE.Mesh[]>();
      for (const proxy of rig.hitProxies) {
        const id = proxy.userData?.targetId as string | undefined;
        if (!id) continue;
        const list = proxyById.get(id) ?? [];
        list.push(proxy);
        proxyById.set(id, list);
      }
      const interactableIds = new Set(room.interactables.map((p) => p.id));
      const exceptions = new Map(
        (PROXY_CONTRACT_EXCEPTIONS[room.id] ?? []).map((e) => [e.id, e]),
      );

      for (const obstacle of room.obstacles) {
        const exception = exceptions.get(obstacle.id);
        const proxyList = proxyById.get(obstacle.id);
        if (proxyList && proxyList.length > 0) {
          // The obstacle's interactive counterpart exists: its footprint must
          // remain geometrically associated with the blocking volume.
          const obstacleBox = obstacle;
          const anyOverlap = proxyList.some((proxy) =>
            overlaps(box2D(proxy), obstacleBox, OVERLAP_TOLERANCE),
          );
          assert.ok(
            anyOverlap,
            `${room.id} obstacle '${obstacle.id}' has an interaction proxy but its footprint no longer overlaps the collision box — update the mirrored geometry or the collision table together`,
          );
          if (exception) {
            assert.fail(
              `${room.id} exception for '${obstacle.id}' is stale — the obstacle now has an interaction proxy; remove the exception entry`,
            );
          }
        } else if (exception) {
          // Documented exception: collision volume without a proxy.
          assert.ok(
            !interactableIds.has(obstacle.id),
            `${room.id} exception '${obstacle.id}' claims no proxy, but the id IS an interactable — the rig is missing its proxy`,
          );
        } else {
          assert.fail(
            `${room.id} collision obstacle '${obstacle.id}' has no interaction proxy and no reviewed exception — either the scene lost its mirrored counterpart or a new obstacle needs a proxy/exception entry`,
          );
        }
      }

      // No stale exceptions: every documented exception must reference a live obstacle.
      const obstacleIds = new Set(room.obstacles.map((o) => o.id));
      for (const [id] of exceptions) {
        assert.ok(
          obstacleIds.has(id),
          `${room.id} exception '${id}' references a removed obstacle — prune the stale exception`,
        );
      }
    } finally {
      rig.dispose();
      palette.disposeAll();
    }
  });
}

test('contract: orchard tree visuals mirror the orchard collision circles exactly', () => {
  const circleById = new Map(CIRCLE_OBSTACLES.map((c) => [c.id, c]));
  for (const tree of ORCHARD_TREES) {
    const circle = circleById.get(tree.obstacleId);
    assert.ok(circle, `orchard visual '${tree.obstacleId}' has no collision circle in CIRCLE_OBSTACLES`);
    assert.equal(tree.x, circle!.x, `orchard tree '${tree.obstacleId}' visual x must mirror the collision circle x`);
    assert.equal(tree.z, circle!.z, `orchard tree '${tree.obstacleId}' visual z must mirror the collision circle z`);
  }
  // Bidirectional: no orphan collision circles for the orchard set.
  const treeIds = new Set(ORCHARD_TREES.map((t) => t.obstacleId));
  for (const circle of CIRCLE_OBSTACLES) {
    if (circle.id.startsWith('orchard_tree_')) {
      assert.ok(treeIds.has(circle.id), `orchard collision circle '${circle.id}' has no visual tree in ORCHARD_TREES`);
    }
  }
});

test('contract: orchard gate piers mirror their collision circles exactly', () => {
  const gateW = CIRCLE_OBSTACLES.find((c) => c.id === 'orchard_gate_w');
  const gateE = CIRCLE_OBSTACLES.find((c) => c.id === 'orchard_gate_e');
  assert.ok(gateW && gateE, 'orchard gate collision circles missing');
  assert.equal(ORCHARD_GATE.pierWestX, gateW!.x, 'west pier visual x must mirror orchard_gate_w');
  assert.equal(ORCHARD_GATE.pierEastX, gateE!.x, 'east pier visual x must mirror orchard_gate_e');
  assert.equal(ORCHARD_GATE.z, gateW!.z, 'gate visual z must mirror the pier collision z');
});

test('contract: pond driftwood log stays deliberately collider-free (documented stand-spot exception)', () => {
  // worldMap comments (WP-1/WQA-05): the thin drift log's west body sits inside
  // the inflated pond exclusion and its east tip IS the designed comb
  // stand-spot — a center obstacle would wall off the interaction.
  const driftwood = CIRCLE_OBSTACLES.filter((c) => c.id.includes('driftwood'));
  assert.equal(driftwood.length, 0, 'pond_driftwood_log must keep its deliberate no-collider exception');
});

test('contract: enlarged village building exteriors stay within their BOX_OBSTACLES plots', () => {
  const palette = new MaterialPalette();
  const ctx: BuildingBuildContext = {
    palette,
    shadowTex: new THREE.Texture(),
    terracottaRoofTex: new THREE.Texture(),
    sageRoofTex: new THREE.Texture(),
    slateRoofTex: new THREE.Texture(),
    windowMaterials: [],
    lanternMaterials: [],
    flowerGroups: [],
  };

  const checks: Array<{ obstacleId: string; doorSide: 'south' | 'east' | 'west'; build: () => THREE.Group }> = [
    { obstacleId: 'bakery', doorSide: 'south', build: () => buildStorybookBakery(ctx) },
    { obstacleId: 'book_nook', doorSide: 'east', build: () => buildStorybookBookNook(ctx) },
    { obstacleId: 'workshop_arthur', doorSide: 'south', build: () => buildStorybookArthurWorkshop(ctx) },
    {
      obstacleId: 'player_cottage',
      doorSide: 'east',
      build: () => {
        const g = buildWillowStepCottage(ctx).group;
        g.position.set(-14.5, 0, 10.0);
        return g;
      },
    },
    { obstacleId: 'greenhouse', doorSide: 'west', build: () => buildStorybookGreenhouse(ctx) },
    { obstacleId: 'workshop_barnaby', doorSide: 'west', build: () => buildStorybookBarnabyWoodshop(ctx) },
  ];

  // Structural walls/wings/roofs stay strictly inside BOX_OBSTACLES on non-door sides (<= 0.05 m);
  // pre-existing front-door porch stoops & awnings project <= 0.78 m onto the entry threshold.
  // Flat ground contact-shadow quads (y <= 0.04) feather past wall edges and are excluded.
  const NON_DOOR_TOLERANCE = 0.05;
  const DOOR_STOOP_TOLERANCE = 0.78;
  const meshBox = new THREE.Box3();
  const structuralBounds = new THREE.Box3();
  for (const { obstacleId, doorSide, build } of checks) {
    const plot = BOX_OBSTACLES.find((b) => b.id === obstacleId)!;
    assert.ok(plot, `missing BOX_OBSTACLES entry for ${obstacleId}`);
    const root = build();
    root.updateMatrixWorld(true);
    structuralBounds.makeEmpty();
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      meshBox.setFromObject(child);
      if (meshBox.max.y <= 0.04) return;
      structuralBounds.union(meshBox);
    });
    const maxW = doorSide === 'west' ? DOOR_STOOP_TOLERANCE : NON_DOOR_TOLERANCE;
    const maxN = NON_DOOR_TOLERANCE;
    const maxE = doorSide === 'east' ? DOOR_STOOP_TOLERANCE : NON_DOOR_TOLERANCE;
    const maxS = doorSide === 'south' ? DOOR_STOOP_TOLERANCE : NON_DOOR_TOLERANCE;
    assert.ok(
      structuralBounds.min.x >= plot.minX - maxW &&
        structuralBounds.max.x <= plot.maxX + maxE &&
        structuralBounds.min.z >= plot.minZ - maxN &&
        structuralBounds.max.z <= plot.maxZ + maxS,
      `${obstacleId} exterior bounds [${structuralBounds.min.x.toFixed(2)}, ${structuralBounds.max.x.toFixed(2)}] x [${structuralBounds.min.z.toFixed(2)}, ${structuralBounds.max.z.toFixed(2)}] exceeded plot [${plot.minX}, ${plot.maxX}] x [${plot.minZ}, ${plot.maxZ}]`,
    );
  }
  palette.disposeAll();
});

/** Type-level guard: the seat contract shape used by the room rig tests above. */
type _SeatSpotLike = SeatSpot;
void (0 as unknown as _SeatSpotLike | undefined);
