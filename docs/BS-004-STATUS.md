# BS-004 — VISUAL OVERDRIVE (draft visual review)

Baseline `aa1d9cb6785876d0127f565e935a8126d066d1d2`, tree `cf1b6366dc63160298d6a1e307fb42fb7a2cf2c8`. PR #5 is merged; owner explicitly requested this phase. No hash-bound BS-003 owner PASS has been supplied. This is a presentation-only review candidate; no formal milestone approval is claimed. AGENTS.md, ROADMAP.md and PLAYABILITY.md remain unchanged; keep merge/deploy/release deferred until the applicable acceptance gates are met.

## Profiles

| Profile | Max DPR | Shadow map | Tile resolution | HDR bloom | Spark pool |
| --- | ---: | ---: | ---: | --- | ---: |
| Classic | 1.5 | 1024 | old canvas tiles | off | 0 |
| Low | 1 | off | 128 | off | 0 |
| Medium | 1 | 1024 | 128 | off | 48 |
| High | 1.5 | 1024 | 256 | on, 0.22 | 96 |
| Ultra | 2 | 2048 | 256 | on, 0.32 | 144 |

All profiles also cap total drawing-buffer pixels to 4,194,304 and respect the reported maximum texture size. DPR may therefore be below 1 on oversized displays. Classic uses the previous material/lighting recipes, subject to the new global resolution cap; it is not a claim of pixel-identical historical rendering.

## Visual changes
Original procedural PBR tiles: brushed wear, recessed seams, fasteners, normal gradients, packed material AO (not screen-space AO), roughness and metalness. High/Ultra use a generated approximate lighting environment and HDR bright-pass + separable half-resolution blur + tone-mapped composite. Unsupported HDR uses direct rendering; the optional frame overlay reports actual bloom state. No external assets or addons. The impact spark pool derives only from authoritative events. Live bloom intensity, exposure and headlight controls are cosmetic. Profile applies on a new session. Optional statistics report actual renderer draw/triangle counts and rolling rAF interval p50/p95/p99 (not GPU timings or benchmark claims).

## Evidence
See [source receipt](evidence/BS-004-source-check.json). Six tests passed using isolated V8 and actual pinned Three.js core CPU objects, with mocked renderer orchestration. Direct Git transport is unavailable (DNS); native Bun and browser WebGL were not executed. Shader compilation, HDR framebuffer completeness, actual screenshots, visual quality and native performance are unverified. The test script authors these gates rather than declaring them passed. No donor files, gameplay source, generation, weapon assets or enemy rig geometry were changed. Replay v3 retained.

## Owner comparison
Run the native tests and the optional smoke before comparing the profiles in the actual game:
```sh
uv run --no-project python scripts/verify_vendor.py
bun --version
bun test ./tests
uv run --no-project --with playwright==1.62.1 python scripts/smoke_visual.py --evidence /tmp/blacksector-visual
```
Chromium must already be installed for Playwright. The visual smoke captures five training-room profiles plus Classic/High at seed 2096, checks readback, WebGL errors and state/replay parity. It uses actual View/Session modules, not scripted mouse play; retain the existing Armoury smoke for input coverage. No screenshots have been generated in this review session. Use the game's Frame statistics option and compare Classic against High at 1080p on your hardware; record exact head/package and observations per PLAYABILITY.md.

## Review follow-up
HDR allocation and rendering now degrade to direct rendering, with explicit `hdrStatus` / `hdrReason` diagnostics and optional-resource disposal. All three bloom targets are checked at allocation/resize; PMREM output and scratch target are also checked (the ownership hook intentionally targets pinned r180 internals). Tone mapping is explicitly disabled for HDR input passes and restored for the final composite; r180 already skips tone mapping for ordinary offscreen targets. AO explicitly uses UV0 (r180 texture channel default was already 0). The final composite adds an edge-aware spatial antialiasing filter; context antialiasing remains enabled for direct High/Ultra fallback. Surface stochastic detail fades to a uniform periodic border; all opposite-edge texels match in every map. Fatal render errors retire the failed session, report an actionable menu message and reschedule the next frame. The browser smoke accepts a correctly reported unsupported/failed HDR path as functional direct rendering, but records HDR qualification separately; it also includes injected app frame recovery. 10/10 source-level visual tests and a separate injected frame-loop probe passed; the real shader, PMREM and browser smoke remain unexecuted. No gameplay simulation changes.
