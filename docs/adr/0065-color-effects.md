# ADR 0065 — Animated color effects

- Status: Accepted
- Date: 2026-12-03

## Context

Animators asked for hue, saturation, brightness, tint and glow on layers. kare had a drop
shadow, blur and motion blur, all static. Typical uses are animated: a white flash when a
character is hit, a scene that turns orange at dusk, a glow that pulses.

## Decision

1. **Settings live in `LayerEffects`** next to shadow and blur: `hue` (degrees), `saturation`
   and `brightness` (factors, 1 = unchanged), `tint { color, amount }` and
   `glow { color, blur, opacity }`. Defaults are left out of the file.
2. **The numbers are layer channels.** `hue`, `saturation`, `brightness`, `tint` (amount) and
   `glow` (opacity) join `AnimatableLayerProperty`, so auto-keying, the timeline, curves, key
   copy/paste and layer copy/paste work as for opacity. `setLayerValues` writes their stored
   values into `effects` on frame 0. Colors and the glow size stay static, like the shadow.
3. **`evaluate` resolves them per frame** (`evaluateLayerEffects`) into the resolved layer's
   `effects`; without channels the stored object is passed through unchanged.
4. **Canvas2D draws them in the existing isolation pass:** the tint is painted on the layer's
   own pixels (`source-atop`), hue/saturation/brightness are CSS filters before the blur, and
   the glow is the shadow of an off-canvas copy (drawn twice, since a soft shadow alone is too
   faint).
5. **WebGPU falls back to Canvas2D** (`unsupported` → "color effects") while a visible layer has
   an active color effect. A shader version can come later without changing the format.
   **Update (2026-12-04):** WebGPU draws them now. The isolated layer goes through a color pass
   (tint, then the CSS hue-rotate, saturate and brightness matrices in sRGB values, clamped after
   each step, as the CSS filters are) before the blur; the glow is the blurred copy of that
   result, colored and composited twice behind the shadow and the layer. Mean difference to
   Canvas2D on the `colorFx` benchmark scene: 0.23 (0.2 % of pixels differ).
6. **Optional fields, no format bump.** Older versions ignore them.

## Consequences

- Actions (smart bones) don't drive the new channels: action deltas apply only to transform,
  opacity and path.
- Lottie export still leaves effects out (and warns).
