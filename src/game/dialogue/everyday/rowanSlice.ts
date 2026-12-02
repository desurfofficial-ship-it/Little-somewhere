/**
 * Dialogue content module: ROWAN_SLICE_TOPICS (STEP 3 Depth Before Size, C-02).
 *
 * Rowan is the one resident with no day-1 conversation pool: before this
 * module he owned exactly three topics, all conditional (the orchard arc
 * pair gated on `side_orchard_gathering`, the beeline check-in gated on
 * `explored_bee_line`), so on a fresh save every Rowan conversation was the
 * generic engine fallback. These three topics are **unconditional**
 * `daily_slice` pool entries sourced from his own authored schedule
 * (`residents.ts` — blossom counting down the south rows, tending the skep
 * and its water dish, journaling the day's count at the Orchard Bench
 * Overlook) so Rowan is conversable from the first meeting without touching
 * any arc gating.
 *
 * Season-truth rule (STEP 3 C-02 hard rule: seasonal *color*, never seasonal
 * *exclusivity*): the topics themselves carry no `seasons` gate — Rowan must
 * stay conversable in all four seasons (the named anti-pattern is a resident
 * whose only renewable topics are season/flag-gated). Instead each
 * `buildText` reads `world.season` and keeps the journal honest about what
 * is actually being counted/tended/listened to *right now*: blossom clusters
 * in spring, setting fruit in summer, the harvest tally in autumn, bud
 * scales and pruning marks in winter. Nothing is locked away; the clock only
 * changes what he is looking at.
 *
 * Selection/repetition posture: identical to the rest of the
 * `daily_slice` pool (priority 2, empty condition object) — the engine's
 * same-day −28 penalty, seen-count decay and last-topic −120 skip govern
 * rotation; no per-topic gating is added. Appended at the registry tail per
 * the append-only ordering contract (see ./index.ts).
 */
import { DialogueTopic, WorldState } from '../../types';
import { makeSimpleTopic, resolveRelationshipGreeting } from '../../dialogueEngine';

/** Season-flavored journal copy for the blossom-tally topic. */
function blossomTallyText(world: WorldState): string {
  switch (world.season) {
    case 'summer':
      return 'Counted the green clusters setting into little crabapples this morning, same rows as the spring tally, but every cluster has its own spot in the journal now.';
    case 'autumn':
      return 'Harvest tally day! Baskets in, jars lined up, and every crabapple gets crossed off the same page it was promised on as a blossom.';
    case 'winter':
      return 'Counting bud scales along the pruning rows today. Each tight little node is next spring’s tally, waiting its turn; a keeper learns to read the orchard’s rough drafts.';
    default:
      return 'Fresh blossom clusters all down the south rows this morning. The journal’s open on the bench, and I mark each cluster so none of them goes unnoticed.';
  }
}

/** Season-flavored copy for the skep topic. */
function skepHumText(world: WorldState): string {
  switch (world.season) {
    case 'summer':
      return 'Topped up the skep’s water dish twice today so the foragers cool off between clover runs. Put your ear near the straw and you can hear the whole colony working.';
    case 'autumn':
      return 'The skep’s hum sits lower this time of year. The bees are sealing little drafts and banking the last warm days, and I just keep the water fresh and stay out of the doorway.';
    case 'winter':
      return 'The skep rests quiet now. I’ve snugged the straw against the north wind and I listen more than I look. A good colony hums itself warm till blossom season calls.';
    default:
      return 'Spring is the skep’s busiest season, and the evening hum drifts clear across the rows. I top the water dish each afternoon so the foragers never have to fly far for a drink.';
  }
}

/** Season-flavored copy for the bench-journal topic. */
function benchJournalText(world: WorldState): string {
  switch (world.season) {
    case 'summer':
      return 'Sat at the orchard bench through the long golden light, journaling the day’s count. Summer evenings stretch so far the entries practically write themselves.';
    case 'autumn':
      return 'Journaled today’s tally from the orchard bench, amber light and one leaf pressed between the pages as a bookmark. The ledger smells faintly of woodsmoke now.';
    case 'winter':
      return 'Short days mean the bench lanterns come out early, so my journaling happens in lantern warm shade with cold fingers and a hot flask balanced on the slats.';
    default:
      return 'Journaling from the orchard bench while the light goes warm, petals drifting onto the open page, and I let the good ones stay as free bookmarks.';
  }
}

export const ROWAN_SLICE_TOPICS: readonly DialogueTopic[] = [
  // ================= ROWAN DAY-1 SLICE POOL (STEP 3 C-02) =================
  makeSimpleTopic('daily_rowan_blossom_tally', 'rowan', 'daily_slice', 2, {}, {
    moodLabel: 'Content',
    buildText: (id, w, p) => `${resolveRelationshipGreeting(id, w, p)} ${blossomTallyText(w)}`,
    choices: [
      {
        id: 'rowan_tally_ask',
        label: 'What does the journal say the orchard is up to today?',
        tone: 'curious',
        nextNodeId: 'rowan_tally_end',
        trustDelta: 1,
        setEmotion: 'happy',
      },
    ],
    endings: {
      rowan_tally_end: {
        moodLabel: 'Warm',
        text: 'It says the orchard is exactly on time. It always is. I just like writing it down so the trees know somebody noticed.',
      },
    },
  }),

  makeSimpleTopic('daily_rowan_skep_hum', 'rowan', 'daily_slice', 2, {}, {
    moodLabel: 'Gentle',
    buildText: (_id, w) => skepHumText(w),
    choices: [
      {
        id: 'rowan_skep_ask',
        label: 'How is the skep colony getting along?',
        tone: 'curious',
        nextNodeId: 'rowan_skep_end',
        trustDelta: 1,
        setEmotion: 'relaxed',
      },
    ],
    endings: {
      rowan_skep_end: {
        moodLabel: 'Peaceful',
        text: 'Steady as a kettle on a low flame. Give them quiet and fresh water and they repay the whole lane in fruit, and that’s a better trade than most.',
      },
    },
  }),

  makeSimpleTopic('daily_rowan_bench_journal', 'rowan', 'daily_slice', 2, {}, {
    moodLabel: 'Reflective',
    buildText: (_id, w) => benchJournalText(w),
    choices: [
      {
        id: 'rowan_bench_ask',
        label: 'The orchard bench must have seen half the lane’s evenings.',
        tone: 'warm',
        nextNodeId: 'rowan_bench_end',
        trustDelta: 1,
        setEmotion: 'happy',
      },
    ],
    endings: {
      rowan_bench_end: {
        moodLabel: 'Fond',
        text: 'It has, and it keeps them better than I do. Any neighbor is welcome to the other end of that bench, because a tally shared is twice as pleasant.',
      },
    },
  }),
];
