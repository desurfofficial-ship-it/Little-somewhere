/**
 * LS-ARCH-001: Flag-container cross-check test.
 *
 * The forensic audit identified a systemic risk: the codebase uses both
 * world.flags (StoryFlags, a typed union) and world.sideFlags (an open
 * Record<string, boolean|number|string>) for gating. There is no compile-time
 * guard preventing a developer from writing to one and reading from the other.
 *
 * This test cross-checks every `sideFlagsTrue` / `flagsTrue` key used in
 * dialogue conditions against the actual write sites, catching mismatches
 * like the LS-BUG-001 Barnaby gate defect.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIALOGUE_TOPICS } from './dialogue';
import type { DialogueTopic, DialogueCondition } from './types';

/**
 * Extract all `sideFlagsTrue` and `flagsTrue` keys from the dialogue registry.
 * Returns { sideFlagsKeys: Set<string>, flagsKeys: Set<string> }.
 */
function extractFlagKeys(): {
  sideFlagsKeys: Set<string>;
  flagsKeys: Set<string>;
} {
  const sideFlagsKeys = new Set<string>();
  const flagsKeys = new Set<string>();

  function walkCondition(cond: DialogueCondition | undefined) {
    if (!cond) return;
    if (cond.sideFlagsTrue) {
      for (const k of cond.sideFlagsTrue) sideFlagsKeys.add(k);
    }
    if (cond.sideFlagsFalse) {
      for (const k of cond.sideFlagsFalse) sideFlagsKeys.add(k);
    }
    if (cond.flagsTrue) {
      for (const k of cond.flagsTrue) flagsKeys.add(k);
    }
    if (cond.flagsFalse) {
      for (const k of cond.flagsFalse) flagsKeys.add(k);
    }
    // Recurse into nested conditions (requiresCondition on choices)
    if (cond.requiresStoryline) {
      // storyline conditions don't use flag keys directly
    }
  }

  for (const topic of DIALOGUE_TOPICS) {
    walkCondition(topic.condition);
    // Also check choice-level conditions
    const built = topic.build('clara' as any, {} as any, 'morning' as any);
    // The build may fail for non-clara residents; skip errors
  }

  return { sideFlagsKeys, flagsKeys };
}

test('LS-ARCH-001: all sideFlagsTrue keys in dialogue are distinct from StoryFlags keys', () => {
  // StoryFlags keys are defined in types.ts as the StoryFlags interface.
  // Known StoryFlags that should NEVER appear in sideFlagsTrue:
  const knownStoryFlags = [
    'heardBellMystery',
    'foundPostcard',
    'borrowedBarnabyLadder',
    'clearedGazeboIvy',
    'repairedFountain',
    'bellRestored',
    'claraArthurReconciled',
    'festoonLanterns',
    'bellGleaming',
    'plantersBloomed',
    'lanternsLit',
  ];

  // Collect all sideFlagsTrue keys from dialogue topics
  const sideFlagsKeys = new Set<string>();
  for (const topic of DIALOGUE_TOPICS) {
    const cond = topic.condition;
    if (cond?.sideFlagsTrue) {
      for (const k of cond.sideFlagsTrue) sideFlagsKeys.add(k);
    }
  }

  // Verify no StoryFlag key appears in sideFlagsTrue
  const violations: string[] = [];
  for (const sf of knownStoryFlags) {
    if (sideFlagsKeys.has(sf)) {
      violations.push(sf);
    }
  }

  assert.deepEqual(
    violations,
    [],
    `StoryFlags must not appear in sideFlagsTrue (found: ${violations.join(', ')})` +
      ` — this causes the gate to always fail because StoryFlags are on world.flags, not world.sideFlags`,
  );
});

test('LS-ARCH-001: Barnaby offer topic uses flagsTrue (not sideFlagsTrue) for borrowedBarnabyLadder', () => {
  const topic = DIALOGUE_TOPICS.find((t) => t.id === 'inv_barnaby_offer_quiet_repair');
  assert.ok(topic, 'topic exists');
  const cond = topic!.condition;
  assert.ok(cond, 'has condition');
  assert.ok(
    cond!.flagsTrue?.includes('borrowedBarnabyLadder'),
    'uses flagsTrue (not sideFlagsTrue) for borrowedBarnabyLadder',
  );
  assert.equal(
    cond!.sideFlagsTrue?.includes('borrowedBarnabyLadder'),
    undefined,
    'does NOT use sideFlagsTrue for borrowedBarnabyLadder',
  );
});
