# ADR 0053 — Animated layer order

- Status: Accepted
- Date: 2026-11-24

## Context

A character turning around needs its arm behind the body at first and in front of it later.
Until now the front-to-back order of layers was the tree order, the same on every frame, so the
only workaround was two copies of the arm on two switch layers. Moho offers "animated layer
ordering" on group and bone layers; Spine keys the layer order of slots. kare follows Moho:
layers are kare's unit of drawing.

## Decision

1. **Data.** Group, bone and warp layers get an optional `animatedOrder` flag. The keys live in
   an optional `animation.layerOrder` map, container id → a string channel whose values are the
   child ids bottom to top, separated by spaces. Strings never blend, so the order holds until
   the next key, like switch keys. The file format stays 9: both fields are optional, and older
   versions ignore them and show the tree order.
2. **Evaluation.** `childrenAt(layer, animation, frame)` (core/layer-order.ts) orders the
   children while resolving the scene; the renderers and hit testing follow the resolved order
   and need no change. Ids listed in the value take the slots of the listed children in the
   value's order; unlisted children (added later) keep their slot, and missing ids are skipped,
   so adding or deleting layers never breaks the keys. A masked group keeps its bottom child as
   the mask. The keys only apply while the flag is on, so turning it off is a non-destructive
   way to compare.
3. **Editing.** No new tool: with the flag on, moving a layer within the same container
   (dragging in the list, **Raise Layer** / **Lower Layer**) writes a key on the current frame
   through the usual auto-key rule (`moveLayerAt`): with no channel, frame 0 changes the tree
   order as before; otherwise the key at that frame is set. Moving into another container,
   moving at the root and moving while editing an action change the tree.
4. **Keeping ids valid.** Deleting a container drops its channel; copy/paste and the library
   remap the ids in the values; wrapping a layer in a warp layer or converting it to a symbol
   puts the new layer in its place in the keys.

## Consequences

- The layer list shows the current frame's order, so it can change while scrubbing; the
  timeline keeps the tree order and shows the keys as a **Layer order** row.
- Actions do not carry layer order keys (yet); the shape order inside a vector layer is not
  animated.
