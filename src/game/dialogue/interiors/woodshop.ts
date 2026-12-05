/**
 * Dialogue content module: WOODSHOP_TOPICS.
 *
 * WP-C (2026-12-05) — Pinecone Woodshop visitable interior (Barnaby), written
 * new (not extracted) directly in the Dialogue Modularization module layout,
 * mirroring the Copperwheel Cottage pair: an opening invite topic that flips
 * the `woodshopVisited` side flag, and a daily check-in that reads the
 * shop's own WoodshopState counters (knowledge boundary: Barnaby references
 * only his own shop's state, never anything that happens in other rooms).
 * Selection/evaluation logic lives in ../dialogueEngine — this file is
 * content-only. Ordering contract: see ./index.ts (src/game/dialogue/).
 *
 * Player-facing strings carry ZERO hyphens or dashes (dialogueRegistry rule).
 */
import { DialogueTopic } from '../../types';
import { makeBranchingTopic } from '../../dialogueEngine';

export const WOODSHOP_TOPICS: readonly DialogueTopic[] = [
  makeBranchingTopic(
    'side_barnaby_woodshop_open',
    'barnaby',
    'personal_story',
    16,
    { requiresMet: true, sideFlagsFalse: ['woodshopVisited'] },
    (_id, world) => {
      const winter = world.season === 'winter';
      return {
        nodes: {
          root: {
            moodLabel: 'Gruff',
            text: winter
              ? `Cold mornings are honest turning weather, long as the kettle holds out. Folks only ever see the yard, with its lumber and its shingle sign. The inside of the shop is where the real work waits. Come in off the lane sometime and mind the shavings; they get everywhere.`
              : `You have seen the yard a hundred times, the lumber and the sawhorse and all. But the shop itself is where a board becomes a thing. Door is on the west side, and the kettle is usually on. Come in sometime and mind the shavings.`,
            choices: [
              {
                id: 'barnaby_woodshop_open_yes',
                label: 'I would like to see where the cedar becomes furniture.',
                tone: 'warm',
                nextNodeId: 'barnaby_woodshop_open_end',
                trustDelta: 1,
                reliabilityDelta: 5,
                setEmotion: 'happy',
                setSideFlags: { woodshopVisited: true },
                recordNpcMemories: [
                  {
                    target: 'barnaby',
                    id: 'ev_woodshop_opened',
                    tag: 'woodshop_opened',
                    category: 'social_impression',
                    valence: 'warm',
                    importance: 3,
                    retention: 'durable',
                    subjectPlayer: true,
                    subjectResidents: ['barnaby'],
                  },
                ],
              },
              {
                id: 'barnaby_woodshop_open_bench',
                label: 'What is on the bench these days?',
                tone: 'curious',
                nextNodeId: 'barnaby_woodshop_open_bench_end',
                trustDelta: 1,
                setEmotion: 'happy',
                setSideFlags: { woodshopVisited: true },
                recordNpcMemories: [
                  {
                    target: 'barnaby',
                    id: 'ev_woodshop_opened',
                    tag: 'woodshop_opened',
                    category: 'social_impression',
                    valence: 'warm',
                    importance: 3,
                    retention: 'durable',
                    subjectPlayer: true,
                    subjectResidents: ['barnaby'],
                  },
                ],
              },
            ],
          },
          barnaby_woodshop_open_end: {
            moodLabel: 'Quietly pleased',
            text: `Then come through the west door when the lamp is lit. First rule of the shop: measure twice, and never lean on a freshly glued joint. The kettle handles itself.`,
          },
          barnaby_woodshop_open_bench_end: {
            moodLabel: 'Bright',
            text: `The gazebo bench, mostly. Slats are shaped, knees are cut, and the clamps have been patient with me all week. Come see the plans wall; my whole career is chalked up there, one drawing at a time.`,
          },
        },
      };
    },
  ),

  makeBranchingTopic(
    'daily_barnaby_woodshop_checkin',
    'barnaby',
    'daily_slice',
    15,
    { requiresMet: true, sideFlagsTrue: ['woodshopVisited'], notSeenToday: true },
    (_id, world) => {
      const ws = world.woodshopState;
      const workedToday = ws ? ws.workbenchDay === world.day : false;
      const teaToday = ws ? ws.teaCornerDay === world.day : false;
      const plansToday = ws ? ws.plansWallDay === world.day : false;
      const rootText = teaToday
        ? `The kettle knows a kind hand, thank you. Bench keeps one board a day, patient as paint drying.`
        : workedToday
        ? `Your edges came out truer than you let on. The planes remember a steady hand longer than the man holding them does.`
        : plansToday
        ? `Did the plans wall treat you well? The chalk rubs out and redraws itself every few days, steady as anything.`
        : `Today the bench wants an offcut planed and the tin wants company. It comes around every morning, same as the bell.`;
      return {
        nodes: {
          root: {
            moodLabel: teaToday || workedToday ? 'Warm' : 'Gruff',
            text: rootText,
            choices: [
              {
                id: 'barnaby_woodshop_checkin_thanks',
                label: 'Your shop has become part of my walks.',
                tone: 'warm',
                nextNodeId: 'barnaby_woodshop_checkin_end',
                trustDelta: 1,
                setEmotion: 'happy',
                recordNpcMemories: [
                  {
                    target: 'barnaby',
                    id: 'ev_woodshop_ritual_tended',
                    tag: 'woodshop_ritual_tended',
                    category: 'interaction',
                    valence: 'warm',
                    importance: 2,
                    retention: 'ephemeral',
                    subjectPlayer: true,
                    subjectResidents: ['barnaby'],
                  },
                ],
              },
            ],
          },
          barnaby_woodshop_checkin_end: {
            moodLabel: 'Thoughtful',
            text: `A workshop is only half tools, you know. The other half is knowing somebody will knock just to smell the cedar.`,
          },
        },
      };
    },
  ),
];
