# Keys and frames

kare animates with **keys**. A key stores a value — a position, an angle, a point's place, a color
— on one frame. Between two keys, kare fills in the frames for you. There is no separate record
mode: you make keys simply by changing things on the frame you want.

> **Tip:** Open **Help → Open Example: Bouncing Ball** and select the **Ball** layer to see a
> finished keyed animation.

## Move between frames

- Click or drag on the frame ruler of the timeline to go to a frame.
- Press **,** and **.** to step one frame back and forward. If the project has sound, you hear
  that frame's sound on each step.
- Press **Home** to go to frame 0 and **End** to go to the last frame.
- Press **Space** (or **Enter**) to play and pause. Playing starts from frame 1 (or from where you
  are) and **Loop** repeats frames 1 to the last.

## Frame 0 is the setup frame

As in Moho, **frame 0** is the setup frame: bones are set up there, and it holds the values the
animation starts from. It is shown darker in the timeline. It doesn't play and isn't exported;
the animation runs from **frame 1** to the last frame.

**Duration** in the timeline is the last frame of the animation: a duration of 48 plays frames 1
to 48, which is 2 seconds at 24 frames per second. The frame rate is in **File → Document
Settings**.

## How keys are made

- **On frame 0**, changing something that has no keys yet simply changes the drawing. No key is
  made.
- **On any other frame**, changing something makes a key on that frame. If it wasn't animated
  before, kare also keys its old value on frame 0, so the change animates from there.
- Once something is animated, every change writes a key on the current frame (frame 0 included).

This works for a layer's position, angle, scale and opacity; the positions of points, bones and
warp mesh points; switch layers; and a shape's **fill color**, **line color** and **line width**.
Colors blend smoothly between keys; setting a color to **None** turns the fill or line off from
that key on.

You can also key on purpose: **◆ Add key** keys the active layer's current values on this frame.

## See the keys

The timeline lists every layer as a tree. Click a row to make that layer active. Click **▸** /
**▾** to show or hide a layer's rows for each animated property (position, angle, points, bones,
colors…) and the layers inside groups. A closed row sums up all the keys beneath it.

## Select and move keys

1. Click a key to select it; **Shift**+click or **Ctrl**+click (**Cmd** on a Mac) adds more, and
   clicking a selected key that way takes it out again. To select many at once, drag a box
   around them on an empty part of the rows (1); hold **Shift** or **Ctrl** to add the box to
   the selection.
2. Drag the selected keys left or right to move them in time.

<img src="../images/anim-select-keys.png" alt="Three selected keys; Ripple and Scale % in the timeline controls" width="1072">

- With **Ripple** (2) on, moving a key also moves the later keys of the same properties, so the
  timing after it stays the same.
- **Scale %** (3) stretches or squeezes the time between the selected keys, measured from the
  first selected key: `200` makes that part twice as slow, `50` twice as fast.

## Copy, paste and delete keys

- Right-click a key for its menu: the interpolation types (see [Interpolation](interpolation.md)),
  cut, copy, paste and delete, **Reverse keys**, and **Select** to take the whole row or every key
  from that frame on.
- Right-click an empty part of a row to go to that frame and paste there.
- With keys selected, **Ctrl+X** cuts and **Ctrl+C** copies them, **Ctrl+V** pastes them at the current frame and
  **Delete** removes them.
- **Delete key** in the timeline removes the selected keys, or the active layer's keys on this
  frame if none are selected.

> **Tip:** To hold a pose for a while, copy its key and paste it a few frames later, or use the
> **Step** interpolation.

## Add or remove time

1. Right-click a frame on the ruler, or an empty part of a row.
2. Choose **Insert frames here** or **Remove frames from here**, then how many.

Every layer, marker, clip and sound after that frame moves together, and the duration changes.
Removing frames also removes the keys on them.

To play only a part while you work on it, right-click the ruler and choose **Play from here** and
**Play to here**; see [Right-click menus](../workspace/right-click-menus.md).

## Related

- [Interpolation](interpolation.md)
- [The curve editor](curve-editor.md)
- [The timeline](../workspace/timeline-overview.md)

<!-- nav -->

---

[← Blend modes and effects](../layers/blend-and-effects.md) · [Contents](../README.md) · [Interpolation →](interpolation.md)

<!-- /nav -->
