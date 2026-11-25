# kare user guide

kare is a 2D vector and bone animation program that runs in your browser. You draw with
points and curves, rig characters with bones, and animate with keys on a timeline. If you know
Moho, a lot will feel familiar: kare follows Moho's behavior on purpose (frame 0 is the setup
pose for bones, smart bones drive actions, Smart Warp bends drawings with a mesh).

<img src="images/overview.png" alt="The kare window with the Waving Arm example open" width="1400">

## Starting kare

Install [Node.js](https://nodejs.org) 20 or later (the LTS version) once. Then open the kare
folder and double-click **baslat.bat** on Windows or **baslat.command** on macOS (the first
time on macOS: right-click it and choose **Open**). The first start takes a few minutes; kare
then opens in your browser. Keep the small window that opened alongside it while you work:
closing it stops kare.

## Pages

- [The interface](interface.md) — top bar, menus, toolbar, side panel, timeline, command
  palette, autosave
- [Drawing](drawing.md) — drawing tools, points and curves, fill and stroke, brushes
- [Layers](layers.md) — vector, group, image, bone, switch and warp layers; transforming,
  hiding and locking
- [Animation](animation.md) — frames, keys, interpolation, the curve editor, onion skin,
  markers
- [Bones](bones.md) — skeletons, rigid and flexible binding, weights, constraints and IK
- [Actions and dials](actions.md) — short poses driven by a smart bone
- [Smart Warp](warp.md) — bending drawings and images with a mesh, a head turn
- [Switch layers and audio](switch-and-audio.md) — frame-by-frame drawing, mouth shapes, lip
  sync
- [Files and export](files-and-export.md) — saving, autosave, export to video, GIF and PNG,
  the player, installing kare as an app
- [Troubleshooting](troubleshooting.md) — the error report, privacy, browser differences

The whole guide is also available as one printable PDF with screenshots:
[kare-user-manual.pdf](../kare-user-manual.pdf). A Turkish translation is in
[tr/](tr/README.md) ([PDF](../kare-kullanim-kilavuzu.pdf)).

All keyboard shortcuts are listed in [Keyboard shortcuts](../shortcuts.md). You can change
them in **Help → Keyboard Shortcuts…** (Ctrl+/).

## Example projects

The **Help** menu opens ready-made projects you can play and take apart:

- **Open Example: Bouncing Ball** — a ball bouncing with squash and stretch, keyed on the
  main timeline. A good first look at keys, interpolation and the **Curves** view.
- **Open Example: Candle Flame** — a flickering flame drawn frame by frame: a switch layer
  with 12 drawings, a new one every 2 frames. Turn on onion skin to see how the drawings
  follow each other.
- **Open Example: Waving Arm** — an arm made of three bones that waves. The drawing is
  flexi-bound to the bones, so it bends smoothly at the elbow.
- **Open Example: Head Turn** — one dial turns a face left and right using two actions and a
  warp mesh.
- **Open Example: Talking Head** — a face that says a sentence: its Mouth switch layer holds
  the 10 Preston Blair mouth shapes, keyed from text with **From text…**.
- **Open Example: Dress Up** — a character with three skins (outfits): select the Character
  layer and click a skin in its **Skins** section to change the shirt and hat.
- **Open Example: Cat Tail** — a cat runs and stops while its tail swings by itself: the three
  tail bones have **Physics**, and only the skeleton layer is keyed.
- **Open Example: Camera Pan** — the camera moves and zooms over a landscape; far hills move
  less than the trees and the grass (parallax), and the title stays fixed on the screen.

Opening an example replaces the current project (kare asks first if you have unsaved
changes).

## Your first animation in 5 minutes

When you start kare for the first time, a short tour walks you through a bouncing ball. Here
is the same idea as a checklist. You can replay the tour any time with **Help → Show Tour**.

<img src="images/tour.png" alt="The welcome tour" width="1400">

1. In the timeline at the bottom, set **Duration** to `25` (frames 0 to 24; at the default 24
   FPS that is about one second).
2. Pick the **Ellipse** tool (E) on the toolbar. Hold Shift and drag near the top of the page
   to draw a circle.
3. In the options bar above the canvas, click the **Fill** box and pick a color.
4. Pick the **Transform Layer** tool (L). It moves the whole layer that holds the ball.
5. Click frame 12 on the timeline ruler, then drag the ball down. A key appears on frame 12
   automatically (and frame 0 keeps the starting position).
6. Click the key on frame 0 to select it, press Ctrl+C, go to frame 24 and press Ctrl+V. The
   ball now ends where it started.
7. Press Space (or Enter) to play. Turn on the **Loop** button (two circling arrows) to keep it going.
8. To make it feel heavier, select the key on frame 0 and choose **Ease in** from the
   **Interpolation** list; select the key on frame 12 and choose **Ease out**. The ball now
   speeds up as it falls and slows down as it rises.
9. Save with Ctrl+S, or export a video or GIF with Ctrl+E.

Next steps: read [Animation](animation.md) for keys and curves, then [Bones](bones.md) to rig
a character.
