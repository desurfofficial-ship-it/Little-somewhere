import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraController, createCameraSnapshot } from './cameraController';
import { setFeedbackChannels, processFeedback, type FeedbackChannels, type FeedbackEventType } from './feedback';
import { screenToWorldMove, applyShellCutaway, collectShellSides, ZOOM_MAX, ZOOM_MIN } from './roomFraming';
import {
  createOcclusionRegistry,
  disposeOcclusion,
  probeOcclusion,
  registerOccluder,
  setAllOccluderTargets,
  updateOcclusionFades,
} from './occlusion';
import { PerfProbe } from './perfProbe';
import {
  CarryableItemId,
  CottageInteractableId,
  GameScreenState,
  InteractiveTarget,
  NpcAnimationState,
  PlayerLocation,
  PlayerPosture,
  PropInteractableId,
  ResidentId,
  ScreenVec2,
  SeasonType,
  TimePhase,
  Vec2,
  WeatherType,
  WorldState,
} from '../game/types';
import {
  RESIDENTS,
  RESIDENT_ORDER,
  getTimePhase,
} from '../game/residents';
import {
  createInitialNpcRuntime,
  stepSimulationInPlace,
} from '../game/simulation';
import {
  CARRYABLE_PROP_DEFS,
  PROP_INTERACTABLES,
  SEAT_SPOTS,
  distance2D,
  getGroundHeightAt,
  getPropInteractionMetrics,
  getSeatById,
  isPointWalkable,
} from '../game/worldMap';
import {
  computeSitGroundY,
  createInitialPlayerMotion,
  isInteriorLocation,
  PLAYER_SPRINT_SPEED,
  selectBestInteractiveTarget,
  stepPlayerMovement,
  wrapAngleDelta,
  getWorldPropActionLabel,
} from '../game/playerController';
import {
  COTTAGE_INTERACTABLES,
  computeChimneySmokeStrength,
  resolveAnySeatById,
} from '../game/cottage';
import { getActiveDecorCornerObstacle } from '../game/decorating';
import { GREENHOUSE_INTERACTABLES } from '../game/greenhouse';
import { BAKERY_INTERACTABLES } from '../game/bakery';
import { NOOK_INTERACTABLES } from '../game/bookNook';
import { NOOK_OCCUPANT_APPROACH_POS } from '../game/occupancy';
import { getSharedActivityDef } from '../game/activities';
import {
  computeLocationWaypoints,
  findNearestIndoorWalkablePoint,
  isLocationPointWalkable,
  occupantApproachPos,
} from '../game/walkability';
import { COPPERWHEEL_INTERACTABLES } from '../game/copperwheel';
import { WOODSHOP_INTERACTABLES } from '../game/woodshop';
import type {
  BakeryInteractableId,
  GreenhouseInteractableId,
  NookInteractableId,
  CopperwheelInteractableId,
  WoodshopInteractableId,
} from '../game/types';
import { computeWaypointPath } from '../game/navigation';
import { EXPLORATION_DISCOVERIES } from '../game/exploration';
import { GARDENS } from '../game/gardens';
import { getResidentAvailableQuestCue } from '../game/narrative';
import { composeEnvironmentState } from '../game/environment';
import { cozyAudio } from '../game/audio';
import { EnvironmentVisualController } from './environmentRenderer';
import {
  CharacterRig,
  FountainRig,
  GazeboRig,
} from './models';
import {
  createCobblestoneTexture,
  createContactShadowTexture,
  createFootstepDustTexture,
  createMeadowMacroTexture,
  createMeadowTexture,
  createOrchardSignTexture,
  createRoofShingleTexture,
  createLanternGlowTexture,
} from './textures';
import { MaterialPalette, STORYBOOK_PALETTE } from './materials';
import {
  buildStorybookJun,
  buildWillowLaneCourtyardProps,
  buildWillowMailbox,
  buildWillowStepCottage,
  updateWillowPrototypeMotion,
} from './prototypes/willowLaneDiorama';
import {
  addContactShadow,
  buildGroveTreesInstanced,
  buildHollowOakLandmark,
  buildMirrorPondAndBridge,
  buildPerimeterBorder,
} from './builders/vegetation';
import { flushStaticContactShadows, staticContactShadows } from './contactShadows';
import { buildMeadowDressing, buildStructureDressing } from './builders/botanicalDressing';
import { buildNeighborhoodFloraDressing } from './builders/neighborhoodFlora';
import {
  buildUpgradedGreenhousePlanters,
  buildUpgradedPorchHerbDisplay,
} from './botanicalCatalog';
import { buildWildHollows } from './builders/wilds';
import { buildPlazaGarlandRig } from './builders/plazaGarland';
import { buildOrchardLanternsRig } from './builders/orchardLanterns';
import { buildPondMosaicRig } from './builders/pondMosaic';
import { disposeAmbientMotion } from './ambientSway';
import { buildFernHollowOrchard } from './builders/orchard';
import { buildOrchardAmbientExtras, buildOrchardMicroLife } from './builders/orchardMicroLife';
import { buildNeighborhoodBirdsRig } from './builders/ambientBird';
import { buildPlazaLampPostsBatch } from './builders/plazaLamps';
import { buildAllReactiveRigs } from './builders/reactiveProps';
import { buildCobbleNetworkGeometry } from './builders/cobbleNetwork';
import { buildProgressionPresentation } from './progressionPresentation';
import { buildGardenBedRig, GardenBedRig, GardenBedSpec } from './builders/gardenBed';
import { buildWillowCottageInterior } from './builders/cottageInterior';
import {
  buildSunbeamGreenhouseDoorway,
  buildSunbeamGreenhouseInterior,
} from './builders/greenhouseInterior';
import { buildHearthCrumbInterior, buildHearthCrumbPorchDressing } from './builders/bakeryInterior';
import { PorchSeasonLife, applyPorchSeason } from './builders/porchSeasonLife';
import {
  buildLindenBookNookInterior,
  buildLindenBookNookPorchDressing,
} from './builders/bookNookInterior';
import {
  buildCopperwheelInterior,
  buildCopperwheelPorchDressing,
} from './builders/copperwheelInterior';
import { buildWoodshopInterior } from './builders/woodshopInterior';
import {
  buildCarryablePropMesh,
  buildStorybookBench,
  buildStorybookFountain,
  buildStorybookGazebo,
  buildStorybookNoticeboard,
  buildStorybookTeaCart,
} from './builders/landmarks';
import {
  buildBakeryCafeTables,
  buildStorybookArthurWorkshop,
  buildStorybookBakery,
  buildStorybookBarnabyWoodshop,
  buildStorybookBookNook,
  buildStorybookGreenhouse,
} from './builders/buildings';
import {
  CharacterAnimationOptions,
  animateCharacterRig,
  applySeasonalWardrobeEdge,
  buildStorybookCharacter,
} from './builders/characters';
import {
  createResidentFeelState,
  deriveResidentPoofCues,
  updateResidentMotionFeel,
} from './residentFeel';

export interface HudBubbleSnapshot {
  residentId: ResidentId;
  name: string;
  text: string;
}

export interface PlayerActionPulse {
  kind: 'wave' | 'interact' | 'talk' | 'gift';
  seq: number;
  focusPos?: Vec2;
}

export interface NeighborhoodCanvasProps {
  screenState: GameScreenState;
  worldRef: React.MutableRefObject<WorldState>;
  joystickVectorRef: React.MutableRefObject<ScreenVec2>;
  zoomRef: React.MutableRefObject<number>;
  bellRingCounter: number;
  fountainWishCounter?: number;
  pondSkipCounter?: number;
  isDialogueOpen: boolean;
  activeDialogueResidentId?: ResidentId | null;
  activePropId?: PropInteractableId | null;
  playerActionPulse?: PlayerActionPulse | null;
  onHudSync: (snapshot: {
    minuteOfDay: number;
    playerPos: Vec2;
    playerFacing: number;
    playerPosture: PlayerPosture;
    playerHeldItem: CarryableItemId | null;
    playerLocation: PlayerLocation;
    nearestTarget: InteractiveTarget | null;
    nearbyBubble: HudBubbleSnapshot | null;
    weather: WeatherType;
    season: SeasonType;
  }) => void;
  /**
   * WP-3 (audit-1e F-UX-1): fires once per newly-granted Wild Hollows discovery so
   * the HUD can surface the world's best beat instead of granting it silently.
   */
  onDiscoveryFound?: (discoveryName: string) => void;
  onFeedbackToast?: (message: string) => void;
  onSelectTarget: (target: InteractiveTarget) => void;
  /**
   * Living Depth WP-ζ (2026-12-06): WebGL context-loss recovery. Fires when
   * the canvas wants a fresh mount — on `webglcontextrestored` or when the
   * player taps the recovery overlay. App re-keys the canvas so React runs
   * the full dispose path and rebuilds a healthy context (the renderer-level
   * restore path cannot rebuild program caches or scene resources reliably
   * across a lost context). Previously context loss was a silent brick: no
   * listener existed, the loop kept rendering into a dead context, and no
   * recovery UI existed (the React error boundary only sees render errors,
   * not rAF throws).
   */
  onContextLossRestart?: () => void;
}

declare global {
  interface Window {
    /** BUILD 02 QA probe: contact-shadow batching stats (dev-gated with ?perf=1). */
    __LS_SCENE_STATS__?: () => { buckets: number; instancedDiscs: number; looseDiscs: number };
    __LS_CAMERA_SET__?: (z: number) => void;
    __LS_DRIFT_PROBE__?: () => { groveBase: string; groveTop: string; wildsBase: string | null; progress: number };
    __LS_CAMERA_GET__?: () => number;
  }
}

const _vec3A = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _ringAmber = new THREE.Color('#E5A93C');
const _ringGiftSage = new THREE.Color('#6FA873');
const _playerAnimOpts: CharacterAnimationOptions = {
  emotion: 'relaxed',
  lookYaw: 0,
  lookPitch: 0,
  bankAngle: 0,
  carrying: false,
  isMoving: false,
  carryPose: undefined,
};
const _npcAnimOpts: CharacterAnimationOptions = {
  emotion: 'relaxed',
  lookYaw: 0,
  lookPitch: 0,
  bankAngle: 0,
  carrying: false,
  isMoving: false,
};

// Pass 25: per-resident motion feel slots (bank/lean/squash), created once at
// module load — the resident animation loop mutates them in place, zero alloc.
const _residentFeelStates = RESIDENT_ORDER.map(() => createResidentFeelState());

function findNearestWalkablePoint(x: number, z: number, playerPos: Vec2): Vec2 | null {
  const cx = THREE.MathUtils.clamp(x, -23, 23);
  const cz = THREE.MathUtils.clamp(z, -21, 21);
  if (isPointWalkable(cx, cz, 0.48)) return { x: cx, z: cz };

  for (let r = 0.8; r <= 4.0; r += 0.8) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const nx = THREE.MathUtils.clamp(cx + Math.cos(ang) * r, -23, 23);
      const nz = THREE.MathUtils.clamp(cz + Math.sin(ang) * r, -21, 21);
      if (isPointWalkable(nx, nz, 0.48)) return { x: nx, z: nz };
    }
  }
  const midX = (playerPos.x + cx) * 0.5;
  const midZ = (playerPos.z + cz) * 0.5;
  return isPointWalkable(midX, midZ, 0.48) ? { x: midX, z: midZ } : null;
}


export const NeighborhoodCanvas: React.FC<NeighborhoodCanvasProps> = ({
  screenState,
  worldRef,
  joystickVectorRef,
  zoomRef,
  bellRingCounter,
  fountainWishCounter = 0,
  pondSkipCounter = 0,
  isDialogueOpen,
  activeDialogueResidentId = null,
  activePropId = null,
  playerActionPulse = null,
  onHudSync,
  onDiscoveryFound,
  onFeedbackToast,
  onSelectTarget,
  onContextLossRestart,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const screenStateRef = useRef<GameScreenState>(screenState);
  const dialogueOpenRef = useRef<boolean>(isDialogueOpen);
  const activeDialogueResidentRef = useRef<ResidentId | null>(activeDialogueResidentId);
  const activePropIdRef = useRef<PropInteractableId | null>(activePropId);
  const playerActionPulseRef = useRef<PlayerActionPulse | null>(playerActionPulse);
  const onHudSyncRef = useRef(onHudSync);
  const onDiscoveryFoundRef = useRef(onDiscoveryFound);
  const onFeedbackToastRef = useRef(onFeedbackToast);
  const onSelectTargetRef = useRef(onSelectTarget);
  const bellSwingVelRef = useRef(0);
  const lastBellCountRef = useRef(bellRingCounter);
  const lastFountainWishCountRef = useRef(fountainWishCounter);
  const lastPondSkipCountRef = useRef(pondSkipCounter);

  screenStateRef.current = screenState;
  dialogueOpenRef.current = isDialogueOpen;
  activeDialogueResidentRef.current = activeDialogueResidentId;
  activePropIdRef.current = activePropId;
  playerActionPulseRef.current = playerActionPulse;
  onHudSyncRef.current = onHudSync;
  onDiscoveryFoundRef.current = onDiscoveryFound;
  onFeedbackToastRef.current = onFeedbackToast;
  onSelectTargetRef.current = onSelectTarget;

  useEffect(() => {
    if (bellRingCounter > lastBellCountRef.current) {
      lastBellCountRef.current = bellRingCounter;
      bellSwingVelRef.current = 4.2;
      cozyAudio.playGazeboBell();
    }
  }, [bellRingCounter]);

  useEffect(() => {
    if (fountainWishCounter > lastFountainWishCountRef.current) {
      lastFountainWishCountRef.current = fountainWishCounter;
    }
  }, [fountainWishCounter]);

  useEffect(() => {
    if (pondSkipCounter > lastPondSkipCountRef.current) {
      lastPondSkipCountRef.current = pondSkipCounter;
    }
  }, [pondSkipCounter]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Visual QA performance probe (Doc 08 Phase 0.2): opt-in via ?perf=1 only.
    // Disabled probes cost nothing and never touch the DOM.
    const perfProbe = new PerfProbe(
      new URLSearchParams(window.location.search).get('perf') === '1',
    );
    if (perfProbe.enabled) {
      window.__LS_PERF__ = perfProbe;
      perfProbe.mountOverlay();
      // BUILD 02 QA probe: one-shot scene stats for the capture/QA harness
      // (dev-gated alongside the perf probe; counts contact-shadow batching).
      window.__LS_SCENE_STATS__ = () => {
        let buckets = 0;
        let instancedDiscs = 0;
        let looseDiscs = 0;
        scene.traverse((o) => {
          if ((o as THREE.InstancedMesh).isInstancedMesh && o.name === 'instanced_contact_shadows') {
            buckets += 1;
            instancedDiscs += (o as THREE.InstancedMesh).count;
          }
        });
        scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (
            mesh.isMesh &&
            mesh.material instanceof THREE.MeshBasicMaterial &&
            mesh.geometry instanceof THREE.PlaneGeometry &&
            Math.abs(mesh.rotation.x + Math.PI / 2) < 0.01
          ) {
            looseDiscs += 1;
          }
        });
        return { buckets, instancedDiscs, looseDiscs };
      };
    }
    // Camera QA hooks: the harness sets the zoom target directly (wheel
    // events + the 0.05 dt clamp make long damp settles unreliable under
    // SwiftShader throttling).
    window.__LS_CAMERA_SET__ = (z: number) => {
      zoomRef.current = THREE.MathUtils.clamp(z, ZOOM_MIN, ZOOM_MAX);
      // Snap the rig immediately: under SwiftShader throttling the position
      // damp needs dozens of wall-clock seconds to converge, which makes
      // zoom-framed QA captures unreliable. The next tick's damp accepts the
      // snapped position as its current value (desired == current → stable).
      const zz = zoomRef.current;
      const w = worldRef.current;
      const fx = w.playerPos?.x ?? 0;
      const fz = w.playerPos?.z ?? 0;
      cameraController.snapTo(fx, fz, zz);
    };
    window.__LS_CAMERA_GET__ = () => zoomRef.current;
    // BUILD 03 QA probe: live canopy-drift verification (dev/QA only, zero per-frame cost).
    window.__LS_DRIFT_PROBE__ = () => ({
      groveBase: `#${groveRig.crownBaseMat.color.getHexString()}`,
      groveTop: `#${groveRig.crownTopMat.color.getHexString()}`,
      wildsBase: wildsRig ? `#${wildsRig.crownBaseMat.color.getHexString()}` : null,
      progress: (worldRef.current.day - 1) % 10 / 9,
    });
    const sceneBuildStart = performance.now();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    // FLICKER FIX S1 (investigation R2): three r187 silently maps PCFSoftShadowMap to an
    // UNFILTERED single-tap BASIC lookup (the constant is deprecated and missing from the
    // r187 shadowMapTypeDefines map) — every shadow edge rendered as a hard 1-texel
    // stairstep. PCFShadowMap restores the intended 5-tap Vogel-disk filtered path;
    // the radius below softens edges to the authored storybook look (5 shadow-map
    // fetches per receiving fragment, negligible on mobile GPUs; software-GL path
    // keeps shadows off entirely).
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // FLICKER FIX D1: capture real device depth/aniso telemetry once (field data
    // closes the legacy-WebKit 16-bit fork — investigation R7).
    perfProbe.noteDeviceCapabilities(renderer);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // -----------------------------------------------------------------
    // Living Depth WP-ζ: WebGL context-loss recovery. iOS Safari and
    // Android Chrome kill GL contexts under memory pressure or prolonged
    // backgrounding; without listeners the loop kept rendering into a dead
    // context (uncaught rAF throws brick the game silently). Now: prevent
    // default (enables restore), stop the loop, show a storybook overlay;
    // restore or tap remounts the canvas through React.
    // -----------------------------------------------------------------
    let contextLost = false;
    const contextOverlay = document.createElement('div');
    contextOverlay.style.cssText =
      'position:absolute;inset:0;z-index:30;display:none;flex-direction:column;' +
      'align-items:center;justify-content:center;gap:14px;background:#FAF5ECF2;' +
      'font-family:Fraunces, Georgia, serif;color:#2D241E;text-align:center;padding:24px;';
    const contextTitle = document.createElement('p');
    contextTitle.style.cssText = 'margin:0;font-size:18px;font-weight:600;';
    contextTitle.textContent = 'The neighborhood paused for a breath';
    const contextButton = document.createElement('button');
    contextButton.type = 'button';
    contextButton.style.cssText =
      'min-height:44px;min-width:44px;padding:10px 22px;border-radius:14px;border:1px solid #D4C4AE;' +
      'background:#C86446;color:#FAF5EC;font-size:15px;cursor:pointer;';
    contextButton.textContent = 'Tap to return';
    contextButton.addEventListener('click', () => {
      onContextLossRestart?.();
    });
    contextOverlay.appendChild(contextTitle);
    contextOverlay.appendChild(contextButton);
    contextOverlay.setAttribute('role', 'alert');
    container.appendChild(contextOverlay);
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      contextOverlay.style.display = 'flex';
    };
    const handleContextRestored = () => {
      // Hide the overlay optimistically; the remount (fresh context, fresh
      // scene build) is the reliable recovery path.
      onContextLossRestart?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#DCEBF2');
    scene.fog = new THREE.Fog('#DCEBF2', 42, 86);

    const exteriorRoot = new THREE.Group();
    const interiorRoot = new THREE.Group();
    interiorRoot.visible = false;
    scene.add(exteriorRoot, interiorRoot);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environmentIntensity = 0.68;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(28, width / height, 0.5, 160);
    if (screenStateRef.current === 'playing') {
      const zoom = zoomRef.current;
      const pPos = worldRef.current.playerPos;
      camera.position.set(pPos.x + 19.5 * zoom, 18.2 * zoom, pPos.z + 19.5 * zoom);
      camera.lookAt(pPos.x, 1.0, pPos.z);
    } else {
      camera.position.set(18, 17, 18);
      camera.lookAt(0, 1.2, 0);
    }

    // The camera is a first-class testable controller
    // (cameraController.ts) — continuous yaw orbit, pitch band,
    // per-location profiles, damped look-target, occlusion probe scheduling.
    const cameraController = new CameraController(camera);
    // Camera Professionalization: honor prefers-reduced-motion for the 3D
    // camera layer (title orbit, dialogue zoom/drop, corner-lift). The CSS
    // layer already honors it for HUD animations — this closes the gap.
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let feedbackReducedMotion = reducedMotionQuery.matches;
    cameraController.setReducedMotion(feedbackReducedMotion);
    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      feedbackReducedMotion = e.matches;
      cameraController.setReducedMotion(e.matches);
    };
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    const cameraSnapshot = createCameraSnapshot();
    // Selective building/vegetation fade. Probes are
    // interval-scheduled by the controller; fades run on per-shell clones.
    const occlusion = createOcclusionRegistry();

    // Game Feel Feedback System: wire channels to existing audio/particle/camera infrastructure.
    const feedbackChannels: FeedbackChannels = {
      playAudio: (type: FeedbackEventType, pitch: number) => {
        switch (type) {
          case 'crop_harvest': cozyAudio.playUiTap(1.1 * pitch); break;
          case 'fishing_catch': cozyAudio.playUiTap(1.3 * pitch); break;
          case 'fishing_bite': cozyAudio.playUiTap(0.8 * pitch); break;
          case 'fishing_cast': cozyAudio.playWaterSplash(); break;
          case 'plant_water': cozyAudio.playWaterSplash(); break;
          case 'seed_plant': cozyAudio.playUiTap(0.9 * pitch); break;
          case 'cooking_action': cozyAudio.playKettleSteam(); break;
          case 'door_open': cozyAudio.playUiTap(0.85 * pitch); break;
          case 'furniture_sit': cozyAudio.playSitDown(); break;
          case 'furniture_stand': cozyAudio.playSitDown(); break;
          case 'discovery': cozyAudio.playMemoryChime(); break;
          case 'task_completed': cozyAudio.playMemoryChime(); break;
          case 'community_project_completed': cozyAudio.playGazeboBell(); break;
          case 'photo_captured': cozyAudio.playUiTap(1.15 * pitch); break;
          case 'npc_greeting': cozyAudio.playDialogueVoice(0); break;
          case 'gift_received': cozyAudio.playMemoryChime(); break;
          case 'ui_tap': cozyAudio.playUiTap(pitch); break;
          case 'ui_confirm': cozyAudio.playUiTap(1.1 * pitch); break;
          case 'ui_reject': cozyAudio.playUiTap(0.7 * pitch); break;
          default: cozyAudio.playUiTap(pitch); break;
        }
      },
      spawnParticles: (type: FeedbackEventType, pos: { x: number; z: number }, intensity: number) => {
        const count = Math.min(8, 2 + intensity * 2);
        if (type === 'crop_harvest' || type === 'discovery' || type === 'gift_received' || type === 'community_project_completed') {
          spawnChimeBurst(pos.x, 1.0, pos.z);
        } else if (type === 'fishing_catch' || type === 'plant_water') {
          spawnSplashBurst(pos.x, 0.3, pos.z, false);
        } else if (type === 'cooking_action') {
          // Cooking steam is handled by the hearth rig — no extra particles needed
        } else if (intensity >= 2) {
          spawnDustPoof(pos.x, 0.1, pos.z, 0, 0, 0.4, false);
        }
      },
      cameraImpulse: (intensity: number) => {
        // Subtle camera nudge — a tiny yaw delta that damps back naturally.
        // Not screen shake — a gentle "weight" feel for meaningful events.
        const nudge = (intensity - 2) * 0.003; // 0.003 rad at intensity 3, 0.006 at 4
        cameraController.addYawDelta(nudge);
      },
      showToast: (message: string) => {
        onFeedbackToastRef.current?.(message);
      },
      get reducedMotion() { return feedbackReducedMotion; },
    };
    setFeedbackChannels(feedbackChannels);

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#B5D7EB', '#7A664E', 0.54);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF1D0', 1.52);
    sunLight.position.set(22, 30, 16);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 4;
    // FLICKER FIX S2b (investigation R2, peripheral): far 85→95 keeps far-district
    // casters (Sorrel Hollow) inside the shadow depth range at the lowest sun angles.
    sunLight.shadow.camera.far = 95;
    const d = 28;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    // FLICKER FIX S1: soft filtered shadow edge (see the shadowMap.type note above).
    sunLight.shadow.radius = 2.5;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#C8DCF2', 0.45);
    rimLight.position.set(-18, 14, -20);
    scene.add(rimLight);

    // Procedural textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const meadowTex = createMeadowTexture(maxAniso);
    const meadowMacroTex = createMeadowMacroTexture(maxAniso);
    const cobbleTex = createCobblestoneTexture(maxAniso);
    const terracottaRoofTex = createRoofShingleTexture('#C46347', '#D97B5E', maxAniso);
    const sageRoofTex = createRoofShingleTexture('#5F8267', '#759B7D', maxAniso);
    const slateRoofTex = createRoofShingleTexture('#5D7082', '#73889C', maxAniso);
    const shadowTex = createContactShadowTexture();
    const orchardSignTex = createOrchardSignTexture();

    // Extended natural meadow floor (no boxed void)
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: meadowTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    // R-05: second UV channel drives the large-scale macro-variation lightMap
    // (repeat 2x2) so the 9x9 detail tiling of the meadow texture no longer reads.
    const groundGeo = new THREE.PlaneGeometry(110, 110);
    groundGeo.setAttribute('uv1', groundGeo.getAttribute('uv').clone());
    groundMat.lightMap = meadowMacroTex;
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    exteriorRoot.add(ground);

    // Shared storybook palette & reactive scene elements
    const palette = new MaterialPalette();
    const windowMaterials: THREE.MeshStandardMaterial[] = [];
    const prototypeLanternMats: THREE.MeshStandardMaterial[] = [];
    const flowerGroups: THREE.Group[] = [];

    // Cobblestone road & plaza slabs (offset by +0.02 on Y to prevent Z-fighting)
    // V6 carrier (Doc 09): cobble albedo stays the identity texture; the stone-course
    // roughness map makes mortar read rougher than stone faces (Doc 03 §5.1 T1),
    // and the controller deepens the winter value band (Doc 03 §2.2).
    const cobbleStoneRough = palette.mapBundle('stone')?.roughnessMap;
    let cobbleRoughMap: THREE.Texture | null = null;
    if (cobbleStoneRough) {
      // The cobble albedo repeats 4x4 (40 courses/tile); the stone-course
      // roughness family tiles 5x5 per repeat — clone at matching repeat so
      // mortar roughness lines up with the visible mortar lines (review fix).
      cobbleRoughMap = cobbleStoneRough.clone();
      cobbleRoughMap.wrapS = THREE.RepeatWrapping;
      cobbleRoughMap.wrapT = THREE.RepeatWrapping;
      // FLICKER FIX T2 (investigation R6): the stone-course map has 5 courses per tile
      // and the albedo 10 — matching the visible 40-course layout (repeat 8,8 on a
      // 4×4-albedo tiling) re-aligns mortar roughness with the visible mortar lines
      // (the old 4×4 clone put 20 roughness courses over 40 albedo courses).
      cobbleRoughMap.repeat.set(8, 8);
      cobbleRoughMap.needsUpdate = true;
      palette.registerTexture(cobbleRoughMap);
    }
    const cobbleMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: cobbleTex,
      roughnessMap: cobbleRoughMap,
      roughness: 0.86,
      metalness: 0.02,
    });

    // FLICKER FIX G1 (investigation R1): the plaza/lane network used to be EIGHT
    // overlapping BoxGeometry slabs whose tops all sat at exactly y=0.05 — ≈98 m² of
    // exactly-coplanar opaque surfaces (12 pairs, 4 triple zones) rasterizing 2-3
    // fragments per pixel with different per-strip UVs: the reported cobble flicker.
    // The unified surface below is built from the same authored rectangles (now owned
    // by src/game/groundSurfaces.ts, which also drives getGroundHeightAt) as ONE
    // exact rectangle union: a single fragment per pixel, skirts only at the true
    // network boundary, and world-aligned UVs that preserve the plaza's authored
    // stone density across every lane. The destRing/contact discs ride the same
    // contract, so decals and characters sit on the true slab top everywhere.
    const cobbleNetwork = new THREE.Mesh(buildCobbleNetworkGeometry().geometry, cobbleMat);
    cobbleNetwork.receiveShadow = true;
    cobbleNetwork.name = 'cobble_walk_network';
    exteriorRoot.add(cobbleNetwork);

    // Natural perimeter stone/cedar border, rolling distant hills & multi-lobe instanced grove
    exteriorRoot.add(buildPerimeterBorder(palette, shadowTex));
    const groveRig = buildGroveTreesInstanced(palette, isSoftwareGl);
    exteriorRoot.add(groveRig.group);
    registerOccluder(occlusion, groveRig.group, 'plaza-grove');

    // Instanced botanical dressing: clover cushions, grass tufts, wildflower
    // clumps & fieldstone pebbles across the meadow margins (5 draw calls,
    // collision-aware seeded placement)
    const meadowDressing = buildMeadowDressing(palette, isSoftwareGl);
    exteriorRoot.add(meadowDressing.group);
    // BUILD 02 (Doc 05 §3.2 relational dressing): clover/moss tufts settle the
    // template cottages into their lawns (2 instanced draw calls).
    const structureDressing = buildStructureDressing(palette);
    exteriorRoot.add(structureDressing.group);
    const neighborhoodFloraRig = buildNeighborhoodFloraDressing(
      palette,
      shadowTex,
      isSoftwareGl,
    );
    exteriorRoot.add(neighborhoodFloraRig.group);

    // Fern Hollow Orchard — Milestone 3 north district landmark (instanced
    // crabapple trees sharing the grove season-tint materials, gate, ladder,
    // harvest corner, bee skep, stepping stones)
    const orchardRig = buildFernHollowOrchard({
      palette,
      shadowTex,
      signTex: orchardSignTex,
      isSoftwareGl,
    });
    exteriorRoot.add(orchardRig.group);

    // Fern Hollow micro-life: blossom butterflies + skep bees (weather-gated
    // by the environment controller, updated in its section 6)
    const orchardMicroLifeRig = buildOrchardMicroLife({ isSoftwareGl });
    exteriorRoot.add(orchardMicroLifeRig.group);

    // Fern Hollow ambient extras: 3 articulated orchard songbirds + seasonal blossom/leaf drift
    const orchardAmbientExtrasRig = buildOrchardAmbientExtras({
      isSoftwareGl,
      palette,
      shadowTex,
    });
    exteriorRoot.add(orchardAmbientExtrasRig.group);

    // Mirror Pond, Cedar Bridge & Plaza Noticeboard living songbirds
    const neighborhoodBirdsRig = buildNeighborhoodBirdsRig({
      palette,
      shadowTex,
    });
    exteriorRoot.add(neighborhoodBirdsRig.group);

    // Gardening Expansion — five outdoor garden bed rigs. Each is built once
    // from the GARDENS registry + PROP_INTERACTABLES positions, added to the
    // exterior root, and updated each tick from world.gardens state.
    const gardenBedRigs: Array<{ rig: GardenBedRig; gardenId: string }> = [];
    for (const def of GARDENS) {
      const propDef = PROP_INTERACTABLES.find((p) => p.id === def.anchorPropId);
      if (!propDef) continue;
      const spec: GardenBedSpec = {
        x: propDef.x,
        z: propDef.z,
        width: 1.8,
        depth: 0.9,
        plotCount: def.plotCount,
      };
      const rig = buildGardenBedRig(palette, shadowTex, spec);
      exteriorRoot.add(rig.group);
      gardenBedRigs.push({ rig, gardenId: def.id });
    }

    const willowProtoCtx = {
      palette,
      shadowTex,
      terracottaRoofTex,
      windowMaterials,
      lanternMaterials: prototypeLanternMats,
      flowerGroups,
    };

    const buildingCtx = {
      palette,
      shadowTex,
      terracottaRoofTex,
      sageRoofTex,
      slateRoofTex,
      windowMaterials,
      lanternMaterials: prototypeLanternMats,
      flowerGroups,
    };

    // Build Neighborhood Buildings (all pivoted at y = 0)
    // 1. Player Cottage Prototype (Willow Step Cottage + Courtyard + Mailbox)
    const willowCottage = buildWillowStepCottage(willowProtoCtx);
    willowCottage.group.position.set(-14.5, 0, 10.0);
    exteriorRoot.add(willowCottage.group);
    registerOccluder(occlusion, willowCottage.group, 'cottage');

    const willowCourtyard = buildWillowLaneCourtyardProps(willowProtoCtx);
    exteriorRoot.add(willowCourtyard.group);

    const willowMailbox = buildWillowMailbox(willowProtoCtx);
    willowMailbox.group.position.set(-9.8, 0, 7.2);
    exteriorRoot.add(willowMailbox.group);
    const mbFlag = willowMailbox.flagMesh;

    // 2. Hearth & Crumb Bakery (Clara) + Reactive Outdoor Café Tables
    const bakeryBuilding = buildStorybookBakery(buildingCtx);
    exteriorRoot.add(bakeryBuilding);
    registerOccluder(occlusion, bakeryBuilding, 'bakery');
    const bakeryTablesGroup = buildBakeryCafeTables(palette, shadowTex);
    exteriorRoot.add(bakeryTablesGroup);

    // 3. Linden Book Nook (Nora)
    const bookNookBuilding = buildStorybookBookNook(buildingCtx);
    exteriorRoot.add(bookNookBuilding);
    registerOccluder(occlusion, bookNookBuilding, 'book-nook');

    // 4. Copperwheel Cottage (Arthur)
    const workshopBuilding = buildStorybookArthurWorkshop(buildingCtx);
    exteriorRoot.add(workshopBuilding);
    registerOccluder(occlusion, workshopBuilding, 'copperwheel-workshop');

    // 5. Sunbeam Greenhouse (Mina) — glass shell self-skips (already transparent)
    const greenhouseBuilding = buildStorybookGreenhouse(buildingCtx);
    exteriorRoot.add(greenhouseBuilding);
    registerOccluder(occlusion, greenhouseBuilding, 'greenhouse');

    // 6. Pinecone Woodshop (Barnaby)
    const woodshopBuilding = buildStorybookBarnabyWoodshop(buildingCtx);
    exteriorRoot.add(woodshopBuilding);
    registerOccluder(occlusion, woodshopBuilding, 'woodshop');

    // 7. Old Bell Gazebo (Centerpiece Landmark!)
    const gazeboRig: GazeboRig = buildStorybookGazebo(palette, shadowTex, sageRoofTex);
    exteriorRoot.add(gazeboRig.group);

    // 8. Mossy Stone Fountain
    const fountainRig: FountainRig = buildStorybookFountain(palette, shadowTex);
    exteriorRoot.add(fountainRig.group);

    // 9. Sora's Tea Cart & Neighborhood Noticeboard
    exteriorRoot.add(buildStorybookTeaCart(palette, shadowTex));
    const noticeboardRig = buildStorybookNoticeboard(palette, shadowTex, terracottaRoofTex);
    exteriorRoot.add(noticeboardRig.group);

    // 10. Mirror Pond, Arched Cedar Bridge & Gnarled Hollow Oak
    const pondRig = buildMirrorPondAndBridge(palette, shadowTex, prototypeLanternMats);
    exteriorRoot.add(pondRig.group);
    const hollowOakRig = buildHollowOakLandmark(palette, shadowTex);
    exteriorRoot.add(hollowOakRig.group);
    registerOccluder(occlusion, hollowOakRig.group, 'hollow-oak');
    const oakGlint = hollowOakRig.oakGlint;

    // 10c. The Wild Hollows — Foxglove Rise, Sorrel Hollow, Marigold Lane, Bee Line
    //      (Build 10; obstacle twins live in worldMap CIRCLE/BOX_OBSTACLES)
    const wildsRig = buildWildHollows(palette, shadowTex, isSoftwareGl);
    exteriorRoot.add(wildsRig.group);

    // 10b. Everyday Life Outdoor Activity Props (porch herb box, greenhouse herb tray, pond driftwood nook)
    const porchHerbGroup = buildUpgradedPorchHerbDisplay(palette, shadowTex);
    exteriorRoot.add(porchHerbGroup);
    const ghPlanterGroup = buildUpgradedGreenhousePlanters(palette, shadowTex);
    exteriorRoot.add(ghPlanterGroup);
    {
      const cedarMat = palette.standard(STORYBOOK_PALETTE.cedarWarm, 0.72, 0.02);
      const driftMat = palette.standard('#A89882', 0.86, 0.0);
      const glassMat = palette.standard('#E5A93C', 0.22, 0.15);

      // Mirror Pond East Driftwood & Curio Basket Nook
      const driftwoodGroup = new THREE.Group();
      // Slice W1: driftwood nook relocated to the pond east lobe's bank
      // (worldMap pond_driftwood row 6.9, 14.5 — same contract, new shore).
      driftwoodGroup.position.set(6.9, 0, 14.5);
      addContactShadow(driftwoodGroup, shadowTex, 1.1, 0.9, 0.35, 0.015);
      const driftLog = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.05, 8), driftMat);
      driftLog.rotation.x = Math.PI / 2;
      driftLog.rotation.z = 0.42;
      driftLog.position.set(0, 0.12, 0);
      driftLog.castShadow = true;
      const reedBasket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.22, 9), cedarMat);
      reedBasket.position.set(-0.22, 0.11, -0.28);
      const pebbleA = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), glassMat);
      pebbleA.scale.set(1.2, 0.65, 1.0);
      pebbleA.position.set(-0.22, 0.22, -0.28);
      driftwoodGroup.add(driftLog, reedBasket, pebbleA);
      exteriorRoot.add(driftwoodGroup);
    }

    // 11. Plaza Stone/Iron Lamps & Festoon Lantern Strands
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#FFE6A3',
      emissive: new THREE.Color('#FFAA3B'),
      emissiveIntensity: 0.22,
      roughness: 0.2,
    });
    // BUILD 02 (Doc 05 §3.2 P3): the shared lantern glass gains the warm
    // gradient emissive map — plaza lamps + festoons read as pools of light at
    // dusk. The dusk intensity schedule in environmentRenderer is untouched.
    lanternMat.emissiveMap = createLanternGlowTexture(4);
    lanternMat.needsUpdate = true;
    palette.registerTexture(lanternMat.emissiveMap);
    const plazaLampsRig = buildPlazaLampPostsBatch({
      palette,
      shadowTex,
      lanternMat,
      castShadow: !isSoftwareGl,
    });
    exteriorRoot.add(plazaLampsRig.group);
    const festoonGroup = new THREE.Group();

    // Festoon lantern bulbs + overhead swag wire strung across plaza
    const wireMat = palette.standard('#3E3B39', 0.65, 0.4);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const fx = THREE.MathUtils.lerp(-5.8, 5.8, t);
      const sag = Math.sin(t * Math.PI) * 0.65;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternMat);
      bulb.position.set(fx, 3.25 - sag, -5.2);
      festoonGroup.add(bulb);
      if (i < 8) {
        const nt = (i + 1) / 8;
        const nfx = THREE.MathUtils.lerp(-5.8, 5.8, nt);
        const nsag = Math.sin(nt * Math.PI) * 0.65;
        const dx = nfx - fx;
        const dy = (3.25 - nsag) - (3.25 - sag);
        const segLen = Math.hypot(dx, dy);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, segLen, 4), wireMat);
        seg.position.set((fx + nfx) * 0.5, 3.36 - (sag + nsag) * 0.5, -5.2);
        seg.rotation.z = Math.PI / 2 - Math.atan2(dy, dx);
        festoonGroup.add(seg);
      }
    }
    festoonGroup.visible = false;
    exteriorRoot.add(festoonGroup);

    // Stage 2: Plaza Garlands progressive visual rig (extracted to builders/plazaGarland.ts).
    const garlandRig = buildPlazaGarlandRig(palette);
    exteriorRoot.add(garlandRig.group);
    // Stage 2: Orchard Lanterns progressive visual rig (community-project lanterns).
    const orchardLanternRig = buildOrchardLanternsRig(palette);
    exteriorRoot.add(orchardLanternRig.group);
    // Stage 2: Pond Mosaic progressive visual rig (proud-geometry tesserae on pier step).
    const pondMosaicRig = buildPondMosaicRig(palette);
    exteriorRoot.add(pondMosaicRig.group);

    // BUILD 03 (Doc 07 §5): progression presentation rigs — all storyline props,
    // tokens, echoes, and exploration marks, pre-built hidden and toggled by the
    // derived state inside the renderer's revision-gated static block. Mounted
    // BEFORE flushStaticContactShadows so their static contact discs batch.
    function buildAndMountProgressionRigs() {
      const rigs = buildProgressionPresentation({ palette, shadowTex, isSoftwareGl });
      exteriorRoot.add(rigs.group);
      return rigs;
    }

    // Reactive micro-props & pooled ambient life (environment hooks + micro-life)
    function buildAndMountReactiveRigs() {
      const rigs = buildAllReactiveRigs(palette, isSoftwareGl);
      exteriorRoot.add(
        rigs.pastryBasket.group,
        rigs.greenhouseStage.group,
        rigs.porchLamp.group,
        rigs.puddles.mesh,
        rigs.butterflies.wingsL,
        rigs.butterflies.wingsR,
        rigs.butterflies.bodies,
        rigs.fireflies.mesh,
        rigs.pondSparkles.mesh,
        rigs.chimneyWisps.mesh,
      );
      return rigs;
    }

    const progressionRigs = buildAndMountProgressionRigs();

    const envController = new EnvironmentVisualController({
      scene,
      exteriorRoot,
      groundMat,
      cobbleMat,
      groveRig,
      hemiLight,
      sunLight,
      rimLight,
      windowMaterials,
      willowWindowMaterials: willowCottage.windowMats,
      lanternMat,
      prototypeLanternMats,
      flowerGroups,
      gazeboRig,
      fountainRig,
      pondRig,
      bakeryTablesGroup,
      festoonGroup,
      noticeboardRig,
      oakGlint,
      mbFlag,
      willowMailbox,
      bellSwingVelRef,
      isSoftwareGl,
      reactiveRigs: buildAndMountReactiveRigs(),
      progressionRigs,
      meadowDressing: meadowDressing,
      neighborhoodFloraRig,
      orchardRig,
      orchardMicroLife: orchardMicroLifeRig,
      orchardAmbientExtras: orchardAmbientExtrasRig,
      neighborhoodBirds: neighborhoodBirdsRig,
      wildsRig,
      garlandRig,
      orchardRig2: orchardLanternRig,
      pondMosaicRig,
    });

    // Willow Step Cottage Interior Cutaway Diorama (toggles cleanly via interiorRoot)
    const cottageInteriorRig = buildWillowCottageInterior(palette, shadowTex);
    interiorRoot.add(cottageInteriorRig.group);
    // BUILD 02: each interior rig is a contact-shadow batch boundary — its
    // static discs batch INSIDE the group so visibility follows the room.
    cottageInteriorRig.group.userData.contactBatchRoot = true;

    // Sunbeam Greenhouse Interior Cutaway Diorama (M3 Build 6 — same cutaway contract)
    const greenhouseInteriorRig = buildSunbeamGreenhouseInterior(palette, shadowTex, { isSoftwareGl });
    greenhouseInteriorRig.group.visible = false;
    interiorRoot.add(greenhouseInteriorRig.group);
    greenhouseInteriorRig.group.userData.contactBatchRoot = true;

    // Hearth & Crumb Bakery Interior Cutaway Diorama (M3 Build 7 — same cutaway contract)
    const bakeryInteriorRig = buildHearthCrumbInterior(palette, shadowTex, { isSoftwareGl });
    bakeryInteriorRig.group.visible = false;
    interiorRoot.add(bakeryInteriorRig.group);
    bakeryInteriorRig.group.userData.contactBatchRoot = true;

    // Linden Book Nook Interior Cutaway Diorama (M3 Build 8 — same cutaway contract)
    const nookInteriorRig = buildLindenBookNookInterior(palette, shadowTex, { isSoftwareGl });
    nookInteriorRig.group.visible = false;
    interiorRoot.add(nookInteriorRig.group);
    nookInteriorRig.group.userData.contactBatchRoot = true;

    // Living Relationships (LR-2): indoor resident rig for hosted Book Nook visits
    const nookOccupantRig = buildStorybookCharacter(
      RESIDENTS.nora.appearance,
      palette,
      shadowTex,
      'nora',
    );
    nookOccupantRig.root.visible = false;
    const nookOccupantHitGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.85, 8);
    const nookOccupantHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const nookOccupantHitProxy = new THREE.Mesh(nookOccupantHitGeo, nookOccupantHitMat);
    nookOccupantHitProxy.position.y = 0.92;
    nookOccupantHitProxy.userData = { targetKind: 'resident', targetId: 'nora' };
    nookOccupantRig.root.add(nookOccupantHitProxy);
    nookInteriorRig.group.add(nookOccupantRig.root);
    const nookInteractablesWithOccupant: THREE.Object3D[] = [
      ...nookInteriorRig.hitProxies,
      nookOccupantHitProxy,
    ];

    // LR-3 D8 (doc 05 §8.1): the bakery gains its own occupant rig from the
    // same venue-agnostic pattern — Clara seated at the café corner during a
    // live pastry session, hit proxy routing to her with def-derived walk
    // destination and labels. No second math copy: the per-frame sync below
    // loops over both (venue, rig) pairs.
    const bakeryOccupantRig = buildStorybookCharacter(
      RESIDENTS.clara.appearance,
      palette,
      shadowTex,
      'clara',
    );
    bakeryOccupantRig.root.visible = false;
    const bakeryOccupantHitGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.85, 8);
    const bakeryOccupantHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const bakeryOccupantHitProxy = new THREE.Mesh(bakeryOccupantHitGeo, bakeryOccupantHitMat);
    bakeryOccupantHitProxy.position.y = 0.92;
    bakeryOccupantHitProxy.userData = { targetKind: 'resident', targetId: 'clara' };
    bakeryOccupantRig.root.add(bakeryOccupantHitProxy);
    bakeryInteriorRig.group.add(bakeryOccupantRig.root);
    const bakeryInteractablesWithOccupant: THREE.Object3D[] = [
      ...bakeryInteriorRig.hitProxies,
      bakeryOccupantHitProxy,
    ];

    // Copperwheel Cottage Interior Cutaway Diorama (M3 Build 9 — same cutaway contract)
    const copperwheelInteriorRig = buildCopperwheelInterior(palette, shadowTex, { isSoftwareGl });
    copperwheelInteriorRig.group.visible = false;
    interiorRoot.add(copperwheelInteriorRig.group);
    copperwheelInteriorRig.group.userData.contactBatchRoot = true;

    // Living Relationships (LR-5): indoor Arthur rig standing at Copperwheel workbench
    const copperwheelOccupantRig = buildStorybookCharacter(
      RESIDENTS.arthur.appearance,
      palette,
      shadowTex,
      'arthur',
    );
    copperwheelOccupantRig.root.visible = false;
    const copperwheelOccupantHitGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.85, 8);
    const copperwheelOccupantHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const copperwheelOccupantHitProxy = new THREE.Mesh(
      copperwheelOccupantHitGeo,
      copperwheelOccupantHitMat,
    );
    copperwheelOccupantHitProxy.position.y = 0.92;
    copperwheelOccupantHitProxy.userData = { targetKind: 'resident', targetId: 'arthur' };
    copperwheelOccupantRig.root.add(copperwheelOccupantHitProxy);
    copperwheelInteriorRig.group.add(copperwheelOccupantRig.root);
    const copperwheelInteractablesWithOccupant: THREE.Object3D[] = [
      ...copperwheelInteriorRig.hitProxies,
      copperwheelOccupantHitProxy,
    ];

    // WP-C: Pinecone Woodshop Interior Cutaway Diorama — same cutaway contract,
    // Barnaby hosts through the generic occupancy slot when a shop-tea invite
    // is live (work pose at the tea-corner stool).
    const woodshopInteriorRig = buildWoodshopInterior(palette, shadowTex, { isSoftwareGl });
    woodshopInteriorRig.group.visible = false;
    interiorRoot.add(woodshopInteriorRig.group);
    woodshopInteriorRig.group.userData.contactBatchRoot = true;

    // Living Relationships (WP-C): indoor Barnaby rig at the tea corner stool
    const woodshopOccupantRig = buildStorybookCharacter(
      RESIDENTS.barnaby.appearance,
      palette,
      shadowTex,
      'barnaby',
    );
    woodshopOccupantRig.root.visible = false;
    const woodshopOccupantHitGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.85, 8);
    const woodshopOccupantHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const woodshopOccupantHitProxy = new THREE.Mesh(woodshopOccupantHitGeo, woodshopOccupantHitMat);
    woodshopOccupantHitProxy.position.y = 0.92;
    woodshopOccupantHitProxy.userData = { targetKind: 'resident', targetId: 'barnaby' };
    woodshopOccupantRig.root.add(woodshopOccupantHitProxy);
    woodshopInteriorRig.group.add(woodshopOccupantRig.root);
    const woodshopInteractablesWithOccupant: THREE.Object3D[] = [
      ...woodshopInteriorRig.hitProxies,
      woodshopOccupantHitProxy,
    ];

    const occupantRigConfigs: ReadonlyArray<{
      venue: PlayerLocation;
      rig: ReturnType<typeof buildStorybookCharacter>;
      pose: 'sit' | 'work';
      seatedReading: boolean;
    }> = [
      { venue: 'nook_interior', rig: nookOccupantRig, pose: 'sit', seatedReading: true },
      { venue: 'bakery_interior', rig: bakeryOccupantRig, pose: 'sit', seatedReading: true },
      { venue: 'copperwheel_interior', rig: copperwheelOccupantRig, pose: 'work', seatedReading: false },
      { venue: 'woodshop_interior', rig: woodshopOccupantRig, pose: 'work', seatedReading: false },
    ];

    // Collect the tagged shell walls once per interior
    // rig; the per-frame cutaway hides near-camera full walls so rotation never
    // blocks the room. Greenhouse is a glass shell — untagged, never hidden.
    const cottageShellSides = collectShellSides(cottageInteriorRig.group);
    const bakeryShellSides = collectShellSides(bakeryInteriorRig.group);
    const nookShellSides = collectShellSides(nookInteriorRig.group);
    const copperwheelShellSides = collectShellSides(copperwheelInteriorRig.group);
    const woodshopShellSides = collectShellSides(woodshopInteriorRig.group);

    // Exterior Sunbeam Greenhouse doorway on the west glass wall (M3 Build 6).
    // Phase A reconciliation: the leaf now sits IN the west glazing plane
    // (world x 11.53 = glass face 14.3 - 2.775) instead of floating 0.39 m proud
    // of it; the gabled vestibule in buildStorybookGreenhouse wraps this anchor and
    // the door proxy / approach constants at (10.15, 3.2) are untouched.
    const greenhouseDoorway = buildSunbeamGreenhouseDoorway(palette, shadowTex);
    greenhouseDoorway.position.set(11.53, 0, 3.2);
    greenhouseDoorway.rotation.y = -Math.PI / 2; // face west toward the plaza
    exteriorRoot.add(greenhouseDoorway);

    // Exterior Hearth & Crumb porch dressing on the existing south door (M3 Build 7)
    // WP-B1: follows the south wall from z -8.16 to -8.04 (core 6.0 deep, group at -11.0)
    const bakeryPorchDressing = buildHearthCrumbPorchDressing(palette, shadowTex);
    bakeryPorchDressing.position.set(-12.4, 0, -8.04);
    exteriorRoot.add(bakeryPorchDressing);
    const bakeryPorchLife = bakeryPorchDressing.userData.porchSeasonLife as PorchSeasonLife;

    // Exterior Linden Book Nook porch dressing on the existing east door (M3 Build 8)
    const nookPorchDressing = buildLindenBookNookPorchDressing(palette, shadowTex);
    nookPorchDressing.position.set(-13.1, 0, -1.0);
    nookPorchDressing.rotation.y = Math.PI / 2; // face east toward the lane
    exteriorRoot.add(nookPorchDressing);
    const nookPorchLife = nookPorchDressing.userData.porchSeasonLife as PorchSeasonLife;

    // Exterior Copperwheel porch dressing on the existing south door (M3 Build 9)
    const copperwheelPorchDressing = buildCopperwheelPorchDressing(palette, shadowTex);
    // WP-B3: follows the copperwheel door migration (+0.5 east).
    copperwheelPorchDressing.position.set(13.6, 0, -8.72);
    exteriorRoot.add(copperwheelPorchDressing);
    // BUILD 02: Copperwheel's porch joins the seasons (Doc 05 §2.2 P1).
    const copperwheelPorchLife = copperwheelPorchDressing.userData.porchSeasonLife as PorchSeasonLife;

    // Tap-to-walk destination indicator ring
    const destRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 20),
      new THREE.MeshBasicMaterial({
        color: '#E5A93C',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    destRing.rotation.x = -Math.PI / 2;
    // FLICKER FIX G2 (investigation R4): the ring used to sit at logical-ground + 0.05,
    // i.e. EXACTLY the cobble slab top on every strip (per-pixel z-fight on every plaza
    // tap). It now rides the true surface with the shared decal clearance.
    destRing.position.y = 0.012;
    destRing.visible = false;
    scene.add(destRing);

    // Golden chime particle ring buffer (Zero-GC pooled for Gazebo Bell)
    const chimePoolCount = 16;
    const chimeGeo = new THREE.OctahedronGeometry(0.12, 0);
    const chimeMat = new THREE.MeshBasicMaterial({ color: '#FFE082', transparent: true, opacity: 0.9 });
    const chimeParticles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
    for (let i = 0; i < chimePoolCount; i++) {
      const m = new THREE.Mesh(chimeGeo, chimeMat);
      m.visible = false;
      exteriorRoot.add(m);
      chimeParticles.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }

    // Translucent aqua/white splash droplet ring buffer (Zero-GC pooled for Pond skip & Fountain coin wish)
    const splashPoolCount = 16;
    const splashGeo = new THREE.SphereGeometry(0.055, 6, 5);
    const splashMat = new THREE.MeshBasicMaterial({
      color: '#EAF9FC',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const splashParticles: Array<{
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
      floorY: number;
    }> = [];
    for (let i = 0; i < splashPoolCount; i++) {
      const m = new THREE.Mesh(splashGeo, splashMat);
      m.visible = false;
      exteriorRoot.add(m);
      splashParticles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, floorY: 0.1 });
    }

    // Soft footstep dust poof ring buffer (Zero-GC pooled sprites for run/sprint
    // steps & hard-brake skids). Parented to the scene so a puff spawned at a
    // doorway still fades cleanly even if the scene switches mid-life.
    const dustTex = createFootstepDustTexture();
    const dustParticles: Array<{
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      vel: THREE.Vector3;
      life: number;
      maxLife: number;
      maxOpacity: number;
      baseScale: number;
    }> = [];
    // Pass 26: pool widened 18 -> 26 so resident footstep/skid poofs can share
    // the ring buffer with the player's without starving either side.
    for (let i = 0; i < 26; i++) {
      const mat = new THREE.SpriteMaterial({
        map: dustTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 5;
      scene.add(sp);
      dustParticles.push({
        sprite: sp,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.42,
        maxOpacity: 0.5,
        baseScale: 0.22,
      });
    }
    let dustFootSign = 1;
    let prevSkidForDust = 0;
    let impactSquashEnv = 0;

    function spawnDustPoof(
      x: number,
      y: number,
      z: number,
      velX: number,
      velZ: number,
      strength: number,
      indoor: boolean,
    ): void {
      for (const p of dustParticles) {
        if (p.life > 0) continue;
        p.maxLife = 0.34 + Math.random() * 0.12;
        p.life = p.maxLife;
        p.maxOpacity = (indoor ? 0.28 : 0.5) * (0.55 + strength * 0.45);
        p.baseScale = 0.15 + strength * 0.15 + Math.random() * 0.05;
        p.sprite.position.set(x + (Math.random() - 0.5) * 0.1, y + 0.07, z + (Math.random() - 0.5) * 0.1);
        p.vel.set(velX + (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.3, velZ + (Math.random() - 0.5) * 0.3);
        p.sprite.visible = true;
        return;
      }
    }

    // Build Player & 9 Resident Character Rigs (Storybook Diorama standard)
    const playerRig: CharacterRig = buildStorybookCharacter(
      {
        coatColor: '#D46E51',
        shirtColor: '#FAF4E8',
        hairColor: '#433027',
        skinColor: '#F0C5A7',
        accentColor: '#6E9A74',
        hatStyle: 'beret',
        propType: 'none',
        heightScale: 1.0,
      },
      palette,
      shadowTex,
      'player',
    );
    playerRig.root.position.set(
      worldRef.current.playerPos.x,
      // FLICKER FIX G2 + adversarial review finding 4: interiors ride their own floor
      // plane (0) — the exterior cobble contract applies outdoors only.
      isInteriorLocation(worldRef.current.playerLocation)
        ? 0
        : getGroundHeightAt(worldRef.current.playerPos.x, worldRef.current.playerPos.z),
      worldRef.current.playerPos.z,
    );
    playerRig.root.rotation.y = worldRef.current.playerFacing;
    scene.add(playerRig.root);

    const residentRigs = {} as Record<ResidentId, CharacterRig>;
    const interactableMeshes: THREE.Object3D[] = [];
    if (!worldRef.current.npcRuntime) {
      worldRef.current.npcRuntime = createInitialNpcRuntime(
        worldRef.current.minuteOfDay,
        worldRef.current.flags.claraArthurReconciled,
      );
    }

    for (const id of RESIDENT_ORDER) {
      const def = RESIDENTS[id];
      const rig =
        id === 'jun'
          ? buildStorybookJun(def.appearance, palette, shadowTex)
          : buildStorybookCharacter(def.appearance, palette, shadowTex, id);
      const rt = worldRef.current.npcRuntime[id];
      rig.root.position.set(rt.position.x, getGroundHeightAt(rt.position.x, rt.position.z), rt.position.z);
      rig.root.rotation.y = rt.facing;
      rig.root.userData = { targetKind: 'resident', targetId: id };

      // Simple invisible raycast cylinder per resident
      const hitProxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 1.9, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitProxy.position.y = 0.95;
      hitProxy.userData = { targetKind: 'resident', targetId: id };
      rig.root.add(hitProxy);
      interactableMeshes.push(hitProxy);

      residentRigs[id] = rig;
      exteriorRoot.add(rig.root);
    }

    // Add invisible raycast proxies for interactive landmark props (full-perimeter proxies for Fountain & Mirror Pond)
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    for (const prop of PROP_INTERACTABLES) {
      if (prop.id === 'fountain_plaza') {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 2.5, 12), proxyMat);
        hit.position.set(0, 1.25, 1.5);
        hit.userData = { targetKind: 'prop', targetId: prop.id };
        exteriorRoot.add(hit);
        interactableMeshes.push(hit);
      } else if (prop.id === 'mirror_pond') {
        const basinHit = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.1, 4.9), proxyMat);
        basinHit.position.set(1.85, 0.55, 14.0);
        basinHit.userData = { targetKind: 'prop', targetId: prop.id };
        const ledgeHit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.4, 8), proxyMat);
        ledgeHit.position.set(1.8, 0.7, 11.5);
        ledgeHit.userData = { targetKind: 'prop', targetId: prop.id };
        const pierHit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.5), proxyMat);
        pierHit.position.set(2.22, 0.55, 15.9);
        pierHit.userData = { targetKind: 'prop', targetId: prop.id };
        exteriorRoot.add(basinHit, ledgeHit, pierHit);
        interactableMeshes.push(basinHit, ledgeHit, pierHit);
      } else if (prop.id === 'orchard_skep') {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.0, 8), proxyMat);
        hit.position.set(4.9, 1.0, -16.3);
        hit.userData = { targetKind: 'prop', targetId: prop.id };
        exteriorRoot.add(hit);
        interactableMeshes.push(hit);
      } else if (prop.id === 'greenhouse_door') {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.3, 8), proxyMat);
        hit.position.set(10.98, 1.15, 3.2);
        hit.userData = { targetKind: 'prop', targetId: prop.id };
        exteriorRoot.add(hit);
        interactableMeshes.push(hit);
      } else {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.2, 8), proxyMat);
        hit.position.set(prop.x, 1.1, prop.z);
        hit.userData = { targetKind: 'prop', targetId: prop.id };
        exteriorRoot.add(hit);
        interactableMeshes.push(hit);
      }
    }

    // 11b. Wild Hollows interactable tap proxies (Build 10)
    {
      const wildProxyMat = new THREE.MeshBasicMaterial({ visible: false });
      const wildProxies: Array<{ x: number; y: number; z: number; r: number; id: string }> = [
        { x: -21.4, y: 1.1, z: 19.0, r: 0.85, id: 'old_stone_well' },
        { x: 21.45, y: 1.25, z: 19.1, r: 0.8, id: 'rise_vista' },
        { x: 20.3, y: 0.45, z: 2.5, r: 0.85, id: 'marigold_bank' },
        { x: 11.0, y: 0.5, z: -19.7, r: 0.8, id: 'wild_bee_log' },
      ];
      for (const wp of wildProxies) {
        const hit = new THREE.Mesh(new THREE.CylinderGeometry(wp.r, wp.r, 1.5, 8), wildProxyMat);
        hit.position.set(wp.x, wp.y, wp.z);
        hit.userData = { targetKind: 'prop', targetId: wp.id };
        exteriorRoot.add(hit);
        interactableMeshes.push(hit);
      }
    }

    // 12. Handcrafted Cedar Benches at SEAT_SPOTS + raycast proxies
    const benchCushionGroups: THREE.Group[] = [];
    for (const seat of SEAT_SPOTS) {
      const bench = buildStorybookBench(palette, shadowTex);
      bench.position.set(
        seat.seatPos.x,
        getGroundHeightAt(seat.seatPos.x, seat.seatPos.z),
        seat.seatPos.z,
      );
      bench.rotation.y = seat.facingAngle;
      exteriorRoot.add(bench);
      // BUILD 02 (Doc 05 §3.2): winter wool cushions ship hidden; the season
      // edge block reveals them.
      const cushions = bench.userData.winterCushions as THREE.Group | undefined;
      if (cushions) benchCushionGroups.push(cushions);

      const seatHit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 1.0, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      seatHit.position.set(
        seat.seatPos.x,
        getGroundHeightAt(seat.seatPos.x, seat.seatPos.z) + 0.5,
        seat.seatPos.z,
      );
      seatHit.userData = { targetKind: 'seat', targetId: seat.id };
      exteriorRoot.add(seatHit);
      interactableMeshes.push(seatHit);
    }

    // 13. 5 Handcrafted Carryable World Props
    const carryableRigs = {} as Record<
      CarryableItemId,
      { group: THREE.Group; shadow: THREE.Object3D | null; hitProxy: THREE.Mesh }
    >;
    for (const def of CARRYABLE_PROP_DEFS) {
      const group = buildCarryablePropMesh(def.id, palette, shadowTex);
      const shadow = (group.userData.shadowMesh as THREE.Object3D | undefined) ?? null;
      const py = getGroundHeightAt(def.pos.x, def.pos.z);
      group.position.set(def.pos.x, py, def.pos.z);
      exteriorRoot.add(group);

      const hitProxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.9, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitProxy.position.set(def.pos.x, py + 0.4, def.pos.z);
      hitProxy.userData = { targetKind: 'carryable', targetId: def.id };
      exteriorRoot.add(hitProxy);
      interactableMeshes.push(hitProxy);

      carryableRigs[def.id] = { group, shadow, hitProxy };
    }

    // BUILD 02 (Doc 06 §3.4): collapse the ~90 static contact-shadow quads into
    // per-(subtree, opacity) InstancedMesh buckets — visual output identical,
    // draw calls drop by the largest un-instanced category. Must run AFTER all
    // placement above (world matrices are read here, once, at build time).
    flushStaticContactShadows(scene);

    // Input Tracking (WASD + Arrows + Shift Sprint + A* Tap-to-Walk + Interaction)
    const keysDown = new Set<string>();
    let tapWalkDest: Vec2 | null = null;
    let tapWalkWaypoints: Vec2[] = [];
    let tapStuckSeconds = 0;
    let pendingTargetAfterWalk: InteractiveTarget | null = null;
    let playerMotion = createInitialPlayerMotion(worldRef.current.playerPos);
    let lastPulseSeq = playerActionPulseRef.current?.seq ?? 0;
    let activePulseKind: 'wave' | 'interact' | 'talk' | 'gift' | null = null;
    let activePulseTimer = 0;
    let activePulseFocusX = 0;
    let activePulseFocusZ = 0;
    let hasActivePulseFocus = false;
    let hudSyncAccum = 0;
    let hasSyncedInitialHud = false;
    let lastNearestId: string | null = null;
    let lastSyncedMinuteInt = -1;
    let lastSyncedX = NaN;
    let lastSyncedZ = NaN;
    let lastSyncedWeather: WeatherType | null = null;
    let lastSyncedSeason: SeasonType | null = null;
    let lastKnitSeason: SeasonType | null = null; // resident knitwear winter tint (edge-triggered)
    let lastSyncedPosture: PlayerPosture | null = null;
    let lastSyncedHeldItem: CarryableItemId | null | undefined = undefined;
    let lastSyncedBubbleKey: string | null = null;
    let lastSyncedLocation: PlayerLocation | null = null;
    let prevWorldLocation: PlayerLocation = worldRef.current.playerLocation ?? 'exterior';
    let hearthAmbienceActive = false; // Pass 7: crackle room-tone evaluated on transitions only
    let rainAmbienceActive = false; // Pass 9 + WP-2: rain patter room-tone, transition-only gate
    let rainAmbienceOutdoor = false; // WP-2: which voicing the active rain bed carries
    let breezeAmbienceActive = false; // WP-2: outdoor breeze / winter-wind room-tone
    let breezeAmbienceWinter = false; // WP-2: which wind voicing the active breeze bed carries

    // WP-3 (F-UX-1): mount-time discovery snapshot — a veteran save's existing
    // discoveries stay silent; only fresh sim-tick grants voice the toast+chime.
    const seenDiscoveries = new Set<string>(
      EXPLORATION_DISCOVERIES.filter((d) => worldRef.current.sideFlags?.[d.sideFlag]).map(
        (d) => d.id,
      ),
    );

    // Camera & input state:
    //   simAcc: fixed-timestep accumulator for the world simulation (D-6/G-5)
    //   _moveVec: scratch for the yaw-derived screen→world basis (D-10)
    //   tapWalkTotalSeconds: absolute tap-walk timeout (D-8)
    //   activePointer / pinch: drag-rotate + pinch-zoom gesture state (D-1/D-3/D-5)
    let simAcc = 0;
    const SIM_STEP = 0.05;
    const _moveVec = { x: 0, z: 0 };
    let tapWalkTotalSeconds = 0;
    type PointerAction =
      | { kind: 'interact'; target: InteractiveTarget }
      | { kind: 'walk'; dest: Vec2; waypoints: Vec2[]; pending: InteractiveTarget | null };
    let activePointer: {
      pointerId: number;
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
      action: PointerAction | null;
      pointerType: string;
      dragThreshold: number;
    } | null = null;
    let pinch: {
      idA: number;
      idB: number;
      ax: number;
      ay: number;
      bx: number;
      by: number;
      lastSpan: number;
    } | null = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Space/Enter were captured into keysDown while playing but
      // never consumed anywhere — stop dead-capturing them. Comma/Period rotate
      // the camera 15° per press (desktop keyboard bonus on top of drag).
      if (e.code === 'Space' || e.code === 'Enter') return;
      if (screenStateRef.current === 'playing' && !dialogueOpenRef.current) {
        if (e.code === 'Comma') {
          cameraController.nudgeYaw(-Math.PI / 12);
          return;
        }
        if (e.code === 'Period') {
          cameraController.nudgeYaw(Math.PI / 12);
          return;
        }
      }
      keysDown.add(e.code);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };
    const clearInputs = () => {
      keysDown.clear();
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputs);

    // Resolve what a clean tap at this pointer position would do, WITHOUT
    // committing anything (the commit moves to pointerup so a
    // touch-drag never walks the player; D-1: drags rotate the camera).
    const resolvePointerAction = (e: PointerEvent): PointerAction | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      const isIndoors = worldRef.current.playerLocation !== 'exterior';
      const activeInteractables = !isIndoors
        ? interactableMeshes
        : worldRef.current.playerLocation === 'greenhouse_interior'
        ? greenhouseInteriorRig.hitProxies
        : worldRef.current.playerLocation === 'bakery_interior'
        ? worldRef.current.occupancy?.location === 'bakery_interior'
          ? bakeryInteractablesWithOccupant
          : bakeryInteriorRig.hitProxies
        : worldRef.current.playerLocation === 'nook_interior'
        ? worldRef.current.occupancy?.location === 'nook_interior'
          ? nookInteractablesWithOccupant
          : nookInteriorRig.hitProxies
        : worldRef.current.playerLocation === 'copperwheel_interior'
        ? worldRef.current.occupancy?.location === 'copperwheel_interior'
          ? copperwheelInteractablesWithOccupant
          : copperwheelInteriorRig.hitProxies
        : worldRef.current.playerLocation === 'woodshop_interior'
        ? worldRef.current.occupancy?.location === 'woodshop_interior'
          ? woodshopInteractablesWithOccupant
          : woodshopInteriorRig.hitProxies
        : cottageInteriorRig.hitProxies;
      const hits = _raycaster.intersectObjects(activeInteractables, false);
      if (hits.length > 0) {
        // Seat proxies tuck beneath the tabletop-sized table proxy — when a table click
        // co-hits a stool proxy within a close band, prefer the seat (Pass 5).
        let chosen = hits[0];
        if (
          (worldRef.current.playerLocation === 'nook_interior' &&
            worldRef.current.occupancy?.location === 'nook_interior') ||
          (worldRef.current.playerLocation === 'bakery_interior' &&
            worldRef.current.occupancy?.location === 'bakery_interior') ||
          (worldRef.current.playerLocation === 'copperwheel_interior' &&
            worldRef.current.occupancy?.location === 'copperwheel_interior') ||
          (worldRef.current.playerLocation === 'woodshop_interior' &&
            worldRef.current.occupancy?.location === 'woodshop_interior')
        ) {
          const occupantHit = hits.find((h) => h.object.userData.targetKind === 'resident');
          if (occupantHit) chosen = occupantHit;
        }
        if (
          chosen.object.userData.targetKind === 'cottage_prop' &&
          chosen.object.userData.targetId === 'cottage_table'
        ) {
          const firstDist = chosen.distance;
          const seatHit = hits.find(
            (h) =>
              h.object.userData.targetKind === 'seat' && h.distance <= firstDist + 0.6,
          );
          if (seatHit) chosen = seatHit;
        }
        const ud = chosen.object.userData as {
          targetKind:
            | 'resident'
            | 'prop'
            | 'seat'
            | 'carryable'
            | 'cottage_prop'
            | 'greenhouse_prop'
            | 'bakery_prop'
            | 'nook_prop'
            | 'copperwheel_prop'
            | 'woodshop_prop';
          targetId: string;
        };
        const pPos = worldRef.current.playerPos;
        let tPos: Vec2 = { x: 0, z: 0 };
        let walkDest: Vec2 | null = null;
        let label = '';
        let actionLabel = 'Talk';
        let immediateRange = 2.9;
        let isImmediate = false;
        let scoreDist = 0;

        if (ud.targetKind === 'cottage_prop') {
          const cid = ud.targetId as CottageInteractableId;
          const prop = COTTAGE_INTERACTABLES.find((p) => p.id === cid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'greenhouse_prop') {
          const gid = ud.targetId as GreenhouseInteractableId;
          const prop = GREENHOUSE_INTERACTABLES.find((p) => p.id === gid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'bakery_prop') {
          const bid = ud.targetId as BakeryInteractableId;
          const prop = BAKERY_INTERACTABLES.find((p) => p.id === bid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'nook_prop') {
          const nid = ud.targetId as NookInteractableId;
          const prop = NOOK_INTERACTABLES.find((p) => p.id === nid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'copperwheel_prop') {
          const wid = ud.targetId as CopperwheelInteractableId;
          const prop = COPPERWHEEL_INTERACTABLES.find((p) => p.id === wid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'woodshop_prop') {
          const wid = ud.targetId as WoodshopInteractableId;
          const prop = WOODSHOP_INTERACTABLES.find((p) => p.id === wid);
          if (!prop) return null;
          tPos = { x: prop.focusX, z: prop.focusZ };
          walkDest = { x: prop.x, z: prop.z };
          label = prop.name;
          actionLabel = prop.actionLabel;
          const effDist = Math.min(
            distance2D(pPos, { x: prop.x, z: prop.z }),
            distance2D(pPos, { x: prop.focusX, z: prop.focusZ }),
          );
          scoreDist = effDist;
          isImmediate = effDist <= prop.interactRadius;
        } else if (ud.targetKind === 'resident') {
          const rid = ud.targetId as ResidentId;
          const occ = worldRef.current.occupancy;
          if (
            isIndoors &&
            occ &&
            occ.residentId === rid &&
            occ.location === worldRef.current.playerLocation
          ) {
            tPos = { ...occ.localPos };
            // D8 (doc 05 §8.3): walk destination resolved from the occupant's
            // venue seat approach — nook keeps the historic constant (byte-
            // identical), bakery routes to the café corner approach aisle.
            walkDest = occupantApproachPos(occ.location) ?? { ...occ.localPos };
            label = RESIDENTS[rid].name;
            // D8 label truth (doc 05 §8.3): "Share <activity noun> with <host>"
            // while the occupant's invitation is the live active activity —
            // derived from the def title (strip the "Shared " prefix), so both
            // venues are truthful with zero per-venue literals. Historic nook
            // string byte-identical ("Share Reading with Nora").
            const activeDef = worldRef.current.activeActivity
              ? getSharedActivityDef(worldRef.current.activeActivity.activityId)
              : undefined;
            actionLabel = activeDef
              ? `Share ${activeDef.title.replace(/^Shared\s+/, '')} with ${label}`
              : `Talk to ${label}`;
            immediateRange = 2.6;
            scoreDist = Math.min(distance2D(pPos, tPos), distance2D(pPos, walkDest) + 0.25);
            isImmediate = scoreDist <= immediateRange;
          } else {
            tPos = worldRef.current.npcRuntime[rid].position;
            label = RESIDENTS[rid].name;
            actionLabel = `Talk to ${label}`;
            scoreDist = distance2D(pPos, tPos);
            isImmediate = scoreDist <= immediateRange;
          }
        } else if (ud.targetKind === 'seat') {
          const seat = resolveAnySeatById(ud.targetId);
          if (!seat) return null;
          tPos = { ...seat.seatPos };
          walkDest = { ...seat.approachPos };
          label = seat.label;
          actionLabel =
            worldRef.current.playerPosture === 'sitting' ? 'Stand Up' : `Sit on ${seat.label}`;
          immediateRange = 2.35;
          scoreDist = distance2D(pPos, tPos);
          isImmediate = scoreDist <= immediateRange;
        } else if (ud.targetKind === 'carryable') {
          const cid = ud.targetId as CarryableItemId;
          const cProp = worldRef.current.worldProps?.[cid];
          if (!cProp || cProp.holder !== 'world') return null;
          tPos = { ...cProp.pos };
          label = cProp.label;
          actionLabel = `Pick Up ${cProp.label}`;
          immediateRange = 2.25;
          scoreDist = distance2D(pPos, tPos);
          isImmediate = scoreDist <= immediateRange;
        } else {
          const pid = ud.targetId as PropInteractableId;
          const prop = PROP_INTERACTABLES.find((p) => p.id === pid);
          if (prop) {
            const metrics = getPropInteractionMetrics(pid, pPos);
            tPos = metrics.focusPos;
            walkDest = metrics.approachPos;
            label = prop.name;
            // WP4: shared label source with selectBestInteractiveTarget (no drift).
            actionLabel = getWorldPropActionLabel(
              pid,
              worldRef.current.flags.bellRestored,
              prop.name,
            );
            scoreDist = metrics.scoreDistance;
            isImmediate = metrics.inRange;
          }
        }

        const targetObj: InteractiveTarget = {
          kind: ud.targetKind,
          id: ud.targetId,
          label,
          actionLabel,
          distance: scoreDist,
          worldPos: { ...tPos },
          seatId: ud.targetKind === 'seat' ? ud.targetId : undefined,
          carryableId: ud.targetKind === 'carryable' ? (ud.targetId as CarryableItemId) : undefined,
          cottagePropId:
            ud.targetKind === 'cottage_prop' ? (ud.targetId as CottageInteractableId) : undefined,
          greenhousePropId:
            ud.targetKind === 'greenhouse_prop' ? (ud.targetId as GreenhouseInteractableId) : undefined,
          bakeryPropId:
            ud.targetKind === 'bakery_prop' ? (ud.targetId as BakeryInteractableId) : undefined,
          nookPropId:
            ud.targetKind === 'nook_prop' ? (ud.targetId as NookInteractableId) : undefined,
          copperwheelPropId:
            ud.targetKind === 'copperwheel_prop'
              ? (ud.targetId as CopperwheelInteractableId)
              : undefined,
          woodshopPropId:
            ud.targetKind === 'woodshop_prop' ? (ud.targetId as WoodshopInteractableId) : undefined,
        };

        if (isImmediate) {
          return { kind: 'interact', target: targetObj };
        }
        const dest = walkDest ?? { ...tPos };
        if (isIndoors) {
          const loc = worldRef.current.playerLocation;
          const extraIndoorBox =
            loc === 'cottage_interior' ? getActiveDecorCornerObstacle(worldRef.current) : null;
          const walkableDest = isLocationPointWalkable(loc, dest.x, dest.z, 0.42, extraIndoorBox)
            ? dest
            : findNearestIndoorWalkablePoint(dest.x, dest.z, loc, extraIndoorBox) ?? dest;
          const waypoints = computeLocationWaypoints(loc, pPos, walkableDest, 0.42, extraIndoorBox);
          return { kind: 'walk', dest: walkableDest, waypoints, pending: targetObj };
        }
        const walkableDest = isPointWalkable(dest.x, dest.z, 0.48)
          ? dest
          : findNearestWalkablePoint(dest.x, dest.z, pPos) ?? dest;
        return {
          kind: 'walk',
          dest: walkableDest,
          waypoints: computeWaypointPath(pPos, walkableDest, 0.48) ?? [{ x: walkableDest.x, z: walkableDest.z }],
          pending: targetObj,
        };
      }

      // Ground tap-to-walk
      if (_raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
        if (isIndoors) {
          const loc = worldRef.current.playerLocation ?? 'exterior';
          const extraIndoorBox =
            loc === 'cottage_interior' ? getActiveDecorCornerObstacle(worldRef.current) : null;
          const walkableDest = findNearestIndoorWalkablePoint(
            _vec3A.x,
            _vec3A.z,
            loc,
            extraIndoorBox,
          );
          if (!walkableDest) return null;
          const waypoints = computeLocationWaypoints(
            loc,
            worldRef.current.playerPos,
            walkableDest,
            0.42,
            extraIndoorBox,
          );
          return { kind: 'walk', dest: walkableDest, waypoints, pending: null };
        }
        const walkableDest = findNearestWalkablePoint(_vec3A.x, _vec3A.z, worldRef.current.playerPos);
        if (!walkableDest) return null;
        return {
          kind: 'walk',
          dest: walkableDest,
          waypoints: computeWaypointPath(worldRef.current.playerPos, walkableDest, 0.48) ?? [{ x: walkableDest.x, z: walkableDest.z }],
          pending: null,
        };
      }
      return null;
    };

    // Gesture router: pointerdown records a candidate
    // action without committing it; 6 px of movement promotes the press to a
    // camera drag; a clean tap commits the action on pointerup; a second
    // concurrent pointer becomes a pinch-zoom.
    const YAW_SENS = 0.006;
    const PITCH_SENS = 0.0042;
    // Touch needs a larger threshold than mouse — finger placement imprecision
    // on glass commonly produces 4-7px of jitter on initial contact. 10px for
    // touch (Apple HIG ~10pt), 6px for mouse/pen (keeps desktop precision).
    const DRAG_THRESHOLD_MOUSE = 6;
    const DRAG_THRESHOLD_TOUCH = 10;
    const PINCH_ZOOM_SENS = 0.003;

    const handlePointerDown = (e: PointerEvent) => {
      if (screenStateRef.current !== 'playing' || dialogueOpenRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      // capture the pointer so a mouse drag released
      // outside the canvas still delivers pointerup/cancel (touch implicitly
      // captures; mouse does not — without this the camera kept following
      // hover moves after an off-canvas release).
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // pointer already gone — the gesture simply cannot start
      }
      if (pinch) return; // two-finger gesture owns the canvas
      if (activePointer) {
        pinch = {
          idA: activePointer.pointerId,
          ax: activePointer.lastX,
          ay: activePointer.lastY,
          idB: e.pointerId,
          bx: e.clientX,
          by: e.clientY,
          lastSpan: Math.hypot(e.clientX - activePointer.lastX, e.clientY - activePointer.lastY),
        };
        activePointer = null;
        return;
      }
      activePointer = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
        action: resolvePointerAction(e),
        pointerType: e.pointerType,
        dragThreshold: e.pointerType === 'touch' ? DRAG_THRESHOLD_TOUCH : DRAG_THRESHOLD_MOUSE,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (pinch) {
        if (e.pointerId === pinch.idA) {
          pinch.ax = e.clientX;
          pinch.ay = e.clientY;
        } else if (e.pointerId === pinch.idB) {
          pinch.bx = e.clientX;
          pinch.by = e.clientY;
        } else {
          return;
        }
        const span = Math.hypot(pinch.bx - pinch.ax, pinch.by - pinch.ay);
        // Pinch-out (span grows) zooms in (raw zoom target decreases).
        zoomRef.current = THREE.MathUtils.clamp(
          zoomRef.current + (pinch.lastSpan - span) * PINCH_ZOOM_SENS,
          ZOOM_MIN,
          ZOOM_MAX,
        );
        pinch.lastSpan = span;
        return;
      }
      if (!activePointer || e.pointerId !== activePointer.pointerId) return;
      const dx = e.clientX - activePointer.lastX;
      const dy = e.clientY - activePointer.lastY;
      if (!activePointer.moved) {
        const total = Math.hypot(e.clientX - activePointer.startX, e.clientY - activePointer.startY);
        if (total <= activePointer.dragThreshold) {
          activePointer.lastX = e.clientX;
          activePointer.lastY = e.clientY;
          return;
        }
        activePointer.moved = true;
      }
      // Camera drag: yaw follows horizontal; pitch follows vertical (drag up
      // raises the camera). The dynamic cutaway hides near full-walls so
      // pitch/rotation stay safe indoors too.
      cameraController.addYawDelta(dx * YAW_SENS);
      cameraController.addPitchDelta(-dy * PITCH_SENS);
      activePointer.lastX = e.clientX;
      activePointer.lastY = e.clientY;
    };

    const commitPointerAction = (action: PointerAction | null) => {
      if (!action) return;
      if (action.kind === 'interact') {
        cozyAudio.playUiTap(1.05);
        onSelectTargetRef.current(action.target);
        return;
      }
      tapWalkDest = action.dest;
      tapWalkWaypoints = action.waypoints;
      tapStuckSeconds = 0;
      tapWalkTotalSeconds = 0;
      pendingTargetAfterWalk = action.pending;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pinch && (e.pointerId === pinch.idA || e.pointerId === pinch.idB)) {
        pinch = null; // pinch ends; the remaining finger starts no new gesture
        return;
      }
      if (!activePointer || e.pointerId !== activePointer.pointerId) return;
      if (!activePointer.moved) {
        commitPointerAction(activePointer.action);
      }
      activePointer = null;
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (pinch && (e.pointerId === pinch.idA || e.pointerId === pinch.idB)) {
        pinch = null;
        return;
      }
      if (activePointer && e.pointerId === activePointer.pointerId) {
        activePointer = null;
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel);

    const handleWheel = (e: WheelEvent) => {
      if (screenStateRef.current !== 'playing') return;
      e.preventDefault();
      zoomRef.current = THREE.MathUtils.clamp(zoomRef.current + e.deltaY * 0.0008, ZOOM_MIN, ZOOM_MAX);
    };
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    const handleResize = () => {
      // Clear any in-flight gesture state — a resize mid-gesture leaves stale
      // client coordinates relative to the old viewport, which would cause a
      // large camera jump on the next pointermove.
      pinch = null;
      activePointer = null;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    // Pre-warm shaders on GPU devices only
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const timer = new THREE.Timer();
    timer.connect(document);
    let frameId = 0;
    let disposed = false;
    let prevPhase: TimePhase = getTimePhase(worldRef.current.minuteOfDay);

    function spawnChimeBurst(originX: number, originY: number, originZ: number) {
      for (let i = 0; i < chimeParticles.length; i++) {
        const p = chimeParticles[i];
        p.mesh.position.set(originX, originY, originZ);
        const angle = (i / chimeParticles.length) * Math.PI * 2;
        p.vel.set(Math.cos(angle) * 1.8, 1.4 + (i % 3) * 0.5, Math.sin(angle) * 1.8);
        p.life = 1.0;
        p.mesh.visible = true;
      }
    }

    function spawnSplashBurst(
      originX: number,
      originY: number,
      originZ: number,
      spreadSkip: boolean,
    ) {
      const toCenterDx = 1.6 - originX;
      const toCenterDz = 14.0 - originZ;
      const toCenterLen = Math.hypot(toCenterDx, toCenterDz) || 1;
      const dirX = toCenterDx / toCenterLen;
      const dirZ = toCenterDz / toCenterLen;

      for (let i = 0; i < splashParticles.length; i++) {
        const p = splashParticles[i];
        const hopDist = spreadSkip ? (i % 3) * 0.48 : 0;
        const hopOffsetX = dirX * hopDist;
        const hopOffsetZ = dirZ * hopDist;
        p.mesh.position.set(originX + hopOffsetX, originY, originZ + hopOffsetZ);
        const angle = (i / splashParticles.length) * Math.PI * 2;
        const speedR = spreadSkip ? 0.85 + (i % 3) * 0.32 : 0.72 + (i % 3) * 0.25;
        p.vel.set(Math.cos(angle) * speedR, 1.7 + (i % 4) * 0.42, Math.sin(angle) * speedR);
        p.floorY = originY - 0.04;
        p.life = 1.0;
        p.mesh.scale.setScalar(0.8 + (i % 3) * 0.18);
        p.mesh.visible = true;
      }
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      // Fence-wait stall guard: some software-GL drivers (notably headless SwiftShader)
      // never signal SYNC_GPU_COMMANDS_COMPLETE, which would freeze the whole loop while
      // the poll spins forever. If the fence stays unsignaled past the wait budget, stop
      // waiting and schedule the next tick anyway — pacing degrades gracefully instead
      // of deadlocking. Gameplay logic and scene contents are untouched.
      const FENCE_WAIT_BUDGET_MS = 250;
      const waitStart = Date.now();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        const waitExpired = Date.now() - waitStart >= FENCE_WAIT_BUDGET_MS;
        if (state === gl.UNSIGNALED && !waitExpired) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let prevBellCountLocal = bellRingCounter;
    let prevFountainWishLocal = fountainWishCounter;
    let prevPondSkipLocal = pondSkipCounter;

    // Character-quality program (Workstream D): short one-shot resident gestures
    // (wave-back, gift receive) layered over the sim's animState, expiring by elapsed time.
    const residentGestures = new Map<ResidentId, { kind: NpcAnimationState; untilElapsed: number }>();
    const giftHandoffs = new Map<ResidentId, { propId: string; untilElapsed: number }>();
    const prevPropHolders = new Map<string, string>();
    // QA fix: holder-history resets on world replacement (load / new day) so a
    // save whose props already live with residents can't replay a stale hand-off.
    let lastSeenWorld: WorldState | null = null;

    function syncVisualAndHud(
      world: WorldState,
      elapsed: number,
      dt: number,
    ): void {
      // Five-layer environment composition & dirty-flagged GPU/scene visual controller
      const composed = composeEnvironmentState(world);
      const curLoc = world.playerLocation ?? 'exterior';
      // FLICKER FIX G2 dedupe (adversarial review finding 7): single interior predicate
      // shared with playerController — no second list to drift.
      const isIndoors = isInteriorLocation(curLoc);
      envController.update(
        composed,
        world,
        isIndoors ? world.exteriorPlayerPos : world.playerPos,
        elapsed,
        dt,
        isIndoors, // BUILD 04 AM-5: skip invisible exterior ambient work
      );

      if (isIndoors) {
        exteriorRoot.visible = false;
        interiorRoot.visible = true;
        cottageInteriorRig.group.visible = curLoc === 'cottage_interior';
        greenhouseInteriorRig.group.visible = curLoc === 'greenhouse_interior';
        bakeryInteriorRig.group.visible = curLoc === 'bakery_interior';
        nookInteriorRig.group.visible = curLoc === 'nook_interior';
        copperwheelInteriorRig.group.visible = curLoc === 'copperwheel_interior';
        woodshopInteriorRig.group.visible = curLoc === 'woodshop_interior';
        (scene.background as THREE.Color).set('#2C221B');
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.near = 200;
          scene.fog.far = 260;
        }
        const indoorPhase = composed.timeOfDay.phase;
        if (curLoc === 'greenhouse_interior') {
          // Glasshouse daylight: brighter, cooler ambience than the timber cottage;
          // the rig's own lantern warms the room toward dusk (kept below the cottage
          // wash threshold so the big glass surfaces never read overexposed).
          hemiLight.color.set('#EAF2E4');
          hemiLight.groundColor.set('#6E523E');
          hemiLight.intensity =
            indoorPhase === 'dusk' ? 0.7 : indoorPhase === 'golden' ? 0.74 : 0.9;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD9A6' : '#FFF2D2');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.58 : indoorPhase === 'golden' ? 0.78 : 1.2;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity =
            indoorPhase === 'dusk' ? 0.5 : indoorPhase === 'golden' ? 0.54 : 0.64;
          greenhouseInteriorRig.update(world, indoorPhase, elapsed);
        } else if (curLoc === 'bakery_interior') {
          // Bakery warmth (M3 Build 7): cream-plaster walls bounce a slightly rosier
          // daylight than the timber cottage, while the rig's own ember + lantern
          // lights carry the flour-warm mood toward dusk.
          hemiLight.color.set('#F9E3CD');
          hemiLight.groundColor.set('#6E4F3C');
          hemiLight.intensity =
            indoorPhase === 'dusk' ? 0.68 : indoorPhase === 'golden' ? 0.74 : 0.88;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD3A0' : '#FFE4BC');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.56 : indoorPhase === 'golden' ? 0.82 : 1.18;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity =
            indoorPhase === 'dusk' ? 0.5 : indoorPhase === 'golden' ? 0.54 : 0.63;
          bakeryInteriorRig.update(world, indoorPhase, elapsed);
        } else if (curLoc === 'nook_interior') {
          // Book nook hush (M3 Build 8): slightly greener-paper daylight than the bakery,
          // while the rig's own reading lamp carries the room toward dusk.
          hemiLight.color.set('#F1E9D4');
          hemiLight.groundColor.set('#5F5240');
          hemiLight.intensity =
            indoorPhase === 'dusk' ? 0.66 : indoorPhase === 'golden' ? 0.72 : 0.84;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD9A6' : '#FFECCB');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.54 : indoorPhase === 'golden' ? 0.78 : 1.14;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity =
            indoorPhase === 'dusk' ? 0.48 : indoorPhase === 'golden' ? 0.52 : 0.62;
          nookInteriorRig.update(world, indoorPhase, elapsed);
        } else if (curLoc === 'woodshop_interior') {
          // Workshop cedar (WP-C): pale plaster daylight over warm cedar, the
          // rig's own bench lamp carries the room toward dusk.
          hemiLight.color.set('#F2E8D4');
          hemiLight.groundColor.set('#6A5340');
          hemiLight.intensity =
            indoorPhase === 'dusk' ? 0.66 : indoorPhase === 'golden' ? 0.72 : 0.85;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD9A6' : '#FFEBC8');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.55 : indoorPhase === 'golden' ? 0.8 : 1.16;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity =
            indoorPhase === 'dusk' ? 0.49 : indoorPhase === 'golden' ? 0.53 : 0.63;
          woodshopInteriorRig.update(world, indoorPhase, elapsed);
        } else if (curLoc === 'copperwheel_interior') {
          // Workshop brass (M3 Build 9): pale plaster daylight with a cool stone floor note,
          // while the rig's own bench lamp + porch-lantern line carry the room toward dusk.
          hemiLight.color.set('#EFE9DB');
          hemiLight.groundColor.set('#64523E');
          hemiLight.intensity =
            indoorPhase === 'dusk' ? 0.66 : indoorPhase === 'golden' ? 0.73 : 0.86;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD5A2' : '#FFE9C8');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.55 : indoorPhase === 'golden' ? 0.8 : 1.18;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity =
            indoorPhase === 'dusk' ? 0.49 : indoorPhase === 'golden' ? 0.53 : 0.63;
          copperwheelInteriorRig.update(world, indoorPhase, elapsed);
        } else {
          // Phase-responsive indoor ambience: daylight floods the room in the
          // morning, then settles into warm lamp-and-ember twilight by dusk.
          hemiLight.color.set('#FBE7CC');
          hemiLight.groundColor.set('#6E523E');
          hemiLight.intensity = indoorPhase === 'dusk' ? 0.68 : indoorPhase === 'golden' ? 0.74 : 0.85;
          sunLight.color.set(indoorPhase === 'dusk' ? '#FFD9A6' : '#FFE9C2');
          sunLight.intensity = indoorPhase === 'dusk' ? 0.55 : indoorPhase === 'golden' ? 0.85 : 1.25;
          sunLight.position.set(10, 16, 11);
          scene.environmentIntensity = indoorPhase === 'dusk' ? 0.52 : indoorPhase === 'golden' ? 0.54 : 0.65;
          cottageInteriorRig.update(world, composed.timeOfDay.phase, elapsed);
        }
      } else {
        exteriorRoot.visible = true;
        interiorRoot.visible = false;
        cottageInteriorRig.group.visible = false;
        greenhouseInteriorRig.group.visible = false;
        bakeryInteriorRig.group.visible = false;
        nookInteriorRig.group.visible = false;
        copperwheelInteriorRig.group.visible = false;
        woodshopInteriorRig.group.visible = false;
        // Pass 10: the chimney advertises the hearth — smoke only while the fire is
        // lit, breathing harder while the kettle is warm (zero-GC strength value).
        updateWillowPrototypeMotion(
          willowCottage,
          willowCourtyard,
          elapsed,
          computeChimneySmokeStrength(world),
          world.season,
          world,
          composed.timeOfDay.phase,
        );
        // Pass 26: the bakery & book nook porches keep the seasons like the
        // cottage porch does (R5 Pass 18) — four scalar visibility writes each,
        // skipped entirely while any interior is on screen.
        applyPorchSeason(bakeryPorchLife, world.season);
        applyPorchSeason(nookPorchLife, world.season);
        applyPorchSeason(copperwheelPorchLife, world.season);

        // Gardening Expansion — update outdoor garden bed rigs from simulation state.
        // Each rig reads its garden's plots and toggles stage-group visibility.
        // Zero allocations: the rig's update() only writes .visible and .material.
        for (const { rig, gardenId } of gardenBedRigs) {
          const gardenState = world.gardens?.[gardenId];
          if (gardenState) {
            rig.update(gardenState.plots, world.season, elapsed);
          } else {
            // No state yet — show empty beds (all stage groups hidden).
            rig.update([], world.season, elapsed);
          }
        }
      }

      // Pass 7: soft hearth crackle room-tone — started/stopped on state transitions only,
      // never per frame. Cottage-only (the greenhouse keeps its glass daylight hush).
      // Honors mute via the engine and pauses with the game.
      const hearthAmbienceDesired =
        curLoc === 'cottage_interior' &&
        (world.cottageState?.hearthLit ?? true) &&
        screenStateRef.current === 'playing' &&
        !cozyAudio.isMuted();
      if (hearthAmbienceDesired !== hearthAmbienceActive) {
        hearthAmbienceActive = hearthAmbienceDesired;
        cozyAudio.playHearthAmbience(hearthAmbienceDesired);
      }

      // Pass 9 + WP-2 (audit-1d): soft rain patter room-tone now follows the weather
      // BOTH indoors (cozy roof patter, layered under the hearth crackle) and outdoors
      // (lighter open-air shower) — previously the world outside the windows was silent.
      const rainAmbienceDesired =
        composed.weather.effective === 'light_rain' &&
        screenStateRef.current === 'playing' &&
        !cozyAudio.isMuted();
      const rainAmbienceOutdoorDesired = !isIndoors;
      if (
        rainAmbienceDesired !== rainAmbienceActive ||
        (rainAmbienceDesired && rainAmbienceOutdoorDesired !== rainAmbienceOutdoor)
      ) {
        rainAmbienceActive = rainAmbienceDesired;
        rainAmbienceOutdoor = rainAmbienceOutdoorDesired;
        cozyAudio.playRainAmbience(rainAmbienceDesired, rainAmbienceOutdoor);
      }

      // WP-2 (audit-1d): outdoor breeze & winter-wind room-tone — the open air finally
      // has a voice. Breezy days breathe with a leaf-shimmer bed; calm winter days get
      // a colder, softer wind. Excluded indoors (rooms keep their own acoustic world).
      const breezeAmbienceDesired =
        !isIndoors &&
        (composed.weather.effective === 'breezy' ||
          (composed.season.season === 'winter' && composed.weather.effective !== 'light_rain')) &&
        screenStateRef.current === 'playing' &&
        !cozyAudio.isMuted();
      const breezeAmbienceWinterDesired =
        composed.season.season === 'winter' && composed.weather.effective !== 'breezy';
      if (
        breezeAmbienceDesired !== breezeAmbienceActive ||
        (breezeAmbienceDesired && breezeAmbienceWinterDesired !== breezeAmbienceWinter)
      ) {
        breezeAmbienceActive = breezeAmbienceDesired;
        breezeAmbienceWinter = breezeAmbienceWinterDesired;
        cozyAudio.playBreezeAmbience(breezeAmbienceActive, breezeAmbienceWinter);
      }

      // Update chime sparkle particles
      for (const p of chimeParticles) {
        if (p.life > 0) {
          p.life -= dt * 0.9;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.rotation.y += dt * 4;
          p.mesh.scale.setScalar(Math.max(0.01, p.life));
          if (p.life <= 0) p.mesh.visible = false;
        }
      }

      // Update ballistic water splash droplets
      for (const p of splashParticles) {
        if (p.life > 0) {
          p.life -= dt * 1.45;
          p.vel.y -= 6.8 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          if (p.mesh.position.y < p.floorY || p.life <= 0) {
            p.life = 0;
            p.mesh.visible = false;
          } else {
            p.mesh.scale.setScalar(Math.max(0.1, p.life));
          }
        }
      }

      // Update pooled footstep dust poofs (rise, drift, soften & fade)
      for (const p of dustParticles) {
        if (p.life > 0) {
          p.life -= dt;
          p.vel.y -= 1.05 * dt;
          p.vel.x *= 1 - Math.min(0.9, 1.7 * dt);
          p.vel.z *= 1 - Math.min(0.9, 1.7 * dt);
          p.sprite.position.addScaledVector(p.vel, dt);
          const t = Math.min(1, 1 - p.life / p.maxLife);
          p.sprite.scale.setScalar(p.baseScale * (0.6 + t * 0.95));
          p.mat.opacity = Math.max(0, p.maxOpacity * (1 - t * t));
          if (p.life <= 0) p.sprite.visible = false;
        }
      }

      // Sync carryable world props (ground placement vs held in player carrySocket vs delivered)
      // QA fix: on world replacement (load / commitWorld), drop the holder
      // history so pre-delivered props in a loaded save never replay a hand-off.
      if (world !== lastSeenWorld) {
        lastSeenWorld = world;
        prevPropHolders.clear();
        giftHandoffs.clear();
      }
      const playerSocket = playerRig.carrySocket ?? playerRig.bodyGroup;
      // Workstream D: expire finished gift hand-offs (allocation-free sweep over
      // the bounded RESIDENT_ORDER instead of iterating the map itself).
      for (let r = 0; r < RESIDENT_ORDER.length; r++) {
        const expiredHandoff = giftHandoffs.get(RESIDENT_ORDER[r]);
        if (expiredHandoff && elapsed >= expiredHandoff.untilElapsed) {
          giftHandoffs.delete(RESIDENT_ORDER[r]);
        }
      }
      for (let i = 0; i < CARRYABLE_PROP_DEFS.length; i++) {
        const def = CARRYABLE_PROP_DEFS[i];
        const rig = carryableRigs[def.id];
        const placement = world.worldProps?.[def.id];
        const holder = placement?.holder ?? 'world';
        // Workstream D: detect player → resident hand-offs. prevPropHolders is
        // seeded on the first invocation (no transition can fire until it has
        // real history), then every holder change updates it in place.
        const prevPropHolder = prevPropHolders.get(def.id);
        if (
          prevPropHolders.size > 0 &&
          prevPropHolder === 'player' &&
          holder !== 'world' &&
          holder !== 'player' &&
          RESIDENT_ORDER.includes(holder)
        ) {
          residentGestures.set(holder, { kind: 'interact', untilElapsed: elapsed + 1.25 });
          giftHandoffs.set(holder, { propId: def.id, untilElapsed: elapsed + 1.25 });
        }
        prevPropHolders.set(def.id, String(holder));
        if (holder === 'world') {
          const px = placement?.pos.x ?? def.pos.x;
          const pz = placement?.pos.z ?? def.pos.z;
          const py = getGroundHeightAt(px, pz);
          if (rig.group.parent !== exteriorRoot) exteriorRoot.add(rig.group);
          rig.group.position.set(px, py, pz);
          rig.group.rotation.set(0, Math.sin(elapsed * 0.7 + i) * 0.04, 0);
          rig.group.visible = true;
          if (rig.shadow) rig.shadow.visible = true;
          rig.hitProxy.position.set(px, py + 0.4, pz);
          rig.hitProxy.visible = true;
        } else if (holder === 'player') {
          if (rig.group.parent !== playerSocket) playerSocket.add(rig.group);
          rig.group.position.set(0, -0.05, 0);
          rig.group.rotation.set(0, 0, 0);
          rig.group.visible = true;
          if (rig.shadow) rig.shadow.visible = false;
          rig.hitProxy.visible = false;
        } else {
          // Resident holder: while a hand-off is active and the resident rig is
          // outdoors, ride the prop on the resident's handAnchor; afterwards
          // (or when hidden indoors) fall back to the plain hide, re-parenting
          // into exteriorRoot — the same parent the 'world' branch uses — so a
          // later pickup re-parents cleanly from a known place.
          const handoff = giftHandoffs.get(holder);
          const anchorRig = residentRigs[holder];
          if (
            handoff &&
            elapsed < handoff.untilElapsed &&
            world.occupancy?.residentId !== holder &&
            anchorRig?.handAnchor
          ) {
            const handAnchor = anchorRig.handAnchor;
            if (rig.group.parent !== handAnchor) handAnchor.add(rig.group);
            rig.group.position.set(0, 0.02, 0.06);
            rig.group.rotation.set(0, 0, 0);
            rig.group.visible = true;
            rig.hitProxy.visible = false;
            if (rig.shadow) rig.shadow.visible = false;
          } else {
            rig.group.visible = false;
            rig.hitProxy.visible = false;
            if (rig.group.parent !== exteriorRoot) exteriorRoot.add(rig.group);
          }
        }
      }

      // Project persistent NPC runtime state onto 3D resident rigs & locate active whisper bubble
      let nearbyBubble: HudBubbleSnapshot | null = null;
      let nearestBubbleDist = 4.6;

      for (let i = 0; i < RESIDENT_ORDER.length; i++) {
        const id = RESIDENT_ORDER[i];
        const rig = residentRigs[id];
        if (world.occupancy?.residentId === id) {
          rig.root.visible = false;
          rig.ringMesh.visible = false;
          rig.questPip.visible = false;
          continue;
        }
        rig.root.visible = true;
        const rt = world.npcRuntime[id];
        const seat = rt.posture === 'sitting' ? getSeatById(rt.reservedSeatId) : undefined;
        const npcGroundY = seat
          ? computeSitGroundY(seat.seatHeight, RESIDENTS[id].appearance.heightScale) +
            getGroundHeightAt(seat.seatPos.x, seat.seatPos.z)
          : getGroundHeightAt(rt.position.x, rt.position.z);
        rig.root.position.set(rt.position.x, npcGroundY, rt.position.z);
        rig.root.rotation.y = rt.facing;

        let lookYaw = 0;
        if (rt.targetLookPos) {
          const ldx = rt.targetLookPos.x - rt.position.x;
          const ldz = rt.targetLookPos.z - rt.position.z;
          if (ldx * ldx + ldz * ldz > 0.04) {
            lookYaw = wrapAngleDelta(rt.facing, Math.atan2(ldx, ldz));
          }
        }

        _npcAnimOpts.emotion = rt.emotion;
        // Build 01 (Doc 04 §5.2): the sim's emotion intensity (0.55–0.85) now
        // reaches the rig — face + emotion-pose amplitudes scale, feelings arrive.
        _npcAnimOpts.emotionIntensity = rt.emotionIntensity;
        _npcAnimOpts.lookYaw = lookYaw;
        _npcAnimOpts.lookPitch = 0;
        // Pass 25: residents get the player's motion feel (bank/lean/squash)
        // derived from the same facing/speed stream the simulation already owns.
        const feel = _residentFeelStates[i];
        // Pass 26: footstep-timed dust cues first — they read the previous-frame
        // baselines that updateResidentMotionFeel then refreshes.
        deriveResidentPoofCues(feel, rt.facing, rt.currentSpeed, rt.walkPhase, dt);
        updateResidentMotionFeel(feel, rt.facing, rt.currentSpeed, dt);
        _npcAnimOpts.bankAngle = feel.bank;
        _npcAnimOpts.accelLean = feel.lean;
        _npcAnimOpts.squash = feel.squash;
        _npcAnimOpts.brakeDecel = feel.brakeSquash;
        _npcAnimOpts.carrying = false;
        _npcAnimOpts.isMoving = rt.currentSpeed > 0.25;
        // Character-quality program (Workstream B/D): continuous gait speed,
        // seated ankle pitch from the reserved seat, and one-shot gesture
        // overrides (wave-back / gift receive) layered over the sim's state.
        _npcAnimOpts.speed = rt.currentSpeed;
        _npcAnimOpts.seatHeight = seat ? seat.seatHeight : undefined;
        _npcAnimOpts.seatedReading = false;
        let npcAnimState: NpcAnimationState = rt.animState;
        const gesture = residentGestures.get(id);
        if (gesture) {
          if (elapsed < gesture.untilElapsed) {
            // QA fix: gestures never unfold a seated resident (legs would clip
            // the bench while the root stays at the seated ground height), and
            // an active dialogue partner keeps the sim's authoritative 'talk'.
            if (rt.posture !== 'sitting' && activeDialogueResidentRef.current !== id) {
              npcAnimState = gesture.kind;
            }
          } else {
            residentGestures.delete(id);
          }
        }
        animateCharacterRig(rig, npcAnimState, rt.walkPhase, elapsed, dt, i * 0.7, _npcAnimOpts);

        // Quest cue diamond
        const cue = getResidentAvailableQuestCue(id, world);
        rig.questPip.visible = cue !== 'none';
        if (rig.questPip.visible) {
          rig.questPip.rotation.y = elapsed * 2.0;
          rig.questPip.position.y =
            (2.05 + Math.sin(elapsed * 3.2) * 0.08) * RESIDENTS[id].appearance.heightScale;
        }

        const pDist = isIndoors ? Infinity : distance2D(world.playerPos, rt.position);
        // Pass 26: resident dust language — a faint alternating-foot puff at full
        // stride and a soft burst on arrivals/pivots, only outdoors and near the
        // player so far-off plaza traffic never fogs the diorama.
        if (!isIndoors && pDist < 8.5 && rt.posture !== 'sitting') {
          const f = rt.facing;
          if (feel.poofFootstep) {
            spawnDustPoof(
              rt.position.x + Math.cos(f) * 0.12 * feel.footSign,
              npcGroundY,
              rt.position.z - Math.sin(f) * 0.12 * feel.footSign,
              -Math.sin(f) * 0.4,
              -Math.cos(f) * 0.4,
              0.32,
              false,
            );
          }
          if (feel.poofSkid) {
            spawnDustPoof(rt.position.x, npcGroundY, rt.position.z, -Math.sin(f) * 0.7, -Math.cos(f) * 0.7, 0.55, false);
          }
        }
        rig.ringMesh.visible = !isIndoors && pDist < 2.9;
        if (rig.ringMesh.visible) {
          const heldProp = world.playerHeldItem ? world.worldProps?.[world.playerHeldItem] : null;
          const likesGift = Boolean(heldProp && heldProp.likedBy.includes(id));
          (rig.ringMesh.material as THREE.MeshBasicMaterial).color.copy(
            likesGift ? _ringGiftSage : _ringAmber,
          );
        }

        if (
          !isIndoors &&
          rt.activeBubbleText &&
          world.minuteOfDay <= rt.activeBubbleUntilMinute &&
          pDist < nearestBubbleDist
        ) {
          nearestBubbleDist = pDist;
          nearbyBubble = {
            residentId: id,
            name: RESIDENTS[id].name,
            text: rt.activeBubbleText,
          };
        }
      }

      // Sync indoor occupants (LR-2 nook, LR-3 bakery, LR-5 copperwheel —
      // zero-allocation pre-built config list; Copperwheel stands in 'work' pose
      // at y = 0 beside the bench while Nook/Bakery sit cleanly at computeSitGroundY).
      let activeOccupantSynced = false;
      for (const cfg of occupantRigConfigs) {
        const { venue, rig, pose, seatedReading } = cfg;
        const venueOcc =
          curLoc === venue && world.occupancy?.location === venue ? world.occupancy : null;
        if (venueOcc) {
          activeOccupantSynced = true;
          const occDef = RESIDENTS[venueOcc.residentId];
          rig.root.visible = true;
          const occGroundY =
            pose === 'sit' ? computeSitGroundY(0.5, occDef.appearance.heightScale) : 0;
          rig.root.position.set(venueOcc.localPos.x, occGroundY, venueOcc.localPos.z);
          rig.root.rotation.y = venueOcc.facing;
          const ldx = world.playerPos.x - venueOcc.localPos.x;
          const ldz = world.playerPos.z - venueOcc.localPos.z;
          let occLookYaw = 0;
          if (ldx * ldx + ldz * ldz > 0.04) {
            occLookYaw = THREE.MathUtils.clamp(
              wrapAngleDelta(venueOcc.facing, Math.atan2(ldx, ldz)),
              -0.95,
              0.95,
            );
          }
          _npcAnimOpts.emotion = world.npcRuntime?.[venueOcc.residentId]?.emotion ?? 'happy';
          _npcAnimOpts.lookYaw = occLookYaw;
          _npcAnimOpts.lookPitch = 0;
          _npcAnimOpts.bankAngle = 0;
          _npcAnimOpts.accelLean = 0;
          _npcAnimOpts.squash = 0;
          _npcAnimOpts.brakeDecel = 0;
          _npcAnimOpts.carrying = false;
          _npcAnimOpts.isMoving = false;
          // BUILD 04 fix carried: reset the intensity too — the scratch options
          // object is shared with the resident loop above, and a stale value
          // would leak into the occupant's face amplitudes (zero-GC scratch rule).
          _npcAnimOpts.emotionIntensity = 0.75;
          _npcAnimOpts.seatHeight = pose === 'sit' ? 0.5 : 0;
          _npcAnimOpts.speed = undefined;
          _npcAnimOpts.seatedReading = seatedReading && Boolean(venueOcc.invitationId);
          animateCharacterRig(rig, pose, 0, elapsed, dt, 1.3, _npcAnimOpts);

          const occCue = getResidentAvailableQuestCue(venueOcc.residentId, world);
          rig.questPip.visible = occCue !== 'none';
          if (rig.questPip.visible) {
            rig.questPip.rotation.y = elapsed * 2.0;
            rig.questPip.position.y =
              (2.05 + Math.sin(elapsed * 3.2) * 0.08) * occDef.appearance.heightScale;
          }
          const occDist = distance2D(world.playerPos, venueOcc.localPos);
          rig.ringMesh.visible = occDist < 2.9;
          if (rig.ringMesh.visible) {
            (rig.ringMesh.material as THREE.MeshBasicMaterial).color.copy(_ringAmber);
          }
        } else {
          rig.root.visible = false;
          rig.ringMesh.visible = false;
          rig.questPip.visible = false;
        }
      }
      void activeOccupantSynced;

      // Agent B P0 — NPC-NPC encounter whisper: surface the encounter summary
      // as an ambient whisper bubble when the player approaches within earshot.
      // The encounter `summary` field is already authored (simulation.ts:1497)
      // but was previously invisible to the player. This makes the lane's social
      // life audible: walk near two chatting neighbors and overhear a snippet.
      // Whichever bubble source (greeting or encounter) is closer to the player
      // wins — `nearestBubbleDist` is shared between both checks.
      if (!isIndoors) {
        for (let ei = 0; ei < world.activeEncounters.length; ei++) {
          const enc = world.activeEncounters[ei];
          if (world.minuteOfDay >= enc.endsMinute) continue;
          if (enc.spots.length === 0) continue;
          // Compute the midpoint of the conversation spots
          let mx = 0;
          let mz = 0;
          for (let s = 0; s < enc.spots.length; s++) {
            mx += enc.spots[s].x;
            mz += enc.spots[s].z;
          }
          mx /= enc.spots.length;
          mz /= enc.spots.length;
          const eDist = distance2D(world.playerPos, { x: mx, z: mz });
          // Earshot radius: 5.5m — slightly wider than the 4.6m greeting bubble
          // radius, since you can overhear a conversation from a bit further
          // away than a directed greeting.
          if (eDist < 5.5 && eDist < nearestBubbleDist) {
            const names = enc.participants.map((pid) => RESIDENTS[pid].name);
            const displayName =
              names.length >= 3
                ? `${names[0]}, ${names[1]} & ${names[2]}`
                : names.length === 2
                ? `${names[0]} & ${names[1]}`
                : names[0];
            // The summary is formatted as "Actors: Topic label" — extract the
            // topic label for the bubble text (the actor names are already in
            // the display name).
            const colonIdx = enc.summary.indexOf(': ');
            const topicLabel = colonIdx >= 0 ? enc.summary.slice(colonIdx + 2) : enc.summary;
            nearbyBubble = {
              residentId: enc.participants[0],
              name: displayName,
              text: topicLabel,
            };
            nearestBubbleDist = eDist;
          }
        }
      }

      const nearestTarget = selectBestInteractiveTarget(world, RESIDENTS);

      // Edge-gated throttled HUD sync
      hudSyncAccum += dt;
      const minuteInt = Math.floor(world.minuteOfDay);
      const nearestKey = nearestTarget ? `${nearestTarget.kind}:${nearestTarget.id}` : null;
      const bubbleKey = nearbyBubble ? `${nearbyBubble.residentId}:${nearbyBubble.text}` : null;
      const heldItem = world.playerHeldItem ?? null;
      const posture = world.playerPosture ?? 'standing';
      const playerLocation = world.playerLocation ?? 'exterior';
      const movedDist = Number.isNaN(lastSyncedX)
        ? 999
        : Math.hypot(world.playerPos.x - lastSyncedX, world.playerPos.z - lastSyncedZ);
      const edgeTriggered =
        !hasSyncedInitialHud ||
        nearestKey !== lastNearestId ||
        bubbleKey !== lastSyncedBubbleKey ||
        posture !== lastSyncedPosture ||
        heldItem !== lastSyncedHeldItem ||
        playerLocation !== lastSyncedLocation ||
        composed.weather.effective !== lastSyncedWeather ||
        composed.season.season !== lastSyncedSeason;

      if (
        edgeTriggered ||
        (hudSyncAccum >= 0.18 && (minuteInt !== lastSyncedMinuteInt || movedDist > 0.15))
      ) {
        hasSyncedInitialHud = true;
        hudSyncAccum = 0;
        lastNearestId = nearestKey;
        lastSyncedBubbleKey = bubbleKey;
        lastSyncedPosture = posture;
        lastSyncedHeldItem = heldItem;
        lastSyncedLocation = playerLocation;
        lastSyncedMinuteInt = minuteInt;
        lastSyncedX = world.playerPos.x;
        lastSyncedZ = world.playerPos.z;
        lastSyncedWeather = composed.weather.effective;
        lastSyncedSeason = composed.season.season;
        onHudSyncRef.current({
          minuteOfDay: world.minuteOfDay,
          playerPos: { ...world.playerPos },
          playerFacing: world.playerFacing,
          playerPosture: posture,
          playerHeldItem: heldItem,
          playerLocation,
          nearestTarget,
          nearbyBubble,
          weather: composed.weather.effective,
          season: composed.season.season,
        });
      }
    }

    function tick() {
      if (disposed || contextLost) return;
      timer.update();
      const rawDt = timer.getDelta();
      // Camera Professionalization: use the same dt budget as movement (250ms)
      // so the camera doesn't lag behind the player at low FPS. The exponential
      // damp is unconditionally stable for any dt — the 50ms cap had no numerical
      // justification and caused the camera to visually trail at <20 FPS.
      const dt = Math.min(rawDt, 0.25);
      perfProbe.frame(rawDt * 1000);
      const elapsed = timer.getElapsed();
      const state = screenStateRef.current;
      const world = worldRef.current;

      // Game Feel Feedback System: drain and dispatch pending feedback events.
      processFeedback(elapsed * 1000);

      // Seasonal wardrobe — edge-triggered on season change only (never per frame):
      // winter shifts every neighbor's knitwear to its winter-dyed heather and
      // shows the hand-knit neck warmers; spring/summer/autumn restore the
      // authoring colors and show exactly one seasonal accent per character
      // (WP-B). The rig-family wiring lives in applySeasonalWardrobeEdge (C4,
      // unit-tested); this block owns only the edge trigger.
      if (lastKnitSeason !== world.season) {
        lastKnitSeason = world.season;
        applySeasonalWardrobeEdge(world.season, {
          player: playerRig,
          nookOccupant: nookOccupantRig,
          bakeryOccupant: bakeryOccupantRig,
          copperwheelOccupant: copperwheelOccupantRig,
          residents: RESIDENT_ORDER.map((rid) => residentRigs[rid]),
        });
        // BUILD 02 seasonal surfaces (edge-triggered, zero per-frame cost):
        // benches grow their wool winter cushions in winter (Doc 05 §3.2).
        // BUILD 03 review HIGH-2: the meadow retint here was REMOVED — it ran on
        // tick 1 (lastKnitSeason boot edge) and wiped the within-season drift that
        // Frame 0's static block had applied, with no revision change to heal it.
        // meadowDressing.setSeasonDayProgress re-bases (and handles the spring
        // spread ±1 hue stop) on EVERY revision edge inside the renderer.
        for (const cushions of benchCushionGroups) {
          cushions.visible = world.season === 'winter';
        }
      }

      if (lastBellCountRef.current !== prevBellCountLocal) {
        prevBellCountLocal = lastBellCountRef.current;
        spawnChimeBurst(0, 3.1, -9.5);
      }
      if (lastFountainWishCountRef.current !== prevFountainWishLocal) {
        prevFountainWishLocal = lastFountainWishCountRef.current;
        const fSplash = getPropInteractionMetrics('fountain_plaza', world.playerPos).splashPos;
        envController.triggerFountainWishRipple(fSplash.x, fSplash.z);
        spawnSplashBurst(fSplash.x, 0.68, fSplash.z, false);
      }
      if (lastPondSkipCountRef.current !== prevPondSkipLocal) {
        prevPondSkipLocal = lastPondSkipCountRef.current;
        const pSplash = getPropInteractionMetrics('mirror_pond', world.playerPos).splashPos;
        envController.triggerPondRipple(pSplash.x, pSplash.z);
        spawnSplashBurst(pSplash.x, 0.14, pSplash.z, true);
      }

      // Step headless simulation clock & NPC navigation/runtime state.
      // fixed-timestep accumulator — the world clock, NPC
      // schedules and weather keep real-time pace even when frames exceed the
      // 50 ms clamp (up to 5 substeps per frame; the remainder is dropped to
      // avoid a death spiral on ~1 FPS software GL).
      const simOpts = {
        paused: state === 'paused',
        dialogueOpen: state !== 'playing' || dialogueOpenRef.current,
        activeDialogueResidentId: activeDialogueResidentRef.current,
      };
      simAcc = Math.min(simAcc + Math.min(rawDt, 0.25), 0.3);
      let simSteps = 0;
      while (simAcc >= SIM_STEP && simSteps < 5) {
        simAcc -= SIM_STEP;
        simSteps += 1;
        stepSimulationInPlace(world, SIM_STEP, simOpts);
      }

      // WP-3 (audit-1e F-UX-1): never grant a discovery silently. A 4-entry flag
      // sweep against the mount-time snapshot catches sim-tick grants the action
      // toast pipeline cannot see, then voices them: memory chime + chime sparkle
      // burst + HUD toast via onDiscoveryFound.
      for (let dIdx = 0; dIdx < EXPLORATION_DISCOVERIES.length; dIdx++) {
        const discovery = EXPLORATION_DISCOVERIES[dIdx];
        const flagSet = Boolean(world.sideFlags?.[discovery.sideFlag]);
        if (!flagSet) {
          seenDiscoveries.delete(discovery.id);
          continue;
        }
        if (seenDiscoveries.has(discovery.id)) continue;
        seenDiscoveries.add(discovery.id);
        cozyAudio.playMemoryChime();
        spawnChimeBurst(world.playerPos.x, 1.4, world.playerPos.z);
        onDiscoveryFoundRef.current?.(discovery.name);
      }

      // Update triggered player gesture pulses (wave / interact / talk)
      const latestPulse = playerActionPulseRef.current;
      if (latestPulse && latestPulse.seq !== lastPulseSeq) {
        lastPulseSeq = latestPulse.seq;
        activePulseKind = latestPulse.kind;
        activePulseTimer =
          latestPulse.kind === 'wave'
            ? 0.9
            : latestPulse.kind === 'interact'
            ? 0.78
            : latestPulse.kind === 'gift'
            ? 0.9
            : 0.65;
        if (latestPulse.focusPos) {
          activePulseFocusX = latestPulse.focusPos.x;
          activePulseFocusZ = latestPulse.focusPos.z;
          hasActivePulseFocus = true;
        } else {
          hasActivePulseFocus = false;
        }
        // Workstream D wave-back: exactly once per wave pulse, the friendliest
        // nearby outdoor resident mirrors the greeting (allocation allowed here —
        // this runs on pulse edges, never per frame).
        if (latestPulse.kind === 'wave') {
          let waveBackId: ResidentId | null = null;
          let waveBackDist = 3.6;
          for (let wi = 0; wi < RESIDENT_ORDER.length; wi++) {
            const waveCandidate = RESIDENT_ORDER[wi];
            if (world.occupancy?.residentId === waveCandidate) continue;
            if (activeDialogueResidentRef.current === waveCandidate) continue;
            const candidateRt = world.npcRuntime[waveCandidate];
            if (!candidateRt || candidateRt.posture === 'sitting') continue;
            if (candidateRt.emotion === 'angry' || candidateRt.emotion === 'frustrated') continue;
            if ((world.playerRelations?.[waveCandidate]?.affinity ?? 0) < 10) continue;
            const candidateDist = distance2D(world.playerPos, candidateRt.position);
            if (candidateDist < waveBackDist) {
              waveBackDist = candidateDist;
              waveBackId = waveCandidate;
            }
          }
          if (waveBackId) {
            residentGestures.set(waveBackId, { kind: 'wave', untilElapsed: elapsed + 1.4 });
          }
        }
      }
      if (activePulseTimer > 0) {
        activePulseTimer = Math.max(0, activePulseTimer - dt);
        if (activePulseTimer === 0) {
          activePulseKind = null;
          hasActivePulseFocus = false;
        }
      }

      const phase = getTimePhase(world.minuteOfDay);
      if (phase !== prevPhase) {
        prevPhase = phase;
      }

      // Player Movement (when playing and not in dialogue)
      let moveDirX = 0;
      let moveDirZ = 0;
      let inputMagnitude = 0;
      const sprintHeld = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
      const walkHeld = keysDown.has('AltLeft') || keysDown.has('AltRight');

      if (state === 'playing' && !dialogueOpenRef.current) {
        // Isometric screen-aligned keyboard + analog thumbstick input
        const up = keysDown.has('KeyW') || keysDown.has('ArrowUp');
        const down = keysDown.has('KeyS') || keysDown.has('ArrowDown');
        const left = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
        const right = keysDown.has('KeyD') || keysDown.has('ArrowRight');

        const keyHoriz = (right ? 1 : 0) - (left ? 1 : 0);
        const keyVert = (down ? 1 : 0) - (up ? 1 : 0);
        const joyX = joystickVectorRef.current.x;
        const joyY = joystickVectorRef.current.y;
        const joyMag = Math.hypot(joyX, joyY);

        const screenHoriz = keyHoriz + joyX;
        const screenVert = keyVert + joyY;

        if (Math.abs(screenHoriz) > 0.08 || Math.abs(screenVert) > 0.08) {
          tapWalkDest = null;
          tapWalkWaypoints = [];
          tapStuckSeconds = 0;
          pendingTargetAfterWalk = null;
          activePulseTimer = 0;
          activePulseKind = null;
          hasActivePulseFocus = false;
          // Camera-yaw-derived screen→world basis: identical
          // to the legacy constants at the authored 45° azimuth, correct at
          // every other camera yaw. Locked by roomFraming.test.ts.
          screenToWorldMove(screenHoriz, screenVert, cameraController.getYaw(), _moveVec);
          moveDirX = _moveVec.x;
          moveDirZ = _moveVec.z;
          inputMagnitude = Math.abs(keyHoriz) > 0 || Math.abs(keyVert) > 0 ? 1.0 : Math.min(1, joyMag);
        } else if (tapWalkDest) {
          // Track updated exterior resident position when walking to talk
          if (
            pendingTargetAfterWalk?.kind === 'resident' &&
            world.playerLocation === 'exterior'
          ) {
            const livePos = world.npcRuntime[pendingTargetAfterWalk.id as ResidentId]?.position;
            if (livePos && distance2D(tapWalkDest, livePos) > 0.9) {
              tapWalkDest = { ...livePos };
              tapWalkWaypoints = computeWaypointPath(world.playerPos, tapWalkDest, 0.48) ?? tapWalkWaypoints;
            }
          }

          const finalDx = tapWalkDest.x - world.playerPos.x;
          const finalDz = tapWalkDest.z - world.playerPos.z;
          const finalDist = Math.hypot(finalDx, finalDz);
          const arriveDist =
            pendingTargetAfterWalk?.kind === 'seat'
              ? 0.55
              : pendingTargetAfterWalk?.kind === 'prop'
              ? 0.65
              : pendingTargetAfterWalk?.kind === 'carryable'
              ? 1.45
              : pendingTargetAfterWalk
              ? 2.35
              : 0.35;

          if (finalDist <= arriveDist) {
            tapWalkDest = null;
            tapWalkWaypoints = [];
            tapStuckSeconds = 0;
            if (pendingTargetAfterWalk) {
              const target = pendingTargetAfterWalk;
              pendingTargetAfterWalk = null;
              cozyAudio.playUiTap(1.05);
              onSelectTargetRef.current(target);
            }
          } else {
            while (
              tapWalkWaypoints.length > 1 &&
              distance2D(world.playerPos, tapWalkWaypoints[0]) <= 0.55
            ) {
              tapWalkWaypoints.shift();
            }
            const nextWp = tapWalkWaypoints[0] ?? tapWalkDest;
            const dx = nextWp.x - world.playerPos.x;
            const dz = nextWp.z - world.playerPos.z;
            const wpDist = Math.hypot(dx, dz);
            if (wpDist > 0.05) {
              moveDirX = dx / wpDist;
              moveDirZ = dz / wpDist;
              inputMagnitude = finalDist < 1.1 ? 0.5 : 0.94;
            }
          }
        }
      }

      const curLocation: PlayerLocation = world.playerLocation ?? 'exterior';
      const locationChanged = curLocation !== prevWorldLocation;
      if (locationChanged) {
        prevWorldLocation = curLocation;
        tapWalkDest = null;
        tapWalkWaypoints = [];
        tapStuckSeconds = 0;
        pendingTargetAfterWalk = null;
        playerMotion = createInitialPlayerMotion(world.playerPos);
        if (curLocation !== 'exterior') {
          playerMotion.groundY = 0;
        }
        // the location transition reframes cleanly under the
        // scene veil (controller reset) instead of the legacy snap-then-redamp
        // double jolt; user yaw and zoom are preserved across the trip.
        const snapIsInterior = curLocation !== 'exterior';
        if (!snapIsInterior) {
          // Exterior re-entry: restore every faded shell to opaque while it is
          // off-screen so the porch/world always starts clean.
          setAllOccluderTargets(occlusion, 1);
        }
        cameraController.resetSmoothing();
      }

      const currentActiveProp = activePropIdRef.current;
      const interactionActive =
        currentActiveProp !== null || (activePulseTimer > 0 && activePulseKind === 'interact');
      if (interactionActive && tapWalkDest) {
        tapWalkDest = null;
        tapWalkWaypoints = [];
        tapStuckSeconds = 0;
        pendingTargetAfterWalk = null;
      }

      // consume the full frame delta in movement substeps
      // ≤ 50 ms so the player keeps real-time pace below 20 FPS instead of
      // dilating with the dt cap.
      let moveBudget = Math.min(rawDt, 0.25);
      let moveSteps = 0;
      while (moveBudget > 0.0001 && moveSteps < 5) {
        const moveStep = Math.min(SIM_STEP, moveBudget);
        moveBudget -= moveStep;
        moveSteps += 1;
        const moveResult = stepPlayerMovement({
          pos: world.playerPos,
          facing: world.playerFacing,
          motion: playerMotion,
          moveDirX,
          moveDirZ,
          inputMagnitude,
          sprintHeld,
          walkHeld,
          carryingItem: Boolean(world.playerHeldItem),
          interactionActive,
          posture: world.playerPosture ?? 'standing',
          seatId: world.playerSeatId ?? null,
          location: curLocation,
          extraInteriorBox:
            curLocation === 'cottage_interior' ? getActiveDecorCornerObstacle(world) : null,
          dt: moveStep,
        });

        world.playerPos = moveResult.pos;
        world.playerFacing = moveResult.facing;
        world.playerPosture = moveResult.posture;
        world.playerSeatId = moveResult.seatId;
        playerMotion = moveResult.motion;
      }

      // Cancel tap-walk cleanly if player stayed blocked on an obstacle
      // (D-8: plus an absolute timeout so wall-sliding can't hug forever).
      if (tapWalkDest && inputMagnitude > 0.1) {
        tapWalkTotalSeconds += dt;
        if (playerMotion.speed < 0.22) {
          tapStuckSeconds += dt;
        } else {
          tapStuckSeconds = 0;
        }
        if (tapStuckSeconds > 1.0 || tapWalkTotalSeconds > 6.0) {
          tapWalkDest = null;
          tapWalkWaypoints = [];
          pendingTargetAfterWalk = null;
          tapStuckSeconds = 0;
        }
      }

      if (playerMotion.footstepPending) {
        cozyAudio.playFootstep();
      }

      // Player game-feel presentation: footstep dust poofs on fast steps, a soft
      // burst on hard brakes / sharp reversals, and a step-impact squash envelope
      // fed to the rig (production game-feel pass, per Game Feel & Mario-style poofs).
      const indoorNow = curLocation !== 'exterior';
      if (playerMotion.footstepPending && playerMotion.speed > 4.4) {
        const f = world.playerFacing;
        dustFootSign = -dustFootSign;
        spawnDustPoof(
          world.playerPos.x + Math.cos(f) * 0.13 * dustFootSign,
          playerMotion.groundY,
          world.playerPos.z - Math.sin(f) * 0.13 * dustFootSign,
          -Math.sin(f) * 0.5,
          -Math.cos(f) * 0.5,
          Math.min(1, playerMotion.speed / PLAYER_SPRINT_SPEED),
          indoorNow,
        );
      }
      if (playerMotion.skidAmount > 0.4 && prevSkidForDust <= 0.4) {
        const f = world.playerFacing;
        const strength = Math.min(1, playerMotion.skidAmount + 0.3);
        spawnDustPoof(world.playerPos.x, playerMotion.groundY, world.playerPos.z, -Math.sin(f) * 0.85, -Math.cos(f) * 0.85, strength, indoorNow);
        spawnDustPoof(
          world.playerPos.x + Math.cos(f) * 0.18,
          playerMotion.groundY,
          world.playerPos.z - Math.sin(f) * 0.18,
          -Math.sin(f) * 0.6 + Math.cos(f) * 0.5,
          -Math.cos(f) * 0.6 - Math.sin(f) * 0.5,
          strength * 0.8,
          indoorNow,
        );
      }
      prevSkidForDust = playerMotion.skidAmount;
      const footImpact =
        playerMotion.footstepPending && playerMotion.speed > 2.2
          ? 0.035 * Math.min(1, playerMotion.speed / 6)
          : 0;
      impactSquashEnv = Math.max(footImpact, impactSquashEnv * Math.exp(-9 * dt));

      // Update tap destination ring
      if (tapWalkDest) {
        destRing.visible = true;
        destRing.position.set(
          tapWalkDest.x,
          getGroundHeightAt(tapWalkDest.x, tapWalkDest.z) + 0.012,
          tapWalkDest.z,
        );
        const pulse = 1 + Math.sin(elapsed * 6) * 0.12;
        destRing.scale.setScalar(pulse);
      } else {
        destRing.visible = false;
      }

      // Face speaker or water/landmark prop & choose contextual player pose (dialogue listen/talk, wave, interact)
      let playerAnim = playerMotion.animState;
      let playerLookYaw = 0;
      let playerLookPitch = 0;
      const dialogueResId = activeDialogueResidentRef.current;
      if (dialogueOpenRef.current && dialogueResId) {
        const occ = world.occupancy;
        const speakerPos =
          occ && occ.residentId === dialogueResId && occ.location === curLocation
            ? occ.localPos
            : world.npcRuntime?.[dialogueResId]?.position;
        if (speakerPos) {
          const targetYaw = Math.atan2(
            speakerPos.x - world.playerPos.x,
            speakerPos.z - world.playerPos.z,
          );
          if (world.playerPosture !== 'sitting') {
            world.playerFacing += wrapAngleDelta(world.playerFacing, targetYaw) * Math.min(1, dt * 8);
          }
          playerLookYaw = wrapAngleDelta(world.playerFacing, targetYaw);
          if (world.playerPosture !== 'sitting') {
            // Workstream D: a 'gift' pulse lands while the dialogue sheet is open
            // (the giver is handing an item over) — present it as the interact
            // gesture instead of dropping the player into 'listen'.
            playerAnim =
              activePulseTimer > 0 && activePulseKind === 'talk'
                ? 'talk'
                : activePulseTimer > 0 && activePulseKind === 'gift'
                ? 'interact'
                : 'listen';
          }
        }
      } else if (currentActiveProp !== null || (activePulseTimer > 0 && hasActivePulseFocus)) {
        let fx = activePulseFocusX;
        let fz = activePulseFocusZ;
        if (currentActiveProp !== null) {
          const propFocus = getPropInteractionMetrics(currentActiveProp, world.playerPos).focusPos;
          fx = propFocus.x;
          fz = propFocus.z;
        }
        const dx = fx - world.playerPos.x;
        const dz = fz - world.playerPos.z;
        if (dx * dx + dz * dz > 0.0025) {
          const targetYaw = Math.atan2(dx, dz);
          if (world.playerPosture !== 'sitting') {
            world.playerFacing += wrapAngleDelta(world.playerFacing, targetYaw) * Math.min(1, dt * 12);
          }
          playerLookYaw = wrapAngleDelta(world.playerFacing, targetYaw);
        }
        playerLookPitch = 0.16;
        if (
          world.playerPosture !== 'sitting' &&
          activePulseTimer > 0 &&
          activePulseKind &&
          playerMotion.speed < 1.35
        ) {
          // 'gift' is not a rig animState — present the hand-off as 'interact'.
          playerAnim = activePulseKind === 'gift' ? 'interact' : activePulseKind;
        }
      } else if (
        activePulseTimer > 0 &&
        activePulseKind &&
        world.playerPosture !== 'sitting' &&
        (activePulseKind === 'interact' || activePulseKind === 'gift'
          ? playerMotion.speed < 1.35
          : playerMotion.speed < 0.25)
      ) {
        playerAnim = activePulseKind === 'gift' ? 'interact' : activePulseKind;
      }

      // Animate player character rig cleanly with joint pivots, ground height & turn banking
      playerRig.root.position.set(world.playerPos.x, playerMotion.groundY, world.playerPos.z);
      playerRig.root.rotation.y = world.playerFacing;
      _playerAnimOpts.emotion =
        // Workstream D: a gift pulse reads as joy first — before the held-item
        // and dialogue heuristics below can override it.
        activePulseKind === 'gift'
          ? 'happy'
          : world.playerHeldItem
          ? 'happy'
          : dialogueResId
          ? 'curious'
          : 'relaxed';
      _playerAnimOpts.lookYaw = playerLookYaw;
      _playerAnimOpts.lookPitch = playerLookPitch;
      _playerAnimOpts.bankAngle = playerMotion.bankAngle;
      _playerAnimOpts.carrying = Boolean(world.playerHeldItem);
      // BUILD 02 (Doc 04 §4.4): the heavy water pail carries two-hand — both
      // mitts forward with a slight lean back; everything else keeps the rig's
      // build-time pose.
      _playerAnimOpts.carryPose = world.playerHeldItem === 'water_pail' ? 'two-hand' : undefined;
      _playerAnimOpts.isMoving = playerMotion.speed > 0.25;
      _playerAnimOpts.accelLean = playerMotion.accelAmount;
      _playerAnimOpts.squash =
        impactSquashEnv + playerMotion.skidAmount * 0.05 - playerMotion.accelAmount * 0.022;
      _playerAnimOpts.brakeDecel = playerMotion.skidAmount * 0.06;
      // Character-quality program (Workstream B/D): continuous gait speed and
      // seated ankle pitch reach the rig — the sitting seat resolves through the
      // same any-seat lookup the sim uses (indoor stools + outdoor benches).
      // The player is never page-reading. Every field is assigned unconditionally
      // so no stale scratch value survives between frames.
      _playerAnimOpts.speed = playerMotion.speed;
      _playerAnimOpts.seatHeight =
        world.playerPosture === 'sitting' && world.playerSeatId
          ? resolveAnySeatById(world.playerSeatId)?.seatHeight
          : undefined;
      _playerAnimOpts.seatedReading = false;
      animateCharacterRig(
        playerRig,
        playerAnim,
        playerMotion.walkPhase,
        elapsed,
        dt,
        0,
        _playerAnimOpts,
      );

      // Update environment lighting, seasonal tints, reactive props, resident rigs & HUD
      syncVisualAndHud(world, elapsed, dt);

      // Camera choreography — CameraController: continuous
      // yaw orbit, pitch band, per-location profiles, smoothed zoom + look
      // target, legacy-parity title/exterior/interior behavior. Raycast
      // occlusion via consumeProbeRequest().
      cameraController.setLocation(curLocation, state === 'title');
      cameraController.setDialogue(Boolean(dialogueResId));
      // Keep the active room's near full-walls hidden
      // at the current yaw (no-op at the authored angle; the greenhouse has no
      // tagged shell so it is never affected).
      if (curLocation === 'cottage_interior') {
        applyShellCutaway(cottageShellSides, cameraController.getYaw());
      } else if (curLocation === 'bakery_interior') {
        applyShellCutaway(bakeryShellSides, cameraController.getYaw());
      } else if (curLocation === 'nook_interior') {
        applyShellCutaway(nookShellSides, cameraController.getYaw());
      } else if (curLocation === 'copperwheel_interior') {
        applyShellCutaway(copperwheelShellSides, cameraController.getYaw());
      } else if (curLocation === 'woodshop_interior') {
        applyShellCutaway(woodshopShellSides, cameraController.getYaw());
      }
      cameraSnapshot.playerX = world.playerPos.x;
      cameraSnapshot.playerZ = world.playerPos.z;
      cameraSnapshot.groundY = playerMotion.groundY;
      cameraSnapshot.zoomRaw = zoomRef.current;
      if (dialogueResId && world.npcRuntime?.[dialogueResId]) {
        const sp = world.npcRuntime[dialogueResId].position;
        cameraSnapshot.dialogueNpcX = sp.x;
        cameraSnapshot.dialogueNpcZ = sp.z;
      } else {
        cameraSnapshot.dialogueNpcX = null;
        cameraSnapshot.dialogueNpcZ = null;
      }
      cameraController.update(dt, cameraSnapshot);

      // Interval-scheduled occlusion probes outdoors;
      // interiors are handled by the diorama swap (nothing to probe). Fades
      // tween every frame so entries/exits complete within ~200 ms.
      if (curLocation === 'exterior' && cameraController.consumeProbeRequest(dt)) {
        probeOcclusion(occlusion, camera, world.playerPos.x, 0.8, world.playerPos.z);
      }
      updateOcclusionFades(occlusion, dt);

      renderer.render(scene, camera);

      // Perf QA sampling (opt-in; branch costs ~2 int increments when disabled)
      if (perfProbe.shouldSampleGpu()) {
        perfProbe.sampleGpu(renderer);
      }
      if (perfProbe.shouldUpdateOverlay()) {
        perfProbe.refreshOverlay();
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Apply Frame-0 environment, weather, season, story flags, and character cues before first render
    syncVisualAndHud(worldRef.current, 0, 0);

    if (isSoftwareGl) {
      // Draw initial frame synchronously, then schedule via afterDraw
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    // One-time scene assembly cost (rigs, materials, textures) — measured, not estimated.
    perfProbe.noteSceneBuild(performance.now() - sceneBuildStart);

    return () => {
      disposed = true;
      perfProbe.disposeOverlay();
      if (window.__LS_PERF__ === perfProbe) {
        delete window.__LS_PERF__;
        delete window.__LS_SCENE_STATS__;
      }
      delete window.__LS_DRIFT_PROBE__;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setFeedbackChannels(null);
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
      resizeObs.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearInputs);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      // Living Depth WP-ζ: detach the recovery listeners and overlay.
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      contextOverlay.remove();
      disposeOcclusion(occlusion);
      // module-level ambient registries must clear on teardown
      // or every remount (StrictMode double-mount, error-boundary recovery)
      // leaked entries holding disposed materials, driven forever.
      disposeAmbientMotion();
      envController.dispose();
      progressionRigs.dispose();
      staticContactShadows.dispose();
      cottageInteriorRig.dispose();
      willowCottage.porchDecorRig.dispose();
      greenhouseInteriorRig.dispose();
      bakeryInteriorRig.dispose();
      nookInteriorRig.dispose();
      nookOccupantHitGeo.dispose();
      nookOccupantHitMat.dispose();
      bakeryOccupantHitGeo.dispose();
      bakeryOccupantHitMat.dispose();
      copperwheelOccupantHitGeo.dispose();
      copperwheelOccupantHitMat.dispose();
      copperwheelInteriorRig.dispose();
      meadowDressing.dispose();
      structureDressing.dispose();
      neighborhoodFloraRig.dispose();
      for (const propGroup of [porchHerbGroup, ghPlanterGroup]) {
        propGroup.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
          }
        });
      }
      orchardRig.dispose();
      orchardMicroLifeRig.dispose();
      orchardAmbientExtrasRig.dispose();
      neighborhoodBirdsRig.dispose();
      plazaLampsRig.dispose();
      // Gardening Expansion — dispose garden bed rigs.
      for (const { rig } of gardenBedRigs) rig.dispose();
      groundMat.dispose();
      groundGeo.dispose();
      cobbleMat.dispose();
      lanternMat.dispose();
      chimeGeo.dispose();
      chimeMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      dustTex.dispose();
      for (const p of dustParticles) p.mat.dispose();
      meadowTex.dispose();
      meadowMacroTex.dispose();
      cobbleTex.dispose();
      terracottaRoofTex.dispose();
      sageRoofTex.dispose();
      slateRoofTex.dispose();
      shadowTex.dispose();
      orchardSignTex.dispose();
      palette.disposeAll();
      timer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="neighborhood-canvas"
      role="img"
      aria-label="3D neighborhood view. Move with WASD or touch, press E to interact with the nearest thing."
      className="fixed inset-0 w-full h-full overflow-hidden"
    />
  );
};
