/**
 * Neighborhood Echoes — behavioral contract tests.
 *
 * Verifies the full echo lifecycle end-to-end with the REAL engine and
 * reducers (no synthetic abstractions):
 *
 *   eligibility → authoritative memory selection → memory-grounded dialogue
 *   text → exact event-specific retirement → untouched sibling memories.
 *
 * Fixtures mirror the actual memory writers — simulation.ts encounter writers
 * (unique `enc_…` eventId per encounter, speaker excluded from participant
 * subjects, `detail.placeName` always set) and actions.ts player-action
 * writers (`ev_fountain_wish_…`, `ev_pond_skip_…`, `player_amends` to the
 * amends recipient) — plus gossip-shaped copies exactly as
 * `propagateEncounterGossipInPlace` writes them (tag preserved,
 * provenance secondhand/rumor, sourceKind 'gossip', mentionedToPlayer false).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDialogueChoice } from './actions';
import { evaluateDialogueCondition, selectDialogueSession } from './dialogueEngine';
import {
  createNpcMemoryEntry,
  recordNpcMemoryInPlace,
  type CreateNpcMemoryParams,
} from './memories';
import { buildResidentDialogue, DIALOGUE_TOPICS } from './narrative';
import { RESIDENTS } from './residents';
import { ENCOUNTER_ECHO_TOPICS } from './dialogue/everyday/encounterEcho';
import { GARDEN_ECHO_TOPICS } from './dialogue/everyday/gardenEcho';
import { REFLECTION_TOPICS } from './dialogue/everyday/reflections';
import {
  createFreshWorldState,
  deserializeWorldState,
  serializeWorldState,
} from './storage';
import { ResidentId, WorldState } from './types';

const ECHO_TOPIC_IDS = ENCOUNTER_ECHO_TOPICS.map((t) => t.id);

/** Seeds one memory exactly the way the production writers do. */
function seedMemory(
  world: WorldState,
  residentId: ResidentId,
  params: CreateNpcMemoryParams,
): void {
  recordNpcMemoryInPlace(world.npcMemories, residentId, createNpcMemoryEntry(params), world.day);
}

/** Writer-shaped witnessed_chat memory (simulation.ts:1587-1608). */
function seedWitnessedChat(
  world: WorldState,
  witnessId: ResidentId,
  opts: {
    eventId: string;
    subjects: ResidentId[];
    placeName: string;
    createdDay: number;
  },
): void {
  seedMemory(world, witnessId, {
    id: `${opts.eventId}_wit_${witnessId}`,
    eventId: opts.eventId,
    tag: 'witnessed_chat',
    category: 'interaction',
    subjectPlayer: false,
    subjectResidents: opts.subjects,
    provenance: 'firsthand',
    sourceKind: 'witness',
    createdDay: opts.createdDay,
    createdMinute: 600,
    importance: 1,
    retention: 'durable',
    valence: 'neutral',
    emotionalWeight: 25,
    detail: { placeName: opts.placeName },
  });
}

/** Writer-shaped warm participant memory (simulation.ts:1554-1575). */
function seedParticipantMemory(
  world: WorldState,
  speakerId: ResidentId,
  opts: {
    tag: string;
    eventId: string;
    subjects: ResidentId[];
    placeName: string;
    createdDay?: number;
  },
): void {
  seedMemory(world, speakerId, {
    id: `${opts.eventId}_mem_${speakerId}`,
    eventId: opts.eventId,
    tag: opts.tag,
    category: 'interaction',
    subjectPlayer: false,
    subjectResidents: opts.subjects,
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: opts.createdDay ?? world.day,
    createdMinute: 600,
    importance: 2,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 40,
    detail: { placeName: opts.placeName },
  });
}

/** Gossip-shaped copy of a memory, exactly as propagateEncounterGossipInPlace
 *  transfers it (memories.ts:948-977): tag preserved, provenance downgraded,
 *  sourceKind 'gossip', unmentioned. */
function seedGossipCopy(
  world: WorldState,
  listenerId: ResidentId,
  opts: {
    tag: string;
    eventId: string;
    subjects: ResidentId[];
    subjectPlayer?: boolean;
    category?: CreateNpcMemoryParams['category'];
    provenance?: 'secondhand' | 'rumor';
    createdDay: number;
  },
): void {
  seedMemory(world, listenerId, {
    id: `${opts.eventId}_mem_from_gossip`,
    eventId: opts.eventId,
    tag: opts.tag,
    category: opts.category ?? 'interaction',
    subjectPlayer: opts.subjectPlayer ?? false,
    subjectResidents: opts.subjects,
    provenance: opts.provenance ?? 'secondhand',
    sourceKind: 'gossip',
    fromResidentId: 'mina',
    hopCount: 1,
    confidence: 78,
    createdDay: opts.createdDay,
    createdMinute: 600,
    learnedDay: world.day,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 30,
    mentionedToPlayer: false,
    detail: { placeName: 'Sunlit Fountain Plaza' },
  });
}

function findTopic(id: string) {
  const topic = DIALOGUE_TOPICS.find((t) => t.id === id);
  assert.ok(topic, `topic ${id} must exist in DIALOGUE_TOPICS`);
  return topic;
}

/**
 * Fresh world with the per-resident intro-quest gates disabled
 * (quest_pip_intro / quest_nora_postcard / quest_clara_rift are
 * `flagsFalse`-gated). Quest milestones sit in the priority-100 band and
 * legitimately outrank every echo; disabling them lets the seeded echo
 * memories win selection deterministically.
 */
function echoTestWorld(): WorldState {
  const base = createFreshWorldState();
  return {
    ...base,
    // Day 5 so `createdDay: world.day - N` seeds stay distinct
    // (createNpcMemoryEntry clamps days to ≥ 1, which on the fresh world's
    // day 1 would silently fold "yesterday" into "today").
    day: 5,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      foundPostcard: true,
      claraArthurReconciled: true,
    },
  };
}

// ===========================================================================
// W1 — Exact memory retirement
// ===========================================================================

test('Neighborhood Echoes: retirement is exact — only the surfaced event is retired, sibling same-tag memories stay eligible', () => {
  const world = echoTestWorld();
  // Pip witnessed two DIFFERENT chats on two days — the routine multi-memory
  // state the simulation produces (unique enc_… eventId per encounter).
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_3_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: world.day - 2,
  });
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_3_2_toby_sora',
    subjects: ['toby', 'sora'],
    placeName: 'Mirror Pond & Hollow Oak',
    createdDay: world.day,
  });

  const session = buildResidentDialogue('pip', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_witness_echo');
  // The newest memory is the authoritative one: the text names ITS subjects
  // and place, and the session surfaces exactly ITS event id.
  assert.ok(session.nodes.root.text.includes('Toby and Sora'), session.nodes.root.text);
  assert.ok(session.nodes.root.text.includes('Mirror Pond & Hollow Oak'));
  assert.deepEqual(session.surfacedMemoryEventIds, [
    { residentId: 'pip', eventId: 'enc_3_2_toby_sora' },
  ]);

  // Eligibility alone must not retire anything.
  assert.ok(
    world.npcMemories.pip.every((m) => !m.mentionedToPlayer),
    'selecting/building a session must not flip mentionedToPlayer',
  );

  const choice = session.nodes.root.choices.find((c) => c.id === 'ev_encounter_witness_warm')!;
  const after = applyDialogueChoice(world, session, choice).nextWorld;
  const pipAfter = after.npcMemories.pip;
  assert.equal(
    pipAfter.find((m) => m.eventId === 'enc_3_2_toby_sora')?.mentionedToPlayer,
    true,
    'the surfaced event is retired at the dialogue completion point',
  );
  assert.equal(
    pipAfter.find((m) => m.eventId === 'enc_3_0_mina_nora')?.mentionedToPlayer,
    false,
    'the unrelated same-tag memory survives (exact retirement, not tag retirement)',
  );

  // The surviving memory remains eligible: next day the echo surfaces IT.
  const nextDay: WorldState = {
    ...after,
    day: after.day + 1,
    // The anti-back-to-back penalty (lastTopicByResident) is orthogonal to the
    // retirement contract; clear it so the echo can be re-selected.
    lastTopicByResident: {},
  };
  const session2 = buildResidentDialogue('pip', nextDay, 'afternoon');
  assert.equal(session2.topicId, 'everyday_encounter_witness_echo');
  assert.ok(session2.nodes.root.text.includes('Mina and Nora'), session2.nodes.root.text);
  assert.deepEqual(session2.surfacedMemoryEventIds, [
    { residentId: 'pip', eventId: 'enc_3_0_mina_nora' },
  ]);
});

test('Neighborhood Echoes: exact retirement state survives a save/load round-trip', () => {
  const world = echoTestWorld();
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_3_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: world.day - 1,
  });
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_3_2_toby_sora',
    subjects: ['toby', 'sora'],
    placeName: 'Mirror Pond & Hollow Oak',
    createdDay: world.day,
  });
  const session = buildResidentDialogue('pip', world, 'afternoon');
  const choice = session.nodes.root.choices.find((c) => c.id === 'ev_encounter_witness_warm')!;
  const after = applyDialogueChoice(world, session, choice).nextWorld;

  const reloaded = deserializeWorldState(serializeWorldState(after)).state;
  assert.equal(
    reloaded.npcMemories.pip.find((m) => m.eventId === 'enc_3_2_toby_sora')?.mentionedToPlayer,
    true,
    'the retired event stays retired after persistence',
  );
  assert.equal(
    reloaded.npcMemories.pip.find((m) => m.eventId === 'enc_3_0_mina_nora')?.mentionedToPlayer,
    false,
    'the untouched sibling stays unmentioned after persistence',
  );
});

// ===========================================================================
// W3 — Provenance & narrative truth
// ===========================================================================

test('Neighborhood Echoes: hearsay copies never echo in a firsthand voice', () => {
  // Gossip transfers preserve the original tag (memories.ts:951), so a
  // tag-only gate would let a resident who never saw anything say "I saw…".
  const hearerWorld = createFreshWorldState();
  seedGossipCopy(hearerWorld, 'sora', {
    tag: 'witnessed_chat',
    eventId: 'enc_3_0_mina_nora',
    subjects: ['mina', 'nora'],
    createdDay: hearerWorld.day - 1,
  });
  const witnessTopic = findTopic('everyday_encounter_witness_echo');
  assert.equal(
    evaluateDialogueCondition(witnessTopic.condition, 'sora', hearerWorld, 'afternoon', witnessTopic.id),
    false,
    'secondhand witnessed_chat must not gate the witness echo',
  );
  const participantTopic = findTopic('everyday_encounter_participant_echo');
  assert.equal(
    evaluateDialogueCondition(participantTopic.condition, 'sora', hearerWorld, 'afternoon', participantTopic.id),
    false,
    'secondhand witnessed_chat must not gate the participant echo either',
  );
  const session = buildResidentDialogue('sora', hearerWorld, 'afternoon');
  assert.ok(
    !ECHO_TOPIC_IDS.includes(session.topicId ?? ''),
    `hearsay holder must not be offered an echo (got ${session.topicId})`,
  );

  // Positive control: the firsthand memory IS eligible.
  const firsthandWorld = createFreshWorldState();
  seedWitnessedChat(firsthandWorld, 'sora', {
    eventId: 'enc_3_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: firsthandWorld.day,
  });
  assert.equal(
    evaluateDialogueCondition(witnessTopic.condition, 'sora', firsthandWorld, 'afternoon', witnessTopic.id),
    true,
    'firsthand witnessed_chat gates the witness echo',
  );
});

test('Neighborhood Echoes: hearsay about player actions cannot produce "I saw you" claims', () => {
  const world = createFreshWorldState();
  seedGossipCopy(world, 'nora', {
    tag: 'fountain_wish',
    eventId: 'ev_fountain_wish_3_1',
    subjects: ['mina'],
    subjectPlayer: true,
    category: 'event',
    createdDay: world.day - 1,
  });
  const fountainTopic = findTopic('everyday_fountain_wish_echo');
  assert.equal(
    evaluateDialogueCondition(fountainTopic.condition, 'nora', world, 'afternoon', fountainTopic.id),
    false,
    'secondhand fountain_wish must not gate the fountain echo',
  );
  const session = buildResidentDialogue('nora', world, 'afternoon');
  assert.ok(!ECHO_TOPIC_IDS.includes(session.topicId ?? ''));
  assert.ok(
    !(session.nodes.root.text ?? '').includes('I saw you'),
    'a hearsay holder must never claim to have seen the player',
  );
});

test('Neighborhood Echoes: fresher hearsay cannot displace an older firsthand memory (provenance-first retrieval)', () => {
  const world = echoTestWorld();
  // Firsthand event, 3 days old (inside the 4-day window).
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_1_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: world.day - 3,
  });
  // Fresh hearsay about a different event — without the provenance gate its
  // recency score would beat the firsthand memory (findSpeakerMemory ranks
  // provenance before age, but a tag-only filter admits both).
  seedGossipCopy(world, 'pip', {
    tag: 'witnessed_chat',
    eventId: 'enc_3_2_toby_sora',
    subjects: ['toby', 'sora'],
    createdDay: world.day - 1,
  });

  const session = buildResidentDialogue('pip', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_witness_echo');
  assert.ok(session.nodes.root.text.includes('Mina and Nora'), session.nodes.root.text);
  assert.ok(!session.nodes.root.text.includes('Toby'), 'hearsay content must not be spoken');
  assert.deepEqual(session.surfacedMemoryEventIds, [
    { residentId: 'pip', eventId: 'enc_1_0_mina_nora' },
  ]);
});

test('Neighborhood Echoes: participant voice never names the speaker and grounds place/timing in the payload', () => {
  const world = createFreshWorldState();
  // Trio encounter: the writer stores the OTHER participants only.
  seedParticipantMemory(world, 'mina', {
    tag: 'encounter_neighbor_chat',
    eventId: 'enc_3_0_sora_toby_mina',
    subjects: ['sora', 'toby'],
    placeName: 'Old Bell Gazebo',
  });
  const session = buildResidentDialogue('mina', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_participant_echo');
  const text = session.nodes.root.text;
  assert.ok(text.includes('Had a lovely chat with Sora and Toby'), text);
  assert.ok(text.includes('Old Bell Gazebo'), text);
  assert.ok(text.includes('earlier today'), text);
  assert.ok(!text.includes('Mina'), `participant must not name herself: ${text}`);
  assert.ok(!text.includes('undefined'), text);
});

test('Neighborhood Echoes: witness voice grounds place and timing in the memory payload (no fabricated "plaza" or stale "today")', () => {
  const world = echoTestWorld();
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_2_1_clara_rowan',
    subjects: ['clara', 'rowan'],
    placeName: 'Fern Hollow Orchard',
    createdDay: world.day - 1,
  });
  const session = buildResidentDialogue('pip', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_witness_echo');
  const text = session.nodes.root.text;
  assert.ok(text.includes('Clara and Rowan'), text);
  assert.ok(text.includes('at Fern Hollow Orchard'), text);
  assert.ok(text.includes('the other day'), text);
  assert.ok(!text.includes('by the plaza'), `location must come from the payload: ${text}`);
  assert.ok(!text.includes('earlier today'), `timing must match createdDay: ${text}`);
});

test('Neighborhood Echoes: pond-skip echo speaks as a visual witness (writer records no acoustic band)', () => {
  const world = echoTestWorld();
  seedMemory(world, 'nora', {
    id: 'ev_pond_skip_3_1',
    eventId: 'ev_pond_skip_3_1',
    tag: 'pond_skip',
    category: 'event',
    subjectPlayer: true,
    subjectResidents: ['nora'],
    provenance: 'firsthand',
    sourceKind: 'witness',
    createdDay: world.day,
    createdMinute: 600,
    importance: 2,
    retention: 'ephemeral',
    valence: 'warm',
    emotionalWeight: 52,
    detail: { placeName: 'Mirror Pond & Hollow Oak' },
  });
  const session = buildResidentDialogue('nora', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_pond_skip_echo');
  const text = session.nodes.root.text;
  assert.ok(text.includes('saw you skipping stones'), text);
  assert.ok(!text.toLowerCase().includes('i heard'), `visual witness must not claim hearing: ${text}`);
});

test('Neighborhood Echoes: amends echo speaks as the amends recipient (participant), not a bystander', () => {
  const world = echoTestWorld();
  // Writer shape (actions.ts:835-858): the memory goes to the amends
  // recipient with sourceKind 'participant' — no witness variant exists.
  seedMemory(world, 'clara', {
    id: 'ev_amends_3_600_clara',
    eventId: 'ev_amends_3_600_clara',
    tag: 'player_amends',
    category: 'interaction',
    subjectPlayer: true,
    subjectResidents: ['clara'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: world.day - 1,
    createdMinute: 600,
    importance: 3,
    retention: 'durable',
    valence: 'warm',
    emotionalWeight: 76,
    detail: { placeName: 'Hearth & Crumb Bakery' },
  });
  const session = buildResidentDialogue('clara', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_player_amends_echo');
  const text = session.nodes.root.text;
  assert.ok(text.includes('You came back to make things right'), text);
  assert.ok(text.includes('the other day'), text);
  assert.ok(!text.includes('I saw you go back'), `participant must not claim witnessing: ${text}`);
});

test('Neighborhood Echoes: friction witness/participant and blunt echoes speak grounded voices and retire exactly', () => {
  // Friction witness (writer shape, simulation.ts:1587-1608): a non-participant
  // neighbor's firsthand memory of a Clara/Rowan prickly exchange.
  const witnessWorld = echoTestWorld();
  seedMemory(witnessWorld, 'pip', {
    id: 'enc_3_0_clara_rowan_wit_pip',
    eventId: 'enc_3_0_clara_rowan',
    tag: 'witnessed_friction',
    category: 'friction',
    subjectPlayer: false,
    subjectResidents: ['clara', 'rowan'],
    provenance: 'firsthand',
    sourceKind: 'witness',
    createdDay: witnessWorld.day - 2,
    createdMinute: 600,
    importance: 2,
    retention: 'durable',
    valence: 'tense',
    emotionalWeight: 35,
    detail: { placeName: 'Old Bell Gazebo' },
  });
  const witnessSession = buildResidentDialogue('pip', witnessWorld, 'afternoon');
  assert.equal(witnessSession.topicId, 'everyday_encounter_friction_witness');
  const witnessText = witnessSession.nodes.root.text;
  assert.ok(witnessText.includes('Clara and Rowan'), witnessText);
  assert.ok(witnessText.includes('at Old Bell Gazebo'), witnessText);
  assert.ok(witnessText.includes('the other day'), witnessText);
  assert.ok(!witnessText.includes('undefined'), witnessText);
  assert.deepEqual(witnessSession.surfacedMemoryEventIds, [
    { residentId: 'pip', eventId: 'enc_3_0_clara_rowan' },
  ]);
  const witnessChoice = witnessSession.nodes.root.choices.find(
    (c) => c.id === 'ev_encounter_friction_witness_warm',
  )!;
  const witnessAfter = applyDialogueChoice(witnessWorld, witnessSession, witnessChoice).nextWorld;
  assert.equal(
    witnessAfter.npcMemories.pip.find((m) => m.eventId === 'enc_3_0_clara_rowan')?.mentionedToPlayer,
    true,
    'the surfaced friction event is retired exactly',
  );

  // Friction participant (writer shape, simulation.ts:1554-1575): the speaker
  // reflects on their OWN tense moment — the voice must not claim witnessing.
  const participantWorld = echoTestWorld();
  seedMemory(participantWorld, 'clara', {
    id: 'enc_3_1_clara_mina_mem_clara',
    eventId: 'enc_3_1_clara_mina',
    tag: 'encounter_friction',
    category: 'friction',
    subjectPlayer: false,
    subjectResidents: ['mina'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: participantWorld.day,
    createdMinute: 600,
    importance: 3,
    retention: 'durable',
    valence: 'tense',
    emotionalWeight: 55,
    detail: { placeName: 'Hearth & Crumb Bakery' },
  });
  const participantSession = buildResidentDialogue('clara', participantWorld, 'afternoon');
  assert.equal(participantSession.topicId, 'everyday_encounter_friction_participant');
  const participantText = participantSession.nodes.root.text;
  assert.ok(participantText.includes('Mina'), participantText);
  assert.ok(participantText.includes('at Hearth & Crumb Bakery'), participantText);
  assert.ok(participantText.includes('earlier today'), participantText);
  assert.ok(!participantText.includes('Clara'), `participant must not name herself: ${participantText}`);
  assert.deepEqual(participantSession.surfacedMemoryEventIds, [
    { residentId: 'clara', eventId: 'enc_3_1_clara_mina' },
  ]);

  // Player-blunt observer (writer shape, actions.ts:789-804): an "I saw you"
  // social-consequence echo with same-day timing grounded in the payload.
  const bluntWorld = echoTestWorld();
  seedMemory(bluntWorld, 'toby', {
    id: 'ev_blunt_3_600_wit_toby',
    eventId: 'ev_blunt_3_600',
    tag: 'player_blunt_observed',
    category: 'friction',
    subjectPlayer: true,
    subjectResidents: ['toby'],
    provenance: 'firsthand',
    sourceKind: 'witness',
    createdDay: bluntWorld.day,
    createdMinute: 600,
    importance: 2,
    retention: 'durable',
    valence: 'tense',
    emotionalWeight: 56,
    detail: { placeName: 'Sunlit Fountain Plaza' },
  });
  const bluntSession = buildResidentDialogue('toby', bluntWorld, 'afternoon');
  assert.equal(bluntSession.topicId, 'everyday_player_blunt_echo');
  const bluntText = bluntSession.nodes.root.text;
  assert.ok(bluntText.includes('a bit pointed'), bluntText);
  assert.ok(bluntText.includes('earlier today'), bluntText);
  assert.deepEqual(bluntSession.surfacedMemoryEventIds, [
    { residentId: 'toby', eventId: 'ev_blunt_3_600' },
  ]);
});

test('Neighborhood Echoes: memories past the 4-day echo window drop out of eligibility', () => {
  // Age 5 > ECHO_WINDOW_DAYS (4): findSpeakerMemory's maxDaysOld filter must
  // make the stale memory ineligible even though the tag still matches.
  const world: WorldState = { ...echoTestWorld(), day: 6 };
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_1_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: 1,
  });
  const session = buildResidentDialogue('pip', world, 'afternoon');
  assert.ok(
    !ECHO_TOPIC_IDS.includes(session.topicId ?? ''),
    `stale echo memory must not gate an echo topic (got ${session.topicId})`,
  );
  assert.equal(
    session.surfacedMemoryEventIds,
    undefined,
    'no surfaced event may be recorded for a stale-memory world',
  );
});

// ===========================================================================
// W4 — Coverage: the warm participant family + reconciled pair echo
// ===========================================================================

test('Neighborhood Echoes: orphaned participant rituals surface through the cohesive family topic', () => {
  const cases: Array<{
    speaker: ResidentId;
    subjects: ResidentId[];
    tag: string;
    eventId: string;
    placeName: string;
    expect: string;
  }> = [
    {
      speaker: 'clara',
      subjects: ['mina'],
      tag: 'encounter_helped_chore',
      eventId: 'enc_2_0_clara_mina',
      placeName: 'Hearth & Crumb Bakery',
      expect: 'Traded a little help with Mina',
    },
    {
      speaker: 'mina',
      subjects: ['clara'],
      tag: 'encounter_bell_chimes',
      eventId: 'enc_2_1_mina_clara',
      placeName: 'Sunlit Fountain Plaza',
      expect: 'Reminisced about the bell',
    },
    {
      // Rowan's personal orchard arc (side_rowan_orchard_*) sits in the
      // personal_story band and legitimately outranks echoes on a fresh
      // world — use the other participant of the writer-gated pair instead.
      speaker: 'clara',
      subjects: ['rowan'],
      tag: 'encounter_orchard_blossoms',
      eventId: 'enc_2_2_rowan_clara',
      placeName: 'Fern Hollow Orchard',
      expect: 'Checked the crabapple blossoms with Rowan',
    },
    {
      speaker: 'nora',
      subjects: ['sora'],
      tag: 'encounter_evening_almanac',
      eventId: 'enc_2_3_nora_sora',
      placeName: 'Linden Book Nook',
      expect: 'old festival songs and town almanacs',
    },
    {
      speaker: 'mina',
      subjects: ['rowan'],
      tag: 'encounter_orchard_tea_talk',
      eventId: 'enc_2_4_rowan_mina',
      placeName: 'Fern Hollow Orchard',
      expect: 'Shared honeyed chamomile talk with Rowan',
    },
    {
      speaker: 'clara',
      subjects: ['rowan'],
      tag: 'encounter_orchard_tart_talk',
      eventId: 'enc_2_5_rowan_clara',
      placeName: 'Fern Hollow Orchard',
      expect: 'Compared tart table notes with Rowan',
    },
    {
      speaker: 'pip',
      subjects: ['nora'],
      tag: 'encounter_pond_stories',
      eventId: 'enc_2_6_pip_nora',
      placeName: 'Mirror Pond & Hollow Oak',
      expect: 'Swapped pond stories with Nora',
    },
  ];
  for (const c of cases) {
    const world = echoTestWorld();
    seedParticipantMemory(world, c.speaker, {
      tag: c.tag,
      eventId: c.eventId,
      subjects: c.subjects,
      placeName: c.placeName,
    });
    const session = buildResidentDialogue(c.speaker, world, 'afternoon');
    assert.equal(
      session.topicId,
      'everyday_encounter_participant_echo',
      `${c.tag} must surface through the family topic`,
    );
    const text = session.nodes.root.text;
    assert.ok(text.includes(c.expect), `${c.tag} flavor must be grounded: ${text}`);
    assert.ok(text.includes(c.subjects.map((s) => RESIDENTS[s].name).join(' and ')), text);
  }
});

test('Neighborhood Echoes: the healed pair reminisces through the dedicated reconciled echo', () => {
  const world = echoTestWorld();
  seedParticipantMemory(world, 'clara', {
    tag: 'encounter_reconciled_chat',
    eventId: 'enc_4_0_arthur_clara',
    subjects: ['arthur'],
    placeName: 'Old Bell Gazebo',
  });
  const session = buildResidentDialogue('clara', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_reconciled_echo');
  const text = session.nodes.root.text;
  assert.ok(text.includes('Arthur'), text);
  assert.ok(text.includes('gentle old memories'), text);
  assert.ok(text.includes('Old Bell Gazebo'), text);
  assert.ok(!text.includes('Clara'), `participant must not name herself: ${text}`);
});

test('Neighborhood Echoes: deferred and excluded tags never trigger echo topics', () => {
  const world = createFreshWorldState();
  // player_blunt is the PARTICIPANT tag written to the blunt recipient
  // (actions.ts:792) — deliberately not consumed by any echo (the witnesses'
  // player_blunt_observed memory is the echo's source).
  seedMemory(world, 'toby', {
    id: 'ev_blunt_3_600_toby',
    eventId: 'ev_blunt_3_600_toby',
    tag: 'player_blunt',
    category: 'friction',
    subjectPlayer: true,
    subjectResidents: ['toby'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: world.day,
    createdMinute: 600,
    importance: 3,
    retention: 'durable',
    valence: 'tense',
    emotionalWeight: 72,
    detail: { placeName: 'Sunlit Fountain Plaza' },
  });
  const session = buildResidentDialogue('toby', world, 'afternoon');
  assert.ok(
    !ECHO_TOPIC_IDS.includes(session.topicId ?? ''),
    `participant-only blunt memory must not fire a witness echo (got ${session.topicId})`,
  );

  // Lore memories (gazebo_rift) belong to quest/celebration arcs, not echoes.
  const loreWorld = createFreshWorldState();
  seedMemory(loreWorld, 'pip', {
    id: 'lore_gazebo_rift',
    eventId: 'lore_gazebo_rift',
    tag: 'gazebo_rift',
    category: 'town_lore',
    subjectPlayer: false,
    subjectResidents: ['arthur', 'clara'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    createdDay: loreWorld.day,
    createdMinute: 600,
    importance: 4,
    retention: 'permanent',
    valence: 'tense',
    emotionalWeight: 72,
    detail: { placeName: 'Old Bell Gazebo' },
  });
  const loreSession = buildResidentDialogue('pip', loreWorld, 'afternoon');
  assert.ok(
    !ECHO_TOPIC_IDS.includes(loreSession.topicId ?? ''),
    `lore memories must not fire echo topics (got ${loreSession.topicId})`,
  );
});

// ===========================================================================
// W2 — Engine invariants: noticer protection & marked-family no-op
// ===========================================================================

test('Neighborhood Echoes: the noticer family keeps its deliberate no-retirement contract (discriminator guard)', () => {
  const world = createFreshWorldState();
  seedMemory(world, 'mina', {
    id: 'ev_garden_3_600_wit_mina',
    eventId: 'ev_garden_3_600',
    tag: 'garden',
    category: 'event',
    subjectPlayer: false,
    subjectResidents: ['clara'],
    provenance: 'firsthand',
    sourceKind: 'witness',
    createdDay: world.day,
    createdMinute: 600,
    importance: 2,
    retention: 'ephemeral',
    valence: 'neutral',
    emotionalWeight: 30,
    detail: { placeName: 'Mina Garden' },
  });
  // The witness echo was already offered today, so the noticer is what a
  // player hears next. The unmentioned memory must survive the noticer —
  // that is exactly what the engine's unmentionedOnly discriminator guards.
  const blockedWorld: WorldState = {
    ...world,
    topicHistory: {
      ...(world.topicHistory ?? {}),
      'mina:everyday_garden_witness_echo': {
        seenCount: 1,
        lastSeenDay: world.day,
        lastSeenPhase: 'afternoon',
        chosenChoiceIds: [],
      },
    },
  };
  const session = selectDialogueSession(
    'mina',
    blockedWorld,
    'afternoon',
    GARDEN_ECHO_TOPICS,
    () => ({ choices: [], extraNodes: {} }),
  );
  assert.equal(session.topicId, 'everyday_garden_noticer');
  assert.equal(
    session.surfacedMemoryEventIds,
    undefined,
    'noticer topics must not surface-and-retire the sibling echo memory',
  );
  const choice = session.nodes.root.choices[0];
  const after = applyDialogueChoice(blockedWorld, session, choice).nextWorld;
  assert.equal(
    after.npcMemories.mina.find((m) => m.eventId === 'ev_garden_3_600')?.mentionedToPlayer,
    false,
    'a noticer conversation must not retire the witness memory',
  );
});

test('Neighborhood Echoes: marked families keep their belt-and-suspenders behavior (generic surface is a no-op for them)', () => {
  const world = createFreshWorldState();
  // Two shared-visit memories on the host — the multi-memory state the union
  // analysis covers: the surfaced eventId is a SUBSET of the choice's tag
  // mark set, so the observable outcome must be unchanged (both flip).
  seedParticipantMemory(world, 'nora', {
    tag: 'shared_featured_reading',
    eventId: 'ev_visit_2_0',
    subjects: ['pip'],
    placeName: 'Linden Book Nook',
    createdDay: world.day - 1,
  });
  seedParticipantMemory(world, 'nora', {
    tag: 'shared_featured_reading',
    eventId: 'ev_visit_3_0',
    subjects: ['pip'],
    placeName: 'Linden Book Nook',
    createdDay: world.day,
  });
  const session = selectDialogueSession(
    'nora',
    world,
    'afternoon',
    REFLECTION_TOPICS,
    () => ({ choices: [], extraNodes: {} }),
  );
  assert.equal(session.topicId, 'everyday_shared_visit_echo');
  assert.deepEqual(session.surfacedMemoryEventIds, [
    { residentId: 'nora', eventId: 'ev_visit_3_0' },
  ]);
  const choice = session.nodes.root.choices.find((c) => c.id === 'ev_shared_visit_echo_warm')!;
  const after = applyDialogueChoice(world, session, choice).nextWorld;
  const noraAfter = after.npcMemories.nora;
  assert.equal(
    noraAfter.find((m) => m.eventId === 'ev_visit_3_0')?.mentionedToPlayer,
    true,
  );
  assert.equal(
    noraAfter.find((m) => m.eventId === 'ev_visit_2_0')?.mentionedToPlayer,
    true,
    'marked families still retire their whole tag set — behavior unchanged',
  );
});

test('Neighborhood Echoes: same-day same-tag memories resolve deterministically to the newest (array-first) event', () => {
  // Two witnessed_chat events recorded the SAME day with identical importance
  // — an exact scoring tie in findSpeakerMemory (strict `>` keeps the first
  // candidate encountered, and recordNpcMemoryInPlace unshifts newest-first).
  // The tie must resolve to the newest event in BOTH text and retirement, and
  // stay stable across a save/load round-trip.
  const world = echoTestWorld();
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_5_0_mina_nora',
    subjects: ['mina', 'nora'],
    placeName: 'Sunlit Fountain Plaza',
    createdDay: world.day,
  });
  seedWitnessedChat(world, 'pip', {
    eventId: 'enc_5_2_toby_sora',
    subjects: ['toby', 'sora'],
    placeName: 'Mirror Pond & Hollow Oak',
    createdDay: world.day,
  });
  const session = buildResidentDialogue('pip', world, 'afternoon');
  assert.equal(session.topicId, 'everyday_encounter_witness_echo');
  assert.ok(session.nodes.root.text.includes('Toby and Sora'), session.nodes.root.text);
  assert.deepEqual(session.surfacedMemoryEventIds, [
    { residentId: 'pip', eventId: 'enc_5_2_toby_sora' },
  ]);
  const reloaded = deserializeWorldState(serializeWorldState(world)).state;
  const sessionAfterLoad = buildResidentDialogue('pip', reloaded, 'afternoon');
  assert.deepEqual(sessionAfterLoad.surfacedMemoryEventIds, session.surfacedMemoryEventIds);
  assert.equal(sessionAfterLoad.nodes.root.text, session.nodes.root.text);
});

// ===========================================================================
// Registry hygiene — the stale structural test replaced by behavior
// ===========================================================================

test('Neighborhood Echoes: every echo choice retires exactly (no tag marks anywhere in the family)', () => {
  for (const topic of ENCOUNTER_ECHO_TOPICS) {
    const built = topic.build('pip', createFreshWorldState(), 'afternoon');
    for (const node of Object.values(built.nodes)) {
      for (const choice of node.choices) {
        assert.equal(
          choice.markMemoryTagsMentioned,
          undefined,
          `${topic.id} must not tag-retire unrelated same-tag memories`,
        );
        assert.equal(
          choice.markMemoryEventIdsMentioned,
          undefined,
          `${topic.id} retires via session.surfacedMemoryEventIds, not static ids`,
        );
      }
    }
  }
});
