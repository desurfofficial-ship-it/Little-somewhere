// src/game/residentPursuits.test.ts
//
// Stage 4 WP-A — Year 2+ resident pursuit chapters: behavioral contract
// battery.
//
// Spec of record: download/stage4-implementation/02-wp-a-investigation-design-and-schema-proposal.md
// §5.9 acceptance criteria A1–A5 + §5.10 testing plan (incl. review findings
// 1–6 pins). All writers are the REAL production paths (advanceToNextDay,
// applyDialogueChoice, createNpcMemoryEntry, appendJournalMemoryRow).
//
// A1 no turn before day 41 (Year-2 gate) — fresh day-1 AND migrated mid-Year-1
// A2 never-punish: unwitnessed stages hold indefinitely; no decay/expiry
// A3 People-card line: met residents, qualitative, no numbers
// A4 echo gate key contract (tag shape); cap-pressure honest guarantee
// A4b witness semantics: talk ✓ / shared-activity ✓ / gift ✗ / mail ✗
// A4c no pursuit_ tag ever reaches notableTags or the biography line
// A5 chronicle: exactly one mem_pursuit_ row per turn, classified, dedupe-safe

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PURSUIT_STAGE_INDEX,
  PURSUITS,
  applyPursuitWitness,
  createInitialResidentPursuits,
  derivePursuitLine,
  evaluatePursuitStageTurns,
} from './residentPursuits';
import { createFreshWorldState, advanceToNextDay, computeWorldSaveRevision } from './storage';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { RESIDENT_ORDER } from './residents';
import { buildResidentDialogue } from './narrative';
import {
  applyDialogueChoice,
  giveInventoryItemAction,
  witnessSharedActivityCompletion,
} from './actions';
import { replyToLetterAction } from './mail';
import { offerInvitation, acceptInvitation } from './invitations';
import { enterNookAction } from './actions';
import { completeSharedActivity } from './activities';
import { migrateWorldState } from './migrations';
import { getSeasonForDay, NEXT_DAY_WAKE_MINUTE } from './time';
import { ResidentId, WorldState } from './types';

// ── Helpers ───────────────────────────────────────────────────────────────

const SEASON_CADENCE = RESIDENT_ORDER.filter((id) => PURSUITS[id].cadence === 'season');
const YEAR_CADENCE = RESIDENT_ORDER.filter((id) => PURSUITS[id].cadence === 'year');

/** A pursuit record one boundary before its first eligible turn at day `at`. */
function stageRecord(cadence: 'season' | 'year', startedDay: number, witnessedDay?: number) {
  return {
    stage: 0,
    stageStartedDay: startedDay,
    ...(witnessedDay !== undefined ? { beatWitnessedDay: witnessedDay } : {}),
  };
}

function emptyWorldShaped() {
  return createFreshWorldState();
}

// ===========================================================================
// Registry integrity (design §5.10)
// ===========================================================================

test('WP-A registry: exactly ten authored pursuits, one per resident, three stages each', () => {
  assert.equal(Object.keys(PURSUITS).length, RESIDENT_ORDER.length);
  for (const id of RESIDENT_ORDER) {
    const def = PURSUITS[id];
    assert.ok(def, `missing pursuit def for ${id}`);
    assert.ok(def.id.startsWith(`${id}_`), `def id ${def.id} must be namespaced by resident`);
    assert.ok(def.cadence === 'season' || def.cadence === 'year');
    assert.equal(def.stages.length, 3, `${id} must author exactly three stages`);
    assert.ok(def.stages[0].label.length > 0, `${id} stage 0 needs a People-card label`);
    for (const s of [1, 2]) {
      const stage = def.stages[s];
      assert.ok(stage.label.length > 0, `${id} stage ${s} needs a label`);
      assert.ok(stage.milestoneTitle && stage.milestoneTitle.length > 0, `${id} stage ${s} needs a chronicle title`);
      assert.ok(stage.milestoneSummary && stage.milestoneSummary.length > 0, `${id} stage ${s} needs a chronicle summary`);
    }
  }
  const defIds = RESIDENT_ORDER.map((id) => PURSUITS[id].id);
  assert.equal(new Set(defIds).size, defIds.length, 'pursuit def ids must be unique');
  // Cadence mix mirrors the design table (§7): 3 season + 7 year.
  assert.equal(SEASON_CADENCE.length, 3);
  assert.equal(YEAR_CADENCE.length, 7);
});

test('WP-A copy discipline: zero hyphens or dashes in every player-facing pursuit string', () => {
  for (const id of RESIDENT_ORDER) {
    for (const stage of PURSUITS[id].stages) {
      assert.ok(!/-|—|–/.test(stage.label), `hyphen in label for ${id}: ${stage.label}`);
      if (stage.milestoneTitle) assert.ok(!/-|—|–/.test(stage.milestoneTitle), `hyphen in title for ${id}`);
      if (stage.milestoneSummary) assert.ok(!/-|—|–/.test(stage.milestoneSummary), `hyphen in summary for ${id}`);
    }
  }
});

// ===========================================================================
// Turn condition matrix (A1 + D4)
// ===========================================================================

test('WP-A A1: NO stage turn can fire before day 41 — season cadence, witnessed, boundary crossed', () => {
  // Season cadence, stage began day 1, witnessed day 1; the season boundary
  // at day 11 crosses the period index, but Year-1 gate blocks it.
  const world = emptyWorldShaped();
  const pursuits = createInitialResidentPursuits(1);
  const witnessed = applyPursuitWitness(pursuits, 'arthur', 1);
  const seam = evaluatePursuitStageTurns(
    { day: 10, residentPursuits: witnessed, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    11,
  );
  assert.equal(seam.turns.length, 0, 'Year-1 season boundary must not turn');
  // Same shape migrated mid-Year-1 (stageStartedDay 23): boundary 30→31 in Year 1 blocked too.
  const midYear = applyPursuitWitness({ arthur: stageRecord('season', 23, 24) }, 'arthur', 30);
  const seam2 = evaluatePursuitStageTurns(
    { day: 30, residentPursuits: midYear, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    31,
  );
  assert.equal(seam2.turns.length, 0, 'migrated mid-Year-1 saves must not turn inside Year 1');
});

test('WP-A A1: season cadence turns at the first Year-2 season boundary when witnessed', () => {
  const world = emptyWorldShaped();
  // Migrated at day 40 (Year 1 end): stageStartedDay 40; witnessed during the stage.
  const witnessed = applyPursuitWitness(createInitialResidentPursuits(40), 'arthur', 40);
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessed, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  const turn = seam.turns.find((t) => t.residentId === 'arthur');
  assert.ok(turn, 'arthur (season cadence) must turn at day 40 → 41');
  assert.equal(turn.stage, 1);
  assert.equal(turn.tag, 'pursuit_arthur_stage_1');
  assert.equal(seam.residentPursuits.arthur?.stage, 1);
  assert.equal(seam.residentPursuits.arthur?.stageStartedDay, 41);
  assert.equal(seam.residentPursuits.arthur?.beatWitnessedDay, undefined, 'witness resets with the new stage');
});

test('WP-A A1: year cadence turns at the year boundary only (not at season boundaries)', () => {
  const world = emptyWorldShaped();
  // Year cadence (pip) already at stage 1 (turned at the year-2 boundary);
  // the stage began day 41 and carries a witnessed beat from day 42.
  const pursuits: WorldState['residentPursuits'] = { pip: { stage: 1, stageStartedDay: 41, beatWitnessedDay: 42 } };
  // Season boundary 49 → 50 crosses the 10-day index but NOT the 40-day index.
  const seamSeason = evaluatePursuitStageTurns(
    { day: 49, residentPursuits: pursuits, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    50,
  );
  assert.equal(seamSeason.turns.length, 0, 'year cadence must not turn at a season boundary');
  // Year boundary 80 → 81 crosses the 40-day index (year 2 → year 3):
  // periodIndex(81) = floor(80/40) = 2 > periodIndex(41) = floor(40/40) = 1.
  const seamYear = evaluatePursuitStageTurns(
    { day: 80, residentPursuits: pursuits, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    81,
  );
  const turn = seamYear.turns.find((t) => t.residentId === 'pip');
  assert.ok(turn, 'pip (year cadence) must turn at the year boundary');
  assert.equal(turn.stage, 2);
});

test('WP-A A1/A2: an unwitnessed stage NEVER turns, and holds without decay', () => {
  const world = emptyWorldShaped();
  const pursuits: WorldState['residentPursuits'] = { arthur: stageRecord('season', 40) }; // no beat
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: pursuits, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  assert.equal(seam.turns.length, 0, 'presence, never absence (Principle B)');

  // Three-year absence simulation: unwitnessed stage holds unchanged, no
  // state regression, no expiry, no deadline (A2).
  let state: WorldState['residentPursuits'] = pursuits;
  for (let day = 40; day < 40 + 120; day++) {
    const seamDay = evaluatePursuitStageTurns(
      { day, residentPursuits: state, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
      day + 1,
    );
    state = seamDay.residentPursuits;
    assert.equal(seamDay.turns.length, 0);
  }
  assert.equal(state.arthur?.stage, 0);
  assert.equal(state.arthur?.stageStartedDay, 40, 'stageStartedDay never decreases or drifts');
});

test('WP-A D4: a stale beat from a PREVIOUS stage must not advance the new stage', () => {
  const world = emptyWorldShaped();
  // Stage 1 began day 41; the beat is stale (from stage 0, day 40).
  const pursuits = { arthur: stageRecord('season', 41, 40) };
  const seam = evaluatePursuitStageTurns(
    { day: 50, residentPursuits: pursuits, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    51,
  );
  assert.equal(seam.turns.length, 0, 'beat < stageStartedDay must not count');
});

test('WP-A Principle A: the final stage is ongoing practice — it never turns again (no cliff)', () => {
  const world = emptyWorldShaped();
  const pursuits = {
    arthur: { stage: MAX_PURSUIT_STAGE_INDEX, stageStartedDay: 41, beatWitnessedDay: 60 },
    pip: { stage: MAX_PURSUIT_STAGE_INDEX, stageStartedDay: 41, beatWitnessedDay: 60 },
  };
  const seam = evaluatePursuitStageTurns(
    { day: 80, residentPursuits: pursuits, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    81,
  );
  assert.equal(seam.turns.length, 0, 'stage 2 is the last stage; no completion cliff');
  assert.equal(seam.residentPursuits.arthur?.stage, 2);
});

// ===========================================================================
// Witness hook (A4b unit half)
// ===========================================================================

test('WP-A applyPursuitWitness: pure, idempotent within a day, absent-entry clamp mirrors the migrator', () => {
  const record = createInitialResidentPursuits(7);
  const witnessed = applyPursuitWitness(record, 'clara', 9);
  assert.notEqual(witnessed, record, 'returns a NEW record when the beat changes');
  assert.equal(record.clara?.beatWitnessedDay, undefined, 'input record never mutated');
  assert.equal(witnessed.clara?.beatWitnessedDay, 9);
  assert.equal(witnessed.clara?.stage, 0);
  assert.equal(witnessed.clara?.stageStartedDay, 7, 'existing entry keeps its own stageStartedDay');

  // Idempotent within the same day: SAME reference, no double stamp.
  const again = applyPursuitWitness(witnessed, 'clara', 9);
  assert.equal(again, witnessed, 'same-day re-witness returns the same record');

  // A later day updates the beat (the CURRENT stage's latest talk wins).
  const later = applyPursuitWitness(witnessed, 'clara', 12);
  assert.equal(later.clara?.beatWitnessedDay, 12);

  // Absent entry: created with the shared clamp (stageStartedDay = the day),
  // so witnessing on day N and evaluating at the N → N+1 seam matches the
  // migrated shape exactly (review finding 5, one rule on both sides).
  const absent: WorldState['residentPursuits'] = {};
  const created = applyPursuitWitness(absent, 'jun', 42);
  assert.deepEqual(created.jun, { stage: 0, stageStartedDay: 42, beatWitnessedDay: 42 });
});

// ===========================================================================
// Echo gate key + memory row shape (A4 unit half, R1 finding 2)
// ===========================================================================

test('WP-A stage turn writes ONE speaker-side permanent memory row: tag, importance 5, wake minute, cap path', () => {
  const world = emptyWorldShaped();
  const witnessed = applyPursuitWitness(createInitialResidentPursuits(40), 'sora', 40);
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessed, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  const rows = seam.npcMemories.sora;
  const pursuitRows = rows.filter((m) => m.tag === 'pursuit_sora_stage_1');
  assert.equal(pursuitRows.length, 1, 'exactly one speaker-side pursuit row');
  const row = pursuitRows[0];
  assert.equal(row.retention, 'permanent');
  assert.equal(row.importance, 5, 'importance 5 dominates every importance ≤ 4 permanent (review finding 2)');
  assert.equal(row.provenance, 'firsthand');
  assert.equal(row.subjectResidents.includes('sora'), true);
  assert.equal(row.createdDay, 41);
  assert.equal(row.createdMinute, NEXT_DAY_WAKE_MINUTE, 'seam rows carry the wake minute, never wall clock (review finding 6)');
  // Echo gate contract: the tag the echo topics gate on.
  assert.equal(row.eventId, 'npc_pursuit_sora_stage_1');
});

test('WP-A R1 finding 2: cap pressure — the pursuit row survives; the lowest-scoring permanent evicts and folds', () => {
  const world = emptyWorldShaped();
  // Fill sora's buffer: 6 permanents (importance 4, days 1..6) + 8 durables = 14 rows.
  const npcMemories = { ...world.npcMemories };
  npcMemories.sora = [];
  for (let d = 1; d <= 6; d++) {
    recordNpcMemoryInPlace(
      npcMemories,
      'sora',
      createNpcMemoryEntry({
        id: `perm_${d}`,
        eventId: `perm_${d}`,
        tag: `old_perm_${d}`,
        category: 'event',
        subjectPlayer: false,
        subjectResidents: ['sora'],
        provenance: 'firsthand',
        createdDay: d,
        createdMinute: 480,
        importance: 4,
        retention: 'permanent',
      }),
      40,
    );
  }
  for (let d = 1; d <= 8; d++) {
    recordNpcMemoryInPlace(
      npcMemories,
      'sora',
      createNpcMemoryEntry({
        id: `dur_${d}`,
        eventId: `dur_${d}`,
        tag: `old_dur_${d}`,
        category: 'event',
        subjectPlayer: false,
        subjectResidents: ['sora'],
        provenance: 'firsthand',
        createdDay: 20 + d,
        createdMinute: 480,
        importance: 2,
        retention: 'durable',
        expiresDay: 200,
      }),
      40,
    );
  }
  assert.equal(npcMemories.sora.length, 14, 'buffer at the 14-slot cap');
  assert.equal(npcMemories.sora.filter((m) => m.retention === 'permanent').length, 6);

  const bios = { ...world.npcBiographies };
  const seam = evaluatePursuitStageTurns(
    {
      day: 40,
      residentPursuits: applyPursuitWitness(createInitialResidentPursuits(40), 'sora', 40),
      npcMemories,
      npcBiographies: bios,
      memories: [],
      chronicle: [],
    },
    41,
  );
  const rows = seam.npcMemories.sora;
  assert.ok(rows.length <= 14, 'the 14-slot buffer is enforced immediately');
  assert.ok(
    rows.some((m) => m.tag === 'pursuit_sora_stage_1'),
    'the importance-5 pursuit row survives cap pressure (echo fires)',
  );
  assert.ok(
    rows.filter((m) => m.retention === 'permanent' && m.importance <= 4).length <= 6,
    'the 6-permanent cap is enforced; the lowest score (importance 4, day 1) evicted',
  );
  assert.ok(
    !rows.some((m) => m.id === 'perm_1'),
    'the lowest-scoring permanent (perm_1, score 401) was evicted',
  );
  // The evicted row's durable facts folded into the seam biographies clone
  // BEFORE removal (Stage 2 WS5 discipline, via the proven write path).
  assert.ok(
    bios.sora?.notableTags.includes('old_perm_1') ?? false,
    'the evicted row folded into the biography before removal',
  );
});

test('WP-A R3 remediation: long-run cap pressure — a newer importance-4 permanent out-scores and evicts an older pursuit row (the accepted echo-silence path)', () => {
  // Permanent eviction score = importance * 100 + createdDay (memories.ts):
  //   importance-5 pursuit row @ day 41  → 500 + 41 = 541
  //   importance-4 permanent @ day d     → 400 + d   (542..547 for days 142..147)
  // A pursuit row authored at day 41 therefore holds the LOWEST permanent score
  // once newer importance-4 permanents exist with a >= 101-day fresher createdDay.
  // This pins the honest, accepted behavior from the in-code hedge: the echo fires
  // UNLESS cap-evicted; the People-card line + chronicle milestone carry the
  // milestone regardless (they never read the memory row).
  const world = emptyWorldShaped();
  const npcMemories = { ...world.npcMemories };
  npcMemories.sora = [];
  const bios = { ...world.npcBiographies };

  // The pursuit-shaped row exactly as the stage-turn seam authors it
  // (importance 5, permanent, the echo gate tag), through the proven write path.
  recordNpcMemoryInPlace(
    npcMemories,
    'sora',
    createNpcMemoryEntry({
      id: 'npc_pursuit_sora_stage_1',
      eventId: 'npc_pursuit_sora_stage_1',
      tag: 'pursuit_sora_stage_1',
      category: 'event',
      subjectPlayer: false,
      subjectResidents: ['sora'],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: 41,
      createdMinute: 480,
      importance: 5,
      retention: 'permanent',
      valence: 'warm',
      emotionalWeight: 64,
    }),
    150,
    bios,
  );
  // Six NEWER importance-4 permanents (days 142..147, scores 542..547).
  for (let d = 142; d <= 147; d++) {
    recordNpcMemoryInPlace(
      npcMemories,
      'sora',
      createNpcMemoryEntry({
        id: `late_perm_${d}`,
        eventId: `late_perm_${d}`,
        tag: `late_perm_${d}`,
        category: 'event',
        subjectPlayer: false,
        subjectResidents: ['sora'],
        provenance: 'firsthand',
        createdDay: d,
        createdMinute: 480,
        importance: 4,
        retention: 'permanent',
      }),
      150,
      bios,
    );
  }
  // Eight durables fill the buffer; the 15th row overflows the 14-slot cap and
  // the 6-permanent branch (7 permanents > 6) evicts the lowest-scoring permanent.
  for (let d = 1; d <= 8; d++) {
    recordNpcMemoryInPlace(
      npcMemories,
      'sora',
      createNpcMemoryEntry({
        id: `dur_${d}`,
        eventId: `dur_${d}`,
        tag: `old_dur_${d}`,
        category: 'event',
        subjectPlayer: false,
        subjectResidents: ['sora'],
        provenance: 'firsthand',
        createdDay: 20 + d,
        createdMinute: 480,
        importance: 2,
        retention: 'durable',
        expiresDay: 200,
      }),
      150,
      bios,
    );
  }

  const rows = npcMemories.sora;
  assert.ok(rows.length <= 14, 'the 14-slot buffer cap is enforced');
  assert.equal(
    rows.filter((m) => m.retention === 'permanent').length,
    6,
    'the 6-permanent cap is enforced',
  );
  assert.ok(
    !rows.some((m) => m.tag === 'pursuit_sora_stage_1'),
    'the older importance-5 pursuit row (score 541) was evicted by newer importance-4 permanents (scores 542..547) — the accepted echo-silence path',
  );
  for (let d = 142; d <= 147; d++) {
    assert.ok(
      rows.some((m) => m.id === `late_perm_${d}`),
      `the newer importance-4 permanent at day ${d} survives`,
    );
  }
  // WS5 discipline still holds on this eviction path: the pursuit row folded its
  // durable facts into the biography BEFORE removal (lastNotableDay stamped from
  // createdDay 41) — while A4c still holds (the machine-shaped pursuit_ tag never
  // reaches notableTags; canonicalizeBiographyTag excludes it from BOTH fold paths).
  assert.equal(
    bios.sora?.lastNotableDay ?? null,
    41,
    'the evicted pursuit row folded into the biography before removal (lastNotableDay = 41)',
  );
  assert.ok(
    !(bios.sora?.notableTags ?? []).some((t) => t.startsWith('pursuit_')),
    'A4c: the pursuit_ tag never reaches notableTags, even on the cap-eviction path',
  );
});

// ===========================================================================
// Chronicle rows (A5)
// ===========================================================================

test('WP-A A5: each stage turn appends exactly one classified mem_pursuit_ chronicle row', () => {
  const world = emptyWorldShaped();
  const witnessed = applyPursuitWitness(createInitialResidentPursuits(40), 'clara', 40);
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessed, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  assert.equal(seam.chronicle.length, 1);
  const row = seam.chronicle[0];
  assert.equal(row.id, 'mem_pursuit_clara_stage_1');
  assert.equal(row.day, 41);
  assert.equal(row.residentId, 'clara');
  assert.ok(row.title.length > 0 && row.summary.length > 0);
  assert.ok(!/-|—|–/.test(row.title + row.summary), 'chronicle copy is hyphen-free too');
  // Classification: the id is chronicle-classified (not stranded in the journal).
  const reAppend = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessed, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: seam.memories, chronicle: seam.chronicle },
    41,
  );
  assert.equal(reAppend.chronicle.length, 1, 're-evaluating the SAME seam is dedupe-safe (crash-retry idempotence)');
});

test('WP-A R1 finding 6: several stage turns on ONE seam compose deterministically in RESIDENT_ORDER', () => {
  const world = emptyWorldShaped();
  const pursuits = createInitialResidentPursuits(40);
  let witnessedAll = pursuits;
  for (const id of RESIDENT_ORDER) witnessedAll = applyPursuitWitness(witnessedAll, id, 40);
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessedAll, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  // All ten turn at the year boundary (both cadences cross their first index).
  assert.deepEqual(
    seam.turns.map((t) => t.residentId),
    RESIDENT_ORDER,
    'turn evaluation and row append order follow RESIDENT_ORDER',
  );
  assert.equal(seam.chronicle.length, 10);
  for (let i = 0; i < RESIDENT_ORDER.length; i++) {
    assert.equal(seam.chronicle[i].id, `mem_pursuit_${RESIDENT_ORDER[i]}_stage_1`);
  }
  // Every pursuit advanced to stage 1 with stageStartedDay 41.
  for (const id of RESIDENT_ORDER) {
    assert.equal(seam.residentPursuits[id]?.stage, 1);
    assert.equal(seam.residentPursuits[id]?.stageStartedDay, 41);
  }
});

// ===========================================================================
// Absent-entry shape identity (review finding 5)
// ===========================================================================

test('WP-A R1 finding 5: a v15 payload missing the field and a migrated v14 payload are evaluator-identical', () => {
  // A genuine v14 payload at day 42: all ten residents backfill to stage 0,
  // stageStartedDay 42, then advance through the 42 → 43 seam witnessed.
  const fresh = createFreshWorldState();
  const v14Payload = JSON.parse(JSON.stringify({
    ...fresh,
    schemaVersion: 14,
    day: 42,
    season: getSeasonForDay(42).season,
  })) as Record<string, unknown>;
  delete v14Payload.residentPursuits;
  const migrated = migrateWorldState(v14Payload).state;
  assert.equal(migrated.residentPursuits.arthur?.stage, 0);
  assert.equal(migrated.residentPursuits.arthur?.stageStartedDay, 42);

  // A v15 payload whose field the sanitizer emptied ({}): the evaluator's
  // absent-entry default must produce the SAME visible behavior on the seam.
  const migratedEmpty = { ...migrated, residentPursuits: {} };
  const witnessedA = applyPursuitWitness(migrated.residentPursuits, 'rowan', 42);
  const witnessedB = applyPursuitWitness(migratedEmpty.residentPursuits, 'rowan', 42);
  const seamA = evaluatePursuitStageTurns(
    { day: 42, residentPursuits: witnessedA, npcMemories: migrated.npcMemories, npcBiographies: migrated.npcBiographies, memories: [], chronicle: [] },
    43,
  );
  const seamB = evaluatePursuitStageTurns(
    { day: 42, residentPursuits: witnessedB, npcMemories: migrated.npcMemories, npcBiographies: migrated.npcBiographies, memories: [], chronicle: [] },
    43,
  );
  assert.deepEqual(seamA.turns, seamB.turns);
  assert.equal(seamA.residentPursuits.rowan?.stage, seamB.residentPursuits.rowan?.stage);
  assert.equal(seamA.residentPursuits.rowan?.stageStartedDay, seamB.residentPursuits.rowan?.stageStartedDay);
});

// ===========================================================================
// People-card derivation (A3)
// ===========================================================================

test('WP-A A3: the pursuit line derives the CURRENT stage label; no numbers; unknown residents show nothing', () => {
  const world = emptyWorldShaped();
  assert.equal(derivePursuitLine(world, 'pip'), PURSUITS.pip.stages[0].label, 'absent entry falls back to stage 0');
  const withStage1: WorldState['residentPursuits'] = { pip: { stage: 1, stageStartedDay: 41 } };
  assert.equal(derivePursuitLine({ residentPursuits: withStage1 }, 'pip'), PURSUITS.pip.stages[1].label);
  const withStage2: WorldState['residentPursuits'] = { pip: { stage: 2, stageStartedDay: 80 } };
  assert.equal(derivePursuitLine({ residentPursuits: withStage2 }, 'pip'), PURSUITS.pip.stages[2].label);
  // No numbers anywhere in any label (Pillar 6 — checklist-ification guard).
  for (const id of RESIDENT_ORDER) {
    for (const stage of PURSUITS[id].stages) {
      assert.ok(!/\d/.test(stage.label.replace(/#\d/g, '')), `numeric token in label for ${id}: ${stage.label}`);
    }
  }
});

// ===========================================================================
// A4b — witness semantics through the REAL production paths
// ===========================================================================

/** A fresh world with the intro-quest gates disabled (mirror of the sharedVisitEcho fixture). */
function witnessTestWorld(day = 5): WorldState {
  const base = createFreshWorldState();
  return {
    ...base,
    day,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      foundPostcard: true,
      claraArthurReconciled: true,
    },
  };
}

test('WP-A A4b: everyday talk WITNESSES the pursuit beat', () => {
  const world = witnessTestWorld();
  const session = buildResidentDialogue('nora', world, 'morning');
  const choice = session.nodes.root.choices[0];
  const after = applyDialogueChoice(world, session, choice).nextWorld;
  assert.equal(after.residents.nora.talkedToday, true, 'sanity: the talk committed');
  assert.equal(
    after.residentPursuits?.nora?.beatWitnessedDay,
    world.day,
    'the everyday-talk commit point witnessed the stage beat',
  );
});

test('WP-A A4b: gift giving does NOT witness the pursuit beat', () => {
  const world = witnessTestWorld();
  const session = buildResidentDialogue('nora', world, 'morning');
  const gift = giveInventoryItemAction(world, 'nora', 'chamomile_blossom', session);
  if (!gift.ok) {
    // The gift path itself may refuse for fixture reasons (no held dialogue
    // context); the pin is that WHEN it commits, residentPursuits is untouched.
    assert.equal(gift.nextWorld.residentPursuits?.nora?.beatWitnessedDay, undefined);
    return;
  }
  assert.equal(
    gift.nextWorld.residentPursuits?.nora?.beatWitnessedDay,
    undefined,
    'the gift path must never witness (hook deliberately outside recordPlayerTalkAffinity)',
  );
});

test('WP-A A4b (review finding 4): the gift pin hardens — a fixture regression fails the test', () => {
  const world = witnessTestWorld();
  const session = buildResidentDialogue('nora', world, 'morning');
  const gift = giveInventoryItemAction(world, 'nora', 'chamomile_blossom', session);
  assert.equal(gift.ok, true, 'the fixture gift commits (no silent escape hatch)');
  assert.equal(
    gift.nextWorld.residentPursuits?.nora?.beatWitnessedDay,
    undefined,
    'the committed gift path never witnesses',
  );
});

test('WP-A A4b: mail replies do NOT witness the pursuit beat', () => {
  const world = witnessTestWorld();
  const before = world.residentPursuits;
  const result = replyToLetterAction(world, 'welcome_committee', 'excited_to_explore');
  assert.ok(result.ok, 'sanity: the welcome letter replies on a fresh world');
  assert.equal(
    result.nextWorld.residentPursuits,
    before,
    'the mail reply path must never witness (recordPlayerTalkAffinity caller outside applyDialogueChoice)',
  );
});

// ===========================================================================
// A4c — biography fold exclusion
// ===========================================================================

test('WP-A A4c: no pursuit_ tag ever reaches npcBiographies.notableTags', () => {
  const world = emptyWorldShaped();
  const pursuits = createInitialResidentPursuits(40);
  let witnessedAll = pursuits;
  for (const id of RESIDENT_ORDER) witnessedAll = applyPursuitWitness(witnessedAll, id, 40);
  const seam = evaluatePursuitStageTurns(
    { day: 40, residentPursuits: witnessedAll, npcMemories: world.npcMemories, npcBiographies: world.npcBiographies, memories: [], chronicle: [] },
    41,
  );
  for (const id of RESIDENT_ORDER) {
    const tags = seam.npcBiographies[id]?.notableTags ?? [];
    assert.equal(
      tags.some((t) => t.startsWith('pursuit_')),
      false,
      `${id} biography must not carry the machine-shaped pursuit gate key`,
    );
  }
});

// ===========================================================================
// Full-seam integration through advanceToNextDay (the ONLY production writer)
// ===========================================================================

test('WP-A seam: advanceToNextDay turns witnessed residents at 40 → 41 and persists echo-gate rows', () => {
  const base = witnessTestWorld(40);
  let pursuits = base.residentPursuits;
  for (const id of RESIDENT_ORDER) pursuits = applyPursuitWitness(pursuits, id, 40);
  const world: WorldState = { ...base, residentPursuits: pursuits };
  const next = advanceToNextDay(world);
  assert.equal(next.day, 41);
  assert.equal(getSeasonForDay(41).year, 2, 'sanity: day 41 is Year 2');
  for (const id of RESIDENT_ORDER) {
    assert.equal(next.residentPursuits[id]?.stage, 1, `${id} turned at the year boundary`);
  }
  for (const id of RESIDENT_ORDER) {
    const row = next.npcMemories[id].find((m) => m.tag === `pursuit_${id}_stage_1`);
    assert.ok(row, `${id} has the echo-gate memory row`);
  }
  assert.equal(next.chronicle.filter((m) => m.id.startsWith('mem_pursuit_')).length, 10);
});

test('WP-A seam: an unwitnessed Year-2 world advances with ZERO pursuit writes (allocation-free hot path)', () => {
  const base = witnessTestWorld(40);
  const beforePursuits = base.residentPursuits;
  const next = advanceToNextDay(base);
  assert.equal(next.residentPursuits, beforePursuits, 'no turn → the input record reference is preserved');
  for (const id of RESIDENT_ORDER) {
    assert.equal(
      next.npcMemories[id].some((m) => m.tag.startsWith('pursuit_')),
      false,
      'no turn → no pursuit memory row was written',
    );
  }
  assert.equal(next.chronicle.filter((m) => m.id.startsWith('mem_pursuit_')).length, 0);
});

// ===========================================================================
// Save-revision dirtiness (R1 finding 6, protocol step 6)
// ===========================================================================

test('WP-A: a pursuit-record-only change dirties computeWorldSaveRevision (F-08 precedent)', () => {
  const world = witnessTestWorld();
  const revised1 = computeWorldSaveRevision(world);
  const withBeat = applyPursuitWitness(world.residentPursuits, 'mina', world.day);
  const revised2 = computeWorldSaveRevision({ ...world, residentPursuits: withBeat });
  assert.notEqual(revised1, revised2, 'the pursuit fragment participates in the fingerprint');

  const revised3 = computeWorldSaveRevision({ ...world, residentPursuits: withBeat });
  assert.equal(revised2, revised3, 'identical pursuit records hash identically');
});

// ===========================================================================
// Implementation-review findings 1, 2, 4 — witness-path completeness
// ===========================================================================

test('WP-A A4b (review finding 4): the gift pin hardens — a fixture regression fails the test', () => {
  const world = witnessTestWorld();
  const session = buildResidentDialogue('nora', world, 'morning');
  const gift = giveInventoryItemAction(world, 'nora', 'chamomile_blossom', session);
  assert.equal(gift.ok, true, 'the fixture gift commits (no silent escape hatch)');
  assert.equal(
    gift.nextWorld.residentPursuits?.nora?.beatWitnessedDay,
    undefined,
    'the committed gift path never witnesses',
  );
});

test('WP-A A4b (review finding 1): a held-prop DELIVERY choice routed through dialogue does NOT witness', () => {
  const world = witnessTestWorld();
  // Give the player a held carryable prop so the delivery branch is live.
  const worldWithProp: WorldState = {
    ...world,
    playerHeldItem: 'water_pail',
    worldProps: {
      ...world.worldProps,
      water_pail: { ...world.worldProps.water_pail, holder: 'player', pos: { ...world.playerPos } },
    },
  };
  const session = buildResidentDialogue('nora', worldWithProp, 'morning');
  const choice = session.nodes.root.choices[0];
  const deliveryChoice = {
    ...choice,
    id: 'deliver_water_pail_to_nora',
    label: 'Share the water pail',
    deliverHeldItem: 'water_pail' as const,
  };
  const after = applyDialogueChoice(worldWithProp, session, deliveryChoice).nextWorld;
  assert.equal(
    after.residents.nora.talkedToday,
    true,
    'sanity: the delivery committed through the everyday path',
  );
  assert.equal(
    after.residentPursuits?.nora?.beatWitnessedDay,
    undefined,
    'the gift verb family never witnesses (exempted at the everyday commit)',
  );
});

test('WP-A A4b (review finding 2): the shared-activity DIALOGUE completion witnesses the host', () => {
  // Mirror of activities.test.ts's stageLiveNookReadingVisit fixture: a live
  // accepted featured-reading invitation with Nora seated in the nook.
  let world = witnessTestWorld();
  world = {
    ...world,
    minuteOfDay: 540,
    flags: { ...world.flags, foundPostcard: true },
    residents: { ...world.residents, nora: { ...world.residents.nora, met: true, trust: 3 } },
    playerRelations: {
      ...world.playerRelations,
      nora: { ...world.playerRelations.nora, affinity: 60, reliability: 40, negativeCount: 0 },
    },
  };
  const offered = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.equal(offered.ok, true);
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true);
  const entered = enterNookAction(accepted.world);
  world = entered.nextWorld;
  const session = buildResidentDialogue('nora', world, 'morning');
  const completeChoice = session.nodes.root.choices.find(
    (c) => c.completeSharedActivityId === 'share_featured_reading',
  );
  assert.ok(completeChoice, 'the indoor dialogue presents the completion choice');
  const after = applyDialogueChoice(world, session, completeChoice).nextWorld;
  assert.equal(
    after.residentPursuits?.nora?.beatWitnessedDay,
    world.day,
    'the shared-activity dialogue completion surface witnesses the host',
  );
});

test('WP-A A4b (review finding 2): the shared-activity PROP-CARD surface witnesses via the shared wrapper', () => {
  let world = witnessTestWorld();
  world = {
    ...world,
    minuteOfDay: 540,
    flags: { ...world.flags, foundPostcard: true },
    residents: { ...world.residents, nora: { ...world.residents.nora, met: true, trust: 3 } },
    playerRelations: {
      ...world.playerRelations,
      nora: { ...world.playerRelations.nora, affinity: 60, reliability: 40, negativeCount: 0 },
    },
  };
  const offered = offerInvitation(world, 'nora', 'share_featured_reading');
  assert.equal(offered.ok, true);
  const accepted = acceptInvitation(offered.world);
  assert.equal(accepted.ok, true);
  const entered = enterNookAction(accepted.world);
  world = entered.nextWorld;
  const completion = completeSharedActivity(world, 'share_featured_reading');
  assert.equal(completion.ok, true);
  // App.tsx's prop-card commit path: completeSharedActivity → the wrapper.
  const after = witnessSharedActivityCompletion(completion.world, 'share_featured_reading');
  assert.equal(
    after.residentPursuits?.nora?.beatWitnessedDay,
    world.day,
    'both completion surfaces witness identically (single-source wrapper)',
  );
  // Idempotent + no-op safety: unknown ids return the world untouched.
  assert.equal(witnessSharedActivityCompletion(after, 'not_an_activity'), after);
});
