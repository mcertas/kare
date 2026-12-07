# ADR 0074 — Photoshop brush import

- Status: Accepted
- Date: 2026-12-07

## Context

The owner wants Photoshop brushes in kare. Brush tips, grain (ADR 0071), dual brush (ADR 0072)
and wet paint (ADR 0073) now exist, so most of a Photoshop brush has a counterpart.

## Decision

1. **Read with ag-psd.** The PSD import dependency already reads `.abr` files (`readAbr`): tips
   (sampled images), patterns and every brush's settings. No new dependency; the reader is loaded
   only when a brush file is imported.
2. **Convert without a canvas.** `import/abr.ts` turns each brush into a tip image (an alpha mask,
   255 = paint) and kare brush settings; images become PNG with kare's own encoder. It runs in
   Node and is tested with real `.abr` files from ag-psd's tests (MIT).
3. **What carries over.** The tip with its angle, roundness and flip baked into the image (kare
   has no separate tip angle); spacing; size, angle and opacity jitter (Photoshop's 100 % angle
   jitter is a full turn, ±180°); "direction" angle control as Follow stroke direction; scatter;
   the texture as paper grain whose pattern becomes a document texture (Photoshop gives the
   most paint to light parts of the pattern, so kare's grain is inverted unless Photoshop's
   was); the dual brush (subtract and difference blend modes cut out, others keep where both);
   a mixer brush's mix and wetness as wet paint. Computed round tips are drawn from their
   hardness; bristle and erodible tips, which have no image, are approximated.
4. **What doesn't** (size, color dynamics, wet edges, noise, scatter and dual counts, roundness
   jitter, texture brightness and contrast, depth dynamics) is listed for each brush in the
   import window as "Differs from Photoshop".
5. **Pick, then add in one step.** A file with several brushes opens a list with each tip; the
   chosen brushes, their dual tips and patterns (each pattern once) are added as one undo step.
   At most 500 brushes are read from a file, and the file size limit of opening files applies.

## Consequences

- Imported brushes live in the project like brushes made from images, so they work in older
  kare versions too (without grain, dual and wet settings).
- Photoshop's texture blend modes are approximated (updated in 2.26): grain always takes paint
  away, and the modes, with Photoshop's texture brightness and contrast, become the grain's
  `brightness` and `contrast` (hard mix +2, color burn +0.6, linear burn +0.4, overlay +0.3,
  color dodge −0.3 contrast).
