/**
 * Dialogue content module: SEASON_TOPICS (STEP 3 — C-02, Seasons That Live).
 *
 * Eight everyday `daily_slice` observations, two per season, spoken by
 * whichever resident the player chats with (`residentId: 'any'`). Together
 * with the four shipped `season_spring_buds` / `season_summer_shade` /
 * `season_autumn_harvest` / `season_winter_hearths` topics in
 * `./seasonalSlice`, every season now carries a two-topic-deep pool of
 * seasonal color, so a resident can mark the turn of the year on two
 * different days without repeating themselves.
 *
 * Season-truth rule (STEP 3 C-02 hard rule: seasonal *color*, never seasonal
 * *exclusivity*): each topic is gated exactly on the dormant `seasons`
 * condition plus `notSeenToday` and a gentle `minTier: 'acquaintance'` gate,
 * mirroring the shipped seasonalSlice conventions. They are strictly
 * ADDITIVE: no ordinary topic is gated, locked, or replaced by season, and
 * the engine's own condition set stays untouched.
 *
 * Selection/repetition posture: identical to the rest of the seasonal slice
 * (`daily_slice` band, priority 1, `historyScope: 'global'`). Registry order
 * keeps the earlier seasonalSlice observations ahead on ties, so these
 * rotate in once those are spent for the day (the same-day −28 penalty);
 * residents' own daily pools still outrank seasonal color on a fresh day.
 * Appended at the registry tail per the append-only ordering contract (see
 * ./index.ts).
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic, resolveRelationshipGreeting } from '../../dialogueEngine';

export const SEASON_TOPICS: readonly DialogueTopic[] = [
  // ================= SPRING =================
  makeSimpleTopic(
    'season_spring_planters',
    'any',
    'daily_slice',
    1,
    { seasons: ['spring'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Hopeful',
      buildText: (id, w, p) =>
        `${resolveRelationshipGreeting(id, w, p)} The Willow Step window boxes are waking up. Mina has the cold frame propped open most mornings now, and the whole lane smells like wet terracotta and new leaves.`,
      choices: [
        {
          id: 'season_spring_planters_reply',
          label: 'The lane always smells like a garden waking up.',
          tone: 'warm',
          nextNodeId: 'season_spring_planters_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_spring_planters_end: {
          moodLabel: 'Bright',
          text: `First buds on the bare rows, shutters open before breakfast. Spring arrives a window box at a time.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_spring_postcards',
    'any',
    'daily_slice',
    1,
    { seasons: ['spring'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Cheerful',
      buildText: () =>
        `Jun’s mailbag looked twice as full today. Everyone on the route is writing spring letters again, and one envelope had a pressed violet tucked under the flap.`,
      choices: [
        {
          id: 'season_spring_postcards_reply',
          label: 'A pressed violet travels better than any photograph.',
          tone: 'gentle',
          nextNodeId: 'season_spring_postcards_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_spring_postcards_end: {
          moodLabel: 'Warm',
          text: `The whole route perks up once the meadow paths dry out. Even the notices on the board are about plantings instead of patching.`,
        },
      },
    },
  ),

  // ================= SUMMER =================
  makeSimpleTopic(
    'season_summer_pond_ripples',
    'any',
    'daily_slice',
    1,
    { seasons: ['summer'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Serene',
      buildText: () =>
        `The reeds at Mirror Pond have gone tall enough to whisper. Warm stones along the bank hold the noon sun well into the golden hour, and the tiny carp rise slow as bubbles.`,
      choices: [
        {
          id: 'season_summer_pond_reply',
          label: 'Summer evenings belong at the water’s edge.',
          tone: 'gentle',
          nextNodeId: 'season_summer_pond_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        season_summer_pond_end: {
          moodLabel: 'Unhurried',
          text: `Sit anywhere on the planks and the day stretches politely. The pond keeps its own easy clock in summer.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_summer_greenhouse_mist',
    'any',
    'daily_slice',
    1,
    { seasons: ['summer'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Fresh',
      buildText: () =>
        `You can smell the Sunbeam Greenhouse from the square when the glass warms up. Mina mists the benches twice a day now, and the damp terracotta drifts all the way past the fountain.`,
      choices: [
        {
          id: 'season_summer_greenhouse_reply',
          label: 'That misty greenhouse smell is summer itself.',
          tone: 'warm',
          nextNodeId: 'season_summer_greenhouse_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_summer_greenhouse_end: {
          moodLabel: 'Light',
          text: `Long glare outside, cool green shade within. Step in once and you come out smelling like a garden.`,
        },
      },
    },
  ),

  // ================= AUTUMN =================
  makeSimpleTopic(
    'season_autumn_crisp_morning',
    'any',
    'daily_slice',
    1,
    { seasons: ['autumn'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Crisp',
      buildText: () =>
        `First properly crisp morning of the season. Breath fogged over the fountain basin, the mossy stones were slick with dew, and every scarf in the square came out of its drawer at once.`,
      choices: [
        {
          id: 'season_autumn_crisp_reply',
          label: 'Crisp mornings make the whole lane feel newly washed.',
          tone: 'warm',
          nextNodeId: 'season_autumn_crisp_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_autumn_crisp_end: {
          moodLabel: 'Mellow',
          text: `The fountain plume caught the low sun like spun sugar. Days like this one deserve a slow walk and a warm cup.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_autumn_pressed_leaves',
    'any',
    'daily_slice',
    1,
    { seasons: ['autumn'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Reflective',
      buildText: () =>
        `Nora has the almanac table crowded with pressed leaves again, one for every festival the lane can remember. The bookshop smells like paper and woodsmoke this time of year.`,
      choices: [
        {
          id: 'season_autumn_leaves_reply',
          label: 'Every pressed leaf keeps a whole afternoon inside it.',
          tone: 'curious',
          nextNodeId: 'season_autumn_leaves_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        season_autumn_leaves_end: {
          moodLabel: 'Fond',
          text: `She can name the festival from the leaf alone. Autumn turns the whole lane into a keepsake drawer.`,
        },
      },
    },
  ),

  // ================= WINTER =================
  makeSimpleTopic(
    'season_winter_pond_ice_rim',
    'any',
    'daily_slice',
    1,
    { seasons: ['winter'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Quiet',
      buildText: () =>
        `Mirror Pond is wearing a lace rim of ice along the reeds this morning. The brook still murmurs under the footbridge, but the shallows have gone still and glassy.`,
      choices: [
        {
          id: 'season_winter_pond_reply',
          label: 'The quiet pond in winter has its own kind of music.',
          tone: 'gentle',
          nextNodeId: 'season_winter_pond_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        season_winter_pond_end: {
          moodLabel: 'Still',
          text: `Even the carp keep to the deep water till the sun warms the planks. Winter makes the pond a listening place.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_winter_early_lanterns',
    'any',
    'daily_slice',
    1,
    { seasons: ['winter'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Cozy',
      buildText: () =>
        `The festoon lanterns came on while the fountain was still catching low light today. Frost furred the bench slats by the gazebo, and every window on Willow Step glowed amber behind the curtains.`,
      choices: [
        {
          id: 'season_winter_lanterns_reply',
          label: 'Early lanterns make the short days feel generous.',
          tone: 'warm',
          nextNodeId: 'season_winter_lanterns_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_winter_lanterns_end: {
          moodLabel: 'Snug',
          text: `Cold edges outside, warm lamplight within. Winter is when the lane tucks itself in and keeps the kettle going.`,
        },
      },
    },
  ),
];
