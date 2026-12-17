# Smart Warp

A **warp layer** puts a bendable mesh around other layers. Moving the mesh points bends everything
inside smoothly: shapes, groups, bone layers and pictures. Combined with an action, a single dial can
bend a drawing — for example, to turn a head.

> **Tip:** To bend a part of an imported picture, such as an arm, draw your own mesh over it: see
> [Bend a picture with a drawn mesh](draw-mesh.md).

> **Tip:** Open **Help → Open Example: Head Turn** to see a face that turns left and right with a
> warp mesh and one dial.

## Wrap a layer in a warp

1. Make the layer (or group) you want to bend the active layer.
2. Under the layer list, choose **More layer types → Warp**.

kare wraps the layer in a new warp layer, goes to frame 0 and switches to the **Warp** tool (**G**). Now
choose how to bend it:

- **Draw your own lines** along the shape of the picture. See [Bend a picture with a drawn mesh](draw-mesh.md).
- For an even grid, as on the rest of this page, click **Use a grid** in the **Warp** section of the side
  panel. You get a 4 × 4 mesh that reaches a little beyond the drawing.

## Bend with the Warp tool

1. Make the warp layer active and pick **Warp** (**G**).
2. Click a mesh point to select it. **Shift**+click adds to the selection; drag on empty space to
   select with a box; **Ctrl+A** selects all points.
3. Drag the selected points. Arrow keys nudge them by 1 unit (10 with **Shift**).

<img src="../images/warp.png" alt="The warp mesh around a face" width="1012">

The bend is smooth across the whole mesh: it doesn't break at cell borders, and outside the mesh the
drawing follows the nearest edge without tearing.

Mesh points behave like shape points: on frames after 0 they get keys automatically and show in the
timeline and the curve editor. On frame 0, moving them (before they have keys) changes the resting
bend.

## Use soft selection

With soft selection, the points around your selection follow along, less and less with distance. It
makes large, gentle bends easy.

- Set **Soft radius** in the options bar; 0 turns soft selection off.
- Or press **]** to turn it on and make its area larger, and **[** to make it smaller and eventually turn
  it off.

While it is on, its area is shown as a circle on the canvas.

## Mesh settings

When a warp layer is active, the **Warp · _name_** section offers:

<img src="../images/rig-warp-section.png" alt="The Warp section of the side panel" width="291">

- **Mesh Columns** and **Rows** — the number of cells (1 to 32 each). More cells give finer control.
- **Fit to content** — fits the mesh around the drawings inside.
- **Draw a mesh instead** — replaces the grid with a mesh you [draw yourself](draw-mesh.md).
- **Reset mesh** — moves all mesh points back to their rest place on this frame. With points
  selected, it becomes **Reset selected**.

Changing the cell count or using **Fit to content** rebuilds the mesh. The current bend is kept, but
the mesh's keys (also those in actions) are removed, so kare asks first.

## Make a head turn

1. Draw the face (eyes, nose, mouth, outline) on one layer or in a group.
2. Wrap it with **More layer types → Warp** and click **Use a grid** in the **Warp** section.
3. On a bone layer, draw a bone to use as the dial. Select it with **Manipulate Bones** and click
   **New action** in **Animation → Actions…**. Name the action "Turn Right" and set **From°** and
   **To°** to 0 and 45.
4. Make the warp layer active. On the action's last frame, use **Warp** (with soft selection if
   you like) to push the features to the right and squeeze that side of the face.
5. Click **Done**. Select the dial bone again and make a second action, "Turn Left", from 0 to −45.
   Bend the mesh to the left on its last frame.
6. Click **Done**, then turn the dial in the **Dials** section on different frames of the main
   animation.

> **Note:** The warp moves the points of shapes. A shape with only a few points (a simple rectangle)
> bends less from points in the middle of the mesh; detailed drawings and pictures bend smoothly.

## Related

- [Actions and dials](actions-and-dials.md)
- [Layers basics](../layers/layers-basics.md)

<!-- nav -->

---

[← Actions and dials](actions-and-dials.md) · [Contents](../README.md) · [Bend a picture with a drawn mesh →](draw-mesh.md)

<!-- /nav -->
