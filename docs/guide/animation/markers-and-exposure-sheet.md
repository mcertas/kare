# Markers and the exposure sheet

**Markers** are labeled flags above the frames for timing notes, dialogue and lip sync. The
**exposure sheet** shows the whole animation as a classic X-sheet table that you can print for the
team.

## Add a marker

1. Go to the frame you want to mark.
2. Press **Shift+M** (**Animation → Add Marker at Frame**). The **Marker** window opens.
3. Type a **Label** and, if you like, a **Note**, then click **Done**.

<img src="../images/anim-markers.png" alt="Markers on the timeline and the Marker window" width="1028">

## Work with markers

- Click a marker to go to its frame; drag it to move it.
- Double-click a marker to edit its **Label**, **Frame** and **Note**, or to **Delete** it.
- Press **Alt+.** and **Alt+,** to jump to the next and previous marker.

### Markers for games

**In games** in the Marker window prepares the
[sprite sheet export](../files-and-export.md#sprite-sheets-for-games):

- A **Clip start** begins a named animation (the marker's label) that runs until the next clip
  start, with **Loop** and **Then play** (the clip a game plays next, such as jump → idle).
- An **Event** (footstep, sound, effect) fires on its frame, with the note as its data.

The timeline shows **▶** for a clip start, **↻** for a looping one and **⚡** for an event.

## Open the exposure sheet

Choose **Animation → Exposure Sheet…**. The sheet shows one row per frame going down and one
column per animated layer.

<img src="../images/anim-xsheet.png" alt="The exposure sheet of the Talking Head example" width="900">

| Column                       | What it shows                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| **Frame**                    | The frame number; a thick line marks every second                                  |
| **Action**                   | The markers' labels and notes, on their frames                                     |
| **Sound**                    | The name of each sound on the frame where it starts                                |
| **Switch and raster layers** | The drawing's name on the frame where it starts, then a line down while it is held |
| **Other layers with keys**   | **◆** on the frames with keys; layers inside groups are indented                   |

Click a row to go to that frame. **Print…** prints only the sheet; choose **Save as PDF** in the
print window to make a PDF for the team.

## Related

- [Switch layers](../frame-by-frame/switch-layers.md)
- [Keys and frames](keys-and-frames.md)

<!-- nav -->

---

[← Onion skin](onion-skin.md) · [Contents](../README.md) · [Scenes →](scenes.md)

<!-- /nav -->
