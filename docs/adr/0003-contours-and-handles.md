# ADR 0003 — Shapes with contours and bezier handles

- Status: Accepted
- Date: 2026-10-30

## Context

v0.3 brings bezier curves, fills, and shapes with holes. In v0.2 a shape was a single array
of points. For holes, a shape must be able to fill several closed paths together.

## Decision

1. **Shape = style + contours.** `Shape { contours[], style }`, `Contour { points[], closed }`.
   The closed contours of a shape are filled as a single path using `fillRule` (same meaning
   as in SVG/Canvas). Punching a hole means combining nested shapes with `combineShapes`. The
   default rule is `evenodd`: an inner contour becomes a hole regardless of contour direction.
2. **Handles are stored relative to the point.** Moving the point moves the handles too; the
   move command does not touch the handles.
3. **The point mode determines the relationship of the handles** (`corner`, `smooth`,
   `symmetric`, `auto`). The handle editing rule lives in a single pure function
   (`withHandle`).
4. **`auto` handles are resolved inside `evaluate`.** They are not stored in the document;
   they update on their own when a neighboring point moves (and later in animation too). The
   renderer, hit-testing, and tools always use the resolved scene, so the curve that is drawn
   and the curve that is clicked are the same.
5. **Adding a point on a line also splits it with Casteljau** (`splitSegment`); the shape's
   appearance does not change.
6. **Fill hit-testing flattens the curves** (16 sub-segments per piece) and applies the fill
   rule using the winding number.

## Consequences

- Holes and multiple paths are represented with the same model later (e.g. text, boolean
  operations).
- The `nonzero` rule, which depends on contour direction, is also supported but is not
  offered to the user by default.
- Fill hit-testing uses an approximate polygon; clicks very close to an edge may differ from
  the drawing by less than a pixel. Stroke hit-testing, on the other hand, uses the curve
  itself.
