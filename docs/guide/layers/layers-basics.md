# Layers basics

Everything in a kare project sits on a **layer**. Layers are listed in the **Layers** section of
the side panel. The layer at the top of the list is drawn in front of the others, like sheets of
glass stacked on top of each other.

## Kinds of layers

| Kind          | What it holds                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Vector**    | Shapes. All the vector drawing tools work here.                                                                                |
| **Group**     | Other layers, to move and organize them together. Groups can be nested.                                                        |
| **Image**     | A PNG or JPG picture, for backgrounds or reference.                                                                            |
| **Raster**    | Pixels you paint. See [Raster painting](../drawing/raster-painting.md).                                                        |
| **Text**      | A line or paragraph of text. See [Text, notes and guide layers](text-and-notes.md).                                            |
| **Symbol**    | An instance of a reusable symbol. See [Symbols](symbols.md).                                                                   |
| **Bone**      | A skeleton; layers inside it follow its bones. See [Bones](../rigging/bones-basics.md).                                        |
| **Switch**    | Shows one of its layers at a time. See [Switch layers](../frame-by-frame/switch-layers.md).                                    |
| **Warp**      | A bendable mesh around other layers. See [Smart Warp](../rigging/smart-warp.md) and [Bend a picture](../rigging/draw-mesh.md). |
| **Particles** | Rain, snow, dust, sparks, fire or smoke. See [Particles](particles.md).                                                        |

## The layer list

<img src="../images/lay-list.png" alt="The layer list and its buttons" width="321">

1. **New vector layer** — adds an empty vector layer above the active one.
2. **New group** — adds an empty group; drag layers into it.
3. **More layer types** (**+ ▾**) — **Bone layer**, **Switch layer**, **Warp**, **Raster
   layer**, **Particles**, **Guide layer**, **Note** and **Image…**.
4. **Duplicate layer** — copies the active layer, with its children, keys and bone binding.
5. **Delete layer** — deletes the active layer (undo brings it back).
6. **Eye** — hides or shows the layer.
7. **Padlock** — locks the layer against changes.

A layer that uses any of the **Layer** menu's settings (effects, layer time…) shows an **fx**
mark; click it to open that setting.

## Add a layer

1. Click the layer that the new layer should go above.
2. Click **New vector layer**, **New group**, or choose a kind from **More layer types**.

<img src="../images/layers-add.png" alt="The More layer types menu" width="299">

**Warp** works differently: it wraps the active layer in a warp layer, so select the layer you
want to bend first. **Image…** asks for a picture and centers it to fit the page.

The **Layer** menu has the same commands (**New Layer**, **New Group**, **Duplicate Layer**,
**Delete Layer**).

## Select, rename and reorder layers

- Click a layer to make it the **active layer**. Tools and the side panel work on it.
- Double-click a layer's name to rename it.
- Drag a layer up or down the list to change the order, or use **Layer → Raise Layer**
  (**Ctrl+]**) and **Lower Layer** (**Ctrl+[**).
- Drop a layer onto the middle of a group, bone, switch or warp layer to put it inside. Click
  **▸** / **▾** to expand or collapse a layer with children.

> **Note:** Shapes are always edited on their own vector layer. With a group active, the drawing
> tools do nothing, and the options bar lists the vector layers inside it: one click picks the
> layer to edit. **Transform Layer** (**L**) still moves the whole group.

## Work with several layers

1. Click a layer, then **Ctrl**+click (**Cmd** on a Mac) the others, or **Shift**+click to take every
   layer in between. A line at the left of the row marks them.
2. Right-click one of them to group, hide, lock or delete them together, or to put them in a bone
   layer. You can also drag them to another place.

The tools still work on one layer, the darker row. Click a layer without a key to select only that
one.

## Copy and paste layers

With no shapes selected, **Ctrl+C**, **Ctrl+X**, **Ctrl+V** and **Ctrl+D** copy, cut, paste and
duplicate the active layer, with its children and animation. A pasted layer goes above the active
layer.

## Related

- [Transform layers](transform-layers.md)
- [Groups, masks and patches](groups-masks-patches.md)
- [Visibility, lock and layer comps](visibility-and-comps.md)

<!-- nav -->

---

[← Brush library and import](../drawing/brush-library-and-import.md) · [Contents](../README.md) · [Visibility, lock and layer comps →](visibility-and-comps.md)

<!-- /nav -->
