# ADR 0091 — One Warp tool for drawing and bending the mesh

- Status: Accepted
- Date: 2026-12-17

## Context

[ADR 0089](0089-drawn-warp-mesh.md) added Draw Mesh next to Warp Mesh: one tool to place the mesh on
frame 0, another to bend with it. Draw Mesh did nothing on later frames, so animating meant changing the
tool for every correction.

## Decision

1. **The two tools become one, Warp (G).** What it does follows from the frame, like the rest of kare:
   on frame 0, the setup frame, it draws and places the mesh; on later frames, and while editing an
   action, dragging a point bends the picture and adds keys.
2. **A grid has nothing to draw**, so it bends on every frame. On frame 0 that changes the resting bend,
   as before.
3. The tool also works when the picture inside the warp layer is active; it makes the warp layer active.
4. On frame 0, Shift+click selects several points of a drawn mesh, and dragging one or pressing the arrow
   keys places them together. Soft selection and box selection belong to bending.
5. A new warp layer starts empty, to be drawn (as in Moho). The grid is a choice in the side panel.
6. The tool keeps the ID `warp-mesh`, so a custom shortcut stays.

## Consequences

- The picture can't be bent on frame 0 with a drawn mesh. To start from another shape, bend it on frame 1:
  playback and export start there.
- Files don't change.
