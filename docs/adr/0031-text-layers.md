# ADR 0031 — Text layers

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.8 adds text. ADR 0018 forbids new layer types in 1.x: an older reader cannot ignore an
unknown `type` and would refuse the file.

## Decision

1. **A text layer is a vector layer with an optional `text` field** (`content`, anchor `x` / `y`,
   `font`, `size`, `color`, `bold`, `italic`, `align`, `lineHeight`, `reveal`). kare 1.0–1.7
   ignore the field and show an empty vector layer; nothing else in the file changes meaning.
   The UI shows such layers as **T** and adds a Text section.
2. **Rendering uses the canvas text API** (`fillText`, `textBaseline = "top"`), in layer
   coordinates, so transforms, bones, masks and effects apply like to shapes. Fonts are named,
   not embedded; a missing font falls back to the browser's.
3. **The core cannot measure text** (no DOM). Bounds use an average glyph width
   (`0.55 × size`) — good enough for the pivot, the Transform Layer box and hit areas.
4. **Reveal** is a layer channel (`"reveal"`, 0–1) with its stored value in `text.reveal`; the
   renderer draws the first `round(letters × reveal)` letters, keeping the alignment of the
   full line.
5. The Text tool adds the layer through the normal `addLayer` command; text edits go through
   `setLayerText` wrapped in `withAutoPivot`, so the pivot stays in the middle of the text.

## Consequences

- Text is not converted to shapes: its letters cannot be edited point by point.
- Text bounds are approximate.
