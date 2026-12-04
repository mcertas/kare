# ADR 0051 — WebGPU renderer

- Status: Accepted
- Date: 2026-11-24 (part 1 and part 2)

## Context

kare drew everything with Canvas2D. A benchmark (`packages/app/bench.html`, see
`docs/performance.md`) showed that the animation math (`evaluate`) and ordinary shapes are fast,
but some drawing was far too slow for playback:

- **Brush strokes:** 100 animated pencil strokes are about 35,000 stamps. Canvas2D pays a fixed
  cost per `drawImage` call: 140 ms per frame, 6 FPS.
- **Bent images:** every warped image is cut into about 1,150 triangles, each drawn with its own
  clip and transform: 40 ms per frame for 12 images, 19 FPS.
- **Onion skin** on 500 shapes dropped frames (43 FPS), and in WebKit layer effects ran at 4 FPS
  (its Canvas2D has no filters, so blur was missing too).

All of this is cheap for a graphics card. WebGPU is the browser's modern GPU interface and is
available in current Chrome, Edge and Safari; the `Renderer` interface (ADR 0001) already
separated drawing from the core. Phones and tablets, the next targets on the roadmap, have
weaker processors, which makes GPU drawing more important there.

## Decision

1. **A second renderer, `createWebGPURenderer`** (`packages/render/src/webgpu/`), implementing the
   same `Renderer` interface. Each frame the resolved scene is turned into a draw list:
   - **Fills: stencil, then cover.** Each contour is flattened to a polygon in device pixels
     (tolerance 0.2 px) and drawn as a triangle fan into the stencil buffer (increment/decrement
     for nonzero, invert for even-odd); a quad then paints where the stencil is set and clears it.
     This reproduces Canvas2D's fill rules exactly, holes included.
   - **Strokes** become triangles on the CPU (segment quads, round joins and caps, in layer space so
     non-uniform scaling matches Canvas2D) and use the same stencil step as a union, so
     overlapping triangles don't darken semi-transparent lines. Variable-width strokes use the
     core's `strokeOutline` polygons.
   - **Paint:** solid colours, linear and radial gradients (stops interpolated in premultiplied
     colour, like Canvas2D) and texture fills are computed per pixel from a paint record.
   - **Brush stamps** are instanced quads; the brush tip is a texture with mipmaps, and tinting
     (opacity × darkness) happens in the shader instead of a tinted copy per colour.
   - **Images and bent images** are textured triangles; the warp grid needs no seam padding.
   - **Anti-aliasing** is 4× multisampling. Colours are blended in sRGB values, as Canvas2D does.
2. **Isolation, as in Canvas2D (part 2).** The draw list has `push`, `pop` and `composite` steps.
   A layer that Canvas2D draws on its own scratch canvas (blend mode, shadow, blur, a container
   whose opacity is below 1) is drawn into an offscreen multisampled target, resolved, and then
   composited onto the target below:
   - **Blur** is a separable Gaussian in two passes (σ = the CSS `blur()` radius; at most 48
     samples a side, spaced further apart for large radii). Outside the canvas counts as
     transparent, like the Canvas2D filter.
   - **Shadow** blurs the layer's (already blurred) alpha with σ = shadowBlur ⁄ 2, the Canvas2D
     definition, then draws it offset and coloured under the layer.
   - **Blend modes** read a copy of the target below and apply the W3C compositing formulas
     (multiply, screen, overlay, darken, lighten; add is a clamped sum), shadow first, then the
     layer, both with the layer's opacity.
   - **Masks and patch layers** use a second offscreen target holding the mask area (all closed,
     filled contours of the mask subtree in one nonzero fill); the content is multiplied by its
     alpha. This is the same result as Canvas2D's anti-aliased `clip()`.
   - **Motion blur** draws the earlier frames' copies of the layer as isolated, fading ghosts,
     exactly in Canvas2D's order.
3. **Text and notes** are drawn by Canvas2D (the same `drawText` and `drawNote` code) into a small
   image of their box at the current scale, rounded up to quarter-octave steps so zooming doesn't
   redraw them every frame, and shown as a textured quad. Images are cached (up to 96) and
   recreated when the text, reveal or colour changes.
4. **Onion skin** draws the ghost scenes first, tinted and faded, with the same rules as Canvas2D
   (no effects in ghosts).
5. **A hybrid renderer** (`createHybridRenderer`) used by the editor: the scene is drawn by WebGPU
   on a canvas underneath, and the editor overlay (points, bones, grid, selection) is drawn by
   Canvas2D on a transparent canvas on top, so the overlay code is not duplicated. When WebGPU is
   missing, switched off (**View → Toggle GPU Drawing (WebGPU)**), its device is lost or a frame
   fails, Canvas2D draws the whole frame. The performance stats show which renderer drew the
   last frame and why.
6. **Export and the player stay on Canvas2D** for now, so exported files look the same on every
   machine.

## Consequences

- Every benchmark scene plays at the display rate with WebGPU (Chrome, Windows 10): 100 brush
  strokes went from 138 ms to 9 ms per frame, 12 bent images from 40 ms to 1 ms, onion skin on
  500 shapes from 43 to 60 FPS.
- Ordinary shapes cost a little more JavaScript time than Canvas2D (geometry is built on the CPU
  each frame: 5.7 ms vs 2.1 ms for 2000 shapes) but still play at the display rate. Caching the
  geometry of shapes that don't move is a possible later improvement.
- Output differs from Canvas2D only at anti-aliased edges: on the eleven benchmark scenes under
  0.2 % of pixels differ by more than 32 levels, text 0.6 % (`e2e/webgpu.spec.ts` checks this).
  **Update (2026-12-04):** the share of differing pixels grows with the number of edges (4×
  MSAA gives 5 coverage levels, Canvas2D exact coverage): 0.9 % for 500 shapes, 1.06 % for the
  1000-shape `large` scene, so the 1 % limit failed without anything being wrong (99 % of
  those pixels lie on an edge). The test now allows 1.5 % there and checks differences **off
  edges** instead (pixels whose four neighbours match them in both images): at most 0.0043 % on
  the scenes, limit 0.01 %. A wrongly colored shape gives 0.18 %, a layer of 50 missing shapes
  0.01 %; the mean difference alone missed the first.
- Blur and shadows work in Safari too once it has WebGPU, although its Canvas2D has no filters.
- Each isolated layer needs canvas-sized offscreen textures (reused within and across frames).
- Two canvases are stacked in the editor; pointer events go to the top one as before. The WebGPU
  canvas remembers which renderer configured it, so a renderer that is being replaced can't
  unconfigure its successor's context.
- `@webgpu/types` (BSD-3-Clause) is a development dependency for the type definitions.
