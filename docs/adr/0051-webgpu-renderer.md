# ADR 0051 — WebGPU renderer

- Status: Accepted (part 1 of 2)
- Date: 2026-11-24

## Context

kare drew everything with Canvas2D. A benchmark (`packages/app/bench.html`, see
`docs/performance.md`) showed that the animation math (`evaluate`) and ordinary shapes are fast,
but two kinds of drawing were far too slow for playback:

- **Brush strokes:** 100 animated pencil strokes are about 35,000 stamps. Canvas2D pays a fixed
  cost per `drawImage` call: 140 ms per frame, 6 FPS.
- **Bent images:** every warped image is cut into about 1,150 triangles, each drawn with its own
  clip and transform: 40 ms per frame for 12 images, 19 FPS.

Both are cheap for a graphics card. WebGPU is the browser's modern GPU interface and is available
in current Chrome, Edge and Safari; the `Renderer` interface (ADR 0001) already separated drawing
from the core.

## Decision

1. **A second renderer, `createWebGPURenderer`** (`packages/render/src/webgpu/`), implementing the
   same `Renderer` interface. Each frame the resolved scene is turned into a draw list and drawn
   in one render pass:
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
2. **A hybrid renderer** (`createHybridRenderer`) used by the editor: the scene is drawn by WebGPU
   on a canvas underneath, and the editor overlay (points, bones, grid, selection) is drawn by
   Canvas2D on a transparent canvas on top, so the overlay code is not duplicated. When WebGPU is
   missing, switched off (**View → Toggle GPU Drawing (WebGPU)**), its device is lost, or the
   scene uses something part 1 does not draw yet, Canvas2D draws the whole frame as before. The
   performance stats show which renderer drew the last frame and why.
3. **Part 1 scope.** Not yet drawn by WebGPU (Canvas2D is used for such frames): layer effects
   (shadow, blur, motion blur), blend modes, group opacity, masks, patch layers, text, notes and
   onion skin. Part 2 adds them; the blur and shadow then also work in browsers whose Canvas2D
   has no filters (WebKit).
4. **Export and the player stay on Canvas2D** for now, so exported files look the same on every
   machine.

## Consequences

- Brush strokes and bent images play at the display rate: in the benchmark, 100 brush strokes
  went from 138 ms to 9 ms per frame and 12 bent images from 40 ms to 1 ms (Chrome, Windows 10).
- Ordinary shapes cost a little more JavaScript time than Canvas2D (geometry is built on the CPU
  each frame: 5.6 ms vs 2.0 ms for 2000 shapes) but still play at the display rate. Caching the
  geometry of shapes that don't move is a possible later improvement.
- Output differs from Canvas2D only at anti-aliased edges: under 0.2 % of pixels differ by more
  than 32 levels on the benchmark scenes (`e2e/webgpu.spec.ts` checks this).
- Two canvases are stacked in the editor; pointer events go to the top one as before.
- `@webgpu/types` (BSD-3-Clause) is a development dependency for the type definitions.
