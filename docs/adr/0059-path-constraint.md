# ADR 0059 — Path constraint

- Status: Accepted
- Date: 2026-11-25

## Context

Snakes, ropes, tails and text on a path are easier to animate by sliding a chain of bones along
a drawn line than by keying every bone. Spine has a path constraint for this; kare already
lets a whole layer follow a path (Follow path, v1.x), but not a chain of bones.

The path is a vector shape, which may itself be bound to bones. Resolving the path from the
bones it moves would be circular.

## Decision

1. **Data.** `constraints.path: { layerId, shapeId, chain, position, rotate }` on the chain's
   lowest bone; like IK, it acts on that bone and its `chain − 1` ancestors. The file format
   stays 9.
2. **Animated position.** Constraints are not animated, but the position has to be. It is a
   new bone channel property, `animation.bones[boneId].path` (`BoneChannelProperty` =
   bone value properties + `"path"`), so it shows on the bone's timeline row and uses the usual
   keys, curves and auto-key rule (frame 0 without a channel changes the stored `position`).
   Actions do not add to it. Removing the constraint removes the channel.
3. **Solve.** The scene is resolved twice when any bone has a path constraint, as for layers
   that follow a path: the second pass reads the path shapes as resolved in the first, so a
   path bound to the chain's own bones uses their unconstrained pose and nothing is circular.
   The shape's first contour is flattened, moved into the bone layer's coordinates and sampled
   by length (`pathSampler`, shared with Follow path). From the top bone down, each bone's
   origin goes to the point at the running distance and its angle turns toward the point one
   bone length (in bone-layer units) further, mixed by `rotate`. Lengths are kept.
4. **Order.** Follow, limit, IK, path, transform: a transform constraint can copy a bone that
   rides the path.
5. **Bake.** `bakeBoneConstraints` evaluates the scene on each frame for the path and removes
   the path channels with the constraints.

## Consequences

- Physics and delay compute their kinematic pose without path constraints; the path is
  applied on top of their result.
- Spacing is always by bone length; Spine's fixed and percent spacing modes are not offered.
- A path inside a symbol instance is matched by layer id, as for Follow path.
