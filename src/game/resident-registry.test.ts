/**
 * Resident Registry Integrity Tests.
 *
 * Scope: structural completeness and value-validity of the resident data
 * registries. These tests catch the silent-failure modes that TypeScript's
 * `Record<ResidentId, ...>` typing does NOT catch on its own — primarily
 * runtime typos in data values (e.g. `defaultPoseByPhase: { morning: 'wor' }`
 * would typecheck only if the type were loosened, and `preFlagEmotion.flag`
 * typos would silently misfire at runtime).
 *
 * What this file is NOT:
 *  - It is NOT a personality-richness enforcer. Quiet, reserved, and relaxed
 *    residents (e.g. one who idles in every phase and starts 'relaxed') are
 *    valid authored characters and pass every test here. Distinctiveness is a
 *    content-review concern, not a CI gate.
 *  - It is NOT a behavioral-equivalence test. Pose/emotion OUTPUTS are pinned
 *    in `resident-behavior.test.ts`. This file validates the data SHAPE and
 *    VALUE-domains only.
 *
 * The `RESIDENT_ORDER` derivation invariant (test 1) and exact-order pin
 * (test 2) document and enforce the intentional alphabetical ordering adopted
 * in the scalable-NPC-architecture slice. The order is a deliberate contract:
 * save serialization sorts keys independently (see storage.ts), so this order
 * affects only in-memory iteration (simulation stepping, social-encounter
 * pairing, render order). Alphabetical sort is deterministic across JS engines
 * for the current lowercase-ASCII resident IDs.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RESIDENTS, RESIDENT_ORDER, RESIDENT_EXTRA_ACTIVITIES } from './residents';
import type {
  CharacterEmotion,
  NpcAnimationState,
  ResidentId,
  StoryFlags,
  TimePhase,
} from './types';

// ---- Value-domain sets (mirrors of the union types in types.ts) ----
// Kept as runtime sets so a typo in a data literal (e.g. 'wor' for 'work', or
// 'banana' for an emotion) is caught at test time even if a future refactor
// loosens the TypeScript types or introduces an `as any` escape hatch.
const VALID_POSES: ReadonlySet<NpcAnimationState> = new Set<NpcAnimationState>([
  'idle', 'walk', 'run', 'sprint', 'turn', 'sit', 'interact', 'carry',
  'talk', 'listen', 'wave', 'rest', 'work', 'sketch_read', 'music',
  'converse', 'admire',
]);
const VALID_EMOTIONS: ReadonlySet<CharacterEmotion> = new Set<CharacterEmotion>([
  'happy', 'sad', 'excited', 'tired', 'frustrated', 'angry', 'relaxed',
  'embarrassed', 'curious', 'surprised',
]);
const VALID_PHASES: ReadonlySet<TimePhase> = new Set<TimePhase>([
  'morning', 'afternoon', 'golden', 'dusk',
]);
const VALID_FLAG_KEYS: ReadonlySet<keyof StoryFlags> = new Set<keyof StoryFlags>([
  'heardBellMystery', 'foundPostcard', 'deliveredPostcard', 'brewedChamomileTea',
  'borrowedBarnabyLadder', 'clearedGazeboIvy', 'foundBrassClapper', 'repairedFountain',
  'plantedMoonPetals', 'mediationStyle', 'bellRestored', 'claraArthurReconciled',
  'lanternsLit',
]);

// ============================================================
// RESIDENT_ORDER derivation and ordering contract
// ============================================================

test('RESIDENT_ORDER is derived from Object.keys(RESIDENTS).sort() — completeness invariant', () => {
  // This is the derivation invariant. It replaces the old "RESIDENT_ORDER
  // matches RESIDENTS keys" tautology (which was `Object.keys(X) === Object.keys(X)`)
  // with a meaningful assertion: the order MUST be the sorted derivation. If a
  // future contributor re-introduces a hand-maintained array, this fails.
  const derived = (Object.keys(RESIDENTS) as ResidentId[]).slice().sort();
  assert.deepEqual(
    RESIDENT_ORDER,
    derived,
    'RESIDENT_ORDER must equal Object.keys(RESIDENTS).sort() — a hand-maintained array is not allowed',
  );
});

test('RESIDENT_ORDER exact ordering is pinned — alphabetical, deterministic across JS engines', () => {
  // The exact array is pinned so that any change to resident IDs (add, remove,
  // rename) surfaces as a deliberate test update rather than a silent shift in
  // simulation stepping / social-pairing / render order. See file header for
  // why alphabetical sort is the chosen contract.
  assert.deepEqual(
    RESIDENT_ORDER,
    ['arthur', 'barnaby', 'clara', 'jun', 'mina', 'nora', 'pip', 'rowan', 'sora', 'toby'],
    'RESIDENT_ORDER must be the alphabetically-sorted list of current resident IDs',
  );
});

test('RESIDENT_ORDER has no duplicate entries', () => {
  // Belt-and-suspenders: Object.keys cannot produce duplicates, but this guard
  // catches a future refactor that constructs the array differently.
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const id of RESIDENT_ORDER) {
    if (seen.has(id)) duplicates.push(id);
    seen.add(id);
  }
  assert.deepEqual(duplicates, [], `Duplicate resident IDs in RESIDENT_ORDER: ${duplicates.join(', ')}`);
});

// ============================================================
// Registry completeness — protects unguarded dereferences
// ============================================================

test('RESIDENT_EXTRA_ACTIVITIES has a (defined) entry for every resident', () => {
  // simulation.ts reads RESIDENT_EXTRA_ACTIVITIES[id] without a null check.
  // TypeScript's Record<ResidentId, ...> enforces key presence at compile time,
  // but this runtime guard catches `as` escapes or a loosened type. An empty
  // array is a valid authored value (a resident with no extra activities — a
  // quiet character is legitimate), so we assert existence, not non-emptiness.
  const missing: string[] = [];
  for (const id of RESIDENT_ORDER) {
    if (!RESIDENT_EXTRA_ACTIVITIES[id]) {
      missing.push(id);
    }
  }
  assert.deepEqual(missing, [], `RESIDENT_EXTRA_ACTIVITIES missing entries for: ${missing.join(', ')}`);
});

test('every resident has a schedule slot for all 4 phases with required target fields', () => {
  // The schedule type is Record<TimePhase, ScheduleSlot> (compile-enforced),
  // but the target sub-fields (placeName, facingAngle) are read without null
  // checks in several places. This validates the shape that matters at runtime.
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    assert.ok(def, `RESIDENTS missing entry for ${id}`);
    for (const phase of VALID_PHASES) {
      const slot = def.schedule[phase];
      assert.ok(slot, `Resident ${id} missing schedule.${phase}`);
      assert.ok(slot.target, `Resident ${id} schedule.${phase} missing target`);
      assert.equal(
        typeof slot.target.x,
        'number',
        `Resident ${id} schedule.${phase}.target.x must be number`,
      );
      assert.equal(
        typeof slot.target.z,
        'number',
        `Resident ${id} schedule.${phase}.target.z must be number`,
      );
      assert.ok(
        typeof slot.placeName === 'string' && slot.placeName.length > 0,
        `Resident ${id} schedule.${phase}.placeName must be non-empty string`,
      );
      assert.equal(
        typeof slot.facingAngle,
        'number',
        `Resident ${id} schedule.${phase}.facingAngle must be number`,
      );
      assert.equal(
        typeof slot.activity,
        'string',
        `Resident ${id} schedule.${phase}.activity must be string`,
      );
    }
  }
});

test('every resident has traits with the runtime-read numeric fields', () => {
  // ResidentTraits is a non-optional interface field (compile-enforced), but
  // several traits are read without null checks (sociability, outdoorsiness,
  // morningLark, curiosity in simulation.ts; temperament in getGreetingBubbleText).
  // This validates the fields that matter at runtime. temperament is optional
  // on the type, so it is checked only when present.
  for (const id of RESIDENT_ORDER) {
    const traits = RESIDENTS[id].traits;
    assert.ok(traits, `Resident ${id} missing traits`);
    assert.equal(typeof traits.sociability, 'number', `Resident ${id} traits.sociability must be number`);
    assert.equal(typeof traits.outdoorsiness, 'number', `Resident ${id} traits.outdoorsiness must be number`);
    assert.equal(typeof traits.morningLark, 'number', `Resident ${id} traits.morningLark must be number`);
    assert.equal(typeof traits.curiosity, 'number', `Resident ${id} traits.curiosity must be number`);
    assert.ok(
      Array.isArray(traits.preferredZones),
      `Resident ${id} traits.preferredZones must be array`,
    );
    if (traits.temperament !== undefined) {
      const VALID_TEMPERAMENTS = new Set(['gentle', 'spirited', 'contemplative', 'industrious', 'whimsical']);
      assert.ok(
        VALID_TEMPERAMENTS.has(traits.temperament),
        `Resident ${id} traits.temperament '${traits.temperament}' is not a valid CharacterTemperament`,
      );
    }
    if (traits.greetingDistance !== undefined) {
      assert.equal(
        typeof traits.greetingDistance,
        'number',
        `Resident ${id} traits.greetingDistance must be number when present`,
      );
    }
  }
});

// ============================================================
// Data-driven field value validation — catches runtime typos
// ============================================================

test('defaultPoseByPhase values are valid NpcAnimationState members (catches data typos)', () => {
  // TypeScript constrains these at compile time, but this runtime check catches
  // `as any` escapes or a loosened type. A typo like 'wor' instead of 'work'
  // would silently fall through to 'idle' at runtime (the ?? 'idle' fallback)
  // and the resident would lose their authored pose with no test failure —
  // until now.
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    if (!def.defaultPoseByPhase) continue;
    for (const [phaseKey, poseValue] of Object.entries(def.defaultPoseByPhase)) {
      assert.ok(
        VALID_PHASES.has(phaseKey as TimePhase),
        `Resident ${id} defaultPoseByPhase has invalid phase key: ${phaseKey}`,
      );
      assert.ok(
        VALID_POSES.has(poseValue as NpcAnimationState),
        `Resident ${id} defaultPoseByPhase.${phaseKey}='${poseValue}' is not a valid NpcAnimationState`,
      );
    }
  }
});

test('initialEmotion values are valid CharacterEmotion members (catches data typos)', () => {
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    if (!def.initialEmotion) continue;
    assert.ok(
      VALID_EMOTIONS.has(def.initialEmotion),
      `Resident ${id} initialEmotion='${def.initialEmotion}' is not a valid CharacterEmotion`,
    );
  }
});

test('preFlagEmotion.flag is a valid boolean StoryFlags key and preFlagEmotion.emotion is a valid CharacterEmotion', () => {
  // This is the highest-value runtime validation in this file: it catches the
  // exact defect class that the scalable-NPC-architecture slice's fix addresses.
  // A preFlagEmotion with a typo'd flag (e.g. 'claraArthurReconcile' missing
  // the 'd') would compile (keyof StoryFlags narrows it, but an `as` escape or
  // a loosened type could bypass) and then silently misfire at runtime — the
  // function would read flags['claraArthurReconciled'] as undefined (falsy) and
  // always apply the pre-flag emotion. This test makes that failure visible.
  //
  // Additionally, the flag must be a BOOLEAN key. StoryFlags has one string-union
  // field (`mediationStyle: 'none' | ...`); if a preFlagEmotion.flag pointed at
  // it, `!flags['mediationStyle']` = `!'none'` = `false`, and the pre-flag
  // emotion would silently NEVER fire. We guard against that here.
  const BOOLEAN_FLAG_KEYS: ReadonlySet<keyof StoryFlags> = new Set<keyof StoryFlags>([
    'heardBellMystery', 'foundPostcard', 'deliveredPostcard', 'brewedChamomileTea',
    'borrowedBarnabyLadder', 'clearedGazeboIvy', 'foundBrassClapper', 'repairedFountain',
    'plantedMoonPetals', 'bellRestored', 'claraArthurReconciled', 'lanternsLit',
    // 'mediationStyle' intentionally excluded — it is a string-union, not boolean.
  ]);
  for (const id of RESIDENT_ORDER) {
    const def = RESIDENTS[id];
    if (!def.preFlagEmotion) continue;
    assert.ok(
      VALID_FLAG_KEYS.has(def.preFlagEmotion.flag),
      `Resident ${id} preFlagEmotion.flag='${def.preFlagEmotion.flag}' is not a valid StoryFlags key`,
    );
    assert.ok(
      BOOLEAN_FLAG_KEYS.has(def.preFlagEmotion.flag),
      `Resident ${id} preFlagEmotion.flag='${def.preFlagEmotion.flag}' must be a boolean StoryFlags key — ` +
        `mediationStyle is a string-union and would silently never trigger the pre-flag emotion`,
    );
    assert.ok(
      VALID_EMOTIONS.has(def.preFlagEmotion.emotion),
      `Resident ${id} preFlagEmotion.emotion='${def.preFlagEmotion.emotion}' is not a valid CharacterEmotion`,
    );
  }
});
