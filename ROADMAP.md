# BlackSector — development roadmap

**Status:** planning. Versions are proposed release candidates, not published releases. Merged PRs are recorded for history; later milestones are proposed.

| Milestone | Target | Deliverable |
| --- | --- | --- |
| BS-000 — Foundation | documentation | Banner, design contract, donor inventory and missions (PR #1) |
| BS-001 — First Sector | v0.1.0 | Playable room and seeded facilities (PRs #2–3) |
| BS-002 — The Armoury | v0.2.0 | Four native viewmodels, weapon feel and tuning (PR #4) |
| BS-003 — Hostile Machines | v0.3.0 | Three roles, encounters and supplies (PR #5) |
| BS-004 — Visual Overdrive | v0.4.0 | Procedural PBR, HDR, shadows and profiles (PR #6) |
| BS-005 — The Industrial Complex | v0.5.0 | Distinct floors, ceilings, room architecture, environmental modules and weapon finishes (PR #7) |
| BS-006 — Generation II | v0.6.0 | Larger complete facilities, branching routes, doors, architectural landmarks and automap |
| BS-007 — Sonic Assault | v0.7.0 | Positional audio, footsteps, machinery ambience and original industrial music |
| BS-007A — Asset Foundry | tooling | Local GLB inspection, optimisation, provenance and model preview; no gameplay change |
| BS-008 — The Combat Experience | v0.8.0 | Further weapon detail, enemy destruction, animation and balancing |
| BS-009 — Playability First | v0.9.0 | Performance, controller/touch alternatives, accessibility, offline packaging and native GPU qualification |
| BS-010 — BlackSector | v1.0.0 | Owner-approved standalone procedural FPS |

The owner approved bringing environment design ahead of audio following the BS-004 Ultra-mode playthrough. The former BS-005 Sonic Assault is deferred to BS-007; former Sector Variations expands into BS-006. Earlier merges are not automatically qualified releases. BS-005 builds a visual vocabulary on the existing topology; BS-006 must qualify the 64×64 FPSJS navigation, 256-solid and 16-actor combat constraints or use bounded connected sectors before expanding geometry.

## Deep Shift playtest

The owner requested a longer playable run with more varied levels. [Deep Shift](docs/DEEP-SHIFT.md) is an opt-in experiment using independently compiled decks. The standalone Complex admission gate remains closed. This review neither qualifies a numbered milestone nor changes release sequencing.

## Sequencing

PR 2 starts with a fixed, polished combat-room fixture, then uses the same scene and gameplay path for generated facilities. This is one small vertical slice, not a separate generator-only tech demo. See [BS-001](docs/missions/BS-001.md) and the [generator contract](docs/PROCEDURAL-GENERATION.md).

BS-002 builds on that exact playable baseline. See [BS-002](docs/missions/BS-002.md). Do not import all four weapons before one feels good.

Each subsequent PR must preserve the prior playable loop, pass targeted technical gates and receive explicit owner playability acceptance for the exact current baseline commit and package SHA-256 before the next implementation milestone, and for the exact candidate before release (see docs/PLAYABILITY.md). Fix failures instead of masking them with new features. Later milestones may be reordered or removed by the owner. Owner explicitly requested standalone BS-007A ahead of Sonic Assault; this is a tooling-only candidate and does not enable Generation II, admit new gameplay assets, or satisfy the pending gameplay acceptance gate. No automatic tagging.

## Release definition

A player can launch, aim, shoot, reload, fight, collect supplies, extract, lose, and restart without editing data. Generated levels are connected and reasonably paced. Graphics and input meet owner expectations on native hardware; headless evidence is not a substitute. A static package works without external runtime requests.
