# ADR 0005 — Animation channels and auto-key

- Status: Accepted
- Date: 2026-10-30

## Context

v0.5 brings animation: layer transforms, opacity, and shape points must change over time.
Tools (v0.2–v0.4) and the panel must keep working in the same way without animation too.

## Decision

1. **Channels are kept in a separate section of the document** (`doc.animation`):
   `layers[layerId][property]` for layer properties and `points[pointId]` for point
   positions. The values in layers and points remain the "stored (base) value"; a property
   that has a channel takes its value from the channel. This way a document without
   animation is identical to before.
2. **Channel = unique keys sorted by frame number.** Each key carries the type of its
   interpolation to the next one. Before the first key the first value applies, after the
   last key the last value applies.
3. **Interpolation types are in a registry** (`registerInterpolation`). An unknown type is
   treated as linear; this way files saved with newer types can be opened in an older
   version.
4. **Auto-key:** editing commands take a frame. A property without a channel changes its
   stored value at frame 0; at any other frame a channel is created (the old value at frame
   0, the new value at this frame). A property with a channel is written to its key at this
   frame. The rule lives in a single place (`autoKey`).
5. **`evaluate(doc, frame)` resolves everything to this frame.** The editor caches the scene
   by document and frame; tools read positions and transforms from the resolved scene.
   Fields that are not animated, such as handle editing, write only those fields and do not
   write the resolved position to the base.
6. **Playback is time-based:** frame = start + elapsed time × FPS. If the browser slows
   down, frames are skipped but the time stays correct (needed later for audio sync).
7. **Temporary autosave** is done in the browser to IndexedDB; the key is versioned, and
   until the file format is finalized in v0.6 older saves may be ignored.

## Consequences

- Adding animation did not change the tools' data model; only the read source (the resolved
  scene) and the write commands (the frame parameter) changed.
- Keeping channels separate from the base makes "delete animation" equivalent to returning
  to the base.
- The pivot is not animated; moving the pivot on an animated layer would require a different
  correction at each key, so it is blocked for now.
