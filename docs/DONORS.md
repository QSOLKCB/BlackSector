# Donor inventory and provenance

Initial candidate references inspected on 2026-12-06. These are not imported dependencies or qualification results. Donor branches remain read-only. Resolve tags to commits and verify trees locally before extraction; record any mismatch rather than silently changing pins. An unresolved candidate is a blocking qualification item, not an approved pin.

| Donor | Release | Observed commit | Observed tree |
| --- | --- | --- | --- |
| QSOLKCB/Seclusion | v1.9.0 | `9269266c8a1d45c4721149e38a99d54e2ad42b8f` | `e373aea790dede94e86882c6ef77b9d9e26707f6` |
| QSOLKCB/FPSJS | v1.0.0 | Pending local Git resolution | Pending local Git resolution |
| QSOLKCB/VANILLAJS | v3.6.0 | `a44fba969df9af058d778e92fea87824ffb574f8` | `832c24c605705f5c3f74cf8f305e2e9ef2431f6a` |
| mrdoob/three.js | TBD | TBD | TBD |

### FPSJS identity qualification (blocking)

The GitHub tag ref, release target, commit endpoint and PR #11 merge agree on an API-reported 64-hex commit identifier; its Git commit and tree endpoints likewise return a 64-hex tree identifier. This is not evidence that the identifiers are checkoutable by standard Git. A direct `git ls-remote` attempt failed because github.com could not be resolved in the review environment. The 40-character prefix could not be resolved through the connector either. Do not truncate, guess or treat these identifiers as qualified checkout pins. API observations are retained in the original documentation commit, not in the candidate checkout columns above.

Before importing FPSJS in BS-001, use an authorised local checkout with the upstream tag available and run:

```sh
git -C ~/FPSJS remote get-url origin
git -C ~/FPSJS rev-parse --show-object-format
git -C ~/FPSJS rev-parse --verify 'refs/tags/v1.0.0^{commit}'
git -C ~/FPSJS rev-parse --verify 'refs/tags/v1.0.0^{tree}'
git -C ~/FPSJS cat-file -t 'refs/tags/v1.0.0^{commit}'
git -C ~/FPSJS cat-file -t 'refs/tags/v1.0.0^{tree}'
git -C ~/FPSJS status --porcelain
```

Verify the origin and tag against upstream using authorised `git ls-remote`/fetch if needed (do not alter donor worktree contents). Record the full locally resolvable commit/tree and object format; require the object types `commit` and `tree` and exact upstream tag agreement. For a SHA-1 repository expect 40 hex characters; for another supported object format require explicit verified evidence. Update this table and the vendor lock before importing. If qualification fails, stop FPSJS admission and report the blocker; do not silently substitute main or an alternative revision.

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
