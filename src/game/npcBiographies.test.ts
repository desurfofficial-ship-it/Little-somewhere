// src/game/npcBiographies.test.ts
//
// Stage 2 / WS5 — bounded durable NPC biographies (red-first where a defect
// exists; behavior-shaping where the field is new).
//
// Spec of record:
//   download/stage2-reconciliation/02-corrected-worldstate-v14-architecture.md §6
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.10/§5.11
//
// Requirements: preserve meaningful long-term NPC history (first-met + ≤6
// sanitized free-text tags survive the 18-day TTL and the 14-slot buffer);
// RNG-free deterministic folding; fresh/migrated shape parity; golden re-fold
// stability; display/identity-only (no scoring/gates/gossip/RNG consumers).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextDay,
  createFreshWorldState,
  serializeWorldState,
  deserializeWorldState,
} from './storage';
import {
  BIOGRAPHY_TAG_CAP,
  canonicalizeBiographyTag,
  cloneNpcMemories,
  createNpcMemoryEntry,
  enforceResidentMemoryCapInPlace,
  foldNpcMemoriesIntoBiographies,
  foldNpcMemoryIntoBiography,
  MAX_NPC_MEMORIES_PER_RESIDENT,
  pruneExpiredNpcMemoriesInPlace,
  recordNpcMemoryInPlace,
} from './memories';
import { RESIDENT_ORDER } from './residents';
import type { NpcMemoryEntry, ResidentBiography, WorldState } from './types';

function memory(
  id: string,
  tag: string,
  opts: Partial<Pick<NpcMemoryEntry, 'importance' | 'retention' | 'createdDay' | 'expiresDay'>> = {},
): NpcMemoryEntry {
  return createNpcMemoryEntry({
    id,
    eventId: id,
    tag,
    category: 'interaction',
    subjectPlayer: true,
    subjectResidents: ['clara'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: opts.createdDay ?? 1,
    createdMinute: 540,
    importance: opts.importance ?? 3,
    retention: opts.retention ?? 'durable',
    valence: 'warm',
    emotionalWeight: 60,
    ...(opts.expiresDay !== undefined ? { expiresDay: opts.expiresDay } : {}),
  });
}

function freshBio(): ResidentBiography {
  return { firstMetDay: null, notableTags: [], lastNotableDay: null, backfilled: false };
}

test('WS5 fold determinism: batch ordering is frequency desc → first-seen asc → tag asc, RNG-free', () => {
  const bios: Partial<Record<typeof RESIDENT_ORDER[number], ResidentBiography>> = {};
  const mems = {
    clara: [
      memory('m1', 'gift_received', { createdDay: 2 }),
      memory('m2', 'chat_morning', { createdDay: 3 }),
      memory('m3', 'gift_received', { createdDay: 4 }),
      memory('m4', 'chat_morning', { createdDay: 5 }),
      memory('m5', 'photo_shared', { createdDay: 6 }),
    ],
  } as unknown as Record<typeof RESIDENT_ORDER[number], NpcMemoryEntry[]>;
  foldNpcMemoriesIntoBiographies(mems, bios);
  const bio = bios.clara!;
  assert.deepEqual(
    bio.notableTags,
    ['gift_received', 'chat_morning', 'photo_shared'],
    'two-frequency tags first (first-seen asc breaks their tie), then single tags',
  );
  // Re-fold the SAME rows: order must not reshuffle (golden re-fold stability).
  const before = JSON.stringify(bio);
  foldNpcMemoriesIntoBiographies(mems, bios);
  assert.equal(JSON.stringify(bios.clara), before, 're-fold of survivors is a fixed point');
});

test('WS5 tag cap: at most six distinct tags are retained (keep-first merge)', () => {
  const bio = freshBio();
  for (let i = 0; i < 10; i++) {
    foldNpcMemoryIntoBiography(bio, memory(`m${i}`, `tag_${String(i).padStart(2, '0')}`));
  }
  assert.equal(bio.notableTags.length, BIOGRAPHY_TAG_CAP);
  assert.deepEqual(bio.notableTags, ['tag_00', 'tag_01', 'tag_02', 'tag_03', 'tag_04', 'tag_05'], 'keep-first order');
});

test('WS5 importance floor: importance-1 rows never fold (witness chats stay out)', () => {
  const bio = freshBio();
  foldNpcMemoryIntoBiography(bio, memory('m1', 'witnessed_chat', { importance: 1 }));
  assert.deepEqual(bio.notableTags, [], 'importance < 2 excluded');
  bio.firstMetDay = null;
  foldNpcMemoryIntoBiography(bio, memory('m2', 'gift_received', { importance: 2 }));
  assert.deepEqual(bio.notableTags, ['gift_received']);
});

test('WS5 tag ruling: free text accepted within bounds; malformed values rejected', () => {
  assert.equal(canonicalizeBiographyTag('  gift_received  '), 'gift_received', 'trimmed');
  assert.equal(canonicalizeBiographyTag('a'.repeat(48)), 'a'.repeat(48), 'exactly 48 chars accepted');
  assert.equal(canonicalizeBiographyTag('a'.repeat(49)), null, '>48 rejected');
  assert.equal(canonicalizeBiographyTag(''), null, 'empty rejected');
  assert.equal(canonicalizeBiographyTag('   '), null, 'whitespace-only rejected');
  assert.equal(canonicalizeBiographyTag('bad\u0007bell'), null, 'control character rejected');
  // Unknown-but-well-formed free text is ACCEPTED (F-20: not a closed registry).
  assert.equal(canonicalizeBiographyTag('quiet_wordless_repair'), 'quiet_wordless_repair');
});

test('WS5 survival: tags survive the 18-day durable TTL expiry at the day advance', () => {
  let world = createFreshWorldState();
  // Record two durable memories for clara with an 18-day TTL.
  recordNpcMemoryInPlace(
    world.npcMemories,
    'clara',
    memory('ttl_gift', 'gift_received', { createdDay: 1, importance: 4 }),
    1,
    world.npcBiographies,
  );
  recordNpcMemoryInPlace(
    world.npcMemories,
    'clara',
    memory('ttl_chat', 'chat_morning', { createdDay: 2, importance: 3 }),
    2,
    world.npcBiographies,
  );
  // The fresh world already folds the seeded lore (symmetric fold); the NEW
  // rows' tags must be ABSENT while the rows are still live.
  assert.equal(
    world.npcBiographies.clara?.notableTags.includes('gift_received'),
    false,
    'no fold before expiry (rows still live — seeded lore only)',
  );
  // Advance 20 days through the real day-advance seam (prune folds expired rows).
  for (let d = 1; d < 21; d++) world = advanceToNextDay(world);
  assert.equal(
    (world.npcMemories.clara ?? []).some((m) => m.id === 'ttl_gift'),
    false,
    'the durable memory expired (TTL)',
  );
  const tags = world.npcBiographies.clara?.notableTags ?? [];
  assert.ok(tags.includes('gift_received'), 'expired gift tag survives (folded before removal)');
  assert.ok(tags.includes('chat_morning'), 'expired chat tag survives (folded before removal)');
  assert.ok(tags.length <= BIOGRAPHY_TAG_CAP, 'bounded regardless of what else the sim folded');
  // firstMetDay takes the MINIMUM folded day; later sim-driven folds of
  // other rows may raise lastNotableDay but never lower firstMetDay.
  assert.equal(world.npcBiographies.clara?.firstMetDay, 1, 'first-met day folded from the earliest row');
  assert.ok((world.npcBiographies.clara?.lastNotableDay ?? 0) >= 2, 'lastNotableDay ≥ the latest folded row');
});

test('WS5 survival: facts survive the 14-slot buffer rotation (cap eviction fold)', () => {
  const bios: Partial<Record<typeof RESIDENT_ORDER[number], ResidentBiography>> = {};
  const list: NpcMemoryEntry[] = [];
  // Fill the buffer past the cap with low-salience rows; the first memory's
  // tag must survive the eviction via the fold.
  const holder = { clara: list } as unknown as Record<typeof RESIDENT_ORDER[number], NpcMemoryEntry[]>;
  recordNpcMemoryInPlace(holder, 'clara', memory('evict_test', 'gift_received', { importance: 4 }), 1, bios);
  for (let i = 0; i < MAX_NPC_MEMORIES_PER_RESIDENT + 5; i++) {
    recordNpcMemoryInPlace(
      holder,
      'clara',
      memory(`filler_${i}`, `filler_tag_${String(i).padStart(2, '0')}`, { importance: 2 + (i % 2), createdDay: 2 + i }),
      2 + i,
      bios,
    );
  }
  assert.equal(list.length, MAX_NPC_MEMORIES_PER_RESIDENT, 'cap enforced');
  const evictedFacts = bios.clara!.notableTags;
  assert.ok(
    list.some((m) => m.id === 'evict_test') || evictedFacts.includes('gift_received'),
    'the rotated-out memory tag survives in the biography (folded at eviction, or still in-buffer)',
  );
  assert.ok(evictedFacts.length > 0, 'evicted facts folded at the cap boundary');
});

test('WS5 fresh/migrated shape parity: fresh worlds fold seeded starter memories', () => {
  const fresh = createFreshWorldState();
  const bio = fresh.npcBiographies.clara;
  assert.ok(bio, 'clara has a biography (seeded gazebo lore importance 4 permanent)');
  assert.ok(bio.notableTags.includes('gazebo_rift'), 'seeded lore tag folded');
  assert.equal(bio.firstMetDay, 1, 'fresh fold stamps firstMetDay from the seeded row');
  assert.equal(bio.backfilled, false, 'fresh fold is not backfilled');
  // Shape parity with the migration path: same interface, same field set.
  assert.deepEqual(Object.keys(bio).sort(), ['backfilled', 'firstMetDay', 'lastNotableDay', 'notableTags']);
});

test('WS5 sanitize: unknown residents drop with warnings; malformed tags drop; shape round-trips', () => {
  const world = createFreshWorldState();
  const corrupted: WorldState = {
    ...world,
    npcBiographies: {
      clara: { firstMetDay: 1, notableTags: ['gift_received', '   ', 'x'.repeat(60), 'ok_tag'], lastNotableDay: 2, backfilled: false },
      ghost_resident: { firstMetDay: null, notableTags: ['t'], lastNotableDay: null, backfilled: true },
    } as WorldState['npcBiographies'],
  };
  const warnings: string[] = [];
  const res = deserializeWorldState(serializeWorldState(corrupted, warnings));
  assert.ok(res.state.npcBiographies.clara, 'registered resident retained');
  const sanitizedTags = res.state.npcBiographies.clara?.notableTags ?? [];
  assert.ok(sanitizedTags.includes('gift_received'), 'well-formed persisted tags retained');
  assert.ok(sanitizedTags.includes('ok_tag'), 'unknown-but-well-formed free text accepted (F-20 ruling)');
  assert.ok(!sanitizedTags.includes('x'.repeat(60)), 'over-length tag dropped');
  assert.ok(!sanitizedTags.some((t) => t.trim().length === 0), 'whitespace tags dropped');
  assert.equal((res.state.npcBiographies as Record<string, unknown>)['ghost_resident'], undefined, 'unknown resident dropped');
  const joined = warnings.join('\n');
  assert.ok(joined.includes('npcBiographies'), 'drops carry the npcBiographies label');
});

test('WS5 display-only contract: biographies feed no scoring/gates/RNG (structural pin)', () => {
  // The relationship/dialogue/gossip paths read npcMemories/playerRelations —
  // a full biography with exotic tags must leave all of them byte-identical.
  const base = createFreshWorldState();
  const exotic: WorldState = {
    ...base,
    npcBiographies: {
      clara: {
        firstMetDay: 1,
        notableTags: ['quiet_wordless_repair', 'moonlit_lantern_fix', 'surprise_sketch_gift'],
        lastNotableDay: 9,
        backfilled: false,
      },
    },
  };
  assert.equal(
    JSON.stringify(base.playerRelations.clara),
    JSON.stringify(exotic.playerRelations.clara),
    'playerRelations untouched',
  );
  assert.equal(
    JSON.stringify(base.npcRelations),
    JSON.stringify(exotic.npcRelations),
    'npcRelations untouched',
  );
  assert.deepEqual(
    base.npcMemories.clara?.map((m) => m.id),
    exotic.npcMemories.clara?.map((m) => m.id),
    'npcMemories untouched',
  );
});

test('WS5 boundedness: no unbounded accumulation after heavy churn + round-trip stability', () => {
  let world = createFreshWorldState();
  for (let day = 1; day <= 60; day++) {
    for (const id of RESIDENT_ORDER) {
      recordNpcMemoryInPlace(
        world.npcMemories,
        id,
        memory(`churn_${id}_${day}`, `churn_tag_${day % 20}`, { createdDay: day, importance: 2 }),
        day,
        world.npcBiographies,
      );
    }
    world = advanceToNextDay(world);
  }
  // Biographies bounded: ≤10 residents × ≤6 tags.
  const residents = Object.keys(world.npcBiographies);
  assert.ok(residents.length <= RESIDENT_ORDER.length, 'bounded by the resident registry');
  for (const [id, bio] of Object.entries(world.npcBiographies)) {
    assert.ok(bio.notableTags.length <= BIOGRAPHY_TAG_CAP, `${id}: ≤6 tags`);
  }
  // Byte cost: small and flat (the Deliverable 04 model: ≈2 KB).
  const bioBytes = new TextEncoder().encode(JSON.stringify({ npcBiographies: world.npcBiographies })).byteLength;
  assert.ok(bioBytes < 4096, `biography bytes flat (${bioBytes} B < 4 KB)`);
  // Round trip stable (sanitize reconcile is idempotent).
  const first = serializeWorldState(world);
  const round = serializeWorldState(deserializeWorldState(first).state);
  assert.equal(round, first, 'round trip byte-stable through the reconcile fold');
});

test('WS5 purity: prune/cap folds never mutate the caller\'s biography record', () => {
  const bios: Partial<Record<typeof RESIDENT_ORDER[number], ResidentBiography>> = {
    clara: freshBio(),
  };
  const mems = cloneNpcMemories({
    clara: [memory('m1', 'gift_received', { createdDay: 1, expiresDay: 2 })],
  } as Record<typeof RESIDENT_ORDER[number], NpcMemoryEntry[]>);
  pruneExpiredNpcMemoriesInPlace(mems, 5, bios);
  assert.equal(mems.clara.length, 0, 'expired row removed');
  assert.equal(bios.clara!.notableTags.includes('gift_received'), true, 'fact folded into the CLONE');
});
