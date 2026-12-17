# Raster painting

A **raster layer** holds pixels instead of shapes, like a sheet in a paint program. Use it for
rough sketches, painted backgrounds and textures, or traditional frame-by-frame animation.

## Add a raster layer

1. Under the layer list, click **More layer types** (**+ ▾**).
2. Choose **Raster layer** (1).

<img src="../images/draw-raster-add.png" alt="The More layer types menu" width="317">

The new layer covers the page, and **Paint Brush** is picked for you.

## Paint

1. Pick **Paint Brush** (**5**) (1). It paints with the line color: **Stroke** in the options
   bar.
2. Set the brush size with **Size** (2), or press **[** and **]**.
3. Drag on the canvas to paint. With a pen, a light touch draws a thin, faint line and pressing harder
   makes it thicker and darker, like a pencil.

kare steadies the line for you while you draw. For an even steadier line, raise **Smoothing** in the
options bar. To draw small details, zoom in first. **Fade** (on by default) makes light strokes fainter;
turn it off to change only the thickness.

<img src="../images/draw-raster-paint.png" alt="A stroke painted with Paint Brush on a raster layer" width="1100">

The **Brush** buttons in the options bar work here too: with Pencil, Soft Round, Chalk or a
brush of your own, the paint is stamped with that brush and its settings, like a brushed line.
See [Brushes](brushes.md). Every stroke is one undo step.

## Erase and smudge

- **Raster Eraser** (**6**) erases with the same brush as Paint Brush (round with **Plain
  line**).
- **Smudge** (**8**) drags the colors under the brush along, like a finger in wet paint.
  **Strength%** in the options bar sets how far the color is carried.

Each tool remembers its own **Size**. To give Raster Eraser or Smudge a brush of its own, pick the
tool, open the **Brushes** panel and untick **Same brush as Paint Brush**; the brush you pick then
is only for that tool.

With **Wet paint** on in the brush settings, Paint Brush picks up the colors it paints over and
mixes them into its paint; you see the mix while you paint.

## Fill areas

1. Pick **Paint Bucket** (**B**) and choose the **Fill** color.
2. Click inside an area enclosed by lines. Its pixels take the fill color.

Small gaps in the lines are closed, as set in **Close gaps**, and the fill goes a little under the
lines so their soft edges leave no white seam. Click a colored area to change its color, or
outside the lines to fill the background. **Alt+click** picks up a pixel's color as the fill
color.

## Draw frame by frame

A raster layer can hold many drawings, one after another in time. Use the **Raster** section of
the side panel:

<img src="../images/draw-raster-section.png" alt="The Raster section of the side panel" width="291">

- **New drawing** starts an empty drawing on the current frame.
- **Duplicate drawing** starts a copy of the drawing you see, to change it a little.
- **Delete drawing** removes the drawing you see.

Each drawing stays on screen until the next one. The **Drawing** row on the timeline shows where
each one starts; move, copy and delete those keys like any others. Turn on onion skin
(**Shift+O**) to see the drawings before and after.

> **Note:** A raster layer has as many pixels as the page (for example 1920 × 1080), so it looks
> soft when you zoom in a lot. It moves, turns, scales and fades like any layer, and can be bound
> to a bone, warped, masked and given effects. Lottie export leaves raster layers out.

## Related

- [Brushes](brushes.md)
- [Switch layers](../frame-by-frame/switch-layers.md)

<!-- nav -->

---

[← Grid and perspective guide](grid-and-perspective.md) · [Contents](../README.md) · [Brushes →](brushes.md)

<!-- /nav -->
