/**
 * Resident Registry Completeness Test — Scalable NPC Architecture.
 *
 * Prevents the #1 silent failure mode: a resident in RESIDENTS but missing
 * from RESIDENT_ORDER (or vice versa) would be silently invisible — never
 * simulated, never saved, never rendered. This test enforces that all
 * resident registries are mutually complete.
 *
 * Also validates that RESIDENT_EXTRA_ACTIVITIES has an entry for every
 * resident (the simulation reads this without a null check at simulation.ts:562).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RESIDENTS, RESIDENT_ORDER, RESIDENT_EXTRA_ACTIVITIES } from './residents';
import type { ResidentId } from './types';

test('resident registry: RESIDENT_ORDER matches RESIDENTS keys', () => {
  const orderSet = new Set(RESIDENT_ORDER);
  const residentsSet = new Set(Object.keys(RESIDENTS) as ResidentId[]);
  assert.deepEqual(
    [...orderSet].sort(),
    [...residentsSet].sort(),
    'RESIDENT_ORDER and RESIDENTS must have the same resident IDs',
  );
});

test('resident registry: RESIDENT_EXTRA_ACTIVITIES has entry for every resident', () => {
  const missing: string[] = [];
  for (const id of RESIDENT_ORDER) {
    if (!RESIDENT_EXTRA_ACTIVITIES[id]) {
      missing.push(id);
    }
  }
  assert.deepEqual(missing, [], `RESIDENT_EXTRA_ACTIVITIES missing entries for: ${missing.join(', ')}`);
});

test('resident registry: every resident has valid schedule with all 4 phases', () => {
  const phases = ['morning', 'afternoon', 'golden', 'dusk'] as const;
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    assert.ok(def, `RESIDENTS missing entry for ${id}`);
    for (const phase of phases) {
      assert.ok(def.schedule[phase], `Resident ${id} missing schedule.${phase}`);
      assert.ok(def.schedule[phase].target, `Resident ${id} schedule.${phase} missing target`);
    }
  }
});

test('resident registry: every resident has traits', () => {
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    assert.ok(def.traits, `Resident ${id} missing traits`);
    assert.ok(typeof def.traits.sociability === 'number', `Resident ${id} traits.sociability must be number`);
    assert.ok(typeof def.traits.outdoorsiness === 'number', `Resident ${id} traits.outdoorsiness must be number`);
    assert.ok(typeof def.traits.morningLark === 'number', `Resident ${id} traits.morningLark must be number`);
  }
});

test('resident registry: data-driven pose/emotion fields are valid', () => {
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    // If defaultPoseByPhase exists, it must have valid phase keys
    if (def.defaultPoseByPhase) {
      const validPhases = new Set(['morning', 'afternoon', 'golden', 'dusk']);
      for (const key of Object.keys(def.defaultPoseByPhase)) {
        assert.ok(validPhases.has(key), `Resident ${id} defaultPoseByPhase has invalid phase: ${key}`);
      }
    }
    // If initialEmotion exists, it must be a valid emotion string
    if (def.initialEmotion) {
      assert.ok(typeof def.initialEmotion === 'string', `Resident ${id} initialEmotion must be string`);
    }
  }
});

test('resident registry: no duplicate resident IDs in RESIDENT_ORDER', () => {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const id of RESIDENT_ORDER) {
    if (seen.has(id)) duplicates.push(id);
    seen.add(id);
  }
  assert.deepEqual(duplicates, [], `Duplicate resident IDs in RESIDENT_ORDER: ${duplicates.join(', ')}`);
});
