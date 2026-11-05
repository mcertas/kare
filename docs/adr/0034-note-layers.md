# ADR 0034 — Note layers

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.9 (scene layout) adds note layers: sticky notes on the canvas for reminders and for
people who share a project. They must never end up in a rendered animation. ADR 0018 forbids new
layer types in 1.x.

## Decision

1. **A note layer is a vector layer with an optional `note` field** (`content`, top-left `x` /
   `y`, `width`, text `size`, paper `color`), like text layers (ADR 0031). kare 1.0–1.8 ignore
   the field and show an empty layer, so older versions do not export notes either.
2. **Notes are drawn only in the editor.** The resolved scene carries the note; the Canvas2D
   renderer draws it in `editor` mode and skips it in `output` mode (export, player, library
   thumbnails), in onion skin ghosts and in motion blur trails. Layer transform, opacity and
   visibility apply as for any layer.
3. **Wrapping is computed in the core** (`noteLines`) with the same average letter width as text
   bounds (0.55 × size), and the renderer draws exactly those lines. The box (`noteBounds`) then
   always matches what is drawn, without measuring text in the core.
4. **Notes are not animated.** `setLayerNote` changes the note itself, never a channel; dragging
   a note with Select or Move changes `note.x` / `note.y` on any frame, and the pivot follows the
   note (`withAutoPivot`).

## Consequences

- Wrapping is approximate: lines can look slightly shorter or longer than the box with
  proportional fonts.
- A note is part of the layer tree: it can be hidden, locked, grouped, put in layer comps and
  bound to a bone like other layers.
