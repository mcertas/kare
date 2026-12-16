# Groups, masks and patches

Groups keep related layers together so you can move, hide and organize them at once. A group can
also **mask** its layers with the shape of its bottom layer, change its stacking order over time,
and hide the seams between parts with a **patch layer**.

## Group layers

- **Layer → Group Layer** (**Ctrl+G**) puts the active layer into a new group, in the same place.
  The layer doesn't move on the canvas.
- **New group** under the layer list adds an empty group; drag layers onto it to put them inside.

**Transform Layer** on a group moves, scales and rotates everything inside it. A group with
opacity below 100% fades as one picture, so overlapping parts inside it don't show through each
other.

To take the layers out again, choose **Layer → Ungroup Layer** (**Ctrl+Shift+G**). A group that is
animated, moved, masked or has effects can't be ungrouped, because its layers would change.

## Mask with the bottom layer

A group can show its layers only inside the shape of its bottom layer: a pupil that never leaves
the eye, a pattern that stays inside a shirt.

1. Put the mask shape (the white of the eye) at the bottom of a group, and the layers to cut (the
   pupil) above it (1).
2. Select the group and turn on **Mask with bottom layer** in its settings (2).
3. The mask layer itself is hidden. Turn on **Show mask** to draw it too — here, the white of the
   eye.

<img src="../images/lay-mask.png" alt="A pupil cut by the shape of the eye" width="1400">

To animate, select the layer inside the group: move the pupil with **Transform Layer** to look
around, or move the mask's points with **Select** for a blink. The mask follows on every frame.

Only the filled shapes of the mask layer count. Masks follow bones, warps and animation, and
groups can be masked inside masked groups. Hiding the mask layer turns the mask off.

## Change the order over time

A character turning around needs its arm behind the body at first and in front of it later.

1. Select the group or bone layer that holds the parts and turn on **Animated layer order** in its
   settings.
2. Go to the frame where the order changes.
3. Move the layer in the list (drag it, or **Raise Layer** / **Lower Layer**).

kare sets a **layer order key** on that frame instead of changing the order for the whole
animation. The order stays until the next key; it never blends. The keys are in the container's
**Layer order** row in the timeline.

## Hide seams with a patch layer

Where an arm meets a body, both shapes have an outline, so a line shows across the joint.

1. Inside the group with the parts, add a vector layer above them and draw a shape that covers the
   joint (any fill color).
2. Turn on **Patch layer** in its settings.

The patch shape is not drawn. Inside it, the fills of the layers below it in the same group are
drawn again without their lines, so the seam disappears while the outer outline stays.

## Related

- [Layers basics](layers-basics.md)
- [Bones](../rigging/bones-basics.md)

<!-- nav -->

---

[← Transform layers](transform-layers.md) · [Contents](../README.md) · [Text, notes and guide layers →](text-and-notes.md)

<!-- /nav -->
