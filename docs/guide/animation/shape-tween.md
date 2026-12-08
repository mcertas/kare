# Shape tween

A shape tween turns one drawing into another over a number of frames: a circle into a star, a
closed mouth into an open one, a puddle into a splash. The two shapes may have any number of
points; kare matches their outlines for you.

## Create a shape tween

1. Draw both shapes on the same layer: the start shape and, next to it or on top of it, the end
   shape.
2. Go to the frame where the change should start.
3. Select both shapes with **Select** (**V**): drag a box around them, or **Shift**+click them.
4. In the **Shape Tween** section of the side panel (1), check the direction: by default the lower
   shape turns into the upper one; click the direction button to swap them.
5. Set **Length (frames)**.
6. Click **Create tween**.

<img src="../images/anim-shape-tween.png" alt="A circle and a pentagon selected; the Shape Tween section" width="1400">

Play the animation: the start shape changes into the end shape over the length you set.

## What happens

- The start shape gets new points that fit both outlines. They are keyed on the current frame with
  the start outline and on the last frame with the end outline.
- The end shape is removed; it lives on as those keys.
- Fill color, line color and line width get keys too when they differ.
- The outlines are matched so that the shape doesn't twist on its way, and corners stay sharp. A
  hole or part that only one shape has grows out of (or shrinks into) its own middle.

Afterwards everything works as with keys you make yourself: change the interpolation, shape the
timing in the curve editor, or move points on the last frame to change the end shape. Creating the
tween is one undo step.

> **Note:** Keys and bone bindings of the start shape's old points are not carried over; kare asks
> before it replaces them. Hidden edges and varying line width are not kept either.

## Related

- [Keys and frames](keys-and-frames.md)
- [Points and curves](../drawing/points-and-curves.md)

<!-- nav -->

---

[← Motion path](motion-path.md) · [Contents](../README.md) · [Onion skin →](onion-skin.md)

<!-- /nav -->
