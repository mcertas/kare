# Smart Warp

A **warp layer** puts a bendable mesh around other layers. Moving the mesh points bends
everything inside smoothly: shapes, nested groups, bone layers and images. Combined with an
action, a single dial can bend a drawing, for example to turn a head. This is kare's version of
Moho's Smart Warp.

Open **Help → Open Example: Head Turn** to see a face that turns left and right with a warp
mesh and one dial.

## Wrap a layer in a warp

1. Make the layer (or group) you want to bend the active layer.
2. Under the layer list, choose **More layer types (+ ▾) → Warp**.
3. kare wraps the layer in a new warp layer with a 4 × 4 mesh that reaches a little beyond the
   drawing, selects it and switches to the **Warp Mesh** tool (G).

## Bend with the Warp Mesh tool (G)

1. Make the warp layer active and pick **Warp Mesh** (G).
2. Click a mesh point to select it. Shift+click adds to the selection; drag on empty space to
   box-select; Ctrl+A selects all points.
3. Drag the selected points. Arrow keys nudge them by 1 unit (10 with Shift).

<img src="images/warp.png" alt="The warp mesh around a face" width="1012">

The bend is smooth across the whole mesh; it does not break at cell borders, and outside the
mesh the drawing follows the nearest edge without tearing.

Mesh points behave like shape points: on frames after 0 they get keys automatically and show
up in the timeline and the curve editor. On frame 0, moving them (before they have keys)
changes the resting bend.

## Soft selection

With soft selection, the points around your selection follow along, less and less with
distance. It makes large, gentle bends easy.

- Press `]` to turn soft selection on, and again to make its area larger.
- Press `[` to make it smaller, and eventually turn it off.

While it is on, the area of influence is shown as a circle on the canvas.

## Mesh settings

When a warp layer is active, the **Warp · _name_** section offers:

- **Mesh** **Columns** and **Rows**: the number of cells (1 to 32 each). More cells give finer
  control.
- **Fit to content**: fits the mesh around the drawings inside.
- **Reset mesh**: moves all mesh points back to their rest place on this frame.
  With points selected the button becomes **Reset selected**.

Changing the cell count or using **Fit to content** rebuilds the mesh. The current bend is
kept, but the mesh's keys (also those in actions) are removed, so kare asks first.

## Make a head turn

1. Draw the face (eyes, nose, mouth, outline) on one layer or in a group.
2. Wrap it with **More layer types (+ ▾) → Warp**.
3. On a bone layer, draw a bone to use as the dial, select it with **Manipulate Bones** (M)
   and click **New action** in **Animation → Actions…**. Double-click the action to name it
   "Turn Right", and set its **From°** / **To°** to 0 and 45.
4. Make the warp layer active. On the action's last frame, use **Warp Mesh** (G), with soft
   selection if you like, to push the features to the right and squeeze that side of the
   face.
5. Click **Done**. Select the dial bone again and make a second action, "Turn Left", with
   **From°** / **To°** set to 0 and −45. Bend the mesh to the left on its last frame.
6. Click **Done**, then turn the dial in the **Dials** section on different frames of the main
   animation. See [Actions and dials](actions.md) for more.

## Known limitations

- The warp moves the points of shapes, as in Moho. A shape with only a few points (a simple
  rectangle, for example) bends less from points in the middle of the mesh. Detailed drawings
  and images bend smoothly.

<!-- nav -->

---

[← Actions and dials](actions.md) · [Contents](README.md) · [Switch layers and audio →](switch-and-audio.md)

<!-- /nav -->
