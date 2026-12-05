// src/game/migration-v15.test.ts
//
// Stage 4 WP-A — v14→v15 migration integrity battery.
//
// Spec of record: download/stage4-implementation/02-wp-a-investigation-design-and-schema-proposal.md
// §6 (the schema decision) + §5.10 testing plan; protocol discipline per
// docs/architecture/master-architecture/07 §2 (10-step schema-bump protocol).
// Mirrors the Stage 2 v13→v14 battery (migration-v14.test.ts) fixture style:
// genuine payloads through the REAL production serialization path.
//
// Pins: A6 (round-trip, idempotence, double-apply, future-version refusal,
// fresh ≡ migrated shapes) + review finding 5 (sanitizer absence semantics +
// the shared clamp) + the migrations-guard chain contiguity at tip 15.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SCHEMA_VERSION,
  migrateV14ToV15,
  migrateWorldState,
} from './migrations';
import {
  createFreshWorldState,
  serializeWorldState,
  deserializeWorldState,
  exportWorldSaveEnvelope,
  inspectSaveImportPayload,
} from './storage';
import {
  applyPursuitWitness,
  createInitialResidentPursuits,
  evaluatePursuitStageTurns,
} from './residentPursuits';
import { buildResidentDialogue } from './narrative';
import { RESIDENT_ORDER } from './residents';
import { getSeasonForDay } from './time';
import type { WorldState } from './types';

// ── Fixture machinery ─────────────────────────────────────────────────────

/**
 * A genuine v14-era payload: the fresh world serialized through the REAL
 * production path, re-stamped to schema 14 with the v15-only field removed.
 */
function makeV14Payload(overrides?: {
  day?: number;
  residentPursuits?: Record<string, unknown>;
}): Record<string, unknown> {
  const world = createFreshWorldState();
  const day = overrides?.day ?? 1;
  const parsed = JSON.parse(serializeWorldState(world)) as Record<string, unknown>;
  const payload: Record<string, unknown> = {
    ...parsed,
    schemaVersion: 14,
    day,
  };
  payload.season = getSeasonForDay(day).season; // SR-9: keep the season consistent
  delete payload.residentPursuits;
  if (overrides?.residentPursuits) payload.residentPursuits = overrides.residentPursuits;
  return payload;
}

// ===========================================================================
// Backfill
// ===========================================================================

test('WP-A migration: v14 → v15 backfills all ten residents at stage 0, stageStartedDay = max(1, saveDay)', () => {
  const warnings: string[] = [];
  const out = migrateV14ToV15(makeV14Payload({ day: 23 }), warnings);
  assert.equal(out.schemaVersion, 15);
  const pursuits = out.residentPursuits as Record<string, { stage: number; stageStartedDay: number }>;
  for (const id of RESIDENT_ORDER) {
    assert.ok(pursuits[id], `${id} backfilled`);
    assert.equal(pursuits[id].stage, 0);
    assert.equal(pursuits[id].stageStartedDay, 23, 'the save day is the honest chapter start');
  }
  assert.ok(
    warnings.some((w) => w.startsWith('residentPursuits backfill')),
    'the backfill warns (never silent)',
  );
});

test('WP-A migration: a day-1 save clamps to stageStartedDay 1; no fabricated history', () => {
  const out = migrateV14ToV15(makeV14Payload({ day: 1 }), []);
  const pursuits = out.residentPursuits as Record<string, { stageStartedDay: number }>;
  assert.equal(pursuits.clara.stageStartedDay, 1);
});

test('WP-A migration: preserve-if-present — a record-shaped residentPursuits rides through untouched', () => {
  const hand = {
    pip: { stage: 1, stageStartedDay: 41, beatWitnessedDay: 42 },
  };
  const warnings: string[] = [];
  const out = migrateV14ToV15(makeV14Payload({ residentPursuits: hand }), warnings);
  assert.deepEqual(out.residentPursuits, hand, 'preserve-if-present (sanitizer clamps later)');
  assert.equal(
    warnings.some((w) => w.startsWith('residentPursuits backfill')),
    false,
    'no backfill warning when the field is present',
  );
});

// ===========================================================================
// Full-chain + sanitizer semantics (review finding 5)
// ===========================================================================

test('WP-A migration: the full chain lands a v14 payload on the v15 tip with the field sanitized', () => {
  const result = migrateWorldState(makeV14Payload({ day: 42 }));
  assert.equal(result.state.schemaVersion, CURRENT_SCHEMA_VERSION, 'state lands on the runtime tip');
  assert.equal(CURRENT_SCHEMA_VERSION, 16, 'the runtime tip is v16 (WP-C Pinecone Woodshop)');
  for (const id of RESIDENT_ORDER) {
    assert.equal(result.state.residentPursuits[id]?.stage, 0);
    assert.equal(result.state.residentPursuits[id]?.stageStartedDay, 42);
  }
});

test('WP-A R1 finding 5: absence is legal — the sanitizer returns {} silently; no warnings, no fabrication', () => {
  const payload = makeV14Payload({ day: 5 });
  // Simulate a hand-authored v15 payload missing the field entirely.
  const v15Missing = { ...payload, schemaVersion: 15 };
  const result = migrateWorldState(v15Missing);
  assert.deepEqual(result.state.residentPursuits, {}, 'absence → {} (the evaluator default covers it)');
  assert.equal(
    result.warnings.some((w) => w.startsWith('residentPursuits')),
    false,
    'absence is not a warning-worthy anomaly',
  );
});

test('WP-A sanitizer: malformed and out-of-range entries clamp to registry-valid values, unknown keys drop', () => {
  const payload = makeV14Payload({ day: 7 });
  payload.schemaVersion = 15;
  payload.residentPursuits = {
    pip: { stage: 9, stageStartedDay: -3, beatWitnessedDay: 0 }, // clamps: stage 2, day 1, beat dropped
    clara: 'garbage', // malformed → dropped
    not_a_resident: { stage: 1, stageStartedDay: 2 }, // unknown key → dropped
    mina: { stage: 1.7, stageStartedDay: 3.9 }, // floors: stage 1, day 3
  };
  const result = migrateWorldState(payload);
  const p = result.state.residentPursuits;
  assert.deepEqual(p.pip, { stage: 2, stageStartedDay: 1 }, 'clamped to registry-valid values');
  assert.equal(p.clara, undefined, 'malformed entry dropped');
  assert.equal((p as Record<string, unknown>)['not_a_resident'], undefined, 'unknown key dropped');
  assert.deepEqual(p.mina, { stage: 1, stageStartedDay: 3 });
  assert.ok(
    result.warnings.some((w) => w.includes('residentPursuits: 1 unknown resident key')),
    'unknown-key drop warns',
  );
});

// ===========================================================================
// Fresh ≡ migrated shape identity (A6)
// ===========================================================================

test('WP-A A6: fresh worlds and migrated saves carry identical pursuit state shapes', () => {
  const fresh = createFreshWorldState();
  const migrated = migrateWorldState(makeV14Payload({ day: 1 })).state;
  for (const id of RESIDENT_ORDER) {
    assert.deepEqual(
      fresh.residentPursuits[id],
      migrated.residentPursuits[id],
      `${id}: fresh ≡ migrated at day 1`,
    );
    assert.deepEqual(fresh.residentPursuits[id], { stage: 0, stageStartedDay: 1 });
  }
});

// ===========================================================================
// Round-trip / idempotence / double-apply / future refusal (A6, Stage 2 protocol)
// ===========================================================================

test('WP-A A6: serialize → deserialize round-trip preserves the pursuit record byte-stably', () => {
  const world = createFreshWorldState();
  const wire = serializeWorldState(world);
  const back = deserializeWorldState(wire);
  assert.deepEqual(back.state.residentPursuits, world.residentPursuits);
  assert.equal(back.migratedFromVersion, CURRENT_SCHEMA_VERSION, 'same-version load (no re-migration)');
});

test('WP-A A6: double-apply — running the chain on an already-v15 payload is byte-stable', () => {
  const first = migrateWorldState(makeV14Payload({ day: 30 })).state;
  const wire1 = serializeWorldState(first);
  const second = migrateWorldState(JSON.parse(wire1) as Record<string, unknown>).state;
  assert.equal(serializeWorldState(second), wire1, 'double migration is a no-op on the wire');
});

test('WP-A A6: export/import envelope carries the pursuit record', () => {
  const world = createFreshWorldState();
  const envelope = exportWorldSaveEnvelope(world);
  const inspection = inspectSaveImportPayload(envelope);
  assert.ok(inspection.ok, 'the envelope imports');
  const imported = migrateWorldState(JSON.parse(envelope).payload).state;
  assert.deepEqual(imported.residentPursuits, world.residentPursuits);
});

test('WP-A A6: future-version payloads are still refused conservatively', () => {
  const future = JSON.parse(serializeWorldState(createFreshWorldState())) as Record<string, unknown>;
  future.schemaVersion = CURRENT_SCHEMA_VERSION + 3;
  const result = migrateWorldState(future);
  assert.ok(
    result.warnings.some((w) => w.includes('newer than runtime')),
    'the conservative future-version refusal is unchanged',
  );
});

test('WP-A guard: the migration chain is contiguous through the v15 tip (migrations-guard companion)', () => {
  // The guard test itself derives the chain; this pin documents the intent:
  // a from=14 step MUST exist (the guard fails the suite otherwise).
  const v14 = makeV14Payload({ day: 3 });
  const result = migrateWorldState(v14);
  assert.equal(result.migratedFromVersion, 14);
  // WP-C owns the v15 -> v16 tip; the chain passes through it additively.
  assert.equal(result.state.schemaVersion, 16);
});

// ===========================================================================
// Implementation-review findings 5 + 6 — sanitizer beat symmetry + row round-trip
// ===========================================================================

test('WP-A (review finding 5): a hand-authored STALE beat (older than stageStartedDay) drops in the sanitizer', () => {
  const payload = makeV14Payload({ day: 50 });
  payload.schemaVersion = 15;
  payload.residentPursuits = {
    pip: { stage: 1, stageStartedDay: 41, beatWitnessedDay: 3 }, // stale beat → dropped
    sora: { stage: 1, stageStartedDay: 41, beatWitnessedDay: 44 }, // fresh beat → kept
  };
  const result = migrateWorldState(payload);
  assert.deepEqual(result.state.residentPursuits.pip, { stage: 1, stageStartedDay: 41 }, 'stale beat dropped');
  assert.deepEqual(result.state.residentPursuits.sora, { stage: 1, stageStartedDay: 41, beatWitnessedDay: 44 }, 'valid beat kept');
});

test('WP-A (review finding 6): a post-turn save round-trips and the echo still fires after reload', () => {
  // Real seam turn → serialize (compact L1 wire) → deserialize → the echo
  // topic is eligible and surfaces for the speaker.
  const fresh = createFreshWorldState();
  const witnessed = applyPursuitWitness(createInitialResidentPursuits(40), 'arthur', 40);
  // Fixture: quiet Arthur's higher-band topics (quest band 100+ legitimately
  // outranks the event_reaction echo) — the documented fixture discipline.
  const quietFlags = {
    ...fresh.flags,
    heardBellMystery: true,
    foundPostcard: true,
    deliveredPostcard: true,
    bellRestored: true,
    claraArthurReconciled: true,
  };
  const worldAt40: WorldState = { ...fresh, day: 40, season: getSeasonForDay(40).season, flags: quietFlags, residentPursuits: witnessed };
  const seam = evaluatePursuitStageTurns(
    {
      day: 40,
      residentPursuits: witnessed,
      npcMemories: worldAt40.npcMemories,
      npcBiographies: worldAt40.npcBiographies,
      memories: worldAt40.memories,
      chronicle: worldAt40.chronicle,
    },
    41,
  );
  const world41: WorldState = {
    ...worldAt40,
    day: 41,
    season: getSeasonForDay(41).season,
    residentPursuits: seam.residentPursuits,
    npcMemories: seam.npcMemories,
    npcBiographies: seam.npcBiographies,
    memories: seam.memories,
    chronicle: seam.chronicle,
  };
  const wire = serializeWorldState(world41);
  const reloaded = deserializeWorldState(wire).state;
  assert.equal(reloaded.residentPursuits.arthur?.stage, 1, 'the pursuit record rides the wire');
  const row = reloaded.npcMemories.arthur.find((m) => m.tag === 'pursuit_arthur_stage_1');
  assert.ok(row, 'the echo-gate row survives the compact codec');
  assert.equal(row.importance, 5);
  assert.equal(row.retention, 'permanent');
  assert.equal(row.mentionedToPlayer, false, 'the row is still unmentioned after reload');
  const session = buildResidentDialogue('arthur', reloaded, 'afternoon');
  assert.equal(session.topicId, 'everyday_pursuit_arthur_stage_1', 'the echo surfaces after a real save/reload');
});
