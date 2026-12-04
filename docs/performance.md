# Performance budget

Goal (roadmap v0.7): **a scene of 500 shapes must play at 60 FPS.** At 60 FPS each frame gets
16.7 ms; to leave headroom for the browser's own work (styling, compositing), the budget is:

| Stage                                    | Budget (per frame) | Measurement                  |
| ---------------------------------------- | ------------------ | ---------------------------- |
| `evaluate(doc, frame)` — resolving anim. | ≤ 4 ms             | Automatic: unit test         |
| Canvas2D drawing (`renderer.render`)     | ≤ 8 ms             | Performance stats in the app |
| Total                                    | ≤ 12 ms            |                              |

## Automatic measurement

`pnpm test` runs the packages one after another (`--workspace-concurrency=1`) so that the
timing tests are not slowed down by other packages' tests running at the same time; in
`core`, `performance.test.ts` also runs on its own after the other test files.

On every `pnpm test` run, `packages/core/test/performance.test.ts` generates 500 closed shapes
spread over 10 layers (8 points each; half of the points and the position/angle of every layer
are animated), resolves 120 frames, and prints the median and p95. Because test machines are
slow and variable, the test fails at **twice the budget** (8 ms).

First measurement (2026-11-03, development machine, Node 24): median 0.41 ms, p95 1.13 ms.

### Onion skin

The same test document is prepared with ±3 frames of onion skin (6 neighboring frames); the
budget is 6 × 4 ms per frame and the test fails at twice that. First measurement: median
1.84 ms.

## Brush strokes

The stamps of an animated brush shape are recomputed on every frame (non-animated ones come
from the cache). Budget: the stamps of 100 brush shapes (≈ 34 thousand stamps, pencil brush)
take 4 ms per frame (`core/test/performance.test.ts`, the test fails at twice that). First
measurement: median 3.6 ms. At most 20,000 stamps are placed per shape; if that is exceeded,
the spacing is increased.

## Warp (Smart Warp)

Every point inside a warp layer is warped by the mesh on every frame. Budget: with 500 shapes
(4000 points) inside an animated 8×8-cell mesh, `evaluate` takes 8 ms per frame
(`core/test/performance.test.ts`, the test fails at twice that). First measurement: median
3.7 ms. A warped image is divided into 24 cells along its long edge (≈ 1150 triangles).

## Large project (kare 1.0 guarantee)

kare 1.0 guarantees that a large project still resolves within one frame. The test project has
1000 shapes (8000 points): half of them inside a 13-bone skeleton (7 layers flexi-bound, 3
rigidly bound, every bone animated, 3 actions driven by an animated dial), the other half
inside an animated 6×6 warp mesh. Budget: `evaluate` ≤ 12 ms per frame
(`core/test/performance.test.ts`, the test fails at twice that). First measurement
(2026-11-04, development machine, Node 24): median 9.7 ms, p95 11.2 ms.

Measured cost per point: the warp math itself is ≈ 0.07 µs (`warpAffine`), most of the rest
is building the moved points; deforming every point costs roughly the same with bones and
with warp.

| Scene (all animated)                      | Budget  | First median |
| ----------------------------------------- | ------- | ------------ |
| 500 shapes                                | ≤ 4 ms  | 0.45 ms      |
| 500 shapes, onion skin ±3                 | ≤ 24 ms | 2.0 ms       |
| 100 brush strokes (stamps only)           | ≤ 4 ms  | 3.7 ms       |
| 500 shapes in a warp                      | ≤ 8 ms  | 3.7 ms       |
| 1000 shapes: bones, actions, warp (large) | ≤ 12 ms | 9.7 ms       |

## Measuring in the app

View → **Show Performance Stats** shows, at the bottom left of the canvas, the number of draws
in the last second (FPS) and the average and slowest draw times. Drawing happens only when
something changes; during playback the FPS shows the animation's frame rate and the draw time
shows the canvas cost.

The stats also say which renderer drew the last frame: **WebGPU**, or **Canvas2D** with the
reason (for example "layer effects" while the scene uses something the WebGPU renderer doesn't
draw yet, see ADR 0051).

## Drawing benchmark (2.8)

`packages/app/bench.html` (development server only: `pnpm dev`, then open `/bench.html?run=1`)
draws the animated scenes (`colorFx` and `particles` since 2.24) for 240 frames each and splits every frame into `evaluate` and
`render`. Query options: `backend=canvas2d,webgpu` (one or both), `scenes=shapes500,brush,…`,
`compare=1` (draws frame 30 with both renderers and reports the pixel difference, also the
share off edges, which anti-aliasing can't explain; used by `e2e/webgpu.spec.ts`), `timing=0` (comparison only) and `keep=1` (canvases stay on the page).
The "render + GPU" column waits for the graphics card to finish; for Canvas2D it reads back one
pixel, which alone costs about 15 ms, so compare that column between runs, not across renderers.

Measured 2026-11-24 in Chrome 158 on the Windows 10 development machine (1400 × 788 canvas,
60 Hz display; median ms per frame of JavaScript, and frames per second actually shown):

| Scene (all animated)                | evaluate | Canvas2D render | WebGPU render | FPS Canvas2D → WebGPU |
| ----------------------------------- | -------- | --------------- | ------------- | --------------------- |
| 500 shapes (fill + stroke)          | 0.6      | 0.8             | 1.7           | 60 → 60               |
| 2000 shapes                         | 2.0      | 2.1             | 5.7           | 60 → 60               |
| 1000 shapes: bones, actions, warp   | 6.2      | 1.4             | 3.0           | 60 → 60               |
| 100 pencil-brush strokes            | 0.5      | 140             | 8.5           | 6 → 60                |
| 500 shapes, shadow + blur on layers | 0.6      | 2.3             | 1.9           | 60 → 60               |
| 12 images bent by a warp            | 3.4      | 40              | 0.8           | 19 → 60               |
| Blend modes and faded groups        | 0.3      | 1.1             | 1.4           | 60 → 60               |
| Group masks and a patch layer       | 0.2      | 0.7             | 1.2           | 60 → 60               |
| Text layers                         | 0.1      | 0.4             | 0.4           | 60 → 60               |
| 200 shapes with motion blur         | 0.7      | 2.3             | 3.2           | 60 → 60               |
| 500 shapes with onion skin ±3       | 2.0      | 1.1             | 2.3           | 43 → 60               |

With Canvas2D the motion-blur scene keeps 60 FPS only because the browser drops the extra GPU
work: waiting for it costs 190 ms per frame (13 ms with WebGPU).

In Playwright's WebKit for Windows (no WebGPU) the first six scenes ran at 38, 36, 21, 6, 4 and
5 FPS; that build draws in software and is slower than Safari on a Mac.

### Frame-by-frame and onion skin (2.24)

Measured 2026-12-03, same machine, Chrome 158 headless. The `fbf` scene is a switch layer with
240 drawings of 30 pencil strokes each, one drawing per frame; `fbfOnion` adds onion skin ±3;
`fbfOnionBg` puts it over an opaque background (`compare=1` checks that both renderers draw the
ghosts above the background and below the drawing, as since 2.23).

| Scene                               | evaluate | Canvas2D render | WebGPU render | FPS |
| ----------------------------------- | -------- | --------------- | ------------- | --- |
| Frame by frame, 240 × 30 strokes    | 2.5      | 0.3             | 0.7           | 60  |
| Same with onion skin ±3             | 4.4      | 0.4             | 1.6           | 60  |
| Onion skin over a background (diff) | —        | —               | 0.06 % pixels | —   |

### Autosave (2.24)

Autosave writes the whole document to IndexedDB 0.8 s after each change; copying it blocks the
page. Measured the same way (time the page could not run, median of 5):

| Document                         | JSON size | Before 2.24 | Since 2.24 |
| -------------------------------- | --------- | ----------- | ---------- |
| Frame by frame, 240 × 30 strokes | 10 MB     | 24 ms       | 23 ms      |
| Same with 60 images of 1 MB      | 70 MB     | 84 ms       | 23 ms      |

Since 2.24 large embedded files (images, raster drawings, sounds, textures over 32 KB) are stored
once as separate records and the document refers to them (`packages/app/src/draftAssets.ts`);
unchanged parts of the document are not walked again. The first save after opening a large file
writes the files once (264 ms for the 60 MB example).

## If the budget is exceeded

Known ways to improve (when needed, together with measurements):

- Cache unchanged layers in offscreen canvases.
- Reuse the `Path2D`s of non-animated shapes across frames.
- Share the `evaluate` result for unchanged subtrees (structural sharing).
