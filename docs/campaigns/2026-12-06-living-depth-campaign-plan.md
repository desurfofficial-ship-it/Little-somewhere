# Living Depth Campaign — Implementation Plan (2026-12-06)

**Branch:** `feat/living-depth-campaign` (from main @ `348ceae`, PRs #80–#83 verified merged).
**Baseline (re-executed, not assumed):** 1,770/1,770 tests, `tsc --noEmit` 0 errors, production build green, layer boundaries OK (102 game / 104 scene / 17 component; sanctioned W5), four-season smoke PASS.

## Mission

Determine whether the neighborhood is genuinely living or merely visually complete, then implement the strongest evidence-backed depth improvements using EXISTING architecture. Depth before size. No new residents, buildings, map area, currency, timers, or FOMO (Pillar 6 is non-negotiable).

## Method

Seven parallel read-only investigations (residents/social, interiors, discovery/replayability, resources, memory/journal, visual, mobile readiness), each citing file:line evidence, followed by adversarial re-verification of every candidate against actual source before selection (every claim below was re-checked by the implementation owner; no finding is trusted on report alone).

## Audit findings that drove selection (verified)

1. **Pinecone Woodshop is the weakest interior.** Five of six interiors run the proven rhythm (day-cycle exhibit → once-per-day ritual → counter → practice tier → mastery echo → journal row). The woodshop has the shell (room, occupant, invitation, v16 state, dialogue) but none of the rhythm's downstream half: no day-cycle exhibit (only chalk text rotates, `actions.ts:4586-4591`), no granted item (`pourWorkshopCupAction` grants nothing, `actions.ts:4637-4684`), no seats (`woodshop.ts` exports no seat registry; `qa03-cross-venue-sit.test.ts` matrix omits the room), and its counters (`WoodshopState`, `woodshop.ts:156-165`) are consumed by nothing except Barnaby's check-in — absent from `everyday.ts:163-231` practice tiers, `journal.ts:1080-1263` landmark rows, `masteryEcho.ts`, and the `emergentStories.ts:294-300` community pulse.
2. **Festivals are a Journal button, not a world event.** `attendFestivalAction` (`actions.ts:5540-5640`) grants a memory + trust bump; no plaza gathering, no NPC presence, no dialogue afterlife, zero year-to-year variation — while `SEASONAL_FESTIVALS` strings already describe gatherings ("the plaza fills with crates…", `seasonalRotation.ts:160-167`). The schedule-override hook needed for the gathering already exists (`needsReconciledOverride`, `simulation.ts:1128-1134`; beat constructor at `simulation.ts:442-455`).
3. **Social circles are dead data.** `deriveEmergentSocialGroups` runs daily and persists (`storage.ts:1236`), but `areInSameSocialGroup`/`getResidentGroupIds` (`perceptions.ts:289-311`) have zero non-test consumers. Encounter pairing (`simulation.ts:1489-1505`) ignores them.
4. **Coherence defects.** (a) One-time shared activities can be re-offered after completion: `canOfferInvitation` (`invitations.ts:161-227`) has no completion gate while `completeSharedActivity` permanently refuses (`activities.ts:615-626`) — the host is seated with a completion choice that silently no-ops (`actions.ts:300-307`). (b) `mailboxUnread: true` is stamped every day advance (`storage.ts:1213`) regardless of new mail — a false daily nag; `hasUnreadVillageMail` (`mail.ts:719-729`) already computes the honest value. (c) Interior item grants bypass `applyItemGrants` (`inventory.ts:1151-1177`), so chips can promise items refused at stack cap (starter seeds, bakery share, nook tea, copperwheel tea). (d) Intra-day memory evictions on the gossip path (`memories.ts:1366`), provenance-upgrade path (`memories.ts:569`) and dialogue/gift writers (`actions.ts:643-718`) skip the biography fold that the day-seam paths perform. (e) Day seam builds the new NPC runtime with the previous day's season (`storage.ts:1206` passes `state.season` while the rolled world already carries `nextSeason`, `storage.ts:1129`) — residents read previous-season anchors for up to ~55 sim-minutes on season-boundary days.
5. **WebGL context loss is a silent brick.** Zero `webglcontextlost`/`webglcontextrestored` listeners in `src/`; the loop re-schedules unconditionally and `tick()` has no guard — on mobile memory-pressure kills, the game freezes without recovery UI.

## Selected work packages (scored on impact / replayability / systemic depth / resident value / delight / reuse / Pillar 6 / mobile cost / complexity / risk)

- **WP-α — Pinecone Woodshop gameplay completion** (game + existing scene reactions): day-rotating joinery exhibit (3-piece LR-6 canon), tea corner grants `chamomile_pear_tea` (mirrors nook/CW; joins the sit-and-sip ritual), two sittable tea-corner stools via the existing seat registries, `woodshopMilestone` sideFlag + Barnaby mastery topic, tea_tables practice + journal landmark row + community pulse wiring. No schema change (milestone is a sideFlag; counters exist in v16).
- **WP-β — Festival plaza gatherings**: on festival day (first day of each season), met-or-not residents gather at deterministic walkable plaza anchors during afternoon + golden (same override pattern as the reconciled gazebo beat; reconciled beat keeps precedence); the day seam writes durable attendance memories; festival echo topics (knowledge-safe) let residents reflect; Journal Attend button unchanged (zero FOMO — attendance never punished, next season always brings another).
- **WP-γ — Social circles become real**: same-group pairs get a deterministic pairing affinity bonus; People cards gain a derive-only circle line (silent when empty).
- **WP-ε — Coherence & honesty fixes**: invitation completion gate; honest mailbox badge; honest interior item grants via `applyItemGrants`; biography-fold parity for all intra-day memory writers; season-correct day-seam runtime.
- **WP-ζ — WebGL context-loss recovery**: `webglcontextlost` prevents default + pauses the loop with an in-canvas storybook overlay; restore path remounts the canvas through React (thorough dispose path already exists); source-scan pin test (seasonalWardrobe pin precedent).

## Rejected candidates (with reasons)

- **Resident-initiated postcards (C-07)**: strong candidate, deferred to follow-up to keep this campaign reviewable; registry row + unlock predicates alone would pass, but bundling dialogue content in 4 packages is already the review budget.
- **Welcome-back digest (C-05)**: derive-only digest is safe but the tone/shape deserves its own design pass with the roadmap contract.
- **Playable emergent-seed verbs, witnessed lane moments, collection-complete beats, resident day-debrief topics**: real opportunities, each needs dialogue-content review cycles; documented for the next campaign.
- **Encounter player-proximity radius tuning**: changes social-sim formation globally; test-churn risk out of proportion for this campaign.
- **Greenhouse "Mina tends at night"**: risks diluting the GA-2 care-streak economy; needs a design decision first.
- **Draw-call batching (walls/rails, character merges, droplets)** and **winter accumulation pass**: real mobile wins (−130..−190 draws for walls) but visual/identity-sensitive; belong to a dedicated visual campaign with capture evidence.
- **Sunday Market, multi-day festivals**: Stage 3 contract explicitly requires design specs first.

## Gates

Every package: `npm test`, `npm run lint`, `npm run build`, layer boundaries; campaign-end: four-season smoke, perf comparison (existing perfProbe protocol), browser smoke at 1440×900 + 390×844 with 0 console errors, golden-topics regeneration with justification where topics are added.
