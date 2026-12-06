# Architecture — one game, one simulation, one renderer

Proposed, not implemented. Use the smallest working vertical slice before generalising.

| Owner | Responsibility |
| --- | --- |
| BlackSector | Session rules, seeded room graph, encounters, health/supplies, extraction, HUD and orchestration |
| Seclusion | Read-only design donor: procedural weapon casing recipes, opponent silhouettes, finishes and generator ideas |
| FPSJS | Scene admission, compiled planar world, collision/movement and route queries |
| VANILLAJS | Selected input, fixed tick, weapon-feel, combat3d, audio and maths modules |
| Three.js | WebGL 2 presentation, world meshes, lighting, materials, viewmodels and effects |

## Data flow

Seed + generator version -> inert level descriptor -> admitted FPSJS scene and canonical collision world -> fixed-step commands and simulation -> immutable/read-only presentation state -> Three.js / HUD / audio.

Geometry has a single canonical source. Rendered solid walls and cover derive from the same compiled spatial descriptors; decorations are explicitly noncolliding, and cannot conceal blocked routes. Do not run FPSJS HybridView alongside Three.js. Do not use Three.js raycasting as a second authoritative damage/collision system. Qualify the combat3d static-world occlusion seam and choose one authority for hits and damage; if existing APIs cannot express it, build and test the narrow adapter before adding content.

FPSJS v1 documents +Y up, -Z forward, radians and a planar Y=0 walking surface; orientation quaternions are XYZW. Three.js uses compatible axes but explicit adapter tests must prove camera yaw/pitch, world units, collider dimensions, muzzle visual alignment and nearest-hit occlusion. Authoritative combat origin and decorative muzzle are distinct.

Use immediate look presentation, bounded trigger buffering and fixed 60 Hz simulation; pause/visibility loss clears transient controls. Confirmed simulation events drive effects. Fixed-step replay records canonical commands and versioned seed/level identity; do not claim bitwise cross-engine determinism until tested.

## Proposed repository layout

    index.html
    src/
      game/          session, commands, combat adapters
      generation/    seed, layout, scene adapter
      render/        Three.js world, viewmodels, FX
      audio/         procedural audio
      ui/            HUD, menu, controls
    vendor/          pinned local dependencies and notices
    assets/          original recipes and textures
    scripts/         packaging, browser checks, evidence
    tests/           deterministic unit and integration tests
    docs/            contracts and receipts

Paths are suggestions, not placeholders to create without code. Keep the local package directly servable by Python's HTTP server with relative ES imports. Avoid bundlers and runtime network dependencies. WebGL2 failure must give an actionable diagnostic rather than a blank screen.

## Resource ownership
Dispose geometry, materials, textures, targets, audio nodes and listeners on restart/teardown. Share immutable material/geometry resources intentionally, pool short-lived effects and cap dynamic lights, particles and render pixel ratio. Measure actual allocations and frame distributions before optimisation; visual profiles must not change authoritative outcomes.
