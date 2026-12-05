// src/game/chronicle.ts
//
// Stage 2 / WS4 — the durable milestone chronicle + annual almanac (WorldState v14).
//
// Spec of record:
//   download/stage2-reconciliation/02-corrected-worldstate-v14-architecture.md §4/§5
//   download/stage2-reconciliation/03-gameplay-integrity-and-chronicle-compatibility.md §3/§4
//   download/stage2-reconciliation/06-final-stage2-implementation-specification.md §4 (migration MOVE)
//
// WHY THIS EXISTS: `world.memories` is a capped-96, newest-first projection
// (JOURNAL_MEMORY_CAP). Producible milestone rows (≈90 static ids + 4 festival
// rows per year) exceed the cap, so ordinary multi-year play permanently
// evicts one-time story beats, collection rows, and tradition memories. The
// chronicle is the CANONICAL, append-ordered home for milestone rows (cap 512,
// first breach ≈ Year 102 at the verified growth rate); `world.memories`
// remains the canonical bounded journal for everyday rows (fountain wishes,
// pond skips, garden shares).
//
// A row lives in EXACTLY ONE container. Consumers read through the
// two-container helpers below (the release-blocking grep guard pins this).
// Producers write through `appendJournalMemoryRow`, which routes by the
// authored classification table and owns cross-container dedup + cap overflow.

import type { JournalMemory, WorldState, YearAlmanacSummary, ResidentId } from './types';
import { RESIDENT_ORDER } from './residents';
import { SEASONAL_FESTIVALS, hasAttendedFestivalInYear } from './seasonalRotation';
// NOTE (layer boundaries): chronicle.ts deliberately does NOT import
// everyday.ts — the practice-counter snapshot is derived by the CALLER
// (storage.ts, which owns the day-advance seam) and passed in as a parameter.
// Importing everyday here would close the dependency cycle
// everyday → exploration → community → gardens → activities → chronicle.

/**
 * Chronicle capacity (append-ordered, oldest at index 0). At the verified
 * growth rate (≈90 static rows + 4 festival rows/year from Year 2) the cap
 * first binds ≈ Year 102 — no overflow in any modeled playthrough. Do not
 * lower this to force the save-size gate (explicitly rejected path, Deliverable 04 §5).
 */
export const CHRONICLE_CAP = 512;

/** Repeatable-annual family: droppable at cap (attendance survives in festivalAttended_*_y* sideFlags). */
const FESTIVAL_PREFIX = 'mem_festival_';

// ---------------------------------------------------------------------------
// Classification table (authored rulings; golden-table enforced, fail-loud)
// ---------------------------------------------------------------------------

/**
 * Everyday deny-list — checked FIRST. `mem_garden_share_<res>_<day>` is the
 * only unbounded repeatable producer (gardens.ts 15% roll) and would churn the
 * shelf within months. `mem_fountain_wish` / `mem_pond_skip` are one-time
 * rituals with everyday tone and no milestone consumer (Deliverable 03 §4.3).
 */
const EVERYDAY_PREFIXES: readonly string[] = ['mem_garden_share_'];
const EVERYDAY_IDS: ReadonlySet<string> = new Set(['mem_fountain_wish', 'mem_pond_skip']);

/**
 * Chronicle allow-list families. Every producer id in the codebase matches
 * exactly one entry; the golden-table test (chronicle.test.ts) scans the
 * source for `mem_` literals and template families and FAILS LOUD on any id
 * that matches no entry — new producers must be classified explicitly, never
 * silently stranded in the evictable journal and never silently shelved.
 */
const CHRONICLE_PREFIXES: readonly string[] = [
  'mem_photo_first_', // collection identity (canonicalized in world.collections, WS3)
  'mem_fish_first_', // collection identity (canonicalized in world.collections, WS3)
  'mem_explored_', // wild-hollow firsts
  'mem_side_', // personal-story arcs (herb loaf, chalk zine, jun's watch, …)
  'mem_teatable_', // one-time per beverage (4); re-points cottage memento + ritual count
  'mem_lr_', // shared-activity completion rows (guard no longer depends on presence)
  'mem_inv_', // shared-activity completion rows (invitation era)
  'mem_festival_', // repeatable-annual tier (attendance recoverable from sideFlags)
  'mem_recipe_first_', // one-time per hearth recipe
  'mem_bakery_', // Hearth & Crumb firsts and notes
  'mem_greenhouse_', // greenhouse firsts and notes
  'mem_nook_', // Linden Book Nook firsts and notes
  'mem_cw_', // Copperwheel Cottage firsts, notes, and admired projects
  'mem_woodshop_', // Pinecone Woodshop firsts (WP-C: bench, plans, tea, joinery look)
  'mem_book_', // bookshelf one-time reads
  'mem_community_', // community project completion rows
  'mem_pursuit_', // Stage 4 WP-A — resident pursuit stage-turn milestones (dedupe-safe; one per stage turn)
];

/**
 * Chronicle exact ids (one-time lore/story beats and firsts with no family
 * prefix — the F-07 no-prefix milestone writers).
 */
const CHRONICLE_IDS: ReadonlySet<string> = new Set([
  'mem_arrival', // one-time lore first; moves with its real row; fallback is arrival-aware
  'mem_brass_clapper',
  'mem_bell_mystery',
  'mem_lost_postcard',
  'mem_postcard_sent',
  'mem_bell_restored',
  'mem_chamomile_tea',
  'mem_fountain_fixed',
  'mem_gazebo_cleared',
  'mem_moon_petals',
  'mem_reconciliation_bread',
  'mem_reconciliation_truth',
  'mem_first_postcard_reply',
  'mem_stamp_collector_half',
  'mem_stamp_collector_all',
  'mem_sorrel_garden_bloom',
  'mem_cottage_decor_first',
  'mem_orchard_harvest',
  'mem_bee_log',
  'mem_cottage_hearth',
  'mem_meadow_posy',
  'mem_old_well_seeds',
  'mem_pond_iris_seeds',
  'mem_rise_vista',
]);

/** Precedence: deny-list first, then allow-list, then default everyday. */
export function isChronicleRow(memoryId: string): boolean {
  if (EVERYDAY_IDS.has(memoryId)) return false;
  for (const p of EVERYDAY_PREFIXES) {
    if (memoryId.startsWith(p)) return false;
  }
  if (CHRONICLE_IDS.has(memoryId)) return true;
  for (const p of CHRONICLE_PREFIXES) {
    if (memoryId.startsWith(p)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Two-container helpers — the ONLY sanctioned read path for journal memory
// rows outside migrations.ts (sanitizer internals) and storage.ts (revision
// hash + import preview). The consumer-coverage grep guard test enforces this.
// ---------------------------------------------------------------------------

/** The milestone chronicle (append-ordered; [] on fresh and migrated defaults). */
export function getChronicle(world: Pick<WorldState, 'chronicle'>): JournalMemory[] {
  return world.chronicle ?? [];
}

/** Does the id exist in the journal OR the chronicle? */
export function hasJournalMemory(
  world: Pick<WorldState, 'memories' | 'chronicle'>,
  memoryId: string,
): boolean {
  return (
    world.memories.some((m) => m.id === memoryId) ||
    getChronicle(world).some((m) => m.id === memoryId)
  );
}

/** Does any row id start with the exact prefix, in either container? */
export function hasJournalMemoryPrefix(
  world: Pick<WorldState, 'memories' | 'chronicle'>,
  prefix: string,
): boolean {
  return (
    world.memories.some((m) => m.id.startsWith(prefix)) ||
    getChronicle(world).some((m) => m.id.startsWith(prefix))
  );
}

/** How many row ids start with the exact prefix, in either container? */
export function countJournalMemoriesByPrefix(
  world: Pick<WorldState, 'memories' | 'chronicle'>,
  prefix: string,
): number {
  return (
    world.memories.filter((m) => m.id.startsWith(prefix)).length +
    getChronicle(world).filter((m) => m.id.startsWith(prefix)).length
  );
}

/** Two-container row count (pulse/pause/heuristics aggregates — F-19 semantics). */
export function countJournalMemories(world: Pick<WorldState, 'memories' | 'chronicle'>): number {
  return world.memories.length + getChronicle(world).length;
}

/**
 * The union projection for display surfaces (memories tab, People-card
 * samples): everyday rows (newest-first, prepend order) + chronicle rows
 * (reversed to newest-first), interleaved by day descending — stable within
 * equal days (everyday rows before chronicle rows of the same day, matching
 * the prepend convention). Pure; deterministic; RNG-free.
 */
export function journalMemoryUnion(
  world: Pick<WorldState, 'memories' | 'chronicle'>,
): JournalMemory[] {
  const chronicleNewestFirst = [...getChronicle(world)].reverse();
  const merged: Array<{ row: JournalMemory; source: 0 | 1; index: number }> = [];
  world.memories.forEach((row, index) => merged.push({ row, source: 0, index }));
  chronicleNewestFirst.forEach((row, index) => merged.push({ row, source: 1, index }));
  merged.sort((a, b) => {
    if (a.row.day !== b.row.day) return b.row.day - a.row.day; // newest day first
    if (a.source !== b.source) return a.source - b.source; // everyday before chronicle
    return a.index - b.index; // stable within a container
  });
  return merged.map((m) => m.row);
}

// ---------------------------------------------------------------------------
// The shared append helper — the single write path for journal memory rows.
// ---------------------------------------------------------------------------

export interface AppendJournalMemoryResult {
  /** New everyday-journal array (unchanged reference when nothing changed). */
  memories: JournalMemory[];
  /** New chronicle array (unchanged reference when nothing changed). */
  chronicle: JournalMemory[];
  /** True when the row was newly written into its destination container. */
  appended: boolean;
  /** Rows dropped by cap overflow (every drop is warned; static rows never drop). */
  dropped: JournalMemory[];
}

function chronicleIndexOf(chronicle: JournalMemory[], id: string): number {
  return chronicle.findIndex((m) => m.id === id);
}

function memoriesIndexOf(memories: JournalMemory[], id: string): number {
  return memories.findIndex((m) => m.id === id);
}

/**
 * Two-tier, never-silent overflow policy (Deliverable 03 §4.2): at cap, drop
 * NEWEST repeatable-annual rows first (`mem_festival_*` — attendance survives
 * in `festivalAttended_*_y*` sideFlags; the dropped row's exact day/phase is
 * lost and disclosed). Static one-time rows are NEVER dropped; if the shelf
 * fills with only static rows the policy refuses to append and surfaces a loud
 * warning — a design-level alarm, not silent data loss.
 */
function makeChronicleRoom(
  chronicle: JournalMemory[],
  warnings: string[] | undefined,
): { chronicle: JournalMemory[]; dropped: JournalMemory[] } {
  const dropped: JournalMemory[] = [];
  const next = [...chronicle];
  while (next.length >= CHRONICLE_CAP) {
    let dropIdx = -1;
    for (let i = next.length - 1; i >= 0; i--) {
      if (next[i].id.startsWith(FESTIVAL_PREFIX)) {
        dropIdx = i;
        break;
      }
    }
    if (dropIdx === -1) {
      // Shelf full of static rows — refuse to drop; the caller refuses the
      // append. Unreachable before ≈Year 102 at the verified growth rate.
      const warn =
        `chronicle overflow: cap ${CHRONICLE_CAP} reached with no droppable repeatable-annual rows; ` +
        `new milestone row refused (design-level alarm — report this save)`;
      if (warnings) warnings.push(warn);
      else console.warn(`[little-somewhere chronicle] ${warn}`);
      return { chronicle: next, dropped };
    }
    const [removed] = next.splice(dropIdx, 1);
    dropped.push(removed);
    const warn = `chronicle overflow: dropped repeatable-annual row ${removed.id} at cap ${CHRONICLE_CAP} (attendance survives in festivalAttended_* sideFlags)`;
    if (warnings) warnings.push(warn);
    else console.warn(`[little-somewhere chronicle] ${warn}`);
  }
  return { chronicle: next, dropped };
}

/**
 * Append one journal memory row through the classification table.
 *
 * - Chronicle-classified ids: dedupe across BOTH containers, then append to
 *   the chronicle (append-ordered; cap overflow two-tier). A row that still
 *   lives in the everyday journal (pre-MOVE shape) blocks a re-append.
 * - Everyday ids: dedupe in the journal, then PREPEND (existing newest-first
 *   semantics; the JOURNAL_MEMORY_CAP sanitizer trim is unchanged).
 *
 * Pure: never mutates the input world. Warnings go to the optional sink, else
 * console.warn with a `[little-somewhere chronicle]` prefix (observable, doc 03 §7).
 */
export function appendJournalMemoryRow(
  world: Pick<WorldState, 'memories' | 'chronicle'>,
  row: JournalMemory,
  warnings?: string[],
): AppendJournalMemoryResult {
  const memories = world.memories;
  const chronicle = world.chronicle ?? [];
  if (isChronicleRow(row.id)) {
    // Cross-container dedup: the id may still live in the bounded journal
    // (pre-MOVE saves, hand-authored fixtures) — a duplicate row must never
    // be written into the chronicle in that case.
    if (memoriesIndexOf(memories, row.id) !== -1 || chronicleIndexOf(chronicle, row.id) !== -1) {
      return { memories, chronicle, appended: false, dropped: [] };
    }
    const room = makeChronicleRoom(chronicle, warnings);
    if (room.chronicle.length >= CHRONICLE_CAP && room.dropped.length === 0) {
      // Refused append (static-only shelf full) — surface loudly, change nothing.
      return { memories, chronicle, appended: false, dropped: [] };
    }
    return {
      memories,
      chronicle: [...room.chronicle, { ...row }],
      appended: true,
      dropped: room.dropped,
    };
  }
  // Everyday row — existing journal semantics (dedupe by id, prepend).
  if (memoriesIndexOf(memories, row.id) !== -1) {
    return { memories, chronicle, appended: false, dropped: [] };
  }
  return { memories: [row, ...memories], chronicle, appended: true, dropped: [] };
}

// ---------------------------------------------------------------------------
// Almanac — annual summary roll (pure recompute, guarded at the seam)
// ---------------------------------------------------------------------------

const DAYS_PER_YEAR = 40; // time.ts: DAYS_PER_SEASON(10) × SEASON_ORDER.length(4)

/**
 * Compute the almanac summary for a COMPLETED year from the year-end world
 * state. Pure recompute from (counters, previous entry) — no cursor, no
 * running snapshot mutation; a crash between roll and commit loses nothing
 * because the next sleep recomputes identically (Deliverable 02 §5.10).
 *
 * `prevEntry` is the summary of `year - 1` when present (post-migration live
 * years); without a predecessor, `favoriteNeighbors` is [] (documented — no
 * delta basis exists) and the friendship practice is recorded as derived.
 */
export function computeYearAlmanacSummary(
  world: WorldState,
  year: number,
  prevEntry: YearAlmanacSummary | undefined,
  practiceEndDerived: Record<string, number>,
): YearAlmanacSummary {
  const sf = world.sideFlags ?? {};

  // Festivals attended during the completed year (Year-1 legacy-OR-year-keyed
  // read so pre-year-scoped saves are not lost — Deliverable 02 §5.9).
  const festivals = SEASONAL_FESTIVALS.filter((f) =>
    hasAttendedFestivalInYear(sf, f.id, year),
  ).map((f) => f.id);

  // Community projects completed during the completed year (completedDay
  // within the year's day range; degenerate column — ~4 rows game-wide).
  const yearStartDay = (year - 1) * DAYS_PER_YEAR + 1;
  const yearEndDay = year * DAYS_PER_YEAR;
  const projectsCompleted = Object.values(world.communityProjects ?? {}).filter(
    (p) => typeof p?.completedDay === 'number' && p.completedDay >= yearStartDay && p.completedDay <= yearEndDay,
  ).length;

  // Lifetime everyday-practice counters at year end — derived by the caller
  // (storage.ts) from the deterministic everyday-practice profile and passed
  // in; see the layer-boundary note above.
  const practiceEnd: Record<string, number> = { ...practiceEndDerived };
  // F-11: the friendship counter is derived live and NON-monotonic (capped-12
  // invitation history + gift set) — the year-end snapshot is max-clamped
  // against the previous entry so a quiet year cannot regress the record.
  const prevFriendship = prevEntry?.practiceEnd?.friendship;
  if (typeof prevFriendship === 'number' && Number.isFinite(prevFriendship)) {
    practiceEnd.friendship = Math.max(practiceEnd.friendship ?? 0, prevFriendship);
  }

  // Player affinity snapshot at year end.
  const affinityEnd: Record<string, number> = {};
  for (const id of RESIDENT_ORDER) {
    affinityEnd[id] = world.playerRelations?.[id]?.affinity ?? 0;
  }

  // Favorite neighbors: ≤2 residents whose affinity ROSE vs the previous
  // entry, ranked by delta; RESIDENT_ORDER tiebreak; [] allowed (F-15).
  const favoriteNeighbors: ResidentId[] = [];
  if (prevEntry?.affinityEnd) {
    const deltas: Array<{ id: ResidentId; delta: number }> = [];
    for (const id of RESIDENT_ORDER) {
      const delta = (affinityEnd[id] ?? 0) - (prevEntry.affinityEnd?.[id] ?? 0);
      if (delta > 0) deltas.push({ id, delta });
    }
    deltas.sort((a, b) => {
      if (a.delta !== b.delta) return b.delta - a.delta; // largest delta first
      return RESIDENT_ORDER.indexOf(a.id) - RESIDENT_ORDER.indexOf(b.id); // RESIDENT_ORDER tiebreak
    });
    for (const d of deltas.slice(0, 2)) favoriteNeighbors.push(d.id);
  }

  return {
    year,
    backfilled: false,
    festivals,
    projectsCompleted,
    practiceEnd,
    affinityEnd,
    favoriteNeighbors,
  };
}

/** The year of a given day (40-day years; day 1-40 = Year 1). */
export function yearOfDay(day: number): number {
  return Math.floor((Math.max(1, Math.floor(day)) - 1) / DAYS_PER_YEAR) + 1;
}

/**
 * The year-boundary roll, evaluated inside advanceToNextDay (the single
 * production day-writer). Fires exactly once per completed year, guarded by
 * `!almanac[completedYear]` so re-rolls and interrupted rolls are safe
 * (crash-retry equivalence; Deliverable 02 §5.10). Returns the (possibly
 * unchanged) almanac record.
 */
export function rollYearAlmanac(
  state: WorldState,
  nextDay: number,
  practiceEndDerived: Record<string, number>,
): Record<number, YearAlmanacSummary> {
  const almanac = state.almanac ?? {};
  const completedYear = yearOfDay(state.day);
  if (yearOfDay(nextDay) <= completedYear) return almanac;
  if (almanac[completedYear]) return almanac; // already rolled (idempotent)
  return {
    ...almanac,
    [completedYear]: computeYearAlmanacSummary(
      state,
      completedYear,
      almanac[completedYear - 1],
      practiceEndDerived,
    ),
  };
}
