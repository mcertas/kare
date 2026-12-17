# Bend a picture with a drawn mesh

Draw lines over an imported picture, then drag their points to bend the picture: raise an arm, wag a
tail, tilt a head. You decide where the points go, so the mesh follows the character instead of an even
grid.

## Draw the mesh

1. Import a picture with **File → Import → Image…** and keep its layer active. A PNG with a transparent
   background works best.
2. Go to frame 0, the setup frame, and pick **Warp** (**G**).
3. Click around the part that should move. Each click adds a point connected to the one before. Place
   points on both sides of a joint, such as above and below an elbow.
4. Click the first point again to close the outline. Press **Esc** to start a new line somewhere else.
5. Put a few points around the parts that should **stay still**, such as the body next to the arm.

<img src="../images/rig-draw-mesh.png" alt="A mesh drawn around the arm and the body of a character" width="1100">

kare puts the picture in a **warp layer** by itself. While you draw:

- Click a **point** to connect the line to it.
- Click a **line** to add a point on it. Where two lines cross, kare adds a point.
- Drag a **point** to place it better. The picture doesn't bend yet. **Shift**+click selects several points
  to place them together.
- Select a point and press **Delete** to remove it.

## Bend the picture

1. Go to a later frame. Keep the same tool.
2. Drag the points. The picture follows, and kare adds the keys.

<img src="../images/rig-draw-mesh-bent.png" alt="The arm raised by dragging the points of the mesh" width="1100">

Select several points with **Shift**+click or a box to move them together. **Soft radius** in the options
bar makes the points around them follow. **Reset mesh** in the **Warp** section puts the points back where
you drew them.

What the tool does depends on the frame: on frame 0 it draws and places the mesh, on later frames it bends
the picture. You can go back to frame 0 at any time to add or move points; the animation stays.

## Tips

- The picture bends in straight pieces between the points. For a rounder bend, add more points around the
  joint.
- A single line through the middle of an arm or a tail is enough for a quick bend: the picture around it
  turns with the line.
- Parts outside the mesh follow the nearest line. If something moves that shouldn't, put a few points
  around it and leave them where they are.
- The mesh also bends drawings, groups and skeletons, and works in actions, so a dial can drive it (see
  [Smart Warp](smart-warp.md)).
- To go back to an even grid, click **Use a grid** in the **Warp** section. To draw your own mesh on a
  layer that has a grid, click **Draw a mesh instead**.

## Related

- [Smart Warp](smart-warp.md)
- [Import artwork](../files/import-artwork.md)
- [Bind drawings to bones](bind-drawings.md)

<!-- nav -->

---

[← Smart Warp](smart-warp.md) · [Contents](../README.md) · [Switch layers →](../frame-by-frame/switch-layers.md)

<!-- /nav -->
