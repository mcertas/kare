# ADR 0013 — Flexi-binding and weights

- Status: Accepted
- Date: 2026-11-03

## Context

With the rigid binding in v0.8 each point moves with a single bone; at joints such as the
elbow the shape breaks. v0.11 brings Moho's "flexi-binding": points are influenced by nearby
bones in a weighted way, the bones' area of influence (bone strength) is adjustable, and the
weights can be painted by hand. Acceptance criterion: the shape must look reasonable at an
elbow bend without being distorted.

## Decision

1. **Linear blend (linear blend skinning).** A point's transform is the weighted sum of the
   bone transforms (`Dᵢ = bone(frame) × bone(rest)⁻¹`); if the weights sum to less than 1,
   the remaining share goes to the identity transform (the point stays in place by that
   proportion). The transform of the handles is the linear part of the same matrix. In 2D
   there is no "candy-wrapper" problem; a slight stretching at the outer edge was accepted
   (test: the step between neighboring points is 30%–150%).
2. **Influence function `1 / (1 + (d/r)⁸)`.** `d` is the distance of the point to the bone
   segment in the rest pose, `r` is the bone's `strength`. It is 1 on the bone, 0.5 at the
   boundary, 0.4% at 2r: the inside of the area is fully bound to the bone, at the boundary
   two bones blend smoothly, and the influence of distant bones is negligible. There is no
   jump anywhere. The weights are normalized (sum 1); this way every flexi-bound point moves
   with at least one bone. `strength = 0` excludes the bone.
3. **Weights are computed from the rest pose and cached.** The stored point positions and the
   layer transforms at frame 0 are used; this way the weights do not change in animation, and
   the computation is not redone unless the bones/layer change (`WeakMap`, `evaluate` stays
   pure).
4. **The data is in the bone layer:** `flexiBindings` (layer → list of bones, or `null` =
   all) and `pointWeights` (point → bone → weight), like the rigid bindings. When a bone is
   deleted it is removed from the lists and weights; for a layer whose list becomes empty the
   flexi-binding is removed (`null` is kept separate so that an empty list does not mean
   "all").
5. **Priority: rigid point binding > painted weight > the layer's flexi-binding.** A layer is
   either rigid or flexi-bound (one removes the other). Painting deletes the point's rigid
   binding, and rigid binding deletes the painted weight; this way a point has a single valid
   rule.
6. **The brush works with normalized weights.** Increasing is `w ← (1−a)·w + a·[bone]` (the
   others decrease proportionally); decreasing distributes the bone's share to the other bones
   proportionally, and if there is no other bone the point starts to stay in place. The pulse
   frequency depends on the path length, not on mouse events.
7. **Visualization is in the editor layer.** `ResolvedVectorLayer.boneWeights` gives the
   editor each point's effective weights; the Bone Strength tool draws the areas of influence
   as capsules, the Paint Weights tool draws the points as a heat map (blue 0 → red 1). The
   selected bone can belong to the active layer's skeleton (a bone is also selected when a
   drawing layer is active).

## Consequences

- File format 5 (migration: `strength = length / 2` on the bones).
- The appearance of old files does not change; flexi-binding is enabled per layer.
- Flexi-binding is only on vector layers; image and group layers are rigidly bound.
- Since the weights depend on the bones' rest pose, moving a bone at frame 0 changes the
  automatic weights (setup pose, as in Moho).
