# Neighborhood Echoes — Dialogue Echo Topics for Orphaned Witness Memory Tags

- **Date**: 2026-11-30
- **Repository commit examined**: `64422fc` (origin/main at time of audit)
- **Status**: PROPOSED — awaiting implementation authorization
- **PR #63 dependency**: None — this proposal does not depend on Lane Whispers being merged

---

## 1. Problem statement

The NPC simulation produces rich social memories every tick — NPC↔NPC encounters, witnessed friction, player actions observed by neighbors — but **zero dialogue topics consume the encounter/witnessed tags**. The simulation writes ~12 distinct memory tags that are never read by any dialogue topic. Players watch NPCs gather, chat, and friction daily, but **no NPC ever mentions these events in later conversation**.

This is the single largest "why don't they ever talk about that?" gap in the game. The action→memory→dialogue feedback loop — the core promise of "a neighborhood that remembers" — is closed for fishing (2 echo topics), photography (2), gardening (2), and community projects (3). It is **completely open** for the simulation's most frequent social event: NPC↔NPC encounters.

**Evidence**:
- `simulation.ts:1560` writes `encounter_${topic.tag}` participant memories (9 tag variants: `neighbor_chat`, `helped_chore`, `reconciled_chat`, `evening_almanac`, `pond_stories`, `bell_chimes`, `orchard_tea_talk`, `orchard_tart_talk`, `orchard_blossoms`)
- `simulation.ts:1593` writes `witnessed_chat` / `witnessed_friction` witness memories for every nearby non-participant
- `actions.ts:2201` writes `fountain_wish` witness memories
- `actions.ts:2283` writes `pond_skip` witness memories
- `actions.ts:843` writes `player_amends` witness memories
- `actions.ts:818` writes `player_blunt_observed` witness memories
- **Grep-verified**: `src/game/dialogue/**` references NONE of these tags

---

## 2. Desired player experience

**Before**: The player walks past Clara and Mina chatting by the fountain. Later, they talk to Barnaby. Barnaby says his usual smalltalk. The encounter Clara and Mina had is forgotten — written to Barnaby's memory (if he was nearby) but never mentioned.

**After**: The player walks past Clara and Mina chatting by the fountain. Later, they talk to Barnaby. Barnaby says: *"I saw Clara and Mina catching up by the plaza earlier — seemed like a good conversation. The lane's been lively today."* The player feels that Barnaby noticed the world around him. The neighborhood feels alive.

Similarly:
- The player wishes at the fountain. Later, Sora mentions: *"Someone made a wish at the old fountain yesterday — I saw the coin glint. Did it land heads up?"*
- The player skips stones at the pond. Later, Toby says: *"I heard stones skipping at Mirror Pond the other afternoon — sounded like you were having a good time."*
- Arthur and Clara have a friction encounter. Later, Nora says: *"I think Arthur and Clara had a prickly exchange by the gazebo yesterday. I hope they're alright."*

These moments are **emergent** — they derive from actual simulation state, not scripted content. They create the sense that the neighborhood exists beyond the player and that residents notice each other.

---

## 3. Feature boundaries

### Included
- 6-8 new echo dialogue topics in a new `src/game/dialogue/everyday/encounterEcho.ts` module
- Topics gate on orphaned witness/participant memory tags via `requiresNpcMemory` + `unmentionedOnly: true`
- Topics use the proven `makeSimpleTopic` + `findSpeakerMemory` + `markMemoryTagsMentioned` pattern
- Registration in `dialogue/index.ts` (append-only) + golden snapshot regeneration
- Tests for tag consumption, unmentionedOnly gating, and name resolution

### Excluded
- No new simulation behavior (no new memory writes)
- No new witness tags (consumes existing tags only)
- No new UI surfaces (echoes surface through existing dialogue system)
- No schema migration
- No new seed kinds
- No modification to `emergentStories.ts` or Lane Whispers
- No new activities, recipes, or community projects
- No welcome-back experience
- No People-card changes

### Future work
- Tappable whispers (connect Lane Whispers to dialogue)
- Seasonal/trait-gated smalltalk (`seasons` / `requiresTraits` conditions are wired but unused)
- Practice tier-up memories
- Activity interconnection (fishing→cooking pipeline)

---

## 4. Existing systems involved

| System | File | Role |
|---|---|---|
| Memory write (encounters) | `simulation.ts:1560,1593` | Writes `encounter_*` participant + `witnessed_chat`/`witnessed_friction` witness tags |
| Memory write (player actions) | `actions.ts:818,843,2201,2283` | Writes `player_blunt_observed`, `player_amends`, `fountain_wish`, `pond_skip` witness tags |
| Echo topic template | `dialogue/everyday/fishingEcho.ts` | Proven 2-stage pattern: witness echo + broader noticer |
| Topic builder | `dialogueEngine.ts:629` (`makeSimpleTopic`) | Creates a simple topic with condition + content |
| Memory finder | `dialogueEngine.ts:124` (`findSpeakerMemory`) | Retrieves the speaking resident's matching memory |
| Memory mention marker | `DialogueChoice.markMemoryTagsMentioned` | Flips `mentionedToPlayer` to retire the echo |
| Topic registration | `dialogue/index.ts:47` | Append-only `DIALOGUE_TOPICS` array |
| Golden snapshot | `scripts/dialogue-topics-golden.json` | Regenerated via `scripts/generate_dialogue_golden.ts` |

---

## 5. Implementation architecture

### Data flow
1. Simulation writes encounter/witnessed memories to `world.npcMemories[id]` (already happening)
2. Player talks to a resident → `buildResidentDialogue` evaluates all `DIALOGUE_TOPICS`
3. New echo topic's `requiresNpcMemory` condition finds the speaking resident's matching memory
4. If found + `unmentionedOnly: true` + not yet mentioned → topic is eligible
5. `buildText` reads `mem.subjectResidents` to personalize ("I saw Clara and Mina...")
6. Player selects the warm choice → `markMemoryTagsMentioned` flips the memory's `mentionedToPlayer` flag
7. Topic retires (won't fire again for this memory)

### Proposed topics (6-8)

| Topic ID | Tag gated on | Priority | Description |
|---|---|---|---|
| `everyday_encounter_witness_echo` | `witnessed_chat` | 8 | A neighbor recalls seeing two residents chatting |
| `everyday_encounter_participant_echo` | `encounter_neighbor_chat` | 6 | A participant recalls a pleasant chat |
| `everyday_encounter_friction_witness` | `witnessed_friction` | 10 | A neighbor noticed a prickly exchange |
| `everyday_encounter_friction_participant` | `encounter_friction` | 8 | A participant reflects on a tense moment |
| `everyday_fountain_wish_echo` | `fountain_wish` | 8 | A neighbor saw the player wish at the fountain |
| `everyday_pond_skip_echo` | `pond_skip` | 8 | A neighbor heard stones skipping |
| `everyday_player_blunt_echo` | `player_blunt_observed` | 10 | A neighbor saw the player be tactless |
| `everyday_player_amends_echo` | `player_amends` | 10 | A neighbor saw the player make amends |

### Key design note: `subjectPlayer` filter
- Encounter/participant tags have `subjectPlayer: false` (the NPC is the subject, not the player)
- The `requiresNpcMemory` condition should **omit** `subjectPlayer` (or set it to `false`) for encounter echoes
- Player-witness tags (`fountain_wish`, `pond_skip`, etc.) have `subjectPlayer: true` (the player is the subject) — use `subjectPlayer: true` for those

### Persistence implications
- **None** — no new persisted state. Echoes consume existing `npcMemories` and retire via `mentionedToPlayer` flag (already persisted in v13)

### Performance implications
- **Negligible** — `findSpeakerMemory` scans ≤14 memories per resident (cap enforced). 6-8 new topics add ~6-8 `findSpeakerMemory` calls per dialogue session, each scanning a 14-element array. Total: ~100 comparisons per dialogue open.

### Mobile considerations
- Echoes surface through the existing dialogue sheet (no new UI)
- Text is short (1-2 sentences per topic, matching existing echo patterns)
- No camera, layout, or touch changes

---

## 6. Gameplay design

### Player discovery
The player discovers echoes organically — they talk to residents as usual, and sometimes a resident mentions something they witnessed. There is no prompt, notification, or quest marker. The player simply notices that neighbors are more aware of the world.

### Player agency
The player can:
- **Listen** — read the echo and move on (the memory is marked as mentioned)
- **Respond warmly** — the warm choice grants +1 trust and marks the memory
- **Ignore** — if the player doesn't select the echo topic, it remains eligible (surfaces again next conversation until mentioned)

### Resident behavior
Residents don't change behavior based on echoes. The echoes are purely conversational — they don't affect activity selection, relationships, or simulation state (beyond the `mentionedToPlayer` flag retirement).

### Meaningful outcomes
- The neighborhood feels alive — residents notice and remember social events
- Friction echoes create awareness of NPC tensions (supporting rift-bridging opportunities)
- Player-witness echoes create social consequences for tactless behavior (and rewards for amends)
- The action→memory→dialogue loop is closed for the simulation's most frequent social events

---

## 7. Technical scope

| Aspect | Estimate |
|---|---|
| Files to change | 3-4 (new `encounterEcho.ts`, `dialogue/index.ts`, `scripts/dialogue-topics-golden.json`, 1 test file) |
| New LOC | ~200-250 (6-8 topics × ~25-30 LOC each + registration + tests) |
| Complexity | **Low** — pure content addition following a proven pattern |
| Risk | **Very low** — additive only, no behavioral changes |
| Schema implications | None (v13 unchanged) |
| Test requirements | ~6-8 new tests (tag consumption, unmentionedOnly, name resolution, golden snapshot) |
| Dependencies | None — all infrastructure exists |

---

## 8. Test plan

1. **Tag consumption**: For each new topic, verify `requiresNpcMemory` finds the correct tag
2. **UnmentionedOnly gating**: Verify the topic surfaces once, then retires after `markMemoryTagsMentioned`
3. **Name resolution**: Verify `mem.subjectResidents` names are resolved to display names in `buildText`
4. **Golden snapshot**: Verify the regenerated snapshot includes the new topics at the correct position
5. **No mutation**: Verify the echo topics don't mutate world state (beyond the `mentionedToPlayer` flag)
6. **Regression**: Verify existing echo topics (fishing, photo, garden, community) still work

---

## 9. Acceptance criteria

- [ ] New `encounterEcho.ts` module with 6-8 echo topics
- [ ] Topics registered in `dialogue/index.ts` (append-only)
- [ ] Golden snapshot regenerated
- [ ] Each topic gates on the correct orphaned tag via `requiresNpcMemory`
- [ ] `unmentionedOnly: true` prevents repetition
- [ ] `markMemoryTagsMentioned` retires the echo after one mention
- [ ] `buildText` resolves `subjectResidents` to display names
- [ ] `tsc --noEmit` passes
- [ ] `npm test` passes with all existing tests + new tests
- [ ] `npm run build` passes
- [ ] `check_layer_boundaries.ts` passes
- [ ] No schema migration
- [ ] No simulation changes

---

## 10. Risks and mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Encounter memories have `subjectPlayer: false` — `requiresNpcMemory` might filter them out | Medium | Verify `findSpeakerMemory` handles `subjectPlayer: undefined/false` correctly; omit the filter or set it explicitly |
| Too many echo topics could overwhelm dialogue selection | Low | `unmentionedOnly: true` + `maxDaysOld: 4` + `notSeenToday: true` ensure each fires once per memory, then retires |
| Friction echoes could feel punitive | Low | Frame as concern ("I hope they're alright") not judgment; the player is the listener, not the subject |
| Golden snapshot count change breaks existing tests | Low | Update `stage3-baseline.test.ts` + `lr4-teaching.test.ts` + `lr5-arthur.test.ts` count assertions (same pattern as prior PRs) |

---

## 11. Implementation sequencing

1. **S1**: Create `encounterEcho.ts` with 4 encounter echo topics (witness_chat, participant, friction_witness, friction_participant) + register + golden snapshot
2. **S2**: Add 4 player-witness echo topics (fountain_wish, pond_skip, player_blunt, player_amends) to the same file
3. **S3**: Write tests + update existing golden-count assertions
4. **S4**: Full verification (tsc + tests + build + boundary)

---

## 12. Authorization boundary

**This proposal is implementation-ready but NOT authorized for implementation.** Implementation requires separate authorization. No gameplay implementation occurred during this proposal phase.

---

## 13. Adversarial review findings

### Critic challenge 1: "Is this just more content, not more depth?"
**Response**: No — this is interconnection, not volume. The content already exists (the simulation produces the memories). The echo topics are the bridge that makes the existing simulation depth player-visible. Without them, the NPC↔NPC social engine is a tree falling in an empty forest.

### Critic challenge 2: "Could this be achieved through a smaller change?"
**Response**: No smaller change exists. The only way to consume `npcMemories` in dialogue is through `requiresNpcMemory` conditions on dialogue topics. There is no generic "mention any unmentioned memory" mechanism — each tag needs its own topic. The pattern is proven (11 existing echo topics) and the cost is ~200 LOC of content.

### Critic challenge 3: "Does this duplicate Lane Whispers?"
**Response**: No — Lane Whispers surfaces derived story seeds (rifts, traditions, feelings) in the journal. Neighborhood Echoes surfaces raw witness memories in dialogue. They are complementary: Lane Whispers tells the player "what's happening"; Neighborhood Echoes lets residents talk about what they saw. One is a journal UI feature; the other is a dialogue content feature.

### Critic challenge 4: "Is the game too sparse for this to matter?"
**Response**: The game has 10 residents who produce dozens of encounter memories per in-game day. With 6-8 echo topics consuming 6-8 tags, the player will hear 1-3 echoes per session — a gentle, natural frequency that adds texture without overwhelming. The sparseness is in the surfacing, not the simulation.

---

## 14. Final recommendation

**RECOMMENDED FOR IMPLEMENTATION — READY**

Neighborhood Echoes is the highest-value next development slice because it closes the action→memory→dialogue loop for the simulation's most frequent social events (NPC↔NPC encounters) and several orphaned player-witness tags. It activates the largest dormant memory asset in the codebase (~12 tag variants written every simulation tick, zero dialogue consumers). It uses exclusively proven infrastructure (11 existing echo topics demonstrate the pattern). It costs ~200 LOC of content addition with no schema migration, no simulation changes, and no new infrastructure. And it directly serves the game's core vision: "a neighborhood that remembers."
