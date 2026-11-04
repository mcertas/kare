# ADR 0010 — Switch layer, frame-by-frame drawing, and onion skin

- Status: Accepted
- Date: 2026-11-03

## Context

The first part of v0.9 brings traditional animation: different drawings in the same place
depending on the frame (mouth shapes, hand poses), frame-by-frame drawing, and a faded display
of neighboring frames (onion skin).

## Decision

1. **A switch is a container layer** (`isContainer`); its child layers are moved, ordered, and
   copied as in a group. Only one is visible on each frame. The invisible ones are also
   resolved in the scene (marked invisible) so that tools can edit them.
2. **Which child layer is shown is a channel** (`animation.switches`, value: child layer ID).
   `ChannelValue` also covers strings; string values do not blend (`mix` returns the
   earlier one). This way key operations such as delete, move, copy, and the timeline work on
   switch keys without extra code. The auto-key rule is the same: if there is no channel, the
   stored `current` changes at frame 0.
3. **Frame-by-frame drawing is not a separate layer type:** it is adding "a new drawing at
   that frame" to a switch layer (`addDrawingAtFrame`). The drawing is a vector layer; it is
   shown from that frame onward and optionally starts as a copy of the visible drawing. Lip
   sync (part 2) will use the same switch keys.
4. **Onion skin is a drawing option, not document data.** `onionSkin` (core, pure) gives the
   scenes of the neighboring frames containing only the active layer (the whole switch, if the
   active layer is inside a switch); the renderer draws them in a single color and faded below
   the main scene (`SceneGhost`). Previous frames are green, following ones gray. It is not
   drawn during playback. The setting (on/off, ± frames) is a browser preference.

## Consequences

- The file format went up to 3 (migration: `animation.switches = {}`).
- Onion skin calls `evaluate` `2 × frame count` times on each draw; with 500 shapes and ±3
  frames this is about 2 ms (`docs/performance.md`). If needed, the neighboring scenes can be
  cached by document and frame.
