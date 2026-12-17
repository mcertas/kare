# Drawing basics

Drawings in kare are **vector shapes**: points joined by curves, with a **fill** inside and a
**stroke** (line) along the edge. Because they are made of points, you can reshape, recolor and
animate them at any time without losing quality.

Shapes live on **vector layers**. The vector drawing tools work only on a vector layer; when
another kind of layer is active, the options bar tells you so. To paint pixels instead, use a
[raster layer](raster-painting.md).

## The drawing tools

| Tool                       | Shortcut | Use it to                                      |
| -------------------------- | -------- | ---------------------------------------------- |
| **Add Point**              | A        | Click points one by one to build a shape       |
| **Pencil**                 | P        | Draw freehand; the line becomes a smooth curve |
| **Blob**                   | O        | Paint filled shapes with a round brush         |
| **Erase**                  | X        | Cut away parts of shapes and lines             |
| **Rectangle**, **Ellipse** | R, E     | Draw boxes and ovals                           |
| **Triangle**, **Polygon**  | Z, Y     | Draw triangles and regular polygons            |
| **Text**                   | F        | Add text                                       |
| **Paint Bucket**           | B        | Color shapes and fill areas enclosed by lines  |
| **Gradient**               | U        | Set the direction of a gradient fill           |

New shapes get the current **Fill**, **Stroke**, **Width** and **Brush** shown in the options
bar. See [Fill and stroke](fill-and-stroke.md).

## Draw a shape point by point

1. Pick **Add Point** (**A**).
2. Click on the canvas to place the first point, then keep clicking to add more. A preview line
   shows where the next segment goes.
   - **Click** for a sharp corner.
   - **Click and drag** for a smooth one. Two handles come out of the point: drag in the direction the
     line should run. The farther you drag, the rounder the curve.
3. Click the first point again to close the shape. It is filled with the current fill color.
   To leave the shape open (a line), press **Esc** instead. Drag while you close it to round the first
   point too.

<img src="../images/draw-add-point.png" alt="Adding points one by one with Add Point" width="1100">

<img src="../images/draw-add-curve.png" alt="Dragging with Add Point pulls two handles out of the new point" width="1100">

While you drag, hold **Shift** to turn the handles in 45° steps, or **Alt** to pull only the handle of
the next line: the line arrives smoothly and leaves at an angle. Drag a point that is already there to
move it.

To add a point to an existing line, click on the line with **Add Point**. The new point is
inserted there without changing the shape.

> **Tip:** To change a curve after drawing it, drag its handles with the **Curve** tool (**C**). To
> round corners without handles, select them and click **Smooth** in the **Points** section of the side
> panel. See [Points and curves](points-and-curves.md).

## Draw rectangles, ellipses and polygons

1. Pick **Shapes** on the toolbar, then the kind of shape in the options bar: **Rectangle** (**R**),
   **Ellipse** (**E**), **Triangle** (**Z**) or **Polygon** (**Y**). The letters pick them directly.
2. Drag on the canvas. The shape fills the box you drag.
   - Hold **Shift** for a square, a circle, or a shape as wide as it is tall.
   - Hold **Alt** to draw from the center out.
3. For **Polygon**, set the number of corners with **Sides** (1) in the options bar: 5 for a
   pentagon, 6 for a hexagon, up to 32.

<img src="../images/draw-shapes.png" alt="A rectangle, an ellipse, a triangle and a pentagon" width="1100">

A new rectangle or ellipse comes with its points selected, so you can move or color it right away.

## Add text

1. Pick **Text** (**F**) and click on the canvas where the text should start.
2. Type. **Shift+Enter** starts a new line; **Enter** or **Esc** finishes.
3. Click a text with the Text tool to edit it again.

The text's font, size and color, and **Reveal** (letters appear one by one like a typewriter),
are in the text layer's **Text** section in the side panel.

## Related

- [Draw freehand](pencil-blob-erase.md)
- [Select and move](select-and-move.md)
- [Fill and stroke](fill-and-stroke.md)

<!-- nav -->

---

[← Tablet and touch](../workspace/tablet-and-touch.md) · [Contents](../README.md) · [Draw freehand →](pencil-blob-erase.md)

<!-- /nav -->
