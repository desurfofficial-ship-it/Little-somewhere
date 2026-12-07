// src/game/residentPursuits.ts
//
// Stage 4 WP-A — Year 2+ resident pursuit chapters (WorldState v15).
//
// Spec of record: download/stage4-implementation/02-wp-a-investigation-design-and-schema-proposal.md
// (revision R1; independent review verdict APPROVE-WITH-FINDINGS, findings
// 1–5 resolved in design). Blueprint prescription:
// docs/design/LIFELONG-WORLD-DESIGN.md §5.2 — "compact per-resident
// lifeChapters / pursuitStage records rather than dozens of scattered
// sideFlags".
//
// Architecture (all reused, nothing new invented):
//   - the SINGLE day seam: evaluatePursuitStageTurns runs ONLY inside
//     advanceToNextDay (storage.ts), beside the annual almanac roll —
//     the exact pattern Stage 2 shipped for WS4;
//   - the memory factory: speaker-side rows go through
//     createNpcMemoryEntry + the proven cap-pressure path (memories.ts) so
//     the 14-slot buffer and the 6-permanent cap apply verbatim (pursuit
//     rows author at importance 5 — review finding 2; the honest guarantee:
//     the echo fires unless cap-evicted — under long-run pressure a newer
//     importance ≤ 4 permanent with a ≥ 101-day fresher createdDay out-scores
//     an older pursuit row, since the permanent eviction score is
//     importance × 100 + createdDay, and the People card + chronicle carry
//     the milestone regardless — wording per closure remediation Condition 3,
//     correcting the earlier absolute "dominates every importance ≤ 4
//     permanent" phrasing);
//   - the chronicle append: milestone rows go through
//     appendJournalMemoryRow (chronicle.ts) with the `mem_pursuit_`
//     classification family, so the golden producer scan stays exhaustive;
//   - the witness verb: applyPursuitWitness is called from BOTH commit
//     points of applyDialogueChoice (actions.ts) and deliberately NOT from
//     recordPlayerTalkAffinity, so gifts (giveGiftAction) and mail replies
//     (mail.ts) never witness (review finding 3, pinned A4b).
//
// Determinism: zero RNG, zero Date.now(), zero new time sources. Stage turns
// evaluate from (nextDay, registry, persisted record) with pure integer
// period math that mirrors time.ts / chronicle.ts exactly. Absent-entry
// semantics are pinned on BOTH sides (review finding 5): the sanitizer
// returns {} on absence; the evaluator's absent-entry default clamps
// stageStartedDay with the same max(1, day) rule the migrator uses.
//
// Copy discipline: every player-facing string in this module and in the
// pursuit echo module follows skills/cozy-character-dialogue/SKILL.md —
// zero hyphens or dashes, firsthand epistemic honesty, swap-test anchors,
// and Principle A final stages: ongoing practice states, never completion
// cliffs, never phrases promising specific future content.

import {
  JournalMemory,
  ResidentId,
  ResidentPursuitState,
  TimePhase,
  WorldState,
} from './types';
import { RESIDENT_ORDER } from './residents';
import {
  DAYS_PER_SEASON,
  NEXT_DAY_WAKE_MINUTE,
  SEASON_ORDER,
  getTimePhase,
} from './time';
import { createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { appendJournalMemoryRow, yearOfDay } from './chronicle';
import type { NpcMemoryEntry } from './types';

/** 40-day years — mirrors chronicle.ts DAYS_PER_YEAR (10-day seasons × 4). */
const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASON_ORDER.length;

/** Highest authored stage index. Stage 2 is the ongoing-practice state. */
export const MAX_PURSUIT_STAGE_INDEX = 2;

export type PursuitCadence = 'season' | 'year';

export interface ResidentPursuitStageDef {
  /** Player-facing People-card line (qualitative, season-neutral, no numbers). */
  label: string;
  /** Stage-turn chronicle milestone title. Authored for stages 1+ only. */
  milestoneTitle?: string;
  /** Stage-turn chronicle milestone summary. Authored for stages 1+ only. */
  milestoneSummary?: string;
}

export interface ResidentPursuitDef {
  /** Registry-only id (never persisted; the state derives it from the key). */
  id: string;
  /** How often the pursuit may advance: per 10-day season or per 40-day year. */
  cadence: PursuitCadence;
  /** Exactly three authored stages; stage 0 continues the Year-1 lore. */
  stages: readonly ResidentPursuitStageDef[];
}

// ---------------------------------------------------------------------------
// The authored registry — one pursuit per resident, continuing shipped lore
// (Year-1 storylines, LR arcs, blueprint §5.2 examples). Stage 0 labels are
// the Year-1 baseline continuation; stages 1 and 2 are the Year 2+ turns.
// Final stages describe ongoing practice only (review finding 10 note).
// ---------------------------------------------------------------------------

export const PURSUITS: Record<ResidentId, ResidentPursuitDef> = {
  arthur: {
    id: 'arthur_instruments',
    cadence: 'season',
    stages: [
      { label: 'Keeping the bell tower gears oiled and humming.' },
      {
        label: 'Restoring the old bench clock at his workbench, one escapement spring at a time.',
        milestoneTitle: 'Arthur began the bench clock restoration',
        milestoneSummary: 'Arthur set a battered bench clock on his workbench and started with the escapement spring.',
      },
      {
        label: 'The restored bench clock keeps time on the plaza for everyone to hear.',
        milestoneTitle: 'The bench clock joined the plaza',
        milestoneSummary: 'Arthur finished the bench clock and set it where the whole lane can hear its tick.',
      },
    ],
  },
  barnaby: {
    id: 'barnaby_upkeep',
    cadence: 'year',
    stages: [
      { label: 'Keeping the plaza boards tight and the ladder close.' },
      {
        label: 'Working through a quiet repair roster, one neat mortise at a time.',
        milestoneTitle: 'Barnaby started a quiet repair roster',
        milestoneSummary: 'Barnaby chalked a short list of plaza repairs and began with the wobbliest bench.',
      },
      {
        label: 'The plaza has marked a neat year of upkeep, and Barnaby checks it all the same.',
        milestoneTitle: 'A neat year of plaza upkeep',
        milestoneSummary: 'Barnaby walked the plaza with his wrench, checked every board twice, and called the year neat.',
      },
    ],
  },
  clara: {
    id: 'clara_oven_tradition',
    cadence: 'season',
    stages: [
      { label: 'Baking the familiar order the lane expects from her ovens.' },
      {
        label: 'Testing one seasonal bake each season to find what the ovens do best.',
        milestoneTitle: 'Clara began a seasonal bake test',
        milestoneSummary: 'Clara reserved one corner of the oven for a small seasonal experiment and took notes on the crust.',
      },
      {
        label: 'The seasonal rotation has become a quiet fixture of the bakery counter.',
        milestoneTitle: 'The seasonal rotation settled in',
        milestoneSummary: 'Clara kept the seasonal bake on the counter after the tests, and the lane kept asking for it.',
      },
    ],
  },
  jun: {
    id: 'jun_route_ledger',
    cadence: 'year',
    stages: [
      { label: 'Walking the delivery loop with the ledger in the canvas satchel.' },
      {
        label: 'Settling into a steadier route rhythm, stamped and filed the same evening.',
        milestoneTitle: 'Jun found a steadier route rhythm',
        milestoneSummary: 'Jun reworked the delivery loop so every parcel lands the same evening, and the ledger shows it.',
      },
      {
        label: 'The ledger holds its first full closed year, kept square in the satchel.',
        milestoneTitle: 'The route ledger closed its first year',
        milestoneSummary: 'Jun ruled a line under a full year of deliveries and squared the totals before dusk.',
      },
    ],
  },
  mina: {
    id: 'mina_heirloom',
    cadence: 'season',
    stages: [
      { label: 'Keeping the seed jars labeled and the soil damp.' },
      {
        label: 'Pairing greenhouse beds to cross pollinate an heirloom variety for seed stock.',
        milestoneTitle: 'Mina paired beds for heirloom seed stock',
        milestoneSummary: 'Mina set two greenhouse beds side by side so an heirloom variety can cross pollinate for seed.',
      },
      {
        label: 'The heirloom variety has taken root, and the seed jars finally carry its name.',
        milestoneTitle: 'The heirloom variety took root',
        milestoneSummary: 'Mina labeled a fresh jar from the heirloom rows; the variety is growing where she planned it.',
      },
    ],
  },
  nora: {
    id: 'nora_almanac_margins',
    cadence: 'year',
    stages: [
      { label: 'Keeping the almanac margins tidy and the ribbon flat.' },
      {
        label: 'Pressing this year\u2019s leaves and notes into the almanac margins.',
        milestoneTitle: 'Nora began the margin chronicle',
        milestoneSummary: 'Nora started pressing small leaves and margin notes into the almanac, one fair day at a time.',
      },
      {
        label: 'The annotated almanac is back on the shelf, margins full for the year.',
        milestoneTitle: 'The annotated almanac returned to the shelf',
        milestoneSummary: 'Nora closed the almanac with the year pressed into its margins and shelved it spine out.',
      },
    ],
  },
  pip: {
    id: 'pip_zine_issue_two',
    cadence: 'year',
    stages: [
      { label: 'Drawing chalk stars on the flagstones and pages for the zine.' },
      {
        label: 'Collecting neighbor stories for the second issue of the zine.',
        milestoneTitle: 'Pip began collecting stories for issue two',
        milestoneSummary: 'Pip announced the second zine issue and started collecting neighbor stories with a pencil stub.',
      },
      {
        label: 'Issue two of the zine is out on the bakery counter, margins doodled.',
        milestoneTitle: 'The zine\u2019s second issue is out',
        milestoneSummary: 'Pip stacked the second issue of the zine on the bakery counter where everyone can take one.',
      },
    ],
  },
  rowan: {
    id: 'rowan_grafting',
    cadence: 'year',
    stages: [
      { label: 'Tending the orchard rows the usual careful way.' },
      {
        label: 'Grafting new boughs on the north side of the orchard.',
        milestoneTitle: 'Rowan grafted new boughs',
        milestoneSummary: 'Rowan set grafts on the north orchard boughs and wrapped them in cloth against the wind.',
      },
      {
        label: 'The grafted boughs are settling into the orchard row, budding on schedule.',
        milestoneTitle: 'The grafted boughs settled in',
        milestoneSummary: 'Rowan unwrapped the grafts to find green buds taking; the new boughs belong to the row now.',
      },
    ],
  },
  sora: {
    id: 'sora_songbook',
    cadence: 'year',
    stages: [
      { label: 'Playing the melodies the lane knows by heart.' },
      {
        label: 'Gathering quiet melodies at dusk for a small songbook.',
        milestoneTitle: 'Sora began the small songbook',
        milestoneSummary: 'Sora started writing the lane\u2019s evening melodies into a small songbook, one dusk at a time.',
      },
      {
        label: 'The songbook is bound and shelved, ready for any quiet evening.',
        milestoneTitle: 'The songbook was bound and shelved',
        milestoneSummary: 'Sora bound the songbook with spare ribbon and set it beside the violin case on the shelf.',
      },
    ],
  },
  toby: {
    id: 'toby_sketchbook',
    cadence: 'year',
    stages: [
      { label: 'Filling the sketchbook one quiet page at a time.' },
      {
        label: 'Sketching the season\u2019s small things, from root curls to dragonfly wings.',
        milestoneTitle: 'Toby began the four season sketchbook',
        milestoneSummary: 'Toby dedicated a fresh sketchbook to the small things each season leaves behind.',
      },
      {
        label: 'The sketchbook is full and kept on the shelf, smudges and all.',
        milestoneTitle: 'The sketchbook was filled and kept',
        milestoneSummary: 'Toby filled the last page, left the smudges where they fell, and set the book on the shelf.',
      },
    ],
  },
};

// ---------------------------------------------------------------------------
// State helpers — fresh default, absent-entry default (R1 finding 5: ONE rule
// pinned on both the migrator and the evaluator).
// ---------------------------------------------------------------------------

/** Fresh worlds and migrated saves carry all ten residents at stage 0. */
export function createInitialResidentPursuits(day = 1): Partial<Record<ResidentId, ResidentPursuitState>> {
  const stageStartedDay = Math.max(1, Math.floor(day));
  const out: Partial<Record<ResidentId, ResidentPursuitState>> = {};
  for (const id of RESIDENT_ORDER) {
    out[id] = { stage: 0, stageStartedDay };
  }
  return out;
}

/**
 * The evaluator's absent-entry default — the SAME clamp the migrator uses
 * (max(1, day)), so a v15 payload missing the field and a migrated v14
 * payload produce identical evaluator-visible state (review finding 5).
 */
function absentPursuitState(currentDay: number): ResidentPursuitState {
  return { stage: 0, stageStartedDay: Math.max(1, Math.floor(currentDay)) };
}

// ---------------------------------------------------------------------------
// Witness hook (review finding 3 — corrected anchor). Called from BOTH commit
// points of applyDialogueChoice. Talk and shared-activity dialogue completions
// witness; pure gift giving (giveGiftAction) and mail replies
// (recordPlayerTalkAffinity callers outside applyDialogueChoice) do NOT.
// ---------------------------------------------------------------------------

/**
 * Record that the player talked with `residentId` on `day` during the
 * resident's current pursuit stage. Pure: returns a NEW record when something
 * changed, the SAME record reference when the day was already witnessed
 * (idempotent under repeated talks within one day). Creating an entry for an
 * absent resident uses the shared absent-entry clamp, so witnessing on day N
 * and evaluating on the N → N+1 seam matches the never-witnessed shape
 * exactly except for the added beat stamp.
 */
export function applyPursuitWitness(
  residentPursuits: WorldState['residentPursuits'],
  residentId: ResidentId,
  day: number,
): WorldState['residentPursuits'] {
  const safeDay = Math.max(1, Math.floor(day));
  const existing = residentPursuits[residentId];
  if (existing && existing.beatWitnessedDay === safeDay) return residentPursuits;
  const base = existing ?? absentPursuitState(safeDay);
  return {
    ...residentPursuits,
    [residentId]: { ...base, beatWitnessedDay: safeDay },
  };
}

// ---------------------------------------------------------------------------
// Stage-turn reducer (pure) — the seam's pursuit half, beside the almanac roll.
// ---------------------------------------------------------------------------

export interface PursuitStageTurn {
  residentId: ResidentId;
  /** The NEW stage index after the turn (1 or 2). */
  stage: number;
  /** The speaker-side memory tag the echo gates on (`pursuit_<id>_stage_<n>`). */
  tag: string;
}

export interface PursuitSeamInput {
  /** The world's CURRENT day (pre-advance; the clamp basis for absent entries). */
  day: number;
  residentPursuits: WorldState['residentPursuits'];
  /** The seam's already-pruned npcMemories clone (the reducer never mutates it). */
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>;
  /** The seam's cloned biographies record — a cap-evicted row folds its
   * durable facts through the proven write path before removal (Stage 2
   * WS5 discipline; seam-owned clone, mirrored by the npcMemories contract). */
  npcBiographies: WorldState['npcBiographies'];
  memories: JournalMemory[];
  chronicle: JournalMemory[];
}

export interface PursuitSeamResult {
  residentPursuits: WorldState['residentPursuits'];
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>;
  npcBiographies: WorldState['npcBiographies'];
  memories: JournalMemory[];
  chronicle: JournalMemory[];
  /** Turns that fired this seam, in RESIDENT_ORDER (deterministic append order). */
  turns: PursuitStageTurn[];
}

/**
 * Period index for a cadence — pure integer math mirroring time.ts /
 * chronicle.ts exactly: floor((day-1)/10) per season, floor((day-1)/40) per
 * year. A stage turns only when the index ADVANCES past the stage's start.
 */
function periodIndexOf(day: number, cadence: PursuitCadence): number {
  const safe = Math.max(1, Math.floor(day));
  const periodDays = cadence === 'season' ? DAYS_PER_SEASON : DAYS_PER_YEAR;
  return Math.floor((safe - 1) / periodDays);
}

/** The seam writes its rows at the wake minute — deterministic, never wall clock (review finding 6). */
const SEAM_CREATED_MINUTE = NEXT_DAY_WAKE_MINUTE;
const SEAM_PHASE: TimePhase = getTimePhase(NEXT_DAY_WAKE_MINUTE);

/**
 * Evaluate all pursuit stage turns for one day advance.
 *
 * Turn condition (design D4 + review finding 1): Year 2+ only
 * (`yearOfDay(nextDay) >= 2` — no turn can fire before day 41 in any world)
 * AND the cadence period index advanced past `stageStartedDay` AND the
 * current stage carries a witnessed beat (`beatWitnessedDay >=
 * stageStartedDay`). Progression gated on presence, never absence
 * (Principle B): unwitnessed stages hold indefinitely; nothing decays,
 * expires, or regresses (A2).
 *
 * On turn: advance the stage, stamp `stageStartedDay = nextDay`, reset the
 * witness, append one speaker-side permanent memory row (importance 5,
 * firsthand, tagged `pursuit_<id>_stage_<n>`) through the proven cap path,
 * and append one chronicle-classified milestone row through
 * appendJournalMemoryRow. Zero RNG anywhere.
 *
 * Purity: the input record and arrays are never mutated; every write is
 * copy-on-write. Several residents turning on one seam compose in
 * RESIDENT_ORDER (review finding 6 — pinned append order).
 */
export function evaluatePursuitStageTurns(input: PursuitSeamInput, nextDay: number): PursuitSeamResult {
  const safeNextDay = Math.max(1, Math.floor(nextDay));
  const currentDay = Math.max(1, Math.floor(input.day));
  const result: PursuitSeamResult = {
    residentPursuits: input.residentPursuits,
    npcMemories: input.npcMemories,
    npcBiographies: input.npcBiographies,
    memories: input.memories,
    chronicle: input.chronicle,
    turns: [],
  };
  if (yearOfDay(safeNextDay) < 2) return result;

  let pursuits = input.residentPursuits;
  let npcMemories = input.npcMemories;
  const npcBiographies = input.npcBiographies;
  let memories = input.memories;
  let chronicle = input.chronicle;
  let pursuitsCloned = false;
  let memoriesCloned = false;

  for (const rid of RESIDENT_ORDER) {
    const def = PURSUITS[rid];
    if (!def) continue;
    const record = pursuits[rid];
    const stage = record?.stage ?? 0;
    if (stage < 0 || stage >= MAX_PURSUIT_STAGE_INDEX) continue; // final stage is ongoing practice
    const stageStartedDay = record?.stageStartedDay ?? absentPursuitState(currentDay).stageStartedDay;
    const beat = record?.beatWitnessedDay;
    if (typeof beat !== 'number' || beat < stageStartedDay) continue;
    if (periodIndexOf(safeNextDay, def.cadence) <= periodIndexOf(stageStartedDay, def.cadence)) continue;

    const nextStage = stage + 1;
    const stageDef = def.stages[nextStage];
    if (!stageDef) continue;
    const tag = `pursuit_${rid}_stage_${nextStage}`;

    if (!pursuitsCloned) {
      pursuits = { ...pursuits };
      pursuitsCloned = true;
    }
    pursuits[rid] = {
      stage: nextStage,
      stageStartedDay: safeNextDay,
      // witness resets with the new stage — the next turn needs a fresh beat
      // (a stale beat from the previous stage must never count: the guard
      // above rejects beats older than stageStartedDay anyway).
    };

    // Speaker-side permanent memory row (echo gate key). importance 5 so the
    // row dominates every importance ≤ 4 permanent under the 6-permanent cap
    // pressure (review finding 2); the honest guarantee: the echo fires
    // unless cap-evicted — People card + chronicle carry the milestone
    // regardless.
    const memoryId = `npc_${tag}`;
    const entry = createNpcMemoryEntry({
      id: memoryId,
      eventId: memoryId,
      tag,
      category: 'event',
      subjectPlayer: false,
      subjectResidents: [rid],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: safeNextDay,
      createdMinute: SEAM_CREATED_MINUTE,
      importance: 5,
      retention: 'permanent',
      valence: 'warm',
      emotionalWeight: 64,
    });
    if (!memoriesCloned) {
      npcMemories = { ...npcMemories };
      memoriesCloned = true;
    }
    npcMemories[rid] = [...(npcMemories[rid] ?? [])];
    // The proven write path (memories.ts): dedupe by event id, then the
    // 14-slot buffer and the 6-permanent cap pressure apply verbatim with
    // the seam day as the retention clock, and a cap-evicted row folds its
    // durable facts into the seam's biographies clone before removal.
    recordNpcMemoryInPlace(npcMemories, rid, entry, safeNextDay, npcBiographies);

    // Player-facing chronicle milestone row through the classification table
    // (`mem_pursuit_` family). Dedupe-safe; a refused append (cap full)
    // changes nothing — the People-card line still carries the milestone.
    const stageRows = def.stages[nextStage];
    if (stageRows?.milestoneTitle && stageRows?.milestoneSummary) {
      const appended = appendJournalMemoryRow(
        { memories, chronicle },
        {
          id: `mem_pursuit_${rid}_stage_${nextStage}`,
          day: safeNextDay,
          phase: SEAM_PHASE,
          title: stageRows.milestoneTitle,
          summary: stageRows.milestoneSummary,
          residentId: rid,
        },
      );
      memories = appended.memories;
      chronicle = appended.chronicle;
    }

    result.turns.push({ residentId: rid, stage: nextStage, tag });
  }

  result.residentPursuits = pursuits;
  result.npcMemories = npcMemories;
  result.npcBiographies = npcBiographies;
  result.memories = memories;
  result.chronicle = chronicle;
  return result;
}

// ---------------------------------------------------------------------------
// Read-side — the People-card pursuit line (derived, never persisted UI state).
// ---------------------------------------------------------------------------

/**
 * The qualitative pursuit line for the People card (A3): the CURRENT stage's
 * authored label. Shown only for met residents — the journal builds met
 * cards only, and this derivation returns undefined for absent residents
 * whose stage the world has never recorded (fresh Year-1 worlds seed stage 0
 * for everyone, so in practice every met resident shows their line).
 * No numbers anywhere (Pillar 6).
 */
export function derivePursuitLine(
  world: Pick<WorldState, 'residentPursuits'>,
  residentId: ResidentId,
): string | undefined {
  const def = PURSUITS[residentId];
  if (!def) return undefined;
  const record = world.residentPursuits?.[residentId];
  const stage = record?.stage ?? 0;
  const stageDef = def.stages[Math.max(0, Math.min(MAX_PURSUIT_STAGE_INDEX, Math.floor(stage)))];
  return stageDef?.label;
}
