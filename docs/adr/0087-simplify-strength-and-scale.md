# ADR 0087 — Strength for Simplify, and a Scale tool

- Status: Accepted
- Date: 2026-12-17

## Context

Simplify had a hidden strength: only **[** and **]** changed it and nothing showed it. It was measured
in screen pixels, so the result depended on the zoom, and clicking again at the same zoom did nothing
although the hint said it would simplify more. The toolbar had Move and Rotate but no Scale: resizing
a shape inside a layer wasn't possible, only resizing the whole layer.

## Decision

1. **Strength is 0–100 and relative to the size of the shape.** The line may move away by up to 15% of
   the shape's diagonal at 100, growing slowly at low values. The same strength gives the same result
   at any zoom and for small and large copies of a drawing.
2. **Strength is adjusted after the click.** The tool remembers the document from before the click and
   computes every new strength from it, so lowering the value brings points back. All of it is one undo
   step. Any other change to the document, another tool or another layer ends this.
3. A thin closed shape that would collapse is simplified less instead of not at all.
4. **Scale works like Rotate:** the selected points around their center, or the active layer around its
   pivot when nothing is selected. Corners keep the proportions, sides change one direction, and Alt
   keeps the opposite side in place. It doesn't flip; that has its own command. Line width stays the
   same for points, as with moving them.
5. **Curve handles follow.** Rotate and Scale transform the handles of points curved by hand. Handles
   aren't animated in the file format, so on a frame where the positions are written to keys they stay,
   and kare says so and suggests transforming the layer.
6. **Gradients follow a whole shape** that is moved, rotated or scaled (a texture follows when moved),
   unless the shape is bent by bones or the positions go to keys.
7. Scale has no default shortcut: every letter and digit is taken. One can be set under
   Help → Keyboard Shortcuts.

## Consequences

- Transform Layer moved next to Scale in the toolbar; Pivot is next to Warp Mesh.
- Animating the size of a round shape is done on the layer. Keys for handles would need a new file
  format version.
