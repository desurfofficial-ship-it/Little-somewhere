/**
 * Dialogue content module: PURSUIT_ECHO_TOPICS (Stage 4 WP-A — Year 2+
 * resident pursuit chapters, WorldState v15).
 *
 * One authored echo per pursuit stage turn (10 residents × 2 turns = 20
 * topics). When a pursuit stage turns at the day seam, the reducer writes a
 * PERMANENT speaker-side memory row tagged `pursuit_<id>_stage_<n>`
 * (importance 5 — the cap-pressure honest guarantee, review finding 2).
 * Each topic gates on exactly that tag in the proven
 * `everyday/reflections` pattern:
 *
 *   - gated strictly on the speaker's OWN memory row
 *     (`requiresNpcMemory` array form + `unmentionedOnly`), never on world
 *     state the speaker could not have witnessed (no omniscience). The row
 *     is permanent, so there is NO maxDaysOld window: a returning player
 *     hears about Issue #2 months later, honestly phrased season-neutral
 *     (the turn's season may differ from the surfacing season — pursuit
 *     copy never names a season, only the pursuit's own artifacts);
 *   - base priority 14, mirroring the shared-visit echo arithmetic (base
 *     14 + SF-4 R1 context boost ≤ 5 = 19, decisively above
 *     `event_gift_thanks`' 18, deeply below the event_reaction band
 *     ceiling);
 *   - `notSeenToday: true` keeps it out of repeat visits the same day;
 *   - the engine's general `requiresNpcMemory.unmentionedOnly` surfacing
 *     fallback retires exactly the memory the dialogue told, and every
 *     choice additionally carries `markMemoryTagsMentioned` as the
 *     belt-and-suspenders path — the acknowledgement never repeats;
 *   - zero hyphens or dashes in any player-facing string
 *     (`skills/cozy-character-dialogue/SKILL.md`); every line passes the
 *     swap test with the speaker's own craft anchors and speaks ONLY of
 *     their own pursuit (firsthand by construction).
 *
 * Ordering contract: registered at the END of the DIALOGUE_TOPICS aggregate
 * (see ../index.ts) per the append-only tail rule, RESIDENT_ORDER × stage
 * order. The golden snapshot is regenerated 160 → 180 with written
 * justification in scripts/dialogue-topics-golden-justification.md — never
 * reordered.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic } from '../../dialogueEngine';

export const PURSUIT_ECHO_TOPICS: readonly DialogueTopic[] = [
  // ── Arthur — community instrument restoration (season cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_arthur_stage_1',
    'arthur',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_arthur_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Focused',
      buildText: () =>
        'The bench clock finally sits on my workbench. The escapement came first; brass that old deserves a patient hand, and the ticking tells me when a tooth sits true. Come closer, you can hear it breathe.',
      choices: [
        {
          id: 'ev_pursuit_arthur_s1_warm',
          label: 'I would love to hear it tick again.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_arthur_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_arthur_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_arthur_s1_end: {
          moodLabel: 'Measured',
          text: 'A clock forgives nothing and rushes no one. That is why I like it.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_arthur_stage_2',
    'arthur',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_arthur_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Quietly proud',
      buildText: () =>
        'The bench clock keeps time on the plaza now. I check it twice a day anyway, out of habit more than doubt. When the whole lane steadies its errands by one small tick, a repair stops being mine and becomes everyone\u2019s.',
      choices: [
        {
          id: 'ev_pursuit_arthur_s2_warm',
          label: 'The plaza sounds like itself again.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_arthur_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_arthur_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_arthur_s2_end: {
          moodLabel: 'Warm',
          text: 'Oil the gears, wind it gently, and it will outlast us both.',
        },
      },
    },
  ),

  // ── Barnaby — plaza upkeep anniversary (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_barnaby_stage_1',
    'barnaby',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_barnaby_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Steady',
      buildText: () =>
        'I keep a repair roster now, chalked on the shed door. Wobbliest bench first, then the fence picket by the well. One mortise a day keeps the plaza honest, and the list shrinking is the only thanks I need.',
      choices: [
        {
          id: 'ev_pursuit_barnaby_s1_warm',
          label: 'The benches never felt sturdier.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_barnaby_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_barnaby_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_barnaby_s1_end: {
          moodLabel: 'Practical',
          text: 'Cedar tightens in the morning dew. Best hour to work it, every time.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_barnaby_stage_2',
    'barnaby',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_barnaby_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Gruff and pleased',
      buildText: () =>
        'A full year of upkeep, chalked and crossed off fair and square. I still walk the boards with the wrench, same as always. Neat is not a finish line; it is a habit you keep sweeping back into line.',
      choices: [
        {
          id: 'ev_pursuit_barnaby_s2_warm',
          label: 'Here is to another neat year.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_barnaby_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_barnaby_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_barnaby_s2_end: {
          moodLabel: 'Warm',
          text: 'Wrench stays by the shed door. That is the whole ceremony.',
        },
      },
    },
  ),

  // ── Clara — seasonal oven tradition (season cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_clara_stage_1',
    'clara',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_clara_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Brisk and curious',
      buildText: () =>
        'I set one corner of the oven aside for a small experiment, one seasonal bake at a time, and I keep the notes honest. Today the crust crackled just right. Some bakes will fail, and those teach the most.',
      choices: [
        {
          id: 'ev_pursuit_clara_s1_warm',
          label: 'Save me a corner slice of the next test.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_clara_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_clara_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_clara_s1_end: {
          moodLabel: 'Warm',
          text: 'You will get the first honest slice, crumbs and all.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_clara_stage_2',
    'clara',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_clara_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Content',
      buildText: () =>
        'The seasonal bake stayed on the counter after the tests, because the lane kept asking for it. Now it is simply what the bakery does, and the notes journal sits by the flour bin like an old friend.',
      choices: [
        {
          id: 'ev_pursuit_clara_s2_warm',
          label: 'It belongs on the counter now.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_clara_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_clara_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_clara_s2_end: {
          moodLabel: 'Warm',
          text: 'A tradition is just a bake people came back for. Crumbs prove it.',
        },
      },
    },
  ),

  // ── Jun — route ledger, year two (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_jun_stage_1',
    'jun',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_jun_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Earnest',
      buildText: () =>
        'I reworked the delivery loop so every parcel lands the same evening, and the ledger shows it, line after line, no more spilled ink from rushing. The satchel sits lighter when the route makes sense.',
      choices: [
        {
          id: 'ev_pursuit_jun_s1_warm',
          label: 'A steady route suits you.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_jun_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_jun_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_jun_s1_end: {
          moodLabel: 'Bright',
          text: 'Next loop, same order: bakery, nook, cottage lane, then the lighthouse stamps.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_jun_stage_2',
    'jun',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_jun_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Settled and proud',
      buildText: () =>
        'I ruled a line under a full year of deliveries and squared the totals before dusk. First ledger I have ever closed properly. The satchel keeps it, but some evenings I take it out just to look at the neat columns.',
      choices: [
        {
          id: 'ev_pursuit_jun_s2_warm',
          label: 'That is a year of kept promises.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_jun_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_jun_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_jun_s2_end: {
          moodLabel: 'Warm',
          text: 'Every column is somebody\u2019s parcel, delivered. Hard to beat that arithmetic.',
        },
      },
    },
  ),

  // ── Mina — heirloom cross pollination (season cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_mina_stage_1',
    'mina',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_mina_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Hopeful',
      buildText: () =>
        'I set two greenhouse beds side by side so the heirloom variety can cross pollinate for seed. The soil is damp, the terracotta is warm, and now everything is patience. Seeds listen better than anyone I know.',
      choices: [
        {
          id: 'ev_pursuit_mina_s1_warm',
          label: 'I will come peek at the beds sometime.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_mina_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_mina_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_mina_s1_end: {
          moodLabel: 'Gentle',
          text: 'Peek quietly. Seedlings startle the way shy cats do.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_mina_stage_2',
    'mina',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_mina_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Joyful and calm',
      buildText: () =>
        'The heirloom variety took root where I planned it, and the seed jars finally carry its name in my own handwriting. Labels matter. A jar that says what it is can teach the next season all by itself.',
      choices: [
        {
          id: 'ev_pursuit_mina_s2_warm',
          label: 'I would love a jar for my windowsill.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_mina_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_mina_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_mina_s2_end: {
          moodLabel: 'Warm',
          text: 'Take two pinches and water sparingly. Heirlooms like to be trusted, not hurried.',
        },
      },
    },
  ),

  // ── Nora — almanac margin chronicle (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_nora_stage_1',
    'nora',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_nora_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Wry and calm',
      buildText: () =>
        'The almanac margins are filling with this year\u2019s pressed leaves and small notes. One fair day, one margin. The spine complains a little, the way honest books do when you actually use them.',
      choices: [
        {
          id: 'ev_pursuit_nora_s1_warm',
          label: 'May I see the pressed leaves sometime?',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_nora_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_nora_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_nora_s1_end: {
          moodLabel: 'Dry and warm',
          text: 'Of course. Mind the silk ribbon; it has opinions about being tugged.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_nora_stage_2',
    'nora',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_nora_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Quietly satisfied',
      buildText: () =>
        'The annotated almanac is back on the shelf, spine out, margins full for the year. A chronicle you can shelve is the best kind: it keeps its opinions to itself until someone asks.',
      choices: [
        {
          id: 'ev_pursuit_nora_s2_warm',
          label: 'The shelf is luckier for it.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_nora_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_nora_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_nora_s2_end: {
          moodLabel: 'Warm',
          text: 'Next year\u2019s margins are already patient. Paper is good like that.',
        },
      },
    },
  ),

  // ── Pip — Willow Lane zine, issue two (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_pip_stage_1',
    'pip',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_pip_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Buzzing',
      buildText: () =>
        'Issue two is officially happening! I have a pencil stub, a plan, and a whole lane of stories to collect. Barnaby already told me a bench story, and I have not even gotten to the fountain rumors yet.',
      choices: [
        {
          id: 'ev_pursuit_pip_s1_warm',
          label: 'Put me down for a copy right now.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_pip_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_pip_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_pip_s1_end: {
          moodLabel: 'Delighted',
          text: 'You are on the list! I am writing the list on my arm so I do not lose it.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_pip_stage_2',
    'pip',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_pip_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Beaming',
      buildText: () =>
        'Issue two is OUT! Stacked on the bakery counter with doodles in every margin. Clara said it can stay next to the counter jar, which is basically the most famous shelf in the whole lane.',
      choices: [
        {
          id: 'ev_pursuit_pip_s2_warm',
          label: 'I am taking one home for the shelf.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_pip_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_pip_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_pip_s2_end: {
          moodLabel: 'Grinning',
          text: 'Take the one with the crooked staple. Those are the collector copies.',
        },
      },
    },
  ),

  // ── Rowan — orchard grafting boughs (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_rowan_stage_1',
    'rowan',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_rowan_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Grounded',
      buildText: () =>
        'The north boughs carry grafts now, wrapped in cloth against the wind. You bind the wood the way you would a splint, firm but kind, and then you let the tree do the deciding. It usually decides yes.',
      choices: [
        {
          id: 'ev_pursuit_rowan_s1_warm',
          label: 'I hope the wind stays gentle on them.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_rowan_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_rowan_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_rowan_s1_end: {
          moodLabel: 'Warm',
          text: 'Cloth and patience beat any storm we get here. The bees approve too.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_rowan_stage_2',
    'rowan',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_rowan_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Content',
      buildText: () =>
        'The grafts took. I unwrapped the cloth this week and found green buds settling in like they had always belonged to that row. An orchard row is a long conversation between seasons, and the north side just said something new.',
      choices: [
        {
          id: 'ev_pursuit_rowan_s2_warm',
          label: 'New boughs, same old orchard heart.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_rowan_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_rowan_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_rowan_s2_end: {
          moodLabel: 'Warm',
          text: 'Come blossom time, we will see what the new boughs have to say.',
        },
      },
    },
  ),

  // ── Sora — a small songbook of lane melodies (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_sora_stage_1',
    'sora',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_sora_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Unhurried',
      buildText: () =>
        'I have begun a small songbook, one evening melody at a time, written while the kettle cools. The lantern shadows fall across the page and I let them. Every tune on it first belonged to the lane.',
      choices: [
        {
          id: 'ev_pursuit_sora_s1_warm',
          label: 'Play one from the new pages soon.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_sora_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_sora_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_sora_s1_end: {
          moodLabel: 'Warm',
          text: 'At dusk, then. Ink should hear itself played at least once.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_sora_stage_2',
    'sora',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_sora_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Contented',
      buildText: () =>
        'The songbook is bound and shelved beside the violin case, ribbon in the spine. Some evenings I take it down, play three lines, and put it back. A song keeps best when it is allowed to rest.',
      choices: [
        {
          id: 'ev_pursuit_sora_s2_warm',
          label: 'The shelf suits it.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_sora_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_sora_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_sora_s2_end: {
          moodLabel: 'Warm',
          text: 'Resting melodies wait better than resting kettles. Slower to cool, too.',
        },
      },
    },
  ),

  // ── Toby — four season sketchbook (year cadence) ──
  makeSimpleTopic(
    'everyday_pursuit_toby_stage_1',
    'toby',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_toby_stage_1'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Quiet',
      buildText: () =>
        'A new sketchbook, just for small things: root curls, dragonfly wings, the ripples a pebble leaves twice. One page each day the light allows. Smudges stay where they fall; that is how the page knows it was real.',
      choices: [
        {
          id: 'ev_pursuit_toby_s1_warm',
          label: 'Save the dragonfly page for me.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_toby_s1_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_toby_stage_1'],
        },
      ],
      endings: {
        ev_pursuit_toby_s1_end: {
          moodLabel: 'Soft',
          text: 'It is already half drawn. The wings came out crooked and better that way.',
        },
      },
    },
  ),
  makeSimpleTopic(
    'everyday_pursuit_toby_stage_2',
    'toby',
    'event_reaction',
    14,
    {
      requiresNpcMemory: {
        tags: ['pursuit_toby_stage_2'],
        unmentionedOnly: true,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Quiet and settled',
      buildText: () =>
        'The sketchbook is full now and lives on the shelf, smudges and all. I start nothing new with it; it is done being made and busy being kept. Some pages still smell faintly of the pond.',
      choices: [
        {
          id: 'ev_pursuit_toby_s2_warm',
          label: 'A full book of small things.',
          tone: 'warm',
          nextNodeId: 'ev_pursuit_toby_s2_end',
          trustDelta: 1,
          setEmotion: 'happy',
          markMemoryTagsMentioned: ['pursuit_toby_stage_2'],
        },
      ],
      endings: {
        ev_pursuit_toby_s2_end: {
          moodLabel: 'Warm',
          text: 'Big things shout. Small things wait on a shelf for whoever looks closely.',
        },
      },
    },
  ),
];
