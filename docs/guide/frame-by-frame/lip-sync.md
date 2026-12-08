# Lip sync

Lip sync makes a character's mouth move with what it says. In kare the mouth shapes are drawings in a
switch layer, and kare can key them for you — from markers, from text, from a lip-sync file or from
the sound's loudness.

> **Tip:** Open **Help → Open Example: Talking Head**: its **Mouth** switch layer holds all 10 mouth
> shapes, keyed from text.

## Prepare the mouth shapes

Put the mouth shapes into a switch layer, one drawing per shape. For the ways that use sounds, name
the layers after the **Preston Blair** mouth set: **AI**, **E**, **O**, **U**, **etc**, **FV**,
**L**, **MBP**, **WQ** and **rest**. Upper or lower case doesn't matter; "closed" and "silence" also
work. A missing shape is replaced by a similar one, and kare tells you which ones were missing.

## Key from text

1. Import the sound (see [Sound](audio.md)).
2. Select the switch layer and click **From text…** in the Switch section.
3. Type what is said, in English, and click **Lip-sync with** _the sound_.

<img src="../images/fbf-from-text.png" alt="Typing the spoken text for lip sync in the Switch section" width="291">

kare finds the spoken parts of the sound, spreads the words over them and turns each word into mouth
shapes; silences get **rest**. The result is close but not perfect, because it follows spelling
rules. Without a sound, the shapes start at the current frame, evenly spaced.

## Key from markers (accurate)

1. Step through the sound with **,** and **.**. Where a sound starts, press **Shift+M** to add a
   marker.
2. Set each marker's **Label** to the name of the mouth shape, for example `AI` or `MBP`.
3. Select the switch layer and click **Key from markers**. Every marker whose label matches a layer
   name shows that layer from its frame.

## Key from a lip-sync file (most accurate)

Programs like **Papagayo** (export for Moho, `.dat`) and **Rhubarb Lip Sync** (`.tsv` or `.json`)
time the mouth shapes from the sound for you. Click **Import file…** in the Switch section and choose
the file. The shapes are keyed from where the sound starts. Rhubarb's letters A–H and X are turned
into the Preston Blair set.

The text and file ways replace the switch's keys only between their first and last mouth.

## Key from loudness (quick)

1. Order the mouth shapes from closed to open, **bottom to top**, in the switch layer. The bottom one
   is used for silence.
2. Select the switch layer and click **Lip-sync from audio**. With more than one sound, first choose
   the track in the list next to it.

kare picks a mouth shape on every frame from how loud the sound is. It follows loudness, not
syllables, so for exact mouth shapes use markers or a file. Keys outside the sound are kept.

## Fix single mouths

After any of these, move or change single keys in the **Switch** row of the timeline, or click
another mouth shape in the Switch section on a frame.

## Related

- [Switch layers](switch-layers.md)
- [Sound](audio.md)

<!-- nav -->

---

[← Sound](audio.md) · [Contents](../README.md) · [Save and open projects →](../files/save-and-open.md)

<!-- /nav -->
