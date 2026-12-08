# Layers

Everything in a kare project sits on a layer. Layers are listed in the **Layers** section of
the side panel; the top of the list is drawn in front.

## Layer types

| Type          | What it does                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| **Vector**    | Holds shapes. All drawing tools work here.                                                             |
| **Group**     | Holds other layers to move and organize them together. Groups can be nested.                           |
| **Image**     | A PNG or JPG picture, for backgrounds or reference.                                                    |
| **Raster**    | Pixels you paint, one drawing per frame range. See [Raster layers](drawing/raster-painting.md).        |
| **Symbol**    | An instance of a linked symbol: edit the symbol once, every instance changes. See [Symbols](#symbols). |
| **Bone**      | A skeleton. Layers inside it can follow its bones. See [Bones](bones.md).                              |
| **Switch**    | Shows one of its layers at a time. See [Switch layers](switch-and-audio.md).                           |
| **Warp**      | A bendable mesh around other layers. See [Smart Warp](warp.md).                                        |
| **Particles** | Rain, snow, dust, sparks, fire or smoke. See [Particles](#particles).                                  |

## Adding and deleting layers

<img src="images/layers-add.png" alt="The menu of more layer types" width="299">

The buttons under the layer list work like in most drawing and animation programs; hover a
button to see its name:

| Button                        | What it does                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **New vector layer** (page +) | Adds an empty vector layer.                                                                                                                                                                               |
| **New group** (folder +)      | Adds an empty group; drag layers into it.                                                                                                                                                                 |
| **More layer types** (+ ▾)    | **Bone layer**, **Switch layer**, **Warp**, [**Raster layer**](drawing/raster-painting.md), [**Guide layer**](#guide-layers), [**Note**](#notes) and **Image…** (a PNG or JPG, centered to fit the page). |
| **Duplicate layer**           | Copies the active layer (with its children, keys and bone binding) above it.                                                                                                                              |
| **Delete layer** (trash)      | Deletes the active layer (undo brings it back).                                                                                                                                                           |

A new layer is added above the active layer. **Warp** works differently: it wraps the active
layer in a warp layer, so select the layer you want to bend first.

The **Layer** menu has the same commands (**New Layer**, **New Group**, **Duplicate Layer**,
**Delete Layer**) and two more that work on the active layer:

- **Group Layer** (Ctrl+G) puts the active layer into a new group, in the same place. The
  layer doesn't move on the canvas. Layers inside a switch layer can't be grouped.
- [**Convert to Symbol…**](#symbols) turns the active layer into a reusable symbol.

## Organizing layers

1. Click a layer to make it the active layer. Tools and the side panel work on it.
2. Drag a layer up or down the list to change its order, or use **Layer → Raise Layer**
   (Ctrl+]) and **Lower Layer** (Ctrl+[).
3. Drop a layer onto the middle of a group, bone, switch or warp layer to put it inside.
   ▸ / ▾ expands and collapses a layer with children.
4. Double-click a layer's name to rename it.

Shapes are always edited on their own vector layer, as in Moho. With a group (or another
container) active, the drawing and point tools do nothing; the options bar above the canvas
lists the vector layers inside it, so one click picks the layer to edit. **Transform Layer** (L) moves, scales
and rotates the whole group with everything in it.

Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate the active layer (with its
children and animation) when no shapes are selected. A pasted layer goes above the active
layer.

### Changing the order over time

A character turning around needs its arm behind the body at first and in front of it later.
Select the group or bone layer that holds them and turn on **Animated layer order** in its
settings. Then go to the frame where the order changes and move the layer (drag it in the
list, or Raise / Lower Layer): kare sets a **layer order key** on that frame instead of changing
the order for the whole animation. The order stays until the next key; it never blends.

- The layer list shows the order of the current frame.
- The keys appear in the timeline as the container's **Layer order** row, where you can move,
  copy and delete them like other keys.
- On frame 0, before there are any keys, moving a layer changes the order for the whole
  animation, as usual.
- Layers you add later keep their place; deleting a layer doesn't break the keys.
- Turning **Animated layer order** off keeps the keys but ignores them; turning it back on brings
  them back.
- In a masked group the bottom layer stays the mask. While editing an action, moving layers
  changes the order for the whole animation.

## Visibility and lock

Each row starts with an icon for the layer type (pen curve: vector, folder: group, picture:
image, bone: bone layer, stacked cards: switch, mesh: warp, T: text, sticky note: note) and ends
with two buttons:

- the eye (**Hide** / **Show**) turns the layer's visibility off and on; a crossed-out eye
  means hidden;
- the padlock (**Lock** / **Unlock**) protects the layer from changes; an unlocked padlock is
  drawn faintly, a locked one clearly.

Layers inside a hidden or locked group cannot be edited either.

### Hiding a layer on some frames

Visibility can be animated, as in Moho: a prop that appears in the hand, a character who leaves
the scene, an effect that shows for a few frames.

1. Go to the frame where the layer should disappear (any frame after 0).
2. Click its eye. This adds a key: the layer is hidden from this frame on, until the next key.
3. Go to a later frame and click the eye again to show it from there.

- On frame 0, a layer without visibility keys is hidden or shown on every frame, as before.
- **Alt+click** on the eye always hides or shows the layer on every frame, without a key (to get
  it out of the way while you work).
- The keys are in the layer's **Visibility** row in the timeline. They don't blend: each one
  holds until the next. Move, copy or delete them like other keys.
- The eye and the layer name show the layer's state on the current frame.
- While editing an action, the eye hides or shows the layer on every frame.

## Layer comps

A layer comp remembers which layers are visible, under a name: for example "Background" (only
the scenery) and "Characters" (only the characters), to export them separately or to switch
quickly between versions of a scene. Open them with **Layer → Layer Comps…**.

1. Show the layers you want in the comp and hide the others (the eye buttons).
2. Click **Save visible layers as comp** and type a name (double-click a comp to rename it).
3. Click a comp in the list to show it again: the layers' visibility changes to the comp's (one
   undo step). The comp that matches the current visibility is marked ◉.

- ↻ (**Update**) saves the layers visible now into the comp.
- × deletes the comp; the layers are not changed.
- A layer added after the comp was saved is hidden when you show that comp. Update the comp to
  include it.
- In **File → Export…**, **Layers** chooses a comp: only its layers are rendered and its name is
  added to the file name. Your layers' visibility is not changed.

## Moving, scaling and rotating a layer

<img src="images/transform-layer.png" alt="The Transform Layer tool" width="1012">

Pick **Transform Layer** (L) to change the whole active layer:

1. Drag the layer to move it.
2. Drag a corner to scale it around its pivot.
3. Drag the top handle to rotate it. Hold Shift for 15° steps.
4. Drag the plus sign to move the pivot (the point the layer scales and rotates around). The
   layer itself does not move.

On a group, the child layers transform together.

The options bar above the canvas shows the same values as numbers, for the tool you use:

| Tool                    | Fields in the options bar                                            |
| ----------------------- | -------------------------------------------------------------------- |
| **Transform Layer** (L) | **Move** (X, Y), **Scale** (X, Y), **Angle** and **Reset**           |
| **Move** (T)            | **Move** (X, Y); with points selected, where the selected points are |
| **Rotate** (2)          | **Angle**                                                            |
| **Pivot** (1)           | **Pivot** (X, Y) and **Center pivot**                                |

**Opacity** is in the **_name_ settings** section, right under the layer list. Changing a value
on a frame after 0 creates a key (see [Animation](animation.md)). A ◆ next to a value means it
has a key on this frame; ◇ means it is animated but has no key here. **Reset** sets position,
angle and scale back to the default on this frame and keeps the pivot.

With **Move** and points selected, the bar shows how many points are selected and the middle of
the selection (in the layer's coordinates). Type a value and press Enter to move them there.

The pivot stays in the middle of the layer's drawing, wherever on the page you draw: every
time you draw, paste, delete or edit shapes, it moves to the middle again. This happens while
the layer is not rotated or scaled (then nothing moves on the page). Once you move the pivot
yourself (with Transform Layer or the **Pivot** fields), the layer keeps your pivot.
**Center pivot** moves it to the middle of the drawing again and goes back to following the
drawing; the layer stays where it is.

Tip: set the pivot before you animate a layer. The pivot itself is not animated (Center pivot
is not available on a layer whose position, angle or scale is animated).

## Text

Pick the **Text** tool (F) and click on the canvas: a text layer starts there (above the active
layer, marked **T** in the layer list) and a typing box opens right below it with the word
"Text" selected, so you can type right away. The text on the canvas changes as you type; Enter
or Esc finishes, Shift+Enter starts a new line, and a click elsewhere on the canvas finishes
too. To change a text later, click it with the Text tool. The text's **Text** section has:

- the text itself (Enter starts a new line);
- **Font** — common fonts found on most computers;
- **Size** and **Lines ×** (line spacing);
- **Color**, **Bold**, **Italic** and **Align** (left, center, right — around the point you
  clicked);
- **Reveal** — how much of the text shows, letter by letter. Animate it from 0% to 100% for a
  typewriter effect (row **Reveal** in the timeline).

To select a text later, click it with **Select** (V): its layer becomes the active layer and a
frame shows around it. Drag it with Select, or drag anywhere with **Move** (T), to move it (on
frames after 0 this makes a key, like Transform Layer). A text layer moves, turns, scales and
fades like any layer, can be bound to a bone, masked and
given effects, and its pivot stays in the middle of the text. The font is saved by name only: on
a computer without it, the browser uses a similar font.

## Symbols

A symbol is a part you use more than once: a walking character in a crowd, a spinning wheel,
a blinking light. You make it once; every copy of it (an **instance**) shows the same drawing
and animation, and when you change the symbol, all instances change.

1. Select a layer (a drawing, a group, or a whole rigged character) and choose **Layer →
   Convert to Symbol…**. The layer and its animation move into the symbol, and an
   instance takes its place, looking exactly the same.
2. The **Symbols** section lists the project's symbols with their number of instances
   (×2, ×3…). **Insert** adds another instance on top of the layer list.
3. **Edit** (or **Edit symbol** on a selected instance) opens the symbol: the canvas, the layer
   list and the timeline now show only the symbol, with its own frames. Draw, rig and animate
   as usual; the change appears in every instance. Set the symbol's **Length** and **Name** in
   the **Symbol** section, and click **Done** to go back.

Each instance is a layer of its own: move, turn, scale and fade it, give it effects, and use its
**Layer → Layer Time…** (offset and speed) so instances don't move in step. **Loop** (on by default)
starts the symbol again when it reaches its end; turn it off to stop on the last frame.
**Delete** in the Symbols list removes the symbol and all its instances. A layer with symbols
added to the **Library** takes its symbols along.

**Detach from symbol** (with an instance selected) turns that instance back into ordinary
layers: a group, with the instance's place, timing, effects, bindings and keys, holding its own
copy of the symbol's layers and animation. The symbol and its other instances don't change, and
the copy no longer follows the symbol. A looping symbol shorter than the document plays only once
after detaching.

**Symbols inside symbols:** a symbol can hold instances of other symbols, like a car symbol
with four instances of a wheel symbol. Make the wheel a symbol first; then either convert a
group that already holds wheel instances, or edit the car symbol and click **Insert** next to
the wheel in the Symbols list (while you edit a symbol, **Insert** adds the instance inside it).
You can also build it from the inside: while editing the car symbol, select a layer in it and
choose **Layer → Convert to Symbol…**; the layer becomes a new symbol with an instance inside the car.
Each nested symbol plays on its own timeline inside the outer one. Select a nested instance
while editing to loop it, detach it or edit its symbol. When you edit a symbol from inside
another one, the canvas banner shows the path (for example "Car › Wheel"), **Done** goes back to
the outer symbol, and **Back to main animation** leaves all of them at once. A symbol can't
contain itself or a symbol that contains it, so those **Insert** buttons are turned off.

Limits for now: the layer must be at the top level or inside a group, and actions (smart bones)
don't work inside a symbol.

## Guide layers

A guide layer holds drawings you need while working but not in the finished animation: a rough
sketch to trace over, a reference pose, a horizon line or a safe-area frame.

- Choose **More layer types (+ ▾) → Guide layer** under the layer list for a new one, or tick
  **Guide (editor only)** in any layer's properties to turn an existing layer (or a whole group)
  into a guide.
- Guides show faded while you edit, and are marked with a dashed-paper icon in the layer list.
- They are never drawn in exports, web pages, Lottie files, the preview player, library
  thumbnails or onion skins.
- You draw, edit and animate on a guide like on any other layer. Lock it (padlock) if you only
  want to trace over it.

## Notes

A note layer is a sticky note on the canvas: a reminder for yourself ("fix the arm at frame 40")
or a comment for someone you share the project with. Notes show only while you edit: they are
never drawn in exports, the preview player or library thumbnails.

1. Choose **More layer types (+ ▾) → Note** under the layer list. A note opens in the middle of the page (marked with a sticky note in the layer
   list), with the word "Note" selected in its **Note** section, so you can type right away.
2. In the Note section, set the **Width** (the text wraps to it), the text **Size** and the
   paper **Color** (yellow, pink, green or blue).
3. Click the note with **Select** (V) and drag it, or drag anywhere with **Move** (T) on the note
   layer, to move it.

Notes are not animated: moving or editing a note never makes a key, on any frame. Hide a note
layer (eye button) to get it out of the way, or put notes in a group to show and hide them together.

## Masks

A group can show its layers only inside the shape of its bottom layer, like a pupil that never
leaves the eye or a pattern that stays inside a shirt.

1. Put the mask shape (for example the white of the eye) at the bottom of a group and the
   layers to cut (the pupil) above it.
2. Select the group and turn on **Mask with bottom layer** in its settings.
3. The mask layer itself is hidden; turn on **Show mask** to draw it too (here: the white of
   the eye).
4. To animate, select the layer inside the group: the pupil layer with **Transform Layer** (L)
   to look around, or the mask layer with **Select** to move its points (a blink). The mask
   follows at every frame.

Only the filled shapes of the mask layer count (a group as the mask uses all its filled
shapes; an image uses its rectangle). Masks follow bones, warps and animation, and groups can
be masked inside masked groups. Hiding the mask layer (eye icon) turns the mask off. Moho offers
more masking modes per layer; kare 1.4 has the most common one, "the bottom layer is the mask".

## Patch layers

Where an arm meets a body, both shapes have an outline, so a line shows across the joint. A
**patch layer** hides it:

1. Inside the group with the parts, add a vector layer above them and draw a shape that covers
   the joint (any fill color).
2. Turn on **Patch layer** in its settings.

The patch shape is not drawn. Inside it, the fills of the layers below it in the same group are
drawn again without their lines, so the seam disappears while the outer outline stays.

## Following a path

A layer can travel along a line drawn on another layer: a car on a road, a bee's flight, a
ball thrown in an arc.

1. On a separate vector layer, draw the path (any open or closed shape; hide the layer if the
   path should not show).
2. Select the layer that should move, open **Layer → Follow Path…** and choose the shape in
   **Follow**.
3. Animate **Progress**: 0% is the first point of the path, 100% the end. At frame 0 set it to
   0%, at a later frame to 100% (any interpolation works; a closed path loops, 150% is one and
   a half laps). Keys go to the **Path** row of the timeline.
4. Turn on **Orient along path** to make the layer face where it is going.

The center of the layer's drawing (the middle of everything drawn on it, in the setup pose)
rides on the path. Choosing a path also moves the layer's pivot there, so the layer turns
(with Orient) and scales around the point on the path. **Move X / Y** shift the layer off the path —
for example up by half its height so a car drives on the road instead of through it — and the
angle and scale still work on top (they turn and scale around the pivot). Choose **None** to
stop following.

## Layer time

**Layer → Layer Time…** changes when and how fast the active layer's
animation plays, with everything inside it:

- **Offset** — starts the animation this many frames later (negative: earlier). Copy a
  walking character and give the copy an offset, and the two walk out of step.
- **Speed** — 50% plays at half speed, 200% twice as fast.

Keys stay where they were made, in the layer's own time; the timeline shows them where they
play. When you edit the layer at a frame, the key goes to the layer's own frame (rounded to a
whole frame when the speed is not 100%). Offset and speed of nested groups add up. The
**Curves** view still shows the layer's own frames.

## Particles

**Particles** in the **+▾** menu of the layer list adds a particle layer: many small dots,
streaks or squares that are born, fly and fade on their own. Its settings are in the side panel
while the layer is selected.

- **Preset**: **Rain**, **Snow**, **Dust**, **Sparks**, **Fire** or **Smoke**, sized for the
  page. Choosing one replaces the settings; then adjust them. Fire and smoke are soft dots:
  these two presets also add a **Blur** (and Fire a **Glow**) in **Blend & Effects**, which turn
  the dots into flames and clouds. Picking another preset removes those again, unless you
  changed them; your own effects stay. Put a smoke layer above a fire layer for a campfire.
- **Shape**: **Dots**, **Streaks** (drawn along the motion: rain, sparks), **Squares**
  (they turn: confetti, leaves) or **Drawing**: each particle draws a vector layer of yours (a
  leaf, a bird, a snowflake), sized to the particle's **Size**. Draw it on its own layer, hide
  that layer, and pick it under **Drawing**. **Turn** chooses whether the particles **tumble**
  (leaves, confetti) or **face where they go** (birds). The drawing stays linked: edit the layer
  and the particles change, and point keys on it play on every particle (flapping wings).
- **Emitter**: where particles are born, a rectangle in the layer's coordinates. A width or
  height of 0 makes it a line (rain falls from a line above the page), both 0 a single point
  (sparks).
- **A shape as emitter**: select shapes on a vector layer and choose **Layer → Particles from
  Selected Shapes**. A new particle layer appears just above, with the same transform, and the
  particles are born **Inside** the shapes or **On the outline** (sparkles on a logo, fire
  along a log). The emitter stays linked to the shapes: edit them, animate their points or move
  their layer, and the particles follow. If the shapes are deleted, the emitter keeps the copy
  made when it was created. Presets keep the shape; **Use a rectangle** goes back to the
  rectangle around it.
- **Rate** (particles per second) and **Life** (seconds). **Already running on frame 0** starts
  the effect as if it had been going for a while, so the rain already covers the page.
  **Rate** can be animated: change it on a later frame and it makes a key (◆), like the color
  effects. When the rate drops, fewer new particles are born, but the ones already flying live
  out their life, so rain dies down slowly instead of vanishing. The **Particle rate** row on
  the timeline shows its keys.
- **Motion**: **Speed** and its **Variation**, **Direction** (0° right, 90° down, −90° up) and
  **Spread**, **Gravity** (pulls them down while they fly; sparks fall back) and **Sway**
  (side to side, like snowflakes).
- **Look**: **Size** when born and when dying, its **Variation**, the start and end **Color**,
  **Opacity**, **Fade in and out**.
- **Pattern**: change the number for a different random pattern with the same settings.

The particles are worked out fresh on every frame, so a frame always looks the same and playback
can start anywhere. They can't be edited one by one: move, scale or rotate the whole layer with
**Transform Layer**, fade it with **Opacity**, stop it with a visibility key, and add a glow or
blur in **Blend & Effects**. Layer time slows the effect down or shifts it. Particles are not in
Lottie exports.

## Blend modes and effects

**Layer → Blend & Effects…** sets the active layer's blend mode and effects:

- **Blend** — how the layer mixes with what is below it: _Multiply_ darkens (shading),
  _Screen_ and _Add_ lighten (light, glow), _Overlay_ adds contrast, _Darken_ and _Lighten_
  keep the darker or lighter color.
- **Shadow** — a soft drop shadow: **Offset** X / Y, **Softness**, opacity (%) and **Color**.
- **Blur** — softens the whole layer (depth of field, glow).
- **Motion blur** — the number of earlier frames drawn behind the layer, each fainter than
  the one after it: a trail for fast moves. Frames before 0 are not used.

**Color** effects change the layer's colors:

- **Hue** — shifts every color around the color wheel (−180° to 180°).
- **Saturation** — 0% is gray, 100% the colors as drawn, more is stronger.
- **Brightness** — 0% is black, 100% the colors as drawn, more is brighter.
- **Tint** — paints the layer with one **Color** by an **Amount** (100%: a flat silhouette).
  A short white tint is the classic flash when a character is hit.
- **Glow** — a soft light of a **Color** around the layer; **Amount** is its strength and
  **Size** how far it spreads.

The color effects can be animated like opacity: change a value on a frame after 0 and it adds
a key (◆ next to the name; ◇ means animated, no key on this frame). Each one has its own row in
the timeline (**Hue**, **Saturation**, **Brightness**, **Tint**, **Glow**) and its curve in the
Curves view. Unticking **Tint** or **Glow** removes the effect and its keys. The colors of the
tint and the glow and the size of the glow are not animated.

Sizes are in document units, so effects keep their look at every zoom level and in exports.
On a group, effects apply to the whole group as one picture. A group with opacity below 100%
is also faded as one picture, so overlapping parts inside it don't show through each other.
Shadow, blur and motion blur are not animated. Onion skin shows layers without effects.

## Known limitations

- **Blur** works everywhere the canvas is drawn with the graphics card (WebGPU, see
  [Browser support](../browser-support.md)). Without WebGPU kare draws with the browser's canvas,
  which needs canvas filters for blur; where they are missing (older Safari), the layer is drawn
  sharp. Shadows and blend modes always work. Exported files are drawn with the browser's canvas
  too, so the same applies to them.
- Effects are drawn into an extra image the size of the view; many effect layers make drawing
  slower.

<!-- nav -->

---

[← Brush library and import](drawing/brush-library-and-import.md) · [Contents](README.md) · [Animation →](animation.md)

<!-- /nav -->
