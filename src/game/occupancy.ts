import {
  InteriorLocation,
  InteriorOccupant,
  ResidentId,
  Vec2,
  WorldState,
} from './types';

/**
 * Interior Occupancy Owner (Living Relationships — LR-2).
 *
 * Keeps indoor NPC presence cleanly separated from `world.npcRuntime`, which owns
 * exterior walking/simulation. Only one interior host occupies a room at a time,
 * tied to an accepted, live invitation ID.
 *
 * Pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

export const NOOK_CHAIR_STATION_ID = 'nook_chair';
export const NOOK_OCCUPANT_POS: Vec2 = { x: -2.68, z: 2.55 };
export const NOOK_OCCUPANT_APPROACH_POS: Vec2 = { x: -2.68, z: 1.25 };
/** Seated facing forward-east out of the parlor armchair toward the tea sanctuary. */
export const NOOK_OCCUPANT_FACING = 0.25;

/**
 * WP-C: Barnaby's tea-corner station in Pinecone Woodshop. He sits on the
 * settle's north stool facing the room (north), kettle and tin at his elbow.
 * The generic occupancy slot, the LR invitation pipeline and the canvas
 * occupant-rig config consume these verbatim — no bespoke framework.
 */
export const WOODSHOP_TEA_STATION_ID = 'woodshop_tea';
export const WOODSHOP_OCCUPANT_POS: Vec2 = { x: 0.55, z: 2.15 };
export const WOODSHOP_OCCUPANT_APPROACH_POS: Vec2 = { x: 0.55, z: 1.15 };
/** Seated facing north into the workshop from the tea corner stool. */
export const WOODSHOP_OCCUPANT_FACING = Math.PI;

export function createInitialOccupancy(): InteriorOccupant | null {
  return null;
}

export function setOccupant(
  world: WorldState,
  occupant: {
    residentId: ResidentId;
    location: InteriorLocation;
    stationId: string;
    localPos: Vec2;
    facing: number;
    invitationId: string;
  },
): WorldState {
  return {
    ...world,
    occupancy: {
      residentId: occupant.residentId,
      location: occupant.location,
      stationId: occupant.stationId,
      localPos: { x: occupant.localPos.x, z: occupant.localPos.z },
      facing: occupant.facing,
      invitationId: occupant.invitationId,
    },
  };
}

export function clearOccupant(world: WorldState, location?: InteriorLocation): WorldState {
  if (!world.occupancy) return world;
  if (location && world.occupancy.location !== location) return world;
  return {
    ...world,
    occupancy: null,
  };
}

export function clearAllOccupancy(world: WorldState): WorldState {
  if (!world.occupancy) return world;
  return {
    ...world,
    occupancy: null,
  };
}

export function getOccupantAt(
  world: WorldState,
  location: InteriorLocation,
): InteriorOccupant | null {
  const occ = world.occupancy ?? null;
  if (!occ || occ.location !== location) return null;
  return occ;
}

export function isStationOccupied(
  world: WorldState,
  location: InteriorLocation,
  stationId: string,
): boolean {
  const occ = getOccupantAt(world, location);
  return Boolean(occ && occ.stationId === stationId);
}
