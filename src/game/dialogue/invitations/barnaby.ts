import { DialogueTopic } from '../../types';
import { makeBranchingTopic } from '../../dialogueEngine';

/**
 * Barnaby's invitation quartet (LR-6, doc 27).
 *
 * Mirrors Nora's, Clara's, and Arthur's four-topic pattern with Barnaby's
 * gruff-warm carpenter voice and the approved gates:
 *   - Gate: `sideFlagsTrue: ['borrowedBarnabyLadder']` (the cedar-ladder loan
 *     is the trust moment that precedes a private repair invitation).
 *   - `offerPhases: ['morning']` (Barnaby’s morning schedule slot is the
 *     woodshop yard — he's at the Gazebo in the afternoon, the bridge at golden).
 *
 * This is the first exterior LR activity — no `requireIndoors` on the
 * completion topic. The player approaches Barnaby wherever he is in the yard;
 * `completeSharedActivity` does the live-position proximity check.
 */
export const BARNABY_INVITATION_TOPICS: readonly DialogueTopic[] = [
  // 1. Near Barnaby with an accepted live repair invitation — present completion
  makeBranchingTopic(
    'inv_barnaby_repair_completion',
    'barnaby',
    'invitation',
    40,
    {
      requiresActiveInvitation: {
        hostId: 'barnaby',
        activityId: 'share_quiet_repair',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'Hah — you’re back. Saw’s clean, plank’s marked. Hold the offcut end steady and we’ll plane this board true before the sun moves much further.',
            choices: [
              {
                id: 'lr_barnaby_complete_repair',
                label: 'Share the quiet repair with Barnaby',
                tone: 'warm',
                nextNodeId: 'repair_done',
                completeSharedActivityId: 'share_quiet_repair',
              },
              {
                id: 'lr_barnaby_look_first',
                label: 'Give me a moment — let me check the yard first.',
                tone: 'gentle',
                nextNodeId: 'wait_end',
              },
            ],
          },
          repair_done: {
            moodLabel: 'Gruff-warm',
            text: `Mortised. Won't creak for another three winters. You've got a steady hand, kid — don't be a stranger to the sawhorse. Door's open when the chimney's puffing.`,
          },
          wait_end: {
            moodLabel: 'Easygoing',
            text: 'No rush. Cedar keeps where it lies. Come back when your boots stop wandering.',
          },
        },
      };
    },
  ),

  // 2. Offered invitation still awaiting response (if player closed before choosing)
  makeBranchingTopic(
    'inv_barnaby_pending_offer',
    'barnaby',
    'invitation',
    10,
    {
      requiresActiveInvitation: {
        hostId: 'barnaby',
        activityId: 'share_quiet_repair',
        status: 'offered',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Hopeful',
            text: 'Still up for helping me plane that board? The kerf’s marked and the saw’s waiting.',
            choices: [
              {
                id: 'lr_barnaby_pending_accept',
                label: 'I’m here — let’s share the repair.',
                tone: 'warm',
                nextNodeId: 'accepted_end',
                acceptInvitation: true,
              },
              {
                id: 'lr_barnaby_pending_decline',
                label: 'Another morning — I have errands on the lane.',
                tone: 'gentle',
                nextNodeId: 'declined_end',
                declineInvitation: true,
              },
            ],
          },
          accepted_end: {
            moodLabel: 'Gruff-warm',
            text: 'Good. Stand here by the sawhorse and we’ll get to it.',
          },
          declined_end: {
            moodLabel: 'Unbothered',
            text: 'Hah — no harm. Cedar’s not going anywhere, and neither am I. Bring your boots by tomorrow morning.',
          },
        },
      };
    },
  ),

  // 3. Fresh morning offer from Barnaby when eligible (gate: borrowedBarnabyLadder)
  makeBranchingTopic(
    'inv_barnaby_offer_quiet_repair',
    'barnaby',
    'invitation',
    8,
    {
      requiresMet: true,
      sideFlagsTrue: ['borrowedBarnabyLadder'],
      requiresInvitationEligible: {
        hostId: 'barnaby',
        activityId: 'share_quiet_repair',
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'Noticed a creak in your porch step this morning — third board from the rail. Hold this plank steady and we’ll plane it out before the sun moves. Got a spare hour?',
            choices: [
              {
                id: 'lr_barnaby_offer_yes',
                label: 'I’d like that — let’s share the repair.',
                tone: 'warm',
                nextNodeId: 'offer_accepted',
                offerInvitation: { hostId: 'barnaby', activityId: 'share_quiet_repair' },
                acceptInvitation: true,
              },
              {
                id: 'lr_barnaby_offer_no',
                label: 'Another morning, Barnaby — thank you for noticing.',
                tone: 'gentle',
                nextNodeId: 'offer_declined',
                offerInvitation: { hostId: 'barnaby', activityId: 'share_quiet_repair' },
                declineInvitation: true,
              },
            ],
          },
          offer_accepted: {
            moodLabel: 'Gruff-warm',
            text: `Hah. Stand here by the sawhorse — I'll set the kerf wide for a second pair of hands.`,
          },
          offer_declined: {
            moodLabel: 'Easygoing',
            text: `No harm. Cedar and porches both keep — bring your boots by when the morning's slow.`,
          },
        },
      };
    },
  ),

  // 4. Reminder while invite is accepted but player hasn't completed yet
  makeBranchingTopic(
    'inv_barnaby_accepted_reminder',
    'barnaby',
    'invitation',
    6,
    {
      requiresActiveInvitation: {
        hostId: 'barnaby',
        activityId: 'share_quiet_repair',
        status: 'accepted',
        requireLive: true,
      },
    },
    () => {
      return {
        nodes: {
          root: {
            moodLabel: 'Warm',
            text: 'The plank’s marked and the saw’s where I left it. Whenever you’re ready to hold the offcut end, we’ll plane it true.',
            choices: [
              {
                id: 'lr_barnaby_reminder_ok',
                label: `I'm ready — let's do it.`,
                tone: 'warm',
                nextNodeId: 'reminder_end',
              },
            ],
          },
          reminder_end: {
            moodLabel: 'Easygoing',
            text: 'Take your time. Cedar keeps where it lies.',
          },
        },
      };
    },
  ),
];
