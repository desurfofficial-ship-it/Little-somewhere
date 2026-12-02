import { DialogueTopic } from '../../types';
import { makeBranchingTopic } from '../../dialogueEngine';

/**
 * Sora's invitation quartet (LR-7).
 *
 * Mirrors Barnaby's four-topic exterior pattern with Sora's unhurried,
 * musical voice (violin pegs, arpeggios, chamomile pear tea, lantern
 * shadows; never hustle focused) and the approved gates:
 *   - Gate: `flagsTrue: ['brewedChamomileTea']` — a StoryFlag on
 *     `world.flags` (the chamomile pear recipe the player brews for her
 *     storyline). flagsTrue, never sideFlagsTrue (see
 *     flagContainerSafety.test.ts for the bug class this avoids).
 *   - `offerPhases: ['afternoon','golden']` on the def carries the window;
 *     the offer topic surfaces only while `canOfferInvitation` passes, so
 *     it is structurally silent in morning and dusk.
 *
 * Exterior activity, like Barnaby's: no `requireIndoors` on the completion
 * topic. The player approaches Sora wherever she actually is;
 * `completeSharedActivity` does the live-position proximity check.
 */
export const SORA_INVITATION_TOPICS: readonly DialogueTopic[] = [
  // 1. Near Sora with an accepted live tea cart invitation — present completion
  makeBranchingTopic(
    'inv_sora_teacart_completion',
    'sora',
    'invitation',
    40,
    {
      requiresActiveInvitation: {
        hostId: 'sora',
        activityId: 'share_teacart_pause',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'You came. The kettle just sighed, and the cart is poured for two. Sit with me while the chamomile steeps; the rest of the afternoon can wait its turn.',
            choices: [
              {
                id: 'lr_sora_complete_teacart',
                label: 'Share the tea cart pause with Sora',
                tone: 'warm',
                nextNodeId: 'teacart_done',
                completeSharedActivityId: 'share_teacart_pause',
              },
              {
                id: 'lr_sora_look_first',
                label: 'Give me a moment, let me watch the light a little first.',
                tone: 'gentle',
                nextNodeId: 'wait_end',
              },
            ],
          },
          teacart_done: {
            moodLabel: 'Warm',
            text: 'Mm, hear that? The pegs settled on their own, like they knew company was coming. Tea always tastes softer when it is poured for two. Come back whenever the violin feels like an audience.',
          },
          wait_end: {
            moodLabel: 'Unhurried',
            text: 'Of course. The kettle keeps itself warm, and the steam moves like a slow line of music.',
          },
        },
      };
    },
  ),

  // 2. Offered invitation still awaiting response (if player closed before choosing)
  makeBranchingTopic(
    'inv_sora_pending_offer',
    'sora',
    'invitation',
    10,
    {
      requiresActiveInvitation: {
        hostId: 'sora',
        activityId: 'share_teacart_pause',
        status: 'offered',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Hopeful',
            text: 'Still thinking about that cup? The pot of chamomile pear is fresh and the cart sits in the warmest pocket of shade.',
            choices: [
              {
                id: 'lr_sora_pending_accept',
                label: 'I’m here. Let’s share the pause.',
                tone: 'warm',
                nextNodeId: 'accepted_end',
                acceptInvitation: true,
              },
              {
                id: 'lr_sora_pending_decline',
                label: 'Another time, Sora; the day is pulling me along.',
                tone: 'gentle',
                nextNodeId: 'declined_end',
                declineInvitation: true,
              },
            ],
          },
          accepted_end: {
            moodLabel: 'Warm',
            text: 'Lovely. Stay close by the cart, and I will pour while the cups are still warm.',
          },
          declined_end: {
            moodLabel: 'Gentle',
            text: 'That is alright. Tea keeps its patience, and so do I.',
          },
        },
      };
    },
  ),

  // 3. Fresh offer from Sora when eligible (gate: brewedChamomileTea StoryFlag)
  makeBranchingTopic(
    'inv_sora_offer_teacart',
    'sora',
    'invitation',
    8,
    {
      requiresMet: true,
      flagsTrue: ['brewedChamomileTea'],
      requiresInvitationEligible: {
        hostId: 'sora',
        activityId: 'share_teacart_pause',
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'I saved the first pour of the chamomile pear for you, since you brewed it so gently once. There is room beside the cart for a slow cup and a little music, if you would like to pause with me?',
            choices: [
              {
                id: 'lr_sora_offer_yes',
                label: 'I would like that. Let’s share the pause.',
                tone: 'warm',
                nextNodeId: 'offer_accepted',
                offerInvitation: { hostId: 'sora', activityId: 'share_teacart_pause' },
                acceptInvitation: true,
              },
              {
                id: 'lr_sora_offer_no',
                label: 'Not today, Sora, but thank you for saving the first pour.',
                tone: 'gentle',
                nextNodeId: 'offer_declined',
                offerInvitation: { hostId: 'sora', activityId: 'share_teacart_pause' },
                declineInvitation: true,
              },
            ],
          },
          offer_accepted: {
            moodLabel: 'Warm',
            text: 'Lovely. Keep near the cart, and I will pour the second cup before the steam finds the lantern light.',
          },
          offer_declined: {
            moodLabel: 'Unhurried',
            text: 'Of course. The pot will steep again tomorrow, and the arpeggios never mind waiting.',
          },
        },
      };
    },
  ),

  // 4. Reminder while invite is accepted but player hasn't completed yet
  makeBranchingTopic(
    'inv_sora_accepted_reminder',
    'sora',
    'invitation',
    6,
    {
      requiresActiveInvitation: {
        hostId: 'sora',
        activityId: 'share_teacart_pause',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'The kettle is still murmuring and your cup is already set out. Whenever you are ready, the pause will keep.',
            choices: [
              {
                id: 'lr_sora_reminder_ok',
                label: 'I’m ready, let’s share the pause.',
                tone: 'warm',
                nextNodeId: 'reminder_end',
              },
            ],
          },
          reminder_end: {
            moodLabel: 'Unhurried',
            text: 'Take your time. Chamomile only grows kinder with a minute more.',
          },
        },
      };
    },
  ),
];
