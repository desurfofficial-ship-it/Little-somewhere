/**
 * Dialogue content module: SEASONAL_SLICE_TOPICS (STEP 3 — C-02).
 *
 * Adds Rowan's everyday `daily_slice` topics (every other resident had 2,
 * Rowan had 0) plus 4 gentle season-aware observations across spring, summer,
 * autumn, and winter so Willow Step Lane shifts voice across the 40-day year.
 *
 * Appended strictly at the tail of DIALOGUE_TOPICS in `./index.ts` per the
 * append-only ordering contract. Pure content — selection/evaluation logic
 * lives in `../dialogueEngine`.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic, resolveRelationshipGreeting } from '../../dialogueEngine';

export const SEASONAL_SLICE_TOPICS: readonly DialogueTopic[] = [
  // ================= ROWAN DAILY SLICE POOL =================
  makeSimpleTopic(
    'daily_rowan_blossom_ledger',
    'rowan',
    'daily_slice',
    2,
    {},
    {
      moodLabel: 'Steady',
      buildText: (id, w, p) =>
        `${resolveRelationshipGreeting(id, w, p)} I keep a pocket ledger of when the south row crabapples first crack bud. Every tree keeps its own slow promise.`,
      choices: [
        {
          id: 'rowan_ledger_curious',
          label: 'Do older trees wake earlier than the young ones?',
          tone: 'curious',
          nextNodeId: 'rowan_ledger_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        rowan_ledger_end: {
          moodLabel: 'Fond',
          text: `The oldest gnarled bough near the bee skep always goes first, as if it remembers every spring before ours.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'daily_rowan_crabapple_boughs',
    'rowan',
    'daily_slice',
    2,
    {},
    {
      moodLabel: 'Gentle',
      buildText: () =>
        `Prune lightly before noon, leave the bees an open flight path by the skep, and never rush an orchard branch. That’s half the job right there.`,
      choices: [
        {
          id: 'rowan_boughs_warm',
          label: 'The orchard always smells calm past the stone gate.',
          tone: 'warm',
          nextNodeId: 'rowan_boughs_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        rowan_boughs_end: {
          moodLabel: 'Peaceful',
          text: `Sit by the orchard bench anytime the lane feels busy. Good shade was planted to be shared.`,
        },
      },
    },
  ),

  // ================= FOUR-SEASON EVERYDAY VOICES =================
  makeSimpleTopic(
    'season_spring_buds',
    'any',
    'daily_slice',
    1,
    { seasons: ['spring'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Fresh',
      buildText: () =>
        `Fresh green tips are pushing between the plaza cobbles this spring. Even the cedar benches smell warm from the sun before noon.`,
      choices: [
        {
          id: 'season_spring_reply',
          label: 'Everything along the lane feels ready to wake up.',
          tone: 'warm',
          nextNodeId: 'season_spring_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_spring_end: {
          moodLabel: 'Bright',
          text: `First shoots, open shutters, and long mornings. Spring suits Willow Square.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_summer_shade',
    'any',
    'daily_slice',
    1,
    { seasons: ['summer'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Unrushed',
      buildText: () =>
        `Summer afternoons stretch clear across Mirror Pond, and the Hollow Oak throws cool shade right down to the cedar bridge planks.`,
      choices: [
        {
          id: 'season_summer_reply',
          label: 'Best season for lingering by the water awhile.',
          tone: 'gentle',
          nextNodeId: 'season_summer_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        season_summer_end: {
          moodLabel: 'Serene',
          text: `No hurry at all. Sunlight stays late enough for one more slow walk around the green.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_autumn_harvest',
    'any',
    'daily_slice',
    1,
    { seasons: ['autumn'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Mellow',
      buildText: () =>
        `Autumn settles over the roofs like cider smoke. Amber leaves keep drifting past the bakery steps toward the orchard gate.`,
      choices: [
        {
          id: 'season_autumn_reply',
          label: 'The whole square glows like honey before dusk.',
          tone: 'warm',
          nextNodeId: 'season_autumn_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
      ],
      endings: {
        season_autumn_end: {
          moodLabel: 'Warm',
          text: `And every lantern along the eaves looks twice as inviting when the air turns crisp.`,
        },
      },
    },
  ),

  makeSimpleTopic(
    'season_winter_hearths',
    'any',
    'daily_slice',
    1,
    { seasons: ['winter'], minTier: 'acquaintance', notSeenToday: true },
    {
      historyScope: 'global',
      moodLabel: 'Cozy',
      buildText: () =>
        `Winter frost trims every window box along the lane, yet you can trace every neighbor’s afternoon by the chimney smoke overhead.`,
      choices: [
        {
          id: 'season_winter_reply',
          label: 'Wool scarves and warm kettles carry the whole street.',
          tone: 'warm',
          nextNodeId: 'season_winter_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        season_winter_end: {
          moodLabel: 'Snug',
          text: `Step inside whenever your boots chill. Every hearth on Willow Step stays glad for company.`,
        },
      },
    },
  ),
];
