# Troubleshooting

## "Something went wrong"

If kare runs into an unexpected error, it shows a **Something went wrong** dialog instead of a
blank page.

- **Copy error report** copies a short report to your clipboard: the kare version, your
  browser, the time and the error itself. Your drawing is never part of it.
- **Continue** closes the dialog and lets you keep working when the interface still works.
  Save your project soon.
- **Reload** reloads kare. Your autosaved work is restored.

Nothing is sent anywhere. If you want to report the problem, paste the report into your bug
report yourself. See [PRIVACY.md](../../../PRIVACY.md) for everything kare keeps and does not
keep.

## Common questions

**Moving bones does nothing to my drawing.** You are probably on frame 0, the setup pose (as
in Moho). Go to frame 1 or later. Also check that the drawing layer is inside the bone layer
and bound in the **Bones · _skeleton_** section. See [Bind drawings to bones](../rigging/bind-drawings.md).

**A tool does nothing on the canvas.** The drawing tools work on vector layers only; the side
panel says so when another layer type is active. To move a whole layer, use **Transform
Layer** (L). Also check that the layer (or its group) is not hidden or locked.

**My action's pose doesn't change.** Frame 0 of an action is its rest pose and is locked. Go to
frame 1 or later while editing. See [Actions and dials](../rigging/actions-and-dials.md).

**The top bar says "Couldn't save to the browser".** Autosave failed, for example because the
browser's storage is full or blocked (some private windows do this). Save your project to a
file with Ctrl+S to be safe.

**"This file was saved with a newer version of kare".** The file uses features this version
does not know. Open it with a newer kare.

**"The file is too large to open".** kare doesn't open project files over 512 MB, packages that
would unpack to more than 1 GB, or PSD files larger than 100 million pixels (10 000 × 10 000), so
a broken or hostile file can't freeze the tab. Real projects are far smaller; split a very long
animation into scenes or separate files.

**The player has no sound.** Browsers do not play sound until you click. Press the play button
once.

**A shortcut does not work.** It may have been changed. Check **Help → Keyboard Shortcuts…**
(Ctrl+/), where you can reset one or all shortcuts. Keys are recognized by their position, so
letter shortcuts work with any keyboard layout.

**Everything looks wrong after resizing panels.** **Window → Reset Layout** brings back the
default layout.

## Browser differences

kare runs in current desktop browsers, but some features depend on what the browser offers:

- **Saving over the same file** (Ctrl+S) and **installing kare as an app** work in Chrome and
  Edge. Other browsers download a new file on each save.
- **Video export** (MP4, WebM) needs a browser that can encode video; if yours cannot, the
  formats are marked "not available in this browser". GIF and PNG export work everywhere.
- **Sound in exported videos** depends on the browser too; if it cannot encode sound, the video
  is exported silent and kare tells you.
- **Autosave** belongs to the browser and the address you use. Another browser, or the
  installed app, has its own separate autosave.

For details per browser, see [Browser support](../../browser-support.md).

<!-- nav -->

---

[← Preview and the player](../files/preview-and-player.md) · [Contents](../README.md)

<!-- /nav -->
