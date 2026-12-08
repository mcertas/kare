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
- Space (or Enter) plays and pauses. **Loop** (two circling arrows) repeats the animation.
- **Duration** in the timeline sets the length in frames; the frame rate is in **File →
  Document Settings**. Frames are counted from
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
width** (set them in the options bar or with Paint Bucket on the frame you want). Colors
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

1. Click a key to select it; Shift+click selects more. To select many at once, drag a box
   around them on an empty part of the rows (Shift adds to the selection).
2. Drag selected keys left or right to move them in time (one undo step).
3. Right-click a key for its menu: the interpolation types (see below), **Copy keys**,
   **Paste keys** and **Delete keys**. Right-click an empty part of a row to go to that frame
   and paste there. The keyboard works too: Delete removes the selected keys, Ctrl+C copies
   them and Ctrl+V pastes them at the current frame.
4. **Delete key** removes the selected keys, or the active layer's keys on this frame if none
   are selected.

To change frames, click or drag in the frame ruler (the numbers above the rows). A click on an
empty part of a row also goes to that frame; dragging there draws a selection box instead.

### Ripple and Scale %

- With **Ripple** on, moving a key also moves the later keys of the same channels, so the
  timing after it stays the same.
- **Scale %** stretches or squeezes the time between the selected keys, measured from the
  first selected key. Select two or more keys, type a value and press Enter: `200` makes that
  part twice as slow, `50` twice as fast.

## Interpolation: the feel of the motion

Each key has an interpolation type. It decides how the value travels from that key to the
next one.

| Type                 | Motion                                                                      |
| -------------------- | --------------------------------------------------------------------------- |
| **Linear**           | Constant speed.                                                             |
| **Ease in-out**      | Starts slowly, speeds up, slows down at the end (the default for new keys). |
| **Ease in**          | Starts slowly and speeds up.                                                |
| **Ease out**         | Starts fast and slows down.                                                 |
| **Step**             | No in-between: the value jumps at the next key.                             |
| **Bezier**           | Your own curve, shaped with two handles.                                    |
| **Bounce**           | Falls to the target and bounces.                                            |
| **Elastic**          | Overshoots and wobbles like a spring.                                       |
| **Back (overshoot)** | Goes a little past the target and comes back.                               |
| **Noise**            | Travels linearly and shakes randomly on the way.                            |
| **Cycle**            | Repeats the frames before this key, forever.                                |

1. Select one or more keys.
2. Right-click one of them and choose a type. It is also used for keys you create from now on;
   to change only that, right-click an empty part of a row (**Interpolation for new keys**).
   The type of the selected keys is checked in the menu.
3. If all selected keys share a type with settings, the settings appear above the rows:
   **Amplitude** and **Period** for Elastic, **Overshoot** for Back, **Out X**, **Out Y**,
   **In X**, **In Y** for Bezier, **Amount** and **Every (frames)** for Noise, and
   **Back (frames)** for Cycle.

### Cycle: loops without copying keys

A Cycle key repeats the motion of the frames just before it. For a walk that takes 24 frames:

1. Animate one step from frame 0 to frame 24, with the pose at frame 24 the same as at frame 0.
2. Select the keys at frame 24 and choose **Cycle**; set **Back (frames)** to 24.

From frame 24 on, frames 0–23 play again and again, until the next key of that channel (if
any). Cycle keys are green in the timeline.

### Noise: shaking, trembling, buzzing

Noise moves from the key to the next one in a straight line and adds a smooth random shake on
top: **Amount** is how far it goes (in the value's unit: pixels, degrees…), **Every (frames)**
how often it changes direction (1 is a fast buzz, 12 a slow drift). The shake fades in after
the key and fades out before the next one, so keys keep their exact values. On the last key of
a channel, the shake goes on forever: one key with Noise makes a layer tremble in place. The
shake is the same every time you play, and each channel shakes differently. Noise keys are
orange in the timeline.

## The curve editor

Click **Curves** (next to **Keys**) to see the active layer's channels as colored motion
curves. What you see here is exactly what plays.

<img src="images/curves.png" alt="The Curves view of the timeline" width="1012">

- Drag a key up or down to change its value, left or right to change its frame.
- Select a Bezier key and drag its two handles to shape the speed of the motion.
- Click a channel name on the left to show or hide its curve. Expand other layers with ▸ to
  add their curves too. A point's position is two curves, X and Y.

### Speed graph

Click **Speed** (next to **Curves**) to see how fast each value changes instead of the value
itself: the height of the line is the change per frame, and the dashed line is 0.

- A flat line is a steady speed; a slope speeds up or slows down; a hill eases in and out.
- At 0 the value stands still. Below 0 it goes the other way (down, left, back).
- A sudden jump in the line is a sudden change of speed, such as a bounce.
- Click a key to select it and go to its frame. Change values and handles in the value curves
  (click **Speed** again).

## Motion path

**View → Toggle Motion Path** (Shift+P) draws the path of the active layer's pivot through the
frames, or the path of the selected bone's tip when a bone is selected on a bone layer.

- Each frame is a small dot: dots close together mean slow motion, far apart mean fast. This
  shows the easing at a glance.
- Squares mark the frames with keys; a ring marks the current frame.
- The path follows everything that moves the layer: its own keys, its groups, bones, actions,
  layer time and the camera.
- In long animations the path shows up to 120 frames around the current frame.

You can shape the motion on the path itself, with any tool picked:

- Drag a square (a key) to move the layer there on that frame; the key's X and Y change.
- Drag a dot between keys to make a new key on that frame.
- For a bone, dragging a point turns the bone on that frame so its tip follows the mouse.
- It is one undo step; Esc while dragging cancels. On a layer with its own time (Time
  section) the key goes to the layer's own frame. Frame 0 of an action is the rest pose and
  can't be changed this way.

## Shape tween

A shape tween turns one drawing into another: a circle into a star, a closed mouth into an open
one, a puddle into a splash. The two shapes may have any number of points.

1. Draw both shapes on the same layer: the start shape and, next to it or on top of it, the
   end shape.
2. Go to the frame where the change should start and select both shapes (for example with
   **Select** (V): drag a box around them, or Shift+click).
3. In the **Shape Tween** section, check the **Direction** (by default the lower shape turns
   into the upper one; **Swap** turns it around) and set the **Length** in frames.
4. Click **Create tween**.

The start shape gets new points that fit both outlines. They are keyed on the current frame
with the start outline and on the last frame with the end outline, and the end shape is
removed (it lives on as those keys). Fill, line color and line width get keys too when they
differ. Everything else works as with keys you make yourself: change the interpolation, shape
the timing in the curve editor, or move points on the last frame to change the end shape.

- The outlines are matched so that the shape does not twist on its way; corners stay sharp.
- A hole or part that only one shape has grows out of (or shrinks into) its own middle.
- Keys and bone bindings of the start shape's old points are not carried over; kare asks
  before it replaces them. Hidden edges and variable line width are not kept either.
- It is one undo step.

## Scenes

A longer film is easier to make in parts. A project can hold several **scenes** (shots), each
with its own layers, animation, length, sound, markers, actions, layer comps and camera. The
page size, frame rate, brushes, textures and symbols are shared.

<img src="images/scenes.png" alt="The Scenes menu" width="294">

- The **Scenes** menu at the right of the options bar (above the canvas) shows the scene you
  are in. Click it to see the scenes in playing order, with the current one highlighted; click
  another to go there (the canvas, layers and timeline switch to it).
- **Name** renames the current scene. **New scene** adds an empty one after it; **Duplicate**
  copies the current scene with everything in it. **Move up** and **Move down** change the
  order, and **Delete scene** removes the current one (a project keeps at least one).
- Each scene keeps its own **Duration** (in the timeline bar).
- To watch the whole film, use **File → Preview**: the player plays all scenes one after
  another, and its counter shows which scene is on. To make one video of all scenes, export
  with **Scenes → All scenes (one file)** (see [Export](files-and-export.md#export)).

Going to another scene, adding and deleting scenes are steps in the undo history.

## Onion skin

Onion skin shows the frames around the current one faintly, which helps with spacing and
frame-by-frame drawing.

<img src="images/onion-skin.png" alt="Onion skin shows the frames before and after" width="1012">

1. Click the onion button next to **Loop** in the timeline (or press Shift+O, **Animation →
   Toggle Onion Skin**).
2. While it is on, the **±2 ▾** button next to it opens the onion skin settings:
   - **Show**: how many frames (or drawings) before and after, ±1 to ±5.
   - **Count**: **Frames** shows the frames just before and after. **Drawings** shows the
     drawings before and after in frame-by-frame animation (a switch or raster layer), however
     many frames each one is held.
   - **Layers**: **Active** shows only the active layer (or the switch layer it is in);
     **All** shows every visible layer.
   - **Outlines only** draws thin outlines without fills, so you can see the lines of a
     drawing through the one you are working on.
   - **Colors** for the frames before and after (green and gray at first), and **Opacity** of
     the nearest one; farther ones are fainter.
   - **Reset to defaults** goes back to ±2 frames, green and gray at 40%.

The faint frames are drawn just below the active layer: a background below it stays under
them, and the drawing you work on stays on top. Onion skin is hidden during playback. The
settings are kept for your next session.

## Markers

Markers are labeled flags above the frames, useful for timing notes and lip sync.

- **Shift+M** (**Animation → Add Marker at Frame**) adds a marker on the current frame.
- Click a marker to go to its frame; drag it to move it.
- Double-click a marker to edit its **Label**, **Frame** and **Note**.
- Alt+. and Alt+, jump to the next and previous marker.
- **In games** in the marker dialog prepares the [sprite sheet export](files-and-export.md#sprite-sheets-for-games):
  a **Clip start** begins a named animation (the marker's label) that runs until the next clip
  start, with **Loop** and **Then play** (the clip a game plays next, such as jump → idle); an
  **Event** (footstep, sound, effect) fires on its frame, with the note as its data. The
  timeline shows ▶ for a clip start, ↻ for a looping one and ⚡ for an event.

## Exposure sheet

**Animation → Exposure Sheet…** shows the animation as a classic exposure sheet (X-sheet): one
row per frame going down, one column per animated layer.

- **Frame** — the frame number. A thick line marks every second.
- **Action** — the markers' labels and notes, on their frames.
- **Sound** — the name of each sound on the frame where it starts.
- One column for each switch layer and frame-by-frame (raster) layer: the drawing's name on the
  frame where it starts, then a line down while it is held. Raster drawings are numbered.
- One column for each other layer with keys (its points and bones included): ◆ on the frames
  with keys. Layers inside groups are indented. Layers without keys have no column.

Click a row to go to that frame. **Print…** prints only the sheet; choose **Save as PDF** in
the print window to make a PDF for the team.

## Camera

The page is what the camera sees. Move, zoom and turn the camera to frame the scene without
moving the layers; the player and every export show the same view.

<img src="images/camera.png" alt="The Camera Pan example" width="1400">

- Pick the **Camera** tool (4):
  - drag to move the camera (the scene follows the mouse);
  - Alt+drag up or down to zoom in or out;
  - Ctrl+drag to turn the camera around the middle of the page (hold Shift for 15° steps).
- The **Camera** section (shown while the Camera tool is picked) has the same values as numbers:
  **Move** X and Y, **Zoom** % and the angle. ◆ / ◇ mark keys, like on layers.
- Like layers, changing the camera on a frame after 0 makes a key; the timeline shows **Camera
  X**, **Camera Y**, **Camera zoom** and **Camera angle** rows at the top, and the curve editor
  shows the camera's curves while the Camera tool is picked.
- **Reset camera** removes the camera's keys and shows the whole page again.
- The camera belongs to the main timeline: it can't be moved while you edit an action.
- Drawing and editing tools keep working while the camera is moved, zoomed or turned.

### Depth (parallax)

Far things seem to move slower than near things when the camera moves. Select a layer and open
**Layer → Depth (Parallax)…** to set its **Parallax**:

- **100%** (the default): the layer moves with the camera.
- **50%**: half as much, for a far background; **30%** for very far hills.
- **0%**: the layer stays fixed on the screen, for titles, subtitles or a frame.
- **More than 100%**: the layer moves more, for close foreground things.

Parallax scales the camera's moving, turning and zooming for that layer and its children (a
child's own Parallax replaces its group's). It changes nothing while the camera is still. Open
**Help → Open Example: Camera Pan** to see it.

## Tips

- Want something to hold still for a while? Copy its key and paste it a few frames later, or
  use **Step**.
- Keys of an action are edited on the same timeline; see [Actions and dials](actions.md).
- For bones, remember that frame 0 is the setup pose; see [Bones](bones.md).

<!-- nav -->

---

[← Blend modes and effects](layers/blend-and-effects.md) · [Contents](README.md) · [Bones →](bones.md)

<!-- /nav -->
