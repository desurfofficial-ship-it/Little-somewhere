// src/game/migration-v14.test.ts
//
// Stage 2 — v13→v14 migration integrity battery.
//
// Spec of record: download/stage2-reconciliation/06-final-stage2-implementation-specification.md §4
// (11-step normative migration order; schema bump LAST).
// Companion pins: RC-1 measurement correctness → saveSize.test.ts;
//                 RC-2 decorating consumer gates → decorating.test.ts;
//                 RC-3 runtime half (LR-EXP-01) → activities.test.ts;
//                 RC-3 migration half (backfill) → THIS FILE.
//
// Authorization-review condition RC-3 requires tests proving that the v13→v14
// migration CANNOT recover the duplicate-completion affinity exploit: every
// surviving completion evidence row must re-arm the eviction-immune
// lrCompleted_* marker (scanning memories ∪ chronicle POST-MOVE), and no
// marker may be minted without evidence (no invented facts).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SCHEMA_VERSION,
  migrateV13ToV14,
  migrateWorldState,
  pruneDayScopedSideFlags,
} from './migrations';
import {
  createFreshWorldState,
  serializeWorldState,
  deserializeWorldState,
  exportWorldSaveEnvelope,
  inspectSaveImportPayload,
  SAVE_EXPORT_FORMAT,
} from './storage';
import { SHARED_ACTIVITIES, completeSharedActivity } from './activities';
import { offerInvitation, acceptInvitation } from './invitations';
import { enterNookAction } from './actions';
import { countJournalMemories, hasJournalMemory } from './chronicle';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { PHOTO_SUBJECTS } from './photography';
import { FISH_SPECIES_IDS } from './fishing';
import { festivalAttendanceKey, SEASONAL_FESTIVALS } from './seasonalRotation';
import { getSeasonForDay } from './time';
import { RESIDENT_ORDER } from './residents';
import { WorldState, ResidentId } from './types';

// ── Fixture machinery ─────────────────────────────────────────────────────

/**
 * A genuine v13-era payload: the fresh world serialized through the REAL
 * production path, re-stamped to schema 13 with the four v14-only fields
 * removed, and npcMemories put back into the CANONICAL record shape (genuine
 * v13 saves predate the WS4.5 compact wire codec).
 */
function makeV13Payload(overrides?: {
  day?: number;
  memories?: Array<Record<string, unknown>>;
  sideFlags?: Record<string, boolean | number | string>;
  npcMemories?: Record<string, unknown>;
  almanac?: Record<string, unknown>;
  chronicle?: Array<Record<string, unknown>>;
  npcBiographies?: Record<string, unknown>;
}): Record<string, unknown> {
  const world = createFreshWorldState();
  const parsed = JSON.parse(serializeWorldState(world)) as Record<string, unknown>;
  const payload: Record<string, unknown> = {
    ...parsed,
    schemaVersion: 13,
    day: overrides?.day ?? 1,
  };
  const day = (overrides?.day ?? 1) as number;
  payload.season = getSeasonForDay(day).season; // SR-9: keep the season consistent (no re-derive warning)
  delete payload.collections;
  delete payload.chronicle;
  delete payload.almanac;
  delete payload.npcBiographies;
  payload.npcMemories = overrides?.npcMemories ?? (world.npcMemories as unknown as Record<string, unknown>);
  if (overrides?.memories) payload.memories = overrides.memories;
  if (overrides?.sideFlags) payload.sideFlags = overrides.sideFlags;
  if (overrides?.almanac) payload.almanac = overrides.almanac;
  if (overrides?.chronicle) payload.chronicle = overrides.chronicle;
  if (overrides?.npcBiographies) payload.npcBiographies = overrides.npcBiographies;
  return payload;
}

function row(id: string, day: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    day,
    phase: 'morning',
    title: `Title for ${id}`,
    summary: `Summary for ${id}.`,
    ...extra,
  };
}

function npcEntry(params: {
  id: string;
  resident: ResidentId;
  createdDay: number;
  importance: number;
  retention: 'permanent' | 'durable' | 'ephemeral';
  tag: string;
}) {
  return createNpcMemoryEntry({
    id: params.id,
    eventId: params.id,
    tag: params.tag,
    category: 'interaction',
    subjectPlayer: true,
    subjectResidents: [params.resident],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: params.createdDay,
    createdMinute: 540,
    importance: params.importance,
    retention: params.retention,
    valence: 'warm',
    emotionalWeight: 55,
  });
}

/**
 * The RC-3 full-scenario staging: a real live visit at the Book Nook, the
 * shared-reading completion actually executed, then the result retrofitted
 * into the pre-v14 legacy shape (single journal container, no lrCompleted_*
 * markers — the flag system did not exist when v13 saves were written).
 */
function stageCompletedV13LegacyShape(): Record<string, unknown> {
  let world = createFreshWorldState();
  world = {
    ...world,
    minuteOfDay: 540,
    flags: { ...world.flags, foundPostcard: true },
    residents: { ...world.residents, nora: { ...world.residents.nora, met: true, trust: 3 } },
    playerRelations: {
      ...world.playerRelations,
      nora: {
        ...world.playerRelations.nora,
        affinity: 60,
        reliability: 40,
        dailyAffinityGained: 0,
        negativeCount: 0,
      },
    },
  };
  const offered = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.ok(offered.ok, 'precondition offer succeeds');
  const accepted = acceptInvitation(offered.world);
  assert.ok(accepted.ok, 'precondition accept succeeds');
  const entered = enterNookAction(accepted.world);
  assert.equal(entered.nextWorld.playerLocation, 'nook_interior', 'player inside Book Nook');
  const completed = completeSharedActivity(entered.nextWorld, 'share_featured_reading');
  assert.ok(completed.ok, 'the v13-era completion really happened');
  const completedWorld = completed.world;
  assert.equal(completedWorld.playerRelations.nora.affinity, 66, '+6 affinity granted exactly once');

  // Retrofit the completed state into the genuine v13 shape.
  const parsed = JSON.parse(serializeWorldState(completedWorld)) as Record<string, unknown>;
  const payload: Record<string, unknown> = {
    ...parsed,
    schemaVersion: 13,
  };
  // v13 had ONE memory container: fold the (runtime-created) chronicle back in.
  const chronicleRows = Array.isArray(parsed.chronicle) ? (parsed.chronicle as Array<Record<string, unknown>>) : [];
  const everydayRows = Array.isArray(parsed.memories) ? (parsed.memories as Array<Record<string, unknown>>) : [];
  payload.memories = [...chronicleRows, ...everydayRows];
  delete payload.chronicle;
  delete payload.collections;
  delete payload.almanac;
  delete payload.npcBiographies;
  payload.npcMemories = completedWorld.npcMemories as unknown as Record<string, unknown>;
  // The v13 era had no lrCompleted_* markers: strip every one (the exploit
  // precondition — completion evidence is the journal row alone).
  const strippedFlags: Record<string, boolean | number | string> = {};
  for (const [k, v] of Object.entries(parsed.sideFlags as Record<string, boolean | number | string>)) {
    if (!k.startsWith('lrCompleted_')) strippedFlags[k] = v;
  }
  payload.sideFlags = strippedFlags;
  assert.equal(
    (payload.memories as Array<Record<string, unknown>>).some((m) => m.id === 'mem_lr_nora_featured_reading'),
    true,
    'precondition: the completion row survives in the v13 journal',
  );
  return payload;
}

// ── 1. Chain integrity & the schema-stamp-last rule ───────────────────────

test('v14 CHAIN: a v13 save migrates to v14 with all four new fields materialized', () => {
  const payload = makeV13Payload({ day: 10 });
  const result = migrateWorldState(payload);
  assert.equal(result.migratedFromVersion, 13, 'the migration actually ran');
  assert.equal(result.state.schemaVersion, CURRENT_SCHEMA_VERSION, 'state lands on the runtime tip');
  // Stage 4 WP-A owns the v14->v15 bump; the chain walks v13 payloads to the new tip.
  assert.equal(CURRENT_SCHEMA_VERSION, 16, 'the runtime tip is v16 (WP-C Pinecone Woodshop)');
  assert.deepEqual(result.state.collections, { photos: [], fish: [] }, 'collections default — manufactures nothing');
  assert.ok(Array.isArray(result.state.chronicle), 'chronicle present');
  assert.deepEqual(result.state.almanac, {}, 'day 1 → no completed years, empty almanac (quiet, not missing)');
  assert.ok(typeof result.state.npcBiographies === 'object', 'biographies present');
  // The starter mem_arrival row re-homes: it lives in the chronicle now and
  // is NOT duplicated in the everyday journal.
  assert.equal(hasJournalMemory(result.state, 'mem_arrival'), true, 'arrival reachable through the two-container read');
  assert.equal(result.state.chronicle.some((m) => m.id === 'mem_arrival'), true, 'mem_arrival re-homed as a real chronicle row');
  assert.equal(result.state.memories.some((m) => m.id === 'mem_arrival'), false, 'no everyday copy remains');
});

// ── 2. Determinism, purity, and crash-retry safety ────────────────────────

test('v14 DETERMINISM: twin migrations are byte-identical and the input is never mutated', () => {
  const payload = makeV13Payload({
    day: 45,
    memories: [
      row('mem_arrival', 1),
      row('mem_lr_nora_featured_reading', 3, { residentId: 'nora' }),
      row('mem_photo_first_gazebo_bell', 4),
      row('mem_garden_share_clara_5', 5),
    ],
    sideFlags: {
      ingredientDiscovered_sun_perch: true,
      needDone_clara_4: true,
      festivalAttended_spring_blossom_festival_y1: true,
    },
  });
  const before = JSON.stringify(payload);
  const out1 = migrateV13ToV14(payload);
  assert.equal(JSON.stringify(payload), before, 'purity: the input object is never mutated (crash-retry safe)');
  const out2 = migrateV13ToV14(JSON.parse(before) as Record<string, unknown>);
  assert.equal(JSON.stringify(out1), JSON.stringify(out2), 'determinism: twin runs are byte-identical');
});

// ── 3. Idempotency / chain-skip: re-loading the migrated save changes nothing ──

test('v14 IDEMPOTENCE: the migrated save re-loads at the same version with no migration warnings, byte-stable', () => {
  const payload = makeV13Payload({
    day: 20,
    memories: [row('mem_arrival', 1), row('mem_lr_clara_morning_pastry', 5, { residentId: 'clara' })],
  });
  const first = migrateWorldState(payload);
  const wire1 = serializeWorldState(first.state);
  const reloaded = migrateWorldState(JSON.parse(wire1) as Record<string, unknown>);
  assert.equal(reloaded.migratedFromVersion, CURRENT_SCHEMA_VERSION, 'same-version load (no re-migration)');
  assert.deepEqual(
    reloaded.warnings.filter((w) => w.includes('MOVE') || w.includes('backfill') || w.includes('pruned')),
    [],
    'no MOVE / backfill / prune notices fire again (chain-skip)',
  );
  assert.equal(serializeWorldState(reloaded.state), wire1, 're-load → re-serialize is byte-stable');
});

// ── 4. RC-3 full scenario: the migration cannot recover the exploit ───────

test('RC-3: a v13 save whose completion evidence survives migrates to a state that REFUSES the re-completion', () => {
  const v13payload = stageCompletedV13LegacyShape();
  const migrated = migrateWorldState(v13payload);
  assert.equal(migrated.warnings.some((w) => w.includes('lrCompleted_* backfill: 1')), true, 'exactly one marker backfilled');

  // Living Depth WP-epsilon: the exploit window is closed at the OFFER layer —
  // the migrated evidence (backfilled lrCompleted_* marker + chronicle row)
  // refuses the re-offer outright.
  const world: WorldState = { ...migrated.state, day: migrated.state.day + 3 };
  const reoffer = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.equal(reoffer.ok, false, 'offer layer refuses migrated completion evidence');
  assert.equal(reoffer.reason, 'already_completed');

  // Defense in depth: the completion-layer guard holds even for a stale frame
  // staged directly through the real accept reducer (offer gate bypassed).
  const staged: WorldState = {
    ...world,
    invitations: {
      active: {
        id: 'inv_share_featured_reading_staged',
        status: 'offered',
        hostId: 'nora',
        activityId: 'share_featured_reading',
        offeredDay: world.day,
        expiresDay: world.day + 1,
        windowStartMinute: 360,
        windowEndMinute: 1290,
      },
      history: world.invitations?.history ?? [],
      lastOfferDayByHost: { ...(world.invitations?.lastOfferDayByHost ?? {}), nora: world.day },
    },
  };
  const accepted = acceptInvitation(staged);
  assert.ok(accepted.ok, 'staged re-invitation accepted');
  const active = accepted.world.invitations.active;
  assert.ok(active, 'staged invitation active');
  const entered: WorldState = {
    ...accepted.world,
    playerLocation: 'nook_interior',
    occupancy: {
      residentId: 'nora',
      location: 'nook_interior',
      stationId: 'staged_station',
      localPos: { x: 0, z: 0 },
      facing: 0,
      invitationId: active.id,
    },
  };

  const retry = completeSharedActivity(entered, 'share_featured_reading');
  assert.equal(retry.ok, false, 're-completion refused after the migration');
  assert.equal(retry.reason, 'already_completed', 'refusal reason is already_completed');
  assert.equal(retry.world.playerRelations.nora.affinity, 66, 'affinity NOT re-granted (still the v13-era +6)');
  assert.equal(retry.world.playerRelations.nora.reliability, 42, 'reliability NOT re-granted');
  assert.equal(
    countJournalMemories(retry.world),
    countJournalMemories(entered),
    'no duplicate memory row in either container',
  );
  assert.equal(
    retry.world.invitations.history.filter((h) => h.activityId === 'share_featured_reading' && h.outcome === 'completed').length,
    1,
    'exactly one completed history row',
  );

  // The refusal survives a full save/load round trip.
  const repersisted = deserializeWorldState(serializeWorldState(retry.world));
  const retryAgain = completeSharedActivity(
    { ...repersisted.state, occupancy: entered.occupancy, activeActivity: entered.activeActivity },
    'share_featured_reading',
  );
  assert.equal(retryAgain.ok, false, 'refusal persists through the production persistence path');
});

test('RC-3: the backfill scans the chronicle POST-MOVE — a memories-only scan would miss re-homed rows', () => {
  // Every SHARED_ACTIVITIES memoryId is chronicle-classified (mem_lr_* / mem_inv_*
  // allow-list families), so after the MOVE the evidence lives in the chronicle.
  // Step 6 must find it there; a keptEveryday-only scan would silently miss it
  // and leave one unintended reward re-grant open.
  const memories: Array<Record<string, unknown>> = [row('mem_arrival', 1)];
  for (const def of Object.values(SHARED_ACTIVITIES)) {
    memories.push(row(def.memoryId, 2 + memories.length, { residentId: def.hostId }));
  }
  const payload = makeV13Payload({ day: 9, memories });
  const result = migrateWorldState(payload);
  for (const def of Object.values(SHARED_ACTIVITIES)) {
    assert.equal(
      result.state.sideFlags[`lrCompleted_${def.id}`],
      true,
      `${def.id}: marker backfilled from the POST-MOVE chronicle evidence`,
    );
    assert.equal(
      result.state.chronicle.some((m) => m.id === def.memoryId),
      true,
      `${def.memoryId}: evidence re-homed into the chronicle`,
    );
    assert.equal(
      result.state.memories.some((m) => m.id === def.memoryId),
      false,
      `${def.memoryId}: the everyday copy moved out (a memories-only scan would find nothing)`,
    );
  }
  assert.equal(
    result.warnings.some((w) => w.includes(`lrCompleted_* backfill: ${Object.keys(SHARED_ACTIVITIES).length}`)),
    true,
    `all ${Object.keys(SHARED_ACTIVITIES).length} markers backfilled`,
  );
});

test('RC-3: no evidence → no marker minted (the migration never invents completion facts)', () => {
  const payload = makeV13Payload({ day: 6, memories: [row('mem_arrival', 1)] });
  const result = migrateWorldState(payload);
  for (const def of Object.values(SHARED_ACTIVITIES)) {
    assert.equal(result.state.sideFlags[`lrCompleted_${def.id}`], undefined, `${def.id}: no invented marker`);
  }
  assert.equal(result.warnings.some((w) => w.includes('lrCompleted_* backfill')), false, 'no backfill notice');
});

// ── 5. Collections backfill (WS3) ─────────────────────────────────────────

test('v14 collections: registry-validated backfill, keep-first dedup, fish union with ingredientDiscovered_*', () => {
  const photoA = PHOTO_SUBJECTS[0].id;
  const photoB = PHOTO_SUBJECTS[1].id;
  const fishA = FISH_SPECIES_IDS[0];
  const fishB = FISH_SPECIES_IDS[1];
  const payload = makeV13Payload({
    day: 7,
    memories: [
      row('mem_arrival', 1),
      row(`mem_photo_first_${photoA}`, 2),
      row(`mem_photo_first_${photoA}`, 3), // duplicate → keep-first, dropped + warned
      row('mem_photo_first_not_a_subject', 4), // unresolvable id → dropped + warned
      row(`mem_fish_first_${fishA}`, 5),
    ],
    sideFlags: { [`ingredientDiscovered_${fishB}`]: true } as Record<string, boolean | number | string>,
  });
  const result = migrateWorldState(payload);
  assert.deepEqual(result.state.collections.photos, [photoA], 'photos: registry rows keep-first (duplicate dropped)');
  assert.deepEqual([...result.state.collections.fish].sort(), [fishA, fishB].sort(), 'fish: journal row ∪ ingredientDiscovered flag');
  assert.equal(
    result.warnings.some((w) => w.includes('collections backfill: 2 unresolvable/evicted-row id(s) skipped')),
    true,
    'both drops warned (duplicate + unresolvable)',
  );
});

test('v14 collections: sorted fish output and registry bounds hold', () => {
  const payload = makeV13Payload({
    day: 7,
    memories: [row('mem_arrival', 1), row(`mem_fish_first_${FISH_SPECIES_IDS[3]}`, 2)],
    sideFlags: {
      [`ingredientDiscovered_${FISH_SPECIES_IDS[4]}`]: true,
      [`ingredientDiscovered_${FISH_SPECIES_IDS[1]}`]: true,
    } as Record<string, boolean | number | string>,
  });
  const result = migrateWorldState(payload);
  assert.deepEqual(
    result.state.collections.fish,
    [...result.state.collections.fish].sort(),
    'fish identity is stored sorted (deterministic wire order)',
  );
  assert.ok(result.state.collections.photos.length <= 15, 'photos ≤ 15 (registry bound)');
  assert.ok(result.state.collections.fish.length <= 5, 'fish ≤ 5 (registry bound)');
});

// ── 6. Almanac backfill (WS4) ─────────────────────────────────────────────

test('v14 almanac: years 1..currentYear-1 backfilled from festival sideFlags; the current year is never fabricated', () => {
  const spring = SEASONAL_FESTIVALS[0];
  const payload = makeV13Payload({
    day: 81, // currentYear = floor(80/40) + 1 = 3
    sideFlags: {
      festivalSpringBlossom: true, // Year-1 legacy permanent flag (F-10 legacy-OR read)
      [festivalAttendanceKey(spring.id, 2)]: true, // Year-2 year-keyed record
    },
  });
  const result = migrateWorldState(payload);
  assert.deepEqual(Object.keys(result.state.almanac).sort(), ['1', '2'], 'years 1 and 2 backfilled; year 3 (current) absent');
  assert.equal(result.state.almanac[1].backfilled, true, 'Year 1 marked backfilled');
  assert.deepEqual(result.state.almanac[1].festivals, [spring.id], 'Year 1 festival read via the legacy flagKey');
  assert.equal(result.state.almanac[2].backfilled, true, 'Year 2 marked backfilled');
  assert.deepEqual(result.state.almanac[2].festivals, [spring.id], 'Year 2 festival read via the year-keyed flag');
  assert.equal(result.state.almanac[1].projectsCompleted, 0, 'pre-v14 per-year deltas genuinely do not exist — 0, not invented');
  assert.equal(result.state.almanac[3], undefined, 'the current year is never emitted');
});

test('v14 almanac: preserve-if-present hand-authored entries survive; empty years are quiet', () => {
  const payload = makeV13Payload({
    day: 81,
    almanac: {
      1: { year: 1, backfilled: true, festivals: ['summer_solstice_gathering'], projectsCompleted: 2 },
    },
  });
  const result = migrateWorldState(payload);
  assert.equal(result.state.almanac[1].projectsCompleted, 2, 'hand-authored entry preserved');
  assert.deepEqual(result.state.almanac[1].festivals, ['summer_solstice_gathering'], 'hand-authored festivals preserved');
  assert.equal(result.state.almanac[2].backfilled, true, 'the missing year still backfills');
  assert.deepEqual(result.state.almanac[2].festivals, [], 'empty year is quiet (empty list), not missing');
});

// ── 7. Chronicle MOVE mechanics (WS4) ─────────────────────────────────────

test('v14 chronicle MOVE: classification, day-ascending re-home, malformed rows drop+warn, duplicate ids collapse', () => {
  const payload = makeV13Payload({
    day: 12,
    memories: [
      row('mem_lr_nora_featured_reading', 3, { residentId: 'nora' }), // allow-list → MOVE
      row('mem_garden_share_clara_2', 2), // deny-list → stays everyday
      row('mem_arrival', 1), // allow-list (exact lore id) → MOVE
      row('mem_teatable_clara_2', 2), // allow-list → MOVE
      { garbage: true }, // malformed → dropped + warned
      row('mem_lr_nora_featured_reading', 3, { residentId: 'nora' }), // duplicate id → collapsed
      row('mem_pond_skip_dusk', 4), // deny-list exact → stays everyday
    ],
  });
  const result = migrateWorldState(payload);
  const chronicleIds = result.state.chronicle.map((m) => m.id);
  assert.deepEqual(chronicleIds, ['mem_arrival', 'mem_teatable_clara_2', 'mem_lr_nora_featured_reading'], 'chronicle day-ascending (1, 2, 3), duplicates collapsed');
  const everydayIds = result.state.memories.map((m) => m.id).sort();
  assert.deepEqual(everydayIds, ['mem_garden_share_clara_2', 'mem_pond_skip_dusk'], 'deny-list rows stay everyday');
  assert.equal(
    result.warnings.some((w) => w.includes('malformed journal row dropped')),
    true,
    'the malformed drop is warned',
  );
  assert.equal(result.warnings.filter((w) => w.startsWith('chronicle MOVE:')).length, 1, 'exactly one MOVE summary notice');
});

test('v14 chronicle MOVE: preserve-if-present chronicle rows merge with duplicate suppression', () => {
  const payload = makeV13Payload({
    day: 12,
    memories: [row('mem_arrival', 1), row('mem_fish_first_silver_dace', 2)],
    chronicle: [row('mem_arrival', 1)], // hand-authored duplicate of a journal row
  });
  const result = migrateWorldState(payload);
  const chronicleIds = result.state.chronicle.map((m) => m.id);
  assert.equal(chronicleIds.filter((id) => id === 'mem_arrival').length, 1, 'cross-container duplicate collapses to one row');
  assert.equal(chronicleIds.includes('mem_fish_first_silver_dace'), true, 'journal-side row still re-homes');
});

test('v14 chronicle MOVE: a duplicate journal id collapse is warned, never silent (doc 03 §7 posture)', () => {
  const payload = makeV13Payload({
    day: 12,
    memories: [row('mem_arrival', 1), row('mem_photo_first_gazebo_bell', 2), row('mem_photo_first_gazebo_bell', 3)],
  });
  const result = migrateWorldState(payload);
  assert.equal(
    result.warnings.some((w) => w.includes('1 duplicate journal row id(s) collapsed keep-first')),
    true,
    'the duplicate drop is warned with the exact count',
  );
  assert.equal(result.state.chronicle.filter((m) => m.id === 'mem_photo_first_gazebo_bell').length, 1, 'keep-first collapse still holds');
});

test('RC-3: raw hand-authored chronicle ids are completion evidence even when the row is malformed (no re-grant hole)', () => {
  // A hand-edited v13.5 payload with a MALFORMED lr row (missing title):
  // sanitizeChronicleRow drops it, so the chronicle array never carries it —
  // but the raw id is still evidence, and the backfill must see it.
  const payload = makeV13Payload({
    day: 9,
    memories: [row('mem_arrival', 1)],
    chronicle: [{ id: 'mem_lr_nora_featured_reading', day: 3 }], // malformed: no title/summary
  });
  const result = migrateWorldState(payload);
  assert.equal(
    result.state.sideFlags['lrCompleted_share_featured_reading'],
    true,
    'the marker is backfilled from the raw malformed row id',
  );
  assert.equal(
    result.state.chronicle.some((m) => m.id === 'mem_lr_nora_featured_reading'),
    false,
    'the malformed row itself is still dropped (shape validation intact)',
  );
});

// ── 8. NPC biographies fold (WS5) ─────────────────────────────────────────

test('v14 npcBiographies: durable/permanent rows (importance ≥ 2) fold with backfilled provenance; everyday rows never fold', () => {
  const payload = makeV13Payload({
    day: 15,
    npcMemories: (() => {
      const record: Record<string, unknown> = {};
      for (const id of RESIDENT_ORDER) record[id] = [];
      record['clara'] = [
        npcEntry({ id: 'ev_a', resident: 'clara', createdDay: 5, importance: 2, retention: 'permanent', tag: 'tea_shared' }),
        npcEntry({ id: 'ev_b', resident: 'clara', createdDay: 2, importance: 3, retention: 'durable', tag: 'gift_received' }),
        npcEntry({ id: 'ev_c', resident: 'clara', createdDay: 1, importance: 1, retention: 'ephemeral', tag: 'chat' }),
      ];
      record['arthur'] = [
        npcEntry({ id: 'ev_d', resident: 'arthur', createdDay: 4, importance: 2, retention: 'ephemeral', tag: 'workbench_chat' }),
      ];
      return record;
    })(),
  });
  const result = migrateWorldState(payload);
  const clara = result.state.npcBiographies.clara;
  assert.ok(clara, 'clara biography folded');
  assert.equal(clara.backfilled, true, 'pre-v14 provenance disclosed');
  assert.equal(clara.firstMetDay, 2, 'firstMetDay folds from the earliest surviving row (recoverable v13 fact — preserved)');
  assert.equal(clara.lastNotableDay, 5, 'lastNotableDay folds from the latest surviving row');
  assert.deepEqual([...clara.notableTags].sort(), ['gift_received', 'tea_shared'], 'surviving tags folded; the importance-1 row never contributes');
  assert.equal(result.state.npcBiographies.arthur, undefined, 'ephemeral retention does not fold (durable/permanent only)');
});

// ── 9. WS6 one-time sideFlags prune (runtime ≡ migration pin) ─────────────

test('v14 sideFlags prune: only the two approved families, only entryDay < world.day; dailyLettersRead untouched', () => {
  const sideFlags = {
    needDone_clara_4: true, // stale → pruned
    gardenShare_arthur_9: true, // stale → pruned
    needDone_clara_8: false, // stale (value irrelevant) → pruned
    needDone_mina_11: true, // future → kept
    needDone_weird: true, // malformed (no day suffix) → kept
    gardenShare_rowan_x: 'note', // malformed suffix → kept
    needDone_rowan_10: true, // entryDay === world.day → kept
    lrCompleted_share_featured_reading: true, // permanent family → kept
    festivalAttended_spring_blossom_festival_y1: true, // festival-year family → kept
    dailyLettersReadIsNotASideFlagFamily: true, // unrelated key → kept
  };
  const payload = makeV13Payload({
    day: 10,
    sideFlags,
    memories: [row('mem_arrival', 1)],
  });
  payload.dailyLettersRead = [1, 2, 4];
  const result = migrateWorldState(payload);

  // Runtime ≡ migration: the migration prune is EXACTLY the shared helper.
  const helperResult = pruneDayScopedSideFlags(sideFlags, 10);
  assert.deepEqual(result.state.sideFlags, helperResult.record, 'migration prune ≡ pruneDayScopedSideFlags (cannot drift)');

  assert.equal(result.state.sideFlags['needDone_clara_4'], undefined, 'stale needDone pruned');
  assert.equal(result.state.sideFlags['gardenShare_arthur_9'], undefined, 'stale gardenShare pruned');
  assert.equal(result.state.sideFlags['needDone_mina_11'], true, 'future-dated key preserved');
  assert.equal(result.state.sideFlags['needDone_rowan_10'], true, 'today-dated key preserved');
  assert.equal(result.state.sideFlags['needDone_weird'], true, 'malformed key preserved untouched');
  assert.equal(result.state.sideFlags['gardenShare_rowan_x'], 'note', 'malformed-suffix key preserved untouched');
  assert.equal(result.state.sideFlags['lrCompleted_share_featured_reading'], true, 'permanent marker never pruned');
  assert.equal(result.state.sideFlags['festivalAttended_spring_blossom_festival_y1'], true, 'festival-year key preserved');
  assert.deepEqual(result.state.dailyLettersRead, [1, 2, 4], 'dailyLettersRead is structurally untouched by the migration');

  const prunedSorted = [...helperResult.prunedKeys].sort();
  assert.deepEqual(prunedSorted, ['gardenShare_arthur_9', 'needDone_clara_4', 'needDone_clara_8'], 'exactly the three stale keys');
  assert.equal(
    result.warnings.some((w) => w.includes('pruned 3 stale day-keyed sideFlag(s)')),
    true,
    'the prune is observable with the exact count',
  );
});

// ── 10. Warnings plumbing ─────────────────────────────────────────────────

test('v14 warnings: a clean v13 save emits exactly the designed MOVE notice and nothing else', () => {
  const payload = makeV13Payload({ day: 3 });
  const result = migrateWorldState(payload);
  assert.equal(result.warnings.filter((w) => w.includes('chronicle MOVE')).length, 1, 'exactly the designed MOVE notice');
  assert.equal(result.warnings.filter((w) => !w.includes('chronicle MOVE')).length, 0, 'no repair warnings on a healthy save');
});

// ── 11. Export/Import round-trip at v14 ───────────────────────────────────

test('v14 EXPORT/IMPORT: a migrated v13 save round-trips through the save envelope, and a v13 envelope imports with migration', () => {
  const payload = makeV13Payload({
    day: 12,
    memories: [row('mem_arrival', 1), row('mem_lr_barnaby_quiet_repair', 5, { residentId: 'barnaby' })],
  });
  const migrated = migrateWorldState(payload);

  // 11a. The migrated state exports and re-imports cleanly (same version).
  const envelope = exportWorldSaveEnvelope(migrated.state, '2026-01-01T00:00:00.000Z');
  const inspection = inspectSaveImportPayload(envelope);
  assert.equal(inspection.ok, true, 'envelope import accepted');
  if (inspection.ok) {
    assert.deepEqual(inspection.state, migrated.state, 'round trip preserves the migrated state exactly');
    assert.equal(inspection.migratedFromVersion, CURRENT_SCHEMA_VERSION, 'same-version re-import');
  }

  // 11b. A hand-built v13 envelope (the export of a v13-era runtime) imports
  // WITH the migration applied and reports migratedFromVersion 13.
  const v13Envelope = JSON.stringify({
    format: SAVE_EXPORT_FORMAT,
    exportedAt: '2025-01-01T00:00:00.000Z',
    schemaVersion: 13,
    day: 12,
    season: getSeasonForDay(12).season,
    world: payload,
  });
  const v13Inspection = inspectSaveImportPayload(v13Envelope);
  assert.equal(v13Inspection.ok, true, 'v13 envelope import accepted');
  if (v13Inspection.ok) {
    assert.equal(v13Inspection.migratedFromVersion, 13, 'the import reports the real migration source version');
    assert.equal(v13Inspection.state.schemaVersion, CURRENT_SCHEMA_VERSION, 'imported state lands on v14');
    assert.equal(v13Inspection.state.chronicle.some((m) => m.id === 'mem_lr_barnaby_quiet_repair'), true, 'MOVE applied through import');
    assert.equal(v13Inspection.state.sideFlags['lrCompleted_share_quiet_repair'], true, 'RC-3 backfill applied through import');
    assert.deepEqual(v13Inspection.state.collections, { photos: [], fish: [] }, 'v14 fields materialized through import');
  }
});
