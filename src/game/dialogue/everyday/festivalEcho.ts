/**
 * Dialogue content module: FESTIVAL_ECHO_TOPICS (Living Depth WP-β, 2026-12-06).
 *
 * One authored echo per resident (10 topics, RESIDENT_ORDER order): after a
 * seasonal festival on Fountain Square, the speaker reflects on the gathering
 * the next time the player talks with them. The world-side gathering lives in
 * `selectActivityForResident` (plaza anchors on festival afternoon/golden);
 * the day seam (`applyFestivalAttendanceSeam`) writes each speaker's OWN
 * firsthand attendance memory tagged `festival_gathering` when the festival
 * day folds into the next morning. Each topic gates strictly on that
 * speaker-owned memory row in the proven reflections pattern:
 *
 *   - `requiresNpcMemory` with `unmentionedOnly: true` — no omniscience: a
 *     resident only talks about a festival they actually attended;
 *   - `maxDaysOld: 6` keeps the afterlife inside the memory's durable
 *     window (the row is durable, 18-day TTL), so the echo reads as fresh
 *     news, never as stale replay;
 *   - base priority 8, inside the event_reaction band but AT OR BELOW the
 *     storyline epilogue acknowledgments (lanterns 9, zine 8 — which register
 *     earlier and therefore win stable-sort ties). Festival chatter is casual
 *     color: it must never mask a milestone beat, an epilogue, or teaching
 *     (priority 20) during the days right after a gathering — an adversarial
 *     review finding from the first battery run (the echoes at 14 outranked
 *     the lanterns epilogue for six days after each festival);
 *   - `notSeenToday: true` and the engine's `unmentionedOnly` retirement
 *     fallback keep the acknowledgment exactly-once per memory row;
 *   - zero hyphens or dashes in any player-facing string
 *     (`skills/cozy-character-dialogue/SKILL.md`); every line passes the
 *     swap test with the speaker's own craft anchors. The copy never names
 *     which season's festival it was (the memory does not either), so the
 *     echo stays honest for any of the four.
 *
 * Ordering contract: registered at the END of the DIALOGUE_TOPICS aggregate
 * (see ../index.ts) per the append-only tail rule, RESIDENT_ORDER order.
 * Golden snapshot regenerated 183 → 193 with written justification in
 * scripts/dialogue-topics-golden-justification.md — never reordered.
 */
import { DialogueTopic } from '../../types';
import { RESIDENT_ORDER } from '../../residents';
import { makeSimpleTopic } from '../../dialogueEngine';

/** Resident voice lines: one firsthand festival reflection per speaker. */
const FESTIVAL_ECHO_LINES: Record<string, { moodLabel: string; text: string; end: string }> = {
  arthur: {
    moodLabel: 'Measured',
    text: 'The square was full for the festival. I stayed by the fountain a while; a crowd has a rhythm to it, and the fountain keeps the beat. You were there too, unless my ears were only counting lanterns.',
    end: 'Next season the same crowd, a different song. That is how a town keeps time.',
  },
  barnaby: {
    moodLabel: 'Gruffly pleased',
    text: 'Festival day. Half the lane stopped by the shop window to point at the trestles, and the tea corner ran out of stools twice. A crowd that cares what a joint looks like is a crowd worth planing for.',
    end: 'The kettle held out. Barely. I call that a good festival.',
  },
  clara: {
    moodLabel: 'Brisk',
    text: 'The festival filled the square from the bakery steps to the fountain. I brought the tray out and it came back empty three times. Days like that remind me why the oven wakes before I do.',
    end: 'Save your crust opinions for the next one. I already know what you will say.',
  },
  jun: {
    moodLabel: 'Bright',
    text: 'Festival day meant the whole lane in one square. I did two delivery loops before noon and still saw everything: Pip chalked the fountain rim, Rowan brought honey, the crates filled up. Best route of the season.',
    end: 'I mapped the crowd flow in my head. Next festival, I shortcut straight to the tarts.',
  },
  mina: {
    moodLabel: 'Gentle',
    text: 'The square was so full of neighbors for the festival, and the planters were showing off for all of them. I stayed near the east bench and just watched everyone talk over the blooms. It was the kind of afternoon gardens are for.',
    end: 'The pots behaved beautifully in front of company. They knew it mattered.',
  },
  nora: {
    moodLabel: 'Wry',
    text: 'The festival drew the whole lane to the fountain, so of course I brought the almanac and corrected nobody. A crowd is just a chapter everyone writes at once. It was a good one this year.',
    end: 'I noted it down in the margin. The almanac likes the loud days best.',
  },
  pip: {
    moodLabel: 'Delighted',
    text: 'Festival! Everybody came to the square, even Arthur, and he did the eyebrow thing at my chalk stars but I saw him almost smile. I skipped three pebbles past the crates. Three!',
    end: 'Next festival I am bringing extra chalk. The fountain rim needs a whole constellation.',
  },
  rowan: {
    moodLabel: 'Grounded',
    text: 'I carried honey down for the festival and the square took it all before the lanterns lit. Orchard folk are quiet folk, but it does a tree good to see the whole lane in one place, sharing what the season grew.',
    end: 'The skeps were humming when I got back. They knew the day went well.',
  },
  sora: {
    moodLabel: 'Unhurried',
    text: 'The festival crowd settles differently than any other crowd. Voices low, steps slow, the fountain underneath everything. I stayed till the lanterns and let the evening hold its note.',
    end: 'A square full of neighbors is its own kind of music. It needs no violin.',
  },
  toby: {
    moodLabel: 'Quiet',
    text: 'I sketched the festival from the west bench. Everyone talking at once, and the fountain throwing light across all of them. I filled a page before the lanterns came on. Some drawings you keep.',
    end: 'The page is pinned above my desk now. It still sounds like the crowd if you look long enough.',
  },
};

function buildFestivalEchoTopics(): DialogueTopic[] {
  const topics: DialogueTopic[] = [];
  for (const residentId of RESIDENT_ORDER) {
    const line = FESTIVAL_ECHO_LINES[residentId];
    if (!line) continue; // Registry-complete: every resident has a line (pinned by test).
    topics.push(
      makeSimpleTopic(
        `everyday_festival_${residentId}`,
        residentId,
        'event_reaction',
        8,
        {
          requiresNpcMemory: {
            tags: ['festival_gathering'],
            maxDaysOld: 6,
            unmentionedOnly: true,
          },
          notSeenToday: true,
        },
        {
          moodLabel: line.moodLabel,
          buildText: () => line.text,
          choices: [
            {
              id: `ev_festival_${residentId}_warm`,
              label: 'It sounds like the whole lane was there.',
              tone: 'warm',
              nextNodeId: `ev_festival_${residentId}_end`,
              trustDelta: 1,
              setEmotion: 'happy',
            },
            {
              id: `ev_festival_${residentId}_curious`,
              label: 'What will the next one bring?',
              tone: 'curious',
              nextNodeId: `ev_festival_${residentId}_end`,
              trustDelta: 0,
              setEmotion: 'curious',
            },
          ],
          endings: {
            [`ev_festival_${residentId}_end`]: {
              moodLabel: line.moodLabel,
              text: line.end,
            },
          },
        },
      ),
    );
  }
  return topics;
}

export const FESTIVAL_ECHO_TOPICS: readonly DialogueTopic[] = buildFestivalEchoTopics();
