# ADR 0040 — Web page and Lottie export

- Status: Accepted
- Date: 2026-11-06

## Context

kare 1.13 adds two ways to publish an animation: a self-contained web page, and Lottie, the
JSON animation format played by many web and mobile apps. Adobe Animate, which many people used
for web output, no longer gets new features, so this is a useful gap to fill.

## Decision

1. **The web page embeds kare's own player.** The read-only player (`src/player/main.ts`, core +
   render + io, no React) is packed into one IIFE by esbuild through a Vite virtual module
   (`virtual:kare-player-bundle`), the same way in development and in builds. The exported
   `.html` holds the player's CSS, its markup, the project as JSON in
   `<script type="application/json" id="kare-project">` and the player code. The player reads
   that script first, so the same player serves `player.html`, `?src=` and exported pages.
   JSON is made HTML-safe by writing `<` as `\u003c`; `</script` in the code becomes
   `<\/script`. The module is imported only when exporting a web page.
2. **Lottie output is baked, not translated.** Mapping kare's bones, smart bones, warps, switches,
   camera and parallax to Lottie's model would be partial at best. Instead each frame of the
   (range of the) animation is evaluated and every contour is written in page coordinates as
   hold keyframes; properties that never change are written as static values. Each vector
   layer becomes a shape layer (Lottie's first layer is the top one), each shape a group of
   paths with stroke above fill; layer visibility and opacity become the layer's opacity.
3. **What Lottie leaves out** (with a note): image and text layers, gradient and texture fills
   (their fallback color is used), brushes (plain line), effects and masks. Notes and patch
   layers are not exported. Sound is not part of Lottie.

## Consequences

- Exported pages carry the player (about 130 kB compressed) and the project's assets.
- Baked Lottie files grow with length and detail; they match kare's look exactly for vector
  shapes, but cannot be edited as rigs in other tools.
- esbuild becomes a development dependency of the app.
