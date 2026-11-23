# ADR 0045 — Scenes

- Status: Accepted
- Date: 2026-11-20

## Context

Longer animations are made shot by shot. Until now a project held a single timeline, so a film
meant one very long timeline or many separate files. A project with several scenes must be
saved in a way that kare 1.x would misread, so it belongs to format 9 (ADR 0018).

## Decision

1. **The active scene stays where the document always kept it.** The document's `layers`,
   `animation`, `audio`, `markers`, `actions`, `clips`, `comps`, `camera` and
   `meta.duration` are the scene being edited. Every other scene is an entry in `scenes` with
   its own `content` (the same fields); the active scene's entry has none. Editing,
   evaluation, rendering, undo and every existing command therefore work unchanged on the
   active scene, and a project with one scene has no `scenes` field at all.
2. **Shared**: page size, frame rate, the project name, brushes, textures and symbols. Bone
   actions belong to the layers of a scene, so they are per scene.
3. **Switching scenes is a command** (`switchScene`): the active content moves into its list
   entry and the target's content moves to the top level, as one undo step. Adding,
   duplicating, renaming, moving and deleting scenes are commands too. Deleting the active
   scene first switches to a neighbour; when one scene is left, the list is removed.
4. **IDs stay unique across all scenes.** Duplicating a scene collects every ID its content
   defines (layers, shapes, contours, points, bones, poses, sounds, markers, actions, clips,
   comps) and replaces each one wherever it appears, as a value or a record key, in a JSON copy
   of the content. Symbol IDs are shared and stay. Validation checks uniqueness and bone trees
   in every scene.
5. **Export of all scenes** renders a sequence of (scene, frame) pairs: each scene's frames in
   order, with each scene's sound moved by the frames before it, into one PNG sequence, GIF or
   video. The frame range and layer comps apply to a single scene only. Since kare 2.0.1 the
   player (and so the web page export) plays the same chain (`sceneTimeline`): its frame is
   the frame in the chain, resolved to a scene and that scene's frame.

## Consequences

- Switching scenes appears in the undo history (undo can take you back to the previous scene).
- A scene's sound that is longer than the scene plays on into the next one in an "all scenes"
  video.
