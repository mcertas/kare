# Pose and animate bones

Pose a skeleton by turning, moving and stretching its bones with **Manipulate Bones**, **Translate
Bone** and **Scale Bone**. On frames after 0, every change makes a key, so posing on different
frames animates the character.

## Pose with Manipulate Bones

Make the bone layer active and pick **Manipulate Bones** (**M**).

<img src="../images/bones.png" alt="Posing the arm with Manipulate Bones" width="1012">

- Click a bone to select it.
- **Drag** a bone to rotate it around its start. Hold **Shift** for 15° steps. Child bones follow.
- **Ctrl+drag** pulls the bone's tip toward the pointer, and the parent bone turns too (simple
  IK).
- Drag a bone's round end to move it.

Every animated bone gets its own row in the timeline. **◆ Add key** keys the selected bone, or all
bones if none is selected.

## Move bones with Translate Bone

Pick **Translate Bone** (next to Scale Bone in the toolbar) and drag a bone anywhere along it to move
it, as in Moho. Its angle and length stay the same, and its child bones go with it. Hold **Shift** to
move it only across or only up and down.

Translate Bone is the handy way to move a bone that other bones point at, such as an **IK target**
(see [Stretch with a target bone](#stretch-with-a-target-bone-as-in-moho) below). It has no shortcut
by default, because every letter and digit is already taken; give it one in **Help → Keyboard
Shortcuts** (Moho uses **Z**).

> **Tip:** Save poses you use again and again in the pose library. See
> [Physics, follow-through and poses](physics-and-poses.md).

## Pin bones

A **pin bone** has no length: it is drawn as a pin head and holds the points around it, so they
can be moved on their own — eyebrows, cheeks, the corners of a mouth.

- With **Add Bone** (**N**), **Alt+click** adds a pin. It is a bone of its own, not attached to the
  selected bone, so it can be another bone's IK target straight away. To make it follow a bone (an
  eyebrow that moves with the head), choose that bone in its **Parent**.
- **Pin bone** in a bone's settings turns any bone into a pin and back.
- Bind points to a pin like to any bone. Move it with **Translate Bone**, or with **Manipulate
  Bones** by dragging it.

## Squash and stretch

Bones get longer and shorter with the **Scale Bone** tool (**0**), as in Moho.

1. Select a bone and turn on **Squash & stretch** in its settings.
2. Go to a frame after 0.
3. Pick **Scale Bone** and drag the bone along its length: away from its start to make it longer,
   toward it to make it shorter. You can also type its **Length**.

<img src="../images/rig-scale-bone.png" alt="The forearm stretched with Scale Bone; the hand follows its tip" width="1100">

The drawing bound to the bone stretches along it by the same ratio (1), and child bones follow its
tip. With **Squash & stretch** off,
changing a bone's length doesn't stretch the drawing, as in Moho. **Volume** decides how much it
gets thinner as it stretches and fatter as it squashes: 100% keeps its area (a bouncing ball, a
rubber arm), 0% only stretches.

### Stretch with a target bone (as in Moho)

Instead of scaling a bone, you can pull it with a second bone that isn't its child, as Moho users
do: the bone always reaches for that **target** and stretches or squashes to touch it. This is the
easiest way to animate a bouncing ball.

1. Draw the ball on a vector layer. Add a bone layer (**More layer types → Bone layer**) and drag
   the ball's layer into it.
2. With **Add Bone** (**N**), draw **Bone 1** from the bottom of the ball to its top; the drawing
   stretches away from where the bone starts. Then **Alt+click** at its tip to add a pin: this is
   the target.
3. Select the ball's layer and choose **Bone 1** in **Layer** (Bones section).
4. Select **Bone 1** in the bone layer and set, in its settings:
   - **Squash & stretch** on (1),
   - **IK target**: the pin (3),
   - **Stretch to reach** and **Squash when closer** on (4).
5. Go to a frame after 0 and move the pin with **Translate Bone**: up, the ball stretches thinner;
   down, toward the ball, it squashes wider.

<img src="../images/rig-stretch-target.png" alt="The ball stretched by moving its target pin up with Translate Bone" width="1400">

The pin (1) pulls Bone 1, and **Translate Bone** (2) moves it.

<img src="../images/rig-stretch-settings.png" alt="Squash and stretch, Reset stretch, IK target and the stretch options in the bone settings" width="323">

- **Stretch to reach** makes the bone longer when the target is farther than its length.
  **Squash when closer** also makes it shorter when the target comes closer. In Moho a target can't
  squash a bone without a workaround; leave **Squash when closer** off for legs and arms, which
  should bend at the knee or elbow instead.
- The bone points at the target, so moving the target sideways also tilts the ball.

### Reset stretch

**Reset stretch** (2) brings the selected bone back to its setup length on the current frame, so the
drawing goes back to its first shape, for example at the top of a bounce. The bone keeps its angle
and position. A length changed with Scale Bone is keyed back; if an IK target stretches the bone,
the target moves to the bone's full length, so you can keep pulling it on later frames. Other frames
don't change, and **Ctrl+Z** undoes it in one step.

The same command is **Animation → Reset Bone Stretch**. The button is greyed out on frame 0, for a
pin bone, and when the bone isn't stretched.

## Change a bone's parent over time

A bone can change its parent during the animation: a hand picks up a ball, carries it and puts it
down.

1. Select the ball's bone.
2. Go to the frame where the hand grabs it and choose the hand's bone in **Parent**.
3. On a later frame, choose **None (root)** to let it go.

The ball doesn't jump: its position, angle and scale are keyed relative to the new parent. On frame
0, **Parent** sets the setup parent. The changes are keys in the bone's timeline row.

## Bone sets for different views

One bone layer can hold several skeletons, for example a front and a side view of a character.

1. Give the bones of each view the same name in **Set** (Front, Side). Bones with an empty Set
   always work.
2. Choose the **Active set** in the bone layer's settings. Only that set's bones are shown and move
   the drawing.
3. Change the active set on a frame after 0 to key it (row **Bone set** in the timeline).

Put the drawings of each view in a switch layer inside the bone layer and name its layers like the
sets: the switch follows the active set by itself.

## Related

- [Bones basics](bones-basics.md)
- [Constraints and IK](constraints-and-ik.md)

<!-- nav -->

---

[← Bones basics](bones-basics.md) · [Contents](../README.md) · [Bind drawings to bones →](bind-drawings.md)

<!-- /nav -->
