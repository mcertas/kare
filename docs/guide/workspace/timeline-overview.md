# The timeline

The timeline at the bottom of the window shows time from left to right and your layers from top
to bottom. You play the animation, move between frames and edit keys here.

<img src="../images/ws-timeline.png" alt="The parts of the timeline" width="1344">

1. **Playback** — go to the start (**Home**), previous frame (**,**), play or pause (**Space** or
   **Enter**), next frame (**.**), go to the end (**End**), and **Loop**.
2. **Onion skin** (**Shift+O**) — shows the frames before and after the current one. While it is
   on, the button next to it opens its settings. The two sheet buttons beside it jump to the
   previous and next drawing.
3. **Keys / Curves** — switch between key rows and the curve editor.
4. **Frame readout** — the current frame, the last frame and the time in seconds (**setup** on
   frame 0).
5. **Add key**, **Delete key** and **Ripple** — make or remove keys on the current frame;
   **Ripple** moves later keys along when you move a key.
6. **Scale %** and **Duration** — stretch the selected keys in time, and set the last frame of the
   animation. Frame 0, shown darker, is the setup frame: it doesn't play and isn't exported (see
   [Keys and frames](../animation/keys-and-frames.md#frame-0-is-the-setup-frame)).
7. **Layer tree** — the **Markers** row, one row per audio track, and your layers. Click the
   small triangle of a layer to see a row for each animated property.
8. **Key rows** — the keys of each layer, shown as dots. A diamond marks a key with a different
   interpolation.

## Move between frames

- Click the **frame ruler** (the numbers above the rows), or drag along it to scrub.
- Press **,** and **.** to step one frame, **Home** and **End** to jump to the start and end.
- The red line shows the current frame.

The timeline scrolls by itself to keep the playhead in view.

## Zoom the timeline

- Hold **Ctrl** (**Cmd** on a Mac) and turn the mouse wheel over the timeline, or pinch on a touchpad.
- Or click **−** and **+** next to **Layers** at the top left of the timeline.
- Click **↔** to fit the whole animation.

## Work with keys

- **Select keys:** click a key, or drag a box around several keys on the rows. **Shift** adds to
  the selection.
- **Move keys:** drag them left or right.
- **Change the interpolation:** right-click a key and choose a type, such as **Ease in** or
  **Bounce**.
- **Copy and paste:** select keys, press **Ctrl+C**, go to another frame and press **Ctrl+V**.
- **Delete:** select keys and press **Delete**.

Keys are explained in detail in [Keys and frames](../animation/keys-and-frames.md).

## Resize and hide the timeline

Drag the short line on the top edge of the timeline to make it taller or shorter. Switching to
**Curves** makes the timeline taller by itself when the curves would have too little room. To hide
the timeline, choose **Window → Toggle Timeline**.

## Related

- [Make your first animation](../get-started/first-animation.md)
- [Keys and frames](../animation/keys-and-frames.md)

<!-- nav -->

---

[← The side panel and floating panels](side-panel-and-floating-panels.md) · [Contents](../README.md) · [Commands and keyboard shortcuts →](commands-and-shortcuts.md)

<!-- /nav -->
