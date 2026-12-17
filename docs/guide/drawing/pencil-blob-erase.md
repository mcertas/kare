# Draw freehand

**Pencil** draws lines that follow your hand, **Blob** paints filled shapes like a marker, and
**Erase** cuts parts away. All three make ordinary vector shapes that you can edit point by point
afterwards.

## Draw with Pencil

1. Pick **Pencil** (**P**).
2. Drag on the canvas. When you let go, the line becomes a smooth curve.
3. To close and fill a shape, end where you started.

<img src="../images/draw-pencil.png" alt="An open line and a closed shape drawn with Pencil" width="1100">

kare cleans up the line for you:

- Where your hand turns sharply (a V, a zigzag, a corner), the line keeps a sharp corner.
- The tiny hooks a pen makes when it touches down or lifts off are trimmed.
- Unneeded points are removed. To remove more, click the shape with **Simplify** (**K**).

Press **Esc** while drawing to cancel the line.

## Set up a pen or tablet

With a pen tablet or a stylus (Apple Pencil, Surface Pen, S Pen…), **Pencil** and **Paint Brush**
follow the pen closely. Their pen settings are in the options bar:

- **Pressure** sets how pressure changes the line width: **Soft** (a light touch already draws a
  thick line), **Medium** (even) or **Firm** (press harder for a thick line).
- **Tilt** (on by default): tilting the pen far over makes the line wider, like shading with the
  side of a pencil. Turn it off if your line gets wider when you don't want it to.
- **Smoothing** (0–100) steadies the line: it follows the pointer as if pulled on a string, so a
  shaky hand still draws smooth strokes. The higher the number, the longer the string. It works
  with a mouse too; 0 turns it off.

- **Fade** (Paint Brush only, on by default): a light touch makes the line fainter too.

These settings are kept in the browser and apply to both tools. A mouse always draws one width.

The pen works anywhere on the canvas:

- **Palm rejection:** once kare has seen your pen, touching the screen with a finger or your
  wrist doesn't draw; fingers pan, zoom and tap to undo instead. Reload the page to draw with
  your fingers again.
- **Eraser end:** turn the pen around and erase with its back end. While it touches, kare
  switches to **Erase** (or **Raster Eraser** on a raster layer) and switches back when you lift
  it.
- **Pen button:** drag with the side button held to pan the canvas.

## Paint shapes with Blob

1. Pick **Blob** (**O**) and choose a fill color in the options bar.
2. Drag to paint. Each stroke becomes a filled shape in the fill color, without a line.
3. Painting over a shape of the same color that has no line merges into it, so you can build up
   a shape like with a marker.

Set the brush size with **Size** in the options bar, or press **[** and **]**.

<img src="../images/draw-blob.png" alt="A Blob stroke below a Pencil line" width="1012">

## Erase parts of shapes

1. Pick **Erase** (**X**).
2. Drag over shapes. Filled areas are cut away, and lines are split where you erase.

When you cut a shape into pieces, each piece becomes a shape of its own: pick **Select** (**V**), click a
piece and move it without the others.

<img src="../images/draw-erase.png" alt="A closed shape cut in two with Erase" width="1012">

The new edges along the cut get the shape's line; hide them with **Hide Edge** if you don't want
them (see [Line styles](line-styles.md)). Set the eraser size with **Size** in the
options bar, or press **[** and **]**.

## Related

- [Drawing basics](drawing-basics.md)
- [Points and curves](points-and-curves.md)
- [Raster painting](raster-painting.md)

<!-- nav -->

---

[← Drawing basics](drawing-basics.md) · [Contents](../README.md) · [Select and move →](select-and-move.md)

<!-- /nav -->
