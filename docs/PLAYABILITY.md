# Playability and visual acceptance

Technical tests prove contracts, not enjoyment. Owner acceptance is a separate explicit gate before advancing gameplay milestones.

## Controls
WASD movement; mouse aim; LMB fire; RMB ADS; R reload; E interact/extract; Escape pause. Sensitivity/invert Y settings. The click acquiring pointer lock must not fire, including its held button until release; subsequent fresh clicks while locked fire normally when the weapon is ready. Short clicks cannot be lost between fixed ticks; automatic hold and simultaneous movement/aim/fire work; pause, blur, unlock and visibility loss clear held input. Add controller/touch alternatives by BS-007 with actual device limitations stated.

## First playable loop
Launch directly to menu/start; a player understands controls without a lengthy tutorial. A weapon has readable muzzle/recoil/reload feedback. Enemies move, can damage the player, respond to hits and stop acting after defeat. Supplies are finite and cannot be collected twice. Extraction, death, restart and seed selection are visible and understandable.

## Visual bar
Dark industrial sci-fi, gunmetal, amber safety lighting, selective red danger accents. Maintain readable enemies, cover, doors and crosshair even in darkness. Native 3D bevelled weapons with stable ADS alignment, purposeful details, physically based materials, coherent lighting and restrained effects. No screenshot-only mockups presented as gameplay. Start with one polished room, not sprawling grey boxes.

## Evidence
Record exact tested head and package hash, seed, hardware, browser, resolution, DPR and quality settings. Browser tests must verify real rendering and input with screenshots and event assertions. Target 1080p/60 Hz on owner's RTX 5060 Ti as an initial goal, not a verified result; measure p50/p95/p99 frame times, stalls and resource growth on native GPU. Headless SwiftShader checks establish functional rendering only. Compare quality profiles for identical authoritative outcomes. Use a bounded restart/resource test and a 1,000-seed generator corpus.

## Owner acceptance record
Record owner, date, exact head/package, seed and actual session duration; observations of responsiveness, gunfeel, graphics/readability, challenge, pacing and issues; disposition PASS / REVISE / NOT RUN. Only the owner can mark owner playability PASS. Keep the record outside the hashed runtime package to avoid self-reference (for example, in the PR or a separate evidence record). Before beginning the next gameplay milestone, compare the approved full commit SHA and package SHA-256 with the current baseline build; before releasing, compare both with the actual release candidate. A missing or mismatched identity is NOT RUN for the current build. Any gameplay-affecting change (including code, assets, dependencies, generation, tuning or packaging that changes runtime behaviour) invalidates the earlier PASS; require a fresh owner playthrough and PASS. For a documentation-only or merge-only head change with byte-identical runtime package, require explicit owner reconfirmation of the new head/hash, not automatic transfer of approval. A failing, stale or missing record blocks the next gameplay milestone and release, not reporting honest technical progress.
