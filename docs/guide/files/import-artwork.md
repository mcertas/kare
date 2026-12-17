# Import artwork

Bring drawings, pictures and footage made elsewhere into your project: vector drawings as editable
shapes, pictures as image layers, and image sequences and videos as frames to draw over.

## Import a picture

Choose **File → Import → Image…** (or **More layer types → Image…** under the layer list) and pick a PNG or JPG. It becomes an image
layer, centered to fit the page, for a background or a reference.

## Import an SVG drawing

**File → Import → SVG Drawing…** brings a vector drawing from Illustrator, Inkscape, Affinity or any other
program in as editable shapes.

<img src="../images/files-svg.png" alt="An SVG drawing imported as a group with a layer for each part" width="1400">

- The drawing arrives as a group named after the file, above the active layer. Each top-level group
  of the SVG (in Inkscape, each layer) becomes its own vector layer, so the parts can be bound to
  bones or animated separately.
- A drawing larger than the page is scaled down to fit and centered.
- Paths, rectangles, circles, ellipses, lines and polygons become shapes with editable points. Fill
  and line colors, line width, the fill rule, transforms and gradients are kept.
- Not imported (kare tells you): text (convert it to paths first), embedded images, reused elements,
  clipping paths, masks, and the transparency of single shapes.

The import is one undo step.

## Import a Photoshop file

See [Import PSD files](import-psd.md). Layered PSD files keep their layers, and with tags in the
layer names, kare even builds the bones for you.

## Import an image sequence

To clean up a rough animation made elsewhere (on paper, in another program), bring its frames in as
one layer and draw over them.

1. Choose **File → Import → Image Sequence…** and select all the frames at once (PNG or JPG). They are
   put in order by the numbers in their names (`walk_2` before `walk_10`).
2. Set **Start at frame**, how many frames **Each image** stays (1 = on ones, 2 = on twos…), and
   whether it is **Reference only**.
3. Click **Import**.

<img src="../images/files-sequence.png" alt="The Import image sequence window" width="440">

kare adds one raster layer, named after the files, with one drawing per image. If the sequence is
longer than the document, the document gets longer.

**Reference only** makes it a guide layer: it shows faintly while you work and is never exported. Add
a layer above it and draw the clean lines there; onion skin and **Shift+,** / **Shift+.** flip
through the rough drawings too.

## Import a video

To draw over live action (rotoscoping) or study a reference clip, bring a video's frames in the same
way.

1. Choose **File → Import → Video…** and pick a video the browser can play: MP4 (H.264) or WebM,
   including screen recordings.
2. Choose the part to use (**From** and **To**, in seconds), whether to **Take** every frame or every
   2nd, 3rd or 4th, **Start at frame**, **Half size** and **Reference only**.
3. Click **Import**.

It then works like an imported image sequence. The frames are stored as JPEG to keep the file small;
at most 1000 frames are imported at once, so import a long clip in parts. If the video can't be read,
convert it to MP4 (H.264).

## Import sounds and brushes

- Sounds: see [Sound](../frame-by-frame/audio.md).
- Photoshop and Procreate brushes: see
  [Brush library and import](../drawing/brush-library-and-import.md).

## Related

- [Import PSD files](import-psd.md)
- [Raster painting](../drawing/raster-painting.md)

<!-- nav -->

---

[← Save and open projects](save-and-open.md) · [Contents](../README.md) · [Import PSD files →](import-psd.md)

<!-- /nav -->
