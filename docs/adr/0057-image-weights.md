# ADR 0057 — Painting weights on images

- Status: Accepted (replaces point 3 of ADR 0046)
- Date: 2026-11-25

## Context

Since 2.3 an image or raster layer bound as **Flexible (bends)** follows the bones through a
grid (24 cells on the longer side) with automatic weights (ADR 0046). Automatic weights get a
painted elbow or knee mostly right but not always, and **Paint Weights** only worked on vector
points, because grid points had no IDs in the document.

## Decision

1. **Grid point IDs.** The k-th grid point of image layer L (row by row) has the ID `L#k`
   (`imageGridPointId`). The grid comes from the image's size, so the IDs are stable while the
   size is.
2. **Same storage.** Painted weights go into the bone layer's existing `pointWeights` under
   those IDs, with `setPointWeights` / `clearPointWeights`. Evaluation uses a painted grid
   point's weights (normalized) instead of the automatic ones; the weight cache is also keyed on
   the `pointWeights` object, so painting shows at once. No format change: `pointWeights` already
   accepts any key, and older 2.x versions ignore keys that match no point.
3. **Tool and panel.** `ResolvedImageLayer.boneWeights` lists the grid weights. With a bent image
   active, **Paint Weights** shows and paints its grid points at their current (bent) positions in
   world space; the image's Bones section gets the **Weights** bone list and **Reset painted
   weights**.

## Consequences

- Replacing an image with one of a different size (PSD reimport) changes the grid; old keys then
  match no point (or the wrong one, if the count happens to match) and painted weights may need to
  be reset. The guide says so.
- Copying a painted image to another rig keeps automatic weights; painted weights stay with the
  original layer's ID.
