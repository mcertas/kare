# Camera and parallax

The page is what the camera sees. Move, zoom and turn the camera to frame the scene without moving
the layers. With **parallax**, far layers move less than near ones when the camera moves, which
gives a sense of depth.

> **Tip:** Open **Help → Open Example: Camera Pan** to see a camera move with parallax.

<img src="../images/camera.png" alt="The Camera Pan example" width="1400">

## Move the camera

1. Pick the **Camera** tool (**4**) (1).
2. Do one of the following:
   - Drag to move the camera; the scene follows the pointer.
   - **Alt+drag** up or down to zoom in or out.
   - **Ctrl+drag** to turn the camera around the middle of the page. Hold **Shift** for 15° steps.

<img src="../images/anim-camera.png" alt="The Camera tool and the Camera section" width="1400">

The **Camera** section (2), shown while the Camera tool is picked, has the same values as numbers:
**Move** X and Y, **Zoom** % and the angle. **◆** and **◇** mark keys, as on layers.

## Animate the camera

Like layers, changing the camera on a frame after 0 makes a key. The timeline shows **Camera X**,
**Camera Y**, **Camera zoom** and **Camera angle** rows at the top, and the curve editor shows the
camera's curves while the Camera tool is picked.

- **Reset camera** removes the camera's keys and shows the whole page again.
- The camera belongs to the main timeline: it can't be moved while you edit an action.
- Drawing and editing tools keep working while the camera is moved, zoomed or turned.

The player and every export show the camera's view.

## Add depth with parallax

1. Select a layer.
2. Choose **Layer → Depth (Parallax)…**.
3. Set **Parallax**.

<img src="../images/anim-parallax.png" alt="The Depth (Parallax) panel" width="324">

| Parallax           | Use it for                                                 |
| ------------------ | ---------------------------------------------------------- |
| **100%** (default) | The layer moves with the camera                            |
| **50%**            | A far background: half as much                             |
| **30%**            | Very far hills                                             |
| **0%**             | Titles, subtitles or a frame that stay fixed on the screen |
| **More than 100%** | Close foreground things that move more                     |

Parallax scales the camera's moving, turning and zooming for that layer and its children; a
child's own parallax replaces its group's. It changes nothing while the camera is still.

## Related

- [Scenes](scenes.md)
- [Layer time and following a path](../layers/layer-time-and-paths.md)

<!-- nav -->

---

[← Scenes](scenes.md) · [Contents](../README.md) · [Bones basics →](../rigging/bones-basics.md)

<!-- /nav -->
