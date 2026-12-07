# ADR 0072 — Dual brush

- Status: Accepted
- Date: 2026-12-07

## Context

Photoshop's Dual Brush and Procreate's dual brushes shape a stroke with a second tip, which gives
dry-brush and torn edges. Importing such brushes (roadmap: brush engine plan, step 3) needs the
same in kare.

## Decision

1. **An optional `dual` in brush settings** (`BrushSettings.dual`: second brush, mode, size,
   spacing, scatter, angle and size jitter), next to `grain` (ADR 0071). The format stays 10;
   older versions ignore the field and draw the main tip only.
2. **Same path, own stamps.** `brushDualStamps` and `polylineDualStamps` reuse the stamp
   computation along the same contours or painted path, with the second tip's size (a ratio of
   the stroke width) and settings and a seed derived from the stroke's (`~dual`), so the result
   is repeatable and follows "Same on every frame".
3. **Shape only.** The second tip's image is used as a shape (dark and opaque parts, like any
   brush image), never its color. Its stamps accumulate in a second scratch canvas, which masks
   the stroke: `intersect` (destination-in) or `subtract` (destination-out). Grain is applied
   after, so both can be combined.
4. **Shared drawing.** `drawBrushStamps` takes the dual stamps as an option; vector strokes,
   Paint Brush, the painting preview and the brush preview all use it.
5. **WebGPU** draws dual-brush strokes the same way as grain (ADR 0071, updated in 2.26): through
   a cached Canvas2D image.

## Consequences

- A second brush loaded into the document is needed by strokes that use it as their second tip;
  library packages carry it along.
- Deleting the second tip's brush leaves the stroke drawn with its main tip only.
