# BlackSector v1.0.0 · Deep Shift

Start with seed **2096** on High. The campaign selector switches between Expanded and Standard. The five floor plans update with your choice and seed. Choose **Begin Deep Shift**, then **Enter Intake** to capture the mouse. **Play with controller** starts without mouse capture when a standard gamepad is connected. For the [offline edition](../README.md#offline-edition), extract the ZIP and open `BlackSector.html`.

| Deck | Expanded rooms / machines | Standard rooms / machines | Mission |
| --- | ---: | ---: | --- |
| 01 · Intake | 12 / 9 | 7 / 5 | Take the key and escape the returning patrol. |
| 02 · Cold Storage | 13 / 10 | 8 / 7 | Restart both pumps in either order. The noise draws nearby machines. |
| 03 · Smelter | 14 / 11 | 9 / 9 | Start the uplink and spend eight seconds in the three-metre ring. Stepping out pauses progress. |
| 04 · Relay Vault | 15 / 13 | 10 / 10 | Disable three guardians marked with gold chevrons. They start in separate rooms and can move. |
| 05 · Black Core | 16 / 15 | 11 / 12 | Overload both relays and defeat the double-chevron Warden in any order. You then have 90 seconds to get out. |
| **Total** | **70 / 58** | **45 / 43** | Up to two additional eliminations after the Intake alarm. |

Expanded adds at least three independent loops per deck. If a patrol blocks a junction, try another corridor. The protected entry and the final guarded lift have a single approach. The map line suggests a route, so you can leave it to look for either of the two health and two ammunition cases on each expanded deck.

## Controls

**WASD** moves. Use the mouse to look, left click to fire, right click to aim, **R** to reload and **1–4** or the wheel to switch. **M** toggles the map. **Esc** pauses. The capture click never fires. Walk over drops or cases to recover health or ammunition for the selected weapon.

**Standard gamepad** users can press a button to connect. Use the D-pad to navigate, left/right to adjust values, A to confirm and B to go back. In play, the left stick moves, the right stick looks, RT fires, LT aims, X reloads, LB/RB cycle weapons and A interacts. View toggles the map. Menu pauses and resumes. Release held buttons and centre both sticks when resuming. Disconnecting the active controller pauses play. If the browser blocks sound, click **Play with controller** from the pause screen.

Follow the map line to a nearby task, or pick another route. Gold diamonds mark projectors, red diamonds mark required machines, a plus marks health and a hollow diamond marks the lift. Approach within 1.5 metres of a gold projection and tap **E**. When the lift opens, follow the mint line and use **E** within 1.1 metres of the pad. Leave unmarked machines behind or clear them for supplies. The map shows a shortest cardinal route to a task using static geometry. Live machines can still get in the way.

Taking the key sounds an alarm once. Up to two disabled machines return out of sight behind solid walls, at least 10 m from you. They wait at least a second before firing and cannot drop supplies twice. Surviving machines investigate the noise. The lift opens immediately. Slip through or fight back. Expanded allows up to 60 eliminations and Standard up to 45.

Each lift gives you a new loadout with full health and supplies. **Retry deck** restores the start of this deck with the same seed and tuning. Completed decks stay credited in the current tab. The recap counts kills and simulation time for completed decks and the current attempt. Closing or refreshing the page ends the run. Each deck has a ten-minute limit with a final-minute warning. The final evacuation replaces that limit with a fresh 90 seconds.

**Single sector** keeps the six-room elimination game. **Training room** provides a one-machine warm-up. Settings include mouse sensitivity, inversion, headlight, exposure, bloom and performance statistics. Select quality before starting. Classic keeps the older room presentation with objective projectors and marked targets. Tuning applies to the next new run.

## Sound and effects

Use **Settings → Sound level** for the full mix and **Ambience** for the machinery and vents. Turn your view to locate nearby machines by their footsteps and shots. Your own steps follow distance travelled. Intake fans give way to coolant pumps, Smelter presses, Relay Vault contactors and the pulse of Black Core.

Web Audio synthesises all sounds locally. Five-second machinery and seven-second ventilation loops drift against each other. The mixer limits simultaneous playback to twelve firing sounds (six enemy), sixteen short effects and two ambience loops. Pausing stops active sounds.

On Low through Ultra, disabled machines shed bouncing metal, sparks and smoke. Scorch marks fade. Coolant mist falls from ceiling vents and electrical bursts accelerate during the final evacuation. Debris and surface marks are cosmetic. Cover, doors and collision geometry stay intact.

## Revenant

Open **Training room** for an immediate encounter with the animated Revenant. On Intake, up to two machines return in these suits after you take the key. On Black Core, look for the Warden wearing one beneath the double gold chevron. The suit changes the appearance only. Damage, collisions, objectives and replays still use the same simulation.

The game loads the fitted suit automatically from the game folder. **Settings** shows its status. If the file is missing, damaged or unavailable after eight seconds, the standard machines take its place. You can start Deep Shift while the asset loads. See [Revenant credits, terms and build details](REVENANT.md).

## Technical scope

Each campaign uses five authored outlines. A seed varies the orientation, extra connections, room sizes, cover and encounters. Standard keeps the original generator. Expanded checks that removing any interior junction still leaves the other interior rooms connected. Every floor stays within the 64 × 64 grid, 256-solid and 16-actor limits. The independent Generation II Complex remains disabled.

The simulation owns the 60 Hz mission state. Both input methods feed the same commands. Expanded uses `blacksector.commands.v7`. Standard uses v6 on Intake and v5 elsewhere. Older v5 Intake recordings retain the pre-alarm behaviour. Earlier v3 and v4 recordings retain their original formats. Presentation and sound cannot award damage or advance objectives.

### Verification

Use Bun 1.3.5 and Python with Playwright 1.62.0. The optional Chromium path selects an existing executable. Without that flag, install the matching Playwright browser first. Run from the repository root.

```sh
uv run --no-project python scripts/verify_vendor.py
bun test --timeout 60000 ./tests
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
work=$(mktemp -d)
uv run --no-project --with playwright==1.62.0 python scripts/smoke_shift.py --evidence "$work"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_audio.py --evidence "$work"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_gamepad.py --evidence "$work"
uv run --no-project --with playwright==1.62.0 python scripts/compare_shift_frames.py
uv run --no-project python scripts/package_offline.py --output "$work"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_offline.py "$work/BlackSector-v1.0.0-Offline.zip" --evidence "$work"
```

The campaign smoke uses trusted browser input and a controlled clock on Low with seed 2096. It reads actual state to steer and checks movement, firing, interactions, map toggles, pixel readback, offline requests and exact per-deck replay. Its driver knows machine locations. On slow software renderers, `--render-every 40` samples WebGL draws while preserving the HUD, inputs and simulation. The receipt reports the requested and rendered frame counts. The separate High comparison renders two fixed camera probes per deck with and without whole-rig occlusion and compares every RGBA byte.

The shift smoke checks automatic loading before any input, samples 34 animated poses against the existing upright regions, verifies stride motion and checks the returning patrol and Warden appearances. The samples do not establish complete visual or collision equivalence. The audio smoke uses Chromium’s offline stereo renderer plus a real capture, quick click and mute check.

The campaign smoke and frame comparison default to Expanded. Pass `--route-size standard` to exercise the original layout. The controller smoke injects a simulated standard gamepad and accepts `--html /path/to/BlackSector.html` for the unpacked edition. It cannot verify physical devices. The offline smoke checks the archive and opens the isolated HTML over `file://` with network access blocked.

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

Play at http://127.0.0.1:8000/. Record the exact commit and archive hash, campaign size, hardware, resolution, quality, seed, duration, frame statistics, aim and movement feel, navigation, readability, challenge and pacing. Was the return to the lift interesting? Did the Smelter give enough warning? See [playability acceptance](PLAYABILITY.md). Native GPU timing and owner disposition remain pending.
