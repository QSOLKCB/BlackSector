# BS-007A — ASSET FOUNDRY (tooling review candidate)

Baseline `40bd610f3ae18c511f9edc641f6ffea6f45f5f52`. Owner requested the Uxsani model as an enemy and Asset Foundry before audio. Standalone laboratory only, game runtime untouched; no BS-005/BS-006 acceptance inferred. The normal Complex gate is unchanged.

## Evidence

- Exact GLB inspector Git blob `75444acc614674a8623560bf2082bbe9bb5159af` from `bf31585412eea224f449c043dfad4b68175c27f1` was reproduced byte-for-byte in the local runner (git hash-object matched) and executed using Node v22.16.0 on all ten actual uploaded GLBs. Node was a verification fallback only; project tooling remains Bun. Nine passed the bounded metadata/geometry inspector; the plane failed the 256-view cap (836 views/accessors). No image decode, WebGL or asset publication was performed. Source hashes and counts in foundry/catalog.js.
- Four initial admission test groups passed in isolated V8 at `e393343a811713e5ab265411b17e17959a6ce80b`. Three additional Three.js r180 CPU bounds/disposal groups passed at `78e6a7739fbc1aa80c766c78a591bfe1ac10d4d9` using the fetched core and an AbortController shim. No renderer/GLTFLoader browser execution.
- Actual Uxsani vertex extent was independently computed from the embedded float positions: 0.178497314453125 × 1 × 0.344146728515625 source units. Uniform height scaling to 1.8 gives approximately 0.321295 × 1.8 × 0.619464m. This fits the proposed overall 0.7 × 1.8 × 0.7m envelope numerically; not a head/body collider or animation admission. Source is static, 516184 triangles, 267552 vertices, one 4096² JPEG, 12022508 bytes. Elite target 30000 triangles/2048²/8 MiB. No optimized model produced. The source remains private.
- Blender executable and Bun unavailable locally; direct Git transport DNS failed. Browser smoke authored, not run. Source inspection, preview loading, geometry bounds and actual render qualification remain distinct. Loader is pinned; partial loader parse failures and GPU resource usage need native testing. No new third-party asset is licensed for redistribution by this work.

See [mission and commands](missions/BS-007A.md). Keep this review candidate separate from gameplay and release acceptance.

Final authored admission suite: five groups passed in the isolated V8 harness against inspector blob `75444acc614674a8623560bf2082bbe9bb5159af`, including the aggregate primitive cap and nonfinite positions. Native Bun still pending.
