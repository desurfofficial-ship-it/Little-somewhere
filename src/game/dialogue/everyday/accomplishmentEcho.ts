/**
 * Accomplishment Echo — dialogue topics that connect player accomplishments
 * to resident recognition.
 *
 * Core Gameplay Integration Campaign Phase 2 (Workstream B): cross-system
 * integration via `sideFlagsTrue`. These topics gate on accomplishment
 * sideFlags (recipe first-cook, storyline outcome) rather than NPC memories.
 * When the player completes a meaningful action, the relevant resident
 * acknowledges it in everyday conversation — connecting the cooking/storyline
 * systems to the dialogue system.
 *
 * **Identity-aligned:** These are warm, specific acknowledgments — not quest
 * markers, not progression gates, not FOMO. The resident simply notices and
 * appreciates what the player has done. `notSeenToday: true` ensures each
 * acknowledgment surfaces at most once per day.
 *
 * **Zero schema bump:** All sideFlags already exist (set by the recipe
 * first-cook reducer and the storyline completion sync). These topics are
 * pure readers.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic } from '../../dialogueEngine';

export const ACCOMPLISHMENT_ECHO_TOPICS: readonly DialogueTopic[] = [
  // Clara acknowledges the player's first herb loaf cook.
  // Gates on: recipeFirstCooked_recipe_herb_loaf sideFlag (set by cookRecipeAction).
  // Connects: cooking system → resident dialogue.
  makeSimpleTopic(
    'everyday_accomplishment_herb_loaf_clara',
    'clara',
    'relationship_tier',
    6,
    {
      sideFlagsTrue: ['recipeFirstCooked_recipe_herb_loaf'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: () =>
        `I heard you baked an herb loaf at your hearth, lemon thyme and wild honey if my nose didn't lie. That's a proper lane recipe. You're settling in well.`,
      choices: [
        {
          id: 'ev_accomp_herb_loaf_warm',
          label: `It smelled right, like the bakery on a slow morning.`,
          tone: 'warm',
          nextNodeId: 'ev_accomp_herb_loaf_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_accomp_herb_loaf_curious',
          label: `Any tips on the crust?`,
          tone: 'curious',
          nextNodeId: 'ev_accomp_herb_loaf_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_accomp_herb_loaf_end: {
          moodLabel: 'Warm',
          text: `The crust is patience. Let the hearthstone cool a breath before you turn it, and you'll feel when it's ready.`,
        },
      },
    },
  ),

  // Pip acknowledges the printed zine.
  // Gates on: pipZinePrinted sideFlag (set by storyline completion sync).
  // Connects: storyline system → resident dialogue.
  makeSimpleTopic(
    'everyday_accomplishment_zine_pip',
    'pip',
    'relationship_tier',
    6,
    {
      sideFlagsTrue: ['pipZinePrinted'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Proud',
      buildText: () =>
        `Issue #1 is out there now. Neighbors are actually reading it on the bench, and I still can't believe it came together. Thank you for helping me find the pages.`,
      choices: [
        {
          id: 'ev_accomp_zine_warm',
          label: `It's a real zine now. The lane needed it.`,
          tone: 'warm',
          nextNodeId: 'ev_accomp_zine_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_accomp_zine_gentle',
          label: `You did the hard part. I just carried chalk.`,
          tone: 'gentle',
          nextNodeId: 'ev_accomp_zine_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_accomp_zine_end: {
          moodLabel: 'Proud',
          text: `The chalk was the brave part. Issue #2 is already scratching at the back of my mind.`,
        },
      },
    },
  ),
];
