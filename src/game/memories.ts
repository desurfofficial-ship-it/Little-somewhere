import {
  NpcMemoryCategory,
  NpcMemoryDetail,
  ResidentBiography,
  NpcMemoryDistortionFlavor,
  NpcMemoryEntry,
  NpcMemoryProvenance,
  NpcMemoryRetention,
  NpcMemorySourceKind,
  NpcMemoryValence,
  NpcNpcRelation,
  PersonalItemId,
  ResidentId,
  Vec2,
  WorldState,
} from './types';
import { PERSONAL_ITEM_MAP } from './inventory';
import {
  RESIDENTS,
  RESIDENT_EXTRA_ACTIVITIES,
  RESIDENT_ORDER,
} from './residents';
import {
  getNpcRelation,
  getNpcRelationTier,
  shouldSuppressNpcSocial,
  stampNpcGossipInPlace,
} from './relationships';
import { hashSeed, mulberry32 } from './rng';
import { clampMinuteOfDay, DEFAULT_START_MINUTE } from './time';
import { distance2D, LANDMARK_ZONES } from './worldMap';

// Initial tunable constants for Phase 3 (bounded memory & controlled gossip)
export const MAX_NPC_MEMORIES_PER_RESIDENT = 14;
export const MAX_PERMANENT_MEMORIES_PER_RESIDENT = 6;
export const EPHEMERAL_RUMOR_TTL_DAYS = 5;
export const DURABLE_MEMORY_TTL_DAYS = 18;
export const LOCAL_WITNESS_RADIUS = 8.5;
export const ACOUSTIC_BELL_RADIUS = 30;

export const MAX_GOSSIP_PER_ENCOUNTER = 1;
export const MAX_GOSSIP_HOPS = 2;
export const MAX_FRICTION_GOSSIP_HOPS = 1;
export const MAX_SHARES_PER_ENTRY = 3;
export const GOSSIP_MIN_AFFINITY = 20;
export const GOSSIP_MAX_TENSION = 30;
export const GOSSIP_SENSITIVE_MIN_AFFINITY = 38;
export const GOSSIP_SENSITIVE_MAX_TENSION = 20;
export const GOSSIP_CONFIDENCE_STEP_HOP1 = 22;
export const GOSSIP_CONFIDENCE_STEP_HOP2 = 30;
export const GOSSIP_MIN_CONFIDENCE = 25;
export const CORROBORATION_CONFIDENCE_BONUS = 10;
export const MAX_SECONDHAND_CONFIDENCE = 85;

export const VALID_MEMORY_PROVENANCES = new Set<NpcMemoryProvenance>([
  'firsthand',
  'secondhand',
  'rumor',
]);

export const VALID_MEMORY_SOURCE_KINDS = new Set<NpcMemorySourceKind>([
  'participant',
  'witness',
  'player_told',
  'gossip',
]);

export const VALID_MEMORY_CATEGORIES = new Set<NpcMemoryCategory>([
  'event',
  'interaction',
  'friction',
  'social_impression',
  'town_lore',
]);

export const VALID_MEMORY_RETENTIONS = new Set<NpcMemoryRetention>([
  'permanent',
  'durable',
  'ephemeral',
]);

export const VALID_MEMORY_VALENCES = new Set<NpcMemoryValence>([
  'warm',
  'neutral',
  'tense',
]);

export const VALID_MEMORY_DISTORTIONS = new Set<NpcMemoryDistortionFlavor>([
  'none',
  'uncertain',
  'exaggerated',
  'softened',
  'misattributed_motive',
]);

export function getProvenanceRank(provenance: NpcMemoryProvenance): number {
  switch (provenance) {
    case 'firsthand':
      return 3;
    case 'secondhand':
      return 2;
    case 'rumor':
      return 1;
  }
}

export function getDefaultExpiryDay(
  retention: NpcMemoryRetention,
  learnedDay: number,
): number | undefined {
  if (retention === 'permanent') return undefined;
  if (retention === 'durable') return learnedDay + DURABLE_MEMORY_TTL_DAYS;
  return learnedDay + EPHEMERAL_RUMOR_TTL_DAYS;
}

export function createEmptyNpcMemories(): Record<ResidentId, NpcMemoryEntry[]> {
  const out = {} as Record<ResidentId, NpcMemoryEntry[]>;
  for (const id of RESIDENT_ORDER) {
    out[id] = [];
  }
  return out;
}

export function cloneNpcMemoryEntry(entry: NpcMemoryEntry): NpcMemoryEntry {
  return {
    ...entry,
    subjectResidents: [...entry.subjectResidents],
    ...(entry.detail ? { detail: { ...entry.detail } } : {}),
  };
}

/**
 * Returns a copy of `detail` with the `acousticOnly` flag removed. A secondhand
 * listener did not "hear" the event acoustically, so the flag must not propagate.
 * Previously this set `acousticOnly: undefined`, which JSON.stringify drops —
 * breaking save/load round-trip equality (the in-memory entry carried the key
 * with an undefined value while the sanitized reload omitted it). Deleting the
 * key keeps in-memory and persisted representations identical.
 */
function stripAcousticOnly(detail: NpcMemoryDetail): NpcMemoryDetail | undefined {
  if (!('acousticOnly' in detail)) return { ...detail };
  const { acousticOnly: _omitted, ...rest } = detail;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

/**
 * Stage 2 / WS5: deep-enough biography clone for pure paths — entry objects
 * and their notableTags arrays are copied so folds on a working copy never
 * mutate the input world's entries (immutable-clone guarantee).
 */
export function cloneNpcBiographies(
  src?: Partial<Record<ResidentId, ResidentBiography>>,
): Partial<Record<ResidentId, ResidentBiography>> {
  const out: Partial<Record<ResidentId, ResidentBiography>> = {};
  if (!src) return out;
  for (const id of RESIDENT_ORDER) {
    const bio = src[id];
    if (bio) {
      out[id] = { ...bio, notableTags: [...bio.notableTags] };
    }
  }
  return out;
}

export function cloneNpcMemories(
  src?: Record<ResidentId, NpcMemoryEntry[]>,
): Record<ResidentId, NpcMemoryEntry[]> {
  const out = createEmptyNpcMemories();
  if (!src) return out;
  for (const id of RESIDENT_ORDER) {
    const list = src[id];
    if (Array.isArray(list)) {
      out[id] = list.map(cloneNpcMemoryEntry);
    }
  }
  return out;
}

export interface CreateNpcMemoryParams {
  id: string;
  eventId?: string;
  tag: string;
  category: NpcMemoryCategory;
  subjectPlayer?: boolean;
  subjectResidents?: ResidentId[];
  provenance?: NpcMemoryProvenance;
  sourceKind?: NpcMemorySourceKind;
  originResidentId?: ResidentId;
  fromResidentId?: ResidentId;
  hopCount?: number;
  confidence?: number;
  distorted?: boolean;
  distortionFlavor?: NpcMemoryDistortionFlavor;
  createdDay: number;
  createdMinute: number;
  learnedDay?: number;
  learnedMinute?: number;
  expiresDay?: number;
  importance?: number;
  retention?: NpcMemoryRetention;
  valence?: NpcMemoryValence;
  emotionalWeight?: number;
  mentionedToPlayer?: boolean;
  sharedCount?: number;
  detail?: NpcMemoryDetail;
}

/**
 * Stage 3 (validation report §9 #5 / finding V-4) — wire player moments into
 * the movement channel. The place-affinity consumer
 * (`computePlaceAffinityBias`, fed by `getLandmarkAt(target).id` in the
 * activity selector) only reacts to rows whose `detail.placeZoneId` matches a
 * landmark zone. NPC↔NPC encounter writers have always populated it;
 * player-centric producers set only the display `placeName`. This central
 * resolution closes that gap at the ONE factory every producer passes through:
 * an exact display-name match against the `LANDMARK_ZONES` registry (the same
 * registry the consumer's zone ids come from) fills `placeZoneId` when the
 * producer did not supply one.
 *
 * Determinism: pure string equality against a static registry, O(14) once per
 * memory creation (a rare, non-frame event). No RNG. Producers that know a
 * more precise zone (encounter rows, shared-activity completion) keep
 * precedence — an explicitly supplied `placeZoneId` is never overridden.
 * Names outside the registry ("South Lantern Caravan", "Hollow Oak Root") stay
 * zone-less here by design; their writers set the zone explicitly where a
 * live position is available.
 */
function resolveDetailWithZone(
  detail: NpcMemoryDetail | undefined,
): NpcMemoryDetail | undefined {
  if (!detail || Object.keys(detail).length === 0) return undefined;
  if (detail.placeZoneId || typeof detail.placeName !== 'string') {
    return { ...detail };
  }
  const zone = LANDMARK_ZONES.find((z) => z.name === detail.placeName);
  if (!zone) return { ...detail };
  return { ...detail, placeZoneId: zone.id };
}

export function createNpcMemoryEntry(params: CreateNpcMemoryParams): NpcMemoryEntry {
  const provenance = params.provenance ?? 'firsthand';
  const sourceKind =
    params.sourceKind ??
    (provenance === 'firsthand' ? 'participant' : 'gossip');
  const retention = params.retention ?? (provenance === 'rumor' ? 'ephemeral' : 'durable');
  const createdDay = Math.max(1, Math.floor(params.createdDay));
  const learnedDay = Math.max(createdDay, Math.floor(params.learnedDay ?? createdDay));
  const createdMinute = clampMinuteOfDay(params.createdMinute);
  const learnedMinute = clampMinuteOfDay(params.learnedMinute ?? createdMinute);
  const hopCount = provenance === 'firsthand' ? 0 : Math.max(1, Math.min(MAX_GOSSIP_HOPS, Math.floor(params.hopCount ?? 1)));
  const confidence =
    provenance === 'firsthand'
      ? 100
      : Math.max(GOSSIP_MIN_CONFIDENCE, Math.min(95, Math.round(params.confidence ?? 75)));
  const distorted = provenance === 'firsthand' ? false : Boolean(params.distorted);
  const distortionFlavor: NpcMemoryDistortionFlavor =
    distorted && params.distortionFlavor ? params.distortionFlavor : 'none';
  const expiresDay =
    retention === 'permanent'
      ? undefined
      : Math.max(learnedDay, Math.floor(params.expiresDay ?? getDefaultExpiryDay(retention, learnedDay)!));

  const subjectResidents = Array.from(
    new Set(
      (params.subjectResidents ?? []).filter((r) =>
        (RESIDENT_ORDER as readonly string[]).includes(r),
      ),
    ),
  );

  const detail = resolveDetailWithZone(params.detail);

  return {
    id: params.id,
    eventId: params.eventId ?? params.id,
    tag: params.tag,
    category: params.category,
    subjectPlayer: Boolean(params.subjectPlayer),
    subjectResidents,
    provenance,
    sourceKind,
    ...(params.originResidentId ? { originResidentId: params.originResidentId } : {}),
    ...(params.fromResidentId ? { fromResidentId: params.fromResidentId } : {}),
    hopCount,
    confidence,
    distorted,
    distortionFlavor,
    createdDay,
    createdMinute,
    learnedDay,
    learnedMinute,
    ...(expiresDay !== undefined ? { expiresDay } : {}),
    importance: Math.max(1, Math.min(5, Math.round(params.importance ?? 3))),
    retention,
    valence: params.valence ?? 'neutral',
    emotionalWeight: Math.max(0, Math.min(100, Math.round(params.emotionalWeight ?? 55))),
    mentionedToPlayer: Boolean(params.mentionedToPlayer),
    sharedCount: Math.max(0, Math.floor(params.sharedCount ?? 0)),
    ...(detail ? { detail } : {}),
  };
}

export function createInitialNpcMemories(
  reconciled: boolean,
  day = 1,
  minuteOfDay = DEFAULT_START_MINUTE,
): Record<ResidentId, NpcMemoryEntry[]> {
  const out = createEmptyNpcMemories();
  const hasClara = Boolean(RESIDENTS.clara);
  const hasArthur = Boolean(RESIDENTS.arthur);

  if (!reconciled) {
    if (hasClara) {
      out.clara.push(
        createNpcMemoryEntry({
          id: 'lore_gazebo_rift',
          eventId: 'lore_gazebo_rift',
          tag: 'gazebo_rift',
          category: 'town_lore',
          subjectPlayer: false,
          subjectResidents: ['arthur', 'clara'],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: day,
          createdMinute: minuteOfDay,
          importance: 4,
          retention: 'permanent',
          valence: 'tense',
          emotionalWeight: 72,
          detail: { placeName: 'Old Bell Gazebo' },
        }),
      );
    }
    if (hasArthur) {
      out.arthur.push(
        createNpcMemoryEntry({
          id: 'lore_gazebo_rift',
          eventId: 'lore_gazebo_rift',
          tag: 'gazebo_rift',
          category: 'town_lore',
          subjectPlayer: false,
          subjectResidents: ['arthur', 'clara'],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: day,
          createdMinute: minuteOfDay,
          importance: 4,
          retention: 'permanent',
          valence: 'tense',
          emotionalWeight: 72,
          detail: { placeName: 'Old Bell Gazebo' },
        }),
      );
    }
  } else {
    const actors: ResidentId[] = ['clara', 'arthur'];
    for (const actor of actors) {
      if (!RESIDENTS[actor]) continue;
      out[actor].push(
        createNpcMemoryEntry({
          id: 'ev_clara_arthur_reconciled',
          eventId: 'ev_clara_arthur_reconciled',
          tag: 'clara_arthur_reconciled',
          category: 'town_lore',
          subjectPlayer: true,
          subjectResidents: ['arthur', 'clara'],
          provenance: 'firsthand',
          sourceKind: 'participant',
          createdDay: day,
          createdMinute: minuteOfDay,
          importance: 5,
          retention: 'permanent',
          valence: 'warm',
          emotionalWeight: 90,
          detail: { placeName: 'Old Bell Gazebo' },
        }),
      );
    }
  }

  return out;
}

/**
 * S1 (memory→behavior bridge): compute a resident's place-affinity bias toward
 * a candidate zone, derived from their OWN memories of that zone.
 *
 * Each non-expired memory tagged with `detail.placeZoneId === targetZoneId`
 * contributes `valenceSign × (emotionalWeight/100) × recency × (importance/5)`.
 * Warm memories attract; tense memories repel. Sum clamped to [-0.30, +0.30]
 * (±30% multiplicative bias cap).
 *
 * Reads ONLY `world.npcMemories[residentId]` (omniscience-safe). O(14) per call.
 * Called from `selectActivityForResident` at re-selection (every 26-90 min),
 * not per tick — zero-GC steady state preserved.
 */
export function computePlaceAffinityBias(
  memories: readonly NpcMemoryEntry[],
  targetZoneId: string,
  currentDay: number,
): number {
  let bias = 0;
  for (let i = 0; i < memories.length; i++) {
    const m = memories[i];
    if (m.detail?.placeZoneId !== targetZoneId) continue;
    if (isMemoryExpired(m, currentDay)) continue;
    const valenceSign = m.valence === 'warm' ? 1 : m.valence === 'tense' ? -1 : 0;
    if (valenceSign === 0) continue;
    const recency = Math.max(0, 1 - (currentDay - m.learnedDay) / 14);
    if (recency <= 0) continue;
    bias += valenceSign * (m.emotionalWeight / 100) * recency * (m.importance / 5);
  }
  return Math.max(-0.3, Math.min(0.3, bias));
}

export function computeRetentionScore(entry: NpcMemoryEntry, currentDay: number): number {
  const rank = getProvenanceRank(entry.provenance);
  const provBonus = rank === 3 ? 2.5 : rank === 2 ? 1.0 : 0;
  const unmentionedBonus = entry.mentionedToPlayer ? 0 : 1.25;
  const agePenalty = Math.max(0, currentDay - entry.learnedDay) * 0.45;
  return (
    entry.importance * 3.0 +
    provBonus +
    entry.emotionalWeight / 40 +
    unmentionedBonus -
    agePenalty
  );
}

export function isMemoryExpired(entry: NpcMemoryEntry, currentDay: number): boolean {
  return (
    entry.retention !== 'permanent' &&
    entry.expiresDay !== undefined &&
    currentDay > entry.expiresDay
  );
}

export function enforceResidentMemoryCapInPlace(
  list: NpcMemoryEntry[],
  currentDay: number,
  biographies?: Partial<Record<ResidentId, ResidentBiography>>,
  residentId?: ResidentId,
): void {
  // Remove expired entries first — folding each expired row's durable facts
  // before removal (Stage 2 / WS5: same discipline as the day-advance prune).
  for (let i = list.length - 1; i >= 0; i--) {
    if (isMemoryExpired(list[i], currentDay)) {
      if (biographies && residentId) {
        const bio = biographies[residentId] ?? {
          firstMetDay: null,
          notableTags: [],
          lastNotableDay: null,
          backfilled: false,
        };
        foldNpcMemoryIntoBiography(bio, list[i]);
        biographies[residentId] = bio;
      }
      list.splice(i, 1);
    }
  }

  while (list.length > MAX_NPC_MEMORIES_PER_RESIDENT) {
    let permanentCount = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].retention === 'permanent') permanentCount++;
    }

    let evictIdx = -1;
    let lowestScore = Infinity;

    // Prefer evicting non-permanent memories while permanent memories fit within quota
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.retention === 'permanent') continue;
      const s = computeRetentionScore(m, currentDay);
      if (s < lowestScore) {
        lowestScore = s;
        evictIdx = i;
      }
    }

    // If permanent memories exceed MAX_PERMANENT_MEMORIES_PER_RESIDENT or no non-permanent exist
    if (evictIdx === -1 || permanentCount > MAX_PERMANENT_MEMORIES_PER_RESIDENT) {
      if (permanentCount > MAX_PERMANENT_MEMORIES_PER_RESIDENT || evictIdx === -1) {
        let permIdx = -1;
        let lowestPerm = Infinity;
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m.retention !== 'permanent') continue;
          const pScore = m.importance * 100 + m.createdDay;
          if (pScore < lowestPerm) {
            lowestPerm = pScore;
            permIdx = i;
          }
        }
        if (evictIdx === -1 || permanentCount > MAX_PERMANENT_MEMORIES_PER_RESIDENT) {
          if (permIdx !== -1) evictIdx = permIdx;
        }
      }
    }

    if (evictIdx === -1) break;
    // Stage 2 / WS5: fold the cap-evicted row's durable facts before removal.
    if (biographies && residentId) {
      const bio = biographies[residentId] ?? {
        firstMetDay: null,
        notableTags: [],
        lastNotableDay: null,
        backfilled: false,
      };
      foldNpcMemoryIntoBiography(bio, list[evictIdx]);
      biographies[residentId] = bio;
    }
    list.splice(evictIdx, 1);
  }
}

/**
 * Records one NPC memory row (dedupe/upgrade/cap semantics above). Fold-parity
 * contract (Living Depth WP-epsilon): ANY path that can evict — new entry,
 * provenance upgrade, or intra-day cap pressure — must pass `biographies` (and
 * the resident) so evicted facts fold instead of vanishing. Honored by: the
 * encounter participant/witness writers and the gossip transfer (simulation
 * layer, in-place), the pursuit stage-turn seam, the festival attendance seam,
 * and the day-advance prune. KNOWN REMAINING GAP (bounded, low-frequency):
 * the pure action/activity reducers (dialogue choices, gifts, milestones,
 * community/fishing/gardens/mail/photography writers) do not pass biographies
 * — a row they evict intra-day skips its fold until the next day seam's
 * prune, which cannot see already-removed rows. Closing that gap requires a
 * clone-and-spread change across ~19 reducer sites; deferred with the Living
 * Depth campaign's follow-up notes.
 */
export function recordNpcMemoryInPlace(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
  residentId: ResidentId,
  incomingRaw: NpcMemoryEntry,
  currentDay: number,
  biographies?: Partial<Record<ResidentId, ResidentBiography>>,
): NpcMemoryEntry {
  const list = npcMemories[residentId] ?? (npcMemories[residentId] = []);
  const incoming = cloneNpcMemoryEntry(incomingRaw);

  const existingIdx = list.findIndex(
    (m) => m.eventId === incoming.eventId || m.id === incoming.id,
  );

  if (existingIdx === -1) {
    list.unshift(incoming);
    enforceResidentMemoryCapInPlace(list, currentDay, biographies, residentId);
    return incoming;
  }

  const existing = list[existingIdx];
  const existingRank = getProvenanceRank(existing.provenance);
  const incomingRank = getProvenanceRank(incoming.provenance);

  // Never downgrade higher provenance (e.g. firsthand cannot be overwritten by gossip rumor)
  if (incomingRank < existingRank) {
    return existing;
  }

  // Upgrade non-firsthand -> firsthand upon direct experience/witnessing
  if (incomingRank > existingRank && incoming.provenance === 'firsthand') {
    const upgraded: NpcMemoryEntry = {
      ...incoming,
      retention:
        existing.retention === 'permanent' || incoming.retention === 'permanent'
          ? 'permanent'
          : incoming.retention === 'durable' || existing.retention === 'durable'
          ? 'durable'
          : 'ephemeral',
      importance: Math.max(existing.importance, incoming.importance),
      emotionalWeight: Math.max(existing.emotionalWeight, incoming.emotionalWeight),
      sharedCount: existing.sharedCount,
      mentionedToPlayer:
        existing.distorted || existing.provenance === 'rumor'
          ? false
          : existing.mentionedToPlayer,
    };
    if (upgraded.retention === 'permanent') {
      delete upgraded.expiresDay;
    }
    list[existingIdx] = upgraded;
    // Living Depth WP-epsilon (fold parity): the upgrade path can evict just
    // like the new-entry path, so it folds with the same discipline — the
    // caller's biographies ride along when provided.
    enforceResidentMemoryCapInPlace(list, currentDay, biographies, residentId);
    return upgraded;
  }

  // Same provenance rank
  if (existing.provenance === 'firsthand') {
    const clearerVisual =
      Boolean(existing.detail?.acousticOnly) && !incoming.detail?.acousticOnly;
    const merged: NpcMemoryEntry = {
      ...existing,
      learnedDay: Math.max(existing.learnedDay, incoming.learnedDay),
      learnedMinute: incoming.learnedMinute,
      ...(incoming.expiresDay !== undefined && existing.retention !== 'permanent'
        ? { expiresDay: Math.max(existing.expiresDay ?? 0, incoming.expiresDay) }
        : {}),
      importance: Math.max(existing.importance, incoming.importance),
      emotionalWeight: Math.max(existing.emotionalWeight, incoming.emotionalWeight),
      ...(clearerVisual
        ? {
            sourceKind: incoming.sourceKind,
            detail: incoming.detail ? { ...incoming.detail } : undefined,
            mentionedToPlayer: false,
          }
        : {}),
    };
    list[existingIdx] = merged;
    return merged;
  }

  // Secondhand/rumor corroboration (including rumor upgraded to secondhand by distinct neighbor)
  if (
    incoming.fromResidentId &&
    incoming.fromResidentId !== existing.fromResidentId
  ) {
    const bestBaseConf = Math.max(existing.confidence, incoming.confidence);
    const boostedConfidence = Math.min(
      MAX_SECONDHAND_CONFIDENCE,
      bestBaseConf + CORROBORATION_CONFIDENCE_BONUS,
    );
    const bestHop = Math.min(existing.hopCount, incoming.hopCount);
    const clearedUncertain =
      existing.distortionFlavor === 'uncertain' && boostedConfidence >= 70;
    const nextDistorted = clearedUncertain
      ? false
      : incomingRank > existingRank
      ? incoming.distorted
      : existing.distorted;
    const nextFlavor = clearedUncertain
      ? 'none'
      : incomingRank > existingRank
      ? incoming.distortionFlavor
      : existing.distortionFlavor;
    const corroborated: NpcMemoryEntry = {
      ...existing,
      confidence: boostedConfidence,
      hopCount: bestHop,
      fromResidentId:
        incomingRank > existingRank ? incoming.fromResidentId : existing.fromResidentId,
      provenance:
        bestHop <= 1 && !nextDistorted
          ? 'secondhand'
          : incomingRank > existingRank
          ? incoming.provenance
          : existing.provenance,
      distorted: nextDistorted,
      distortionFlavor: nextFlavor,
      retention:
        existing.retention === 'durable' || incoming.retention === 'durable'
          ? 'durable'
          : existing.retention,
      learnedDay: Math.max(existing.learnedDay, incoming.learnedDay),
      learnedMinute: incoming.learnedMinute,
      ...(existing.retention !== 'permanent'
        ? {
            expiresDay: Math.max(
              existing.expiresDay ?? 0,
              getDefaultExpiryDay(
                existing.retention === 'durable' || incoming.retention === 'durable'
                  ? 'durable'
                  : existing.retention,
                incoming.learnedDay,
              ) ?? 0,
            ),
          }
        : {}),
    };
    list[existingIdx] = corroborated;
    return corroborated;
  }

  return existing;
}

// ---------------------------------------------------------------------------
// Stage 2 / WS4.5 — Lever 1: npcMemories compact save-path serialization.
//
// The canonical in-memory shape (26-field NpcMemoryEntry rows) is untouched —
// ALL gameplay semantics read and write the canonical shape. The COMPACT form
// exists only on the save wire: serializeWorldState encodes after the sanitize
// pass, and sanitizeNpcMemories decodes array-form payloads back to canonical
// before validation (single choke point — an export artifact of a mixed era
// decodes through the same path). The codec is a deterministic inverse:
// encode is a pure function of canonical state, so serialize→load→serialize
// round trips stay byte-stable.
//
// Wire format: mixed tuples [string, string, string, numbers…]. Short enum
// coding + field-name elimination (~530 B/row canonical → ~250 B/row compact
// at cap — the real yield is measured at the size gate, never assumed).
// The canonical sanitizer re-validates every decoded value, so a corrupt
// tuple can never fabricate invalid state.
// ---------------------------------------------------------------------------

const NPC_MEMORY_CATEGORIES = ['event', 'interaction', 'friction', 'social_impression', 'town_lore'] as const;
const NPC_MEMORY_PROVENANCES = ['firsthand', 'secondhand', 'rumor'] as const;
const NPC_MEMORY_SOURCE_KINDS = ['participant', 'witness', 'player_told', 'gossip'] as const;
const NPC_MEMORY_RETENTIONS = ['permanent', 'durable', 'ephemeral'] as const;
const NPC_MEMORY_VALENCES = ['warm', 'neutral', 'tense'] as const;
const NPC_MEMORY_DISTORTIONS = ['none', 'uncertain', 'exaggerated', 'softened', 'misattributed_motive'] as const;

type NpcMemoryWireRow = [
  string, // id
  string, // eventId (equals id when absent in canonical — eventId is required)
  string, // tag
  number, // category
  number, // flags: bit0 subjectPlayer, bit1 distorted
  number[], // subjectResidents (RESIDENT_ORDER indices)
  number, // provenance
  number, // sourceKind
  number, // originResidentId (-1 absent)
  number, // fromResidentId (-1 absent)
  number, // hopCount
  number, // confidence
  number, // distortionFlavor
  number, // createdDay
  number, // createdMinute
  number, // learnedDay
  number, // learnedMinute
  number, // expiresDay (-1 absent)
  number, // importance
  number, // retention
  number, // valence
  number, // emotionalWeight
  number, // mentionedToPlayer (0/1)
  number, // sharedCount
  NpcMemoryDetail | null // detail (null absent)
];

function residentToIndex(id: ResidentId): number {
  const i = RESIDENT_ORDER.indexOf(id);
  return i === -1 ? -1 : i;
}

function indexToResident(i: number): ResidentId | null {
  return i >= 0 && i < RESIDENT_ORDER.length ? RESIDENT_ORDER[i] : null;
}

export function encodeNpcMemoryRowCompact(m: NpcMemoryEntry): NpcMemoryWireRow {
  const flags = (m.subjectPlayer ? 1 : 0) | (m.distorted ? 2 : 0);
  return [
    m.id,
    m.eventId,
    m.tag,
    NPC_MEMORY_CATEGORIES.indexOf(m.category),
    flags,
    m.subjectResidents.map(residentToIndex).filter((i) => i >= 0),
    NPC_MEMORY_PROVENANCES.indexOf(m.provenance),
    NPC_MEMORY_SOURCE_KINDS.indexOf(m.sourceKind),
    m.originResidentId ? residentToIndex(m.originResidentId) : -1,
    m.fromResidentId ? residentToIndex(m.fromResidentId) : -1,
    m.hopCount,
    m.confidence,
    NPC_MEMORY_DISTORTIONS.indexOf(m.distortionFlavor),
    m.createdDay,
    m.createdMinute,
    m.learnedDay,
    m.learnedMinute,
    m.expiresDay === undefined ? -1 : m.expiresDay,
    m.importance,
    NPC_MEMORY_RETENTIONS.indexOf(m.retention),
    NPC_MEMORY_VALENCES.indexOf(m.valence),
    m.emotionalWeight,
    m.mentionedToPlayer ? 1 : 0,
    m.sharedCount,
    m.detail ? { ...m.detail } : null,
  ];
}

export function decodeNpcMemoryRowCompact(w: unknown): NpcMemoryEntry | null {
  if (!Array.isArray(w) || w.length !== 25) return null;
  const [id, eventId, tag, category, flags, subjectResidents, provenance, sourceKind,
    originIdx, fromIdx, hopCount, confidence, distortion, createdDay, createdMinute,
    learnedDay, learnedMinute, expiresDay, importance, retention, valence,
    emotionalWeight, mentioned, sharedCount, detail] = w as NpcMemoryWireRow;
  if (typeof id !== 'string' || typeof eventId !== 'string' || typeof tag !== 'string') return null;
  const originResidentId = indexToResident(originIdx);
  const fromResidentId = indexToResident(fromIdx);
  const decodedDetail = detail && typeof detail === 'object' ? { ...detail } : undefined;
  const entry: NpcMemoryEntry = {
    id,
    eventId,
    tag,
    category: NPC_MEMORY_CATEGORIES[category] ?? 'event',
    subjectPlayer: (flags & 1) === 1,
    subjectResidents: Array.isArray(subjectResidents)
      ? subjectResidents.map(indexToResident).filter((r): r is ResidentId => r !== null)
      : [],
    provenance: NPC_MEMORY_PROVENANCES[provenance] ?? 'secondhand',
    sourceKind: NPC_MEMORY_SOURCE_KINDS[sourceKind] ?? 'gossip',
    ...(originResidentId ? { originResidentId } : {}),
    ...(fromResidentId ? { fromResidentId } : {}),
    hopCount: typeof hopCount === 'number' && Number.isFinite(hopCount) ? hopCount : 1,
    confidence: typeof confidence === 'number' && Number.isFinite(confidence) ? confidence : 75,
    distorted: (flags & 2) === 2,
    distortionFlavor: NPC_MEMORY_DISTORTIONS[distortion] ?? 'none',
    createdDay: typeof createdDay === 'number' && Number.isFinite(createdDay) ? createdDay : 1,
    createdMinute: typeof createdMinute === 'number' && Number.isFinite(createdMinute) ? createdMinute : 480,
    learnedDay: typeof learnedDay === 'number' && Number.isFinite(learnedDay) ? learnedDay : createdDay ?? 1,
    learnedMinute: typeof learnedMinute === 'number' && Number.isFinite(learnedMinute) ? learnedMinute : createdMinute ?? 480,
    ...(expiresDay !== -1 && typeof expiresDay === 'number' && Number.isFinite(expiresDay) ? { expiresDay } : {}),
    importance: typeof importance === 'number' && Number.isFinite(importance) ? importance : 3,
    retention: NPC_MEMORY_RETENTIONS[retention] ?? 'durable',
    valence: NPC_MEMORY_VALENCES[valence] ?? 'neutral',
    emotionalWeight: typeof emotionalWeight === 'number' && Number.isFinite(emotionalWeight) ? emotionalWeight : 55,
    mentionedToPlayer: mentioned === 1,
    sharedCount: typeof sharedCount === 'number' && Number.isFinite(sharedCount) ? sharedCount : 0,
    ...(decodedDetail && Object.keys(decodedDetail).length > 0 ? { detail: decodedDetail } : {}),
  };
  return entry;
}

/** Compact wire form: one row-array per RESIDENT_ORDER resident (outer order fixed). */
export type NpcMemoriesCompactWire = Array<Array<NpcMemoryWireRow>>;

export function encodeNpcMemoriesCompact(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
): NpcMemoriesCompactWire {
  return RESIDENT_ORDER.map((id) => (npcMemories[id] ?? []).map(encodeNpcMemoryRowCompact));
}

/** Array-form payloads decode to the canonical record; malformed rows return null. */
export function decodeNpcMemoriesCompact(
  wire: unknown,
): Record<ResidentId, NpcMemoryEntry[]> | null {
  if (!Array.isArray(wire) || wire.length !== RESIDENT_ORDER.length) return null;
  const out = createEmptyNpcMemories();
  for (let i = 0; i < RESIDENT_ORDER.length; i++) {
    const list = wire[i];
    if (!Array.isArray(list)) return null;
    for (const w of list) {
      const entry = decodeNpcMemoryRowCompact(w);
      if (entry) out[RESIDENT_ORDER[i]].push(entry);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Stage 2 / WS5 — NPC biography folds (RNG-free, deterministic, additive).
// ---------------------------------------------------------------------------

/**
 * Canonicalize one memory tag for biography storage: non-empty trimmed string,
 * ≤ 48 chars, no control characters. Returns null for malformed values
 * (dropped + warned by the sanitizer; fold sites simply skip).
 */
export function canonicalizeBiographyTag(tag: string): string | null {
  if (typeof tag !== 'string') return null;
  const trimmed = tag.trim();
  if (trimmed.length === 0 || trimmed.length > 48) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  // Stage 4 WP-A (review finding 4, A4c): the machine-shaped pursuit echo
  // gate key (`pursuit_<resident>_stage_<n>`) is NOT biography vocabulary —
  // folded verbatim it would render as garbled machine text beside the new
  // People-card pursuit line. Excluded from BOTH fold paths this helper
  // serves (orderBatchTags + foldNpcMemoryIntoBiography); the load-side
  // sanitizer (migrations.ts sanitizeBiographyTag) carries the mirrored
  // exclusion so hand-authored payloads cannot reintroduce it.
  if (trimmed.startsWith('pursuit_')) return null;
  return trimmed;
}

/**
 * Batch tag ordering (Deliverable 02 §6): frequency desc → first-seen asc →
 * tag asc, computed within THIS fold batch; merged into the existing list
 * keep-first so re-folding the same rows never reshuffles existing tags
 * (golden re-fold stability). Truncated to BIOGRAPHY_TAG_CAP (6).
 */
export const BIOGRAPHY_TAG_CAP = 6;
const BIOGRAPHY_IMPORTANCE_FLOOR = 2;

function orderBatchTags(entries: NpcMemoryEntry[]): string[] {
  const seen = new Map<string, { count: number; firstSeen: number }>();
  let seq = 0;
  for (const m of entries) {
    const tag = canonicalizeBiographyTag(m.tag);
    if (!tag) continue;
    const existing = seen.get(tag);
    if (existing) {
      existing.count += 1;
    } else {
      seen.set(tag, { count: 1, firstSeen: seq });
    }
    seq += 1;
  }
  return [...seen.entries()]
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count; // frequency desc
      if (a[1].firstSeen !== b[1].firstSeen) return a[1].firstSeen - b[1].firstSeen; // first-seen asc
      return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; // tag asc
    })
    .map(([tag]) => tag);
}

/**
 * Fold one memory row into a biography (mutates the biography in place —
 * callers own cloning). Additive and idempotent: existing tags keep their
 * order, new tags append per the batch rule, firstMetDay takes the minimum,
 * lastNotableDay takes the maximum.
 */
export function foldNpcMemoryIntoBiography(bio: ResidentBiography, entry: NpcMemoryEntry): void {
  if (entry.importance < BIOGRAPHY_IMPORTANCE_FLOOR) return;
  const tag = canonicalizeBiographyTag(entry.tag);
  if (tag && !bio.notableTags.includes(tag) && bio.notableTags.length < BIOGRAPHY_TAG_CAP) {
    bio.notableTags.push(tag);
  }
  if (bio.firstMetDay === null || entry.createdDay < bio.firstMetDay) {
    bio.firstMetDay = entry.createdDay;
  }
  if (bio.lastNotableDay === null || entry.createdDay > bio.lastNotableDay) {
    bio.lastNotableDay = entry.createdDay;
  }
}

/**
 * Reconcile re-fold: additively fold all SURVIVING durable/permanent rows
 * (importance ≥ 2) into the biographies record. Idempotent — re-folding the
 * same survivors adds nothing (golden re-fold stability). Called at the
 * day-advance seam (after the prune folds evicted rows) and after sanitize.
 */
export function foldNpcMemoriesIntoBiographies(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
  biographies: Partial<Record<ResidentId, ResidentBiography>>,
): void {
  for (const id of RESIDENT_ORDER) {
    const list = npcMemories[id];
    if (!list || list.length === 0) continue;
    const survivors = list.filter(
      (m) => m.importance >= BIOGRAPHY_IMPORTANCE_FLOOR && (m.retention === 'permanent' || m.retention === 'durable'),
    );
    if (survivors.length === 0) continue;
    const bio = biographies[id] ?? {
      firstMetDay: null,
      notableTags: [],
      lastNotableDay: null,
      backfilled: false,
    };
    // Re-order tags by the batch rule over survivors, then merge keep-first.
    const ordered = orderBatchTags(survivors);
    for (const tag of ordered) {
      if (!bio.notableTags.includes(tag) && bio.notableTags.length < BIOGRAPHY_TAG_CAP) {
        bio.notableTags.push(tag);
      }
    }
    for (const m of survivors) {
      if (bio.firstMetDay === null || m.createdDay < bio.firstMetDay) {
        bio.firstMetDay = m.createdDay;
      }
      if (bio.lastNotableDay === null || m.createdDay > bio.lastNotableDay) {
        bio.lastNotableDay = m.createdDay;
      }
    }
    biographies[id] = bio;
  }
}

/**
 * Stage 2 / WS5: reconcile the biographies record against the CURRENT
 * in-memory memory buffers (additive re-fold of survivors). Exported for the
 * simulation day paths so every writer of npcMemories converges on the same
 * biography view — the sanitize path (load) runs the identical fold, keeping
 * sim states and their save/load round trips byte-identical.
 */
export function reconcileNpcBiographiesInPlace(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
  biographies: Partial<Record<ResidentId, ResidentBiography>>,
): void {
  foldNpcMemoriesIntoBiographies(npcMemories, biographies);
}

export function pruneExpiredNpcMemoriesInPlace(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
  currentDay: number,
  biographies?: Partial<Record<ResidentId, ResidentBiography>>,
): void {
  for (const id of RESIDENT_ORDER) {
    const list = npcMemories[id];
    if (!list) continue;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (isMemoryExpired(m, currentDay)) {
        // Stage 2 / WS5: fold the row's durable facts BEFORE it leaves the
        // buffer — biography history survives short-lived memory expiry.
        if (biographies) {
          const bio = biographies[id] ?? {
            firstMetDay: null,
            notableTags: [],
            lastNotableDay: null,
            backfilled: false,
          };
          foldNpcMemoryIntoBiography(bio, m);
          biographies[id] = bio;
        }
        list.splice(i, 1);
        continue;
      }
      // D3 (emotional decay): a non-permanent memory's emotional pull gently
      // fades after a 3-day grace window, lowering its retention score so
      // fresher memories win eviction without the fact being forgotten.
      // Permanent memories are exempt (their salience is narrative-anchored).
      if (m.retention !== 'permanent') {
        const ageDays = Math.max(0, currentDay - m.learnedDay);
        const decay = Math.max(0, ageDays - 3) * 1.5;
        const nextWeight = Math.max(15, Math.round(m.emotionalWeight - decay));
        if (nextWeight !== m.emotionalWeight) {
          list[i] = { ...m, emotionalWeight: nextWeight };
        }
      }
    }
  }
}

export function markNpcMemoriesMentionedInPlace(
  npcMemories: Record<ResidentId, NpcMemoryEntry[]>,
  residentId: ResidentId,
  matcher: { eventIds?: readonly string[]; tags?: readonly string[] },
): void {
  const list = npcMemories[residentId];
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (
      (matcher.eventIds && matcher.eventIds.includes(m.eventId)) ||
      (matcher.tags && (matcher.tags.includes(m.tag) || matcher.tags.includes(m.id)))
    ) {
      if (!m.mentionedToPlayer) {
        list[i] = { ...m, mentionedToPlayer: true };
      }
    }
  }
}

export function isResidentShelteredForEvent(
  world: Pick<WorldState, 'weather' | 'npcRuntime'>,
  residentId: ResidentId,
): boolean {
  if (world.weather !== 'light_rain') return false;
  const rt = world.npcRuntime?.[residentId];
  if (!rt) return false;
  const extra = RESIDENT_EXTRA_ACTIVITIES[residentId];
  if (extra?.some((a) => a.id === rt.currentActivityId && Boolean(a.sheltered))) {
    return true;
  }
  const def = RESIDENTS[residentId];
  if (def.traits.rainBehavior === 'shelter_home') {
    if (
      rt.currentActivityId.includes('rain') ||
      rt.currentPlaceName.includes('Porch') ||
      rt.currentPlaceName.includes('Woodshop') ||
      rt.currentPlaceName.includes('Book Nook') ||
      rt.currentPlaceName.includes('Cottage')
    ) {
      return true;
    }
  }
  return false;
}

export function collectWitnessesForPosition(
  world: Pick<WorldState, 'weather' | 'npcRuntime'>,
  pos: Vec2,
  radius: number,
  options: {
    excludeIds?: readonly ResidentId[];
    allowSheltered?: boolean;
  } = {},
): ResidentId[] {
  const excluded = new Set(options.excludeIds ?? []);
  const allowSheltered = Boolean(options.allowSheltered);
  const witnesses: ResidentId[] = [];

  for (const id of RESIDENT_ORDER) {
    if (excluded.has(id)) continue;
    const rt = world.npcRuntime?.[id];
    if (!rt) continue;
    if (!allowSheltered && isResidentShelteredForEvent(world, id)) continue;
    if (distance2D(rt.position, pos) <= radius) {
      witnesses.push(id);
    }
  }

  return witnesses;
}

function canShareMemoryWith(
  speakerId: ResidentId,
  listenerId: ResidentId,
  rel: NpcNpcRelation,
  entry: NpcMemoryEntry,
  listenerList: readonly NpcMemoryEntry[],
): boolean {
  const maxHops =
    entry.category === 'friction' ? MAX_FRICTION_GOSSIP_HOPS : MAX_GOSSIP_HOPS;
  if (entry.hopCount >= maxHops) return false;
  if (entry.sharedCount >= MAX_SHARES_PER_ENTRY) return false;

  // Relationship & sensitivity gate
  if (shouldSuppressNpcSocial(rel)) return false;
  if (rel.affinity < GOSSIP_MIN_AFFINITY || rel.tension >= GOSSIP_MAX_TENSION) {
    return false;
  }

  if (entry.category === 'friction' || entry.category === 'social_impression') {
    const highTrust =
      rel.affinity >= GOSSIP_SENSITIVE_MIN_AFFINITY &&
      rel.tension < GOSSIP_SENSITIVE_MAX_TENSION;
    const mildCuriousPublic =
      entry.category === 'social_impression' &&
      entry.valence !== 'tense' &&
      RESIDENTS[speakerId].traits.curiosity >= 0.72;
    if (!highTrust && !mildCuriousPublic) {
      return false;
    }
  }

  // Never gossip awkwardly to a resident about their own tense friction/mistake
  if (
    (entry.category === 'friction' || entry.valence === 'tense') &&
    entry.subjectResidents.includes(listenerId)
  ) {
    return false;
  }

  // Never echo a memory right back to its immediate sender or origin if listener already holds equal/better
  if (entry.fromResidentId === listenerId || entry.originResidentId === listenerId) {
    return false;
  }

  const existing = listenerList.find(
    (m) => m.eventId === entry.eventId || m.id === entry.id,
  );
  if (existing) {
    if (existing.provenance === 'firsthand') return false;
    // Allow corroboration only if existing was heard from a different neighbor
    if (existing.fromResidentId === speakerId) return false;
    if (existing.confidence >= MAX_SECONDHAND_CONFIDENCE) return false;
  }

  return true;
}

function scoreGossipCandidate(
  speakerId: ResidentId,
  entry: NpcMemoryEntry,
  currentDay: number,
  alreadyKnownForCorroboration: boolean,
): number {
  const traits = RESIDENTS[speakerId].traits;
  const age = Math.max(0, currentDay - entry.createdDay);
  const novelty = entry.sharedCount === 0 ? 4.5 : 0;
  const recency = age <= 1 ? 3.5 : age <= 3 ? 2.0 : 0;
  const provenanceBonus = entry.provenance === 'firsthand' ? 2.2 : 0.4;
  const curiosityBonus = traits.curiosity >= 0.7 && entry.subjectPlayer ? 1.6 : 0;
  const gentleBonus =
    traits.temperament === 'gentle' && entry.valence === 'warm' ? 1.2 : 0;
  const lorePenalty = entry.category === 'town_lore' ? -4.0 : 0;
  const corroborationPenalty = alreadyKnownForCorroboration ? -2.0 : 0;

  return (
    novelty +
    recency +
    provenanceBonus +
    curiosityBonus +
    gentleBonus +
    entry.importance * 1.4 +
    entry.emotionalWeight / 45 +
    lorePenalty +
    corroborationPenalty -
    age * 0.4
  );
}

function chooseDistortion(
  world: Pick<WorldState, 'simSeed' | 'day'>,
  encounterId: string,
  speakerId: ResidentId,
  rel: NpcNpcRelation,
  sourceMem: NpcMemoryEntry,
): { distorted: boolean; flavor: NpcMemoryDistortionFlavor } {
  // Canonical town lore and permanent milestones keep factual distortion off (only minor uncertainty allowed at hop >= 2)
  const speaker = RESIDENTS[speakerId];
  const nextHop = sourceMem.hopCount + 1;

  if (sourceMem.category === 'town_lore' || sourceMem.retention === 'permanent') {
    if (nextHop >= 2) {
      const r = mulberry32(
        hashSeed(world.simSeed, world.day, encounterId, sourceMem.eventId, 'lore_distort'),
      )();
      if (r < 0.28) return { distorted: true, flavor: 'uncertain' };
    }
    return { distorted: false, flavor: 'none' };
  }

  const rng = mulberry32(
    hashSeed(world.simSeed, world.day, encounterId, speakerId, sourceMem.eventId, 'distort'),
  );
  const roll = rng();

  const curiosityBoost = speaker.traits.curiosity >= 0.72 ? 0.16 : 0;
  const distancePenalty = rel.affinity < 35 || rel.tension >= 15 ? 0.14 : 0;
  const hopBoost = nextHop >= 2 ? 0.28 : 0;
  const distortChance = Math.min(0.68, 0.10 + hopBoost + curiosityBoost + distancePenalty);

  if (roll >= distortChance) {
    return { distorted: false, flavor: 'none' };
  }

  const styleRoll = rng();
  if (
    sourceMem.valence === 'tense' &&
    (rel.tension >= 15 || rel.affinity < 35) &&
    styleRoll < 0.25
  ) {
    return { distorted: true, flavor: 'misattributed_motive' };
  }
  if (sourceMem.valence === 'tense' && speaker.traits.temperament === 'gentle') {
    return { distorted: true, flavor: 'softened' };
  }
  if (
    sourceMem.valence === 'warm' &&
    (speaker.traits.temperament === 'spirited' || speaker.traits.curiosity >= 0.75)
  ) {
    return { distorted: true, flavor: 'exaggerated' };
  }
  return { distorted: true, flavor: 'uncertain' };
}

export interface GossipTransferOutcome {
  speakerId: ResidentId;
  listenerId: ResidentId;
  eventId: string;
  provenance: NpcMemoryProvenance;
  distortionFlavor: NpcMemoryDistortionFlavor;
}

/**
 * Controlled, deterministic NPC-to-NPC gossip transfer invoked ONLY when an
 * ActiveSocialEncounter forms (or directly in unit tests). Zero per-frame scans.
 */
export function propagateEncounterGossipInPlace(
  world: WorldState,
  participants: readonly ResidentId[],
  encounterId: string,
): GossipTransferOutcome | null {
  if (!world.npcMemories) return null;
  if (participants.length < 2) return null;

  const npcMemories = world.npcMemories;

  // Enumerate all directed speaker -> listener pairs inside this encounter in deterministic order
  const candidatePairs: Array<{ speakerId: ResidentId; listenerId: ResidentId }> = [];
  for (let i = 0; i < participants.length; i++) {
    for (let j = i + 1; j < participants.length; j++) {
      const a = participants[i];
      const b = participants[j];
      const dirRoll = mulberry32(
        hashSeed(world.simSeed, world.day, encounterId, a, b, 'dir'),
      )();
      if (dirRoll < 0.5) {
        candidatePairs.push({ speakerId: a, listenerId: b });
        candidatePairs.push({ speakerId: b, listenerId: a });
      } else {
        candidatePairs.push({ speakerId: b, listenerId: a });
        candidatePairs.push({ speakerId: a, listenerId: b });
      }
    }
  }

  let transferred = 0;
  for (const { speakerId, listenerId } of candidatePairs) {
    if (transferred >= MAX_GOSSIP_PER_ENCOUNTER) break;

    const rel = getNpcRelation(world.npcRelations, speakerId, listenerId);
    if (shouldSuppressNpcSocial(rel)) continue;
    if (rel.affinity < GOSSIP_MIN_AFFINITY || rel.tension >= GOSSIP_MAX_TENSION) continue;
    if (rel.lastGossipDay === world.day) continue; // Strictly 1 gossip exchange per pair per in-game day

    const speakerList = npcMemories[speakerId] ?? [];
    const listenerList = npcMemories[listenerId] ?? [];
    if (speakerList.length === 0) continue;

    // Speaker willingness roll
    const tier = getNpcRelationTier(rel);
    const speakerTraits = RESIDENTS[speakerId].traits;
    const talkChance = Math.min(
      0.88,
      Math.max(
        0.35,
        0.45 +
          speakerTraits.sociability * 0.2 +
          speakerTraits.curiosity * 0.1 +
          (tier === 'confidant' ? 0.12 : tier === 'warm' ? 0.06 : 0),
      ),
    );
    const talkRoll = mulberry32(
      hashSeed(world.simSeed, world.day, encounterId, speakerId, listenerId, 'talk'),
    )();
    if (talkRoll > talkChance) continue;

    // Rank eligible candidate memories
    const ranked: Array<{ entry: NpcMemoryEntry; score: number }> = [];
    for (let k = 0; k < speakerList.length; k++) {
      const entry = speakerList[k];
      if (isMemoryExpired(entry, world.day)) continue;
      if (!canShareMemoryWith(speakerId, listenerId, rel, entry, listenerList)) continue;
      const alreadyKnown = listenerList.some(
        (m) => m.eventId === entry.eventId || m.id === entry.id,
      );
      ranked.push({
        entry,
        score: scoreGossipCandidate(speakerId, entry, world.day, alreadyKnown),
      });
    }

    if (ranked.length === 0) continue;
    ranked.sort((x, y) => y.score - x.score);

    // Deterministic weighted pick among near-tied top candidates so townspeople feel varied without ignoring fresh news
    let chosen = ranked[0].entry;
    if (ranked.length > 1 && ranked[1].score >= ranked[0].score - 1.5) {
      const pickRoll = mulberry32(
        hashSeed(world.simSeed, world.day, encounterId, speakerId, 'pick'),
      )();
      if (pickRoll > 0.72) {
        chosen = ranked[1].entry;
      }
    }

    const nextHop = chosen.hopCount + 1;
    const { distorted, flavor } = chooseDistortion(
      world,
      encounterId,
      speakerId,
      rel,
      chosen,
    );
    const nextDistorted = chosen.distorted || distorted;
    const nextFlavor: NpcMemoryDistortionFlavor =
      flavor !== 'none' ? flavor : chosen.distortionFlavor;
    const nextProvenance: NpcMemoryProvenance =
      nextHop === 1 && !nextDistorted ? 'secondhand' : 'rumor';
    const step =
      nextHop === 1 ? GOSSIP_CONFIDENCE_STEP_HOP1 : GOSSIP_CONFIDENCE_STEP_HOP2;
    const nextConfidence = Math.max(
      GOSSIP_MIN_CONFIDENCE,
      chosen.confidence - step,
    );

    const transferredEntry = createNpcMemoryEntry({
      id: chosen.id,
      eventId: chosen.eventId,
      tag: chosen.tag,
      category: chosen.category,
      subjectPlayer: chosen.subjectPlayer,
      subjectResidents: chosen.subjectResidents,
      provenance: nextProvenance,
      sourceKind: 'gossip',
      originResidentId:
        chosen.originResidentId ?? (chosen.hopCount === 0 ? speakerId : undefined),
      fromResidentId: speakerId,
      hopCount: nextHop,
      confidence: nextConfidence,
      distorted: nextDistorted,
      distortionFlavor: nextFlavor,
      createdDay: chosen.createdDay,
      createdMinute: chosen.createdMinute,
      learnedDay: world.day,
      learnedMinute: world.minuteOfDay,
      importance: Math.max(1, chosen.importance - (nextHop >= 2 ? 1 : 0)),
      retention: nextProvenance === 'rumor' ? 'ephemeral' : 'durable',
      valence: chosen.valence,
      emotionalWeight: Math.max(20, chosen.emotionalWeight - 10),
      mentionedToPlayer: false,
      sharedCount: 0,
      detail: chosen.detail ? stripAcousticOnly(chosen.detail) : undefined,
    });

    // Living Depth WP-epsilon (fold parity): the transfer can evict the
    // listener's oldest row; fold with the same discipline as the encounter
    // participant writer (sim-layer in-place ownership of both containers).
    recordNpcMemoryInPlace(npcMemories, listenerId, transferredEntry, world.day, world.npcBiographies);

    // Increment sharedCount on speaker's entry cleanly
    const speakerIdx = speakerList.findIndex(
      (m) => m.eventId === chosen.eventId && m.id === chosen.id,
    );
    if (speakerIdx !== -1) {
      speakerList[speakerIdx] = {
        ...speakerList[speakerIdx],
        sharedCount: speakerList[speakerIdx].sharedCount + 1,
      };
    }

    // Stamp pair gossip cooldown
    stampNpcGossipInPlace(
      world.npcRelations,
      speakerId,
      listenerId,
      world.day,
      world.minuteOfDay,
      chosen.eventId,
    );

    transferred++;
    return {
      speakerId,
      listenerId,
      eventId: chosen.eventId,
      provenance: nextProvenance,
      distortionFlavor: nextFlavor,
    };
  }

  return null;
}

export function formatNpcMemorySummary(entry: NpcMemoryEntry): string {
  const fromName = entry.fromResidentId ? RESIDENTS[entry.fromResidentId]?.name : undefined;
  const subjects = entry.subjectResidents
    .map((id) => RESIDENTS[id]?.name ?? id)
    .join(' & ');

  if (entry.provenance === 'firsthand') {
    if (entry.tag === 'bell_chime' && entry.detail?.acousticOnly) {
      return 'Heard the Gazebo Bell chime clear across the neighborhood.';
    }
    if (entry.tag === 'bell_ring' || entry.tag === 'bell_restored') {
      return 'Saw the restored brass Gazebo Bell swing and echo over the square.';
    }
    if (entry.tag === 'player_gift') {
      const personalLabel = entry.detail?.personalItemId
        ? PERSONAL_ITEM_MAP[entry.detail.personalItemId as PersonalItemId]?.label
        : undefined;
      const giftText =
        personalLabel ??
        (entry.detail?.itemId ? entry.detail.itemId.replace(/_/g, ' ') : 'a thoughtful gift');
      return `Received ${giftText} directly from the newcomer.`;
    }
    if (entry.tag === 'player_help_observed') {
      return `Saw the newcomer carrying helpful parcels for ${subjects || 'a neighbor'}.`;
    }
    if (entry.tag === 'gazebo_rift') {
      return 'Carries an old ache from the quiet Gazebo Bell rift.';
    }
    return `Directly experienced ${entry.tag.replace(/_/g, ' ')}.`;
  }

  const prefix = fromName ? `Heard from ${fromName}` : 'Heard along the lane';
  if (entry.distortionFlavor === 'exaggerated') {
    return `${prefix} (vividly retold) about ${entry.tag.replace(/_/g, ' ')}.`;
  }
  if (entry.distortionFlavor === 'misattributed_motive') {
    return `${prefix} a tense impression regarding ${subjects || 'someone nearby'}.`;
  }
  if (entry.distortionFlavor === 'softened') {
    return `${prefix} a gentle account of ${entry.tag.replace(/_/g, ' ')}.`;
  }
  return `${prefix} about ${entry.tag.replace(/_/g, ' ')}.`;
}
