# Switch layers

A **switch layer** shows only one of its child layers at a time. Use it for things that swap
rather than move: mouth shapes, hand poses, eyes open and closed, or hand-drawn frame-by-frame
animation.

## Make a switch layer

1. Under the layer list, choose **More layer types → Switch layer**.
2. Drag layers into the switch layer, or add new drawings with **New drawing** (see
   [Draw frame by frame](frame-by-frame-drawing.md)).

## Choose which drawing shows

Select the switch layer. The **Switch · _name_** section lists its child layers (1). The one shown
on the current frame is marked **●**.

<img src="../images/fbf-switch.png" alt="The Mouth switch layer of the Talking Head example and its Switch section" width="1400">

1. Go to a frame.
2. Click a child layer in the list. It is shown from this frame on, and a key is made.
3. Double-click a child layer to open it for editing.

Switch keys appear in a **Switch** row in the timeline. They always jump from one drawing to the
next; there is no in-between.

## Drive a switch with a bone

A switch layer can follow a bone's angle instead of keys — for example mouth shapes A, E and O on one
dial.

1. In the switch's section, choose the bone in **Driven by**.
2. Set **Angle From°** and **To°**.

Turning the bone from the first angle to the second goes through the switch's layers from the top of
the list to the bottom. The bone gets a slider in the **Dials** section. While a switch is driven,
clicking its layers doesn't key it; choose **None (keys)** to go back to keys.

## Related

- [Skins](skins.md)
- [Lip sync](lip-sync.md)
- [Draw frame by frame](frame-by-frame-drawing.md)

<!-- nav -->

---

[← Bend a picture with a drawn mesh](../rigging/draw-mesh.md) · [Contents](../README.md) · [Skins →](skins.md)

<!-- /nav -->
