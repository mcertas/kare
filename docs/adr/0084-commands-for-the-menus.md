# ADR 0084 — New commands that came with the right-click menus

- Status: Accepted
- Date: 2026-12-16

## Context

Planning the right-click menus ([ADR 0083](0083-context-menus.md)) turned up commands an animator
expects there and kare didn't have: flipping a drawing, pasting a pose mirrored, inserting frames,
ungrouping and others. A few of them have more than one reasonable meaning.

## Decision

1. **Flip shapes edits the drawing; flip layer turns the layer.** Flipping selected shapes mirrors
   their points, handles, gradient and every point key around the middle of the shapes, so the
   movement stays and no keys are added. Flipping a layer changes the sign of its scale: on frame 0
   on every frame, on a later frame from that frame on. A stepped key on the frame before makes it
   turn at once instead of squeezing through zero.
2. **A mirrored pose pairs bones by name** (Left Arm / Right Arm, leg_L / leg_R; a single letter
   counts only as a separate part of the name). Each bone takes its partner's difference from the
   setup pose with the turn reversed; a bone without a partner mirrors its own movement. This needs
   no extra field in the file.
3. **Ungrouping never changes the picture.** A group that is animated, transformed, masked, timed or
   has effects or skins isn't ungrouped; kare says why instead. Plain opacity passes to the layers.
4. **Insert and remove frames** move everything on the main timeline together: keys of all layers
   and the camera, markers, sounds, action clips and the duration. Keys of a layer with its own time
   move by their place on the main timeline. Actions and symbols have their own timelines and stay.
5. **Reversing keys** turns the pieces between keys around too: easing belongs to the piece, so
   "ease in" becomes "ease out" and Bezier handles are mirrored.
6. **"Put in bone layer" and "Convert to frame-by-frame"** wrap the layer in place with one shared
   command (`wrapLayer`, also used by Group); animated layer order and layer comps follow.
7. **The playback range** (Play from here / to here) is a view setting: not in the file, not used by
   export, and cleared when a document is opened.

Not done: splitting a sound at the playhead (a sound has no start offset in the file format yet),
converting text to shapes (needs the font's outlines) and selecting several bones at once.

## Consequences

- The file format doesn't change.
- The flip, style, ungroup and frame-by-frame commands are also in the Edit and Layer menus, the
  command palette and the shortcut editor.
