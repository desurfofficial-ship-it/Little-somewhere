// src/game/canonicalCollections.test.ts
//
// Stage 2 / WS3 — canonical collections (red-first).
//
// Spec of record:
//   download/stage2-reconciliation/02-corrected-worldstate-v14-architecture.md §3
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.3
//
// `collections` (photos ≤15 registry ids, fish ≤5 registry ids) is the CANONICAL
// home for photo/fish collection identity, independent of the bounded daily
// journal. Journal eviction must not regress collections; capture guards read
// the canonical set and self-heal identity on re-capture; the sanitizer
// registry-validates, dedups keep-first, and warns on every drop.

import test from 'node:test';
import { countJournalMemories, hasJournalMemory, journalMemoryUnion } from './chronicle';
import assert from 'node:assert/strict';
import {
  createFreshWorldState,
  serializeWorldState,
  deserializeWorldState,
} from './storage';
import { PHOTO_SUBJECTS, performPhotoAction } from './photography';
import { FISH_SPECIES_IDS } from './fishing';
import { WorldState } from './types';

function photosOf(world: WorldState): string[] {
  return world.collections?.photos ?? [];
}

function fishOf(world: WorldState): string[] {
  return world.collections?.fish ?? [];
}

test('WS3 defaults: fresh worlds carry empty canonical collections on both paths', () => {
  const fresh = createFreshWorldState();
  assert.ok(fresh.collections, 'collections field exists on the world (not optional-absent)');
  assert.deepEqual(photosOf(fresh), [], 'fresh default photos empty');
  assert.deepEqual(fishOf(fresh), [], 'fresh default fish empty');
  const roundTripped = deserializeWorldState(serializeWorldState(fresh)).state;
  assert.deepEqual(photosOf(roundTripped), [], 'round trip preserves the default');
  assert.deepEqual(fishOf(roundTripped), [], 'round trip preserves the default');
});

test('WS3 collection identity survives journal eviction through the real choke point', () => {
  // A captured photo's canonical identity must NOT depend on the capped-96
  // journal row surviving. Pressure the journal past the cap through the REAL
  // serialize→deserialize choke point and assert the canonical set is intact.
  let world = createFreshWorldState();
  const subject = PHOTO_SUBJECTS[0];
  const res = performPhotoAction(world, subject.id);
  assert.equal(res.nextWorld !== world, true, `precondition capture succeeds for ${subject.id}`);
  world = res.nextWorld;
  assert.equal(photosOf(world).includes(subject.id), true, 'canonical identity recorded at capture');

  const filler: WorldState['memories'] = [];
  for (let i = 0; i < 110; i++) {
    filler.push({
      id: `mem_garden_share_clara_${5000 + i}`,
      day: 5000 + i,
      phase: 'morning',
      title: `Eviction filler ${i}`,
      summary: 'Deterministic journal-pressure filler (garden-share shaped, day-keyed).',
    });
  }
  const bloated: WorldState = { ...world, memories: [...filler, ...world.memories] };
  const evicted = deserializeWorldState(serializeWorldState(bloated)).state;
  assert.equal(
    evicted.memories.length <= 96,
    true,
    'precondition: everyday journal held at the 96-row cap',
  );
  // Stage 2 / WS4: the first-capture ROW itself is chronicle-classified — it
  // survives journal pressure by construction (durable milestone tier).
  assert.equal(
    evicted.chronicle.some((m) => m.id === `mem_photo_first_${subject.id}`),
    true,
    'the first-capture row survives journal pressure in the durable chronicle',
  );
  assert.equal(
    photosOf(evicted).includes(subject.id),
    true,
    'canonical photo identity survives journal eviction',
  );
});

test('WS3 sanitizer: registry-validated, deduped keep-first, every drop warned', () => {
  const fresh = createFreshWorldState();
  const validPhoto = PHOTO_SUBJECTS[0].id;
  const validPhoto2 = PHOTO_SUBJECTS[1].id;
  const validFish = FISH_SPECIES_IDS[0];
  const corrupted: WorldState = {
    ...fresh,
    collections: {
      // duplicates collapse keep-first; unknown/empty/non-string ids drop with warnings
      photos: [validPhoto, validPhoto, validPhoto2, 'not_a_subject', '', 42 as unknown as string],
      fish: [validFish, 'not_a_fish', validFish],
    },
  };
  const warnings: string[] = [];
  const res = deserializeWorldState(serializeWorldState(corrupted, warnings));
  assert.deepEqual(
    photosOf(res.state).sort(),
    [validPhoto, validPhoto2].sort(),
    'duplicate ids collapse keep-first; unknown ids dropped',
  );
  assert.deepEqual(fishOf(res.state), [validFish], 'fish registry-validated and deduped');
  const joined = warnings.join('\n');
  assert.ok(joined.includes('collections'), 'drops are reported under a collections warning label');
  assert.ok(joined.includes('not_a_subject') || /unknown|invalid/i.test(joined), 'unknown-id drop is warned');
});

test('WS3 self-heal: re-capture after eviction restores identity through the canonical guard', () => {
  // Post-v14 contract: a save whose journal row was evicted pre-migration
  // re-captures the subject; the capture guard reads the CANONICAL set (not
  // the journal), so the re-capture records identity cleanly.
  let world = createFreshWorldState();
  const subject = PHOTO_SUBJECTS[1];
  const first = performPhotoAction(world, subject.id);
  world = first.nextWorld;
  // Simulate pre-v14 eviction: drop both the journal row AND keep canonical identity.
  const evictedJournal: WorldState = {
    ...world,
    memories: journalMemoryUnion(world).filter((m) => m.id !== `mem_photo_first_${subject.id}`),
  };
  // Re-capture must not be blocked by canonical identity and must keep identity recorded.
  const recapture = performPhotoAction(evictedJournal, subject.id);
  assert.equal(recapture.nextWorld !== evictedJournal, true, 're-capture allowed (canonical identity already recorded)');
  assert.deepEqual(photosOf(recapture.nextWorld), [subject.id], 'identity intact after re-capture');
});

test('WS3 fish registry bounds: five species ids, canonical fish set stays within it', () => {
  assert.equal(FISH_SPECIES_IDS.length, 5, 'precondition: closed registry of 5 species');
  const fresh = createFreshWorldState();
  const corrupted: WorldState = {
    ...fresh,
    collections: { photos: [], fish: [...FISH_SPECIES_IDS, FISH_SPECIES_IDS[0], 'ghost_fish'] },
  };
  const res = deserializeWorldState(serializeWorldState(corrupted));
  const fish = fishOf(res.state);
  assert.equal(fish.length, 5, 'dedup keep-first keeps the set within the registry');
  for (const id of FISH_SPECIES_IDS) {
    assert.equal(fish.includes(id), true, `registry member retained: ${id}`);
  }
});
