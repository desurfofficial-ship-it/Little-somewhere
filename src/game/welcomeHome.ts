/**
 * Welcome-Home Line — a single warm, present-tense atmospheric clause derived
 * purely from the saved world state, shown on the title screen for returning
 * players.
 *
 * Design contract (verified by 6 parallel specialists, A–F):
 *
 *  - **Pure derivation.** Zero WorldState writes, zero schema impact, zero
 *    persistence, zero side-channel localStorage keys. Same doctrine as
 *    `emergentStories.ts`, `progressionVisuals.ts`, `everyday.ts`.
 *  - **No wall-clock.** The line is byte-identical whether the player was away
 *    5 minutes or 5 months. `GAME_DESIGN.md:263`: "Zero offline decay
 *    (wall-clock-free)." The module MUST NOT read the system clock — enforced
 *    by a source-text regression lock test (precedent: FISH-17, PHOTO-13).
 *  - **Present-tense only.** The simulation does NOT run between sessions, so
 *    nothing "happened while the player was away." The line describes what IS
 *    true right now — the weather, the season, the time-of-day phase. Never
 *    "while you were away," never "you missed," never "everyone was waiting."
 *  - **Absence-neutral.** No guilt, no FOMO, no streak, no "come back for X."
 *    The line is a gentle atmospheric greeting, not a retention hook.
 *  - **Returning-saves only.** Returns `undefined` for a fresh save (day 1, no
 *    progress). The title screen already shows "Begin Your Day" for fresh
 *    saves; the welcome-home line only appears under "Continue Day N".
 *  - **No fabricated content.** Every word traces to a persisted field
 *    (`world.weather`, `world.season`, `world.day`, `world.minuteOfDay`).
 */

import type { SeasonType, TimePhase, WeatherType, WorldState } from './types';
import { getTimePhase } from './time';

/**
 * Returns a single warm atmospheric line for the title screen, or `undefined`
 * when the save is fresh (no progress to welcome home to).
 *
 * The line varies only by in-game state the title screen already holds
 * (season, weather, time-of-day phase). It is byte-identical at 5 minutes and
 * 5 months of absence — because the game has no concept of real-world elapsed
 * time, and introducing one would violate the design pillar.
 */
export function deriveWelcomeHomeLine(world: WorldState): string | undefined {
  // Fresh-save gate: mirror the `hasSavedProgress` signal from App.tsx:245-253.
  // If the player has no progress, there is nothing to welcome them home to —
  // the title screen shows "Begin Your Day" instead.
  if (!hasProgress(world)) return undefined;

  const phase = getTimePhase(world.minuteOfDay);
  const weather = world.weather;
  const season = world.season;

  return composeLine(phase, weather, season);
}

/**
 * The progress signal — true when the save has any meaningful progress.
 * Mirrors `hasSavedProgress` in `App.tsx:245-253` but is computed here so the
 * derive function is self-contained and testable without App.tsx.
 */
function hasProgress(world: WorldState): boolean {
  return (
    world.day > 1 ||
    world.memories.length > 1 ||
    world.dailyLettersRead.length > 0 ||
    world.bellRungCount > 0 ||
    Object.values(world.residents).some((r) => r.met) ||
    Object.entries(world.flags).some(([k, v]) =>
      k === 'mediationStyle' ? v !== 'none' : v === true,
    )
  );
}

/**
 * Composes the single atmospheric line from season + weather + phase.
 *
 * The line is a gentle, present-tense observation of the lane right now —
 * the same register as the existing `buildMorningWakeLine` (narrative.ts:420).
 * It avoids obligation language ("you should"), absence language ("you were
 * away"), and urgency language ("before it's too late"). It is a whisper, not
 * a call to action.
 */
function composeLine(phase: TimePhase, weather: WeatherType, season: SeasonType): string {
  // Weather clause — the dominant atmospheric note.
  const weatherClause = weatherClauseFor(weather);

  // Season clause — a soft seasonal color note.
  const seasonClause = seasonClauseFor(season);

  // Phase clause — the time-of-day register (dusk is quieter than morning).
  const phaseClause = phaseClauseFor(phase);

  // Compose: "[weather]. [season] [phase]." — two short sentences.
  // The period-separated structure keeps it calm and unhurried.
  return `${weatherClause} ${seasonClause} ${phaseClause}`;
}

function weatherClauseFor(weather: WeatherType): string {
  switch (weather) {
    case 'light_rain':
      return 'A soft rain drifts over the lane.';
    case 'misty_morning':
      return 'Pale mist settles between the cottages.';
    case 'breezy':
      return 'A gentle breeze moves through the garden leaves.';
    case 'sunlit':
      return 'Warm light falls across the cottage step.';
  }
}

function seasonClauseFor(season: SeasonType): string {
  switch (season) {
    case 'spring':
      return 'Spring is slowly waking the beds.';
    case 'summer':
      return 'Summer holds the lane in full bloom.';
    case 'autumn':
      return 'Autumn has turned the hedges amber.';
    case 'winter':
      return 'Winter rests quietly over everything.';
  }
}

function phaseClauseFor(phase: TimePhase): string {
  switch (phase) {
    case 'morning':
      return 'The morning is just beginning.';
    case 'afternoon':
      return 'The afternoon stretches out ahead.';
    case 'golden':
      return 'Golden hour is settling in.';
    case 'dusk':
      return 'The lane is quiet at dusk.';
  }
}
