# ADR 0002 — Editor and tool system

- Status: Accepted
- Date: 2026-10-30

## Context

As of v0.2 the user can add, select, and move points on the canvas. Tools will multiply later
(bezier, bone, weight painting...) and each will modify the document. Tool logic needs to be
testable and separated from the UI.

## Decision

1. **The `tools` package is DOM-free.** Tools receive abstract `ToolPointerEvent` /
   `ToolKeyEvent` objects with world coordinates, not browser events. The UI (`app`) does the
   translation. This way tools and the editor are tested end to end in Node.
2. **Tools are registered in a registry.** The `Tool` interface (`pointerDown/Move/Up`,
   `keyDown`, `overlay`, `cursor`, `shortcut`, `hint`) is the only way to add a new tool.
3. **Editor state is separate from the document.** Selection, active tool, and active layer
   are held in `Editor`, are not saved, and do not enter the undo history. Points that no
   longer exist after an undo drop out of the selection.
4. **Tools modify the document only through commands.** A drag is merged into a single undo
   step with a transaction ID opened by the tool; adding a point and dragging it is also a
   single step.
5. **Editor helpers are drawn as an `Overlay`.** Handles, highlights, previews, and the
   selection box do not belong to the scene; the renderer draws them in screen space at a
   size independent of zoom. The player and export provide no overlay.
6. **Hit-testing is a pure function (`core`).** Tolerance is defined in screen pixels and is
   converted to world units with `pixelSize` (1 / zoom).

## Consequences

- Tool behavior (a 100-point shape, box selection, single-step drag) is tested without a
  browser.
- Commands capture the shape list at the moment they are created; this is correct for a
  linear history, but delta-based commands may be needed if we later move to concurrent
  editing.
- When layer transforms (v0.4) arrive, tools must convert world coordinates to layer
  coordinates.
