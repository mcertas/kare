# ADR 0088 — Dragging with Add Point makes a smooth corner

- Status: Accepted
- Date: 2026-12-17

## Context

Every point placed with Add Point was a sharp corner, and curves had to be added afterwards with Curve
or Smooth. Dragging moved the new point, as in Moho. The user asked for the way Illustrator's Pen works.

## Decision

1. A click adds a sharp corner. Pressing and dragging pulls the handles out of the new point: the drag
   sets their direction and length. Up to 4 screen pixels still count as a click.
2. **Shift** turns in 45° steps. **Alt** pulls only the handle of the next line, so the line can arrive
   smoothly and leave at an angle.
3. Dragging while closing a shape bends the first point too. The line that already leaves it keeps its
   handle length.
4. **A deliberate difference from Moho:** a new point can't be moved in the same drag. Dragging a point
   that already exists, or one inserted into a line, still moves it.
5. The Curve tool stays: it edits the handles of points that are already drawn.

## Consequences

- The preview of the next line is curved when the last point has a handle.
- The point and its curve are one undo step.
