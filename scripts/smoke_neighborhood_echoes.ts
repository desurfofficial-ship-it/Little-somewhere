/**
 * Runtime smoke check — Neighborhood Echoes correctness mission (2026-11-30).
 *
 * Exercises the REAL pipeline headlessly, no mocked state:
 *   simulation tick loop (encounter memory writers) → dialogue selection
 *   (echo topics) → applyDialogueChoice (exact event retirement) →
 *   save/load serialization → deterministic replay.
 *
 * Run: npx tsx scripts/smoke_neighborhood_echoes.ts
 */
import {
  createFreshWorldState,
  deserializeWorldState,
  serializeWorldState,
} from '../src/game/storage';
import { stepSimulation } from '../src/game/simulation';
import { buildResidentDialogue, DIALOGUE_TOPICS } from '../src/game/narrative';
import { applyDialogueChoice } from '../src/game/actions';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from '../src/game/memories';
import { evaluateDialogueCondition } from '../src/game/dialogueEngine';
import type { WorldState } from '../src/game/types';

let failures = 0;
function check(label: string, ok: boolean, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures++;
}

/** Disables the per-resident intro-quest gates (priority-100 band) so the
 *  seeded echo memories win selection in this smoke, mirroring the behavioral
 *  test fixtures. */
function questQuiet(world: WorldState): WorldState {
  return {
    ...world,
    flags: {
      ...world.flags,
      heardBellMystery: true,
      foundPostcard: true,
      claraArthurReconciled: true,
    },
  };
}

// --- Phase 1: the simulation's encounter writers produce the tags echoes eat.
function phase1(): WorldState {
  let world = createFreshWorldState();
  const startMinute = world.minuteOfDay;
  const targetMinutes = startMinute + 300; // five social slots' worth of ticks
  let steps = 0;
  while (world.minuteOfDay < targetMinutes && steps < 200_000) {
    world = stepSimulation(world, 0.25);
    steps++;
  }
  const allMemories = Object.values(world.npcMemories).flat();
  const participantCount = allMemories.filter((m) => m.tag.startsWith('encounter_')).length;
  const witnessCount = allMemories.filter(
    (m) => m.tag === 'witnessed_chat' || m.tag === 'witnessed_friction',
  ).length;
  const distinctEventIds = new Set(allMemories.map((m) => m.eventId)).size;
  const multiMemoryHolders = Object.entries(world.npcMemories).filter(([, list]) => {
    const chatEventIds = new Set(
      list.filter((m) => m.tag === 'witnessed_chat').map((m) => m.eventId),
    );
    return chatEventIds.size >= 2;
  }).length;
  check(
    'phase1: simulation writes encounter participant memories',
    participantCount > 0,
    `${participantCount} entries after ${steps} ticks`,
  );
  check(
    'phase1: simulation writes witnessed_chat/friction memories',
    witnessCount > 0,
    `${witnessCount} entries`,
  );
  check(
    'phase1: residents hold multiple DISTINCT same-tag events (exact-retirement precondition)',
    multiMemoryHolders > 0 || distinctEventIds > participantCount,
    `${multiMemoryHolders} residents hold 2+ witnessed_chat events; ${distinctEventIds} distinct eventIds`,
  );
  return world;
}

// --- Phase 2: seeded echo memory → real dialogue → exact retirement.
function phase2(): void {
  const world: WorldState = questQuiet({ ...createFreshWorldState(), day: 5 });
  // Writer-shaped witnessed_chat memories (simulation.ts encounter writer).
  const mk = (eventId: string, subjects: Array<'mina' | 'nora' | 'toby' | 'sora'>, day: number, place: string) =>
    createNpcMemoryEntry({
      id: `${eventId}_wit_pip`,
      eventId,
      tag: 'witnessed_chat',
      category: 'interaction',
      subjectPlayer: false,
      subjectResidents: subjects,
      provenance: 'firsthand',
      sourceKind: 'witness',
      createdDay: day,
      createdMinute: 600,
      importance: 1,
      retention: 'durable',
      valence: 'neutral',
      emotionalWeight: 25,
      detail: { placeName: place },
    });
  recordNpcMemoryInPlace(world.npcMemories, 'pip', mk('enc_3_0_mina_nora', ['mina', 'nora'], 3, 'Sunlit Fountain Plaza'), world.day);
  recordNpcMemoryInPlace(world.npcMemories, 'pip', mk('enc_4_1_toby_sora', ['toby', 'sora'], 5, 'Mirror Pond & Hollow Oak'), world.day);

  const session = buildResidentDialogue('pip', world, 'afternoon');
  check(
    'phase2: echo topic selected',
    session.topicId === 'everyday_encounter_witness_echo',
    `topicId=${session.topicId}`,
  );
  check(
    'phase2: session carries the authoritative surfaced event',
    session.surfacedMemoryEventIds?.[0]?.eventId === 'enc_4_1_toby_sora',
  );
  check(
    'phase2: text is grounded in the surfaced memory',
    session.nodes.root.text.includes('Toby and Sora') &&
      session.nodes.root.text.includes('Mirror Pond & Hollow Oak'),
    session.nodes.root.text,
  );

  const choice = session.nodes.root.choices.find((c) => c.id === 'ev_encounter_witness_warm')!;
  const after = applyDialogueChoice(world, session, choice).nextWorld;
  const retired = after.npcMemories.pip.find((m) => m.eventId === 'enc_4_1_toby_sora');
  const sibling = after.npcMemories.pip.find((m) => m.eventId === 'enc_3_0_mina_nora');
  check('phase2: surfaced event retired at completion', retired?.mentionedToPlayer === true);
  check(
    'phase2: unrelated same-tag sibling memory intact',
    sibling?.mentionedToPlayer === false,
  );

  const reloaded = deserializeWorldState(serializeWorldState(after)).state;
  check(
    'phase2: retirement state survives save/load',
    reloaded.npcMemories.pip.find((m) => m.eventId === 'enc_4_1_toby_sora')?.mentionedToPlayer === true &&
      reloaded.npcMemories.pip.find((m) => m.eventId === 'enc_3_0_mina_nora')?.mentionedToPlayer === false,
  );
}

// --- Phase 3: deterministic replay — same seed, same conversation.
function phase3(): void {
  const build = () => {
    const world: WorldState = questQuiet({ ...createFreshWorldState(), day: 5 });
    recordNpcMemoryInPlace(
      world.npcMemories,
      'mina',
      createNpcMemoryEntry({
        id: 'enc_5_0_sora_toby_mem_mina',
        eventId: 'enc_5_0_sora_toby',
        tag: 'encounter_neighbor_chat',
        category: 'interaction',
        subjectPlayer: false,
        subjectResidents: ['sora', 'toby'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: 5,
        createdMinute: 600,
        importance: 2,
        retention: 'durable',
        valence: 'warm',
        emotionalWeight: 40,
        detail: { placeName: 'Old Bell Gazebo' },
      }),
      world.day,
    );
    return world;
  };
  const a = buildResidentDialogue('mina', build(), 'afternoon');
  const b = buildResidentDialogue('mina', build(), 'afternoon');
  check(
    'phase3: deterministic replay — identical topic, text, and surfaced event',
    a.topicId === b.topicId &&
      a.nodes.root.text === b.nodes.root.text &&
      a.surfacedMemoryEventIds?.[0]?.eventId === b.surfacedMemoryEventIds?.[0]?.eventId,
    a.topicId,
  );
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'everyday_encounter_participant_echo')!;
  check(
    'phase3: hearsay holder fails the participant echo gate',
    !evaluateDialogueCondition(
      topic.condition,
      'sora',
      (() => {
        const w: WorldState = questQuiet({ ...createFreshWorldState(), day: 5 });
        recordNpcMemoryInPlace(
          w.npcMemories,
          'sora',
          createNpcMemoryEntry({
            id: 'enc_5_0_sora_toby_mem_gossip',
            eventId: 'enc_5_0_sora_toby',
            tag: 'encounter_neighbor_chat',
            category: 'interaction',
            subjectPlayer: false,
            subjectResidents: ['toby'],
            provenance: 'secondhand',
            sourceKind: 'gossip',
            fromResidentId: 'mina',
            hopCount: 1,
            confidence: 78,
            createdDay: 4,
            createdMinute: 600,
            learnedDay: 5,
            learnedMinute: 600,
            retention: 'durable',
            valence: 'warm',
            emotionalWeight: 30,
            mentionedToPlayer: false,
            detail: { placeName: 'Old Bell Gazebo' },
          }),
          w.day,
        );
        return w;
      })(),
      'afternoon',
      topic.id,
    ),
  );
}

phase1();
phase2();
phase3();

console.log(failures === 0 ? '\nSMOKE OK — all checks passed' : `\nSMOKE FAILED — ${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
