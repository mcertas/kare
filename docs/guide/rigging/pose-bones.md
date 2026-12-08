# Pose and animate bones

Pose a skeleton by turning, moving and stretching its bones with the **Manipulate Bones** tool. On
frames after 0, every change makes a key, so posing on different frames animates the character.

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

> **Tip:** Save poses you use again and again in the pose library. See
> [Physics, follow-through and poses](physics-and-poses.md).

## Pin bones

A **pin bone** has no length: it is drawn as a pin head and holds the points around it, so they
can be moved on their own — eyebrows, cheeks, the corners of a mouth.

- With **Add Bone** (**N**), **Alt+click** adds a pin. It is attached to the selected bone.
- **Pin bone** in a bone's settings turns any bone into a pin and back.
- Bind points to a pin like to any bone. Move it with **Manipulate Bones** by dragging it.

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
