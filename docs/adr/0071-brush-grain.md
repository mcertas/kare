# ADR 0071 — Brush grain

- Status: Accepted
- Date: 2026-12-07

## Context

The owner wants to import Photoshop and Procreate brushes. Both programs mask brush strokes with
a texture (Photoshop's Texture, Procreate's Grain), which kare's brushes (ADR on the v0.13 brush
engine: an image stamped along the stroke) could not do. Grain is the second step of the brush
plan in the roadmap, after Paint Brush learned to use brushes.

## Decision

1. **An optional `grain` in brush settings** (`BrushSettings.grain`: texture, mode, scale,
   depth, invert). It lives in the settings, so it is both a brush's default and a per-stroke
   override, like spacing or jitter. The format stays 10: older versions ignore the field and
   draw the stroke without grain, keeping the field (docs/file-format.md).
2. **Textures.** Four built-in grains (`builtin:paper`, `canvas`, `noise`, `rough`) are
   generated in `@kare/render` from seeded, periodic noise, so they tile without seams and are
   the same on every run; `@kare/core` only lists their ids and names (like built-in brushes).
   An image can also be a grain: it is stored as a document texture (shared with texture fills)
   and travels with library packages.
3. **Light parts take paint away.** Like brush images (dark and opaque = paint), the texture's
   light (or transparent) parts remove `depth` of the paint; `invert` swaps that.
4. **Two modes.** `paper`: the stroke's stamps are drawn into a scratch canvas, the texture is
   removed from it in layer coordinates, and the result is drawn as one piece; the texture stays
   still under strokes and moves with the layer, so animated layers don't make it swim.
   `stamp`: the texture is applied once to the brush image, and every stamp carries it
   (Procreate's moving grain).
5. **One drawing path.** `drawBrushStamps` is used by vector strokes, Paint Brush, the painting
   preview and the brush preview, so they match.
6. **WebGPU draws it through Canvas2D** (updated in 2.26; first it fell back to Canvas2D for the
   whole scene). A grained stroke is drawn with the same `drawBrushStamps` into an image, cached
   like text labels while the stroke and its settings stay the same, and the WebGPU renderer draws
   that image as a textured quad in the layer's place.

## Consequences

- Grained strokes draw a little slower in Canvas2D (one scratch canvas per stroke).
- Paper grain is anchored in layer coordinates; scaling the layer scales the texture with it.
- Stamp grain is barely visible with very small spacing, as stamps overlap and fill each other's
  gaps; with full depth it gives streaks along the stroke.
