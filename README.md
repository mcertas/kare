<h1 align="center">
  <img src="logo.png" width="96" alt=""><br>
  kare
</h1>

<p align="center">
  <strong>Free, open-source 2D vector and bone animation for Windows, macOS and Linux.</strong><br>
  Draw, rig characters with bones and animate them, a bit like a small Moho. It also runs in the browser.
</p>

<p align="center">
  <a href="https://mcertas.github.io/kare/"><img alt="Try it in your browser" src="https://img.shields.io/badge/try%20it-in%20your%20browser-e8590c"></a>
  <a href="https://github.com/mcertas/kare/releases/latest"><img alt="Latest version" src="https://img.shields.io/github/v/release/mcertas/kare?label=download&color=2f6feb"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green"></a>
  <a href="docs/guide/README.md"><img alt="User guide" src="https://img.shields.io/badge/user%20guide-read-orange"></a>
</p>

<p align="center">
  <img src="docs/media/kare-demo.gif" width="900" alt="kare playing the Waving Arm example: an arm rigged with three bones waves while the playhead moves along the timeline">
</p>

## Try it in your browser

Open **[mcertas.github.io/kare](https://mcertas.github.io/kare/)** in Chrome, Edge, Firefox or
Safari: nothing to install, no account. It is the same kare as the desktop app. Your work is
autosaved in the browser and stays on your computer; use **File → Save** to keep a `.kare` file.
After the first visit it also works offline, and Chrome and Edge can install it as an app.

## Download

| System  | File                                                                       |
| ------- | -------------------------------------------------------------------------- |
| Windows | `kare_…_x64-setup.exe` or `.msi`                                           |
| macOS   | `kare_…_universal.dmg` (Intel and Apple Silicon)                           |
| Linux   | `.AppImage` (any distribution), `.deb` (Debian, Ubuntu) or `.rpm` (Fedora) |

Get them from the **[latest release](https://github.com/mcertas/kare/releases/latest)**. kare is
free, needs no account and updates itself. The installers are not signed yet, so the first start
shows a warning: see [Desktop app](#desktop-app) for the one click that gets past it.

## Why kare

- **Free and open source** (MIT): no subscription, no watermark, no limits.
- **Private:** there is no account, no server and no tracking. Your work stays on your computer.
- **Familiar to Moho users:** bones with a setup pose on frame 0, smart bones, switch layers,
  Smart Warp, and the same tool behavior where it matters.
- **Learn as you go:** a step-by-step [user guide](docs/guide/README.md) with screenshots,
  example projects in the Help menu and a first-run tour.

## Features

- **Vector drawing:** points and Bezier curves, pencil, shapes, fill and stroke, gradients,
  holes, line width, Blob brush, Liquify, a perspective guide and a color palette with color sets.
- **Painting:** raster layers with brushes that have paper grain, dual tips and wet paint, a
  Smudge tool, and import of Photoshop (`.abr`) and Procreate (`.brush`, `.brushset`) brushes.
- **Layers:** vector, raster, image, group, bone, switch, warp, text, particle and note layers,
  masks, color effects, symbols and layer comps.
- **Keyframe animation:** automatic keys, nine interpolation types, a curve editor, a speed
  graph, motion paths, onion skin, an exposure sheet (X-sheet), markers and a camera.
- **Bones:** skeletons with rigid or flexible binding, bone strength, weight painting, angle
  limits, IK, physics, squash and stretch, and actions driven by smart-bone dials.
- **Smart Warp:** a bendable mesh that smoothly deforms drawings and images: an even grid, or a mesh you
  draw over a picture to bend an arm or a tail.
- **Frame by frame and audio:** switch layers for hand-drawn frames and mouth shapes, a light
  table, image sequences and video import, auto-color, audio tracks and lip sync.
- **Files and export:** `.kare` project files with autosave, Photoshop (`.psd`) and SVG import,
  and export to MP4, WebM, GIF, PNG sequences, Lottie, sprite sheets and a web page that plays.

<table>
  <tr>
    <td><img src="docs/media/showcase-bones.png" alt="The Cat Tail example: a tail rigged with a chain of bones"></td>
    <td><img src="docs/media/showcase-actions.png" alt="The Head Turn example: a smart-bone dial turns the head"></td>
  </tr>
  <tr>
    <td align="center">Bones</td>
    <td align="center">Smart-bone dials (dark theme)</td>
  </tr>
  <tr>
    <td><img src="docs/media/showcase-frame-by-frame.png" alt="The Candle Flame example: a flame drawn frame by frame in a switch layer"></td>
    <td><img src="docs/media/showcase-switch.png" alt="The Dress Up example: skins pick a hat and a shirt"></td>
  </tr>
  <tr>
    <td align="center">Frame by frame</td>
    <td align="center">Switch layers and skins</td>
  </tr>
</table>

## Running kare

The quickest way is the [browser version](https://mcertas.github.io/kare/). It is updated
whenever a new version is released. The ways below install kare or run it from this folder.

### Desktop app

Installers for Windows, macOS and Linux are on the
[Releases page](https://github.com/mcertas/kare/releases) of each version:

- **Windows:** the `.msi` or `-setup.exe` file.
- **macOS:** the `.dmg` file (Intel and Apple Silicon).
- **Linux:** the `.AppImage` file, or `.deb` (Debian, Ubuntu) / `.rpm` (Fedora).

They need nothing else installed. Once installed, kare updates itself: when a new version is out
it offers **Install and Restart** (Linux `.deb` and `.rpm` installs show a link to this page
instead). The installers are not signed, so the system warns the first time:

- **Windows** shows "Windows protected your PC": click **More info → Run anyway**.
- **macOS** says the app can't be opened: open it once, then go to **System Settings → Privacy &
  Security** and click **Open Anyway**.

The installer links `.kare` files to kare: they show kare's icon, and double-clicking one opens
it in kare. A file opened this way asks where to save the first time you press Save.

The desktop app is the same kare as in the browser, in its own window. It keeps its own
autosave, separate from the browser's. Open, Save and Export use the system's own file windows
on every system. It runs as one window: double-clicking another `.kare` file while it is open
opens that file there (asking about unsaved changes first). It checks for a new version once a
day; turn that off with **Help → Toggle Automatic Update Check** (see [PRIVACY](PRIVACY.md)).

**Beta versions:** new features first come out as betas (versions like `2.26.0 beta 1`, marked
"Pre-release" on the Releases page). Installed kare offers only stable versions until you turn
on **Help → Toggle Beta Updates**. Betas may have bugs, and files saved with a beta may not open
in older stable versions. Turning betas off again keeps the installed beta until the next stable
version is out.

The installers are built only on GitHub (`.github/workflows/desktop.yml`) when a version tag is
pushed; nothing is built on your computer.

### Double-click to start

The only requirement is [Node.js](https://nodejs.org) 20 or later (the LTS version).

- **Windows:** double-click `baslat.bat` in the kare folder.
- **macOS:** double-click `baslat.command` in the kare folder. The first time, macOS may say it
  is from an unidentified developer: right-click it, choose **Open**, then **Open** again.

The first start downloads what kare needs and builds it, which takes a few minutes; later
starts take seconds. kare then opens in your browser at http://localhost:4173. Keep the
window that opened alongside it while you work; closing it stops kare. Double-clicking again
while kare runs just opens it in the browser. When kare has changed (after an update), the
next start rebuilds it once; if the old kare is still running, it asks you to close its window
first.

### From a terminal

Requirements: Node.js 20 or later and pnpm 9 (`npm install -g pnpm@9`).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173. This is the development build; it refreshes automatically
when the code changes.

### Installing as an app

```bash
pnpm app
```

This builds the stable release and serves it at http://localhost:4173. In Chrome or Edge,
click the **Install** icon in the address bar. The installed kare opens in its own window,
double-clicking a `.kare` file opens that file in kare, and it works even when the server is
off. The development build (5173) and the installed build (4173) are separate addresses, so
their autosaves in the browser are separate too.

## Documentation

- [User guide](docs/guide/README.md): start here, including "your first animation in 5
  minutes". The same guide as one printable PDF with screenshots:
  [kare-user-manual.pdf](docs/kare-user-manual.pdf)
- [Keyboard shortcuts](docs/shortcuts.md)
- [Browser support](docs/browser-support.md)
- [File format](docs/file-format.md)
- [Changelog](CHANGELOG.md)
- [Privacy](PRIVACY.md)

## Development

kare is a pnpm monorepo written in strict TypeScript. The packages are used as source (their
`exports` point to `src/index.ts`), so there is no separate build step while developing.

- `packages/geometry` — Vec2, Mat2D, Rect, Segment and Bezier math. No DOM.
- `packages/core` — the document model, IDs, commands, undo/redo, vector commands,
  `evaluate`, hit-testing and the `Overlay` type. No DOM.
- `packages/tools` — the tool registry, the `Editor` (selection, active tool) and the tools.
  No DOM: tools receive abstract events and are tested end to end in Node.
- `packages/render` — the `Renderer` interface, the Canvas2D renderer and viewport math.
- `packages/io` — the file format: schema validation (zod), migrations, `.kare` (zip) and
  `.json`. No DOM.
- `packages/app` — the React interface (Vite), which turns DOM events into editor events. It
  also contains export (`src/export`) and the read-only player (`player.html`).

Dependencies point one way: `geometry` ← `core` ← `tools`, `core` ← `render`, `core` ← `io`,
and `app` uses them all.

```bash
pnpm test        # unit tests of all packages (Vitest); interface components in happy-dom
pnpm test:e2e    # browser tests (Playwright)
pnpm typecheck   # type checking
pnpm lint        # ESLint
pnpm format      # Prettier
pnpm build       # type check + production build
```

Architecture decisions are recorded in [docs/adr](docs/adr), and the performance budget is in
[docs/performance.md](docs/performance.md).

## License

kare is open source under the [MIT License](LICENSE). Third-party licenses are listed in
[LICENSES.md](LICENSES.md).
