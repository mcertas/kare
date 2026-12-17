# Points and curves

Every shape is made of points. Each point has two **handles** that decide how the curve bends
through it. Shaping a drawing means moving points, bending their handles, and adding, joining or
removing points.

## Bend a curve with the Curve tool

1. Select one or more points with **Select** (**V**).
2. Pick **Curve** (**C**). The handles of the selected points appear: thin lines ending in small
   circles.
3. Drag a handle's tip to bend the curve.
4. **Alt+drag** a handle to break the pair, so the two sides of the point bend on their own.
5. **Alt+drag** from a point that has no handles to pull a new handle out of it.

<img src="../images/draw-curve.png" alt="The handles of four selected points; Smooth in the Points section" width="1400">

You can also drag a point itself with the Curve tool to move it.

## Smooth and sharpen points

When points are selected, the side panel shows the **Points** section:

- **Smooth** (1) computes the handles from the neighboring points, so the curve runs smoothly
  through them.
- **Sharpen** removes the handles and makes a sharp corner.

## Join points with Weld

1. Pick **Weld** (**J**).
2. Drag a point onto another point. It snaps onto the target as you get close (a circle shows the
   target).
3. Release to join them.

Joining the two ends of one line closes and fills the shape; joining the ends of two lines makes
them one line. Points that are not line ends are just placed on top of the target.

## Reshape with Magnet

1. Pick **Magnet** (**Q**).
2. Drag anywhere on a drawing. The points under the circle follow, less the farther they are from where you
   grabbed, so a line bends smoothly.
3. Change the size of the circle with **Size** (1) in the options bar, or press **[** and **]**.

<img src="../images/draw-magnet.png" alt="A line pulled with Magnet; its size in the options bar" width="1100">

Magnet moves the points a drawing has. Where a long edge has too few points to bend, add some on the line
with **Add Point** first.

## Remove points with Simplify

1. Pick **Simplify** (**K**).
2. Click a shape. Points it doesn't need are removed while its look stays the same.
3. Change **Strength** (1) in the options bar until you like the result. A low value keeps more detail,
   a high value leaves fewer points. The count (2) shows how many points were there and how many are
   left.

<img src="../images/draw-simplify.png" alt="Strength and the point count of Simplify in the options bar" width="1100">

Every strength is worked out from the shape as it was before the click, so lowering the value brings
points back. The click and the changes after it are one undo step. Once you edit something else or pick
another tool, the result stays as it is; click the shape again to simplify it further.

If the shape is selected, all selected shapes are simplified. The **[** and **]** keys also make it
gentler or stronger. Points you curved by hand and the ends of open lines are kept. Simplify is useful
after drawing with Pencil.

## Related

- [Select and move](select-and-move.md)
- [Line styles](line-styles.md)

<!-- nav -->

---

[← Select and move](select-and-move.md) · [Contents](../README.md) · [Fill and stroke →](fill-and-stroke.md)

<!-- /nav -->
