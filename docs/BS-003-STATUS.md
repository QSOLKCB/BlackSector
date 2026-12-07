# BS-003 — HOSTILE MACHINES (review candidate)

Baseline: `fd6ab5a41a17e0539349cb0adae6e3d11edd9b46`, tree `322df83ca110c9d67accf83cf6b8105e29a13e57`. PR #4 merged. Owner feedback is recorded in the mission; the owner explicitly requested the next phase. The supplied playthrough feedback is not substituted for a hash-bound BS-002 PASS. **Advancement is blocked**: this branch is a deferred review/verification candidate, not an accepted gameplay milestone. Keep it unmerged and do not deploy or tag it until the exact BS-002 baseline and package receive owner PASS under PLAYABILITY.md. The candidate itself also needs a fresh hash-bound PASS. No approval is inferred from a merge, screenshot or request to implement.

## New behaviour

| Role | HP | Speed (m/s) | Engagement range (m) | Preferred distance (m) |
| --- | ---: | ---: | ---: | ---: |
| Sentinel | 64 | 1.25 | 30 | 7 |
| Hunter | 42 | 2.65 | 8 | 2.8 |
| Guardian | 105 | 0.85 | 40 | 14 |

The old 14m movement / 12m firing cutoffs are replaced by 60m sight admission, role-specific engagement, 6-second last-seen memory and 12m shot-hearing radius. Static solid ray queries control sight and shot admission. The FPSJS floor remains the movement authority. Route cache is bounded by the scene grid, replans are spaced 30 ticks except when the target moves more than 1m, and all motion is bounded at 60Hz. This is a simple game AI, not a full navigation or squad simulator. The three roles use the existing combat definition and distinct cadence gates; they do not add duplicate combat engines. Visible enemies approach or retreat outside a 0.35m spacing band, using bounded swept-floor steps with safe side alternatives; walls or actors may prevent ideal spacing. Enemy shot range is extended; player profiles and facility geometry/textures are unchanged.

Original rounded machine rigs use shared sphere/cylinder meshes, distinct armour colours, illuminated sensors, health lights and animated limbs. Confirmed shot traces use the existing bounded presentation pool. Generated actors drop a single health/ammunition pickup; no repeat collection, no new inventory system. Drops use the disjoint `drop:<enemy id>` namespace, never a level ID; authored ammunition remains 48 rounds and dropped ammunition 12. Training fixture remains a single Sentinel. Replay v3 intentionally rejects v1/v2.

## Evidence
See [BS-003 source checks](evidence/BS-003-source-check.json). Seven new hostile cases and sixteen Armoury regressions passed in the isolated source harness at `5903fdd7fb128df4e7148a2249c50ad0e92f8c15`. The later head `a54deb9afb5e27a514f81079445cbd63106f6244` passed four original session cases, a 1,000-seed roster check, and Three.js CPU mesh vertex checks across 32 sampled facings and three animation modes per role (zero out-of-region vertices after correction). The later commit only changes the rig joint and adds its geometry test. Exact native Bun, full compiled-world corpus, browser/GPU screenshots and performance have not been executed here. No new dependencies or donor assets.

Review follow-up at `1d5d3611146053d981975a779ba544962872286f`: 10/10 hostile, 16/16 Armoury and 4/4 session cases passed in the same isolated source harness. Browser/WebGL, native Bun and owner approvals are not established by this evidence. The next commit only records this receipt.

## Owner playtest
- Test the same corridor situation: sentinels should advance or engage rather than idle.
- Compare the three silhouettes, readable health/attack cues and pursuit; assess whether the Guardian is too strong or the Hunter too fast.
- Verify shots cannot damage through solid walls; collect defeated-machine supplies and clear the sector.
- Keep the existing gunfeel and wall appearance. Record exact head, package hash, browser/hardware and qualitative observations under PLAYABILITY.md.

Local checks:
```sh
uv run --no-project python scripts/verify_vendor.py
bun --version
bun test ./tests
uv run --no-project --with playwright==1.62.1 python scripts/smoke_armoury.py --evidence /tmp/blacksector-hostiles
```
The browser script remains the existing four-weapon fixture smoke; it does not establish a generated enemy-encounter playthrough. The native browser, exact-package owner acceptance and visual assessment of new enemy models remain pending.
