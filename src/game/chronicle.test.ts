// src/game/chronicle.test.ts
//
// Stage 2 / WS4 — the milestone chronicle (classification, append, cap,
// arrival dedup, two-container consumer semantics, consumer-coverage guard).
//
// Spec of record:
//   download/stage2-reconciliation/03-gameplay-integrity-and-chronicle-compatibility.md §3/§4
//   download/stage2-reconciliation/02-corrected-worldstate-v14-architecture.md §4
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §5.4-§5.7

import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHRONICLE_CAP,
  appendJournalMemoryRow,
  countJournalMemories,
  countJournalMemoriesByPrefix,
  hasJournalMemory,
  hasJournalMemoryPrefix,
  isChronicleRow,
  journalMemoryUnion,
} from './chronicle';
import { createFreshWorldState, serializeWorldState, deserializeWorldState } from './storage';
import { JOURNAL_MEMORY_CAP } from './migrations';
import type { JournalMemory, WorldState } from './types';

function row(id: string, day = 1): JournalMemory {
  return { id, day, phase: 'morning', title: `Title of ${id}`, summary: `Summary of ${id}.` };
}

// ---------------------------------------------------------------------------
// Classification table (Deliverable 03 §4.3)
// ---------------------------------------------------------------------------

test('WS4 classification: deny-list first — garden share, fountain wish, pond skip stay everyday', () => {
  assert.equal(isChronicleRow('mem_garden_share_clara_123'), false, 'garden share (unbounded producer) is everyday');
  assert.equal(isChronicleRow('mem_fountain_wish'), false, 'fountain wish is everyday');
  assert.equal(isChronicleRow('mem_pond_skip'), false, 'pond skip is everyday');
});

test('WS4 classification: festival family is chronicle (repeatable-annual tier), all years', () => {
  assert.equal(isChronicleRow('mem_festival_spring_blossom'), true, 'Year-1 legacy id');
  assert.equal(isChronicleRow('mem_festival_spring_blossom_y2'), true, 'year-scoped id');
  assert.equal(isChronicleRow('mem_festival_sunset_moot_y12'), true, 'two-digit year');
});

test('WS4 classification: static lore/story/collection/ritual rows are chronicle', () => {
  for (const id of [
    'mem_arrival',
    'mem_brass_clapper',
    'mem_bell_restored',
    'mem_reconciliation_bread',
    'mem_first_postcard_reply',
    'mem_stamp_collector_half',
    'mem_sorrel_garden_bloom',
    'mem_cottage_decor_first',
    'mem_orchard_harvest',
    'mem_bee_log',
    'mem_photo_first_gazebo_bell',
    'mem_fish_first_mirror_carp',
    'mem_explored_bee_line',
    'mem_side_chalk_zine',
    'mem_teatable_chamomile_pear_tea',
    'mem_lr_nora_featured_reading',
    'mem_inv_sora_teacart',
    'mem_recipe_first_recipe_chamomile_tea',
    'mem_bakery_first_bake',
    'mem_greenhouse_first_sow',
    'mem_nook_first_tea',
    'mem_cw_project_comb',
    'mem_book_ivy_letters',
    'mem_community_pond_mosaic',
  ]) {
    assert.equal(isChronicleRow(id), true, `${id} → chronicle`);
  }
});

test('WS4 GOLDEN TABLE (fail-loud): every mem_ id literal and template family in src is classified', () => {
  // The completeness guarantee: scan the production source for every memory-id
  // literal and template family and assert the classification table resolves it.
  // An unclassified id fails here — new producers must be classified explicitly,
  // never silently stranded in the evictable journal and never silently shelved.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const srcRoot = path.resolve(here, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'spatial' || entry.name === 'scene' || entry.name === 'components' || entry.name === 'app-shell') continue;
        walk(full);
      } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
        files.push(full);
      }
    }
  };
  walk(srcRoot);

  const knownFamilies = [
    'mem_photo_first_', 'mem_fish_first_', 'mem_explored_', 'mem_side_', 'mem_teatable_',
    'mem_lr_', 'mem_inv_', 'mem_festival_', 'mem_recipe_first_', 'mem_bakery_',
    'mem_greenhouse_', 'mem_nook_', 'mem_cw_', 'mem_woodshop_', 'mem_book_', 'mem_community_',
    'mem_garden_share_', 'mem_arrival', 'mem_fountain_wish', 'mem_pond_skip',
    // Read-scan prefixes (consumers, not producers — classified by their families):
    'mem_photo_',
    // The journal display entryKey template (`mem_${mem.id}`) is not a producer.
  ];
  const idLiteralRe = /'mem_[a-z0-9_]*'/g;
  const templateRe = /`mem_[a-z0-9_]*\$\{/g;
  const prefixScanRe = /'mem_[a-z0-9_]*_'/g;
  const unclassified = new Set<string>();
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(idLiteralRe)) {
      const id = m[0].slice(1, -1);
      if (!isChronicleRowKnown(id)) unclassified.add(`${id} (${path.basename(file)})`);
    }
    for (const m of text.matchAll(templateRe)) {
      const fam = m[0].slice(1, -1).replace('$', '');
      if (fam === 'mem_' && file.endsWith('journal.ts')) continue; // display entryKey template
      if (!knownFamilies.includes(fam)) unclassified.add(`${fam}… (template, ${path.basename(file)})`);
    }
    for (const m of text.matchAll(prefixScanRe)) {
      const pref = m[0].slice(1, -1);
      if (!knownFamilies.includes(pref)) unclassified.add(`${pref}* (prefix scan, ${path.basename(file)})`);
    }
  }
  // mem_arrival etc. are exact ids, verified through isChronicleRow; the family
  // list above is the table's own prefix set. Everything the scan found must
  // be resolvable by the table (classification known) OR be an already-known
  // family/literal. Anything else is a FAIL-LOUD violation.
  const trulyUnknown = [...unclassified].filter((entry) => {
    const id = entry.split(' ')[0];
    const fam = id.endsWith('…') || id.endsWith('*') ? id.replace(/…|\*$/, '') : id;
    return !knownFamilies.some((k) => fam.startsWith(k.replace('_*', '')) || fam === k) && !isChronicleRowKnown(fam);
  });
  assert.deepEqual(
    trulyUnknown,
    [],
    `unclassified memory-id producers found (extend the chronicle classification table):\n${trulyUnknown.join('\n')}`,
  );
});

function isChronicleRowKnown(id: string): boolean {
  // The classification is total over the codebase: any id the scan finds must
  // resolve to a definite ruling (either container). isChronicleRow returns
  // false for everyday ids and unknown ids alike — so "known" here means the
  // id is either chronicle-classified or matches a deny-list family/id.
  if (isChronicleRow(id)) return true;
  return (
    id.startsWith('mem_garden_share_') ||
    id === 'mem_fountain_wish' ||
    id === 'mem_pond_skip' ||
    // Test/debug fixture ids inside test files are excluded by the walk; any
    // remaining literal is a real producer id and must classify.
    false
  );
}

// ---------------------------------------------------------------------------
// Append helper semantics
// ---------------------------------------------------------------------------

test('WS4 append: chronicle-classified rows land in the chronicle in append order', () => {
  const world = createFreshWorldState();
  const r1 = appendJournalMemoryRow(world, row('mem_brass_clapper', 3));
  const r2 = appendJournalMemoryRow(
    { memories: r1.memories, chronicle: r1.chronicle },
    row('mem_bell_restored', 5),
  );
  assert.equal(r1.appended, true);
  assert.equal(r2.appended, true);
  assert.deepEqual(r2.chronicle.map((m) => m.id), ['mem_brass_clapper', 'mem_bell_restored'], 'append order preserved (oldest first)');
  assert.equal(r2.memories.length, 1, 'everyday journal untouched (starter arrival only)');
});

test('WS4 append: everyday rows keep the prepend semantics in the bounded journal', () => {
  const world = createFreshWorldState();
  const r1 = appendJournalMemoryRow(world, row('mem_fountain_wish', 2));
  assert.equal(r1.appended, true);
  assert.equal(r1.memories[0].id, 'mem_fountain_wish', 'prepend (newest first)');
  assert.equal(r1.chronicle.length, 0);
  const r2 = appendJournalMemoryRow({ memories: r1.memories, chronicle: r1.chronicle }, row('mem_pond_skip', 3));
  assert.deepEqual(r2.memories.map((m) => m.id), ['mem_pond_skip', 'mem_fountain_wish', 'mem_arrival']);
});

test('WS4 append: cross-container dedup — a chronicle id already in the journal blocks a re-append', () => {
  const world = createFreshWorldState();
  const seeded: WorldState = {
    ...world,
    memories: [row('mem_brass_clapper', 2), ...world.memories],
  };
  const r = appendJournalMemoryRow(seeded, row('mem_brass_clapper', 9));
  assert.equal(r.appended, false, 'pre-MOVE journal copy blocks the chronicle append');
  assert.deepEqual(r.chronicle, []);
});

test('WS4 append: duplicate id in the chronicle itself is a no-op', () => {
  const world = createFreshWorldState();
  const r1 = appendJournalMemoryRow(world, row('mem_brass_clapper', 3));
  const r2 = appendJournalMemoryRow({ memories: r1.memories, chronicle: r1.chronicle }, row('mem_brass_clapper', 7));
  assert.equal(r2.appended, false);
  assert.equal(r2.chronicle.length, 1);
});

test('WS4 cap: overflow drops NEWEST repeatable-annual rows first, warns per drop, never drops static rows', () => {
  const world = createFreshWorldState();
  const warnings: string[] = [];
  let chronicle: JournalMemory[] = [];
  // Fill to the cap with static rows + a few festival rows at the end (newest).
  const staticCount = CHRONICLE_CAP - 3;
  for (let i = 0; i < staticCount; i++) {
    const r = appendJournalMemoryRow(
      { memories: world.memories, chronicle },
      row(`mem_photo_first_static_${String(i).padStart(3, '0')}`, i + 1),
      warnings,
    );
    chronicle = r.chronicle;
  }
  assert.equal(chronicle.length, staticCount);
  for (let i = 0; i < 5; i++) {
    const r = appendJournalMemoryRow(
      { memories: world.memories, chronicle },
      row(`mem_festival_spring_blossom_y${i + 2}`, staticCount + i + 1),
      warnings,
    );
    chronicle = r.chronicle;
  }
  // Cap should have bitten: static 509 + festival rows while room lasts; the
  // newest festival rows drop first.
  assert.equal(chronicle.length, CHRONICLE_CAP, 'cap enforced exactly');
  assert.ok(warnings.length > 0, 'every drop warned');
  assert.ok(warnings.join('\n').includes('chronicle overflow'), 'drop warning label present');
  // 512-509=3 festival rows fit before the cap; the 4th and 5th appends each
  // drop one NEWEST festival row → 3 remain (exactly enough drops, two-tier).
  assert.equal(
    chronicle.filter((m) => m.id.startsWith('mem_festival_')).length,
    3,
    'only enough festival rows dropped to make room (two-tier policy)',
  );
  assert.equal(
    chronicle.filter((m) => m.id.startsWith('mem_photo_first_static_')).length,
    staticCount,
    'static rows never dropped',
  );
});

test('WS4 cap: a static-only full shelf refuses the append and warns loudly (design alarm)', () => {
  let chronicle: JournalMemory[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < CHRONICLE_CAP; i++) {
    const r = appendJournalMemoryRow(
      { memories: [], chronicle },
      row(`mem_photo_first_static_${String(i).padStart(3, '0')}`, i + 1),
      warnings,
    );
    chronicle = r.chronicle;
  }
  assert.equal(chronicle.length, CHRONICLE_CAP);
  const before = chronicle.length;
  const r = appendJournalMemoryRow({ memories: [], chronicle }, row('mem_bee_log', CHRONICLE_CAP + 1), warnings);
  assert.equal(r.appended, false, 'append refused — static rows are never dropped');
  assert.equal(r.chronicle.length, before);
  assert.ok(warnings.join('\n').includes('design-level alarm'), 'loud design-alarm warning surfaced');
});

// ---------------------------------------------------------------------------
// Sanitize-level contracts
// ---------------------------------------------------------------------------

test('WS4 sanitize: chronicle round-trips byte-stable, order preserved, no re-sorting per pass', () => {
  let world = createFreshWorldState();
  const ids = ['mem_bell_restored', 'mem_brass_clapper', 'mem_arrival_copy_x'];
  for (let i = 0; i < ids.length; i++) {
    world = {
      ...world,
      chronicle: [...world.chronicle, { ...row(ids[i], 10 - i) }], // intentionally day-descending
    };
  }
  const first = serializeWorldState(world);
  const loaded = deserializeWorldState(first).state;
  assert.deepEqual(
    loaded.chronicle.map((m) => m.id),
    ids,
    'serialized order preserved verbatim (no re-sort)',
  );
  const second = serializeWorldState(loaded);
  assert.equal(second, first, 'sanitize(sanitize(x)) converges byte-stable');
});

test('WS4 sanitize: malformed chronicle rows drop with warnings; duplicates collapse', () => {
  const world = createFreshWorldState();
  const corrupted: WorldState = {
    ...world,
    chronicle: [
      row('mem_brass_clapper', 2),
      { id: '', day: 3, phase: 'morning', title: 'x', summary: 'y' } as JournalMemory,
      'garbage' as unknown as JournalMemory,
      row('mem_brass_clapper', 9),
    ],
  };
  const warnings: string[] = [];
  const res = deserializeWorldState(serializeWorldState(corrupted, warnings));
  assert.deepEqual(res.state.chronicle.map((m) => m.id), ['mem_brass_clapper'], 'malformed rows dropped, duplicate collapsed');
  const joined = warnings.join('\n');
  assert.ok(joined.includes('chronicle'), 'drop warnings carry the chronicle label');
});

test('WS4 F-02 arrival dedup: sanitize twice is byte-stable on the day-1-only edge (migrated shape)', () => {
  // Migrated shape: arrival lives in the chronicle; the everyday journal is
  // legitimately EMPTY. The old fallback re-inserted mem_arrival → two
  // arrivals. The arrival-aware fallback keeps [] and converges.
  const world = createFreshWorldState();
  const migrated: WorldState = {
    ...world,
    memories: [], // empty everyday journal
    chronicle: [row('mem_arrival', 1)],
  };
  const warnings: string[] = [];
  const first = serializeWorldState(migrated, warnings);
  const loaded = deserializeWorldState(first).state;
  assert.equal(loaded.memories.length, 0, 'empty journal stays empty (arrival-aware fallback)');
  assert.equal(loaded.chronicle.some((m) => m.id === 'mem_arrival'), true, 'arrival lives in the chronicle');
  assert.equal(countArrivals(loaded), 1, 'exactly one arrival across both containers');
  const second = serializeWorldState(loaded);
  assert.equal(second, first, 'convergence: sanitize twice is byte-stable');
});

test('WS4 F-02 arrival dedup: fresh-world shape keeps the starter row with an empty chronicle', () => {
  const world = createFreshWorldState();
  assert.equal(world.memories.some((m) => m.id === 'mem_arrival'), true, 'fresh arrival in the journal');
  assert.equal(world.chronicle.length, 0, 'fresh chronicle empty — never manufactured');
  assert.equal(countArrivals(world), 1);
  const roundTripped = deserializeWorldState(serializeWorldState(world)).state;
  assert.equal(countArrivals(roundTripped), 1, 'round trip preserves exactly one arrival');
});

function countArrivals(world: WorldState): number {
  return (
    world.memories.filter((m) => m.id === 'mem_arrival').length +
    world.chronicle.filter((m) => m.id === 'mem_arrival').length
  );
}

// ---------------------------------------------------------------------------
// Two-container helpers + consumer semantics
// ---------------------------------------------------------------------------

test('WS4 helpers: has/count/prefix/union read both containers', () => {
  const world = createFreshWorldState();
  const staged: WorldState = {
    ...world,
    memories: [row('mem_garden_share_clara_5', 5), ...world.memories],
    chronicle: [row('mem_brass_clapper', 2), row('mem_teatable_chamomile_pear_tea', 4)],
  };
  assert.equal(hasJournalMemory(staged, 'mem_brass_clapper'), true, 'chronicle id found');
  assert.equal(hasJournalMemory(staged, 'mem_arrival'), true, 'journal id found');
  assert.equal(hasJournalMemory(staged, 'mem_nope'), false);
  assert.equal(hasJournalMemoryPrefix(staged, 'mem_teatable_'), true);
  assert.equal(hasJournalMemoryPrefix(staged, 'mem_garden_share_'), true);
  assert.equal(countJournalMemoriesByPrefix(staged, 'mem_teatable_'), 1);
  assert.equal(countJournalMemories(staged), 4, 'two-container count: 3 journal + 1 chronicle… 2 journal rows + starter + 2 chronicle');
  const union = journalMemoryUnion(staged);
  assert.equal(union.length, 4);
  // Union ordering: day descending; equal days put everyday rows first.
  assert.deepEqual(union.map((m) => m.day), [5, 4, 2, 1], 'day-descending union');
});

// ---------------------------------------------------------------------------
// Consumer-coverage grep guard (release-blocking; Deliverable 03 §3 Stage 4)
// ---------------------------------------------------------------------------

test('WS4 GREP GUARD (release-blocking): no direct world.memories reads outside sanctioned modules', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const srcRoot = path.resolve(here, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.d.ts')) files.push(full);
    }
  };
  walk(srcRoot);

  // Sanctioned direct-container modules:
  //  - migrations.ts: sanitizer internals + the migration MOVE
  //  - chronicle.ts: the helper implementations themselves
  //  - storage.ts: the save fingerprint (hashes BOTH containers) + import preview
  const ALLOWED = new Set(['migrations.ts', 'chronicle.ts', 'storage.ts']);
  const offenders: string[] = [];
  // SCOPE DISCLOSURE (independent review, 2026-12-03): this regex detects
  // METHOD-STYLE reads (`.memories.some(...)` / `.memories.length` / …). It
  // deliberately does NOT try to flag whole-array pass-through, indexing,
  // spread, for-of, or aliasing — those patterns occur in production ONLY as
  // producer plumbing feeding the sanctioned append helpers
  // (appendJournalMemoryRow / appendMemoryIfMissing; verified site-by-site at
  // review time: actions.ts, decorating.ts, mail.ts, community.ts,
  // exploration.ts, gardens.ts). Its green therefore proves "zero method-style
  // consumer reads", not "zero direct container access of any shape" — any
  // future NON-producer read of world.memories must still go through the
  // two-container helpers and will need this allow-list extended explicitly.
  const readPattern = /\.memories\??\.(some|filter|find|map|flatMap|reduce|length|includes)\b|\.memories\?\.(length|some)\b|\bmemories\?\.\s*length/;
  for (const file of files) {
    const base = path.basename(file);
    if (ALLOWED.has(base)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (readPattern.test(line) && !line.trim().startsWith('*') && !line.trim().startsWith('//')) {
        offenders.push(`${base}:${idx + 1}: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  assert.deepEqual(
    offenders,
    [],
    `direct world.memories reads found — route through the chronicle two-container helpers:\n${offenders.join('\n')}`,
  );
});

// ---------------------------------------------------------------------------
// Journal-cap interaction
// ---------------------------------------------------------------------------

test('WS4: the everyday journal keeps its 96-row cap; chronicle rows never consume it', () => {
  let world = createFreshWorldState();
  for (let i = 0; i < JOURNAL_MEMORY_CAP + 30; i++) {
    world = {
      ...world,
      memories: [{ ...row(`mem_garden_share_clara_${9000 + i}`, 9000 + i) }, ...world.memories],
    };
  }
  const res = deserializeWorldState(serializeWorldState(world));
  assert.equal(res.state.memories.length, JOURNAL_MEMORY_CAP, 'everyday cap enforced');
  assert.equal(res.state.chronicle.length, 0, 'chronicle untouched');
});
