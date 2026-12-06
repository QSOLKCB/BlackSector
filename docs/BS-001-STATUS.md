# BS-001 — partial implementation (draft)

Baseline: `c024e789d5739cb555d13eb7549ef654026fc3a7`, tree `67df933735b94552ebbd0ae4210f08fa510614c5`. Foundation PR #1 merged.

## Implemented
- Pure seeded six-room facilities, shuffled spanning tree with optional loop, safe entry, distant exit, three combat rooms, one supply room, bounded sentinel placements and cover.
- Separate layout, encounter and decoration PRNG streams; four total deterministic attempts, explicit failure result, separate fixed fixture.
- Geometry-first wall/cover occupancy reconstruction and cardinal footprint reachability (0.6 m wide on 1 m cells); closed boundaries, unique IDs, placement and geometry budgets. This is a local preflight check, not the FPSJS collision engine.
- Inert FPSJS v1 scene descriptor projection, based on the documented public schema. No imported FPSJS code and no claim of SDK admission.
- Bun tests authored; isolated V8 ran the generator functions and predeclared seed corpus before publication. See [receipt](evidence/BS-001-generator.json). Bun, SHA-256 test assertions, actual FPSJS route and browser tests not executed. The V8 execution did not import the committed file.

## Blocking
Local donor checkouts are unavailable in the review runtime; direct git ls-remote for FPSJS failed with DNS resolution. The GitHub connector again returned the unqualified 64-hex tag ID. Follow DONORS.md; do not invent a commit or import FPSJS before qualification. Three.js, VANILLAJS and Seclusion imports are not yet qualified.

## Run the available logic tests
Install a locally authorised Bun version and record bun --version; then run bun test ./tests. There are no npm dependencies. No static gameplay package exists yet.

## Remaining BS-001 work
Qualify donors; verify admitted descriptor and real collision routes against FPSJS; integrate one VANILLAJS combat authority, Three.js renderer and Seclusion carbine; implement interactive session, HUD, sound, pointer-lock controls, packaging and browser checks. Add forced retry exhaustion coverage and replay verification. Obtain exact-head owner playability PASS. Do not merge as a completed milestone or advance to BS-002.
