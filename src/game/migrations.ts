import {
  ActiveSharedActivity,
  ActiveSocialEncounter,
  CarryableItemId,
  CharacterEmotion,
  CottageHomeState,
  DailyActivitiesState,
  GreenhouseCropId,
  GreenhouseGrowthStage,
  GreenhousePlotState,
  BakeryState,
  GreenhouseState,
  InteriorLocation,
  InteriorOccupant,
  InvitationHistoryEntry,
  InvitationRecord,
  InvitationState,
  JournalMemory,
  NpcMemoryDetail,
  NpcMemoryEntry,
  NpcNpcRelation,
  NpcPerception,
  NpcRuntimeState,
  PersonalItemId,
  PlayerLocation,
  PlayerNpcRelation,
  RelationshipTier,
  ResidentActivityEntry,
  ResidentId,
  ResidentProgress,
  ResidentPursuitState,
  SeasonType,
  SocialGroup,
  SocialGroupMembership,
  GardenState,
  StoryFlags,
  TeachingState,
  TimePhase,
  TopicHistoryEntry,
  WeatherType,
  NookState,
  CopperwheelState,
  WoodshopState,
  WorldEventRecord,
  WorldPropPlacement,
  WorldState,
} from './types';

import {
  INVITATION_HISTORY_CAP,
  createInitialInvitationState,
  isInvitationLive,
} from './invitations';
import { KNOWLEDGE_IDS, SHARED_ACTIVITIES, createInitialTeachingState } from './activities';
import {
  RESIDENT_ORDER,
  createInitialResidentsProgress,
} from './residents';
import { createInitialStoryFlags } from './narrative';
import {
  MAX_ACTIVITY_HISTORY_PER_RESIDENT,
  MAX_WORLD_EVENTS,
  createInitialNpcActivityHistory,
  createInitialNpcRelations,
  createInitialPlayerRelations,
  getHeartLevel,
  getNpcPairKey,
} from './relationships';
import {
  DURABLE_MEMORY_TTL_DAYS,
  GOSSIP_MIN_CONFIDENCE,
  MAX_GOSSIP_HOPS,
  VALID_MEMORY_CATEGORIES,
  VALID_MEMORY_DISTORTIONS,
  VALID_MEMORY_PROVENANCES,
  VALID_MEMORY_RETENTIONS,
  VALID_MEMORY_SOURCE_KINDS,
  VALID_MEMORY_VALENCES,
  createEmptyNpcMemories,
  createInitialNpcMemories,
  createNpcMemoryEntry,
  decodeNpcMemoriesCompact,
  enforceResidentMemoryCapInPlace,
  foldNpcMemoriesIntoBiographies,
  isMemoryExpired,
  recordNpcMemoryInPlace,
} from './memories';
import {
  DAY_END_MINUTE,
  DAY_START_MINUTE,
  DEFAULT_START_MINUTE,
  SEASON_ORDER,
  clampMinuteOfDay,
  getSeasonForDay,
  getTimePhase,
} from './time';
import {
  DEFAULT_REGION_ID,
  PLAYER_DEFAULT_FACING,
  PLAYER_SPAWN,
  REGIONS,
  createInitialWorldProps,
  getSeatById,
  isPointWalkable,
} from './worldMap';
import { resolveAnySeatById } from './cottage';
import { createInitialNpcRuntime } from './simulation';
import {
  createInitialStorylines,
  hydrateStorylinesFromLegacyState,
  sanitizeStorylines,
} from './storylines';
import {
  MAX_ITEM_STACK,
  PERSONAL_ITEM_MAP,
  VALID_PERSONAL_ITEM_IDS,
  createStarterInventory,
} from './inventory';
import {
  COTTAGE_DOOR_SPAWN,
  COTTAGE_VASE_ITEMS,
  createInitialCottageState,
  createInitialDailyActivities,
  isInteriorPointWalkable,
} from './cottage';
import {
  GREENHOUSE_CROPS,
  GREENHOUSE_PLOT_COUNT,
  GREENHOUSE_DOOR_SPAWN,
  createInitialGreenhousePlot,
  createInitialGreenhouseState,
  isGreenhouseInteriorWalkable,
} from './greenhouse';
import { GARDENS, getGardenDef } from './gardens';
import { PHOTO_SUBJECTS } from './photography';
import { FISH_SPECIES_IDS } from './fishing';
import type {
  CanonicalCollections,
  ResidentBiography,
  YearAlmanacSummary,
} from './types';
import { SEASONAL_FESTIVALS, hasAttendedFestivalInYear } from './seasonalRotation';
import { CHRONICLE_CAP, isChronicleRow } from './chronicle';
import { BAKERY_DOOR_SPAWN, createInitialBakeryState, isBakeryInteriorWalkable } from './bakery';
import {
  NOOK_DOOR_SPAWN,
  createInitialNookState,
  isNookInteriorWalkable,
} from './bookNook';
import {
  COPPERWHEEL_DOOR_SPAWN,
  createInitialCopperwheelState,
  isCopperwheelInteriorWalkable,
} from './copperwheel';
import {
  WOODSHOP_DOOR_SPAWN,
  createInitialWoodshopState,
  isWoodshopInteriorWalkable,
} from './woodshop';
import {
  createInitialCommunityProjectsState,
  sanitizeCommunityProjectsState,
} from './community';
import {
  createInitialResidentPursuits,
  MAX_PURSUIT_STAGE_INDEX,
} from './residentPursuits';

export const CURRENT_SCHEMA_VERSION = 16;
export const DEFAULT_SIM_SEED = 18042;

/**
 * Stage 2 / WS6 — day-keyed sideFlags garbage collection (normative grammar,
 * Deliverable 06 §4.1).
 *
 * Exactly two families are eligible for pruning:
 *   `needDone_<residentId>_<day>`   (written via needFulfillmentKey, residentNeeds.ts)
 *   `gardenShare_<residentId>_<day>` (written/read at gardens.ts)
 * matched by EXACT family prefix. `<residentId>` draws from the 10-member
 * ResidentId union (no member contains `_`), so the day is unambiguously the
 * segment after the LAST underscore; it must parse as a canonical non-negative
 * decimal integer (`/^(0|[1-9][0-9]*)$/` — `String(parseInt(suffix, 10)) ===
 * suffix`). Keys with an empty, signed, decimal, leading-zero, or non-numeric
 * suffix are malformed and are preserved untouched (never pruned, never
 * rewritten).
 *
 * Boundary rule (single, unambiguous):
 *   entryDay <  currentDay → eligible for pruning
 *   entryDay === currentDay → preserve (current-day entries remain)
 *   entryDay >  currentDay → preserve (future-dated entries remain)
 * There is no `day <= world.day` pruning anywhere.
 *
 * The ONE shared helper serves both the runtime GC (advanceToNextDay) and the
 * one-time v14 migration prune — runtime ≡ migration semantics cannot drift.
 * Festival legacy keys (`festivalSpringBlossom`, …), year keys
 * (`festivalAttended_<festivalId>_y<year>` — the y-prefixed segment cannot
 * parse as a day), fishing/photography counters, `recipeFirstCooked_*`,
 * `lrCompleted_*`, and every unrelated entry are preserved by construction;
 * day-stamps live in VALUES, and this grammar never scans values.
 * `dailyLettersRead` is a dedicated top-level number[] field (not a sideFlag
 * at all) and is excluded from key-space GC structurally.
 *
 * Purity: operates on a clone and returns a NEW sideFlags record — the input
 * record is never mutated (immutable-clone guarantee, mirrored on the
 * npcMemories clone precedent in advanceToNextDay).
 */
export function pruneDayScopedSideFlags(
  sideFlags: Record<string, boolean | number | string> | undefined,
  currentDay: number,
): { record: Record<string, boolean | number | string>; prunedKeys: string[] } {
  const record: Record<string, boolean | number | string> = { ...(sideFlags ?? {}) };
  const prunedKeys: string[] = [];
  if (!Number.isFinite(currentDay) || currentDay < 1) {
    return { record, prunedKeys };
  }
  const DAY_SUFFIX_RE = /^(0|[1-9][0-9]*)$/;
  for (const key of Object.keys(record)) {
    const isNeedDone = key.startsWith('needDone_');
    const isGardenShare = key.startsWith('gardenShare_');
    if (!isNeedDone && !isGardenShare) continue;
    const lastUnderscore = key.lastIndexOf('_');
    const suffix = key.slice(lastUnderscore + 1);
    if (!DAY_SUFFIX_RE.test(suffix)) continue; // malformed → preserved untouched
    const entryDay = parseInt(suffix, 10);
    if (entryDay < currentDay) {
      delete record[key];
      prunedKeys.push(key);
    }
  }
  return { record, prunedKeys };
}

/**
 * Bounded-retention cap for the user-facing journal-memory projection
 * (systemic-reliability doc 03 §1 J-1/J-2).
 *
 * `world.memories` is a projection, not authoritative simulation state; every
 * other persisted collection is capped at append time, and this was the only
 * uncapped one (register F-SAVE-3 / SR-1). The headroom is deliberately
 * generous: the production content ceiling is ≈58 static `mem_*` ids, so the
 * cap can never trim a state the simulation itself produces — it only bounds
 * hand-edited or future-content states, deterministically (newest-first
 * slice at the sanitize choke point every save and load already flows
 * through). No schema bump: old saves converge at the next save.
 */
export const JOURNAL_MEMORY_CAP = 96;

export interface MigrationResult {
  state: WorldState;
  migratedFromVersion: number | null;
  warnings: string[];
}

const VALID_MOODS = new Set<ResidentProgress['mood']>([
  'peaceful',
  'wistful',
  'busy',
  'warm',
  'joyful',
]);
const VALID_EMOTIONS = new Set<CharacterEmotion>([
  'happy',
  'sad',
  'excited',
  'tired',
  'frustrated',
  'angry',
  'relaxed',
  'embarrassed',
  'curious',
  'surprised',
]);
const VALID_MEDIATION = new Set<StoryFlags['mediationStyle']>([
  'none',
  'gentle_truth',
  'shared_baking',
  'festival_ring',
]);
const VALID_WEATHERS = new Set<WeatherType>([
  'sunlit',
  'breezy',
  'misty_morning',
  'light_rain',
]);
const VALID_SEASONS = new Set<SeasonType>(SEASON_ORDER);
const VALID_ANIM_STATES = new Set<NpcRuntimeState['animState']>([
  'idle',
  'walk',
  'run',
  'sprint',
  'turn',
  'sit',
  'interact',
  'carry',
  'talk',
  'listen',
  'wave',
  'rest',
  'work',
  'sketch_read',
  'music',
  'converse',
  'admire',
]);
const VALID_CARRYABLE_IDS = new Set<CarryableItemId>([
  'water_pail',
  'rosemary_basket',
  'chalk_bundle',
  'tea_tray',
  'lost_parcel',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function clampNeed(value: unknown, fallback: number): number {
  return Math.max(0, Math.min(100, asFiniteNumber(value, fallback)));
}

export function createStarterMemories(): JournalMemory[] {
  return [
    {
      id: 'mem_arrival',
      day: 1,
      phase: 'morning',
      title: 'Moving Into Willow Step Cottage',
      summary:
        'Morning sunlight spilled across the cobblestone lane as I stepped onto my new porch.',
    },
  ];
}

/** Stage 2 / WS5 — fresh worlds fold their seeded starter memories (symmetric shape). */
function foldFreshWorldBiographies(npcMemories: Record<ResidentId, NpcMemoryEntry[]>): Partial<Record<ResidentId, ResidentBiography>> {
  const biographies: Partial<Record<ResidentId, ResidentBiography>> = {};
  foldNpcMemoriesIntoBiographies(npcMemories, biographies);
  return biographies;
}

export function createDefaultWorldState(): WorldState {
  const day = 1;
  const minuteOfDay = DEFAULT_START_MINUTE;
  const flags = createInitialStoryFlags();
  const residents = createInitialResidentsProgress();
  const starterInv = createStarterInventory();
  const starterDiscovered = Object.keys(starterInv) as PersonalItemId[];
  // Stage 2 / WS5: seeded npcMemories + the symmetric fresh fold happen FIRST
  // so the default world carries both containers coherently.
  const seededNpcMemories = createInitialNpcMemories(flags.claraArthurReconciled, day, minuteOfDay);
  const freshBiographies = foldFreshWorldBiographies(seededNpcMemories);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    simSeed: DEFAULT_SIM_SEED,
    regionId: DEFAULT_REGION_ID,
    day,
    minuteOfDay,
    season: getSeasonForDay(day).season,
    weather: 'sunlit',
    playerPos: { ...PLAYER_SPAWN },
    playerFacing: PLAYER_DEFAULT_FACING,
    playerPosture: 'standing',
    playerSeatId: null,
    playerHeldItem: null,
    worldProps: createInitialWorldProps(),
    residents,
    npcRuntime: createInitialNpcRuntime(minuteOfDay, flags.claraArthurReconciled, getSeasonForDay(day).season),
    playerRelations: createInitialPlayerRelations(residents),
    npcRelations: createInitialNpcRelations(flags.claraArthurReconciled),
    activeEncounters: [],
    worldEvents: [],
    npcActivityHistory: createInitialNpcActivityHistory(),
    topicHistory: {},
    lastTopicByResident: {},
    sideFlags: {},
    storylines: createInitialStorylines(),
    flags,
    memories: createStarterMemories(),
    npcMemories: seededNpcMemories,
    mailboxUnread: true,
    dailyLettersRead: [],
    bellRungCount: 0,
    playerLocation: 'exterior',
    exteriorPlayerPos: { ...PLAYER_SPAWN },
    exteriorPlayerFacing: PLAYER_DEFAULT_FACING,
    inventory: starterInv,
    discoveredItemIds: starterDiscovered,
    cottageState: createInitialCottageState(),
    dailyActivities: createInitialDailyActivities(),
    neighborGiftsReceived: [],
    greenhouseState: createInitialGreenhouseState(),
    bakeryState: createInitialBakeryState(),
    nookState: createInitialNookState(),
    copperwheelState: createInitialCopperwheelState(),
    woodshopState: createInitialWoodshopState(),
    invitations: createInitialInvitationState(),
    occupancy: null,
    teaching: createInitialTeachingState(),
    activeActivity: null,
    // Everyday Gameplay GA-1 — Community Projects (WorldState v12)
    communityProjects: createInitialCommunityProjectsState(),
    // NPC Intelligence Evolution — S4/S6 (optional; default empty so fresh,
    // sanitized, and post-step states all carry the same keys for round-trip).
    npcPerceptions: {},
    npcSocialGroups: [],
    // Gardening Expansion (v13) — empty gardens map for fresh state.
    gardens: {},
    // Stage 2 / WorldState v14 — canonical collections (WS3). Empty default on
    // BOTH fresh and migrated paths; identity accumulates through the capture
    // guards and the migration backfill. Manufactures no content.
    collections: { photos: [], fish: [] },
    // Stage 2 / WorldState v14 — milestone chronicle (WS4). Default [] on BOTH
    // paths — the starter mem_arrival row stays in the everyday journal on
    // fresh worlds and is never manufactured into the chronicle default [F-02].
    chronicle: [],
    // Stage 2 / WorldState v14 — annual almanac (WS4). Young saves carry no
    // entries; years roll at the advanceToNextDay seam.
    almanac: {},
    // Stage 2 / WorldState v14 — symmetric fresh fold (WS5).
    npcBiographies: freshBiographies,
    // Stage 4 WP-A / WorldState v15 — all ten residents seed stage 0 at day 1
    // so fresh and migrated shapes are identical (A6); the pursuit line
    // renders for met residents from the first day (stage 0 continues the
    // Year-1 lore honestly, nothing manufactured).
    residentPursuits: createInitialResidentPursuits(1),
  };
}

export function detectSchemaVersion(raw: unknown): number | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion)) {
    // The field exists, so the version claim is authoritative: an integer in
    // [1, ∞) is a real schema version (values above CURRENT_SCHEMA_VERSION
    // are handled by the migration chain's conservative path); garbage values
    // (negative, fractional) are NOT guessed into the legacy heuristic —
    // they are rejected as unrecognized (SR-9b).
    const v = Math.floor(raw.schemaVersion);
    return v >= 1 && v === raw.schemaVersion ? v : null;
  }
  // R1-P-02 (integration review round 1): a PRESENT-but-invalid claim (null,
  // string, boolean, ...) is authoritative-but-unreadable. It must not fall
  // through to the legacy v1 heuristic, which would silently rebuild v2-era
  // slices of a modern payload (familiarity resets, gameplay-created
  // npcRelations pairs destroyed) with zero warnings. Reject to the fresh-state
  // path (SR-9b contract): the load pipeline warns and tombstones the raw
  // payload, so nothing is unrecoverable.
  if ('schemaVersion' in raw) return null;
  // Legacy v1 saves had no schemaVersion field, but carried day + residents + flags
  if (typeof raw.day === 'number' && isRecord(raw.residents) && isRecord(raw.flags)) {
    return 1;
  }
  return null;
}

function sanitizeFlags(rawFlags: unknown, warnings: string[]): StoryFlags {
  const defaults = createInitialStoryFlags();
  if (!isRecord(rawFlags)) {
    warnings.push('flags missing or invalid; restored defaults');
    return defaults;
  }
  const mediation =
    typeof rawFlags.mediationStyle === 'string' &&
    VALID_MEDIATION.has(rawFlags.mediationStyle as StoryFlags['mediationStyle'])
      ? (rawFlags.mediationStyle as StoryFlags['mediationStyle'])
      : defaults.mediationStyle;

  return {
    heardBellMystery: asBoolean(rawFlags.heardBellMystery, defaults.heardBellMystery),
    foundPostcard: asBoolean(rawFlags.foundPostcard, defaults.foundPostcard),
    deliveredPostcard: asBoolean(rawFlags.deliveredPostcard, defaults.deliveredPostcard),
    brewedChamomileTea: asBoolean(rawFlags.brewedChamomileTea, defaults.brewedChamomileTea),
    borrowedBarnabyLadder: asBoolean(rawFlags.borrowedBarnabyLadder, defaults.borrowedBarnabyLadder),
    clearedGazeboIvy: asBoolean(rawFlags.clearedGazeboIvy, defaults.clearedGazeboIvy),
    foundBrassClapper: asBoolean(rawFlags.foundBrassClapper, defaults.foundBrassClapper),
    repairedFountain: asBoolean(rawFlags.repairedFountain, defaults.repairedFountain),
    plantedMoonPetals: asBoolean(rawFlags.plantedMoonPetals, defaults.plantedMoonPetals),
    mediationStyle: mediation,
    bellRestored: asBoolean(rawFlags.bellRestored, defaults.bellRestored),
    claraArthurReconciled: asBoolean(rawFlags.claraArthurReconciled, defaults.claraArthurReconciled),
    lanternsLit: asBoolean(rawFlags.lanternsLit, defaults.lanternsLit),
  };
}

function sanitizeResidents(rawResidents: unknown, warnings: string[]): Record<ResidentId, ResidentProgress> {
  const defaults = createInitialResidentsProgress();
  if (!isRecord(rawResidents)) {
    warnings.push('residents missing or invalid; restored defaults');
    return defaults;
  }
  const out = {} as Record<ResidentId, ResidentProgress>;
  for (const id of RESIDENT_ORDER) {
    const def = defaults[id];
    const entry = rawResidents[id];
    if (!isRecord(entry)) {
      out[id] = def;
      continue;
    }
    const rawTrust = asFiniteNumber(entry.trust, def.trust);
    const mood =
      typeof entry.mood === 'string' && VALID_MOODS.has(entry.mood as ResidentProgress['mood'])
        ? (entry.mood as ResidentProgress['mood'])
        : def.mood;
    out[id] = {
      trust: Math.max(0, Math.min(5, Math.round(rawTrust))),
      met: asBoolean(entry.met, def.met),
      talkedToday: asBoolean(entry.talkedToday, def.talkedToday),
      mood,
      lastDialogueId: typeof entry.lastDialogueId === 'string' ? entry.lastDialogueId : null,
    };
  }
  return out;
}

function sanitizeMemories(
  rawMemories: unknown,
  warnings?: string[],
  chronicle?: JournalMemory[],
  duplicateIdsInJournal?: Set<string>,
): JournalMemory[] {
  const fallback = createStarterMemories();
  if (!Array.isArray(rawMemories)) return fallback;
  const chronicleArrivalPresent = Array.isArray(chronicle)
    ? chronicle.some((m) => m.id === 'mem_arrival')
    : false;
  const out: JournalMemory[] = [];
  const seenIds = new Set<string>();
  let droppedRows = 0;
  let droppedNonRecordRows = 0;
  for (const item of rawMemories) {
    // R1-P-04 (integration review round 1): non-record rows were skipped
    // before the drop counters — a mixed array loaded with zero warnings.
    // Every drop warns (doc 03 §7).
    if (!isRecord(item)) {
      droppedNonRecordRows++;
      continue;
    }
    if (
      typeof item.id !== 'string' ||
      item.id.trim().length === 0 ||
      typeof item.title !== 'string' ||
      typeof item.summary !== 'string'
    ) {
      droppedRows++;
      continue;
    }
    if (seenIds.has(item.id)) continue;
    // Stage 2 / WS4: a row whose id is also present in the chronicle sheds its
    // journal copy — a row lives in exactly one container (chronicle copy is
    // canonical). Every shed warns.
    if (duplicateIdsInJournal?.has(item.id)) {
      warnings?.push(
        `journal memory row ${item.id} shed on load (canonical copy lives in the chronicle)`,
      );
      continue;
    }
    seenIds.add(item.id);
    const day = Math.max(1, Math.floor(asFiniteNumber(item.day, 1)));
    const phase =
      item.phase === 'morning' || item.phase === 'afternoon' || item.phase === 'golden' || item.phase === 'dusk'
        ? item.phase
        : 'morning';
    const resId =
      typeof item.residentId === 'string' && (RESIDENT_ORDER as readonly string[]).includes(item.residentId)
        ? (item.residentId as ResidentId)
        : undefined;
    out.push({
      id: item.id,
      day,
      phase,
      title: item.title,
      summary: item.summary,
      ...(resId ? { residentId: resId } : {}),
    });
  }
  if (out.length > JOURNAL_MEMORY_CAP) {
    const dropped = out.length - JOURNAL_MEMORY_CAP;
    out.length = JOURNAL_MEMORY_CAP;
    warnings?.push(
      `world.memories trimmed to JOURNAL_MEMORY_CAP on load (${dropped} rows dropped, first rows kept)`,
    );
  }
  if (droppedRows > 0) {
    warnings?.push(`journal memory rows with empty or malformed ids dropped on load (${droppedRows})`);
  }
  if (droppedNonRecordRows > 0) {
    warnings?.push(`journal memory rows with non-object shapes dropped on load (${droppedNonRecordRows})`);
  }
  // Stage 2 / F-02 — the empty-journal fallback is ARRIVAL-AWARE: when the
  // chronicle already carries the starter arrival row, an empty everyday
  // journal is legitimate (the arrival moved into the chronicle) and
  // re-inserting the starter row would duplicate it. Without a chronicle
  // arrival (v13 call sites, fresh-world corruption edges) the fallback keeps
  // its historical semantics.
  if (out.length > 0) return out;
  return chronicleArrivalPresent ? [] : fallback;
}

/**
 * Stage 2 / WS4 wrapper: the sanitizeWorldState call site passes the sanitized
 * chronicle so the everyday journal sheds cross-container duplicate ids and
 * the empty fallback is arrival-aware [F-02].
 */
function sanitizeMemoriesWithChronicleContext(
  rawMemories: unknown,
  chronicle: JournalMemory[],
  duplicateIdsInJournal: Set<string>,
  warnings: string[],
): JournalMemory[] {
  return sanitizeMemories(rawMemories, warnings, chronicle, duplicateIdsInJournal);
}

function sanitizeNpcRuntime(
  rawRuntime: unknown,
  minuteOfDay: number,
  reconciled: boolean,
  warnings: string[],
  season?: import('./types').SeasonType,
): Record<ResidentId, NpcRuntimeState> {
  const defaults = createInitialNpcRuntime(minuteOfDay, reconciled, season);
  if (!isRecord(rawRuntime)) {
    return defaults;
  }
  const out = {} as Record<ResidentId, NpcRuntimeState>;
  for (const id of RESIDENT_ORDER) {
    const def = defaults[id];
    const entry = rawRuntime[id];
    if (!isRecord(entry)) {
      out[id] = def;
      continue;
    }

    const reservedSeatId =
      typeof entry.reservedSeatId === 'string' && getSeatById(entry.reservedSeatId)
        ? entry.reservedSeatId
        : null;
    const posture =
      entry.posture === 'sitting' && reservedSeatId ? 'sitting' : 'standing';

    let posX = def.position.x;
    let posZ = def.position.z;
    if (posture === 'sitting' && reservedSeatId) {
      const seat = getSeatById(reservedSeatId);
      if (seat) {
        posX = seat.seatPos.x;
        posZ = seat.seatPos.z;
      }
    } else if (isRecord(entry.position)) {
      const cx = asFiniteNumber(entry.position.x, def.position.x);
      const cz = asFiniteNumber(entry.position.z, def.position.z);
      if (isPointWalkable(cx, cz, 0.35)) {
        posX = cx;
        posZ = cz;
      } else {
        warnings.push(`npcRuntime.${id}.position clamped back to schedule slot`);
      }
    }

    const animState =
      typeof entry.animState === 'string' && VALID_ANIM_STATES.has(entry.animState as NpcRuntimeState['animState'])
        ? (entry.animState as NpcRuntimeState['animState'])
        : def.animState;

    const waypoints = Array.isArray(entry.waypoints)
      ? entry.waypoints
          .filter((wp): wp is Record<string, unknown> => isRecord(wp))
          .map((wp) => ({
            x: asFiniteNumber(wp.x, posX),
            z: asFiniteNumber(wp.z, posZ),
          }))
          .filter((wp) => isPointWalkable(wp.x, wp.z, 0.35))
      : [];

    let targetX = def.targetPos.x;
    let targetZ = def.targetPos.z;
    if (isRecord(entry.targetPos)) {
      const tx = asFiniteNumber(entry.targetPos.x, def.targetPos.x);
      const tz = asFiniteNumber(entry.targetPos.z, def.targetPos.z);
      if (isPointWalkable(tx, tz, 0.35)) {
        targetX = tx;
        targetZ = tz;
      }
    }

    const partner =
      typeof entry.socialPartnerId === 'string' &&
      (RESIDENT_ORDER as readonly string[]).includes(entry.socialPartnerId) &&
      entry.socialPartnerId !== id
        ? (entry.socialPartnerId as ResidentId)
        : null;

    const emotion =
      typeof entry.emotion === 'string' && VALID_EMOTIONS.has(entry.emotion as CharacterEmotion)
        ? (entry.emotion as CharacterEmotion)
        : def.emotion;

    const rawNeeds = isRecord(entry.needs) ? entry.needs : {};

    out[id] = {
      position: { x: posX, z: posZ },
      facing: asFiniteNumber(entry.facing, def.facing),
      animState,
      walkPhase: Math.max(0, asFiniteNumber(entry.walkPhase, 0)),
      currentActivityId:
        typeof entry.currentActivityId === 'string' ? entry.currentActivityId : def.currentActivityId,
      currentPlaceName:
        typeof entry.currentPlaceName === 'string' ? entry.currentPlaceName : def.currentPlaceName,
      currentActivityLabel:
        typeof entry.currentActivityLabel === 'string'
          ? entry.currentActivityLabel
          : def.currentActivityLabel,
      targetPos: { x: targetX, z: targetZ },
      targetFacing: asFiniteNumber(entry.targetFacing, def.targetFacing),
      waypoints,
      activityUntilMinute: clampMinuteOfDay(
        asFiniteNumber(entry.activityUntilMinute, def.activityUntilMinute),
      ),
      stuckSeconds: Math.max(0, asFiniteNumber(entry.stuckSeconds, 0)),
      socialPartnerId: partner,
      socialCooldownUntilMinute: Math.max(
        0,
        asFiniteNumber(entry.socialCooldownUntilMinute, def.socialCooldownUntilMinute),
      ),
      emotion,
      emotionIntensity: Math.max(0, Math.min(1, asFiniteNumber(entry.emotionIntensity, def.emotionIntensity))),
      emotionUntilMinute: Math.max(0, asFiniteNumber(entry.emotionUntilMinute, def.emotionUntilMinute)),
      needs: {
        energy: clampNeed(rawNeeds.energy, def.needs.energy),
        social: clampNeed(rawNeeds.social, def.needs.social),
        hunger: clampNeed(rawNeeds.hunger, def.needs.hunger),
        fulfillment: clampNeed(rawNeeds.fulfillment, def.needs.fulfillment),
      },
      posture,
      reservedSeatId,
      goalUtility: Math.max(0, asFiniteNumber(entry.goalUtility, def.goalUtility)),
      goalCommittedUntilMinute: Math.max(
        0,
        asFiniteNumber(entry.goalCommittedUntilMinute, def.goalCommittedUntilMinute),
      ),
      lastGreetedPlayerMinute: asFiniteNumber(entry.lastGreetedPlayerMinute, def.lastGreetedPlayerMinute),
      activeBubbleText: typeof entry.activeBubbleText === 'string' ? entry.activeBubbleText : null,
      activeBubbleUntilMinute: Math.max(0, asFiniteNumber(entry.activeBubbleUntilMinute, 0)),
      targetLookPos:
        isRecord(entry.targetLookPos) &&
        typeof entry.targetLookPos.x === 'number' &&
        typeof entry.targetLookPos.z === 'number' &&
        Number.isFinite(entry.targetLookPos.x) &&
        Number.isFinite(entry.targetLookPos.z)
          ? { x: entry.targetLookPos.x, z: entry.targetLookPos.z }
          : null,
      currentSpeed: Math.max(0, asFiniteNumber(entry.currentSpeed, 0)),
      blockedActivityIds: Array.isArray(entry.blockedActivityIds)
        ? entry.blockedActivityIds
            .filter((s): s is string => typeof s === 'string' && s.length > 0)
            .slice(-4)
        : [],
      // QA-SIM D1: unstuckSeconds is ephemeral (never persisted). Default to 0
      // so fresh, sanitized, and cloned runtimes all carry the same key, keeping
      // save/load round-trip byte-identical and twin-determinism intact.
      unstuckSeconds: 0,
    };
  }
  return out;
}

function sanitizePlayerRelations(
  raw: unknown,
  residents: Record<ResidentId, ResidentProgress>,
): Record<ResidentId, PlayerNpcRelation> {
  const defaults = createInitialPlayerRelations(residents);
  if (!isRecord(raw)) return defaults;

  const out = {} as Record<ResidentId, PlayerNpcRelation>;
  for (const id of RESIDENT_ORDER) {
    const def = defaults[id];
    const entry = raw[id];
    if (!isRecord(entry)) {
      out[id] = def;
      continue;
    }
    const negativeCount = Math.max(0, Math.floor(asFiniteNumber(entry.negativeCount, 0)));
    const rawAffinity = Math.max(0, Math.min(100, Math.round(asFiniteNumber(entry.affinity, def.affinity))));
    const affinity =
      negativeCount > 0 || rawAffinity > 0
        ? rawAffinity
        : Math.max(residents[id].trust * 20, rawAffinity);
    const mood =
      typeof entry.mood === 'string' && VALID_MOODS.has(entry.mood as ResidentProgress['mood'])
        ? (entry.mood as ResidentProgress['mood'])
        : residents[id].mood;
    const lastEmotion =
      typeof entry.lastEmotion === 'string' && VALID_EMOTIONS.has(entry.lastEmotion as CharacterEmotion)
        ? (entry.lastEmotion as CharacterEmotion)
        : def.lastEmotion;

    out[id] = {
      residentId: id,
      affinity,
      familiarity: Math.max(0, Math.floor(asFiniteNumber(entry.familiarity, def.familiarity))),
      dailyAffinityGained: Math.max(
        0,
        Math.min(20, Math.floor(asFiniteNumber(entry.dailyAffinityGained, 0))),
      ),
      talkedCount: Math.max(0, Math.floor(asFiniteNumber(entry.talkedCount, def.talkedCount))),
      lastTalkDay:
        typeof entry.lastTalkDay === 'number' && Number.isFinite(entry.lastTalkDay) && entry.lastTalkDay >= 1
          ? Math.floor(entry.lastTalkDay)
          : null,
      lastTalkPhase:
        entry.lastTalkPhase === 'morning' ||
        entry.lastTalkPhase === 'afternoon' ||
        entry.lastTalkPhase === 'golden' ||
        entry.lastTalkPhase === 'dusk'
          ? entry.lastTalkPhase
          : null,
      mood,
      moodUntilMinute: Math.max(0, asFiniteNumber(entry.moodUntilMinute, 0)),
      reliability: Math.max(0, Math.min(100, Math.round(asFiniteNumber(entry.reliability, def.reliability)))),
      negativeCount,
      favorsCompleted: Math.max(0, Math.floor(asFiniteNumber(entry.favorsCompleted, 0))),
      giftsGiven: Math.max(0, Math.floor(asFiniteNumber(entry.giftsGiven, 0))),
      lastEmotion,
    };
    residents[id].trust =
      negativeCount > 0
        ? Math.min(5, getHeartLevel(affinity))
        : Math.min(5, Math.max(residents[id].trust, getHeartLevel(affinity)));
  }
  return out;
}

function sanitizeNpcRelations(
  raw: unknown,
  reconciled: boolean,
  warnings?: string[],
): Record<string, NpcNpcRelation> {
  const defaults = createInitialNpcRelations(reconciled);
  if (!isRecord(raw)) return defaults;

  const out: Record<string, NpcNpcRelation> = { ...defaults };
  // Reference-resolution rule (doc 03 §2 / SR-3): a persisted relation pair
  // must resolve to two REGISTERED residents. Pairs the baseline registry
  // does not seed are still legitimate — the tick engine creates them through
  // autonomous socialization (applyNpcSocialRelationInPlace / stampNpcGossip
  // InPlace) — so they are accepted. Pairs naming unregistered ids are
  // impossible for the simulation to produce and are dropped with a warning.
  // Non-canonical key spellings are re-keyed deterministically (the production
  // writer getNpcPairKey canonicalizes lexicographically).
  const residentSet = new Set<string>(RESIDENT_ORDER);
  let droppedUnknownPairs = 0;
  let normalizedNonCanonical = 0;
  // Adversarial-review AR-2 (doc 09): two spellings of one pair (canonical and
  // reversed) both re-key to the same canonical key; without a written-set the
  // last-processed entry silently overrode the first. Collapse keep-first with
  // a warning, mirroring the SR-8 duplicate-id semantics.
  const writtenKeys = new Set<string>();
  let collapsedDuplicatePairs = 0;
  for (const [rawKey, entry] of Object.entries(raw)) {
    if (!isRecord(entry)) continue;
    const parts = rawKey.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1] || parts[0] === parts[1]) continue;
    if (!residentSet.has(parts[0]) || !residentSet.has(parts[1])) {
      droppedUnknownPairs++;
      continue;
    }
    const key = getNpcPairKey(parts[0] as ResidentId, parts[1] as ResidentId);
    if (key !== rawKey) normalizedNonCanonical++;
    const def = defaults[key];
    const isArthurPair = parts[0] === 'arthur' || parts[1] === 'arthur';
    const fallbackAffinity = def ? def.affinity : isArthurPair ? 10 : 24;
    const fallbackTension = def ? def.tension : isArthurPair ? 10 : 0;
    const fallbackTags = def ? def.sharedTags : [];
    const affinity = Math.max(-50, Math.min(100, Math.round(asFiniteNumber(entry.affinity, fallbackAffinity))));
    const tension = Math.max(0, Math.min(100, Math.round(asFiniteNumber(entry.tension, fallbackTension))));
    const sharedTags = Array.isArray(entry.sharedTags)
      ? entry.sharedTags.filter((t): t is string => typeof t === 'string').slice(-6)
      : fallbackTags;
    const sanitizedRel: NpcNpcRelation = {
      pair: key as NpcNpcRelation['pair'],
      affinity: key === 'arthur:clara' && reconciled ? Math.max(55, affinity) : affinity,
      tension: key === 'arthur:clara' && reconciled ? Math.min(5, tension) : tension,
      sharedTags,
      lastInteractionDay:
        typeof entry.lastInteractionDay === 'number' && Number.isFinite(entry.lastInteractionDay)
          ? Math.floor(entry.lastInteractionDay)
          : null,
    };
    if (
      typeof entry.lastGossipDay === 'number' &&
      Number.isFinite(entry.lastGossipDay) &&
      entry.lastGossipDay >= 1
    ) {
      sanitizedRel.lastGossipDay = Math.floor(entry.lastGossipDay);
    } else if (entry.lastGossipDay === null) {
      sanitizedRel.lastGossipDay = null;
    }
    if (typeof entry.lastGossipMinute === 'number' && Number.isFinite(entry.lastGossipMinute)) {
      sanitizedRel.lastGossipMinute = clampMinuteOfDay(entry.lastGossipMinute);
    } else if (entry.lastGossipMinute === null) {
      sanitizedRel.lastGossipMinute = null;
    }
    if (typeof entry.lastGossipEventId === 'string' && entry.lastGossipEventId.length > 0) {
      sanitizedRel.lastGossipEventId = entry.lastGossipEventId;
    }
    // C3: familiarity / encounterCount are optional accumulation counters.
    // A v11 save written before these fields existed carries no familiarity —
    // inherit the baseline default (def) so existing closeness is preserved
    // (HANDOVER §20). Lazy pairs with no default stay at 0, matching the
    // getNpcRelation lazy default and the fresh-game seeding.
    const familiarityRaw = entry.familiarity;
    const encounterCountRaw = entry.encounterCount;
    if (typeof familiarityRaw === 'number' && Number.isFinite(familiarityRaw)) {
      sanitizedRel.familiarity = Math.max(0, Math.floor(familiarityRaw));
    } else if (def && typeof def.familiarity === 'number') {
      sanitizedRel.familiarity = def.familiarity;
    }
    if (typeof encounterCountRaw === 'number' && Number.isFinite(encounterCountRaw)) {
      sanitizedRel.encounterCount = Math.max(0, Math.floor(encounterCountRaw));
    } else if (def && typeof def.encounterCount === 'number') {
      sanitizedRel.encounterCount = def.encounterCount;
    }
    if (writtenKeys.has(key)) {
      collapsedDuplicatePairs++;
      continue;
    }
    writtenKeys.add(key);
    out[key] = sanitizedRel;
  }
  if (droppedUnknownPairs > 0) {
    warnings?.push(`npcRelations pairs naming unregistered residents dropped on load (${droppedUnknownPairs})`);
  }
  if (normalizedNonCanonical > 0) {
    warnings?.push(`non-canonical npcRelations pair keys normalized on load (${normalizedNonCanonical})`);
  }
  if (collapsedDuplicatePairs > 0) {
    warnings?.push(`duplicate npcRelations pair entries collapsed keep-first on load (${collapsedDuplicatePairs})`);
  }
  return out;
}

function sanitizeWorldEvents(raw: unknown, warnings?: string[]): WorldEventRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: WorldEventRecord[] = [];
  const seenIds = new Set<string>();
  let droppedDuplicates = 0;
  let droppedNonRecordRows = 0;
  for (const item of raw) {
    // R1-P-04: every drop warns (doc 03 §7) — including non-object rows.
    if (!isRecord(item)) {
      droppedNonRecordRows++;
      continue;
    }
    if (typeof item.id !== 'string' || typeof item.summary !== 'string' || typeof item.summaryTag !== 'string') {
      continue;
    }
    if (seenIds.has(item.id)) {
      droppedDuplicates++;
      continue;
    }
    seenIds.add(item.id);
    const kind =
      item.kind === 'story_flag' ||
      item.kind === 'npc_social' ||
      item.kind === 'bell_ring' ||
      item.kind === 'weather_shift' ||
      item.kind === 'player_help' ||
      item.kind === 'storyline_beat' ||
      item.kind === 'conflict_shift' ||
      item.kind === 'shared_activity'
        ? item.kind
        : 'npc_social';
    const phase =
      item.phase === 'morning' || item.phase === 'afternoon' || item.phase === 'golden' || item.phase === 'dusk'
        ? item.phase
        : 'morning';
    const actors = Array.isArray(item.actors)
      ? item.actors.filter((a): a is ResidentId => typeof a === 'string' && (RESIDENT_ORDER as readonly string[]).includes(a))
      : [];
    out.push({
      id: item.id,
      day: Math.max(1, Math.floor(asFiniteNumber(item.day, 1))),
      phase,
      minuteOfDay: clampMinuteOfDay(asFiniteNumber(item.minuteOfDay, DEFAULT_START_MINUTE)),
      kind,
      actors,
      summary: item.summary,
      summaryTag: item.summaryTag,
    });
    if (out.length >= MAX_WORLD_EVENTS) break;
  }
  if (droppedDuplicates > 0) {
    warnings?.push(`duplicate worldEvents ids dropped on load (${droppedDuplicates})`);
  }
  if (droppedNonRecordRows > 0) {
    warnings?.push(`worldEvents entries with non-object shapes dropped on load (${droppedNonRecordRows})`);
  }
  return out;
}

function sanitizeActiveEncounters(raw: unknown, warnings?: string[]): ActiveSocialEncounter[] {
  if (!Array.isArray(raw)) return [];
  const out: ActiveSocialEncounter[] = [];
  const seenIds = new Set<string>();
  let droppedDuplicates = 0;
  let droppedBackwards = 0;
  let droppedNonRecordRows = 0;
  for (const item of raw) {
    // R1-P-04: every drop warns (doc 03 §7) — including non-object rows.
    if (!isRecord(item)) {
      droppedNonRecordRows++;
      continue;
    }
    if (
      typeof item.id !== 'string' ||
      !Array.isArray(item.participants) ||
      item.participants.length < 2 ||
      item.participants.length > 3 ||
      !Array.isArray(item.spots) ||
      item.spots.length < item.participants.length
    ) {
      continue;
    }
    const participants: ResidentId[] = [];
    let validActors = true;
    for (const p of item.participants) {
      if (typeof p !== 'string' || !(RESIDENT_ORDER as readonly string[]).includes(p)) {
        validActors = false;
        break;
      }
      participants.push(p as ResidentId);
    }
    if (!validActors) continue;

    const spots: Array<{ x: number; z: number }> = [];
    let validSpots = true;
    for (let i = 0; i < participants.length; i++) {
      const s = item.spots[i];
      if (!isRecord(s)) {
        validSpots = false;
        break;
      }
      const x = asFiniteNumber(s.x, 0);
      const z = asFiniteNumber(s.z, 0);
      if (!isPointWalkable(x, z, 0.35)) {
        validSpots = false;
        break;
      }
      spots.push({ x, z });
    }
    if (!validSpots) continue;

    const startedMinute = clampMinuteOfDay(asFiniteNumber(item.startedMinute, DEFAULT_START_MINUTE));
    const endsMinute = clampMinuteOfDay(asFiniteNumber(item.endsMinute, DEFAULT_START_MINUTE + 15));
    if (endsMinute < startedMinute) {
      // Temporal sanity (doc 03 §2): an encounter cannot end before it starts.
      droppedBackwards++;
      continue;
    }
    if (seenIds.has(item.id)) {
      droppedDuplicates++;
      continue;
    }
    seenIds.add(item.id);

    out.push({
      id: item.id,
      participants,
      topicTag: typeof item.topicTag === 'string' ? item.topicTag : 'neighbor_chat',
      summary: typeof item.summary === 'string' ? item.summary : 'Sharing a quiet chat in the lane',
      spots,
      startedMinute,
      endsMinute,
    });
  }
  if (droppedDuplicates > 0) {
    warnings?.push(`duplicate activeEncounters ids dropped on load (${droppedDuplicates})`);
  }
  if (droppedBackwards > 0) {
    warnings?.push(`activeEncounters with endsMinute before startedMinute dropped on load (${droppedBackwards})`);
  }
  if (droppedNonRecordRows > 0) {
    warnings?.push(`activeEncounters entries with non-object shapes dropped on load (${droppedNonRecordRows})`);
  }
  return out;
}

function sanitizeNpcActivityHistory(raw: unknown): Record<ResidentId, ResidentActivityEntry[]> {
  const out = createInitialNpcActivityHistory();
  if (!isRecord(raw)) return out;
  for (const id of RESIDENT_ORDER) {
    const arr = raw[id];
    if (!Array.isArray(arr)) continue;
    out[id] = arr
      .filter((e): e is Record<string, unknown> => isRecord(e))
      .map((e) => ({
        day: Math.max(1, Math.floor(asFiniteNumber(e.day, 1))),
        minuteOfDay: clampMinuteOfDay(asFiniteNumber(e.minuteOfDay, DEFAULT_START_MINUTE)),
        activityId: typeof e.activityId === 'string' ? e.activityId : 'schedule',
        placeName: typeof e.placeName === 'string' ? e.placeName : 'Neighborhood',
        label: typeof e.label === 'string' ? e.label : 'Strolling the lane',
      }))
      .slice(0, MAX_ACTIVITY_HISTORY_PER_RESIDENT);
  }
  return out;
}

function sanitizeWorldProps(
  rawProps: unknown,
  rawHeldItem: unknown,
): {
  worldProps: Record<CarryableItemId, WorldPropPlacement>;
  playerHeldItem: CarryableItemId | null;
} {
  const defaults = createInitialWorldProps();
  const heldItem =
    typeof rawHeldItem === 'string' && VALID_CARRYABLE_IDS.has(rawHeldItem as CarryableItemId)
      ? (rawHeldItem as CarryableItemId)
      : null;

  if (!isRecord(rawProps)) {
    return { worldProps: defaults, playerHeldItem: heldItem };
  }

  const out = { ...defaults };
  for (const id of VALID_CARRYABLE_IDS) {
    const def = defaults[id];
    const entry = rawProps[id];
    if (!isRecord(entry)) continue;
    let pos = { ...def.pos };
    if (isRecord(entry.pos)) {
      const px = asFiniteNumber(entry.pos.x, def.pos.x);
      const pz = asFiniteNumber(entry.pos.z, def.pos.z);
      if (isPointWalkable(px, pz, 0.3)) {
        pos = { x: px, z: pz };
      }
    }
    const holder =
      entry.holder === 'player' ||
      entry.holder === 'world' ||
      (typeof entry.holder === 'string' && (RESIDENT_ORDER as readonly string[]).includes(entry.holder))
        ? (entry.holder as WorldPropPlacement['holder'])
        : 'world';
    out[id] = {
      ...def,
      pos,
      holder: heldItem === id ? 'player' : holder === 'player' && heldItem !== id ? 'world' : holder,
    };
  }
  return { worldProps: out, playerHeldItem: heldItem };
}

function sanitizeTopicHistory(raw: unknown): Record<string, TopicHistoryEntry> {
  const out: Record<string, TopicHistoryEntry> = {};
  if (!isRecord(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!isRecord(v)) continue;
    const phase: TimePhase =
      v.lastSeenPhase === 'morning' ||
      v.lastSeenPhase === 'afternoon' ||
      v.lastSeenPhase === 'golden' ||
      v.lastSeenPhase === 'dusk'
        ? v.lastSeenPhase
        : 'morning';
    const chosenChoiceIds = Array.isArray(v.chosenChoiceIds)
      // Stage 2 / WS4.5 (Lever 2): serialized chosenChoiceIds retention 8 → 3.
      // Behavior-neutral — the only readers are the append-dedup sites
      // (actions.ts) and this window; a re-chosen evicted id re-appends cleanly.
      ? v.chosenChoiceIds.filter((c): c is string => typeof c === 'string').slice(-3)
      : [];
    out[k] = {
      seenCount: Math.max(0, Math.floor(asFiniteNumber(v.seenCount, 0))),
      lastSeenDay: Math.max(1, Math.floor(asFiniteNumber(v.lastSeenDay, 1))),
      lastSeenPhase: phase,
      chosenChoiceIds,
    };
  }
  return out;
}

function sanitizeLastTopicByResident(raw: unknown): Partial<Record<ResidentId, string>> {
  const out: Partial<Record<ResidentId, string>> = {};
  if (!isRecord(raw)) return out;
  for (const id of RESIDENT_ORDER) {
    if (typeof raw[id] === 'string') {
      out[id] = raw[id] as string;
    }
  }
  return out;
}

function sanitizeSideFlags(raw: unknown): Record<string, boolean | number | string> {
  const out: Record<string, boolean | number | string> = {};
  if (!isRecord(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'string') {
      out[k] = v;
    }
  }
  return out;
}

const VALID_TIERS = new Set<RelationshipTier>([
  'stranger',
  'acquaintance',
  'friendly',
  'close',
  'kindred',
]);

function sanitizeMemoryDetail(raw: unknown): NpcMemoryDetail | undefined {
  if (!isRecord(raw)) return undefined;
  const detail: NpcMemoryDetail = {};
  if (typeof raw.itemId === 'string' && VALID_CARRYABLE_IDS.has(raw.itemId as CarryableItemId)) {
    detail.itemId = raw.itemId as CarryableItemId;
  }
  if (typeof raw.personalItemId === 'string' && VALID_PERSONAL_ITEM_IDS.has(raw.personalItemId as PersonalItemId)) {
    detail.personalItemId = raw.personalItemId as PersonalItemId;
  }
  if (typeof raw.placeName === 'string' && raw.placeName.length > 0) {
    detail.placeName = raw.placeName;
  }
  if (typeof raw.targetTier === 'string' && VALID_TIERS.has(raw.targetTier as RelationshipTier)) {
    detail.targetTier = raw.targetTier as RelationshipTier;
  }
  if (typeof raw.acousticOnly === 'boolean') {
    detail.acousticOnly = raw.acousticOnly;
  }
  // S1: preserve placeZoneId so encounter/witness memories round-trip cleanly.
  if (typeof raw.placeZoneId === 'string' && raw.placeZoneId.length > 0) {
    detail.placeZoneId = raw.placeZoneId;
  }
  // Stage 2 Community Projects (D-1 fix): preserve the projectId so dialogue
  // echoes can recover the project title after save/load. Previously stripped
  // because NpcMemoryDetail was a closed shape without this field.
  if (typeof raw.projectId === 'string' && raw.projectId.length > 0) {
    detail.projectId = raw.projectId;
  }
  return Object.keys(detail).length > 0 ? detail : undefined;
}

function sanitizeNpcMemories(
  rawNpcMemories: unknown,
  reconciled: boolean,
  currentDay: number,
  minuteOfDay: number,
  warnings: string[],
): Record<ResidentId, NpcMemoryEntry[]> {
  // Stage 2 / WS4.5 (Lever 1): array-form payloads are the COMPACT save-wire
  // encoding — decode to the canonical record first (single choke point, so
  // mixed-era artifacts flow through the same path). Record-form payloads are
  // canonical and pass through untouched.
  if (Array.isArray(rawNpcMemories)) {
    // Successful decode is the NORMAL wire path — no warning (a format decode
    // is not a repair decision; the classified warning prefix is reserved for
    // repairs/drops per systemic-reliability doc 03 §7). Only a malformed
    // compact payload warns.
    const decoded = decodeNpcMemoriesCompact(rawNpcMemories);
    if (decoded) {
      rawNpcMemories = decoded;
    } else {
      warnings.push('npcMemories compact-form payload malformed; restored defaults');
      return createInitialNpcMemories(reconciled, currentDay, minuteOfDay);
    }
  }
  if (!isRecord(rawNpcMemories)) {
    return createInitialNpcMemories(reconciled, currentDay, minuteOfDay);
  }

  const out = createEmptyNpcMemories();
  for (const rawKey of Object.keys(rawNpcMemories)) {
    if (!(RESIDENT_ORDER as readonly string[]).includes(rawKey)) {
      warnings.push(`ignored unknown resident key in npcMemories: ${rawKey}`);
    }
  }

  for (const id of RESIDENT_ORDER) {
    const rawList = rawNpcMemories[id];
    if (!Array.isArray(rawList)) continue;
    for (const item of rawList) {
      if (!isRecord(item)) continue;
      if (
        typeof item.id !== 'string' ||
        item.id.length === 0 ||
        typeof item.eventId !== 'string' ||
        item.eventId.length === 0 ||
        typeof item.tag !== 'string' ||
        item.tag.length === 0
      ) {
        warnings.push(`discarded malformed npcMemory entry on ${id}`);
        continue;
      }

      const provenance =
        typeof item.provenance === 'string' &&
        VALID_MEMORY_PROVENANCES.has(item.provenance as NpcMemoryEntry['provenance'])
          ? (item.provenance as NpcMemoryEntry['provenance'])
          : 'secondhand';
      const sourceKind =
        typeof item.sourceKind === 'string' &&
        VALID_MEMORY_SOURCE_KINDS.has(item.sourceKind as NpcMemoryEntry['sourceKind'])
          ? (item.sourceKind as NpcMemoryEntry['sourceKind'])
          : provenance === 'firsthand'
          ? 'participant'
          : 'gossip';
      const category =
        typeof item.category === 'string' &&
        VALID_MEMORY_CATEGORIES.has(item.category as NpcMemoryEntry['category'])
          ? (item.category as NpcMemoryEntry['category'])
          : 'event';
      const retention =
        typeof item.retention === 'string' &&
        VALID_MEMORY_RETENTIONS.has(item.retention as NpcMemoryEntry['retention'])
          ? (item.retention as NpcMemoryEntry['retention'])
          : provenance === 'rumor'
          ? 'ephemeral'
          : 'durable';
      const valence =
        typeof item.valence === 'string' &&
        VALID_MEMORY_VALENCES.has(item.valence as NpcMemoryEntry['valence'])
          ? (item.valence as NpcMemoryEntry['valence'])
          : 'neutral';
      const distortionFlavor =
        typeof item.distortionFlavor === 'string' &&
        VALID_MEMORY_DISTORTIONS.has(item.distortionFlavor as NpcMemoryEntry['distortionFlavor'])
          ? (item.distortionFlavor as NpcMemoryEntry['distortionFlavor'])
          : 'none';

      const createdDay = Math.max(1, Math.floor(asFiniteNumber(item.createdDay, currentDay)));
      const learnedDay = Math.max(
        createdDay,
        Math.floor(asFiniteNumber(item.learnedDay, createdDay)),
      );
      const createdMinute = clampMinuteOfDay(asFiniteNumber(item.createdMinute, minuteOfDay));
      const learnedMinute = clampMinuteOfDay(asFiniteNumber(item.learnedMinute, createdMinute));

      const hopCount =
        provenance === 'firsthand'
          ? 0
          : Math.max(
              1,
              Math.min(MAX_GOSSIP_HOPS, Math.floor(asFiniteNumber(item.hopCount, 1))),
            );
      const confidence =
        provenance === 'firsthand'
          ? 100
          : Math.max(
              GOSSIP_MIN_CONFIDENCE,
              Math.min(95, Math.round(asFiniteNumber(item.confidence, 70))),
            );

      const fromResidentId =
        typeof item.fromResidentId === 'string' &&
        (RESIDENT_ORDER as readonly string[]).includes(item.fromResidentId) &&
        item.fromResidentId !== id
          ? (item.fromResidentId as ResidentId)
          : undefined;
      const originResidentId =
        typeof item.originResidentId === 'string' &&
        (RESIDENT_ORDER as readonly string[]).includes(item.originResidentId)
          ? (item.originResidentId as ResidentId)
          : undefined;

      const subjectResidents = Array.isArray(item.subjectResidents)
        ? item.subjectResidents.filter(
            (r): r is ResidentId =>
              typeof r === 'string' && (RESIDENT_ORDER as readonly string[]).includes(r),
          )
        : [];

      const rawExpiresDay =
        retention !== 'permanent' &&
        typeof item.expiresDay === 'number' &&
        Number.isFinite(item.expiresDay)
          ? Math.max(learnedDay, Math.floor(item.expiresDay))
          : undefined;

      const entry = createNpcMemoryEntry({
        id: item.id,
        eventId: item.eventId,
        tag: item.tag,
        category,
        subjectPlayer: asBoolean(item.subjectPlayer, false),
        subjectResidents,
        provenance,
        sourceKind,
        originResidentId,
        fromResidentId,
        hopCount,
        confidence,
        distorted: provenance === 'firsthand' ? false : asBoolean(item.distorted, false),
        distortionFlavor:
          provenance === 'firsthand' || !asBoolean(item.distorted, false)
            ? 'none'
            : distortionFlavor,
        createdDay,
        createdMinute,
        learnedDay,
        learnedMinute,
        expiresDay: rawExpiresDay,
        importance: Math.max(1, Math.min(5, Math.round(asFiniteNumber(item.importance, 3)))),
        retention,
        valence,
        emotionalWeight: Math.max(
          0,
          Math.min(100, Math.round(asFiniteNumber(item.emotionalWeight, 50))),
        ),
        mentionedToPlayer: asBoolean(item.mentionedToPlayer, false),
        sharedCount: Math.max(0, Math.floor(asFiniteNumber(item.sharedCount, 0))),
        detail: sanitizeMemoryDetail(item.detail),
      });

      if (isMemoryExpired(entry, currentDay)) {
        continue;
      }
      recordNpcMemoryInPlace(out, id, entry, currentDay);
    }
    enforceResidentMemoryCapInPlace(out[id], currentDay);
  }
  return out;
}

/**
 * Stage 2 / WS3 — sanitize the canonical collections record (WorldState v14).
 *
 * Registry-validated (PHOTO_SUBJECTS / FISH_SPECIES_IDS closed registries),
 * deduped keep-first, every drop warned (including id-duplicates — the silent
 * sanitizeMemories:432 precedent is deliberately NOT copied). Bounded by the
 * registries (15 + 5).
 */
function sanitizeCanonicalCollections(
  raw: unknown,
  warnings: string[],
): CanonicalCollections {
  const empty: CanonicalCollections = { photos: [], fish: [] };
  if (raw === undefined || raw === null) return empty;
  if (!isRecord(raw)) {
    warnings.push('collections record invalid; restored empty collections');
    return empty;
  }
  const photoRegistry = new Set(PHOTO_SUBJECTS.map((s) => s.id));
  const fishRegistry = new Set<string>(FISH_SPECIES_IDS as readonly string[]);
  const sanitizeList = (
    rawList: unknown,
    registry: Set<string>,
    label: string,
  ): string[] => {
    if (!Array.isArray(rawList)) {
      if (rawList !== undefined && rawList !== null) {
        warnings.push(`collections.${label} invalid; restored empty list`);
      }
      return [];
    }
    const out: string[] = [];
    const seen = new Set<string>();
    let droppedUnknown = 0;
    let droppedMalformed = 0;
    let droppedDuplicate = 0;
    for (const item of rawList) {
      if (typeof item !== 'string' || item.trim().length === 0) {
        droppedMalformed++;
        continue;
      }
      if (!registry.has(item)) {
        droppedUnknown++;
        continue;
      }
      if (seen.has(item)) {
        droppedDuplicate++;
        continue;
      }
      seen.add(item);
      out.push(item);
    }
    if (droppedUnknown > 0) {
      warnings.push(
        `collections.${label}: ${droppedUnknown} unknown ${label} id(s) dropped on load (registry-validated)`,
      );
    }
    if (droppedMalformed > 0) {
      warnings.push(
        `collections.${label}: ${droppedMalformed} malformed entry(ies) dropped on load`,
      );
    }
    if (droppedDuplicate > 0) {
      warnings.push(
        `collections.${label}: ${droppedDuplicate} duplicate id(s) collapsed keep-first on load`,
      );
    }
    return out;
  };
  return {
    photos: sanitizeList(raw.photos, photoRegistry, 'photos'),
    fish: sanitizeList(raw.fish, fishRegistry, 'fish'),
  };
}

/**
 * Stage 4 WP-A / WorldState v15 — sanitize the resident pursuits record.
 *
 * Absence (undefined/null) is a LEGAL v15 shape and returns {} SILENTLY —
 * the evaluator's absent-entry default carries the same max(1, day) clamp
 * the migrator backfills with, so a payload missing the field and a
 * migrated v14 payload produce identical evaluator-visible state (review
 * finding 5; shape-identity test in migration-v15.test.ts). Unknown resident
 * keys drop + warn (sanitizeNpcMemories precedent); entries clamp to
 * registry-valid values: stage 0..MAX_PURSUIT_STAGE_INDEX, day stamps ≥ 1,
 * a stale/witnessed-day that fails the clamp drops (the evaluator's own
 * beat < stageStartedDay guard is the second line of defense).
 */
function sanitizeResidentPursuits(
  raw: unknown,
  warnings: string[],
): Partial<Record<ResidentId, ResidentPursuitState>> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) {
    warnings.push('residentPursuits record invalid; restored empty pursuits');
    return {};
  }
  const out: Partial<Record<ResidentId, ResidentPursuitState>> = {};
  let droppedUnknown = 0;
  let droppedMalformed = 0;
  let clamped = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (!(RESIDENT_ORDER as readonly string[]).includes(key)) {
      droppedUnknown++;
      continue;
    }
    if (!isRecord(value)) {
      droppedMalformed++;
      continue;
    }
    const rawStage = asFiniteNumber(value.stage, 0);
    const stage = Math.max(0, Math.min(MAX_PURSUIT_STAGE_INDEX, Math.floor(rawStage)));
    const rawStarted = asFiniteNumber(value.stageStartedDay, 1);
    const stageStartedDay = Math.max(1, Math.floor(rawStarted));
    if (stage !== rawStage || stageStartedDay !== rawStarted) clamped++;
    const rawBeat = value.beatWitnessedDay;
    const rawBeatValid =
      typeof rawBeat === 'number' && Number.isFinite(rawBeat) && rawBeat >= 1;
    // A beat from BEFORE the current stage began is stale (the evaluator's
    // own guard rejects it); a hand-authored payload cannot smuggle it past
    // the sanitizer either (implementation review finding 5) — drop it.
    const beatWitnessedDay =
      rawBeatValid && Math.floor(rawBeat) >= stageStartedDay
        ? Math.floor(rawBeat)
        : undefined;
    out[key as ResidentId] = beatWitnessedDay !== undefined
      ? { stage, stageStartedDay, beatWitnessedDay }
      : { stage, stageStartedDay };
  }
  if (droppedUnknown > 0) {
    warnings.push(`residentPursuits: ${droppedUnknown} unknown resident key(s) dropped on load (registry-validated)`);
  }
  if (droppedMalformed > 0) {
    warnings.push(`residentPursuits: ${droppedMalformed} malformed entr(y/ies) dropped on load`);
  }
  if (clamped > 0) {
    warnings.push(`residentPursuits: ${clamped} entr(y/ies) clamped to registry-valid values on load`);
  }
  return out;
}

/**
 * Stage 2 / WS4 — sanitize one chronicle/almanac journal-memory row.
 * Shared row validation for the chronicle (mirrors sanitizeMemories row
 * rules exactly — same JournalMemory shape, same closed phase set, same
 * registered-resident rule).
 */
function sanitizeChronicleRow(item: unknown): JournalMemory | null {
  if (!isRecord(item)) return null;
  if (
    typeof item.id !== 'string' ||
    item.id.trim().length === 0 ||
    typeof item.title !== 'string' ||
    typeof item.summary !== 'string'
  ) {
    return null;
  }
  const day = Math.max(1, Math.floor(asFiniteNumber(item.day, 1)));
  const phase =
    item.phase === 'morning' || item.phase === 'afternoon' || item.phase === 'golden' || item.phase === 'dusk'
      ? item.phase
      : 'morning';
  const resId =
    typeof item.residentId === 'string' && (RESIDENT_ORDER as readonly string[]).includes(item.residentId)
      ? (item.residentId as ResidentId)
      : undefined;
  return {
    id: item.id,
    day,
    phase,
    title: item.title,
    summary: item.summary,
    ...(resId ? { residentId: resId } : {}),
  };
}

/**
 * Stage 2 / WS4 — sanitize the milestone chronicle (WorldState v14).
 *
 * Row validation mirrors sanitizeMemories; order is part of the serialized
 * state and is NEVER re-sorted per pass (sanitize(sanitize(x)) converges).
 * Cross-container duplicate ids resolve to the CHRONICLE copy (the caller
 * passes the everyday ids so the journal side can shed its duplicate) — a row
 * lives in exactly one container. Cap: CHRONICLE_CAP (512) with the two-tier
 * overflow policy — newest repeatable-annual (`mem_festival_*`) rows drop
 * first with a warning per drop; static rows are never dropped; a static-only
 * over-cap shelf is kept whole and warned loudly (design alarm, never silent
 * loss). Every drop warns.
 */
function sanitizeChronicle(
  raw: unknown,
  journalIdSet: Set<string>,
  warnings: string[],
): { chronicle: JournalMemory[]; duplicateIdsInJournal: Set<string> } {
  if (raw === undefined || raw === null) return { chronicle: [], duplicateIdsInJournal: new Set() };
  if (!Array.isArray(raw)) {
    warnings.push('chronicle invalid; restored empty chronicle');
    return { chronicle: [], duplicateIdsInJournal: new Set() };
  }
  const out: JournalMemory[] = [];
  const seenIds = new Set<string>();
  const duplicateIdsInJournal = new Set<string>();
  let droppedRows = 0;
  let droppedNonRecordRows = 0;
  for (const item of raw) {
    const row = sanitizeChronicleRow(item);
    if (row === null) {
      if (isRecord(item)) droppedRows++;
      else droppedNonRecordRows++;
      continue;
    }
    if (seenIds.has(row.id)) {
      droppedRows++;
      warnings.push(`chronicle duplicate row id collapsed: ${row.id}`);
      continue;
    }
    seenIds.add(row.id);
    out.push(row);
  }
  // Cross-container duplicates: the chronicle copy is canonical; the journal
  // copy is shed (the append helper keeps chronicle semantics — Deliverable 02 §4.4).
  for (const id of seenIds) {
    if (journalIdSet.has(id)) duplicateIdsInJournal.add(id);
  }
  // Cap enforcement (two-tier, never silent).
  let guard = 0;
  while (out.length > CHRONICLE_CAP && guard < CHRONICLE_CAP * 2) {
    guard++;
    let dropIdx = -1;
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].id.startsWith('mem_festival_')) {
        dropIdx = i;
        break;
      }
    }
    if (dropIdx === -1) {
      warnings.push(
        `chronicle cap ${CHRONICLE_CAP} exceeded with no droppable repeatable-annual rows; rows kept whole (design-level alarm — report this save)`,
      );
      break;
    }
    const [removed] = out.splice(dropIdx, 1);
    seenIds.delete(removed.id);
    warnings.push(
      `chronicle overflow: dropped repeatable-annual row ${removed.id} at cap ${CHRONICLE_CAP} (attendance survives in festivalAttended_* sideFlags)`,
    );
  }
  if (droppedRows > 0) {
    warnings.push(`chronicle rows with empty or malformed ids dropped on load (${droppedRows})`);
  }
  if (droppedNonRecordRows > 0) {
    warnings.push(`chronicle rows with non-object shapes dropped on load (${droppedNonRecordRows})`);
  }
  return { chronicle: out, duplicateIdsInJournal };
}

/**
 * Stage 2 / WS4 — sanitize the annual almanac (WorldState v14).
 *
 * Entries for years >= the currently-live year are rejected [F-14] (a
 * hand-edited "future year" summary is not legitimate state); malformed
 * entries are dropped + warned; the whole record is capped at 200 entries
 * (keeping the NEWEST years — hand-edited bloat guard).
 */
const ALMANAC_ENTRY_CAP = 200;

function sanitizeAlmanac(
  raw: unknown,
  currentDay: number,
  warnings: string[],
): Record<number, YearAlmanacSummary> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) {
    warnings.push('almanac invalid; restored empty almanac');
    return {};
  }
  const liveYear = Math.floor((Math.max(1, Math.floor(currentDay)) - 1) / 40) + 1;
  const out: Record<number, YearAlmanacSummary> = {};
  let dropped = 0;
  let rejectedCurrentYear = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (!/^(0|[1-9][0-9]*)$/.test(key)) {
      dropped++;
      continue;
    }
    const year = parseInt(key, 10);
    if (!Number.isInteger(year) || year < 1) {
      dropped++;
      continue;
    }
    if (year >= liveYear) {
      rejectedCurrentYear++;
      continue;
    }
    if (!isRecord(value)) {
      dropped++;
      continue;
    }
    const festivals = Array.isArray(value.festivals)
      ? Array.from(
          new Set(
            value.festivals.filter(
              (f): f is string => typeof f === 'string' && f.length > 0,
            ),
          ),
        ).slice(0, 4)
      : [];
    const projectsCompleted = Math.max(
      0,
      Math.floor(asFiniteNumber(value.projectsCompleted, 0)),
    );
    const entry: YearAlmanacSummary = {
      year,
      backfilled: asBoolean(value.backfilled, false),
      festivals,
      projectsCompleted,
    };
    if (isRecord(value.practiceEnd)) {
      const practiceEnd: Record<string, number> = {};
      for (const [pk, pv] of Object.entries(value.practiceEnd)) {
        const n = asFiniteNumber(pv, -1);
        if (n >= 0) practiceEnd[pk] = Math.floor(n);
      }
      entry.practiceEnd = practiceEnd;
    }
    if (isRecord(value.affinityEnd)) {
      const affinityEnd: Record<string, number> = {};
      for (const [ak, av] of Object.entries(value.affinityEnd)) {
        if ((RESIDENT_ORDER as readonly string[]).includes(ak)) {
          const n = asFiniteNumber(av, 0);
          affinityEnd[ak] = Math.max(0, Math.min(100, Math.round(n)));
        }
      }
      entry.affinityEnd = affinityEnd;
    }
    if (Array.isArray(value.favoriteNeighbors)) {
      entry.favoriteNeighbors = Array.from(
        new Set(
          value.favoriteNeighbors.filter(
            (r): r is ResidentId =>
              typeof r === 'string' && (RESIDENT_ORDER as readonly string[]).includes(r),
          ),
        ),
      ).slice(0, 2);
    }
    out[year] = entry;
  }
  // 200-entry cap: keep the NEWEST years (highest year integers).
  const years = Object.keys(out)
    .map((k) => parseInt(k, 10))
    .sort((a, b) => b - a);
  if (years.length > ALMANAC_ENTRY_CAP) {
    for (const year of years.slice(ALMANAC_ENTRY_CAP)) {
      delete out[year];
    }
    warnings.push(
      `almanac capped at ${ALMANAC_ENTRY_CAP} entries; oldest ${years.length - ALMANAC_ENTRY_CAP} year(s) dropped on load`,
    );
  }
  if (dropped > 0) {
    warnings.push(`almanac malformed entries dropped on load (${dropped})`);
  }
  if (rejectedCurrentYear > 0) {
    warnings.push(
      `almanac entries naming the current or a future year rejected on load (${rejectedCurrentYear})`,
    );
  }
  return out;
}

/** Stage 2 / WS5 — sanitize one biography tag (free-text ruling, F-20). */
function sanitizeBiographyTag(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 48) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  // Stage 4 WP-A (review finding 4, A4c): the machine-shaped pursuit echo
  // gate key (`pursuit_<resident>_stage_<n>`) is NOT biography vocabulary.
  // It must never reach npcBiographies.notableTags — neither through the
  // runtime fold (memories.ts canonicalizeBiographyTag carries the same
  // exclusion) nor through a hand-authored payload on load.
  if (trimmed.startsWith('pursuit_')) return null;
  return trimmed;
}

/**
 * Stage 2 / WS5 — sanitize the NPC biographies record (WorldState v14).
 *
 * Unknown resident keys drop + warned (sanitizeNpcMemories precedent). Tags
 * are sanitized FREE TEXT (non-empty trimmed ≤ 48 chars, no control chars;
 * malformed values drop + warned; unknown-but-well-formed values are accepted
 * — display-only field, determinism comes from the fold ordering). Capacity
 * is bounded by RESIDENT_ORDER (≤ 10) + the ≤ 6-tag cap.
 */
function sanitizeNpcBiographies(
  raw: unknown,
  warnings: string[],
): Partial<Record<ResidentId, ResidentBiography>> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) {
    warnings.push('npcBiographies invalid; restored empty biographies');
    return {};
  }
  const out: Partial<Record<ResidentId, ResidentBiography>> = {};
  let droppedUnknown = 0;
  let droppedMalformed = 0;
  let droppedTags = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (!(RESIDENT_ORDER as readonly string[]).includes(key)) {
      droppedUnknown++;
      continue;
    }
    if (!isRecord(value)) {
      droppedMalformed++;
      continue;
    }
    const rawTags = Array.isArray(value.notableTags) ? value.notableTags : [];
    const notableTags = rawTags
      .map((t) => sanitizeBiographyTag(t))
      .filter((t): t is string => t !== null)
      .slice(0, 6);
    droppedTags += rawTags.length - notableTags.length;
    const firstMetRaw = value.firstMetDay;
    const firstMetDay =
      firstMetRaw === null
        ? null
        : typeof firstMetRaw === 'number' && Number.isFinite(firstMetRaw) && firstMetRaw >= 1
        ? Math.floor(firstMetRaw)
        : null;
    const lastNotableRaw = value.lastNotableDay;
    const lastNotableDay =
      lastNotableRaw === null
        ? null
        : typeof lastNotableRaw === 'number' && Number.isFinite(lastNotableRaw) && lastNotableRaw >= 1
        ? Math.floor(lastNotableRaw)
        : null;
    out[key as ResidentId] = {
      firstMetDay,
      notableTags,
      lastNotableDay,
      backfilled: asBoolean(value.backfilled, false),
    };
  }
  if (droppedUnknown > 0) {
    warnings.push(`npcBiographies entries naming unregistered residents dropped on load (${droppedUnknown})`);
  }
  if (droppedMalformed > 0) {
    warnings.push(`npcBiographies malformed entries dropped on load (${droppedMalformed})`);
  }
  if (droppedTags > 0) {
    warnings.push(`npcBiographies malformed tags dropped on load (${droppedTags})`);
  }
  return out;
}

export function sanitizeWorldState(candidate: unknown, externalWarnings: string[] = []): WorldState {
  if (!isRecord(candidate)) {
    return createDefaultWorldState();
  }

  const warnings = externalWarnings;
  const rawDay = asFiniteNumber(candidate.day, 1);
  const day = rawDay >= 1 ? Math.floor(rawDay) : 1;
  if (rawDay < 1 || !Number.isFinite(rawDay)) {
    warnings.push('invalid day clamped to 1');
  }

  const rawMin = asFiniteNumber(candidate.minuteOfDay, DEFAULT_START_MINUTE);
  const minuteOfDay = clampMinuteOfDay(Math.max(DAY_START_MINUTE, rawMin));

  const rawSeed = asFiniteNumber(candidate.simSeed, DEFAULT_SIM_SEED);
  const simSeed = (Math.floor(rawSeed) >>> 0) || DEFAULT_SIM_SEED;

  const playerLocation: PlayerLocation =
    candidate.playerLocation === 'cottage_interior' ||
    candidate.playerLocation === 'greenhouse_interior' ||
    candidate.playerLocation === 'bakery_interior' ||
    candidate.playerLocation === 'nook_interior' ||
    candidate.playerLocation === 'copperwheel_interior' ||
    candidate.playerLocation === 'woodshop_interior'
      ? (candidate.playerLocation as PlayerLocation)
      : 'exterior';
  const isInteriorLocation = playerLocation !== 'exterior';

  // Seats resolve across ALL registries (M3 Build 9 fix): indoor seats (cottage stools,
  // café chair, reading armchair, window armchair) previously fell through getSeatById's
  // outdoor-only lookup, so sitting at any indoor seat silently degraded to standing on save.
  const resolvedSeat =
    typeof candidate.playerSeatId === 'string' ? resolveAnySeatById(candidate.playerSeatId) : undefined;
  const rawSeatId =
    playerLocation === 'exterior'
      ? resolvedSeat && !resolvedSeat.indoor
        ? candidate.playerSeatId as string
        : null
      : resolvedSeat?.indoor
      ? candidate.playerSeatId as string
      : null;
  const playerPosture = rawSeatId && candidate.playerPosture === 'sitting' ? 'sitting' : 'standing';
  const playerSeatId = playerPosture === 'sitting' ? rawSeatId : null;

  let playerX =
    playerLocation === 'cottage_interior'
      ? COTTAGE_DOOR_SPAWN.x
      : playerLocation === 'greenhouse_interior'
      ? GREENHOUSE_DOOR_SPAWN.x
      : playerLocation === 'bakery_interior'
      ? BAKERY_DOOR_SPAWN.x
      : playerLocation === 'nook_interior'
      ? NOOK_DOOR_SPAWN.x
      : playerLocation === 'copperwheel_interior'
      ? COPPERWHEEL_DOOR_SPAWN.x
      : playerLocation === 'woodshop_interior'
      ? WOODSHOP_DOOR_SPAWN.x
      : PLAYER_SPAWN.x;
  let playerZ =
    playerLocation === 'cottage_interior'
      ? COTTAGE_DOOR_SPAWN.z
      : playerLocation === 'greenhouse_interior'
      ? GREENHOUSE_DOOR_SPAWN.z
      : playerLocation === 'bakery_interior'
      ? BAKERY_DOOR_SPAWN.z
      : playerLocation === 'nook_interior'
      ? NOOK_DOOR_SPAWN.z
      : playerLocation === 'copperwheel_interior'
      ? COPPERWHEEL_DOOR_SPAWN.z
      : playerLocation === 'woodshop_interior'
      ? WOODSHOP_DOOR_SPAWN.z
      : PLAYER_SPAWN.z;
  let playerFacing = asFiniteNumber(candidate.playerFacing, PLAYER_DEFAULT_FACING);
  if (playerPosture === 'sitting' && playerSeatId) {
    const seat = resolveAnySeatById(playerSeatId)!;
    playerX = seat.seatPos.x;
    playerZ = seat.seatPos.z;
    playerFacing = seat.facingAngle;
  } else if (isRecord(candidate.playerPos)) {
    const cx = asFiniteNumber(candidate.playerPos.x, playerX);
    const cz = asFiniteNumber(candidate.playerPos.z, playerZ);
    const walkable =
      playerLocation === 'cottage_interior'
        ? isInteriorPointWalkable(cx, cz, 0.42)
        : playerLocation === 'greenhouse_interior'
        ? isGreenhouseInteriorWalkable(cx, cz, 0.42)
        : playerLocation === 'bakery_interior'
        ? isBakeryInteriorWalkable(cx, cz, 0.42)
        : playerLocation === 'nook_interior'
        ? isNookInteriorWalkable(cx, cz, 0.42)
        : playerLocation === 'copperwheel_interior'
        ? isCopperwheelInteriorWalkable(cx, cz, 0.42)
        : playerLocation === 'woodshop_interior'
        ? isWoodshopInteriorWalkable(cx, cz, 0.42)
        : isPointWalkable(cx, cz, 0.48);
    if (walkable) {
      playerX = cx;
      playerZ = cz;
    } else {
      warnings.push('non-walkable playerPos reset to safe spawn');
    }
  }

  let extX = !isInteriorLocation ? playerX : PLAYER_SPAWN.x;
  let extZ = !isInteriorLocation ? playerZ : PLAYER_SPAWN.z;
  if (isInteriorLocation && isRecord(candidate.exteriorPlayerPos)) {
    const cx = asFiniteNumber(candidate.exteriorPlayerPos.x, PLAYER_SPAWN.x);
    const cz = asFiniteNumber(candidate.exteriorPlayerPos.z, PLAYER_SPAWN.z);
    if (isPointWalkable(cx, cz, 0.48)) {
      extX = cx;
      extZ = cz;
    }
  }
  const exteriorPlayerFacing = asFiniteNumber(
    candidate.exteriorPlayerFacing,
    playerLocation === 'exterior' ? playerFacing : PLAYER_DEFAULT_FACING,
  );

  const flags = sanitizeFlags(candidate.flags, warnings);
  const residents = sanitizeResidents(candidate.residents, warnings);
  const sanitizedSeason = getSeasonForDay(day).season;
  const npcRuntime = sanitizeNpcRuntime(
    candidate.npcRuntime,
    minuteOfDay,
    flags.claraArthurReconciled,
    warnings,
    sanitizedSeason,
  );
  const playerRelations = sanitizePlayerRelations(candidate.playerRelations, residents);
  const npcRelations = sanitizeNpcRelations(candidate.npcRelations, flags.claraArthurReconciled, warnings);
  const activeEncounters = sanitizeActiveEncounters(candidate.activeEncounters, warnings);
  const worldEvents = sanitizeWorldEvents(candidate.worldEvents, warnings);
  const npcActivityHistory = sanitizeNpcActivityHistory(candidate.npcActivityHistory);
  const { worldProps, playerHeldItem } = sanitizeWorldProps(
    candidate.worldProps,
    candidate.playerHeldItem,
  );
  const topicHistory = sanitizeTopicHistory(candidate.topicHistory);
  const lastTopicByResident = sanitizeLastTopicByResident(candidate.lastTopicByResident);
  const sideFlags = sanitizeSideFlags(candidate.sideFlags);
  const storylines = sanitizeStorylines(
    candidate.storylines,
    { flags, sideFlags, day },
    warnings,
  );
  const npcMemories = sanitizeNpcMemories(
    candidate.npcMemories,
    flags.claraArthurReconciled,
    day,
    minuteOfDay,
    warnings,
  );

  const derivedSeason = getSeasonForDay(day).season;
  // Season is derived from the day (day-based season clock). A saved season
  // that disagrees is re-derived; make the normalization observable (SR-9).
  if (
    typeof candidate.season === 'string' &&
    VALID_SEASONS.has(candidate.season as SeasonType) &&
    candidate.season !== derivedSeason
  ) {
    warnings.push(
      `saved season '${String(candidate.season)}' re-derived from day ${day} as '${derivedSeason}'`,
    );
  }
  const season = derivedSeason;

  const weather =
    typeof candidate.weather === 'string' && VALID_WEATHERS.has(candidate.weather as WeatherType)
      ? (candidate.weather as WeatherType)
      : 'sunlit';

  const dailyLettersRead = Array.isArray(candidate.dailyLettersRead)
    ? Array.from(
        new Set(
          candidate.dailyLettersRead
            .filter((d): d is number => typeof d === 'number' && Number.isFinite(d) && d >= 1)
            .map((d) => Math.floor(d)),
        ),
      )
    : [];

  const regionId =
    typeof candidate.regionId === 'string' && REGIONS[candidate.regionId]
      ? candidate.regionId
      : DEFAULT_REGION_ID;

  // Sanitize Milestone 2C v6 fields (inventory, discovered items, cottage home state, daily activities)
  const inventory: Partial<Record<PersonalItemId, number>> = {};
  if (isRecord(candidate.inventory)) {
    for (const [key, val] of Object.entries(candidate.inventory)) {
      if (!VALID_PERSONAL_ITEM_IDS.has(key as PersonalItemId)) continue;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        inventory[key as PersonalItemId] = Math.min(MAX_ITEM_STACK, Math.floor(val));
      }
    }
  } else if (candidate.inventory === undefined || candidate.inventory === null) {
    // Stable default: a missing OR null inventory gets the starter kit
    // (null previously yielded an empty inventory — asymmetry, SR-9c).
    Object.assign(inventory, createStarterInventory());
    warnings.push('inventory missing or null; restored starter kit');
  }

  const discoveredSet = new Set<PersonalItemId>();
  if (Array.isArray(candidate.discoveredItemIds)) {
    for (const item of candidate.discoveredItemIds) {
      if (typeof item === 'string' && VALID_PERSONAL_ITEM_IDS.has(item as PersonalItemId)) {
        discoveredSet.add(item as PersonalItemId);
      }
    }
  }
  for (const ownedId of Object.keys(inventory) as PersonalItemId[]) {
    discoveredSet.add(ownedId);
  }
  const discoveredItemIds = Array.from(discoveredSet);

  const defCottage = createInitialCottageState();
  const rawCottage = isRecord(candidate.cottageState) ? candidate.cottageState : {};
  const placedFlowerId =
    typeof rawCottage.placedFlowerId === 'string' &&
    COTTAGE_VASE_ITEMS.has(rawCottage.placedFlowerId as NonNullable<CottageHomeState['placedFlowerId']>)
      ? (rawCottage.placedFlowerId as CottageHomeState['placedFlowerId'])
      : null;
  const displayedKeepsakeIds = Array.isArray(rawCottage.displayedKeepsakeIds)
    ? Array.from(
        new Set(
          rawCottage.displayedKeepsakeIds.filter(
            (id): id is PersonalItemId =>
              typeof id === 'string' &&
              VALID_PERSONAL_ITEM_IDS.has(id as PersonalItemId) &&
              PERSONAL_ITEM_MAP[id as PersonalItemId]?.homeDisplayable === 'shelf' &&
              (inventory[id as PersonalItemId] ?? 0) > 0,
          ),
        ),
      ).slice(0, 5)
    : [];
  const cottageState: CottageHomeState = {
    placedFlowerId,
    displayedKeepsakeIds,
    hearthLit: asBoolean(rawCottage.hearthLit, defCottage.hearthLit),
    kettleWarmUntilMinute: Math.max(0, asFiniteNumber(rawCottage.kettleWarmUntilMinute, 0)),
    almanacReadToday: asBoolean(rawCottage.almanacReadToday, false),
    cottageRestCount: Math.max(0, Math.floor(asFiniteNumber(rawCottage.cottageRestCount, 0))),
  };

  const rawDaily = isRecord(candidate.dailyActivities) ? candidate.dailyActivities : {};
  const dailyActivities: DailyActivitiesState = {
    cottagePlanterTendedToday: asBoolean(rawDaily.cottagePlanterTendedToday, false),
    greenhousePlantersTendedToday: asBoolean(rawDaily.greenhousePlantersTendedToday, false),
    orchardHarvestedToday: asBoolean(rawDaily.orchardHarvestedToday, false),
    pondCombedToday: asBoolean(rawDaily.pondCombedToday, false),
    bakedCountToday: Math.max(0, Math.floor(asFiniteNumber(rawDaily.bakedCountToday, 0))),
    giftedResidentsToday: Array.isArray(rawDaily.giftedResidentsToday)
      ? Array.from(
          new Set(
            rawDaily.giftedResidentsToday.filter(
              (r): r is ResidentId =>
                typeof r === 'string' && (RESIDENT_ORDER as readonly string[]).includes(r),
            ),
          ),
        )
      : [],
  };

  const neighborGiftsReceived = Array.isArray(candidate.neighborGiftsReceived)
    ? Array.from(
        new Set(
          candidate.neighborGiftsReceived.filter(
            (r): r is ResidentId =>
              typeof r === 'string' && (RESIDENT_ORDER as readonly string[]).includes(r),
          ),
        ),
      )
    : [];

  const greenhouseState = sanitizeGreenhouseState(candidate.greenhouseState, warnings);
  const bakeryState = sanitizeBakeryState(candidate.bakeryState, warnings);
  const nookState = sanitizeNookState(candidate.nookState, warnings);
  const copperwheelState = sanitizeCopperwheelState(candidate.copperwheelState, warnings);
  const woodshopState = sanitizeWoodshopState(candidate.woodshopState, warnings);
  const { invitations, occupancy, teaching, activeActivity } = sanitizeLivingRelationships(
    candidate,
    day,
    minuteOfDay,
    playerLocation,
    warnings,
  );

  // Stage 2 / WS4: the chronicle sanitizes with the journal ids in hand so
  // cross-container duplicates resolve to the chronicle copy; the journal
  // sanitizer then sheds its duplicate ids (a row lives in exactly one
  // container) and applies the arrival-aware empty fallback [F-02].
  const rawJournalIds = new Set<string>(
    Array.isArray(candidate.memories)
      ? (candidate.memories as Array<Record<string, unknown>>)
          .filter((m) => isRecord(m) && typeof (m as Record<string, unknown>).id === 'string')
          .map((m) => (m as Record<string, unknown>).id as string)
      : [],
  );
  const chronicleResult = sanitizeChronicle(candidate.chronicle, rawJournalIds, warnings);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    simSeed,
    regionId,
    day,
    minuteOfDay,
    season,
    weather,
    playerPos: { x: playerX, z: playerZ },
    playerFacing,
    playerPosture,
    playerSeatId,
    playerHeldItem: isInteriorLocation ? null : playerHeldItem,
    worldProps,
    residents,
    npcRuntime,
    playerRelations,
    npcRelations,
    activeEncounters,
    worldEvents,
    npcActivityHistory,
    topicHistory,
    lastTopicByResident,
    sideFlags,
    storylines,
    flags,
    memories: sanitizeMemoriesWithChronicleContext(candidate.memories, chronicleResult.chronicle, chronicleResult.duplicateIdsInJournal, warnings),
    // Stage 2 / WorldState v14 — chronicle + almanac (WS4).
    chronicle: chronicleResult.chronicle,
    almanac: sanitizeAlmanac(candidate.almanac, day, warnings),
    // Stage 2 / WorldState v14 — biographies (WS5): sanitized, then the
    // reconcile re-fold of surviving rows runs additively (idempotent) so
    // sanitize-time cap evictions keep their durable facts.
    npcBiographies: (() => {
      const bios = sanitizeNpcBiographies(candidate.npcBiographies, warnings);
      foldNpcMemoriesIntoBiographies(npcMemories, bios);
      return bios;
    })(),
    npcMemories,
    mailboxUnread: asBoolean(candidate.mailboxUnread, true),
    dailyLettersRead,
    bellRungCount: Math.max(0, Math.floor(asFiniteNumber(candidate.bellRungCount, 0))),
    playerLocation,
    exteriorPlayerPos: { x: extX, z: extZ },
    exteriorPlayerFacing,
    inventory,
    discoveredItemIds,
    cottageState,
    dailyActivities,
    neighborGiftsReceived,
    greenhouseState,
    bakeryState,
    nookState,
    copperwheelState,
    woodshopState,
    invitations,
    occupancy,
    teaching,
    activeActivity,
    communityProjects: sanitizeCommunityProjectsState(candidate.communityProjects, warnings),
    npcPerceptions: sanitizeNpcPerceptions(candidate.npcPerceptions, warnings),
    npcSocialGroups: sanitizeNpcSocialGroups(candidate.npcSocialGroups, warnings),
    // Gardening Expansion (v13) — sanitize the gardens map.
    gardens: sanitizeGardensState(candidate.gardens, warnings),
    // Stage 2 / WorldState v14 — canonical collections (WS3).
    collections: sanitizeCanonicalCollections(candidate.collections, warnings),
    // Stage 4 WP-A / WorldState v15 — resident pursuits. Absence is a LEGAL
    // v15 shape and returns {} silently (review finding 5: the evaluator's
    // absent-entry default carries the same clamp the migrator uses, so a
    // payload missing the field and a migrated v14 payload are
    // evaluator-identical).
    residentPursuits: sanitizeResidentPursuits(candidate.residentPursuits, warnings),
  };
}

/** S4: sanitize the directional perception overlay (optional; default empty). */
function sanitizeNpcPerceptions(
  raw: unknown,
  warnings: string[],
): Partial<Record<ResidentId, Partial<Record<ResidentId, NpcPerception>>>> {
  if (!isRecord(raw)) return {};
  const residentSet = new Set<string>(RESIDENT_ORDER);
  const out: Partial<Record<ResidentId, Partial<Record<ResidentId, NpcPerception>>>> = {};
  let dropped = 0;
  for (const [perceiverKey, innerRaw] of Object.entries(raw as Record<string, unknown>)) {
    if (!residentSet.has(perceiverKey)) { dropped++; continue; }
    if (!isRecord(innerRaw)) continue;
    const inner: Partial<Record<ResidentId, NpcPerception>> = {};
    for (const [targetKey, entryRaw] of Object.entries(innerRaw as Record<string, unknown>)) {
      if (!residentSet.has(targetKey)) { dropped++; continue; }
      if (targetKey === perceiverKey) continue;
      if (!isRecord(entryRaw)) continue;
      const affinityDelta = Math.max(-30, Math.min(30, asFiniteNumber(entryRaw.affinityDelta, 0)));
      const tensionDelta = Math.max(-20, Math.min(20, asFiniteNumber(entryRaw.tensionDelta, 0)));
      if (affinityDelta === 0 && tensionDelta === 0) continue;
      const perception: NpcPerception = {
        perceiverId: perceiverKey as ResidentId,
        targetId: targetKey as ResidentId,
        affinityDelta,
        tensionDelta,
      };
      if (Array.isArray(entryRaw.perceptionTags)) {
        perception.perceptionTags = (entryRaw.perceptionTags as unknown[])
          .filter((t): t is string => typeof t === 'string' && t.length > 0)
          .slice(-4);
      }
      if (typeof entryRaw.lastShiftDay === 'number' && Number.isFinite(entryRaw.lastShiftDay)) {
        perception.lastShiftDay = Math.max(1, Math.floor(entryRaw.lastShiftDay));
      } else if (entryRaw.lastShiftDay === null) {
        perception.lastShiftDay = null;
      }
      inner[targetKey as ResidentId] = perception;
    }
    if (Object.keys(inner).length > 0) out[perceiverKey as ResidentId] = inner;
  }
  if (dropped > 0) warnings.push(`npcPerceptions entries naming unregistered residents dropped on load (${dropped})`);
  return out;
}

/** S6: sanitize the social groups list (optional; default empty). */
function sanitizeNpcSocialGroups(
  raw: unknown,
  warnings: string[],
): SocialGroup[] {
  if (!Array.isArray(raw)) return [];
  const residentSet = new Set<string>(RESIDENT_ORDER);
  const out: SocialGroup[] = [];
  for (const gRaw of raw) {
    if (!isRecord(gRaw)) continue;
    const id = typeof gRaw.id === 'string' ? gRaw.id : '';
    const label = typeof gRaw.label === 'string' ? gRaw.label : 'Group';
    const kind =
      gRaw.kind === 'friend_circle' || gRaw.kind === 'shared_interest' || gRaw.kind === 'regular_gathering'
        ? (gRaw.kind as SocialGroup['kind'])
        : 'friend_circle';
    if (!Array.isArray(gRaw.members)) continue;
    const members: SocialGroupMembership[] = [];
    for (const mRaw of gRaw.members) {
      if (!isRecord(mRaw)) continue;
      const rid = typeof mRaw.residentId === 'string' && residentSet.has(mRaw.residentId) ? mRaw.residentId : null;
      if (!rid) continue;
      members.push({
        residentId: rid as ResidentId,
        joinedDay: Math.max(1, asFiniteNumber(mRaw.joinedDay, 1)),
        cohesion: Math.max(0, Math.min(1, asFiniteNumber(mRaw.cohesion, 0))),
      });
    }
    if (members.length < 2) { warnings.push(`npcSocialGroups entry '${id}' dropped (<2 valid members)`); continue; }
    const group: SocialGroup = {
      id,
      label,
      kind,
      members,
      authored: Boolean(gRaw.authored),
    };
    if (typeof gRaw.anchorPlace === 'string') group.anchorPlace = gRaw.anchorPlace;
    if (typeof gRaw.anchorPhase === 'string' && ['morning', 'afternoon', 'golden', 'dusk'].includes(gRaw.anchorPhase)) {
      group.anchorPhase = gRaw.anchorPhase as TimePhase;
    }
    if (typeof gRaw.recognizedDay === 'number' && Number.isFinite(gRaw.recognizedDay)) {
      group.recognizedDay = Math.max(1, Math.floor(gRaw.recognizedDay));
    }
    out.push(group);
  }
  return out;
}

/**
 * Gardening Expansion (v13): sanitize the gardens map. Each garden's plots are
 * sanitized using the same plot-repair logic as sanitizeGreenhouseState (unknown
 * cropId → fresh empty plot; clamped stage/nightsGrown/plantedDay; backfilled
 * waterStreak). Unknown garden ids are dropped with a warning. Plot count is
 * enforced to match the garden definition (pad/truncate).
 */
function sanitizeGardensState(
  raw: unknown,
  warnings: string[],
): Partial<Record<string, GardenState>> {
  if (!isRecord(raw)) return {};
  const validCropIds = new Set<string>(GREENHOUSE_CROPS.map((c) => c.id as string));
  const out: Partial<Record<string, GardenState>> = {};
  let dropped = 0;
  for (const [gardenId, gardenRaw] of Object.entries(raw as Record<string, unknown>)) {
    // DEFECT-2 fix: drop unknown garden ids (not in the GARDENS registry).
    const def = getGardenDef(gardenId);
    if (!def) { dropped++; continue; }
    if (!isRecord(gardenRaw)) { dropped++; continue; }
    const rawPlots = Array.isArray(gardenRaw.plots) ? gardenRaw.plots : [];
    // DEFECT-3 fix: enforce def.plotCount (pad/truncate like greenhouse sanitizer).
    const expectedCount = def.plotCount;
    const plots: GreenhousePlotState[] = [];
    for (let i = 0; i < expectedCount; i++) {
      const rp = rawPlots[i];
      if (!isRecord(rp)) { plots.push(createInitialGreenhousePlot()); continue; }
      const cropId =
        typeof rp.cropId === 'string' && validCropIds.has(rp.cropId)
          ? (rp.cropId as GreenhouseCropId)
          : null;
      // DEFECT-1 fix: if cropId is invalid/null, reset to a fresh empty plot
      // (do NOT preserve stale progress from the corrupt input).
      if (!cropId) {
        plots.push(createInitialGreenhousePlot());
        continue;
      }
      // D5 fix (adversarial review): align with the greenhouse sanitizer —
      // floor plantedDay, cross-validate nightsGrown when stage>=3.
      const rawPlantedDay = Math.max(1, Math.floor(asFiniteNumber(rp.plantedDay, 1)));
      const rawNightsGrown = Math.max(0, Math.floor(asFiniteNumber(rp.nightsGrown, 0)));
      const rawStage = Math.max(0, Math.min(3, asFiniteNumber(rp.stage, 0))) as GreenhouseGrowthStage;
      // D5 fix: if stage >= 3 but nightsGrown < 1, repair to the minimum
      // consistent value (mirrors greenhouse sanitizer at ~line 2183).
      const repairedNightsGrown = rawStage >= 3 ? Math.max(1, rawNightsGrown) : rawNightsGrown;
      plots.push({
        cropId,
        plantedDay: rawPlantedDay,
        nightsGrown: repairedNightsGrown,
        stage: rawStage,
        wateredToday: Boolean(rp.wateredToday),
        waterStreak: Math.max(0, Math.floor(asFiniteNumber(rp.waterStreak, 0))),
      });
    }
    // Warn if the raw plot count was wrong.
    if (rawPlots.length !== expectedCount) {
      warnings.push(`gardens.${gardenId} plots repaired to ${expectedCount} (was ${rawPlots.length})`);
    }
    out[gardenId] = {
      plots,
      totalHarvests: Math.max(0, Math.floor(asFiniteNumber(gardenRaw.totalHarvests, 0))),
      totalPlanted: Math.max(0, Math.floor(asFiniteNumber(gardenRaw.totalPlanted, 0))),
      // D5 fix: floor lastTendedDay (was only Math.max(0, ...) — could accept
      // fractional values). Future-value clamp is deferred (the gate logic
      // handles it correctly).
      lastTendedDay: Math.max(0, Math.floor(asFiniteNumber(gardenRaw.lastTendedDay, 0))),
    };
  }
  if (dropped > 0) warnings.push(`gardens entries dropped on load (${dropped})`);
  return out;
}

function sanitizeLivingRelationships(
  candidate: Record<string, unknown>,
  day: number,
  minuteOfDay: number,
  playerLocation: PlayerLocation,
  warnings: string[],
): {
  invitations: InvitationState;
  occupancy: InteriorOccupant | null;
  teaching: TeachingState;
  activeActivity: ActiveSharedActivity | null;
} {
  const validHosts = new Set<string>(RESIDENT_ORDER);
  const rawInv = isRecord(candidate.invitations) ? candidate.invitations : {};

  let active: InvitationRecord | null = null;
  if (rawInv.active !== null && rawInv.active !== undefined) {
    if (isRecord(rawInv.active)) {
      const a = rawInv.active;
      const id = typeof a.id === 'string' && a.id.trim().length > 0 ? a.id : null;
      const status = a.status === 'offered' || a.status === 'accepted' ? a.status : null;
      const hostId =
        typeof a.hostId === 'string' && validHosts.has(a.hostId)
          ? (a.hostId as ResidentId)
          : null;
      const activityId =
        typeof a.activityId === 'string' && Boolean(SHARED_ACTIVITIES[a.activityId])
          ? a.activityId
          : null;
      const offeredDay =
        typeof a.offeredDay === 'number' && Number.isFinite(a.offeredDay) && a.offeredDay >= 1
          ? Math.floor(a.offeredDay)
          : null;
      const expiresDay =
        typeof a.expiresDay === 'number' && Number.isFinite(a.expiresDay) && a.expiresDay >= 1
          ? Math.floor(a.expiresDay)
          : null;
      // Window domain (doc 03 §2 / SR-6): production windows are written by
      // computeOfferWindow within [360, DAY_END_MINUTE]; out-of-domain values
      // from hand-edited saves are clamped into that domain, never accepted.
      const rawWindowStart =
        typeof a.windowStartMinute === 'number' && Number.isFinite(a.windowStartMinute)
          ? a.windowStartMinute
          : null;
      const rawWindowEnd =
        typeof a.windowEndMinute === 'number' && Number.isFinite(a.windowEndMinute)
          ? a.windowEndMinute
          : null;
      const windowStartMinute =
        rawWindowStart !== null
          ? Math.max(360, Math.min(DAY_END_MINUTE, Math.floor(rawWindowStart)))
          : null;
      const windowEndMinute =
        rawWindowEnd !== null
          ? Math.max(360, Math.min(DAY_END_MINUTE, Math.floor(rawWindowEnd)))
          : null;
      if (
        (rawWindowStart !== null && rawWindowStart !== windowStartMinute) ||
        (rawWindowEnd !== null && rawWindowEnd !== windowEndMinute)
      ) {
        warnings.push('invitation window minutes clamped to the daily offer domain on load');
      }

      if (
        id &&
        status &&
        hostId &&
        activityId &&
        offeredDay !== null &&
        expiresDay !== null &&
        windowStartMinute !== null &&
        windowEndMinute !== null &&
        windowStartMinute <= windowEndMinute &&
        offeredDay <= day &&
        SHARED_ACTIVITIES[activityId].hostId === hostId
      ) {
        // expiresDay invariant (SR-5): the production writer (offerInvitation)
        // always sets expiresDay === offeredDay; re-pin mismatches so a
        // hand-edited "immortal" invite decays like every other offer.
        const pinnedExpiresDay = offeredDay;
        if (pinnedExpiresDay !== expiresDay) {
          warnings.push('invitation expiresDay re-pinned to offeredDay on load');
        }
        active = {
          id,
          status,
          hostId,
          activityId,
          offeredDay,
          expiresDay: pinnedExpiresDay,
          windowStartMinute,
          windowEndMinute,
        };
      } else {
        warnings.push('corrupted active invitation cleared during sanitization');
      }
    } else {
      warnings.push('invalid active invitation slot cleared during sanitization');
    }
  }

  const history: InvitationHistoryEntry[] = [];
  if (Array.isArray(rawInv.history)) {
    for (const item of rawInv.history) {
      if (!isRecord(item)) continue;
      const outcome =
        item.outcome === 'completed' || item.outcome === 'declined' || item.outcome === 'expired'
          ? item.outcome
          : null;
      const hostId =
        typeof item.hostId === 'string' && validHosts.has(item.hostId)
          ? (item.hostId as ResidentId)
          : null;
      const invitationId = typeof item.invitationId === 'string' ? item.invitationId : null;
      // F-REC-8 (doc 05 §12 / doc 09 §5.4): the historic literal default
      // ('share_featured_reading') silently mislabeled a hand-edited Clara row
      // as a reading. Recovery is now def-driven: a registry-valid id is kept
      // as-is (historic behavior); a missing id on a row with a valid host
      // infers the unique def that host owns; an ambiguous/unresolvable case
      // drops the row with a classified warning instead of fabricating a label.
      const rawActivityId =
        typeof item.activityId === 'string' && item.activityId.length > 0
          ? item.activityId
          : null;
      let resolvedActivityId: string | null = rawActivityId;
      if (!resolvedActivityId && hostId) {
        const hostedDefs = Object.values(SHARED_ACTIVITIES).filter((d) => d.hostId === hostId);
        if (hostedDefs.length === 1) {
          resolvedActivityId = hostedDefs[0].id;
        } else {
          warnings.push(
            'invitation history row dropped on load: missing activityId with no unique host def',
          );
          continue;
        }
      }
      const activityId = resolvedActivityId ?? 'share_featured_reading';
      const entryDay =
        typeof item.day === 'number' && Number.isFinite(item.day) && item.day >= 1
          ? Math.floor(item.day)
          : null;
      if (!outcome || !hostId || !invitationId || entryDay === null) continue;
      history.push({
        invitationId,
        hostId,
        activityId,
        day: entryDay,
        outcome,
        ...(typeof item.reason === 'string' && item.reason.length > 0
          ? { reason: item.reason }
          : {}),
      });
    }
  }
  const dedupedHistory: InvitationHistoryEntry[] = [];
  const seenInvitationIds = new Set<string>();
  let droppedHistoryDuplicates = 0;
  for (const entry of history) {
    if (seenInvitationIds.has(entry.invitationId)) {
      droppedHistoryDuplicates++;
      continue;
    }
    seenInvitationIds.add(entry.invitationId);
    dedupedHistory.push(entry);
  }
  if (droppedHistoryDuplicates > 0) {
    warnings.push(`duplicate invitation history rows dropped on load (${droppedHistoryDuplicates})`);
  }
  const cappedHistory =
    dedupedHistory.length > INVITATION_HISTORY_CAP
      ? dedupedHistory.slice(dedupedHistory.length - INVITATION_HISTORY_CAP)
      : dedupedHistory;

  const lastOfferDayByHost: Partial<Record<ResidentId, number>> = {};
  if (isRecord(rawInv.lastOfferDayByHost)) {
    for (const [k, v] of Object.entries(rawInv.lastOfferDayByHost)) {
      if (!validHosts.has(k)) continue;
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        lastOfferDayByHost[k as ResidentId] = Math.floor(v);
      }
    }
  }

  // Load invariant step 1: archive non-live active invitations cleanly on load (LR2-16).
  let finalHistory = cappedHistory;
  if (active && !isInvitationLive(active, day, minuteOfDay)) {
    finalHistory = [
      ...cappedHistory,
      {
        invitationId: active.id,
        hostId: active.hostId,
        activityId: active.activityId,
        day,
        outcome: 'expired' as const,
      },
    ];
    if (finalHistory.length > INVITATION_HISTORY_CAP) {
      finalHistory = finalHistory.slice(finalHistory.length - INVITATION_HISTORY_CAP);
    }
    active = null;
    warnings.push('non-live active invitation archived on load');
  }

  // Load invariant step 2: activeActivity requires matching live active invite (LR1-15b).
  let activeActivity: ActiveSharedActivity | null = null;
  if (active && isRecord(candidate.activeActivity)) {
    const rawAct = candidate.activeActivity;
    if (
      typeof rawAct.activityId === 'string' &&
      rawAct.activityId === active.activityId &&
      Boolean(SHARED_ACTIVITIES[rawAct.activityId]) &&
      (rawAct.invitationId === undefined || rawAct.invitationId === active.id)
    ) {
      activeActivity = {
        activityId: active.activityId,
        invitationId: active.id,
      };
    } else {
      // R1-P-01 / R1-S-01 (integration review round 1): a persisted slice that
      // does not match the live active invitation was discarded silently. The
      // state outcome is contract-correct (doc 14 §4.3 anchors the slice to the
      // live invitation), but the doc 03 §7 standard is that every drop warns
      // — on both the load path (warnings) and the save path (the same
      // sanitizer runs there). A later occupancy-derived restore still emits
      // its own 'activeActivity restored ...' warning, so the replacement is
      // observable end to end.
      warnings.push(
        'activeActivity discarded on load (did not match the live active invitation)',
      );
    }
  } else if (active && candidate.activeActivity !== null && candidate.activeActivity !== undefined) {
    // R2-P-01 (integration review round 2): truthy non-record garbage under a
    // live active invitation was still cleared silently — neither the
    // matched-record branch nor the orphan branch covers it. Every drop
    // warns (doc 03 §7). null/undefined = "no slice" stays silent (normal).
    warnings.push(
      'activeActivity cleared on load (non-object shape under a live active invitation)',
    );
  } else if (!active && isRecord(candidate.activeActivity)) {
    // Make the doc 14 §4.3 orphan rule observable (SR-9): an activeActivity
    // with no live active invitation is cleared, warned, every time.
    warnings.push('orphan activeActivity cleared on load (no live active invitation — doc 14 §4.3)');
  }

  // Load invariant step 3: occupancy requires interior location matching playerLocation,
  // accepted live invite for hostId, and matching invitationId (LR1-15, LR2-15, LR2-16).
  let occupancy: InteriorOccupant | null = null;
  if (
    active &&
    active.status === 'accepted' &&
    playerLocation !== 'exterior' &&
    isRecord(candidate.occupancy)
  ) {
    const occ = candidate.occupancy;
    const occPos = isRecord(occ.localPos) ? occ.localPos : null;
    if (
      typeof occ.residentId === 'string' &&
      occ.residentId === active.hostId &&
      occ.location === playerLocation &&
      typeof occ.stationId === 'string' &&
      occ.stationId === SHARED_ACTIVITIES[active.activityId].stationId &&
      occ.invitationId === active.id &&
      occPos &&
      typeof occPos.x === 'number' &&
      Number.isFinite(occPos.x) &&
      typeof occPos.z === 'number' &&
      Number.isFinite(occPos.z) &&
      typeof occ.facing === 'number' &&
      Number.isFinite(occ.facing)
    ) {
      occupancy = {
        residentId: occ.residentId as ResidentId,
        location: playerLocation as InteriorLocation,
        stationId: occ.stationId,
        localPos: { x: occPos.x, z: occPos.z },
        facing: occ.facing,
        invitationId: active.id,
      };
    } else {
      warnings.push('inconsistent interior occupancy cleared on load');
    }
  } else if (isRecord(candidate.occupancy)) {
    // Adversarial-review AR-1/AR-1b (doc 09): the outer drop — no live
    // accepted invitation to anchor the persisted occupancy, or the player is
    // exterior — was silent while the inner inconsistency drop warned. Every
    // drop warns (doc 03 §7).
    warnings.push(
      'interior occupancy cleared on load (no live accepted invitation to anchor it)',
    );
  } else if (candidate.occupancy !== null && candidate.occupancy !== undefined) {
    // R2-P-01 (integration review round 2): truthy non-record occupancy
    // garbage also warns — same "every drop warns" contract.
    warnings.push(
      'interior occupancy cleared on load (non-object shape, no live accepted invitation to anchor it)',
    );
  }

  // Load invariant step 4 (SR-2b): an occupancy without its activeActivity
  // slice is completed exactly the way the production writer would have
  // written it. The OPPOSITE direction (activeActivity without occupancy)
  // is deliberately NOT cleared here: doc 14 §4.3 / doc 16 §3 (LR1-15b)
  // anchor activeActivity to the LIVE ACTIVE INVITATION, not to occupancy —
  // a mid-visit activeActivity must survive load (the recovery contract of
  // record). Step 2 above already enforces the invitation anchor.
  if (occupancy && !activeActivity && active && active.status === 'accepted') {
    activeActivity = {
      activityId: active.activityId,
      invitationId: active.id,
    };
    warnings.push('activeActivity restored from accepted invitation occupancy on load');
  }

  const rawTeach = isRecord(candidate.teaching) ? candidate.teaching : {};
  const teachingKnown: string[] = [];
  const seenKnowledgeIds = new Set<string>();
  const strippedUnknownIds: string[] = [];
  let droppedInvalidKnowledgeCount = 0;

  if (Array.isArray(rawTeach.known)) {
    for (const item of rawTeach.known) {
      if (typeof item !== 'string' || item.length === 0) {
        droppedInvalidKnowledgeCount += 1;
        continue;
      }
      if (!KNOWLEDGE_IDS.has(item)) {
        strippedUnknownIds.push(item);
        continue;
      }
      if (!seenKnowledgeIds.has(item)) {
        seenKnowledgeIds.add(item);
        teachingKnown.push(item);
      }
    }
  } else if (rawTeach.known !== undefined) {
    warnings.push('teaching.known had non-array shape; reset to empty');
  }

  if (strippedUnknownIds.length > 0) {
    warnings.push(
      `unknown teaching knowledge stripped (${strippedUnknownIds.join(', ')})`,
    );
  }
  if (droppedInvalidKnowledgeCount > 0) {
    warnings.push(
      `invalid teaching knowledge entries dropped (${droppedInvalidKnowledgeCount})`,
    );
  }

  return {
    invitations: {
      active,
      history: finalHistory,
      lastOfferDayByHost,
    },
    occupancy,
    teaching: { known: teachingKnown },
    activeActivity,
  };
}

/**
 * Defensive sanitizer for the Hearth & Crumb Bakery interior state (WorldState v8).
 * Day stamps stay >= 0; lifetime counters never go negative; unknown fields fall back to defaults.
 */
function sanitizeBakeryState(raw: unknown, warnings: string[]): BakeryState {
  const defaults = createInitialBakeryState();
  if (!isRecord(raw)) {
    return defaults;
  }
  const stamp = (value: unknown, fallback: number): number =>
    Math.max(0, Math.floor(asFiniteNumber(value, fallback)));
  const sanitized: BakeryState = {
    bakeCheckedDay: stamp(raw.bakeCheckedDay, defaults.bakeCheckedDay),
    kneadedDay: stamp(raw.kneadedDay, defaults.kneadedDay),
    loafSharedDay: stamp(raw.loafSharedDay, defaults.loafSharedDay),
    notesReadDay: stamp(raw.notesReadDay, defaults.notesReadDay),
    starterNotesDay: stamp(raw.starterNotesDay, defaults.starterNotesDay),
    kneadingSessions: Math.max(
      0,
      Math.floor(asFiniteNumber(raw.kneadingSessions, defaults.kneadingSessions)),
    ),
    loavesShared: Math.max(0, Math.floor(asFiniteNumber(raw.loavesShared, defaults.loavesShared))),
  };
  // Cross-consistency: the starter-loaf day can never precede the notes day it came with.
  if (sanitized.starterNotesDay > 0 && sanitized.notesReadDay === 0) {
    warnings.push('bakeryState starter day repaired against missing notes day');
    sanitized.notesReadDay = sanitized.starterNotesDay;
  }
  return sanitized;
}

/**
 * Defensive sanitizer for the Pinecone Woodshop interior state (WP-C, v16).
 * Day stamps stay >= 0; lifetime counters never go negative; day stamps in
 * the "future" (> current day) are clamped back to 0 (never-done) the same
 * way the nook/bakery sanitizers treat malformed stamps via their defaults.
 */
function sanitizeWoodshopState(raw: unknown, warnings: string[]): WoodshopState {
  const defaults = createInitialWoodshopState();
  if (!isRecord(raw)) {
    return defaults;
  }
  const stamp = (value: unknown, fallback: number): number =>
    Math.max(0, Math.floor(asFiniteNumber(value, fallback)));
  const counter = (value: unknown, fallback: number): number =>
    Math.min(9999, Math.max(0, Math.floor(asFiniteNumber(value, fallback))));
  return {
    workbenchDay: stamp(raw.workbenchDay, defaults.workbenchDay),
    plansWallDay: stamp(raw.plansWallDay, defaults.plansWallDay),
    teaCornerDay: stamp(raw.teaCornerDay, defaults.teaCornerDay),
    workbenchSessions: counter(raw.workbenchSessions, defaults.workbenchSessions),
    plansWallReadings: counter(raw.plansWallReadings, defaults.plansWallReadings),
    teaCups: counter(raw.teaCups, defaults.teaCups),
  };
}

/**
 * Defensive sanitizer for the Linden Book Nook interior state (WorldState v9).
 * Day stamps stay >= 0; lifetime counters never go negative; booksRead clamps to the shelf cycle.
 */
function sanitizeNookState(raw: unknown, warnings: string[]): NookState {
  const defaults = createInitialNookState();
  if (!isRecord(raw)) {
    return defaults;
  }
  const stamp = (value: unknown, fallback: number): number =>
    Math.max(0, Math.floor(asFiniteNumber(value, fallback)));
  return {
    shelfBrowsedDay: stamp(raw.shelfBrowsedDay, defaults.shelfBrowsedDay),
    teaSharedDay: stamp(raw.teaSharedDay, defaults.teaSharedDay),
    notesReadDay: stamp(raw.notesReadDay, defaults.notesReadDay),
    starterTeaDay: stamp(raw.starterTeaDay, defaults.starterTeaDay),
    booksRead: Math.min(4, Math.max(0, Math.floor(asFiniteNumber(raw.booksRead, defaults.booksRead)))),
    teasShared: Math.max(0, Math.floor(asFiniteNumber(raw.teasShared, defaults.teasShared))),
  };
}

/**
 * Defensive sanitizer for the Copperwheel Cottage interior state (WorldState v10).
 * Day stamps stay >= 0; lifetime counters never go negative; projectsAdmired clamps to the bench cycle.
 */
function sanitizeCopperwheelState(raw: unknown, warnings: string[]): CopperwheelState {
  const defaults = createInitialCopperwheelState();
  if (!isRecord(raw)) {
    return defaults;
  }
  const stamp = (value: unknown, fallback: number): number =>
    Math.max(0, Math.floor(asFiniteNumber(value, fallback)));
  return {
    benchCheckedDay: stamp(raw.benchCheckedDay, defaults.benchCheckedDay),
    helpedDay: stamp(raw.helpedDay, defaults.helpedDay),
    teaSharedDay: stamp(raw.teaSharedDay, defaults.teaSharedDay),
    notesReadDay: stamp(raw.notesReadDay, defaults.notesReadDay),
    starterTeaDay: stamp(raw.starterTeaDay, defaults.starterTeaDay),
    projectsAdmired: Math.min(
      4,
      Math.max(0, Math.floor(asFiniteNumber(raw.projectsAdmired, defaults.projectsAdmired))),
    ),
    windingSessions: Math.max(
      0,
      Math.floor(asFiniteNumber(raw.windingSessions, defaults.windingSessions)),
    ),
    teasShared: Math.max(0, Math.floor(asFiniteNumber(raw.teasShared, defaults.teasShared))),
  };
}

/**
 * Defensive sanitizer for the Sunbeam Greenhouse shared growing-corner state (WorldState v7).
 * Plot invariants: empty pots carry no progress; crops never exceed stage 3; counters never go negative.
 */
function sanitizeGreenhouseState(raw: unknown, warnings: string[]): GreenhouseState {
  const defaults = createInitialGreenhouseState();
  if (!isRecord(raw)) {
    return defaults;
  }
  const validCropIds = new Set(GREENHOUSE_CROPS.map((c) => c.id));
  const rawPlots = Array.isArray(raw.plots) ? raw.plots : [];
  const plots: GreenhousePlotState[] = [];
  for (let i = 0; i < GREENHOUSE_PLOT_COUNT; i++) {
    const entry = rawPlots[i];
    if (!isRecord(entry)) {
      plots.push(createInitialGreenhousePlot());
      continue;
    }
    const cropId =
      typeof entry.cropId === 'string' && validCropIds.has(entry.cropId as GreenhouseCropId)
        ? (entry.cropId as GreenhouseCropId)
        : null;
    if (!cropId) {
      plots.push(createInitialGreenhousePlot());
      continue;
    }
    const stageRaw = Math.floor(asFiniteNumber(entry.stage, 0));
    const stage = Math.max(0, Math.min(3, stageRaw)) as GreenhouseGrowthStage;
    const nightsGrown = Math.max(0, Math.floor(asFiniteNumber(entry.nightsGrown, 0)));
    plots.push({
      cropId,
      plantedDay: Math.max(1, Math.floor(asFiniteNumber(entry.plantedDay, 1))),
      nightsGrown: Math.max(nightsGrown, stage === 3 ? 1 : 0),
      stage,
      wateredToday: asBoolean(entry.wateredToday, false),
      // GA-2 care streak — backfilled to 0 for pre-v12 saves (missing a day just waits).
      waterStreak: Math.max(0, Math.floor(asFiniteNumber(entry.waterStreak, 0))),
    });
  }
  if (rawPlots.length !== GREENHOUSE_PLOT_COUNT) {
    warnings.push('greenhouseState plots repaired to the fixed four-pot shelf');
  }
  return {
    plots,
    noteReadDay: Math.max(0, Math.floor(asFiniteNumber(raw.noteReadDay, 0))),
    totalHarvests: Math.max(0, Math.floor(asFiniteNumber(raw.totalHarvests, 0))),
    totalPlanted: Math.max(0, Math.floor(asFiniteNumber(raw.totalPlanted, 0))),
  };
}

/**
 * Pure sequential v1 -> v2 save upgrader.
 */
export function migrateV1ToV2(v1Raw: Record<string, unknown>, warnings: string[] = []): Record<string, unknown> {
  const day = Math.max(1, Math.floor(asFiniteNumber(v1Raw.day, 1)));
  const minuteOfDay = clampMinuteOfDay(asFiniteNumber(v1Raw.minuteOfDay, DEFAULT_START_MINUTE));
  const flags = sanitizeFlags(v1Raw.flags, warnings);
  const residents = sanitizeResidents(v1Raw.residents, warnings);
  const season = getSeasonForDay(day).season;
  const npcRuntime = createInitialNpcRuntime(minuteOfDay, flags.claraArthurReconciled, season);
  const playerRelations = createInitialPlayerRelations(residents);
  const npcRelations = createInitialNpcRelations(flags.claraArthurReconciled);

  // AR-3 (doc 09): the caller's warnings array is passed through so per-step
  // repairs (including the memories cap) are observable in the load result
  // instead of being swallowed by this local array.
  const memories = sanitizeMemories(v1Raw.memories, warnings).map((m) => ({
    ...m,
    phase: m.phase || getTimePhase(minuteOfDay),
  }));

  return {
    ...v1Raw,
    schemaVersion: 2,
    simSeed: DEFAULT_SIM_SEED,
    regionId: DEFAULT_REGION_ID,
    day,
    minuteOfDay,
    season,
    weather: 'sunlit',
    residents,
    npcRuntime,
    playerRelations,
    npcRelations,
    activeEncounters: [],
    worldEvents: [],
    npcActivityHistory: createInitialNpcActivityHistory(),
    flags,
    memories,
  };
}

/**
 * Pure sequential v2 -> v3 save upgrader adding Character Excellence fields
 * (posture, seats, carryable props, dialogue topic history, side stories, needs & 10 emotions).
 */
export function migrateV2ToV3(v2Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v2Raw,
    schemaVersion: 3,
    playerPosture: 'standing',
    playerSeatId: null,
    playerHeldItem: null,
    worldProps: createInitialWorldProps(),
    topicHistory: {},
    lastTopicByResident: {},
    sideFlags: {},
  };
}

/**
 * Pure sequential v3 -> v4 save upgrader adding bounded per-NPC subjective memories.
 * Strictly avoids manufacturing firsthand memories without save-backed participant/witness evidence.
 */
export function migrateV3ToV4(v3Raw: Record<string, unknown>, warnings: string[] = []): Record<string, unknown> {
  const day = Math.max(1, Math.floor(asFiniteNumber(v3Raw.day, 1)));
  const minuteOfDay = clampMinuteOfDay(asFiniteNumber(v3Raw.minuteOfDay, DEFAULT_START_MINUTE));
  const flags = sanitizeFlags(v3Raw.flags, warnings);
  const residents = sanitizeResidents(v3Raw.residents, warnings);
  const memories = sanitizeMemories(v3Raw.memories, warnings);
  const playerRelations = sanitizePlayerRelations(v3Raw.playerRelations, residents);
  const worldEvents = sanitizeWorldEvents(v3Raw.worldEvents);

  const npcMemories = createInitialNpcMemories(
    flags.claraArthurReconciled,
    day,
    minuteOfDay,
  );

  // Sole-author canonical story flags (each flag can only be triggered by that specific resident)
  if (flags.repairedFountain && RESIDENTS_HAS('barnaby')) {
    recordNpcMemoryInPlace(
      npcMemories,
      'barnaby',
      createNpcMemoryEntry({
        id: 'ev_fountain_fixed',
        eventId: 'ev_fountain_fixed',
        tag: 'fountain_fixed',
        category: 'event',
        subjectPlayer: true,
        subjectResidents: ['barnaby'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: day,
        createdMinute: minuteOfDay,
        importance: 4,
        retention: 'durable',
        valence: 'warm',
        emotionalWeight: 78,
        detail: { placeName: 'Fountain Plaza' },
      }),
      day,
    );
  }
  if (flags.plantedMoonPetals && RESIDENTS_HAS('mina')) {
    recordNpcMemoryInPlace(
      npcMemories,
      'mina',
      createNpcMemoryEntry({
        id: 'ev_moon_petals',
        eventId: 'ev_moon_petals',
        tag: 'moon_petals',
        category: 'event',
        subjectPlayer: true,
        subjectResidents: ['mina'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: day,
        createdMinute: minuteOfDay,
        importance: 4,
        retention: 'durable',
        valence: 'warm',
        emotionalWeight: 78,
        detail: { placeName: 'Willow Step Planters' },
      }),
      day,
    );
  }
  if (flags.deliveredPostcard && RESIDENTS_HAS('jun')) {
    recordNpcMemoryInPlace(
      npcMemories,
      'jun',
      createNpcMemoryEntry({
        id: 'ev_postcard_delivered',
        eventId: 'ev_postcard_delivered',
        tag: 'postcard_delivered',
        category: 'interaction',
        subjectPlayer: true,
        subjectResidents: ['jun'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: day,
        createdMinute: minuteOfDay,
        importance: 3,
        retention: 'durable',
        valence: 'warm',
        emotionalWeight: 72,
      }),
      day,
    );
  }
  if (flags.brewedChamomileTea && RESIDENTS_HAS('sora')) {
    recordNpcMemoryInPlace(
      npcMemories,
      'sora',
      createNpcMemoryEntry({
        id: 'ev_chamomile_tea',
        eventId: 'ev_chamomile_tea',
        tag: 'chamomile_tea',
        category: 'interaction',
        subjectPlayer: true,
        subjectResidents: ['sora'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: day,
        createdMinute: minuteOfDay,
        importance: 3,
        retention: 'durable',
        valence: 'warm',
        emotionalWeight: 70,
      }),
      day,
    );
  }
  if (flags.bellRestored && RESIDENTS_HAS('arthur')) {
    recordNpcMemoryInPlace(
      npcMemories,
      'arthur',
      createNpcMemoryEntry({
        id: 'ev_bell_restored',
        eventId: 'ev_bell_restored',
        tag: 'bell_restored',
        category: 'event',
        subjectPlayer: true,
        subjectResidents: ['arthur'],
        provenance: 'firsthand',
        sourceKind: 'participant',
        createdDay: day,
        createdMinute: minuteOfDay,
        importance: 5,
        retention: 'permanent',
        valence: 'warm',
        emotionalWeight: 95,
        detail: { placeName: 'Old Bell Gazebo' },
      }),
      day,
    );
  }

  // Player Journal memories with explicit resident attribution provide verified participation evidence
  for (const jm of memories) {
    if (!jm.residentId || !RESIDENTS_HAS(jm.residentId)) continue;
    if (jm.id === 'mem_brass_clapper') {
      recordNpcMemoryInPlace(
        npcMemories,
        jm.residentId,
        createNpcMemoryEntry({
          id: 'ev_brass_clapper',
          eventId: 'ev_brass_clapper',
          tag: 'brass_clapper',
          category: 'interaction',
          subjectPlayer: true,
          subjectResidents: [jm.residentId],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: jm.day,
          createdMinute: minuteOfDay,
          importance: 4,
          retention: 'durable',
          valence: 'warm',
          emotionalWeight: 75,
        }),
        day,
      );
    } else if (jm.id === 'mem_bell_mystery') {
      recordNpcMemoryInPlace(
        npcMemories,
        jm.residentId,
        createNpcMemoryEntry({
          id: 'ev_bell_mystery',
          eventId: 'ev_bell_mystery',
          tag: 'bell_mystery',
          category: 'interaction',
          subjectPlayer: true,
          subjectResidents: [jm.residentId],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: jm.day,
          createdMinute: minuteOfDay,
          importance: 3,
          retention: 'durable',
          valence: 'neutral',
          emotionalWeight: 60,
        }),
        day,
      );
    }
  }

  // Recorded player friction per resident
  for (const id of RESIDENT_ORDER) {
    const prel = playerRelations[id];
    if (prel && prel.negativeCount > 0) {
      const fDay = prel.lastTalkDay ?? day;
      recordNpcMemoryInPlace(
        npcMemories,
        id,
        createNpcMemoryEntry({
          id: `ev_player_blunt_${id}`,
          eventId: `ev_player_blunt_${id}`,
          tag: 'player_blunt',
          category: 'friction',
          subjectPlayer: true,
          subjectResidents: [id],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: Math.min(day, fDay),
          createdMinute: minuteOfDay,
          importance: 3,
          retention: 'durable',
          valence: 'tense',
          emotionalWeight: 70,
        }),
        day,
      );
    }
  }

  // Recent single-actor player_help worldEvents provide verified recipient evidence
  for (const ev of worldEvents) {
    if (day - ev.day > DURABLE_MEMORY_TTL_DAYS || ev.day > day) continue;
    if (ev.kind === 'player_help' && ev.actors.length === 1) {
      const targetId = ev.actors[0];
      recordNpcMemoryInPlace(
        npcMemories,
        targetId,
        createNpcMemoryEntry({
          id: ev.id,
          eventId: ev.id,
          tag: 'player_gift',
          category: 'interaction',
          subjectPlayer: true,
          subjectResidents: [targetId],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: ev.day,
          createdMinute: ev.minuteOfDay,
          importance: 3,
          retention: 'durable',
          valence: 'warm',
          emotionalWeight: 70,
        }),
        day,
      );
    }
  }

  return {
    ...v3Raw,
    schemaVersion: 4,
    npcMemories,
  };
}

function RESIDENTS_HAS(id: ResidentId): boolean {
  return (RESIDENT_ORDER as readonly string[]).includes(id);
}

/**
 * Pure sequential v4 -> v5 save upgrader adding structured multi-stage storyline progress
 * hydrated cleanly from existing v4 story flags and sideFlags while leaving v4 npcMemories intact.
 */
export function migrateV4ToV5(v4Raw: Record<string, unknown>): Record<string, unknown> {
  const warnings: string[] = [];
  const day = Math.max(1, Math.floor(asFiniteNumber(v4Raw.day, 1)));
  const flags = sanitizeFlags(v4Raw.flags, warnings);
  const sideFlags = sanitizeSideFlags(v4Raw.sideFlags);
  const storylines = hydrateStorylinesFromLegacyState({ flags, sideFlags, day });

  return {
    ...v4Raw,
    schemaVersion: 5,
    storylines,
  };
}

/**
 * Pure sequential v5 -> v6 save upgrader adding Milestone 2C Everyday Life fields:
 * cottage interior location/state, personal satchel inventory, daily activities, and keepsake tracking.
 */
export function migrateV5ToV6(v5Raw: Record<string, unknown>): Record<string, unknown> {
  const starterInv = createStarterInventory();
  const discovered = Object.keys(starterInv) as PersonalItemId[];

  // Grant keepsake editions for already-completed storylines in legacy saves
  const storylines = isRecord(v5Raw.storylines) ? v5Raw.storylines : {};
  const zine = isRecord(storylines.side_pip_zine) ? storylines.side_pip_zine : null;
  if (zine && zine.status === 'completed') {
    starterInv.willow_zine_copy = 1;
    discovered.push('willow_zine_copy');
  }

  const extPos = isRecord(v5Raw.playerPos)
    ? {
        x: asFiniteNumber(v5Raw.playerPos.x, PLAYER_SPAWN.x),
        z: asFiniteNumber(v5Raw.playerPos.z, PLAYER_SPAWN.z),
      }
    : { ...PLAYER_SPAWN };

  return {
    ...v5Raw,
    schemaVersion: 6,
    playerLocation: 'exterior',
    exteriorPlayerPos: extPos,
    exteriorPlayerFacing: asFiniteNumber(v5Raw.playerFacing, PLAYER_DEFAULT_FACING),
    inventory: starterInv,
    discoveredItemIds: discovered,
    cottageState: createInitialCottageState(),
    dailyActivities: createInitialDailyActivities(),
    neighborGiftsReceived: [],
  };
}

/**
 * Pure sequential v6 -> v7 save upgrader adding Milestone 3 Build 6 fields:
 * the Sunbeam Greenhouse shared growing-corner state. Existing interior locations are preserved.
 */
export function migrateV6ToV7(v6Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v6Raw,
    schemaVersion: 7,
    greenhouseState: createInitialGreenhouseState(),
  };
}

/**
 * Pure sequential v7 -> v8 save upgrader adding Milestone 3 Build 7 fields:
 * the Hearth & Crumb Bakery visitable-interior state. Existing interior locations are preserved.
 */
export function migrateV7ToV8(v7Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v7Raw,
    schemaVersion: 8,
    bakeryState: createInitialBakeryState(),
  };
}

/**
 * Pure sequential v8 -> v9 save upgrader adding Milestone 3 Build 8 fields:
 * the Linden Book Nook visitable-interior state. Existing interior locations are preserved.
 */
export function migrateV8ToV9(v8Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v8Raw,
    schemaVersion: 9,
    nookState: createInitialNookState(),
  };
}

/**
 * Pure sequential v9 -> v10 save upgrader adding Milestone 3 Build 9 fields:
 * the Copperwheel Cottage visitable-interior state. Existing interior locations are preserved.
 */
export function migrateV9ToV10(v9Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v9Raw,
    schemaVersion: 10,
    copperwheelState: createInitialCopperwheelState(),
  };
}

/**
 * Pure sequential v10 -> v11 save upgrader adding Living Relationships slices
 * (invitations, interior occupancy, teaching, active shared activity) while leaving
 * all prior interior and progress slices untouched.
 */
export function migrateV10ToV11(v10Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v10Raw,
    schemaVersion: 11,
    invitations: v10Raw.invitations ?? createInitialInvitationState(),
    occupancy: v10Raw.occupancy ?? null,
    teaching: v10Raw.teaching ?? createInitialTeachingState(),
    activeActivity: v10Raw.activeActivity ?? null,
  };
}

/**
 * Pure sequential v11 -> v12 save upgrader adding Everyday Gameplay slices:
 * the community contribution shelves (GA-1) and per-plot greenhouse care
 * streaks (GA-2, backfilled to 0 — a fresh streak is a patient streak).
 */
export function migrateV11ToV12(v11Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v11Raw,
    schemaVersion: 12,
    communityProjects: v11Raw.communityProjects ?? createInitialCommunityProjectsState(),
  };
}

/** Gardening Expansion — v12→v13: adds the `gardens` map for outdoor beds. */
export function migrateV12ToV13(v12Raw: Record<string, unknown>): Record<string, unknown> {
  return {
    ...v12Raw,
    schemaVersion: 13,
    gardens: v12Raw.gardens ?? {},
  };
}

/**
 * Stage 2 — v13→v14: the four persisted WorldState fields (collections,
 * chronicle, almanac, npcBiographies), the lrCompleted_* idempotency-guard
 * backfill, and the one-time day-keyed sideFlags prune.
 *
 * NORMATIVE SEQUENCE (Deliverable 06 §4; Deliverable 02 §7):
 *   1. defaults (?? preserve-if-present; manufacture nothing)
 *   2. collections backfill (surviving mem_photo_first_* and mem_fish_first_*
 *      rows, ∪ fish ingredientDiscovered flags — read PRE-MOVE where they live)
 *   3. almanac backfill (years 1..currentYear-1; legacy-OR-year-keyed festival
 *      read so Year 1 is not lost; empty years emitted; backfilled: true)
 *   4. chronicle MOVE (classify surviving everyday rows; re-home day-ascending;
 *      mem_arrival moves as a real row)
 *   5. npcBiographies fold (surviving durable/permanent rows, importance ≥ 2;
 *      firstMetDay folds from the earliest surviving row's createdDay —
 *      recoverable v13 fact, preserved; backfilled: true marks provenance)
 *   6. lrCompleted_* backfill (RC-3 RESOLUTION: scans memories ∪ CHRONICLE
 *      POST-MOVE — the classification re-homes mem_lr_* and mem_inv_* rows into
 *      the chronicle, so a memories-only scan would miss surviving rows and
 *      cause one unintended reward re-grant. Registry-driven: each
 *      SHARED_ACTIVITIES id checks its exact def.memoryId across both
 *      containers; malformed rows are irrelevant; boolean writes are
 *      idempotent under repetition)
 *   7. one-time day-keyed sideFlags prune (the SHARED helper — runtime ≡
 *      migration semantics; only needDone_* and gardenShare_*; entryDay <
 *      world.day eligible; dailyLettersRead excluded structurally)
 *   8. warnings plumbed through every step
 *   (9. the CURRENT_SCHEMA_VERSION bump lands LAST in the same change — the
 *   chain-tip guard pins it)
 *
 * Purity: spread-merge steps; the input object is never mutated; every step is
 * deterministic and RNG-free; re-running the full chain on the output is
 * byte-stable (the v14 chain-skip assertion pins it).
 */
export function migrateV13ToV14(v13Raw: Record<string, unknown>, warnings: string[] = []): Record<string, unknown> {
  // ── Step 1: defaults (preserve-if-present) ──
  const rawMemories = Array.isArray(v13Raw.memories) ? (v13Raw.memories as Array<Record<string, unknown>>) : [];
  const day = Math.max(1, Math.floor(asFiniteNumber(v13Raw.day, 1)));
  const currentYear = Math.floor((day - 1) / 40) + 1;

  // ── Step 2: collections backfill (PRE-MOVE read) ──
  const photoRegistry = new Set(PHOTO_SUBJECTS.map((s) => s.id));
  const fishRegistry = new Set<string>(FISH_SPECIES_IDS as readonly string[]);
  const collections: CanonicalCollections = {
    photos: [],
    fish: [],
  };
  const photoSeen = new Set<string>();
  const fishSeen = new Set<string>();
  let droppedCollectionIds = 0;
  for (const item of rawMemories) {
    const id = typeof item?.id === 'string' ? item.id : '';
    if (id.startsWith('mem_photo_first_')) {
      const subjectId = id.slice('mem_photo_first_'.length);
      if (photoRegistry.has(subjectId)) {
        if (!photoSeen.has(subjectId)) {
          photoSeen.add(subjectId);
          collections.photos.push(subjectId);
        } else {
          droppedCollectionIds++;
        }
      } else {
        droppedCollectionIds++;
      }
    } else if (id.startsWith('mem_fish_first_')) {
      const fishId = id.slice('mem_fish_first_'.length);
      if (fishRegistry.has(fishId)) {
        if (!fishSeen.has(fishId)) {
          fishSeen.add(fishId);
          collections.fish.push(fishId);
        } else {
          droppedCollectionIds++;
        }
      } else {
        droppedCollectionIds++;
      }
    }
  }
  // Defensive copy: the lrCompleted_* backfill (step 6) writes markers into
  // this record, so it must NEVER be the input's own object (purity — the
  // caller's payload is left untouched; pinned by the migration determinism test).
  const rawSideFlags: Record<string, unknown> = isRecord(v13Raw.sideFlags) ? { ...v13Raw.sideFlags } : {};
  // Fish identity UNIONS with the eviction-immune ingredientDiscovered_<fish>
  // sideFlags (Deliverable 02 §3 note 12 — documented redundancy).
  for (const fishId of fishRegistry) {
    if (!fishSeen.has(fishId) && Boolean(rawSideFlags[`ingredientDiscovered_${fishId}`])) {
      fishSeen.add(fishId);
      collections.fish.push(fishId);
    }
  }
  collections.fish.sort();
  if (droppedCollectionIds > 0) {
    warnings.push(`collections backfill: ${droppedCollectionIds} unresolvable/evicted-row id(s) skipped (registry-validated)`);
  }

  // ── Step 3: almanac backfill (years 1..currentYear-1) ──
  const almanac: Record<number, YearAlmanacSummary> = {};
  if (isRecord(v13Raw.almanac)) {
    // preserve-if-present (a hand-authored v13.5 payload may carry entries)
    for (const [k, v] of Object.entries(v13Raw.almanac as Record<string, unknown>)) {
      const y = parseInt(k, 10);
      if (Number.isInteger(y) && y >= 1 && y < currentYear && isRecord(v)) {
        almanac[y] = {
          year: y,
          backfilled: asBoolean(v.backfilled, true),
          festivals: Array.isArray(v.festivals) ? (v.festivals as string[]).slice(0, 4) : [],
          projectsCompleted: Math.max(0, Math.floor(asFiniteNumber(v.projectsCompleted, 0))),
        };
      }
    }
  }
  for (let y = 1; y < currentYear; y++) {
    if (almanac[y]) continue;
    // Legacy-OR-year-keyed festival read (Year-1 saves are not lost — F-10).
    const festFlags: Record<string, boolean | number | string> = {};
    const sideFlagsTyped = rawSideFlags as Record<string, boolean | number | string>;
    for (const fest of SEASONAL_FESTIVALS) {
      if (hasAttendedFestivalInYear(sideFlagsTyped, fest.id, y)) {
        festFlags[fest.id] = true;
      }
    }
    almanac[y] = {
      year: y,
      backfilled: true,
      festivals: Object.keys(festFlags),
      projectsCompleted: 0,
      // Snapshot fields omitted: pre-v14 per-year deltas genuinely do not
      // exist anywhere (npcPerceptions holds only current clamped deltas).
    };
    warnings.push(`almanac backfill: year ${y} reconstructed from festival sideFlags (empty years are quiet, not missing)`);
  }

  // ── Step 4: chronicle MOVE (classify; re-home day-ascending) ──
  const moved: JournalMemory[] = [];
  const keptEveryday: JournalMemory[] = [];
  const moveSeen = new Set<string>();
  let droppedDuplicateIds = 0;
  for (const item of rawMemories) {
    const row = sanitizeChronicleRow(item);
    if (row === null) {
      warnings.push('v14 migration: malformed journal row dropped during the chronicle MOVE');
      continue;
    }
    if (moveSeen.has(row.id)) {
      // Keep-first duplicate collapse — never silent (doc 03 §7 posture: the
      // equivalent sanitizer collapse warns too).
      droppedDuplicateIds++;
      continue;
    }
    moveSeen.add(row.id);
    if (isChronicleRow(row.id)) {
      moved.push(row);
    } else {
      keptEveryday.push(row);
    }
  }
  if (droppedDuplicateIds > 0) {
    warnings.push(`v14 migration: ${droppedDuplicateIds} duplicate journal row id(s) collapsed keep-first during the MOVE`);
  }
  // Append-ordered: sort by day ascending, stable within equal days.
  moved.sort((a, b) => a.day - b.day);
  warnings.push(`chronicle MOVE: ${moved.length} milestone row(s) re-homed from the bounded journal (day-ascending)`);

  // Preserve-if-present chronicle (hand-authored v13.5 payloads), deduped.
  const chronicle: JournalMemory[] = [];
  if (Array.isArray(v13Raw.chronicle)) {
    for (const item of v13Raw.chronicle) {
      const row = sanitizeChronicleRow(item);
      if (row && !moveSeen.has(row.id)) {
        moveSeen.add(row.id);
        chronicle.push(row);
      }
    }
  }
  chronicle.push(...moved);

  // ── Step 5: npcBiographies fold ──
  const rawNpcMemories = isRecord(v13Raw.npcMemories) ? v13Raw.npcMemories : {};
  const npcBiographies: Partial<Record<ResidentId, ResidentBiography>> = {};
  const foldSource = createEmptyNpcMemories();
  for (const id of RESIDENT_ORDER) {
    const list = rawNpcMemories[id];
    foldSource[id] = Array.isArray(list) ? (list as NpcMemoryEntry[]).filter(isRecord).map((m) => m as NpcMemoryEntry) : [];
  }
  // Fold surviving durable/permanent rows (importance ≥ 2). firstMetDay folds
  // from the earliest surviving row's createdDay — the v13 NpcMemoryEntry
  // always carried createdDay, so the earliest-met fact IS recoverable and is
  // preserved (player-progress retention). The v14-only disclosure is
  // backfilled: true (pre-v14 provenance), not a null firstMetDay. The load
  // sanitizer's additive re-fold reproduces the same value, keeping the full
  // chain and this step consistent.
  const foldIn: Partial<Record<ResidentId, ResidentBiography>> = {};
  foldNpcMemoriesIntoBiographies(foldSource, foldIn);
  for (const [id, bio] of Object.entries(foldIn)) {
    npcBiographies[id as ResidentId] = { ...bio, backfilled: true };
  }
  // Preserve-if-present hand-authored biographies.
  if (isRecord(v13Raw.npcBiographies)) {
    for (const [k, v] of Object.entries(v13Raw.npcBiographies as Record<string, unknown>)) {
      if ((RESIDENT_ORDER as readonly string[]).includes(k) && isRecord(v) && !npcBiographies[k as ResidentId]) {
        npcBiographies[k as ResidentId] = {
          firstMetDay: v.firstMetDay === null ? null : asFiniteNumber(v.firstMetDay, -1) >= 1 ? Math.floor(asFiniteNumber(v.firstMetDay, -1)) : null,
          notableTags: Array.isArray(v.notableTags) ? (v.notableTags as string[]).slice(0, 6) : [],
          lastNotableDay: asFiniteNumber(v.lastNotableDay, -1) >= 1 ? Math.floor(asFiniteNumber(v.lastNotableDay, -1)) : null,
          backfilled: asBoolean(v.backfilled, true),
        };
      }
    }
  }

  // ── Step 6: lrCompleted_* backfill (RC-3 — scans memories ∪ chronicle POST-MOVE ∪ RAW ids) ──
  let backfilledCount = 0;
  const rawChronicleIds = new Set<string>();
  if (Array.isArray(v13Raw.chronicle)) {
    // Raw hand-authored v13.5 chronicle ids: a MALFORMED row (missing
    // title/summary) fails sanitizeChronicleRow and never reaches the
    // chronicle array, but its ID is still completion evidence — closing the
    // last theoretical re-grant hole (independent review finding).
    for (const item of v13Raw.chronicle as Array<unknown>) {
      if (isRecord(item) && typeof item.id === 'string') rawChronicleIds.add(item.id);
    }
  }
  for (const def of Object.values(SHARED_ACTIVITIES)) {
    const evidence =
      keptEveryday.some((m) => m.id === def.memoryId) ||
      chronicle.some((m) => m.id === def.memoryId) ||
      rawChronicleIds.has(def.memoryId) ||
      rawMemories.some((m) => m?.id === def.memoryId);
    if (evidence && rawSideFlags[`lrCompleted_${def.id}`] !== true) {
      rawSideFlags[`lrCompleted_${def.id}`] = true;
      backfilledCount++;
    }
  }
  if (backfilledCount > 0) {
    warnings.push(`lrCompleted_* backfill: ${backfilledCount} completion marker(s) set from surviving shared-activity rows`);
  }

  // ── Step 7: one-time day-keyed sideFlags prune (the SHARED helper) ──
  const sideFlagsForPrune: Record<string, boolean | number | string> = {};
  for (const [k, v] of Object.entries(rawSideFlags)) {
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      sideFlagsForPrune[k] = v;
    }
  }
  const pruneResult = pruneDayScopedSideFlags(sideFlagsForPrune, day);
  if (pruneResult.prunedKeys.length > 0) {
    warnings.push(`v14 migration: pruned ${pruneResult.prunedKeys.length} stale day-keyed sideFlag(s) (needDone_*/gardenShare_* only; dailyLettersRead untouched)`);
  }

  // ── Step 8: warnings plumbed; the schema stamp lands with the sanitizer pass ──
  return {
    ...v13Raw,
    schemaVersion: 14,
    collections,
    chronicle,
    almanac,
    npcBiographies,
    memories: keptEveryday,
    sideFlags: pruneResult.record,
  };
}

/**
 * Stage 4 WP-A — v14→v15 migration (the stage's one schema bump; protocol
 * step order per docs/architecture/master-architecture/07 §2).
 *
 * Additive-only and preserve-if-present. NO data is read from the v14
 * payload to construct pursuit state (immune to legacy-shape drift): all
 * ten residents backfill to stage 0 with stageStartedDay = max(1, saveDay)
 * — Year 2+ saves begin their new chapters at load, honestly, with no
 * history manufactured. A hand-authored v14.5 payload that already carries
 * a record-shaped `residentPursuits` is preserved verbatim; the sanitizer
 * pass after the chain clamps every entry to registry-valid values.
 *
 * Purity: spread-merge; the input payload is never mutated; deterministic
 * and RNG-free; re-running the chain on the output is byte-stable.
 */
export function migrateV14ToV15(v14Raw: Record<string, unknown>, warnings: string[] = []): Record<string, unknown> {
  const day = Math.max(1, Math.floor(asFiniteNumber(v14Raw.day, 1)));
  let residentPursuits: Record<string, unknown>;
  if (isRecord(v14Raw.residentPursuits)) {
    // Preserve-if-present (hand-authored v14.5 payloads); the sanitizer
    // clamps entries to registry-valid values right after the chain.
    residentPursuits = { ...v14Raw.residentPursuits };
  } else {
    residentPursuits = createInitialResidentPursuits(day) as Record<string, unknown>;
    warnings.push(
      `residentPursuits backfill: all ${Object.keys(residentPursuits).length} resident(s) seeded at stage 0, stageStartedDay ${day} (Year 2+ chapters begin at load; nothing manufactured)`,
    );
  }
  return {
    ...v14Raw,
    schemaVersion: 15,
    residentPursuits,
  };
}

/**
 * WP-C — v15→v16 migration (the package's one schema bump; protocol step
 * order per docs/architecture/master-architecture/07 §2).
 *
 * Additive-only and preserve-if-present. NO data is read from the v15
 * payload to construct woodshop state: all six counters backfill to the
 * fresh all-zero shape (visit counters mirroring the bakeryState pattern,
 * audit Table 9). A hand-authored v15.5 payload that already carries a
 * record-shaped `woodshopState` is preserved verbatim; the sanitizer pass
 * after the chain clamps every field. Rollback note: dropping the field
 * returns a v16 payload to v15 semantics — no v15 code ever reads it, so
 * the bump is strictly additive and reversible by removing this step.
 *
 * Purity: spread-merge; the input payload is never mutated; deterministic
 * and RNG-free; re-running the chain on the output is byte-stable.
 */
export function migrateV15ToV16(v15Raw: Record<string, unknown>, warnings: string[] = []): Record<string, unknown> {
  let woodshopState: Record<string, unknown>;
  if (isRecord(v15Raw.woodshopState)) {
    // Preserve-if-present (hand-authored v15.5 payloads); the sanitizer
    // clamps fields right after the chain.
    woodshopState = { ...v15Raw.woodshopState };
  } else {
    woodshopState = createInitialWoodshopState() as unknown as Record<string, unknown>;
    warnings.push(
      'woodshopState backfill: visit counters seeded at zero (the woodshop interior opens with no manufactured history)',
    );
  }
  return {
    ...v15Raw,
    schemaVersion: 16,
    woodshopState,
  };
}

export function migrateWorldState(raw: unknown): MigrationResult {
  const warnings: string[] = [];
  const detected = detectSchemaVersion(raw);
  if (detected === null) {
    warnings.push(`unrecognized or corrupt save payload; created fresh WorldState v${CURRENT_SCHEMA_VERSION}`);
    return {
      state: createDefaultWorldState(),
      migratedFromVersion: null,
      warnings,
    };
  }

  let working: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version = detected;

  if (version === 1) {
    working = migrateV1ToV2(working, warnings);
    version = 2;
  }

  if (version === 2) {
    working = migrateV2ToV3(working);
    version = 3;
  }

  if (version === 3) {
    working = migrateV3ToV4(working, warnings);
    version = 4;
  }

  if (version === 4) {
    working = migrateV4ToV5(working);
    version = 5;
  }

  if (version === 5) {
    working = migrateV5ToV6(working);
    version = 6;
  }

  if (version === 6) {
    working = migrateV6ToV7(working);
    version = 7;
  }

  if (version === 7) {
    working = migrateV7ToV8(working);
    version = 8;
  }

  if (version === 8) {
    working = migrateV8ToV9(working);
    version = 9;
  }

  if (version === 9) {
    working = migrateV9ToV10(working);
    version = 10;
  }

  if (version === 10) {
    working = migrateV10ToV11(working);
    version = 11;
  }

  if (version === 11) {
    working = migrateV11ToV12(working);
    version = 12;
  }

  if (version === 12) {
    working = migrateV12ToV13(working);
    version = 13;
  }

  if (version === 13) {
    working = migrateV13ToV14(working, warnings);
    version = 14;
  }

  if (version === 14) {
    working = migrateV14ToV15(working, warnings);
    version = 15;
  }

  if (version === 15) {
    working = migrateV15ToV16(working, warnings);
    version = 16;
  }

  if (version > CURRENT_SCHEMA_VERSION) {
    warnings.push(`save version ${version} newer than runtime ${CURRENT_SCHEMA_VERSION}; sanitized conservatively`);
  }

  const sanitized = sanitizeWorldState(working, warnings);
  return {
    state: sanitized,
    migratedFromVersion: detected,
    warnings,
  };
}
