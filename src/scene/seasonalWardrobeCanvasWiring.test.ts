// src/scene/seasonalWardrobeCanvasWiring.test.ts
//
// Stage 4 closure remediation — Condition 2 (audit findings R2 + F3 residual):
// a deterministic source-scan regression pin for the canvas season-edge wiring.
//
// Power: the C4 helper pin (seasonalWardrobe.test.ts, "applySeasonalWardrobeEdge
// reaches every rig family and stays no-throw on stubs") proves the extracted
// helper itself is correct — but a refactor that DELETES the canvas season-edge
// block, renames the helper, or breaks the lastKnitSeason edge trigger would
// leave the whole battery green. That is exactly the regression class the Stage 4
// closure audit left open as Condition 2. This pin fails if any of that wiring
// disappears from NeighborhoodCanvas.tsx.
//
// Deliberately a source scan, not a component mount: mounting the canvas needs a
// real WebGL context, which the battery avoids by design. The anchors below are
// exact literals of the shipped block (edge latch declaration, season-change
// trigger, call site, five rig families, latch assignment). A deliberate refactor
// of the wiring MUST update this pin in the same PR — that is the intended
// tripwire behavior, not a false positive.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const canvasSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'NeighborhoodCanvas.tsx'),
  'utf8',
);

test('canvas season-edge wiring: NeighborhoodCanvas still drives applySeasonalWardrobeEdge behind the lastKnitSeason edge trigger (closure Condition 2 pin)', () => {
  // 1. the helper import survives
  assert.match(
    canvasSource,
    /applySeasonalWardrobeEdge/,
    'applySeasonalWardrobeEdge must still be imported and used by the canvas',
  );
  // 2. the edge latch is declared (SeasonType | null, initialized null)
  assert.match(
    canvasSource,
    /let lastKnitSeason: SeasonType \| null = null;/,
    'the lastKnitSeason edge latch declaration must exist',
  );
  // 3. the edge trigger comparison exists (fires on season change only, never per frame)
  assert.match(
    canvasSource,
    /lastKnitSeason !== world\.season/,
    'the lastKnitSeason !== world.season edge trigger must exist',
  );
  // 4. the call site still passes world.season
  assert.match(
    canvasSource,
    /applySeasonalWardrobeEdge\(world\.season, \{/,
    'the canvas must still call applySeasonalWardrobeEdge(world.season, {...})',
  );
  // 5. all five rig families are wired inside the call window (the C4 write-set)
  const callIdx = canvasSource.search(/applySeasonalWardrobeEdge\(world\.season, \{/);
  assert.notEqual(callIdx, -1, 'call site index');
  const callWindow = canvasSource.slice(callIdx, callIdx + 400);
  for (const family of [
    'player:',
    'nookOccupant:',
    'bakeryOccupant:',
    'copperwheelOccupant:',
    'residents: RESIDENT_ORDER.map(',
  ] as const) {
    assert.ok(
      callWindow.includes(family),
      `rig family "${family}" must be wired inside the applySeasonalWardrobeEdge call window`,
    );
  }
  // 6. the latch assignment exists (otherwise the trigger would fire every frame)
  assert.match(
    canvasSource,
    /lastKnitSeason = world\.season;/,
    'the lastKnitSeason = world.season latch assignment must exist',
  );
});
