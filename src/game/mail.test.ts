import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState, advanceToNextDay } from './storage';
import { hasJournalMemory } from './chronicle';
import { RESIDENT_ORDER } from './residents';
import { interactWithProp } from './actions';
import {
  POSTCARD_MOTIFS,
  VILLAGE_LETTERS,
  VILLAGE_STAMPS,
  countCollectedStamps,
  countSentPostcards,
  derivePostalDeskView,
  letterReadKey,
  letterRepliedKey,
  markLetterReadAction,
  replyToLetterAction,
  sendGreetingPostcardAction,
  stampFlagKey,
} from './mail';

test('fresh world unlocks the welcome committee letter unread with zero stamps', () => {
  const world = createFreshWorldState();
  const desk = derivePostalDeskView(world);

  assert.equal(desk.unlockedCount, 1);
  assert.equal(desk.letters[0].def.id, 'welcome_committee');
  assert.equal(desk.letters[0].isRead, false);
  assert.equal(desk.unreadCount, 1);
  assert.equal(desk.stampsCollected, 0);
  assert.equal(desk.totalStamps, VILLAGE_STAMPS.length);
  assert.equal(desk.outboxRecipients.length, 0);
});

test('reading a letter clears unread state cleanly without skipping newly unlocked letters', () => {
  let world = createFreshWorldState();
  world = markLetterReadAction(world, 'welcome_committee');

  const desk1 = derivePostalDeskView(world);
  assert.equal(desk1.unreadCount, 0);
  assert.equal(world.mailboxUnread, false);

  // Unlock Clara's letter after bell restoration -> remains unread until opened
  world = {
    ...world,
    flags: { ...world.flags, bellRestored: true },
  };
  const desk2 = derivePostalDeskView(world);
  const bellLetter = desk2.letters.find((l) => l.def.id === 'clara_arthur_thankyou');
  assert.ok(bellLetter, 'clara_arthur_thankyou unlocks when bell is restored');
  assert.equal(bellLetter.isRead, false);
  assert.equal(desk2.unreadCount, 1);
});

test('replying to a letter awards its stamp, warms resident relationship, logs memory, and guards duplicates', () => {
  const start = createFreshWorldState();
  const initialAff = start.playerRelations.jun.affinity;
  const initialMin = start.minuteOfDay;

  const res = replyToLetterAction(start, 'welcome_committee', 'excited_to_explore');
  assert.equal(res.ok, true);
  assert.equal(res.stampEarned?.id, 'willow_leaf');
  assert.equal(res.memoryUnlockedTitle, 'Stamped Postcards on Willow Lane');

  const next = res.nextWorld;
  assert.equal(next.sideFlags[letterReadKey('welcome_committee')], true);
  assert.equal(next.sideFlags[letterRepliedKey('welcome_committee')], 'excited_to_explore');
  assert.equal(next.sideFlags[stampFlagKey('willow_leaf')], true);
  assert.equal(countCollectedStamps(next), 1);
  assert.equal(countSentPostcards(next), 1);
  assert.equal(next.minuteOfDay, initialMin + 6);
  assert.ok(next.playerRelations.jun.affinity > initialAff, 'reply warms Jun affinity');
  assert.ok(
    next.npcMemories.jun.some((m) => m.tag === 'postcard_reply'),
    'Jun remembers receiving the postcard reply',
  );
  assert.ok(
    hasJournalMemory(next, 'mem_first_postcard_reply'),
    'Pocket Journal logs first postcard milestone memory',
  );

  // Duplicate reply is cleanly refused
  const dup = replyToLetterAction(next, 'welcome_committee', 'grateful_quiet');
  assert.equal(dup.ok, false);
  assert.equal(countSentPostcards(dup.nextWorld), 1);
});

test('interactWithProp on player_mailbox exposes Open Postal Desk CTA while clearing fresh unread', () => {
  const world = createFreshWorldState();
  const propRes = interactWithProp(world, 'player_mailbox');
  assert.equal(propRes.actionType, 'postal_panel');
  assert.equal(propRes.actionLabel, 'Open Postal Desk');
  assert.equal(propRes.nextWorld.mailboxUnread, false);
  assert.equal(derivePostalDeskView(propRes.nextWorld).unreadCount, 0);
});

test('sendGreetingPostcardAction requires met resident, enforces 1-per-day per resident, and awards stamp', () => {
  let world = createFreshWorldState();

  const unmetRes = sendGreetingPostcardAction(world, 'clara', POSTCARD_MOTIFS[0].id);
  assert.equal(unmetRes.ok, false);

  world = {
    ...world,
    residents: {
      ...world.residents,
      clara: { ...world.residents.clara, met: true },
    },
  };

  const sent = sendGreetingPostcardAction(world, 'clara', 'cobble_sketch');
  assert.equal(sent.ok, true);
  assert.equal(sent.stampEarned?.id, 'sourdough_wheat');
  assert.equal(sent.nextWorld.sideFlags[stampFlagKey('sourdough_wheat')], true);
  assert.ok(sent.nextWorld.npcMemories.clara.some((m) => m.tag === 'postcard_greeting'));

  const sameDayDup = sendGreetingPostcardAction(sent.nextWorld, 'clara', 'lantern_greeting');
  assert.equal(sameDayDup.ok, false);

  // Next day resets daily per-resident limit
  const day2 = advanceToNextDay(sent.nextWorld);
  const nextDayRes = sendGreetingPostcardAction(day2, 'clara', 'lantern_greeting');
  assert.equal(nextDayRes.ok, true);
  assert.equal(nextDayRes.stampEarned, undefined, 'already-owned stamp is not re-awarded');
  assert.equal(countSentPostcards(nextDayRes.nextWorld), 2);
});

test('collecting 6 and all 12 stamps unlocks philatelist journal milestones without duplicates', () => {
  let world = createFreshWorldState();
  for (const id of RESIDENT_ORDER) {
    world = {
      ...world,
      residents: {
        ...world.residents,
        [id]: { ...world.residents[id], met: true },
      },
    };
  }

  for (const id of RESIDENT_ORDER) {
    const res = sendGreetingPostcardAction(world, id, 'tea_steam');
    assert.equal(res.ok, true);
    world = res.nextWorld;
  }

  // Send reply to welcome_committee & clara_arthur_thankyou for the final 2 stamps (willow_leaf + gazebo_bell)
  world = {
    ...world,
    flags: { ...world.flags, bellRestored: true },
  };
  const r1 = replyToLetterAction(world, 'welcome_committee', 'excited_to_explore');
  assert.equal(r1.ok, true);
  world = r1.nextWorld;
  const r2 = replyToLetterAction(world, 'clara_arthur_thankyou', 'celebrate_square');
  assert.equal(r2.ok, true);
  world = r2.nextWorld;

  assert.equal(countCollectedStamps(world), VILLAGE_STAMPS.length);
  assert.ok(hasJournalMemory(world, 'mem_stamp_collector_half'));
  assert.ok(hasJournalMemory(world, 'mem_stamp_collector_all'));
});

test('all Village Post authored prose contains zero hyphens or dashes', () => {
  const dashPattern = /[-–—]/;
  for (const stamp of VILLAGE_STAMPS) {
    assert.equal(dashPattern.test(stamp.title), false, `stamp title ${stamp.id} uses dash`);
    assert.equal(dashPattern.test(stamp.caption), false, `stamp caption ${stamp.id} uses dash`);
    assert.equal(dashPattern.test(stamp.unlockSummary), false, `stamp unlockSummary ${stamp.id} uses dash`);
  }
  for (const motif of POSTCARD_MOTIFS) {
    assert.equal(dashPattern.test(motif.title), false, `motif title ${motif.id} uses dash`);
    assert.equal(dashPattern.test(motif.greetingLine), false, `motif greeting ${motif.id} uses dash`);
  }
  for (const letter of VILLAGE_LETTERS) {
    assert.equal(dashPattern.test(letter.subject), false, `letter subject ${letter.id} uses dash`);
    for (const p of letter.paragraphs) {
      assert.equal(dashPattern.test(p), false, `letter paragraph ${letter.id} uses dash: ${p}`);
    }
    for (const reply of letter.replies) {
      assert.equal(dashPattern.test(reply.buttonLabel), false, `reply label ${reply.id} uses dash`);
      assert.equal(dashPattern.test(reply.sentCardLine), false, `reply sentCardLine ${reply.id} uses dash`);
      assert.equal(dashPattern.test(reply.residentReaction), false, `reply reaction ${reply.id} uses dash`);
    }
  }
});
