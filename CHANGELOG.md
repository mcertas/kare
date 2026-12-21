# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versioning
follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.28.0] — 2026-12-21 · Right-click menus, Scale tool, one Warp tool for pictures

### Added

- **Separate pieces** (Shape section and right-click menu): makes the parts of a shape that don't touch into
  shapes of their own; the opposite of **Combine**.
- **Bend imported pictures:** with the **Warp** tool (G, before: Warp Mesh), draw lines over a picture on
  frame 0, then drag their points on later frames to raise an arm or wag a tail, like Smart Warp in Moho.
  The mesh can cover only a part of the picture, and its points are animated with keys, actions and dials
  ([ADR 0089](docs/adr/0089-drawn-warp-mesh.md), [ADR 0091](docs/adr/0091-one-warp-tool.md)).
- **Scale** tool, next to Move and Rotate: makes the selected points or a clicked shape bigger or
  smaller, or the whole layer when nothing is selected. Corners keep the proportions, sides change only
  the width or height, **Alt** keeps the opposite side in place, and the options bar has exact **W** and
  **H** fields ([ADR 0087](docs/adr/0087-simplify-strength-and-scale.md)).
- **Brush size in the options bar** for Blob, Erase, Magnet and Paint Weights, and **Soft
  radius** for Line Width and Warp; before, only **[** and **]** changed them and nothing showed the
  value. Line Width also has the exact **Thickness %** of the selected points, and Gradient has **Linear**
  and **Radial** buttons and the colors of the shape you click.
- **Strength** for Simplify (0–100) in the options bar, with a slider and a count such as "48 → 12
  points". Change it after clicking a shape and the same shape updates; lowering it brings points back.
- **Right-click menus** ([ADR 0083](docs/adr/0083-context-menus.md)). On the canvas: cut, copy, duplicate, order, combine, bind to a bone and
  delete for shapes; add a point, hide or delete a line, smooth, sharpen, weld and open or close for
  points and lines; text, raster, warp, camera and perspective commands; and on an empty spot new
  layers, paste and view options. **Select layer** works on a drawing of another layer without
  looking for it in the list. In the layer list: rename, duplicate, group, bind to a bone, hide,
  lock, settings, convert to symbol, add to library and delete. Bones have the same menu on the canvas and in the bone list: add key, reset stretch, save pose,
  parent, pin, hide and delete. In the timeline: the ruler (add marker, end the animation here),
  rows (add a key, drawing or marker here), curves, markers, action clips, sound tracks and layer
  names. The Menu key, Shift+F10 and a long
  press on a touch screen open the same menus.
  Panels have them too: switch drawings, scenes, symbols, actions, poses (**Apply mirrored**), layer
  comps, skins, the library, brushes and palette colors, so renaming and deleting no longer depend
  on finding a small button. On a tool button: **How to use it** (its page in the online guide) and
  **Change shortcut…**. On the position, angle and size fields: add or delete a key, reset, copy and
  paste the value.
- **New commands**, in those menus and partly in Edit and Layer
  ([ADR 0084](docs/adr/0084-commands-for-the-menus.md)):
  - **Flip horizontally / vertically** for selected shapes or a whole layer, **Copy style** and
    **Paste style** (Ctrl+Alt+C, Ctrl+Alt+V).
  - Bones: **Reset bone**, **Reset whole pose**, **Copy pose**, **Paste pose** and **Paste mirrored
    pose** (left and right bones pair by name, for the other step of a walk), **Use as IK target
    for**.
  - Layers: **Ungroup** (Ctrl+Shift+G), **Put in bone layer** (bound with bending if you like),
    **Show only this** and **Show all layers**, **Convert to frame-by-frame**, **Expand all** and
    **Collapse all**.
  - Timeline: **Cut keys**, **Duplicate to the current frame**, **Reverse keys**, select the keys of
    a row, of a layer or everything from a frame on, **Insert frames** and **Remove frames**, **Hold
    this drawing** for 1–4 frames, **Duplicate after it** for action clips, and **Play from here**
    and **Play to here** to loop only a part of the animation.
  - Raster layers: **Clear drawing**; **New Drawing** (Shift+N) works on them too.
- **Timeline zoom:** hold Ctrl and turn the mouse wheel, or use the buttons next to **Layers** in the
  timeline; **↔** fits the whole animation ([ADR 0085](docs/adr/0085-usability-fixes.md)).
- **Select several layers** in the layer list with Ctrl+click or Shift+click, then group, hide, lock,
  put in a bone layer, drag or delete them together
  ([ADR 0086](docs/adr/0086-several-layers.md)).
- The command palette understands **other names** for commands, such as `bind`, `ik`, `lip sync`,
  `mirror` or `fps`; new commands **Put Layer in New Bone Layer** and **Bend Layer with Bones**.
- The **Constraints** of a bone can be folded away.
- **Add points for bending:** when a drawing bound with **Flexible (bends)** has too few points to bend
  at the joints, the **Bones** section says so and adds them with one click; the drawing looks the same.

### Changed

- **More layer types → Warp** starts with lines you draw along the picture instead of a 4 × 4 grid. **Use a
  grid** in the Warp section brings the grid, and **Draw lines instead of the grid** replaces it.
- **The timeline reaches the right edge** of the window, under the side panel, so more frames are in view.
- **One Shapes button** on the toolbar for Rectangle, Ellipse, Triangle and Polygon; pick the kind in the
  options bar. The button remembers the last one, and the letters R, E, Z and Y still work.
- **Paint Brush draws smooth, clean lines** on raster layers: tremor is filtered out, fast curves stay round
  and edges are soft. A light touch of the pen is now fainter as well as thinner, like a real pencil
  (**Fade** in the options bar turns this off). The default size is 5
  ([ADR 0090](docs/adr/0090-raster-stroke-quality.md)).
- **Blob** and **Erase** show the stroke at its full thickness (and Blob in its color) while you draw, not
  only after you let go.
- **The options bar shows only the settings the tool uses.** Line Width no longer shows colors and
  brushes, Blob has only its fill color, Gradient the fill of the clicked shape, and Paint Bucket no
  brushes.
- **Add Point draws curves:** click for a sharp corner, click and drag for a smooth one. The farther you
  drag, the rounder the curve; **Shift** turns in 45° steps and **Alt** bends only the next line. Before,
  dragging moved the new point; a point that is already there still moves
  ([ADR 0088](docs/adr/0088-curves-while-drawing.md)).
- **File → Import** and **File → Export** are submenus that list the formats; a format under Export opens
  the Export window with it selected. Pictures can be imported from there too, and every format is also
  in the command palette.
- The timeline **follows the playhead** while playing and when you jump to another frame.
- **Select** works across layers: clicking a drawing on another layer makes its layer active.
- **Bone tools take you to the skeleton** when the active drawing is inside one. Otherwise the options
  bar has a button for each skeleton and one that makes a new bone layer around the drawing (it used to
  mention a "+ Bone" button that no longer exists). A skeleton with no drawing inside offers to put one
  in and bind it.
- **New Drawing** (Shift+N) on a plain vector layer offers to make it frame-by-frame; before, nothing
  happened.

### Removed

- The **Liquify** tool, which was too close to **Magnet** (Q). Magnet reshapes a drawing by pulling the
  points around the pointer; drawings made with Liquify stay as they are.
- The **Smudge** tool. Drawings made with it stay as they are; to mix colors, use **Wet paint** in the brush
  settings ([ADR 0073](docs/adr/0073-wet-paint-and-smudge.md)).

### Fixed

- A raster layer no longer disappears for a moment after each stroke, and strokes drawn in quick succession
  can't get lost.
- **Erase:** the pieces of a cut shape or line are now shapes of their own; before, moving one moved them
  all.
- Thin diagonal lines no longer show in bent pictures, and the parts that don't bend draw faster.
- **Rotate** left the curve handles of hand-shaped points behind, so a turned ellipse lost its shape.
- The gradient or texture of a shape stayed where it was when the shape was moved on the canvas.
- Simplify gives the same result at any zoom; clicking again used to do nothing.
- In low windows (such as a 1366 × 768 laptop) the bone tools were hidden below the toolbar's edge;
  the toolbar now uses three columns there.
- Yellow warnings and red errors are readable in the light theme.
- The waveform of a long sound no longer disappears.

## [2.27.0] — 2026-12-16 · New icons, Moho-style stretching, frame 0 as the setup frame

### Added

- **kare in the browser, online:** [mcertas.github.io/kare](https://mcertas.github.io/kare/) runs
  kare without installing anything. GitHub Pages publishes it from `main` whenever a new version
  is released (`.github/workflows/pages.yml`); projects still stay in your browser
  ([ADR 0080](docs/adr/0080-web-version-on-github-pages.md)). kare also works from a sub-address
  now: `KARE_BASE=/path/ pnpm build`.
- **Translate Bone tool:** move a bone by dragging it anywhere along it, as in Moho; it keeps its
  angle and length and its child bones go with it (**Shift**: only across or up and down). Use it
  to move an IK target bone, for example to stretch a bone with **Stretch to reach** and **Squash &
  stretch**. It has no shortcut by default (all keys are taken); assign one in **Help → Keyboard
  Shortcuts** ([ADR 0081](docs/adr/0081-translate-bone-tool.md)).
- **Squash when closer:** with an IK target and **Stretch to reach**, the new **Squash when closer**
  option also makes the bones shorter when the target comes closer than their length, so a ball
  with **Squash & stretch** squashes as you move its target down, not only stretches. Moho can't
  do this without a workaround (a 1% bone scale and a very high IK stretching); leave it off for
  legs and arms, which should bend instead.
- **Reset stretch:** the **Reset stretch** button in a bone's settings (and **Animation → Reset Bone
  Stretch**) brings a stretched or squashed bone back to its setup length on the current frame, so
  the drawing goes back to its first shape while the bone keeps its angle and position. A length
  changed with Scale Bone is keyed back; if an IK target stretches the bone, the target moves to
  the bone's full length, so you can keep pulling it on later frames. Other frames don't change.

### Changed

- **Frame 0 is the setup frame, as in Moho:** playback (Play, Space, Enter) runs from frame 1 to
  the last frame and loops back to frame 1, and every export (video, GIF, PNG sequence, sprite
  sheet, web page, Lottie, the player) leaves frame 0 out, so a rigged animation no longer shows
  its setup pose once per loop and as the first frame of a video. **Duration** is now the last
  frame: 48 plays frames 1 to 48 (2 seconds at 24 fps). Frame 0 is shown darker in the timeline,
  the frame readout says "setup" there, and an export range can still start at 0. New audio tracks,
  and image sequences and videos imported on frame 0, start on frame 1. Older files open unchanged
  and play one frame longer, holding their last key; the example projects were adjusted
  ([ADR 0082](docs/adr/0082-setup-frame.md)).
- **Pin bones are independent:** a pin bone added with **Alt**+click (Add Bone) is no longer attached
  to the selected bone, as in Moho, so it can be that bone's IK target right away. Choose a
  **Parent** for it if it should follow a bone.
- **New icons:** every icon in kare has been redrawn as a lighter line icon set (79 icons:
  tools, layer types, playback and the rest of the interface, undo and redo included). They
  follow the light and dark themes as before. The user guide and README screenshots show the
  new icons.

### Fixed

- **Selecting several keys with Ctrl:** in the timeline and the curve editor, **Ctrl**+click
  (**Cmd** on a Mac) now adds a key to the selection or takes it out, like **Shift**+click.
  Before, it selected only the clicked key, so selecting several keys seemed impossible. Ctrl
  also adds a box selection to the keys already selected.

### Documentation

- **Stretching with a target bone:** the user guide's "Pose and animate bones" page shows how to
  animate a squash-and-stretch ball as in Moho (a target pin, **Stretch to reach**, **Squash when
  closer**, Translate Bone) and how **Reset stretch** works, with two new screenshots.

- **A README that shows kare:** an animated preview, download links for each system, why kare,
  an up-to-date feature list and screenshots of the example projects. `pnpm manual` now makes
  them again too (`docs/media`).

## [2.26.0] — 2026-12-08 · Brush engine, color palette, perspective guide, detailed guide

### Added

- **Perspective guide:** the new **Perspective** tool (**9**) places a 1, 2 or 3-point
  perspective guide on the scene: drag the vanishing points and the horizon. With **Snap lines**
  (**View → Snap to Perspective**), Pencil, Paint Brush and Raster Eraser lines run straight
  toward a vanishing point, along the horizon or up and down, whichever is closest to where you
  start drawing (Alt: freely). Each scene has its own guide, saved in the file; it only shows in
  the editor ([ADR 0077](docs/adr/0077-perspective-guide.md)).

- **Color palette:** **Window → Color Palette…** keeps named colors (Skin, Shadow…). Shapes
  that use a palette color change when you edit it, in every scene and symbol, and **color
  sets** (Day, Night…) recolor them all at once. Palette colors are also at the top of the Fill
  and Stroke color pickers; a linked swatch shows a dot ([ADR 0076](docs/adr/0076-color-palette.md)).

- **Grain brightness and contrast:** the Grain card has **Brightness%** and **Contrast%**.
  Photoshop texture modes (hard mix, color burn, overlay…) and texture brightness and contrast,
  and Procreate grain brightness and contrast, import into them. Procreate combined brushes
  import as two brushes, one per part.

- **Wet paint and Smudge, live:** you now see the mix while you paint (the preview runs the same
  mixing on a copy of the drawing), and grain and a dual brush shape wet paint and Smudge too.

- **Raster Eraser uses brushes:** it erases with the brush chosen for Paint Brush (its tip, jitter,
  grain and dual brush), so pencil or chalk erasers work; with **Plain line** it stays round.
  Raster Eraser and Smudge now show the brush buttons in the options bar.

- **Brush library:** the Brushes window has a **Brush library** with 10 free brushes that come
  with kare (public domain, CC0): Basic Sketch, Fuzzy Ink, Teardrop Ink, Velvet and Graphite Ink
  from Catherine's Cat's Basics, and Cloud, Charcoal, Scratch, Sparkle and Splatter made from
  Kenney's Particle and Splat packs. Picking one adds it to the project (saved in the file).
  Procreate import also reads newer brush sets better (scatter scale, `Reset/` and combined
  brushes, XML set list).
- **Tidier brush settings:** the brush settings window is grouped into Stamps, Jitter, Taper and
  Options, with aligned fields; Grain, Dual brush and Wet paint are cards that open when turned
  on, and the two load buttons sit side by side.

- **Import Procreate brushes:** the same **Import brushes (.abr, .brushset)…** button reads
  Procreate brushes (`.brush`) and brush sets (`.brushset`): shape, grain, spacing, jitter,
  shape scatter, rotation, size and opacity jitter, taper and wet mixing
  ([ADR 0075](docs/adr/0075-procreate-brush-import.md)).

- **Import Photoshop brushes:** **Import brushes (.abr)…** in the Brushes window reads a
  Photoshop brush file, lists its brushes with their tips to pick from, and adds them to the
  project: tip (with angle, roundness and flip), spacing, jitter, scatter, texture as grain,
  dual brush and mixer-brush wet paint. Settings kare doesn't have are listed for each brush
  ([ADR 0074](docs/adr/0074-photoshop-brush-import.md)).

- **Wet paint and Smudge:** a **Wet paint** section in the brush settings makes Paint Brush pick
  up the colors it paints over and mix them into its paint (**Mix%**), thin it with **Water%**
  and let it run out (**Lasts ×**). The new **Smudge** tool (8) drags colors along on raster
  layers with the chosen brush; **Strength%** sets how far. Only raster painting uses them
  ([ADR 0073](docs/adr/0073-wet-paint-and-smudge.md)).

- **Dual brush:** the brush settings window has a **Dual brush** section: a second brush tip is
  stamped along the same stroke with its own size, spacing, scatter and jitter, and shapes the
  stroke: **Keep where both** for dry-brush and broken edges, **Cut out** to punch holes. It
  works on brushed lines and with Paint Brush, and with grain; older versions draw the main tip
  only ([ADR 0072](docs/adr/0072-dual-brush.md)).

- **Brush grain:** the brush settings window has a **Grain** section that masks the stroke with a
  texture, so paper or canvas shows through: built-in Paper, Canvas, Noise and Rough textures or
  any image you load (it tiles). **On the paper** keeps the texture still under strokes, **With
  each stamp** makes every stamp carry it; **Scale%**, **Depth%** and **Invert texture** adjust
  it. It works on brushed lines and with Paint Brush, with WebGPU drawing on too. Older versions
  open these files and draw the strokes without grain ([ADR 0071](docs/adr/0071-brush-grain.md)).

- **Paint Brush uses brushes:** on raster layers, **Paint Brush** now paints with the brush
  chosen in the options bar (Soft Round, Pencil, Ink, Chalk, Dots or your own image brushes),
  with the same spacing, jitter, scatter, taper and tint settings as brushed lines. The stroke
  shows with the brush while you paint. With **Plain line** it paints round as before.

- **Beta versions:** new versions can come out as betas first (`2.26.0 beta 1`, a "Pre-release"
  on the Releases page). The desktop app offers them only after **Help → Toggle Beta Updates**;
  otherwise it keeps offering stable versions only. Turning it off keeps the installed beta until
  the next stable version. Files saved with a beta may not open in older stable versions (see
  [file format](docs/file-format.md#release-channels) and
  [ADR 0070](docs/adr/0070-release-channels.md)).
- **Desktop shell check:** GitHub now compiles the desktop shell's Rust code whenever it
  changes, before a version is tagged (`.github/workflows/desktop-check.yml`).

### Changed

- **Stretching bones works as in Moho:** the new **Scale Bone** tool (**0**) makes a bone longer or
  shorter by dragging it along its length, and its child bones follow its tip. The drawing bound to it stretches only when **Squash &
  stretch** is on in the bone's settings, as with Moho's Squash and stretch scaling. **Manipulate
  Bones** no longer shows a handle at the bone's tip and **Alt+drag** no longer changes the length:
  it only turns, moves and pulls bones (IK) ([ADR 0079](docs/adr/0079-scale-bone-tool.md)).
- **Brushes panel:** the brush settings are now a floating **Brushes** panel instead of a window
  with Apply and Cancel. It stays open while you draw, and every change applies right away (a
  field edit is one undo step), like the rest of kare. Open it with the **Brushes…** button
  after the brush buttons in the options bar (it shows the brush's name when another brush is in
  use) or **Window → Brushes…**, which is also in the command palette. The small gear button is
  gone.
- **Raster brush size:** Paint Brush, Raster Eraser and Smudge show their size as **Size** in the
  options bar, and each tool remembers its own (`[` and `]` still work). **Width**, which only
  sets vector line width, is hidden on raster layers.
- **Help you can tap:** settings explained only on mouse hover (grain modes, dual brush, wet paint,
  brush options, color sets) have a **?** button that shows the explanation, with a pen or a
  finger too.
- **Checkmarks in menus:** toggle commands (onion skin, grid, snap, motion path, panels, GPU
  drawing, tablet layout, beta updates…) and the interface language show whether they are on.
- **Import brushes from the File menu and by dropping:** **File → Import Brushes…** imports
  Photoshop and Procreate brushes (and images) without opening the Brushes panel, and you can
  drop `.abr`, `.brush` and `.brushset` files anywhere on kare (images on the Brushes panel).
  Dropping other files no longer leaves the page in the browser. The import button now names
  `.brush` too.
- **Brush cards:** the brush library and loaded brushes show each brush's name and a short
  stroke drawn with it; library brushes already in the project are marked **In project**.
  Second tips that other brushes use (dual brushes, combined Procreate brushes) are grouped under
  **Second tips**, and **Find a brush** filters long lists by name.
- **Brush presets:** **Presets** in the Brushes panel start from ready-made settings: Pencil on
  paper, Charcoal, Dry brush, Watercolor and Oil paint.
- **A brush for each raster tool:** Raster Eraser and Smudge can have a brush of their own:
  untick **Same brush as Paint Brush** in the Brushes panel while the tool is active.
- **Palette panel:** palette colors are edited with kare's color picker (recent colors,
  eyedropper, hex) instead of the system one; the color set is renamed with a **Rename** button
  instead of an always-open name box; the row of the color the selected shapes use is
  highlighted, with **Fill** or **Stroke** pressed.
- **Palette names in the color picker:** palette colors show their names (not only the color),
  and the picker says which palette color the swatch is linked to.
- **Faster wet paint preview:** long wet paint and Smudge strokes no longer redraw the whole
  stroke on every move; only the new part is painted (about 100 times faster on a 600-stamp
  Smudge stroke). Strokes with taper, paper grain or a dual brush still redraw in full.

### Removed

- **Turkish interface and guide:** kare is English only for now; other languages will be added
  later. The View → Language menu items are gone until there is a second language, and a
  saved Turkish choice opens kare in English ([ADR 0078](docs/adr/0078-english-only.md)).

### Documentation

- **A more detailed user guide:** the guide is now made of short topic pages in sections (Get
  started, Workspace, Drawing…), each with numbered steps, screenshots with numbered callouts
  and links to related topics, like the help of other animation programs. New: a step-by-step
  first animation, a page per example project, and a page for each part of the workspace.

## [2.25.1] — 2026-12-07 · Desktop installers build again

### Fixed

- **Desktop installers:** the 2.25.0 desktop build failed on all three systems, so 2.25.0 has no
  installers. The desktop shell now lists `serde_json`, which the updater settings need, and
  2.25.1 ships everything listed under 2.25.0.
- **Firefox end-to-end test:** the save-and-reopen test now exports only the animated frames;
  exporting all 240 full-HD frames took longer than 30 seconds in Firefox on GitHub's machines.

## [2.25.0] — 2026-12-04 · Self-updating desktop app, raster auto-color, video import

### Added

- **Shape emitters stay linked:** a particle layer made with **Layer → Particles from Selected
  Shapes** now follows its shapes: edit them, animate their points or move their layer, and the
  particles are born in the new place. If the shapes are deleted, the copy made at the start is
  used (older versions always use that copy).

- **Drawings as particles:** a particle layer's **Shape** can now be **Drawing**: every particle
  draws one of your vector layers (a leaf, a bird, confetti), tumbling or facing where it goes.
  The drawing stays linked, so editing it changes the particles, and point keys on it animate
  every particle. Older versions draw squares instead.

- **Desktop app runs as one window:** double-clicking a `.kare` file while kare is open (Windows,
  Linux) opens it in the open window instead of starting a second copy, and brings the window to
  the front. macOS already worked this way.
- **The desktop app updates itself:** once a day it checks whether a new version is out and
  offers **Install and Restart**; the download shows its progress, the update's signature is
  checked, and kare restarts into the new version. Linux `.deb` and `.rpm` installs get a
  **Download** button that opens the Releases page instead. **Help → Check for Updates…** checks
  now; **Help → Toggle Automatic Update Check** turns it off (see PRIVACY). The installers stay
  unsigned. See [ADR 0068](docs/adr/0068-desktop-single-window-and-update-notice.md) and
  [ADR 0069](docs/adr/0069-desktop-self-update.md).

- **Import a video** (**File → Import Video…**): the frames of an MP4 or WebM video (screen
  recordings too) become one raster layer with one drawing per frame, for rotoscoping or as a
  reference. Choose the part of the video, every frame or every 2nd–4th (held on twos…), the
  start frame, half size, and whether it is a guide layer. Frames are stored as JPEG; at most
  1000 at once.

- **Auto-color follows parts that turn or grow:** an area that barely overlaps its old place
  (a swinging arm, a ball coming closer) is now matched by its shape, size and position to the
  most similar painted area of the previous drawing, when one clearly stands out. Works for
  vector and raster drawings.

- **Auto-color for raster drawings:** **Animation → Auto-Color from Previous Drawing** and
  **Auto-Color Following Drawings** now also work on raster layers. Color the first drawing with
  the Paint Bucket; each enclosed area of the next drawings takes the color that covers most of
  it in the drawing before, after lining the drawings up if the whole drawing moved. Lines are
  recognized by their color, so the paper can be transparent or white (scanned drawings).
  Painted areas are kept; one undo step.
- **Pick a color from a raster drawing:** Alt+click with the Paint Bucket on a raster layer makes
  the clicked pixel's color the fill color, as it already did on shapes.

### Changed

- **Code health (for contributors):** the largest source files were split into focused modules
  without changing behavior (scene evaluation, the WebGPU and Canvas2D renderers, the editor, the
  app shell, the bone panel and the timeline; none is over 1000 lines now), and interface
  components got their first tests, run in happy-dom with Testing Library.

## [2.24.0] — 2026-12-04 · Particles, auto-color and the raster paint bucket

### Added

- **WebGPU draws particles and color effects:** scenes with particle layers or with hue,
  saturation, brightness, tint or glow on a layer no longer switch the canvas to the slower
  Canvas2D renderer. They look the same as before (on the benchmark scenes, under 0.3 % of
  pixels differ from Canvas2D).

- **Particles from a shape** (**Layer → Particles from Selected Shapes**): select shapes and
  get a particle layer whose particles are born inside them or on their outline — sparkles on a
  logo, fire along a log. The shapes are copied, so the emitter stays as it is if you edit or
  delete them; presets keep the shape, and **Use a rectangle** goes back to a rectangle.

- **Fire and smoke particle presets:** two new presets for particle layers. Fire is a small
  flame at the bottom of the page, yellow at its base and red at the tips; smoke is slow gray
  puffs that grow as they rise. Both add a blur (and fire a glow) to the layer's effects;
  picking another preset removes them again unless you changed them.

- **Animated particle rate:** change a particle layer's **Rate** on a later frame and it
  becomes a key, shown on the timeline's **Particle rate** row. When the rate drops, fewer new
  particles are born while those already flying finish their life, so rain dies down slowly
  instead of vanishing. Files stay format 10; older versions use the stored rate.

- **Paint Bucket on raster layers:** click inside an area enclosed by lines to fill its pixels
  with the fill color. Small gaps in the lines are closed (the bucket's **Close gaps** setting),
  and the fill goes a little under the lines so their soft edges leave no white seam. Clicking a
  colored area changes its color; clicking outside the lines fills the background. One undo
  step per fill.

- **Auto-color for frame-by-frame drawing** (**Animation → Auto-Color from Previous Drawing**
  and **Auto-Color Following Drawings**): color one drawing with the Paint Bucket, and kare
  fills the matching enclosed areas of the next drawings with the same colors (like TVPaint's
  CTG and CACANi). Each area takes the fill that covers most of it in the drawing before, after
  lining the drawings up when the whole drawing has moved; areas already painted are kept, new
  areas stay empty.
- **Particle layers** (**+▾ → Particles** in the layer list): rain, snow, dust and sparks, or
  your own mix of dots, streaks and squares. Choose a preset, then set the emitter, rate, life,
  speed, direction, spread, gravity, sway, size, color and fade in the side panel. The particles
  are worked out fresh on every frame (a frame always looks the same); the layer moves, fades,
  hides and takes effects like any other. **The file format is now 10:** files with a particle
  layer can't be opened by kare 2.23 or older. See [ADR 0066](docs/adr/0066-particle-layer.md).

### Changed

- **WebGPU comparison test checks what matters:** the test that compares WebGPU with Canvas2D
  failed on the 1000-shape benchmark scene (1.06 % of pixels differ) only because the two
  renderers smooth edges differently. It now allows that at edges and instead checks pixels
  away from edges, where a wrong color or a missing shape shows up (the benchmark page shows
  this as "% off edges").
- **Liquify bends edges with few points smoothly:** where the brush touches a long edge (the
  side of a rectangle), it first adds points along it without changing the shape.
- **Pencil trims end hooks:** the tiny curls a pen makes when it touches down or lifts off are
  cut (only within 6 screen pixels of the ends; short strokes are left alone).
- **Autosave no longer stutters on large documents with images:** big embedded files are
  stored once and only the changed parts are written (with 60 MB of images, from 84 ms to 23 ms
  per save). Measurements of long frame-by-frame work are in `docs/performance.md`.
- **Desktop app: system file windows.** Open, Save, Save As, Export and library export use the
  system's own file windows on Windows, macOS and Linux. On macOS and Linux saving and exporting
  didn't work before (their web views can't save files or download); Ctrl+S now saves over the
  same file there too. The app can read and write only the files you pick. See
  [ADR 0067](docs/adr/0067-desktop-file-dialogs.md).
- **Bone physics, Scale:** a stiffer default spring and a stretch limit of 0.5–2 times the
  length, so a swinging bone no longer stretches to several times its size.

### Security

- **Size limits when opening files.** Project files over 512 MB, packages that would unpack to
  more than 1 GB or 20 000 files (a "zip bomb"), and PSD files over 100 million pixels are
  refused with a message instead of freezing the tab. Files are checked before they are read
  into memory. This applies to opening, the library, PSD, SVG, sound and lip-sync imports, and
  the player.
- **Developer tools:** vitest 4.1, typescript-eslint 8.74 and cross-spawn 7.1 (used by ESLint);
  `pnpm audit` reports no known vulnerabilities. The advisories were in the development tools
  only, not in kare.

## [2.23.0] — 2026-12-03 · Turkish interface, animated visibility and effects

### Added

- **Bone physics: position and scale** (as in Moho 14's bone dynamics). Under a bone's
  **Physics**, **Swing** (the old behavior) can be turned off, **Position** makes the bone's
  start lag behind and spring back (cheeks, a belly; pin bones too) and **Scale** makes the bone
  stretch and squash like jelly. Each has its own stiffness and damping; **Bake physics to keys**
  writes angle, position and scale keys.

- **Exposure sheet** (**Animation → Exposure Sheet…**): the animation as a classic X-sheet, one
  row per frame. Switch and frame-by-frame layers show which drawing starts where and how long
  it is held; other animated layers show their keys; markers and sounds have their own columns.
  Click a row to go to its frame; **Print…** prints only the sheet (or saves it as a PDF).

- **Speed graph** in the Curves view: the **Speed** button shows how fast each value changes per
  frame instead of the value, with a dashed zero line. Flat is steady, a hill eases in and out,
  a jump is a sudden change (a bounce).

- **Color effects** in **Layer → Blend & Effects…**: **Hue**, **Saturation**, **Brightness**,
  **Tint** (paint the layer with one color, for a white flash when hit) and **Glow** (a soft
  colored light around it). They can be animated: changing one on a frame after 0 adds a key,
  and each has its own row in the timeline. While a layer has color effects the canvas uses
  Canvas2D instead of WebGPU. See [ADR 0065](docs/adr/0065-color-effects.md).

- **Animated visibility** (as in Moho): click a layer's eye on any frame after 0 to hide it from
  that frame on, and again later to show it. The keys are in the layer's **Visibility** row in
  the timeline and don't blend. **Alt+click** hides or shows the layer on every frame. A new eye
  button in the **Bones** list hides what a bone moves from the current frame on: the layers
  bound to it and the shapes whose points are all bound to it. Older versions of kare ignore
  these keys. See [ADR 0064](docs/adr/0064-animated-visibility.md).

- **Turkish interface.** _View ▸ Language_ switches between English and Türkçe at once; a
  Turkish browser or system starts in Turkish. Menus, tools, panels, dialogs, the timeline,
  the tour, notices and the History are translated. The example projects, the player page and
  the default names of new items (`Layer 1`, `Scene 1`) stay English. For developers: `t(...)`
  in `packages/app/src/i18n` and [docs/i18n.md](docs/i18n.md).

- **Onion skin settings** (the **±2 ▾** button next to the onion button): count **Drawings**
  instead of frames in frame-by-frame animation, show **All** layers or only the active one,
  **Outlines only**, your own **Colors** for the frames before and after, and **Opacity**.

- **Light table: flip between drawings.** In frame-by-frame animation, **Shift+,** and
  **Shift+.** (or the two sheet buttons next to the onion skin settings) go to the previous
  and next drawing. Hold to look at it; let go to come back to your frame.

- **Import Image Sequence** (File menu): bring the frames of a rough animation (PNG or JPG,
  ordered by the numbers in their names) in as one raster layer, one drawing per image, to draw
  the clean lines over them. Choose the start frame, how many frames each image stays, and
  whether it is a guide (reference only, not exported). The timing can be changed later by
  moving its keys.

- **Timeline: box select keys** by dragging on an empty part of the rows (Shift adds).
- **Timeline: right-click menu on keys** with the interpolation types, **Copy keys**,
  **Paste keys** and **Delete keys**; right-click an empty part of a row to paste there or to
  set the interpolation for new keys.

- **Liquify tool (7):** brush over a drawing to reshape it. **Push** moves it with the brush,
  **Twirl** turns it, **Pinch** draws it in (Alt: the other way, or Bloat). [ and ] change the
  brush size; one stroke is one undo step; it keys animated points like the other tools.
- **View → Show All Points** shows every point of the active layer.

### Fixed

- **Desktop app: File → Preview did nothing.** It now opens the player in a new window.
- **Desktop app: closing the window lost unsaved changes without asking.** kare now asks
  **Save**, **Don't save** or **Cancel**. Work closed without saving still comes back from the
  autosave the next time kare starts. See [ADR 0063](docs/adr/0063-desktop-close-and-preview-windows.md).
- **Onion skin was hidden by a background.** The faint frames were drawn below the whole
  scene, so any filled background layer covered them. They are now drawn just below the
  active layer: above the background, under the drawing you work on.

### Changed

- **Undo and redo buttons** are now next to the menus, after Help, instead of at the far right
  of the top bar, where they were easy to miss.
- For developers: the end-to-end tests and the manual screenshots run the browser in English
  (`locale: "en-US"`), since a Turkish system now starts kare in Turkish.
- **Points show only where you work:** on the selected shapes and the shape under the pointer,
  so they no longer cover a busy drawing. View → Show All Points brings back the old view.
- **The Interpolation list above the timeline is gone:** choose the interpolation by
  right-clicking a key. Its settings (Bezier handles, Elastic amplitude…) still appear above
  the rows.
- **Dragging on the timeline rows** draws a selection box; changing frames by dragging is done
  in the frame ruler. A click on a row still goes to that frame.
- **Pencil keeps sharp corners.** Where your hand turns sharply (a V, a zigzag, the corner of a
  box), the line now keeps a sharp corner. Before, every point became smooth, so corners were
  rounded off and the line overshot them by up to 30 pixels.
- **Long frame-by-frame animation is much faster.** Drawings that don't move are no longer
  worked out again on every frame. With 240 drawings (10 seconds at 24 fps) a frame now takes
  about 1 ms instead of 45 ms to prepare, and with onion skin (±5 frames) about 8 ms instead of
  half a second. Playback and scrubbing no longer slow down as a switch layer gets longer.

## [2.21.2] — 2026-11-26 · Desktop file type

### Fixed

- **Desktop app: `.kare` files had no icon** and Windows didn't know what they were. The
  installer now links `.kare` files to kare: they show kare's icon, and double-clicking one
  opens it in kare (on macOS also while kare is already open). The app reads only the file it
  was opened with.

## [2.21.1] — 2026-11-26 · Security

### Security

- **Files can no longer load things from the internet.** A project file whose images, raster
  drawings, sounds, brushes or textures point to a web address (or any other file) instead of
  being stored in the file is now refused with a clear message. Before, such a file loaded the
  address silently when opened, which told whoever made it that the file was opened, and could
  break exporting. Files made with kare always store everything inside and still open.
- **Content Security Policy** in the built app, the player and the desktop app: pages load only
  their own files and what is embedded in the opened file, can't run generated code and can't
  connect to other sites (the player may still download an animation from the address in its
  `?src=`).
- **GitHub workflows:** third-party actions are pinned to exact commits instead of tags that can
  be moved, and only the installer build may write to the Releases page.

## [2.21.0] — 2026-11-25 · Desktop app

### Added

- **Desktop installers** for Windows (`.msi`, `.exe`), macOS (`.dmg`, Intel and Apple Silicon)
  and Linux (`.AppImage`, `.deb`, `.rpm`), made with Tauri. They are built on GitHub when a
  version is released and attached to its Releases page; they are not signed yet (see the
  README for the first-start warnings).

### Changed

- The desktop app doesn't register the offline service worker; its files are already local.

## [2.20.0] — 2026-11-25 · Physics example

### Added

- **Example: Cat Tail** (Help menu): a cat runs and stops while its tail swings by itself. The
  three tail bones have Physics; only the skeleton layer has keys.

## [2.19.0] — 2026-11-25 · Skins example

### Added

- **Example: Dress Up** (Help menu): a character with three skins (Casual, Party, Plain). Each
  skin picks a drawing in the Shirt and Hat switch layers; the sway animation is the same in
  all of them.

## [2.18.0] — 2026-11-25 · Lip sync example

### Added

- **Example: Talking Head** (Help menu): a face that says a sentence. Its Mouth switch layer
  holds the 10 Preston Blair mouth shapes (AI, E, O, U, etc, FV, L, MBP, WQ, rest), keyed from
  text the same way as **From text…** in the Switch section.

## [2.17.0] — 2026-11-25 · Examples

### Added

- **Example: Candle Flame** (Help menu): a flickering flame drawn frame by frame, a switch
  layer with 12 drawings shown 2 frames each. Select a drawing and turn on onion skin to see
  how they follow each other, or add your own with Shift+N.

## [2.16.0] — 2026-11-25 · Usability

### Added

- **Color picker:** your recent colors as a row of boxes, and in Chrome and Edge a dropper that
  picks a color from anywhere on the screen.
- **Keyboard zoom:** = and − (or + and − on the number pad) zoom in and out around the middle of
  the canvas; Shift+0 or a click on the zoom percentage shows 100%.
- **Text on the canvas:** the Text tool opens a typing box right below the new text, and a click
  on a text edits it; the text changes as you type. Enter or Esc finishes, Shift+Enter starts a
  new line.
- **Layer menu:** New Layer, New Group, Duplicate Layer, Delete Layer, **Group Layer** (Ctrl+G:
  puts the active layer into a new group in the same place) and Convert to Symbol….
- **Binding hint:** a drawing or picture in a skeleton that isn't bound to the bones offers
  **Bend with bones** and **Points to nearest bones** in its Bones section; with Manipulate Bones
  the options bar lists those drawings.

### Changed

- **Options bar:** fields wrap to the next line instead of running under the Scenes menu, hints
  are shown in full, and the drawing no longer jumps when the bar gets taller or shorter as you
  switch tools.
- **New and opened documents** fit the page in the view.
- **Timeline:** switching to **Curves** makes the timeline taller when the curves would have
  too little room; the resize handle on its top edge is always visible; the onion skin frames
  list keeps its place, so the buttons next to it no longer shift.
- **Layer names** count per kind: Layer 1, Layer 2, Text 1, Skeleton 1 (before: one counter for
  all, as in Layer 1, Text 2, Skeleton 3).
- **Dark theme:** the area around the page is mid gray, so dark lines that run off the page stay
  visible.
- **New keys ease in and out** by default (Ease in-out, like Moho's Smooth); before they were
  Linear. Keys already in a file keep their interpolation.
- **Convert to symbol** moved from the More layer types (+ ▾) menu to the Layer menu.
- **Frame-by-frame drawings** are named after the timeline frame they start on: the drawing
  added at frame 3 is "Frame 3" (before "Frame 4", as frames were counted from 1).
- **Notices** appear just above the timeline instead of over its buttons, and floating panels
  such as Actions open at the right edge of the canvas instead of over the drawing.

### Fixed

- **Color picker:** Esc closes it, and the click that closes it on the canvas no longer also
  uses the tool (for example the Paint Bucket).
- **Warp Mesh** no longer tells you to pick a vector layer when a warp layer is selected.
- **Smooth and Sharpen** are no longer offered for selected warp mesh points, which have no
  handles.

## [2.15.3] — 2026-11-25 · Review fixes

### Fixed

- **Erase and Blob on rigged drawings:** points that the brush recreates now take the bone
  binding and painted weights of the nearest old point. Before, erasing part of a drawing
  bound point by point to bones unbound most of it, so it tore apart when the bones moved.
- **Window and Help menus** were covered by the project name field when the window was about
  1024 px wide; clicking Help started renaming the project. The name now shrinks instead.
- **Unsaved work after a reload:** work that was never saved to a file (or had unsaved
  changes) counted as saved once the page was reloaded, so **New** and **Open** replaced it
  without asking. They ask again now, and the title shows the unsaved mark.
- **Toolbar on short screens** (1024 × 768 tablets): about 40% of the tools were below the
  edge. The toolbar now runs the full height beside the timeline and uses smaller buttons when
  the window is under 900 px tall, so every tool shows without scrolling.

## [2.15.2] — 2026-11-25 · Fixes

### Fixed

- **More layer types menu** (the + next to the new layer buttons) opened upward and was cut
  off when the layer list was short. It now opens downward when there is room, upward
  otherwise, and scrolls if neither side has room.

## [2.15.1] — 2026-11-25 · Double-click to start

### Added

- **Start files:** `baslat.bat` (Windows) and `baslat.command` (macOS) in the kare folder start
  kare with a double-click: they check for Node.js 20+, install and build kare the first time
  (and again after an update), serve it at http://localhost:4173 and open it in the browser.
  If kare already runs, they just open it.

### Changed

- **Timeline:** the control groups (playback, loop, onion skin, view, keys, scale,
  interpolation) have space between them so they are easier to tell apart. Onion skin is an
  onion icon; the ±1–±5 frames list shows only while onion skin is on. The **FPS** field left
  the timeline: the frame rate is in **File → Document Settings**.

## [2.15.0] — 2026-11-25 · Bone constraints

### Added

- **IK bend direction:** with a two-bone IK target, **Bend** fixes which way the knee or elbow
  bends (**Clockwise** or **Counterclockwise**); it no longer flips when the target crosses
  over. **Auto** keeps the old behaviour.
- **IK stretch:** **Stretch to reach** lets the chain's bones grow so the tip reaches a target
  that is too far away; with Squash & stretch the drawings stretch along.
- **Copy transform:** a bone can take another bone's angle, place and size (**Copy from**), each
  mixed by a percentage and with an offset, for props in a hand or characters holding hands
  (ADR 0058).
- **Path constraint:** a chain of bones can line up along the line of a shape (**Path**), with
  an animated **Position** that slides it along, for snakes, ropes and tails (ADR 0059).
- **Bake constraints to keys:** writes what a bone layer's constraints do as keys on every
  frame and removes them, for game export and other programs.

## [2.14.1] — 2026-11-25 · Review of 2.11–2.14

### Fixed

- **Skins and frame-by-frame:** **New drawing** and **Duplicate drawing** on a switch layer that
  the worn skin controls added a drawing nobody could see (the skin kept showing the old one).
  The new drawing now goes into the skin, and **Duplicate** copies the drawing the skin shows
  (also for switches driven by a bone).
- **Skins section:** it no longer appears for every group or bone layer; only for a character
  that has skins or switch layers inside. The count of switches a skin controls ignores deleted
  switch layers.
- **Ctrl+[ / Ctrl+]** (Lower / Raise Layer) changed the brush size instead with tools that use
  `[` and `]` (Paint Weights, brushes, Warp Mesh). On keyboards where `[` and `]` need AltGr
  (Turkish), those keys still change the brush size.

## [2.14.0] — 2026-11-25 · Game export

### Added

- **Sprite sheet for games:** a new export format puts every frame in one transparent PNG with a
  .json in Aseprite's format, which Phaser, Godot, Unity and Defold read (ADR 0056).
- **Clips and events for games:** in the marker dialog, **In games** turns a marker into a clip
  start (a named animation up to the next clip start, with **Loop** and **Then play**) or an
  event (footstep, sound, effect, with the note as data). The sprite sheet's .json lists them;
  the timeline marks them with ▶, ↻ and ⚡.
- **Paint Weights on images:** images and raster layers bound to bones as **Flexible (bends)**
  can now be painted with **Paint Weights** (W), on the grid points that bend them, to fix how a
  painted limb bends at a joint. **Reset painted weights** in the image's Bones section goes
  back to automatic weights (ADR 0057).

## [2.13.0] — 2026-11-25 · Physics

### Added

- **Bone physics:** turn on **Physics** in a bone's settings and its tip swings behind the
  motion like a weight on a spring: hair, tails, ears and ponytails move on their own when the
  character moves, turns or stops. **Stiffness**, **Damping** and **Gravity** set the feel. The
  simulation starts at rest on frame 0, so every frame always looks the same, and moving the
  bone layer itself shakes the bones too. **Bake physics to keys** writes the swing as an angle
  key on every frame and turns the physics off for hand tuning (ADR 0055).

## [2.12.0] — 2026-11-25 · Layer order and skins

### Added

- **Animated layer order:** turn on **Animated layer order** in a group or bone layer's settings,
  and the layers inside it can change their front-to-back order over time, like an arm moving
  in front of the body as a character turns. On any frame but 0, moving a layer inside it sets
  a layer order key on that frame; the order holds until the next key. The layer list shows the
  current frame's order, and the timeline shows the keys in a **Layer order** row (ADR 0053).
- **Skins:** a bone or group layer can hold skins, sets of drawings for the same character
  (another outfit, the back of the head). Each skin picks the drawing of the switch layers
  inside; wear one from the new **Skins** section, and picking a drawing in a switch the worn
  skin controls changes the skin instead of setting keys. **Remove from skins** / **Add to
  skins** choose which switches follow the skins. **File → Export** can render another skin or
  **Each skin** as one file each (ADR 0054).
- **Layer → Raise Layer** (Ctrl+]) and **Lower Layer** (Ctrl+[) move the active layer one step
  up or down, also handy on a tablet where dragging in the list is awkward.

## [2.11.0] — 2026-11-24 · Rotate the view

### Added

- **Rotate the view:** twist two fingers on a touch screen to turn the page like a sheet of paper
  on the desk. Rotation starts after a small twist, so pinch-zooming doesn't turn the page, and it
  clicks into place at 0°, 90°, 180° and 270°. With a keyboard: **Shift+4** and **Shift+6** turn
  the view 15° left and right, **Shift+5** turns it back (also in the **View** menu); with a
  mouse, drag with **Shift** and the middle button. The angle appears next to the zoom; click it
  to reset. Only the view turns: the drawing and the exported animation stay as they are, and
  **Fit** keeps the angle.

## [2.10.1] — 2026-11-24 · Tablet and bone fixes

### Changed

- **Tablet layout:** the button that opens the layers and settings drawer moved from the edge
  strip to the top right, next to the **Scenes** menu, with a new layers icon (two overlapping
  squares). The drawer now opens below the options bar, so the button stays visible and closes
  it again.

### Fixed

- **Tablet layout:** **+** and **−** on the strip did nothing with **Pencil** and other tools
  without a brush size; they now change the line width there (brushes and erasers still change
  size).
- **Manipulate Bones:** the round handle at a selected bone's tip only appears when **Squash &
  stretch** is on for that bone. Without it, the point at the tip grabs the child bone's start as
  before 2.6.
- **Memory while painting:** every raster brush stroke makes a new image, and kare kept all of
  them; a long painting session grew memory without limit (graphics memory with WebGPU). Images
  that recent frames don't use are now released.
- **Pen and fingers:** while the pen is drawing, a finger on the screen no longer pans, zooms or
  taps undo, so the line doesn't jump.
- **Tablet layout:** **Window → Toggle History** and **Toggle Library** now open the drawer
  instead of doing nothing visible.
- **Esc:** floating panels from the **Layer** menu, **Keyboard Shortcuts** and **Brushes** close
  with Esc right after they open (before, you had to click inside first); **Export** closes with
  Esc too (except while exporting).
- **Tool warnings:** **Blob**, **Erase**, **Gradient**, **Hide Edge**, **Delete Edge** and
  **Magnet** did nothing without saying why when a bone, group or text layer was active; they now
  show the same hint as the other drawing tools. **Rotate** no longer shows that hint, since it
  rotates the whole layer there. **Paint Brush** on a non-raster layer shows its hint once (no
  extra pop-up message).
- **User guide:** the note on blur now says that it works wherever kare draws with WebGPU.

## [2.10.0] — 2026-11-24 · Touch

### Added

- **Touch gestures:** on a touch screen, drag with two fingers to pan and pinch to zoom; tap
  with two fingers to undo and with three to redo. One finger still draws, and a drawing it
  started is cancelled when a second finger touches.
- **Fingers navigate after the pen:** once a pen has been used, fingers no longer just get
  ignored: one finger pans, two fingers pan and zoom, and the taps undo and redo.
- **Tablet layout:** on a touch device the canvas gets most of the screen. A strip at its edge
  holds the active tool (tap for a large tool picker), a drawer with layers and settings, a line
  width slider, brush size buttons, undo and redo; the timeline folds down to its controls and
  opens with the arrow at its end; buttons are larger. **View → Toggle Tablet Layout** turns it on
  or off on any device, and **View → Toggle Left-Handed Layout** moves the strip to the right.
  The desktop layout doesn't change.

## [2.9.0] — 2026-11-24 · Pen

### Added

- **Pressure curve:** with **Pencil** or **Paint Brush**, the options bar has **Pressure**:
  **Soft** (a light touch already draws a thick line), **Medium** or **Firm** (press harder for a
  thick line).
- **Tilt:** tilting the pen far over widens the line, like shading with the side of a pencil;
  holding it normally doesn't. **Tilt** in the options bar turns it off. Both settings are kept
  in the browser.
- **Smoother, quicker pen strokes:** kare now uses every position the pen reports between screen
  refreshes (often several per frame), and the line being drawn reaches ahead to where the
  browser predicts the pen is going, so it trails the tip less. The prediction is only shown
  while drawing; it is never saved.
- **Smoothing** (0–100, options bar of **Pencil** and **Paint Brush**): the line follows the
  pointer as if pulled on a string, so shaky strokes come out smooth. Works with a mouse too.
- **Palm rejection:** once a pen has been used, finger and wrist touches on the canvas don't
  draw.
- **Eraser end:** erasing with the back of the pen switches to **Erase** (or **Raster Eraser** on
  a raster layer) while it touches, then back.
- **Pen button:** dragging with the pen's side button pans the canvas.

## [2.8.0] — 2026-11-24 · GPU drawing

### Added

- **GPU drawing (WebGPU):** in browsers with WebGPU (current Chrome and Edge, and Safari on
  recent systems), the canvas is drawn by the graphics card. Brush strokes, images bent by a
  warp or bones, and onion skin now play smoothly: in the benchmark, 100 animated pencil strokes
  went from 6 to 60 FPS, 12 bent images from 19 to 60 FPS and onion skin on 500 shapes from 43 to
  60 FPS. Everything is drawn the same way as before: fills, strokes, gradients, textures, images,
  brushes, text, notes, layer effects (shadow, blur, motion blur), blend modes, group opacity,
  masks, patch layers and onion skin. Blur and shadows no longer need the browser's canvas
  filters, so they will also work in Safari with WebGPU. **View → Toggle GPU Drawing (WebGPU)**
  switches it off; **Show Performance Stats** shows which way the last frame was drawn and why.
  Without WebGPU, kare draws with Canvas2D as before. Export and the web player still use
  Canvas2D.
- **Drawing benchmark** for developers: `/bench.html` on the development server (see
  `docs/performance.md`).

### Changed

- The Chromium browser tests run in the installed Google Chrome; Playwright's own Chromium build
  no longer starts on the development machine.

## [2.7.0] — 2026-11-24 · Nested symbol editing

### Added

- **Convert to symbol inside a symbol:** while editing a symbol, **Convert to symbol** turns the
  selected layer into a new symbol, with its instance left inside the edited symbol.
- **Done goes back one level:** after entering a symbol from inside another one, **Done** returns
  to the outer symbol (at its frame and layer); **Back to main animation** leaves them all. The
  canvas banner shows the path, such as "Car › Wheel". If undo removes the symbol being edited,
  kare goes back to the nearest outer symbol.

### Fixed

- **Pasting shapes in a skeleton:** shapes copied from a layer inside a bone layer and pasted into
  a layer of the same skeleton now keep their points' bone bindings and weights.

## [2.6.0] — 2026-11-24 · Bone tip handle

### Added

- **Bone tip handle:** with **Manipulate Bones**, the selected bone shows a round handle at its
  tip. Dragging it makes the tip follow the mouse, turning and stretching the bone together
  (Shift: 15° steps). With **Squash & stretch** on, this is how the bound drawing is stretched
  and squashed; the bone settings now say so.

## [2.5.1] — 2026-11-24 · Quieter options bar

### Changed

- **Quieter options bar:** the bar no longer shows each tool's usage text; hover the tool's
  name to see it. Warnings stay, such as "Add Point edits the shapes of one vector layer. Pick
  the layer inside …" with its layer buttons (without the extra "To move the whole group…"
  line).

## [2.5.0] — 2026-11-23 · Options bar tools

### Added

- **Selection shapes for Lasso:** the options bar offers **Lasso** (free-hand),
  **Rectangular**, **Elliptical** and **Polygonal** (click the corners; click the first corner
  or press Enter to close, Backspace removes the last corner). Shift adds, Alt removes, and
  binding points to bones works the same with every shape.

### Changed

- **Space plays and pauses** the animation, like Enter. The canvas now pans only with the
  middle mouse button (Space + drag no longer pans).
- **Transform fields in the options bar:** **Transform Layer** shows Move, Scale, Angle and
  Reset; **Move** shows Move (or, with points selected, where the selected points are: type a
  value to move them there); **Rotate** shows Angle; **Pivot** shows Pivot and Center pivot.
  These fields left the side panel's layer settings, which keep Opacity, Guide, Patch and Mask.
  When a tool shows fields, its hint appears when you hover its name.
- **Colors in the options bar:** **Fill**, **Stroke**, **Width** and **Brush** moved from the
  side panel's Color section to the options bar. Drawing tools show them for new shapes,
  **Select** and **Lasso** when shapes are selected (with the number of shapes), and **Paint
  Brush** on a raster layer. The Color section is gone; the bar wraps onto a second row in a
  narrow window.

## [2.4.0] — 2026-11-23 · Nested symbols

### Added

- **Symbols inside symbols:** a symbol can hold instances of other symbols (a car with its
  wheels). While editing a symbol, **Insert** in the Symbols list adds an instance inside it;
  buttons that would make a symbol contain itself are turned off. Nested symbols play on their
  own timelines, and nested instances can be looped, detached and edited.
- **Detach from symbol:** turns a selected symbol instance back into ordinary layers (a group
  with its own copy of the symbol's layers and animation); the instance's place, timing,
  effects, bindings and keys stay. One undo step.

## [2.3.0] — 2026-11-23 · PSD rigging

### Added

- **Rig PSD characters with layer tags:** tags in Photoshop layer and group names build the
  rig while importing: `[bone]` (a bone, chains from nested groups), `[origin]` (the joint
  where a bone starts), `[flex]` (the picture bends with the bones), `[switch]`, `[merge]`,
  `[mask]` and `[ignore]`. A tagged file comes in as a bone layer with its pictures bound.
- **Reimport PSD:** **File → Reimport PSD…** updates an imported PSD from the edited file:
  matched pictures get their new pixels and place, bones, bindings and animation stay, new
  layers are added (and bound to the bone with the same name), and layers no longer in the file
  are listed but kept. One undo step.
- **Import PSD window:** before importing, kare shows what it will add (pictures, bones,
  switch layers…), with **Skip hidden layers**.

- **Bending pictures with bones:** image and raster layers can now be **Flexible (bends)**
  bound in the Bones section, like vector layers. A painted arm bends smoothly at the elbow
  instead of turning as one piece; Bone Strength sets each bone's reach. Painted weights don't
  work on pictures yet.

- **User manual (PDF):** [docs/kare-user-manual.pdf](docs/kare-user-manual.pdf) collects the
  whole user guide and the keyboard shortcuts in one printable file, with screenshots. The
  guide pages now show the same screenshots. `pnpm manual` takes the screenshots again and
  rebuilds the PDF.

- **Turkish user guide:** [docs/guide/tr](docs/guide/tr/README.md) is the whole guide and the
  keyboard shortcuts in Turkish (menu and button names stay in English, as on screen), also as
  one PDF: [docs/kare-kullanim-kilavuzu.pdf](docs/kare-kullanim-kilavuzu.pdf). A test checks
  that the Turkish shortcut list matches the English one.

### Fixed

- The guide's side panel table no longer lists **Actions**, which moved to the Animation menu
  in 2.2.
- The guide's list of menus now includes the **Layer** menu, and **Actions…** and **Poses…**
  under **Animation**.

## [2.2.0] — 2026-11-23 · Layer menu

### Changed

- **Layer menu:** a new **Layer** menu opens the active layer's **Blend & Effects…**, **Layer
  Time…**, **Follow Path…** and **Depth (Parallax)…**, and the document's **Layer Comps…**, in
  floating panels; **Actions…** and **Poses…** moved to the **Animation** menu. These sections
  left the side panel, which now keeps colors, layers, the layer's position and the settings of
  the selected kind of layer.
- **Floating panels** stay open while you draw and play, follow the active layer, can be dragged
  by their title and remember where you put them; × or Esc closes them.
- Layers that use effects, layer time, a path or depth show an **fx** mark in the layer list;
  clicking it opens that setting.
- **Binding points like in Moho:** select points with the new **Lasso** tool (or Select), pick
  the bone with Ctrl+click or in the options bar's list, and click **Bind** (or **Unbind**) in
  the options bar, which also shows how many selected points are bound. The **Points** list in
  the Bones section is gone.
- **Toolbar:** **Select** and **Lasso** on top, then **Move** and **Rotate**; **Pivot** moved
  next to **Transform Layer**.

### Added

- **Lasso tool (3):** select points with a free-hand line; Shift adds, Alt removes.

## [2.1.0] — 2026-11-23 · Options bar

### Changed

- **Options bar:** a bar above the canvas shows the active tool's name and settings (**Sides**
  for Polygon, **Close gaps** for Paint Bucket) or a short hint, and the warnings when the tool
  can't work on the active layer. These moved out of the side panel, which keeps more room for
  colors, layers and their settings.
- **Scenes menu:** the **Scenes** section moved from the side panel to a menu at the right of
  the options bar. Its button shows the current scene; click it to switch scenes or to add,
  duplicate, rename, reorder and delete them.

## [2.0.1] — 2026-11-23 · Player

### Changed

- **The player plays all scenes:** in a project with several scenes, **File → Preview**, the
  player page and exported web pages play the scenes one after another as one film, each with
  its own sound. The slider covers the whole film, and the counter shows the scene's name
  (`Scene 2 · 300 / 479`). Exporting **All scenes** uses the same order and sound timing.

## [2.0.0] — 2026-11-20 · Format 9

kare 2.0 saves files in **format 9**. It opens every file from earlier versions, but kare 1.x
cannot open files saved by 2.0.

### Added

- **Raster layers:** **More layer types (+ ▾) → Raster layer** adds a page-sized layer of
  pixels. Paint on it with **Paint Brush** (5), which uses the line color and follows pen
  pressure, and erase with **Raster Eraser** (6); `[` and `]` change their size, and every
  stroke is one undo step. For frame-by-frame animation, the **Raster** section starts a **New
  drawing** or **Duplicate drawing** on the current frame; each drawing stays until the next
  one, and the timeline's **Drawing** row shows where each starts. Raster layers move, bend
  with warps, take effects and masks, and appear in the player and every export except Lottie.
  ADR 0043.
- **Linked symbols:** **More layer types (+ ▾) → Convert to symbol** turns the active layer (a
  drawing, a group, a whole rigged character) into a symbol with its own timeline, and puts an
  instance in its place. The **Symbols** section lists the project's symbols: **Insert** adds
  another instance, **Edit** opens the symbol, and changes appear in every instance; **Done**
  goes back. Each instance moves, turns, scales, fades and keeps its own layer time (offset and
  speed), and **Loop** chooses whether it starts again or stops on its last frame. Symbols go
  into the library with the layers that use them. ADR 0044.
- **Scenes:** a project can hold several scenes (shots), each with its own layers, animation,
  length, sound, markers, actions, layer comps and camera; page size, frame rate, brushes,
  textures and symbols are shared. The **Scenes** section lists them: click one to go there,
  rename it, add a **New scene**, **Duplicate** the current one (with new IDs), move scenes up
  and down, or delete one. In **Export**, **Scenes → All scenes (one file)** renders every
  scene in order into one PNG sequence, GIF or video, with each scene's sound in its place.
  ADR 0045.

- **Pivot tool (1):** click or drag to place the active layer's pivot; the layer stays where
  it is.
- **Rotate tool (2):** turns the selected points around their center (Shift: 15° steps), or
  the whole active layer around its pivot when nothing is selected.

### Changed

- **New icon set:** every icon is redrawn as a bolder, solid glyph, closer to the look of
  professional animation programs, and the new tools, layer types and brush buttons share
  the style. The toolbar starts with **Select** and **Pivot**, then **Move** and **Rotate**.
- **Brush picker:** under **Brush** in the Color section, **Plain line** and the first three
  brushes are buttons showing the brush tip, like a brush list in a paint program; the gear
  button opens the **Brushes** window, which lists every brush as a button, including the ones
  loaded into the project (**Load brush from image…**).
- **File format 9.** Older files are converted when opened. kare 1.x shows "This file was saved
  with a newer version of kare" for files saved by 2.0.

## [1.14.0] — 2026-11-20 · Drawing workflow

### Added

- **Paint Bucket fills enclosed areas:** click an empty area surrounded by lines and the bucket
  fills it with a new shape in the fill color, placed under the lines around it. The lines can
  come from several shapes (pencil strokes that cross, for example), and small gaps in them are
  closed: **Close gaps** in the side panel chooses **Off**, **Small**, **Medium** or **Large**
  (measured on screen, so it works the same at any zoom; remembered by the browser). Shapes
  inside the area stay out of it as holes. If the area is not closed, a message says so.
  Clicking inside a shape or on a line works as before. ADR 0041.
- **Guide layers:** **More layer types (+ ▾) → Guide layer** adds a layer for sketches and
  reference drawings. Guides show faded while you edit, but never in the player, exports,
  web pages, Lottie files, library thumbnails or onion skins. **Guide (editor only)** in the
  layer's properties turns any layer (or a whole group) into a guide and back. ADR 0041.
- **Shape tween:** select two shapes on the same layer and use **Shape Tween** in the side panel
  to turn one into the other, even when they have a different number of points (a circle into
  a star, a closed mouth into an open one). The first shape is rebuilt with matching points and
  keyed from its own outline on the current frame to the other shape's outline after
  **Length** frames; fill, line color and line width are keyed too when they differ. The other
  shape is used up. Outlines are matched so the shape does not twist, extra holes or parts
  grow from (or shrink to) their middle, and the keys work like any others (curve editor,
  interpolation, bones, exports). ADR 0042.

## [1.13.0] — 2026-11-06 · Output

### Added

- **Frame range in Export:** **Frames → Range** exports only the frames from **From** to **To**
  (video and sound start there; PNG files keep their frame numbers; the file name gets
  `-frames-From-To`).
- **Each layer comp as its own file:** with two or more layer comps, **Layers → Each comp (one
  file each)** exports them one after another (a small render queue); the progress shows which
  comp is being exported.
- **Web page export:** **Web page (.html, with player)** saves one `.html` file with the
  animation, its sound and a small player; it plays in any browser without a server or internet.
- **Lottie export (basic):** **Lottie (.json)** bakes the motion of vector layers frame by frame
  (bones, warps, camera and depth included) for Lottie players. Images, text, gradients,
  brushes, effects and masks are left out, with a note. ADR 0040.

## [1.12.1] — 2026-11-06 · Clearer icons

### Changed

- **New icon set** for the toolbar, the layer list and the timeline, drawn on one grid with the
  metaphors common in drawing and animation programs: arrow for Select, pen nib with + for Add
  Point, curve with handles for Curve, bucket for Paint Bucket, padlock, eye, trash and so on.
- **Layer list:** the buttons moved under the list as icons, like in most programs: **New vector
  layer**, **New group**, **More layer types** (+ ▾: bone, switch, warp, note, image),
  **Duplicate layer** (new) and **Delete layer** (trash). Rows show a type icon instead of a
  letter, an eye for visibility (crossed out when hidden) and a padlock (faint while unlocked).
- Timeline playback buttons, and the update/delete buttons in Layer Comps, Poses, Actions and
  the Library, use the same icons.

## [1.12.0] — 2026-11-05 · Import

### Added

- **Import SVG:** **File → Import SVG…** turns an SVG drawing into editable shapes: a group
  named after the file, with one vector layer per top-level group (Inkscape layers), scaled to
  fit and centered on the page. Paths (all commands, arcs included), basic shapes, colors, line
  width, fill rule, transforms, `<style>` classes and linear/radial gradients are kept; text,
  images, `<use>`, clipping and masks are skipped with a note. ADR 0038.
- **Import PSD:** **File → Import PSD…** brings a Photoshop file in with its layers: picture
  layers become image layers at their place, groups stay groups, with names, opacity, hidden
  layers and the matching blend modes. Text layers come in as pictures; adjustment layers,
  masks and layer styles are skipped with a note. New dependency: ag-psd (MIT), loaded only
  when a PSD is imported. ADR 0039.

## [1.11.0] — 2026-11-05 · Motion path

### Added

- **Motion path:** **View → Toggle Motion Path** (Shift+P) draws the path of the active
  layer's pivot, or of the selected bone's tip, frame by frame on the canvas: a dot per frame
  (close dots = slow), squares on keys, a ring on the current frame. It includes groups, bones,
  actions, layer time and the camera; long animations show 120 frames around the current one.
- **Editing on the motion path:** with the path shown, drag a key square to move the layer
  there on that frame, or a dot to add a key on that frame; for a bone, the bone turns so its tip
  follows the mouse. Works with any tool picked, one undo step, Esc cancels. ADR 0037.

## [1.10.0] — 2026-11-05 · Camera and depth

### Added

- **Scene camera:** the new **Camera** tool (4) moves (drag), zooms (Alt+drag) and turns
  (Ctrl+drag) the camera; the page is what the camera sees, in the editor, the player and every
  export. Its **Camera** section has Move, Zoom and angle fields and **Reset camera**. On frames
  after 0 the camera gets keys like layers; the timeline shows its rows at the top and the curve
  editor its curves. File format: optional `camera` on the document and `animation.camera`
  channels (format 8 stays). ADR 0035.
- **Depth (parallax):** a layer's **Depth** section sets how much the camera moves it: 100%
  with the camera, less for far backgrounds, 0% fixed on the screen (titles), more than 100% for
  close foregrounds. File format: optional `parallax` on layers. ADR 0036.
- **Help → Open Example: Camera Pan** shows the camera and parallax.

## [1.9.1] — 2026-11-05 · Fixes

### Fixed

- **File → New did nothing** in some browsers (for example a browser built into another app),
  and **Open** or **Open Example** did nothing there when the project had unsaved changes. kare
  asked with the browser's confirm window, which those browsers close at once without showing
  it. kare now asks in its own window everywhere (also for removing library items, shortcut
  conflicts, rebuilding a warp mesh and the error report). New no longer reloads the page.
- Opening a file, an example or a new document now starts at frame 0, leaves action editing and
  clears the selection.
- **Save As** suggests the open file's name and type instead of the document name.
- Holding Ctrl+S (or any shortcut except frame stepping, undo and redo) no longer runs the
  command again and again. In browsers that can't save over a file, Save now says that each
  Save downloads a new copy.
- Backspace, Delete, Ctrl+C and Ctrl+V typed in the timeline's fields (FPS, Duration, Scale %,
  clip Repeat/Speed…) deleted, copied or pasted keys and clips instead of editing the text.
- After clicking a checkbox, a button or a slider, shortcuts such as Ctrl+Z and tool letters
  were ignored until you clicked the canvas.
- Number fields that show a rounded value (for example 33.33 shown as 33.3) lost what you were
  typing and split one edit into several undo steps.
- The timeline's ⏮ ◀ ▶ ⏭ buttons did nothing while playing.
- New/Duplicate Drawing at Frame used the wrong frame on a switch layer with its own time
  (offset or speed), and while editing an action wrote into the main animation. They are now
  unavailable while editing an action, like markers; the FPS field is hidden then, and moving
  through an action no longer plays the main animation's sound.
- Clearing the Frame field in the marker window moved the marker to frame 0.
- Opening a menu with the keyboard focused the menu's title instead of its first item.
- Arrow keys moved selected points (and warp mesh points) in the layer's own directions: on a
  rotated or scaled layer they went the wrong way or too far. They now move on screen.
- The frame around a selected text or note was drawn in the wrong place after moving it.
- Transform Layer on a layer bound to a rotated bone moved the layer in the wrong direction.
- Curve: handles pulled from points bound to a rotated bone came out turned.
- **Esc** now cancels a drag with Select, Move, Curve, Transform Layer and the other editing
  tools: everything goes back to where it was, no undo step is left and the selection stays.
- Drawing tools no longer add shapes to text and note layers (a note's shapes would have been
  exported); the panel says to select a vector layer.
- Smart bone actions and bone-driven switches read the driving bone at the wrong frame when the
  bone layer had its own time (offset or speed).
- Wrapping a switch's layer in a warp layer made the switch show another layer; layer comps that
  showed the layer now also show the new warp layer.
- Copying a layer inside a bone layer and pasting it into the same bone layer lost its bone
  binding (also flexi-binding, point binding and weights).
- Pasted shapes left their gradient or texture behind.
- Weld could show a hidden edge again when it turned a line around.
- Noise on a fill/line style channel wobbled every shape the same way and differently from the
  curve editor; actions now use the same Noise as while editing them.
- The pivot no longer moves to the middle of the drawing on a layer that an action rotates or
  scales (the drawing jumped while the action played).
- Deleting a bone that was an animated parent made its child a root bone instead of moving it
  under the deleted bone's parent; deleting a bone layer left its parent keys in the file.

## [1.9.0] — 2026-11-05 · Scene layout

### Added

- **Layer comps:** the **Layer Comps** section saves which layers are visible under a name.
  Clicking a comp shows its layers again (one undo step); ↻ updates it, × deletes it. In
  **File → Export…**, **Layers** exports only a comp's layers, without changing the visibility
  in the project. File format: optional `comps` on the document (format 8 stays). ADR 0033.
- **Note layers:** **+ More ▾ → Note** adds a sticky note to the canvas, for reminders and
  comments. Its **Note** section has the text, **Width**, **Size** and the paper **Color**; move
  it with Select or Move. Notes show only while editing, never in exports or the player, and are
  never animated. File format: optional `note` on vector layers (format 8 stays). ADR 0034.

## [1.8.1] — 2026-11-05

### Fixed

- Text could not be selected or moved with the Select and Move tools. Now clicking a text with
  **Select** makes its layer active and shows a frame around it, and dragging it (or dragging
  anywhere with **Move** on a text layer) moves it, one undo step.

## [1.8.0] — 2026-11-05 · Speech and text

### Added

- **Text layers:** the **Text** tool (F) adds a text layer where you click. Its **Text** section
  has the text, **Font**, **Size**, line spacing, **Color**, **Bold**, **Italic**, **Align** and
  **Reveal** (letters appear one by one; animated, for a typewriter effect). Text layers work
  like other layers (transform, bones, masks, effects) and look the same in the player and
  exports. File format: optional `text` on vector layers (format 8 stays). ADR 0031.
- **Phoneme lip sync** in the Switch section, with the Preston Blair mouth set (AI, E, O, U, etc,
  FV, L, MBP, WQ, rest; similar names also match): **From text…** spreads typed English words
  over the spoken parts of the audio and keys the mouths; **Import file…** reads Papagayo /
  Moho `.dat` and Rhubarb `.tsv` / `.json` files. Missing mouths are replaced by similar ones.
  ADR 0032.

## [1.7.3] — 2026-11-05

### Changed

- The pivot now follows the drawing: after every drawing, paste, delete or point edit it moves
  to the middle of the layer's drawing (not only after the first shape), while the layer is not
  rotated or scaled. A pivot set by hand (Transform Layer or the Pivot fields) is kept;
  **Center pivot** goes back to following the drawing. File format: optional `customPivot`.

### Fixed

- Transform Layer on a straight horizontal line: the rotate handle sat on top of the pivot, so
  the pivot couldn't be dragged.

## [1.7.2] — 2026-11-05

### Changed

- A new layer's pivot moves to the middle of the first shape drawn on it (any drawing tool),
  instead of staying at the page center. This only happens while the layer is not rotated or
  scaled, so nothing moves on the page.
- Choosing a path in **Path → Follow** also centers the layer's pivot on its drawing.

### Added

- **Center pivot** in the layer settings moves the pivot to the middle of the layer's drawing;
  the layer stays where it is.

## [1.7.1] — 2026-11-05

### Fixed

- **Follow path:** the center of the layer's drawing now rides on the path. Before, the layer's
  pivot did, and since new layers have their pivot at the page center, a drawing elsewhere on
  the page ended up far from the path (often off the page).
- **Follow path:** a **Progress** typed on frame 0 was not kept and jumped back to 0%.

## [1.7.0] — 2026-11-05 · Bones

### Added

- **Switch by dial:** a switch layer can follow a bone's angle (**Driven by**, **Angle From° /
  To°**); the bone gets a dial. Its layers are chosen in list order.
- **Pin bones:** Alt+click with Add Bone adds a bone without length, drawn as a pin, to hold and
  move points on their own; **Pin bone** in the bone settings converts a bone.
- **Squash & stretch:** with the option on, changing a bone's length stretches its bound drawing
  along the bone; **Volume** keeps its area (thinner when stretched, fatter when squashed).
- **Animated bone parent:** choosing a **Parent** on a frame after 0 changes the parent from that
  frame on without the bone jumping (a hand picks up a ball).
- **Bone sets (Vitruvian bones):** bones get a **Set** name; the bone layer's **Active set** is
  keyed over time, only its bones work, and a switch layer with matching names follows.
- **Follow-through:** **Delay** (frames, %) makes a bone trail behind its parents' motion (hair,
  tails).
- File format: optional `driver` on switch layers, `pin`, `squash`, `set` and `delay` on bones,
  `activeSet` on bone layers and `animation.boneParents` (format 8 stays). ADR 0029, ADR 0030.

## [1.6.0] — 2026-11-05 · Library

### Added

- **Action clips:** **Insert clip** in the Actions section places the selected action on the
  timeline at the current frame (a new **Clips** row). Clips add the action on top of the
  animation, stay linked to it, can be moved by dragging and have **Repeat** and **Speed %**.
- **Insert copy** copies the action's keys into the animation at the current frame.
- **Pose library:** a bone layer's **Poses** section: **Save pose** keeps the bones' pose under a
  name; clicking a pose applies it on the current frame (one key per changed value).
- **Content library:** **Window → Toggle Library**. **Add layer** saves the active layer with its
  children, animation, brushes, textures and actions for use in all projects (stored in the
  browser, with a preview). Click an item to insert it; export and import `.karelib` files.
- File format: optional `clips` and `poses` on bone layers (format 8 stays). ADR 0027, ADR 0028.

## [1.5.0] — 2026-11-05 · Timing

### Added

- **Cycle** interpolation: from a Cycle key on, the frames before it repeat (set how many with
  **Back (frames)**). Loops without copying keys.
- **Noise** interpolation: a smooth random shake on top of the motion (**Amount**, **Every
  (frames)**); on the last key it goes on forever. The same every time it plays.
- **Layer time:** a collapsed **Time** section in layer settings with **Offset** (frames) and
  **Speed** (%). It applies to the layer and everything inside it; keys are written in the
  layer's own time and shown where they play.
- **Follow path:** a collapsed **Path** section in layer settings: the layer's pivot travels
  along a shape drawn on another layer. **Progress** (%) is animated with keys (timeline row
  **Path**); **Orient along path** turns the layer to face the way it goes.
- **Line exposure:** **Exposure Start % / End %** in the Shape section draw only part of a line;
  animate End from 0% to 100% to draw a line on. Works with brushes and varying widths; the fill
  is not affected.
- File format: optional `timing`, `followPath` on layers, `strokeStart` / `strokeEnd` in styles
  and the channels `path`, `strokeStart`, `strokeEnd` (format 8 stays). ADR 0025, ADR 0026.

### Fixed

- Typing a value in a number field and then clicking another frame no longer applies the value
  again at the new frame (an extra key was created there).

## [1.4.1] — 2026-11-04

### Added

- **Triangle (Z)** and **Polygon (Y)** tools next to Rectangle and Ellipse. With Polygon active,
  **Sides** in the side panel sets the number of corners (3–32).

### Changed

- With a group active, the side panel lists the vector layers inside it, so one click picks the
  layer whose shapes you want to edit; the hint also points to Transform Layer for moving the
  whole group.
- Timeline frame numbers are larger, darker and sit above the ticks, so they are easy to read.

## [1.4.0] — 2026-11-04 · Look

### Added

- **Masks:** a group's settings have **Mask with bottom layer**: the bottom layer's filled
  shapes decide where the other layers of the group show (a pupil inside the eye). The mask
  layer is hidden unless **Show mask** is on. Masks follow bones, warps and animation, and can
  be nested.
- **Patch layers:** turn on **Patch layer** for a vector layer to hide the seam where two parts
  meet. The patch shape isn't drawn; inside it, the fills of the layers below in the same group
  are drawn again without their lines.
- File format: optional `mask` on groups and `patch` on vector layers (format 8 stays; older
  versions show everything unmasked and the patch as a normal shape). ADR 0023.
- **Effects:** a collapsed **Effects** section in every layer's settings with **Blend** (Multiply,
  Screen, Overlay, Darken, Lighten, Add), **Shadow** (offset, softness, opacity, color), **Blur**
  and **Motion blur** (earlier frames drawn behind the layer, fading out). They look the same in
  the editor, the player and exports. File format: optional `blend` and `effects` on layers
  (format 8 stays). ADR 0024.

### Changed

- The renderer now draws along the layer tree (needed for masks and patch layers).
- A group's opacity now fades the group as one picture: overlapping children no longer show
  through each other.
- Side panel section headers use the same larger disclosure triangle as the Effects section.

### Known issues

- Safari without canvas filters draws **Blur** sharp.
- The active layer's settings come right below the layer list; Dials and Actions follow them.

## [1.3.0] — 2026-11-04 · Color and style

### Added

- **Animated colors and line width:** a shape's fill color, line color and line width now take
  keys like everything else: change them on a frame other than 0 (in the Color section or
  with Paint Bucket) and kare keys them. Colors blend between keys; **None** turns the fill or
  line off from that key on. The timeline shows **Fill color**, **Line color** and **Line
  width** rows, and Line width appears in the curve editor. The Color section and Paint
  Bucket's Alt+click show the colors of the current frame.
- **Wobble** (Shape section): points jitter a little every few frames, like a boiling
  hand-drawn line. Amount and Every (frames) set it; the result is the same on every play.
- **Gradient and texture fills:** the Fill box has **Solid · Linear · Radial · Texture** tabs
  for selected shapes. Edit gradient stops on a strip (click to add, drag to move, drag away to
  remove); import images as textures (saved in the project) and set their scale, angle and
  position (Move X / Y).
- **Gradient (U)** tool: drag across a shape to set its gradient's direction; drag the round
  ends to adjust; Shift for 15° steps.
- File format: optional `animation.shapes` style channels, `style.wobble`,
  `style.fillGradient`, `style.fillTexture` and document `textures` (format 8 stays; older
  versions show the stored solid colors and no wobble). ADR 0021, ADR 0022.

### Changed

- Number fields apply while you type or click their arrows, instead of only after Enter. A run of
  changes in one field is a single undo step. Fields where every in-between value would cause
  trouble (document duration and frame rate, key Scale %, action length, warp mesh size) still
  apply on Enter.

### Fixed

- **Save** keeps saving to the same file after the page is reloaded (Chrome, Edge): the file is
  remembered in the browser instead of asking for a location again.
- Pasting a layer no longer drops channel groups it didn't know about (such as style channels).
- The timing tests run on their own after the other tests, so a busy machine no longer makes
  them fail.

## [1.2.0] — 2026-11-04 · Points and snapping

### Added

- **Grid and snapping:** View → **Toggle Grid** (') shows a faint grid over the page and makes
  points snap to it: Add Point, Rectangle and Ellipse corners, Add Bone, and points dragged
  with Select, Move or Curve (the grabbed point lands on the grid, the rest follow). Transform
  Layer moves layers in grid steps. Hold Alt to place freely; **Toggle Snap to Grid**
  (Shift+') turns snapping off with the grid still visible. The spacing is set in Document
  Settings → Grid and saved in the browser (the file format does not change).
- **Weld (J):** drag a point onto another to join them: the two ends of a line close (and fill)
  the shape, the ends of two lines become one line. The point snaps onto the target as you
  get close.
- **Magnet (Q):** drag anywhere to pull nearby points along, less the farther away they are;
  **[** / **]** size the circle.
- **Simplify (K):** click a shape to remove points it doesn't need while keeping its look;
  hand-curved points and line ends are kept, and the remaining points keep their keys and
  widths. **[** / **]** set how strongly.

## [1.1.0] — 2026-11-04 · Lines

### Added

- **Variable line width:** a line can be thicker in some places and thinner in others. The new
  **Line Width (I)** tool thickens a point's line when you drag it right and thins it when you
  drag it left; selected points change together, and **]** / **[** turn on and size soft
  selection. Widths multiply the shape's Width and also scale brush stamps.
- **Pen pressure:** drawing with Pencil (P) using a pen or tablet sets the line width from the
  pressure. Mouse drawing is unchanged.
- **Blob (O):** paint filled shapes with a round brush; strokes that touch a shape of the same
  color without a line merge into it. **[** / **]** change the brush size.
- **Erase (X):** erase parts of shapes: filled areas are cut away and lines split where you
  erase.
- **Hide Edge (H)** and **Delete Edge (D):** click the line between two points to hide it
  (the fill stays) or delete it (a closed shape opens there).
- The toolbar has a new group for the look of lines: Line Width, Hide Edge and Delete Edge.
- File format: optional `width` on points and `hiddenEdges` on contours (format 8 stays; kare
  1.0 opens such files, showing the lines with one width and every edge). ADR 0019, ADR 0020.
- New dependency: polygon-clipping (MIT) for joining and cutting shapes.

## [1.0.0] — 2026-11-04 · Stable release

### Added

- **Files from every release open:** real sample projects written by v0.6, v0.8, v0.9, v0.10,
  v0.11, v0.12, v0.13 and v0.14 (one per file format version) are part of the tests. Each one
  opens, migrates, renders and saves again unchanged, with its bones, switch layers, audio,
  actions, brushes and warp intact.
- **Error report:** if kare runs into an unexpected error, a dialog explains what happened
  instead of leaving a blank page. **Copy error report** copies the kare version, your browser
  and the error (never your drawing) to the clipboard; nothing is sent anywhere. **Continue**
  keeps working when the interface is still fine, **Reload** restores your autosaved work.
- Corrupt files (empty, truncated, invalid JSON, wrong field types) always give a readable
  error; a fuzz test damages a sample file hundreds of times to check that kare never crashes
  and that anything it opens also renders.
- **User guide** in English (`docs/guide/`) and a generated **keyboard shortcut list**
  (`docs/shortcuts.md`, kept in sync with the app by a test).
- **Tutorial projects** in the Help menu: **Open Example: Bouncing Ball** (squash and stretch
  with layer keys), **Open Example: Waving Arm** (three bones, flexi-bound drawing) and the
  existing Head Turn.
- **Browser tests:** the basic workflow (draw, animate, save, reopen, export) runs
  automatically in Chromium, Firefox and WebKit with Playwright (`pnpm test:e2e`); see
  `docs/browser-support.md`.
- **License and privacy:** kare is open source under the MIT License (`LICENSE`);
  `PRIVACY.md` explains that nothing leaves your browser.
- Large-project performance guarantee: 1000 shapes with bones, actions and a warp resolve in
  ≤ 12 ms per frame (first measurement: median 9.7 ms).

### Changed

- **File format 8 is frozen** as the kare 1.0 format (ADR 0018): 1.x releases only add
  optional fields; anything older versions cannot ignore waits for 2.0.
- Accessibility: every control has an accessible name (checked by a browser test), keyboard
  focus is visible on all controls, white text on blue meets WCAG AA contrast in both themes,
  and animations are turned off when the system asks for reduced motion.
- The WebM export option is labeled "Video (WebM)": it uses VP9 and falls back to VP8.
- Exporting and importing brush images also work in browsers without OffscreenCanvas (older
  Safari): a hidden canvas is used instead.
- All documentation is now in English (developer docs, ADRs, changelog, README); kare uses
  English as its universal language, translations come later.

## [0.14.2] — 2026-11-04 · Simplified interface

### Changed

- The toolbar now has spacing and a faint line between tool groups: select and move;
  point, curve, pencil and paint bucket; rectangle and ellipse; layer transform and warp;
  bone tools.

### Removed

- The ready-made color palette in the Color section (colors are picked from the Fill and
  Stroke boxes).
- The description text in the Actions section (the New action button stays in place).
- The "Restored your previous work" text shown in the top bar on startup (the work is still
  restored).

## [0.14.1] — 2026-11-04 · Two-column toolbar

### Changed

- The toolbar on the left now has two columns instead of one. Related tools sit side by side:
  Select–Move, Add Point–Curve, Pencil–Paint Bucket, Rectangle–Ellipse, Transform Layer–Warp
  Mesh, Add Bone–Manipulate Bones, Bone Strength–Paint Weights.

## [0.14.0] — 2026-11-04 · Smart Warp

### Added

- **Warp layer** (Layers → + More ▸ **Warp**): wraps the active layer in a bendable 4×4-cell
  mesh that extends slightly beyond its bounds. Moving the mesh points smoothly bends all the
  drawings inside (including nested groups and bone layers); the warp does not break at cell
  boundaries, and outside the mesh it follows the edge without tearing.
- **Warp Mesh tool (G):** selects mesh points (click, Shift+click, box) and drags them; arrow
  keys nudge (Shift: 10 units), Ctrl+A selects all. Points get automatic keys like shape
  points and appear in the timeline and the curve editor.
- **Warping with a dial:** moving the mesh while editing an action writes to the action, so a
  bone (smart bone) drives the mesh. E.g. "Turn Right" (0° → 45°) and "Turn Left"
  (0° → −45°) actions turn the head left–center–right with a single dial.
- **Images are warped too:** image layers inside a warp layer are bent together with the mesh
  (the same in the editor, the player and export).
- **Warp panel** (when a warp layer is selected): the mesh's column and row count (1–32),
  **Fit to content** (fits the mesh to the drawings inside) and **Reset mesh** / **Reset
  selected** (returns the points to their rest positions on this frame). Rebuilding the mesh
  keeps the setup warp but deletes the mesh's keys (including those in actions); it asks
  first.
- **Soft selection:** in the Warp Mesh tool, `]` turns soft selection on and enlarges it, `[`
  shrinks it or turns it off. While on, the points around the selected points follow with a
  falloff by distance; the area of influence is shown on the canvas as a circle.
- **Example project:** Help → **Open Example: Head Turn**. A single dial (the "Head Turn"
  bone) turns the face left and right with two actions (Turn Right, Turn Left); on playback
  it looks right once and left once.
- File format 8 (migration 7 → 8). `core`: `WarpLayer`, `createWarpMesh`, `wrapInWarpLayer`,
  `setWarpPointPositions`, `resizeWarpMesh`, `fitWarpMesh`, `resetWarpPoints`,
  `warpField` / `warpAffine`, `layerPointIds`, `ResolvedImageLayer.mesh`; ADR 0017.
- Performance budget: 500 shapes inside a warp, `evaluate` 8 ms per frame (first measurement
  median ≈ 3.7 ms).

### Known limitations

- The warp moves the points of shapes (like Moho): a shape with few points is affected less
  by the points in the middle of the mesh. Detailed drawings and images bend smoothly.

## [0.13.1] — 2026-11-03 · Brush settings window

### Changed

- The brush is again chosen from the **Brush** list in the right panel; brush settings other
  than Width (spacing, jitter, taper, align to direction, tint, same on every frame) and the
  preview are now in the **Brush settings** window opened with the **Settings…** button next
  to it. Changes show in the preview and are applied as a single undo step with **Apply**;
  **Cancel** or Esc discards them; **Reset** returns to the brush's own settings. An imported
  brush's name and deletion are in this window too.
- **Import brush image…** is in this window as well. Settings… also opens on a plain stroke;
  in that case the window shows only making a brush from an image. The imported brush is
  selected immediately and its settings open in the window.

## [0.13.0] — 2026-11-03 · Brush engine

### Added

- **Brush from an image** (Color → **Import brush image…**): a brush is made from a PNG
  (with transparency is best), WebP, GIF or JPEG; if larger than 256 pixels it is scaled down
  keeping the aspect ratio. The brush is embedded in the project file (under `assets/` in the
  `.kare` package) and opens on another computer too. With tinting on, the dark and opaque
  parts of the image take the stroke color and the light and transparent parts are invisible
  (like Moho); when off, the image is stamped in its own colors.
- **Brush library:** the Brush list shows the built-ins and, under "In this project", the
  imported brushes. An imported brush can be renamed or deleted (strokes that use it revert to
  a plain stroke; undoable). A stroke that uses a brush not in the document is drawn plain and
  a warning appears in the panel.
- **Preview strip:** the selected brush and settings are shown on a small curve.
- The aspect ratio of non-square brush images is preserved.
- `core`: `createDocumentBrush`, `addBrush`, `updateBrush`, `deleteBrush`,
  `availableBrushes`, `findBrush`; `ResolvedScene.brushes`.

### Changed

- The Chalk brush is more distinct: rough edges and scuff marks along the stroke direction.

- **Brush strokes:** when a brush is chosen from the **Brush** list in the Color section, the
  stroke is drawn not as a plain line but with brush stamps placed along the stroke. It is
  applied to selected shapes and to newly drawn shapes; the fill does not change.
- **Built-in brushes:** Soft Round (soft edges), Pencil (grainy pencil), Ink (ink with
  tapering ends), Chalk (rough chalk), Dots (dotted).
- **Brush settings:** Spacing (percentage of the width), Jitter (angle, size, opacity,
  scatter), Taper (at start/end), Follow stroke direction (align to direction), Tint with
  stroke color (paint with the stroke color) and Same on every frame (when turned off, the
  stroke changes on every frame: a boiling line).
- The same shape always gives the same brush stroke (seeded randomness); the player and video
  export look the same. Brush strokes are tinted in onion skin too.
- `core`: `brushStamps`, `registerBrush`, `listBrushes`, `strokeBrush`, `seededRandom`;
  `render`: `createBrushImages`, `shapeStamps`, `drawStamps`. ADR 0016.

### Changed

- **File format 7:** optional `brush` in a shape's style, `brushes` in the document. When old
  files are opened, an empty brush list is added.
- Roadmap: v0.13 brush engine (an intermediate release); Smart Warp moved to v0.14.

## [0.12.0] — 2026-11-03 · Smart bones and actions

### Added

- **Actions panel:** lists the actions. **New action** opens a new action that makes the
  selected bone a smart bone and enters editing; **Edit** / **Done** enter and leave action
  editing mode. For the selected action, the smart bone, the angle range (**From° / To°**)
  and the length (**Length**) are set; the name changes by double-clicking.
- **Dials panel:** a slider for every bone that drives actions; turning it writes the bone's
  angle to the current frame (automatic key) and the actions play.
- While an action is being edited, the top of the canvas says which action is being edited;
  the timeline, key operations, curves and the duration field work with the action itself
  (the duration field changes the action's length). Audio and markers are not shown in the
  action.
- `tools`: `createEditingStore` (so panels can edit the action without extra code).
- **Actions (smart bones) core:** short pose animations in the document (`actions`). The angle
  of a bone (the driver, the "dial") determines which frame of the action is applied; the
  difference of the action's values on that frame from frame 0 is added on top of the main
  animation (additive). Actions can affect bones, points and layer properties; the
  differences of several actions are summed. The player and export show the actions.
- **Action editing mode** (editor): while an action is being edited, all tools write to the
  action's channels; the action opens at its frame 1, its frame 0 (the rest pose) is locked,
  and on exit the main animation's frame is restored.
- The action's contribution is not written to the main keys while editing with the tools
  (bone, point, layer).
- `core`: `addAction`, `updateAction`, `deleteAction`, `setActionDriver`, `actionView`,
  `commitActionView`, `activeActions`, `actionFrame`; `ResolvedVectorLayer.pointOffsets`.
  `tools`: `Editor.setEditingAction`, `document`, `execute`. ADR 0015.

### Changed

- **File format 6:** `actions` in the document. When old files are opened, an empty list is
  added.
- `ResolvedLayer.transform` and `ownOpacity` are the layer's own (action-free) values; the
  contribution of actions is in `matrix` and `opacity`.
- When a bone is deleted, its channels in actions are removed; the actions it drove are left
  without a driver.

## [0.11.0] — 2026-11-03 · Advanced rigging: flexi-binding and IK

### Added

- **IK target** (Bones panel → Constraints → **IK target**): the tip of the bone reaches the
  start of the target bone on every frame; the bone and its ancestors (**Bones**, default 2)
  rotate for this. With the target placed on the ground, the foot stays in place as the hip
  moves and the knee bends. A dashed line appears between the bone's tip and the target.
  Two-bone chains are solved exactly, longer chains with CCD; the solution does not jitter and
  the bones do not stretch. **Soften full stretch** smooths the sudden bending of a knee near
  full extension (the chain then does not fully straighten).
- **Angle limit** (**Limit angle**, Min° / Max°): the bone's angle relative to its parent
  stays within the range; it is applied in IK too.
- **Angle following** (**Follow**, Ratio): the bone rotates along with the selected bone as it
  rotates (in the opposite direction if Ratio is negative).
- **Manual IK:** in Manipulate Bones, **Ctrl+drag** extends the bone's tip to the cursor and
  the parent rotates too (a single undo step).
- A constrained bone's own value is shown in the panel; when the constraint gives another
  angle, this is written separately. The constraint's contribution is not written to keys.
- Nested bone layers: the inner skeleton is bound to a bone of the outer skeleton, and
  flexible drawings inside follow both (tested; ADR 0014).
- `core`: `poseBones`, `reachToward`, `boneChain`, `canTargetBone`, `clampBoneAngle`,
  `setBoneConstraints`; `ResolvedBone.ownValues`. ADR 0014.

- **Flexi-binding (flexi-bind):** a vector layer inside a skeleton is bound with **Flexible
  (bends)** in the Bones section; points are affected by nearby bones, weighted by distance,
  and the shape bends at the joint without breaking. Which bones bend the layer is chosen with
  checkboxes.
- **Bone area of influence** (`strength`): a **Strength** field in the Bones panel and the
  **Bone Strength (S)** tool. The tool shows the bones' areas of influence as translucent
  capsules; clicking and dragging a bone enlarges or shrinks the area (a single undo step).
- **Weight painting** (**Paint Weights (W)**): the selected bone's influence on points is
  increased with the brush (Alt: decreased). Points are colored by weight (blue: none, red:
  full). A bone is chosen by Ctrl+click or from the **Weights** list in the panel; `[` / `]`
  brush size. **Reset painted weights** deletes the painted weights.
- A bone of the skeleton can be selected while a drawing layer is active; the bone stays
  selected when switching between layers in the same skeleton.
- `core`: `flexiBindLayer`, `setPointWeights`, `clearPointWeights`, `autoWeights`,
  `blendDeforms`, `paintWeight`; `ResolvedVectorLayer.boneWeights`. ADR 0013.

### Changed

- **File format 5:** `strength` and optional `constraints` on bones, optional `flexiBindings`
  and `pointWeights` on the bone layer. When old files are opened, bones get an area of half
  their length.
- Rigidly binding a layer removes its flexi-binding (and vice versa); rigidly binding points
  deletes their painted weights, and painting removes their rigid bindings.

## [0.10.0] — 2026-11-03 · Curve editor and advanced interpolation

### Added

- **Curve editor** (**Curves** in the timeline): the active layer's channels are drawn as
  colored motion curves; the curves are sampled with the same computation playback uses (what
  you see in the editor = what you see in playback). Dragging a key vertically changes its
  value, horizontally its frame. The two handles of a selected key with Bezier interpolation
  can be dragged to shape the curve. The value axis scales to the visible curves and is
  labeled with a grid.
- **Channel filter:** in the Curves view, clicking the channel names on the left shows or
  hides curves (the channels of other layers can also be added by expanding with ▸). The
  position channels of points are two curves, X and Y.

- **New interpolation types:** Bezier (a two-handle curve like CSS `cubic-bezier`), Bounce
  (falling to the ground and bouncing), Elastic (oscillating like a spring), Back (overshooting
  the target and returning). They appear in the interpolation list in the timeline.
- **Per-key interpolation settings:** if the selected keys are of the same type, the type's
  settings (e.g. Amplitude and Period for Elastic, Overshoot for Back, handle coordinates for
  Bezier) are edited in the timeline.
- **Key scaling** ("Scale %"): the time between the selected keys is lengthened or shortened
  as a percentage relative to the first selected key (200: twice as slow, 50: twice as fast).
- **Ripple** button: while on, dragging a key also shifts the following keys in the same
  channel.
- `core`: `ease`, `cubicBezierEasing`, `scaleKeys`, `setKeysParams`, `ripple` for `moveKeys`;
  the interpolation registry takes parameters (`Interpolation.params`, `defaultParams`).

### Changed

- **File format 4:** optional `params` on keys. Old files are converted automatically when
  opened.
- When the interpolation type changes, the key's settings belonging to the old type are
  deleted.

## [0.9.0] — 2026-11-03 · Frame-by-frame animation, switch and audio

### Added

- **Audio** (File → Import Audio…): MP3, WAV, OGG, etc. are imported; they appear in the
  timeline as a waveform, can be dragged to change the start frame, muted or removed. During
  playback the picture follows the audio's clock (output latency is subtracted; see ADR 0011).
  If the audio is longer than the animation, extending the animation is suggested. On frame
  steps, that frame's sound plays briefly.
- **Markers** (Animation → Add Marker at Frame, Shift+M): labeled flags above the timeline;
  click: go to that frame, drag: move, double-click: edit label, note and frame. Alt+. /
  Alt+, goes to the next/previous marker.
- **Manual lip sync:** "Key from markers" in the switch panel puts the key of a mouth shape on
  every marker whose label equals that shape's name (e.g. AI, O, MBP).
- Audio and markers are saved in the `.kare` package (audio as a separate file under
  `assets/`).
- **Audio in video:** MP4 (AAC; Opus if unsupported) and WebM (Opus) exports include all the
  audio mixed together (start frames, volumes and mutes are applied). If the browser cannot
  encode audio, the video comes out silent and this is reported. GIF and PNG have no audio.
- **Audio in the player:** the preview player plays the audio in sync like the editor. Since
  browsers do not start audio without a user click, autoplay starts silent; pressing the play
  button continues with sound.
- **Audio level:** in the window that opens when clicking the audio track's name in the
  timeline: name, start frame, volume (0–100%), mute and remove.
- **Automatic lip sync from audio** ("Lip-sync from audio" in the switch panel): a mouth
  shape is chosen on every frame by the audio loudness; silent frames get the bottom (closed)
  shape, and as the sound gets louder, the shapes above (more open). Short flickers are
  suppressed (at least 2 frames). The switch's keys are refreshed on the frames where there is
  sound, and those outside are kept. It does not recognize syllables; for phoneme accuracy,
  use manual sync with markers ("Key from markers").

- **Switch layer** (Layers → + More → Switch): only one of its child layers is visible on each
  frame (mouth shapes, hand poses). Clicking a child layer in the Switch section of the right
  panel shows it from that frame on (the key is created automatically); double-clicking opens
  it for editing. A "Switch" row in the timeline.
- **Frame-by-frame drawing:** Animation → New Drawing at Frame (Shift+N) adds an empty drawing
  to the switch on that frame; Duplicate Drawing at Frame (Alt+Shift+N) starts with a copy of
  the visible drawing.
- **Onion skin** (Animation → Toggle Onion Skin, Shift+O; "Onion" and ± frames in the
  timeline): the active layer's earlier frames appear green and later frames gray and faded.
  Hidden during playback.
- **Animation menu:** playback, frame-by-frame and onion skin commands.

### Changed

- **Timeline layer tree:** instead of only the active layer, all layers are listed in the
  order of the layer panel with tree lines. ▸/▾ expands and collapses a layer's channel rows
  (position, angle, points, bones, switch) and the child layers of groups; a collapsed row
  summarizes the keys beneath it. Open rows are stored in the browser; the active layer is
  always visible and highlighted. Clicking a row selects the layer.
- **File format 3:** switch layer, `animation.switches`, audio tracks and markers. Old files
  are converted automatically when opened.
- Adding layers: "+ Vector" and a "+ More" menu for the other types (Group, Bone, Switch,
  Image).
- The file name and save status in the top bar moved to the right, next to the undo/redo
  buttons.

## [0.8.1] — 2026-11-03

### Added

- Frame 0 is the bones' setup pose (like in Moho): moving bones here does not move the bound
  shapes. When on the bone layer or a layer beneath it, a warning reminding of this appears at
  the top of the canvas and in the bone panel on frame 0.
- **Tree lines:** in the layer and bone lists, children are connected to their parents with
  lines (├, └).
- **Drag and drop in the bone list:** dropping a bone onto (the middle of) a bone makes it that
  bone's child; dropping above/below it makes it its sibling and changes the order. The bone
  stays in place in the rest pose; it cannot be moved into its own child bone. `core`:
  `moveBone`, `canMoveBone`.

## [0.8.0] — 2026-11-03 · Bone system

### Added

- **Binding to bones (rigid):** when a layer inside a skeleton is selected, in the
  "Bones · <skeleton>" section of the right panel the layer as a whole, or the selected
  points, can be bound to a bone; "Bind all points to nearest bones" binds every point to its
  nearest bone. Bound shapes move together with the bone. When a bone is deleted, its bindings
  are removed; when a skeleton is copied, it is copied with its bindings.
- Bound points can also be dragged in a rotated pose; they stay where they are dropped.
- While working with a layer beneath a skeleton, bones are shown faded for reference.
- **Bone layer** (Layers → + Bone): carries the skeleton and the child layers it will move;
  child layers are dragged and dropped like a group.
- **Add Bone tool (N):** bones are drawn by dragging. If a bone is selected, the new bone
  becomes its child and is selected; bones drawn in succession form a chain. Esc starts a new
  chain.
- **Manipulate Bones tool (M):** click a bone: select; drag: rotate around its start point
  (Shift: 15°); Alt+drag: length; drag from the round tip: move. Child bones rotate together
  (forward kinematics). Values are written to the current frame (automatic key).
- **Bone panel:** the bone tree, hide/show, rename by double-clicking; the selected bone's
  parent, color, position, angle, length and scale. When the parent changes or a bone is
  deleted, bones stay in place (in the rest pose).
- **Bone animation:** position, angle, length and scale channels; every animated bone is a
  row in the timeline. Add key puts a key on the selected bone (on all if none is selected).
- **Rectangle (R) and Ellipse (E) tools:** rectangles and ellipses by dragging; Shift:
  square/circle, Alt: from center. The shape is created with the current colors and its points
  come selected.
- **Collapsible panel sections:** clicking the Color, Layers, layer settings, Bones, Shape and
  Points headings collapses/expands them; the state is stored in the browser.
- `core`: `Bone`, `BoneLayer`, forward kinematics (`solveBones`, `boneLocalMatrix`), bone
  commands (`addBone`, `deleteBone`, `updateBone`, `reparentBone`, `setBoneValues`).

### Changed

- **File format 2:** bone layer and `animation.bones`. Old files and the saved work in the
  browser are converted automatically when opened.
- The automatic save in the browser is also validated and migrated to the current format like
  opening a file.
- Layer buttons on a single row.

## [0.7.1] — 2026-11-03

### Changed

- The project name is in the middle of the top bar, separate from the menus.
- The right panel extends to the very bottom of the window; the timeline ends where the panel
  ends.

## [0.7.0] — 2026-11-03

### Added

- **Command palette (Ctrl+Space):** search for commands by name and run them; ↑/↓, Enter,
  Esc.
- **Customizable shortcuts** (Help → Keyboard Shortcuts…, Ctrl+/): all commands are listed by
  category; new key combinations are assigned, conflicts are warned about, and shortcuts are
  reset to defaults one by one or all at once. Stored in the browser.
- **Menus:** Edit, View, Window, Help. Menus, the palette and shortcuts are generated from a
  single action list (ADR 0008).
- **Copy / cut / paste / duplicate** (Ctrl+C / X / V / D): the selected shapes, or the active
  layer (with its child layers and animation) if there is no selection. Shapes are pasted
  offset into the active layer, layers above the active layer. Keys can still be copied in
  the timeline.
- **History panel** (Window → Toggle History, Ctrl+H): the operations done and those that can
  be redone; clicking an operation returns to just after it.
- **Panel layout:** the side panel and the timeline are resized by dragging their edges (or
  with arrow keys when focused) and hidden from the Window menu; the layout is stored, Reset
  Layout returns to the default.
- **Light theme:** follows the operating system's preference by default; changed from the View
  menu.
- **First-run tour:** on first launch, it has you make a bouncing ball while introducing the
  interface; reopened with Help → Show Tour.
- **Performance budget:** an automatic measurement test for 500 shapes, the View → Show
  Performance Stats indicator and `docs/performance.md`.
- `core`: `copyShapes`, `copyLayer`, `pasteShapes`, `pasteLayer`, `deleteShapes`.
- `tools`: `createEditor` option `shortcuts`; `selectAll`, `deleteSelection`,
  `setSelection`, `clearSelection`.

### Changed

- Shortcuts are now managed by the app; the editor handles only tool-specific keys (arrow
  keys, Esc in the Pencil). Fit (Shift+1) became an action.
- Holding Ctrl+Space no longer switches to canvas pan mode.

## [0.6.1] — 2026-10-30

### Added

- **Pencil tool (P):** freehand drawing. The mouse path is simplified (Ramer–Douglas–Peucker,
  2.5 pixels tolerance on screen) and automatically turned into a curve with smooth handles.
  A drawing that returns to the start is closed and painted with the current fill. Every
  drawing is a single undo step; Esc cancels.
- **Menu bar:** the File menu (New, Open, Save, Save As, Export, Preview) and its shortcuts.
  Navigable with the keyboard (↑/↓/←/→, Enter, Esc). Ready for the Edit, Window and Help
  menus.
- **Color picker:** opens when clicking the Fill and Stroke swatches; a saturation/brightness
  area, a hue bar, the hex code at the bottom and "None". While dragging the color is applied
  live, and one drag is a single undo step.
- **Document settings** (File → Document Settings…): name, width, height, frame rate and
  duration are edited; the number of layers, shapes, points and keys is shown. Applied as a
  single undo step.
- `geometry`: `simplifyPolyline`, `polylineLength`.

### Changed

- **The interface became English:** menus, panels, tool names and tooltips, operation names in
  the undo history, interpolation types, file-opening error messages, the player. The new
  document's name is "Untitled project", the first layer "Layer 1".
- **Layer settings were gathered into rows:** Opacity, Move (X, Y), Scale (X, Y), Pivot
  (X, Y), Angle; the title is "<layer name> settings".
- The undo / redo buttons became icons.
- Right panel order: Color at the top, below it Layers and layer properties. Fill and Stroke
  on the same row, with a color swatch instead of a hex code; the ready-made colors in a
  single row of 8 colors. The document info was removed from the panel (moved to the Document
  Settings window).
- The editor's style operation takes an optional `transaction`.
- A divider line between right panel sections; the layer list is on a light background and
  scrolls within itself after 10 rows. The layer settings title is "<layer name> settings" and
  sits right below the list, without a line.
- The tool description was removed from the panel; it is shown in the tooltip of the icon in
  the toolbar.

## [0.6.0] — 2026-10-30 · Alpha 1

### Added

- **Save / Open:** a `.kare` package (zip: `project.json` + images in `assets/`) and plain
  `.json`. In Chrome/Edge it saves over the same file (Ctrl+S); in other browsers it is
  downloaded. Ctrl+O open, Ctrl+Shift+S save as. The top bar shows the file name and an
  unsaved-changes marker (•).
- **New `io` package (no DOM):** validation with the file format v1 schema (zod), ID
  uniqueness check, version migration infrastructure, preservation of unknown fields. A
  corrupted file does not crash; an error message says where it is corrupted.
- **Export (Ctrl+E):** MP4 (H.264) and WebM (VP9/VP8) — frame by frame with WebCodecs,
  timestamps from the frame number; GIF; PNG sequence (.zip, optional transparent
  background); project JSON. Size 100% / 50% / 25%, a progress bar and cancel.
- **Read-only player** (`/player.html`): works without the editor and React; plays the last
  work, the file given with `?src=` or a file dropped onto it; can be embedded with an
  iframe. The "Preview" button in the editor opens it in a new tab.
- **Installable app (PWA):** in Chrome/Edge it runs in a separate window with "Install";
  `.kare` files are associated with the app (double-clicking opens them in kare; the icon is
  the kare logo). The stable build runs with `pnpm app` (port 4173) and opens even when the
  server is off thanks to the service worker. The service worker is off on the development
  server.
- `render`: `mode: "output"` (only the document area, cropped) and `prepare`, which loads
  images before drawing.
- `core`: `DocumentStore.reset` (history is cleared when a file is opened), `updateMeta`.

### Changed

- When a file is opened, the editor adjusts the active layer and the current frame to the new
  document.

## [0.5.0] — 2026-10-30

### Added

- **Animation channels:** a layer's position, angle, scale and opacity and the positions of
  shape points can be animated with keyframes.
- **Auto key:** changing something on a frame other than 0 creates a key on that frame (the
  old value is also keyed on frame 0). A property that has a channel is written to a key on
  every frame.
- **Interpolation types:** linear, ease, ease in, ease out, step. Interpolations are in a
  registry (`registerInterpolation`); new ones can be added without touching the core.
- **Timeline panel:** a frame ruler and playhead (click/drag), play/pause, loop, frame
  forward/back, FPS and duration settings. The active layer's rows: All, each animated
  property, Points. Key selection (multiple with Shift), moving by dragging (a single undo
  step), delete, copy/paste (Ctrl+C / Ctrl+V), changing the interpolation type, "Add key".
- **Shortcuts:** Enter play/pause, `,` / `.` previous/next frame, Home / End.
- **Layer properties** show the values on the current frame and write to that frame; animated
  fields are shown with a ◆ (key on this frame) or ◇ mark.
- **Temporary automatic save:** the work is saved to the browser (IndexedDB) and restored when
  the page is refreshed; the "New" button starts over. Saving to a file will come in v0.6.

### Changed

- `evaluate(doc, frame)` produces values by frame; resolved layers also carry the transform
  (`transform`) on this frame and their own opacity (`ownOpacity`).
- Tools read positions from the current frame's (animated) values and write to the current
  frame. `updatePoints` now changes only the given fields (the Curve tool does not write
  position).
- Deleting points and layers also deletes their channels.

### Known limitations

- Handles and styles are not animated; they are the same on every frame.
- An animated layer's pivot cannot be moved (set the pivot first, then animate).
- A point added on a frame other than 0 is added as non-animated (fixed).

## [0.4.0] — 2026-10-30

### Added

- **Layer types:** vector, group (can be nested) and image (PNG/JPG import; centered to fit
  the document).
- **Layer panel:** add, delete, rename by double-clicking, reorder and move into a group by
  drag and drop, expand/collapse a group, visibility and lock buttons. A new layer is added
  above the active layer.
- **Layer properties:** an opacity slider (a drag is a single undo step), X, Y, angle, scale
  and pivot fields, "Reset transform".
- **Transform Layer tool (L):** drag: move; corner: scale around the pivot; the top handle:
  rotate (Shift: 15° steps); move the pivot (the layer's appearance does not change). In
  groups it transforms the child layers together.
- `core`: layer tree helpers, the layer transform matrix and world matrix, layer commands
  (`addLayer`, `deleteLayer`, `updateLayer`, `moveLayer`), bounding box computation.
- `render`: layer transforms and opacity, image layers (via `createImageBitmap`).
- App logo: the tab icon (favicon), the Apple touch icon and the logo in the top bar.

### Changed

- Tools work in the active layer's own coordinates; the editor converts events from world
  coordinates and converts the editor layer (points, handles, selection box) back to the
  world. The click tolerance stays constant on screen.
- Layers inside a hidden or locked group cannot be edited.
- `ResolvedScene.layers` now gives the layer tree flattened, with each layer's world matrix
  and combined opacity. `Overlay.selectionRect` → `selectionPolygon`.
- The pivot of the new document and of new layers is at the document center.

### Known limitations

- Group opacity is applied by multiplying into the child layers; with overlapping child
  layers it looks slightly different from true group opacity.
- Images are stored in the document as data URLs; they will move into the project package in
  v0.6.

## [0.3.0] — 2026-10-30

### Added

- **Bezier curves:** every point has two handles and a mode — corner (independent), smooth
  (same direction), symmetric, auto (computed from the neighbors).
- **Curve tool (C):** show and drag the handles of the selected points; Alt splits the
  handles, and Alt-dragging from a point pulls a handle out of a handleless point.
- **Paint Bucket (B):** click inside for fill, click a line (or Shift) for stroke color;
  Alt+click picks a color.
- **Style:** per-shape fill, stroke color, stroke width and fill rule. A closed shape is
  painted with the current fill color.
- **Shapes with holes:** a shape can consist of multiple contours; "Combine" turns nested
  shapes into one shape and punches holes according to the fill rule.
- **Panel:** color pickers, a "none" option, width, a 16-color palette (click: fill,
  Shift+click: stroke), ordering (bring to front / forward / backward / send to back), fill
  rule, Smooth and Sharpen.
- `geometry`: cubic bezier (value, split, length, nearest point, flattening), winding number
  and an inside test according to the fill rule.
- `core`: `splitSegment` (adding a point to a line keeps the curve's shape), `updatePoints`,
  `setShapeStyle`, `reorderShapes`, `combineShapes`, automatic handles resolved in
  `evaluate`, fill hit-testing.

### Changed

- Shape model: `Shape.contours[]` and `Shape.style` instead of `Shape.points/closed`; `mode`,
  `handleIn`, `handleOut` on points. `setShapeClosed` → `setContourClosed`.
- Select tool: clicking without moving on a point in a multiple selection reduces the
  selection to that point.
- Hit-testing takes curves and fill into account; `HitResult` now includes `contourId` and a
  `fill` kind was added.

## [0.2.0] — 2026-10-30

### Added

- Vector drawing foundations: shapes (ordered points, open/closed), a default "Layer 1" in a
  new document.
- New `tools` package: a tool registry, a browser-independent editor (selection, active tool,
  highlight), and the tools:
  - **Select (V):** click, add/remove with Shift, box selection, moving by dragging the
    selection or a line.
  - **Add Point (A):** drawing by successive clicks, a preview line, inserting by clicking on
    a line, closing the shape by clicking the first point, add+drag as a single undo step.
  - **Move (T):** moving the selection by dragging from anywhere.
- Shortcuts: Delete/Backspace (delete), Esc (clear selection / finish drawing), Ctrl+A (select
  all), arrow keys (1 unit, 10 with Shift).
- `core`: vector commands (`addShape`, `insertPoint`, `setPointPositions`, `deletePoints`,
  `setShapeClosed`), hit-testing (points and lines, constant on-screen tolerance), the
  `Overlay` type.
- `geometry`: `Rect`, `Segment`, projection onto a line segment.
- `render`: shape drawing and the editor layer (handles, highlight, preview, selection box).

### Changed

- `Renderer.render` takes an optional `overlay`; `hitTest` takes a tolerance parameter.
  `HitResult` and `Rect` moved to the `core` and `geometry` packages respectively.

## [0.1.0] — 2026-10-30

### Added

- pnpm monorepo: `core`, `geometry`, `render`, `app` packages; TypeScript strict, ESLint,
  Prettier, Vitest, GitHub Actions CI.
- `core`: a document model with IDs, the `Command` interface, undo/redo history with
  transaction support, `createDocumentStore`, a sample `renameDocument` command, `evaluate`.
- `geometry`: `Vec2` and `Mat2D` (multiplication, inversion, point transformation).
- `render`: the `Renderer` interface, the Canvas2D renderer, the viewport (pan, zoom around the
  cursor, fit, resizing).
- `app`: the top bar (document name, undo/redo), toolbar and right panel placeholders, the
  canvas (pan with middle button or Space+drag, zoom with the wheel, fit with Shift+1).
