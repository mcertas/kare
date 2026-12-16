# Draw frame by frame

Traditional animation draws a new picture for every few frames. In kare, each drawing is a layer
inside a **switch layer** (vector drawings) or a drawing on a **raster layer** (painted drawings).
Onion skin and flipping between drawings work like a light table, and **auto-color** carries the
colors from one drawing to the next.

> **Tip:** Open **Help → Open Example: Candle Flame**: the **Flame** switch layer holds 12 drawings,
> each shown for 2 frames.

<img src="../images/fbf-candle.png" alt="The Candle Flame example with onion skin on" width="1400">

## Add drawings

1. Add a switch layer and select it.
2. Go to the frame where the drawing should start and press **Shift+N** (**Animation → New Drawing
   at Frame**, or **New drawing** in the Switch section). An empty drawing is added and shown from
   this frame on.
3. Draw it.
4. Go a few frames further and repeat. To start from a copy of the drawing you see, press
   **Alt+Shift+N** (**Duplicate Drawing at Frame**) instead.

<img src="../images/fbf-animation-menu.png" alt="The Animation menu with the frame-by-frame commands" width="313">

These commands work when the active layer is a switch layer or a layer inside one. For painted
drawings on a raster layer, use **New drawing** in the **Raster** section (see
[Raster painting](../drawing/raster-painting.md)).

To change how long a drawing stays, right-click its layer's row in the timeline on one of its frames
and choose **Hold this drawing**, for example **2 frames** to draw "on twos". The drawings after it
move along.

## Use onion skin and flip

- Turn on onion skin with **Shift+O** to see the neighboring drawings faintly: earlier ones in green,
  later ones in gray. In the onion skin settings, choose **Drawings** to count drawings instead of
  frames. See [Onion skin](../animation/onion-skin.md).
- Flip between drawings like on a light table: **Shift+,** goes to the previous drawing and
  **Shift+.** to the next one. Hold the key to look at that drawing; when you let go, you are back on
  your frame. A quick press stays there.

## Color drawings automatically

Color the first drawing with the **Paint Bucket** (**B**), then let kare carry the colors to the next
drawings:

- **Animation → Auto-Color from Previous Drawing** fills the empty areas of the drawing you see with
  the fills of the drawing before it.
- **Animation → Auto-Color Following Drawings** does it for every drawing after this one, in order.
  It is one undo step.

How it matches areas:

- Each enclosed area of the new drawing takes the color of the fill that covers most of it in the
  previous drawing.
- If the whole drawing has moved (a character walking across the page), kare first lines the two
  drawings up.
- A part that turns or grows on its own (a swinging arm) is matched by its shape, size and position
  instead.
- Areas that are already painted are left alone, so you can fix a wrong color with the bucket and run
  it again for the rest. A new area with no counterpart stays empty.

The bucket's **Close gaps** setting decides how wide a gap in the lines still closes an area.

**Raster drawings** work the same way: color the first drawing with the bucket, then use the same two
commands. Lines are told apart from fills by their color, and the paper may be transparent or a solid
color (scanned drawings on white).

## Related

- [Switch layers](switch-layers.md)
- [Onion skin](../animation/onion-skin.md)
- [Raster painting](../drawing/raster-painting.md)

<!-- nav -->

---

[← Skins](skins.md) · [Contents](../README.md) · [Sound →](audio.md)

<!-- /nav -->
