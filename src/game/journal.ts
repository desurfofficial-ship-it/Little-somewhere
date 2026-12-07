import {
  composeEnvironmentState,
  getWeatherLabel,
} from './environment';
import {
  getEmotionLabel,
  getHeartLevel,
  getRelationshipTier,
  getRelationshipTierLabel,
  moodToEmotion,
} from './relationships';
import {
  RESIDENTS,
  RESIDENT_ORDER,
  formatClock,
  getResidentScheduleSlot,
  getTimePhase,
} from './residents';
import { getResidentAvailableQuestCue } from './narrative';
import { PERSONAL_ITEMS, PERSONAL_ITEM_MAP, HEARTH_RECIPES, getOwnedKeepsakeItems, recipeFirstCookedKey } from './inventory';
import { PHOTO_SUBJECTS } from './photography';
import { FISH_SPECIES_IDS } from './fishing';
import { journalMemoryUnion, countJournalMemoriesByPrefix, yearOfDay } from './chronicle';
import { EXPLORATION_DISCOVERIES } from './exploration';
import { KNOWN_KNOWLEDGE_IDS, getSharedActivityDef } from './activities';
import {
  EmergentStoryKind,
  deriveEmergentStorySeeds,
  deriveResidentBondLines,
  deriveResidentChapter,
} from './emergentStories';
import { isInvitationLive } from './invitations';
import { derivePursuitLine } from './residentPursuits';
import { getResidentGroupIds } from './perceptions';
import { describePlacedFlower } from './cottage';
import { createInitialGreenhouseState, summarizeGreenhousePlots } from './greenhouse';
import { createInitialBakeryState, getBakeForDay } from './bakery';
import { createInitialNookState, getFeaturedBookForDay } from './bookNook';
import { createInitialCopperwheelState, getProjectForDay } from './copperwheel';
import { createInitialWoodshopState, getWorkshopPieceForDay } from './woodshop';
import {
  STORYLINES,
  getActiveStorylineCue,
  getStorylineProgress,
  isStorylineOnCooldown,
  projectStorylineForJournal,
} from './storylines';
import {
  EverydayPracticeId,
  deriveEverydayPracticeProfile,
  formatTouchedTodayLine,
} from './everyday';
import { getCommunityProjectsView } from './community';
import { deriveResidentNeeds } from './residentNeeds';
import { getDecorSummary } from './decorating';
import {
  VILLAGE_STAMPS,
  countCollectedStamps,
  countSentPostcards,
  derivePostalDeskView,
} from './mail';
import { deriveSeasonalJournalInfo, getTodayFestival, getFestivalYear, hasAttendedFestivalInYear, SEASONAL_FESTIVALS } from './seasonalRotation';
import {
  EnvironmentalState,
  JournalMemory,
  NpcMemoryEntry,
  YearAlmanacSummary,
  PersonalItemId,
  RelationshipTier,
  ResidentId,
  StorylineStatus,
  TimePhase,
  WorldEventRecord,
  WorldState,
} from './types';

export const JOURNAL_READ_STORAGE_KEY = 'little_somewhere_journal_read_v1';

/**
 * Bounded size of the journal read-key cache, enforced symmetrically on the
 * write path (saveJournalReadKeys) and the load path (loadJournalReadKeys).
 * See systemic-reliability doc 03 §1 J-4 / SR-13.
 */
export const JOURNAL_READ_KEYS_CAP = 240;

export type JournalTabId = 'stories' | 'memories' | 'people' | 'discoveries';

export interface JournalMemoryItem {
  id: string;
  entryKey: string;
  title: string;
  summary: string;
  day: number;
  phase: TimePhase;
  phaseLabel: string;
  residentId?: ResidentId;
  residentName?: string;
  isLegacySide: boolean;
  /**
   * Stage 3 ride-along D-4 (validation §9 #7): true when this row lives in the
   * durable milestone chronicle (survives everyday-journal eviction). Read-side
   * only; lets the Memories tab render a subtle milestone marker without
   * exposing container internals.
   */
  isMilestone: boolean;
  isNew: boolean;
}

export interface JournalMainStoryStep {
  id: string;
  entryKey: string;
  title: string;
  status: 'ongoing' | 'completed';
  detailText: string;
  isNew: boolean;
}

export interface JournalStorylineCard {
  id: string;
  entryKey: string;
  title: string;
  subtitle: string;
  category: 'personal_story' | 'interconnected_conflict';
  status: Extract<StorylineStatus, 'active' | 'completed'>;
  stage: number;
  totalStages: number;
  stageTitle: string;
  detailText: string;
  outcomeLabel?: string;
  involvedNames: string[];
  cooldownText?: string;
  notes: string[];
  startedDay?: number;
  completedDay?: number;
  isNew: boolean;
}

export interface JournalNpcNote {
  entryKey: string;
  eventId: string;
  text: string;
  certaintyKind: 'direct' | 'secondhand' | 'rumor';
  certaintyLabel: string;
  learnedDay: number;
  valence: NpcMemoryEntry['valence'];
  isNew: boolean;
}

export interface JournalPersonCard {
  id: ResidentId;
  entryKey: string;
  name: string;
  coatColor: string;
  met: boolean;
  roleLabel: string;
  placeLabel: string;
  personality?: string;
  trust: number;
  tier?: RelationshipTier;
  tierLabel?: string;
  emotionLabel?: string;
  reliabilityLabel?: string;
  cueKind: 'story' | 'ready' | 'none';
  cueTitle?: string;
  /**
   * Social Foundation SF-3: one derived lived-experience line (bridging
   * awareness, shared tradition, keepsake owed, observable feeling, early
   * acquaintance). Absent when nothing has been lived worth recording —
   * derive-only, never persisted, knowledge-boundary-safe.
   */
  chapter?: string;
  knownNotes: JournalNpcNote[];
  discoveredConnections: string[];
  /**
   * Social Foundation SF-3: up to two knowledge-gated, presentation-ready
   * resident-to-resident bond lines derived from the authoritative
   * `world.npcRelations` web (via `getNotableNpcBonds`). Derive-only, never
   * persisted; empty when no bond is both real and player-known — the card
   * renders nothing rather than inventing social history.
   */
  bondLines: string[];
  /**
   * Stage 2 / WS5: the durable biography line — up to six sanitized,
   * long-term interaction tags that SURVIVE the 18-day memory TTL and the
   * 14-slot buffer (world.npcBiographies). Display/identity-only: the string
   * is composed for the People card; biographies never feed scoring, gates,
   * gossip, or RNG. Absent/empty when nothing durable has been folded yet.
   */
  biographyLine?: string;
  /**
   * Stage 4 WP-A: the derived pursuit line — the resident's CURRENT authored
   * pursuit stage label (residentPursuits, v15). Qualitative, season-neutral,
   * never numeric (Pillar 6). Derive-only, never persisted UI state; shown
   * for met residents so a returning player can see what changed in Year 2+.
   */
  pursuitLine?: string;
  /**
   * Living Depth WP-gamma: the derive-only social-circle line — the label of
   * the first emergent circle the resident currently belongs to
   * (world.npcSocialGroups, re-derived each day seam from mutual-confidant
   * cliques). Display-only, never persisted UI state; absent when the
   * resident is in no circle yet, so the card renders nothing rather than
   * inventing social history.
   */
  circleLine?: string;
  isNew: boolean;
}

export interface JournalDiscoveryLandmark {
  id: string;
  entryKey: string;
  name: string;
  statusKind: 'transformed' | 'active' | 'quiet';
  statusLabel: string;
  summary: string;
  isNew: boolean;
}

export interface JournalLaneMoment {
  id: string;
  entryKey: string;
  day: number;
  phaseLabel: string;
  summary: string;
  isNew: boolean;
}

export interface JournalHomeSummary {
  placedFlowerLabel: string | null;
  vaseDescription: string;
  displayedKeepsakeLabels: string[];
  discoveredCount: number;
  totalItemCatalogCount: number;
  cottageRestCount: number;
  almanacReadToday: boolean;
  /** Pass 11: count of first-time tea-table ritual memories (`mem_teatable_*`). */
  homeRitualCount: number;
  decorCustomizedCount: number;
  decorTotalSlots: number;
  decorHarmonyLabel: string;
}

/**
 * Everyday Gameplay GA-3 — one row of the 'Daily Practices' journal card:
 * a practice's label, its lifetime count (derived from existing persisted
 * counters), its current cozy tier title, and that tier's authored reflection
 * note (GA-D7: the card consumes the derive-only profile; nothing extra is
 * persisted or computed here).
 */
export interface JournalPracticeLine {
  id: EverydayPracticeId;
  label: string;
  count: number;
  tierLabel: string;
  tierNote: string;
}

/**
 * Everyday Gameplay GA-3 — the 'Daily Practices' card, built derive-only from
 * `deriveEverydayPracticeProfile` (zero new persisted state, never throws).
 * `keeperTitle` headlines the card; `touchedTodayLine` closes it with the
 * gentle "worth returning to tomorrow" note.
 */
export interface JournalPracticeCard {
  keeperTitle: string;
  practices: JournalPracticeLine[];
  touchedToday: EverydayPracticeId[];
  touchedTodayLine: string;
}

/**
 * Everyday Gameplay GA-1 — the community contribution shelves card, built
 * derive-only from `getCommunityProjectsView` (no new persisted state).
 */
export interface JournalCommunityLine {
  projectId: string;
  title: string;
  venueLabel: string;
  contributed: number;
  goal: number;
  completed: boolean;
}

export interface JournalCommunityCard {
  lines: JournalCommunityLine[];
  headline: string;
}

export interface JournalActiveInvitation {
  id: string;
  hostId: ResidentId;
  hostName: string;
  title: string;
  locationLabel: string;
  status: 'offered' | 'accepted';
  windowLabel: string;
}

export interface JournalEmergentThread {
  id: string;
  entryKey: string;
  kind: EmergentStoryKind;
  kindLabel: string;
  title: string;
  summary: string;
  residentIds: ResidentId[];
  residentNames: string[];
  isNew: boolean;
}

export interface JournalNextHint {
  kind: 'invitation' | 'storyline' | 'need' | 'festival';
  label: string;
  detail?: string;
  tab: JournalTabId;
}

export interface JournalCollectionRow {
  label: string;
  found: number;
  total: number;
}

/**
 * Gameplay Evolution extension: a "Today's Needs" card for the Journal Stories tab.
 * Shows which residents need what today, derived from the residentNeeds module.
 * Reflective — helps the player remember who asked for what, not an obligation tracker.
 */
export interface JournalNeedLine {
  residentId: ResidentId;
  residentName: string;
  itemId: string;
  itemLabel: string;
  reason: string;
  fulfilled: boolean;
}

export interface JournalNeedsCard {
  lines: JournalNeedLine[];
  headline: string;
}

export interface JournalCollections {
  rows: JournalCollectionRow[];
}

export interface PocketJournalView {
  day: number;
  phase: TimePhase;
  phaseLabel: string;
  seasonLabel: string;
  dayOfSeason: number;
  year: number;
  weatherLabel: string;
  tomorrowForecastLabel: string;
  memories: JournalMemoryItem[];
  mainStoryTitle: string;
  mainStorySteps: JournalMainStoryStep[];
  activeInvitation: JournalActiveInvitation | null;
  activeStorylines: JournalStorylineCard[];
  emergentThreads: JournalEmergentThread[];
  completedStorylines: JournalStorylineCard[];
  people: JournalPersonCard[];
  landmarks: JournalDiscoveryLandmark[];
  laneMoments: JournalLaneMoment[];
  homeSummary: JournalHomeSummary;
  /** Everyday Gameplay GA-3 — derive-only participation & discovery summary card. */
  dailyPractices: JournalPracticeCard;
  communityProjects: JournalCommunityCard;
  collections: JournalCollections;
  /** Stage 3 (validation §9 #1): the Almanac's read-side — Year in Review card. */
  yearInReview: JournalYearInReview | null;
  /** Gameplay Evolution: today's resident needs (derive-only). */
  needs: JournalNeedsCard;
  /** Seasonal Rotation (C-04): seasonal gameplay info for the Discoveries tab. */
  seasonalInfo: import('./seasonalRotation').SeasonalJournalInfo;
  noticeboardFlyerCount: number;
  greenhouseStage: number;
  plantersBloomed: number;
  newCounts: Record<JournalTabId, number>;
  tabEntryKeys: Record<JournalTabId, string[]>;
}

export function loadJournalReadKeys(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return new Set<string>();
    }
    const raw = window.localStorage.getItem(JOURNAL_READ_STORAGE_KEY);
    if (!raw) return new Set<string>();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    // Load-path cap mirrors the write-path cap in saveJournalReadKeys so a
    // hand-edited over-cap payload cannot smuggle unbounded read history into
    // runtime (systemic-reliability doc 03 §1 J-4 / SR-13).
    return new Set(
      parsed
        .filter((item): item is string => typeof item === 'string')
        .slice(-JOURNAL_READ_KEYS_CAP),
    );
  } catch {
    return new Set<string>();
  }
}

export function saveJournalReadKeys(keys: ReadonlySet<string>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const bounded = Array.from(keys).slice(-JOURNAL_READ_KEYS_CAP);
    window.localStorage.setItem(JOURNAL_READ_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage write failures in private mode or quota-limited environments
  }
}

export function formatTimePhaseLabel(phase: TimePhase): string {
  switch (phase) {
    case 'morning':
      return 'Morning';
    case 'afternoon':
      return 'Afternoon';
    case 'golden':
      return 'Golden Hour';
    case 'dusk':
      return 'Lantern Dusk';
  }
}

export function getReliabilityLabel(reliability: number): string {
  if (reliability >= 75) return 'Deeply trusted';
  if (reliability >= 50) return 'Steady friend';
  if (reliability >= 25) return 'Warming up';
  if (reliability >= 15) return 'Still cautious';
  return 'Guarded lately';
}

/**
 * Enforces the player-knowledge boundary on subjective NPC memories.
 * Never exposes unmentioned NPC-to-NPC gossip, unmentioned witness observations,
 * or private NPC memories that the player did not directly participate in or hear.
 */
export function isNpcMemoryKnownToPlayer(entry: NpcMemoryEntry): boolean {
  if (entry.mentionedToPlayer) return true;
  if (entry.sourceKind === 'player_told') return true;
  if (entry.sourceKind === 'participant' && entry.subjectPlayer) return true;
  return false;
}

function formatSubjectList(
  speakerId: ResidentId,
  subjectResidents: ResidentId[],
): string {
  const others = subjectResidents
    .filter((id) => id !== speakerId && Boolean(RESIDENTS[id]))
    .map((id) => RESIDENTS[id].name);
  if (others.length === 0) return '';
  if (others.length === 1) return others[0];
  if (others.length === 2) return `${others[0]} and ${others[1]}`;
  return `${others.slice(0, -1).join(', ')}, and ${others[others.length - 1]}`;
}

function describeNpcMemoryTopic(
  residentId: ResidentId,
  entry: NpcMemoryEntry,
): string {
  const selfName = RESIDENTS[residentId]?.name ?? residentId;
  const personalItemLabel = entry.detail?.personalItemId
    ? PERSONAL_ITEM_MAP[entry.detail.personalItemId]?.label
    : undefined;
  const itemText =
    personalItemLabel ??
    (entry.detail?.itemId ? entry.detail.itemId.replace(/_/g, ' ') : 'a keepsake');
  const placeText = entry.detail?.placeName ?? 'the neighborhood';
  const others = formatSubjectList(residentId, entry.subjectResidents);
  const targetTierLabel = entry.detail?.targetTier
    ? getRelationshipTierLabel(entry.detail.targetTier)
    : undefined;

  switch (entry.tag) {
    case 'player_gift':
      return entry.provenance === 'firsthand'
        ? `You carried ${itemText} over to ${selfName} near ${placeText}.`
        : `you carried ${itemText} over to ${others || selfName}`;
    case 'player_help_observed':
      return `you dropped off ${itemText}${others ? ` for ${others}` : ''} near ${placeText}`;
    case 'player_blunt':
      return entry.provenance === 'firsthand'
        ? `An earlier remark felt too blunt near ${placeText}.`
        : `a tense exchange happened near ${placeText}`;
    case 'player_blunt_observed':
      return `there was a blunt moment${others ? ` involving ${others}` : ''} near ${placeText}`;
    case 'player_amends':
      return entry.provenance === 'firsthand'
        ? `You apologized sincerely and cleared the air.`
        : `you cleared the air after an earlier misunderstanding`;
    case 'player_bond_friendly':
    case 'player_bond_close':
    case 'player_bond_kindred':
      if (entry.provenance === 'firsthand') {
        return `Your friendship grew into ${targetTierLabel ?? 'a warmer bond'}.`;
      }
      return `${others || selfName} spoke warmly of becoming ${targetTierLabel?.toLowerCase() ?? 'good friends'} with you`;
    case 'bell_mystery':
      return entry.provenance === 'firsthand'
        ? `Shared the story of the silent gazebo bell.`
        : `folks were piecing together why the gazebo bell fell silent`;
    case 'gazebo_ivy':
      return `the creeping ivy was cleared from the gazebo rafters`;
    case 'fountain_fixed':
      return `the old plaza stone fountain is pouring clear water again`;
    case 'moon_petals':
      return `moon-petal blooms opened along the cottage planters`;
    case 'postcard_delivered':
      return `Nora’s coastal postcard finally reached home`;
    case 'chamomile_tea':
      return `Sora brewed calming chamomile-pear tea for the lane`;
    case 'brass_clapper':
      return `the gazebo bell’s missing brass clapper turned up`;
    case 'bell_restored':
      return `the Old Bell Gazebo was restored over the square`;
    case 'bell_ring':
      return `the restored brass bell rang out over the square`;
    case 'bell_chime':
      return `the restored gazebo bell echoed softly across the rooftops`;
    case 'fountain_wish':
      return `a lucky copper coin chimed into the stone fountain`;
    case 'pond_skip':
      return `a flat river pebble skipped across Mirror Pond`;
    case 'gazebo_rift':
      return `an old disagreement lingered between Clara and Arthur over the gazebo`;
    case 'clara_arthur_reconciled':
      return `Clara and Arthur set old pride aside beside the restored gazebo`;
    case 'zine_draft_started':
      return `Pip started gathering chalk tales for Willow Lane Zine Issue #1`;
    case 'zine_contributor_art':
      return `Toby lent pond-and-lantern watercolors for the zine`;
    case 'zine_contributor_recipe':
      return `Clara offered rosemary crust notes for the zine`;
    case 'zine_published':
      return `Pip and Nora stitched Issue #1 of Willow Lane Zine`;
    case 'herb_harvest':
      return `Mina clipped fresh lemon-thyme for Clara’s stone oven`;
    case 'loaf_pairing_plaza':
      return `Sora suggested sharing lemon-thyme loaves at the plaza benches`;
    case 'loaf_pairing_basket':
      return `Sora paired chamomile-pear tea with Clara’s herb loaf for the greenhouse`;
    case 'herb_loaf_shared':
      return `warm lemon-thyme sourdough loaves made the rounds on the lane`;
    case 'pond_stand_requested':
      return `Sora needed a steady music stand beside Mirror Pond`;
    case 'pond_stand_wind_sketch':
      return `Toby sketched the pond gusts to help brace Sora’s music stand`;
    case 'pond_stand_clef_sketch':
      return `Toby sketched a treble clef carving for Sora’s music stand`;
    case 'pond_stand_built':
      return `Barnaby finished a cedar music stand for Sora’s afternoon violin etudes`;
    case 'watch_drift_shared':
      return `Jun worried about his drifting brass pocket watch`;
    case 'watch_ledger_trimmed':
      return `Nora trimmed extra stops from Jun’s morning mail ledger`;
    case 'watch_patient_pace':
      return `Nora reassured Jun to take his morning mail route calmly`;
    case 'watch_tuned':
      return `Arthur oiled and balanced Jun’s brass pocket watch`;
    case 'lantern_debate':
    case 'lantern_debate_blunt':
      return `neighbors weighed Barnaby’s pier lamps against Mirror Pond’s firefly dusk`;
    case 'lantern_trial_compromise':
    case 'lantern_trial_space':
    case 'lantern_trial_heated':
      return `Barnaby tested how evening lanterns felt along Mirror Pond`;
    case 'lanterns_resolved_compromise':
    case 'lanterns_resolved_space':
    case 'lanterns_resolved_harmony':
      return `neighbors settled how lanterns and dusk fireflies share Mirror Pond`;
    case 'orchard_gathering_started':
      return `Rowan began planning an orchard tasting table beneath the crabapple boughs`;
    case 'orchard_tart_planned':
      return `Clara pledged spiced Fern Hollow crabapple tarts for the orchard tasting table`;
    case 'orchard_picnic_planned':
      return `Mina prepared chamomile and wild skep honey for the orchard picnic`;
    case 'orchard_gathering_hosted':
      return `Rowan, Clara, and Mina hung marigold lanterns over the Fern Hollow tasting table`;
    case 'shared_featured_reading':
      return entry.provenance === 'firsthand'
        ? `Shared today’s featured book together inside Linden Book Nook.`
        : `you and ${selfName} shared a quiet featured book inside Linden Book Nook`;
    default:
      return entry.tag.replace(/_/g, ' ');
  }
}

export function formatNpcMemoryForPlayer(
  residentId: ResidentId,
  entry: NpcMemoryEntry,
  seenKeys: ReadonlySet<string>,
): JournalNpcNote {
  const fromName = entry.fromResidentId ? RESIDENTS[entry.fromResidentId]?.name : undefined;
  const topicPhrase = describeNpcMemoryTopic(residentId, entry);
  const entryKey = `npc_${residentId}_${entry.eventId}_${entry.provenance}`;
  const isNew = !seenKeys.has(entryKey);

  // Rumors & distorted memories MUST preserve uncertainty and never appear as confirmed fact
  if (entry.provenance === 'rumor' || entry.distorted) {
    const sourceClause = fromName ? ` via ${fromName}` : '';
    let uncertaintySuffix = '';
    if (entry.distortionFlavor === 'uncertain') {
      uncertaintySuffix = ' (details sounded hazy)';
    } else if (entry.distortionFlavor === 'exaggerated') {
      uncertaintySuffix = ' (story may be overstated)';
    } else if (entry.distortionFlavor === 'misattributed_motive') {
      uncertaintySuffix = ' (intentions sounded tangled in retelling)';
    } else if (entry.distortionFlavor === 'softened') {
      uncertaintySuffix = ' (passed along gently, details unverified)';
    }

    const normalizedPhrase =
      topicPhrase.endsWith('.') ? topicPhrase.slice(0, -1) : topicPhrase;
    const lowerLead =
      normalizedPhrase.charAt(0).toLowerCase() + normalizedPhrase.slice(1);

    return {
      entryKey,
      eventId: entry.eventId,
      text: `Word going around${sourceClause} suggests ${lowerLead}${uncertaintySuffix}.`,
      certaintyKind: 'rumor',
      certaintyLabel: 'Unconfirmed rumor',
      learnedDay: entry.learnedDay,
      valence: entry.valence,
      isNew,
    };
  }

  if (entry.provenance === 'secondhand') {
    const sourceClause = fromName ? ` from ${fromName}` : ' along the lane';
    const normalizedPhrase =
      topicPhrase.endsWith('.') ? topicPhrase.slice(0, -1) : topicPhrase;
    const lowerLead =
      normalizedPhrase.charAt(0).toLowerCase() + normalizedPhrase.slice(1);

    return {
      entryKey,
      eventId: entry.eventId,
      text: `Heard${sourceClause} that ${lowerLead}.`,
      certaintyKind: 'secondhand',
      certaintyLabel: 'Secondhand word',
      learnedDay: entry.learnedDay,
      valence: entry.valence,
      isNew,
    };
  }

  const directText = topicPhrase.endsWith('.')
    ? topicPhrase
    : `${topicPhrase.charAt(0).toUpperCase()}${topicPhrase.slice(1)}.`;

  return {
    entryKey,
    eventId: entry.eventId,
    text: directText,
    certaintyKind: 'direct',
    certaintyLabel:
      entry.sourceKind === 'player_told'
        ? 'Shared by you'
        : entry.sourceKind === 'witness'
        ? 'Mentioned observing'
        : 'Shared together',
    learnedDay: entry.learnedDay,
    valence: entry.valence,
    isNew,
  };
}

function buildMainStorySteps(
  world: WorldState,
  seenKeys: ReadonlySet<string>,
): JournalMainStoryStep[] {
  const f = world.flags;
  const steps: JournalMainStoryStep[] = [];

  // Before hearing the mystery, only surface the visible plaza observation — never spoil later acts
  if (!f.heardBellMystery) {
    const entryKey = 'main_gazebo_mystery_open';
    steps.push({
      id: 'mystery',
      entryKey,
      title: 'The Silent Gazebo Bell',
      status: 'ongoing',
      detailText:
        'Thick ivy wraps the gazebo spire in the plaza. Ask Pip in the square or Nora at Linden Book Nook what quieted the bell.',
      isNew: !seenKeys.has(entryKey),
    });
    return steps;
  }

  const rawSteps: Array<{
    id: string;
    title: string;
    done: boolean;
    ongoingText: string;
    doneText: string;
  }> = [
    {
      id: 'mystery',
      title: 'The Silent Gazebo Bell',
      done: true,
      ongoingText: '',
      doneText: 'Learned how the old brass bell fell quiet years ago.',
    },
    {
      id: 'ivy',
      title: 'Clear the Gazebo Rafters',
      done: f.clearedGazeboIvy,
      ongoingText: 'Ask Barnaby at Pinecone Woodshop about borrowing his cedar ladder.',
      doneText: 'Cleared the creeping ivy from the gazebo beams with Barnaby’s cedar ladder.',
    },
    {
      id: 'clapper',
      title: 'Recover the Brass Clapper',
      done: f.foundBrassClapper,
      ongoingText: 'Follow Toby’s clue near the Hollow Oak root by Mirror Pond.',
      doneText: 'Recovered the polished brass clapper from the mossy Hollow Oak root.',
    },
    {
      id: 'bridge',
      title: 'Soften Old Silences',
      done: f.deliveredPostcard || f.brewedChamomileTea || f.claraArthurReconciled,
      ongoingText:
        'Help Jun deliver Nora’s coastal postcard, or ask Sora for chamomile-pear tea.',
      doneText: f.claraArthurReconciled
        ? 'Clara and Arthur laid old silence aside together in the square.'
        : 'Carried a quiet olive branch that softened the space between old friends.',
    },
    {
      id: 'bell',
      title: 'Ring the Restored Bell Together',
      done: f.bellRestored,
      ongoingText:
        'Bring word of the clapper and clear rafters to Arthur at Copperwheel Cottage.',
      doneText: 'The brass bell hangs restored above Willow Step Lane.',
    },
  ];

  for (const s of rawSteps) {
    const status: JournalMainStoryStep['status'] = s.done ? 'completed' : 'ongoing';
    const entryKey = `main_gazebo_${s.id}_${status}`;
    steps.push({
      id: s.id,
      entryKey,
      title: s.title,
      status,
      detailText: s.done ? s.doneText : s.ongoingText,
      isNew: !seenKeys.has(entryKey),
    });
  }

  return steps;
}

function buildStorylinesProjection(
  world: WorldState,
  seenKeys: ReadonlySet<string>,
): {
  activeStorylines: JournalStorylineCard[];
  completedStorylines: JournalStorylineCard[];
} {
  const activeStorylines: JournalStorylineCard[] = [];
  const completedStorylines: JournalStorylineCard[] = [];
  const seenIds = new Set<string>();

  for (const def of STORYLINES) {
    if (seenIds.has(def.id)) continue;
    seenIds.add(def.id);

    const progress = getStorylineProgress(world, def.id);
    // Strict player-knowledge boundary: never expose undiscovered ('locked' or stage-0 'available') storylines
    if (progress.status !== 'active' && progress.status !== 'completed' && progress.stage <= 0) {
      continue;
    }

    const status: 'active' | 'completed' =
      progress.status === 'completed' ? 'completed' : 'active';
    const projection = projectStorylineForJournal(def, progress);
    const entryKey = `story_${def.id}_s${progress.stage}_${status}`;
    const onCooldown =
      status === 'active' && isStorylineOnCooldown(progress, world.day);

    const card: JournalStorylineCard = {
      id: def.id,
      entryKey,
      title: projection.title,
      subtitle: projection.subtitle,
      category: projection.category,
      status,
      stage: projection.stage,
      totalStages: projection.totalStages,
      stageTitle: projection.stageTitle,
      detailText: projection.hintText,
      // Never leak an outcome label before the storyline actually completes
      ...(status === 'completed' && projection.outcomeLabel
        ? { outcomeLabel: projection.outcomeLabel }
        : {}),
      involvedNames: projection.involvedResidents
        .filter((rid) => Boolean(RESIDENTS[rid]))
        .map((rid) => RESIDENTS[rid].name),
      ...(onCooldown && progress.cooldownUntilDay !== undefined
        ? {
            cooldownText: `Settling overnight — check back on Day ${progress.cooldownUntilDay}.`,
          }
        : {}),
      notes: projection.notes,
      ...(progress.startedDay !== undefined ? { startedDay: progress.startedDay } : {}),
      ...(progress.completedDay !== undefined ? { completedDay: progress.completedDay } : {}),
      isNew: !seenKeys.has(entryKey),
    };

    if (status === 'completed') {
      completedStorylines.push(card);
    } else {
      activeStorylines.push(card);
    }
  }

  return { activeStorylines, completedStorylines };
}

function formatEmergentSeedKindLabel(kind: EmergentStoryKind): string {
  switch (kind) {
    case 'open_visit':
      return 'Open invitation';
    case 'rift_bridging':
      return 'Between neighbors';
    case 'shared_tradition':
      return 'Shared rhythm';
    case 'quiet_feeling':
      return 'On the lane';
    case 'thank_you_owed':
      return 'Kind thought';
    case 'first_steps':
      return 'New acquaintance';
    case 'community_pulse':
      return 'Around the square';
  }
}

function buildEmergentThreads(
  world: WorldState,
  seenKeys: ReadonlySet<string>,
): JournalEmergentThread[] {
  return deriveEmergentStorySeeds(world).map((seed) => {
    const entryKey = `emergent_${seed.id}`;
    return {
      id: seed.id,
      entryKey,
      kind: seed.kind,
      kindLabel: formatEmergentSeedKindLabel(seed.kind),
      title: seed.title,
      summary: seed.summary,
      residentIds: seed.residentIds,
      residentNames: seed.residentIds
        .filter((rid) => Boolean(RESIDENTS[rid]))
        .map((rid) => RESIDENTS[rid].name),
      isNew: !seenKeys.has(entryKey),
    };
  });
}

function buildMemoriesList(
  world: WorldState,
  memories: readonly JournalMemory[],
  seenKeys: ReadonlySet<string>,
): JournalMemoryItem[] {
  // Stage 3 D-4: one O(chronicle) pass per journal build (drawer-open cadence,
  // never per frame) so milestone rows can carry their durable marker.
  const chronicleIds = new Set(world.chronicle.map((row) => row.id));
  return memories.map((mem) => {
    const entryKey = `mem_${mem.id}`;
    const residentName =
      mem.residentId && RESIDENTS[mem.residentId]
        ? RESIDENTS[mem.residentId].name
        : undefined;
    return {
      id: mem.id,
      entryKey,
      title: mem.title,
      summary: mem.summary,
      day: mem.day,
      phase: mem.phase,
      phaseLabel: formatTimePhaseLabel(mem.phase),
      ...(mem.residentId ? { residentId: mem.residentId } : {}),
      ...(residentName ? { residentName } : {}),
      isLegacySide: mem.id.startsWith('mem_side_'),
      isMilestone: chronicleIds.has(mem.id),
      isNew: !seenKeys.has(entryKey),
    };
  });
}

function collectDiscoveredConnections(
  residentId: ResidentId,
  world: WorldState,
  activeAndCompletedStorylines: readonly JournalStorylineCard[],
): string[] {
  const names = new Set<string>();

  // 1. Co-participants in discovered (active or completed) storylines
  for (const def of STORYLINES) {
    const isDiscovered = activeAndCompletedStorylines.some((c) => c.id === def.id);
    if (!isDiscovered) continue;
    if (!def.leadResidents.includes(residentId)) continue;
    for (const otherId of def.leadResidents) {
      if (otherId !== residentId && RESIDENTS[otherId]) {
        names.add(RESIDENTS[otherId].name);
      }
    }
  }

  // 2. Discovered Clara & Arthur tie (only once player hears the bell mystery or reconciles them)
  if (
    (world.flags.heardBellMystery || world.flags.claraArthurReconciled) &&
    (residentId === 'clara' || residentId === 'arthur')
  ) {
    const other = residentId === 'clara' ? 'arthur' : 'clara';
    if (RESIDENTS[other]) names.add(RESIDENTS[other].name);
  }

  // 3. Residents explicitly named in player-known memories shared by this resident
  const npcMems = world.npcMemories?.[residentId] ?? [];
  for (const m of npcMems) {
    if (!isNpcMemoryKnownToPlayer(m)) continue;
    for (const subj of m.subjectResidents) {
      if (subj !== residentId && RESIDENTS[subj]) {
        names.add(RESIDENTS[subj].name);
      }
    }
    if (m.fromResidentId && m.fromResidentId !== residentId && RESIDENTS[m.fromResidentId]) {
      names.add(RESIDENTS[m.fromResidentId].name);
    }
  }

  return Array.from(names);
}

function buildPeopleList(
  world: WorldState,
  phase: TimePhase,
  env: EnvironmentalState,
  discoveredStorylines: readonly JournalStorylineCard[],
  seenKeys: ReadonlySet<string>,
): JournalPersonCard[] {
  return RESIDENT_ORDER.map((id) => {
    const def = RESIDENTS[id];
    const prog = world.residents[id];
    const runtime = world.npcRuntime?.[id];
    const rel = world.playerRelations?.[id];
    const slot = getResidentScheduleSlot(id, phase, env.reconciledTogether, world.season);

    if (!prog.met) {
      const starterCue = id === 'pip' && !world.flags.heardBellMystery ? 'story' : 'none';
      const entryKey = `person_unmet_${id}`;
      return {
        id,
        entryKey,
        name: def.name,
        coatColor: def.appearance.coatColor,
        met: false,
        roleLabel: 'New face along the lane',
        placeLabel: 'Seen around Willow Step Lane',
        trust: 0,
        cueKind: starterCue,
        ...(starterCue === 'story' ? { cueTitle: 'Looking to chat in the square' } : {}),
        knownNotes: [],
        discoveredConnections: [],
        bondLines: [],
        isNew: false,
      };
    }

    const affinity = rel?.affinity ?? prog.trust * 20;
    const trust = rel ? getHeartLevel(affinity) : prog.trust;
    const tier = getRelationshipTier(affinity);
    const tierLabel = getRelationshipTierLabel(tier);
    const emotion = runtime?.emotion ?? rel?.lastEmotion ?? moodToEmotion(prog.mood);
    const emotionLabel = getEmotionLabel(emotion);
    const reliabilityLabel = getReliabilityLabel(rel?.reliability ?? 25);

    const mainCue = getResidentAvailableQuestCue(id, world);
    const activeStoryCue = getActiveStorylineCue(id, world);
    const cueKind: JournalPersonCard['cueKind'] =
      mainCue !== 'none' ? mainCue : activeStoryCue ? 'story' : 'none';
    const cueTitle =
      activeStoryCue?.title ??
      (mainCue === 'ready'
        ? 'Has something ready to share'
        : mainCue === 'story'
        ? 'Story waiting'
        : undefined);

    const npcList = world.npcMemories?.[id] ?? [];
    const knownNotes = npcList
      .filter(isNpcMemoryKnownToPlayer)
      .slice()
      .sort((a, b) => {
        if (b.learnedDay !== a.learnedDay) return b.learnedDay - a.learnedDay;
        return b.learnedMinute - a.learnedMinute;
      })
      .slice(0, 5)
      .map((entry) => formatNpcMemoryForPlayer(id, entry, seenKeys));

    const discoveredConnections = collectDiscoveredConnections(
      id,
      world,
      discoveredStorylines,
    );

    const entryKey = `person_met_${id}`;
    const hasNewNote = knownNotes.some((n) => n.isNew);
    const isNew = !seenKeys.has(entryKey) || hasNewNote;

    // Social Foundation SF-3: the derived lived-experience chapter line
    // (pure derivation; undefined when nothing worth recording).
    const chapter = deriveResidentChapter(world, id);
    // Social Foundation SF-3: knowledge-gated resident-to-resident bond
    // whispers (pure derivation; [] when no bond is real and player-known).
    const bondLines = deriveResidentBondLines(world, id);
    // Stage 2 / WS5: the durable biography line (display-only composition).
    const bio = world.npcBiographies?.[id];
    const biographyLine =
      bio && bio.notableTags.length > 0
        ? `You will remember: ${bio.notableTags.map((t) => t.replace(/_/g, ' ')).join(', ')}`
        : undefined;
    // Stage 4 WP-A: the derived pursuit line (A3) — the CURRENT authored
    // stage label, shown for met residents. Qualitative, season-neutral, no
    // numbers; derive-only so it can never drift from the registry.
    const pursuitLine = derivePursuitLine(world, id);
    // Living Depth WP-gamma: the social-circle line. The groups ledger has
    // been persisted since the NPC Intelligence merge but was readable by
    // nothing; this is its first player-facing surface (the pairing bias in
    // simulation.ts is the behavioral one). Degrades silently when empty.
    const circleGroupIds = getResidentGroupIds(world, id);
    const circleGroup =
      circleGroupIds.length > 0
        ? (world.npcSocialGroups ?? []).find((g) => g.id === circleGroupIds[0])
        : undefined;
    const circleLine = circleGroup ? `Part of ${circleGroup.label}` : undefined;

    return {
      id,
      entryKey,
      name: def.name,
      coatColor: def.appearance.coatColor,
      met: true,
      roleLabel: `${def.role} · ${def.homeName}`,
      placeLabel: runtime?.currentPlaceName ?? slot.placeName,
      personality: def.personality,
      trust,
      tier,
      tierLabel,
      emotionLabel,
      reliabilityLabel,
      cueKind,
      ...(cueTitle ? { cueTitle } : {}),
      ...(chapter ? { chapter } : {}),
      knownNotes,
      discoveredConnections,
      bondLines,
      ...(biographyLine ? { biographyLine } : {}),
      ...(pursuitLine ? { pursuitLine } : {}),
      ...(circleLine ? { circleLine } : {}),
      isNew,
    };
  });
}

function buildDiscoveriesSection(
  world: WorldState,
  composed: ReturnType<typeof composeEnvironmentState>,
  seenKeys: ReadonlySet<string>,
): {
  landmarks: JournalDiscoveryLandmark[];
  laneMoments: JournalLaneMoment[];
} {
  const env = composed.playerChanges;
  const wishes = Number(world.sideFlags?.fountainWishesCount ?? 0);
  const skips = Number(world.sideFlags?.pondPebblesSkipped ?? 0);
  const lettersRead = world.dailyLettersRead?.length ?? 0;

  // M3 Build 6: the player's own journal may reflect the greenhouse's shared-corner state directly
  // (the player has seen it); no NPC-knowledge surfaces here.
  const gh = world.greenhouseState ?? createInitialGreenhouseState();
  const greenhouseSummary = summarizeGreenhousePlots(gh);
  // M3 Build 7: the bakery kitchen row reads only the player-observed bakery state.
  const bkToday = world.bakeryState ?? createInitialBakeryState();
  const todayBake = getBakeForDay(world.day, world.season);
  // M3 Build 8: the book nook row reads only the player-observed nook state.
  const nkToday = world.nookState ?? createInitialNookState();
  const todayBook = getFeaturedBookForDay(world.day);
  // M3 Build 9: the Copperwheel row reads only the player-observed workshop state.
  const cwToday = world.copperwheelState ?? createInitialCopperwheelState();
  const todayProject = getProjectForDay(world.day);
  // Living Depth WP-α: the Pinecone Woodshop joins the landmark rows with the
  // same state-shaped live labels the other visitable rooms carry.
  const wsToday = world.woodshopState ?? createInitialWoodshopState();
  const todayPiece = getWorkshopPieceForDay(world.day);

  const landmarksRaw: Array<Omit<JournalDiscoveryLandmark, 'entryKey' | 'isNew'>> = [
    {
      id: 'willow_cottage',
      name: 'Willow Step Cottage & Mailbox',
      statusKind: world.mailboxUnread ? 'active' : 'transformed',
      statusLabel: world.mailboxUnread ? 'Unread mail' : 'Up to date',
      summary: `${lettersRead} neighborhood ${lettersRead === 1 ? 'letter' : 'letters'} read${world.mailboxUnread ? ' · a fresh note waits in the mailbox' : ''}.`,
    },
    {
      id: 'stone_fountain',
      name: 'Sunlit Stone Fountain',
      statusKind: env.fountainFlowing ? 'transformed' : 'quiet',
      statusLabel: env.fountainFlowing ? 'Flowing clearly' : 'Clogged valve',
      summary: env.fountainFlowing
        ? wishes > 0
          ? `Clear spring water arcs across the basin · ${wishes} lucky ${wishes === 1 ? 'coin' : 'coins'} glinting below.`
          : 'Clear spring water arcs through all four bronze spouts.'
        : 'Silt and fallen leaves still clog the old stone intake.',
    },
    {
      id: 'gazebo_bell',
      name: 'Old Bell Gazebo',
      statusKind: env.bellGleaming ? 'transformed' : env.ivyCleared ? 'active' : 'quiet',
      statusLabel: env.bellGleaming
        ? 'Restored & chiming'
        : env.ivyCleared
        ? 'Ivy cleared'
        : 'Ivy-wrapped',
      summary: env.bellGleaming
        ? world.bellRungCount > 0
          ? `Gleaming overhead · rung ${world.bellRungCount} ${world.bellRungCount === 1 ? 'time' : 'times'} across the square.`
          : 'Gleaming overhead and ready to chime across the square.'
        : env.ivyCleared
        ? 'Cedar rafters are clear of ivy; the bell still needs its clapper.'
        : 'Thick ivy curls around the cedar rafters.',
    },
    {
      id: 'mirror_pond',
      name: 'Mirror Pond & Cedar Bridge',
      statusKind: skips > 0 ? 'transformed' : 'active',
      statusLabel: skips > 0 ? `${skips} ${skips === 1 ? 'pebble' : 'pebbles'} skipped` : 'Calm water',
      summary: 'Arched cedar bridge over bright carp, lily pads, and reeds.',
    },
    {
      id: 'bakery_plaza',
      name: 'Hearth & Crumb & Plaza',
      statusKind: env.bakeryTablesOpen ? 'transformed' : 'quiet',
      statusLabel: env.bakeryTablesOpen ? 'Tables & lanterns open' : 'Quiet patio',
      summary: env.bakeryTablesOpen
        ? 'Sunlit café tables and festoon lanterns welcome neighbors into the lane.'
        : 'Warm sourdough aromas drift from the hearth window.',
    },
    {
      id: 'fern_hollow_orchard',
      name: 'Fern Hollow Orchard',
      statusKind:
        env.orchardGatheringOutcome && env.orchardGatheringOutcome !== 'none'
          ? 'transformed'
          : 'active',
      statusLabel:
        env.orchardGatheringOutcome === 'spiced_tart_table'
          ? 'Spiced Tart Table'
          : env.orchardGatheringOutcome === 'blossom_honey_picnic'
          ? 'Honey Picnic Open'
          : 'North lane open',
      summary:
        env.orchardGatheringOutcome === 'spiced_tart_table'
          ? 'Marigold lanterns sway above Clara’s warm crabapple tarts beside Rowan’s bee skep.'
          : env.orchardGatheringOutcome === 'blossom_honey_picnic'
          ? 'Mina’s honeyed chamomile teacups and lantern garlands welcome neighbors under the crabapple boughs.'
          : 'Dappled crabapple trees, harvest crates, and a bee skep beyond the stone gate.',
    },
    {
      id: 'sunbeam_greenhouse',
      name: 'Sunbeam Greenhouse',
      statusKind:
        greenhouseSummary.readyPlots > 0 || greenhouseSummary.growingPlots > 0
          ? 'active'
          : gh.totalHarvests > 0
          ? 'transformed'
          : 'quiet',
      statusLabel:
        greenhouseSummary.readyPlots > 0
          ? `${greenhouseSummary.readyPlots} ready to harvest`
          : greenhouseSummary.growingPlots > 0
          ? greenhouseSummary.growingPlots === 1
            ? '1 pot growing'
            : `${greenhouseSummary.growingPlots} pots growing`
          : gh.totalHarvests > 0
          ? 'Resting between sowings'
          : gh.noteReadDay > 0
          ? 'Shared corner open'
          : 'Mina’s glass corner',
      summary:
        greenhouseSummary.readyPlots > 0
          ? 'Ripe herbs glow on the shared growing shelf, ready for a gentle harvest.'
          : greenhouseSummary.growingPlots > 0
          ? greenhouseSummary.thirstyPlots > 0
            ? 'Young pots on Mina’s shelf are growing — some are still thirsty for today’s watering.'
            : 'Watered pots on the shared shelf are growing stronger with each sunny day.'
          : gh.totalHarvests > 0
          ? 'The shared pots rest between sowings — seeds folded and ready for the next planting.'
          : 'A warm glasshouse of herbs and blooms; Mina keeps a shared corner for tending neighbors.',
    },
    {
      id: 'claras_kitchen',
      name: 'Hearth & Crumb Kitchen',
      statusKind:
        bkToday.bakeCheckedDay > 0 || bkToday.loavesShared > 0 || bkToday.kneadingSessions > 0
          ? 'active'
          : 'quiet',
      statusLabel:
        bkToday.bakeCheckedDay === world.day && todayBake.id !== 'oven_rest'
          ? `Morning bake: ${todayBake.label}`
          : bkToday.bakeCheckedDay === world.day
          ? 'Oven resting today'
          : bkToday.loavesShared > 0
          ? `${bkToday.loavesShared} ${bkToday.loavesShared === 1 ? 'loaf' : 'loaves'} shared`
          : bkToday.kneadingSessions > 0
          ? 'Kneaded with Clara'
          : 'Clara’s warm kitchen',
      summary:
        bkToday.bakeCheckedDay === world.day
          ? todayBake.id === 'oven_rest'
            ? 'The brick dome rests on embers today — Clara says the sourdough whispers back tomorrow.'
            : `${todayBake.blurb}`
          : bkToday.loavesShared > 0
          ? 'Clara keeps a warm share wrapped in butter paper at the counter whenever a neighbor wanders in.'
          : 'A flour-warm kitchen behind the bakery porch — check the dome, help knead, take a loaf home.',
    },
    {
      id: 'linden_book_nook',
      name: 'Linden Book Nook',
      statusKind:
        nkToday.shelfBrowsedDay > 0 || nkToday.booksRead > 0 || nkToday.teasShared > 0
          ? 'active'
          : 'quiet',
      statusLabel:
        nkToday.shelfBrowsedDay === world.day
          ? `Reading: ${todayBook.title}`
          : nkToday.booksRead > 0
          ? `${nkToday.booksRead} of 4 books settled`
          : nkToday.teasShared > 0
          ? 'Reader’s tea poured'
          : 'Nora’s lamp-lit shelves',
      summary:
        nkToday.shelfBrowsedDay === world.day
          ? todayBook.blurb
          : nkToday.booksRead > 0
          ? 'The shelf rotates one featured book a day; the armchair remembers everyone who reads in it.'
          : 'A paper-and-lamp-oil reading corner behind the sage door — browse the shelf, take a reader’s cup, settle in.',
    },
    {
      id: 'copperwheel_cottage',
      name: 'Copperwheel Cottage',
      statusKind:
        cwToday.benchCheckedDay > 0 ||
        cwToday.projectsAdmired > 0 ||
        cwToday.teasShared > 0 ||
        cwToday.windingSessions > 0
          ? 'active'
          : 'quiet',
      statusLabel:
        cwToday.benchCheckedDay === world.day
          ? todayProject.id === 'bench_rest'
          ? 'Bench resting today'
          : `At the bench: ${todayProject.label}`
          : cwToday.projectsAdmired > 0
          ? `${cwToday.projectsAdmired} of 4 projects admired`
          : cwToday.windingSessions > 0
          ? 'Helped at the bench'
          : cwToday.teasShared > 0
          ? 'Tea shared at the kettle'
          : 'Arthur’s brass workshop',
      summary:
        cwToday.benchCheckedDay === world.day
          ? todayProject.id === 'bench_rest'
          ? 'The felt is rolled and the tools sleep in their oiled drawer — even clockmakers take a sabbath.'
          : todayProject.blurb
          : cwToday.projectsAdmired > 0
          ? 'One bench project rests on the felt each day; the mending ledger remembers every piece that came back to ticking.'
          : 'A warm brass-and-oakwood workshop behind the south door — check the bench, share the kettle, settle into the armchair.',
    },
    {
      id: 'pinecone_woodshop',
      name: 'Pinecone Woodshop',
      statusKind:
        wsToday.workbenchDay > 0 || wsToday.plansWallDay > 0 || wsToday.teaCornerDay > 0
          ? 'active'
          : 'quiet',
      statusLabel:
        wsToday.workbenchDay === world.day
          ? `At the bench: ${todayPiece.label}`
          : wsToday.plansWallDay === world.day
          ? `Chalkboard: ${todayPiece.label}`
          : wsToday.teaCornerDay === world.day
          ? 'Shop tea poured'
          : wsToday.workbenchSessions > 0
          ? `${wsToday.workbenchSessions} ${wsToday.workbenchSessions === 1 ? 'session' : 'sessions'} at the bench`
          : `On the trestles: ${todayPiece.label}`,
      summary:
        wsToday.workbenchDay === world.day
          ? `The trestles hold ${todayPiece.blurb} today, and the hand planes wait in their row beside the glazed west door.`
          : wsToday.plansWallReadings > 0
          ? 'The chalkboard and the trestles agree on what the shop is building; the plans wall changes with the day.'
          : `Barnaby’s cedar shop behind the west door — the trestles hold ${todayPiece.blurb}.`,
    },
  ];

  // The Wild Hollows (Build 10): these rows appear only after the player has actually
  // wandered into each place — the journal never reveals geography it hasn't seen.
  const sf = world.sideFlags ?? {};
  const posiesPicked = Number(sf.meadowPosiesPicked ?? 0);
  const pebblesDropped = Number(sf.wellPebblesCount ?? 0);
  const foxgloveGrowing =
    greenhouseSummary.growingPlots > 0 || greenhouseSummary.readyPlots > 0
      ? gh.plots.some((p) => p.cropId === 'foxglove')
      : false;
  const foxgloveFound = sf.foundFoxgloveSeeds
    ? true
    : (world.inventory?.foxglove_bloom ?? 0) > 0 ||
      (world.inventory?.foxglove_seeds ?? 0) > 0 ||
      foxgloveGrowing;

  if (sf.explored_marigold_lane) {
    landmarksRaw.push({
      id: 'marigold_lane',
      name: 'Marigold Lane',
      statusKind: posiesPicked > 0 ? 'active' : 'quiet',
      statusLabel: posiesPicked > 0 ? `${posiesPicked} ${posiesPicked === 1 ? 'posy' : 'posies'} picked` : 'A lane found',
      summary:
        'A petal-bright wildflower trail behind the greenhouse — marigolds, cornflowers and sweet alyssum the whole way down to Foxglove Rise.',
    });
  }
  if (sf.explored_foxglove_rise) {
    landmarksRaw.push({
      id: 'foxglove_rise',
      name: 'Foxglove Rise',
      statusKind: foxgloveFound ? 'transformed' : 'active',
      statusLabel: foxgloveGrowing
        ? 'Foxgloves growing below'
        : foxgloveFound
        ? 'Seeds carried home'
        : 'The whole valley in view',
      summary:
        'A terraced lookout knoll at the meadow’s south-east edge. From the cedar deck the pond, plaza, orchard and every rooftop read like a painted map.',
    });
  }
  if (sf.explored_sorrel_hollow) {
    landmarksRaw.push({
      id: 'sorrel_hollow',
      name: 'Sorrel Hollow & Old Well',
      statusKind: sf.foundFoxgloveSeeds || pebblesDropped > 0 ? 'active' : 'quiet',
      statusLabel: sf.foundFoxgloveSeeds
        ? 'Foxglove seeds found'
        : pebblesDropped > 0
        ? `${pebblesDropped} ${pebblesDropped === 1 ? 'pebble' : 'pebbles'} listened to`
        : 'A forgotten garden',
      summary:
        'A birch-shaded clearing past the pond’s south bank, where a mossy old stone well still keeps the hollow’s secrets among the wild sorrel.',
    });
  }
  if (sf.explored_bee_line) {
    landmarksRaw.push({
      id: 'bee_line',
      name: 'The Bee Line',
      statusKind: 'active',
      statusLabel: composed.season.season === 'winter' ? 'Quiet until spring' : 'Humming with wild bees',
      summary:
        'A clover trail east of the orchard running toward the Copperwheel meadows, past a mossy wild bee log that hums on warm afternoons.',
    });
  }

  const landmarks: JournalDiscoveryLandmark[] = landmarksRaw.map((lm) => {
    const entryKey = `landmark_${lm.id}_${lm.statusLabel}`;
    return {
      ...lm,
      entryKey,
      isNew: !seenKeys.has(entryKey),
    };
  });

  // Strict player-knowledge boundary: NEVER expose private 'npc_social' conversations
  const playerKnownEvents: WorldEventRecord[] = (world.worldEvents ?? [])
    .filter((ev) => ev.kind !== 'npc_social')
    .slice(0, 8);

  const laneMoments: JournalLaneMoment[] = playerKnownEvents.map((ev) => {
    const entryKey = `event_${ev.id}`;
    return {
      id: ev.id,
      entryKey,
      day: ev.day,
      phaseLabel: formatTimePhaseLabel(ev.phase),
      summary: ev.summary,
      isNew: !seenKeys.has(entryKey),
    };
  });

  return { landmarks, laneMoments };
}

export function buildPocketJournalView(
  world: WorldState,
  seenKeys: ReadonlySet<string> = new Set<string>(),
): PocketJournalView {
  const phase = getTimePhase(world.minuteOfDay);
  const phaseLabel = formatTimePhaseLabel(phase);
  const composed = composeEnvironmentState(world);

  const mainStorySteps = buildMainStorySteps(world, seenKeys);
  const { activeStorylines, completedStorylines } = buildStorylinesProjection(
    world,
    seenKeys,
  );
  const emergentThreads = buildEmergentThreads(world, seenKeys);
  const allDiscoveredStorylines = [...activeStorylines, ...completedStorylines];

  // Stage 2 / WS4: the Memories tab projects the TWO-CONTAINER union —
  // everyday journal rows (newest-first) + milestone chronicle rows — so
  // milestone rows remain visible after the MOVE (F-03 consumer #10).
  const memories = buildMemoriesList(world, journalMemoryUnion(world), seenKeys);
  const people = buildPeopleList(
    world,
    phase,
    composed.playerChanges,
    allDiscoveredStorylines,
    seenKeys,
  );
  const { landmarks, laneMoments } = buildDiscoveriesSection(
    world,
    composed,
    seenKeys,
  );

  const storiesKeys = [
    ...mainStorySteps.map((s) => s.entryKey),
    ...activeStorylines.map((s) => s.entryKey),
    ...emergentThreads.map((t) => t.entryKey),
    ...completedStorylines.map((s) => s.entryKey),
  ];
  const memoriesKeys = memories.map((m) => m.entryKey);
  const peopleKeys = people.flatMap((p) =>
    p.met ? [p.entryKey, ...p.knownNotes.map((n) => n.entryKey)] : [],
  );
  const discoveriesKeys = [
    ...landmarks.map((l) => l.entryKey),
    ...laneMoments.map((m) => m.entryKey),
  ];

  const storiesNew =
    mainStorySteps.filter((s) => s.isNew).length +
    emergentThreads.filter((t) => t.isNew).length +
    allDiscoveredStorylines.filter((s) => s.isNew).length;
  const memoriesNew = memories.filter((m) => m.isNew).length;
  const peopleNew = people.filter((p) => p.isNew).length;
  const discoveriesNew =
    landmarks.filter((l) => l.isNew).length +
    laneMoments.filter((m) => m.isNew).length;

  const cottage = world.cottageState;
  const placedFlowerId = cottage?.placedFlowerId ?? null;
  const decorSummary = getDecorSummary(world);
  const homeSummary: JournalHomeSummary = {
    placedFlowerLabel: placedFlowerId ? (PERSONAL_ITEM_MAP[placedFlowerId]?.label ?? null) : null,
    vaseDescription: describePlacedFlower(placedFlowerId),
    displayedKeepsakeLabels: (cottage?.displayedKeepsakeIds ?? [])
      .map((kid) => PERSONAL_ITEM_MAP[kid]?.label)
      .filter((label): label is string => Boolean(label)),
    discoveredCount: world.discoveredItemIds?.length ?? 0,
    totalItemCatalogCount: PERSONAL_ITEMS.length,
    cottageRestCount: cottage?.cottageRestCount ?? 0,
    almanacReadToday: Boolean(cottage?.almanacReadToday),
    homeRitualCount: countJournalMemoriesByPrefix(world, 'mem_teatable_'),
    decorCustomizedCount: decorSummary.customizedSlots,
    decorTotalSlots: decorSummary.totalSlots,
    decorHarmonyLabel: decorSummary.harmonyLabel,
  };

  // Everyday Gameplay GA-3 — 'Daily Practices' card (derive-only; no state, no caps touched).
  const practiceProfile = deriveEverydayPracticeProfile(world);
  const dailyPractices: JournalPracticeCard = {
    keeperTitle: practiceProfile.keeperTitle,
    practices: practiceProfile.practices.map((practice) => ({
      id: practice.id,
      label: practice.label,
      count: practice.count,
      tierLabel: practice.tierLabel,
      tierNote: practice.tierNote,
    })),
    touchedToday: practiceProfile.touchedToday,
    touchedTodayLine: formatTouchedTodayLine(practiceProfile.touchedToday),
  };

  // Everyday Gameplay GA-1 — community contribution shelves card (derive-only).
  const communityViews = getCommunityProjectsView(world);
  const anyCommunityProgress = communityViews.some(
    (v) => v.completed || v.totalContributed > 0,
  );
  const communityProjects: JournalCommunityCard = {
    headline: anyCommunityProgress
      ? `The neighborhood shelves — ${communityViews.filter((v) => v.completed).length} of ${communityViews.length} finished`
      : 'The noticeboard lists open community shelves',
    lines: communityViews.map((v) => ({
      projectId: v.id,
      title: v.title,
      venueLabel: v.venueLabel,
      contributed: v.totalContributed,
      goal: v.totalGoal,
      completed: v.completed,
    })),
  };

  const activeInvRaw = world.invitations?.active;
  const activeInvitation: JournalActiveInvitation | null =
    activeInvRaw && isInvitationLive(activeInvRaw, world.day, world.minuteOfDay)
      ? (() => {
          const def = getSharedActivityDef(activeInvRaw.activityId);
          const hostName = RESIDENTS[activeInvRaw.hostId]?.name ?? activeInvRaw.hostId;
          const locationLabel = RESIDENTS[activeInvRaw.hostId]?.homeName ?? 'Linden Book Nook';
          return {
            id: activeInvRaw.id,
            hostId: activeInvRaw.hostId,
            hostName,
            title: def?.ledgerTitle ?? def?.title ?? 'Shared Gathering',
            locationLabel,
            status: activeInvRaw.status,
            windowLabel: `${formatClock(activeInvRaw.windowStartMinute)} – ${formatClock(activeInvRaw.windowEndMinute)}`,
          };
        })()
      : null;

  return {
    day: world.day,
    phase,
    phaseLabel,
    seasonLabel: composed.season.seasonLabel,
    dayOfSeason: composed.season.dayOfSeason,
    year: composed.season.year,
    weatherLabel: getWeatherLabel(composed.weather.effective),
    tomorrowForecastLabel: getWeatherLabel(composed.weather.tomorrowForecast),
    memories,
    mainStoryTitle: 'The Silent Gazebo Bell',
    mainStorySteps,
    activeInvitation,
    activeStorylines,
    emergentThreads,
    completedStorylines,
    people,
    landmarks,
    laneMoments,
    homeSummary,
    dailyPractices,
    communityProjects,
    collections: deriveCollections(world),
    yearInReview: deriveYearInReview(world),
    needs: (() => {
      // P0 fix: hide specific item/reason for unmet needs — only reveal through dialogue.
      const derivedNeeds = deriveResidentNeeds(world);
      // Only show unmet needs in the card (fulfilled needs are removed to
      // reduce checklist pressure — LS-UX-001 fix)
      const unmetNeeds = derivedNeeds.filter((n) => !n.fulfilled);
      const lines = unmetNeeds.map((n) => ({
        residentId: n.residentId,
        residentName: RESIDENTS[n.residentId]?.name ?? n.residentId,
        itemId: '???' as PersonalItemId,
        itemLabel: 'something',
        reason: 'Talk to them to learn what they need',
        fulfilled: false,
      }));
      const unmetCount = lines.length;
      const fulfilledCount = derivedNeeds.length - unmetCount;
      return {
        lines,
        headline: unmetCount > 0
          ? `${unmetCount} neighbor${unmetCount === 1 ? '' : 's'} could use your help today`
          : fulfilledCount > 0
            ? 'You helped everyone who needed something today'
            : 'The lane is content today',
      };
    })(),
    seasonalInfo: deriveSeasonalJournalInfo(world.season, world.day, world.sideFlags ?? {}),
    noticeboardFlyerCount: composed.npcTouches.noticeboardFlyerCount,
    greenhouseStage: composed.npcTouches.minaGreenhouseStage,
    plantersBloomed: composed.playerChanges.plantersBloomed,
    newCounts: {
      stories: storiesNew,
      memories: memoriesNew,
      people: peopleNew,
      discoveries: discoveriesNew,
    },
    tabEntryKeys: {
      stories: storiesKeys,
      memories: memoriesKeys,
      people: peopleKeys,
      discoveries: discoveriesKeys,
    },
  };
}

/**
 * Derive-only collection completion counts across Photographs, Fish Species,
 * Wild Hollows, Recipes, Knowledge, and Keepsakes. Zero world mutation.
 */
export function deriveCollections(world: WorldState): JournalCollections {
  // Stage 2 / WS3: Photographs and Fish Species read the CANONICAL collection
  // sets (world.collections — registry-validated, eviction-independent). The
  // journal rows (mem_photo_first_* / mem_fish_first_*) are narrative records
  // in the bounded journal and may evict; collection identity does not.
  const canonicalPhotos = new Set(world.collections?.photos ?? []);
  const canonicalFish = new Set(world.collections?.fish ?? []);
  const sf = world.sideFlags ?? {};
  const knownSet = new Set(world.teaching?.known ?? []);
  const shelfItems = PERSONAL_ITEMS.filter((item) => item.homeDisplayable === 'shelf');
  const displayedSet = new Set(world.cottageState?.displayedKeepsakeIds ?? []);
  const ownedKeepsakeIds = new Set(getOwnedKeepsakeItems(world.inventory).map((item) => item.id));

  const rows: JournalCollectionRow[] = [
    {
      label: 'Photographs',
      found: PHOTO_SUBJECTS.filter((sub) => canonicalPhotos.has(sub.id)).length,
      total: PHOTO_SUBJECTS.length,
    },
    {
      label: 'Fish Species',
      found: FISH_SPECIES_IDS.filter((id) => canonicalFish.has(id)).length,
      total: FISH_SPECIES_IDS.length,
    },
    {
      label: 'Wild Hollows',
      found: EXPLORATION_DISCOVERIES.filter((d) => Boolean(sf[d.sideFlag])).length,
      total: EXPLORATION_DISCOVERIES.length,
    },
    {
      label: 'Recipes',
      found: HEARTH_RECIPES.filter((r) => Boolean(sf[recipeFirstCookedKey(r.id)])).length,
      total: HEARTH_RECIPES.length,
    },
    {
      label: 'Knowledge',
      found: KNOWN_KNOWLEDGE_IDS.filter((id) => knownSet.has(id)).length,
      total: KNOWN_KNOWLEDGE_IDS.length,
    },
    {
      label: 'Keepsakes',
      found: shelfItems.filter(
        (item) => ownedKeepsakeIds.has(item.id) || displayedSet.has(item.id),
      ).length,
      total: shelfItems.length,
    },
    {
      label: 'Postage Stamps',
      found: VILLAGE_STAMPS.filter((s) => Boolean(sf[`mail_stamp_${s.id}`])).length,
      total: VILLAGE_STAMPS.length,
    },
  ];

  return { rows };
}

/**
 * Stage 3 (Memory-Driven Living World, validation report §9 #1) — the
 * Almanac's read-side projection for the Discoveries "Year in Review" card.
 *
 * Derive-only: reads the already-computed, already-capped, already-sanitized
 * `world.almanac` record and composes player-meaningful labels (festival
 * display names, resident names). Never mutates, never persists, no new
 * flags — the card is pure derivation, exactly like the Collections card
 * it is modeled on.
 *
 * Selection: the NEWEST year record strictly below the current live year
 * (`yearOfDay(world.day)`). When the almanac is complete this is exactly
 * `almanac[year-1]` per validation §9 #1; the newest-below rule additionally
 * keeps honest gaps understandable (a v14 save may legitimately lack a year
 * entry until its own play crosses the seam — validation §10, residual 2).
 * Returns null when no completed-year record exists (Year 1 in progress or
 * first v14 year not yet rolled) — the UI renders an honest quiet card.
 */
export interface JournalYearInReview {
  year: number;
  backfilled: boolean;
  festivalLabels: string[];
  projectsCompleted: number;
  favoriteNeighborNames: string[];
}

export function deriveYearInReview(world: WorldState): JournalYearInReview | null {
  const currentYear = yearOfDay(world.day);
  const almanac = world.almanac ?? {};
  let best: YearAlmanacSummary | null = null;
  for (const key of Object.keys(almanac)) {
    const year = Number(key);
    if (!Number.isFinite(year) || year >= currentYear) continue;
    const entry = almanac[year];
    if (!entry) continue;
    if (!best || entry.year > best.year) best = entry;
  }
  if (!best) return null;
  const festivalLabelById = new Map(SEASONAL_FESTIVALS.map((f) => [f.id, f.name]));
  return {
    year: best.year,
    backfilled: best.backfilled,
    // Registry-resolved labels only (review finding 2): the sanitizer validates
    // festival entries as non-empty strings, not registry ids, so an unknown id
    // is dropped here rather than rendered as technical text to the player.
    festivalLabels: (Array.isArray(best.festivals) ? best.festivals : [])
      .filter((id) => festivalLabelById.has(id))
      .map((id) => festivalLabelById.get(id) ?? id),
    projectsCompleted: best.projectsCompleted,
    favoriteNeighborNames: (best.favoriteNeighbors ?? []).map(
      (id) => RESIDENTS[id]?.name ?? id,
    ),
  };
}

/**
 * Derive-only HUD "what next" affordance: highlights a live invitation first,
 * then an active non-cooldown storyline, and returns null when nothing is
 * immediately current (zero FOMO fallback).
 *
 * Priority order:
 * 1. Today's unattended seasonal festival (rare, once-per-season event)
 * 2. Live invitation currently inside its time window
 * 3. Active, non-cooldown storyline with a next stage
 * 4. First unmet daily resident need
 * 5. null (no FOMO fallback)
 */
export function deriveNextHint(world: WorldState): JournalNextHint | null {
  // Priority 1: today's unattended seasonal festival (C-04). Fires only on the
  // first day of a new season when the player has not yet attended. The
  // festival hint opens the Discoveries tab where the Attend button lives.
  const todayFest = getTodayFestival(world.day);
  if (todayFest) {
    const sf = world.sideFlags ?? {};
    // Year-scoped read: the hint must recur every in-game year the festival
    // has not yet been attended, not just in Year 1 (Stage 1 fix).
    if (!hasAttendedFestivalInYear(sf, todayFest.id, getFestivalYear(world.day))) {
      return {
        kind: 'festival',
        label: `${todayFest.name} today`,
        detail: 'Open to attend',
        tab: 'discoveries',
      };
    }
  }

  const activeInv = world.invitations?.active;
  if (activeInv && isInvitationLive(activeInv, world.day, world.minuteOfDay)) {
    const hostName = RESIDENTS[activeInv.hostId]?.name ?? activeInv.hostId;
    const def = getSharedActivityDef(activeInv.activityId);
    const title = def?.ledgerTitle ?? def?.title ?? 'Shared Gathering';
    const windowText = `${formatClock(activeInv.windowStartMinute)} to ${formatClock(activeInv.windowEndMinute)}`;
    return {
      kind: 'invitation',
      label:
        activeInv.status === 'accepted'
          ? `Meet ${hostName}: ${title}`
          : `Invitation from ${hostName}: ${title}`,
      detail: windowText,
      tab: 'stories',
    };
  }

  for (const def of STORYLINES) {
    const progress = getStorylineProgress(world, def.id);
    if (progress.status !== 'active') continue;
    if (isStorylineOnCooldown(progress, world.day)) continue;
    const projection = projectStorylineForJournal(def, progress);
    return {
      kind: 'storyline',
      label: projection.title,
      detail: projection.stageTitle,
      tab: 'stories',
    };
  }

  // Priority 3: unmet resident need — surface a VAGUE hint (resident name only,
  // NOT the specific item or reason) so the player is encouraged to talk to the
  // resident to discover what they need. Full detail only via dialogue topic.
  const needs = deriveResidentNeeds(world);
  const unmetNeed = needs.find((n) => !n.fulfilled);
  if (unmetNeed) {
    const residentName = RESIDENTS[unmetNeed.residentId]?.name ?? unmetNeed.residentId;
    return {
      kind: 'need',
      label: `${residentName} could use your help`,
      detail: 'Talk to them to learn what they need',
      tab: 'stories',
    };
  }

  return null;
}

/**
 * HUD badge helper (UI/UX program WP4): total unread entries across all four
 * journal tabs for the current world.
 *
 * Pure derivation over the exact same projection the Pocket Journal drawer
 * renders — callers must invoke it on discrete edges only (world commits,
 * journal open/close), never per frame.
 */
export function countJournalUnread(
  world: WorldState,
  seenKeys: ReadonlySet<string> = new Set<string>(),
): number {
  const counts = buildPocketJournalView(world, seenKeys).newCounts;
  return counts.stories + counts.memories + counts.people + counts.discoveries;
}
