# Switch layers and audio

## Switch layers

A **switch layer** shows only one of its child layers at a time. Use it for things that swap
rather than move: mouth shapes, hand poses, eyes open and closed, or hand-drawn frame-by-frame
animation.

1. Under the layer list, choose **More layer types (+ ▾) → Switch layer**.
2. Drag layers into the switch layer, or add new drawings (see below).
3. The **Switch · _name_** section lists the child layers. The one shown on the current frame
   is marked ●.
4. Go to a frame and click a child layer in that list: it is shown from this frame on. A key is
   created automatically.
5. Double-click a child layer in the list to open it for editing.

Switch keys appear in a "Switch" row in the timeline. They always jump from one drawing to the
next (there is no in-between).

## Driving a switch with a bone

A switch layer can follow a bone's angle instead of keys: in the switch's section, choose the
bone in **Driven by** and set **Angle From° / To°**. Turning the bone from the first angle to
the second goes through the switch's layers from the top of the list to the bottom (for
example mouth shapes A, E, O on one dial). The bone gets a slider in the **Dials** section.
While a switch is driven, clicking its layers does not key it; choose **None (keys)** to go
back to keys.

## Skins

Open **Help → Open Example: Dress Up** to try it: select the Character layer and click Casual,
Party or Plain in its **Skins** section.

A skin dresses a character in a set of drawings: another outfit, a hat or no hat, the back of
the head. The animation stays the same; only the drawings change. Skins live on a bone layer or
a group (the character), and each one remembers which drawing every switch layer inside shows.

1. Put each part that changes in a switch layer inside the character (for example **Shirt**
   with a blue and a red drawing).
2. Select the character's bone or group layer. In the **Skins** section, click **New skin**:
   it remembers the drawings the switch layers show now.
3. Click **New skin** again for the second skin. Then pick the other drawings in the **Switch**
   section of each switch layer: while a skin is worn, clicking a drawing changes the skin, not
   the switch's keys.
4. Click a skin in the list to wear it, or **None** to take it off. Double-click a skin to
   rename it; × deletes it.

A switch a skin controls says so (**Controlled by the skin …**) and ignores its own keys, its
bone and its bone set. **Remove from skins** lets it follow its keys again, for example a mouth
that is lip-synced. A switch added later joins the skins with **Add to skins**. Which skin is
worn is not animated: it is the same for the whole animation. In **File → Export**, **Skins**
renders the character in another skin, or **Each skin** exports one file per skin.

## Frame-by-frame drawing

Open **Help → Open Example: Candle Flame** to see a finished one: the Flame switch layer holds
12 drawings, each shown for 2 frames.

1. Add a switch layer and select it.
2. Go to the frame where the drawing should start and press **Shift+N** (**Animation → New
   Drawing at Frame**, or **New drawing** in the Switch section). An empty drawing is added and
   shown from this frame on.
3. Draw it.
4. Go a few frames further and repeat. To start from a copy of the drawing you see, press
   **Alt+Shift+N** (**Duplicate Drawing at Frame**, or **Duplicate drawing**) instead.
5. Turn on onion skin with **Shift+O** to see the neighboring drawings faintly: earlier frames
   in green, later ones in gray. The **±2 ▾** button next to the onion button in the timeline
   sets how many; choose **Drawings** there to count drawings instead of frames (see
   [Onion skin](animation/onion-skin.md)).
6. Flip between drawings like on a light table: **Shift+,** goes to the previous drawing and
   **Shift+.** to the next one (**Animation → Previous Drawing / Next Drawing**, or the two
   sheet buttons next to the onion skin settings). Hold the key or button to look at that
   drawing; when you let go, you are back on your frame. A quick press stays there.

These commands work when the active layer is a switch layer or a layer inside one.

### Auto-color

Color the first drawing with the **Paint Bucket** (B), then let kare carry the colors to the
next drawings, as TVPaint's and CACANi's coloring tools do:

- **Animation → Auto-Color from Previous Drawing** fills the empty areas of the drawing you see
  with the fills of the drawing before it.
- **Animation → Auto-Color Following Drawings** does it for every drawing after this one, in
  order: each takes the colors of the one before (just colored). It is one undo step.

Each enclosed area of the new drawing takes the color of the fill that covers most of it in the
previous drawing. If the whole drawing has moved (a character walking across the page), kare first finds how far
it moved and lines the two drawings up. A part that turns or grows on its own (a swinging arm,
a ball coming closer) barely overlaps its old place; such an area is matched by its shape,
size and position instead, to the painted area of the previous drawing it most resembles, as
long as one clearly does. Big changes of shape can still mix up colors, and a new area that
looks like a painted one can take its color; fix those with the bucket. Areas that are
already painted are left alone, so you can fix a wrong color with the bucket and run it again
for the rest. A new area with no counterpart (a hand that appears) stays empty. The bucket's
**Close gaps** setting decides how wide a gap in the lines still closes an area. Fills are the bucket's
own shapes (filled, no line); gradient and texture fills are copied too.

**Raster drawings** (a raster layer with several drawings) work the same way: color the first
drawing with the bucket, then use the same two commands. Lines are told apart from fills by
their color: the colors that run along the empty paper are taken as ink, the other solid colors
of the previous drawing as paint. The paper may be transparent or a solid color (scanned
drawings on white). A full-HD drawing takes about a quarter of a second.

## Audio

1. Choose **File → Import Audio…** and pick a sound file (MP3, WAV, OGG and other formats your
   browser can play).
2. The audio appears as a waveform row in the timeline. If it is longer than the animation,
   kare offers to make the animation that long.
3. Drag the waveform left or right to change the frame where it starts.

While you work:

- Playback follows the audio, so picture and sound stay in sync.
- Stepping with `,` and `.` plays a short bit of that frame's sound, which makes it easy to
  find syllables.
- The buttons next to the track mute it or remove it. Click the track's name to open its
  settings: **Name**, **Start frame**, **Volume** and mute.

You can import more than one audio track. Exported MP4 and WebM videos include all of them
mixed together; GIF and PNG have no sound.

## Lip sync

Open **Help → Open Example: Talking Head** to see a finished one: a Mouth switch layer with all
10 mouth shapes, keyed from text.

First, put the mouth shapes into a switch layer, one drawing per shape. For the ways that use
sounds (phonemes), name the layers after the **Preston Blair** mouth set, as in Moho and
Papagayo: **AI**, **E**, **O**, **U**, **etc**, **FV**, **L**, **MBP**, **WQ** and **rest**
(upper or lower case does not matter; "closed" and "silence" also work). A missing shape is
replaced by a similar one, and kare tells you which ones were missing.

### From markers (accurate)

1. Name the mouth layers after the sounds, for example "AI", "E", "O", "MBP" and "rest".
2. Step through the audio with `,` and `.`. Where a sound starts, press **Shift+M** to add a
   marker.
3. Double-click each marker and set its **Label** to the name of the mouth shape.
4. Select the switch layer and click **Key from markers** in the Switch section. Every marker
   whose label matches a layer name in the switch shows that layer from its frame.

### From text (phonemes)

1. Select the switch layer and click **From text…** in the Switch section.
2. Type what is said, in English, and click **Lip-sync with** _the audio track_.
3. kare finds the spoken parts of the audio, spreads the words over them and turns each word
   into mouth shapes (by spelling rules, so it is close but not perfect); silences get
   **rest**. Without audio, the shapes start at the current frame, evenly spaced.

Fix single mouths afterwards by moving or changing their keys in the timeline.

### From a lip-sync file (most accurate)

Programs like **Papagayo** (export for Moho, `.dat`) and **Rhubarb Lip Sync** (`.tsv` or
`.json`) time the mouth shapes from the audio for you. Click **Import file…** in the Switch
section and choose the file: the shapes are keyed from where the audio starts (frame 0
without audio). Rhubarb's letters A–H and X are turned into the Preston Blair set.

The text and file ways replace the switch's keys only between their first and last mouth.

### From the audio's loudness (quick)

1. Order the mouth shapes from closed to open, **bottom to top**, in the switch layer. The
   bottom one is used for silence.
2. Select the switch layer and click **Lip-sync from audio** in the Switch section. With more
   than one audio track, first choose the track in the list next to it.
3. kare picks a mouth shape on every frame from how loud the sound is: quiet frames get the
   bottom shape, louder frames get shapes further up. Very short flickers are smoothed out.

Lip-sync from audio replaces the switch's keys only where the audio plays; keys outside it are
kept. It follows loudness, not actual syllables, so for exact mouth shapes use markers.

<!-- nav -->

---

[← Smart Warp](rigging/smart-warp.md) · [Contents](README.md) · [Files and export →](files-and-export.md)

<!-- /nav -->
