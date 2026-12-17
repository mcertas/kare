# Gradients and textures

Besides a solid color, a shape can be filled with a **gradient** (colors that blend into each
other) or a **texture** (a repeating picture).

## Fill a shape with a gradient

1. Select the shape with **Select** (**V**).
2. Click the **Fill** box in the options bar and choose the **Linear** tab (colors blend along a
   line) or the **Radial** tab (colors blend from the center outward).
3. Edit the colors on the strip at the top:
   - Click a **stop** (a small square below the strip) to choose its color in the picker below.
   - Drag a stop to move it.
   - Click on the strip to add a stop.
   - Drag a stop away from the strip to remove it (at least two stay).

<img src="../images/draw-gradient-fill.png" alt="The Linear tab of the fill picker" width="276">

## Set the direction with the Gradient tool

1. Pick **Gradient** (**U**).
2. Drag across the shape from where the first color should start to where the last should end.
   For a radial gradient, drag from the center outward.
3. Drag the round ends of the line later to adjust it. Hold **Shift** for 15° steps.
4. Choose **Linear** or **Radial** in the options bar, and click the **Fill** box next to them to edit the
   colors.

<img src="../images/draw-gradient.png" alt="A rectangle with a linear gradient set with the Gradient tool" width="1100">

A shape without a gradient gets one from its fill color to white when you drag on it.

## Fill a shape with a texture

1. Select the shape, click the **Fill** box and choose the **Texture** tab.
2. Click **Import image…** and choose a picture (PNG, JPEG, WebP or GIF). Large images are scaled
   down to 1024 pixels. The picture is saved inside the project.
3. Pick it in the list and adjust it:
   - **Scale %** — the size of the picture.
   - **Angle °** — turns the picture.
   - **Move X** and **Move Y** — slide the picture inside the shape.

> **Note:** Gradients and textures move with the layer, but they are not animated. A solid fill
> color can be animated with keys.

## Related

- [Fill and stroke](fill-and-stroke.md)
- [Color palette](color-palette.md)

<!-- nav -->

---

[← Color palette](color-palette.md) · [Contents](../README.md) · [Line styles →](line-styles.md)

<!-- /nav -->
