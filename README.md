![BLACKSECTOR — Procedural first-person combat](docs/images/blacksector-banner.svg)

### Procedural First-Person Combat

Deep within abandoned industrial facilities, autonomous machines have turned against their creators. Enter procedurally generated hostile sectors, eliminate enemy forces, recover supplies and fight your way to extraction.

BlackSector combines classic FPS simplicity with modern 3D rendering, detailed procedural weapon models, atmospheric lighting, immersive audio and responsive combat.

Built upon the combined technologies of Seclusion, VANILLAJS, FPSJS and Three.js, BlackSector prioritises visual fidelity, performance, replayability and, above all, enjoyable gameplay.

No sprawling open worlds. No complicated economies. No unnecessary distractions.

Just you, your weapons, and the darkness.

## Development status

**Pre-alpha — BS-001 draft.** A donor-independent procedural generator and fixed-room scene projection are under development; the FPSJS scene/collision closure is vendored and source-qualified, but no playable build exists yet. See [implementation status](docs/BS-001-STATUS.md). The following are planned gameplay features, not existing capabilities.

- Seeded, compact industrial facilities with connected rooms, combat encounters and extraction.
- Four distinctive fictional weapon designs adapted from Seclusion as true 3D viewmodels.
- Three.js rendering with procedural PBR materials, lighting, shadows and effects.
- Responsive first-person controls, original procedural audio and short replayable sessions.
- Static, offline-capable browser distribution without a build server or CDN.

## Development documents

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Binding development and acceptance rules |
| [ROADMAP.md](ROADMAP.md) | Sequential implementation milestones |
| [Architecture](docs/ARCHITECTURE.md) | Engine boundaries and runtime ownership |
| [Procedural generation](docs/PROCEDURAL-GENERATION.md) | Level generation and validation contract |
| [Donor inventory](docs/DONORS.md) | Pinned references, asset extraction and licences |
| [Gameplay acceptance](docs/PLAYABILITY.md) | Controls, graphics, playtesting and evidence |
| [BS-001: First sector](docs/missions/BS-001.md) | First implementation PR specification |
| [BS-002: Armoury](docs/missions/BS-002.md) | Second implementation PR specification |

## Technology

[Seclusion](https://github.com/QSOLKCB/Seclusion) is an asset and design donor; [FPSJS](https://github.com/QSOLKCB/FPSJS) supplies scene and spatial contracts; [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) supplies selected simulation, input, audio and combat modules; [Three.js](https://github.com/mrdoob/three.js) is the proposed rendering layer.

Native HTML, CSS and JavaScript; Bun for JavaScript tooling; Python standard library and uv for local utilities. The target is pinned, locally served runtime dependencies. The narrow FPSJS scene/collision closure is vendored; the remaining runtime dependencies and offline readiness are unverified. See the donor inventory before importing anything.

**Gameplay first. Graphics second. Engineering underneath.**

## Licence

[Apache-2.0](LICENSE). Imported components retain their applicable licences and notices.
