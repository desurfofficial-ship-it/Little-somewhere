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
import { RESIDENTS, RESIDENT_ORDER, RESIDENT_EXTRA_ACTIVITIES, getResidentScheduleSlot } from './residents';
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

// ============================================================================
// Seasonal Schedule Variation (Agent B P1 / STEP 3 C-04)
// ============================================================================

test('seasonal schedule: Rowan has a winter override for all 4 phases', () => {
  const rowan = RESIDENTS.rowan;
  assert.ok(rowan.seasonalSchedule, 'Rowan has a seasonalSchedule');
  assert.ok(rowan.seasonalSchedule!.winter, 'Rowan has a winter override');
  const winter = rowan.seasonalSchedule!.winter!;
  for (const phase of ['morning', 'afternoon', 'golden', 'dusk'] as const) {
    assert.ok(winter![phase], `Rowan winter has ${phase} override`);
    // Winter activity must differ from the default
    const defaultSlot = rowan.schedule[phase];
    const winterSlot = winter![phase]!;
    assert.notEqual(
      winterSlot.activity,
      defaultSlot.activity,
      `Rowan winter ${phase} activity differs from default`,
    );
    assert.notEqual(
      winterSlot.target.x,
      defaultSlot.target.x,
      `Rowan winter ${phase} target differs from default`,
    );
  }
});

test('seasonal schedule: Mina has a winter override for afternoon + golden (stays in greenhouse)', () => {
  const mina = RESIDENTS.mina;
  assert.ok(mina.seasonalSchedule, 'Mina has a seasonalSchedule');
  assert.ok(mina.seasonalSchedule!.winter, 'Mina has a winter override');
  const winter = mina.seasonalSchedule!.winter!;
  assert.ok(winter!.afternoon, 'Mina winter has afternoon override');
  assert.ok(winter!.golden, 'Mina winter has golden override');
  // Afternoon moves from bakery patio to greenhouse
  const defaultAfternoon = mina.schedule.afternoon;
  const winterAfternoon = winter!.afternoon!;
  assert.notEqual(
    winterAfternoon.placeName,
    defaultAfternoon.placeName,
    'Mina winter afternoon is not at the bakery patio',
  );
  assert.ok(
    winterAfternoon.placeName.includes('Greenhouse'),
    'Mina winter afternoon is at the greenhouse',
  );
});

test('seasonal schedule: Sora has a summer override for afternoon + dusk (moves to pond)', () => {
  const sora = RESIDENTS.sora;
  assert.ok(sora.seasonalSchedule, 'Sora has a seasonalSchedule');
  assert.ok(sora.seasonalSchedule!.summer, 'Sora has a summer override');
  const summer = sora.seasonalSchedule!.summer!;
  assert.ok(summer!.afternoon, 'Sora summer has afternoon override');
  assert.ok(summer!.dusk, 'Sora summer has dusk override');
  // Afternoon moves from fountain plaza to pond
  const defaultAfternoon = sora.schedule.afternoon;
  const summerAfternoon = summer!.afternoon!;
  assert.notEqual(
    summerAfternoon.placeName,
    defaultAfternoon.placeName,
    'Sora summer afternoon is not at the fountain plaza',
  );
  assert.ok(
    summerAfternoon.placeName.includes('Pond') || summerAfternoon.placeName.includes('Brook'),
    'Sora summer afternoon is at the pond/brook area',
  );
});

test('seasonal schedule: getResidentScheduleSlot returns winter override when season is winter', () => {
  // Rowan in winter morning should be at the greenhouse, not the orchard
  const springSlot = getResidentScheduleSlot('rowan', 'morning', false, 'spring');
  const winterSlot = getResidentScheduleSlot('rowan', 'morning', false, 'winter');
  assert.notEqual(
    springSlot.placeName,
    winterSlot.placeName,
    'Rowan spring vs winter morning differs',
  );
  assert.ok(
    winterSlot.placeName.includes('Greenhouse'),
    'Rowan winter morning is at the greenhouse',
  );
  assert.ok(
    springSlot.placeName.includes('Orchard'),
    'Rowan spring morning is at the orchard',
  );
});

test('seasonal schedule: getResidentScheduleSlot falls back to default when no seasonal override', () => {
  // Rowan in spring should use the default schedule (no spring override exists)
  const defaultSlot = RESIDENTS.rowan.schedule.morning;
  const springSlot = getResidentScheduleSlot('rowan', 'morning', false, 'spring');
  assert.equal(springSlot.placeName, defaultSlot.placeName, 'Spring falls back to default');
  assert.equal(springSlot.target.x, defaultSlot.target.x, 'Spring target matches default');
  // Also test with no season parameter (backward compatible)
  const noSeasonSlot = getResidentScheduleSlot('rowan', 'morning', false);
  assert.equal(noSeasonSlot.placeName, defaultSlot.placeName, 'No-season falls back to default');
});

test('seasonal schedule: reconciled Clara/Arthur gazebo override takes priority over seasonal', () => {
  // The reconciled gazebo meeting at golden hour should still take priority
  // over any seasonal override (the reconciliation override is checked first).
  const claraGolden = getResidentScheduleSlot('clara', 'golden', true, 'winter');
  assert.ok(
    claraGolden.placeName.includes('Gazebo'),
    'Reconciled Clara golden hour is at the gazebo regardless of season',
  );
});

test('seasonal schedule: all seasonal override targets are walkable (reuse existing walkable positions)', () => {
  // Every seasonal override target must be at a position that another resident
  // already uses in their default schedule (guaranteed walkable by the existing
  // schedule walkability tests). This prevents NPCs from being sent to
  // non-walkable positions.
  const allDefaultTargets = new Set<string>();
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    for (const phase of ['morning', 'afternoon', 'golden', 'dusk'] as const) {
      const t = def.schedule[phase].target;
      allDefaultTargets.add(`${t.x.toFixed(1)},${t.z.toFixed(1)}`);
    }
  }
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    if (!def.seasonalSchedule) continue;
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      const seasonal = def.seasonalSchedule[season];
      if (!seasonal) continue;
      for (const phase of ['morning', 'afternoon', 'golden', 'dusk'] as const) {
        const slot = seasonal[phase];
        if (!slot) continue;
        const key = `${slot.target.x.toFixed(1)},${slot.target.z.toFixed(1)}`;
        assert.ok(
          allDefaultTargets.has(key),
          `${id} ${season} ${phase} target (${key}) must match an existing walkable position`,
        );
      }
    }
  }
});
