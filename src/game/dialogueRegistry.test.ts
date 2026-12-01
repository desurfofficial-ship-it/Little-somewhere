import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DIALOGUE_TOPICS } from './dialogue';
import { phaseGreet, resolveRelationshipGreeting } from './dialogueEngine';
import { buildMorningWakeLine, buildResidentDialogue } from './narrative';
import { RESIDENTS } from './residents';
import { createFreshWorldState } from './storage';
import { RelationshipTier, ResidentId, SeasonType, TimePhase, WeatherType } from './types';

/**
 * Dialogue Modularization (2026-11) — registry contract tests.
 *
 * The content of DIALOGUE_TOPICS moved from narrative.ts into
 * src/game/dialogue/* modules. These tests pin the registry-level invariants
 * that must never drift as content modules grow:
 *   1. topic ids are unique (ids are used by history keys and tests);
 *   2. topic count + exact id sequence match the golden snapshot taken from
 *      the pre-modularization narrative.ts (ordering contract);
 *   3. registry metadata (resident, category, priority, historyScope,
 *      condition) matches the golden snapshot field-for-field;
 *   4. every topic exposes a build function;
 *   5. resident-scoped topics reference a valid ResidentId;
 *   6. spoken dialogue lines, mood labels, choices, and greetings contain zero
 *      hyphens or dashes (-, —, –).
 */

const GOLDEN_URL = new URL('../../scripts/dialogue-topics-golden.json', import.meta.url);

interface GoldenTopic {
  index: number;
  id: string;
  residentId: string;
  category: string;
  priority: number;
  historyScope: 'resident' | 'global' | null;
  condition: Record<string, unknown> | null;
}

function loadGolden(): GoldenTopic[] {
  const raw = JSON.parse(readFileSync(GOLDEN_URL, 'utf8')) as { count: number; topics: GoldenTopic[] };
  assert.equal(raw.count, raw.topics.length, 'golden file is internally consistent');
  return raw.topics;
}

test('dialogue registry: every topic id is unique', () => {
  const ids = DIALOGUE_TOPICS.map((t) => t.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], `duplicate topic ids: ${dupes.join(', ')}`);
});

test('dialogue registry: topic count and id sequence match the golden snapshot', () => {
  const golden = loadGolden();
  assert.equal(
    DIALOGUE_TOPICS.length,
    golden.length,
    `topic count changed: registry=${DIALOGUE_TOPICS.length} golden=${golden.length}`,
  );
  const drift = golden
    .map((g, i) => ({ g, actual: DIALOGUE_TOPICS[i]?.id }))
    .filter((x) => x.g.id !== x.actual);
  assert.deepEqual(
    drift.map((x) => ({ expected: x.g.id, actual: x.actual })),
    [],
    'topic ordering drifted from the golden snapshot',
  );
});

test('dialogue registry: registry metadata matches the golden snapshot field-for-field', () => {
  const golden = loadGolden();
  const mismatches: string[] = [];
  golden.forEach((g, i) => {
    const t = DIALOGUE_TOPICS[i];
    const meta = {
      id: t.id,
      residentId: t.residentId,
      category: t.category,
      priority: t.priority,
      historyScope: t.historyScope ?? null,
      condition: t.condition ?? null,
    };
    const expected = {
      id: g.id,
      residentId: g.residentId,
      category: g.category,
      priority: g.priority,
      historyScope: g.historyScope,
      condition: g.condition,
    };
    if (JSON.stringify(meta) !== JSON.stringify(expected)) {
      mismatches.push(`#${i} ${g.id}`);
    }
  });
  assert.deepEqual(mismatches, [], `registry metadata drifted for: ${mismatches.join(', ')}`);
});

test('dialogue registry: every topic exposes a build function', () => {
  const bad = DIALOGUE_TOPICS.filter((t) => typeof t.build !== 'function');
  assert.deepEqual(
    bad.map((t) => t.id),
    [],
    'topics without a build function',
  );
});

test('dialogue registry: resident-scoped topics reference a valid resident or "any"', () => {
  const valid = new Set<string>([...Object.keys(RESIDENTS), 'any']);
  const bad = DIALOGUE_TOPICS.filter((t) => !valid.has(t.residentId));
  assert.deepEqual(
    bad.map((t) => t.id),
    [],
    `topics with unknown residentId: ${bad.map((t) => String(t.residentId)).join(', ')}`,
  );
});

test('dialogue registry: spoken dialogue text, mood labels, choice labels, and greetings contain zero hyphens or dashes', () => {
  const dashRe = /[-—–]/;
  const violations: string[] = [];
  const phases: TimePhase[] = ['morning', 'afternoon', 'golden', 'dusk'];
  const tiers: RelationshipTier[] = ['stranger', 'acquaintance', 'friendly', 'close', 'kindred'];
  const seasons: SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];
  const weathers: WeatherType[] = ['sunlit', 'breezy', 'misty_morning', 'light_rain'];
  const residentIds = Object.keys(RESIDENTS) as ResidentId[];

  const baseWorld = createFreshWorldState();
  baseWorld.playerHeldItem = 'lost_parcel';

  const livedWorld = createFreshWorldState();
  livedWorld.playerHeldItem = 'rosemary_basket';
  livedWorld.flags = {
    ...livedWorld.flags,
    heardBellMystery: true,
    deliveredPostcard: true,
    brewedChamomileTea: true,
    foundBrassClapper: true,
    bellRestored: true,
    claraArthurReconciled: true,
    repairedFountain: true,
    plantedMoonPetals: true,
    lanternsLit: true,
  };
  for (const rId of residentIds) {
    livedWorld.residents[rId] = { ...livedWorld.residents[rId], met: true, trust: 4 };
    livedWorld.playerRelations[rId] = {
      ...livedWorld.playerRelations[rId],
      affinity: 85,
      reliability: 15,
      negativeCount: 2,
      talkedCount: 10,
      lastEmotion: 'frustrated',
    };
  }

  for (const phase of phases) {
    for (const tier of tiers) {
      const g = phaseGreet(phase, tier);
      if (dashRe.test(g)) violations.push(`phaseGreet(${phase}, ${tier}): ${g}`);
    }
    for (const w of [baseWorld, livedWorld]) {
      for (const rId of residentIds) {
        const rg = resolveRelationshipGreeting(rId, w, phase);
        if (dashRe.test(rg)) violations.push(`resolveRelationshipGreeting(${rId}, ${phase}): ${rg}`);
      }
    }
  }

  for (const season of seasons) {
    for (const weather of weathers) {
      const wl = buildMorningWakeLine(weather, season);
      if (dashRe.test(wl)) violations.push(`buildMorningWakeLine(${weather}, ${season}): ${wl}`);
    }
  }

  for (const topic of DIALOGUE_TOPICS) {
    const speaker: ResidentId = topic.residentId === 'any' ? 'clara' : topic.residentId;
    for (const w of [baseWorld, livedWorld]) {
      for (const season of seasons) {
        const ws = { ...w, season };
        for (const phase of phases) {
          const built = topic.build(speaker, ws, phase);
          for (const [nodeId, node] of Object.entries(built.nodes)) {
            if (dashRe.test(node.text)) {
              violations.push(`${topic.id}.${nodeId}.text: ${node.text}`);
            }
            if (dashRe.test(node.moodLabel)) {
              violations.push(`${topic.id}.${nodeId}.moodLabel: ${node.moodLabel}`);
            }
            for (const c of node.choices ?? []) {
              if (dashRe.test(c.label)) {
                violations.push(`${topic.id}.${nodeId}.choice(${c.id}): ${c.label}`);
              }
            }
          }
        }
      }
    }
  }

  for (const w of [baseWorld, livedWorld]) {
    for (const rId of residentIds) {
      for (const phase of phases) {
        const sess = buildResidentDialogue(rId, w, phase);
        for (const [nodeId, node] of Object.entries(sess.nodes)) {
          if (dashRe.test(node.text)) {
            violations.push(`session(${rId}).${nodeId}.text: ${node.text}`);
          }
          if (dashRe.test(node.moodLabel)) {
            violations.push(`session(${rId}).${nodeId}.moodLabel: ${node.moodLabel}`);
          }
          for (const c of node.choices ?? []) {
            if (dashRe.test(c.label)) {
              violations.push(`session(${rId}).${nodeId}.choice(${c.id}): ${c.label}`);
            }
          }
        }
      }
    }
  }

  assert.deepEqual(violations, [], `Hyphens or dashes found in spoken dialogue:\n${violations.slice(0, 20).join('\n')}`);
});
