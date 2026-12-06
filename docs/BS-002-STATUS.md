# BS-002 — THE ARMOURY (review candidate)

Baseline `4b0b0073e5c6e9ac904963ce864769223539b2f2`. Owner playthrough feedback: best-looking game so far, Cyberpunk Wolfenstein aesthetic, approved wall and weapon appearance; sentinel appearance and hit detection/feedback require work. Owner explicitly requested BS-002. This is permission to continue with remediation, not a fabricated hash-bound BS-001 PASS. Native package hash and full previous acceptance remain outstanding.

## Changes
- Four native mesh recipes (AR-09, HX-12, VX-7, SR-4), different virtual gameplay balance, ADS/recoil/reload timing, colour, flash anchors and sounds.
- One combat authority, with five-definition/four-profile capacity and selected-weapon supply pickup. Originals retained and adaptations identified in vendor lock.
- Keys 1–4 and mouse wheel. Holstered reload/cooldown continue on the same authoritative timers; switching clears queued trigger and held mouse until release. No refill on switch.
- Confirmed hits drive crosshair, damage message, sentinel armour flash and integrity lights; pooled trace/impact presentation derives from actual combat events. Walls remain authoritative. Revised sentinel art only, not new enemy classes.
- Tuning panel accepts bounded recoil, interval, spread and reload values for a new session, exports JSON; current run never changes. Command replay v2 embeds the recipe and selection commands; v1 is explicitly unsupported by this candidate rather than silently reinterpreted.
- Existing facility generation, wall textures, lights and presentation retained.

## Evidence
[Source-loader receipt](evidence/BS-002-source-check.json) records four weapon shots/damage/replays, blocked wall, ammo conservation, switch/input, tuning and three generated starts. These are isolated source checks, not native Bun or browser results. The final gameplay head `142e69381ca93dab53dc8e26fcd1fe2d724bbbe3` also passed 16/16 Armoury and session test cases under the isolated source-loader assertion shim; no native Bun run is claimed. Empty fire, recipe admission and original-session regression checks are included. The browser smoke script is authored but not run here. No exact native runtime/version, screenshots, full seed corpus, complete extraction, offline package or owner approval is asserted.

Local checks:
```sh
uv run --no-project python scripts/verify_vendor.py
bun --version
bun test ./tests
uv run --no-project --with playwright==1.62.1 python scripts/smoke_armoury.py --evidence /tmp/blacksector-armoury
```
Playwright Chromium must be installed beforehand. Then serve the repo with `uv run --no-project python -m http.server --bind 127.0.0.1 8000` and play training room plus generated sectors. Check the new hit feedback and all four weapons. Do not claim full acceptance or advance to BS-003 until the owner has approved the exact candidate under PLAYABILITY.md.
