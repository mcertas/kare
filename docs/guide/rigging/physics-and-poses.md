# Physics, follow-through and poses

Secondary motion — hair, tails, ears and scarves that trail behind and swing — brings a character
to life. kare can make it for you with **follow-through** and **physics**, so you only animate the
main body. The **pose library** keeps poses you use again and again.

## Follow-through

**Delay** in a bone's settings makes it follow its parents' motion a few frames late: when the
parent turns or moves, the bone trails behind and then catches up.

- **fr** — how many frames behind it follows.
- **%** — how strong the lag is.

Delays add up along a chain, so give each bone of a tail a delay. The result is computed from the
earlier frames, so it looks the same every time you play.

## Physics

> **Tip:** Open **Help → Open Example: Cat Tail**: only the skeleton is keyed, and the tail swings
> on its own.

1. Select a bone, for example the first bone of a tail.
2. Turn on **Physics** in its settings.
3. Choose which kinds of motion to simulate and set their values.

<img src="../images/rig-physics.png" alt="The physics settings of a tail bone in the Cat Tail example" width="1400">

| Motion                    | What it does                                                                                    | Settings                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Swing** (on by default) | The tip swings like a weight on a spring and the bone turns                                     | **Stiffness** (how hard the spring pulls back; low swings loosely), **Damping** (how fast the swinging dies down), **Gravity** (pulls the tip down; negative pulls up) |
| **Position**              | The bone's start lags behind and springs back: a cheek, a belly, a nose. Works on pin bones too | **Stiffness**, **Damping**                                                                                                                                             |
| **Scale**                 | The bone stretches and squashes like jelly, and everything it moves grows and shrinks with it   | **Stiffness**, **Damping**                                                                                                                                             |

The simulation starts at rest on frame 0 and runs forward, so a frame always looks the same however
you reach it. Moving the bone layer itself shakes the bones too. Give each bone of a tail physics for
a chain that waves. A bone moving along its own direction doesn't swing; a sideways or turning
motion does.

### Bake physics to keys

**Bake physics to keys** writes the motion as keys on every frame of that bone and turns its physics
off, so you can fine-tune it by hand or send it to a program without physics.

## Save and reuse poses

1. Select the bone layer and choose **Animation → Poses…**.
2. Pose the bones on any frame and click **Save pose**. Type a name.
3. To use a pose, go to a frame and click it in the list. The bones take that pose, with a key on
   this frame for every value that changes.

<img src="../images/rig-poses.png" alt="The Poses panel with one saved pose" width="324">

To use a pose for the other side, as in the second step of a walk, right-click it and choose **Apply
mirrored**. Left and right bones swap; they pair by name, such as `Left Arm` and `Right Arm` or
`leg_L` and `leg_R`. To copy a pose just once, right-click a bone and choose **Copy pose**, then
**Paste pose** or **Paste mirrored pose** on another frame.

Double-click a pose to rename it; the trash can deletes it. Poses are saved in the project, with the
bone layer, so a copied layer or a library item keeps its poses.

## Related

- [Pose and animate bones](pose-bones.md)
- [Constraints and IK](constraints-and-ik.md)

<!-- nav -->

---

[← Constraints and IK](constraints-and-ik.md) · [Contents](../README.md) · [Actions and dials →](actions-and-dials.md)

<!-- /nav -->
