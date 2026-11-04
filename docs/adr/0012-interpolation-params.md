# ADR 0012 — Parameterized interpolation types

- Status: Accepted
- Date: 2026-11-03

## Context

v0.10 brings Bézier curves and ready-made motions such as "bounce" and "elastic". The handles
of the Bézier and the amplitude of the elasticity must be able to differ at each key; the
curve editor (part 2) will change them by dragging. The roadmap's acceptance criterion: a new
interpolation type must be addable without touching the core.

## Decision

1. **Interpolation = a function in the registry `easing(t, params)`.** `t` is the 0–1
   progress, the result is the blend ratio (0 at 0, 1 at 1; in between it can go outside
   0–1). `params` are the key's own settings; if absent, the type's `defaultParams`. The
   type's `params` list (name, minimum, maximum) feeds the UI: the timeline draws the setting
   fields by itself by looking at the registry.
2. **Settings are stored on the key** (`Keyframe.params?: number[]`), and belong to the
   transition from that key to the next (like the interpolation type). When the type changes,
   the old settings are deleted; when it stays the same type, writing a value (auto-key)
   preserves the settings.
3. **Bézier has the same definition as CSS:** `[x1, y1, x2, y2]`, with endpoints (0,0) and
   (1,1). To keep x monotonic, the x handles are clamped to 0–1; y is free (overshoot is
   possible). x(s) = t is solved with Newton's method, or by bisection if it does not
   converge.
4. **An unknown type is treated as linear;** this way a version that does not know a type
   registered by a plugin can still open the file.

5. **The curve editor does not compute, it samples.** Curves are sampled from `channelValue`
   (the function playback uses) with a quarter-frame step via `sampleCurve`; so the curve seen
   in the editor is the same as in playback (`core/test/interpolation.test.ts`). The Bezier
   handles are converted to the ratio between keys and written with `setKeysParams`; x is
   clamped to 0–1.

## Consequences

- File format 4 (migration 3 → 4 makes no structural change).
- `core/test/interpolation.test.ts` verifies the architectural criterion by registering a type
  without changing the core and using it in a document.
