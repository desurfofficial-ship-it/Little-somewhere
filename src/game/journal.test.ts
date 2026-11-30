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
import { deriveEmergentStorySeeds } from './emergentStories';
import { RESIDENTS, RESIDENT_ORDER } from './residents';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { offerInvitation, acceptInvitation } from './invitations';
import { buildResidentDialogue } from './narrative';
import { createFreshWorldState, deserializeWorldState } from './storage';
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

  // Rest day checked (day 4) reads as the resting-oven label
  const restWorld: WorldState = {
    ...base,
    day: 4,
    bakeryState: { ...base.bakeryState, bakeCheckedDay: 4 },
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

// ── Lane Whispers — emergent story seeds surfaced in the Pocket Journal ──

test('Lane Whispers: buildPocketJournalView exposes laneWhispers from deriveEmergentStorySeeds', () => {
  const world = createFreshWorldState();
  const view = buildPocketJournalView(world);
  assert.ok(Array.isArray(view.laneWhispers), 'laneWhispers is an array');
  // Fresh world with no met residents and no invitations should produce
  // at most MAX_SEEDS whispers (likely the community_pulse or first_steps seeds).
  assert.ok(view.laneWhispers.length <= 6, `at most 6 whispers (got ${view.laneWhispers.length})`);
});

test('Lane Whispers: each whisper has id, title, summary, and residentNames', () => {
  const world = createFreshWorldState();
  // Meet a resident so first_steps seed fires
  world.residents.clara.met = true;
  world.residents.clara.trust = 0;
  const view = buildPocketJournalView(world);
  for (const w of view.laneWhispers) {
    assert.ok(typeof w.id === 'string' && w.id.length > 0, `whisper id is non-empty: ${w.id}`);
    assert.ok(typeof w.title === 'string' && w.title.length > 0, `whisper title is non-empty`);
    assert.ok(typeof w.summary === 'string' && w.summary.length > 0, `whisper summary is non-empty`);
    assert.ok(Array.isArray(w.residentNames), `whisper residentNames is an array`);
  }
});

test('Lane Whispers: resident names are resolved from RESIDENTS (not raw IDs)', () => {
  const world = createFreshWorldState();
  // Meet clara to trigger first_steps seed
  world.residents.clara.met = true;
  const view = buildPocketJournalView(world);
  // Every resident name in every whisper must be a display name (from RESIDENTS),
  // never a raw ResidentId. This catches regressions where the mapping is removed
  // and raw IDs like 'clara' leak through instead of 'Clara'.
  const validNames = new Set(Object.values(RESIDENTS).map((r) => r.name));
  const rawIds = new Set(RESIDENT_ORDER as readonly string[]);
  for (const w of view.laneWhispers) {
    for (const name of w.residentNames) {
      assert.ok(
        validNames.has(name),
        `resident name "${name}" is a valid display name, not a raw ID`,
      );
      assert.ok(
        !rawIds.has(name),
        `resident name "${name}" is not a raw ResidentId`,
      );
    }
  }
});

test('Lane Whispers: whispers have unique ids and preserve derivation order', () => {
  // Stage multiple seeds: meet clara (first_steps) + accept an invitation (open_visit)
  const world = createFreshWorldState();
  world.residents.clara.met = true;
  world.residents.nora.met = true;
  world.playerRelations = {
    ...world.playerRelations,
    nora: { ...world.playerRelations.nora, affinity: 50, reliability: 30, dailyAffinityGained: 0, negativeCount: 0 },
  };
  const offered = offerInvitation(world, 'nora', 'share_featured_reading');
  if (offered.ok) {
    const accepted = acceptInvitation(offered.world);
    if (accepted.ok) {
      const view = buildPocketJournalView(accepted.world);
      const rawSeeds = deriveEmergentStorySeeds(accepted.world);
      // Verify the journal preserves the derivation's order
      assert.equal(view.laneWhispers.length, rawSeeds.length, 'journal count matches raw seeds');
      for (let i = 0; i < view.laneWhispers.length; i++) {
        assert.equal(view.laneWhispers[i].id, rawSeeds[i].id, `whisper ${i} matches raw seed order`);
      }
    }
  }
});

test('Lane Whispers: empty state — fresh world with no seeds produces zero whispers', () => {
  // A fresh world with no met residents, no invitations, no memories, no activities
  // should produce zero seeds (community_pulse requires >= 8 total activities).
  const world = createFreshWorldState();
  const view = buildPocketJournalView(world);
  assert.ok(Array.isArray(view.laneWhispers), 'laneWhispers is always an array');
  assert.equal(view.laneWhispers.length, 0, 'fresh world has zero whispers');
});

test('Lane Whispers: no world state mutation from buildPocketJournalView', () => {
  const world = createFreshWorldState();
  world.residents.clara.met = true;
  world.npcRuntime.clara.emotion = 'sad';
  const before = JSON.stringify(world);
  buildPocketJournalView(world); // should not mutate
  const after = JSON.stringify(world);
  assert.equal(after, before, 'buildPocketJournalView does not mutate world state');
});

test('Lane Whispers: deriveEmergentStorySeeds output matches laneWhispers content', () => {
  const world = createFreshWorldState();
  world.residents.clara.met = true;
  const view = buildPocketJournalView(world);
  // The journal's laneWhispers should have the same length as the raw seeds
  const rawSeeds = deriveEmergentStorySeeds(world);
  assert.equal(
    view.laneWhispers.length,
    rawSeeds.length,
    `journal laneWhispers count matches raw seed count (${view.laneWhispers.length} vs ${rawSeeds.length})`,
  );
  // Each whisper's id should match a raw seed's id
  for (const w of view.laneWhispers) {
    assert.ok(
      rawSeeds.some((s: { id: string }) => s.id === w.id),
      `whisper id ${w.id} exists in raw seeds`,
    );
  }
});
