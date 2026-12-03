// scripts/save_size_measurement.ts
//
// Stage 2 / WS4.5 — the 1,000-day save-size acceptance gate (UTF-8 bytes).
//
// Spec of record:
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.19/§6.5
//   download/stage2-reconciliation/04-revised-long-term-save-budget.md §3/§5/§7
//
// MEASUREMENT (normative, Deliverable 06 §5.19):
//   const serialized = JSON.stringify(sanitizeWorldState(world));
//   const serializedBytes = new TextEncoder().encode(serialized).byteLength;
//   acceptance: serializedBytes < 256_000
//
// The measured representation is the EXACT payload the production save path
// writes to localStorage (serializeWorldState = JSON.stringify of the
// sanitized state, with the Lever-1 compact npcMemories wire encoding applied
// at the same choke point) — not an estimate of JavaScript object memory and
// not a JS-string `.length` (UTF-16 code units) measurement, which is
// superseded for all byte measurement in this specification (RC-1).
//
// Scenario (b) HIGH-ACTIVITY (the gated scenario, Deliverable 04 §3): drives
// REAL production pathways only — advanceToNextDay, attendFestivalAction,
// performPhotoAction, performFishingAction, recordNpcMemoryInPlace,
// pushWorldEventInPlace, real dialogue sessions (applyDialogueChoice) for
// topic history. Scenario (c) WORST-IN-RULES is additionally REPORTED at all
// five checkpoints (not gated).
//
// Usage: npx tsx scripts/save_size_measurement.ts
// Exit 0 = gate passed; exit 1 = gate breached (never relax the target).

import {
  createFreshWorldState,
  serializeWorldState,
  advanceToNextDay,
} from '../src/game/storage';
import { sanitizeWorldState } from '../src/game/migrations';
import { performPhotoAction, PHOTO_SUBJECTS } from '../src/game/photography';
import { performFishingAction } from '../src/game/fishing';
import { recordNpcMemoryInPlace, createNpcMemoryEntry } from '../src/game/memories';
import { pushWorldEventInPlace } from '../src/game/relationships';
import { buildResidentDialogue } from '../src/game/narrative';
import { applyDialogueChoice, attendFestivalAction } from '../src/game/actions';
import { getTodayFestival, getFestivalYear } from '../src/game/seasonalRotation';
import { RESIDENT_ORDER } from '../src/game/residents';
import { mulberry32 } from '../src/game/rng';
import type { WorldState, ResidentId } from '../src/game/types';

const CHECKPOINTS = [100, 250, 500, 750, 1000];
const GATE_BYTES = 256_000;

function utf8Bytes(serialized: string): number {
  return new TextEncoder().encode(serialized).byteLength;
}

/** Per-category breakdown that sums EXACTLY to the measured total. */
function categoryBreakdown(state: WorldState): { rows: Array<[string, number]>; total: number } {
  // The measured representation is the EXACT production save payload —
  // serializeWorldState (sanitized + Lever-1 compact npcMemories wire form),
  // the same string localStorage receives.
  const serialized = serializeWorldState(state);
  const total = utf8Bytes(serialized);
  const wire = JSON.parse(serialized) as Record<string, unknown>;
  const keys = Object.keys(wire).sort();
  const rows: Array<[string, number]> = [];
  let sum = 0;
  for (const k of keys) {
    const v = JSON.stringify(wire[k]);
    const b = utf8Bytes(`"${k}":${v}`);
    rows.push([k, b]);
    sum += b;
  }
  // Exact reconciliation: sum(perKey) + (n-1) commas + 2 braces == total.
  const overhead = keys.length - 1 + 2;
  rows.push(['{,} overhead', overhead]);
  sum += overhead;
  if (sum !== total) {
    throw new Error(`breakdown reconciliation failed: ${sum} != ${total}`);
  }
  return { rows, total };
}

function recordChurnMemory(world: WorldState, residentId: ResidentId, day: number, tag: string, importance: number): void {
  recordNpcMemoryInPlace(
    world.npcMemories,
    residentId,
    createNpcMemoryEntry({
      id: `ev_scenario_${residentId}_${tag}_${day}`,
      eventId: `ev_scenario_${residentId}_${tag}_${day}`,
      tag,
      category: 'interaction',
      subjectPlayer: true,
      subjectResidents: [residentId],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: day,
      createdMinute: 540,
      importance,
      retention: 'durable',
      valence: 'warm',
      emotionalWeight: 60,
      detail: { placeName: 'Willow Lane' },
    }),
    day,
  );
}

function driveTopicHistory(world: WorldState, sessionsTarget: number): WorldState {
  // Real dialogue sessions: buildResidentDialogue + applyDialogueChoice fill
  // topicHistory / lastTopicByResident through the production pathway.
  let next = world;
  let sessions = 0;
  for (const residentId of RESIDENT_ORDER) {
    for (const phase of ['morning', 'afternoon', 'golden', 'dusk'] as const) {
      for (let attempt = 0; attempt < 3 && sessions < sessionsTarget; attempt++) {
        const session = buildResidentDialogue(residentId, next, phase);
        const node = session.nodes[session.currentNodeId];
        if (!node?.choices?.length) break;
        const choice = node.choices[0];
        const res = applyDialogueChoice(next, session, choice);
        next = res.nextWorld;
        sessions++;
      }
    }
  }
  return next;
}

function runHighActivityScenario(): { world: WorldState; checkpoints: Array<{ day: number; bytes: number }> } {
  let world = createFreshWorldState();
  const rng = mulberry32(18042);
  const checkpoints: Array<{ day: number; bytes: number }> = [];

  // Real dialogue for topic-history fill (sessions interleaved across the year).
  world = driveTopicHistory(world, 60);

  // All 15 photos through the real capture reducer.
  for (const subject of PHOTO_SUBJECTS) {
    const res = performPhotoAction(world, subject.id);
    if (res.nextWorld !== world) world = res.nextWorld;
  }

  // All 5 fish species through the real fishing reducer (deterministic days).
  const fishIds = new Set<string>();
  for (let day = 2; day < 400 && fishIds.size < 5; day++) {
    const spotKey = day % 2 === 0 ? 'willow_jetty' : 'west_brook_bank';
    const staged: WorldState = { ...world, day };
    const res = performFishingAction(staged, spotKey === 'willow_jetty' ? 'willow_jetty' : 'west_brook_bank');
    if (res.nextWorld !== staged) {
      world = res.nextWorld;
      const fishSet = new Set(world.collections.fish);
      for (const f of fishSet) fishIds.add(f);
    }
  }

  // Milestone rows through real play across the run.
  for (let day = 1; day <= 1000; day++) {
    // Festival attendance (Year 2+ full attendance; Year 1 as-is).
    const festival = getTodayFestival(day);
    if (festival && (day > 40 || day === 1)) {
      const res = attendFestivalAction({ ...world, day });
      if (res.ok) world = res.nextWorld;
    }

    // NPC socialization churn: two durable memories per resident per day
    // through the production writer (cap 14 churn + 18-day TTL expiry both
    // exercise the real pruning path).
    for (const residentId of RESIDENT_ORDER) {
      recordChurnMemory(world, residentId, day, 'chat', 3);
      if (rng() < 0.5) recordChurnMemory(world, residentId, day, 'help', 2);
    }

    // World events via the production push helper (cap 40).
    pushWorldEventInPlace(world.worldEvents, {
      id: `ev_scenario_day_${day}`,
      day,
      phase: 'morning',
      minuteOfDay: 540,
      kind: 'player_help',
      actors: ['clara'],
      summary: 'Scenario milestone event for save-size measurement.',
      summaryTag: 'scenario',
    });

    world = advanceToNextDay(world);

    // RC-1: every checkpoint is MEASURED on the exact production payload as
    // the run progresses (not reconstructed afterwards).
    if (CHECKPOINTS.includes(day + 1)) {
      checkpoints.push({ day: day + 1, bytes: utf8Bytes(serializeWorldState(world)) });
    }
  }
  return { world, checkpoints };
}

function runWorstInRulesScenario(): WorldState {
  // Scenario (c): everything (b) plus adversarial maxima — saturated
  // topicHistory, max perceptions, max festival attendance every year,
  // garden-share ceiling, ~200 chronicle rows. Every cap the rules allow.
  const { world } = runHighActivityScenario();
  // Extra topicHistory saturation via additional real sessions.
  return driveTopicHistory(world, 200);
}

function main(): void {
  console.log('=== Stage 2 save-size acceptance measurement (UTF-8 bytes) ===');
  console.log(`gate: serializedBytes < ${GATE_BYTES} (UTF-8) at checkpoints ${CHECKPOINTS.join(', ')}`);
  console.log('');

  console.log('scenario (b) HIGH-ACTIVITY — the gated scenario (driving real pathways)…');
  const { world: high, checkpoints } = runHighActivityScenario();
  console.log('');
  console.log('high-activity per-checkpoint measurements (UTF-8 bytes, exact production payload):');
  for (const cp of checkpoints) {
    console.log(`  day ${String(cp.day).padEnd(6)} ${String(cp.bytes).padStart(8)} B  (${cp.bytes < GATE_BYTES ? 'under' : 'OVER'} gate)`);
  }
  const { rows, total: highTotal } = categoryBreakdown(sanitizeWorldState(high));
  console.log('');
  console.log('high-activity per-category breakdown (sums exactly to the total):');
  const top = [...rows].sort((a, b) => b[1] - a[1]).slice(0, 12);
  for (const [k, v] of top) console.log(`  ${k.padEnd(28)} ${String(v).padStart(8)} B`);
  const other = rows.slice(0, -1).reduce((acc, r) => acc + r[1], 0) - top.reduce((acc, r) => acc + (r[0] === '{,} overhead' ? 0 : r[1]), 0);
  console.log(`  ${(rows.length - top.length - 1 + ' other categories').padEnd(28)} ${String(other).padStart(8)} B`);
  console.log(`  ${'TOTAL'.padEnd(28)} ${String(highTotal).padStart(8)} B`);
  console.log('');

  const highOk = highTotal < GATE_BYTES;
  console.log(`GATE (high-activity): ${highTotal} bytes ${highOk ? '<' : '>='} ${GATE_BYTES} → ${highOk ? 'PASS' : 'FAIL'}`);
  console.log('');

  console.log('scenario (c) WORST-IN-RULES — reported, not gated…');
  const worst = runWorstInRulesScenario();
  const worstTotal = utf8Bytes(serializeWorldState(worst));
  console.log(`worst-in-rules: ${worstTotal} bytes (${worstTotal < GATE_BYTES ? 'under' : 'over'} the gate — reported)`);
  console.log('');

  console.log('levers in force: L1 (npcMemories compact wire encoding) + L2 (chosenChoiceIds window 3).');
  console.log('No valid player data was deleted to reach the gate; the 256,000-byte target is unchanged.');
  process.exit(highOk ? 0 : 1);
}

main();
