# BlackSector — agent operating contract

## Mission
Build a small, genuinely enjoyable procedural science-fiction FPS. The project is not Seclusion 2.0. Prioritise responsive combat, polished visuals and rapid playtesting. Never trade playable quality for a growing checklist.

## Scope
- Short sessions: enter, fight, collect supplies, extract or die, restart.
- One compact facility before expanding content. No economy, factions, vehicles, open world, dialogue trees, campaign editor, multiplayer, backend or mandatory account.
- Do not introduce a framework or an abstraction without a concrete current use case.
- Follow ROADMAP.md and the active mission. Complete one implementation PR at a time; do not silently advance scope.

## Tooling and dependency discipline
- Native browser HTML/CSS/ES modules. Three.js is the single 3D renderer; keep runtime files locally vendored and pinned.
- Bun for JS tests/scripts (bun:test); no Node/npm installation or bundler requirement. Browser JS is the production runtime, not Bun. Record the exact Bun version.
- Python standard library via uv run --no-project python; use uv add/lock only for necessary project dependencies (e.g. pinned Playwright browser testing). No Docker, Kubernetes, cloud runtime, external CDN or asset service.
- Read donor checkouts only; never modify them. Prefer selected modules and their verified transitive closure, not entire games. Follow docs/DONORS.md; preserve notices and per-file licences. One coherent VANILLAJS version, or explicitly isolated versions only after qualification.
- Do not contact remote services from the runtime. Development downloads are explicit, pinned and recorded. No hidden telemetry.

## Architecture and controls
- One authoritative fixed-step simulation (initially 60 Hz), one collision/level contract and one combat owner. Three.js observes state, never awards damage or determines mission completion.
- Use FPSJS planar collision only within its admitted contract; no stairs/jump/elevated walkable floors until a separately tested collision upgrade.
- WASD, mouse look, LMB fire, RMB ADS, R reload, E interact/extract, Escape pause; offer sensitivity/invert-Y. Only the click acquiring pointer lock is suppressed (including its held button until release); subsequent fresh clicks while locked fire normally. Quick presses and held automatic fire must work, no double inputs or stuck controls. Controller/touch alternatives are later explicit gates.
- Admit finite bounded data; seed generation explicitly. No eval, executable imported content or unbounded loops/retries. Permit only deterministic derived-seed retries within the documented generation attempt limit. On exhaustion report failure and offer the known playable fixture explicitly; never silently substitute it or count it as generated success.
- Use authoritative events for sounds, reload, impacts and visual feedback. Rendering interpolation and cosmetic randomness do not mutate gameplay.

## Evidence and delivery
- Read README, ROADMAP, architecture, active mission and relevant donor docs before changes. Record exact starting commit/tree, status and baseline.
- Test pure logic with Bun; verify actual packaged Chromium input, rendering, combat and extraction via Playwright. Distinguish executed tests from inferred claims. Log exact environment, head SHA, test counts, failures, screenshots and measured frame distributions. Do not confuse headless/software-renderer results with native GPU performance.
- Keep CI short: fast deterministic tests first; bounded browser smoke next; longer seed/endurance jobs separately dispatched or scheduled when appropriate. Never skip correctness for speed. Use OPT only after measurement and equivalence checks.
- Validate local package with external network denied; document startup and teardown. Keep a SHA-256 evidence manifest for release qualification.
- A green CI result is necessary but not sufficient. Require owner gameplay acceptance (docs/PLAYABILITY.md) for the exact current baseline head and package SHA-256 before the next gameplay milestone, and for the exact release candidate before release. Gameplay-affecting changes invalidate earlier acceptance. Clearly mark pending owner checks; never fabricate a playthrough.
- PRs must state scope, donor provenance, tests, limitations and review head. No tag, merge or release without owner approval. Never force-push or discard existing work.
