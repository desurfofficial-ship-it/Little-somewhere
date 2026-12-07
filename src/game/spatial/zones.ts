/**
 * Interior zone registry (audit Phase 2 — "zones.ts").
 *
 * One table mapping each enterable interior to its collision zone, replacing
 * the five hand-copied walkability/resolver implementations (audit findings
 * 1–3) as the dispatch authority for location-aware spatial queries. The
 * zone literals themselves are assembled in the owning content modules
 * (cottage/bakery/bookNook/copperwheel/greenhouse), so data stays authored
 * next to the room it describes and this registry only routes.
 *
 * Direction hygiene: this module imports the rooms; nothing in the rooms
 * imports this module — the game-layer import graph stays acyclic
 * (scripts/check_layer_boundaries.ts Rule 6).
 */

import type { InteriorLocation, PlayerLocation } from '../types';
import type { SpatialZone } from './schema';
import { COTTAGE_ZONE } from '../cottage';
import { BAKERY_ZONE } from '../bakery';
import { NOOK_ZONE } from '../bookNook';
import { COPPERWHEEL_ZONE } from '../copperwheel';
import { GREENHOUSE_ZONE } from '../greenhouse';
import { WOODSHOP_ZONE } from '../woodshop';

/** The enterable interiors, keyed by their `PlayerLocation` value. */
export const INTERIOR_ZONES: Record<InteriorLocation, SpatialZone> = {
  cottage_interior: COTTAGE_ZONE,
  greenhouse_interior: GREENHOUSE_ZONE,
  bakery_interior: BAKERY_ZONE,
  nook_interior: NOOK_ZONE,
  copperwheel_interior: COPPERWHEEL_ZONE,
  woodshop_interior: WOODSHOP_ZONE,
};

/**
 * The collision zone for a simulation location. Unknown/undefined/exterior
 * locations have no interior zone — callers decide the exterior fallback
 * (historic dispatch semantics: everything not naming an interior routes to
 * the overworld map, and the interior routers' own default is the cottage).
 */
export function interiorZoneFor(location: PlayerLocation | undefined): SpatialZone | undefined {
  if (!location || location === 'exterior') return undefined;
  return INTERIOR_ZONES[location];
}
