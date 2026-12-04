/**
 * Dialogue content module: SHARED_VISIT_ECHO_TOPICS (Stage 3 — Memory-Driven
 * Living World, validation report §9 #3 / finding V-3).
 *
 * The three missing shared-experience echoes. Stage 2's SF-4 machinery
 * computed the shared-visit boost for all six LR activities, but only three
 * (`shared_featured_reading` → Nora, `shared_workbench_hour` → Arthur,
 * `shared_quiet_repair` → Barnaby) had everyday echo topics that let the
 * resident bring the experience up again after the visit. The other three —
 * Sora's tea cart pause, Clara's morning pastry, Toby's sketching hour —
 * changed the tier greeting, journal notes, and emergent threads, but had no
 * "I keep thinking about…" conversational afterlife. This module gives each
 * of them one, in exactly the proven `everyday/reflections` pattern:
 *
 *   - gated strictly on the speaker's OWN player-facing memory ledger
 *     (`requiresNpcMemory` with `tags` array form + `unmentionedOnly` +
 *     `maxDaysOld: 6`, matching `SHARED_ECHO_WINDOW_DAYS`), never on world
 *     state the speaker could not have witnessed (no omniscience);
 *   - base priority 14, mirroring Nora's arithmetic: with the SF-4 R1 context
 *     boost (max +5) the echo reaches 19, decisively above `event_gift_thanks`'
 *     18 when both unmentioned memories coexist, while staying deeply below
 *     the event_reaction band ceiling (68 + authored winners);
 *   - the engine's general `requiresNpcMemory.unmentionedOnly` surfacing
 *     fallback (dialogueEngine.ts) retires exactly the memory the dialogue
 *     told, and every choice additionally carries `markMemoryTagsMentioned`
 *     as the belt-and-suspenders path — so the acknowledgement never repeats
 *     indefinitely;
 *   - zero hyphens or dashes in any player-facing string
 *     (`skills/cozy-character-dialogue/SKILL.md`).
 *
 * Provenance note (Toby): the sketching-hour memory row's `detail.placeName`
 * records the host's homeName (Stage 2 producer convention), which for Toby's
 * exterior activity is "Linden Loft", not the venue. Toby hosted the hour at
 * his own golden-hour anchor under the Hollow Oak and watched every page —
 * naming the oak is firsthand knowledge (his own completion summary records
 * it), so his line names the oak directly instead of reading a detail field
 * that would put his living room at the riverside.
 *
 * Ordering contract: registered at the END of the DIALOGUE_TOPICS aggregate
 * (see ../index.ts) per the append-only tail rule. The golden snapshot is
 * regenerated with written justification in
 * scripts/dialogue-topics-golden-justification.md — never reordered.
 */
import { DialogueTopic } from '../../types';
import { findSpeakerMemory, makeSimpleTopic } from '../../dialogueEngine';

export const SHARED_VISIT_ECHO_TOPICS: readonly DialogueTopic[] = [
  // LR-7 Sora — tea cart pause echo (shared_teacart_pause).
  makeSimpleTopic(
    'everyday_sora_teacart_echo',
    'sora',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['shared_teacart_pause'],
        unmentionedOnly: true,
        maxDaysOld: 6,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Fond',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['shared_teacart_pause'],
          unmentionedOnly: true,
          maxDaysOld: 6,
        });
        const place = mem?.detail?.placeName ?? 'her tea cart';
        return `I keep thinking about the pause we shared at ${place}. Two cups, one slow arpeggio, and the steam carrying the sound down the lane. The kettle will be warm again soon; come sit when you pass by.`;
      },
      choices: [
        {
          id: 'ev_sora_teacart_echo_warm',
          label: 'It was the quietest hour of my week.',
          tone: 'warm',
          nextNodeId: 'ev_sora_teacart_echo_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['shared_teacart_pause'],
        },
      ],
      endings: {
        ev_sora_teacart_echo_end: {
          moodLabel: 'Warm',
          text: 'Unhurried company keeps the tea warm longest, don’t you think?',
        },
      },
    },
  ),

  // LR-3 Clara — morning pastry echo (shared_morning_pastry).
  makeSimpleTopic(
    'everyday_clara_pastry_echo',
    'clara',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['shared_morning_pastry'],
        unmentionedOnly: true,
        maxDaysOld: 6,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Fond',
      buildText: (resId, world) => {
        const mem = findSpeakerMemory(resId, world, {
          tags: ['shared_morning_pastry'],
          unmentionedOnly: true,
          maxDaysOld: 6,
        });
        const place = mem?.detail?.placeName ?? 'the bakery corner';
        return `I keep thinking about the slow morning we shared at ${place}. First crackles of the crust, two cups, and nothing that needed doing. The corner seat is yours whenever the ovens are warm.`;
      },
      choices: [
        {
          id: 'ev_clara_pastry_echo_warm',
          label: 'The café corner felt like home that morning.',
          tone: 'warm',
          nextNodeId: 'ev_clara_pastry_echo_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['shared_morning_pastry'],
        },
      ],
      endings: {
        ev_clara_pastry_echo_end: {
          moodLabel: 'Warm',
          text: 'A good bake is half crust, half company.',
        },
      },
    },
  ),

  // LR-8 Toby — sketching hour echo (shared_sketching_hour).
  makeSimpleTopic(
    'everyday_toby_sketching_echo',
    'toby',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['shared_sketching_hour'],
        unmentionedOnly: true,
        maxDaysOld: 6,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Fond',
      buildText: () =>
        'The sketchbook still holds the page from our hour under the Hollow Oak. Root curls in charcoal, smudges left where they fell, and a page with room for two. Come back when the light turns gold.',
      choices: [
        {
          id: 'ev_toby_sketching_echo_warm',
          label: 'I liked leaving the smudges where they fell.',
          tone: 'warm',
          nextNodeId: 'ev_toby_sketching_echo_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['shared_sketching_hour'],
        },
      ],
      endings: {
        ev_toby_sketching_echo_end: {
          moodLabel: 'Reflective',
          text: 'Quiet pages hold the most.',
        },
      },
    },
  ),
];
