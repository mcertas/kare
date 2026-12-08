# Motion path

The motion path draws the path a layer travels through the frames, right on the canvas. It shows
the spacing of the motion at a glance, and you can reshape the motion by dragging the path.

## Show the motion path

1. Select the layer — or, on a bone layer, select a bone.
2. Choose **View → Toggle Motion Path** (**Shift+P**).

<img src="../images/anim-motion-path.png" alt="The motion path of the bouncing ball" width="1012">

- The path follows the active layer's pivot, or the tip of the selected bone.
- Each frame is a small dot: dots close together mean slow motion, far apart mean fast.
- Squares mark the frames with keys; a ring marks the current frame.
- The path includes everything that moves the layer: its own keys, its groups, bones, actions,
  layer time and the camera.
- In long animations the path shows up to 120 frames around the current frame.

## Reshape the motion on the path

You can edit the path with any tool picked:

- Drag a **square** (a key) to move the layer there on that frame. The key's X and Y change.
- Drag a **dot** between keys to make a new key on that frame.
- For a bone, dragging a point turns the bone on that frame so its tip follows the pointer.

Each drag is one undo step; **Esc** while dragging cancels it.

## Related

- [The curve editor](curve-editor.md)
- [Keys and frames](keys-and-frames.md)

<!-- nav -->

---

[← The curve editor](curve-editor.md) · [Contents](../README.md) · [Shape tween →](shape-tween.md)

<!-- /nav -->
