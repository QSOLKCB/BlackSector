# BlackSector — development roadmap

**Status:** planning. Versions are proposed release candidates, not published releases. PR labels below indicate intended sequence; GitHub assigns actual numbers.

| Planned PR | Milestone | Target | Deliverable |
| --- | --- | --- | --- |
| 1 | BS-000 — Foundation | documentation | Banner, design contract, donor inventory and missions |
| 2 | BS-001 — First Sector | v0.1.0 | One polished combat room, seeded facility generator, one weapon/enemy and extraction |
| 3 | BS-002 — The Armoury | v0.2.0 | Four native 3D viewmodels, distinct weapon feel, sounds and tuning |
| 4 | BS-003 — Hostile Machines | v0.3.0 | Three distinct enemy roles, encounters, readable damage and supplies |
| 5 | BS-004 — Visual Overdrive | v0.4.0 | Procedural PBR materials, lighting/shadows, effects and quality profiles |
| 6 | BS-005 — Sonic Assault | v0.5.0 | Positional audio, procedural ambience and original industrial soundtrack |
| 7 | BS-006 — Sector Variations | v0.6.0 | More room templates and facility themes, difficulty and pacing |
| 8 | BS-007 — Playability First | v0.9.0 | Balance, device alternatives, offline packaging, native GPU qualification and replay verification |
| 9 | BS-008 — BlackSector | v1.0.0 | Owner-approved, tested standalone game |

## Sequencing

PR 2 starts with a fixed, polished combat-room fixture, then uses the same scene and gameplay path for generated facilities. This is one small vertical slice, not a separate generator-only tech demo. See [BS-001](docs/missions/BS-001.md) and the [generator contract](docs/PROCEDURAL-GENERATION.md).

PR 3 builds on that exact playable baseline. See [BS-002](docs/missions/BS-002.md). Do not import all four weapons before one feels good.

Each subsequent PR must preserve the prior playable loop, pass targeted technical gates and receive explicit owner playability acceptance for the exact current baseline commit and package SHA-256 before the next implementation milestone, and for the exact candidate before release (see docs/PLAYABILITY.md). Fix failures instead of masking them with new features. Later milestones may be reordered or removed by the owner. No automatic tagging.

## Release definition

A player can launch, aim, shoot, reload, fight, collect supplies, extract, lose, and restart without editing data. Generated levels are connected and reasonably paced. Graphics and input meet owner expectations on native hardware; headless evidence is not a substitute. A static package works without external runtime requests.
