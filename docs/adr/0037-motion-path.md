# ADR 0037 — Motion path

- Status: Accepted
- Date: 2026-11-05

## Context

Animators read timing from the path an object travels: how far apart its positions are from
frame to frame. kare 1.11 shows that path on the canvas and lets keys be moved on it.

## Decision

1. **The path is computed, never stored.** `motionPath(doc, target, frames)` evaluates the
   document on each frame and takes the target's point in page coordinates: a layer's pivot or a
   bone's tip. Everything that moves the target (groups, bones, actions, layer time, follow
   path, the camera and parallax) is included without special cases.
2. **Bounded cost.** Every sample evaluates the whole scene, so at most 120 frames are sampled
   (all of a short document, otherwise a window around the current frame). The editor caches
   the result by document, target and window; it is recomputed only after an edit.
3. **It is an editor view, not a tool.** `EditorState.showMotionPath` (View → Toggle Motion
   Path, a browser preference) adds `Overlay.motionPath`. While it is shown, pressing on a path
   point starts a path drag before the active tool sees the event, so it works with any tool.
   Where points overlap, the current frame wins, then the nearest key, then the nearest frame.
4. **Dragging writes ordinary keys.** For a layer, the page delta is converted with the layer's
   effective parent matrix on that frame (`matrix · layerMatrix(transform)⁻¹`, which includes
   bones, camera and parallax) and written as X/Y with `setLayerValues`; for a bone, the bone is
   turned on that frame so its tip points at the mouse (`setBoneValues`, angle). Keys go to the
   layer's own frame when its time is shifted. One transaction per drag; Esc cancels like other
   drags.

## Consequences

- No file format change.
- Long or heavy scenes show only part of the path, and editing on the path re-evaluates up to
  120 frames per mouse move.
- Bone paths change only the angle (not the length or position) of the bone.
