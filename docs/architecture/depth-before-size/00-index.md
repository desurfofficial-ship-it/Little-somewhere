# Depth Before Size — Proposal Index

> **STATUS: PROPOSED — awaiting owner approval. Nothing in this directory authorizes implementation.**
> No gameplay or runtime code has been changed by this investigation. This is a research, audit, architecture, design and proposal deliverable only.

| Field | Value |
| :--- | :--- |
| Milestone | **STEP 3 — Depth Before Size** (P1/P2), per `docs/MASTER-ROADMAP.md` §8 |
| Status | PROPOSED (not started; no implementation) |
| Audit date | 2026-11-30 |
| Audited commit | `main` @ `d2a33a7` (PR #58 strategic-audit integration **verified merged** via `6937a12`; PR #59 camera polish also merged) |
| Baseline at audit | `npm test` **1139/1139 pass**, `tsc --noEmit` **0 errors**, production build **green** — all executed live on the audited commit by the lead agent |
| Authorship | Lead investigation agent (Depth Before Size strategic investigation, 2026-11-30), with six bounded read-only workstreams (A–F); subagents did not modify the repository |
| Authority | SUPPORTING — feature-scoped (per `docs/MASTER-ROADMAP.md` §10). The Master Roadmap remains authoritative; where this proposal and the roadmap disagree, the roadmap wins until the owner approves a scope refinement |

## Files

| File | Contents |
| :--- | :--- |
| `00-index.md` | This index — status, provenance, discovery |
| `01-depth-before-size-proposal.md` | The complete implementation proposal (mission sections A–V): baseline, architecture, experience design, integration proposals, testing strategy, risks, alternatives, dependency graph, implementation slices, completion criteria, deferred work, final recommendation |
| `02-adversarial-review.md` | The independent adversarial critique (Workstream F, second gate) and the lead agent's point-by-point response, including resolved and unresolved disagreements |

## Relationship to other documents

- **Roadmap position:** `docs/MASTER-ROADMAP.md` §5 (STEP 3 — "NEXT (PROPOSED, not started)") and §8 (STEP 3 row). A minimal pointer to this proposal has been added to the §8 STEP 3 row; the roadmap text itself is otherwise unchanged.
- **Strategic audit source:** `docs/audits/2026-11-30-lifetime-game-strategic-audit.md` — items C-01, C-02, C-03, C-04, D-02 and the rejection register frame this milestone. This proposal verifies each item against the live repository and proposes scope refinements where evidence demands.
- **Prior audits consumed:** `docs/architecture/social-foundation-audit/05-emergent-stories-audit.md`, `06-dialogue-context-audit.md`, `07-journal-and-ui-audit.md`, `08-persistence-determinism-and-performance.md` (historical claims re-verified against source before use).
- **Next milestone boundary:** STEP 4 "Memory That Lasts" (schema v14) is explicitly out of scope here; this proposal defers C-03 into it with a written input contract.
