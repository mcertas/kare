# Constraints and IK

Constraints make bones follow rules: a knee that doesn't bend backwards, a foot that stays on the
ground, a sword that stays in a hand. They are set per bone and work on every frame.

## Add a constraint

1. Make the bone layer active and select a bone.
2. In the Bones section, scroll to **Constraints**.

<img src="../images/rig-constraints.png" alt="The constraints of the Forearm bone, with Limit angle on" width="299">

| Constraint      | What it does                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Limit angle** | Keeps the bone's angle, relative to its parent, between **Min°** and **Max°**. Good for knees and elbows that shouldn't bend backwards                 |
| **Follow**      | The bone turns along when the chosen bone turns. **Ratio** 1 turns the same amount, −1 the opposite way, 0.5 half as much                              |
| **IK target**   | On every frame, the bone and its parents turn so the bone's tip reaches the target bone. **Bones** sets how many bones turn, counting this one         |
| **Path**        | The bone and its parents line up along the line of a shape (a snake, a rope, a tail). **Position** slides the chain along the path and can be animated |
| **Copy from**   | The bone takes the angle, place and size of the chosen bone, like a sword in a hand. **Rotate**, **Move** and **Scale** set how much of each it takes  |

### IK options

With an **IK target**:

- **Soften full stretch** — near full stretch the tip eases toward the target, so the knee doesn't
  pop. The limb then never gets fully straight.
- **Bend** (with 2 bones) — which way the knee or elbow bends. **Auto** keeps the way it bends now;
  **Clockwise ↻** and **Counterclockwise ↺** never flip.
- **Stretch to reach** — when the target is farther than the chain can reach, every bone of the
  chain grows so the tip still touches it.
- **Squash when closer** (with Stretch to reach) — when the target comes closer than the chain's
  length, the bones get shorter instead, so a drawing with **Squash & stretch** squashes. Use it for
  a ball or a rubbery body; leave it off for legs and arms. See
  [Stretch with a target bone](pose-bones.md#stretch-with-a-target-bone-as-in-moho).

A dashed line connects the bone and its target.

## Pin a foot to the ground

1. On the bone layer, press **Esc** and draw a short root bone at the tip of the foot. This is the
   target; leave it where the foot should stay.
2. Select the shin bone and choose the target bone as its **IK target**.
3. On a frame after 0, move the hip. The leg bends, and the foot stays planted.

## Bake constraints

When a constraint turns a bone away from its own value, the panel shows the angle it gets on this
frame. Constraints are not written into keys. **Bake constraints to keys** writes what the
constraints do on every frame as keys and removes the constraints — for game export and programs
that don't know them.

## Related

- [Pose and animate bones](pose-bones.md)
- [Physics, follow-through and poses](physics-and-poses.md)

<!-- nav -->

---

[← Bone strength and weights](strength-and-weights.md) · [Contents](../README.md) · [Physics, follow-through and poses →](physics-and-poses.md)

<!-- /nav -->
