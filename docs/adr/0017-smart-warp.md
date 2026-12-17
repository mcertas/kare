# ADR 0017 — Smart Warp (warp layer)

- Status: Accepted
- Date: 2026-11-04

## Context

v0.14 brings Moho's Smart Warp for deformations that are hard to do with bones, such as a head
turn: a mesh that bends the child layers, and driving the mesh with a smart bone / dial.
Acceptance criterion: a 3-pose (left/center/right) head turn must work smoothly with a single
dial.

## Decision

1. **The warp layer is a separate container layer type** (`type: "warp"`): it carries child
   layers like a group, and additionally a mesh (`mesh`). The warp is applied to everything
   under the warp layer; there is no separate "which layer it affects" binding (dragging the
   layer inside is enough).
2. **Regular rest mesh.** The rest pose is a rectangle with `cols × rows` cells; only the
   stored/animated positions of the corners are kept. Which cell a point is in is computed
   directly (no search). A free-form mesh (the net drawn in Moho) is not available for now
   (added later: [ADR 0089](0089-drawn-warp-mesh.md)).
3. **The mesh points use point channels.** The corners' IDs are in the same ID space as shape
   points and are animated with `animation.points` channels. This way key, interpolation,
   curve editor, copy/paste, and especially **actions** (ADR 0015) work on the mesh without
   extra code: a warp driven by a dial means playing the mesh in an action.
4. **Catmull-Rom bicubic interpolation.** The corners' differences from rest (displacements)
   are interpolated with bicubic Catmull-Rom. The warp and its slope are continuous at cell
   boundaries (bilinear interpolation would break curves at the boundary); linear warps
   (shifting, shearing, scaling) are preserved exactly. Neighboring corners outside the mesh
   are extended linearly from the edge; points outside the mesh take the displacement of the
   nearest edge, so the drawing does not tear. Catmull-Rom may slightly overshoot between two
   moved corners; this was accepted.
5. **The warp is applied to points and stored as a local affine matrix.** For each point, the
   bone transform and the local affine approximation of the warp at that point (the matrix
   that moves the point to the fully warped position and whose linear part is the derivative)
   are combined into a single matrix and written into `ResolvedVectorLayer.pointDeforms`. The
   handles rotate with the derivative; existing tools such as point dragging work unchanged
   because they convert the visible position to the stored one with the inverse of this
   matrix. Order: animation and action difference, bones, then warps from the innermost to the
   outermost.
6. **Images are warped with triangles.** For an image layer with a warp on top, `evaluate`
   divides the image's area into a regular mesh of 24 cells along the long edge and moves the
   corners with the same warp (`ResolvedImageLayer.mesh`). The renderer draws each cell as two
   triangles: in each triangle, an affine transform that moves the source to the destination,
   clipping with the destination triangle, and only the part of the image that contains the
   cell. So that seams are not visible, the clipping triangle is enlarged slightly by more than
   half a pixel. The renderer does not know about the warp; it sees only the resolved mesh.
7. **Rebuilding the mesh deletes the keys.** Changing the cell count or fitting the mesh to
   the content produces new points (new IDs). The stored positions of the new points are taken
   from the stored warp of the old mesh (the setup pose is preserved); the channels of the old
   points are deleted from the main animation and the actions. This simple rule was chosen
   instead of resampling the keys onto the new mesh; the UI asks first.
8. **Soft selection is in the tool.** The influence radius is the tool's own state (screen
   pixels, `[` / `]`), and is not written to the document.

## Consequences

- File format 8 (migration 7 → 8 does not change the structure).
- Since the player and export use `evaluate`, they show the warp without extra code.
- The warp moves only points: shapes with few points are less affected by the mesh's interior
  points (the same in Moho). Detailed drawings naturally warp well.
- The interpolation of the mesh corners is prepared in advance in a padded (edge-extended)
  array; for 500 shapes (4000 points) inside a warp the `evaluate` median is ≈ 3.7 ms.
- Everywhere that lists a layer's points (deleting, copying, ID checking, the timeline) uses
  `layerPointIds`; the mesh points are thus included automatically.
