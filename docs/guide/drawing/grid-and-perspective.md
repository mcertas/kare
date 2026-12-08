# Grid and perspective guide

Two guides help you draw precisely: a **grid** that points snap to, and a **perspective guide**
for streets, rooms and buildings. Both are shown only in the editor; they are never exported.

## Use the grid

1. Choose **View → Toggle Grid** (**'**). A faint grid appears over the page.
2. Draw or drag. While the grid is on, points snap to it:
   - new points from **Add Point**, the corners of **Rectangle** and **Ellipse**, and the ends of
     new bones with **Add Bone**;
   - points you drag with **Select**, **Move** or **Curve**: the point nearest to where you
     grabbed lands on the grid and the other selected points move with it;
   - whole layers moved with **Transform Layer**, which move in grid steps.

<img src="../images/draw-grid.png" alt="The grid over the page" width="1012">

- Hold **Alt** while dragging to place freely (except with Rectangle and Ellipse, where Alt draws
  from the center). Arrow keys always nudge by 1 unit.
- **View → Toggle Snap to Grid** (**Shift+'**) turns snapping off while keeping the grid visible.
  Hiding the grid turns snapping off too.
- Set the grid spacing in **File → Document Settings… → Grid**. It is kept in this browser, not
  in the project file.

## Set up a perspective guide

1. Pick the **Perspective** tool (**9**, next to Camera on the toolbar).
2. In the options bar, choose **1 Point**, **2 Points** or **3 Points** (1). Or click the page to
   add a one-point guide where you click.
   - **1 Point** — one vanishing point: straight-on views such as a road or a corridor.
   - **2 Points** — two vanishing points on the horizon: the corner of a building or a room.
   - **3 Points** — a third point above or below: looking up at or down from a tall building.
3. Drag a vanishing point to move it, or drag the horizon to move it up or down. **Shift** moves a
   point only across or only up and down.

<img src="../images/draw-perspective.png" alt="A two-point perspective guide and three lines snapped to it" width="1100">

The guide shows the horizon and faint lines running to each vanishing point. A vanishing point
outside the view shows as an arrow at the view's edge; zoom out to drag it. **Remove** deletes
the guide. Every scene has its own guide, saved in the project file.

## Draw along the perspective

1. Turn on **Snap lines** (2) in the Perspective tool's options bar, or choose **View → Snap to
   Perspective**.
2. Draw with **Pencil**, **Paint Brush** or **Raster Eraser**. Start toward a vanishing point,
   along the horizon or straight up or down.

After a few pixels, kare picks the guide line closest to the direction you started in, and the
rest of the line follows it. While you draw, the line it follows is shown dashed. Hold **Alt**
when you start to draw freely.

**View → Show Perspective** hides or shows the guide.

## Related

- [Drawing basics](drawing-basics.md)
- [Navigate the canvas](../workspace/canvas-navigation.md)

<!-- nav -->

---

[← Line styles](line-styles.md) · [Contents](../README.md) · [Raster painting →](raster-painting.md)

<!-- /nav -->
