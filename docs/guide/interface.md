# The interface

kare's window has six parts: the top bar, the toolbar on the left, the options bar above the
canvas, the canvas in the middle, the side panel on the right and the timeline at the bottom.

## Top bar

<img src="images/menu-file.png" alt="The File menu" width="334">

From left to right:

- The **menus**: File, Edit, Layer, Animation, View, Window and Help.
- The **project name** in the middle. Click it to rename the project; press Enter to confirm
  or Esc to cancel.
- The **file name** of the saved file ("Not saved" if you have never saved). A `•` after it
  means there are changes since the last save.
- The **autosave status**, for example "Saved in browser · 14:05".
- **Undo** and **Redo** buttons. Hover them to see which operation they will undo or redo.

The menus can be used with the keyboard too: ↑ ↓ ← → to move, Enter to choose, Esc to close.
Each menu entry shows its shortcut.

| Menu      | What is in it                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------- |
| File      | New, Open…, Save, Save As…, Document Settings…, Import SVG/PSD/Audio…, Export…, Preview             |
| Edit      | Undo, Redo, Cut, Copy, Paste, Duplicate, Delete, Select All, Deselect                               |
| Layer     | Blend & Effects…, Layer Time…, Follow Path…, Depth (Parallax)…, Layer Comps…                        |
| Animation | Play / Pause, frame stepping, New/Duplicate Drawing at Frame, markers, onion skin, Actions…, Poses… |
| View      | Command Palette…, Fit to Screen, light/dark theme, Show Performance Stats, Toggle GPU Drawing       |
| Window    | Toggle Side Panel, Toggle Timeline, Toggle History, Toggle Library, Reset Layout                    |
| Help      | Keyboard Shortcuts…, Show Tour, the example projects                                                |

**Document Settings…** sets the project's name, width and height (in pixels), frame rate and
duration, and shows how many layers, shapes, points and keys the project has.

## Toolbar

The toolbar has two columns. Related tools sit side by side, and a faint line separates the
groups. It runs the full height of the window, beside the timeline; on short screens (under
900 px tall) its buttons get a little smaller so every tool fits. Hover a tool to see its name,
shortcut letter and a short hint.

<img src="images/toolbar.png" alt="The toolbar" width="88">

1. **Select** (V) and **Lasso** (3); **Move** (T) and **Rotate** (2)
2. **Add Point** (A) and **Curve** (C); **Pencil** (P) and **Paint Bucket** (B)
3. **Rectangle** (R) and **Ellipse** (E); **Triangle** (Z) and **Polygon** (Y)
4. **Transform Layer** (L) and **Pivot** (1); **Warp Mesh** (G)
5. **Add Bone** (N) and **Manipulate Bones** (M); **Bone Strength** (S) and **Paint Weights**
   (W)

Each tool is explained on the page where you use it: [Drawing](drawing.md),
[Layers](layers.md), [Bones](bones.md) and [Smart Warp](warp.md).

## Layer menu and floating panels

The **Layer** menu opens the active layer's less used settings in floating panels: **Blend &
Effects…**, **Layer Time…**, **Follow Path…**, **Depth (Parallax)…**, and **Layer Comps…** for
the whole document. **Animation → Actions…** and **Animation → Poses…** open the actions and
the selected bone layer's poses the same way.

<img src="images/floating-panel.png" alt="The Blend & Effects panel, opened from the Layer menu" width="1400">

A floating panel stays open while you work: drag it by its title, close it with × or Esc. It
always shows the active layer, so you can pick another layer and keep editing. Panels remember
where you put them. A layer that uses any of these settings shows a small **fx** mark in the
layer list; click it to open the setting.

## Options bar

The bar above the canvas belongs to the active tool. On the left it shows the tool's name and
its settings (for example **Sides** for Polygon, **Close gaps** for Paint Bucket, **Move**,
**Scale** and **Angle** for Transform Layer; see [Layers](layers.md#moving-scaling-and-rotating-a-layer)).
Hover the tool's name to see how to use it. When the tool can't work on the active layer, the
bar says so in orange and tells you what to select (for example, the vector layers inside a
group, one click each).

<img src="images/options-bar.png" alt="The options bar with the Select tool" width="1012">

On the right, the **Scenes** menu shows the scene you are in. Click it to go to another scene
or to add, rename, reorder and delete scenes (see [Scenes](animation.md#scenes)).

## Canvas

- **Pan:** drag with the middle mouse button.
- **Zoom:** turn the mouse wheel; kare zooms around the cursor.
- **Zoom with the keyboard:** = zooms in and − zooms out (also + and − on the number pad);
  Shift+0 or a click on the zoom percentage shows the page at 100%.
- **Fit the page:** Shift+1 (View → Fit to Screen). A new or opened document is fitted
  automatically.
- **Resize the timeline:** drag the short line on its top edge. Switching to **Curves** makes
  the timeline taller if the curves would have too little room.
- **Rotate the view:** Shift+4 and Shift+6 turn it 15° left and right, or drag with Shift and the
  middle mouse button. Shift+5 (or the angle shown next to the zoom) turns it back. Rotating only
  changes how you look at the page, like turning a sheet of paper on the desk: the drawing and the
  exported animation are not rotated. Rectangle, Ellipse and the other shape tools still follow
  the page's edges, so on a turned page they come out turned too.

On a touch screen (tablet, touch laptop):

- **One finger** draws with the active tool, like the mouse.
- **Two fingers:** drag to pan, spread or pinch to zoom, twist to rotate the view. Rotation starts
  after a small twist, so zooming does not turn the page by accident, and it clicks into place at
  0°, 90°, 180° and 270°. A drawing started by the first finger is cancelled when the second one
  touches.
- **Tap with two fingers** to undo, **with three fingers** to redo.
- Once you have used a pen, fingers no longer draw: one finger pans too, so you can rest your hand
  on the screen while drawing (see [Drawing with a pen](drawing.md#drawing-with-a-pen)).

Messages that matter right now appear at the top of the canvas, for example when you are on
frame 0 of a rig (the setup pose) or editing an action.

## Tablet layout

On a tablet, kare switches to a layout that leaves most of the screen to the canvas (**View →
Toggle Tablet Layout** switches it on or off on any device):

- The **strip** at the edge of the canvas holds, from the top: the **active tool** (tap it to
  choose another tool from a large grid), the **line width** slider (drag up for thicker), **+**
  and **−** (the size of brushes and erasers, or the line width with tools such as Pencil), and **Undo** and **Redo**.
- The **options bar** above the canvas stays: the active tool's settings, colors and width. At its
  right end, next to the **Scenes** menu, the **Layers** button (two overlapping squares) opens the
  layer list and the layer settings as a drawer over the canvas; tap it again to close the drawer.
- The **timeline** shows only its controls and frame ruler; the arrow at its right end opens the
  full timeline with layers and keys, and closes it again.
- Buttons and fields are larger, so they are easy to hit with a finger.
- **View → Toggle Left-Handed Layout** moves the strip to the right edge.

kare chooses the tablet layout by itself when the device's main input is touch. Your choice in the
View menu is remembered in the browser.

## Side panel

The side panel shows the sections that fit what you have selected. Click a section heading to
collapse or expand it; kare remembers which sections you closed.

<img src="images/side-panel.png" alt="The side panel" width="299">

| Section                   | When it appears                                              |
| ------------------------- | ------------------------------------------------------------ |
| **Layers**                | Always: the layer list                                       |
| **_name_ settings**       | When a layer is active: opacity, guide, patch, mask          |
| **Dials**                 | When the project has smart bones (see [Actions](actions.md)) |
| **Bones · _skeleton_**    | When the active layer is inside a bone layer (binding)       |
| **Switch · _name_**       | When the active layer is a switch layer or inside one        |
| **Warp · _name_**         | When the active layer is a warp layer                        |
| **Bones**                 | When the active layer is a bone layer                        |
| **Shape**                 | When shapes are selected: stacking order, fill rule, Combine |
| **Points · _n_ selected** | When points are selected: Smooth, Sharpen                    |

## Timeline

<img src="images/timeline-keys.png" alt="The timeline with the keys of the Bouncing Ball example" width="1012">

The timeline at the bottom shows frames from left to right and your layers from top to
bottom. Its controls, from left to right:

- the playback buttons: go to start (Home), previous frame (,), play / pause (Space or Enter), next
  frame (.), go to end (End) and **Loop** (two circling arrows).
- The onion button: onion skin (Shift+O). While it is on, the **±2 ▾** button next to it opens
  the onion skin settings. The two sheet buttons next to them flip between drawings.
- **Keys** / **Curves**: switch between key rows and the curve editor.
- The frame readout: current frame / last frame and the time in seconds.
- **◆ Add key**, **Delete key**, **Ripple**, **Scale %** and the settings of the selected
  interpolation type. The interpolation itself is chosen by right-clicking a key.
- **Duration** (in frames). The frame rate is in **File → Document Settings**.

Below the controls are the frame ruler (click or drag to change frames; dragging on the rows
draws a selection box instead), the **Markers** row,
one row per audio track, and the layer tree. All of this is explained in
[Animation](animation.md).

## Command palette

Press **Ctrl+Space** to search every command by name. Type a few letters, move with ↑ ↓,
press Enter to run the command, or Esc to close the palette.

<img src="images/command-palette.png" alt="The command palette" width="584">

## Keyboard shortcuts

**Help → Keyboard Shortcuts…** (Ctrl+/) lists every command by category. Click **Change** and
press the new keys to give a command a different shortcut; kare warns you about conflicts. You
can reset one shortcut or all of them to the defaults. The default shortcuts are listed in
[Keyboard shortcuts](../shortcuts.md).

<img src="images/shortcuts.png" alt="The Keyboard Shortcuts window" width="560">

## History

**Window → Toggle History** (Ctrl+H) shows everything you have done and everything you can
redo. Click an entry to go back to just after that step; **Start** is the project before any
change.

## Library

**Window → Toggle Library** shows the content library at the bottom of the side panel. It keeps
characters, props and other layers for use in **all your projects** (it is stored in this
browser, apart from the projects).

- **Add layer** saves the active layer with everything in it: its children, animation, the
  brushes and textures it uses, and the actions that move it (a character's smart bones keep
  working). Each item shows a small picture of its frame 0.
- Click an item's picture to insert a copy above the active layer. Inserting is one undo step.
- Double-click a name to rename it; ⤓ exports the item as a `.karelib` file, × removes it.
- **Import…** adds items from a `.karelib` file, or every top layer of a `.kare` project as
  separate items. Use `.karelib` files to move your library to another computer or share it.

The library lives in the browser's storage: clearing the site's data empties it, so export
items you want to keep.

## Layout and theme

- Drag the edge of the side panel or the timeline to resize it (or focus the edge and use the
  arrow keys).
- Hide or show them from the **Window** menu. **Window → Reset Layout** brings back the
  default layout.
- kare follows your system's light or dark preference. **View → Toggle Light/Dark Theme**
  switches it; **View → Use System Theme** follows the system again.

## Autosave

kare saves your work in the browser all the time, so nothing is lost if you close the tab or
the browser crashes: the next time you open kare, your work is back. This is not the same as
saving a file; see [Files and export](files-and-export.md).
