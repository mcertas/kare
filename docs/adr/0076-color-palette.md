# ADR 0076 — Color palette

- Status: Accepted
- Date: 2026-12-07

## Context

Production animation keeps a character's colors as named colors (color models): change "skin"
once and every drawing follows, and switch to a night or costume version of the colors. kare
stored a color on every shape. The owner asked for a palette after a review of what animators
miss.

## Decision

1. **Swatches and color sets in the document** (`palette`: swatches with names, sets that give
   each swatch a color, the active set). One set exists from the first swatch on.
2. **Links on shapes, colors as copies.** A shape style links its fill or stroke to a swatch
   (`fillSwatch`, `strokeSwatch`), and `fill`/`stroke` keep the color itself. Rendering,
   export, hit testing and older versions keep reading plain colors; nothing downstream knows
   about the palette. The format stays 10 (optional fields).
3. **Palette commands recolor.** Changing a swatch color or the active set updates the linked
   copies in all scenes and symbols in one undoable command. Deleting a swatch unlinks shapes
   and keeps their colors.
4. **Linking.** Picking a palette color (color picker, Palette panel) writes the color and the
   link to the stored style, not as a key, since it says which color a shape uses. Picking any
   other color removes the link. Tools that create shapes (pencil, shapes, add point, paint
   bucket) copy the current style's link; Region Brush fills are not linked yet.
5. **Where.** A **Palette** row at the top of the Fill and Stroke color pickers (with + to add
   the current color) and a **Color Palette** floating panel (Window menu) for names, colors,
   applying and color sets.

## Consequences

- Animated colors keep their keys; the palette changes the stored color only.
- Text, particles, raster paint and gradient stops are not linked yet.
- Library packages keep links; a link to a swatch the target document doesn't have is ignored.
