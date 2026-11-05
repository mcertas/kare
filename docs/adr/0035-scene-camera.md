# ADR 0035 — Scene camera

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.10 adds a scene camera (pan, zoom, roll) so a scene can be framed without moving its
layers. ADR 0018 allows only optional additions in 1.x, and a camera is not a layer.

## Decision

1. **The camera is document data, not a layer:** optional `doc.camera` (`x`, `y`, `zoom`,
   `rotation`) holds the stored values and optional `animation.camera` holds number channels.
   A new channel kind `{ kind: "camera", property }` lets keys, the timeline, the curve editor,
   key copy/move and undo work like for any other channel. The camera ignores layer time
   (offset/speed): it follows the main timeline, and it is not edited inside actions.
2. **The camera frame is the page.** `x` / `y` move the camera center away from the page center,
   `zoom` scales around it, `rotation` turns the camera clockwise (the scene turns the other way).
   The camera matrix is `T(page center) · R(−rotation) · S(zoom) · T(−camera center)`.
3. **The camera is the root matrix of `evaluate`.** Every resolved layer matrix already contains
   it, so the editor, the player, exports, hit tests and all tools see the same view without
   special cases. Bone rest poses and deformations stay camera-free (they are relative), which a
   test checks: every point with the camera equals the camera matrix times the point without it.
   `ResolvedScene.cameraMatrix` is the identity while the camera is idle, and tools use it as
   the parent of top-level layers (`ToolContext.rootMatrix`).
4. **The Camera tool** works in page coordinates with values captured at pointer down: the scene
   follows the mouse when dragging (the camera moves the other way), Alt+drag zooms by a fixed
   screen distance per doubling, Ctrl+drag rolls around the page center. Its shortcut is 4, as all
   letters are taken.

## Consequences

- kare 1.0–1.9 ignore the camera and show the whole page.
- Onion skin and motion blur trails of other frames include that frame's camera.
- Depth / parallax per layer is a separate, later addition.
