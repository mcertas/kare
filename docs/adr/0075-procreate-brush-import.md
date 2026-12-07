# ADR 0075 — Procreate brush import

- Status: Accepted
- Date: 2026-12-07

## Context

After Photoshop brushes (ADR 0074), the owner wants Procreate brushes. A `.brush` is a zip with
the settings (`Brush.archive`), the shape (`Shape.png`) and optionally the grain (`Grain.png`);
a `.brushset` holds one folder per brush and the order in `brushset.plist`. The settings are an
Apple binary property list written by NSKeyedArchiver.

## Decision

1. **Own small readers, no new dependency.** Zip with fflate (already used); a binary plist
   reader and an NSKeyedArchiver root resolver in `import/bplist.ts` (about 150 lines, with
   limits on object count, bounds checks and cycle detection). Only the needed files are
   unzipped, with limits on entry count and size.
2. **Images decode in the browser.** `readProcreateBrushes` takes a PNG decoder: the app uses
   `createImageBitmap` and a canvas; the tests pass a fake one, so the rest runs in Node.
3. **Mapping.** Shape: white is paint (black with `shapeInverted`), turned into the tip's alpha
   mask and shrunk to 256 px. Grain: the image becomes a document texture; Procreate's dark grain
   blocks paint, so kare's grain is inverted unless `textureInverted`; moving grain
   (`textureMovement` ≥ 0.5) is stamp mode, texturized is paper mode. `plotSpacing` → spacing,
   `plotJitter` × 0.1 → scatter (newer sets store up to about 2 for a small displacement; compared
   with real brushes), `shapeScatter` → angle jitter (1 = ±180°), `shapeRotation` of ±0.5 or more
   → follow stroke, size and opacity jitter, taper lengths, and `dynamicsMix` with load and wetness
   → wet paint. Brushes using Procreate's built-in shapes (not in the file) get a soft round tip;
   unsupported settings are listed, as for Photoshop.
4. **Same import window and adding step** as ADR 0074; numbers are rounded when added (angles
   to whole degrees, the rest to two decimals).
5. **Only each brush's own folder.** Newer sets also hold `Reset/` (the factory copy) and
   `Sub01/` (the second half of a combined brush) in a brush folder; neither is read as a brush.
   A combined brush becomes two brushes (updated in 2.26), its second part named "Main · Second",
   as a kare stroke is painted by one brush. Grain brightness and contrast carry over. `brushset.plist` is read as XML
   or binary plist; `grainDepth` is used when there is no `textureDepth`.

## Consequences

- Tested with Jay Versluis's CC0 brushes from 2015; newer Procreate versions add settings with
  other names, which are ignored until someone needs them.
