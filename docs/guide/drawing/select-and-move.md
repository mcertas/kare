# Select and move

To change part of a drawing, first select it: a single point, several points, or whole shapes.
The selected points show as filled blue squares.

## Select with the Select tool

1. Pick **Select** (**V**).
2. Do one of the following:
   - Click a **point** to select it.
   - Click a **fill** to select the whole shape.
   - Drag on empty space to select every point inside the box.
   - Hold **Shift** while clicking to add to or remove from the selection.
3. Drag the selection to move it.

<img src="../images/drawing-select.png" alt="Shapes with all their points selected" width="1012">

To keep busy drawings readable, points show only on the shapes you have selected and on the shape
under the pointer. **View → Show All Points** shows the points of every shape on the active layer.

## Select an area with Lasso

**Lasso** (**3**) selects the points inside an area of any shape. Pick the shape of the area in
the options bar (1):

- **Lasso** — drag a freehand line around the points.
- **Rectangular** and **Elliptical** — drag from one corner of a box to the other.
- **Polygonal** — click the corners one by one, then click the first corner again (or press
  **Enter**) to close. **Backspace** removes the last corner, **Esc** cancels.

<img src="../images/draw-lasso.png" alt="Lasso with the rectangular shape, two shapes partly selected" width="1100">

Hold **Shift** to add to the selection and **Alt** to remove from it. On a drawing inside a bone
layer, Lasso is also how you bind points to bones (see [Bind drawings to bones](../rigging/bind-drawings.md)).

## Move, rotate, scale and nudge

- **Move** (**T**): drag anywhere to move the selected points. With nothing selected, the point
  or shape you click is moved.
- **Rotate** (**2**): drag to turn the selected points around their center; hold **Shift** to
  turn in 15° steps. With nothing selected, click a shape to select and turn it, or drag on empty
  space to turn the whole layer around its pivot.
- **Scale**: click a shape, then drag a corner of the box to make it bigger or smaller, or the middle of
  a side to change only its width or height. It scales around its center; hold **Alt** to keep the
  opposite side in place. Type an exact size in **W** and **H** in the options bar. With nothing
  selected, drag on empty space to scale the whole layer around its pivot.
- **Arrow keys** nudge the selection by 1 unit, **Shift+arrow** by 10.

<img src="../images/draw-rotate.png" alt="The selected shapes turned with Rotate" width="1012">

<img src="../images/draw-scale.png" alt="A shape with the handles of Scale and its size in the options bar" width="1100">

> **Note:** To animate the size or the angle of a round shape, transform its layer (press **Esc** first
> so that nothing is selected). Keys hold the positions of points, not the curves between points you
> shaped by hand.

## Keys for the selection

| Key                                | Action                                               |
| ---------------------------------- | ---------------------------------------------------- |
| **Ctrl+A**                         | Select everything on the active layer                |
| **Esc**                            | Clear the selection; while dragging, cancel the drag |
| **Delete** or **Backspace**        | Delete the selected points                           |
| **Ctrl+C**, **Ctrl+X**, **Ctrl+V** | Copy, cut and paste the selected shapes              |
| **Ctrl+D**                         | Duplicate the selected shapes                        |

With nothing selected, copy, cut, paste and duplicate work on the whole active layer. Shapes
pasted into a layer of the same skeleton keep their bone bindings.

## Flip and copy the style

- **Edit → Flip Horizontally** and **Flip Vertically** mirror the selected shapes, or the whole layer
  when nothing is selected.
- **Edit → Copy Style** (**Ctrl+Alt+C**) takes the colors, width and brush of a shape; select other
  shapes and choose **Paste Style** (**Ctrl+Alt+V**) to give them the same look.

Both are also in the [right-click menu](../workspace/right-click-menus.md) of a shape.

## Related

- [Points and curves](points-and-curves.md)
- [Transform layers](../layers/transform-layers.md)

<!-- nav -->

---

[← Draw freehand](pencil-blob-erase.md) · [Contents](../README.md) · [Points and curves →](points-and-curves.md)

<!-- /nav -->
