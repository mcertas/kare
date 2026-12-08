# The curve editor

The curve editor shows how each animated value changes over time, as a line you can shape. What
you see in the curves is exactly what plays. Use it to fine-tune timing and spacing.

## Open the curve editor

1. Select the layer whose animation you want to see.
2. Click **Curves** (next to **Keys**) in the timeline.

<img src="../images/curves.png" alt="The Curves view of the Bouncing Ball example" width="1012">

Each animated value is a colored curve; keys are circles on it. A point's position is two curves,
X and Y. Switching to Curves makes the timeline taller if the curves would have too little room.

## Edit curves

- Drag a key up or down to change its value, or left and right to change its frame.
- Select a **Bezier** key and drag its two handles to shape the speed of the motion.
- Click a property name on the left to show or hide its curve.
- Expand other layers with **▸** to add their curves too.

## Read the speed graph

Click **Speed** (next to **Curves**) to see how fast each value changes instead of the value
itself. The height of the line is the change per frame, and the dashed line is 0.

<img src="../images/anim-speed.png" alt="The speed graph of the Bouncing Ball example" width="1012">

- A flat line is a steady speed; a slope speeds up or slows down; a hill eases in and out.
- At 0 the value stands still. Below 0 it moves the other way (down, left, back).
- A sudden jump in the line is a sudden change of speed, such as a bounce.

Click a key to select it and go to its frame. To change values and handles, click **Speed** again
to go back to the value curves.

## Related

- [Interpolation](interpolation.md)
- [Motion path](motion-path.md)

<!-- nav -->

---

[← Interpolation](interpolation.md) · [Contents](../README.md) · [Motion path →](motion-path.md)

<!-- /nav -->
