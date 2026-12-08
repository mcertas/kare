# Files and export

## Autosave

kare keeps your current project in the browser's own storage all the time. If you reload the
page, close the tab or the browser crashes, your work is back the next time you open kare. The
top bar shows when it was last kept, for example "Saved in browser · 14:05".

Autosave is a safety net, not a file. To keep a project for good, move it to another computer
or share it, save it as a file. **File → New** starts over (kare asks first if there are
unsaved changes).

The development address (port 5173) and the installed app (port 4173) are separate sites to
the browser, so each has its own autosave.

## Project files: .kare and .json

- **.kare** is the normal project file: one package that holds the project with its images,
  audio and imported brushes.
- **.json** is the same project as a single text file, with images, audio and brushes embedded
  in it.

Use `.kare` for everyday work. `.json` is handy if you want to read or process the project with
other tools. Both open in kare and in the player.

## Open and save

- **File → Open…** (Ctrl+O) opens a `.kare` or `.json` file.
- **File → Save** (Ctrl+S) saves the project.
- **File → Save As…** (Ctrl+Shift+S) saves it under a new name.

The top bar shows the file name; a `•` after it means there are unsaved changes.

How saving works depends on your browser:

- In **Chrome** and **Edge**, you choose where to save the first time (as `.kare` or `.json`),
  and Ctrl+S then saves over the same file, also after you reload the page or reopen kare
  (the browser may ask once to allow kare to save changes to that file).
- In other browsers, saving downloads a new `.kare` file each time, named after the project.
  To get a `.json` file there, use **Export…** and choose **Project (.json)**.
- In the **desktop app** (Windows, macOS, Linux), Open, Save and Export use the system's own
  file windows. Ctrl+S saves over the same file until you close kare; after reopening, the first
  Save asks where to save again.

Files from every earlier kare release open in kare 1.0 and are updated automatically. If a file
is damaged, kare tells you what is wrong with it instead of opening a broken project.

## Import SVG

**File → Import SVG…** brings a vector drawing from Illustrator, Inkscape, Affinity or any
other program into the project as editable shapes.

- The drawing arrives as a group named after the file, above the active layer. Each top-level
  group of the SVG (in Inkscape: each layer) becomes its own vector layer inside it, so the parts
  of a character can be bound to bones or animated separately. Shapes outside groups go to
  "Shapes" layers.
- A drawing larger than the page is scaled down to fit; it is centered on the page.
- Paths, rectangles (also rounded), circles, ellipses, lines, polylines and polygons become
  shapes with editable points. Fill and line colors, line width, the fill rule, transforms and
  linear and radial gradients are kept; styles from `<style>` classes work too.
- Not imported (kare tells you): text (convert it to paths first), embedded images, reused
  elements (`<use>`), clipping paths and masks, and the transparency of single shapes.
- The import is one undo step.

## Import PSD

**File → Import PSD…** brings a Photoshop file in with its layers, so a character painted in
Photoshop (or Krita, Procreate, GIMP… saved as .psd) can be rigged in kare.

<img src="images/psd-import.png" alt="The Import PSD window" width="440">

- A window shows what kare will add (pictures, bones, switch layers…) before anything
  changes. **Skip hidden layers** leaves hidden layers and groups out.
- Each picture layer becomes an image layer at its place; Photoshop groups become groups. All
  of it arrives in a group named after the file (a bone layer if the file has `[bone]` tags,
  see below), above the active layer, fitted and centered on the page.
- Kept: layer names, order, position, opacity, hidden layers and the blend modes kare has
  (Multiply, Screen, Overlay, Darken, Lighten, Linear Dodge → Add). Other blend modes become
  Normal.
- Text layers come in as pictures. Adjustment and fill layers, layer masks, clipping masks and
  layer styles (shadows, strokes) are not imported; kare tells you.
- The import is one undo step.

### Rig a character with layer tags

Write tags in square brackets in the names of layers and groups in Photoshop, and kare builds
the rig while importing. The tags are removed from the names.

<img src="images/psd-rig.png" alt="A tagged PSD imported as a bone layer with two bones in the arm" width="1324">

| Tag        | On               | What it does                                                                                                                                                 |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `[bone]`   | a group or layer | Makes a bone for it and binds its pictures to that bone. A `[bone]` group inside another one makes a child bone, so groups make a chain.                     |
| `[origin]` | a small layer    | Inside a `[bone]` group: where the bone starts (the joint, like a shoulder or an elbow). The bone points to the middle of the group's drawing. Not imported. |
| `[flex]`   | a group or layer | Its pictures bend with the bones (**Flexible (bends)**) instead of following one bone. Needs a `[bone]` above it.                                            |
| `[switch]` | a group          | Becomes a switch layer: mouth shapes, hand poses. The top layer shows first.                                                                                 |
| `[merge]`  | a group          | Its layers are merged into one picture.                                                                                                                      |
| `[mask]`   | a group          | Its bottom layer masks the layers above it (like an eye white and its pupil).                                                                                |
| `[ignore]` | a group or layer | Not imported: sketches, notes, guides.                                                                                                                       |

For example, an arm in Photoshop:

```
Arm [bone]
├─ shoulder [origin]      (a dot on the shoulder joint)
├─ Upper arm [flex]
└─ Forearm [bone]
   ├─ elbow [origin]      (a dot on the elbow)
   └─ Forearm
```

This makes two bones, shoulder → elbow and elbow → hand. The upper arm bends with both bones
and the forearm turns with its own bone.

- Without `[origin]`, a bone starts in the middle of its drawing and runs along its longer
  side.
- If a bone is not quite where you want it, move it on frame 0 (the setup pose) with
  **Manipulate Bones**: the pictures stay where they are. Then pose it on later frames.
- If the file has no `[bone]` tags, it is imported as a group, as before.
- Put each body part on its own layer (or `[merge]` group), so each part can follow its own
  bone.

### Update from an edited PSD

Changed the drawing in Photoshop after rigging and animating it? **File → Reimport PSD…**
brings the changes in without losing your work.

1. Select the imported group (the one named after the file) or any layer inside it.
2. Choose **File → Reimport PSD…** and pick the edited PSD file.
3. The window lists what will change: pictures updated, layers added, and layers that are no
   longer in the file. Click **Update**.

- Layers are matched by name and by the group they are in. A matched picture gets its new
  pixels, size and place from the file; its bones, bindings, keys and effects stay.
- New layers are added in their group. If the file has tags, a new layer is bound to the bone
  with the same name.
- Layers that are no longer in the file are **not** deleted; kare lists them so you can
  delete them yourself.
- Renaming a layer in Photoshop makes it a new layer (and the old one "no longer in the file").
- The whole update is one undo step.

## Import an image sequence

To clean up a rough animation made elsewhere (on paper, in another program), bring its frames
in as one layer and draw over them.

1. Choose **File → Import Image Sequence…** and select all the frames at once (PNG or JPG). They
   are put in order by the numbers in their names (`walk_2` before `walk_10`).
2. In the window, set **Start at frame** (the current frame at first), how many frames **Each
   image** stays (1 = on ones, 2 = on twos…), and whether it is **Reference only**.
3. **Import** adds one raster layer, named after the files, with one drawing per image. If the
   sequence is longer than the document, the document gets longer.

**Reference only** makes it a guide layer: it shows faintly while you work and is never
exported. Add a layer above it and draw the clean lines there; onion skin, **Shift+,** and
**Shift+.** flip through the rough drawings too. To change the timing, move the keys on the
layer's row in the timeline. Images of another size than the first are fitted into its size.

## Import a video

To draw over live action (rotoscoping) or study a reference clip, bring a video's frames in the
same way.

1. Choose **File → Import Video…** and pick a video the browser can play: MP4 (H.264) or WebM,
   including screen recordings.
2. In the window, choose the part to use (**From** and **To**, in seconds), whether to **Take**
   every frame or every 2nd, 3rd or 4th (each then held that many frames: on twos, threes…),
   **Start at frame**, **Half size** (a smaller file and a faster import) and **Reference only**.
   The frames are taken at the document's frame rate.
3. **Import** adds one raster layer, named after the file, with one drawing per frame.

It then works like an imported image sequence. The frames are stored as JPEG to keep the file
small; at most 1000 frames are imported at once (import a long clip in parts). If the video
can't be read, convert it to MP4 (H.264) or export it as an image sequence.

## Export

<img src="images/export.png" alt="The Export window" width="440">

Choose **File → Export…** (Ctrl+E) and pick a format:

| Format                            | Result                                                          |
| --------------------------------- | --------------------------------------------------------------- |
| **Video (MP4, H.264)**            | A video file, with sound if the project has audio.              |
| **Video (WebM)**                  | A video file, with sound if the project has audio.              |
| **GIF**                           | An animated GIF, no sound.                                      |
| **PNG sequence (.zip)**           | One PNG per frame in a zip; the background can be transparent.  |
| **Web page (.html, with player)** | One file with the animation and a player; plays in any browser. |
| **Lottie (.json)**                | For web and mobile apps that play Lottie animations.            |
| **Project (.json)**               | The project as a `.json` file.                                  |

1. Choose a format.
2. For images and video, choose a **Size**: 100%, 50% or 25% of the document size. The dialog
   shows the resulting size, the number of frames and the length. If the project has
   [layer comps](layers/visibility-and-comps.md), **Layers** chooses which layers are rendered: the
   visible layers, or a comp's layers (its name is added to the file name). With two or more
   comps, **Each comp (one file each)** exports them one after another, a file per comp.
   If a character has [skins](switch-and-audio.md#skins), **Skins** renders it in the skin you
   choose (its name is added to the file name), or **Each skin (one file each)** exports a file
   per skin.
   If the project has more than one [scene](animation/scenes.md), **Scenes** chooses **This
   scene** or **All scenes (one file)**: every scene in order in one PNG sequence, GIF or
   video, with each scene's sound in its place (the file name ends in `-all-scenes`).
3. **Frames**: **All**, or **Range** with **From** and **To** (both included, counted from 0)
   to export only part of the animation. The video then starts at **From**, with the sound from
   that moment; PNG files keep their frame numbers (`kare_0010.png`…), and the file name says
   which frames it holds (`…-frames-10-49`).
4. Click **Export**. A progress bar shows the frames (and which comp, when exporting each);
   **Cancel** stops the export.
5. The files are downloaded when they are done. Your browser may ask once whether kare may
   download several files.

Notes:

- The video formats need a browser that can encode video. If yours cannot, they are marked
  "not available in this browser".
- If the browser cannot encode sound, the video is exported without it and kare tells you.
- GIF frame delays use 10 ms steps, so the speed may differ slightly from the project's FPS.
- **Web page:** a single `.html` file that holds the animation, its sound and a small player
  (play/pause, a frame slider, click to pause). Open it by double-clicking, send it to someone
  or upload it to any website: it needs no server and no internet connection. It always holds
  the whole animation; **Layers** can still choose a comp. The browser starts the sound only
  after a click on the player.
- **Lottie:** a `.json` file for apps and websites that use a Lottie player. The motion is
  "baked": every frame stores where each shape is after bones, warps, the camera and depth
  are applied, so it looks the same as in kare. Only vector layers go in (with their fill and
  line colors, line width and opacity); images, text, gradient and texture fills, brushes,
  effects and masks are left out, and kare lists what was left out. Lottie has no sound.
  Long or detailed animations make large files.
- The page size, frame rate and length come from **File → Document Settings…**.

### Sprite sheets for games

**Sprite sheet for games (.png + .json)** puts every frame in one PNG, in a grid with a little
space between frames, and writes a .json beside it in the format Aseprite uses, which Phaser,
Godot, Unity and Defold importers read. Both come in one .zip.

- The background is transparent and the size starts at 50%; a sheet can be at most 8192 × 8192
  pixels, so for long animations choose a smaller size or a frame range.
- Markers set as a **Clip start** become the animations (`frameTags`); a clip that doesn't
  loop plays once. **Events** and each clip's loop and next clip are under `meta.kare`
  (`clips`, `events`, `fps`), which other readers ignore. See [Markers](animation/markers-and-exposure-sheet.md).
- Frame numbers in the .json count from the first frame on the sheet, so with a frame range
  the clips and events are shifted to match.
- **Skins** and **Layers** (comps) work as for other formats: export a sheet per skin.

## Preview and the player

**File → Preview** opens your animation in the kare player in a new tab, without the editor.
In a project with several scenes, the player and exported web pages play all scenes one after
another as one film, each scene with its own sound; the counter shows the scene's name.
Click the picture or press Space or Enter to play and pause; drag the slider to scrub. You can
also drop a `.kare` or `.json` file onto the player to play it.

Browsers do not start sound without a click, so the player starts silent; press play to hear
the audio.

The player can be embedded in another web page with an `iframe`. Point `src` at your project
file:

```html
<iframe src="https://<your-site>/player.html?src=animation.kare" width="640" height="400"></iframe>
```

## Install kare as an app

In **Chrome** or **Edge** you can install kare so it runs in its own window and works offline.

1. Start the stable build with `pnpm app` (see the main [README](../../README.md)) and open
   http://localhost:4173.
2. Click the **Install** icon in the address bar.
3. The installed kare opens in its own window. Double-clicking a `.kare` file opens it in kare,
   and it keeps working when the server is off.

<!-- nav -->

---

[← Switch layers and audio](switch-and-audio.md) · [Contents](README.md) · [Troubleshooting →](troubleshooting.md)

<!-- /nav -->
