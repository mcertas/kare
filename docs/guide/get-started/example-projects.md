# Example projects

kare comes with ready-made projects that show its main features at work. Open one, play it,
then take it apart: select its layers, look at the keys in the timeline, and change things.

## Open an example

1. Choose **Help** in the menu bar.
2. Choose one of the **Open Example** items.

<img src="../images/examples-menu.png" alt="The Help menu with the example projects" width="264">

Opening an example replaces the current project. If the current project has unsaved changes,
kare asks first. A short note at the top of the canvas tells you what to try in the example.

> **Tip:** An example is an ordinary project. Save it with **File → Save As…** to keep your
> changes.

## The examples

### Bouncing Ball

A ball bouncing with squash and stretch, keyed on the main timeline. A good first look at keys,
interpolation and the **Curves** view of the timeline. Select the **Ball** layer to see its keys.

<img src="../images/example-bouncing-ball.png" alt="The Bouncing Ball example" width="1012">

### Candle Flame

A flickering flame drawn frame by frame: a switch layer with 12 drawings, a new one every 2
frames. Select a drawing inside **Flame** and turn on onion skin (**Shift+O**) to see how the
drawings follow each other. See [Switch layers](../frame-by-frame/switch-layers.md).

<img src="../images/example-candle-flame.png" alt="The Candle Flame example" width="1012">

### Waving Arm

An arm made of three bones that waves. The drawing is bound to the bones with flexible binding,
so it bends smoothly at the elbow. Select the **Skeleton** layer and turn the bones with
**Manipulate Bones** (**M**) on a frame after 0. See [Bones](../rigging/bones-basics.md).

<img src="../images/example-waving-arm.png" alt="The Waving Arm example" width="1012">

### Head Turn

One dial turns a face left and right. Two actions bend the face with a warp mesh, and a smart
bone chooses between them. See [Actions and dials](../rigging/actions-and-dials.md) and [Smart Warp](../rigging/smart-warp.md).

<img src="../images/example-head-turn.png" alt="The Head Turn example" width="1012">

### Talking Head

A face that says a sentence. Its **Mouth** switch layer holds 10 mouth shapes, keyed from text
with **From text…** in the layer's **Switch** section. See
[Switch layers](../frame-by-frame/switch-layers.md).

<img src="../images/example-talking-head.png" alt="The Talking Head example" width="1012">

### Dress Up

A character with three skins (outfits). Select the **Character** layer and click a skin in its
**Skins** section to change the shirt and the hat at once.

<img src="../images/example-dress-up.png" alt="The Dress Up example" width="1012">

### Cat Tail

A cat runs and stops while its tail swings by itself. The three tail bones have **Physics**
turned on, and only the skeleton layer is keyed.

<img src="../images/example-cat-tail.png" alt="The Cat Tail example" width="1012">

### Camera Pan

The camera moves and zooms over a landscape. Far hills move less than the trees and the grass
(parallax), and the title stays fixed on the screen. See [Camera and parallax](../animation/camera-and-parallax.md).

<img src="../images/example-camera-pan.png" alt="The Camera Pan example" width="1012">

## Related

- [Make your first animation](first-animation.md)
- [The workspace at a glance](../workspace/workspace-overview.md)

<!-- nav -->

---

[← Make your first animation](first-animation.md) · [Contents](../README.md) · [The workspace at a glance →](../workspace/workspace-overview.md)

<!-- /nav -->
