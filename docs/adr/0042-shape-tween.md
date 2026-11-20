# ADR 0042 — Shape tween

- Status: Accepted
- Date: 2026-11-20

## Context

Animators often need one drawing to turn into another with a different number of points (a
circle into a star, a closed mouth into an open one). kare animates each point's position on
its own channel, like Moho, so two outlines with different points cannot be keyed directly.
Two designs were considered: a live morph (the target stays a separate, hidden shape and a new
"morph" channel blends the two on every frame), or a command that writes ordinary keys.

## Decision

1. **Shape tween is a command that writes keys** (`createShapeTween` in core). The start shape
   is rebuilt with points that fit both outlines; each point gets a position key on the start
   frame (start outline) and the end frame (end outline), fill, line color and line width are
   keyed when they differ, and the end shape is deleted. One undo step. The file format does not
   change, and everything that works on keys (interpolation, curve editor, actions, bones,
   motion path, exports including Lottie) works on a shape tween.
2. **Common points.** Both contours are parametrised by arc length (0–1). The points are evenly
   spaced samples (twice the larger number of points, 16–48, whatever the size) plus every
   vertex of both contours. Points are `auto`, so their handles follow their neighbours on
   every frame; each sharp corner (over
   35°) of either shape gets two extra points very close to it so it stays sharp, and a corner
   in both shapes is a `corner` point.
3. **Alignment.** The end contour is turned to the same direction as the start contour (by the
   sign of its area; for open lines, whichever direction moves the ends least), and for closed
   contours the start offset is chosen (128 tries) that moves the points least relative to the
   shapes' centers, so the shape does not twist.
4. **Several contours.** Closed contours pair with closed ones and open with open, largest
   first. A contour without a partner shrinks to its own center (start shape) or grows from it
   (end shape).
5. **Losses are announced.** Keys and bone bindings of the start shape's old points, hidden
   edges and point widths are not carried over; the app asks before replacing keys or bindings.

## Consequences

- Shape tweens are ordinary animation and can be edited key by key; the end shape can be changed
  afterwards only by moving points on the end frame (as in Moho).
- The rebuilt shape has more points than either original; it is a close approximation of the
  start outline (exact at vertices and samples, curves follow `auto` handles).
- There are no manual "shape hints" yet; if automatic matching is not good enough for some
  drawings, hints can be added later as an option of the command.
