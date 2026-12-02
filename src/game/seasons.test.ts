/**
 * Seasons That Live (STEP 3 C-02) — dialogue battery for the seasonal slice
 * (`SEASON_TOPICS`), the Rowan day-1 pool (`ROWAN_SLICE_TOPICS`), and the
 * seasonal anti-exclusivity contract.
 *
 * All reachability checks run through the REAL topic-selection path
 * (`buildResidentDialogue` → `selectDialogueSession`) rather than asserting
 * that topic objects exist in a registry.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIALOGUE_TOPICS } from './dialogue';
import { SEASON_TOPICS } from './dialogue/everyday/seasons';
import { ROWAN_SLICE_TOPICS } from './dialogue/everyday/rowanSlice';
import { buildResidentDialogue } from './narrative';
import { createFreshWorldState } from './storage';
import { evaluateDialogueCondition, getTopicHistoryKey } from './dialogueEngine';
import { RESIDENT_ORDER } from './residents';
import type { ResidentId, SeasonType, WorldState } from './types';

const SEASONAL_TOPIC_IDS = DIALOGUE_TOPICS
  .filter((t) => t.condition?.seasons && (t.condition.seasons as SeasonType[]).length > 0)
  .map((t) => t.id);

function freshSeesoneWorld(resident: ResidentId, season: SeasonType): WorldState {
  const world = createFreshWorldState();
  world.day = 5;
  world.season = season;
  world.weather = 'sunlit';
  world.residents[resident].met = true;
  world.playerRelations[resident].affinity = 25; // acquaintance tier
  return world;
}

// ---------------------------------------------------------------------------
// Registry shape.
// ---------------------------------------------------------------------------

test('seasons: SEASON_TOPICS adds exactly two topics per season with the canonical seasonal gate', () => {
  assert.equal(SEASON_TOPICS.length, 8);
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
    const inSeason = SEASON_TOPICS.filter((t) => {
      const seasons = t.condition?.seasons as SeasonType[] | undefined;
      return seasons?.length === 1 && seasons[0] === season;
    });
    assert.equal(inSeason.length, 2, `expected exactly 2 SEASON_TOPICS for ${season}`);
    for (const t of inSeason) {
      assert.deepEqual(t.condition?.seasons, [season], `${t.id} must gate exactly [${season}]`);
      assert.equal(t.condition?.notSeenToday, true, `${t.id} must carry notSeenToday`);
      assert.equal(t.condition?.minTier, 'acquaintance', `${t.id} must use the gentle acquaintance gate`);
      assert.equal(t.residentId, 'any', `${t.id} is a lane-wide seasonal voice`);
      assert.equal(t.category, 'daily_slice', `${t.id} stays inside the daily slice band`);
      assert.equal(t.priority, 1, `${t.id} keeps priority 1 so resident pools win ties`);
    }
  }
});

test('seasons: ROWAN_SLICE_TOPICS are three unconditional daily-slice topics registered at the tail', () => {
  assert.equal(ROWAN_SLICE_TOPICS.length, 3);
  for (const t of ROWAN_SLICE_TOPICS) {
    assert.equal(t.residentId, 'rowan');
    assert.equal(t.category, 'daily_slice');
    // Unconditional = null condition or an empty condition object (no gates).
    const cond = t.condition ?? null;
    assert.ok(
      cond === null || Object.keys(cond).length === 0,
      `${t.id} must be unconditional (fresh-save reachable), got ${JSON.stringify(cond)}`,
    );
    assert.ok(DIALOGUE_TOPICS.some((x) => x.id === t.id), `${t.id} must be registered in DIALOGUE_TOPICS`);
  }
  const registered = DIALOGUE_TOPICS.map((t) => t.id);
  assert.ok(
    registered.indexOf(ROWAN_SLICE_TOPICS[0].id) > registered.indexOf('everyday_resident_need'),
    'Rowan slice pool appends after the previous registry tail (append-only contract)',
  );
});

// ---------------------------------------------------------------------------
// T4 — Rowan reachability on a fresh save through the real selection path.
// ---------------------------------------------------------------------------

test('T4 rowan reachability: a fresh save rotates Rowan through his full unconditional pool', () => {
  const world = freshSeesoneWorld('rowan', 'spring');
  const expectedRotation = [
    'side_rowan_orchard_1', // his living stage-1 arc outranks daily color by design (personal_story 76+8)
    'daily_rowan_blossom_ledger', // seasonalSlice (registry-earlier tie winner)
    'daily_rowan_crabapple_boughs', // seasonalSlice
    'daily_rowan_blossom_tally', // ROWAN_SLICE_TOPICS
    'daily_rowan_skep_hum', // ROWAN_SLICE_TOPICS
    'daily_rowan_bench_journal', // ROWAN_SLICE_TOPICS
  ];
  const seen: string[] = [];
  for (const expected of expectedRotation) {
    const session = buildResidentDialogue('rowan', world, 'afternoon');
    assert.equal(session.topicId, expected, `expected ${expected}; got ${session.topicId}`);
    seen.push(session.topicId);
    const key = getTopicHistoryKey({ id: session.topicId, residentId: 'rowan', historyScope: undefined }, 'rowan');
    world.topicHistory[key] = {
      seenCount: 1,
      lastSeenDay: world.day,
      lastSeenPhase: 'afternoon',
      chosenChoiceIds: [],
    };
    world.lastTopicByResident.rowan = session.topicId;
  }
  for (const t of ROWAN_SLICE_TOPICS) {
    assert.ok(seen.includes(t.id), `${t.id} reachable on a fresh save (no hidden prerequisites)`);
  }
});

test('T4 rowan reachability: rowanSlice topics carry season-aware text via world.season', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
    const world = freshSeesoneWorld('rowan', season);
    // Spend the stage-1 arc topic and the two seasonalSlice Rowan topics so
    // the slice-pool topics surface (mirrors a mid-day conversation streak).
    for (const spent of ['side_rowan_orchard_1', 'daily_rowan_blossom_ledger', 'daily_rowan_crabapple_boughs']) {
      world.topicHistory[getTopicHistoryKey({ id: spent, residentId: 'rowan', historyScope: undefined }, 'rowan')] = {
        seenCount: 2,
        lastSeenDay: world.day,
        lastSeenPhase: 'morning',
        chosenChoiceIds: [],
      };
    }
    const session = buildResidentDialogue('rowan', world, 'morning');
    assert.equal(session.topicId, 'daily_rowan_blossom_tally', `tally topic must surface in ${season}`);
    const text = session.nodes.root.text;
    assert.ok(text.length > 0, `${season} buildText renders`);
    assert.ok(!dashPattern.test(text), `${season} tally text obeys the zero-dash rule`);
  }
});

const dashPattern = /[-—–]/;

// ---------------------------------------------------------------------------
// T5 — seasonal gating: available in the declared season, unavailable outside.
// ---------------------------------------------------------------------------

test('T5 seasonal gating: every seasonal topic is available only in its declared season', () => {
  const seasonalTopics = DIALOGUE_TOPICS.filter((t) => SEASONAL_TOPIC_IDS.includes(t.id));
  assert.equal(seasonalTopics.length, 12, 'the seasonal slice is 4 seasonalSlice + 8 SEASON_TOPICS topics');
  for (const topic of seasonalTopics) {
    const declared = topic.condition?.seasons as SeasonType[];
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
      const world = freshSeesoneWorld('toby', season);
      const available = evaluateDialogueCondition(topic.condition, 'toby', world, 'afternoon', topic.id);
      assert.equal(
        available,
        declared.includes(season),
        `${topic.id} availability in ${season} must be ${declared.includes(season)}`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// T6 — anti-exclusivity: the seasonal addition is strictly additive.
// ---------------------------------------------------------------------------

test('T6 anti-exclusivity: season-independent topics evaluate identically in every season', () => {
  // Layered contract: this sweep proves the season-independent registry is
  // season-invariant; T5 above pins the seasonal slice at exactly 12 topics;
  // the golden field-for-field registry test (dialogueRegistry.test.ts) fails
  // if any ordinary topic silently gained a `seasons` gate. Any topic carrying
  // `seasons` is intentionally excluded here and covered by T5 instead.
  const seasonTopics = new Set(SEASONAL_TOPIC_IDS);
  let checked = 0;
  for (const topic of DIALOGUE_TOPICS) {
    if (seasonTopics.has(topic.id)) continue;
    const speaker: ResidentId = topic.residentId === 'any' ? 'clara' : (topic.residentId as ResidentId);
    const results: boolean[] = [];
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
      const world = freshSeesoneWorld(speaker, season);
      world.flags = { ...world.flags, heardBellMystery: true, claraArthurReconciled: true, lanternsLit: true, bellRestored: true };
      results.push(evaluateDialogueCondition(topic.condition, speaker, world, 'afternoon', topic.id));
    }
    assert.ok(
      results.every((r) => r === results[0]),
      `${topic.id} availability varies by season (${results.join(', ')}); only seasonal topics may gate on seasons`,
    );
    checked++;
  }
  assert.ok(checked > 100, `expected to sweep the whole season-independent registry, got ${checked}`);
});

test('T6 anti-exclusivity: every resident keeps a live conversation in all four seasons', () => {
  for (const resident of RESIDENT_ORDER) {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as SeasonType[]) {
      const world = freshSeesoneWorld(resident, season);
      world.flags = { ...world.flags, heardBellMystery: true, claraArthurReconciled: true, lanternsLit: true, bellRestored: true };
      const session = buildResidentDialogue(resident, world, 'afternoon');
      assert.notEqual(
        session.topicId,
        `${resident}_fallback`,
        `${resident} lost all ordinary dialogue in ${season}`,
      );
    }
  }
});
