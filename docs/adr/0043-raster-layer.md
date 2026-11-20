# ADR 0043 — Raster layer and file format 9

- Status: Accepted
- Date: 2026-11-20

## Context

kare 2.0 collects the changes that kare 1.x readers could not ignore (ADR 0018). The first is a
layer of pixels: animators sketch, paint backgrounds and animate frame by frame on bitmaps, which
vector shapes do not replace. A new layer type is a breaking change, so it bumps the file
format to 9.

## Decision

1. **`RasterLayer` is a new layer type** (`type: "raster"`) with a size in whole pixels
   (the page size when created, at most 8192) and a list of drawings, each a PNG data URL
   (`""` = empty). Its coordinates are its pixels, like an image layer's, and it is centered on
   the page the same way new vector layers are.
2. **Frame by frame like a switch layer.** The drawing shown on a frame is the value of the
   layer's `animation.switches` channel (a drawing ID, `"step"` keys); without a channel,
   `current`. Reusing the switch channel gives raster layers the timeline row, key editing,
   copy and paste and layer time without new channel kinds. Drawing IDs are unique within the
   layer, so a copied layer keeps them and its channel needs no remapping; in a `.kare`
   package each drawing is stored as `assets/<layerId>-<drawingId>.png`.
3. **Evaluation resolves a raster layer as an image** (`kind: "image"`, with `drawingId`):
   the renderer, warps, effects, masks, the player and the exporters draw it with the existing
   image code. Lottie export leaves it out with a note.
4. **Pixels are computed in the app, not in core.** Core and tools stay DOM-free: the Paint
   Brush and Raster Eraser tools collect a stroke in layer pixels (with pen pressure) and hand
   it to the editor's `RasterPainter`, supplied by the app. It opens the drawing on an offscreen
   canvas, stamps round dabs along the stroke (`destination-out` for the eraser) and returns a
   PNG. The editor then runs one command, `paintRaster`, that stores the new image; undo puts
   the old one back. While dragging, the overlay shows the stroke with its width and color.
5. **Format 9.** `FORMAT_VERSION` is 9 and the migration 8 → 9 only bumps the version. kare 1.x
   refuses format 9 files. The format 9 sample file for the fixture tests is written by the
   v2.0.0 release (ADR 0018), so until then the test checks samples up to format 8.

## Consequences

- Every stroke stores a full PNG of the drawing in the undo history and the autosave; fine for
  page-sized drawings, but long painting sessions use more memory than vector drawing.
- Raster layers have the page's resolution and look soft when zoomed in far.
- Shortcut letters are all taken, so the raster tools use 5 and 6.
