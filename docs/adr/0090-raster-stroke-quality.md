# ADR 0090 — How raster strokes are smoothed and drawn

- Status: Accepted
- Date: 2026-12-17

## Context

Paint Brush joined the raw pointer positions with straight lines and stamped overlapping circles. Every
tremor and every step between screen pixels went into the picture, fast curves became polygons and the
edges were jagged. Pen pressure changed only the thickness. After each stroke the layer was empty for a
moment, until the new picture was decoded. The user compared it with the pencil of SketchBook.

## Decision

1. **Smoothing is always on and measured in screen pixels.** The samples are joined by a centripetal
   Catmull-Rom curve, resampled every 2 pixels and filtered along the line with 2G − G² (G is a Gaussian
   average of 10 pixels). This removes short waves without shrinking small loops. The ends stay where
   they were drawn, and sharp corners split the stroke. **Smoothing** in the options bar is still there
   for a steadier hand.
2. **Plain strokes are computed, not stamped.** The coverage of each pixel comes from its distance to the
   middle of the stroke, with a soft edge, and takes the highest value instead of adding up: a stroke
   crossing itself doesn't get darker. Lines thinner than a pixel get fainter. Textured brushes keep their
   stamps, on the smoothed line.
3. **A light touch is fainter as well as thinner** for Paint Brush. The **Fade** option turns this off. The
   eraser always erases fully. A mouse has no pressure and draws one width.
4. The preview uses the same computation as the result, and stays on screen until the picture is ready.
   The painter also hands its decoded picture to the renderer.
5. Strokes are painted one after another, each on the result of the one before.
6. The default size of Paint Brush is 5 pixels instead of 8.

## Consequences

- Raster Eraser and Smudge follow the smoothed line too. Pencil on vector layers has its own smoothing.
- Very small writing drawn while zoomed out loses detail; zoom in to draw it.
- The preview of brushes wider than 80 screen pixels is computed at a smaller size.
