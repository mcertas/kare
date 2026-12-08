# Text, notes and guide layers

**Text layers** add titles, captions and speech to your animation. **Notes** and **guide layers**
are for you while you work: they show in the editor but never in exports.

## Add text

1. Pick the **Text** tool (**F**).
2. Click on the canvas where the text should start. A text layer is added above the active layer,
   and a typing box opens below it with the word "Text" selected.
3. Type. The text on the canvas changes as you type.
4. Press **Enter** or **Esc**, or click elsewhere on the canvas, to finish. **Shift+Enter**
   starts a new line.

<img src="../images/lay-text.png" alt="Typing a text on the canvas; the Text section in the side panel" width="1400">

To change a text later, click it with the Text tool.

## Format text

The text layer's **Text** section in the side panel has:

- the text itself (**Enter** starts a new line);
- **Font** — common fonts found on most computers;
- **Size** and **Lines ×** (line spacing);
- **Color**, **Bold**, **Italic** and **Align** (left, center or right of the point you
  clicked);
- **Reveal** — how much of the text shows, letter by letter.

### Make a typewriter effect

1. On the first frame, set **Reveal** to `0`.
2. On a later frame, set **Reveal** to `100`.

The letters appear one by one between the two keys. The keys are in the **Reveal** row of the
timeline.

### Move text

Click a text with **Select** (**V**) to select it, then drag it; or drag anywhere with **Move**
(**T**). A text layer moves, turns, scales and fades like any layer, and can be bound to a bone,
masked and given effects.

> **Note:** The font is saved by name only. On a computer without that font, the browser uses a
> similar one.

## Leave a note

A note is a sticky note on the canvas: a reminder for yourself ("fix the arm at frame 40") or a
comment for someone you share the project with.

1. Under the layer list, choose **More layer types → Note**. A note appears in the middle of the
   page, with its text selected in the **Note** section.
2. Type the note.
3. Set its **Width** (the text wraps to it), the text **Size** and the paper **Color**.

<img src="../images/lay-note.png" alt="A yellow note on the canvas and its Note section" width="1400">

Move a note by dragging it with **Select**, or anywhere with **Move** on the note layer. Notes are
not animated, and they are never drawn in exports, the player or library pictures.

## Use guide layers

A guide layer holds drawings you need while working but not in the finished animation: a rough
sketch to trace over, a reference pose, a horizon line or a safe-area frame.

- Choose **More layer types → Guide layer** for a new one, or tick **Guide (editor only)** in any
  layer's settings to turn it (or a whole group) into a guide.
- Guides show faded while you edit, and are marked with a dashed icon in the layer list.
- They are never drawn in exports, web pages, Lottie files, the preview player, library pictures
  or onion skins.

> **Tip:** Lock a guide layer (padlock) if you only want to trace over it.

## Related

- [Layers basics](layers-basics.md)
- [Visibility, lock and layer comps](visibility-and-comps.md)

<!-- nav -->

---

[← Groups, masks and patches](groups-masks-patches.md) · [Contents](../README.md) · [Symbols →](symbols.md)

<!-- /nav -->
