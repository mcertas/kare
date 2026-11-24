# ADR 0052 — Touch gestures and the tablet layout

- Status: Accepted
- Date: 2026-11-24

## Context

The 2.x roadmap aims at tablets and phones. kare's desktop layout (two-column toolbar, wide side
panel, tall timeline) leaves little room for the canvas on a tablet and has small targets for a
finger. Drawing apps on tablets have converged on a few conventions: the canvas fills the
screen, settings open on demand, the non-drawing hand reaches size and undo on the edge of the
screen, and fingers navigate while the pen draws. Procreate is the best-known example, but it is
a painting app with no timeline; copying its look would neither fit an animation program nor
be appropriate.

## Decision

1. **Gestures** (`app/src/gestures.ts`, pure and unit-tested): two fingers pan and pinch-zoom; a
   short, still tap with two fingers undoes and with three fingers redoes. Without a pen one
   finger draws, and the drawing is cancelled (as with Esc) when a second finger touches. Once a
   pen has been seen, touches never draw (palm rejection, added in 2.9) and one finger
   pans as well. Canvas rotation is left for later: it needs a rotated viewport in the renderers.
2. **A tablet layout, not a separate app.** The same components are arranged by a second CSS
   grid on `.app.tablet`: the toolbar becomes an edge strip (active tool → tool picker, line
   width slider, brush size, undo, redo); the side panel opens as a drawer over the canvas, from a
   layers button at the right end of the options bar (2.10.1); the timeline collapses to its
   controls and ruler and expands on demand; controls get larger targets. A left-handed option mirrors the strip. The desktop layout is unchanged.
3. **When.** The layout follows `(pointer: coarse)` by default and can be forced on or off from
   **View → Toggle Tablet Layout**; the choice is a browser preference, not part of the file.
4. **Own design.** kare borrows the conventions above, not another app's appearance: its own
   icons, colours and arrangement, with the timeline kept on screen because it is the heart of
   an animation program.

## Consequences

- Tablets get a canvas-first screen without a second code base; every tool, panel and dialog
  keeps working in both layouts.
- Gestures and the layout are tested in Chromium (DevTools touch events) and the layout also in
  WebKit; real devices (iPad) still need hands-on testing.
- Phones need a further simplified view (later); canvas rotation needs renderer support.
