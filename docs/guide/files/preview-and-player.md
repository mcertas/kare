# Preview and the player

The **player** shows your animation without the editor, the way your audience will see it. Use it to
check the timing, and to put an animation on a website.

## Preview your animation

Choose **File → Preview**. The player opens in a new window and starts playing.

<img src="../images/files-player.png" alt="The Waving Arm example in the player" width="1400">

- Click the picture, or press **Space** or **Enter**, to play and pause.
- Drag the slider to scrub through the frames.
- In a project with several scenes, the player plays all scenes one after another as one film, each
  with its own sound; the counter shows the scene's name.

Browsers don't start sound without a click, so the player may start silent: press play to hear it.

## Play a project file

Drop a `.kare` or `.json` file onto the player to play it.

## Put an animation on a website

- The easiest way is to export a **Web page** (see [Export](export.md)): one `.html` file that holds
  the animation and its player.
- Or embed the player in another page with an `iframe` that points at your project file:

```html
<iframe src="https://<your-site>/player.html?src=animation.kare" width="640" height="400"></iframe>
```

## Install the browser version as an app

In **Chrome** or **Edge** you can install kare from the browser so it runs in its own window and works
offline.

1. Start kare (see [Start kare](../get-started/start-kare.md)) and open it in Chrome or Edge.
2. Click the **Install** icon in the address bar.

The installed kare opens in its own window. Double-clicking a `.kare` file opens it in kare. For a
full desktop app that updates itself, install it from the Releases page instead.

## Related

- [Export](export.md)
- [Scenes](../animation/scenes.md)

<!-- nav -->

---

[← Export](export.md) · [Contents](../README.md) · [Troubleshooting →](../help/troubleshooting.md)

<!-- /nav -->
