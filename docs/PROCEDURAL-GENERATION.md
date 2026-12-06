# Procedural generation — BS-001

## Goal
Generate a compact, attractive, playable industrial facility rather than a random city. Start with a single hand-authored fixture using the same data path as generated sectors. All gameplay geometry must be real, reachable and visible.

## Generator contract (proposed)
Pure generateLevel(seed, options) returns bounded inert data. Accept a uint32 seed, explicit generator/schema versions, bounded template catalogue and validated options. Use an explicit integer PRNG (separate streams for layout, encounter and decoration). Never use Math.random, wall time or unordered external state for canonical generation. Canonical serialisation and SHA-256 identify a level; seed plus generator version alone is insufficient if templates change.

Initial targets: 5–8 rooms (entry, 3–5 combat rooms, optional supply room, extraction; total capped at 8), one floor, finite enemy slots, orthogonal corridors, readable cover and a route back where applicable. Keep FPSJS admitted limits (64×64 navigation grid, 256 placements, 1,600 expanded boxes, 64 materials, 64 assets and 4 MiB scene text) or tighter limits. Read the exact pinned SDK before implementation.

## Pipeline
1. Place bounded non-overlapping room rectangles on a discrete XZ grid. Build a connected graph using a seeded spanning tree with optional bounded loops; assign entry and distant exit.
2. Route corridor segments on the grid using bounded search. Reject invalid intersections or explicitly model them as junctions. Carve openings from wall segments, not invisible collision exceptions.
3. Choose room templates (airlock, machine hall, storage, reactor chamber), cover and spawn/supply positions with sufficient player/actor clearance. Use integer grid and stable IDs.
4. Compile the same solid descriptors to FPSJS and Three.js. Treat lights, cables and cosmetic props as noncolliding only when clearly decorative.
5. Validate all transforms, finite values, unique IDs, budgets, nonoverlapping invalid solids, traversable spawn, connected routes to required rooms, supplies and extraction. Validate actual movement clearance across doorways using compiled collision, not merely graph connectivity.
6. Admit and freeze the level, or fail explicitly. Allow at most four total attempts per requested seed (initial attempt plus three retries). Derive retries deterministically from the original seed and attempt index using the versioned generator. Record original seed, accepted derived seed and attempt count. If all attempts fail, report generation failure and offer the known playable fixture as an explicit separate player choice; never silently substitute it or change the displayed requested seed.
7. Spawn finite enemies, assign simple encounters and render. Start room is safe; extraction must not be blocked by immutable geometry; no required combat target may be unreachable.

## Presentation
Use seeded template variation, panels, trim, floor stripes, vents, grilles and emissive signs. Separate shared collision geometry from bounded visual detail. Provide low/high rendering settings without changing layout or gameplay. Prefer a few attractive authored modules to hundreds of arbitrary boxes.

## Verification
- Predeclare 1,000 distinct valid requested seeds before testing; do not replace or exclude failed seeds. For every requested seed check admission, finite geometry, budget, unique IDs, clearance, connectivity, required objective reachability and deterministic byte/hash comparison across repeated generation. Report attempted requested seeds, successful generated levels, failures, fallbacks, retry counts and failing seeds. Success rate = successful generated levels / all 1,000 attempted requested seeds. Acceptance requires 1,000/1,000 successes, zero exhausted/failed seeds and zero fallbacks; a successful bounded retry counts once for its original requested seed. Forced failure/fallback negative tests are separate from the corpus.
- Negative cases: malformed seed/options, disconnected graph, blocked doorway, overlapping spawn, invalid transform, out-of-budget level and exhausted retry bound.
- Compare compiled collision bounds and visible meshes; actual browser playthroughs of fixed fixture and at least three recorded distinct seeds, with movement, firing, damage, supply, extraction, death/restart.
- Seeded command replay and presentation profile parity for the same rules. Record generation time distribution, seed corpus, generator version and exact package hash.
- Avoid claiming procedural levels are fun from reachability alone; owner acceptance must inspect pacing, navigation and combat readability.
