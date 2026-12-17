# Transform layers

Move, scale and rotate a whole layer with the **Transform Layer** tool, or type exact values in
the options bar. On a group, everything inside transforms together. Changing a layer on a frame
after 0 makes a key, which is how most animation in kare is made.

## Use the Transform Layer tool

Pick **Transform Layer** (**L**). A box with handles appears around the active layer.

<img src="../images/lay-transform.png" alt="The handles of Transform Layer and its fields in the options bar" width="1100">

- **Move:** drag the layer anywhere inside the box.
- **Scale:** drag a corner handle (1). The layer scales around its pivot.
- **Rotate:** drag the round handle on top (2). Hold **Shift** for 15° steps.
- **Move the pivot:** drag the cross (3). The layer itself doesn't move.
- **Type values:** use **Move**, **Scale** and **Angle** in the options bar (4). **Reset** puts
  position, angle and scale back to the default on this frame and keeps the pivot.

<img src="../images/transform-layer.png" alt="Transform Layer on a layer of the Camera Pan example" width="1012">

## Number fields for each tool

| Tool                    | Fields in the options bar                                             |
| ----------------------- | --------------------------------------------------------------------- |
| **Transform Layer** (L) | **Move** (X, Y), **Scale** (X, Y), **Angle** and **Reset**            |
| **Move** (T)            | **Move** (X, Y); with points selected, where the selected points are  |
| **Rotate** (2)          | **Angle**                                                             |
| **Scale**               | **Scale** (X, Y); with points selected, their width and height (W, H) |
| **Pivot** (1)           | **Pivot** (X, Y) and **Center pivot**                                 |

A **◆** next to a value means it has a key on this frame; **◇** means it is animated but has no
key here. **Opacity** is in the layer's settings, right under the layer list.

## The pivot

The pivot is the point a layer scales and rotates around. It stays in the middle of the layer's
drawing, wherever you draw: every time you draw, paste, delete or edit shapes, it moves to the
middle again (while the layer is not rotated or scaled).

Once you move the pivot yourself — with Transform Layer, the **Pivot** tool (**1**) or the
**Pivot** fields — the layer keeps your pivot. **Center pivot** moves it to the middle of the
drawing again.

> **Tip:** Set the pivot before you animate a layer. The pivot itself is not animated, and
> **Center pivot** isn't available on a layer whose position, angle or scale is animated.

## Related

- [Layers basics](layers-basics.md)
- [Keys and frames](../animation/keys-and-frames.md)

<!-- nav -->

---

[← Visibility, lock and layer comps](visibility-and-comps.md) · [Contents](../README.md) · [Groups, masks and patches →](groups-masks-patches.md)

<!-- /nav -->
