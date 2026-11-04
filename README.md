# kare

A 2D vector and bone animation program that runs in the browser. For the development plan, see
the [roadmap](animasyon-programi-yol-haritasi.md).

## Running

Requirements: Node.js 20 or later and pnpm (`npm install -g pnpm@9`).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173 (development build; it refreshes automatically when the code
changes).

### Installing as an app

```bash
pnpm app
```

This builds the stable release and serves it at http://localhost:4173. In Chrome or Edge, click
the **Install** icon in the address bar. The installed kare opens in its own window,
double-clicking a `.kare` file opens that file in kare, and it works even when the server is
off. The development build (5173) and the installed build (4173) are separate addresses; their
automatic saves in the browser are separate too.

## Tools

| Tool             | Shortcut | Usage                                                                   |
| ---------------- | -------- | ----------------------------------------------------------------------- |
| Select           | V        | Click; Shift to add/remove; drag on empty space: box selection          |
| Add Point        | A        | Click repeatedly; click the first point: close; click a line: insert    |
| Pencil           | P        | Draw freehand by dragging; returning to the start closes the shape      |
| Curve            | C        | Drag a selected point's handle; Alt: split handles / pull a handle out  |
| Rectangle        | R        | Drag; Shift: square; Alt: from center                                   |
| Ellipse          | E        | Drag; Shift: circle; Alt: from center                                   |
| Move             | T        | Drag from anywhere: move the selection                                  |
| Paint Bucket     | B        | Click inside: fill; click a line: stroke color; Alt+click: pick a color |
| Transform Layer  | L        | Drag: move; corner: scale; top handle: rotate; plus: pivot              |
| Add Bone         | N        | Drag on a bone layer; adds a child to the selected bone, Esc: new chain |
| Manipulate Bones | M        | Click a bone: select; drag: rotate; Alt: length; round tip: move        |

Layers are in the right panel: add (vector, group, bone, image), reorder or move into a group
by drag and drop, rename by double-clicking.

Delete: delete selected points · Esc: clear selection / finish drawing · Ctrl+A: select all ·
Arrow keys: nudge 1 unit (10 with Shift)

## Bones

1. Add a bone layer with Layers → **+ Bone** and draw the bones with **Add Bone (N)**.
2. Drag drawing layers into the bone layer.
3. Select a drawing layer; in the **Bones** section of the right panel, bind the layer to a
   bone, or use **Bind all points to nearest bones** to bind the points to the nearest bones.
4. Select the bone layer and, on another frame, rotate the bones with **Manipulate Bones (M)**:
   the bound shapes move along with them and the keys are created automatically.

**Flexi-binding (bending shapes):** in the Bones section of a drawing layer, choose Layer →
**Flexible (bends)**; the points bend together with nearby bones (like an elbow). On the bone
layer, click and drag a bone with **Bone Strength (S)** to enlarge or shrink its area of
influence. For fine-tuning, use **Paint Weights (W)** on the drawing layer: Ctrl+click to pick
a bone, then paint so that points follow that bone more (Alt: less; red is full, blue is
none). `[` and `]` shrink and enlarge the brush.

**IK and constraints:** in Manipulate Bones, **Ctrl+drag** pulls the tip of a bone and the
parent rotates too. To pin a foot to the ground, draw a root "target" bone at the tip of the
foot, select the shin bone, and choose that bone as Bones → Constraints → **IK target**; when
the hip moves, the leg bends and the foot stays in place. The same section has an angle limit
(**Limit angle**) and following another bone (**Follow**). To attach one skeleton to a bone of
another skeleton, drag the bone layer into the other bone layer and bind it to that bone in
the Bones section.

## Brushes

Pick a brush from the **Brush** list in the Color section (Soft Round, Pencil, Ink, Chalk,
Dots); the strokes of selected shapes and of newly drawn ones are stamped with the brush.
Settings such as spacing, jitter and tapering are in the window opened by the **Settings…**
button next to it; the preview shows the result. When **Same on every frame** is turned off,
the stroke changes slightly on every frame (a boiling line).

For your own brush, choose a PNG with **Import brush image…** in the **Settings…** window: a
black shape on a transparent background works best. When **Tint with stroke color** is on, the
dark parts are stamped in the stroke color; when it is off, the image is stamped in its own
colors. Imported brushes are saved in the project file.

## Actions and smart bones

For short poses that play when a bone is rotated (blinking, raising an eyebrow):

1. On the bone layer, draw and select a bone to be used as the "dial".
2. Actions → **New action**: a new action is created and editing starts (it says so above the
   canvas).
3. Go to the last frame of the action and strike the pose (rotate bones, move points). Frame 0
   is the rest pose and cannot be changed.
4. Return to the main animation with **Done**. As you turn the slider in the **Dials** panel,
   the action plays; create keys with the slider on the frames you want.

The effect of an action is added on top of the main animation; several actions can be used
together.

## Frame by frame and switch

Add a switch layer with Layers → **+ More → Switch**. Go to a frame, press **Shift+N** to open
a new drawing on that frame and draw; repeat on the following frames. **Shift+O** turns on
onion skin: earlier frames appear green, later ones gray. For ready-made drawings such as mouth
shapes, drag layers into the switch and choose in the Switch section of the right panel which
one appears on which frame.

## Audio and lip sync

1. Add the audio file with **File → Import Audio…**; the waveform appears in the timeline.
2. Put the mouth shapes (e.g. drawings named "AI", "E", "O", "MBP", "rest") into a switch
   layer.
3. Listening to the audio (when stepping frame by frame with `,` / `.`, that frame's sound is
   played), add a marker with **Shift+M** at the frames where syllables begin and set its label
   to the name of the mouth shape.
4. Select the switch layer and press the **Key from markers** button in the right panel.

Quick way: order the mouth shapes in the switch from closed to open, bottom to top, and use
**Lip-sync from audio** to key them automatically according to the audio loudness. For the
audio level, click the name of the audio track in the timeline. In MP4/WebM export the audio is
added to the video.

## The feel of motion

In the timeline, select keys and change the interpolation type from the **Interpolation**
list: Linear, Ease, Step, Bezier, Bounce, Elastic (spring), Back (overshoot and return). The
settings for the selected keys' type (e.g. Elastic's amplitude) appear next to it. **Scale %**
stretches or shrinks the span between the selected keys; with **Ripple** on, moving a key
shifts the following ones too. The **Curves** view shows the motion curves: drag the keys and
shape the acceleration and deceleration of the motion with the handles of Bezier keys; click
channel names to choose which curves are shown.

## Animation

Go to a frame in the timeline at the bottom and change the layer or points; a key is created
automatically on that frame. Enter: play/pause · `,` / `.`: previous/next frame · Home / End:
to start/end. Keys can be dragged; while the timeline is focused, Delete removes and
Ctrl+C / Ctrl+V copies/pastes.

## Files and export

- **Save** (Ctrl+S) / **Save as** (Ctrl+Shift+S) / **Open** (Ctrl+O): a `.kare` package or
  `.json`. The work is also saved automatically in the browser.
- **Export** (Ctrl+E): MP4, WebM, GIF, PNG sequence.
- **Preview**: opens the animation in the player without the editor. The player can be
  embedded in another page:

```html
<iframe src="https://<adres>/player.html?src=animasyon.kare" width="640" height="400"></iframe>
```

## Canvas shortcuts

| Action | Shortcut                                  |
| ------ | ----------------------------------------- |
| Pan    | Middle button or Space + left-button drag |
| Zoom   | Mouse wheel (around the cursor)           |
| Fit    | Shift+1                                   |
| Undo   | Ctrl+Z                                    |
| Redo   | Ctrl+Y or Ctrl+Shift+Z                    |

## Commands and shortcuts

- **Ctrl+Space**: command palette; finds and runs any command by name.
- **Ctrl+/** (Help → Keyboard Shortcuts…): see and change all shortcuts.
- **Ctrl+C / X / V / D**: copy, cut, paste, duplicate the selected shapes (the layer if there is
  no selection).
- **Ctrl+H**: history panel. Panels are hidden from the Window menu; they are resized by
  dragging their edges. Light/dark theme from the View menu.

Performance budget: [docs/performance.md](docs/performance.md).
