/**
 * Perception Echo — dialogue topics gated on the NPC Intelligence Evolution S4
 * directional perception overlay.
 *
 * **Core Gameplay Integration Campaign (Workstream F):** The perception overlay
 * (`world.npcPerceptions[A][B]`) was written by friction encounters (simulation.ts)
 * and read by companion bias + emergent bond lines — but had NO dialogue
 * surface. This module closes that loop: residents can now voice their own
 * one-sided perceptions of other residents.
 *
 * **Omniscience-safe by construction:** `requiresNpcPerception` evaluates
 * `world.npcPerceptions[speaker][target]` — the speaker can only reference
 * their OWN subjective overlay, never another resident's private perception.
 * This mirrors the `requiresNpcMemory` discipline (firsthand only, never
 * gossip) and the `requiresThirdPartyGossip` omniscience guard.
 *
 * **Identity-aligned:** These are self-reflective lines — a resident noticing
 * their own feelings about someone else. They are NOT surveillance, gossip, or
 * mechanical obligation. They surface the directional perception the
 * simulation already produces, giving the player a window into the NPC's
 * subjective emotional life without any new persisted state.
 *
 * **Zero schema bump:** The perception overlay is already on WorldState
 * (`npcPerceptions`, optional since schema v12). These topics are pure readers.
 *
 * Topic categories:
 *   A. Friction afterglow — a resident who had a friction encounter with
 *      another reflects on the lingering tension they feel.
 *   B. Warming notice — a resident who has a positive affinity overlay
 *      toward another acknowledges the shift.
 *   C. General perception — a resident with ANY active perception overlay
 *      reflects on how their view of someone has changed.
 *
 * Voice: first-person, self-reflective, cozy. Never hostile, never surveillance.
 * The speaker is processing their own feelings, not reporting on someone else.
 */
import { DialogueTopic } from '../../types';
import { makeSimpleTopic } from '../../dialogueEngine';
import { RESIDENTS } from '../../residents';

/**
 * Friction afterglow: the speaker had a friction encounter with `targetId`
 * and carries the `friction_encounter` perception tag. They reflect on the
 * lingering prickliness — not hostile, just honest.
 *
 * Gates on: `hasTag: 'friction_encounter'` — the exact tag written by
 * simulation.ts friction encounters.
 */
const PERCEPTION_FRICTION_TOPICS: DialogueTopic[] = [
  makeSimpleTopic(
    'everyday_perception_friction_echo',
    'any',
    'emotion_reaction',
    10,
    {
      // The speaker must carry a friction_encounter perception tag toward
      // SOMEONE — but we can't know who at registry time. So we use a
      // lighter gate: the speaker has any perception with a friction tag.
      // The buildText iterates to find the friction target.
      // NOTE: requiresNpcPerception needs a specific targetId; for the
      // "any friction" case we gate via requiresNpcMemoriesAny on the
      // friction encounter memory tag instead, then read the perception
      // overlay in buildText.
      requiresNpcMemoriesAny: ['encounter_friction'],
      notSeenToday: true,
    },
    {
      moodLabel: 'Reflective',
      buildText: (resId, world) => {
        // Find the friction target from the speaker's perception overlay.
        const overlay = world.npcPerceptions?.[resId];
        if (!overlay) {
          return `There was a prickly moment on the lane earlier. Still settling, I think.`;
        }
        for (const [targetId, perc] of Object.entries(overlay)) {
          if (perc?.perceptionTags?.includes('friction_encounter')) {
            const targetName = RESIDENTS[targetId as keyof typeof RESIDENTS]?.name ?? targetId;
            return `I had a tense exchange with ${targetName} the other day. Nothing broken, just sharp edges. It'll smooth out.`;
          }
        }
        return `There was a prickly moment on the lane earlier. Still settling, I think.`;
      },
      choices: [
        {
          id: 'ev_perception_friction_warm',
          label: `Give it time. The lane mends things.`,
          tone: 'warm',
          nextNodeId: 'ev_perception_friction_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_perception_friction_curious',
          label: `What was it about?`,
          tone: 'curious',
          nextNodeId: 'ev_perception_friction_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_perception_friction_end: {
          moodLabel: 'Warm',
          text: `Thanks for hearing that out. It helps to say it plainly.`,
        },
      },
    },
  ),
];

/**
 * Warming notice: the speaker carries a positive affinity overlay toward
 * a specific resident. They acknowledge the shift — a gentle, hopeful line.
 *
 * Gates on: `minAffinityDelta: 5` toward a specific target. We author one
 * per baseline-bonded pair where warming is narratively interesting.
 * For the pilot, we gate on Clara perceiving Arthur positively — the
 * canonical rift pair, where any warming is meaningful.
 */
const PERCEPTION_WARMING_TOPICS: DialogueTopic[] = [
  makeSimpleTopic(
    'everyday_perception_clara_warming_toward_arthur',
    'clara',
    'relationship_tier',
    8,
    {
      requiresNpcPerception: {
        targetId: 'arthur',
        minAffinityDelta: 5,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Thoughtful',
      buildText: (_resId, _world) => {
        return `Arthur and I, I think we're easier around each other lately. Not fixed yet, though the silences aren't so heavy. That's something.`;
      },
      choices: [
        {
          id: 'ev_perception_warming_warm',
          label: `That sounds like real progress.`,
          tone: 'warm',
          nextNodeId: 'ev_perception_warming_end',
          trustDelta: 1,
          setEmotion: 'happy',
        },
        {
          id: 'ev_perception_warming_gentle',
          label: `One conversation at a time.`,
          tone: 'gentle',
          nextNodeId: 'ev_perception_warming_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
      ],
      endings: {
        ev_perception_warming_end: {
          moodLabel: 'Warm',
          text: `Yes. One at a time. Thank you for noticing.`,
        },
      },
    },
  ),
];

/**
 * Guarded notice: the speaker carries a negative affinity overlay toward
 * a specific resident. They acknowledge the wariness — honest, not hostile.
 *
 * For the pilot, we gate on Toby perceiving Sora with a negative delta.
 * (Toby and Sora have a baseline warm bond, so a negative overlay is
 * narratively interesting — it means friction happened.)
 */
const PERCEPTION_GUARDED_TOPICS: DialogueTopic[] = [
  makeSimpleTopic(
    'everyday_perception_toby_guarded_toward_sora',
    'toby',
    'relationship_tier',
    8,
    {
      requiresNpcPerception: {
        targetId: 'sora',
        maxAffinityDelta: -3,
      },
      notSeenToday: true,
    },
    {
      moodLabel: 'Quiet',
      buildText: (_resId, _world) => {
        return `Sora and I rubbed each other the wrong way the other day. I know it'll pass, because we always find our way back. Still, it's sitting with me more than I expected.`;
      },
      choices: [
        {
          id: 'ev_perception_guarded_gentle',
          label: `It'll come around, you two always do.`,
          tone: 'gentle',
          nextNodeId: 'ev_perception_guarded_end',
          trustDelta: 1,
          setEmotion: 'relaxed',
        },
        {
          id: 'ev_perception_guarded_curious',
          label: `Want to talk about it?`,
          tone: 'curious',
          nextNodeId: 'ev_perception_guarded_end',
          trustDelta: 0,
          setEmotion: 'curious',
        },
      ],
      endings: {
        ev_perception_guarded_end: {
          moodLabel: 'Quiet',
          text: `Maybe. Or maybe it just needs a little quiet first. Thanks for asking.`,
        },
      },
    },
  ),
];

/** All perception echo topics, exported for the dialogue registry. */
export const PERCEPTION_ECHO_TOPICS: readonly DialogueTopic[] = [
  ...PERCEPTION_FRICTION_TOPICS,
  ...PERCEPTION_WARMING_TOPICS,
  ...PERCEPTION_GUARDED_TOPICS,
];
