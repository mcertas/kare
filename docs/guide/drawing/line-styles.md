# Line styles

Lines in kare can change thickness along their length, hide or lose parts of their edge, wobble
like hand-drawn lines, and draw themselves on over time. The **Shape** section of the side panel
also controls which shape is on top and how shapes combine.

## Make a line thick and thin

1. Pick **Line Width** (**I**).
2. Drag a point to the right to thicken the line there, or to the left to thin it. The width
   changes smoothly between points; dragging all the way left makes the line vanish at that point.
3. To change several points together, select them first (**Shift**+click). For an exact value, type it in
   **Thickness %** in the options bar; 100% is the shape's own **Width**.
4. To change the points around them too, set a **Soft radius** in the options bar: nearby points follow,
   less the farther away they are. 0 turns it off. The **]** and **[** keys make it larger and smaller.

<img src="../images/draw-line-width.png" alt="A line thinned at its start and thickened in the middle" width="1012">

The point widths multiply the shape's **Width**, so changing **Width** later keeps the thick and
thin parts. With a pen, the pressure sets these widths while you draw with Pencil.

## Hide or delete edges

- **Hide Edge** (**H**): click the line between two points to hide it. The fill stays, so you can
  draw shapes whose outline is open on one side (a cheek, a fold in cloth). Click the hidden edge
  again to show it.
- **Delete Edge** (**D**): click the line between two points to remove it. A closed shape opens
  there and loses its fill; an open line splits in two.

The edge under the pointer is highlighted before you click.

## The Shape section

Select shapes to see the **Shape** section in the side panel.

<img src="../images/draw-shape-section.png" alt="The Shape section of the side panel" width="291">

### Change the stacking order

**To front**, **Forward**, **Backward** and **To back** change which shape is drawn on top of the
others on the same layer. (To change the order of whole layers, see [Layers basics](../layers/layers-basics.md).)

### Cut holes and combine shapes

- **Fill rule** decides how overlapping parts of one shape are filled: **Even-odd (nested =
  hole)** leaves a hole where a part lies inside another; **Nonzero** fills it, depending on the
  direction the parts were drawn.
- **Combine (cut holes)** merges the selected shapes into one shape. Shapes inside other shapes
  become holes, like the hole in a donut or in the letter O.
- **Separate pieces** does the opposite: parts of a shape that don't touch become shapes of their own, so
  you can select and move them one by one. Holes stay with the part they are in.

### Wobble

**Wobble** makes a shape's points jitter a little on every frame, like a hand-drawn line that
"boils". **Amount** is how far the points move (0 turns it off); **Every** sets how many frames
each wobble lasts (2 is typical for animation drawn "on twos"). The same frame always looks the
same, in the editor, the player and exports.

### Exposure: draw a line on

**Exposure** draws only part of a line, measured along its length: **Start %** and **End %**.

1. On frame 0, set **End %** to `0`. The line disappears.
2. Go to a later frame and set **End %** to `100`.

Play the animation: the line draws itself on, like handwriting. Animate **Start %** too, and a
short piece travels along the line. The fill is not affected.

## Related

- [Points and curves](points-and-curves.md)
- [Brushes](brushes.md)

<!-- nav -->

---

[← Gradients and textures](gradients-and-textures.md) · [Contents](../README.md) · [Grid and perspective guide →](grid-and-perspective.md)

<!-- /nav -->
