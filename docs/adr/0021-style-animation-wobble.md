# ADR 0021 — Animated styles and wobble

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.3 animates a shape's colors and line width (Moho animates fill and line color and line
width per keyframe) and adds Moho-style vector noise ("smart boil") as **Wobble**. The file
format stays at 8 (ADR 0018).

## Decision

1. **Style channels are a new optional channel group.** `Animation.shapes` maps a shape ID to
   `fill`, `stroke` and `strokeWidth` channels. They behave like every other channel: a channel
   replaces the stored value, and the same auto-key rule applies (`setShapeStyle` takes the
   frame and interpolation). Non-animatable style fields (brush, fill rule, wobble) are always
   stored values.
2. **Colors are strings and blend.** Color keys hold `#rrggbb`, or `"none"` for no fill/line.
   The channel mixer blends two hex colors in RGB; any other string (switch layer IDs,
   `"none"`) holds until the next key, as before. A new `ChannelRef` kind `style` lets the
   timeline, key editing and the curve editor (line width only) work on these channels without
   special cases.
3. **Actions don't animate styles yet.** While an action is edited, style changes go to the
   stored value (`ToolContext.styleFrame()` is 0), so nothing is written where it would be
   ignored. Additive blending of colors is left for later.
4. **Style channels follow their shapes.** Copy/paste remaps them to the new shape IDs; deleting
   shapes or layers removes them. Pasting a layer now keeps every existing channel group (it
   used to rebuild the animation object field by field).
5. **Wobble is evaluated, not stored.** `style.wobble = { amount, every }`: in `evaluate`, each
   point moves by up to `amount` with a seeded random direction and distance (seed: point ID
   and `floor(frame / every)`), after bones and warps and before auto handles, so curves stay
   smooth and the same frame always looks the same. Tools still map dragged positions with the
   bone/warp transforms only; wobble is visual noise and is not undone when dragging.

## Consequences

- kare 1.0–1.2 ignore `animation.shapes` and `style.wobble`: they show the stored colors and no
  wobble.
- Brush stamps of wobbling shapes are recomputed on every wobble change (their contours change).
