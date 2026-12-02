import { DialogueTopic } from '../../types';
import { makeBranchingTopic } from '../../dialogueEngine';

/**
 * Toby's invitation quartet (LR-8).
 *
 * Mirrors Sora's and Barnaby's four-topic exterior pattern with Toby's
 * quiet, sparing voice (charcoal smudges, oak roots, dragonfly wings, pond
 * ripples; never loud or gossipy) and the approved gates:
 *   - Gate: `flagsTrue: ['foundBrassClapper']` — a StoryFlag on
 *     `world.flags` (the brass glint found inside the old oak root is the
 *     shared discovery that precedes the invitation). flagsTrue, never
 *     sideFlagsTrue (see flagContainerSafety.test.ts for the bug class
 *     this avoids).
 *   - `offerPhases: ['golden']` on the def carries the window (identity-true
 *     single window, precedent: Clara's ['morning']); his golden schedule
 *     slot IS the Hollow Oak anchor, so the offer topic surfaces only while
 *     `canOfferInvitation` passes and is structurally silent the rest of the
 *     day.
 *
 * Exterior activity, like Barnaby's and Sora's: no `requireIndoors` on the
 * completion topic. The player approaches Toby wherever he actually is;
 * `completeSharedActivity` does the live-position proximity check.
 */
export const TOBY_INVITATION_TOPICS: readonly DialogueTopic[] = [
  // 1. Near Toby with an accepted live sketching invitation — present completion
  makeBranchingTopic(
    'inv_toby_sketching_completion',
    'toby',
    'invitation',
    40,
    {
      requiresActiveInvitation: {
        hostId: 'toby',
        activityId: 'share_sketching_hour',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Quiet',
            text: 'You kept the hour. Charcoal is out and the old root still has its glint. Sit where the light falls and we will fill a page.',
            choices: [
              {
                id: 'lr_toby_complete_sketching',
                label: 'Share the sketching hour with Toby',
                tone: 'warm',
                nextNodeId: 'sketching_done',
                completeSharedActivityId: 'share_sketching_hour',
              },
              {
                id: 'lr_toby_look_first',
                label: 'Give me a moment, let me watch the light first.',
                tone: 'gentle',
                nextNodeId: 'wait_end',
              },
            ],
          },
          sketching_done: {
            moodLabel: 'Quiet',
            text: 'There. Two pages, one smudged, and the oak kept still for both of us. Come back by the pond sometime; the ripples hold shapes worth keeping.',
          },
          wait_end: {
            moodLabel: 'Calm',
            text: 'No hurry. The oak has stood longer than either of us.',
          },
        },
      };
    },
  ),

  // 2. Offered invitation still awaiting response (if player closed before choosing)
  makeBranchingTopic(
    'inv_toby_pending_offer',
    'toby',
    'invitation',
    10,
    {
      requiresActiveInvitation: {
        hostId: 'toby',
        activityId: 'share_sketching_hour',
        status: 'offered',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Hopeful',
            text: 'Still up for the sketching hour? The light on the oak is good and my charcoal is sharp.',
            choices: [
              {
                id: 'lr_toby_pending_accept',
                label: 'I’m here. Let’s share the hour.',
                tone: 'warm',
                nextNodeId: 'accepted_end',
                acceptInvitation: true,
              },
              {
                id: 'lr_toby_pending_decline',
                label: 'Another day, Toby; I have steps to take.',
                tone: 'gentle',
                nextNodeId: 'declined_end',
                declineInvitation: true,
              },
            ],
          },
          accepted_end: {
            moodLabel: 'Quiet',
            text: 'Good. Sit by the root and the page will come.',
          },
          declined_end: {
            moodLabel: 'Calm',
            text: 'Alright. The oak keeps, and so does the charcoal.',
          },
        },
      };
    },
  ),

  // 3. Fresh golden offer from Toby when eligible (gate: foundBrassClapper StoryFlag)
  makeBranchingTopic(
    'inv_toby_offer_sketching',
    'toby',
    'invitation',
    8,
    {
      requiresMet: true,
      flagsTrue: ['foundBrassClapper'],
      requiresInvitationEligible: {
        hostId: 'toby',
        activityId: 'share_sketching_hour',
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Quiet',
            text: 'You saw the brass glint inside the old root, so you know how this oak holds the light. I sketch here most golden hours. Would you share the hour with me, pencils out, before the sun slips?',
            choices: [
              {
                id: 'lr_toby_offer_yes',
                label: 'I would like that. Let’s share the hour.',
                tone: 'warm',
                nextNodeId: 'offer_accepted',
                offerInvitation: { hostId: 'toby', activityId: 'share_sketching_hour' },
                acceptInvitation: true,
              },
              {
                id: 'lr_toby_offer_no',
                label: 'Not today, Toby, but keep the glint in the oak safe.',
                tone: 'gentle',
                nextNodeId: 'offer_declined',
                offerInvitation: { hostId: 'toby', activityId: 'share_sketching_hour' },
                declineInvitation: true,
              },
            ],
          },
          offer_accepted: {
            moodLabel: 'Quiet',
            text: 'Good. Sit by the root and we will fill a page before the light goes.',
          },
          offer_declined: {
            moodLabel: 'Calm',
            text: 'Alright. The glint waits, and the dragonflies come back tomorrow.',
          },
        },
      };
    },
  ),

  // 4. Reminder while invite is accepted but player hasn't completed yet
  makeBranchingTopic(
    'inv_toby_accepted_reminder',
    'toby',
    'invitation',
    6,
    {
      requiresActiveInvitation: {
        hostId: 'toby',
        activityId: 'share_sketching_hour',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Quiet',
            text: 'The light is on the oak now. Charcoal is out and the page is blank. Whenever you are ready.',
            choices: [
              {
                id: 'lr_toby_reminder_ok',
                label: 'I’m ready, let’s share the hour.',
                tone: 'warm',
                nextNodeId: 'reminder_end',
              },
            ],
          },
          reminder_end: {
            moodLabel: 'Calm',
            text: 'Take your time. The oak has stood longer than either of us.',
          },
        },
      };
    },
  ),
];
