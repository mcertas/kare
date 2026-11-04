# ADR 0024 — Blend modes, layer effects and motion blur

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.4 adds blend modes, drop shadows, blur and motion blur to layers. Until now the renderer
drew every leaf layer straight onto the target canvas, and a group's opacity was multiplied into
each child (overlapping children showed through each other). The file format stays at 8 (ADR
0018); the renderer still sees only the `ResolvedScene`.

## Decision

1. **Stored, not animated.** `LayerBase.blend` and `LayerBase.effects` (`shadow`, `blur`,
   `motionBlur`) are optional layer settings, set with the `setLayerLook` command and shown in a
   collapsed "Effects" section of the layer settings. Sizes are in document units.
2. **Isolation.** A layer with a blend mode, shadow or blur — and a container whose opacity is
   below 1 — is drawn (with all its descendants) into a scratch canvas the size of the target,
   then composited once with `globalAlpha`, `globalCompositeOperation`, `filter: blur()` and the
   canvas shadow. Offsets and radii are scaled by the view's scale. Scratch canvases come from a
   pool kept by the renderer, so they are not created on every frame. This also makes group
   opacity correct: the group is faded as one picture.
3. **Motion blur is evaluated in `core`.** When a visible layer has `motionBlur = n`,
   `evaluate(doc, frame)` adds `trails`: the scenes of the `n` earlier frames (never before frame
   0; trail scenes have no trails themselves). The renderer draws that layer's subtree from each
   trail scene behind it, oldest first, with opacity `1 − k / (n + 1)`. Since the trails are part
   of the resolved scene, the editor, the player and every export show the same result without
   extra code.
4. Onion-skin ghosts and the fill re-draw of patch layers skip effects. A browser without canvas
   filters draws blur sharp; without any scratch canvas, effects are skipped.

## Consequences

- kare 1.0–1.3 ignore both fields and draw layers without effects.
- Each effect layer costs one extra full-size draw and composite; motion blur costs `n` extra
  evaluations and draws of the layer per frame.
- Hit testing ignores effects (shadows and blur cannot be clicked).
