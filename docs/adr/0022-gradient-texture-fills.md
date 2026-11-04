# ADR 0022 — Gradient and texture fills

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.3 adds gradient and texture fills (Moho's gradient and image fills). The file format
stays at 8 (ADR 0018), so kare 1.0–1.2 must still open such files and show something sensible.

## Decision

1. **New optional style fields next to `fill`.** `fillGradient` (linear or radial, `from`/`to`
   in layer coordinates, at least two stops) and `fillTexture` (`textureId`, `scale`, `angle`).
   `fill` keeps its meaning: `null` means no fill at all; otherwise it is the fallback color
   older versions draw. The UI sets `fill` to the first stop's color when a shape without a
   fill gets a gradient. Precedence when drawing: texture (once its image is loaded), gradient,
   solid color.
2. **Textures are document assets.** `KareDocument.textures` holds the images like imported
   brushes: data URLs in JSON, `assets/<id>.png` in `.kare` packages. Large images are scaled
   down to 1024 pixels when imported. `ResolvedScene.textures` gives the renderer their sources;
   `prepare` waits for them before exporting.
3. **Canvas does the painting.** The renderer turns a gradient into `createLinearGradient` /
   `createRadialGradient` and a texture into a repeating pattern with a scale and rotation
   matrix, in the layer's coordinate space (the context already has the layer's transform), so
   fills move, rotate and scale with the layer. Bones and warps bend the shape's points but not
   the fill.
4. **Fills are not animated.** Gradients and textures are stored values; only the solid fill
   color has a channel (ADR 0021). Animating gradient stops can come later.
5. **Editing:** the Fill box gets Solid / Linear / Radial / Texture tabs for selected shapes
   (new shapes only take a solid color). The direction is set on the canvas with a separate
   **Gradient (U)** tool, in line with keeping canvas operations as tools.

## Consequences

- kare 1.0–1.2 ignore the new fields and draw `fill` as a solid color.
- Onion skin tints every fill with its single color, as before.
