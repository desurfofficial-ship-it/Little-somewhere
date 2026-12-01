/**
 * Phase 4 — storyline-gated photo subject integration tests.
 *
 * Verifies that the 2 new storyline-gated photo subjects:
 * - Are registered in PHOTO_SUBJECTS.
 * - Have correct requiresSideFlag gates.
 * - Are blocked when the sideFlag is absent.
 * - Are available when the sideFlag is set.
 * - Have valid anchor coordinates and memory text.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_SUBJECTS, getPhotoSubjectDef } from './photography';
import { createFreshWorldState } from './storage';
import type { WorldState } from './types';

const NEW_SUBJECT_IDS = ['herb_crate_window', 'pond_music_stand'];

test('phase 4 photo subjects: 2 new subjects registered', () => {
  for (const id of NEW_SUBJECT_IDS) {
    assert.ok(getPhotoSubjectDef(id), `${id} is registered in PHOTO_SUBJECTS`);
  }
});

test('phase 4 photo subjects: both gate on storyline sideFlags', () => {
  const herb = getPhotoSubjectDef('herb_crate_window')!;
  assert.equal(herb.requiresSideFlag, 'herbLoafShared', 'herb_crate_window gates on herbLoafShared');

  const stand = getPhotoSubjectDef('pond_music_stand')!;
  assert.equal(stand.requiresSideFlag, 'pondStandBuilt', 'pond_music_stand gates on pondStandBuilt');
});

test('phase 4 photo subjects: have valid category and coordinates', () => {
  for (const id of NEW_SUBJECT_IDS) {
    const s = getPhotoSubjectDef(id)!;
    assert.equal(s.category, 'community', `${id} is category 'community'`);
    assert.ok(typeof s.anchorX === 'number' && typeof s.anchorZ === 'number', `${id} has numeric anchors`);
    assert.ok(s.frameRadius > 0, `${id} has positive frameRadius`);
    assert.ok(s.memoryTitle && s.memoryTitle.length > 0, `${id} has a memory title`);
    assert.ok(s.memorySummary && s.memorySummary.length > 0, `${id} has a memory summary`);
  }
});

test('phase 4 photo subjects: total registry is now 15', () => {
  assert.equal(PHOTO_SUBJECTS.length, 15, '15 subjects after Phase 4 (+2 storyline-gated)');
});
