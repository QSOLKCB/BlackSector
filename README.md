![BLACKSECTOR — Procedural first-person combat](docs/images/blacksector-banner.svg)

### Procedural First-Person Combat

Deep within abandoned industrial facilities, autonomous machines have turned against their creators. Enter procedurally generated hostile sectors, eliminate enemy forces, recover supplies and fight your way to extraction.

BlackSector combines classic FPS simplicity with modern 3D rendering, detailed procedural weapon models, atmospheric lighting, immersive audio and responsive combat.

Built upon the combined technologies of Seclusion, VANILLAJS, FPSJS and Three.js, BlackSector prioritises visual fidelity, performance, replayability and, above all, enjoyable gameplay.

No sprawling open worlds. No complicated economies. No unnecessary distractions.

Just you, your weapons, and the darkness.

## Development status

**Pre-alpha — BS-006 Generation II candidate (unqualified).** Twelve-room facilities, branching routes, physical equipment, security gates and automap build on the Industrial Complex. See [Generation II status](docs/BS-006-STATUS.md). Native browser and exact-package owner qualification remain outstanding.

- Seeded, compact industrial facilities with connected rooms, combat encounters and extraction.
- Four distinctive fictional weapon designs adapted from Seclusion as true 3D viewmodels.
- Three.js rendering with procedural PBR materials, lighting, shadows and effects.
- Responsive first-person controls, original procedural audio and short replayable sessions.
- Static, offline-capable browser distribution without a build server or CDN.

## Run the candidate locally

```sh
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m http.server --bind 127.0.0.1 8000
```

Open http://127.0.0.1:8000/ in a WebGL2 browser. Choose Legacy (6 rooms, default) or Training room, then Resume to capture the mouse. The 12-room Complex candidate is deferred until the exact BS-005 owner acceptance is recorded; see [qualification instructions](docs/BS-006-STATUS.md). Security gates open on approach and remain open. Press M while captured to toggle the automap. WASD, mouse, LMB fire, RMB ADS, 1–4 / mouse wheel select, R reload, E extract, Escape pause. Clear the hostiles before extracting. Exposure, headlight and bloom sliders are presentation-only. Enable Frame statistics to inspect frame intervals and draw counts. Compare Classic against High or Ultra; HDR availability is hardware-dependent. Weapon tuning is validated and applied only to a newly started session; export the recipe from the menu. Select quality before starting a new session.

Run `bun test ./tests` with a locally authorised Bun version and record `bun --version`. This candidate is not yet a qualified release.

## Asset Foundry (standalone tooling)

Open [Asset Foundry](foundry/) after starting the same local HTTP server. Choose a local static GLB or the original fixture, inspect budgets, rotate the model, and export a SHA-256 report. No third-party model is shipped and no gameplay code consumes Foundry output. See [BS-007A](docs/missions/BS-007A.md) for offline Blender optimisation and qualification.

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
| [BS-003: Hostile Machines](docs/missions/BS-003.md) | Enemy models, encounters and supplies |
| [BS-004: Visual Overdrive](docs/missions/BS-004.md) | Material, lighting and quality profiles |
| [BS-005: Industrial Complex](docs/missions/BS-005.md) | Room-specific architecture and materials |
| [BS-006: Generation II](docs/missions/BS-006.md) | Larger facilities, doors, equipment and automap |

## Technology

[Seclusion](https://github.com/QSOLKCB/Seclusion) is an asset and design donor; [FPSJS](https://github.com/QSOLKCB/FPSJS) supplies scene and spatial contracts; [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) supplies selected simulation, input, audio and combat modules; [Three.js](https://github.com/mrdoob/three.js) is the proposed rendering layer.

Native HTML, CSS and JavaScript; Bun for JavaScript tooling; Python standard library and uv for local utilities. The target is pinned, locally served runtime dependencies. Three.js r180 and the FPSJS-pinned VANILLAJS v3.5.0 combat closure are vendored. The Seclusion service carbine recipe is adapted with attribution. Browser/offline readiness remains unverified. See the donor inventory before importing anything.

**Gameplay first. Graphics second. Engineering underneath.**

## Licence

[Apache-2.0](LICENSE). Imported components retain their applicable licences and notices.
