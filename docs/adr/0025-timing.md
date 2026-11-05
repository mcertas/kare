# ADR 0025 — Cycle and noise interpolation, layer time

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.5 adds Moho's timing tools: cycle keys (loops), noise (random shake) and per-layer time
offset and speed. Interpolations are registered by id and until now only mapped a 0–1
progress to a 0–1 mix (`easing`). The file format stays at 8 (ADR 0018).

## Decision

1. **Two optional hooks on `Interpolation`.** `remap(frame, keyFrame, params)` sends frames
   after the key (until the next key) to an earlier frame; `offset({ frame, from, to, params,
seed })` adds a value to the mixed value. `channelValue` calls them; registering a new
   kind still needs no change in the core. The last key's interpolation now also counts after
   that key (until then it was ignored).
2. **Cycle** is `remap` with `[back]`: frame `f` after key `k` reads `k − back + (f − k) mod back`.
   The key's own value stands for the loop's first frame, so the key should repeat the first
   pose. It is evaluated recursively (always to an earlier frame), so nested cycles work.
3. **Noise** is linear plus `offset` with `[amount, every]`: hashed value noise (a new random
   value every `every` frames, smoothstep in between), faded in after the key and out before
   the next one, so keys keep their values. The seed is the channel's address
   (`layer:id:x`, `point:id`, …, plus `:x` / `:y` for positions), so playback is
   deterministic and channels shake independently. Colors and switch values do not shake.
4. **Layer time** is `LayerBase.timing = { offset, speed }`. `evaluate` gives every layer
   `(parentFrame − offset) × speed` and passes that to its children; keys are stored in that
   local time. Editing tools get the active layer's local frame (rounded to an integer) from
   `ToolContext.frame()`; the side panel and timeline use `layerKeyFrame` and
   `layerTimeMap`, and the timeline shows each channel's keys at `toGlobal(key.frame)`.
   Dials and actions keep the main time.

## Consequences

- kare 1.0–1.4 play cycle and noise keys as linear and ignore layer time.
- With a speed other than 100%, edits snap to the layer's whole frames.
- The curve editor still draws channels in their own frames.
