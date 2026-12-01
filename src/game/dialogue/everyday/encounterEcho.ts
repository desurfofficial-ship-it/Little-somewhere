/**
 * Dialogue content module: ENCOUNTER_ECHO_TOPICS (Neighborhood Echoes).
 *
 * Closes the action→memory→dialogue loop for orphaned witness memory tags.
 * The simulation writes ~12 distinct encounter/witnessed tags per NPC↔NPC
 * interaction tick, and several player-action witness tags — but ZERO dialogue
 * topics consumed them. This module adds echo topics that surface those
 * memories in conversation, making the neighborhood feel alive.
 *
 * Pattern mirrors fishingEcho.ts and photoEcho.ts. Tags are not `shared_*`
 * prefixed → no SF-4 R1 context boost → these stay gentle below the
 * community band.
 *
 * Memory provenance contract: every echo gates on `provenance: ['firsthand']`.
 * Encounter gossip transfers preserve the original tag (memories.ts
 * propagateEncounterGossipInPlace), so a resident who only HEARD about an
 * event would otherwise pass a tag-only gate and speak a firsthand line they
 * cannot truthfully claim. Hearsay copies are therefore never echoed here;
 * they remain available to gossip/celebration topics that branch on
 * provenance with an authored hearsay voice.
 *
 * Exact retirement contract: echo choices intentionally carry NO
 * `markMemoryTagsMentioned`. A tag-wide mark would retire EVERY unmentioned
 * same-tag memory of the speaker (residents routinely hold several: each
 * encounter writes a unique `enc_…` eventId), silencing stories that were
 * never told. Instead, `selectDialogueSession` records the gating memory's
 * eventId in `session.surfacedMemoryEventIds` for any topic whose
 * `requiresNpcMemory` sets `unmentionedOnly: true` (dialogueEngine.ts), and
 * `applyDialogueChoice` retires exactly that event. Selection → text →
 * retirement all derive from ONE filter spec per topic (the constants below
 * are passed to both the condition and `findSpeakerMemory` inside
 * `buildText`), so the memory named in the text is provably the memory
 * retired at completion.
 *
 * Three categories of orphaned tags are consumed:
 *
 *   A. NPC↔NPC encounter tags (subjectPlayer: false — the NPC is the
 *      participant/witness, not the player):
 *      - `witnessed_chat` — a neighbor saw two residents chatting
 *      - `encounter_neighbor_chat` + the signature warm-participant family
 *        (`encounter_helped_chore`, `encounter_evening_almanac`,
 *        `encounter_pond_stories`, `encounter_bell_chimes`,
 *        `encounter_orchard_tea_talk`, `encounter_orchard_tart_talk`,
 *        `encounter_orchard_blossoms`) — one cohesive topic with a
 *        tag-grounded flavor line per ritual, not a topic per tag
 *      - `encounter_reconciled_chat` — the healed Arthur/Clara pair
 *        reminisces (own topic: unique reflective register, rare by design —
 *        the rift keeps their relation socially suppressed, so the tag only
 *        exists once the pair has genuinely eased with each other again)
 *      - `witnessed_friction` — a neighbor noticed a prickly exchange
 *      - `encounter_friction` — a participant reflects on a tense moment
 *
 *   B. Player-action witness/participant tags (subjectPlayer: true — the
 *      player is the subject, the NPC holds the memory):
 *      - `fountain_wish` — a neighbor saw the player wish at the fountain
 *      - `pond_skip` — a neighbor saw the player skip stones at Mirror Pond
 *      - `player_blunt_observed` — a neighbor saw the player be tactless
 *      - `player_amends` — the resident the player made amends to recalls it
 *        (writer grants the memory to the amends recipient, sourceKind
 *        'participant' — the line speaks as the recipient, not a bystander)
 *
 * Deliberately NOT consumed (dispositions):
 *      - `player_blunt` (participant-side friction memory written to the
 *        blunt recipient, actions.ts) — the echo family voices only the
 *        witnesses' `player_blunt_observed`; the recipient's own memory is
 *        served by conflict/reconciliation arcs, and the Participant Echo
 *        gating in this module never tags it.
 *      - `gazebo_rift` / `clara_arthur_reconciled` lore memories belong to
 *        the quest/celebration arcs, not to everyday echoes.
 */
import { DialogueTopic, NpcMemoryEntry, NpcMemoryProvenance } from '../../types';
import { findSpeakerMemory, makeSimpleTopic } from '../../dialogueEngine';
import { RESIDENTS } from '../../residents';

/** Window (days) the echo family stays audible. */
const ECHO_WINDOW_DAYS = 4;

/**
 * Shared memory-filter spec for one echo topic. The SAME object feeds the
 * topic's `requiresNpcMemory` condition (eligibility) and the
 * `findSpeakerMemory` call inside `buildText` (text construction), and is
 * re-derived by the engine's surfaced-memory block (retirement) — one spec,
 * three consumers, zero drift.
 */
interface EchoMemoryFilter {
  tags: string[];
  provenance: NpcMemoryProvenance[];
  unmentionedOnly: true;
  maxDaysOld: number;
  subjectPlayer?: true;
}

const WITNESS_CHAT_MEMORY: EchoMemoryFilter = {
  tags: ['witnessed_chat'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
};

/** The warm participant-chat family written by the simulation's social tick
 *  (simulation.ts `encounter_${topic.tag}`); `neighbor_chat` is the default
 *  topic, the rest are signature pair/ritual/orchard variants. All share one
 *  participant-reminiscence voice with a tag-grounded flavor line. */
const PARTICIPANT_CHAT_MEMORY: EchoMemoryFilter = {
  tags: [
    'encounter_neighbor_chat',
    'encounter_helped_chore',
    'encounter_evening_almanac',
    'encounter_pond_stories',
    'encounter_bell_chimes',
    'encounter_orchard_tea_talk',
    'encounter_orchard_tart_talk',
    'encounter_orchard_blossoms',
  ],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
};

const RECONCILED_CHAT_MEMORY: EchoMemoryFilter = {
  tags: ['encounter_reconciled_chat'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
};

const WITNESS_FRICTION_MEMORY: EchoMemoryFilter = {
  tags: ['witnessed_friction'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
};

const PARTICIPANT_FRICTION_MEMORY: EchoMemoryFilter = {
  tags: ['encounter_friction'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
};

const FOUNTAIN_WISH_MEMORY: EchoMemoryFilter = {
  tags: ['fountain_wish'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
  subjectPlayer: true,
};

const POND_SKIP_MEMORY: EchoMemoryFilter = {
  tags: ['pond_skip'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
  subjectPlayer: true,
};

const PLAYER_BLUNT_MEMORY: EchoMemoryFilter = {
  tags: ['player_blunt_observed'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
  subjectPlayer: true,
};

const PLAYER_AMENDS_MEMORY: EchoMemoryFilter = {
  tags: ['player_amends'],
  provenance: ['firsthand'],
  unmentionedOnly: true,
  maxDaysOld: ECHO_WINDOW_DAYS,
  subjectPlayer: true,
};

/** Resolve resident IDs to display names for natural dialogue. */
function namesOf(ids: readonly string[]): string {
  return ids.map((id) => RESIDENTS[id as keyof typeof RESIDENTS]?.name ?? id).join(' and ');
}

/** Grounded place phrase from the memory payload; writers always populate
 *  `detail.placeName`, so the authored fallback is reachable only for
 *  payloads without one. */
function placePhraseOf(mem: NpcMemoryEntry): string {
  return mem.detail?.placeName ? `at ${mem.detail.placeName}` : 'on the lane';
}

/** Grounded timing phrase — never claims "today" for an older memory. */
function timingPhraseOf(mem: NpcMemoryEntry, day: number): string {
  return mem.createdDay === day ? 'earlier today' : 'the other day';
}

/**
 * Tag-grounded flavor lines for the warm participant-chat family. Each entry
 * paraphrases the writer's own social-topic meaning (simulation.ts
 * buildSocialTopic) — no invented events, just the ritual the tag records.
 */
const PARTICIPANT_ECHO_FLAVOR: Record<string, (names: string, place: string, timing: string) => string> = {
  encounter_helped_chore: (names, place, timing) =>
    `Traded a little help with ${names} ${place} ${timing} — chores go quicker with good company.`,
  encounter_evening_almanac: (names, place, timing) =>
    `Looked through old festival songs and town almanacs with ${names} ${place} ${timing}.`,
  encounter_pond_stories: (names, place, timing) =>
    `Swapped pond stories with ${names} ${place} ${timing} — the carp sightings get taller every telling.`,
  encounter_bell_chimes: (names, place, timing) =>
    `Reminisced about the bell with ${names} ${place} ${timing} — it sounds warmer now that it's home.`,
  encounter_orchard_tea_talk: (names, place, timing) =>
    `Shared honeyed chamomile talk with ${names} ${place} ${timing}.`,
  encounter_orchard_tart_talk: (names, place, timing) =>
    `Compared tart-table notes with ${names} ${place} ${timing}.`,
  encounter_orchard_blossoms: (names, place, timing) =>
    `Checked the crabapple blossoms with ${names} ${place} ${timing}.`,
};

function defaultParticipantLine(names: string, place: string, timing: string): string {
  return `Had a lovely chat with ${names} ${place} ${timing}. Sometimes the best part of the lane is just stopping to talk.`;
}

export const ENCOUNTER_ECHO_TOPICS: readonly DialogueTopic[] = [
  // ============ A. NPC↔NPC encounter echoes (subjectPlayer: false) ============

  // 1. A neighbor recalls seeing two residents chatting
  makeSimpleTopic(
    'everyday_encounter_witness_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: WITNESS_CHAT_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, WITNESS_CHAT_MEMORY);
        if (!mem) {
          return `The lane's been lively with chatter lately — good to hear neighbors catching up.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of neighbors';
        const place = placePhraseOf(mem);
        const timing = timingPhraseOf(mem, world.day);
        return `I saw ${names} catching up ${place} ${timing} — seemed like a good conversation. The lane's been lively.`;
      },
      choices: [
        {
          id: 'ev_encounter_witness_warm',
          label: `It's nice seeing everyone around.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_witness_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_encounter_witness_end: {
          moodLabel: 'Warm',
          text: `That's what a neighborhood is — folks knowing each other's rhythms.`,
        },
      },
    },
  ),

  // 2. A participant recalls a pleasant exchange with another resident —
  //    one cohesive voice for the whole warm participant family, with the
  //    ritual grounded by the memory's own tag.
  makeSimpleTopic(
    'everyday_encounter_participant_echo',
    'any',
    'event_reaction',
    6,
    {
      requiresNpcMemory: PARTICIPANT_CHAT_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, PARTICIPANT_CHAT_MEMORY);
        if (!mem) {
          return `Had a good catch-up with a neighbor earlier — always nice to slow down on the lane.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        const place = placePhraseOf(mem);
        const timing = timingPhraseOf(mem, world.day);
        return (PARTICIPANT_ECHO_FLAVOR[mem.tag] ?? defaultParticipantLine)(names, place, timing);
      },
      choices: [
        {
          id: 'ev_encounter_participant_warm',
          label: `Those moments are the best part.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_participant_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_encounter_participant_end: {
          moodLabel: 'Warm',
          text: `No errand, just company. That's what the lane is for.`,
        },
      },
    },
  ),

  // 3. The healed Arthur/Clara pair reminisces — own topic: the rift arc's
  //    everyday afterglow deserves its reflective register, and the tag is
  //    naturally rare (the rift's guarded relation suppresses their social
  //    encounters, so the tag only appears once daily mediation easings have
  //    genuinely warmed the pair — which can precede the story flag; the line
  //    stays truthful to the relation state either way).
  makeSimpleTopic(
    'everyday_encounter_reconciled_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: RECONCILED_CHAT_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Reflective',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, RECONCILED_CHAT_MEMORY);
        if (!mem) {
          return `It's good to see old friends taking it easy with each other again.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'an old friend';
        const place = placePhraseOf(mem);
        const timing = timingPhraseOf(mem, world.day);
        return `Shared some gentle old memories with ${names} ${place} ${timing} — it feels good to be easy with each other again.`;
      },
      choices: [
        {
          id: 'ev_encounter_reconciled_warm',
          label: `I'm glad you two found your way back.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_reconciled_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_encounter_reconciled_end: {
          moodLabel: 'Hopeful',
          text: `Some mends show in the joinery long after the glue dries.`,
        },
      },
    },
  ),

  // 4. A neighbor noticed a prickly exchange between two residents
  makeSimpleTopic(
    'everyday_encounter_friction_witness',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: WITNESS_FRICTION_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Concerned',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, WITNESS_FRICTION_MEMORY);
        if (!mem) {
          return `There was a bit of tension on the lane earlier — I hope everyone's alright.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of folks';
        const place = placePhraseOf(mem);
        const timing = timingPhraseOf(mem, world.day);
        return `I think ${names} had a prickly exchange ${place} ${timing}. I hope they're alright — sometimes a little space is all anyone needs.`;
      },
      choices: [
        {
          id: 'ev_encounter_friction_witness_warm',
          label: `Maybe they'll come around.`,
          tone: 'gentle',
          nextNodeId: 'ev_encounter_friction_witness_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_encounter_friction_witness_end: {
          moodLabel: 'Hopeful',
          text: `The lane has a way of softening edges, given time.`,
        },
      },
    },
  ),

  // 5. A participant reflects on a tense moment
  makeSimpleTopic(
    'everyday_encounter_friction_participant',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: PARTICIPANT_FRICTION_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Reflective',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, PARTICIPANT_FRICTION_MEMORY);
        if (!mem) {
          return `Had a bit of a tense moment with a neighbor earlier. Nothing that won't settle.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        const place = placePhraseOf(mem);
        const timing = timingPhraseOf(mem, world.day);
        return `Had a tense moment with ${names} ${place} ${timing}. Nothing that won't settle with a little time — we've both been on the lane long enough to know that.`;
      },
      choices: [
        {
          id: 'ev_encounter_friction_participant_warm',
          label: `Give it a day or two.`,
          tone: 'gentle',
          nextNodeId: 'ev_encounter_friction_participant_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_encounter_friction_participant_end: {
          moodLabel: 'Philosophical',
          text: `Cedar and brass don't always agree on the joinery — but the house still stands.`,
        },
      },
    },
  ),

  // ============ B. Player-action witness echoes (subjectPlayer: true) ============

  // 6. A neighbor saw the player wish at the fountain
  makeSimpleTopic(
    'everyday_fountain_wish_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: FOUNTAIN_WISH_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Curious',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, FOUNTAIN_WISH_MEMORY);
        if (!mem) {
          return `Someone made a wish at the old fountain the other day — the coin glinted in the sun.`;
        }
        const timing = timingPhraseOf(mem, world.day);
        return `I saw you by the fountain ${timing} — did the coin land heads up? They say that's the lucky way.`;
      },
      choices: [
        {
          id: 'ev_fountain_wish_warm',
          label: `Here's hoping it heard me.`,
          tone: 'warm',
          nextNodeId: 'ev_fountain_wish_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_fountain_wish_end: {
          moodLabel: 'Warm',
          text: `The fountain's been listening to the lane longer than any of us. It knows the difference between a wish and a want.`,
        },
      },
    },
  ),

  // 7. A neighbor saw the player skipping stones at Mirror Pond — the writer
  //    records a visual-radius witness (no acoustic band), so the line speaks
  //    of seeing, not hearing.
  makeSimpleTopic(
    'everyday_pond_skip_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: POND_SKIP_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Amused',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, POND_SKIP_MEMORY);
        if (!mem) {
          return `Someone was skipping stones at Mirror Pond the other day. It's a calm spot for it.`;
        }
        const timing = timingPhraseOf(mem, world.day);
        return `I saw you skipping stones at Mirror Pond ${timing} — looked like a good rhythm. The pond's been calm enough for skipping lately.`;
      },
      choices: [
        {
          id: 'ev_pond_skip_warm',
          label: `It's a peaceful spot.`,
          tone: 'warm',
          nextNodeId: 'ev_pond_skip_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_pond_skip_end: {
          moodLabel: 'Warm',
          text: `The pond keeps its own counsel. A few skipped stones won't trouble it.`,
        },
      },
    },
  ),

  // 8. A neighbor saw the player be tactless (social consequence)
  makeSimpleTopic(
    'everyday_player_blunt_echo',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: PLAYER_BLUNT_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Gentle',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, PLAYER_BLUNT_MEMORY);
        if (!mem) {
          return `There was a bit of a sharp word on the lane earlier — nothing that can't be smoothed over.`;
        }
        const timing = timingPhraseOf(mem, world.day);
        return `I couldn't help but notice things got a bit pointed ${timing}. No judgment — we all have days where the words come out before the thought catches up.`;
      },
      choices: [
        {
          id: 'ev_player_blunt_warm',
          label: `I'll try to do better.`,
          tone: 'gentle',
          nextNodeId: 'ev_player_blunt_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_player_blunt_end: {
          moodLabel: 'Understanding',
          text: `The lane forgives quicker than it forgets. A kind word tomorrow covers a sharp one today.`,
        },
      },
    },
  ),

  // 9. The resident the player made amends to recalls it — the writer grants
  //    this memory to the amends recipient (sourceKind 'participant'), so the
  //    line speaks as the recipient, not a bystander who watched.
  makeSimpleTopic(
    'everyday_player_amends_echo',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: PLAYER_AMENDS_MEMORY,
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, PLAYER_AMENDS_MEMORY);
        if (!mem) {
          return `Someone made things right on the lane the other day — that's always good to see.`;
        }
        const timing = timingPhraseOf(mem, world.day);
        return `You came back to make things right ${timing}. That takes a steady heart — not everyone on the lane would do the same.`;
      },
      choices: [
        {
          id: 'ev_player_amends_warm',
          label: `It felt like the right thing to do.`,
          tone: 'warm',
          nextNodeId: 'ev_player_amends_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_player_amends_end: {
          moodLabel: 'Warm',
          text: `The lane remembers the mending more than the breaking. That's the kind of neighbor people hope for.`,
        },
      },
    },
  ),
];
