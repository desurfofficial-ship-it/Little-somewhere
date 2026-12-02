import test from 'node:test';
import assert from 'node:assert/strict';
import { DIALOGUE_TOPICS } from './dialogue';
import { buildResidentDialogue } from './narrative';
import { createFreshWorldState } from './storage';
import { ResidentId, SeasonType, WeatherType, WorldState } from './types';

function createResidentSliceWorld(
  residentId: ResidentId,
  season: SeasonType,
  weather: WeatherType = 'sunlit',
): WorldState {
  const world = createFreshWorldState();
  world.day = 5;
  world.season = season;
  world.weather = weather;
  world.residents[residentId].met = true;
  world.residents[residentId].trust = 2;
  world.playerRelations[residentId].affinity = 25; // acquaintance
  // Mark Rowan's orchard storyline completed so everyday daily_slice topics take over
  world.storylines.side_orchard_gathering = {
    id: 'side_orchard_gathering',
    stage: 3,
    status: 'completed',
    outcome: 'spiced_tart_table',
    startedDay: 1,
    updatedDay: 2,
  };
  return world;
}

test('C-02: Rowan has dedicated unconditional daily_slice topics and rotates cleanly', () => {
  const rowanDaily = DIALOGUE_TOPICS.filter(
    (t) => t.residentId === 'rowan' && t.category === 'daily_slice',
  );
  // 2 seasonalSlice topics + the existing bee-line wilds check-in + the 3
  // rowanSlice day-1 pool topics (Seasons That Live C-02 tail registration).
  assert.equal(rowanDaily.length, 6);
  assert.ok(rowanDaily.some((t) => t.id === 'daily_rowan_blossom_ledger'));
  assert.ok(rowanDaily.some((t) => t.id === 'daily_rowan_crabapple_boughs'));

  const world = createResidentSliceWorld('rowan', 'spring', 'sunlit');
  const first = buildResidentDialogue('rowan', world, 'afternoon');
  assert.equal(first.topicId, 'daily_rowan_blossom_ledger');
  assert.ok(first.nodes[first.currentNodeId].text.includes('crabapples'));

  world.lastTopicByResident.rowan = first.topicId;
  world.topicHistory[`rowan:${first.topicId}`] = {
    seenCount: 1,
    lastSeenDay: world.day,
    lastSeenPhase: 'afternoon',
    chosenChoiceIds: [],
  };

  const second = buildResidentDialogue('rowan', world, 'afternoon');
  assert.equal(second.topicId, 'daily_rowan_crabapple_boughs');
});

test('C-02: four-season everyday topics match only their own season and bow to rain', () => {
  const expectedBySeason: Record<SeasonType, string> = {
    spring: 'season_spring_buds',
    summer: 'season_summer_shade',
    autumn: 'season_autumn_harvest',
    winter: 'season_winter_hearths',
  };

  for (const [season, expectedId] of Object.entries(expectedBySeason) as Array<[SeasonType, string]>) {
    const world = createResidentSliceWorld('toby', season, 'sunlit');
    // Spend Toby's daily gossip & personal daily_slice topics today so the seasonal observation surfaces
    for (const key of ['gossip_pip_toby_pond', 'toby:daily_toby_sketch', 'toby:daily_toby_charcoal']) {
      world.topicHistory[key] = {
        seenCount: 1,
        lastSeenDay: world.day,
        lastSeenPhase: 'morning',
        chosenChoiceIds: [],
      };
    }

    const session = buildResidentDialogue('toby', world, 'afternoon');
    assert.equal(
      session.topicId,
      expectedId,
      `Expected ${expectedId} to be selected in sunlit ${season}`,
    );

    for (const [otherSeason, otherId] of Object.entries(expectedBySeason)) {
      if (otherSeason !== season) {
        assert.notEqual(session.topicId, otherId);
      }
    }
  }

  // Light rain preserves weather_rain_reflection priority above seasonal voice
  const rainySummer = createResidentSliceWorld('toby', 'summer', 'light_rain');
  for (const key of ['gossip_pip_toby_pond', 'toby:daily_toby_sketch', 'toby:daily_toby_charcoal']) {
    rainySummer.topicHistory[key] = {
      seenCount: 1,
      lastSeenDay: rainySummer.day,
      lastSeenPhase: 'morning',
      chosenChoiceIds: [],
    };
  }
  const rainSession = buildResidentDialogue('toby', rainySummer, 'afternoon');
  assert.equal(rainSession.topicId, 'weather_rain_reflection');
});
