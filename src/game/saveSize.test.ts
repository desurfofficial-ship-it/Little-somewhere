// src/game/saveSize.test.ts
//
// Stage 2 / WS4.5 — save-size measurement correctness (RC-1 companion).
//
// Spec of record:
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.19/§6.5
//
// The normative measurement is the UTF-8 byte length of the exact serialized
// payload the save pipeline writes:
//   const serialized = JSON.stringify(sanitizeWorldState(world));
//   const serializedBytes = new TextEncoder().encode(serialized).byteLength;
//   acceptance: serializedBytes < 256_000
// JavaScript string `.length` counts UTF-16 code units and is SUPERSEDED for
// all byte measurement in this specification (RC-1 — the stale `.length`
// wording in Deliverable 04 §1/§7.2 is explicitly superseded by this file's
// formula and by Deliverable 07 condition C3).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { sanitizeWorldState } from './migrations';
import { recordNpcMemoryInPlace, createNpcMemoryEntry } from './memories';
import { RESIDENT_ORDER } from './residents';
import type { WorldState } from './types';

function measureUtf8Bytes(serialized: string): number {
  return new TextEncoder().encode(serialized).byteLength;
}

test('WS4.5: UTF-8 byte measurement diverges from JS string .length on Unicode content', () => {
  // One CJK character: 1 UTF-16 code unit (string .length 1), 3 UTF-8 bytes.
  const cjk = '隣';
  assert.equal(cjk.length, 1, 'JS string .length counts UTF-16 code units');
  assert.equal(measureUtf8Bytes(cjk), 3, 'TextEncoder measures UTF-8 bytes');

  // The save payload with a CJK summary: .length under-measures the true bytes.
  const world = createFreshWorldState();
  const unicode: WorldState = {
    ...world,
    memories: [
      { id: 'mem_garden_share_clara_2', day: 2, phase: 'morning', title: '隣の贈り物', summary: '花いっぱいの庭 — 隣人からの贈り物。' },
      ...world.memories,
    ],
  };
  const serialized = serializeWorldState(unicode);
  const utf8 = measureUtf8Bytes(serialized);
  const utf16 = serialized.length;
  assert.ok(utf8 > utf16, `UTF-8 bytes (${utf8}) must exceed UTF-16 code units (${utf16}) for CJK payload`);
  // The round trip decodes the compact wire and preserves the Unicode content.
  const round = deserializeWorldState(serialized).state;
  assert.ok(round.memories.some((m) => m.title === '隣の贈り物'), 'Unicode content survives the wire');
});

test('WS4.5: the measured payload is the exact production save payload (wire form, sanitized)', () => {
  const world = createFreshWorldState();
  // Compact-form npcMemories on the wire: the persisted JSON must carry the
  // Lever-1 array encoding, not the canonical record shape.
  const staged: WorldState = { ...world };
  recordNpcMemoryInPlace(
    staged.npcMemories,
    RESIDENT_ORDER[0],
    createNpcMemoryEntry({
      id: 'ev_test_1',
      eventId: 'ev_test_1',
      tag: 'chat',
      category: 'interaction',
      subjectPlayer: true,
      subjectResidents: [RESIDENT_ORDER[0]],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: 1,
      createdMinute: 540,
      importance: 3,
      retention: 'durable',
      valence: 'warm',
      emotionalWeight: 60,
    }),
    1,
  );
  const wireJson = serializeWorldState(staged);
  const parsed = JSON.parse(wireJson) as { npcMemories: unknown };
  assert.ok(Array.isArray(parsed.npcMemories), 'the wire carries the compact array encoding (Lever 1)');
  // The canonical state is untouched in memory.
  assert.ok(!Array.isArray(staged.npcMemories), 'in-memory npcMemories stay canonical');
  // Load path decodes back to canonical and preserves semantics.
  const loaded = deserializeWorldState(wireJson).state;
  assert.ok(!Array.isArray(loaded.npcMemories), 'load decodes to the canonical record');
  assert.equal(loaded.npcMemories[RESIDENT_ORDER[0]][0].tag, 'chat', 'decoded row preserves semantics');
});

test('WS4.5: serialize→load→serialize round trip is byte-stable through the compact codec', () => {
  const world = createFreshWorldState();
  for (let i = 0; i < 30; i++) {
    recordNpcMemoryInPlace(
      world.npcMemories,
      RESIDENT_ORDER[i % RESIDENT_ORDER.length],
      createNpcMemoryEntry({
        id: `ev_rt_${i}`,
        eventId: `ev_rt_${i}`,
        tag: `topic_${i % 7}`,
        category: 'interaction',
        subjectPlayer: i % 2 === 0,
        subjectResidents: [RESIDENT_ORDER[(i + 1) % RESIDENT_ORDER.length]],
        provenance: i % 3 === 0 ? 'firsthand' : 'secondhand',
        sourceKind: i % 3 === 0 ? 'participant' : 'gossip',
        createdDay: 1 + (i % 5),
        createdMinute: 540 + i,
        importance: 1 + (i % 5),
        retention: i % 4 === 0 ? 'permanent' : 'durable',
        valence: i % 3 === 0 ? 'warm' : 'neutral',
        emotionalWeight: 30 + i,
        detail: i % 5 === 0 ? { placeName: 'Willow Lane' } : undefined,
      }),
      1 + (i % 5),
    );
  }
  const first = serializeWorldState(world);
  const loaded = deserializeWorldState(first).state;
  const second = serializeWorldState(loaded);
  assert.equal(second, first, 'encode(decode(encode(x))) is byte-stable');
});

test('WS4.5: fresh-world save stays far under the 256,000-byte gate (sanity bound)', () => {
  const fresh = createFreshWorldState();
  const bytes = measureUtf8Bytes(serializeWorldState(fresh));
  assert.ok(bytes < 256_000, `fresh save ${bytes} B is under the gate`);
  // Model reference: fresh world ≈ 17.8 KB canonical — the wire form is smaller.
  assert.ok(bytes < 20_000, `fresh wire save ${bytes} B stays under 20 KB`);
});
