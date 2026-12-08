# ADR 0077 — Perspective guide

- Status: Accepted
- Date: 2026-12-08

## Context

Backgrounds (streets, rooms, buildings) are drawn in perspective. Other drawing programs offer
perspective rulers or drawing guides; kare had only the square grid. The owner asked for a
perspective tool after deciding against a separate review (drawover) feature.

## Decision

1. **The guide belongs to the scene and is saved with it** (optional `perspective` on the
   document and on each scene's content): `kind` (1, 2 or 3 vanishing points) and always three
   vanishing points in world coordinates, so switching the kind keeps the points. The horizon is
   the horizontal line through the first point (1 point) or the line through the first two. The
   format stays 10 (an optional field older versions ignore). It is not animated and does not
   follow the camera.
2. **A Perspective tool edits it** (shortcut 9, next to Camera): drag a vanishing point or the
   horizon; with no guide, clicking adds a 1-point guide there. The options bar chooses 1, 2 or
   3 points, removes the guide and turns on **Snap lines**. Edits go to the main document even
   while an action is edited; inside a symbol (other coordinates) the guide is hidden and cannot
   be edited.
3. **Showing and snapping are editor preferences** (**View → Show Perspective**, **View → Snap to
   Perspective**), like the grid. The guide is drawn on the editor overlay only: rays from each
   vanishing point clipped to the page, the horizon, and an arrow at the view's edge for a point
   outside it. It never reaches exports or the player.
4. **Snapping happens in the editor, not in each tool.** A tool opts in (`perspectiveSnap`:
   Pencil, Paint Brush, Raster Eraser). When a stroke starts, the editor holds the moves back
   until the pointer has gone 8 screen pixels, picks the guide line through the start point
   closest to that direction (toward a vanishing point; with 1 point also horizontal and vertical,
   with 2 points also perpendicular to the horizon), and projects the rest of the stroke onto it.
   Alt at that moment draws freely. The tools get corrected events and need no code of their own.

## Consequences

- Curved strokes are not possible while snapping is on; turn it off or hold Alt.
- Vanishing points far outside the view must be dragged after zooming out; the edge arrows show
  where they are.
- Shape tools (Rectangle, Add Point) don't snap to perspective yet.
