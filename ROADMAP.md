# BlackSector roadmap

## v1.0.0 — Deep Shift

**Deep Shift defines the scope of BlackSector's first major release.** Its five-deck campaign begins with the Intake key and ends with a 90-second evacuation from Black Core. A seed generates 45 rooms and 43 initial machines. Up to two machines return after the key alarm. Players can retry the current deck or replay the same facility by reusing its seed.

The [player guide](docs/DEEP-SHIFT.md) covers the campaign, the six-room Single sector mode and the Training room. The [animated Revenant](docs/REVENANT.md) loads with the game. Stereo effects cover all four player weapons and enemy fire.

## Development history

The original 0.x numbers were planning targets. The table records the work merged into the v1.0.0 codebase and identifies which features players can use.

| Milestone | Contribution | Pull requests |
| --- | --- | --- |
| BS-000 · Foundation | Project structure, design goals and donor inventory | [#1](https://github.com/QSOLKCB/BlackSector/pull/1) |
| BS-001 · First Sector | Training room, seeded facilities and the first playable extraction loop | [#2](https://github.com/QSOLKCB/BlackSector/pull/2), [#3](https://github.com/QSOLKCB/BlackSector/pull/3) |
| BS-002 · The Armoury | Four weapon models, hit feedback and tuning | [#4](https://github.com/QSOLKCB/BlackSector/pull/4) |
| BS-003 · Hostile Machines | Enemy roles, active encounters and supplies | [#5](https://github.com/QSOLKCB/BlackSector/pull/5) |
| BS-004 · Visual Overdrive | Procedural materials, HDR bloom, shadows and graphics profiles | [#6](https://github.com/QSOLKCB/BlackSector/pull/6) |
| BS-005 · The Industrial Complex | Distinct floors, ceilings, room architecture and industrial machinery | [#7](https://github.com/QSOLKCB/BlackSector/pull/7) |
| BS-006 · Generation II | Separate 12-room Complex prototype with security gates and an automap. Disabled in v1.0.0. | [#8](https://github.com/QSOLKCB/BlackSector/pull/8) |
| BS-007A · Asset Foundry | Standalone local GLB inspection, preview and offline optimisation | [#9](https://github.com/QSOLKCB/BlackSector/pull/9) |
| Deep Shift | Five decks, objective routing, return patrol, stereo sounds and timed evacuation | [#10](https://github.com/QSOLKCB/BlackSector/pull/10) |
| Revenant | Built-in animated suit for Training, the returning patrol and the Warden | [#11](https://github.com/QSOLKCB/BlackSector/pull/11) |

## Release checks

Before tagging v1.0.0, verify the exact commit and package using the [verification instructions](docs/DEEP-SHIFT.md#verification) and [owner playthrough procedure](docs/DEEP-SHIFT.md#owner-playtest).

- Check seeded generation, movement, combat, extraction, death, restart and replay. Serve the static package locally with external network access denied.
- Measure native GPU performance and assess control response, visibility, challenge and pacing. Software-rendered Chromium checks establish functional behaviour only.
- Record the owner's [playability decision](docs/PLAYABILITY.md#owner-acceptance-record) against the exact commit and package SHA-256. A merge or metadata change requires explicit reconfirmation for the new identity. Gameplay changes require a fresh playthrough.

Only the owner can approve a release. Before advancing to another gameplay milestone, preserve the existing playable modes, pass the relevant checks and confirm owner acceptance of the current baseline.

## Future work

These proposals retain their original mission IDs. Their order and release versions remain open.

| Mission | Remaining work |
| --- | --- |
| [BS-006 · Generation II](docs/BS-006-STATUS.md) | Review the standalone Complex separately before enabling it. Keep each sector within the 64 × 64 navigation grid, 256 solids and 16 actors. |
| BS-007 · Sonic Assault | Positional audio, footsteps, machinery ambience and original industrial music |
| BS-008 · The Combat Experience | Further weapon detail, enemy destruction, animation and balance |
| BS-009 · Playability First | Controller and touch input, accessibility, performance across devices and offline packaging |

The original BS-010 goal was an owner-approved standalone procedural FPS. Deep Shift carries that goal into v1.0.0. The remaining proposals can be evaluated independently.
