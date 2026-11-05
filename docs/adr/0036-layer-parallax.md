# ADR 0036 — Layer depth (parallax)

- Status: Accepted
- Date: 2026-11-05

## Context

With a scene camera (ADR 0035), far backgrounds should move slower than near layers, and
titles should be able to stay fixed on the screen. A real 3D depth (z position, perspective)
would change how every layer is drawn and edited; kare is 2D.

## Decision

1. **Parallax is a per-layer factor, not a z position:** optional `LayerBase.parallax` (default
   1). For a layer with factor p the camera is applied as if its `x`, `y` and `rotation` were
   multiplied by p and its `zoom` raised to p. p = 0 keeps the layer fixed on the screen, p > 1
   moves it more than the camera (foreground). Users think in "how much it moves", which this
   matches directly.
2. **The factor is absolute and inherited:** a layer without its own value uses its nearest
   ancestor's; a child's own value replaces it (it is not multiplied), so nesting never
   surprises.
3. **It is a correction after evaluation:** `evaluate` resolves the scene with the normal camera,
   then left-multiplies the matrix of each layer whose factor isn't 1 by
   `cameraFix = camera(p) · camera⁻¹`. The correction is a rigid world-space transform, so bone
   bindings, weights and warp deformations (stored in layer coordinates) stay correct; a test
   checks bound points against the expected scaled camera. Resolved layers carry `cameraFix`, and
   the editor uses it for the parent matrix of tools, so drawing, Transform Layer and point
   dragging follow the cursor on such layers.
4. **The value is not animated** (a setting in the layer's Depth section).

## Consequences

- kare 1.0–1.9 ignore `parallax` and draw the layer with the normal camera.
- A follow-path layer and its path layer should share the same factor; the path is read before
  the correction.
