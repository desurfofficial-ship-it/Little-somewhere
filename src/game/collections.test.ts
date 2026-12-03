/**
 * Phase 2 Workstream C — deriveCollections tests.
 *
 * Verifies the derive-only collection-completion surface:
 * - Returns correct totals for each collection.
 * - Counts found items accurately from existing state.
 * - Returns zero found on a fresh world.
 * - Does not mutate world state.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState } from './storage';
import { journalMemoryUnion } from './chronicle';
import { deriveCollections } from './journal';
import { PHOTO_SUBJECTS } from './photography';
import { HEARTH_RECIPES, recipeFirstCookedKey } from './inventory';
import { EXPLORATION_DISCOVERIES } from './exploration';
import { KNOWN_KNOWLEDGE_IDS } from './activities';
import { VILLAGE_STAMPS, stampFlagKey } from './mail';
import type { WorldState, PersonalItemId } from './types';

test('deriveCollections: fresh world returns zero found for all collections', () => {
  const world = createFreshWorldState();
  const collections = deriveCollections(world);
  assert.ok(collections.rows.length >= 6, 'at least 6 collection rows');
  for (const row of collections.rows) {
    assert.equal(row.found, 0, `${row.label}: fresh world has 0 found`);
    assert.ok(row.total > 0, `${row.label}: total is positive`);
  }
});

test('deriveCollections: totals match registry counts', () => {
  const world = createFreshWorldState();
  const collections = deriveCollections(world);
  const photoRow = collections.rows.find((r) => r.label === 'Photographs')!;
  assert.equal(photoRow.total, PHOTO_SUBJECTS.length, 'photo total matches registry');
  const recipeRow = collections.rows.find((r) => r.label === 'Recipes')!;
  assert.equal(recipeRow.total, HEARTH_RECIPES.length, 'recipe total matches registry');
  const explorationRow = collections.rows.find((r) => r.label === 'Wild Hollows')!;
  assert.equal(explorationRow.total, EXPLORATION_DISCOVERIES.length, 'exploration total matches registry');
  const knowledgeRow = collections.rows.find((r) => r.label === 'Knowledge')!;
  assert.equal(knowledgeRow.total, KNOWN_KNOWLEDGE_IDS.length, 'knowledge total matches registry');
});

test('deriveCollections: counts photo memories correctly', () => {
  const world = createFreshWorldState();
  // Stage 2 / WS3: Photographs and Fish Species are counted from the CANONICAL
  // collection sets (world.collections), not the capped journal. Seeded through
  // the canonical sets exactly as the migration backfill and the capture
  // guards produce them; journal rows are the narrative record and may evict.
  world.collections = {
    photos: ['gazebo_bell', 'mirror_pond'],
    fish: ['mirror_carp'],
  };
  // Journal rows coexist (narrative record) but must NOT drive the counts:
  // evicting them below proves the canonical sets are the sole source.
  world.memories = [
    { id: 'mem_photo_first_gazebo_bell', day: 1, phase: 'afternoon', title: 'Bell', summary: '' },
    { id: 'mem_photo_first_mirror_pond', day: 2, phase: 'morning', title: 'Pond', summary: '' },
    { id: 'mem_fish_first_mirror_carp', day: 3, phase: 'afternoon', title: 'Carp', summary: '' },
    ...world.memories,
  ];
  const collections = deriveCollections(world);
  const photoRow = collections.rows.find((r) => r.label === 'Photographs')!;
  assert.equal(photoRow.found, 2, '2 canonical photo ids counted');
  const fishRow = collections.rows.find((r) => r.label === 'Fish Species')!;
  assert.equal(fishRow.found, 1, '1 canonical fish id counted');

  // Eviction-independence: strip the journal rows entirely; the counts hold.
  const evictedWorld: WorldState = { ...world, memories: journalMemoryUnion(world).filter((m) => !m.id.startsWith('mem_photo_first_') && !m.id.startsWith('mem_fish_first_')) };
  const afterEviction = deriveCollections(evictedWorld);
  assert.equal(afterEviction.rows.find((r) => r.label === 'Photographs')!.found, 2, 'photo count survives journal eviction');
  assert.equal(afterEviction.rows.find((r) => r.label === 'Fish Species')!.found, 1, 'fish count survives journal eviction');
});

test('deriveCollections: counts exploration sideFlags correctly', () => {
  const world = createFreshWorldState();
  // Mark two exploration discoveries as found
  world.sideFlags = {
    ...world.sideFlags,
    [EXPLORATION_DISCOVERIES[0].sideFlag]: true,
    [EXPLORATION_DISCOVERIES[1].sideFlag]: true,
  };
  const collections = deriveCollections(world);
  const explorationRow = collections.rows.find((r) => r.label === 'Wild Hollows')!;
  assert.equal(explorationRow.found, 2, '2 exploration discoveries counted');
});

test('deriveCollections: counts recipe first-cooked sideFlags correctly', () => {
  const world = createFreshWorldState();
  // Mark one recipe as first-cooked
  world.sideFlags = {
    ...world.sideFlags,
    [recipeFirstCookedKey(HEARTH_RECIPES[0].id)]: true,
  };
  const collections = deriveCollections(world);
  const recipeRow = collections.rows.find((r) => r.label === 'Recipes')!;
  assert.equal(recipeRow.found, 1, '1 recipe counted');
});

test('deriveCollections: counts knowledge correctly', () => {
  const world = createFreshWorldState();
  world.teaching = {
    known: ['nora_featured_reading', 'arthur_escapement_basics'],
  };
  const collections = deriveCollections(world);
  const knowledgeRow = collections.rows.find((r) => r.label === 'Knowledge')!;
  assert.equal(knowledgeRow.found, 2, '2 knowledge ids counted');
});

test('deriveCollections: counts keepsakes from inventory correctly', () => {
  const world = createFreshWorldState();
  // Grant two shelf-displayable items
  world.inventory = {
    ...world.inventory,
    willow_zine_copy: 1,
    brass_pocket_bell: 1,
  } as Partial<Record<PersonalItemId, number>>;
  const collections = deriveCollections(world);
  const keepsakeRow = collections.rows.find((r) => r.label === 'Keepsakes')!;
  assert.ok(keepsakeRow.found >= 2, 'at least 2 keepsakes counted');
});

test('deriveCollections: counts Village Post postage stamps from sideFlags', () => {
  const world = createFreshWorldState();
  world.sideFlags = {
    ...world.sideFlags,
    [stampFlagKey(VILLAGE_STAMPS[0].id)]: true,
    [stampFlagKey(VILLAGE_STAMPS[1].id)]: true,
    [stampFlagKey(VILLAGE_STAMPS[2].id)]: true,
  };
  const collections = deriveCollections(world);
  const stampRow = collections.rows.find((r) => r.label === 'Postage Stamps')!;
  assert.equal(stampRow.found, 3, '3 stamps counted');
  assert.equal(stampRow.total, VILLAGE_STAMPS.length, 'stamp total matches registry');
});

test('deriveCollections: does not mutate world state', () => {
  const world = createFreshWorldState();
  const before = JSON.stringify(world);
  deriveCollections(world);
  const after = JSON.stringify(world);
  assert.equal(after, before, 'deriveCollections does not mutate world');
});
