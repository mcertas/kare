# Bone strength and weights

With flexible binding, every point follows the bones near it. When the automatic result isn't quite
right — the elbow pinches, the shoulder pulls along too much — change how far each bone reaches
with **Bone Strength**, or paint exactly how strongly a bone moves each point with **Paint
Weights**.

## Change a bone's reach with Bone Strength

Each bone has an area of influence, shown as a shaded capsule.

1. Make the bone layer active and pick **Bone Strength** (**S**).
2. Click a bone to select it. Its area is drawn with a dashed outline.
3. Drag away from the bone to grow its area, or toward it to shrink it.

<img src="../images/rig-strength.png" alt="The areas of influence of the arm's bones" width="1012">

Flexibly bound shapes follow the bones whose areas they are in. You can also type the value in the
bone's **Strength** field. Strength is not animated.

## Paint weights

1. Make the drawing layer (inside the skeleton) active and pick **Paint Weights** (**W**).
2. **Ctrl+click** a bone, or choose it in the **Weights** list of the Bones section, to pick whose
   weights to paint.
3. Paint over the points to make them follow that bone more. Hold **Alt** to paint less.
4. Set the brush size with **Size** in the options bar, or press **[** and **]**.

<img src="../images/rig-weights.png" alt="The points of the arm colored by weight" width="1012">

Points are colored by weight: red follows the bone fully, blue not at all.

- **Reset painted weights** removes painted weights (only of the selected points, if any are
  selected).
- Binding points rigidly removes their painted weights, and painting removes their rigid binding.

### Weights on pictures

Images and raster layers bound as **Flexible (bends)** can be painted too: make the image layer
active and paint with **Paint Weights**. The dots are the points of the grid that bends the picture.
The grid comes from the image's size, so replacing the image with one of another size drops the
painted weights back to automatic ones.

## Related

- [Bind drawings to bones](bind-drawings.md)
- [Constraints and IK](constraints-and-ik.md)

<!-- nav -->

---

[← Bind drawings to bones](bind-drawings.md) · [Contents](../README.md) · [Constraints and IK →](constraints-and-ik.md)

<!-- /nav -->
