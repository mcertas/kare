# Brush library and import

Besides its built-in brushes, kare comes with a library of free brushes, makes brushes from your
own images, and imports Photoshop and Procreate brushes. Brushes you add are saved inside the
project file, so they come along when you open the file on another computer.

## Use the brush library

1. Open the **Brushes** panel: click **Brushes…** in the options bar, or choose **Window →
   Brushes…**.
2. In **Brush library**, click a brush. Each one shows its name and a short stroke drawn with it.

<img src="../images/draw-brush-library.png" alt="The brush library" width="394">

The brush is added to the project (with its grain, if it has one) and selected. It then appears
under **Loaded brushes**, and the library marks it **In project**.

The library has 10 brushes: **Basic Sketch**, **Fuzzy Ink**, **Teardrop Ink**, **Velvet** and
**Graphite Ink** are Catherine's inking and sketching brushes; **Cloud**, **Charcoal**,
**Scratch**, **Sparkle** and **Splatter** are made from Kenney's particle images. All of them are
public domain (CC0), so you can use what you make with them any way you like.

## Make a brush from an image

1. Open the **Brushes** panel.
2. Click **Load brush from image…** and choose a PNG, WebP, GIF or JPEG. A black shape on a
   transparent background works best. Images larger than 256 pixels are scaled down.
3. The new brush is selected, and its settings open in the panel.

With **Tint with stroke color** on, the dark, opaque parts of the image take the stroke color and
the light or transparent parts disappear. With it off, the image is stamped in its own colors.

You can also drop an image file on the **Brushes** panel to make a brush from it.

## Import Photoshop and Procreate brushes

1. Choose **File → Import → Brushes…**, or click **Import brushes (.abr, .brush, .brushset)…** in the
   **Brushes** panel.
2. Choose a Photoshop brush file (`.abr`), a Procreate brush (`.brush`) or a Procreate brush set
   (`.brushset`). You can also drop the file anywhere on kare.
3. If the file has more than one brush, a list shows each brush's tip. Untick the ones you don't
   want and click **Import**.

The brushes are added to **Loaded brushes** and the first one is selected.

### What comes along

- **From Photoshop:** the tip with its angle, roundness and flip; spacing; size, angle and opacity
  jitter; scatter; the texture (as **Grain**); the dual brush; and a mixer brush's wet settings.
  Bristle and erodible tips are approximated.
- **From Procreate:** the shape, the grain, spacing, jitter, scatter, rotation, size and opacity
  jitter, taper and wet mixing. A combined brush comes in as two brushes, one for each part.
  Brushes that use one of Procreate's own shapes, which aren't in the file, get a soft round tip.

Settings kare doesn't have, such as color dynamics or wet edges, are listed under each brush as
**Differs from the original**. Brush size is not imported: set it with **Width**.

## Rename and delete brushes

Select a loaded brush in the **Brushes** panel to rename it, or click **Delete brush** to remove
it. Lines that used a deleted brush become plain lines again (you can undo this).

## Related

- [Brushes](brushes.md)
- [Raster painting](raster-painting.md)

<!-- nav -->

---

[← Brushes](brushes.md) · [Contents](../README.md) · [Layers basics →](../layers/layers-basics.md)

<!-- /nav -->
