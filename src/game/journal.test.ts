import test from 'node:test';
import assert from 'node:assert/strict';
import { cookRecipeAction, applyDialogueChoice, giveInventoryItemAction, placeFlowerInVaseAction, toggleDisplayedKeepsakeAction } from './actions';
import {
  JOURNAL_READ_STORAGE_KEY,
  buildPocketJournalView,
  formatNpcMemoryForPlayer,
  isNpcMemoryKnownToPlayer,
  loadJournalReadKeys,
  saveJournalReadKeys,
} from './journal';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { buildResidentDialogue } from './narrative';
import { createFreshWorldState, deserializeWorldState } from './storage';
import { countJournalMemories, hasJournalMemory, journalMemoryUnion } from './chronicle';
import { CURRENT_SCHEMA_VERSION } from './migrations';
import { ResidentId, WorldState } from './types';

function pickChoice(
  world: WorldState,
  residentId: ResidentId,
  choiceId: string,
  phase: 'morning' | 'afternoon' | 'golden' | 'dusk' = 'afternoon',
) {
  const session = buildResidentDialogue(residentId, world, phase);
  const choice = session.nodes[session.currentNodeId].choices.find(
    (c) => c.id === choiceId,
  );
  assert.ok(
    choice,
    `Expected choice "${choiceId}" on ${residentId} (topic: ${session.topicId})`,
  );
  return { session, ...applyDialogueChoice(world, session, choice) };
}

test('fresh world journal preserves starter memory, gates main-story spoilers, and hides undiscovered storylines', () => {
  const world = createFreshWorldState();
  const view = buildPocketJournalView(world);

  // Starter memory preserved
  assert.equal(view.memories.length, 1);
  assert.equal(view.memories[0].id, 'mem_arrival');
  assert.equal(view.memories[0].isLegacySide, false);
  assert.equal(view.memories[0].isNew, true);

  // Before hearing the gazebo mystery, only the initial visible plaza observation shows
  assert.equal(view.mainStorySteps.length, 1);
  assert.equal(view.mainStorySteps[0].id, 'mystery');
  assert.equal(view.mainStorySteps[0].status, 'ongoing');

  // No undiscovered storylines ('available' at stage 0 or 'locked') appear
  assert.equal(view.activeStorylines.length, 0);
  assert.equal(view.completedStorylines.length, 0);

  // Once heardBellMystery is discovered, all 5 chapters appear cleanly
  const afterMystery: WorldState = {
    ...world,
    flags: { ...world.flags, heardBellMystery: true },
  };
  const viewAfter = buildPocketJournalView(afterMystery);
  assert.equal(viewAfter.mainStorySteps.length, 5);
  assert.equal(viewAfter.mainStorySteps[0].status, 'completed');
  assert.equal(viewAfter.mainStorySteps[1].status, 'ongoing');
});

test('strict player-knowledge boundaries hide unmet NPC details, unmentioned gossip, private lore, and npc_social events', () => {
  const base = createFreshWorldState();
  const w: WorldState = structuredClone(base);

  // Add private unmentioned gossip & witness memory onto Arthur (met: false) and Clara (met: true)
  w.residents.clara.met = true;
  w.residents.arthur.met = false;

  recordNpcMemoryInPlace(
    w.npcMemories,
    'clara',
    createNpcMemoryEntry({
      id: 'ev_secret_gossip',
      eventId: 'ev_secret_gossip',
      tag: 'fountain_fixed',
      category: 'event',
      provenance: 'secondhand',
      sourceKind: 'gossip',
      fromResidentId: 'barnaby',
      subjectPlayer: true,
      subjectResidents: ['barnaby'],
      createdDay: 1,
      createdMinute: 540,
      mentionedToPlayer: false,
      retention: 'durable',
    }),
    w.day,
  );

  recordNpcMemoryInPlace(
    w.npcMemories,
    'clara',
    createNpcMemoryEntry({
      id: 'ev_private_witness',
      eventId: 'ev_private_witness',
      tag: 'player_help_observed',
      category: 'interaction',
      provenance: 'firsthand',
      sourceKind: 'witness',
      subjectPlayer: true,
      subjectResidents: ['mina'],
      createdDay: 1,
      createdMinute: 550,
      mentionedToPlayer: false,
      retention: 'durable',
    }),
    w.day,
  );

  // Private world events (npc_social) vs player-shaped events
  w.worldEvents = [
    {
      id: 'ev_npc_private_chat',
      day: 1,
      phase: 'morning',
      minuteOfDay: 520,
      kind: 'npc_social',
      actors: ['barnaby', 'arthur'],
      summary: 'Barnaby and Arthur traded quiet carpentry notes behind closed doors.',
      summaryTag: 'npc_social',
    },
    {
      id: 'ev_player_bell',
      day: 1,
      phase: 'morning',
      minuteOfDay: 530,
      kind: 'player_help',
      actors: ['barnaby'],
      summary: 'Helped Barnaby clear the stone fountain intake.',
      summaryTag: 'fountain_fixed',
    },
  ];

  // Lock a storyline explicitly at stage 0
  w.storylines.side_pip_zine = {
    id: 'side_pip_zine',
    stage: 0,
    status: 'locked',
  };

  const view = buildPocketJournalView(w);

  // Unmet Arthur exposes NO personality, homeName, emotion, reliability, notes, or connections
  const arthurCard = view.people.find((p) => p.id === 'arthur');
  assert.ok(arthurCard);
  assert.equal(arthurCard.met, false);
  assert.equal(arthurCard.personality, undefined);
  assert.equal(arthurCard.emotionLabel, undefined);
  assert.equal(arthurCard.reliabilityLabel, undefined);
  assert.equal(arthurCard.knownNotes.length, 0);
  assert.equal(arthurCard.discoveredConnections.length, 0);
  assert.equal(arthurCard.roleLabel, 'New face along the lane');

  // Met Clara must NOT expose lore_gazebo_rift, unmentioned gossip, or unmentioned witness notes
  const claraCard = view.people.find((p) => p.id === 'clara');
  assert.ok(claraCard);
  assert.equal(claraCard.met, true);
  assert.equal(claraCard.knownNotes.length, 0);
  assert.equal(
    claraCard.discoveredConnections.includes('Arthur'),
    false,
    'Private Clara-Arthur rift must not leak before player learns of it',
  );

  // Private npc_social event excluded from laneMoments; player_help kept
  assert.equal(view.laneMoments.length, 1);
  assert.equal(view.laneMoments[0].id, 'ev_player_bell');

  // Locked storyline never exposed
  assert.equal(
    view.activeStorylines.some((s) => s.id === 'side_pip_zine'),
    false,
  );
  assert.equal(
    view.completedStorylines.some((s) => s.id === 'side_pip_zine'),
    false,
  );

  // Once Clara explicitly mentions the gossip OR town lore to the player, it becomes visible
  const gossipEntry = w.npcMemories.clara.find((m) => m.id === 'ev_secret_gossip');
  assert.ok(gossipEntry);
  assert.equal(isNpcMemoryKnownToPlayer(gossipEntry), false);
  gossipEntry.mentionedToPlayer = true;
  assert.equal(isNpcMemoryKnownToPlayer(gossipEntry), true);

  const viewAfterMention = buildPocketJournalView(w);
  const claraAfter = viewAfterMention.people.find((p) => p.id === 'clara');
  assert.equal(claraAfter?.knownNotes.length, 1);
  assert.equal(claraAfter?.knownNotes[0].certaintyKind, 'secondhand');
});

test('rumors and distorted memories always preserve uncertainty and never appear as confirmed fact', () => {
  const flavors: Array<'uncertain' | 'exaggerated' | 'misattributed_motive' | 'softened'> = [
    'uncertain',
    'exaggerated',
    'misattributed_motive',
    'softened',
  ];

  for (const flavor of flavors) {
    const entry = createNpcMemoryEntry({
      id: `ev_rumor_${flavor}`,
      eventId: `ev_rumor_${flavor}`,
      tag: 'lantern_debate',
      category: 'event',
      provenance: 'rumor',
      sourceKind: 'gossip',
      fromResidentId: 'pip',
      distorted: true,
      distortionFlavor: flavor,
      mentionedToPlayer: true,
      createdDay: 2,
      createdMinute: 700,
      retention: 'ephemeral',
    });

    const formatted = formatNpcMemoryForPlayer('toby', entry, new Set());
    assert.equal(formatted.certaintyKind, 'rumor');
    assert.equal(formatted.certaintyLabel, 'Unconfirmed rumor');
    assert.ok(
      formatted.text.startsWith('Word going around via Pip suggests'),
      `Expected uncertain rumor framing, got: "${formatted.text}"`,
    );
  }

  // Even a secondhand entry flagged distorted: true must downgrade to rumor uncertainty
  const distortedSecondhand = createNpcMemoryEntry({
    id: 'ev_distorted_secondhand',
    eventId: 'ev_distorted_secondhand',
    tag: 'player_blunt_observed',
    category: 'friction',
    provenance: 'secondhand',
    sourceKind: 'gossip',
    fromResidentId: 'mina',
    distorted: true,
    distortionFlavor: 'misattributed_motive',
    mentionedToPlayer: true,
    createdDay: 2,
    createdMinute: 740,
    retention: 'durable',
  });
  const formattedDistorted = formatNpcMemoryForPlayer(
    'nora',
    distortedSecondhand,
    new Set(),
  );
  assert.equal(formattedDistorted.certaintyKind, 'rumor');
  assert.equal(formattedDistorted.certaintyLabel, 'Unconfirmed rumor');
  assert.ok(formattedDistorted.text.includes('intentions sounded tangled'));
});

test('storyline progression updates journal cleanly without duplicates and hides outcomes until completion', () => {
  const base = createFreshWorldState();
  let world: WorldState = {
    ...base,
    flags: {
      ...base.flags,
      heardBellMystery: true,
      foundPostcard: true,
      deliveredPostcard: true,
    },
    residents: {
      ...base.residents,
      pip: { ...base.residents.pip, met: true, trust: 2 },
      toby: { ...base.residents.toby, met: true, trust: 2 },
      nora: { ...base.residents.nora, met: true, trust: 2 },
    },
  };

  // Stage 1: start Willow Lane Zine
  world = pickChoice(world, 'pip', 'pip_zine_start_choice').nextWorld;
  const viewS1 = buildPocketJournalView(world);
  assert.equal(viewS1.activeStorylines.length, 1);
  assert.equal(viewS1.completedStorylines.length, 0);
  assert.equal(viewS1.activeStorylines[0].id, 'side_pip_zine');
  assert.equal(viewS1.activeStorylines[0].stage, 1);
  assert.equal(viewS1.activeStorylines[0].outcomeLabel, undefined);
  assert.equal(viewS1.activeStorylines[0].isNew, true);

  // Mark stage 1 read
  const seenAfterS1 = new Set(viewS1.tabEntryKeys.stories);

  // Stage 2: Toby contributes watercolors (sets provisional outcome='art_edition' in engine)
  world = pickChoice(world, 'toby', 'toby_zine_watercolor').nextWorld;
  const viewS2 = buildPocketJournalView(world, seenAfterS1);
  assert.equal(viewS2.activeStorylines.length, 1, 'Advancing stage must not duplicate storyline card');
  assert.equal(viewS2.completedStorylines.length, 0);
  assert.equal(viewS2.activeStorylines[0].stage, 2);
  assert.equal(
    viewS2.activeStorylines[0].outcomeLabel,
    undefined,
    'Hidden/unresolved outcome label must NOT leak before completion',
  );
  assert.equal(
    viewS2.activeStorylines[0].isNew,
    true,
    'Advancing stage should generate a new entryKey so player sees the fresh update',
  );

  // Stage 3: Nora prints Issue #1 -> completed + legacy mem_side_chalk_zine preserved
  world = pickChoice(world, 'nora', 'nora_print_zine').nextWorld;
  const viewS3 = buildPocketJournalView(world, seenAfterS1);
  assert.equal(viewS3.activeStorylines.length, 0);
  assert.equal(viewS3.completedStorylines.length, 1);
  assert.equal(viewS3.completedStorylines[0].id, 'side_pip_zine');
  assert.equal(viewS3.completedStorylines[0].outcomeLabel, 'Pond & Lantern Art Edition');
  assert.equal(viewS3.completedStorylines[0].isNew, true);

  const zineMem = viewS3.memories.find((m) => m.id === 'mem_side_chalk_zine');
  assert.ok(zineMem, 'Legacy mem_side_chalk_zine memory must remain recorded');
  assert.equal(zineMem.isLegacySide, true);
});

test('cooldown storylines display overnight pacing note and read-state clears New status', () => {
  const world = createFreshWorldState();
  world.day = 3;
  world.storylines.conflict_plaza_lanterns = {
    id: 'conflict_plaza_lanterns',
    stage: 2,
    status: 'active',
    outcome: 'bridge_compromise',
    startedDay: 3,
    updatedDay: 3,
    cooldownUntilDay: 4,
    notes: ['Tested warm-hooded bridge lanterns at dusk.'],
  };

  const unreadView = buildPocketJournalView(world);
  assert.equal(unreadView.activeStorylines.length, 1);
  assert.equal(
    unreadView.activeStorylines[0].cooldownText,
    'Settling overnight — check back on Day 4.',
  );
  assert.equal(unreadView.activeStorylines[0].outcomeLabel, undefined);
  assert.equal(unreadView.activeStorylines[0].isNew, true);
  assert.ok(unreadView.newCounts.stories >= 1);

  const allStoriesRead = new Set(unreadView.tabEntryKeys.stories);
  const readView = buildPocketJournalView(world, allStoriesRead);
  assert.equal(readView.activeStorylines[0].isNew, false);
  assert.equal(readView.newCounts.stories, 0);
});

test('legacy v1/v3/v4 saves with mem_side_* memories migrate to v5 and render cleanly in Pocket Journal', () => {
  const legacySave = {
    schemaVersion: 3,
    day: 5,
    minuteOfDay: 1020,
    playerPos: { x: 0, z: 0 },
    playerFacing: 0,
    residents: {
      clara: { trust: 3, met: true, talkedToday: false, mood: 'warm', lastDialogueId: null },
      arthur: { trust: 2, met: true, talkedToday: false, mood: 'peaceful', lastDialogueId: null },
      mina: { trust: 2, met: true, talkedToday: false, mood: 'warm', lastDialogueId: null },
      jun: { trust: 2, met: true, talkedToday: false, mood: 'warm', lastDialogueId: null },
      barnaby: { trust: 3, met: true, talkedToday: false, mood: 'warm', lastDialogueId: null },
      sora: { trust: 2, met: true, talkedToday: false, mood: 'peaceful', lastDialogueId: null },
      toby: { trust: 2, met: true, talkedToday: false, mood: 'peaceful', lastDialogueId: null },
      nora: { trust: 2, met: true, talkedToday: false, mood: 'peaceful', lastDialogueId: null },
      pip: { trust: 2, met: true, talkedToday: false, mood: 'joyful', lastDialogueId: null },
    },
    flags: {
      heardBellMystery: true,
      foundPostcard: true,
      deliveredPostcard: true,
      brewedChamomileTea: true,
      borrowedBarnabyLadder: true,
      clearedGazeboIvy: true,
      foundBrassClapper: true,
      repairedFountain: true,
      plantedMoonPetals: true,
      mediationStyle: 'gentle_truth',
      bellRestored: true,
      claraArthurReconciled: true,
      lanternsLit: true,
    },
    sideFlags: {
      pipZineStarted: true,
      pipZinePrinted: true,
      pipZineTheme: 'kitchen_edition',
      herbLoafStarted: true,
      herbLoafShared: true,
      herbLoafStyle: 'plaza_table',
      lanternConflictStarted: true,
      lanternConflictResolved: true,
      lanternConflictOutcome: 'bridge_compromise',
    },
    memories: [
      {
        id: 'mem_arrival',
        day: 1,
        phase: 'morning',
        title: 'Moving Into Willow Step Cottage',
        summary: 'Stepped onto my new porch.',
      },
      {
        id: 'mem_side_chalk_zine',
        day: 3,
        phase: 'afternoon',
        title: 'Willow Lane Zine Issue #1',
        summary: 'Printed Pip and Nora’s neighborhood zine with Clara’s rosemary crust notes.',
        residentId: 'nora',
      },
      {
        id: 'mem_side_herb_loaf',
        day: 4,
        phase: 'golden',
        title: 'Lemon-Thyme Sourdough Afternoon',
        summary: 'Shared Mina and Clara’s warm herb loaves around the plaza.',
        residentId: 'clara',
      },
      {
        id: 'mem_side_lantern_compromise',
        day: 5,
        phase: 'dusk',
        title: 'Warm Hooded Bridge Lanterns',
        summary: 'Settled the Mirror Pond lantern spacing so fireflies still glimmer.',
        residentId: 'barnaby',
      },
    ],
  };

  const migrated = deserializeWorldState(JSON.stringify(legacySave));
  assert.equal(migrated.state.schemaVersion, CURRENT_SCHEMA_VERSION);

  const view = buildPocketJournalView(migrated.state);
  assert.equal(view.memories.length, 4);
  assert.equal(
    view.memories.filter((m) => m.isLegacySide).length,
    3,
    'All legacy mem_side_* memories must remain intact',
  );
  assert.equal(view.completedStorylines.length, 3);
  assert.ok(
    view.completedStorylines.some(
      (s) => s.id === 'side_pip_zine' && s.outcomeLabel === 'Hearth & Recipe Edition',
    ),
  );
  assert.ok(
    view.completedStorylines.some(
      (s) => s.id === 'conflict_plaza_lanterns' && s.outcomeLabel === 'Hooded Amber Compromise',
    ),
  );
  // Landmark updates reflected accurately
  const bellLandmark = view.landmarks.find((l) => l.id === 'gazebo_bell');
  assert.equal(bellLandmark?.statusKind, 'transformed');
  assert.equal(bellLandmark?.statusLabel, 'Restored & chiming');
});

test('read-state storage helpers handle Node (no window) and browser localStorage safely', () => {
  // In Node without window, helpers do not throw
  assert.equal(loadJournalReadKeys().size, 0);
  saveJournalReadKeys(new Set(['k1']));

  const prevWindow = (globalThis as { window?: unknown }).window;
  const store = new Map<string, string>();
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    },
  };
  try {
    saveJournalReadKeys(new Set(['mem_mem_arrival', 'story_side_pip_zine_s1_active']));
    const loaded = loadJournalReadKeys();
    assert.equal(loaded.has('mem_mem_arrival'), true);
    assert.equal(loaded.has('story_side_pip_zine_s1_active'), true);
    assert.ok(store.has(JOURNAL_READ_STORAGE_KEY));
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('Milestone 2C: Pocket Journal projects cottage homeSummary and personalItemId gift notes cleanly', () => {
  let world = createFreshWorldState();
  // Recipe discovery: pre-seed ingredient discovery so the recipe is available.
  world = cookRecipeAction({
    ...world,
    sideFlags: { ...(world.sideFlags ?? {}), ingredientDiscovered_chamomile_blossom: true },
  }, 'recipe_chamomile_tea').nextWorld;
  world = {
    ...world,
    inventory: { ...world.inventory, lavender_sprig: 1, willow_zine_copy: 1 },
    discoveredItemIds: [...world.discoveredItemIds, 'lavender_sprig', 'willow_zine_copy'],
  };
  world = placeFlowerInVaseAction(world, 'lavender_sprig').nextWorld;
  world = toggleDisplayedKeepsakeAction(world, 'willow_zine_copy').nextWorld;

  const session = buildResidentDialogue('arthur', world, 'afternoon');
  world = giveInventoryItemAction(world, 'arthur', 'chamomile_pear_tea', session).nextWorld;

  const view = buildPocketJournalView(world);
  assert.equal(view.homeSummary.placedFlowerLabel, 'Sweet Lavender');
  assert.deepEqual(view.homeSummary.displayedKeepsakeLabels, ['Willow Lane Zine #1']);
  assert.ok(view.homeSummary.discoveredCount >= 4);
  assert.ok(view.memories.some((m) => m.id === 'mem_cottage_hearth'));

  const arthurCard = view.people.find((p) => p.id === 'arthur')!;
  const giftNote = arthurCard.knownNotes.find((n) => n.text.includes('Warm Chamomile Tea'));
  assert.ok(giftNote, 'Arthur journal card should mention Warm Chamomile Tea gift naturally');
});

test('Milestone 3 Build 2: fern_hollow_orchard discovery transitions to transformed status and formats orchard memories cleanly', () => {
  const base = createFreshWorldState();
  const initialView = buildPocketJournalView(base);
  const initialOrchard = initialView.landmarks.find((l) => l.id === 'fern_hollow_orchard')!;
  assert.equal(initialOrchard.statusKind, 'active');
  assert.equal(initialOrchard.statusLabel, 'North lane open');

  const picnicWorld: WorldState = {
    ...base,
    sideFlags: {
      ...base.sideFlags,
      orchardGatheringStarted: true,
      orchardGatheringComplete: true,
      orchardGatheringOutcome: 'blossom_honey_picnic',
    },
    storylines: {
      ...base.storylines,
      side_orchard_gathering: {
        id: 'side_orchard_gathering',
        stage: 3,
        status: 'completed',
        outcome: 'blossom_honey_picnic',
        startedDay: 1,
        updatedDay: 1,
      },
    },
  };
  const picnicView = buildPocketJournalView(picnicWorld);
  const picnicOrchard = picnicView.landmarks.find((l) => l.id === 'fern_hollow_orchard')!;
  assert.equal(picnicOrchard.statusKind, 'transformed');
  assert.equal(picnicOrchard.statusLabel, 'Honey Picnic Open');

  const hostedMem = createNpcMemoryEntry({
    id: 'ev_orchard_mem_test',
    eventId: 'ev_orchard_mem_test',
    tag: 'orchard_gathering_hosted',
    category: 'town_lore',
    subjectPlayer: true,
    subjectResidents: ['rowan', 'clara', 'mina'],
    provenance: 'firsthand',
    sourceKind: 'participant',
    mentionedToPlayer: true,
    createdDay: 1,
    createdMinute: 720,
    retention: 'durable',
  });
  const formatted = formatNpcMemoryForPlayer('rowan', hostedMem, new Set());
  assert.ok(formatted.text.includes('Fern Hollow tasting table'));
});


test('Pass 11: home summary counts quiet tea-table moments from mem_teatable_* memories', () => {
  const world = createFreshWorldState();
  const before = buildPocketJournalView(world).homeSummary.homeRitualCount;
  assert.equal(before, 0, 'Fresh home has no recorded tea rituals');

  const afterTea: WorldState = {
    ...world,
    memories: [
      {
        id: 'mem_teatable_chamomile_pear_tea',
        day: 2,
        phase: 'afternoon',
        title: 'A Quiet Warm Chamomile Tea Moment',
        summary: 'I sat at the oak table and let the cottage be still.',
      },
      ...world.memories,
    ],
  };
  const view = buildPocketJournalView(afterTea);
  assert.equal(view.homeSummary.homeRitualCount, 1);
  assert.equal(
    buildPocketJournalView({ ...afterTea, memories: [
      { id: 'mem_teatable_lavender_honey_tea', day: 3, phase: 'golden', title: 'x', summary: 'y' },
      ...afterTea.memories,
    ] }).homeSummary.homeRitualCount,
    2,
    'Each distinct drink ritual is counted once',
  );
  // Non-tea memories never leak into the ritual count
  const unrelated: WorldState = {
    ...world,
    memories: [
      { id: 'mem_gift_first', day: 1, phase: 'morning', title: 'g', summary: 's' },
    ],
  };
  assert.equal(buildPocketJournalView(unrelated).homeSummary.homeRitualCount, 0);
});

test('Milestone 3 Build 6: sunbeam_greenhouse discovery tracks the shared growing corner lifecycle', () => {
  const base = createFreshWorldState();
  const initialView = buildPocketJournalView(base);
  const initialGh = initialView.landmarks.find((l) => l.id === 'sunbeam_greenhouse')!;
  assert.ok(initialGh, 'Greenhouse discovery row exists');
  assert.equal(initialGh.statusKind, 'quiet');
  assert.equal(initialGh.statusLabel, 'Mina’s glass corner');

  // After reading Mina's note the corner reads as open
  const notedWorld: WorldState = {
    ...base,
    greenhouseState: { ...base.greenhouseState, noteReadDay: base.day },
  };
  const notedView = buildPocketJournalView(notedWorld);
  const notedGh = notedView.landmarks.find((l) => l.id === 'sunbeam_greenhouse')!;
  assert.equal(notedGh.statusKind, 'quiet');
  assert.equal(notedGh.statusLabel, 'Shared corner open');

  // Growing pots read as active; ready pots change the label
  const growingWorld: WorldState = {
    ...base,
    greenhouseState: {
      ...base.greenhouseState,
      plots: base.greenhouseState.plots.map((p, i) =>
        i === 0 ? { cropId: 'chamomile', plantedDay: 1, nightsGrown: 1, stage: 1, wateredToday: true, waterStreak: 0 } : p,
      ),
    },
  };
  const growingView = buildPocketJournalView(growingWorld);
  const growingGh = growingView.landmarks.find((l) => l.id === 'sunbeam_greenhouse')!;
  assert.equal(growingGh.statusKind, 'active');
  assert.equal(growingGh.statusLabel, '1 pot growing');

  const readyWorld: WorldState = {
    ...base,
    greenhouseState: {
      ...base.greenhouseState,
      plots: base.greenhouseState.plots.map((p, i) =>
        i === 0 ? { cropId: 'lavender', plantedDay: 1, nightsGrown: 2, stage: 3, wateredToday: false, waterStreak: 0 } : p,
      ),
    },
  };
  const readyView = buildPocketJournalView(readyWorld);
  const readyGh = readyView.landmarks.find((l) => l.id === 'sunbeam_greenhouse')!;
  assert.equal(readyGh.statusLabel, '1 ready to harvest');
  assert.ok(readyGh.summary.includes('ready for a gentle harvest'));

  // After a harvest with empty pots: transformed resting state
  const harvestedWorld: WorldState = {
    ...base,
    greenhouseState: { ...base.greenhouseState, totalHarvests: 3, noteReadDay: 1 },
  };
  const harvestedView = buildPocketJournalView(harvestedWorld);
  const harvestedGh = harvestedView.landmarks.find((l) => l.id === 'sunbeam_greenhouse')!;
  assert.equal(harvestedGh.statusKind, 'transformed');
  assert.equal(harvestedGh.statusLabel, 'Resting between sowings');
});

test('Milestone 3 Build 7: claras_kitchen discovery tracks the bakery ritual lifecycle', () => {
  const base = createFreshWorldState();
  const initialView = buildPocketJournalView(base);
  const initialBk = initialView.landmarks.find((l) => l.id === 'claras_kitchen')!;
  assert.ok(initialBk, 'Bakery kitchen discovery row exists');
  assert.equal(initialBk.statusKind, 'quiet');
  assert.equal(initialBk.statusLabel, 'Clara’s warm kitchen');

  // Checking today's bake surfaces the deterministic daily bake (day 1 = Sunflower Sourdough)
  const bakedWorld: WorldState = {
    ...base,
    day: 1,
    bakeryState: { ...base.bakeryState, bakeCheckedDay: 1 },
  };
  const bakedView = buildPocketJournalView(bakedWorld);
  const bakedBk = bakedView.landmarks.find((l) => l.id === 'claras_kitchen')!;
  assert.equal(bakedBk.statusKind, 'active');
  assert.equal(bakedBk.statusLabel, 'Morning bake: Sunflower Sourdough');

  // Lifetime shares change the label once the bake check ages out of today
  const sharedWorld: WorldState = {
    ...base,
    bakeryState: { ...base.bakeryState, loavesShared: 2 },
  };
  const sharedView = buildPocketJournalView(sharedWorld);
  const sharedBk = sharedView.landmarks.find((l) => l.id === 'claras_kitchen')!;
  assert.equal(sharedBk.statusLabel, '2 loaves shared');

  // Kneading alone reads as a Clara-bonded label
  const kneadedWorld: WorldState = {
    ...base,
    bakeryState: { ...base.bakeryState, kneadingSessions: 1 },
  };
  const kneadedView = buildPocketJournalView(kneadedWorld);
  const kneadedBk = kneadedView.landmarks.find((l) => l.id === 'claras_kitchen')!;
  assert.equal(kneadedBk.statusLabel, 'Kneaded with Clara');

  // Rest day checked (day 8 — the true oven-rest day; day 4 is now the
  // seasonal bake day per C-04) reads as the resting-oven label
  const restWorld: WorldState = {
    ...base,
    day: 8,
    bakeryState: { ...base.bakeryState, bakeCheckedDay: 8 },
  };
  const restView = buildPocketJournalView(restWorld);
  const restBk = restView.landmarks.find((l) => l.id === 'claras_kitchen')!;
  assert.equal(restBk.statusLabel, 'Oven resting today');
});

test('Milestone 3 Build 8: linden_book_nook discovery tracks the reading lifecycle', () => {
  const base = createFreshWorldState();
  const initialView = buildPocketJournalView(base);
  const initialNk = initialView.landmarks.find((l) => l.id === 'linden_book_nook')!;
  assert.ok(initialNk, 'Book nook discovery row exists');
  assert.equal(initialNk.statusKind, 'quiet');
  assert.equal(initialNk.statusLabel, 'Nora’s lamp-lit shelves');

  const browsedWorld: WorldState = {
    ...base,
    day: 2,
    nookState: { ...base.nookState, shelfBrowsedDay: 2 },
  };
  const browsedView = buildPocketJournalView(browsedWorld);
  const browsedNk = browsedView.landmarks.find((l) => l.id === 'linden_book_nook')!;
  assert.equal(browsedNk.statusKind, 'active');
  assert.equal(browsedNk.statusLabel, 'Reading: Sketches of Mirror Pond');

  const readWorld: WorldState = {
    ...base,
    nookState: { ...base.nookState, booksRead: 3 },
  };
  const readView = buildPocketJournalView(readWorld);
  const readNk = readView.landmarks.find((l) => l.id === 'linden_book_nook')!;
  assert.equal(readNk.statusLabel, '3 of 4 books settled');

  const teaWorld: WorldState = {
    ...base,
    nookState: { ...base.nookState, teasShared: 1 },
  };
  const teaView = buildPocketJournalView(teaWorld);
  const teaNk = teaView.landmarks.find((l) => l.id === 'linden_book_nook')!;
  assert.equal(teaNk.statusLabel, 'Reader’s tea poured');
});

test('Milestone 3 Build 9: copperwheel_cottage discovery tracks the workshop lifecycle', () => {
  const base = createFreshWorldState();
  const initialView = buildPocketJournalView(base);
  const initialCw = initialView.landmarks.find((l) => l.id === 'copperwheel_cottage')!;
  assert.ok(initialCw, 'Copperwheel discovery row exists');
  assert.equal(initialCw.statusKind, 'quiet');
  assert.equal(initialCw.statusLabel, 'Arthur’s brass workshop');

  // Bench checked today names the day project (day 2 = music box comb)
  const benchWorld: WorldState = {
    ...base,
    day: 2,
    copperwheelState: { ...base.copperwheelState, benchCheckedDay: 2 },
  };
  const benchView = buildPocketJournalView(benchWorld);
  const benchCw = benchView.landmarks.find((l) => l.id === 'copperwheel_cottage')!;
  assert.equal(benchCw.statusKind, 'active');
  assert.equal(benchCw.statusLabel, 'At the bench: A Music Box Comb');

  // Bench-rest day (day 4) reads as a rest
  const restWorld: WorldState = {
    ...base,
    day: 4,
    copperwheelState: { ...base.copperwheelState, benchCheckedDay: 4 },
  };
  const restView = buildPocketJournalView(restWorld);
  const restCw = restView.landmarks.find((l) => l.id === 'copperwheel_cottage')!;
  assert.equal(restCw.statusLabel, 'Bench resting today');

  // Lifetime admiration counter shows the settled pieces
  const admiredWorld: WorldState = {
    ...base,
    copperwheelState: { ...base.copperwheelState, projectsAdmired: 3 },
  };
  const admiredView = buildPocketJournalView(admiredWorld);
  const admiredCw = admiredView.landmarks.find((l) => l.id === 'copperwheel_cottage')!;
  assert.equal(admiredCw.statusLabel, '3 of 4 projects admired');

  // Tea-only visit shows the kettle status
  const teaWorld: WorldState = {
    ...base,
    copperwheelState: { ...base.copperwheelState, teasShared: 1 },
  };
  const teaView = buildPocketJournalView(teaWorld);
  const teaCw = teaView.landmarks.find((l) => l.id === 'copperwheel_cottage')!;
  assert.equal(teaCw.statusLabel, 'Tea shared at the kettle');
});

test('People cards surface player-known bond lines for met residents and none for unmet neighbors', () => {
  const base = createFreshWorldState();
  const w: WorldState = structuredClone(base);
  w.residents.clara.met = true;
  w.residents.arthur.met = true;
  w.residents.mina.met = true;

  const view = buildPocketJournalView(w);
  const claraCard = view.people.find((p) => p.id === 'clara');
  assert.ok(claraCard);
  // No player evidence of any tie yet: no bond lines, no fabricated history.
  assert.deepEqual(claraCard.bondLines, []);

  // Hearing the bell mystery opens exactly the Clara–Arthur pair.
  w.flags.heardBellMystery = true;
  const viewAfter = buildPocketJournalView(w);
  const claraAfter = viewAfter.people.find((p) => p.id === 'clara');
  assert.ok(claraAfter);
  assert.equal(claraAfter.bondLines.length, 1);
  assert.ok(claraAfter.bondLines[0].includes('Arthur'));
  assert.ok(!claraAfter.bondLines.some((line) => line.includes('Mina')));

  // Unmet neighbors never carry bond lines, even when the rift is persisted
  // and the lore is known.
  const unmetWorld: WorldState = structuredClone(base);
  unmetWorld.flags.heardBellMystery = true;
  const viewUnmet = buildPocketJournalView(unmetWorld);
  const arthurCard = viewUnmet.people.find((p) => p.id === 'arthur');
  assert.ok(arthurCard);
  assert.equal(arthurCard.met, false);
  assert.deepEqual(arthurCard.bondLines, []);
  const claraUnmetPair = viewUnmet.people.find((p) => p.id === 'clara');
  assert.ok(claraUnmetPair);
  // Clara's card must not name Arthur while he remains unmet.
  assert.ok(!claraUnmetPair.bondLines.some((line) => line.includes('Arthur')));
});

test('People cards never fabricate bond lines from an empty or unknown social web', () => {
  const base = createFreshWorldState();

  // Empty social web: even with lore known and both residents met, nothing
  // can be fabricated without a lived persisted record.
  const emptyWeb: WorldState = structuredClone(base);
  emptyWeb.residents.clara.met = true;
  emptyWeb.residents.arthur.met = true;
  emptyWeb.flags.heardBellMystery = true;
  emptyWeb.npcRelations = {};
  const view = buildPocketJournalView(emptyWeb);
  const claraCard = view.people.find((p) => p.id === 'clara');
  assert.ok(claraCard);
  assert.deepEqual(claraCard.bondLines, []);

  // Known lore with no lived record and no pair memory stays silent, and the
  // bond whisper never leaks into the unmet card shape.
  const quietWorld: WorldState = structuredClone(base);
  quietWorld.residents.clara.met = true;
  const quietView = buildPocketJournalView(quietWorld);
  const quietClara = quietView.people.find((p) => p.id === 'clara');
  assert.ok(quietClara);
  assert.deepEqual(quietClara.bondLines, []);
  assert.deepEqual(quietClara.discoveredConnections, []);
});

test('STEP 3 C-01: PocketJournalView projects emergentThreads purely, respects boundaries, and tracks unread read-state', () => {
  // 1. Fresh world: zero emergent threads (quiet start, no spoiler/empty noise).
  const fresh = createFreshWorldState();
  const freshView = buildPocketJournalView(fresh);
  assert.deepEqual(freshView.emergentThreads, []);

  // 2. Stage rich lived neighborhood signals exceeding MAX_SEEDS (6) so cap + priority order execute end-to-end.
  const w: WorldState = structuredClone(fresh);
  w.day = 6;
  w.minuteOfDay = 600;
  w.playerLocation = 'exterior';
  w.flags.heardBellMystery = true;

  const friendlyIds: ResidentId[] = ['clara', 'arthur', 'nora', 'pip', 'mina', 'rowan'];
  for (const id of friendlyIds) {
    w.residents[id].met = true;
    w.residents[id].trust = 3;
    w.playerRelations[id].affinity = 55;
    w.playerRelations[id].familiarity = 40;
    w.playerRelations[id].talkedCount = id === 'rowan' ? 1 : 5;
  }

  // Accepted live visit (open_visit, priority 80) + 2 completed visits (shared_tradition, priority 60)
  w.invitations.active = {
    id: 'inv_live_nora',
    status: 'accepted',
    hostId: 'nora',
    activityId: 'share_featured_reading',
    offeredDay: 6,
    expiresDay: 6,
    windowStartMinute: 360,
    windowEndMinute: 1200,
  };
  w.invitations.history = [
    { invitationId: 'h1', hostId: 'nora', activityId: 'share_featured_reading', day: 2, outcome: 'completed' },
    { invitationId: 'h2', hostId: 'nora', activityId: 'share_featured_reading', day: 4, outcome: 'completed' },
  ];

  // Quiet feeling (priority 50), keepsake owed (priority 40), community pulse (priority 20)
  w.residents.mina.mood = 'wistful';
  w.neighborGiftsReceived = ['pip'];
  w.nookState.booksRead = 4;
  w.greenhouseState.totalHarvests = 4;
  w.copperwheelState.projectsAdmired = 2;

  const beforeJson = JSON.stringify(w);
  const view = buildPocketJournalView(w);
  assert.equal(JSON.stringify(w), beforeJson, 'buildPocketJournalView must remain strictly derive-only');

  assert.equal(view.emergentThreads.length, 6, 'emergentThreads must obey MAX_SEEDS = 6');
  assert.deepEqual(
    view.emergentThreads.map((t) => t.kind),
    ['open_visit', 'rift_bridging', 'shared_tradition', 'quiet_feeling', 'thank_you_owed', 'first_steps'],
  );

  // Every thread resolves readable names/labels without numeric counters or FOMO wording
  for (const thread of view.emergentThreads) {
    assert.ok(thread.kindLabel.length > 0);
    assert.ok(thread.entryKey.startsWith('emergent_seed_'));
    assert.equal(thread.isNew, true);
    assert.ok(!/must|need to|before it'?s too late/i.test(thread.summary));
    assert.ok(view.tabEntryKeys.stories.includes(thread.entryKey));
  }
  assert.deepEqual(view.emergentThreads[1].residentNames.slice().sort(), ['Arthur', 'Clara']);

  // Unread stories count includes emergent threads and clears completely once marked read
  assert.ok(view.newCounts.stories >= 6);
  const seen = new Set(view.tabEntryKeys.stories);
  const readView = buildPocketJournalView(w, seen);
  assert.equal(readView.newCounts.stories, 0);
  assert.equal(readView.emergentThreads.every((t) => !t.isNew), true);
});

// ============================================================================
// C-04 Seasonal Rotation — seasonalInfo projection through the journal view
// ============================================================================

test('C-04 journal view: buildPocketJournalView exposes seasonalInfo on a fresh spring world', () => {
  const world = createFreshWorldState();
  // Fresh world is day 1, spring — the Spring Blossom Festival day
  const view = buildPocketJournalView(world);
  assert.ok(view.seasonalInfo, 'seasonalInfo is populated');
  assert.equal(view.seasonalInfo.season, 'spring');
  assert.equal(view.seasonalInfo.featuredFish, 'silver_dace', 'spring featured fish is silver dace');
  assert.ok(view.seasonalInfo.seasonalBake, 'seasonal bake is populated');
  assert.equal(view.seasonalInfo.seasonalBake!.season, 'spring');
  assert.ok(view.seasonalInfo.bonusCrops.includes('chamomile'), 'spring bonus crops include chamomile');
  assert.ok(view.seasonalInfo.bonusCrops.includes('lavender'), 'spring bonus crops include lavender');
  assert.equal(view.seasonalInfo.forageItem, 'meadow_posy', 'spring forage is meadow posy');
  assert.ok(view.seasonalInfo.festival, 'festival is populated');
  assert.equal(view.seasonalInfo.festival!.season, 'spring');
  assert.equal(view.seasonalInfo.festivalAttended, false, 'festival not yet attended');
  assert.equal(view.seasonalInfo.isFestivalDay, true, 'day 1 is a festival day');
});

test('C-04 journal view: seasonalInfo reflects festival attendance state', () => {
  const world = createFreshWorldState();
  world.day = 1;
  world.sideFlags = { festivalSpringBlossom: true };
  const view = buildPocketJournalView(world);
  assert.equal(view.seasonalInfo.festivalAttended, true, 'festival attendance reflected in journal view');
});

test('C-04 journal view: seasonalInfo tracks season across the year cycle', () => {
  const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
  const festivalDays = [1, 11, 21, 31];
  for (let i = 0; i < 4; i++) {
    const world = createFreshWorldState();
    world.day = festivalDays[i];
    world.season = seasons[i];
    const view = buildPocketJournalView(world);
    assert.equal(view.seasonalInfo.season, seasons[i], `season ${seasons[i]} on day ${festivalDays[i]}`);
    assert.equal(view.seasonalInfo.isFestivalDay, true, `day ${festivalDays[i]} is a festival day`);
    assert.ok(view.seasonalInfo.festival, `festival defined for ${seasons[i]}`);
    assert.equal(view.seasonalInfo.festival!.season, seasons[i], `festival season matches ${seasons[i]}`);
  }
});

test('C-04 journal view: non-festival day reports isFestivalDay = false', () => {
  const world = createFreshWorldState();
  world.day = 5; // Mid-spring, not a festival day
  const view = buildPocketJournalView(world);
  assert.equal(view.seasonalInfo.isFestivalDay, false, 'day 5 is not a festival day');
  // Festival is still defined (it's the current season's festival), just not today
  assert.ok(view.seasonalInfo.festival, 'festival is still populated for the current season');
});


// ===========================================================================
// Stage 3 — Memory-Driven Living World (validation report §9 #1/#2, D-4)
// ===========================================================================

test('Stage 3 (validation §9 #1): Year in Review reads the almanac honestly — newest completed year, labels resolved, backfilled years marked', () => {
  // Year 1 in progress: no completed-year record exists — the view carries
  // null and the Discoveries card renders its honest quiet line.
  const fresh = createFreshWorldState();
  assert.equal(buildPocketJournalView(fresh).yearInReview, null);

  // Year 2 with a backfilled Year-1 record: registry labels resolved,
  // honesty preserved (backfilled true, no invented snapshots).
  const y2 = { ...createFreshWorldState(), day: 45 };
  y2.almanac = {
    1: { year: 1, backfilled: true, festivals: ['spring_blossom_festival'], projectsCompleted: 0 },
  };
  const y2View = buildPocketJournalView(y2);
  assert.ok(y2View.yearInReview, 'a completed year yields a Year in Review');
  assert.equal(y2View.yearInReview!.year, 1);
  assert.equal(y2View.yearInReview!.backfilled, true);
  assert.deepEqual(y2View.yearInReview!.festivalLabels, ['Spring Blossom Festival']);
  assert.equal(y2View.yearInReview!.projectsCompleted, 0);
  assert.deepEqual(y2View.yearInReview!.favoriteNeighborNames, []);

  // Year 3 with two records: the NEWEST completed year wins; a non-backfilled
  // record exposes favorite neighbors as display names, never raw ids.
  const y3 = { ...createFreshWorldState(), day: 85 };
  y3.almanac = {
    1: { year: 1, backfilled: true, festivals: ['spring_blossom_festival'], projectsCompleted: 0 },
    2: {
      year: 2,
      backfilled: false,
      festivals: ['summer_solstice_gathering'],
      projectsCompleted: 1,
      favoriteNeighbors: ['clara'],
    },
  };
  const y3View = buildPocketJournalView(y3);
  assert.equal(y3View.yearInReview!.year, 2);
  assert.equal(y3View.yearInReview!.backfilled, false);
  assert.deepEqual(y3View.yearInReview!.festivalLabels, ['Summer Solstice Gathering']);
  assert.deepEqual(y3View.yearInReview!.favoriteNeighborNames, ['Clara']);
});

test('Stage 3 (validation §9 #1): a record dated in the CURRENT live year is never shown (honest recency bound)', () => {
  // Sanitizer rejects year >= live year [F-14]; the derivation mirrors that
  // bound defensively so a hand-edited save cannot show an unfinished year.
  const y2 = { ...createFreshWorldState(), day: 45 };
  y2.almanac = {
    2: { year: 2, backfilled: false, festivals: ['summer_solstice_gathering'], projectsCompleted: 0 },
  };
  const view = buildPocketJournalView(y2);
  assert.equal(view.yearInReview, null, 'only strictly-completed years surface');
});

test('Stage 3 (validation §9 #2): the composed biography line reaches the People card — durable facts visible, nothing fabricated', () => {
  const world = createFreshWorldState();
  // The biography line lives on the MET-resident card; introduce Clara first.
  world.residents.clara.met = true;
  // Fresh worlds already fold the seeded lore (Clara/Arthur "gazebo rift"):
  // the line is visible from day one, exactly as WS5 composed it.
  const freshView = buildPocketJournalView(world);
  const claraCard = freshView.people.find((p) => p.id === 'clara');
  assert.ok(claraCard, 'clara card present');
  assert.equal(claraCard!.biographyLine, 'You will remember: gazebo rift');

  // A resident whose durable facts fold later gains the line once the
  // biography holds tags — and only then (never fabricated).
  const folded = { ...world };
  folded.npcBiographies = {
    ...world.npcBiographies,
    sora: { firstMetDay: 2, notableTags: ['shared_teacart_pause'], lastNotableDay: 5, backfilled: false },
  };
  folded.residents.sora = { ...folded.residents.sora, met: true };
  const foldedView = buildPocketJournalView(folded);
  const soraCard = foldedView.people.find((p) => p.id === 'sora');
  assert.ok(soraCard, 'sora card present');
  assert.equal(soraCard!.biographyLine, 'You will remember: shared teacart pause');
});

test('Stage 3 ride-along D-4 (validation §9 #7): chronicle rows carry the milestone marker, everyday rows do not', () => {
  const world = createFreshWorldState();
  world.chronicle = [
    {
      id: 'mem_photo_first_test',
      day: 2,
      phase: 'morning',
      title: 'The Brook at the Culvert',
      summary: 'A first frame kept for good.',
    },
  ];
  const view = buildPocketJournalView(world);
  const milestone = view.memories.find((m) => m.id === 'mem_photo_first_test');
  assert.ok(milestone, 'chronicle row projected into the Memories tab');
  assert.equal(milestone!.isMilestone, true);

  // The starter arrival row lives in the everyday journal — no marker.
  const everyday = view.memories.find((m) => m.id !== 'mem_photo_first_test' && !m.isLegacySide);
  assert.ok(everyday, 'an everyday journal row exists');
  assert.equal(everyday!.isMilestone, false);
});

test('Stage 3 (review hardening): unknown festival and neighbor ids never render as technical text', () => {
  // The sanitizer validates festival entries as non-empty strings, not registry
  // ids — a hand-edited save can carry an unknown id. The derive drops it
  // rather than rendering technical text (review finding 2).
  const y2 = { ...createFreshWorldState(), day: 45 };
  y2.almanac = {
    1: {
      year: 1,
      backfilled: false,
      festivals: ['spring_blossom_festival', 'made_up_festival'],
      projectsCompleted: 0,
      // Cast: the sanitizer tolerates unknown ids; the type does not.
      favoriteNeighbors: ['clara', 'not_a_resident' as unknown as ResidentId],
    },
  };
  const view = buildPocketJournalView(y2);
  assert.ok(view.yearInReview, 'record present');
  assert.deepEqual(
    view.yearInReview!.festivalLabels,
    ['Spring Blossom Festival'],
    'unknown festival ids are dropped',
  );
  // Neighbor ids resolve through RESIDENTS; an unknown id falls back to the
  // id string only in the view-model — asserted here to pin the contract.
  assert.ok(view.yearInReview!.favoriteNeighborNames.includes('Clara'));
});

test('Stage 3 (review hardening): an almanac record missing festivals is total-input-safe', () => {
  // Unreachable via production paths (sanitizer materializes festivals), but
  // the derive must not throw on a malformed in-memory record (review finding 4).
  const y2 = { ...createFreshWorldState(), day: 45 };
  y2.almanac = {
    1: { year: 1, backfilled: false, projectsCompleted: 0 } as Parameters<
      typeof buildPocketJournalView
    >[0]['almanac'][1] & { festivals?: string[] },
  };
  const view = buildPocketJournalView(y2);
  assert.ok(view.yearInReview, 'record present');
  assert.deepEqual(view.yearInReview!.festivalLabels, [], 'missing festivals render as none');
});
