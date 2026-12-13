# Revenant · animated enemy suit

BlackSector loads the suit with the game. Start **Training room** to see it, or find it on the returning patrol in Intake and the Warden in Black Core. Players need no separate file or build step.

## Credit and terms

The suit adapts [model 2678 by UXC SANI (uxsani) on Pixabay](https://pixabay.com/3d-models/model-cgi-vfx-3d-render-blender-2678/), published 13 October 2025. The artwork in `assets/revenant.bin` remains subject to the [Pixabay Content License, section 5](https://pixabay.com/service/terms/). The Apache-2.0 licence for BlackSector's original code does not relicense that artwork. Keep the suit integrated with the game. Do not offer the model as a standalone asset.

## From FOUNDRY to BlackSector

The [FOUNDRY AF-BENCH-001 record](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/BENCHMARKS.md) identifies the reduced static mesh. BlackSector fits it to a 1.8 m actor, tapers the shoulders, welds coincident corners and assigns nine-bone skin weights. The game derives a steel finish from per-vertex tones, animates each stride independently and changes the lighting for alert and hit reactions. The two input GLBs and the original texture atlas stay out of the game package.

| File | SHA-256 |
| --- | --- |
| Source GLB | `b574078b3f8aac4ef7ea25d1000b83ebcca504f137003415d0560e8901f7d8fc` |
| FOUNDRY candidate GLB, 3,993,072 bytes | `cdb2310ab900c395093390e48da2b8a22f63b71364541a2c52edcf24ea9274a6` |
| Game skin, 360,996 bytes | `96a732793efdb754092af685b76ab0b6e59a21efcb95bad077eed8f6928db71b` |

The game reads a fixed BSR1 layout. A 12-byte header gives the magic, vertex count and index count. Each of 19,179 vertices stores three signed 16-bit coordinates in units of 1/16,384 m, one joint selector, two weight bytes and a surface tone. The root receives the remaining weight. Unsigned 16-bit indices retain all 28,199 triangles. Numbers use little-endian order.

The browser checks SHA-256 during the same-origin fetch. The decoder checks size, header, bounds, joints, weights and indices before creating geometry. Each actor has its own skeleton and material. The geometry and colour ramp are shared. If loading fails the standard rigs stay active.

## Reproduce the game skin

Only developers rebuilding the skin from the exact local FOUNDRY candidate need Pillow. The baker checks the input digest and refuses to overwrite the output. Run from the repository root with the candidate path adjusted for your machine.

```sh
work=$(mktemp -d)
uv run --no-project --with pillow==13.0.0 python scripts/bake_revenant.py \
  /path/to/revenant-candidate.pending.glb "$work/revenant.bin"
cmp assets/revenant.bin "$work/revenant.bin"
sha256sum "$work/revenant.bin"
```

See the [playtest checks](DEEP-SHIFT.md#verification) to verify the packaged animation in a browser.
