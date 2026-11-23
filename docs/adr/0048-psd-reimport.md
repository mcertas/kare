# ADR 0048 — Reimporting a PSD

- Status: Accepted
- Date: 2026-11-23

## Context

With layer tags (ADR 0047) a painted character arrives rigged, but drawings change: an artist
repaints a hand or moves an eye after the animation has started. Importing the file again
would make a second, unrigged copy. kare needs to update the existing import in place.

## Decision

1. **The target is the imported root**: the top-level container that holds the active layer
   (the group or bone layer named after the file). **File → Reimport PSD…** is enabled when
   the active layer has such a container.
2. **The edited file is built like a normal import** (same tags and options), then merged into
   the target. Layers are matched among siblings by name and by their place among same-named
   siblings, level by level; groups (and switch layers) match groups, pictures match pictures.
   No IDs are stored in the file for this, so the document format does not change.
3. **A matched picture keeps its layer** (ID, bindings, keys, effects, opacity) and takes the
   new pixels, size and top-left position from the file. A pivot that was centered stays
   centered; a moved pivot keeps its place on the canvas. Unchanged pictures are left alone and
   not counted.
4. **New layers are inserted** among their siblings after the nearest matched one. If the file
   has bones, a new picture is bound to the existing bone with the same name (rigidly, or
   flexibly with `[flex]`). New bones are not created; existing bones are never changed.
5. **Layers no longer in the file are kept** and listed by name; deleting is left to the user.
6. **One command, previewed.** The same window as Import PSD shows the changes (updated,
   added, missing) before anything happens; the update is one undo step.

## Consequences

- Repainting and adding parts in Photoshop no longer breaks a rig.
- Renaming a layer in Photoshop is seen as a new layer plus a missing one.
- A picture moved by hand in kare's setup pose is put back at its place in the file; rigs bind
  pictures to bones, so they are normally not moved by hand.
