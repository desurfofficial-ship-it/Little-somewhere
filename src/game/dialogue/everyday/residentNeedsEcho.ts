/**
 * Resident Needs Echo — dialogue topic where a resident expresses a daily need.
 *
 * Gameplay Evolution: this is the player-facing surface of the NPC-initiated
 * daily needs system. When a resident has an active, unfulfilled need (derived
 * from simSeed + day), this topic fires and the resident mentions what they
 * need. The player then has a REAL choice: their finite daily items (1-2
 * chamomile, 1 thyme, 2 crabapples, etc.) can go to this resident's need
 * (bonus trust), to another resident's need, to a recipe, to a community
 * project, or to a regular gift.
 *
 * This is the first gameplay system in LITTLE SOMEWHERE that creates genuine
 * OPPORTUNITY COST — the player cannot satisfy every consumer of their daily
 * supply, so choosing who to help is a meaningful decision.
 *
 * NO FOMO: unmet needs expire silently at day end. No relationship loss.
 * The resident simply goes about their day without the item.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic } from '../../dialogueEngine';
import { getResidentNeedText } from '../../residentNeeds';
import { PERSONAL_ITEM_MAP } from '../../inventory';

export const RESIDENT_NEEDS_TOPICS: readonly DialogueTopic[] = [
  makeSimpleTopic(
    'everyday_resident_need',
    'any',
    'daily_slice',
    0,
    {
      requiresResidentNeed: true,
      requiresMet: true,
      notSeenToday: true,
    },
    {
      moodLabel: 'Hopeful',
      buildText: (resId, world) => {
        const need = getResidentNeedText(world, resId);
        if (!need) {
          // Fallback — should never fire because the condition gates on it,
          // but defensive: the derive function is pure and could return null
          // if the day rolled between condition eval and build.
          return `The lane's been kind today. No complaints.`;
        }
        const itemLabel = PERSONAL_ITEM_MAP[need.itemId]?.label ?? need.itemId;
        return `If you happen across some ${itemLabel} today, I could use it for ${need.reason}. No rush, though. The lane provides.`;
      },
      choices: [
        {
          id: 'ev_need_warm',
          label: `I'll see what I can find.`,
          tone: 'warm',
          nextNodeId: 'ev_need_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'need_gentle',
          label: `I'll keep an eye out.`,
          tone: 'gentle',
          nextNodeId: 'ev_need_end',
          trustDelta: 0,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_need_end: {
          moodLabel: 'Hopeful',
          text: `Thank you. Even knowing someone's looking out makes the day feel lighter.`,
        },
      },
    },
  ),
];
