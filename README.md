![BLACKSECTOR — Procedural first-person combat](docs/images/blacksector-banner.svg)

# BlackSector v1.0.0 — Deep Shift

**[Play BlackSector](https://qsolkcb.github.io/BlackSector/)** · [Player guide](docs/DEEP-SHIFT.md) · [Roadmap](ROADMAP.md)

BlackSector is a first-person shooter for desktop browsers. Fight your way through **five decks and 45 rooms** to shut down the Black Core. The facility starts with 43 hostile machines. Stealing the key on the first deck can bring two of them back online between you and the lift.

## Start a run

Open the game in a WebGL2 browser. Try seed **2096** on High, choose **Begin Deep Shift**, then **Enter Intake**. The menu previews all five floor plans. Shuffle the seed for a different layout or share it to play the same facility.

| Deck | Rooms | Objective |
| --- | ---: | --- |
| 01 · Intake | 7 | Steal the access key and get past the returning patrol. |
| 02 · Cold Storage | 8 | Restart both coolant pumps in either order. |
| 03 · Smelter | 9 | Hold the uplink for eight seconds. Leaving the ring pauses progress. |
| 04 · Relay Vault | 10 | Hunt the three guardians marked with gold chevrons. |
| 05 · Black Core | 11 | Overload both relays and defeat the Warden. You have **90 seconds to escape** once both objectives are complete. |

Follow the gold line to an objective and press **E** at the projection. When the route turns mint, follow it back to the lift. **Retry deck** preserves completed decks. Refreshing or closing the tab ends the run.

For a shorter game, choose **Single sector** for the original six-room challenge or **Training room** to face the animated Revenant immediately.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Left / right click | Fire / aim |
| 1–4 or wheel / R | Switch / reload |
| E / M / Esc | Interact or extract / toggle map / pause |

Each of the four weapons has three locally synthesised stereo firing sounds. Settings include sound level, exposure, bloom, sensitivity, inversion and frame statistics. Weapon tuning applies to new runs.

**Revenant** loads automatically in Training, on the returning Intake patrol and on the Black Core Warden. The game uses standard machines if the suit is unavailable. Model adapted from [UXC SANI via Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/). See [asset credits and terms](docs/REVENANT.md).

## Play locally

From the repository root, verify the bundled dependencies and serve the game over localhost. No build step is required.

```sh
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m http.server --bind 127.0.0.1 8000
```

Open [localhost](http://127.0.0.1:8000/). Stop the server with Ctrl+C. The [verification instructions](docs/DEEP-SHIFT.md#verification) cover Bun tests, Python checks and Chromium playthroughs.

## Asset Foundry (standalone tooling)

Open [Asset Foundry](foundry/) after starting the same local HTTP server. Choose a local static GLB or the original fixture, inspect budgets, rotate the model, and export a SHA-256 report. This tool is independent of the game's built-in Revenant. See [BS-007A](docs/missions/BS-007A.md) for offline Blender optimisation and qualification.

## Development documents

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Binding development and acceptance rules |
| [Roadmap](ROADMAP.md) | v1.0.0 scope, release checks and future work |
| [Architecture](docs/ARCHITECTURE.md) | Engine boundaries and runtime ownership |
| [Procedural generation](docs/PROCEDURAL-GENERATION.md) | Level generation and validation contract |
| [Donor inventory](docs/DONORS.md) | Pinned references, asset extraction and licences |
| [Gameplay acceptance](docs/PLAYABILITY.md) | Controls, graphics, playtesting and evidence |
| [BS-001: First sector](docs/missions/BS-001.md) | First implementation PR specification |
| [BS-002: Armoury](docs/missions/BS-002.md) | Second implementation PR specification |
| [BS-003: Hostile Machines](docs/missions/BS-003.md) | Enemy models, encounters and supplies |
| [BS-004: Visual Overdrive](docs/missions/BS-004.md) | Material, lighting and quality profiles |
| [BS-005: Industrial Complex](docs/missions/BS-005.md) | Room-specific architecture and materials |
| [BS-006: Generation II](docs/missions/BS-006.md) | Separate 12-room Complex mode, disabled in v1.0.0 |
| [FOUNDRY projector audit](docs/DEEP-SHIFT-PROJECTORS.md) | Objective geometry and verification |

## Technology

BlackSector runs on native HTML, CSS and JavaScript. [Three.js](https://github.com/mrdoob/three.js) r180 renders the game. [FPSJS](https://github.com/QSOLKCB/FPSJS) supplies scene and collision checks. The game uses selected [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) v3.5.0 modules and local combat adaptations. Runtime dependencies ship with the game.

The service carbine design comes from [Seclusion](https://github.com/QSOLKCB/Seclusion). [FOUNDRY](https://github.com/QSOLKCB/FOUNDRY) supports offline asset inspection and optimisation. See the [donor inventory](docs/DONORS.md) for source versions and attribution.

**Gameplay first. Graphics second. Engineering underneath.**

## Licence

[Apache-2.0](LICENSE). Imported components retain their applicable licences and notices.
