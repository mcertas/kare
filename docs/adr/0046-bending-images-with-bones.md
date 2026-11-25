# ADR 0046 — Bending images with bones

- Status: Accepted; point 3 replaced by [ADR 0057](0057-image-weights.md) (2.14)
- Date: 2026-11-23

## Context

kare 2.3 is about rigging characters painted in Photoshop (PSD import with layer tags,
re-import). Such characters are made of image layers. Until now an image layer could only be
bound to one bone as a whole (rigid), so a painted arm broke at the elbow instead of bending;
only vector layers could be flexi-bound. Bending images is what makes painted characters
usable for bone animation (Spine's meshes with weights do this).

kare already draws an image through a grid of points when a warp layer bends it
(`ResolvedImageLayer.mesh`, 24 cells on the longer side), and the renderer, player and
exporters draw that grid with textured triangles.

## Decision

1. **Image and raster layers can be flexi-bound**, with the existing
   `BoneLayer.flexiBindings` entry and the same panel choice (**Flexible (bends)**) and bone
   list. `flexiBindLayer` accepts vector, image and raster layers (`canFlexiBind`).
2. **The image grid follows the bones.** For a flexi-bound image, evaluation builds the same
   grid as for warps and gives every grid point automatic weights from its place in the rest
   pose (frame 0), exactly like an unpainted point of a flexi-bound vector layer (same
   distance falloff, bone strength and bone list). Each grid point then gets the weighted
   blend of the bone deformations; warps above the layer are applied after the bones, as for
   vector points. The weights are cached per layer and rest pose (`evaluate` stays pure).
3. **No painted weights on images yet.** Grid points have no IDs in the document, so
   **Paint Weights** does not work on images; Bone Strength and the bone list do. Storing
   per-image meshes with point IDs (and an outline-shaped mesh instead of the full rectangle)
   can come later as an optional field.
4. **No format change.** `flexiBindings` already allows any layer ID. A file whose
   `flexiBindings` names an image layer is valid for older 2.x readers too: they ignore the
   entry and draw the image unbent, which is the old behavior (ADR 0018, rule 2).

## Consequences

- PSD characters can bend at joints; the `[flex]` PSD tag (2.3, part 2) uses this.
- The bend is as fine as the grid (24 cells on the longer side). A very large image with a
  thin limb has fewer grid points across the limb; splitting the PSD into parts per limb
  (as one would for rigid binding anyway) keeps the bend smooth.
- Hit testing and layer bounds still use the image's unbent rectangle, as they do for warps.
