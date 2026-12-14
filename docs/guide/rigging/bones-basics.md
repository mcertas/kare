# Bones basics

Bones let you pose and animate a drawing by turning a skeleton instead of moving every point. A
skeleton lives on a **bone layer**; the layers you put inside it can follow its bones.

> **Tip:** Open **Help → Open Example: Waving Arm** to see a finished rig: an arm of three bones
> (Upper Arm, Forearm, Hand) that waves, with the drawing bent smoothly at the elbow.

## Frame 0 is the setup pose

**Frame 0 is the setup pose** (also called the rest pose). Moving bones on frame 0 changes where
the drawings are bound, so the bound shapes stay where they are. To animate, go to frame 1 or later
and move the bones there; the shapes then follow. Frame 0 doesn't play and isn't exported: the
animation runs from frame 1 (see [Keys and frames](../animation/keys-and-frames.md#frame-0-is-the-setup-frame)).

kare reminds you at the top of the canvas and in the **Bones** section whenever you are on frame 0
of a rig.

## Build a skeleton

1. Under the layer list, choose **More layer types → Bone layer**.
2. Pick **Add Bone** (**N**) (1) and drag on the canvas to draw a bone.
3. Keep dragging to draw more bones. Each new bone becomes a child of the selected bone, so bones
   drawn one after another form a chain (shoulder → elbow → wrist).
4. To start a new chain (for example the other arm), press **Esc** first, then drag.
5. Drag your drawing layers into the bone layer in the layer list, then bind them to the bones
   (see [Bind drawings to bones](bind-drawings.md)).

<img src="../images/rig-add-bone.png" alt="A chain of three bones drawn with Add Bone; the bone list" width="1400">

The **Bones** section of the bone layer (2) lists its bones as a tree.

## Edit bones in the Bones section

Click a bone in the list (or on the canvas with **Manipulate Bones**) to select it. Its settings
appear below the list.

<img src="../images/rig-bone-settings.png" alt="The Bones section with the Forearm bone selected" width="291">

- Double-click a bone to rename it.
- The **●** button hides or shows the bone on the canvas while you edit; what it moves stays
  visible.
- The **eye** button hides what the bone moves from the current frame on, and adds a key: the
  layers bound to the bone and the shapes whose points are all bound to it. Use it to swap a hand
  for another drawing on some frames.
- Drag a bone onto the middle of another bone to make it a child, or above or below it to reorder.
  Bones stay in place in the setup pose when you do this.
- For the selected bone: **Parent**, **Color**, **Move** (X, Y), **Angle**, **Length**, **Scale**,
  **Strength**, **Set** and **Delay**, and the options **Physics**, **Pin bone** and **Squash &
  stretch**. The **Constraints** are below them.
- **Delete bone** deletes the selected bone; its children stay where they are.

While you work on a layer inside a skeleton, the bones are shown faded for reference.

## Related

- [Pose and animate bones](pose-bones.md)
- [Bind drawings to bones](bind-drawings.md)

<!-- nav -->

---

[← Camera and parallax](../animation/camera-and-parallax.md) · [Contents](../README.md) · [Pose and animate bones →](pose-bones.md)

<!-- /nav -->
