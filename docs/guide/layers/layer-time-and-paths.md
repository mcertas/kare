# Layer time and following a path

Two layer settings change how a layer moves through time and space: **Layer Time** shifts and
speeds up its animation, and **Follow Path** makes it travel along a line you draw.

## Follow a path

A layer can travel along a line drawn on another layer: a car on a road, a bee's flight, a ball
thrown in an arc.

1. On a separate vector layer, draw the path with **Pencil** or **Add Point**. Hide that layer
   later if the path shouldn't show.
2. Select the layer that should move and choose **Layer → Follow Path…**.
3. In **Follow**, choose the path shape.
4. Animate **Progress**: set it to `0` on frame 0 and to `100` on a later frame. 0% is the first
   point of the path and 100% the last.
5. Turn on **Orient along path** to make the layer face where it is going.

<img src="../images/lay-follow-path.png" alt="A ball on a curved path; the Follow Path panel" width="1400">

- A closed path loops: 150% is one and a half laps. Any interpolation works.
- The center of the layer's drawing rides on the path, and the layer's pivot moves there, so the
  layer turns and scales around the point on the path.
- **Move X** and **Move Y** shift the layer off the path — for example up by half its height, so
  a car drives on the road instead of through it.
- The keys are in the layer's **Path** row in the timeline. Choose **None** in **Follow** to stop
  following.

## Change a layer's timing

**Layer → Layer Time…** changes when and how fast the active layer's animation plays, with
everything inside it.

- **Offset** — starts the animation this many frames later (negative: earlier). Copy a walking
  character and give the copy an offset, and the two walk out of step.
- **Speed** — 50% plays at half speed, 200% twice as fast.

Keys stay where they were made, in the layer's own time; the timeline shows them where they play.
When you edit the layer on a frame, the key goes to the layer's own frame. Offsets and speeds of
nested groups add up.

## Related

- [Transform layers](transform-layers.md)
- [Symbols](symbols.md)
- [Keys and frames](../animation/keys-and-frames.md)

<!-- nav -->

---

[← Symbols](symbols.md) · [Contents](../README.md) · [Particles →](particles.md)

<!-- /nav -->
