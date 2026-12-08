# Particles

A **particle layer** makes many small dots, streaks, squares or drawings that are born, fly and
fade on their own: rain, snow, dust, sparks, fire and smoke. You set up how they behave once, and
kare works out every frame.

## Add particles

1. Under the layer list, choose **More layer types → Particles**.
2. In the **Particles** section of the side panel, choose a **Preset** (1): **Rain**, **Snow**,
   **Dust**, **Sparks**, **Fire** or **Smoke**.
3. Play the animation, then adjust the settings.

<img src="../images/lay-particles.png" alt="A fire made with the Fire preset; the Particles section" width="1400">

Choosing a preset replaces the settings. **Fire** and **Smoke** also add a **Blur** (and Fire a
**Glow**) in **Blend & Effects**, which turn the soft dots into flames and clouds. Put a smoke
layer above a fire layer for a campfire.

## Particle settings

| Group                 | Settings                                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shape**             | **Dots**; **Streaks**, drawn along the motion (rain, sparks); **Squares**, which turn (confetti); or **Drawing** — each particle draws a vector layer of yours |
| **Emitter**           | Where particles are born: a rectangle (**Position**, **Size**). A height of 0 makes a line; both 0 a single point                                              |
| **Rate** and **Life** | Particles per second, and how many seconds each lives. **Already running on frame 0** starts the effect as if it had been going for a while                    |
| **Motion**            | **Speed** and its **Variation**, **Direction** (0° right, 90° down, −90° up), **Spread**, **Gravity** and **Sway**                                             |
| **Look**              | **Size** when born and when dying, **Color** at the start and end, **Opacity**, fade in and out                                                                |
| **Pattern**           | Change the number for a different random pattern with the same settings                                                                                        |

### Use your own drawing

1. Draw the particle (a leaf, a bird, a snowflake) on its own vector layer, and hide that layer.
2. In the particle layer, set **Shape** to **Drawing** and pick the layer.
3. Choose whether the particles **tumble** (leaves, confetti) or **face where they go** (birds).

The drawing stays linked: edit it and the particles change. Point keys on it play on every
particle, so wings can flap.

### Emit from a shape

1. Select shapes on a vector layer.
2. Choose **Layer → Particles from Selected Shapes**.

A new particle layer appears above, and particles are born **Inside** the shapes or **On the
outline** (sparkles on a logo, fire along a log). The emitter follows the shapes when you edit or
animate them.

## Animate the rate

Change **Rate** on a frame after 0 to make a key. When the rate drops, fewer new particles are
born, but the ones already flying live out their life, so rain dies down slowly. The keys are in
the **Particle rate** row of the timeline.

> **Note:** Particles can't be edited one by one. Move, scale and rotate the whole layer with
> **Transform Layer**, fade it with **Opacity**, and stop it with a visibility key. Particles are
> not in Lottie exports.

## Related

- [Blend modes and effects](blend-and-effects.md)
- [Layers basics](layers-basics.md)

<!-- nav -->

---

[← Layer time and following a path](layer-time-and-paths.md) · [Contents](../README.md) · [Blend modes and effects →](blend-and-effects.md)

<!-- /nav -->
