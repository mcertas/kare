# Bind drawings to bones

A drawing inside a bone layer follows the bones only once it is **bound** to them. There are three
ways to bind: the whole layer to one bone, single points to bones, or the shape bending smoothly
with several bones.

## See how a layer is bound

Select a layer inside the bone layer. The **Bones · _skeleton name_** section shows how it is bound.

<img src="../images/rig-binding.png" alt="The Bones section of a layer inside a skeleton" width="291">

A drawing that isn't bound at all stays put when the bones move. kare points this out: the section
offers **Bend with bones** and **Points to nearest bones**, and with **Manipulate Bones** the
options bar lists the drawings in the skeleton that don't follow the bones yet.

## Bind the whole layer to one bone (rigid)

Choose a bone in the **Layer** list. The whole layer moves with that bone, like a hand drawn on its
own layer. This works for any kind of layer, including images and other bone layers.

## Bind points to bones (rigid)

1. With the drawing layer active, pick **Lasso** (**3**) and drag around the points. **Shift**
   adds to the selection, **Alt** removes from it. **Select** (**V**) works too.
2. Pick the bone (1): **Ctrl+click** it on the canvas, or choose it in the options bar.
3. Click **Bind** (2). Those points now move with that bone. **Unbind** removes the binding of the
   selected points.

<img src="../images/bind-bar.png" alt="Points around the hand selected with Lasso, ready to bind to the Hand bone" width="1400">

Or click **Bind all points to nearest bones** in the Bones section to bind every point to its
nearest bone in the setup pose.

The options bar shows how many of the selected points are already bound, and the Bones section how
many points of the layer are bound. Binding keeps the points where they are in the setup pose,
whichever frame you are on.

> **Note:** Don't bind both a layer and its points: they would move twice. kare warns you if they
> do.

## Let the shape bend with the bones (flexible)

For a vector, image or raster layer, choose **Flexible (bends)** in the **Layer** list. Each point
then follows the nearby bones, weighted by distance, so the shape bends smoothly at a joint like an
elbow instead of breaking.

- Under **Bones that bend this layer**, untick the bones that shouldn't affect it.
- A picture (for example a painted arm from a PSD file) bends the same way: kare lays a fine grid
  over it, and every grid point follows the bones. Put each limb on its own image layer for the
  smoothest bend.

Binding a layer rigidly removes its flexible binding, and the other way around. To fine-tune a
flexible binding, see [Bone strength and weights](strength-and-weights.md).

## Skeletons inside skeletons

To attach one skeleton to a bone of another (a hat rig on a head bone), drag the inner bone layer
into the outer bone layer and choose the bone in its **Layer** list. Flexible drawings inside the
inner skeleton follow both.

## Related

- [Bone strength and weights](strength-and-weights.md)
- [Bones basics](bones-basics.md)

<!-- nav -->

---

[← Pose and animate bones](pose-bones.md) · [Contents](../README.md) · [Bone strength and weights →](strength-and-weights.md)

<!-- /nav -->
