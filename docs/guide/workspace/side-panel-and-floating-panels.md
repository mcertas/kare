# The side panel and floating panels

The side panel on the right shows the layer list and the settings of whatever you have selected.
Settings you need less often open in floating panels that you can place anywhere.

## The side panel

The side panel is made of sections. Which sections appear depends on what you have selected: the
active layer, shapes, points or bones.

<img src="../images/ws-side-panel.png" alt="The side panel with a layer inside a skeleton selected" width="329">

1. **Layers** — the layer list. It is always there.
2. **_Layer_ Settings** — the active layer's opacity and its options (for example **Guide**,
   which shows a layer only in the editor).
3. Sections for the active layer's kind and place: here **Bones · Skeleton**, because the
   **Arm** layer is inside a bone layer.

Click a section's heading to collapse or expand it. kare remembers which sections you closed.

| Section                   | When it appears                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| **Layers**                | Always: the layer list                                                                      |
| **_name_ Settings**       | When a layer is active: opacity, guide, patch, mask                                         |
| **Dials**                 | When the project has smart bones (see [Actions and dials](../rigging/actions-and-dials.md)) |
| **Bones · _skeleton_**    | When the active layer is inside a bone layer: binding and weights                           |
| **Bones**                 | When the active layer is a bone layer: the bone list                                        |
| **Switch · _name_**       | When the active layer is a switch layer or inside one                                       |
| **Warp · _name_**         | When the active layer is a warp layer                                                       |
| **Shape**                 | When shapes are selected: stacking order, fill rule, combining, wobble                      |
| **Points · _n_ selected** | When points are selected: **Smooth**, **Sharpen**                                           |

## Floating panels

Some settings open in a floating panel: the commands at the bottom of the **Layer** menu (**Blend
& Effects…**, **Layer Time…**, **Follow Path…**, **Depth (Parallax)…**, **Layer Comps…**),
**Animation → Actions…** and **Poses…**, and **Window → Brushes…** and **Color Palette…**.

<img src="../images/ws-floating-panel.png" alt="The Blend & Effects floating panel" width="360">

- Drag a panel by its title bar (1) to move it. Panels remember where you put them.
- Click **×** (2) or press **Esc** to close it.

A floating panel stays open while you work, and it always shows the **active layer**: click
another layer in the layer list and keep editing. A layer that uses any of the **Layer** menu's
settings shows a small **fx** mark in the layer list; click the mark to open that setting.

## Resize the side panel

Drag the left edge of the side panel to make it wider or narrower. To hide it, choose **Window →
Toggle Side Panel**. See [Layout and themes](layout-and-themes.md).

## Related

- [Layers basics](../layers/layers-basics.md)
- [Layout and themes](layout-and-themes.md)

<!-- nav -->

---

[← Navigate the canvas](canvas-navigation.md) · [Contents](../README.md) · [The timeline →](timeline-overview.md)

<!-- /nav -->
