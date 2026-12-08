# Fill and stroke

Every shape has a **fill** (the color inside) and a **stroke** (the line along its edge). You set
them in the options bar: **Fill**, **Stroke**, **Width** (the line's thickness) and **Brush**
(how the line is drawn).

- With a drawing tool, the options bar shows the colors of the **next** shapes you draw.
- With **Select** or **Lasso**, it shows the colors of the **selected** shapes (the bar says how
  many), and changing them changes those shapes.

## Choose a color

1. Click the **Fill** or **Stroke** box in the options bar. The color picker opens.
2. Pick a color:
   - **Solid** (1) is a single color. The other tabs make a gradient or a texture fill (see
     [Gradients and textures](gradients-and-textures.md)).
   - Drag in the large square to choose how strong and how light the color is, and drag in the
     rainbow bar (2) to choose the hue.
   - Type a color code such as `#e8484a` in the code field (3) and press **Enter**.
   - Click the dropper (4) and then anywhere on the screen to pick a color from there (Chrome
     and Edge).
   - Click **None** (5) for no fill or no line.
3. Press **Esc** or click elsewhere to close the picker.

<img src="../images/draw-color-picker.png" alt="The color picker" width="342">

The change shows live while you drag, and one drag is one undo step. The row of small boxes holds
your recent colors; the **+** button adds the color to the [color palette](color-palette.md),
whose colors appear at the top of the picker.

A click on the canvas while the picker is open only closes it; it doesn't draw.

## Set the line width

Type the width in **Width**, or drag up and down in the field. To make a line thicker in some
places and thinner in others, use **Line Width** (see [Line styles](line-styles.md)).

## Color shapes with the Paint Bucket

1. Pick **Paint Bucket** (**B**) and choose the colors in the options bar.
2. Do one of the following:
   - Click inside a shape to give it the fill color.
   - Click a line, or hold **Shift** and click, to give it the stroke color.
   - **Alt+click** a shape to pick up its colors.

## Fill an area enclosed by lines

Lines drawn with Pencil often cross each other or almost meet without forming one closed shape.
The Paint Bucket can still fill the area between them.

1. Pick **Paint Bucket** (**B**) and choose the **Fill** color (1).
2. Choose how large a gap may be closed with **Close gaps** (2): **Off**, **Small**, **Medium**
   or **Large**.
3. Click inside the area (3).

<img src="../images/draw-bucket.png" alt="An area between four crossing lines filled with the Paint Bucket" width="1100">

A new shape in the fill color, without a line, fills the area. It is placed under the lines
around it, so they stay on top.

- The gap size is measured on the screen: zoom in to close only tiny gaps, or out to bridge wider
  ones.
- If the fill would run out of an open area, nothing is filled, and a message tells you to close
  the gap or choose a larger size.
- Shapes inside the area (an eye inside a face) are left out as holes.

## Related

- [Color palette](color-palette.md)
- [Gradients and textures](gradients-and-textures.md)
- [Brushes](brushes.md)

<!-- nav -->

---

[← Points and curves](points-and-curves.md) · [Contents](../README.md) · [Color palette →](color-palette.md)

<!-- /nav -->
