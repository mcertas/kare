# ADR 0020 — Blob, Erase and edge tools

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.1 adds Moho's Blob brush, an eraser, and the Hide Edge / Delete Edge tools. They must be
separate tools in the toolbar (the user's choice, like Moho), and the file format stays at 8
(ADR 0018).

## Decision

1. **Shapes are joined and cut as polygons.** Blob and Erase turn the brush path into its
   outline (the same `strokeOutline` as variable-width lines, with the brush size as width),
   flatten the affected shapes into polygons (auto handles resolved, straight segments
   sampled too), and use polygon-clipping (MIT) for union and difference. The result is
   simplified and turned back into points: sharp turns (over 50°) become corner points, the
   rest auto (smooth) points. Only shapes the brush touches are rebuilt; the others stay the
   same objects.
2. **Blob merges like Moho.** A blob stroke merges with shapes of the same fill color that have
   no line and no brush; the merged shape takes the place of the topmost of them. Blob shapes
   use the even-odd fill rule so holes from the union are kept.
3. **Erase cuts areas and lines.** For shapes with a fill, the closed contours are replaced by
   the difference of their area and the eraser; open contours (and contours of shapes without a
   fill) are cut as lines into the pieces outside the eraser. A shape with nothing left is
   deleted. The new edges along the cut keep the shape's line; Hide Edge can hide them.
4. **Rebuilt points get new IDs.** Channels of points that disappear are deleted; variable widths
   on rebuilt contours are not kept.
5. **Hidden edges are stored by point ID** (`Contour.hiddenEdges`): the ID of the point that
   starts the segment. IDs survive inserting and deleting other points; copy/paste remaps them.
   For stroking, a contour with hidden edges is split into open runs of visible segments
   (`strokeRuns`, cached per contour); the fill always uses the whole contour.
6. **Delete Edge reshapes the contour.** A closed contour opens at the deleted segment (its
   points rotate so the segment's end becomes the start); an open contour splits in two, and a
   piece shorter than two points is dropped.

## Consequences

- Blob and Erase work on the stored geometry of the active layer; on a layer bent by bones or
  a warp, they use the layer's own (unbent) coordinates.
- Curves of a shape touched by Blob or Erase are re-fitted and may change slightly.
- kare 1.0 ignores `hiddenEdges` and strokes every segment.
