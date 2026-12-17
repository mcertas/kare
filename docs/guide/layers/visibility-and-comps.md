# Visibility, lock and layer comps

Hide layers to get them out of the way, lock them to protect them, animate their visibility so
they appear and disappear over time, and save sets of visible layers as **layer comps**.

## Hide and lock layers

Each row of the layer list ends with two buttons:

- The **eye** hides or shows the layer. A crossed-out eye means hidden.
- The **padlock** locks the layer so it can't be changed. An unlocked padlock is drawn faintly, a
  locked one clearly.

Layers inside a hidden or locked group can't be edited either.

## Hide a layer on some frames

Visibility can be animated: a prop that appears in a hand, a character who leaves the scene, an
effect that shows for a few frames.

1. Go to the frame where the layer should disappear (any frame after 0).
2. Click its eye. This adds a key: the layer is hidden from this frame on, until the next key.
3. Go to a later frame and click the eye again to show the layer from there.

- On frame 0, a layer without visibility keys is hidden or shown on every frame.
- **Alt+click** on the eye always hides or shows the layer on every frame, without a key — to get
  it out of the way while you work.
- The keys are in the layer's **Visibility** row in the timeline. They don't blend: each one holds
  until the next. Move, copy and delete them like other keys.

## Save layer comps

A layer comp remembers which layers are visible, under a name: for example "Background only" and
"Characters only", to export them separately or to switch quickly between versions of a scene.

1. Show the layers you want in the comp and hide the others.
2. Choose **Layer → Layer Comps…**.
3. Click **Save visible layers as comp** and type a name.

<img src="../images/lay-comps.png" alt="The Layer Comps panel" width="324">

- Click a comp in the list to show its layers again (one undo step). The comp that matches the
  current visibility is marked **◉**.
- **↻** (**Update**) saves the layers visible now into the comp.
- The trash can deletes the comp; the layers don't change.
- Double-click a comp's name to rename it.

A layer added after the comp was saved is hidden when you show that comp; update the comp to
include it.

### Export a comp

In the Export window (**File → Export**), choose a comp in **Layers**: only its layers are rendered, and its name is
added to the file name. Your layers' visibility doesn't change.

## Related

- [Layers basics](layers-basics.md)
- [Files and export](../files/save-and-open.md)

<!-- nav -->

---

[← Layers basics](layers-basics.md) · [Contents](../README.md) · [Transform layers →](transform-layers.md)

<!-- /nav -->
