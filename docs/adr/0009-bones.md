# ADR 0009 — Bone system: data model and forward kinematics

- Status: Accepted
- Date: 2026-11-03

## Context

v0.8 starts animation with bones as in Moho: the bone layer, the bone tree, forward
kinematics (FK), bone channels, and (in part 2) binding shapes to bones.

## Decision

1. **The bone layer is a container.** `BoneLayer` carries both the bones (`bones`) and child
   layers (`children`); the child layers behave like a group. Tree helpers work with
   `isContainer` (group or bone layer) instead of "group".
2. **Bones are a flat array, the tree is via `parentId`.** Bone IDs are unique across the
   document; channels are under `animation.bones[boneId]`. Cycles and nonexistent parents are
   rejected when opening a file; `solveBones` still does not crash on corrupt data (it treats
   that bone as a root).
3. **Local coordinates.** The root bone's position is in layer coordinates, a child's is in
   the parent bone's coordinates; the angle is relative to the parent. The bone's matrix is
   `parent × translate(x, y) × rotate(angle) × scale(scale)`. This way rotating the parent
   changes a single value and the children rotate on their own. Scale is uniform (a single
   `scale`); bone matrices consist only of translation, rotation, and uniform scale, so from
   any pose we can return exactly to local values (`localValuesFor`).
4. **Rest pose = stored values.** Channels give the animation; the stored values are the rest
   pose. The auto-key rule is the same as for layers: a value without a channel changes the
   stored value at the first frame. The binding in part 2 will move a shape from the bone's
   rest matrix to its current matrix (`ResolvedBone.restMatrix` exists for this).
5. **Reparenting and deleting preserve the pose.** The local values are recomputed relative
   to the new parent so that the bone stays at its place in the world in the rest pose. The
   bone's channels are not recomputed (they were written relative to the old parent); this is
   similar to the behavior in Moho.
6. **Bones are drawn in the editor layer.** `ResolvedScene` contains the bones but the
   renderer does not draw them in output; the editor draws the bones of the active bone layer
   with `Overlay.bones`. The selected bone is in editor state (`selectedBoneId`), not in the
   document.

7. **Rigid binding is stored in the bone layer** (`layerBindings`, `pointBindings`): when a
   bone is deleted, the bindings are cleaned up in the same place, and when the skeleton is
   copied they travel with it. A bound object is moved by
   `D = bone(frame) × bone(rest)⁻¹`; in the rest pose D is the identity, so if the bone stays
   where it was drawn/bound, the shape stays in place. Bound points are moved after their
   animated positions and before the automatic handles are computed. A bound point dragged in
   the editor is converted to the stored position with the inverse of D
   (`ResolvedVectorLayer.pointDeforms`).

## Consequences

- The file format went up to 2 (migration: `animation.bones = {}`).
- Bone channels joined the existing key operations (delete, move, copy, interpolation type)
  through a `ChannelRef` of type `bone`; the timeline edits bone keys without extra code.
- There is no flexible (soft) binding or weights; each point is bound to a single bone.
  Dragging the handle of a bound point in a rotated pose writes the handle as if the bone
  transform had not been applied.
- Non-uniform scale (stretching along the bone) is not in this model; if needed, it will be
  added as a separate feature and `localValuesFor` will be generalized.
