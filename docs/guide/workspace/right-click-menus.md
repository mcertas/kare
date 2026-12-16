# Right-click menus

Right-click almost anything in kare to see what you can do with it. The menu shows only the commands
that work at that moment, with their shortcuts.

## Open a menu

- **Mouse:** click with the right button.
- **Keyboard:** press the **Menu** key or **Shift+F10**. Move with the arrow keys or type the first
  letter of a command; **→** opens a submenu, **Enter** runs the command, **Esc** closes the menu.
- **Touch screen:** press and hold for half a second without moving. (The pen's side button still
  pans the canvas.)

kare first selects what you right-clicked. If it was already part of a selection, the whole selection
stays and the command works on all of it.

## On the canvas

<img src="../images/ws-context-canvas.png" alt="The menu of a shape on the canvas" width="620">

- **A shape:** cut, copy, duplicate, **Copy style** and **Paste style**, flip, order, bind to a
  bone, delete.
- **A line or a point:** add a point there, hide or delete that line, smooth, sharpen, weld, open or
  close the shape.
- **A drawing on another layer:** **Select layer** makes its layer active, so you don't have to look
  for it in the list.
- **A bone:** see below.
- **An empty spot:** new layers, paste, fit the page, show the grid or onion skin. With the Camera or
  Perspective tool, or on a text, raster or Smart Warp layer, that layer's commands are there too.

### Flip a drawing

**Flip horizontally** and **Flip vertically** work on the selected shapes, or on the whole layer when
nothing is selected (also in the **Edit** menu). Flipped shapes keep their animation, as if seen in a
mirror. A flipped layer turns around its pivot: on frame 0 for the whole animation, on a later frame
from that frame on, so a character can turn around in the middle of a walk.

## Layers

Right-click a layer in the list or its name in the timeline:

- **Put in bone layer** moves the drawing into a skeleton you choose, or wraps it in a new bone layer.
  **Bends with the bones** also binds it, so it moves with the bones right away.
- **Group** and **Ungroup**. A group that is animated, moved, masked or has effects of its own can't
  be ungrouped, because its layers would change; kare tells you why.
- **Show only this** hides every other layer; **Show all layers** brings them back.
- **Convert to frame-by-frame** makes the layer the first drawing of a new switch layer. Go to
  another frame and press **Shift+N** to draw the next one.

Right-click the empty part of the list to add a layer of any kind, or to expand or collapse all
groups.

## Bones and poses

Right-click a bone on the canvas or in the **Bones** section:

- **Reset bone** and **Reset whole pose** go back to the setup pose on this frame.
- **Copy pose** copies the whole skeleton as it is on this frame; **Paste pose** puts it on another
  frame. **Paste mirrored pose** swaps left and right, which gives you the other step of a walk: pose
  one step, copy it, go to the next step and paste it mirrored. Bones pair by name, such as
  `Left Arm` and `Right Arm`, or `leg_L` and `leg_R`.
- **Use as IK target for** makes another bone reach for this one.
- **Parent**, **Pin bone**, **Hide** and **Delete bone**.

## The timeline

<img src="../images/ws-context-keys.png" alt="The menu of the selected keys in the timeline" width="620">

- **A key:** its interpolation; cut, copy, paste, **Duplicate to the current frame**; **Reverse keys**
  (with keys on more than one frame selected); and **Select**, to take the whole row or everything
  from that frame on.
- **An empty part of a row:** add a key or a drawing there, paste, and **Insert frames here** or
  **Remove frames from here**. These move every layer, marker, clip and sound together and change the
  duration. On a frame-by-frame layer, **Hold this drawing** sets how many frames it stays.
- **The ruler:** add a marker or end the animation there. **Play from here** and **Play to here**
  choose the part that plays and loops while you work on it; a blue line marks it. Export always uses
  the whole animation. **Play the whole animation** goes back.
- **Markers, action clips and sounds** have their own commands.

## Panels and tools

Scenes, symbols, actions, poses, layer comps, skins, switch drawings, library items, brushes and
palette colors all have a menu with **Rename**, **Delete** and their other commands.

- **A tool button:** **How to use it** opens the tool's page in the online guide; **Change shortcut…**
  opens the shortcuts window at that tool.
- **The position, angle and size fields** of a layer or bone: add or delete a key on this frame,
  go back to the starting value, copy or paste the value.

In other text fields your browser's own menu opens.

## Related

- [Commands and keyboard shortcuts](commands-and-shortcuts.md)
- [The timeline](timeline-overview.md)
- [Pose and animate bones](../rigging/pose-bones.md)

<!-- nav -->

---

[← Commands and keyboard shortcuts](commands-and-shortcuts.md) · [Contents](../README.md) · [History and the library →](history-and-library.md)

<!-- /nav -->
