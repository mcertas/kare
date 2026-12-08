# Interpolation

Each key has an **interpolation** type. It decides how the value travels from that key to the
next one: at an even pace, slowing down, bouncing, shaking. Choosing the right type is most of
what makes motion feel alive.

## Interpolation types

| Type                 | Motion                                                                     |
| -------------------- | -------------------------------------------------------------------------- |
| **Linear**           | Constant speed                                                             |
| **Ease in-out**      | Starts slowly, speeds up, slows down at the end (the default for new keys) |
| **Ease in**          | Starts slowly and speeds up                                                |
| **Ease out**         | Starts fast and slows down                                                 |
| **Step**             | No in-between: the value jumps at the next key                             |
| **Bezier**           | Your own curve, shaped with two handles                                    |
| **Bounce**           | Falls to the target and bounces                                            |
| **Elastic**          | Overshoots and wobbles like a spring                                       |
| **Back (overshoot)** | Goes a little past the target and comes back                               |
| **Cycle**            | Repeats the frames before this key, forever                                |
| **Noise**            | Travels in a straight line and shakes randomly on the way                  |

## Change a key's interpolation

1. Select one or more keys.
2. Right-click one of them and choose a type. The type of the selected keys is checked in the
   menu.

The type you choose is also used for keys you make from now on. To change only that, right-click
an empty part of a row and use **Interpolation for new keys**.

## Interpolation settings

If all selected keys share a type with settings, the settings appear in the timeline controls (1):

<img src="../images/anim-interp-settings.png" alt="The Amplitude and Period settings of Elastic keys" width="1072">

| Type        | Settings                                                                           |
| ----------- | ---------------------------------------------------------------------------------- |
| **Elastic** | **Amplitude** and **Period**                                                       |
| **Back**    | **Overshoot**                                                                      |
| **Bezier**  | **Out X**, **Out Y**, **In X**, **In Y** (or drag the handles in the curve editor) |
| **Noise**   | **Amount** and **Every (frames)**                                                  |
| **Cycle**   | **Back (frames)**                                                                  |

## Loop a motion with Cycle

A **Cycle** key repeats the motion of the frames just before it — a walk, a flapping wing — without
copying keys. For a walk that takes 24 frames:

1. Animate one step from frame 0 to frame 24, with the pose at frame 24 the same as at frame 0.
2. Select the keys at frame 24, right-click and choose **Cycle**.
3. Set **Back (frames)** to `24`.

From frame 24 on, frames 0–23 play again and again, until the next key of that property. Cycle keys
are green in the timeline.

## Shake with Noise

**Noise** moves from the key to the next one in a straight line and adds a smooth random shake on
top:

- **Amount** — how far it shakes, in the value's unit (pixels, degrees…).
- **Every (frames)** — how often it changes direction: 1 is a fast buzz, 12 a slow drift.

The shake fades in after the key and out before the next one, so keys keep their exact values. On
the last key of a property, the shake goes on forever: one key with Noise makes a layer tremble in
place. Noise keys are orange in the timeline.

## Related

- [Keys and frames](keys-and-frames.md)
- [The curve editor](curve-editor.md)

<!-- nav -->

---

[← Keys and frames](keys-and-frames.md) · [Contents](../README.md) · [The curve editor →](curve-editor.md)

<!-- /nav -->
