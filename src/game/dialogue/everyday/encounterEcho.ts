/**
 * Dialogue content module: ENCOUNTER_ECHO_TOPICS (Neighborhood Echoes).
 *
 * Closes the action->memory->dialogue loop for orphaned witness and
 * participant memory tags while maintaining strict provenance, timing, and
 * location grounding. Exact event retirement uses session.surfacedMemoryEventIds
 * rather than broad markMemoryTagsMentioned flips.
 */
import { DialogueTopic } from '../../types';
import { findSpeakerMemory, makeSimpleTopic } from '../../dialogueEngine';
import { RESIDENTS } from '../../residents';

/** Window (days) the echo family stays audible. */
const ECHO_WINDOW_DAYS = 4;

const WARM_PARTICIPANT_TAGS = [
  'encounter_neighbor_chat',
  'encounter_helped_chore',
  'encounter_evening_almanac',
  'encounter_pond_stories',
  'encounter_bell_chimes',
  'encounter_orchard_tea_talk',
  'encounter_orchard_tart_talk',
  'encounter_orchard_blossoms',
] as const;

/** Resolve resident IDs to display names for natural dialogue. */
function namesOf(ids: readonly string[]): string {
  return ids.map((id) => RESIDENTS[id as keyof typeof RESIDENTS]?.name ?? id).join(' and ');
}

function formatMemoryWhen(createdDay: number, currentDay: number): string {
  return currentDay - createdDay <= 0 ? 'earlier today' : 'the other day';
}

function formatPlaceClause(placeName: string | undefined): string {
  return placeName ? ` at ${placeName}` : '';
}

function formatParticipantLine(
  tag: string,
  names: string,
  placeClause: string,
  when: string,
): string {
  switch (tag) {
    case 'encounter_helped_chore':
      return `Traded a little help with ${names}${placeClause} ${when}. Many hands make the whole block feel lighter.`;
    case 'encounter_evening_almanac':
      return `Talked over old festival songs and town almanacs with ${names}${placeClause} ${when}. Funny how half a tune brings back a whole season.`;
    case 'encounter_pond_stories':
      return `Swapped pond stories with ${names}${placeClause} ${when}. Everyone along the bank notices a different ripple.`;
    case 'encounter_bell_chimes':
      return `Reminisced about the bell with ${names}${placeClause} ${when}. Funny how clearly an old sound stays in the timber.`;
    case 'encounter_orchard_tea_talk':
      return `Shared honeyed chamomile talk with ${names}${placeClause} ${when}. A warm kettle turns any errand unhurried.`;
    case 'encounter_orchard_tart_talk':
      return `Compared tart table notes with ${names}${placeClause} ${when}. A crisp crust always invites a longer story.`;
    case 'encounter_orchard_blossoms':
      return `Checked the crabapple blossoms with ${names}${placeClause} ${when}. First colour on the boughs steadies the whole week.`;
    case 'encounter_neighbor_chat':
    default:
      return `Had a lovely chat with ${names}${placeClause} ${when}. Sometimes the best part of the lane is just stopping to talk.`;
  }
}

export const ENCOUNTER_ECHO_TOPICS: readonly DialogueTopic[] = [
  // ============ A. NPC<->NPC encounter echoes (subjectPlayer: false) ============

  // 1. A neighbor recalls seeing two residents chatting
  makeSimpleTopic(
    'everyday_encounter_witness_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['witnessed_chat'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `The lane has been lively with chatter lately. It is good to hear neighbors catching up.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of neighbors';
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `I saw ${names} catching up${placeClause} ${when}. Seemed like a good conversation, and the lane feels livelier for it.`;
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
          text: `That's what a neighborhood is: folks knowing each other's rhythms.`,
        },
      },
    },
  ),

  // 2. A participant recalls a warm encounter with another resident
  makeSimpleTopic(
    'everyday_encounter_participant_echo',
    'any',
    'event_reaction',
    6,
    {
      requiresNpcMemory: {
        tags: [...WARM_PARTICIPANT_TAGS],
        provenance: ['firsthand'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: [...WARM_PARTICIPANT_TAGS],
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `Had a good catch up with a neighbor lately. Always nice to slow down on the lane.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return formatParticipantLine(mem.tag, names, placeClause, when);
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

  // 3. Reconciled pair everyday reminiscence (inserted at index 109)
  makeSimpleTopic(
    'everyday_encounter_reconciled_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['encounter_reconciled_chat'],
        provenance: ['firsthand'],
        unmentionedOnly: true,
        maxDaysOld: ECHO_WINDOW_DAYS,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Gentle',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['encounter_reconciled_chat'],
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `Been sharing a few gentle old memories along the lane lately. Quiet company goes a long way.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'an old friend';
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `Sat a while with ${names}${placeClause} ${when} over gentle old memories. Funny how time softens things once someone opens the door.`;
      },
      choices: [
        {
          id: 'ev_encounter_reconciled_warm',
          label: `I'm glad the square feels lighter.`,
          tone: 'warm',
          nextNodeId: 'ev_encounter_reconciled_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        ev_encounter_reconciled_end: {
          moodLabel: 'Gentle',
          text: `Some things only mend when you stop guarding them. Today felt steady.`,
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
      requiresNpcMemory: {
        tags: ['witnessed_friction'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `There was a bit of tension on the lane lately. I hope everyone is alright.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a couple of folks';
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `I think ${names} had a prickly exchange${placeClause} ${when}. I hope they're alright. Sometimes a little space is all anyone needs.`;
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
      requiresNpcMemory: {
        tags: ['encounter_friction'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
        });
        if (!mem) {
          return `Had a bit of a tense moment with a neighbor recently. Nothing that won't settle.`;
        }
        const names = mem.subjectResidents?.length ? namesOf(mem.subjectResidents) : 'a neighbor';
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `Had a tense moment with ${names}${placeClause} ${when}. Nothing that won't settle with a little time. We've both been on the lane long enough to know that.`;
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
          text: `Cedar and brass don't always agree on the joinery, yet the house still stands.`,
        },
      },
    },
  ),

  // ============ B. Player-action witness & recipient echoes (subjectPlayer: true) ============

  // 6. A neighbor saw the player wish at the fountain
  makeSimpleTopic(
    'everyday_fountain_wish_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['fountain_wish'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `Someone made a wish at the old fountain yesterday, and the coin glinted in the sun.`;
        }
        const place = mem.detail?.placeName ?? 'the fountain';
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `I saw you at ${place} ${when}. Did the coin land heads up? They say that's the lucky way.`;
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
          text: `The fountain has been listening to the lane longer than any of us. It knows the difference between a wish and a want.`,
        },
      },
    },
  ),

  // 7. A neighbor saw stones skipping at Mirror Pond (visual witness)
  makeSimpleTopic(
    'everyday_pond_skip_echo',
    'any',
    'event_reaction',
    8,
    {
      requiresNpcMemory: {
        tags: ['pond_skip'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `Someone was skipping stones at Mirror Pond the other day, sending rings across the water.`;
        }
        const place = mem.detail?.placeName ?? 'Mirror Pond';
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `I saw you skipping stones at ${place} ${when}. Looked like you were having a good time. The pond has been calm enough for skipping lately.`;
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
      requiresNpcMemory: {
        tags: ['player_blunt_observed'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `There was a bit of a sharp word on the lane recently. Nothing that can't be smoothed over.`;
        }
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `I couldn't help noticing things got a bit pointed${placeClause} ${when}. No judgment. We all have days where the words come out before the thought catches up.`;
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

  // 9. The amends recipient remembers the player making amends (participant voice)
  makeSimpleTopic(
    'everyday_player_amends_echo',
    'any',
    'event_reaction',
    10,
    {
      requiresNpcMemory: {
        tags: ['player_amends'],
        provenance: ['firsthand'],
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
          provenance: ['firsthand'],
          unmentionedOnly: true,
          maxDaysOld: ECHO_WINDOW_DAYS,
          subjectPlayer: true,
        });
        if (!mem) {
          return `It means a great deal when someone comes back to make things right on the lane.`;
        }
        const placeClause = formatPlaceClause(mem.detail?.placeName);
        const when = formatMemoryWhen(mem.createdDay, world.day);
        return `You came back to make things right${placeClause} ${when}. That takes a steady heart, and not everyone would do the same.`;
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
