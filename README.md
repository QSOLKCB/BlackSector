![BLACKSECTOR — Procedural first-person combat](docs/images/blacksector-banner.svg)

## Deep Shift · five-deck playtest

Steal a key, restart the coolant pumps, defend a live uplink, hunt three guardians and overload the Black Core. Once the Warden falls and both relays are down, you have **90 seconds to escape**.

One seed generates **45 rooms and 43 initial machines across five decks**. The menu previews your route through Intake, Cold Storage, Smelter, Relay Vault and Black Core. Each deck has its own layout, lighting, overhead machinery, signs and objective. Stealing the Intake key alerts surviving patrols and can reboot two disabled machines along your route back to the lift. You can still run past them.

## Play locally

```sh
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m http.server --bind 127.0.0.1 8000
```

Open [localhost](http://127.0.0.1:8000/) in a desktop WebGL2 browser. Choose **Begin Deep Shift** and **Enter Intake**. Try seed 2096 on High or Ultra. Follow the gold line, tap **E** at a projection and take the lift when the route turns mint. **Retry deck** keeps your progress through earlier decks until the page closes or reloads. Stop the server with Ctrl+C.

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Left / right click | Fire / aim |
| 1–4 or wheel / R | Switch / reload |
| E / M / Esc | Interact or extract / toggle map / pause |

**Single sector** retains the six-room elimination game. **Training room** provides a one-machine warm-up. Settings include sound level, exposure, bloom, sensitivity, inversion and frame statistics. Each firing sound has three original stereo variations synthesised locally. Weapon tuning applies to new runs.

**Revenant** is an optional local enemy appearance. Open **Revenant · local model → Choose GLB**, select `revenant-candidate.pending.glb` and start **Training room** for a quick preview. The fitted suit also appears on reactivated machines in Intake and on the Warden. Model by [UXC SANI via Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/). The model stays in your tab. See [the exact candidate and usage notes](docs/DEEP-SHIFT.md#revenant).

[Player guide and technical checks](docs/DEEP-SHIFT.md) · [FOUNDRY projector audit](docs/DEEP-SHIFT-PROJECTORS.md)

**Pre-alpha playtest.** Owner acceptance and native GPU measurements are pending. The separately gated [12-room Generation II candidate](docs/BS-006-STATUS.md) remains disabled.

## Asset Foundry (standalone tooling)

Open [Asset Foundry](foundry/) after starting the same local HTTP server. Choose a local static GLB or the original fixture, inspect budgets, rotate the model, and export a SHA-256 report. No third-party model is shipped. The game’s optional local preview accepts only the exact reduced Revenant candidate. See [BS-007A](docs/missions/BS-007A.md) for offline Blender optimisation and qualification.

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

[Seclusion](https://github.com/QSOLKCB/Seclusion) is an asset and design donor; [FPSJS](https://github.com/QSOLKCB/FPSJS) supplies scene and spatial contracts; [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) supplies selected simulation, input, navigation and combat modules; [Three.js](https://github.com/mrdoob/three.js) is the rendering layer.

Native HTML, CSS and JavaScript; Bun for JavaScript tooling; Python standard library and uv for local utilities. The target is pinned, locally served runtime dependencies. Three.js r180 and the FPSJS-pinned VANILLAJS v3.5.0 combat closure are vendored. The Seclusion service carbine recipe is adapted with attribution. See the donor inventory before importing anything.

**Gameplay first. Graphics second. Engineering underneath.**

## Licence

[Apache-2.0](LICENSE). Imported components retain their applicable licences and notices.
