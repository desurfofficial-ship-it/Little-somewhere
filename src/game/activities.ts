import { cloneNpcMemories, createNpcMemoryEntry, recordNpcMemoryInPlace } from './memories';
import { appendJournalMemoryRow, hasJournalMemory } from './chronicle';
import { getRelationshipTier, pushWorldEventInPlace } from './relationships';
import { RESIDENTS, getTimePhase } from './residents';
import { getFeaturedBookForDay } from './bookNook';
import { BAKERY_SEAT_SPOTS, getBakeForDay } from './bakery';
import {
  CW_BENCH_STATION_ID,
  CW_OCCUPANT_FACING,
  CW_OCCUPANT_POS,
  getProjectForDay,
} from './copperwheel';
import { distance2D, getLandmarkAt } from './worldMap';
import {
  JournalMemory,
  PlayerLocation,
  PlayerNpcRelation,
  RelationshipTier,
  ResidentId,
  TeachingState,
  TimePhase,
  Vec2,
  WorldState,
} from './types';
import {
  NOOK_CHAIR_STATION_ID,
  NOOK_OCCUPANT_FACING,
  NOOK_OCCUPANT_POS,
  WOODSHOP_OCCUPANT_FACING,
  WOODSHOP_OCCUPANT_POS,
  WOODSHOP_TEA_STATION_ID,
} from './occupancy';

/**
 * Shared Activity Registry & Completion Transactions (Living Relationships — LR-2).
 *
 * Owns shared activity definitions, direct +6/+2 affinity/reliability application
 * (completely outside recordPlayerTalkAffinity's smalltalk cap), and idempotent
 * completion that unlocks the activity's memory once without touching nookState counters.
 *
 * Pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

export interface SharedActivityDef {
  id: string;
  hostId: ResidentId;
  title: string;
  location: PlayerLocation;
  stationId: string;
  seatPos: Vec2;
  seatFacing: number;
  minTier: RelationshipTier;
  minAffinity: number;
  defaultDurationMinutes: number;
  minutesSpent: number;
  affinityDelta: number;
  reliabilityDelta: number;
  memoryId: string;
  memoryTitle: string;
  npcMemoryTag: string;
  /** Stored for future LR-4 teaching milestone; LR-2 does not grant knowledge. */
  knowledgeGranted?: string;
  /**
   * [LR-3, D10 — USER APPROVED 2026-11-21] Optional offer-phase constraint:
   * when present, `canOfferInvitation` refuses with `offer_phase_closed` outside
   * these phases. Absence (Nora) leaves the generic gates untouched (LR3-86).
   */
  offerPhases?: readonly TimePhase[];
  /**
   * [LR-3 integration remediation, B-03] Optional bake-roster constraint:
   * when present, `canOfferInvitation` refuses with `host_unavailable` on days
   * when the host's venue roster has nothing to share (Hearth & Crumb oven-rest
   * days, where `getBakeForDay(day).shareItemId === null` every 4th day).
   * Without this gate the offer text, the completion journal line, and the
   * capability rows all advertise a pastry that does not exist on rest days.
   * Absence (Nora) leaves the generic gates untouched. Checked after the D10
   * phase gate, before schedule availability.
   */
  requiresShareableBake?: boolean;
  /**
   * [LR-3, doc 05 §5.1] Optional venue-voiced arrival line, composed by the
   * enter reducer when the helper places the occupant. Absent = generic line.
   */
  arrivalLine?: (hostName: string) => string;
  /**
   * [LR-3, D9 / F1] Optional venue-aware completion text. When present, the
   * completion transaction uses these instead of the book-nook composition so
   * a second venue cannot lie in the journal or world events. Absent = the
   * historic composition (byte-identical for Nora).
   */
  summaryCompose?: (world: WorldState) => { memorySummary: string; eventSummary: string };
  /**
   * [LR-3, D9 scope] Venue noun for the host-unavailable completion refusal
   * ("the shared <noun> can't finish right now"). Absent = the historic nook
   * noun (byte-identical for Nora).
   */
  activityNoun?: string;
  /**
   * [LR-3, doc 05 §8.3; integration review E-1 fix] Formal designation used by
   * ledger/journal projections (invitation capability rows, active/history
   * entries, social-profile completed visits, journal active card). The
   * scene's occupant-click label composes from `title` (strip the "Shared "
   * prefix) — Nora's `title` is the short "Shared Reading" so that composition
   * reproduces the shipped historic "Share Reading with Nora" byte-exactly,
   * while every ledger/journal surface keeps the longer historic designation
   * "Shared Featured Reading". Absent = `title`.
   */
  ledgerTitle?: string;
}

export const SHARED_ACTIVITIES: Readonly<Record<string, SharedActivityDef>> = {
  share_featured_reading: {
    id: 'share_featured_reading',
    hostId: 'nora',
    // E-1 byte-identity: the occupant-click label composes "Share <title minus
    // 'Shared '> with <host>" — the short title makes that composition equal
    // the shipped historic "Share Reading with Nora". The longer formal
    // designation is preserved for ledger/journal surfaces via ledgerTitle
    // (pinned by the slice-2 battery LR3-D8 and the SF2/social-profile pins).
    title: 'Shared Reading',
    ledgerTitle: 'Shared Featured Reading',
    location: 'nook_interior',
    stationId: NOOK_CHAIR_STATION_ID,
    seatPos: { ...NOOK_OCCUPANT_POS },
    seatFacing: NOOK_OCCUPANT_FACING,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_lr_nora_featured_reading',
    memoryTitle: 'Shared Pages by Lamplight',
    npcMemoryTag: 'shared_featured_reading',
    knowledgeGranted: 'nora_featured_reading',
    activityNoun: 'reading',
    // D5 byte-identity: the helper composes the enter toast from the def's
    // arrival line; Nora carries the historic nook sentence verbatim so the
    // enterNookAction refactor cannot shift a single character (LR2 suite).
    arrivalLine: (hostName) => `${hostName} looks up from the reading chair.`,
    summaryCompose: (world) => {
      const book = getFeaturedBookForDay(world.day);
      return {
        memorySummary: `Read through ${book.title} together with ${RESIDENTS.nora.name} inside Linden Book Nook — quiet pages, shared marginal notes, and easy company.`,
        eventSummary: `Shared ${book.title} with ${RESIDENTS.nora.name} at Linden Book Nook.`,
      };
    },
  },
  // LR-3 (doc 05 §6.1): Clara's morning pastry invitation at Hearth & Crumb.
  // Seat data is IMPORTED from the pinned seat spot (no re-typed literals),
  // the offer window resolves through computeOfferWindow (morning cap 719 by
  // the away-afternoon rule — Clara's afternoon slot sits 8.938 m out), and
  // NO knowledgeGranted is present: teaching is LR-4 (doc 14 §10; LR3-48).
  share_morning_pastry: {
    id: 'share_morning_pastry',
    hostId: 'clara',
    title: 'Shared Morning Pastry',
    location: 'bakery_interior',
    stationId: BAKERY_SEAT_SPOTS[0].id,
    seatPos: { ...BAKERY_SEAT_SPOTS[0].seatPos },
    seatFacing: BAKERY_SEAT_SPOTS[0].facingAngle,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_lr_clara_morning_pastry',
    memoryTitle: 'First Crackles at the Café Corner',
    npcMemoryTag: 'shared_morning_pastry',
    activityNoun: 'pastry',
    offerPhases: ['morning'],
    // [LR-3 integration remediation, B-03] A "morning pastry" requires a bake:
    // on oven-rest days the roster has nothing to share, so Clara does not
    // offer (pinned by the lr3-restday-gate battery REST-01…08).
    requiresShareableBake: true,
    arrivalLine: (hostName) =>
      `${hostName} has set today’s bake on the café corner and saved you the seat across from her.`,
    summaryCompose: (world) => ({
      // C-04 §2 (reconciled): season-aware lookup so the completion memory
      // names the seasonal bake on the seasonal-bake day, agreeing with the
      // oven card, café card, counter share, and journal.
      memorySummary: `Split ${getBakeForDay(world.day, world.season).label.toLowerCase()} with ${RESIDENTS.clara.name} at the café corner of Hearth & Crumb — first crackles, two cups, and a slow morning kept going.`,
      eventSummary: `Shared the morning pastry with ${RESIDENTS.clara.name} at Hearth & Crumb.`,
    }),
  },
  // LR-5 (doc 24 / doc 26): Arthur's workbench hour inside Copperwheel Cottage.
  // Reuses cw_bench stationId (D-5D), restricts offers to morning & dusk (D-5B
  // so Gazebo golden hour never false-opens), and grants arthur_escapement_basics.
  share_workbench_hour: {
    id: 'share_workbench_hour',
    hostId: 'arthur',
    title: 'Shared Workbench Hour',
    location: 'copperwheel_interior',
    stationId: CW_BENCH_STATION_ID,
    seatPos: { ...CW_OCCUPANT_POS },
    seatFacing: CW_OCCUPANT_FACING,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_lr_arthur_workbench_hour',
    memoryTitle: 'Oil Before Force at the Bench',
    npcMemoryTag: 'shared_workbench_hour',
    knowledgeGranted: 'arthur_escapement_basics',
    activityNoun: 'workbench hour',
    offerPhases: ['morning', 'dusk'],
    arrivalLine: (hostName) =>
      `${hostName} sets the brass loupe beside the felt mat and clears elbow room beside the lamp.`,
    summaryCompose: (world) => {
      const project = getProjectForDay(world.day);
      const isRest = project.id === 'bench_rest';
      return {
        memorySummary: isRest
          ? `Kept a quiet workbench hour beside ${RESIDENTS.arthur.name} at Copperwheel Cottage — oiled tools resting under felt, regulator ticking steady, and a warm lesson in listening before touching a single gear.`
          : `Shared a steady workbench hour with ${RESIDENTS.arthur.name} over ${project.label.toLowerCase()} at Copperwheel Cottage — oil before force, one careful breath on the escapement at a time.`,
        eventSummary: isRest
          ? `Shared a quiet workbench hour with ${RESIDENTS.arthur.name} at Copperwheel Cottage.`
          : `Shared a workbench hour over ${project.label.toLowerCase()} with ${RESIDENTS.arthur.name} at Copperwheel Cottage.`,
      };
    },
  },
  // LR-6 Barnaby / Pinecone Woodshop — exterior shared activity.
  // The first LR activity hosted exteriorly (location: 'exterior'). Proximity
  // is checked against Barnaby's live npcRuntime position at completion time,
  // not a fixed station — the player approaches wherever Barnaby actually is
  // in the woodshop yard. No interior, no occupancy, no scene builder.
  // Gate: borrowedBarnabyLadder sideFlag (cedar-ladder loan = trust moment).
  // Offer phases: ['morning'] (Barnaby's morning schedule slot is the woodshop).
  // 3-subject rotation (porch board / gazebo bench / orchard crate) keyed on
  // world.day % 3 — cross-save variety, not repeat value (one completion/save).
  share_quiet_repair: {
    id: 'share_quiet_repair',
    hostId: 'barnaby',
    title: 'Shared Quiet Repair',
    location: 'exterior',
    stationId: 'barnaby_sawhorse',
    seatPos: { x: 0, z: 0 },
    seatFacing: 0,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_lr_barnaby_quiet_repair',
    memoryTitle: 'Cedar Shavings and Steady Hands',
    npcMemoryTag: 'shared_quiet_repair',
    knowledgeGranted: 'barnaby_quiet_repair',
    activityNoun: 'quiet repair',
    offerPhases: ['morning'],
    arrivalLine: (hostName) =>
      `${hostName} sets the saw clean on the plank and taps the kerf wide — clears room on the offcut end for a second pair of hands.`,
    summaryCompose: (world) => {
      const subject = world.day % 3;
      const summaries = [
        {
          memorySummary: `Held the brace while ${RESIDENTS.barnaby.name} planed a worn porch board back true at Pinecone Woodshop — sawdust on both sleeves, and the creak finally went out of the step.`,
          eventSummary: `Shared a quiet repair with ${RESIDENTS.barnaby.name} — planing a porch board at Pinecone Woodshop.`,
        },
        {
          memorySummary: `Steadied a gazebo bench slat while ${RESIDENTS.barnaby.name} shaved it flat at Pinecone Woodshop — the cedar smelled like the afternoon the bell tower was raised.`,
          eventSummary: `Shared a quiet repair with ${RESIDENTS.barnaby.name} — shaving a gazebo bench slat at Pinecone Woodshop.`,
        },
        {
          memorySummary: `Helped ${RESIDENTS.barnaby.name} square up a cracked orchard crate lid at Pinecone Woodshop — the pegs went in clean and the apples stopped rolling.`,
          eventSummary: `Shared a quiet repair with ${RESIDENTS.barnaby.name} — squaring an orchard crate lid at Pinecone Woodshop.`,
        },
      ];
      return summaries[subject];
    },
  },
  // WP-C (2026-12-05): Barnaby's shop-tea hour INSIDE Pinecone Woodshop —
  // the interior counterpart that the LR-6 yard activity deliberately never
  // had (activities.ts historically recorded "no interior, no occupancy, no
  // scene builder"; WP-C builds the room and hosts Barnaby through the SAME
  // generic occupancy + invitation pipeline as Arthur's workbench hour).
  // Gate: morning only — Barnaby's morning schedule slot targets his own
  // homePos (7.5, 11.8), so isHostAvailableForActivity reads honestly; the
  // afternoon gazebo / golden bridge / dusk lane slots all fall far outside
  // the invitation home radius. No knowledgeGranted: workshop tea is
  // companionship, not teaching (LR-4 discipline). Station data is IMPORTED
  // from the occupancy constants (no re-typed literals).
  share_shop_tea: {
    id: 'share_shop_tea',
    hostId: 'barnaby',
    title: 'Shared Shop Tea',
    location: 'woodshop_interior',
    stationId: WOODSHOP_TEA_STATION_ID,
    seatPos: { ...WOODSHOP_OCCUPANT_POS },
    seatFacing: WOODSHOP_OCCUPANT_FACING,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_lr_barnaby_shop_tea',
    memoryTitle: 'The Kettle Is Always On',
    npcMemoryTag: 'shared_shop_tea',
    activityNoun: 'shop tea',
    offerPhases: ['morning'],
    arrivalLine: (hostName) =>
      `${hostName} wipes the shavings off the corner stool and reaches for the tin — the kettle, as always, is already on.`,
    summaryCompose: (world) => ({
      memorySummary: `Shared an unhurried shop tea hour with ${RESIDENTS.barnaby.name} at the Pinecone Woodshop tea corner — cedar on the breeze, the half built gazebo bench waiting on its clamps, and two stools that have clearly held a lifetime of quiet arguments with glue pots.`,
      eventSummary: `Shared shop tea with ${RESIDENTS.barnaby.name} at Pinecone Woodshop.`,
    }),
  },
  // LR-7 Sora / South Lantern Caravan — exterior shared activity (tea cart).
  // Mirrors the LR-6 exterior chassis field-for-field: proximity is checked
  // against Sora's live npcRuntime position at completion time, not a fixed
  // station; no interior, no occupancy, no scene builder. Gate:
  // brewedChamomileTea StoryFlag on world.flags (the chamomile pear recipe the
  // player brews for her storyline is the trust moment that precedes the
  // invitation). Offer phases: ['afternoon','golden'] — her afternoon plaza
  // slot (-3.2, 3.4) and golden tea cart slot (-5.0, -1.8) both sit inside the
  // invitation home radius (6.0) of her caravan homePos, so the generic
  // availability gate stays honest in both offered phases.
  // Seasonal-drift contract (adversarial review M2): host AVAILABILITY reads
  // the static schedule slots (chassis contract, invitations.ts), while
  // COMPLETION binds to Sora's live npcRuntime position (activities.ts). In
  // summer her seasonal anchors move her to the pond/brook band, so the offer
  // copy names the activity's home venue while the shared moment happens
  // wherever she actually is; the arrival line is deliberately venue-agnostic
  // for that reason. No lockout either way (reviewer-verified: completion
  // near the drifted host succeeds; >2.4 m refusals grant nothing).
  share_teacart_pause: {
    id: 'share_teacart_pause',
    hostId: 'sora',
    title: 'Shared Tea Cart Pause',
    ledgerTitle: 'Shared Tea Cart Pause at South Lantern Caravan',
    location: 'exterior',
    stationId: 'sora_teacart',
    seatPos: { x: 0, z: 0 },
    seatFacing: 0,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_inv_sora_teacart',
    memoryTitle: 'Chamomile and Slow Arpeggios',
    npcMemoryTag: 'shared_teacart_pause',
    activityNoun: 'tea cart pause',
    offerPhases: ['afternoon', 'golden'],
    arrivalLine: (hostName) =>
      `${hostName} sets a second cup on her tray and lifts the kettle; the chamomile has been keeping warm for exactly this kind of company.`,
    summaryCompose: (world) => {
      const subject = world.day % 3;
      const summaries = [
        {
          memorySummary: `Shared a pot of chamomile pear tea with ${RESIDENTS.sora.name} at the tea cart by South Lantern Caravan; she played a slow arpeggio between refills and the steam carried it down the lane.`,
          eventSummary: `Shared a tea cart pause with ${RESIDENTS.sora.name} over chamomile pear tea at South Lantern Caravan.`,
        },
        {
          memorySummary: `Sat with ${RESIDENTS.sora.name} at the tea cart while she eased the violin pegs back true; the lantern shadows grew long and the tea stayed warm to the last drop.`,
          eventSummary: `Shared a tea cart pause with ${RESIDENTS.sora.name} beside the lantern shadows at South Lantern Caravan.`,
        },
        {
          memorySummary: `Let ${RESIDENTS.sora.name} pour the golden hour tea at the cart near South Lantern Caravan; two cups, one unhurried tune, and nothing that needed doing.`,
          eventSummary: `Shared a tea cart pause with ${RESIDENTS.sora.name} at the tea cart near South Lantern Caravan.`,
        },
      ];
      return summaries[subject];
    },
  },
  // LR-8 Toby / Hollow Oak — exterior shared activity (sketching hour).
  // Third LR activity hosted exteriorly (location: 'exterior'), mirroring the
  // LR-6/LR-7 field-for-field shape: proximity is checked against Toby's live
  // npcRuntime position at completion time, not a fixed station. No interior,
  // no occupancy, no scene builder. Gate: foundBrassClapper StoryFlag on
  // world.flags (the brass glint he asks the player to look for inside the old
  // oak root is the shared discovery that precedes the invitation). Offer
  // phases: ['golden'] — identity-true single window (precedent: Clara's
  // ['morning']); his golden schedule slot IS the Hollow Oak anchor (-4.9,
  // 12.6), 0.5 m from the Linden Loft homePos, so the generic availability
  // gate passes exactly in the offered phase.
  share_sketching_hour: {
    id: 'share_sketching_hour',
    hostId: 'toby',
    title: 'Shared Sketching Hour',
    ledgerTitle: 'Shared Sketching Hour at the Hollow Oak',
    location: 'exterior',
    stationId: 'toby_oak_root',
    seatPos: { x: 0, z: 0 },
    seatFacing: 0,
    minTier: 'friendly',
    minAffinity: 45,
    defaultDurationMinutes: 180,
    minutesSpent: 15,
    affinityDelta: 6,
    reliabilityDelta: 2,
    memoryId: 'mem_inv_toby_sketching',
    memoryTitle: 'Charcoal and Oak Roots',
    npcMemoryTag: 'shared_sketching_hour',
    activityNoun: 'sketching hour',
    offerPhases: ['golden'],
    arrivalLine: (hostName) =>
      `${hostName} wipes charcoal on his sleeve and turns the sketchbook so there is room for two pages on the root.`,
    summaryCompose: (world) => {
      const subject = world.day % 3;
      const summaries = [
        {
          memorySummary: `Shared the golden hour sketching with ${RESIDENTS.toby.name} under the Hollow Oak; he traced the old root curls in charcoal and left the smudges where they fell.`,
          eventSummary: `Shared a sketching hour with ${RESIDENTS.toby.name} under the Hollow Oak.`,
        },
        {
          memorySummary: `Sat with ${RESIDENTS.toby.name} at the Hollow Oak drawing dragonfly wings while the light went low; his pencil caught the wings before mine did.`,
          eventSummary: `Shared a sketching hour with ${RESIDENTS.toby.name}, drawing dragonflies at the Hollow Oak.`,
        },
        {
          memorySummary: `Kept a quiet sketching hour beside ${RESIDENTS.toby.name} at the Hollow Oak, filling pages with pond ripples; neither of us said much and neither of us needed to.`,
          eventSummary: `Shared a sketching hour with ${RESIDENTS.toby.name}, sketching pond ripples at the Hollow Oak.`,
        },
      ];
      return summaries[subject];
    },
  },
};

/**
 * Canonical Knowledge Registry (Living Relationships — LR-4 & LR-5).
 *
 * Derived directly from SHARED_ACTIVITIES entries carrying `knowledgeGranted`
 * (`{'nora_featured_reading', 'arthur_escapement_basics'}`).
 * Authoritative validation set for `migrations.ts` sanitizer.
 */
export const KNOWN_KNOWLEDGE_IDS: readonly string[] = Object.freeze(
  Array.from(
    new Set(
      Object.values(SHARED_ACTIVITIES)
        .map((def) => def.knowledgeGranted)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  ),
);

export const KNOWLEDGE_IDS: ReadonlySet<string> = new Set(KNOWN_KNOWLEDGE_IDS);

export function createInitialTeachingState(): TeachingState {
  return { known: [] };
}

export function getSharedActivityDef(activityId: string | undefined): SharedActivityDef | undefined {
  if (!activityId) return undefined;
  return SHARED_ACTIVITIES[activityId];
}

/**
 * Directly reward shared-activity affinity (+6) and reliability (+2) without reading
 * or incrementing `dailyAffinityGained` (doc 14 §5.2; doc 16 LR2-09 / LR2-10).
 */
export function applySharedActivityAffinity(
  world: WorldState,
  residentId: ResidentId,
  affinityDelta = 6,
  reliabilityDelta = 2,
): { nextWorld: WorldState; affinity: number; reliability: number } {
  const existingRel: PlayerNpcRelation = world.playerRelations?.[residentId] ?? {
    residentId,
    affinity: (world.residents[residentId]?.trust ?? 0) * 20,
    familiarity: world.residents[residentId]?.met ? 10 : 0,
    dailyAffinityGained: 0,
    talkedCount: world.residents[residentId]?.met ? 1 : 0,
    lastTalkDay: null,
    lastTalkPhase: null,
    mood: world.residents[residentId]?.mood ?? 'peaceful',
    moodUntilMinute: 0,
    reliability: 25,
    negativeCount: 0,
    favorsCompleted: 0,
    giftsGiven: 0,
    lastEmotion: 'relaxed',
  };

  const nextAffinity = Math.max(0, Math.min(100, existingRel.affinity + affinityDelta));
  const nextReliability = Math.max(
    0,
    Math.min(100, (existingRel.reliability ?? 25) + reliabilityDelta),
  );
  const nextRel: PlayerNpcRelation = {
    ...existingRel,
    affinity: nextAffinity,
    reliability: nextReliability,
    // D-5 fix: favorsCompleted is reserved for story-milestone favors
    // (relationships.ts:425 increments it only for isStoryMilestone). Shared
    // activities are everyday interactions, not story favors — incrementing
    // here conflated two semantic categories. The affinity/reliability deltas
    // above are the correct reward for shared activity completion.
    lastEmotion: 'happy',
  };

  const currentRes = world.residents[residentId];
  const derivedHearts = Math.max(currentRes.trust, Math.min(5, Math.floor(nextAffinity / 20)));
  const nextResidents = {
    ...world.residents,
    [residentId]: {
      ...currentRes,
      trust: derivedHearts,
      mood: getRelationshipTier(nextAffinity) === 'stranger' ? currentRes.mood : ('warm' as const),
    },
  };

  return {
    nextWorld: {
      ...world,
      residents: nextResidents,
      playerRelations: {
        ...(world.playerRelations ?? {}),
        [residentId]: nextRel,
      },
    },
    affinity: nextAffinity,
    reliability: nextReliability,
  };
}

export interface CompleteSharedActivityResult {
  ok: boolean;
  world: WorldState;
  reason?: string;
  toast?: string;
  memoryUnlockedTitle?: string;
}

/**
 * Single transactional owner for completing an invited shared activity.
 * Idempotent on duplicate completion AND pre-seeded memory id (LR2-07 / LR2-07b).
 * Never calls solo Nook browse/tea reducers or modifies nookState counters (LR2-05).
 */
export function completeSharedActivity(
  world: WorldState,
  activityId: string,
): CompleteSharedActivityResult {
  const def = getSharedActivityDef(activityId);
  if (!def) {
    return { ok: false, world, reason: 'unknown_activity' };
  }

  const active = world.invitations?.active ?? null;
  if (!active || active.status !== 'accepted' || active.activityId !== def.id) {
    return { ok: false, world, reason: 'no_matching_accepted_invitation' };
  }

  if (active.hostId !== def.hostId) {
    return { ok: false, world, reason: 'host_mismatch' };
  }

  // Day/window live check (inline to avoid circular import with invitations.ts)
  const isLive =
    world.day <= active.expiresDay &&
    world.minuteOfDay >= active.windowStartMinute &&
    world.minuteOfDay <= active.windowEndMinute;
  if (!isLive) {
    return { ok: false, world, reason: 'invitation_expired' };
  }

  // [LR-3 integration remediation, B-03 completion-side] Same disposition
  // family as the D-04/H-1 re-check below: the gated offer path makes a live
  // accepted pastry invite on an oven-rest day unreachable in normal play
  // (invites are same-day only, so offer-day roster = completion-day roster),
  // so reaching this guard means a hand-edited or corrupt save. Refuse with
  // the existing host_unavailable reason, granting nothing and leaving state
  // untouched for the window-end expiry (or a manual exit) to clean up.
  if (def.requiresShareableBake && !getBakeForDay(world.day, world.season).shareItemId) {
    return { ok: false, world, reason: 'host_unavailable' };
  }

  // LR-6 exterior activity: for location 'exterior', skip the interior
  // playerLocation + occupancy gates and substitute a proximity check
  // against the host's live npcRuntime position (the player approaches
  // wherever the host actually is — not a fixed station coordinate).
  if (def.location === 'exterior') {
    const hostPos = world.npcRuntime[def.hostId]?.position;
    if (!hostPos || distance2D(world.playerPos, hostPos) > 2.4) {
      return { ok: false, world, reason: 'wrong_location' };
    }
  } else {
    if (world.playerLocation !== def.location) {
      return { ok: false, world, reason: 'wrong_location' };
    }

    const occ = world.occupancy;
    if (!occ || occ.residentId !== def.hostId || occ.location !== def.location || occ.invitationId !== active.id) {
      return { ok: false, world, reason: 'occupant_not_present' };
    }
  }

  // D-04/H-1 completion re-check (build10-lr-recovery doc 05 §4): the enter
  // reducer owns schedule drift at entry (doc 21 §1.4 Decision A); completion
  // owns the one remaining unowned window — a host pulled away mid-visit. In
  // normal play the occupant skip in stepSimulationInPlace keeps the seated
  // host out of encounter candidacy, so this can only trigger for corrupted or
  // hand-edited saves that restore occupancy while the host is in an exterior
  // encounter. The refusal is player-visible, grants nothing, and leaves the
  // accepted invite + occupancy untouched for the window-end tick expiry (or a
  // manual exit) to clean up. Static-schedule drift is deliberately NOT
  // re-checked here: a morning enter (window [540, 719]) may legitimately
  // complete after the 690 phase boundary with the host visibly seated as the
  // occupant — refusal there would contradict the on-screen state.
  if ((world.activeEncounters ?? []).some((enc) => enc.participants.includes(def.hostId))) {
    return {
      ok: false,
      world,
      reason: 'host_unavailable',
      toast: `${RESIDENTS[def.hostId].name} had to step out — the shared ${def.activityNoun ?? 'reading'} can't finish right now.`,
    };
  }

  // Idempotency guard (LR2-07 & LR2-07b): pre-seeded or already-unlocked memory
  // blocks writes; lrCompleted_* is eviction-immune and survives journal trimming
  // (Stage 2 LR-EXP-01 fix — the memory row alone is a capped-96 projection and
  // its eviction previously re-opened the reward). Memory presence remains in
  // the guard so pre-seeded story states stay blocked.
  if (
    // Stage 2 / WS4: two-container read — the completion row lives in the
    // chronicle after the MOVE; the flag half is the eviction-immune marker.
    hasJournalMemory(world, def.memoryId) ||
    world.sideFlags?.[`lrCompleted_${def.id}`] === true
  ) {
    return { ok: false, world, reason: 'already_completed' };
  }

  const featuredBook = getFeaturedBookForDay(world.day);
  const phase = getTimePhase(world.minuteOfDay);

  // D9/F1 (doc 05 §6.2): venue-aware completion text. The def composition wins
  // when present (Clara, grounded in the day's bake roster); the historic nook
  // composition is the fallback so Nora's visible strings stay byte-identical.
  const composed = def.summaryCompose
    ? def.summaryCompose(world)
    : {
        memorySummary: `Read through ${featuredBook.title} together with ${RESIDENTS[def.hostId].name} inside Linden Book Nook — quiet pages, shared marginal notes, and easy company.`,
        eventSummary: `Shared ${featuredBook.title} with ${RESIDENTS[def.hostId].name} at Linden Book Nook.`,
      };

  const memoryRecord: JournalMemory = {
    id: def.memoryId,
    day: world.day,
    phase,
    title: def.memoryTitle,
    summary: composed.memorySummary,
    residentId: def.hostId,
  };

  // Reward affinity & reliability (+6 / +2, clamped 0..100, zero smalltalk cap interaction)
  const affinityRes = applySharedActivityAffinity(
    world,
    def.hostId,
    def.affinityDelta,
    def.reliabilityDelta,
  );
  let nextWorld = affinityRes.nextWorld;

  // Host-only firsthand NPC memory (LR2-13: no direct write onto any other resident)
  const nextNpcMemories = cloneNpcMemories(nextWorld.npcMemories);
  const evId = `ev_shared_${def.id}_d${world.day}_${Math.round(world.minuteOfDay)}`;
  // Stage 3 (validation report §9 #5 / finding V-4): wire player moments into
  // the movement channel. The host's live runtime position is the honest
  // shared spot (seated occupant indoors, live anchor outdoors — the same
  // source the exterior proximity gate reads), so the completion memory
  // carries `detail.placeZoneId` and the place-affinity consumer reacts to
  // where the player shared tea, pastry, or a sketch. One O(1) landmark
  // lookup per completion; deterministic; no RNG.
  const hostSharedPos = world.npcRuntime[def.hostId]?.position;
  recordNpcMemoryInPlace(
    nextNpcMemories,
    def.hostId,
    createNpcMemoryEntry({
      id: evId,
      eventId: evId,
      tag: def.npcMemoryTag,
      category: 'interaction',
      subjectPlayer: true,
      subjectResidents: [def.hostId],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: world.day,
      createdMinute: Math.round(world.minuteOfDay),
      importance: 4,
      retention: 'durable',
      valence: 'warm',
      emotionalWeight: 82,
      detail: {
        placeName: RESIDENTS[def.hostId].homeName,
        ...(hostSharedPos ? { placeZoneId: getLandmarkAt(hostSharedPos).id } : {}),
      },
    }),
    world.day,
  );

  // Append single shared_activity world event (non-gossip player moment)
  const nextEvents = [...(nextWorld.worldEvents ?? [])];
  pushWorldEventInPlace(nextEvents, {
    id: evId,
    day: world.day,
    phase,
    minuteOfDay: Math.round(world.minuteOfDay),
    kind: 'shared_activity',
    actors: [def.hostId],
    summary: composed.eventSummary,
    summaryTag: def.npcMemoryTag,
  });

  // Archive invitation as completed, clear occupancy & activeActivity (capped history)
  const prevInvState = nextWorld.invitations ?? {
    active: null,
    history: [],
    lastOfferDayByHost: {},
  };
  const nextHistory = [
    ...prevInvState.history,
    {
      invitationId: active.id,
      hostId: active.hostId,
      activityId: active.activityId,
      day: world.day,
      outcome: 'completed' as const,
    },
  ].slice(-12);

  // Update host runtime emotion warmly so facial expression matches upon exiting
  const nextNpcRuntime = nextWorld.npcRuntime?.[def.hostId]
    ? {
        ...nextWorld.npcRuntime,
        [def.hostId]: {
          ...nextWorld.npcRuntime[def.hostId],
          emotion: 'happy' as const,
          emotionIntensity: 0.85,
          emotionUntilMinute: world.minuteOfDay + 90,
        },
      }
    : nextWorld.npcRuntime;

  const prevKnown = nextWorld.teaching?.known ?? [];
  const knowledgeToGrant =
    typeof def.knowledgeGranted === 'string' &&
    def.knowledgeGranted.length > 0 &&
    !prevKnown.includes(def.knowledgeGranted)
      ? def.knowledgeGranted
      : undefined;
  const nextTeaching: TeachingState = knowledgeToGrant
    ? { known: [...prevKnown, knowledgeToGrant] }
    : { known: [...prevKnown] };

  // Stage 2 / WS4: the completion row (mem_lr_*/mem_inv_* family) is
  // chronicle-classified — it routes through the shared append helper so the
  // narrative row survives journal eviction alongside the flag marker.
  const completionAppend = appendJournalMemoryRow(nextWorld, memoryRecord);
  nextWorld = {
    ...nextWorld,
    memories: completionAppend.memories,
    chronicle: completionAppend.chronicle,
    // Stage 2 LR-EXP-01: eviction-immune per-activity completion marker written
    // inside the completion commit, alongside the memory row. Permanent (never
    // day-scoped GC'd); bounded by the closed SHARED_ACTIVITIES registry.
    sideFlags: {
      ...(nextWorld.sideFlags ?? {}),
      [`lrCompleted_${def.id}`]: true,
    },
    npcMemories: nextNpcMemories,
    worldEvents: nextEvents,
    npcRuntime: nextNpcRuntime,
    teaching: nextTeaching,
    invitations: {
      ...prevInvState,
      active: null,
      history: nextHistory,
    },
    occupancy: null,
    activeActivity: null,
  };

  return {
    ok: true,
    world: nextWorld,
    toast: `Memory saved: ${def.memoryTitle}`,
    memoryUnlockedTitle: def.memoryTitle,
  };
}
