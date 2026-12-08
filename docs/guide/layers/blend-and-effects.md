# Blend modes and effects

Blend modes change how a layer mixes with what is below it, and effects add shadows, blur, glows
and color changes. Effects are set per layer and can be animated.

## Open the effects

1. Select the layer.
2. Choose **Layer → Blend & Effects…**. The panel floats over the canvas and always shows the
   active layer.

<img src="../images/lay-effects.png" alt="A circle with a shadow and a glow; the Blend & Effects panel" width="1400">

A layer with effects shows an **fx** mark in the layer list; click it to open the panel.

## Blend modes

**Blend** decides how the layer's colors mix with the layers below:

| Mode                    | Effect                            |
| ----------------------- | --------------------------------- |
| **Normal**              | The layer covers what is below    |
| **Multiply**            | Darkens: good for shading         |
| **Screen**, **Add**     | Lighten: good for light and glows |
| **Overlay**             | Adds contrast                     |
| **Darken**, **Lighten** | Keep the darker or lighter color  |

## Shadow, blur and motion blur

- **Shadow** — a soft drop shadow: **Offset** X and Y, **Softness**, opacity (%) and **Color**.
- **Blur** — softens the whole layer (depth of field, glow).
- **Motion blur** — the number of earlier frames drawn behind the layer, each fainter than the
  one after it: a trail for fast moves.

## Color effects

- **Hue** — shifts every color around the color wheel (−180° to 180°).
- **Saturation** — 0% is gray, 100% the colors as drawn, more is stronger.
- **Brightness** — 0% is black, 100% the colors as drawn, more is brighter.
- **Tint** — paints the layer with one **Color** by an **Amount** (100%: a flat silhouette). A
  short white tint is the classic flash when a character is hit.
- **Glow** — a soft light of a **Color** around the layer; **Amount** is its strength and **Size**
  how far it spreads.

## Animate effects

Change a color effect on a frame after 0, and it makes a key, like opacity: **◆** next to the
name means a key on this frame, **◇** means animated with no key here. Each effect has its own row
in the timeline (**Hue**, **Saturation**, **Brightness**, **Tint**, **Glow**) and its curve in the
**Curves** view.

Unticking **Tint** or **Glow** removes the effect and its keys. Shadow, blur, motion blur, and the
colors of the tint and glow are not animated.

## Good to know

- Sizes are in document units, so effects keep their look at every zoom and in exports.
- On a group, effects apply to the whole group as one picture.
- Onion skin shows layers without effects.
- **Blur** needs either the graphics card (WebGPU) or canvas filters in the browser; where both
  are missing (older Safari), the layer is drawn sharp. See
  [Browser support](../../browser-support.md).
- Many effect layers make drawing slower.

## Related

- [Particles](particles.md)
- [Layers basics](layers-basics.md)

<!-- nav -->

---

[← Particles](particles.md) · [Contents](../README.md) · [Keys and frames →](../animation/keys-and-frames.md)

<!-- /nav -->
