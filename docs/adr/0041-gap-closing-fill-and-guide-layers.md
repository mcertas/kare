# ADR 0041 — Gap-closing fill and guide layers

- Status: Accepted
- Date: 2026-11-20

## Context

kare 1.14 improves the drawing workflow. Lines drawn with Pencil or Freehand rarely form one
closed shape: they cross, or they almost meet. Until now Paint Bucket could only color an
existing closed shape, so filling such a drawing meant tracing the area again. Animators also
need drawings that help while working (rough sketches, reference poses, guides) but must not
appear in the result.

## Decision

1. **Fill by raster search, result as vector.** `findFillArea` (core, DOM-free and pure)
   draws the active layer's shapes as they look on the current frame (fills by their fill
   rule, every contour as its stroke outline, at least 1.5 cells wide) into a grid of about one
   screen pixel per cell, at most 1.5 million cells (cells grow on large drawings). From the
   clicked cell a 4-connected flood fill finds the area; reaching the grid's edge means the area
   is not closed. The outline of the result is traced with marching squares, the rings become a
   region (even-odd, so shapes inside stay as holes) and are simplified to contours with the
   same code as Blob and Erase.
2. **Gaps are closed by growing the lines.** With a gap size, the lines are grown by half of it
   (a Euclidean distance transform), so openings up to that size close. The area found is then
   grown back by the same amount plus one cell, but only through cells that are not lines and
   stay connected to it, so the fill reaches the lines without leaking through a thin line into
   the next area. It also covers one cell under the lines to hide the seam. If the grown lines
   cover the clicked cell (a narrow area), the search is repeated with half the growth and then
   none. The sizes Off / Small / Medium / Large are 0 / 6 / 14 / 28 screen pixels, so they act
   the same at every zoom; the choice is an editor preference, not saved in the file.
3. **The fill is an ordinary shape.** It is inserted just under the lowest shape that borders
   it, without a line, with the "evenodd" fill rule. One command, one undo step. Clicking an
   existing shape or a line keeps the earlier behavior.
4. **Guide layers are an optional `guide` flag on any layer** (format 8, ADR 0018), inherited by
   children like visibility. Evaluation keeps them, with `guide` on every resolved layer; the
   renderer drops them in output mode (exports, player, web pages, thumbnails) and in onion
   skin ghosts, and draws them at half opacity in the editor. Lottie export skips them too.

## Consequences

- Filling is a single click even on sketchy line art, but the fill's outline is only as exact as
  the grid (about a pixel at the zoom of the click); its edge hides under the lines.
- A fill through a closed gap bulges out of the opening by up to half the gap size.
- The fill does not follow later changes to the lines; it is a separate shape (as in Moho).
- Older versions open files with guide layers and draw them normally.
