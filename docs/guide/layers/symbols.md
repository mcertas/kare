# Symbols

A **symbol** is a part you use more than once: a walking character in a crowd, a spinning wheel,
a blinking light. You make it once, and every copy of it — an **instance** — shows the same
drawing and animation. When you change the symbol, all instances change.

## Make a symbol

1. Select a layer: a drawing, a group, or a whole rigged character.
2. Choose **Layer → Convert to Symbol…**.

The layer and its animation move into the symbol, and an instance takes its place, looking
exactly the same.

## Add more instances

The **Symbols** section of the side panel (1) lists the project's symbols with their number of
instances (**×2**, **×3**…). Click **Insert** next to a symbol to add another instance on top of
the layer list.

<img src="../images/lay-symbols.png" alt="Three instances of one symbol and the Symbols section" width="1400">

Each instance is a layer of its own: move, turn, scale and fade it, and give it effects. Use
**Layer → Layer Time…** to give instances different offsets, so they don't move in step.

- **Loop** (on by default) starts the symbol again when it reaches its end; turn it off to stop
  on the last frame.
- **Delete** removes the symbol and all its instances.

## Edit a symbol

1. Click **Edit** next to the symbol, or **Edit symbol** with an instance selected.
2. The canvas, the layer list and the timeline now show only the symbol, with its own frames.
   Draw, rig and animate as usual; the change appears in every instance.
3. Set the symbol's **Length** and **Name** in the **Symbol** section.
4. Click **Done** to go back.

## Detach an instance

**Detach from symbol** (with an instance selected) turns that instance back into ordinary layers:
a group with the instance's place, timing, effects and keys, holding its own copy of the symbol's
layers and animation. The symbol and its other instances don't change.

## Symbols inside symbols

A symbol can hold instances of other symbols, like a car symbol with four wheel instances.

1. Make the wheel a symbol first.
2. Edit the car symbol and click **Insert** next to the wheel in the Symbols list. While you edit
   a symbol, **Insert** adds the instance inside it.

Each nested symbol plays on its own timeline inside the outer one. While you edit a symbol inside
another, the banner on the canvas shows the path (for example "Car › Wheel"); **Done** goes back
one level, and **Back to main animation** leaves all of them. A symbol can't contain itself.

> **Note:** For now, the layer to convert must be at the top level or inside a group, and actions
> (smart bones) don't work inside a symbol.

## Related

- [Layers basics](layers-basics.md)
- [Layer time and following a path](layer-time-and-paths.md)

<!-- nav -->

---

[← Text, notes and guide layers](text-and-notes.md) · [Contents](../README.md) · [Layer time and following a path →](layer-time-and-paths.md)

<!-- /nav -->
