# ADR 0073 — Wet paint and Smudge

- Status: Accepted
- Date: 2026-12-07
- Changed: 2026-12-17 — the Smudge tool (point 4) was removed. Raster layers are for sketches and
  frame-by-frame drawing, where smearing has to be repeated on every frame. Wet paint stays.

## Context

Procreate's wet mixing and Photoshop's mixer brush and smudge pick up the colors already on the
canvas. Imported brushes with such settings need a counterpart in kare (roadmap: brush engine
plan, step 4).

## Decision

1. **Raster only.** Vector strokes are drawn again on every frame from the document; mixing them
   with what is under them would change every frame and differ between renderers. Wet paint is
   used only by Paint Brush, whose strokes are baked into pixels.
2. **An optional `wet` in brush settings** (`mix`, `dilution`, `charge`), next to grain and
   dual. The format stays 10; older versions ignore it.
3. **Mixing when the stroke is baked.** The painter stamps the stroke in order. For wet paint,
   each stamp averages (alpha-weighted, at most 32 × 32 pixels) the pixels under it as they were
   before the stroke, so overlapping stamps don't read their own paint; the brush's color moves
   toward that color by `mix` per stamp at 25 % spacing (`wetPickup` keeps the result similar at
   other spacings) and the stamp is deposited in that color, its opacity scaled by water and by
   how much paint is left.
4. **Smudge is a tool** (8; tools act on the canvas, not panel buttons). It brings no paint: the
   brush starts with the color under the first stamp and, at every stamp, mixes in the pixels as
   they are now (so a smear keeps smearing), carrying opacity too; **Strength%** (editor state,
   0–1) is how much it keeps. It uses the brush chosen for Paint Brush, or Soft Round.
5. **Grain and dual mask the result** (updated in 2.26): the stroke is mixed without masks,
   then the pixels it changed are blended back toward the old ones by the mask (dual brush
   stamps, paper grain); stamp grain is applied to the brush image. The code lives in
   `@kare/render` (`wet.ts`) so the painter and the preview share it.
6. **Live preview** (updated in 2.26): while painting, the overlay copies the visible drawing,
   runs the same wet stroke on the copy in layer pixels and draws the touched part in the
   layer's place, so the preview matches the result (also with WebGPU, as no screen pixels are
   read).

## Consequences

- Wet strokes are computed stamp by stamp on the CPU when the pen lifts; long strokes with large
  brushes take a moment.
- The preview repaints the whole stroke on every pointer move; very long wet strokes with large
  brushes can make it slower.
