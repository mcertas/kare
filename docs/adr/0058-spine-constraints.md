# ADR 0058 — IK bend and stretch, transform constraint

- Status: Accepted
- Date: 2026-11-25

## Context

kare's bone constraints (v0.11) are an angle limit, an angle follow and an IK target with an
optional soft reach. Riggers coming from Spine miss three things: a fixed bend direction for
two-bone IK (the auto direction flips when the limb is dragged through straight), IK that
stretches the limb to reach a far target, and a transform constraint that copies another
bone's world transform (props held in a hand, characters holding hands). Game runtimes and
other programs do not know kare's constraints, so they also need to be baked.

## Decision

1. **Data.** `target` gets optional `bend` (`"clockwise"` or `"counterclockwise"`) and
   `stretch: true`. `constraints` gets an optional `transform` object with `boneId`, the mixes
   `rotate`, `translate` and `scale`, and the offsets `offsetAngle`, `offsetX`, `offsetY` and
   `offsetScale`. The file format stays 9.
2. **Bend.** Only the exact two-bone solve uses it: the side of the law-of-cosines solution is
   fixed instead of read from the current pose. Longer chains are solved by CCD, which has no
   single bend side, so the option is shown only for two-bone chains.
3. **Stretch.** Before solving, if the root-to-target distance exceeds the chain length (joint
   to joint plus the last bone), every chain bone's `length` and every chain child's origin
   (`x`, `y` in its parent) are multiplied by that ratio. Lengths are the values Squash &
   stretch already reads, so bound drawings stretch with it. Stretch overrides softness.
4. **Transform.** Applied after all IK targets, in bone array order. The bone's world origin,
   angle and uniform scale are mixed toward the target's (offset point in the target's
   coordinates, angle + `offsetAngle`, scale × `offsetScale`), then converted back to local
   values with the parent's solved matrix; the angle stays in the turn nearest the bone's own.
   The target may not be the bone or its descendant. Choosing a target in the panel fills the
   offsets from the setup pose (`restTransformOffsets`), so the bone does not jump.
5. **Bake.** `bakeBoneConstraints` poses each frame from the bones' own values (no actions,
   delay or physics), writes linear keys for every property that any constraint changes on any
   frame, and removes all constraints of the bone layer. Actions, delay and physics keep
   applying on top, as before.

## Consequences

- Constraints still are not animated; a mix cannot be keyed yet.
- Constraint order is fixed (follow, limit, IK, transform), not user-ordered as in Spine.
- A path constraint follows in the second part of v2.15.
