# Import PSD files

**File → Import → Photoshop Layers…** brings a Photoshop file in with its layers, so a character painted in
Photoshop (or Krita, Procreate, GIMP… saved as .psd) can be rigged and animated in kare. With tags in
the layer names, kare builds the bones, switch layers and masks for you.

## Import a PSD file

1. Choose **File → Import → Photoshop Layers…** and pick the file.
2. A window shows what kare will add — pictures, bones, switch layers — before anything changes.
   **Skip hidden layers** leaves hidden layers and groups out.
3. Click **Import**.

<img src="../images/psd-import.png" alt="The Import PSD window" width="440">

- Each picture layer becomes an image layer at its place; Photoshop groups become groups. Everything
  arrives in a group named after the file (a bone layer if the file has `[bone]` tags), above the
  active layer, fitted and centered on the page.
- Kept: layer names, order, position, opacity, hidden layers and the blend modes kare has (Multiply,
  Screen, Overlay, Darken, Lighten, Linear Dodge → Add). Other blend modes become Normal.
- Text layers come in as pictures. Adjustment and fill layers, layer masks, clipping masks and layer
  styles are not imported; kare tells you.

The import is one undo step.

## Rig a character with layer tags

Write tags in square brackets in the names of layers and groups in Photoshop, and kare builds the rig
while importing. The tags are removed from the names.

| Tag        | On               | What it does                                                                                                                            |
| ---------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `[bone]`   | a group or layer | Makes a bone for it and binds its pictures to that bone. A `[bone]` group inside another one makes a child bone, so groups make a chain |
| `[origin]` | a small layer    | Inside a `[bone]` group: where the bone starts (a shoulder, an elbow). Not imported                                                     |
| `[flex]`   | a group or layer | Its pictures bend with the bones instead of following one bone. Needs a `[bone]` above it                                               |
| `[switch]` | a group          | Becomes a switch layer: mouth shapes, hand poses. The top layer shows first                                                             |
| `[merge]`  | a group          | Its layers are merged into one picture                                                                                                  |
| `[mask]`   | a group          | Its bottom layer masks the layers above it                                                                                              |
| `[ignore]` | a group or layer | Not imported: sketches, notes, guides                                                                                                   |

For example, an arm in Photoshop:

```
Arm [bone]
├─ shoulder [origin]      (a dot on the shoulder joint)
├─ Upper arm [flex]
└─ Forearm [bone]
   ├─ elbow [origin]      (a dot on the elbow)
   └─ Forearm
```

This makes two bones, shoulder → elbow and elbow → hand. The upper arm bends with both bones, and the
forearm turns with its own bone.

<img src="../images/psd-rig.png" alt="A tagged PSD imported as a bone layer with two bones in the arm" width="1324">

- Without `[origin]`, a bone starts in the middle of its drawing and runs along its longer side.
- If a bone is not quite where you want it, move it on frame 0 (the setup pose) with **Manipulate
  Bones**: the pictures stay where they are.
- Put each body part on its own layer (or `[merge]` group), so each part can follow its own bone.

## Update from an edited PSD

Changed the drawing in Photoshop after rigging and animating it? **File → Import → Reimport PSD…** brings the
changes in without losing your work.

1. Select the imported group (the one named after the file) or any layer inside it.
2. Choose **File → Import → Reimport PSD…** and pick the edited file.
3. The window lists what will change: pictures updated, layers added, and layers that are no longer
   in the file. Click **Update**.

- Layers are matched by name and by the group they are in. A matched picture gets its new pixels,
  size and place; its bones, bindings, keys and effects stay.
- New layers are added in their group; with tags, a new layer is bound to the bone of the same name.
- Layers that are no longer in the file are **not** deleted; kare lists them so you can delete them
  yourself.
- Renaming a layer in Photoshop makes it a new layer.

The whole update is one undo step.

## Related

- [Import artwork](import-artwork.md)
- [Bind drawings to bones](../rigging/bind-drawings.md)

<!-- nav -->

---

[← Import artwork](import-artwork.md) · [Contents](../README.md) · [Export →](export.md)

<!-- /nav -->
