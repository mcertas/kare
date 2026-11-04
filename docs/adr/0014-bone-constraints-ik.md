# ADR 0014 — Bone constraints and inverse kinematics (IK)

- Status: Accepted
- Date: 2026-11-03

## Context

The second part of v0.11: angle limits, one bone following another (follow), an IK chain
reaching toward a target bone (keeping a foot on the ground), and dragging bones by hand with
IK. Acceptance criterion: the IK solution must be stable (no overstretching, no jitter).

## Decision

1. **Constraints are on the bone and are not animated** (`Bone.constraints`: `minAngle`,
   `maxAngle`, `follow { boneId, ratio }`, `target { boneId, chain, softness? }`). Channels
   give the bone's own values; on every frame the constraints compute the final pose inside
   `poseBones`. The order: angle follow (the difference of the followed bone's own angle from
   its rest angle × ratio), angle limit, then IK targets in array order. Follow does not
   chain (the followed bone's own angle is used); so cycles cannot occur.
2. **Own value / final value distinction.** `ResolvedBone.values` are the final values,
   `ownValues` are the bone's own values. Manipulate Bones, the Bones panel, and "Add key"
   write the own values; the constraint's contribution (final angle − own angle) is subtracted
   from the written value. This way rotating the following bone does not write the follow
   share to the key twice.
3. **IK solver: exact solution for two bones, CCD for the rest.** A two-bone chain (arm, leg)
   is solved in a single step with the law of cosines; the bend direction is taken from the
   current (forward kinematics) pose, clockwise if straight. Longer chains and solutions that
   run into an angle limit are refined with CCD (at most 64 rounds). Each step brings the tip
   closer to the target or leaves it in place; the result is always the same for the same
   input (no jitter). For an unreachable target the chain extends straight toward it, and the
   bone lengths do not change (no overstretching).
4. **Soft IK is optional** (`target.softness`, "Soften full stretch" in the UI). Near full
   extension the angle changes as fast as the square root of the distance (the knee "pop").
   When softening is on, in the last 6% of the chain length the tip approaches the target
   exponentially; the angle change stays limited but the chain does not fully straighten.
   Off by default: as in Moho, a leg that is straight in the rest pose and whose target sits at
   its tip stays straight.
5. **The target cannot be the chain itself or a child bone of its upper end**
   (`canTargetBone`): as the chain rotates the target runs away too, and the solution becomes
   unstable. In a file an invalid constraint is ignored, while a command rejects it. When the
   target or followed bone is deleted the constraint is removed; when a skeleton is copied the
   IDs are regenerated.
6. **The rest pose is unconstrained.** Since bindings work with
   `bone(frame) × bone(rest)⁻¹`, the rest matrix is computed from the stored values; if the IK
   target is not at the tip of the chain, at frame 0 too the chain reaches toward the target
   and the bound shapes move (as in Moho, the target bone has to be placed at the tip).
7. **Manual IK:** Ctrl+drag in Manipulate Bones stretches the tip of the bone to the cursor;
   the bone and its parent rotate (2 bones). The solution starts from the current pose and
   advances in small steps with every movement; all changes are a single undo step.
8. **References between bone layers are done with nested bone layers:** the inner bone layer
   is rigidly bound to a bone of the outer skeleton (`layerBindings`), the drawings inside it
   are bound (rigidly or flexibly) to its own skeleton; the transforms are added together. A
   "reference layer" as in Moho, which follows a copy of a skeleton elsewhere, is not in this
   version.

## Consequences

- Optional `constraints` was added to file format 5 (since v0.11 was released in the same
  version, a separate migration is not needed).
- The value shown in the panel for a constrained bone is its own value; when the constraint
  gives a different angle, the panel writes that separately.
- The angle limit applies to the local angle (relative to the parent); limits exceeding 360°
  are left as they are.
