# ADR 0038 — SVG import

- Status: Accepted
- Date: 2026-11-05

## Context

Many animators draw in other programs (Illustrator, Inkscape, Affinity) and need their vector
art in kare as editable shapes, split into parts that can be rigged.

## Decision

1. **The importer lives in `@kare/io` and has no DOM dependency.** A small XML parser (elements,
   attributes, entities, comments, CDATA, DOCTYPE) and a path-data parser are part of io, so the
   conversion is unit-tested in Node and no third-party parser is added.
2. **Everything becomes cubic contours.** Lines, quadratics (exact) and elliptical arcs (split
   into ≤ 90° cubics) are converted to kare's point-and-handle contours; points whose handles are
   collinear and opposite get the `smooth` mode. Transforms (with `viewBox` and the default
   `preserveAspectRatio`) are applied to the points, so the result needs no extra layer
   transforms; line widths scale with the transform.
3. **Styles follow SVG precedence:** presentation attributes < `<style>` rules (only simple
   `.class`, `#id` and `tag` selectors) < the `style` attribute, with inheritance of fill, stroke,
   stroke width and fill rule. SVG defaults are kept (black fill, no stroke, nonzero rule).
   Linear and radial gradients (both gradient units, `gradientTransform`, `href` inheritance)
   map to kare's gradient fill; the first stop is the fallback color.
4. **Structure:** each top-level `<g>` becomes a vector layer (Inkscape label or id as its name);
   nested groups are flattened into it; loose shapes are collected into "Shapes" layers. All of
   them go into a group layer named after the file, scaled to fit and centered on the page, added
   with one undoable `addLayer`.
5. **Unsupported features are reported, not guessed:** text, images, `<use>`, clipping paths,
   masks, patterns and per-shape opacity are skipped or ignored, and the app shows a note.

## Consequences

- No file format change and no new dependency.
- Complex CSS selectors and SVG features outside the list above are ignored.
