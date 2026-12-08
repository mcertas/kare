# Brushes

By default a line is a plain stroke. With a **brush**, kare stamps a small brush image along the
line instead, for a pencil, ink, chalk or painted look. Brushes work on vector lines and with
**Paint Brush** on raster layers. The fill of a shape doesn't change.

## Choose a brush

1. Select the shapes you want to change, or select nothing to set the brush for new lines.
2. In the options bar, click a brush next to **Brush** (1):
   - **Plain line** (a short line) — a normal stroke.
   - **Soft Round**, **Pencil** and **Ink** (tapered ends), each shown by its tip.

<img src="../images/draw-brush-strokes.png" alt="Lines drawn with Plain line, Soft Round, Pencil and Ink" width="1100">

From top to bottom, the lines above use Plain line, Soft Round, Pencil and Ink. The line's
thickness is still set with **Width** (on raster layers, with **Size**). A brushed line looks the
same every time, in the editor, the player and exported videos.

## The Brushes panel

Click **Brushes…** (2) after the brush buttons, or choose **Window → Brushes…**. The **Brushes**
panel floats over the canvas and stays open while you draw.

<img src="../images/brush-dialog.png" alt="The Brushes panel with the settings of Soft Round" width="400">

- The top row shows every brush: the built-in ones (also **Chalk** and **Dots**) and, under
  **Loaded brushes**, the ones added to this project. Click one to use it.
- **Presets** are ready-made starting points: Pencil on paper, Charcoal, Dry brush, Watercolor and
  Oil paint.
- The **Brush library** has free brushes that come with kare; see
  [Brush library and import](brush-library-and-import.md).
- With many brushes, **Find a brush** filters them by name.
- The settings of the selected brush appear below, with a preview stroke.

Every change applies right away to the selected shapes (or to new lines). Editing a field is one
undo step, and **Reset settings** goes back to the brush's own settings. Tap **?** next to a
setting to read what it does.

## Brush settings

| Setting                             | What it does                                                   |
| ----------------------------------- | -------------------------------------------------------------- |
| **Spacing%**                        | The gap between stamps, as a percentage of the line width      |
| **Scatter%**                        | Moves each stamp sideways off the line                         |
| **Jitter: Angle°, Size%, Opacity%** | Random variation for every stamp                               |
| **Taper: Start%, End%**             | Makes the ends of open lines thinner                           |
| **Follow stroke direction**         | Turns each stamp along the line                                |
| **Tint with stroke color**          | Paints the brush in the stroke color                           |
| **Same on every frame**             | When off, the randomness changes every frame: a "boiling" line |

### Grain

**Grain** masks the stroke with a texture, so paper, canvas or a rough surface shows through.

- **Texture** — Paper, Canvas, Noise, Rough, or **Load…** an image of your own (it tiles).
- **Grain moves** — **On the paper** keeps the texture still under the strokes; **With each
  stamp** makes every stamp carry it.
- **Scale%** sizes the texture, **Depth%** sets how much paint the light parts take away, and
  **Invert texture** lets the dark parts take it instead. **Brightness%** and **Contrast%** fine
  tune it.

### Dual brush

**Dual brush** stamps a **Second tip** along the same line and uses it to shape the stroke, for
dry-brush, broken or torn edges. **Keep where both** leaves paint only where the second tip also
stamps; **Cut out** removes paint there. **Tip size%**, **Tip spacing%**, **Tip scatter%**, **Tip
angle°** and **Tip size jitter%** set how the second tip is stamped.

### Wet paint

**Wet paint** applies to **Paint Brush** on raster layers: the brush picks up the colors under
it. **Mix%** sets how much it picks up, **Water%** thins the paint, and **Lasts ×** makes the
paint run out after that many brush widths (0: never). Vector lines ignore it.

## Related

- [Brush library and import](brush-library-and-import.md)
- [Raster painting](raster-painting.md)
- [Fill and stroke](fill-and-stroke.md)

<!-- nav -->

---

[← Raster painting](raster-painting.md) · [Contents](../README.md) · [Brush library and import →](brush-library-and-import.md)

<!-- /nav -->
