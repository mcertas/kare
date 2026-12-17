# Tools and the options bar

The toolbar on the left holds every tool, and the options bar above the canvas shows the
settings of the tool you have picked.

## Pick a tool

- Click a tool on the toolbar, or press its shortcut key.
- Hover a tool to see its name, its shortcut and a short hint on how to use it.

The toolbar has two columns: related tools sit side by side, and a faint line separates the
groups. On short screens it uses smaller buttons in three columns, so every tool fits. Right-click a
tool for its guide page or to change its shortcut.

<img src="../images/ws-toolbar.png" alt="The toolbar" width="88">

| Group            | Tools (shortcut)                                                                                                                        | What they are for                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Select           | **Select** (V), **Lasso** (3), **Move** (T), **Rotate** (2), **Scale**, **Transform Layer** (L)                                         | Select points and shapes; move, turn and resize them or whole layers                    |
| Draw             | **Add Point** (A), **Curve** (C), **Pencil** (P), **Blob** (O), **Paint Bucket** (B), **Gradient** (U), **Erase** (X), **Simplify** (K) | Draw lines and filled shapes point by point or freehand, fill and erase them            |
| Lines and points | **Line Width** (I), **Hide Edge** (H), **Delete Edge** (D), **Weld** (J), **Magnet** (Q)                                                | Change line thickness, hide or delete parts of a line, join points and reshape drawings |
| Shapes and text  | **Shapes** — **Rectangle** (R), **Ellipse** (E), **Triangle** (Z), **Polygon** (Y); **Text** (F)                                        | Draw ready-made shapes and add text                                                     |
| Raster           | **Paint Brush** (5), **Raster Eraser** (6)                                                                                              | Paint and erase pixels on a raster layer                                                |
| Layers           | **Pivot** (1), **Warp** (G)                                                                                                             | Set the center a layer turns around, and bend layers with a mesh                        |
| Scene            | **Camera** (4), **Perspective** (9)                                                                                                     | Move the camera and place a perspective guide                                           |
| Bones            | **Add Bone** (N), **Manipulate Bones** (M), **Translate Bone**, **Scale Bone** (0), **Bone Strength** (S), **Paint Weights** (W)        | Build skeletons, pose and stretch them, and control how they bend drawings              |

Every tool is explained on the page where you use it, for example [Drawing basics](../drawing/drawing-basics.md) and
[Bones](../rigging/bones-basics.md). The full list of tool hints is in [Keyboard shortcuts](../../shortcuts.md).

## Use the options bar

The options bar belongs to the active tool. With a drawing tool, or with **Select** while a shape
is selected, it shows the colors and the line of new or selected shapes.

<img src="../images/ws-options-select.png" alt="The options bar of the Select tool with a shape selected" width="1072">

1. **Tool name** — hover it to see how to use the tool. Next to it, kare tells you what is
   selected (here, one shape).
2. **Tool settings** — here the **Fill** and **Stroke** colors, the line **Width** and the
   **Brush**. Changes apply to the selected shapes at once and to the shapes you draw next.
3. **Scenes** menu — the scene you are in. Click it to switch scenes or to add, rename, reorder
   and delete scenes.

Each tool shows only the settings it uses, and some tools have none. **Pencil** has the pen settings (pressure, tilt and smoothing)
and its colors:

<img src="../images/ws-options-pencil.png" alt="The options bar of the Pencil tool" width="1012">

**Transform Layer** shows the layer's position, scale and angle as numbers you can type:

<img src="../images/ws-options-transform.png" alt="The options bar of the Transform Layer tool" width="1012">

Number fields apply what you type while you type it, and the whole change is one step to undo.
You can also drag up or down in a number field, or use the arrow keys.

### When a tool can't work here

When the tool doesn't fit the active layer, the options bar says so in orange and tells you what
to do. Here **Paint Brush** is picked while a vector layer is active:

<img src="../images/ws-options-warning.png" alt="An orange hint in the options bar" width="1012">

When the layer you need is inside a group or a bone layer, the hint shows a button for each
fitting layer: click one to make it active.

## Related

- [The workspace at a glance](workspace-overview.md)
- [Commands and keyboard shortcuts](commands-and-shortcuts.md)
- [Drawing basics](../drawing/drawing-basics.md)

<!-- nav -->

---

[← Menus and the top bar](menus-and-top-bar.md) · [Contents](../README.md) · [Navigate the canvas →](canvas-navigation.md)

<!-- /nav -->
