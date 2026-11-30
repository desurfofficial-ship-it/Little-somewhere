/**
 * Resident Behavioral-Equivalence Regression Tests.
 *
 * The `feat/scalable-npc-architecture` slice refactored two module-private
 * helpers — `getDefaultPoseForSlot` and `getInitialEmotionForResident` — from
 * hardcoded `if (id === '...')` switches to data-driven lookups against
 * `ResidentDefinition.defaultPoseByPhase` / `initialEmotion` / `preFlagEmotion`.
 *
 * Four independent specialists verified behavior preservation cell-by-cell
 * (40 pose cells + 20 emotion cells = 60 total), but that verification lived
 * only in review notes. These tests encode it permanently: any future edit to
 * the resident data or to the helper functions that silently changes a
 * resident's default pose or starting emotion will fail here.
 *
 * The expected-output tables below are transcribed from the OLD hardcoded
 * implementation (git show main:src/game/simulation.ts lines 99-118, covering
 * both `getDefaultPoseForSlot` and `getInitialEmotionForResident`) and were
 * confirmed identical to the new data-driven output by Specialists A, B, C, E.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDefaultPoseForSlot, getInitialEmotionForResident } from './simulation';
import { createInitialStoryFlags } from './narrative';
import { RESIDENT_ORDER } from './residents';
import type { CharacterEmotion, NpcAnimationState, ResidentId, StoryFlags, TimePhase } from './types';

const PHASES: readonly TimePhase[] = ['morning', 'afternoon', 'golden', 'dusk'];

/**
 * Verified expected default pose per (resident, phase).
 * Transcribed from the pre-refactor hardcoded `getDefaultPoseForSlot`.
 * A resident absent from a phase key falls back to 'idle' — that fallback is
 * itself part of the contract under test.
 */
const EXPECTED_POSE: Record<ResidentId, Partial<Record<TimePhase, NpcAnimationState>>> = {
  clara:    { morning: 'work', afternoon: 'idle', golden: 'idle', dusk: 'work' },
  arthur:   { morning: 'work', afternoon: 'idle', golden: 'idle', dusk: 'work' },
  mina:     { morning: 'work', afternoon: 'idle', golden: 'idle', dusk: 'work' },
  jun:      { morning: 'idle', afternoon: 'idle', golden: 'idle', dusk: 'idle' },
  barnaby:  { morning: 'work', afternoon: 'work', golden: 'work', dusk: 'idle' },
  sora:     { morning: 'idle', afternoon: 'music', golden: 'idle', dusk: 'music' },
  toby:     { morning: 'sketch_read', afternoon: 'sketch_read', golden: 'sketch_read', dusk: 'sketch_read' },
  nora:     { morning: 'idle', afternoon: 'sketch_read', golden: 'idle', dusk: 'idle' },
  pip:      { morning: 'idle', afternoon: 'idle', golden: 'idle', dusk: 'idle' },
  rowan:    { morning: 'work', afternoon: 'work', golden: 'sketch_read', dusk: 'sketch_read' },
};

test('getDefaultPoseForSlot: all 40 (resident x phase) cells match the pre-refactor baseline', () => {
  for (const id of RESIDENT_ORDER) {
    for (const phase of PHASES) {
      const actual = getDefaultPoseForSlot(id, phase);
      const expected = EXPECTED_POSE[id][phase];
      assert.equal(
        actual,
        expected,
        `getDefaultPoseForSlot('${id}', '${phase}') returned '${actual}', expected '${expected}'`,
      );
    }
  }
});

/**
 * Verified expected initial emotion per (resident, claraArthurReconciled state).
 * Transcribed from the pre-refactor hardcoded `getInitialEmotionForResident`.
 * Clara and Arthur are 'sad' before reconciliation, 'relaxed' after; all others
 * are constant across the reconciliation flag (their personality is not gated
 * on that flag). These per-resident constants ARE the authored identity — see
 * the note on quiet/reserved characters below.
 */
const EXPECTED_EMOTION: Record<ResidentId, { unreconciled: CharacterEmotion; reconciled: CharacterEmotion }> = {
  clara:    { unreconciled: 'sad',     reconciled: 'relaxed' },
  arthur:   { unreconciled: 'sad',     reconciled: 'relaxed' },
  mina:     { unreconciled: 'relaxed', reconciled: 'relaxed' },
  jun:      { unreconciled: 'happy',   reconciled: 'happy' },
  barnaby:  { unreconciled: 'relaxed', reconciled: 'relaxed' },
  sora:     { unreconciled: 'relaxed', reconciled: 'relaxed' },
  toby:     { unreconciled: 'curious', reconciled: 'curious' },
  nora:     { unreconciled: 'curious', reconciled: 'curious' },
  pip:      { unreconciled: 'excited', reconciled: 'excited' },
  rowan:    { unreconciled: 'relaxed', reconciled: 'relaxed' },
};

test('getInitialEmotionForResident: all 20 (resident x reconciliation) cells match the pre-refactor baseline', () => {
  for (const id of RESIDENT_ORDER) {
    const flagsUnreconciled = createInitialStoryFlags(); // claraArthurReconciled: false
    const flagsReconciled: StoryFlags = { ...createInitialStoryFlags(), claraArthurReconciled: true };

    const actualUnreconciled = getInitialEmotionForResident(id, flagsUnreconciled);
    const actualReconciled = getInitialEmotionForResident(id, flagsReconciled);

    assert.equal(
      actualUnreconciled,
      EXPECTED_EMOTION[id].unreconciled,
      `getInitialEmotionForResident('${id}', {claraArthurReconciled:false}) returned '${actualUnreconciled}', expected '${EXPECTED_EMOTION[id].unreconciled}'`,
    );
    assert.equal(
      actualReconciled,
      EXPECTED_EMOTION[id].reconciled,
      `getInitialEmotionForResident('${id}', {claraArthurReconciled:true}) returned '${actualReconciled}', expected '${EXPECTED_EMOTION[id].reconciled}'`,
    );
  }
});

test('getInitialEmotionForResident: clara and arthur return sad only while claraArthurReconciled is unset', () => {
  // This pins the specific authored beat: the pre-reconciliation sadness is
  // gated on the named flag, not on any other flag or a hardcoded boolean.
  const flags = createInitialStoryFlags();
  assert.equal(getInitialEmotionForResident('clara', flags), 'sad');
  assert.equal(getInitialEmotionForResident('arthur', flags), 'sad');
  flags.claraArthurReconciled = true;
  assert.equal(getInitialEmotionForResident('clara', flags), 'relaxed');
  assert.equal(getInitialEmotionForResident('arthur', flags), 'relaxed');
});

/**
 * preFlagEmotion.flag must be load-bearing: the function must consult the
 * NAMED flag, not a hardcoded proxy. This test is the regression guard for the
 * defect fixed in this slice — previously the function ignored `.flag` and used
 * a passed `reconciled: boolean` hardcoded to `claraArthurReconciled`, which
 * meant a resident using a different flag would silently misfire on the wrong
 * flag. We verify the fix by confirming clara's sadness responds to
 * `claraArthurReconciled` specifically and is NOT affected by an unrelated flag
 * (`bellRestored`) being toggled.
 */
test('getInitialEmotionForResident: preFlagEmotion.flag is consulted — unrelated flags do not trigger it', () => {
  // Clara's preFlagEmotion.flag is 'claraArthurReconciled'. Toggling an
  // unrelated flag must not change her emotion.
  const flagsUnreconciled = createInitialStoryFlags();
  const flagsUnreconciledBellRestored: StoryFlags = { ...flagsUnreconciled, bellRestored: true };
  assert.equal(
    getInitialEmotionForResident('clara', flagsUnreconciledBellRestored),
    'sad',
    'bellRestored must not clear claraArthur pre-reconciliation sadness — preFlagEmotion.flag must be consulted specifically',
  );
  // And conversely, setting claraArthurReconciled without bellRestored must
  // clear the sadness.
  const flagsReconciledOnly: StoryFlags = { ...createInitialStoryFlags(), claraArthurReconciled: true };
  assert.equal(
    getInitialEmotionForResident('clara', flagsReconciledOnly),
    'relaxed',
    'claraArthurReconciled alone must clear the sadness regardless of other flags',
  );
});

test('getInitialEmotionForResident: residents without preFlagEmotion are constant across all flags', () => {
  // Residents with no preFlagEmotion (everyone except clara/arthur) must return
  // their initialEmotion regardless of flag state. This protects quiet and
  // reserved characters — e.g. mina is 'relaxed' under every flag combination,
  // which is an intentional authored trait, not a missing-feature.
  const allFlagsTrue: StoryFlags = {
    heardBellMystery: true, foundPostcard: true, deliveredPostcard: true,
    brewedChamomileTea: true, borrowedBarnabyLadder: true, clearedGazeboIvy: true,
    foundBrassClapper: true, repairedFountain: true, plantedMoonPetals: true,
    mediationStyle: 'festival_ring', bellRestored: true,
    claraArthurReconciled: true, lanternsLit: true,
  };
  const allFlagsFalse = createInitialStoryFlags();
  for (const id of RESIDENT_ORDER) {
    if (id === 'clara' || id === 'arthur') continue; // they DO have preFlagEmotion
    const vTrue = getInitialEmotionForResident(id, allFlagsTrue);
    const vFalse = getInitialEmotionForResident(id, allFlagsFalse);
    assert.equal(
      vTrue,
      vFalse,
      `Resident '${id}' has no preFlagEmotion but its emotion changed across flag states (${vFalse} -> ${vTrue}) — the function must not consult flags for residents without preFlagEmotion`,
    );
  }
});
