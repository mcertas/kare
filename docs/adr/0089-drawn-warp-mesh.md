# ADR 0089 — A warp mesh drawn over the picture

- Status: Accepted
- Date: 2026-12-17
- Changed: the two tools of point 4 became one, see [ADR 0091](0091-one-warp-tool.md).

## Context

[ADR 0017](0017-smart-warp.md) gave warp layers an even grid and left out Moho's drawn mesh. A grid is fine
for a head turn, but to raise an arm in an imported picture the points need to follow the arm.

## Decision

1. **An optional `net` on the mesh** holds points (current place and the place where they were drawn) and
   the lines between them. With a `net`, the grid is not used. The grid stays in the file, so the format
   version doesn't change: older versions open the file and show the layer without the bend.
2. **Inside the mesh, triangles.** The points are triangulated (Delaunay) so that every drawn line is the
   side of a triangle; each triangle bends linearly. Lines never cross: the commands put a point at a
   crossing.
3. **Outside the mesh, lines.** Every outer line turns and stretches the space around it, and near lines
   count more. A single line through an arm bends it without flattening it, and nothing tears. Moho hides
   what is outside the mesh; kare keeps it, so a mesh may cover only a part of the picture.
4. **Two tools.** Draw Mesh places points without bending the picture (it moves the stored place, the
   current place and all keys together) and works only on frame 0. Warp Mesh bends, with keys on later
   frames. The points use the same channels as grid points, so actions, curves and copying work unchanged.
5. The first click on a layer that isn't a warp wraps it in a warp layer, in the same undo step.

## Consequences

- Pictures under a drawn mesh are split into 40 cells along the long side instead of 24, because the mesh
  follows thinner parts. A picture also bound flexibly to bones keeps 24; its painted weights belong to
  those cells.
- Bends are straight between points. Curved mesh lines, and a mesh made from the outline of the picture
  automatically, can be added later.
