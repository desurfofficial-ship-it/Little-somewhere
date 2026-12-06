/**
 * Authoritative dialogue content aggregation point.
 *
 * DIALOGUE_TOPICS is concatenated from content modules in EXACTLY the
 * original narrative.ts array order (Dialogue Modularization,
 * 2026-11). Do not reorder the spreads: topic order is part of the
 * verified compatibility contract (see scripts/topic snapshots and
 * src/game/dialogueRegistry.test.ts).
 *
 * Ownership notes (actual content organization, which differs from the
 * blueprint's per-resident guess): personal storylines are sequential
 * multi-resident community arcs, so personal/ modules are arc-owned
 * files, not per-resident files. Copperwheel Cottage dialogue joined as
 * interiors/copperwheel.ts in Milestone 3 Build 9 (Arthur's workshop
 * invitation + daily check-in).
 */
import type { DialogueTopic } from '../types';
import { BELL_QUEST_TOPICS } from './quest/bellQuest';
import { CONFLICT_MEDIATION_TOPICS } from './quest/conflicts';
import { ZINE_ARC_TOPICS } from './personal/zineArc';
import { HERB_HEARTH_ARC_TOPICS } from './personal/herbHearthArc';
import { MUSIC_STAND_ARC_TOPICS } from './personal/musicStandArc';
import { POCKET_WATCH_ARC_TOPICS } from './personal/pocketWatchArc';
import { LANTERN_ARC_TOPICS } from './quest/lanternsArc';
import { STORYLINE_EPILOGUE_TOPICS } from './events/epilogues';
import { ORCHARD_ARC_TOPICS } from './personal/orchardArc';
import { ORCHARD_EPILOGUE_TOPICS } from './events/orchardEpilogue';
import { EVENT_CELEBRATION_TOPICS } from './events/celebrations';
import { GOSSIP_TOPICS } from './everyday/gossip';
import { RELATIONSHIP_TOPICS } from './everyday/relationships';
import { WEATHER_SEASON_TOPICS } from './everyday/weather';
import { DAILY_SLICE_TOPICS } from './everyday/smalltalk';
import { EVERYDAY_HOME_TOPICS } from './everyday/home';
import { REFLECTION_TOPICS } from './everyday/reflections';
import { COMMUNITY_ECHO_TOPICS } from './everyday/communityEcho';
import { PHOTO_ECHO_TOPICS } from './everyday/photoEcho';
import { GARDEN_ECHO_TOPICS } from './everyday/gardenEcho';
import { FISHING_ECHO_TOPICS } from './everyday/fishingEcho';
import { ENCOUNTER_ECHO_TOPICS } from './everyday/encounterEcho';
import { TEACHING_TOPICS } from './everyday/teaching';
import { SEASONAL_SLICE_TOPICS } from './everyday/seasonalSlice';
import { ROWAN_SLICE_TOPICS } from './everyday/rowanSlice';
import { SEASON_TOPICS } from './everyday/seasons';
import { ACCOMPLISHMENT_ECHO_TOPICS } from './everyday/accomplishmentEcho';
import { MASTERY_ECHO_TOPICS } from './everyday/masteryEcho';
import { RESIDENT_NEEDS_TOPICS } from './everyday/residentNeedsEcho';
import { PERCEPTION_ECHO_TOPICS } from './everyday/perceptionEcho';
import { GREENHOUSE_TOPICS } from './interiors/greenhouse';
import { BAKERY_TOPICS } from './interiors/bakery';
import { BOOK_NOOK_TOPICS } from './interiors/bookNook';
import { COPPERWHEEL_TOPICS } from './interiors/copperwheel';
import { WILDS_TOPICS } from './interiors/wilds';
import { WOODSHOP_TOPICS } from './interiors/woodshop';
import { INVITATION_TOPICS } from './invitations';
import { SHARED_VISIT_ECHO_TOPICS } from './everyday/sharedVisitEcho';
import { PURSUIT_ECHO_TOPICS } from './everyday/pursuitEcho';
import { FESTIVAL_ECHO_TOPICS } from './everyday/festivalEcho';

export const DIALOGUE_TOPICS: readonly DialogueTopic[] = [
  ...BELL_QUEST_TOPICS, // 5 topics
  ...CONFLICT_MEDIATION_TOPICS, // 2 topics
  ...ZINE_ARC_TOPICS, // 4 topics
  ...HERB_HEARTH_ARC_TOPICS, // 3 topics
  ...MUSIC_STAND_ARC_TOPICS, // 3 topics
  ...POCKET_WATCH_ARC_TOPICS, // 3 topics
  ...LANTERN_ARC_TOPICS, // 3 topics
  ...STORYLINE_EPILOGUE_TOPICS, // 2 topics
  ...ORCHARD_ARC_TOPICS, // 4 topics
  ...ORCHARD_EPILOGUE_TOPICS, // 1 topic
  ...EVENT_CELEBRATION_TOPICS, // 3 topics
  ...GOSSIP_TOPICS, // 7 topics
  ...RELATIONSHIP_TOPICS, // 6 topics
  ...WEATHER_SEASON_TOPICS, // 2 topics
  ...DAILY_SLICE_TOPICS, // 18 topics
  ...EVERYDAY_HOME_TOPICS, // 5 topics
  ...GREENHOUSE_TOPICS, // 2 topics
  ...BAKERY_TOPICS, // 2 topics
  ...BOOK_NOOK_TOPICS, // 2 topics
  ...COPPERWHEEL_TOPICS, // 2 topics (Milestone 3 Build 9 — Copperwheel Cottage, Arthur)
  ...WILDS_TOPICS, // 2 topics (Build 10 — The Wild Hollows exploration check-ins)
  // WP-C (2026-12-05): Pinecone Woodshop visitable interior (Barnaby) — the
  // invite + daily check-in pair in the Copperwheel pattern, appended after
  // the interiors block per the append-only ordering contract. Golden
  // snapshot regenerated 180 → 182 with justification recorded in
  // scripts/dialogue-topics-golden-justification.md.
  ...WOODSHOP_TOPICS, // 2 topics (WP-C — Pinecone Woodshop, Barnaby)
  ...INVITATION_TOPICS, // Living Relationships LR-1 / LR-2
  // Social Foundation SF-4 (2026-11): memory-callback reflections, appended
  // at the registry tail per the append-only ordering contract. Golden
  // snapshot regenerated 85 → 86 with justification recorded in
  // docs/architecture/living-relationships/22-social-foundation-contracts.md.
  ...REFLECTION_TOPICS,
  // Community Projects social afterlife (feat/community-social-consequences):
  // stage-aware echoes of the GA-1 contribution reducer's witness/participant
  // memory writes. Appended strictly after REFLECTION_TOPICS per the
  // append-only ordering contract; the SF4-07 milestone pin migrated to this
  // module's last topic. Golden snapshot regenerated 90 → 93 with
  // justification recorded in the SC-A audit report.
  ...COMMUNITY_ECHO_TOPICS,
  // Photography social afterlife (Stage 3 Continuation, Workstream B): two
  // stage-aware echoes of the photography reducer's `photo`-tagged witness
  // memory writes. Appended strictly after COMMUNITY_ECHO_TOPICS per the
  // append-only ordering contract; the SF4-07 milestone pin migrates to this
  // module's last topic (`everyday_photo_noticer`). Tag is `'photo'` (NOT
  // `'shared_photo'`) → no SF-4 R1 context boost → these topics stay gentle
  // below the community band. Golden snapshot regenerated 93 → 95.
  ...PHOTO_ECHO_TOPICS,
  // Gardening social afterlife (Everyday Activity Social Integration): two
  // stage-aware echoes of the tendResidentGardenInPlace reducer's 'garden'-
  // tagged witness memory writes. Appended after PHOTO_ECHO_TOPICS per the
  // append-only ordering contract. Tag is 'garden' (not 'shared_garden') →
  // no SF-4 boost → stays gentle below the community band.
  ...GARDEN_ECHO_TOPICS,
  // Fishing social afterlife (Everyday Activity Social Integration): echoes
  // of the fishing reducer's 'fishing'-tagged witness memory writes. Appended
  // after GARDEN_ECHO_TOPICS per the append-only ordering contract.
  ...FISHING_ECHO_TOPICS,
  // Neighborhood Echoes: dialogue echo topics for orphaned witness memory
  // tags. Closes the action→memory→dialogue loop for NPC↔NPC encounters
  // (witnessed_chat, encounter_neighbor_chat, witnessed_friction,
  // encounter_friction) and player-action witnesses (fountain_wish, pond_skip,
  // player_blunt_observed, player_amends). Appended after FISHING_ECHO_TOPICS
  // per the append-only ordering contract.
  ...ENCOUNTER_ECHO_TOPICS,
  // Living Relationships LR-4 (2026-11): first `requiresTeachingKnown`
  // content topic (`teaching_nora_featured_reading`), appended strictly after
  // PHOTO_ECHO_TOPICS per the append-only ordering contract. Golden snapshot
  // regenerated 95 → 96 with written justification in
  // scripts/dialogue-topics-golden-justification.md.
  ...TEACHING_TOPICS,
  // Seasonal everyday voices + Rowan daily slice topics (STEP 3 C-02).
  ...SEASONAL_SLICE_TOPICS,
  // Accomplishment acknowledgments (Phase 2 Workstream B).
  ...ACCOMPLISHMENT_ECHO_TOPICS,
  // Everyday activity mastery acknowledgments (Phase 3 C-03 lite).
  ...MASTERY_ECHO_TOPICS,
  // Gameplay Evolution: NPC-initiated daily needs. Residents express what they
  // need today (derived from simSeed + day), creating real opportunity cost —
  // the player's finite daily items have multiple competing consumers.
  // Fulfilling a need via gifting grants bonus trust. No FOMO: unmet needs
  // expire silently. Golden 133 → 134.
  ...RESIDENT_NEEDS_TOPICS,
  // Directional NPC perception echoes (Core Gameplay Integration Campaign, Workstream F).
  ...PERCEPTION_ECHO_TOPICS,
  // Rowan day-1 daily-slice pool (STEP 3 C-02): three unconditional topics
  // sourced from his authored orchard schedule, season-aware via world.season
  // inside buildText (seasonal color, never seasonal exclusivity). Appended
  // after PERCEPTION_ECHO_TOPICS per the append-only ordering contract
  // (integration reconciliation: RESIDENT_NEEDS moved ahead of perception
  // echoes on main; the Seasons That Live blocks stay at the registry tail).
  ...ROWAN_SLICE_TOPICS,
  // Seasonal everyday voices (STEP 3 C-02, Seasons That Live): two topics per
  // season consuming the dormant `seasons` condition, gated exactly `seasons`
  // + `notSeenToday` + `minTier: 'acquaintance'`. Strictly additive seasonal
  // color; ordinary topics are never season-gated. Appended at the registry
  // tail per the append-only ordering contract.
  ...SEASON_TOPICS,
  // Stage 3 — Memory-Driven Living World (validation report §9 #3 / V-3): the
  // three missing shared-experience echoes (Sora tea cart, Clara morning
  // pastry, Toby sketching hour) in the proven everyday/reflections pattern.
  // Appended at the registry tail per the append-only ordering contract;
  // golden snapshot regenerated 157 → 160 with written justification in
  // scripts/dialogue-topics-golden-justification.md.
  ...SHARED_VISIT_ECHO_TOPICS,
  // Stage 4 WP-A — Year 2+ resident pursuit chapters (WorldState v15): the
  // twenty pursuit stage-turn echoes (10 residents × 2 turns, RESIDENT_ORDER
  // × stage order) in the same proven reflections pattern, gated on the
  // speaker's own PERMANENT stage-turn memory row (no maxDaysOld window).
  // Appended at the registry tail per the append-only ordering contract;
  // golden snapshot regenerated 160 → 180 with written justification in
  // scripts/dialogue-topics-golden-justification.md.
  ...PURSUIT_ECHO_TOPICS,
  // Living Depth WP-β — festival plaza gatherings: the ten per-resident
  // festival echoes (RESIDENT_ORDER order) in the same proven reflections
  // pattern, gated on the speaker's own firsthand attendance memory
  // (festival_gathering, durable 18d; maxDaysOld 6 keeps the afterlife
  // fresh). Appended at the registry tail per the append-only ordering
  // contract; golden snapshot regenerated 183 → 193 with written
  // justification in scripts/dialogue-topics-golden-justification.md.
  ...FESTIVAL_ECHO_TOPICS,
];
