# Make your first animation

In this tutorial you animate a ball that drops to the ground and bounces back up, in one second.
On the way you meet the main ideas of animating in kare: the **timeline**, **frames**, **keys**
and **interpolation**. It takes about five minutes.

## Before you start

kare shows a new, empty project when it starts. If you have been working on something, choose
**File → New** first. Every change you make can be undone with **Ctrl+Z** (**Cmd+Z** on a Mac).

## 1. Set the length of the animation

An animation is a series of pictures called **frames**. kare plays 24 frames per second by
default, so 24 frames are one second. They are numbered 1 to 24; frame 0 before them is the setup
frame, which holds the starting drawing but isn't played.

1. In the timeline at the bottom of the window, click the **Duration** field.
2. Type `24` and press **Enter**.

<img src="../images/first-duration.png" alt="The Duration field in the timeline controls" width="1342">

The frame ruler under the controls now ends at frame 24.

## 2. Draw the ball

1. On the toolbar at the left, click **Shapes** (1), then **Ellipse** (2) in the options bar. Or press
   **E**.
2. Hold **Shift** and drag near the top of the page (3). Shift keeps the ellipse round.

<img src="../images/first-ellipse.png" alt="The Shapes button, Ellipse in the options bar and a circle drawn at the top of the page" width="1100">

The circle is drawn on **Layer 1**, the layer that every new project starts with. The four small
squares on it are its **points**; you can drag them later to change its shape.

## 3. Choose a color

1. Pick the **Select** tool (**V**) and press **Ctrl+A** to select the circle.
2. In the options bar above the canvas, click the **Fill** box (1). The color picker opens.
3. Pick a color, or type a color code such as `#e8484a` in the code field (2) and press
   **Enter**.
4. Press **Esc** to close the picker.

<img src="../images/first-fill.png" alt="The fill color picker opened from the options bar" width="907">

## 4. Make the first key

A **key** stores a value, such as a layer's position, on one frame. kare fills in the frames
between keys by itself. You make a key simply by changing something on a frame after frame 0.

1. Pick the **Transform Layer** tool (1), or press **L**. It moves the whole layer.
2. Click frame **12** on the frame ruler of the timeline.
3. Drag the ball down to the bottom of the page. Grab it a little away from its center: the
   cross in the middle is its pivot, which you would move instead.

<img src="../images/first-key-12.png" alt="The ball moved down on frame 12; a key appears on the timeline" width="1400">

A key appears on frame 12 (2), and frame 0 keeps the starting position as a key too. Drag the red
frame marker along the ruler: the ball moves between the two positions.

## 5. Bring the ball back up

The ball should end where it started, so frame 24 needs the same position as frame 0.

1. In the **Layer 1** row of the timeline, click the key on frame 0 (1) to select it.
2. Press **Ctrl+C** to copy it.
3. Click frame **24** on the ruler and press **Ctrl+V**. A copy of the key appears there (2).

<img src="../images/first-key-24.png" alt="The timeline with keys on frames 0, 12 and 24" width="1312">

## 6. Play it

1. Click **Play** (1) or press **Space**.
2. Turn on **Loop** (2) to play the animation over and over. Press **Space** again to stop.

<img src="../images/first-play.png" alt="The Play and Loop buttons in the timeline controls" width="1342">

## 7. Make it feel heavy

The ball moves at an even pace and slows down at both ends, which looks floaty. A real ball
speeds up as it falls and slows down as it rises. The **interpolation** of a key decides how the
value changes until the next key.

1. Right-click the key on frame 0 and choose **Ease in** (1): the ball starts slowly and
   speeds up.
2. Right-click the key on frame 12 and choose **Ease out**: the ball leaves the ground fast and
   slows down at the top.

<img src="../images/first-ease.png" alt="The interpolation menu of a key" width="314">

Play the animation again. To see the change at a glance, turn on **onion skin** with
**Shift+O**: the frames before the current one show in a faint color, and the frames after it in
another.

<img src="../images/first-result.png" alt="Onion skin shows the ball on the frames around the current one" width="1012">

## 8. Save and share

1. Press **Ctrl+S** to save the project as a `.kare` file.
2. Press **Ctrl+E** to export it as a video, an animated GIF or a series of pictures.

<img src="../images/first-export.png" alt="The Export window" width="440">

## Next steps

- Squash the ball when it hits the ground: on frame 12, scale the layer a little with the
  corner handles of **Transform Layer**. See [Transform layers](../layers/transform-layers.md).
- Draw a character and give it bones: see [Bones](../rigging/bones-basics.md).
- Open the **Bouncing Ball** example in the **Help** menu to see a finished version with squash
  and stretch.

## Related

- [Example projects](example-projects.md)
- [The timeline](../workspace/timeline-overview.md)
- [Keys and frames](../animation/keys-and-frames.md)

<!-- nav -->

---

[← Start kare](start-kare.md) · [Contents](../README.md) · [Example projects →](example-projects.md)

<!-- /nav -->
