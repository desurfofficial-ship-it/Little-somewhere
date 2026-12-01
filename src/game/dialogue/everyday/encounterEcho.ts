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
 * Two categories of orphaned tags are consumed:
 *
 *   A. NPC↔NPC encounter tags (subjectPlayer: false — the NPC is the
 *      participant/witness, not the player):
 *      - `witnessed_chat` — a neighbor saw two residents chatting
 *      - `encounter_neighbor_chat` — a participant recalls a pleasant chat
 *      - `witnessed_friction` — a neighbor noticed a prickly exchange
 *      - `encounter_friction` — a participant reflects on a tense moment
 *
 *   B. Player-action witness tags (subjectPlayer: true — the player is
 *      the subject, the NPC is the witness):
 *      - `fountain_wish` — a neighbor saw the player wish at the fountain
 *      - `pond_skip` — a neighbor heard stones skipping at Mirror Pond
 *      - `player_blunt_observed` — a neighbor saw the player be tactless
 *      - `player_amends` — a neighbor saw the player make amends
 */
import { DialogueTopic } from '../../types';
import { findSpeakerMemory, makeSimpleTopic } from '../../dialogueEngine';
import { RESIDENTS } from '../../residents';

/** Window (days) the echo family stays audible. */
const ECHO_WINDOW_DAYS = 4;

/** Resolve resident IDs to display names for natural dialogue. */
function namesOf(ids: readonly string[]): string {
  return ids.map((id) => RESIDENTS[id as keyof typeof RESIDENTS]?.name ?? id).join(' and ');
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
      requiresNpcMemory: {
        tags: ['witnessed_chat'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['witnessed_chat'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `The lane's been lively with chatter lately — good to hear neighbors catching up.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of neighbors';
        return `I saw ${names} catching up by the plaza earlier — seemed like a good conversation. The lane's been lively today.`;
      },
      choices: [
        {
          id: 'ev_encounter_witness_warm',
          label: `It's nice seeing everyone around.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_witness_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['witnessed_chat'],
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

  // 2. A participant recalls a pleasant chat with another resident
  makeSimpleTopic(
    'everyday_encounter_participant_echo',
    'any',
    'event_reaction',
    6,
    {
      requiresNpcMemory: {
        tags: ['encounter_neighbor_chat'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['encounter_neighbor_chat'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `Had a good catch-up with a neighbor earlier — always nice to slow down on the lane.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        return `Had a lovely chat with ${names} earlier today. Sometimes the best part of the lane is just stopping to talk.`;
      },
      choices: [
        {
          id: 'ev_encounter_participant_warm',
          label: `Those moments are the best part.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_participant_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['encounter_neighbor_chat'],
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

  // 3. A neighbor noticed a prickly exchange between two residents
  makeSimpleTopic(
    'everyday_encounter_friction_witness',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: {
        tags: ['witnessed_friction'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Concerned',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['witnessed_friction'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `There was a bit of tension on the lane earlier — I hope everyone's alright.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of folks';
        return `I think ${names} had a prickly exchange earlier. I hope they're alright — sometimes a little space is all anyone needs.`;
      },
      choices: [
        {
          id: 'ev_encounter_friction_witness_warm',
          label: `Maybe they'll come around.`,
          tone: 'gentle',
          nextNodeId: 'ev_encounter_friction_witness_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
          markMemoryTagsMentioned: ['witnessed_friction'],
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

  // 4. A participant reflects on a tense moment
  makeSimpleTopic(
    'everyday_encounter_friction_participant',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['encounter_friction'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Reflective',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['encounter_friction'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `Had a bit of a tense moment with a neighbor earlier. Nothing that won't settle.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        return `Had a tense moment with ${names} earlier. Nothing that won't settle with a little time — we've both been on the lane long enough to know that.`;
      },
      choices: [
        {
          id: 'ev_encounter_friction_participant_warm',
          label: `Give it a day or two.`,
          tone: 'gentle',
          nextNodeId: 'ev_encounter_friction_participant_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
          markMemoryTagsMentioned: ['encounter_friction'],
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

  // 5. A neighbor saw the player wish at the fountain
  makeSimpleTopic(
    'everyday_fountain_wish_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['fountain_wish'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
        subjectPlayer: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Curious',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['fountain_wish'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `Someone made a wish at the old fountain yesterday — the coin glinted in the sun.`;
        }
        return `I saw you at the fountain earlier — did the coin land heads up? They say that's the lucky way.`;
      },
      choices: [
        {
          id: 'ev_fountain_wish_warm',
          label: `Here's hoping it heard me.`,
          tone: 'warm',
          nextNodeId: 'ev_fountain_wish_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['fountain_wish'],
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

  // 6. A neighbor heard stones skipping at Mirror Pond
  makeSimpleTopic(
    'everyday_pond_skip_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['pond_skip'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
        subjectPlayer: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Amused',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['pond_skip'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `Someone was skipping stones at Mirror Pond the other day — the sound carries across the water.`;
        }
        return `I heard stones skipping at Mirror Pond earlier — sounded like you were having a good time. The pond's been calm enough for skipping lately.`;
      },
      choices: [
        {
          id: 'ev_pond_skip_warm',
          label: `It's a peaceful spot.`,
          tone: 'warm',
          nextNodeId: 'ev_pond_skip_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pond_skip'],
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

  // 7. A neighbor saw the player be tactless (social consequence)
  makeSimpleTopic(
    'everyday_player_blunt_echo',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: {
        tags: ['player_blunt_observed'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
        subjectPlayer: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Gentle',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['player_blunt_observed'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `There was a bit of a sharp word on the lane earlier — nothing that can't be smoothed over.`;
        }
        return `I couldn't help but notice things got a bit pointed earlier. No judgment — we all have days where the words come out before the thought catches up.`;
      },
      choices: [
        {
          id: 'ev_player_blunt_warm',
          label: `I'll try to do better.`,
          tone: 'gentle',
          nextNodeId: 'ev_player_blunt_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
          markMemoryTagsMentioned: ['player_blunt_observed'],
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

  // 8. A neighbor saw the player make amends (social reward)
  makeSimpleTopic(
    'everyday_player_amends_echo',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: {
        tags: ['player_amends'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
        subjectPlayer: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['player_amends'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `Someone made things right on the lane today — that's always good to see.`;
        }
        return `I saw you go back and make things right earlier. That takes a steady heart — not everyone on the lane would do the same.`;
      },
      choices: [
        {
          id: 'ev_player_amends_warm',
          label: `It felt like the right thing to do.`,
          tone: 'warm',
          nextNodeId: 'ev_player_amends_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['player_amends'],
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
