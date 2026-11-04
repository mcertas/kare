# ADR 0023 — Masks and patch layers

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.4 adds group masks (a pupil that stays inside the eye) and Moho's patch layers (hiding the
outline where two parts of a character meet). The file format stays at 8 (ADR 0018). Until now
the renderer drew the resolved scene as a flat list and ignored the layer tree.

## Decision

1. **The renderer draws along the layer tree.** It rebuilds the tree from the flat list (each
   resolved layer has its `parentId`, siblings keep their drawing order) and draws each
   container's children in order. This is the base for masks, patches and the group effects of
   the next part.
2. **A mask is a group option: the bottom child is the mask.** `GroupLayer.mask = { show }`. The
   other children are drawn with a clip path made of the mask layer's filled area: closed
   contours of shapes with a fill (each added with its own layer matrix, so bones, warps and
   animation move the mask), all descendants if the mask is a container, the rectangle if it is
   an image. The clip uses the nonzero rule, so holes inside a mask shape are not kept. A hidden
   mask layer turns the mask off. Moho's per-layer modes (add to mask, subtract, not masked) are
   left for later; this covers the most common use.
3. **A patch layer re-draws what is below it, without lines.** `VectorLayer.patch = true`: the
   layer is not drawn; its filled area becomes a clip, and the siblings below it in the same
   parent are drawn again with fills only (no strokes, no brush stamps). Siblings above the patch
   are unaffected, so the outer outline of the parts stays.
4. Both are stored values (not animated) and are set in the layer settings, like other layer
   options; there is no new tool.

## Consequences

- kare 1.0–1.3 ignore both fields: content shows unmasked and the patch shape is drawn as a
  normal shape (draw patches in a color that fits, to keep old versions readable).
- Hit testing ignores masks: points of a masked layer can be picked outside the mask.
