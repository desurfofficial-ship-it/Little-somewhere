---
name: cozy-character-dialogue
description: >-
  Authoring craft guide for LITTLE SOMEWHERE character dialogue, greetings,
  player choices, and memory callbacks so lines sound distinctly lived-in,
  sensory, character-specific, and free of hyphens or dashes.
---

# Cozy Character Dialogue Craft (`LITTLE SOMEWHERE`)

Use this skill before writing, editing, or reviewing any spoken resident dialogue, player choice labels, mood labels, greetings, or narrative reflections in `src/game/dialogue/**`, `src/game/dialogueEngine.ts`, or `src/game/narrative.ts`.

---

## 1. Hard Punctuation & Style Rule: Zero Hyphens or Dashes

Player-facing spoken text (`node.text`, `node.moodLabel`, `choice.label`, greetings, ambient remarks, and wake lines) **must contain zero hyphens (`-`), em-dashes (`—`), or en-dashes (`–`)**.

- Replace mid-sentence dashes with natural spoken punctuation: commas, periods, semicolons, colons, or fresh sentence breaks.
- Replace hyphenated compounds (`chamomile-pear`, `moon-petal`, `work-lanterns`, `double-check`, `golden-hour`) with natural open phrasing or plain verbs (`chamomile pear`, `moon petal`, `work lanterns`, `check twice`, `golden hour`).
- `src/game/dialogueRegistry.test.ts` enforces this automatically across `DIALOGUE_TOPICS`, greetings, wake lines, and `buildResidentDialogue`.

---

## 2. Anti-Generic Writing Rules

Generic cozy-game dialogue sounds interchangeable across speakers ("Nice weather we are having, neighbor! Thanks for stopping by!"). Reject and rewrite any line that fails these four checks:

1. **Swap Test**: Could you swap the speaker name to three other residents and barely notice? If yes, anchor the thought in that character's craft, observation habit, or stance.
2. **Concrete Detail Anchor**: Ground every exchange in at least one tactile, physical detail from Willow Step Lane: a proofing loaf, cedar shavings, wet cobbles, a brass spring, almanac margins, pond reeds, or chalk dust.
3. **Lived Epistemic Honesty**: Residents only know what they witnessed, heard from a named neighbor, or pieced together from rumor (`provenance: 'firsthand' | 'secondhand' | 'rumor'`). Never write omniscient narrator lines where every NPC magically knows off-screen events.
4. **Pillar 6 Gentle Pacing**: Never add deadline anxiety, chore guilt, scorekeeping, or numerical relationship hints into dialogue.

---

## 3. Character Voice Fingerprints

| Resident | Cadence & Stance | Signature Anchors | Never Sounds Like |
|---|---|---|---|
| **Clara** | Warm, brisk, lightly guarded around old hurts | Sourdough crust crackle, rosemary, proofing warmth, bakery hearth | Helpless or overly sweet |
| **Arthur** | Measured, deliberate, understated affection | Brass gears, escapement springs, lamp oil, alloy resonance | Chatty or impulsive |
| **Mina** | Patient, attentive, hopeful without rushing | Terracotta mist, seedlings, petal color, soil dampness | Cluelessly bubbly |
| **Jun** | Quick step, earnest, flustered by mistakes | Canvas satchel, route loop, lighthouse stamps, ledger drops | Cynical or detached |
| **Barnaby** | Blunt, practical, secretly proud of neat craft | Cedar grain, mortise joinery, ladders, brass wrenches | Flowery or verbose |
| **Sora** | Unhurried, musical, sensitive to evening hush | Violin pegs, arpeggios, chamomile pear tea, lantern shadows | Hustle focused |
| **Toby** | Quiet, observant, spares words for small beauty | Charcoal smudges, oak roots, dragonfly wings, pond ripples | Loud or gossipy |
| **Nora** | Wry, calm chronicler, observant diplomat | Pressed leaves, almanac spines, silk marigold ribbon | Preachy or stiff |
| **Pip** | Quick curiosity, concrete kid logic, playful stakes | Flagstone chalk stars, skipping stones, cinnamon buns | Miniature adult |
| **Rowan** | Grounded, generous, tracks seasons through harvest | Crabapple blossoms, orchard skep hum, honey jars | Rushed or anxious |

---

## 4. Choice Architecture (Player Voice)

- Give the player meaningful, distinct ways to respond (`warm`, `curious`, `gentle`, `practical`, and occasional honest `blunt` pushback).
- Never write three paraphrased "Yes, happy to help!" options.
- Blunt options should express understandable impatience or skepticism rather than cartoonish meanness, and guarded responses should leave room for quiet amends later.

---

## 5. Pre-Commit Dialogue Checklist

- [ ] Zero `-`, `—`, or `–` in `text`, `choice.label`, `moodLabel`, or interpolated `favoriteThing` / item labels.
- [ ] Line passes the Swap Test with resident-specific craft or habit details.
- [ ] Provenance (`firsthand` / `secondhand` / `rumor`) matches what the resident actually witnessed or heard.
- [ ] `npm test` (including `src/game/dialogueRegistry.test.ts`) passes with zero golden drift violations.
