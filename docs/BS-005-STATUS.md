# BS-005 — THE INDUSTRIAL COMPLEX (visual review candidate)

Baseline `51b01f477f2a42fe53b2c5f8c7f6961e360f0fbf`, tree `f602fb6c99392d85ef6cf64bd2cfb1272a18465c`. PR #6 merged. Owner tested Ultra and reported better enemies/lighting, requested differentiated floors, ceilings and richer architecture; explicitly approved this implementation and revised sequence. No exact-package BS-004 PASS was supplied. Keep candidate qualification, deployment and release deferred under unchanged AGENTS.md and PLAYABILITY.md.

## Room vocabulary

| Room | Floor | Ceiling | Modules |
| --- | --- | --- | --- |
| Transit | Tread | Ribbed | Existing connecting corridors |
| Machine hall | Diamond steel | Duct | Pipes, collars, fan and machinery diagnostics |
| Cargo | Marked concrete | Corrugated | Structural beams and warning paint |
| Reactor | Grating-look | Vent | Pipes, fan and illuminated conduits |
| Control | Alloy | Recessed | Transverse lights and system status panels |
| Laboratory | Resin | Clean | Paired light housings, overhead service pipe and containment diagnostics |

Grating is a solid procedural material, not a see-through hole. Weapon materials are brushed metal and textured grip; no model geometry or balance changes. Existing floor-level cover remains the only floor-standing machinery; diagnostic faces sit millimetres off existing solids. Signs and panels are static graphics, not interactive terminals. Overhead decoration is noncolliding and stays above 2.45m in the sampled assembly; decorative objects are not new cover. Larger physical equipment and expanded geometry are deferred to Generation II. The original generator remains 48×32, six rooms, single plane.

## Verification
At implementation head `6ac6d78ee6beb0e227d00958e78279173128c6ae`, 15/15 source-level cases passed (5 industrial plus 10 existing visual). Actual Three.js r180 CPU objects with a stub canvas, transformed source loader, assertion shim and mocked rendering. The 1,000-seed plan corpus produced all five themes, exact full-footprint coverage and wall-backed panels; max 25 surface rectangles per plane. Fourteen recipes × two resolutions passed determinism, normals and exact seam checks. Training-room assembly: 24 root objects, 15 textures, 20 geometries, 11 materials, 1 fan. Seed 2096 assembly: 108 root objects, 50 textures, 83 geometries, 30 materials, 2 fans. Counts refer to the industrial subsystem only, not the whole renderer or draw calls. No claim of GPU performance or actual images. See [receipt](evidence/BS-005-source-check.json).

## Local qualification
```sh
uv run --no-project python scripts/verify_vendor.py
bun --version
bun test ./tests
uv run --no-project --with playwright==1.62.1 python scripts/smoke_visual.py --evidence /tmp/blacksector-industrial
```
Install Chromium for Playwright if necessary. The browser smoke also captures themed room views in Ultra using presentation-only camera poses (not gameplay playthroughs). Compare Classic and Ultra, inspect lighting, visual navigation and gunfeel, record frame intervals and package hash. Native Bun and WebGL were not run here; direct Git transport failed DNS and the connector cannot transfer the complete checkout into the local runner. Owner playability acceptance remains pending. No release or deployment.
