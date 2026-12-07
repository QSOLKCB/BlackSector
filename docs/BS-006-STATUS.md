# BS-006 — GENERATION II (review candidate)

Baseline `af17c3506bd7649b242f0ffd8f5e035ce6615dcc`, tree `aa083389b7590f0ae21fb82f28c573d5ae02071e`. PR #7 merged. Owner's nine screenshots include successful extraction (seed 2096, High selected in the visible completion menu) and positive feedback about the new appearance. This is qualitative owner evidence, not hash-bound BS-005 PASS. Owner explicitly requested development of BS-006. Applicable formal acceptance gates remain unchanged and outstanding; this is a draft review candidate, not an approved release.

## Facility
| Feature | Legacy | Generation II |
| --- | --- | --- |
| Grid | 48×32 | 64×48 |
| Rooms | 6 | 12 |
| Connections | 5–6 | 13–15 |
| Enemies | 3–6 | 12 |
| Authored supply rooms | 1 | 2 |
| Equipment cover | 3 | 20 |
| Automatic doors | 0 | 4 |

Generation II uses a seeded spanning tree with 2–4 extra edges, variable room sizes and corridor widths of 2–3m. The walls are coalesced into rectangles without changing occupied cells. Tested maximum: 77 static+closed-door solids, 13 actors (player plus twelve enemies). Existing limits are 256 solids and 16 actors. No donor capacity increase. Full single-floor facility, not multiple levels or vertical movement.

The four security gates latch open once when the player approaches in the corridor. Closed doors block movement, sight and shots; opening rebuilds the floor and atomically replaces the authoritative combat solid set before movement and shots. No closing or separate collision engine. Equipment cases are real canonical cover boxes, tinted and detailed by the renderer; not large fictitious obstacles. Classic remains available for rendering and Legacy for level size. M toggles a full map without enemy locations. Generation II uses replay v4; legacy v3 remains supported.

## Executed evidence
- Initial deterministic generation corpus (seeds 0–999): 1,000 successes, 0 retries, 0 failures, 0 fallbacks; 63–77 total solids including gates, 1,184–1,554 open cells. Tested head `1fe0286e4e37b38330a3a6413d1141431636b2a9`.
- At `d7762486fdcdb89572ff8fc07b248a02ce45844a`, seven actual test cases passed with the isolated V8 source-loader harness. All 1,000 compiled worlds admitted and every one of 4,000 doors passed closed/open floor and ray queries. Actual Combat3D damage occlusion, atomic geometry replacement, one-time door events, tampered descriptor rejection, legacy replay and two full command-only extractions passed.
- Command-only extraction observed at `ec52f34df0cee1e772ea18c646cc59558fbd6572`: seed 2096 in 2,674 ticks (60.23 HP, 13 shots, 2 gates opened); seed 0 in 3,024 ticks (100 HP, 13 shots, 3 gates opened). Both cleared all enemies and replayed exactly. The final committed regression driver repeats both without changing poses/health/ammo; it has test access to actor positions and map knowledge, so this is not a human difficulty assessment.
- At `dbbccf4491d070d8624744ecfe7b52a854518614`, the map and new CPU assembly tests plus six original industrial regression cases passed (8/8). Both complex assemblies used all six floor/ceiling recipes. CPU checks used actual pinned Three.js geometry and texture objects, stub Canvas, no WebGL. Resource counts are subsystem counts, not GPU draw calls.

## Local verification
```sh
uv run --no-project python scripts/verify_vendor.py
bun --version
bun test ./tests
uv run --no-project --with playwright==1.62.1 python scripts/smoke_complex.py --evidence /tmp/blacksector-complex
```
Chromium must be installed before using the Playwright script. It exercises actual command-only extraction and replay in Chromium, all five rendering profiles with an opened gate snapshot, actual material assignments, pixel readback, map toggle via real locked input, local-only requests and screenshots. Script authored, not executed here. Existing smoke_visual.py remains unchanged for legacy/training comparisons. No native Bun/browser run, GPU timing, formal package-bound PASS or actual new screenshots are claimed.

Open the game and select Complex (default), seed 2096, preferred quality. Test the security doors, physical cover, map, longer routes and encounter pacing. Legacy and training remain available for comparison. Do not advance to BS-007 or tag/deploy a qualified release before the applicable owner acceptance. No main branch merge/deployment performed by agent.
