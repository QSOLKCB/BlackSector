# Deep Shift · playtest

Select **Begin Deep Shift** and then **Enter Intake** to capture the mouse. The five floor plans beside the menu show the selected seed. Shuffle to change the layout, or type the same unsigned 32-bit seed to repeat a run. Start with 2096 on High. Try Low if your browser struggles.

| Deck | Rooms | Machines | Mission |
| --- | ---: | ---: | --- |
| 01 · Intake | 7 | 5 | Take the key and escape the returning patrol. |
| 02 · Cold Storage | 8 | 7 | Restart both coolant pumps in either order. The noise draws nearby machines. |
| 03 · Smelter | 9 | 9 | Start the uplink. Spend eight seconds in the three-metre ring while two transmissions alert the deck. Stepping out pauses progress. |
| 04 · Relay Vault | 10 | 10 | Disable three guardians marked with gold chevrons. They start in separate rooms and can move. |
| 05 · Black Core | 11 | 12 | Overload both relays and defeat the double-chevron Warden in any order. You then have 90 seconds to get out. |

**WASD** moves. Use the mouse to look, left click to fire, right click to aim, **R** to reload and **1–4** or the wheel to switch. **M** toggles the map. **Esc** pauses. The capture click never fires. Walk over drops or cases to recover health or ammunition for the selected weapon.

Follow the map line to a nearby task, or pick another route. Gold diamonds mark projectors, red diamonds mark required machines, a plus marks health and a hollow diamond marks the lift. Approach within 1.5 metres of a gold projection and tap **E**. When the lift opens, follow the mint line and use **E** within 1.1 metres of the pad. Leave unmarked machines behind or clear them for supplies. The map shows a shortest cardinal route to a task using static geometry. Live machines can still get in the way.

Taking the key sounds an alarm once. Up to two disabled machines return out of sight behind solid walls, at least 10 m from you. They wait at least a second before firing and cannot drop supplies twice. Surviving machines investigate the noise. The lift opens immediately. Slip through or fight back. The facility has 43 initial machines and up to 45 eliminations.

Each lift gives you a new loadout with full health and supplies. **Retry deck** restores the start of this deck with the same seed and tuning. Completed decks stay credited in the current tab. The recap counts kills and simulation time for completed decks and the current attempt. Closing or refreshing the page ends the run. Each deck has a ten-minute limit with a final-minute warning. The final evacuation replaces that limit with a fresh 90 seconds.

**Single sector** keeps the six-room elimination game. **Training room** provides a one-machine warm-up. Settings include mouse sensitivity, inversion, headlight, exposure, bloom and performance statistics. Select quality before starting. Classic keeps the older room presentation with objective projectors and marked targets. Tuning applies to the next new run.

## Sound

Choose **Settings → Sound level** for the effects volume, including interface cues. Zero mutes the mix. On mouse capture, Web Audio prepares three stereo variations for each of the four player profiles and one enemy profile. Only confirmed shots trigger them. A short noise burst, low-frequency attack, mechanical return and stereo reflections replace the former tones. No samples are downloaded. At most twelve firing sounds overlap, with up to six for enemies. Pausing stops active shots.

## Revenant

Select **Revenant · local model → Choose GLB** on the menu, then choose `revenant-candidate.pending.glb`. The training room is the quickest way to see the result. In Deep Shift, only the two possible return slots and the Black Core Warden wear the suit. Select **Remove** to restore the standard rigs. A page reload clears the selection. No file is uploaded or stored by the app.

- Model by [UXC SANI (uxsani) via Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/), published 13 October 2025 under the [Pixabay Content License](https://pixabay.com/service/terms/). The game’s Apache-2.0 licence covers its original code. The separate model retains its own terms. This repository distributes neither GLB.
- The [FOUNDRY REVENANT benchmark](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/BENCHMARKS.md) identifies the exact reduced candidate. SHA-256 `cdb2310ab900c395093390e48da2b8a22f63b71364541a2c52edcf24ea9274a6`. 3,993,072 bytes, 28,199 triangles, 84,563 vertices and one 2048² texture. The 516,184-triangle source exceeds the elite budget. Renaming a different export will not make it match.
- Use localhost for Web Crypto. The loader verifies file length and hash before parsing, enforces the elite budget, rejects external assets and checks the fitted bounds. A failed replacement leaves the last valid choice active. The static suit receives a nine-bone walking rig and a shoulder fit in memory. Positions, hit regions, health, markers, objectives and replays remain under the existing game rules. This is a local appearance preview, with visual acceptance pending.

## Technical scope

This is an opt-in, owner-requested experiment against clean main `e7cbe95f30edcfaf5371fddd782eb003487b1575`, tree `7285373ad7152d0d369239eb24ac0096f970c9dc`. The original 86 Bun tests and vendor check passed before changes. The independent 12-room Complex stays disabled. No earlier acceptance is assumed. No milestone advancement, release or deployment is implied.

Five authored outlines constrain the seeded generator. Reflections, axis swaps, shortcuts, dimensions, cover and encounters vary. Each deck has a sight-blocking entry gallery, at least one loop and two supply cases. Each loads a single planar FPSJS floor. The generator checks occupancy, connectivity and budgets, then re-derives the complete descriptor at scene admission. Combat uses the same boxes. The five floors never need to share one actor or navigation budget.

Session owns the 60 Hz mission state and emits activation, guardian and lift events. Only marked machines gate progress. New Intake runs use `blacksector.commands.v6` for the alarm. Other decks keep v5. Previous v5 Intake recordings replay without the alarm. Earlier v3 and v4 recordings retain their original formats. The map, lighting, menu cutaway, projection rings and visibility checks have no authority over the simulation.

### Verification

Use Bun 1.3.5 and Python with Playwright 1.62.0. The optional Chromium path selects an existing executable. Without that flag, install the matching Playwright browser first. Run from the repository root.

```sh
uv run --no-project python scripts/verify_vendor.py
bun test ./tests
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
work=$(mktemp -d)
uv run --no-project --with playwright==1.62.0 python scripts/smoke_shift.py --evidence "$work"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_audio.py --evidence "$work"
uv run --no-project --with playwright==1.62.0 python scripts/compare_shift_frames.py
```

The smoke uses trusted browser input and a controlled clock on Low with seed 2096. It reads actual state to steer and checks movement, firing, interactions, map toggles, pixel readback, offline requests and exact per-deck replay. Its driver knows machine locations. On slow software renderers, `--render-every 40` samples WebGL draws while preserving the HUD, inputs and simulation. The receipt reports the requested and rendered frame counts. The separate High comparison renders two fixed camera probes per deck with and without whole-rig occlusion and compares every RGBA byte.

Optionally add `--revenant /path/to/revenant-candidate.pending.glb` to the shift smoke. Keep the screenshots in a private evidence directory. The test checks file rejection and removal, samples 34 animated poses against the existing upright regions, and verifies the returning patrol and Warden appearances. These samples cannot prove complete visual or collision equivalence. The audio smoke uses Chromium’s offline stereo renderer plus a real capture, quick click and mute check.

The [projector audit](DEEP-SHIFT-PROJECTORS.md) records the offline FOUNDRY command and geometry identities. See the [donor inventory](DONORS.md) for all runtime pins.

### Owner playtest

Use an exact checkout of the review commit and record the package hash. Stop the loopback server with Ctrl+C.

```sh
git rev-parse HEAD HEAD^{tree}
work=$(mktemp -d)
git archive --format=tar HEAD > "$work/deep-shift.tar"
sha256sum "$work/deep-shift.tar"
mkdir "$work/game"
tar -xf "$work/deep-shift.tar" -C "$work/game"
uv run --no-project python -m http.server --bind 127.0.0.1 --directory "$work/game" 8000
```

Play at http://127.0.0.1:8000/. Record the exact commit and archive hash, hardware, resolution, quality, seed, duration, frame statistics, aim and movement feel, navigation, readability, challenge and pacing. Was the return to the lift interesting? Did the Smelter give enough warning? See [playability acceptance](PLAYABILITY.md). Native GPU timing and owner disposition remain pending.
