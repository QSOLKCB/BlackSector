# Donor inventory and provenance

Initial candidate references inspected on 2026-12-06. These are not imported dependencies or qualification results. Donor branches remain read-only. Resolve tags to commits and verify trees locally before extraction; record any mismatch rather than silently changing pins. An unresolved candidate is a blocking qualification item, not an approved pin.

| Donor | Release | Observed commit | Observed tree |
| --- | --- | --- | --- |
| QSOLKCB/Seclusion | v1.9.0 | `9269266c8a1d45c4721149e38a99d54e2ad42b8f` | `e373aea790dede94e86882c6ef77b9d9e26707f6` |
| QSOLKCB/FPSJS | v1.0.0 | `f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7` | `7c4f84b6f368af0b7de52ef162b44dcf80e48c688f9b94c069898da8277bea00` |
| QSOLKCB/VANILLAJS | v3.6.0 | `a44fba969df9af058d778e92fea87824ffb574f8` | `832c24c605705f5c3f74cf8f305e2e9ef2431f6a` |
| mrdoob/three.js | r180 | `0af9729d0c143a86a1d725d6e2c3ad83301f3f34` | `3142d44c747f730863ebb156255a423e95b44c35` |

### FPSJS identity qualification — resolved

Owner-supplied terminal evidence confirms origin `https://github.com/QSOLKCB/FPSJS`, object format `sha256`, clean status output, and the exact commit/tree above from the typed local tag expressions. Remote `git ls-remote origin refs/tags/v1.0.0` returned the identical commit. A 64-hex identifier is expected for this repository; no truncation or substitution is needed. The typed commit/tree expressions establish object types. The six selected source files and four licence/notice files were independently matched against exact Git SHA-256 blob IDs from the release tree and recorded in `vendor/lock.json`.

Only the unmodified scene/collision dependency closure is admitted, not the FPSJS renderer. The nested VANILLAJS v3.5.0 math/collision modules retain their donor pin until explicit compatibility qualification.

Root licence texts for the three QSOL repositories were observed as Apache-2.0; verify per-file terms, nested vendor licences and notices separately. Three.js is normally MIT; verify the selected distribution and preserve its licence. Do not copy third-party assets without verifying their terms.

## Candidates

| Source | Candidate | Reuse decision |
| --- | --- | --- |
| Seclusion src/city/presentation.js, instrumentGeometry | Four bevelled casing recipes, colours, reload offsets | Extract model-space shapes before 2D projection; native 3D adapter |
| Seclusion src/armoury/equipment.js | Four frame identities and appearance options | Retain identities, redesign game balance; no economy import |
| Seclusion src/hostile/models.js | Original procedural machine models | Adapt selected silhouettes; verify geometry and licence closure |
| Seclusion src/genesis/generator.js, src/genesis/scene-adapter.js | Seeded generation and FPSJS integration ideas | Study, not copy the city simulation |
| Seclusion src/foundry/material-finishes.js | Original surface markings | Adapt as material detail, not entire Foundry |
| FPSJS docs/SDK.md, modules/sdk/index.js | admitScene, compileScene, floor queries, orientation | Use narrow public scene/collision interface; no HybridView renderer |
| VANILLAJS docs/WEAPON_FEEL.md, modules/weapon-feel/index.js, modules/combat3d/index.js | Immediate look, trigger buffering, ADS and combat | Qualify and use one combat owner |
| VANILLAJS modules/input, gamepad, audio2d, math, time | Selected input/audio/math/time APIs | Import only proven dependency closure |
| Three.js | Native ES module build and needed addons | Pin exact release/commit, file hashes and licence; no runtime CDN |

FPSJS already includes a VANILLAJS vendor closure. Inspect whether its public SDK can use the newer VANILLAJS candidate without API/behaviour drift. Do not silently substitute incompatible versions or ship duplicate simulation/rendering ownership. Keep the existing FPSJS closure when needed until an explicit compatibility test justifies consolidation.

## Required import receipt
For each imported or adapted component record repository/origin, exact commit/tree, local checkout dirty status, source paths, destination paths, licences/notices, modifications, transitive dependencies, file SHA-256 and tests/limitations. Record rejected candidates too. Preserve original attribution and modification notices. Create a machine-readable vendor lock in BS-001 when actual dependencies are selected.

## Playable-sector imports
The vendor lock records Three.js r180 native WebGL/core modules and MIT licence, four additional unmodified VANILLAJS modules from the already qualified FPSJS v1.0.0 tree (retaining v3.5.0 as the sole runtime pin), and an attributed model-space carbine adaptation from Seclusion v1.9.0. Source and destination blob identities/raw SHA-256 are recorded. Seclusion and Three.js local checkouts were unavailable; exact API commit/blob evidence was used. No code from Babylon.js, threejs-starter-bun or Claude Code Game Studios is imported. Interactive visual settings and lightweight playtest handover are design ideas only. Future imports require their own qualification.

## BS-002 adaptations
The original FPSJS-pinned VANILLAJS modules remain unchanged. BlackSector's runtime uses the attributed local adaptations in `src/game/engine/` as its sole combat/weapon-feel authority, extending the definition bound to five (four player profiles plus sentinel) and the feel bound to four. Selected-ammo pickup avoids silently crediting every timer. The vendor lock binds the source and adapted bytes. `assets/armoury.js` extracts the remaining three Seclusion casing recipes from the same pinned presentation source; original service recipe is retained. No donor repo was modified.

## BS-006 adaptation
The existing attributed Combat3D local adaptation adds one atomic validated `setSolids` operation for latched gates. The original donor file, FPSJS floor and all numeric capacity limits remain unchanged. `vendor/lock.json` updates the adaptation SHA-256. All new generator, gate, map and architectural code is original BlackSector code. No new third-party dependencies.

## BS-007A — Asset Foundry
Two unmodified MIT-licensed addon files from the existing Three.js r180 commit are included only in the standalone Foundry: GLTFLoader and BufferGeometryUtils. Exact destination Git blob identity matches the upstream file; raw SHA-256 is in the existing vendor lock. The browser import map resolves `three` to the existing pinned module. No second engine, decoder, CDN or bundler. The uploaded model catalogue records only names, hashes and metadata; no model bytes or texture derivatives are committed. The catalogue is not a redistribution approval. In particular, Pixabay content requires separate permission/terms review before publishing standalone downloadable assets. No third-party asset is admitted to gameplay.

## Deep Shift playtest

All four QSOL checkouts were inspected read-only with empty initial working tree status. FPSJS v1.0.0, VANILLAJS v3.6.0 and Seclusion v1.9.0 matched the commit and tree identities above. The existing FPSJS admission and floor closure now also validates each Deep Shift deck and its objective positions. Seclusion's city, economies, vehicles and mission stack were excluded. No new Seclusion content was imported.

The only additional vendored file is the unmodified, dependency-free Apache-2.0 `vendor/vanillajs/modules/navigation/index.js` from the FPSJS v1.0.0 tree, placed under `vendor/fpsjs/` with the existing licence and notice. Its raw SHA-256 is `d565333fcc9ffa024ba261697f520fd34ef95ecb7e31d9d614b4dd9ec3f4a5ed`. The same bytes were independently compared with VANILLAJS v3.6.0 `modules/navigation/index.js`, Git SHA-1 blob `a1eb1814db836b6a8c841d2d41552232e23fdf78`. The nested v3.5.0 pin remains the sole runtime version. See the vendor lock for the SHA-256 Git blob and size. The HUD uses NavigationGrid and findPath for a cached shortest route to an unfinished task. Tests compare it with FPSJS swept movement on all five decks.

FOUNDRY commit `366eeb755ec2dfcaad4fa8af287f48352a447064`, tree `015edbcb3c06ab736c0fbb940e5660d6e431a6d9`, is an offline inspection tool only. [Projector audit](DEEP-SHIFT-PROJECTORS.md) records the exact source, CLI and geometry hashes. No donor models, private files, GLBs or FOUNDRY runtime were added. All new room art, mission logic and projection geometry are original to BlackSector.

### Revenant

The animated suit in `assets/revenant.bin` adapts [UXC SANI (uxsani), model 2678 via Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/). The artwork retains the [Pixabay Content License](https://pixabay.com/service/terms/). BlackSector supplies the fitting, skeletal weights, poses, material and encounter integration. See [asset terms and provenance](REVENANT.md) for the FOUNDRY benchmark and exact file identities.

### Deep Shift evacuation clock

The existing local Combat3D adaptation reserves 5,400 additional ticks for the Black Core evacuation. The ordinary deck deadline remains 36,000 ticks. The longest valid run can reach 41,400 ticks when evacuation begins on the last deck tick. Actor, geometry and event budgets are unchanged. The original VANILLAJS files remain untouched. The adaptation digest is recorded in `vendor/lock.json`.
