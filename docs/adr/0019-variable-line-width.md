# ADR 0019 — Variable line width and pen pressure

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.1 lets a line be thicker in some places and thinner in others (Moho's Line Width tool)
and lets Pencil take the width from pen pressure. The file format is frozen at 8 for 1.x
(ADR 0018), so the change has to be an optional addition that kare 1.0 can ignore.

## Decision

1. **The width lives on the points.** `PathPoint.width?` is a multiple of the shape's
   `strokeWidth` (missing = 1). Changing the shape's Width keeps the thick and thin parts. The
   command that sets widths removes the field again when it is 1, so plain lines stay as they
   were in the file.
2. **Smooth change between points.** Along a segment the width follows a smoothstep curve from
   one point's width to the next, so the line has no kinks at the points.
3. **Two ways to draw a stroke.** A contour whose points all have width 1 is stroked with
   `lineWidth` as before (no cost for existing drawings). Otherwise core computes its outline
   (`strokeOutline`): samples along the curve, offset to both sides by half the width, round
   caps on open lines; a closed contour gives an outer and a reversed inner loop. The renderer
   fills the polygons with the stroke color using the nonzero rule, and caches them per contour
   object, so non-animated shapes are not recomputed.
4. **Brushes follow the width.** Brush stamp size and scatter are multiplied by the width at
   the stamp's position.
5. **Pressure only from pens.** The editor event carries `pressure` only when the pointer is a
   pen; a mouse reports a constant 0.5 that would mean nothing. Pencil smooths the pressure
   over a few samples and maps it to a width of 0.25–1.75 (0.5 → 1).
6. **Width is not animated yet.** Animating line width belongs with animating styles (v1.3);
   until then the width is the same on every frame.

## Consequences

- kare 1.0 ignores `width` and shows such lines with one width; nothing else changes.
- Bones and warps move the points but do not change the width.
- Self-overlapping outlines (very thick lines on tight curves) still fill correctly because of
  the nonzero rule.
