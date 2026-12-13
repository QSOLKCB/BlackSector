# Deep Shift projectors

The four gold holograms show a key, a snowflake, an uplink or a lightning bolt. Each floor ring marks the interaction radius from the simulation. Starting the uplink expands the ring to the 3 m defence zone. A mint arc shows transfer progress. Completed nodes retract their projections and leave a dim mint ring. The lift displays an ice-blue padlock until it opens, then green chevrons. The projected symbols fade when the player stands over them.

BlackSector builds the projectors from original Apache-2.0 geometry in [shift-beacons.js](../src/render/shift-beacons.js) using its pinned Three.js r180. The casing is at most 55 mm high. Everything above it is translucent, depth-tested light with depth writes disabled. The projector reads existing player and mission snapshots. No collision, hit regions, objective state or timer depends on rendering.

## Reproduce the geometry audit

Use a clean, read-only [QSOLKCB/FOUNDRY](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064) checkout next to BlackSector. Run from BlackSector with Bun 1.3.5.

```sh
bun test tests/shift-beacons.test.js
work=$(mktemp -d)
bun scripts/check_shift_beacons.js ../FOUNDRY > "$work/projectors.json" &&
diff -u docs/evidence/deep-shift-projectors.json "$work/projectors.json"
```

The audit instantiates the game meshes at tick zero and bakes metre-space positions into five temporary, geometry-only GLBs. Each fixture includes every allocated triangle, including hidden lift states and the full progress arc. The uplink uses its expanded radius. The script runs FOUNDRY's `scripts/asset_foundry.js inspect` with the compact profile, checks SHA-256, budget and preview results, then removes the temporary models.

The [recorded inspection](evidence/deep-shift-projectors.json) covers 1,278–1,474 triangles per projector, below the 2,000 triangle cap. Rendering uses at most six draws per projector. The CPU tests check counts, interaction radii, state transitions, resource disposal and snapshot isolation.

FOUNDRY reports the temporary files as local-only. The runtime review fields for ownership and asset identity remain unresolved because no GLB is admitted or distributed. Inspection does not measure animation, visual equivalence, gameplay or native GPU performance. FOUNDRY source, private assets and the inspection outputs in GLB format stay outside the runtime.
