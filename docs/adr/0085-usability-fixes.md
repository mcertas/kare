# ADR 0085 — Fixes from trying kare as an animator

- Status: Accepted
- Date: 2026-12-16

## Context

Drawing, rigging and animating an arm from an empty project, in a 1366 px wide window, showed places
where kare was silent or sent the user the wrong way. The list is in the roadmap; this records the
choices that change how something behaves.

## Decision

1. **The timeline follows the playhead.** While stopped it scrolls just enough to show the playhead;
   while playing it turns the page. It only acts when the frame changes, so scrolling away to look at
   something stays possible.
2. **Timeline zoom** is a view preference (0.5–60 pixels per frame): Ctrl+wheel around the pointer, the
   buttons around the playhead, and a button that fits the whole animation.
3. **The toolbar has three columns in windows lower than 820 px,** so the bone tools are never hidden
   below the edge. Higher windows keep the paired two columns.
4. **Choosing a bone tool while a drawing inside a skeleton is active makes the skeleton active.** Bone
   tools work only on bone layers, so there was nothing else it could mean. Paint Weights stays on the
   drawing. Outside a skeleton the options bar offers the project's skeletons or a new one around the
   drawing.
5. **Clicking a drawing on another layer with Select makes its layer active** and selects the shape.
   This happens only for a click where the active layer has nothing; dragging still box-selects, and
   other tools still never change the layer. Moho has a separate setting for this; locked and hidden
   layers are skipped.
6. **A skeleton without drawings says so** while posing and offers to put one in, bound with bending.
7. **Few points, no bend:** when a flexibly bound drawing has edges longer than 3/4 of the shortest bone
   that bends it, the Bones section offers to add points. The look doesn't change; edges with animated
   or hand-bound points are left alone, as in Liquify.
8. **New Drawing (Shift+N) on a plain vector layer asks** to make it frame-by-frame instead of doing
   nothing.
9. Warning and error texts have their own colors per theme (`--warn`, `--error`), at least 4.5:1
   against the background.

## Consequences

- No file format change.
- `refineUnderBrush` is now shared by Liquify and the bending helper. (Liquify was removed later; the
  helper is `refineEdges`.)
