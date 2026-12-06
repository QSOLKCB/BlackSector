# BS-001 — playable-sector candidate, not yet qualified

Baseline: `06c4b6f252dd590181239f7c3d2d0303808a6c9a` (PR #2 merged). That merge delivered the generator, scene/collision closure and targeted mutation tests, not owner gameplay acceptance. This follow-up closes missing implementation portions of BS-001 rather than skipping to BS-002.

## Built
- Local Three.js r180 renderer and PBR-style procedural panel surfaces, lighting, shadows, fog, mesh viewmodel and animated magazine.
- AR-09 service carbine model-space recipe adapted from Seclusion; native extruded chamfered casings.
- FPSJS scene and collision queries with one VANILLAJS combat/weapon-feel authority; deterministic movement, finite sentinels, ammunition pickups, extraction, death, time limit and command replay.
- Menu/HUD, seed selection, training room, restart, pointer lock, ADS, reload, interaction, sensitivity/invert Y and minimal generated audio. Presentation-only exposure/headlight controls. No Vite, Node/npm, Babylon.js or runtime CDN.
- Tests authored for capture edge, combat, reload, replay, generated starts and death. Existing generation/mutation tests retained.

## Evidence
The earlier [generator](evidence/BS-001-generator.json) and [FPSJS](evidence/BS-001-fpsjs.json) receipts are preliminary evidence, not exact-head native-runtime qualification. See [combat source-loader receipt](evidence/BS-001-combat.json) for the new partial execution. Bun, native ESM/browser rendering, actual screenshots, all-seed compiled-world verification, extraction/supply end-to-end, offline package, native performance and owner acceptance are NOT RUN. No claims about visual quality or fun are made yet.

## Handover
Play the training room, then a generated sector. Evaluate immediate aim, shot feedback, weapon silhouette, enemy readability, darkness, navigation, pacing and extraction. Record tested head/package SHA-256 and conditions per PLAYABILITY.md. Until explicit owner PASS, do not advance to BS-002. Candidate may need correction; do not tag or deploy as a qualified release.

Studio workflow design references (not copied): Donchitos/Claude-Code-Game-Studios, inspected tree `abc0de79d6ceb0b5d7aa693945849b3937afbe6a`, FPS genre chipset, vertical-slice report, playtest gate and one-shot tuning template. Keep the process lightweight: playable loop, controlled tuning, actual evidence, owner decision. No full studio hierarchy or runtime dependency.
