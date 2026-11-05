# ADR 0039 — PSD import

- Status: Accepted
- Date: 2026-11-05

## Context

Cut-out characters are often painted in Photoshop or other raster programs that save `.psd`
files, one body part per layer. kare should bring those layers in so they can be rigged.
Parsing PSD (RLE/ZIP channel data, groups as section dividers, 8/16/32-bit depths) is a large
job; writing our own reader is not worth the risk.

## Decision

1. **Use ag-psd (MIT)** in the app package, imported dynamically (`import("./import/psd")`) so
   it is downloaded only when a PSD is imported. Its dependencies are base64-js (MIT) and pako
   (MIT and Zlib); all are listed in `LICENSES.md`. The e2e tests also use it (dev dependency at
   the root) to create sample files.
2. **Read pixels without a canvas** (`useImageData`), so semi-transparent pixels are not damaged
   by premultiplied alpha; `initializeCanvas` gets a plain pixel-array factory, which also makes
   the importer testable in Node. 16- and 32-bit data are scaled to 8 bits.
3. **Mapping:** a picture layer → an image layer whose source is a PNG data URL (kare's own PNG
   encoder) placed at the layer's left/top with the pivot in its middle; a PSD group → a group
   layer. Name, order (bottom first, like kare), opacity, hidden state and the blend modes kare
   has (normal, multiply, screen, overlay, darken, lighten, linear dodge → add) are kept; other
   modes become normal. Everything goes into one group named after the file, fitted and centered
   on the page like SVG import (ADR 0038), added in one undo step.
4. **Not imported, with a note:** adjustment/fill/empty layers, layer masks, clipping masks and
   layer styles. Text layers come in as their rendered pictures.

## Consequences

- Image data is embedded in the project as PNG, which can make projects large.
- No file format change.
