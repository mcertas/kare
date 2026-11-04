# ADR 0016 — Brush engine

- Status: Accepted
- Date: 2026-11-03

## Context

v0.13 (an interim release) brings a brush engine that gives strokes a hand-drawn character: a
few built-in brushes and (in part 2) brushes made from our own PNG files. In Moho a brush is a
PNG and is stamped at intervals along the stroke; its settings are spacing, alignment to
direction, angle jitter, coloring with the stroke color, and "reduce frame-to-frame
randomness". Acceptance criterion: the same frame must always give the same stroke; brushed
strokes must not exceed the playback budget.

## Decision

1. **Stamp-based brush.** A brushed stroke consists of stamps evenly spaced by arc length along
   the stroke. Stamp placement (`brushStamps`) is a pure function in the core: position, size,
   angle, and opacity. The renderer only stamps the brush image onto these stamps; the core
   stays DOM-free and the placement is tested in Node.
2. **Seeded randomness.** Random values are generated with a seed derived from the shape's ID
   and contour order (mulberry32 + FNV-1a), drawn in the same order at each stamp. This way the
   same shape looks the same on every open, in the player, and in video. When `stable: false`,
   the integer part of the frame joins the seed: the stroke changes on every frame ("boiling
   line").
3. **The brush is in the shape's style.** `ShapeStyle.brush = { id, settings }`: the ID of the
   brush in the registry and a full copy of the settings (so existing strokes do not change
   even if the brush's defaults change). The brush affects only the stroke; the fill is the
   same. An unknown brush or an image that has not loaded yet falls back to a plain stroke.
4. **Brushes are in the registry** (`registerBrush`), like interpolation types. Built-in
   brushes start with `builtin:`; their images are generated in the renderer with a seed (the
   same on every open). The image is black on a transparent background (for coloring see
   item 8).
5. **Spacing is proportional to the thickness** (percent), minimum 0.25 units; at most 20,000
   stamps per shape (if exceeded the spacing is increased). Stamps come from the cache as long
   as the contours stay the same; animated shapes are recomputed on every frame (100 shapes,
   34 thousand stamps ≈ 3.6 ms).
6. **Tapering only on open strokes;** on a closed contour the last stamp does not overlap the
   first.
7. **Imported brushes are in the document** (`KareDocument.brushes`), not in the registry: so
   that the project looks the same on another computer too. The image is scaled down to at
   most 256 pixels and stored as PNG; in the package it is under `assets/` like images and
   audio. The renderer loads the image from the `brushes` map in the scene (ID → `src`) with
   the same cache as images; until it loads, the stroke is drawn plain. On export, `prepare`
   also waits for the brush images.
8. **Coloring with Moho's rule:** opacity = opacity × (1 − brightness), color = stroke color.
   Since built-in brushes are black on a transparent background, the same rule applies to them
   too. The colored copy is computed once per brush and color.
9. **When a brush is deleted**, the brush of the shapes that use it is removed (plain stroke);
   the command is undoable. If the brush of a shape pasted from another project is not in the
   project, it is drawn plain.

## Consequences

- File format 7 (migration: `brushes: []`; `style.brush` is optional).
- Drawing with stamps is slower than a plain stroke; on very long and thin strokes the spacing
  grows automatically.
- Since stamps are stamped individually, overlapping stamps get darker with a semi-transparent
  brush (as in Moho); a single opacity is not applied to the whole stroke.
- Since the brightness of the brush image determines the opacity, a colored image is stamped
  faded in light tones when coloring is on (only black is fully opaque); coloring is turned
  off for its own colors.
