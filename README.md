![BLACKSECTOR — Procedural first-person combat](docs/images/blacksector-banner.svg)

# BlackSector v1.0.0 — Deep Shift

**[Play BlackSector](https://qsolkcb.github.io/BlackSector/)** · [Player guide](docs/DEEP-SHIFT.md) · [Roadmap](ROADMAP.md)

BlackSector is a first-person shooter for desktop browsers. Take the key, restart the coolant pumps and shut down the Black Core. When the alarm sounds, two machines you disabled can come back online between you and the lift.

**Play offline** by extracting `BlackSector-v1.0.0-Offline.zip` and opening `BlackSector.html` in a desktop WebGL2 browser. The [offline build instructions](#offline-edition) explain how to create the ZIP from source.

## Start a run

Choose a campaign, try seed **2096** on High, then select **Begin Deep Shift**. The menu previews all five decks. Share both the seed and campaign size to replay a facility.

- **Expanded** is the default. Its 70 rooms contain 58 machines, multiple paths around interior junctions and four supply cases per deck.
- **Standard** keeps the original 45 rooms, 43 machines and two supply cases per deck.

| Deck | Expanded rooms | Standard rooms | Objective |
| --- | ---: | ---: | --- |
| 01 · Intake | 12 | 7 | Steal the key and escape the returning patrol. |
| 02 · Cold Storage | 13 | 8 | Restart the coolant pumps in either order. |
| 03 · Smelter | 14 | 9 | Hold the uplink for eight seconds. Leaving the ring pauses progress. |
| 04 · Relay Vault | 15 | 10 | Hunt three guardians marked with gold chevrons. |
| 05 · Black Core | 16 | 11 | Overload both relays and defeat the Warden. You have **90 seconds to escape** once both objectives are complete. |

Follow the gold line to an objective and press **E** or controller **A** at the projection. When the route turns mint, follow it back to the lift. **Retry deck** preserves completed decks. Refreshing or closing the tab ends the run.

For a shorter game, choose **Single sector** for the original six-room challenge or **Training room** to face the animated Revenant immediately.

## Controls

| Action | Keyboard and mouse | Standard controller |
| --- | --- | --- |
| Move / look | WASD / mouse | Left / right stick |
| Fire / aim | Left / right click | RT / LT |
| Switch / reload | 1–4 or wheel / R | LB or RB / X |
| Interact or extract | E | A |
| Map / pause | M / Esc | View / Menu |

Press a button to connect. Navigate with the D-pad, adjust values with left/right and use A to select. Controller play works without mouse capture. If audio is blocked, click **Play with controller** on the briefing screen. Disconnecting the active controller pauses the game.

## Sound and destruction

Listen for footsteps, machinery and enemy fire as you turn. Each deck has its own mix of motors and ventilation. **Settings → Ambience** adjusts those loops independently. **Sound level** controls the full mix. All sounds are generated locally.

Disabled machines scatter metal fragments, sparks and smoke. Impacts leave temporary marks on walls and cover. Cold Storage vents coolant and the damaged core throws sparks. These effects leave routes and cover intact. Choose Classic for the simpler presentation.

**Revenant** loads automatically in Training, on the returning Intake patrol and on the Black Core Warden. The game uses standard machines if the suit is unavailable. Model adapted from [UXC SANI via Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/). See [asset credits and terms](docs/REVENANT.md).

## Offline edition

To build the offline ZIP, install Bun 1.3.5 and uv, then run from the repository root.

```sh
out=$(mktemp -d)
uv run --no-project python scripts/package_offline.py --output "$out"
(cd "$out" && sha256sum -c BlackSector-v1.0.0-Offline.zip.sha256)
echo "$out"
```

The ZIP includes the game, instructions, notices and a checksum manifest. All gameplay code, styles, audio synthesis and the Revenant suit are built into the HTML. No build tools, local server or internet connection are needed to play the extracted edition. Keep the notices with your copy.

## Play from source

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
