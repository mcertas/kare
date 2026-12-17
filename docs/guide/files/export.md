# Export

Export turns your animation into a video, an animated GIF, a series of pictures, a web page, a Lottie
file or a sprite sheet for games.

## Export an animation

1. Choose **File → Export** and then a format, such as **Video (MP4, H.264)…**. The Export window
   opens with that format selected.
2. Change the format in the list at the top if you like. **Ctrl+E** (**Export Options…**) opens the
   same window directly.
3. Set the options, such as **Size** (1) and **Frames** (2).
4. Click **Export** (3).

<img src="../images/export.png" alt="The Export window" width="500">

A progress bar shows the frames; **Cancel** stops the export. The files are downloaded (or, in the
desktop app, saved where you choose) when they are done.

## Formats

| Format                                    | Result                                                         |
| ----------------------------------------- | -------------------------------------------------------------- |
| **Video (MP4, H.264)**                    | A video file, with sound if the project has sound              |
| **Video (WebM)**                          | A video file, with sound if the project has sound              |
| **GIF**                                   | An animated GIF, without sound                                 |
| **PNG sequence (.zip)**                   | One PNG per frame in a zip; the background can be transparent  |
| **Sprite sheet for games (.png + .json)** | All frames in one picture, with a description for game engines |
| **Web page (.html, with player)**         | One file with the animation and a player; plays in any browser |
| **Lottie (.json)**                        | For web and mobile apps that play Lottie animations            |
| **Project (.json)**                       | The project as a `.json` file                                  |

## Options

- **Size** — 100%, 50% or 25% of the document size. The window shows the resulting size, the number of
  frames and the length.
- **Frames** — **All** (frames 1 to the last; frame 0, the setup frame, is left out, as in Moho), or
  **Range** with **From** and **To** (both included; set **From** to 0 to include the setup frame).
  A video then starts at **From**, with the sound from that moment; the file name says which
  frames it holds.
- **Layers** — with [layer comps](../layers/visibility-and-comps.md), render the visible layers or a
  comp's layers. **Each comp (one file each)** exports a file per comp.
- **Skins** — with [skins](../frame-by-frame/skins.md), render the character in a skin, or **Each skin
  (one file each)** for a file per skin.
- **Scenes** — with more than one [scene](../animation/scenes.md), **This scene** or **All scenes (one
  file)**: every scene in order in one file, with each scene's sound in its place.

The page size, frame rate and length come from **File → Document Settings…**.

## Notes on formats

- **Video** needs a browser that can encode video; if yours can't, the video formats are marked "not
  available in this browser". If the browser can't encode sound, the video is exported silent and kare
  tells you.
- **GIF** frame delays use 10 ms steps, so the speed may differ slightly from the project's frame rate.
- **Web page:** a single `.html` file with the animation, its sound and a small player. Open it by
  double-clicking, send it to someone or upload it to any website: it needs no server and no internet
  connection.
- **Lottie:** every frame stores where each shape is after bones, warps, the camera and depth, so it
  looks the same as in kare. Only vector layers go in, with their colors, line width and opacity;
  images, text, gradients, brushes, effects and masks are left out, and kare lists what was left out.
  Lottie has no sound.

## Sprite sheets for games

**Sprite sheet for games** puts every frame in one PNG, in a grid, and writes a `.json` beside it in the
format Aseprite uses, which Phaser, Godot, Unity and Defold importers read. Both come in one `.zip`.

- The background is transparent and the size starts at 50%. A sheet can be at most 8192 × 8192 pixels,
  so for long animations choose a smaller size or a frame range.
- Markers set as a **Clip start** become the animations; **Events** and each clip's loop and next clip
  are stored too. See [Markers and the exposure sheet](../animation/markers-and-exposure-sheet.md).

## Related

- [Preview and the player](preview-and-player.md)
- [Save and open projects](save-and-open.md)

<!-- nav -->

---

[← Import PSD files](import-psd.md) · [Contents](../README.md) · [Preview and the player →](preview-and-player.md)

<!-- /nav -->
