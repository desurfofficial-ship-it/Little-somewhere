/**
 * Mastery Echo — dialogue topics that acknowledge the player's practiced
 * mastery of everyday activities.
 *
 * Core Gameplay Integration Campaign Phase 3 (C-03 lite): wires the dormant
 * memento tiers (bookStackTier, honeyDipper, recipeCardTier) to expressive
 * dialogue. The memento tiers were derived in progressionVisuals.ts but never
 * consumed by any reducer — these topics close that loop by giving each
 * milestone a warm, specific acknowledgment from the relevant resident.
 *
 * **C-03 pattern:** "one expressive gated action per mastered practice, never
 * numeric." Each milestone unlocks ONE dialogue acknowledgment — no mechanical
 * perks, no skill trees, no XP. The resident simply notices and appreciates
 * the player's dedication.
 *
 * **Identity-aligned:** `notSeenToday: true` ensures each acknowledgment
 * surfaces at most once per day. No FOMO, no grind, no obligation. The
 * acknowledgment is a relational moment, not a progression gate.
 *
 * **Zero schema bump:** Milestone sideFlags are set by the greenhouse harvest,
 * book nook browse, and bakery knead reducers (actions.ts) when thresholds
 * are crossed. The sideFlags are sanitizer-safe (boolean values preserved by
 * sanitizeSideFlags). No WorldState shape change.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic } from '../../dialogueEngine';

export const MASTERY_ECHO_TOPICS: readonly DialogueTopic[] = [
  // Mina acknowledges greenhouse mastery (honeyDipper tier — 3+ harvests).
  // Gates on: greenhouseHarvestMilestone sideFlag (set by harvestFromGreenhouseAction).
  // Connects: greenhouse activity progression → resident dialogue.
  makeSimpleTopic(
    'everyday_mastery_greenhouse_mina',
    'mina',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['greenhouseHarvestMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: () =>
        `You've been steady with the glasshouse pots — three harvests now, and the soil knows your hands. That's not luck; that's patience. The cuttings I keep for you are on the potting bench whenever you want them.`,
      choices: [
        {
          id: 'ev_mastery_greenhouse_warm',
          label: `It feels different now — like the plants expect me.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_greenhouse_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_greenhouse_curious',
          label: `What would you plant next, if it were yours?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_greenhouse_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_greenhouse_end: {
          moodLabel: 'Warm',
          text: `Foxglove, come spring. They're particular, but you've earned particular.`,
        },
      },
    },
  ),

  // Nora acknowledges reading habit (bookStack tier — 2+ books read).
  // Gates on: readingMilestone sideFlag (set by interactWithNookProp browse action).
  // Connects: book nook activity progression → resident dialogue.
  makeSimpleTopic(
    'everyday_mastery_reading_nora',
    'nora',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['readingMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Pleased',
      buildText: () =>
        `I notice you've been sitting with the shelf — two books now, and you always come back to the reading chair. That's how it starts. The stories here aren't long, but they grow roots in people who keep returning.`,
      choices: [
        {
          id: 'ev_mastery_reading_warm',
          label: `The chair helps. It feels like it was waiting.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_reading_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_reading_gentle',
          label: `I didn't used to read this slowly.`,
          tone: 'gentle',
          nextNodeId: 'ev_mastery_reading_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_mastery_reading_end: {
          moodLabel: 'Pleased',
          text: `Slow reading is the best kind. The lane has time for it.`,
        },
      },
    },
  ),

  // Clara acknowledges baking practice (recipeCard tier — 5+ kneading sessions).
  // Gates on: bakingMilestone sideFlag (set by interactWithBakeryProp knead action).
  // Connects: bakery activity progression → resident dialogue.
  makeSimpleTopic(
    'everyday_mastery_baking_clara',
    'clara',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['bakingMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Proud',
      buildText: () =>
        `Five mornings at the dough table now — your hands have found the rhythm. The crust tells me everything: you're pressing with your palms now, not your fingers. That's how the old bakers did it. You'd have liked them.`,
      choices: [
        {
          id: 'ev_mastery_baking_warm',
          label: `It feels less like work every time.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_baking_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_baking_curious',
          label: `What did the old bakers make that I haven't tried?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_baking_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_baking_end: {
          moodLabel: 'Proud',
          text: `Lavender shortbread, when the sprigs are ready. It's a patient recipe — but so are you, now.`,
        },
      },
    },
  ),
];
