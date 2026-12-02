/**
 * Seasonal Registry Rotation (C-04) — makes seasons matter for gameplay.
 *
 * The strategic audit identified that seasons are purely visual (tinting,
 * water shaders, character knit kits) but have ZERO gameplay impact. This
 * module closes that gap by rotating game content per season:
 *
 * 1. FISHING: each season has a distinct "featured catch" with boosted odds
 * 2. BAKERY: the daily roster shifts to seasonal bakes
 * 3. GARDEN/GREENHOUSE: bonus yield for seasonal crops
 * 4. FORAGING: seasonal forageable items appear at the pond/orchard
 * 5. FESTIVAL: each season has a community festival milestone
 *
 * Zero schema bump — all state rides existing sideFlags. Pure derivation.
 * Deterministic: season is a pure function of day (time.ts:getSeasonForDay).
 */

import type { SeasonType, PersonalItemId } from './types';

// ============================================================================
// 1. SEASONAL FISHING — featured catch per season with boosted odds
// ============================================================================

/** The seasonal "featured" fish — appears more often in its season. */
export const SEASONAL_FEATURED_FISH: Record<SeasonType, PersonalItemId> = {
  spring: 'silver_dace',     // The spring run: dace are active in cool spring water
  summer: 'sun_perch',       // Summer evenings: perch bask in the warm shallows
  autumn: 'rain_trout',      // Autumn rains: trout rise to the surface
  winter: 'ice_perch',       // Winter ice: perch stay near the kept-open gap
};

/** Bonus catch probability for the seasonal featured fish (additive). */
export const SEASONAL_FISH_BONUS = 0.15;

/** Get the featured fish for the current season. */
export function getSeasonalFeaturedFish(season: SeasonType): PersonalItemId {
  return SEASONAL_FEATURED_FISH[season];
}

// ============================================================================
// 2. SEASONAL BAKERY — seasonal bake rotation
// ============================================================================

/** Seasonal bakery items that replace the 4th slot (oven_rest) in-season. */
export interface SeasonalBakeDef {
  id: string;
  label: string;
  blurb: string;
  shareItemId: PersonalItemId;
  season: SeasonType;
}

export const SEASONAL_BAKES: readonly SeasonalBakeDef[] = [
  {
    id: 'spring_honey_cake',
    label: 'Spring Honey Cake',
    blurb: 'A light sponge glazed with wild honey and studded with chamomile blossoms, the first sweet of the warming year.',
    shareItemId: 'lavender_shortbread',
    season: 'spring',
  },
  {
    id: 'summer_berry_tart',
    label: 'Summer Berry Tart',
    blurb: 'A bright tart piled with orchard fruits and a sprig of lemon thyme, tasting like long afternoons.',
    shareItemId: 'crabapple_tart',
    season: 'summer',
  },
  {
    id: 'autumn_spice_loaf',
    label: 'Autumn Spice Loaf',
    blurb: 'A dark spice loaf with sage and wild honey, warm enough for the first frosty mornings.',
    shareItemId: 'herb_loaf',
    season: 'autumn',
  },
  {
    id: 'winter_ember_bun',
    label: 'Winter Ember Bun',
    blurb: 'A soft iced bun with a honey center, the kind of thing you hold in both hands by the hearth.',
    shareItemId: 'lavender_shortbread',
    season: 'winter',
  },
];

/** Get the seasonal bake for a given season (or null if none). */
export function getSeasonalBake(season: SeasonType): SeasonalBakeDef | null {
  return SEASONAL_BAKES.find((b) => b.season === season) ?? null;
}

// ============================================================================
// 3. SEASONAL GARDEN — bonus yield for in-season crops
// ============================================================================

/** Crops that get +1 yield bonus in their season. */
export const SEASONAL_BONUS_CROPS: Record<SeasonType, readonly string[]> = {
  spring: ['chamomile', 'lavender'],    // Spring flowers bloom
  summer: ['marigold', 'sage'],          // Summer herbs thrive
  autumn: ['thyme', 'foxglove'],         // Autumn roots deepen
  winter: [],                            // Winter: all crops dormant (existing behavior)
};

/** Check if a crop gets a seasonal bonus yield. */
export function isCropInSeason(cropId: string, season: SeasonType): boolean {
  return SEASONAL_BONUS_CROPS[season].includes(cropId);
}

// ============================================================================
// 4. SEASONAL FORAGING — bonus items at the pond and orchard
// ============================================================================

/** Seasonal forageable items that appear alongside normal drops. */
export const SEASONAL_FORAGE: Record<SeasonType, PersonalItemId | null> = {
  spring: 'meadow_posy',       // Spring wildflowers along the lane
  summer: 'pressed_fern',      // Summer fern fronds by the pond
  autumn: 'cedar_shaving_rose', // Autumn fallen cedar roses
  winter: null,                 // Winter: nothing extra forages
};

/** Get the seasonal forageable item for the current season. */
export function getSeasonalForage(season: SeasonType): PersonalItemId | null {
  return SEASONAL_FORAGE[season];
}

// ============================================================================
// 5. SEASONAL FESTIVAL — community celebration at season change
// ============================================================================

export interface SeasonalFestivalDef {
  id: string;
  season: SeasonType;
  name: string;
  description: string;
  /** The sideFlag key that tracks whether the player has attended this festival. */
  flagKey: string;
  /** Memory title when the player attends. */
  memoryTitle: string;
  /** Memory summary when the player attends. */
  memorySummary: string;
}

export const SEASONAL_FESTIVALS: readonly SeasonalFestivalDef[] = [
  {
    id: 'spring_blossom_festival',
    season: 'spring',
    name: 'Spring Blossom Festival',
    description: 'The lane hangs paper lanterns between the crabapple trees and everyone brings something sweet to share.',
    flagKey: 'festivalSpringBlossom',
    memoryTitle: 'The Spring Blossom Festival',
    memorySummary: 'Paper lanterns swayed between the crabapple trees as the whole lane gathered to welcome the first blossoms. Clara brought honey cakes, Sora played a new tune, and even Arthur smiled.',
  },
  {
    id: 'summer_solstice_gathering',
    season: 'summer',
    name: 'Summer Solstice Gathering',
    description: 'The longest day ends with a picnic at Mirror Pond, where the water holds the last light until the stars come out.',
    flagKey: 'festivalSummerSolstice',
    memoryTitle: 'The Summer Solstice Gathering',
    memorySummary: 'Blankets spread on the pond bank as the sun refused to set. Pip skipped stones until it was too dark to see them, and Nora read aloud from the almanac by lantern light.',
  },
  {
    id: 'autumn_harvest_fair',
    season: 'autumn',
    name: 'Autumn Harvest Fair',
    description: 'The plaza fills with crates of orchard apples, jars of honey, and bundles of dried herbs for the whole neighborhood to share.',
    flagKey: 'festivalAutumnHarvest',
    memoryTitle: 'The Autumn Harvest Fair',
    memorySummary: 'The plaza became a market of gifts. Rowan stacked crabapples in pyramids, Barnaby demonstrated a new joint technique, and Mina sent everyone home with a pressed seed packet.',
  },
  {
    id: 'winter_hearth_circle',
    season: 'winter',
    name: 'Winter Hearth Circle',
    description: 'The neighbors gather around the bell tower with hot tea and warm bread, sharing stories until the frost on the windows goes opaque.',
    flagKey: 'festivalWinterHearth',
    memoryTitle: 'The Winter Hearth Circle',
    memorySummary: 'Steam from the kettle mixed with breath in the cold air as the whole lane pressed close around the bell tower. Toby sketched everyone by firelight, and Nora promised to remember this winter in the almanac.',
  },
];

/** Get the festival for a given season. */
export function getSeasonalFestival(season: SeasonType): SeasonalFestivalDef | null {
  return SEASONAL_FESTIVALS.find((f) => f.season === season) ?? null;
}

/**
 * Check if the player has attended a season's festival.
 *
 * Legacy Year-1 read: reads the season's permanent flagKey only. Superseded
 * for gameplay gating by hasAttendedFestivalInYear, which understands the
 * year-scoped attendance record (Stage 1, multi-year festival integrity).
 * Kept for backward compatibility with older call sites and tests.
 */
export function hasAttendedFestival(sideFlags: Record<string, boolean | number | string>, season: SeasonType): boolean {
  const fest = getSeasonalFestival(season);
  if (!fest) return false;
  return Boolean(sideFlags[fest.flagKey]);
}

/**
 * Derive the in-game year for a day index. Mirrors the year formula in
 * time.ts (year = floor((day-1)/40)+1) so festival attendance records stay
 * aligned with the canonical simulation calendar without importing from
 * time.ts (keeps this module dependency-light).
 */
export function getFestivalYear(day: number): number {
  // Defense-in-depth parity with time.ts: non-finite input reads as Year 1
  // instead of propagating NaN into attendance keys. Production saves cannot
  // carry a non-finite day (the sanitizer coerces it), and getTodayFestival
  // already refuses NaN days before any key write.
  if (!Number.isFinite(day)) return 1;
  return Math.floor((Math.max(1, Math.floor(day)) - 1) / 40) + 1;
}

/**
 * The sideFlag key that records attendance of a festival in a specific year.
 * Sanitizer-safe: rides the existing open sideFlags record (zero schema bump).
 * Growth is bounded: at most one key per attended festival per year.
 */
export function festivalAttendanceKey(festivalId: string, year: number): string {
  return `festivalAttended_${festivalId}_y${year}`;
}

/**
 * Whether the player attended a given festival in a given in-game year.
 *
 * Year 1 compatibility: a save from before year-scoped records only carries
 * the legacy permanent flagKey, so Year 1 reads the legacy flag OR the
 * explicit y1 key. Years 2+ read only their own year-scoped key, which means
 * festivals recur every year while each year's attendance is remembered
 * separately (no permanent one-time boolean).
 */
export function hasAttendedFestivalInYear(
  sideFlags: Record<string, boolean | number | string>,
  festivalId: string,
  year: number,
): boolean {
  const fest = SEASONAL_FESTIVALS.find((f) => f.id === festivalId);
  if (!fest) return false;
  const yearKey = festivalAttendanceKey(festivalId, year);
  if (year <= 1) {
    return Boolean(sideFlags[fest.flagKey]) || Boolean(sideFlags[yearKey]);
  }
  return Boolean(sideFlags[yearKey]);
}

/**
 * Check if today is a festival day (the first day of a new season).
 * Returns the festival definition if today is a festival day, null otherwise.
 */
export function getTodayFestival(day: number): SeasonalFestivalDef | null {
  const dayOfSeason = ((Math.max(1, Math.floor(day)) - 1) % 10) + 1;
  if (dayOfSeason !== 1) return null;
  const seasonIdx = Math.floor((Math.max(1, Math.floor(day)) - 1) / 10) % 4;
  const seasons: readonly SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];
  return getSeasonalFestival(seasons[seasonIdx]);
}

// ============================================================================
// 6. SEASONAL DIALOGUE — resident seasonal remarks
// ============================================================================

/** Seasonal greeting lines for residents (zero hyphens per cozy-character-dialogue skill). */
export const SEASONAL_GREETINGS: Record<SeasonType, string[]> = {
  spring: [
    'The lane smells like wet earth and promise today.',
    'I saw the first bee at the orchard skep this morning.',
    'The window box is putting out new shoots faster than I can count.',
  ],
  summer: [
    'The pond is so still you can see every cloud in it.',
    'I could stay in the golden hour light all evening.',
    'The bakery stays cool even when the plaza radiates heat.',
  ],
  autumn: [
    'The crabapples are heavy on the bough this year.',
  'The lane smells like cedar shavings and woodsmoke.',
    'I am drying the last herbs before the frost takes them.',
  ],
  winter: [
    'The kettle has not stopped singing since dawn.',
    'The frost on the gazebo roof looks like someone painted it there.',
    'Even the pond keeps its quiet under the ice.',
  ],
};

/** Get a seasonal greeting for a resident. Deterministic via index. */
export function getSeasonalGreeting(season: SeasonType, seedIndex: number): string | null {
  const lines = SEASONAL_GREETINGS[season];
  if (lines.length === 0) return null;
  return lines[seedIndex % lines.length];
}

// ============================================================================
// 7. JOURNAL INTEGRATION — seasonal info for the Pocket Journal
// ============================================================================

export interface SeasonalJournalInfo {
  season: SeasonType;
  featuredFish: PersonalItemId;
  seasonalBake: SeasonalBakeDef | null;
  bonusCrops: readonly string[];
  forageItem: PersonalItemId | null;
  festival: SeasonalFestivalDef | null;
  festivalAttended: boolean;
  isFestivalDay: boolean;
}

/**
 * Derive all seasonal info for the journal's Discoveries tab.
 * Pure derivation from world state — zero allocations beyond the return object.
 */
export function deriveSeasonalJournalInfo(
  season: SeasonType,
  day: number,
  sideFlags: Record<string, boolean | number | string>,
): SeasonalJournalInfo {
  const festival = getSeasonalFestival(season);
  const todayFestival = getTodayFestival(day);
  return {
    season,
    featuredFish: getSeasonalFeaturedFish(season),
    seasonalBake: getSeasonalBake(season),
    bonusCrops: SEASONAL_BONUS_CROPS[season],
    forageItem: getSeasonalForage(season),
    festival,
    // Year-aware attended read: the current year's attendance state, so the
    // Journal Attend button and attended badge recur every in-game year
    // instead of locking permanently after the first year (Stage 1 fix).
    festivalAttended: festival
      ? hasAttendedFestivalInYear(sideFlags, festival.id, getFestivalYear(day))
      : false,
    isFestivalDay: todayFestival !== null,
  };
}
