# ADR 0026 — Follow path and line exposure

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.5 adds Moho's "follow path" (a layer travels along a curve) and stroke exposure (a line
draws itself on). The file format stays at 8 (ADR 0018); the renderer still sees only the
`ResolvedScene`.

## Decision

1. **The path is a shape on another vector layer.** `LayerBase.followPath = { layerId,
shapeId, progress, orient }`. Drawing the path with the normal tools keeps the UI small, and
   the path can itself be animated, boned or warped.
2. **Progress is a layer channel.** `"path"` joins `AnimatableLayerProperty` (base value
   `followPath.progress`), so keys, interpolations, Cycle, Noise, actions and the timeline work
   without new code paths.
3. **Placement.** `pathPose` flattens the first contour in world space and measures by length
   (open paths clamp, closed paths wrap). The center of the layer's drawing (its stored bounds;
   the pivot if it has none — kare 1.5–1.7.0 used the pivot, which put drawings far from the path
   when the pivot was left at the page center) is put on that point, the stored
   x / y are an offset, and with `orient` the direction (minus the parent's rotation) is added
   to the angle. The resolved `transform` stays the layer's own values (the panel and the
   Transform Layer tool edit those); only the matrix changes.
4. **Two passes.** If any layer follows a path, `evaluate` resolves the tree once, keeps the
   vector layers as paths, and resolves again with them. A path that itself follows a path uses
   its first-pass position.
5. **Exposure is two style values.** `strokeStart` / `strokeEnd` (0–1) with style channels of
   the same names. `evaluate` cuts the line contours by length (`trimContour`: exact cubic
   splits, variable widths kept, hidden edges kept by point id) into
   `ResolvedShape.strokeContours`; the renderer and brush stamps stroke those, the fill keeps
   `contours`.

## Consequences

- kare 1.0–1.4 ignore both: the layer stays where it is stored and lines are drawn whole.
- A followed layer costs a second evaluation of the tree for that frame.
- Hit testing uses the whole line, not the exposed part.
