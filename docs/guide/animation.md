# Animation

kare animates with keys. A key stores a value (a position, an angle, a point's place…) on a
frame; between two keys kare fills in the frames for you.

Try **Help → Open Example: Bouncing Ball** to see a finished keyed animation: select the Ball
layer to see its keys, then switch the timeline to **Curves**.

## Frames

- Click or drag on the timeline ruler to go to a frame.
- `,` and `.` step one frame back and forward; on each step you hear that frame's sound if
  the project has audio.
- Home and End jump to the first and last frame.
- Enter plays and pauses. **Loop** (⟳) repeats the animation.
- **FPS** sets the frame rate and **Duration** the length in frames. Frames are counted from
  0, so a duration of 48 gives frames 0 to 47.

## Keys are created automatically

You never need a separate "record" mode. The rule is:

- **On frame 0**, changing something that has no keys yet simply changes the drawing. No key
  is created.
- **On any other frame**, changing something creates a key on that frame. If it was not
  animated before, kare also keys its old value on frame 0, so the change animates from
  there.
- Once something is animated, every change writes a key on the current frame (frame 0
  included).

This works for layer position, angle, scale and opacity, the positions of shape points, bones,
warp mesh points, switch layers, and a shape's **fill color**, **line color** and **line
width** (set them in the Color section or with Paint Bucket on the frame you want). Colors
blend smoothly between keys; setting a color to **None** turns the fill or line off from that
key on. Handles, brushes and the widths drawn with Line Width are the same on every frame.

Animated colors and widths appear in the timeline as **Fill color**, **Line color** and **Line
width** rows under the layer; Line width can also be shaped in the curve editor. While you edit
an action, color and width changes apply to the drawing itself (actions don't animate styles
yet).

You can also key on purpose: **◆ Add key** keys the active layer's current values on this
frame.

## Working with keys

The timeline lists every layer as a tree. Click a row to make that layer active. Click ▸ / ▾
to show or hide a layer's channel rows (position, angle, points, bones, switch) and the layers
inside groups. A closed row summarizes all the keys beneath it.

1. Click a key to select it; Shift+click selects more.
2. Drag selected keys left or right to move them in time (one undo step).
3. With the timeline focused, Delete removes the selected keys, Ctrl+C copies them and Ctrl+V
   pastes them at the current frame.
4. **Delete key** removes the selected keys, or the active layer's keys on this frame if none
   are selected.

### Ripple and Scale %

- With **Ripple** on, moving a key also moves the later keys of the same channels, so the
  timing after it stays the same.
- **Scale %** stretches or squeezes the time between the selected keys, measured from the
  first selected key. Select two or more keys, type a value and press Enter: `200` makes that
  part twice as slow, `50` twice as fast.

## Interpolation: the feel of the motion

Each key has an interpolation type. It decides how the value travels from that key to the
next one.

| Type                 | Motion                                           |
| -------------------- | ------------------------------------------------ |
| **Linear**           | Constant speed (the default).                    |
| **Ease in-out**      | Starts slowly, speeds up, slows down at the end. |
| **Ease in**          | Starts slowly and speeds up.                     |
| **Ease out**         | Starts fast and slows down.                      |
| **Step**             | No in-between: the value jumps at the next key.  |
| **Bezier**           | Your own curve, shaped with two handles.         |
| **Bounce**           | Falls to the target and bounces.                 |
| **Elastic**          | Overshoots and wobbles like a spring.            |
| **Back (overshoot)** | Goes a little past the target and comes back.    |

1. Select one or more keys.
2. Choose a type from the **Interpolation** list. The same list also sets the type for keys
   you create from now on.
3. If all selected keys share a type with settings, the settings appear next to the list:
   **Amplitude** and **Period** for Elastic, **Overshoot** for Back, and **Out X**, **Out Y**,
   **In X**, **In Y** for Bezier.

## The curve editor

Click **Curves** (next to **Keys**) to see the active layer's channels as colored motion
curves. What you see here is exactly what plays.

- Drag a key up or down to change its value, left or right to change its frame.
- Select a Bezier key and drag its two handles to shape the speed of the motion.
- Click a channel name on the left to show or hide its curve. Expand other layers with ▸ to
  add their curves too. A point's position is two curves, X and Y.

## Onion skin

Onion skin shows the frames around the current one faintly, which helps with spacing and
frame-by-frame drawing.

1. Click **Onion** in the timeline (or press Shift+O, **Animation → Toggle Onion Skin**).
2. Choose how many frames to show before and after: ±1 to ±5.

Earlier frames are tinted green and later frames gray. Onion skin shows the active layer and
is hidden during playback.

## Markers

Markers are labeled flags above the frames, useful for timing notes and lip sync.

- **Shift+M** (**Animation → Add Marker at Frame**) adds a marker on the current frame.
- Click a marker to go to its frame; drag it to move it.
- Double-click a marker to edit its **Label**, **Frame** and **Note**.
- Alt+. and Alt+, jump to the next and previous marker.

## Tips

- Want something to hold still for a while? Copy its key and paste it a few frames later, or
  use **Step**.
- Keys of an action are edited on the same timeline; see [Actions and dials](actions.md).
- For bones, remember that frame 0 is the setup pose; see [Bones](bones.md).
