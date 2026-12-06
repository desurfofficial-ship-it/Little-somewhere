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
        `You've been steady with the glasshouse pots: three harvests now, and the soil knows your hands. That's not luck; that's patience. The cuttings I keep for you are on the potting bench whenever you want them.`,
      choices: [
        {
          id: 'ev_mastery_greenhouse_warm',
          label: `It feels different now, like the plants expect me.`,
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
        `I notice you've been sitting with the shelf: two books now, and you always come back to the reading chair. That's how it starts. The stories here aren't long, but they grow roots in people who keep returning.`,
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
        `Five mornings at the dough table now, and your hands have found the rhythm. The crust tells me everything: you're pressing with your palms now, not your fingers. That's how the old bakers did it. You'd have liked them.`,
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
          text: `Lavender shortbread, when the sprigs are ready. It's a patient recipe, and so are you now.`,
        },
      },
    },
  ),

  // ── Stage 1 (C-03 continuation): one expressive acknowledgment per remaining
  // ── mastered practice. Same pattern, same band, zero schema bump.

  // Nora acknowledges the tea ritual (tea_tables tier "Warm Rituals" — 5+
  // shared cups across the nook tea tray and Arthur's copper kettle).
  // Gates on: teaMilestone sideFlag (set by pourReaderCupAction and
  // pourKettleCupAction when the combined counter crosses five).
  makeSimpleTopic(
    'everyday_mastery_tea_nora',
    'nora',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['teaMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Pleased',
      buildText: () =>
        `Five cups now, between the two tables, and the trays have started keeping a place for you. Tea is a small ceremony, and you keep it well. The nook kettle is yours to tip whenever the reading runs long.`,
      choices: [
        {
          id: 'ev_mastery_tea_warm',
          label: `It has become the quiet center of my days.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_tea_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_tea_curious',
          label: `Do you and Arthur trade kettle secrets?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_tea_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_tea_end: {
          moodLabel: 'Pleased',
          text: `Constantly. His pour is precise, mine is generous. The cups turn out the same.`,
        },
      },
    },
  ),

  // Arthur acknowledges mending practice (mending tier "Workbench Friend" —
  // 6+ winding sessions and admired projects at the copperwheel bench).
  // Gates on: mendingMilestone sideFlag (set by checkWorkbenchProjectAction).
  makeSimpleTopic(
    'everyday_mastery_mending_arthur',
    'arthur',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['mendingMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Proud',
      buildText: () =>
        `Six turns at the bench now, between the winding and the watching. Your hands have stopped hurrying, which is the whole secret of a mainspring. The ledger page with your initials is the proudest one in the book.`,
      choices: [
        {
          id: 'ev_mastery_mending_warm',
          label: `The bench feels like it expects me now.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_mending_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_mending_curious',
          label: `What should a steady hand learn next?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_mending_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_mending_end: {
          moodLabel: 'Proud',
          text: `Pivots. Every small thing in this shop turns on a pivot, including the days.`,
        },
      },
    },
  ),

  // Toby acknowledges fishing patience (fishing tier "Patient Angler" — 4+
  // catches). Gates on: fishingMilestone sideFlag (set by performFishingAction).
  makeSimpleTopic(
    'everyday_mastery_fishing_toby',
    'toby',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['fishingMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Quiet',
      buildText: () =>
        `Four quiet catches. You wait well. The pond notices people who do not hurry it. That is most of fishing, and most of everything.`,
      choices: [
        {
          id: 'ev_mastery_fishing_warm',
          label: `I like the waiting more than the catching.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_fishing_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_fishing_gentle',
          label: `Do the fish get used to you?`,
          tone: 'gentle',
          nextNodeId: 'ev_mastery_fishing_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_mastery_fishing_end: {
          moodLabel: 'Quiet',
          text: `They get used to stillness. So do I.`,
        },
      },
    },
  ),

  // Sora acknowledges the photography habit (photography tier "Quiet
  // Observer" — 3+ captures). Gates on: photoMilestone sideFlag (set by
  // performPhotoAction).
  makeSimpleTopic(
    'everyday_mastery_photography_sora',
    'sora',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['photoMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Warm',
      buildText: () =>
        `Three photographs of the lane now. You have the good habit: you raise the camera when the light is honest, not when the hour is grand. The evening hush keeps posing for you.`,
      choices: [
        {
          id: 'ev_mastery_photography_warm',
          label: `The lane is different through the lens.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_photography_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_photography_curious',
          label: `Which view would you keep if you could keep only one?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_photography_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_photography_end: {
          moodLabel: 'Warm',
          text: `The lantern shadows on the pond, just after the music stops. Do not tell my violin.`,
        },
      },
    },
  ),

  // Barnaby acknowledges the woodshop bench habit (Living Depth WP-α —
  // 4+ hand-tool sessions). Gates on: woodshopMilestone sideFlag (set by
  // workWoodshopBenchAction when the session counter crosses four).
  makeSimpleTopic(
    'everyday_mastery_woodshop_barnaby',
    'barnaby',
    'relationship_tier',
    7,
    {
      sideFlagsTrue: ['woodshopMilestone'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Gruffly pleased',
      buildText: () =>
        `Four sessions at my bench now. I counted. You rack the chisels bevel up and you sweep before the glue skins over, which is more than most folks manage in a year. The tin stays where guests can reach it, and the door latch lifts easy for you.`,
      choices: [
        {
          id: 'ev_mastery_woodshop_warm',
          label: `Your shop feels like somewhere I have always worked.`,
          tone: 'warm',
          nextNodeId: 'ev_mastery_woodshop_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_mastery_woodshop_curious',
          label: `What is on the trestles tomorrow?`,
          tone: 'curious',
          nextNodeId: 'ev_mastery_woodshop_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_mastery_woodshop_end: {
          moodLabel: 'Gruffly pleased',
          text: `The chalkboard will tell you before I do. A good shop keeps its plans where the shavings cannot reach them.`,
        },
      },
    },
  ),
];
