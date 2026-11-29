/**
 * CameraController — the game's camera as a testable unit.
 *
 * Owns ALL camera state: continuous yaw orbit, pitch band, smoothed zoom
 * target, mode/location profiles, damped position + damped look-target, and
 * the interval-scheduled occlusion probe request consumed by occlusion.ts.
 * Never reads DOM events — NeighborhoodCanvas.tsx feeds intents via methods.
 *
 * Parity contract at the authored yaw (π/4) and zero pitch: reproduces the
 * legacy inline camera choreography exactly — offset (19.5, 18.2, 19.5)·zoom,
 * position damp 6.5, dialogue zoom 0.9 damp 5.0, dialogue drop −0.42,
 * exterior corner-lift damp 4.5, title orbit r 27 / y 16.5 / angle
 * elapsed·0.14 + 0.65. Locked by cameraController.test.ts.
 *
 * Zoom smoothing: smZoom damps toward zoomRaw at ZOOM_DAMP=9 (~0.33s settle)
 * so input and camera arrive together.
 *
 * Reduced motion: when setReducedMotion(true), title orbit freezes, dialogue
 * zoom/drop snap to target, and corner-lift is instant.
 *
 * Zero allocations in update(): all math uses scratch vectors/numbers.
 */

import * as THREE from 'three';
import {
  AUTHORED_YAW,
  effectiveZoom,
  EXTERIOR_PROFILE,
  profileForLocation,
  type RoomCameraProfile,
} from './roomFraming';
import type { PlayerLocation } from '../game/types';

// ── Rig geometry ─────────────────────────────────────────────────────────────

/** Legacy offset (19.5, 18.2, 19.5) decomposed to polar form. */
const BASE_HORIZ = 19.5 * Math.SQRT2; // 27.577…
const BASE_HEIGHT = 18.2;
const BASE_RADIUS = Math.hypot(BASE_HORIZ, BASE_HEIGHT); // 33.043…
const BASE_ELEV = Math.atan2(BASE_HEIGHT, BASE_HORIZ); // ≈ 0.5833 rad (33.4°)

// ── Tuning constants ─────────────────────────────────────────────────────────

/** Pitch band around the authored elevation (radians). */
export const PITCH_MIN = -0.12;
export const PITCH_MAX = 0.1;

/** Damping rates (exponential approach, λ in 1/s). Higher = snappier. */
const POS_DAMP = 6.5;         // Camera position → target
const LOOK_DAMP = 9;          // Look-target → focus (leads position for natural feel)
const ZOOM_DAMP = 9;          // Smoothed zoom → raw zoom target
const DIALOGUE_ZOOM_DAMP = 5.0;  // Dialogue zoom multiplier → 0.9/1.0
const DIALOGUE_DROP_DAMP = 5.0;  // Dialogue lookY drop → −0.42/0
const LIFT_DAMP = 4.5;        // Exterior corner-lift → 1.5/0
const TITLE_DAMP = 3;         // Title orbit lerp

/** Occlusion probe scheduling. */
const PROBE_INTERVAL = 0.15;  // Seconds between probes (time-based)
const PROBE_YAW_DELTA = 0.35; // Radians of yaw change to force a probe

// ── Types ────────────────────────────────────────────────────────────────────

export interface CameraSnapshot {
  playerX: number;
  playerZ: number;
  groundY: number;
  zoomRaw: number;
  dialogueNpcX: number | null;
  dialogueNpcZ: number | null;
}

export function createCameraSnapshot(): CameraSnapshot {
  return { playerX: 0, playerZ: 0, groundY: 0, zoomRaw: 1, dialogueNpcX: null, dialogueNpcZ: null };
}

// ── Controller ───────────────────────────────────────────────────────────────

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private yaw = AUTHORED_YAW;
  private pitch = 0;
  private titleState = true;
  private location: PlayerLocation = 'exterior';
  private profile: RoomCameraProfile = EXTERIOR_PROFILE;
  private dialogueOpen = false;
  private elapsed = 0;
  private reducedMotion = false;

  // Smoothed mirrors (damped toward targets each frame)
  private smZoom = 1.0;
  private smDialogueZoom = 1.0;
  private smDialogueDropY = 0;
  private smLift = 0;
  private lookX = 0;
  private lookY = 1;
  private lookZ = 0;
  private initialized = false;

  // Probe scheduling
  private probeTimer = 0;
  private lastProbeYaw = AUTHORED_YAW;
  probeRequested = false;

  // Scratch (zero-alloc hot path)
  private readonly _look = new THREE.Vector3();
  private readonly _pos = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  // ── Getters ────────────────────────────────────────────────────────────────

  getYaw(): number { return this.yaw; }
  getPitch(): number { return this.pitch; }
  getCamera(): THREE.PerspectiveCamera { return this.camera; }

  // ── Input intents (called by NeighborhoodCanvas gesture handlers) ──────────

  /** Drag-rotate: continuous yaw integration (1:1, no damping). */
  addYawDelta(delta: number): void {
    this.yaw += delta;
    const twoPi = Math.PI * 2;
    this.yaw = ((this.yaw % twoPi) + twoPi) % twoPi;
  }

  /** Drag-pitch: clamped to [PITCH_MIN, PITCH_MAX]. */
  addPitchDelta(delta: number): void {
    this.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.pitch + delta));
  }

  /** Keyboard rotate (desktop Comma/Period). */
  nudgeYaw(step: number): void {
    this.addYawDelta(step);
  }

  // ── State setters ──────────────────────────────────────────────────────────

  setLocation(location: PlayerLocation, titleState: boolean): void {
    this.titleState = titleState;
    if (location !== this.location) {
      this.location = location;
      this.profile = profileForLocation(location);
      this.smLift = 0; // Re-damp corner-lift from 0 on exterior re-entry
    }
  }

  setDialogue(open: boolean): void {
    this.dialogueOpen = open;
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  // ── Position snap (location changes + QA hook) ─────────────────────────────

  snapTo(focusX: number, focusZ: number, zoom: number): void {
    const distH = BASE_HORIZ * zoom;
    this.camera.position.set(
      focusX + Math.sin(this.yaw) * distH,
      BASE_HEIGHT * zoom,
      focusZ + Math.cos(this.yaw) * distH,
    );
    this.initialized = false;
  }

  /** Re-seed smoothed look-target + zoom after exterior teleports. */
  resetSmoothing(): void {
    this.initialized = false;
    this.smZoom = 1.0;
  }

  // ── Occlusion probe scheduling ─────────────────────────────────────────────

  /**
   * Returns true when an occlusion probe is due (interval elapsed or yaw
   * changed materially). The canvas runs the probe and the flag auto-resets.
   */
  consumeProbeRequest(dt: number): boolean {
    this.probeTimer += dt;
    const yawDelta = Math.abs(this.yaw - this.lastProbeYaw);
    const due =
      this.probeTimer >= PROBE_INTERVAL ||
      yawDelta > PROBE_YAW_DELTA ||
      !this.probeRequested;
    if (due) {
      this.probeTimer = 0;
      this.lastProbeYaw = this.yaw;
      this.probeRequested = true;
      return true;
    }
    return false;
  }

  // ── Per-frame update ───────────────────────────────────────────────────────

  update(dt: number, snap: CameraSnapshot): void {
    this.elapsed += dt;
    if (this.titleState) {
      this.updateTitle(dt);
      return;
    }
    this.updateGameplay(dt, snap);
  }

  private updateGameplay(dt: number, snap: CameraSnapshot): void {
    const p = this.profile;
    const dialogue = this.dialogueOpen;
    const rm = this.reducedMotion;

    // ── Zoom smoothing chain ──────────────────────────────────────────────────
    // smZoom damps toward the raw input target; dialogue multiplier damps
    // separately toward 0.9/1.0. Under reduced-motion, both snap instantly.
    if (rm) {
      this.smZoom = snap.zoomRaw;
      this.smDialogueZoom = dialogue ? 0.9 : 1.0;
      this.smDialogueDropY = (p.dialogueDrop && dialogue) ? -0.42 : 0;
    } else {
      this.smZoom = THREE.MathUtils.damp(this.smZoom, snap.zoomRaw, ZOOM_DAMP, dt);
      this.smDialogueZoom = THREE.MathUtils.damp(
        this.smDialogueZoom, dialogue ? 0.9 : 1.0, DIALOGUE_ZOOM_DAMP, dt,
      );
      const dropTarget = (p.dialogueDrop && dialogue) ? -0.42 : 0;
      this.smDialogueDropY = THREE.MathUtils.damp(
        this.smDialogueDropY, dropTarget, DIALOGUE_DROP_DAMP, dt,
      );
    }

    const zoom = effectiveZoom(p, this.smZoom) * (p.dialogueZoom ? this.smDialogueZoom : 1);

    // ── Focus composition ─────────────────────────────────────────────────────
    let focusX = snap.playerX;
    let focusZ = snap.playerZ;
    if (p.dialogueMidpoint && dialogue && snap.dialogueNpcX !== null && snap.dialogueNpcZ !== null) {
      focusX = (snap.playerX + snap.dialogueNpcX) * 0.5;
      focusZ = (snap.playerZ + snap.dialogueNpcZ) * 0.5;
    }
    if (p.focusWeight !== 1.0) {
      focusX = snap.playerX * p.focusWeight;
      focusZ = snap.playerZ * p.focusWeight;
    }

    // ── Exterior corner-lift (supplements raycast occlusion in SW quadrant) ──
    if (p.cornerLift) {
      const targetLift = snap.playerZ > 8.5 && Math.abs(snap.playerX) > 8.5 ? 1.5 : 0;
      this.smLift = rm ? targetLift : THREE.MathUtils.damp(this.smLift, targetLift, LIFT_DAMP, dt);
    }

    // ── Polar rig ─────────────────────────────────────────────────────────────
    const radius = p.baseDistance !== undefined
      ? p.baseDistance * (zoom / 0.68)
      : BASE_RADIUS * zoom;
    const elev = BASE_ELEV + this.pitch;
    const distH = radius * Math.cos(elev);
    const distY = radius * Math.sin(elev);
    this._pos.set(
      focusX + Math.sin(this.yaw) * distH,
      distY + this.smLift,
      focusZ + Math.cos(this.yaw) * distH,
    );

    // ── Look-target (damped, seeds on first frame to avoid transition pops) ──
    const firstFrame = !this.initialized;
    const targetY = p.lookY + snap.groundY * p.groundFollow + this.smDialogueDropY;
    if (firstFrame) {
      this.lookX = focusX;
      this.lookY = targetY;
      this.lookZ = focusZ;
    }
    this.lookX = THREE.MathUtils.damp(this.lookX, focusX, LOOK_DAMP, dt);
    this.lookY = THREE.MathUtils.damp(this.lookY, targetY, LOOK_DAMP, dt);
    this.lookZ = THREE.MathUtils.damp(this.lookZ, focusZ, LOOK_DAMP, dt);
    this._look.set(this.lookX, this.lookY, this.lookZ);
    this.camera.lookAt(this._look);

    // ── Position (snap on first frame, damp thereafter) ───────────────────────
    if (firstFrame) {
      this.camera.position.copy(this._pos);
      this.initialized = true;
    } else {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._pos.x, POS_DAMP, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._pos.y, POS_DAMP, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._pos.z, POS_DAMP, dt);
    }
  }

  private updateTitle(dt: number): void {
    // Title orbit: r=27, y=16.5, angle=elapsed·0.14+0.65.
    // Under reduced-motion, freeze at the starting angle (0.65 rad).
    const orbitAngle = this.reducedMotion ? 0.65 : this.elapsed * 0.14 + 0.65;
    const r = 27;
    this._pos.set(Math.cos(orbitAngle) * r, 16.5, Math.sin(orbitAngle) * r);
    this.camera.position.lerp(this._pos, Math.min(1, dt * TITLE_DAMP));
    this.camera.lookAt(1.5, 1.4, -2.5);
    // Reset gameplay state so the first gameplay frame re-seeds.
    this.yaw = AUTHORED_YAW;
    this.pitch = 0;
    this.initialized = false;
    this.lookX = 1.5;
    this.lookY = 1.4;
    this.lookZ = -2.5;
  }
}
